#!/usr/bin/env node
// 自動產生並同步 Hugging Face 資產倉 README.md 的「樓層索引」表格。
//
//   node scripts/sync_hf_readme.mjs --dry-run    # 預設：只比較並輸出差異，不寫入
//   node scripts/sync_hf_readme.mjs --check      # 若線上表格與計算結果不一致則 exit 1
//   node scripts/sync_hf_readme.mjs --apply      # 有變動才透過 scripts/hf_commit.py 回寫 main（需 HF_TOKEN）
//
// 只更新 <!-- FLOOR_INDEX:START --> 與 <!-- FLOOR_INDEX:END --> 之間的表格，其他段落保持原樣。
// 樓層資料來源：
//   - Hugging Face API：實際目錄、檔數、副檔名統計、總大小、最新 commit
//   - 主倉 floors/floor-NNN/README.md：中英文主題、層主（fallback 作者）
//   - 主倉 docs/demos/floor-NNN/asset-manifest.json：作者、授權、鎖定版本
//   - 主倉 docs/shared/assets/hf-index-notes.json：可選的手寫補充描述／PR 編號／狀態文字

import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { ASSET_BASE_URL } from '../docs/shared/assets/assets.js';

export const MARKER_START = '<!-- FLOOR_INDEX:START -->';
export const MARKER_END = '<!-- FLOOR_INDEX:END -->';
export const FLOOR_DIR_RE = /^floor-(00[1-9]|0[1-9]\d|100)$/;
export const MAIN_REPO_URL = 'https://github.com/waterdolphinkiller/sao-100-floors';
export const NOTES_PATH = 'docs/shared/assets/hf-index-notes.json';

const [, DEFAULT_REPO] = /^https:\/\/huggingface\.co\/datasets\/([^/]+\/[^/]+)\/resolve\//.exec(ASSET_BASE_URL[0]);

const LICENSE_LABELS = {
  'CC-BY-SA-4.0': 'CC BY-SA 4.0',
  'CC-BY-4.0': 'CC BY 4.0',
  'CC0-1.0': 'CC0',
};

const EXT_UNIT = {
  '.glb': '個', '.gltf': '個', '.fbx': '個',
  '.webp': '張', '.png': '張', '.jpg': '張', '.jpeg': '張', '.ktx2': '張',
  '.ogg': '個', '.mp3': '個', '.wav': '個', '.m4a': '個',
  '.mp4': '個', '.webm': '個',
};

const EXT_ORDER = ['.glb', '.gltf', '.fbx', '.webp', '.png', '.jpg', '.jpeg', '.ktx2', '.ogg', '.mp3', '.wav', '.m4a'];

// 防止資料欄位裡的 | 或換行破壞 Markdown 表格
export const escapeCell = value => String(value ?? '').replaceAll('\r', '').replaceAll('\n', ' ').replaceAll('|', '\\|').trim();

export function formatSize(bytes) {
  const mib = bytes / (1024 * 1024);
  if (mib >= 100) return `${Math.round(mib)} MiB`;
  if (mib >= 0.1) return `${mib.toFixed(1)} MiB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KiB`;
}

export function formatLicense(value) {
  const raw = String(value ?? '').trim();
  return LICENSE_LABELS[raw] ?? raw;
}

export function formatExtBreakdown(extCounts) {
  const entries = Object.entries(extCounts).filter(([, count]) => count > 0);
  entries.sort(([a], [b]) => {
    const ia = EXT_ORDER.indexOf(a);
    const ib = EXT_ORDER.indexOf(b);
    if (ia !== -1 || ib !== -1) return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    return a.localeCompare(b);
  });
  return entries.map(([ext, count]) => `${count} ${EXT_UNIT[ext] ?? '個'} \`${ext}\``);
}

export function countExtensions(files) {
  const counts = {};
  for (const file of files) {
    const ext = extname(file.path).toLowerCase() || '(無副檔名)';
    counts[ext] = (counts[ext] ?? 0) + 1;
  }
  return counts;
}

