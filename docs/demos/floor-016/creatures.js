// 沼澤鱷、鱷魚侍衛、濕地蛙兵與鱷魚王琦利克。程序建模；動作由姿勢函式每幀計算。+Z 是正前方。
import * as THREE from 'three';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .55, metalness: .05, ...o });
const S = new THREE.SphereGeometry(1, 18, 12), C = new THREE.CylinderGeometry(.75, 1, 1, 9), K = new THREE.ConeGeometry(1, 1, 7), BX = new THREE.BoxGeometry(1, 1, 1), Y = new THREE.Vector3(0, 1, 0), SHARED = [S, C, K, BX];
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), tmp = v3(), lerp = THREE.MathUtils.lerp;
function part(parent, geo, mat, p, s, r = [0, 0, 0]) { const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.scale.set(...s); m.rotation.set(...r); m.castShadow = true; parent.add(m); return m; }
/** 把單位圓柱擺在 a 到 b 之間（b 端較粗） */
function span(m, a, b, r) { tmp.subVectors(a, b); const l = tmp.length() || .001; m.position.addVectors(a, b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(Y, tmp.divideScalar(l)); m.scale.set(r, l, r); }
const disposeTree = g => g.traverse(o => { if (o.isMesh && !SHARED.includes(o.geometry)) o.geometry.dispose(); });

let bump = null;
function scaleBump() { // 鱗片：交錯排列的凸起方塊
  if (bump) return bump; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#222'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const px = x * 16 + (y % 2) * 8, r = g.createRadialGradient(px + 8, y * 16 + 8, 1, px + 8, y * 16 + 8, 10); r.addColorStop(0, '#fff'); r.addColorStop(.6, '#aaa'); r.addColorStop(1, '#222'); g.fillStyle = r; for (const o of [0, -256]) g.fillRect(px + 1 + o, y * 16 + 1, 14, 14); }
  bump = new THREE.CanvasTexture(c); bump.wrapS = bump.wrapT = THREE.RepeatWrapping; return bump;
}
/** 沿 Z 軸放樣。rings: [z, 半寬, 上高, 下高, 中心 y]；背深腹淺寫進頂點色 */
const RAD = 16;
function loft(rings, top, belly, rep = 1) {
  const pos = [], uv = [], col = [], idx = [], a = new THREE.Color(top), b = new THREE.Color(belly), c = new THREE.Color();
  rings.forEach(([z, w, t, d, y], i) => { for (let j = 0; j <= RAD; j++) { const q = j / RAD * Math.PI * 2, s = Math.sin(q), k = Math.cos(q); pos.push(k * w * (Math.abs(k) ** .08), y + s * (s > 0 ? t : d), z); uv.push(j / RAD * 4 * rep, i / rings.length * 5 * rep); c.copy(b).lerp(a, THREE.MathUtils.smoothstep(s, -.55, .05)); if (s > .2) c.multiplyScalar(.82 + (Math.sin(z * 5) > .2 ? .18 : 0)); col.push(c.r, c.g, c.b); } });
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < RAD; j++) { const p = i * (RAD + 1) + j, q = p + RAD + 1, flip = rings[1][0] > rings[0][0]; idx.push(...(flip ? [p, p + 1, q, p + 1, q + 1, q] : [p, q, p + 1, p + 1, q, q + 1])); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const skinMat = (k = 1) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .04, bumpMap: scaleBump(), bumpScale: 2.4 * k, side: THREE.DoubleSide });

