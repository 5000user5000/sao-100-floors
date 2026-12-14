// SAO 100 Floors — Floor 003 browser walk prototype (MIT)
// 迷霧森林與巨樹之城茲姆福特：霧會記仇、銅鈴／消音鈴、南緣霧瀑。
// Numbers follow floors/floor-003/environment.yaml + design-spec.yaml (compressed walking distances).
import * as THREE from 'three';

const SPEC = {
  // mist_system (environment.yaml)
  visibility: { zumfut: 90, edge: 60, deep: 20, rim: 36 },
  regroupDelay: 20, regroupDuration: 6, stirMultiplier: 3.2,
  dbPer10m: 4.5,
  bells: { bronzeRange: 120, muffledRange: 40, spiderHearing: 30 },
  climate: {
    zumfut: { name: '茲姆福特・樹洞城下層', temp: 20.5, hum: 70, wind: 0.3 },
    edge:   { name: '霧緣小徑', temp: 17.5, hum: 90, wind: 0.8 },
    deep:   { name: '迷霧森林深處', temp: 16.0, hum: 97, wind: 0.4 },
    rim:    { name: '南緣霧瀑・樓層外緣', temp: 14.5, hum: 86, wind: 8.8 },
  },
  fogColor: 0xC9D2CC,
  eyeHeight: 1.58,
  walk: 4.2, run: 8.5, leafLitter: 0.9,
};
const MUSIC = {
  town: 'https://raw.githubusercontent.com/waterdolphinkiller/sao-100-floors/main/floors/floor-003/audio/01-zumfut-heartbeat.ogg',
  forest: 'https://raw.githubusercontent.com/waterdolphinkiller/sao-100-floors/main/floors/floor-003/audio/02-mist-listens.ogg',
};
const RIM_Z = 500;

// deterministic RNG so every visitor walks the same forest
let seed = 3003;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function noiseTexture(w, h, paint, repeat = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); paint(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const barkTex = () => noiseTexture(256, 512, (g, w, h) => {
  g.fillStyle = '#7d6a58'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) {
    const x = rand() * w, y = rand() * h, len = 20 + rand() * 120;
    g.strokeStyle = `rgba(${40 + rand() * 50},${32 + rand() * 40},${26 + rand() * 30},${0.15 + rand() * 0.35})`;
    g.lineWidth = 1 + rand() * 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rand() - 0.5) * 6, y + len); g.stroke();
  }
  for (let i = 0; i < 160; i++) { // moss
    g.fillStyle = `rgba(${70 + rand() * 30},${95 + rand() * 40},${50 + rand() * 20},${0.25 + rand() * 0.35})`;
    g.beginPath(); g.ellipse(rand() * w, h * (0.6 + rand() * 0.4), 4 + rand() * 16, 3 + rand() * 10, 0, 0, Math.PI * 2); g.fill();
  }
}, [3, 2]);
const groundTex = () => noiseTexture(512, 512, (g, w, h) => {
  g.fillStyle = '#4d5a3c'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 5000; i++) {
    const r = rand();
    g.fillStyle = r < 0.45 ? `rgba(${90 + rand() * 50},${70 + rand() * 30},${40 + rand() * 20},0.55)`   // dead leaves
                : r < 0.8 ? `rgba(${55 + rand() * 30},${80 + rand() * 40},${45 + rand() * 20},0.5)`       // moss
                : `rgba(${30 + rand() * 20},${30 + rand() * 20},${25 + rand() * 15},0.45)`;               // wet soil
    g.beginPath(); g.ellipse(rand() * w, rand() * h, 1 + rand() * 5, 1 + rand() * 3, rand() * 3, 0, Math.PI * 2); g.fill();
  }
}, [60, 70]);
const softDot = () => noiseTexture(64, 64, (g, w) => {
  const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, w);
});

