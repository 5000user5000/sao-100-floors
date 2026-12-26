// 素材上傳的測試（AI 協助撰寫）。使用假的資產倉，不連網路，也不會真的上傳。執行：node --test scripts/asset_upload.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { commit, hub, upload } from './asset_upload.mjs';
import { NAME } from './asset_manifest.mjs';

const hash = (kind, data) => createHash(kind).update(data).digest('hex');
const python = ['python3', 'python', 'py'].find(name => spawnSync(name, ['-c', '']).status === 0);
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
  const describe = (path, text, own) => ({ type: 'file', path, lastCommit: { id: own ? 'own' : 'base' }, oid: hash('sha1', `blob ${Buffer.byteLength(text)}\0${text}`), ...(path.endsWith('.glb') && { lfs: { oid: hash('sha256', text) } }) });
  const host = {
    head: async () => main,
    files: async (revision, paths) => { 
      const own = pulls.get(Number(revision.split('/')[2])), content = own ? { ...own.base, ...own.files } : revisions.get(revision) ?? {}; // PR 也看得到開啟當時 main 的全部檔案
      return new Map(paths.filter(p => p in content).map(p => [p, describe(p, content[p], own && p in own.files)]));
    },
    pullCommits: async () => new Set(['own']),
    openPulls: async () => [...pulls.keys()],
  };
  const hubState = {
    jobs, lines, pulls,
    openPull: files => { const num = 100 + pulls.size; pulls.set(num, { base: revisions.get(main), files }); return num; },
    change: files => { main = next({ ...revisions.get(main), ...files }); },
    merge: num => { hubState.change(pulls.get(num).files); pulls.delete(num); },
    tools: { host, log: line => lines.push(line), confirm: async () => assert.fail('不該詢問'), send: job => {
      jobs.push(job);
      const files = Object.fromEntries(job.files.map(([path, local]) => [path, readFileSync(local, 'utf8')]));
      if (job.revision) { Object.assign(pulls.get(Number(job.revision.split('/')[2])).files, files); return { pr: job.revision }; }
      if (canWrite && !job.pr && job.parent !== main) throw Object.assign(new Error('有別人更新'), { moved: true });
      if (canWrite && !job.pr) { hubState.change(files); return { revision: main }; }
      const num = jobs.length; pulls.set(num, { base: revisions.get(main), files }); return { pr: `https://hf.test/discussions/${num}` };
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
  if (!python) return t.skip('沒有 Python');
  const code = `
import json, types
from hf_commit import commit
def run(status, pr=False):
    calls = []
    class Api:
        def create_commit(self, **k):
            assert k["revision"] is None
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

test('別人更新了其他檔案就自動重試；動到同一個檔案才停下；一直被搶先就放棄', async t => {
  const { folder, write, saved } = setup(t), hf = fakeHub(), { send } = hf.tools;
  const raced = (times, files) => ({ ...hf.tools, send: job => { if (times-- > 0) hf.change(files(times)); return send(job); } });
  write('models/a.glb', 'aa');
  const first = await upload(folder, mine, raced(2, n => ({ 'floor-001/x.glb': `x${n}` })));
  assert.deepEqual([first.state, hf.jobs.length, saved()['models/a.glb'].revision], ['done', 3, first.revision]);
  write('models/a.glb', 'aaa');
  await assert.rejects(upload(folder, mine, raced(1, () => ({ 'floor-000/models/a.glb': 'theirs' }))), /已有同名、但內容不同的檔案/);
  write('models/b.glb', 'b');
  await assert.rejects(upload(folder, { ...mine, paths: ['models/b.glb'] }, raced(99, n => ({ 'floor-001/x.glb': `y${n}` }))), /有別人更新/);
  assert.equal(saved()['models/b.glb'], undefined);
});

test('檔案很多時分批上傳，中斷後接著傳，全部完成才一起登記；PR 只開一個', async t => {
  for (const pr of [false, true]) {
    const { folder, write, saved } = setup(t), hf = fakeHub(), { send } = hf.tools;
    for (let i = 0; i < 230; i++) write(`models/${i}.glb`, `m${i}`);
    if (!pr) {
      await assert.rejects(upload(folder, mine, { ...hf.tools, send: job => { if (hf.jobs.length === 1) throw new Error('斷線'); return send(job); } }), /斷線/);
      assert.equal(saved(), null);
    }
    const result = await upload(folder, { ...mine, pr }, hf.tools);
    assert.deepEqual(hf.jobs.map(({ files }) => files.length), [100, 100, 30]);
    if (pr) { assert.deepEqual([result.state, result.url.length, hf.pulls.size, result.files.length], ['waiting', 1, 1, 230]); continue; }
    assert.deepEqual([...new Set(Object.values(saved()).map(({ revision }) => revision))], [result.revision]);
    assert.equal(Object.keys(saved()).length, 230);
  }
});

test('別人的 PR 只是帶著舊檔案時，不當成正在等合併', async t => {
  const { folder, write } = setup(t), hf = fakeHub(), options = { ...mine, paths: ['models/a.glb'] };
  write('models/a.glb', 'v1'); await upload(folder, options, hf.tools);
  hf.openPull({ 'floor-020/x.glb': 'x' });
  write('models/a.glb', 'v2'); await upload(folder, options, hf.tools);
  write('models/a.glb', 'v1');
  assert.equal((await upload(folder, options, hf.tools)).state, 'done');
});

test('確認期間改過就不上傳；上傳後才改的，登記的仍是上傳的那一版', async t => {
  for (const name of ['models/a.glb', 'models/a.bin']) {
    const { folder, write, saved } = setup(t), hf = fakeHub(), { send } = hf.tools, options = { ...mine, paths: [name] };
    write(name, 'aa');
    await assert.rejects(upload(folder, { ...options, yes: false }, { ...hf.tools, confirm: async () => { write(name, 'edited'); return true; } }), /確認期間檔案又改過/);
    assert.deepEqual([hf.jobs.length, saved()], [0, null]);
    write(name, 'aa');
    await upload(folder, options, { ...hf.tools, send: async job => { const result = await send(job); write(name, 'edited'); return result; } });
    assert.equal(saved()[name].sha256, hash('sha256', 'aa'));
    assert.match(hf.lines.join('\n'), /上傳後又改過/);
    assert.equal((await upload(folder, options, hf.tools)).state, 'done');
    assert.equal(saved()[name].sha256, hash('sha256', 'edited'));
  }
});

test('本機停在舊版或舊檔名的檔案不會傳回去蓋掉新版；指名才處理', async t => {
  const { folder, write, saved, git } = setup(t), hf = fakeHub();
  const record = () => { git('add', '--', `docs/demos/floor-000/${NAME}`); git('-c', 'user.name=t', '-c', 'user.email=t@t.test', 'commit', '-qm', 'x'); };
  write('models/a.glb', 'v1'); write('models/old-name.glb', 'n1');
  await upload(folder, mine, hf.tools); record();
  write('models/a.glb', 'v2');
  await upload(folder, mine, hf.tools);
  const manifest = JSON.parse(readFileSync(join(folder, NAME), 'utf8'));
  delete manifest.files['models/old-name.glb'];
  write(NAME, JSON.stringify(manifest)); record();
  write('models/a.glb', 'v1'); // 同事的電腦：拉了新清單，但檔案還是舊的
  assert.equal((await upload(folder, mine, hf.tools)).state, 'none');
  assert.match(hf.lines.join('\n'), /停在舊版[^]*a\.glb[^]*--fetch[^]*改名或移除[^]*old-name\.glb/);
  assert.equal((await upload(folder, { ...mine, paths: ['models/a.glb'] }, hf.tools)).state, 'done');
  assert.equal(saved()['models/a.glb'].sha256, hash('sha256', 'v1'));
});

test('把已登記的檔案複製成另一個檔名是新的修改，不當成舊版', async t => {
  const { folder, write, saved, git } = setup(t), hf = fakeHub();
  write('models/a.glb', 'aa'); write('models/b.glb', 'bb');
  await upload(folder, mine, hf.tools);
  git('add', '--', `docs/demos/floor-000/${NAME}`); git('-c', 'user.name=t', '-c', 'user.email=t@t.test', 'commit', '-qm', 'x');
  write('models/a.glb', 'bb'); write('models/c.glb', 'bb');
  assert.deepEqual((await upload(folder, mine, hf.tools)).files, ['models/a.glb', 'models/c.glb']);
  assert.equal(saved()['models/a.glb'].sha256, hash('sha256', 'bb'));
});

test('上下層資料夾各有清單時，不重複登記另一份清單的檔案', async t => {
  const { folder, write, saved } = setup(t), hf = fakeHub(), child = join(folder, 'models');
  write('models/a.glb', 'aa'); write('top.glb', 'top');
  await upload(child, mine, hf.tools);
  write('models/new.glb', 'new');
  assert.deepEqual((await upload(folder, mine, hf.tools)).files, ['top.glb']);
  assert.match(hf.lines.join('\n'), /略過 2 個由 .*floor-000\/models\/asset-manifest\.json 登記/);
  await assert.rejects(upload(folder, { ...mine, paths: ['models/a.glb'] }, hf.tools), /請對那個資料夾執行/);
  assert.deepEqual(Object.keys(saved()), ['top.glb']);

  const other = setup(t); // 反過來：檔案登記在上層，對下層執行
  other.write('models/a.glb', 'aa');
  await upload(other.folder, mine, fakeHub().tools);
  assert.equal((await upload(join(other.folder, 'models'), mine, fakeHub().tools)).state, 'none');
  assert.equal(existsSync(join(other.folder, 'models', NAME)), false);
});

test('大小寫與磁碟上的不同就停下，不會用錯的名字上傳', async t => {
  const { folder, write } = setup(t), hf = fakeHub();
  write('models/boss.glb', 'aa');
  for (const path of ['Models/Boss.glb', 'models/BOSS.glb', 'Models'])
    await assert.rejects(upload(folder, { ...mine, paths: [path] }, hf.tools), /大小寫與磁碟上的不同，請改用 models|找不到/); // 分大小寫的系統本來就找不到
  assert.equal(hf.jobs.length, 0);
  assert.deepEqual((await upload(folder, { ...mine, paths: ['models//boss.glb'] }, hf.tools)).files, ['models/boss.glb']);
});

test('路徑寫 ./、.\\ 或多餘的斜線都能用；清單有合併衝突時說明怎麼做', async t => {
  const { folder, write } = setup(t), hf = fakeHub();
  write('models/a.glb', 'aa');
  for (const path of ['./', '.\\', '.', './/', 'models//', './models/a.glb'])
    assert.deepEqual((await upload(folder, { ...mine, dryRun: true, paths: [path] }, hf.tools)).files, ['models/a.glb'], path);
  await assert.rejects(upload(folder, { ...mine, paths: [''] }, hf.tools), /找不到/);
  write(NAME, '<<<<<<< HEAD\n');
  await assert.rejects(upload(folder, mine, hf.tools), /--resolve/);
});

test('Node 與 Python 之間的溝通：登入、權限、衝突、其他錯誤與異常結束', t => {
  if (!python) return t.skip('沒有 Python');
  const root = mkdtempSync(join(tmpdir(), 'fake-hf-')), before = process.env.PYTHONPATH;
  t.after(() => { rmSync(root, { recursive: true, force: true }); if (before === undefined) delete process.env.PYTHONPATH; else process.env.PYTHONPATH = before; });
  writeFileSync(join(root, 'huggingface_hub.py'), `
import types
def CommitOperationAdd(**k): return k
MODE = ""
def get_token(): return None if MODE == "login" else "x"
class HfApi:
    def __init__(self, endpoint=None): assert endpoint == "https://huggingface.co", endpoint
    def create_commit(self, **k):
        if MODE == "crash": import os; print("oops", flush=True); os._exit(3)
        if MODE.isdigit() and not k["create_pr"]:
            e = Exception("失敗 " + MODE); e.response = types.SimpleNamespace(status_code=int(MODE)); raise e
        assert k["operations"][0]["path_in_repo"] == "floor-000/a.glb" and k["commit_message"] == "新增"
        return types.SimpleNamespace(oid="abc", pr_url="https://hf.test/discussions/9")
`);
  process.env.PYTHONPATH = root;
  const source = readFileSync(join(root, 'huggingface_hub.py'), 'utf8');
  const run = (mode, extra) => {
    writeFileSync(join(root, 'huggingface_hub.py'), source.replace('MODE = ""', `MODE = "${mode}"`));
    process.env.PYTHONDONTWRITEBYTECODE = '1';
    return commit({ files: [['floor-000/a.glb', 'a.glb']], parent: null, pr: false, message: '新增', description: 'd', ...extra }, python);
  };
  assert.deepEqual(run(''), { revision: 'abc' });
  assert.deepEqual(run('403'), { pr: 'https://hf.test/discussions/9' });
  assert.deepEqual(run('', { revision: 'refs/pr/9' }), { pr: 'refs/pr/9' });
  assert.throws(() => run('login'), /請先登入 Hugging Face/);
  assert.throws(() => run('401'), /請先登入 Hugging Face/);
  for (const status of ['409', '412']) assert.throws(() => run(status), error => error.moved === true);
  assert.throws(() => run('500'), /上傳失敗：Exception: 失敗 500/);
  assert.throws(() => run('crash'), /沒有正常結束（3）/);
});
