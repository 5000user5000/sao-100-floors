import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { ASSET_BASE_URL, CACHE_NAME, clearAssetCache, createAssets, manifestProblems, mirrorUrl } from '../assets.js';

const REV = 'a'.repeat(40);
const A = 'https://a.test/{revision}/{path}';
const B = 'https://b.test/{sha256}';
const body = (size, fill = 1) => new Uint8Array(size).fill(fill);
const sha = data => createHash('sha256').update(data).digest('hex');
const entry = data => ({ bytes: data.length, sha256: sha(data), license: 'CC0-1.0', author: 'test' });
const manifestOf = files => ({ schema_version: 1, revision: REV, prefix: 'floor-000/',
  files: Object.fromEntries(Object.entries(files).map(([path, data]) => [path, entry(data)])) });
const quiet = { warn() {} };

function fakeCaches({ failPut = false } = {}) {
  const stores = new Map();
  return {
    stores,
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      const map = stores.get(name);
      return {
        async match(key) { return map.get(key.url ?? key)?.clone(); },
        async put(key, response) {
          if (failPut && key.includes('/body/')) throw new DOMException('full', 'QuotaExceededError');
          map.set(key, response);
        },
        async delete(key) { return map.delete(key); },
        async keys() { return [...map.keys()].map(url => ({ url })); },
      };
    },
    async delete(name) { return stores.delete(name); },
  };
}

// routes: 網址 -> Uint8Array、HTTP 狀態碼，或 (signal) => Response
function fakeFetch(routes) {
  const calls = [];
  const fetch = async (url, { signal } = {}) => {
    calls.push(url);
    signal?.throwIfAborted();
    const route = routes[url];
    if (typeof route === 'function') return route(signal);
    if (typeof route === 'number') return new Response(null, { status: route });
    if (!route) throw new TypeError('network');
    return new Response(route);
  };
  return { fetch, calls };
}
const hang = signal => new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));

const make = (routes, files, options = {}) => {
  const net = fakeFetch(routes);
  const assets = createAssets({ base: 'https://site.test/floor/game.js', manifest: files && manifestOf(files), mirrors: [A, B],
    localFirst: false, log: quiet, fetch: net.fetch, caches: fakeCaches(), storage: null, retryMs: 0, attempts: 1, ...options });
  return { assets, calls: net.calls };
};
const bytesOf = async promise => new Uint8Array(await promise);
const atA = path => `https://a.test/${REV}/floor-000/${path}`;
const LOCAL = 'https://site.test/floor/';

test('without a manifest every path is the plain local file', async () => {
  const { assets, calls } = make({ [`${LOCAL}models/a.glb`]: body(4) }, null);
  assert.deepEqual(await bytesOf(assets.bytes('models/a.glb')), body(4));
  assert.deepEqual(calls, [`${LOCAL}models/a.glb`]);
});

test('second visit is served from the cache without any request', async () => {
  const caches = fakeCaches(), data = body(8);
  const first = make({ [atA('a.glb')]: data }, { 'a.glb': data }, { caches });
  await first.assets.bytes('a.glb');
  await first.assets.idle();
  const second = make({}, { 'a.glb': data }, { caches });
  assert.deepEqual(await bytesOf(second.assets.bytes('a.glb')), data);
  assert.equal(second.calls.length, 0);
});

test('a damaged cache entry is dropped and downloaded again', async () => {
  const caches = fakeCaches(), data = body(8);
  const first = make({ [atA('a.glb')]: data }, { 'a.glb': data }, { caches });
  await first.assets.bytes('a.glb');
  await first.assets.idle();
  const map = caches.stores.get(CACHE_NAME);
  map.set([...map.keys()].find(key => key.includes('/body/')), new Response(body(8, 9)));
  const second = make({ [atA('a.glb')]: data }, { 'a.glb': data }, { caches });
  assert.deepEqual(await bytesOf(second.assets.bytes('a.glb')), data);
  assert.equal(second.calls.length, 1);
});

