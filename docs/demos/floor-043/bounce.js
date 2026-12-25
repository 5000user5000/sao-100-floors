import { stream } from './chance.js';

// 間接光的純計算部分，可在背景執行緒執行。
export const NX = 108,
  NY = 51,
  NZ = 120,
  slice = NX * NY,
  EDGE = 0xffffffff;
export const W = NX / 3,
  H = NY / 3,
  D = NZ / 3;
// 追蹤第 from 到 to 層探針。亂數照整體順序往下用，skip 是前面各層已用掉的個數，
// 因此分給幾個執行緒，結果都與一次算完相同。tally 只計算這幾層會用掉多少亂數。
export function march({ cells, sun, light, evening, span, from = 0, to = D, skip = 0, tally = false }) {
  // 外圍加一層邊界格，走到邊界即離開，逐格前進時只需讀一次。
  const PX = NX + 2,
    layer = PX * (NY + 2),
    grid = new Uint32Array(layer * (NZ + 2)).fill(EDGE);
  for (let z = 0; z < NZ; z++)
    for (let y = 0; y < NY; y++) {
      const row = y * NX + z * slice;
      grid.set(cells.subarray(row, row + NX), 1 + (y + 1) * PX + (z + 1) * layer);
    }
  // DDA 逐格追蹤，記錄最後的空格及命中面的朝向。
  let last = 0,
    side = 0;
  function trace(at, dx, dy, dz) {
    const sx = dx < 0 ? -1 : 1,
      sy = dy < 0 ? -PX : PX,
      sz = dz < 0 ? -layer : layer;
    const rx = 1 / Math.max(0.00001, Math.abs(dx)),
      ry = 1 / Math.max(0.00001, Math.abs(dy)),
      rz = 1 / Math.max(0.00001, Math.abs(dz));
    let tx = 0.5 * rx,
      ty = 0.5 * ry,
      tz = 0.5 * rz;
    while (true) {
      let next;
      if (tx < ty && tx < tz) {
        next = at + sx;
        tx += rx;
      } else if (ty < tz) {
        next = at + sy;
        ty += ry;
      } else {
        next = at + sz;
        tz += rz;
      }
      const surface = grid[next];
      if (surface) {
        if (surface === EDGE) return 0;
        last = at;
        side = at - next;
        return surface;
      }
      at = next;
    }
  }
  const scale = { x: NX / span[0], y: NY / span[1], z: NZ / span[2] };
  const data = new Uint8Array(tally ? 0 : W * H * (to - from) * 4),
    moment = new Uint8Array(data.length),
    daylight = new Uint8Array(data.length),
    rng = stream(571),
    count = 64;
  const directions = Array.from({ length: count }, (_, n) => {
    const y = ((n + 0.5) * 2) / count - 1,
      r = Math.sqrt(1 - y * y),
      a = n * 2.399963;
    return [r * Math.cos(a), y, r * Math.sin(a)];
  });
  const seat = (i, j, k) => i * 3 + 2 + (j * 3 + 2) * PX + (k * 3 + 2) * layer;
  if (tally) {
    let used = 0;
    for (let k = from; k < to; k++)
      for (let j = 0; j < H; j++)
        for (let i = 0; i < W; i++)
          for (let n = 0; n < count; n++) {
            const d = directions[n];
            const hit = trace(seat(i, j, k), d[0] * scale.x, d[1] * scale.y, d[2] * scale.z);
            if (hit && !(hit & 0x2000000)) used += 2;
          }
    return used;
  }
  rng.skip(skip);
  // 同一格朝太陽的遮擋不會變，查過就記住。1 是照得到，2 是被擋住。
  const sunlit = new Uint8Array(grid.length);
  function shaded(at) {
    return (sunlit[at] ||= trace(at, sun.x * scale.x, sun.y * scale.y, sun.z * scale.z) ? 2 : 1) === 2;
  }
  const ambient = evening ? 0.22 : 0.44;
  for (let k = from; k < to; k++)
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const x = i * 3 + 1,
          y = j * 3 + 1,
          z = k * 3 + 1,
          home = seat(i, j, k),
          idx = 4 * (i + W * (j + (k - from) * H));
        let R = 0,
          G = 0,
          B = 0,
          sky = 0,
          mx = 0,
          my = 0,
          mz = 0,
          bx = 0,
          by = 0,
          bz = 0;
        for (let n = 0; n < count; n++) {
          const startLight = 0.2126 * R + 0.7152 * G + 0.0722 * B;
          const way = directions[n];
          let dx = way[0],
            dy = way[1],
            dz = way[2],
            at = home;
          let tr = 1,
            tg = 1,
            tb = 1;
          for (let bounce = 0; bounce < 3; bounce++) {
            const hit = trace(at, dx * scale.x, dy * scale.y, dz * scale.z);
            if (!hit) {
              if (dy > 0) {
                if (!bounce) {
                  sky += 2;
                  bx += dx;
                  by += dy;
                  bz += dz;
                } else {
                  R += tr * ambient * 0.69;
                  G += tg * ambient * 0.86;
                  B += tb * ambient;
                }
              }
              break;
            }
            if (hit & 0x2000000) {
              R += tr * 0.79;
              G += tg * 0.119;
              B += tb * 0.014;
              break;
            }
            if (bounce === 2) break;
            tr *= ((hit >> 16) & 255) / 255;
            tg *= ((hit >> 8) & 255) / 255;
            tb *= (hit & 255) / 255;
            const a = side === 1 || side === -1 ? side : 0,
              b = side === PX ? 1 : side === -PX ? -1 : 0,
              c = side === layer ? 1 : side === -layer ? -1 : 0;
            at = last;
            const facing = a * sun.x + b * sun.y + c * sun.z;
            if (facing > 0 && !shaded(at)) {
              R += tr * light.r * facing;
              G += tg * light.g * facing;
              B += tb * light.b * facing;
            }
            if (!bounce) {
              // 餘弦加權的半球方向。
              const t = rng() * Math.PI * 2,
                r = Math.sqrt(rng()),
                h = Math.sqrt(1 - r * r),
                u = r * Math.cos(t),
                v = r * Math.sin(t);
              dx = a ? a * h : u;
              dy = b ? b * h : a ? u : v;
              dz = c ? c * h : v;
            }
          }
          // 以入射亮度的一階矩保留反射光的主方向。
          const energy = 0.2126 * R + 0.7152 * G + 0.0722 * B - startLight;
          mx += directions[n][0] * energy;
          my += directions[n][1] * energy;
          mz += directions[n][2] * energy;
        }
        const inv = 127 / (0.2126 * R + 0.7152 * G + 0.0722 * B + 1e-5);
        // 可見天穹的一階矩，給背向天空的牆面較少冷色環境光。
        daylight[idx] = Math.round(128 + (bx * 254) / count);
        daylight[idx + 1] = Math.round(128 + (by * 254) / count);
        daylight[idx + 2] = Math.round(128 + (bz * 254) / count);
        daylight[idx + 3] = Math.round((255 * sky) / count);
        moment[idx] = Math.round(128 + mx * inv);
        moment[idx + 1] = Math.round(128 + my * inv);
        moment[idx + 2] = Math.round(128 + mz * inv);
        moment[idx + 3] = cells[x + y * NX + z * slice] ? 0 : 255;
        data[idx] = Math.min(255, Math.round((510 * R) / count));
        data[idx + 1] = Math.min(255, Math.round((510 * G) / count));
        data[idx + 2] = Math.min(255, Math.round((510 * B) / count));
        data[idx + 3] = Math.round((255 * sky) / count);
      }
  return { data, moment, daylight };
}

