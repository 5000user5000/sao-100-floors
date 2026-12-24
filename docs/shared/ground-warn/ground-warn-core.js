// 地面攻擊預警的範圍計算，不需要 three.js。畫面和傷害判定用同一份範圍，看到的就是會打到的。
// 範圍 area：{ x, z, radius, facing, halfAngle }，長度為公尺，角度為弧度。
//   facing     攻擊方向，0 朝 +z、π/2 朝 +x，等於 Math.atan2(dx, dz)
//   halfAngle  扇形中線到一側的角度；省略或 ≥ π 為圓形
// 直線改給 { x, z, facing, length, width }，不給 radius。x、z 是起點那一邊的中點，往 facing 伸出 length，左右各 width 的一半。
export const LAND_TIME = .15, CANCEL_TIME = .12;
// 浮點誤差的容差（公尺與弧度），讓邊線上的點左右兩側結果相同。
const EDGE = 1e-9;

const number = (value, name) => {
  if (!Number.isFinite(value)) throw new TypeError(`ground-warn: ${name} must be a finite number`);
  return value;
};

export function resolveArea({ x, y = 0, z, radius, facing = 0, halfAngle = Math.PI, length, width }) {
  if (radius === undefined && length !== undefined) {
    const line = { x: number(x, 'x'), y: number(y, 'y'), z: number(z, 'z'), facing: number(facing, 'facing'), length: number(length, 'length'), width: number(width, 'width') };
    if (line.length <= 0 || line.width <= 0) throw new RangeError('ground-warn: length and width must be above 0');
    return line;
  }
  const area = { x: number(x, 'x'), y: number(y, 'y'), z: number(z, 'z'), radius: number(radius, 'radius'), facing: number(facing, 'facing'), halfAngle: Math.min(Math.PI, number(halfAngle, 'halfAngle')) };
  if (area.radius <= 0 || area.halfAngle <= 0) throw new RangeError('ground-warn: radius and halfAngle must be above 0');
  return area;
}

const ROUND = ['x', 'y', 'z', 'facing', 'radius', 'halfAngle'], LINE = ['x', 'y', 'z', 'facing', 'length', 'width'];
// 把 next 裡有給的數字寫進 area，形狀不變，不產生新物件。有一個數字不對就整個不改。
export function moveArea(area, next) {
  const keys = area.length === undefined ? ROUND : LINE;
  for (let i = 0; i < keys.length; i++) {
    const value = next[keys[i]];
    if (value !== undefined && number(value, keys[i]) <= 0 && i > 3) throw new RangeError(`ground-warn: ${keys[i]} must be above 0`);
  }
  for (let i = 0; i < keys.length; i++) if (next[keys[i]] !== undefined) area[keys[i]] = next[keys[i]];
  if (area.halfAngle > Math.PI) area.halfAngle = Math.PI;
}

// 點 (x, z) 是否在範圍內，邊界算在內。樓層的傷害判定可以直接用它。
export function covers(area, x, z) {
  const { radius, facing = 0, halfAngle = Math.PI, length, width } = area, dx = x - area.x, dz = z - area.z;
  if (radius === undefined && length !== undefined) {
    const sin = Math.sin(facing), cos = Math.cos(facing), ahead = dx * sin + dz * cos;
    return ahead >= -EDGE && ahead <= length + EDGE && Math.abs(dx * cos - dz * sin) <= width / 2 + EDGE;
  }
  if (Math.hypot(dx, dz) > radius + EDGE) return false;
  if (halfAngle >= Math.PI || (dx === 0 && dz === 0)) return true;
  const turn = Math.atan2(dx, dz) - facing;
  return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) <= halfAngle + EDGE;
}
