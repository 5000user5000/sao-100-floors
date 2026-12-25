// 共用資產載入器（RFC #684）：大檔可放在主倉之外，樓層仍用原本的相對路徑取用。
// 純 ES 模組，不匯入 three.js。每個場景各建一個，離場時 dispose() 只清那個場景的東西。

// 外部鏡像，依序嘗試。換地方只改這裡；空陣列代表全部讀本地相對路徑。
// 可用 {path}、{revision}、{sha256}。必須含 {revision} 或 {sha256}，不得指向會變動的分支。
export const ASSET_BASE_URL = Object.freeze([
  'https://huggingface.co/datasets/sao-100-floors/sao-100-floors-assets/resolve/{revision}/{path}',
]);

export const CACHE_NAME = 'aincrad-assets-v1';
const MiB = 1024 * 1024;

export const DEFAULTS = Object.freeze({
  maxCacheBytes: 300 * MiB, // 快取總量上限
  reserveBytes: 100 * MiB,  // 至少留給存檔（IndexedDB、localStorage）的網站額度
  stallMs: 15000,           // 這麼久沒收到任何資料就換下一個來源
  parallel: 6,              // 同時下載數
  attempts: 2,              // 全部來源都失敗時，整輪最多試幾次
  retryMs: 1000,
  maxWaitMs: 60000,         // 被限流時，單一檔案最多總共等多久。背景載入可以調長（Hugging Face 每 5 分鐘重算）
});

const TYPES = {
  glb: 'model/gltf-binary', gltf: 'model/gltf+json', webp: 'image/webp', png: 'image/png',
  jpg: 'image/jpeg', jpeg: 'image/jpeg', svg: 'image/svg+xml', ktx2: 'image/ktx2',
  ogg: 'audio/ogg', mp3: 'audio/mpeg', wav: 'audio/wav', mp4: 'video/mp4', webm: 'video/webm',
  json: 'application/json',
};

const abortError = () => new DOMException('資產載入已取消', 'AbortError');
const encodePath = path => path.split('/').map(encodeURIComponent).join('/');
const safePath = path => typeof path === 'string' && path !== '' && !/[\\:?#]|^\//.test(path)
  && path.split('/').every(part => part && part !== '.' && part !== '..');

// 回傳問題清單，空陣列代表格式正確。CI 與瀏覽器共用同一套規則。
export function manifestProblems(manifest) {
  const problems = [];
  const text = value => typeof value === 'string' && value.trim() !== '';
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) return ['內容必須是物件'];
  if (manifest.schema_version !== 1) problems.push('schema_version 必須是 1');
  if (!/^[0-9a-f]{40}$/.test(manifest.revision ?? '')) problems.push('revision 必須是 40 位 commit SHA，不可用分支名稱');
  if (manifest.prefix !== undefined && !(typeof manifest.prefix === 'string' && manifest.prefix.endsWith('/')
    && safePath(manifest.prefix.slice(0, -1)))) problems.push('prefix 必須是以 / 結尾的相對路徑');
  const files = manifest.files;
  if (!files || typeof files !== 'object' || Array.isArray(files)) return [...problems, 'files 必須是物件'];
  for (const [path, entry] of Object.entries(files)) {
    if (!safePath(path)) problems.push(`${path}：路徑必須是相對路徑，不含 ..、反斜線、? 或 #`);
    if (!Number.isSafeInteger(entry?.bytes) || entry.bytes <= 0) problems.push(`${path}：bytes 必須是正整數`);
    if (!/^[0-9a-f]{64}$/.test(entry?.sha256 ?? '')) problems.push(`${path}：sha256 必須是 64 位小寫十六進位`);
    if (!text(entry?.license)) problems.push(`${path}：缺少 license`);
    if (!text(entry?.author)) problems.push(`${path}：缺少 author`);
  }
  return problems;
}

