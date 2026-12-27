// 外置資產備份的測試（AI 協助撰寫）。不連網路，也不會真的發布。執行：node --test scripts/asset_backup.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { TAG, backupName, backupProblems, locate, pack, publish, readZip, releases, remaining, restore, restoreProblem, upload, writeIndex } from './asset_backup.mjs';
import { NAME, fetchFiles } from './asset_manifest.mjs';

const sha = data => createHash('sha256').update(data).digest('hex');
const CONTENT = { 'models/a.glb': Buffer.from('glTF-a'), 'textures/b.webp': Buffer.alloc(70000, 7), 'empty.json': Buffer.from('{}') };
const manifestOf = (content, extra = {}) => ({ schema_version: 1, prefix: 'floor-015/', files: Object.fromEntries(Object.entries(content).map(([path, data]) => [path, { revision: 'a'.repeat(40), bytes: data.length, sha256: sha(data), license: 'CC-BY-SA-4.0', author: '甲', note: '說明', ...extra }])) });
// 假的資產倉
const hosted = content => folder => fetchFiles(folder, ['https://assets.test/{revision}/{path}'], async url => {
  const data = content[decodeURIComponent(new URL(url).pathname).replace(/^\/a{40}\/floor-015\//, '')];
  return data ? new Response(data) : new Response('', { status: 404 });
});
const temp = t => { const root = mkdtempSync(join(tmpdir(), 'backup-test-')); t.after(() => rmSync(root, { recursive: true, force: true })); return root; };

// 假的 Releases：記住上傳的檔案，也記錄下載了什麼
function fakeReleases() {
  const store = new Map(), downloads = [];
  let clock = 0;
  const put = (name, data, tag = 'asset-backup-test') => store.set(name, { tag, name, data, at: String(clock++).padStart(5, '0') });
  const read = url => { downloads.push(url); return store.get(url).data; };
  return {
    store, downloads, put,
    send: async (files, tag) => files.forEach(file => put(basename(file), readFileSync(file), tag)),
    list: () => [...store.values()].filter(({ name }) => name.endsWith('.zip')).map(({ tag, name, data, at }) => ({ tag, name, at, url: name, digest: `sha256:${sha(data)}`, index: store.has(name.replace('.zip', '.json')) ? name.replace('.zip', '.json') : null })).sort((a, b) => (a.at < b.at ? 1 : -1)),
    host: { json: async url => JSON.parse(read(url)), data: async url => read(url) },
  };
}
const backup = (fake, content, day, extra) => publish(manifestOf(content, extra), fake.list(), fake.host, { send: fake.send, day, fetcher: hosted(content) });

test('備份檔包含清單與全部檔案，路徑與資產倉相同，重複打包結果完全一樣', async t => {
  const root = temp(t), manifest = manifestOf(CONTENT), options = { day: '2026-12-26', fetcher: hosted(CONTENT) };
  const file = await pack(manifest, join(root, 'out'), options), files = readZip(readFileSync(file));
  assert.match(basename(file), /^floor-015_20261226_[0-9a-f]{12}\.zip$/);
  assert.deepEqual([...files.keys()].sort(), [NAME, ...Object.keys(CONTENT)].map(p => `floor-015/${p}`).sort());
  for (const [path, data] of Object.entries(CONTENT)) assert.deepEqual(Buffer.from(files.get(`floor-015/${path}`)), data);
  assert.deepEqual(readFileSync(await pack(manifest, join(root, 'again'), options)), readFileSync(file));
  assert.deepEqual(backupProblems(file), []);
});

test('一般的解壓縮工具能打開', async t => {
  const python = ['python3', 'python', 'py'].find(name => spawnSync(name, ['-c', '']).status === 0);
  if (!python) return t.skip('沒有 Python');
  const root = temp(t), file = await pack(manifestOf(CONTENT), root, { fetcher: hosted(CONTENT) }), out = join(root, 'unzipped');
  assert.equal(spawnSync(python, ['-m', 'zipfile', '-t', file]).status, 0);
  assert.equal(spawnSync(python, ['-m', 'zipfile', '-e', file, out]).status, 0);
  for (const [path, data] of Object.entries(CONTENT)) assert.deepEqual(readFileSync(join(out, 'floor-015', path)), data);
});

test('資產倉缺檔或內容不對時，不留下備份檔', async t => {
  const output = join(temp(t), 'out'), attempt = change => pack(manifestOf(CONTENT), output, { fetcher: hosted({ ...CONTENT, 'models/a.glb': change }) });
  await assert.rejects(attempt(undefined), /1 個檔案無法從資產倉取得/);
  await assert.rejects(attempt(Buffer.from('glTF-x')), /內容與清單不一致/);
  assert.deepEqual(existsSync(output) ? readdirSync(output) : [], []);
});

test('核對能抓到損壞、沒下載完與改過檔名的備份；最早沒有日期的檔名也認得', async t => {
  const root = temp(t), file = await pack(manifestOf(CONTENT), root, { fetcher: hosted(CONTENT) }), data = readFileSync(file);
  const save = (folder, name, bytes) => { const path = join(root, folder, name); mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, bytes); return path; };
  const broken = Buffer.from(data); broken[data.indexOf(Buffer.alloc(100, 7)) + 50] ^= 1;
  assert.match(backupProblems(save('broken', basename(file), broken)).join(), /textures\/b\.webp 的內容與清單不一致/);
  assert.match(backupProblems(save('half', basename(file), data.subarray(0, 5000))).join(), /不是完整的備份檔/);
  assert.match(backupProblems(save('renamed', 'floor-015_000000000000.zip', data)).join(), /檔名與內容不符/);
  assert.match(backupProblems(save('renamed', basename(file).replace('015', '016'), data)).join(), /檔名與內容不符/);
  assert.deepEqual(backupProblems(save('early', basename(file).replace(/_\d{8}_/, '_'), data)), []);
});

test('每個內容只備份一次：沒變就略過，之後只打包新內容，改回舊內容不必重存', async t => {
  const fake = fakeReleases();
  assert.equal((await backup(fake, CONTENT, '2026-12-26')).count, 3);
  assert.equal(await backup(fake, CONTENT, '2026-12-27'), null);
  assert.equal(await backup(fake, CONTENT, '2026-12-27', { author: '乙', revision: 'a'.repeat(40) }), null);
  const next = { ...CONTENT, 'models/a.glb': Buffer.from('glTF-2'), 'models/copy.glb': Buffer.from('glTF-2'), 'models/moved.webp': CONTENT['textures/b.webp'] };
  const second = await backup(fake, next, '2027-01-02');
  assert.equal(second.count, 1); // 搬了位置或重複的檔案，內容都已經有了
  assert.deepEqual([...readZip(fake.store.get(second.zip).data).keys()], [`floor-015/${NAME}`, 'floor-015/models/a.glb']);
  assert.equal(fake.store.get(second.zip).tag, `${TAG}2027-01`);
  assert.equal(await backup(fake, CONTENT, '2027-01-03'), null);
  assert.deepEqual(Object.keys(remaining(manifestOf(next)).files), ['empty.json', 'models/a.glb', 'textures/b.webp'].filter(Boolean).map(p => (p === 'textures/b.webp' ? 'models/moved.webp' : p)));
});

test('從好幾份備份還原：目前與以前的版本都行，只下載需要的，不覆蓋已有的檔案', async t => {
  const fake = fakeReleases(), root = temp(t), next = { ...CONTENT, 'models/a.glb': Buffer.from('glTF-2'), 'models/copy.glb': Buffer.from('glTF-2') };
  await backup(fake, CONTENT, '2026-12-26'); await backup(fake, next, '2026-12-28');
  for (const [name, content] of [['now', next], ['before', CONTENT]]) {
    const result = await restore(manifestOf(content), join(root, name), fake.list(), fake.host);
    assert.deepEqual([result.restored.length, result.failed, result.zips], [Object.keys(content).length, [], name === 'now' ? 2 : 1]);
    for (const [path, data] of Object.entries(content)) assert.deepEqual(readFileSync(join(root, name, path)), data);
  }
  assert.equal(restoreProblem(await restore(manifestOf(next), join(root, 'now'), fake.list(), fake.host)), null);
  writeFileSync(join(root, 'now/models/a.glb'), 'mine'); rmSync(join(root, 'now/models/copy.glb'));
  const again = await restore(manifestOf(next), join(root, 'now'), fake.list(), fake.host);
  assert.deepEqual([again.edited, again.restored, again.zips], [['models/a.glb'], ['models/copy.glb'], 1]);
  assert.equal(readFileSync(join(root, 'now/models/a.glb'), 'utf8'), 'mine');
  assert.match(restoreProblem(again), /1 個既有檔案與清單不符[^]*models\/a\.glb/); // 有舊檔混在裡面，不能算還原成功
});

test('備份損壞、被換掉或根本沒有時，說明哪些檔案無法還原，不寫入壞檔', async t => {
  const fake = fakeReleases(), root = temp(t), { zip } = await backup(fake, CONTENT, '2026-12-26'), manifest = manifestOf(CONTENT);
  const zips = fake.list(), saved = fake.store.get(zip).data;
  fake.store.get(zip).data = saved.subarray(0, 900);
  const cut = await restore(manifest, join(root, 'cut'), zips, fake.host);
  assert.match(cut.failed.join(), /下載的內容不完整/);
  assert.match(restoreProblem(cut), /3 個檔案無法還原/);
  assert.equal(existsSync(join(root, 'cut')), false);
  assert.equal((await locate(manifest, fake.list(), fake.host)).missing.size, 3); // 換過的 zip 不算備份
  assert.match((await restore(manifest, join(root, 'none'), [], fake.host)).failed.join(), /沒有備份/);
});

test('沒有索引的舊備份：核對後補上索引，不重新打包；壞掉的才重新備份', async t => {
  const root = temp(t), file = await pack(manifestOf(CONTENT), root, { fetcher: hosted(CONTENT) }), early = basename(file).replace(/_\d{8}_/, '_');
  const fake = fakeReleases();
  fake.put(early, readFileSync(file), `${TAG}2026`);
  assert.equal(await backup(fake, CONTENT, '2026-12-27'), null);
  assert.deepEqual([...fake.store.keys()], [early, early.replace('.zip', '.json')]);
  assert.equal(fake.store.get(early.replace('.zip', '.json')).tag, `${TAG}2026`);
  assert.equal((await locate(manifestOf(CONTENT), fake.list(), fake.host)).missing.size, 0);
  const bad = fakeReleases();
  bad.put(early, readFileSync(file).subarray(0, 900));
  assert.equal((await backup(bad, CONTENT, '2026-12-27')).count, 3);
});

test('從新的備份開始找，全部找到就不再下載索引；別層的不看', async t => {
  const fake = fakeReleases();
  for (let i = 0; i < 4; i++) await backup(fake, { 'a.glb': Buffer.from(`v${i}`) }, `2026-12-2${i}`);
  fake.put('floor-016_x.zip', Buffer.from('x')); fake.put('floor-016_x.json', '{}');
  fake.downloads.length = 0;
  await locate(manifestOf({ 'a.glb': Buffer.from('v3') }), fake.list(), fake.host);
  assert.equal(fake.downloads.length, 1);
});

test('讀取 Releases：翻頁，略過其他 Release、草稿與沒傳完的檔案，新的在前', async () => {
  const asset = (name, at, state = 'uploaded') => ({ name, state, size: 1, digest: 'sha256:x', browser_download_url: `dl/${name}`, created_at: at });
  const pages = { releases: [{ id: 1, tag_name: 'v0.28.0' }, { id: 2, tag_name: `${TAG}2026` }, { id: 3, tag_name: `${TAG}2026-12`, draft: true }, { id: 4, tag_name: `${TAG}2027-01` }],
    'releases/2/assets': [asset('f_a.zip', '1'), asset('f_a.json', '1')], 'releases/4/assets': [...Array.from({ length: 99 }, (_, i) => asset(`n${i}.txt`, '2')), asset('f_b.zip', '3'), asset('f_c.zip', '4', 'starter')] };
  const zips = await releases(async url => { const [, path, page] = /repos\/[^/]+\/[^/]+\/(.+)\?per_page=100&page=(\d+)/.exec(url); return Response.json(pages[path].slice((page - 1) * 100, page * 100)); }).list();
  assert.deepEqual(zips.map(({ name, index }) => [name, index]), [['f_b.zip', null], ['f_a.zip', 'dl/f_a.json']]);
  await assert.rejects(releases(async () => new Response('', { status: 403 })).list(), /HTTP 403[^]*GH_TOKEN/);
});

test('上傳：需要時建立當月的 Release，列表還沒更新也能繼續；內容不符就移除並報錯，不會留下索引', async t => {
  const root = temp(t), zip = await pack(manifestOf(CONTENT), root, { fetcher: hosted(CONTENT) }), index = writeIndex(zip);
  const gh = (corrupt, listed = true) => {
    const all = [], run = (...args) => {
      if (args[0] === 'api' && args.includes('-f')) {
        const tag = args.find(arg => arg.startsWith('tag_name=')).slice(9);
        assert.ok(args.includes('make_latest=false') && args.includes('prerelease=true') && !all.some(r => r.tag === tag));
        return `${all.push({ tag, assets: [] }) - 1}\n`;
      }
      if (args[0] === 'api' && !listed && !args[2].includes('/assets')) return '';
      if (args[0] === 'api') { const id = /releases\/(\d+)\/assets/.exec(args[2])?.[1]; return (id ? all[id].assets : all.map(({ tag }, id) => ({ id, tag }))).map(x => JSON.stringify(x)).join('\n'); }
      const [, action, tag, target] = args, release = all.find(r => r.tag === tag);
      if (action === 'upload') release.assets.push({ name: basename(target), state: 'uploaded', digest: `sha256:${sha(corrupt ? 'x' : readFileSync(target))}` });
      if (action === 'delete-asset') release.assets = release.assets.filter(a => a.name !== target);
      return '';
    };
    return { all, run };
  };
  const good = gh(false);
  upload([zip, index], `${TAG}2026-12`, good.run, new Map()); upload([zip], `${TAG}2027-01`, good.run, new Map()); upload([index], `${TAG}2027-01`, good.run, new Map());
  assert.deepEqual(good.all.map(({ tag, assets }) => [tag, assets.length]), [[`${TAG}2026-12`, 2], [`${TAG}2027-01`, 2]]);
  const late = gh(false, false), ids = new Map(); // 剛建好的 Release 還沒出現在列表裡，同一次執行接著備份別層
  upload([zip], `${TAG}2027-02`, late.run, ids); upload([index], `${TAG}2027-02`, late.run, ids);
  assert.deepEqual(late.all.map(({ tag, assets }) => [tag, assets.length]), [[`${TAG}2027-02`, 2]]);
  const bad = gh(true);
  assert.throws(() => upload([zip, index], `${TAG}2026-12`, bad.run, new Map()), /上傳後核對失敗/);
  assert.deepEqual(bad.all[0].assets, []);
});
