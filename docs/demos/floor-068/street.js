// Old Well Street and Ember Settlement · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { canvasMap, randomSource } from './materials.js';
import { sites, t } from './routes.js';

const brass = 0xa77842, timber = 0x6c4733, limestone = 0xb8aba0, slate = 0x414350;
const pi = Math.PI;

export function granary(kit) {
  const { put, block, stone, metal, round, plaster, light, rock, ring } = kit;
  const random = randomSource(482);
  // Beyond the broken landing, a seized hoist still spans the grain chute.
  for (const side of [-1, 1]) {
    const x = -24 + side * 5.4;
    put(block, stone, limestone, x, -14.6, 31, 3.8, 33, 6);
    for (const y of [-11, -5.6, -0.2, 1.9]) {
      put(block, stone, slate, x, y, 31, 4.04, 0.33, 6.57);
    }
    for (let j = 0; j < 8; j++) {
      const h = 0.5 + random() * 3;
      put(block, stone, limestone, x - 1.66 + j * 0.47, 1.9 + h/2, 28.44, 0.45, h, 0.78);
      put(block, plaster, timber, -24 + side * 2.65, -2.4 - j * 0.84, 29.5, 0.26, 0.76, 1.4);
    }
    put(block, plaster, timber, x, -3.9, 27.86, 0.53, 11.5, 0.43);
    put(block, plaster, timber, x - side * 1.26, -4.21, 27.74, 0.32, 6.8, 0.36, 0, 0, side * 0.52);
  }
  put(block, plaster, timber, -24, -1.53, 27.96, 13.2, 0.65, 0.48);
  for (const r of [0.74, 3.02, 3.42]) put(ring, metal, brass, -24, -1.53, 27.58, r, r, 5.6);
  put(round, metal, slate, -24, -1.53, 27.44, 1.08, 2.73, 1.08, pi/2);
  for (let j = 0; j < 32; j++) {
    const a = j * pi / 16;
    if (j % 4 === 0) put(block, plaster, timber, -24 + 1.87 * Math.cos(a), -1.53 + 1.87 * Math.sin(a),
      27.58, 2.96, 0.21, 0.33, 0, 0, a);
    if (j >= 18 && j <= 22) continue;
    put(block, metal, slate, -24 + 3.61 * Math.cos(a), -1.53 + 3.61 * Math.sin(a),
      27.58, 0.59, 0.3, 0.36, 0, 0, a);
  }
  // The millstone and its bronze dressing grooves sit flush with the paving.
  for (const r of [1.28, 3.71, 3.89]) {
    put(ring, metal, r < 2 ? brass : 0x695244, -24, -3.991, 16, r, r, 0.39, pi/2);
  }
  for (let j = 0; j < 16; j++) {
    const a = j * pi / 8;
    put(block, metal, 0x665853, -24 + Math.sin(a) * 2.49, -3.994, 16 + Math.cos(a) * 2.49,
      0.079, 0.018, 2.31, 0, a + 0.2);
  }
  put(block, metal, brass, -24, -3.984, 11, 5.96, 0.034, 0.16);
  for (let i = 0; i < 9; i++) {
    put(block, stone, limestone, -28.41 + i * 1.1, -4.04, 21.26, 1.08, 0.73, 0.6);
  }
  for (const side of [-1, 1]) {
    const x = -24 + side * 4.01;
    // Broken bins, their last sacks and an open loading bay.
    for (let i = 0; i < 9; i++) {
      const h = 0.5 + random() * 0.86;
      put(block, stone, limestone, -24 + side * 5.21, -4.21 + h/2, 11.46 + i * 1.1, 0.5, h, 1.08);
    }
    for (let j = 0; j < 6; j++) {
      put(block, plaster, timber, x, -3.84 + j * 0.29, 10.73, 1.96, 0.265, 0.19);
    }
    for (const end of [-1, 1]) {
      put(block, plaster, 0x432f26, x + end * 0.91, -2.72, 10.71, 0.21, 2.85, 0.35);
      put(block, metal, brass, x + end * 0.91, -1.47, 10.71, 0.24, 0.14, 0.4);
    }
    put(block, plaster, timber, x, -3.14, 10.87, 0.17, 2.47, 0.12, 0, 0, side * 0.81);
    for (let i = 0; i < 4; i++) {
      put(rock, plaster, 0xb3a287, x + (i - 2) * 0.38, -2.29, 10.58, 0.69, 0.99, 0.68, 0, 0, i * 0.3);
    }
    for (const z of [11.44, 20.41]) {
      const lx = -24 + side * 5.16;
      put(round, metal, slate, lx, -3.24, z, 0.21, 1.58, 0.21);
      put(round, light, 0xfeb562, lx, -2.29, z, 0.35, 0.51, 0.35);
      for (const h of [-2.61,-1.98]) put(round, metal, brass, lx,h,z,0.49,0.14,0.49);
    }
  }
  for (let i = 0; i < 140; i++) {
    const f = random();
    put(rock, plaster, i % 2 ? 0xd6b869 : 0x928061, -27.64 + f * 4 + (random() - 0.5) * 1.7,
      -3.976, 11.2 + f * 5.8 + random(), 0.063, 0.038, 0.085, 0, random() * pi);
  }
  // Paired wooden soles near the torn sack and paw prints at the sill.
  for (const s of [-1, 1]) {
    put(rock, plaster, 0xab7142, -27.43 + s * 0.105, -3.93, 11.41, 0.2, 0.11, 0.37, 0, -0.27);
    put(block, metal, 0x543c29, -27.41 + s * 0.105, -3.866, 11.34, 0.15, 0.04, 0.084, 0, -0.27);
  }
  for (let i = 0; i < 15; i++) {
    const x = -23.75 + Math.sin(i * 0.57) * 0.64 + (i % 2) * 0.25;
    const z = 6.08 + i * 0.57;
    put(round, plaster, 0x322d2c, x, -3.983, z, 0.185, 0.02, 0.16);
    for (let j = -1; j <= 1; j++) {
      put(round, plaster, 0x392f2b, x + j * 0.072, -3.983, z + 0.12 - Math.abs(j) * 0.03, 0.067, 0.02, 0.076);
    }
  }
}

