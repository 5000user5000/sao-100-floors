// ai_assisted: true · human_reviewed: false
// Regression test for Floor 015 English localization coverage (i18n-en.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FOLK, DISC_QUESTS } from './disc/story.js';
import { PLACE_TEXT, SCENE_PLACES } from './disc/places.js';
import {
  WEAPONS, ITEMS, MATERIALS, LANDMARKS, SWORD_SKILLS,
  TIDE_PHASES, WEATHERS, TAVERN_RUMORS, NPC_DEFS, QUEST_CATALOG
} from './world-data.js';
import {
  say, pick, WEAPON_EN, MATERIAL_EN, WEATHER_EN, PHASE_EN, LANDMARK_EN,
  OUTER_PLACE_NAMES_EN, OUTER_PLACE_NOTES_EN, FOLK_EN, DISC_QUESTS_EN,
  CORE_ITEM_DESC_EN, CORE_SKILL_DESC_EN, CORE_RUMORS_EN, CORE_NPC_EN, CORE_QUEST_EN,
  TITLES_EN
} from './i18n-en.js';

const CJK = /[\u4e00-\u9fff]/;
const okEn = (str, label) => {
  assert.equal(typeof str, 'string', `${label} must be a string`);
  assert.ok(str.trim().length > 0, `${label} must not be empty`);
  assert.ok(!CJK.test(str), `${label} must not contain Chinese characters: ${str}`);
};

test('every outer-disc resident (53) and core NPC (11) has complete English copy with zero CJK', () => {
  for (const [id, entry] of Object.entries(FOLK)) {
    const en = FOLK_EN[id];
    assert.ok(en, `Missing FOLK_EN for ${id}`);
    okEn(en[0], `FOLK_EN.${id}[0] name`);
    okEn(en[1], `FOLK_EN.${id}[1] role`);
    okEn(en[2], `FOLK_EN.${id}[2] intro`);
    assert.equal(en[3]?.length, entry[4].length, `FOLK_EN.${id} chatter count mismatch`);
    en[3].forEach((line, idx) => okEn(line, `FOLK_EN.${id}[3][${idx}]`));
  }
  for (const npc of NPC_DEFS) {
    const en = CORE_NPC_EN[npc.id];
    assert.ok(en, `Missing CORE_NPC_EN for ${npc.id}`);
    okEn(en.name, `CORE_NPC_EN.${npc.id}.name`);
    okEn(en.role, `CORE_NPC_EN.${npc.id}.role`);
    okEn(en.catchphrase, `CORE_NPC_EN.${npc.id}.catchphrase`);
  }
});

test('every outer-disc place (53) and core landmark has English name and description with zero CJK', () => {
  const meta = JSON.parse(readFileSync(new URL('./disc/data/meta.json', import.meta.url), 'utf8'));
  const allOuterIds = [...Object.keys(SCENE_PLACES), ...Object.keys(meta.sites)];
  assert.equal(allOuterIds.length, 53);
  for (const id of allOuterIds) {
    okEn(OUTER_PLACE_NAMES_EN[id], `OUTER_PLACE_NAMES_EN.${id}`);
    okEn(OUTER_PLACE_NOTES_EN[id], `OUTER_PLACE_NOTES_EN.${id}`);
  }
  for (const id of Object.keys(PLACE_TEXT)) {
    okEn(OUTER_PLACE_NOTES_EN[id], `OUTER_PLACE_NOTES_EN.${id} (from PLACE_TEXT)`);
  }
  for (const lm of Object.values(LANDMARKS)) {
    if (lm.disc) continue;
    const en = LANDMARK_EN[lm.id];
    assert.ok(en, `Missing LANDMARK_EN for ${lm.id}`);
    okEn(en.name, `LANDMARK_EN.${lm.id}.name`);
    okEn(en.note, `LANDMARK_EN.${lm.id}.note`);
  }
});

test('every outer-disc quest (17), step, line, and choice option has English copy with zero CJK', () => {
  assert.equal(DISC_QUESTS.length, 17);
  for (const q of DISC_QUESTS) {
    const en = DISC_QUESTS_EN[q.id];
    assert.ok(en, `Missing DISC_QUESTS_EN for ${q.id}`);
    okEn(en.type, `${q.id}.type`);
    okEn(en.title, `${q.id}.title`);
    assert.equal(en.title, q.en, `${q.id}.title should match canonical English title`);
    okEn(en.summary, `${q.id}.summary`);
    okEn(en.ask, `${q.id}.ask`);
    if (q.reward?.title) okEn(TITLES_EN[q.reward.title], `TITLES_EN[${q.reward.title}]`);

    assert.equal(en.steps?.length, q.steps.length, `${q.id} step count mismatch`);
    q.steps.forEach((step, idx) => {
      const se = en.steps[idx];
      assert.ok(se, `${q.id}.steps[${idx}] missing`);
      okEn(se.obj, `${q.id}.steps[${idx}].obj`);
      if (step.label) okEn(se.label, `${q.id}.steps[${idx}].label`);
      if (step.title) okEn(se.title, `${q.id}.steps[${idx}].title`);
      if (step.act) okEn(se.act, `${q.id}.steps[${idx}].act`);
      if (Array.isArray(step.say)) {
        assert.equal(se.say?.length, step.say.length, `${q.id}.steps[${idx}].say array length mismatch`);
        se.say.forEach((line, li) => okEn(line, `${q.id}.steps[${idx}].say[${li}]`));
      } else if (typeof step.say === 'string') {
        okEn(se.say, `${q.id}.steps[${idx}].say`);
      }
      if (step.opts) {
        assert.equal(se.opts?.length, step.opts.length, `${q.id}.steps[${idx}].opts length mismatch`);
        step.opts.forEach((opt, oi) => {
          const oe = se.opts[oi];
          assert.ok(oe, `${q.id}.steps[${idx}].opts[${oi}] missing`);
          okEn(oe.t, `${q.id}.steps[${idx}].opts[${oi}].t`);
          okEn(oe.sub, `${q.id}.steps[${idx}].opts[${oi}].sub`);
          if (opt.toast) okEn(oe.toast, `${q.id}.steps[${idx}].opts[${oi}].toast`);
        });
      }
    });
  }
});

