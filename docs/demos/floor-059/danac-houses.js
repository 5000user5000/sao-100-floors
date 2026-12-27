// The houses of Danac: pale grey ashlar below, white plaster above, red tiles, a few roofs of slate, and fittings of cold steel (Act VI, floors 51-60).
// Every kind is drawn from the same few parts into one Batch, so a whole town costs one draw call per material.
import * as THREE from 'three';
import { Batch } from './danac-batch.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const STONE = [0xc9ced2, 0xbcc3c9, 0xd3d3cd, 0xb3bac2];
const PLASTER = [0xf6f1e4, 0xf0ece0, 0xf3eee2, 0xf2e6cf, 0xe9ebe2];
const ROOF = [0xb84c36, 0xc2563c, 0xa9452f, 0xcb6348, 0xb5533c, 0x5c6c80];
const SHUTTER = [0x587a88, 0x8a4a42, 0x5f7a5a, 0x97794a, 0x5b6880];
const CLOTH = [0x9b3632, 0x2d5e7a, 0xb88636, 0x4d6b4a];
const WOOD = 0xa8927c, STEEL = 0x8d9bab;

function dice(seed) {
  let s = seed || 1;
  return () => { s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((s ^ (s >>> 13)) >>> 0) / 4294967296; };
}

/** Window glass that shines at night: the vertex colour says how brightly this one is lit. */
export function createKit(pbr) {
  // grey: how much of the photograph's own colour goes, gain: brightness, so that the tints below come out as written
  const own = (material, tile, { grey = 0, gain = 1, ...more } = {}) => {
    const m = material.clone();
    m.color.set(0xffffff);
    m.vertexColors = true;
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .59, .11))), ${grey.toFixed(2)}) * ${gain.toFixed(2)};`);
    };
    m.customProgramCacheKey = () => `danac-${grey}-${gain}`;
    const r = m.map?.repeat ?? { x: 1, y: 1 };
    return { material: m, tile: [tile * r.x, tile * r.y], ...more };
  };
  const glass = new THREE.MeshStandardMaterial({ color: 0x33475c, roughness: 0.14, metalness: 0.35, emissive: 0xffb055, emissiveIntensity: 0.15, vertexColors: true });
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <color_fragment>', '')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor;');
  };
  const paint = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0.02, vertexColors: true, side: THREE.DoubleSide });
  const kit = {
    stone: own(pbr.matStone, 3, { grey: 0.55, gain: 1.45 }), plaster: own(pbr.matPlaster, 3, { grey: 0.2, gain: 1.15 }),
    roof: own(pbr.matRoof, 2.6, { grey: 0.9, gain: 3.2 }), wood: own(pbr.matWood, 1.8, { grey: 0.65, gain: 1.9 }),
    steel: own(pbr.matColdsteel, 1.6, { grey: 0.6, gain: 3 }), road: own(pbr.matCobble, 3.4, { cast: false }),
    glass: { material: glass, tile: [1, 1], cast: false }, paint: { material: paint, tile: [1, 1] }
  };
  kit.steel.material.metalness = 0.3; // nearly black otherwise: there is little for it to mirror in a street
  return kit;
}

/** Writes one house into the batch. roof, plaster and stone may be given; otherwise the seed picks them. */
export function build(b, house) {
  const { kind, w, d, seed } = house, roll = dice(seed), pick = (list) => list[Math.floor(roll() * list.length)];
  const stone = house.stone ?? pick(STONE), plaster = house.plaster ?? pick(PLASTER), roof = house.roof ?? (pick(ROOF)), shutter = pick(SHUTTER), cloth = pick(CLOTH);
  const F = d / 2, W = w / 2;
  b.place(house.x, house.y || 0, house.z, house.rot);
  b.shift = roll();

  // A wall opening is given on the front or, with back = true, on the rear.
  const window = (x, y, ww, wh, { z = F, back = false, shutters = true, steel = false } = {}) => {
    const s = back ? -1 : 1, frame = steel ? 'steel' : 'wood', tint = steel ? STEEL : WOOD, skip = back ? 'yZ' : 'yz';
    const Z = s * z, lit = roll() < 0.62 ? 0.55 + 0.45 * roll() : 0.03;
    b.box(frame, tint, x, y, Z, ww + 0.24, wh + 0.24, 0.2, { skip });
    const g = Z + s * 0.11, l = x - s * ww / 2, r = x + s * ww / 2;
    b.quad('glass', new THREE.Color(lit, lit, lit), V(l, y - wh / 2, g), V(r, y - wh / 2, g), V(r, y + wh / 2, g), V(l, y + wh / 2, g));
    b.box(frame, tint, x, y, g, 0.07, wh, 0.06, { skip: skip + 'Y' });
    b.box(frame, tint, x, y + wh * 0.12, g, ww, 0.07, 0.06, { skip: skip + 'xX' });
    b.box('stone', stone, x, y - wh / 2 - 0.16, Z + s * 0.08, ww + 0.4, 0.13, 0.34, { skip: back ? 'Z' : 'z' });
    if (shutters && !back && roll() < 0.4) { // window box
      b.box('wood', 0xb79c78, x, y - wh / 2 - 0.02, Z + 0.3, ww, 0.2, 0.24, { skip: 'z' });
      for (let i = 0, n = Math.round(ww / 0.2); i < n; i++) b.box('paint', [0xc8483f, 0xe0b64a, 0xe9e2ea, 0x5f8a4a][Math.floor(roll() * 4)], x - ww / 2 + (i + 0.5) * ww / n, y - wh / 2 + 0.15, Z + 0.26 + 0.1 * roll(), 0.15, 0.14 + 0.12 * roll(), 0.15);
    }
    if (shutters) for (const e of [-1, 1]) b.box('paint', shutter, x + e * (ww / 2 + 0.36), y, Z + s * 0.04, 0.44, wh + 0.1, 0.08, { skip });
  };
  const row = (n, y, ww, wh, more) => { for (let i = 0; i < n; i++) window((i + 0.5) * w / n - W, y, ww, wh, more); };
  const door = (x, dw, dh, name = 'wood', tint = shutter) => {
    b.box('stone', stone, x, dh / 2 + 0.14, F + 0.05, dw + 0.6, dh + 0.55, 0.3, { skip: 'yz' });
    b.box(name === 'wood' ? 'paint' : name, tint, x, dh / 2 + 0.05, F + 0.13, dw, dh, 0.2, { skip: 'yz' });
    b.box('steel', STEEL, x, dh * 0.3, F + 0.24, dw * 0.94, 0.1, 0.04, { skip: 'z' });
    b.box('steel', STEEL, x, dh * 0.78, F + 0.24, dw * 0.94, 0.1, 0.04, { skip: 'z' });
    b.box('stone', stone, x, 0.13, F + 0.55, dw + 0.9, 0.26, 0.9, { skip: 'yz' });
  };
  // The same on the side walls: s = 1 right, -1 left
  const side = (s, draw) => {
    b.at.multiply(new THREE.Matrix4().makeRotationY(s * Math.PI / 2));
    draw();
    b.place(house.x, house.y || 0, house.z, house.rot);
  };
  const sides = (y0, y1, floors, cross = true) => {
    for (const s of [-1, 1]) side(s, () => {
      for (const x of [-F + 0.12, 0, F - 0.12]) b.box('wood', WOOD, x, (y0 + y1) / 2, W + 0.05, 0.2, y1 - y0, 0.12, { skip: 'yYz' });
      if (cross) for (const e of [-1, 1]) b.box('wood', WOOD, e * F * 0.5, y0 + 0.8, W + 0.05, 0.16, F * 1.05, 0.1, { skip: 'yYz', turn: new THREE.Matrix4().makeRotationZ(e * 0.9) });
      for (const y of floors) window(roll() < 0.5 ? -F * 0.5 : F * 0.5, y, 0.8, 1.1, { z: W, shutters: false });
    });
  };
  // Pitched roof on walls of height h. across = ridge at right angles to the street, gable to the front.
  const pitched = (h, rise, across, { over = 0.5, gable = 'plaster', tint = plaster } = {}) => {
    const S = across ? W : F, L = (across ? F : W) + over, slope = Math.atan2(rise, S);
    const at = (s, y, l) => (across ? V(s, y, l) : V(l, y, -s));
    const ex = over * Math.cos(slope), ey = over * Math.sin(slope), t = 0.2;
    for (const s of [-1, 1]) {
      const low = [s * (S + ex), h - ey], top = [0, h + rise];
      const p = (e, l, up) => at(e[0], e[1] + up, l);
      const [l0, l1] = s > 0 ? [L, -L] : [-L, L];
      b.quad('roof', roof, p(low, l0, t), p(low, l1, t), p(top, l1, t), p(top, l0, t));
      b.quad('wood', WOOD, p(low, l1, -0.02), p(low, l0, -0.02), p(top, l0, -0.02), p(top, l1, -0.02));
      b.quad('wood', WOOD, p(low, l0, -0.02), p(low, l1, -0.02), p(low, l1, t), p(low, l0, t));
      for (const l of [l0, l1]) { // barge board
        const c = [p(low, l, -0.1), p(top, l, -0.1), p(top, l, t + 0.05), p(low, l, t + 0.05)];
        b.quad('wood', WOOD, ...((l > 0) === (s < 0) ? c : c.reverse()));
      }
      const e = s * (across ? F : W);
      const tri = across ? [V(-W, h, e), V(W, h, e), V(0, h + rise, e)] : [V(e, h, F), V(e, h, -F), V(e, h + rise, 0)];
      b.tri(gable, tint, ...(s > 0 ? tri : [tri[1], tri[0], tri[2]]));
    }
    b.box('steel', STEEL, 0, h + rise + t + 0.02, 0, across ? 0.26 : L * 2, 0.16, across ? L * 2 : 0.26);
    return (x, z) => h + rise * (1 - Math.abs(across ? x : z) / S);
  };
  const chimney = (x, z, top) => {
    b.box('stone', stone, x, top - 1.6, z, 0.95, 3.4, 0.95);
    b.box('steel', STEEL, x, top + 0.16, z, 1.12, 0.16, 1.12, { skip: '' });
    b.box('steel', STEEL, x, top + 0.42, z, 0.36, 0.5, 0.36);
  };
  const band = (y, out = 0.09) => {
    b.box('wood', WOOD, 0, y, 0, w + out * 2, 0.24, d + out * 2, { skip: '' });
  };
  // Dark posts and braces on the plaster of the front and the rear.
  const timber = (y0, y1, n) => {
    for (const s of [1, -1]) {
      const z = s * (F + 0.05), skip = s > 0 ? 'yYz' : 'yYZ';
      for (let i = 0; i <= n; i++) b.box('wood', WOOD, -W + 0.12 + (w - 0.24) * i / n, (y0 + y1) / 2, z, 0.2, y1 - y0, 0.12, { skip });
      for (const e of [-1, 1]) {
        const turn = new THREE.Matrix4().makeRotationZ(e * 0.62);
        b.box('wood', WOOD, e * (W - 0.75), y0 + 0.85, z, 0.16, 1.7, 0.1, { skip, turn });
      }
    }
  };
  const awning = (x, y, aw) => {
    const l = x - aw / 2, r = x + aw / 2, n = Math.max(4, Math.round(aw / 0.7));
    for (let i = 0; i < n; i++) {
      const a = l + (r - l) * i / n, c = l + (r - l) * (i + 1) / n, tint = i % 2 ? 0xe9e2d2 : cloth;
      b.quad('paint', tint, V(a, y - 0.55, F + 1.7), V(c, y - 0.55, F + 1.7), V(c, y, F + 0.05), V(a, y, F + 0.05));
      b.quad('paint', tint, V(a, y - 0.85, F + 1.7), V(c, y - 0.85, F + 1.7), V(c, y - 0.55, F + 1.7), V(a, y - 0.55, F + 1.7));
    }
    for (const e of [l + 0.1, r - 0.1]) b.box('steel', STEEL, e, (y - 0.6) / 2, F + 1.62, 0.07, y - 0.6, 0.07);
  };
  const sign = (x, y) => {
    b.box('steel', STEEL, x, y, F + 0.6, 0.07, 0.07, 1.2, { skip: '' });
    b.box('paint', shutter, x, y - 0.5, F + 0.78, 0.08, 0.72, 0.72, { skip: '' });
    b.box('steel', 0xe0c07a, x, y - 0.5, F + 0.78, 0.12, 0.3, 0.3, { skip: '' });
  };
  const lantern = (x, y) => {
    b.box('steel', STEEL, x, y + 0.24, F + 0.2, 0.08, 0.08, 0.4, { skip: '' });
    b.box('glass', 0xffffff, x, y, F + 0.36, 0.2, 0.3, 0.2, { skip: '' });
  };
  const crates = (x) => {
    for (let i = 0, n = 1 + Math.floor(roll() * 3); i < n; i++) {
      const s = 0.55 + 0.25 * roll();
      b.box('wood', 0xc7ac86, x + i * 0.8 - 0.4, s / 2, F + 0.34 + 0.1 * roll(), s, s, s);
    }
  };
  // Two ties of cold steel through the walls, the mark of a town shaken by its mills.
  const ties = (y) => { for (const x of [-W * 0.55, W * 0.55]) for (const a of [0.78, -0.78]) b.box('steel', STEEL, x, y, F + 0.1, 0.1, 0.8, 0.06, { skip: 'z', turn: new THREE.Matrix4().makeRotationZ(a) }); };

  if (kind === 'cottage') {
    const h = 3.1 + 0.4 * roll();
    b.box('stone', stone, 0, h / 2, 0, w, h, d, { skip: 'yY' });
    const top = pitched(h, 2.9 + 0.5 * roll(), false, { gable: 'plaster' });
    const side = roll() < 0.5 ? -1 : 1;
    door(side * W * 0.5, 1.15, 2.2);
    window(-side * W * 0.42, 1.75, 1.25, 1.15);
    row(2, 1.75, 1, 1.05, { back: true });
    chimney(-side * W * 0.62, -F * 0.3, top(0, F * 0.3) + 1.5);
    lantern(side * W * 0.5 + 0.95, 2.35);
    if (roll() < 0.5) crates(-side * W * 0.45);
  } else if (kind === 'row') {
    const g = 3.1, h = 8.2 + 0.9 * roll();
    b.box('stone', stone, 0, g / 2, 0, w, g, d, { skip: 'yY' });
    b.box('plaster', plaster, 0, (g + h) / 2, 0, w, h - g, d, { skip: 'yY' });
    band(g); band(g + (h - g) / 2); timber(g, h, 3); sides(g, h, [g + 1.5, g + (h - g) / 2 + 1.5], false);
    const top = pitched(h, 3.4 + 0.6 * roll(), true);
    door(-W * 0.45, 1.15, 2.25);
    window(W * 0.4, 1.8, 1.3, 1.25);
    for (const y of [g + 1.45, g + (h - g) / 2 + 1.4]) { row(2, y, 0.95, 1.35); row(2, y, 0.95, 1.3, { back: true, shutters: false }); }
    window(0, h + 1.2, 0.9, 1.05, { shutters: false });
    chimney(W * 0.45, -F * 0.4, top(W * 0.45, 0) + 1.7);
    lantern(-W * 0.45 + 0.95, 2.4);
  } else if (kind === 'shop') {
    const g = 3.4, h = 6.5 + 0.5 * roll();
    b.box('stone', stone, 0, g / 2, 0, w, g, d, { skip: 'yY' });
    b.box('plaster', plaster, 0, (g + h) / 2, 0, w, h - g, d, { skip: 'yY' });
    band(g); timber(g, h, 4); sides(g, h, [g + 1.75]);
    const top = pitched(h, 3.2 + 0.4 * roll(), roll() < 0.4);
    door(W * 0.62, 1.15, 2.3);
    window(-W * 0.25, 1.75, w * 0.46, 1.6, { shutters: false, steel: true });
    awning(-W * 0.2, g - 0.25, w * 0.62);
    row(3, g + 1.6, 1, 1.4); row(3, g + 1.6, 1, 1.3, { back: true, shutters: false });
    sign(W * 0.28, g + 0.15);
    chimney(-W * 0.5, -F * 0.35, top(-W * 0.5, F * 0.35) + 1.6);
    lantern(W * 0.62 + 0.9, 2.45);
    b.box('wood', 0xc7ac86, -W * 0.25, 0.42, F + 0.85, w * 0.4, 0.84, 0.7); // counter
  } else if (kind === 'workshop') {
    const h = 4.8 + 0.5 * roll();
    b.box('stone', stone, 0, h / 2, 0, w, h, d, { skip: 'yY' });
    const top = pitched(h, 2.6 + 0.4 * roll(), false, { gable: 'stone', tint: stone });
    door(-W * 0.35, 2.7, 3.1, 'steel', 0xb6c0ca);
    window(W * 0.45, 2.4, 2.4, 1.9, { shutters: false, steel: true });
    row(3, 2.6, 1.2, 1.3, { back: true, shutters: false, steel: true });
    for (const x of [-W, W]) for (const z of [-F, F]) b.box('steel', STEEL, x, h / 2, z, 0.34, h, 0.34);
    b.box('steel', STEEL, 0, h - 0.12, 0, w + 0.24, 0.26, d + 0.24, { skip: '' });
    ties(h - 0.95);
    // Forge flue of steel, strapped to the gable, and a gear on the wall
    const x = W * 0.66, up = top(0, F * 0.35) + 2.6;
    b.box('steel', STEEL, x, up / 2, -F * 0.35, 0.72, up, 0.72);
    b.box('steel', STEEL, x, up + 0.12, -F * 0.35, 1, 0.2, 1, { skip: '' });
    for (let i = 0; i < 4; i++) b.box('steel', 0xa9b4c0, W * 0.02, 3.6, F + 0.1, 0.24, 1.3, 0.12, { skip: 'z', turn: new THREE.Matrix4().makeRotationZ(i * Math.PI / 4) });
    crates(W * 0.5);
    sign(-W * 0.35 + 1.9, 3.5);
  } else if (kind === 'warehouse') {
    const h = 7 + 0.8 * roll();
    b.box('stone', stone, 0, h / 2, 0, w, h, d, { skip: 'yY' });
    pitched(h, 3.6 + 0.5 * roll(), true, { gable: 'stone', tint: stone });
    door(0, 2.6, 3, 'wood', 0x7d6248);
    // Loading door and hoist over it
    b.box('stone', stone, 0, h - 1.7, F + 0.04, 2, 2.5, 0.24, { skip: 'yz' });
    b.box('paint', 0x7d6248, 0, h - 1.75, F + 0.12, 1.5, 2.1, 0.18, { skip: 'yz' });
    b.box('steel', STEEL, 0, h + 1.2, F + 0.9, 0.24, 0.3, 2.4, { skip: '' });
    b.box('steel', STEEL, 0, h - 0.4, F + 1.8, 0.05, 3, 0.05);
    b.box('wood', 0xc7ac86, 0, h - 2.2, F + 1.8, 0.7, 0.7, 0.7, { skip: '' });
    for (const x of [-W * 0.62, W * 0.62]) for (const y of [2, h - 1.9]) window(x, y, 0.8, 1, { shutters: false, steel: true });
    row(3, h - 2, 0.8, 1, { back: true, shutters: false, steel: true });
    ties(3.9);
    crates(-W * 0.6); crates(W * 0.55);
  } else { // inn
    const g = 3.5, h = 9.4;
    b.box('stone', stone, 0, g / 2, 0, w, g, d, { skip: 'yY' });
    b.box('plaster', plaster, 0, (g + h) / 2, 0, w, h - g, d, { skip: 'yY' });
    band(g); band(6.5); timber(g, h, 6); sides(g, h, [g + 1.6, 8], false);
    const rise = 3.6, top = pitched(h, rise, false);
    door(0, 1.7, 2.5);
    for (const x of [-W * 0.7, -W * 0.38, W * 0.38, W * 0.7]) window(x, 1.85, 1.15, 1.5, { shutters: false });
    for (const y of [g + 1.6, 8]) { row(5, y, 1, 1.4); row(4, y, 1, 1.35, { back: true, shutters: false }); }
    // Balcony of cold steel over the door
    b.box('wood', WOOD, 0, g + 0.2, F + 0.65, 4.2, 0.16, 1.3, { skip: '' });
    b.box('steel', STEEL, 0, g + 1.2, F + 1.25, 4.2, 0.08, 0.08, { skip: '' });
    for (let i = 0; i <= 10; i++) b.box('steel', STEEL, -2.06 + 0.412 * i, g + 0.72, F + 1.25, 0.04, 0.95, 0.04, { skip: 'yY' });
    for (const x of [-W * 0.5, 0, W * 0.5]) { // dormers
      const y = h + 1.15, z = F * 0.6;
      b.box('plaster', plaster, x, y, z - 0.7, 1.6, 1.7, 2.4, { skip: 'yYz' });
      window(x, y, 0.8, 1, { z, shutters: false });
      for (const s of [-1, 1]) {
        const e = V(x + s * 1.05, y + 0.75, z + 0.3), r = V(x, y + 1.55, z + 0.3), back = V(0, 0, -2.9);
        const c = [e, e.clone().add(back), r.clone().add(back), r];
        b.quad('roof', roof, ...(s > 0 ? c : [c[1], c[0], c[3], c[2]]));
      }
      b.tri('plaster', plaster, V(x - 0.8, y + 0.85, z + 0.01), V(x + 0.8, y + 0.85, z + 0.01), V(x, y + 1.5, z + 0.01));
    }
    chimney(-W * 0.8, -F * 0.3, top(0, F * 0.3) + 1.8); chimney(W * 0.8, -F * 0.3, top(0, F * 0.3) + 1.8);
    sign(1.6, g - 0.2);
    lantern(-1.4, 2.6); lantern(1.4, 2.6);
  }
}

// What stands in the streets
const STAND = {
  stall(b, q, roll) {
    b.box('wood', 0xc7ac86, 0, 0.48, 0, 3.4, 0.96, 1.3);
    for (const x of [-1.6, 1.6]) for (const z of [-0.6, 0.6]) b.box('wood', WOOD, x, 1.35, z, 0.12, 2.7, 0.12);
    for (let i = 0; i < 6; i++) {
      const l = -1.9 + i * 3.8 / 6, r = l + 3.8 / 6, tint = i % 2 ? 0xe9e2d2 : q.cloth;
      b.quad('paint', tint, V(l, 2.5, 1.2), V(r, 2.5, 1.2), V(r, 2.95, -0.9), V(l, 2.95, -0.9));
      b.quad('paint', tint, V(l, 2.22, 1.2), V(r, 2.22, 1.2), V(r, 2.5, 1.2), V(l, 2.5, 1.2));
    }
    for (let i = 0; i < 9; i++) { // bales, tins and loaves
      const w = 0.26 + 0.12 * roll(), h = 0.12 + 0.2 * roll();
      b.box('paint', [0xd9b06a, 0xb4553f, 0x587a88, 0x8c9a5a, 0xe6dcc2][Math.floor(roll() * 5)], -1.4 + i * 0.35, 0.96 + h / 2, -0.3 + 0.6 * roll(), w, h, 0.3);
    }
  },
  cart(b, q, roll) {
    b.box('wood', 0xb79c78, 0, 0.78, 0, 1.3, 0.12, 2.5, { skip: '' });
    for (const x of [-0.62, 0.62]) b.box('wood', 0xb79c78, x, 1.02, 0, 0.08, 0.42, 2.5, { skip: '' });
    for (const x of [-0.42, 0.42]) b.box('wood', WOOD, x, 0.72, 1.9, 0.08, 0.08, 1.6, { skip: '' });
    for (const x of [-0.76, 0.76]) for (let i = 0; i < 4; i++) // a wheel of eight sides
      b.box('wood', WOOD, x, 0.6, -0.2, 0.1, 1.16, 0.48, { skip: '', turn: new THREE.Matrix4().makeRotationX(i * Math.PI / 4) });
    for (let i = 0; i < 6; i++) b.box('paint', i % 2 ? 0xe4dcc6 : 0xd3c7a8, (i % 2 ? 0.3 : -0.3), 1.08 + (i > 3 ? 0.4 : 0), -0.85 + (i >> 1) * 0.72 - (i > 3 ? 1 : 0), 0.52, 0.44, 0.62, { skip: '', turn: new THREE.Matrix4().makeRotationY(roll() * 0.4) });
  },
  well(b) {
    const n = 10, P = (r, i, y) => V(Math.sin(i / n * Math.PI * 2) * r, y, Math.cos(i / n * Math.PI * 2) * r);
    for (let i = 0; i < n; i++) {
      b.quad('stone', 0xd3d3cd, P(1.15, i, 0), P(1.15, i + 1, 0), P(1.15, i + 1, 0.95), P(1.15, i, 0.95));
      b.quad('stone', 0xd3d3cd, P(1.15, i, 0.95), P(1.15, i + 1, 0.95), P(0.8, i + 1, 0.95), P(0.8, i, 0.95));
      b.quad('stone', 0x6d7276, P(0.8, i + 1, 0.3), P(0.8, i, 0.3), P(0.8, i, 0.95), P(0.8, i + 1, 0.95));
      b.tri('glass', 0x05070a, V(0, 0.32, 0), P(0.8, i, 0.32), P(0.8, i + 1, 0.32));
    }
    for (const x of [-1, 1]) b.box('steel', STEEL, x, 1.5, 0, 0.12, 2.3, 0.12);
    b.box('steel', STEEL, 0, 2.15, 0, 2, 0.1, 0.1, { skip: '' });
    b.box('wood', WOOD, 0, 1.5, 0, 0.34, 0.36, 0.34, { skip: '' });
    for (const s of [-1, 1]) {
      const c = [V(-1.35, 2.5, s * 0.95), V(1.35, 2.5, s * 0.95), V(1.35, 3.2, 0), V(-1.35, 3.2, 0)];
      b.quad('roof', ROOF[0], ...(s > 0 ? c : [c[1], c[0], c[3], c[2]]));
    }
  }
};

/** Houses, streets and the outer wall of the plan as a few meshes. */
export function buildCity(plan, kit) {
  const b = new Batch(kit);
  for (const house of [...plan.houses, ...plan.fixed]) build(b, house);
  b.shift = 0;
  plan.props.forEach((q, i) => { b.place(q.x, q.y ?? 0.1, q.z, q.rot); STAND[q.kind](b, q, dice(71 + i)); });
  // Streets end just under the plaza (0.12 m); each lies a little lower than the one before, so crossings do not flicker.
  plan.paving.forEach((s, i) => { b.place(s.x, 0, s.z, s.rot); b.box('road', 0xffffff, 0, 0.055 - i * 0.002, 0, s.w, 0.12 - i * 0.004 + 0.004, s.d); });
  for (const wall of plan.walls) {
    b.place(wall.x, 0, wall.z, wall.rot);
    b.box('stone', 0xe6d3b0, 0, 4.6, 0, wall.w, 9.2, 3.6);
    b.box('stone', 0xe6d3b0, 0, 9.3, 0, wall.w, 0.55, 4.2, { skip: '' });
    for (let x = -wall.w / 2 + 1.2; x < wall.w / 2; x += 2.5) for (const z of [-1.55, 1.55]) b.box('stone', 0xe6d3b0, x, 10.2, z, 1.3, 1.35, 0.9);
    for (let x = -wall.w / 2 + 9; x < wall.w / 2; x += 18) b.box('steel', STEEL, x, 4.7, 0, 0.7, 9.4, 4.1); // braces
  }
  return b.meshes();
}
