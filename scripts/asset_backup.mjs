#!/usr/bin/env node
// 外置資產的備份（#684）：從資產倉下載、核對，打包放到 GitHub Releases。每個檔案內容只備份一次。
//
//   node scripts/asset_backup.mjs --status [docs/demos/floor-015 ...]   # 清單裡的檔案是否都已經備份
//   node scripts/asset_backup.mjs --restore docs/demos/floor-015        # 從備份還原缺少的檔案
//   node scripts/asset_backup.mjs --restore --to <資料夾> [清單的資料夾 ...]   # 還原成資產倉的目錄結構
//   node scripts/asset_backup.mjs --verify <備份檔.zip>                  # 核對備份檔的每個檔案
//   node scripts/asset_backup.mjs --pack <輸出資料夾> [docs/demos/floor-015 ...]   # 只在本機打包全部檔案，不上傳
//   node scripts/asset_backup.mjs --publish                             # 備份還沒備份過的內容（由 asset-backup.yml 執行）
//
// 每份備份是一個 zip 和同名的 .json 索引。索引列出裡面的檔案，所以不必下載 zip 就知道哪些內容備份過。
// 之後只打包沒備份過的內容；換掉的舊版本仍留在先前的備份裡。備份不覆蓋、不刪除。
// 哪個版本用哪些檔案，由主倉 Git 裡的 asset-manifest.json 記錄。要還原舊版，先取出當時的清單再執行 --restore。
// 內容一律從資產倉下載，不用主倉的原檔，所以備份成功也代表資產倉的檔案都還在、都正確。

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, renameSync, rmSync, statSync, writeFileSync, writeSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { crc32 } from 'node:zlib';
import { manifestProblems } from '../docs/shared/assets/assets.js';
import { NAME, fetchFiles, findManifests } from './asset_manifest.mjs';

export const TAG = 'asset-backup-'; // 後面接年月。每月一個 Release，避免超過單一 Release 1000 個檔案的上限
const MAX_BYTES = 2 * 1024 ** 3 - 1; // GitHub Releases 的單檔上限是 2 GiB
const sha256 = data => createHash('sha256').update(data).digest('hex');
const byName = ([a], [b]) => (a < b ? -1 : 1);

const slugOf = prefix => prefix.replace(/\/$/, '').replaceAll('/', '.');
// 名稱含內容雜湊，重新執行不會撞到別的備份。日期只是方便人找。
const fingerprint = manifest => sha256(JSON.stringify([manifest.prefix, Object.entries(manifest.files).sort(byName).map(([path, { sha256: sha, author, license }]) => [path, sha, author, license])])).slice(0, 12);
export const backupName = (manifest, day = new Date().toISOString().slice(0, 10)) => `${slugOf(manifest.prefix)}_${day.replaceAll('-', '')}_${fingerprint(manifest)}.zip`;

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
  const [, slug, id] = /^(.+?)_(?:\d{8}_)?([0-9a-f]{12})\.zip$/.exec(basename(path)) ?? []; // 最早的備份檔名沒有日期
  if (slug !== slugOf(manifest.prefix) || id !== fingerprint(manifest)) problems.push('檔名與內容不符');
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

/** 還沒備份過的檔案，寫成一份只含這些檔案的清單。同一層內容相同的檔案只留一個。 */
export function remaining(manifest, saved = new Set()) {
  const seen = new Set(saved), files = {};
  for (const [path, entry] of Object.entries(manifest.files).sort(byName)) if (!seen.has(entry.sha256)) { seen.add(entry.sha256); files[path] = entry; }
  return { ...manifest, files };
}

