#!/usr/bin/env node
// 外置資產的備份（#684）：從資產倉下載、核對，每份 asset-manifest.json 打包成一個 zip，放到 GitHub Releases。
//
//   node scripts/asset_backup.mjs --status                         # 哪些清單已經備份
//   node scripts/asset_backup.mjs --pack <輸出資料夾> [docs/demos/floor-015 ...]   # 只在本機打包，不上傳
//   node scripts/asset_backup.mjs --verify floor-015_xxxxxxxxxxxx.zip   # 核對備份檔的每個檔案
//   node scripts/asset_backup.mjs --publish                        # 打包並上傳還沒備份的（由 asset-backup.yml 執行）
//
// 檔名含內容雜湊：檔案、作者或授權有變動就產生新的備份，沒變就略過；舊備份不覆蓋、不刪除。
// 內容一律從資產倉下載，不用主倉的原檔，所以備份成功也代表資產倉的檔案都還在、都正確。
// zip 內的路徑與資產倉相同。還原：floor-NNN/ 解壓縮到 docs/demos/，其他解壓縮到 docs/；或整份傳到新的資產倉。

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync, statSync, writeFileSync, writeSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { crc32 } from 'node:zlib';
import { manifestProblems } from '../docs/shared/assets/assets.js';
import { NAME, fetchFiles, findManifests } from './asset_manifest.mjs';

export const TAG = 'asset-backup-'; // 後面接年月。每月一個 Release，避免超過單一 Release 1000 個檔案的上限
const MAX_BYTES = 2 * 1024 ** 3 - 1; // GitHub Releases 的單檔上限是 2 GiB
const sha256 = data => createHash('sha256').update(data).digest('hex');
const byName = ([a], [b]) => (a < b ? -1 : 1);

// 說明文字與 revision 不影響素材本身，不因此重做備份。
export function backupName(manifest) {
  const rows = Object.entries(manifest.files).sort(byName).map(([path, { sha256: sha, author, license }]) => [path, sha, author, license]);
  const slug = manifest.prefix.replace(/\/$/, '').replaceAll('/', '.');
  return `${slug}_${sha256(JSON.stringify([manifest.prefix, rows])).slice(0, 12)}.zip`;
}

// ---- zip：素材本身已壓縮，只存放不再壓縮。時間固定，所以同樣的內容會得到完全相同的檔案。
const DATE_1980 = 0x21;
const header = (signature, name, crc, size, extra) => {
  const central = extra !== undefined, out = Buffer.alloc((central ? 46 : 30) + name.length), at = central ? 2 : 0;
  out.writeUInt32LE(signature, 0);
  if (central) out.writeUInt16LE(20, 4);
  out.writeUInt16LE(20, 4 + at);
  out.writeUInt16LE(0x800, 6 + at); // 檔名是 UTF-8
  out.writeUInt16LE(DATE_1980, 12 + at);
  out.writeUInt32LE(crc, 14 + at);
  out.writeUInt32LE(size, 18 + at);
  out.writeUInt32LE(size, 22 + at);
  out.writeUInt16LE(name.length, 26 + at);
  if (central) out.writeUInt32LE(extra, 42);
  name.copy(out, central ? 46 : 30);
  return out;
};

/** entries：[zip 內路徑, 讀取內容的函式]。一次只讀一個檔案，不會佔用整包的記憶體。 */
export function writeZip(target, entries) {
  const file = openSync(target, 'w'), central = [];
  let offset = 0;
  const write = data => {
    if (offset + data.length > MAX_BYTES) throw new Error(`${basename(target)} 超過 GitHub Releases 的單檔上限 2 GiB，請把清單拆成幾份`);
    for (let done = 0; done < data.length;) done += writeSync(file, data, done);
    offset += data.length;
  };
  try {
    for (const [path, read] of entries) {
      const name = Buffer.from(path), data = read(), crc = crc32(data);
      central.push(header(0x02014b50, name, crc, data.length, offset));
      write(header(0x04034b50, name, crc, data.length));
      write(data);
    }
    const start = offset, end = Buffer.alloc(22);
    central.forEach(write);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(central.length, 8);
    end.writeUInt16LE(central.length, 10);
    end.writeUInt32LE(offset - start, 12);
    end.writeUInt32LE(start, 16);
    write(end);
  } finally { closeSync(file); }
}

