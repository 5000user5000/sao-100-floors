// SAO 100 Floors — Floor 003：守層 Boss 涅里烏斯的動作姿勢與場地特效（MIT）
// 依 floors/floor-003/boss.md：根刺竄出、根網、擴散毒霧、碎石；姿勢以關節目標值＋阻尼趨近，不需要動作檔。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { organicTube, softDotTex, softGround } from './art.js?v=8';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const ease = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };

// ------------------------------------------------------------------ 姿勢
// t=軀幹 h=髖高 n=頭 a=肩 e=肘 l=髖 k=膝；0＝左、1＝右。角度為弧度
export const REST = { tx: 0.26, ty: 0, tz: 0, hy: 0, nx: -0.12, a0x: -0.28, a0z: -0.62, e0x: -0.4, a1x: -0.28, a1z: 0.62, e1x: -0.4, l0x: 0, l0z: -0.14, k0x: 0.08, l1x: 0, l1z: 0.14, k1x: 0.08, crown: 1 };
export const side = (o, i, x, z, e) => { o[`a${i}x`] = x; o[`a${i}z`] = (i ? 1 : -1) * z; o[`e${i}x`] = e; };
export function poseNerius(B, dt, now) {
  const T = B.T, p = { ...REST }; let rate = 6;
  const br = Math.sin(now * 1.25); p.tx += br * 0.025; p.hy = br * 0.04; p.a0z -= br * 0.03; p.a1z += br * 0.03;
  if (B.dormant) { // 枯樹狀態：垂首、雙臂垂地，節瘤只剩微光
    Object.assign(p, { tx: 0.62, nx: 0.5, hy: -0.35, crown: 0.82 }); side(p, 0, -0.62, 0.16, -0.1); side(p, 1, -0.55, 0.2, -0.16); rate = 3;
  } else if (B.state === 'rise') {
    const k = 1 - B.introT / 2.4; p.tx = k < 0.55 ? 0.7 : -0.18; p.nx = k < 0.55 ? 0.4 : -0.45; p.hy = k < 0.55 ? -0.3 : 0.1; const w = k < 0.55 ? 0.3 : 1.15; side(p, 0, -0.2, w, -0.3); side(p, 1, -0.2, w, -0.3); p.crown = 1.08; rate = 4;
  } else if (B.act) {
    const a = B.act, k = ease(1 - B.actT / a.dur), after = -B.actT; // after>0：已出招
    if (a.kind === 'sweep') { const s = a.side, sg = s ? 1 : -1;
      if (after <= 0) { p.ty = 0.75 * sg * k; p.tz = -0.08 * sg * k; side(p, s, 0.35 * k, 0.62 + 0.75 * k, -0.4 - 0.4 * k); rate = 9; }
      else { p.ty = -0.85 * sg; p.tx = 0.42; side(p, s, -1.35, 0.35, -0.15); rate = after < 0.35 ? 20 : 5; } }
    if (a.kind === 'stomp') { const s = a.side, l = `l${s}x`, kn = `k${s}x`;
      if (after <= 0) { p[l] = -0.95 * k; p[kn] = 1.05 * k; p.tx = 0.1 + 0.2 * k; p.hy = 0.12 * k; side(p, 0, -0.1, 1.0, -0.5); side(p, 1, -0.1, 1.0, -0.5); rate = 9; }
      else { p.hy = -0.4; p.tx = 0.6; p.nx = 0.1; rate = 18; } }
    if (a.kind === 'spike') {
      if (after <= 0) { side(p, 0, -2.3 * k, 0.4, -0.5); side(p, 1, -2.3 * k, 0.4, -0.5); p.tx = 0.2 - 0.35 * k; p.nx = -0.35 * k; rate = 8; }
      else { side(p, 0, -1.0, 0.25, -0.1); side(p, 1, -1.0, 0.25, -0.1); p.tx = 0.66; p.hy = -0.35; rate = 18; } }
    if (a.kind === 'net') { side(p, 0, -0.95 * k, 0.4, -0.05); side(p, 1, -0.95 * k, 0.4, -0.05); p.tx = 0.26 + 0.5 * k; p.hy = -0.45 * k; p.nx = -0.3 * k; rate = 9; }
    if (a.kind === 'mist') {
      if (after <= 0) { side(p, 0, -0.9 * k, 0.12, -1.15 * k); side(p, 1, -0.9 * k, 0.12, -1.15 * k); p.tx = 0.26 + 0.3 * k; p.hy = -0.45 * k; p.crown = 1 - 0.3 * k; rate = 8; }
      else { side(p, 0, 0.15, 1.35, -0.25); side(p, 1, 0.15, 1.35, -0.25); p.tx = -0.2; p.nx = -0.5; p.crown = 1.18; rate = after < 0.5 ? 14 : 4; } }
  } else if (B.weak > 0) { p.tx = 0.62; p.nx = 0.25; p.hy = -0.35; side(p, 0, -0.65, 0.3, -0.1); side(p, 1, -0.65, 0.3, -0.1); rate = 5; }
  if (B.walking && !B.act) { const s = Math.sin(B.stride), c = Math.cos(B.stride); p.l0x = -s * 0.42; p.l1x = s * 0.42; p.k0x = 0.08 + Math.max(0, c) * 0.5; p.k1x = 0.08 + Math.max(0, -c) * 0.5; p.tz = c * 0.05; p.ty = s * 0.12; p.a0x += s * 0.3; p.a1x -= s * 0.3; p.hy -= Math.abs(s) * 0.1; }
  if (B.flash > 0) p.tx -= 0.06;
  settle(B, p, rate, dt);
}
// 目標姿勢 → 阻尼趨近 → 套到關節（怠惰樹人共用同一副骨架）
export function settle(B, p, rate, dt) {
  const T = B.T;
  const k = 1 - Math.exp(-dt * rate), C = B.pose || (B.pose = { ...p }); for (const n in p) C[n] += (p[n] - C[n]) * k;
  T.torso.rotation.set(C.tx, C.ty, C.tz); T.hips.position.y = 3.6 + C.hy; T.head.rotation.x = C.nx; T.crown.scale.setScalar(C.crown);
  for (let i = 0; i < 2; i++) { T.arms[i].rotation.set(C[`a${i}x`], 0, C[`a${i}z`]); T.elbows[i].rotation.x = C[`e${i}x`]; T.legs[i].rotation.set(C[`l${i}x`], 0, C[`l${i}z`]); T.knees[i].rotation.set(C[`k${i}x`], 0, -C[`l${i}z`] * 0.8); }
}

