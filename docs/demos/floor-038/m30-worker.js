// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M30 石紋產生的背景工作：m29-gen 算一種、壓成 m30-stone 的格式後傳回。human_reviewed: false
import { generate } from './m29-gen.js';
import { pack30 } from './m30-stone.js';
globalThis.onmessage = (e) => { try { const px = pack30(generate(e.data.id, e.data.S)); postMessage({ id: e.data.id, px }, [px.buffer]); } catch (x) { postMessage({ id: e.data.id, error: String(x && x.message ? x.message : x) }); } }; // 蓋掉 m29-gen 自己的 onmessage
