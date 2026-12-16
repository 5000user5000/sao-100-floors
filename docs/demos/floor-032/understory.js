// AI-assisted · hand-shaped leaves and grasses over the V5 fern beds.
// One unbatched mesh. Roots sit on the original path margins or shrub surfaces.
import * as T from 'three';

export function understory(shrubs) {
  const xyz = [],
    colors = [],
    uv = [],
    indices = [];
  let seed = 1032;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const palette = [0x869b43, 0x587438, 0x557b46, 0x8b9e4b, 0x719952].map((c) => new T.Color(c));
  function spray(x, y, z, size, blades, broad) {
    const shade = palette[Math.floor(random() * palette.length)];
    const phase = 6.283 * random();
    for (let i = 0; i < blades; i++) {
      const angle = phase + i * 2.4;
      const dx = Math.sin(angle),
        dz = Math.cos(angle);
      const reach = size * (0.17 + random() * 0.73);
      const rise = size * (0.55 + random() * 0.55);
      const width = size * (broad ? 0.15 : 0.044) * (0.65 + random() * 0.55);
      const green = 0.85 + 0.42 * random();
      const start = xyz.length / 3;
      // A dark root, folded midrib and drooping tip. Keep tips out of the walkable strip.
      function leaf(t, h, w, brightness) {
        const X = x + reach * dx * t + dz * width * w;
        const Z = z + reach * dz * t - dx * width * w;
        xyz.push(X, y + rise * h, Z);
        colors.push(
          shade.r * brightness * green,
          shade.g * brightness * green,
          shade.b * brightness * green,
        );
        uv.push(X, Z);
      }
      leaf(0, -0.04, 0, 0.32);
      leaf(0.39, 0.77, -1, 0.88);
      leaf(0.4, 0.86, 0, 1.22);
      leaf(0.39, 0.77, 1, 0.92);
      leaf(1, broad ? 0.65 + random() * 0.39 : 1.15, 0, 1.55);
      indices.push(
        start,
        start + 2,
        start + 1,
        start,
        start + 3,
        start + 2,
        start + 1,
        start + 2,
        start + 4,
        start + 2,
        start + 3,
        start + 4,
      );
    }
  }
  // Groups vary in density and height. Leave gaps to reveal earth between the stones.
  for (const side of [-1, 1]) {
    let north = 106.9 + random();
    while (north < 162) {
      const x = 2.9 + random() * 0.95;
      const height = 0.35 + random() * 0.52;
      const count = 4 + Math.floor(8 * random());
      for (let i = 0; i < count; i++) {
        const broad = i % 3 === 0;
        const offset = Math.max(2.52, x + random() - 0.63);
        spray(
          side * offset,
          -0.14,
          -north + random() * 1.8 - 0.9,
          Math.min(offset - 2.15, height * (0.37 + random() * 0.65)),
          broad ? 9 : 6,
          broad,
        );
      }
      north += 0.42 + 1.06 * random();
    }
  }
  const { position, color, normal } = shrubs.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i);
    if (
      Math.abs(x) < 2.55 ||
      Math.abs(x) > 7.6 ||
      y < 0.09 ||
      y > 1.7 ||
      z < -163 ||
      normal.getY(i) < 0.3 ||
      color.getY(i) < color.getX(i) * 1.15 ||
      random() > 0.23
    )
      continue;
    spray(x, y - 0.06, z, 0.19 + random() * 0.25, 4, true);
  }
  // Spruces break up the distant silhouettes. Roots follow the flat V5 shelf
  // (11 m either side of the path, ending at north 168). Each bough tapers
  // independently and droops near its tip. The centre line remains open.
  function point(x, y, z, shade, brightness) {
    const i = xyz.length / 3;
    xyz.push(x, y, z);
    colors.push(shade.r * brightness, shade.g * brightness, shade.b * brightness);
    uv.push(x * 0.5, (y + z) * 0.5);
    return i;
  }
  const bark = new T.Color(0x604437);
  const needles = [0x385c3d, 0x487052, 0x537944, 0x658b51, 0x47744c].map((c) => new T.Color(c));
  function spruce(x, north, height) {
    const z = -north;
    const spread = height * (0.12 + random() * 0.09);
    const radius = height * 0.019;
    const lean = height * (random() - 0.5) * 0.066;
    const hue = needles[Math.floor(random() * needles.length)];
    const leanAt = (t) => x + lean * t;
    const top = point(x + lean, height, z, bark, 0.95);
    for (let i = 0; i <= 6; i++) {
      const a = (i * Math.PI) / 3;
      const v = point(
        x + Math.cos(a) * radius,
        -0.35,
        z + Math.sin(a) * radius,
        bark,
        0.62 + 0.42 * random(),
      );
      if (i) indices.push(top, v, v - 1);
    }
    const layers = 8 + Math.floor(random() * 6);
    const base = 0.15 + random() * 0.13;
    for (let j = 0; j < layers; j++) {
      const t = base + ((1 - base) * j) / layers;
      const center = leanAt(t),
        y = height * t;
      const r = spread * (1.13 - t);
      const shade = (0.55 + 0.55 * t) * (0.83 + 0.36 * random());
      const twist = j * 2.4 + random();
      const branches = 6 + Math.floor(random() * 4);
      for (let i = 0; i < branches; i++) {
        const a = twist + (i * 2 * Math.PI) / branches;
        const reach = r * (0.73 + random() * 0.58);
        const dx = Math.cos(a) * reach,
          dz = Math.sin(a) * reach;
        const light = shade * (0.68 + random() * 0.48);
        function tuft(u, h, w, value) {
          return point(
            center + dx * u + dz * w,
            y + h * r,
            z + dz * u - dx * w,
            hue,
            value * light,
          );
        }
        const v = tuft(-0.12, 0.44, 0, 1.28);
        tuft(0.62, -0.23, -0.44, 0.65);
        tuft(0.6, 0.12, 0, 1.4);
        tuft(0.65, -0.21, 0.39, 0.7);
        tuft(1, -0.15 - random() * 0.24, 0, 1.24);
        indices.push(v, v + 1, v + 2, v, v + 2, v + 3, v + 2, v + 1, v + 4, v + 2, v + 4, v + 3);
      }
    }
  }
  for (const side of [-1, 1]) {
    for (let grove = 0; grove < 6; grove++) {
      const north = 109 + grove * 9.45 + random() * 3.75;
      const distance = 5.35 + random() * 3.2;
      const height = 6.5 + random() * 8;
      spruce(side * distance, north, height);
      spruce(side * (distance - 1.05), north + 1 + random(), height * 0.48);
    }
    for (let i = 0; i < 8; i++)
      spruce(side * (2.75 + i * 0.98), 161 + random() * 6.8, 3.5 + random() * 11);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
