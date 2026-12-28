// Floor 068 · MIT · AI-assisted
// Loads every borrowed model through the floor's own code and a real WebGL renderer, then breaks things one at a time.
// Faults are made by intercepting requests. No file of any floor is touched, and no save is opened.
//   PORT=8068 node floors/floor-068/models.browser.mjs            all parts
//   PORT=8068 ENGINE=webkit node floors/floor-068/models.browser.mjs shelf
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { createAssets } from '../../docs/shared/assets/assets.js';

const kind = process.env.ENGINE || 'chromium', engine = createRequire(import.meta.url)('playwright-core')[kind];
const browser = await engine.launch(kind === 'chromium' ? { channel: process.env.CHANNEL || 'chrome', args: ['--mute-audio'] } : {});
const base = 'http://127.0.0.1:' + Number(process.env.PORT || 8000) + '/demos/floor-068/', only = process.argv.slice(2);
const imports = readFileSync(new URL('../../docs/demos/floor-068/index.html', import.meta.url), 'utf8').match(/<script type="importmap">[\s\S]*?<\/script>/)[0];

// What floor 090 has in the store (S44), which may or may not still lie in the repository. Every test says for itself which it is:
// the originals are here unless it calls `remove`. Those not on disk are downloaded once and kept in memory.
const there = base.replace('floor-068', 'floor-090'), home = new URL('../../docs/demos/floor-090/', import.meta.url), list = JSON.parse(readFileSync(new URL('asset-manifest.json', home))), { files } = list;
const lender = createAssets({ base: 'http://localhost/', manifest: list, localFirst: false }), kept = new Map(), listed = r => { const file = r.request().url().slice(there.length); return Object.hasOwn(files, file) ? file : null; };
const original = file => { if (!kept.has(file)) kept.set(file, existsSync(new URL(file, home)) ? readFileSync(new URL(file, home)) : lender.bytes(file).then(Buffer.from)); return kept.get(file); };
const here = page => page.route(there + '{models,textures}/**', async r => listed(r) ? r.fulfill({ body: await original(listed(r)) }) : r.continue());
const remove = page => page.route(there + '{models,textures}/**', r => listed(r) ? r.fulfill({ status: 404 }) : r.continue());

