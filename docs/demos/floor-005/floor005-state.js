// SAO 100 Floors — Floor 005 Cross-Page State (localStorage, same-origin)
// Persists inventory, collected wild strains, Boss HP/state/rewardGranted,
// and a one-shot landing/transition flag across index.html <-> labyrinth.html.

export const STORAGE_KEYS = {
  inventory: 'sao_f005_inventory',
  collectedStrains: 'sao_f005_collected_strains',
  boss: 'sao_f005_boss',
  spawnFlag: 'sao_f005_spawn_flag',
  questProgress: 'sao_f005_quest_progress',
  audioMuted: 'sao_f005_audio_muted',
  portraitGuideDismissed: 'sao_f005_portrait_guide_dismissed',
};

export const INHIBITOR_ITEM_NAME = '培養抑制劑';
export const WILD_STRAIN_ITEM_NAME = '野生菌株';
export const BUCKLER_ITEM_NAME = '活織圓盾';
export const TOTAL_WILD_STRAINS = 12; // 7 overworld (5 belt + 2 excavation) + 5 labyrinth; spots regrow and can be re-gathered
export const STRAIN_RESPAWN_SEC = 60; // gathered spots regrow after this many seconds
export const STRAIN_GATHER_YIELD = 2; // wild strains gained per gather

export const QUEST_PROGRESS_VERSION = 1;
export const QUEST_FLAG_IDS = Object.freeze([
  'flag_f005_sterile_rule_learned',
  'flag_f005_vat_rented',
  'flag_f005_first_strain_cultured',
  'flag_f005_inhibitor_brewed',
  'flag_f005_teleport_circle_found',
  'flag_f005_labyrinth_entered',
  'flag_f005_raid_prepared',
  'flag_f005_mycelia_cleared',
  'flag_f005_buckler_claimed',
]);

const QUEST_FLAG_SET = new Set(QUEST_FLAG_IDS);
const CULTURED_PRODUCT_NAMES = Object.freeze([
  INHIBITOR_ITEM_NAME,
  '菌燈油',
  '礦脈探測液',
]);

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Storage access blocked (private mode / sandbox)
  }
  return null;
}

export function loadInventory() {
  const map = new Map();
  const st = getStorage();
  if (!st) return map;
  try {
    const raw = st.getItem(STORAGE_KEYS.inventory);
    if (!raw) return map;
    const obj = JSON.parse(raw);
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
      for (const [k, v] of Object.entries(obj)) {
        const n = Math.floor(Number(v));
        if (typeof k === 'string' && k.length > 0 && Number.isFinite(n) && n > 0) {
          map.set(k, n);
        }
      }
    }
  } catch {
    // Ignore corrupt storage payload
  }
  return map;
}

export function saveInventory(invMap) {
  const st = getStorage();
  if (!st || !invMap) return;
  try {
    const obj = {};
    for (const [k, v] of invMap.entries()) {
      const n = Math.floor(Number(v));
      if (Number.isFinite(n) && n > 0) obj[k] = n;
    }
    st.setItem(STORAGE_KEYS.inventory, JSON.stringify(obj));
  } catch {
    // Ignore quota / security errors
  }
}

export function loadCollectedStrains() {
  const set = new Set();
  const st = getStorage();
  if (!st) return set;
  try {
    const raw = st.getItem(STORAGE_KEYS.collectedStrains);
    if (!raw) return set;
    const arr = JSON.parse(raw);
    if (Array.isArray(arr)) {
      for (const id of arr) {
        if (typeof id === 'string' && id.length > 0) set.add(id);
      }
    }
  } catch {
    // Ignore corrupt payload
  }
  return set;
}

export function saveCollectedStrains(strainSet) {
  const st = getStorage();
  if (!st || !strainSet) return;
  try {
    st.setItem(STORAGE_KEYS.collectedStrains, JSON.stringify(Array.from(strainSet)));
  } catch {
    // Ignore quota / security errors
  }
}

