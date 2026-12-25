import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { ASSET_BASE_URL, CACHE_NAME, clearAssetCache, createAssets, manifestProblems, mirrorUrl } from '../assets.js';

const REV = 'a'.repeat(40);
const A = 'https://a.test/{revision}/{path}';
const B = 'https://b.test/{sha256}';
const body = (size, fill = 1) => new Uint8Array(size).fill(fill);
const sha = data => createHash('sha256').update(data).digest('hex');
const entry = data => ({ revision: REV, bytes: data.length, sha256: sha(data), license: 'CC0-1.0', author: 'test' });
const manifestOf = files => ({ schema_version: 1, prefix: 'floor-000/',
  files: Object.fromEntries(Object.entries(files).map(([path, data]) => [path, entry(data)])) });
const quiet = { warn() {} };

// slow：每個動作前隨機讓出執行權，讓兩個載入器的寫入交錯。
function fakeCaches({ failPut = false, slow = false } = {}) {
  const stores = new Map();
  const yieldNow = async () => { if (slow) for (let i = Math.random() * 4; i > 0; i--) await new Promise(setImmediate); };
  return {
    stores,
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      const map = stores.get(name);
      return {
        async match(key) { await yieldNow(); return map.get(key.url ?? key)?.clone(); },
        async put(key, response) {
          await yieldNow();
          if (failPut && key.includes('/body/')) throw new DOMException('full', 'QuotaExceededError');
          map.set(key, response);
        },
        async delete(key) { await yieldNow(); return map.delete(key); },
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

test('localhost keeps an edited local file even when the released one is cached', async () => {
  const caches = fakeCaches(), released = body(8), warnings = [];
  const online = make({ [atA('a.glb')]: released }, { 'a.glb': released }, { caches });
  await online.assets.bytes('a.glb');
  await online.assets.idle();
  for (const edited of [body(8, 5), body(30, 5)]) {
    const { assets, calls } = make({ [`${LOCAL}a.glb`]: edited }, { 'a.glb': released }, { caches, localFirst: true, log: { warn: text => warnings.push(text) } });
    assert.deepEqual(await bytesOf(assets.bytes('a.glb')), edited);
    assert.deepEqual(calls, [`${LOCAL}a.glb`]);
  }
  assert.equal(warnings.length, 2);
  assert.match(warnings[0], /--add/);
});

test('localhost uses the released file when the local one is missing or is a fallback page', async () => {
  const data = body(8);
  const page = () => new Response('<!doctype html>', { headers: { 'content-type': 'text/html; charset=utf-8' } });
  for (const local of [404, page]) {
    const { assets } = make({ [`${LOCAL}a.glb`]: local, [atA('a.glb')]: data }, { 'a.glb': data }, { localFirst: true });
    assert.deepEqual(await bytesOf(assets.bytes('a.glb')), data);
  }
});

const tooMany = seconds => new Response(null, { status: 429, headers: { ratelimit: `"resolvers";r=0;t=${seconds}` } });

test('a rate limited file waits for the announced time, then loads; other files keep loading', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const flush = async () => { for (let i = 0; i < 50; i++) await new Promise(resolve => setImmediate(resolve)); };
  const data = body(8), waits = [];
  let open = false, asked = 0;
  const { assets } = make({ [atA('a.glb')]: () => { asked++; return open ? new Response(data) : tooMany(40); }, [`${LOCAL}ui.png`]: body(3) },
    { 'a.glb': data }, { mirrors: [A], parallel: 1, onWait: wait => waits.push(wait) });
  const result = bytesOf(assets.bytes('a.glb'));
  await flush();
  assert.deepEqual(waits, [{ path: 'a.glb', seconds: 41 }]);
  assert.equal((await assets.bytes('ui.png')).byteLength, 3);
  open = true;
  t.mock.timers.tick(30_000);
  await flush();
  assert.equal(asked, 1);
  t.mock.timers.tick(12_000);
  await flush();
  assert.equal(asked, 2);
  assert.deepEqual(await result, data); // 核對 SHA-256 的時間不固定，要等它完成
});

test('a rate limited mirror is skipped when another one works; endless limits and dispose end the wait', async () => {
  const data = body(8);
  const two = make({ [atA('a.glb')]: () => tooMany(200), [`https://b.test/${sha(data)}`]: data }, { 'a.glb': data });
  assert.deepEqual(await bytesOf(two.assets.bytes('a.glb')), data);
  const never = make({ [atA('a.glb')]: () => tooMany(200) }, { 'a.glb': data }, { mirrors: [A], onWait: () => assert.fail('超過 60 秒不該等') });
  await assert.rejects(never.assets.bytes('a.glb'), error => /429/.test(error.message) && error.retryAfterSeconds > 190 && error.retryAfterSeconds <= 201);
  const broken = make({}, { 'a.glb': data }, { mirrors: [A] });
  await assert.rejects(broken.assets.bytes('a.glb'), error => !('retryAfterSeconds' in error));
  const left = make({ [atA('a.glb')]: () => tooMany(20) }, { 'a.glb': data }, { mirrors: [A], onWait: () => left.assets.dispose() });
  await assert.rejects(left.assets.bytes('a.glb'), { name: 'AbortError' });
});

test('each file is read from its own revision', async () => {
  const a = body(3), b = body(4), newer = 'c'.repeat(40);
  const manifest = manifestOf({ 'a.glb': a, 'b.glb': b });
  manifest.files['b.glb'].revision = newer;
  const { assets, calls } = make({ [atA('a.glb')]: a, [atA('b.glb').replace(REV, newer)]: b }, null, { manifest, mirrors: [A] });
  assert.deepEqual(await bytesOf(assets.bytes('a.glb')), a);
  assert.deepEqual(await bytesOf(assets.bytes('b.glb')), b);
  assert.equal(calls.length, 2);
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
  bad.files['../a.glb'].revision = 'main';
  delete bad.files['../a.glb'].license;
  assert.equal(manifestProblems(bad).length, 3);
  assert.throws(() => createAssets({ mirrors: ['https://x.test/resolve/main/{path}'] }), TypeError);
  assert.equal(mirrorUrl(A, { path: 'a b#.glb', prefix: 'p/', revision: REV }), `https://a.test/${REV}/p/a%20b%23.glb`);
  createAssets({ mirrors: ASSET_BASE_URL });
  const { assets } = make({}, null, { manifest: bad });
  await assert.rejects(assets.bytes('a.glb'), /資產清單格式錯誤/);
});

// ---- 多個載入器共用同一份快取

const storedBytes = async caches => {
  let sum = 0;
  for (const [key, response] of caches.stores.get(CACHE_NAME) ?? []) if (key.includes('/body/')) sum += (await response.clone().arrayBuffer()).byteLength;
  return sum;
};
const load = async (create, caches, path, data, options) => {
  const net = fakeFetch({ [atA(path)]: data });
  const assets = create({ base: LOCAL, manifest: manifestOf({ [path]: data }), mirrors: [A], localFirst: false, log: quiet, fetch: net.fetch, caches, storage: null, ...options });
  await assets.bytes(path);
  return assets;
};
// 假的 Web Locks，同名的依序執行，跟瀏覽器跨分頁的行為一樣。
const fakeLocks = () => {
  let last = Promise.resolve();
  return { used: 0, request(name, run) { this.used++; return last = last.catch(() => {}).then(run); } };
};

test('loaders that take turns stay under one shared cap', async () => {
  const caches = fakeCaches(), files = Object.fromEntries([1, 2, 3].map(n => [`${n}.glb`, body(60, n)]));
  const routes = Object.fromEntries(Object.entries(files).map(([path, data]) => [atA(path), data]));
  const [one, two] = [0, 1].map(() => make(routes, files, { caches, maxCacheBytes: 130 }).assets);
  for (const [assets, path] of [[one, '1.glb'], [two, '2.glb'], [one, '3.glb']]) { await assets.bytes(path); await assets.idle(); }
  assert.equal(await storedBytes(caches), 120);
});

test('overlapping writes from many loaders and tabs never exceed the cap or lose count', async () => {
  const tabs = [createAssets, (await import('../assets.js?tab=2')).createAssets];
  for (let round = 0; round < 10; round++) {
    const caches = fakeCaches({ slow: true }), locks = fakeLocks(), options = { maxCacheBytes: 100, locks };
    const all = await Promise.all([1, 2, 3, 4, 5, 6].map(n => load(tabs[n % 2], caches, `${n}.glb`, body(60, n), options)));
    await Promise.all(all.map(assets => assets.idle()));
    assert.equal(await storedBytes(caches), 60);
    assert.ok(locks.used >= 6);
    // 沒有漏記的檔案：再放一個大檔，舊的都要能清掉。
    await (await load(createAssets, caches, 'big.glb', body(100, 9), options)).idle();
    assert.equal(await storedBytes(caches), 100);
  }
});

test('without Web Locks, loaders in one page still take turns', async () => {
  const caches = fakeCaches({ slow: true }), options = { maxCacheBytes: 100, locks: null };
  const all = await Promise.all([1, 2, 3, 4].map(n => load(createAssets, caches, `${n}.glb`, body(60, n), options)));
  await Promise.all(all.map(assets => assets.idle()));
  assert.equal(await storedBytes(caches), 60);
});

test('two loaders writing at once leave the space kept for saves alone', async () => {
  const caches = fakeCaches({ slow: true }), storage = { estimate: async () => ({ quota: 200, usage: await storedBytes(caches) }) };
  const all = await Promise.all([1, 2].map(n => load(createAssets, caches, `${n}.glb`, body(60, n), { reserveBytes: 100, storage })));
  await Promise.all(all.map(assets => assets.idle()));
  assert.equal(await storedBytes(caches), 60);
});

test('files left by an interrupted write or an older version are counted and can be evicted', async () => {
  const caches = fakeCaches(), cache = await caches.open(CACHE_NAME), old = body(60, 1), key = kind => `https://aincrad-assets.invalid/${kind}/${sha(old)}`;
  await cache.put(key('body'), new Response(old));
  await cache.put(key('note'), new Response(JSON.stringify({ bytes: 60, used: 1 })));
  await visit(caches, 'new.glb', body(60, 2), { maxCacheBytes: 100 });
  assert.deepEqual(cachedShas(caches), [sha(body(60, 2))]);
  assert.equal([...caches.stores.get(CACHE_NAME).keys()].some(url => url.includes('/note/')), false);
});

test('a file that is on record but missing is stored again', async () => {
  const caches = fakeCaches(), data = body(8), files = { '1.glb': body(9), 'a.glb': data };
  const { assets } = make({ [atA('1.glb')]: files['1.glb'], [atA('a.glb')]: data }, files, { caches });
  await assets.bytes('1.glb'); // 這個載入器已經對過帳
  await visit(caches, 'a.glb', data);
  await (await caches.open(CACHE_NAME)).delete(`https://aincrad-assets.invalid/body/${sha(data)}`);
  await assets.bytes('a.glb');
  await assets.idle();
  assert.ok(cachedShas(caches).includes(sha(data)));
});

test('a cleared cache is filled again by a loader that is still open', async () => {
  const caches = fakeCaches(), files = { '1.glb': body(8, 1), '2.glb': body(8, 2) };
  const { assets } = make({ [atA('1.glb')]: files['1.glb'], [atA('2.glb')]: files['2.glb'] }, files, { caches });
  await assets.bytes('1.glb');
  await assets.idle();
  await clearAssetCache(caches);
  await assets.bytes('2.glb');
  await assets.idle();
  assert.deepEqual(cachedShas(caches), [sha(files['2.glb'])]);
});

// ---- 離場與回呼

test('a Blob URL requested just before dispose is never left behind', async t => {
  const live = new Set(), { createObjectURL, revokeObjectURL } = URL;
  URL.createObjectURL = blob => { const url = createObjectURL.call(URL, blob); live.add(url); return url; };
  URL.revokeObjectURL = url => { live.delete(url); revokeObjectURL.call(URL, url); };
  t.after(() => Object.assign(URL, { createObjectURL, revokeObjectURL }));
  const data = body(8), { assets } = make({ [atA('a.glb')]: data }, { 'a.glb': data });
  const first = assets.bytes('a.glb').then(() => assets.dispose()), second = assets.blobUrl('a.glb');
  await first;
  await assert.rejects(second, { name: 'AbortError' });
  assert.equal(live.size, 0);
});

test('a broken progress or wait callback affects neither the file nor the cache', async t => {
  const caches = fakeCaches(), data = body(8), fail = () => { throw new Error('ui'); };
  const first = make({ [atA('a.glb')]: data }, { 'a.glb': data }, { caches, onProgress: fail });
  assert.deepEqual(await bytesOf(first.assets.bytes('a.glb')), data);
  await first.assets.idle();
  assert.equal(first.calls.length, 1);
  const second = make({}, { 'a.glb': data }, { caches, onProgress: fail });
  assert.deepEqual(await bytesOf(second.assets.bytes('a.glb')), data);
  await second.assets.idle();
  assert.equal(second.calls.length, 0);
  assert.deepEqual(cachedShas(caches), [sha(data)]);
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  let asked = 0;
  const limited = make({ [atA('a.glb')]: () => (asked++ ? new Response(data) : tooMany(5)) }, { 'a.glb': data }, { mirrors: [A], onWait: fail });
  const waiting = bytesOf(limited.assets.bytes('a.glb'));
  for (let i = 0; i < 50; i++) await new Promise(resolve => setImmediate(resolve));
  t.mock.timers.tick(6000);
  assert.deepEqual(await waiting, data);
});

test('no progress is reported after leaving while the cache is being read', async () => {
  const caches = fakeCaches(), data = body(8), seen = [];
  await visit(caches, 'a.glb', data);
  const { assets } = make({}, { 'a.glb': data }, { onProgress: info => seen.push(info), caches: { ...caches, async open(name) {
    const cache = await caches.open(name);
    return { ...cache, async match(key) { const hit = await cache.match(key); if (String(key).includes('/body/')) assets.dispose(); return hit; } };
  } } });
  await assert.rejects(assets.bytes('a.glb'), { name: 'AbortError' });
  assert.deepEqual(seen, []);
});

test('files still waiting for a slot are not requested after leaving', async () => {
  const files = { '1.glb': body(8, 1), '2.glb': body(8, 2), '3.glb': body(8, 3) }, seen = [];
  for (const localFirst of [true, false]) {
    const routes = Object.fromEntries(Object.entries(files).flatMap(([path, data]) => [[LOCAL + path, data], [atA(path), data]]));
    const { assets, calls } = make(routes, files, { localFirst, parallel: 1, onProgress: ({ path }) => { seen.push(path); assets.dispose(); } });
    const results = await Promise.allSettled(Object.keys(files).map(assets.bytes));
    assert.deepEqual(results.map(({ reason }) => reason?.name), ['AbortError', 'AbortError', 'AbortError']);
    assert.equal(calls.length, 1);
  }
  assert.deepEqual(seen, ['1.glb', '1.glb']);
});

test('the unread body of a refused response is cancelled', async () => {
  const data = body(8);
  for (const init of [{ status: 404 }, { status: 503 }, { status: 429, headers: { 'retry-after': '200' } }, { headers: { 'content-type': 'text/html' } }]) {
    let cancelled = 0;
    const refuse = () => new Response(new ReadableStream({ cancel() { cancelled++; } }), init);
    const { assets } = make({ [atA('a.glb')]: refuse, [`https://b.test/${sha(data)}`]: data }, { 'a.glb': data });
    assert.deepEqual(await bytesOf(assets.bytes('a.glb')), data);
    assert.equal(cancelled, 1, JSON.stringify(init));
  }
});

// ---- 還在排隊寫快取的檔案

test('a file whose cache write is still queued is not downloaded again', async () => {
  const caches = fakeCaches(), data = body(8);
  let open;
  const gate = new Promise(resolve => { open = resolve; });
  const locks = { request: async (_, run) => { await gate; return run(); } }; // 別的分頁佔著鎖，寫入輪不到
  const { assets, calls } = make({ [atA('a.glb')]: data }, { 'a.glb': data }, { caches, locks });
  const first = await assets.bytes('a.glb');
  structuredClone(first, { transfer: [first] }); // 轉移給 Worker 後，下一個人仍要拿到完整內容
  assert.deepEqual(await bytesOf(assets.bytes('a.glb')), data);
  assert.deepEqual(cachedShas(caches), []);
  assert.equal(calls.length, 1);
  open();
  await assets.idle();
  assert.deepEqual(cachedShas(caches), [sha(data)]);
});

test('a queued file is let go once its write ends, is skipped or fails', async () => {
  const data = body(8), full = { storage: { estimate: async () => ({ quota: 10, usage: 9 }) } };
  for (const [options, wiped] of [[{ caches: fakeCaches() }, true], [{ caches: fakeCaches(), ...full }], [{ caches: fakeCaches({ failPut: true }) }]]) {
    const { assets, calls } = make({ [atA('a.glb')]: data }, { 'a.glb': data }, options);
    await assets.bytes('a.glb');
    await assets.idle();
    if (wiped) await clearAssetCache(options.caches);
    assert.deepEqual(await bytesOf(assets.bytes('a.glb')), data);
    assert.equal(calls.length, 2); // 沒有留在記憶體裡，所以要重新下載
  }
});

// ---- 頁面暫停。tick 一次跳過很久，等同頁面凍結後恢復：計時器比預定時間晚很多才觸發。

const settle = async (done = () => false) => { for (let i = 0; i < 200 && !done(); i++) await new Promise(resolve => setImmediate(resolve)); };
const STALL = 1000, FREEZE = 60_000;
const pausable = async (t, data) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  let stream;
  const route = signal => new Response(new ReadableStream({ start(c) { stream = c; signal.addEventListener('abort', () => c.error(signal.reason)); } }));
  const { assets, calls } = make({ [atA('a.glb')]: route, [`https://b.test/${sha(data)}`]: data }, { 'a.glb': data }, { stallMs: STALL });
  const result = bytesOf(assets.bytes('a.glb'));
  await settle(() => stream);
  return { result, calls, stream };
};

test('a page that was paused does not drop downloads that are still alive', async t => {
  const data = body(8), { result, calls, stream } = await pausable(t, data);
  for (const part of [data.slice(0, 4), data.slice(4)]) { // 收到資料後再暫停一次也一樣
    t.mock.timers.tick(FREEZE);
    await settle();
    stream.enqueue(part);
    await settle();
  }
  stream.close();
  assert.deepEqual(await result, data);
  assert.deepEqual(calls, [atA('a.glb')]);
});

test('a connection that is dead after the pause is still dropped', async t => {
  const data = body(8);
  for (const next of [STALL, FREEZE]) { // 準時觸發，或又暫停一次：只多等一回
    const { result, calls } = await pausable(t, data);
    t.mock.timers.tick(FREEZE);
    await settle();
    assert.equal(calls.length, 1);
    t.mock.timers.tick(next);
    await settle(() => calls.length > 1);
    assert.equal(calls.length, 2);
    assert.deepEqual(await result, data);
    t.mock.timers.reset();
  }
});
