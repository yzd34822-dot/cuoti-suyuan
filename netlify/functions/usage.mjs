// 题脉 · 使用统计（设备匿名 ID、昵称、调用次数；绝不记录题目或对话内容）
import { getStore } from '@netlify/blobs';
import { originAllowed, corsHeaders, json, clientIp, takeRateLimit } from '../lib/common.mjs';

const STORE = 'cuoti-usage';
const QUOTA_STORE = 'cuoti-quota';
const CORS_HEADERS = 'content-type, x-admin-token';
const MAX_BODY = 12000;

function cors(req) {
  const check = originAllowed(req);
  const h = corsHeaders(check.origin);
  h['Access-Control-Allow-Headers'] = CORS_HEADERS;
  h['Access-Control-Allow-Methods'] = 'GET, POST, DELETE, OPTIONS';
  return { allowed: check.allowed, headers: h };
}
function clean(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
}
function num(v, max) {
  v = Number(v);
  if (!isFinite(v) || v < 0) return 0;
  return Math.min(v, max);
}
async function deepseekBalance() {
  const key = process.env.DEEPSEEK_API_KEY || '';
  if (!key) return null;
  try {
    const r = await fetch('https://api.deepseek.com/user/balance', {
      headers: { 'Authorization': 'Bearer ' + key },
      signal: AbortSignal.timeout(12000),
    });
    if (!r.ok) return null;
    const d = await r.json();
    const infos = Array.isArray(d.balance_infos) ? d.balance_infos : [];
    const b = infos.find(x => x && x.currency === 'CNY') || infos[0] || {};
    return {
      is_available: !!d.is_available,
      currency: b.currency || '',
      total_balance: b.total_balance || '0',
      granted_balance: b.granted_balance || '0',
      topped_up_balance: b.topped_up_balance || '0',
      updated_at: Date.now(),
    };
  } catch (e) {
    return null;
  }
}

async function handlePost(req, headers) {
  let raw;
  try { raw = await req.text(); } catch (e) { return json({ error: { code: 'BAD_BODY', message: 'bad body' } }, 400, headers); }
  if (raw.length > MAX_BODY) return json({ error: { code: 'TOO_LARGE', message: 'payload too large' } }, 413, headers);
  let body;
  try { body = JSON.parse(raw); } catch (e) { return json({ error: { code: 'BAD_JSON', message: 'bad json' } }, 400, headers); }
  const uid = clean(body.uid, 64);
  if (!uid) return json({ error: { code: 'MISSING_UID', message: 'missing uid' } }, 400, headers);
  const event = clean(body.event, 24).toLowerCase();
  if (!['open', 'ai', 'tts', 'lecture', 'profile'].includes(event)) {
    return json({ error: { code: 'BAD_EVENT', message: 'bad event' } }, 400, headers);
  }
  const store = getStore(STORE);
  const key = 'device:' + uid;
  const ip = clientIp(req);
  const ua = clean(req.headers.get('user-agent') || '', 400);
  const now = Date.now();
  let d = null;
  try { d = await store.get(key, { type: 'json' }); } catch (e) {}
  if (!d || typeof d !== 'object') {
    d = {
      uid, app: 'pro', ua: '', ip: '', firstSeen: now, lastSeen: now,
      opens: 0, aiCalls: 0, promptTokens: 0, completionTokens: 0, totalTokens: 0,
      ttsCalls: 0, ttsChars: 0, lectureOpens: 0, models: {},
    };
  }
  d.uid = uid;
  const version = clean(body.version, 16);
  if (version) d.version = version;
  d.app = body.app === 'free' ? 'free' : 'pro';
  if (ua) d.ua = ua;
  if (ip && ip !== 'unknown') d.ip = ip;
  d.lastSeen = now;
  if (event === 'open') {
    d.opens = (Number(d.opens) || 0) + 1;
  } else if (event === 'ai') {
    d.aiCalls = (Number(d.aiCalls) || 0) + 1;
    const p = num(body.prompt_tokens, 1000000);
    const c = num(body.completion_tokens, 1000000);
    const t = num(body.total_tokens, 2000000) || (p + c);
    d.promptTokens = (Number(d.promptTokens) || 0) + p;
    d.completionTokens = (Number(d.completionTokens) || 0) + c;
    d.totalTokens = (Number(d.totalTokens) || 0) + t;
    const model = clean(body.model, 40) || 'unknown';
    d.models = d.models && typeof d.models === 'object' ? d.models : {};
    d.models[model] = (Number(d.models[model]) || 0) + 1;
  } else if (event === 'tts') {
    d.ttsCalls = (Number(d.ttsCalls) || 0) + 1;
    d.ttsChars = (Number(d.ttsChars) || 0) + num(body.chars, 10000);
  } else if (event === 'lecture') {
    d.lectureOpens = (Number(d.lectureOpens) || 0) + 1;
  }
  try {
    await store.setJSON(key, d);
  } catch (e) {
    return json({ error: { code: 'STORE_FAILED', message: 'store failed' } }, 500, headers);
  }
  return json({ ok: true }, 200, headers);
}