test('falls through mirrors on network error, wrong content and wrong size, then to the local file', async () => {
  const data = body(8), atB = `https://b.test/${sha(data)}`;
  for (const bad of [undefined, 500, body(8, 9), body(3), body(20)]) {
    const { assets, calls } = make({ [atA('a.glb')]: bad, [atB]: data }, { 'a.glb': data });
    assert.deepEqual(await bytesOf(assets.bytes('a.glb')), data);
    assert.deepEqual(calls, [atA('a.glb'), atB]);
  }
  const { assets } = make({ [`${LOCAL}a.glb`]: data }, { 'a.glb': data });
  assert.deepEqual(await bytesOf(assets.bytes('a.glb')), data);
});

test('a mirror that sends nothing is abandoned and tried last for later files', async () => {
  const one = body(8), two = body(9);
  const { assets, calls } = make({ [atA('1.glb')]: hang, [`https://b.test/${sha(one)}`]: one, [`https://b.test/${sha(two)}`]: two },
    { '1.glb': one, '2.glb': two }, { stallMs: 20 });
  await assets.bytes('1.glb');
  await assets.bytes('2.glb');
  assert.deepEqual(calls.slice(2), [`https://b.test/${sha(two)}`]);
});

test('a slow but moving download is not treated as stalled', async () => {
  const data = body(6);
  const slow = () => new Response(new ReadableStream({ async start(c) {
    for (const value of data) { await new Promise(r => setTimeout(r, 25)); c.enqueue(new Uint8Array([value])); }
    c.close();
  } }));
  const { assets, calls } = make({ [atA('a.glb')]: slow }, { 'a.glb': data }, { stallMs: 100 });
  assert.deepEqual(await bytesOf(assets.bytes('a.glb')), data);
  assert.equal(calls.length, 1);
});

test('localhost reads the local file first', async () => {
  const data = body(8);
  const { assets, calls } = make({ [`${LOCAL}a.glb`]: data }, { 'a.glb': data }, { localFirst: true });
  await assets.bytes('a.glb');
  assert.deepEqual(calls, [`${LOCAL}a.glb`]);
});

test('failure names every source; a transient failure is retried', async () => {
  const data = body(8);
  const bad = make({ [atA('a.glb')]: 404 }, { 'a.glb': data });
  await assert.rejects(bad.assets.bytes('a.glb'), error => /a\.test/.test(error.message) && /b\.test/.test(error.message) && /site\.test/.test(error.message));
  let n = 0;
  const flaky = make({ [atA('a.glb')]: () => new Response(n++ ? data : null, { status: n > 1 ? 200 : 503 }) }, { 'a.glb': data }, { mirrors: [A], attempts: 2 });
  assert.deepEqual(await bytesOf(flaky.assets.bytes('a.glb')), data);
});

test('dispose cancels only its own downloads and revokes only its own URLs', async t => {
  const data = body(8), revoked = [];
  const original = URL.revokeObjectURL;
  URL.revokeObjectURL = url => { revoked.push(url); original.call(URL, url); };
  t.after(() => { URL.revokeObjectURL = original; });
  const scene = new AbortController();
  const one = make({ [atA('a.glb')]: data, [atA('b.glb')]: hang }, { 'a.glb': data, 'b.glb': body(9) }, { signal: scene.signal });
  const two = make({ [atA('a.glb')]: data }, { 'a.glb': data });
  const url = await one.assets.blobUrl('a.glb');
  await two.assets.blobUrl('a.glb');
  const waiting = one.assets.bytes('b.glb');
  setTimeout(() => scene.abort(), 10);
  await assert.rejects(waiting, { name: 'AbortError' });
  assert.deepEqual(revoked, [url]);
  assert.equal(one.assets.disposed, true);
  assert.equal(two.assets.disposed, false);
  await assert.rejects(one.assets.bytes('a.glb'), { name: 'AbortError' });
});

