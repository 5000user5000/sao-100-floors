// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M32 重要建築近景版的背景生成。human_reviewed: false
import { buildLandmark } from './m28-landmarks.js';
import { pack32, buffers32 } from './m32-pack.js';
let T = null;
globalThis.onmessage = async (e) => { const { init, o } = e.data; try { if (init) { T = await import(init); postMessage({ ready: true }); return; } const t0 = performance.now(), { K } = buildLandmark(T, null, o.id, { raw: true, pave: false, params: o.params }), d = pack32(K, { ...o, near: true }); d.ms = performance.now() - t0; postMessage({ hid: o.hid, d }, buffers32(d)); } catch (x) { postMessage({ hid: o ? o.hid : -1, error: String(x && x.message ? x.message : x) }); } };
