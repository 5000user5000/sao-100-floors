// ?selftest=1 : the whole-floor map's data against README section 1 (topology, not pixels). Called from selftest.js with its `ok`.
import {village} from './render/lowlands.js';
import {crossing} from './scenes/hollow-layout.js';
import {FALLBACK} from './world-data.js';
import * as T from './render/terrain.js';
import {atlasPlaces, toMap, centre, ORDER, RADIUS, DIAMETER_M, youAngle} from './atlas.js';
import {STRINGS} from './i18n.js';

export default function atlasTests(ok){
  const S = FALLBACK, P = Object.fromEntries(atlasPlaces(S).map(p => [p.id, p])), road = x => T.roadZ(x), dist = id => Math.hypot(toMap(S, P[id]).x, toMap(S, P[id]).y);
  ok("[全層圖] 直徑 5.2 km（README diameter_km）", DIAMETER_M === 5200 && RADIUS === 2600);
  ok("[全層圖] 15 個地名一個不少、不重複，且都有中英文字串", ORDER.length === 15 && new Set(ORDER).size === 15 && ORDER.every(id => P[id] && STRINGS.core.zh['core.atlas.' + id] && STRINGS.core.en['core.atlas.' + id]));
  ok("[全層圖] 每個地名都在圓盤內", ORDER.every(id => dist(id) < RADIUS - 100));
  ok("[全層圖] 圓盤中心在石柱 4、5 的正中（x 1400）", centre(S).x === 1400);
  ok("[全層圖] 穹頂市集在鎮中央，燈籍所在它東側（x 較小）、榨油坊在西側（x 較大）", P.register.x < P.dome.x && P.dome.x < P.oil.x && Math.abs(P.dome.x - P.town.x) < 5);
  ok("[全層圖] 轉移門在鎮的東端、茶屋在脊緣（鎮的北緣）", P.gate.x < P.town.x - P.town.w / 2 + 40 && P.tea.z < P.dome.z && P.tea.z - (P.town.z - P.town.h / 2) < 60);
  ok("[全層圖] 邁延本城長約 1.3 km、全都在谷的南脊上（z 大於谷底南麓 290）", P.town.w === 1300 && ORDER.filter(i => ['town', 'dome', 'register', 'oil', 'tea', 'gate'].includes(i)).every(i => P[i].z > 290));
  // 這條原本寫「梯丘在鎮的南邊」，資料也照那樣填（z 1400，鎮南 735 m）：斷言跟資料一起錯，所以一直是綠的。
  // 梯田在 c56c2ea0 搬到朝谷的崖面上，現在兩邊都照量到的幾何來：在鎮的北緣外、貼著街，而且是量出來的不是估的。
  ok("[全層圖] 梯丘在鎮北緣外的崖面上、貼著街（不在南邊，也不是估的）",
    P.terraces.src === 'game' && P.terraces.z < P.town.z - P.town.h / 2
    && (P.town.z - P.town.h / 2) - (P.terraces.z + P.terraces.h / 2) < 50
    && P.terraces.w > 800 && P.terraces.x < P.town.x + P.town.w / 2);   // 東段被貨運坡道佔滿，所以比街短一截
  ok("[全層圖] 貨運坡道在東端（石柱 1 之外，x < 0）、迷宮塔在西端（石柱 8 之外）", P.ramp.x < 0 && P.tower.x > T.valleyLength(S));
  ok("[全層圖] 碎鏡坡在塔西、鏡柱基座在碎鏡坡更西（攻略順序：塔 → 碎鏡坡 → 基座）", P.tower.x < P.scree.x && P.scree.x < P.base.x);
  ok("[全層圖] 燈籍驛在北坡半腰（谷底以北，離路 100 m 以上）、舊燈窖緊挨著它", P.station.z < road(P.station.x) - 100 && Math.abs(T.valleyHeight(P.station.x, P.station.z, S, false) - 190) < 3 && Math.hypot(P.cellar.x - P.station.x, P.cellar.z - P.station.z) < 150);
  // 村落圖標跟隨新村界；夜梁是原任務轉接點，不能隨村落搬遷。
  ok("[全層圖] 白燈窪圖標覆蓋橋東村界，夜梁留在里程石 4～5 正中的路上",
    P.hollow.x === village.x && P.hollow.z === village.z && P.hollow.x+P.hollow.w/2 < crossing.east &&
    P.hollow.w === village.x1-village.x0 && P.hollow.h === village.z1-village.z0 &&
    P.beam.x === 3.5*S.stoneGapM && Math.abs(P.beam.z-road(P.beam.x)) < 1);
  const mx = id => toMap(S, P[id]).x;
  ok("[全層圖] 東在右、西在左、北在上：貨運坡道在右、迷宮塔在左（畫面 x），石柱 1 在石柱 8 右邊；往南（z 大）在下；朝西的箭頭指左、朝南指下", mx('ramp') > 0 && mx('tower') < 0 && mx('gate') > mx('dome') && mx('dome') > mx('oil') && mx('scree') > mx('base') && toMap(S, {x: 0, z: 0}).x > toMap(S, {x: T.valleyLength(S), z: 0}).x && toMap(S, P.town).y > toMap(S, P.station).y && Math.abs(Math.cos(youAngle(0)) + 1) < 1e-9 && Math.sin(youAngle(Math.PI / 2)) > 0.99);
  ok("[全層圖] 暗夜交易道沿北壁：路在谷底北緣附近、白燈窪在路的南邊", road(1400) < 0 && P.hollow.z > road(1400));
}