/** 只讀 writeZip 寫的格式；回傳 Map(路徑 -> 內容)。 */
export function readZip(data) {
  const end = data.length - 22, files = new Map();
  if (end < 0 || data.readUInt32LE(end) !== 0x06054b50) throw new Error('不是完整的備份檔（可能沒有下載完）');
  for (let i = data.readUInt16LE(end + 10), at = data.readUInt32LE(end + 16); i > 0; i--) {
    const size = data.readUInt32LE(at + 20), length = data.readUInt16LE(at + 28), start = data.readUInt32LE(at + 42) + 30 + length;
    files.set(data.toString('utf8', at + 46, at + 46 + length), data.subarray(start, start + size));
    at += 46 + length;
  }
  return files;
}

/** 核對備份檔：檔名、清單與每個檔案的 SHA-256。回傳問題清單。 */
export function backupProblems(path) {
  let files;
  try { files = readZip(readFileSync(path)); } catch (error) { return [error.message]; }
  const inside = [...files.keys()].filter(name => basename(name) === NAME);
  if (inside.length !== 1) return [`備份檔裡應該有一份 ${NAME}，找到 ${inside.length} 份`];
  let manifest;
  try { manifest = JSON.parse(files.get(inside[0]).toString()); } catch (error) { return [`清單不是有效的 JSON：${error.message}`]; }
  const problems = manifestProblems(manifest);
  if (problems.length) return problems;
  if (basename(path) !== backupName(manifest)) problems.push(`檔名應該是 ${backupName(manifest)}`);
  const expected = new Set([manifest.prefix + NAME]);
  for (const [name, entry] of Object.entries(manifest.files)) {
    const full = manifest.prefix + name, data = files.get(full);
    expected.add(full);
    if (!data) problems.push(`缺少 ${full}`);
    else if (data.length !== entry.bytes || sha256(data) !== entry.sha256) problems.push(`${full} 的內容與清單不一致`);
  }
  for (const name of files.keys()) if (!expected.has(name)) problems.push(`多出清單沒有的 ${name}`);
  return problems;
}

const readManifest = folder => {
  const manifest = JSON.parse(readFileSync(join(folder, NAME), 'utf8')), problems = manifestProblems(manifest);
  if (!problems.length && !manifest.prefix) problems.push('缺少 prefix');
  if (problems.length) throw new Error(`${folder}：${problems.join('；')}`);
  return manifest;
};

/** 下載到暫存資料夾、打包、再讀回來核對。任何一個檔案有問題就不留下備份檔。 */
export async function pack(folder, output, fetcher = fetchFiles) {
  const manifest = readManifest(folder), target = join(output, backupName(manifest)), work = mkdtempSync(join(tmpdir(), 'asset-backup-'));
  try {
    writeFileSync(join(work, NAME), readFileSync(join(folder, NAME)));
    const { failed } = await fetcher(work);
    if (failed.length) throw new Error(`有 ${failed.length} 個檔案無法從資產倉取得，沒有產生備份：\n${failed.slice(0, 10).join('\n')}`);
    mkdirSync(output, { recursive: true });
    writeZip(target, [NAME, ...Object.keys(manifest.files).sort()].map(path => [manifest.prefix + path, () => readFileSync(join(work, path))]));
    const problems = backupProblems(target);
    if (problems.length) throw new Error(`備份檔核對失敗：\n${problems.slice(0, 10).join('\n')}`);
    return target;
  } catch (error) { rmSync(target, { force: true }); throw error; }
  finally { rmSync(work, { recursive: true, force: true }); }
}

// ---- GitHub Releases。透過 gh，需要 GH_TOKEN 或已登入。
const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'inherit'] });
const lines = text => text.split('\n').filter(Boolean).map(line => JSON.parse(line));

