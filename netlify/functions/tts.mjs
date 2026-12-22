// 知源 · 朗读接口（自有后端；腾讯云优先，失败回退 Edge TTS）
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { guard, json } from '../lib/common.mjs';
import { signTC3 } from '../lib/tc3.mjs';

const HOST = 'tts.tencentcloudapi.com';
const VOICE_YUE = 101019;
const VOICE_ZH = 101001;
// 学生/讲题模式可用音色（腾讯云精品音色；女生/男生可自选）
const STUDENT_VOICES = new Set([101015, 101016, 101017, 101018]);
const DIGITS = '零一二三四五六七八九';
const VOXCPM_BASE = 'https://voxcpm.modelbest.cn';
const VOXCPM_CONTROL =
  '三十多岁的女性老师, 温暖亲切、语速偏慢、声音清亮, 轻松鼓励、节奏舒缓';
const VOXCPM_PROMPT = '大家好，我是林老师。在 OpenMAIC 里，输入一个想学的主题，几分钟后就有一节完整的课。';
const VOXCPM_REF = { path: '/tmp/gradio/ff6b2f699f63cd885ff07ec044f12420f4a63a4615b03144a2ae28e46ceec823/s1_1.mp3', url: 'https://voxcpm.modelbest.cn/gradio_api/file=/tmp/gradio/ff6b2f699f63cd885ff07ec044f12420f4a63a4615b03144a2ae28e46ceec823/s1_1.mp3', orig_name: 's1_1.mp3', meta: { _type: 'gradio.FileData' } };
function cnDigits(s) {
  return s.replace(/\d+/g, m => m.length > 8 ? m : [...m].map(c => DIGITS[+c]).join(''));
}

function splitForVoxcpm(text, maxChars = 200) {
  const parts = text.split(/(?<=[。！？!?；;])/g).filter(Boolean);
  const chunks = [];
  let current = '';
  for (let part of parts) {
    if (!part) continue;
    if ((current + part).length <= maxChars) {
      current += part;
      continue;
    }
    if (current) chunks.push(current);
    while (part.length > maxChars) {
      chunks.push(part.slice(0, maxChars));
      part = part.slice(maxChars);
    }
    current = part;
  }
  if (current) chunks.push(current);
  return chunks.length ? chunks : [text.slice(0, maxChars)];
}

