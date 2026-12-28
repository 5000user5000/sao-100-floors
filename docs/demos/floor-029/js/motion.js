// 動作資料：把動作捕捉與動作庫烘成 17 骨的共用片段，所有角色共用一份
import * as THREE from 'three';
export const B = ['Hips', 'Spine', 'Chest', 'Neck', 'Head', 'UpperArmL', 'LowerArmL', 'HandL', 'UpperArmR', 'LowerArmR', 'HandR', 'UpperLegL', 'LowerLegL', 'FootL', 'UpperLegR', 'LowerLegR', 'FootR'];
export const PAR = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15];
// 每幀 int16：17 骨×3（四元數虛部，w≥0）、髖心、左右腳踝、左右肩位移、根位移 x z、著地
export const ST = 51 + 3 + 6 + 6 + 2 + 1, PS = 1 / 8192, N = 68 + 15; // 姿勢陣列：四元數 68、位置 15
export class Motion {
  constructor(buf) { const v = new DataView(buf); if (v.getUint32(0, true) === 0x46546C67) { const j = v.getUint32(12, true); buf = buf.slice(28 + j); } const h = new DataView(buf).getUint32(0, true); this.c = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, h))); this.d = new Int16Array(buf, 4 + h + (h & 1)); for (const k in this.c) { const c = this.c[k]; c.k = k; c.dur = (c.n - 1) / c.fps; } }
  has(k) { return !!this.c[k]; }
  // 取樣到 o；loop 片段自動循環。回傳著地位元 0–3
  sample(k, t, o) {
    const c = this.c[k], d = this.d; let f = c.loop ? ((t % c.dur) + c.dur) % c.dur * c.fps : Math.max(0, Math.min(c.n - 1, t * c.fps)); let i = Math.min(c.n - 2, f | 0); f -= i; let a = (c.o + i) * ST, b = a + ST; const s = 1 / 32767;
    for (let j = 0; j < 17; j++, a += 3, b += 3) { const ax = d[a] * s, ay = d[a + 1] * s, az = d[a + 2] * s, bx = d[b] * s, by = d[b + 1] * s, bz = d[b + 2] * s, aw = Math.sqrt(Math.max(0, 1 - ax * ax - ay * ay - az * az)), bw = Math.sqrt(Math.max(0, 1 - bx * bx - by * by - bz * bz)); const g = ax * bx + ay * by + az * bz + aw * bw < 0 ? -f : f, e = 1 - f; const x = ax * e + bx * g, y = ay * e + by * g, z = az * e + bz * g, w = aw * e + bw * g, l = 1 / Math.hypot(x, y, z, w), p = j * 4; o[p] = x * l; o[p + 1] = y * l; o[p + 2] = z * l; o[p + 3] = w * l; }
    for (let j = 0; j < 15; j++) o[68 + j] = (d[a + j] * (1 - f) + d[b + j] * f) * PS; return d[(f < .5 ? a : b) + 17];
  }
  root(k, t, o) { const c = this.c[k], d = this.d; let f = Math.max(0, Math.min(c.n - 1.0001, t * c.fps)); const i = f | 0; f -= i; const a = (c.o + i) * ST + 66, b = a + ST; o[0] = (d[a] * (1 - f) + d[b] * f) * PS; o[1] = (d[a + 1] * (1 - f) + d[b + 1] * f) * PS; return o; }
}
export const lib = { m: null }; // 載入後的共用動作庫
// 兩個姿勢混合（a → b）
export function mix(a, b, t, o) { if (t <= 0) { if (o !== a) o.set(a); return o; } if (t >= 1) { if (o !== b) o.set(b); return o; } const e = 1 - t; for (let p = 0; p < 68; p += 4) mixq(a, b, t, o, p); for (let i = 68; i < N; i++) o[i] = a[i] * e + b[i] * t; return o; }
export function mixq(a, b, t, o, p) { const e = 1 - t, g = a[p] * b[p] + a[p + 1] * b[p + 1] + a[p + 2] * b[p + 2] + a[p + 3] * b[p + 3] < 0 ? -t : t; const x = a[p] * e + b[p] * g, y = a[p + 1] * e + b[p + 1] * g, z = a[p + 2] * e + b[p + 2] * g, w = a[p + 3] * e + b[p + 3] * g, l = 1 / Math.hypot(x, y, z, w); o[p] = x * l; o[p + 1] = y * l; o[p + 2] = z * l; o[p + 3] = w * l; }
