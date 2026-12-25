// ai_assisted: true · human_reviewed: false
// Deterministic names, roles, and personalities for Brinehold town passers-by,
// East Saltledge villagers (Marin & Torren), and unnamed outer-disc residents.
// Pure data & hash math (no Three.js dependency). Guaranteed zero collisions with
// the 53 FOLK names (disc/story.js) and 11 core NPC_DEFS names (world-data.js).

export const ROLE_META = Object.freeze({
  guard:     { zh: '衛兵',     en: 'Guard' },
  merchant:  { zh: '攤商',     en: 'Vendor' },
  farmer:    { zh: '農人',     en: 'Farmer' },
  porter:    { zh: '搬運工',   en: 'Porter' },
  elder:     { zh: '老人',     en: 'Elder' },
  matron:    { zh: '婦人',     en: 'Townswoman' },
  fisher:    { zh: '漁夫',     en: 'Fisher' },
  walk:      { zh: '路人',     en: 'Passer-by' },
  buyer:     { zh: '客人',     en: 'Shopper' },
  crowd:     { zh: '居民',     en: 'Resident' },
  kid:       { zh: '孩子',     en: 'Kid' },
  cook:      { zh: '廚娘',     en: 'Cook' },
  salter:    { zh: '採鹽人',   en: 'Salter' },
  townsfolk: { zh: '主城行人', en: 'Townsfolk' }
});

// All pools strictly disjoint from the 53 FOLK + 11 NPC_DEFS + Marin/Torren names
const NAMES_KID = [
  ['米洛', 'Milo'], ['蒂娜', 'Tina'], ['波比', 'Poppy'], ['魯卡', 'Luka'],
  ['小貝', 'Bebe'], ['托比', 'Toby'], ['莉莉', 'Lily'], ['諾亞', 'Noah'],
  ['小豆', 'Bean'], ['琪琪', 'Kiki'], ['小莫', 'Mo'], ['阿米', 'Ami'],
  ['小安', 'Anni'], ['布魯', 'Blu'], ['妮妮', 'Nini'], ['小柯', 'Koko']
];

const NAMES_ELDER = [
  ['老伯特', 'Old Bert'], ['老法蘭茲', 'Old Franz'], ['阿爾伯特', 'Albert'], ['老赫爾曼', 'Old Hermann'],
  ['老瓦爾特', 'Old Walter'], ['老魯道夫', 'Old Rudolf'], ['老格奧爾格', 'Old Georg'], ['老海爾穆特', 'Old Helmut'],
  ['老康拉德', 'Old Konrad'], ['老維爾納', 'Old Werner'], ['老迪特里希', 'Old Dietrich'], ['老奧古斯特', 'Old August']
];

const NAMES_FEMALE = [
  ['克萊拉', 'Clara'], ['漢娜', 'Hannah'], ['蘇珊娜', 'Susanne'], ['瑪格麗特', 'Margret'],
  ['伊琳娜', 'Irina'], ['佩特拉', 'Petra'], ['莫妮卡', 'Monika'], ['烏蘇拉', 'Ursula'],
  ['布麗吉特', 'Brigitte'], ['卡琳', 'Karin'], ['薩賓娜', 'Sabine'], ['海倫娜', 'Helena'],
  ['法蘭西絲', 'Frances'], ['蕾娜特', 'Renate'], ['艾娃', 'Eva'], ['克里斯汀', 'Kristin'],
  ['露易絲', 'Luise'], ['波琳', 'Pauline'], ['米麗安', 'Miriam'], ['諾拉', 'Nora'],
  ['特蕾莎', 'Theresa'], ['阿斯特麗', 'Astrid'], ['弗里達', 'Frieda'], ['伊莎貝爾', 'Isabel']
];

const NAMES_MALE = [
  ['盧卡斯', 'Lukas'], ['史蒂芬', 'Stefan'], ['馬丁', 'Martin'], ['湯瑪斯', 'Thomas'],
  ['丹尼爾', 'Daniel'], ['克里斯', 'Chris'], ['安德烈', 'Andre'], ['揚', 'Jan'],
  ['提姆', 'Tim'], ['保羅', 'Paul'], ['班傑明', 'Benjamin'], ['賽巴斯汀', 'Sebastian'],
  ['尤根', 'Jurgen'], ['烏韋', 'Uwe'], ['雷納', 'Rainer'], ['貝恩德', 'Bernd'],
  ['霍爾格', 'Holger'], ['米夏埃爾', 'Michael'], ['托斯滕', 'Torsten'], ['法蘭克', 'Frank'],
  ['亨利克', 'Henrik'], ['克勞迪斯', 'Claudius'], ['阿克塞爾', 'Axel'], ['馬提亞斯', 'Matthias']
];

const TRAITS = [
  ['務實', 'Practical'], ['愛碎念', 'Chatty'], ['謹慎', 'Cautious'],
  ['直爽', 'Blunt'], ['愛看熱鬧', 'Curious'], ['冷幽默', 'Dry-humored'],
  ['急躁', 'Impatient'], ['老派', 'Old-school']
];