// ------------------------------------------------------------------ 場地特效
export const MIST_R = 18; // boss.md §3：半徑約 18 公尺、滯留 12 秒
export function createNeriusFx(scene, rootMat) {
  const root = new THREE.Group(); scene.add(root);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0), sc = V(1, 1, 1), p3 = V(0, 0, 0);
  // 根刺：一叢五根彎刺，全場共用一個 instanced mesh
  const cluster = [[0, 0, 3.1, 0.3], [0.75, 0.2, 2.3, 0.2], [-0.6, 0.55, 2.0, 0.19], [0.1, -0.8, 2.2, 0.2], [-0.75, -0.45, 1.6, 0.16]].map(([x, z, h, r], i) => organicTube([V(x * 0.5, -0.9, z * 0.5), V(x * 0.8, h * 0.3, z * 0.8), V(x * 1.25 + 0.12, h * 0.7, z * 1.25), V(x * 1.6 + 0.2, h, z * 1.5 - 0.1)], (t) => r * (1 - t * 0.96), { radial: 7, seg: 10, sd: i * 3 + 1 }));
  const SN = 14, spikes = new THREE.InstancedMesh(mergeGeometries(cluster, false), rootMat, SN); spikes.count = 0; spikes.frustumCulled = false; spikes.castShadow = true; root.add(spikes);
  const list = [];
  function erupt(x, z, delay) { if (list.length >= SN) list.shift(); list.push({ x, z, t: -delay, yaw: Math.random() * 6.283, s: 0.85 + Math.random() * 0.3, burst: false }); }
  // 根網：及膝高、交錯的拱根
  const netParts = []; for (let k = 0; k < 8; k++) { const a = k * 0.79 + 0.2, r = 2.1, b = a + 2.2 + (k % 3) * 0.45, h = 0.45 + (k % 3) * 0.16; netParts.push(organicTube([V(Math.cos(a) * r, -0.15, Math.sin(a) * r), V(Math.cos(a) * r * 0.55, h, Math.sin(a) * r * 0.55), V(Math.cos(b) * r * 0.5, h * 0.85, Math.sin(b) * r * 0.5), V(Math.cos(b) * r, -0.15, Math.sin(b) * r)], (t) => 0.1 + Math.sin(t * 3.14) * -0.03, { radial: 6, seg: 12, sd: k })); }
  const netGeo = mergeGeometries(netParts, false);
  function makeNet(x, z) { const m = new THREE.Mesh(netGeo, rootMat); m.position.set(x, 0, z); m.scale.y = 0.01; m.castShadow = true; root.add(m); return m; }
  const dropNet = (m) => root.remove(m);
  // 碎石與泥塊
  const DN = 150, dGeo = new THREE.IcosahedronGeometry(0.11, 0), debris = new THREE.InstancedMesh(dGeo, new THREE.MeshStandardMaterial({ color: 0x5d5042, roughness: 1 }), DN); debris.count = 0; debris.frustumCulled = false; root.add(debris);
  const bits = [];
  function dirt(x, z, n = 14, power = 5, spread = 0.8) { for (let i = 0; i < n && bits.length < DN; i++) { const a = Math.random() * 6.283, v = power * (0.4 + Math.random() * 0.6); bits.push({ p: V(x + Math.cos(a) * spread * Math.random(), 0.1, z + Math.sin(a) * spread * Math.random()), v: V(Math.cos(a) * v * 0.45, v, Math.sin(a) * v * 0.45), s: 0.5 + Math.random() * 1.5, life: 1.5, r: Math.random() * 6 }); } }
  // 毒霧：貼地擴散的霧團＋清楚的邊界環（玩家要看得出哪裡安全）
  const MN = 220, seed = [], mg = new THREE.BufferGeometry(), mp = new Float32Array(MN * 3); for (let i = 0; i < MN; i++) seed.push([Math.sqrt(Math.random()) * 0.97, Math.random() * 6.283, Math.pow(Math.random(), 1.6), 0.4 + Math.random()]);
  mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const mistM = softGround(new THREE.PointsMaterial({ map: softDotTex(), color: 0x86a653, size: 7, transparent: true, opacity: 0, depthWrite: false }), 'poison'), cloud = new THREE.Points(mg, mistM); cloud.frustumCulled = false; cloud.visible = false; root.add(cloud);
  const ringM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.75, 1.5, 0.4), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }), rg = new THREE.RingGeometry(0.965, 1, 96); rg.rotateX(-Math.PI / 2);
  const discM = new THREE.MeshBasicMaterial({ color: 0x6f9a3c, transparent: true, opacity: 0, depthWrite: false }), dg = new THREE.CircleGeometry(1, 64); dg.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(rg, ringM), disc = new THREE.Mesh(dg, discM); ring.visible = disc.visible = false; root.add(ring, disc);
  // left＝剩餘秒數（12→0）：前 3 秒由 5 m 擴到 18 m，最後 3 秒縮回散去
  const mistRadius = (left) => left <= 0 ? 0 : left > 9 ? 5 + (MIST_R - 5) * ease((12 - left) / 3) : left < 3 ? 7 + (MIST_R - 7) * ease(left / 3) : MIST_R;
  function setMist(x, z, left, now) {
    const R = mistRadius(left), on = R > 0; cloud.visible = ring.visible = disc.visible = on; if (!on) return 0;
    const k = Math.min(1, left / 2, (12.2 - left) * 1.5); mistM.opacity = 0.3 * k; ringM.opacity = (0.55 + Math.sin(now * 4) * 0.15) * k; discM.opacity = 0.2 * k;
    ring.position.set(x, 0.09, z); disc.position.set(x, 0.07, z); ring.scale.setScalar(R); disc.scale.setScalar(R); cloud.position.set(x, 0, z);
    for (let i = 0; i < MN; i++) { const s = seed[i], a = s[1] + now * 0.09 * s[3], r = s[0] * R; mp[i * 3] = Math.cos(a) * r; mp[i * 3 + 1] = 0.5 + s[2] * 2.6 + Math.sin(now * 0.8 + i) * 0.25; mp[i * 3 + 2] = Math.sin(a) * r; }
    mg.attributes.position.needsUpdate = true; return R;
  }
  function update(dt) {
    let n = 0;
    for (let i = list.length - 1; i >= 0; i--) { const s = list[i]; s.t += dt; if (s.t > 1.5) list.splice(i, 1); }
    for (const s of list) { const t = s.t; let y; // 前搖：地面隆起、刺尖微露；命中瞬間 0.08 秒竄出
      if (t < 0) { y = 0.1 + 0.05 * Math.sin(t * 40); if (Math.random() < dt * 9) dirt(s.x, s.z, 1, 2, 1.3); }
      else { if (!s.burst) { s.burst = true; dirt(s.x, s.z, 12, 6.5, 0.9); } y = t < 0.08 ? 0.1 + t / 0.08 * 1.02 : t < 0.95 ? 1 + 0.12 * Math.exp(-(t - 0.08) * 14) : Math.max(0.01, 1 - ease((t - 0.95) / 0.5)); }
      m4.compose(p3.set(s.x, 0, s.z), q.setFromAxisAngle(up, s.yaw), sc.set(s.s, y * s.s, s.s)); spikes.setMatrixAt(n++, m4); }
    spikes.count = n; spikes.visible = n > 0; if (n) spikes.instanceMatrix.needsUpdate = true;
    n = 0; for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.life -= dt; if (b.life <= 0) { bits.splice(i, 1); continue; } b.v.y -= 15 * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < 0.05) { b.p.y = 0.05; b.v.y *= -0.25; b.v.x *= 0.6; b.v.z *= 0.6; } }
    for (const b of bits) { m4.compose(b.p, q.setFromAxisAngle(up, b.r + b.p.y * 3), sc.setScalar(b.s * Math.min(1, b.life * 3))); debris.setMatrixAt(n++, m4); }
    debris.count = n; debris.visible = n > 0; if (n) debris.instanceMatrix.needsUpdate = true;
  }
  function clear() { list.length = bits.length = 0; spikes.count = debris.count = 0; setMist(0, 0, 0, 0); }
  return { erupt, dirt, makeNet, dropNet, setMist, mistRadius, update, clear };
}