export function parseFrontmatter(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
  if (!match) return {};
  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    const kv = /^([A-Za-z_][A-Za-z0-9_]*)\s*:\s*(.*)$/.exec(line);
    if (!kv) continue;
    let value = kv[2].trim();
    // 去掉行尾未在引號內的註解
    if (value.startsWith('"') || value.startsWith("'")) {
      const quote = value[0];
      const end = value.indexOf(quote, 1);
      if (end !== -1) value = value.slice(1, end);
    } else {
      value = value.replace(/\s+#.*$/, '').trim();
    }
    data[kv[1]] = value;
  }
  return data;
}

export function buildTheme(frontmatter, note, num) {
  if (note?.theme) return note.theme;
  const zh = (frontmatter?.name_zh ?? '').replace(/^第\s*\d+\s*層[：:]\s*/, '').trim();
  const en = (frontmatter?.name_en ?? '').replace(/^Floor\s+\d+[：:]\s*/i, '').trim();
  if (zh && en) return `${zh}（${en}）`;
  if (zh) return zh;
  if (en) return en;
  return `floor-${num}`;
}

export function buildContent(files, note) {
  const totalBytes = files.reduce((sum, f) => sum + (Number(f.size) || 0), 0);
  const sizeText = `約 ${formatSize(totalBytes)}`;
  const extText = formatExtBreakdown(countExtensions(files));
  if (note?.content) {
    if (extText.length && extText.length <= 3) {
      return `${note.content}（${extText.join('、')}），${sizeText}`;
    }
    return `${note.content}（${files.length} 個檔案），${sizeText}`;
  }
  if (extText.length) return `${extText.join('、')}（共 ${files.length} 個檔案），${sizeText}`;
  return `${files.length} 個檔案，${sizeText}`;
}

export function summarizeManifest(manifest) {
  if (!manifest?.files || typeof manifest.files !== 'object') return null;
  const authors = new Set();
  const licenses = new Set();
  const revisions = new Set();
  for (const entry of Object.values(manifest.files)) {
    if (entry?.author) authors.add(String(entry.author).replace(/^@/, '').trim());
    if (entry?.license) licenses.add(formatLicense(entry.license));
    if (/^[0-9a-f]{40}$/.test(entry?.revision ?? '')) revisions.add(entry.revision);
  }
  return {
    count: Object.keys(manifest.files).length,
    authors: [...authors].filter(Boolean).sort((a, b) => a.localeCompare(b)),
    licenses: [...licenses].filter(Boolean).sort((a, b) => a.localeCompare(b)),
    revisions: [...revisions].sort(),
  };
}

export function buildAuthor(manifestInfo, frontmatter, note, fallbackAuthors) {
  if (note?.author) return note.author;
  if (manifestInfo?.authors.length) return manifestInfo.authors.join('、');
  if (frontmatter?.floor_keeper) return frontmatter.floor_keeper.replace(/^@/, '').trim();
  if (fallbackAuthors?.length) return fallbackAuthors.join('、');
  return '待補';
}

export function buildLicense(manifestInfo, note) {
  if (note?.license) return note.license;
  if (manifestInfo?.licenses.length) return manifestInfo.licenses.join('；');
  return 'CC BY-SA 4.0（依主倉清單為準）';
}

export function buildStatus(manifestInfo, note, hfCommitSha) {
  if (note?.status) return note.status;
  const prLink = Number.isInteger(note?.pr) && note.pr > 0
    ? `[主倉 PR #${note.pr}](${MAIN_REPO_URL}/pull/${note.pr})`
    : null;
  if (manifestInfo) {
    const revText = manifestInfo.revisions.length === 1
      ? `鎖定 commit \`${manifestInfo.revisions[0].slice(0, 8)}\``
      : `共 ${manifestInfo.revisions.length} 個鎖定版本`;
    return prLink
      ? `已上線（${prLink}，${revText}）`
      : `已上線（${revText}）`;
  }
  if (prLink) {
    const revText = hfCommitSha ? `，鎖定 commit \`${hfCommitSha.slice(0, 8)}\`` : '';
    return `已上傳並登記清單（${prLink}${revText}，待合併）`;
  }
  const revText = hfCommitSha ? `，最新 commit \`${hfCommitSha.slice(0, 8)}\`` : '';
  return `已上傳（主倉待登記清單${revText}）`;
}

