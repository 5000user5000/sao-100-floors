// 第 85 層掉落：物品、稀有度、各魔物掉落表（原創補完；依 ecology.md 的森道樹人、林道蕈菇、湖畔與迴廊的蟹、boss.md 三頭漩渦）。
// 背包規則用共用 life-skills 的 createInventory（#631）；本檔只負責掉落與圖示。
import { createInventory } from '../../shared/life-skills/life-skills.js';

export const RARITY = {
  common: { name: '普通', color: '#d8d4c8' },
  uncommon: { name: '精良', color: '#6fd06a' },
  rare: { name: '稀有', color: '#5aa8ff' },
  epic: { name: '史詩', color: '#c27cff' },
};
// shape：圖示外形（leaf／core／bulb／dust／cap／gold／claw／shell／pearl／scale／crystal／horn）
export const ITEMS = {
  wet_leaf: { name: '霧樹人的濕枯葉', rarity: 'common', shape: 'leaf', tint: '#8a7a4a', desc: '樹人抬根時抖落的枯葉，背面還凝著霧。' },
  moss_core: { name: '苔紋木芯', rarity: 'uncommon', shape: 'core', tint: '#5f7a3c', desc: '年輪間長著一圈細苔，敲起來是悶聲。' },
  bluebell_knot: { name: '藍花根瘤', rarity: 'rare', shape: 'bulb', tint: '#5a7ad8', desc: '根鬚纏住的藍花球根，在暗處微微發亮。' },
  frenzy_spore: { name: '狂熱孢粉', rarity: 'common', shape: 'dust', tint: '#d8a040', desc: '菌傘收緊時噴出的孢粉，記得從上風處收。' },
  cap_shard: { name: '收縮菌傘片', rarity: 'uncommon', shape: 'cap', tint: '#c8502e', desc: '菌傘邊緣捲起的一片，乾了也還會縮。' },
  glade_gold: { name: '林窗金菇', rarity: 'rare', shape: 'gold', tint: '#f0c040', desc: '只長在林窗光斑下的小菇，傘面像金箔。' },
  crab_pincer: { name: '鮮蟹細鉗', rarity: 'common', shape: 'claw', tint: '#e07050', desc: '翻找碎葉用的細鉗，鉗尖磨得很亮。' },
  trough_shell: { name: '濕槽甲殼', rarity: 'uncommon', shape: 'shell', tint: '#4a8a8a', desc: '泡在石槽裡久了，殼上長出水痕般的紋。' },
  reflection_pearl: { name: '倒影珍珠', rarity: 'rare', shape: 'pearl', tint: '#e8e8ff', desc: '看進去會映出另一邊的岸。' },
  trihead_scale: { name: '三頭漩渦之鱗', rarity: 'rare', shape: 'scale', tint: '#2c7c96', desc: '水蛇身上的鱗，邊緣順著漩渦方向彎。' },
  clearflow_crystal: { name: '清流結晶', rarity: 'epic', shape: 'crystal', tint: '#7fe0ff', desc: '圓廳池心凝出的結晶，握著能聽見水聲。' },
  seal_horn: { name: '右頭封印角', rarity: 'epic', shape: 'horn', tint: '#b0a0e0', desc: '破壞右頭時折下的角，上面刻著封印的紋。' },
};
// 每列：物品、機率、數量範圍；同一隻魔物各列獨立擲骰
export const DROPS = {
  treefolk: [['wet_leaf', 0.7, 1, 2], ['moss_core', 0.25, 1, 1], ['bluebell_knot', 0.06, 1, 1]],
  mushroom: [['frenzy_spore', 0.75, 1, 3], ['cap_shard', 0.25, 1, 1], ['glade_gold', 0.05, 1, 1]],
  crab: [['crab_pincer', 0.7, 1, 2], ['trough_shell', 0.3, 1, 1], ['reflection_pearl', 0.04, 1, 1]],
  boss: [['trihead_scale', 1, 3, 3], ['clearflow_crystal', 1, 1, 1], ['seal_horn', 0.3, 1, 1]],
};

