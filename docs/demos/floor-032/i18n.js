// AI-assisted · Floor 032. Only UI-owned strings go through this table.
const pair = (name_zh, name_en) => ({ name_zh, name_en });
export const messages = {
  title: pair(
    '32 層 ｜ 藏風谷・晨市探索機制原型',
    'Floor 32 | Sheltered Vale Morning Market · Exploration Prototype',
  ),
  floor: pair('第 32 層', 'Floor 32'),
  floorName: pair('虹瀑群峰與藏風谷', 'Prism Falls and the Sheltered Vale'),
  subtitle: pair('晨市探索機制原型', 'Morning Market · Exploration Prototype'),
  prototype: pair('機制原型', 'Mechanics prototype'),
  bootModules: pair('正在載入遊戲模組…', 'Loading game modules…'),
  bootTerrain: pair('正在讀取藏風谷地形', 'Loading the Sheltered Vale'),
  bootMaterials: pair('正在建立環境材質', 'Preparing materials'),
  bootPlayer: pair('正在載入角色與裝備', 'Loading your character and gear'),
  skyPresetError: pair(
    '無法讀取藏風谷天空設定。請確認共用天空的 presets/floor-032.json，再重新載入。',
    'Could not load the Sheltered Vale sky. Check Shared Sky presets/floor-032.json and reload.',
  ),
  starError: pair(
    '共用星表載入失敗。請確認可讀取共用天空的 data/bsc5.bin，再重新載入。',
    'Could not load the shared star catalog. Check Shared Sky data/bsc5.bin and reload.',
  ),
  skyRequired: pair(
    '共用天空需要 WebGL 2 浮點或半浮點色彩緩衝區。請開啟硬體加速或改用支援的瀏覽器。',
    'Shared Sky needs a WebGL 2 float or half-float color buffer. Enable hardware acceleration or try a supported browser.',
  ),
  skyFallback: pair(
    '目前裝置不支援高動態範圍反射，場景改用半球光。',
    'HDR reflections are unavailable on this device. Using hemisphere lighting.',
  ),
  bootLighting: pair('正在準備場景光影', 'Setting up lighting'),
  retry: pair('重新載入', 'Reload'),
  moduleError: pair(
    '無法載入遊戲模組，請檢查連線後重試。',
    'Could not load the game modules. Check your connection and try again.',
  ),
  loadError: pair('載入失敗，請重新載入頁面。', 'Loading failed. Please reload the page.'),
  drawError: pair('WebGL 繪圖失敗 {code}', 'WebGL rendering failed ({code}).'),
  syncError: pair(
    '繪圖同步失敗，請重新載入頁面。',
    'Graphics sync failed. Please reload the page.',
  ),
  timeoutError: pair(
    '繪圖等待逾時，請重新載入頁面。',
    'Rendering timed out. Please reload the page.',
  ),
  contextError: pair(
    '繪圖中斷，請重新載入頁面。',
    'Graphics context lost. Please reload the page.',
  ),
  recoverDisplay: pair(
    '繪圖中斷。請先匯出目前進度，再重新載入。',
    'Graphics interrupted. Export your current progress before reloading.',
  ),
  checkDownload: pair(
    '已要求下載。請確認檔案已儲存，再重新載入。',
    'Download requested. Check that the file was saved before reloading.',
  ),
  exportError: pair(
    '無法匯出目前進度，請保留此分頁並重試。',
    'Could not export. Keep this tab open and try again.',
  ),
  terrainMissing: pair('找不到 V5 地形', 'V5 terrain could not be found.'),
  terrainFormat: pair('地形格式不符', 'Invalid terrain format.'),
  terrainIndex: pair('地形索引超出範圍', 'Terrain index out of range.'),
  terrainVersion: pair('V5 網格版本不符', 'Incompatible V5 mesh version.'),
  avatarMissing: pair('共用跑姿未載入', 'The shared run animation did not load.'),
  avatarSkin: pair('共用角色缺少可見蒙皮', 'The shared character has no visible skinned mesh.'),
  avatarFoot: pair('共用角色腳底取樣失敗', 'Could not sample the character’s feet.'),
  avatarGear: pair('裝備載入失敗 {name}', 'Could not load gear: {name}'),
  shadowJoint: pair('找不到陰影關節 {name}', 'Missing shadow joint {name}'),
  level: pair('等級', 'Level'),
  levelShort: pair('LV: {level}', 'LV: {level}'),
  hp: pair('HP　{hp} / {max}', 'HP　{hp} / {max}'),
  experience: pair('EXP　{exp}　·　{col} Col', 'EXP　{exp} · {col} Col'),
  compass: pair('北', 'N'),
  menu: pair('主選單', 'Main menu'),
  openMenu: pair('主選單 M', 'Main menu (M)'),
  jump: pair('跳躍', 'Jump'),
  openMap: pair('開啟地圖', 'Open map'),
  back: pair('返回', 'Back'),
  close: pair('關閉', 'Close'),
  profile: pair('角色', 'Status'),
  storage: pair('裝備', 'Gear'),
  skills: pair('技能', 'Skills'),
  journal: pair('日誌', 'Journal'),
  map: pair('地圖', 'Map'),
  settings: pair('設定', 'System'),
  guide: pair(
    'WASD 移動　拖曳環視　V 視角　M 選單　P 標記',
    'WASD Move · Drag to look · V View · M Menu · P Pin',
  ),
  keyConflict: pair(
    '重疊按鍵優先使用技能。按 Shift 加該鍵執行探索，或至技能頁改鍵。',
    'Skill keys take priority. Hold Shift for exploration or remap in Skills.',
  ),
  coords: pair('東 {x}　北 {y} m', 'E {x} · N {y} m'),
  readout: pair('{fps} FPS　{coords}　{angle}°', '{fps} FPS · {coords} · {angle}°'),
  zoneGate: pair('轉移門廣場', 'Gate Plaza'),
  zoneMarket: pair('藏風谷晨市', 'Vale Morning Market'),
  zoneBridge: pair('虹瀑石橋', 'Prism Falls Bridge'),
  zoneTrail: pair('巨木步道', 'Great Tree Trail'),
  zoneSafety: pair('FLOOR 32　／　安全區', 'FLOOR 32 / SAFE ZONE'),
  safe: pair('圈內', 'Safe zone'),
  gearView: pair('檢視隨身裝備', 'View your gear'),
  explore: pair('探索', 'Explored'),
  equipped: pair('目前裝備', 'Equipped'),
  explorationLog: pair('探索記錄', 'Exploration log'),
  pinCount: pair('{n} 筆標記', 'Pins: {n}'),
  files: pair('本機存檔', 'Local save'),
  fileActions: pair('匯入、匯出及復原', 'Import, export or restore'),
  fileIntro: pair(
    '本試玩版在此瀏覽器使用一個獨立存檔。更換名稱不會重置探索進度。快捷鍵另由共用模組保存。',
    'This demo has its own browser save. Renaming keeps your progress. Shared shortcuts are saved separately.',
  ),
  nickname: pair('本層暱稱', 'Floor nickname'),
  rename: pair('儲存暱稱', 'Save nickname'),
  floorOnly: pair('只變更第 32 層', 'Changes Floor 32 only'),
  export: pair('匯出試玩存檔', 'Export demo save'),
  exportHint: pair('含裝備、進度和地圖標記', 'Includes gear, progress and pins'),
  import: pair('匯入試玩存檔', 'Import demo save'),
  importHint: pair('限第 32 層試玩版 JSON', 'Floor 32 demo JSON only'),
  undo: pair('復原匯入前的存檔', 'Restore previous save'),
  undoHint: pair('保留最近一次匯入前的備份', 'Use the backup from before the last import'),
  renameInvalid: pair(
    '請輸入 1 至 18 字的暱稱，限文字、數字、空格、底線、句點或連字號。',
    'Use 1–18 characters. Letters, numbers, spaces, underscores, periods and hyphens only.',
  ),
  renameSaved: pair('已儲存本層暱稱。', 'Floor nickname saved.'),
  renameTemporary: pair('暱稱僅在這次試玩生效。', 'Nickname set for this session only.'),
  confirmLoad: pair(
    '載入 {handle} 的進度？目前的進度會先備份。',
    'Load the save for {handle}? Your current progress will be backed up first.',
  ),
  fileError: pair(
    '讀取失敗，請檢查存檔格式或儲存空間。目前的進度未變更。',
    'Could not read the save. Check the format or available storage. Your progress is unchanged.',
  ),
  saveUnavailable: pair('無法自動存檔', 'Autosave unavailable'),
  saveError: pair(
    '無法自動保存，請用角色選單匯出存檔',
    'Autosave failed. Export your save from Status.',
  ),
  recovered: pair(
    '存檔異常，已備份原檔並改用新進度',
    'Invalid save. Original backed up. Starting fresh.',
  ),
  carried: pair('隨身裝備', 'Carried gear'),
  primaryEquipped: pair('主手　·　已裝備', 'Main hand · Equipped'),
  primarySwitch: pair('主手　·　換上', 'Main hand · Equip'),
  primaryCurrent: pair('目前主手', 'Current main hand'),
  gear_sword: pair('新手單手直劍', 'Beginner’s sword'),
  gear_rapier: pair('精鋼細劍', 'Steel rapier'),
  gear_coat: pair('共用主角大衣', 'Character coat'),
  fixedCoat: pair('隨模型固定', 'Part of the character model'),
  gear_boots: pair('山徑皮靴', 'Trail boots'),
  slots: pair('足部　{boots}　　副手、飾品　空', 'Feet: {boots} · Off hand and accessories: empty'),
  bag: pair('背包　／　香草 × {n}', 'Bag / Herbs × {n}'),
  pears: pair('香草烤梨 × {n}', 'Herb-roasted pears × {n}'),
  eat: pair('食用　·　回復最多 80 HP', 'Eat · Restore up to 80 HP'),
  equipment: pair('確認換裝', 'Change gear'),
  equip: pair('確認換上', 'Equip'),
  cancel: pair('取消', 'Cancel'),
  skillBar: pair('技能快捷欄', 'Skill shortcuts'),
  sharedSlots: pair('共用快捷欄', 'Shared shortcuts'),
  sharedHint: pair(
    '與第 1 層共用，改鍵後請重載其他分頁。圈內僅預覽光效。',
    'Shared with Floor 1. Reload other tabs after changes. Safe zones show effects only.',
  ),
  chooseHint: pair('先選技能，再點下方欄位登錄。', 'Choose a skill, then select a slot below.'),
  skill0: pair('水平斬', 'Horizontal'),
  skill1: pair('斜斬', 'Slant'),
  skill2: pair('垂直斬', 'Vertical'),
  skillEmpty: pair('空欄', 'Empty'),
  selected: pair('◆ 已選取', '◆ Selected'),
  preview: pair('預覽{skill}', 'Preview {skill}'),
  previewZone: pair('{skill}　·　安全區預覽', '{skill} · Safe zone preview'),
  previewBusy: pair('動作中', 'In progress'),
  manage: pair('{skill}　[{key}] · 右鍵管理', '{skill} [{key}] · Right-click to edit'),
  slotAction: pair('登錄或解除', 'Assign or clear'),
  slotKey: pair('欄位 {n} 快捷鍵', 'Shortcut for slot {n}'),
  slotLabel: pair('欄位 {n}，{skill}，登錄或解除', 'Slot {n}, {skill}, assign or clear'),
  slotHint: pair(
    '點已選欄位可解除，其他欄位可交換。用下拉選單改鍵。',
    'Select the active slot to clear it or another to swap. Use the lists to change keys.',
  ),
  slotChanged: pair('已更新此瀏覽器的共用快捷欄。', 'Shared shortcuts updated in this browser.'),
  slotStale: pair(
    '其他分頁已更改快捷欄。請重載本頁再編輯。',
    'Shortcuts changed in another tab. Reload this page before editing.',
  ),
  slotTemporary: pair(
    '儲存空間不可用，僅在本頁生效。',
    'Storage unavailable. Changes apply to this page only.',
  ),
  assigned: pair('已登錄　[ {key} ]', 'Assigned to [ {key} ]'),
  notAssigned: pair('未登錄', 'Unassigned'),
  clearSlot: pair('解除{skill}？', 'Clear {skill}?'),
  assignSlot: pair('登錄{skill}至 [{key}]？', 'Assign {skill} to [{key}]?'),
  reassign: pair('仍可隨時重新登錄。', 'You can assign it again at any time.'),
  swapSlot: pair('{skill}將移至 [{key}]。', '{skill} will move to [{key}].'),
  useSlot: pair('使用此快捷鍵或點按畫面圖示即可發動。', 'Press the key or tap the icon to use it.'),
  replaceSlot: pair('會替換此欄的{skill}。', 'This replaces {skill} in this slot.'),
  journalTitle: pair('晨市的香氣　·　自由體驗', 'Market aromas · Optional'),
  baked: pair('烤梨完成 {n} 次，可重複體驗。', 'Pears roasted: {n}. You can bake again.'),
  withHerb: pair(
    '帶著香草到東邊的烤梨攤按 E。',
    'Take your herbs to the pear stall on the east side and press E.',
  ),
  noHerb: pair(
    '從轉移門往北，在左邊花草店靠近盆栽按 E 領香草，再到對面烤梨。',
    'Walk north from the gate. Press E near the pots on your left to pick up herbs, then roast a pear across the street.',
  ),
  visited: pair(
    '已品嚐烤梨 {eaten} 次　·　已到訪 {seen} / 8',
    'Pears eaten: {eaten} · Visited: {seen} / 8',
  ),
  landmarks: pair('地標記錄', 'Landmarks'),
  landmarksHint: pair('查看所在位置和地標', 'View your location and landmarks'),
  addPin: pair('標記此處', 'Mark this spot'),
  exportPrivacy: pair(
    '檔案含原角色及其他樓層資料，請勿公開。',
    'Includes the original character and other floors. Keep this file private.',
  ),
  exportPins: pair('匯出存檔與標記', 'Export save and pins'),
  pin: pair('標記位置', 'Add pin'),
  note: pair('標記說明', 'Pin description'),
  noteHint: pair(
    '例如：橋面接縫、卡住、視角遮擋',
    'Example: bridge seam, stuck spot, blocked view',
  ),
  record: pair('儲存位置和視角', 'Save position and view'),
  pinFull: pair('標記已達 1000 筆。', 'Pin limit reached (1,000).'),
  autoPin: pair('觀察點 {n}', 'Viewpoint {n}'),
  vale: pair('藏風谷', 'Sheltered Vale'),
  travel: pair('前往', 'Travel'),
  unseen: pair('未到訪', 'Unvisited'),
  mapHint: pair(
    '北向上，東西放大。藍箭頭是你，點已到訪地名傳送。',
    'North up. East–west scale enlarged. The blue arrow marks you. Select a visited stop to travel.',
  ),
  route: pair(
    '藏風谷步道，北向上。水藍箭頭為你的位置，橙點是已到訪地標',
    'Sheltered Vale trail, north up. The blue arrow marks you. Orange dots show visited landmarks.',
  ),
  falls: pair('虹瀑', 'Falls'),
  stop_gate: pair('轉移門', 'Gate'),
  stop_flower: pair('花草店', 'Florist'),
  stop_pear: pair('烤梨攤', 'Pear stall'),
  stop_market: pair('藏風谷市集', 'Market'),
  stop_bridge: pair('石橋南端', 'South bridge'),
  stop_look: pair('橋心觀景亭', 'Pavilion'),
  stop_trail: pair('巨木步道', 'Tree trail'),
  stop_end: pair('森林步道終點', 'Trail end'),
  desc_gate: pair(
    '回到街口，或選擇已走過的地標。',
    'Return to the entrance or select a visited landmark.',
  ),
  desc_flower: pair('向攤主借籃，領取當季香草。', 'Borrow a basket and collect seasonal herbs.'),
  desc_pear: pair(
    '帶一份香草到共用烤爐，換一顆香草烤梨。',
    'Bring herbs to the shared oven for a roasted pear.',
  ),
  desc_market: pair(
    '街心。往北走到石橋，向南回到轉移門。',
    'Market square. Go north to the bridge or south to the gate.',
  ),
  desc_bridge: pair(
    '沿橋北行，橋中央有休息亭。',
    'Follow the bridge north to the pavilion halfway across.',
  ),
  desc_look: pair('面向東方，觀察水霧與山谷。', 'Look east over the mist and the valley.'),
  desc_trail: pair(
    '林蔭下的石徑，往南可由原路返回。',
    'A shaded stone path. Head south to retrace your steps.',
  ),
  desc_end: pair(
    '本次試走終點。可隨時回到市集。',
    'End of the demo trail. Return to the market at any time.',
  ),
  relocated: pair('此處有障礙，已移至附近空地。原標記已保留。', 'Moved to clear ground nearby. Saved pins are unchanged.'),
  blocked: pair('此處無法站立', 'You cannot stand here.'),
  alreadyHerb: pair(
    '你已有香草，可以到對面烤梨。',
    'You already have herbs. Roast a pear across the street.',
  ),
  needHerb: pair(
    '先到對面花草店領一份香草。',
    'Pick up herbs at the florist across the street first.',
  ),
  tradeFull: pair('背包已滿。', 'Your bag is full.'),
  tradeHerb: pair(
    '取得當季香草，對面的烤梨攤有共用烤爐。',
    'Herbs collected. Use the oven at the pear stall opposite.',
  ),
  tradePear: pair('烤好了！香草烤梨已放進背包。', 'Done! A roasted pear is in your bag.'),
  tradeEat: pair('吃下了溫熱的香草烤梨。', 'You ate a warm herb-roasted pear.'),
  tradeNone: pair('目前沒有可用材料。', 'No ingredients available.'),
  arrived: pair('到訪　{name}', 'Visited · {name}'),
  prompt: pair('E　{name}　{action}', 'E · {name} · {action}'),
  gather: pair('領香草', 'Collect herbs'),
  roast: pair('烤梨', 'Roast a pear'),
  inspect: pair('查看', 'Inspect'),
  preferences: pair('偏好設定', 'Preferences'),
  quality: pair('畫質', 'Quality'),
  auto: pair('自動', 'Auto'),
  detail: pair('精細', 'Detail'),
  smooth: pair('流暢', 'Smooth'),
  lighting: pair('光照', 'Lighting'),
  sync: pair('同步', 'Sync'),
  syncHint: pair('跟隨全塔時鐘（日本時間）', 'Follow the tower clock (Japan Standard Time)'),
  dawn: pair('清晨', 'Dawn'),
  day: pair('白晝', 'Day'),
  dusk: pair('黃昏', 'Dusk'),
  night: pair('夜晚', 'Night'),
  language: pair('語言', 'Language'),
  language_zh: pair('繁體中文', '繁體中文'),
  language_en: pair('English', 'English'),
  show: pair('觀測模式', 'Show FPS'),
  tools: pair('觀測工具 ›', 'Field notes ›'),
  skip: pair('略過登入動畫', 'Skip login animation'),
  quiet: pair('減少動態效果', 'Reduce motion'),
  radar: pair('顯示小地圖', 'Show minimap'),
  muted: pair('靜音', 'Mute'),
  effects: pair('系統音效', 'Effects'),
  music: pair('背景音樂', 'Music'),
  musicUnavailable: pair('音樂無法播放，其他音效仍可用。', 'Music unavailable. Other sounds still work.'),
  trialProfile: pair('晨市試玩', 'Market trial'),
  sourceProfile: pair('匯入角色 · 唯讀', 'Imported character · Read only'),
  sourceStats: pair('第 {floor} 層　·　等級 {level}', 'Floor {floor} · Level {level}'),
  sourcePreview: pair('可預覽主手外觀　{gear}', 'Main hand preview · {gear}'),
  sourcePreserved: pair('未支援的物品會隨原角色保留。', 'Unsupported items stay with the original character.'),
  sourceHint: pair('晨市試玩不會消耗原角色的 Col 或道具。', 'Trading here leaves your original Col and items untouched.'),
  ambient: pair('環境音量', 'Ambience'),
  volumeHint: pair('每次進入預設靜音。', 'Muted on each visit.'),
  soundError: pair('無法啟用音效，請再試一次。', 'Audio unavailable. Please retry.'),
  home: pair('回到登入畫面', 'Return to login'),
  tower: pair('返回百層觀測塔', 'Back to tower'),
  help: pair('操作手冊', 'Controls'),
  walk: pair('晨市試走', 'Market walk'),
  move: pair(
    'WASD 移動　Q 慢走　Shift 衝刺　空白鍵跳躍',
    'WASD Move · Q Walk · Shift Sprint · Space Jump',
  ),
  view: pair('拖曳轉向　方向鍵環視　滾輪調距離', 'Drag to turn · Arrows Look · Scroll to zoom'),
  interact: pair(
    'V 切換人稱　E 互動　技能鍵預覽光效',
    'V View · E Interact · Skill keys Preview effects',
  ),
  open: pair('M 或右鍵下拉開選單　F 地圖', 'M or drag down with right button Menu · F Map'),
  pages: pair('I 裝備　K 技能　J 日誌', 'I Gear · K Skills · J Journal'),
  mark: pair('P 標記　R 回轉移門', 'P Add pin · R Return to gate'),
  hide: pair('Esc 關閉選單　H 隱藏介面', 'Esc Close menu · H Toggle HUD'),
  routeHint: pair(
    '從轉移門往北，穿過市集，過石橋到巨木步道。地標不必依序造訪。',
    'Head north from the gate through the market and across the bridge to the Great Tree Trail. Visit landmarks in any order.',
  ),
  localOnly: pair(
    '進度僅存在本瀏覽器，與正式遊戲分開。',
    'Progress stays in this browser, separate from the main game.',
  ),
};
let current = 'zh';
export const language = () => current;
export function setLanguage(value) {
  current = value === 'en' ? 'en' : 'zh';
  return current;
}
export function t(key, vars) {
  const entry = messages[key];
  const text = entry?.['name_' + current] ?? entry?.name_zh ?? key;
  return vars ? text.replace(/\{(\w+)\}/g, (_, name) => vars[name]) : text;
}
// The M5 state API returns fixed strings. Never pass a nickname or note to this adapter.
const trades = new Map(
  ['tradeFull', 'tradeHerb', 'tradePear', 'tradeEat', 'tradeNone'].map((k) => [
    messages[k].name_zh,
    k,
  ]),
);
export const tradeKey = (result) => trades.get(result) ?? 'tradeNone';

// Keep engine diagnostics in the console. Show only known messages and asset names.
const errors = new Map(
  [
    'terrainMissing',
    'terrainFormat',
    'terrainIndex',
    'terrainVersion',
    'avatarMissing',
    'avatarSkin',
    'avatarFoot',
  ].map((key) => [messages[key].name_zh, key]),
);
export function loadMessage(error) {
  const message = String(error?.message ?? '');
  if (message === 'Shared Sky · bsc5.bin') return t('starError');
  if (message === 'Shared Sky · floor-032.json') return t('skyPresetError');
  const key = errors.get(message);
  if (key) return t(key);
  for (const [id, prefix] of [
    ['avatarGear', '裝備載入失敗 '],
    ['shadowJoint', 'Missing shadow joint '],
  ]) {
    if (message.startsWith(prefix)) return t(id, { name: message.slice(prefix.length) });
  }
  return t('loadError');
}
