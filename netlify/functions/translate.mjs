// 知源 · AI 文字/图片接口（自有后端）
// 智谱 Key 配在 ZHIPU_KEY；未配置时暂时转发到旧的智谱 Vercel 部署。
import { guard, json } from '../lib/common.mjs';

const ALLOWED_MODELS = new Set(['glm-4-flash', 'glm-4v-flash']);
const MAX_BODY = 5_500_000;

function cleanMessage(message) {
  if (!message || typeof message !== 'object') return null;
  if (message.role !== 'system' && message.role !== 'user') return null;
  const content = message.content;
  if (typeof content === 'string') {
    if (!content.trim() || content.length > 40_000) return null;
    return { role: message.role, content };
  }
  if (!Array.isArray(content)) return null;
  const parts = [];
  for (const part of content) {
    if (!part || typeof part !== 'object') continue;
    if (part.type === 'text' && typeof part.text === 'string' && part.text.trim()) {
      parts.push({ type: 'text', text: part.text.slice(0, 20_000) });
    } else if (part.type === 'image_url' && part.image_url && typeof part.image_url.url === 'string') {
      const url = part.image_url.url;
      if (!url.startsWith('data:image/') || url.length > 4_500_000) return null;
      parts.push({ type: 'image_url', image_url: { url } });
    }
  }
  if (!parts.length) return null;
  return { role: message.role, content: parts };
}

export default async function handler(req) {
  const g = guard(req, { name: 'translate', perMinute: 30, perDay: 500 });
  if (g.response) return g.response;
  let raw;
  try { raw = await req.text(); } catch (e) { return json({ error: { code: 'BAD_BODY', message: 'bad body' } }, 400, g.headers); }
  if (raw.length > MAX_BODY) return json({ error: { code: 'TOO_LARGE', message: '请求过大' } }, 413, g.headers);
  let body;
  try { body = JSON.parse(raw); } catch (e) { return json({ error: { code: 'BAD_JSON', message: 'bad json' } }, 400, g.headers); }
  const model = String(body.model || 'glm-4-flash');
  if (!ALLOWED_MODELS.has(model)) return json({ error: { code: 'MODEL_NOT_ALLOWED', message: '不支持的模型' } }, 400, g.headers);
  if (!Array.isArray(body.messages) || !body.messages.length || body.messages.length > 12) {
    return json({ error: { code: 'BAD_MESSAGES', message: '消息数量不合法' } }, 400, g.headers);
  }
  const messages = body.messages.map(cleanMessage).filter(Boolean);
  if (messages.length !== body.messages.length || !messages.some(m => m.role === 'user')) {
    return json({ error: { code: 'BAD_MESSAGES', message: '消息内容不合法' } }, 400, g.headers);
  }
  const maxTokens = Math.max(64, Math.min(2000, Number(body.max_tokens) || 1200));
  const outBody = { model, messages, temperature: 0.2, max_tokens: maxTokens };

  let key = process.env.ZHIPU_KEY || '';
  if (!key || key === '[SENSITIVE]' || key.length < 20) key = '';
  const upstream = key
    ? 'https://open.bigmodel.cn/api/paas/v4/chat/completions'
    : (process.env.AI_UPSTREAM || 'https://cantogo-five.vercel.app/api/translate');
  const headers = { 'Content-Type': 'application/json' };
  if (key) headers.Authorization = 'Bearer ' + key;
  try {
    const r = await fetch(upstream, {
      method: 'POST',
      headers,
      body: JSON.stringify(outBody),
      signal: AbortSignal.timeout(45_000),
    });
    const text = await r.text();
    return new Response(text, {
      status: r.status,
      headers: { 'Content-Type': r.headers.get('content-type') || 'application/json; charset=utf-8', ...g.headers },
    });
  } catch (e) {
    return json({ error: { code: 'UPSTREAM_FAILED', message: 'AI 服务暂时不可用，请稍后再试' } }, 502, g.headers);
  }
}
