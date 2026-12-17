// Dolvarren · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { paths, elevation, sites } from './routes.js';
import { canvasMap, randomSource, stoneSurface, roseWindow, skyMap } from './materials.js';

const pi = Math.PI;
const iron = 0x434552, brass = 0xb87937, bone = 0xe1d4bf, slate = 0x51586a;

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
  function flush(parent) {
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
  return { put, flush, block, round, point, ring, rock, metal, stone, plaster, light };
}

export function buildWorld(scene) {
  const random = randomSource(681);
  const { put, flush, block, round, point, ring, rock, stone, plaster, metal, light } = kit();
  const box = (...args) => put(block, plaster, ...args);
  const bar = (...args) => put(block, metal, ...args);
  const slab = (...args) => put(block, stone, ...args);
  const rod = (...args) => put(round, metal, ...args);
  const warm = 0xffd585;
  const obstacles = [];
  function solid(x, y, z, w, h, d) {
    obstacles.push(new T.Box3().setFromCenterAndSize(
      new T.Vector3(x, y + h / 2, z), new T.Vector3(w, h, d)));
  }
  const sky = new T.Mesh(new T.SphereGeometry(200, 40, 32),
    new T.MeshBasicMaterial({ map: skyMap(), side: T.BackSide, fog: false, depthWrite: false }));
  scene.add(sky);
  scene.background = new T.Color(0x965e62);
  scene.fog = new T.FogExp2(0xb38483, 0.026);
  const sun = new T.DirectionalLight(0xffd09d, 3.1);
  sun.position.set(-29, 32, -29);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 0.1, far: 125 });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.03;
  sun.shadow.bias = -0.00025;
  scene.add(sun, new T.HemisphereLight(0xd6e0ff, 0xaa8186, 2.05));
  const disc = new T.Mesh(new T.CircleGeometry(9, 64),
    new T.MeshBasicMaterial({ color: 0xffe1ae, fog: false, toneMapped: false }));
  disc.position.set(-45, 14, -145);
  scene.add(disc);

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
      put(block, light, j % 3 ? 0xb07350 : warm, px, y - 3, pz, r * 0.14, 2.7, 0.24, 0, a);
      put(point, plaster, slate, px, y + 1.4, pz, r * 0.55, 3.2, r * 0.55);
    }
  }

  for (let i = 0; i < 75; i++) {
    const a = i * 2.4;
    const radius = 47 + random() * 57;
    spire(Math.sin(a) * radius, random() * 23 - 8, Math.cos(a) * radius, 1.4 + random() * 4, 4 + random() * 14);
  }
  for (let i = -5; i <= 5; i++) {
    arch(i * 10, -26, -42, 5, 26, i % 3 === 1);
    box(slate, i * 10, -28, -42, 10, 5, 5);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      spire(side * (34 + random() * 5), random() * 14 - 10, -32 + 11 * i, 2, 6);
    }
    arch(side * 14.5, -30, 12, 3.5, 37, true);
    arch(side * 5, -30, -30, 4.6, 42);
    spire(side * 7.8, 9, -26, 1.6, 9);
    // Rows of empty pews and the wall behind the white line.
    for (let i = 0; i < 5; i++) {
      box(0x613f36, side * 4, 0.46, -27.8 - i * 1.8, 3.4, 0.85, 0.45);
    }
  }
  slab(bone, 0, -0.5, -33, 13, 0.94, 12);
  arch(0, 0, -26.7, 3.8, 6);
  arch(0, 0, -17.9, 5.7, 4.2);
  put(block, light, 0xffebc6, 0, 0.045, -25, 11.6, 0.035, 0.11);
  arch(15, 8, -16.9, 3.4, 5.8);
  arch(-23.5, -12, -35.9, 4.3, 6.7);
  arch(-15, -30, -18, 3.6, 27, true);
  arch(24, 4, 1.65, 3.5, 4, true);
  arch(-24, -4, 1.65, 3.5, 4, true);

  function lamp(x, y, z) {
    solid(x, y, z, 0.33, 2, 0.33);
    rod(iron, x, y + 0.57, z, 0.16, 1.16, 0.16);
    for (const dy of [0.13, 1.1, 1.73]) rod(brass, x, y + dy, z, 0.49, 0.13, 0.49);
    put(round, light, warm, x, y + 1.41, z, 0.32, 0.56, 0.32);
    put(point, metal, iron, x, y + 1.96, z, 0.56, 0.4, 0.56);
    for (const dx of [-0.16, 0.16]) bar(iron, x + dx, y + 1.4, z, 0.045, 0.6, 0.06);
  }

  function wheel(x, y, z, radius) {
    put(ring, metal, brass, x, y, z, radius, radius, radius * 1.8);
    rod(iron, x, y, z, 0.52, 0.5, 0.52, pi / 2);
    for (let i = 0; i < 24; i++) {
      const a = i * pi / 12;
      if (i < 4) bar(iron, x, y, z, radius * 2, 0.11, 0.14, 0, 0, a * 3);
      bar(brass, x + Math.cos(a) * radius, y + Math.sin(a) * radius, z, 0.2, 0.13, 0.22, 0, 0, a);
    }
  }
  // A winch at each landing and a pair of transmission wheels at the bridge.
  wheel(-8.5, -6.48, -10.28, 0.82);
  wheel(8.5, 8.66, -10.18, 0.49);
  for (const side of [-1, 1]) {
    wheel(side * 4.8, 1.25, -7.15, 1.12);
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
    const nx = p.across ? 22 : Math.ceil(width / 1.65);
    const nz = p.rise && !p.across ? Math.ceil(length * 2) : Math.ceil(length / 1.28);
    const dx = width / nx, dz = length / nz;
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        const x = p.left + (i + 0.5) * dx, z = p.north + (j + 0.5) * dz;
        const y = elevation(p, x, z);
        if (p.area === 'square' && Math.abs(x) < 3.06 && Math.abs(z - 2) < 2.4) continue;
        const border = i === 0 || i === nx - 1 || j === 0 || j === nz - 1;
        const tint = new T.Color(y < 0 ? 0x9994a2 : 0xd5cfc8).multiplyScalar((border && !p.rise ? 0.72 : 0.94) + random() * 0.25);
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
      const top = p.area === 'square' ? -10 : p.height - 1;
      solid(x, -34, z, width, 34 + p.height, length);
      slab(0x978d84, x, top - 17, z, width - 0.35, 34, length - 0.35);
      if (p.area === 'square') {
        for (const sign of [-1, 1]) {
          slab(bone, sign * 7, -5.5, z, 5.9, 9.2, length - 0.15);
          slab(bone, 0, -5.5, z + sign * 7.6, 8.3, 9.2, 3.7);
          for (let j = 0; j < 7; j++) {
            box(0x704737, sign * 1.86, -9.1, -2.4 + j * 1.38, 2.65, 1.8, 0.43);
            box(0xa97850, sign * 1.86, -8.68, -2.85 + j * 1.38, 2.65, 0.16, 0.65);
          }
        }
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
    for (const z of [-6, -2, 1, 7, 11]) lamp(sign * 9.95, 0, z);
    for (const z of [-6.8, 11.7]) lamp(sign * 3.75, 0, z);
    for (const z of [-18, -24]) lamp(sign * 5.85, 0, z);
    for (const x of [7.1, 19, 26.9]) lamp(sign * x, sign * 8, -16.7);
    for (const z of [-28.4, -32, -35.6]) lamp(-23.5 + sign * 5.25, -12, z);
    for (const z of [-4.5, 9]) {
      box(slate, sign * 10, 0.24, z, 0.27, 0.54, 5.7);
      bar(brass, sign * 10, 0.54, z, 0.32, 0.05, 5.7);
    }
    for (let i = 0; i < 5; i++) {
      bar(brass, sign * (4 + i * 1.25), 0.024, 4, 0.42, 0.025, 0.42, 0, pi / 4);
    }
    // Name tablets along the shaft, progressively shortened toward its base.
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 4; col++) {
        const z = -9.7 + col * 0.78;
        const y = row * 1.34 - 7.34;
        slab(bone, -8.5 + sign * 1.27, y, z, 0.28, 1.26, 0.73);
        for (let k = 0; k <= row; k++) {
          bar(iron, -8.5 + sign * 1.12, y + 0.33 - k * 0.12, z, 0.025, 0.04, 0.48 - random() * 0.25);
        }
      }
    }
    rod(iron, -8.5 + sign, -3.5, -8.5, 0.12, 10, 0.12);
  }
  const glass = roseWindow();
  const stained = new T.MeshBasicMaterial({ map: glass, toneMapped: false });
  function windowAt(x, y, z, r, horizontal) {
    const mesh = new T.Mesh(new T.CircleGeometry(r, 80), stained);
    mesh.position.set(x, y, z);
    if (horizontal) mesh.rotation.x = -pi / 2;
    scene.add(mesh);
    put(ring, metal, brass, x, y, z, r, r, r * 0.5, mesh.rotation.x);
    return mesh;
  }
  const skylight = windowAt(0, 0.028, 2, 3.65, true);
  skylight.material = stained.clone();
  skylight.material.transparent = true;
  windowAt(0, 6, -27, 3.2, false);
  for (let i = 0; i < 48; i++) {
    const a = i * pi / 24;
    bar(i % 3 ? iron : brass, Math.sin(a) * 4, 0.022, 2 + Math.cos(a) * 4, 0.45, 0.04, 0.28, 0, a);
  }
  // Frozen door and its removable bronze cross-pin.
  solid(-17, -8, -14.2, 1.8, 2.9, 0.64);
  for (const sign of [-1, 1]) {
    slab(bone, -17 + sign * 1.17, -6.4, -14.3, 0.5, 3.2, 0.64);
    solid(-17 + sign * 1.17, -8, -14.3, 0.5, 3.2, 0.64);
    for (let i = 0; i < 5; i++) {
      slab(bone, -17 + sign * (2 + i * 0.59), -6.45, -17.12, 0.55, 3.1, 0.75);
      for (let j = 0; j < 8; j++) {
        bar(iron, -17 + sign * (2 + i * 0.59), -5.3 - j * 0.23, -16.72, 0.32 * random() + 0.11, 0.05, 0.06);
      }
    }
  }
  slab(bone, -17, -4.83, -14.3, 3.2, 0.4, 0.84);
  slab(bone, -17, -6.55, -14.35, 1.8, 2.9, 0.45);
  for (let i = -3; i <= 3; i++) box(0x573c37, -17 + i * 0.2, -6.67, -14.08, 0.19, 2.6, 0.16);
  for (const dy of [0.34, 2.2]) bar(iron, -17, -8 + dy, -13.96, 1.55, 0.14, 0.13);
  for (const x of [-26.95, -20.95]) {
    for (let i = 0; i < 10; i++) {
      const y = -8 - i * 0.36;
      slab(bone, x, y + 0.6, -17.5 - i * 1.1, 0.52, 1.8, 0.92);
      bar(brass, x, y + 1, -17 - i * 1.1, 0.29, 0.22, 0.1);
    }
  }
  flush(scene);
  function group(x, y, z) {
    const obj = new T.Group();
    obj.position.set(x, y, z);
    flush(obj);
    scene.add(obj);
    return obj;
  }
  bar(0xe3af62, 0, 0, 0, 1.9, 0.16, 0.14);
  bar(brass, 0.58, 0.12, 0, 0.14, 0.25, 0.25);
  const pin = group(-17, -6.72, -13.8);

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
    wheel(x, y + 4.26, z - 0.45, 0.63);
    flush(scene);
    put(bellShape, metal, id === 'birth' ? 0xe6bd76 : 0xb78558, 0, -0.25, 0, 1, 1, 1);
    for (const [r, dy] of [[0.63,-0.6],[0.74,-1.24],[0.79,-1.5],[1.2,-2.12]]) {
      put(ring, metal, 0xe9c48a, 0, dy, 0, r, r, r, pi / 2);
    }
    rod(brass, 0, -1.3, 0, 0.12, 2.55, 0.12);
    put(rock, metal, brass, 0, -2.64, 0, 0.42, 0.48, 0.42);
    bells[id] = group(x, y + 4, z);
  }

  for (let i = 0; i < 20; i++) {
    box(i % 2 ? 0x825743 : 0x93654c, 0, -0.19, -0.25 - i / 2, 5, 0.37, 0.485);
  }
  for (const x of [-2.35, -1.9, 1.9, 2.35]) {
    bar(iron, x, -0.15, -5, 0.17, 0.36, 10);
    for (let i = 0; i < 10; i++) rod(brass, x, 0.05, -0.5 - i, 0.1, 0.07, 0.1);
  }
  for (const angle of [-pi / 4, pi / 4]) bar(brass, 0, -0.4, -5, 0.28, 0.1, 5.6, 0, angle);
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

  const markerMaterial = new T.SpriteMaterial({
    map: canvasMap(96, g => {
      g.translate(48, 48);
      g.rotate(pi / 4);
      g.fillStyle = '#1c2230da';
      g.fillRect(-28, -28, 56, 56);
      g.strokeStyle = '#ffe2a2';
      g.lineWidth = 4;
      g.strokeRect(-25, -25, 50, 50);
      g.fillStyle = '#ffdf96';
      g.fillRect(-10, -10, 20, 20);
    }),
    depthWrite: false, toneMapped: false,
  });
  const markers = [];
  for (const id of ['ladder', 'lift', 'pin', 'birth', 'rest', 'line']) {
    const [x, y, z] = sites[id];
    const sprite = new T.Sprite(markerMaterial);
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(0.72);
    markers.push({ id, sprite, top: y + ({ pin: 3.95, birth: 5.65, rest: 5.65 }[id] ?? 2.1) });
    scene.add(sprite);
  }

  const flakes = new T.BufferGeometry();
  const coords = new Float32Array(1300 * 3);
  for (let i = 0; i < coords.length; i++) coords[i] = random() * 40 - 20;
  flakes.setAttribute('position', new T.BufferAttribute(coords, 3));
  const snow = new T.Points(flakes, new T.PointsMaterial({ color: 0xffebcc, size: 0.051, transparent: true, opacity: 0.78, depthWrite: false }));
  scene.add(snow);
  const glow = canvasMap(64, (g) => {
    const gradient = g.createRadialGradient(32,32,0,32,32,32);
    gradient.addColorStop(0, '#ffcd79dd');
    gradient.addColorStop(0.32, '#ff952c55');
    gradient.addColorStop(1, '#ff802000');
    g.fillStyle = gradient;
    g.fillRect(0,0,64,64);
  });
  const halos = new T.BufferGeometry();
  const lamps = [];
  scene.traverse(obj => {
    if (!obj.isInstancedMesh || obj.material !== light || obj.geometry !== round) return;
    const matrix = new T.Matrix4();
    for (let i = 0; i < obj.count; i++) {
      obj.getMatrixAt(i, matrix);
      lamps.push(...matrix.elements.slice(12,15));
    }
  });
  halos.setAttribute('position', new T.Float32BufferAttribute(lamps, 3));
  scene.add(new T.Points(halos, new T.PointsMaterial({ size: 3, map: glow, transparent: true, depthWrite: false, blending: T.AdditiveBlending })));

  function animate(time, dt, player, state) {
    for (const { id, sprite, top } of markers) {
      sprite.position.y = top + 0.11 * Math.sin(time * 2.3);
      sprite.visible = sprite.position.distanceTo(player) < 19 &&
        !(id === 'pin' && state.f068_pin !== '門栓') &&
        !(id === 'birth' && state.f068_birth_rung) &&
        !(id === 'rest' && state.f068_rest_rung) &&
        !(id === 'line' && state.reached);
    }
    sky.position.copy(player);
    snow.position.copy(player);
    const wind = 1.3 + 0.7 * Math.sin(time * 0.8);
    for (let i = 0; i < coords.length; i += 3) {
      coords[i] += dt * wind;
      coords[i+1] -= dt * (0.55 + (i % 7) * 0.13);
      coords[i+2] += dt * wind * 0.35;
      if (coords[i] > 20) coords[i] -= 40;
      if (coords[i+1] < -20) coords[i+1] += 40;
      if (coords[i+2] > 20) coords[i+2] -= 40;
    }
    flakes.attributes.position.needsUpdate = true;
    const depth = T.MathUtils.smoothstep(-player.y, 0, 10);
    scene.fog.color.set(0xb38483).lerp(new T.Color(0x343b56), depth);
    scene.fog.density = 0.026 + depth * 0.024;
    sun.intensity = 3.1 - depth * 2;
  }
  return { animate, bridge, bolts, ladder, lift, pin, bells, sun, obstacles, skylight };
}
