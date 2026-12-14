import * as THREE from 'three';
import { FLOOR16 } from './world-data.js';
for (const p of ['../../shared/link-start-login.js', '../floor-001/aincrad-lighting.js', '../../sao-vfx.js']) {
  import(p).catch(() => console.info('[floor-016] shared module optional:', p));
}
const en = new URLSearchParams(location.search).get('lang') === 'en';
const hud = document.getElementById('hud'), dialog = document.getElementById('dialog');
const save = JSON.parse(localStorage.getItem('sao_floor016_save') || '{"flags":{},"quest":0,"col":500}');
for (const f of FLOOR16.crossFloor.fromF015) if (save.flags[f] === undefined) save.flags[f] = true;
const persist = () => localStorage.setItem('sao_floor016_save', JSON.stringify(save));

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight); renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xbfd9d2); scene.fog = new THREE.Fog(FLOOR16.lighting.fogColor, 90, 320);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 600);
const sun = new THREE.DirectionalLight(0xfff2df, 2.6);
sun.position.set(80, 120, 40); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -160, right: 160, top: 160, bottom: -160 }); scene.add(sun);
scene.add(new THREE.HemisphereLight(0xdfeeea, 0x8a7a5f, 0.85));
const steel = new THREE.Mesh(new THREE.RingGeometry(150, 260, 48),
  new THREE.MeshStandardMaterial({ color: 0x4a5058, metalness: 0.9, roughness: 0.4, side: THREE.DoubleSide }));
steel.rotation.x = Math.PI / 2; steel.position.y = 90; scene.add(steel);

const tex = new THREE.TextureLoader().load('../floor-001/textures/pbr/cobble_diff.webp',
  t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(40, 40); });
function ground(x, z, r, color, map, y = 0) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 40),
    new THREE.MeshStandardMaterial({ color, roughness: 0.9, map: map || null }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; scene.add(m);
}
ground(0, 0, 150, 0xcfc4a5, tex); ground(-70, -40, 55, 0xf2ead2);
ground(80, 65, 55, 0x5d7a4a); ground(95, 105, 38, 0x3d6b6b, null, 0.15);
const box = (x, y, z, w, h, d, c, rough = 0.8, metal = 0) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal }));
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m;
};
box(0, 1, 0, 16, 2, 16, 0xb8a888);
for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; box(Math.cos(a) * 22, 3, Math.sin(a) * 22, 6, 6, 6, i % 2 ? 0xcbb98e : 0xbfae8e); }
// Riveted steel pumping tower (steel anchor) + distillery copper tanks.
const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3, 46, 12),
  new THREE.MeshStandardMaterial({ color: 0x6b7280, metalness: 1, roughness: 0.35 }));
tower.position.set(14, 23, -14); tower.castShadow = true; scene.add(tower);
for (let i = 0; i < 5; i++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 3, 12),
  new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: 1, roughness: 0.3 }));
  t.position.set(10 + i * 4, 1.5, -20); t.castShadow = true; scene.add(t); }
// Wetwood trees (instanced) + rainmarsh fallen-tree bridges.
const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.8, 9, 7),
  new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 0.85 }), 90);
const canopy = new THREE.InstancedMesh(new THREE.SphereGeometry(3.2, 8, 6),
  new THREE.MeshStandardMaterial({ color: 0x3f6b3a, roughness: 0.9 }), 90);
const M = new THREE.Matrix4();
for (let i = 0; i < 90; i++) { const a = Math.random() * 6.28, r = 12 + Math.random() * 42;
  const x = 82 + Math.cos(a) * r, z = 68 + Math.sin(a) * r;
  M.makeTranslation(x, 4.5, z); trunk.setMatrixAt(i, M);
  M.makeTranslation(x, 10, z); canopy.setMatrixAt(i, M); }
trunk.castShadow = canopy.castShadow = true; scene.add(trunk, canopy);
for (let i = 0; i < 6; i++) { const log = box(82 + i * 5, 0.5, 98 + i * 3, 9, 0.8, 1.2, 0x6b543a);
  log.rotation.y = i * 0.5; }
// Saltgate labyrinth gate (boss hall entrance).
box(115, 9, 0, 4, 18, 22, 0x8d99ae, 0.4, 0.8); box(115, 20, 0, 6, 3, 26, 0x6b7280, 0.35, 1);

function figure(x, z, color, s = 1) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.45 * s, 1.1 * s, 4, 10),
    new THREE.MeshStandardMaterial({ color, roughness: 0.7 }));
  body.position.y = 1.1 * s; body.castShadow = true; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34 * s, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xe8c39e, roughness: 0.6 }));
  head.position.y = 2.15 * s; g.add(head); g.position.set(x, 0, z); scene.add(g); return g;
}
const player = figure(0, 14, 0x2b3a55);
const npcs = FLOOR16.npcs.map(n => ({ ...n, obj: figure(n.pos[0], n.pos[1], n.color) }));
const mobs = FLOOR16.monsters.map(m => ({ ...m, hp: m.elite ? 900 : 320, obj: figure(m.pos[0], m.pos[1], m.color, m.elite ? 1.7 : 1.15) }));