export function mirrorUrl(template, { path, prefix = '', revision, sha256 }) {
  const values = { path: encodePath(prefix + path), revision, sha256 };
  return template.replace(/\{(path|revision|sha256)\}/g, (_, key) => values[key]);
}

function checkMirrors(mirrors) {
  for (const template of mirrors) {
    if (!/^https?:\/\//.test(template) || !/\{(revision|sha256)\}/.test(template)
      || !/\{(path|sha256)\}/.test(template)) throw new TypeError(`鏡像網址必須固定版本並含檔案位置：${template}`);
  }
  return [...mirrors];
}

// 被限流（HTTP 429）時要等幾秒。Hugging Face 用 RateLimit: "resolvers";r=0;t=秒數，其他服務多半用 Retry-After。
export const rateLimitSeconds = headers =>
  (Number(/;\s*t=(\d+)/.exec(headers.get('ratelimit') ?? '')?.[1] ?? headers.get('retry-after')) || 30) + 1;

// 本機開發（含用區網網址測手機）先讀磁碟上的檔案；線上先走鏡像，本地路徑留作最後備援。
const isLocalPage = () => {
  const { protocol, hostname } = globalThis.location ?? {};
  return protocol === 'file:'
    || /^(localhost|\[::1\]|(127|10)(\.\d+){3}|192\.168(\.\d+){2}|172\.(1[6-9]|2\d|3[01])(\.\d+){2}|.*\.(localhost|local))$/.test(hostname ?? '');
};

const hex = buffer => Array.from(new Uint8Array(buffer), b => b.toString(16).padStart(2, '0')).join('');

// ---- 快取：以 SHA-256 為鍵。只碰 CACHE_NAME，不碰存檔。
// 內容與使用紀錄分開存，更新「最近使用」時不必重寫整個大檔。

const bodyKey = sha => `https://aincrad-assets.invalid/body/${sha}`;
const noteKey = sha => `https://aincrad-assets.invalid/note/${sha}`;

function createStore({ caches, storage, maxCacheBytes, reserveBytes, log }) {
  let off = !caches;
  let opening = null;
  let queue = Promise.resolve();
  const index = new Map();   // sha -> { bytes, used }
  const session = new Set(); // 這次用過的不淘汰，避免單層超過上限時反覆重抓

  const disable = error => {
    if (!off) log.warn?.('[assets] 快取停用，改為直接下載', error);
    off = true;
  };
  const open = () => opening ??= (async () => {
    const cache = await caches.open(CACHE_NAME);
    const notes = (await cache.keys()).filter(request => request.url.includes('/note/'));
    await Promise.all(notes.map(async request => {
      const note = await (await cache.match(request))?.json().catch(() => null);
      if (note) index.set(request.url.split('/').pop(), note);
    }));
    return cache;
  })();
  const note = (cache, sha, bytes) => {
    const entry = { bytes, used: Date.now() };
    index.set(sha, entry);
    session.add(sha);
    return cache.put(noteKey(sha), new Response(JSON.stringify(entry)));
  };
  const drop = async (cache, sha) => {
    await cache.delete(bodyKey(sha));
    await cache.delete(noteKey(sha));
    index.delete(sha);
  };
  const total = () => [...index.values()].reduce((sum, entry) => sum + entry.bytes, 0);
  // 從最久沒用的開始刪，直到騰出 need 位元組；騰不出來回傳 false，而且什麼都不刪。
  const free = async (cache, need) => {
    const old = [...index].filter(([sha]) => !session.has(sha)).sort((a, b) => a[1].used - b[1].used);
    if (old.reduce((sum, [, entry]) => sum + entry.bytes, 0) < need) return false;
    for (const [sha, entry] of old) {
      if (need <= 0) break;
      await drop(cache, sha);
      need -= entry.bytes;
    }
    return true;
  };

  return {
    async get(sha) {
      if (off) return null;
      try {
        const cache = await open();
        const hit = await cache.match(bodyKey(sha));
        if (!hit) return null;
        const buffer = await hit.arrayBuffer();
        if (!session.has(sha)) note(cache, sha, buffer.byteLength).catch(() => {});
        return buffer;
      } catch (error) { disable(error); return null; }
    },
    async remove(sha) {
      if (off) return;
      try { await drop(await open(), sha); } catch (error) { disable(error); }
    },
    // 排隊寫入，不讓呼叫端等。blob 要先建好：呼叫端可能把 ArrayBuffer 轉移給 Worker。
    put(sha, blob) {
      queue = queue.then(async () => {
        if (off) return;
        let cache;
        try {
          cache = await open();
          if (index.has(sha) && await cache.match(bodyKey(sha))) return;
          const { quota = Infinity, usage = 0 } = await storage?.estimate?.() ?? {};
          const need = Math.max(total() + blob.size - maxCacheBytes, usage + blob.size + reserveBytes - quota);
          if (need > 0 && !await free(cache, need)) return;
          await note(cache, sha, blob.size);
          await cache.put(bodyKey(sha), new Response(blob));
        } catch (error) {
          if (cache) await drop(cache, sha).catch(() => {});
          disable(error);
        }
      });
      return queue;
    },
    idle: () => queue,
  };
}

