// Floor 068 · Old Well Street and the buried nave · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { canvasMap, randomSource } from './materials.js';
import { inscriptions, sites } from './routes.js';

const pi = Math.PI;
const limestone = 0xb4aca1, wood = 0x523d32, iron = 0x39383b;

// The same three carving styles recur in reverse order on the lift home.
function tablets(models) {
  const { put, block, stone } = models;
  const plane = new T.PlaneGeometry();
  const carvings = {};
  for (const [id, entry] of Object.entries(inscriptions)) {
    if (entry.bare) continue;
    const map = canvasMap(512, (ctx, size) => {
      ctx.fillStyle = '#ad9d86';
      ctx.fillRect(0, 0, size, size);
      const grain = randomSource(417);
      for (let i = 0; i < 25000; i++) {
        ctx.fillStyle = i % 3 === 0 ? '#d6bf9638' : '#31271729';
        ctx.fillRect(grain() * size, grain() * size, 1 + grain() * 3, 2);
      }
      ctx.strokeStyle = '#524938';
      ctx.lineWidth = 8;
      ctx.strokeRect(16, 16, 480, 480);
      ctx.textAlign = 'center';
      ctx.shadowColor = '#dac9aa';
      ctx.shadowOffsetY = 3;
      ctx.fillStyle = '#272624';
      ctx.font = 'bold 66px Georgia, "PMingLiU", serif';
      ctx.fillText(entry.title, 256, entry.lines ? 100 : 267, 435);
      if (entry.lines) {
        ctx.font = '37px Georgia, "PMingLiU", serif';
        entry.lines.forEach((line, i) => ctx.fillText(line, 256, 193 + i * 57, 434));
      }
      if (id === 'name') {
        // Where the number should go, somebody had the stone ground flat again.
        ctx.fillStyle = '#c2b299';
        ctx.fillRect(150, 318, 212, 74);
      }
      if (id === 'mason') {
        // One boot and one much smaller, below the last line. Also visible from the lift.
        for (const [side, size] of [[-1, 1], [1, 0.56]]) {
          ctx.save();
          ctx.translate(256 + side * 8, 459);
          ctx.scale(side * size, size);
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(2, -30);
          ctx.lineTo(22, -30);
          ctx.lineTo(23, -13);
          ctx.quadraticCurveTo(48, -13, 47, 0);
          ctx.closePath();
          ctx.stroke();
          ctx.restore();
        }
      }
    });
    carvings[id] = new T.MeshStandardMaterial({ map, roughness: 0.97, emissiveMap: map, emissive: 0x989490 });
  }
  for (const id of Object.keys(carvings)) {
    const [x, y, z] = sites[id];
    put(block, stone, limestone, x, y + 0.83, z, 1.03, 1.88, 0.38);
    put(block, stone, limestone, x, y + 1.82, z, 1.16, 0.19, 0.53);
    put(plane, carvings[id], 0xdcd4c7, x, y + 1, z + 0.195, 0.86, 1.24, 1);
  }
  for (const side of [-1, 1]) {
    for (let row = 0; row < 10; row++) {
      const y = row - 7.5;
      put(block, stone, limestone, -8.5 + side * 1.27, y, -8.5, 0.28, 0.985, 3);
      for (const z of [-9.7, -7.3]) {
        put(block, models.metal, iron, -8.5 + side * 1.105, y, z, 0.06, 1, 0.13);
        put(block, models.metal, 0x946b42, -8.5 + side * 1.058, y, z, 0.06, 0.13, 0.13);
      }
    }
  }
  for (const [index, id] of ['number', 'name', 'mason'].entries()) {
    const y = index * 4 - 6.9;
    put(plane, carvings[id], 0xd7ccba, -7.4, y, -8.5, 1.6, 1.6, 1, 0, -pi / 2);
  }
}

