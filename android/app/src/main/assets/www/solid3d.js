/* 错题溯源 · 3D 几何实验室（Three.js） */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const S = 0.26; // 1 cm -> 世界单位
const SHAPES = [
  ['cuboid', '长方体'], ['cube', '正方体'], ['cylinder', '圆柱'], ['cone', '圆锥'], ['sphere', '球']
];
const COLOR = { cuboid: 0x1f7a70, cube: 0x246b8a, cylinder: 0xc4452e, cone: 0xb8802f, sphere: 0x6b4fa0 };

function makeLabel(text) {
  const c = document.createElement('canvas');
  const dpr = 2; c.width = 320 * dpr; c.height = 96 * dpr;
  const ctx = c.getContext('2d'); ctx.scale(dpr, dpr);
  const w = 300, h = 76, r = 24;
  ctx.fillStyle = 'rgba(255,253,248,.94)';
  ctx.strokeStyle = 'rgba(196,180,152,.9)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(10 + r, 10); ctx.arcTo(10 + w, 10, 10 + w, 10 + h, r); ctx.arcTo(10 + w, 10 + h, 10, 10 + h, r); ctx.arcTo(10, 10 + h, 10, 10, r); ctx.arcTo(10, 10, 10 + w, 10, r); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#1e2330'; ctx.font = '600 42px -apple-system, "PingFang SC", "Noto Sans SC", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 170, 50);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
  const sp = new THREE.Sprite(mat); sp.renderOrder = 20;
  sp.scale.set(0.94, 0.28, 1);
  return sp;
}

