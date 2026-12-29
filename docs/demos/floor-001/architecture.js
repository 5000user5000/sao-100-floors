import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Work in metres, with +Z facing the street. Bake each building by material
// so the renderer can still cull a whole house or tower outside the view.
export function masonry() {
  const batches = new Map();
  function add(mat, geo, x, y, z, rz = 0, ry = 0, rx = 0) {
    geo.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z);
    if (!batches.has(mat)) batches.set(mat, []);
    if (geo.index) {
      const flat = geo.toNonIndexed();
      geo.dispose();
      batches.get(mat).push(flat);
    } else {
      batches.get(mat).push(geo);
    }
  }

  function box(mat, x, y, z, w, h, d, rz = 0, ry = 0, rx = 0) {
    const geo = new THREE.BoxGeometry(w, h, d);
    // Keep the scale of the stone courses and grain independent of face size.
    if (mat.map) {
      const { uv, normal } = geo.attributes;
      const repeat = mat.map.repeat;
      for (let i = 0; i < uv.count; i++) {
        const u = normal.getX(i) ? d : w;
        const v = normal.getY(i) ? d : h;
        const scale = mat.userData.tileSize || 3;
        const a = uv.getX(i) * u / (scale * repeat.x);
        const b = uv.getY(i) * v / (scale * repeat.y);
        if (mat.userData.ridge && normal.getY(i)) uv.setXY(i, b * repeat.y/repeat.x, a * repeat.x/repeat.y);
        else uv.setXY(i, a, b);
      }
    }
    add(mat, geo, x, y, z, rz, ry, rx);
  }

  function beam(mat, x1, y1, x2, y2, z, width, depth) {
    box(mat, (x1+x2)/2, (y1+y2)/2, z, Math.hypot(x2-x1, y2-y1), width, depth,
      Math.atan2(y2-y1, x2-x1));
  }

  function solid(mat, shape, x, y, z, depth, ry = 0) {
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 12 });
    geo.translate(0, 0, -depth/2);
    const uv = geo.attributes.uv;
    const scale = mat.userData.tileSize || 3;
    const repeat = mat.map?.repeat;
    if (repeat) for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i)/(scale*repeat.x), uv.getY(i)/(scale*repeat.y));
    }
    add(mat, geo, x, y, z, 0, ry);
  }

  function finish(name) {
    const group = new THREE.Group();
    group.name = name;
    for (const [material, parts] of batches) {
      const merged = mergeGeometries(parts);
      for (const g of parts) g.dispose();
      const mesh = new THREE.Mesh(merged, material);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
  return { add, box, beam, solid, finish };
}

export function roundHead(radius, spring) {
  const s = new THREE.Shape();
  s.moveTo(-radius, 0);
  s.lineTo(radius, 0);
  s.absarc(0, spring, radius, 0, Math.PI, false);
  s.closePath();
  return s;
}

export function tinted(base, color) {
  const mat = base.clone();
  mat.color.setHex(color);
  return mat;
}
