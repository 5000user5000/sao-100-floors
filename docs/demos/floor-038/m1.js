// AI-assisted（Claude Code）· 第 38 層 M1 空間白盒主程式。
// 單一 three r187 WebGL 世界、米制、同一座橋與同一套山脈；西段（石門→林口）與東段（並橋古道→二樓柱廊）各自實走。
// 共用天空 v0.2 控制主光與霧（F38 測試天幕 850 m，只存在本頁）；P 切換第 1 層共用光影。
// 網址可重現：?vp=mouth|gate|fwd|side|down|join|hall（或 1–7、top）&date=0621|1216&post=0|1&az=&el=&pos=x,n&fog=thin|shared|off&map=1&auto=1&qa=1
import * as THREE from 'three';
import * as WD from './m1-world.js';
import { BUILD_STEPS, makeContext } from './m1-build.js';
import { AincradClock, jstToMs, validatePreset } from '../../shared/sky/sky-core.js';
import { AincradSky, loadStarData } from '../../shared/sky/sky-render.js';
import { createAincradCinemaPipeline } from '../floor-001/aincrad-lighting.js';

const $ = (id) => document.getElementById(id);
const report = window.__m1Error;
const { D2R, EYE, R } = WD, R2D = 180 / Math.PI;
// 擴充點（預設關閉）：延伸頁先填 WD.EXT 再載入本檔。可選欄位：viewpoints、defaultVp、autoSpeed、autoLabel(seg)、
// shadowCenter(state, v3)→bool、where(state)→字串、tag、map({g,line,lab,mpx})、qa（QA 模組路徑）。M1 不填，行為不變。
const EXT = WD.EXT;
const FOV = 60, NEAR = 0.5, FAR = 16000;
const PRESET = Object.freeze({
  id: 'floor-038-m1-test', floor: 38,
  name: { zh: '第 38 層 M1 白盒（未登記）', en: 'Floor 38 M1 whitebox (unregistered)' },
  dome: { heightM: 850 },
  notes: 'M1 白盒測試值，只存在於本頁，不登記為共用預設。',
});
const DATES = { '0621': { label: '6/21 夏至', ms: jstToMs(2026, 6, 21, 12) }, '1216': { label: '12/16 冬', ms: jstToMs(2026, 12, 16, 12) } };
const FOGS = { thin: 0.00016, shared: null, off: 0 };
const POSTS = { 0: '基礎直出', 1: '共用光影' };
const BUDGET = { calls: 120, tris: 1.2e6 };
const WALK = 5, RUN = 14, AUTO = { west: 12, east: 24 };
const SHADOW_HALF = 720, SHADOW_DIST = 2300;
const setLoading = (t) => { $('loading-text').textContent = t; };
const nextPaint = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

