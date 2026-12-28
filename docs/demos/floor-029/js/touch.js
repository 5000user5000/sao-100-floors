// 打擊手感、劍光、擋住主角會變透明：從版本二搬來的三個計畫共用模組（S32、S33、S21，原檔沒改），接線都在這一個檔
// 要拿掉哪一項，把下面的 true 改成 false，就回到版本一原本的做法，其他檔不用動
export const USE = { feel: true, trail: true, sight: true };
import * as THREE from 'three';
import { createFeel, hitStop, browserVibrate } from '../../../shared/feel/feel.js';
import { createSwordTrail } from '../../../shared/sword-trail/sword-trail.js';
import { createSeeThrough } from '../../../shared/camera/see-through.js';
const THIN = /lamp|bollard|stall|shelter|sign|bench|crates|sled|brazier/;
export class Touch {
  constructor(G) {
    this.G = G; this.sh = 0; this.punch = 0; this.ink = this.thr = false;
    if (USE.feel) this.feel = createFeel({ vibrate: browserVibrate(), reducedMotion: typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches });
    if (USE.trail) this.sword = createSwordTrail({ THREE, scene: G.scene, camera: G.camera, colors: { slash: { color: '#a9d4ff', inner: .32 }, crit: { color: '#ffb45a', inner: .32 }, s1: { color: '#8fd8ff', inner: .2 }, s2: { color: '#d8ecff', inner: .5 } }, level: G.q.low ? 'phone' : 'full' });
    // 要趕在合批（packStill）和第一次編譯之前接；合批的複本會跟著原本的材質走
    if (USE.sight) { this.sight = createSeeThrough(); const seen = new Set(), W = G.W; W.g.traverse(o => { if (o.isMesh && THIN.test(o.name || o.material.name || '') && o.material.isMeshStandardMaterial && !seen.has(o.material)) { seen.add(o.material); this.sight.patch(o.material); } }); this.thin = seen.size; }
  }
  on() { this.feel.setOptions({ motion: !!this.G.quakes }); return this.feel; }
  // 腳步、重砸的震動
  shake(a) { if (this.feel) this.on().shake.add(Math.min(.8, a * .85)); else this.sh = Math.min(1.2, this.sh + a * this.G.quakes); }
  hurt(frac) { this.feel ? this.on().emit('hurt') : this.shake(.3 + frac * 1.6); }
  // 主角的刀每一格叫一次；cut：這一格刀在揮
  blade(P, m, cut, a, b) {
    if (!this.sword) { if (cut) this.G.fx.trail(0, a, b, m.col || '#a9cfff', m.cd ? 1.5 : 1); return; }
    if (cut) { this.sword.sample(a, b, m.cd ? P.mv : 'slash', { hand: 0 }); this.ink = true; if (P.mv === 's2' && !this.thr) { this.thr = true; this.sword.thrust(a, b, 's2', true); } } else if (this.ink) { this.ink = this.thr = false; this.sword.end(0); }
  }
  // 主角打中
  landed(P, m, crit, at, dir) {
    const G = this.G;
    if (this.feel) { const o = { base: m.cd ? 6 : m.heavy ? 5 : 3, heavy: !!m.heavy, crit, last: P.mv === 'a3', skill: !!m.cd, burst: false }; G.stop(hitStop(o) / 60, .05); this.on().landed(o); }
    else { if (m.heavy) this.punch = Math.max(this.punch, m.cd ? 1 : .6); G.stop(m.cd ? .10 : m.heavy ? .075 : .045, .06); this.shake(m.cd ? .30 : .12); }
    const s = P.mv === 'a2' ? -1 : 1; this.sword?.mark(at, { x: Math.cos(P.yaw) * s, y: -.35, z: -Math.sin(P.yaw) * s }, !!m.heavy || crit, crit ? 'crit' : 'slash', dir);
  }
  // 鏡頭擺好之後，每一格一次
  frame(dt, dt0) {
    const G = this.G, C = G.camera;
    if (this.feel) { const v = this.feel.step(dt0, G.mode === 'title' || G.mode === 'menu'); if (v.x || v.y || v.roll) { C.position.x += v.x * 2.2; C.position.y += v.y * 2.2; C.position.z += v.z * 2.2; C.rotation.z += v.roll; } }
    else { this.sh = Math.max(0, this.sh - dt0 * 2.2); if (this.sh > 0 && G.mode !== 'title') { const s = this.sh * this.sh * .22, t = G.time * 38; C.position.x += Math.sin(t * 1.1) * s; C.position.y += Math.sin(t * 1.7 + 1) * s; C.rotation.z += Math.sin(t * 1.3 + 2) * s * .10; } }
    this.sword?.update(dt); this.sight?.update(G.p.p, dt0, G.mode === 'play');
  }
  // 重擊時視野收一下，回傳要加上的度數
  fov(dt) { if (this.feel) return -this.feel.punch.value * 1.4; this.punch = Math.max(0, this.punch - dt * 5); return -3.2 * this.punch * this.punch; }
}
