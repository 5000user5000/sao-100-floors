// Reads the shared CC0 surfaces in place and packs them, with a few painted ones, into two texture arrays · MIT · AI-assisted · @5000user5000
import { stuff } from './stuff.js';

const { sin, cos, abs, min, max, floor, sqrt, hypot, PI } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (x, y, s) => { const n = sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return n - floor(n); };

// Repeating value noise with `n` cells across the tile. The lattice is drawn once and looked up after that.
const tables = [];
function table(n, s) { const t = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) t[y * n + x] = hash(x, y, s); return (tables[s] ??= [])[n] = t; }
function noise(x, y, n, s) {
  const t = tables[s]?.[n] ?? table(n, s), fx = x * n, fy = y * n, x0 = floor(fx), y0 = floor(fy), u = fx - x0, v = fy - y0, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  const i0 = ((x0 % n) + n) % n, j0 = (((y0 % n) + n) % n) * n, i1 = i0 + 1 === n ? 0 : i0 + 1, j1 = j0 + n === n * n ? 0 : j0 + n;
  const p = t[j0 + i0], q = t[j0 + i1], r = t[j1 + i0], w = t[j1 + i1], top = p + (q - p) * a;
  return top + (r + (w - r) * a - top) * b;
}
const fbm = (x, y, n, s, o = 4) => { let v = 0, k = 0.5, t = 0; for (let i = 0; i < o; i++) { v += noise(x, y, n, s + i) * k; t += k; k *= 0.5; n *= 2; } return v / t; };

