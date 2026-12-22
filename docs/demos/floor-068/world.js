// Dolvarren · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { paths, elevation, sites, fires, prompts } from './routes.js';
import { canvasMap, randomSource, stoneSurface, roseWindow } from './materials.js';
import { buriedWitness } from './monument.js';
import { oldCity } from './old-city.js';
import { granary, settlement } from './street.js';
import { cathedral, HALL, ROSE } from './cathedral.js';
import { relics } from './relics.js';
import { flames, shafts, lightPool, ashVeil } from './fire.js';

const pi = Math.PI;
const iron = 0x36383d, brass = 0x9b7043, bone = 0xc7bdaa, slate = 0x414854;

// Collect repeated architecture by geometry and surface, including moving assemblies.
function kit() {
  const block = new T.BoxGeometry();
  const round = new T.CylinderGeometry(0.5, 0.5, 1, 16);
  const point = new T.ConeGeometry(0.5, 1, 8);
  const ring = new T.TorusGeometry(1, 0.044, 6, 40);
  const rock = new T.DodecahedronGeometry(0.5);
  const stone = stoneSurface();
  const metal = new T.MeshStandardMaterial({ roughness: 0.49, metalness: 0.48 });
  const plaster = new T.MeshStandardMaterial({ roughness: 0.8 });
  const light = new T.MeshBasicMaterial({ toneMapped: false });
  const batches = new Map();
  const transform = new T.Object3D();
  function put(geometry, material, color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    const key = geometry.id + '/' + material.id;
    if (!batches.has(key)) batches.set(key, { geometry, material, models: [] });
    transform.position.set(x, y, z);
    transform.rotation.set(rx, ry, rz);
    transform.scale.set(w, h, d);
    transform.updateMatrix();
    batches.get(key).models.push([transform.matrix.clone(), color]);
  }
  // Fixed pieces wait here, so that each quarter ends up as one mesh per shape and surface.
  const fixed = new Map(), at = new T.Vector3(), scale = new T.Vector3();
  function quarter(geometry, matrix) {
    geometry.boundingSphere ?? geometry.computeBoundingSphere();
    const { x, y, z } = at.setFromMatrixPosition(matrix);
    scale.setFromMatrixScale(matrix);
    if (geometry.boundingSphere.radius * Math.max(scale.x, scale.y, scale.z) > 9) return 'shell';
    if (y < -3.2) return 'under';
    if (z < -45.5 && y < 13 && Math.abs(x) < 23) return 'hall';
    return z > -14 && y < 9 ? 'town' : 'shell';
  }
  function flush(parent) {
    if (!parent.isScene) { build(parent, batches); return; }
    for (const [key, { geometry, material, models }] of batches) {
      for (const model of models) {
        const name = quarter(geometry, model[0]), id = name + '/' + key;
        if (!fixed.has(id)) fixed.set(id, { geometry, material, models: [], name });
        fixed.get(id).models.push(model);
      }
    }
    batches.clear();
  }
  function settle(scene) {
    const quarters = Object.fromEntries(['shell', 'under', 'hall', 'town'].map(name => [name, new T.Group()]));
    for (const [id, batch] of fixed) build(quarters[batch.name], new Map([[id, batch]]));
    scene.add(...Object.values(quarters));
    return quarters;
  }
  function build(parent, batches) {
    for (const { geometry, material, models } of batches.values()) {
      const mesh = new T.InstancedMesh(geometry, material, models.length);
      models.forEach(([matrix, color], i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, new T.Color(color));
      });
      mesh.castShadow = mesh.receiveShadow = material !== light;
      mesh.computeBoundingSphere();
      mesh.matrixAutoUpdate = false;
      parent.add(mesh);
    }
    batches.clear();
  }
  return { put, flush, settle, block, round, point, ring, rock, metal, stone, plaster, light };
}