export function solve(input) {
  return refine(input.cells, march(input));
}
export function refine(cells, { data, moment, daylight }) {
  // 在相鄰探針間沿三個主軸測試遮擋，跨越牆壁的樣本不參與間接光濾波。
  const smooth = new Uint8Array(data),
    axes = [
      [1, 4],
      [NX, 4 * W],
      [slice, 4 * W * H],
    ],
    sides = [-1, 1];
  for (let k = 1; k < D - 1; k++)
    for (let j = 1; j < H - 1; j++)
      for (let i = 1; i < W - 1; i++) {
        const idx = 4 * (i + W * (j + k * H));
        if (!moment[idx + 3]) continue;
        const start = 3 * i + 1 + (3 * j + 1) * NX + (3 * k + 1) * slice;
        let w = 5,
          r = data[idx] * w,
          g = data[idx + 1] * w,
          b = data[idx + 2] * w;
        for (const [cell, delta] of axes)
          for (const s of sides) {
            const other = idx + s * delta;
            if (!moment[other + 3] || cells[start + s * cell] || cells[start + s * 2 * cell]) continue;
            const a = 1 / (1 + Math.abs(data[idx + 3] - data[other + 3]) / 39);
            w += a;
            r += a * data[other];
            g += a * data[other + 1];
            b += a * data[other + 2];
          }
        smooth[idx] = Math.round(r / w);
        smooth[idx + 1] = Math.round(g / w);
        smooth[idx + 2] = Math.round(b / w);
      }
  return { smooth, moment, daylight };
}
