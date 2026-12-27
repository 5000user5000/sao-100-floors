// 直的障礙物：欄杆這類又長又薄的東西。圓形的：野獸撞樹幹用 stopAtTrunk，人碰到的在 play/player.js。

export function createWall(from, to) {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  return { x: from.x, y: from.y, tx: (to.x - from.x) / length, ty: (to.y - from.y) / length, length };
}

const sideOf = (wall, point) => (point.y - wall.y) * wall.tx - (point.x - wall.x) * wall.ty;

// 從 before 走到 mover 現在的位置，如果碰到或穿過牆，就推回原來那一側，沿著牆滑。回傳有沒有碰到
// 有 radius 的是厚的牆：wall 是中線，兩面各厚這麼多
export function stopAtWall(mover, before, wall, reach) {
  const along = (mover.x - wall.x) * wall.tx + (mover.y - wall.y) * wall.ty;
  if (along < 0 || along > wall.length) return false;
  const side = Math.sign(sideOf(wall, before)) || 1;
  const missing = reach + (wall.radius ?? 0) - sideOf(wall, mover) * side;
  if (missing <= 0) return false;
  mover.x -= wall.ty * side * missing;
  mover.y += wall.tx * side * missing;
  return true;
}

// 走到樹幹裡面，就推回樹幹外面；從旁邊擦過的會沿著樹滑開。一步跨過樹心的，推回原來那一側。回傳有沒有碰到
export function stopAtTrunk(mover, before, trunk, reach) {
  const room = trunk.radius + reach;
  const now = { x: mover.x - trunk.x, y: mover.y - trunk.y };
  const was = { x: before.x - trunk.x, y: before.y - trunk.y };
  const step = { x: now.x - was.x, y: now.y - was.y };
  const part = Math.min(1, Math.max(0, -(was.x * step.x + was.y * step.y) / (step.x ** 2 + step.y ** 2 || 1)));
  if (Math.hypot(was.x + step.x * part, was.y + step.y * part) >= room) return false; // 這一步離樹心最近的地方
  const from = now.x * was.x + now.y * was.y < 0 ? was : now;
  const away = Math.hypot(from.x, from.y) || 1;
  if (from === now && away >= room) return false; // 本來就貼著樹，正在離開
  mover.x = trunk.x + (from.x / away) * room;
  mover.y = trunk.y + (from.y / away) * room;
  return true;
}