/** 下載到暫存資料夾、打包、再讀回來核對。任何一個檔案有問題就不留下備份檔。 */
export async function pack(manifest, output, { day, fetcher = fetchFiles } = {}) {
  const target = join(output, backupName(manifest, day)), work = mkdtempSync(join(tmpdir(), 'asset-backup-'));
  try {
    writeFileSync(join(work, NAME), `${JSON.stringify(manifest, null, 2)}\n`);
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

/** 備份檔的索引：zip 的雜湊，加上裡面的清單。 */
export function writeIndex(file) {
  const data = readFileSync(file), [, text] = [...readZip(data)].find(([name]) => basename(name) === NAME);
  const { prefix, files } = JSON.parse(text.toString()), target = file.replace(/\.zip$/, '.json');
  writeFileSync(target, `${JSON.stringify({ schema_version: 1, zip: { bytes: data.length, sha256: sha256(data) }, prefix, files }, null, 1)}\n`);
  return target;
}

// ---- 讀取 GitHub Releases。公開資料，不需要登入；有 GH_TOKEN 時用它避開匿名的次數限制。
const REPO = process.env.GITHUB_REPOSITORY || 'waterdolphinkiller/sao-100-floors';
export function releases(fetch = globalThis.fetch) {
  const get = async (url, headers) => {
    const response = await fetch(url, { headers });
    if (!response.ok) throw new Error(`讀不到備份（HTTP ${response.status}）：${url}${[403, 429].includes(response.status) ? '\n可能是 GitHub 的匿名查詢次數用完了（每小時 60 次）。請一小時後再試，或設定環境變數 GH_TOKEN' : ''}`);
    return response;
  };
  const list = async path => {
    const all = [], headers = { accept: 'application/vnd.github+json', ...(process.env.GH_TOKEN && { authorization: `Bearer ${process.env.GH_TOKEN}` }) };
    for (let page = 1; ; page++) {
      const items = await (await get(`https://api.github.com/repos/${REPO}/${path}?per_page=100&page=${page}`, headers)).json();
      all.push(...items);
      if (items.length < 100) return all;
    }
  };
  return {
    /** 全部備份檔，新的在前。index 是索引檔，還沒有索引的是 null。 */
    list: async () => {
      const zips = [], indexes = new Map();
      for (const { id, tag_name: tag, draft } of await list('releases')) {
        if (!tag.startsWith(TAG) || draft) continue;
        for (const asset of await list(`releases/${id}/assets`)) {
          if (asset.state !== 'uploaded') continue; // 上傳到一半失敗的檔案
          if (asset.name.endsWith('.zip')) zips.push({ tag, name: asset.name, size: asset.size, digest: asset.digest, url: asset.browser_download_url, at: asset.created_at });
          else if (asset.name.endsWith('.json')) indexes.set(`${tag}/${asset.name}`, asset.browser_download_url);
        }
      }
      return zips.map(zip => ({ ...zip, index: indexes.get(`${zip.tag}/${zip.name.replace(/\.zip$/, '.json')}`) ?? null })).sort((a, b) => (a.at < b.at ? 1 : -1));
    },
    json: async url => (await get(url)).json(),
    data: async url => Buffer.from(await (await get(url)).arrayBuffer()),
  };
}

/** 找出清單的每個內容在哪份備份。從新的往舊的找，全部找到就停。回傳 { found: Map(sha256 -> { zip, path }), missing }。 */
export async function locate(manifest, zips, host) {
  const missing = new Set(Object.values(manifest.files).map(({ sha256: sha }) => sha)), found = new Map(), slug = slugOf(manifest.prefix);
  for (const zip of zips) {
    if (!missing.size) break;
    if (!zip.index || !zip.name.startsWith(`${slug}_`)) continue;
    const index = await host.json(zip.index);
    if (index.prefix !== manifest.prefix || zip.digest !== `sha256:${index.zip.sha256}`) continue; // zip 被換過就不能算數
    for (const [path, { sha256: sha }] of Object.entries(index.files)) if (missing.delete(sha)) found.set(sha, { zip, path: index.prefix + path });
  }
  return { found, missing };
}

/** 從備份還原。已存在的檔案不覆蓋；每個檔案核對後才寫入。 */
export async function restore(manifest, target, zips, host) {
  const result = { restored: [], same: [], edited: [], failed: [], zips: 0 }, wanted = [];
  for (const [path, entry] of Object.entries(manifest.files)) {
    const file = join(target, path);
    if (!existsSync(file)) wanted.push([path, entry]);
    else result[sha256(readFileSync(file)) === entry.sha256 ? 'same' : 'edited'].push(path);
  }
  const { found } = await locate({ ...manifest, files: Object.fromEntries(wanted) }, zips, host), groups = new Map();
  for (const [path, entry] of wanted) {
    const place = found.get(entry.sha256);
    if (!place) { result.failed.push(`${path}：沒有備份`); continue; }
    if (!groups.has(place.zip)) groups.set(place.zip, []);
    groups.get(place.zip).push([path, entry, place.path]);
  }
  for (const [zip, items] of groups) { // 一次只下載一個，避免佔用太多記憶體
    let files;
    try {
      const data = await host.data(zip.url);
      if (`sha256:${sha256(data)}` !== zip.digest) throw new Error('下載的內容不完整');
      files = readZip(data);
      result.zips++;
    } catch (error) { result.failed.push(...items.map(([path]) => `${path}：${zip.name} ${error.message}`)); continue; }
    for (const [path, entry, inside] of items) {
      const data = files.get(inside), file = join(target, path);
      if (!data || data.length !== entry.bytes || sha256(data) !== entry.sha256) { result.failed.push(`${path}：${zip.name} 裡的內容不一致`); continue; }
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(`${file}.part`, data);
      renameSync(`${file}.part`, file);
      result.restored.push(path);
    }
  }
  return result;
}

/** 還原後還有哪些檔案與清單不符。全部一致才回傳 null。 */
export function restoreProblem({ edited, failed }) {
  const list = items => items.slice(0, 10).join('\n') + (items.length > 10 ? `\n…共 ${items.length} 個` : '');
  return [
    failed.length && `有 ${failed.length} 個檔案無法還原：\n${list(failed)}`,
    edited.length && `有 ${edited.length} 個既有檔案與清單不符，保留原本的內容。要還原成清單的版本，請先把它們移走再執行：\n${list(edited)}`,
  ].filter(Boolean).join('\n') || null;
}

// ---- 寫入 GitHub Releases。只在 asset-backup.yml 使用，透過 gh。
const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'inherit'] });