/** 鱷魚頭：關節在原點，吻部朝 +Z，長度約 1.55 */
function crocHead(skin, { top, belly, king = false }) {
  const g = new THREE.Group(), bone = std(0xe9dfc0, { roughness: .4 }), mouth = std(0xa8574c, { roughness: .45 }), upper = new THREE.Group(), jaw = new THREE.Group(); g.add(upper, jaw);
  upper.add(new THREE.Mesh(loft([[-.12, .3, .2, .16, .06], [.1, .38, .27, .1, .06], [.3, .37, .26, .06, .06], [.5, .28, .17, .04, .05], [.8, .22, .13, .03, .03], [1.1, .19, .12, .03, .02], [1.35, .21, .14, .04, .02], [1.5, .17, .11, .04, .02], [1.57, .04, .04, .02, .02]], top, belly, .7), skin));
  jaw.add(new THREE.Mesh(loft([[-.1, .28, .06, .18, -.06], [.12, .35, .04, .17, -.06], [.4, .28, .03, .13, -.05], [.8, .2, .03, .1, -.04], [1.2, .17, .03, .09, -.03], [1.42, .13, .03, .07, -.03], [1.5, .03, .02, .03, -.03]], belly, belly, .7), skin));
  part(upper, S, mouth, [0, .02, .7], [.17, .035, .75]); part(jaw, S, mouth, [0, -.015, .68], [.17, .035, .7]);
  for (const k of [-1, 1]) {
    for (let i = 0; i < 11; i++) { const z = .35 + i * .108, w = lerp(.29, .18, Math.min(1, i / 6)) + (i > 8 ? .01 : 0), l = .09 + (i % 3 === 1 ? .05 : 0); part(upper, K, bone, [k * w * .95, -.03, z], [.026, l, .026], [Math.PI, 0, -k * .1]); part(jaw, K, bone, [k * w * .84, .02, z + .05], [.022, l * .85, .022], [0, 0, -k * .1]); }
    part(upper, S, skin.clone(), [k * .2, .3, .22], [.12, .11, .15]).material.vertexColors = false; upper.children.at(-1).material.color.set(top);
    const eye = std(king ? 0xffc02a : 0xd8b53a, { roughness: .08, emissive: king ? 0xff8a10 : 0x9a7a10, emissiveIntensity: king ? 1.1 : .5 }); part(upper, S, eye, [k * .265, .335, .27], [.06, .068, .075]); part(upper, S, std(0x0a0805, { roughness: .05 }), [k * .312, .34, .29], [.018, .056, .014]); part(upper, S, std(0x17150e), [k * .07, .15, 1.42], [.035, .02, .05]);
  }
  if (king) { // 骨冠與殘破的金箍
    const gold = std(0xd8a83c, { metalness: .85, roughness: .3 }), ring = new THREE.TorusGeometry(.36, .05, 8, 28); part(upper, ring, gold, [0, .27, -.02], [1, 1, 1.4], [Math.PI / 2 - .12, 0, 0]);
    for (let i = 0; i < 9; i++) { const a = Math.PI + i / 8 * Math.PI, m = Math.abs(i - 4), h = .62 - m * .07; part(upper, K, bone, [Math.cos(a) * .37, .3 + h * .42, Math.sin(a) * .36 + .02], [.062, h, .062], [Math.sin(a) * .42, 0, -Math.cos(a) * .42]); }
    part(upper, BX, std(0x8f3a30), [.27, .42, .24], [.02, .02, .34], [0, .25, .3]);
  }
  return { group: g, set(open) { jaw.rotation.x = open * .72; upper.rotation.x = -open * .36; } };
}