export function loadBossState(maxHp = 3) {
  const fallback = { hp: maxHp, state: 'inactive', rewardGranted: false };
  const st = getStorage();
  if (!st) return fallback;
  try {
    const raw = st.getItem(STORAGE_KEYS.boss);
    if (!raw) return fallback;
    const obj = JSON.parse(raw);
    if (!obj || typeof obj !== 'object') return fallback;
    const rawHp = Math.floor(Number(obj.hp));
    // v1 saves stored HP as segment counts (0..3 of 3); v2 saves used the
    // 1,200 numeric scale; v3 uses 12,000. Rescale legacy values onto the
    // current scale so an old mid-fight save keeps its HP fraction instead
    // of being read as a nearly-dead boss.
    const isLegacySegments = obj.v !== 2 && obj.v !== 3 && maxHp > 3 && rawHp >= 0 && rawHp <= 3;
    const isV2Scale = obj.v === 2 && maxHp > 1200 && rawHp >= 0 && rawHp <= 1200;
    const scaledHp = isLegacySegments ? Math.round((rawHp / 3) * maxHp) : isV2Scale ? Math.round((rawHp / 1200) * maxHp) : rawHp;
    const hp = Number.isFinite(scaledHp) ? Math.max(0, Math.min(maxHp, scaledHp)) : maxHp;
    let state = typeof obj.state === 'string' ? obj.state : 'inactive';
    if (hp === 0 || state === 'done') {
      return {
        hp: 0,
        state: 'done',
        rewardGranted: Boolean(obj.rewardGranted),
      };
    }
    // Outside Boss Room on fresh page load, active encounters resume cleanly via paused -> active
    if (state === 'active') state = 'paused';
    if (state !== 'inactive' && state !== 'paused') state = 'inactive';
    return {
      hp,
      state,
      rewardGranted: false,
    };
  } catch {
    return fallback;
  }
}

export function saveBossState(boss) {
  const st = getStorage();
  if (!st || !boss) return;
  try {
    const payload = {
      v: 3,
      hp: Math.max(0, Math.floor(Number(boss.hp) || 0)),
      state: boss.state === 'done' ? 'done' : (boss.state === 'active' || boss.state === 'paused' ? 'paused' : 'inactive'),
      rewardGranted: Boolean(boss.rewardGranted),
    };
    st.setItem(STORAGE_KEYS.boss, JSON.stringify(payload));
  } catch {
    // Ignore quota / security errors
  }
}

export function loadAudioMuted() {
  const st = getStorage();
  if (!st) return false;
  try {
    const raw = st.getItem(STORAGE_KEYS.audioMuted);
    if (raw === null) return false;
    const trimmed = String(raw).trim().toLowerCase();
    if (trimmed === 'true' || trimmed === '1') return true;
    if (trimmed === 'false' || trimmed === '0') return false;
    return Boolean(JSON.parse(raw));
  } catch {
    return false;
  }
}

export function saveAudioMuted(muted) {
  const st = getStorage();
  if (!st) return;
  try {
    st.setItem(STORAGE_KEYS.audioMuted, JSON.stringify(Boolean(muted)));
  } catch {
    // Ignore quota / security errors
  }
}

export function loadPortraitGuideDismissed() {
  const st = getStorage();
  if (!st) return false;
  try {
    const raw = st.getItem(STORAGE_KEYS.portraitGuideDismissed);
    if (raw === null) return false;
    const trimmed = String(raw).trim().toLowerCase();
    if (trimmed === 'true' || trimmed === '1') return true;
    if (trimmed === 'false' || trimmed === '0') return false;
    return Boolean(JSON.parse(raw));
  } catch {
    return false;
  }
}

export function savePortraitGuideDismissed(dismissed) {
  const st = getStorage();
  if (!st) return;
  try {
    st.setItem(STORAGE_KEYS.portraitGuideDismissed, JSON.stringify(Boolean(dismissed)));
  } catch {
    // Ignore quota / security errors
  }
}

