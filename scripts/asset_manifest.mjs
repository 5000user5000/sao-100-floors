#!/usr/bin/env node
// 外置資產清單（docs/demos/floor-NNN/asset-manifest.json）的產生與檢查。規則與瀏覽器共用 docs/shared/assets/assets.js。
//
//   node scripts/asset_manifest.mjs --check
//   node scripts/asset_manifest.mjs --add docs/demos/floor-015 --revision <40 位 commit SHA> \
//     --license CC-BY-4.0 --author "名字" models/a.glb textures/b.webp
//
// --add 讀磁碟上的檔案算大小與 SHA-256，寫進該層清單；不上傳，也不刪除原檔。
// --check 也會連到第一個鏡像，確認清單裡的檔案真的在那個 commit，而且 SHA-256 一致。連不上時只提醒。
// 一份清單只有一個 revision，因此資產倉的新 commit 必須仍包含清單裡的舊檔。

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { ASSET_BASE_URL, manifestProblems, mirrorUrl } from '../docs/shared/assets/assets.js';

export const NAME = 'asset-manifest.json';
const digest = path => {
  const data = readFileSync(path);
  return { bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') };
};

// 主倉還留著的檔案要跟清單一致；已移走的檔案至少要有一個鏡像可用。
export function checkFolder(folder, mirrors = ASSET_BASE_URL) {
  let manifest;
  try { manifest = JSON.parse(readFileSync(join(folder, NAME), 'utf8')); }
  catch (error) { return [`不是有效的 JSON：${error.message}`]; }
  const problems = manifestProblems(manifest);
  if (problems.length) return problems;
  for (const [path, entry] of Object.entries(manifest.files)) {
    const file = join(folder, path);
    if (existsSync(file)) {
      const now = digest(file);
      if (now.bytes !== entry.bytes || now.sha256 !== entry.sha256) problems.push(`${path}：與主倉裡的檔案不一致，請重新執行 --add`);
    } else if (!mirrors.length) problems.push(`${path}：主倉沒有這個檔案，而 ASSET_BASE_URL 還沒有設定鏡像`);
  }
  return problems;
}

// 線上會先讀鏡像，所以主倉還有原檔也要核對。回傳 { problems, warnings }。
export async function checkMirror(manifest, mirrors = ASSET_BASE_URL, fetch = globalThis.fetch) {
  const problems = [], warnings = [];
  const queue = mirrors.length ? Object.entries(manifest.files) : [];
  const one = async ([path, entry]) => {
    const url = mirrorUrl(mirrors[0], { ...entry, path, prefix: manifest.prefix, revision: manifest.revision });
    try {
      // Hugging Face 的大檔在轉址回應就附上 SHA-256，不必下載；其他檔案才下載核對。
      let response = await fetch(url, { method: 'HEAD', redirect: 'manual' });
      let sha256 = response.headers.get('x-linked-etag')?.replaceAll('"', '');
      if (!/^[0-9a-f]{64}$/.test(sha256 ?? '')) {
        response = await fetch(url);
        sha256 = response.ok ? createHash('sha256').update(Buffer.from(await response.arrayBuffer())).digest('hex') : null;
      }
      if (response.status === 429 || response.status >= 500) warnings.push(`${path}：鏡像暫時無法核對（HTTP ${response.status}）`);
      else if (!sha256) problems.push(`${path}：鏡像在 ${manifest.revision.slice(0, 7)} 沒有這個檔案（HTTP ${response.status}）`);
      else if (sha256 !== entry.sha256) problems.push(`${path}：鏡像的內容與清單不一致`);
    } catch (error) { warnings.push(`${path}：連不上鏡像（${error.message}）`); }
  };
  await Promise.all(Array.from({ length: 8 }, async () => { while (queue.length) await one(queue.shift()); }));
  return { problems, warnings };
}

export function addFiles(folder, paths, { revision, license, author }) {
  const target = join(folder, NAME);
  const manifest = existsSync(target) ? JSON.parse(readFileSync(target, 'utf8'))
    : { schema_version: 1, revision: '', prefix: `${basename(resolve(folder))}/`, files: {} };
  manifest.revision = revision;
  for (const path of paths) manifest.files[path] = { ...manifest.files[path], ...digest(join(folder, path)), license, author };
  manifest.files = Object.fromEntries(Object.entries(manifest.files).sort(([a], [b]) => (a < b ? -1 : 1)));
  const problems = manifestProblems(manifest);
  if (problems.length) throw new Error(problems.join('\n'));
  writeFileSync(target, `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}

async function main() {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const { values, positionals } = parseArgs({ allowPositionals: true, options: {
    check: { type: 'boolean' }, add: { type: 'string' }, revision: { type: 'string' }, license: { type: 'string' }, author: { type: 'string' },
  } });
  if (values.add) {
    if (!positionals.length) throw new Error('請列出要加入的檔案（相對該層資料夾）');
    const manifest = addFiles(values.add, positionals.map(path => path.replaceAll('\\', '/')), values);
    console.log(`已寫入 ${join(values.add, NAME)}，共 ${Object.keys(manifest.files).length} 個檔案`);
    return;
  }
  if (!values.check) throw new Error('請指定 --check 或 --add <樓層資料夾>');
  const demos = join(root, 'docs/demos');
  const folders = readdirSync(demos, { withFileTypes: true }).filter(item => item.isDirectory() && existsSync(join(demos, item.name, NAME)));
  let failed = 0;
  for (const { name } of folders) {
    const file = relative(root, join(demos, name, NAME)).replaceAll('\\', '/');
    const problems = checkFolder(join(demos, name));
    if (!problems.length) {
      const remote = await checkMirror(JSON.parse(readFileSync(join(demos, name, NAME), 'utf8')));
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
