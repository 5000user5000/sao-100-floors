// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M33 石紋產生的背景工作：城牆 02 與鋪面樣式，壓成 m33-stone 的格式後傳回。一個工作可連續算多張。human_reviewed: false
import { generate } from './m29-gen.js';
import { PAVES } from './m33-gen.js';
import { pack30, pack33 } from './m33-stone.js';
globalThis.onmessage = (e) => { try { const { id, S } = e.data, px = id === 'W02' ? pack30(generate('02', S)) : pack33(generate(PAVES.find((p) => p.id === id), S)); postMessage({ id, px }, [px.buffer]); } catch (x) { postMessage({ id: e.data.id, error: String(x && x.message ? x.message : x) }); } }; // 蓋掉 m29-gen 自己的 onmessage
