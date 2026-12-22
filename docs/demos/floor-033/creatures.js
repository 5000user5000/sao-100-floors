// 巨蜂、巨蜈與守層毒蠍。部位由 assets/bake-creatures.py 雕塑，動作由姿勢函式每幀計算。+Z 是正前方。
import * as THREE from 'three';
import { loadParts, sculptMat, limb, disposeCreature } from './sculpted.js';

const G = await loadParts(new URL('./assets/creatures.glb', import.meta.url).href);
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .55, metalness: .12, ...o });
const S = new THREE.SphereGeometry(1, 20, 14), C = new THREE.CylinderGeometry(.72, 1, 1, 9), K = new THREE.ConeGeometry(1, 1, 12); for (const g of [S, C, K]) g.userData.shared = true;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), tmp2 = v3();
function part(parent, geo, mat, p, s, r = [0, 0, 0]) { const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.scale.set(...s); m.rotation.set(...r); m.castShadow = true; parent.add(m); return m; }
function put(parent, name, mat, p = [0, 0, 0], s = 1, r = [0, 0, 0]) { return part(parent, G[name], mat, p, Array.isArray(s) ? s : [s, s, s], r); }
function bone(parent, name, mat, len) { const m = put(parent, name, mat); m.userData.len = len; return m; }
const share = m => { m.userData.shared = true; return m; };
const BOSS = share(sculptMat({ micro: 'chitin', bump: .035, rep: .55, metal: .12 })), SMALL = share(sculptMat({ micro: 'chitin', bump: .008, rep: 2.2, metal: .08 })), GLOW = share(std(0x160806, { roughness: .06, emissive: 0xff5a1a, emissiveIntensity: .75 })), AMBER = share(std(0x2a0d04, { roughness: .06, emissive: 0xff7a10, emissiveIntensity: .7 }));
let mirrored = null; const flip = n => { mirrored ??= {}; if (mirrored[n]) return mirrored[n]; const g = G[n].clone().scale(-1, 1, 1), i = g.index.array; for (let q = 0; q < i.length; q += 3) [i[q], i[q + 1]] = [i[q + 1], i[q]]; g.userData = { shared: true }; return mirrored[n] = g; };
function pair(parent, name, k, mat, p = [0, 0, 0], s = 1) { return part(parent, k > 0 ? G[name] : flip(name), mat, p, [s, s, s]); }