export function renderTable(rows) {
  const lines = [
    '| 樓層 | 主題 | 內容 | 作者 | 授權 | 狀態 |',
    '|---|---|---|---|---|---|',
  ];
  for (const row of rows) {
    lines.push(
      `| ${escapeCell(row.num)} | ${escapeCell(row.theme)} | ${escapeCell(row.content)} | `
      + `${escapeCell(row.author)} | ${escapeCell(row.license)} | ${escapeCell(row.status)} |`,
    );
  }
  return lines.join('\n');
}

export function replaceMarkedSection(readme, tableMarkdown) {
  const startIdx = readme.indexOf(MARKER_START);
  const endIdx = readme.indexOf(MARKER_END);
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
    throw new Error(`README.md 缺少成對標記 ${MARKER_START} / ${MARKER_END}`);
  }
  const before = readme.slice(0, startIdx + MARKER_START.length);
  const after = readme.slice(endIdx);
  return `${before}\n${tableMarkdown}\n${after}`;
}

export function extractIndexedFloors(readme) {
  const startIdx = readme.indexOf(MARKER_START);
  const endIdx = readme.indexOf(MARKER_END);
  const section = startIdx !== -1 && endIdx > startIdx
    ? readme.slice(startIdx, endIdx)
    : (/(?:^|\n)##\s+樓層索引[^\n]*\n[\s\S]*?(?=\n##\s|$)/.exec(readme)?.[0] ?? '');
  const floors = new Set();
  for (const match of section.matchAll(/^\|\s*(00[1-9]|0[1-9]\d|100)\s*\|/gm)) {
    floors.add(match[1]);
  }
  return floors;
}

function nextLink(header) {
  if (!header) return null;
  for (const part of header.split(',')) {
    const match = /<([^>]+)>\s*;\s*rel="next"/.exec(part);
    if (match) return match[1];
  }
  return null;
}

async function fetchJson(url, fetchImpl) {
  const response = await fetchImpl(url, {
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error(`讀取 ${url} 失敗：HTTP ${response.status}`);
  return { data: await response.json(), headers: response.headers };
}

async function fetchAllTree(repo, path, fetchImpl) {
  let url = `https://huggingface.co/api/datasets/${repo}/tree/main${path ? `/${path}` : ''}?recursive=true`;
  const all = [];
  while (url) {
    const { data, headers } = await fetchJson(url, fetchImpl);
    all.push(...data);
    url = nextLink(headers.get('link'));
  }
  return all;
}

export async function collectRows({ repo = DEFAULT_REPO, root = process.cwd(), fetchImpl = globalThis.fetch } = {}) {
  const notesFile = join(root, NOTES_PATH);
  const notes = existsSync(notesFile) ? JSON.parse(readFileSync(notesFile, 'utf8')) : {};

  const { data: topEntries } = await fetchJson(`https://huggingface.co/api/datasets/${repo}/tree/main?expand=true`, fetchImpl);
  const floorDirs = topEntries
    .filter(entry => entry.type === 'directory' && FLOOR_DIR_RE.test(entry.path))
    .sort((a, b) => a.path.localeCompare(b.path));

  const rows = [];
  for (const dir of floorDirs) {
    const num = dir.path.slice('floor-'.length);
    const tree = await fetchAllTree(repo, dir.path, fetchImpl);
    const files = tree.filter(item => item.type === 'file');
    const note = notes[num] ?? null;

    const readmePath = join(root, `floors/floor-${num}/README.md`);
    const frontmatter = existsSync(readmePath) ? parseFrontmatter(readFileSync(readmePath, 'utf8')) : {};

    const manifestPath = join(root, `docs/demos/floor-${num}/asset-manifest.json`);
    const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : null;
    const manifestInfo = summarizeManifest(manifest);

    // tree/main?expand=true 回傳的 lastCommit.id 才是該樓層目錄本身的最後一次提交
    const hfCommitSha = /^[0-9a-f]{40}$/.test(dir.lastCommit?.id ?? '') ? dir.lastCommit.id : null;
    const fallbackAuthors = [];

    rows.push({
      num,
      theme: buildTheme(frontmatter, note, num),
      content: buildContent(files, note),
      author: buildAuthor(manifestInfo, frontmatter, note, fallbackAuthors),
      license: buildLicense(manifestInfo, note),
      status: buildStatus(manifestInfo, note, hfCommitSha),
    });
  }
  return rows;
}

export function commitReadme({ repo, parentSha, content, root }) {
  const tmp = mkdtempSync(join(tmpdir(), 'hf-readme-'));
  try {
    const localFile = join(tmp, 'README.md');
    writeFileSync(localFile, content, 'utf8');
    const job = {
      repo,
      pr: false,
      allow_pr: false,
      parent: parentSha,
      message: 'docs: 自動更新樓層索引',
      description: '由主倉 scripts/sync_hf_readme.mjs 依資產倉現況與主倉清單自動同步。',
      files: [['README.md', localFile]],
    };
    const python = process.platform === 'win32' ? 'python' : 'python3';
    const script = join(root, 'scripts/hf_commit.py');
    const run = spawnSync(python, [script], { input: JSON.stringify(job), encoding: 'utf8', maxBuffer: 1024 * 1024 });
    if (run.error) throw run.error;
    if (run.status !== 0) throw new Error(`hf_commit.py 失敗：${run.stderr || run.stdout}`);
    const result = JSON.parse(run.stdout);
    if (result.error) throw new Error(`提交失敗：${result.error}`);
    if (result.pr) throw new Error(`Token 缺少直接寫入權限（已退回 PR：${result.pr}）`);
    return result.revision;
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

async function main() {
  const { values } = parseArgs({
    options: {
      'dry-run': { type: 'boolean', default: false },
      check: { type: 'boolean', default: false },
      apply: { type: 'boolean', default: false },
      repo: { type: 'string', default: DEFAULT_REPO },
      root: { type: 'string', default: resolve(fileURLToPath(new URL('..', import.meta.url))) },
    },
  });
  const mode = values.apply ? 'apply' : values.check ? 'check' : 'dry-run';

  const { data: commits } = await fetchJson(`https://huggingface.co/api/datasets/${values.repo}/commits/main?limit=1`, fetch);
  const parentSha = commits[0]?.id;
  if (!parentSha) throw new Error('無法取得資產倉 main 的最新 commit');

  const readmeResp = await fetch(`https://huggingface.co/datasets/${values.repo}/raw/${parentSha}/README.md`, {
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
  });
  if (!readmeResp.ok) throw new Error(`讀取資產倉 README.md 失敗：HTTP ${readmeResp.status}`);
  const currentReadme = await readmeResp.text();

  const rows = await collectRows({ repo: values.repo, root: values.root });
  const table = renderTable(rows);
  const updatedReadme = replaceMarkedSection(currentReadme, table);

  if (updatedReadme === currentReadme) {
    console.log(`樓層索引已同步（共 ${rows.length} 層，無需更新）。`);
    return;
  }

  console.log(`偵測到樓層索引需要更新（共 ${rows.length} 層）：\n`);
  console.log(table);

  if (mode === 'check') {
    console.error('\n錯誤：資產倉 README.md 的樓層索引與目前狀態不一致。');
    process.exitCode = 1;
    return;
  }
  if (mode === 'dry-run') {
    console.log('\n[dry-run] 未寫入資產倉。');
    return;
  }

  const revision = commitReadme({ repo: values.repo, parentSha, content: updatedReadme, root: values.root });
  console.log(`\n已更新資產倉 README.md：https://huggingface.co/datasets/${values.repo}/commit/${revision}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