test('every core quest (10), item, material, weapon, skill, rumor, weather, and phase has English copy', () => {
  const coreQuests = Object.values(QUEST_CATALOG).filter((q) => !q.id.startsWith('disc_'));
  assert.equal(coreQuests.length, 10);
  for (const q of coreQuests) {
    const en = CORE_QUEST_EN[q.id];
    assert.ok(en, `Missing CORE_QUEST_EN for ${q.id}`);
    okEn(en.type, `CORE_QUEST_EN.${q.id}.type`);
    okEn(en.title, `CORE_QUEST_EN.${q.id}.title`);
    okEn(en.giver, `CORE_QUEST_EN.${q.id}.giver`);
    okEn(en.summary, `CORE_QUEST_EN.${q.id}.summary`);
    assert.equal(en.objectives?.length, q.objectives.length, `CORE_QUEST_EN.${q.id}.objectives count mismatch`);
    en.objectives.forEach((o, i) => okEn(o, `CORE_QUEST_EN.${q.id}.objectives[${i}]`));
  }
  for (const w of Object.values(WEAPONS)) {
    okEn(WEAPON_EN[w.id]?.name, `WEAPON_EN.${w.id}.name`);
    okEn(WEAPON_EN[w.id]?.dmgLabel, `WEAPON_EN.${w.id}.dmgLabel`);
    okEn(WEAPON_EN[w.id]?.skillName, `WEAPON_EN.${w.id}.skillName`);
  }
  for (const it of Object.values(ITEMS)) {
    okEn(it.en, `ITEMS.${it.id}.en`);
    okEn(CORE_ITEM_DESC_EN[it.id], `CORE_ITEM_DESC_EN.${it.id}`);
  }
  for (const k of Object.keys(MATERIALS)) {
    okEn(MATERIAL_EN[k]?.name, `MATERIAL_EN.${k}.name`);
    okEn(MATERIAL_EN[k]?.desc, `MATERIAL_EN.${k}.desc`);
  }
  for (const sk of SWORD_SKILLS) {
    okEn(sk.en, `SWORD_SKILLS.${sk.id}.en`);
    okEn(CORE_SKILL_DESC_EN[sk.id], `CORE_SKILL_DESC_EN.${sk.id}`);
  }
  for (const r of TAVERN_RUMORS) {
    const re = CORE_RUMORS_EN[r.id];
    okEn(re?.title, `CORE_RUMORS_EN.${r.id}.title`);
    okEn(re?.source, `CORE_RUMORS_EN.${r.id}.source`);
    okEn(re?.body, `CORE_RUMORS_EN.${r.id}.body`);
    okEn(re?.hint, `CORE_RUMORS_EN.${r.id}.hint`);
  }
  for (const w of WEATHERS) {
    okEn(WEATHER_EN[w.id]?.name, `WEATHER_EN.${w.id}.name`);
    okEn(WEATHER_EN[w.id]?.note, `WEATHER_EN.${w.id}.note`);
  }
  for (const p of TIDE_PHASES) {
    okEn(PHASE_EN[p.id], `PHASE_EN.${p.id}`);
  }
});

test('fallback returns Chinese when English is missing, never undefined or blank', (t) => {
  const prevDoc = globalThis.document;
  t.after(() => { globalThis.document = prevDoc; });
  globalThis.document = { documentElement: { lang: 'en' } };
  assert.equal(say('中文原句', undefined), '中文原句');
  assert.equal(say('中文原句', ''), '中文原句');
  assert.equal(say('中文原句', 'English'), 'English');
  assert.equal(pick({ a: 'Alpha' }, 'missing', '中文備援'), '中文備援');
  assert.equal(pick({ a: 'Alpha' }, 'a', '中文備援'), 'Alpha');
  globalThis.document = { documentElement: { lang: 'zh-Hant' } };
  assert.equal(say('中文原句', 'English'), '中文原句');
  assert.equal(pick({ a: 'Alpha' }, 'a', '中文備援'), '中文備援');
});
