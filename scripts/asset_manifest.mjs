#!/usr/bin/env node
// 外置資產清單（docs/ 底下的 asset-manifest.json）的產生與檢查。規則與瀏覽器共用 docs/shared/assets/assets.js。
//
//   node scripts/asset_manifest.mjs --check
//   node scripts/asset_manifest.mjs --changes origin/main
//   node scripts/asset_manifest.mjs --fetch docs/demos/floor-015 [更多資料夾]
//   node scripts/asset_manifest.mjs --resolve docs/demos/floor-015
//   node scripts/asset_manifest.mjs --add docs/demos/floor-015 --revision <40 位 commit SHA> \
//     --license CC-BY-4.0 --author "名字" [--note "中文說明，供素材索引搜尋"] models/a.glb textures/b.webp
//
// --add 讀磁碟上的檔案算大小與 SHA-256，寫進該資料夾的清單；不上傳，也不刪除原檔。只更新列出的檔案，其他檔案的版本不變。
// 同一個路徑已登記，而作者或授權不同時會停下，避免蓋掉別人的素材或改掉授權。確定要改才加 --replace。
// --check 也會連到第一個鏡像，確認每個 revision 都在資產倉的 main 上、檔案真的在那個 commit，而且 SHA-256 一致。連不上時只提醒。
// --changes <commit> 列出清單從那個 commit 到現在，有哪些檔案換了內容、作者、授權或被移除，供審查者核對。只列出，不阻擋。
// --fetch 把清單裡缺少的檔案抓回本機，供離線遊玩，也把停在舊版的檔案換成清單的版本。自己改過的檔案不覆蓋。
// --resolve 在 git merge 或 rebase 遇到清單衝突時，把兩邊的登記合在一起。兩邊改了同一個檔案才停下，由人決定。
// 資產倉的路徑 = 主倉的路徑去掉 docs/demos/ 或 docs/，例如 docs/shared/models/ 對應 shared/models/。

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { ASSET_BASE_URL, manifestProblems, mirrorUrl, rateLimitSeconds } from '../docs/shared/assets/assets.js';