async function pixels(url, size) {
  const reply = await fetch(new URL(url, new URL('../', import.meta.url)));
  if (!reply.ok) throw Error(reply.status + ' ' + url);
  const image = await createImageBitmap(await reply.blob(), { resizeWidth: size, resizeHeight: size, resizeQuality: 'high', colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const g = new OffscreenCanvas(size, size).getContext('2d', { willReadFrequently: true });
  g.drawImage(image, 0, 0);
  image.close();
  return g.getImageData(0, 0, size, size).data;
}

// What each bone and each skull in the wall is like. Drawn once: asking for it at every point costs seconds.
const bones = { n: 24, rows: 26, courses: 3, across: 9 };
const lots = (across, down, each) => Array.from({ length: across * down }, (_, i) => each(i % across, floor(i / across)));
const ends = lots(bones.n, bones.rows, (k, q) => { const a = hash(k, q, 1) * PI; return { c: cos(a), s: sin(a), size: 0.42 + hash(k, q, 2) * 0.2, x: (hash(k, q, 3) - 0.5) * 0.42, y: (hash(k, q, 4) - 0.5) * 0.4, high: 0.42 + hash(k, q, 5) * 0.16, hollow: hash(k, q, 6) > 0.45 ? 1 : 0.2, own: hash(k, q, 7), warm: hash(k, q, 8) }; });
const heads = lots(bones.across, bones.courses, (k, q) => { const a = (hash(k, q, 15) - 0.5) * 0.9; return { big: 0.94 + hash(k, q, 11) * 0.22, x: (hash(k, q, 12) - 0.5) * 0.3, y: (hash(k, q, 13) - 0.5) * 0.16, gone: hash(k, q, 14) < 0.13, c: cos(a), s: sin(a), look: (hash(k, q, 16) - 0.5) * 0.5, faces: hash(k, q, 17) > 0.2, own: hash(k, q, 18), warm: hash(k, q, 19) }; });

// Painted surfaces give height, brightness and roughness per point. The normal comes from the height.
const painters = {
  // Dressed blocks, eight courses to the tile.
  ashlar(u, v) {
    const row = floor(v * 8), inRow = v * 8 - row, cuts = [[0, 0.27, 0.5, 0.79], [0.13, 0.36, 0.67, 0.88], [0.05, 0.31, 0.58, 0.83], [0.18, 0.44, 0.7, 0.93]][row % 4];
    let i = cuts.length - 1; while (i >= 0 && cuts[i] > u) i--;
    const from = i < 0 ? cuts.at(-1) - 1 : cuts[i], to = i < 0 ? cuts[0] : cuts[i + 1] ?? cuts[0] + 1, id = i < 0 ? cuts.length - 1 : i;
    const wear = (fbm(u, v, 12, 3) - 0.5) * 0.055, dx = min(u - from, to - u) * 4, dy = min(inRow, 1 - inRow) * 0.5, edge = min(dx, dy) + wear * 0.5;
    const joint = smooth(0.004, 0.026, edge), own = hash(id, row, 5), chip = smooth(0.62, 0.72, fbm(u, v, 9, 21)) * smooth(0.12, 0.02, edge);
    return { h: joint * 0.9 + own * 0.1 - chip * 0.5 + fbm(u, v, 40, 8, 3) * 0.12, shade: mix(0.5, 1, joint) * (0.86 + own * 0.24) * (1 - chip * 0.18), rough: 0.72 + own * 0.12, tint: hash(id, row, 9) - 0.5 };
  },
  // Worn paving in courses of different width. Each slab has settled on its own.
  flag(u, v) {
    const rows = [0, 0.17, 0.31, 0.5, 0.66, 0.82, 1]; let r = 0; while (rows[r + 1] <= v) r++;
    const cuts = [[0.02, 0.3, 0.52, 0.81], [0.12, 0.41, 0.7], [0.05, 0.24, 0.55, 0.77], [0.17, 0.46, 0.64, 0.9], [0.0, 0.33, 0.61], [0.09, 0.29, 0.57, 0.84]][r];
    let i = cuts.length - 1; while (i >= 0 && cuts[i] > u) i--;
    const from = i < 0 ? cuts.at(-1) - 1 : cuts[i], to = i < 0 ? cuts[0] : cuts[i + 1] ?? cuts[0] + 1, id = i < 0 ? cuts.length - 1 : i, own = hash(id, r, 15);
    const wob = (fbm(u, v, 10, 23) - 0.5) * 0.05, edge = min(min(u - from, to - u) * 5, min(v - rows[r], rows[r + 1] - v) * 5) + wob * 0.6, joint = smooth(0.006, 0.05, edge);
    const crack = smooth(0.01, 0.0, abs(fbm(u + own, v, 4, 70 + r, 3) - 0.5)) * (own > 0.6 ? 1 : 0) * joint, dip = fbm(u, v, 6, 12);
    const lean = ((u - from) / (to - from) - 0.5) * (hash(id, r, 31) - 0.5) + ((v - rows[r]) / (rows[r + 1] - rows[r]) - 0.5) * (hash(id, r, 37) - 0.5);
    return { h: joint * 0.62 + lean * 0.4 + dip * 0.16 - crack * 0.4 + fbm(u, v, 48, 9, 3) * 0.07, shade: mix(0.42, 1, joint) * (0.8 + own * 0.3) * (1 - crack * 0.4) * (0.9 + dip * 0.2), rough: 0.6 + dip * 0.22, tint: hash(id, r, 19) - 0.5, bump: 1.6 };
  },
  plaster(u, v) {
    const blot = fbm(u, v, 3, 2), crack = abs(fbm(u, v, 5, 31, 3) - 0.5), line = smooth(0.004, 0.0, crack) * smooth(0.6, 0.78, fbm(u, v, 3, 77)) * smooth(0.35, 0.6, fbm(u, v, 11, 19)) * 0.5, gone = smooth(0.7, 0.92, fbm(u, v, 4, 55, 5)) * 0.6;
    return { h: fbm(u, v, 18, 6) * 0.3 - line * 0.24 - gone * 0.1, shade: (0.8 + blot * 0.32) * (1 - line * 0.25) * (1 - gone * 0.1), rough: 0.86, tint: blot - 0.5 };
  },
  metal(u, v) {
    const dent = fbm(u, v, 9, 13, 2), rust = smooth(0.48, 0.86, fbm(u, v, 7, 41, 5)) * 0.55, scratch = smooth(0.8, 1, noise(u, v * 0.02, 160, 5));
    return { h: dent * 0.6 + rust * fbm(u, v, 60, 3, 2) * 0.35, rgb: [mix(0.68, 0.4, rust) + scratch * 0.08, mix(0.68, 0.3, rust) + scratch * 0.08, mix(0.7, 0.24, rust) + scratch * 0.08], rough: mix(0.36, 0.86, rust) + dent * 0.12, bump: 0.5 };
  },
  // Black and white squares, one metre each, polished by feet.
  marble(u, v) {
    const x = u * 4, y = v * 4, i = floor(x), j = floor(y), dark = (i + j) % 2, edge = min(x - i, 1 - x + i, y - j, 1 - y + j), joint = smooth(0.004, 0.014, edge), s = i * 7 + j * 13;
    const vein = 1 - smooth(0, 0.05, abs(fbm(u + s * 0.17, v + s * 0.31, 4, 60 + s, 4) - 0.5)), cloud = fbm(u, v, 7, 88 + s, 4);
    const c = dark ? 0.1 + cloud * 0.09 + vein * 0.24 : 0.78 + cloud * 0.18 - vein * 0.3;
    return { h: joint + hash(i, j, 3) * 0.05, rgb: [c * mix(0.6, 1, joint), c * mix(0.6, 0.985, joint), c * mix(0.6, dark ? 1.06 : 0.94, joint)], rough: mix(0.6, 0.16 + cloud * 0.16, joint), bump: 0.5 };
  },
  cloth(u, v) {
    const n = 72, weave = 0.5 + 0.25 * sin(u * n * 2 * PI) + 0.25 * sin(v * n * 2 * PI), fade = fbm(u, v, 3, 17), worn = smooth(0.62, 0.8, fbm(u, v, 14, 90));
    return { h: weave * 0.35, shade: (0.7 + fade * 0.42) * (0.92 + weave * 0.12) * (1 - worn * 0.06), rough: 0.93, tint: 0 };
  },
  // A wall of the unnamed: the ends of long bones laid like firewood, with courses of skulls to hold them level.
  bone(u, v) {
    let h = 0, dark = 0.72, own = 0.5, warm = 0.5;
    // Long bones, end on. Each end is two knuckles, and no two lie the same way.
    const { n, rows, across: m, courses } = bones, x = u * n, y = v * rows, r0 = floor(y);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const r = r0 + j, off = r % 2 * 0.5, c = floor(x - off) + i, b = ends[((r % rows) + rows) % rows * n + ((c % n) + n) % n];
      const dx = x - c - off - 0.5 - b.x, dy = y - r - 0.5 - b.y; if (dx * dx + dy * dy > 0.7) continue;
      const s = dx * b.c + dy * b.s, t = dy * b.c - dx * b.s, lobe = max(1 - sqrt((s - 0.2) * (s - 0.2) + t * t) / b.size, 1 - sqrt((s + 0.2) * (s + 0.2) + t * t * 1.21) / (b.size * 0.92)); if (lobe <= 0) continue;
      const hollow = smooth(0.3, 0.05, sqrt(s * s + t * t)) * b.hollow, high = sqrt(min(1, lobe * 1.5)) * b.high - hollow * 0.16;
      if (high > h) { h = high; dark = hollow * 0.55 + (1 - smooth(0, 0.4, lobe)) * 0.45; own = b.own; warm = b.warm; }
    }
    // Skulls: a crooked course every so often, some turned away, some gone.
    const w = v * courses, row = floor(w);
    for (let i = -1; i <= 1; i++) {
      const k0 = floor(u * m + row * 0.4) + i, head = heads[row * m + ((k0 % m) + m) % m], { look } = head; if (head.gone) continue;
      const X = (u * m - k0 - 0.5 + row * 0.4 - head.x) * 1.86 / head.big, Y = (w - row - 0.5 - head.y) * m / courses * 1.86 / head.big; if (X * X + Y * Y > 1.7) continue;
      const px = X * head.c + Y * head.s, py = X * head.s - Y * head.c;
      const crown = 1 - hypot(px / 0.8, (py - 0.2) / 0.76), jaw = 1 - hypot((px - look * 0.2) / 0.5, (py + 0.42) / 0.52), cheek = max(1 - hypot(px - 0.44 - look * 0.15, py + 0.2) / 0.26, 1 - hypot(px + 0.44 - look * 0.15, py + 0.2) / 0.26) * 0.5;
      const body = max(crown, jaw * 0.82, cheek); if (body <= 0) continue;
      let high = 0.55 + sqrt(clamp(body * 1.55)) * 0.55, soot = (1 - smooth(0, 0.3, body)) * 0.5;
      if (head.faces) {
        const f = px - look * 0.34, eye = max(smooth(1.25, 0.72, hypot((f - 0.3) / 0.23, (py + 0.02 - (f - 0.3) * 0.25) / 0.2)), smooth(1.25, 0.72, hypot((f + 0.3) / 0.23, (py + 0.02 + (f + 0.3) * 0.25) / 0.2)));
        const nose = py < -0.16 && py > -0.46 ? smooth(1.2, 0.6, abs(f) / (0.05 + (-0.16 - py) * 0.32)) : 0, teeth = py < -0.6 && abs(f) < 0.34 ? 0.35 + 0.65 * smooth(0.35, 0.1, abs(((f * 9) % 1 + 1) % 1 - 0.5)) : 0, brow = smooth(0.1, 0.02, abs(py - 0.24)) * smooth(0.6, 0.3, abs(f)) * 0.06;
        high += brow - eye * 0.62 - nose * 0.45 - teeth * 0.1; soot = max(soot, eye * 0.93, nose * 0.9, teeth * 0.5);
      } else soot = max(soot, smooth(0.014, 0.002, abs(fbm(u, v, 9, 71, 3) - 0.5)) * 0.6);
      if (high > h - 0.02) { h = high; dark = soot; own = head.own; warm = head.warm; }
    }
    const age = fbm(u, v, 9, 44), grime = smooth(0.35, 0.75, fbm(u, v, 5, 47)), b = (0.34 + clamp(h) * 0.4) * (0.74 + own * 0.42) * (1 - dark * 0.86) * (0.78 + age * 0.4) * (1 - grime * 0.22);
    return { h: h * 1.35 + fbm(u, v, 60, 45, 2) * 0.05, rgb: [b * 1.02, b * (0.9 + warm * 0.05), b * (0.68 + warm * 0.16)], rough: 0.7 + age * 0.2, bump: 2.1 };
  },
};

// One surface per message, so several workers can share the pile.
self.onmessage = async ({ data: { size, name } }) => {
  try {
    const n = size * size, colour = new Uint8Array(n * 4), relief = new Uint8Array(n * 4), missing = [], s = stuff[name], base = 0;
    {
      const from = s.from ?? {}, kinds = Object.keys(from), got = {};
      await Promise.all(kinds.map(async k => { try { got[k] = await pixels(from[k], size); } catch (error) { missing.push(String(error)); } }));
      const { diff, nor, rough, hra } = got, paint = painters[s.draw];
      let mean = 0; if (diff) { for (let i = 0; i < n * 4; i += 64) mean += diff[i] + diff[i + 1] + diff[i + 2]; mean /= n / 16 * 3; }
      const field = paint ? new Float32Array(n) : null; let bump = 1;
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const i = y * size + x, o = i * 4, k = base + o;
        // Pictures run top-down, walls run bottom-up.
        const u = x / size, v = 1 - (y + 0.5) / size;
        let r = diff ? diff[o] : 170, g = diff ? diff[o + 1] : 170, b = diff ? diff[o + 2] : 170, ro = rough ? rough[o] : hra ? hra[o + 1] : 205;
        if (s.grey) { const l = r * 0.3 + g * 0.59 + b * 0.11; r = mix(r, l, s.grey); g = mix(g, l, s.grey); b = mix(b, l, s.grey); }
        const lum = (r + g + b) / 3;
        if (paint) {
          const p = paint(u, v); field[i] = p.h; bump = p.bump ?? 1.3;
          if (p.rgb) { r = p.rgb[0] * 255; g = p.rgb[1] * 255; b = p.rgb[2] * 255; }
          else {
            // Keep the photographed grain, but set the brightness and hue of the whole picture ourselves.
            const grain = mean ? mix(1, lum / mean, 0.75) : 1, l = 172 * p.shade * grain, t = p.tint * 16;
            r = l * 1.02 + t; g = l + t * 0.2; b = l * 0.965 - t * 0.6;
          }
          ro = p.rough * 255;
        }
        colour[k] = clamp(r, 0, 255); colour[k + 1] = clamp(g, 0, 255); colour[k + 2] = clamp(b, 0, 255); colour[k + 3] = clamp(ro, 0, 255);
        relief[k] = nor ? nor[o] : 128; relief[k + 1] = nor ? nor[o + 1] : 128;
        relief[k + 2] = hra ? hra[o + 2] : clamp(150 + (lum - (mean || lum)) * 1.6, 60, 255);
        relief[k + 3] = hra ? hra[o] : clamp(128 + (lum - (mean || lum)) * 1.4, 0, 255);
      }
      if (field) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const i = y * size + x, k = base + i * 4, at = (a, c) => field[((c + size) % size) * size + (a + size) % size], step = size / 512;
        const dx = (at(x - 1, y) - at(x + 1, y)) * bump * step * 2.4, dy = (at(x, y + 1) - at(x, y - 1)) * bump * step * 2.4;
        const nx = (nor ? relief[k] / 127.5 - 1 : 0) * 0.7 + dx, ny = (nor ? relief[k + 1] / 127.5 - 1 : 0) * 0.7 + dy, l = hypot(nx, ny, 1);
        relief[k] = (nx / l * 0.5 + 0.5) * 255; relief[k + 1] = (ny / l * 0.5 + 0.5) * 255;
        relief[k + 2] = clamp(120 + field[i] * 135, 40, 255); relief[k + 3] = clamp(field[i] * 220, 0, 255);
      }
    }
    self.postMessage({ layer: s.layer, colour, relief, missing }, [colour.buffer, relief.buffer]);
  } catch (error) { self.postMessage({ error: String(error?.stack ?? error) }); }
};