/** 複眼：六角小眼的凹凸紋 */
let facet = null; function compound() {
  if (facet) return facet; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 17; x++) { const X = x * 8 - (y % 2) * 4, r = g.createRadialGradient(X, y * 8 + 4, .5, X, y * 8 + 4, 4.4); r.addColorStop(0, '#fff'); r.addColorStop(1, '#222'); g.fillStyle = r; g.beginPath(); g.arc(X, y * 8 + 4, 4.2, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 3); return facet = share(new THREE.MeshPhysicalMaterial({ color: 0x5a150a, roughness: .2, bumpMap: t, bumpScale: 1.5, emissive: 0x8a1c08, emissiveIntensity: .35, emissiveMap: t, iridescence: .7, iridescenceIOR: 1.6 }));
}
/** 翅膜與翅脈 */
let wing = null; function wingParts() {
  if (wing) return wing; const c = document.createElement('canvas'); c.width = 512; c.height = 192; const g = c.getContext('2d'), W = (x, y) => [x / 1.8 * 512, 96 - y * 210]; g.fillStyle = 'rgba(255,214,150,.30)'; g.fillRect(0, 0, 512, 192); const im = g.createLinearGradient(0, 0, 512, 0); im.addColorStop(0, 'rgba(120,60,20,.45)'); im.addColorStop(.3, 'rgba(200,130,60,.12)'); im.addColorStop(1, 'rgba(150,84,30,.3)'); g.fillStyle = im; g.fillRect(0, 0, 512, 192);
  g.strokeStyle = 'rgba(48,24,12,.95)'; g.lineCap = 'round'; const line = (w, ...p) => { g.lineWidth = w; g.beginPath(); g.moveTo(...W(...p[0])); g.bezierCurveTo(...W(...p[1]), ...W(...p[2]), ...W(...p[3])); g.stroke(); };
  line(7, [0, 0], [.5, .3], [1.4, .37], [1.74, .12]); line(4, [0, 0], [.5, .18], [1.1, .26], [1.5, .2]); line(3, [0, 0], [.5, .06], [1.1, .08], [1.66, .02]); line(3, [0, 0], [.4, -.04], [.9, -.1], [1.4, -.13]); line(3, [0, 0], [.3, -.1], [.6, -.18], [.9, -.2]);
  for (const [a, b] of [[[.55, .17], [.62, .06]], [[.85, .22], [.8, .07]], [[1.12, .23], [1.2, .06]], [[.7, .06], [.75, -.08]], [[1.02, .06], [1.0, -.1]], [[1.32, .05], [1.25, -.12]], [[.5, -.05], [.55, -.15]], [[.85, -.09], [.8, -.19]], [[1.4, .21], [1.45, .04]]]) { g.lineWidth = 2.2; g.beginPath(); g.moveTo(...W(...a)); g.lineTo(...W(...b)); g.stroke(); }
  g.fillStyle = 'rgba(60,28,12,.9)'; g.beginPath(); g.ellipse(...W(1.28, .27), 22, 6, .1, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(.5, .32, 1.5, .4, 1.75, .1); sh.bezierCurveTo(1.6, -.24, .6, -.26, 0, 0); const geo = new THREE.ShapeGeometry(sh, 14), p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) { uv.setXY(i, p.getX(i) / 1.8, .5 + p.getY(i) * 210 / 192); p.setZ(i, Math.sin(p.getX(i) * 1.6) * .06 - p.getY(i) ** 2 * .3); } geo.rotateX(-Math.PI / 2); geo.computeVertexNormals(); geo.userData.shared = true;
  return wing = [geo, share(new THREE.MeshPhysicalMaterial({ map: t, transparent: true, roughness: .18, side: THREE.DoubleSide, depthWrite: false, iridescence: .8, iridescenceIOR: 1.4 }))];
}

export function createWasp() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); put(body, 'w_body', SMALL); const abd = new THREE.Group(); abd.position.z = -.3; body.add(abd); put(abd, 'w_abd', SMALL);
  const feelers = [-1, 1].map(k => { part(body, S, compound(), [k * .215, .055, .735], [.105, .165, .118]); const a = new THREE.Group(); a.position.set(k * .07, .2, .82); body.add(a); part(a, C, SMALL_DARK(), [k * .03, .13, .05], [.022, .28, .022], [.35, 0, -k * .2]); part(a, S, SMALL_DARK(), [k * .058, .27, .1], [.026, .026, .026]); part(a, C, SMALL_DARK(), [k * .12, .3, .3], [.02, .42, .02], [1.45, 0, -k * .3]); return a; });
  const [wg, wm] = wingParts(), wings = []; for (const k of [-1, 1]) for (const [z, s] of [[.24, 1], [-.05, .72]]) { const w = new THREE.Group(); w.position.set(k * .18, .28, z); const m = new THREE.Mesh(wg, wm); m.scale.set(k * s, 1, s); m.rotation.y = k * .22; w.add(m); body.add(w); wings.push([w, k]); }
  const legs = []; for (const k of [-1, 1]) for (let i = 0; i < 3; i++) { const l = new THREE.Group(); l.position.set(k * .2, -.22, .32 - i * .22); const m = pair(l, 'w_leg', k, SMALL, [0, 0, 0], .85 + i * .1); m.rotation.y = k * (i - 1) * .5; body.add(l); legs.push(l); }
  g.scale.setScalar(1.25);
  return { group: g, height: 2.6, dispose: () => disposeCreature(g),
    pose(t, { tell = 0, strike = 0, dead = 0 }) {
      for (const [w, k] of wings) w.rotation.z = k * (.15 + Math.sin(t * 95) * .75) * (1 - dead); feelers.forEach((a, i) => { a.rotation.x = Math.sin(t * 4.3 + i * 2) * .16 - tell * .3; });
      body.position.y = (1.75 + Math.sin(t * 2.3) * .16 + tell * .9 - strike * 1.05) * (1 - dead) + .35 * dead; body.rotation.x = .12 - tell * .5 + strike * .35; body.rotation.z = dead * 2.6 + Math.sin(t * 1.7) * .08; abd.rotation.x = tell * .5 + strike * 1.15 + Math.sin(t * 5) * .03; legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 3 + i) * .12 - strike * .5; });
    } };
}
let darkMat = null; function SMALL_DARK() { return darkMat ??= share(std(0x2b1c14, { roughness: .4 })); }

