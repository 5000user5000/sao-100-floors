// 外置素材的讀檔測試（AI 協助撰寫）。執行：node --test docs/demos/floor-015/files.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { closeFiles, readBytes, withFileUrl } from './disc/files.js';
import { KIT_LAYER_NAMES } from './disc/kit-layers.js';
const here = (f) => new URL(f, import.meta.url), text = (f) => readFileSync(here(f), 'utf8');
const { files } = JSON.parse(text('./asset-manifest.json')), packs = JSON.parse(text('./models/disc/packs.json'));

test('every outer-disc file the game asks for is registered, with a source for each', () => {
  const layers = (name) => [`textures/disc/${name}_a.webp`, `textures/disc/${name}_n.webp`];
  const ground = [...text('./world-ground.js').matchAll(/const LAYERS = \[([^\]]+)\]/g)][0][1].match(/\w+/g);
  const gorge = [...text('./world-scene.js').matchAll(/const GROUND_TEXTURES = \{([^}]+)\}/g)][0][1].match(/\w+_[an](?=')/g);
  const wanted = [...packs.props, ...Object.values(packs.scenes).flatMap((s) => s.files)].map((f) => `models/disc/${f}`)
    .concat([...KIT_LAYER_NAMES, ...ground].flatMap(layers), gorge.map((n) => `textures/disc/${n}.webp`), [0, 1].map((i) => `textures/disc/leaf${i}.webp`));
  for (const f of wanted) assert.ok(files[f], `not in asset-manifest.json: ${f}`);
  for (const [f, { license, author, note }] of Object.entries(files)) assert.ok(license && author && note, f);
});

test('nothing fetches models/disc or textures/disc around the shared loader', () => {
  for (const f of ['pack.js', 'tex-array.js', 'tex-worker.js']) assert.doesNotMatch(text(`./disc/${f}`), /\bfetch\(/, f);
  const js = ['./', './disc/'].flatMap((d) => readdirSync(here(d)).filter((f) => f.endsWith('.js')).map((f) => d + f));
  for (const f of js) for (const line of text(f).split('\n')) if (/(models|textures)\/disc\//.test(line) && /fetch\(|loadAsync\(`/.test(line)) assert.fail(`${f}: ${line.trim().slice(0, 120)}`);
});

test('files come from the asset host at the pinned commit, and leaving stops unfinished ones', async (t) => {
  const data = new Uint8Array(32).fill(7), file = 'textures/disc/leaf0.webp', asked = [];
  const manifest = { schema_version: 1, prefix: 'floor-015/', files: Object.fromEntries([file, 'models/disc/core_0.glb'].map((f) => [f, { revision: 'b'.repeat(40), bytes: 32, sha256: createHash('sha256').update(data).digest('hex'), license: 'x', author: 'x' }])) };
  t.mock.method(globalThis, 'fetch', async (url, { signal } = {}) => {
    asked.push(String(url));
    if (String(url).endsWith('asset-manifest.json')) return Response.json(manifest);
    if (String(url).endsWith('core_0.glb')) return new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
    return new Response(data);
  });
  assert.deepEqual(new Uint8Array(await readBytes(here('./textures/disc/leaf0.webp'))), data);
  assert.match(asked[1], new RegExp(`^https://huggingface\\.co/.+/resolve/b{40}/floor-015/${file}$`));
  assert.equal(await withFileUrl('./textures/disc/leaf0.webp', async (url) => { assert.match(url, /^blob:/); return 'used'; }), 'used');
  await assert.rejects(readBytes('../floor-001/x.webp'), /不是第 15 層的檔案/);
  const waiting = readBytes(here('./models/disc/core_0.glb'));
  setTimeout(closeFiles, 10);
  await assert.rejects(waiting, { name: 'AbortError' });
  assert.equal((await readBytes('./textures/disc/leaf0.webp')).byteLength, 32);
  closeFiles();
});