const NOTES = `外置資產的自動備份（#684）。素材平常放在 [Hugging Face 資產倉](https://huggingface.co/datasets/sao-100-floors/sao-100-floors-assets)，這裡只供資產倉出問題時還原，網頁不會讀取。

- 每個 zip 是某一層在那一天新增或改過的素材，同名的 \`.json\` 是索引。作者與授權逐檔記在裡面，使用前請先看。
- 每個內容只備份一次，還原一層通常需要好幾個 zip，請用 \`node scripts/asset_backup.mjs --restore\`。**請勿刪除任何一份**。
- 核對與還原方式見 [說明](https://github.com/waterdolphinkiller/sao-100-floors/blob/main/docs/shared/assets/README.md#備份與還原)。
`;

const lines = text => text.split('\n').filter(Boolean).map(line => JSON.parse(line));

const created = new Map(); // 這次執行新建的 Release：標籤 -> 編號

/** 上傳並核對 GitHub 回報的雜湊。內容不符就移除，避免被當成已備份。 */
export function upload(files, tag, run = gh, ids = created) {
  const releaseId = () => lines(run('api', '--paginate', 'repos/{owner}/{repo}/releases?per_page=100', '--jq', '.[] | {id, tag: .tag_name} | tojson')).find(release => release.tag === tag)?.id;
  let id = ids.get(tag) ?? releaseId();
  if (id === undefined) { // 剛建好的 Release 不一定馬上出現在列表裡，所以直接用建立時回傳的編號
    id = JSON.parse(run('api', 'repos/{owner}/{repo}/releases', '-f', `tag_name=${tag}`, '-f', `name=外置資產備份 ${tag.slice(TAG.length)}`, '-f', `body=${NOTES}`, '-F', 'prerelease=true', '-f', 'make_latest=false', '--jq', '.id'));
    ids.set(tag, id);
  }
  for (const file of files) { // zip 在前，索引在後：有索引就代表 zip 已經核對過
    run('release', 'upload', tag, file, '--clobber'); // 只會蓋掉先前上傳到一半的同名檔案
    const asset = lines(run('api', '--paginate', `repos/{owner}/{repo}/releases/${id}/assets?per_page=100`, '--jq', '.[] | {name, state, digest} | tojson')).find(({ name }) => name === basename(file));
    if (asset?.state === 'uploaded' && asset.digest === `sha256:${sha256(readFileSync(file))}`) continue;
    if (asset) run('release', 'delete-asset', tag, basename(file), '--yes');
    throw new Error(`${basename(file)} 上傳後核對失敗，請重新執行`);
  }
}

