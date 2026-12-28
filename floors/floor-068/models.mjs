// Floor 068 · MIT · AI-assisted
// Watches the models this floor borrows from others. models.json records what each one looked like when it was last found to fit.
//   node floors/floor-068/models.mjs                    check: errors break the floor, warnings only ask for a look (--strict fails on both)
//   node floors/floor-068/models.mjs --update           accept the current files: cut new light indices where the old ones no longer fit, write models.json
//   node floors/floor-068/models.mjs --update --cut a,b cut those again even if they fit
// Checking needs nothing but Node. Cutting needs meshoptimizer (version in models.json), found from the working directory or NODE_PATH.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createRequire, register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, relative } from 'node:path';

const root = fileURLToPath(new URL('../../', import.meta.url)), demo = new URL('../../docs/demos/floor-068/', import.meta.url), listFile = new URL('./models.json', import.meta.url);
// Resolve bare names the way the page does, from its own import map.
const { imports } = JSON.parse(readFileSync(new URL('index.html', demo), 'utf8').match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]);
register('data:text/javascript,' + encodeURIComponent(`const names = ${JSON.stringify(Object.entries(imports).map(([name, to]) => [name, new URL(to, demo).href]))};
export function resolve(name, context, next) { for (const [from, to] of names) if (name === from || from.endsWith('/') && name.startsWith(from)) return { url: to + name.slice(from.length), shortCircuit: true }; return next(name, context); }`));
globalThis.location ??= new URL('http://localhost/demos/floor-068/');
const { able, orderOf } = await import(new URL('borrow.js', demo).href), { lenders } = await import(new URL('files.js', demo).href);
const { shelf } = await import(new URL('props.js', demo).href);
const { shelf: people } = await import(new URL('cast.js', demo).href);
const { MeshoptDecoder } = await import(new URL('../floor-010/vendor/libs/meshopt_decoder.module.js', demo).href);
await MeshoptDecoder.ready;

const json = url => JSON.parse(readFileSync(url, 'utf8')), sha = data => createHash('sha256').update(data).digest('hex');
export const record = () => json(listFile);
export const lodBook = () => json(new URL('lod/lod.json', demo));
// Everything on loan: name → path from the root of the repository. The traveller's own files are chosen by the shared avatar and known from the cuts made of them.
export function borrowed(book = lodBook()) {
  const out = {}, at = href => relative(root, fileURLToPath(href)).replaceAll('\\', '/');
  for (const [name, { src }] of Object.entries(shelf)) out[name] = at(new URL('../' + src, demo));
  for (const [name, { src }] of Object.entries(people)) out[name] ??= at(new URL('../../shared/models/' + src, demo));
  const known = new Set(Object.values(out)); for (const [name, { src }] of Object.entries(book)) if (!known.has('docs/' + src)) { known.add('docs/' + src); out[name.replace(/_(far|dot)$/, '')] = 'docs/' + src; }
  return out;
}

// A file may live outside the repository (S44). Then its floor's own list says which version the game downloads.
const onDisk = path => existsSync(join(root, path)) ? readFileSync(join(root, path)) : null;
export function listed(path, read = onDisk) {
  const [, floor, file] = path.match(/^docs\/demos\/(floor-\d+\/)(.+)$/) ?? [], book = lenders.includes(floor) && read(`docs/demos/${floor}asset-manifest.json`);
  return book ? JSON.parse(book).files[file] ?? null : null;
}

