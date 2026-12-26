// The whole city in one draw for each time it is looked at: by the eye, by the water, by the moon · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { cutStone } from './surface.js';

const lay = T.BatchedMesh.prototype.onBeforeRender, still = new T.Matrix4();

// Let a batch choose what to put down each time. `choose` is told who is looking: 'eye', 'water' or 'moon'.
export function perPass(mesh, choose) {
  mesh.onBeforeRender = function (renderer, scene, camera, geometry, material) { choose(camera.userData.eye ? 'eye' : 'water', camera); lay.call(this, renderer, scene, camera, geometry, material); };
  mesh.onBeforeShadow = function (renderer, object, camera, light, geometry, material) { choose('moon', light); lay.call(this, renderer, null, light, geometry, material); };
  return mesh;
}

// Stone. Each chunk comes with a careful cut and, after it in the same arrays, a rough one. The eye takes the rough one
// for whatever is across the square; the water and the moon always do. `swings` holds the pieces that move.
export function layStone(chunks, material, { swings, pivot }) {
  const cuts = [], pieces = [], slice = (c, v0, v1, i0, i1) => {
    const idx = c.idx.slice(i0, i1); if (v0) for (let i = 0; i < idx.length; i++) idx[i] -= v0;
    return cutStone({ pos: c.pos.subarray(v0 * 3, v1 * 3), nor: c.nor.subarray(v0 * 4, v1 * 4), uv: c.uv.subarray(v0 * 2, v1 * 2), col: c.col.subarray(v0 * 4, v1 * 4), surf: c.surf.subarray(v0 * 4, v1 * 4), idx });
  };
  for (const c of chunks) {
    const all = c.pos.length / 3, two = c.idx.length > c.close; let split = all; if (two) for (let i = c.close; i < c.idx.length; i++) if (c.idx[i] < split) split = c.idx[i];
    const near = cuts.push(slice(c, 0, split, 0, c.close)) - 1, far = two ? cuts.push(slice(c, split, all, c.close, c.idx.length)) - 1 : near;
    pieces.push({ tag: c.tag, fine: c.fine, casts: !c.fine && !['far', 'sky', 'hand', 'minute', 'pendulum'].includes(c.tag), near, far, sphere: cuts[near].boundingSphere, on: true, rough: false, close: true,
      group: pivot[c.tag] ? swings[c.tag] : null, back: pivot[c.tag] ? new T.Matrix4().makeTranslation(-pivot[c.tag][0], -pivot[c.tag][1], -pivot[c.tag][2]) : null });
  }
  const mesh = new T.BatchedMesh(pieces.length, cuts.reduce((n, g) => n + g.attributes.position.count, 0), cuts.reduce((n, g) => n + g.index.count, 0), material);
  const ids = cuts.map(g => mesh.addGeometry(g)), at = new T.Matrix4();
  for (const p of pieces) { p.near = ids[p.near]; p.far = ids[p.far]; p.slot = mesh.addInstance(p.near); mesh.setMatrixAt(p.slot, still); }
  perPass(mesh, who => {
    for (const p of pieces) {
      const seen = p.on && (!p.group || p.group.visible) && (who === 'eye' ? !p.fine || p.close : who === 'moon' ? p.casts : !p.fine && p.tag !== 'far');
      mesh.setVisibleAt(p.slot, seen); if (!seen) continue;
      mesh.setGeometryIdAt(p.slot, who === 'eye' && !p.rough ? p.near : p.far);
      if (p.group) { at.multiplyMatrices(p.group.matrixWorld, p.back); if (!p.last?.equals(at)) { (p.last ??= new T.Matrix4()).copy(at); mesh.setMatrixAt(p.slot, at); } }
    }
  });
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = mesh.matrixAutoUpdate = false; mesh.userData = { tag: 'all', stone: true, pieces };
  return mesh;
}

// What the furniture throws on the ground. Its shapes alone, all in one draw, and none of the small ones that stand far from anybody.
export function layShade(children, focus) {
  const set = children.filter(m => m.castShadow && m.isInstancedMesh && !m.userData.name.startsWith('chest') && m.material.side === T.FrontSide && !m.material.alphaTest && !m.material.transparent);
  const shapes = new Map(), places = [], at = new T.Matrix4(), from = new T.Vector3();
  for (const m of set) {
    let g = shapes.get(m.geometry);
    if (!g) {
      const p = m.geometry.attributes.position, own = m.geometry.index, [from, count] = m.geometry.userData.cuts?.at(-1) ?? [0, own?.count ?? p.count], map = new Map(), flat = [], idx = new Uint32Array(count);
      for (let i = 0; i < count; i++) { const v = own ? own.getX(from + i) : i; let k = map.get(v); if (k === undefined) { map.set(v, k = map.size); flat.push(p.getX(v), p.getY(v), p.getZ(v)); } idx[i] = k; }
      g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(flat, 3)); g.setIndex(new T.BufferAttribute(idx, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); shapes.set(m.geometry, g);
    }
    for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, at); const sphere = g.boundingSphere.clone().applyMatrix4(at); places.push({ m, g, at: at.clone(), sphere }); }
    m.castShadow = false;
  }
  if (!places.length) return null;
  const all = [...shapes.values()], mesh = new T.BatchedMesh(places.length, all.reduce((n, g) => n + g.attributes.position.count, 0), all.reduce((n, g) => n + g.index.count, 0), new T.MeshBasicMaterial());
  const ids = new Map(all.map(g => [g, mesh.addGeometry(g)])); for (const p of places) { p.slot = mesh.addInstance(ids.get(p.g)); mesh.setMatrixAt(p.slot, p.at); }
  mesh.sortObjects = false; perPass(mesh, (who, light) => {
    // By day the light covers more ground, and the furniture keeps its shadow for as much further.
    const wide = Math.max(1, focus.distanceTo(from.setFromMatrixPosition(light.matrixWorld)) / light.projectionMatrix.elements[5] / 34);
    for (const p of places) { const { center, radius } = p.sphere; mesh.setVisibleAt(p.slot, p.m.userData.on !== false && center.distanceTo(focus) - radius < (9 + radius * 11) * wide); }
  });
  // It is there for the moon alone.
  mesh.onBeforeRender = () => { mesh._multiDrawCount = 0; };
  mesh.castShadow = true; mesh.frustumCulled = mesh.matrixAutoUpdate = false; mesh.userData = { shade: true };
  return mesh;
}