export function mountSolid(host) {
  host.innerHTML = `
    <div class="s3-stage">
      <canvas class="s3-canvas"></canvas>
      <div class="s3-hud">拖动旋转 · 双指缩放</div>
      <div class="s3-float">
        <button data-act="reset" title="重置">↺</button>
        <button data-act="auto" title="自动旋转" class="on">⟳</button>
        <button data-act="xray" title="透视">◐</button>
        <button data-act="views" title="三视图">▦</button>
      </div>
      <div class="s3-tv" hidden></div>
    </div>
    <div class="lab-seg s3-shapes"></div>
    <div class="s3-dims"></div>
    <div class="lab-seg s3-views">
      <button data-view="iso" class="on">斜着看</button>
      <button data-view="front">正面</button>
      <button data-view="top">上面</button>
      <button data-view="side">侧面</button>
    </div>
    <div class="lab-readout"></div>`;

  const stage = host.querySelector('.s3-stage');
  const canvas = host.querySelector('.s3-canvas');
  const shapeBar = host.querySelector('.s3-shapes');
  const dimBox = host.querySelector('.s3-dims');
  const viewBar = host.querySelector('.s3-views');
  const readout = host.querySelector('.lab-readout');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.8;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(3.0, 3.32, 4.27);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.075;
  controls.enablePan = false;
  controls.minDistance = 3.0; controls.maxDistance = 11;
  controls.minPolarAngle = 0.12; controls.maxPolarAngle = Math.PI * 0.54;
  controls.autoRotate = true; controls.autoRotateSpeed = 0.85;
  controls.zoomSpeed = 0.8; controls.rotateSpeed = 0.78;
  controls.target.set(0, 0.9, 0);

  // 灯光
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8c7a8, 0.5));
  const key = new THREE.DirectionalLight(0xfff2dd, 2.3);
  key.position.set(4.5, 7.5, 5.5); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -4; key.shadow.camera.right = 4; key.shadow.camera.top = 4; key.shadow.camera.bottom = -4;
  key.shadow.camera.near = 1; key.shadow.camera.far = 20;
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 5;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xcfe0ff, 1.0);
  rim.position.set(-5, 3.5, -4.5); scene.add(rim);
  const fill = new THREE.DirectionalLight(0xffe6c2, 0.45);
  fill.position.set(-2, 1.5, 6); scene.add(fill);

  // 地面（只收阴影）+ 装饰圆环
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: 0.17, color: 0x3a2a15 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.42, 1.445, 96), new THREE.MeshBasicMaterial({ color: 0xbca98a, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.003; scene.add(ring);

  const material = new THREE.MeshPhysicalMaterial({
    color: COLOR.cuboid, roughness: 0.34, metalness: 0.04, clearcoat: 0.55, clearcoatRoughness: 0.28,
    envMapIntensity: 1.0, flatShading: false
  });
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x1e2330, transparent: true, opacity: 0.16 });

  const group = new THREE.Group(); scene.add(group);
  const labelGroup = new THREE.Group(); scene.add(labelGroup);

  let shape = 'cuboid';
  let dims = { a: 4, b: 2.5, h: 3, r: 2 };
  let xray = false, autoOn = true;
  let mesh = null, edges = null, lastCy = 0.9;
  let tween = null, popStart = 0;

  function disposeObj(o) {
    if (!o) return;
    o.traverse(x => {
      if (x.geometry) x.geometry.dispose();
      if (x.material && x.material.map) { x.material.map.dispose(); x.material.dispose(); }
    });
  }

  function clearLabels() {
    while (labelGroup.children.length) {
      const s = labelGroup.children.pop();
      s.material.map && s.material.map.dispose(); s.material.dispose();
    }
  }
  function addLabel(text, x, y, z) {
    const s = makeLabel(text); s.position.set(x, y, z); labelGroup.add(s);
  }

  function build() {
    if (mesh) { group.remove(mesh); disposeObj(mesh); mesh = null; }
    if (edges) { group.remove(edges); disposeObj(edges); edges = null; }
    clearLabels();
    let geo, W = 0, Hh = 0, D = 0, cy = 0;
    const col = COLOR[shape];
    material.color.setHex(col);
    if (shape === 'cuboid' || shape === 'cube') {
      const a = dims.a, b = shape === 'cube' ? dims.a : dims.b, h = shape === 'cube' ? dims.a : dims.h;
      W = a * S; D = b * S; Hh = h * S;
      const rad = Math.min(0.085, W * 0.16, Hh * 0.16, D * 0.16);
      geo = new RoundedBoxGeometry(W, Hh, D, 4, Math.max(0.012, rad));
      group.position.y = Hh / 2; cy = Hh / 2;
      addLabel(`a = ${fmt(a)}`, 0, 0.14, D / 2 + 0.30);
      if (shape === 'cuboid') {
        addLabel(`b = ${fmt(b)}`, W / 2 + 0.34, 0.14, 0);
        addLabel(`h = ${fmt(h)}`, W / 2 + 0.28, Hh * 0.56, D / 2 + 0.05);
      } else addLabel(`a = ${fmt(a)}`, W / 2 + 0.30, Hh * 0.56, D / 2 + 0.05);
    } else if (shape === 'cylinder' || shape === 'cone') {
      const r = dims.r * S, h = dims.h * S; W = r * 2; D = r * 2; Hh = h;
      geo = shape === 'cylinder' ? new THREE.CylinderGeometry(r, r, h, 96, 1, false) : new THREE.ConeGeometry(r, h, 96, 1, false);
      group.position.y = h / 2; cy = h / 2;
      addLabel(`r = ${fmt(dims.r)}`, r * 0.72, h + 0.14, r * 0.72);
      addLabel(`h = ${fmt(dims.h)}`, r + 0.36, h * 0.52, 0);
    } else {
      const r = dims.r * S; W = r * 2; D = r * 2; Hh = r * 2;
      geo = new THREE.SphereGeometry(r, 72, 48);
      group.position.y = r; cy = r;
      addLabel(`r = ${fmt(dims.r)}`, r * 0.78, r * 1.28, r * 0.78);
    }
    mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = true; mesh.receiveShadow = false;
    group.add(mesh);
    edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 28), edgeMat);
    group.add(edges);
    group.position.y = cy;
    // 调整底座环与相机目标
    const R = Math.max(W, D) * 0.62 + 0.42;
    ring.scale.setScalar(Math.max(0.75, R / 1.435));
    const dcy = cy - lastCy;
    controls.target.y = cy;
    camera.position.y += dcy;
    lastCy = cy;
    updateReadout();
  }

  function updateThreeViews() {
    const box = host.querySelector('.s3-tv');
    if (!box || box.hidden) return;
    const { a, b, h, r } = dims;
    const W = 120, H = 80, P = 8;
    const rect = (w, hh) => { const s = Math.min((W - 2 * P) / w, (H - 2 * P) / hh); const rw = w * s, rh = hh * s; return `<rect x="${(W - rw) / 2}" y="${(H - rh) / 2}" width="${rw}" height="${rh}" rx="2"/>`; };
    const circle = (d) => { const rad = Math.min(W - 2 * P, H - 2 * P) / 2; return `<circle cx="${W / 2}" cy="${H / 2}" r="${rad}"/>`; };
    const tri = (base, hh) => { const s = Math.min((W - 2 * P) / base, (H - 2 * P) / hh); const bw = base * s, th = hh * s; return `<polygon points="${(W - bw) / 2},${(H + th) / 2} ${(W + bw) / 2},${(H + th) / 2} ${W / 2},${(H - th) / 2}"/>`; };
    let front, top, side;
    if (shape === 'cuboid' || shape === 'cube') { const bb = shape === 'cube' ? a : b; const hh = shape === 'cube' ? a : h; front = rect(a, hh); top = rect(a, bb); side = rect(bb, hh); }
    else if (shape === 'cylinder') { front = rect(2 * r, h); top = circle(2 * r); side = rect(2 * r, h); }
    else if (shape === 'cone') { front = tri(2 * r, h); top = circle(2 * r); side = tri(2 * r, h); }
    else { front = circle(2 * r); top = circle(2 * r); side = circle(2 * r); }
    const cell = (label, inner) => `<div class="s3-tv-cell"><svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${inner}</svg><span>${label}</span></div>`;
    box.innerHTML = cell('正视图', front) + cell('俯视图', top) + cell('左视图', side);
  }

  function updateReadout() {
    let txt = '';
    const { a, b, h, r } = dims;
    if (shape === 'cuboid') {
      const V = a * b * h, Sx = 2 * (a * b + a * h + b * h);
      txt = `长 a = ${fmt(a)}，宽 b = ${fmt(b)}，高 h = ${fmt(h)}<br>体积 V = a·b·h = <b>${fmt(V)}</b>　表面积 S = 2(ab + ah + bh) = <b>${fmt(Sx)}</b><br><span class="s3-sub">顶点 8 个 · 棱 12 条 · 面 6 个</span>`;
    } else if (shape === 'cube') {
      const V = a * a * a, Sx = 6 * a * a;
      txt = `棱长 a = ${fmt(a)}<br>体积 V = a³ = <b>${fmt(V)}</b>　表面积 S = 6a² = <b>${fmt(Sx)}</b><br><span class="s3-sub">正方体是特殊的长方体：12 条棱都相等</span>`;
    } else if (shape === 'cylinder') {
      const V = Math.PI * r * r * h, Sx = 2 * Math.PI * r * (r + h);
      txt = `底面半径 r = ${fmt(r)}，高 h = ${fmt(h)}<br>体积 V = πr²h = <b>${fmt(V, 2)}</b>　表面积 S = 2πr(r + h) = <b>${fmt(Sx, 2)}</b><br><span class="s3-sub">侧面展开是长方形：长 = 2πr，宽 = h</span>`;
    } else if (shape === 'cone') {
      const l = Math.sqrt(r * r + h * h), V = Math.PI * r * r * h / 3, Sx = Math.PI * r * r + Math.PI * r * l;
      txt = `底面半径 r = ${fmt(r)}，高 h = ${fmt(h)}，母线 l = √(r²+h²) = ${fmt(l, 2)}<br>体积 V = ⅓πr²h = <b>${fmt(V, 2)}</b>　表面积 S = πr² + πrl = <b>${fmt(Sx, 2)}</b><br><span class="s3-sub">等底等高时，圆锥体积是圆柱的 1/3</span>`;
    } else {
      const V = 4 / 3 * Math.PI * Math.pow(r, 3), Sx = 4 * Math.PI * r * r;
      txt = `半径 r = ${fmt(r)}<br>体积 V = 4/3·πr³ = <b>${fmt(V, 2)}</b>　表面积 S = 4πr² = <b>${fmt(Sx, 2)}</b><br><span class="s3-sub">球面上每一点到球心的距离都等于 r</span>`;
    }
    readout.innerHTML = txt;
    updateThreeViews();
  }

  function fmt(n, d) {
    if (d == null) d = 2;
    return String(Math.round(n * Math.pow(10, d)) / Math.pow(10, d));
  }

  /* ---------- 控件 ---------- */
  SHAPES.forEach(([v, lab]) => {
    const b = document.createElement('button'); b.textContent = lab; b.dataset.s = v;
    if (v === shape) b.classList.add('on');
    b.onclick = () => {
      shape = v; shapeBar.querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on');
      buildControls(); build(); popStart = performance.now();
    };
    shapeBar.appendChild(b);
  });

  function slider(label, min, max, step, val, oninput) {
    const row = document.createElement('label'); row.className = 'sl-row';
    row.innerHTML = `<span class="sl-label">${label}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${val}"><b>${val}</b>`;
    const inp = row.querySelector('input'), b = row.querySelector('b');
    inp.addEventListener('input', () => { b.textContent = inp.value; oninput(parseFloat(inp.value)); });
    dimBox.appendChild(row);
    return { set(v) { inp.value = v; b.textContent = v; } };
  }

  function buildControls() {
    dimBox.innerHTML = '';
    if (shape === 'cuboid') {
      slider('长 a', 1, 8, 0.5, dims.a, v => { dims.a = v; build(); });
      slider('宽 b', 1, 8, 0.5, dims.b, v => { dims.b = v; build(); });
      slider('高 h', 1, 8, 0.5, dims.h, v => { dims.h = v; build(); });
    } else if (shape === 'cube') {
      slider('棱长 a', 1, 8, 0.5, dims.a, v => { dims.a = v; build(); });
    } else if (shape === 'cylinder' || shape === 'cone') {
      slider('底面半径 r', 0.5, 5, 0.25, dims.r, v => { dims.r = v; build(); });
      slider('高 h', 1, 8, 0.5, dims.h, v => { dims.h = v; build(); });
    } else {
      slider('半径 r', 0.5, 5, 0.25, dims.r, v => { dims.r = v; build(); });
    }
  }

  // 视角预设
  const VIEWS = {
    iso: [0.52, 0.42, 0.74], front: [0, 0.10, 1], top: [0, 1, 0.02], side: [1, 0.10, 0]
  };
  function setView(name) {
    const dir = new THREE.Vector3(...VIEWS[name]).normalize();
    const dist = 6.6;
    const target = controls.target.clone();
    const to = target.clone().add(dir.multiplyScalar(dist));
    const from = camera.position.clone();
    const t0 = performance.now();
    tween = { from, to, t0, dur: 520 };
    controls.enabled = false;
  }
  viewBar.querySelectorAll('[data-view]').forEach(b => {
    b.onclick = () => {
      viewBar.querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on');
      setView(b.dataset.view);
    };
  });

  // 浮层按钮
  const float = host.querySelector('.s3-float');
  float.querySelector('[data-act="auto"]').onclick = e => {
    autoOn = !autoOn; controls.autoRotate = autoOn; e.currentTarget.classList.toggle('on', autoOn);
    tween = null; controls.enabled = true;
  };
  float.querySelector('[data-act="xray"]').onclick = e => {
    xray = !xray; e.currentTarget.classList.toggle('on', xray);
    material.transparent = xray; material.opacity = xray ? 0.42 : 1; material.depthWrite = !xray; material.needsUpdate = true;
    edgeMat.opacity = xray ? 0.5 : 0.16;
  };
  float.querySelector('[data-act="views"]').onclick = e => {
    const box = host.querySelector('.s3-tv');
    box.hidden = !box.hidden; e.currentTarget.classList.toggle('on', !box.hidden);
    if (!box.hidden) updateThreeViews();
  };
  float.querySelector('[data-act="reset"]').onclick = () => {
    dims = { a: 4, b: 2.5, h: 3, r: 2 }; xray = false;
    material.transparent = false; material.opacity = 1; material.depthWrite = true; material.needsUpdate = true; edgeMat.opacity = 0.16;
    float.querySelector('[data-act="xray"]').classList.remove('on');
    autoOn = true; controls.autoRotate = true; float.querySelector('[data-act="auto"]').classList.add('on');
    buildControls(); build(); setView('iso');
    viewBar.querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.view === 'iso'));
  };

  controls.addEventListener('start', () => { tween = null; controls.enabled = true; if (autoOn) controls.autoRotate = false; });
  controls.addEventListener('end', () => { if (autoOn && !tween) controls.autoRotate = true; });
  canvas.addEventListener('pointerdown', () => { if (tween) { tween = null; controls.enabled = true; } });

  /* ---------- 尺寸 ---------- */
  let W = 0, H = 0;
  function resize() {
    W = stage.clientWidth || 340; H = stage.clientHeight || 340;
    renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize); ro.observe(stage);
  resize();

  /* ---------- 循环 ---------- */
  let raf = 0, disposed = false;
  function animate(now) {
    if (disposed) return;
    if (!host.isConnected) { dispose(); return; }
    if (popStart) {
      const k = Math.min(1, (now - popStart) / 380);
      const s = 0.9 + 0.1 * (1 - Math.pow(1 - k, 3));
      group.scale.setScalar(s);
      if (k >= 1) popStart = 0;
    }
    if (tween) {
      const k = Math.min(1, (now - tween.t0) / tween.dur);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      camera.position.lerpVectors(tween.from, tween.to, e);
      camera.lookAt(controls.target);
      if (k >= 1) { tween = null; controls.enabled = true; }
    }
    controls.update();
    renderer.render(scene, camera);
    raf = requestAnimationFrame(animate);
  }
  function dispose() {
    disposed = true; cancelAnimationFrame(raf); ro.disconnect(); controls.dispose();
    disposeObj(mesh); disposeObj(edges);
    scene.traverse(x => { if (x.geometry) x.geometry.dispose(); });
    disposeObj(mesh); disposeObj(edges);
    try { pmrem.dispose(); envRT.dispose(); } catch (e) {}
    renderer.dispose(); renderer.forceContextLoss();
    canvas.remove();
  }

  buildControls(); build(); resize(); popStart = performance.now(); raf = requestAnimationFrame(animate);
}