export function writeSpawnFlag(dest, from, transition = true) {
  const st = getStorage();
  if (!st) return;
  try {
    st.setItem(
      STORAGE_KEYS.spawnFlag,
      JSON.stringify({
        dest,
        from,
        transition: Boolean(transition),
        ts: Date.now(),
      })
    );
  } catch {
    // Ignore quota / security errors
  }
}

export function consumeSpawnFlag(maxAgeMs = 60000) {
  const st = getStorage();
  if (!st) return null;
  try {
    const raw = st.getItem(STORAGE_KEYS.spawnFlag);
    st.removeItem(STORAGE_KEYS.spawnFlag);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || typeof data.dest !== 'string') return null;
    const age = Date.now() - Number(data.ts || 0);
    if (age < -5000 || age > maxAgeMs) return null;
    return data;
  } catch {
    try { st.removeItem(STORAGE_KEYS.spawnFlag); } catch {}
    return null;
  }
}

function createEmptyQuestProgress() {
  const flags = {};
  for (const id of QUEST_FLAG_IDS) flags[id] = false;
  return {
    version: QUEST_PROGRESS_VERSION,
    flags,
    npcTalked: {},
    npcTaught: {},
    updatedAt: 0,
  };
}

function sanitizeNpcMap(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (typeof k !== 'string' || k.length === 0) continue;
    if (typeof v === 'boolean' || typeof v === 'string' || typeof v === 'number') {
      out[k] = v;
    } else if (v) {
      out[k] = true;
    }
  }
  return out;
}

function sanitizeQuestProgress(raw) {
  const base = createEmptyQuestProgress();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const rawFlags = raw.flags && typeof raw.flags === 'object' && !Array.isArray(raw.flags) ? raw.flags : {};
  for (const id of QUEST_FLAG_IDS) {
    base.flags[id] = Boolean(rawFlags[id]);
  }
  base.npcTalked = sanitizeNpcMap(raw.npcTalked);
  base.npcTaught = sanitizeNpcMap(raw.npcTaught);
  const ts = Number(raw.updatedAt);
  base.updatedAt = Number.isFinite(ts) && ts >= 0 ? Math.floor(ts) : 0;
  return base;
}

export function loadQuestProgress() {
  const fallback = createEmptyQuestProgress();
  const st = getStorage();
  if (!st) return fallback;
  try {
    const raw = st.getItem(STORAGE_KEYS.questProgress);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return sanitizeQuestProgress(parsed);
  } catch {
    return fallback;
  }
}

export function saveQuestProgress(progress) {
  const clean = sanitizeQuestProgress(progress);
  clean.updatedAt = Date.now();
  const st = getStorage();
  if (!st) return clean;
  try {
    st.setItem(STORAGE_KEYS.questProgress, JSON.stringify(clean));
  } catch {
    // Ignore quota / security errors
  }
  return clean;
}

export function hasQuestFlag(id, progress = null) {
  if (typeof id !== 'string' || !QUEST_FLAG_SET.has(id)) return false;
  const p = progress && typeof progress === 'object' ? progress : loadQuestProgress();
  return Boolean(p && p.flags && p.flags[id]);
}

export function setQuestFlag(id, value = true) {
  if (typeof id !== 'string' || !QUEST_FLAG_SET.has(id)) return false;
  const nextVal = Boolean(value);
  const p = loadQuestProgress();
  if (Boolean(p.flags[id]) !== nextVal) {
    p.flags[id] = nextVal;
    saveQuestProgress(p);
  }
  return true;
}

