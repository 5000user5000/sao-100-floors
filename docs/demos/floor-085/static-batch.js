// 靜態物件合批（桌機）：減少整幀繪製次數，畫面不變
import * as T from '../floor-041/three.module.min.js';

// 把一個網格（含 InstancedMesh 的每個實例）烘成世界座標；pick(中心點) 決定每個實例歸哪一組
function* instances(o) {
  o.updateWorldMatrix(true, false);
  if (!o.isInstancedMesh) { yield o.matrixWorld; return; }
  for (let i = 0; i < o.count; i++) { const m = new T.Matrix4(); o.getMatrixAt(i, m); yield m.premultiply(o.matrixWorld); }
}

// items：[{ geo, matrix }]；只保留 attrs 列出的頂點屬性
export function bake(items, attrs) {
  let nv = 0, ni = 0;
  for (const { geo } of items) { const c = geo.attributes.position.count; nv += c; ni += geo.index ? geo.index.count : c; }
  const out = new T.BufferGeometry(), idx = new Uint32Array(ni), v = new T.Vector3(), nm = new T.Matrix3();
  for (const name of attrs) {
    const size = items[0].geo.attributes[name].itemSize, arr = new Float32Array(nv * size);
    let o = 0;
    for (const { geo, matrix } of items) {
      const a = geo.attributes[name]; nm.getNormalMatrix(matrix);
      for (let i = 0; i < a.count; i++, o += size) {
        if (name === 'position') v.fromBufferAttribute(a, i).applyMatrix4(matrix).toArray(arr, o);
        else if (name === 'normal') v.fromBufferAttribute(a, i).applyMatrix3(nm).normalize().toArray(arr, o);
        else for (let k = 0; k < size; k++) arr[o + k] = a.getComponent(i, k);
      }
    }
    out.setAttribute(name, new T.BufferAttribute(arr, size));
  }
  let o = 0, base = 0;
  for (const { geo } of items) {
    const c = geo.attributes.position.count;
    if (geo.index) for (let i = 0; i < geo.index.count; i++) idx[o++] = geo.index.getX(i) + base;
    else for (let i = 0; i < c; i++) idx[o++] = i + base;
    base += c;
  }
  out.setIndex(new T.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  return out;
}

// 同材質的靜態網格合成一個（場景照畫，投影另交給 StaticShadows）
export function mergeMeshes(meshes, name) {
  const by = new Map();
  for (const m of meshes) (by.get(m.material) || by.set(m.material, []).get(m.material)).push(m);
  const out = new Map();
  for (const [mat, list] of by) {
    const attrs = Object.keys(list[0].geometry.attributes).filter((k) => list.every((m) => m.geometry.attributes[k]));
    const mesh = new T.Mesh(bake(list.flatMap((m) => [...instances(m)].map((matrix) => ({ geo: m.geometry, matrix }))), attrs), mat);
    mesh.name = name; mesh.receiveShadow = true;
    for (const m of list) out.set(m, mesh);
  }
  return out; // 原網格 → 合併後的網格
}

// 不會動的投影物件：依區域合成少數幾個只在陰影貼圖出現的網格，影子形狀與原本相同。
// 會動的（主角、鎮民、敵人）不進來，照舊逐一投影。
export class StaticShadows {
  constructor(scene, sun, nodes) {
    this.nodes = nodes; this.by = new Map();
    this.group = new T.Group(); this.group.name = 'static-shadows'; this.group.visible = false; scene.add(this.group);
    // 主畫面收集物件時關閉、畫陰影貼圖時打開
    const before = scene.onBeforeRender, { shadow } = sun, update = shadow.updateMatrices;
    scene.onBeforeRender = (...a) => { this.group.visible = false; before.apply(scene, a); };
    shadow.updateMatrices = (...a) => {
      update.apply(shadow, a);
      for (const p of this.group.children) p.visible = p.userData.refs.some(shown);
      this.group.visible = true;
    };
  }
  // ref：決定影子要不要出現的物件（預設是投影物件自己）
  add(mesh, ref = mesh) {
    const m = mesh.material, cut = m.alphaTest > 0, c = new T.Vector3();
    mesh.geometry.boundingSphere || mesh.geometry.computeBoundingSphere();
    for (const matrix of instances(mesh)) {
      c.copy(mesh.geometry.boundingSphere.center).applyMatrix4(matrix);
      const near = this.nodes.reduce((a, b) => (Math.hypot(b.x - c.x, b.y + c.z) < Math.hypot(a.x - c.x, a.y + c.z) ? b : a));
      const key = [near.id, m.side, cut ? `${m.map?.uuid}:${m.alphaTest}` : ''].join('|');
      const e = this.by.get(key) || this.by.set(key, { m, cut, items: [], refs: new Set() }).get(key);
      e.items.push({ geo: mesh.geometry, matrix: matrix.clone() }); e.refs.add(ref);
    }
    mesh.castShadow = false;
  }
  build() {
    for (const [key, { m, cut, items, refs }] of this.by) {
      const mat = new T.MeshBasicMaterial({ side: m.side });
      if (cut) { mat.map = m.map; mat.alphaTest = m.alphaTest; }
      const p = new T.Mesh(bake(items, cut ? ['position', 'uv'] : ['position']), mat);
      p.name = `static-shadow:${key}`; p.castShadow = true; p.userData.refs = [...refs];
      this.group.add(p);
    }
    this.by.clear();
  }
}
function shown(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }
