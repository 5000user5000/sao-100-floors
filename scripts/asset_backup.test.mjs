// 外置資產備份的測試（AI 協助撰寫）。不連網路，也不會真的發布。執行：node --test scripts/asset_backup.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { TAG, backupName, backupProblems, pack, published, readZip, upload } from './asset_backup.mjs';
import { NAME, fetchFiles } from './asset_manifest.mjs';

const sha = data => createHash('sha256').update(data).digest('hex');
const CONTENT = { 'models/a.glb': Buffer.from('glTF-a'), 'textures/b.webp': Buffer.alloc(70000, 7), 'empty.json': Buffer.from('{}') };
const manifestOf = (content, extra = {}) => ({ schema_version: 1, prefix: 'floor-015/', files: Object.fromEntries(Object.entries(content).map(([path, data]) => [path, { revision: 'a'.repeat(40), bytes: data.length, sha256: sha(data), license: 'CC-BY-SA-4.0', author: '甲', note: '說明', ...extra }])) });
const host = content => folder => fetchFiles(folder, ['https://assets.test/{revision}/{path}'], async url => {
  const data = content[decodeURIComponent(new URL(url).pathname).replace(/^\/a{40}\/floor-015\//, '')];
  return data ? new Response(data) : new Response('', { status: 404 });
});

function setup(t, manifest = manifestOf(CONTENT)) {
  const root = mkdtempSync(join(tmpdir(), 'backup-test-')), folder = join(root, 'src'), output = join(root, 'out');
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(folder);
  writeFileSync(join(folder, NAME), JSON.stringify(manifest));
  return { root, folder, output };
}

// 假的 gh：記住 Release 與檔案
function fakeGh({ corrupt = false } = {}) {
  const releases = [], calls = [];
  const run = (...args) => {
    calls.push(args.slice(0, 3).join(' '));
    if (args[0] === 'api') {
      const id = /releases\/(\d+)\/assets/.exec(args[2])?.[1];
      return (id ? releases[id].assets : releases.map(({ tag, draft }, i) => ({ id: i, tag, draft }))).map(x => JSON.stringify(x)).join('\n');
    }
    const [, action, tag, target] = args, release = releases.find(r => r.tag === tag);
    if (action === 'create') { assert.ok(args.includes('--latest=false')); releases.push({ tag, draft: false, assets: [] }); }
    if (action === 'upload') {
      const data = readFileSync(target);
      release.assets = release.assets.filter(a => a.name !== basename(target));
      release.assets.push({ name: basename(target), state: 'uploaded', size: data.length, digest: `sha256:${sha(corrupt ? 'x' : data)}` });
    }
    if (action === 'delete-asset') release.assets = release.assets.filter(a => a.name !== target);
    return '';
  };
  return { run, releases, calls };
}

test('備份檔包含清單與全部檔案，路徑與資產倉相同，重複打包結果完全一樣', async t => {
  const { folder, output, root } = setup(t);
  const file = await pack(folder, output, host(CONTENT)), files = readZip(readFileSync(file));
  assert.match(basename(file), /^floor-015_[0-9a-f]{12}\.zip$/);
  assert.deepEqual([...files.keys()].sort(), [NAME, ...Object.keys(CONTENT)].map(p => `floor-015/${p}`).sort());
  for (const [path, data] of Object.entries(CONTENT)) assert.deepEqual(Buffer.from(files.get(`floor-015/${path}`)), data);
  assert.deepEqual(readFileSync(await pack(folder, join(root, 'again'), host(CONTENT))), readFileSync(file));
  assert.deepEqual(backupProblems(file), []);
});

test('一般的解壓縮工具能打開', async t => {
  const python = ['python3', 'python'].find(name => spawnSync(name, ['-c', '']).status === 0);
  if (!python) return t.skip('沒有 Python');
  const { folder, output, root } = setup(t), file = await pack(folder, output, host(CONTENT)), out = join(root, 'unzipped');
  assert.equal(spawnSync(python, ['-m', 'zipfile', '-t', file]).status, 0);
  assert.equal(spawnSync(python, ['-m', 'zipfile', '-e', file, out]).status, 0);
  for (const [path, data] of Object.entries(CONTENT)) assert.deepEqual(readFileSync(join(out, 'floor-015', path)), data);
});

test('資產倉缺檔或內容不對時，不留下備份檔', async t => {
  const { folder, output } = setup(t);
  await assert.rejects(pack(folder, output, host({ ...CONTENT, 'models/a.glb': undefined })), /1 個檔案無法從資產倉取得/);
  await assert.rejects(pack(folder, output, host({ ...CONTENT, 'models/a.glb': Buffer.from('glTF-x') })), /內容與清單不一致/);
  assert.deepEqual(existsSync(output) ? readdirSync(output) : [], []);
});

test('核對能抓到損壞、沒下載完與改過檔名的備份', async t => {
  const { folder, output, root } = setup(t), file = await pack(folder, output, host(CONTENT)), data = readFileSync(file);
  const save = (name, bytes) => { const path = join(root, name, basename(file)); mkdirSync(dirname(path)); writeFileSync(path, bytes); return path; };
  const broken = Buffer.from(data); broken[data.indexOf(Buffer.alloc(100, 7)) + 50] ^= 1;
  assert.match(backupProblems(save('broken', broken)).join(), /textures\/b\.webp 的內容與清單不一致/);
  assert.match(backupProblems(save('half', data.subarray(0, 5000))).join(), /不是完整的備份檔/);
  const renamed = join(root, 'floor-015_000000000000.zip'); writeFileSync(renamed, data);
  assert.match(backupProblems(renamed).join(), /檔名應該是/);
});

test('素材、作者或授權改變才重新備份；說明與 revision 不影響', () => {
  const name = backupName(manifestOf(CONTENT));
  assert.equal(backupName(manifestOf(CONTENT, { note: '別的', revision: 'b'.repeat(40) })), name);
  for (const extra of [{ author: '乙' }, { license: 'MIT' }, { sha256: 'c'.repeat(64) }]) assert.notEqual(backupName(manifestOf(CONTENT, extra)), name);
  assert.match(backupName({ ...manifestOf(CONTENT), prefix: 'shared/models/' }), /^shared\.models_/);
});

test('上傳到當月的 Release，核對雜湊；下次就認得已備份', async t => {
  const { folder, output } = setup(t), file = await pack(folder, output, host(CONTENT)), { run, releases } = fakeGh();
  const { tags, found } = published(run);
  assert.equal(found.size, 0);
  assert.equal(upload(file, { tags, month: '2026-12', run }), `${TAG}2026-12`);
  upload(file, { tags, month: '2026-12', run });
  assert.equal(releases.length, 1);
  assert.equal(published(run).found.get(basename(file)).tag, `${TAG}2026-12`);
});

test('上傳後內容不符就移除並報錯；上傳到一半的檔案與其他 Release 不算備份', async t => {
  const { folder, output } = setup(t), file = await pack(folder, output, host(CONTENT)), name = basename(file), { run, releases } = fakeGh({ corrupt: true });
  assert.throws(() => upload(file, { tags: published(run).tags, month: '2026-12', run }), /上傳後核對失敗/);
  assert.deepEqual(releases[0].assets, []);
  releases[0].assets.push({ name, state: 'starter' });
  releases.push({ tag: 'v0.28.0', draft: false, assets: [{ name, state: 'uploaded' }] });
  assert.equal(published(run).found.size, 0);
});

test('換月後，先前 Release 裡的備份仍然認得，不會重做', async t => {
  const { folder, output } = setup(t), file = await pack(folder, output, host(CONTENT)), { run, releases } = fakeGh();
  releases.push({ tag: `${TAG}2026`, draft: false, assets: [{ name: 'old.zip', state: 'uploaded' }] }); // 改成每月之前的標籤
  assert.match(upload(file, { tags: published(run).tags, run }), /^asset-backup-\d{4}-\d{2}$/);
  assert.deepEqual([...published(run).found.keys()].sort(), [basename(file), 'old.zip'].sort());
});
