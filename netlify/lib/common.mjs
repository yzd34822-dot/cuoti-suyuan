// 知源自有云端接口的公共工具：来源校验、基础限流、JSON 响应。
const ALLOWED_ORIGINS = new Set([
  'https://yzd34822-dot.github.io',
  'https://cuoti-suyuan.netlify.app',
  'https://cuoti-api--cuoti-suyuan.netlify.app',
  'http://localhost:8080',
  'http://127.0.0.1:8080',
  'http://localhost:8888',
  'http://127.0.0.1:8888',
]);

const BUCKETS = new Map();

export function originAllowed(req) {
  const origin = req.headers.get('origin') || '';
  if (!origin || origin === 'null') return { allowed: true, origin };
  if (ALLOWED_ORIGINS.has(origin)) return { allowed: true, origin };
  return { allowed: false, origin };
}

export function corsHeaders(origin) {
  const h = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type',
    'Vary': 'Origin',
    'Cache-Control': 'no-store',
  };
  if (origin && origin !== 'null') h['Access-Control-Allow-Origin'] = origin;
  return h;
}

export function json(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...(headers || {}) },
  });
}

export function clientIp(req) {
  return req.headers.get('x-nf-client-connection-ip')
    || (req.headers.get('x-forwarded-for') || '').split(',')[0].trim()
    || 'unknown';
}

/** 进程内滑动窗口限流；每个函数的实例独立计数。 */
export function takeRateLimit(req, name, max, windowMs) {
  const now = Date.now();
  const key = name + ':' + clientIp(req);
  let b = BUCKETS.get(key);
  if (!b || now - b.start >= windowMs) {
    b = { start: now, count: 0 };
    BUCKETS.set(key, b);
  }
  b.count++;
  if (BUCKETS.size > 4000) {
    for (const [k, v] of BUCKETS) {
      if (now - v.start > 86_400_000) BUCKETS.delete(k);
    }
  }
  if (b.count > max) {
    return { ok: false, retryAfter: Math.max(1, Math.ceil((b.start + windowMs - now) / 1000)) };
  }
  return { ok: true };
}

export function guard(req, options) {
  const check = originAllowed(req);
  if (!check.allowed) return { response: json({ error: { code: 'ORIGIN_NOT_ALLOWED', message: 'origin not allowed' } }, 403) };
  const h = corsHeaders(check.origin);
  if (req.method === 'OPTIONS') return { response: new Response(null, { status: 204, headers: h }) };
  if (req.method !== (options && options.method || 'POST')) {
    return { response: json({ error: { code: 'METHOD_NOT_ALLOWED', message: 'method not allowed' } }, 405, h) };
  }
  const minute = options && options.perMinute ? takeRateLimit(req, (options.name || 'api') + ':m', options.perMinute, 60_000) : { ok: true };
  const day = options && options.perDay ? takeRateLimit(req, (options.name || 'api') + ':d', options.perDay, 86_400_000) : { ok: true };
  if (!minute.ok || !day.ok) {
    const retry = minute.retryAfter || day.retryAfter || 60;
    return { response: json({ error: { code: 'RATE_LIMITED', message: '请求太频繁，请稍后再试' } }, 429, { ...h, 'Retry-After': String(retry) }) };
  }
  return { headers: h };
}
