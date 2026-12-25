#!/usr/bin/env node
// 把新增或改過的素材傳到 Hugging Face 資產倉，並登記到 asset-manifest.json（#684）。
//
//   node scripts/asset_upload.mjs docs/demos/floor-015 --dry-run       # 只看會做什麼，不上傳、不改檔案
//   node scripts/asset_upload.mjs docs/demos/floor-015 --author "名字" --license CC-BY-SA-4.0 [--note "中文說明"]
//   node scripts/asset_upload.mjs docs/demos/floor-015 models/a.glb textures/b   # 只處理列出的檔案或資料夾
//
// 不列檔案時，處理兩種：清單裡已登記但內容改過的，以及還沒加入 Git 的新素材。
// 已登記的檔案沿用原本的作者與授權，新檔案要給 --author 與 --license。
// 有資產倉寫入權限就直接上傳並登記。沒有權限，或加上 --pr，就在資產倉開 PR；合併後再執行同一行，會自動登記。
// 上傳前會列出檔案請你確認，因為資產倉的歷史不能清理。加上 --yes 可略過確認。
// 需要 Python 與 huggingface_hub，並先登入一次 Hugging Face。不會刪除任何檔案，也不會提交 Git。

import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { ASSET_BASE_URL } from '../docs/shared/assets/assets.js';
import { KIND_OF } from './asset_index.mjs';
import { NAME, addFiles, describe, matches, mergeFiles, nameHints, prefixOf } from './asset_manifest.mjs';

const [, REPO] = /^https:\/\/huggingface\.co\/datasets\/([^/]+\/[^/]+)\/resolve\//.exec(ASSET_BASE_URL[0]);
const PAGE = `https://huggingface.co/datasets/${REPO}`;

