import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  MARKER_START,
  MARKER_END,
  buildContent,
  buildStatus,
  buildTheme,
  collectRows,
  extractIndexedFloors,
  formatSize,
  parseFrontmatter,
  renderTable,
  replaceMarkedSection,
  summarizeManifest,
} from './sync_hf_readme.mjs';

test('parseFrontmatter 解析雙引號與行尾註解，strip 前綴後組裝主題', () => {
  const fm = parseFrontmatter([
    '---',
    'floor: 69',
    'name_zh: "第 069 層：敗兵殿"',
    'name_en: "Floor 069: Hall of Fallen Arms"',
    'floor_keeper: "@luckystar7810" # 層主',
    'canon_anchor: false # comment',
    '---',
    '# Title',
  ].join('\n'));
  assert.equal(fm.floor_keeper, '@luckystar7810');
  assert.equal(fm.canon_anchor, 'false');
  assert.equal(buildTheme(fm, null, '069'), '敗兵殿（Hall of Fallen Arms）');
  assert.equal(buildTheme(fm, { theme: '自訂主題' }, '069'), '自訂主題');
});

test('formatSize 與 buildContent 正確格式化大小、副檔名與覆寫說明', () => {
  assert.equal(formatSize(25.8 * 1024 * 1024), '25.8 MiB');
  assert.equal(formatSize(139.4 * 1024 * 1024), '139 MiB');
  assert.equal(formatSize(50 * 1024), '50 KiB');
  const files = [
    { path: 'floor-043/a.glb', size: 10 * 1024 * 1024 },
    { path: 'floor-043/b.webp', size: 2 * 1024 * 1024 },
  ];
  assert.equal(
    buildContent(files, { content: '角色模型與預覽圖' }),
    '角色模型與預覽圖（1 個 `.glb`、1 張 `.webp`），約 12.0 MiB',
  );
  assert.equal(
    buildContent(files, null),
    '1 個 `.glb`、1 張 `.webp`（共 2 個檔案），約 12.0 MiB',
  );
});

test('buildStatus 在主倉 PR 合併前後自動切換文字', () => {
  const sha = '9b663f356a934fee0d28d4eafea21700497869b8';
  const manifestInfo = summarizeManifest({
    files: {
      'a.glb': { author: '@luckystar7810', license: 'CC-BY-SA-4.0', revision: sha },
    },
  });
  assert.match(buildStatus(null, { pr: 967 }, sha), /PR #967.*待合併/);
  assert.match(buildStatus(manifestInfo, { pr: 967 }, sha), /已上線.*PR #967.*9b663f35/);
  assert.match(buildStatus(null, null, sha), /主倉待登記清單.*9b663f35/);
  assert.equal(buildStatus(manifestInfo, { status: '自訂狀態' }, sha), '自訂狀態');
});

test('replaceMarkedSection 只替換標記區間，缺少標記時明確報錯', () => {
  const readme = `前段\n\n${MARKER_START}\n舊內容\n${MARKER_END}\n\n後段`;
  const table = renderTable([{
    num: '069',
    theme: '敗兵殿',
    content: '34 個 `.glb`',
    author: 'a|b',
    license: 'CC BY-SA 4.0',
    status: '待合併',
  }]);
  const updated = replaceMarkedSection(readme, table);
  assert.match(updated, /^前段\n\n<!-- FLOOR_INDEX:START -->\n/);
  assert.match(updated, /\n<!-- FLOOR_INDEX:END -->\n\n後段$/);
  assert.match(updated, /a\\\|b/);
  assert.deepEqual([...extractIndexedFloors(updated)], ['069']);
  assert.throws(() => replaceMarkedSection('# 無標記', table), /FLOOR_INDEX:START/);
});

test('collectRows 排除 floor-000 與 shared，支援分頁並從 HF/主倉組裝列資料', async () => {
  const root = mkdtempSync(join(tmpdir(), 'sync-hf-test-'));
  try {
    mkdirSync(join(root, 'floors/floor-069'), { recursive: true });
    writeFileSync(join(root, 'floors/floor-069/README.md'), '---\nname_zh: "第 069 層：敗兵殿"\nname_en: "Floor 069: Hall of Fallen Arms"\nfloor_keeper: "@luckystar7810"\n---\n');
    mkdirSync(join(root, 'docs/shared/assets'), { recursive: true });
    writeFileSync(join(root, 'docs/shared/assets/hf-index-notes.json'), JSON.stringify({ '069': { pr: 967 } }));

    const responses = new Map([
      ['https://huggingface.co/api/datasets/org/repo/tree/main?expand=true', [
        { type: 'directory', path: 'floor-000' },
        { type: 'directory', path: 'shared' },
        { type: 'directory', path: 'floor-069', lastCommit: { id: '9b663f356a934fee0d28d4eafea21700497869b8' } },
      ]],
      ['https://huggingface.co/api/datasets/org/repo/tree/main/floor-069?recursive=true', {
        body: [{ type: 'file', path: 'floor-069/models/a.glb', size: 1024 * 1024 }],
        link: '<https://huggingface.co/api/datasets/org/repo/tree/main/floor-069?recursive=true&cursor=next>; rel="next"',
      }],
      ['https://huggingface.co/api/datasets/org/repo/tree/main/floor-069?recursive=true&cursor=next', [
        { type: 'file', path: 'floor-069/models/b.glb', size: 2 * 1024 * 1024 },
      ]],
    ]);

    const rows = await collectRows({
      repo: 'org/repo',
      root,
      fetchImpl: async url => {
        const entry = responses.get(url);
        if (!entry) return new Response('not found', { status: 404 });
        if (Array.isArray(entry)) return Response.json(entry);
        return Response.json(entry.body, { headers: { link: entry.link } });
      },
    });

    assert.equal(rows.length, 1);
    assert.equal(rows[0].num, '069');
    assert.equal(rows[0].theme, '敗兵殿（Hall of Fallen Arms）');
    assert.equal(rows[0].content, '2 個 `.glb`（共 2 個檔案），約 3.0 MiB');
    assert.equal(rows[0].author, 'luckystar7810');
    assert.match(rows[0].status, /PR #967.*9b663f35.*待合併/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
