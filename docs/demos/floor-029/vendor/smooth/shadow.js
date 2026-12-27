// 日光陰影分兩層（MIT）
// 做法學自 SAO 100 Floors 第 74 層 world/src/main.mjs（MIT）：不動的東西只在需要時重算陰影。
// 第 74 層的人物只有腳下的圓影；這裡保留人物的完整影子：不動的那一層存起來，每一格先貼回去，再把會動的畫上去。
import * as THREE from 'three';
export const STILL = 20, LIVE = 21; // 圖層編號：只給陰影用，主鏡頭看不到。LIVE 給鏡頭外但影子還看得到的人

export class LayeredShadow {
  // sun：有陰影的平行光。step：走幾公尺重算。drift：影子尖端差幾公尺以內不重算（太陽移動）
  constructor(renderer, sun, { step = 4, drift = .05, tall = 8, every = .12 } = {}) {
    this.r = renderer; this.sun = sun; this.o = { step, drift, tall, every }; this.dirty = true; this.on = true; this.stats = { still: 0, live: 0 }; this.time = 0; this.last = -9; this.at = new THREE.Vector3(Infinity, 0, 0); this.from = new THREE.Vector3(); this.dir = new THREE.Vector3(); this.d = new THREE.Vector3(); this.cache = null; this.still = []; this.key = null;
    sun.shadow.autoUpdate = false; const S = renderer.shadowMap, base = this.base = S.render;
    S.render = (lights, scene, camera) => { if (S.autoUpdate === false && !S.needsUpdate) return; /* 倒影那一趟關掉影子重算，照原本的規矩略過 */ if (!this.on || !lights.includes(sun)) return base.call(S, lights, scene, camera); this.draw(lights, scene, camera, base); };
  }
  // 場景建好後呼叫：root 底下 userData.stillCaster 的東西歸到不動的那一層，其他都當成會動
  collect(...roots) { for (const root of roots) root.traverse(o => { if (o.userData.stillCaster && !this.still.includes(o)) { o.layers.enable(STILL); this.still.push(o); } }); this.dirty = true; }
  // 每一格畫之前呼叫。target、from 是這一格想要的日光目標與位置；key 換了（換場景）就立刻重算
  aim(target, from, dt, key = null, force = false) {
    const o = this.o; this.time += dt; this.d.copy(from).sub(target).normalize(); const sin = Math.max(.12, Math.abs(this.d.y)), turn = this.d.distanceTo(this.dir), tip = turn * o.tall / (sin * sin);
    if (this.dirty || force || key !== this.key || this.at.distanceTo(target) > o.step || tip > o.drift && this.time - this.last > o.every) { this.dirty = true; this.key = key; this.last = this.time; this.at.copy(target); this.from.copy(from); this.dir.copy(this.d); }
    this.sun.target.position.copy(this.at); this.sun.position.copy(this.from); // 沒重算的時候光也停在原地，影子才對得上
  }
  blit(a, b) { const r = this.r, gl = r.getContext(), p = r.properties, st = r.state, A = p.get(a).__webglFramebuffer, B = p.get(b).__webglFramebuffer; if (!A || !B) return false; st.bindFramebuffer(gl.READ_FRAMEBUFFER, A); st.bindFramebuffer(gl.DRAW_FRAMEBUFFER, B); st.setScissorTest(false); gl.blitFramebuffer(0, 0, a.width, a.height, 0, 0, b.width, b.height, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); st.bindFramebuffer(gl.READ_FRAMEBUFFER, null); return true; }
  draw(lights, scene, camera, base) {
    const S = this.r.shadowMap, sh = this.sun.shadow, mask = camera.layers.mask, r = this.r; let fresh = false;
    const pass = () => { S.needsUpdate = true; sh.needsUpdate = true; base.call(S, lights, scene, camera); };
    try {
      if (!sh.map || !this.cache || this.cache.width !== sh.map.width) this.dirty = true;
      if (this.dirty) {
        camera.layers.mask = 1 << STILL; pass(); camera.layers.mask = mask; this.dirty = false; fresh = true; this.stats.still++;
        if (!this.cache || this.cache.width !== sh.map.width) { this.cache?.dispose(); this.cache = new THREE.WebGLRenderTarget(sh.map.width, sh.map.height, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); r.initRenderTarget(this.cache); }
        this.blit(sh.map, this.cache);
      }
      if (!fresh) this.blit(this.cache, sh.map);
      const clear = r.clear, held = []; camera.layers.mask = mask | 1 << LIVE; r.clear = () => { }; for (const o of this.still) if (o.castShadow) { o.castShadow = false; held.push(o); }
      try { pass(); this.stats.live++; } finally { r.clear = clear; for (const o of held) o.castShadow = true; }
    } finally { camera.layers.mask = mask; S.needsUpdate = false; sh.needsUpdate = false; }
  }
  resize() { this.cache?.dispose(); this.cache = null; this.dirty = true; }
}
