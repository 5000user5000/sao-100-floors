// Floor 030 world data — numbers/names from floors/floor-030/* (README/boss/design-spec/sword-skills).
// Canon: Floor 30 is NOT depicted in the original work; only anchor is the multiple-of-ten boss
// strength rule (second only to quarter floors). Tricampana, Thirty Rain Bells, NPCs, quests,
// boss and all demo values: [Original to this project]. Neighbor Floor 31 merged as 界碑深林與墨線驛市.
export const DATA = {
  floor: 30, pad: '030',
  titleZh: '聽雨驛特里鐘與三十雨鐘', titleEn: 'Tricampana & The Thirty Rain Bells',
  subtitle: 'FLOOR 030 // TRICAMPANA & THE THIRTY RAIN BELLS',
  diameterKm: 7.1, levelBand: [42, 48], playerLevel: 45, playerHp: 8236,
  kelvinNoon: 5600, kelvinSunset: 2900, steelVisibility: 25,
  palette: { sky: 0x8fb4cc, fog: 0xa9bfc9, ground: 0x4d6b52, accent: 0x7fd4c1, danger: 0x5b8def, foliage: 0x2e5d43, flower: 0xcfe8ff, stone: 0x33383f },
  weather: 'rain', motif: [392.0, 493.88, 587.33], // three-note reporting motif [Original]
  innCol: [350, 650], potionCol: 220,
  zones: [
    { id: 'tricampana', nameZh: '聽雨驛特里鐘', nameEn: 'Tricampana', pos: [0, 0], r: 34, tag: 'safe_zone' },
    { id: 'terraces', nameZh: '雨幕梯田與針葉林', nameEn: 'Rain Terraces', pos: [55, 30], r: 34, tag: 'field' },
    { id: 'silverpool', nameZh: '湖底銀沙沉澱池', nameEn: 'Silver-Sand Pool', pos: [95, -25], r: 30, tag: 'field' },
    { id: 'drainage', nameZh: '黑岩排水峽', nameEn: 'Blackrock Drainage Gorge', pos: [130, 25], r: 32, tag: 'field' },
    { id: 'labyrinth', nameZh: '排水鐘樓迷宮', nameEn: 'Drainage Bell Labyrinth', pos: [165, -10], r: 26, tag: 'labyrinth' },
  ],
  npcs: [
    { id: 'mira', nameZh: '米拉・聽雨', nameEn: 'Mira Rainlistener', roleZh: '特里鐘守鐘人 / 雨鐘名冊管理者【原創】', pos: [-8, 6], color: 0x2e7d8b,
      lines: ['鐘沒響，不代表人沒事；鐘響了，才知道要等誰。', '一聲出發、兩聲抵達、三聲撤退。失聯的鐘，不敲。【原創NPC】'],
      boundary: '只知 30 層雨鐘與名冊；不定義 29／31 層未定稿內容。' },
    { id: 'simon', nameZh: '賽門・雨棚', nameEn: 'Simon Raincanopy', roleZh: '雲帆商隊雨具商【原創】', pos: [10, -8], color: 0xb5892e,
      lines: ['雨具、乾糧、黑岩重鐵——商隊的貨，童叟無欺。', '回聲驛（29層）那邊的鐘聲會自己回來，聽雨驛這邊靠人敲。'],
      boundary: '只知商隊路線與已驗證情報；未走完的路線不賣。' },
    { id: 'bruno', nameZh: '布魯諾・黑岩', nameEn: 'Bruno Blackrock', roleZh: '排水工匠 / 水門維修師【原創】', pos: [128, 30], color: 0x5a4632,
      lines: ['水位標尺看這裡。鐘序亂了，先查繩索，再查人。', '排水閘開了，水退了，路就出來了。'],
      boundary: '只懂水門、繩索與鐘錘；不懂 Boss 房內部機關全貌。' },
    { id: 'aira', nameZh: '艾拉・名冊', nameEn: 'Aira Ledger', roleZh: '獨行者名冊登記員【原創】', pos: [-14, -10], color: 0x6b5b97,
      lines: ['獨行者也要登記。沒人知道你在哪，不叫自由，叫失聯。', '名冊最後一欄留給第 31 聲——還沒敲的那一聲。'],
      boundary: '不定義 31 層主題；名冊只記錄已回報者。' },
  ],
  monsters: [
    { id: 'squirrel', nameZh: '雨針松鼠 Lv.42【原創】', nameEn: 'Rain-Needle Squirrel Lv.42', pos: [58, 38], hp: 2600, atkPct: 0.07, exp: 4200, col: 380, color: 0x7a5a3a, scale: 0.7, canon: false },
    { id: 'crab', nameZh: '黑岩排水蟹 Lv.44【原創】', nameEn: 'Blackrock Drainage Crab Lv.44', pos: [132, 18], hp: 4200, atkPct: 0.1, exp: 5600, col: 620, color: 0x4a4f57, scale: 1.0, canon: false },
    { id: 'wolf', nameZh: '針葉狼 Lv.46【原創】', nameEn: 'Conifer Wolf Lv.46', pos: [98, -32], hp: 4800, atkPct: 0.12, exp: 6400, col: 540, color: 0x3d4a42, scale: 1.05, canon: false },
  ],
  skills: [
    { id: 'skill-f030-1h-rain-arc', nameZh: '雨弧斬', nameEn: 'Rain Arc', preMs: 200, postMs: 560, hits: [0.95, 1.2], color: '#a8d8ff' },
    { id: 'skill-f030-rapier-bell-thrust', nameZh: '鐘鳴突刺', nameEn: 'Bell Thrust', preMs: 240, postMs: 680, hits: [1.5], color: '#cfe8ff' },
    { id: 'skill-f030-shield-drainage-stance', nameZh: '排水盾勢', nameEn: 'Drainage Stance', preMs: 180, postMs: 480, hits: [0.6], color: '#9fb4c8' },
  ],
  quest: {
    id: 'quest-f030-bell-calibration', titleZh: '校鐘與回報（原創任務鏈）', titleEn: 'Bell Calibration & Reporting (original quest chain)',
    steps: [
      { type: 'npc', target: 'mira', textZh: '向米拉領取校鐘任務（承接 29 層未完路線信物）', flag: 'flag_f029_unfinished_route_to_f030' },
      { type: 'zone', target: 'terraces', textZh: '前往雨幕梯田校準第一座雨鐘' },
      { type: 'zone', target: 'silverpool', textZh: '前往湖底銀沙沉澱池校準第二座雨鐘' },
      { type: 'npc', target: 'bruno', textZh: '向布魯諾確認排水閘與水位標尺' },
      { type: 'npc', target: 'mira', textZh: '回報米拉，三十雨鐘校準完成', flag: 'flag_f030_thirty_bells_calibrated' },
      { type: 'npc', target: 'aira', textZh: '向艾拉登記名冊，留下未敲的第 31 聲指向 31 層', flag: 'flag_f030_bell_ledger_to_f031' },
      { type: 'zone', target: 'labyrinth', textZh: '前往排水鐘樓迷宮，準備挑戰三十鐘守衛（boss.html）' },
    ],
    rewardCol: 2500,
  },
  crossFlagsIn: ['flag_f029_unfinished_route_to_f030'], crossFlagsOut: ['flag_f030_bell_ledger_to_f031'],
  boss: {
    id: 'boss-floor-030', nameZh: '三十鐘守衛・卡里翁', nameEn: 'The Thirty-Bell Warden', bars: 6, barHp: 30000,
    antiCrystal: false, mechanic: 'water-bells',
    laZh: '第三十鐘的回報鈴（原創）', laEn: 'Reporting Bell of the Thirtieth Bell (original)',
    attacks: [
      { nameZh: '鐘舌橫擺', telegraphS: 0.9, pctTank: 0.21, pctDps: 0.35, radius: 14 },
      { nameZh: '雨鏈抽擊', telegraphS: 0.8, pctTank: 0.14, pctDps: 0.24, radius: 16 },
      { nameZh: '低鐘震盪', telegraphS: 1.1, pctTank: 0.28, pctDps: 0.4, radius: 20 },
      { nameZh: '配重落錘', telegraphS: 1.2, pctTank: 0.45, pctDps: 0.7, radius: 10 },
      { nameZh: '終局低鳴', telegraphS: 1.5, pctTank: 0.55, pctDps: 0.85, radius: 24 },
    ],
  },
};
export const SAVE_KEY = 'sao_floor030_save';
export function loadState() { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch { return {}; } }
export function saveState(s) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch {} }