export const NAME = 'asset-manifest.json';
export const describe = data => ({ bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') });
const digest = path => describe(readFileSync(path));
export const matches = (a, b) => a.bytes === b.bytes && a.sha256 === b.sha256;
const eachFile = async (manifest, parallel, run) => {
  const queue = Object.entries(manifest.files);
  await Promise.all(Array.from({ length: parallel }, async () => { while (queue.length) await run(...queue.shift()); }));
};

// 命名規則見 docs/shared/assets/NAMING.md。這裡只擋會讓部分系統打不開或互相覆蓋的檔名。
export function nameProblems(manifest) {
  const problems = [], seen = new Map();
  for (const name of Object.keys(manifest.files)) {
    const path = (manifest.prefix ?? '') + name, folded = path.toLowerCase();
    if (/[^A-Za-z0-9._/-]/.test(path)) problems.push(`${name}：路徑只能用英文、數字、連字號、底線與句點`);
    if (path.length > 160) problems.push(`${name}：路徑超過 160 字元`);
    if (seen.has(folded)) problems.push(`${name}：與 ${seen.get(folded)} 只差大小寫，在部分系統會互相覆蓋`);
    seen.set(folded, name);
  }
  return problems;
}
export const nameHints = paths => paths.flatMap(path => [
  /[A-Z]/.test(path) && `${path}：新檔名建議全部小寫`,
  /(^|[/_-])(v\d+|final|new|copy|tmp|temp)(?=[._-]|$)/i.test(path) && `${path}：檔名不必寫版本，更新時沿用同一個檔名`,
].filter(Boolean));

export function prefixOf(folder) {
  const [, demo, common] = /\/docs\/(?:demos\/(.+)|((?:shared|creature-library)(?:\/.+)?))$/.exec(resolve(folder).replaceAll('\\', '/')) ?? [], path = demo ?? common;
  if (!path) throw new Error(`${folder} 必須在 docs/demos/、docs/shared/ 或 docs/creature-library/ 底下`);
  return `${path}/`;
}

const prefixProblem = (manifest, folder) => (manifest.prefix === prefixOf(folder) ? [] : [`prefix 必須是 ${prefixOf(folder)}，資產倉的路徑才會對應主倉`]);

// 主倉還留著的檔案要跟清單一致；已移走的檔案至少要有一個鏡像可用。
export function checkFolder(folder, mirrors = ASSET_BASE_URL) {
  let manifest;
  try { manifest = JSON.parse(readFileSync(join(folder, NAME), 'utf8')); }
  catch (error) { return [`不是有效的 JSON：${error.message}`]; }
  const problems = manifestProblems(manifest);
  if (!problems.length) problems.push(...prefixProblem(manifest, folder));
  if (problems.length) return problems;
  problems.push(...nameProblems(manifest));
  for (const [path, entry] of Object.entries(manifest.files)) {
    const file = join(folder, path);
    if (existsSync(file)) {
      if (!matches(digest(file), entry)) problems.push(`${path}：與主倉裡的檔案不一致，請重新執行 --add`);
    } else if (!mirrors.length) problems.push(`${path}：主倉沒有這個檔案，而 ASSET_BASE_URL 還沒有設定鏡像`);
  }
  return problems;
}

// 未合併的 PR 也讀得到檔案，但它的紀錄之後可能被刪除，所以 revision 必須在 main 的歷史裡。
// 回傳不在 main 上的 revision。只看得懂 Hugging Face 的網址；其他鏡像一律當作沒問題。
export async function notOnMain(revisions, mirror, fetch = globalThis.fetch) {
  const [, kind, repo] = /^https:\/\/huggingface\.co\/(datasets\/)?([^/]+\/[^/]+)\/resolve\//.exec(mirror) ?? [];
  const missing = new Set(repo ? revisions : []);
  const limit = 1000;
  for (let page = 0; missing.size; page++) {
    const response = await fetch(`https://huggingface.co/api/${kind ? 'datasets' : 'models'}/${repo}/commits/main?p=${page}&limit=${limit}`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const commits = await response.json();
    for (const { id } of commits) missing.delete(id);
    if (commits.length < limit) break;
  }
  return [...missing];
}

// 線上會先讀鏡像，所以主倉還有原檔也要核對。回傳 { problems, warnings }。
export async function checkMirror(manifest, mirrors = ASSET_BASE_URL, fetch = globalThis.fetch) {
  const problems = [], warnings = [];
  if (!mirrors.length) return { problems, warnings };
  try {
    const missing = await notOnMain(Object.values(manifest.files).map(({ revision }) => revision), mirrors[0], fetch);
    for (const revision of missing) problems.push(`revision ${revision.slice(0, 7)} 不在資產倉的 main 上，請先合併資產倉的 PR，再用 main 的 commit 重跑 --add`);
  } catch (error) { warnings.push(`無法確認 revision 是否在資產倉的 main 上（${error.message}）`); }
  await eachFile(manifest, 8, async (path, entry) => {
    const url = mirrorUrl(mirrors[0], { ...entry, path, prefix: manifest.prefix });
    try {
      // Hugging Face 的大檔在轉址回應就附上 SHA-256，不必下載；其他檔案才下載核對。
      let response = await fetch(url, { method: 'HEAD', redirect: 'manual' });
      let sha256 = response.headers.get('x-linked-etag')?.replaceAll('"', '');
      if (!/^[0-9a-f]{64}$/.test(sha256 ?? '')) {
        response = await fetch(url);
        sha256 = response.ok ? createHash('sha256').update(Buffer.from(await response.arrayBuffer())).digest('hex') : null;
      }
      if (response.status === 429 || response.status >= 500) warnings.push(`${path}：鏡像暫時無法核對（HTTP ${response.status}）`);
      else if (!sha256) problems.push(`${path}：鏡像在 ${entry.revision.slice(0, 7)} 沒有這個檔案（HTTP ${response.status}）`);
      else if (sha256 !== entry.sha256) problems.push(`${path}：鏡像的內容與清單不一致`);
    } catch (error) { warnings.push(`${path}：連不上鏡像（${error.message}）`); }
  });
  return { problems, warnings };
}

// 清單曾經登記過的全部版本，回傳 (路徑, SHA-256) => 是否登記過。本機檔案如果是同一個路徑以前的內容，就是還沒更新的舊版，不是新的修改。
// 路徑要一起比：把 b.webp 複製成 a.webp 是新的修改，不是 a.webp 的舊版。
export function pastVersions(folder) {
  const seen = new Set(), key = (path, sha256) => `${sha256} ${path}`;
  const git = (args, input) => execFileSync('git', ['-C', folder, ...args], { input, maxBuffer: 1 << 28, stdio: ['pipe', 'pipe', 'ignore'] });
  try {
    const log = git(['log', '-m', '--raw', '--no-abbrev', '--format=', '--', NAME]).toString();
    const blobs = new Set([...log.matchAll(/^:\d+ \d+ ([0-9a-f]+) ([0-9a-f]+) /gm)].flatMap(([, before, after]) => [before, after]).filter(id => /[^0]/.test(id)));
    const data = blobs.size ? git(['cat-file', '--batch'], [...blobs].join('\n')) : Buffer.alloc(0);
    for (let at = 0; at < data.length;) { // 每份是「雜湊 類型 大小」一行，接著內容與換行
      const start = data.indexOf(10, at) + 1, size = Number(data.toString('utf8', at, start).trim().split(' ')[2]);
      let files;
      try { ({ files } = JSON.parse(data.toString('utf8', start, start + size))); } catch { /* 曾經提交過壞掉的清單 */ }
      for (const [path, entry] of Object.entries(files ?? {})) seen.add(key(path, entry?.sha256));
      at = start + size + 1;
    }
  } catch { /* 不在 Git 裡，或還沒有任何 commit */ }
  return (path, sha256) => seen.has(key(path, sha256));
}

// 把本機缺少的檔案抓回來。先寫暫存檔再改名，中斷後重跑不會留下半個檔案。
export async function fetchFiles(folder, mirrors = ASSET_BASE_URL, fetch = globalThis.fetch, wait = seconds => new Promise(resolve => setTimeout(resolve, seconds * 1000))) {
  const manifest = JSON.parse(readFileSync(join(folder, NAME), 'utf8'));
  const problems = manifestProblems(manifest);
  if (problems.length) throw new Error(problems.join('\n'));
  const result = { fetched: [], updated: [], same: [], edited: [], failed: [] };
  let past;
  await eachFile(manifest, 6, async (path, entry) => {
    const file = join(folder, path);
    const exists = existsSync(file);
    if (exists) {
      const now = digest(file);
      if (matches(now, entry)) { result.same.push(path); return; }
      past ??= pastVersions(folder);
      if (!past(path, now.sha256)) { result.edited.push(path); return; }
    }
    const reasons = [];
    for (const template of mirrors) {
      const url = mirrorUrl(template, { ...entry, path, prefix: manifest.prefix });
      try {
        let response = await fetch(url);
        if (response.status === 429) { await wait(rateLimitSeconds(response.headers)); response = await fetch(url); }
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = Buffer.from(await response.arrayBuffer());
        if (!matches(describe(data), entry)) throw new Error('內容與清單不一致');
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(`${file}.part`, data);
        renameSync(`${file}.part`, file);
        result[exists ? 'updated' : 'fetched'].push(path);
        return;
      } catch (error) { reasons.push(`${url}：${error.message}`); }
    }
    result.failed.push(`${path}：${reasons.join('；') || '沒有設定鏡像'}`);
  });
  return result;
}

// 算出加入檔案後的清單並檢查，不寫入。已登記的檔案可以不給作者與授權，沿用原本的。
export function mergeFiles(folder, paths, { revision, license, author, note, replace = false, digests = new Map(paths.map(path => [path, digest(join(folder, path))])) }) {
  const target = join(folder, NAME);
  const manifest = existsSync(target) ? JSON.parse(readFileSync(target, 'utf8'))
    : { schema_version: 1, prefix: prefixOf(folder), files: {} };
  const taken = replace ? [] : paths.flatMap(path => {
    const old = Object.hasOwn(manifest.files, path) ? manifest.files[path] : null;
    const changes = !old ? [] : [['作者', old.author, author], ['授權', old.license, license]].filter(([, from, to]) => to && from !== to);
    return changes.length ? `${path}：已登記，${changes.map(([name, from, to]) => `${name} ${from} → ${to}`).join('，')}` : [];
  });
  if (taken.length) {
    throw new Error(`${taken.join('\n')}\n如果是另一個素材，請換一個能區分的名字；如果確定要更改同一個素材的作者或授權，請加 --replace`);
  }
  for (const path of paths) manifest.files[path] = { ...manifest.files[path], revision, ...digests.get(path), ...(license && { license }), ...(author && { author }), ...(note && { note }) };
  manifest.files = Object.fromEntries(Object.entries(manifest.files).sort(([a], [b]) => (a < b ? -1 : 1)));
  const problems = manifestProblems(manifest);
  if (!problems.length) problems.push(...prefixProblem(manifest, folder), ...nameProblems(manifest));
  if (problems.length) throw new Error(problems.join('\n'));
  return manifest;
}

export function addFiles(folder, paths, options) {
  const manifest = mergeFiles(folder, paths, options);
  writeFileSync(join(folder, NAME), `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}

// 三方合併。每個檔案各自比較：只有一邊改就用那一邊，兩邊改成不同內容才算衝突。
export function mergeManifests(base, ours, theirs) {
  const files = {}, conflicts = [], text = value => JSON.stringify(value ?? null);
  for (const path of [...new Set([ours, theirs].flatMap(({ files }) => Object.keys(files)))].sort()) {
    const [old, a, b] = [base, ours, theirs].map(manifest => (Object.hasOwn(manifest?.files ?? {}, path) ? manifest.files[path] : undefined));
    if (text(a) !== text(b) && text(a) !== text(old) && text(b) !== text(old)) conflicts.push(path);
    const chosen = text(a) === text(old) ? b : a;
    if (chosen) files[path] = chosen;
  }
  return { manifest: { ...ours, files }, conflicts };
}

export function resolveConflict(folder) {
  const stage = number => {
    try { return JSON.parse(execFileSync('git', ['-C', folder, 'show', `:${number}:./${NAME}`], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] })); } catch { return null; }
  };
  const [base, ours, theirs] = [1, 2, 3].map(stage);
  if (!ours || !theirs) throw new Error(`${folder} 的 ${NAME} 沒有合併衝突`);
  const { manifest, conflicts } = mergeManifests(base, ours, theirs);
  if (conflicts.length) throw new Error(`兩邊都改了同一個檔案，請先和對方確認要用哪一版：\n  ${conflicts.join('\n  ')}\n決定後手動編輯 ${NAME}，留下要用的那一筆。沒有寫入任何內容。`);
  const problems = manifestProblems(manifest);
  if (!problems.length) problems.push(...prefixProblem(manifest, folder), ...nameProblems(manifest));
  if (problems.length) throw new Error(problems.join('\n'));
  writeFileSync(join(folder, NAME), `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}

export const findManifests = root => readdirSync(root, { recursive: true })
  .filter(path => basename(path) === NAME).map(path => dirname(join(root, path))).sort();

const readManifest = folder => { try { return JSON.parse(readFileSync(join(folder, NAME), 'utf8')); } catch { return null; } };
const entriesOf = manifests => manifests.flatMap(manifest => Object.entries(manifest?.files ?? {}).map(([name, entry]) => [(manifest.prefix ?? '') + name, entry]));

// 父子資料夾可以各有清單，但同一個路徑只能登記一次，否則作者與內容會各說各話。
export function duplicatePaths(folders) {
  const seen = new Map(), found = [];
  for (const folder of folders) {
    const manifest = readManifest(folder);
    for (const name of Object.keys(manifest?.files ?? {})) {
      const path = (manifest.prefix ?? '') + name, key = path.toLowerCase(), first = seen.get(key);
      if (first && first !== folder) found.push({ folder, problem: `${name}：${path} 已登記在 ${basename(first)}/${NAME}，同一個路徑只能留一份` });
      else seen.set(key, folder);
    }
  }
  return found;
}

// 某個 commit 裡的全部清單。
export function manifestsAt(commit, root) {
  const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
  return git('ls-tree', '-r', '-z', '--name-only', commit, '--', 'docs').split('\0').filter(path => basename(path) === NAME)
    .map(path => { try { return JSON.parse(git('show', `${commit}:${path}`)); } catch { return null; } });
}

// 新增的檔案只算數量；要看的是原本就有、卻換了內容、作者、授權或不見的。
export function changedEntries(before, after) {
  const old = new Map(entriesOf(before)), now = new Map(entriesOf(after)), rows = [];
  for (const [path, entry] of [...old].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const next = now.get(path);
    if (!next) rows.push({ path, field: 'removed', from: entry.author, to: '' });
    else for (const field of ['sha256', 'author', 'license']) if (entry[field] !== next[field]) rows.push({ path, field, from: entry[field], to: next[field] });
  }
  return { rows, added: [...now.keys()].filter(path => !old.has(path)).length };
}

export function changesTable({ rows, added }, limit = 200) {
  // 內容來自投稿者，轉成純文字，避免弄壞表格或插入連結。
  const plain = value => String(value).replace(/\s+/g, ' ').replace(/[^\p{L}\p{N} ./-]/gu, c => `&#${c.codePointAt(0)};`);
  const names = { sha256: '內容', author: '作者', license: '授權', removed: '從清單移除' };
  const lines = ['### 外置素材清單的變動', '', `新增 ${added} 個檔案。${rows.length ? '以下既有的檔案有變動，請審查者確認是原作者同意的更新：' : '沒有既有的檔案換內容、作者或授權。'}`];
  if (rows.length) {
    lines.push('', '|路徑|項目|變動|', '|---|---|---|');
    for (const { path, field, from, to } of rows.slice(0, limit)) {
      const change = field === 'removed' ? `原作者 ${plain(from)}` : [from, to].map(value => plain(field === 'sha256' ? String(value).slice(0, 7) : value)).join(' → ');
      lines.push(`|${plain(path)}|${names[field]}|${change}|`);
    }
    if (rows.length > limit) lines.push('', `另有 ${rows.length - limit} 項未列出。`);
  }
  return `${lines.join('\n')}\n`;
}

async function main() {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const { values, positionals } = parseArgs({ allowPositionals: true, options: {
    check: { type: 'boolean' }, changes: { type: 'string' }, fetch: { type: 'string' }, resolve: { type: 'string' }, add: { type: 'string' }, revision: { type: 'string' }, license: { type: 'string' }, author: { type: 'string' }, note: { type: 'string' }, replace: { type: 'boolean' },
  } });
  if (values.add) {
    if (!positionals.length) throw new Error('請列出要加入的檔案（相對該資料夾）');
    const paths = positionals.map(path => path.replaceAll('\\', '/')), manifest = addFiles(values.add, paths, values);
    console.log(`已寫入 ${join(values.add, NAME)}，共 ${Object.keys(manifest.files).length} 個檔案`);
    const hints = nameHints(paths);
    if (hints.length) console.log(`提醒（搬移既有檔案時請忽略，保留原檔名）：\n  ${hints.join('\n  ')}`);
    return;
  }
  if (values.resolve) {
    const { files } = resolveConflict(values.resolve);
    console.log(`已合併兩邊的登記，共 ${Object.keys(files).length} 個檔案。接著執行 git add ${join(values.resolve, NAME).replaceAll('\\', '/')}`);
    return;
  }
  if (values.fetch) {
    for (const folder of [values.fetch, ...positionals]) {
      const { fetched, updated, same, edited, failed } = await fetchFiles(folder);
      console.log(`${folder}：抓回 ${fetched.length} 個，已有 ${same.length} 個${updated.length ? `，從舊版更新 ${updated.length} 個` : ''}`);
      if (edited.length) console.log(`  與清單不符、保留本機版本：${edited.join('、')}`);
      for (const problem of failed) console.error(`  失敗 ${problem}`);
      if (fetched.length) console.log('  這些檔案只供本機使用，請不要提交回主倉。');
      if (failed.length) process.exitCode = 1;
    }
    return;
  }
  if (values.changes) {
    console.log(changesTable(changedEntries(manifestsAt(values.changes, root), findManifests(join(root, 'docs')).map(readManifest))));
    return;
  }
  if (!values.check) throw new Error('請指定 --check、--changes <commit>、--fetch <資料夾>、--resolve <資料夾> 或 --add <資料夾>');
  const folders = findManifests(join(root, 'docs')), repeated = duplicatePaths(folders);
  let failed = 0;
  for (const folder of folders) {
    const file = relative(root, join(folder, NAME)).replaceAll('\\', '/');
    const problems = checkFolder(folder);
    problems.push(...repeated.filter(item => item.folder === folder).map(item => item.problem));
    if (!problems.length) {
      const remote = await checkMirror(JSON.parse(readFileSync(join(folder, NAME), 'utf8')));
      problems.push(...remote.problems);
      for (const warning of remote.warnings) console.log(`::warning file=${file}::${warning}`);
    }
    for (const problem of problems) { failed++; console.log(`::error file=${file}::${problem}`); }
  }
  console.log(`檢查 ${folders.length} 份資產清單，${failed} 個問題`);
  if (failed) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