export function settlement(scene, kit, solid) {
  const { put, block, stone, metal, round, plaster, light, rock, ring } = kit;
  const dome = new T.SphereGeometry(0.5, 16, 10);
  const cloth = new T.CylinderGeometry(0.28, 0.5, 1, 12);
  function resident(id, robe, scarf) {
    const [x, y, z] = sites[id];
    solid(x, y, z, 0.58, 1.84, 0.52);
    const ellipsoid = (color, dx, dy, dz, w, h, d, rz = 0) =>
      put(dome, plaster, color, x + dx, y + dy, z + dz, w, h, d, 0, 0, rz);
    for (const s of [-1, 1]) {
      ellipsoid(0x3c2d25, s * 0.14, 0.24, -0.035, 0.23, 0.48, 0.32);
      ellipsoid(robe, s * 0.275, 1.13, -0.04, 0.26, 0.53, 0.25, s * 0.27);
      ellipsoid(scarf, s * 0.315, 0.98, -0.181, 0.184, 0.21, 0.36);
      ellipsoid(0xb47854, s * 0.302, 1, -0.355, 0.156, 0.17, 0.16);
    }
    put(cloth, plaster, robe, x, y + 0.82, z, 0.86, 1.14, 0.68);
    ellipsoid(robe, 0, 1.17, 0, 0.68, 0.49, 0.42);
    put(round, plaster, 0x493428, x, y + 0.986, z, 0.66, 0.096, 0.5);
    ellipsoid(scarf, 0, 1.39, 0, 0.64, 0.23, 0.53);
    ellipsoid(0xbc8563, 0, 1.603, -0.019, 0.414, 0.48, 0.417);
    ellipsoid(0xa3684f, 0, 1.566, -0.226, 0.045, 0.066, 0.053);
    ellipsoid(scarf, 0, 1.745, 0.036, 0.471, 0.33, 0.509);
    for (const s of [-1, 1]) {
      ellipsoid(0x352a27, s * 0.079, 1.614, -0.211, 0.031, 0.036, 0.029);
      ellipsoid(0x59362b, s * 0.078, 1.665, -0.207, 0.069, 0.012, 0.023, s * 0.16);
      ellipsoid(id === 'oven' ? 0x4a3027 : 0x9a9086, s * 0.187, 1.609, -0.034, 0.075, 0.275, 0.215);
    }
    if (id === 'oven') {
      put(block, plaster, 0xc09b72, x, y + 0.844, z - 0.263, 0.438, 0.7, 0.041, 0.115);
      for (const s of [-1, 1]) {
        put(block, plaster, 0xb78c64, x + s * 0.145, y + 1.236, z - 0.195, 0.054, 0.21, 0.032, 0.23);
        ellipsoid(0x8f5634, s * 0.145, 1.15, -0.25, 0.034, 0.034, 0.024);
      }
      ellipsoid(0x794336, 0, 1.512, -0.214, 0.058, 0.01, 0.018);
      ellipsoid(scarf, 0, 1.812, 0.156, 0.31, 0.223, 0.32);
    } else {
      ellipsoid(0xb4aa9a, 0, 1.475, -0.135, 0.354, 0.297, 0.238);
      for (const s of [-1, 1]) {
        put(ring, metal, brass, x + s * 0.083, y + 1.604, z - 0.236, 0.071, 0.062, 0.11);
        ellipsoid(0xd5c4b2, s * 0.069, 1.506, -0.239, 0.178, 0.061, 0.082, -s * 0.27);
      }
      put(block, metal, brass, x, y + 1.603, z - 0.236, 0.03, 0.008, 0.009);
      put(round, plaster, 0x312d2b, x - 0.315, y + 1.054, z - 0.39, 0.035, 0.39, 0.035, 0.56, 0, 0.23);
      put(round, metal, brass, x, y + 1.76, z + 0.02, 0.476, 0.04, 0.519);
    }
  }
  resident('oven', 0x7e392a, 0xc39154);
  resident('desk', 0x334457, 0x4f726d);
  // Reused stone oven. Its mouth faces north towards the plaza.
  solid(-2.18, 1, 23.47, 3.48, 3.08, 1.27);
  for (let i = 0; i < 6; i++) {
    put(block, stone, limestone, -3.58 + i * 0.57, 1.44, 23.47, 0.55, 0.88, 1.46);
  }
  put(dome, stone, limestone, -2.16, 1.91, 23.56, 3.52, 3.25, 1.62);
  put(block, stone, 0x8c7963, -2.96, 3.68, 23.68, 0.74, 2.29, 0.69);
  put(block, stone, slate, -2.96, 4.71, 23.68, 0.98, 0.23, 0.95);
  for (let i = 0; i <= 12; i++) {
    const a = i * pi / 12;
    put(block, stone, i % 3 ? 0x887261 : limestone, -2.16 + Math.cos(a) * 0.99,
      1.92 + Math.sin(a) * 0.99, 22.77, 0.38, 0.229, 0.36, 0, 0, a);
  }
  put(block, plaster, 0x22191a, -2.16, 2.18, 22.714, 1.66, 0.63, 0.09);
  put(dome, plaster, 0x251a19, -2.16, 2.26, 22.69, 1.61, 0.956, 0.14);
  for (let j = 0; j < 13; j++) {
    put(rock, light, j % 3 === 1 ? 0xffc84e : 0xdc4516, -2.85 + j * 0.112, 2.02, 22.59,
      0.187, 0.19 + (j % 4) * 0.12, 0.191, 0, 0, 0.28);
  }
  const fire = new T.PointLight(0xff8c39, 11, 6, 1.53);
  fire.position.set(-1.77, 2.27, 22.06);
  scene.add(fire);
  for (const sign of [-1, 1]) {
    const x = sign * 2.68;
    solid(x, 1, 21, 2.53, 0.94, 0.87);
    for (const s of [-1, 1]) {
      put(block, plaster, timber, x + s * 1.08, 1.43, 21, 0.137, 0.86, 0.73);
    }
    put(block, plaster, timber, x, 1.88, 21, 2.55, 0.14, 0.86);
    for (let i = 0; i < 4; i++) {
      put(dome, plaster, 0xc58843, -2 + (i % 2) * 0.36, 1.99, 20.78 + Math.floor(i / 2) * 0.37, 0.36, 0.12, 0.34);
      put(block, plaster, 0xe2c9a0, 2.19 + i * 0.065, 1.961 + 0.014 * i, 21, 1.08, 0.014, 0.66, 0, -0.21 + i * 0.12);
      put(round, plaster, 0xd6bd95, 3.16 + i * 0.16, 2.032, 21, 0.14, 0.79, 0.14, pi / 2);
    }
    put(round, light, 0xffaf5c, sign * 4.68, 3.78, 22.93, 0.31, 0.47, 0.31);
    put(block, plaster, timber, sign * 4.68, 2.46, 23.14, 0.2, 3.1, 0.24);
    put(ring, metal, brass, sign * 4.68, 3.78, 22.93, 0.26, 0.32, 0.57);
  }
  // The charcoal copy remains visible on the oven stone after reload.
  put(block, stone, limestone, -2.36, 1.45, 20.82, 1.59, 0.78, 0.56);
  const board = new T.PlaneGeometry(1.49, 0.59);
  function lettering(inverted) {
    const map = canvasMap(256, (g, size) => {
      g.fillStyle = inverted ? '#735844' : '#ceae7f';
      g.fillRect(0, 0, size, size);
      const grain = randomSource(985);
      for (let i = 0; i < 2100; i++) {
        g.fillStyle = i % 2 ? '#45281921' : '#efc99733';
        g.fillRect(grain() * size, grain() * size, grain() * 3, grain() * 7);
      }
      g.translate(128,128);
      if (inverted) g.rotate(pi);
      g.font = 'bold 92px Georgia, "PMingLiU", serif';
      g.textAlign = 'center';
      g.scale(1,2.1);
      g.fillStyle = '#352925';
      g.fillText(inverted ? t('洛…', 'Lo…') : t('洛恩', 'Lorn'), inverted ? 0 : -28, 29, 167);
      if (!inverted) {
        g.strokeStyle = '#543c2e';
        g.lineWidth = 3;
        g.beginPath();
        g.ellipse(88, -6, 22, 6, 0, 0, 2*pi);
        g.moveTo(66, -6);
        g.lineTo(72, 30);
        g.quadraticCurveTo(91, 38, 105, 30);
        g.lineTo(110, -6);
        g.bezierCurveTo(104, -44, 68, -44, 66, -6);
        g.moveTo(49, 19);
        g.bezierCurveTo(73, 39, 35, 44, 30, 32);
        g.stroke();
      }
    });
    return new T.MeshBasicMaterial({ map });
  }
  put(board, lettering(true), 0xd4c7bb, -2.36, 1.498, 20.52, 1, 1, 1, 0, pi);
  const chalk = new T.Mesh(board, lettering(false));
  chalk.rotation.y = pi;
  chalk.position.set(-2.36, 1.498, 20.5);
  scene.add(chalk);
  return (time, completed) => {
    chalk.visible = completed;
    fire.intensity = 10.6 + 0.87 * Math.sin(time * 9) + 0.35 * Math.sin(time * 17);
  };
}