export function buildWorld(scene) {
  const random = randomSource(681);
  const models = kit();
  const { put, flush, block, round, point, ring, rock, stone, plaster, metal, light } = models;
  buriedWitness(scene, models);
  const box = (...args) => put(block, plaster, ...args);
  const bar = (...args) => put(block, metal, ...args);
  const slab = (...args) => put(block, stone, ...args);
  const rod = (...args) => put(round, metal, ...args);
  const warm = 0xffba65;
  const obstacles = [];
  function solid(x, y, z, w, h, d) {
    obstacles.push(new T.Box3().setFromCenterAndSize(
      new T.Vector3(x, y + h / 2, z), new T.Vector3(w, h, d)));
  }
  oldCity(scene, models, solid);
  granary(models);
  const hearth = settlement(scene, models, solid);
  function pillar(x, y, z, h, w) {
    solid(x, y, z, w * 1.2, h, w * 1.2);
    put(round, stone, bone, x, y + h / 2, z, w, h, w);
    for (const [offset, size, scale] of [[0.2,0.4,1.6],[0.52,0.24,1.27],[h-0.6,0.12,1.25],[h-0.22,0.44,1.5]]) {
      put(round, plaster, slate, x, y + offset, z, w * scale, size, w * scale);
      rod(brass, x, y + offset + size / 2, z, w * scale, 0.055, w * scale);
    }
    for (let i = 0; i < 8; i++) {
      const a = i * pi / 4;
      put(round, plaster, 0x9d948b, x + Math.cos(a) * w * 0.47, y + h / 2, z + Math.sin(a) * w * 0.47,
        w * 0.12, h - 1, w * 0.12);
    }
  }

  function arch(x, y, z, r, h, broken = false) {
    for (const sign of [-1, 1]) {
      pillar(x + sign * r, y, z, h, r * 0.31);
      for (let i = 0; i < 12; i++) {
        if (broken && i > (sign > 0 ? 3 : 7)) break;
        const a = (i + 0.5) * pi / 24;
        const px = x + sign * r * Math.cos(a);
        const py = y + h + r * Math.sin(a);
        solid(px, py - r * 0.12, z, r * 0.22, r * 0.24, r * 0.38);
        slab(bone, px, py, z, r * 0.3, r * 0.15, r * 0.39, 0, 0, sign * a);
        bar(brass, px, py, z + r * 0.2, r * 0.075, r * 0.14, 0.05, 0, 0, sign * a);
      }
    }
  }

  function spire(x, y, z, r, h) {
    put(round, stone, 0xaaa5ac, x, y - 30, z, r * 2, 60, r * 2);
    for (const dy of [0, -1, -5, -12]) {
      put(round, plaster, slate, x, y + dy, z, r * 2.32, 0.44, r * 2.32);
    }
    put(point, metal, 0x34435b, x, y + h / 2, z, r * 2.4, h, r * 2.4);
    rod(brass, x, y + h, z, 0.14, 3.4, 0.14);
    for (let j = 0; j < 8; j++) {
      const a = j * pi / 4;
      const px = x + Math.sin(a) * r;
      const pz = z + Math.cos(a) * r;
      bar(iron, px, y - 3, pz, r * 0.42, 3.2, 0.2, 0, a);
      if (j === 3 || j === 0) put(block, light, 0x96573c, px, y - 3, pz, r * 0.14, 2.7, 0.24, 0, a);
      put(point, plaster, slate, px, y + 1.4, pz, r * 0.55, 3.2, r * 0.55);
    }
  }

  for (let i = 0; i < 75; i++) {
    const a = i * 2.4;
    const radius = 47 + random() * 57;
    const x = Math.sin(a) * radius, z = Math.cos(a) * radius;
    const y = random() * 23 - 8, r = 1.4 + random() * 4, h = 4 + random() * 14;
    // Nothing is built close to the Sanctuary. Its shadow was thought to be holy.
    if (Math.abs(x) < 41 && z < -30 && z > -100) continue;
    spire(x, y, z, r, h);
  }
  for (let i = -8; i <= 8; i++) {
    if (Math.abs(i) < 4) continue;
    arch(i * 10, -26, -42, 5, 26, i % 3 === 1);
    box(slate, i * 10, -28, -42, 10, 5, 5);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const x = side * (36 + random() * 5), y = random() * 14 - 10;
      if (i > 0) spire(x, y, -32 + 11 * i, 2, 6);
    }
    arch(side * 14.5, -30, 12, 3.5, 37, true);
    // Rows of empty pews and the wall behind the white line.
    for (let i = 0; i < 5; i++) {
      if ((i + side) % 4 === 0) continue;
      box(0x4b352f, side * 4.1, 0.46, -26.4 - i * 1.8, 3, 0.85, 0.45);
      box(0x4b352f, side * 4.1, 0.93, -26.2 - i * 1.8, 3, 0.5, 0.1);
      solid(side * 4.1, 0, -26.4 - i * 1.8, 3, 0.9, 0.5);
    }
  }
  // The line every relief on the walls stops at. Chalk, renewed by hand, long ago.
  box(0xe9e2d2, 0, 0.012, -43.9, 6.2, 0.03, 0.17);
  arch(15, 8, -16.9, 3.4, 5.8);
  arch(-23.5, -12, -35.9, 4.3, 6.7);
  arch(-15, -30, -18, 3.6, 27, true);
  arch(24, 4, 1.65, 3.5, 4, true);
  arch(-24, -4, 1.65, 3.5, 4, true);

  // Few lamps still have oil. The lit ones are the way someone keeps walking.
  const wicks = [];
  function lamp(x, y, z, lit = false) {
    solid(x, y, z, 0.33, 2, 0.33);
    rod(iron, x, y + 0.57, z, 0.16, 1.16, 0.16);
    for (const dy of [0.13, 1.1, 1.73]) rod(brass, x, y + dy, z, 0.49, 0.13, 0.49);
    if (lit) wicks.push([x, y + 1.41, z]);
    if (lit) put(round, light, warm, x, y + 1.41, z, 0.2, 0.4, 0.2);
    else put(round, metal, 0x3a3f49, x, y + 1.41, z, 0.24, 0.47, 0.24);
    for (const angle of [0, pi / 2]) {
      bar(iron, x, y + 1.4, z, 0.03, 0.56, 0.35, 0, angle);
    }
    put(point, metal, iron, x, y + 1.96, z, 0.56, 0.4, 0.56);
    for (const dx of [-0.16, 0.16]) bar(iron, x + dx, y + 1.4, z, 0.045, 0.6, 0.06);
  }

  // Bearing blocks sit outside the openings so the rider can step through.
  bar(iron, -10.1, -3.46, -9.6, 0.33, 9.2, 0.45);
  bar(iron, 9.58, 8.37, -10.18, 0.24, 0.85, 0.28);
  for (const side of [-1, 1]) {
    bar(iron, side * 4.8, 0.5, -7.3, 0.48, 1.56, 0.55);
    bar(brass, side * 6.65, 0.25, -6.8, 3.65, 0.12, 0.12);
    for (let i = 0; i < 22; i++) {
      const z = -6.75 + 0.35 * i;
      put(ring, metal, brass, side * 9.62, 0.67, z, 0.14, 0.21, 0.6, pi / 2, i % 2 ? 0 : pi / 2);
    }
    // Wind-torn standards flank the ironwork.
    const x = side * 6.6;
    rod(iron, x, 2.65, -7.1, 0.16, 5.8, 0.16);
    bar(brass, x, 5.3, -7.1, 1.6, 0.08, 0.09);
    put(point, metal, brass, x, 5.77, -7.1, 0.31, 0.64, 0.31);
    for (let i = -6; i <= 6; i++) {
      const h = 3.55 - Math.abs(i) * 0.12 - random() * 0.26;
      const z = -7 + Math.sin(i * 0.86) * 0.05;
      box(Math.abs(i) === 6 ? brass : 0x274662, x + i * 0.1, 5.28 - h / 2, z, 0.106, h, 0.064);
      box(brass, x + i * 0.1, 5.5 - h, z + 0.04, 0.1, 0.055, 0.035);
    }
    put(ring, metal, brass, x, 4.19, -6.89, 0.45, 0.45, 0.8);
    bar(brass, x, 3.86, -6.88, 0.06, 1.77, 0.04);
    bar(brass, x, 4.19, -6.88, 0.4, 0.4, 0.04, 0, 0, pi / 4);
    // Dwellings clustered around the south landing.
    for (let i = 0; i < 3; i++) {
      const hx = side * (7.5 + 4.5 * i);
      const hz = 18 + (i % 2) * 1.7;
      slab(bone, hx, -12.6, hz, 4.5, 33, 5);
      put(point, plaster, slate, hx, 5.3, hz, 7.3, 3.3, 7.3, 0, pi / 8);
      for (const offset of [-1, 1]) {
        put(block, light, warm, hx + offset, 2.3, hz - 2.51, 0.78, 1.45, 0.08);
        bar(iron, hx + offset, 2.3, hz - 2.6, 0.08, 1.45, 0.08);
        bar(iron, hx + offset, 2.4, hz - 2.6, 0.81, 0.09, 0.08);
      }
    }
  }
  arch(0, -30, 18.8, 4.5, 35);

  // Each tread is sampled at the same slope used by the walker.
  for (const p of paths) {
    if (p.area === 'bridge') continue;
    const width = p.right - p.left, length = p.south - p.north;
    const plaza = p.area === 'square';
    const nx = plaza ? 16 : Math.ceil(width / (p.across ? 0.5 : 1.65));
    const nz = plaza ? 19 : Math.ceil(length / (p.rise && !p.across ? 0.5 : 1.28));
    const dx = width / nx, dz = length / nz;
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        const x = p.left + (i + 0.5) * dx, z = p.north + (j + 0.5) * dz;
        const y = elevation(p, x, z);
        if (plaza && Math.abs(x) < 3.75 && Math.abs(z - 2) < 4) continue;
        const border = i === 0 || i === nx - 1 || j === 0 || j === nz - 1;
        const tint = new T.Color(y < 0 ? 0x989597 : 0xb9b6af).multiplyScalar((border && !p.rise ? 0.68 : 0.86) + random() * 0.32);
        slab(tint, x, y - 0.58, z, dx - 0.009, 1.16, dz - 0.009);
        if (border && !p.rise && random() < 0.52) {
          for (let k = 0; k < 5; k++) {
            put(rock, plaster, k % 2 ? bone : 0x776d69, x + random() - 0.5, y, z + random() - 0.5, 0.15, random() * 0.18, 0.22);
          }
        }
      }
    }
    if (!p.rise) {
      const x = (p.left + p.right) / 2, z = (p.south + p.north) / 2;
      const top = plaza ? -11.2 : p.height - 1;
      solid(x, -34, z, width, 34 + (plaza ? -10 : p.height), length);
      slab(0x978d84, x, top - 17, z, width - 0.35, 34, length - 0.35);
      if (plaza) {
        slab(bone, 7.38, -5.5, z, 5.08, 9, length - 0.15);
        slab(bone, -7.38, -5.5, 0, 5.08, 9, 13.85);
        slab(bone, 0, -5.5, -6, 10, 9, 2);
      } else {
        box(slate, x, p.height - 1, z, width + 0.14, 0.32, length + 0.14);
      }
    } else {
      for (const sign of [-1, 1]) {
        for (let i = 0; i <= 6; i++) {
          const x = p.across ? p.left + i * width / 6 : (sign > 0 ? p.right : p.left);
          const z = p.across ? (sign > 0 ? p.south : p.north) : p.north + i * length / 6;
          const y = elevation(p, x, z);
          bar(iron, x, y + 0.3, z, 0.14, 1.25, 0.14);
          rod(brass, x, y + 0.98, z, 0.2, 0.12, 0.2);
          if (i < 6) {
            const sx = p.across ? width / 6 : 0;
            const sz = p.across ? 0 : length / 6;
            const dy = elevation(p, x + sx, z + sz) - y;
            const span = Math.hypot(sx, sz, dy);
            bar(brass, x + sx / 2, y + 0.8 + dy / 2, z + sz / 2, sx ? span : 0.09, 0.09, sz ? span : 0.09,
              sz ? -Math.atan2(dy, sz) : 0, 0, sx ? Math.atan2(dy, sx) : 0);
          }
        }
      }
    }
  }
  for (const sign of [-1, 1]) {
    for (const z of [-6, -2, 1, 7, 11]) lamp(sign * 9.95, 0, z, z === 1 || z === 7);
    for (const z of [-6.8, 11.7]) lamp(sign * 3.75, 0, z, z > 0);
    for (const z of [-18.6]) lamp(sign * 5.5, 0, z);
    for (const x of [7.1, 19, 26.9]) lamp(sign * x, sign * 8, -16.7, x === 19 || (sign < 0 && x > 20));
    for (const z of [-28.4, -32, -35.6]) lamp(-23.5 + sign * 5.25, -12, z, z === -32);
    for (const z of [-4.5, 9]) {
      box(slate, sign * 10, 0.24, z, 0.27, 0.54, 5.7);
      bar(brass, sign * 10, 0.54, z, 0.32, 0.05, 5.7);
    }
    for (let i = 0; i < 5; i++) {
      bar(brass, sign * (4 + i * 1.25), 0.024, 4, 0.42, 0.025, 0.42, 0, pi / 4);
    }
    rod(iron, -8.5 + sign, -3.5, -9.81, 0.12, 10, 0.12);
  }
  // Buttresses and blind lancets along the southern face of the White Tower.
  for (let i = 0; i < 6; i++) {
    const x = 11 + i * 2.76;
    slab(0x918b86, x, -2.8, -9.63, 0.74, 19.5, 1.08);
    for (const y of [-1.45, 4.36, 6.4]) {
      box(slate, x, y, -9.61, 0.97, 0.28, 1.29);
      bar(brass, x, y + 0.16, -9.61, 0.89, 0.07, 1.27);
    }
    for (let j = 0; j < 2; j++) {
      const px = x + 0.96 + j * 0.81;
      box(0x20232d, px, 1.76, -9.83, 0.59, 6.96, 0.12);
      bar(iron, px, 1.81, -9.69, 0.07, 6.69, 0.1);
      for (const sign of [-1, 1]) {
        slab(bone, px + sign * 0.19, 5.01, -9.66, 0.17, 0.91, 0.2, 0, 0, sign * 0.43);
      }
      for (let k = 0; k < 4; k++) {
        bar(iron, px, 0.1 + k * 1.27, -9.66, 0.75, 0.07, 0.14);
      }
    }
  }
  // A nursery doorway still bears the children's heights.
  for (const x of [22.56, 25.44]) {
    slab(bone, x, 5.52, 1.82, 0.52, 3.24, 0.68);
    solid(x, 4, 1.82, 0.52, 3.24, 0.68);
    for (let j = 0; j < 7; j++) {
      bar(0x392b22, x, 4.68 + j * 0.145, 2.16, 0.18 + (j % 3) * 0.09, 0.029, 0.041);
    }
  }
  slab(bone, 24, 7.15, 1.82, 3.78, 0.43, 0.76);
  solid(24, 6.94, 1.82, 3.78, 0.43, 0.76);

  // Slumped roof ash, chips and fallen copings accumulate along exposed edges.
  const rubble = randomSource(237);
  function scree(x, y, z, scale) {
    for (let j = 0; j < 15; j++) {
      const size = (0.12 + rubble() ** 3 * 0.73) * scale;
      const px = x + (rubble() - 0.5) * scale * 1.54;
      const pz = z + (rubble() - 0.5) * scale * 2.48;
      put(rock, stone, j % 4 ? bone : 0x827b71, px, y, pz,
        size * 1.5, size * 0.68, size * 1.22, 0, rubble() * pi, rubble() * 0.36);
    }
  }
  const link = new T.TorusGeometry(1, 0.165, 5, 12);
  for (const sign of [-1, 1]) {
    for (const z of [-5, -3, 0, 8, 10.8]) scree(sign * 9.4, 0, z, 1.14);
    for (const x of [11, 16, 20, 24.5]) scree(sign * x, sign * 8, -16.45, 0.93);
    for (const z of [-30, -32, -34]) scree(-23.5 + sign * 5, -12, z, 1.35);
    for (const z of [-21, -25]) scree(sign * 5, 0, z, 1.37);
    for (let j = 0; j < 4; j++) {
      const x = sign * (5.24 + j);
      const h = 0.2 + rubble() * 0.96;
      slab(bone, x, h / 2, 11.86, 0.92, h, 0.54, 0, 0, -sign * 0.12);
      solid(x, 0, 11.86, 0.92, h, 0.54);
      scree(x, 0, 11.05, 0.86);
    }
    // Tension chains drape between the stone towers high over the ravine.
    const run = sign > 0 ? 8.66 : 6.66;
    const depth = sign > 0 ? 9.6 : 22.7;
    const span = Math.hypot(run, depth);
    const count = Math.ceil(span / 0.26);
    for (let j = 0; j <= count; j++) {
      const f = j / count;
      const x = sign * (2.94 + run * f);
      const y = 1.64 + 1.6 * f + 8.1 * f * f;
      const z = -7.3 - depth * f;
      const angle = Math.atan2(1.6 + 16.2 * f, span);
      const length = Math.hypot(span, 1.6 + 16.2 * f) / count;
      put(link, metal, iron, x, y, z, length * 0.69, 0.122, 0.18,
        0, sign * Math.atan2(depth, run), sign * angle);
    }
  }
  const glass = roseWindow();
  const stained = new T.MeshBasicMaterial({ map: glass, toneMapped: false, color: 0xc6ced9, side: T.DoubleSide });
  function windowAt(x, y, z, r, horizontal) {
    const mesh = new T.Mesh(new T.CircleGeometry(r, 80), stained);
    mesh.position.set(x, y, z);
    if (horizontal) mesh.rotation.x = -pi / 2;
    scene.add(mesh);
    put(ring, metal, brass, x, y, z, r, r, r * 0.5, mesh.rotation.x);
    return mesh;
  }
  // Paving cut to the round of the window.
  const kerb = new T.Shape([[-4, -4.2], [4, -4.2], [4, 4.2], [-4, 4.2]].map(([x, y]) => new T.Vector2(x, y)));
  kerb.holes.push(new T.Path().absarc(0, 0, 3.62, 0, pi * 2, true));
  const paving = new T.Mesh(new T.ShapeGeometry(kerb, 40).rotateX(-pi / 2), new T.MeshStandardMaterial({ color: 0x4b4648, roughness: 0.95 }));
  paving.position.set(0, 0.004, 2);
  paving.receiveShadow = true;
  scene.add(paving);
  const skylight = windowAt(0, 0.028, 2, 3.65, true);
  skylight.material = stained.clone();
  skylight.material.transparent = true;
  const rose = windowAt(...ROSE, 7.2, false);
  rose.material = stained.clone();
  // The same glass, seen from the plaza over the great door.
  const west = windowAt(0, 21.15, -40.6, 6.1, false);
  west.material = rose.material;
  for (let i = 0; i < 48; i++) {
    const a = i * pi / 24;
    bar(i % 3 ? iron : brass, Math.sin(a) * 4, 0.022, 2 + Math.cos(a) * 4, 0.45, 0.04, 0.28, 0, a);
  }
  for (const x of [-26.95, -20.95]) {
    for (let i = 0; i < 10; i++) {
      const y = -8 - i * 0.36;
      slab(bone, x, y + 0.6, -17.5 - i * 1.1, 0.52, 1.8, 0.92);
      bar(brass, x, y + 1, -17 - i * 1.1, 0.29, 0.22, 0.1);
    }
  }
  const church = cathedral(scene, models, solid);
  const found = relics(scene, models, solid, obstacles);
  flush(scene);
  function group(x, y, z) {
    const obj = new T.Group();
    obj.position.set(x, y, z);
    flush(obj);
    scene.add(obj);
    return obj;
  }
  function wheel(x, y, z, radius) {
    put(ring, metal, brass, 0, 0, 0, radius, radius, radius * 1.8);
    rod(iron, 0, 0, 0, 0.44, 0.52, 0.44, pi / 2);
    for (let i = 0; i < 24; i++) {
      const a = i * pi / 12;
      if (i < 4) bar(iron, 0, 0, 0, radius * 2, 0.11, 0.14, 0, 0, a * 3);
      bar(brass, Math.cos(a) * radius, Math.sin(a) * radius, 0, 0.2, 0.13, 0.22, 0, 0, a);
    }
    return group(x, y, z);
  }
  const gears = {
    lift: wheel(-10.1, 0.74, -9.36, 0.72),
    ladder: wheel(9.58, 8.72, -10, 0.49),
    west: wheel(-4.8, 1.25, -7.15, 1.12),
    east: wheel(4.8, 1.25, -7.15, 1.12),
  };
  // The cut-out on the pin matches the bronze socket on the rest bell.
  bar(0xe3af62, 0, -0.078, 0, 1.9, 0.14, 0.17);
  bar(0xe3af62, -0.25, 0.064, 0, 1.4, 0.14, 0.17);
  bar(0xe3af62, 0.81, 0.064, 0, 0.28, 0.14, 0.17);
  const pin = group(-17, -6.72, -14.02);
  const [restX, restY, restZ] = sites.rest;
  bar(brass, restX, restY + 0.67, restZ + 0.49, 2.65, 0.61, 0.3);
  bar(iron, restX, restY + 0.67, restZ + 0.65, 2, 0.33, 0.05);
  bar(brass, restX + 0.56, restY + 0.8, restZ + 0.69, 0.2, 0.24, 0.12);
  flush(scene);
  for (let i = 0; i < 8; i++) {
    const length = 0.28 + random() * 0.57;
    put(point, metal, 0xb0d6e5, 0.093 * i - 0.32, -length / 2, 0, 0.116, length, 0.17, pi);
  }
  bar(0xa3bbc9, 0, 0, 0, 0.84, 0.21, 0.19);
  const frost = group(16.05, 9.32, -13.41);

  const bells = {};
  const profile = [[0.14,0],[0.48,-0.08],[0.63,-0.26],[0.68,-0.53],[0.78,-1.2],
    [0.92,-1.55],[1.19,-1.8],[1.22,-1.94],[1.05,-1.94],[0.72,-1.48],[0.44,-0.36],[0.14,0]];
  const bellShape = new T.LatheGeometry(profile.map(([x,y]) => new T.Vector2(x,y)), 40);
  for (const id of ['birth', 'rest']) {
    const [x, y, z] = sites[id];
    solid(x, y, z, 3.1, 4.4, 1.7);
    for (const side of [-1, 1]) {
      bar(iron, x + side * 1.32, y + 2.1, z, 0.24, 4.2, 0.54);
      bar(brass, x + side * 1.32, y + 0.26, z, 0.45, 0.52, 0.7);
    }
    bar(iron, x, y + 4.18, z, 3.45, 0.32, 0.5);
    rod(brass, x + 1.05, y + 2.58, z + 0.55, 0.065, 3.25, 0.065);
    put(ring, metal, brass, x + 1.05, y + 0.97, z + 0.55, 0.19, 0.19, 0.85);
    for (const sign of [-1, 1]) {
      bar(brass, x + sign * 1.01, y + 3.81, z, 0.14, 0.91, 0.27, 0, 0, sign * pi / 4);
      for (let j = 0; j < 4; j++) {
        rod(brass, x + sign * 1.32, y + 1 + j * 0.94, z + 0.3, 0.1, 0.12, 0.1, pi / 2);
      }
    }
    flush(scene);
    gears[id] = wheel(x, y + 4.26, z - 0.45, 0.63);
    put(bellShape, metal, id === 'birth' ? 0xe6bd76 : 0xb78558, 0, -0.25, 0, 1, 1, 1);
    for (const [r, dy] of [[0.63,-0.6],[0.74,-1.24],[0.79,-1.5],[1.2,-2.12]]) {
      put(ring, metal, 0xe9c48a, 0, dy, 0, r, r, r, pi / 2);
    }
    bells[id] = group(x, y + 4, z);
    rod(brass, 0, -1.3, 0, 0.12, 2.55, 0.12);
    put(rock, metal, brass, 0, -2.64, 0, 0.42, 0.48, 0.42);
    bells[id].clapper = group(x, y + 4, z);
  }

  for (let i = 0; i < 20; i++) {
    box(i % 2 ? 0x825743 : 0x93654c, 0, -0.19, -0.25 - i / 2, 5, 0.37, 0.485);
  }
  for (const x of [-2.35, -1.9, 1.9, 2.35]) {
    bar(iron, x, -0.15, -5, 0.17, 0.36, 10);
    for (let i = 0; i < 10; i++) rod(brass, x, 0.05, -0.5 - i, 0.1, 0.07, 0.1);
  }
  // Shallow inlay on the walking side faces the plaza until the bridge lands.
  for (const angle of [-pi / 4, pi / 4]) bar(iron, 0, 0.004, -5, 0.21, 0.04, 5.6, 0, angle);
  for (const z of [-0.5, -2.5, -7.5, -9.5]) {
    bar(iron, 0, 0.014, z, 5, 0.041, 0.28);
    for (let j = -3; j <= 3; j++) rod(brass, j * 0.72, 0.04, z, 0.12, 0.03, 0.12);
  }
  put(ring, metal, brass, 0, 0.024, -5, 1.61, 1.61, 0.83, pi / 2);
  put(ring, metal, brass, 0, 0.024, -5, 0.87, 0.87, 0.83, pi / 2);
  for (let i = 0; i < 12; i++) {
    const angle = i * pi / 6;
    bar(brass, Math.cos(angle) * 1.26, 0.025, -5 + Math.sin(angle) * 1.26, 0.7, 0.034, 0.09, 0, -angle);
  }
  const bridge = group(0, 0, -7);
  const bolts = [];
  for (const sign of [-1, 1]) {
    bar(iron, sign * 2.95, 0.93, -7.1, 0.8, 2.4, 0.85);
    put(point, metal, brass, sign * 2.95, 2.5, -7.1, 1.04, 0.95, 1.04);
    flush(scene);
    bar(brass, 0, 0, 0, 2.3, 0.32, 0.34);
    bolts.push(group(sign * 2.2, 1.64, -6.66));
  }
  for (const x of [-0.63, 0.63]) bar(iron, x, -4, 1.5, 0.13, 8.54, 0.13, -Math.atan(3 / 8));
  for (let i = 0; i < 20; i++) bar(brass, 0, -0.4 * i, 0.15 * i, 1.35, 0.09, 0.14);
  const ladder = group(8.5, 8, -10);
  box(0x75523e, 0, -0.15, 0, 2.16, 0.3, 3);
  for (const x of [-0.97, 0.97]) bar(brass, x, 0.02, 0, 0.16, 0.07, 3);
  const lift = group(-8.5, -8, -8.5);
  for (let i = 0; i < 4; i++) bar(i === 0 ? brass : iron, 0, i * 0.26, 0, 0.72, 0.24, 0.51);
  const counterweight = group(-10.82, -1, -9.36);
  const cable = new T.Mesh(new T.CylinderGeometry(0.047, 0.047, 1, 8), metal);
  cable.position.set(-10.82, 0, -9.36);
  scene.add(cable);

  // A pinprick of light over anything worth stopping for. No arrows, no labels.
  const markerMaterial = new T.SpriteMaterial({
    map: canvasMap(64, g => {
      const glow = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      for (const [stop, tone] of [[0, '#fffbe8ff'], [0.1, '#ffe9b8dd'], [0.3, '#f5c06a4a'], [1, '#e0902000']]) glow.addColorStop(stop, tone);
      g.fillStyle = glow;
      g.fillRect(0, 0, 64, 64);
    }), depthWrite: false, transparent: true, blending: T.AdditiveBlending,
  });
  const markers = [];
  for (const id of ['ladder', 'lift', 'pin', 'birth', 'rest', 'lookUp', 'mason', 'name', 'number', 'tracks', 'edict', 'barefoot', 'heights', 'slit', 'watch', 'page', 'door']) {
    const [x, y, z] = sites[id];
    const sprite = new T.Sprite(markerMaterial);
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(0.5);
    markers.push({ id, sprite, top: y + ({ pin: 1.35, door: 1.5, birth: 2.3, rest: 1.9, lookUp: 1.2, tracks: 0.4, barefoot: 0.75, heights: 0.9, slit: 1.6, page: 1.5 }[id] ?? 1.95) });
    scene.add(sprite);
  }
  const oven = { x: -2.1, y: 2.02, z: 22.5, size: 0.8 };
  const hearths = Object.entries(fires).map(([id, { at: [x, y, z], flag }]) => ({ id, flag, x, y: y + 0.72, z, size: 0.95 }));
  const flame = flames(scene, [oven, ...hearths, ...wicks.map(([x, y, z]) => ({ x, y: y - 0.12, z, size: 0.2 })),
    ...Array.from({ length: church.candles.length / 3 }, (_, i) => ({ x: church.candles[i * 3], y: church.candles[i * 3 + 1] - 0.05, z: church.candles[i * 3 + 2], size: 0.13 }))]);
  const beams = shafts(scene, [
    { from: [ROSE[0], ROSE[1], ROSE[2] + 1], to: [0, -3, -47], r: 6.6, color: 0x4f86d6, power: 0.24 },
    { from: [3, 25, -58], to: [-1.5, 0, -52], r: 3.2, color: 0xc4463c, power: 0.2 },
    { from: [-4, 25, -70], to: [-7.5, 0, -64], r: 2.4, color: 0xc4463c, power: 0.16 },
    { from: [0, -0.9, 2], to: [0, -10, 2.6], r: 3.4, color: 0x5d92d8, power: 0.2 },
    { from: [1.5, 12.5, -30.4], to: [-1, 0, -27.6], r: 1.7, color: 0xb8443a, power: 0.2 },
  ]);
  const veil = ashVeil(scene, [0, 0, -43.35], 6.6, 7.2);
  const lights = [
    { ...oven, z: 21.9, power: 16, range: 9, color: 0xff8c39, fire: true },
    { x: 0, y: -5.3, z: 2, power: 64, range: 11, color: 0x629edf, decay: 1.45 },
    { x: -20, y: 9.5, z: -24, power: 26, range: 24, color: 0xb9a08c, decay: 1.5 },
    { x: 0, y: 9.5, z: -76, power: 520, range: 46, color: 0x5c93e6, decay: 1.6 },
    { x: 5, y: 1.4, z: -77.6, power: 15, range: 15, color: 0xff9c4a, fire: true },
    { x: -5, y: 1.4, z: -77.6, power: 15, range: 15, color: 0xff9c4a, fire: true },
    { x: 0, y: 13, z: -36.5, power: 60, range: 26, color: 0x5c86c4, decay: 1.5 },
    ...wicks.map(([x, y, z]) => ({ x, y: y + 0.1, z, power: 7, range: 8, color: 0xffa652, fire: true })),
    ...hearths.map(h => ({ x: h.x, y: h.y + 0.5, z: h.z, power: 26, range: 15, color: 0xff8638, fire: true, on: () => !h.flag || h.lit })),
  ];
  const pool = lightPool(scene, lights, matchMedia('(any-pointer: coarse)').matches ? 3 : 5);
  const torch = new T.PointLight(0xffb070, 3, 7, 1.6);
  scene.add(torch);

  flush(scene);
  const quarters = models.settle(scene);
  function animate(time, dt, player, state, area, hideMarkers, dawn = 0) {
    // Ash hangs in the doorway all night: neither side can see the other.
    const past = player.z < -45.5, open = state.f068_mourner_defeated;
    quarters.hall.visible = open || player.z < -12;
    quarters.town.visible = quarters.under.visible = open || !past;
    hearth(state.f068_lorn);
    const available = prompts(state);
    markerMaterial.opacity = (0.8 + 0.2 * Math.sin(time * 2.1)) * (1 - dawn * 0.4);
    for (const { id, sprite, top } of markers) {
      sprite.position.y = top;
      const d = sprite.position.distanceTo(player);
      sprite.visible = !hideMarkers && d < 11 && !!available[id] && Math.abs(top - player.y) < 5 &&
        (id !== 'tracks' || (state.f068_hound_cleared && area !== 'nave')) &&
        !(id === 'birth' && state.f068_birth_rung) && !(id === 'rest' && state.f068_rest_rung);
    }
    counterweight.position.y = -9.35 - lift.position.y;
    cable.scale.y = -counterweight.position.y;
    cable.position.y = 0.74 + counterweight.position.y / 2;
    hearths.forEach((h, i) => {
      h.lit = !h.flag || state[h.flag];
      flame.size(i + 1, h.lit ? h.size : 0);
    });
    flame.update(time);
    beams.update(time);
    beams.meshes.forEach(({ mesh, strength, tint }, i) => {
      // Moon red and glass blue by night. Morning comes through the same holes.
      const base = [0.24, 0.2, 0.16, 0.2, 0.2][i];
      strength.value = base * (1 + dawn * (i ? 0.7 : 2.1));
      tint.value.set([0x4f86d6, 0xc4463c, 0xc4463c, 0x5d92d8, 0xb8443a][i]).lerp(morning, dawn * 0.92);
      mesh.visible = i === 3 ? area === 'nave' : i === 4 ? area === 'hall' : area === 'sanctum' || area === 'hall';
    });
    glassTint.set(0x8ea6c8).multiplyScalar(0.95).lerp(noon, dawn * 0.8);
    rose.material.color.copy(glassTint);
    lights[3].color = dawn > 0.5 ? 0xffc890 : 0x5c93e6;
    pool.update(time, dt, player);
    const depth = T.MathUtils.smoothstep(-player.y, 0, 10);
    const flicker = 0.94 + 0.04 * Math.sin(time * 7) + 0.03 * Math.sin(time * 13);
    torch.position.copy(player);
    torch.position.y += 1.9;
    torch.intensity = (1.7 + depth * 4.4) * flicker * (1 - dawn * (1 - depth) * 0.8);
    found.update(time, dt, state, player);
  }
  const morning = new T.Color(0xffd9a0), noon = new T.Color(1.9, 1.62, 1.25), glassTint = new T.Color();
  return { animate, veil, bridge, bolts, ladder, lift, pin, frost, bells, gears, obstacles, skylight, church, found, hall: HALL };
}