test('concurrent requests share one download but not one buffer', async () => {
  const data = body(8);
  const { assets, calls } = make({ [atA('a.glb')]: data }, { 'a.glb': data });
  const [x, y] = await Promise.all([assets.bytes('a.glb').then(b => { structuredClone(b, { transfer: [b] }); return b; }), assets.bytes('a.glb')]);
  assert.equal(calls.length, 1);
  assert.equal(x.byteLength, 0);
  assert.deepEqual(new Uint8Array(y), data);
});

test('downloads never exceed the parallel limit', async () => {
  let now = 0, most = 0;
  const files = {}, routes = {};
  for (let i = 0; i < 12; i++) {
    files[`${i}.glb`] = body(4, i);
    routes[atA(`${i}.glb`)] = async () => { most = Math.max(most, ++now); await new Promise(r => setTimeout(r, 5)); now--; return new Response(body(4, i)); };
  }
  const { assets } = make(routes, files, { parallel: 3 });
  await Promise.all(Object.keys(files).map(assets.bytes));
  assert.equal(most, 3);
});

const visit = async (caches, path, data, options) => {
  const { assets } = make({ [atA(path)]: data }, { [path]: data }, { caches, ...options });
  await assets.bytes(path);
  await assets.idle();
};
const cachedShas = caches => [...caches.stores.get(CACHE_NAME)?.keys() ?? []].filter(k => k.includes('/body/')).map(k => k.split('/').pop());

test('the cap evicts the least recently used file and other caches stay untouched', async () => {
  const caches = fakeCaches(), pause = () => new Promise(r => setTimeout(r, 3));
  await (await caches.open('floor-084-v1')).put('https://site.test/x', new Response('keep'));
  const [a, b, c] = [body(10, 1), body(10, 2), body(10, 3)], cap = { maxCacheBytes: 20 };
  for (const [path, data] of [['a', a], ['b', b], ['a', a], ['c', c]]) { await visit(caches, path, data, cap); await pause(); }
  assert.deepEqual(cachedShas(caches).sort(), [sha(a), sha(c)].sort());
  await clearAssetCache(caches);
  assert.deepEqual([...caches.stores.keys()], ['floor-084-v1']);
});

test('nothing is cached when it would eat into the space kept for saves', async () => {
  const caches = fakeCaches();
  await visit(caches, 'a', body(10), { reserveBytes: 50, storage: { estimate: async () => ({ quota: 100, usage: 45 }) } });
  assert.deepEqual(cachedShas(caches), []);
});

test('quota errors, a blocked Cache API and insecure pages still load', async () => {
  const data = body(8), routes = { [atA('a.glb')]: data }, files = { 'a.glb': data };
  const full = fakeCaches({ failPut: true });
  for (const options of [{ caches: full }, { caches: { open: async () => { throw new DOMException('no', 'SecurityError'); } } }, { crypto: {} }, { caches: null }]) {
    const { assets } = make(routes, files, options);
    assert.deepEqual(await bytesOf(assets.bytes('a.glb')), data);
    await assets.idle();
  }
  assert.deepEqual([...full.stores.get(CACHE_NAME).keys()], []);
});

test('manifest rules and mirror templates reject moving targets', async () => {
  assert.deepEqual(manifestProblems(manifestOf({ 'a.glb': body(1) })), []);
  const bad = manifestOf({ '../a.glb': body(1) });
  bad.revision = 'main';
  delete bad.files['../a.glb'].license;
  assert.equal(manifestProblems(bad).length, 3);
  assert.throws(() => createAssets({ mirrors: ['https://x.test/resolve/main/{path}'] }), TypeError);
  assert.equal(mirrorUrl(A, { path: 'a b#.glb', prefix: 'p/', revision: REV }), `https://a.test/${REV}/p/a%20b%23.glb`);
  createAssets({ mirrors: ASSET_BASE_URL });
  const { assets } = make({}, null, { manifest: bad });
  await assert.rejects(assets.bytes('a.glb'), /資產清單格式錯誤/);
});