// ── Reading a GLB ────────────────────────────────────────────────────────────
const widths = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }, kinds = { 5120: ['getInt8', 1, 127], 5121: ['getUint8', 1, 255], 5122: ['getInt16', 2, 32767], 5123: ['getUint16', 2, 65535], 5125: ['getUint32', 4, 1], 5126: ['getFloat32', 4, 1] };
function open(data) {
  if (data.length < 20 || data.readUInt32LE(0) !== 0x46546c67 || data.readUInt32LE(8) !== data.length) throw Error('not a whole GLB file');
  const long = data.readUInt32LE(12), doc = JSON.parse(data.subarray(20, 20 + long).toString()), bin = data.subarray(28 + long), views = [];
  const view = i => views[i] ??= (() => {
    const v = doc.bufferViews[i], m = v.extensions?.EXT_meshopt_compression, { byteOffset = 0, byteLength } = m ?? v, raw = bin.subarray(byteOffset, byteOffset + byteLength);
    if (!m) return { bytes: new DataView(raw.buffer, raw.byteOffset, raw.byteLength), stride: v.byteStride };
    const out = new Uint8Array(m.count * m.byteStride); MeshoptDecoder.decodeGltfBuffer(out, m.count, m.byteStride, raw, m.mode, m.filter);
    return { bytes: new DataView(out.buffer), stride: m.byteStride };
  })();
  const read = i => {
    const a = doc.accessors[i], { bytes, stride } = view(a.bufferView), n = widths[a.type], [get, size, most] = kinds[a.componentType], step = stride || n * size, out = new Float64Array(a.count * n);
    for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = bytes[get]((a.byteOffset ?? 0) + k * step + c * size, true) / (a.normalized ? most : 1);
    return out;
  };
  return { doc, read, parts: doc.meshes?.flatMap((mesh, i) => mesh.primitives.map((prim, j) => ({ mesh: i, part: j, prim }))) ?? [] };
}
// What of a file matters to this floor. `order` decides whether a light index still fits; `shape` tells a new form from a new coat of paint.
export function describe(data) {
  const { doc, read, parts } = open(data), meshes = parts.map(({ prim }) => {
    const pos = read(prim.attributes.POSITION), points = pos.length / 3, index = prim.indices == null ? null : Uint32Array.from(read(prim.indices)); let reach = 0, sound = points > 0 && (!index || index.length > 0);
    for (const v of pos) { if (!Number.isFinite(v)) sound = false; reach = Math.max(reach, Math.abs(v)); }
    if (index?.some(v => v >= points)) sound = false;
    return { points, corners: index?.length ?? points, order: orderOf(index, points), shape: orderOf(Int32Array.from(pos, v => Math.round(v / (reach || 1) * 1e4)), points), sound };
  });
  return { needs: [...doc.extensionsRequired ?? []].sort(), uses: [...doc.extensionsUsed ?? []].sort(), pictures: [...new Set((doc.images ?? []).map(i => i.mimeType))].sort(), meshes };
}