/** 四足鱷魚。king=true 是守層 Boss */
function quadruped({ king = false } = {}) {
  const g = new THREE.Group(), top = king ? 0x26382a : [0x4c5a30, 0x55562f, 0x3e5233][Math.random() * 3 | 0], belly = king ? 0xb4a26a : 0xb9b083, skin = skinMat(king ? 1.4 : 1), plate = std(king ? 0x1d2b20 : 0x39452a, { roughness: .5 }), claw = std(0x2a2417);
  const N = 30, rest = []; // 0 = 頸，30 = 尾尖
  for (let i = 0; i <= N; i++) { const k = i / N, z = 1.5 - k * 5.4, body = Math.exp(-(((k - .24) / .2) ** 2)), tail = Math.max(0, 1 - Math.max(0, k - .42) / .6); const w = k < .42 ? .34 + body * .36 : .4 * tail ** 1.25 + .015, h = k < .42 ? .26 + body * .2 : .3 * tail ** .95 + .02; rest.push([z, w, h, h * (k < .42 ? .9 : .75), .5]); }
  const geo = loft(rest, top, belly, 1.4), mesh = new THREE.Mesh(geo, skin); mesh.castShadow = true; mesh.frustumCulled = false; g.add(mesh); const src = geo.attributes.position.array.slice();
  const spikes = []; for (let i = 1; i < N; i++) { const [, w, h] = rest[i]; if (i < 15) for (const k of i % 2 ? [-.62, -.2, .2, .62] : [-.42, 0, .42]) spikes.push([i, k * w, h * Math.sqrt(1 - (k * .95) ** 2), king ? .13 : .085, k]); else for (const k of i < 22 ? [-.5, .5] : [0]) spikes.push([i, k * w, h * .92, (king ? .24 : .15) * (1 - (i - 15) / 26), k]); }
  const im = new THREE.InstancedMesh(K, plate, spikes.length); im.castShadow = true; im.frustumCulled = false; g.add(im);
  const head = crocHead(skin, { top, belly, king }); g.add(head.group);
  const legs = []; for (const k of [-1, 1]) for (const f of [1, 0]) { const m = [part(g, C, plate, [0, 0, 0], [1, 1, 1]), part(g, C, plate, [0, 0, 0], [1, 1, 1])], foot = new THREE.Group(); part(foot, S, plate, [0, .05, .05], [.13, .06, .17]); for (let i = -1; i < 2; i++) part(foot, K, claw, [i * .08, .03, .24], [.026, .13, .026], [1.6, 0, 0]); g.add(foot); legs.push({ k, f, m, foot }); }
  const moss = []; if (king) { const mm = std(0x5d8a34, { roughness: 1 }), fe = std(0x8a6a4a, { metalness: .7, roughness: .5 }); for (let i = 0; i < 16; i++) moss.push([3 + i % 9, (Math.random() - .5) * .7, part(g, S, mm, [0, 0, 0], [.1 + Math.random() * .14, .045, .12 + Math.random() * .12])]); // 背上長了苔與斷鍊
    const chain = new THREE.TorusGeometry(.62, .05, 6, 26); part(g, chain, fe, [0, .52, 1.12], [.82, .72, 1]); for (let i = 0; i < 4; i++) part(g, new THREE.TorusGeometry(.08, .025, 5, 10), fe, [.5, .32 - i * .12, 1.15], [1, 1.3, 1], [0, i % 2 * 1.57, 0]); }
  const P = Array.from({ length: N + 1 }, () => ({ x: 0, y: 0, z: 0, a: 0, p: 0 })), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), VV = v3(), SS = v3(); let walk = 0, frame = Math.random() * 4 | 0;
  const scale = king ? 2.55 : 1.15; g.scale.setScalar(scale);
  const state = { mode: '', coil: 0, bite: 0, tail: 0, side: 1, stun: 0, roll: 0 };
  return { group: g, state, height: king ? 3.4 : 1.4, scale, dispose: () => disposeTree(g),
    pose(t, { tell = 0, strike = 0, dead = 0, speed = 0, swim = 0, dt = 1 / 60, coil = 0, tail = 0, bite = 0, stun = 0, side = 1, roll = 0 } = {}) {
      const open = Math.max(tell * .85, bite > 0 ? Math.max(0, 1 - bite * 2.6) : 0, stun * .4 * (1 + Math.sin(t * 7)) / 2, dead * .3) * (strike > .55 ? .1 : 1), rear = Math.max(tell, coil * (tail ? 0 : 1)) * .5; walk += speed * dt * (king ? 3.4 : 7); frame++;
      if (!king && frame % 2 && !dead && !tell && !strike) return; // 雜兵的蒙皮隔幀更新
      const lift = swim ? 0 : .02 + Math.min(1, speed) * .05, sway = .05 + Math.min(1, speed) * (swim ? .2 : .11); let x = 0, z = 1.5, y = 0, a = Math.sin(walk) * sway * .5 + state.coil * 0; const curl = (tail > 0 ? lerp(-.13, .25, tail) : -coil * .13 * (state.mode === 'tail' ? 1 : 0)) * side, L = 5.4 / N;
      a += (tail > 0 ? lerp(.25, -.35, tail) : coil * .25 * (state.mode === 'tail' ? 1 : 0)) * side;
      for (let i = 0; i <= N; i++) { const k = i / N, p = P[i]; if (i) { a += Math.sin(walk * 1 - k * 5.5 + .8) * sway * (.25 + k * 1.1) * .32 + (k > .36 ? curl * (1.15 - k * .5) : 0) + Math.sin(t * 1.3 - k * 4) * .006; x -= Math.sin(a) * L; z -= Math.cos(a) * L; } y = lift + (k < .4 ? (1 - k / .4) * rear * .55 : 0) - (k > .45 && !swim ? (k - .45) * .55 * (1 - Math.abs(curl) * 3) : 0) + (k > .5 ? Math.max(0, coil) * (state.mode === 'tail' ? (k - .5) * .9 : 0) : 0); p.x = x; p.y = y; p.z = z; p.a = a; p.p = k < .4 ? rear * .32 : 0; }
      const mid = P[7], ox = mid.x, attr = geo.attributes.position, arr = attr.array, spin = dead * Math.PI * .92 + roll * Math.PI * 2, cr = Math.cos(spin), sr = Math.sin(spin); // 翻滾
      for (let i = 0; i <= N; i++) { const p = P[i], ca = Math.cos(p.a), sa = Math.sin(p.a); p.x -= ox; for (let j = 0; j <= RAD; j++) { const q = (i * (RAD + 1) + j) * 3; let lx = src[q], ly = src[q + 1] - .5; const br = 1 + Math.sin(t * 1.7) * .012; [lx, ly] = [lx * cr - ly * sr, lx * sr + ly * cr]; arr[q] = p.x + lx * ca * br; arr[q + 1] = p.y + .5 + ly * br; arr[q + 2] = p.z - lx * sa; } } attr.needsUpdate = true; if (king || frame % 6 < 2) geo.computeVertexNormals();
      spikes.forEach(([i, sx, sy, h, k], n) => { const p = P[i], lx = sx * cr - sy * sr, ly = sx * sr + sy * cr; E.set(-.35, p.a, -k * .7 + spin); Q.setFromEuler(E); M.compose(VV.set(p.x + lx * Math.cos(p.a), p.y + .5 + ly + h * .25 * cr, p.z - lx * Math.sin(p.a)), Q, SS.set(h * .62, h, h * .95)); im.setMatrixAt(n, M); }); im.instanceMatrix.needsUpdate = true;
      moss.forEach(([i, sx, m]) => { const p = P[i], w = rest[i]; m.position.set(p.x + sx * w[1], p.y + .5 + w[2] * .93, p.z); m.visible = spin < .5; });
      const h0 = P[0]; head.group.position.set(h0.x, h0.y + .53 + rear * .12, h0.z - .05 + strike * .35 + (bite > 0 ? Math.sin(Math.min(1, bite * 1.4) * Math.PI) * .75 : 0)); head.group.rotation.set(-rear * .55 + (bite > .2 ? .18 : 0) + stun * .25, h0.a * .5 + Math.sin(t * .8) * .06 * (1 - tell) + stun * Math.sin(t * 5) * .2, spin, 'YXZ'); head.set(open);
      for (const l of legs) { const b = P[l.f ? 5 : 12], ph = walk + (l.k > 0 ? 0 : Math.PI) + (l.f ? 0 : Math.PI), sw = Math.sin(ph) * Math.min(1, speed) * .3, up = Math.max(0, Math.cos(ph)) * Math.min(1, speed) * .16, hip = v3(b.x + l.k * .42, b.y + .46, b.z), foot = v3(b.x + l.k * (.82 + (swim ? .1 : 0)), swim ? .22 : up + (l.f ? rear * .0 : 0), b.z + (l.f ? .2 : -.02) + sw - (swim ? .35 : 0)), kn = v3(b.x + l.k * .86, (hip.y + foot.y) / 2 + .16, b.z - (l.f ? .12 : -.14) + sw * .5); if (dead) { foot.y = lerp(foot.y, 1.05, dead); kn.y = lerp(kn.y, .95, dead); } span(l.m[0], hip, kn, .17); span(l.m[1], kn, foot, .115); l.foot.position.copy(foot); l.foot.rotation.y = l.k * .35; }
    } };
}
export const createCroc = () => quadruped();
export const createQilike = () => quadruped({ king: true });

