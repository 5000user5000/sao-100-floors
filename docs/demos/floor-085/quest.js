// 第 85 層主線「第四盞燈往哪走」：步驟、旗標、互動點與存檔（純邏輯，供測試）。
// 依 floors/floor-085/story.md；台詞為原創補完。
import { NODES } from './data.js';

const node = (id) => NODES.find((n) => n.id === id);
const [lk, pa, g7, s8, h9] = ['lake', 'passage', 'grotto', 'sluice', 'hall'].map(node);

// 水流機關房：主槽橫在往圓廳的谷道上，石脊沿谷道方向
const L = Math.hypot(h9.x - s8.x, h9.y - s8.y);
export const SLUICE = {
  u: { x: (h9.x - s8.x) / L, y: (h9.y - s8.y) / L },
  c: { x: s8.x + ((h9.x - s8.x) / L) * 12, y: s8.y + ((h9.y - s8.y) / L) * 12 },
  halfLen: 22, halfW: 3,
};
SLUICE.p = { x: SLUICE.u.y, y: -SLUICE.u.x }; // 垂直谷道（主槽方向）
const at = (a, b) => ({ x: SLUICE.c.x + SLUICE.u.x * a + SLUICE.p.x * b, y: SLUICE.c.y + SLUICE.u.y * a + SLUICE.p.y * b });
export function onRidge(x, y) {
  const dx = x - SLUICE.c.x, dy = y - SLUICE.c.y;
  return Math.abs(dx * SLUICE.u.x + dy * SLUICE.u.y) < SLUICE.halfW + 0.6 && Math.abs(dx * SLUICE.p.x + dy * SLUICE.p.y) < 1.4;
}

export const NPCS = {
  heqing: { name: '禾青', title: '園丁', x: 5, y: 19, model: 'folk_flower' },
  cenzhou: { name: '岑舟', title: '巡路員', x: lk.x + 18, y: lk.y - 6, model: 'folk_guard' },
  shaoheng: { name: '邵衡', title: '石工', x: pa.x - 1.5, y: pa.y - 40, model: 'folk_mender' },
};

// 互動點（平面座標）
export const SPOTS = {
  heqing: { ...NPCS.heqing, label: '和禾青說話', r: 3 },
  barrel: { x: -35, y: 50, label: '查看木桶上的巡路圖', r: 3 },
  cenzhou: { ...NPCS.cenzhou, label: '和岑舟說話', r: 3 },
  flowers: { x: lk.x + 12, y: lk.y + 14, label: '察看草坡上的三株藍花', r: 3.5 },
  stone: { x: lk.x + 30, y: lk.y + 4, label: '在扁石旁撥動淺水', r: 4.5 },
  slope: { x: lk.x + 20, y: lk.y + 46, label: '察看坡頂斜伸的花', r: 3.5 },
  shaoheng: { ...NPCS.shaoheng, label: '和邵衡說話', r: 3 },
  studL: { x: pa.x - 4.5, y: pa.y - 30, label: '查看左槽石釘', r: 3 },
  studR: { x: pa.x + 4.5, y: pa.y - 30, label: '查看右槽石釘', r: 3 },
  inlet: { x: g7.x + 6, y: g7.y - 4, label: '在上游導板處標記巡路圖', r: 4 },
  spyLever: { ...at(-5, -7), label: '從岸邊辨認對岸的回程拉桿', r: 3 },
  plate: { ...at(-5, 7), label: '轉動入口導板', r: 3 },
  lever: { ...at(5, -7), label: '拉下回程拉桿', r: 3 },
  exit: { x: h9.x, y: h9.y + 20, label: '走上行出口', r: 4 },
};