export function rollDrops(kind, rnd = Math.random) {
  const out = [];
  for (const [item, p, lo, hi] of DROPS[kind] || []) if (rnd() < p) out.push({ item, n: lo + Math.floor(rnd() * (hi - lo + 1)) });
  return out;
}

// 背包：共用 createInventory，存在 localStorage（損壞時從空背包開始）
export const BAG_KEY = 'f085.bag';
export function createBag(store = null) {
  const inv = createInventory();
  try { const o = JSON.parse(store?.getItem(BAG_KEY) || '{}'); for (const [k, v] of Object.entries(o)) if (ITEMS[k] && Number.isSafeInteger(v) && v > 0) inv.add(k, v); } catch {}
  return {
    inv,
    add(item, n = 1) { if (!ITEMS[item] || !inv.add(item, n)) return false; try { store?.setItem(BAG_KEY, JSON.stringify(inv.toJSON())); } catch {} return true; },
    count: (item) => inv.count(item),
    // 日誌用：依稀有度高到低、名稱排序
    list() {
      const order = Object.keys(RARITY);
      return Object.entries(inv.toJSON()).map(([id, n]) => ({ id, n, ...ITEMS[id] }))
        .sort((a, b) => order.indexOf(b.rarity) - order.indexOf(a.rarity) || a.name.localeCompare(b.name));
    },
  };
}

// 暫用圖示：畫布生成（稀有度色框＋外形），回傳 dataURL；正式美術待補
const cache = {};
export function itemIcon(id, size = 48) {
  if (cache[id]) return cache[id];
  const it = ITEMS[id]; if (!it || typeof document === 'undefined') return '';
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), s = size / 48;
  g.scale(s, s);
  g.fillStyle = '#1a2630'; g.fillRect(0, 0, 48, 48);
  g.strokeStyle = RARITY[it.rarity].color; g.lineWidth = 3; g.strokeRect(1.5, 1.5, 45, 45);
  g.fillStyle = it.tint; g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1.5;
  const P = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); g.stroke(); };
  const C = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 6.29); g.fill(); g.stroke(); };
  switch (it.shape) {
    case 'leaf': P([[10, 38], [18, 14], [38, 10], [32, 32]]); break;
    case 'core': C(24, 24, 14); g.fillStyle = 'rgba(0,0,0,.25)'; C(24, 24, 8); C(24, 24, 3); break;
    case 'bulb': C(24, 28, 11); P([[22, 17], [24, 6], [27, 17]]); break;
    case 'dust': for (let i = 0; i < 9; i++) C(12 + (i % 3) * 12, 14 + ((i / 3) | 0) * 10, 3.5); break;
    case 'cap': g.beginPath(); g.arc(24, 28, 16, Math.PI, 0); g.closePath(); g.fill(); g.stroke(); break;
    case 'gold': g.beginPath(); g.arc(24, 24, 13, Math.PI, 0); g.closePath(); g.fill(); g.stroke(); P([[21, 24], [27, 24], [26, 38], [22, 38]]); break;
    case 'claw': P([[10, 36], [18, 12], [26, 22], [36, 10], [32, 30], [20, 38]]); break;
    case 'shell': P([[8, 30], [24, 10], [40, 30], [24, 38]]); break;
    case 'pearl': C(24, 24, 12); g.fillStyle = '#fff'; C(19, 19, 3); break;
    case 'scale': P([[24, 8], [38, 22], [24, 40], [10, 22]]); break;
    case 'crystal': P([[24, 6], [34, 18], [30, 40], [18, 40], [14, 18]]); break;
    case 'horn': P([[14, 40], [20, 20], [34, 6], [28, 24], [24, 40]]); break;
  }
  return (cache[id] = c.toDataURL());
}