export function markNpcState(npcId, patch = {}) {
  if (typeof npcId !== 'string' || npcId.length === 0) return loadQuestProgress();
  const p = loadQuestProgress();
  if (!patch || typeof patch !== 'object') return p;
  let changed = false;

  const talkedPatch = patch.talked !== undefined ? patch.talked : patch.npcTalked;
  if (talkedPatch !== undefined) {
    const val = Boolean(talkedPatch);
    if (p.npcTalked[npcId] !== val) {
      p.npcTalked[npcId] = val;
      changed = true;
    }
  }

  const taughtPatch = patch.taught !== undefined ? patch.taught : patch.npcTaught;
  if (taughtPatch !== undefined) {
    const val = typeof taughtPatch === 'string' || typeof taughtPatch === 'number'
      ? taughtPatch
      : Boolean(taughtPatch);
    if (p.npcTaught[npcId] !== val) {
      p.npcTaught[npcId] = val;
      changed = true;
    }
  }

  return changed ? saveQuestProgress(p) : p;
}

function getItemCountFromInventory(inv, name) {
  if (!inv) return 0;
  if (inv instanceof Map) return Math.max(0, Math.floor(Number(inv.get(name)) || 0));
  if (typeof inv === 'object') return Math.max(0, Math.floor(Number(inv[name]) || 0));
  return 0;
}

export function deriveQuestProgress({ inventory, collectedStrains, boss } = {}) {
  const inv = inventory !== undefined ? inventory : loadInventory();
  const bossSnap = boss !== undefined && boss !== null ? boss : loadBossState(3);
  void collectedStrains;

  const p = loadQuestProgress();
  let changed = false;
  const setTrue = (id) => {
    if (QUEST_FLAG_SET.has(id) && !p.flags[id]) {
      p.flags[id] = true;
      changed = true;
    }
  };

  const bossMaxHp = Number.isFinite(Number(bossSnap && bossSnap.maxHp)) && Number(bossSnap.maxHp) > 0
    ? Number(bossSnap.maxHp)
    : 3;
  const bossHp = Number.isFinite(Number(bossSnap && bossSnap.hp))
    ? Number(bossSnap.hp)
    : bossMaxHp;
  const bossState = typeof (bossSnap && bossSnap.state) === 'string' ? bossSnap.state : 'inactive';

  const bossDone = bossState === 'done' || bossHp === 0;
  const bossWeakened = (bossState !== 'inactive' && bossHp < bossMaxHp) || bossDone;
  const hasBuckler = Boolean(bossSnap && bossSnap.rewardGranted)
    || getItemCountFromInventory(inv, BUCKLER_ITEM_NAME) > 0;

  let hasCulturedProduct = false;
  for (const name of CULTURED_PRODUCT_NAMES) {
    if (getItemCountFromInventory(inv, name) > 0) {
      hasCulturedProduct = true;
      break;
    }
  }
  const hasInhibitor = getItemCountFromInventory(inv, INHIBITOR_ITEM_NAME) > 0;

  if (hasCulturedProduct) setTrue('flag_f005_first_strain_cultured');
  if (hasInhibitor || bossWeakened) setTrue('flag_f005_inhibitor_brewed');
  if (bossDone) setTrue('flag_f005_mycelia_cleared');
  if (hasBuckler) {
    setTrue('flag_f005_mycelia_cleared');
    setTrue('flag_f005_buckler_claimed');
  }

  return changed ? saveQuestProgress(p) : p;
}