// 刪除本模組的全部快取，不影響存檔。給設定頁的「清除下載資料」用。
export async function clearAssetCache(caches = globalThis.caches) {
  return caches ? caches.delete(CACHE_NAME) : false;
}

/**
 * base      相對路徑的起點，通常傳 import.meta.url
 * manifest  asset-manifest.json 的網址（相對 base）或已讀好的物件；省略時全部讀本地檔
 * signal    中止時等同 dispose()，可直接傳主程式給場景的 AbortSignal
 * onProgress({ path, loaded, total })  total 可能沒有值
 * onWait({ path, seconds })  被限流、要等待時呼叫，可用來更新載入畫面
 * 因限流而放棄時，錯誤的 retryAfterSeconds 是還要等幾秒
 */
export function createAssets({
  base = globalThis.document?.baseURI, manifest = null, mirrors = ASSET_BASE_URL, signal, onProgress, onWait,
  localFirst = isLocalPage(), log = console,
  fetch = globalThis.fetch?.bind(globalThis), caches, crypto = globalThis.crypto,
  storage = globalThis.navigator?.storage, ...options
} = {}) {
  const cfg = { ...DEFAULTS, ...options };
  const remotes = checkMirrors(mirrors);
  const down = new Set();     // 這次連不上的鏡像，之後排到最後
  const limited = new Map();  // 被限流的鏡像 -> 何時可以再試
  const urls = new Set();
  const pending = new Map();  // 同一個檔案同時只下載一次
  const waiting = [];
  const life = new AbortController();
  const subtle = crypto?.subtle; // 非安全環境（file://、區網 http）沒有
  let active = 0;

  // 沒有 SHA-256 就無法確認內容，不寫快取。部分瀏覽器連讀取 caches 都會丟例外。
  if (caches === undefined) { try { caches = globalThis.caches; } catch { caches = null; } }
  const store = createStore({ ...cfg, caches: subtle ? caches : null, storage, log });

  let listing = null;
  const readManifest = () => listing ??= (async () => {
    if (!manifest) return { files: {} };
    let data = manifest;
    if (typeof manifest === 'string') {
      const response = await fetch(new URL(manifest, base).href, { signal: life.signal });
      if (!response.ok) throw new Error(`讀不到資產清單 ${manifest}（HTTP ${response.status}）`);
      data = await response.json();
    }
    const problems = manifestProblems(data);
    if (problems.length) throw new Error(`資產清單格式錯誤：${problems.join('；')}`);
    return data;
  })().catch(error => { listing = null; throw error; });

  const slot = async () => {
    if (active >= cfg.parallel) await new Promise(resolve => waiting.push(resolve));
    else active++;
  };
  const leave = () => { const next = waiting.shift(); if (next) next(); else active--; };

  // 下載一個網址。太久沒收到資料就放棄，讓呼叫端換下一個來源。
  async function download(url, path, entry, init) {
    const stop = new AbortController();
    const cancel = () => stop.abort(abortError());
    life.signal.addEventListener('abort', cancel, { once: true });
    let timer;
    const alive = () => {
      clearTimeout(timer);
      timer = setTimeout(() => stop.abort(new Error(`${cfg.stallMs} 毫秒沒有收到資料`)), cfg.stallMs);
    };
    try {
      alive();
      const response = await fetch(url, { ...init, signal: stop.signal });
      if (response.status === 429) throw Object.assign(new Error('HTTP 429 請求過多'), { limitSeconds: rateLimitSeconds(response.headers) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      // 有些開發伺服器找不到檔案時仍回傳首頁。
      if (/^text\/html/i.test(response.headers.get('content-type') ?? '') && !/\.html?$/i.test(path)) throw new Error('收到的是網頁，不是檔案');
      // 有壓縮傳輸時 content-length 是壓縮後的大小，不能當總量。
      const total = entry?.bytes ?? (response.headers.has('content-encoding') ? undefined
        : Number(response.headers.get('content-length')) || undefined);
      if (!response.body) return await response.arrayBuffer();
      const reader = response.body.getReader();
      const chunks = [];
      let loaded = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        alive();
        chunks.push(value);
        loaded += value.byteLength;
        if (entry && loaded > entry.bytes) stop.abort(new Error(`大小超過清單的 ${entry.bytes} 位元組`));
        if (stop.signal.aborted) throw stop.signal.reason;
        onProgress?.({ path, loaded, total });
      }
      const out = new Uint8Array(loaded);
      let at = 0;
      for (const chunk of chunks) { out.set(chunk, at); at += chunk.byteLength; }
      return out.buffer;
    } catch (error) {
      throw stop.signal.aborted ? stop.signal.reason : error;
    } finally {
      clearTimeout(timer);
      life.signal.removeEventListener('abort', cancel);
    }
  }

  async function verify(buffer, entry) {
    if (buffer.byteLength !== entry.bytes) throw new Error(`大小不符：${buffer.byteLength}，清單是 ${entry.bytes}`);
    if (subtle && hex(await subtle.digest('SHA-256', buffer)) !== entry.sha256) throw new Error('SHA-256 不符');
  }

  const withSlot = async run => { await slot(); try { return await run(); } finally { leave(); } };
  const sleep = ms => new Promise((resolve, reject) => {
    const stop = () => { clearTimeout(timer); reject(abortError()); };
    const timer = setTimeout(() => { life.signal.removeEventListener('abort', stop); resolve(); }, ms);
    if (life.signal.aborted) stop();
    else life.signal.addEventListener('abort', stop, { once: true });
  });

  const localUrl = path => new URL(encodePath(path), base).href;
  const remoteSources = (path, list, entry) => remotes
    .map(template => ({ template, url: mirrorUrl(template, { ...entry, path, prefix: list.prefix, revision: list.revision }) }))
    .sort((a, b) => down.has(a.template) - down.has(b.template));

  // 開發時磁碟上的檔案一定優先，連快取都不先看，否則改過的模型會被舊版蓋掉。
  async function localCopy(path, entry, failures) {
    let buffer;
    try { buffer = await download(localUrl(path), path, null, { cache: 'no-cache' }); }
    catch (error) {
      if (life.signal.aborted) throw abortError();
      failures.add(`${localUrl(path)}：${error.message}`);
      return null;
    }
    try { await verify(buffer, entry); } catch (error) {
      log.warn?.(`[assets] 使用本機的 ${path}，但它與清單不符（${error.message}）。要發布時請先上傳到資產倉，再重跑 node scripts/asset_manifest.mjs --add`);
    }
    return buffer;
  }

  // 依序試一輪，都失敗時回傳 null。
  async function tryOnce(path, entry, sources, failures) {
    for (const { url, template } of sources) {
      if (life.signal.aborted) throw abortError();
      if (template && limited.get(template) > Date.now()) continue;
      try {
        const buffer = await download(url, path, entry);
        if (entry) {
          await verify(buffer, entry);
          if (template) store.put(entry.sha256, new Blob([buffer]));
        }
        return buffer;
      } catch (error) {
        if (life.signal.aborted) throw abortError();
        failures.add(`${url}：${error.message}`);
        if (template && error.limitSeconds) limited.set(template, Date.now() + error.limitSeconds * 1000);
        else if (template) down.add(template);
      }
    }
    return null;
  }

  async function load(path) {
    if (!safePath(path)) throw new TypeError(`資產路徑無效：${path}`);
    const list = await readManifest();
    const entry = Object.hasOwn(list.files, path) ? list.files[path] : null;
    const failures = new Set();
    if (entry && localFirst) {
      const buffer = await withSlot(() => localCopy(path, entry, failures));
      if (buffer) return buffer;
    }
    if (entry) {
      const cached = await store.get(entry.sha256);
      if (cached) {
        try { await verify(cached, entry); onProgress?.({ path, loaded: entry.bytes, total: entry.bytes }); return cached; }
        catch (error) { log.warn?.(`[assets] 快取內容損壞，重新下載 ${path}`, error); await store.remove(entry.sha256); }
      }
    }
    for (let attempt = 1, waited = 0; ;) {
      const sources = entry ? remoteSources(path, list, entry) : [];
      if (!entry || !localFirst) sources.push({ url: localUrl(path) });
      const buffer = await withSlot(() => tryOnce(path, entry, sources, failures));
      if (buffer) return buffer;
      // 被限流時等到對方指定的時間，不算在重試次數內。等待時不佔下載名額，其他檔案照常載入。
      const wait = Math.min(...sources.map(({ template }) => limited.get(template) ?? Infinity)) - Date.now();
      if (wait > 0 && waited + wait <= cfg.maxWaitMs) {
        waited += wait;
        onWait?.({ path, seconds: Math.ceil(wait / 1000) });
        await sleep(wait);
      } else if (attempt++ < cfg.attempts) await sleep(cfg.retryMs);
      else throw Object.assign(new Error(`資產載入失敗 ${path}\n${[...failures].join('\n')}`), wait > 0 && wait < Infinity ? { retryAfterSeconds: Math.ceil(wait / 1000) } : {});
    }
  }

  const bytes = async path => {
    if (life.signal.aborted) throw abortError();
    let job = pending.get(path);
    const first = !job;
    if (first) {
      job = load(path).finally(() => pending.delete(path));
      pending.set(path, job);
    }
    const buffer = await job;
    if (life.signal.aborted) throw abortError();
    // 同時要同一個檔案的人各拿一份，其中一方轉移給 Worker 也不影響別人。
    return first ? buffer : buffer.slice(0);
  };

  const assets = {
    bytes,
    async blobUrl(path) {
      const buffer = await bytes(path);
      const type = TYPES[path.split('.').pop().toLowerCase()] ?? 'application/octet-stream';
      const url = URL.createObjectURL(new Blob([buffer], { type }));
      urls.add(url);
      return url;
    },
    // 貼圖或音檔解碼完就能先釋放，不必等離場。
    release(url) { if (urls.delete(url)) URL.revokeObjectURL(url); },
    // 等背景的快取寫入完成，測試與「下載完成」提示用。
    idle: () => store.idle(),
    get disposed() { return life.signal.aborted; },
    dispose() {
      if (life.signal.aborted) return;
      life.abort(abortError());
      signal?.removeEventListener('abort', assets.dispose);
      for (const url of urls) URL.revokeObjectURL(url);
      urls.clear();
    },
  };
  if (signal?.aborted) assets.dispose();
  else signal?.addEventListener('abort', assets.dispose, { once: true });
  return assets;
}
