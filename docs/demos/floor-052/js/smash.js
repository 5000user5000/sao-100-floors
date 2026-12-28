// 打得破的東西：麥桶、木箱、陶罐。劍、翻滾和衝撞的怪物都會打破，碎掉後就不再擋路，走遠一陣子會補回來
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Swarm } from '../../floor-029/vendor/smooth/still.js';
import { rng, TAU } from './util.js';
import { pathD, gorge, FIELD, BRIDGE, LOOK, HOIST, GAL, SILO, OLD, TOWER } from './world.js';
const tint = (g, c) => { const n = g.attributes.position.count, k = new THREE.Color(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g; };
const box = (w, h, d, x, y, z, c, rz = 0) => tint(new THREE.BoxGeometry(w, h, d).rotateZ(rz).translate(x, y, z), c);
function shapes() {
  const staves = tint(new THREE.LatheGeometry([[.001, 0], [.33, 0], [.39, .22], [.42, .5], [.39, .78], [.33, 1], [.30, 1], [.30, .93], [.001, .93]].map(p => new THREE.Vector2(...p)), 12), '#8d755d'), hoops = mergeGeometries([.12, .36, .66, .88].map(y => tint(new THREE.CylinderGeometry(y > .2 && y < .8 ? .425 : .385, y > .2 && y < .8 ? .425 : .385, .06, 12, 1, true).translate(0, y, 0), '#83868e')));
  const L = [box(.90, .90, .90, 0, .48, 0, '#b09a7c')]; for (const a of [-.45, .45]) { for (const b of [-.45, .45]) L.push(box(.11, .98, .11, a, .49, b, '#7d664d')); for (const y of [.05, .93]) L.push(box(1, .10, .08, 0, y, a * 1.03, '#8d755d'), box(.08, .10, 1, a * 1.03, y, 0, '#8d755d')); L.push(box(1.12, .09, .05, 0, .49, a * 1.05, '#8d755d', .78)); }
  const jar = tint(new THREE.LatheGeometry([[.001, 0], [.17, 0], [.27, .16], [.31, .36], [.25, .56], [.15, .66], [.15, .72], [.20, .76], [.17, .77], [.12, .72], [.12, .6], [.001, .55]].map(p => new THREE.Vector2(...p)), 14), '#8c5b44'), band = tint(new THREE.CylinderGeometry(.302, .315, .07, 14, 1, true).translate(0, .42, 0), '#b7a888');
  return { wood: [staves, mergeGeometries(L)], hoops, jar: mergeGeometries([jar, band]) };
}
// 只取貼圖的明暗紋路，顏色交給頂點色。原木貼圖偏深紅，直接乘會發黑
function grain(t, lo = .55) {
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(t.image, 0, 0, n, n); const d = x.getImageData(0, 0, n, n), p = d.data, L = new Float32Array(n * n); let m = 0;
  for (let i = 0; i < L.length; i++) m += L[i] = (p[i * 4] * .3 + p[i * 4 + 1] * .59 + p[i * 4 + 2] * .11) / 255; m /= L.length; for (let i = 0; i < L.length; i++) { const v = Math.round(255 * Math.min(1, Math.max(lo, .84 * (.35 + .65 * L[i] / m)))); p[i * 4] = p[i * 4 + 1] = p[i * 4 + 2] = v; } x.putImageData(d, 0, 0);
  const q = new THREE.CanvasTexture(c); q.colorSpace = THREE.SRGBColorSpace; q.wrapS = q.wrapT = THREE.RepeatWrapping; q.anisotropy = 4; return q;
}
const KIND = { barrel: { k: [0, 2], r: .42, h: 1.0, dust: 10 }, crate: { k: [1], r: .52, h: .98, dust: 8 }, jar: { k: [3], r: .31, h: .75, dust: 5 } };
// 每個地點放幾個：[x, z, 半徑, 數量]
const SPOTS = [[FIELD.x + 6, FIELD.z - 8, 24, 8], [BRIDGE.x, 55, 9, 4], [BRIDGE.x, -34, 9, 3], [LOOK.x, LOOK.z - 7, 10, 3], [HOIST.x, HOIST.z, 9, 4], [GAL.x, GAL.z + 6, 12, 5], [SILO.x, SILO.z, 17, 8], [OLD.x, OLD.z, 17, 6], [TOWER.x, TOWER.z + 38, 13, 5]];
const HALL = { under: [[-8.3, 17], [8.3, 14.2], [-8.3, 4], [8.2, -3.6], [-8.3, -14.5], [8.3, -17.4], [7.4, -18.2]], gallery: [[-6.1, 41.5], [6.2, 30.5], [-6.2, 27], [6.2, 25.6], [-6.2, 1], [6.2, -6], [-6.1, -28], [6.1, -30]] };
export class Smash {
  constructor(G, tex) {
    this.G = G; this.L = []; this.n = 0; const S = shapes(), w = new THREE.MeshStandardMaterial({ map: grain(tex.wood_d), normalMap: tex.wood_n, vertexColors: true, roughness: .86, color: new THREE.Color(1.5, 1.5, 1.5) }), i = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .75 }), c = new THREE.MeshStandardMaterial({ map: grain(tex.hewn, .6), bumpMap: tex.hewn, bumpScale: .8, vertexColors: true, roughness: .84, color: new THREE.Color(1.35, 1.35, 1.35) });
    this.swarm = new Swarm(G.scene, [{ geometry: S.wood[0], material: w }, { geometry: S.wood[1], material: w }, { geometry: S.hoops, material: i }, { geometry: S.jar, material: c }], 48);
    const r = rng(5299), T = Object.keys(KIND), W = G.W, E = G.envs.field, at = (x, z) => { const q = { x, z }; E.col.resolve(q, .75, E.floorY(x, z)); return Math.hypot(q.x - x, q.z - z) < .01; };
    for (const [x0, z0, R, n] of SPOTS) for (let t = 0, k = 0; t < 160 && k < n; t++) {
      const a = r() * TAU, d = Math.sqrt(r()) * R, x = x0 + Math.sin(a) * d, z = z0 + Math.cos(a) * d; if (pathD(x, z) < 2.6 || W.ryeAt(x, z) > .12 || gorge(x, z) < 5 || W.slope(x, z) > .3 || W.onDeck(x, z) || !at(x, z)) continue;
      if (G.sacks.L.some(s => s.place === 'field' && Math.hypot(s.x - x, s.z - z) < 2.4) || [W.look, W.hoist, W.galDoor, W.towerGate, W.bridge.at, ...G.chestM.map(c => c.position), ...G.pageM.map(c => c.position)].some(p => p && Math.hypot(p.x - x, p.z - z) < 3)) continue; this.put('field', T[(r() * 3) | 0], x, z, r() * TAU); k++;
    }
    for (const pl in HALL) for (const [x, z] of HALL[pl]) { const H = G.envs[pl], q = { x, z }; H.col.resolve(q, .5, H.floorY(x, z)); if (Math.hypot(q.x - x, q.z - z) > .01 || G.sacks.L.some(s => s.place === pl && Math.hypot(s.x - x, s.z - z) < 1.8)) continue; this.put(pl, T[(r() * 3) | 0], x, z, r() * TAU); }
  }
  put(place, kind, x, z, a) { const K = KIND[kind], G = this.G, E = G.envs[place], y = E.floorY(x, z), o = this.swarm.add(new THREE.Group(), K.k), s = .92 + ((x * 7.3 + z * 3.1) % 1 + 1) % 1 * .16; o.position.set(x, y - .02, z); o.rotation.y = a; o.scale.setScalar(s); (place === 'field' ? G.W.g : G.halls[place].g).add(o); const col = E.col.circle(x, z, K.r * s, K.h * s, y); col.thin = true; this.L.push({ place, kind, x, y, z, o, col, r: K.r, on: true, t: 0, paid: false }); }
  // 揮劍：跟怪物同一片劍刃軌跡
  swing(P, m) { for (const s of this.here()) if (P.cuts({ x: s.x, z: s.z, r: s.r, y0: s.y, y1: s.y + KIND[s.kind].h + .25 })) this.break(s, P.yaw, true); }
  // 翻滾、衝撞經過
  ram(p, r, yaw, mine = false) { for (const s of this.here()) if (Math.hypot(s.x - p.x, s.z - p.z) < r + s.r + .12 && Math.abs(s.y - p.y) < 1.4) this.break(s, yaw, mine); }
  *here() { for (const s of this.L) if (s.on && s.place === this.G.place) yield s; }
  break(s, yaw, mine) {
    const G = this.G, c = { x: s.x, y: s.y + .35, z: s.z }; s.on = s.col.on = s.o.visible = false; s.t = 0; this.n++; G.snd.play(s.kind === 'jar' ? 'jar' : 'timber', s); G.fx.chunk({ x: s.x + Math.sin(yaw) * .2, y: s.y + .3, z: s.z + Math.cos(yaw) * .2, fy: s.y }, s.kind === 'jar' ? 7 : 10, 3.2, s.kind === 'jar' ? .13 : .22, 3.4); G.fx.dust(c, KIND[s.kind].dust, 1.8, .55); if (s.kind !== 'jar') G.fx.flour(c, 6, .4);
    if (mine) { G.stop(.045, .1); G.shake(.12); if (!s.paid) { s.paid = true; const P = G.p, h = (s.x * 13.7 + s.z * 5.3 | 0) % 6; if (h === 0 && P.pot < 9) { P.pot++; G.ui.toast('罐底有一瓶回復藥水', 2); } else P.gain(0, 30 + (Math.abs(h) * 8)); } }
  }
  update(dt) { const G = this.G; for (const s of this.L) if (!s.on) { s.t += dt; const far = s.place !== G.place || Math.hypot(s.x - G.p.p.x, s.z - G.p.p.z) > 60; if (s.t > 180 && far) s.on = s.col.on = s.o.visible = true; } }
}