export function createCrawler() {
  const g = new THREE.Group(), N = 11, segs = [], jaws = [];
  for (let i = 0; i < N; i++) {
    const s = new THREE.Group(), w = i ? (.5 - Math.abs(i - 4) * .025) / .5 : 1; put(s, i ? 'c_seg' : 'c_head', SMALL, [0, 0, 0], [w, w * .5 + .5, 1]);
    if (i) s.userData.legs = [-1, 1].map(k => { const l = new THREE.Group(); l.position.set(k * w * .4, .3, 0); pair(l, 'c_leg', k, SMALL, [0, 0, 0], 1).rotation.z = i === N - 1 ? k * .3 : 0; s.add(l); return [l, k]; });
    g.add(s); segs.push(s);
  }
  for (const k of [-1, 1]) { part(segs[0], S, AMBER, [k * .238, .52, .285], [.062, .062, .062]); const j = new THREE.Group(); j.position.set(k * .24, .24, .32); pair(j, 'c_jaw', k, SMALL); segs[0].add(j); jaws.push([j, k]); }
  g.scale.setScalar(1.2);
  return { group: g, height: 1.9, dispose: () => disposeCreature(g),
    pose(t, { tell = 0, strike = 0, dead = 0, speed = 0 }) {
      const rear = Math.max(tell, strike * .5);
      segs.forEach((s, i) => { const lift = Math.max(0, 1 - i / 4.5) * rear; s.position.set(Math.sin(t * (1.5 + speed * 1.6) - i * .75) * .2 * Math.min(1, i / 2) * (1 - rear), lift * lift * 1.75, -i * .47 + 1.4 + strike * (1 - i / N) * 1.3 - lift * .55); s.rotation.x = -lift * .95 + strike * .5 * (i < 3 ? 1 : 0); s.rotation.y = i ? Math.cos(t * (1.5 + speed * 1.6) - i * .75) * .2 * (1 - rear) : 0; s.rotation.z = dead * Math.PI; if (dead) s.position.y += .6 * dead;
        s.userData.legs?.forEach(([l, k]) => { const ph = t * (3 + speed * 4) - i * .9 + (k > 0 ? 0 : 1.6); l.rotation.y = Math.sin(ph) * (.12 + Math.min(1, speed) * .4); l.rotation.z = k * Math.max(0, Math.cos(ph)) * Math.min(1, speed) * .28; }); });
      for (const [j, k] of jaws) j.rotation.y = k * (.15 + tell * .6 - strike * .4);
    } };
}

