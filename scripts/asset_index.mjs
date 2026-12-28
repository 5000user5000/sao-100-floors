#!/usr/bin/env node
// 全塔素材索引：掃描 docs/ 的模型、圖片與音檔，加上各處 asset-manifest.json 的外置檔案。
//
//   node scripts/asset_index.mjs --build                產生 docs/shared/assets/index.json（網站部署時自動執行，不提交）
//   node scripts/asset_index.mjs --find 螃蟹             在終端機搜尋，可用中文、英文、路徑或作者
//   node scripts/asset_index.mjs --check-deleted HEAD^1 檢查本次刪除的素材是否仍被其他樓層引用（只提示、不阻擋）
//
// 名稱、作者與授權取自既有登記，不另外手寫。「誰在用」是比對程式裡的檔名與路徑，
// 執行時才組出來的路徑可能漏列，因此沒有列出不代表沒有人用。
// ai_assisted: true · human_reviewed: false

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { ASSET_BASE_URL, mirrorUrl } from '../docs/shared/assets/assets.js';
import { KINDS, areaOf, searchAssets } from '../docs/shared/assets/asset-search.js';
import { NAME, findManifests } from './asset_manifest.mjs';

const EXTENSIONS = {
  model: ['glb', 'gltf', 'vrm', 'fbx', 'obj'], image: ['webp', 'avif', 'jpg', 'jpeg', 'png', 'gif', 'hdr', 'exr', 'ktx2'],
  audio: ['ogg', 'opus', 'mp3', 'm4a', 'wav'], video: ['mp4', 'webm'], font: ['woff2', 'woff', 'ttf', 'otf'],
};
// 不是素材的檔案。其餘沒見過的格式一律列為「其他資料」，新格式不必改這裡也找得到。
const NOT_ASSET = /\.(m?js|cjs|ts|css|html?|json|md|txt|ya?ml|csv|svg|map|wasm|py|sh|zip|glsl|wgsl|frag|vert|webmanifest)$|(^|\/)(\.|licen[sc]e|notice)[^/]*$/i;
export const KIND_OF = Object.fromEntries(Object.entries(EXTENSIONS).flatMap(([kind, list]) => list.map(ext => [ext, kind])));
const extension = path => extname(path).slice(1).toLowerCase();
const read = path => (existsSync(path) ? readFileSync(path, 'utf8') : null);
const json = path => JSON.parse(read(path) ?? 'null');

