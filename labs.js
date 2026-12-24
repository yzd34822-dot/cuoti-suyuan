/* 错题溯源 · 概念互动实验室（2D / 3D 亲手操作模型） */
(function () {
  'use strict';
  const L = window.CUOTI_LABS = {};

  /* ---------- 概念 → 模型类型 ---------- */
  function info(c) {
    const n = c.name || '';
    const id = c.id;
    if (/勾股/.test(n)) return { kind: 'pyth', badge: '2D', hint: '拖动 a、b，看三个正方形面积怎么变' };
    if (/圆柱|圆锥|视图|投影|几何图形分类|点、线、面/.test(n)) return { kind: 'solid', badge: '3D', hint: '拖动旋转，拉动尺寸看体积/表面积的变化' };
    if (/全等/.test(n)) return { kind: 'congruence', badge: '2D', hint: '改变边长和夹角，找出能保证全等的条件' };
    if (/相似多边形/.test(n)) return { kind: 'transform', mode: 'scale', badge: '2D', hint: '拖动缩放比 k，看边长比与面积比' };
    if (/相似三角形/.test(n)) return { kind: 'similar', badge: '2D', hint: '拖动缩放比 k，看对应边与角的变化' };
    if (/三角形/.test(n)) return { kind: 'triangle', badge: '2D', hint: '拉动三个角，看内角和永远是多少' };
    if (/圆周角|圆心角|弦和弧|圆的切线|圆的定义|圆的半径|圆的面积|圆的周长/.test(n)) return { kind: 'circle', badge: '2D', hint: '拖动圆上的点，或拉动半径/圆心角，看数值怎么变' };
    if (/一元二次方程|判别式/.test(n)) return { kind: 'quadratic', badge: '2D', hint: '拖动 a、b、c，看判别式和根怎么变' };
    if (/一次函数/.test(n)) return { kind: 'function', mode: 'linear', badge: '2D', hint: '拖动 k、b，看直线的倾斜与位置' };
    if (/二次函数/.test(n)) return { kind: 'function', mode: 'quadratic', badge: '2D', hint: '拖动 a、b、c，看开口、对称轴和顶点' };
    if (/反比例函数/.test(n)) return { kind: 'function', mode: 'inverse', badge: '2D', hint: '拖动 k，看双曲线落在哪两个象限' };
    if (/二元一次方程/.test(n)) return { kind: 'function', mode: 'system', badge: '2D', hint: '两条直线的交点就是方程组的解' };
    if (/坐标|点的坐标|坐标变换/.test(n)) return { kind: 'coordinate', badge: '2D', hint: '点击或拖动平面上的点，看对称点坐标' };
    if (/锐角三角函数|正弦|余弦|正切|三角函数值|三角函数图像|三角函数应用/.test(n)) return { kind: 'trig', mode: /图像/.test(n) ? 'graph' : 'triangle', badge: '2D', hint: '拖动角度，看 sin、cos、tan 的值' };
    if (/概率/.test(n)) return { kind: 'probability', badge: '2D', hint: '点「投 100 次」，看频率怎么接近概率' };
    if (/数据|统计/.test(n)) return { kind: 'stats', badge: '2D', hint: '拖动五个数，看平均数、中位数、众数' };
    if (/平行线|同位角|内错角|同旁内角|垂直/.test(n)) return { kind: 'parallel', badge: '2D', hint: '拖动截线角度，看哪些角相等、哪些互补' };
    if (/平行四边形/.test(n)) return { kind: 'parallelogram', badge: '2D', hint: '拖动底、高和倾斜，看对边、对角线与面积' };
    if (/轴对称|旋转/.test(n)) return { kind: 'transform', mode: /轴对称/.test(n) ? 'reflect' : 'rotate', badge: '2D', hint: '拖动角度或滑块，看图形怎么变换' };
    if (/不等式/.test(n)) return { kind: 'numberline', mode: 'ineq', badge: '2D', hint: '拖动边界与方向，看解集在数轴上的样子' };
    if (/有理数|绝对值|相反数|实数/.test(n)) return { kind: 'numberline', mode: 'basic', badge: '2D', hint: '拖动数字，看相反数、绝对值怎么变' };
    if (/一元一次方程|等式性质|去分母/.test(n)) return { kind: 'equation', badge: '2D', hint: '点按钮给两边同时做运算，像天平一样' };
    if (/平方差|完全平方|多项式乘以多项式|单项式乘以|乘法分配律|十字相乘/.test(n)) return { kind: 'algebra', badge: '2D', hint: '拖动 a、b，看面积模型与公式' };
    if (/分式方程的应用/.test(n)) return { kind: 'algebra', mode: 'frac_app', badge: '2D', hint: '拖动乙车速度，看时间差什么时候等于 20 分钟' };
    if (/分式方程/.test(n)) return { kind: 'algebra', mode: 'frac_eq', badge: '2D', hint: '拖动 a，看解什么时候变成增根' };
    if (/分式的加减法/.test(n)) return { kind: 'algebra', mode: 'frac_add', badge: '2D', hint: '拖动分子，看异分母怎样通分相加' };
    if (/分式的乘除法/.test(n)) return { kind: 'algebra', mode: 'frac_muldiv', badge: '2D', hint: '拖动分子分母，看相乘、约分和取倒数' };
    if (/分式/.test(n)) return { kind: 'algebra', mode: 'fraction', badge: '2D', hint: '拖动 k，看分子分母同乘同一个整式（k ≠ 0）' };
    if (/合并同类项/.test(n)) return { kind: 'algebra', mode: 'like', badge: '2D', hint: '拖动系数，看同类项怎么合并' };
    if (/二次根式/.test(n)) return { kind: 'radical', badge: '2D', hint: '拖动数字，看根号化简' };
    return { kind: 'steps', badge: '2D', hint: '按「下一步」看推理过程' };
  }

  /* ---------- 工具 ---------- */
  function panel(host, height) {
    if (host && host.closest && host.closest('.classroom')) height = Math.min(height, 135);
    host.innerHTML = '';
    const stage = document.createElement('div'); stage.className = 'lab-stage';
    const cv = document.createElement('canvas'); cv.className = 'lab-canvas'; cv.style.height = height + 'px';
    stage.appendChild(cv);
    const controls = document.createElement('div'); controls.className = 'lab-controls';
    const readout = document.createElement('div'); readout.className = 'lab-readout';
    host.appendChild(stage); host.appendChild(controls); host.appendChild(readout);
    const ctx = cv.getContext('2d');
    function fit() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = cv.clientWidth || 320, H = height;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { W, H };
    }
    return { cv, ctx, controls, readout, fit, height };
  }

  function slider(parent, label, min, max, step, value, oninput) {
    const row = document.createElement('label'); row.className = 'sl-row';
    row.innerHTML = `<span class="sl-label">${label}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${value}"><b>${value}</b>`;
    const inp = row.querySelector('input'), b = row.querySelector('b');
    inp.addEventListener('input', () => { b.textContent = inp.value; oninput(parseFloat(inp.value)); });
    parent.appendChild(row);
    return { input: inp, set(v) { inp.value = v; b.textContent = v; } };
  }

  function segmented(parent, items, current, onpick) {
    const seg = document.createElement('div'); seg.className = 'lab-seg';
    items.forEach(it => {
      const b = document.createElement('button'); b.textContent = it.label; b.className = it.value === current ? 'on' : '';
      b.onclick = () => { seg.querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on'); onpick(it.value); };
      seg.appendChild(b);
    });
    parent.appendChild(seg);
    return seg;
  }

  function fmt(n, d) { d = d == null ? 2 : d; return (Math.round(n * Math.pow(10, d)) / Math.pow(10, d)).toString(); }
  function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  const STYLE = { ink: '#1e2330', muted: '#7a7263', line: '#d9cfbc', bg: '#fffdf8', accent: '#c4452e', teal: '#0f6e64', gold: '#f2c14e' };

  function axes(ctx, W, H, xmin, xmax, ymin, ymax, map) {
    ctx.strokeStyle = '#e6dcc9'; ctx.lineWidth = 1;
    const sx = Math.max(1, Math.round((xmax - xmin) / 10)), sy = Math.max(1, Math.round((ymax - ymin) / 10));
    for (let i = Math.ceil(xmin / sx) * sx; i <= xmax; i += sx) { const p = map(i, 0); ctx.beginPath(); ctx.moveTo(p.x, 0); ctx.lineTo(p.x, H); ctx.stroke(); }
    for (let j = Math.ceil(ymin / sy) * sy; j <= ymax; j += sy) { const p = map(0, j); ctx.beginPath(); ctx.moveTo(0, p.y); ctx.lineTo(W, p.y); ctx.stroke(); }
    ctx.strokeStyle = '#8f8470'; ctx.lineWidth = 1.4;
    const o = map(0, 0);
    ctx.beginPath(); ctx.moveTo(0, o.y); ctx.lineTo(W, o.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(o.x, H); ctx.lineTo(o.x, 0); ctx.stroke();
  }

  /* ---------- 3D 几何体（旧版 2D 线框，作为 WebGL 失败时的兜底） ---------- */
  function solidFallback(c, host) {
    const p = panel(host, 300);
    let shape = 'cuboid';
    let w = 4, d = 2.5, h = 3, r = 2, hh = 4;
    let rx = 0.36, ry = 0.62, auto = true, raf = 0, drag = null;
    let viewMode = 'free';

    const shapeBar = document.createElement('div'); shapeBar.className = 'lab-seg';
    [['cuboid', '长方体'], ['cube', '正方体'], ['cylinder', '圆柱'], ['cone', '圆锥'], ['sphere', '球']].forEach(([v, lab]) => {
      const b = document.createElement('button'); b.textContent = lab; b.dataset.s = v;
      b.onclick = () => { shape = v; shapeBar.querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on'); buildControls(); draw(); };
      if (v === 'cuboid') b.classList.add('on');
      shapeBar.appendChild(b);
    });
    p.controls.appendChild(shapeBar);

    const dimBox = document.createElement('div'); p.controls.appendChild(dimBox);
    const viewBar = document.createElement('div'); viewBar.className = 'lab-seg'; p.controls.appendChild(viewBar);
    [['free', '斜着看'], ['front', '正面'], ['top', '上面'], ['side', '侧面']].forEach(([v, lab]) => {
      const b = document.createElement('button'); b.textContent = lab;
      b.onclick = () => {
        viewMode = v; auto = false;
        viewBar.querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on');
        if (v === 'free') { rx = 0.36; ry = 0.62; auto = true; }
        if (v === 'front') { rx = 0; ry = 0; }
        if (v === 'top') { rx = Math.PI / 2 - 0.001; ry = 0; }
        if (v === 'side') { rx = 0; ry = Math.PI / 2; }
        draw();
      };
      viewBar.appendChild(b);
    });

    function buildControls() {
      dimBox.innerHTML = '';
      if (shape === 'cuboid' || shape === 'cube') {
        if (shape === 'cube') {
          slider(dimBox, '棱长 a', 1, 8, 0.5, w, v => { w = v; if (shape === 'cube') { d = v; h = v; } draw(); });
        } else {
          slider(dimBox, '长 a', 1, 8, 0.5, w, v => { w = v; draw(); });
          slider(dimBox, '宽 b', 1, 8, 0.5, d, v => { d = v; draw(); });
          slider(dimBox, '高 h', 1, 8, 0.5, h, v => { h = v; draw(); });
        }
      } else if (shape === 'cylinder' || shape === 'cone') {
        slider(dimBox, '底面半径 r', 0.5, 5, 0.25, r, v => { r = v; draw(); });
        slider(dimBox, '高 h', 1, 8, 0.5, hh, v => { hh = v; draw(); });
      } else {
        slider(dimBox, '半径 r', 0.5, 5, 0.25, r, v => { r = v; draw(); });
      }
    }

    function P(x, y, z, W, H) {
      const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx);
      const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
      const y2 = y * cx - z1 * sx, z2 = y * sx + z1 * cx;
      const s = Math.min(W, H) * 0.78;
      const persp = 6.5 / (6.5 - z2 * 0.55);
      return { x: W / 2 + x1 * s * persp, y: H / 2 - y2 * s * persp, z: z2 };
    }
    function poly(ctx, pts, close, stroke, fill, lw) {
      ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); if (close) ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1.5; ctx.stroke(); }
    }

    function draw() {
      const { W, H } = p.fit(); const ctx = p.ctx;
      ctx.clearRect(0, 0, W, H);
      let V = 0, S = 0, txt = '';
      if (shape === 'cuboid' || shape === 'cube') {
        const a = w, b = shape === 'cube' ? w : d, cH = shape === 'cube' ? w : h;
        const nm = 8;
        const hx = a / nm / 2, hz = b / nm / 2, hy = cH / nm / 2;
        const vs = [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz], [-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]];
        const faces = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [3, 2, 6, 7], [0, 3, 7, 4], [1, 2, 6, 5]];
        const pv = vs.map(v => P(v[0], v[1], v[2], W, H));
        const fs = faces.map(f => ({ pts: f.map(i => pv[i]), z: f.reduce((s, i) => s + pv[i].z, 0) / 4 })).sort((u, v) => u.z - v.z);
        fs.forEach(f => poly(ctx, f.pts, true, 'rgba(30,35,48,.55)', 'rgba(15,110,100,.08)', 1.1));
        // 顶点
        pv.forEach(q => { ctx.beginPath(); ctx.arc(q.x, q.y, 2.4, 0, Math.PI * 2); ctx.fillStyle = STYLE.ink; ctx.fill(); });
        V = a * b * cH; S = 2 * (a * b + a * cH + b * cH);
        txt = `长 ${a} · 宽 ${b} · 高 ${cH} → 体积 V = ${fmt(a * b * cH)}，表面积 S = ${fmt(S)}；顶点 8 个，棱 12 条，面 6 个`;
      } else if (shape === 'cylinder' || shape === 'cone') {
        const R = r / Math.max(r * 2, hh), Hh = hh / Math.max(r * 2, hh);
        const N = 26; const top = [], bot = [];
        for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; const x = Math.cos(a) * R, z = Math.sin(a) * R; top.push(P(x, Hh / 2, z, W, H)); bot.push(P(x, -Hh / 2, z, W, H)); }
        if (shape === 'cylinder') {
          poly(ctx, bot, true, null, 'rgba(15,110,100,.10)');
          for (let i = 0; i < N; i += 4) poly(ctx, [top[i], bot[i]], false, 'rgba(30,35,48,.30)', null, 1);
          poly(ctx, bot, true, 'rgba(30,35,48,.75)', null, 1.6);
          poly(ctx, top, true, 'rgba(30,35,48,.75)', 'rgba(15,110,100,.10)', 1.6);
          V = Math.PI * r * r * hh; S = 2 * Math.PI * r * (r + hh);
          txt = `半径 r = ${r}，高 h = ${hh} → 体积 V = πr²h = ${fmt(Math.PI * r * r * hh)}，表面积 S = 2πr(r+h) = ${fmt(S)}`;
        } else {
          const apex = P(0, Hh / 2, 0, W, H);
          poly(ctx, bot, true, null, 'rgba(196,69,46,.10)');
          for (let i = 0; i < N; i += 4) poly(ctx, [apex, bot[i]], false, 'rgba(30,35,48,.30)', null, 1);
          poly(ctx, bot, true, 'rgba(30,35,48,.75)', null, 1.6);
          poly(ctx, bot, false, null, null);
          const l = Math.sqrt(r * r + hh * hh);
          V = Math.PI * r * r * hh / 3; S = Math.PI * r * r + Math.PI * r * l;
          txt = `半径 r = ${r}，高 h = ${hh}，母线 l = ${fmt(l)} → 体积 V = πr²h/3 = ${fmt(V)}，表面积 S = πr² + πrl = ${fmt(S)}`;
        }
      } else {
        const N = 40;
        for (let k = 0; k < 3; k++) {
          const pts = [];
          for (let i = 0; i <= N; i++) {
            const a = i / N * Math.PI * 2;
            let x, y, z;
            if (k === 0) { x = Math.cos(a); z = Math.sin(a); y = 0; }
            else if (k === 1) { x = Math.cos(a); y = Math.sin(a); z = 0; }
            else { y = Math.cos(a); z = Math.sin(a); x = 0; }
            const rn = 0.10 + 0.40 * Math.min(1, r / 5); pts.push(P(x * rn, y * rn, z * rn, W, H));
          }
          poly(ctx, pts, false, 'rgba(30,35,48,.55)', null, 1.4);
        }
        V = 4 / 3 * Math.PI * Math.pow(r, 3); S = 4 * Math.PI * r * r;
        txt = `半径 r = ${r} → 体积 V = 4/3·πr³ = ${fmt(V)}，表面积 S = 4πr² = ${fmt(S)}`;
      }
      p.readout.innerHTML = `<span>${txt}</span>`;
    }

    function loop() {
      if (!document.body.contains(p.cv)) { raf = 0; return; }
      if (auto && !drag) { ry += 0.006; draw(); }
      raf = requestAnimationFrame(loop);
    }

    let pointers = new Map();
    p.cv.addEventListener('pointerdown', e => { p.cv.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
    p.cv.addEventListener('pointermove', e => {
      if (!pointers.has(e.pointerId)) return;
      const prev = pointers.get(e.pointerId); const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      auto = false; rx = Math.max(-1.3, Math.min(1.3, rx + dy * 0.008)); ry += dx * 0.008; drag = true; draw();
    });
    const up = e => { pointers.delete(e.pointerId); if (!pointers.size) drag = null; };
    p.cv.addEventListener('pointerup', up); p.cv.addEventListener('pointercancel', up);

    buildControls(); draw(); loop();
  }

  /* ---------- 3D 几何体（Three.js WebGL） ---------- */
  function solid(c, host) {
    host.innerHTML = '<div class="lab-readout">正在加载 3D 模型…</div>';
    import(new URL('solid3d.bundle.js', document.baseURI).href).then(m => m.mountSolid(host)).catch(e => {
      console.warn('3D 加载失败，退回线框版', e);
      host.innerHTML = ''; solidFallback(c, host);
    });
  }

  /* ---------- 勾股定理 ---------- */
  function pyth(c, host) {
    const p = panel(host, 300);
    let a = 3, b = 4;
    const bar = document.createElement('div'); bar.className = 'lab-seg';
    [['3,4', 3, 4], ['6,8', 6, 8], ['5,12', 5, 12], ['8,15', 8, 15]].forEach(([lab, x, y]) => {
      const btn = document.createElement('button'); btn.textContent = `${lab}（勾股数）`;
      btn.onclick = () => { a = x; b = y; sa.set(x); sb.set(y); draw(); };
      bar.appendChild(btn);
    });
    p.controls.appendChild(bar);
    const sa = slider(p.controls, '直角边 a', 1, 10, 0.5, a, v => { a = v; draw(); });
    const sb = slider(p.controls, '直角边 b', 1, 10, 0.5, b, v => { b = v; draw(); });

    function draw() {
      const { W, H } = p.fit(); const ctx = p.ctx; ctx.clearRect(0, 0, W, H);
      const c2 = a * a + b * b, cc = Math.sqrt(c2);
      const minx = -b, maxx = a + b, miny = -a, maxy = a + b;
      const bw = maxx - minx, bh = maxy - miny;
      const s = Math.min((W - 36) / bw, (H - 36) / bh);
      const ox = (W - bw * s) / 2 - minx * s;
      const oy = (H - bh * s) / 2 + maxy * s;
      const T = (x, y) => ({ x: ox + x * s, y: oy - y * s });
      const A = T(0, 0), B = T(a, 0), C = T(0, b);
      // 正方形
      poly2(ctx, [T(0, 0), T(a, 0), T(a, -a), T(0, -a)], 'rgba(15,110,100,.16)', '#0f6e64');
      poly2(ctx, [T(0, 0), T(0, b), T(-b, b), T(-b, 0)], 'rgba(242,193,78,.25)', '#a87c14');
      poly2(ctx, [B, C, T(b, a + b), T(a + b, a)], 'rgba(196,69,46,.13)', '#c4452e');
      // 三角形
      poly2(ctx, [A, B, C], 'rgba(30,35,48,.07)', '#1e2330', 2);
      // 直角标志
      const z = T(0.5, 0.5); ctx.strokeStyle = '#1e2330'; ctx.lineWidth = 1.2; ctx.strokeRect(z.x, z.y, Math.min(10, s * 0.5), Math.min(10, s * 0.5));
      // 标签
      ctx.font = '12px -apple-system,sans-serif'; ctx.fillStyle = '#1e2330'; ctx.textAlign = 'center';
      // a、b 标在三角形内部靠近边，a²、b² 标在对应正方形中心（不重叠）
      ctx.fillText(`a = ${fmt(a, 1)}`, T(a * 0.62, 0.16).x, T(a * 0.62, 0.16).y);
      ctx.fillText(`b = ${fmt(b, 1)}`, T(0.16, b * 0.42).x, T(0.16, b * 0.42).y);
      ctx.fillText(`a² = ${fmt(a * a, 2)}`, T(a / 2, -a / 2).x, T(a / 2, -a / 2).y);
      ctx.fillText(`b² = ${fmt(b * b, 2)}`, T(-b / 2, b / 2).x, T(-b / 2, b / 2).y);
      ctx.fillStyle = '#c4452e';
      ctx.fillText(`c² = ${fmt(c2, 2)}`, T(a / 2 + b * 0.42, a / 2 + b * 0.42).x, T(a / 2 + b * 0.42, a / 2 + b * 0.42).y);
      ctx.textAlign = 'start';
      p.readout.innerHTML = `a² + b² = ${fmt(a * a, 2)} + ${fmt(b * b, 2)} = ${fmt(c2, 2)} = c² → 斜边 c = √${fmt(c2, 2)} ≈ <b>${fmt(cc, 2)}</b>`;
    }
    function poly2(ctx, pts, fill, stroke, lw) {
      ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1.5; ctx.stroke(); }
    }
    draw();
  }

  /* ---------- 三角形 / 全等 / 相似 ---------- */
  function triangle(c, host) {
    const p = panel(host, 280);
    let A = 60, B = 60;
    slider(p.controls, '∠A', 20, 120, 1, A, v => { A = v; clampC(); draw(); });
    slider(p.controls, '∠B', 20, 120, 1, B, v => { B = v; clampC(); draw(); });
    let C = 180 - A - B;
    slider(p.controls, '∠C', 20, 120, 1, C, v => { C = v; A = Math.min(A, 180 - B - C); draw(); });
    function clampC() { if (A + B > 158) B = 158 - A; C = 180 - A - B; }
    function draw() {
      const { W, H } = p.fit(); const ctx = p.ctx; ctx.clearRect(0, 0, W, H);
      C = 180 - A - B;
      // 由角构造三角形：底边 AB 水平
      const rad = Math.PI / 180;
      const AB = 1; // 归一化
      const AC = AB * Math.sin(B * rad) / Math.sin(C * rad);
      const ax = 0, ay = 0, bx = AB, by = 0;
      const aRad = A * rad; const cx = AC * Math.cos(aRad), cy = -AC * Math.sin(aRad);
      const xs = [ax, bx, cx], ys = [ay, by, cy];
      const minx = Math.min(...xs) - 0.15, maxx = Math.max(...xs) + 0.15, miny = Math.min(...ys) - 0.15, maxy = Math.max(...ys) + 0.15;
      const s = Math.min((W - 40) / (maxx - minx), (H - 40) / (maxy - miny));
      const ox = (W - (maxx - minx) * s) / 2 - minx * s, oy = (H - (maxy - miny) * s) / 2 + maxy * s;
      const T = (x, y) => ({ x: ox + x * s, y: oy - y * s });
      const P1 = T(ax, ay), P2 = T(bx, by), P3 = T(cx, cy);
      ctx.beginPath(); ctx.moveTo(P1.x, P1.y); ctx.lineTo(P2.x, P2.y); ctx.lineTo(P3.x, P3.y); ctx.closePath();
      ctx.fillStyle = 'rgba(15,110,100,.10)'; ctx.fill(); ctx.strokeStyle = '#1e2330'; ctx.lineWidth = 2; ctx.stroke();
      ctx.font = '13px -apple-system,sans-serif'; ctx.fillStyle = '#1e2330'; ctx.textAlign = 'center';
      ctx.fillText(`∠A = ${fmt(A, 0)}°`, P1.x + 22, P1.y - 8);
      ctx.fillText(`∠B = ${fmt(B, 0)}°`, P2.x - 22, P2.y - 8);
      ctx.fillText(`∠C = ${fmt(180 - A - B, 0)}°`, P3.x, P3.y - 6 + (cy > 0 ? 18 : -10));
      ctx.textAlign = 'start';
      const summ = A + B + (180 - A - B);
      const kind = (Math.abs(A - B) < 0.5 && Math.abs(B - (180 - A - B)) < 0.5) ? '等边三角形' : (Math.abs(A - B) < 0.5 || Math.abs(A - (180 - A - B)) < 0.5 || Math.abs(B - (180 - A - B)) < 0.5 ? '等腰三角形' : (Math.max(A, B, 180 - A - B) > 90 ? '钝角三角形' : (Math.abs(Math.max(A, B, 180 - A - B) - 90) < 0.5 ? '直角三角形' : '锐角三角形')));
      p.readout.innerHTML = `∠A + ∠B + ∠C = ${fmt(A, 0)}° + ${fmt(B, 0)}° + ${fmt(180 - A - B, 0)}° = <b>${fmt(summ, 0)}°</b> · 现在是 ${kind}`;
    }
    draw();
  }

  function congruence(c, host) {
    const p = panel(host, 260);
    let sss = true, sas = false, asa = false, a = 4, b = 3, ang = 50;
    const seg = document.createElement('div'); seg.className = 'lab-seg';
    [['SSS 三边', 'sss'], ['SAS 两边夹角', 'sas'], ['ASA 两角夹边', 'asa']].forEach(([lab, v]) => {
      const btn = document.createElement('button'); btn.textContent = lab;
      btn.onclick = () => { seg.querySelectorAll('button').forEach(x => x.classList.remove('on')); btn.classList.add('on'); mode = v; draw(); };
      if (v === 'sss') btn.classList.add('on');
      seg.appendChild(btn);
    });
    p.controls.appendChild(seg);
    let mode = 'sss';
    slider(p.controls, mode === 'sss' ? '边 a' : '边 a', 2, 6, 0.5, a, v => { a = v; draw(); });
    slider(p.controls, '边 b', 2, 6, 0.5, b, v => { b = v; draw(); });
    slider(p.controls, '夹角 θ', 20, 120, 1, ang, v => { ang = v; draw(); });

    function shape() {
      // 返回两个全等三角形的顶点（局部坐标），由 a、b、θ 决定
      const rad = ang * Math.PI / 180;
      const A1 = { x: 0, y: 0 }, B1 = { x: a, y: 0 }, C1 = { x: b * Math.cos(rad), y: -b * Math.sin(rad) };
      const A2 = { x: 0, y: 0 }, B2 = { x: a, y: 0 }, C2 = { x: b * Math.cos(rad), y: -b * Math.sin(rad) };
      return { left: [A1, B1, C1], right: [A2, B2, C2] };
    }
    function draw() {
      const { W, H } = p.fit(); const ctx = p.ctx; ctx.clearRect(0, 0, W, H);
      const rad = ang * Math.PI / 180;
      const pts = [{ x: 0, y: 0 }, { x: a, y: 0 }, { x: b * Math.cos(rad), y: -b * Math.sin(rad) }];
      const minx = Math.min(...pts.map(q => q.x)), maxx = Math.max(...pts.map(q => q.x));
      const miny = Math.min(...pts.map(q => q.y)), maxy = Math.max(...pts.map(q => q.y));
      // 画两个并排的三角形，右图镜像/平移
      function one(offsetX, scale, flip) {
        const s = Math.min((W / 2 - 30) / Math.max(1, maxx - minx), (H - 56) / Math.max(1, maxy - miny));
        const ox = offsetX + (W / 2 - (maxx - minx) * s) / 2 - minx * s;
        const oy = H / 2 - 8 + (maxy - miny) * s / 2 + miny * s;
        return pts.map(q => ({ x: ox + (flip ? (maxx - q.x) : q.x) * s, y: oy - q.y * s }));
      }
      const L = one(0, 1, false), R = one(W / 2, 1, true);
      [L, R].forEach(T => {
        ctx.beginPath(); ctx.moveTo(T[0].x, T[0].y); ctx.lineTo(T[1].x, T[1].y); ctx.lineTo(T[2].x, T[2].y); ctx.closePath();
        ctx.fillStyle = 'rgba(15,110,100,.10)'; ctx.fill(); ctx.strokeStyle = '#1e2330'; ctx.lineWidth = 2; ctx.stroke();
      });
      ctx.fillStyle = '#c4452e'; ctx.font = '13px -apple-system,sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('△ABC', L[0].x + 30, L[0].y - 12); ctx.fillText('△A′B′C′', R[1].x - 30, R[1].y - 12);
      ctx.font = '12px -apple-system,sans-serif'; ctx.fillStyle = '#4b4538';
      ctx.fillText(`AB = A′B′ = ${fmt(a, 1)}`, W / 4, H - 12);
      ctx.fillText(`AC = A′C′ = ${fmt(b, 1)}`, W * 3 / 4, H - 12);
      ctx.textAlign = 'start';
      const rule = mode === 'sss' ? 'SSS：三边对应相等 → 两个三角形全等' : (mode === 'sas' ? `SAS：两边及它们的夹角（${fmt(ang, 0)}°）相等 → 全等` : `ASA：两角及夹边相等 → 全等`);
      p.readout.innerHTML = `<b>${rule}</b><br>注意：SSA（两边及其中一边的对角）不能判定全等。`;
    }
    draw();
  }

  function similar(c, host) {
    const p = panel(host, 280);
    let k = 1.5, deg = 55;
    slider(p.controls, '缩放比 k', 0.5, 2.5, 0.1, k, v => { k = v; draw(); });
    slider(p.controls, '顶角 θ', 30, 100, 1, deg, v => { deg = v; draw(); });
    function draw() {
      const { W, H } = p.fit(); const ctx = p.ctx; ctx.clearRect(0, 0, W, H);
      const rad = deg * Math.PI / 180;
      const pts = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0.5, y: -Math.tan(rad / 2) }];
      const s = Math.min(W * 0.26, H * 0.36);
      const ox = W * 0.18, oy = H * 0.68;
      const drawT = (K, alpha) => {
        const T = pts.map(q => ({ x: ox + q.x * K * s, y: oy + q.y * K * s }));
        ctx.beginPath(); ctx.moveTo(T[0].x, T[0].y); ctx.lineTo(T[1].x, T[1].y); ctx.lineTo(T[2].x, T[2].y); ctx.closePath();
        ctx.fillStyle = `rgba(15,110,100,${alpha})`; ctx.fill(); ctx.strokeStyle = '#1e2330'; ctx.lineWidth = 1.8; ctx.stroke();
        return T;
      };
      drawT(1, 0.08); const T2 = drawT(k, 0.14);
      ctx.fillStyle = '#1e2330'; ctx.font = '12px -apple-system,sans-serif';
      ctx.fillText('原三角形', ox + 8, oy + 18);
      ctx.fillStyle = '#0f6e64'; ctx.fillText(`放大 k = ${fmt(k, 1)} 倍`, T2[1].x + 6, T2[1].y + 16);
      p.readout.innerHTML = `对应角相等，对应边成比例：新边 = 原边 × ${fmt(k, 1)}；<br>周长比 = <b>k = ${fmt(k, 1)}</b>，面积比 = <b>k² = ${fmt(k * k, 2)}</b>`;
    }
    draw();
  }

  /* ---------- 圆 ---------- */
  function circle(c, host) {
    const p = panel(host, 290);
    const n = c.name || '';
    let mode = /圆周角/.test(n) ? 'angle' : (/圆心角|弦和弧/.test(n) ? 'chord' : (/切线/.test(n) ? 'tangent' : 'basic'));
    let r = 3, theta = 90, pAng = 205, drag = false;

    if (mode === 'angle') {
      const seg = document.createElement('div'); seg.className = 'lab-seg';
      const b1 = document.createElement('button'); b1.textContent = '拖动圆周上的点 P'; b1.className = 'on';
      seg.appendChild(b1); p.controls.appendChild(seg);
    } else if (mode === 'basic') {
      slider(p.controls, '半径 r', 1, 6, 0.25, r, v => { r = v; draw(); });
    } else if (mode === 'chord') {
      slider(p.controls, '圆心角 θ', 20, 180, 2, theta, v => { theta = v; draw(); });
      slider(p.controls, '半径 r', 1, 5, 0.25, r, v => { r = v; draw(); });
    } else if (mode === 'tangent') {
      slider(p.controls, '半径 r', 1, 5, 0.25, r, v => { r = v; draw(); });
    }

    function geom() {
      const { W, H } = p.fit(); const ctx = p.ctx;
      const R = mode === 'basic' ? Math.min(W, H) * 0.34 * (r / 3) : Math.min(W, H) * 0.32;
      return { W, H, ctx, cx: W / 2, cy: H / 2 - 4, R: Math.min(W, H) * 0.32 };
    }
    function draw() {
      const { W, H } = p.fit(); const ctx = p.ctx; ctx.clearRect(0, 0, W, H);
      const cx = W / 2, cy = H / 2 - 2, R = Math.min(W, H) * 0.32;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.strokeStyle = '#1e2330'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = 'rgba(15,110,100,.05)'; ctx.fill();
      ctx.beginPath(); ctx.arc(cx, cy, 3.5, 0, Math.PI * 2); ctx.fillStyle = '#1e2330'; ctx.fill();
      ctx.font = '12px -apple-system,sans-serif'; ctx.fillStyle = '#1e2330';
      if (mode === 'basic') {
        const rad = (theta - 90) * Math.PI / 180;
        // 半径
        ctx.strokeStyle = '#c4452e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(-0.6) * R, cy + Math.sin(-0.6) * R); ctx.stroke();
        // 直径
        ctx.strokeStyle = '#0f6e64'; ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.stroke();
        ctx.fillStyle = '#c4452e'; ctx.fillText(`半径 r = ${fmt(r, 1)}`, cx + R * 0.36, cy - R * 0.5);
        ctx.fillStyle = '#0f6e64'; ctx.fillText(`直径 d = 2r = ${fmt(2 * r, 1)}`, cx - 46, cy + 16);
        p.readout.innerHTML = `半径 r = ${fmt(r, 2)} → 直径 d = 2r = <b>${fmt(2 * r, 2)}</b>；周长 C = 2πr = <b>${fmt(2 * Math.PI * r, 2)}</b>；面积 S = πr² = <b>${fmt(Math.PI * r * r, 2)}</b>`;
      } else if (mode === 'angle') {
        // 圆上两点 A、B（固定）与可拖动的 P
        const angA = (110) * Math.PI / 180, angB = (10) * Math.PI / 180;
        const A = { x: cx + R * Math.cos(angA), y: cy - R * Math.sin(angA) };
        const B = { x: cx + R * Math.cos(angB), y: cy - R * Math.sin(angB) };
        const P = { x: cx + R * Math.cos(pAng * Math.PI / 180), y: cy - R * Math.sin(pAng * Math.PI / 180) };
        const O = { x: cx, y: cy };
        const line = (a, b, col, lw) => { ctx.strokeStyle = col; ctx.lineWidth = lw || 1.5; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); };
        line(O, A, '#0f6e64'); line(O, B, '#0f6e64'); line(P, A, '#c4452e'); line(P, B, '#c4452e');
        [A, B, P].forEach(q => { ctx.beginPath(); ctx.arc(q.x, q.y, 4, 0, Math.PI * 2); ctx.fillStyle = '#1e2330'; ctx.fill(); });
        ctx.fillStyle = '#1e2330'; ctx.fillText('A', A.x - 14, A.y - 6); ctx.fillText('B', B.x + 6, B.y - 6); ctx.fillText('P', P.x + 8, P.y - 8); ctx.fillText('O', O.x + 6, O.y + 14);
        // 计算角度：∠APB 与 ∠AOB（取不跨 P 的那边）
        const vec = (o, q) => ({ x: q.x - o.x, y: q.y - o.y });
        const ang = (v1, v2) => { const d = (v1.x * v2.x + v1.y * v2.y) / (Math.hypot(v1.x, v1.y) * Math.hypot(v2.x, v2.y)); return Math.acos(Math.max(-1, Math.min(1, d))) * 180 / Math.PI; };
        const ins = ang(vec(P, A), vec(P, B));
        const cenMinor = ang(vec(O, A), vec(O, B));
        const cen = (Math.abs(pAng % 360 - 180) < 95) ? (360 - cenMinor) : cenMinor;
        p.readout.innerHTML = (isFinite(ins) && isFinite(cen))
          ? `∠APB = <b>${fmt(ins, 1)}°</b> · ∠AOB = <b>${fmt(cen, 1)}°</b> → 圆周角 = 同弧圆心角的一半（点 P 在优弧上时）`
          : '拖动圆周上的点 P，看看 ∠APB 与 ∠AOB 的关系（P 不要和 A、B 重合）';
      } else if (mode === 'chord') {
        const th = theta * Math.PI / 180;
        const A = { x: cx + R * Math.cos(th / 2), y: cy - R * Math.sin(th / 2) };
        const B = { x: cx + R * Math.cos(-th / 2), y: cy + R * Math.sin(th / 2) };
        ctx.strokeStyle = '#0f6e64'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(A.x, A.y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(B.x, B.y); ctx.stroke();
        ctx.strokeStyle = '#c4452e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fillStyle = '#1e2330'; ctx.fill();
        ctx.fillStyle = '#c4452e'; ctx.fillText(`弦 AB`, (A.x + B.x) / 2 + 6, (A.y + B.y) / 2 - 6);
        const chord = 2 * r * Math.sin(th / 2), arc = r * th;
        p.readout.innerHTML = `圆心角 θ = ${fmt(theta, 0)}° → 弦长 AB = 2r·sin(θ/2) = <b>${fmt(chord, 2)}</b>，弧长 = rθ(弧度) = <b>${fmt(arc, 2)}</b>（r = ${fmt(r, 1)}）`;
      } else {
        // 切线：圆上一点 T 与切线 l
        const T = { x: cx + R, y: cy };
        ctx.strokeStyle = '#0f6e64'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(T.x, T.y); ctx.stroke();
        ctx.strokeStyle = '#c4452e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(T.x, T.y - R); ctx.lineTo(T.x, T.y + R); ctx.stroke();
        ctx.strokeRect(T.x - 12, T.y - 12, 12, 12);
        ctx.fillStyle = '#1e2330'; ctx.fillText('O', cx + 4, cy + 14); ctx.fillText('T', T.x + 4, T.y - 16); ctx.fillText('切线 l', T.x + 6, T.y - R + 12);
        p.readout.innerHTML = `切线的性质：切线 l 垂直于过切点的半径 OT（∠OTl = 90°）；从圆外一点引两条切线，切线长相等。`;
      }
    }
    if (mode === 'angle') {
      p.cv.style.touchAction = 'none';
      p.cv.addEventListener('pointerdown', e => { drag = true; setAng(e); });
      p.cv.addEventListener('pointermove', e => { if (drag) setAng(e); });
      p.cv.addEventListener('pointerup', () => { drag = false; });
    }
    function setAng(e) {
      const rect = p.cv.getBoundingClientRect(); const { W, H } = p.fit();
      const cx = W / 2, cy = H / 2 - 2;
      const x = e.clientX - rect.left - cx, y = cy - (e.clientY - rect.top);
      pAng = Math.atan2(y, x) * 180 / Math.PI; if (pAng < 0) pAng += 360; draw();
    }
    // 支持模式选择（基本概念页可切换）
    draw();
  }

  /* ---------- 平面直角坐标系 ---------- */
  function coordinate(c, host) {
    const p = panel(host, 300);
    let px = 2, py = 1.5;
    const bar = document.createElement('div'); bar.className = 'lab-seg';
    let showSym = 'x';
    [['关于 x 轴对称', 'x'], ['关于 y 轴对称', 'y'], ['关于原点对称', 'o']].forEach(([lab, v]) => {
      const b = document.createElement('button'); b.textContent = lab;
      b.onclick = () => { bar.querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on'); showSym = v; draw(); };
      bar.appendChild(b);
    });
    p.controls.appendChild(bar);
    function draw() {
      const { W, H } = p.fit(); const ctx = p.ctx; ctx.clearRect(0, 0, W, H);
      const m = 26; const xr = [-5, 5], yr = [-5, 5];
      const map = (x, y) => ({ x: m + (x - xr[0]) / (xr[1] - xr[0]) * (W - 2 * m), y: H - m - (y - yr[0]) / (yr[1] - yr[0]) * (H - 2 * m) });
      axes(ctx, W, H, xr[0], xr[1], yr[0], yr[1], map);
      const P = map(px, py);
      const Q = showSym === 'x' ? map(px, -py) : (showSym === 'y' ? map(-px, py) : map(-px, -py));
      ctx.strokeStyle = 'rgba(196,69,46,.45)'; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(P.x, P.y); ctx.lineTo(Q.x, Q.y); ctx.stroke(); ctx.setLineDash([]);
      [[P, '#c4452e', `P(${fmt(px, 1)}, ${fmt(py, 1)})`], [Q, '#0f6e64', showSym === 'x' ? `P′(${fmt(px, 1)}, ${fmt(-py, 1)})` : (showSym === 'y' ? `P′(${fmt(-px, 1)}, ${fmt(py, 1)})` : `P′(${fmt(-px, 1)}, ${fmt(-py, 1)})`)]].forEach(([pt, col, lab]) => {
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
        ctx.fillStyle = col; ctx.font = '12px -apple-system,sans-serif'; ctx.fillText(lab, pt.x + 8, pt.y - 8);
      });
      const quad = px > 0 && py > 0 ? '第一象限' : px < 0 && py > 0 ? '第二象限' : px < 0 && py < 0 ? '第三象限' : px > 0 && py < 0 ? '第四象限' : '在坐标轴上';
      p.readout.innerHTML = `P(${fmt(px, 1)}, ${fmt(py, 1)}) 在 <b>${quad}</b> · 拖动或点击画布移动 P，看对称点怎么变`;
    }
    let drag = false;
    function set(e) {
      const rect = p.cv.getBoundingClientRect(); const { W, H } = p.fit(); const m = 26;
      const x = clampF((e.clientX - rect.left - m) / (W - 2 * m) * 10 - 5, -5, 5);
      const y = clampF((H - m - (e.clientY - rect.top)) / (H - 2 * m) * 10 - 5, -5, 5);
      px = Math.round(x * 2) / 2; py = Math.round(y * 2) / 2; draw();
    }
    function clampF(v, a, b) { return Math.max(a, Math.min(b, v)); }
    p.cv.style.touchAction = 'none';
    p.cv.addEventListener('pointerdown', e => { drag = true; p.cv.setPointerCapture(e.pointerId); set(e); });
    p.cv.addEventListener('pointermove', e => { if (drag) set(e); });
    p.cv.addEventListener('pointerup', () => { drag = false; });
    draw();
  }

  /* ---------- 函数图像（一次 / 二次 / 反比例 / 方程组） ---------- */
  function functionLab(c, host, inf) {
    const mode = inf.mode || 'linear';
    const p = panel(host, 290);
    let k = 1, b = 0, a = 1, c0 = 0, k1 = 1, b1 = 1, k2 = -1, b2 = 2;
    const ctrl = p.controls;
    if (mode === 'linear') {
      slider(ctrl, '斜率 k', -3, 3, 0.25, k, v => { k = v; draw(); });
      slider(ctrl, '截距 b', -4, 4, 0.25, b, v => { b = v; draw(); });
    } else if (mode === 'quadratic') {
      slider(ctrl, 'a', -2, 2, 0.25, a, v => { a = Math.abs(v) < 0.25 ? 0.25 : v; draw(); });
      slider(ctrl, 'b', -4, 4, 0.25, b, v => { b = v; draw(); });
      slider(ctrl, 'c', -4, 4, 0.5, c0, v => { c0 = v; draw(); });
    } else if (mode === 'inverse') {
      slider(ctrl, 'k', -6, 6, 0.5, k === 0 ? 1 : k, v => { k = Math.abs(v) < 0.5 ? 0.5 : v; draw(); });
    } else {
      slider(ctrl, 'k₁', -2, 2, 0.25, k1, v => { k1 = v; draw(); });
      slider(ctrl, 'b₁', -4, 4, 0.5, b1, v => { b1 = v; draw(); });
      slider(ctrl, 'k₂', -2, 2, 0.25, k2, v => { k2 = v; draw(); });
      slider(ctrl, 'b₂', -4, 4, 0.5, b2, v => { b2 = v; draw(); });
    }
    function draw() {
      const { W, H } = p.fit(); const ctx = p.ctx; ctx.clearRect(0, 0, W, H);
      let xr = [-6, 6], yr = mode === 'quadratic' ? [-6, 8] : [-6, 6];
      let inter = null;
      if (mode === 'system' && Math.abs(k1 - k2) > 1e-6) {
        const xi = (b2 - b1) / (k1 - k2), yi = k1 * xi + b1;
        inter = { x: xi, y: yi };
        const spanX = Math.max(6, Math.ceil(Math.max(Math.abs(xi), Math.abs(b1), Math.abs(b2)) + 1));
        const spanY = Math.max(6, Math.ceil(Math.max(Math.abs(yi), Math.abs(b1), Math.abs(b2)) + 1));
        xr = [-spanX, spanX]; yr = [-spanY, spanY];
      }
      const m = 22;
      const map = (x, y) => ({ x: m + (x - xr[0]) / (xr[1] - xr[0]) * (W - 2 * m), y: H - m - (y - yr[0]) / (yr[1] - yr[0]) * (H - 2 * m) });
      axes(ctx, W, H, xr[0], xr[1], yr[0], yr[1], map);
      const plot = (f, col, lw) => {
        ctx.strokeStyle = col; ctx.lineWidth = lw || 2.2; ctx.beginPath(); let started = false;
        for (let i = 0; i <= 480; i++) {
          const x = xr[0] + (xr[1] - xr[0]) * i / 480; const y = f(x);
          if (!isFinite(y) || y < yr[0] - 2 || y > yr[1] + 2) { started = false; continue; }
          const q = map(x, y); if (!started) { ctx.moveTo(q.x, q.y); started = true; } else ctx.lineTo(q.x, q.y);
        }
        ctx.stroke();
      };
      ctx.font = '12px -apple-system,sans-serif'; ctx.fillStyle = '#4b4538';
      if (mode === 'linear') {
        plot(x => k * x + b, '#c4452e');
        const xi = k !== 0 ? -b / k : null;
        // 斜率三角形
        const p0 = map(0, b), p1 = map(1, b + k), p2 = map(1, b);
        ctx.strokeStyle = 'rgba(15,110,100,.7)'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p1.x, p1.y); ctx.stroke(); ctx.setLineDash([]);
        p.readout.innerHTML = `y = ${fmt(k, 2)}x ${b >= 0 ? '+' : '−'} ${fmt(Math.abs(b), 2)} · 与 y 轴交于 (0, ${fmt(b, 2)})${xi != null ? `，与 x 轴交于 (${fmt(xi, 2)}, 0)` : ''} · k>0 时 y 随 x 增大而增大，k<0 时减小`;
      } else if (mode === 'quadratic') {
        plot(x => a * x * x + b * x + c0, '#7a4fb5');
        const vx = -b / (2 * a), vy = a * vx * vx + b * vx + c0, D = b * b - 4 * a * c0;
        const v = map(vx, vy); ctx.beginPath(); ctx.arc(v.x, v.y, 4.5, 0, Math.PI * 2); ctx.fillStyle = '#7a4fb5'; ctx.fill();
        ctx.fillStyle = '#7a4fb5'; ctx.fillText(`顶点 (${fmt(vx, 2)}, ${fmt(vy, 2)})`, v.x + 8, v.y - 8);
        if (D >= 0) { [-1, 1].forEach(sg => { const x = (-b + sg * Math.sqrt(D)) / (2 * a); const q = map(x, 0); ctx.beginPath(); ctx.arc(q.x, q.y, 4, 0, Math.PI * 2); ctx.fillStyle = '#c4452e'; ctx.fill(); }); }
        p.readout.innerHTML = `y = ${fmt(a, 2)}x² ${b >= 0 ? '+' : '−'} ${fmt(Math.abs(b), 2)}x ${c0 >= 0 ? '+' : '−'} ${fmt(Math.abs(c0), 2)} · ${a > 0 ? '开口向上' : '开口向下'} · 对称轴 x = ${fmt(vx, 2)} · 顶点 (${fmt(vx, 2)}, ${fmt(vy, 2)}) · Δ = ${fmt(D, 2)}（${D > 0 ? '2 个交点' : D === 0 ? '1 个交点' : '无交点'}）`;
      } else if (mode === 'inverse') {
        plot(x => k / x, '#0f6e64');
        p.readout.innerHTML = `y = ${fmt(k, 2)} / x · 图像是双曲线${k > 0 ? '，位于第一、三象限（每支上 y 随 x 增大而减小）' : '，位于第二、四象限（每支上 y 随 x 增大而增大）'} · x、y 都不为 0`;
      } else {
        plot(x => k1 * x + b1, '#c4452e'); plot(x => k2 * x + b2, '#0f6e64');
        if (inter) {
          const q = map(inter.x, inter.y);
          ctx.beginPath(); ctx.arc(q.x, q.y, 5, 0, Math.PI * 2); ctx.fillStyle = '#1e2330'; ctx.fill();
          ctx.fillStyle = '#1e2330'; ctx.fillText(`交点 (${fmt(inter.x, 2)}, ${fmt(inter.y, 2)})`, Math.min(W - 110, Math.max(4, q.x + 8)), Math.max(14, q.y - 8));
          p.readout.innerHTML = `方程组 y = ${fmt(k1, 2)}x ${b1 >= 0 ? '+' : '−'} ${fmt(Math.abs(b1), 2)} 与 y = ${fmt(k2, 2)}x ${b2 >= 0 ? '+' : '−'} ${fmt(Math.abs(b2), 2)} 的解就是两直线交点：<b>x = ${fmt(inter.x, 2)}, y = ${fmt(inter.y, 2)}</b>（坐标范围已自动放大到 ±${xr[1]}）`;
        } else p.readout.innerHTML = `两条直线平行（斜率相同），方程组无解。`;
      }
    }
    draw();
  }

  /* ---------- 一元二次方程 ---------- */
  function quadraticLab(c, host) {
    const p = panel(host, 290);
    let a = 1, b = -5, c0 = 6;
    slider(p.controls, 'a', -3, 3, 0.5, a, v => { a = Math.abs(v) < 0.5 ? 0.5 : v; draw(); });
    slider(p.controls, 'b', -8, 8, 0.5, b, v => { b = v; draw(); });
    slider(p.controls, 'c', -8, 8, 0.5, c0, v => { c0 = v; draw(); });
    function draw() {
      const { W, H } = p.fit(); const ctx = p.ctx; ctx.clearRect(0, 0, W, H);
      const xr = [-6, 6], yr = [-6, 8], m = 22;
      const map = (x, y) => ({ x: m + (x - xr[0]) / (xr[1] - xr[0]) * (W - 2 * m), y: H - m - (y - yr[0]) / (yr[1] - yr[0]) * (H - 2 * m) });
      axes(ctx, W, H, xr[0], xr[1], yr[0], yr[1], map);
      const D = b * b - 4 * a * c0;
      ctx.strokeStyle = '#7a4fb5'; ctx.lineWidth = 2.2; ctx.beginPath(); let started = false;
      for (let i = 0; i <= 480; i++) {
        const x = xr[0] + (xr[1] - xr[0]) * i / 480; const y = a * x * x + b * x + c0;
        if (y < yr[0] - 3 || y > yr[1] + 3) { started = false; continue; }
        const q = map(x, y); if (!started) { ctx.moveTo(q.x, q.y); started = true; } else ctx.lineTo(q.x, q.y);
      }
      ctx.stroke();
      let roots = '';
      if (D > 0) { [-1, 1].forEach(sg => { const x = (-b + sg * Math.sqrt(D)) / (2 * a); const q = map(x, 0); ctx.beginPath(); ctx.arc(q.x, q.y, 5, 0, Math.PI * 2); ctx.fillStyle = '#c4452e'; ctx.fill(); }); const x1 = (-b - Math.sqrt(D)) / (2 * a), x2 = (-b + Math.sqrt(D)) / (2 * a); roots = `x₁ = ${fmt(x1, 2)}，x₂ = ${fmt(x2, 2)}`; }
      else if (D === 0) { const x = -b / (2 * a); const q = map(x, 0); ctx.beginPath(); ctx.arc(q.x, q.y, 5, 0, Math.PI * 2); ctx.fillStyle = '#c4452e'; ctx.fill(); roots = `两个相等实根 x₁ = x₂ = ${fmt(x, 2)}`; }
      else roots = '没有实数根';
      p.readout.innerHTML = `Δ = b² − 4ac = ${fmt(b, 2)}² − 4×${fmt(a, 2)}×${fmt(c0, 2)} = <b>${fmt(D, 2)}</b> → ${D > 0 ? 'Δ>0，两个不相等实根' : D === 0 ? 'Δ=0，两个相等实根' : 'Δ<0，没有实数根'}<br>${roots ? roots + '　' : ''}求根公式：x = (−b ± √Δ) / (2a)`;
    }
    draw();
  }

  /* ---------- 锐角三角函数 ---------- */
  function trig(c, host, inf) {
    const mode = inf.mode || 'triangle';
    const p = panel(host, 290);
    let deg = 30;
    if (mode === 'graph') {
      slider(p.controls, '角度 θ', 0, 360, 5, deg, v => { deg = v; draw(); });
    } else {
      const seg = document.createElement('div'); seg.className = 'lab-seg';
      [30, 45, 60].forEach(v => { const b = document.createElement('button'); b.textContent = v + '°'; b.onclick = () => { deg = v; sl.set(v); draw(); }; seg.appendChild(b); });
      p.controls.appendChild(seg);
      var sl = slider(p.controls, '角度 θ', 5, 85, 1, deg, v => { deg = v; draw(); });
    }
    function draw() {
      const { W, H } = p.fit(); const ctx = p.ctx; ctx.clearRect(0, 0, W, H);
      const rad = deg * Math.PI / 180;
      if (mode === 'graph') {
        const m = 26; const xr = [0, 360], yr = [-1.2, 1.2];
        const map = (x, y) => ({ x: m + (x - xr[0]) / (xr[1] - xr[0]) * (W - 2 * m), y: H - m - (y - yr[0]) / (yr[1] - yr[0]) * (H - 2 * m) });
        axes(ctx, W, H, xr[0], xr[1], yr[0], yr[1], map);
        ctx.strokeStyle = '#0f6e64'; ctx.lineWidth = 2.2; ctx.beginPath();
        for (let i = 0; i <= 360; i++) { const q = map(i, Math.sin(i * Math.PI / 180)); i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); }
        ctx.stroke();
        const q = map(deg, Math.sin(rad)); ctx.beginPath(); ctx.arc(q.x, q.y, 5, 0, Math.PI * 2); ctx.fillStyle = '#c4452e'; ctx.fill();
        ctx.fillStyle = '#c4452e'; ctx.font = '12px -apple-system,sans-serif'; ctx.fillText(`sin ${deg}° = ${fmt(Math.sin(rad), 3)}`, q.x + 8, q.y - 8);
        p.readout.innerHTML = `y = sin x 的图像在 0°→90° 上升到 1，90°→270° 下降，周期 360°；此刻 sin ${deg}° ≈ <b>${fmt(Math.sin(rad), 3)}</b>`;
      } else {
        const hyp = Math.min(W, H) * 0.55;
        const A = { x: W * 0.15, y: H * 0.78 };
        const B = { x: A.x + hyp * Math.cos(rad), y: A.y };
        const C = { x: A.x + hyp * Math.cos(rad), y: A.y - hyp * Math.sin(rad) };
        ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.lineTo(C.x, C.y); ctx.closePath();
        ctx.fillStyle = 'rgba(15,110,100,.10)'; ctx.fill(); ctx.strokeStyle = '#1e2330'; ctx.lineWidth = 2; ctx.stroke();
        ctx.strokeRect(B.x - 12, B.y - 12, 12, 12);
        ctx.fillStyle = '#1e2330'; ctx.font = '12px -apple-system,sans-serif';
        ctx.fillText('A', A.x - 14, A.y + 4); ctx.fillText('B', B.x + 6, B.y + 4); ctx.fillText('C', C.x + 6, C.y + 4);
        ctx.fillText(`∠A = ${deg}°`, A.x + 12, A.y - 10);
        ctx.fillStyle = '#c4452e'; ctx.fillText(`对边 BC = ${fmt(Math.sin(rad), 3)}`, C.x + 8, (B.y + C.y) / 2);
        ctx.fillStyle = '#0f6e64'; ctx.fillText(`邻边 AB = ${fmt(Math.cos(rad), 3)}`, (A.x + B.x) / 2 - 30, A.y + 18);
        ctx.fillStyle = '#7a4fb5'; ctx.fillText(`斜边 AC = 1`, (A.x + C.x) / 2 + 6, (A.y + C.y) / 2 - 8);
        p.readout.innerHTML = `sin θ = 对边/斜边 = <b>${fmt(Math.sin(rad), 3)}</b> · cos θ = 邻边/斜边 = <b>${fmt(Math.cos(rad), 3)}</b> · tan θ = 对边/邻边 = <b>${fmt(Math.tan(rad), 3)}</b>`;
      }
    }
    draw();
  }

  /* ---------- 整式 / 乘法公式 / 十字相乘 / 分式 ---------- */
  function algebra(c, host, inf) {
    const name = c.name || '';
    let mode = inf && inf.mode ? inf.mode : (/平方差/.test(name) ? 'diff' : (/完全平方/.test(name) ? 'square' : (/十字相乘/.test(name) ? 'cross' : (/多项式乘以多项式|乘法分配律|单项式乘以/.test(name) ? 'rect' : 'like'))));
    if (/分式方程的应用/.test(name)) mode = 'frac_app';
    else if (/分式方程/.test(name)) mode = 'frac_eq';
    else if (/分式的加减法/.test(name)) mode = 'frac_add';
    else if (/分式的乘除法/.test(name)) mode = 'frac_muldiv';
    else if (/分式/.test(name)) mode = 'fraction';
    const p = panel(host, 300);
    let a = 3, b = 2, cN = 4, dN = 3, pp = 2, qq = -3;
    const fracText = (ctx, cx, cy, num, den, color, width) => {
      const w = width || 46;
      ctx.save();
      ctx.fillStyle = color || '#1e2330'; ctx.font = '18px -apple-system,sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(num, cx, cy - 12);
      ctx.strokeStyle = color || '#1e2330'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(cx - w, cy); ctx.lineTo(cx + w, cy); ctx.stroke();
      ctx.fillStyle = color || '#1e2330'; ctx.fillText(den, cx, cy + 25);
      ctx.restore();
    };

    if (mode === 'diff' || mode === 'square') {
      slider(p.controls, 'a', 1, 6, 0.5, a, v => { a = v; draw(); });
      slider(p.controls, 'b', 1, 6, 0.5, b, v => { b = v; draw(); });
    } else if (mode === 'rect') {
      slider(p.controls, 'a', 1, 5, 0.5, a, v => { a = v; draw(); });
      slider(p.controls, 'b', 1, 5, 0.5, b, v => { b = v; draw(); });
      slider(p.controls, 'c', 1, 5, 0.5, cN, v => { cN = v; draw(); });
      slider(p.controls, 'd', 1, 5, 0.5, dN, v => { dN = v; draw(); });
    } else if (mode === 'cross') {
      slider(p.controls, 'p', -6, 6, 1, pp, v => { pp = v; draw(); });
      slider(p.controls, 'q', -6, 6, 1, qq, v => { qq = v; draw(); });
    } else if (mode === 'fraction') {
      slider(p.controls, '分子系数 a', 1, 6, 1, a, v => { a = v; draw(); });
      slider(p.controls, '分子分母同乘整式 k', 1, 5, 1, b, v => { b = v; draw(); });
    } else if (mode === 'frac_eq') {
      a = 0;
      slider(p.controls, '参数 a', -6, 6, 1, a, v => { a = v; draw(); });
    } else if (mode === 'frac_app') {
      a = 60;
      slider(p.controls, '乙车速度 v (km/h)', 30, 90, 5, a, v => { a = v; draw(); });
    } else if (mode === 'frac_add') {
      a = 2; b = 3;
      slider(p.controls, '分子 a', 1, 5, 1, a, v => { a = v; draw(); });
      slider(p.controls, '分子 b', 1, 5, 1, b, v => { b = v; draw(); });
    } else if (mode === 'frac_muldiv') {
      a = 2; b = 3;
      slider(p.controls, '分子 a', 1, 6, 1, a, v => { a = v; draw(); });
      slider(p.controls, '分母 b', 1, 6, 1, b, v => { b = v; draw(); });
    } else {
      slider(p.controls, 'x 的个数 a', 1, 6, 1, a, v => { a = v; draw(); });
      slider(p.controls, 'x 的个数 b', 1, 6, 1, b, v => { b = v; draw(); });
    }

    function draw() {
      const { W, H } = p.fit(); const ctx = p.ctx; ctx.clearRect(0, 0, W, H);
      ctx.font = '13px -apple-system,sans-serif'; ctx.fillStyle = '#1e2330';
      if (mode === 'square' || mode === 'diff') {
        const total = 2 * (a + b) + 2;
        const s = Math.min((W - 60) / (a + b), (H - 50) / (a + b));
        const ox = (W - (a + b) * s) / 2, oy = (H - (a + b) * s) / 2 - 6;
        const rect = (x, y, w, h, col, label) => {
          ctx.fillStyle = col; ctx.fillRect(ox + x * s, oy + y * s, w * s, h * s);
          ctx.strokeStyle = 'rgba(30,35,48,.5)'; ctx.lineWidth = 1; ctx.strokeRect(ox + x * s, oy + y * s, w * s, h * s);
          if (label) { ctx.fillStyle = '#1e2330'; ctx.textAlign = 'center'; ctx.fillText(label, ox + (x + w / 2) * s, oy + (y + h / 2) * s + 4); ctx.textAlign = 'start'; }
        };
        if (mode === 'square') {
          rect(0, 0, a, a, 'rgba(196,69,46,.18)', `a²=${fmt(a * a, 2)}`);
          rect(a, 0, b, a, 'rgba(242,193,78,.35)', `ab=${fmt(a * b, 2)}`);
          rect(0, a, a, b, 'rgba(242,193,78,.35)', `ab=${fmt(a * b, 2)}`);
          rect(a, a, b, b, 'rgba(15,110,100,.20)', `b²=${fmt(b * b, 2)}`);
          p.readout.innerHTML = `(a + b)² = a² + 2ab + b² = ${fmt(a * a, 2)} + ${fmt(2 * a * b, 2)} + ${fmt(b * b, 2)} = <b>${fmt((a + b) * (a + b), 2)}</b>（边长为 ${fmt(a + b, 1)} 的大正方形面积）`;
        } else {
          // (a+b)(a-b) 矩形
          const w = a + b, h = a - b;
          const s2 = Math.min((W - 60) / w, (H - 50) / Math.max(1, h));
          const ox2 = (W - w * s2) / 2, oy2 = (H - h * s2) / 2 - 4;
          ctx.strokeStyle = '#1e2330'; ctx.lineWidth = 2; ctx.strokeRect(ox2, oy2, w * s2, h * s2);
          ctx.fillStyle = 'rgba(15,110,100,.12)'; ctx.fillRect(ox2, oy2, w * s2, h * s2);
          ctx.fillStyle = '#1e2330'; ctx.textAlign = 'center';
          ctx.fillText(`a + b = ${fmt(a + b, 1)}`, ox2 + w * s2 / 2, oy2 - 8);
          ctx.save(); ctx.translate(ox2 - 10, oy2 + h * s2 / 2); ctx.rotate(-Math.PI / 2); ctx.fillText(`a − b = ${fmt(a - b, 1)}`, 0, 0); ctx.restore(); ctx.textAlign = 'start';
          p.readout.innerHTML = `(a + b)(a − b) = a² − b² = ${fmt(a * a, 2)} − ${fmt(b * b, 2)} = <b>${fmt(a * a - b * b, 2)}</b>（长 ${fmt(a + b, 1)}、宽 ${fmt(Math.max(0, a - b), 1)} 的矩形面积）`;
        }
      } else if (mode === 'rect') {
        const sw = a + b, sh = cN + dN;
        const s = Math.min((W - 60) / sw, (H - 50) / sh);
        const ox = (W - sw * s) / 2, oy = (H - sh * s) / 2 - 6;
        const cell = (x, y, w, h, col, label) => {
          ctx.fillStyle = col; ctx.fillRect(ox + x * s, oy + y * s, w * s, h * s);
          ctx.strokeStyle = 'rgba(30,35,48,.5)'; ctx.lineWidth = 1; ctx.strokeRect(ox + x * s, oy + y * s, w * s, h * s);
          ctx.fillStyle = '#1e2330'; ctx.textAlign = 'center'; ctx.fillText(label, ox + (x + w / 2) * s, oy + (y + h / 2) * s + 4); ctx.textAlign = 'start';
        };
        cell(0, 0, a, cN, 'rgba(196,69,46,.16)', `ac=${fmt(a * cN, 1)}`);
        cell(a, 0, b, cN, 'rgba(242,193,78,.32)', `bc=${fmt(b * cN, 1)}`);
        cell(0, cN, a, dN, 'rgba(15,110,100,.16)', `ad=${fmt(a * dN, 1)}`);
        cell(a, cN, b, dN, 'rgba(122,79,181,.16)', `bd=${fmt(b * dN, 1)}`);
        p.readout.innerHTML = `(a + b)(c + d) = ac + ad + bc + bd = ${fmt(a * cN, 2)} + ${fmt(a * dN, 2)} + ${fmt(b * cN, 2)} + ${fmt(b * dN, 2)} = <b>${fmt((a + b) * (cN + dN), 2)}</b>`;
      } else if (mode === 'cross') {
        ctx.textAlign = 'center'; ctx.font = '17px -apple-system,sans-serif';
        ctx.fillStyle = '#1e2330';
        ctx.fillText(`x² + (${pp + qq >= 0 ? '' : '−'}${Math.abs(pp + qq)})x + (${pp * qq})`, W / 2, 28);
        ctx.fillStyle = '#c4452e';
        ctx.fillText(`(x + ${pp >= 0 ? pp : '(' + pp + ')'})(x + ${qq >= 0 ? qq : '(' + qq + ')'})`, W / 2, H - 20);
        ctx.font = '15px -apple-system,sans-serif'; ctx.fillStyle = '#0f6e64';
        ctx.fillText('x', W / 2 - 70, H / 2 - 22); ctx.fillText(`+${pp}`, W / 2 - 70, H / 2 + 26);
        ctx.fillStyle = '#7a4fb5';
        ctx.fillText('x', W / 2 + 70, H / 2 - 22); ctx.fillText(`+${qq}`, W / 2 + 70, H / 2 + 26);
        ctx.strokeStyle = 'rgba(30,35,48,.35)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(W / 2 - 54, H / 2 - 20); ctx.lineTo(W / 2 + 54, H / 2 + 24); ctx.moveTo(W / 2 + 54, H / 2 - 20); ctx.lineTo(W / 2 - 54, H / 2 + 24); ctx.stroke();
        ctx.fillStyle = '#1e2330'; ctx.font = '13px -apple-system,sans-serif';
        ctx.fillText(`交叉相乘：x·${qq} + x·${pp} = (${pp + qq})x`, W / 2, H / 2 + 62);
        ctx.textAlign = 'start';
        p.readout.innerHTML = `常数项 ${pp} × ${qq} = ${pp * qq}，一次项系数 ${pp} + ${qq} = ${pp + qq} → 因式分解为 (x + ${pp})(x + ${qq})`;
      } else if (mode === 'frac_eq') {
        const sol = (a + 6) / 2;
        const valid = Math.abs(sol - 2) > 1e-9;
        const aText = a === 0 ? '' : (a > 0 ? ` + ${a}` : ` − ${Math.abs(a)}`);
        const num = 'x' + aText;
        ctx.textAlign = 'center';
        fracText(ctx, W / 2 - 58, 80, num, 'x − 2', '#1e2330', 42);
        ctx.fillStyle = '#1e2330'; ctx.font = '22px -apple-system,sans-serif';
        ctx.fillText('= 3', W / 2 + 22, 88);
        ctx.font = '13px -apple-system,sans-serif'; ctx.fillStyle = '#5b5344';
        ctx.fillText(`去分母：${num} = 3(x − 2)`, W / 2, 142);
        ctx.fillText(`解得：x = ${fmt(sol, 1)}`, W / 2, 166);
        const left = 40, right = W - 40, y = H - 82, X = v => left + (v / 6) * (right - left);
        ctx.strokeStyle = '#8f8470'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke();
        ctx.font = '11px -apple-system,sans-serif'; ctx.fillStyle = '#5b5344';
        for (let i = 0; i <= 6; i++) { const px = X(i); ctx.beginPath(); ctx.moveTo(px, y - 4); ctx.lineTo(px, y + 4); ctx.stroke(); ctx.fillText(String(i), px, y + 20); }
        ctx.strokeStyle = '#c4452e'; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(X(2), y - 26); ctx.lineTo(X(2), y + 8); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#c4452e'; ctx.font = '11px -apple-system,sans-serif'; ctx.fillText('x = 2 时分母为 0', X(2), y - 34);
        ctx.beginPath(); ctx.arc(X(sol), y, 6, 0, Math.PI * 2); ctx.fillStyle = valid ? '#0f6e64' : '#c4452e'; ctx.fill();
        ctx.font = '13px -apple-system,sans-serif'; ctx.fillStyle = valid ? '#0f6e64' : '#c4452e';
        ctx.fillText(valid ? `检验：x − 2 = ${fmt(sol - 2, 1)} ≠ 0，是原方程的解` : '检验：x − 2 = 0，是增根，必须舍去', W / 2, H - 16);
        ctx.textAlign = 'start';
        p.readout.innerHTML = `方程 <b>(${num})/(x − 2) = 3</b>：去分母得 ${num} = 3(x − 2)，解得 x = ${fmt(sol, 1)}。${valid ? '代入原方程，分母 x − 2 ≠ 0，所以是原方程的解。' : '这个 x 使原方程分母为 0，是增根，原方程无解。'}增根是去分母后整式方程的根，不是原分式方程的根。`;
      } else if (mode === 'frac_app') {
        const v = a, bTime = 120 / v, aTime = 120 / (1.2 * v);
        const diff = (bTime - aTime) * 60;
        const maxMin = Math.max(bTime, aTime) * 60 * 1.06;
        ctx.textAlign = 'center'; ctx.font = '13px -apple-system,sans-serif'; ctx.fillStyle = '#1e2330';
        ctx.fillText('A 地 → B 地：120 km　甲车速度是乙车的 1.2 倍', W / 2, 25);
        const x0 = 72, x1 = W - 28, X = minutes => x0 + (minutes / maxMin) * (x1 - x0);
        const rows = [['乙车', bTime * 60, '#0f6e64', 72], ['甲车', aTime * 60, '#c4452e', 128]];
        rows.forEach(([label, minutes, color, yy]) => {
          ctx.fillStyle = '#5b5344'; ctx.font = '12px -apple-system,sans-serif'; ctx.textAlign = 'left';
          ctx.fillText(label, 16, yy + 8);
          ctx.fillStyle = color; roundRect(ctx, x0, yy - 10, Math.max(4, X(minutes) - x0), 20, 6); ctx.fill();
          ctx.fillStyle = '#1e2330'; ctx.font = '12px -apple-system,sans-serif'; ctx.textAlign = 'left';
          ctx.fillText(`${fmt(minutes, 0)} 分钟`, Math.min(X(minutes) + 7, W - 62), yy + 4);
        });
        ctx.textAlign = 'center'; ctx.font = '14px -apple-system,sans-serif'; ctx.fillStyle = Math.abs(diff - 20) < 0.01 ? '#0f6e64' : '#c4452e';
        ctx.fillText(`时间差：${fmt(diff, 1)} 分钟${Math.abs(diff - 20) < 0.01 ? ' · 正好 20 分钟 ✓' : '（要求 20 分钟）'}`, W / 2, 186);
        ctx.fillStyle = '#5b5344'; ctx.font = '13px -apple-system,sans-serif';
        ctx.fillText('列方程：120/v − 120/(1.2v) = 20/60', W / 2, 218);
        ctx.font = '12px -apple-system,sans-serif';
        ctx.fillText('乙车用时 − 甲车用时 = 20 分钟', W / 2, 242);
        ctx.textAlign = 'start';
        p.readout.innerHTML = `乙车 v = ${v} km/h，甲车 1.2v = ${fmt(v * 1.2, 0)} km/h。乙车用时 120/v = ${fmt(bTime * 60, 0)} 分钟，甲车用时 120/(1.2v) = ${fmt(aTime * 60, 0)} 分钟，相差 <b>${fmt(diff, 1)} 分钟</b>。${Math.abs(diff - 20) < 0.01 ? '正好等于 20 分钟，所以 v = 60 km/h 是方程的解。' : '要让时间差等于 20 分钟，继续拖动 v，目标是 v = 60 km/h。'}解分式方程后要检验分母不为 0，并检查速度是否符合题意。`;
      } else if (mode === 'frac_add') {
        ctx.textAlign = 'center';
        fracText(ctx, W / 2 - 78, 78, String(a), 'x', '#1e2330', 32);
        ctx.fillStyle = '#1e2330'; ctx.font = '22px -apple-system,sans-serif';
        ctx.fillText('+', W / 2, 86);
        fracText(ctx, W / 2 + 78, 78, String(b), 'x + 1', '#1e2330', 38);
        ctx.fillStyle = '#c4452e'; ctx.font = '16px -apple-system,sans-serif';
        ctx.fillText(`= [${a}(x + 1) + ${b}x] / [x(x + 1)]`, W / 2, 158);
        ctx.fillText(`= [${a + b}x + ${a}] / [x(x + 1)]`, W / 2, 190);
        ctx.fillStyle = '#0f6e64'; ctx.font = '12px -apple-system,sans-serif';
        ctx.fillText('最简公分母：x(x + 1)　（x ≠ 0，x ≠ −1）', W / 2, 230);
        ctx.textAlign = 'start';
        p.readout.innerHTML = `异分母分式相加，先通分：最简公分母是 x(x + 1)。<b>${a}/x + ${b}/(x + 1) = (${a + b}x + ${a})/[x(x + 1)]</b>。分子相加时不要漏乘：第一项乘 (x + 1)，第二项乘 x；最后看分子能否因式分解再约分。`;
      } else if (mode === 'frac_muldiv') {
        ctx.textAlign = 'center';
        fracText(ctx, W / 2 - 108, 70, String(a), 'x', '#1e2330', 24);
        ctx.fillStyle = '#1e2330'; ctx.font = '20px -apple-system,sans-serif'; ctx.fillText('×', W / 2 - 66, 78);
        fracText(ctx, W / 2 - 24, 70, 'x', String(b), '#1e2330', 24);
        ctx.fillText('=', W / 2 + 22, 78);
        fracText(ctx, W / 2 + 74, 70, String(a), String(b), '#c4452e', 24);
        ctx.fillStyle = '#0f6e64'; ctx.font = '12px -apple-system,sans-serif'; ctx.fillText('分子乘分子，分母乘分母；约去 x', W / 2, 118);
        fracText(ctx, W / 2 - 108, 174, String(a), 'x', '#1e2330', 24);
        ctx.fillStyle = '#1e2330'; ctx.font = '20px -apple-system,sans-serif'; ctx.fillText('÷', W / 2 - 66, 182);
        fracText(ctx, W / 2 - 24, 174, String(b), 'x', '#1e2330', 24);
        ctx.fillText('=', W / 2 + 22, 182);
        fracText(ctx, W / 2 + 74, 174, String(a), String(b), '#c4452e', 24);
        ctx.fillStyle = '#5b5344'; ctx.font = '12px -apple-system,sans-serif'; ctx.fillText('除以一个分式 = 乘它的倒数；再约分', W / 2, 224);
        ctx.textAlign = 'start';
        p.readout.innerHTML = `分式乘法：<b>(${a}/x) × (x/${b}) = ${a}/${b}</b>；分式除法：<b>(${a}/x) ÷ (${b}/x) = (${a}/x) × (x/${b}) = ${a}/${b}</b>。分子分母分别相乘，能约分的先约分；除以一个分式，等于乘它的倒数。`;
      } else if (mode === 'fraction') {
        ctx.textAlign = 'center';
        const frac = (cx, num, den, col) => {
          ctx.fillStyle = col || '#1e2330'; ctx.font = '20px -apple-system,sans-serif';
          ctx.fillText(num, cx, H / 2 - 14);
          ctx.strokeStyle = col || '#1e2330'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(cx - 62, H / 2 + 4); ctx.lineTo(cx + 62, H / 2 + 4); ctx.stroke();
          ctx.fillStyle = col || '#1e2330'; ctx.font = '20px -apple-system,sans-serif';
          ctx.fillText(den, cx, H / 2 + 34);
        };
        frac(W / 2 - 84, `${a}x`, 'x + 1');
        ctx.fillStyle = '#c4452e'; ctx.font = '22px -apple-system,sans-serif';
        ctx.fillText('=', W / 2, H / 2 + 10);
        frac(W / 2 + 84, `${a}x·${b}`, `${b}(x + 1)`, '#c4452e');
        ctx.fillStyle = '#0f6e64'; ctx.font = '12px -apple-system,sans-serif';
        ctx.fillText(`k = ${b}（k ≠ 0）　x ≠ −1`, W / 2, H - 16);
        ctx.textAlign = 'start';
        p.readout.innerHTML = `分式的基本性质：分子、分母同乘（或除以）同一个<b>不等于 0 的整式</b>，分式的值不变。k = ${b} ≠ 0：<br><b>${a}x/(x + 1) = (${a}x·${b})/[${b}(x + 1)]</b>（x ≠ −1，所以 k(x + 1) ≠ 0，分式有意义）`;
      } else {
        // 合并同类项
        const maxN = 8;
        const s = Math.min((W - 40) / 14, 22);
        const y = H / 2 - 20;
        for (let i = 0; i < a; i++) { ctx.fillStyle = '#c4452e'; roundRect(ctx, 20 + i * (s + 3), y, s, s * 0.7, 4); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = '11px sans-serif'; ctx.fillText('x', 20 + i * (s + 3) + s / 2 - 4, y + s * 0.5); }
        for (let i = 0; i < b; i++) { ctx.fillStyle = '#0f6e64'; roundRect(ctx, 20 + (a + i) * (s + 3) + 8, y, s, s * 0.7, 4); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText('x', 20 + (a + i) * (s + 3) + 8 + s / 2 - 4, y + s * 0.5); }
        ctx.fillStyle = '#1e2330'; ctx.font = '17px -apple-system,sans-serif';
        ctx.fillText(`${a}x + ${b}x = (${a} + ${b})x = ${a + b}x`, 20, y + s * 0.7 + 46);
        p.readout.innerHTML = `合并同类项：字母和字母的指数不变，只把系数相加 → ${a}x + ${b}x = <b>${a + b}x</b>`;
      }
    }
    draw();
  }

  /* ---------- 数轴 ---------- */
  function numberline(c, host, inf) {
    const mode = inf && inf.mode || 'basic';
    const p = panel(host, 230);
    let x = 3, boundary = 2, dir = '>';
    if (mode === 'basic') slider(p.controls, '数字 x', -8, 8, 0.5, x, v => { x = v; draw(); });
    else {
      const seg = document.createElement('div'); seg.className = 'lab-seg';
      ['>', '≥', '<', '≤'].forEach(v => { const b = document.createElement('button'); b.textContent = 'x ' + v + ' a'; if (v === '>') b.classList.add('on'); b.onclick = () => { seg.querySelectorAll('button').forEach(z => z.classList.remove('on')); b.classList.add('on'); dir = v; draw(); }; seg.appendChild(b); });
      p.controls.appendChild(seg);
      slider(p.controls, '边界 a', -6, 6, 0.5, boundary, v => { boundary = v; draw(); });
    }
    function draw() {
      const { W, H } = p.fit(); const ctx = p.ctx; ctx.clearRect(0, 0, W, H);
      const m = 24; const X = v => m + (v + 8) / 16 * (W - 2 * m); const y = H / 2;
      ctx.strokeStyle = '#1e2330'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(m, y); ctx.lineTo(W - m, y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W - m, y); ctx.lineTo(W - m - 8, y - 4); ctx.lineTo(W - m - 8, y + 4); ctx.closePath(); ctx.fillStyle = '#1e2330'; ctx.fill();
      ctx.font = '11px -apple-system,sans-serif'; ctx.fillStyle = '#5b5344'; ctx.textAlign = 'center';
      for (let i = -8; i <= 8; i += 2) { const px = X(i); ctx.beginPath(); ctx.moveTo(px, y - 4); ctx.lineTo(px, y + 4); ctx.stroke(); ctx.fillText(String(i), px, y + 18); }
      ctx.textAlign = 'start';
      if (mode === 'basic') {
        const pt = (v, col, lab, dy) => { const px = X(v); ctx.beginPath(); ctx.arc(px, y, 5, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); ctx.fillStyle = col; ctx.fillText(lab, px - 10, y + dy); };
        pt(x, '#c4452e', `x=${fmt(x, 1)}`, -12);
        pt(-x, '#0f6e64', `−x=${fmt(-x, 1)}`, 34);
        pt(Math.abs(x), '#7a4fb5', `|x|=${fmt(Math.abs(x), 1)}`, -34);
        ctx.strokeStyle = '#7a4fb5'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X(0), y); ctx.lineTo(X(x), y); ctx.stroke();
        p.readout.innerHTML = `x = ${fmt(x, 1)} → 相反数 −x = ${fmt(-x, 1)}；绝对值 |x| = ${fmt(Math.abs(x), 1)}（到原点的距离）；在数轴上，右边的数总比左边的大`;
      } else {
        const bx = X(boundary);
        const right = dir[0] === '>';
        ctx.strokeStyle = '#c4452e'; ctx.lineWidth = 3; ctx.beginPath();
        if (right) { ctx.moveTo(bx, y); ctx.lineTo(W - m, y); } else { ctx.moveTo(bx, y); ctx.lineTo(m, y); }
        ctx.stroke();
        ctx.beginPath(); ctx.arc(bx, y, 6, 0, Math.PI * 2);
        if (dir === '>' || dir === '<') { ctx.fillStyle = '#fffdf8'; ctx.fill(); ctx.strokeStyle = '#c4452e'; ctx.lineWidth = 2; ctx.stroke(); }
        else { ctx.fillStyle = '#c4452e'; ctx.fill(); }
        ctx.fillStyle = '#c4452e'; ctx.font = '13px -apple-system,sans-serif';
        ctx.fillText(`x ${dir} ${fmt(boundary, 1)}`, bx + (right ? 8 : -86), y - 16);
        p.readout.innerHTML = `不等式 x ${dir} ${fmt(boundary, 1)} 的解集：数轴上${right ? '边界右边' : '边界左边'}的部分；${dir === '>' || dir === '<' ? '不含等号 → 边界空心点' : '含等号 → 边界实心点'}。不等式两边同乘/除以负数要变号。`;
      }
    }
    draw();
  }

  /* ---------- 一元一次方程 · 天平 ---------- */
  function equation(c, host) {
    const p = panel(host, 240);
    let a = 2, b = 3, cc = 11, step = 0;
    const sa = slider(p.controls, '系数 a', 1, 5, 1, a, v => { a = v; step = 0; draw(); });
    slider(p.controls, '常数 b', -5, 5, 1, b, v => { b = v; step = 0; draw(); });
    slider(p.controls, '右边 c', -8, 8, 1, cc, v => { cc = v; step = 0; draw(); });
    const btn = document.createElement('button'); btn.className = 'btn ghost small'; btn.style.marginTop = '8px'; btn.textContent = '下一步 →';
    btn.onclick = () => { step = Math.min(2, step + 1); draw(); };
    p.controls.appendChild(btn);
    function draw() {
      const { W, H } = p.fit(); const ctx = p.ctx; ctx.clearRect(0, 0, W, H);
      const cy = H * 0.4;
      // 天平
      ctx.strokeStyle = '#1e2330'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(W / 2, cy); ctx.lineTo(W / 2, H - 24); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W / 2 - 26, H - 24); ctx.lineTo(W / 2 + 26, H - 24); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W / 2 - 90, cy); ctx.lineTo(W / 2 + 90, cy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W / 2 - 90, cy); ctx.lineTo(W / 2 - 90, cy + 22); ctx.moveTo(W / 2 + 90, cy); ctx.lineTo(W / 2 + 90, cy + 22); ctx.stroke();
      ctx.font = '13px -apple-system,sans-serif'; ctx.fillStyle = '#1e2330'; ctx.textAlign = 'center';
      const left = step === 0 ? `${a}x + ${b}` : (step === 1 ? `${a}x` : 'x');
      const right = step === 0 ? `${cc}` : (step === 1 ? `${cc - b}` : `${fmt((cc - b) / a, 2)}`);
      ctx.fillText(left, W / 2 - 90, cy - 12);
      ctx.fillText(right, W / 2 + 90, cy - 12);
      ctx.textAlign = 'start';
      let txt = '';
      if (step === 0) txt = `方程：${a}x + ${b} = ${cc}。像天平一样，两边同时做相同运算，天平保持平衡。点「下一步」两边同${b >= 0 ? '减' : '加'} ${Math.abs(b)}。`;
      else if (step === 1) txt = `两边同时${b >= 0 ? '减' : '加'} ${Math.abs(b)} → ${a}x = ${cc - b}。下一步两边同时除以 ${a}。`;
      else txt = `两边同时除以 ${a} → x = (${cc} − ${b}) ÷ ${a} = <b>${fmt((cc - b) / a, 2)}</b>`;
      p.readout.innerHTML = txt;
    }
    draw();
  }

  /* ---------- 相交线与平行线 ---------- */
  function parallel(c, host) {
    const p = panel(host, 280);
    let ang = 58;
    let pick = /内错角/.test(c.name || '') ? 'alt' : (/同旁内角/.test(c.name || '') ? 'same' : 'corr');
    const seg = document.createElement('div'); seg.className = 'lab-seg';
    [['同位角', 'corr'], ['内错角', 'alt'], ['同旁内角', 'same']].forEach(([lab, v]) => {
      const b = document.createElement('button'); b.textContent = lab; if (v === pick) b.classList.add('on');
      b.onclick = () => { seg.querySelectorAll('button').forEach(z => z.classList.remove('on')); b.classList.add('on'); pick = v; draw(); };
      seg.appendChild(b);
    });
    p.controls.appendChild(seg);
    slider(p.controls, '截线角度 θ', 25, 155, 1, ang, v => { ang = v; draw(); });
    function draw() {
      const { W, H } = p.fit(); const ctx = p.ctx; ctx.clearRect(0, 0, W, H);
      const y1 = H * 0.30, y2 = H * 0.68, cx = W / 2, cy = (y1 + y2) / 2;
      // 两条平行线
      ctx.strokeStyle = '#1e2330'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(20, y1); ctx.lineTo(W - 20, y1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(20, y2); ctx.lineTo(W - 20, y2); ctx.stroke();
      // 截线：方向角 θ（0° 向右、90° 向下）
      const th = ang * Math.PI / 180, ux = Math.cos(th), uy = Math.sin(th);
      const t1 = (y1 - cy) / uy, t2 = (y2 - cy) / uy;
      const x1 = cx + ux * t1, x2 = cx + ux * t2;
      const ext = Math.min((H * 0.42) / Math.max(0.25, uy), 260);
      ctx.strokeStyle = '#c4452e'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx - ux * ext, cy - uy * ext); ctx.lineTo(cx + ux * ext, cy + uy * ext); ctx.stroke();
      // 画角弧（从 a0 顺时针到 a1），标签放在角平分线方向
      const mark = (px, py, a0, a1, col, lab) => {
        ctx.beginPath(); ctx.arc(px, py, 25, a0, a1); ctx.strokeStyle = col; ctx.lineWidth = 2.6; ctx.stroke();
        const mid = (a0 + a1) / 2;
        ctx.fillStyle = col; ctx.font = '12px -apple-system,sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(lab, px + Math.cos(mid) * 40, py + Math.sin(mid) * 40 + 4); ctx.textAlign = 'start';
      };
      const up = th + Math.PI; // 向上方射线（-u）的方向角，范围 180°~360°
      if (pick === 'corr') {
        // 同位角：两个交点都在右上方那一块
        mark(x1, y1, up, Math.PI * 2, '#0f6e64', '∠1');
        mark(x2, y2, up, Math.PI * 2, '#0f6e64', '∠2');
        ctx.fillStyle = '#0f6e64'; ctx.font = '13px -apple-system,sans-serif'; ctx.fillText('同位角相等：∠1 = ∠2', 20, H - 12);
      } else if (pick === 'alt') {
        // 内错角：上交点左下方 + 下交点右上方
        mark(x1, y1, th, Math.PI, '#7a4fb5', '∠1');
        mark(x2, y2, up, Math.PI * 2, '#7a4fb5', '∠2');
        ctx.fillStyle = '#7a4fb5'; ctx.font = '13px -apple-system,sans-serif'; ctx.fillText('内错角相等：∠1 = ∠2', 20, H - 12);
      } else {
        // 同旁内角：上交点左下方 + 下交点左上方
        mark(x1, y1, th, Math.PI, '#d98a2b', '∠1');
        mark(x2, y2, Math.PI, up, '#d98a2b', '∠2');
        ctx.fillStyle = '#b06f0f'; ctx.font = '13px -apple-system,sans-serif'; ctx.fillText('同旁内角互补：∠1 + ∠2 = 180°', 20, H - 12);
      }
      ctx.fillStyle = '#1e2330'; ctx.font = '12px -apple-system,sans-serif';
      ctx.fillText('两直线平行', 24, y1 - 8); ctx.fillText('两直线平行', 24, y2 - 8);
      const d1 = Math.round(180 - ang), d2 = pick === 'same' ? Math.round(ang) : d1;
      p.readout.innerHTML = pick === 'same'
        ? `截线 θ = ${fmt(ang, 0)}°。两直线平行时同旁内角互补：∠1 = ${d1}°，∠2 = ${d2}°，∠1 + ∠2 = 180°。`
        : `截线 θ = ${fmt(ang, 0)}°。两直线平行时${pick === 'corr' ? '同位角' : '内错角'}相等：∠1 = ∠2 = ${d1}°。`;
    }
    draw();
  }

  /* ---------- 平行四边形 ---------- */
  function parallelogram(c, host) {
    const p = panel(host, 280);
    let base = 4, height = 2.5, shear = 1.2;
    slider(p.controls, '底 b', 1.5, 6, 0.25, base, v => { base = v; draw(); });
    slider(p.controls, '高 h', 0.5, 4, 0.25, height, v => { height = v; draw(); });
    slider(p.controls, '倾斜', -2, 2, 0.25, shear, v => { shear = v; draw(); });
    function draw() {
      const { W, H } = p.fit(); const ctx = p.ctx; ctx.clearRect(0, 0, W, H);
      const ptsM = [{ x: 0, y: 0 }, { x: base, y: 0 }, { x: base + shear, y: height }, { x: shear, y: height }];
      const minx = Math.min(0, shear), maxx = Math.max(base, base + shear);
      const s = Math.min((W - 60) / (maxx - minx), (H - 60) / height);
      const ox = (W - (maxx - minx) * s) / 2 - minx * s, oy = H - (H - height * s) / 2;
      const T = q => ({ x: ox + q.x * s, y: oy - q.y * s });
      const P = ptsM.map(T);
      ctx.beginPath(); P.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.closePath();
      ctx.fillStyle = 'rgba(15,110,100,.10)'; ctx.fill(); ctx.strokeStyle = '#1e2330'; ctx.lineWidth = 2; ctx.stroke();
      // 对角线
      ctx.strokeStyle = 'rgba(196,69,46,.7)'; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(P[0].x, P[0].y); ctx.lineTo(P[2].x, P[2].y); ctx.moveTo(P[1].x, P[1].y); ctx.lineTo(P[3].x, P[3].y); ctx.stroke(); ctx.setLineDash([]);
      const mid = { x: (P[0].x + P[2].x) / 2, y: (P[0].y + P[2].y) / 2 };
      ctx.beginPath(); ctx.arc(mid.x, mid.y, 4, 0, Math.PI * 2); ctx.fillStyle = '#c4452e'; ctx.fill();
      ctx.fillStyle = '#1e2330'; ctx.font = '12px sans-serif';
      ctx.fillText(`底 = ${fmt(base, 2)} · 高 = ${fmt(height, 2)}`, 16, 20);
      ctx.fillText(`面积 = 底 × 高 = ${fmt(base * height, 2)}`, 16, 38);
      ctx.fillStyle = '#c4452e'; ctx.fillText('对角线互相平分', mid.x + 8, mid.y + 4);
      p.readout.innerHTML = `对边平行且相等；对角相等；对角线互相平分。面积 S = 底 × 高 = ${fmt(base, 2)} × ${fmt(height, 2)} = <b>${fmt(base * height, 2)}</b>（拉动「倾斜」不会改变面积）`;
    }
    draw();
  }

  /* ---------- 轴对称 / 旋转 / 位似缩放 ---------- */
  function transform(c, host, inf) {
    const mode = inf && inf.mode || 'rotate';
    const p = panel(host, 290);
    let deg = 90, k = 1.5, axis = 'x';
    if (mode === 'rotate') slider(p.controls, '旋转角度', 0, 360, 5, deg, v => { deg = v; draw(); });
    else if (mode === 'scale') slider(p.controls, '缩放比 k', 0.5, 2.5, 0.1, k, v => { k = v; draw(); });
    else {
      const seg = document.createElement('div'); seg.className = 'lab-seg';
      [['关于 x 轴', 'x'], ['关于 y 轴', 'y'], ['关于原点', 'o']].forEach(([lab, v]) => { const b = document.createElement('button'); b.textContent = lab; if (v === 'x') b.classList.add('on'); b.onclick = () => { seg.querySelectorAll('button').forEach(z => z.classList.remove('on')); b.classList.add('on'); axis = v; draw(); }; seg.appendChild(b); });
      p.controls.appendChild(seg);
    }
    const orig = [{ x: 1, y: 1 }, { x: 3, y: 1 }, { x: 1.5, y: 2.5 }];
    function draw() {
      const { W, H } = p.fit(); const ctx = p.ctx; ctx.clearRect(0, 0, W, H);
      const xr = [-6, 6], yr = [-6, 6], m = 22;
      const map = (x, y) => ({ x: m + (x - xr[0]) / (xr[1] - xr[0]) * (W - 2 * m), y: H - m - (y - yr[0]) / (yr[1] - yr[0]) * (H - 2 * m) });
      axes(ctx, W, H, xr[0], xr[1], yr[0], yr[1], map);
      const rad = deg * Math.PI / 180;
      let tr;
      if (mode === 'rotate') tr = q => ({ x: q.x * Math.cos(rad) - q.y * Math.sin(rad), y: q.x * Math.sin(rad) + q.y * Math.cos(rad) });
      else if (mode === 'scale') tr = q => ({ x: q.x * k, y: q.y * k });
      else if (axis === 'x') tr = q => ({ x: q.x, y: -q.y });
      else if (axis === 'y') tr = q => ({ x: -q.x, y: q.y });
      else tr = q => ({ x: -q.x, y: -q.y });
      const poly = (pts, col, fill, dash) => {
        ctx.beginPath(); pts.forEach((q, i) => { const s = map(q.x, q.y); i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y); }); ctx.closePath();
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        ctx.strokeStyle = col; ctx.lineWidth = 2; if (dash) ctx.setLineDash([5, 4]); ctx.stroke(); ctx.setLineDash([]);
      };
      poly(orig, '#1e2330', 'rgba(30,35,48,.06)', false);
      poly(orig.map(tr), '#c4452e', 'rgba(196,69,46,.12)', false);
      const a0 = map(orig[0].x, orig[0].y), a1 = tr(orig[0]); const a1p = map(a1.x, a1.y);
      ctx.beginPath(); ctx.arc(a0.x, a0.y, 3.5, 0, Math.PI * 2); ctx.fillStyle = '#1e2330'; ctx.fill();
      ctx.beginPath(); ctx.arc(a1p.x, a1p.y, 3.5, 0, Math.PI * 2); ctx.fillStyle = '#c4452e'; ctx.fill();
      ctx.fillStyle = '#1e2330'; ctx.font = '12px sans-serif'; ctx.fillText(`A(${fmt(orig[0].x, 1)}, ${fmt(orig[0].y, 1)})`, a0.x + 6, a0.y - 6);
      ctx.fillStyle = '#c4452e'; ctx.fillText(`A′(${fmt(a1.x, 2)}, ${fmt(a1.y, 2)})`, a1p.x + 6, a1p.y - 6);
      let txt = '';
      if (mode === 'rotate') txt = `绕原点旋转 ${deg}°：对应点到原点的距离不变，对应角相等，图形形状大小不变。A(1,1) → A′(${fmt(a1.x, 2)}, ${fmt(a1.y, 2)})`;
      else if (mode === 'scale') txt = `位似缩放 k = ${fmt(k, 1)}：对应边之比 = ${fmt(k, 1)}，面积之比 = k² = ${fmt(k * k, 2)}；对应角不变。`;
      else txt = `轴对称：对应点到对称轴的距离相等，连线被对称轴垂直平分。${axis === 'x' ? '关于 x 轴对称：横坐标不变，纵坐标变相反数' : axis === 'y' ? '关于 y 轴对称：纵坐标不变，横坐标变相反数' : '关于原点对称：横纵坐标都变相反数'}。`;
      p.readout.innerHTML = txt;
    }
    draw();
  }

  /* ---------- 概率 ---------- */
  function probability(c, host) {
    const p = panel(host, 240);
    let heads = 0, tails = 0;
    const btn = document.createElement('button'); btn.className = 'btn primary small'; btn.textContent = '投 100 次硬币';
    const reset = document.createElement('button'); reset.className = 'btn ghost small'; reset.textContent = '清零'; reset.style.marginLeft = '8px';
    btn.onclick = () => { for (let i = 0; i < 100; i++) (Math.random() < 0.5 ? heads++ : tails++); draw(); };
    reset.onclick = () => { heads = tails = 0; draw(); };
    p.controls.appendChild(btn); p.controls.appendChild(reset);
    function draw() {
      const { W, H } = p.fit(); const ctx = p.ctx; ctx.clearRect(0, 0, W, H);
      const total = heads + tails;
      const bars = [['正面', heads, '#c4452e'], ['反面', tails, '#0f6e64']];
      const maxN = Math.max(total, 20);
      bars.forEach(([lab, n, col], i) => {
        const x = 60 + i * 150, w = 70, h = (H - 70) * n / maxN;
        ctx.fillStyle = col; roundRect(ctx, x, H - 40 - h, w, h, 6); ctx.fill();
        ctx.fillStyle = '#1e2330'; ctx.font = '13px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(lab, x + w / 2, H - 20); ctx.fillText(String(n), x + w / 2, H - 46 - h - 8);
      });
      ctx.fillStyle = '#6b6355'; ctx.font = '12px sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(`总次数 ${total}`, 20, 22);
      const fh = total ? heads / total : 0;
      p.readout.innerHTML = total ? `正面频率 = ${heads}/${total} ≈ <b>${fmt(fh, 3)}</b>，反面 ≈ <b>${fmt(1 - fh, 3)}</b>。理论概率都是 1/2；次数越多，频率越接近 0.5。事件概率 = 该事件包含的结果数 ÷ 所有等可能结果总数。` : `点「投 100 次」试试：硬币正反面的理论概率都是 1/2，看看实验频率怎样逼近它。`;
    }
    draw();
  }

  /* ---------- 统计图表 ---------- */
  function stats(c, host) {
    const p = panel(host, 240);
    let data = [4, 6, 5, 7, 5];
    data.forEach((v, i) => slider(p.controls, `数据 ${i + 1}`, 1, 10, 1, v, val => { data[i] = val; draw(); }));
    function draw() {
      const { W, H } = p.fit(); const ctx = p.ctx; ctx.clearRect(0, 0, W, H);
      const m = 24, bw = (W - 2 * m) / data.length * 0.6, gap = (W - 2 * m) / data.length;
      data.forEach((v, i) => {
        const h = (H - 80) * v / 10; const x = m + gap * i + (gap - bw) / 2;
        ctx.fillStyle = '#0f6e64'; roundRect(ctx, x, H - 46 - h, bw, h, 5); ctx.fill();
        ctx.fillStyle = '#1e2330'; ctx.font = '12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(String(v), x + bw / 2, H - 52 - h);
        ctx.fillText(String(i + 1), x + bw / 2, H - 24);
      });
      ctx.textAlign = 'left';
      const sorted = [...data].sort((a, b) => a - b); const n = sorted.length;
      const mean = data.reduce((a, b) => a + b, 0) / n;
      const median = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
      const cnt = {}; data.forEach(v => cnt[v] = (cnt[v] || 0) + 1);
      let mode = [], mx = 0; Object.entries(cnt).forEach(([v, k]) => { if (k > mx) { mx = k; mode = [v]; } else if (k === mx) mode.push(v); });
      p.readout.innerHTML = `平均数 = ${fmt(mean, 2)} · 中位数 = ${fmt(median, 2)} · 众数 = ${mode.join('、')}（出现 ${mx} 次）· 拖动条形可以改数据看它们怎么变`;
    }
    draw();
  }

  /* ---------- 二次根式 ---------- */
  function radical(c, host) {
    const p = panel(host, 180);
    let n = 8;
    slider(p.controls, '被开方数 n', 2, 200, 1, n, v => { n = Math.round(v); draw(); });
    function draw() {
      const { W, H } = p.fit(); const ctx = p.ctx; ctx.clearRect(0, 0, W, H);
      let outer = 1, inner = n;
      for (let d = Math.floor(Math.sqrt(inner)); d >= 2; d--) { if (inner % (d * d) === 0) { outer = d; inner = inner / (d * d); break; } }
      // 尝试继续提取
      let out2 = 1, inn = n;
      for (let d = 2; d * d <= inn; d++) { while (inn % (d * d) === 0) { out2 *= d; inn /= d * d; } }
      outer = out2; inner = inn;
      ctx.fillStyle = '#1e2330'; ctx.font = '24px -apple-system,sans-serif'; ctx.textAlign = 'center';
      const sim = inner === 1 ? `${outer}` : `${outer > 1 ? outer : ''}√${inner}`;
      ctx.fillText(`√${n} = ${sim}`, W / 2, H / 2 - 6);
      ctx.font = '13px -apple-system,sans-serif'; ctx.fillStyle = '#6b6355';
      ctx.fillText(`√${n} ≈ ${fmt(Math.sqrt(n), 3)} · ${n} = ${outer * outer} × ${inner}（把完全平方数开出来）`, W / 2, H / 2 + 26);
      ctx.textAlign = 'start';
      p.readout.innerHTML = `√a · √b = √(ab)（a,b ≥ 0）；√(a²) = |a|。化简结果：<b>√${n} = ${sim}</b>`;
    }
    draw();
  }

  /* ---------- 通用：2D 思维导图 / 分步卡（文字类概念） ---------- */
  function steps(c, host) {
    const D = window.CUOTI || { questions: [], concepts: [] };
    host.innerHTML = '';
    const wrap = document.createElement('div'); wrap.className = 'steps-lab';
    const chain = [];
    let cur = c; const seen = new Set();
    while (cur && !seen.has(cur.id) && chain.length < 4) { seen.add(cur.id); chain.push(cur); cur = (cur.prereq || []).map(id => D.concepts.find(x => x.id === id)).find(Boolean); }
    const mkNode = (html, cls) => { const d = document.createElement('div'); d.className = 'sl-node ' + (cls || ''); d.innerHTML = html; return d; };
    const arrow = () => { const a = document.createElement('div'); a.className = 'sl-arrow'; a.textContent = '↓'; return a; };
    if (chain.length > 1) {
      const t = document.createElement('div'); t.className = 'sl-title'; t.textContent = '前置概念（先懂这些）'; wrap.appendChild(t);
      chain.slice().reverse().forEach((n, i) => { if (i) wrap.appendChild(arrow()); const last = i === chain.length - 1; wrap.appendChild(mkNode(`<b>${n.name}</b><span>${n.ref || ''}</span>`, last ? 'root' : '')); });
    }
    const qs = D.questions.filter(q => Object.keys(q.concepts || {}).some(id => id === c.id)).slice(0, 2);
    if (qs.length) {
      const t = document.createElement('div'); t.className = 'sl-title'; t.textContent = '解题思路（点开一步步看）'; wrap.appendChild(t);
      qs.forEach((q, qi) => {
        const card = document.createElement('div'); card.className = 'sl-card';
        const head = document.createElement('button'); head.className = 'sl-card-head'; head.innerHTML = `<span>例 ${qi + 1} · ${q.stem}</span><i>展开 ▾</i>`;
        const body = document.createElement('div'); body.className = 'sl-card-body';
        body.innerHTML = `<div class="sl-line"><b>答案：</b>${q.answer}</div><div class="sl-line"><b>思路：</b>${q.explain || '先圈出题目条件，再对应该用哪个公式/性质。'}</div><div class="sl-line"><b>检查：</b>把结果代回题目条件验一遍，看是否满足。</div>`;
        head.onclick = () => { card.classList.toggle('open'); head.querySelector('i').textContent = card.classList.contains('open') ? '收起 ▴' : '展开 ▾'; };
        card.appendChild(head); card.appendChild(body); wrap.appendChild(card);
      });
    }
    const t2 = document.createElement('div'); t2.className = 'sl-title'; t2.textContent = '一句话记住'; wrap.appendChild(t2);
    wrap.appendChild(mkNode(`<b>${c.name}</b><span>${c.desc || ''}（${c.ref || ''}）</span>`, 'tip'));
    host.appendChild(wrap);
  }

  /* ---------- 对外入口 ---------- */
  const MAP = { pyth: pyth, solid: solid, triangle: triangle, congruence: congruence, similar: similar, circle: circle, coordinate: coordinate, function: functionLab, quadratic: quadraticLab, trig: trig, algebra: algebra, numberline: numberline, equation: equation, parallel: parallel, parallelogram: parallelogram, transform: transform, probability: probability, stats: stats, radical: radical, steps: steps };
  L.info = info;
  L.mount = function (concept, host) {
    const inf = info(concept);
    const fn = MAP[inf.kind] || steps;
    try { fn(concept, host, inf); } catch (e) { console.error('lab mount error', e); host.innerHTML = '<div class="lab-readout">模型加载失败，稍后再试</div>'; }
    return inf;
  };
})();