// 主線步驟：每步的目標、地點、提示（跳過對話時顯示）
export const STEPS = [
  { id: 'map', ch: 1, goal: '取下北門木桶上的巡路圖', where: '尼德拉特北街口', spot: 'barrel' },
  { id: 'toLake', ch: 1, goal: '循三道白漆木樁抵達幻燈湖畔', where: '霧林道→豐饒林道→迷樹三岔根下坡', node: 'lake' },
  { id: 'lights', ch: 2, goal: '察看三株花、扁石的倒影與坡頂斜花，在圖上改路', where: '幻燈湖畔西岸', spot: 'cenzhou' },
  { id: 'flow', ch: 3, goal: '查看兩槽石釘，逆著真正的水流找到石窟入口', where: '盈滿流水迴廊', spot: 'shaoheng' },
  { id: 'ridge', ch: 4, goal: '辨認回程拉桿、把導板轉向旁槽，過石脊後拉下拉桿', where: '清流石窟·刻紋石室', spot: 'spyLever' },
  { id: 'boss', ch: 5, goal: '擊敗三頭漩渦', where: '三頭漩渦·圓形石廳', node: 'hall' },
  { id: 'epilogue', ch: 5, goal: '（可稍後）回北門看木桶上的新圖', where: '尼德拉特北街口', spot: 'barrel' },
  { id: 'done', ch: 5, goal: '主線完成', where: '' },
];

export const DIALOGUE = {
  heqing: [
    ['禾青', '你從哪邊走來的？先在紙上點給我看。'],
    ['禾青', '他人回來了，鞋還在我窗邊滴水。明天輪到兩個新手帶隊，這張圖可不能照抄。'],
    ['禾青', '圖壓在北門的木桶上。拿去對一對，第四個點不對勁。'],
  ],
  barrel: [
    ['巡路圖', '紙上四個藍點連成一線，最後一點落在湖裡。旁邊有人添了一句：「走到第四盞，鞋裡全是水。」'],
    ['系統', '取得巡路圖。沿三道白漆木樁穿過霧林道與豐饒林道，在迷樹三岔根旁跟著浮葉下坡。'],
  ],
  cenzhou: [
    ['岑舟', '前三盞我都摸得到花梗。第四盞嘛……我往左挪，它也往左挪。'],
    ['岑舟', '你站到那塊扁石上替我看一眼。先看草坡那三株，再看水。'],
  ],
  flowers: [['系統', '三株藍花的花梗都扎在土裡，位置不會變。']],
  stone: [['系統', '撥動淺水，水裡的第四點碎成幾段。亮點對準的方向，是坡頂。']],
  slope: [['系統', '坡頂有一株花斜伸到水面，根旁露出半截白漆木樁。水裡那盞是它的倒影。']],
  choiceWrong: [['岑舟', '（用鞋尖攪散倒影）看，碎了吧。再選一次。']],
  lightsDone: [['岑舟', '我把那朵花畫了兩次。借我一支筆，這回我把根也畫上。'], ['系統', '巡路圖標出盈滿流水迴廊的入口。']],
  shaoheng: [['邵衡', '站在這兒，兩邊都像往外流。往前走兩步，看泡沫繞過石釘之後去哪裡。']],
  studL: [['系統', '左槽的泡沫繞過石釘，又轉回原處。']],
  studR: [['系統', '右槽的泡沫越過第二枚石釘，往湖面漂。逆著它走就是上游。']],
  wrongWay: [['系統', '沿左槽走了一圈，又回到岔口。石釘上的記號還在。']],
  inlet: [['系統', '在巡路圖上標記上游導板。清流石窟就在前面。']],
  spyLever: [['系統', '石槽邊有邵衡留的短句「先找回來的路」。對岸立著一根回程拉桿。']],
  plateWrong: [['系統', '導板朝向主槽，水位刻線沒變。提示：讓水走旁槽。']],
  plateOk: [['系統', '卡榫落下，水面箭頭改向。主槽水退，露出一條石脊。']],
  leverDone: [['系統', '拉下回程桿，導板固定。石脊雙向可通行。']],
  bossHint: [['系統', '門邊石粉上有三道拖痕，只有右側那道繞了整整一圈。破壞右頭可封住全身攻擊。']],
  epilogue: [
    ['系統', '木桶上多了一幅畫。三株花和坡頂那一株都畫上了根，水裡只留幾道波紋。'],
    ['禾青', '他倆打賭誰先回來。賭注是替對方洗鞋。'],
  ],
  exit: [['系統', '上行出口已開放。第 86 層尚未開放試玩，先回尼德拉特。']],
};