async function main() {
  if (THREE.REVISION !== '187') throw new Error(`預期 three r187，實際解析到 r${THREE.REVISION}`);
  const q = new URLSearchParams(location.search);
  const QA = q.get('qa') === '1';

  // ---- renderer
  const canvas = $('view');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  if (!renderer.capabilities.isWebGL2) throw new Error('需要 WebGL2');
  const mobile = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  const dprCap = mobile ? 1.25 : 1.55;
  renderer.setPixelRatio(Math.min(devicePixelRatio, dprCap));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.info.autoReset = false; // 每幀手動重設，統計天空、陰影與後處理所有 passes
  renderer.debug.onShaderError = (gl, program, vs, fs) => {
    report('著色器編譯失敗', [gl.getProgramInfoLog(program), gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs)].filter(Boolean).join('\n'));
  };
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); report('WebGL context lost', '繪圖環境遺失，請重新載入頁面。'); });

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xb4c4d2, FOGS.thin);
  const camera = new THREE.PerspectiveCamera(FOV, innerWidth / innerHeight, NEAR, FAR);
  camera.rotation.order = 'YXZ';

  // ---- 世界（單一座標系；之後任何切換都只移動相機）
  const world = new THREE.Group();
  world.name = 'm1-world';
  scene.add(world);
  const ctx = makeContext(world);
  for (const [label, fn] of BUILD_STEPS) { setLoading(`建立${label}…`); await nextPaint(); fn(ctx); }

  // ---- 共用天空與單一主光
  setLoading('載入共用天空…');
  await nextPaint();
  if (!(await loadStarData())) throw new Error('共用天空星表 bsc5.bin 載入失敗');
  const presetErrors = validatePreset(PRESET);
  if (presetErrors.length) throw new Error(`F38 測試天幕驗證失敗：${presetErrors.join('; ')}`);
  const sky = new AincradSky({ renderer, scene, camera, preset: PRESET });
  const clock = new AincradClock();
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.castShadow = true;
  const shadowSize = mobile ? 2048 : Math.min(4096, renderer.capabilities.maxTextureSize);
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(sun.shadow.camera, { left: -SHADOW_HALF, right: SHADOW_HALF, top: SHADOW_HALF, bottom: -SHADOW_HALF, near: 200, far: SHADOW_DIST + 2400 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 1.1;
  sun.shadow.autoUpdate = false; // 場景靜態：只在太陽或陰影範圍改變時重畫陰影圖
  const hemi = new THREE.HemisphereLight();
  scene.add(sun, sun.target, hemi);
  const pipeline = createAincradCinemaPipeline(renderer, camera);
  if (!pipeline) throw new Error('createAincradCinemaPipeline 回傳 null（需要 WebGL2）');

  // ---- 狀態
  const vps = EXT.viewpoints || WD.VIEWPOINTS;
  const pick = (key, table, def) => (Object.hasOwn(table, q.get(key)) ? q.get(key) : def);
  const state = { seg: 'west', x: 0, n: 0, y: 0, yaw: 0, pitch: 0, vp: 'mouth', date: pick('date', DATES, '0621'), fog: pick('fog', FOGS, 'thin'), post: q.get('post') === '1' };
  if (QA) Object.assign(state, { date: '0621', fog: 'thin', post: false });
  const bearing = () => (((-state.yaw * R2D) % 360) + 360) % 360;
  let auto = null, shadowDirty = 3;

  const panel = $('panel');
  function segment(el, items, onPick) {
    const buttons = items.map(({ key, label, k }) => {
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.key = key;
      if (k) { const s = document.createElement('span'); s.className = 'k'; s.textContent = k; b.append(s); }
      b.append(label);
      b.onclick = () => onPick(key);
      el.append(b);
      return b;
    });
    return (cur) => buttons.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.key === String(cur))));
  }
  const markVp = segment($('vp-group'), vps.map((v) => ({ key: v.id, label: v.name, k: v.key })), (id) => setVp(id));
  const markDate = segment($('date-group'), Object.entries(DATES).map(([key, d]) => ({ key, label: d.label })), (k) => setDate(k));
  const markPost = segment($('post-group'), Object.entries(POSTS).map(([key, label]) => ({ key, label })), (k) => setPost(k === '1'));

  const mapBox = $('map');
  let urlTimer = 0;
  function urlParams() {
    const p = new URLSearchParams({ vp: state.vp, date: state.date, post: state.post ? 1 : 0, az: bearing().toFixed(1), el: (state.pitch * R2D).toFixed(1), pos: `${state.x.toFixed(1)},${state.n.toFixed(1)}` });
    if (state.fog !== 'thin') p.set('fog', state.fog);
    if (panel.classList.contains('collapsed')) p.set('hud', 0);
    if (!mapBox.hidden) p.set('map', 1);
    if (QA) p.set('qa', 1);
    return p;
  }
  function syncUrl() {
    clearTimeout(urlTimer);
    urlTimer = setTimeout(() => history.replaceState(null, '', `?${urlParams()}`), 200);
  }
  function refreshMarks() { markVp(state.vp); markDate(state.date); markPost(state.post ? 1 : 0); syncUrl(); }
  function place(seg, x, n) { state.seg = seg; state.x = x; state.n = n; state.y = WD.walkY(seg, x, n); shadowDirty = 2; }
  function setVp(id) {
    const v = vps.find((o) => o.id === id || o.key === String(id)) || vps[0];
    stopAuto('');
    place(v.seg, v.x, v.n);
    state.vp = v.id; state.yaw = -v.bearing * D2R; state.pitch = v.pitch * D2R;
    refreshMarks();
    return v;
  }
  function setDate(k) {
    state.date = k;
    clock.setMs(DATES[k].ms); clock.setSpeed(0);
    sky.setPreset(PRESET); // 凍結時也立即刷新主光、環境光與霧色
    shadowDirty = 4;
    refreshMarks();
  }
  function setPost(on) { state.post = on; refreshMarks(); }
  function setCollapsed(c) {
    panel.classList.toggle('collapsed', c);
    $('collapse').setAttribute('aria-expanded', String(!c));
    $('collapse').textContent = c ? '導覽' : '收合';
    syncUrl();
  }
  $('collapse').onclick = () => setCollapsed(!panel.classList.contains('collapsed'));
  $('to-gate').onclick = () => setVp('gate');
  $('copy-url').onclick = () => {
    history.replaceState(null, '', `?${urlParams()}`);
    navigator.clipboard.writeText(location.href).then(() => { $('copy-url').textContent = '已複製'; setTimeout(() => { $('copy-url').textContent = '複製網址'; }, 1200); }, (e) => report('複製失敗', e));
  };

  // ---- 自走驗收：沿同一條可走路面，用和手動相同的碰撞
  const autoState = $('auto-state');
  function say(t) { autoState.hidden = !t; autoState.textContent = t; }
  function startAuto() {
    const route = WD.ROUTES[state.seg];
    place(state.seg, route[0].p[0], route[0].p[1]);
    auto = { route, i: 1, hold: 0, look: null, stuck: 0, len: 0, seg: state.seg };
    state.pitch = 0;
    $('auto').classList.add('active'); $('auto').textContent = '停止自走';
    say(EXT.autoLabel ? EXT.autoLabel(state.seg) : `自走中（${state.seg === 'west' ? '西段：石門→林口→下山口' : '東段：古道→側望→低頭→前庭→二樓柱廊'}）`);
  }
  function stopAuto(msg) {
    if (!auto) return;
    auto = null;
    $('auto').classList.remove('active'); $('auto').textContent = '自走驗收';
    say(msg);
    syncUrl();
  }
  function autoStep(dt) {
    const a = auto, k = 1 - Math.exp(-4 * dt);
    if (a.hold > 0) {
      a.hold -= dt;
      if (a.look) { state.yaw += angDiff(state.yaw, -a.look[0] * D2R) * k; state.pitch += (a.look[1] * D2R - state.pitch) * k; }
      if (a.hold <= 0 && ++a.i >= a.route.length) stopAuto(`✓ 抵達終點（實走 ${a.len.toFixed(0)} m，全程在可走路面內）`);
      return;
    }
    const wp = a.route[a.i], dx = wp.p[0] - state.x, dn = wp.p[1] - state.n, dist = Math.hypot(dx, dn);
    if (dist < 0.6) {
      if (wp.hold) { a.hold = wp.hold; a.look = wp.look || null; if (wp.name) say(`自走中：${wp.name}`); } else if (++a.i >= a.route.length) stopAuto(`✓ 抵達終點（實走 ${a.len.toFixed(0)} m，全程在可走路面內）`);
      return;
    }
    const step = Math.min(dist, (AUTO[a.seg] || EXT.autoSpeed || AUTO.west) * dt), [nx, nn] = WD.tryMove(a.seg, state.x, state.n, (dx / dist) * step, (dn / dist) * step);
    const moved = Math.hypot(nx - state.x, nn - state.n);
    a.len += moved; a.stuck = moved < step * 0.2 ? a.stuck + dt : 0;
    state.x = nx; state.n = nn;
    state.yaw += angDiff(state.yaw, -Math.atan2(dx, dn)) * k; state.pitch += (0 - state.pitch) * k;
    if (a.stuck > 2) stopAuto(`✗ 自走在第 ${a.i} 個路點前被擋住`);
  }
  $('auto').onclick = () => (auto ? stopAuto('已停止自走') : startAuto());

  // ---- 俯視圖（2D；底圖取自同一個地形函式，相機位置即時標示）
  const mapCanvas = $('map-canvas'), mctx = mapCanvas.getContext('2d'), MS = mapCanvas.width;
  let mapBase = null;
  const mpx = (x, n) => [((x + R) / (2 * R)) * MS, ((R - n) / (2 * R)) * MS];
  function buildMapBase() {
    const c = document.createElement('canvas'), g = c.getContext('2d'), N = 147, cell = MS / N, H = new Float32Array((N + 1) * (N + 1));
    c.width = c.height = MS;
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) H[j * (N + 1) + i] = WD.height(-R + (i / N) * 2 * R, R - (j / N) * 2 * R);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = -R + ((i + 0.5) / N) * 2 * R, n = R - ((j + 0.5) / N) * 2 * R;
      if (Math.hypot(x, n) > R) continue;
      const h = H[j * (N + 1) + i], sh = THREE.MathUtils.clamp(0.78 + ((h - H[j * (N + 1) + i + 1]) + (h - H[(j + 1) * (N + 1) + i])) * 0.006, 0.45, 1.15);
      const rq = WD.RIVER.query(x, n, 70), t = THREE.MathUtils.clamp(h / 700, 0, 1);
      const rgb = rq && rq.d < WD.RIVER.at(rq, 3) + 16 ? [70, 150, 150] : [110 + 120 * t, 150 + 50 * t, 95 + 85 * t].map((v) => v * sh);
      g.fillStyle = `rgb(${rgb[0] | 0},${rgb[1] | 0},${rgb[2] | 0})`;
      g.fillRect(i * cell, j * cell, cell + 0.6, cell + 0.6);
    }
    const line = (pts, color, w) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => { const [a, b] = mpx(p[0], p[1]); if (i) g.lineTo(a, b); else g.moveTo(a, b); }); g.stroke(); };
    line(WD.BRIDGE.pts, 'rgba(40,40,40,0.55)', 6); line(WD.BRIDGE.pts, '#ffffff', 3.4);
    line(WD.EPATH.pts, '#ff9a3c', 2.2); line(WD.WPATH.pts, '#ff9a3c', 2.2);
    const F = mpx(...WD.fromG(WD.G.L + 20, 0));
    g.fillStyle = '#f6efe0'; g.strokeStyle = '#3a342a'; g.lineWidth = 1; g.fillRect(F[0] - 5, F[1] - 5, 10, 10); g.strokeRect(F[0] - 5, F[1] - 5, 10, 10);
    g.font = '11px sans-serif'; g.textBaseline = 'middle';
    vps.forEach((v) => {
      const [a, b] = mpx(v.x, v.n);
      g.fillStyle = '#ffe27a'; g.strokeStyle = '#222'; g.beginPath(); g.arc(a, b, 3.2, 0, 7); g.fill(); g.stroke();
    });
    const lab = (t, x, n, dx, dy) => { const [a, b] = mpx(x, n); g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillText(t, a + dx + 1, b + dy + 1); g.fillStyle = '#fff'; g.fillText(t, a + dx, b + dy); };
    if (EXT.map) EXT.map({ g, line, lab, mpx });
    else { lab('1 林口・2 石門', WD.W.x0, WD.W.n0, -30, 16); lab('3–5 古道', vps[2].x, vps[2].n, 8, 10); lab('6–7 主殿', F[0] * 0 + WD.fromG(WD.G.L, 0)[0], WD.fromG(WD.G.L, 0)[1], 10, -10); }
    lab('N', 0, R - 160, -4, 0);
    return c;
  }
  function drawMap() {
    if (!mapBase) mapBase = buildMapBase();
    mctx.clearRect(0, 0, MS, MS);
    mctx.drawImage(mapBase, 0, 0);
    const [a, b] = mpx(state.x, state.n), br = bearing() * D2R, fx = Math.sin(br), fy = -Math.cos(br);
    mctx.fillStyle = 'rgba(255,80,60,0.25)';
    mctx.beginPath(); mctx.moveTo(a, b); mctx.arc(a, b, 46, br - Math.PI / 2 - 0.8, br - Math.PI / 2 + 0.8); mctx.closePath(); mctx.fill();
    mctx.fillStyle = '#ff4a38'; mctx.strokeStyle = '#fff'; mctx.lineWidth = 1.2;
    mctx.beginPath(); mctx.moveTo(a + fx * 11, b + fy * 11); mctx.lineTo(a - fy * 5 - fx * 5, b + fx * 5 - fy * 5); mctx.lineTo(a + fy * 5 - fx * 5, b - fx * 5 - fy * 5); mctx.closePath(); mctx.fill(); mctx.stroke();
  }
  function setMap(show, big) {
    mapBox.hidden = !show;
    if (big !== undefined) mapBox.classList.toggle('big', big);
    $('map-btn').classList.toggle('active', show);
    if (show) drawMap();
    syncUrl();
  }
  $('map-btn').onclick = () => setMap(mapBox.hidden);
  mapBox.onclick = () => mapBox.classList.toggle('big');

  // ---- 操作：WASD、拖曳轉頭、方向鍵、手機搖桿
  const keys = new Set(), stick = { x: 0, y: 0, id: null };
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const k = (FOV * D2R) / Math.max(1, canvas.clientHeight);
    state.yaw += (e.clientX - drag.x) * k;
    state.pitch = THREE.MathUtils.clamp(state.pitch + (e.clientY - drag.y) * k, -1.45, 1.45);
    drag.x = e.clientX; drag.y = e.clientY;
  });
  const endDrag = () => { if (drag) { drag = null; syncUrl(); } };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  const stickEl = $('stick');
  if (mobile) {
    stickEl.hidden = false;
    const knob = stickEl.firstElementChild;
    const move = (e) => {
      const r = stickEl.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), l = Math.max(1, Math.hypot(dx, dy) / 42);
      stick.x = dx / 42 / l; stick.y = -dy / 42 / l;
      knob.style.transform = `translate(${stick.x * 32}px, ${-stick.y * 32}px)`;
    };
    const end = () => { stick.x = stick.y = 0; stick.id = null; knob.style.transform = ''; syncUrl(); };
    stickEl.addEventListener('pointerdown', (e) => { stick.id = e.pointerId; stickEl.setPointerCapture(e.pointerId); move(e); });
    stickEl.addEventListener('pointermove', (e) => { if (e.pointerId === stick.id) move(e); });
    stickEl.addEventListener('pointerup', end);
    stickEl.addEventListener('pointercancel', end);
  }
  const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code.startsWith('Arrow') || MOVE_KEYS.includes(e.code) || e.code.startsWith('Shift')) { keys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); return; }
    if (e.repeat) return;
    const d = /^Digit(\d)$/.exec(e.code);
    if (d && vps.some((v) => v.key === d[1])) setVp(d[1]);
    if (e.code === 'KeyH') setCollapsed(!panel.classList.contains('collapsed'));
    if (e.code === 'KeyP') setPost(!state.post);
    if (e.code === 'KeyL') setDate(state.date === '0621' ? '1216' : '0621');
    if (e.code === 'KeyG') setVp('gate');
    if (e.code === 'KeyM') setMap(mapBox.hidden);
    if (e.code === 'KeyT') $('auto').click();
    if (e.code === 'KeyF') { const ks = Object.keys(FOGS); state.fog = ks[(ks.indexOf(state.fog) + 1) % ks.length]; syncUrl(); }
  });
  addEventListener('keyup', (e) => { if (keys.delete(e.code)) syncUrl(); });
  addEventListener('blur', () => keys.clear());
  addEventListener('resize', () => {
    renderer.setPixelRatio(Math.min(devicePixelRatio, dprCap));
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  });

  // ---- 量測：整幀（天空＋陰影＋後處理）的 draw calls 與三角面；陰影重畫的那一幀另外記
  const I = renderer.info.render;
  const live = { iv: [], calls: 0, tris: 0 }, shadowFrame = { calls: 0, tris: 0, n: 0 };
  let sampler = null;
  const waiters = [];
  const frames = (n) => new Promise((res) => waiters.push({ n, res }));
  function sample(n, warm) {
    return new Promise((res) => { sampler = { n, warm, iv: [], calls: 0, tris: 0, res }; });
  }
  const stats = (arr) => {
    const s = [...arr].sort((a, b) => a - b), k = s.length;
    return k ? { median: s[k >> 1], p95: s[Math.max(0, Math.ceil(0.95 * k) - 1)], max: s[k - 1], fps: 1000 / (s.reduce((a, b) => a + b, 0) / k) } : null;
  };
  const sunDirV = new THREE.Vector3(0, 1, 0), lastSun = new THREE.Vector3(), lastCenter = new THREE.Vector3(1e9, 0, 0), center = new THREE.Vector3();
  function updateSun() {
    const d = sky.describe();
    if (Number.isFinite(d.sunEl) && Number.isFinite(d.sunAz) && d.sunEl > 1) { // 方位自北順時針；three：+X 東、−Z 北
      const el = d.sunEl * D2R, az = d.sunAz * D2R;
      sunDirV.set(Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az));
    } else sunDirV.subVectors(sun.position, sun.target.position).normalize();
    // 陰影範圍：西段跟人、東段對準橋谷（橋身、谷底與兩岸同時入鏡），以 80 m 為格避免邊走邊重畫
    if (state.seg === 'east') { const [s] = WD.toG(state.x, state.n), [cx, cn] = WD.fromG(Math.round(s / 80) * 80, 40); center.set(cx, 250, -cn); } else if (!(EXT.shadowCenter && EXT.shadowCenter(state, center))) center.set(Math.round(state.x / 80) * 80, Math.round(state.y / 40) * 40, -Math.round(state.n / 80) * 80);
    if (!center.equals(lastCenter) || sunDirV.distanceToSquared(lastSun) > 1e-8) { lastCenter.copy(center); lastSun.copy(sunDirV); shadowDirty = Math.max(shadowDirty, 1); }
    sun.target.position.copy(lastCenter);
    sun.position.copy(lastCenter).addScaledVector(sunDirV, SHADOW_DIST);
    sun.target.updateMatrixWorld();
  }

  // ---- 初始狀態
  const hud = $('hud');
  const startVp = q.get('vp') === 'top' ? 'mouth' : q.get('vp') || EXT.defaultVp || 'mouth';
  const v0 = setVp(startVp);
  const num = (key) => (q.has(key) && Number.isFinite(parseFloat(q.get(key))) ? parseFloat(q.get(key)) : null);
  if (!QA) {
    if (num('az') !== null) state.yaw = -num('az') * D2R;
    if (num('el') !== null) state.pitch = THREE.MathUtils.clamp(num('el') * D2R, -1.45, 1.45);
    const pos = (q.get('pos') || '').split(',').map(parseFloat);
    if (pos.length === 2 && pos.every(Number.isFinite) && WD.inside(v0.seg, pos[0], pos[1])) place(v0.seg, pos[0], pos[1]);
  }
  setDate(state.date);
  setCollapsed(q.get('hud') === '0' || (!q.has('hud') && innerWidth < 720));
  if (q.get('vp') === 'top') setMap(true, true); else if (q.get('map') === '1') setMap(true);
  setLoading('編譯著色器…');
  await nextPaint();
  renderer.compile(scene, camera);
  $('loading').remove();

  const timer = new THREE.Timer();
  timer.connect(document);
  let lastTs = null, uiTs = 0;
  document.addEventListener('visibilitychange', () => { lastTs = null; live.iv.length = 0; });

  renderer.setAnimationLoop((ts) => {
    timer.update(ts);
    const dt = Math.min(timer.getDelta(), 0.05);
    const interval = lastTs === null ? null : ts - lastTs; // 量測用未截斷的幀間隔
    lastTs = ts;
    renderer.info.reset();

    // 轉頭與行走
    const turn = 1.3 * dt;
    if (keys.has('ArrowLeft')) state.yaw += turn;
    if (keys.has('ArrowRight')) state.yaw -= turn;
    if (keys.has('ArrowUp')) state.pitch = Math.min(1.45, state.pitch + turn);
    if (keys.has('ArrowDown')) state.pitch = Math.max(-1.45, state.pitch - turn);
    let mf = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0) + stick.y, mr = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0) + stick.x;
    if (mf || mr) {
      if (auto) stopAuto('已停止自走（手動接管）');
      const l = Math.max(1, Math.hypot(mf, mr)), sp = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? RUN : WALK) * dt, b = -state.yaw;
      mf /= l; mr /= l;
      [state.x, state.n] = WD.tryMove(state.seg, state.x, state.n, (Math.sin(b) * mf + Math.cos(b) * mr) * sp, (Math.cos(b) * mf - Math.sin(b) * mr) * sp);
    } else if (auto) autoStep(dt);
    const gy = WD.walkY(state.seg, state.x, state.n);
    state.y += (gy - state.y) * (1 - Math.exp(-14 * dt));
    camera.position.set(state.x, state.y + EYE, -state.n);
    camera.rotation.set(state.pitch, state.yaw, 0, 'YXZ');
    camera.updateMatrixWorld();

    // 天空、主光與霧
    sky.update(clock.tick(0), 0);
    sky.applyLighting({ sun, hemi, fog: scene.fog, distance: SHADOW_DIST });
    if (FOGS[state.fog] !== null) scene.fog.density = FOGS[state.fog]; // applyLighting 會回寫共用密度
    // 建築陰面的暖白環境反光：跟著共用天空給的太陽顏色與強度走（夜間自然歸零），不另加燈
    ctx.bounce.value.set(sun.color.r, sun.color.g * 0.94, sun.color.b * 0.82).multiplyScalar(sun.intensity * 0.45);
    updateSun();
    const shadowNow = shadowDirty > 0;
    if (shadowNow) { sun.shadow.needsUpdate = true; shadowDirty--; }

    if (state.post) pipeline.render(scene, camera);
    else renderer.render(scene, camera);

    live.calls = I.calls; live.tris = I.triangles;
    if (shadowNow) { shadowFrame.calls = I.calls; shadowFrame.tris = I.triangles; shadowFrame.n++; }
    if (interval !== null) { live.iv.push(interval); if (live.iv.length > 120) live.iv.shift(); }
    if (sampler && interval !== null) {
      const s = sampler;
      if (s.warm > 0) s.warm--;
      else {
        s.iv.push(interval); s.calls = Math.max(s.calls, I.calls); s.tris = Math.max(s.tris, I.triangles);
        if (s.iv.length >= s.n) { sampler = null; s.res({ ...stats(s.iv), calls: s.calls, tris: s.tris }); }
      }
    }
    for (let i = waiters.length - 1; i >= 0; i--) if (--waiters[i].n <= 0) waiters.splice(i, 1)[0].res();
    if (ts - uiTs > 250) {
      uiTs = ts;
      const st = stats(live.iv), over = live.calls >= BUDGET.calls || live.tris >= BUDGET.tris;
      let where;
      if (state.seg === 'east') { const [s, d] = WD.toG(state.x, state.n); where = `東段 s${s.toFixed(0)} d${d.toFixed(0)}`; } else if (EXT.where) where = EXT.where(state); else { const [a, b] = WD.toW(state.x, state.n); where = `西段 a${a.toFixed(0)} b${b.toFixed(0)}`; }
      hud.textContent = `${EXT.tag || '白盒 M1'}｜${st ? st.fps.toFixed(0) : '—'} FPS｜calls ${live.calls}｜${(live.tris / 1e6).toFixed(2)} M 面${over ? ' ⚠超預算' : ''}｜${where}｜+${state.y.toFixed(1)} m｜方位 ${bearing().toFixed(0)}° 俯仰 ${(state.pitch * R2D).toFixed(0)}°`;
      if (!mapBox.hidden) drawMap();
    }
  });

  const api = {
    THREE, WD, scene, world, camera, renderer, state, vps, BUDGET, setVp, setDate, setPost, sample, frames, shadowFrame,
    sunDir: () => [sunDirV.x, -sunDirV.z, sunDirV.y], // 世界 [x, n, y]
    forceShadow: () => { shadowDirty = 2; },
    describe: () => sky.describe(), buildStats: ctx.stats, startAuto, isAuto: () => !!auto, autoText: () => autoState.textContent,
  };
  window.__m1 = api;
  if (QA) import(EXT.qa || './m1-qa.js').then((m) => m.runQa(api)).catch((e) => report('QA 模組失敗', e));
  else if (q.get('auto') === '1') startAuto();
}

main().catch((err) => {
  report('M1 初始化失敗', err);
  const box = $('loading');
  if (box) { box.classList.add('error'); setLoading(`載入失敗：${err.message}`); }
});