// A bare page with the floor's import map and its renderer. `formats` leaves only some of the packed formats, as other graphics cards would.
async function bench({ formats, before, context = browser } = {}) {
  const page = await context.newPage(), said = [], asked = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') said.push(m.text() + ' ' + m.location().url); }); page.on('pageerror', e => said.push('pageerror ' + e.message)); page.on('request', r => asked.push(r.url()));
  await page.route('**/floor-068/bench.html', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html>' + imports }));
  if (formats) await page.addInitScript(keep => {
    const hide = name => /compress/i.test(name) && !keep.some(k => name.includes(k)), P = WebGL2RenderingContext.prototype, get = P.getExtension, all = P.getSupportedExtensions;
    P.getExtension = function (name) { return hide(name) ? null : get.call(this, name); }; P.getSupportedExtensions = function () { return all.call(this).filter(n => !hide(n)); };
  }, formats);
  await here(page); await before?.(page); await page.goto(base + 'bench.html');
  await page.evaluate(async () => {
    const T = await import('three'), props = await import('./props.js'), borrow = await import('./borrow.js'), pictures = await import('./pictures.js');
    const renderer = new T.WebGLRenderer(); renderer.setSize(96, 96); pictures.openPictures(renderer); Object.assign(globalThis, { T, props, borrow, pictures, renderer });
  });
  return { page, said, asked, count: part => asked.filter(u => u.includes(part)).length, troubles: () => page.evaluate(() => borrow.troubles) };
}
const put = (page, names) => page.evaluate(async names => { const g = new T.Group(); await props.placeProps(names.map((name, i) => ({ name, tag: 'x', at: [i * 5, 0, 0], yaw: 0, scale: 1 })), g); return g.children.map(m => ({ name: m.userData.name, standIn: m.userData.standIn, corners: m.geometry.index.count, cuts: m.geometry.userData.cuts?.length ?? 0, map: !!m.material.map })); }, names);

async function shelf(formats, moved) {
  const b = await bench({ formats, before: moved && remove }), { page, said } = b;
  const seen = await page.evaluate(async () => {
    const book = await (await fetch('lod/lod.json')).json(), gl = renderer.getContext(), { plain } = await import('./standin.js'), out = [];
    const load = async name => {
      const row = { name, faults: [] }; out.push(row); let model; try { model = await props.fetchModel(name); } catch (error) { row.faults.push(error.kind + ' ' + error.message); return; }
      const scene = new T.Scene(); scene.add(new T.AmbientLight(0xffffff, 3)); row.size = model.size.toArray(); row.formats = [];
      for (const { geometry: g, material, matrix } of model.parts) {
        const p = g.attributes.position, index = g.index.array; if (!p.count || !index.length || index.some(v => v >= p.count)) row.faults.push('index');
        for (const [key, a] of Object.entries(g.attributes)) for (const v of a.array) if (!Number.isFinite(v)) { row.faults.push('not finite: ' + key); break; }
        for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) if (material[k]) { row.formats.push(material[k].format + '/' + material[k].type); if (material[k].userData.blank) row.faults.push('blank ' + k); if (material[k].image.width > (props.shelf[name].px ?? 512)) row.faults.push('large ' + k); }
        if (!material.isMeshStandardMaterial) row.faults.push('material'); if ((book[name] ? 1 : 0) + (book[name + '_far'] ? 1 : 0) && !(g.userData.cuts || book[name])) row.faults.push('no light cut');
        // Drawn without the city's own light, which only the city can hang.
        const plain = material.clone(); plain.onBeforeCompile = () => {}; plain.customProgramCacheKey = () => ''; const mesh = new T.Mesh(g, plain); mesh.applyMatrix4(matrix); scene.add(mesh);
      }
      const like = plain[name].slice(1, 4); if (like.some((v, i) => Math.abs(v - row.size[i]) > row.size[i] * 0.1 + 0.05)) row.faults.push('its stand-in is ' + like.join(' × '));
      if (model.standIn) row.faults.push('stand-in'); const r = model.size.length(), eye = new T.PerspectiveCamera(40, 1, r / 50, r * 5); eye.position.set(r * .9, r * .8, r * 1.1); eye.lookAt(0, model.size.y / 2, 0);
      renderer.render(scene, eye); const px = new Uint8Array(96 * 96 * 4), colours = new Set(); gl.readPixels(0, 0, 96, 96, gl.RGBA, gl.UNSIGNED_BYTE, px); for (let i = 0; i < px.length; i += 4) colours.add(px[i] >> 3 << 10 | px[i + 1] >> 3 << 5 | px[i + 2] >> 3);
      row.colours = colours.size; if (colours.size < 12) row.faults.push('drawn flat'); const e = gl.getError(); if (e) row.faults.push('GL ' + e);
    };
    await Promise.all(Object.keys(props.shelf).map(load)); return out;
  });
  const bad = seen.filter(r => r.faults.length), used = {}; for (const r of seen) for (const f of r.formats ?? []) used[f] = (used[f] ?? 0) + 1;
  console.log(`shelf ${kind} ${formats ?? 'all formats'}${moved ? ', from the store' : ''}: ${seen.length - bad.length} of ${seen.length} loaded`, used);
  assert.deepEqual(bad, []); assert.deepEqual(await b.troubles(), []); assert.deepEqual(said.filter(s => !/GPU stall|swiftshader|software/i.test(s) && !(moved && /404/.test(s) && s.includes(there))), []); assert.equal(b.count('huggingface.co') > 0, !!moved); assert.equal(b.count('basis_transcoder.wasm'), 1); await page.close();
}