async function handleGet(req, headers) {
  const expected = process.env.ADMIN_TOKEN || '';
  const token = req.headers.get('x-admin-token') || '';
  if (!expected || token !== expected) {
    return json({ error: { code: 'ADMIN_UNAUTHORIZED', message: 'admin token incorrect' } }, 401, headers);
  }
  const store = getStore(STORE);
  let blobs = [];
  try {
    const res = await store.list({ prefix: 'device:' });
    blobs = res && Array.isArray(res.blobs) ? res.blobs : [];
  } catch (e) {
    return json({ error: { code: 'STORE_LIST_FAILED', message: 'store list failed' } }, 500, headers);
  }
  const users = [];
  const quotaStore = getStore({ name: QUOTA_STORE, consistency: 'strong' });
  const day = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
  for (const b of blobs) {
    try {
      const d = await store.get(b.key, { type: 'json' });
      if (d && typeof d === 'object') {
        delete d.name;
        try {
          const q = await quotaStore.get('day:' + day + ':' + d.uid, { type: 'json', consistency: 'strong' });
          d.dsQuota = { calls: Number(q && q.calls) || 0, tokens: Number(q && q.tokens) || 0 };
        } catch (e) { d.dsQuota = { calls: 0, tokens: 0 }; }
        users.push(d);
      }
    } catch (e) {}
  }
  users.sort((a, b) => (Number(b.totalTokens) || 0) - (Number(a.totalTokens) || 0)
    || (Number(b.lastSeen) || 0) - (Number(a.lastSeen) || 0));
  const totals = { devices: users.length, opens: 0, aiCalls: 0, promptTokens: 0, completionTokens: 0, totalTokens: 0, ttsCalls: 0, ttsChars: 0, lectureOpens: 0 };
  for (const u of users) {
    totals.opens += Number(u.opens) || 0;
    totals.aiCalls += Number(u.aiCalls) || 0;
    totals.promptTokens += Number(u.promptTokens) || 0;
    totals.completionTokens += Number(u.completionTokens) || 0;
    totals.totalTokens += Number(u.totalTokens) || 0;
    totals.ttsCalls += Number(u.ttsCalls) || 0;
    totals.ttsChars += Number(u.ttsChars) || 0;
    totals.lectureOpens += Number(u.lectureOpens) || 0;
  }
  const balance = await deepseekBalance();
  return json({ ok: true, now: Date.now(), balance, totals, users }, 200, headers);
}

export default async function handler(req) {
  const c = cors(req);
  if (!c.allowed) return json({ error: { code: 'ORIGIN_NOT_ALLOWED', message: 'origin not allowed' } }, 403);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: c.headers });
  if (req.method === 'POST') {
    const rl = takeRateLimit(req, 'usage:post', 300, 60_000);
    if (!rl.ok) return json({ error: { code: 'RATE_LIMITED', message: 'too many requests' } }, 429, { ...c.headers, 'Retry-After': String(rl.retryAfter || 60) });
    return handlePost(req, c.headers);
  }
  if (req.method === 'GET') {
    const rl = takeRateLimit(req, 'usage:get', 120, 60_000);
    if (!rl.ok) return json({ error: { code: 'RATE_LIMITED', message: 'too many requests' } }, 429, { ...c.headers, 'Retry-After': String(rl.retryAfter || 60) });
    return handleGet(req, c.headers);
  }
  if (req.method === 'DELETE') {
    const expected = process.env.ADMIN_TOKEN || '';
    const token = req.headers.get('x-admin-token') || '';
    if (!expected || token !== expected) return json({ error: { code: 'ADMIN_UNAUTHORIZED', message: 'admin token incorrect' } }, 401, c.headers);
    const uid = clean(new URL(req.url).searchParams.get('uid'), 64);
    if (!uid) return json({ error: { code: 'MISSING_UID', message: 'missing uid' } }, 400, c.headers);
    try { await getStore(STORE).delete('device:' + uid); } catch (e) { return json({ error: { code: 'DELETE_FAILED', message: 'delete failed' } }, 500, c.headers); }
    return json({ ok: true }, 200, c.headers);
  }
  return json({ error: { code: 'METHOD_NOT_ALLOWED', message: 'method not allowed' } }, 405, c.headers);
}
