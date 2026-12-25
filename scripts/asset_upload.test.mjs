// 素材上傳的測試（AI 協助撰寫）。使用假的資產倉，不連網路，也不會真的上傳。執行：node --test scripts/asset_upload.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hub, upload } from './asset_upload.mjs';
import { NAME } from './asset_manifest.mjs';

const hash = (kind, data) => createHash(kind).update(data).digest('hex');
const mine = { author: '甲', license: 'CC-BY-SA-4.0', yes: true };

function setup(t) {
  const root = mkdtempSync(join(tmpdir(), 'upload-test-')), folder = join(root, 'docs/demos/floor-000');
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(folder, 'models'), { recursive: true });
  execFileSync('git', ['init', '-q', root]);
  const write = (name, text) => writeFileSync(join(folder, name), text);
  const saved = () => (existsSync(join(folder, NAME)) ? JSON.parse(readFileSync(join(folder, NAME), 'utf8')).files : null);
  return { root, folder, write, saved, git: (...args) => execFileSync('git', ['-C', root, ...args]) };
}

// 假的資產倉。.glb 當作大檔（有 SHA-256），其他當作小檔（只有 Git 雜湊）
function fakeHub({ canWrite = true } = {}) {
  const revisions = new Map([['0'.repeat(39) + '1', {}]]), pulls = new Map(), jobs = [], lines = [];
  let main = [...revisions.keys()][0];
  const next = content => { const id = hash('sha1', JSON.stringify([revisions.size, Object.keys(content)])); revisions.set(id, content); return id; };
  const describe = (path, text) => ({ type: 'file', path, oid: hash('sha1', `blob ${Buffer.byteLength(text)}\0${text}`), ...(path.endsWith('.glb') && { lfs: { oid: hash('sha256', text) } }) });
  const host = {
    head: async () => main,
    files: async (revision, paths) => { const content = revisions.get(revision) ?? pulls.get(Number(revision.split('/')[2])) ?? {}; return new Map(paths.filter(p => p in content).map(p => [p, describe(p, content[p])])); },
    openPulls: async () => [...pulls.keys()],
  };
  const hubState = {
    jobs, lines, pulls,
    change: files => { main = next({ ...revisions.get(main), ...files }); },
    merge: num => { hubState.change(pulls.get(num)); pulls.delete(num); },
    tools: { host, log: line => lines.push(line), confirm: async () => assert.fail('不該詢問'), send: job => {
      jobs.push(job);
      assert.equal(job.parent, main);
      const files = Object.fromEntries(job.files.map(([path, local]) => [path, readFileSync(local, 'utf8')]));
      if (canWrite && !job.pr) { hubState.change(files); return { revision: main }; }
      const num = jobs.length; pulls.set(num, files); return { pr: `https://hf.test/discussions/${num}` };
    } },
  };
  return hubState;
}

test('有寫入權限：一次上傳並登記；沒變就不重傳；改過只傳改過的，並沿用作者與授權', async t => {
  const { folder, write, saved } = setup(t), hf = fakeHub();
  write('models/a.glb', 'aa'); write('models/b.glb', 'bbb'); write('models/b.bin', 'x'); write('game.js', 'x');
  const first = await upload(folder, { ...mine, note: '城堡' }, hf.tools);
  assert.deepEqual([first.state, Object.keys(saved())], ['done', ['models/a.glb', 'models/b.glb']]);
  assert.equal(saved()['models/a.glb'].revision, first.revision);
  assert.deepEqual(hf.jobs[0].files.map(([path]) => path), ['floor-000/models/a.glb', 'floor-000/models/b.glb']);
  assert.equal(hf.jobs[0].message, 'floor-000: 新增 2 個檔案');

  assert.equal((await upload(folder, mine, hf.tools)).state, 'none');
  write('models/a.glb', 'aaaa');
  const second = await upload(folder, { yes: true }, hf.tools), { 'models/a.glb': a, 'models/b.glb': b } = saved();
  assert.deepEqual(hf.jobs[1].files.map(([path]) => path), ['floor-000/models/a.glb']);
  assert.deepEqual([a.revision, a.author, a.note, a.bytes, b.revision], [second.revision, '甲', '城堡', 4, first.revision]);
  assert.equal(hf.jobs.length, 2);
});

