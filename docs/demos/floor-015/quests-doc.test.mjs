// ai_assisted: true · human_reviewed: false
// Cross-checks floors/floor-015/quests/quest-f015-outer-*.md against disc/story.js & disc/places.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DISC_QUESTS, DISC_QUEST_MAP, DISC_FLAGS } from './disc/story.js';
import { SCENE_PLACES, PLACE_TEXT } from './disc/places.js';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const QUEST_DIR = path.resolve(DIR, '../../../floors/floor-015/quests');
const META_PATH = path.resolve(DIR, './disc/data/meta.json');
const QUESTS_JS_PATH = path.resolve(DIR, './disc/quests.js');

function parseOuterQuestDoc(filename) {
  const raw = fs.readFileSync(path.join(QUEST_DIR, filename), 'utf8');
  const fmMatch = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  assert.ok(fmMatch, `${filename}: missing YAML frontmatter`);
  const fm = fmMatch[1];

  const getField = (key) => fm.match(new RegExp(`^${key}:\\s*"?([^"\\r\\n]+?)"?\\s*$`, 'm'))?.[1]?.trim();
  const flagsBlock = fm.match(/^world_flags_set:\s*\r?\n((?:\s+-\s+.*\r?\n?)*)/m)?.[1] || '';
  const worldFlagsSet = [...flagsBlock.matchAll(/^\s+-\s+"?([^"\r\n]+?)"?\s*$/gm)].map((m) => m[1].trim());

  const rewardLine = raw.match(/^- \*\*報酬\*\*：(.+)$/m)?.[1] || '';
  const colMatch = rewardLine.match(/(\d[\d,]*)\s*Col/);
  const expMatch = rewardLine.match(/(\d[\d,]*)\s*EXP/);

  const giverPlace = raw.match(/^- \*\*委託人\*\*：.+?，位於\s*(.+)$/m)?.[1]?.trim() || '';
  const routeLine = raw.match(/^- \*\*行經地點\*\*：(.+)$/m)?.[1]?.trim() || '';
  const routePlaces = routeLine.split(/\s*→\s*/).map((s) => s.trim()).filter(Boolean);
  const stepPlaces = [...raw.matchAll(/^\d+\.\s+\*\*[^｜*\r\n]+｜([^*\r\n]+)\*\*/gm)].map((m) => m[1].trim());

  return {
    file: filename,
    questId: getField('quest_id'),
    key: getField('demo_quest_key'),
    titleZh: getField('title_zh'),
    titleEn: getField('title_en'),
    worldFlagsSet,
    col: colMatch ? Number(colMatch[1].replace(/,/g, '')) : NaN,
    exp: expMatch ? Number(expMatch[1].replace(/,/g, '')) : NaN,
    giverPlace,
    routePlaces,
    stepPlaces,
    allPlaces: [...new Set([giverPlace, ...routePlaces, ...stepPlaces].filter(Boolean))]
  };
}

const outerFiles = fs.readdirSync(QUEST_DIR)
  .filter((f) => /^quest-f015-outer-.*\.md$/.test(f))
  .sort();
const docs = outerFiles.map(parseOuterQuestDoc);

const meta = JSON.parse(fs.readFileSync(META_PATH, 'utf8'));
const placeIdByName = new Map();
for (const [id, info] of Object.entries(SCENE_PLACES)) placeIdByName.set(info.name, id);
for (const [id, info] of Object.entries(meta.sites || {})) {
  if (info?.name) placeIdByName.set(info.name, id);
}

// Known mismatches between docs (world_flags_set: flag_f015_outer_*_done) and code
// (disc/story.js & disc/quests.js only write opt.flag for choice quests; linear quests do not write a _done flag).
// Reported in .pipeline_tmp/REPORT.md without unilaterally deciding which side is canonical.
const UNSET_LINEAR_DOC_FLAGS = [
  ['quest-f015-outer-amber-lens.md', 'disc_amber_lens', 'flag_f015_outer_amber_lens_done'],
  ['quest-f015-outer-beacon-chain.md', 'disc_beacon_chain', 'flag_f015_outer_beacon_chain_done'],
  ['quest-f015-outer-bellstones.md', 'disc_bellstones', 'flag_f015_outer_bellstones_done'],
  ['quest-f015-outer-doorsill-marks.md', 'disc_doorsill_marks', 'flag_f015_outer_doorsill_marks_done'],
  ['quest-f015-outer-first-settlers.md', 'disc_first_settlers', 'flag_f015_outer_first_settlers_done'],
  ['quest-f015-outer-fountain-coins.md', 'disc_fountain_coins', 'flag_f015_outer_fountain_coins_done'],
  ['quest-f015-outer-heather-honey.md', 'disc_heather_honey', 'flag_f015_outer_heather_honey_done'],
  ['quest-f015-outer-ninety-seconds.md', 'disc_ninety_seconds', 'flag_f015_outer_ninety_seconds_done'],
  ['quest-f015-outer-sailcloth.md', 'disc_sailcloth', 'flag_f015_outer_sailcloth_done'],
  ['quest-f015-outer-third-bell.md', 'disc_third_bell', 'flag_f015_outer_third_bell_done'],
  ['quest-f015-outer-three-letters.md', 'disc_three_letters', 'flag_f015_outer_three_letters_done']
];
const UNSET_LINEAR_MAP = new Map(UNSET_LINEAR_DOC_FLAGS.map(([, key, flag]) => [key, flag]));

