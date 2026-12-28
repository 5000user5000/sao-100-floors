// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M31 近景房屋的背景生成。human_reviewed: false
import { gen31, buffers } from './m31-gen.js';
let frame = null;
globalThis.onmessage = (e) => { const { init, o } = e.data; if (init) { frame = init; postMessage({ ready: true }); return; } try { const d = gen31(o, frame); postMessage({ id: o.id, d }, buffers(d)); } catch (x) { postMessage({ id: o.id, error: String(x && x.message ? x.message : x) }); } };