test('沒有權限：開 PR，等待時重跑不會重複開，合併後重跑自動登記', async t => {
  const { folder, write, saved } = setup(t), hf = fakeHub({ canWrite: false });
  write('models/a.glb', 'aa');
  assert.equal((await upload(folder, mine, hf.tools)).state, 'waiting');
  assert.equal(saved(), null);
  assert.equal((await upload(folder, mine, hf.tools)).state, 'waiting');
  assert.equal(hf.jobs.length, 1);
  hf.merge(1);
  assert.equal((await upload(folder, mine, hf.tools)).state, 'done');
  assert.equal(hf.jobs.length, 1);
  assert.equal(saved()['models/a.glb'].author, '甲');
});

test('部分檔案還在等合併時，全部都先不登記', async t => {
  const { folder, write, saved } = setup(t), hf = fakeHub();
  write('models/a.glb', 'aa');
  await upload(folder, { ...mine, pr: true }, hf.tools);
  write('models/b.glb', 'bb');
  assert.equal((await upload(folder, mine, hf.tools)).state, 'waiting');
  assert.deepEqual(hf.jobs[1].files.map(([path]) => path), ['floor-000/models/b.glb']);
  assert.equal(saved(), null);
});

test('資產倉的同名檔案不是清單那一版就停下，大檔小檔都一樣；--replace 才取代', async t => {
  for (const name of ['models/a.glb', 'models/a.bin']) {
    const { folder, write } = setup(t), hf = fakeHub(), options = { ...mine, paths: [name] };
    write(name, 'mine');
    hf.change({ [`floor-000/${name}`]: 'someone else' });
    await assert.rejects(upload(folder, options, hf.tools), /已有同名、但內容不同的檔案/);
    assert.equal((await upload(folder, { ...options, replace: true }, hf.tools)).state, 'done');
    write(name, 'mine, improved');
    assert.equal((await upload(folder, options, hf.tools)).state, 'done');
    hf.change({ [`floor-000/${name}`]: 'newer from someone' });
    write(name, 'mine, again');
    await assert.rejects(upload(folder, options, hf.tools), /已有同名、但內容不同的檔案/);
    assert.equal(hf.jobs.length, 2);
  }
});

test('缺作者、檔名不合規則、換作者，都在上傳前停下', async t => {
  const { folder, write } = setup(t), hf = fakeHub();
  write('models/a.glb', 'aa');
  await assert.rejects(upload(folder, { yes: true }, hf.tools), /--author 與 --license：\n {2}models\/a\.glb/);
  await upload(folder, mine, hf.tools);
  write('models/a.glb', 'other');
  await assert.rejects(upload(folder, { ...mine, author: '乙' }, hf.tools), /已登記在別的作者[^]*models\/a\.glb　甲[^]*不加 --author/);
  write('models/城堡.glb', 'x');
  await assert.rejects(upload(folder, mine, hf.tools), /路徑只能用英文/);
  assert.equal(hf.jobs.length, 1);
});

test('試跑與取消都不上傳、不改檔案', async t => {
  const { folder, write, saved } = setup(t), hf = fakeHub();
  write('models/a.glb', 'aa');
  assert.deepEqual(await upload(folder, { ...mine, dryRun: true }, hf.tools), { state: 'plan', files: ['models/a.glb'] });
  let question;
  const result = await upload(folder, { ...mine, yes: false }, { ...hf.tools, confirm: async text => { question = text; return false; } });
  assert.match(question, /上傳這 1 個檔案.*無法從歷史中刪除/);
  assert.deepEqual([result.state, hf.jobs.length, saved()], ['cancelled', 0, null]);
});