test('every outer quest exists in both quest docs and disc/story.js with matching zh/en titles', () => {
  assert.equal(docs.length, DISC_QUESTS.length, `doc count (${docs.length}) should match DISC_QUESTS (${DISC_QUESTS.length})`);
  const seenKeys = new Set();
  for (const d of docs) {
    assert.ok(d.key, `${d.file}: missing demo_quest_key`);
    assert.ok(!seenKeys.has(d.key), `duplicate demo_quest_key: ${d.key}`);
    seenKeys.add(d.key);
    const q = DISC_QUEST_MAP.get(d.key);
    assert.ok(q, `${d.file}: demo_quest_key "${d.key}" not found in DISC_QUESTS`);
    assert.equal(d.titleZh, q.title, `${d.file}: title_zh mismatch`);
    assert.equal(d.titleEn, q.en, `${d.file}: title_en mismatch`);
  }
  for (const q of DISC_QUESTS) {
    assert.ok(seenKeys.has(q.id), `DISC_QUESTS "${q.id}" has no matching quest-f015-outer-*.md file`);
  }
});

test('every outer quest Col and EXP reward matches between docs and disc/story.js', () => {
  for (const d of docs) {
    const q = DISC_QUEST_MAP.get(d.key);
    assert.equal(d.col, q.reward.col, `${d.file}: Col mismatch (doc ${d.col} vs code ${q.reward.col})`);
    assert.equal(d.exp, q.reward.exp, `${d.file}: EXP mismatch (doc ${d.exp} vs code ${q.reward.exp})`);
  }
});

test('every place name in outer quest docs exists in disc/places.js and aligns with disc/story.js', () => {
  for (const d of docs) {
    const q = DISC_QUEST_MAP.get(d.key);
    assert.ok(d.allPlaces.length > 0, `${d.file}: no place names extracted`);
    for (const placeName of d.allPlaces) {
      const id = placeIdByName.get(placeName);
      assert.ok(id, `${d.file}: place name "${placeName}" not found in SCENE_PLACES or disc/data/meta.json`);
      assert.ok(
        Object.hasOwn(SCENE_PLACES, id) || Object.hasOwn(PLACE_TEXT, id),
        `${d.file}: place id "${id}" ("${placeName}") missing from disc/places.js`
      );
    }
    assert.equal(placeIdByName.get(d.giverPlace), q.giver, `${d.file}: giver place mismatch`);
    const docStepIds = d.stepPlaces.map((name) => placeIdByName.get(name));
    const codeStepIds = q.steps.map((s) => s.at);
    assert.deepEqual(docStepIds, codeStepIds, `${d.file}: step place sequence mismatch`);
  }
});

test('world_flags_set for branching outer quests match DISC_FLAGS and are written by disc/quests.js', () => {
  const questsSrc = fs.readFileSync(QUESTS_JS_PATH, 'utf8');
  assert.match(questsSrc, /if\s*\(\s*opt\?\.flag\s*\)\s*S\.world_flags\[opt\.flag\]\s*=\s*true/, 'disc/quests.js should write opt.flag to state.world_flags');
  const codeFlagSet = new Set(DISC_FLAGS);
  for (const d of docs) {
    if (UNSET_LINEAR_MAP.has(d.key)) continue;
    const q = DISC_QUEST_MAP.get(d.key);
    const qFlags = q.steps.flatMap((s) => (s.opts || []).map((o) => o.flag)).filter(Boolean);
    assert.ok(qFlags.length > 0, `${d.file}: expected branching flags`);
    assert.deepEqual([...d.worldFlagsSet].sort(), [...qFlags].sort(), `${d.file}: world_flags_set mismatch`);
    for (const f of d.worldFlagsSet) {
      assert.ok(codeFlagSet.has(f), `${d.file}: flag "${f}" missing from DISC_FLAGS`);
    }
  }
});

for (const [file, key, flag] of UNSET_LINEAR_DOC_FLAGS) {
  test.todo(`${file} (${key}): doc lists world_flags_set "${flag}", but disc/story.js & disc/quests.js do not set it on completion`);
}
