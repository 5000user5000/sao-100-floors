// ai_assisted: true · human_reviewed: false
// B2/B4/B5 unit tests: dialogue tables (14 roles x 10, 53 places x 4, >=40 situational),
// exact ZH/EN parity, zero CJK in EN, zero duplicates, non-repeating 5-talk picker,
// 8 kid riddles, and all 12 easter eggs (idempotent flags + title at 12/12 with zero rewards).

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ROLE_LINES, PLACE_LINES, SITUATIONAL_LINES, SHOP_CHATTER, pickTalkLine, pickPlaceLine
} from './disc/talk.js';
import {
  ROLE_LINES_EN, PLACE_LINES_EN, SITUATIONAL_LINES_EN, SHOP_CHATTER_EN
} from './disc/talk-en.js';
import { FOLK, DISC_FLAGS } from './disc/story.js';
import {
  KID_RIDDLES, riddleOptions, guardTideReport, nearestUnvisitedDirection, workStatusReply, buyerStallOpinion
} from './disc/interactions.js';
import {
  EASTER_EGGS, EGG_FLAGS, EGG_TITLE_ZH, recordEasterEgg, countEasterEggs,
  eggImpatientLine, eggBigFishLine, eggExtraGuardLine, eggBridgeOriginLine,
  eggFloor8AirAction, eggFullHpCookLine, eggWrongBossTaleLine, eggNightBellstonesLine,
  eggSaltBootsLine, eggFifthPillarLine, eggHerringCatsLine, eggTideWatchLine
} from './disc/eggs.js';

const CJK_RE = /[\u4e00-\u9fff]/;

test('dialogue tables meet exact counts: 14 roles x >=10, 53 places x 4, >=40 situational, with 1:1 ZH/EN parity', () => {
  const expectedRoles = [
    'guard', 'merchant', 'farmer', 'porter', 'elder', 'matron', 'fisher',
    'walk', 'buyer', 'crowd', 'kid', 'cook', 'salter', 'townsfolk'
  ];
  assert.deepEqual(Object.keys(ROLE_LINES).sort(), [...expectedRoles].sort());
  assert.deepEqual(Object.keys(ROLE_LINES_EN).sort(), [...expectedRoles].sort());

  for (const r of expectedRoles) {
    assert.ok(ROLE_LINES[r].length >= 10, `ZH role ${r} must have >= 10 lines`);
    assert.equal(ROLE_LINES_EN[r].length, ROLE_LINES[r].length, `EN/ZH mismatch on role ${r}`);
  }

  const expectedPlaces = Object.keys(FOLK);
  assert.equal(expectedPlaces.length, 53);
  assert.deepEqual(Object.keys(PLACE_LINES).sort(), [...expectedPlaces].sort());
  assert.deepEqual(Object.keys(PLACE_LINES_EN).sort(), [...expectedPlaces].sort());

  for (const p of expectedPlaces) {
    assert.equal(PLACE_LINES[p].length, 4, `ZH place ${p} must have 4 lines`);
    assert.equal(PLACE_LINES_EN[p].length, 4, `EN place ${p} must have 4 lines`);
  }

  const sitKeys = Object.keys(SITUATIONAL_LINES);
  assert.deepEqual(Object.keys(SITUATIONAL_LINES_EN).sort(), [...sitKeys].sort());
  let sitTotal = 0;
  for (const k of sitKeys) {
    assert.equal(SITUATIONAL_LINES_EN[k].length, SITUATIONAL_LINES[k].length, `EN/ZH mismatch on situation ${k}`);
    sitTotal += SITUATIONAL_LINES[k].length;
  }
  assert.ok(sitTotal >= 40, `Expected >= 40 situational lines, got ${sitTotal}`);

  // Every outer quest flag (both endings of all 6 branching quests + all 11 linear quests) has a reaction
  for (const f of DISC_FLAGS) {
    assert.ok(Array.isArray(SITUATIONAL_LINES[f]) && SITUATIONAL_LINES[f].length >= 1, `Missing situational reaction for ${f}`);
  }
});

