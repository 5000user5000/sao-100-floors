// 先算好的地面（2026-12-24 用户「开启的时候加载太慢 浏览器以为崩了」）
//   路面、石阶、挡土墙、岛上的地面，每次打开算出来都一模一样，却要花十秒 → 先在电脑上算好存成 textures/ground_a.bin、ground_b.bin，网页直接读（约 0.2 秒）
//   档案：gzip 包起来的 [表头长度 4 bytes][表头 JSON][一串串数字]；数字存「跟前一个差多少」（放大成整数），拆成一层一层的 byte，压缩得很小
//   重新存：node _local/r14/tools/bake_ground.mjs <副本夹>（地形、路、房子的位置一改就要重存；忘了存也不会错——对不上「指纹」就照旧现场算）
const zz = (v) => (v << 1) ^ (v >> 31), un = (v) => (v >>> 1) ^ -(v & 1);

// 写：list＝[[名字, 数字阵列, 几个一组, 放大几倍], …]，meta＝随便什么 JSON → Uint8Array（还没 gzip）
export function encodeGround(list, meta) {
  const arrs = [], out = [];
  for (const [name, a, k, q] of list) {
    const n = a.length, z = new Uint32Array(n), last = new Int32Array(k); let or = 0; for (let i = 0; i < n; i++) { const v = Math.round(a[i] * q), c = i % k; z[i] = zz((v - last[c]) | 0) >>> 0; last[c] = v; or |= z[i]; }
    const w = or >>> 24 ? 4 : or >>> 16 ? 3 : or >>> 8 ? 2 : 1; arrs.push({ name, n, k, q, w }); for (let c = 0; c < k; c++) for (let b = 0; b < w; b++) { const m = Math.ceil((n - c) / k), p = new Uint8Array(m); for (let i = 0; i < m; i++) p[i] = (z[i * k + c] >>> (b * 8)) & 255; out.push(p); }
  }
  const head = new TextEncoder().encode(JSON.stringify({ v: 1, meta, arrs })), L = out.reduce((s, p) => s + p.length, 0), r = new Uint8Array(4 + head.length + L); new DataView(r.buffer).setUint32(0, head.length, true); r.set(head, 4);
  let o = 4 + head.length; for (const p of out) { r.set(p, o); o += p.length; } return r;
}

// 读：回传 { meta, 名字: Float32Array 或 Int32Array（放大倍数是 1 的） }
export function decodeGround(u8) {
  const hl = new DataView(u8.buffer, u8.byteOffset).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(u8.subarray(4, 4 + hl))), R = { meta: H.meta }; if (H.v !== 1) throw new Error('存档版本不对');
  let o = 4 + hl;
  for (const { name, n, k, q, w } of H.arrs) {
    const out = q === 1 ? new Int32Array(n) : new Float32Array(n), iq = 1 / q;
    for (let c = 0; c < k; c++) {
      const m = Math.ceil((n - c) / k), a = o, b = a + m, d = b + m, e = d + m; let v = 0;
      if (w === 1) for (let i = 0, j = c; i < m; i++, j += k) { v += un(u8[a + i]); out[j] = v * iq; }
      else if (w === 2) for (let i = 0, j = c; i < m; i++, j += k) { v += un(u8[a + i] | (u8[b + i] << 8)); out[j] = v * iq; }
      else if (w === 3) for (let i = 0, j = c; i < m; i++, j += k) { v += un(u8[a + i] | (u8[b + i] << 8) | (u8[d + i] << 16)); out[j] = v * iq; }
      else for (let i = 0, j = c; i < m; i++, j += k) { v += un((u8[a + i] | (u8[b + i] << 8) | (u8[d + i] << 16) | (u8[e + i] << 24)) >>> 0); out[j] = v * iq; }
      o += m * w;
    }
    R[name] = out;
  }
  return R;
}

// 网页用：下载、解压、读出来；浏览器太旧（没有 DecompressionStream）、没有这个档、读坏了 → null（照旧现场算）
export async function loadGround(urls) {
  try {
    if (typeof DecompressionStream === 'undefined') return null;
    const L = await Promise.all(urls.map(async (url) => { const r = await fetch(url); if (!r.ok || !r.body) throw new Error('没有 ' + url); return new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); }));
    const P = []; for (const u of L) { P.push(decodeGround(u)); await new Promise((f) => setTimeout(f)); } if (P.some((p) => p.meta.id !== P[0].meta.id)) return null;   // 两个档不是同一次存的：不用
    return Object.assign({}, ...P, { meta: Object.assign({}, ...P.map((p) => p.meta)) });
  } catch (e) { return null; }
}