/** 鱷魚侍衛：直立、鐵胸甲、長戟與木盾 */
export function createGuard() {
  const g = new THREE.Group(), body = new THREE.Group(), top = 0x3b4c2f, belly = 0xb7ab78, skin = skinMat(), hide = std(top, { bumpMap: scaleBump(), bumpScale: 2 }), iron = std(0x9aa09f, { metalness: .5, roughness: .42 }), rust = std(0x8a5638, { metalness: .5, roughness: .6 }), wood = std(0x7a5c38, { roughness: .9 }), cloth = std(0x6f2f2a, { roughness: .95 }); g.add(body);
  const trunk = new THREE.Mesh(loft([[-.1, .3, .24, .24, 0], [.15, .4, .3, .33, 0], [.5, .42, .3, .32, 0], [.85, .47, .3, .3, 0], [1.1, .36, .25, .24, 0], [1.3, .22, .2, .2, 0]], top, belly), skin); trunk.rotation.x = -Math.PI / 2; trunk.position.y = .95; trunk.castShadow = true; body.add(trunk);
  part(body, S, iron, [0, 1.72, .06], [.5, .36, .37]); part(body, S, rust, [0, 1.73, .1], [.3, .24, .36]); for (const k of [-1, 1]) { part(body, S, iron, [k * .5, 2.02, 0], [.24, .17, .24]); part(body, K, iron, [k * .56, 2.24, 0], [.07, .24, .07], [0, 0, -k * .3]); } part(body, C, rust, [0, 1.08, 0], [.45, .16, .38]); part(body, BX, cloth, [0, .82, .3], [.42, .56, .05], [-.12, 0, 0]);
  const tail = new THREE.Group(); tail.position.set(0, .95, -.22); body.add(tail); const tg = new THREE.Mesh(loft([[0, .25, .24, .22, 0], [-.4, .19, .2, .18, -.12], [-.8, .13, .15, .13, -.3], [-1.3, .07, .09, .08, -.46], [-1.7, .01, .02, .02, -.5]], top, belly), skin); tg.castShadow = true; tail.add(tg); for (let i = 0; i < 6; i++) part(tail, K, hide, [0, .22 - i * .11, -.1 - i * .24], [.05, .16, .08], [-.5, 0, 0]);
  const head = crocHead(skin, { top, belly }); head.group.scale.setScalar(.82); body.add(head.group);
  const legs = [-1, 1].map(k => ({ k, m: [part(g, C, hide, [0, 0, 0], [1, 1, 1]), part(g, C, hide, [0, 0, 0], [1, 1, 1])], f: part(g, S, hide, [0, 0, 0], [.14, .08, .25]) })), arms = [-1, 1].map(k => [part(body, C, hide, [0, 0, 0], [1, 1, 1]), part(body, C, hide, [0, 0, 0], [1, 1, 1]), part(body, S, hide, [0, 0, 0], [.1, .1, .1])]);
  const hal = new THREE.Group(); body.add(hal); part(hal, C, wood, [0, 0, .5], [.035, 2.7, .035], [Math.PI / 2, 0, 0]); part(hal, K, iron, [0, 0, 2.05], [.07, .46, .03], [Math.PI / 2, 0, 0]); const blade = new THREE.Shape(); blade.moveTo(0, -.18); blade.quadraticCurveTo(.44, -.32, .42, .02); blade.quadraticCurveTo(.44, .3, 0, .18); part(hal, new THREE.ExtrudeGeometry(blade, { depth: .035, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 1 }), iron, [.02, 0, 1.62], [1, 1, 1], [-Math.PI / 2, 0, -Math.PI / 2 * 0]);
  const sh = new THREE.Group(); body.add(sh); part(sh, new THREE.CylinderGeometry(.52, .52, .07, 20), wood, [0, 0, 0], [1, 1, 1.25], [Math.PI / 2, 0, 0]); part(sh, new THREE.TorusGeometry(.52, .045, 6, 24), iron, [0, 0, 0], [1, 1.25, 1]); part(sh, S, iron, [0, 0, .06], [.13, .13, .1]); let walk = 0;
  g.scale.setScalar(1.12);
  return { group: g, height: 2.9, dispose: () => disposeTree(g), pose(t, { tell = 0, strike = 0, dead = 0, speed = 0, dt = 1 / 60 } = {}) {
    walk += speed * dt * 8; const bob = Math.abs(Math.sin(walk)) * .05 * speed; body.position.set(0, bob - dead * .72, 0); body.rotation.set(-tell * .16 + strike * .3 + dead * -1.35, -tell * .5 + strike * .5, 0); tail.rotation.y = Math.sin(t * 1.8) * .22 - strike * .5; head.group.position.set(0, 2.28, .16); head.group.rotation.set(.12 + tell * .1, tell * .4 - strike * .4 + Math.sin(t * .7) * .12, 0); head.set(Math.max(tell * .5, strike * .7, .08 + Math.sin(t * 1.4) * .04));
    legs.forEach(l => { const sw = Math.sin(walk + (l.k > 0 ? 0 : Math.PI)) * .36 * speed, hip = v3(l.k * .22, .98 - dead * .6, 0), f = v3(l.k * .27, .08 + Math.max(0, Math.cos(walk + (l.k > 0 ? 0 : Math.PI))) * .16 * speed, sw + dead * .7), kn = v3(l.k * .3, (hip.y + f.y) / 2 + .04, (hip.z + f.z) / 2 + .2); span(l.m[0], hip, kn, .19); span(l.m[1], kn, f, .12); l.f.position.set(f.x, f.y, f.z + .1); });
    const hy = 1.42 + tell * .7 - strike * .5, hz = .42 - tell * .3 + strike * .65; hal.position.set(.56, hy, hz); hal.rotation.set(-1.05 + tell * -.45 + strike * 1.35, strike * .35, 0); sh.position.set(-.58, 1.48, .5 - strike * .3); sh.rotation.set(0, -.35, 0);
    [[-1, v3(-.56, 1.46, .4 - strike * .3)], [1, v3(.56, hy, hz)]].forEach(([k, h], i) => { const s = v3(k * .48, 1.95, 0), e = s.clone().lerp(h, .5).add(v3(k * .14, -.12, -.12)); span(arms[i][0], s, e, .13); span(arms[i][1], e, h, .1); arms[i][2].position.copy(h); });
  } };
}