const keys = {}; let yaw = 0, pitch = 0.32, topView = false, quality = 1;
addEventListener('keydown', e => { keys[e.key.toLowerCase()] = true;
  if (e.key.toLowerCase() === 'v') topView = !topView;
  if (e.key.toLowerCase() === 'e') interact();
  if (e.key === ' ') attack();
  if (e.key.toLowerCase() === 'g') { quality = (quality + 1) % 3;
    renderer.setPixelRatio([Math.min(devicePixelRatio, 2), 1.25, 0.75][quality]);
    sun.castShadow = quality < 2; } });
addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);
let drag = null;
renderer.domElement.addEventListener('pointerdown', e => drag = [e.clientX, e.clientY]);
addEventListener('pointerup', () => drag = null);
addEventListener('pointermove', e => { if (!drag) return;
  yaw -= (e.clientX - drag[0]) * 0.005; pitch = Math.max(0.05, Math.min(1.2, pitch + (e.clientY - drag[1]) * 0.004));
  drag = [e.clientX, e.clientY]; });

function nearest(list, r) { let best = null, bd = r;
  for (const o of list) { const d = player.position.distanceTo(o.obj.position); if (d < bd) { bd = d; best = o; } }
  return best; }
function interact() {
  if (player.position.distanceTo(new THREE.Vector3(115, 0, 0)) < 14) { location.href = 'boss.html' + location.search; return; }
  const n = nearest(npcs, 6); if (!n) return;
  const q = FLOOR16.questChain[save.quest];
  if (q && q.npc === n.id) { save.flags[q.flag] = true; save.quest++; save.col += 400;
    if (q.id === 'false_spring') save.flags[FLOOR16.crossFloor.response] = true;
    if (save.quest >= FLOOR16.questChain.length) save.flags[FLOOR16.crossFloor.toF017] = true;
    persist();
    dialog.textContent = `${n.zh}：${q.zh} 完成！flag ${q.flag} 已寫入（+400 Col）`;
  } else dialog.textContent = `${n.zh}（${n.role}）：${n.lines[Math.floor(Math.random() * n.lines.length)]}`;
}
function attack() { // skill-f016-vein-probe: 2-hit, post-motion delay, no cooldown bar
  const m = nearest(mobs.filter(x => x.hp > 0), 7); if (!m) return;
  m.hp -= 170; dialog.textContent = `《測脈突刺》命中 ${m.zh} Lv.${m.lv}（HP ${Math.max(0, m.hp)}）`;
  if (m.hp <= 0) { m.obj.visible = false; save.col += m.elite ? 300 : 60; persist();
    dialog.textContent += ` — 擊破！+${m.elite ? 300 : 60} Col`; }
}
// WebAudio ambience: birdsong fades to silence near rainmarsh danger (@isc777 soundscape).
let audio; addEventListener('pointerdown', () => { if (audio) return;
  audio = new (window.AudioContext || window.webkitAudioContext)();
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = 'sine'; o.frequency.value = 2400; g.gain.value = 0.015;
  o.connect(g).connect(audio.destination); o.start(); audio._g = g; }, { once: false });

let last = performance.now(), frames = 0, fps = 60, t = 0;
function loop(now) { requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  frames++; if (frames % 30 === 0) fps = Math.round(1 / Math.max(dt, 0.001));
  const sp = (keys.shift ? 26 : 12) * dt, f = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const r = new THREE.Vector3(f.z, 0, -f.x);
  if (keys.w) player.position.addScaledVector(f, -sp); if (keys.s) player.position.addScaledVector(f, sp);
  if (keys.a) player.position.addScaledVector(r, -sp); if (keys.d) player.position.addScaledVector(r, sp);
  player.position.x = Math.max(-140, Math.min(140, player.position.x));
  player.position.z = Math.max(-140, Math.min(140, player.position.z));
  for (const m of mobs) if (m.hp > 0) m.obj.position.y = Math.abs(Math.sin(t * 2 + m.pos[0])) * 0.25;
  const day = (Math.sin(t * 0.02) + 1) / 2;
  sun.intensity = 1.4 + day * 1.6;
  sun.color.setHSL(0.09, 0.55, 0.62 + day * 0.22); // 2750K sunset <-> 5900K noon
  if (audio?._g) { const d = player.position.distanceTo(new THREE.Vector3(95, 0, 105));
    audio._g.gain.value = Math.max(0.001, Math.min(0.02, d / 4000)); }
  const camPos = topView ? player.position.clone().add(new THREE.Vector3(0, 130, 40))
    : player.position.clone().add(new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(26));
  camera.position.lerp(camPos, 0.12); camera.lookAt(player.position.x, 2, player.position.z);
  const q = FLOOR16.questChain[save.quest];
  hud.textContent = `${en ? FLOOR16.nameEn : FLOOR16.nameZh} | Lv.28-32 | Col ${save.col} | FPS ${fps} | ` +
    (q ? `${en ? 'Quest' : '任務'} ${q.zh}` : (en ? 'Quest chain complete -> boss.html' : '任務鏈完成 -> 鹽閘迷宮塔 Boss 廳')) +
    ` | WASD ${en ? 'move' : '移動'} Shift ${en ? 'run' : '疾跑'} E ${en ? 'talk' : '對話'} Space ${en ? 'skill' : '劍技'} V ${en ? 'top view' : '俯瞰'} G ${en ? 'quality' : '畫質'}`;
  renderer.render(scene, camera);
}
requestAnimationFrame(loop);
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
