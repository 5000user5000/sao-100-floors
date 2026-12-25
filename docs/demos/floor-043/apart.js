import * as T from '../floor-041/three.module.min.js';

// 渲染器按幾何體記住頂點設定。多批實例共用同一個幾何體時，記錄會互相覆蓋，
// 每幀每批都得重設。這裡讓每批各有一個外殼，頂點資料仍是同一份，不多佔顯存。
// 只用於建好後不再拆除的景物，釋放外殼會連帶釋放共用的頂點。
export function apart(root) {
  root.traverse((o) => {
    if (o.source) {
      o.geometry = o.source.geometry;
      return;
    }
    const geo = o.geometry;
    if (!o.isInstancedMesh || geo.isInstancedBufferGeometry || geo.groups.length > 1 || o.userData.apart) return;
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    if (!geo.boundingBox) geo.computeBoundingBox();
    const own = new T.BufferGeometry();
    own.index = geo.index;
    own.attributes = geo.attributes;
    own.boundingSphere = geo.boundingSphere;
    own.boundingBox = geo.boundingBox;
    own.groups = geo.groups;
    o.geometry = own;
    o.userData.apart = true;
  });
}
