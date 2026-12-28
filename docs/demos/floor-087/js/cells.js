// 固定模型的繪製：分群剔除與深度前置。畫面不變，只是少做白工。
//   分群剔除：一塊模型長兩三百公尺，索引由 web/tools/pack.mjs 排成許多小群（node.extras.cells）；每次畫之前只留下在視野內的群。
//   深度前置：表面著色很貴（每像素十多次貼圖取樣）。先把固定模型的深度畫一遍，之後被擋住的像素就不必著色，內顯省兩到四成。
// MIT. ai_assisted: true, human_reviewed: false
import * as THREE from 'three';

const PAD = 1;                                                    // 旗面會擺動，包圍球多留一公尺
const planes = Array.from({ length: 6 }, () => new THREE.Vector4()), pv = new THREE.Matrix4(), frustum = new THREE.Frustum();

/** pre：只寫深度的材質（material.js），null 表示不做深度前置。手機晶片自己會先去掉被擋住的像素，再做一次反而慢 */
export function createCells(renderer, pre) {
  const gl = renderer.getContext(), multi = gl.getExtension('WEBGL_multi_draw'), raw = gl.drawElements.bind(gl);
  // three 沒有「一個網格畫好幾段」的公開介面，所以在 drawElements 外面包一層：onBeforeRender 決定要畫哪幾段，緊接著的那一次繪製改成多段
  let next = null;
  gl.drawElements = (mode, count, type, offset) => {
    const c = next;
    next = null;
    if (!c) raw(mode, count, type, offset);
    else if (!multi) for (let i = 0; i < c.n; i++) raw(mode, c.counts[i], type, c.starts[i]);
    else if (c.n) multi.multiDrawElementsWEBGL(mode, c.counts, 0, type, c.starts, 0, c.n);
  };
  /** 選出要畫的群；相鄰的併成一段 */
  const pick = (c, test) => {
    let n = 0, end = -1;
    for (let i = 0; i < c.size; i++) {
      if (!test(c.ball, i * 4, c.lit[i])) continue;
      if (c.first[i] === end) c.counts[n - 1] += c.len[i]; else { c.starts[n] = c.first[i] * c.bytes; c.counts[n++] = c.len[i]; }
      end = c.first[i] + c.len[i];
    }
    c.n = n;
    next = c;
  };
  const seen = (b, o) => {
    for (let k = 0; k < 6; k++) { const p = planes[k]; if (p.x * b[o] + p.y * b[o + 1] + p.z * b[o + 2] + p.w < -b[o + 3]) return false; }
    return true;
  };
  /** 太陽的陰影範圍：x、y 為光源平面的兩軸，a、b 為中心，r 為半寬 */
  const sun = { x: new THREE.Vector3(), y: new THREE.Vector3(), a: 0, b: 0, r: 0 };
  const sunny = (b, o, lit) => lit, near = (b, o, lit) => lit && Math.abs(b[o] * sun.x.x + b[o + 1] * sun.x.y + b[o + 2] * sun.x.z - sun.a) < sun.r + b[o + 3] && Math.abs(b[o] * sun.y.x + b[o + 1] * sun.y.y + b[o + 2] * sun.y.z - sun.b) < sun.r + b[o + 3];
  function before(_, __, camera) {
    const c = this.userData.set, now = renderer.info.render.frame;
    if (camera.isOrthographicCamera) { c.at = -1; pick(c, sunny); return; }      // 遠處陰影：從太陽看，只要受光面
    if (c.at === now) { next = c; return; }                       // 深度前置已經選過
    c.at = now;
    frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    frustum.planes.forEach((p, k) => planes[k].set(p.normal.x, p.normal.y, p.normal.z, p.constant));
    pick(c, seen);
  }
  function beforeShadow() { this.userData.set.at = -1; pick(this.userData.set, near); }
  /** three 以為整塊都畫了，統計改成實際送出的數量 */
  function after() {
    const c = this.userData.set;
    let n = 0;
    for (let i = 0; i < c.n; i++) n += c.counts[i];
    renderer.info.render.triangles -= (c.all - n) / 3;
    next = null;
  }

  function split(o, list) {
    const g = o.geometry, p = g.attributes.position, ix = g.index.array, e = o.matrixWorld.elements, size = list.length;
    const c = { at: -1, size, n: 0, all: g.index.count, bytes: ix.BYTES_PER_ELEMENT, ball: new Float32Array(size * 4), first: new Uint32Array(size), len: Int32Array.from(list, Math.abs), lit: Uint8Array.from(list, (x) => (x > 0 ? 1 : 0)), starts: new Int32Array(size), counts: new Int32Array(size) };
    for (let i = 0, at = 0; i < size; at += c.len[i++]) {
      const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
      c.first[i] = at;
      for (let q = at; q < at + c.len[i]; q++) {
        const x = p.getX(ix[q]), y = p.getY(ix[q]), z = p.getZ(ix[q]);
        for (let k = 0; k < 3; k++) { const v = x * e[k] + y * e[4 + k] + z * e[8 + k] + e[12 + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
      }
      for (let k = 0; k < 3; k++) c.ball[i * 4 + k] = (lo[k] + hi[k]) / 2;
      c.ball[i * 4 + 3] = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 + PAD;
    }
    o.userData.set = c;
    o.onBeforeRender = before;
    o.onAfterRender = after;
    if (o.castShadow) { o.onBeforeShadow = beforeShadow; o.onAfterShadow = after; }
  }
  /** 頂點上傳到顯示卡之後，主記憶體那一份就用不到了 */
  function drop() { this.array = null; }
  function free({ index, attributes }) { for (const a of [index, ...Object.values(attributes)]) (a.isInterleavedBufferAttribute ? a.data : a).onUpload(drop); }
  /** 只寫深度的替身，掛在本尊底下，顯示與否跟著走 */
  function twin(o) {
    const m = new THREE.Mesh(o.geometry, pre);
    m.name = 'pre';
    m.renderOrder = -10;
    m.frustumCulled = o.frustumCulled;
    m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false;
    m.matrixWorld.copy(o.matrixWorld);
    if (o.userData.set) { m.userData.set = o.userData.set; m.onBeforeRender = before; m.onAfterRender = after; }
    o.add(m);
  }
  return {
    sun,
    /** o 固定不動，矩陣已經算好；之後不能再讀它的頂點。沒有分群資料的整塊畫。實例化的房屋不必加：量過，多畫一遍深度沒有比較快 */
    add(o) {
      if (o.userData.cells) split(o, o.userData.cells);
      free(o.geometry);
      if (pre) twin(o);
    }
  };
}
