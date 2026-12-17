// 知源 · 朗读接口（自有后端；腾讯云优先，失败回退 Edge TTS）
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { guard, json } from '../lib/common.mjs';
import { signTC3 } from '../lib/tc3.mjs';

const HOST = 'tts.tencentcloudapi.com';
const VOICE_YUE = 101019;
const VOICE_ZH = 101001;
const DIGITS = '零一二三四五六七八九';

function cnDigits(s) {
  return s.replace(/\d+/g, m => m.length > 8 ? m : [...m].map(c => DIGITS[+c]).join(''));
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

async function edgeTts(text, lang) {
  const tts = new MsEdgeTTS();
  const voice = lang === 'zh' ? 'zh-CN-XiaoxiaoNeural' : 'zh-HK-HiuMaanNeural';
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
  const chunks = [];
  for await (const chunk of tts.toStream(text)) chunks.push(chunk);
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
  const speak = cnDigits(text);

  const provider = String(q.get('provider') || process.env.TTS_PROVIDER || '').toLowerCase();
  const noTencent = provider === 'google' || provider === 'youdao' || provider === 'edge' || process.env.TTS_NO_TENCENT === '1';
  const preferTencent = provider === 'tencent' && !noTencent;
  const tryTencent = async () => {
    try {
      const speed = Math.max(-2, Math.min(2, Math.round(rate / 50)));
      const audio = await tencentTts(speak, speed, lang === 'zh' ? VOICE_ZH : VOICE_YUE);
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
    const audio = await edgeTts(speak, lang);
    return new Response(audio, {
      headers: { ...g.headers, 'Content-Type': 'audio/mpeg', 'Cache-Control': 'private, max-age=86400' },
    });
  } catch (e2) {
    return json({ error: { code: 'TTS_FAILED', message: '朗读暂时不可用，请稍后再试' } }, 502, g.headers);
  }
}