export const FLAGS = ['flag_f085_route_taken', 'flag_f085_lights_read', 'flag_f085_flow_traced', 'flag_f085_ridge_open', 'flag_f085_trihead_defeated'];
export const SAVE_KEY = 'f085.quest';
export const SAVE_VERSION = 1;

export function freshState() {
  return { v: SAVE_VERSION, step: 0, flags: {}, seen: {}, lights: {}, studs: {}, sluice: { spied: false, plate: false } };
}

// 讀檔：版本不符或內容損壞一律回到新進度
export function parseSave(text) {
  const s = freshState();
  if (!text) return s;
  let o;
  try { o = JSON.parse(text); } catch { return s; }
  if (!o || typeof o !== 'object' || o.v !== SAVE_VERSION) return s;
  if (Number.isInteger(o.step) && o.step >= 0 && o.step < STEPS.length) s.step = o.step;
  for (const k of ['flags', 'seen', 'lights', 'studs']) if (o[k] && typeof o[k] === 'object' && !Array.isArray(o[k])) for (const [a, b] of Object.entries(o[k])) if (b === true) s[k][a] = true;
  for (const f of Object.keys(s.flags)) if (!FLAGS.includes(f)) delete s.flags[f];
  if (o.sluice && typeof o.sluice === 'object') { s.sluice.spied = o.sluice.spied === true; s.sluice.plate = o.sluice.plate === true; }
  // 步驟不得超過旗標所證明的進度
  const need = [null, 'flag_f085_route_taken', 'flag_f085_route_taken', 'flag_f085_lights_read', 'flag_f085_flow_traced', 'flag_f085_ridge_open', 'flag_f085_trihead_defeated', 'flag_f085_trihead_defeated'];
  while (s.step > 0 && need[s.step] && !s.flags[need[s.step]]) s.step--;
  return s;
}

