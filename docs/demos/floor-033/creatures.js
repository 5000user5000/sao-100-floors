// 巨蜂、巨蜈與守層毒蠍。程序建模；所有動作由姿勢函式每幀計算，不使用外部模型。
import * as THREE from 'three';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .55, metalness: .12, ...o });
const S = new THREE.SphereGeometry(1, 20, 14), C = new THREE.CylinderGeometry(.72, 1, 1, 9), K = new THREE.ConeGeometry(1, 1, 12), Z = new THREE.Vector3(0, 1, 0);
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), tmp = v3(), tmp2 = v3();
function part(parent, geo, mat, p, s, r = [0, 0, 0]) { const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.scale.set(...s); m.rotation.set(...r); m.castShadow = true; parent.add(m); return m; }
/** 把單位圓柱擺在 a 到 b 之間。 */
function span(m, a, b, r) { tmp.subVectors(b, a); const l = tmp.length() || .001; m.position.addVectors(a, b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(Z, tmp.divideScalar(l)); m.scale.set(r, l, r); }
function disposeTree(g) { g.traverse(o => { if (o.isMesh && ![S, C, K].includes(o.geometry)) o.geometry.dispose(); }); }

export function createWasp() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const rust = std(0xb5531f, { metalness: .35 }), dark = std(0x2b1c14), gold = std(0xe0a23a), eye = std(0x5a1208, { roughness: .15, emissive: 0x7a1408, emissiveIntensity: .5 });
  part(body, S, rust, [0, 0, .1], [.34, .34, .42]); part(body, S, dark, [0, .02, .66], [.27, .25, .22]);
  for (const k of [-1, 1]) { part(body, S, eye, [k * .19, .06, .72], [.12, .17, .13]); part(body, C, dark, [k * .1, .3, .9], [.02, .5, .02], [.9, 0, -k * .3]); part(body, K, gold, [k * .08, -.18, .86], [.05, .22, .05], [2.4, 0, -k * .4]); }
  const abd = new THREE.Group(); abd.position.z = -.3; body.add(abd); part(abd, S, dark, [0, 0, -.05], [.09, .09, .2]);
  for (let i = 0; i < 6; i++) part(abd, S, i % 2 ? dark : gold, [0, -i * .05, -.32 - i * .21], [.31 - Math.abs(i - 1.6) * .045, .31 - Math.abs(i - 1.6) * .045, .17]);
  part(abd, K, dark, [0, -.36, -1.66], [.06, .5, .06], [-1.85, 0, 0]);
  const wm = new THREE.MeshPhysicalMaterial({ color: 0xffd9a0, transparent: true, opacity: .42, roughness: .15, side: THREE.DoubleSide, depthWrite: false, iridescence: .6 });
  const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(.5, .32, 1.5, .4, 1.75, .1); sh.bezierCurveTo(1.6, -.24, .6, -.26, 0, 0); const wg = new THREE.ShapeGeometry(sh, 10).rotateX(-Math.PI / 2);
  const wings = []; for (const k of [-1, 1]) for (const [z, s] of [[.24, 1], [-.05, .72]]) { const w = new THREE.Group(); w.position.set(k * .18, .28, z); const m = new THREE.Mesh(wg, wm); m.scale.set(k * s, 1, s); m.rotation.y = k * .22; w.add(m); body.add(w); wings.push([w, k]); }
  const legs = []; for (const k of [-1, 1]) for (let i = 0; i < 3; i++) { const l = new THREE.Group(); l.position.set(k * .24, -.22, .3 - i * .24); part(l, C, dark, [k * .16, -.12, 0], [.035, .42, .035], [0, 0, k * .9]); part(l, C, dark, [k * .32, -.45, -.06], [.022, .5, .022], [.3, 0, -k * .1]); body.add(l); legs.push(l); }
  g.scale.setScalar(1.25);
  return { group: g, height: 2.6, mats: [rust, gold, dark], dispose: () => disposeTree(g),
    pose(t, { tell = 0, strike = 0, dead = 0 }) {
      for (const [w, k] of wings) w.rotation.z = k * (.15 + Math.sin(t * 95) * .75) * (1 - dead);
      body.position.y = (1.75 + Math.sin(t * 2.3) * .16 + tell * .9 - strike * 1.05) * (1 - dead) + .35 * dead; body.rotation.x = .12 - tell * .5 + strike * .35; body.rotation.z = dead * 2.6 + Math.sin(t * 1.7) * .08; abd.rotation.x = tell * .5 + strike * 1.15; legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 3 + i) * .12 - strike * .5; });
    } };
}