// ── Checking ─────────────────────────────────────────────────────────────────
const pictures = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/ktx2']);
// Where a file went, if somebody only moved it.
function moved({ bytes, sha256 }) {
  for (const f of readdirSync(join(root, 'docs'), { recursive: true })) if (f.endsWith('.glb')) { const p = join(root, 'docs', f); if (statSync(p).size === bytes && sha(readFileSync(p)) === sha256) return 'docs/' + f.replaceAll('\\', '/'); }
}
// `read` returns the bytes at a path or null. Tests hand in their own to imitate changes on other floors.
export function check({ read = onDisk, list = record().models, book = lodBook(), wanted = borrowed(book) } = {}) {
  const errors = [], warnings = [], cuts = {}, looked = new Set(), add = (to, name, kind, text) => to.push({ name, kind, text });
  for (const [name, { src }] of Object.entries(book)) (cuts['docs/' + src] ??= []).push(name);
  for (const name of Object.keys(list)) if (!wanted[name]) add(warnings, name, 'unused', 'listed but no longer borrowed; run --update');
  for (const [name, path] of Object.entries(wanted)) {
    const was = list[name], data = read(path), away = data ? null : listed(path, read);
    if (away && was?.path === path && away.sha256 !== was.sha256) { add(errors, name, 'version', `${path} is kept outside the repository, in a version this floor has not seen; run node scripts/asset_manifest.mjs --fetch ${path.split('/').slice(0, 3).join('/')}, then check again`); continue; }
    if (!data && !away) { const to = was && moved(was); add(errors, name, 'missing', `${path} is gone${to ? `, now at ${to}` : ''}`); continue; }
    if (!was || was.path !== path) add(errors, name, 'unlisted', `${path} is not in models.json; run --update`);
    if (away && !was) continue;
    // Outside the repository but the very file we knew: what was written down about it still holds.
    let now; try { now = data ? describe(data) : { ...was, meshes: was.meshes.map(m => ({ ...m, sound: true })) }; } catch (error) { add(errors, name, 'broken', `${path}: ${error.message}`); continue; }
    const strange = [...now.needs.filter(e => !able.has(e)), ...now.pictures.filter(p => !pictures.has(p))];
    if (strange.length) add(errors, name, 'format', `${path} needs ${strange.join(', ')}, which this floor cannot read`);
    now.meshes.forEach((m, i) => { if (!m.sound) add(errors, name, 'geometry', `${path} mesh ${i} is empty, not finite or points outside itself`); });
    if (!now.meshes.length) add(errors, name, 'geometry', `${path} has no meshes`);
    if (!looked.has(path)) for (const cut of cuts[path] ?? []) {
      const { parts } = book[cut], file = read(`docs/demos/floor-068/lod/${cut}.idx`);
      if (!file) { add(errors, cut, 'lod', `lod/${cut}.idx is gone`); continue; }
      if (parts.length !== now.meshes.length) { add(errors, cut, 'lod', `cut for ${parts.length} meshes, ${path} has ${now.meshes.length}; run --update`); continue; }
      parts.forEach(([, , points, length, from, size, order], i) => {
        const m = now.meshes[i]; if (points !== m.points || order !== m.order) { add(errors, cut, 'lod', `mesh ${i} of ${path} is ${points === m.points ? 'in another order' : `${m.points} points, was ${points}`}; run --update`); return; }
        try { const index = new Uint32Array(length); if (length) MeshoptDecoder.decodeIndexBuffer(new Uint8Array(index.buffer), length, 4, file.subarray(from, from + size)); if (index.some(v => v >= points)) throw Error('points outside the model'); }
        catch (error) { add(errors, cut, 'lod', `lod/${cut}.idx, mesh ${i}: ${error.message}`); }
      });
    }
    looked.add(path);
    if (was && data && sha(data) !== was.sha256) {
      const same = was.meshes.length === now.meshes.length && was.meshes.every((m, i) => m.order === now.meshes[i].order && m.shape === now.meshes[i].shape), fresh = now.uses.filter(e => !was.uses.includes(e));
      add(warnings, name, 'changed', `${path}: ${same ? 'pictures or materials changed, shape is the same' : 'shape changed'}${fresh.length ? `, now uses ${fresh.join(', ')}` : ''}; look at it, then run --update`);
    }
  }
  return { errors, warnings, count: Object.keys(wanted).length };
}