export function getQuestStages(progress, ctx = {}) {
  const f = (progress && progress.flags) || {};
  const sterile = Boolean(f.flag_f005_sterile_rule_learned);
  const vat = Boolean(f.flag_f005_vat_rented);
  const cultured = Boolean(f.flag_f005_first_strain_cultured);
  const inhibitor = Boolean(f.flag_f005_inhibitor_brewed);
  const tpFound = Boolean(f.flag_f005_teleport_circle_found);
  const labEntered = Boolean(f.flag_f005_labyrinth_entered);
  const raidPrep = Boolean(f.flag_f005_raid_prepared);
  const cleared = Boolean(f.flag_f005_mycelia_cleared);
  const reward = Boolean(ctx && ctx.rewardGranted);
  const buckler = Boolean(f.flag_f005_buckler_claimed) || (cleared && reward);
  const inhibitorCount = Math.max(0, Math.floor(Number(ctx && ctx.inhibitorCount) || 0));

  // Stage 1: 01 無菌圈的規矩
  const main01Status = cultured ? 'done' : (sterile || vat ? 'active' : 'not_started');
  let main01Hint;
  if (cultured) {
    main01Hint = '已完成無菌圈入門培養，可推進至「02 路被吃掉了」。';
  } else if (!sterile) {
    main01Hint = '找涅爾學規矩，了解無菌圈與培養槽使用原則。';
  } else if (!vat) {
    main01Hint = '開培養面板租槽，啟動東側培養槽。';
  } else {
    main01Hint = '選擇菌株完成培養並領取成品。';
  }

  // Stage 2: 02 路被吃掉了
  const main02Status = labEntered
    ? 'done'
    : (cultured || inhibitor || tpFound ? 'active' : 'not_started');
  let main02Hint;
  if (labEntered) {
    main02Hint = '已進入迷宮推進，可展開「03 會呼吸的牆」。';
  } else if (!cultured && !inhibitor && !tpFound) {
    main02Hint = '先完成「01 無菌圈的規矩」，再於培養槽培養抑制劑。';
  } else if (!inhibitor) {
    main02Hint = '採集野生菌株作基質（每瓶耗 ×2），於東側培養槽以「靜苔」培養抑制劑並領取。';
  } else if (!tpFound) {
    main02Hint = '去挖掘場深處傳送陣（北隘口・西廊・塔門廳在 Demo 切片中合併於「經傳送陣進入迷宮」呈現）。';
  } else {
    main02Hint = '啟動挖掘場深處傳送陣，進入迷宮推進。';
  }

  // Stage 3: 03 會呼吸的牆
  const main03Status = buckler
    ? 'done'
    : (labEntered || raidPrep || cleared ? 'active' : 'not_started');
  let main03Hint;
  if (buckler) {
    main03Hint = '主線完成！已擊敗菌母並領取「活織圓盾」。';
  } else if (cleared) {
    main03Hint = '前往深巢北側後方龕室台座領取活織圓盾。';
  } else if (!labEntered && !raidPrep) {
    main03Hint = '先進入迷宮並備足培養抑制劑，再展開深巢攻略。';
  } else if (!raidPrep) {
    main03Hint = `找維奧拉或哈根確認攻略備料（需備妥素材與抑制劑 15 瓶且已進迷宮；目前 ${inhibitorCount} 瓶），或直接深入擊敗菌母。`;
  } else {
    main03Hint = '穿過菌膜門，以培養抑制劑擊敗菌母。';
  }

  return [
    {
      id: 'main01',
      title: '01 無菌圈的規矩',
      status: main01Status,
      nextHint: main01Hint,
      flags: [
        { id: 'flag_f005_sterile_rule_learned', label: '習得無菌規矩', done: sterile },
        { id: 'flag_f005_vat_rented', label: '租用培養槽', done: vat },
        { id: 'flag_f005_first_strain_cultured', label: '領取培養成品', done: cultured },
      ],
    },
    {
      id: 'main02',
      title: '02 路被吃掉了',
      status: main02Status,
      nextHint: main02Hint,
      flags: [
        { id: 'flag_f005_inhibitor_brewed', label: '備妥培養抑制劑', done: inhibitor },
        { id: 'flag_f005_teleport_circle_found', label: '發現挖掘場傳送陣', done: tpFound },
        { id: 'flag_f005_labyrinth_entered', label: '進入迷宮推進', done: labEntered },
      ],
    },
    {
      id: 'main03',
      title: '03 會呼吸的牆',
      status: main03Status,
      nextHint: main03Hint,
      flags: [
        { id: 'flag_f005_raid_prepared', label: '確認攻略備料', done: raidPrep },
        { id: 'flag_f005_mycelia_cleared', label: '擊敗菌母', done: cleared },
        { id: 'flag_f005_buckler_claimed', label: '領取活織圓盾', done: buckler },
      ],
    },
  ];
}