/** 濕地蛙兵：蹲伏跳躍，手持魚叉與荷葉盾 */
export function createFrog() {
  const g = new THREE.Group(), body = new THREE.Group(), sk = std([0x6d9a3a, 0x7b8f34, 0x4f8a50][Math.random() * 3 | 0], { roughness: .28 }), bl = std(0xd9d29a, { roughness: .35 }), dk = std(0x14120c, { roughness: .1 }), eye = std(0xe8a92c, { roughness: .1 }), wood = std(0x7a5c38, { roughness: .9 }), iron = std(0x8a8f8c, { metalness: .8, roughness: .35 }), leaf = std(0x4f7a34, { roughness: .7, side: THREE.DoubleSide }), rope = std(0xb59a62, { roughness: 1 }); g.add(body);
  part(body, S, sk, [0, .72, -.05], [.42, .46, .44], [.35, 0, 0]); part(body, S, bl, [0, .66, .1], [.36, .4, .36], [.2, 0, 0]); part(body, S, sk, [0, 1.12, .18], [.42, .24, .38]); part(body, S, bl, [0, 1.02, .22], [.39, .15, .36]); part(body, S, dk, [0, 1.075, .24], [.4, .012, .345]); const throat = part(body, S, bl, [0, .92, .34], [.24, .16, .2]);
  for (const k of [-1, 1]) { part(body, S, sk, [k * .24, 1.33, .2], [.15, .15, .15]); part(body, S, eye, [k * .27, 1.35, .25], [.115, .12, .115]); part(body, S, dk, [k * .3, 1.355, .345], [.075, .032, .03], [0, k * .3, 0]); }
  for (let i = 0; i < 7; i++) part(body, S, std(0x3c5a26), [(Math.random() - .5) * .5, .8 + Math.random() * .3, -.36 + Math.random() * .12], [.07, .06, .05]); part(body, new THREE.TorusGeometry(.4, .035, 6, 24), rope, [0, .6, .02], [1.06, 1.08, 1], [1.4, 0, 0]); for (let i = 0; i < 9; i++) part(body, K, leaf, [Math.cos(i * .7) * .38, .44, Math.sin(i * .7) * .38], [.09, .36, .02], [Math.PI, -i * .7 + 1.57, 0]);
  const legs = [-1, 1].map(k => ({ k, m: [part(g, C, sk, [0, 0, 0], [1, 1, 1]), part(g, C, sk, [0, 0, 0], [1, 1, 1])], f: part(g, S, sk, [0, 0, 0], [.17, .035, .27]) })), arms = [-1, 1].map(() => [part(body, C, sk, [0, 0, 0], [1, 1, 1]), part(body, C, sk, [0, 0, 0], [1, 1, 1]), part(body, S, sk, [0, 0, 0], [.08, .08, .08])]);
  const fork = new THREE.Group(); body.add(fork); part(fork, C, wood, [0, 0, .3], [.028, 2, .028], [Math.PI / 2, 0, 0]); for (const k of [-1, 0, 1]) part(fork, K, iron, [k * .1, 0, 1.45], [.022, .4, .022], [Math.PI / 2, 0, 0]); part(fork, BX, iron, [0, 0, 1.26], [.26, .04, .04]);
  const pad = part(body, new THREE.CircleGeometry(.42, 20, .2, 5.9), leaf, [0, 0, 0], [1, 1, 1]); let walk = 0; g.scale.setScalar(1.2);
  return { group: g, height: 1.9, dispose: () => disposeTree(g), pose(t, { tell = 0, strike = 0, dead = 0, speed = 0, dt = 1 / 60 } = {}) {
    walk += speed * dt * 7; const hop = Math.abs(Math.sin(walk)) * .4 * speed + Math.sin(Math.min(1, strike) * Math.PI / 2) * .55, crouch = tell * .26; body.position.set(0, hop - crouch - dead * .4, 0); body.rotation.set(-tell * .2 + strike * .4, 0, dead * 2.8); throat.scale.setScalar(.2 + Math.max(0, Math.sin(t * 5)) * .06 + tell * .1);
    legs.forEach(l => { const hip = v3(l.k * .3, .55 + hop - crouch, -.1), f = v3(l.k * .48, .04 + hop * .7, .12 - hop * .8), kn = v3(l.k * (.68 - hop * .3), .62 + hop * .55 - crouch * .3, .3 - hop * .7); span(l.m[0], hip, kn, .15); span(l.m[1], kn, f, .08); l.f.position.set(f.x, f.y, f.z + .1); l.f.rotation.set(hop, l.k * .4, 0); });
    const h = v3(.5, .86 + tell * .28, .28 - tell * .35 + strike * .75); fork.position.copy(h); fork.rotation.set(-.5 + tell * .35 + strike * .55, 0, 0); pad.position.set(-.5, .8, .46); pad.rotation.set(-.15, -.35, 0);
    [[-1, v3(-.48, .8, .4)], [1, h]].forEach(([k, e], i) => { const s = v3(k * .36, .88, .1), m = s.clone().lerp(e, .5).add(v3(k * .12, -.1, -.04)); span(arms[i][0], s, m, .085); span(arms[i][1], m, e, .065); arms[i][2].position.copy(e); });
  } };
}

