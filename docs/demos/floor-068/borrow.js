// Reads the models other floors keep, and says plainly what went wrong when it cannot · MIT · AI-assisted · @5000user5000
import { getSmartGltfLoader } from '../../shared/models/rig-loader.js';
import { download, tries, Trouble } from './files.js';
export { download, tries, Trouble };

// Required glTF extensions this floor can read. floors/floor-068/models.mjs checks the files against the same list.
export const able = new Set(['EXT_meshopt_compression', 'EXT_texture_webp', 'KHR_mesh_quantization', 'KHR_texture_basisu', 'KHR_texture_transform', 'KHR_materials_emissive_strength', 'KHR_materials_specular', 'KHR_materials_ior', 'KHR_materials_unlit']);

// Every fault is told once in the console. `degraded` counts only what somebody could see.
export const troubles = [];
export const degraded = () => troubles.some(t => t.kind !== 'lod');
export function tell(name, error) {
  const kind = error.kind ?? 'decode'; if (troubles.some(t => t.name === name && t.kind === kind)) return;
  troubles.push({ name, kind, message: error.message }); console.warn(`Floor 068: ${name} [${kind}]`, error.message);
}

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
