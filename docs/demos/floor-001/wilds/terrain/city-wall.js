// 起點之鎮的外城牆在哪裡、哪裡走不過去。只有數字；畫在 places/city.js。
import { offsetFrom } from '../lib/offset.js';
import { createWall } from '../lib/walls.js';
import { SPOTS, cityEdge, groundHeight } from './land.js';

const CITY = { x: 450, y: -3450, halfWidth: 3100, halfHeight: 1790 };
const STEP = 0.021; // 一段牆轉多少
const FIRST = 0.0046; // 城門兩邊各留這麼多才開始砌
const WHOLE = 30; // 路沿著城牆走的那一側，砌到這麼多段
// 沒砌完的那一段，在西北門往西走三百多公尺。兩頭的座標見 legs/outer-town/map.js 的 WALL_GAP
const UNFINISHED = { direction: 1, segments: [8, 9] };
export const THICKNESS = 3.2;
const FOOT = THICKNESS / 2 + 0.45; // 牆腳那一圈比牆身厚
const TOWER = 4.7; // 塔的腳
export const BUTTRESS = { every: 13, out: THICKNESS / 2 + 0.6, width: 1.9, depth: 1.5 }; // 扶壁：隔幾公尺一根，中心離牆心多遠
// 扶壁用一個埋在牆裡的大圓擋：剛好碰到最外面，貼著牆走會順著滑過去，不會卡在角上
const bulge = (BUTTRESS.out + BUTTRESS.depth / 2 - FOOT) / 2;
const BODY = 0.4;

const angleAt = (x, y) => Math.atan2((y - CITY.y) / CITY.halfHeight, (x - CITY.x) / CITY.halfWidth);
const onCityEdge = angle => ({ x: CITY.x + CITY.halfWidth * Math.cos(angle), y: CITY.y + CITY.halfHeight * Math.sin(angle) });

// 城門兩邊各 count 段，從門往外數。hasGap：有沒有沒砌完的那一段；isFine：近的這幾段有扶壁
// wholeSide：這一側（1 往西、-1 往東）整面都要有，不照 count
export function wallPieces(count, { hasGap = true, fine = 0, wholeSide = 0 } = {}) {
  const gate = angleAt(SPOTS.gate.x, SPOTS.gate.y);
  return [-1, 1].flatMap(direction => Array.from({ length: direction === wholeSide ? WHOLE : count }, (_, i) => ({
    direction, i,
    from: onCityEdge(gate + direction * (FIRST + i * STEP)),
    to: onCityEdge(gate + direction * (FIRST + (i + 1) * STEP)),
    isFine: i < fine,
    isMissing: hasGap && direction === UNFINISHED.direction && UNFINISHED.segments.includes(i),
    hasTower: i % 2 === 0, // 立在 to 那一頭
  })));
}

// 牆頭接到門樓的那一小段：牆頭在門前面幾公尺，門樓在門後面，中間斜斜的補起來。to 那一頭藏在門樓裡
export const gateJoint = ({ direction, from }) => ({ from, to: offsetFrom(SPOTS.gate, direction < 0 ? 11 : -6.6, -7) });

// 有砌牆的那幾個方向：門洞前後、沒砌完的那一段都不算
function isWalled(x, y, hasGap) {
  const turn = angleAt(x, y) - angleAt(SPOTS.gate.x, SPOTS.gate.y);
  const from = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) - FIRST;
  if (from < 0) return false;
  return !hasGap || Math.sign(Math.sin(turn)) !== UNFINISHED.direction || !UNFINISHED.segments.includes(Math.floor(from / STEP));
}
// 過了牆：城外的人在牆裡面、城裡的人在牆外面。平常走不到，擋不擋人先看 wallBarrier；這是給上次停在牆後面的人、和找地方站的動物看的
export const isBehindWall = (x, y, { hasGap = true } = {}) => cityEdge(x, y) < 1 && isWalled(x, y, hasGap);
export const isOutsideWall = (x, y) => cityEdge(x, y) > 1 && isWalled(x, y, true);

// 擋人的線和圓。鏡頭另外看 places/city.js 的 screens，所以這些都不擋鏡頭（top、lens）
export function wallBarrier(pieces, says) {
  const walls = [];
  const solids = [];
  const add = (from, to, more) => walls.push({ ...createWall(from, to), top: Math.min(groundHeight(from.x, from.y), groundHeight(to.x, to.y)), says, ...more });
  // 牆頭：迎面走來先碰到這一面，不會被擠到旁邊去
  const cap = (at, { tx, ty }) => add({ x: at.x - ty * (FOOT + BODY), y: at.y + tx * (FOOT + BODY) }, { x: at.x + ty * (FOOT + BODY), y: at.y - tx * (FOOT + BODY) });
  const standing = pieces.filter(({ isMissing }) => !isMissing);
  const isJoined = (direction, i) => standing.some(piece => piece.direction === direction && piece.i === i);
  for (const { direction, i, from, to } of standing) {
    const wall = createWall(from, to);
    if (i > 0 && !isJoined(direction, i - 1)) cap(from, wall); // 第一段的牆頭接著門樓
    if (!isJoined(direction, i + 1)) cap(to, wall);
  }
  for (const { direction, i, from, to, isFine, hasTower } of standing) {
    const wall = createWall(from, to);
    if (i === 0) {
      const joint = gateJoint({ direction, from });
      add(joint.from, joint.to, { radius: THICKNESS / 2 }); // 只算牆身：埃米爾下午背靠著它
      solids.push({ ...from, radius: FOOT, lens: 0 }); // 轉角補成圓的，繞過去不會被彈開
    }
    add(from, to, { radius: FOOT });
    if (hasTower) solids.push({ ...to, radius: TOWER, lens: 0 });
    if (!isFine) continue;
    const count = Math.floor(wall.length / BUTTRESS.every);
    for (let k = 0; k < count; k++) {
      const along = wall.length / 2 + (k + 0.5 - count / 2) * BUTTRESS.every;
      solids.push({ x: wall.x + wall.tx * along - wall.ty * bulge, y: wall.y + wall.ty * along + wall.tx * bulge, radius: FOOT + bulge, lens: 0 });
    }
  }
  return { walls, solids };
}
