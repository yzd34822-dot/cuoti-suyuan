// 题脉 · DeepSeek 代理：Key 只在服务端；按设备统计每日调用次数和 tokens。
import { getStore } from '@netlify/blobs';
import { guard, json, clientIp } from '../lib/common.mjs';

const STORE = 'cuoti-quota';
const LIMIT_CALLS = 60;
const LIMIT_TOKENS = 35000;
// 本人设备（两个安装 ID），不限额。
const OWNER_UIDS = new Set([
  '779780a2-de25-4ef4-98e3-9d895fb9c8cf',
  '141dbe74-5b81-4672-a0ed-5468624a0da4',
]);
const MODELS = new Set(['deepseek-flash', 'deepseek-v4-pro', 'deepseek-chat']);

function clean(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
}
function today() {
  return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
}
function isOwner(uid) {
  return OWNER_UIDS.has(uid);
}
function cleanMessages(messages) {
  if (!Array.isArray(messages) || !messages.length || messages.length > 8) return null;
  const out = [];
  for (const m of messages) {
    if (!m || typeof m !== 'object') return null;
    if (m.role !== 'system' && m.role !== 'user') return null;
    if (typeof m.content !== 'string' || !m.content.trim() || m.content.length > 40000) return null;
    out.push({ role: m.role, content: m.content });
  }
  return out;
}
function normCounter(c) {
  return { calls: Math.max(0, Number(c && c.calls) || 0), tokens: Math.max(0, Number(c && c.tokens) || 0) };
}
async function readCounter(store, key) {
  const r = await store.getWithMetadata(key, { type: 'json', consistency: 'strong' });
  if (!r) return { data: { calls: 0, tokens: 0 }, etag: null };
  return { data: normCounter(r.data), etag: r.etag || null };
}
/**
 * 用 ETag 做条件写：多个并发请求同时进入时，只有拿到最新 ETag 的那个能写成功，
 * 失败就重读再判断，避免同一天同一设备的计数被覆盖丢失。
 */
async function updateCounter(store, key, decide) {
  for (let attempt = 0; attempt < 12; attempt++) {
    const cur = await readCounter(store, key);
    const next = decide(cur.data);
    if (!next) return { blocked: true, data: cur.data };
    const opts = cur.etag ? { onlyIfMatch: cur.etag } : { onlyIfNew: true };
    const w = await store.setJSON(key, next, opts);
    if (w && w.modified) return { blocked: false, data: next };
  }
  throw new Error('quota_counter_contention');
}

export default async function handler(req) {
  const g = guard(req, { name: 'deepseek', perMinute: 25, perDay: 600 });
  if (g.response) return g.response;
  let raw;
  try { raw = await req.text(); } catch (e) { return json({ error: { code: 'BAD_BODY', message: 'bad body' } }, 400, g.headers); }
  if (raw.length > 200000) return json({ error: { code: 'TOO_LARGE', message: '请求过大' } }, 413, g.headers);
  let body;
  try { body = JSON.parse(raw); } catch (e) { return json({ error: { code: 'BAD_JSON', message: 'bad json' } }, 400, g.headers); }
  const key = process.env.DEEPSEEK_API_KEY || '';
  if (!key) return json({ error: { code: 'DEEPSEEK_NOT_CONFIGURED', message: 'DeepSeek 暂未配置' } }, 503, g.headers);
  const model = String(body.model || 'deepseek-flash');
  if (!MODELS.has(model)) return json({ error: { code: 'MODEL_NOT_ALLOWED', message: '不支持的模型' } }, 400, g.headers);
  const messages = cleanMessages(body.messages);
  if (!messages) return json({ error: { code: 'BAD_MESSAGES', message: '消息内容不合法' } }, 400, g.headers);
  const maxTokens = Math.max(32, Math.min(8000, Number(body.max_tokens) || 1600));
  const ip = clientIp(req).toLowerCase();
  const uid = clean(body.uid, 64) || ('ip:' + ip);
  const owner = isOwner(uid);
  const day = today();
  const store = getStore({ name: STORE, consistency: 'strong' });
  const counterKey = 'day:' + day + ':' + uid;
  let counter = { calls: 0, tokens: 0 };
  if (!owner) {
    let reserved;
    try {
      reserved = await updateCounter(store, counterKey, c => {
        if (c.calls >= LIMIT_CALLS || c.tokens >= LIMIT_TOKENS) return null;
        return { calls: c.calls + 1, tokens: c.tokens };
      });
    } catch (e) {
      return json({ error: { code: 'QUOTA_STORE_FAILED', message: '额度服务暂不可用' } }, 503, g.headers);
    }
    counter = reserved.data;
    if (reserved.blocked) {
      return json({
        error: {
          code: 'DEEPSEEK_QUOTA',
          message: '今日 DeepSeek 额度已用完，已切换免费模型',
          limit: { calls: LIMIT_CALLS, tokens: LIMIT_TOKENS },
          used: counter,
        },
      }, 429, g.headers);
    }
  }
  let r;
  try {
    r = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.2,
        max_tokens: maxTokens,
        response_format: { type: 'json_object' },
      }),
      signal: AbortSignal.timeout(30000),
    });
  } catch (e) {
    if (!owner) { try { await updateCounter(store, counterKey, c => ({ calls: Math.max(0, c.calls - 1), tokens: c.tokens })); } catch (e2) {} }
    return json({ error: { code: 'DEEPSEEK_UPSTREAM_FAILED', message: 'DeepSeek 暂时不可用' } }, 502, g.headers);
  }
  let d;
  try { d = await r.json(); } catch (e) {
    if (!owner) { try { await updateCounter(store, counterKey, c => ({ calls: Math.max(0, c.calls - 1), tokens: c.tokens })); } catch (e2) {} }
    return json({ error: { code: 'DEEPSEEK_UPSTREAM_FAILED', message: 'DeepSeek 暂时不可用' } }, 502, g.headers);
  }
  if (!r.ok) {
    if (!owner) { try { await updateCounter(store, counterKey, c => ({ calls: Math.max(0, c.calls - 1), tokens: c.tokens })); } catch (e2) {} }
    return json({ error: { code: 'DEEPSEEK_UPSTREAM_FAILED', message: 'DeepSeek 暂时不可用' }, upstream: d }, 502, g.headers);
  }
  if (!owner) {
    const total = Number((d.usage || {}).total_tokens) || 0;
    if (total > 0) {
      try {
        const updated = await updateCounter(store, counterKey, c => ({ calls: c.calls, tokens: c.tokens + total }));
        counter = updated.data;
      } catch (e) {}
    }
  }
  return json(d, 200, g.headers);
}