export function published(run = gh) {
  const found = new Map();
  const releases = lines(run('api', '--paginate', 'repos/{owner}/{repo}/releases?per_page=100', '--jq', '.[] | {id, tag: .tag_name, draft} | tojson'));
  for (const { id, tag, draft } of releases) {
    if (!tag.startsWith(TAG) || draft) continue;
    // 上傳到一半失敗的檔案，state 不是 uploaded，不算備份。
    for (const asset of lines(run('api', '--paginate', `repos/{owner}/{repo}/releases/${id}/assets?per_page=100`, '--jq', '.[] | {name, state, size, digest, id} | tojson')))
      if (asset.state === 'uploaded') found.set(asset.name, { ...asset, tag });
  }
  return { found, tags: new Set(releases.map(({ tag }) => tag)) };
}

const NOTES = `外置資產的自動備份（#684）。素材平常放在 [Hugging Face 資產倉](https://huggingface.co/datasets/sao-100-floors/sao-100-floors-assets)，這裡只供資產倉出問題時還原，網頁不會讀取。

- 每個 zip 是一份 \`asset-manifest.json\` 與它登記的全部檔案。作者與授權逐檔記在清單裡，使用前請先看。
- 檔名後面是內容雜湊，內容有變動就新增一份。**請勿刪除舊的備份**，舊版網頁可能還需要。
- 核對與還原方式見 [說明](https://github.com/waterdolphinkiller/sao-100-floors/blob/main/docs/shared/assets/README.md#備份與還原)。
`;

export function upload(file, { tags, month = new Date().toISOString().slice(0, 7), run = gh }) {
  const tag = TAG + month, name = basename(file);
  if (!tags.has(tag)) {
    run('release', 'create', tag, '--title', `外置資產備份 ${month}`, '--notes', NOTES, '--prerelease', '--latest=false');
    tags.add(tag);
  }
  run('release', 'upload', tag, file, '--clobber'); // 只會蓋掉先前上傳到一半的同名檔案
  const asset = published(run).found.get(name), digest = `sha256:${sha256(readFileSync(file))}`;
  if (asset?.size === statSync(file).size && asset.digest === digest) return tag;
  if (asset) run('release', 'delete-asset', tag, name, '--yes'); // 留著會被當成已備份
  throw new Error(`${name} 上傳後核對失敗，請重新執行`);
}

async function main() {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const { values, positionals } = parseArgs({ allowPositionals: true, options: {
    status: { type: 'boolean' }, pack: { type: 'string' }, verify: { type: 'boolean' }, publish: { type: 'boolean' },
  } });
  const label = folder => relative(root, resolve(folder)).replaceAll('\\', '/');
  const size = file => `${(statSync(file).size / 1024 ** 2).toFixed(1)} MiB`;
  if (values.verify) {
    if (!positionals.length) throw new Error('請列出要核對的備份檔');
    for (const file of positionals) {
      const problems = backupProblems(file);
      console.log(problems.length ? `${file}：有問題\n  ${problems.join('\n  ')}` : `${file}：完整，每個檔案都與清單一致`);
      if (problems.length) process.exitCode = 1;
    }
    return;
  }
  const folders = positionals.length ? positionals : findManifests(join(root, 'docs'));
  if (values.pack) {
    for (const folder of folders) { const file = await pack(folder, values.pack); console.log(`${label(folder)} → ${file}（${size(file)}）`); }
    return;
  }
  if (!values.status && !values.publish) throw new Error('請指定 --status、--pack <資料夾>、--verify <檔案> 或 --publish');
  const { found, tags } = published();
  for (const folder of folders) {
    const manifest = readManifest(folder), name = backupName(manifest), old = found.get(name), count = Object.keys(manifest.files).length;
    if (!count) continue;
    if (old) { console.log(`已備份　${label(folder)}：${count} 個檔案，${old.tag}/${name}`); continue; }
    if (values.status) { console.log(`未備份　${label(folder)}：${count} 個檔案`); process.exitCode = 1; continue; }
    const output = mkdtempSync(join(tmpdir(), 'asset-zip-'));
    try {
      const file = await pack(folder, output);
      console.log(`新備份　${label(folder)}：${count} 個檔案，${size(file)}，${upload(file, { tags })}/${name}`);
    } catch (error) { // 一份失敗不影響其他份
      console.log(`::error file=${label(folder)}/${NAME}::${String(error.message).replaceAll('%', '%25').replaceAll('\n', '%0A')}`);
      process.exitCode = 1;
    } finally { if (existsSync(output)) rmSync(output, { recursive: true, force: true }); }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