/** 守層 Boss。身長約 9 公尺（不含尾）。+Z 是正前方。 */
export function createScorpion() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); put(body, 's_body', BOSS);
  for (const k of [-1, 1]) { part(body, S, GLOW, [k * .26, 3.13, 2.56], [.155, .155, .155]); for (let i = 0; i < 3; i++) part(body, S, GLOW, [k * (1.04 + i * .13), 2.6 - i * .06, 3.2 - i * .24], [.095, .095, .095]); }
  // 八足：腳掌釘在世界座標上，超過步幅才抬腳
  const legs = []; for (const k of [-1, 1]) for (let i = 0; i < 4; i++) legs.push({ k, i, m: [bone(g, 's_leg1', BOSS, 2.4), bone(g, 's_leg2', BOSS, 2.2), bone(g, 's_leg3', BOSS, 1.7)], hip: v3(k * 1.25, 1.95, 2 - i * .95), home: v3(k * (3.7 + (i === 1 || i === 2 ? .45 : 0)), 0, 3.3 - i * 2.05), foot: null, from: v3(), to: v3(), s: 1 });
  // 螯肢
  const claws = [-1, 1].map(k => {
    const h = new THREE.Group(); g.add(h); put(h, 's_palm', BOSS); const mk = (n, side) => { const f = new THREE.Group(); f.position.set(side * .42, 0, 1.55); pair(f, n, side, BOSS); h.add(f); return f; };
    return { k, seg: [bone(g, 's_arm1', BOSS, 1.7), bone(g, 's_arm2', BOSS, 1.6)], h, fix: mk('s_fix', k), mov: mk('s_mov', -k), pos: v3(k * 3.1, 1.7, 5), tgt: v3(), open: .3 };
  });
  // 尾：貝茲曲線取樣
  const tail = Array.from({ length: 7 }, (_, i) => { const s = new THREE.Group(), r = 1 - i * .055; put(s, 's_tail', BOSS, [0, 0, 0], [r, r, 1]); g.add(s); return s; });
  const venom = sculptMat({ bump: .02, rep: 1, emissive: 0x6f8410, emissiveIntensity: 1, transparent: true, opacity: .9 }), sting = new THREE.Group(); g.add(sting); put(sting, 's_sting', BOSS); part(sting, S, std(0x5c6a14, { emissive: 0x8fa81a, emissiveIntensity: .8 }), [0, 0, .12], [.34, .34, .38]); put(sting, 's_venom', venom).renderOrder = 1;
  const base = v3(0, 2.35, -3.9), c1 = v3(), c2 = v3(), tip = v3(0, 6.6, 1.2), idleTip = v3(), inv = new THREE.Matrix4(), w = v3(), bez = new THREE.CubicBezierCurve3(base, c1, c2, tip);
  const state = { sweep: 0, slam: 0, tailTo: null, strike: 0, coil: 0, clawSide: 1 };

  return {
    group: g, state, tipWorld: v3(), venom, dispose: () => disposeCreature(g),
    resetFeet() { for (const l of legs) l.foot = null; },
    /** groundY(x,z) 給腳掌貼地；p.dead 0→1 收腳翻倒 */
    pose(dt, t, groundY, { dead = 0, sink = 0, moving = 0 } = {}) {
      body.position.y = Math.sin(t * 1.6) * .07 - dead * 1.2 - state.slam * .15; body.rotation.z = Math.sin(t * .9) * .015; body.rotation.x = -state.coil * .07 + state.strike * .1;
      g.updateMatrixWorld(); inv.copy(g.matrixWorld).invert();
      for (const l of legs) {
        w.copy(l.home).applyMatrix4(g.matrixWorld); w.y = groundY(w.x, w.z); if (!l.foot) l.foot = w.clone();
        const other = legs.some(o => o !== l && o.s < 1 && (o.i + (o.k > 0 ? 1 : 0)) % 2 !== (l.i + (l.k > 0 ? 1 : 0)) % 2);
        if (l.s >= 1 && !other && l.foot.distanceTo(w) > .85) { l.s = 0; l.from.copy(l.foot); l.to.copy(w).addScaledVector(tmp2.subVectors(w, l.foot), .35); }
        if (l.s < 1) { l.s = Math.min(1, l.s + dt * (5.5 + moving)); l.foot.lerpVectors(l.from, l.to, l.s); l.foot.y = groundY(l.foot.x, l.foot.z) + Math.sin(l.s * Math.PI) * .75; }
        const f = l.foot.clone().applyMatrix4(inv), hip = l.hip.clone(); hip.y += body.position.y; if (dead) f.lerp(tmp2.set(l.k * 1.6, 1.3, l.hip.z), dead); if (sink) f.y = Math.max(f.y, 0);
        const kn = hip.clone().lerp(f, .42); kn.y += 1.75 - dead * .6; kn.x += l.k * .35; const an = kn.clone().lerp(f, .62); an.x += l.k * .3; an.y += .2;
        limb(l.m[0], hip, kn); limb(l.m[1], kn, an); limb(l.m[2], an, f);
      }
      for (const c of claws) {
        const on = state.clawSide === c.k ? 1 : 0, sw = state.sweep * on, sl = state.slam * on, coil = state.coil;
        c.tgt.set(c.k * (3.1 + Math.sin(t * 1.1 + c.k) * .15), 1.75 + Math.sin(t * 1.3 + c.k) * .15, 5.1);
        if (on && state.mode === 'sweep') c.tgt.set(c.k * (4.4 - sw * 6.8), 1.6 + coil * 1.2, 4.3 + Math.sin(sw * Math.PI) * 2.6);
        if (on && state.mode === 'slam') c.tgt.set(c.k * 1.5, 1.7 + coil * 1.7 - sl * 1.3, 5 + coil * .5 + sl * .6);
        if (dead) c.tgt.set(c.k * 2.6, .5, 4.4); c.pos.lerp(c.tgt, Math.min(1, dt * (sw || sl ? 24 : 7)));
        const sh = v3(c.k * 1.3, 2.05 + body.position.y, 3), el = sh.clone().lerp(c.pos, .5); el.x += c.k * 1.15; el.y += .45; limb(c.seg[0], sh, el); limb(c.seg[1], el, c.pos);
        c.h.position.copy(c.pos); c.h.rotation.set(state.mode === 'slam' && on ? -coil * .45 + sl * .4 : .05, -c.k * .32 - (state.mode === 'sweep' && on ? c.k * sw * .9 : 0), 0); const o = .16 + Math.max(0, Math.sin(t * 2 + c.k)) * .12 + (on ? coil * .4 : 0); c.fix.rotation.y = c.k * o * .4; c.mov.rotation.y = -c.k * o;
      }
      idleTip.set(Math.sin(t * .8) * .55, 6.5 + Math.sin(t * 1.4) * .22 + state.coil * (state.mode === 'sting' ? 1.5 : 0), 1.5 - (state.mode === 'sting' ? state.coil * 2.4 : 0));
      if (state.tailTo) { w.copy(state.tailTo).applyMatrix4(inv); w.y += 1.05; idleTip.lerp(w, state.strike); } if (dead) idleTip.lerp(w.set(3.5, .6, -7), dead);
      tip.lerp(idleTip, Math.min(1, dt * (state.strike > 0 ? 34 : 8)));
      const reach = Math.max(0, tip.z - 1); base.y = 2.35 + body.position.y; c1.set(tip.x * .1, 5.4 - dead * 4, -7.2 + reach * .2); c2.set(tip.x * .7, Math.max(tip.y + 2.4, 8.2 - state.strike * 1.6) - dead * 7, -2.4 + reach * .55);
      const p = bez.getPoints(8); tail.forEach((s, i) => { s.position.copy(p[i]).lerp(p[i + 1], .5); s.lookAt(tmp2.copy(p[i + 1]).applyMatrix4(g.matrixWorld)); s.scale.z = Math.max(.7, p[i].distanceTo(p[i + 1]) / 1.25); });
      sting.position.copy(tip); const down = Math.max(state.strike, state.mode === 'sting' ? state.coil * .3 : 0); tmp2.set(tip.x, tip.y - .45 - down * 2.4, tip.z + 1.3 - down * .5).applyMatrix4(g.matrixWorld); sting.lookAt(tmp2); venom.emissiveIntensity = 1 + state.coil * 2.6;
      this.tipWorld.copy(tip).applyMatrix4(g.matrixWorld);
    },
  };
}