function concatWav(buffers) {
  const read = (buf) => {
    if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') {
      throw new Error('voxcpm audio is not WAV');
    }
    let fmt;
    let data;
    for (let offset = 12; offset + 8 <= buf.length;) {
      const id = buf.toString('ascii', offset, offset + 4);
      const size = buf.readUInt32LE(offset + 4);
      const start = offset + 8;
      if (id === 'fmt ') {
        fmt = {
          audioFormat: buf.readUInt16LE(start),
          channels: buf.readUInt16LE(start + 2),
          sampleRate: buf.readUInt32LE(start + 4),
          bitsPerSample: buf.readUInt16LE(start + 14),
        };
      } else if (id === 'data') {
        data = buf.subarray(start, Math.min(buf.length, start + size));
      }
      offset = start + size + (size % 2);
    }
    if (!fmt || !data) throw new Error('voxcpm WAV chunk missing');
    return { fmt, data };
  };
  const parts = buffers.map(read);
  const fmt = parts[0].fmt;
  for (const part of parts) {
    if (part.fmt.audioFormat !== fmt.audioFormat || part.fmt.channels !== fmt.channels ||
        part.fmt.sampleRate !== fmt.sampleRate || part.fmt.bitsPerSample !== fmt.bitsPerSample) {
      throw new Error('voxcpm WAV formats differ');
    }
  }
  const data = Buffer.concat(parts.map((part) => part.data));
  const blockAlign = fmt.channels * (fmt.bitsPerSample / 8);
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(fmt.audioFormat, 20);
  header.writeUInt16LE(fmt.channels, 22);
  header.writeUInt32LE(fmt.sampleRate, 24);
  header.writeUInt32LE(fmt.sampleRate * blockAlign, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(fmt.bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

async function voxRef() { return VOXCPM_REF; }

async function voxcpmChunk(text) {
  const signal = AbortSignal.timeout(25_000);
  let ref = null;
  try { ref = await voxRef(); } catch (e) { console.warn('vox reference upload failed', e.message); }
  const useRef = !!ref;
  const payload = {
    data: [
      text,
      useRef ? '' : VOXCPM_CONTROL,
      ref,
      useRef,
      useRef ? VOXCPM_PROMPT : '',
      2.0,
      true,
      false,
      8,
      'cuoti-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8),
    ],
  };
  const call = await fetch(VOXCPM_BASE + '/gradio_api/call/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });
  if (!call.ok) throw new Error('voxcpm call ' + call.status);
  const { event_id: eventId } = await call.json();
  if (!eventId) throw new Error('voxcpm no event id');
  const events = await fetch(VOXCPM_BASE + '/gradio_api/call/generate/' + eventId, { signal });
  if (!events.ok) throw new Error('voxcpm event ' + events.status);
  const sse = await events.text();
  let audioUrl = '';
  for (const line of sse.split(/\r?\n/)) {
    if (!line.startsWith('data:')) continue;
    const raw = line.slice(5).trim();
    if (!raw || raw === 'null') continue;
    try {
      const value = JSON.parse(raw);
      const item = Array.isArray(value) ? value[0] : value;
      if (item && typeof item.url === 'string') { audioUrl = item.url; break; }
    } catch (e) {}
  }
  if (!audioUrl) throw new Error('voxcpm no audio url');
  const audio = await fetch(audioUrl, { signal });
  if (!audio.ok) throw new Error('voxcpm audio ' + audio.status);
  const buf = Buffer.from(await audio.arrayBuffer());
  if (buf.length < 400) throw new Error('empty voxcpm audio');
  return buf;
}

async function voxcpmTts(text) {
  const chunks = splitForVoxcpm(text);
  const audios = [];
  for (const chunk of chunks) audios.push(await voxcpmChunk(chunk));
  return audios.length === 1 ? audios[0] : concatWav(audios);
}

async function tencentTts(text, speed, voice) {
  const sid = process.env.TENCENT_SECRET_ID || '';
  const skey = process.env.TENCENT_SECRET_KEY || '';
  if (!sid || !skey) throw new Error('tencent tts not configured');
  const payload = JSON.stringify({
    Text: text,
    SessionId: 'cuoti-' + Date.now(),
    VoiceType: voice,
    Volume: 5,
    Speed: Math.max(-2, Math.min(2, speed | 0)),
    ProjectId: 0,
    ModelType: 1,
    PrimaryLanguage: 1,
    SampleRate: 16000,
    Codec: 'mp3',
  });
  const { ts, authorization, contentType } = signTC3({ payload, host: HOST, service: 'tts', secretId: sid, secretKey: skey });
  const r = await fetch('https://' + HOST + '/', {
    method: 'POST',
    headers: {
      Authorization: authorization,
      'Content-Type': contentType,
      'X-TC-Action': 'TextToVoice',
      'X-TC-Version': '2019-08-23',
      'X-TC-Timestamp': String(ts),
      'X-TC-Region': 'ap-guangzhou',
    },
    body: payload,
    signal: AbortSignal.timeout(20_000),
  });
  const d = await r.json();
  const resp = d.Response || {};
  if (resp.Error) throw new Error('tencent tts error');
  const buf = Buffer.from(resp.Audio || '', 'base64');
  if (buf.length < 400) throw new Error('empty audio');
  return buf;
}

const EDGE_VOICES = new Set([
  'zh-CN-XiaoxiaoNeural', 'zh-CN-XiaoyiNeural', 'zh-CN-YunxiNeural', 'zh-CN-YunxiaNeural',
  'zh-CN-YunjianNeural', 'zh-CN-YunyangNeural', 'zh-CN-XiaomoNeural', 'zh-CN-XiaohanNeural'
]);
async function edgeTts(text, lang, requested) {
  const tts = new MsEdgeTTS();
  let voice = lang === 'zh' ? 'zh-CN-XiaoxiaoNeural' : 'zh-HK-HiuMaanNeural';
  if (requested && EDGE_VOICES.has(requested)) voice = requested;
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
  const { audioStream } = await tts.toStream(text);
  const chunks = [];
  for await (const chunk of audioStream) chunks.push(chunk);
  try { tts.close(); } catch (e) {}
  const buf = Buffer.concat(chunks);
  if (buf.length < 400) throw new Error('empty edge audio');
  return buf;
}

async function googleTts(text, lang) {
  const tl = lang === 'zh' ? 'zh-CN' : 'zh-HK';
  const u = 'https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=' + tl + '&q=' + encodeURIComponent(text);
  const r = await fetch(u, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36' },
    signal: AbortSignal.timeout(15_000),
  });
  if (!r.ok) throw new Error('google tts ' + r.status);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length < 400) throw new Error('empty google audio');
  return buf;
}

async function youdaoTts(text) {
  const u = 'https://dict.youdao.com/dictvoice?audio=' + encodeURIComponent(text) + '&le=zh';
  const r = await fetch(u, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36' },
    signal: AbortSignal.timeout(15_000),
  });
  if (!r.ok) throw new Error('youdao tts ' + r.status);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length < 400) throw new Error('empty youdao audio');
  return buf;
}

