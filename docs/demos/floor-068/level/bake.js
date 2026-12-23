// Soaks the whole plan in its own lamplight: a coarse volume of light, its direction, open sky and moon · MIT · AI-assisted · @5000user5000
import { archHeight, archRise, clamp } from './plan.js';

const { abs, min, max, floor, ceil, sqrt, hypot, round, sin, cos } = Math;

export const CELL = 1.5;
const HALF = CELL / 2;

// Fill a grid of half cells with everything light cannot pass.
function solidGrid(parts, [x0, y0, z0], [nx, ny, nz]) {
  const grid = new Uint8Array(nx * ny * nz);
  const fill = (ax, bx, ay, by, az, bz, inside) => {
    const i0 = max(0, floor((ax - x0) / HALF)), i1 = min(nx - 1, floor((bx - x0) / HALF)), j0 = max(0, floor((ay - y0) / HALF)), j1 = min(ny - 1, floor((by - y0) / HALF)), k0 = max(0, floor((az - z0) / HALF)), k1 = min(nz - 1, floor((bz - z0) / HALF));
    for (let j = j0; j <= j1; j++) for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) {
      const at = (j * nz + k) * nx + i;
      if (!grid[at] && inside(x0 + (i + 0.5) * HALF, y0 + (j + 0.5) * HALF, z0 + (k + 0.5) * HALF)) grid[at] = 1;
    }
  };
  const thin = v => max(v, HALF * 0.52);
  // An upright block, or a slope when the two heights differ along its own z.
  const slab = (cx, cz, hx, hz, yaw, low0, low1, high0, high1) => {
    const c = cos(yaw), s = sin(yaw), ex = abs(c) * hx + abs(s) * hz, ez = abs(s) * hx + abs(c) * hz;
    hx = thin(hx); hz = thin(hz);
    fill(cx - ex, cx + ex, min(low0, low1) - 0.4, max(high0, high1) + 0.4, cz - ez, cz + ez, (x, y, z) => {
      const dx = x - cx, dz = z - cz, lx = dx * c - dz * s, lz = dx * s + dz * c;
      if (abs(lx) > hx || abs(lz) > hz) return false;
      const t = clamp(lz / hz * 0.5 + 0.5, 0, 1), lo = low0 + (low1 - low0) * t, hi = high0 + (high1 - high0) * t, mid = (lo + hi) / 2, half = thin((hi - lo) / 2);
      return abs(y - mid) <= half;
    });
  };
  for (const p of parts) {
    if (p.k === 'slab') { const [a, b, c, d] = p.r; slab((a + c) / 2, (b + d) / 2, (c - a) / 2, (d - b) / 2, 0, p.y - p.t, p.y - p.t, p.y, p.y); }
    else if (p.k === 'stairs' || p.k === 'ramp') { const dx = p.b[0] - p.a[0], dz = p.b[2] - p.a[2], low = p.solid; slab((p.a[0] + p.b[0]) / 2, (p.a[2] + p.b[2]) / 2, p.w / 2, hypot(dx, dz) / 2, Math.atan2(dx, dz), low ?? p.a[1] - p.t, low ?? p.b[1] - p.t, p.a[1], p.b[1]); }
    else if (p.k === 'box') { const [sx, sy, sz] = p.size; if (!p.tilt && !p.roll && sy > 0.5 && max(sx, sz) > 0.7 && min(sx, sz) > 0.3) slab(p.at[0], p.at[2], sx / 2, sz / 2, p.yaw ?? 0, p.at[1], p.at[1], p.at[1] + sy, p.at[1] + sy); }
    else if (p.k === 'pier') fill(p.at[0] - p.r, p.at[0] + p.r, p.at[1], p.at[1] + p.h, p.at[2] - p.r, p.at[2] + p.r, (x, y, z) => hypot(x - p.at[0], z - p.at[2]) < thin(p.r));
    else if (p.k === 'turn') { const r = max(...p.form.map(f => f[0])); if (r > 0.45 && !p.tilt && !p.roll) fill(p.at[0] - r, p.at[0] + r, p.at[1] + p.form[0][1], p.at[1] + p.form.at(-1)[1], p.at[2] - r, p.at[2] + r, (x, y, z) => { const h = y - p.at[1]; let i = 1; while (i < p.form.length - 1 && p.form[i][1] < h) i++; const [ra, ya] = p.form[i - 1], [rb, yb] = p.form[i]; return hypot(x - p.at[0], z - p.at[2]) < ra + (rb - ra) * clamp((h - ya) / (yb - ya || 1), 0, 1); }); }
    else if (p.k === 'ring') fill(p.x - p.r1, p.x + p.r1, min(p.y0, p.y1) - p.t - 0.4, max(p.y0, p.y1), p.z - p.r1, p.z + p.r1, (x, y, z) => {
      const d = hypot(x - p.x, z - p.z); if (d < p.r0 || d > p.r1) return false;
      let a = Math.atan2(x - p.x, z - p.z); while (a < min(p.a0, p.a1)) a += Math.PI * 2;
      for (; a <= max(p.a0, p.a1) + 1e-6; a += Math.PI * 2) { const h = p.y0 + (p.y1 - p.y0) * (a - p.a0) / (p.a1 - p.a0); if (abs(y - h + p.t / 2) <= thin(p.t / 2)) return true; }
      return false;
    });
    else if (p.k === 'wall') {
      const cx = (p.p[0] + p.q[0]) / 2, cz = (p.p[1] + p.q[1]) / 2, c = cos(p.yaw), s = sin(p.yaw), hx = p.len / 2, hz = thin(p.t / 2), ex = abs(c) * hx + abs(s) * hz, ez = abs(s) * hx + abs(c) * hz;
      const top = p.top ? max(...p.top.map(k => k[1])) : p.h, open = p.holes.filter(o => !o.glass && !o.shut && !o.leaf);
      fill(cx - ex, cx + ex, p.y, p.y + top, cz - ez, cz + ez, (x, y, z) => {
        const dx = x - cx, dz = z - cz, lx = dx * c - dz * s, lz = dx * s + dz * c;
        if (abs(lx) > hx || abs(lz) > hz) return false;
        const u = lx + hx, v = y - p.y;
        if (p.top) { let i = 1; while (i < p.top.length - 1 && p.top[i][0] < u) i++; const [xa, ya] = p.top[i - 1], [xb, yb] = p.top[i]; if (v > ya + (yb - ya) * clamp((u - xa) / (xb - xa || 1), 0, 1)) return false; }
        for (const o of open) if (abs(u - o.at) < o.w / 2) { const r = archRise(o); if (v > o.sill && v < o.sill + o.h - r + archHeight(u - o.at, o.w, r)) return false; }
        return true;
      });
    } else if (p.k === 'roof') {
      const [a, b, c, d] = p.r, turn = p.along === 'x', half = (turn ? d - b : c - a) / 2, cx = (a + c) / 2, cz = (b + d) / 2;
      fill(a, c, p.y, p.y + p.h, b, d, (x, y, z) => { const e = abs(turn ? z - cz : x - cx), h = p.y + p.h * (1 - e / half); return y < h + 0.2 && y > h - 0.9; });
    } else if (p.k === 'vault') {
      const [a, b, c, d] = p.r, wx = c - a, wz = d - b;
      fill(a, c, p.y, p.y + p.rise + 1.2, b, d, (x, y, z) => { const h = p.y + max(archHeight(x - (a + c) / 2, wx, p.rise), archHeight(z - (b + d) / 2, wz, p.rise)); return y > h && y < h + 1; });
    } else if (p.k === 'cliff') for (let i = 0; i + 1 < p.line.length; i++) { const [ax, az] = p.line[i], [bx, bz] = p.line[i + 1], l = hypot(bx - ax, bz - az), yaw = Math.atan2(-(bz - az), bx - ax); slab((ax + bx) / 2 + (bz - az) / l * 0.8, (az + bz) / 2 - (bx - ax) / l * 0.8, l / 2, 0.9, yaw, p.y0, p.y0, p.y1, p.y1); }
  }
  return grid;
}