export function startWorld({ playerId = 'PLAYER', autoAudio = true } = {}) {
  const canvas = document.getElementById('world');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SPEC.fogColor);
  scene.fog = new THREE.FogExp2(SPEC.fogColor, 1.73 / SPEC.visibility.zumfut);
  const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 1600);

  scene.add(new THREE.HemisphereLight(0xdfe6e0, 0x3b4433, 1.25));
  const sun = new THREE.DirectionalLight(0xfff1dc, 1.1); sun.position.set(-60, 120, -40); scene.add(sun);

  // ---------- ground & rim ----------
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 720), new THREE.MeshStandardMaterial({ map: groundTex(), roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, RIM_Z + 5 - 360); scene.add(ground);
  const cloudSea = new THREE.Mesh(new THREE.PlaneGeometry(3000, 1400), new THREE.MeshBasicMaterial({ color: 0xE9ECEA, fog: false }));
  cloudSea.rotation.x = -Math.PI / 2; cloudSea.position.set(0, -140, RIM_Z + 700); scene.add(cloudSea);
  const steel = new THREE.MeshStandardMaterial({ color: 0x5c605f, metalness: 0.85, roughness: 0.55 });
  const mossSteel = new THREE.MeshStandardMaterial({ color: 0x4f5a45, metalness: 0.5, roughness: 0.8 });
  const rail = new THREE.Group();
  for (let x = -300; x <= 300; x += 3) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, 0.12), x % 12 === 0 ? mossSteel : steel);
    post.position.set(x, 0.58, RIM_Z); rail.add(post);
  }
  for (const y of [0.55, 1.1]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(600, 0.07, 0.07), steel); bar.position.set(0, y, RIM_Z); rail.add(bar);
  }
  for (let x = -280; x <= 280; x += 40) { // outboard truss
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 14), mossSteel);
    t.position.set(x, -3.5, RIM_Z + 6); t.rotation.x = 0.5; rail.add(t);
  }
  const lip = new THREE.Mesh(new THREE.BoxGeometry(900, 6, 1.5), new THREE.MeshStandardMaterial({ color: 0x3e3b36, roughness: 0.9 }));
  lip.position.set(0, -3, RIM_Z + 5.2); rail.add(lip);
  scene.add(rail);

  // ---------- Zumfut: three hollowed baobabs ----------
  const colliders = []; // {x,z,r}
  const bark = new THREE.MeshStandardMaterial({ map: barkTex(), roughness: 0.9 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b5138, roughness: 0.85 });
  const windowMat = new THREE.MeshBasicMaterial({ color: 0xffc977 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x46613a, roughness: 1 });
  const profile = [[15, 0], [16.6, 1.5], [15.6, 6], [15.2, 20], [15.6, 34], [14.6, 44], [11.5, 51], [7.5, 55], [5.2, 58], [4.6, 61]];
  const radiusAt = (y) => {
    for (let i = 1; i < profile.length; i++) if (y <= profile[i][1]) {
      const [r0, y0] = profile[i - 1], [r1, y1] = profile[i]; return lerp(r0, r1, (y - y0) / (y1 - y0));
    }
    return profile[profile.length - 1][0];
  };
  const lathe = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 40);
  const baobabs = [
    { name: '東樹「轉移門之樹」', x: 0, z: -95, s: 1.0 },
    { name: '北樹「工匠之樹」', x: -48, z: -128, s: 0.92 },
    { name: '西樹「旅人之樹」', x: 46, z: -132, s: 0.96 },
  ];
  const winGeo = new THREE.PlaneGeometry(1.1, 1.7);
  let winCount = 0; const winMesh = new THREE.InstancedMesh(winGeo, windowMat, 3 * 70);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v3 = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
  for (const b of baobabs) {
    const trunk = new THREE.Mesh(lathe, bark); trunk.scale.setScalar(b.s); trunk.position.set(b.x, 0, b.z); scene.add(trunk);
    colliders.push({ x: b.x, z: b.z, r: 16.8 * b.s });
    for (let i = 0; i < 70; i++) { // windows on a spiral, up to ~20 floors
      const y = 3 + i * 0.78, a = i * 0.61 + b.x;
      const r = radiusAt(y) * b.s + 0.06;
      v3.set(b.x + Math.cos(a) * r, y * b.s, b.z + Math.sin(a) * r);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a + Math.PI / 2);
      m4.compose(v3, q, sc); winMesh.setMatrixAt(winCount++, m4);
    }
    for (let k = 0; k < 9; k++) { // balconies carved out of the trunk, each with a railing
      const y = 7 + k * 4.6, a = k * 1.9 + b.z * 0.07, r = radiusAt(y);
      const bal = new THREE.Group();
      const deck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.35, 1.8), woodMat); deck.position.set(0, 0, 0.9); bal.add(deck);
      const railF = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.08, 0.08), woodMat); railF.position.set(0, 1.0, 1.75); bal.add(railF);
      for (const px of [-2, -1, 0, 1, 2]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.0, 0.1), woodMat); post.position.set(px, 0.5, 1.75); bal.add(post); }
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), windowMat); lamp.position.set(1.6, 1.4, 0.2); bal.add(lamp);
      bal.position.set(b.x + Math.cos(a) * r * b.s, y * b.s, b.z + Math.sin(a) * r * b.s);
      bal.rotation.y = -a + Math.PI / 2; scene.add(bal);
    }
    const crown = new THREE.Group(); crown.position.set(b.x, 58 * b.s, b.z);
    for (let k = 0; k < 7; k++) {
      const ang = (k / 7) * Math.PI * 2 + rand() * 0.4, len = 16 + rand() * 7;
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 2.4, len, 8), bark);
      br.position.set(Math.cos(ang) * len * 0.35, len * 0.3, Math.sin(ang) * len * 0.35);
      br.rotation.z = Math.cos(ang) * -1.05; br.rotation.x = Math.sin(ang) * 1.05; crown.add(br);
      const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(8 + rand() * 3, 2), leafMat);
      leaf.scale.y = 0.32; leaf.position.set(Math.cos(ang) * len * 0.8, len * 0.5, Math.sin(ang) * len * 0.8); crown.add(leaf);
    }
    scene.add(crown);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 4.6), new THREE.MeshBasicMaterial({ color: 0x2a1d12 }));
    door.position.set(b.x, 2.3, b.z + radiusAt(2) * b.s + 0.6); door.rotation.x = -0.08; scene.add(door);
  }
  winMesh.count = winCount; scene.add(winMesh);
  // rope bridges between trunks (catenary)
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0x8a7350, roughness: 1 });
  const bridge = (a, b, y) => {
    const pa = new THREE.Vector3(a.x, y, a.z), pb = new THREE.Vector3(b.x, y, b.z);
    const dir = pb.clone().sub(pa).normalize();
    pa.addScaledVector(dir, radiusAt(y) * a.s); pb.addScaledVector(dir, -radiusAt(y) * b.s);
    const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16; const p = pa.clone().lerp(pb, t); p.y -= Math.sin(Math.PI * t) * 2.2; pts.push(p); }
    const curve = new THREE.CatmullRomCurve3(pts);
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.9, 4, false), woodMat));
    for (const side of [-1, 1]) {
      const off = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(1.1 * side);
      const c2 = new THREE.CatmullRomCurve3(pts.map(p => p.clone().add(off).setY(p.y + 1.1)));
      scene.add(new THREE.Mesh(new THREE.TubeGeometry(c2, 32, 0.05, 4, false), ropeMat));
    }
  };
  bridge(baobabs[0], baobabs[1], 8 * 3); bridge(baobabs[0], baobabs[2], 15 * 2.2); bridge(baobabs[1], baobabs[2], 40);
  // lift basket on the west tree
  const liftRope = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 56, 4), ropeMat);
  const lx = baobabs[2].x - 18, lz = baobabs[2].z + 6; liftRope.position.set(lx, 28, lz); scene.add(liftRope);
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.9, 1.3, 10, 1, true), new THREE.MeshStandardMaterial({ color: 0x9a7b4f, roughness: 1, side: THREE.DoubleSide }));
  basket.position.set(lx, 2, lz); scene.add(basket);
  // teleport gate glow
  const gate = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.18, 8, 48), new THREE.MeshBasicMaterial({ color: 0x9fe6ff }));
  gate.position.set(0, 3, -72); scene.add(gate);
  const gateBase = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.4, 0.5, 24), new THREE.MeshStandardMaterial({ color: 0x8d8a82, roughness: 0.8 }));
  gateBase.position.set(0, 0.25, -72); scene.add(gateBase);
  colliders.push({ x: 0, z: -72, r: 0.6 });

  // ---------- forest (instanced) ----------
  const treeCount = 820;
  const trunkGeo = new THREE.CylinderGeometry(0.55, 1.1, 34, 7); trunkGeo.translate(0, 17, 0);
  const canopyGeo = new THREE.IcosahedronGeometry(6, 1); canopyGeo.scale(1, 0.5, 1);
  const trunks = new THREE.InstancedMesh(trunkGeo, bark, treeCount);
  const canopies = new THREE.InstancedMesh(canopyGeo, leafMat, treeCount);
  const grid = new Map(); const cell = 12;
  const gridAdd = (c) => { const k = `${Math.floor(c.x / cell)},${Math.floor(c.z / cell)}`; (grid.get(k) || grid.set(k, []).get(k)).push(c); };
  colliders.forEach(gridAdd);
  let placed = 0;
  while (placed < treeCount) {
    const x = (rand() - 0.5) * 760, z = -40 + rand() * (RIM_Z - 52);
    if (z < 10 && Math.abs(x) < 120) continue;            // Zumfut clearing
    if (Math.abs(x - pathX(z)) < 5) continue;              // keep the bell path walkable
    const s = 0.7 + rand() * 0.9;
    m4.compose(v3.set(x, 0, z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * 6.28), sc.set(s, 0.8 + rand() * 0.5, s));
    trunks.setMatrixAt(placed, m4);
    m4.compose(v3.set(x, 30 * (0.8 + rand() * 0.4), z), q, sc.set(s * 1.4, s, s * 1.4));
    canopies.setMatrixAt(placed, m4);
    gridAdd({ x, z, r: 1.1 * s });
    placed++;
  }
  sc.set(1, 1, 1);
  scene.add(trunks, canopies);

  // ---------- bells on twelve marker trees ----------
  function pathX(z) { return Math.sin(z / 70) * 26 + z * -0.05; }
  const bellMat = new THREE.MeshStandardMaterial({ color: 0x8a6a3a, metalness: 0.85, roughness: 0.35 });
  const bellGeo = new THREE.LatheGeometry([[0, 0.42], [0.1, 0.4], [0.17, 0.3], [0.2, 0.12], [0.27, 0]].map(([r, y]) => new THREE.Vector2(r, y)), 18);
  const bells = [];
  for (let i = 0; i < 12; i++) {
    const z = 40 + i * 36, x = pathX(z) + (i % 2 ? 4.2 : -4.2);
    const marker = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.6, 30, 9), bark); marker.position.set(x, 15, z); scene.add(marker);
    const c = { x, z, r: 1.7 }; colliders.push(c); gridAdd(c);
    const dir = Math.sign(pathX(z) - x);
    const peg = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.18, 0.22), woodMat); peg.position.set(x + dir * 1.6, 3.3, z); scene.add(peg);
    const bell = new THREE.Mesh(bellGeo, bellMat); bell.position.set(x + dir * 2.1, 2.55, z); scene.add(bell);
    bells.push({ mesh: bell, x: x + dir * 2.1, z, next: 2 + rand() * 6, swing: 0 });
  }

  // ---------- spiders (atmosphere only) ----------
  const spiderMat = new THREE.MeshStandardMaterial({ color: 0x23211f, roughness: 0.7 });
  const spiders = [];
  for (let i = 0; i < 7; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), spiderMat); body.scale.set(1, 0.6, 1.4); body.position.y = 1.6; g.add(body);
    const legs = [];
    for (let k = 0; k < 8; k++) {
      const side = k < 4 ? 1 : -1, idx = k % 4;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.03, 3.2, 4), spiderMat);
      leg.geometry.translate(0, -1.6, 0);
      leg.position.set(side * 0.6, 1.7, (idx - 1.5) * 0.45);
      leg.rotation.z = side * 1.0; leg.rotation.x = (idx - 1.5) * 0.35; g.add(leg); legs.push(leg);
    }
    const z = 120 + rand() * 320; g.position.set(pathX(z) + (rand() - 0.5) * 120, 0, z);
    scene.add(g);
    spiders.push({ g, legs, target: g.position.clone(), phase: rand() * 6, lured: 0 });
  }

  // ---------- ground mist & rim mist fall ----------
  const dot = softDot();
  const mistN = 1400, mistGeo = new THREE.BufferGeometry(), mistPos = new Float32Array(mistN * 3);
  for (let i = 0; i < mistN; i++) { mistPos[i * 3] = (rand() - 0.5) * 120; mistPos[i * 3 + 1] = 0.3 + rand() * 5; mistPos[i * 3 + 2] = (rand() - 0.5) * 120; }
  mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3));
  const mistMat = new THREE.PointsMaterial({ map: dot, color: 0xe7ece8, size: 9, transparent: true, opacity: 0.32, depthWrite: false, sizeAttenuation: true });
  const mist = new THREE.Points(mistGeo, mistMat); scene.add(mist);
  const fallN = 600, fallGeo = new THREE.BufferGeometry(), fallPos = new Float32Array(fallN * 3), fallVel = new Float32Array(fallN);
  for (let i = 0; i < fallN; i++) { fallPos[i * 3] = (rand() - 0.5) * 240; fallPos[i * 3 + 1] = rand() * -60; fallPos[i * 3 + 2] = RIM_Z + 2 + rand() * 20; fallVel[i] = 2 + rand() * 4; }
  fallGeo.setAttribute('position', new THREE.BufferAttribute(fallPos, 3));
  const fall = new THREE.Points(fallGeo, new THREE.PointsMaterial({ map: dot, color: 0xf2f4f2, size: 14, transparent: true, opacity: 0.4, depthWrite: false }));
  scene.add(fall);

  // ---------- player & input ----------
  const player = { x: 0, z: -40, yaw: 0, pitch: 0.12 };
  const keys = new Set();
  addEventListener('keydown', (e) => { keys.add(e.code); if (e.code === 'KeyF') stir(); });
  addEventListener('keyup', (e) => keys.delete(e.code));
  const stickEl = document.getElementById('stick'), knob = stickEl.firstElementChild;
  let move = { x: 0, y: 0 }, moveId = null, lookId = null, last = {}, stickOrigin = null;
  canvas.addEventListener('pointerdown', (e) => {
    ensureAudio();
    const touch = e.pointerType === 'touch';
    if (touch && e.clientX < innerWidth / 2 && moveId === null) {
      moveId = e.pointerId; stickOrigin = { x: e.clientX, y: e.clientY };
      stickEl.style.display = 'block'; stickEl.style.left = `${e.clientX - 60}px`; stickEl.style.top = `${e.clientY - 60}px`;
    } else if (lookId === null) lookId = e.pointerId;
    last[e.pointerId] = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = last[e.pointerId]; if (!p) return;
    if (e.pointerId === moveId) {
      const dx = clamp(e.clientX - stickOrigin.x, -50, 50), dy = clamp(e.clientY - stickOrigin.y, -50, 50);
      move = { x: dx / 50, y: dy / 50 }; knob.style.transform = `translate(${dx}px, ${dy}px)`;
    } else if (e.pointerId === lookId) {
      player.yaw -= (e.clientX - p.x) * 0.004; player.pitch = clamp(player.pitch - (e.clientY - p.y) * 0.003, -1.1, 1.2);
    }
    last[e.pointerId] = { x: e.clientX, y: e.clientY };
  });
  const release = (e) => {
    if (e.pointerId === moveId) { moveId = null; move = { x: 0, y: 0 }; stickEl.style.display = 'none'; knob.style.transform = ''; }
    if (e.pointerId === lookId) lookId = null;
    delete last[e.pointerId];
  };
  canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release);

  // ---------- mist state (霧會記仇) ----------
  const mistState = { stirredAt: -999 };
  let now = 0;
  function stir() {
    mistState.stirredAt = now; playSwing();
    showHint('霧被劍風攪散了——20 秒後會回流');
  }
  const mistMultiplier = () => {
    const t = now - mistState.stirredAt;
    if (t < 0.4) return lerp(1, SPEC.stirMultiplier, t / 0.4);
    if (t < SPEC.regroupDelay) return SPEC.stirMultiplier;
    if (t < SPEC.regroupDelay + SPEC.regroupDuration) return lerp(SPEC.stirMultiplier, 1, (t - SPEC.regroupDelay) / SPEC.regroupDuration);
    return 1;
  };

  // ---------- audio ----------
  let ac = null, master = null, musicNodes = {}, muffled = false, soundOn = true;
  function ensureAudio() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain(); master.gain.value = soundOn ? 0.9 : 0; master.connect(ac.destination);
      startAmbience(); startMusic();
    } catch { ac = null; }
  }
  if (autoAudio) ensureAudio();
  function noiseBuffer(sec = 2) {
    const b = ac.createBuffer(1, ac.sampleRate * sec, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b;
  }
  let windGain, windFilter;
  function startAmbience() {
    const src = ac.createBufferSource(); src.buffer = noiseBuffer(3); src.loop = true;
    windFilter = ac.createBiquadFilter(); windFilter.type = 'lowpass'; windFilter.frequency.value = 400;
    windGain = ac.createGain(); windGain.gain.value = 0.04;
    src.connect(windFilter).connect(windGain).connect(master); src.start();
  }
  function drip(gain) {
    if (!ac) return;
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.frequency.setValueAtTime(1800 + Math.random() * 1400, t); o.frequency.exponentialRampToValueAtTime(500, t + 0.08);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g).connect(master); o.start(t); o.stop(t + 0.13);
  }
  function startMusic() {
    for (const [k, url] of Object.entries(MUSIC)) {
      const el = new Audio(); el.crossOrigin = 'anonymous'; el.loop = true; el.src = url; el.preload = 'auto';
      try {
        const srcN = ac.createMediaElementSource(el), lp = ac.createBiquadFilter(), g = ac.createGain();
        lp.type = 'lowpass'; lp.frequency.value = 8000; g.gain.value = 0;
        srcN.connect(lp).connect(g).connect(master);
        musicNodes[k] = { el, lp, g };
        el.play().catch(() => {});
      } catch { /* music optional */ }
    }
  }
  function bellStrike(b, dist, pan) {
    if (!ac) return;
    const range = muffled ? SPEC.bells.muffledRange : SPEC.bells.bronzeRange;
    const dbPer10 = muffled ? 54 / (range / 10) : SPEC.dbPer10m;
    const db = -dbPer10 * (dist / 10);
    const amp = 0.35 * Math.pow(10, db / 20);
    if (amp < 0.0015) return;
    const t = ac.currentTime, f0 = muffled ? 330 : 660, decay = muffled ? 0.45 : 3.4;
    const p = ac.createStereoPanner(); p.pan.value = pan; p.connect(master);
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = muffled ? 900 : lerp(9000, 1800, clamp(dist / range, 0, 1)); lp.connect(p);
    for (const [ratio, a] of [[1, 1], [2.0, 0.5], [2.4, 0.35], [3.0, 0.25], [4.2, 0.12]]) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = f0 * ratio; g.gain.setValueAtTime(amp * a, t); g.gain.exponentialRampToValueAtTime(0.0001, t + decay / ratio * 1.4);
      o.connect(g).connect(lp); o.start(t); o.stop(t + decay * 1.5);
    }
  }
  function playSwing() {
    if (!ac) return;
    const t = ac.currentTime, src = ac.createBufferSource(); src.buffer = noiseBuffer(0.5);
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(600, t); bp.frequency.exponentialRampToValueAtTime(3200, t + 0.25);
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    src.connect(bp).connect(g).connect(master); src.start(t);
  }

  // ---------- HUD ----------
  const $ = (id) => document.getElementById(id);
  let hintTimer;
  function showHint(text, ms = 3200) { const h = $('hint'); h.textContent = text; h.classList.add('on'); clearTimeout(hintTimer); hintTimer = setTimeout(() => h.classList.remove('on'), ms); }
  $('btn-swing').addEventListener('click', () => { ensureAudio(); stir(); });
  $('btn-bell').addEventListener('click', () => {
    ensureAudio(); muffled = !muffled;
    $('btn-bell').textContent = muffled ? '🔕 消音鈴（40 m）' : '🔔 銅鈴（120 m）';
    $('btn-bell').classList.toggle('on', muffled);
    showHint(muffled ? '換成內襯皮革的消音鈴：傳得近，但不再引來蜘蛛' : '換回銅鈴：傳得遠，但 30 m 內的蜘蛛會被吸引');
  });
  $('btn-sound').addEventListener('click', () => {
    ensureAudio(); soundOn = !soundOn; if (master) master.gain.value = soundOn ? 0.9 : 0;
    $('btn-sound').textContent = soundOn ? '🔊 聲音：開' : '🔈 聲音：關';
  });
  showHint(`歡迎，${String(playerId).toUpperCase()}。往南走進霧裡，循著鈴聲前進。`, 5200);

  // ---------- loop ----------
  const clock = new THREE.Clock();
  let lastZone = '', vis = SPEC.visibility.zumfut, nextDrip = 1;
  function zoneAt(z) { return z < -10 ? 'zumfut' : z < 70 ? 'edge' : z < 470 ? 'deep' : 'rim'; }
  function baseVisibility(z) {
    if (z < -10) return lerp(SPEC.visibility.zumfut, SPEC.visibility.edge, smooth(-40, -10, z));
    if (z < 70) return lerp(SPEC.visibility.edge, SPEC.visibility.deep, smooth(20, 70, z));
    if (z < 470) return SPEC.visibility.deep;
    return lerp(SPEC.visibility.deep, SPEC.visibility.rim, smooth(470, 495, z));
  }
  function collide(nx, nz) {
    const cx = Math.floor(nx / cell), cz = Math.floor(nz / cell);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const list = grid.get(`${cx + i},${cz + j}`); if (!list) continue;
      for (const c of list) {
        const dx = nx - c.x, dz = nz - c.z, d = Math.hypot(dx, dz), min = c.r + 0.4;
        if (d < min && d > 1e-4) { nx = c.x + dx / d * min; nz = c.z + dz / d * min; }
      }
    }
    return [clamp(nx, -420, 420), clamp(nz, -170, RIM_Z - 0.8)];
  }

  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05); now += dt;
    // movement
    let fx = 0, fz = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) fz += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) fz -= 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) fx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) fx += 1;
    fx += move.x; fz -= move.y;
    const mag = Math.hypot(fx, fz);
    const zone = zoneAt(player.z);
    if (mag > 0.05) {
      const run = keys.has('ShiftLeft') || keys.has('ShiftRight') || Math.hypot(move.x, move.y) > 0.92;
      const speed = (run ? SPEC.run : SPEC.walk) * (zone === 'deep' || zone === 'edge' ? SPEC.leafLitter : 1) * Math.min(mag, 1);
      const sx = fx / mag, sz = fz / mag;
      const dx = (Math.cos(player.yaw) * sx - Math.sin(player.yaw) * sz) * speed * dt;
      const dz = (-Math.sin(player.yaw) * sx - Math.cos(player.yaw) * sz) * speed * dt;
      [player.x, player.z] = collide(player.x + dx, player.z + dz);
    }
    const bob = mag > 0.05 ? Math.sin(now * 9) * 0.035 : 0;
    camera.position.set(player.x, SPEC.eyeHeight + bob, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');

    // mist
    const target = baseVisibility(player.z) * mistMultiplier();
    vis = lerp(vis, target, 1 - Math.exp(-dt * 2.2));
    scene.fog.density = 1.73 / vis;
    const rimT = smooth(470, 498, player.z);
    scene.fog.color.setHex(SPEC.fogColor).lerp(new THREE.Color(0xe2e7e4), rimT); scene.background.copy(scene.fog.color);
    mist.position.set(player.x, 0, player.z);
    for (let i = 0; i < mistN; i++) { // slow drift, wrap around player
      let x = mistPos[i * 3] + Math.sin(now * 0.1 + i) * dt * 0.6, z = mistPos[i * 3 + 2] + dt * 0.25;
      if (z > 60) z -= 120; mistPos[i * 3] = x; mistPos[i * 3 + 2] = z;
    }
    mistGeo.attributes.position.needsUpdate = true;
    mistMat.opacity = clamp(0.42 - (vis - 15) * 0.0045, 0.06, 0.42);
    for (let i = 0; i < fallN; i++) { // mist pouring over the rim into the cloud sea
      fallPos[i * 3 + 1] -= fallVel[i] * dt; fallPos[i * 3 + 2] += fallVel[i] * 0.35 * dt;
      if (fallPos[i * 3 + 1] < -90) { fallPos[i * 3 + 1] = 0.5; fallPos[i * 3 + 2] = RIM_Z + 1.5 + Math.random() * 3; }
    }
    fallGeo.attributes.position.needsUpdate = true;

    // bells
    const listenerFwd = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    let luring = false;
    for (const b of bells) {
      b.next -= dt;
      b.swing *= Math.exp(-dt * (muffled ? 6 : 1.5));
      b.mesh.rotation.z = Math.sin(now * 9) * b.swing;
      if (b.next <= 0) {
        b.next = 6 + Math.random() * 4; b.swing = 0.35;
        const dx = b.x - player.x, dz = b.z - player.z, dist = Math.hypot(dx, dz);
        const right = new THREE.Vector3(-listenerFwd.z, 0, listenerFwd.x);
        const pan = clamp((dx * right.x + dz * right.z) / Math.max(dist, 1), -1, 1);
        bellStrike(b, dist, pan);
        if (!muffled) for (const s of spiders) {
          if (Math.hypot(s.g.position.x - b.x, s.g.position.z - b.z) < SPEC.bells.spiderHearing) { s.target.set(b.x + (Math.random() - 0.5) * 6, 0, b.z + 5 + Math.random() * 4); s.lured = 8; }
        }
      }
    }
    for (const s of spiders) {
      s.lured = Math.max(0, s.lured - dt);
      if (s.lured > 0 && Math.hypot(s.g.position.x - player.x, s.g.position.z - player.z) < 45) luring = true;
      if (s.g.position.distanceTo(s.target) < 1.5) {
        const z = clamp(s.g.position.z + (Math.random() - 0.5) * 60, 60, 460);
        s.target.set(s.g.position.x + (Math.random() - 0.5) * 60, 0, z);
      }
      const dir = s.target.clone().sub(s.g.position); dir.y = 0;
      const sp = (s.lured > 0 ? 3.2 : 1.1) * dt;
      if (dir.length() > 0.01) { dir.normalize(); s.g.position.addScaledVector(dir, sp); s.g.rotation.y = Math.atan2(dir.x, dir.z); }
      s.phase += dt * (s.lured > 0 ? 14 : 6);
      s.legs.forEach((l, k) => { l.rotation.x = ((k % 4) - 1.5) * 0.35 + Math.sin(s.phase + k * 1.7) * 0.25; });
    }
    if (luring && Math.floor(now) % 6 === 0 && !$('hint').classList.contains('on')) showHint('灌木蜘蛛被銅鈴聲吸引過去了（聽覺 30 m）', 2600);

    // ambience & music
    if (ac) {
      nextDrip -= dt; if (nextDrip <= 0) { nextDrip = 0.4 + Math.random() * (zone === 'zumfut' ? 3 : 1.2); drip(zone === 'rim' ? 0.02 : 0.05); }
      const wind = SPEC.climate[zone].wind;
      windGain.gain.value = lerp(windGain.gain.value, clamp(0.03 + wind * 0.02, 0.03, 0.22), dt);
      windFilter.frequency.value = lerp(windFilter.frequency.value, 300 + wind * 90, dt);
      const town = zone === 'zumfut' ? 1 : 0;
      const cutoff = vis < 15 ? 1200 : vis < 30 ? 2500 : 8000;   // music_triggers: lowpass follows fog
      if (musicNodes.town) musicNodes.town.g.gain.value = lerp(musicNodes.town.g.gain.value, 0.28 * town, dt * 0.8);
      if (musicNodes.forest) {
        musicNodes.forest.g.gain.value = lerp(musicNodes.forest.g.gain.value, 0.3 * (1 - town), dt * 0.8);
        musicNodes.forest.lp.frequency.value = lerp(musicNodes.forest.lp.frequency.value, cutoff, dt * 1.5);
      }
    }

    // world motion
    basket.position.y = 2 + (Math.sin(now * 0.25) * 0.5 + 0.5) * 50;
    gate.rotation.y += dt * 0.6;

    // HUD
    if (zone !== lastZone) { lastZone = zone; $('hud-zone').textContent = SPEC.climate[zone].name; if (zone === 'rim') showHint('樓層外緣：霧越過鋼鐵護欄，流進下方的雲海'); }
    const c = SPEC.climate[zone];
    $('hud-vis').textContent = `${Math.round(vis)} m`;
    $('hud-climate').textContent = `${c.temp.toFixed(1)}°C／${c.hum}%`;
    $('hud-wind').textContent = `${c.wind.toFixed(1)} m/s${zone === 'rim' ? '（外緣）' : ''}`;
    const t = now - mistState.stirredAt;
    $('hud-mist').textContent = t < SPEC.regroupDelay ? `攪散中・${Math.ceil(SPEC.regroupDelay - t)} 秒後回流`
      : t < SPEC.regroupDelay + SPEC.regroupDuration ? '回流中…' : '靜止';
    $('hud-mist-bar').style.width = `${clamp(100 - (vis / 90) * 100, 0, 100)}%`;

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
  window.__floor003 = { player, stir, setPlayer: (x, z, yaw = 0, pitch = 0.1) => Object.assign(player, { x, z, yaw, pitch }), get vis() { return vis; } };
  requestAnimationFrame(frame);
}