// ---- 讀取資產倉，不需要登入
export function hub(fetch = globalThis.fetch) {
  const api = async (path, body) => {
    const response = await fetch(`https://huggingface.co/api/datasets/${REPO}/${path}`, body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (!response.ok) throw new Error(`讀不到資產倉（HTTP ${response.status}），請稍後再試`);
    return response.json();
  };
  return {
    head: async () => (await api('revision/main')).sha,
    /** 回傳 Map(路徑 -> 檔案資訊)，不存在的路徑不會列出。 */
    files: async (revision, paths) => {
      const found = new Map();
      for (let i = 0; i < paths.length; i += 200)
        for (const item of await api(`paths-info/${encodeURIComponent(revision)}`, { paths: paths.slice(i, i + 200) })) if (item.type === 'file') found.set(item.path, item);
      return found;
    },
    openPulls: async () => {
      const pulls = [];
      for (let page = 0; ; page++) {
        const { discussions, count } = await api(`discussions?type=pull_request&status=open&p=${page}`);
        pulls.push(...discussions.map(({ num }) => num));
        if (!discussions.length || pulls.length >= count) return pulls;
      }
    },
  };
}

// ---- 上傳
function python() {
  const found = ['python3', 'python', 'py'].filter(name => spawnSync(name, ['-c', '']).status === 0);
  const ready = found.find(name => spawnSync(name, ['-c', 'import huggingface_hub']).status === 0);
  if (ready) return ready;
  throw new Error(found.length ? `請先安裝上傳工具：${found[0]} -m pip install -U huggingface_hub` : '請先安裝 Python 3，再執行 pip install -U huggingface_hub');
}

export function commit(job, command = python()) {
  const { stdout, status } = spawnSync(command, [fileURLToPath(new URL('./hf_commit.py', import.meta.url))], {
    input: JSON.stringify({ repo: REPO, ...job }), encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'], env: { ...process.env, PYTHONUTF8: '1' },
  });
  let result;
  try { result = JSON.parse(stdout.trim().split('\n').at(-1)); } catch { throw new Error(`上傳工具沒有正常結束（${status}）`); }
  if (result.error === 'login' || result.status === 401) throw new Error(`請先登入 Hugging Face，只要做一次：hf auth login\n找不到 hf 指令時改用：${command} -m huggingface_hub.cli.hf auth login`);
  if (result.status === 409 || result.status === 412) throw new Error('上傳期間有別人更新了資產倉，沒有寫入任何檔案。請重新執行');
  if (result.error) throw new Error(`上傳失敗：${result.error}`);
  return result;
}

// ---- 比對
const gitFiles = (folder, ...args) => execFileSync('git', ['-C', folder, 'ls-files', '-z', ...args], { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\0').filter(Boolean);
const isAsset = path => Object.hasOwn(KIND_OF, extname(path).slice(1).toLowerCase());
// 大檔的資訊附有 SHA-256；小檔只有 Git 的 blob 雜湊。
const same = (item, data, info) => Boolean(item) && (item.lfs ? item.lfs.oid === info.sha256
  : item.oid === createHash('sha1').update(`blob ${data.length}\0`).update(data).digest('hex'));

async function ask(question) {
  if (!process.stdin.isTTY) throw new Error('請先用 --dry-run 看過清單，再加上 --yes 上傳');
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  try { return /^y(es)?$/i.test((await prompt.question(question)).trim()); } finally { prompt.close(); }
}

/** 要處理的檔案（相對資料夾）。 */
export function candidates(folder, listed, registered) {
  const names = listed.length ? listed.flatMap(path => {
    const name = path.replaceAll('\\', '/').replace(/^\.\//, '').replace(/\/$/, '');
    if (!existsSync(join(folder, name))) throw new Error(`找不到 ${name}（路徑要相對於 ${folder}）`);
    return statSync(join(folder, name)).isDirectory() ? gitFiles(folder, '--cached', '--others', '--exclude-standard', '--', name).filter(isAsset) : name;
  }) : [...Object.keys(registered), ...gitFiles(folder, '--others', '--exclude-standard').filter(isAsset)];
  return [...new Set(names)].filter(name => existsSync(join(folder, name))).sort();
}

/** 回傳 { state, files, url }。state：none 沒有要做的事、plan 試跑、cancelled 沒有確認、waiting 等資產倉合併、done 已登記。 */
export async function upload(folder, options = {}, { host = hub(), send = commit, confirm = ask, log = console.log } = {}) {
  const { paths = [], author, license, note, replace, pr = false, dryRun = false, yes = false, message } = options;
  const prefix = prefixOf(folder), target = join(folder, NAME);
  const registered = existsSync(target) ? JSON.parse(readFileSync(target, 'utf8')).files ?? {} : {};
  const known = name => (Object.hasOwn(registered, name) ? registered[name] : null);
  const local = new Map();
  for (const name of candidates(folder, paths, registered)) {
    const info = describe(readFileSync(join(folder, name)));
    if (!known(name) || !matches(info, known(name))) local.set(name, info);
  }
  const names = [...local.keys()], added = names.filter(name => !known(name));
  if (!names.length) { log('沒有新增或改過的素材。'); return { state: 'none', files: [] }; }

  // 上傳前先做完登記時的全部檢查，避免傳上去才發現檔名、作者或授權有問題。
  const details = { author, license, note, replace };
  const lacking = added.filter(() => !author || !license);
  if (lacking.length) throw new Error(`新檔案要加上 --author 與 --license：\n  ${lacking.slice(0, 20).join('\n  ')}${lacking.length > 20 ? `\n  …共 ${lacking.length} 個` : ''}`);
  // --author、--license 與登記的不同：可能是同名的另一個素材，也可能只是順手更新別人的檔案，要由作者決定。
  const others = replace ? [] : names.filter(name => known(name) && ((author && author !== known(name).author) || (license && license !== known(name).license)));
  if (others.length) throw new Error(`這些檔案已登記在別的作者或授權底下：\n${others.map(name => `  ${name}　${known(name).author}　${known(name).license}`).join('\n')}
- 更新同一個素材：先單獨處理，不加 --author 與 --license，會沿用原本的
  node scripts/asset_upload.mjs ${folder} ${others.join(' ')}
- 是另一個素材：換一個能區分的名字
- 確定要更改作者或授權：加上 --replace`);
  const merged = mergeFiles(folder, names, { ...details, revision: '0'.repeat(40) });

  const full = name => prefix + name, isSame = (item, name) => same(item, readFileSync(join(folder, name)), local.get(name));
  let revision = await host.head();
  const remote = await host.files(revision, names.map(full));
  const missing = names.filter(name => !isSame(remote.get(full(name)), name));

  // 資產倉的同名檔案必須就是清單登記的那一版，否則可能是別人的素材或別人剛更新的內容。
  if (!replace) {
    const clash = [];
    for (const name of missing.filter(name => remote.has(full(name)))) {
      const base = known(name) && (await host.files(known(name).revision, [full(name)])).get(full(name));
      if (base?.oid !== remote.get(full(name)).oid) clash.push(name);
    }
    if (clash.length) throw new Error(`資產倉已有同名、但內容不同的檔案，而且不是清單登記的那一版：\n  ${clash.join('\n  ')}\n請先確認是不是別人的素材或較新的版本。是另一個素材就換名字；確定要取代才加 --replace`);
  }

  const size = list => `${(list.reduce((sum, name) => sum + local.get(name).bytes, 0) / 1024 ** 2).toFixed(1)} MiB`;
  log(`${prefix.slice(0, -1)}：新增 ${added.length} 個，更新 ${names.length - added.length} 個，共 ${size(names)}`);
  for (const name of names) log(`  ${known(name) ? '更新' : '新增'}　${name}　${size([name])}　${merged.files[name].author}　${merged.files[name].license}${missing.includes(name) ? '' : '　（資產倉已有）'}`);
  const hints = nameHints(added);
  if (hints.length) log(`提醒（搬移既有檔案時請忽略，保留原檔名）：\n  ${hints.join('\n  ')}`);

  // 已經在等合併的 PR 裡的檔案，不重複上傳。
  const waiting = new Map();
  if (missing.length) for (const num of await host.openPulls()) {
    const items = await host.files(`refs/pr/${num}`, missing.map(full));
    for (const name of missing) if (!waiting.has(name) && isSame(items.get(full(name)), name)) waiting.set(name, `${PAGE}/discussions/${num}`);
  }
  const rest = missing.filter(name => !waiting.has(name));
  if (dryRun) {
    log(`試跑：會上傳 ${rest.length} 個檔案（${size(rest)}）${waiting.size ? `，另有 ${waiting.size} 個在等 PR 合併` : ''}。沒有上傳，也沒有改動任何檔案。`);
    return { state: 'plan', files: rest };
  }

  if (rest.length) {
    if (!yes && !await confirm(`\n上傳這 ${rest.length} 個檔案（${size(rest)}）？上傳後無法從歷史中刪除。[y/N] `)) {
      log('已取消，沒有上傳。只要部分檔案時，把檔案或資料夾列在指令後面。');
      return { state: 'cancelled', files: [] };
    }
    const fresh = rest.filter(name => !remote.has(full(name))).length;
    const counts = [[fresh, '新增'], [rest.length - fresh, '更新']].filter(([n]) => n).map(([n, verb]) => `${verb} ${n} 個檔案`).join('、');
    const credits = [...new Set(rest.map(name => `- ${merged.files[name].author}，${merged.files[name].license}`))].join('\n');
    const result = send({ files: rest.map(name => [full(name), resolve(folder, name)]), parent: revision, pr,
      message: message ?? `${prefix.slice(0, -1)}: ${counts}`, description: `作者與授權：\n${credits}` });
    if (result.pr) for (const name of rest) waiting.set(name, result.pr);
    else {
      revision = result.revision;
      const now = await host.files(revision, names.map(full)), wrong = names.filter(name => !waiting.has(name) && !isSame(now.get(full(name)), name));
      if (wrong.length) throw new Error(`上傳後核對不一致，沒有登記。檔案可能在上傳期間又改過，請重新執行：\n  ${wrong.join('\n  ')}`);
    }
  }
  if (waiting.size) { // 全部進了 main 才一起登記，避免成對的檔案一新一舊
    const url = [...new Set(waiting.values())];
    log(`\n已在資產倉開 PR，等管理員合併：\n  ${url.join('\n  ')}\n合併後再執行同一行指令，會自動登記，不會重新上傳。`);
    return { state: 'waiting', files: [...waiting.keys()], url };
  }

  addFiles(folder, names, { ...details, revision });
  const tracked = new Set(gitFiles(folder, '--', ...names)), loose = names.filter(name => !tracked.has(name));
  log(`\n已登記 ${names.length} 個檔案。接著提交 ${NAME}，再到主倉開 PR。`);
  if (loose.length) log(`請不要把這 ${loose.length} 個素材加入 Git，主倉只需要清單。留在你的電腦上，本機預覽會直接使用。`);
  if (tracked.size) log(`有 ${tracked.size} 個素材目前還在主倉。要移除，請先讓程式改用載入器，並用 asset_backup.mjs --status 確認已備份。`);
  return { state: 'done', files: names, revision };
}

async function main() {
  const { values, positionals: [folder, ...paths] } = parseArgs({ allowPositionals: true, options: {
    author: { type: 'string' }, license: { type: 'string' }, note: { type: 'string' }, message: { type: 'string' },
    replace: { type: 'boolean' }, pr: { type: 'boolean' }, 'dry-run': { type: 'boolean' }, yes: { type: 'boolean' },
  } });
  if (!folder) throw new Error('請指定資料夾，例如 node scripts/asset_upload.mjs docs/demos/floor-015 --dry-run');
  if (!existsSync(folder)) throw new Error(`找不到 ${folder}`);
  await upload(folder, { ...values, paths, dryRun: values['dry-run'] });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