export function bake({ parts, lamps, bounds: [lowest, highest], moon }, report = () => {}) {
  const size = [0, 1, 2].map(i => ceil((highest[i] - lowest[i]) / CELL)), [nx, ny, nz] = size, fx = nx * 2, fy = ny * 2, fz = nz * 2, count = nx * ny * nz;
  const [x0, y0, z0] = lowest;
  const grid = solidGrid(parts, lowest, [fx, fy, fz]);
  report(0.25);
  const blocked = (x, y, z) => {
    const i = (x - x0) / HALF | 0, j = (y - y0) / HALF | 0, k = (z - z0) / HALF | 0;
    return i >= 0 && j >= 0 && k >= 0 && i < fx && j < fy && k < fz && grid[(j * fz + k) * fx + i];
  };
  // Where in each coarse cell there is air, and how much.
  const air = new Float32Array(count), spot = new Float32Array(count * 3);
  for (let j = 0, c = 0; j < ny; j++) for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++, c++) {
    let n = 0, sx = 0, sy = 0, sz = 0;
    for (let a = 0; a < 8; a++) {
      const p = i * 2 + (a & 1), q = j * 2 + (a >> 1 & 1), r = k * 2 + (a >> 2);
      if (!grid[(q * fz + r) * fx + p]) { n++; sx += p; sy += q; sz += r; }
    }
    air[c] = n / 8;
    if (n) { spot[c * 3] = x0 + (sx / n + 0.5) * HALF; spot[c * 3 + 1] = y0 + (sy / n + 0.5) * HALF; spot[c * 3 + 2] = z0 + (sz / n + 0.5) * HALF; }
  }

  // Open sky, swept from the top down in a dozen directions.
  const sky = new Float32Array(count), ways = [[0, 0, 1.4]];
  for (let a = 0; a < 6; a++) ways.push([0.55 * sin(a * 1.047), 0.55 * cos(a * 1.047), 1]);
  for (let a = 0; a < 5; a++) ways.push([1.35 * sin(a * 1.257 + 0.4), 1.35 * cos(a * 1.257 + 0.4), 0.7]);
  const whole = ways.reduce((s, w) => s + w[2], 0);
  let above = new Float32Array(fx * fz), here = new Float32Array(fx * fz);
  for (const [dx, dz, weight] of ways) {
    above.fill(1);
    const ox = floor(dx), oz = floor(dz), u = dx - ox, v = dz - oz;
    for (let j = fy - 1; j >= 0; j--) {
      const row = j * fz * fx, cy = j >> 1;
      for (let k = 0; k < fz; k++) for (let i = 0; i < fx; i++) {
        const at = k * fx + i;
        if (grid[row + at]) { here[at] = 0; continue; }
        const a = min(fx - 1, max(0, i + ox)), b = min(fx - 1, a + 1), c = min(fz - 1, max(0, k + oz)), d = min(fz - 1, c + 1);
        const seen = (above[c * fx + a] * (1 - u) + above[c * fx + b] * u) * (1 - v) + (above[d * fx + a] * (1 - u) + above[d * fx + b] * u) * v;
        here[at] = seen;
        if (seen > 0.001) sky[(cy * nz + (k >> 1)) * nx + (i >> 1)] += seen * weight;
      }
      [above, here] = [here, above];
    }
  }
  for (let c = 0; c < count; c++) sky[c] = air[c] ? sky[c] / (whole * 8 * air[c]) : 0;
  report(0.5);

  // The moon hangs from the clock, close enough that its rays are not parallel.
  const lit = new Float32Array(count);
  for (let c = 0; c < count; c++) {
    if (!air[c] || sky[c] < 0.03) continue;
    let seen = 0;
    for (let s = 0; s < 2; s++) {
      const px = spot[c * 3] + (s ? 0.4 : -0.3), py = spot[c * 3 + 1] + (s ? 0.35 : -0.2), pz = spot[c * 3 + 2] + (s ? -0.3 : 0.35);
      const dx = moon[0] - px, dy = moon[1] - py, dz = moon[2] - pz, l = hypot(dx, dy, dz), step = 0.7, n = min(l / step, max(0, (highest[1] - py) / (dy / l) / step));
      let i = 2; for (; i < n; i++) { const t = i * step / l; if (blocked(px + dx * t, py + dy * t, pz + dz * t)) break; }
      if (i >= n) seen += 0.5;
    }
    lit[c] = seen;
  }
  report(0.62);

  const rgb = new Float32Array(count * 3), way = new Float32Array(count * 3);
  lamps.forEach((lamp, index) => {
    const [lx, ly, lz] = lamp.at, reach = lamp.reach, r = (lamp.color >> 16 & 255) / 255, g = (lamp.color >> 8 & 255) / 255, b = (lamp.color & 255) / 255, tint = [r ** 2.2, g ** 2.2, b ** 2.2];
    const i0 = max(0, floor((lx - reach - x0) / CELL)), i1 = min(nx - 1, floor((lx + reach - x0) / CELL)), j0 = max(0, floor((ly - reach - y0) / CELL)), j1 = min(ny - 1, floor((ly + reach - y0) / CELL)), k0 = max(0, floor((lz - reach - z0) / CELL)), k1 = min(nz - 1, floor((lz + reach - z0) / CELL));
    for (let j = j0; j <= j1; j++) for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) {
      const c = (j * nz + k) * nx + i;
      if (!air[c]) continue;
      const px = spot[c * 3], py = spot[c * 3 + 1], pz = spot[c * 3 + 2], dx = lx - px, dy = ly - py, dz = lz - pz, d2 = dx * dx + dy * dy + dz * dz, d = sqrt(d2);
      if (d > reach) continue;
      let seen = 1;
      if (d > 1.4) {
        seen = 0;
        for (let s = 0; s < 3; s++) {
          const ax = px + (s === 1 ? 0.35 : s === 2 ? -0.35 : 0), ay = py + (s === 1 ? 0.3 : s === 2 ? -0.1 : 0), az = pz + (s === 1 ? -0.35 : s === 2 ? 0.35 : 0), n = ceil((d - 0.9) / 0.55);
          let q = 1; for (; q < n; q++) { const t = q / n * (d - 0.9) / d; if (blocked(ax + (lx - ax) * t, ay + (ly - ay) * t, az + (lz - az) * t)) break; }
          if (q >= n) seen += 1 / 3;
        }
        if (!seen) continue;
      }
      let e = seen * lamp.power * (1 - (d / reach) ** 4) ** 2 / (d2 + 1.1);
      if (lamp.aim) { const [ax, ay, az] = lamp.aim, f = -(dx * ax + dy * ay + dz * az) / (d || 1); e *= clamp((f - 0.25) / 0.6, 0, 1) ** 1.5 * 1.6; }
      const lum = e * (tint[0] * 0.4 + tint[1] * 0.5 + tint[2] * 0.3);
      for (let q = 0; q < 3; q++) rgb[c * 3 + q] += e * tint[q];
      way[c * 3] += lum * dx / (d || 1); way[c * 3 + 1] += lum * dy / (d || 1); way[c * 3 + 2] += lum * dz / (d || 1);
    }
    if (index % 40 === 0) report(0.62 + 0.28 * index / lamps.length);
  });

  // Let the light spread a little, as it does off pale stone, and pull it into the walls so edges do not go dark.
  const near = [1, -1, nx, -nx, nx * nz, -nx * nz], lum = new Float32Array(count);
  for (let c = 0; c < count; c++) lum[c] = rgb[c * 3] * 0.4 + rgb[c * 3 + 1] * 0.5 + rgb[c * 3 + 2] * 0.3;
  let soft = rgb.slice(), next = new Float32Array(count * 3);
  for (let pass = 0; pass < 4; pass++) {
    for (let c = 0; c < count; c++) {
      if (!air[c]) { next[c * 3] = next[c * 3 + 1] = next[c * 3 + 2] = 0; continue; }
      let w = 1, r = soft[c * 3], g = soft[c * 3 + 1], b = soft[c * 3 + 2];
      for (const o of near) { const e = c + o; if (e < 0 || e >= count || !air[e]) continue; w++; r += soft[e * 3]; g += soft[e * 3 + 1]; b += soft[e * 3 + 2]; }
      next[c * 3] = r / w; next[c * 3 + 1] = g / w; next[c * 3 + 2] = b / w;
    }
    [soft, next] = [next, soft];
  }
  for (let c = 0; c < count; c++) for (let q = 0; q < 3; q++) rgb[c * 3 + q] = rgb[c * 3 + q] * 0.8 + soft[c * 3 + q] * 0.45;
  report(0.94);
  for (let pass = 0; pass < 2; pass++) {
    const fresh = [];
    for (let c = 0; c < count; c++) {
      if (air[c]) continue;
      let w = 0, r = 0, g = 0, b = 0, s = 0, m = 0, x = 0, y = 0, z = 0, l = 0;
      for (const o of near) { const e = c + o; if (e < 0 || e >= count || !air[e]) continue; w++; r += rgb[e * 3]; g += rgb[e * 3 + 1]; b += rgb[e * 3 + 2]; s += sky[e]; m += lit[e]; x += way[e * 3]; y += way[e * 3 + 1]; z += way[e * 3 + 2]; l += lum[e]; }
      if (w) fresh.push(c, r / w, g / w, b / w, s / w, m / w, x / w, y / w, z / w, l / w);
    }
    for (let i = 0; i < fresh.length; i += 10) { const c = fresh[i]; air[c] = 0.01; [rgb[c * 3], rgb[c * 3 + 1], rgb[c * 3 + 2], sky[c], lit[c], way[c * 3], way[c * 3 + 1], way[c * 3 + 2], lum[c]] = fresh.slice(i + 1, i + 10); }
  }

  const range = 16, light = new Uint8Array(count * 4), aim = new Uint8Array(count * 4);
  for (let c = 0; c < count; c++) {
    for (let q = 0; q < 3; q++) light[c * 4 + q] = min(255, round(sqrt(rgb[c * 3 + q] / range) * 255));
    light[c * 4 + 3] = round(clamp(sky[c], 0, 1) * 255);
    const l = lum[c] || 1;
    for (let q = 0; q < 3; q++) aim[c * 4 + q] = round(clamp(way[c * 3 + q] / l, -1, 1) * 127 + 128);
    aim[c * 4 + 3] = round(lit[c] * 255);
  }
  report(1);
  return { light, aim, size, range, low: lowest, span: size.map(n => n * CELL) };
}