test('主倉已有的檔案要指名才處理，忽略清單裡的不處理，並提醒哪些不要提交', async t => {
  const { folder, root, write, git } = setup(t), hf = fakeHub();
  write('models/old.glb', 'old'); git('add', '-A');
  writeFileSync(join(root, '.gitignore'), 'skip.glb\n');
  write('models/new.glb', 'new'); write('models/skip.glb', 'skip');
  assert.deepEqual((await upload(folder, mine, hf.tools)).files, ['models/new.glb']);
  assert.match(hf.lines.join('\n'), /請不要把這 1 個素材加入 Git/);
  assert.deepEqual((await upload(folder, { ...mine, paths: ['models\\'] }, hf.tools)).files, ['models/old.glb']);
  assert.match(hf.lines.join('\n'), /1 個素材目前還在主倉/);
  await assert.rejects(upload(folder, { ...mine, paths: ['models/nope.glb'] }, hf.tools), /找不到 models\/nope\.glb/);
});

test('上傳後的內容不符就不登記', async t => {
  const { folder, write, saved } = setup(t), hf = fakeHub(), { send } = hf.tools;
  write('models/a.glb', 'aa');
  await assert.rejects(upload(folder, mine, { ...hf.tools, send: job => { write('models/a.glb', 'edited'); return send(job); } }), /上傳後核對不一致/);
  assert.equal(saved(), null);
});

test('讀取資產倉：分批查詢、翻頁，出錯時說明', async () => {
  const seen = [], paths = Array.from({ length: 450 }, (_, i) => `f/${i}.glb`);
  const host = hub(async (url, init) => {
    seen.push(url);
    if (url.includes('paths-info')) return Response.json(JSON.parse(init.body).paths.map(path => ({ type: 'file', path })));
    if (url.includes('discussions')) return Response.json({ count: 3, discussions: url.endsWith('p=0') ? [{ num: 5 }, { num: 4 }] : [{ num: 2 }] });
    return new Response('', { status: 503 });
  });
  assert.equal((await host.files('refs/pr/7', paths)).size, 450);
  assert.ok(seen[0].endsWith('/paths-info/refs%2Fpr%2F7'));
  assert.equal(seen.length, 3);
  assert.deepEqual(await host.openPulls(), [5, 4, 2]);
  await assert.rejects(host.head(), /HTTP 503/);
});

test('沒有寫入權限（403）才改開 PR，其他錯誤照實回報', t => {
  const python = ['python3', 'python'].find(name => spawnSync(name, ['-c', '']).status === 0);
  if (!python) return t.skip('沒有 Python');
  const code = `
import json, types
from hf_commit import commit
def run(status, pr=False):
    calls = []
    class Api:
        def create_commit(self, **k):
            calls.append([k["create_pr"], k["parent_commit"], k["repo_type"]])
            if not k["create_pr"] and status:
                e = Exception("no"); e.response = types.SimpleNamespace(status_code=status); raise e
            return types.SimpleNamespace(oid="abc", pr_url="url")
    job = dict(repo="r", files=[["a", "b"]], message="m", description="d", parent="p", pr=pr)
    try: result = commit(job, Api(), lambda **k: k)
    except Exception as e: result = str(e)
    return [result, calls]
print(json.dumps([run(None), run(403), run(412), run(None, True)]))`;
  const { stdout, stderr } = spawnSync(python, ['-B', '-c', code], { cwd: fileURLToPath(new URL('.', import.meta.url)), encoding: 'utf8' });
  assert.equal(stderr, '');
  const direct = [false, 'p', 'dataset'], pull = [true, 'p', 'dataset'];
  assert.deepEqual(JSON.parse(stdout), [[{ revision: 'abc' }, [direct]], [{ pr: 'url' }, [direct, pull]], ['no', [direct]], [{ pr: 'url' }, [pull]]]);
});
