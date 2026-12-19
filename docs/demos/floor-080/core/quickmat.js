// M-2a：真材質編好之前的替代材質。沒有貼圖、不掛 onBeforeCompile，全部共用少數幾組 program。
// 換的是所有 MeshStandardMaterial／Physical；ShaderMaterial、Basic、Sprite、Points、Line 不換。
import * as THREE from "three";

export function createQuickTwins(scene, { surfaceOnly = false } = {}) {
  const cache = new Map(); // 依原材質 uuid
  let swapped = [];        // [物件, 原材質]
  function quickTwin(m) {
    let q = cache.get(m.uuid);
    if (q) return q;
    const p = m.userData.tdParams; // 只有表面材質有
    const color = m.color.clone();
    if (p) color.multiply(new THREE.Color(p.meanLum, p.meanLum, p.meanLum));
    else if (m.map) color.multiplyScalar(0.6);
    q = new THREE.MeshStandardMaterial({
      color,
      metalness: m.metalness,
      roughness: p ? (p.roughMin + p.roughMax) / 2 : m.roughness,
      // M-2b 之後所有表面材質 vertexColors 都是 true，「原本吃不吃頂點色」要讀 userData.tdUseVCol
      vertexColors: m.userData.tdUseVCol ?? m.vertexColors,
      side: m.side,
      transparent: m.transparent,
      opacity: m.opacity,
      alphaTest: m.alphaTest,
      depthWrite: m.depthWrite,
      flatShading: m.flatShading,
      emissive: m.emissive.clone(),
      emissiveIntensity: m.emissiveIntensity,
    });
    q.name = "f80Quick";
    cache.set(m.uuid, q);
    return q;
  }
  function swap(root) {
    root.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const real = o.material;
      const list = [].concat(real);
      const wants = (m) => m.isMeshStandardMaterial && m.name !== "f80Quick" && (!surfaceOnly || Boolean(m.userData.tdParams));
      if (!list.some(wants)) return;
      const next = list.map((m) => (wants(m) ? quickTwin(m) : m));
      o.material = Array.isArray(real) ? next : next[0];
      swapped.push([o, real]);
    });
  }
  function swapOut() {
    for (const [o, real] of swapped) o.material = real;
    swapped = [];
    for (const q of cache.values()) q.dispose();
    cache.clear();
  }
  return {
    swapIn: () => swap(scene),
    add: (objects) => objects.forEach(swap), // 還沒送編真材質前才到的道具
    get active() { return swapped.length > 0; },
    // 程式已經編好的材質提早換回真材質（之後 compileReal 不會再送它們）
    restore(pred) {
      const keep = [];
      for (const e of swapped) {
        if ([].concat(e[1]).some(pred)) e[0].material = e[1];
        else keep.push(e);
      }
      const n = swapped.length - keep.length;
      swapped = keep;
      return n;
    },
    // 掛著替代材質時要改材質參數的程式，要改到真材質上
    realMaterial: (o) => swapped.find(([x]) => x === o)?.[1] ?? o.material,
    swapOut,
    // 送編真材質（表面材質先送），一組編好就排隊換上；全部換完才 resolve。
    // compile 要回傳 promise；呼叫時暫時掛回真材質（compile 同步建立 program），馬上換回替代材質。
    async compileReal(compile, nextFrame) {
      const groups = new Map();
      for (const entry of swapped) {
        const [o, real] = entry;
        const key = [].concat(real).map((m) => m.uuid).join() + (o.isInstancedMesh ? "i" : "") + (o.instanceColor ? "c" : "");
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(entry);
      }
      const surface = (g) => [].concat(g[0][1]).some((m) => m.userData.tdParams);
      const list = [...groups.values()].sort((a, b) => surface(b) - surface(a));
      // 送編和換上都有時間預算，不准一幀做一整批（量到 760～1,660 ms 的長任務）
      const done = [], arrived = [];
      // M-2d：表面的兩個 program 要一起換上。instancing 那個先編好，若馬上拿來畫，主執行緒會卡到另一個也編完（量到 2～4.5 s）
      const surfaceGroups = list.filter(surface), surfaceReady = [];
      let start = performance.now();
      for (const group of list) {
        if (performance.now() - start > 30) { await nextFrame(); start = performance.now(); }
        const [probe, real] = group[0];
        const twin = probe.material;
        probe.material = real;
        const ready = compile(probe);
        probe.material = twin;
        if (surface(group)) surfaceReady.push(ready);
        else done.push(ready.then(() => { arrived.push(group); }));
      }
      done.push(Promise.all(surfaceReady).then(() => { arrived.push(...surfaceGroups); }));
      let finished = false;
      Promise.all(done).then(() => { finished = true; });
      while (!finished || arrived.length) {
        await nextFrame();
        // 換上之後第一次畫也要花主執行緒時間，一幀最多 4 組
        for (const group of arrived.splice(0, 4)) for (const [o, r] of group) o.material = r;
      }
      swapOut();
    },
  };
}
