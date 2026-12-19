#!/usr/bin/env python3
"""Generate one offline Pro lecture narration clip per cleaned slide.
Uses the same VoxCPM2 voice-design parameters as the Pro TTS endpoint.
Output: audio/<cid>_<slide-index>.ogg (Opus, 24 kbps mono).
"""
import concurrent.futures, json, os, random, re, subprocess, sys, tempfile, time, wave
import requests

BASE = 'https://voxcpm.modelbest.cn'
CONTROL = '三十多岁的女性老师, 温暖亲切、语速偏慢、声音清亮, 轻松鼓励、节奏舒缓'
PROMPT_TEXT = '大家好，我是林老师。在 OpenMAIC 里，输入一个想学的主题，几分钟后就有一节完整的课。'
REF_FILE = None
DIGITS = '零一二三四五六七八九'
MANIFEST = os.environ.get('LECTURE_MANIFEST', os.path.join(os.path.dirname(__file__), 'lecture_manifest.json'))
OUT = os.environ.get('LECTURE_AUDIO_OUT', '/tmp/lecture-audio-out')
WORKERS = int(os.environ.get('VOX_WORKERS', '16'))
RETRIES = 4

def cn_digits(s):
    return re.sub(r'\d+', lambda m: m.group(0) if len(m.group(0)) > 8 else ''.join(DIGITS[int(c)] for c in m.group(0)), s)

def split_server(text, maxc=200):
    parts = [p for p in re.split(r'(?<=[。！？!?；;])', text) if p]
    chunks = []; cur = ''
    for part in parts:
        if len(cur + part) <= maxc:
            cur += part; continue
        if cur: chunks.append(cur)
        while len(part) > maxc:
            chunks.append(part[:maxc]); part = part[maxc:]
        cur = part
    if cur: chunks.append(cur)
    return chunks or [text[:maxc]]

def upload_reference():
    global REF_FILE
    path = os.path.join(os.path.dirname(__file__), 'voice_reference.mp3')
    with open(path, 'rb') as f:
        up = requests.post(BASE + '/gradio_api/upload', files={'files': ('voice_reference.mp3', f, 'audio/mpeg')}, timeout=120)
    up.raise_for_status()
    fp = up.json()[0]
    REF_FILE = {'path': fp, 'url': BASE + '/gradio_api/file=' + fp, 'orig_name': 'voice_reference.mp3', 'meta': {'_type': 'gradio.FileData'}}
    print('reference uploaded', fp[:80], flush=True)

def vox_segment(text, tag):
    last = None
    for attempt in range(RETRIES):
        try:
            r = requests.post(BASE + '/gradio_api/call/generate', json={'data': [
                text, '', REF_FILE, True, PROMPT_TEXT, 2.0, True, False, 8,
                f'lecture-{tag}-{attempt}-{random.random()}'
            ]}, timeout=90)
            r.raise_for_status()
            event_id = r.json().get('event_id')
            if not event_id: raise RuntimeError('no event_id')
            ev = requests.get(BASE + '/gradio_api/call/generate/' + event_id, timeout=90)
            ev.raise_for_status()
            url = None
            for line in ev.text.splitlines():
                if line.startswith('data:'):
                    raw = line[5:].strip()
                    if not raw or raw == 'null': continue
                    try:
                        val = json.loads(raw)
                        item = val[0] if isinstance(val, list) else val
                        if isinstance(item, dict) and isinstance(item.get('url'), str):
                            url = item['url']; break
                    except Exception:
                        pass
            if not url: raise RuntimeError('no audio url')
            a = requests.get(url, timeout=120)
            a.raise_for_status()
            buf = a.content
            if len(buf) < 400 or buf[:4] != b'RIFF':
                raise RuntimeError('bad wav')
            return buf
        except Exception as e:
            last = e
            if attempt + 1 < RETRIES:
                time.sleep(min(15, 1.5 ** attempt + random.random()))
    raise last

def write_wav(path, bufs):
    params = None
    with wave.open(path, 'wb') as out:
        for b in bufs:
            with wave.open(__import__('io').BytesIO(b), 'rb') as w:
                p = (w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes(), w.getcomptype(), w.getcompname())
                if params is None:
                    params = p[:3]
                    out.setnchannels(p[0]); out.setsampwidth(p[1]); out.setframerate(p[2])
                elif p[:3] != params:
                    raise RuntimeError('wav params differ')
                out.writeframes(w.readframes(w.getnframes()))

def one_slide(row):
    cid, idx = row['cid'], row['idx']
    outp = os.path.join(OUT, f'{cid}_{idx}.ogg')
    if os.path.exists(outp) and os.path.getsize(outp) > 2000:
        return ('skip', cid, idx, 0)
    tmp = tempfile.mkdtemp(prefix='lec_audio_')
    try:
        bufs = []
        for j, chunk in enumerate(split_server(cn_digits(row['clean']))):
            bufs.append(vox_segment(chunk, f'{cid}-{idx}-{j}'))
        wav = os.path.join(tmp, 'slide.wav')
        write_wav(wav, bufs)
        r = subprocess.run(['ffmpeg','-y','-hide_banner','-loglevel','error','-i',wav,
                            '-c:a','libopus','-b:a','24k','-vbr','on','-compression_level','10',
                            '-application','audio','-ar','24000','-ac','1', outp],
                           capture_output=True, text=True)
        if r.returncode != 0:
            raise RuntimeError('ffmpeg: ' + r.stderr[-500:])
        dur = 0
        return ('ok', cid, idx, len(bufs))
    finally:
        __import__('shutil').rmtree(tmp, ignore_errors=True)

def main():
    only = os.environ.get('VOX_ONLY')
    man = json.load(open(MANIFEST))
    if only:
        man = man[:int(only)]
    os.makedirs(OUT, exist_ok=True)
    upload_reference()
    print(f'{len(man)} slides, {sum(len(split_server(cn_digits(r["clean"]))) for r in man)} chunks, workers={WORKERS}', flush=True)
    failed = []
    done = 0
    t0 = time.time()
    with concurrent.futures.ThreadPoolExecutor(max_workers=WORKERS) as ex:
        futs = {ex.submit(one_slide, row): row for row in man}
        for fut in concurrent.futures.as_completed(futs):
            row = futs[fut]
            try:
                status, cid, idx, nseg = fut.result()
                if status == 'skip':
                    pass
                done += 1
            except Exception as e:
                failed.append((row['cid'], row['idx'], str(e)[:200]))
                done += 1
            if done % 25 == 0 or done == len(man):
                el = time.time() - t0
                print(f'{done}/{len(man)} done, failed={len(failed)}, elapsed={el:.0f}s', flush=True)
    print('FINISH failed=', len(failed), flush=True)
    for x in failed[:50]:
        print('FAIL', x, flush=True)
    if failed:
        sys.exit(1)

if __name__ == '__main__':
    main()
