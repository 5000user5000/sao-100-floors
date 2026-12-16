// M-2a：表面 shader 編好之前的替代材質。沒有貼圖、不掛 onBeforeCompile，全部共用同一組 program。
import * as THREE from "three";
import { allSurfaceMats } from "../materials.js?v=f10f";

export function createQuickTwins(scene) {
  const cache = new Map();   // 依 key＋頂點色＋面向＋金屬度快取
  let swapped = [];
  function quickTwin(m) {
    const p = m.userData.tdParams;
    // M-2b 之後所有表面材質 vertexColors 都是 true，「原本吃不吃頂點色」要讀 userData.tdUseVCol
    const vcol = m.userData.tdUseVCol ?? m.vertexColors;
    const sig = [p.key, vcol, m.side, m.metalness, m.color.getHex()].join("|");
    let q = cache.get(sig);
    if (!q) {
      q = new THREE.MeshStandardMaterial({
        color: new THREE.Color(p.meanLum, p.meanLum, p.meanLum).multiply(m.color),
        metalness: m.metalness,
        roughness: (p.roughMin + p.roughMax) / 2,
        vertexColors: vcol,
        side: m.side,
      });
      q.name = "f80Quick";
      cache.set(sig, q);
    }
    return q;
  }
  return {
    swapIn() {
      const surface = new Set(allSurfaceMats);
      scene.traverse((o) => {
        if (!o.isMesh || !o.material) return;
        const real = o.material;
        const list = [].concat(real);
        if (!list.some((m) => surface.has(m))) return;
        const next = list.map((m) => (surface.has(m) ? quickTwin(m) : m));
        o.material = Array.isArray(real) ? next : next[0];
        swapped.push([o, real]);
      });
    },
    // 替代材質還掛著時送編真材質：逐一暫時換回、呼叫 compile（同步建立 program）、立刻換回替代材質
    compileReal(compile) {
      const seen = new Set(), jobs = [];
      for (const [o, real] of swapped) {
        const key = [].concat(real).map((m) => m.uuid).join() + (o.isInstancedMesh ? "i" : "") + (o.instanceColor ? "c" : "");
        if (seen.has(key)) continue;
        seen.add(key);
        const twin = o.material;
        o.material = real;
        jobs.push(compile(o));
        o.material = twin;
      }
      return Promise.all(jobs);
    },
    swapOut() {
      for (const [o, real] of swapped) o.material = real;
      swapped = [];
      for (const q of cache.values()) q.dispose();
      cache.clear();
    },
  };
}