export default async function handler(req) {
  const g = guard(req, { name: 'tts', method: 'GET', perMinute: 60, perDay: 1000 });
  if (g.response) return g.response;
  const q = new URL(req.url).searchParams;
  const text = (q.get('text') || '').slice(0, 300).trim();
  if (!text) return new Response('missing text', { status: 400, headers: g.headers });
  const lang = q.get('lang') === 'zh' ? 'zh' : 'yue';
  const rate = Math.max(-60, Math.min(120, parseInt(q.get('rate') || '0', 10) || 0));
  const requestedVoice = parseInt(q.get('voice') || '0', 10) || 0;
  const voice = STUDENT_VOICES.has(requestedVoice) ? requestedVoice : (lang === 'zh' ? VOICE_ZH : VOICE_YUE);
  const requestedEdgeVoice = String(q.get('voice') || '');
  const speak = cnDigits(text);

  // 知源 Pro（CuotiMine UA）走 VoxCPM2 原声设计；免费版与网页端固定走 Google。
  // 显式 provider 查询参数仍可覆盖（用于调试/测试）。
  const ua = req.headers.get('user-agent') || '';
  const isPro = /CuotiMine\//.test(ua);
  const defaultProvider = isPro ? 'voxcpm' : 'google';
  const provider = String(q.get('provider') || defaultProvider).toLowerCase();
  if (provider === 'voxcpm') {
    try {
      const audio = await voxcpmTts(speak);
      return new Response(audio, {
        headers: { ...g.headers, 'Content-Type': 'audio/wav', 'Cache-Control': 'private, max-age=86400' },
      });
    } catch (e) {
      return json({ error: { code: 'VOXCPM_FAILED', message: '朗读暂时不可用，请稍后再试' } }, 502, g.headers);
    }
  }
  const noTencent = provider === 'google' || provider === 'youdao' || provider === 'edge' || process.env.TTS_NO_TENCENT === '1';
  const preferTencent = provider === 'tencent' && !noTencent;
  const tryTencent = async () => {
    try {
      const speed = Math.max(-2, Math.min(2, Math.round(rate / 50)));
      const audio = await tencentTts(speak, speed, voice);
      return new Response(audio, {
        headers: { ...g.headers, 'Content-Type': 'audio/mpeg', 'Cache-Control': 'private, max-age=86400' },
      });
    } catch (e) {
      return null;
    }
  };
  if (preferTencent) {
    const r = await tryTencent();
    if (r) return r;
  }
  if (provider !== 'edge') {
    try {
      const audio = await googleTts(speak, lang);
      return new Response(audio, {
        headers: { ...g.headers, 'Content-Type': 'audio/mpeg', 'Cache-Control': 'private, max-age=86400' },
      });
    } catch (e) {}
    try {
      const audio = await youdaoTts(speak);
      return new Response(audio, {
        headers: { ...g.headers, 'Content-Type': 'audio/mpeg', 'Cache-Control': 'private, max-age=86400' },
      });
    } catch (e) {}
  }
  if (!preferTencent && !noTencent && provider !== 'edge') {
    const r = await tryTencent();
    if (r) return r;
  }
  try {
    const audio = await edgeTts(speak, lang, requestedEdgeVoice);
    return new Response(audio, {
      headers: { ...g.headers, 'Content-Type': 'audio/mpeg', 'Cache-Control': 'private, max-age=86400' },
    });
  } catch (e2) {
    return json({ error: { code: 'TTS_FAILED', message: '朗读暂时不可用，请稍后再试' } }, 502, g.headers);
  }
}