function mixHash(n, salt = 0) {
  let h = Math.imul((n | 0) ^ (salt | 0), 2654435761);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return (h ^ (h >>> 16)) >>> 0;
}

function pickName(pool, seed) {
  const pair = pool[seed % pool.length];
  return { nameZh: pair[0], nameEn: pair[1] };
}

/** Resolves effective role & deterministic persona for an unnamed outer-disc resident. */
export function personaForDiscNpc(q) {
  const idx = Number.isFinite(q?.idx) ? q.idx : 0;
  const rawRole = q?.role || 'crowd';
  const type = q?.type || q?.look || '';

  // Enforce strict age/model consistency: child model -> kid, elder model -> elder
  let roleKey = rawRole;
  if (type === 'child') roleKey = 'kid';
  else if (type === 'elder' && roleKey !== 'merchant' && roleKey !== 'guard') roleKey = 'elder';
  if (!ROLE_META[roleKey]) roleKey = 'crowd';

  const h1 = mixHash(idx + 17, 0x51f15);
  const h2 = mixHash(idx + 73, 0x9e377);

  let pool;
  if (roleKey === 'kid') {
    pool = NAMES_KID;
  } else if (roleKey === 'elder') {
    pool = NAMES_ELDER;
  } else if (roleKey === 'matron' || roleKey === 'cook' || type === 'matron' || type === 'baker' || type === 'crowd_f1' || type === 'crowd_f2' || type === 'herbalist') {
    pool = NAMES_FEMALE;
  } else if (roleKey === 'guard' || roleKey === 'porter' || type === 'gateguard' || type === 'spearman' || type === 'knight' || type === 'smith' || type === 'porter' || type === 'crowd_m1' || type === 'crowd_m2') {
    pool = NAMES_MALE;
  } else {
    pool = (h1 & 1) ? NAMES_FEMALE : NAMES_MALE;
  }

  const { nameZh, nameEn } = pickName(pool, h1);
  const trait = TRAITS[h2 % TRAITS.length];
  const rm = ROLE_META[roleKey];
  return {
    id: `disc:${idx}`,
    idx,
    roleKey,
    roleZh: rm.zh,
    roleEn: rm.en,
    nameZh,
    nameEn,
    traitZh: trait[0],
    traitEn: trait[1],
    site: q?.site || ''
  };
}

/** Resolves deterministic persona for a Brinehold main-town passer-by (world-crowd.js). */
export function personaForTownCrowd(m) {
  const idx = Number.isFinite(m?.index) ? m.index : 0;
  const h1 = mixHash(idx + 31, 0x15c0d);
  const h2 = mixHash(idx + 97, 0x7f4a7);

  let roleKey = 'townsfolk';
  let pool;
  if (m?.kid) {
    roleKey = 'kid';
    pool = NAMES_KID;
  } else if (m?.elder) {
    roleKey = 'elder';
    pool = NAMES_ELDER;
  } else if (m?.female) {
    pool = NAMES_FEMALE;
  } else {
    pool = NAMES_MALE;
  }

  const { nameZh, nameEn } = pickName(pool, h1);
  const trait = TRAITS[h2 % TRAITS.length];
  const rm = ROLE_META[roleKey];
  return {
    id: `crowd:${idx}`,
    idx,
    roleKey,
    roleZh: rm.zh,
    roleEn: rm.en,
    nameZh,
    nameEn,
    traitZh: trait[0],
    traitEn: trait[1],
    site: 'brinehold'
  };
}

/** East Saltledge villagers (formerly toast-only villager_talk in world-fill.js). */
export const EAST_VILLAGERS = Object.freeze({
  marin: {
    id: 'villager:marin',
    shortId: 'marin',
    nameZh: '老鹽婦・瑪琳',
    nameEn: 'Marin the Salt-Wife',
    roleZh: '索爾特崖鹽市攤主',
    roleEn: 'Saltledge Market Vendor',
    roleKey: 'merchant',
    shopId: 'saltledge_market',
    site: 'saltledge',
    quoteZh: '「索爾特崖曬出的粗鹽比主城便宜三成。想買煙燻魚排或鹽漬餌筐，直接點市集攤位就行啦！」',
    quoteEn: '“Saltledge sun-dried salt runs thirty percent cheaper than Brinehold. Need smoked fillets or anti-rust oil? Take a look at what I’ve got on the counter.”'
  },
  torren: {
    id: 'villager:torren',
    shortId: 'torren',
    nameZh: '候船管理員・托倫',
    nameEn: 'Torren the Ferry Master',
    roleZh: '東岸懸索渡口站務',
    roleEn: 'East Cableway Station Master',
    roleKey: 'guard',
    shopId: null,
    site: 'saltledge',
    quoteZh: '「吊籠跨過眼前這 116 公尺峽口只要十幾秒，不過陣風超過 14 m/s 瑪爾塔那頭就會拉紅旗停駛。」',
    quoteEn: '“The cage crosses this 116-meter gorge in under twenty seconds—long as crosswinds stay under 14 m/s. Anything harder and Marta hoists the red flag on the west tower.”'
  }
});