const store = 'https://huggingface.co/**', busy = seconds => ({ status: 429, headers: { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'ratelimit', ratelimit: `"resolvers";r=0;t=${seconds}` } });
const barrel = '**/f090_barrel_single.glb', far = '**/lod/barrel.idx';
const faults = {
  async 'one model is gone'() {
    const b = await bench({ before: p => p.route(barrel, r => r.fulfill({ status: 404 })) }), [a, c] = (await put(b.page, ['barrel', 'bench'])).sort((x, y) => x.name < y.name ? -1 : 1);
    assert.ok(a.standIn && !c.standIn && c.map); assert.equal(b.count('barrel_single'), 2, 'here and in the store, once each'); assert.deepEqual((await b.troubles()).map(t => t.kind), ['missing']);
    await b.page.unroute(barrel); assert.ok(!(await put(b.page, ['barrel']))[0].standIn, 'a failure must not be kept'); return b;
  },
  async 'a bad line, twice'() {
    let n = 0; const b = await bench({ before: p => p.route(barrel, r => ++n === 1 ? r.abort() : n === 2 ? r.fulfill({ status: 503 }) : r.fallback()) }), [a] = await put(b.page, ['barrel']);
    assert.ok(!a.standIn && a.map); assert.equal(n, 3); assert.deepEqual(await b.troubles(), []); return b;
  },
  async 'a line that stays bad'() {
    let n = 0; const b = await bench({ before: p => p.route(barrel, r => { n++; return r.abort(); }) }), [a] = await put(b.page, ['barrel']);
    assert.ok(a.standIn); assert.equal(n, 6, 'three times, here and in the store'); assert.deepEqual((await b.troubles()).map(t => t.kind), ['network']); return b;
  },
  // Needs the internet.
  async 'moved out of the repository'() {
    const b = await bench({ before: remove }), names = ['barrel', 'bench', 'gear', 'fountain'], far = () => b.count('huggingface.co');
    const look = () => b.page.evaluate(async () => { const { loadAtlas } = await import('./surface.js'), { stuff } = await import('./level/stuff.js'), { colour } = await loadAtlas(16), { layer } = stuff.cliff; return { slate: [...colour.image.data.slice(stuff.slate.layer * 1024, stuff.slate.layer * 1024 + 4)], cliff: [...colour.image.data.slice(layer * 1024, layer * 1024 + 4)] }; });
    for (const m of await put(b.page, names)) assert.ok(!m.standIn && m.map, m.name); const first = await look(); for (const [name, colour] of Object.entries(first)) assert.notDeepEqual(colour.slice(0, 3), [170, 170, 170], name);
    assert.ok(far() >= 10, 'asked the store ' + far()); assert.deepEqual(await b.troubles(), []); return b;
  },
  // Needs the internet the first time. The second visit has only what the browser kept.
  async 'a second visit without the store'() {
    const context = await browser.newContext(), a = await bench({ context, before: remove }); assert.ok(!(await put(a.page, ['barrel']))[0].standIn); assert.ok(a.count('huggingface.co') > 0);
    await a.page.waitForFunction(async sha => !!await (await caches.open('aincrad-assets-v1')).match('https://aincrad-assets.invalid/body/' + sha), files['models/props/f090_barrel_single.glb'].sha256); await a.page.close();
    const b = await bench({ context, before: async p => { await remove(p); await p.route(store, r => r.abort()); } }), [m] = await put(b.page, ['barrel']);
    assert.ok(!m.standIn && m.map); assert.equal(b.count('huggingface.co'), 0); assert.deepEqual(await b.troubles(), []); return b;
  },
  // Needs the internet, once the store lets us in again.
  async 'the store asks for a moment'() {
    let n = 0; const b = await bench({ before: async p => { await remove(p); await p.route(store, r => n++ ? r.continue() : r.fulfill(busy(1))); } });
    await b.page.evaluate(async () => { globalThis.told = []; (await import('./files.js')).whenQueued(s => told.push(s)); }); const [a] = await put(b.page, ['barrel']);
    assert.ok(!a.standIn && a.map); assert.equal(n, 2); assert.deepEqual(await b.page.evaluate(() => told), [2]); assert.deepEqual(await b.troubles(), []); return b;
  },
  async 'the store asks for minutes'() {
    let n = 0; const b = await bench({ before: async p => { await remove(p); await p.route(store, r => { n++; return r.fulfill(busy(280)); }); } }), t = performance.now(), [a] = await put(b.page, ['barrel']);
    assert.ok(a.standIn); assert.equal(n, 1, 'asking again only makes it longer'); assert.ok(performance.now() - t < 10000); assert.deepEqual((await b.troubles()).map(t => t.kind), ['network']);
    assert.equal(await b.page.evaluate(async () => (await import('./files.js')).minutesToWait()), 5); return b;
  },
  async 'the list of files is gone'() {
    const b = await bench({ before: p => p.route(there + 'asset-manifest.json', r => r.fulfill({ status: 404 })) }), list = await put(b.page, ['barrel', 'bench']);
    for (const m of list) assert.ok(!m.standIn && m.map, m.name); assert.equal(b.count('huggingface.co'), 0); assert.deepEqual(await b.troubles(), []); assert.ok(b.said.some(s => s.includes('no list of files for floor-090/'))); return b;
  },
  async 'the list of files is damaged'() {
    const b = await bench({ before: p => p.route(there + 'asset-manifest.json', r => r.fulfill({ json: { schema_version: 1, files: { 'models/a.glb': {} } } })) }), [a] = await put(b.page, ['barrel']);
    assert.ok(!a.standIn && a.map); assert.deepEqual(await b.troubles(), []); return b;
  },
  async 'leaving in the middle of a download'() {
    const b = await bench({ before: async p => { await remove(p); await p.route(store, () => {}); } }), dropped = b.page.waitForEvent('requestfailed', { predicate: r => r.url().startsWith('https://huggingface.co'), timeout: 5000 }), asked = b.page.waitForRequest(r => r.url().startsWith('https://huggingface.co'));
    await b.page.evaluate(() => { globalThis.end = props.fetchModel('barrel').then(() => 'loaded', e => e.kind); }); await asked;
    await b.page.evaluate(async () => (await import('./files.js')).closeLoans()); await dropped;
    assert.equal(await b.page.evaluate(() => end), 'left'); assert.equal(b.count('huggingface.co'), 1, 'nothing is asked for after leaving'); assert.deepEqual(await b.troubles(), []); return b;
  },
  async 'leaving between two tries'() {
    const b = await bench({ before: async p => { await remove(p); await p.route(store, r => r.fulfill({ status: 503, headers: { 'access-control-allow-origin': '*' } })); } }), refused = b.page.waitForResponse(r => r.url().startsWith('https://huggingface.co'));
    await b.page.evaluate(() => { globalThis.end = props.fetchModel('barrel').then(() => 'loaded', e => e.kind); }); await refused; await b.page.waitForTimeout(100);
    const before = b.asked.length; await b.page.evaluate(async () => (await import('./files.js')).closeLoans()); assert.equal(await b.page.evaluate(() => end), 'left');
    await b.page.waitForTimeout(2000); assert.deepEqual(b.asked.slice(before), []); return b;
  },
  // The floor itself, left while it is still loading. A page that is only set aside has to go on.
  async 'leaving while the floor loads'() {
    for (const persisted of [false, true]) {
      const page = await browser.newPage(), asked = [], said = []; page.on('request', r => { if (r.url().startsWith(there) || r.url().startsWith('https://huggingface.co')) asked.push(r.url()); }); page.on('pageerror', e => said.push(e.message));
      await remove(page); await page.route(store, r => r.fulfill({ status: 503, headers: { 'access-control-allow-origin': '*' } }));
      const refused = page.waitForResponse(r => r.url().startsWith('https://huggingface.co')); await page.goto(base + '?dev=1&cut=1&calm=1', { waitUntil: 'commit' }); await refused;
      assert.ok(await page.evaluate(() => !globalThis.__f068), 'still loading');
      await page.evaluate(persisted => { dispatchEvent(new PageTransitionEvent('pagehide', { persisted })); }, persisted); await page.waitForTimeout(100); const before = asked.length;
      await page.waitForTimeout(2500); if (persisted) assert.ok(asked.length > before, 'set aside, so it goes on'); else assert.deepEqual(asked.slice(before), [], 'left, so nothing more');
      if (persisted) assert.deepEqual(said, []); await page.close();
    }
  },
  async 'the store sends something else'() {
    let n = 0; const b = await bench({ before: async p => { await remove(p); await p.route(store, async r => { n++; await r.fulfill({ headers: { 'access-control-allow-origin': '*' }, body: await original('models/props/f090_crate_open.glb') }); }); } }), [a] = await put(b.page, ['barrel']);
    assert.ok(a.standIn); assert.equal(n, 3); assert.deepEqual((await b.troubles()).map(t => t.kind), ['network']); return b;
  },
  // Needs the internet for the other pictures.
  async 'a surface is gone'() {
    const b = await bench({ before: async p => { await remove(p); await p.route('**/fortress_slate_diff.webp', r => r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' } })); } });
    const seen = await b.page.evaluate(async () => { const { loadAtlas } = await import('./surface.js'), { stuff } = await import('./level/stuff.js'), { degraded, minutesToWait } = await import('./files.js'), at = stuff.slate.layer * 1024, { colour } = await loadAtlas(16); return { slate: [...colour.image.data.slice(at, at + 3)], told: degraded(), minutes: minutesToWait() }; });
    assert.deepEqual(seen, { slate: [170, 170, 170], told: true, minutes: 0 }); assert.deepEqual((await b.troubles()).map(t => t.name + ' ' + t.kind), ['surface slate missing']); return b;
  },
  async 'no unpacker for the pictures'() {
    const b = await bench({ before: p => p.route('**/basis_transcoder.wasm', r => r.fulfill({ status: 404 })) }), list = await put(b.page, ['barrel', 'bench', 'fountain', 'chest']);
    for (const m of list) { assert.ok(!m.standIn, m.name); assert.equal(m.map, m.name === 'chest', m.name); }
    assert.equal(b.count('basis_transcoder.wasm'), 3); assert.deepEqual((await b.troubles()).map(t => t.kind), ['picture']); return b;
  },
  async 'an unpacker that never answers'() {
    const b = await bench({ before: p => p.route('**/basis_transcoder.js', r => r.fulfill({ contentType: 'text/javascript', body: 'var BASIS = () => new Promise(() => {});' })) }), [a] = await put(b.page, ['barrel']);
    assert.ok(!a.standIn && !a.map); return b;
  },
  async 'a light index is gone'() {
    const b = await bench({ before: p => p.route(far, r => r.fulfill({ status: 404 })) }), [a] = await put(b.page, ['barrel']);
    assert.ok(!a.standIn && a.map); assert.equal(a.corners, 13500); assert.deepEqual((await b.troubles()).map(t => t.kind), ['lod']); return b;
  },
  async 'a light index is damaged'() {
    const b = await bench({ before: p => p.route(far, r => r.fulfill({ body: Buffer.alloc(3429, 7) })) }), [a] = await put(b.page, ['barrel']);
    assert.ok(!a.standIn && a.map); assert.equal(a.corners, 13500); assert.deepEqual((await b.troubles()).map(t => t.kind), ['lod']); return b;
  },
  async 'the same points in another order'() {
    const b = await bench({ before: p => p.route('**/lod/lod.json', async r => { const reply = await r.fetch(), book = await reply.json(); book.barrel.parts[0][6] ^= 1; await r.fulfill({ response: reply, json: book }); }) }), list = await put(b.page, ['barrel', 'bench']);
    for (const m of list) assert.equal(m.corners, m.name === 'barrel' ? 13500 : 3600, m.name); assert.deepEqual((await b.troubles()).map(t => t.name + t.kind), ['barrellod']); return b;
  },
  async 'another model under the same name'() {
    const b = await bench({ before: p => p.route(barrel, async r => r.fulfill({ body: await original('models/props/f090_crate_open.glb') })) }), [a] = await put(b.page, ['barrel']);
    assert.ok(!a.standIn && a.map); assert.equal(a.corners, 13500); assert.deepEqual((await b.troubles()).map(t => t.kind), ['lod']); return b;
  },
  async 'a format from the future'() {
    const b = await bench({ before: p => p.route(barrel, async r => r.fulfill({ body: Buffer.from((await original('models/props/f090_barrel_single.glb')).toString('latin1').replaceAll('KHR_texture_basisu', 'KHR_texture_future'), 'latin1') })) }), [a] = await put(b.page, ['barrel']);
    assert.ok(a.standIn); assert.match((await b.troubles())[0].message, /cannot read KHR_texture_future.*barrel_single/); return b;
  },
  async 'a download cut short'() {
    const b = await bench({ before: p => p.route(barrel, async r => r.fulfill({ body: (await original('models/props/f090_barrel_single.glb')).subarray(0, 90000) })) }), [a] = await put(b.page, ['barrel']);
    assert.ok(a.standIn); assert.deepEqual((await b.troubles()).map(t => t.kind), ['network']); assert.equal(b.count('barrel_single'), 3); return b;
  },
};
// The whole floor, with one landmark and the unpacker gone. It has to open, say so once, draw, and still save. Only one frame is drawn.
async function floor() {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } }), said = []; page.on('pageerror', e => said.push(e.message));
  await page.route('**/f090_stone_fountain.glb', r => r.fulfill({ status: 404 })); await page.route('**/basis_transcoder.wasm', r => r.abort()); await page.route('**/npc_*.glb', r => r.fulfill({ status: 404 }));
  await page.route('**/floor-068/stage.js', async r => { const reply = await r.fetch(); await r.fulfill({ response: reply, body: (await reply.text()).replace('render(hide) { renderer.info.reset();', 'render(hide) { camera.updateMatrixWorld(); if (!globalThis.draw) return; renderer.info.reset();') }); });
  await page.goto(base + '?dev=1&cut=1&calm=1'); await page.waitForFunction(() => globalThis.__f068 && !__f068.busy && document.querySelector('#veil.gone') && __f068.folk.full, null, { timeout: 90000 });
  const r = await page.evaluate(async () => { const { troubles } = await import('./borrow.js'), g = __f068, { props } = g.built; g.save(); g.run(false); g.warp(0, 0, 10); globalThis.draw = true; g.tick(0.02); return { drawn: g.renderer.info.render.triangles, crowds: g.folk.crowds.length, people: Object.values(g.folk.people).filter(p => p.actor?.ready).length, told: __f068.hud.told, troubles: troubles.map(t => t.name + ' ' + t.kind).sort(), standIns: [...new Set(props.children.filter(m => m.userData.standIn).map(m => m.userData.name))], props: props.children.length, saved: !!localStorage['dolvarren-068-v06-dev'] }; });
  console.log('floor', r); assert.deepEqual(r.standIns, ['fountain']); assert.ok(r.told && r.saved && r.drawn > 1e5 && r.crowds && r.people); assert.ok(r.troubles.includes('fountain missing') && r.troubles.includes('pictures picture')); assert.deepEqual(said, []); await page.close();
}

const all = { shelf: () => shelf(), 'shelf from the store': () => shelf(undefined, true), astc: () => shelf(['astc']), bc: () => shelf(['s3tc', 'bptc']), etc: () => shelf(['texture_etc']), none: () => shelf([]), floor, ...Object.fromEntries(Object.entries(faults).map(([name, run]) => [name, async () => { const b = await run(); if (!b) return; assert.ok(!b.said.some(s => s.startsWith('pageerror')), b.said.join('\n')); await b.page.close(); }])) };
try {
  const queue = Object.entries(all).filter(([name]) => !only.length || only.some(o => name.includes(o))); let failed = 0;
  // A few at a time: software rendering uses every core it is given.
  await Promise.all(Array.from({ length: 5 }, async () => { for (let next; next = queue.shift();) { const [name, run] = next, t = performance.now(); try { await run(); console.log(`ok   ${name} ${((performance.now() - t) / 1000).toFixed(1)} s`); } catch (error) { failed++; console.error(`FAIL ${name}\n`, error.message); } } }));
  if (failed) process.exitCode = 1;
} finally { await browser.close(); }
