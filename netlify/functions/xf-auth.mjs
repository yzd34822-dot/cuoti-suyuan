// 知源 · 讯飞语音识别临时鉴权（Netlify 版，不再依赖腾讯云 SCF）
import { createHmac } from 'node:crypto';
import { guard, json } from '../lib/common.mjs';

export default async function handler(req) {
  const g = guard(req, { name: 'xf-auth', method: 'GET', perMinute: 10, perDay: 60 });
  if (g.response) return g.response;
  const appid = process.env.XF_APPID || '';
  const apiKey = process.env.XF_API_KEY || '';
  const apiSecret = process.env.XF_API_SECRET || '';
  if (!appid || !apiKey || !apiSecret) {
    return json({ error: { code: 'VOICE_AUTH_NOT_CONFIGURED', message: '语音鉴权未配置' } }, 500, g.headers);
  }
  const host = 'iat-api.xfyun.cn';
  const date = new Date().toUTCString();
  const origin = `host: ${host}\ndate: ${date}\nGET /v2/iat HTTP/1.1`;
  const signature = createHmac('sha256', apiSecret).update(origin).digest('base64');
  const authOrigin = `api_key="${apiKey}", algorithm="hmac-sha256", headers="host date request-line", signature="${signature}"`;
  const authorization = Buffer.from(authOrigin, 'utf8').toString('base64');
  const url = `wss://${host}/v2/iat?authorization=${encodeURIComponent(authorization)}&date=${encodeURIComponent(date)}&host=${encodeURIComponent(host)}`;
  return json({ appid, url }, 200, g.headers);
}
