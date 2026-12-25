// 素材索引的搜尋規則，網頁 index.html 與 scripts/asset_index.mjs 共用。
// ai_assisted: true · human_reviewed: false

export const KINDS = { model: '模型', image: '貼圖與圖片', audio: '音檔', video: '影片', font: '字型', data: '其他資料' };

// 檔名多半是英文，用中文也要找得到。同一列視為同義，繁簡都列。
// 英文預設只要包含就算；前面加 = 的必須是完整的字（可加 s），例如 =wind 不會找到 window。
const TERMS = [
  // 建築
  ['橋', '桥', 'bridge'], ['門', '门', '大門', '大门', 'gate', '=door', 'doorway'], ['塔', 'tower', 'spire'],
  ['屋', '房', '房子', '房屋', '建築', '建筑', 'house', '=hut', 'home', 'cabin', 'cottage', '=bld', 'building'],
  ['城堡', '要塞', '堡壘', '堡垒', 'castle', 'citadel', 'fortress'], ['城', '城鎮', '城镇', '鎮', '镇', 'town', '=city', 'castle'], ['村', '村莊', '村庄', 'village'],
  ['牆', '墙', '牆壁', '墙壁', 'wall'], ['屋頂', '屋顶', 'roof'], ['樓梯', '楼梯', '階梯', '阶梯', 'stair'], ['地板', '地面', '地磚', '地砖', 'floor', 'ground', 'paving', 'cobble'],
  ['窗', '窗戶', '窗户', 'window'], ['柱', '柱子', 'pillar', 'column'], ['圍欄', '围栏', '柵欄', '栅栏', 'fence', 'railing'], ['商店', '市場', '市场', '=shop', 'store', 'market', 'stall'], ['廣場', '广场', 'plaza'],
  ['酒館', '酒馆', 'tavern', '=inn'], ['神殿', '寺廟', '寺庙', 'temple', 'shrine'], ['帳篷', '帐篷', '=tent'], ['迷宮', '迷宫', 'labyrinth', 'dungeon'], ['洞', '洞穴', '=cave'],
  // 物件
  ['椅', '椅子', 'chair', 'bench', 'stool'], ['桌', '桌子', '=table', '=desk'], ['床', '=bed'], ['箱', '箱子', '=chest', '=crate', '=box'], ['寶箱', '宝箱', '=chest'], ['桶', '木桶', 'barrel', 'bucket'],
  ['船', 'boat', '=ship', 'skiff', 'ferry'], ['車', '车', '=cart', 'wagon'], ['鐘', '钟', '=bell', 'clock'], ['燈', '灯', 'lamp', 'lantern', '=light', 'streetlight'], ['旗', '旗幟', '旗帜', 'flag', 'banner'],
  ['招牌', '告示', '=sign', 'signboard', 'notice'], ['繩', '绳', 'rope'], ['齒輪', '齿轮', '=gear', 'pulley', 'winch', 'ratchet'], ['噴泉', '喷泉', 'fountain'], ['水晶', '結晶', '结晶', 'crystal'], ['傳送', '传送', 'teleport'],
  ['藥水', '药水', 'potion'], ['藥草', '药草', '草藥', '草药', 'herb'], ['食物', '料理', '烹飪', '烹饪', 'food', 'cooking', 'stew'], ['鍛造', '锻造', '打鐵', '打铁', 'smith', 'anvil', 'foundry', 'forge'], ['礦', '矿', '礦石', '矿石', '=ore', 'quarry', 'pickaxe'],
  // 自然與材質
  ['樹', '树', '樹木', '树木', '=tree', 'willow', '=pine', 'bamboo'], ['森林', 'forest', 'woodland'], ['草', 'grass', '=reed'], ['花', 'flower'], ['葉', '叶', '葉子', '叶子', 'leaf', 'leaves', 'foliage'],
  ['石', '石頭', '石头', '岩', '岩石', 'rock', 'stone', 'boulder', 'cliff'], ['山', '山崖', 'mountain', 'cliff', 'ridge', 'alpine'], ['水', 'water', 'tide'], ['海', '海岸', '=sea', 'ocean', 'coast', 'shore', 'tidal'], ['港', '港口', 'harbor', 'harbour', '=dock'], ['河', 'river', 'stream'],
  ['雪', 'snow'], ['冰', '=ice', 'icicle', 'glacier'], ['雨', '=rain', 'raindrop'], ['風', '风', '=wind', '=gale', 'windmill'], ['沙', '沙漠', 'sand', 'desert'], ['火', 'fire', 'flame', 'brazier'], ['天空', '=sky', 'skybox'], ['夜', '夜晚', 'night'], ['泥', '泥土', '=mud', '=soil'],
  ['木', '木頭', '木头', '木材', 'wood', 'plank', 'timber', '=log', '=oak'], ['金屬', '金属', '鐵', '铁', 'metal', '=iron', 'steel', 'bronze'], ['布', '布料', 'cloth', 'fabric', 'canvas'], ['聖誕', '圣诞', 'christmas', 'xmas'],
  // 裝備
  ['劍', '剑', 'sword', 'rapier', 'blade'], ['斧', '斧頭', '斧头', '=axe'], ['盾', '盾牌', 'shield'], ['武器', 'weapon', '=arms'], ['盔甲', '鎧甲', '铠甲', '護甲', '护甲', 'armor', 'armour'],
  // 生物與人物
  ['螃蟹', '蟹', 'crab'], ['狼', 'wolf'], ['魚', '鱼', '=fish'], ['釣魚', '钓鱼', 'fishing', 'fisher'], ['鳥', '鸟', '小鳥', '小鸟', '=bird', 'gull', '=crow', '=owl'], ['龍', '龙', 'dragon'], ['馬', '马', 'horse'], ['羊', 'sheep', '=goat'], ['野豬', '野猪', '=boar'],
  ['蟲', '虫', '昆蟲', '昆虫', 'insect', '=bug', 'moth'], ['頭目', '首領', '首领', '王', 'boss'], ['怪物', '魔物', 'monster'], ['角色', '人物', '=npc', '=hero', '=player'], ['居民', '村民', 'villager', 'folk', 'people', '=npc'],
  ['騎士', '骑士', 'knight'], ['商人', '店主', 'merchant', 'vendor'], ['守衛', '守卫', '衛兵', '卫兵', '=guard'], ['小孩', '孩子', 'child'],
  // 介面與聲音
  ['頭像', '头像', 'portrait', 'avatar'], ['圖示', '圖標', '图标', '=icon'], ['音樂', '音乐', 'music', '=bgm', 'theme'], ['音效', '=sfx'], ['環境音', '环境音', 'ambient', 'ambience'], ['腳步', '脚步', '腳步聲', '脚步声', 'footstep', '=step'], ['戰鬥', '战斗', 'combat', 'battle'],
];

