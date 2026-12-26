// Fetches what other floors keep: asks again when the line is bad, and says plainly what went wrong when it is not · MIT · AI-assisted · @5000user5000
import { getSmartGltfLoader } from '../../shared/models/rig-loader.js';

// Required glTF extensions this floor can read. floors/floor-068/models.mjs checks the files against the same list.
export const able = new Set(['EXT_meshopt_compression', 'EXT_texture_webp', 'KHR_mesh_quantization', 'KHR_texture_basisu', 'KHR_texture_transform', 'KHR_materials_emissive_strength', 'KHR_materials_specular', 'KHR_materials_ior', 'KHR_materials_unlit']);

// kind: network, missing, format, decode, geometry, lod or picture. `again` marks what may pass by itself.
export class Trouble extends Error {
  constructor(kind, message, again = false) { super(message); this.kind = kind; this.again = again; }
}
const wait = seconds => new Promise(r => setTimeout(r, seconds * 1000));
export async function tries(work) {
  for (let i = 0; ; i++) try { return await work(); } catch (error) { if (!error.again || i === 2) { error.again = false; throw error; } await wait(0.4 * 3 ** i); }
}

// Every fault is told once in the console. `degraded` counts only what somebody could see.
export const troubles = [];
export const degraded = () => troubles.some(t => t.kind !== 'lod');
export function tell(name, error) {
  const kind = error.kind ?? 'decode'; if (troubles.some(t => t.name === name && t.kind === kind)) return;
  troubles.push({ name, kind, message: error.message }); console.warn(`Floor 068: ${name} [${kind}]`, error.message);
}

// A download may take as long as it likes, provided something keeps arriving.
export const download = (url, quiet = 20) => tries(async () => {
  const stop = new AbortController(); let timer; const alive = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(), quiet * 1000); };
  try {
    alive(); const reply = await fetch(url, { signal: stop.signal }), { status } = reply;
    if (!reply.ok) throw new Trouble(status === 404 || status === 410 ? 'missing' : 'network', `HTTP ${status} ${url}`, status >= 500 || status === 408 || status === 429);
    const chunks = []; let size = 0; for (const reader = reply.body.getReader(); ;) { const { done, value } = await reader.read(); if (done) break; alive(); chunks.push(value); size += value.length; }
    const all = new Uint8Array(size); let at = 0; for (const c of chunks) { all.set(c, at); at += c.length; }
    return all;
  } catch (error) { throw error instanceof Trouble ? error : new Trouble('network', `${stop.signal.aborted ? 'stalled' : error.message} ${url}`, true); }
  finally { clearTimeout(timer); }
});

function inspect(data, url) {
  const view = new DataView(data.buffer), whole = data.length >= 20 && view.getUint32(0, true) === 0x46546c67;
  if (!whole) throw new Trouble('format', 'not a GLB: ' + url);
  if (view.getUint32(8, true) !== data.length) throw new Trouble('network', 'cut short: ' + url, true);
  const { extensionsRequired = [] } = JSON.parse(new TextDecoder().decode(data.subarray(20, 20 + view.getUint32(12, true)))), strange = extensionsRequired.filter(e => !able.has(e));
  if (strange.length) throw new Trouble('format', `cannot read ${strange.join(', ')}: ${url}`);
}
export const borrow = url => tries(async () => {
  const data = await download(url); inspect(data, url);
  try { return await getSmartGltfLoader().parseAsync(data.buffer, url.slice(0, url.lastIndexOf('/') + 1)); }
  catch (error) { throw new Trouble('decode', `${error?.message ?? error} ${url}`); }
});

// The number of every corner in turn. A lighter cut names its points by number, so it fits only while this stays the same.
export function orderOf(index, points) {
  let h = 2166136261 ^ points; for (let i = 0, n = index ? index.length : points; i < n; i++) h = Math.imul(h ^ (index ? index[i] : i), 16777619); return h >>> 0;
}
