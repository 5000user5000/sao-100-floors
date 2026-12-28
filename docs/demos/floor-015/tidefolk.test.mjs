// ai_assisted: true · human_reviewed: false
// 伊沃與妮莉絲：台詞中英成對、依潮況變化，模型不超出本層的角色預算。
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { ASSET_BASE_URL } from '../../shared/assets/assets.js';
import { TIDEFOLK_TALK, tidefolkAside, ivoWindReport } from './npc-tidefolk.js';
import { NPC_DEFS, TIDE_PHASES } from './world-data.js';
import { HERO_MOVES } from './hero-moves.js';

const CJK = /[\u3400-\u9fff「」]/;
const both = (zh, en, at) => {
  assert.match(zh, CJK, `${at}: zh`);
  assert.ok(en.length > 3 && !CJK.test(en), `${at}: en`);
};

const { prefix, files } = JSON.parse(readFileSync(new URL('./asset-manifest.json', import.meta.url), 'utf8'));
/** The model on disk, or else the pinned one from the asset host (#684), checked against the manifest. null only when no host answers. */
async function model(path) {
  const local = new URL(path, import.meta.url), { revision, sha256 } = files[path];
  if (existsSync(local)) return readFileSync(local);
  for (const base of [ASSET_BASE_URL].flat()) {
    let res;
    try { res = await fetch(base.replace('{revision}', revision).replace('{path}', prefix + path).replace('{sha256}', sha256), { signal: AbortSignal.timeout(20000) }); } catch { continue; }
    if (res.status === 429 || res.status >= 500) continue;
    assert.ok(res.ok, `${path}: HTTP ${res.status}`);
    const b = Buffer.from(await res.arrayBuffer());
    assert.equal(createHash('sha256').update(b).digest('hex'), sha256, path);
    return b;
  }
  return null;
}

test('every topic is written in both languages', () => {
  for (const [id, topics] of Object.entries(TIDEFOLK_TALK)) {
    assert.ok(NPC_DEFS.some((n) => n.id === id), `${id} is not on the map`);
    for (const t of topics) {
      both(t.zh, t.en, `${id}.${t.key}`);
      both(t.subZh, t.subEn, `${id}.${t.key} sub`);
      assert.ok(t.live || t.lines.length >= 2, `${id}.${t.key} has too little to say`);
      t.lines?.forEach(([zh, en], i) => both(zh, en, `${id}.${t.key}[${i}]`));
    }
  }
});

test('what they add follows the tide and the story', () => {
  for (const id of Object.keys(TIDEFOLK_TALK)) {
    for (const p of TIDE_PHASES) both(tidefolkAside(id, { phase: p.id }), tidefolkAside(id, { phase: p.id }, true), `${id} ${p.id}`);
    assert.notEqual(tidefolkAside(id, { phase: 'rising_surge' }), tidefolkAside(id, { phase: 'low_tide' }));
    assert.notEqual(tidefolkAside(id, { bossCleared: true }), tidefolkAside(id, {}));
  }
});

test('the wind report quotes the limit in force', () => {
  assert.match(ivoWindReport(15, 14), /紅旗/);
  assert.doesNotMatch(ivoWindReport(15, 16), /紅旗/);
  assert.match(ivoWindReport(15, 16), /16/);
  assert.ok(!CJK.test(ivoWindReport(4, 14, true)));
});

test('the models stay inside the floor budget and carry their three clips', async (t) => {
  for (const id of Object.keys(TIDEFOLK_TALK)) {
    const path = `models/characters/${id}.glb`;
    assert.ok(files[path].bytes <= 3 * 1024 * 1024, `${id}: ${files[path].bytes} bytes`);
    const b = await model(path);
    if (!b) { t.skip('asset host unreachable: model contents not checked'); return; }
    const j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8'));
    const faces = j.meshes.flatMap((m) => m.primitives).reduce((n, p) => n + j.accessors[p.indices].count / 3, 0);
    assert.ok(b.length <= 3 * 1024 * 1024, `${id}: ${b.length} bytes`);
    assert.ok(faces >= 15000 && faces <= 30000, `${id}: ${faces} faces`); // design-spec core_npc_faces
    assert.deepEqual(j.animations.map((a) => a.name).sort(), ['Greet', 'Idle', 'Talk']);
    for (const v of j.images.map((i) => j.bufferViews[i.bufferView].byteLength)) assert.ok(v <= 500 * 1024, `${id}: image ${v}`);
  }
});

test('jump and dodge are two keys in the world and in the boss room', () => {
  for (const f of ['world-ui.js', 'boss.html']) {
    const s = readFileSync(new URL(`./${f}`, import.meta.url), 'utf8');
    const at = (id) => s.slice(s.indexOf(`e.id === '${id}'`)).slice(0, 260);
    assert.match(at('move.sprint'), /phase === 'tap'\).*triggerDodge\(\)/, f);
    assert.match(at('move.jump'), /triggerJump\(\)/, f);
  }
  assert.ok(HERO_MOVES.dodge.forward.dur > 0.2);
});
