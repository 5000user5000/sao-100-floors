// F-10e：步行碰撞（可站立表面、大廳碰撞盒、地面射線）。從 index.html 原樣搬來。
import * as THREE from "three";
import { ctx } from "./core/ctx.js?v=f10f";

const walkColliders = [];
const tdHallBoxes = [];
function tdHallAddBox(x0, x1, y0, y1) {
  tdHallBoxes.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(-y0, -y1), z1: Math.max(-y0, -y1) });
}

function tdHallCollide(pos) {
  if (pos.y - ctx.EYE_H > ctx.HALL.wallTop + 1.0) return;
  const r = 0.30;
  // 2D 實心 AABB 推回（涵蓋雙面牆厚）
  for (const b of tdHallBoxes) {
    const cx = Math.max(b.x0, Math.min(b.x1, pos.x));
    const cz = Math.max(b.z0, Math.min(b.z1, pos.z));
    const dx = pos.x - cx, dz = pos.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2);
        pos.x = cx + (dx / d) * r;
        pos.z = cz + (dz / d) * r;
      } else {
        const dl = pos.x - b.x0, dr = b.x1 - pos.x, dt = pos.z - b.z0, db = b.z1 - pos.z;
        const m = Math.min(dl, dr, dt, db);
        if (m === dl) pos.x = b.x0 - r;
        else if (m === dr) pos.x = b.x1 + r;
        else if (m === dt) pos.z = b.z0 - r;
        else pos.z = b.z1 + r;
      }
    }
  }
  // 主爐圓柱碰撞 r = 2.3 m
  const msx = ctx.HALL.mainStove.x, msz = -ctx.HALL.mainStove.y;
  const mdx = pos.x - msx, mdz = pos.z - msz;
  const md2 = mdx * mdx + mdz * mdz;
  const mr = ctx.HALL.mainStove.colR + r;
  if (md2 < mr * mr && md2 > 1e-8) {
    const md = Math.sqrt(md2);
    pos.x = msx + (mdx / md) * mr;
    pos.z = msz + (mdz / md) * mr;
  }
  // 副爐矩形碰撞 1.9 × 1.4 half-extents
  const asx = ctx.HALL.auxStove.x, asz = -ctx.HALL.auxStove.y;
  const hx = ctx.HALL.auxStove.colHx + r, hz = ctx.HALL.auxStove.colHy + r;
  const adx = pos.x - asx, adz = pos.z - asz;
  if (Math.abs(adx) < hx && Math.abs(adz) < hz) {
    const ox = hx - Math.abs(adx), oz = hz - Math.abs(adz);
    if (ox < oz) pos.x = asx + (adx >= 0 ? hx : -hx);
    else pos.z = asz + (adz >= 0 ? hz : -hz);
  }
}
const raycaster = new THREE.Raycaster();
const downVec = new THREE.Vector3(0, -1, 0);

export { downVec, raycaster, tdHallAddBox, tdHallBoxes, tdHallCollide, walkColliders };
