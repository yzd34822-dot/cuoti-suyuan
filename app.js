/* 错题溯源 · 单页应用 */
(function () {
  'use strict';
  const D = window.CUOTI || { concepts: [], questions: [], grades: [] };
  const byId = {}; D.concepts.forEach(c => byId[c.id] = c);
  const qById = {}; D.questions.forEach(q => qById[q.id] = q);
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

  const AI_API = 'https://cantogo-hk.netlify.app/api/translate';
const VISION_API = 'https://cantogo-hk.netlify.app/api/vision';
const DIAG_SYS = '你是「错题溯源」的数学诊断老师。学生做错了一道题，并（可选地）说了他的思路。你要判断他真正卡住的是哪一个前置概念，而不是笼统地说粗心或"这题不会"。规则：1. 只依据学生真的说过的内容判断；不要编造他没说过的话。如果他没说思路，就根据题目所依赖的概念与权重，选最可能的主考点/前置概念。2. conceptId 必须来自给出的 candidates 列表。优先选具体的前置概念，不要选笼统的"计算"。3. 不要直接给出这道题的最终答案；给一个能让他自己迈下一步的提示（hint）和一个追问（followup）。4. breakpoint 用一句话复述他思路里断掉或出错的地方（如果他没说思路，写"没有说思路，按题目依赖推断"）。5. 输出严格 JSON，字段：verdict、conceptId、conceptName、confidence、breakpoint、why、hint、reviewRef、followup。';
async function llmChat(system, user, model, maxTokens) {
  const r = await fetch(AI_API, { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: model || 'glm-4-plus', messages: [{ role: 'system', content: system }, { role: 'user', content: user }], temperature: 0.2, max_tokens: maxTokens || 1600 }),
    // 超时交给外层
  });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const d = await r.json();
  const msg = d && d.choices && d.choices[0] && d.choices[0].message;
  const c = msg ? (msg.content || msg.reasoning_content || '') : '';
  const m = c.match(/\{[\s\S]*\}/); if (!m) throw new Error('no json');
  return JSON.parse(m[0]);
}
const $ = (sel, root) => (root || document).querySelector(sel);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const main = $('#main');
  let view = 'home';
  let session = null;
  let sheetOpen = false;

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
  function nav(v) {
    view = v; sheetOpen = false; $('#sheet').classList.add('hidden');
    mapActive = false; if (mapRaf) { cancelAnimationFrame(mapRaf); mapRaf = 0; }
    document.querySelectorAll('#tabbar button').forEach(b => {
      b.classList.toggle('on', b.dataset.nav === v || (v === 'quiz' && b.dataset.nav === 'home') || (v === 'concept' && b.dataset.nav === 'map'));
    });
    if (v === 'home') renderHome();
    else if (v === 'map') renderMap();
    else if (v === 'me') renderMe();
    else if (v === 'concept') renderConcept();
    else if (v === 'quiz') renderQuiz();
    window.scrollTo({ top: 0 });
  }

  /* ---------- 首页 ---------- */
  function gradeStats(g) {
    const qs = D.questions.filter(q => q.grade === g);
    const done = new Set(store.records.filter(r => qById[r.qid] && qById[r.qid].grade === g).map(r => r.qid)).size;
    return { total: qs.length, done };
  }
  function renderHome() {
    const stuckCount = Object.values(store.mastery).filter(m => m.bad > 0).length;
    const answered = new Set(store.records.map(r => r.qid)).size;
    let html = `
      <section class="hero card fade">
        <div class="stamp">溯源</div>
        <h1>做错的题，<br>卡住你的往往<em>不是这道题</em>。</h1>
        <p>先做题，再把你脑子里的想法说出来——AI 帮你找到真正没懂的那个前置概念，告诉你该回去看哪一节。</p>
      </section>
      <div class="section-title"><h2>选一个年级开始</h2><span>人教版 · 七上到九下</span></div>
      <div class="grade-grid">`;
    GRADE_NAMES.forEach(g => {
      const st = gradeStats(g);
      const pct = st.total ? Math.round(st.done / st.total * 100) : 0;
      const chapters = [...new Set(D.questions.filter(q => q.grade === g).map(qChapter))];
      html += `
        <button class="grade-card card" data-grade="${g}">
          <span class="arrow">→</span>
          <div class="g-name">${g}</div>
          <div class="g-sub">${chapters.length} 章 · ${st.total} 题</div>
          <div class="g-prog"><i style="width:${Math.min(100, pct)}%"></i></div>
          <div class="g-meta">已练 ${st.done}/${st.total}</div>
        </button>`;
    });
    html += `</div>
      <div class="howto card">
        <div class="spread"><b class="serif">怎么用</b><span class="small muted">约 3 分钟一轮</span></div>
        <ol>
          <li><b>做题</b>：每题四选一，不会就点「这题我不会」。</li>
          <li><b>说思路</b>：把你怎么想的说出来或写下来，说不下去也没关系。</li>
          <li><b>看溯源</b>：AI 找到卡住你的前置概念和该回看的章节，再练一题验证。</li>
        </ol>
        <div class="row small muted" style="margin-top:8px">已做 ${answered} 题 · 卡点概念 ${stuckCount} 个</div>
      </div>`;
    main.innerHTML = html;
    main.querySelectorAll('[data-grade]').forEach(b => b.addEventListener('click', () => openChapterPicker(b.dataset.grade)));
  }

  function openChapterPicker(grade) {
    const qs = D.questions.filter(q => q.grade === grade);
    const chapters = [...new Set(qs.map(qChapter))];
    let html = `<div class="close-row"><button class="x" data-close>✕</button></div>
      <h3>${grade} · 开始诊断</h3>
      <div class="sub">随机抽 8 题；也可以只练某一章。</div>
      <button class="btn primary block" data-pick-chapter="" style="margin-bottom:10px">全部章节 · 综合诊断（${qs.length} 题）</button>`;
    chapters.forEach(ch => {
      const n = qs.filter(q => qChapter(q) === ch).length;
      html += `<button class="btn ghost block" data-pick-chapter="${esc(ch)}" style="margin-bottom:8px;justify-content:space-between"><span>${esc(ch)}</span><span class="small muted">${n} 题</span></button>`;
    });
    showSheet(html);
    $('#sheet').querySelectorAll('[data-pick-chapter]').forEach(b => b.addEventListener('click', () => {
      hideSheet();
      startSession(grade, b.dataset.pickChapter || null);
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

  function startSession(grade, chapter) {
    let pool = D.questions.filter(q => q.grade === grade && (!chapter || qChapter(q) === chapter));
    if (!pool.length) { toast('这一章还没有题'); return; }
    const seen = new Set(store.records.map(r => r.qid));
    const fresh = pool.filter(q => !seen.has(q.id));
    let list = shuffle(fresh).slice(0, 8);
    if (list.length < 8) list = list.concat(shuffle(pool.filter(q => seen.has(q.id))).slice(0, 8 - list.length));
    session = { grade, chapter, list, idx: 0, state: 'answering', selected: null, wrong: false, diag: null, analyzed: false, reasoning: '', correct: 0 };
    view = 'quiz'; nav('quiz');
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
    const answered = session.state !== 'answering';
    let html = `
      <div class="quiz-head">
        <button class="small muted" id="quiz-exit">‹ 退出</button>
        <div class="quiz-prog"><i style="width:${pct}%"></i></div>
        <span class="small muted">${session.idx + 1}/${session.list.length}</span>
      </div>
      <div class="q-card card fade">
        <div class="q-meta">
          <span class="pill">${esc(q.grade)}</span>
          ${c ? `<span class="pill teal">${esc(c.chapter || '')}</span>` : ''}
          <span class="pill">难度 ${'●'.repeat(q.difficulty || 1)}${'○'.repeat(Math.max(0, 3 - (q.difficulty || 1)))}</span>
        </div>
        <div class="q-stem">${esc(q.stem)}</div>
        <div class="q-opts">`;
    q.options.forEach((o, i) => {
      const k = opts[i]; let cls = 'opt';
      if (!answered) {
        if (k === session.selected) cls += ' sel';
      } else {
        if (k === q.answer) cls += ' right';
        else if (k === session.selected) cls += ' wrong';
      }
      html += `<button class="${cls}" data-opt="${k}" ${answered ? 'disabled' : ''}>
        <span class="k">${k}</span><span>${esc(o)}</span></button>`;
    });
    html += `</div>`;
    if (session.state === 'answering') {
      html += `<div class="q-actions">
        <button class="btn primary" id="btn-submit" ${session.selected ? '' : 'disabled'}>${session.selected ? '提交答案' : '先选一个答案'}</button>
        <button class="btn ghost" id="btn-dunno">这题我不会</button>
      </div>`;
    } else if (session.state === 'revealed') {
      html += `<div class="q-feedback ok"><b>✅ 答对了！</b><span class="ex">${esc(q.explain || '')}</span></div>
        <div class="q-actions"><button class="btn primary block" id="btn-next">${isLast ? '看本次结果' : '下一题'}</button></div>`;
    } else if (session.state === 'wrong') {
      const head = session.selected ? `✗ 答错了 · 正确答案是 ${esc(q.answer)}` : `没关系 · 正确答案是 ${esc(q.answer)}`;
      html += `<div class="q-feedback bad"><b>${head}</b><span class="ex">${esc(q.explain || '')}</span></div>
        <div class="think">
          <h3>你是怎么想的？</h3>
          <p>把你刚才的思路说出来或写下来（说不下去也没关系，这正是线索）。AI 会帮你找到真正卡住的那个前置概念。</p>
          <textarea id="reasoning" placeholder="比如：我先移项，然后想用十字相乘，但是凑不出来……">${esc(session.reasoning)}</textarea>
          <div class="tools">
            <button class="mic-btn" id="btn-mic">🎤 说思路</button>
          </div>
          <div class="submit-row">
            <button class="btn ghost" id="btn-next">直接下一题</button>
            <button class="btn primary" id="btn-analyze">分析我的思路</button>
          </div>
        </div>`;
    } else if (session.state === 'loading') {
      const head = session.selected ? `✗ 答错了 · 正确答案是 ${esc(q.answer)}` : `没关系 · 正确答案是 ${esc(q.answer)}`;
      html += `<div class="q-feedback bad"><b>${head}</b><span class="ex">${esc(q.explain || '')}</span></div>
        <div class="loading"><span class="dotsp"><i></i><i></i><i></i></span> AI 正在读你的思路，顺着概念图往上找卡点…</div>`;
    } else if (session.state === 'diagnosed') {
      html += renderDiag(q, session.diag);
      html += `<div class="q-actions" style="margin-top:14px">
        <button class="btn ghost" id="btn-next-concept">再来一题（同概念）</button>
        <button class="btn primary" id="btn-next">${isLast ? '看本次结果' : '下一题'}</button>
      </div>`;
    }
    html += `</div>`;
    main.innerHTML = html;

    const exit = $('#quiz-exit'); if (exit) exit.addEventListener('click', () => { session = null; nav('home'); });
    main.querySelectorAll('[data-opt]').forEach(b => b.addEventListener('click', () => {
      if (session.state !== 'answering') return;
      session.selected = b.dataset.opt; renderQuiz();
    }));
    const sub = $('#btn-submit'); if (sub) sub.addEventListener('click', submitAnswer);
    const dunno = $('#btn-dunno'); if (dunno) dunno.addEventListener('click', () => { session.selected = null; session.wrong = true; submitAnswer(); });
    const next = $('#btn-next'); if (next) next.addEventListener('click', goNext);
    const nextC = $('#btn-next-concept'); if (nextC) nextC.addEventListener('click', nextSameConcept);
    const analyzeBtn = $('#btn-analyze'); if (analyzeBtn) analyzeBtn.addEventListener('click', () => {
      session.reasoning = ($('#reasoning').value || '').trim();
      if (!session.reasoning) { toast('先写一句你的想法，或直接下一题'); return; }
      doAnalyze();
    });
    bindMic();
  }

  function goNext() {
    session.idx++; session.state = 'answering'; session.selected = null; session.wrong = false;
    session.diag = null; session.reasoning = ''; session.recIdx = null;
    window.scrollTo({ top: 0 }); renderQuiz();
  }

  function submitAnswer() {
    const q = curQ(); const ok = session.selected === q.answer;
    session.wrong = !ok;
    session.recIdx = store.records.length;
    store.records.push({ qid: q.id, correct: ok, ts: Date.now() });
    const cid = primaryConcept(q);
    if (ok) {
      const m = store.mastery[cid] || (store.mastery[cid] = { ok: 0, bad: 0 });
      m.ok++; session.correct++;
    }
    saveStore(store);
    session.state = ok ? 'revealed' : 'wrong';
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
      const optsText = (q.options || []).map((o, i) => 'ABCD'[i] + '. ' + o).join('  /  ');
      const userMsg = `题目：${q.stem}\n选项：${optsText}\n正确答案：${q.answer}\n解析：${q.explain || ''}\n学生选的：${session.selected || '（没选 / 不会）'}\n学生说他的思路：「${(session.reasoning || '').trim() || '（没有说思路）'}」\n\n候选概念（id | 名称 | 教材位置 | 权重 | 说明）：\n${ctext}\n\n请判断真正的卡点并输出 JSON。`;
      let d;
      try { d = await llmChat(DIAG_SYS, userMsg, 'glm-4-plus', 1500); }
      catch (e1) { d = await llmChat(DIAG_SYS, userMsg, 'glm-4-flash', 1500); }
      if (!d || !d.conceptId || !byId[d.conceptId]) throw new Error('bad diag');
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
      <div class="small muted" style="margin-top:10px">本题正确答案：<b>${esc(q.answer)}</b> · ${esc(q.explain || '')}</div>
      ${d.fallback ? `<div class="ai-note">AI 分诊离线，已按概念权重给出估计</div>` : ''}
    </div>`;
    return html;
  }

  function nextSameConcept() {
    const q = curQ(); const cid = primaryConcept(q);
    const used = new Set(session.list.map(x => x.id));
    let pool = D.questions.filter(x => x.id !== q.id && !used.has(x.id) && primaryConcept(x) === cid);
    if (!pool.length) pool = D.questions.filter(x => x.id !== q.id && !used.has(x.id) && Object.keys(x.concepts || {}).includes(cid));
    if (!pool.length) { toast('这个概念的题练完了'); return; }
    const nq = shuffle(pool)[0];
    session.list.splice(session.idx + 1, 0, nq);
    session.idx++; session.state = 'answering'; session.selected = null; session.wrong = false; session.diag = null; session.reasoning = ''; session.recIdx = null;
    window.scrollTo({ top: 0 }); renderQuiz();
  }

  function renderSessionDone() {
    const s = session; const total = s.list.length; const wrongList = s.list.filter(q => store.records.slice(-total).some(r => r.qid === q.id && !r.correct));
    main.innerHTML = `<div class="card fade" style="padding:22px 18px;margin-top:14px">
      <div class="pill teal">本轮完成</div>
      <h2 class="serif" style="margin:10px 0 4px">做了 ${total} 题，答对 ${s.correct} 题</h2>
      <p class="muted small" style="margin:0 0 14px">错题已经记进「我的」；旁边的「知识点」里能看哪里还亮红灯。</p>
      <div class="row"><button class="btn primary" id="btn-again">再来一轮</button><button class="btn ghost" id="btn-go-map">看知识点</button></div>
    </div>`;
    $('#btn-again').addEventListener('click', () => startSession(s.grade, s.chapter));
    $('#btn-go-map').addEventListener('click', () => { session = null; nav('map'); });
  }

  /* ---------- 语音 ---------- */
  function bindMic() {
    const btn = $('#btn-mic'); if (!btn) return;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { btn.style.opacity = .5; btn.textContent = '🎤 浏览器不支持语音，请打字'; btn.addEventListener('click', () => toast('当前浏览器不支持语音输入，直接打字吧')); return; }
    let rec = null, on = false;
    btn.addEventListener('click', () => {
      const ta = $('#reasoning'); if (!ta) return;
      if (on && rec) { rec.stop(); return; }
      try {
        rec = new SR(); rec.lang = 'zh-CN'; rec.continuous = true; rec.interimResults = true;
        let finalText = ta.value;
        rec.onstart = () => { on = true; btn.classList.add('rec'); btn.textContent = '● 正在听…点我停'; };
        rec.onresult = e => {
          let interim = '';
          for (let i = e.resultIndex; i < e.results.length; i++) {
            if (e.results[i].isFinal) finalText += e.results[i][0].transcript;
            else interim += e.results[i][0].transcript;
          }
          ta.value = finalText + interim;
        };
        rec.onend = () => { on = false; btn.classList.remove('rec'); btn.textContent = '🎤 说思路'; };
        rec.onerror = () => { toast('语音识别失败，打字也行'); };
        rec.start();
      } catch (e) { toast('语音输入启动失败，打字也行'); }
    });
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
          <span class="c-ref">${esc(c.ref || '')}</span>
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
          <span class="c-ref">${esc(c.ref || '')}</span>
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
      </div>`;
    main.innerHTML = html;
    window.scrollTo({ top: 0 });
    const host = $('#lab-host');
    if (window.CUOTI_LABS) window.CUOTI_LABS.mount(c, host);
    $('#cp-back').addEventListener('click', () => nav('map'));
    $('#cp-map').addEventListener('click', () => nav('map'));
    main.querySelectorAll('[data-jump]').forEach(b => b.addEventListener('click', () => { currentConcept = b.dataset.jump; renderConcept(); }));
    $('#cp-practice').addEventListener('click', () => {
      const pool = D.questions.filter(q => primaryConcept(q) === c.id || Object.keys(q.concepts || {}).includes(c.id));
      if (!pool.length) { toast('这个概念的题还在补'); return; }
      session = { grade: c.grade, chapter: null, list: shuffle(pool).slice(0, 8), idx: 0, state: 'answering', selected: null, wrong: false, diag: null, reasoning: '', correct: 0 };
      view = 'quiz'; nav('quiz');
    });
  }

  /* ---------- 我的 ---------- */
  function renderMe() {
    const recs = store.records.slice().reverse();
    const total = recs.length; const right = recs.filter(r => r.correct).length;
    const stuck = Object.entries(store.mastery).filter(([, m]) => m.bad > 0).sort((a, b) => b[1].bad - a[1].bad).slice(0, 8);
    let html = `<div class="section-title"><h2>我的</h2><span>记录只存在这台设备</span></div>
      <div class="stat-grid">
        <div class="stat card"><b>${total}</b><span>做过题次</span></div>
        <div class="stat card"><b>${total ? Math.round(right / total * 100) + '%' : '—'}</b><span>正确率</span></div>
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
    html += `<div class="section-title"><h2>最近记录</h2><span>${recs.length ? '最新在前' : ''}</span></div><div class="card">`;
    if (!recs.length) html += `<div class="empty">还没做过题。回「诊断」选个年级开始吧。</div>`;
    else recs.slice(0, 30).forEach(r => {
      const q = qById[r.qid]; if (!q) return;
      const diagC = r.diag && byId[r.diag];
      html += `<div class="hist-item">
        <span class="h-mark ${r.correct ? 'ok' : 'bad'}">${r.correct ? '✓' : '✗'}</span>
        <div class="h-body"><div class="h-stem">${esc(q.stem)}</div>
        <div class="h-sub">${esc(q.grade)}${diagC ? ' · 卡在：' + esc(diagC.name) : ''}${r.reasoning ? ' · 说过思路' : ''}</div></div>
      </div>`;
    });
    html += `</div>
      <div style="margin:16px 0 8px"><button class="btn ghost block" id="btn-clear">清空我的记录</button></div>`;
    main.innerHTML = html;
    main.querySelectorAll('[data-cid]').forEach(b => b.addEventListener('click', () => showConcept(b.dataset.cid)));
    $('#btn-clear').addEventListener('click', () => {
      if (!confirm('清空所有做题记录和卡点？')) return;
      store = { records: [], mastery: {} }; saveStore(store); renderMe(); toast('已清空');
    });
  }

  /* ---------- 启动 ---------- */
  document.querySelectorAll('[data-nav]').forEach(b => b.addEventListener('click', () => nav(b.dataset.nav)));
  $('#btn-home').addEventListener('click', () => nav('home'));
  window.addEventListener('hashchange', () => {});
  nav('home');

  // 清掉 Netlify 免费版注入的徽标 iframe（会挡住底部导航）
  function killHud() {
    document.querySelectorAll('#nl-badge-frame, #nl-hud-frame').forEach(el => el.remove());
  }
  new MutationObserver(killHud).observe(document.documentElement, { childList: true, subtree: true });
  killHud();

  // Service worker
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
