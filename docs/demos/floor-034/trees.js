// 第 34 層程序樹木（2026-12-26 層主回報樹與房子穿模＋要求樹做精細像真樹）
// 兩型共用合併幾何＋vertex color，instanced 散佈：
// 針葉松：錐度樹幹＋根 flare＋分枝＋五層遞減樹冠（色階下深上淺、微偏移破對稱）
// 闊葉樹：錐度樹幹＋四主枝分叉＋七簇不規則葉團（色階深淺、冠幅不對稱）
// 單棵約 170–210 tris；鎮內/獵區共用，畫質分級以 instance count 減量。
function mergeParts(THREE, parts) {
  const pos = [], nor = [], col = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const c = new THREE.Color();
  for (const p of parts) {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    e.order = "XYZ"; e.set(...(p.r || [0, 0, 0])); q.setFromEuler(e);
    m4.compose(new THREE.Vector3(...(p.p || [0, 0, 0])), q,
      new THREE.Vector3(...(p.s || [1, 1, 1])));
    g.applyMatrix4(m4);
    for (const v of g.attributes.position.array) pos.push(v);
    for (const v of g.attributes.normal.array) nor.push(v);
    c.set(p.c !== undefined ? p.c : 0xffffff);
    for (let i = 0; i < g.attributes.position.count; i++) col.push(c.r, c.g, c.b);
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return out;
}
const BARK = 0x5a4230, BARK_DARK = 0x463322, BARK_LIGHT = 0x6e5138;
export function makePineGeo(THREE) { // 高約 8.5、冠幅半徑 2.3
  const parts = [
    { geo: new THREE.CylinderGeometry(0.13, 0.32, 3.4, 7), p: [0, 1.7, 0], c: BARK },
    { geo: new THREE.ConeGeometry(0.46, 0.55, 7), p: [0, 0.27, 0], c: BARK_DARK },
    { geo: new THREE.CylinderGeometry(0.05, 0.09, 1.6, 5), p: [0.55, 2.5, 0.1], r: [0, 0, -0.95], c: BARK_DARK },
    { geo: new THREE.CylinderGeometry(0.05, 0.09, 1.5, 5), p: [-0.5, 2.9, -0.15], r: [0.25, 0, 1.0], c: BARK_DARK },
    { geo: new THREE.CylinderGeometry(0.04, 0.08, 1.35, 5), p: [0.12, 3.3, 0.55], r: [1.0, 0, -0.15], c: BARK }
  ];
  const layers = [ // [半徑, 高, 中心y, 色, x偏移]
    [2.3, 2.3, 3.7, 0x27452e, 0.06], [1.95, 2.1, 4.85, 0x2e4f34, -0.07],
    [1.55, 1.95, 5.95, 0x365c3a, 0.05], [1.12, 1.75, 6.95, 0x3f6a42, -0.04],
    [0.68, 1.55, 7.85, 0x4a784a, 0.02]
  ];
  for (const [r, h, y, c, ox] of layers)
    parts.push({ geo: new THREE.ConeGeometry(r, h, 9), p: [ox, y, ox * 0.6], c });
  return mergeParts(THREE, parts);
}
export function makeBroadleafGeo(THREE) { // 高約 7.4、冠幅半徑約 2.9（不對稱）
  const parts = [
    { geo: new THREE.CylinderGeometry(0.17, 0.38, 3.0, 8), p: [0, 1.5, 0], c: BARK },
    { geo: new THREE.ConeGeometry(0.55, 0.6, 8), p: [0, 0.3, 0], c: BARK_DARK },
    { geo: new THREE.CylinderGeometry(0.05, 0.12, 2.4, 6), p: [0.75, 3.6, 0.15], r: [0, 0, -0.72], c: BARK_LIGHT },
    { geo: new THREE.CylinderGeometry(0.05, 0.12, 2.3, 6), p: [-0.7, 3.7, -0.2], r: [0.18, 0, 0.78], c: BARK },
    { geo: new THREE.CylinderGeometry(0.04, 0.1, 2.1, 6), p: [0.1, 3.8, 0.75], r: [0.78, 0, -0.1], c: BARK_DARK },
    { geo: new THREE.CylinderGeometry(0.04, 0.1, 2.0, 6), p: [-0.15, 3.9, -0.7], r: [-0.82, 0, 0.14], c: BARK }
  ];
  const clusters = [ // [x,y,z, sx,sy,sz, 色]
    [0, 5.6, 0, 1.85, 1.35, 1.8, 0x3d6638], [1.45, 4.9, 0.35, 1.35, 1.0, 1.3, 0x4a7840],
    [-1.4, 5.1, -0.3, 1.3, 1.05, 1.25, 0x355c32], [0.35, 4.7, 1.4, 1.25, 0.95, 1.2, 0x527f42],
    [-0.3, 4.85, -1.35, 1.2, 0.9, 1.15, 0x2f5430], [0.75, 6.35, -0.55, 1.15, 0.9, 1.1, 0x5c8a48],
    [-0.85, 6.2, 0.65, 1.05, 0.85, 1.0, 0x466e3c]
  ];
  for (const [x, y, z, sx, sy, sz, c] of clusters)
    parts.push({ geo: new THREE.IcosahedronGeometry(1, 1), p: [x, y, z], s: [sx, sy, sz], c });
  return mergeParts(THREE, parts);
}
export function treeMaterial(THREE) {
  return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
}
export const TREE_CROWN_R = { pine: 2.35, broad: 2.95 };