export class Quest {
  constructor(store = null) {
    this.store = store;
    let raw = null;
    try { raw = store?.getItem(SAVE_KEY); } catch {}
    this.s = parseSave(raw);
  }
  save() { try { this.store?.setItem(SAVE_KEY, JSON.stringify(this.s)); } catch {} }
  get step() { return STEPS[this.s.step]; }
  flag(f) { return !!this.s.flags[f]; }
  set(f) { this.s.flags[f] = true; }
  advance() { this.s.step = Math.min(STEPS.length - 1, this.s.step + 1); this.save(); }
  get ridgeOpen() { return this.flag('flag_f085_ridge_open') || this.s.sluice.plate; }
  // 依目前進度可用的互動點
  available() {
    const id = this.step.id, out = ['heqing'];
    if (id === 'map' || id === 'epilogue') out.push('barrel');
    if (this.s.step >= 2) out.push('cenzhou');
    if (id === 'lights') out.push('flowers', 'stone', 'slope');
    if (this.s.step >= 3) out.push('shaoheng');
    if (id === 'flow') { out.push('studL', 'studR'); if (this.s.studs.L && this.s.studs.R) out.push('inlet'); }
    if (id === 'ridge') { out.push('spyLever'); if (this.s.sluice.spied) out.push('plate'); if (this.s.sluice.plate) out.push('lever'); }
    if (this.flag('flag_f085_trihead_defeated')) out.push('exit');
    return out;
  }
  // 互動：回傳 { lines, choice?, travel? }
  interact(id) {
    const st = this.step.id, s = this.s;
    s.seen[id] = true;
    switch (id) {
      case 'heqing': return { lines: this.flag('flag_f085_trihead_defeated') ? [['禾青', '帶隊的孩子說，這回連襪子都乾著。']] : DIALOGUE.heqing };
      case 'barrel':
        if (st === 'map') { this.set('flag_f085_route_taken'); this.advance(); return { lines: DIALOGUE.barrel }; }
        if (st === 'epilogue') { this.advance(); return { lines: DIALOGUE.epilogue }; }
        return { lines: [['巡路圖', '副本壓在木桶上，可隨時重讀。']] };
      case 'cenzhou': return { lines: st === 'lights' ? DIALOGUE.cenzhou : [['岑舟', '這回我連根都畫上了。']], choice: this.mapChoice() };
      case 'flowers': case 'stone': case 'slope': s.lights[id] = true; this.save(); return { lines: DIALOGUE[id], choice: this.mapChoice() };
      case 'shaoheng': return { lines: DIALOGUE.shaoheng };
      case 'studL': case 'studR': s.studs[id.slice(-1)] = true; this.save(); return { lines: DIALOGUE[id], choice: s.studs.L && s.studs.R && st === 'flow' ? this.followChoice() : null };
      case 'inlet': this.set('flag_f085_flow_traced'); this.advance(); return { lines: DIALOGUE.inlet };
      case 'spyLever': s.sluice.spied = true; this.save(); return { lines: DIALOGUE.spyLever };
      case 'plate': return { lines: [['系統', '入口導板可以轉向。要讓水走哪條槽？']], choice: { id: 'plate', options: ['主槽', '旁槽'] } };
      case 'lever':
        if (!s.sluice.plate) return { lines: DIALOGUE.plateWrong };
        this.set('flag_f085_ridge_open'); this.advance(); return { lines: DIALOGUE.leverDone };
      case 'exit': return { lines: DIALOGUE.exit, travel: 'nidrat' };
    }
    return { lines: [] };
  }
  mapChoice() {
    if (this.step.id !== 'lights') return null;
    const l = this.s.lights;
    return l.flowers && l.stone && l.slope ? { id: 'lights', options: ['往水裡走', '沿乾岸繞過草坡'] } : null;
  }
  followChoice() { return { id: 'follow', options: ['逆著左槽走', '逆著右槽走'] }; }
  // 選擇：回傳 { ok, lines }
  choose(id, i) {
    if (id === 'lights' && this.step.id === 'lights') {
      if (i !== 1) return { ok: false, lines: DIALOGUE.choiceWrong, retry: true };
      this.set('flag_f085_lights_read'); this.advance(); return { ok: true, lines: DIALOGUE.lightsDone };
    }
    if (id === 'follow' && this.step.id === 'flow') {
      if (i !== 1) return { ok: false, lines: DIALOGUE.wrongWay, retry: true };
      return { ok: true, lines: [['系統', '逆著右槽往上走，前方就是清流石窟入口。到入口標記上游導板。']] };
    }
    if (id === 'plate' && this.step.id === 'ridge') {
      if (i !== 1) return { ok: false, lines: DIALOGUE.plateWrong, retry: true };
      this.s.sluice.plate = true; this.save(); return { ok: true, lines: DIALOGUE.plateOk };
    }
    return { ok: false, lines: [] };
  }
  // 固定前離開機關房：導板復位（人在石脊上時不復位）
  leaveSluice(x, y) {
    if (this.step.id !== 'ridge' || !this.s.sluice.plate || onRidge(x, y)) return false;
    this.s.sluice.plate = false; this.save(); return true;
  }
  reachNode(id) {
    const st = this.step;
    if (st.node === id && st.id === 'toLake') { this.advance(); return true; }
    return false;
  }
  bossDefeated() {
    if (this.flag('flag_f085_trihead_defeated')) return false;
    this.set('flag_f085_trihead_defeated');
    this.s.step = STEPS.findIndex((x) => x.id === 'epilogue'); this.save(); return true;
  }
}