/** 鎮民：長外套、牛仔帽、領巾。 */
export function createTownsfolk({ coat, hat, scarf, badge, short }) {
  const g = new THREE.Group(), cm = std(coat, { roughness: .9, metalness: 0 }), hm = std(hat, { roughness: .85, metalness: 0 }), skin = std(0xc98f68, { roughness: .7, metalness: 0 }), sm = std(scarf, { roughness: .9, metalness: 0 }), dk = std(0x2e221b, { roughness: .8 });
  const L = p => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), 18);
  for (const k of [-1, 1]) { part(g, C, dk, [k * .12, .42, 0], [.095, .84, .095], [Math.PI, 0, 0]); part(g, S, dk, [k * .12, .07, .06], [.09, .08, .17]); }
  const torso = new THREE.Group(); g.add(torso); part(torso, L([[.31, .42], [.27, .75], [.2, .98], [.23, 1.2], [.25, 1.36], [.16, 1.48], [.07, 1.52]]), cm, [0, 0, 0], [1, 1, .74]); part(torso, L([[.205, .95], [.215, .98], [.215, 1.04], [.205, 1.07]]), dk, [0, 0, 0], [1.05, 1, .8]);
  const arms = [-1, 1].map(k => { const a = new THREE.Group(); a.position.set(k * .26, 1.38, 0); part(a, S, cm, [0, 0, 0], [.1, .1, .1]); part(a, C, cm, [k * .03, -.17, 0], [.085, .36, .085], [Math.PI, 0, k * .1]); part(a, C, cm, [k * .05, -.44, .05], [.075, .32, .075], [Math.PI - .3, 0, 0]); part(a, S, skin, [k * .05, -.62, .1], [.06, .08, .06]); torso.add(a); return a; });
  part(torso, new THREE.TorusGeometry(.11, .055, 8, 16), sm, [0, 1.5, .01], [1.1, 1, 1.2], [1.4, 0, 0]); part(torso, K, sm, [0, 1.4, .17], [.12, .2, .04], [Math.PI, 0, 0]);
  const head = new THREE.Group(); head.position.y = 1.67; torso.add(head); part(head, S, skin, [0, 0, 0], [.118, .15, .13]); part(head, S, skin, [0, -.02, .13], [.022, .035, .03]); for (const k of [-1, 1]) part(head, S, dk, [k * .045, .015, .118], [.016, .016, .012]); part(head, S, dk, [0, .03, -.035], [.128, .145, .12]);
  part(head, L([[0, .27], [.07, .29], [.115, .27], [.13, .1], [.135, .09]]), hm, [0, 0, 0], [1, 1, 1.12]); { const b = new THREE.RingGeometry(.1, .3, 28, 3).rotateX(-Math.PI / 2), p = b.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, .095 + Math.abs(p.getX(i)) ** 2 * 1.1); b.computeVertexNormals(); part(head, b, std(hat, { side: THREE.DoubleSide, roughness: .85 }), [0, 0, 0], [1, 1, 1.15]); } part(head, L([[.134, .1], [.138, .11], [.136, .14], [.131, .15]]), sm, [0, 0, 0], [1.01, 1, 1.13]);
  if (badge) part(torso, new THREE.CylinderGeometry(1, 1, 1, 5), std(0xf0c040, { metalness: .9, roughness: .25 }), [.11, 1.29, .172], [.045, .015, .045], [1.45, 0, 0]);
  if (short) { g.scale.set(1.12, .82, 1.12); part(head, S, std(0x8a4a22, { roughness: 1 }), [0, -.14, .07], [.11, .15, .08]); }
  return { group: g, pose(t, talk) { torso.position.y = Math.sin(t * 1.5) * .008; head.rotation.y = Math.sin(t * .4) * .25 * (1 - talk); arms[1].rotation.x = -.1 - talk * (.75 + Math.sin(t * 4) * .15); arms[0].rotation.x = Math.sin(t * .9) * .04; } };
}