test('zero CJK in English dialogue/riddles/eggs and zero duplicate lines across tables', () => {
  const allZh = [
    ...Object.values(ROLE_LINES).flat(),
    ...Object.values(PLACE_LINES).flat(),
    ...Object.values(SITUATIONAL_LINES).flat()
  ];
  const allEn = [
    ...Object.values(ROLE_LINES_EN).flat(),
    ...Object.values(PLACE_LINES_EN).flat(),
    ...Object.values(SITUATIONAL_LINES_EN).flat()
  ];

  assert.equal(new Set(allZh).size, allZh.length, 'Duplicate ZH dialogue line found');
  assert.equal(new Set(allEn).size, allEn.length, 'Duplicate EN dialogue line found');

  for (const s of allEn) {
    assert.ok(!CJK_RE.test(s), `CJK character found in EN dialogue: ${s}`);
  }

  // Check shop chatter EN & kid riddles EN & egg metadata EN have zero CJK
  for (const stall of Object.values(SHOP_CHATTER_EN)) {
    for (const arr of Object.values(stall)) {
      for (const s of arr) assert.ok(!CJK_RE.test(s), `CJK in SHOP_CHATTER_EN: ${s}`);
    }
  }
  assert.ok(KID_RIDDLES.length >= 8, 'Must have at least 8 kid riddles');
  for (const r of KID_RIDDLES) {
    assert.ok(!CJK_RE.test(r.qEn), `CJK in riddle qEn: ${r.qEn}`);
    assert.ok(!CJK_RE.test(r.rightEn), `CJK in riddle rightEn: ${r.rightEn}`);
    for (const o of r.opts) {
      assert.ok(!CJK_RE.test(o.en), `CJK in riddle opt en: ${o.en}`);
      if (o.wrongEn) assert.ok(!CJK_RE.test(o.wrongEn), `CJK in riddle wrongEn: ${o.wrongEn}`);
    }
  }
  for (const e of EASTER_EGGS) {
    assert.ok(!CJK_RE.test(e.titleEn), `CJK in egg titleEn: ${e.titleEn}`);
    assert.ok(!CJK_RE.test(e.hintEn), `CJK in egg hintEn: ${e.hintEn}`);
  }
});

test('pickTalkLine never repeats across 5 consecutive talks and adjacent NPCs never share opening line', () => {
  const ctx = { waterY: 1.2, weather: 'clear', hour: 10, flags: {} };
  for (const lang of ['zh', 'en']) {
    for (const role of Object.keys(ROLE_LINES)) {
      const five = [];
      for (let turn = 0; turn < 5; turn++) {
        five.push(pickTalkLine({ role, site: 'market', idx: 12, turn, context: ctx, lang }));
      }
      assert.equal(new Set(five).size, 5, `Repeated line in 5 talks for ${role} (${lang})`);

      const adjA = pickTalkLine({ role, site: 'market', idx: 12, turn: 0, context: ctx, lang });
      const adjB = pickTalkLine({ role, site: 'market', idx: 13, turn: 0, context: ctx, lang });
      assert.notEqual(adjA, adjB, `Adjacent NPCs shared opening line for ${role} (${lang})`);
    }
  }
  assert.ok(pickPlaceLine('herring', 0, 0, 'zh').length > 0);
  assert.ok(pickPlaceLine('herring', 0, 0, 'en').length > 0);
});

test('B4 interaction helpers return valid bilingual output from live data', () => {
  const report = guardTideReport({
    waterY: 1.2,
    tideHours: 3.5,
    tidePhase: { id: 'low_tide', zh: '最低潮期' },
    playerPos: { x: 0, y: 10, z: 0 },
    landmarks: [{ id: 'brinehold', name: 'Brinehold', x: -100, z: 0, safe: true, elev: 32 }],
    places: [],
    lang: 'en'
  });
  assert.ok(report.includes('1.2 m') && report.includes('Brinehold') && !CJK_RE.test(report));

  const dir = nearestUnvisitedDirection({
    playerPos: { x: 0, z: 0 },
    landmarks: [
      { id: 'brinehold', name: 'Brinehold', x: -50, z: 0 },
      { id: 'saltledge', name: 'Saltledge', x: 100, z: 0 }
    ],
    places: [],
    isVisited: (id) => id === 'brinehold',
    lang: 'en'
  });
  assert.ok(dir.includes('Saltledge') && dir.includes('east') && !CJK_RE.test(dir));

  const work = workStatusReply({ role: 'salter', placeName: 'White-Shell Saltworks', hour: 9, tidePhaseId: 'low_tide', waterY: 1.1, lang: 'en' });
  assert.ok(work.includes('White-Shell Saltworks') && !CJK_RE.test(work));

  const opinion = buyerStallOpinion({ stallId: 'stall_raid', idx: 2, turn: 0, lang: 'en' });
  assert.ok(opinion.length > 10 && !CJK_RE.test(opinion));
});

