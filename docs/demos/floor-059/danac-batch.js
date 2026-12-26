// Fewer draw calls: bakes standing meshes into one mesh per material, and builds geometry straight into such a mesh.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const white = new THREE.Color(1, 1, 1);
const plain = (m) => m.isMeshStandardMaterial && !m.isMeshPhysicalMaterial && !m.map && !m.normalMap && !m.transparent && !m.alphaTest
  && !m.userData.daylit && m.emissive.getHex() === 0 && m.side === THREE.FrontSide && m.onBeforeCompile === THREE.Material.prototype.onBeforeCompile;

// Untextured materials differ only in colour, so they share one with the colour in the vertices. Metal and matt stay apart.
const shared = new Map();
function paint(m) {
  const metal = m.metalness > 0.5;
  if (!shared.has(metal)) shared.set(metal, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: metal ? 0.36 : 0.8, metalness: metal ? 0.85 : 0.03 }));
  return shared.get(metal);
}

function twin(m) { // equal materials made anew for every prop count as one
  const e = m.emissive ? `${m.emissive.getHex()},${m.emissiveIntensity}` : '';
  return m.map || m.normalMap || m.transparent ? m.uuid : `${m.type},${m.color?.getHex()},${e},${m.side}`;
}

/** Replaces the meshes in group by merged ones. Leaves lights, points, instanced and skinned meshes, and whatever has userData.moves. */
export function bakeStatic(group) {
  group.updateMatrixWorld(true);
  const toGroup = group.matrixWorld.clone().invert(), sets = new Map(), done = [];
  const visit = (o) => {
    if (o.userData.moves) return;
    if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(o.material)) {
      const flat = plain(o.material), material = flat ? paint(o.material) : o.material, key = flat ? material.uuid : twin(o.material);
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
      g.morphAttributes = {};
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toGroup, o.matrixWorld));
      const n = g.attributes.position.count;
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
      if (material.vertexColors) {
        const c = flat ? o.material.color : white, a = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) c.toArray(a, i * 3);
        g.setAttribute('color', new THREE.BufferAttribute(a, 3));
      }
      if (!sets.has(key)) sets.set(key, { material, list: [], cast: false, receive: false });
      const set = sets.get(key);
      set.list.push(g);
      set.cast ||= o.castShadow;
      set.receive ||= o.receiveShadow;
      done.push(o);
    }
    o.children.forEach(visit);
  };
  group.children.forEach(visit);
  for (const o of done) { // keep whatever hangs below a merged mesh
    for (const child of [...o.children]) if (!done.includes(child)) group.attach(child);
    o.removeFromParent();
  }
  for (const { material, list, cast, receive } of sets.values()) {
    const mesh = new THREE.Mesh(mergeGeometries(list), material);
    mesh.castShadow = cast && !material.transparent;
    mesh.receiveShadow = receive;
    group.add(mesh);
    list.forEach((g) => g.dispose());
  }
  return group;
}

/** One InstancedMesh for instanced meshes that share a material and the same shape (the crowns of trees). */
export function joinInstanced(group) {
  group.updateMatrixWorld(true);
  const sets = new Map();
  group.traverse((o) => {
    if (!o.isInstancedMesh) return;
    const p = o.geometry.attributes.position, key = `${o.material.uuid},${p.count},${[...p.array.slice(0, 12)].map((v) => v.toFixed(3))}`;
    if (!sets.has(key)) sets.set(key, []);
    sets.get(key).push(o);
  });
  const toGroup = group.matrixWorld.clone().invert(), m = new THREE.Matrix4(), c = new THREE.Color();
  for (const list of sets.values()) {
    if (list.length < 2) continue;
    const all = new THREE.InstancedMesh(list[0].geometry, list[0].material, list.reduce((sum, o) => sum + o.count, 0));
    let n = 0;
    for (const o of list) {
      const place = new THREE.Matrix4().multiplyMatrices(toGroup, o.matrixWorld);
      for (let i = 0; i < o.count; i++, n++) {
        o.getMatrixAt(i, m);
        all.setMatrixAt(n, m.premultiply(place));
        if (o.instanceColor) { o.getColorAt(i, c); all.setColorAt(n, c); }
      }
      o.removeFromParent();
    }
    all.castShadow = list.some((o) => o.castShadow);
    all.receiveShadow = list.some((o) => o.receiveShadow);
    all.customDepthMaterial = list[0].customDepthMaterial;
    all.computeBoundingSphere();
    group.add(all);
  }
}

const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** Writes faces into one buffer per material. Sizes in metres; texture coordinates follow the size of a face. */
export class Batch {
  /** kit: { name: { material, tile: [u, v] } }, tile = metres for one unit of u and v. */
  constructor(kit) { this.kit = kit; this.sets = new Map(); this.at = new THREE.Matrix4(); this.shift = 0; }

  place(x, y, z, rot = 0) { this.at.makeRotationY(rot).setPosition(x, y, z); return this; }

  /** Four corners, counter-clockwise from outside. The first edge runs along u. */
  quad(name, tint, a, b, c, d) { this.face(name, tint, [a, b, c, a, c, d], a, b, d); }

  tri(name, tint, a, b, c) { this.face(name, tint, [a, b, c], a, b, c); }

  face(name, tint, points, a, b, d) {
    if (!this.sets.has(name)) this.sets.set(name, { p: [], n: [], t: [], c: [] });
    const set = this.sets.get(name), { tile } = this.kit[name];
    const u = b.clone().sub(a).normalize(), n = u.clone().cross(d.clone().sub(a)).normalize(), v = n.clone().cross(u);
    const turned = n.clone().transformDirection(this.at), color = new THREE.Color(tint), q = V(0, 0, 0);
    for (const point of points) {
      q.copy(point).sub(a);
      set.t.push(q.dot(u) / tile[0] + this.shift, q.dot(v) / tile[1] + this.shift);
      q.copy(point).applyMatrix4(this.at);
      set.p.push(q.x, q.y, q.z);
      set.n.push(turned.x, turned.y, turned.z);
      set.c.push(color.r, color.g, color.b);
    }
  }

  /** Box by centre and size. turn: optional Matrix4 about its centre. skip: sides to leave out, of 'xXyYzZ' (small = negative side). */
  box(name, tint, x, y, z, w, h, d, { skip = 'y', turn } = {}) {
    const p = (i, j, k) => { const q = V(i * w / 2, j * h / 2, k * d / 2); if (turn) q.applyMatrix4(turn); return q.add(V(x, y, z)); };
    const side = (key, ...c) => { if (!skip.includes(key)) this.quad(name, tint, ...c); };
    side('Z', p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1));
    side('z', p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1));
    side('X', p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1));
    side('x', p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1));
    side('Y', p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1));
    side('y', p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1));
  }

  meshes() {
    const group = new THREE.Group();
    for (const [name, { p, n, t, c }] of this.sets) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      const mesh = new THREE.Mesh(g, this.kit[name].material);
      mesh.castShadow = this.kit[name].cast !== false;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
}