// 資產倉與索引共用的路徑：去掉 docs/demos/ 或 docs/。
const assetPath = path => path.replaceAll('\\', '/').replace(/^docs\//, '').replace(/^demos\//, '');

// 既有登記裡的名稱、作者與授權。後面的來源只補前面沒有的欄位。
export function knownFacts(root) {
  const facts = new Map();
  const add = (path, values) => {
    const key = assetPath(path), old = facts.get(key) ?? {};
    for (const [name, value] of Object.entries(values)) if (value && value !== '待核對' && !old[name]) old[name] = value;
    facts.set(key, old);
  };
  for (const model of json(join(root, 'docs/shared/models/manifest.json'))?.models ?? []) {
    add(model.path, { id: model.id, name: [model.name_zh, model.name_en].filter(Boolean).join(' '), license: model.license, thumb: model.preview_path && assetPath(model.preview_path) });
  }
  for (const asset of json(join(root, 'docs/creature-library/registry/registry.json'))?.assets ?? []) {
    for (const { path } of asset.sources ?? []) if (path) add(path, { id: asset.asset_id, name: asset.name, author: asset.author, license: asset.license });
  }
  for (const model of json(join(root, 'docs/creature-library/catalog/models.json')) ?? []) {
    if (model.path) add(model.path, { id: model.id, name: [model.name, ...(model.aliases ?? [])].join(' '), license: model.license, thumb: model.preview && assetPath(model.preview) });
  }
  // 這份 YAML 只有「- id:」加單行欄位，逐行讀即可，不必多裝套件。
  for (const block of (read(join(root, 'assets/models/manifest.yaml')) ?? '').split(/^ {2}- (?=id:)/m).slice(1)) {
    const field = name => new RegExp(`^(?: {4})?${name}: *"?(.*?)"? *$`, 'm').exec(block)?.[1];
    if (field('path')) add(field('path'), { id: field('id'), name: field('name'), author: field('contributor'), license: field('license') });
  }
  return facts;
}

const walk = folder => (existsSync(folder) ? readdirSync(folder, { recursive: true, withFileTypes: true }) : [])
  .filter(item => item.isFile()).map(item => join(item.parentPath, item.name));

export function buildIndex(folder) {
  const root = resolve(folder);
  const docs = join(root, 'docs'), short = path => assetPath(path.slice(root.length).replace(/^[\\/]/, ''));
  const files = ['demos', 'shared', 'creature-library'].flatMap(name => walk(join(docs, name)));
  const facts = knownFacts(root), items = new Map();
  for (const file of files) {
    const path = short(file), kind = KIND_OF[extension(path)] ?? 'data';
    if (!NOT_ASSET.test(path) && !path.includes('/previews/')) items.set(path, { path, kind, bytes: statSync(file).size, ...facts.get(path) });
  }
  for (const folder of findManifests(docs)) {
    const { prefix = '', files: listed } = json(join(folder, NAME));
    for (const [name, entry] of Object.entries(listed)) {
      const path = prefix + name, { bytes, author, license, note } = entry;
      items.set(path, { ...facts.get(path), path, kind: KIND_OF[extension(path)] ?? 'data', bytes, author, license, ...(note && { note }),
        external: mirrorUrl(ASSET_BASE_URL[0], { ...entry, prefix, path: name }) });
    }
  }
  markUsers(items, files, short);
  const floors = {};
  for (const { folder, name, keeper } of json(join(docs, 'floors-data.json')) ?? []) {
    // 登記缺資料時，可以去問層主或查該層自己的來源文件。
    const credits = [`docs/demos/${folder}`, `floors/${folder}`].flatMap(path => (existsSync(join(root, path)) ? readdirSync(join(root, path)) : [])
      .filter(file => /(credit|attribution|licen[sc]e|sources?|assets)[^.]*\.(md|txt)$/i.test(file)).map(file => `${path}/${file}`));
    floors[folder] = { name, keeper, ...(credits.length && { credits }) };
  }
  return { floors, items: [...items.values()].sort((a, b) => (a.path < b.path ? -1 : 1)) };
}

// used：程式直接寫出這個檔案。maybe：只寫出它所在的資料夾。
function markUsers(items, files, short) {
  const byName = new Map(), byFolder = new Map();
  for (const item of items.values()) {
    byName.set(basename(item.path), byName.has(basename(item.path)) ? null : item);
    for (let folder = dirname(item.path); folder.includes('/'); folder = dirname(folder)) byFolder.set(folder, [...(byFolder.get(folder) ?? []), item]);
  }
  // 只比對一般的副檔名；沒有副檔名或含特殊符號的檔案，靠下面的完整路徑比對。
  const known = [...new Set([...items.keys()].map(extension))].filter(ext => /^\w+$/.test(ext));
  const media = known.length ? new RegExp(`[\\w.-]+\\.(?:${known.join('|')})\\b`, 'gi') : /(?!)/g;
  const mark = (item, field, user) => { if (item && areaOf(item.path) !== user) (item[field] ??= new Set()).add(user); };
  for (const file of files) {
    if (!/\.(js|mjs|html|css|json)$/i.test(file) || basename(file) === NAME) continue;
    const user = areaOf(short(file)), text = readFileSync(file, 'utf8');
    if (user === 'creature-library' || short(file) === 'shared/assets/index.json') continue;
    for (const [name] of text.matchAll(media)) mark(byName.get(name), 'used', user);
    for (const [path] of text.matchAll(/\b(?:floor-\d{3}|shared|creature-library)(?:\/[\w.-]+)+/g)) {
      mark(items.get(path), 'used', user);
      for (const item of byFolder.get(path) ?? []) mark(item, 'maybe', user);
    }
  }
  for (const item of items.values()) {
    if (item.used) item.used = [...item.used].sort();
    if (item.maybe) { item.maybe = [...item.maybe].filter(user => !item.used?.includes(user)).sort(); if (!item.maybe.length) delete item.maybe; }
  }
}

export function checkDeletedAssets(folder, deletedPaths) {
  const root = resolve(folder);
  const docs = join(root, 'docs'), short = path => assetPath(path.slice(root.length).replace(/^[\\/]/, ''));
  const files = ['demos', 'shared', 'creature-library'].flatMap(name => walk(join(docs, name)));
  const targets = new Set();
  const items = new Map();
  // 先收錄現存檔案與清單，避免其他樓層有同名檔時誤判為唯一檔名引用。
  for (const file of files) {
    const path = short(file);
    if (!NOT_ASSET.test(path) && !path.includes('/previews/')) items.set(path, { path, kind: KIND_OF[extension(path)] ?? 'data' });
  }
  for (const folderPath of findManifests(docs)) {
    const { prefix = '', files: listed } = json(join(folderPath, NAME));
    for (const [name, entry] of Object.entries(listed)) {
      const path = prefix + name;
      items.set(path, { path, kind: KIND_OF[extension(path)] ?? 'data', external: mirrorUrl(ASSET_BASE_URL[0], { ...entry, prefix, path: name }) });
    }
  }
  for (const raw of deletedPaths) {
    const normalized = raw.replaceAll('\\', '/');
    if (!/^docs\/(?:demos|shared|creature-library)\//.test(normalized)) continue;
    const path = assetPath(normalized);
    if (NOT_ASSET.test(path) || path.includes('/previews/')) continue;
    targets.add(path);
    if (!items.has(path)) items.set(path, { path, kind: KIND_OF[extension(path)] ?? 'data' });
  }
  if (!targets.size) return [];
  markUsers(items, files, short);
  return [...targets]
    .map(path => items.get(path))
    .filter(item => item && (item.used?.length || item.maybe?.length))
    .map(({ path, external, used = [], maybe = [] }) => ({ path, external: Boolean(external), used, maybe }))
    .sort((a, b) => (a.path < b.path ? -1 : 1));
}

export function formatDeletedReport(warnings) {
  if (!warnings.length) return '### 跨層素材借用檢查\n\n本次刪除的素材未發現其他樓層靜態引用（動態組出的路徑仍請人工確認）。\n';
  const lines = [
    '### ⚠️ 跨層素材借用警示（不阻擋合併）',
    '',
    `本次刪除的素材中，有 **${warnings.length}** 個仍被其他樓層引用。請確認借用方是否已改用 \`createAssets\` 指向原樓層清單，或先保留於主倉。`,
    '',
    '| 刪除的素材 | 狀態 | 確定引用（used） | 可能引用（maybe） |',
    '|---|---|---|---|',
  ];
  for (const item of warnings.slice(0, 100)) {
    const status = item.external ? '已外置（須確認借用方走載入器）' : '未外置（其他樓層將 404）';
    lines.push(`| \`${item.path}\` | ${status} | ${item.used.join('、') || '—'} | ${item.maybe.join('、') || '—'} |`);
  }
  if (warnings.length > 100) lines.push('', `（共 ${warnings.length} 筆，僅列前 100 筆。）`);
  return lines.join('\n') + '\n';
}

function deletedFromGit(root, base) {
  const out = execFileSync('git', ['diff', '--name-only', '--diff-filter=D', base, '--', 'docs/demos', 'docs/shared', 'docs/creature-library'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
  });
  return out.split(/\r?\n/).filter(Boolean);
}

function main() {
  const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
  const { values } = parseArgs({ options: { build: { type: 'boolean' }, find: { type: 'string' }, 'check-deleted': { type: 'string' } } });
  if (!values.build && !values.find && !values['check-deleted']) throw new Error('請指定 --build、--find <關鍵字> 或 --check-deleted <base>');
  if (values['check-deleted']) {
    const warnings = checkDeletedAssets(root, deletedFromGit(root, values['check-deleted']));
    process.stdout.write(formatDeletedReport(warnings));
    if (!values.build && !values.find) return;
  }
  const index = buildIndex(root);
  if (values.build) {
    writeFileSync(join(root, 'docs/shared/assets/index.json'), JSON.stringify(index));
    console.log(`已寫入 docs/shared/assets/index.json，共 ${index.items.length} 個素材`);
  }
  if (!values.find) return;
  const found = searchAssets(index.items, { query: values.find });
  for (const item of found.slice(0, 50)) {
    console.log(`${item.path}  ${KINDS[item.kind]}  ${(item.bytes / 1048576).toFixed(2)} MiB${item.external ? '  外置' : ''}`);
    for (const [label, value] of [['名稱', item.name ?? item.note], ['作者', item.author], ['授權', item.license], ['使用', item.used?.join('、')], ['可能使用', item.maybe?.join('、')]]) if (value) console.log(`    ${label}：${value}`);
  }
  console.log(`找到 ${found.length} 個${found.length > 50 ? '，只列前 50 個' : ''}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