export function createCrawler() {
  const g = new THREE.Group(), shell = std(0x9a4a22, { metalness: .3, roughness: .42 }), under = std(0xd9a55e), dark = std(0x2f1d14), N = 11, segs = [];
  for (let i = 0; i < N; i++) {
    const s = new THREE.Group(), w = i === 0 ? .42 : .5 - Math.abs(i - 4) * .025; part(s, S, shell, [0, .36, 0], [w, .25, .4]); part(s, S, under, [0, .27, 0], [w * .84, .2, .36]);
    if (i) { for (const k of [-1, 1]) part(s, K, dark, [k * w * .55, .62, -.08], [.055, .34, .055], [-.5, 0, -k * .5]); s.userData.legs = [-1, 1].map(k => { const l = new THREE.Group(); l.position.set(k * w * .8, .3, 0); part(l, C, under, [k * .24, .04, 0], [.04, .5, .04], [0, 0, k * 1.9]); part(l, C, dark, [k * .52, -.13, 0], [.026, .46, .026], [0, 0, k * .45]); s.add(l); return [l, k]; }); }
    g.add(s); segs.push(s);
  }
  const head = segs[0], eye = std(0xffb03a, { emissive: 0xff7a10, emissiveIntensity: .8 }), jaws = [];
  for (const k of [-1, 1]) { part(head, S, eye, [k * .2, .5, .28], [.06, .06, .06]); part(head, C, dark, [k * .22, .52, .72], [.02, .95, .02], [1.1, 0, -k * .5]); const j = new THREE.Group(); j.position.set(k * .22, .26, .3); part(j, K, dark, [k * .02, 0, .22], [.07, .5, .07], [1.57, 0, k * .5]); head.add(j); jaws.push([j, k]); }
  g.scale.setScalar(1.2);
  return { group: g, height: 1.9, mats: [shell, under], dispose: () => disposeTree(g),
    pose(t, { tell = 0, strike = 0, dead = 0, speed = 0 }) {
      const rear = Math.max(tell, strike * .5);
      segs.forEach((s, i) => { const lift = Math.max(0, 1 - i / 4.5) * rear; s.position.set(Math.sin(t * (1.5 + speed * 1.6) - i * .75) * .2 * Math.min(1, i / 2) * (1 - rear), lift * lift * 1.75, -i * .47 + 1.4 + strike * (1 - i / N) * 1.3 - lift * .55); s.rotation.x = -lift * .95 + strike * .5 * (i < 3 ? 1 : 0); s.rotation.z = dead * Math.PI; if (dead) s.position.y += .6 * dead;
        s.userData.legs?.forEach(([l, k]) => { l.rotation.y = Math.sin(t * (3 + speed * 4) - i * .9 + (k > 0 ? 0 : 1.6)) * (.12 + Math.min(1, speed) * .4); }); });
      for (const [j, k] of jaws) j.rotation.y = k * (.15 + tell * .6 - strike * .4);
    } };
}

function carapaceBump() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#888'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 520; i++) { const v = 60 + Math.random() * 150 | 0; x.fillStyle = `rgba(${v},${v},${v},.6)`; x.beginPath(); x.arc(Math.random() * 128, Math.random() * 128, .6 + Math.random() * 2.6, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); return t;
}

