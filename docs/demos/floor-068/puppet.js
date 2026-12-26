// One skinned mesh per figure, built from tailored primitives · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { canvasMap, randomSource } from './materials.js';

const { clamp, smoothstep } = T.MathUtils;

// Ash and worn cloth. White vertex colour means bare ash; the shader dusts every upward face.
let cloth;
export function ashCloth() {
  if (cloth) return cloth;
  const random = randomSource(4170);
  const bumpMap = canvasMap(256, (g, size) => {
    g.fillStyle = '#8c8c8c';
    g.fillRect(0, 0, size, size);
    for (let x = 0; x < size; x += 2) {
      g.fillStyle = x % 4 ? '#858585' : '#929292';
      g.fillRect(x, 0, 1, size);
    }
    for (let i = 0; i < 9000; i++) {
      const v = 90 + random() * 120 | 0;
      g.fillStyle = `rgba(${v},${v},${v},.5)`;
      g.fillRect(random() * size, random() * size, 1 + random() * 3, 1 + random() * 3);
    }
  }, false);
  bumpMap.wrapS = bumpMap.wrapT = T.RepeatWrapping;
  bumpMap.repeat.set(6, 5);
  const map = bumpMap.clone();
  map.colorSpace = T.SRGBColorSpace;
  map.needsUpdate = true;
  cloth = (ash = 0.8, options = {}) => {
    const material = new T.MeshStandardMaterial({ map, bumpMap, bumpScale: 1.1, roughness: 0.93, vertexColors: true, side: T.DoubleSide, ...options });
    material.userData.ash = { value: ash };
    material.onBeforeCompile = shader => {
      shader.uniforms.uAsh = material.userData.ash;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vAshUp;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvAshUp = inverseTransformDirection(normalize(transformedNormal), viewMatrix).y;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vAshUp;\nuniform float uAsh;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float grit = texture2D(bumpMap, vBumpMapUv * 0.31).r;
          float dust = smoothstep(0.08, 0.92, vAshUp * (gl_FrontFacing ? 1.0 : -1.0) + (grit - 0.5) * 1.1) * uAsh;
          diffuseColor.rgb = mix(diffuseColor.rgb * 1.2, vec3(0.5, 0.47, 0.45) * (0.62 + grit * 0.7), dust);`);
    };
    return material;
  };
  return cloth;
}

// A gown: rings of an ellipse whose folds deepen towards a torn hem.
// Crowds are cut from the same pattern with fewer stitches.
let stitch = 1;
export function coarse(factor, make) {
  stitch = factor;
  try { return make(); } finally { stitch = 1; }
}
export function drape(rings, { folds = 9, depth = 0.09, seed = 7, segments = 44, rows = 22, tatter = 0, gap = 0, squash = 0.8, seam } = {}) {
  segments = Math.round(segments * stitch);
  rows = Math.round(rows * stitch);
  const random = randomSource(seed);
  const phase = Array.from({ length: 5 }, () => random() * 6.28);
  const hem = Array.from({ length: segments + 1 }, () => random());
  hem[segments] = hem[0];
  const positions = [], uvs = [], index = [], colors = [];
  const top = rings[0][0], bottom = rings.at(-1)[0];
  for (let j = 0; j <= rows; j++) {
    const f = j / rows;
    const y0 = top + (bottom - top) * f;
    let k = 0;
    while (k < rings.length - 2 && y0 < rings[k + 1][0]) k++;
    const [ya, ra] = rings[k], [yb, rb] = rings[k + 1];
    const base = ra + (rb - ra) * smoothstep((ya - y0) / (ya - yb || 1), 0, 1);
    for (let i = 0; i <= segments; i++) {
      const a = gap / 2 + (Math.PI * 2 - gap) * i / segments;
      const ripple = Math.sin(a * folds + phase[0]) + 0.5 * Math.sin(a * (folds * 1.7 | 0) + phase[1]) + 0.3 * Math.sin(a * 3 + phase[2] + f * 3);
      const r = base * (1 + depth * f * ripple);
      const torn = tatter * f ** 6 * (hem[i] ** 2) * (top - bottom);
      positions.push(-Math.sin(a) * r, y0 + torn, -Math.cos(a) * r * squash);
      uvs.push(i / segments * 2, f * 1.4);
      // Every eleventh pleat was sewn with coloured thread.
      colors.push(...(seam && i % 11 === 5 ? seam : [1, 1, 1]));
      if (i < segments && j < rows) {
        const p = j * (segments + 1) + i;
        index.push(p, p + 1, p + segments + 1, p + 1, p + segments + 2, p + segments + 1);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  if (seam) geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// A cowl with a deep opening at the front (-Z). Nothing inside but shade, or a carved blank.
export function cowl(r = 1, { point = 0.32, open = 0.62, depth = 0.86 } = {}) {
  const g = new T.SphereGeometry(r, Math.round(40 * stitch), Math.round(32 * stitch));
  const p = g.attributes.position, colors = [];
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r;
    let shade = 1;
    const mouth = Math.hypot(x / open, (y + 0.1) / (open * 1.36));
    if (z < 0 && mouth < 1) {
      const inner = smoothstep(1 - mouth, 0, 0.3);
      z += inner * depth;
      shade = 1 - 0.93 * inner;
    } else if (z < 0) {
      z -= 0.13 * smoothstep(1.55 - mouth, 0, 0.5);
    }
    if (y > 0.2) { z += (y - 0.2) * point; y += (y - 0.2) * 0.2; }
    if (y < -0.45) { x *= 1 + (-0.45 - y) * 0.75; z *= 1 + (-0.45 - y) * 0.45; }
    p.setXYZ(i, x * r, y * r * 1.12, z * r);
    colors.push(shade, shade, shade);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

// A tapered limb along -Y, with a swell at the joint.
export function limb(top, bottom, length, swell = 0.12) {
  const points = [], steps = Math.ceil(9 * stitch);
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    points.push(new T.Vector2((top + (bottom - top) * f) * (1 + swell * Math.sin(f * Math.PI)), -length * f));
  }
  points.unshift(new T.Vector2(0.001, 0));
  points.push(new T.Vector2(0.001, -length));
  return new T.LatheGeometry(points.reverse(), Math.round(14 * stitch));
}

export function puppet(materials) {
  const bones = {}, rest = {}, list = [], parts = [];
  const matrix = new T.Matrix4(), euler = new T.Euler(), quaternion = new T.Quaternion();
  function bone(name, parent, x, y, z) {
    const b = new T.Bone();
    b.name = name;
    b.position.set(x, y, z);
    if (parent) bones[parent].add(b);
    b.updateWorldMatrix(true, false);
    bones[name] = b;
    rest[name] = b.position.clone();
    b.userData.index = list.push(b) - 1;
    return b;
  }
  // follow(x,y,z) in bone space may lend a vertex to another bone: [name, weight, base = the part's own].
  function part(name, geometry, color, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], follow, group = 0 } = {}) {
    if (typeof s === 'number') s = [s, s, s];
    matrix.compose(new T.Vector3(...p), quaternion.setFromEuler(euler.set(...r)), new T.Vector3(...s));
    parts.push({ name, geometry, color: new T.Color(color), local: matrix.clone(), follow, group });
  }
  function build() {
    const position = [], normal = [], uv = [], color = [], skinIndex = [], skinWeight = [], index = [], groups = [];
    const v = new T.Vector3(), n = new T.Vector3(), local = new T.Vector3(), normalMatrix = new T.Matrix3(), c = new T.Color();
    parts.sort((a, b) => a.group - b.group);
    for (const { name, geometry, color: tone, local: m, follow, group } of parts) {
      const from = position.length / 3, start = index.length;
      const b = bones[name];
      const world = b.matrixWorld.clone().multiply(m);
      normalMatrix.getNormalMatrix(world);
      const { position: P, normal: N, uv: U, color: C } = geometry.attributes;
      const mirrored = world.determinant() < 0;
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i);
        local.copy(v).applyMatrix4(m);
        v.applyMatrix4(world);
        n.fromBufferAttribute(N, i).applyMatrix3(normalMatrix).normalize();
        position.push(v.x, v.y, v.z);
        normal.push(n.x, n.y, n.z);
        uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0);
        c.copy(tone);
        if (C) c.setRGB(c.r * C.getX(i), c.g * C.getY(i), c.b * C.getZ(i));
        color.push(c.r, c.g, c.b);
        const lend = follow?.(local.x, local.y, local.z);
        const w = lend ? clamp(lend[1], 0, 1) : 0;
        skinIndex.push(lend?.[2] ? bones[lend[2]].userData.index : b.userData.index, lend ? bones[lend[0]].userData.index : 0, 0, 0);
        skinWeight.push(1 - w, w, 0, 0);
      }
      const order = geometry.index ? geometry.index.array : Array.from({ length: P.count }, (_, i) => i);
      for (let i = 0; i < order.length; i += 3) {
        const [x, y, z] = [order[i], order[i + 1], order[i + 2]];
        index.push(from + x, from + (mirrored ? z : y), from + (mirrored ? y : z));
      }
      const last = groups.at(-1);
      if (last?.material === group) last.count += index.length - start;
      else groups.push({ start, count: index.length - start, material: group });
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geometry.setAttribute('color', new T.Float32BufferAttribute(color, 3));
    geometry.setAttribute('skinIndex', new T.Uint16BufferAttribute(skinIndex, 4));
    geometry.setAttribute('skinWeight', new T.Float32BufferAttribute(skinWeight, 4));
    geometry.setIndex(index);
    for (const g of groups) geometry.addGroup(g.start, g.count, g.material);
    return geometry;
  }
  // Each figure owns its skeleton. Geometry and materials are shared between copies.
  let shared;
  function spawn(material = materials) {
    shared ||= build();
    const root = new T.Group(), own = {};
    const copies = list.map(b => {
      const copy = new T.Bone();
      copy.name = b.name;
      copy.position.copy(rest[b.name]);
      own[b.name] = copy;
      return copy;
    });
    for (const b of list) if (b.parent?.isBone) own[b.parent.name].add(own[b.name]);
    const mesh = new T.SkinnedMesh(shared, material);
    mesh.add(copies[0]);
    root.add(mesh);
    root.updateMatrixWorld(true);
    mesh.bind(new T.Skeleton(copies), new T.Matrix4());
    mesh.castShadow = mesh.receiveShadow = true;
    shared.computeBoundingSphere();
    mesh.boundingSphere = shared.boundingSphere.clone();
    mesh.boundingSphere.radius *= 1.7;
    return { root, mesh, bones: own, rest };
  }
  return { bone, part, spawn };
}

// Freeze a posed figure into plain geometry, for crowds that never move.
export function carve({ root, mesh, bones }, pose) {
  apply(bones, pose, 1);
  root.updateMatrixWorld(true);
  mesh.skeleton.update();
  const source = mesh.geometry;
  const p = new Float32Array(source.attributes.position.count * 3);
  const v = new T.Vector3();
  for (let i = 0; i < p.length / 3; i++) {
    v.fromBufferAttribute(source.attributes.position, i);
    mesh.applyBoneTransform(i, v);
    v.toArray(p, i * 3);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(p, 3));
  g.setAttribute('uv', source.attributes.uv);
  g.setAttribute('color', source.attributes.color);
  g.setIndex(source.index);
  g.computeVertexNormals();
  return g;
}

// Poses are dictionaries: bone → [rx, ry, rz] and, for the hips, an offset [.., dx, dy, dz].
export function apply(bones, pose, k, rest) {
  for (const name in bones) {
    const b = bones[name], goal = pose[name];
    const [x = 0, y = 0, z = 0, dx = 0, dy = 0, dz = 0] = goal ?? [];
    b.rotation.x += (x - b.rotation.x) * k;
    b.rotation.y += (y - b.rotation.y) * k;
    b.rotation.z += (z - b.rotation.z) * k;
    if (goal?.length > 3 || b.userData.moved) {
      b.userData.moved = true;
      const home = b.userData.home ||= (rest?.[name] ?? b.position).clone();
      b.position.x += (home.x + dx - b.position.x) * k;
      b.position.y += (home.y + dy - b.position.y) * k;
      b.position.z += (home.z + dz - b.position.z) * k;
    }
  }
}