/** 鎮民：斗笠、蓑衣色長外套、圍巾 */
export function createTownsfolk({ coat, hat, scarf, short }) {
  const g = new THREE.Group(), cm = std(coat, { roughness: .9, metalness: 0 }), skin = std(0xc9966f, { roughness: .7, metalness: 0 }), sm = std(scarf, { roughness: .9, metalness: 0 }), dk = std(0x2a2620, { roughness: .8 }), straw = std(hat, { roughness: 1, side: THREE.DoubleSide }), L = p => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), 18);
  for (const k of [-1, 1]) { part(g, C, dk, [k * .12, .42, 0], [.095, .84, .095], [Math.PI, 0, 0]); part(g, S, dk, [k * .12, .07, .06], [.09, .08, .17]); }
  const torso = new THREE.Group(); g.add(torso); part(torso, L([[.33, .52], [.27, .8], [.2, .98], [.23, 1.2], [.25, 1.36], [.16, 1.48], [.07, 1.52]]), cm, [0, 0, 0], [1, 1, .74]); part(torso, L([[.205, .95], [.217, .98], [.217, 1.04], [.205, 1.07]]), sm, [0, 0, 0], [1.05, 1, .8]);
  const arms = [-1, 1].map(k => { const a = new THREE.Group(); a.position.set(k * .26, 1.38, 0); part(a, S, cm, [0, 0, 0], [.1, .1, .1]); part(a, C, cm, [k * .03, -.17, 0], [.085, .36, .085], [Math.PI, 0, k * .1]); part(a, C, cm, [k * .05, -.44, .05], [.075, .32, .075], [Math.PI - .3, 0, 0]); part(a, S, skin, [k * .05, -.62, .1], [.06, .08, .06]); torso.add(a); return a; });
  part(torso, L([[.34, 1.16], [.3, 1.3], [.2, 1.46], [.1, 1.53]]), std(0x8a8148, { roughness: 1, side: THREE.DoubleSide }), [0, 0, 0], [1, 1, .82]); part(torso, new THREE.TorusGeometry(.11, .05, 8, 16), sm, [0, 1.52, .01], [1.1, 1, 1.2], [1.4, 0, 0]);
  const head = new THREE.Group(); head.position.y = 1.68; torso.add(head); part(head, S, skin, [0, 0, 0], [.118, .15, .13]); part(head, S, skin, [0, -.02, .13], [.022, .035, .03]); for (const k of [-1, 1]) part(head, S, dk, [k * .045, .015, .118], [.016, .016, .012]); part(head, S, dk, [0, .03, -.035], [.128, .145, .12]); part(head, L([[.4, .03], [.3, .1], [.16, .2], [.02, .3], [0, .3]]), straw, [0, 0, 0], [1, 1, 1]);
  if (short) { g.scale.set(1.12, .86, 1.12); part(head, S, std(0x6e5236, { roughness: 1 }), [0, -.13, .07], [.1, .13, .08]); }
  return { group: g, pose(t, talk) { torso.position.y = Math.sin(t * 1.5) * .008; head.rotation.y = Math.sin(t * .4) * .25 * (1 - talk); arms[1].rotation.x = -.1 - talk * (.75 + Math.sin(t * 4) * .15); arms[0].rotation.x = Math.sin(t * .9) * .04; } };
}
