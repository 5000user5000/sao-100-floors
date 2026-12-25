// 素材索引的搜尋規則，網頁 index.html 與 scripts/asset_index.mjs 共用。
// ai_assisted: true · human_reviewed: false

export const KINDS = { model: '模型', image: '貼圖與圖片', audio: '音檔', video: '影片', font: '字型', data: '其他資料' };

// 檔名多半是英文，用中文也要找得到。同一列視為同義，繁簡都列。
const TERMS = [
  ['橋', '桥', 'bridge'], ['門', '门', 'gate', 'door'], ['塔', 'tower', 'spire'], ['屋', '房', 'house', 'hut', 'home'],
  ['城堡', '要塞', '堡壘', '堡垒', 'castle', 'citadel', 'fortress'], ['城', '城鎮', '城镇', '鎮', '镇', 'town', 'city', 'castle'], ['村', '村莊', '村庄', 'village'], ['牆', '墙', 'wall'], ['屋頂', '屋顶', 'roof'], ['樓梯', '楼梯', 'stair'],
  ['船', 'boat', 'ship', 'skiff'], ['車', '车', 'cart', 'wagon'], ['鐘', '钟', 'bell', 'clock'], ['燈', '灯', 'lamp', 'lantern', 'light'],
  ['樹', '树', 'tree', 'willow', 'pine'], ['草', 'grass', 'reed'], ['花', 'flower'], ['葉', '叶', 'leaf', 'leaves'], ['石', '岩', 'rock', 'stone', 'cliff'],
  ['水', 'water', 'tide'], ['雪', 'snow'], ['冰', 'ice'], ['沙', 'sand'], ['火', 'fire', 'flame'], ['天空', 'sky'], ['地面', 'ground', 'floor_'], ['木', 'wood', 'plank'], ['金屬', '金属', 'metal', 'iron', 'steel'],
  ['劍', '剑', 'sword', 'rapier', 'blade'], ['盾', 'shield'], ['武器', 'weapon', 'arms'], ['寶箱', '宝箱', 'chest'], ['水晶', '結晶', '结晶', 'crystal'],
  ['螃蟹', '蟹', 'crab'], ['狼', 'wolf'], ['魚', '鱼', 'fish'], ['鳥', '鸟', 'bird', 'gull'], ['龍', '龙', 'dragon'], ['馬', '马', 'horse'], ['羊', 'sheep', 'goat'], ['野豬', '野猪', 'boar'],
  ['頭目', '首領', '首领', '王', 'boss'], ['怪物', '魔物', 'monster'], ['角色', '人物', '居民', 'npc', 'hero', 'player'], ['音樂', '音乐', 'music', 'bgm', 'theme'], ['腳步', '脚步', 'step', 'foot'],
];

const known = TERMS.flat().filter(term => /[^\x00-\x7f]/.test(term)).sort((a, b) => b.length - a.length);
const variants = word => [...new Set([word, ...TERMS.filter(group => group.includes(word)).flat()])];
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
function matcher(word) {
  const whole = variants(word), parts = split(word).map(variants), has = (text, options) => options.some(option => text.includes(option));
  return text => has(text, whole) || (parts.length > 1 && parts.every(options => has(text, options)));
}
export const areaOf = path => path.split('/')[0];

// 每個詞都要符合。
export function searchAssets(items, { query = '', area = '', kind = '', missing = false } = {}) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean).map(matcher);
  return items.filter(item => {
    if (area && areaOf(item.path) !== area) return false;
    if (kind && item.kind !== kind) return false;
    if (missing && item.author && item.license) return false;
    const text = [item.path, item.id, item.name, item.note, item.author, item.license].filter(Boolean).join('\n').toLowerCase();
    return words.every(matches => matches(text));
  });
}