/** 守層 Boss。身長約 9 公尺（不含尾）。+Z 是正前方。 */
export function createScorpion() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); const bump = carapaceBump();
  const shell = std(0x8f3d1c, { metalness: .42, roughness: .42, bumpMap: bump, bumpScale: 3 }), plate = std(0xb8683a, { metalness: .55, roughness: .5, bumpMap: bump, bumpScale: 4 }), joint = std(0xd9a765, { roughness: .8 }), dark = std(0x24140e, { roughness: .3 });
  const venom = std(0xd6e04a, { emissive: 0xb8d020, emissiveIntensity: 1.1, roughness: .2, transparent: true, opacity: .92 }), eye = std(0x160806, { roughness: .08, emissive: 0xff5a1a, emissiveIntensity: .7 });
  // 頭胸部與七節背板
  part(body, S, shell, [0, 2.15, 2.1], [1.75, .85, 1.75]); part(body, S, plate, [0, 2.55, 2], [1.35, .62, 1.45]); part(body, S, joint, [0, 1.75, 1.6], [1.5, .6, 1.8]);
  for (const k of [-1, 1]) { part(body, S, eye, [k * .26, 3.1, 2.5], [.19, .19, .19]); for (let i = 0; i < 3; i++) part(body, S, eye, [k * (1 + i * .13), 2.55 - i * .06, 3.15 - i * .24], [.1, .1, .1]); part(body, K, dark, [k * .38, 1.75, 3.75], [.24, .95, .24], [1.95, 0, -k * .2]); }
  for (let i = 0; i < 7; i++) { const w = 1.72 - Math.abs(i - 2) * .14; part(body, S, i % 2 ? shell : plate, [0, 2.3 - i * .02, .75 - i * .72], [w, .82 - i * .035, .62], [-.14, 0, 0]); for (const k of [-1, 0, 1]) part(body, K, dark, [k * w * .55, 3.05 - Math.abs(k) * .16 - i * .045, .5 - i * .72], [.13, .5, .13], [-.75, 0, -k * .35]); }
  part(body, S, joint, [0, 1.8, -1.3], [1.35, .55, 2.9]);
  // 八足：腳掌釘在世界座標上，超過步幅才抬腳
  const legs = [];
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) { const m = [shell, plate, dark].map(mt => { const q = new THREE.Mesh(C, mt); q.castShadow = true; g.add(q); return q; }), kn = part(g, S, joint, [0, 0, 0], [.27, .27, .27]);
    legs.push({ k, i, m, kn, hip: v3(k * 1.25, 1.95, 2 - i * .95), home: v3(k * (3.7 + (i === 1 || i === 2 ? .45 : 0)), 0, 3.3 - i * 2.05), foot: null, from: v3(), to: v3(), s: 1 }); }
  // 螯肢
  const claws = [-1, 1].map(k => {
    const seg = [0, 1].map(j => { const q = new THREE.Mesh(C, j ? plate : shell); q.castShadow = true; g.add(q); return q; }), el = part(g, S, joint, [0, 0, 0], [.42, .42, .42]), h = new THREE.Group(); g.add(h);
    part(h, S, shell, [0, 0, .75], [.86, .62, 1.15]); part(h, S, plate, [0, .3, .7], [.6, .42, .9]);
    const mk = (mat, side) => { const f = new THREE.Group(); f.position.set(side * .42, 0, 1.45); for (let i = 0; i < 5; i++) part(f, S, i === 4 ? dark : mat, [side * (.24 - (i - 1.6) ** 2 * .085), 0, .2 + i * .42], [.33 - i * .05, .28 - i * .04, .36]); for (let i = 0; i < 4; i++) part(f, K, dark, [-side * .1, 0, .3 + i * .36], [.08, .24, .08], [0, 0, side * 1.57]); h.add(f); return f; };
    return { k, seg, el, h, fix: mk(shell, k), mov: mk(plate, -k), pos: v3(k * 3.1, 1.7, 5), tgt: v3(), open: .3 };
  });
  // 尾：貝茲曲線取樣
  const tail = Array.from({ length: 7 }, (_, i) => { const s = new THREE.Group(), r = .74 - i * .055; part(s, S, i % 2 ? plate : shell, [0, 0, 0], [r, r * .92, .82]); part(s, S, joint, [0, 0, .62], [r * .66, r * .66, .3]); for (const k of [-1, 1]) part(s, K, dark, [k * r * .5, r * .8, 0], [.1, .42, .1], [-.3, 0, -k * .4]); g.add(s); return s; });
  const sting = new THREE.Group(); g.add(sting); part(sting, S, shell, [0, 0, 0], [.72, .7, .9]); part(sting, S, venom, [0, .05, .15], [.6, .74, .7]); { const pts = Array.from({ length: 8 }, (_, i) => v3(0, -((i / 7) ** 2) * .9, .55 + i * .24)), t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, .2, 8), p = t.attributes.position; for (let i = 0; i < p.count; i++) { const ring = Math.floor(i / 9), c = new THREE.CatmullRomCurve3(pts).getPointAt(ring / 14), f = 1 - ring / 14 * .93; p.setXYZ(i, c.x + (p.getX(i) - c.x) * f, c.y + (p.getY(i) - c.y) * f, c.z + (p.getZ(i) - c.z) * f); } t.computeVertexNormals(); const m = new THREE.Mesh(t, dark); m.castShadow = true; sting.add(m); }
  const base = v3(0, 2.35, -3.9), c1 = v3(), c2 = v3(), tip = v3(0, 6.6, 1.2), idleTip = v3(), inv = new THREE.Matrix4(), w = v3(), bez = new THREE.CubicBezierCurve3(base, c1, c2, tip);
  const state = { sweep: 0, slam: 0, tailTo: null, strike: 0, coil: 0, clawSide: 1 };

  return {
    group: g, state, tipWorld: v3(), mats: [shell, plate], venom, dispose: () => { bump.dispose(); disposeTree(g); },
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
        span(l.m[0], hip, kn, .29); span(l.m[1], kn, an, .21); span(l.m[2], an, f, .11); l.kn.position.copy(kn);
      }
      for (const c of claws) {
        const on = state.clawSide === c.k ? 1 : 0, sw = state.sweep * on, sl = state.slam * on, coil = state.coil;
        c.tgt.set(c.k * (3.1 + Math.sin(t * 1.1 + c.k) * .15), 1.75 + Math.sin(t * 1.3 + c.k) * .15, 5.1);
        if (on && state.mode === 'sweep') c.tgt.set(c.k * (4.4 - sw * 6.8), 1.6 + coil * 1.2, 4.3 + Math.sin(sw * Math.PI) * 2.6);
        if (on && state.mode === 'slam') c.tgt.set(c.k * 1.5, 1.7 + coil * 1.7 - sl * 1.3, 5 + coil * .5 + sl * .6);
        if (dead) c.tgt.set(c.k * 2.6, .5, 4.4); c.pos.lerp(c.tgt, Math.min(1, dt * (sw || sl ? 24 : 7)));
        const sh = v3(c.k * 1.3, 2.05 + body.position.y, 3), el = sh.clone().lerp(c.pos, .5); el.x += c.k * 1.15; el.y += .45; span(c.seg[0], sh, el, .37); span(c.seg[1], el, c.pos, .43); c.el.position.copy(el);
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
