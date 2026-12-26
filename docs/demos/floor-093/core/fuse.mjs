// 同一個父物件底下、同一種材質、不會各自動的零件，併成一個網格：少畫幾次，畫面不變。
//   fuse(group)；only：只併這種材質。做好之後馬上叫，別人還沒拿到這些零件之前
import * as THREE from 'three';

const plain = o =>
  o.isMesh &&
  !o.isInstancedMesh &&
  !o.isSkinnedMesh &&
  !o.children.length &&
  !Array.isArray(o.material) &&
  !o.geometry.isInstancedBufferGeometry &&
  !Object.keys(o.geometry.morphAttributes).length;

function join(list) {
  const parts = list.map(o => {
      o.updateMatrix();
      return o.geometry.clone().applyMatrix4(o.matrix);
    }),
    out = new THREE.BufferGeometry();
  for (const k of Object.keys(parts[0].attributes)) {
    const from = parts.map(g => g.attributes[k]),
      all = new from[0].array.constructor(from.reduce((n, a) => n + a.array.length, 0));
    let at = 0;
    for (const a of from) {
      all.set(a.array, at);
      at += a.array.length;
    }
    out.setAttribute(k, new THREE.BufferAttribute(all, from[0].itemSize, from[0].normalized));
  }
  if (parts[0].index) {
    const index = [];
    let base = 0;
    for (const g of parts) {
      // 鏡射過的零件（矩陣是負的）正反面會相反，這裡的都沒有鏡射
      for (const i of g.index.array) index.push(i + base);
      base += g.attributes.position.count;
    }
    out.setIndex(index);
  }
  return out;
}

export function fuse(group, { only = null } = {}) {
  const sets = new Map();
  for (const o of group.children) {
    if (!plain(o) || (only && o.material !== only)) continue;
    const g = o.geometry,
      key = [o.material.uuid, o.renderOrder, o.visible, o.frustumCulled, !!g.index, Object.keys(g.attributes).sort()].join('|');
    (sets.get(key) ?? sets.set(key, []).get(key)).push(o);
  }
  for (const list of sets.values()) {
    if (list.length < 2) continue;
    const [first] = list,
      one = new THREE.Mesh(join(list), first.material);
    Object.assign(one, {
      name: first.name, renderOrder: first.renderOrder, visible: first.visible, frustumCulled: first.frustumCulled,
    });
    // 形狀可能好幾個人共用，所以只拿下來，不釋放：沒送進顯示卡過，留給垃圾回收
    for (const o of list) o.removeFromParent();
    group.add(one);
  }
  return group;
}
