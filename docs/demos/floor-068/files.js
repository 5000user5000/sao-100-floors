// Fetches files from this floor and from others, inside the repository or out of it, and asks again when the line is bad · MIT · AI-assisted · @5000user5000
import { createAssets, manifestProblems } from '../../shared/assets/assets.js';

// kind: network, missing, format, decode, geometry, lod or picture. `again` marks what may pass by itself.
export class Trouble extends Error {
  constructor(kind, message, again = false) { super(message); this.kind = kind; this.again = again; }
}
const wait = seconds => new Promise(r => setTimeout(r, seconds * 1000));
export async function tries(work) {
  for (let i = 0; ; i++) try { return await work(); } catch (error) { if (!error.again || i === 2) { error.again = false; throw error; } await wait(0.4 * 3 ** i); }
}

// Floors that keep files outside the repository, each with its own asset-manifest.json (S44). The shared loader knows where a listed file went;
// one that is not listed is read where it lives. Trying again is left to `tries`, so the loader goes round its sources once.
export const lenders = ['floor-015/', 'floor-090/'];
const demos = new URL('../', import.meta.url).href, stores = new Map(); let queued = () => {};
export const whenQueued = tell => { queued = tell; }; // Told how many seconds, when the store asks us to wait.
// Without a readable list the floor's own folder is all there is to go by, and it may still have everything.
async function open(floor) {
  let manifest = null;
  try {
    const list = JSON.parse(new TextDecoder().decode(await fetched(demos + floor + 'asset-manifest.json'))), wrong = manifestProblems(list);
    if (wrong.length) throw Error(wrong.join('; ')); manifest = list;
  } catch (error) { console.warn(`Floor 068: no list of files for ${floor}`, error.message); }
  return createAssets({ base: demos + floor, manifest, parallel: 12, stallMs: 30000, attempts: 1, onWait: ({ seconds }) => queued(seconds) });
}
async function lent(floor, path) {
  if (!stores.has(floor)) stores.set(floor, open(floor));
  try { return new Uint8Array(await (await stores.get(floor)).bytes(path)); }
  catch (error) {
    // One line for every source that was asked.
    const [, ...said] = error.message.split('\n'), gone = said.length > 0 && said.every(line => /HTTP (404|410)$/.test(line));
    throw new Trouble(gone ? 'missing' : 'network', error.message, !gone && !error.retryAfterSeconds && error.name !== 'AbortError');
  }
}
export function closeLoans() { for (const store of stores.values()) store.then(s => s.dispose()); stores.clear(); }

// A download may take as long as it likes, provided something keeps arriving.
const fetched = (url, quiet = 20) => tries(async () => {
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

export function download(url) {
  const floor = lenders.find(f => url.startsWith(demos + f));
  return floor ? tries(() => lent(floor, url.slice(demos.length + floor.length))) : fetched(url);
}
