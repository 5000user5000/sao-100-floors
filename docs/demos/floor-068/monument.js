// The buried witness · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { randomSource } from './materials.js';

// Carve the ridge of the nose, recessed sockets and closed lids from one block.
// The lower face disappears below the crest of the landslide.
function carving() {
  const head = new T.SphereGeometry(1, 160, 144);
  const { position } = head.attributes;
  const colors = [];
  const falloff = (x, y) => Math.exp(-x * x - y * y);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) * 8;
    const y = position.getY(i) * 9;
    let z = position.getZ(i) * 6;
    let color = 1;
    if (z > 0) {
      const u = Math.abs(x) - 3.13;
      const brow = y - 1.27 + 0.125 * (u - 0.45) ** 2;
      const lid = y + 0.18 - 0.125 * u * u;
      const socket = falloff(u / 2.6, (y - 0.12) / 1.44);
      const seam = falloff(u / 1.94, lid / 0.19);
      const crease = falloff(u / 1.95, (lid - 0.78) / 0.21);
      const bridge = falloff(x / 1.15, (y + 1.9) / 3.1);
      const rim = falloff(u / 2.48, brow / 0.62);
      z += 2.62 * bridge + 1.16 * rim - 1.7 * socket;
      z += 0.73 * falloff(u / 1.86, lid / 0.73) - 0.63 * seam - 0.24 * crease;
      z += 0.6 * falloff((u - 0.22) / 2.5, (y + 1.6) / 0.96);
      const fault = Math.abs(x + 4.1 - 0.19 * y + 0.2 * Math.sin(y * 2.4) + 0.075 * Math.cos(y * 6.2));
      if (fault < 0.17) z -= (0.17 - fault) * 2;
      color = Math.max(0.075, 1 - 0.58 * socket - 0.82 * seam - 0.38 * crease + 0.25 * rim);
      if (fault < 0.18) color *= 0.34;
    }
    position.setXYZ(i, x, y, z);
    colors.push(color, color, color);
  }
  head.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  head.computeVertexNormals();
  return head;
}

export function buriedWitness(scene, kit) {
  const { put, flush, stone, metal, ring, block, rock, point } = kit;
  const random = randomSource(417);
  const head = new T.Group();
  head.position.set(-23, 4.55, -31);
  head.rotation.y = 0.48;
  scene.add(head);
  const marble = stone.clone();
  marble.vertexColors = true;
  marble.bumpScale = 0.052;
  marble.color.set(0xe4e0d7);
  const face = new T.Mesh(carving(), marble);
  face.rotation.z = -0.092;
  face.receiveShadow = true;
  face.castShadow = true;
  head.add(face);

  // A cracked disc of processional iron survives behind the stone veil.
  const bronze = 0x826449;
  const lead = 0x424149;
  for (const r of [9.4, 10.25]) put(ring, metal, bronze, 0, 0, -1.6, r, r, 5);
  for (let i = -10; i <= 10; i++) {
    const a = i * Math.PI / 22;
    const length = (i % 3 === 0 ? 4.4 : 2.1) * (0.55 + random() * 0.65);
    const r = 10.2 + length / 2;
    put(point, metal, lead, Math.sin(a) * r, Math.cos(a) * r, -1.6, 0.82, length, 0.96, 0, 0, -a);
    put(block, metal, bronze, Math.sin(a) * 9.8, Math.cos(a) * 9.8, -1.6, 0.27, 1.26, 0.8, 0, 0, -a);
  }
  for (let i = -12; i <= 12; i++) {
    const a = i * 0.144;
    const x = Math.sin(a) * 7.69;
    const y = Math.cos(a) * 8.45;
    put(block, stone, 0xada898, x, y, 2.01, 1.28, 1.74 + random(), 4.7, 0, 0, -a);
    put(block, metal, bronze, x, y, 4.38, 0.8, 0.8, 0.19, 0, 0, Math.PI / 4 - a);
  }
  // The ash shelf is the collapsed roof above the gallery stair.
  put(block, stone, 0x807977, 0, -4.73, 1.8, 23, 4.6, 17);
  const reflected = new T.PointLight(0xffce98, 210, 20, 1.55);
  reflected.position.set(8, 3.8, 9.5);
  head.add(reflected);
  for (let i = 0; i < 122; i++) {
    const x = (random() - 0.5) * 23;
    const z = 4.4 + random() * 6;
    const y = -2.89 + Math.abs(x) * 0.125 + random() * 0.83;
    put(rock, stone, i % 4 ? 0xb3b0ac : 0x837e76, x, y, z,
      2 + random() * 4, 0.85 + random() * 1.76, 2.7, 0, random() * 2, random() * 0.35 - 0.18);
  }
  flush(head);
}