test('all 12 easter eggs trigger cleanly, flags record once, and 12/12 awards title with zero Col/EXP/item reward', () => {
  assert.equal(EASTER_EGGS.length, 12);
  assert.equal(new Set(EGG_FLAGS).size, 12);

  const st = { col: 1000, exp: 500, title: '攻略先遣劍士', items: {}, materials: {}, world_flags: {} };
  const mem = { sawEast: false, sawWest: false, airBought: 0 };

  // 1. Impatient passer-by (streak 6)
  const e1 = eggImpatientLine(6, 'zh');
  assert.equal(e1.triggered, true);
  // 2. Big fish (step 4)
  const e2 = eggBigFishLine(4, 'zh');
  assert.equal(e2.triggered, true);
  // 3. Extra guard at North Pass
  const e3 = eggExtraGuardLine('zh');
  assert.equal(e3.triggered, true);
  // 4. Bridge origin debate (East -> West -> Truth)
  eggBridgeOriginLine('east', mem, 'zh');
  eggBridgeOriginLine('west', mem, 'zh');
  const e4 = eggBridgeOriginLine('truth', mem, 'zh');
  assert.equal(e4.triggered, true);
  // 5. Floor 8 Air (1st costs 1 Col, 2nd refunds 1 Col -> net 0 Col change!)
  const e5a = eggFloor8AirAction(st, mem, 'zh');
  assert.equal(e5a.triggered, false);
  assert.equal(st.col, 999);
  const e5b = eggFloor8AirAction(st, mem, 'zh');
  assert.equal(e5b.triggered, true);
  assert.equal(st.col, 1000, '2nd Floor 8 Air purchase must refund the 1 Col');
  // 6..12
  const e6 = eggFullHpCookLine('zh');
  const e7 = eggWrongBossTaleLine('zh');
  const e8 = eggNightBellstonesLine('zh');
  const e9 = eggSaltBootsLine('zh');
  const e10 = eggFifthPillarLine('zh');
  const e11 = eggHerringCatsLine('zh');
  const e12 = eggTideWatchLine('zh');

  const allTriggered = [e1, e2, e3, e4, e5b, e6, e7, e8, e9, e10, e11, e12];
  assert.equal(allTriggered.length, 12);

  for (let i = 0; i < allTriggered.length; i++) {
    const res = recordEasterEgg(st, allTriggered[i].flag);
    assert.equal(res.newlyFound, true, `Egg ${i + 1} (${allTriggered[i].flag}) should be newly recorded`);
    assert.equal(res.count, i + 1);
    if (i < 11) assert.equal(res.titleAwarded, false);
    else assert.equal(res.titleAwarded, true, '12/12 must award title');

    // Re-triggering same egg must be idempotent (newlyFound: false, no duplicate reward)
    const dup = recordEasterEgg(st, allTriggered[i].flag);
    assert.equal(dup.newlyFound, false);
    assert.equal(dup.titleAwarded, false);
  }

  assert.equal(countEasterEggs(st).found, 12);
  assert.equal(st.title, EGG_TITLE_ZH);
  assert.equal(st.col, 1000, 'Easter eggs must grant zero Col');
  assert.equal(st.exp, 500, 'Easter eggs must grant zero EXP');
  assert.deepEqual(st.items, {}, 'Easter eggs must grant zero items');
  assert.deepEqual(st.materials, {}, 'Easter eggs must grant zero materials');
});

test('riddle answers are not always in the same place, and every option is still offered', () => {
  const spots = KID_RIDDLES.map((r) => riddleOptions(r, 0).findIndex((o) => o.ok));
  assert.deepEqual([...new Set(spots)].sort(), [0, 1, 2]);
  for (const r of KID_RIDDLES) for (const idx of [0, 1, 7]) assert.deepEqual(new Set(riddleOptions(r, idx)), new Set(r.opts));
});

test('the bottled-air joke can never earn Col, however often it is pressed', () => {
  const st = { col: 50 }, mem = {};
  for (let i = 0; i < 12; i++) eggFloor8AirAction(st, mem, i % 2 ? 'en' : 'zh');
  assert.equal(st.col, 50);
});

test('guards count high tide down to 11:00, when the engine starts the ebb', () => {
  const say = guardTideReport({ waterY: 18, tideHours: 9.5, tidePhase: { id: 'high_tide', zh: '滿潮封谷' } });
  assert.match(say, /90 分鐘才會開始退潮/);
});

test('the collector title is given once and does not replace a title chosen later', () => {
  const st = { world_flags: {} };
  const last = EGG_FLAGS.map((f) => recordEasterEgg(st, f)).at(-1);
  assert.equal(last.titleAwarded, true);
  st.title = '別的稱號';
  assert.equal(recordEasterEgg(st, EGG_FLAGS[0]).titleAwarded, false);
  assert.equal(st.title, '別的稱號');
});

test('vendors never name goods the hero did not trade, and townsfolk do not talk like game menus', () => {
  const goods = { stall_fish: /魚排|餌筐|鮮魚|漁獲|fillet|bait|catch|fish/i, stall_rope: /縛鞋|釘子|肌腱|皮料|boots|cleat|sole|tendon|hide/i, stall_raid: /齒輪|gear core/i };
  for (const [stall, re] of Object.entries(goods)) for (const kind of ['buy', 'sell']) for (const table of [SHOP_CHATTER, SHOP_CHATTER_EN]) {
    for (const line of table[stall][kind]) assert.ok(!re.test(line), `${stall}.${kind}: ${line}`);
  }
  const all = JSON.stringify([ROLE_LINES, PLACE_LINES, SITUATIONAL_LINES, ROLE_LINES_EN, PLACE_LINES_EN, SITUATIONAL_LINES_EN]);
  assert.ok(!/Boss|血條/.test(all));
});