// ── Accepting what is there ──────────────────────────────────────────────────
async function knife(version) {
  let found; try { found = createRequire(join(process.cwd(), 'x.js')).resolve('meshoptimizer'); } catch { try { found = createRequire(import.meta.url).resolve('meshoptimizer'); } catch { throw Error(`Cutting needs meshoptimizer: npm install --prefix DIR meshoptimizer@${version}, then NODE_PATH=DIR/node_modules`); } }
  const { MeshoptEncoder, MeshoptSimplifier } = await import(pathToFileURL(found).href); await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]); MeshoptSimplifier.useExperimentalFeatures = true;
  return { MeshoptEncoder, MeshoptSimplifier };
}
// Same settings, same file, same version: the same bytes. `most` is the budget in triangles for the whole model.
function cut({ MeshoptEncoder, MeshoptSimplifier }, data, [most, error]) {
  const { doc, read, parts } = open(data), corners = ({ prim }) => prim.indices != null ? doc.accessors[prim.indices].count : 0, share = Math.min(1, most * 3 / parts.reduce((n, p) => n + corners(p), 0)), rows = [], chunks = []; let from = 0;
  for (const p of parts) {
    const { attributes: a, indices, material } = p.prim, pos = Float32Array.from(read(a.POSITION)), points = pos.length / 3, index = Uint32Array.from(read(indices)), goal = Math.floor(index.length / 3 * share) * 3; let light = index;
    if (goal < index.length) {
      const extra = new Float32Array(points * 5), nor = a.NORMAL != null && read(a.NORMAL), uv = a.TEXCOORD_0 != null && read(a.TEXCOORD_0), { scale = [1, 1] } = doc.materials?.[material]?.pbrMetallicRoughness?.baseColorTexture?.extensions?.KHR_texture_transform ?? {};
      for (let i = 0; i < points; i++) { if (nor) for (let c = 0; c < 3; c++) extra[i * 5 + c] = nor[i * 3 + c]; if (uv) for (let c = 0; c < 2; c++) extra[i * 5 + 3 + c] = uv[i * 2 + c] * scale[c]; }
      [light] = MeshoptSimplifier.simplifyWithAttributes(index, pos, 3, extra, 5, [0.35, 0.35, 0.35, 0.4, 0.4], null, goal, error, ['Prune']);
      if (light.length > goal * 1.4) [light] = MeshoptSimplifier.simplifySloppy(index, pos, 3, null, goal, 0.2);
    }
    light = light.slice(); const packed = MeshoptEncoder.encodeIndexBuffer(new Uint8Array(light.buffer), light.length, 4);
    rows.push([p.mesh, p.part, points, light.length, from, packed.length, orderOf(index, points)]); chunks.push(packed); from += packed.length;
  }
  return { rows, file: Buffer.concat(chunks) };
}
async function update(again) {
  const before = record(), { settings, meshoptimizer } = before, book = lodBook(), models = {}; let tools;
  for (const [name, part] of Object.entries(book)) {
    const data = readFileSync(join(root, 'docs', part.src)), now = describe(data).meshes, fits = part.parts.length === now.length && part.parts.every((r, i) => r[2] === now[i].points && r[6] === now[i].order);
    if (fits && !again.has(name)) continue;
    if (!settings[name]) throw Error(`${name} no longer fits and models.json has no settings for it. Add "settings": { "${name}": [triangles, error] } and run again.`);
    const was = part.parts.reduce((n, r) => n + r[3], 0) / 3, { rows, file } = cut(tools ??= await knife(meshoptimizer), data, settings[name]);
    part.parts = rows; writeFileSync(new URL(`lod/${name}.idx`, demo), file); console.log(`${name}: cut again, ${was} → ${rows.reduce((n, r) => n + r[3], 0) / 3} triangles`);
  }
  writeFileSync(new URL('lod/lod.json', demo), JSON.stringify(book));
  for (const [name, path] of Object.entries(borrowed(book))) {
    const data = readFileSync(join(root, path)), { needs, uses, pictures, meshes } = describe(data), git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
    // A copy fetched from outside is not committed here, so it is known by where the list has it.
    const loose = git('status', '--porcelain', '--', path) !== '', out = loose && listed(path); if (loose && out?.sha256 !== sha(data)) throw Error(path + ' has changes that are not committed');
    models[name] = { path, floor: path.match(/floor-(\d+)/)?.[1] ?? 'shared', commit: out ? out.revision : git('log', '-1', '--format=%H', '--', path), bytes: data.length, sha256: sha(data), needs, uses, pictures, meshes: meshes.map(({ sound, ...m }) => m), lod: Object.keys(book).filter(k => 'docs/' + book[k].src === path) };
  }
  const rows = o => Object.entries(o).map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n');
  writeFileSync(listFile, `{\n  "about": ${JSON.stringify(before.about)},\n  "meshoptimizer": ${JSON.stringify(meshoptimizer)},\n  "settings": {\n${rows(settings)}\n  },\n  "models": {\n${rows(models)}\n  }\n}\n`);
  console.log(`models.json: ${Object.keys(models).length} models`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  if (args.includes('--update')) await update(new Set(args.includes('--cut') ? args[args.indexOf('--cut') + 1].split(',') : []));
  const { errors, warnings, count } = check();
  for (const { name, kind, text } of errors) console.error(`error   ${name} [${kind}] ${text}`);
  for (const { name, kind, text } of warnings) console.warn(`warning ${name} [${kind}] ${text}`);
  console.log(`${count} borrowed models, ${errors.length} errors, ${warnings.length} warnings`);
  if (errors.length || args.includes('--strict') && warnings.length) process.exitCode = 1;
}
