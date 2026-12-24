/* 错题溯源 · 单页应用 */
(function () {
  'use strict';
  const D = window.CUOTI || { concepts: [], questions: [], grades: [] };
  const byId = {}; D.concepts.forEach(c => byId[c.id] = c);
  const qById = {}; D.questions.forEach(q => qById[q.id] = q);
  const genQStore = [];
  try { (JSON.parse(localStorage.getItem('cuoti.genq') || '[]') || []).forEach(q => { if (q && q.id) { genQStore.push(q); qById[q.id] = q; } }); } catch (e) {}
  const GRADE_NAMES = ['七上', '七下', '八上', '八下', '九上', '九下'];
  const GCODES = { '七上': 'g7a', '七下': 'g7b', '八上': 'g8a', '八下': 'g8b', '九上': 'g9a', '九下': 'g9b' };
  const KEY = 'cuoti.v2';

  /* ---------- 存储 ---------- */
  function loadStore() {
    try { return JSON.parse(localStorage.getItem(KEY)) || { records: [], mastery: {} }; }
    catch (e) { return { records: [], mastery: {} }; }
  }
  function saveStore(s) { localStorage.setItem(KEY, JSON.stringify(s)); }
  let store = loadStore();

  function quickWrongs(limit) {
    const seen = new Set(), out = [];
    for (let i = store.records.length - 1; i >= 0; i--) {
      const r = store.records[i];
      if (!r.correct && qById[r.qid] && !seen.has(r.qid)) {
        seen.add(r.qid); out.push(qById[r.qid]);
        if (limit && out.length >= limit) break;
      }
    }
    return out;
  }
  function diffName(d) { d = +d || 1; return d >= 3 ? '难' : (d === 2 ? '中等' : '简单'); }

  const IS_MINE_APP = /CuotiMine/.test(navigator.userAgent || '');
  const IS_LOCAL_APP = /CuotiLocal\/1\.0/.test(navigator.userAgent || '') || /[?&]native=1(?:&|$)/.test(location.search);
  const USE_LOCAL_LECTURE_AUDIO = IS_LOCAL_APP && IS_MINE_APP;
  const CONSENT_KEY = 'cuoti.consent';
  const AI_CONSENT_KEY = 'cuoti.aiConsent';
  const CONSENT_VERSION = '2026-12-22-v3';
const TTS_URL = 'https://cuoti-api--cuoti-suyuan.netlify.app/api/tts';
const TEACH_TTS_URL = 'https://voice-preview--cuoti-suyuan.netlify.app/api/tts';
const USAGE_URL = 'https://cuoti-api--cuoti-suyuan.netlify.app/api/usage';
const USAGE_APP_VERSION = 'v68';
let usageInstallId = '';
try {
  usageInstallId = localStorage.getItem('cuoti.installId') || '';
  if (!usageInstallId) {
    usageInstallId = (window.crypto && crypto.randomUUID)
      ? crypto.randomUUID()
      : ('u-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
    localStorage.setItem('cuoti.installId', usageInstallId);
  }
} catch (e) { usageInstallId = 'u-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
function reportUsage(event, extra) {
  if (!hasConsent()) return;
  const body = Object.assign({
    uid: usageInstallId,
    app: IS_MINE_APP ? 'pro' : 'free',
    event,
    version: USAGE_APP_VERSION,
  }, extra || {});
  try {
    fetch(USAGE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      keepalive: true,
    }).catch(() => {});
  } catch (e) {}
}
let ttsOn = true;
try { if (localStorage.getItem('cuoti.tts') === '0') ttsOn = false; } catch (e) {}
let ttsQueue = [], ttsToken = 0, ttsAudio = null, ttsCancel = null, ttsRate = 1.25;
let ttsProgress = { active: false, loading: false, token: 0, segment: 0, segments: 1, segChars: [], totalChars: 0, audio: null };
const ttsBlobCache = new Map();
let ttsWaitTimer = null, ttsWaitStart = 0;
try {
  const savedRate = parseFloat(localStorage.getItem('cuoti.ttsRate') || '');
  if ([0.8, 1, 1.25, 1.5, 1.75].includes(savedRate)) ttsRate = savedRate;
} catch (e) {}
function stopTTS() {
  ttsToken++; ttsQueue = [];
  setTtsWait(false);
  ttsProgress.active = false;
  ttsProgress.audio = null;
  if (ttsCancel) { try { ttsCancel(); } catch (e) {} ttsCancel = null; }
  if (ttsAudio) { try { ttsAudio.onended = null; ttsAudio.onerror = null; ttsAudio.pause(); } catch (e) {} ttsAudio = null; }
}
function ttsCleanText(t) {
  let x = String(t || '');
  x = x.replace(/\*\*|`|#+/g, ' ');
  x = x.replace(/＋/g, '+').replace(/－/g, '-').replace(/＝/g, '=').replace(/／/g, '/');
  x = x.replace(/\^2/g, '的平方').replace(/\^3/g, '的立方');
  x = x.replace(/²/g, '的平方').replace(/³/g, '的立方');
  x = x.replace(/√/g, '根号').replace(/±/g, '正负').replace(/∓/g, '负正');
  x = x.replace(/≤/g, '小于等于').replace(/≥/g, '大于等于').replace(/≠/g, '不等于').replace(/≈/g, '约等于');
  x = x.replace(/×/g, '乘').replace(/·/g, '乘').replace(/÷/g, '除以');
  x = x.replace(/[【】\[\]｛｝{}]/g, '括号').replace(/[（）()]/g, '括号');
  x = x.replace(/∠/g, '角').replace(/△/g, '三角形').replace(/π/g, '派').replace(/°/g, '度');
  x = x.replace(/：/g, '，').replace(/;/g, '；').replace(/,/g, '，');
  x = x.replace(/[−–—]/g, '-');
  // 负号：出现在开头/左括号/等号/运算符/逗号后面且紧跟数字 → 读“负”
  x = x.replace(/(^|[（(，,=+\-×÷\s])-(?=\d)/g, '$1负');
  // 加减乘除、等号、不等号
  x = x.replace(/\s*\+\s*/g, '加').replace(/\s*=\s*/g, '等于');
  x = x.replace(/-/g, '减').replace(/\s*\/\s*/g, '除以');
  x = x.replace(/</g, '小于').replace(/>/g, '大于');
  // 括号读出来，并留一点停顿
  x = x.replace(/括号/g, '，括号，');
  x = x.replace(/["“”‘’]/g, '').replace(/\s+/g, ' ');
  x = x.replace(/，{2,}/g, '，').replace(/^[，\s]+|[，\s]+$/g, '');
  x = x.replace(/\n+/g, '。');
  return x.trim();
}
function splitForTts(text, maxLen) {
  const segs = []; let cur = '';
  for (const ch of text) {
    cur += ch;
    if (/[。！？；.!?;]/.test(ch) && cur.length >= 60) { segs.push(cur); cur = ''; }
    else if (cur.length >= maxLen) { segs.push(cur); cur = ''; }
  }
  if (cur.trim()) segs.push(cur);
  return segs;
}
function ttsWaitText() {
  const sec = Math.max(0, (Date.now() - ttsWaitStart) / 1000);
  return '正在准备林老师语音 ' + sec.toFixed(1) + 's';
}
function setTtsWait(on) {
  if (on) {
    if (!ttsProgress.loading || !ttsWaitStart) { ttsProgress.loading = true; ttsWaitStart = Date.now(); }
    if (!ttsWaitTimer) ttsWaitTimer = setInterval(() => {
      const el = document.getElementById('lec-tts-wait-text');
      if (el) el.textContent = ttsWaitText();
    }, 200);
    if (!document.getElementById('lec-tts-wait')) { try { toast('正在准备林老师语音，请稍等…'); } catch (e) {} }
  } else {
    ttsProgress.loading = false;
    ttsWaitStart = 0;
    if (ttsWaitTimer) { clearInterval(ttsWaitTimer); ttsWaitTimer = null; }
  }
  const box = document.getElementById('lec-tts-wait');
  if (box) box.hidden = !ttsProgress.loading;
  const txt = document.getElementById('lec-tts-wait-text');
  if (txt && ttsProgress.loading) txt.textContent = ttsWaitText();
}
let lastSpokenText = '';
async function speakText(text, onDone, startFraction = 0) {
  stopTTS();
  if (!(await ensureAiConsent())) return;
  if (!ttsOn) return;
  const clean = ttsCleanText(text);
  if (!clean) { if (onDone) onDone(); return; }
  reportUsage('tts', { chars: clean.length });
  lastSpokenText = text;
  const segs = splitForTts(clean, 140);
  const token = ++ttsToken;
  startFraction = Math.max(0, Math.min(0.9999, Number(startFraction) || 0));
  const totalChars = segs.reduce((n, s) => n + s.length, 0) || 1;
  let startSeg = 0, startOffset = 0;
  if (startFraction > 0) {
    const target = startFraction * totalChars;
    let acc = 0;
    for (let i = 0; i < segs.length; i++) {
      const len = segs[i].length;
      if (target < acc + len || i === segs.length - 1) {
        startSeg = i;
        startOffset = len ? Math.max(0, Math.min(1, (target - acc) / len)) : 0;
        break;
      }
      acc += len;
    }
  }
  ttsProgress = {
    active: true, loading: true, token, segment: startSeg, segments: segs.length,
    segChars: segs.map(s => s.length),
    totalChars,
    audio: null,
  };
  setTtsWait(true);
  const loadSeg = async i => {
    const key = segs[i];
    if (ttsBlobCache.has(key)) return ttsBlobCache.get(key);
    const base = TTS_URL + '?lang=zh&text=' + encodeURIComponent(key);
    // 优先用「林老师」原声（VoxCPM）；服务繁忙时再回退到默认语音。
    let r = await fetch(base + '&provider=voxcpm');
    if (!r.ok) r = await fetch(base);
    if (!r.ok) throw new Error('TTS HTTP ' + r.status);
    const blob = await r.blob();
    if (ttsBlobCache.size > 120) ttsBlobCache.clear();
    ttsBlobCache.set(key, blob);
    return blob;
  };
  let nextBlob = loadSeg(startSeg);
  nextBlob.catch(() => {});
  for (let i = startSeg; i < segs.length; i++) {
    if (token !== ttsToken) return;
    try {
      const blob = await nextBlob;
      if (token !== ttsToken) return;
      // 当前段播放时提前取下一段，减少每段之间的等待。
      const following = i + 1 < segs.length ? loadSeg(i + 1) : null;
      if (following) following.catch(() => {});
      nextBlob = following;
      const url = URL.createObjectURL(blob);
      if (token !== ttsToken) { URL.revokeObjectURL(url); return; }
      await new Promise((res, rej) => {
        const a = new Audio(url); ttsAudio = a; try { a.playbackRate = ttsRate; } catch (e) {}
        ttsProgress.segment = i;
        ttsProgress.audio = a;
        let settled = false;
        const finish = () => { if (settled) return; settled = true; if (ttsCancel === cancel) ttsCancel = null; if (ttsAudio === a) ttsAudio = null; res(); };
        const cancel = () => { a.onended = null; a.onerror = null; try { a.pause(); } catch (e) {} URL.revokeObjectURL(url); finish(); };
        ttsCancel = cancel;
        a.onended = () => { URL.revokeObjectURL(url); finish(); };
        a.onerror = () => { URL.revokeObjectURL(url); if (ttsCancel === cancel) ttsCancel = null; if (ttsAudio === a) ttsAudio = null; if (!settled) { settled = true; rej(new Error('音频播放失败')); } };
        if (token !== ttsToken) { cancel(); return; }
        if (i === startSeg && startOffset > 0) {
          const applyOffset = () => {
            try {
              const d = Number(a.duration);
              if (isFinite(d) && d > 0) a.currentTime = Math.max(0, Math.min(d - 0.03, startOffset * d));
            } catch (e) {}
          };
          if (a.readyState >= 1) applyOffset();
          else a.addEventListener('loadedmetadata', applyOffset, { once: true });
        }
        const pr = a.play();
        if (pr && pr.then) pr.then(() => { if (i === startSeg) setTtsWait(false); }).catch(() => {});
        if (pr && pr.catch) pr.catch((e) => { if (settled) return; settled = true; rej(e); });
      });
      if (token !== ttsToken) return;
    } catch (e) {
      if (token !== ttsToken) return;
      setTtsWait(false);
      console.warn('TTS 失败', e);
      if (i === startSeg) toast('朗读加载失败：' + (e.message || e));
      return;
    }
  }
  if (token === ttsToken && onDone) onDone();
}
function playLocalLectureAudio(url, startFraction, onDone) {
  return new Promise((resolve, reject) => {
    const token = ++ttsToken;
    const a = new Audio(url);
    let settled = false;
    let started = false;
    const progress = { active: true, token, segment: 0, segments: 1, segChars: [1], totalChars: 1, audio: a };
    ttsProgress = progress;
    ttsAudio = a;
    try { a.preload = 'auto'; a.playbackRate = ttsRate; } catch (e) {}
    const cleanup = () => {
      if (ttsAudio === a) ttsAudio = null;
      if (ttsCancel === cancel) ttsCancel = null;
    };
    const cancel = () => {
      if (settled) return;
      settled = true;
      try { a.onended = null; a.onerror = null; a.pause(); } catch (e) {}
      cleanup();
      resolve('cancel');
    };
    ttsCancel = cancel;
    a.onended = () => {
      if (settled) return;
      settled = true;
      cleanup();
      if (onDone) { try { onDone(); } catch (e) {} }
      resolve('done');
    };
    a.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('本地朗读音频加载失败'));
    };
    const start = () => {
      if (started) return;
      started = true;
      const f = Math.max(0, Math.min(0.9999, Number(startFraction) || 0));
      if (f > 0) {
        try {
          const d = Number(a.duration);
          if (isFinite(d) && d > 0) a.currentTime = Math.max(0, Math.min(d - 0.03, f * d));
        } catch (e) {}
      }
      const pr = a.play();
      if (pr && pr.catch) pr.catch((e) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(e);
      });
    };
    if (a.readyState >= 1) start();
    else a.addEventListener('loadedmetadata', start, { once: true });
  });
}
function slideSpeechText(p, idx) {
  if (!p) return '';
  const parts = [];
  if (p.tag) parts.push('这一页是' + p.tag + '。');
  if (p.title) parts.push(p.title + '。');
  (p.lines || []).forEach(l => parts.push(l));
  if (p.formula) parts.push('式子：' + p.formula);
  return parts.join('');
}
function explainSpeechText(d) {
  if (d.pages && d.pages.length) {
    const ps = [];
    d.pages.forEach((p, i) => ps.push('第' + (i + 1) + '页。' + slideSpeechText(p, i)));
    if (d.key) ps.push('关键：' + d.key);
    if (d.hint) ps.push('下一步：' + d.hint);
    return ps.join('。');
  }
  const parts = [];
  if (d.summary) parts.push(d.summary);
  (d.steps || []).forEach((st, i) => parts.push('第' + (i + 1) + '步，' + (st.title || '') + '。' + (st.detail || '')));
  if (d.key) parts.push('关键：' + d.key);
  if (d.pitfall) parts.push('易错：' + d.pitfall);
  if (d.hint) parts.push('下一步：' + d.hint);
  return parts.join('。');
}
function setTtsOn(v) {
  ttsOn = !!v;
  try { localStorage.setItem('cuoti.tts', ttsOn ? '1' : '0'); } catch (e) {}
  document.querySelectorAll('[data-tts-toggle]').forEach(b => { b.classList.toggle('on', ttsOn); b.textContent = ttsOn ? '🔊 朗读开' : '🔇 朗读关'; });
  if (!ttsOn) stopTTS();
  else if (lastSpokenText) speakText(lastSpokenText);
}

const AI_API = 'https://cuoti-api--cuoti-suyuan.netlify.app/api/translate';
const DEEPSEEK_PROXY = 'https://cuoti-api--cuoti-suyuan.netlify.app/api/deepseek';
const DIAG_SYS = '你是「错题溯源」的数学诊断老师。学生做错了一道题，并（可选地）说了他的思路。你要判断他真正卡住的是哪一个前置概念，而不是笼统地说粗心或"这题不会"。规则：1. 只依据学生真的说过的内容判断；不要编造他没说过的话。如果他没说思路，就根据题目所依赖的概念与权重，选最可能的主考点/前置概念。2. conceptId 必须来自给出的 candidates 列表。优先选具体的前置概念，不要选笼统的"计算"。3. 不要直接给出这道题的最终答案；给一个能让他自己迈下一步的提示（hint）和一个只用于自查的追问（followup）。followup 不要对数学概念下结论、不要编造例子，只问“这一步为什么这样做/这个知识点怎么用”之类的问题。4. breakpoint 用一句话复述他思路里断掉或出错的地方（如果他没说思路，写"没有说思路，按题目依赖推断"）。5. 输出严格 JSON，字段：verdict、conceptId、conceptName、confidence、breakpoint、why、hint、reviewRef、followup。';
let aiCfg = { dsKey: '', use: false };
try { aiCfg = Object.assign(aiCfg, JSON.parse(localStorage.getItem('cuoti.ai') || '{}')); } catch (e) {}
let aiPanelOpen = false;
try { aiPanelOpen = localStorage.getItem('cuoti.showAi') === '1'; } catch (e) {}
function aiPanelVisible() { return aiPanelOpen; }
function saveAiCfg() { try { localStorage.setItem('cuoti.ai', JSON.stringify(aiCfg)); } catch (e) {} }
// 支持 #dskey=xxx 一键绑定 DeepSeek（hash 不会发到服务器，保存后立刻从地址栏清掉）
try {
  const hm = location.hash.match(/dskey=([^&]+)/);
  if (hm) {
    if (IS_MINE_APP) { aiCfg.dsKey = decodeURIComponent(hm[1]).trim(); aiCfg.use = !!aiCfg.dsKey; saveAiCfg(); }
    history.replaceState(null, '', location.pathname + location.search);
  }
} catch (e) {}
async function dsChat(system, user, maxTokens) {
  // DeepSeek V4.1 Flash（deepseek-flash）默认；可在「我的 → AI 模型」切到 V4 Pro（deepseek-v4-pro）。
  // Pro/内置 Key 版走自有代理，按设备限额；网页/自备 Key 版保留直连。
  const model = aiCfg.dsModel === 'pro' ? 'deepseek-v4-pro' : 'deepseek-flash';
  let r;
  if (IS_MINE_APP) {
    r = await fetch(DEEPSEEK_PROXY, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        uid: usageInstallId,
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        temperature: 0.2,
        max_tokens: maxTokens || 1600,
        response_format: { type: 'json_object' }
      })
    });
  } else {
    r = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + aiCfg.dsKey },
      body: JSON.stringify({ model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }], temperature: 0.2, max_tokens: maxTokens || 1600, response_format: { type: 'json_object' } })
    });
  }
  if (!r.ok) {
    if (r.status === 429) {
      let err = null;
      try { err = await r.json(); } catch (e) {}
      if (err && err.error && err.error.code === 'DEEPSEEK_QUOTA') {
        showQuotaNotice();
        return await llmChat(system, user, 'glm-4-flash', maxTokens);
      }
    }
    throw new Error('DeepSeek HTTP ' + r.status);
  }
  const d = await r.json();
  try {
    const u = d.usage || {};
    reportUsage('ai', { model, provider: 'deepseek', prompt_tokens: u.prompt_tokens || 0, completion_tokens: u.completion_tokens || 0, total_tokens: u.total_tokens || 0 });
  } catch (e) {}
  const c = (d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content) || '';
  const m = c.match(/\{[\s\S]*\}/); if (!m) throw new Error('no json');
  return JSON.parse(m[0]);
}
function showQuotaNotice() {
  try {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = '今日 DeepSeek 额度已用完，已自动切换免费模型';
    t.classList.add('show');
    clearTimeout(showQuotaNotice._t);
    showQuotaNotice._t = setTimeout(() => t.classList.remove('show'), 4200);
  } catch (e) {}
}
function dsEnabled() { return !!(aiCfg.use && (aiCfg.dsKey || '').trim()); }
async function askAI(system, user, maxTokens) {
  if (!(await ensureAiConsent())) throw new Error('AI_CONSENT_DENIED');
  if (dsEnabled()) {
    try { return await dsChat(system, user, maxTokens); }
    catch (e) { console.warn('DeepSeek 调用失败，改用免费模型', e); }
  }
  return llmChat(system, user, 'glm-4-flash', maxTokens);
}
async function llmChat(system, user, model, maxTokens) {
  const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 30000);
  let r;
  try {
    r = await fetch(AI_API, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: model || 'glm-4-flash', messages: [{ role: 'system', content: system }, { role: 'user', content: user }], temperature: 0.2, max_tokens: maxTokens || 1600 }),
      signal: ctl.signal });
  } finally { clearTimeout(tm); }
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const d = await r.json();
  try {
    const u = d.usage || {};
    reportUsage('ai', { model: model || 'glm-4-flash', provider: 'llm', prompt_tokens: u.prompt_tokens || 0, completion_tokens: u.completion_tokens || 0, total_tokens: u.total_tokens || 0 });
  } catch (e) {}
  const msg = d && d.choices && d.choices[0] && d.choices[0].message;
  const c = msg ? (msg.content || msg.reasoning_content || '') : '';
  const m = c.match(/\{[\s\S]*\}/); if (!m) throw new Error('no json');
  let t = m[0];
  try { return JSON.parse(t); } catch (e) {
    // 模型偶尔写成 "key": "关键点": "值" —— 去掉重复的标签再解析
    t = t.replace(/("(?:key|pitfall|hint|summary|title|detail|answer|explain|reason|step|comment|concept|why|note|errorStep|verdict|breakpoint|reviewRef|followup|conceptName)":\s*)"[^"]*":\s*"/g, '$1"');
    t = t.replace(/,\s*([}\]])/g, '$1');
    return JSON.parse(t);
  }
}
const $ = (sel, root) => (root || document).querySelector(sel);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // 把题面/选项/解析里常见的 a/b 分式显示成竖式分数（不改答案判定）
  const FRACTION_RE = /(\([^()]+\)|[A-Za-z0-9√π²³⁴°%.−-]+)\s*\/\s*(\([^()]+\)|[A-Za-z0-9√π²³⁴°%.−-]+)/g;
  function mathHtml(text) {
    const safe = esc(text);
    return safe.replace(FRACTION_RE, (m, n, d) => {
      const strip = x => {
        x = x.trim();
        if (x.length > 1 && x[0] === '(' && x[x.length - 1] === ')') x = x.slice(1, -1).trim();
        return x;
      };
      n = strip(n); d = strip(d);
      if (!n || !d) return m;
      return `<span class="frac" role="math"><span class="fnum">${n}</span><span class="fden">${d}</span></span>`;
    });
  }

  const main = $('#main');
  let view = 'home';
  let session = null;
  let lecture = null;
  let teachCall = null;
  let lecTimelineTimer = null;
  let sheetOpen = false;
  let updateState = null;
  let updateChecking = false;
  let updateDialog = null;
  let updateCheckTimer = null;
  const updateShownContent = {};
  const UPDATE_ANNOUNCED_KEY = 'cuoti.update.announcedContent';
  const UPDATE_SNOOZE_KEY = 'cuoti.update.snooze';
  let renderedView = '';
  const navScroll = {};

  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 1800);
  }
  function gradeOf(q) { return q.grade; }
  function primaryConcept(q) {
    const entries = Object.entries(q.concepts || {}).sort((a, b) => b[1] - a[1]);
    return entries.length ? entries[0][0] : null;
  }
  function conceptChapter(cid) { return (byId[cid] && byId[cid].chapter) || ''; }
  function qChapter(q) { const cid = primaryConcept(q); return conceptChapter(cid) || q.chapter || '其他'; }

  /* ---------- 导航 ---------- */
  function scrollKeyFor(v) {
    if (v === 'concept') return 'concept:' + (currentConcept || '');
    if (v === 'lecture') return 'lecture:' + (lecture ? lecture.cid : '');
    return v;
  }
  function nav(v, opts) {
    opts = opts || {};
    const fromView = renderedView || view;
    if (fromView && fromView !== v) {
      const key = scrollKeyFor(fromView);
      if (key) navScroll[key] = window.scrollY || window.pageYOffset || 0;
    }
    const restoreY = opts.restore ? (navScroll[scrollKeyFor(v)] || 0) : 0;
    view = v; sheetOpen = false; $('#sheet').classList.add('hidden');
    if (v !== 'teach' && teachCall) teachStopCall();
    if (v !== 'lecture') { const cr = document.getElementById('classroom'); if (cr) cr.remove(); document.body.classList.remove('classroom-on'); }
    stopTTS(); mapActive = false; if (mapRaf) { cancelAnimationFrame(mapRaf); mapRaf = 0; }
    document.querySelectorAll('#tabbar button').forEach(b => {
      b.classList.toggle('on', b.dataset.nav === v || (v === 'quiz' && b.dataset.nav === 'home') || (v === 'photo' && b.dataset.nav === 'home') || (v === 'concept' && b.dataset.nav === 'map'));
    });
    if (v === 'home') renderHome();
    else if (v === 'map') renderMap();
    else if (v === 'me') renderMe();
    else if (v === 'concept') renderConcept();
    else if (v === 'photo') renderPhoto();
    else if (v === 'quiz') renderQuiz();
    else if (v === 'lecture') renderLecture();
    else if (v === 'teach') renderTeach();
    renderedView = v;
    if (restoreY > 0) {
      requestAnimationFrame(() => window.scrollTo(0, restoreY));
    } else {
      window.scrollTo({ top: 0 });
    }
  }

  async function forceUpdate() {
    const btn = $('#btnForceUpdate');
    if (btn) { btn.disabled = true; btn.textContent = '正在更新…'; }
    try {
      const regs = navigator.serviceWorker ? await navigator.serviceWorker.getRegistrations() : [];
      await Promise.all(regs.map(r => r.unregister()));
    } catch (e) {}
    try { if (window.caches) { const keys = await caches.keys(); await Promise.all(keys.map(k => caches.delete(k))); } } catch (e) {}
    location.replace(location.pathname + '?u=' + Date.now());
  }

  /* ---------- 云端内容更新 / APK 更新提示 ---------- */
  function updateNativeAvailable() {
    return !!(window.CuotiNative && typeof window.CuotiNative.getUpdateState === 'function'
      && typeof window.CuotiNative.checkForUpdates === 'function');
  }
  function updateAnnouncedContent() {
    try { return parseInt(localStorage.getItem(UPDATE_ANNOUNCED_KEY) || '0', 10) || 0; }
    catch (e) { return 0; }
  }
  function setUpdateAnnouncedContent(code) {
    try { localStorage.setItem(UPDATE_ANNOUNCED_KEY, String(code)); } catch (e) {}
  }
  function updateSnoozeInfo() {
    try { return JSON.parse(localStorage.getItem(UPDATE_SNOOZE_KEY) || 'null'); } catch (e) { return null; }
  }
  function updateInfoText() {
    if (!IS_LOCAL_APP) return '点一下会清掉缓存、重新加载最新版；题库、讲解都会自动更新，只有图标/权限这类壳的变化才需重装 APK。';
    const s = updateState || {};
    if (+s.pendingContentVersionCode > +s.activeContentVersionCode) {
      return '新内容 ' + (s.pendingContentVersion || '') + ' 已下载，重启后生效。';
    }
    return '内容自动更新，启动时后台检查；只有 App 壳更新才需要安装新版。当前 App '
      + (s.appVersionName || '') + ' · 内容 ' + (s.activeContentVersion || '');
  }
  function refreshUpdateUi() {
    const btn = $('#btnForceUpdate');
    const info = $('#updateInfo');
    if (info) info.textContent = updateInfoText();
    if (btn && IS_LOCAL_APP) {
      btn.disabled = updateChecking;
      btn.textContent = updateChecking ? '正在检查更新…' : '检查更新';
    }
  }
  function initUpdateBridge() {
    if (!updateNativeAvailable()) return;
    try { updateState = JSON.parse(window.CuotiNative.getUpdateState() || '{}') || {}; }
    catch (e) { updateState = {}; }
    const active = +updateState.activeContentVersionCode || 0;
    if (!updateAnnouncedContent() && active) setUpdateAnnouncedContent(active);
    updateChecking = !!updateState.checking;
    refreshUpdateUi();
  }
  function checkUpdates(manual) {
    if (!updateNativeAvailable()) return false;
    if (updateChecking) return false;
    updateChecking = true;
    refreshUpdateUi();
    clearTimeout(updateCheckTimer);
    updateCheckTimer = setTimeout(() => {
      updateChecking = false;
      refreshUpdateUi();
      if (manual) toast('检查更新超时，请稍后再试');
    }, 90000);
    try { window.CuotiNative.checkForUpdates(!!manual); }
    catch (e) {
      updateChecking = false;
      refreshUpdateUi();
      if (manual) toast('无法检查更新');
      return false;
    }
    return true;
  }
  function startUpdater() {
    if (!IS_LOCAL_APP || !updateNativeAvailable()) return;
    maybeAnnounceActiveContent();
    checkUpdates(false);
  }
  function closeUpdateDialog() {
    const d = updateDialog;
    updateDialog = null;
    if (d && d.mask && d.mask.parentNode) d.mask.parentNode.removeChild(d.mask);
  }
  function showUpdateDialog(opts) {
    closeUpdateDialog();
    const mask = document.createElement('div');
    mask.id = 'update-mask';
    mask.className = 'update-mask';
    mask.dataset.required = opts.required ? '1' : '0';
    const notes = (Array.isArray(opts.notes) ? opts.notes : [])
      .map(x => String(x == null ? '' : x).trim()).filter(Boolean).slice(0, 12);
    const notesHtml = notes.length
      ? '<ul class="update-notes">' + notes.map(n => '<li>' + esc(n) + '</li>').join('') + '</ul>'
      : '<div class="update-empty">内容已更新，可以继续使用。</div>';
    mask.innerHTML = `<div class="update-card" role="dialog" aria-modal="true" aria-labelledby="updateTitle">
      <div class="update-kicker">${esc(opts.kicker || '题脉更新')}</div>
      <h3 id="updateTitle">${esc(opts.title || '')}</h3>
      ${opts.subtitle ? `<div class="update-sub">${esc(opts.subtitle)}</div>` : ''}
      ${notesHtml}
      ${opts.meta ? `<div class="update-meta">${esc(opts.meta)}</div>` : ''}
      <div class="update-actions">
        <button class="btn primary block" id="updatePrimary">${esc(opts.primaryLabel || '知道了')}</button>
        ${opts.secondaryLabel ? `<button class="btn ghost block" id="updateSecondary">${esc(opts.secondaryLabel)}</button>` : ''}
      </div>
      ${opts.required ? '' : '<button class="update-x" aria-label="关闭" id="updateClose">✕</button>'}
    </div>`;
    document.body.appendChild(mask);
    updateDialog = { mask, opts };
    const primary = mask.querySelector('#updatePrimary');
    const secondary = mask.querySelector('#updateSecondary');
    const close = mask.querySelector('#updateClose');
    if (primary) primary.addEventListener('click', () => { if (opts.onPrimary) opts.onPrimary(); });
    if (secondary) secondary.addEventListener('click', () => { if (opts.onSecondary) opts.onSecondary(); });
    if (close) close.addEventListener('click', () => {
      if (opts.onSecondary) opts.onSecondary(); else closeUpdateDialog();
    });
    mask.addEventListener('click', e => {
      if (e.target !== mask) return;
      if (opts.required) return;
      if (opts.onSecondary) opts.onSecondary(); else closeUpdateDialog();
    });
  }
  function showAppUpdate(app, manual) {
    const required = !!app.required;
    if (!required) {
      const snooze = updateSnoozeInfo();
      if (!manual && snooze && +snooze.code === +app.versionCode && Date.now() < +snooze.until) return false;
    }
    if (updateDialog) return true;
    const notes = Array.isArray(app.notes) ? app.notes : [];
    const size = Number(app.size) || 0;
    const subtitle = required
      ? '当前版本过旧，需要更新后才能继续使用。'
      : (size > 0 ? '安装包约 ' + Math.max(1, Math.round(size / 1048576)) + ' MB，下载完成后会自动打开系统安装器。' : '下载完成后会自动打开系统安装器。');
    showUpdateDialog({
      kicker: required ? '必须更新' : '发现新版本',
      title: '题脉 ' + (app.versionName || '') + ' 已发布',
      subtitle,
      notes,
      meta: '当前版本 ' + ((updateState && updateState.appVersionName) || ''),
      primaryLabel: '立即更新',
      secondaryLabel: required ? '' : '稍后再说',
      required,
      onPrimary: () => {
        closeUpdateDialog();
        try { window.CuotiNative.downloadAppUpdate(); } catch (e) { toast('无法开始下载，请稍后重试'); }
      },
      onSecondary: () => {
        try {
          localStorage.setItem(UPDATE_SNOOZE_KEY, JSON.stringify({ code: app.versionCode, until: Date.now() + 24 * 3600 * 1000 }));
        } catch (e) {}
        closeUpdateDialog();
      }
    });
    return true;
  }
  function showContentUpdate(info) {
    const ready = !!info.ready;
    const code = +info.code || 0;
    const notes = Array.isArray(info.notes) ? info.notes : [];
    showUpdateDialog({
      kicker: '内容更新',
      title: ready ? '新内容已下载' : '内容已更新',
      subtitle: ready ? '题库、课件或音频已更新，下次启动生效；也可以现在立即重启。' : ('已更新到 ' + (info.version || '')),
      notes,
      meta: '内容版本 ' + (info.version || ''),
      primaryLabel: ready ? '立即重启' : '知道了',
      secondaryLabel: ready ? '稍后再说' : '',
      required: false,
      onPrimary: () => {
        setUpdateAnnouncedContent(code);
        closeUpdateDialog();
        if (ready) {
          setTimeout(() => {
            try { window.CuotiNative.reloadForContentUpdate(); }
            catch (e) { location.reload(); }
          }, 120);
        }
      },
      onSecondary: () => {
        setUpdateAnnouncedContent(code);
        closeUpdateDialog();
      }
    });
  }
  function maybeAnnounceActiveContent() {
    if (!IS_LOCAL_APP || !updateState) return;
    if (!updateState.activeContentFromOta) return;
    const active = +updateState.activeContentVersionCode || 0;
    if (active && active > updateAnnouncedContent()) {
      updateShownContent['a' + active] = true;
      showContentUpdate({
        code: active,
        version: updateState.activeContentVersion || String(active),
        notes: updateState.activeContentNotes || [],
        ready: false
      });
    }
  }
  function onUpdateEvent(ev) {
    if (!ev || !ev.type) return;
    if (ev.type === 'check-start') {
      updateChecking = true;
      refreshUpdateUi();
      return;
    }
    if (ev.type === 'download-start') {
      toast('开始下载新版安装包…');
      return;
    }
    if (ev.type === 'download-complete') {
      toast('下载完成，正在打开系统安装器');
      return;
    }
    if (ev.type === 'download-error') {
      toast(ev.message || '下载失败，请稍后重试');
      return;
    }
    if (ev.type !== 'check-result') return;
    clearTimeout(updateCheckTimer);
    updateCheckTimer = null;
    updateChecking = false;
    if (ev.content) {
      updateState = updateState || {};
      updateState.activeContentVersionCode = ev.content.activeVersionCode;
      updateState.activeContentVersion = ev.content.activeVersion;
      updateState.activeContentNotes = ev.content.activeNotes || [];
      updateState.pendingContentVersionCode = ev.content.pendingVersionCode;
      updateState.pendingContentVersion = ev.content.pendingVersion || '';
      updateState.pendingContentNotes = ev.content.pendingNotes || [];
      updateState.activeContentFromOta = !!ev.content.activeFromOta;
    }
    refreshUpdateUi();
    if (ev.error) {
      if (ev.manual) toast(ev.error);
      return;
    }
    if (ev.appUpdate && showAppUpdate(ev.appUpdate, !!ev.manual)) return;
    const c = ev.content || {};
    const pending = +c.pendingVersionCode || 0;
    const active = +c.activeVersionCode || 0;
    if (pending > active) {
      if (!updateShownContent['p' + pending] && pending > updateAnnouncedContent()) {
        updateShownContent['p' + pending] = true;
        showContentUpdate({
          code: pending,
          version: c.pendingVersion || String(pending),
          notes: c.pendingNotes || [],
          ready: true
        });
        return;
      }
    } else if (active && active > updateAnnouncedContent() && c.activeFromOta) {
      if (!updateShownContent['a' + active]) {
        updateShownContent['a' + active] = true;
        showContentUpdate({
          code: active,
          version: c.activeVersion || String(active),
          notes: c.activeNotes || [],
          ready: false
        });
        return;
      }
    }
    if (ev.manual) {
      if (pending > active) toast('新内容已下载，重启后生效');
      else toast('已是最新版本');
    }
  }
  window.CuotiUpdate = { onEvent: onUpdateEvent };

  /* ---------- 隐私同意、协议查看 ---------- */
  function consentInfo() {
    try { return JSON.parse(localStorage.getItem(CONSENT_KEY) || 'null'); } catch (e) { return null; }
  }
  function hasConsent() {
    const c = consentInfo();
    return !!(c && c.version === CONSENT_VERSION);
  }
  function saveConsent() {
    try { localStorage.setItem(CONSENT_KEY, JSON.stringify({ version: CONSENT_VERSION, ts: Date.now() })); localStorage.setItem(AI_CONSENT_KEY, '1'); } catch (e) {}
  }
  function openLegalDoc(kind) {
    const page = kind === 'terms' ? 'terms.html' : 'privacy.html';
    const title = kind === 'terms' ? '题脉用户协议' : '题脉隐私政策';
    const old = document.getElementById('legal-mask'); if (old) old.remove();
    const mask = document.createElement('div');
    mask.id = 'legal-mask'; mask.className = 'legal-mask';
    mask.innerHTML = `<div class="legal-sheet">
      <div class="legal-bar"><b>${title}</b><button class="legal-close" aria-label="关闭" data-close-legal>✕</button></div>
      <iframe class="legal-frame" title="${title}" src="${page}"></iframe>
    </div>`;
    document.body.appendChild(mask);
    const close = () => mask.remove();
    mask.querySelector('[data-close-legal]').addEventListener('click', close);
    mask.addEventListener('click', e => { if (e.target === mask) close(); });
    const onKey = e => { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', onKey); } };
    document.addEventListener('keydown', onKey);
  }
  function clearLocalAppData() {
    try {
      Object.keys(localStorage).filter(k => k.indexOf('cuoti.') === 0).forEach(k => localStorage.removeItem(k));
    } catch (e) {}
  }
  function showConsent() {
    if (document.getElementById('consent-mask')) return;
    const mask = document.createElement('div');
    mask.id = 'consent-mask'; mask.className = 'consent-mask';
    mask.innerHTML = `<div class="consent-card">
      <div class="consent-brand"><span class="logo">脉</span><span class="brand-name">题脉</span></div>
      <h2>欢迎使用题脉</h2>
      <p>开始前，请阅读并同意以下协议。点击“同意并进入”即表示你已阅读并同意《用户协议》和《隐私政策》，其中包括使用 AI 讲解、拍照批改、语音输入/朗读时，将必要的文字、图片、语音发送给第三方服务处理（可能涉及跨境传输）；同时会记录随机设备标识、设备信息和调用次数，用于统计使用量，不会上传题目内容或对话。我们只会在你主动使用对应功能时申请相机、麦克风权限。</p>
      <div class="consent-legal-links">
        <button type="button" data-legal="terms">《用户协议》</button>
        <button type="button" data-legal="privacy">《隐私政策》</button>
      </div>
      <label class="consent-check"><input type="checkbox" id="consent-check"><span>我已阅读并同意上述协议</span></label>
      <button class="btn primary block" id="consent-agree" disabled>同意并进入</button>
      <button class="btn ghost block" id="consent-refuse" style="margin-top:8px">不同意</button>
      <div class="consent-hint" id="consent-hint">如你未满 14 周岁，请在监护人陪同下阅读并同意。同意后，应用内的 AI、拍照批改和语音功能均按同一份同意使用，不再重复弹窗。</div>
    </div>`;
    document.body.appendChild(mask);
    const cb = mask.querySelector('#consent-check');
    const ok = mask.querySelector('#consent-agree');
    cb.addEventListener('change', () => { ok.disabled = !cb.checked; });
    ok.addEventListener('click', () => {
      if (!cb.checked) return;
      saveConsent(); mask.remove(); nav('home'); reportUsage('open'); startUpdater();
    });
    mask.querySelector('#consent-refuse').addEventListener('click', () => {
      if (window.CuotiNative && typeof window.CuotiNative.exitApp === 'function') {
        window.CuotiNative.exitApp(); return;
      }
      const hint = mask.querySelector('#consent-hint');
      if (hint) hint.textContent = '如不同意，请关闭本应用或本页面。未同意前，我们不会进入应用或申请相机、麦克风权限。';
    });
  }
  function ensureAiConsent() { return Promise.resolve(hasConsent()); }

  /* ---------- 首页 ---------- */
  function gradeStats(g) {
    const qs = D.questions.filter(q => q.grade === g);
    const done = new Set(store.records.filter(r => qById[r.qid] && qById[r.qid].grade === g).map(r => r.qid)).size;
    return { total: qs.length, done };
  }
  function renderHome() {
    let html = `
      <section class="hero fade">
        <div class="hero-grid"></div>
        <div class="hero-kicker">题脉 · 初中数学</div>
        <h1>先做一套 18 题，<br>再补你真正<em>没懂的地方</em>。</h1>
        <p>选年级自动组卷：选择 12 题 + 填空 6 题。做完后统一批改，并按错题推荐相关练习。</p>
        <div class="hero-foot"><span>人教版 · 七上到九下</span><span>${D.questions.length} 道题</span><span>${D.concepts.length} 个概念</span></div>
      </section>
      <div class="section-title home-sec">
        <div><h2>选年级，自动出 18 题</h2><span>做完会根据错题，为你推荐下一组练习</span></div>
        <button class="mini-link" id="btn-chapter-mode">按章节练</button>
      </div>
      <div class="exam-strip">
        <span class="es-item"><i class="dot choice"></i>1–10 选择 · 简单/中等</span>
        <span class="es-item"><i class="dot choice"></i>11–12 选择 · 难</span>
        <span class="es-item"><i class="dot fill"></i>13–18 填空 · 第 18 题难</span>
      </div>
      <div class="grade-grid">`;
    GRADE_NAMES.forEach(g => {
      const st = gradeStats(g);
      const pct = st.total ? Math.round(st.done / st.total * 100) : 0;
      const chapters = [...new Set(D.questions.filter(q => q.grade === g).map(qChapter))];
      html += `
        <button class="grade-card card" data-grade="${g}">
          <span class="arrow">→</span>
          <div class="g-name">${g}</div>
          <div class="g-sub">${chapters.length} 章 · ${st.total} 道题</div>
          <div class="g-prog"><i style="width:${Math.min(100, pct)}%"></i></div>
          <div class="g-meta">已练 ${st.done}/${st.total}</div>
        </button>`;
    });
    html += `</div>
      <button class="photo-entry card fade" id="btn-photo-entry">
        <span class="pe-ic">📷</span>
        <span class="pe-body"><b>拍大题 · AI 批改</b><span>上传手写过程，AI 逐步骤检查、指出错在哪，再讲一遍</span></span>
        <span class="pe-arrow">→</span>
      </button>
      <div class="howto card">
        <div class="spread"><b class="serif">这一套怎么用</b><span class="small muted">约 20–25 分钟</span></div>
        <ol>
          <li><b>先测</b>：选年级，自动出 18 题（选择 12 + 填空 6），全部做完统一批改。</li>
          <li><b>看错题</b>：做完统计正确率，并把错题按概念归类。</li>
          <li><b>再推荐</b>：根据错题和前置概念，生成一组相关练习。</li>
        </ol>
      </div>`;
    main.innerHTML = html;
    main.querySelectorAll('[data-grade]').forEach(b => b.addEventListener('click', () => startDiagnostic(b.dataset.grade)));
    const pe = $('#btn-photo-entry'); if (pe) pe.addEventListener('click', () => nav('photo'));
    const cm = $('#btn-chapter-mode'); if (cm) cm.addEventListener('click', openChapterGradePicker);
  }

  function openChapterGradePicker() {
    let html = `<div class="close-row"><button class="x" data-close>✕</button></div>
      <h3>按章节自由练</h3>
      <div class="sub">先选年级，再选章节和难度；不限制 18 题。</div>
      <div class="grade-grid sheet-grade-grid">`;
    GRADE_NAMES.forEach(g => {
      html += `<button class="btn ghost block sheet-grade" data-chapter-grade="${g}">${g}<span class="small muted">${D.questions.filter(q => q.grade === g).length} 题</span></button>`;
    });
    html += `</div>`;
    showSheet(html);
    $('#sheet').querySelectorAll('[data-chapter-grade]').forEach(b => b.addEventListener('click', () => {
      hideSheet(); openChapterPicker(b.dataset.chapterGrade);
    }));
  }

  function openChapterPicker(grade, diff) {
    diff = diff || 'all';
    const all = D.questions.filter(q => q.grade === grade);
    const filtered = all.filter(q => diff === 'all' || q.difficulty === +diff);
    const chapters = [...new Set(filtered.map(qChapter))];
    const diffBtn = (v, lab) => `<button class="${diff === v ? 'on' : ''}" data-diff="${v}">${lab}</button>`;
    let html = `<div class="close-row"><button class="x" data-close>✕</button></div>
      <h3>${grade} · 按章节自由练</h3>
      <div class="sub">随机抽 10 题（选择 + 填空），可选难度和章节：</div>
      <div class="lab-seg" style="margin:2px 0 10px">${diffBtn('all', '全部难度')}${diffBtn('1', '简单')}${diffBtn('2', '中等')}${diffBtn('3', '难')}</div>
      <button class="btn primary block" data-pick-chapter="" style="margin-bottom:10px">全部章节 · 综合练习（${filtered.length} 题）</button>`;
    chapters.forEach(ch => {
      const n = filtered.filter(q => qChapter(q) === ch).length;
      html += `<button class="btn ghost block" data-pick-chapter="${esc(ch)}" style="margin-bottom:8px;justify-content:space-between"><span>${esc(ch)}</span><span class="small muted">${n} 题</span></button>`;
    });
    if (!filtered.length) html += `<div class="empty">这个难度还没有题，换一个难度或选「全部难度」。</div>`;
    showSheet(html);
    $('#sheet').querySelectorAll('[data-diff]').forEach(b => b.addEventListener('click', () => openChapterPicker(grade, b.dataset.diff)));
    $('#sheet').querySelectorAll('[data-pick-chapter]').forEach(b => b.addEventListener('click', () => {
      hideSheet();
      startSession(grade, b.dataset.pickChapter || null, diff);
    }));
  }

  function showSheet(html) {
    $('#sheet-body').innerHTML = html;
    $('#sheet').classList.remove('hidden');
    sheetOpen = true;
    $('#sheet-body').querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', hideSheet));
    $('#sheet').onclick = e => { if (e.target.id === 'sheet') hideSheet(); };
  }
  function hideSheet() { $('#sheet').classList.add('hidden'); sheetOpen = false; }

  /* ---------- 答题 ---------- */
  function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; } return a; }

  function drawQuestions(grade, type, diffs, count, used, verifiedOnly) {
    const seen = new Set(store.records.map(r => r.qid));
    const allowed = diffs == null ? null : (Array.isArray(diffs) ? diffs : [diffs]);
    const ok = q => !verifiedOnly || q.verified;
    const addPool = (arr, pool) => {
      const have = new Set(pool.map(q => q.id));
      arr.forEach(q => { if (!have.has(q.id)) { pool.push(q); have.add(q.id); } });
    };
    let pool = [];
    addPool(D.questions.filter(q => q.grade === grade && q.type === type && (!allowed || allowed.includes(q.difficulty || 1)) && q.stem && q.answer && ok(q)), pool);
    if (!verifiedOnly && pool.length < count) {
      addPool(D.questions.filter(q => q.grade === grade && q.type === type && q.stem && q.answer), pool);
    }
    if (!verifiedOnly && pool.length < count) {
      addPool(D.questions.filter(q => q.type === type && q.stem && q.answer), pool);
    }
    pool = pool.filter(q => !used.has(q.id));
    const fresh = shuffle(pool.filter(q => !seen.has(q.id)));
    const rest = shuffle(pool.filter(q => seen.has(q.id)));
    const picked = fresh.concat(rest).slice(0, count);
    picked.forEach(q => used.add(q.id));
    return picked;
  }

  function buildDiagnosticPaper(grade) {
    const specs = [
      ['choice', [1], 5], ['choice', [2], 5], ['choice', [3], 2],
      ['fill', [1], 3], ['fill', [2], 2], ['fill', [3], 1]
    ];
    const used = new Set();
    let list = [];
    specs.forEach(([type, diff, n]) => {
      list = list.concat(drawQuestions(grade, type, diff, n, used, true));
    });
    if (list.length < 18) {
      list = list.concat(drawQuestions(grade, null, null, 18 - list.length, used, true));
    }
    list = list.slice(0, 18);
    const ids = new Set(list.map(q => q.id));
    return ids.size === 18 ? list : [];
  }

  function newSession(o) {
    return Object.assign({
      kind: 'chapter', grade: '', chapter: null, diff: 'all', list: [], idx: 0,
      state: 'answering', selected: null, fillText: '', wrong: false, diag: null,
      analyzed: false, reasoning: '', correct: 0, explainData: null, slideIdx: 0,
      explainLoading: false, thinkOpen: false, genBusy: false, followupDraft: '',
      followups: [], followupLoading: false, answerLog: []
    }, o || {});
  }

  function startDiagnostic(grade) {
    const list = buildDiagnosticPaper(grade);
    if (list.length !== 18) { toast('题库暂时不够，稍后再试'); return; }
    session = newSession({ kind: 'diagnostic', grade, list });
    view = 'quiz'; nav('quiz'); stopTTS();
    window.scrollTo({ top: 0 });
    toast('已生成 18 题：选择 12 + 填空 6，做完统一批改');
  }

  function startSession(grade, chapter, diff) {
    if (diff === undefined) diff = 'all';
    let pool = D.questions.filter(q => q.grade === grade && (!chapter || qChapter(q) === chapter) && (diff === 'all' || q.difficulty === +diff));
    if (!pool.length) { toast('这个范围还没有题'); return; }
    const N = Math.min(10, pool.length);
    const seen = new Set(store.records.map(r => r.qid));
    const fresh = pool.filter(q => !seen.has(q.id));
    let list = shuffle(fresh).slice(0, N);
    if (list.length < N) list = list.concat(shuffle(pool.filter(q => seen.has(q.id))).slice(0, N - list.length));
    session = newSession({ grade, chapter, diff, list });
    view = 'quiz'; nav('quiz');
  }

  function normalizeAns(s) {
    return String(s == null ? '' : s).trim().toLowerCase()
      .replace(/[Ａ-Ｚａ-ｚ０-９]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
      .replace(/[（]/g, '(').replace(/[）]/g, ')')
      .replace(/[－−–—]/g, '-').replace(/[＋]/g, '+').replace(/[＝]/g, '=')
      .replace(/[×·]/g, '*').replace(/[÷]/g, '/')
      .replace(/[，、]/g, ',').replace(/：/g, ':').replace(/。/g, '.')
      .replace(/\s+/g, '')
      .replace(/>=/g, '≥').replace(/<=/g, '≤').replace(/!=/g, '≠');
  }
  function evalSimple(s) {
    try {
      const t = s.replace(/^[a-z]=/, '');
      if (/^[-+*/().\d]+$/.test(t) && t.length) return Function('"use strict";return (' + t + ')')();
    } catch (e) {}
    return null;
  }
  function answerMatches(input, q) {
    const got = normalizeAns(input); if (!got) return false;
    const cands = [q.answer].concat(q.answerAlt || []).map(normalizeAns).filter(Boolean);
    if (cands.includes(got)) return true;
    const gv = evalSimple(got);
    if (gv != null && isFinite(gv)) {
      for (const c of cands) { const cv = evalSimple(c); if (cv != null && isFinite(cv) && Math.abs(cv - gv) < 1e-6) return true; }
    }
    return false;
  }

  function curQ() { return session && session.list[session.idx]; }

  function renderQuiz() {
    if (!session) { nav('home'); return; }
    const q = curQ();
    if (!q) { renderSessionDone(); return; }
    const isLast = session.idx === session.list.length - 1;
    const pct = Math.round((session.idx) / session.list.length * 100);
    const cid = primaryConcept(q); const c = byId[cid];
    const opts = ['A', 'B', 'C', 'D'];
    const isFill = q.type === 'fill';
    const answered = session.state !== 'answering';
    const paperMode = session.kind === 'diagnostic' || session.kind === 'recommend';
    const modeLabel = session.kind === 'diagnostic' ? '18 题诊断卷' : (session.kind === 'recommend' ? '为你推荐' : '');
    const modePill = modeLabel ? `<span class="pill paper">${modeLabel}</span>` : '';
    const srcPill = (q.source ? `<span class="pill source ${q.source === '原创' ? 'source-orig' : 'source-exam'}">${esc(q.source)}</span>` : '') + (q.aiGenerated ? '<span class="pill source source-ai">AI 生成</span>' : '');
    let html = `
      <div class="quiz-head">
        <button class="small muted" id="quiz-exit">‹ 退出</button>
        <div class="quiz-prog"><i style="width:${pct}%"></i></div>
        <span class="small muted">${session.idx + 1}/${session.list.length}</span>
      </div>
      <div class="q-card card fade">
        <div class="q-meta">
          ${modePill}
          ${paperMode ? '' : `<span class="pill">${esc(q.grade)}</span>`}
          ${c ? `<span class="pill teal">${esc(c.chapter || '')}</span>` : ''}
          <span class="pill">${diffName(q.difficulty)} · ${isFill ? '填空' : '选择'}</span>
          ${srcPill}
        </div>
        <div class="q-stem">${mathHtml(q.stem)}</div>`;
    if (isFill) {
      html += `<div class="fill-box"><input id="fill-input" class="fill-input" type="text" inputmode="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="在这里填答案（如 x=2 或 3/4）" value="${esc(session.fillText || '')}" ${answered ? 'disabled' : ''}></div>`;
    } else {
      html += `<div class="q-opts">`;
      (q.options || []).forEach((o, i) => {
        const k = opts[i]; let cls = 'opt';
        if (!answered) {
          if (k === session.selected) cls += ' sel';
        } else {
          if (k === q.answer) cls += ' right';
          else if (k === session.selected) cls += ' wrong';
        }
        html += `<button class="${cls}" data-opt="${k}" ${answered ? 'disabled' : ''}>
          <span class="k">${k}</span><span>${mathHtml(o)}</span></button>`;
      });
      html += `</div>`;
    }
    const userAns = isFill ? (session.fillText || '').trim() : session.selected;
    if (session.state === 'answering') {
      const canSub = isFill ? !!userAns : !!session.selected;
      html += `<div class="q-actions">
        <button class="btn primary" id="btn-submit" ${canSub ? '' : 'disabled'}>${canSub ? '提交答案' : (isFill ? '先输入答案' : '先选一个答案')}</button>
        <button class="btn ghost" id="btn-dunno">这题我不会</button>
      </div>`;
    } else if (session.state === 'revealed') {
      html += `<div class="q-feedback ok"><b>✅ 答对了！</b><span class="ex">你的答案：${esc(userAns || '—')}</span><span class="ex">${mathHtml(q.explain || '')}</span></div>
        <div class="q-actions"><button class="btn primary block" id="btn-next">${isLast ? '看本次结果' : '下一题'}</button></div>`;
    } else if (session.state === 'wrong') {
      const head = userAns ? `✗ 答错了 · 正确答案是 ${mathHtml(q.answer)}` : `没关系 · 正确答案是 ${mathHtml(q.answer)}`;
      html += `<div class="q-feedback bad"><b>${head}</b><span class="ex">你的答案：${esc(userAns || '（没作答）')}</span><span class="ex">${mathHtml(q.explain || '')}</span></div>`;
      if (session.explainData) {
        const ex = session.explainData;
        const pages = (ex.pages && ex.pages.length) ? ex.pages : [{ tag: '讲解', title: '这道题怎么想', lines: [ex.summary || ''].filter(Boolean), formula: '' }];
        const si = Math.min(Math.max(0, session.slideIdx || 0), pages.length - 1);
        const pg = pages[si];
        html += `<div class="explain-card fade lesson-deck">
          <div class="spread" style="margin-bottom:6px"><span class="ex-tag">AI 生成课件 · 共 ${pages.length} 页</span><span style="display:flex;gap:6px"><button class="tts-toggle" data-replay="0">🔁 重听这页</button><button class="tts-toggle ${ttsOn ? 'on' : ''}" data-tts-toggle>${ttsOn ? '🔊 朗读开' : '🔇 朗读关'}</button></span></div>
          ${ex.summary ? `<p class="ex-sum">${esc(ex.summary)}</p>` : ''}
          <div class="slide-card">
            <div class="slide-head"><span class="slide-tag">${esc(pg.tag || '讲解')}</span><span class="slide-num">第 ${si + 1} / ${pages.length} 页</span></div>
            ${pg.title ? `<h3 class="slide-title">${mathHtml(pg.title)}</h3>` : ''}
            ${(pg.lines && pg.lines.length) ? `<div class="slide-lines">` + pg.lines.map(l => `<p>${mathHtml(l)}</p>`).join('') + `</div>` : ''}
            ${pg.formula ? `<div class="slide-formula">${mathHtml(pg.formula)}</div>` : ''}
          </div>
          <div class="slide-nav">
            <button class="btn ghost small" id="slide-prev" ${si === 0 ? 'disabled' : ''}>‹ 上一页</button>
            <div class="slide-dots">${pages.map((_, i) => `<i class="${i === si ? 'on' : ''}"></i>`).join('')}</div>
            <button class="btn primary small" id="slide-next" ${si === pages.length - 1 ? 'disabled' : ''}>下一页 ›</button>
          </div>
          ${(si === pages.length - 1 && (ex.key || ex.hint)) ? `<div style="margin-top:9px">${ex.key ? `<div class="ex-line"><b>关键：</b>${esc(ex.key)}</div>` : ''}${ex.hint ? `<div class="ex-line"><b>下一步：</b>${esc(ex.hint)}</div>` : ''}</div>` : ''}
          <div class="ai-note">内容由 AI 生成，仅供学习参考，请以教材和老师讲解为准。</div>
        </div>
        <div class="ask-more card">
          <div class="spread"><b class="serif">还是不懂？</b><span class="small muted">写下来或按🎤说，让 AI 再讲一遍</span></div>
          <textarea id="followup" class="fill-textarea" style="min-height:56px" placeholder="这一页哪里不懂？比如：为什么这一步要这样变？">${esc(session.followupDraft || '')}</textarea>
          <div class="row" style="gap:8px;margin-top:8px">
            <button class="mic-btn small" id="btn-mic-follow" style="padding:9px 12px">🎤 说</button>
            <button class="btn primary small" id="btn-follow" style="flex:1" ${session.followupLoading ? 'disabled' : ''}>${session.followupLoading ? 'AI 正在重新讲解…' : '让 AI 再讲一遍'}</button>
          </div>
        </div>
        ${(session.followups || []).map((f, i) => `<div class="explain-card fade">
          <div class="ex-tag">你的问题</div>
          <p class="ex-sum">${esc(f.q)}</p>
          <div class="spread" style="margin-bottom:2px"><span class="ex-tag" style="background:#fdf1d8;color:#7a530b">AI 再讲</span><span style="display:flex;gap:6px"><button class="tts-toggle" data-replay="${i + 1}">🔁 重听</button><button class="tts-toggle ${ttsOn ? 'on' : ''}" data-tts-toggle>${ttsOn ? '🔊 朗读开' : '🔇 朗读关'}</button></span></div>
          ${f.data.summary ? `<p class="ex-sum">${esc(f.data.summary)}</p>` : ''}
          ${(f.data.steps || []).length ? `<ol class="ex-steps">` + f.data.steps.map(st => `<li><b>${esc(st.title || '')}</b>${st.detail ? `<span>${esc(st.detail)}</span>` : ''}</li>`).join('') + `</ol>` : ''}
          ${f.data.key ? `<div class="ex-line"><b>关键：</b>${esc(f.data.key)}</div>` : ''}
          ${f.data.pitfall ? `<div class="ex-line"><b>易错：</b>${esc(f.data.pitfall)}</div>` : ''}
          ${f.data.hint ? `<div class="ex-line"><b>下一步：</b>${esc(f.data.hint)}</div>` : ''}
          <div class="ai-note">内容由 AI 生成，仅供学习参考。</div>
        </div>`).join('')}
        <div class="q-actions" style="margin-top:12px">
          <button class="btn ghost" id="btn-next">下一题</button>
          ${paperMode ? '' : `<button class="btn primary" id="btn-gen-similar" ${session.genBusy ? 'disabled' : ''}>${session.genBusy ? 'AI 正在出题并复核…' : '✨ 出一道同类题'}</button>`}
        </div>`;
      } else {
        html += `<div class="q-actions">
          <button class="btn primary" id="btn-explain" ${session.explainLoading ? 'disabled' : ''}>${session.explainLoading ? 'AI 正在讲解…' : '📖 先听 AI 讲解'}</button>
          <button class="btn ghost" id="btn-next">下一题</button>
        </div>
        <button class="link-btn" id="btn-open-think">${session.thinkOpen ? '收起思路输入' : '✍️ 我想说说我的思路，帮我找卡点 →'}</button>`;
      }
      const pcid = primaryConcept(q); const pc = pcid && byId[pcid];
      if (pc) html += `<button class="btn primary block" data-lecture-cid="${pcid}" style="margin-top:10px">🎬 听「${esc(pc.name)}」整节网课${(window.CUOTI_LECTURE_META || {})[pcid] ? ' · 固定课件 约 ' + (window.CUOTI_LECTURE_META || {})[pcid].minutes + ' 分钟' : '（固定课件）'}</button>`;
      if (session.thinkOpen) {
        html += `<div class="think">
          <h3>你是怎么想的？</h3>
          <p>把你刚才的思路说出来或写下来（说不下去也没关系，这正是线索）。AI 会帮你找到真正卡住的那个前置概念。</p>
          <textarea id="reasoning" placeholder="比如：我先移项，然后想用十字相乘，但是凑不出来……">${esc(session.reasoning)}</textarea>
          <div class="tools"><button class="mic-btn" id="btn-mic">🎤 说思路</button></div>
          <div class="submit-row">
            <button class="btn ghost" id="btn-next-think">直接下一题</button>
            <button class="btn primary" id="btn-analyze">分析我的思路</button>
          </div>
        </div>`;
      }
    } else if (session.state === 'loading') {
      const head = userAns ? `✗ 答错了 · 正确答案是 ${mathHtml(q.answer)}` : `没关系 · 正确答案是 ${mathHtml(q.answer)}`;
      html += `<div class="q-feedback bad"><b>${head}</b><span class="ex">你的答案：${esc(userAns || '（没作答）')}</span><span class="ex">${mathHtml(q.explain || '')}</span></div>
        <div class="loading"><span class="dotsp"><i></i><i></i><i></i></span> AI 正在读你的思路，顺着概念图往上找卡点…</div>`;
    } else if (session.state === 'diagnosed') {
      html += renderDiag(q, session.diag);
      if (!paperMode) html += `<button class="btn ghost block" id="btn-gen-similar" style="margin-top:12px" ${session.genBusy ? 'disabled' : ''}>${session.genBusy ? 'AI 正在出题并复核…' : '✨ 让 AI 出一道同类题'}</button>`;
      html += `<div class="q-actions" style="margin-top:10px">
        ${paperMode ? '' : `<button class="btn ghost" id="btn-next-concept">再来一题（同概念）</button>`}
        <button class="btn primary" id="btn-next">${isLast ? '看本次结果' : '下一题'}</button>
      </div>`;
    }
    html += `</div>`;
    main.innerHTML = html;

    const exit = $('#quiz-exit'); if (exit) exit.addEventListener('click', () => { session = null; nav('home', { restore: true }); });
    main.querySelectorAll('[data-opt]').forEach(b => b.addEventListener('click', () => {
      if (session.state !== 'answering') return;
      session.selected = b.dataset.opt; renderQuiz();
    }));
    const fillInp = $('#fill-input');
    if (fillInp) {
      fillInp.addEventListener('input', () => {
        session.fillText = fillInp.value;
        const b = $('#btn-submit'); if (b) { const ok = !!fillInp.value.trim(); b.disabled = !ok; b.textContent = ok ? '提交答案' : '先输入答案'; }
      });
      fillInp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (fillInp.value.trim()) { session.fillText = fillInp.value; submitAnswer(); } } });
    }
    const sub = $('#btn-submit'); if (sub) sub.addEventListener('click', submitAnswer);
    const dunno = $('#btn-dunno'); if (dunno) dunno.addEventListener('click', () => { session.selected = null; session.fillText = ''; session.wrong = true; submitAnswer(); });
    const next = $('#btn-next'); if (next) next.addEventListener('click', goNext);
    const nextC = $('#btn-next-concept'); if (nextC) nextC.addEventListener('click', nextSameConcept);
    const genBtns = main.querySelectorAll('#btn-gen-similar'); genBtns.forEach(b => b.addEventListener('click', genSimilarQuestion));
    const exBtn = $('#btn-explain'); if (exBtn) exBtn.addEventListener('click', explainQuestion);
    main.querySelectorAll('[data-tts-toggle]').forEach(b => b.addEventListener('click', () => setTtsOn(!ttsOn)));
    main.querySelectorAll('[data-replay]').forEach(b => b.addEventListener('click', () => {
      const idx = parseInt(b.dataset.replay, 10);
      if (idx === 0 && session.explainData) {
        const ex = session.explainData, pages = ex.pages || [];
        const i = Math.min(Math.max(0, session.slideIdx || 0), Math.max(0, pages.length - 1));
        speakText(pages.length ? slideSpeechText(pages[i], i) : explainSpeechText(ex));
      }
      else if (idx > 0 && session.followups && session.followups[idx - 1]) speakText(explainSpeechText(session.followups[idx - 1].data));
    }));
    const slideTo = (n) => {
      const ex = session.explainData; if (!ex || !ex.pages || !ex.pages.length) return;
      n = Math.min(Math.max(0, n), ex.pages.length - 1);
      session.slideIdx = n; renderQuiz();
      speakText(slideSpeechText(ex.pages[n], n));
    };
    const spv = $('#slide-prev'); if (spv) spv.addEventListener('click', () => slideTo((session.slideIdx || 0) - 1));
    const snx = $('#slide-next'); if (snx) snx.addEventListener('click', () => slideTo((session.slideIdx || 0) + 1));
    const follow = $('#followup');
    if (follow) follow.addEventListener('input', () => { session.followupDraft = follow.value; });
    const followBtn = $('#btn-follow'); if (followBtn) followBtn.addEventListener('click', sendFollowup);
    const micFollow = $('#btn-mic-follow');
    if (micFollow && follow) micFollow.addEventListener('click', () => startVoice(micFollow, follow, v => { session.followupDraft = v; }));
    main.querySelectorAll('[data-lecture-cid]').forEach(b => b.addEventListener('click', () => openLecture(b.dataset.lectureCid)));
    const openThink = $('#btn-open-think'); if (openThink) openThink.addEventListener('click', () => { session.thinkOpen = !session.thinkOpen; renderQuiz(); });
    const nextThink = $('#btn-next-think'); if (nextThink) nextThink.addEventListener('click', goNext);
    const analyzeBtn = $('#btn-analyze'); if (analyzeBtn) analyzeBtn.addEventListener('click', () => {
      session.reasoning = ($('#reasoning').value || '').trim();
      if (!session.reasoning) { toast('先写一句你的想法，或直接下一题'); return; }
      doAnalyze();
    });
    bindMic();
  }

  function goNext() {
    session.idx++; session.state = 'answering'; session.selected = null; session.fillText = ''; session.wrong = false;
    session.diag = null; session.reasoning = ''; session.recIdx = null; session.explainData = null; session.slideIdx = 0; session.thinkOpen = false; session.genBusy = false; session.followupDraft = ''; session.followups = []; session.followupLoading = false; stopTTS(); session.followupDraft = ''; session.followups = []; session.followupLoading = false;
    stopTTS(); window.scrollTo({ top: 0 }); renderQuiz();
  }

  function submitAnswer() {
    const q = curQ();
    const ok = q.type === 'fill' ? answerMatches(session.fillText || '', q) : session.selected === q.answer;
    session.wrong = !ok;
    session.recIdx = store.records.length;
    store.records.push({ qid: q.id, correct: ok, ts: Date.now() });
    if (!session.answerLog) session.answerLog = [];
    const stuAns = q.type === 'fill' ? (session.fillText || '') : (session.selected || '');
    session.answerLog.push({ qid: q.id, correct: ok, ts: Date.now(), input: stuAns });
    const cid = primaryConcept(q);
    if (ok) {
      const m = store.mastery[cid] || (store.mastery[cid] = { ok: 0, bad: 0 });
      m.ok++; session.correct++;
    }
    saveStore(store);
    session.state = ok ? 'revealed' : 'wrong';
    if (session.kind === 'diagnostic') {
      goNext();
      return;
    }
    renderQuiz();
  }

  function conceptCandidates(q) {
    const out = []; const seen = new Set();
    const base = Object.entries(q.concepts || {});
    base.forEach(([cid, w]) => { if (byId[cid] && !seen.has(cid)) { seen.add(cid); out.push({ c: byId[cid], w, depth: 0, from: null }); } });
    let frontier = out.slice();
    for (let d = 1; d <= 3; d++) {
      const nxt = [];
      frontier.forEach(node => {
        (node.c.prereq || []).forEach(pid => {
          if (byId[pid] && !seen.has(pid)) {
            seen.add(pid);
            const n = { c: byId[pid], w: +(node.w * Math.pow(0.75, d)).toFixed(2), depth: d, from: node.c.id };
            out.push(n); nxt.push(n);
          }
        });
      });
      frontier = nxt;
    }
    return out;
  }

  function localDiagnose(q, reasoning) {
    const cands = conceptCandidates(q);
    const primary = cands[0];
    const pid = (primary.c.prereq && primary.c.prereq[0]) || null;
    const pc = pid ? byId[pid] : null;
    const target = pc && (!primary.c.prereq || primary.c.prereq.length) ? pc : primary.c;
    return {
      verdict: reasoning ? 'concept' : 'concept',
      conceptId: target.id, conceptName: target.name, confidence: 0.5,
      breakpoint: reasoning ? '你的思路里还没有跨过这一步。' : '没有说思路，按题目主考点推断。',
      why: 'AI 分诊暂时连不上，先根据这道题依赖的概念权重给出估计。',
      hint: reasoning ? '对照上面的回看章节，把这一步重新想一遍，再回来做这题。' : '先看回看章节里的例题，再回来重做这题。',
      reviewRef: target.ref || (target.grade + ' ' + (target.chapter || '')),
      followup: '能用自己的话说说这一步为什么这样做吗？',
      fallback: true
    };
  }

  async function doAnalyze() {
    const q = curQ();
    session.state = 'loading'; renderQuiz();
    const cands = conceptCandidates(q).slice(0, 12).map(n => ({
      id: n.c.id, name: n.c.name, ref: n.c.ref || '', desc: n.c.desc || '',
      prereq: n.c.prereq || [], weight: n.w, depth: n.depth
    }));
    let diag;
    try {
      const ctext = cands.slice(0, 12).map(c => `${c.id} | ${c.name} | ${c.ref || ''} | 权重 ${c.weight != null ? c.weight : ''} | ${c.desc || ''}`).join('\n');
      const optsText = q.type === 'fill' ? '（填空题，无选项）' : (q.options || []).map((o, i) => 'ABCD'[i] + '. ' + o).join('  /  ');
      const stuAns = q.type === 'fill' ? (session.fillText || '') : (session.selected || '');
      const userMsg = `题目：${q.stem}\n选项：${optsText}\n正确答案：${q.answer}\n解析：${q.explain || ''}\n学生答的：${stuAns || '（没答 / 不会）'}\n学生说他的思路：「${(session.reasoning || '').trim() || '（没有说思路）'}」\n\n候选概念（id | 名称 | 教材位置 | 权重 | 说明）：\n${ctext}\n\n请判断真正的卡点并输出 JSON。`;
      const d = await askAI(DIAG_SYS, userMsg, 1500);
      if (!d || !d.conceptId || !byId[d.conceptId]) throw new Error('bad diag');
      d.conceptName = byId[d.conceptId].name;
      // 追问统一改成安全的自查问题，避免模型对数学概念编造错误结论
      d.followup = '能用自己的话解释「' + d.conceptName + '」吗？再回看这道题卡在哪一步。';
      diag = d;
    } catch (e) {
      diag = localDiagnose(q, session.reasoning);
    }
    // 记录卡点（复用提交答案时写入的那条记录）
    if (diag.conceptId && byId[diag.conceptId]) {
      const m = store.mastery[diag.conceptId] || (store.mastery[diag.conceptId] = { ok: 0, bad: 0 });
      m.bad++;
      const rec = (session.recIdx != null) ? store.records[session.recIdx] : null;
      if (rec) { rec.diag = diag.conceptId; rec.reasoning = session.reasoning.slice(0, 300); }
      else store.records.push({ qid: q.id, correct: false, diag: diag.conceptId, reasoning: session.reasoning.slice(0, 300), ts: Date.now() });
      saveStore(store);
    }
    session.diag = diag; session.state = 'diagnosed';
    renderQuiz();
  }

  function chainFrom(concept) {
    // 从诊断出的概念往「前置」方向走，展示溯源链
    const chain = []; const seen = new Set(); let cur = concept;
    while (cur && !seen.has(cur.id) && chain.length < 5) {
      seen.add(cur.id); chain.push(cur);
      const pid = (cur.prereq || [])[0];
      cur = pid ? byId[pid] : null;
    }
    return chain;
  }

  function renderDiag(q, d) {
    const c = byId[d.conceptId] || {};
    const chain = chainFrom(c);
    const verdictMap = { concept: ['卡住的概念', 'bad'], incomplete: ['思路对了一半', 'warn'], careless: ['像是一步算错', 'warn'], ok: ['先看看这一步', 'ok'] };
    const v = verdictMap[d.verdict] || verdictMap.concept;
    let html = `<div class="diag fade">
      <span class="verdict ${v[1]}">${v[0]}${d.confidence ? ' · 把握 ' + Math.round((d.confidence || 0) * 100) + '%' : ''}</span>
      <h3>${esc(d.conceptName || c.name || '')}</h3>
      <p class="small muted" style="margin:0">${esc(c.desc || '')}</p>
      ${d.breakpoint ? `<div class="bp">「${esc(d.breakpoint)}」</div>` : ''}
      ${chain.length > 1 ? `<div class="small muted" style="margin-top:12px">往上溯源：它依赖</div>
        <div class="chain">` + chain.map((n, i) => {
        const cls = i === 0 ? 'node root' : 'node';
        return (i ? '<div class="arrow-down"></div>' : '') +
          `<div class="${cls}"><span class="dot"></span><div><b>${esc(n.name)}</b><span>${esc(n.ref || '')}${n.desc ? ' · ' + esc(n.desc) : ''}</span></div></div>`;
      }).join('') + `</div>` : ''}
      <div class="review">📖 <b>回去看：</b>${esc(d.reviewRef || c.ref || '')}${d.why ? `<br><span>${esc(d.why)}</span>` : ''}</div>
      ${d.hint ? `<div class="hint"><b>提示：</b>${esc(d.hint)}</div>` : ''}
      ${d.followup ? `<div class="hint" style="margin-top:6px"><b>想一想：</b>${esc(d.followup)}</div>` : ''}
      <div class="small muted" style="margin-top:10px">本题正确答案：<b>${mathHtml(q.answer)}</b> · ${mathHtml(q.explain || '')}</div>
      ${d.fallback ? `<div class="ai-note">AI 分诊离线，已按概念权重给出估计</div>` : ''}
      <div class="ai-note">AI 分析仅供学习参考，请以教材和老师讲解为准。</div>
    </div>`;
    return html;
  }

  const GEN_SYS = '你是初中数学出题老师。根据学生做错的原题，出一道同类型、同知识点、难度相近的新题（换数字或情境，不能照抄原题）。要求：题目数学上严格正确、答案唯一；数学符号用 Unicode（² ³ √ ≤ ≥ ≠ π ° ∠ △ ∽ × ÷），禁止 LaTeX 和反斜杠。只输出 JSON。';
  const VERIFY_Q_SYS = '你是严谨的初中数学审题老师。请独立重新推导题目，检查题干是否成立、答案是否唯一正确。只输出 JSON：{"ok":true/false,"answer":"最终正确答案（选择题填字母，填空填答案）","reason":"不对时一句话说明"}。';
  const EXPLAIN_SYS = '你是一位耐心的初中数学老师。学生做错（或不会）了一道题，请把这道题讲清楚：分步骤讲解思路（每步做什么、为什么），点出关键点和易错点；不要只给答案；若学生给了思路，指出他的思路卡在哪。只输出合法 JSON（每个字段只写值，不要重复字段名）：{"summary":"一句话总评","steps":[{"title":"这一步做什么","detail":"为什么/怎么做"}],"key":"关键点","pitfall":"易错点","hint":"下一步建议"}。数学符号用 Unicode。';
  const LESSON_SYS = '你是一位耐心、细致的初中数学老师，正在给学生做一份分步骤讲解课件。学生做错（或不会）了这道题。请先自己完整解一遍，再按下面的要求制作课件：1. 第一页「读题」：题目要求、已知条件、隐含条件（如分母不为0、图形位置），让学生知道这题要干什么；2. 中间每一页只讲一步：这一步做什么、为什么这样做、依据哪个概念/公式；不要跳步；如果学生写了答案或思路，先指出他的卡点或错因；3. 「易错」页写清最容易错的地方和为什么；4. 「小结」页收束方法并给下一步检查；5. 用初二/初三学生听得懂的话，公式必须正确，数学符号用 Unicode（² ³ √ ≤ ≥ ≠ π ° ∠ △ ∽ × ÷），不要 LaTeX、不要反斜杠；6. pages 4 到 7 页，每页 lines 1 到 3 条。只输出合法 JSON（每个字段只写值，不要重复字段名）：{"summary":"一句话总评","pages":[{"tag":"读题/找卡点/思路/步骤/易错/小结","title":"这一页的标题","lines":["讲解文字"],"formula":"这一页的关键式子（可留空字符串）"}],"key":"关键点","pitfall":"易错点","hint":"下一步建议"}。';
  function cleanLesson(d) {
    if (!d || typeof d !== 'object') return null;
    const pages = [];
    if (Array.isArray(d.pages)) d.pages.forEach(p => {
      if (!p || typeof p !== 'object') return;
      const lines = Array.isArray(p.lines) ? p.lines.map(x => String(x == null ? '' : x).trim()).filter(Boolean) : [];
      if (!lines.length && p.body) lines.push(String(p.body).trim());
      const title = String(p.title || '').trim();
      const formula = String(p.formula || '').trim();
      if (!title && !lines.length && !formula) return;
      pages.push({ tag: String(p.tag || '讲解').trim().slice(0, 10), title, lines: lines.slice(0, 4), formula });
    });
    if (pages.length < 2) {
      pages.length = 0;
      if (d.summary) pages.push({ tag: '总评', title: '先看这道题', lines: [String(d.summary)], formula: '' });
      (Array.isArray(d.steps) ? d.steps : []).forEach((st, i) => pages.push({ tag: '步骤 ' + (i + 1), title: String(st.title || ''), lines: [String(st.detail || '')].filter(Boolean), formula: '' }));
      if (d.pitfall) pages.push({ tag: '易错', title: '最容易错的地方', lines: [String(d.pitfall)], formula: '' });
      if (d.hint) pages.push({ tag: '小结', title: '接下来', lines: [String(d.hint)], formula: '' });
    }
    if (!pages.length) return null;
    const steps = (Array.isArray(d.steps) ? d.steps : []).slice(0, 8).map(x => ({ title: String(x.title || ''), detail: String(x.detail || '') }));
    return { summary: String(d.summary || ''), pages: pages.slice(0, 8), key: String(d.key || ''), pitfall: String(d.pitfall || ''), hint: String(d.hint || ''), steps };
  }

  function validateGen(g, q) {
    if (!g || !g.stem || String(g.stem).trim().length < 6) return null;
    const type = g.type === 'fill' ? 'fill' : 'choice';
    const out = { type, stem: String(g.stem).trim(), explain: String(g.explain || '').trim(), difficulty: Math.min(3, Math.max(1, parseInt(g.difficulty) || q.difficulty || 2)), concepts: Object.assign({}, q.concepts) };
    if (type === 'fill') {
      const ans = String(g.answer || '').trim(); if (!ans) return null;
      out.answer = ans; out.options = [];
      out.answerAlt = Array.isArray(g.answerAlt) ? g.answerAlt.map(x => String(x).trim()).filter(Boolean).slice(0, 4) : [];
      if (!out.answerAlt.length) out.answerAlt = [ans];
    } else {
      const opts = (Array.isArray(g.options) ? g.options : []).map(o => String(o).replace(/^\s*[A-D][\.、:：)）\s]+/, '').trim());
      const ans = String(g.answer || '').trim().toUpperCase()[0];
      if (opts.length !== 4 || opts.some(o => !o) || !'ABCD'.includes(ans)) return null;
      out.options = opts; out.answer = ans; out.answerAlt = [];
    }
    return out;
  }

  // 讯飞鉴权由题脉自己的云函数签发，讯飞 APIKey/APISecret 不进入前端。
  const XF_AUTH_ENDPOINT = 'https://cuoti-api--cuoti-suyuan.netlify.app/api/xf-auth';
  async function xfAuth() {
    const ctl = new AbortController();
    const tm = setTimeout(() => ctl.abort(), 12000);
    try {
      const r = await fetch(XF_AUTH_ENDPOINT, { method: 'GET', cache: 'no-store', signal: ctl.signal });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const d = await r.json();
      if (!d || !d.appid || !d.url) throw new Error('bad auth');
      return d;
    } catch (e) {
      throw new Error('VOICE_AUTH');
    } finally {
      clearTimeout(tm);
    }
  }
  function floatTo16BitPCM(f32) {
    const out = new Int16Array(f32.length);
    for (let i = 0; i < f32.length; i++) { const s0 = Math.max(-1, Math.min(1, f32[i])); out[i] = s0 < 0 ? s0 * 0x8000 : s0 * 0x7FFF; }
    return out;
  }
  function downsampleTo16k(f32, fromRate) {
    if (fromRate === 16000) return f32;
    const ratio = fromRate / 16000; const len = Math.floor(f32.length / ratio); const out = new Float32Array(len);
    for (let i = 0; i < len; i++) { const idx = i * ratio; const i0 = Math.floor(idx), i1 = Math.min(i0 + 1, f32.length - 1); out[i] = f32[i0] * (1 - (idx - i0)) + f32[i1] * (idx - i0); }
    return out;
  }
  function base64Pcm(pcm16) {
    let bin = ''; const bytes = new Uint8Array(pcm16.buffer);
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function startVoice(btn, ta, onUpdate) {
    let active = false, cleanupFn = null;
    const setBtn = (on, label) => { btn.classList.toggle('rec', on); btn.textContent = label || (on ? '● 正在听…说完自动停' : '🎤 说'); };
    const begin = async () => {
      if (!(await ensureAiConsent())) return;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('当前环境不支持麦克风，直接打字吧'); return; }
      stopTTS();
      active = true; setBtn(true);
      let ws = null, auth = null, ac = null, proc = null, stream = null, seq = 0, pcmBuf = [], wsReady = false;
      let voiced = false, lastVoiceAt = 0, finishing = false, finalText = '';
      const baseText = ta.value || '';
      const sendPcm = (pcm16) => {
        if (!ws || ws.readyState !== 1) return;
        const frame = {};
        if (seq === 0) { frame.common = { app_id: auth.appid }; frame.business = { language: 'zh_cn', domain: 'iat', accent: 'mandarin', vad_eos: 1000, ptt: 1 }; }
        frame.data = { status: seq === 0 ? 0 : 1, format: 'audio/L16;rate=16000', encoding: 'raw', audio: base64Pcm(pcm16) };
        try { ws.send(JSON.stringify(frame)); seq++; } catch (e) {}
      };
      const cleanup = () => {
        if (!active && !stream) return;
        active = false; cleanupFn = null; setBtn(false);
        try { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ data: { status: 2, format: 'audio/L16;rate=16000', encoding: 'raw', audio: '' } })); } catch (e) {}
        try { if (proc) proc.disconnect(); } catch (e) {}
        try { if (stream) stream.getTracks().forEach(t => t.stop()); } catch (e) {}
        setTimeout(() => {
          try { if (ws) { ws.onclose = null; ws.close(); } } catch (e) {}
          try { if (ac) ac.close(); } catch (e) {}
        }, 900);
        if (onUpdate) onUpdate(ta.value);
      };
      const finish = () => { if (finishing) return; finishing = true; cleanup(); };
      cleanupFn = finish;

      try {
        // 麦克风和鉴权并行，少等一截
        const [streamRes] = await Promise.all([navigator.mediaDevices.getUserMedia({ audio: true }), xfAuth().then(a => { auth = a; })]);
        stream = streamRes;
        if (!active) return;
        const AC = window.AudioContext || window.webkitAudioContext;
        ac = new AC();
        const src = ac.createMediaStreamSource(stream);
        proc = ac.createScriptProcessor(2048, 1, 1);
        proc.onaudioprocess = e => {
          if (!active) return;
          const data = e.inputBuffer.getChannelData(0);
          // 音量判断（静音自动停）
          let sum = 0; for (let i = 0; i < data.length; i += 8) sum += data[i] * data[i];
          const rms = Math.sqrt(sum / Math.ceil(data.length / 8));
          if (rms > 0.012) { voiced = true; lastVoiceAt = Date.now(); }
          const input = downsampleTo16k(data, ac.sampleRate);
          const pcm = floatTo16BitPCM(input);
          for (let i = 0; i < pcm.length; i++) pcmBuf.push(pcm[i]);
          if (wsReady) {
            while (pcmBuf.length >= 1280) { sendPcm(new Int16Array(pcmBuf.splice(0, 1280))); }
          }
          if (voiced && Date.now() - lastVoiceAt > 1100) finish();
          if (pcmBuf.length > 16000 * 30) finish();
        };
        src.connect(proc); proc.connect(ac.destination);

        ws = new WebSocket(auth.url); ws.binaryType = 'arraybuffer';
        ws.onopen = () => {
          wsReady = true;
          // 先把连接期间说的话补发过去
          while (pcmBuf.length >= 1280) { sendPcm(new Int16Array(pcmBuf.splice(0, 1280))); }
        };
        ws.onmessage = ev => {
          try {
            const d = JSON.parse(ev.data);
            if (d.code !== 0) { toast('识别出错：' + (d.message || d.code)); finish(); return; }
            const r = d.data && d.data.result; if (!r) return;
            let txt = ''; (r.ws || []).forEach(w => (w.cw || []).forEach(c => txt += c.w));
            if (txt) { finalText += txt; ta.value = baseText + finalText; if (onUpdate) onUpdate(ta.value); }
            if (d.data && d.data.status === 2) { btn.textContent = '✓ 完成'; setTimeout(() => { if (!active) setBtn(false); }, 1200); }
          } catch (e) {}
        };
        ws.onerror = () => { toast('语音识别连接失败，打字也行'); finish(); };
        ws.onclose = () => { if (active) finish(); };
      } catch (e) {
        toast(e && e.name === 'NotAllowedError' ? '没有麦克风权限，请在系统设置里允许' : (e && e.message === 'VOICE_AUTH' ? '语音识别鉴权失败，请稍后再试，打字也行' : '麦克风启动失败，打字也行'));
        cleanup();
      }
    };
    btn.addEventListener('click', () => { if (active) { if (cleanupFn) cleanupFn(); } else begin(); });
    ta.addEventListener('input', () => { if (!active) setBtn(false); });
  }

  async function sendFollowup() {
    const q = curQ(); if (!q || session.followupLoading) return;
    const ta = $('#followup');
    const ask = ((ta ? ta.value : session.followupDraft) || '').trim();
    if (!ask) { toast('先写/说一下你哪里不懂'); return; }
    stopTTS();
    session.followupDraft = ask; session.followupLoading = true; renderQuiz();
    try {
      const prev = session.explainData ? explainSpeechText(session.explainData) : '';
      const ex = session.explainData, curPage = ex && ex.pages && ex.pages.length ? ex.pages[Math.min(session.slideIdx || 0, ex.pages.length - 1)] : null;
      const user = `原题：${q.stem}\n${q.type === 'fill' ? '' : '选项：' + (q.options || []).map((o, i) => 'ABCD'[i] + '. ' + o).join('  /  ') + '\n'}正确答案：${q.answer}\n${q.explain ? '原解析：' + q.explain + '\n' : ''}${prev ? '刚才的讲解课件：' + prev + '\n' : ''}${curPage ? '学生正在看这一页：' + slideSpeechText(curPage) + '\n' : ''}\n学生看完后仍有疑问：「${ask}」\n请针对这个疑问，用更简单、更具体的方式再讲一遍（可以举例子、换一种说法）。只输出合法 JSON（每个字段只写值，不要重复字段名）：{"summary":"","steps":[{"title":"","detail":""}],"key":"","pitfall":"","hint":""}。数学符号用 Unicode。`;
      const d = await askAI(EXPLAIN_SYS, user, 1200);
      if (!d || typeof d !== 'object') throw new Error('bad');
      if (!Array.isArray(d.steps)) d.steps = [];
      d.steps = d.steps.slice(0, 6).map(x => ({ title: String(x.title || ''), detail: String(x.detail || '') }));
      const item = { q: ask, data: { summary: String(d.summary || ''), steps: d.steps, key: String(d.key || ''), pitfall: String(d.pitfall || ''), hint: String(d.hint || '') } };
      session.followups = session.followups || []; session.followups.push(item);
      session.followupDraft = '';
      speakText(explainSpeechText(item.data));
    } catch (e) { toast('AI 再讲失败，稍后再试'); }
    session.followupLoading = false; renderQuiz();
  }

  async function explainQuestion() {
    const q = curQ(); if (!q || session.explainLoading) return;
    stopTTS();
    session.explainLoading = true; renderQuiz();
    try {
      const opTxt = q.type === 'fill' ? '（填空题）' : '选项：' + (q.options || []).map((o, i) => 'ABCD'[i] + '. ' + o).join('  /  ');
      const user = `年级：${q.grade}　知识点：${Object.keys(q.concepts || {}).map(id => byId[id] && byId[id].name).filter(Boolean).join('、')}\n题目：${q.stem}\n${opTxt}\n正确答案：${q.answer}\n原解析：${q.explain || ''}\n学生答案：${q.type === 'fill' ? (session.fillText || '（没作答）') : (session.selected || '（没作答）')}\n${session.reasoning ? '学生说他的思路：「' + session.reasoning + '」' : ''}\n请认真制作这份讲解课件，输出 JSON。`;
      const d = await askAI(LESSON_SYS, user, 2000);
      const lesson = cleanLesson(d);
      if (!lesson) throw new Error('bad explain');
      session.explainData = lesson; session.slideIdx = 0;
      speakText(slideSpeechText(lesson.pages[0], 0));
    } catch (e) { toast('讲解失败，稍后再试'); }
    session.explainLoading = false; renderQuiz();
  }

  async function genSimilarQuestion() {
    const q = curQ(); if (!q || session.genBusy) return;
    session.genBusy = true; renderQuiz();
    const sys = GEN_SYS;
    const cnames = Object.keys(q.concepts || {}).map(id => byId[id] && byId[id].name).filter(Boolean).join('、');
    const opTxt = q.type === 'fill' ? '' : ('选项：' + (q.options || []).map((o, i) => 'ABCD'[i] + '. ' + o).join('  /  ') + '\n');
    const user = `原题（${q.type === 'fill' ? '填空题' : '选择题'}，${q.grade}，难度 ${q.difficulty || 2}）：${q.stem}\n${opTxt}原题正确答案：${q.answer}\n知识点：${cnames}${q.explain ? '\n原题解析：' + q.explain : ''}\n\n请出一道同类型（${q.type === 'fill' ? '填空' : '选择'}）、同知识点、难度相近的新题。只输出 JSON：{"type":"${q.type === 'fill' ? 'fill' : 'choice'}","stem":"","options":["","","",""],"answer":"${q.type === 'fill' ? '填空答案' : 'A/B/C/D'}","answerAlt":["等价写法"],"explain":"2-3句解析","difficulty":${q.difficulty || 2}}`;
    let newQ = null;
    for (let attempt = 0; attempt < 2 && !newQ; attempt++) {
      try {
        const g = await askAI(sys, user, 900);
        const cand = validateGen(g, q);
        if (!cand) continue;
        const vMsg = `题目：${cand.stem}\n${cand.type === 'fill' ? '（填空题）' : '选项：' + cand.options.map((o, i) => 'ABCD'[i] + '. ' + o).join('  /  ') + '\n'}给出的答案：${cand.answer}\n解析：${cand.explain}\n\n请独立推导检查这道题。`;
        let v;
        if (dsEnabled()) { try { v = await llmChat(VERIFY_Q_SYS, vMsg, 'glm-4-flash', 700); } catch (e) { v = await dsChat(VERIFY_Q_SYS, vMsg, 700); } }
        else { v = await llmChat(VERIFY_Q_SYS, vMsg, 'glm-4-flash', 700); }
        const vOk = v && (v.ok === true || String(v.ok).toLowerCase() === 'true');
        const vAns = v && String(v.answer || '').trim().toUpperCase();
        const same = vAns && vAns === String(cand.answer || '').trim().toUpperCase();
        if (vOk || same) newQ = cand;
      } catch (e) { console.warn('gen similar failed', e); }
    }
    session.genBusy = false;
    if (!newQ) { toast('AI 出的题没通过复核，稍后再试'); renderQuiz(); return; }
    newQ.id = 'gen_' + Date.now();
    newQ.aiGenerated = true;
    newQ.grade = q.grade; newQ.chapter = q.chapter; newQ.prefix = q.prefix || '';
    qById[newQ.id] = newQ; genQStore.push(newQ);
    try { localStorage.setItem('cuoti.genq', JSON.stringify(genQStore.slice(-60))); } catch (e) {}
    session.list.splice(session.idx + 1, 0, newQ);
    session.idx++; session.state = 'answering'; session.selected = null; session.fillText = ''; session.wrong = false; session.diag = null; session.reasoning = ''; session.recIdx = null; session.explainData = null; session.slideIdx = 0; session.thinkOpen = false; session.genBusy = false; session.followupDraft = ''; session.followups = []; session.followupLoading = false; stopTTS(); session.followupDraft = ''; session.followups = []; session.followupLoading = false;
    stopTTS(); window.scrollTo({ top: 0 }); renderQuiz(); toast('AI 出了一道同类题，做完会自动核对');
  }

  function nextSameConcept() {
    if (session && (session.kind === 'diagnostic' || session.kind === 'recommend')) { toast('这套卷固定 18 题，做完看结果'); return; }
    const q = curQ(); const cid = primaryConcept(q);
    const used = new Set(session.list.map(x => x.id));
    let pool = D.questions.filter(x => x.id !== q.id && !used.has(x.id) && primaryConcept(x) === cid);
    if (!pool.length) pool = D.questions.filter(x => x.id !== q.id && !used.has(x.id) && Object.keys(x.concepts || {}).includes(cid));
    if (!pool.length) { toast('这个概念的题练完了'); return; }
    const nq = shuffle(pool)[0];
    session.list.splice(session.idx + 1, 0, nq);
    session.idx++; session.state = 'answering'; session.selected = null; session.fillText = ''; session.wrong = false; session.diag = null; session.reasoning = ''; session.recIdx = null; session.explainData = null; session.slideIdx = 0; session.thinkOpen = false; session.genBusy = false; session.followupDraft = ''; session.followups = []; session.followupLoading = false; stopTTS(); session.followupDraft = ''; session.followups = []; session.followupLoading = false;
    stopTTS(); window.scrollTo({ top: 0 }); renderQuiz();
  }

  function sessionWrongQuestions(s) {
    const log = Array.isArray(s.answerLog) ? s.answerLog : [];
    return log.filter(x => !x.correct).map(x => qById[x.qid]).filter(Boolean);
  }

  function buildRecommendPlan(s) {
    const wrongs = sessionWrongQuestions(s);
    const used = new Set((s.list || []).map(q => q.id));
    const seen = new Set(store.records.map(r => r.qid));
    const taken = new Set();
    const plan = [];
    function add(q, reason) {
      if (!q || plan.length >= 6 || used.has(q.id) || taken.has(q.id)) return false;
      taken.add(q.id);
      const cid = primaryConcept(q);
      plan.push({ q, reason, conceptName: cid && byId[cid] ? byId[cid].name : '' });
      return true;
    }
    function takeConcept(cid, count, reason) {
      let pool = D.questions.filter(q => q.verified && !used.has(q.id) && !taken.has(q.id) && q.stem && q.answer && Object.keys(q.concepts || {}).includes(cid));
      if (!pool.length) return 0;
      const fresh = shuffle(pool.filter(q => !seen.has(q.id)));
      const rest = shuffle(pool.filter(q => seen.has(q.id)));
      let n = 0;
      for (const q of fresh.concat(rest)) {
        if (plan.length >= 6 || n >= count) break;
        if (add(q, reason)) n++;
      }
      return n;
    }
    function takeAny(pool, reason) {
      const fresh = shuffle(pool.filter(q => !seen.has(q.id)));
      const rest = shuffle(pool.filter(q => seen.has(q.id)));
      for (const q of fresh.concat(rest)) {
        if (plan.length >= 6) break;
        add(q, reason);
      }
    }

    if (wrongs.length) {
      const weak = new Map();
      wrongs.forEach(q => {
        const cid = primaryConcept(q);
        if (cid) weak.set(cid, (weak.get(cid) || 0) + 1);
      });
      const ordered = [...weak.entries()].sort((a, b) => b[1] - a[1]);
      ordered.forEach(([cid, n], idx) => {
        if (plan.length >= 6) return;
        const c = byId[cid]; if (!c) return;
        takeConcept(cid, n >= 2 ? 2 : 1, `针对「${c.name}」错 ${n} 题`);
        if (plan.length < 6 && idx < 2) {
          const pid = (c.prereq || [])[0];
          if (pid && byId[pid]) takeConcept(pid, 1, `前置概念「${byId[pid].name}」，先补基础`);
        }
      });
      if (plan.length < 6) {
        const chapters = new Set(wrongs.map(qChapter).filter(Boolean));
        const related = D.questions.filter(q => q.verified && q.grade === s.grade && chapters.has(qChapter(q)) && q.stem && q.answer && !used.has(q.id));
        takeAny(related, '巩固本卷相关章节');
      }
    }
    if (plan.length < 6) {
      const more = D.questions.filter(q => q.verified && q.grade === s.grade && q.stem && q.answer && !used.has(q.id) && (q.difficulty || 1) <= 2);
      takeAny(more, wrongs.length ? '继续巩固本册基础' : '本卷全对，拓展提高');
    }
    if (plan.length < 6) {
      const any = D.questions.filter(q => q.verified && q.grade === s.grade && q.stem && q.answer && !used.has(q.id));
      takeAny(any, '同年级巩固练习');
    }
    return plan;
  }

  function startRecommendSession(parent, plan) {
    if (!plan || !plan.length) { toast('暂时没有可推荐的题'); return; }
    const recMeta = {};
    plan.forEach(x => { recMeta[x.q.id] = x.reason; });
    session = newSession({ kind: 'recommend', grade: parent.grade, list: plan.map(x => x.q), recMeta });
    view = 'quiz'; nav('quiz'); stopTTS();
    window.scrollTo({ top: 0 });
  }

  function answerDisplay(q, val) {
    if (val == null || String(val).trim() === '') return '（未作答）';
    const v = String(val).trim();
    if (q.type === 'choice') {
      const k = 'ABCD'.indexOf(v.toUpperCase());
      if (k >= 0 && q.options && q.options[k] != null) return v.toUpperCase() + '．' + q.options[k];
    }
    return v;
  }

  function renderDiagnosticDone(s) {
    const wrongs = sessionWrongQuestions(s);
    const total = s.list.length;
    const right = s.answerLog ? s.answerLog.filter(x => x.correct).length : s.correct;
    const parts = { choiceTotal: 0, choiceRight: 0, fillTotal: 0, fillRight: 0 };
    s.list.forEach(q => { if (q.type === 'fill') parts.fillTotal++; else parts.choiceTotal++; });
    (s.answerLog || []).forEach(x => {
      const q = qById[x.qid]; if (!q || !x.correct) return;
      if (q.type === 'fill') parts.fillRight++; else parts.choiceRight++;
    });
    const pctChoice = parts.choiceTotal ? Math.round(parts.choiceRight / parts.choiceTotal * 100) : 0;
    const pctFill = parts.fillTotal ? Math.round(parts.fillRight / parts.fillTotal * 100) : 0;
    const score = Math.round(right / total * 100);
    const headline = score >= 90 ? '掌握得很稳' : (score >= 70 ? '基础不错，补上几个卡点' : (score >= 50 ? '还有几块需要回看' : '先把基础补起来'));
    const sub = wrongs.length ? '错题已经记进「我的」，下面按概念给你配了一组相关练习。' : '18 题全部答对，试试下面的拓展练习。';
    const weak = new Map();
    wrongs.forEach(q => { const cid = primaryConcept(q); if (cid) weak.set(cid, (weak.get(cid) || 0) + 1); });
    const weakList = [...weak.entries()].sort((a, b) => b[1] - a[1]);
    const plan = buildRecommendPlan(s);
    s.recPlan = plan;
    let html = `<section class="result-head card fade">
      <div class="result-over"><span class="result-tag">18 题诊断卷 · ${esc(s.grade)}</span><span class="small muted">选择 12 · 填空 6</span></div>
      <div class="result-score">
        <div class="score-big"><b>${right}</b><span>/ 18</span></div>
        <div class="score-copy"><h2>${headline}</h2><p>${sub}</p></div>
      </div>
      <div class="result-parts">
        <div><div class="spread"><span>选择题</span><b>${parts.choiceRight}/${parts.choiceTotal}</b></div><div class="part-prog"><i style="width:${pctChoice}%"></i></div></div>
        <div><div class="spread"><span>填空题</span><b>${parts.fillRight}/${parts.fillTotal}</b></div><div class="part-prog"><i style="width:${pctFill}%"></i></div></div>
      </div>
    </section>
    <div class="section-title"><h2>本卷答案</h2><span>统一批改 · 对 ${right} 题，错 ${wrongs.length} 题</span></div>
    <div class="ans-panel card">${s.list.map((q, i) => {
      const rec = (s.answerLog || []).find(x => x.qid === q.id) || {};
      const ok = !!rec.correct;
      const c = byId[primaryConcept(q)] || {};
      return `<div class="ans-item ${ok ? 'ok' : 'bad'}">
        <div class="ans-top"><span class="ans-no">${String(i + 1).padStart(2, '0')}</span><span class="ans-mark">${ok ? '✓' : '✗'}</span><span class="ans-tags">${esc(c.chapter || '')} · ${diffName(q.difficulty)} · ${q.type === 'fill' ? '填空' : '选择'}</span></div>
        <div class="ans-stem">${mathHtml(q.stem)}</div>
        <div class="ans-line"><span>你的答案：<b>${mathHtml(answerDisplay(q, rec.input))}</b></span><span>正确答案：<b>${mathHtml(answerDisplay(q, q.answer))}</b></span></div>
        ${q.explain ? `<details class="ans-detail"><summary>看解析</summary><div>${mathHtml(q.explain)}</div></details>` : ''}
      </div>`;
    }).join('')}</div>
    <div class="section-title"><h2>本卷错题</h2><span>${wrongs.length ? '按概念归类' : '没有错题'}</span></div>
    <div class="weak-panel card">`;
    if (wrongs.length) {
      html += `<div class="weak-chips">` + weakList.slice(0, 6).map(([cid, n]) => {
        const c = byId[cid] || {};
        return `<span class="weak-chip"><b>${esc(c.name || '相关概念')}</b><i>${n} 题</i></span>`;
      }).join('') + `</div><p class="small muted" style="margin:10px 0 0">共错 ${wrongs.length} 题。推荐练习会优先补这些概念，也会带上关键前置概念。</p>`;
    } else {
      html += `<div class="empty" style="padding:16px 8px">这一套没有错题，状态不错。</div>`;
    }
    html += `</div>
    <div class="section-title"><h2>为你推荐</h2><span>${plan.length ? '按错题 · 共 ' + plan.length + ' 题' : '暂时没有更多题'}</span></div>`;
    if (plan.length) {
      html += `<div class="rec-panel card">`;
      plan.forEach((item, i) => {
        const q = item.q;
        html += `<div class="rec-item">
          <span class="rec-no">${i + 1}</span>
          <div class="rec-body">
            <div class="rec-tags"><span class="pill teal">${esc(item.conceptName || '相关概念')}</span><span class="pill">${diffName(q.difficulty)} · ${q.type === 'fill' ? '填空' : '选择'}</span></div>
            <div class="rec-stem">${mathHtml(q.stem)}</div>
            <div class="rec-reason">${esc(item.reason || '')}</div>
          </div>
        </div>`;
      });
      html += `</div>`;
    }
    html += `${plan.length ? `<button class="btn primary block" id="btn-start-recs" style="margin-top:12px">开始练这 ${plan.length} 道推荐题</button>` : ''}
      <div class="row result-actions">
        <button class="btn ghost" id="btn-again-paper">再测一套 18 题</button>
        <button class="btn ghost" id="btn-result-home">回首页</button>
      </div>`;
    main.innerHTML = html;
    if (plan.length) {
      const startBtn = $('#btn-start-recs');
      if (startBtn) startBtn.addEventListener('click', () => startRecommendSession(s, plan));
    }
    const again = $('#btn-again-paper'); if (again) again.addEventListener('click', () => startDiagnostic(s.grade));
    const home = $('#btn-result-home'); if (home) home.addEventListener('click', () => { session = null; nav('home', { restore: true }); });
    window.scrollTo({ top: 0 });
  }

  function renderSessionDone() {
    const s = session;
    if (s.kind === 'diagnostic') { renderDiagnosticDone(s); return; }
    const total = s.list.length; const right = s.answerLog ? s.answerLog.filter(x => x.correct).length : s.correct;
    if (s.kind === 'recommend') {
      main.innerHTML = `<div class="card fade result-simple" style="padding:22px 18px;margin-top:14px">
        <div class="pill teal">推荐练习完成</div>
        <h2 class="serif" style="margin:10px 0 4px">做了 ${total} 题，答对 ${right} 题</h2>
        <p class="muted small" style="margin:0 0 14px">错题继续记在「我的」。如果还有没懂的概念，可以回去看知识点或再做一套诊断卷。</p>
        <div class="row"><button class="btn primary" id="btn-again-paper">再测一套 18 题</button><button class="btn ghost" id="btn-go-map">看知识点</button></div>
      </div>`;
      $('#btn-again-paper').addEventListener('click', () => startDiagnostic(s.grade));
      $('#btn-go-map').addEventListener('click', () => { session = null; nav('map'); });
      window.scrollTo({ top: 0 });
      return;
    }
    main.innerHTML = `<div class="card fade" style="padding:22px 18px;margin-top:14px">
      <div class="pill teal">本轮完成</div>
      <h2 class="serif" style="margin:10px 0 4px">做了 ${total} 题，答对 ${right} 题</h2>
      <p class="muted small" style="margin:0 0 14px">错题已经记进「我的」；旁边的「知识点」里能看哪里还亮红灯。</p>
      <div class="row"><button class="btn primary" id="btn-again">再来一轮</button><button class="btn ghost" id="btn-go-map">看知识点</button></div>
    </div>`;
    $('#btn-again').addEventListener('click', () => startSession(s.grade, s.chapter));
    $('#btn-go-map').addEventListener('click', () => { session = null; nav('map'); });
    window.scrollTo({ top: 0 });
  }

  /* ---------- 语音 ---------- */
  function bindMic() {
    const btn = $('#btn-mic'); if (!btn) return;
    const ta = $('#reasoning'); if (!ta) return;
    startVoice(btn, ta, null);
  }

  /* ---------- 概念图（列表 + 思维导图） ---------- */
  const GRADE_COLORS = { '七上': '#c4452e', '七下': '#d98a2b', '八上': '#0f6e64', '八下': '#2f6fb0', '九上': '#7a4fb5', '九下': '#b03a6c' };
  let mapTab = 'map', mapMode = '2d', mapGrade = 'all';
  let mapView = { zoom: 1, ox: 0, oy: 0, rx: 0.25, ry: 0.4, auto: true };
  let mapActive = false, mapRaf = 0, mapHit = [];
  let layout2d = null, layout3d = null;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function ensureLayouts() {
    if (layout2d && layout3d) return;
    const nodes = D.concepts; const n = nodes.length;
    const idx = {}; nodes.forEach((c, i) => idx[c.id] = i);
    const edges = [];
    nodes.forEach((c, i) => (c.prereq || []).forEach(pid => { if (idx[pid] != null) edges.push([idx[pid], i]); }));
    const deg = new Array(n).fill(0); edges.forEach(([a, b]) => { deg[a]++; deg[b]++; });

    // 2D：按册分簇 + 力导向
    const anchors = {};
    GRADE_NAMES.forEach((g, i) => { const a = i / GRADE_NAMES.length * Math.PI * 2 - Math.PI / 2; anchors[g] = { x: Math.cos(a) * 0.94, y: Math.sin(a) * 0.94 }; });
    const pos = nodes.map((c, i) => {
      const a = anchors[c.grade] || { x: 0, y: 0 };
      const k = nodes.filter((x, j) => j < i && x.grade === c.grade).length;
      const ang = k * 2.399; const rr = 0.06 + 0.05 * Math.sqrt(k);
      return { x: a.x + Math.cos(ang) * rr, y: a.y + Math.sin(ang) * rr };
    });
    for (let it = 0; it < 220; it++) {
      const fx = new Array(n).fill(0), fy = new Array(n).fill(0);
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        let dx = pos[i].x - pos[j].x, dy = pos[i].y - pos[j].y;
        let d2 = dx * dx + dy * dy + 0.0015; let d = Math.sqrt(d2);
        let f = 0.0018 / d2;
        fx[i] += dx / d * f; fy[i] += dy / d * f; fx[j] -= dx / d * f; fy[j] -= dy / d * f;
      }
      edges.forEach(([a, b]) => {
        let dx = pos[b].x - pos[a].x, dy = pos[b].y - pos[a].y;
        let d = Math.sqrt(dx * dx + dy * dy) || 0.001;
        let f = (d - 0.26) * 0.035;
        fx[a] += dx / d * f; fy[a] += dy / d * f; fx[b] -= dx / d * f; fy[b] -= dy / d * f;
      });
      nodes.forEach((c, i) => {
        const a = anchors[c.grade]; if (a) { fx[i] += (a.x - pos[i].x) * 0.012; fy[i] += (a.y - pos[i].y) * 0.012; }
        fx[i] -= pos[i].x * 0.002; fy[i] -= pos[i].y * 0.002;
        pos[i].x = clamp(pos[i].x + fx[i], -1.45, 1.45); pos[i].y = clamp(pos[i].y + fy[i], -1.45, 1.45);
      });
    }
    layout2d = { pos, edges, deg, idx };

    // 3D：按册分纬度带的球面
    const pts = new Array(n);
    const golden = Math.PI * (3 - Math.sqrt(5));
    GRADE_NAMES.forEach((g, gi) => {
      const ids = nodes.map((c, i) => i).filter(i => nodes[i].grade === g);
      ids.forEach((ni, k) => {
        const y = -1 + 2 * ((gi + (k + 0.5) / ids.length) / GRADE_NAMES.length);
        const r = Math.sqrt(Math.max(0, 1 - y * y));
        const th = golden * (gi * 31 + k * 7);
        pts[ni] = { x: Math.cos(th) * r, y, z: Math.sin(th) * r };
      });
    });
    layout3d = { pts, edges, deg };
  }

  function renderMap() {
    let html = `<div class="section-title"><h2>知识点</h2><span>${D.concepts.length} 个概念 · 点开动手玩模型</span></div>
      <div class="small muted" style="margin:-4px 2px 10px">带 <b class="lab-tag">3D</b> 的可以旋转操作立体模型；<b class="lab-tag two">2D</b> 的可以拖动滑块/点图，看它怎么变。</div>`;
    GRADE_NAMES.forEach(g => {
      const cs = D.concepts.filter(c => c.grade === g);
      if (!cs.length) return;
      const stuckN = cs.filter(c => store.mastery[c.id] && store.mastery[c.id].bad > 0).length;
      html += `<div class="grade-block card">
        <div class="gb-head"><h3>${g}</h3><span>${cs.length} 个概念${stuckN ? ' · ' + stuckN + ' 个卡点' : ''}</span></div>`;
      cs.forEach(c => {
        const m = store.mastery[c.id] || { ok: 0, bad: 0 };
        const cls = m.bad > 0 ? 'stuck' : (m.ok > 0 ? 'mastered' : '');
        const bd = (window.CUOTI_LABS && window.CUOTI_LABS.info(c).badge) || '2D';
        html += `<button class="concept-row ${cls === 'stuck' ? 'stuck' : ''}" data-cid="${c.id}">
          <span class="c-dot ${cls}"></span>
          <span class="c-name">${esc(c.name)}</span>
          <span class="lab-tag ${bd === '3D' ? 'three' : 'two'}">${bd}</span>
          <span class="c-ref"><span class="c-ref-txt">${esc(c.ref || '')}</span>${(window.CUOTI_LECTURE_META || {})[c.id] ? `<span class="c-min">🎬 ${(window.CUOTI_LECTURE_META || {})[c.id].minutes} 分钟</span>` : ''}</span>
        </button>`;
      });
      html += `</div>`;
    });
    main.innerHTML = html;
    main.querySelectorAll('[data-cid]').forEach(b => b.addEventListener('click', () => showConcept(b.dataset.cid)));
  }

  function renderMapList() {
    let html = `<div class="section-title"><h2>概念图</h2><span>点概念看它的前置链</span></div>
      <div class="segmented">
        <button id="mt-map" class="">思维导图</button>
        <button id="mt-list" class="on">列表</button>
      </div>`;
    GRADE_NAMES.forEach(g => {
      const cs = D.concepts.filter(c => c.grade === g);
      if (!cs.length) return;
      const stuckN = cs.filter(c => store.mastery[c.id] && store.mastery[c.id].bad > 0).length;
      html += `<div class="grade-block card">
        <div class="gb-head"><h3>${g}</h3><span>${cs.length} 个概念${stuckN ? ' · ' + stuckN + ' 个卡点' : ''}</span></div>`;
      cs.forEach(c => {
        const m = store.mastery[c.id] || { ok: 0, bad: 0 };
        const cls = m.bad > 0 ? 'stuck' : (m.ok > 0 ? 'mastered' : '');
        html += `<button class="concept-row ${cls === 'stuck' ? 'stuck' : ''}" data-cid="${c.id}">
          <span class="c-dot ${cls}"></span>
          <span class="c-name">${esc(c.name)}</span>
          <span class="c-ref"><span class="c-ref-txt">${esc(c.ref || '')}</span>${(window.CUOTI_LECTURE_META || {})[c.id] ? `<span class="c-min">🎬 ${(window.CUOTI_LECTURE_META || {})[c.id].minutes} 分钟</span>` : ''}</span>
        </button>`;
      });
      html += `</div>`;
    });
    main.innerHTML = html;
    main.querySelectorAll('[data-cid]').forEach(b => b.addEventListener('click', () => showConcept(b.dataset.cid)));
    $('#mt-map').addEventListener('click', () => { mapTab = 'map'; renderMap(); });
    $('#mt-list').addEventListener('click', () => { mapTab = 'list'; renderMap(); });
  }

  function mapColors(c) {
    const m = store.mastery[c.id] || { ok: 0, bad: 0 };
    return { base: GRADE_COLORS[c.grade] || '#8a7f68', stuck: m.bad > 0, ok: m.ok > 0 };
  }

  function drawMap() {
    const cv = document.getElementById('mm'); if (!cv) return;
    ensureLayouts();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = cv.clientWidth || 340, H = cv.clientHeight || 420;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const nodes = D.concepts, n = nodes.length;
    const hits = [];

    if (mapMode === '2d') {
      const base = Math.min(W, H) / 4.15 * mapView.zoom;
      const toS = (p) => ({ x: W / 2 + p.x * base + mapView.ox, y: H / 2 + p.y * base + mapView.oy });
      // 边
      layout2d.edges.forEach(([a, b]) => {
        const pa = toS(layout2d.pos[a]), pb = toS(layout2d.pos[b]);
        const fade = mapGrade !== 'all' && nodes[a].grade !== mapGrade && nodes[b].grade !== mapGrade;
        ctx.strokeStyle = fade ? 'rgba(120,105,80,.06)' : 'rgba(120,105,80,.18)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
      });
      // 节点
      nodes.forEach((c, i) => {
        const p = toS(layout2d.pos[i]);
        const col = mapColors(c);
        const dim = mapGrade !== 'all' && c.grade !== mapGrade;
        const r = (3.2 + Math.min(4, layout2d.deg[i] * 0.45)) * (0.85 + 0.15 * mapView.zoom);
        ctx.globalAlpha = dim ? 0.18 : 1;
        if (col.stuck) { ctx.beginPath(); ctx.arc(p.x, p.y, r + 3.2, 0, Math.PI * 2); ctx.strokeStyle = '#c4452e'; ctx.lineWidth = 1.6; ctx.stroke(); }
        if (col.ok) { ctx.beginPath(); ctx.arc(p.x, p.y, r + 3.2, 0, Math.PI * 2); ctx.strokeStyle = '#2f7d4f'; ctx.lineWidth = 1.2; ctx.stroke(); }
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fillStyle = col.base; ctx.fill();
        ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(255,253,248,.95)'; ctx.stroke();
        ctx.globalAlpha = 1;
        hits.push({ x: p.x, y: p.y, r: Math.max(r + 8, 16), id: c.id, dim });
      });
      // 标签：默认只显示枢纽节点，放大或筛选后显示更多
      const zoomed = mapView.zoom >= 1.3;
      ctx.textBaseline = 'middle';
      nodes.forEach((c, i) => {
        const dim = mapGrade !== 'all' && c.grade !== mapGrade;
        if (dim) return;
        const col = mapColors(c);
        const show = zoomed || mapGrade !== 'all' || layout2d.deg[i] >= 4 || col.stuck;
        if (!show) return;
        const p = toS(layout2d.pos[i]);
        const fs = mapGrade !== 'all' ? 11.5 : 10;
        ctx.font = `${fs}px -apple-system,"PingFang SC",sans-serif`;
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,253,248,.88)';
        ctx.strokeText(c.name, p.x, p.y - (5 + mapView.zoom * 4) - 6);
        ctx.fillStyle = '#3a352b';
        ctx.fillText(c.name, p.x, p.y - (5 + mapView.zoom * 4) - 6);
      });
    } else {
      const R = Math.min(W, H) * 0.4 * mapView.zoom;
      const cy = Math.cos(mapView.ry), sy = Math.sin(mapView.ry);
      const cx = Math.cos(mapView.rx), sx = Math.sin(mapView.rx);
      const proj = layout3d.pts.map(p => {
        const x1 = p.x * cy + p.z * sy, z1 = -p.x * sy + p.z * cy;
        const y2 = p.y * cx - z1 * sx, z2 = p.y * sx + z1 * cx;
        const persp = 2.6 / (2.6 - z2);
        return { x: W / 2 + x1 * R * persp, y: H / 2 + y2 * R * persp, z: z2, persp };
      });
      layout3d.edges.forEach(([a, b]) => {
        const A = proj[a], B = proj[b];
        const fade = mapGrade !== 'all' && nodes[a].grade !== mapGrade && nodes[b].grade !== mapGrade;
        const zAvg = (A.z + B.z) / 2;
        ctx.strokeStyle = fade ? 'rgba(120,105,80,.05)' : `rgba(120,105,80,${0.07 + 0.12 * (zAvg + 1) / 2})`;
        ctx.lineWidth = 0.8 + 0.6 * (zAvg + 1) / 2;
        ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
      });
      const order = nodes.map((c, i) => ({ c, i, p: proj[i], d: layout3d.deg[i] })).sort((a, b) => a.p.z - b.p.z);
      order.forEach(({ c, i, p, d }) => {
        const dim = mapGrade !== 'all' && c.grade !== mapGrade;
        const col = mapColors(c);
        const rr = (3.2 + Math.min(4, d * 0.4)) * (0.7 + 0.45 * (p.z + 1) / 2) * p.persp * 0.9;
        ctx.globalAlpha = dim ? 0.12 : 0.55 + 0.45 * (p.z + 1) / 2;
        ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
        ctx.fillStyle = col.stuck ? '#c4452e' : (col.ok ? '#2f7d4f' : col.base); ctx.fill();
        ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,253,248,.9)'; ctx.stroke();
        ctx.globalAlpha = 1;
        if (!dim && p.z > 0.5) {
          const fs = 9.5 + Math.max(0, p.z) * 2.5;
          ctx.font = `${fs}px -apple-system,"PingFang SC",sans-serif`;
          ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,253,248,.85)';
          ctx.strokeText(c.name, p.x, p.y - rr - 4);
          ctx.fillStyle = '#3a352b';
          ctx.fillText(c.name, p.x, p.y - rr - 4);
        }
        hits.push({ x: p.x, y: p.y, r: Math.max(rr + 8, 16), id: c.id, dim: dim || p.z < -0.2, z: p.z });
      });
    }
    mapHit = hits;
  }

  function startMapLoop() {
    cancelAnimationFrame(mapRaf); mapRaf = 0;
    const tick = () => {
      if (!mapActive || mapMode !== '3d' || mapTab !== 'map') { mapRaf = 0; return; }
      if (mapView.auto) { mapView.ry += 0.0035; drawMap(); }
      mapRaf = requestAnimationFrame(tick);
    };
    mapRaf = requestAnimationFrame(tick);
  }

  function bindMapCanvas(cv) {
    if (!cv) return;
    const pointers = new Map();
    let moved = 0, pinch = 0, downAt = 0, singleDown = 0;
    cv.addEventListener('pointerdown', e => {
      cv.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      moved = 0; downAt = Date.now(); if (pointers.size === 1) singleDown = e.pointerId;
      cv.classList.add('grabbing');
    });
    cv.addEventListener('pointermove', e => {
      if (!pointers.has(e.pointerId)) return;
      const prev = pointers.get(e.pointerId);
      const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      moved += Math.abs(dx) + Math.abs(dy);
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) mapView.zoom = clamp(mapView.zoom * d / pinch, 0.45, 4);
        pinch = d;
      } else if (pointers.size === 1) {
        if (mapMode === '2d') { mapView.ox += dx; mapView.oy += dy; }
        else {
          mapView.ry += dx * 0.008;
          mapView.rx = clamp(mapView.rx + dy * 0.008, -1.3, 1.3);
          mapView.auto = false;
        }
      }
      if (mapMode === '2d' || pointers.size === 2) drawMap();
    });
    const end = e => {
      if (!pointers.has(e.pointerId)) return;
      pointers.delete(e.pointerId);
      if (pointers.size === 0) cv.classList.remove('grabbing');
      pinch = 0;
      if (moved < 9 && e.type === 'pointerup' && Date.now() - downAt < 600) {
        const rect = cv.getBoundingClientRect();
        const x = e.clientX - rect.left, y = e.clientY - rect.top;
        let best = null, bd = 1e9;
        mapHit.forEach(h => {
          const d = Math.hypot(h.x - x, h.y - y);
          if (d < h.r + 6 && d < bd) { bd = d; best = h; }
        });
        if (best) showConcept(best.id);
      }
    };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    cv.addEventListener('wheel', e => { e.preventDefault(); mapView.zoom = clamp(mapView.zoom * (e.deltaY < 0 ? 1.12 : 0.9), 0.45, 4); drawMap(); }, { passive: false });
  }

  /* ---------- 概念页（互动模型 + 前置概念） ---------- */
  let currentConcept = null;
  function showConcept(cid) {
    currentConcept = cid;
    nav('concept');
  }
  function renderConcept() {
    const c = currentConcept ? byId[currentConcept] : null;
    if (!c) { nav('map'); return; }
    const inf = (window.CUOTI_LABS && window.CUOTI_LABS.info(c)) || { badge: '2D', hint: '' };
    const chain = chainFrom(c);
    const m = store.mastery[c.id] || { ok: 0, bad: 0 };
    let html = `<div class="quiz-head">
        <button class="small muted" id="cp-back">‹ 知识点</button>
        <span class="small muted">${esc(c.ref || c.grade)}</span>
      </div>
      <div class="card" style="padding:16px 16px 13px">
        <div class="row" style="flex-wrap:wrap">
          <span class="lab-tag ${inf.badge === '3D' ? 'three' : 'two'}">${inf.badge} 互动模型</span>
          <span class="pill teal">${esc(c.chapter || '')}</span>
          <span class="pill">答对 ${m.ok} · 卡住 ${m.bad}</span>
        </div>
        <h2 class="serif" style="margin:9px 0 4px;font-size:23px">${esc(c.name)}</h2>
        <div class="small muted">${esc(c.desc || '')}</div>
      </div>
      <div class="section-title"><h2>动手试试</h2><span>${esc(inf.hint || '')}</span></div>
      <div class="card lab-card" id="lab-host"></div>
      <div class="section-title"><h2>它从哪里来</h2><span>前置概念</span></div>
      <div class="card" style="padding:12px 14px">`;
    if (chain.length > 1) {
      html += `<div class="chain">` + chain.map((n, i) => (i ? '<div class="arrow-down"></div>' : '') +
        `<div class="node ${i === 0 ? 'root' : ''}" ${n.id !== c.id ? `data-jump="${n.id}"` : ''}><span class="dot"></span><div><b>${esc(n.name)}</b><span>${esc(n.ref || '')}${n.desc ? ' · ' + esc(n.desc) : ''}</span></div></div>`).join('') + `</div>`;
    } else html += `<div class="small muted">这是这条概念链的起点，没有前置概念。</div>`;
    html += `</div>
      <div class="q-actions" style="margin-top:14px">
        <button class="btn ghost" id="cp-map">看全部知识点</button>
        <button class="btn primary" id="cp-practice">只练这个概念</button>
      </div>
      <button class="btn primary block" id="cp-lecture" style="margin-top:10px">🎬 先听这一课${(window.CUOTI_LECTURE_META || {})[c.id] ? ' · 约 ' + (window.CUOTI_LECTURE_META || {})[c.id].minutes + ' 分钟' : ''}（固定课件）</button>`;
    main.innerHTML = html;
    const host = $('#lab-host');
    if (window.CUOTI_LABS) window.CUOTI_LABS.mount(c, host);
    $('#cp-back').addEventListener('click', () => nav('map', { restore: true }));
    $('#cp-map').addEventListener('click', () => nav('map', { restore: true }));
    main.querySelectorAll('[data-jump]').forEach(b => b.addEventListener('click', () => { currentConcept = b.dataset.jump; renderConcept(); window.scrollTo({ top: 0 }); }));
    const cpLec = $('#cp-lecture'); if (cpLec) cpLec.addEventListener('click', () => openLecture(c.id));
    $('#cp-practice').addEventListener('click', () => {
      const pool = D.questions.filter(q => primaryConcept(q) === c.id || Object.keys(q.concepts || {}).includes(c.id));
      if (!pool.length) { toast('这个概念的题还在补'); return; }
      session = newSession({ kind: 'concept', grade: c.grade, chapter: null, list: shuffle(pool).slice(0, 8) });
      view = 'quiz'; nav('quiz');
    });
  }

  /* ---------- 拍大题 · AI 批改 ---------- */
  const GRADE_SYS = '你是一名耐心、严谨的初中数学老师，正在批改学生的作答。输入分【题目】【学生作答】【补充说明】三部分。批改流程：1. 先在草稿里独立把这道题完整解一遍，得到标准过程和最终答案；再拿【学生作答】逐步对照。2. 只批改【学生作答】里真实写出的步骤。绝对不要凭空添加学生没写的步骤；印刷答案、例题、你自己推导的步骤都不算学生写的；steps 里每一步必须能在【学生作答】原文中找到。3. 判断每一步本身对不对；如果某一步数学上正确，只是学生还没写完后面的步骤，这一步 ok 必须为 true，不要把它说成错。是否做完由 verdict 体现。4. 检查学生是否达到题目要求的最终形式：例如“分解因式”必须化成几个整式相乘、每个因式分解到底（不能再提取公因式或套公式）；只做到一半（如 (x-y)(x+y)+(x-y)）只能判 partly，并在 hint 指出下一步。“解方程”要求求出未知数的值，并且必须把学生最终求出的值代回原方程检验；若代入后左右不相等，verdict 不能是 correct。“计算结果”才需要展开。5. 【补充说明】只是学生的提问或提示，不算作答；如果学生提了问题（例如“然后怎么写”），在 hint 里回答。6. verdict 只能是：correct（正确且完整，最终形式也对）、partly（有对的部分但没做完或有错）、wrong（有明确错误）、needwork（学生没写任何作答，或只写了问题/求助）、notmath（不是数学题或看不清）。7. 若【学生作答】为空或只是提问：verdict=needwork，steps=[]，不要猜学生写了什么。8. steps 最多 8 条：{step:"学生写的这一步（照原文）", ok:true/false, comment:"为什么对/错"}。errorStep 第一处错（没有填空字符串）；why 为什么错、反映哪个概念没懂；concept 知识点；hint 下一步提示或回答学生提问；summary 一句话总评。只输出 JSON：{"verdict":"","summary":"","steps":[{"step":"","ok":true,"comment":""}],"errorStep":"","why":"","concept":"","hint":""}';
  const VERIFY_SYS = '你是复核的数学老师。给你题目、学生作答和第一次批改。请自己把题完整做一遍，然后只检查：A. 第一次批改有没有把学生没写的内容当成学生写的（编造）；B. 学生每一步的对错判断对不对（学生写对了却被判错也算误判；学生只是没往下写，不等于写的一步错）；C. 学生是否达到题目要求的最终形式（例如分解因式要化成乘积且分解到底，停在中途应 partly），verdict 是否合适。如果第一次批改基本正确，就 agree=true，verdict 写第一次批改的 verdict（必须相同）；只有发现明确错误才 agree=false，verdict 写你认为正确的值，reason 一句话说明。只输出 JSON：{"agree":true,"verdict":"correct|partly|wrong|needwork|notmath","reason":""}';
  const ARB_SYS = '你是数学教研组长。两位老师对同一份学生作答的批改有分歧。请你自己把这道题完整做一遍，再给出最终批改。只批改【学生作答】里真实写出的步骤，不能把例题/印刷答案/你推导的步骤当成学生写的；不要因为学生没写完就把正确的一步判错；注意题目要求的最终形式。只输出 JSON：{"verdict":"correct|partly|wrong|needwork|notmath","summary":"","steps":[{"step":"","ok":true,"comment":""}],"errorStep":"","why":"","concept":"","hint":""}';
  const HINT_SYS = '你是耐心、严谨的初中数学老师。学生只发了题目，还没有写任何作答（或者只问了“怎么写”）。请先在草稿里把这道题完整、正确地解出来，再倒推给思路引导；不要给最终答案，但方法和公式必须正确。输出 JSON：{"concept":"涉及的知识点","summary":"这道题在问什么、整体思路一句话","need":"题目要求（做到什么形式才算完成，例如因式分解要化成乘积且分解到底）","steps":[{"title":"第 1 步","detail":"这一步的方法提示（不要写出最终答案）"}],"key":"关键方法/公式","pitfall":"最容易错的地方","hint":"请他先动手做的第一步"}。steps 最多 4 条；确保思路能真正解出这道题，不能套错公式；如果题目信息不全，在 summary 里说明还缺什么。';
  let photo = { dataUrl: '', q: '', a: '', note: '', result: null, busy: '', error: '', fileName: '', ocrDone: false };
  function resetPhoto() { photo = { dataUrl: '', q: '', a: '', note: '', result: null, busy: '', error: '', fileName: '', ocrDone: false }; }

  function compressImageFile(file, maxW) {
    return new Promise((resolve, reject) => {
      const img = new Image(); const url = URL.createObjectURL(file);
      img.onload = () => {
        const scale = Math.min(1, (maxW || 1600) / img.width);
        const cv = document.createElement('canvas'); cv.width = Math.round(img.width * scale); cv.height = Math.round(img.height * scale);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        resolve(cv.toDataURL('image/jpeg', 0.86));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('图片读不出来')); };
      img.src = url;
    });
  }

  function pickField(o, names) {
    if (!o || typeof o !== 'object') return '';
    for (const k of Object.keys(o)) {
      const kk = k.replace(/[:\s]/g, '').toLowerCase();
      if (names.includes(kk) && typeof o[k] === 'string') return o[k];
    }
    return '';
  }

  // 用带数学专用提示词的视觉模型识别：只抄手写过程，不抄印刷答案、不自己解题
  async function visionOCR(imageDataUrl, note) {
    if (!(await ensureAiConsent())) throw new Error('AI_CONSENT_DENIED');
    const userText = `图里是一页数学作业/练习册，有印刷题目，也可能有学生手写的解题过程。
用户的补充说明（可能是他提问或指定看哪道题，不代表他写了答案）：${note || '（无）'}

请做 OCR 文字识别，不要解题：
1. 找到最符合说明的那道题（没有说明就找有手写过程的那道），照抄题干，题干里要带上原来的算式。
2. 找到这道题下方**全部**学生手写的行（可能有 1 行到 4 行），从上到下逐行照抄，一行都不要漏。等号、括号、加减号、指数按原样写；不要改对，不要补全，不要自己继续解。如果学生写的步骤本身不完整也照抄。
3. 只抄学生手写笔迹，不抄印刷字；忽略印刷的例题解答、思路指引答案、页眉页脚、其他题目。
4. 如果图中没有学生手写作答（只有印刷题目），answer 必须是空字符串，hasAnswer=false。不要输出任何学生没写的式子。
5. 只输出 JSON：{"question":"题干（含题号和算式）","answer":"学生手写内容全部行，用\\n分隔；没有就空","hasAnswer":true/false}`;
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 45000);
    let r;
    try {
      r = await fetch(AI_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl.signal,
        body: JSON.stringify({
          model: 'glm-4v-flash',
          messages: [
            { role: 'system', content: '你是严谨的初中数学作业文字识别器。只照抄图中文字，不推理、不补全、不批改、不解题，只输出 JSON。' },
            { role: 'user', content: [
              { type: 'image_url', image_url: { url: imageDataUrl } },
              { type: 'text', text: userText }
            ] }
          ],
          temperature: 0.1, max_tokens: 900
        })
      });
    } finally { clearTimeout(tm); }
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const d = await r.json();
    const c = (d && d.choices && d.choices[0] && d.choices[0].message && (d.choices[0].message.content || '')) || '';
    const m = c.match(/\{[\s\S]*\}/); if (!m) throw new Error('识别返回格式不对');
    let obj; try { obj = JSON.parse(m[0]); } catch (e) { throw new Error('识别返回格式不对'); }
    const question = pickField(obj, ['question', 'stem', '题目', '题干']).trim();
    const answer = pickField(obj, ['answer', 'handwriting', 'work', '作答', '答案']).trim();
    return { question, answer, hasAnswer: !!answer };
  }

  async function runPhotoOCR() {
    if (!photo.dataUrl) return;
    photo.busy = 'ocr'; photo.error = ''; renderPhoto();
    try {
      const r = await visionOCR(photo.dataUrl, (photo.note || '').trim());
      photo.q = r.question || '';
      photo.a = r.answer || '';
      photo.ocrDone = true;
      if (!photo.q && !photo.a) photo.error = '没识别到题目或手写内容，可以在下面手动输入';
      else if (!photo.a) toast('没看到手写作答：只有题目也能让 AI 给思路');
    } catch (e) {
      photo.ocrDone = true;
      photo.error = '图片识别失败：' + ((e && e.message) || e) + '。可以把题目和作答手动输入';
    }
    photo.busy = ''; renderPhoto();
  }

  function cleanGrade(d) {
    const verdicts = ['correct', 'partly', 'wrong', 'needwork', 'notmath'];
    if (!d || typeof d !== 'object') return null;
    if (!verdicts.includes(d.verdict)) d.verdict = 'partly';
    if (!Array.isArray(d.steps)) d.steps = [];
    d.steps = d.steps.slice(0, 8).map(st => ({ step: String(st.step || ''), ok: !!st.ok, comment: String(st.comment || '') }));
    return d;
  }

  function cleanHint(d) {
    if (!d || typeof d !== 'object') return null;
    if (!Array.isArray(d.steps)) d.steps = [];
    d.steps = d.steps.slice(0, 5).map(st => ({ title: String(st.title || st.step || ''), detail: String(st.detail || st.comment || '') }));
    d.mode = 'hint';
    return d;
  }

  /* ---------- 方程最终答案验算：用确定性计算拦住“明显错解被判对” ---------- */
  function normalizeEquationText(s) {
    return String(s || '')
      .replace(/[Ａ-Ｚａ-ｚ０-９]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
      .replace(/（/g, '(').replace(/）/g, ')')
      .replace(/[－−–—]/g, '-').replace(/＋/g, '+').replace(/＝/g, '=')
      .replace(/×/g, '*').replace(/·/g, '*').replace(/÷/g, '/')
      .replace(/\s+/g, '');
  }
  function linNum(n) { return { a: 0, b: n }; }
  function linAdd(p, q) { return { a: p.a + q.a, b: p.b + q.b }; }
  function linNeg(p) { return { a: -p.a, b: -p.b }; }
  function linMul(p, q) {
    if (Math.abs(p.a) > 1e-12 && Math.abs(q.a) > 1e-12) throw new Error('quadratic');
    return { a: p.a * q.b + q.a * p.b, b: p.b * q.b };
  }
  function linDiv(p, q) {
    if (Math.abs(q.a) > 1e-12 || Math.abs(q.b) < 1e-12) throw new Error('variable denominator');
    return { a: p.a / q.b, b: p.b / q.b };
  }
  function parseLinearExpr(input) {
    const s = normalizeEquationText(input);
    let i = 0;
    function sum() {
      let v = term();
      while (i < s.length && (s[i] === '+' || s[i] === '-')) {
        const op = s[i++];
        const t = term();
        v = op === '+' ? linAdd(v, t) : linAdd(v, linNeg(t));
      }
      return v;
    }
    function term() {
      let v = factor();
      while (i < s.length) {
        if (s[i] === '*') { i++; v = linMul(v, factor()); }
        else if (s[i] === '/') { i++; v = linDiv(v, factor()); }
        else if (s[i] === 'x' || s[i] === 'X' || s[i] === '(') v = linMul(v, factor());
        else break;
      }
      return v;
    }
    function factor() {
      if (s[i] === '+') { i++; return factor(); }
      if (s[i] === '-') { i++; return linNeg(factor()); }
      if (s[i] === '(') {
        i++;
        const v = sum();
        if (s[i] !== ')') throw new Error('parenthesis');
        i++;
        return v;
      }
      if (s[i] === 'x' || s[i] === 'X') { i++; return { a: 1, b: 0 }; }
      let j = i, dots = 0;
      while (i < s.length && /[0-9.]/.test(s[i])) { if (s[i] === '.') dots++; i++; }
      if (j === i || dots > 1) throw new Error('number');
      const n = Number(s.slice(j, i));
      if (!Number.isFinite(n)) throw new Error('number');
      return linNum(n);
    }
    const out = sum();
    if (i !== s.length) throw new Error('extra');
    return out;
  }
  function findLinearEquation(question) {
    if (!/方程/.test(question || '')) return null;
    const q = normalizeEquationText(question);
    const re = /[0-9xX+\-*/().=]+/g;
    let m;
    while ((m = re.exec(q))) {
      const raw = m[0].replace(/^=+|=+$/g, '');
      if (!/x/i.test(raw)) continue;
      if ((raw.match(/=/g) || []).length !== 1) continue;
      if (/[²³√^]/.test(raw)) continue;
      const parts = raw.split('=');
      if (!parts[0] || !parts[1]) continue;
      try {
        const L = parseLinearExpr(parts[0]);
        const R = parseLinearExpr(parts[1]);
        if (Math.abs(L.a - R.a) < 1e-9) continue;
        return { raw, L, R };
      } catch (e) {}
    }
    return null;
  }
  function extractLastX(answer) {
    const s = String(answer || '')
      .replace(/[−–—]/g, '-').replace(/[＝]/g, '=').replace(/[＋]/g, '+')
      .replace(/（/g, '(').replace(/）/g, ')');
    const re = /(^|[^0-9A-Za-z_])x\s*=\s*([^\n；;，,。]+)/gi;
    let last = null, m;
    while ((m = re.exec(s))) {
      const tm = m[2].trim().match(/^([+-]?(?:\d+(?:\.\d+)?|\d+\/\d+))/);
      if (tm) last = tm[1];
    }
    return last;
  }
  function fmtEquationNumber(n) {
    if (!Number.isFinite(n)) return '';
    if (Math.abs(n - Math.round(n)) < 1e-9) return String(Math.round(n));
    return String(Math.round(n * 1000) / 1000);
  }
  function verifyLinearEquation(question, studentAnswer) {
    const eq = findLinearEquation(question);
    if (!eq) return null;
    const gotText = extractLastX(studentAnswer);
    if (!gotText) return null;
    const got = evalSimple(normalizeAns(gotText));
    if (got == null || !Number.isFinite(got)) return null;
    const expected = (eq.R.b - eq.L.b) / (eq.L.a - eq.R.a);
    const left = eq.L.a * got + eq.L.b;
    const right = eq.R.a * got + eq.R.b;
    const ok = Math.abs(got - expected) < 1e-7;
    const text = ok
      ? `把 x=${gotText} 代回原方程，左边 ${fmtEquationNumber(left)}，右边 ${fmtEquationNumber(right)}，成立`
      : `把 x=${gotText} 代回原方程，左边 ${fmtEquationNumber(left)}，右边 ${fmtEquationNumber(right)}，不成立；正确解应为 x=${fmtEquationNumber(expected)}`;
    return { ok, got: gotText, expected: fmtEquationNumber(expected), equation: eq.raw, left: fmtEquationNumber(left), right: fmtEquationNumber(right), text };
  }

  function renderPhoto() {
    const r = photo.result;
    const hasA = !!(photo.a || '').trim();
    let html = `<div class="quiz-head">
        <button class="small muted" id="ph-back">‹ 首页</button>
        <span class="small muted">拍照批改 · 初中数学</span>
      </div>
      <div class="card" style="padding:15px 16px 13px">
        <h2 class="serif" style="margin:0 0 4px;font-size:21px">📷 拍大题，让 AI 批改</h2>
        <div class="small muted">拍下题目和你的手写过程。AI 只认你手写的内容，逐步骤检查，指出第一处错在哪、为什么错、哪个概念没懂。只拍题目没写也没关系，AI 会给思路提示。</div>
      </div>
      <div class="card" style="padding:13px 14px;margin-top:12px">
        <input id="photo-file" type="file" accept="image/*" capture="environment" style="display:none">
        <button class="btn primary block" id="photo-pick">${photo.dataUrl ? '换一张图片' : '📷 拍照 / 选择图片'}</button>
        ${photo.dataUrl ? `<img class="photo-preview" src="${photo.dataUrl}" alt="预览">` : ''}
        <textarea id="photo-note" class="fill-textarea" placeholder="补充说明（可选）：例如「变式1第(1)」「帮我看第 2 步对不对」">${esc(photo.note)}</textarea>
        ${photo.error ? `<div class="q-feedback bad" style="margin-top:8px"><b>出了点问题</b>${esc(photo.error)}</div>` : ''}
        ${photo.dataUrl ? `<button class="btn primary block" id="photo-start" style="margin-top:10px" ${photo.busy ? 'disabled' : ''}>${photo.busy === 'ocr' ? 'AI 正在识别图片…' : (photo.busy === 'grade' ? 'AI 正在批改…' : (photo.ocrDone ? '重新识别图片' : '开始识别'))}</button>` : ''}
      </div>`;
    if (photo.ocrDone || photo.busy === 'ocr') {
      html += `<div class="card" style="padding:13px 14px;margin-top:12px">
        <div class="spread"><b class="serif">识别结果（可以改）</b><span class="small muted">只认手写的，不认印刷答案</span></div>
        <div class="small muted" style="margin:7px 0 3px">题目</div>
        <textarea id="photo-q" class="fill-textarea" style="min-height:64px" placeholder="题目（识别不到可以手动输入）">${esc(photo.q)}</textarea>
        <div class="small muted" style="margin:9px 0 3px">你的作答（手写过程）</div>
        <textarea id="photo-a" class="fill-textarea" style="min-height:90px" placeholder="识别到的手写过程会出现在这里；没写就留空，AI 会给思路，也可以自己打字">${esc(photo.a)}</textarea>
        <button class="btn primary block" id="photo-grade" style="margin-top:9px" ${photo.busy ? 'disabled' : ''}>${photo.busy === 'grade' ? 'AI 正在想…' : (hasA ? '让 AI 批改我的作答' : '还没写？看这道题的思路')}</button>
      </div>`;
    }
    if (r) {
      if (r.mode === 'hint') {
        html += `<div class="diag fade" style="margin-top:14px">
          <span class="verdict warn">💡 思路提示</span>
          <h3 style="margin-top:8px">${esc(r.concept || '这道题怎么做')}</h3>
          ${r.summary ? `<p class="muted" style="margin:2px 0 8px;font-size:14px">${esc(r.summary)}</p>` : ''}
          ${r.need ? `<div class="ex-line"><b>题目要求：</b>${esc(r.need)}</div>` : ''}
          ${(r.steps && r.steps.length) ? `<ol class="ex-steps">` + r.steps.map(st => `<li><b>${esc(st.title || '')}</b>${st.detail ? `<span>${esc(st.detail)}</span>` : ''}</li>`).join('') + `</ol>` : ''}
          ${r.key ? `<div class="hint"><b>关键方法：</b>${esc(r.key)}</div>` : ''}
          ${r.pitfall ? `<div class="hint" style="margin-top:6px"><b>易错点：</b>${esc(r.pitfall)}</div>` : ''}
          ${r.hint ? `<div class="hint" style="margin-top:6px"><b>先做这一步：</b>${esc(r.hint)}</div>` : ''}
        </div>
        <div class="small muted" style="margin:10px 2px 0">这里没有直接给最终答案；你写完后再点上面「让 AI 批改我的作答」。</div>`;
      } else {
        const vmap = { correct: ['✅ 做对了', 'ok'], partly: ['◐ 对了一半', 'warn'], wrong: ['✗ 有错误', 'bad'], needwork: ['🤔 还没看到你的作答', 'warn'], notmath: ['？ 看不清/不是数学题', 'warn'] };
        const v = vmap[r.verdict] || vmap.partly;
        html += `<div class="diag fade" style="margin-top:14px">
          <span class="verdict ${v[1]}">${v[0]}</span>
          <h3 style="margin-top:8px">${esc(r.concept || '批改结果')}</h3>
          ${r.mathCheck && !r.mathCheck.ok
            ? `<div class="recheck warn">⚠ 系统验算：${esc(r.mathCheck.text)}</div>`
            : (r.recheck === 'ok' ? `<div class="recheck ok">${r.recheckModel === 'independent' ? '✓ 已用另一模型复核：结论一致' : '✓ AI 自检：结论一致（同一模型复查）'}</div>` : '')}
          ${!(r.mathCheck && !r.mathCheck.ok) && r.recheck === 'fixed' ? `<div class="recheck fixed">${r.recheckModel === 'independent' ? '✓ 复核发现分歧' : '✓ AI 自检发现分歧'}，已重新推导修正${r.recheckNote ? '：' + esc(r.recheckNote) : ''}</div>` : ''}
          ${!(r.mathCheck && !r.mathCheck.ok) && r.recheck === 'conflict' ? `<div class="recheck warn">⚠ 两次检查仍有分歧，请对照原题或问老师${r.recheckNote ? '：' + esc(r.recheckNote) : ''}</div>` : ''}
          ${r.mathCheck && r.mathCheck.ok ? `<div class="recheck ok">✓ 系统验算：${esc(r.mathCheck.text)}</div>` : ''}
          ${r.summary ? `<p class="muted" style="margin:2px 0 8px;font-size:14px">${esc(r.summary)}</p>` : ''}
          ${(r.steps && r.steps.length) ? `<div class="photo-steps">` + r.steps.map(st => `<div class="pr-step ${st.ok ? 'ok' : 'bad'}"><span class="pr-mark">${st.ok ? '✓' : '✗'}</span><div><b>${esc(st.step || '')}</b>${st.comment ? `<span>${esc(st.comment)}</span>` : ''}</div></div>`).join('') + `</div>` : ''}
          ${r.errorStep ? `<div class="bp">第一处错：${esc(r.errorStep)}</div>` : ''}
          ${r.why ? `<div class="hint"><b>为什么错：</b>${esc(r.why)}</div>` : ''}
          ${r.hint ? `<div class="hint" style="margin-top:6px"><b>下一步：</b>${esc(r.hint)}</div>` : ''}
        </div>`;
      }
      html += `<div class="q-actions" style="margin-top:12px"><button class="btn primary block" id="photo-again">再批改一张</button></div>`;
    }
    html += `<div class="small muted" style="margin:14px 2px 0">AI 批改仅供参考：识别或判断可能出错，请对照原题核对。</div>`;
    main.innerHTML = html;
    window.scrollTo({ top: 0 });

    $('#ph-back').addEventListener('click', () => { resetPhoto(); nav('home', { restore: true }); });
    const file = $('#photo-file');
    $('#photo-pick').addEventListener('click', () => file.click());
    file.addEventListener('change', async () => {
      const f = file.files && file.files[0]; if (!f) return;
      try {
        photo.dataUrl = await compressImageFile(f, 1600); photo.q = ''; photo.a = ''; photo.result = null; photo.error = ''; photo.fileName = f.name; photo.ocrDone = false;
      } catch (e) { photo.error = e.message; }
      renderPhoto();
    });
    const note = $('#photo-note'); if (note) note.addEventListener('input', () => { photo.note = note.value; });
    const qTa = $('#photo-q'); if (qTa) qTa.addEventListener('input', () => { photo.q = qTa.value; });
    const aTa = $('#photo-a'); if (aTa) aTa.addEventListener('input', () => {
      photo.a = aTa.value;
      const gb = $('#photo-grade'); if (gb && !photo.busy) gb.textContent = aTa.value.trim() ? '让 AI 批改我的作答' : '还没写？看这道题的思路';
    });
    const start = $('#photo-start'); if (start) start.addEventListener('click', runPhotoOCR);
    const gradeBtn = $('#photo-grade'); if (gradeBtn) gradeBtn.addEventListener('click', runPhotoGrade);
    const again = $('#photo-again'); if (again) again.addEventListener('click', () => { resetPhoto(); renderPhoto(); });
  }

  async function runPhotoGrade() {
    const qTa = $('#photo-q'); if (qTa) photo.q = qTa.value;
    const aTa = $('#photo-a'); if (aTa) photo.a = aTa.value;
    const nTa = $('#photo-note'); if (nTa) photo.note = nTa.value;
    const question = (photo.q || '').trim();
    const answer = (photo.a || '').trim();
    const note = (photo.note || '').trim();
    if (!question && !answer) { toast('先识别图片，或把题目和作答打进去'); return; }
    photo.busy = 'grade'; photo.error = ''; renderPhoto();
    const usedDS = dsEnabled();
    try {
      // 没有实际作答（只拍了题目 / 只问了怎么写）→ 只给思路提示，不做批改
      if (!answer) {
        const msg = `【题目】\n${question || '（没识别到题干）'}\n${note ? '\n【学生的提问/补充】\n' + note + '\n' : ''}\n学生还没有写任何作答。请只给思路引导，不要给最终答案，输出 JSON。`;
        const h = cleanHint(await askAI(HINT_SYS, msg, 1400));
        if (!h) throw new Error('bad hint json');
        photo.result = h;
        photo.busy = ''; renderPhoto();
        return;
      }
      const base = `【题目】\n${question || '（没识别到题干）'}\n\n【学生作答（手写/OCR，可能有识别误差）】\n${answer}\n${note ? `\n【补充说明（学生的提问或提示，不算作答）】\n${note}\n` : ''}`;
      const userMsg = base + '\n请只根据【学生作答】里真实写出的内容批改，输出 JSON。';
      let d = cleanGrade(await askAI(GRADE_SYS, userMsg, 1800));
      if (!d) throw new Error('bad grade json');
      // 第二次复核：DeepSeek 用户优先用另一家模型交叉验证，免费版用同一模型自检
      let recheck = 'failed', noteV = '', independentReview = false;
      try {
        const vMsg = base + `\n\n第一次批改结果（仅供参考，可能有错）：\n${JSON.stringify(d)}\n\n请复核，输出 JSON。`;
        let v = null;
        if (usedDS) {
          try {
            v = await llmChat(VERIFY_SYS, vMsg, 'glm-4-flash', 800);
            if (v) independentReview = true;
          } catch (e1) { v = await dsChat(VERIFY_SYS, vMsg, 800); }
        } else {
          v = await llmChat(VERIFY_SYS, vMsg, 'glm-4-flash', 800);
        }
        if (v && v.agree === true) { recheck = 'ok'; noteV = v.reason || ''; }
        else if (v && v.agree === false) {
          // 两次不一致：请主模型当“教研组长”仲裁
          try {
            const aMsg = base + `\n\n第一次批改：\n${JSON.stringify(d)}\n\n复核不同意第一次（复核意见）：\n${JSON.stringify(v)}\n\n请自己重新完整推导，给出最终批改 JSON。`;
            const adj = cleanGrade(await askAI(ARB_SYS, aMsg, 1800));
            if (adj) { d = adj; recheck = 'fixed'; noteV = v.reason || ''; }
            else { recheck = 'conflict'; noteV = v.reason || ''; }
          } catch (e2) { recheck = 'conflict'; noteV = v.reason || ''; }
        }
      } catch (ev) { recheck = 'failed'; }
      d.recheck = recheck; d.recheckNote = noteV;
      d.recheckModel = independentReview ? 'independent' : 'same';
      // 确定性验算：AI 判 correct 但最终答案代回原方程不成立时，强制改为错误
      const mathCheck = verifyLinearEquation(question, answer);
      if (mathCheck) {
        d.mathCheck = mathCheck;
        if (!mathCheck.ok && d.verdict === 'correct') {
          d.verdict = 'wrong';
          d.summary = 'AI 原先判为正确，但系统把最终答案代回原方程验算不成立，已改为错误。';
          d.steps = [{ step: 'x = ' + mathCheck.got, ok: false, comment: mathCheck.text }];
          d.errorStep = '最终答案 x = ' + mathCheck.got;
          d.why = mathCheck.text;
          d.hint = '把最终答案代回原方程检验；移项时要注意变号。';
          d.concept = d.concept || '解一元一次方程';
        }
      }
      photo.result = d;
    } catch (e) { photo.error = 'AI 批改失败：' + ((e && e.message) || e); }
    photo.busy = ''; renderPhoto();
  }

  /* ---------- 知识点·整节互动课件（网课模式） ---------- */
  const LECTURE_SYS = '你是一位初中数学网课课件设计师。请围绕一个知识点设计一整节互动网课。要求：1. 8 到 10 页，像真正的课件/PPT 一样有版式变化，不要把一段段长文字堆在一起。每页幻灯片 slide 选一个 layout：cover（封面：title、lead 一句导语、lines 2-3 条短要点）；cards（卡片：lead + cards 2-4 张，每张 {title, body}）；formula（公式：formula 主公式 + lead + cards 2-3 张拆解关键量）；flow（步骤：steps 3-5 步，每步 {title, body}）；example（例题：lines 题目 + steps 2-4 步完整演示 + formula 关键式子）；compare（对比/易错：left {title, body} 和 right {title, body}，如常见错法 vs 正确做法）；summary（小结：cards 2-3 张 + formula）。2. 中间穿插 2 页 quiz（kind 写 "quiz"）：title、question、options 4 个（不带 A. 前缀）、answer（A-D）、explain。放在讲完方法/例题之后。3. 顺序参考：cover → cards 或 formula → flow → example → quiz → example 或 compare → quiz → summary。4. 每页只讲一个重点，文字短、具体，适合投影和手机看；例题要具体，方法要说清为什么。5. 符合所在年级，不超纲；公式必须正确；数学符号用 Unicode（² ³ √ ≤ ≥ ≠ π ° ∠ △ ∽ × ÷），禁止 LaTeX 和反斜杠。只输出合法 JSON（每个字段只写值，不要重复字段名）：{"title":"这一节的标题","slides":[{"kind":"slide","layout":"cover","tag":"封面","title":"","lead":"","lines":["",""],"formula":""},{"kind":"slide","layout":"cards","tag":"知识讲解","title":"","lead":"","cards":[{"title":"","body":""}],"formula":""},{"kind":"slide","layout":"flow","tag":"方法","title":"","steps":[{"title":"","body":""}],"formula":""},{"kind":"slide","layout":"example","tag":"例题","title":"","lines":["题目"],"steps":[{"title":"","body":""}],"formula":""},{"kind":"quiz","tag":"随堂练","title":"","question":"","options":["","","",""],"answer":"A","explain":""},{"kind":"slide","layout":"compare","tag":"易错","title":"","left":{"title":"","body":""},"right":{"title":"","body":""},"formula":""},{"kind":"slide","layout":"summary","tag":"小结","title":"","cards":[{"title":"","body":""}],"formula":""}]}。';
  const LECTURE_ASK_SYS = '你是一位耐心的初中数学网课老师。学生正在看一份知识点课件，看到某一页时提出了疑问。请先自己把相关问题算清楚，再结合他正在看的那一页，用更简单、更具体的方式再讲一遍（可以举例子、换一种说法、指出他可能混淆的地方）；不要直接跳过。只输出合法 JSON（每个字段只写值，不要重复字段名）：{"summary":"一句话回答","steps":[{"title":"","detail":""}],"key":"","pitfall":"","hint":""}。数学符号用 Unicode。';
  const LEC_KEY = 'cuoti.lectures2';
  function lecCache() { try { const o = JSON.parse(localStorage.getItem(LEC_KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
  function saveLecCache(cid, title, slides, source) {
    try {
      const o = lecCache(); o[cid] = { title, slides, source: source || 'ai', ts: Date.now() };
      const arr = Object.entries(o).sort((a, b) => (b[1].ts || 0) - (a[1].ts || 0)).slice(0, 12);
      localStorage.setItem(LEC_KEY, JSON.stringify(Object.fromEntries(arr)));
    } catch (e) {}
  }
  function labSlideInfo(c) {
    if (!window.CUOTI_LABS || !window.CUOTI_LABS.info) return null;
    try {
      const inf = window.CUOTI_LABS.info(c);
      if (!inf || inf.kind === 'steps') return null;
      return inf;
    } catch (e) { return null; }
  }
  function addExploreSlide(slides, c) {
    const inf = labSlideInfo(c);
    if (!inf || slides.some(s => s.layout === 'explore')) return slides;
    const slide = { kind: 'slide', layout: 'explore', tag: '探究器', title: '动手试一试', lead: inf.hint || '拖动参数，观察图形和数值怎么变化。', lines: [inf.hint || ''], formula: '', cards: [], steps: [], left: null, right: null, narration: '' };
    const pos = slides.findIndex(s => s.kind === 'quiz');
    const at = pos < 0 ? Math.min(slides.length, 4) : Math.min(pos, 5);
    const out = slides.slice(); out.splice(at, 0, slide); return out;
  }
  function cleanLecture(d, c) {
    if (!d || typeof d !== 'object') return null;
    const str = v => String(v == null ? '' : v).trim();
    const pair = o => (o && typeof o === 'object') ? { title: str(o.title || o.name), body: str(o.body || o.text || (Array.isArray(o.lines) ? o.lines.join(' ') : '')) } : null;
    const slides = [];
    (Array.isArray(d.slides) ? d.slides : []).forEach(raw => {
      if (!raw || typeof raw !== 'object') return;
      if (raw.kind === 'quiz' || raw.question || (Array.isArray(raw.options) && raw.options.length)) {
        const q = str(raw.question || raw.title);
        const opts = (Array.isArray(raw.options) ? raw.options : []).map(o => str(o).replace(/^\s*[A-D][\.、:：)）\s]+/, '')).filter(Boolean);
        const ans = str(raw.answer).toUpperCase()[0];
        if (q.length < 4 || opts.length !== 4 || !'ABCD'.includes(ans)) return;
        slides.push({ kind: 'quiz', tag: str(raw.tag || '随堂练').slice(0, 12), title: str(raw.title || '随堂练').slice(0, 60), question: q, options: opts, answer: ans, explain: str(raw.explain), narration: str(raw.narration || raw.script) });
        return;
      }
      const lines = (Array.isArray(raw.lines) ? raw.lines : []).map(x => str(x)).filter(Boolean).slice(0, 5);
      const cards = (Array.isArray(raw.cards) ? raw.cards : []).slice(0, 4).map(x => ({ title: str(x && (x.title || x.name)), body: str(x && (x.body || x.text || x.detail)) })).filter(x => x.title || x.body);
      const steps = (Array.isArray(raw.steps) ? raw.steps : []).slice(0, 5).map((x, i) => ({ title: str((x && (x.title || x.name)) || ('第 ' + (i + 1) + ' 步')), body: str(x && (x.body || x.text || x.detail)) })).filter(x => x.title || x.body);
      const left = pair(raw.left), right = pair(raw.right);
      let layout = str(raw.layout).toLowerCase();
      const allowed = ['cover', 'cards', 'flow', 'formula', 'compare', 'split', 'example', 'summary', 'explore'];
      if (!allowed.includes(layout)) {
        if (left && right) layout = 'compare';
        else if (raw.kind === 'cover' || /封面/.test(raw.tag || '')) layout = 'cover';
        else if (steps.length) layout = 'flow';
        else if (cards.length) layout = 'cards';
        else if (raw.formula) layout = 'formula';
        else if (/小结/.test(raw.tag || '')) layout = 'summary';
        else layout = cards.length ? 'cards' : 'formula';
      }
      if (layout === 'cards' && !cards.length && lines.length) lines.forEach(l => cards.push({ title: '', body: l }));
      if (layout === 'flow' && !steps.length && lines.length) lines.forEach((l, i) => steps.push({ title: '第 ' + (i + 1) + ' 步', body: l }));
      if ((layout === 'compare' || layout === 'split') && (!left || !right) && lines.length) {
        left = left || { title: '左边', body: lines[0] || '' };
        right = right || { title: '右边', body: lines[1] || lines[0] || '' };
      }
      if (!str(raw.title) && !lines.length && !cards.length && !steps.length && !str(raw.formula) && !left) return;
      slides.push({ kind: 'slide', layout, tag: str(raw.tag || '讲解').slice(0, 12), title: str(raw.title).slice(0, 80), lead: str(raw.lead || raw.intro || raw.subtitle), lines, formula: str(raw.formula), cards, steps, left, right, narration: str(raw.narration || raw.script) });
    });
    if (slides.length < 3) return null;
    return { title: str(d.title || c.name || '知识点课件').slice(0, 60), slides: addExploreSlide(slides.slice(0, 16), c) };
  }
  async function askLesson(system, user) {
    if (!(await ensureAiConsent())) throw new Error('AI_CONSENT_DENIED');
    if (!dsEnabled()) throw new Error('no deepseek');
    return await dsChat(system, user, 8000);
  }
  function localLecture(c) {
    const qs = D.questions.filter(q => Object.keys(q.concepts || {}).includes(c.id));
    const wide = D.questions.filter(q => q.grade === c.grade && q.chapter === c.chapter && !qs.includes(q)).slice(0, 6);
    const pool = qs.concat(wide);
    const choice = qs.find(q => q.type === 'choice' && (q.options || []).length === 4) || pool.find(q => q.type === 'choice' && (q.options || []).length === 4);
    const exs = pool.filter(q => !choice || q.id !== choice.id).slice(0, 2);
    const pre = (c.prereq || []).map(id => byId[id] && byId[id].name).filter(Boolean);
    const slides = [];
    slides.push({ kind: 'slide', layout: 'cover', tag: '封面', title: c.name, lead: c.desc || ('这一节学「' + c.name + '」'), lines: [c.ref || '', pre.length ? '前置知识：' + pre.join('、') : '先懂概念，再看步骤，最后做随堂练'].filter(Boolean), formula: '', cards: [], steps: [], left: null, right: null });
    slides.push({ kind: 'slide', layout: 'cards', tag: '知识讲解', title: '这一节的三个重点', lead: c.desc || '', lines: [], formula: '', cards: [
      { title: '解决什么问题', body: c.desc || c.name },
      { title: '在教材哪里', body: (c.ref || c.grade || '') + (c.chapter ? ' · ' + c.chapter : '') },
      { title: '先懂什么', body: pre.length ? pre.join('、') : '跟着步骤一步步做，别跳步' },
      { title: '怎么检查', body: '把结果展开或代回原题验证' }
    ].slice(0, 3), steps: [], left: null, right: null });
    exs.forEach((q, i) => {
      const qlines = [q.stem];
      if (q.type === 'choice' && q.options) qlines.push(q.options.map((o, j) => 'ABCD'[j] + '. ' + o).join('    '));
      slides.push({ kind: 'slide', layout: 'example', tag: '例题', title: '例题 ' + (i + 1), lead: '', lines: qlines, formula: '', cards: [],
        steps: [{ title: '答案', body: q.answer }, { title: '思路', body: q.explain || '先看清条件，再一步步算。' }], left: null, right: null });
    });
    if (choice) slides.push({ kind: 'quiz', tag: '随堂练', title: '随堂练', question: choice.stem, options: choice.options.slice(0, 4), answer: choice.answer, explain: choice.explain || '' });
    slides.push({ kind: 'slide', layout: 'summary', tag: '小结', title: '一句话记住', lead: '', lines: [], formula: '', cards: [{ title: '核心', body: c.desc || c.name }, { title: '回看教材', body: c.ref || c.grade || '' }].filter(x => x.body), steps: [], left: null, right: null });
    return { title: c.name, slides: addExploreSlide(slides, c) };
  }
  function lectureText(s) {
    if (!s) return '';
    if (s.narration && String(s.narration).trim()) return String(s.narration);
    if (s.kind === 'quiz') {
      const opts = (s.options || []).map((o, i) => 'ABCD'[i] + '，' + o).join('。');
      return '随堂练。' + (s.question || '') + '。' + opts + '。';
    }
    if (s.layout === 'explore') return '动手试一试。' + (s.lead || s.lines && s.lines[0] || '拖动参数观察变化。');
    const parts = [];
    if (s.tag) parts.push(s.tag + '。');
    if (s.title) parts.push(s.title + '。');
    if (s.lead) parts.push(s.lead + '。');
    (s.lines || []).forEach(l => parts.push(l + '。'));
    (s.cards || []).forEach(c => parts.push((c.title ? c.title + '：' : '') + (c.body || '') + '。'));
    (s.steps || []).forEach((st, i) => parts.push('第' + (i + 1) + '步，' + (st.title || '') + '。' + (st.body || '') + '。'));
    if (s.left) parts.push('先看' + (s.left.title || '') + '：' + (s.left.body || '') + '。');
    if (s.right) parts.push('再看' + (s.right.title || '') + '：' + (s.right.body || '') + '。');
    if (s.formula) parts.push('式子：' + s.formula + '。');
    return parts.join('');
  }
  const lecBooksLoaded = {};
  function lectureMeta(cid) { try { return (window.CUOTI_LECTURE_META || {})[cid] || null; } catch (e) { return null; } }
  function lecClock(sec) {
    sec = Math.max(0, Math.floor(Number(sec) || 0));
    const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    const mm = String(m).padStart(2, '0'), ss = String(s).padStart(2, '0');
    return h ? h + ':' + mm + ':' + ss : mm + ':' + ss;
  }
  function lectureTimelineInfo() {
    if (!lecture || !lecture.slides || !lecture.slides.length) return null;
    const slides = lecture.slides;
    const weights = slides.map(s => Math.max(18, lectureText(s).length));
    const sum = weights.reduce((n, w) => n + w, 0) || 1;
    const chars = sum;
    const meta = lectureMeta(lecture.cid);
    const metaSec = meta && Number(meta.minutes) > 0 ? Number(meta.minutes) * 60 : 0;
    const total = Math.max(8, metaSec || (chars / 5 + slides.length * 0.9));
    const starts = [];
    let acc = 0;
    for (const w of weights) { starts.push(acc / sum * total); acc += w; }
    return { total, starts, weights, sum };
  }
  function lectureSlideAtTime(tl, time) {
    const t = Math.max(0, Math.min(tl.total, time));
    let acc = 0;
    for (let i = 0; i < tl.weights.length; i++) {
      const dur = tl.total * tl.weights[i] / tl.sum;
      if (t < acc + dur || i === tl.weights.length - 1) return i;
      acc += dur;
    }
    return tl.weights.length - 1;
  }
  function lectureSlideFraction() {
    if (!ttsProgress.active || !ttsProgress.audio) return 0;
    const a = ttsProgress.audio;
    const d = Number(a.duration);
    if (!isFinite(d) || d <= 0) return 0;
    const segChars = ttsProgress.segChars || [];
    const before = segChars.slice(0, ttsProgress.segment).reduce((n, x) => n + x, 0);
    const cur = segChars[ttsProgress.segment] || 0;
    const part = Math.max(0, Math.min(1, (a.currentTime || 0) / d)) * cur;
    return Math.max(0, Math.min(1, (before + part) / (ttsProgress.totalChars || 1)));
  }
  function lectureTimeNow(tl) {
    const idx = Math.max(0, Math.min((lecture.slides || []).length - 1, lecture.idx || 0));
    const slideDur = tl.total * tl.weights[idx] / tl.sum;
    let frac = 0;
    if (lecture.finished && !lecture.speaking && !lecture.paused) frac = 1;
    else if (lecture.speaking || lecture.paused) frac = lectureSlideFraction();
    return tl.starts[idx] + slideDur * frac;
  }
  function setLectureTimelineUI(tl, time, idx) {
    const fill = document.getElementById('lec-tl-fill');
    const thumb = document.getElementById('lec-tl-thumb');
    const now = document.getElementById('lec-tl-now');
    const page = document.getElementById('lec-tl-page');
    const total = document.getElementById('lec-tl-total');
    const track = document.getElementById('lec-tl-track');
    if (!fill || !thumb || !now || !track) return;
    const ratio = Math.max(0, Math.min(1, time / tl.total));
    fill.style.width = (ratio * 100).toFixed(2) + '%';
    thumb.style.left = (ratio * 100).toFixed(2) + '%';
    now.textContent = lecClock(time);
    if (page) page.textContent = '第 ' + (idx + 1) + ' / ' + tl.weights.length + ' 页';
    if (total) total.textContent = lecClock(tl.total);
    track.setAttribute('aria-valuenow', String(Math.round(time)));
    track.setAttribute('aria-valuetext', '第 ' + (idx + 1) + ' 页，' + lecClock(time));
  }
  function hideLectureBubble() {
    const b = document.getElementById('lec-tl-bubble');
    if (!b) return;
    b.style.opacity = '0';
    b.style.visibility = 'hidden';
  }
  function showLecturePreview(tl, ratio) {
    const time = ratio * tl.total;
    const idx = lectureSlideAtTime(tl, time);
    setLectureTimelineUI(tl, time, idx);
    const b = document.getElementById('lec-tl-bubble');
    if (b) {
      b.textContent = lecClock(time) + ' · 第 ' + (idx + 1) + ' 页';
      b.style.left = (ratio * 100).toFixed(2) + '%';
      b.style.opacity = '1';
      b.style.visibility = 'visible';
    }
  }
  function updateLectureTimeline() {
    if (!lecture || view !== 'lecture' || !lecture.slides || !lecture.slides.length) return;
    const track = document.getElementById('lec-tl-track');
    if (!track) return;
    if (lecture.dragging || lecture.hovering) return;
    const tl = lectureTimelineInfo();
    if (!tl) return;
    const idx = Math.max(0, Math.min(lecture.slides.length - 1, lecture.idx || 0));
    setLectureTimelineUI(tl, lectureTimeNow(tl), idx);
    hideLectureBubble();
  }
  function seekLectureTo(tl, ratio) {
    const time = Math.max(0, Math.min(1, ratio)) * tl.total;
    const idx = lectureSlideAtTime(tl, time);
    const slideDur = tl.total * tl.weights[idx] / tl.sum || 1;
    const local = Math.max(0, Math.min(1, (time - tl.starts[idx]) / slideDur));
    lectureGo(idx, local);
  }
  function bindLectureTimeline(root) {
    const track = root.querySelector('#lec-tl-track');
    if (!track) return;
    const tl = lectureTimelineInfo();
    if (!tl) return;
    const ratioAt = (ev) => {
      const r = track.getBoundingClientRect();
      const horizontal = r.width >= r.height;
      const raw = horizontal ? (ev.clientX - r.left) : (ev.clientY - r.top);
      return Math.max(0, Math.min(1, raw / (horizontal ? (r.width || 1) : (r.height || 1))));
    };
    track.addEventListener('pointerdown', (ev) => {
      if (ev.pointerType === 'mouse' && ev.button !== 0) return;
      lecture.dragging = true;
      lecture.hovering = false;
      track.classList.add('dragging');
      try { track.setPointerCapture(ev.pointerId); } catch (e) {}
      showLecturePreview(tl, ratioAt(ev));
      ev.preventDefault();
    });
    track.addEventListener('pointermove', (ev) => {
      if (lecture.dragging) { showLecturePreview(tl, ratioAt(ev)); return; }
      lecture.hovering = true;
      showLecturePreview(tl, ratioAt(ev));
    });
    const endDrag = (ev, commit) => {
      if (!lecture.dragging) return;
      lecture.dragging = false;
      lecture.hovering = false;
      track.classList.remove('dragging');
      hideLectureBubble();
      const ratio = ratioAt(ev);
      if (commit) seekLectureTo(tl, ratio);
      else updateLectureTimeline();
    };
    track.addEventListener('pointerup', (ev) => endDrag(ev, true));
    track.addEventListener('pointercancel', (ev) => endDrag(ev, false));
    track.addEventListener('pointerleave', () => {
      if (lecture.dragging) return;
      lecture.hovering = false;
      hideLectureBubble();
      updateLectureTimeline();
    });
    track.addEventListener('keydown', (ev) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(ev.key)) return;
      ev.preventDefault();
      const tlNow = lectureTimelineInfo();
      if (!tlNow) return;
      let ratio = lectureTimeNow(tlNow) / tlNow.total;
      if (ev.key === 'ArrowLeft') ratio -= 0.05;
      else if (ev.key === 'ArrowRight') ratio += 0.05;
      else if (ev.key === 'Home') ratio = 0;
      else if (ev.key === 'End') ratio = 1;
      seekLectureTo(tlNow, Math.max(0, Math.min(1, ratio)));
    });
  }
  function startLectureTimelineTimer() {
    if (lecTimelineTimer) return;
    lecTimelineTimer = setInterval(() => {
      if (view !== 'lecture' || !lecture) return;
      updateLectureTimeline();
    }, 200);
  }
  function loadLectureBook(prefix) {
    if (lecBooksLoaded[prefix]) return Promise.resolve();
    return new Promise(resolve => {
      const sc = document.createElement('script');
      sc.src = 'lectures_' + prefix + '.js?v=37';
      sc.onload = () => { lecBooksLoaded[prefix] = true; resolve(); };
      sc.onerror = () => { lecBooksLoaded[prefix] = true; resolve(); };
      document.head.appendChild(sc);
    });
  }
  async function openLecture(cid) {
    const c = byId[cid]; if (!c) return;
    stopTTS();
    reportUsage('lecture', { cid });
    const cache = lecCache()[cid];
    const from = view;
    lecture = { cid, from, title: (cache && cache.title) || c.name, slides: cache ? cache.slides : [], source: cache && cache.source, idx: 0, loading: true, error: '', answers: {}, auto: true, speaking: false, paused: false, finished: false, dragging: false, hovering: false, seekStart: 0, askDraft: '', followups: [], askBusy: false };
    view = 'lecture'; nav('lecture');
    tryFullLandscape().then(() => { if (lecture && view === 'lecture') renderLecture(); });
    // 1) 预置课件（静态数据，按册懒加载，秒开、不调用模型）
    await loadLectureBook(cid.split('_')[0]);
    if (!lecture || lecture.cid !== cid || view !== 'lecture') return;
    const pre = (window.CUOTI_LECTURES || {})[cid];
    if (pre && Array.isArray(pre.slides)) {
      const lec = cleanLecture(pre, c);
      if (lec) {
        lecture.title = lec.title; lecture.slides = lec.slides; lecture.source = 'prebuilt'; lecture.loading = false;
        renderLecture();
        if (ttsOn) lecturePlay();
        return;
      }
    }
    // 2) 本地缓存
    if (cache && cache.slides && cache.slides.length) {
      const lec = cleanLecture({ title: cache.title, slides: cache.slides }, c);
      if (lec) {
        lecture.title = lec.title; lecture.slides = lec.slides; lecture.source = cache.source || 'ai'; lecture.loading = false;
        renderLecture();
        if (ttsOn) lecturePlay();
        return;
      }
    }
    // 3) 没有预置课件：Pro 用 DeepSeek 现场生成；失败或大众版用本地题库整理
    let lec = null, source = 'ai';
    try {
      const msg = `知识点：${c.name}\n年级/章节：${c.ref || c.grade || ''}\n概念说明：${c.desc || ''}\n请围绕这个知识点设计一整套有版式的互动网课课件（含随堂练习），输出 JSON。`;
      const d = await askLesson(LECTURE_SYS, msg);
      lec = cleanLecture(d, c);
      if (!lec) throw new Error('返回的课件格式不对');
    } catch (e) {
      console.warn('AI 课件生成失败，用题库整理本地课件', e);
      lec = localLecture(c); source = 'local';
    }
    if (!lecture || lecture.cid !== cid || view !== 'lecture') return;
    if (!lec || !lec.slides || lec.slides.length < 2) {
      lecture.loading = false; lecture.error = '没有生成出可用的课件，请稍后再试'; renderLecture(); return;
    }
    lecture.title = lec.title; lecture.slides = lec.slides; lecture.loading = false; lecture.source = source;
    saveLecCache(cid, lec.title, lec.slides, source);
    renderLecture();
    if (ttsOn) lecturePlay();
  }
  function lecturePlay() {
    if (!lecture || view !== 'lecture' || !lecture.slides || !lecture.slides.length) return;
    lecture.idx = Math.min(Math.max(0, lecture.idx || 0), lecture.slides.length - 1);
    lecture.paused = false;
    lecture.finished = false;
    const s = lecture.slides[lecture.idx];
    const startFraction = Math.max(0, Math.min(0.9999, Number(lecture.seekStart) || 0));
    lecture.seekStart = 0;
    if (!ttsOn) { ttsOn = true; try { localStorage.setItem('cuoti.tts', '1'); } catch (e) {} }
    stopTTS();
    lecture.speaking = true;
    const pb = $('#lec-play'); if (pb) pb.textContent = '⏸';
    const lecAt = lecture, idxAt = lecture.idx;
    const onDone = () => {
      if (lecture !== lecAt || lecture.idx !== idxAt || !lecture) return;
      lecture.speaking = false;
      lecture.paused = false;
      lecture.finished = true;
      const cur = lecture.slides[lecture.idx];
      const blocked = cur && cur.kind === 'quiz' && !lecture.answers[lecture.idx];
      const isExplore = cur && cur.layout === 'explore';
      if (lecture.auto && !blocked && !isExplore && lecture.idx < lecture.slides.length - 1) {
        lectureGo(lecture.idx + 1);
      } else { const b = $('#lec-play'); if (b) b.textContent = '▶'; }
    };
    if (USE_LOCAL_LECTURE_AUDIO) {
      const localUrl = 'audio/' + encodeURIComponent(lecture.cid) + '_' + lecture.idx + '.ogg';
      playLocalLectureAudio(localUrl, startFraction, onDone).catch(() => {
        if (lecture !== lecAt || lecture.idx !== idxAt || !lecture || !lecture.speaking) return;
        speakText(lectureText(s), onDone, startFraction);
      });
    } else {
      speakText(lectureText(s), onDone, startFraction);
    }
  }
  function lectureGo(n, startFraction = 0) {
    if (!lecture || !lecture.slides || !lecture.slides.length) return;
    n = Math.min(Math.max(0, n), lecture.slides.length - 1);
    stopTTS(); lecture.speaking = false; lecture.paused = false; lecture.finished = false; lecture.dragging = false; lecture.hovering = false; lecture.seekStart = Math.max(0, Math.min(1, Number(startFraction) || 0)); lecture.idx = n; renderLecture();
    if (ttsOn) lecturePlay(); else { const pb = $('#lec-play'); if (pb) pb.textContent = '▶'; }
  }
  async function sendLectureAsk() {
    if (!lecture || lecture.askBusy) return;
    const ta = $('#lec-ask'); if (ta) lecture.askDraft = ta.value;
    const ask = (lecture.askDraft || '').trim();
    if (!ask) { toast('先写/说一下你哪里不懂'); return; }
    stopTTS(); lecture.speaking = false; lecture.paused = false;
    lecture.askBusy = true; renderLecture();
    try {
      const c = byId[lecture.cid] || {};
      const s = lecture.slides[lecture.idx];
      const msg = `课件《${lecture.title}》（知识点：${c.name || ''}，${c.ref || ''}）\n当前第 ${lecture.idx + 1} / ${lecture.slides.length} 页：\n${lectureText(s)}\n\n学生的疑问：「${ask}」\n请针对这个疑问再讲一遍，输出 JSON。`;
      const d = await askAI(LECTURE_ASK_SYS, msg, 1400);
      if (!d || typeof d !== 'object') throw new Error('bad');
      const data = { summary: String(d.summary || ''), steps: (Array.isArray(d.steps) ? d.steps : []).slice(0, 6).map(x => ({ title: String(x.title || ''), detail: String(x.detail || '') })), key: String(d.key || ''), pitfall: String(d.pitfall || ''), hint: String(d.hint || '') };
      if (!lecture) return;
      lecture.followups.push({ q: ask, page: lecture.idx + 1, data });
      lecture.askDraft = '';
      speakText(explainSpeechText(data));
    } catch (e) { toast('老师再讲失败，稍后再试'); }
    if (!lecture) return;
    lecture.askBusy = false; renderLecture();
  }
  function lecCardsHtml(cards) {
    if (!cards || !cards.length) return '';
    return `<div class="lec-cards">` + cards.map((c, i) => `<div class="lec-card tone-${i % 4}">${c.title ? `<b>${esc(c.title)}</b>` : ''}${c.body ? `<span>${esc(c.body)}</span>` : ''}</div>`).join('') + `</div>`;
  }
  function lecLinesHtml(lines) {
    if (!lines || !lines.length) return '';
    return `<div class="lec-lines">` + lines.map(l => `<p>${mathHtml(l)}</p>`).join('') + `</div>`;
  }
  function lecFormulaHtml(f) { return f ? `<div class="lec-formula">${esc(f)}</div>` : ''; }
  function lecSlideBody(s) {
    if (s.layout === 'cover') {
      return `<div class="lec-cover">
        <div class="lec-cover-kicker">题脉 · 互动网课</div>
        <h1 class="lec-cover-title">${esc(s.title || '')}</h1>
        ${s.lead ? `<p class="lec-cover-lead">${esc(s.lead)}</p>` : ''}
        ${(s.lines && s.lines.length) ? `<div class="lec-chips">` + s.lines.map(l => `<span>${esc(l)}</span>`).join('') + `</div>` : ''}
        ${lecFormulaHtml(s.formula)}
      </div>`;
    }
    let body = '';
    if (s.layout === 'cards') {
      body = (s.lead ? `<p class="lec-lead">${esc(s.lead)}</p>` : '') + lecCardsHtml(s.cards) + lecLinesHtml(s.lines) + lecFormulaHtml(s.formula);
    } else if (s.layout === 'formula') {
      body = (s.lead ? `<p class="lec-lead">${esc(s.lead)}</p>` : '') + (s.formula ? `<div class="lec-formula-hero">${mathHtml(s.formula)}</div>` : '') + lecCardsHtml(s.cards) + lecLinesHtml(s.lines);
      if (!s.formula) body += lecFormulaHtml(s.formula);
    } else if (s.layout === 'flow') {
      const steps = s.steps || [];
      body = (s.lead ? `<p class="lec-lead">${esc(s.lead)}</p>` : '') +
        `<div class="lec-flow">` + steps.map((st, i) => `<div class="lec-flow-item"><span class="lec-num">${i + 1}</span><div class="lec-flow-text"><b>${esc(st.title || '')}</b>${st.body ? `<span>${esc(st.body)}</span>` : ''}</div></div>`).join('') + `</div>` + lecFormulaHtml(s.formula) + lecLinesHtml(s.lines);
    } else if (s.layout === 'example') {
      body = (s.lead ? `<p class="lec-lead">${esc(s.lead)}</p>` : '') +
        ((s.lines && s.lines.length) ? `<div class="lec-problem">${s.lines.map(l => `<p>${mathHtml(l)}</p>`).join('')}</div>` : '') +
        ((s.steps && s.steps.length) ? `<div class="lec-flow lec-solution">` + s.steps.map((st, i) => `<div class="lec-flow-item"><span class="lec-num">${i + 1}</span><div class="lec-flow-text"><b>${esc(st.title || '')}</b>${st.body ? `<span>${esc(st.body)}</span>` : ''}</div></div>`).join('') + `</div>` : '') +
        lecFormulaHtml(s.formula);
    } else if (s.layout === 'compare' || s.layout === 'split') {
      const l = s.left || { title: '', body: (s.lines || [])[0] || '' };
      const r = s.right || { title: '', body: (s.lines || [])[1] || '' };
      body = (s.lead ? `<p class="lec-lead">${esc(s.lead)}</p>` : '') +
        `<div class="lec-two"><div class="lec-side bad"><b>${esc(l.title || '')}</b><span>${esc(l.body || '')}</span></div><div class="lec-arrow">${s.layout === 'split' ? '⇄' : '→'}</div><div class="lec-side good"><b>${esc(r.title || '')}</b><span>${esc(r.body || '')}</span></div></div>` + lecFormulaHtml(s.formula) + lecLinesHtml(s.lines);
    } else if (s.layout === 'summary') {
      body = (s.lead ? `<p class="lec-lead">${esc(s.lead)}</p>` : '') + lecCardsHtml(s.cards) + lecFormulaHtml(s.formula) + lecLinesHtml(s.lines);
    } else if (s.layout === 'explore') {
      body = (s.lead ? `<p class="lec-lead">${esc(s.lead)}</p>` : '') + `<div class="lec-explore"><div id="lec-lab" class="lab-card"></div></div>`;
    } else {
      body = (s.lead ? `<p class="lec-lead">${esc(s.lead)}</p>` : '') + lecCardsHtml(s.cards) + lecLinesHtml(s.lines) + lecFormulaHtml(s.formula);
    }
    return body;
  }
  function ensureClassroomRoot() {
    document.body.classList.add('classroom-on');
    let root = document.getElementById('classroom');
    if (!root) { root = document.createElement('div'); root.id = 'classroom'; root.className = 'classroom'; document.body.appendChild(root); }
    return root;
  }
  function fitClassroomRoot() {
    const root = document.getElementById('classroom'); if (!root) return;
    const w = window.innerWidth, h = window.innerHeight;
    if (h > w) {
      root.classList.add('rot');
      root.style.width = h + 'px'; root.style.height = w + 'px';
    } else {
      root.classList.remove('rot');
      root.style.width = w + 'px'; root.style.height = h + 'px';
    }
  }
  function fitClassroomSlide() {
    const st = document.getElementById('cr-slide');
    if (!st) return;
    const inner = st.querySelector('.lec-fit');
    if (!inner) return;
    inner.style.zoom = 1; inner.style.width = '100%';
    const cs = getComputedStyle(st);
    const padV = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
    const availH = st.clientHeight - padV;
    if (availH <= 0) return;
    const rectH = inner.getBoundingClientRect().height;
    if (rectH > availH + 2) {
      const scale = Math.max(0.66, Math.min(1, (availH / rectH) * 0.985));
      inner.style.zoom = scale;
      inner.style.width = '100%';
    }
  }
  async function tryFullLandscape() {
    if (window.CuotiNative && window.CuotiNative.enterClassroom) {
      try { window.CuotiNative.enterClassroom(); } catch (e) {}
      if (lecture) lecture.fullscreen = true;
      setTimeout(fitClassroomRoot, 120); setTimeout(fitClassroomRoot, 500);
      return;
    }
    try {
      const el = document.documentElement;
      if (!document.fullscreenElement && el.requestFullscreen) await el.requestFullscreen();
    } catch (e) {}
    try {
      if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape');
    } catch (e) {}
    if (lecture) lecture.fullscreen = !!document.fullscreenElement;
    setTimeout(fitClassroomRoot, 100); setTimeout(fitClassroomRoot, 450);
  }
  function leaveClassroomRoot() {
    const cr = document.getElementById('classroom'); if (cr) cr.remove();
    document.body.classList.remove('classroom-on');
    if (window.CuotiNative && window.CuotiNative.exitClassroom) {
      try { window.CuotiNative.exitClassroom(); } catch (e) {}
      return;
    }
    try { if (document.fullscreenElement && document.exitFullscreen) { const p = document.exitFullscreen(); if (p && p.catch) p.catch(() => {}); } } catch (e) {}
    try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) {}
  }
  function crSlideHtml(s) {
    const idx = Math.min(Math.max(0, lecture.idx || 0), lecture.slides.length - 1);
    if (s.kind === 'quiz') {
      const ans = lecture.answers[idx];
      return `<div class="lec-stage is-quiz" id="cr-slide"><div class="lec-fit">
        <div class="lec-stage-head"><span class="lec-tag">${esc(s.tag || '随堂练')}</span><span class="lec-page">${idx + 1} / ${lecture.slides.length}</span></div>
        ${s.title ? `<h2 class="lec-title">${esc(s.title)}</h2>` : ''}
        <div class="lec-q">${mathHtml(s.question)}</div>
        <div class="q-opts">` + s.options.map((o, i) => {
        const k = 'ABCD'[i]; let cls = 'opt';
        if (ans) { if (k === s.answer) cls += ' right'; else if (k === ans.sel) cls += ' wrong'; }
        return `<button class="${cls}" data-quiz-opt="${k}" ${ans ? 'disabled' : ''}><span class="k">${k}</span><span>${mathHtml(o)}</span></button>`;
      }).join('') + `</div>
        ${ans ? `<div class="lec-explain ${ans.ok ? 'ok' : 'bad'}"><b>${ans.ok ? '✓ 答对了' : '✗ 正确答案是 ' + mathHtml(s.answer)}</b>${s.explain ? `<span>${mathHtml(s.explain)}</span>` : ''}</div>` : ''}
      </div></div>`;
    }
    const isCover = s.layout === 'cover';
    return `<div class="lec-stage layout-${esc(s.layout || 'default')} ${isCover ? 'is-cover' : ''}" id="cr-slide"><div class="lec-fit">
      <div class="lec-stage-head"><span class="lec-tag">${esc(s.tag || '讲解')}</span><span class="lec-page">${idx + 1} / ${lecture.slides.length}</span></div>
      ${isCover ? '' : `<h2 class="lec-title">${esc(s.title || '')}</h2>`}
      ${lecSlideBody(s)}
    </div></div>`;
  }
  function crChatHtml() {
    const fs = lecture.followups || [];
    return `<div class="cr-chat ${lecture.chatOpen ? 'open' : ''}">
      <div class="cr-chat-head"><b>问老师</b><span>第 ${(lecture.idx || 0) + 1} 页</span><button id="cr-chat-close">✕</button></div>
      <div class="cr-chat-list">
        ${fs.length ? fs.map(f => `<div class="cr-qa"><div class="cr-q">${esc(f.q)}</div><div class="cr-a"><b>老师：</b>${esc(f.data.summary || '')}${(f.data.steps || []).length ? '<br>' + f.data.steps.map(st => `<b>${esc(st.title || '')}</b> ${esc(st.detail || '')}`).join('<br>') : ''}${f.data.hint ? '<br><b>下一步：</b>' + esc(f.data.hint) : ''}</div></div>`).join('') : '<div class="cr-chat-empty">这一页哪里没懂？打字或按 🎤 问老师，老师只讲这一页。</div>'}
      </div>
      <div class="cr-chat-input">
        <textarea id="lec-ask" placeholder="这一页哪里没懂？">${esc(lecture.askDraft || '')}</textarea>
        <button id="lec-mic" class="cr-mic">🎤</button>
        <button id="lec-ask-btn" class="cr-send" ${lecture.askBusy ? 'disabled' : ''}>${lecture.askBusy ? '…' : '发送'}</button>
      </div>
    </div>`;
  }
  function renderLecture() {
    if (!lecture) { nav('home'); return; }
    const root = ensureClassroomRoot();
    const c = byId[lecture.cid] || { name: lecture.title || '', ref: '', desc: '' };
    const slides = lecture.slides || [];
    const idx = Math.min(Math.max(0, lecture.idx || 0), Math.max(0, slides.length - 1));
    const s = slides[idx];
    if (lecture.loading) {
      root.innerHTML = `<div class="cr-loading">
        <div class="cr-loading-kicker">题脉 · 互动网课</div>
        <h2 class="serif">${esc(c.name || lecture.title)}</h2>
        <div class="loading" style="justify-content:center"><span class="dotsp"><i></i><i></i><i></i></span> AI 老师正在备课…</div>
        <div class="small muted">正在围绕「${esc(c.name || '')}」安排讲解、例题、互动探究和随堂练</div>
        <button class="btn ghost small" id="cr-exit">退出课堂</button>
      </div>`;
      fitClassroomRoot();
      $('#cr-exit').addEventListener('click', () => lectureBack());
      return;
    }
    if (lecture.error) {
      root.innerHTML = `<div class="cr-loading">
        <h2 class="serif">课件没做成</h2>
        <div class="q-feedback bad" style="max-width:360px"><b>出了点问题</b>${esc(lecture.error)}</div>
        <div class="row" style="gap:8px"><button class="btn ghost small" id="cr-exit">退出</button><button class="btn primary small" id="cr-retry">再试一次</button></div>
      </div>`;
      fitClassroomRoot();
      $('#cr-exit').addEventListener('click', () => lectureBack());
      $('#cr-retry').addEventListener('click', () => openLecture(lecture.cid));
      return;
    }
    const sideOpen = lecture.sideOpen !== false;
    const chatOpen = !!lecture.chatOpen;
    const isFs = window.CuotiNative ? (lecture.fullscreen !== false) : !!document.fullscreenElement;
    const tlInfo = lectureTimelineInfo();
    const tlMarks = tlInfo ? tlInfo.starts.slice(1).map(
      t => `<i class="lec-tl-mark" style="left:${(t / tlInfo.total * 100).toFixed(2)}%"></i>`
    ).join('') : '';
    root.innerHTML = `<div class="cr-main">
      <div class="cr-stage-area">
        <div class="lec-tts-wait" id="lec-tts-wait" ${ttsProgress.loading ? '' : 'hidden'}><span class="tts-spin"></span><span id="lec-tts-wait-text">${ttsProgress.loading ? ttsWaitText() : '正在准备林老师语音'}</span></div>
        <div class="cr-slide-wrap">${crSlideHtml(s)}</div>
        <div class="lec-tl" id="lec-tl">
          <div class="lec-tl-head">
            <span id="lec-tl-now">00:00</span>
            <span id="lec-tl-page">第 ${idx + 1} / ${slides.length} 页</span>
            <span id="lec-tl-total">${tlInfo ? lecClock(tlInfo.total) : ''}</span>
          </div>
          <div class="lec-tl-track" id="lec-tl-track" role="slider" tabindex="0" aria-label="网课进度" aria-valuemin="0" aria-valuemax="${tlInfo ? Math.round(tlInfo.total) : 0}" aria-valuenow="0">
            <div class="lec-tl-fill" id="lec-tl-fill"></div>
            <div class="lec-tl-thumb" id="lec-tl-thumb"></div>
            ${tlMarks}
            <div class="lec-tl-bubble" id="lec-tl-bubble"></div>
          </div>
        </div>
      </div>
      <aside class="cr-side ${sideOpen ? '' : 'closed'}">
        <div class="cr-side-head"><b>${esc(lecture.title || c.name)}</b><span>${slides.length} 页${lectureMeta(lecture.cid) ? ' · 约 ' + lectureMeta(lecture.cid).minutes + ' 分钟' : ''}</span></div>
        <label class="cr-auto"><input type="checkbox" id="lec-auto" ${lecture.auto ? 'checked' : ''}> 读完自动下一页</label>
        <div class="cr-thumbs">${slides.map((x, i) => `<button class="cr-thumb ${i === idx ? 'on' : ''}" data-lec-go="${i}">
          <span class="cr-thumb-top"><span class="cr-thumb-num">${i + 1}</span><span class="cr-thumb-tag">${esc(x.kind === 'quiz' ? (x.tag || '随堂练') : (x.tag || ''))}</span></span>
          <span class="cr-thumb-title">${esc(x.title || x.question || '')}</span>
        </button>`).join('')}</div>
      </aside>
      ${crChatHtml()}
    </div>
    <div class="cr-bar">
      <div class="cr-bar-left">
        <button class="cr-ico" id="cr-exit" title="退出课堂">✕</button>
        <button class="cr-ico" id="lec-prev" ${idx === 0 ? 'disabled' : ''} title="上一页">‹</button>
        <button class="cr-play" id="lec-play" title="播放/暂停">${lecture.speaking ? '⏸' : '▶'}</button>
        <button class="cr-ico" id="lec-next" ${idx === slides.length - 1 ? 'disabled' : ''} title="下一页">›</button>
        <button class="cr-speed" id="cr-speed">${String(ttsRate).replace(/^0\./, '.')}x</button>
      </div>
      <div class="cr-bar-center">
        <button class="cr-ico ${ttsOn ? 'on' : ''}" id="cr-voice" title="朗读开关">${ttsOn ? '🔊' : '🔇'}</button>
        <div class="cr-ta"><span class="cr-avatar">脉</span><span class="cr-ta-name">题脉老师</span></div>
      </div>
      <div class="cr-bar-right">
        <button class="cr-ico ${sideOpen ? 'on' : ''}" id="cr-side-btn" title="课件目录">☰</button>
        <button class="cr-ico ${chatOpen ? 'on' : ''}" id="cr-chat-btn" title="问老师">💬</button>
        <button class="cr-ico" id="cr-rotate" title="${isFs ? '退出全屏' : '进入全屏'}">${isFs ? '⤡' : '⛶'}</button>
      </div>
    </div>`;
    fitClassroomRoot();
    fitClassroomSlide();
    requestAnimationFrame(() => fitClassroomSlide());
    if (s && s.kind === 'slide' && s.layout === 'explore') {
      const host = root.querySelector('#lec-lab');
      if (host && window.CUOTI_LABS) {
        try { window.CUOTI_LABS.mount(c, host); } catch (e) { host.innerHTML = '<div class="lab-readout">互动模型加载失败，稍后再试</div>'; }
      }
      requestAnimationFrame(() => fitClassroomSlide());
      setTimeout(() => fitClassroomSlide(), 80);
    }
    root.querySelector('#cr-exit').addEventListener('click', () => lectureBack());
    const prev = root.querySelector('#lec-prev'); if (prev) prev.addEventListener('click', () => lectureGo((lecture.idx || 0) - 1));
    const next = root.querySelector('#lec-next'); if (next) next.addEventListener('click', () => lectureGo((lecture.idx || 0) + 1));
    const play = root.querySelector('#lec-play'); if (play) play.addEventListener('click', () => {
      if (lecture.speaking) {
        if (ttsAudio) {
          try { ttsAudio.pause(); } catch (e) {}
          lecture.speaking = false; lecture.paused = true;
        } else { stopTTS(); lecture.speaking = false; lecture.paused = false; }
        renderLecture();
      } else if (lecture.paused && ttsAudio) {
        lecture.paused = false; lecture.speaking = true;
        const pr = ttsAudio.play();
        if (pr && pr.catch) pr.catch(() => {});
        renderLecture();
      } else lecturePlay();
    });
    const auto = root.querySelector('#lec-auto'); if (auto) auto.addEventListener('change', () => { lecture.auto = auto.checked; });
    root.querySelectorAll('[data-lec-go]').forEach(b => b.addEventListener('click', () => lectureGo(+b.dataset.lecGo)));
    root.querySelectorAll('[data-quiz-opt]').forEach(b => b.addEventListener('click', () => {
      if (lecture.answers[idx]) return;
      stopTTS(); lecture.speaking = false; lecture.paused = false;
      const sel = b.dataset.quizOpt;
      lecture.answers[idx] = { sel, ok: sel === s.answer };
      const a = lecture.answers[idx];
      renderLecture();
      speakText((a.ok ? '答对了。' : '答错了，正确答案是 ' + s.answer + '。') + (s.explain || ''));
    }));
    const askTa = root.querySelector('#lec-ask'); if (askTa) askTa.addEventListener('input', () => { lecture.askDraft = askTa.value; });
    const askBtn = root.querySelector('#lec-ask-btn'); if (askBtn) askBtn.addEventListener('click', sendLectureAsk);
    const mic = root.querySelector('#lec-mic'); if (mic && askTa) mic.addEventListener('click', () => startVoice(mic, askTa, v => { lecture.askDraft = v; }));
    const sideBtn = root.querySelector('#cr-side-btn'); if (sideBtn) sideBtn.addEventListener('click', () => { lecture.sideOpen = lecture.sideOpen === false ? true : false; renderLecture(); });
    const chatBtn = root.querySelector('#cr-chat-btn'); if (chatBtn) chatBtn.addEventListener('click', () => {
      lecture.chatOpen = !lecture.chatOpen; renderLecture();
      if (lecture.chatOpen) setTimeout(() => { const el = document.querySelector('#lec-ask'); if (el) el.focus(); }, 80);
    });
    const chatClose = root.querySelector('#cr-chat-close'); if (chatClose) chatClose.addEventListener('click', () => { lecture.chatOpen = false; renderLecture(); });
    const speed = root.querySelector('#cr-speed'); if (speed) speed.addEventListener('click', () => {
      const rates = [0.8, 1, 1.25, 1.5, 1.75];
      const i = rates.indexOf(ttsRate); ttsRate = rates[(i + 1) % rates.length];
      try { localStorage.setItem('cuoti.ttsRate', String(ttsRate)); } catch (e) {}
      speed.textContent = String(ttsRate).replace(/^0\./, '.') + 'x';
      if (lecture.speaking) { stopTTS(); lecture.speaking = false; lecturePlay(); }
      else if (lecture.paused && ttsAudio) { try { ttsAudio.playbackRate = ttsRate; } catch (e) {} }
    });
    const voice = root.querySelector('#cr-voice'); if (voice) voice.addEventListener('click', () => {
      ttsOn = !ttsOn; try { localStorage.setItem('cuoti.tts', ttsOn ? '1' : '0'); } catch (e) {}
      if (!ttsOn) { stopTTS(); lecture.speaking = false; lecture.paused = false; lecture.finished = false; renderLecture(); }
      else lecturePlay();
    });
    const rot = root.querySelector('#cr-rotate'); if (rot) rot.addEventListener('click', async () => {
      if (window.CuotiNative && window.CuotiNative.setFullscreen) {
        const on = !(lecture.fullscreen !== false);
        lecture.fullscreen = on;
        try { window.CuotiNative.setFullscreen(on); } catch (e) {}
        renderLecture();
        return;
      }
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
          try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) {}
        } else {
          await document.documentElement.requestFullscreen();
          try { if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape'); } catch (e) {}
        }
      } catch (e) {}
      lecture.fullscreen = !!document.fullscreenElement;
      renderLecture();
    });
    bindLectureTimeline(root);
    startLectureTimelineTimer();
    updateLectureTimeline();
  }
  function lectureBack() {
    if (lecTimelineTimer) { clearInterval(lecTimelineTimer); lecTimelineTimer = null; }
    stopTTS();
    leaveClassroomRoot();
    if (lecture && lecture.from === 'quiz' && session) { view = 'quiz'; nav('quiz', { restore: true }); return; }
    if (lecture) currentConcept = lecture.cid;
    view = 'concept'; nav('concept', { restore: true });
  }

  /* ================= 讲题 · AI同学 ================= */
  const TEACH_VOICES = [
    { id: 'zh-CN-XiaoxiaoNeural', name: '晓晓 · 女声（推荐）' },
    { id: 'zh-CN-XiaoyiNeural', name: '小艺 · 女声' },
    { id: 'zh-CN-YunxiNeural', name: '云希 · 男声' },
    { id: 'zh-CN-YunxiaNeural', name: '云夏 · 男声' }
  ];
  let teachGrade = '';
  let teachMode = '';
  let teachVoice = 'zh-CN-XiaoxiaoNeural';
  try { const v = localStorage.getItem('cuoti.teachVoice'); if (TEACH_VOICES.some(x => x.id === v)) teachVoice = v; } catch (e) {}
  let teachSeq = 0;
  let teachTTSAudio = null, teachTTSToken = 0, teachTTSAbort = null, teachTTSCancel = null;

  const TEACH_GEN_SYS = '你是初中数学出题老师。根据学生做错的原题，出一道同知识点、同难度、换数字或情境的同类选择题（不能照抄原题）。要求：题目数学上严格正确；必须是四选一选择题；答案唯一；数学符号用 Unicode（² ³ √ ≤ ≥ ≠ π ° ∠ △ ∽ × ÷），禁止 LaTeX 和反斜杠。只输出 JSON：{"type":"choice","stem":"题干","options":["A选项内容","B选项内容","C选项内容","D选项内容"],"answer":"A/B/C/D","explain":"2-3句解析","difficulty":2}。';
  const TEACH_CHAT_SYS = '你是“小脉同学”，一个和用户一起做数学题的初中生，不是老师。你刚才故意选了一个错误答案，现在用户在给你讲题。规则：1. 只有对方真正讲清楚了你错在哪里、并说出正确思路时，understood 才为 true；否则 understood 为 false，并继续用一个同学口吻追问具体问题。2. 你每次只说 1 到 2 个短句，口语化；不要说“首先、其次、根据题意、我来讲讲”等老师话；不要长篇讲解；不要把完整正确答案直接说出来。3. 不要输出思考过程、判断过程或隐藏字段，只返回 JSON：{"say":"你要对同学说的话","understood":false}。say 是你要说的话，不要把 understood 写进 say。';
  const TEACH_VERIFY_SYS = '你是严谨的初中数学审题老师。请独立重新推导题目，检查题干是否成立、选项是否有唯一正确答案。只输出 JSON：{"ok":true,"answer":"正确选项字母（A/B/C/D）"}。';

  function teachErr(e) {
    const m = String((e && e.message) || e || '');
    if (m.indexOf('DS_OFF') >= 0) return '请先在「我的 → AI模型」开启 DeepSeek';
    if (m.indexOf('NO_MIC') >= 0 || m.indexOf('NotAllowedError') >= 0) return '没有麦克风权限，可以在系统设置里允许，也可以先用打字';
    if (m.indexOf('VOICE_AUTH') >= 0) return '语音识别鉴权失败，可以直接打字';
    return m || '出了点问题，请再试一次';
  }
  async function teachDS(system, user, maxTokens) {
    if (!dsEnabled()) throw new Error('DS_OFF');
    if (!(await ensureAiConsent())) throw new Error('请先同意 AI 使用协议');
    return await dsChat(system, user, maxTokens || 800);
  }
  function teachWrongs(grade) {
    const seen = new Set(); const out = [];
    for (let i = store.records.length - 1; i >= 0; i--) {
      const r = store.records[i];
      if (r.correct) continue;
      const q = qById[r.qid];
      if (q && q.grade === grade && !seen.has(q.id)) { seen.add(q.id); out.push(q); }
    }
    return out;
  }
  function teachOpts(q) { return (q.options || []).map((o, i) => 'ABCD'[i] + '. ' + o).join('\n'); }
  function teachTemplate(q) {
    return `题目：${q.stem}\n选项：\n${teachOpts(q)}\n正确答案：${q.answer}\n解析：${q.explain || ''}`;
  }
  async function teachVerify(q) {
    try {
      const v = await teachDS(TEACH_VERIFY_SYS, teachTemplate(q) + '\n\n请独立检查这道题。', 500);
      const ok = v && (v.ok === true || String(v.ok).toLowerCase() === 'true');
      const a = normalizeAns(v && v.answer || '');
      const b = normalizeAns(q.answer || '');
      return !!(ok && (!a || a === b));
    } catch (e) { return false; }
  }
  function teachWrongChoice(q) {
    const letters = ['A', 'B', 'C', 'D'];
    const right = String(q.answer || '').trim().toUpperCase()[0];
    const wrongs = letters.filter(x => x !== right);
    return wrongs[Math.floor(Math.random() * wrongs.length)];
  }
  function teachOpening(q, wrong) {
    return `诶，这道题我选了 ${wrong} 呀。我觉得我算得挺顺的，你帮我看看我错在哪儿了？`;
  }
  async function teachGenerateSimilar(src) {
    const cnames = Object.keys(src.concepts || {}).map(id => byId[id] && byId[id].name).filter(Boolean).join('、');
    const user = `原题（${src.grade || ''}，难度 ${src.difficulty || 2}）：${src.stem}\n${teachOpts(src)}\n原题正确答案：${src.answer}\n知识点：${cnames}\n${src.explain ? '原题解析：' + src.explain : ''}\n\n请出一道同知识点、同难度的四选一选择题。`;
    for (let n = 0; n < 2; n++) {
      try {
        const g = await teachDS(TEACH_GEN_SYS, user, 800);
        g.type = 'choice';
        const cand = validateGen(g, src);
        if (!cand || cand.type !== 'choice') continue;
        if (await teachVerify(cand)) {
          cand.grade = src.grade; cand.chapter = src.chapter; cand.prefix = src.prefix || '';
          cand.concepts = Object.assign({}, src.concepts || {});
          return cand;
        }
      } catch (e) { console.warn('teach gen failed', e); }
    }
    return null;
  }
  async function teachPrepare(grade, mode) {
    if (mode === 'wrong') {
      const ws = teachWrongs(grade);
      if (!ws.length) throw new Error('这个年级还没有错题');
      const picks = shuffle(ws).slice(0, 3);
      for (const q of picks) {
        const nq = await teachGenerateSimilar(q);
        if (nq) return nq;
      }
      throw new Error('AI 这次没出成同类题，请再试一次');
    }
    const pool = D.questions.filter(q => q.grade === grade && q.type === 'choice' && q.stem && q.answer && (q.options || []).length === 4 && !String(q.id).startsWith('gen_'));
    const picks = shuffle(pool).slice(0, 4);
    for (const q of picks) {
      if (await teachVerify(q)) return q;
    }
    throw new Error('这次抽到的题没通过校验，请再试一次');
  }
  function teachRenderSelection() {
    const grades = ['七上', '七下', '八上', '八下', '九上', '九下'];
    const ready = dsEnabled();
    let html = `<div class="teach-head"><h2>讲题</h2><p>AI 同学故意答错，轮到你把它讲明白。<br>只有数学，先用声音和字幕聊。</p></div>`;
    html += `<div class="teach-step">① 先选年级 <small>你现在学哪一册？</small></div><div class="teach-grade-grid">`;
    grades.forEach(g => {
      const n = teachWrongs(g).length;
      html += `<button class="teach-grade ${teachGrade === g ? 'on' : ''}" data-tg="${g}"><b>${g}</b><span>${n ? n + ' 道错题记录' : '还没有错题'}</span><i>✓</i></button>`;
    });
    html += `</div>`;
    if (teachGrade) {
      const n = teachWrongs(teachGrade).length;
      html += `<div class="teach-step">② 选择出题方式 <small>${teachGrade}</small></div><div class="teach-mode-grid">
        <button class="teach-mode ${teachMode === 'free' ? 'on' : ''}" data-tm="free"><span class="mi">🎲</span><b>体验模式</b><span>从 ${teachGrade} 随机抽一道题，先体验讲题。</span></button>
        <button class="teach-mode ${teachMode === 'wrong' ? 'on' : ''}" data-tm="wrong" ${n ? '' : 'disabled'}><span class="mi">📌</span><b>我的错题</b><span>${n ? '针对你在这个年级的错题，AI 出一道同类题。' : '这个年级还没有错题。'}</span>${n ? '<em>' + n + ' 道错题可用</em>' : ''}</button>
      </div>
      <div class="teach-row"><div><b>声音</b><small>默认用晓晓；也可以换男生。</small></div><select class="teach-select" id="teach-voice-sel">${TEACH_VOICES.map(v => `<option value="${v.id}" ${v.id === teachVoice ? 'selected' : ''}>${v.name}</option>`).join('')}</select></div>
      <button class="btn primary teach-cta" id="teach-start" ${teachMode ? '' : 'disabled'}>${teachMode ? '开始讲题' : '先选一种出题方式'}</button>
      <p class="teach-note">接通后 AI 会先问一道题，并故意给出错误答案。你直接开口讲，也可以打字；说话时可以直接打断 AI。AI 的思考过程不会显示。</p>`;
    } else {
      html += `<p class="teach-note">先点一个年级。体验模式不需要错题记录，随机出一道题。</p>`;
    }
    if (!ready) html += `<div class="teach-warn">讲题模式需要 DeepSeek。先到「我的 → AI模型」开启后再回来。<br><button id="teach-go-ai">去开启 DeepSeek →</button></div>`;
    main.innerHTML = html;
    main.querySelectorAll('[data-tg]').forEach(b => b.addEventListener('click', () => { teachGrade = b.dataset.tg; if (teachMode === 'wrong' && !teachWrongs(teachGrade).length) teachMode = ''; teachRenderSelection(); }));
    main.querySelectorAll('[data-tm]').forEach(b => b.addEventListener('click', () => { if (b.disabled) return; teachMode = b.dataset.tm; teachRenderSelection(); }));
    const vs = $('#teach-voice-sel');
    if (vs) vs.addEventListener('change', () => { teachVoice = vs.value; try { localStorage.setItem('cuoti.teachVoice', teachVoice); } catch (e) {} });
    const go = $('#teach-start');
    if (go) go.addEventListener('click', () => teachStart());
    const ai = $('#teach-go-ai');
    if (ai) ai.addEventListener('click', () => { aiPanelOpen = true; try { localStorage.setItem('cuoti.showAi', '1'); } catch (e) {} nav('me'); setTimeout(() => { const k = $('#ds-key'); if (k) k.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 250); });
  }
  function renderTeach() {
    if (teachCall) return;
    teachRenderSelection();
  }

  /* ---------- 通话页 ---------- */
  function teachSpeech(text) {
    return ttsCleanText(String(text || '')).slice(0, 280);
  }
  function teachStopTTS() {
    teachTTSToken++;
    try { if (teachTTSAbort) teachTTSAbort.abort(); } catch (e) {}
    teachTTSAbort = null;
    if (teachTTSAudio) { try { teachTTSAudio.onended = null; teachTTSAudio.onerror = null; teachTTSAudio.pause(); } catch (e) {} teachTTSAudio = null; }
    if (teachTTSCancel) { const c = teachTTSCancel; teachTTSCancel = null; c(false); }
  }
  function teachSpeak(call, text) {
    teachStopTTS();
    const token = ++teachTTSToken;
    const clean = teachSpeech(text);
    if (!clean) return Promise.resolve(true);
    return new Promise(resolve => {
      const ac = new AbortController();
      teachTTSAbort = ac;
      const tm = setTimeout(() => { try { ac.abort(); } catch (e) {} }, 20000);
      fetch(TEACH_TTS_URL + '?lang=zh&provider=edge&voice=' + encodeURIComponent(call.voice || teachVoice) + '&text=' + encodeURIComponent(clean), { signal: ac.signal })
        .then(r => { if (!r.ok) throw new Error('TTS HTTP ' + r.status); return r.blob(); })
        .then(blob => {
          clearTimeout(tm);
          if (token !== teachTTSToken || teachCall !== call) { try { teachTTSCancel = null; } catch (e) {} return resolve(false); }
          const url = URL.createObjectURL(blob);
          const a = new Audio(url); teachTTSAudio = a;
          let done = false;
          const finish = v => {
            if (done) return; done = true; clearTimeout(tm);
            if (teachTTSAudio === a) teachTTSAudio = null;
            if (teachTTSCancel === finish) teachTTSCancel = null;
            try { URL.revokeObjectURL(url); } catch (e) {}
            resolve(!!v);
          };
          teachTTSCancel = finish;
          a.onended = () => finish(true);
          a.onerror = () => finish(false);
          try { a.play().catch(() => finish(false)); } catch (e) { finish(false); }
        })
        .catch(e => {
          clearTimeout(tm);
          if (token !== teachTTSToken) { resolve(false); return; }
          console.warn('teach TTS', e);
          try { toast('语音暂时没接通，可以先用打字'); } catch (err) {}
          resolve(false);
        });
    });
  }
  function teachStopMic(call) {
    if (!call) return;
    if (call.asr) teachStopASR(call);
    try { if (call.mic && call.mic.proc) call.mic.proc.onaudioprocess = null; } catch (e) {}
    try { if (call.mic && call.mic.proc) call.mic.proc.disconnect(); } catch (e) {}
    try { if (call.mic && call.mic.src) call.mic.src.disconnect(); } catch (e) {}
    try { if (call.mic && call.mic.zero) call.mic.zero.disconnect(); } catch (e) {}
    try { if (call.mic && call.mic.stream) call.mic.stream.getTracks().forEach(t => t.stop()); } catch (e) {}
    try { if (call.mic && call.mic.ac) call.mic.ac.close(); } catch (e) {}
    call.mic = null;
  }
  function teachStopASR(call) {
    if (!call || !call.asr) return;
    const asr = call.asr;
    asr.finished = true;
    try { if (asr.timer) clearTimeout(asr.timer); } catch (e) {}
    try { if (asr.timer2) clearTimeout(asr.timer2); } catch (e) {}
    try { if (asr.ws) { asr.ws.onmessage = null; asr.ws.onerror = null; asr.ws.onclose = null; asr.ws.close(); } } catch (e) {}
    call.asr = null;
  }
  function teachStopCall() {
    teachSeq++;
    const call = teachCall;
    if (call) {
      call.phase = 'stopped';
      teachStopTTS();
      try { if (call.timer) clearInterval(call.timer); } catch (e) {}
      teachStopMic(call);
    } else {
      teachStopTTS();
    }
    const el = document.getElementById('teach-call');
    if (el) el.remove();
    document.body.classList.remove('teach-call-on');
    teachCall = null;
  }
  function teachEndCall() {
    teachStopCall();
    if (view === 'teach') teachRenderSelection();
  }
  function teachShowType(call, focus) {
    if (!call) return;
    const row = document.getElementById('tc-type-row');
    if (row) { row.classList.add('on'); if (focus) { const i = document.getElementById('tc-type'); if (i) i.focus(); } }
    call.typeOpen = true;
  }
  function teachUpdateCallUI(call) {
    if (!call || teachCall !== call) return;
    const qbox = document.getElementById('tc-question');
    if (qbox && qbox.dataset.ready !== '1') {
      if (call.q) {
        qbox.dataset.ready = '1';
        qbox.innerHTML = `<span class="tc-qtag">这道题</span><div class="qtext">${mathHtml(call.q.stem || '')}</div><div class="qopts">${(call.q.options || []).map((o, i) => `<span>${'ABCD'[i]}. ${mathHtml(o)}</span>`).join('')}</div>`;
      }
    }
    const status = document.getElementById('tc-status');
    const orb = document.getElementById('tc-orb');
    const wave = document.getElementById('tc-wave');
    const hint = document.getElementById('tc-hint');
    const inter = document.getElementById('tc-interrupt');
    const aiSub = document.getElementById('tc-ai-sub');
    const meSub = document.getElementById('tc-me-sub');
    if (status) {
      if (call.phase === 'preparing') status.textContent = 'AI 同学正在准备题目…';
      else if (call.phase === 'ai_speaking') status.textContent = 'AI 同学正在说';
      else if (call.phase === 'listening') status.textContent = '轮到你讲了';
      else if (call.phase === 'thinking') status.textContent = '小脉同学正在回你…';
      else status.textContent = '讲题结束';
    }
    if (orb) { orb.classList.toggle('speaking', call.phase === 'ai_speaking' || call.phase === 'thinking'); }
    if (wave) wave.classList.toggle('on', call.phase === 'listening' || call.phase === 'ai_speaking');
    if (hint) {
      if (call.phase === 'ai_speaking') hint.textContent = '你可以直接开口打断我；也可以点「打断」';
      else if (call.phase === 'listening') hint.textContent = call.noMic ? '没有麦克风，先在下面打字' : '说完会自动停；也可以点「说完了」';
      else if (call.phase === 'thinking') hint.textContent = 'AI 只回你一句话，不显示思考过程';
      else if (call.phase === 'preparing') hint.textContent = '马上开始';
      else hint.textContent = '';
    }
    if (aiSub) { aiSub.textContent = call.aiText || (call.phase === 'preparing' ? '……' : '……'); aiSub.classList.toggle('empty', !call.aiText); }
    if (meSub) { const t = call.userPartial || call.userText || ''; meSub.textContent = t || '等你说…'; meSub.classList.toggle('empty', !t); }
    if (inter) { inter.classList.toggle('hidden', !(call.phase === 'ai_speaking' || call.phase === 'listening')); const sp = inter.querySelector('span'); const ic = inter.querySelector('i'); if (sp) sp.textContent = call.phase === 'listening' ? '说完了' : '打断'; if (ic) ic.textContent = call.phase === 'listening' ? '✓' : '✋'; }
    if (call.timer) { const sec = Math.max(0, Math.floor((Date.now() - call.startedAt) / 1000)); const el = document.getElementById('tc-timer'); if (el) el.textContent = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0'); }
  }
  function teachRenderCall(call) {
    const old = document.getElementById('teach-call'); if (old) old.remove();
    const voiceName = (TEACH_VOICES.find(v => v.id === (call.voice || teachVoice)) || {}).name || '晓晓';
    const root = document.createElement('div');
    root.id = 'teach-call';
    root.innerHTML = `<div class="tc-top"><button class="tc-hang" id="tc-hang" aria-label="挂断">‹</button><div><div class="tc-call-title">讲题</div><div class="tc-call-sub">AI同学 · ${esc(voiceName)}</div></div><span class="tc-timer" id="tc-timer">00:00</span></div>
      <div class="tc-question" id="tc-question"><span class="tc-qtag">这道题</span><div class="qtext" style="color:#9fb5dd">正在准备题目…</div></div>
      <div class="tc-stage"><div class="tc-orb" id="tc-orb"><span>脉</span></div><div class="tc-status" id="tc-status">AI 同学正在准备题目…</div><div class="tc-wave" id="tc-wave"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div></div>
      <div class="tc-subs">
        <div class="tc-sub ai"><span class="who">AI同学</span><span class="txt empty" id="tc-ai-sub">……</span></div>
        <div class="tc-sub me"><span class="who">你</span><span class="txt empty" id="tc-me-sub">等你说…</span></div>
      </div>
      <div class="tc-hint" id="tc-hint"></div>
      <div class="tc-controls">
        <button class="tc-control hot hidden" id="tc-interrupt"><i>✋</i><span>打断</span></button>
        <button class="tc-control danger" id="tc-hang2"><i>✕</i><span>挂断</span></button>
        <button class="tc-control" id="tc-type-toggle"><i>⌨</i><span>打字</span></button>
      </div>
      <div class="tc-type-row" id="tc-type-row"><input id="tc-type" placeholder="也可以在这里打字，像同学一样讲给他听…" autocomplete="off"><button id="tc-send">发送</button></div>`;
    document.body.appendChild(root);
    document.body.classList.add('teach-call-on');
    call.startedAt = Date.now();
    call.timer = setInterval(() => teachUpdateCallUI(call), 1000);
    $('#tc-hang').onclick = () => teachEndCall();
    $('#tc-hang2').onclick = () => teachEndCall();
    $('#tc-type-toggle').onclick = () => { const row = $('#tc-type-row'); row.classList.toggle('on'); if (row.classList.contains('on')) $('#tc-type').focus(); };
    $('#tc-send').onclick = () => { const i = $('#tc-type'); const v = (i.value || '').trim(); if (!v) return; i.value = ''; teachTextSaid(call, v); };
    $('#tc-type').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#tc-send').click(); } };
    $('#tc-interrupt').onclick = () => { if (call.phase === 'ai_speaking') teachBargeIn(call); else if (call.phase === 'listening') teachFinishASR(call); };
    teachUpdateCallUI(call);
  }
  function teachMicStart(call) {
    return new Promise((resolve, reject) => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return reject(new Error('NO_MIC'));
      navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(stream => {
        if (teachCall !== call) { stream.getTracks().forEach(t => t.stop()); return resolve(false); }
        const AC = window.AudioContext || window.webkitAudioContext;
        const ac = new AC();
        const src = ac.createMediaStreamSource(stream);
        const proc = ac.createScriptProcessor(2048, 1, 1);
        const zero = ac.createGain(); zero.gain.value = 0;
        src.connect(proc); proc.connect(zero); zero.connect(ac.destination);
        const mic = { stream, ac, src, proc, zero, ring: [] };
        call.mic = mic;
        call.noMic = false;
        proc.onaudioprocess = e => {
          if (teachCall !== call || !call.mic) return;
          const data = e.inputBuffer.getChannelData(0);
          let sum = 0; for (let i = 0; i < data.length; i += 8) sum += data[i] * data[i];
          const rms = Math.sqrt(sum / Math.ceil(data.length / 8));
          const now = Date.now();
          const pcm = floatTo16BitPCM(downsampleTo16k(data, ac.sampleRate));
          if (call.asr) {
            const asr = call.asr;
            if (rms > 0.014) { asr.voiced = true; asr.lastVoice = now; }
            for (let i = 0; i < pcm.length; i++) asr.pcmBuf.push(pcm[i]);
            if (asr.wsReady) { while (asr.pcmBuf.length >= 1280) teachSendPcm(asr, new Int16Array(asr.pcmBuf.splice(0, 1280))); }
            if (asr.voiced && now - asr.lastVoice > 1100) teachFinishASR(call);
          } else {
            mic.ring.push(pcm); if (mic.ring.length > 8) mic.ring.shift();
          }
          if (call.phase === 'ai_speaking' && now > (call.bargeArmAt || 0) && rms > 0.04) {
            call.bargeHits = (call.bargeHits || 0) + 1;
            if (call.bargeHits >= 3) { call.bargeHits = 0; teachBargeIn(call); }
          } else if (call.bargeHits) call.bargeHits = 0;
        };
        ac.resume && ac.resume().catch(() => {});
        resolve(true);
      }).catch(e => reject(e));
    });
  }
  function teachSendPcm(asr, pcm16) {
    if (!asr || !asr.ws || asr.ws.readyState !== 1) return;
    const frame = {};
    if (asr.seq === 0) { frame.common = { app_id: asr.appid }; frame.business = { language: 'zh_cn', domain: 'iat', accent: 'mandarin', vad_eos: 1000, ptt: 1 }; }
    frame.data = { status: asr.seq === 0 ? 0 : 1, format: 'audio/L16;rate=16000', encoding: 'raw', audio: base64Pcm(pcm16) };
    try { asr.ws.send(JSON.stringify(frame)); asr.seq++; } catch (e) {}
  }
  function teachStartASR(call) {
    if (teachCall !== call || call.asr || !call.mic) return;
    call.asr = { ws: null, appid: '', seq: 0, wsReady: false, pcmBuf: [], text: '', voiced: false, lastVoice: Date.now(), finished: false, finalized: false, timer: null, timer2: null };
    const asr = call.asr;
    if (call.mic.ring.length) { asr.pcmBuf = call.mic.ring.reduce((a, b) => a.concat(Array.from(b)), []); call.mic.ring = []; }
    asr.timer2 = setTimeout(() => { if (call.asr === asr && !asr.voiced) { toast('没听到你说话，可以直接点「打字」'); teachShowType(call); } }, 18000);
    xfAuth().then(auth => {
      if (teachCall !== call || call.asr !== asr) return;
      asr.appid = auth.appid;
      const ws = new WebSocket(auth.url); asr.ws = ws; ws.binaryType = 'arraybuffer';
      ws.onopen = () => {
        if (call.asr !== asr) return;
        asr.wsReady = true;
        while (asr.pcmBuf.length >= 1280) teachSendPcm(asr, new Int16Array(asr.pcmBuf.splice(0, 1280)));
      };
      ws.onmessage = ev => {
        if (call.asr !== asr) return;
        try {
          const d = JSON.parse(ev.data);
          if (d.code !== 0) { teachASRFail(call, asr, '识别出错'); return; }
          const r = d.data && d.data.result; if (!r) return;
          let txt = ''; (r.ws || []).forEach(w => (w.cw || []).forEach(c => txt += c.w));
          if (txt) {
            asr.text += txt; asr.voiced = true; asr.lastVoice = Date.now();
            call.userPartial = asr.text; teachUpdateCallUI(call);
          }
          if (d.data && d.data.status === 2) teachFinalizeASR(call, asr);
        } catch (e) {}
      };
      ws.onerror = () => teachASRFail(call, asr, '语音识别连接失败');
      ws.onclose = () => { if (call.asr === asr && !asr.finalized) teachFinalizeASR(call, asr); };
    }).catch(e => teachASRFail(call, asr, teachErr(e)));
  }
  function teachASRFail(call, asr, msg) {
    if (call.asr !== asr) return;
    try { if (asr.timer2) clearTimeout(asr.timer2); } catch (e) {}
    asr.finished = true; asr.finalized = true;
    try { if (asr.ws) asr.ws.close(); } catch (e) {}
    call.asr = null;
    if (teachCall !== call) return;
    if (msg) toast(msg);
    call.phase = 'listening'; teachShowType(call); teachUpdateCallUI(call);
  }
  function teachFinishASR(call) {
    if (teachCall !== call || !call.asr) return;
    const asr = call.asr;
    if (asr.finished) return;
    asr.finished = true;
    try { if (asr.ws && asr.ws.readyState === 1) asr.ws.send(JSON.stringify({ data: { status: 2, format: 'audio/L16;rate=16000', encoding: 'raw', audio: '' } })); } catch (e) {}
    asr.timer = setTimeout(() => teachFinalizeASR(call, asr), 900);
  }
  function teachFinalizeASR(call, asr) {
    if (!asr || asr.finalized) return;
    asr.finalized = true;
    try { if (asr.timer) clearTimeout(asr.timer); } catch (e) {}
    try { if (asr.timer2) clearTimeout(asr.timer2); } catch (e) {}
    try { if (asr.ws) { asr.ws.onmessage = null; asr.ws.onerror = null; asr.ws.onclose = null; asr.ws.close(); } } catch (e) {}
    if (call.asr === asr) call.asr = null;
    if (teachCall !== call) return;
    const text = String(asr.text || '').trim();
    call.userPartial = '';
    if (!text) {
      call.phase = 'listening'; teachShowType(call, true); teachUpdateCallUI(call);
      toast('没听清，再说一遍，或者直接打字');
      if (call.mic) teachStartASR(call);
      return;
    }
    teachStudentSaid(call, text);
  }
  function teachBargeIn(call) {
    if (teachCall !== call || call.phase !== 'ai_speaking') return;
    call.phase = 'listening';
    teachStopTTS();
    teachUpdateCallUI(call);
    if (!call.noMic) teachStartASR(call);
  }
  function teachTextSaid(call, text) {
    if (teachCall !== call) return;
    text = String(text || '').trim(); if (!text) return;
    if (call.phase === 'ai_speaking') teachStopTTS();
    if (call.asr) teachStopASR(call);
    teachStudentSaid(call, text);
  }
  function teachChatPrompt(call, text) {
    const q = call.q;
    const h = call.history.slice(); if (h.length && h[h.length - 1].role === 'user') h.pop();
    return `${teachTemplate(q)}\n\n你刚才的错误答案：${call.wrongAnswer}\n\n已有对话：\n${h.map(m => (m.role === 'ai' ? 'AI同学：' : '同学：') + m.text).join('\n')}\n\n同学刚刚说：${text}\n\n请判断同学有没有讲明白，并只以同学口吻回一句。`;
  }
  function teachSafeSay(say, understood) {
    let s = String(say || '').replace(/\s+/g, ' ').trim();
    if (!s) s = understood ? '哦，我明白了，谢谢你！' : '我还是有点没跟上，你能再讲一步吗？';
    if (!understood && /(正确答案|标准答案|应该选|答案[是为]|所以选[A-D])/.test(s)) s = '我好像还没完全懂，你刚才说最关键的是哪一步？';
    return s.slice(0, 240);
  }
  async function teachStudentSaid(call, text) {
    if (teachCall !== call) return;
    text = String(text || '').trim(); if (!text) return;
    call.userText = text; call.userPartial = ''; call.round = (call.round || 0) + 1;
    call.history.push({ role: 'user', text });
    call.phase = 'thinking'; teachUpdateCallUI(call);
    let d = null;
    try {
      d = await teachDS(TEACH_CHAT_SYS, teachChatPrompt(call, text), 700);
    } catch (e) {
      if (teachCall !== call) return;
      console.warn('teach chat', e);
      toast(teachErr(e));
      call.phase = 'listening'; call.aiText = ''; teachUpdateCallUI(call);
      teachShowType(call, true);
      return;
    }
    if (teachCall !== call) return;
    const understood = !!(d && (d.understood === true || String(d.understood).toLowerCase() === 'true'));
    const say = teachSafeSay(d && d.say, understood);
    call.understood = understood; call.aiText = say;
    call.history.push({ role: 'ai', text: say });
    call.phase = 'ai_speaking'; teachUpdateCallUI(call);
    const ended = await teachSpeak(call, say);
    if (teachCall !== call) return;
    if (call.understood) { teachFinishCall(call, true); return; }
    if (call.round >= 4) { teachFinishCall(call, false); return; }
    if (call.phase === 'ai_speaking') {
      call.phase = 'listening'; teachUpdateCallUI(call);
      if (call.noMic) teachShowType(call, true); else teachStartASR(call);
    }
  }
  function teachFinishCall(call, success) {
    if (teachCall !== call) return;
    call.phase = 'done'; teachUpdateCallUI(call);
    teachStopMic(call);
    try { if (call.timer) clearInterval(call.timer); } catch (e) {}
    const root = document.getElementById('teach-call'); if (!root) return;
    const done = document.createElement('div');
    done.className = 'tc-done';
    done.innerHTML = `<div class="tc-done-card"><div class="tc-done-ico">${success ? '✓' : '…'}</div><h3>${success ? '你教会了AI同学' : '这次先讲到这里'}</h3><p>${success ? '他刚才是在故意答错，让你来讲给他听。你讲明白了。' : 'AI 同学还没完全装懂，先让他消化一下；下次再讲。'}</p><div class="row"><button class="btn primary" id="tc-again">再来一题</button><button class="btn ghost" id="tc-close">结束</button></div></div>`;
    root.appendChild(done);
    const again = done.querySelector('#tc-again'); if (again) again.onclick = () => { teachEndCall(); setTimeout(() => teachStart(), 60); };
    const close = done.querySelector('#tc-close'); if (close) close.onclick = () => teachEndCall();
  }
  async function teachStart() {
    if (!teachGrade || !teachMode) return;
    if (!dsEnabled()) { toast('请先在「我的 → AI模型」开启 DeepSeek'); return; }
    if (!(await ensureAiConsent())) return;
    const call = { token: ++teachSeq, grade: teachGrade, mode: teachMode, voice: teachVoice, phase: 'preparing', q: null, wrongAnswer: '', aiText: '', userText: '', userPartial: '', history: [], round: 0, understood: false, noMic: false, typeOpen: false, startedAt: Date.now() };
    teachCall = call;
    teachRenderCall(call);
    try {
      const q = await teachPrepare(teachGrade, teachMode);
      if (teachCall !== call) return;
      call.q = q; call.wrongAnswer = teachWrongChoice(q); call.aiText = teachOpening(q, call.wrongAnswer);
      call.phase = 'ai_speaking';
      teachUpdateCallUI(call);
      call.startedAt = Date.now();
      try { await teachMicStart(call); } catch (e) { call.noMic = true; call.micError = teachErr(e); teachShowType(call); }
      if (teachCall !== call) return;
      call.bargeArmAt = Date.now() + 700;
      teachUpdateCallUI(call);
      await teachSpeakAndListen(call, call.aiText);
    } catch (e) {
      if (teachCall === call) { teachEndCall(); toast(teachErr(e)); }
    }
  }
  async function teachSpeakAndListen(call, text) {
    if (teachCall !== call) return;
    call.aiText = text; teachUpdateCallUI(call);
    const ended = await teachSpeak(call, text);
    if (teachCall !== call) return;
    if (call.phase === 'ai_speaking') {
      call.phase = 'listening'; teachUpdateCallUI(call);
      if (call.noMic) teachShowType(call, true); else teachStartASR(call);
    }
  }

  /* ---------- 我的 ---------- */
  function renderMe() {
    const recs = store.records.slice().reverse();
    const total = recs.length; const right = recs.filter(r => r.correct).length;
    const distinctWrong = quickWrongs().length;
    const stuck = Object.entries(store.mastery).filter(([, m]) => m.bad > 0).sort((a, b) => b[1].bad - a[1].bad).slice(0, 8);
    let html = `<div class="section-title"><h2>我的</h2><span>记录只存在这台设备</span></div>
      <div class="stat-grid four">
        <div class="stat card"><b>${total}</b><span>做过题次</span></div>
        <div class="stat card"><b>${total ? Math.round(right / total * 100) + '%' : '—'}</b><span>正确率</span></div>
        <div class="stat card"><b>${distinctWrong}</b><span>错题</span></div>
        <div class="stat card"><b>${stuck.length}</b><span>卡点概念</span></div>
      </div>`;
    if (stuck.length) {
      html += `<div class="section-title"><h2>还亮红灯的概念</h2><span>点开看前置链</span></div><div class="card">`;
      stuck.forEach(([cid, m]) => {
        const c = byId[cid]; if (!c) return;
        html += `<button class="concept-row stuck" data-cid="${cid}"><span class="c-dot stuck"></span><span class="c-name">${esc(c.name)}</span><span class="c-ref">卡住 ${m.bad} 次 · ${esc(c.ref || '')}</span></button>`;
      });
      html += `</div>`;
    }
    if (aiPanelVisible()) {
    const mineAI = IS_MINE_APP;
    const keyInput = mineAI
      ? '<div class="small muted" style="margin-top:9px;padding:11px 12px;border:1px solid var(--line);border-radius:10px">DeepSeek 已可用</div>'
      : `<input id="ds-key" class="fill-input" type="password" autocomplete="off" placeholder="粘贴你自己的 DeepSeek API Key（sk-…，可选）" value="${esc(aiCfg.dsKey || '')}" style="margin-top:9px;font-size:14px;padding:11px 12px">`;
    html += `<div class="section-title"><h2>AI 模型</h2><span>${mineAI ? '已内置 DeepSeek' : '免费模型 · 智谱 glm-4-flash'}</span></div>
      <div class="card" style="padding:13px 15px 14px">
        <label class="row" style="gap:9px;align-items:flex-start">
          <input type="checkbox" id="ds-use" ${aiCfg.use && aiCfg.dsKey ? 'checked' : ''} style="margin-top:4px;width:17px;height:17px;accent-color:var(--accent)">
          <span><b>${mineAI ? '使用 DeepSeek 讲解与批改' : '可选：接入 DeepSeek'}</b><br><span class="small muted">${mineAI ? '已内置 DeepSeek 访问能力；关闭后固定使用智谱 glm-4-flash 免费模型。' : '关闭时固定使用智谱 glm-4-flash 免费模型；开启后，讲课、批改、诊断会改用 DeepSeek V4.1 Flash。'}</span></span>
        </label>
        ${keyInput}
        <select id="ds-model" class="fill-input" style="margin-top:8px;font-size:14px;padding:10px 12px">
          <option value="flash" ${aiCfg.dsModel !== 'pro' ? 'selected' : ''}>DeepSeek V4.1 Flash · deepseek-flash（推荐）</option>
          <option value="pro" ${aiCfg.dsModel === 'pro' ? 'selected' : ''}>DeepSeek V4 Pro · deepseek-v4-pro（更强，价高）</option>
        </select>
        <div class="row" style="margin-top:8px;gap:8px;flex-wrap:wrap">
          ${mineAI ? '' : '<button class="btn primary small" id="ds-save">保存</button>'}
          <a class="small muted" href="https://platform.deepseek.com" target="_blank" rel="noopener">DeepSeek 开放平台（看用量/充值）→</a>
        </div>
      </div>`;
    }
    html += `<div class="section-title"><h2>最近记录</h2><span>${recs.length ? '最新在前' : ''}</span></div><div class="card">`;
    if (!recs.length) html += `<div class="empty">还没做过题。回「诊断」选个年级开始吧。</div>`;
    else recs.slice(0, 30).forEach(r => {
      const q = qById[r.qid]; if (!q) return;
      const diagC = r.diag && byId[r.diag];
      html += `<div class="hist-item">
        <span class="h-mark ${r.correct ? 'ok' : 'bad'}">${r.correct ? '✓' : '✗'}</span>
        <div class="h-body"><div class="h-stem">${mathHtml(q.stem)}</div>
        <div class="h-sub">${esc(q.grade)}${diagC ? ' · 卡在：' + esc(diagC.name) : ''}${r.reasoning ? ' · 说过思路' : ''}</div></div>
      </div>`;
    });
    html += `</div>
      <div class="section-title"><h2>更新</h2><span>${IS_LOCAL_APP ? '云端内容自动更新' : '内容自动更新，不用重装'}</span></div>
      <div class="card" style="padding:13px 15px 14px">
        <button class="btn primary block" id="btnForceUpdate"${IS_LOCAL_APP && updateChecking ? ' disabled' : ''}>${IS_LOCAL_APP ? (updateChecking ? '正在检查更新…' : '检查更新') : '检查更新 / 强制刷新'}</button>
        <div class="small muted" style="margin-top:8px" id="updateInfo">${IS_LOCAL_APP
          ? '内容自动更新，启动时后台检查；只有 App 壳更新才需要安装新版。'
          : '点一下会清掉缓存、重新加载最新版；题库、讲解都会自动更新，只有图标/权限这类壳的变化才需重装 APK。当前网页版本：v68'}</div>
        ${IS_LOCAL_APP ? '' : '<button class="btn ghost block" id="btn-install" style="margin-top:8px">安装到手机（像 App 一样全屏）</button>'}
        <button class="btn ghost block" id="btn-ai-settings" style="margin-top:8px">AI 模型设置</button>
      </div>
      <div class="section-title"><h2>隐私与协议</h2><span>同意记录只在本机</span></div>
      <div class="card" style="padding:12px 14px">
        <button class="btn ghost block" data-legal="privacy">查看《隐私政策》</button>
        <button class="btn ghost block" data-legal="terms" style="margin-top:8px">查看《用户协议》</button>
        <button class="btn ghost block" id="btn-feedback" style="margin-top:8px">问题反馈（GitHub Issues）</button>
        <button class="btn ghost block" id="btn-withdraw" style="margin-top:12px">撤回同意</button>
        <div class="small muted" style="margin-top:7px">撤回后会回到首次同意页，并清除你保存的 AI 配置；本地做题记录保留。可点下方「清除全部本地数据」一并删除。</div>
      </div>
      <div style="margin:16px 0 8px"><button class="btn ghost block" id="btn-clear">清空我的记录</button></div>
      <div style="margin:8px 0 8px"><button class="btn ghost block" id="btn-clear-all">清除全部本地数据</button></div>`;
    main.innerHTML = html;
    refreshUpdateUi();
    main.querySelectorAll('[data-cid]').forEach(b => b.addEventListener('click', () => showConcept(b.dataset.cid)));
    const dsUse = $('#ds-use'), dsKey = $('#ds-key'), dsSave = $('#ds-save'), dsModel = $('#ds-model');
    if (dsUse) dsUse.addEventListener('change', () => {
      aiCfg.use = dsUse.checked;
      if (aiCfg.use && !(aiCfg.dsKey || '').trim()) { toast('先在下面填写 DeepSeek API Key'); dsUse.checked = false; aiCfg.use = false; return; }
      saveAiCfg(); toast(aiCfg.use ? '已开启你的 DeepSeek Key' : '已切回固定智谱 glm-4-flash');
    });
    if (dsModel) dsModel.addEventListener('change', () => {
      aiCfg.dsModel = dsModel.value === 'pro' ? 'pro' : 'flash';
      saveAiCfg(); toast(aiCfg.dsModel === 'pro' ? '已切到 DeepSeek V4 Pro' : '已切到 DeepSeek V4.1 Flash');
    });
    if (dsSave) dsSave.addEventListener('click', () => {
      aiCfg.dsKey = (dsKey.value || '').trim();
      if (dsModel) aiCfg.dsModel = dsModel.value === 'pro' ? 'pro' : 'flash';
      if (!aiCfg.dsKey) { aiCfg.use = false; if (dsUse) dsUse.checked = false; saveAiCfg(); toast('未填 Key，固定使用智谱 glm-4-flash'); return; }
      if (!aiCfg.use) { aiCfg.use = true; if (dsUse) dsUse.checked = true; }
      saveAiCfg(); toast('已保存，已启用你自己的 DeepSeek Key');
    });
    $('#btn-clear').addEventListener('click', () => {
      if (!confirm('清空所有做题记录和卡点？')) return;
      store = { records: [], mastery: {} }; saveStore(store); renderMe(); toast('已清空');
    });
    const clearAll = $('#btn-clear-all');
    if (clearAll) clearAll.addEventListener('click', () => {
      if (!confirm('清除所有做题记录、缓存、设置和同意记录？此操作不可恢复。')) return;
      clearLocalAppData();
      location.reload();
    });
    const withdraw = $('#btn-withdraw');
    if (withdraw) withdraw.addEventListener('click', () => {
      if (!confirm('撤回同意后将回到首次同意页，并清除你保存的 DeepSeek Key；做题记录保留。继续？')) return;
      try {
        localStorage.removeItem(CONSENT_KEY);
        localStorage.removeItem(AI_CONSENT_KEY);
        localStorage.removeItem('cuoti.ai');
      } catch (e) {}
      location.reload();
    });
    const feedback = $('#btn-feedback');
    if (feedback) feedback.addEventListener('click', () => {
      const url = 'https://github.com/yzd34822-dot/cuoti-suyuan/issues';
      if (window.CuotiNative && typeof window.CuotiNative.openUrl === 'function') window.CuotiNative.openUrl(url);
      else window.open(url, '_blank', 'noopener');
    });
    const upBtn = $('#btnForceUpdate');
    if (upBtn) {
      let clickCount = 0, clickTimer = null;
      upBtn.addEventListener('click', () => {
        clickCount++;
        clearTimeout(clickTimer);
        if (clickCount >= 8) {
          clickCount = 0;
          aiPanelOpen = true;
          try { localStorage.setItem('cuoti.showAi', '1'); } catch (e) {}
          renderMe();
          const area = document.querySelector('#ds-key');
          if (area) { area.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => { try { area.focus(); } catch (e) {} }, 350); }
          toast('已打开 AI 模型设置');
          return;
        }
        clickTimer = setTimeout(() => {
          const n = clickCount;
          clickCount = 0;
          if (n >= 8) return;
          if (IS_LOCAL_APP && updateNativeAvailable()) checkUpdates(true);
          else forceUpdate();
        }, 420);
      });
    }
    const aiBtn = $('#btn-ai-settings');
    if (aiBtn) aiBtn.addEventListener('click', () => {
      aiPanelOpen = true;
      try { localStorage.setItem('cuoti.showAi', '1'); } catch (e) {}
      renderMe();
      const area = document.querySelector('#ds-key');
      if (area) { area.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => { try { area.focus(); } catch (e) {} }, 350); }
      toast('已打开 AI 模型设置');
    });
    const installBtn = $('#btn-install');
    if (installBtn) installBtn.addEventListener('click', async () => {
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        try { await deferredInstallPrompt.userChoice; } catch (e) {}
        deferredInstallPrompt = null;
      } else {
        toast('浏览器菜单 → 添加到主屏幕 / 安装应用');
      }
    });
  }

  function handleAppBack() {
    if (updateDialog) {
      if (updateDialog.opts && updateDialog.opts.required) return true;
      const sec = updateDialog.mask.querySelector('#updateSecondary');
      const close = updateDialog.mask.querySelector('#updateClose');
      if (sec) sec.click(); else if (close) close.click(); else closeUpdateDialog();
      return true;
    }
    const legal = document.querySelector('.legal-mask');
    if (legal) {
      const c = legal.querySelector('[data-close-legal]');
      if (c) c.click(); else legal.remove();
      return true;
    }
    if (document.getElementById('consent-mask')) return false;
    if (sheetOpen) { hideSheet(); return true; }
    if (view === 'teach' && teachCall) { teachEndCall(); return true; }
    if (view === 'lecture') { lectureBack(); return true; }
    if (view === 'quiz') { session = null; nav('home', { restore: true }); return true; }
    if (view === 'photo') { resetPhoto(); nav('home', { restore: true }); return true; }
    if (view === 'concept') { nav('map', { restore: true }); return true; }
    if (view === 'map' || view === 'me' || view === 'teach') { nav('home', { restore: true }); return true; }
    return false;
  }
  window.handleAppBack = handleAppBack;

  /* ---------- 启动 ---------- */
  document.querySelectorAll('[data-nav]').forEach(b => b.addEventListener('click', () => nav(b.dataset.nav)));
  $('#btn-home').addEventListener('click', () => nav('home'));
  window.addEventListener('hashchange', () => {});
  window.addEventListener('resize', () => { if (view === 'lecture') setTimeout(() => { fitClassroomRoot(); fitClassroomSlide(); }, 60); });
  window.addEventListener('orientationchange', () => { if (view === 'lecture') setTimeout(() => { fitClassroomRoot(); fitClassroomSlide(); }, 250); });
  document.addEventListener('click', e => {
    const t = e.target && e.target.closest ? e.target.closest('[data-legal]') : null;
    if (t) { e.preventDefault(); openLegalDoc(t.getAttribute('data-legal')); }
  });
  initUpdateBridge();
  if (hasConsent()) { nav('home'); reportUsage('open'); startUpdater(); } else showConsent();

  // 清掉 Netlify 免费版注入的徽标 iframe（会挡住底部导航）
  function killHud() {
    document.querySelectorAll('#nl-badge-frame, #nl-hud-frame').forEach(el => el.remove());
  }
  new MutationObserver(killHud).observe(document.documentElement, { childList: true, subtree: true });
  killHud();

  // Service worker
  if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !IS_LOCAL_APP) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
