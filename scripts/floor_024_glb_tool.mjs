// Helper for build_floor_024_gateguard_lod.py. Blender 4.5 cannot read EXT_meshopt_compression,
// and re-saving WebP textures through Blender would re-encode them.
//   node scripts/floor_024_glb_tool.mjs unpack  <meshopt.glb> <plain.glb>
//   node scripts/floor_024_glb_tool.mjs textures <source.glb> <target.glb>   (copy source images into target by name)
//   node scripts/floor_024_glb_tool.mjs stats   <file.glb>   (triangles, size, world bounds)
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptDecoder } from '../docs/demos/floor-010/vendor/libs/meshopt_decoder.module.js';

function read(path) {
  const b = readFileSync(path);
  if (b.readUInt32LE(0) !== 0x46546c67) throw Error('not a glb: ' + path);
  const jsonLen = b.readUInt32LE(12);
  const json = JSON.parse(b.subarray(20, 20 + jsonLen).toString());
  const binStart = 20 + jsonLen;
  const bin = binStart < b.length ? b.subarray(binStart + 8, binStart + 8 + b.readUInt32LE(binStart)) : Buffer.alloc(0);
  return { json, bin };
}

const pad = (buf, fill) => buf.length % 4 ? Buffer.concat([buf, Buffer.alloc(4 - buf.length % 4, fill)]) : buf;

function write(path, json, views) {
  const parts = [];
  let offset = 0;
  json.bufferViews = json.bufferViews.map((view, i) => {
    const data = pad(views[i], 0);
    const out = { ...view, buffer: 0, byteOffset: offset, byteLength: views[i].length };
    delete out.extensions;
    parts.push(data);
    offset += data.length;
    return out;
  });
  json.buffers = [{ byteLength: offset }];
  const bin = Buffer.concat(parts);
  const text = pad(Buffer.from(JSON.stringify(json)), 0x20);
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + 8 + text.length + 8 + bin.length, 8);
  const chunk = (data, type) => { const h = Buffer.alloc(8); h.writeUInt32LE(data.length, 0); h.writeUInt32LE(type, 4); return Buffer.concat([h, data]); };
  writeFileSync(path, Buffer.concat([header, chunk(text, 0x4e4f534a), chunk(bin, 0x004e4942)]));
}

function viewBytes(glb, view) {
  if (view.buffer !== 0) throw Error('only the embedded buffer is supported');
  return glb.bin.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength);
}

async function unpack(src, dst) {
  await MeshoptDecoder.ready;
  const glb = read(src);
  const views = glb.json.bufferViews.map(view => {
    const ext = view.extensions?.EXT_meshopt_compression;
    if (!ext) return Buffer.from(viewBytes(glb, view));
    const source = new Uint8Array(viewBytes(glb, { buffer: ext.buffer, byteOffset: ext.byteOffset, byteLength: ext.byteLength }));
    const target = new Uint8Array(ext.count * ext.byteStride);
    MeshoptDecoder.decodeGltfBuffer(target, ext.count, ext.byteStride, source, ext.mode, ext.filter || 'NONE');
    return Buffer.from(target.buffer, 0, view.byteLength);
  });
  const drop = list => list?.filter(e => e !== 'EXT_meshopt_compression');
  glb.json.extensionsUsed = drop(glb.json.extensionsUsed);
  glb.json.extensionsRequired = drop(glb.json.extensionsRequired);
  write(dst, glb.json, views);
}

function textures(src, dst) {
  const from = read(src), to = read(dst);
  const originals = new Map(from.json.images.map(img => [img.name, img]));
  const views = to.json.bufferViews.map(view => Buffer.from(viewBytes(to, view)));
  for (const img of to.json.images) {
    const orig = originals.get(img.name);
    if (!orig) throw Error('no source image named ' + img.name);
    views[img.bufferView] = Buffer.from(viewBytes(from, from.json.bufferViews[orig.bufferView]));
    img.mimeType = orig.mimeType;
  }
  write(dst, to.json, views);
}

function stats(path) {
  const { json } = read(path);
  let triangles = 0, vertices = 0;
  for (const mesh of json.meshes) for (const p of mesh.primitives) {
    vertices += json.accessors[p.attributes.POSITION].count;
    triangles += (p.indices !== undefined ? json.accessors[p.indices].count : json.accessors[p.attributes.POSITION].count) / 3;
  }
  // World-space bounds from POSITION min/max and the node's scale/translation (no rotations in these files).
  const norm = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };
  const bounds = json.nodes.filter(n => n.mesh !== undefined).map(n => {
    const a = json.accessors[json.meshes[n.mesh].primitives[0].attributes.POSITION];
    const k = a.normalized ? 1 / norm[a.componentType] : 1, s = n.scale || [1, 1, 1], t = n.translation || [0, 0, 0];
    if (n.rotation || n.matrix) throw Error('node rotation not supported');
    return [a.min, a.max].map(v => v.map((x, i) => +(x * k * s[i] + t[i]).toFixed(4)));
  });
  console.log(JSON.stringify({ triangles, vertices, bytes: readFileSync(path).length, bounds,
    images: json.images?.map(i => i.name + ':' + i.mimeType), extensions: json.extensionsUsed || [] }));
}

const [cmd, a, b] = process.argv.slice(2);
if (cmd === 'unpack') await unpack(a, b);
else if (cmd === 'textures') textures(a, b);
else if (cmd === 'stats') stats(a);
else throw Error('usage: unpack|textures|stats');