export function getCurrentGoalSummary(progress, ctx = {}) {
  const f = (progress && progress.flags) || {};
  const page = ctx && ctx.page === 'labyrinth' ? 'labyrinth' : 'overworld';
  const sterile = Boolean(f.flag_f005_sterile_rule_learned);
  const vat = Boolean(f.flag_f005_vat_rented);
  const cultured = Boolean(f.flag_f005_first_strain_cultured);
  const inhibitor = Boolean(f.flag_f005_inhibitor_brewed);
  const tpFound = Boolean(f.flag_f005_teleport_circle_found);
  const labEntered = Boolean(f.flag_f005_labyrinth_entered);
  const raidPrep = Boolean(f.flag_f005_raid_prepared);
  const cleared = Boolean(f.flag_f005_mycelia_cleared);
  const reward = Boolean(ctx && ctx.rewardGranted);
  const buckler = Boolean(f.flag_f005_buckler_claimed) || (cleared && reward);
  const inhibitorCount = Math.max(0, Math.floor(Number(ctx && ctx.inhibitorCount) || 0));
  const bossMaxHp = Number.isFinite(Number(ctx && ctx.bossMaxHp)) && Number(ctx.bossMaxHp) > 0
    ? Math.floor(Number(ctx.bossMaxHp))
    : 3;
  const bossHp = Number.isFinite(Number(ctx && ctx.bossHp))
    ? Math.max(0, Math.min(bossMaxHp, Math.floor(Number(ctx.bossHp))))
    : bossMaxHp;

  if (buckler) {
    return '主線完成！已取得「活織圓盾」，可自由探索與採集野生菌株。';
  }
  if (cleared) {
    return page === 'labyrinth'
      ? '前往深巢北側後方龕室台座，領取「活織圓盾」。'
      : '返回迷宮深巢北側後方龕室台座，領取「活織圓盾」。';
  }
  if (page === 'labyrinth') {
    if (bossHp < bossMaxHp && bossHp > 0) {
      return `以培養抑制劑削弱深巢菌母・米塞莉亞（剩餘 HP ${bossHp}/${bossMaxHp}）。`;
    }
    if (inhibitorCount <= 0) {
      return '備妥「培養抑制劑」再深入攻略菌母（南側傳送陣可回挖掘場）。';
    }
    if (!raidPrep && inhibitorCount < 15) {
      return `深入菌母之室（目前抑制劑 ${inhibitorCount} 瓶，可先回城補充或直接挑戰）。`;
    }
    return '穿過菌膜門，以培養抑制劑擊敗菌母。';
  }

  if (!cultured) {
    if (!sterile) return '找廣場東側「涅爾」學無菌規矩，了解培養槽用法。';
    if (!vat) return '前往東側培養槽互動租槽，開始培養菌株。';
    return '於東側培養槽選擇菌株完成培養並領取成品。';
  }
  if (!labEntered) {
    if (!inhibitor) return '採集野生菌株作基質，於東側培養槽以「靜苔」培育並領取「培養抑制劑」。';
    if (!tpFound) return '往北穿過熏蒸門，前往遠北遺跡挖掘場尋找傳送陣。';
    return '啟動遠北挖掘場深處的傳送陣，進入迷宮推進。';
  }
  if (!raidPrep) {
    return `備妥素材與 15 瓶抑制劑找維奧拉／哈根確認（目前 ${inhibitorCount} 瓶），或進迷宮攻略菌母。`;
  }
  return '經遠北挖掘場傳送陣進入迷宮，擊敗菌母。';
}
