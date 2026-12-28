// The great dial under the ceiling, its hands, and the pendulum somebody has tied up · MIT · AI-assisted · @5000user5000
import { extend, tools } from './mason.js';
import { tone, sin, cos, PI, TAU, mix } from './shapes.js';

export const dial = { hub: [0, 90, -60], r: 104, hand: 90, pendulum: { length: 77, tilt: 0.69 }, bob: 8 };
// Where the bob hangs while it is held: tied across the gap to the White Tower.
export const bobAt = tilt => [dial.hub[0] + sin(tilt) * dial.pendulum.length, dial.hub[1] - 2 - cos(tilt) * dial.pendulum.length, dial.hub[2]];

export function heavens(b) {
  const [hx, hy, hz] = dial.hub, up = 4.6;
  b.in('sky', () => {
    // The face hangs a storey above the hour hand, so that whoever walks the hand passes under its rim.
    b.custom('dial', { at: [hx, hy + up, hz], r: dial.r, up });
    // The dial is carried on chains: up to the ceiling, and down to the corners of the city.
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + PI / 8; b.chain([hx + sin(a) * dial.r, hy + up + 2, hz + cos(a) * dial.r], [hx + sin(a) * dial.r * 1.02, hy + 44, hz + cos(a) * dial.r * 1.02], 0, 4.4, { c: 0x6a625a }); }
    for (const [a, x, y, z] of [[PI / 4, 118, 10, 46], [-PI / 4, -112, 2, 44], [3 * PI / 4, 122, 4, -170], [-3 * PI / 4, -118, 4, -172]]) b.chain([hx + sin(a) * dial.r, hy + up - 2, hz + cos(a) * dial.r], [x, y, z], 7, 5, { c: 0x6a625a });
  });
  // Somebody drew the pendulum aside and tied it to the tower, and hung lanterns there so nobody would walk into it.
  b.in('sky', () => {
    const [px, py, pz] = bobAt(dial.pendulum.tilt);
    for (const s of [-1, 1]) b.chain([px + s * 5, py + s * 2.4, pz + 2], [46 + s * 6.4, 39.4, -43.6], 1.4, 1.5, { c: 0x6a625a });
    b.chain([px - 7, py - 3, pz + 1.6], [38.2, 27, -40.6], 1.8, 1.3, { c: 0x6a625a });
    b.lamp('brazier', [px - 1, py - 6, pz + 13], { bare: true, power: 130, reach: 26, color: 0xffa85c }); b.lamp('lantern', [px + 5, py + 7, pz + 8], { bare: true, power: 40, reach: 18 });
  });
  b.in('hand', () => b.custom('hand', { at: dial.hub, long: dial.hand }));
  b.in('minute', () => b.custom('minute', { at: [hx, hy + up + 2.4, hz], long: dial.r - 7 }));
  b.in('pendulum', () => b.custom('pendulum', { at: [hx, hy - 2, hz], long: dial.pendulum.length, bob: dial.bob }));
}

const { use, place, P, D, box, lathe, sweep, tube } = tools;
const strokes = { I: [[0, 0, 0, 1]], V: [[-0.3, 1, 0, 0], [0.3, 1, 0, 0]], X: [[-0.32, 1, 0.32, 0], [0.32, 1, -0.32, 0]] }, wide = { I: 0.36, V: 0.86, X: 0.92 };
const numerals = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
const hoop = (r, form, n = 160) => sweep(form, Array.from({ length: n + 1 }, (_, i) => { const a = i * TAU / n; return { at: P(sin(a) * r, 0, cos(a) * r), u: D(sin(a), 0, cos(a)), v: D(0, 1, 0) }; }), { closed: true });
const bar = (w, y0, y1) => [[-w / 2, y0], [w / 2, y0], [w / 2, y1], [-w / 2, y1]];