/** 備份一份清單裡還沒備份過的內容。回傳 { zip, count }，沒有新內容時是 null。 */
export async function publish(manifest, zips, host, { send = upload, day = new Date().toISOString().slice(0, 10), fetcher } = {}) {
  const output = mkdtempSync(join(tmpdir(), 'asset-zip-'));
  try {
    // 沒有索引的備份（最早的備份，或上次只傳完 zip）：核對後補上索引，不重新打包。
    for (const zip of zips.filter(({ index, name }) => !index && name.startsWith(`${slugOf(manifest.prefix)}_`))) {
      const file = join(output, zip.name);
      writeFileSync(file, await host.data(zip.url));
      if (backupProblems(file).length) continue; // 不完整的不算備份，下面會重新備份
      const index = writeIndex(file);
      await send([index], zip.tag);
      zip.index = index;
      zip.local = JSON.parse(readFileSync(index, 'utf8'));
    }
    const { found } = await locate(manifest, zips, { ...host, json: async url => zips.find(zip => zip.index === url)?.local ?? host.json(url) });
    const fresh = remaining(manifest, new Set(found.keys())), count = Object.keys(fresh.files).length;
    if (!count) return null;
    const file = await pack(fresh, output, { day, ...(fetcher && { fetcher }) }), size = statSync(file).size;
    await send([file, writeIndex(file)], TAG + day.slice(0, 7));
    return { zip: basename(file), count, size };
  } finally { rmSync(output, { recursive: true, force: true }); }
}

async function main() {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const { values, positionals } = parseArgs({ allowPositionals: true, options: {
    status: { type: 'boolean' }, restore: { type: 'boolean' }, to: { type: 'string' }, pack: { type: 'string' }, verify: { type: 'boolean' }, publish: { type: 'boolean' },
  } });
  const label = folder => relative(root, resolve(folder)).replaceAll('\\', '/');
  const mib = bytes => `${(bytes / 1024 ** 2).toFixed(1)} MiB`;
  if (values.verify) {
    if (!positionals.length) throw new Error('請列出要核對的備份檔');
    for (const file of positionals) {
      const problems = backupProblems(file);
      console.log(problems.length ? `${file}：有問題\n  ${problems.join('\n  ')}` : `${file}：完整，每個檔案都與清單一致`);
      if (problems.length) process.exitCode = 1;
    }
    return;
  }
  if (!values.status && !values.restore && !values.pack && !values.publish) throw new Error('請指定 --status、--restore、--verify <檔案>、--pack <資料夾> 或 --publish');
  if (values.restore && !values.to && !positionals.length) throw new Error('請指定要還原的資料夾，例如 --restore docs/demos/floor-015');
  const folders = positionals.length ? positionals : findManifests(join(root, 'docs'));
  if (values.pack) {
    for (const folder of folders) { const file = await pack(readManifest(folder), values.pack); console.log(`${label(folder)} → ${file}（${mib(statSync(file).size)}）`); }
    return;
  }
  const host = releases(), zips = await host.list();
  for (const folder of folders) {
    const manifest = readManifest(folder), count = Object.keys(manifest.files).length;
    if (!count) continue;
    try { // 一份失敗不影響其他份
      if (values.restore) {
        const result = await restore(manifest, values.to ? join(values.to, manifest.prefix) : folder, zips, host);
        const problem = restoreProblem(result);
        console.log(`${problem ? '不完整' : '已還原'}　${label(folder)}：還原 ${result.restored.length} 個（下載 ${result.zips} 份備份），已有 ${result.same.length} 個`);
        if (problem) throw new Error(problem);
      } else if (values.publish) {
        const made = await publish(manifest, zips, host);
        console.log(made ? `新備份　${label(folder)}：${made.count} 個檔案，${mib(made.size)}，${made.zip}` : `已備份　${label(folder)}：${count} 個檔案，沒有新內容`);
      } else {
        const { found, missing } = await locate(manifest, zips, host), used = new Set([...found.values()].map(({ zip }) => zip.name)).size;
        console.log(missing.size ? `未備份　${label(folder)}：${count} 個檔案，還有 ${missing.size} 個內容沒有備份` : `已備份　${label(folder)}：${count} 個檔案，分在 ${used} 份備份`);
        if (missing.size) process.exitCode = 1;
      }
    } catch (error) {
      console.log(`::error file=${label(folder)}/${NAME}::${String(error.message).replaceAll('%', '%25').replaceAll('\n', '%0A')}`);
      process.exitCode = 1;
    }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
