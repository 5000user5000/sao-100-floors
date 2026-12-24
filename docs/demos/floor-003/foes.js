// SAO 100 Floors — Floor 003：巢穴女王與野外 Boss（MIT）
// 女王蜘蛛 Nephila Regina：沿用共用蜘蛛模型（黑金重上色＋腹囊＋金冠），前搖可讀、可彈反。
// 怠惰樹人 The Indolent Treent：同一套樹人骨架的苔綠變體；會打瞌睡回血，要用劍技叫醒。
// 數值、招式與外觀為本專案擴寫；名稱與「女王巢穴／野外 Boss 守隘口」為原著錨點。
import * as THREE from 'three';
import * as ART from './art.js?v=7';
import { REST, side, ease, settle } from './nerius.js?v=2';

const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

// ================================================================== 女王蜘蛛
export const QUEEN = { bars: 2, barHp: 3400, r: 2.5, k: 1.95 };
// 腹囊花紋：橫紋與一對眼斑，逐像素畫在貼圖上，邊緣才不會跟著網格起鋸齒
let abTex = null;
function abdomenTex() {
  if (abTex) return abTex; const W = 512, H = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), im = g.createImageData(W, H), d = im.data, ss = (e0, e1, v) => { const q = clamp((v - e0) / (e1 - e0), 0, 1); return q * q * (3 - 2 * q); };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const u = (i + 0.5) / W * 6.28318, v = (j + 0.5) / H * Math.PI, x = -Math.cos(u) * Math.sin(v), y = Math.cos(v), z = Math.sin(u) * Math.sin(v), n = ART.PERLIN.noise(x * 2.4, y * 2.4, z * 2.4), f = ART.PERLIN.noise(x * 17, y * 17, z * 17), a = Math.atan2(y, x), t = (z + 1) / 2, dd = Math.hypot((Math.abs(x) - 0.42) * 2.2, z * 1.1 - 0.05) + f * 0.012;
    const top = ss(-0.34, -0.1, y + f * 0.03), band = ss(0.34, 0.42, Math.sin(t * 15.5 + Math.sin(a * 4) * 0.55 + f * 0.12)) * top, dot = (1 - ss(0.29, 0.32, dd)) * ss(0.22, 0.32, y), eye = (1 - ss(0.13, 0.15, dd)) * ss(0.22, 0.32, y), gold = Math.max(band, dot) * (1 - eye), k = 1 + f * 0.16 + n * 0.12, q = (j * W + i) * 4; d[q] = lerp(46, 206, gold) * k; d[q + 1] = lerp(41, 160, gold) * k; d[q + 2] = lerp(49, 74, gold) * k; d[q + 3] = 255; }
  g.putImageData(im, 0, 0); abTex = new THREE.CanvasTexture(cv); abTex.colorSpace = THREE.SRGBColorSpace; abTex.anisotropy = 4; return abTex;
}
export function makeQueen() {
  const m = ART.makeSpiderModel(), g = m.g, bones = m.body.skeleton.bones, body = bones[1], k = QUEEN.k;
  if (m.glb) { const mat = m.body.material.clone(); // 甲殼改成黑金：依綁定位置在腿上做出一圈圈金環（Nephila 屬的特徵）
    m.body.material = ART.patchMat(mat, 'queenglb', [(sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQP;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vQP = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vQP; float qBand;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          float qL = dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ), qR = length( vQP.xz * vec2( 1.0, 0.8 ) );
          qBand = smoothstep( 0.9, 1.15, qR ) * smoothstep( 0.35, 0.6, sin( qR * 9.0 ) * 0.5 + 0.5 );
          qBand = max( qBand, ( 1.0 - smoothstep( 0.9, 1.15, qR ) ) * smoothstep( 0.55, 0.75, sin( vQP.z * 11.0 + sin( vQP.x * 7.0 ) * 0.7 ) * 0.5 + 0.5 ) * smoothstep( 0.9, 1.3, vQP.y ) );
          diffuseColor.rgb = mix( vec3( 0.021, 0.018, 0.024 ), vec3( 0.50, 0.30, 0.07 ), qBand ) * ( 0.35 + qL * 3.2 );`)
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = mix( 0.12, 0.75, qBand );')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix( 0.42, 0.34, qBand );');
    }, ART.PATCH.char(m.U)]); }
  // 腹囊、金冠與眼睛：掛在身體骨上
  const ab = new THREE.SphereGeometry(1, 48, 32); { const p = ab.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = ART.PERLIN.noise(x * 2.4, y * 2.4, z * 2.4), s = 1 + n * 0.05, w = 0.86 + 0.2 * Math.sin(Math.min(1, (z + 1) / 2 * 1.15) * Math.PI * 0.72); p.setXYZ(i, x * w * s * 0.92, y * w * s * 0.86, z * 1.36 * s); } ab.computeVertexNormals(); }
  const abM = ART.patchMat(new THREE.MeshPhysicalMaterial({ map: abdomenTex(), roughness: 0.34, metalness: 0.15, clearcoat: 0.55, clearcoatRoughness: 0.35 }), 'queenab', [ART.PATCH.char(m.U)]), abd = new THREE.Mesh(ab, abM); abd.position.set(0, 0.38, -1.42); abd.rotation.x = 0.3; abd.castShadow = true; body.add(abd);
  const cr = new ART.Batch(); for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.36, L = 0.52 - Math.abs(i - 3) * 0.075; cr.add(ART.organicTube([V(Math.sin(a) * 0.3, 0.34, 0.42), V(Math.sin(a) * 0.44, 0.34 + L * 0.55, 0.34), V(Math.sin(a) * 0.56, 0.36 + L, 0.12)], (t) => 0.05 * (1 - t * 0.94), { radial: 7, seg: 9, bump: 0 }), i % 2 ? 0xd9a844 : 0xf0c766); } const crown = cr.build(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.9, roughness: 0.28, emissive: 0x3a2608 })); crown.matrixAutoUpdate = true; body.add(crown);
  const eyeM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.35, 0.2), toneMapped: false }), eg = []; for (const [x, y, z, s] of [[0.1, 0.14, 1.0, 0.055], [-0.1, 0.14, 1.0, 0.055], [0.24, 0.17, 0.94, 0.04], [-0.24, 0.17, 0.94, 0.04], [0.09, 0.25, 0.93, 0.035], [-0.09, 0.25, 0.93, 0.035], [0.33, 0.24, 0.83, 0.03], [-0.33, 0.24, 0.83, 0.03]]) eg.push(new THREE.SphereGeometry(s, 8, 6).translate(x, y, z)); const eyes = new THREE.Mesh(ART.merge(eg), eyeM); body.add(eyes);
  const glow = new THREE.PointLight(0xff5a2a, 6, 9, 2); glow.position.set(0, 0.7, 1.7); body.add(glow);
  g.scale.setScalar(k); return { ...m, g, abd, eyes, eyeM, glow, bodyBone: body, legs: bones.slice(2), baseY: body.position.y };
}
const QREST = { rx: 0, rz: 0, dy: 0, fl: 0, abd: 0.3 };
export function poseQueen(B, dt, now, speed) {
  const Q = B.model, p = { ...QREST }; let rate = 8; p.dy = Math.sin(now * 1.7) * 0.04; p.abd = 0.3 + Math.sin(now * 1.7) * 0.04;
  if (B.dormant) { p.dy = -0.42; p.abd = 0.12; rate = 3; }
  else if (B.state === 'rise') { p.rx = -0.62; p.fl = 1; p.dy = 0.25; p.abd = 0.02; rate = 5; }
  else if (B.act) { const a = B.act, k2 = ease(1 - B.actT / a.dur), after = B.actT <= 0;
    if (a.kind === 'bite') { if (!after) { p.rx = -0.34 * k2; p.fl = 0.7 * k2; p.dy = 0.12 * k2; } else { p.rx = 0.34; p.dy = -0.28; rate = 24; } }
    if (a.kind === 'web') { if (!after) { p.rx = 0.3 * k2; p.abd = 0.3 + 1.0 * k2; p.dy = 0.2 * k2; } else { p.abd = 0.1; p.rx = 0.1; rate = 22; } }
    if (a.kind === 'legs') { if (!after) { p.dy = -0.2 * k2; p.rz = Math.sin(now * 22) * 0.03 * k2; } else { p.dy = 0.22; rate = 20; } }
    if (a.kind === 'leap') { p.dy = a.t < 0.45 ? -0.5 * ease(a.t / 0.45) : 0.1; p.rx = a.t > 0.45 && a.t < a.land ? -0.2 : 0; rate = 16; }
    if (a.kind === 'brood') { p.rx = -0.66; p.fl = 1.1; p.abd = 0.0; p.dy = 0.3; rate = 6; }
  } else if (B.weak > 0) { p.dy = -0.62; p.rz = 0.2; p.abd = 0.1; p.rx = 0.08; rate = 9; }
  const c = 1 - Math.exp(-dt * rate), C = B.pose || (B.pose = { ...p }); for (const n in p) C[n] += (p[n] - C[n]) * c;
  Q.animate(B.phaseT, speed); Q.bodyBone.position.y += C.dy; Q.bodyBone.rotation.x = C.rx; Q.bodyBone.rotation.z += C.rz; Q.abd.rotation.x = C.abd; Q.abd.position.y = 0.38 + (C.abd - 0.3) * 0.5;
  if (C.fl > 0.01 || B.act?.kind === 'legs') Q.legs.forEach((b, i) => { const fwd = b.position.z > 0.35 ? 1 : 0; if (fwd) b.rotateOnAxis(V(-1, 0, 0), C.fl * 0.75); if (B.act?.kind === 'legs' && B.actT <= 0) b.rotateY(Math.sin(now * 30 + i) * 0.2); });
  const hot = B.weak > 0 ? 0.25 : B.act && B.actT > 0 ? 1.7 : 1; Q.eyeM.color.setRGB(2.6 * hot, 0.35 * hot, 0.2 * hot); Q.glow.intensity = 6 * hot;
}

// ctx：由 game.js 提供（狀態、危區、特效、音效、生怪）
export function createQueen(ctx, zone, origin) {
  const { G, P, T, FX, BFX, sfx, noise, tone, telegraph, prompt, banner, rumble } = ctx, M = makeQueen(), A = zone.arena, cx = origin.x + A.x, cz = origin.z + A.z;
  M.g.position.set(cx, 0, cz - 3); const total = QUEEN.bars * QUEEN.barHp;
  const B = { id: 'boss-queen', kind: 'queen', big: true, bars: QUEEN.bars, barHp: QUEEN.barHp, nameKey: 'name.queen', model: M, U: M.U, g: M.g, pos: M.g.position, hp: total, maxHp: total, r: QUEEN.r, hitY: 2.6, lockY: 6.2, eyeY: 2.4, state: 'rise', dormant: true, wakeR: 17, introT: 2.2, cd: 1.6, act: null, actT: 0, weak: 0, flash: 0, alive: true, phase: 1, actYaw: 0, nets: [], aggro: { player: 0, ally: 0 }, targetWho: 'player', phaseT: 0, brood: 0, poison: 0, lastWeb: -9, lastLeap: -9, webs: [] };
  // 蛛絲束：一條拉長的面片，命中或落空後短暫留在場上
  const strandG = new THREE.CylinderGeometry(0.5, 0.05, 1, 8, 1, true); strandG.translate(0, 0.5, 0); strandG.rotateX(Math.PI / 2); const strandM = new THREE.MeshBasicMaterial({ color: 0xe8efec, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }), strand = new THREE.Mesh(strandG, strandM); strand.visible = false; ctx.scene.add(strand); let strandT = 0;
  const shootWeb = (yaw, len) => { strand.position.set(B.pos.x + Math.sin(yaw) * 2.4, 1.5, B.pos.z + Math.cos(yaw) * 2.4); strand.rotation.set(0.06, yaw, 0, 'YXZ'); strand.scale.set(1.5, 1, len - 2.4); strand.visible = true; strandT = 0.55; };
  const phaseOf = () => { const k = B.hp / B.maxHp; return k > 0.6 ? 1 : k > 0.3 ? 2 : 3; };
  function attack(d, yaw, target) {
    const opt = []; B.actYaw = yaw; if (d < 7.4) opt.push('bite', 'bite', 'legs'); if (d > 5 && G.now - B.lastWeb > 5) opt.push('web', 'web'); if (G.now - B.lastLeap > (B.phase === 3 ? 6 : 9)) opt.push('leap'); if (!opt.length) return; const pick = opt[(Math.random() * opt.length) | 0], fast = B.phase === 3 ? 0.88 : 1;
    if (pick === 'bite') { const dur = Math.max(0.8, 0.9 * fast); B.act = { kind: 'bite', dur, recover: 0.75 }; B.actT = dur; sfx.hiss(); telegraph({ shape: 'fan', x: B.pos.x, z: B.pos.z, r: 7.4, yaw, arc: 1.35, dur, pct: 0.16, owner: B, parryable: true, onHit: () => { P.poison = Math.max(P.poison, 4); prompt(T('p.poisoned')); }, after: () => { noise(0.2, 1500, 300, 0.5); BFX.dirt(B.pos.x + Math.sin(yaw) * 5, B.pos.z + Math.cos(yaw) * 5, 8, 3, 1.2); } }); }
    if (pick === 'legs') { const dur = 1.0 * fast; B.act = { kind: 'legs', dur, recover: 0.8 }; B.actT = dur; noise(dur, 500, 1600, 0.2); telegraph({ shape: 'circle', x: B.pos.x, z: B.pos.z, r: 6.6, dur, pct: 0.13, owner: B, onHit: () => { P.stun = 0.6; }, after: () => { G.shake = Math.max(G.shake, 0.3); noise(0.3, 900, 200, 0.5); BFX.dirt(B.pos.x, B.pos.z, 22, 4, 5.5); } }); }
    if (pick === 'web') { const dur = Math.max(0.8, 0.85 * fast), len = Math.min(22, d + 7); B.lastWeb = G.now; B.act = { kind: 'web', dur, recover: 0.7 }; B.actT = dur; noise(dur, 2200, 3600, 0.14, 'highpass'); telegraph({ shape: 'line', x: B.pos.x, z: B.pos.z, yaw, len, width: 2.4, dur, pct: 0.05, color: 0xd6e4ff, owner: B, parryable: true, onHit: () => { P.webbed = 3.2; prompt(T('p.webbed'), 1.8); }, after: () => { shootWeb(yaw, len); noise(0.16, 5200, 1800, 0.35, 'highpass'); } }); }
    if (pick === 'leap') { B.lastLeap = G.now; const land = 1.45 * fast, a = Math.random() * 6.283; let x = target.x + Math.cos(a) * 0.6, z = target.z + Math.sin(a) * 0.6; const ox = x - cx, oz = z - cz, od = Math.hypot(ox, oz); if (od > A.r - 4) { x = cx + ox / od * (A.r - 4); z = cz + oz / od * (A.r - 4); } B.act = { kind: 'leap', dur: land, recover: 0.2, t: 0, land, from: [B.pos.x, B.pos.z], to: [x, z] }; B.actT = land; noise(0.4, 300, 900, 0.3);
      telegraph({ shape: 'circle', x, z, r: 5.0, dur: land, pct: 0.22, owner: B, onHit: () => { P.stun = 0.9; prompt(T('p.knocked')); }, after: () => { if (!B.alive) return; sfx.stomp(); G.shake = 0.6; rumble(1, 0.7, 260); B.weak = 2.6; FX.crack({ x, z }, 5); BFX.dirt(x, z, 34, 6, 4); prompt(T('p.queenWeak'), 1.8); } }); }
  }
  const broodCall = () => { B.actYaw = B.g.rotation.y; B.act = { kind: 'brood', dur: 1.5, recover: 0.4 }; B.actT = 1.5; sfx.roar(); G.shake = 0.35; banner(T('b.brood'), T('b.broodSub'), 2.2); zone.brood.slice(0, B.phase === 3 ? 4 : 3).forEach(([x, z], i) => setTimeout(() => { if (!B.alive || ctx.zone() !== 'nest') return; const s = ctx.makeSpider(origin.x + x, origin.z + z); s.state = 'chase'; s.lured = 20; s.hp = s.maxHp = 250; s.brood = true; BFX.dirt(origin.x + x, origin.z + z, 10, 4, 1); FX.burstShards(V(origin.x + x, 0.8, origin.z + z), new THREE.Color(1.1, 1.05, 0.85), 16, 0.8); noise(0.25, 1800, 500, 0.3); }, 500 + i * 260)); };
  B.update = (dt) => {
    B.weak = Math.max(0, B.weak - dt); M.U.uFlash.value = B.flash > 0 ? 0.35 : 0; if (strandT > 0) { strandT -= dt; strandM.opacity = Math.min(0.75, strandT * 2); strand.scale.x = 0.7 + strandT * 1.4; if (strandT <= 0) strand.visible = false; }
    let speed = 0; const target = B.targetWho === 'ally' && G.ally ? G.ally.pos : P.pos, dx = target.x - B.pos.x, dz = target.z - B.pos.z, d = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz);
    ctx.rim(M.U, B.act && B.actT > 0 ? 0.5 + 0.3 * Math.sin(G.now * 26) : 0);
    if (B.state === 'rise') { if (B.dormant) { poseQueen(B, dt, G.now, 0); if (!P.dead && d < B.wakeR) ctx.wake(B, 'b.queen', 'b.queenSub'); return; } B.introT -= dt; G.shake = Math.max(G.shake, 0.12); poseQueen(B, dt, G.now, 0); B.g.rotation.y += angDiff(yaw, B.g.rotation.y) * Math.min(1, dt * 3); if (B.introT <= 0) { B.state = 'fight'; if (!G.lock) G.lock = B; } return; }
    ctx.aggroTick(B, dt); const ph = phaseOf(); if (ph !== B.phase) { B.phase = ph; if (ph > 1 && B.weak <= 0 && !B.act) broodCall(); else B.pendingBrood = true; ctx.updateBars(); }
    if (B.act) { B.actT -= dt; if (B.actT > 0 && B.act.kind !== 'leap') B.g.rotation.y += angDiff(B.actYaw, B.g.rotation.y) * Math.min(1, dt * 8);
      if (B.act.kind === 'leap') { const a = B.act; a.t += dt; const u = clamp((a.t - 0.45) / (a.land - 0.45), 0, 1); B.pos.x = lerp(a.from[0], a.to[0], ease(u)); B.pos.z = lerp(a.from[1], a.to[1], ease(u)); B.pos.y = Math.sin(u * Math.PI) * 6.4; }
      if (B.actT <= -B.act.recover) { B.pos.y = 0; B.act = null; B.cd = (0.9 + Math.random() * 0.8) * (B.phase === 3 ? 0.65 : 1); } }
    else { if (B.pendingBrood && B.weak <= 0) { B.pendingBrood = false; broodCall(); poseQueen(B, dt, G.now, 0); return; } B.cd -= dt; if (B.weak <= 0) { B.g.rotation.y += angDiff(yaw, B.g.rotation.y) * Math.min(1, dt * 3.2); if (d > 5.4) { speed = B.phase === 3 ? 4.6 : 3.6; B.pos.x += dx / d * speed * dt; B.pos.z += dz / d * speed * dt; } } if (B.cd <= 0 && !P.dead && B.weak <= 0) attack(d, yaw, target); }
    const ox = B.pos.x - cx, oz = B.pos.z - cz, od = Math.hypot(ox, oz); if (od > A.r - 3) { B.pos.x = cx + ox / od * (A.r - 3); B.pos.z = cz + oz / od * (A.r - 3); }
    B.phaseT += dt * (speed > 0 ? 9 : 2); poseQueen(B, dt, G.now, speed);
  };
  B.reset = () => { B.hp = B.maxHp; B.state = 'rise'; B.dormant = true; B.introT = 2.2; B.act = null; B.weak = 0; B.phase = 1; B.pendingBrood = false; B.pos.set(cx, 0, cz - 3); B.g.rotation.y = 0; strand.visible = false; };
  B.dispose = () => { ctx.scene.remove(strand); };
  return B;
}

// ================================================================== 怠惰樹人（野外 Boss）
export const TREENT = { bars: 2, barHp: 3600, r: 2.6 };
export function poseTreent(B, dt, now) {
  const p = { ...REST }; let rate = 4.5; const br = Math.sin(now * 0.8); p.tx = 0.18 + br * 0.03; p.hy = -0.1 + br * 0.05; p.a0x = p.a1x = -0.12; p.a0z = -0.34; p.a1z = 0.34; p.e0x = p.e1x = -0.25; p.nx = 0.05;
  const sit = (k) => { p.hy = -1.72 * k; p.l0x = p.l1x = -1.18 * k; p.k0x = p.k1x = 1.24 * k; p.l0z = -0.26; p.l1z = 0.26; p.tx = 0.42 * k + 0.1 + br * 0.035; p.nx = 0.52 * k; side(p, 0, -0.75 * k, 0.12, -0.55 * k); side(p, 1, -0.75 * k, 0.12, -0.55 * k); };
  if (B.dormant || B.nap) { sit(1); rate = 2.2; }
  else if (B.state === 'rise') { const k = 1 - B.introT / 2.6; if (k < 0.5) { sit(1 - k * 1.2); p.nx = -0.1; } else { p.tx = -0.3; p.nx = -0.5; side(p, 0, -2.3, 0.75, -0.7); side(p, 1, -2.3, 0.75, -0.7); } rate = 3; } // 伸懶腰
  else if (B.act) { const a = B.act, k = ease(1 - B.actT / a.dur), after = -B.actT;
    if (a.kind === 'lean') { if (after <= 0) { p.tx = 0.18 - 0.5 * k; p.nx = -0.25 * k; side(p, 0, -2.5 * k, 0.3, -0.2); side(p, 1, -2.5 * k, 0.3, -0.2); rate = 6; } else { p.tx = 1.18; p.hy = -0.9; p.nx = 0.1; p.l0x = 0.5; p.l1x = 0.3; p.k0x = p.k1x = 0.5; side(p, 0, -1.7, 0.18, -0.1); side(p, 1, -1.7, 0.18, -0.1); rate = after < 0.4 ? 16 : 5; } }
    if (a.kind === 'drum') { const up = Math.sin((1 - B.actT / a.dur) * Math.PI * 3), s = after <= 0 ? 1 : 0; side(p, 0, -1.2 - Math.max(0, up) * 1.1 * s, 0.32, -0.5); side(p, 1, -1.2 - Math.max(0, -up) * 1.1 * s, 0.32, -0.5); p.tx = 0.55; p.hy = -0.55; rate = 14; }
    if (a.kind === 'pods') { side(p, 0, -2.4, 0.5, -0.5 + Math.sin(now * 14) * 0.25); side(p, 1, -2.4, 0.5, -0.5 - Math.sin(now * 14) * 0.25); p.tx = -0.08 + Math.sin(now * 13) * 0.05; p.crown = 1.05 + Math.sin(now * 20) * 0.05; rate = 9; }
    if (a.kind === 'yawn') { if (after <= 0) { p.tx = 0.1 - 0.42 * k; p.nx = -0.7 * k; side(p, 0, -0.4 * k, 1.0 * k + 0.3, -1.3 * k); side(p, 1, -2.4 * k, 0.5, -1.5 * k); rate = 5; } else { p.tx = 0.5; p.nx = 0.18; rate = 8; } }
  } else if (B.weak > 0) { p.tx = 1.12; p.hy = -0.85; p.l0x = 0.5; p.l1x = 0.3; p.k0x = p.k1x = 0.5; side(p, 0, -1.65, 0.2, -0.1); side(p, 1, -1.65, 0.2, -0.1); rate = 4; }
  if (B.walking && !B.act) { const s = Math.sin(B.stride), c = Math.cos(B.stride); p.l0x = -s * 0.36; p.l1x = s * 0.36; p.k0x = 0.08 + Math.max(0, c) * 0.42; p.k1x = 0.08 + Math.max(0, -c) * 0.42; p.tz = c * 0.09; p.a0x += s * 0.22; p.a1x -= s * 0.22; p.hy -= Math.abs(s) * 0.12; }
  if (B.flash > 0) p.tx -= 0.05; settle(B, p, rate, dt);
}
export function createTreent(ctx, zone, origin) {
  const { G, P, T, FX, BFX, sfx, noise, tone, telegraph, prompt, banner, rumble } = ctx, Tm = ART.makeTreant({ style: 'indolent' }), A = zone.arena, cx = origin.x + A.x, cz = origin.z + A.z, hx = origin.x + zone.boss.x, hz = origin.z + zone.boss.z;
  Tm.g.scale.setScalar(0.98); Tm.g.position.set(hx, 0, hz); const total = TREENT.bars * TREENT.barHp;
  const B = { id: 'boss-treent', kind: 'treent', big: true, bars: TREENT.bars, barHp: TREENT.barHp, nameKey: 'name.treent', T: Tm, U: Tm.U, g: Tm.g, pos: Tm.g.position, hp: total, maxHp: total, r: TREENT.r, hitY: 5, lockY: 10.4, eyeY: 4.6, state: 'rise', dormant: true, wakeR: 9.5, introT: 2.6, cd: 2, act: null, actT: 0, weak: 0, flash: 0, alive: true, phase: 1, actYaw: 0, nets: [], aggro: { player: 0, ally: 0 }, targetWho: 'player', stride: 0, walking: false, nap: false, napHit: 0, lastNap: 0, poison: 0 };
  // 睡覺時飄起的「呼」與花粉；落下的種莢
  const pn = 70, pp = new Float32Array(pn * 3), pg = new THREE.BufferGeometry(), ps = []; pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); const pm = new THREE.PointsMaterial({ map: ART.softDotTex(), color: 0xe4d27a, size: 0.55, transparent: true, opacity: 0.8, depthWrite: false }), pts = new THREE.Points(pg, pm); pts.frustumCulled = false; ctx.scene.add(pts); let pollen = 0, pYaw = 0; for (let i = 0; i < pn; i++) ps.push({ x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, l: 0 });
  const podG = new THREE.SphereGeometry(0.42, 10, 8); podG.scale(0.8, 1.35, 0.8); const podM = new THREE.MeshStandardMaterial({ color: 0x7a5a34, roughness: 0.8 }), pods = [], podI = new THREE.InstancedMesh(podG, podM, 12); podI.count = 0; podI.frustumCulled = false; podI.castShadow = true; ctx.scene.add(podI); const m4 = new THREE.Matrix4();
  const wakeNap = (hard) => { B.nap = false; B.lastNap = G.now; if (hard) { B.weak = 3.0; prompt(T('p.napBreak'), 2); sfx.roar(); G.shake = 0.4; } else prompt(T('p.napEnd'), 1.6); B.cd = 0.8; };
  B.onDamage = (dmg, isSkill) => { if (B.dormant) { B.dormantHit = true; return; } if (B.nap) { B.napHit += dmg; if (isSkill || B.napHit > 420) wakeNap(true); } };
  function attack(d, yaw, target) {
    B.actYaw = yaw; const opt = []; if (d < 11) opt.push('lean', 'lean'); if (d < 9) opt.push('drum'); opt.push('pods'); if (d < 13) opt.push('yawn'); if (B.phase === 2 && G.now - B.lastNap > 22) { B.nap = true; B.napHit = 0; B.lastNap = G.now; prompt(T('p.nap'), 2.6); tone(70, 1.4, 'sine', 0.16); return; } const pick = opt[(Math.random() * opt.length) | 0];
    if (pick === 'lean') { B.act = { kind: 'lean', dur: 1.35, recover: 0.4 }; B.actT = 1.35; noise(1.3, 120, 380, 0.28, 'lowpass'); telegraph({ shape: 'line', x: B.pos.x, z: B.pos.z, yaw, len: 11, width: 4.6, dur: 1.35, pct: 0.24, owner: B, onHit: () => { P.stun = 1.0; prompt(T('p.knocked')); }, after: () => { if (!B.alive) return; sfx.stomp(); G.shake = 0.7; rumble(1, 0.8, 300); B.weak = 2.7; prompt(T('p.leanWeak'), 1.8); for (let i = 2; i < 11; i += 2) { const x = B.pos.x + Math.sin(yaw) * i, z = B.pos.z + Math.cos(yaw) * i; BFX.dirt(x, z, 8, 5, 2); if (i % 4 === 2) FX.crack({ x, z }, 2.6); } } }); }
    if (pick === 'drum') { B.act = { kind: 'drum', dur: 1.8, recover: 0.8 }; B.actT = 1.8; [5.2, 8.0, 10.6].forEach((r, i) => telegraph({ shape: 'circle', x: B.pos.x, z: B.pos.z, r, dur: 0.95 + i * 0.42, pct: 0.09, owner: B, onHit: () => { G.shake = 0.3; }, after: () => { if (!B.alive) return; tone(52 - i * 4, 0.5, 'sine', 0.36); noise(0.25, 260, 70, 0.45, 'lowpass'); G.shake = Math.max(G.shake, 0.32); BFX.dirt(B.pos.x, B.pos.z, 14, 4, r * 0.8); } })); }
    if (pick === 'pods') { const n = B.phase === 2 ? 7 : 5; B.act = { kind: 'pods', dur: 1.3, recover: 0.7 }; B.actT = 1.3; noise(1.2, 1400, 2600, 0.16); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = i ? 2 + Math.random() * 6.5 : 0; let x = target.x + Math.cos(a) * r, z = target.z + Math.sin(a) * r; const q = zone.region.collide(x - origin.x, z - origin.z, 0.5); x = q[0] + origin.x; z = q[1] + origin.z; const dur = 1.15 + i * 0.12; pods.push({ x, z, t: 0, dur }); telegraph({ shape: 'circle', x, z, r: 1.9, dur, pct: 0.1, color: 0xd9a03a, owner: B, after: () => { noise(0.14, 1200, 400, 0.32); BFX.dirt(x, z, 6, 3, 0.8); FX.burstShards(V(x, 0.5, z), new THREE.Color(0.9, 0.62, 0.2), 9, 0.6); } }); } }
    if (pick === 'yawn') { B.act = { kind: 'yawn', dur: 1.5, recover: 1.0 }; B.actT = 1.5; sfx.inhale(); prompt(T('p.yawn'), 1.6); telegraph({ shape: 'fan', x: B.pos.x, z: B.pos.z, r: 11.5, yaw, arc: 1.25, dur: 1.5, pct: 0.02, color: 0xe6d060, owner: B, onHit: () => { P.stun = 1.7; prompt(T('p.drowsy'), 1.8); }, after: () => { if (!B.alive) return; pollen = 1.1; pYaw = yaw; noise(1.0, 500, 260, 0.3); } }); }
  }
  B.update = (dt) => {
    const dim = B.dormant || B.nap ? 0.3 : 1, pulse = 0.5 + 0.5 * Math.sin(G.now * 2); B.weak = Math.max(0, B.weak - dt); B.walking = false; Tm.coreMat.color.setRGB((0.9 + pulse * 0.3) * dim, (0.5 + pulse * 0.16) * dim, 0.1 * dim); Tm.coreLight.color.setHex(0xffc46a); Tm.coreLight.intensity = 5 * dim; Tm.U.uFlash.value = B.flash > 0 ? 0.3 : 0; ctx.rim(Tm.U, B.act && B.actT > 0 ? 0.45 + 0.25 * Math.sin(G.now * 24) : 0);
    // 花粉粒子：打呵欠時噴出；睡覺時慢慢往上飄
    for (const q of ps) { if (q.l > 0) { q.l -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vx *= 1 - dt * 0.9; q.vz *= 1 - dt * 0.9; } else { q.y = -50; if (pollen > 0) { const a = pYaw + (Math.random() - 0.5) * 1.2, v = 8 + Math.random() * 9; Object.assign(q, { x: B.pos.x + Math.sin(pYaw) * 2, y: 3.6, z: B.pos.z + Math.cos(pYaw) * 2, vx: Math.sin(a) * v, vy: -1.4 + Math.random() * 1.6, vz: Math.cos(a) * v, l: 0.7 + Math.random() * 0.9 }); } else if ((B.dormant || B.nap) && Math.random() < dt * 0.5) Object.assign(q, { x: B.pos.x + (Math.random() - 0.5), y: 5, z: B.pos.z + 1.4, vx: (Math.random() - 0.5) * 0.4, vy: 0.9, vz: 0.6, l: 2 + Math.random() * 2 }); } } pollen = Math.max(0, pollen - dt); ps.forEach((q, i) => { pp[i * 3] = q.x; pp[i * 3 + 1] = q.y; pp[i * 3 + 2] = q.z; }); pg.attributes.position.needsUpdate = true;
    let n = 0; for (let i = pods.length - 1; i >= 0; i--) { const o = pods[i]; o.t += dt; if (o.t >= o.dur) { pods.splice(i, 1); continue; } const u = clamp((o.t - (o.dur - 0.75)) / 0.75, 0, 1); if (u > 0 && n < 12) { m4.makeRotationY(i); m4.setPosition(o.x, 13 * (1 - u * u) + 0.4, o.z); podI.setMatrixAt(n++, m4); } } podI.count = n; podI.visible = n > 0; if (n) podI.instanceMatrix.needsUpdate = true;
    const target = B.targetWho === 'ally' && G.ally ? G.ally.pos : P.pos, dx = target.x - B.pos.x, dz = target.z - B.pos.z, d = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz);
    if (B.state === 'rise') { if (B.dormant) { poseTreent(B, dt, G.now); if (!P.dead && (d < B.wakeR || B.dormantHit)) ctx.wake(B, 'b.treent', 'b.treentSub'); return; } B.introT -= dt; if (Math.random() < dt * 8) BFX.dirt(B.pos.x, B.pos.z, 3, 3, 3); G.shake = Math.max(G.shake, 0.08); poseTreent(B, dt, G.now); if (B.introT <= 0) { B.state = 'fight'; B.lastNap = G.now; if (!G.lock) G.lock = B; } return; }
    ctx.aggroTick(B, dt); const ph = B.hp / B.maxHp > 0.5 ? 1 : 2; if (ph !== B.phase) { B.phase = ph; ctx.updateBars(); }
    if (B.nap) { B.hp = Math.min(B.maxHp, B.hp + B.maxHp * 0.016 * dt); ctx.updateBars(); if (G.now - B.lastNap > 8) wakeNap(false); poseTreent(B, dt, G.now); return; }
    if (B.act) { B.actT -= dt; if (B.actT > 0) B.g.rotation.y += angDiff(B.actYaw, B.g.rotation.y) * Math.min(1, dt * 5); if (B.actT <= -B.act.recover) { B.act = null; B.cd = (1.15 + Math.random() * 0.9) * (B.phase === 2 ? 0.8 : 1); } }
    else { B.cd -= dt; if (B.weak <= 0) { B.g.rotation.y += angDiff(yaw, B.g.rotation.y) * Math.min(1, dt * 1.5); if (d > 7.5) { const v = 1.35; B.walking = true; B.pos.x += dx / d * v * dt; B.pos.z += dz / d * v * dt; const st = Math.floor(B.stride / Math.PI + 0.5); B.stride += dt * v * 1.5; if (Math.floor(B.stride / Math.PI + 0.5) !== st) { tone(44, 0.4, 'sine', 0.24); noise(0.22, 220, 60, 0.28, 'lowpass'); G.shake = Math.max(G.shake, 0.12); BFX.dirt(B.pos.x, B.pos.z, 5, 2.5, 2.2); } } } if (B.cd <= 0 && !P.dead && B.weak <= 0) attack(d, yaw, target); }
    const ox = B.pos.x - cx, oz = B.pos.z - cz, od = Math.hypot(ox, oz); if (od > A.r - 4) { B.pos.x = cx + ox / od * (A.r - 4); B.pos.z = cz + oz / od * (A.r - 4); }
    poseTreent(B, dt, G.now);
  };
  B.reset = () => { B.hp = B.maxHp; B.state = 'rise'; B.dormant = true; B.dormantHit = false; B.nap = false; B.introT = 2.6; B.act = null; B.weak = 0; B.phase = 1; B.pos.set(hx, 0, hz); B.g.rotation.y = 0; pods.length = 0; };
  B.dispose = () => { ctx.scene.remove(pts, podI); };
  B.g.rotation.y = 0; for (let i = 0; i < 40; i++) poseTreent(B, 0.1, 0);
  return B;
}
