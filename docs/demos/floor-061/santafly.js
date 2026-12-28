// 圣诞老人怎么飞（2026-12-24 用户「我要抬头就可以看到圣诞老人 跟要大一点」）
//   以前：照全塔共用的排班，三分钟一趟、只在很低的天边（离地平线 10～20 度），抬头看不到。
//   现在：你一抬头（镜头往上 12 度以上），先看这个方向哪里的天空是空的（没被房子挡住），挑看得到最久的一条线，从你头顶横过去；
//         飞完歇几秒，还在抬头就从另一边再来一趟。平常不抬头，四十几秒也会从前面的屋顶上空飞过一次。
//   这里只管「现在在哪、往哪飞、多亮」，样子在 night.js（平的）或 santa.js（立体的）
import * as THREE from 'three';

const { sin, cos, tan, asin, atan2, max, min, abs, PI, hypot, sqrt } = Math, D2R = PI / 180, clamp = (x, a, b) => max(a, min(b, x)), S3 = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
export const SANTA_H = { fn: null };   // fn(x, z)＝那里的屋顶、塔最高到几米（map.js 填；没有东西回 -1e9）

// 房子的高低图（4 米一格）：houses＝[{ x, z, w, d, yaw, top, roof }]；extra＝[[x, z, 半径, 高], …]（城堡、塔）
export function roofMap(houses, extra, [x0, z0, span] = [-640, -1360, 1280], S = 4) {
  const n = Math.ceil(span / S), G = new Float32Array(n * n).fill(-1e9), put = (i, j, y) => { if (i >= 0 && j >= 0 && i < n && j < n && y > G[j * n + i]) G[j * n + i] = y; };
  for (const h of houses) { const c = cos(h.yaw), s = sin(h.yaw), r = hypot(h.w, h.d) / 2, m = min(h.w, h.d) / 2; for (let j = Math.floor((h.z - r - z0) / S); j <= Math.floor((h.z + r - z0) / S); j++) for (let i = Math.floor((h.x - r - x0) / S); i <= Math.floor((h.x + r - x0) / S); i++) { const dx = x0 + (i + 0.5) * S - h.x, dz = z0 + (j + 0.5) * S - h.z, e = min(h.w / 2 - abs(dx * c + dz * s), h.d / 2 - abs(-dx * s + dz * c)); if (e > -S * 0.5) put(i, j, h.top + h.roof * clamp(e / m, 0, 1)); } }
  for (const [x, z, r, y] of extra) for (let j = Math.floor((z - r - z0) / S); j <= Math.floor((z + r - z0) / S); j++) for (let i = Math.floor((x - r - x0) / S); i <= Math.floor((x + r - x0) / S); i++) if (hypot(x0 + (i + 0.5) * S - x, z0 + (j + 0.5) * S - z) < r) put(i, j, y);
  return (x, z) => { const i = Math.floor((x - x0) / S), j = Math.floor((z - z0) / S); return i >= 0 && j >= 0 && i < n && j < n ? G[j * n + i] : -1e9; };
}