const plain = term => term.replace(/^=/, '');
const known = TERMS.flat().filter(term => /[^\x00-\x7f]/.test(term)).sort((a, b) => b.length - a.length);
const contains = (text, term) => (term[0] === '=' ? new RegExp(`(^|[^a-z])${plain(term)}s?(?![a-z])`).test(text) : text.includes(term));
const variants = word => TERMS.filter(group => group.some(term => plain(term) === word)).flat();
// 對照表沒有的組合詞，若能完整拆成已知的詞就拆開，例如「石橋」拆成石與橋，兩者都要符合。
function split(word) {
  const parts = [];
  for (let rest = word; rest;) {
    const term = known.find(item => rest.startsWith(item));
    if (!term) return [];
    parts.push(term);
    rest = rest.slice(term.length);
  }
  return parts;
}
// 同義詞不看 floor-015、floor15 這類樓層編號，否則「地板」會找到每一層的全部素材。
function matcher(word) {
  const floor = /^f(?:loor)?-?(\d{1,3})$/.exec(word)?.[1];
  if (floor) return text => text.startsWith(`floor-${floor.padStart(3, '0')}/`) || text.includes(`f${floor.padStart(3, '0')}`);
  const whole = variants(word), parts = split(word).map(part => [part, ...variants(part)]);
  const has = (text, options) => options.some(option => contains(text, option));
  return text => {
    const inside = text.replace(/floor[-_]?\d+/g, '');
    return text.includes(word) || has(inside, whole) || (parts.length > 1 && parts.every(options => has(inside, options)));
  };
}
// 「第 15 層」「15层」都換成 f015。
const floorWords = query => query.replace(/第?\s*(\d{1,3})\s*[層层樓楼]/g, (_, number) => ` f${number.padStart(3, '0')} `);
export const areaOf = path => path.split('/')[0];

// 每個詞都要符合。
export function searchAssets(items, { query = '', area = '', kind = '', missing = false } = {}) {
  const words = floorWords(query.toLowerCase()).split(/\s+/).filter(Boolean).map(matcher);
  return items.filter(item => {
    if (area && areaOf(item.path) !== area) return false;
    if (kind && item.kind !== kind) return false;
    if (missing && item.author && item.license) return false;
    const text = [item.path, item.id, item.name, item.note, item.author, item.license].filter(Boolean).join('\n').toLowerCase();
    return words.every(matches => matches(text));
  });
}