extend({
  dial({ at, r, up }) {
    place(at); use('metal', 0x9b8064, { ash: 0.2 });
    hoop(r, bar(1.6, -1.6, 1.6)); hoop(r - 15, bar(1.2, -1.2, 1.2)); hoop(r - 7.5, bar(0.5, 0.4, 0.8)); hoop(r * 0.62, bar(0.9, -0.5, 0.5), 120); hoop(r * 0.3, bar(0.8, -0.5, 0.5), 80);
    use('metal', 0xc7a468); hoop(r - 1.4, bar(0.35, -1.9, -1.5)); hoop(r - 13.6, bar(0.35, -1.5, -1.1));
    for (let i = 0; i < 60; i++) {
      const a = PI + i * TAU / 60, hour = i % 5 === 0; use('metal', hour ? 0xd0ab6c : 0x8d7458);
      place(at, a); hour ? box(-0.55, -1.7, r - 2.6, 0.55, -1.0, r - 0.6) : box(-0.22, -1.4, r - 14.6, 0.22, 1, r - 0.6);
    }
    // Every minute has its lamp. Not all of them still burn.
    for (let i = 0; i < 60; i++) { if (i % 7 === 3 || i % 11 === 6) continue; const a = PI + (i + 0.5) * TAU / 60; use('glass', 0xffc887, { glow: 5, spare: 9 }); place([at[0] + sin(a) * (r - 0.7), at[1] - 2.1, at[2] + cos(a) * (r - 0.7)]); lathe([[0, -0.34], [0.3, -0.1], [0.3, 0.14], [0, 0.34]], 6); }
    // Numerals are read from below, so they run the way a clock runs when you look up at it.
    use('metal', 0xd8b678);
    numerals.forEach((text, i) => {
      const a = PI + i * TAU / 12, total = [...text].reduce((s, c) => s + wide[c], 0), high = 9.4, mid = r - 8.4; let x = -total / 2;
      place(at, a);
      for (const c of text) {
        for (const [x0, y0, x1, y1] of strokes[c]) {
          const cx = x + wide[c] / 2, p = [(cx + x0) * -6.6, mid + (y0 - 0.5) * high], q = [(cx + x1) * -6.6, mid + (y1 - 0.5) * high], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz), n = [-dz / l, dx / l], w = x0 === x1 ? 0.62 : x0 < 0 === y0 > 0 ? 0.36 : 0.66;
          const at3 = (k, s, y) => P(p[0] + dx * k + n[0] * s * w, y, p[1] + dz * k + n[1] * s * w), y0b = -1.5, y1b = -0.7;
          const f = tools.face, a0 = at3(0, 1, y0b), a1 = at3(1, 1, y0b), b0 = at3(0, -1, y0b), b1 = at3(1, -1, y0b), c0 = at3(0, 1, y1b), c1 = at3(1, 1, y1b), d0 = at3(0, -1, y1b), d1 = at3(1, -1, y1b);
          const down = (q1) => { const e = tools.cross(tools.sub(q1[1], q1[0]), tools.sub(q1[2], q1[0])); return e[1] < 0 ? q1 : q1.slice().reverse(); };
          f(down([a0, a1, b1, b0])); f(down([c0, c1, d1, d0]).slice().reverse()); f([a1, a0, c0, c1]); f([b0, b1, d1, d0]); f([a0, a1, c1, c0]); f([b1, b0, d0, d1]);
        }
        x += wide[c];
      }
    });
    use('metal', 0x7f6a55);
    for (let i = 0; i < 24; i++) { const a = i * TAU / 24; place(at, a); tube([P(0, 0, 4), P(0, 0.4, r * 0.3), P(0, 0, r - 15)], 0.24, 5); }
    for (let i = 0; i < 48; i++) { const a = i * TAU / 48, e = (i + 0.5) * TAU / 48; place(at); tube([P(sin(a) * (r - 14.6), 0.8, cos(a) * (r - 14.6)), P(sin(e) * (r - 0.8), 1.2, cos(e) * (r - 0.8))], 0.16, 4); tube([P(sin(e) * (r - 0.8), 1.2, cos(e) * (r - 0.8)), P(sin(a + TAU / 48) * (r - 14.6), 0.8, cos(a + TAU / 48) * (r - 14.6))], 0.16, 4); }
    place([at[0], at[1] - up, at[2]]); use('metal', 0xa88a5e); lathe([[0, -4.4], [1.4, -4], [2, -3], [5, -2.6], [5.4, -1.4], [5.4, -0.9], [1.5, -0.8], [1.5, up - 1], [4, up - 0.4], [4, up + 0.6], [2, up + 1.4], [2, 44]], 28);
  },
  // The hour hand is a bridge. People have walked on it.
  hand({ at, long }) {
    place(at, PI); use('metal', 0x8b7a68);
    const half = z => mix(2.7, 1.5, z / long), n = 30, step = (long - 12) / n;
    for (const s of [-1, 1]) for (const y of [-1.9, 0]) tube(Array.from({ length: 7 }, (_, i) => { const z = 3 + (long - 13) * i / 6; return P(s * half(z), y, z); }), y ? 0.2 : 0.26, 6);
    for (let i = 0; i < n; i++) {
      const z0 = 4 + i * step, z1 = z0 + step, w0 = half(z0), w1 = half(z1);
      for (const s of [-1, 1]) { tube([P(s * w0, -1.9, z0), P(s * w1, 0, z1)], 0.09, 4); tube([P(s * w0, -1.9, z0), P(s * w0, 0, z0)], 0.09, 4); }
      tube([P(-w0, -1.9, z0), P(w1, -1.9, z1)], 0.08, 4); tube([P(-w0, 0, z0), P(w0, 0, z0)], 0.1, 4);
    }
    use('plank', 0x9b958c); for (let i = 0; i < 2 * n; i++) { const z = 4 + i * step / 2; if (z + step / 2 > 71 && z < 73.4) { for (const s of [-1, 1]) box(s > 0 ? 1.12 : -half(z) + 0.24, -0.05, z + 0.03, s > 0 ? half(z) - 0.24 : -1.12, 0.05, z + step / 2 - 0.05, 0.02); continue; } box(-half(z) + 0.24, -0.05, z + 0.03, half(z) - 0.24, 0.05, z + step / 2 - 0.05, 0.02); }
    use('metal', 0x6d6256);
    for (const s of [-1, 1]) { tube(Array.from({ length: 13 }, (_, i) => { const z = 4 + (long - 14) * i / 12; return P(s * half(z), 1.05, z); }), 0.05, 5); for (let i = 0; i <= 2 * n; i++) { const z = 4 + i * step / 2; tube([P(s * half(z), 0, z), P(s * half(z), 1.05, z)], 0.035, 4); } }
    // The pierced head of the hand, where the lamp hangs.
    use('metal', 0xc2a067);
    const curl = (x, z, r, a0, a1, thick) => tube(Array.from({ length: 15 }, (_, i) => { const a = mix(a0, a1, i / 14); return P(x + sin(a) * r, -0.6, z + cos(a) * r); }), thick, 6);
    for (const s of [-1, 1]) { curl(s * 3.1, long - 7.5, 3.6, s * 0.4, s * 4.6, 0.34); curl(s * 2, long - 3.2, 2.2, s * -0.6, s * 3.6, 0.26); }
    tube([P(0, -0.6, long - 12), P(0, -0.6, long + 7)], t => 0.4 * (1 - t * 0.85), 6);
    use('metal', 0x5b554d); box(-2.2, -0.7, long - 3, 2.2, -0.2, long + 1.5, 0.08);
  },
  minute({ at, long }) {
    place(at, PI); use('metal', 0x7d6d5d);
    for (const s of [-1, 1]) tube([P(s * 1.6, 0, 2), P(s * 1.2, 0, long * 0.6), P(0, 0, long)], 0.24, 5);
    for (let i = 0; i < 34; i++) { const z0 = 3 + i * (long - 8) / 34, z1 = z0 + (long - 8) / 34, w = z => mix(1.6, 0.2, z / long); tube([P(-w(z0) * (i % 2 ? 1 : -1), 0, z0), P(w(z1) * (i % 2 ? 1 : -1), 0, z1)], 0.1, 4); }
    use('metal', 0xc2a067); lathe([[1.9, -0.7], [2.3, 0], [1.9, 0.7]], 16);
  },
  pendulum({ at, long, bob }) {
    place(at); use('metal', 0x8a7762);
    const down = y => -y;
    for (const [x, z] of [[-0.7, -0.4], [0.7, -0.4], [0, 0.6]]) tube([P(x, 0, z), P(x, down(long - bob), z)], 0.24, 6);
    for (let i = 0; i < 26; i++) { const y = 1.5 + i * (long - bob - 2) / 26, e = y + (long - bob - 2) / 26; tube([P(-0.7, down(y), -0.4), P(0.7, down(e), -0.4)], 0.09, 4); tube([P(0.7, down(y), -0.4), P(0, down(e), 0.6)], 0.09, 4); tube([P(0, down(y), 0.6), P(-0.7, down(e), -0.4)], 0.09, 4); }
    use('metal', 0xc7a263); for (const y of [0.24, 0.5, 0.76]) { place([at[0], at[1] - long * y, at[2]]); lathe([[0.4, -1.4], [1.5, -0.9], [1.7, 0], [1.5, 0.9], [0.4, 1.4]], 10); }
    // The bob: a bronze lens as tall as a house.
    place([at[0], at[1] - long, at[2]], 0, PI / 2); use('metal', 0xb58d52);
    const face1 = [[0, 1.75], [1.6, 1.7], [1.9, 1.5], [2.6, 1.5], [3, 1.75], [5.2, 1.5], [5.5, 1.25], [6.2, 1.25], [6.5, 1.45], [7.4, 1.1], [bob, 0.5]];
    lathe([...face1.map(([r, y]) => [r, -y]), ...face1.slice().reverse()], 48);
    use('metal', 0xe0bd7a); for (let i = 0; i < 12; i++) for (const s of [-1, 1]) { const a = i * TAU / 12, q = 5.85; place([at[0], at[1] - long, at[2]], 0, PI / 2); const p = P(sin(a) * q, s * 1.3, cos(a) * q); place(p, 0, PI / 2); lathe([[0, -0.3], [0.42, -0.14], [0.42, 0.14], [0, 0.3]], 8); }
    place([at[0], at[1] - long - bob, at[2]]); use('metal', 0xc7a263); lathe([[0, -5], [0.5, -3.4], [0.3, -3], [1, -1.4], [0.5, -0.4], [1.2, 0.4]], 10);
  },
});