// scale＝放大几倍；R0＝最近的时候离镜头几米；solid＝立体的那份（真的在空中，要从屋顶上面过，可以顺着街飞）
const BEND = 150;   // 大弯的半径（米）
export function santaFly({ scale = 2.6, R0 = 84, seed = 61, solid = false, speed = solid ? 12 : 15 } = {}) {
  let P = null, wait = 7, up = 0, side = 1, n = 0, sd = seed; const rnd = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; };
  const f = new THREE.Vector3(), O = { pos: new THREE.Vector3(), dir: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), k: 0, scale, dist: 1, low: false }, v = new THREE.Vector3();
  // 天际线：从镜头往四周看，每个方向的房子挡到几度（NA 个方向，0 度＝正北 -z，往东为正）
  const NA = 144, SK = new Float32Array(NA), skyline = (cam) => { const H = SANTA_H.fn; for (let a = 0; a < NA; a++) { let m = 0; if (H) { const t = (a / NA) * 2 * PI, x = sin(t), z = -cos(t); for (let r = 4; r < 420; r *= 1.045) m = max(m, (H(cam.x + x * r, cam.z + z * r) - cam.y) / r); } SK[a] = Math.atan(m) / D2R; } }, skyAt = (az) => { const a = (((az / (2 * PI)) % 1) + 1) % 1 * NA, i = Math.floor(a), u = a - i; return max(SK[i % NA] * (1 - u), 0) + SK[(i + 1) % NA] * u; };
  // 新的一趟：试很多条线，挑「看得到最久、又大」的那条
  function start(cam, yaw, el, hh, hv, low) {
    side = -side; n++; skyline(cam); const az0 = -yaw, R = R0 * (0.95 + 0.12 * rnd()) * (low ? 1.5 : 1); let best = null;   // az＝从正北往东几度（弧度）；镜头朝 yaw 看＝往 (-sin yaw, -cos yaw)
    const view = (x, y, z) => { const d = hypot(x, z), e = Math.atan2(y, d) / D2R, a = atan2(x, -z); let da = a - az0; da = atan2(sin(da), cos(da)); return [abs(da) < hh * 0.97 && abs(e - el) < hv * 0.93 && e > skyAt(a) + 1.5, sqrt(d * d + y * y), 1 - 0.55 * (abs(e - el) / hv) ** 2]; };   // 第三格：离画面中间多近
    for (const e0 of low ? [8, 10.5, 13, 16, 19, 23, 27, 32, 38] : [el - 6, el, el + 6, el + 12, el + 18, el + 24]) for (const da of [-0.42, -0.2, 0, 0.2, 0.42]) for (const sl of solid ? [-58, -38, -18, 0, 18, 38, 58] : [-48, -24, 0, 24, 48]) for (const sg of [side, -side]) {
      const e = clamp(e0, low ? 7 : 12, 66) * D2R, az = az0 + da * hh, fx = sin(az), fz = -cos(az), c = cos(sl * D2R), s = sin(sl * D2R), ex = sg * (cos(az) * c + fx * s), ez = sg * (sin(az) * c + fz * s), mx = fx * cos(e) * R, mz = fz * cos(e) * R; let my = sin(e) * R;
      let cx = -ez, cz = ex; if (cx * mx + cz * mz > 0) { cx = -cx; cz = -cz; } const bq = solid ? 1 / (2 * BEND) : 0;   // (cx, cz)＝横着指向你那一边：立体的那份飞一个绕着你的大弯
      if (solid && SANTA_H.fn) for (let q = -170; q <= 170; q += 10) { const w = q * q * bq; my = max(my, SANTA_H.fn(cam.x + mx + ex * q + cx * w, cam.z + mz + ez * q + cz * w) + 17 - cam.y); }   // 立体的：屋顶、塔都要从下面过
      let sc = 0, a = 1e9, b = -1e9; for (let q = low ? -168 : -126; q <= (low ? 168 : 126); q += 7) { const w = q * q * bq, X = mx + ex * q + cx * w, Z = mz + ez * q + cz * w, [ok, d, mid] = view(X, my, Z); if (ok) { let g = mid; if (solid) { const tx = ex + cx * q * bq * 2, tz = ez + cz * q * bq * 2, c = (tx * X + tz * Z) / (hypot(tx, tz) * hypot(X, Z)); g *= 0.08 + 0.92 * (1 - c * c) ** 1.5; } sc += min(1.6, R0 / d) * g; a = min(a, q); b = max(b, q); } }   // g＝侧面对着你几成
      sc *= (sg === side ? 1.12 : 1) * (1 - 0.1 * abs(da)); if (!best || sc > best.sc) best = { sc, mx, my, mz, ex, ez, a, b, cx, cz };
    }
    if (best.a > best.b) { best.a = -90; best.b = 120; }
    P = { mid: new THREE.Vector3(cam.x + best.mx, cam.y + best.my, cam.z + best.mz), ex: best.ex, ez: best.ez, cx: best.cx, cz: best.cz, s: best.a - 26, s0: best.a - 26, s1: best.b + (solid ? 60 : 80), k: 0, low, bump: 1.6 + 1.6 * rnd(), ph: rnd() * 6.28, v: speed * (low ? 1.12 : 1), sc: best.sc };   // 从看得到的地方外面一点点开始，一两秒就出现
  }
  // 这一点现在看不看得到：在画面里、又没有被屋顶挡住
  const p0 = new THREE.Vector3(), sees = (cam, q, hh, hv) => { const x = q.x - cam.x, y = q.y - cam.y, z = q.z - cam.z, d = hypot(x, z), l = hypot(d, y); if ((x * f.x + y * f.y + z * f.z) / l < cos(max(hh, hv * D2R) + 4 * D2R)) return false; const H = SANTA_H.fn; if (H) for (let r = 4; r < min(d, 420); r *= 1.07) if (H(cam.x + (x / d) * r, cam.z + (z / d) * r) > cam.y + (y / d) * r) return false; return true; };
  const at = (s, o) => { const w = solid ? (s * s) / (2 * BEND) : 0; return o.set(P.mid.x + P.ex * s + P.cx * w, P.mid.y + P.bump * sin(s * 0.021 + P.ph) + 0.35 * sin(s * 0.13), P.mid.z + P.ez * s + P.cz * w); };
  return {
    O,
    // 每一格叫一次：dt 秒；on＝要不要飞（圣诞节那几天）。回 O（没有在飞时 O.k＝0）
    update(dt, camera, on = true) {
      dt = min(dt, 0.1); camera.getWorldDirection(f); const el = asin(clamp(f.y, -1, 1)) / D2R, yaw = atan2(-f.x, -f.z), hh = Math.atan(1 / camera.projectionMatrix.elements[0]), hv = Math.atan(1 / camera.projectionMatrix.elements[5]) / D2R;
      up = el > 12 ? up + dt : 0; if (!on) { O.k = 0; P = null; return O; }
      if (P) {
        P.s += P.v * dt; at(P.s, O.pos); v.copy(O.pos).sub(camera.position); O.dist = v.length(); const L = P;
        P.k = min(1, P.k + dt * 1.8); if (up > 0.3 && !P.gone && P.s > P.s0 + 6) { let ok = false; for (let t = 0; t <= 2.2 && !ok; t += 0.55) ok = sees(camera.position, at(L.s + L.v * t, p0), hh, hv); if (!ok) P.gone = 1; }   // 你抬头了，可是他现在在房子后面、两秒内也不会出来：换一趟到你眼前
        if (P.gone) P.g = (P.g || 0) + dt * 4; O.k = S3(P.k) * S3((P.s1 - P.s) / 34) * (1 - min(1, P.g || 0)); at(P.s + 1, v); O.dir.copy(v).sub(O.pos).normalize(); O.low = P.low;
        { // 倾斜：背往你这边歪（越高歪越多，最多 34 度），就像飞机绕着你转弯
          const hx = camera.position.x - O.pos.x, hz = camera.position.z - O.pos.z, t = hx * O.dir.x + hz * O.dir.z, ux = hx - O.dir.x * t, uz = hz - O.dir.z * t, l = hypot(ux, uz) || 1, e = asin(clamp((O.pos.y - camera.position.y) / O.dist, -1, 1)) / D2R, b = clamp((e - 6) * 0.95, 0, 34) * D2R * min(1, l / 30); O.up.set((ux / l) * sin(b), cos(b), (uz / l) * sin(b)); }
        if (P.s >= P.s1 || (P.g || 0) >= 1) { const q = up > 0.3; wait = q ? (P.gone ? 0.15 : 2 + 2 * rnd()) : 26 + 14 * rnd(); P = null; O.k = 0; }
      } else {
        O.k = 0; wait -= dt; if (up > 0.35 && wait > 4.6) wait = 0;   // 一抬头就来，不用等
        if (wait <= 0) start(camera.position, yaw, up > 0.35 ? el : max(el, -6), hh, hv, !(up > 0.35));
      }
      return O;
    },
    go(camera, t = 0) { camera.getWorldDirection(f); const e = asin(clamp(f.y, -1, 1)) / D2R; start(camera.position, atan2(-f.x, -f.z), e, Math.atan(1 / camera.projectionMatrix.elements[0]), Math.atan(1 / camera.projectionMatrix.elements[5]) / D2R, e < 12); P.k = 1; if (t) P.s = P.s0 + (P.s1 - P.s0) * t; },   // 检查、拍照用：马上来一趟，直接跳到几成
    seek(t) { if (P) { P.s = P.s0 + (P.s1 - P.s0) * t; P.k = 1; } },
    probe: () => ({ on: !!P, n, s: P ? +P.s.toFixed(1) : null, from: P ? [+P.s0.toFixed(0), +P.s1.toFixed(0)] : null, score: P ? +P.sc.toFixed(1) : null, k: +O.k.toFixed(2), wait: +wait.toFixed(1), up: +up.toFixed(2), dist: +O.dist.toFixed(0), low: O.low, pos: O.pos.toArray().map((x) => +x.toFixed(1)) }),
  };
}
void tan;