export function oldCity(scene, models, solid) {
  const { put, block, rock, round, stone, metal, plaster, ring, light } = models;
  const random = randomSource(734);
  const slab = (...args) => put(block, stone, ...args);
  const timber = (...args) => put(block, plaster, wood, ...args);
  const brass = 0xb78d59;
  tablets(models);
  for (const sign of [-1, 1]) {
    solid(-8.5 + sign * 1.27, -8, -8.5, 0.28, 10, 3);
  }
  for (const key of Object.keys(inscriptions)) {
    if (inscriptions[key].bare) continue;
    const [x, y, z] = sites[key];
    solid(x, y, z, 1.05, 1.92, 0.4);
  }

  // Curb stones and the broken bucket windlass.
  const wellX = -26, wellZ = 3.75;
  solid(wellX, -4, wellZ, 1.89, 1.9, 1.89);
  put(round, plaster, 0x191d27, wellX, -3.51, wellZ, 1.65, 0.05, 1.65);
  for (let i = 0; i < 16; i++) {
    const angle = i * pi / 8;
    const x = wellX + 0.84 * Math.sin(angle), z = wellZ + 0.84 * Math.cos(angle);
    slab(limestone, x, -3.63, z, 0.35, 0.78, 0.28, 0, angle);
    slab(0xc5bcb1, x, -3.14, z, 0.36, 0.2, 0.36, 0, angle);
  }
  for (const side of [-1, 1]) timber(wellX + side * 0.86, -2.55, wellZ, 0.14, 1.85, 0.18);
  put(round, metal, iron, wellX, -1.94, wellZ, 0.2, 2.32, 0.2, 0, 0, pi / 2);
  put(round, plaster, wood, wellX, -2.61, wellZ, 0.051, 1.4, 0.051);
  put(ring, metal, brass, wellX + 1.14, -1.94, wellZ, 0.34, 0.34, 1.42, 0, pi / 2);

  // Street walls follow the stair. Stone courses give way to exposed beams.
  for (let house = 0; house < 5; house++) {
    const z = 8 - house * 4.28;
    const floor = -4 - Math.max(0, (2 - z) / 3);
    const levels = house === 1 ? 1 : 2;
    const x = -27.48;
    solid(x, floor - 1, z, 0.78, levels * 3.5 + 1, 4.28);
    slab(limestone, x - 1.86, floor - 7, z, 4.33, 14, 4.25);
    for (let level = 0; level < levels; level++) {
      const y = floor + level * 3.5;
      slab(limestone, x - 3.6, y + 1.75, z, 0.4, 3.5, 4.25);
      slab(limestone, x - 1.8, y + 1.75, z - 2, 3.8, 3.5, 0.35);
      slab(limestone, x - 1.8, y - 0.18, z, 4.45, 0.36, 4.25);
      for (const side of [-1, 1]) {
        slab(limestone, x, y + 1.56, z + side * 1.44, 0.68, 3.18, 1.28);
        timber(x + 0.38, y + 1.46, z + side * 0.8, 0.12, 2.95, 0.15);
      }
      timber(x + 0.31, y + 2.84, z, 0.27, 0.31, 2.04);
      if (level > 0) {
        slab(limestone, x, y + 0.46, z, 0.71, 0.96, 1.6);
        timber(x + 0.3, y + 1.67, z, 0.16, 0.21, 1.94, 0.56);
      }
    }
    for (let k = 0; k < 8; k++) {
      const h = random() * 1.9;
      slab(limestone, x, floor + levels * 3.5 - 0.33 + h / 2, z - 1.87 + k * 0.53, 0.62, h + 0.14, 0.51);
    }
  }
  // A supper interrupted in the exposed room overlooking the first landing.
  timber(-28.6, -3.17, 3.7, 1.32, 0.12, 1.66);
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) timber(-28.6 + side * 0.54, -3.6, 3.7 + end * 0.7, 0.1, 0.82, 0.1);
    put(round, plaster, limestone, -28.6, -3.06, 3.7 + side * 0.47, 0.48, 0.08, 0.48);
  }
  put(round, metal, brass, -28.4, -2.94, 3.73, 0.19, 0.33, 0.19);

  // The deep arch carries the monument over the last flight to the vault.
  for (const x of [-28.1, -19.3]) {
    for (let i = 0; i < 3; i++) {
      const z = -20.6 - i * 5.5;
      slab(limestone, x, -10.4, z, 2.28, 17, 3.1);
      slab(0x626267, x, -5, z, 2.6, 0.76, 3.36);
    }
  }
  for (let i = 0; i < 3; i++) {
    const x = -18.75 + i * 4.6;
    slab(limestone, x, -11.25, -21, 4.6, 19.2, 3.9);
    for (let j = 0; j < 4; j++) {
      slab(0x797777, x - 1.6 + j * 1.1, -4.8, -18.97, 0.9, 4.1, 0.28);
    }
  }
  for (let i = 0; i < 4; i++) {
    const z = -1 - i * 1.65;
    const h = 9.7 - i * 0.9 + random() * 0.68;
    slab(0x968e88, -18.3, -10.7, z, 4.8, h, 1.6);
    solid(-18.3, -16.5, z, 4.8, 6.6 + h / 2, 1.66);
    timber(-19.6, -10.7 + h / 2, z, 3.2, 0.26, 0.31, 0, 0, random() * 0.84);
  }

  // The roof and the nave share the circular pane at (0, 0, 2).
  const surround = new T.Shape();
  surround.moveTo(-3.75, -4);
  surround.lineTo(3.75, -4);
  surround.lineTo(3.75, 4);
  surround.lineTo(-3.75, 4);
  surround.closePath();
  const aperture = new T.Path();
  aperture.absarc(0, 0, 3.62, 0, 2 * pi, true);
  surround.holes.push(aperture);
  const frame = new T.ExtrudeGeometry(surround, { depth: 0.84, bevelEnabled: false, curveSegments: 48 });
  put(frame, metal, 0x564336, 0, -0.85, 2, 1, 1, 1, -pi / 2);
  put(ring, metal, brass, 0, -0.79, 2, 3.61, 3.61, 2, pi / 2);
  solid(0, -1.16, 2.5, 20, 1.16, 19);
  slab(limestone, 0, -5.5, -4.56, 8.6, 9, 1.12);
  slab(limestone, 4.44, -5.5, 3.46, 0.88, 9, 15.5);
  slab(limestone, -4.44, -5.5, 1.13, 0.88, 9, 11.62);
  solid(-4.44, -10, 1.13, 0.88, 9, 11.62);
  solid(4.44, -10, 3.46, 0.88, 9, 15.5);
  solid(0, -10, -4.56, 8.6, 9, 1.12);
  for (const sign of [-1, 1]) {
    const x = sign * 2.12;
    for (let j = 0; j < 6; j++) {
      const z = -2.3 + j * 1.45;
      timber(x, -9.44, z, 2.46, 0.96, 0.19);
      timber(x, -9.48, z - 0.3, 2.46, 0.13, 0.54);
      solid(x, -10, z - 0.23, 2.46, 1.05, 0.71);
      for (const end of [-1, 1]) timber(x + end * 1.15, -9.56, z - 0.28, 0.14, 0.88, 0.63);
    }
    for (const z of [-3.5, -0.4, 2.7, 5.8]) {
      put(round, stone, limestone, sign * 3.8, -5.4, z, 0.65, 9.2, 0.65);
      put(round, metal, brass, sign * 3.8, -1.36, z, 0.81, 0.2, 0.81);
      put(round, light, 0xffb963, sign * 3.5, -8.5, z, 0.1, 0.19, 0.1);
    }
    for (let j = 0; j < 25; j++) {
      const z = random() * 10 - 3;
      put(rock, stone, limestone, sign * (3.45 + random() * 0.5), -10, z, 0.5, random() * 0.71, 0.67);
    }
  }
  // The flight back to the well passes beneath the original western stair.
  for (let i = 0; i < 10; i++) {
    const x = -20.45 + 1.1 * i;
    const top = -5.1 + i * 0.39;
    slab(0x897e72, x, top - 6, 5.62, 1.1, 12, 0.62);
    if (i >= 3 && i % 3 === 0) {
      const y = -2.66 - i * 0.39;
      put(block, metal, iron, x, y, 6.05, 0.4, 0.58, 0.28);
      put(block, light, 0xeab171, x, y, 6.21, 0.18, 0.36, 0.07);
    }
  }
  slab(limestone, 0, -9.46, -3.52, 3.56, 1.06, 0.77);
  solid(0, -10, -3.52, 3.56, 1.06, 0.77);
  for (let i = 0; i < 9; i++) {
    const h = 0.21 + random() * 0.25;
    const x = -1.4 + 0.35 * i;
    put(round, plaster, limestone, x, -8.93 + h / 2, -3.51, 0.114, h, 0.114);
  }
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 1.28;
    slab(0xbab6ad, x, -5.22, -3.94, 1.14, 4.5 + (i === 1 ? 1.3 : 0), 0.22);
    for (let line = 0; line < 15; line++) {
      put(block, metal, iron, x, -3.65 - 0.22 * line, -3.81, 0.42 + 0.48 * random(), 0.054, 0.04);
    }
  }
}
