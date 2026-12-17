// F-10e：步行碰撞（可站立表面、大廳碰撞盒、地面射線）。從 index.html 原樣搬來。
import * as THREE from "three";
import { ctx } from "./core/ctx.js?v=f1a";

const walkColliders = [];

// F-1a：碰撞世界。擋人的形狀登錄在這裡，每個形狀有 zMin／zMax（腳底高度範圍，世界座標）；
// 寬相用 8 m 的均勻格子，只查玩家所在的格子和相鄰 8 格。水平推出最多 3 輪、沿牆面滑動。
// 地面（可以走的面）仍然是 main.js 的 groundAt，對 walkColliders（整個 GLB）打射線＝ `legacyGround`；F-1b 之後改成各區登錄的 walkable。
const PLAYER = { radius: 0.30, height: 1.72, eye: 1.58, step: 0.35, slopeDeg: 35 };
const CELL = 8;
const world = { shapes: [], version: 0, gridVersion: -1, grid: new Map(), legacyGround: true };

// 形狀：
//   box       { cx, cz, hx, hz, yaw = 0 }（OBB；yaw 是 0 就是 AABB）。wall 也用 box 表示（線段 → 中心、半長、半厚、yaw）
//   circle    { cx, cz, r }
//   edgeGuard { ax, az, bx, bz, inx, inz, margin, minEyeY } 看不見的一側擋邊：線段 A→B，inx／inz 是朝「裡面」的單位法向量；
//             玩家中心跨出去（在 margin 之內）就被拉回邊上。沿線段的範圍是 A→B 本身
function addCollider(group, shape) {
  shape.group = group;
  shape.zMin ??= -Infinity;
  shape.zMax ??= Infinity;
  world.shapes.push(shape);
  world.version++;
  return shape;
}
function clearColliders(group) {
  const n = world.shapes.length;
  world.shapes = world.shapes.filter((sh) => sh.group !== group);
  if (world.shapes.length !== n) world.version++;
}
function shapeBounds(sh) {
  if (sh.kind === "circle") return [sh.cx - sh.r, sh.cz - sh.r, sh.cx + sh.r, sh.cz + sh.r];
  if (sh.kind === "box") {
    const c = Math.abs(Math.cos(sh.yaw || 0)), sn = Math.abs(Math.sin(sh.yaw || 0));
    const ex = sh.hx * c + sh.hz * sn, ez = sh.hx * sn + sh.hz * c;
    return [sh.cx - ex, sh.cz - ez, sh.cx + ex, sh.cz + ez];
  }
  const m = sh.margin ?? 0;
  return [Math.min(sh.ax, sh.bx) - m, Math.min(sh.az, sh.bz) - m, Math.max(sh.ax, sh.bx) + m, Math.max(sh.az, sh.bz) + m];
}
function buildGrid() {
  world.grid.clear();
  world.shapes.forEach((sh, idx) => {
    sh.idx = idx;
    const [x0, z0, x1, z1] = shapeBounds(sh);
    const pad = PLAYER.radius + 0.05;
    for (let gx = Math.floor((x0 - pad) / CELL); gx <= Math.floor((x1 + pad) / CELL); gx++) {
      for (let gz = Math.floor((z0 - pad) / CELL); gz <= Math.floor((z1 + pad) / CELL); gz++) {
        const k = gx * 100003 + gz;
        let l = world.grid.get(k);
        if (!l) world.grid.set(k, (l = []));
        l.push(sh);
      }
    }
  });
  world.gridVersion = world.version;
}
const _near = [];
function nearShapes(x, z) {
  if (world.gridVersion !== world.version) buildGrid();
  _near.length = 0;
  const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
  for (let gx = cx - 1; gx <= cx + 1; gx++) {
    for (let gz = cz - 1; gz <= cz + 1; gz++) {
      const l = world.grid.get(gx * 100003 + gz);
      if (!l) continue;
      for (const sh of l) if (!_near.includes(sh)) _near.push(sh);
    }
  }
  if (_near.length > 1) _near.sort((a, b) => a.idx - b.idx); // 照登錄順序推出，跟舊版的順序一樣
  return _near;
}

// 一個形狀把玩家中心（半徑 r）推出去，回傳有沒有動
function pushOut(sh, pos, r) {
  if (sh.kind === "circle") {
    const dx = pos.x - sh.cx, dz = pos.z - sh.cz, mr = sh.r + r, d2 = dx * dx + dz * dz;
    if (d2 < mr * mr && d2 > 1e-8) {
      const d = Math.sqrt(d2);
      pos.x = sh.cx + (dx / d) * mr;
      pos.z = sh.cz + (dz / d) * mr;
      return true;
    }
    return false;
  }
  if (sh.kind === "box" && sh.square) {
    // 舊版副爐的矩形：半長各加玩家半徑的「方形」（沒有圓角），沿重疊比較小的那一軸推出
    const hx = sh.hx + r, hz = sh.hz + r, dx = pos.x - sh.cx, dz = pos.z - sh.cz;
    if (Math.abs(dx) < hx && Math.abs(dz) < hz) {
      const ox = hx - Math.abs(dx), oz = hz - Math.abs(dz);
      if (ox < oz) pos.x = sh.cx + (dx >= 0 ? hx : -hx);
      else pos.z = sh.cz + (dz >= 0 ? hz : -hz);
      return true;
    }
    return false;
  }
  if (sh.kind === "box") {
    // 轉到盒子自己的座標（yaw 是 0 時是單位轉換），再做跟舊版 tdHallCollide 一樣的實心 AABB 推出
    const yaw = sh.yaw || 0, c = Math.cos(yaw), sn = Math.sin(yaw);
    let lx = pos.x - sh.cx, lz = pos.z - sh.cz;
    if (yaw !== 0) { const t = lx * c + lz * sn; lz = -lx * sn + lz * c; lx = t; }
    const px = Math.max(-sh.hx, Math.min(sh.hx, lx)), pz = Math.max(-sh.hz, Math.min(sh.hz, lz));
    const dx = lx - px, dz = lz - pz, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) return false;
    let nx, nz;
    if (d2 > 1e-8) {
      const d = Math.sqrt(d2);
      nx = px + (dx / d) * r;
      nz = pz + (dz / d) * r;
    } else {
      const dl = lx + sh.hx, dr = sh.hx - lx, dt = lz + sh.hz, db = sh.hz - lz;
      const m = Math.min(dl, dr, dt, db);
      nx = lx; nz = lz;
      if (m === dl) nx = -sh.hx - r;
      else if (m === dr) nx = sh.hx + r;
      else if (m === dt) nz = -sh.hz - r;
      else nz = sh.hz + r;
    }
    if (yaw !== 0) { pos.x = sh.cx + nx * c - nz * sn; pos.z = sh.cz + nx * sn + nz * c; }
    else { pos.x = sh.cx + nx; pos.z = sh.cz + nz; }
    return true;
  }
  if (sh.kind === "edgeGuard") {
    if (sh.minEyeY !== undefined && pos.y < sh.minEyeY) return false;
    const ex = sh.bx - sh.ax, ez = sh.bz - sh.az, len = Math.hypot(ex, ez) || 1;
    const t = ((pos.x - sh.ax) * ex + (pos.z - sh.az) * ez) / len;
    if (t <= 0 || t > len) return false; // 線段範圍（跟舊版的 >／<= 一致）
    const sd = (pos.x - sh.ax) * sh.inx + (pos.z - sh.az) * sh.inz; // 到擋邊的有號距離，正＝在裡面
    if (sd >= 0 || sd < -(sh.margin ?? 0)) return false;
    pos.x -= sd * sh.inx;
    pos.z -= sd * sh.inz;
    return true;
  }
  return false;
}

// 水平碰撞：把 pos 推出附近所有擋人的形狀（最多 3 輪）。footY ＝ 腳底的世界高度
function resolveHorizontal(pos) {
  const footY = pos.y - ctx.EYE_H;
  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    for (const sh of nearShapes(pos.x, pos.z)) {
      if (footY > sh.zMax || footY < sh.zMin) continue;
      if (pushOut(sh, pos, PLAYER.radius)) moved = true;
    }
    if (!moved) break;
  }
}

// F-1a：垂直射線的地面查詢加速。開場把每個可站的網格的三角形（世界座標）放進 8 m 的 xz 格子（太大的三角形放另一張短清單），
// 查詢時只測那一格的三角形：點在三角形的 xz 投影裡、高度在射線範圍內、朝上的面（FrontSide 的材質只算正面）。結果跟 three 的 raycaster 一樣，
// 只是不用對整個 GLB 的 19,000 個三角形逐個測。walkColliders 變了就重建。
const groundGrid = { n: -1, cells: new Map(), big: [], tris: 0 };
function buildGroundGrid() {
  groundGrid.n = walkColliders.length;
  groundGrid.cells.clear();
  groundGrid.big = [];
  groundGrid.tris = 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (const mesh of walkColliders) {
    mesh.updateWorldMatrix(true, false);
    const g = mesh.geometry, pos = g.attributes.position, idx = g.index;
    const mats = [].concat(mesh.material);
    const side = (mi) => (mats[Math.min(mi, mats.length - 1)] || mats[0]).side;
    const groups = g.groups && g.groups.length ? g.groups : [{ start: 0, count: idx ? idx.count : pos.count, materialIndex: 0 }];
    for (const gr of groups) {
      const sd = side(gr.materialIndex ?? 0);
      for (let i = gr.start; i + 2 < gr.start + gr.count; i += 3) {
        const i0 = idx ? idx.getX(i) : i, i1 = idx ? idx.getX(i + 1) : i + 1, i2 = idx ? idx.getX(i + 2) : i + 2;
        a.fromBufferAttribute(pos, i0).applyMatrix4(mesh.matrixWorld);
        b.fromBufferAttribute(pos, i1).applyMatrix4(mesh.matrixWorld);
        c.fromBufferAttribute(pos, i2).applyMatrix4(mesh.matrixWorld);
        // 三角形的朝向：法線 y > 0 ＝ 朝上（從上面往下看是逆時針）
        const nx = (b.y - a.y) * (c.z - a.z) - (b.z - a.z) * (c.y - a.y), ny = (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z), nz = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
        const up = ny > 0, down = ny < 0;
        // 垂直射線往下：正面朝上才算（FrontSide）；DoubleSide 兩面都算；BackSide 只算朝下
        if (sd === THREE.FrontSide && !up) continue;
        if (sd === THREE.BackSide && !down) continue;
        if (ny === 0) continue; // 垂直於地面的面，垂直射線打不到
        const t = { ax: a.x, ay: a.y, az: a.z, bx: b.x, by: b.y, bz: b.z, cx: c.x, cy: c.y, cz: c.z, ny, nx, nz };
        const x0 = Math.min(a.x, b.x, c.x), x1 = Math.max(a.x, b.x, c.x), z0 = Math.min(a.z, b.z, c.z), z1 = Math.max(a.z, b.z, c.z);
        const gx0 = Math.floor(x0 / CELL), gx1 = Math.floor(x1 / CELL), gz0 = Math.floor(z0 / CELL), gz1 = Math.floor(z1 / CELL);
        groundGrid.tris++;
        if ((gx1 - gx0 + 1) * (gz1 - gz0 + 1) > 64) { t.x0 = x0; t.x1 = x1; t.z0 = z0; t.z1 = z1; groundGrid.big.push(t); continue; }
        for (let gx = gx0; gx <= gx1; gx++) for (let gz = gz0; gz <= gz1; gz++) {
          const k = gx * 100003 + gz;
          let l = groundGrid.cells.get(k);
          if (!l) groundGrid.cells.set(k, (l = []));
          l.push(t);
        }
      }
    }
  }
}
function triY(t, x, z) {
  // 點 (x, z) 在三角形 xz 投影裡嗎？在的話回傳該點的高度，不在回傳 NaN
  const d1 = (x - t.bx) * (t.az - t.bz) - (t.ax - t.bx) * (z - t.bz);
  const d2 = (x - t.cx) * (t.bz - t.cz) - (t.bx - t.cx) * (z - t.cz);
  const d3 = (x - t.ax) * (t.cz - t.az) - (t.cx - t.ax) * (z - t.az);
  const neg = d1 < 0 || d2 < 0 || d3 < 0, pos = d1 > 0 || d2 > 0 || d3 > 0;
  if (neg && pos) return NaN;
  return t.ay - (t.nx * (x - t.ax) + t.nz * (z - t.az)) / t.ny;
}
// 從高度 yTop 往下 far 的垂直射線，回傳最高的交點高度（沒有回傳 null）
function groundFromGrid(x, z, yTop, far = 25) {
  if (groundGrid.n !== walkColliders.length) buildGroundGrid();
  const yBot = yTop - far;
  let best = -Infinity;
  const test = (t) => { const y = triY(t, x, z); if (y <= yTop && y >= yBot && y > best) best = y; };
  const l = groundGrid.cells.get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL));
  if (l) for (let i = 0; i < l.length; i++) test(l[i]);
  for (let i = 0; i < groundGrid.big.length; i++) { const t = groundGrid.big[i]; if (x >= t.x0 && x <= t.x1 && z >= t.z0 && z <= t.z1) test(t); }
  return best === -Infinity ? null : best;
}

// 主底板和主城地板的解析高度：主底板 0.0（半徑 = 外緣）、主城圓盤內 0.4。F-1b 把 legacyGround 關掉之後，地面查詢先問這裡，
// 沒登錄 walkable 的地方不再對整個 GLB 打射線；legacyGround 開著時不用（量過：主底板上約 5% 的點、主城裡約 12% 的點，舊的射線會吸到別的網格，結果不是 0.0／0.4）
function analyticGround(x, z) {
  const rt = ctx.runtime, h = rt?.zones?.helios;
  if (!h) return null;
  if (Math.hypot(x - h.x, z + h.y) <= h.r) return 0.4;
  if (Math.hypot(x, z) <= (rt.rimRadius ?? 0)) return 0.0;
  return null;
}

// 餘燼亭：舊的 API 名稱。牆的 AABB 用 box 登錄（group "hall"），爐用 circle／box
const tdHallBoxes = [];
function tdHallAddBox(x0, x1, y0, y1) {
  const a = Math.min(x0, x1), b = Math.max(x0, x1), c = Math.min(-y0, -y1), d = Math.max(-y0, -y1);
  tdHallBoxes.push({ x0: a, x1: b, z0: c, z1: d });
  addCollider("hall", { kind: "box", cx: (a + b) / 2, cz: (c + d) / 2, hx: (b - a) / 2, hz: (d - c) / 2, zMax: ctx.HALL.wallTop + 1.0 });
}
function tdHallClear() {
  tdHallBoxes.length = 0;
  clearColliders("hall");
}
function tdHallAddStoves() {
  const H = ctx.HALL, top = H.wallTop + 1.0;
  addCollider("hall", { kind: "circle", cx: H.mainStove.x, cz: -H.mainStove.y, r: H.mainStove.colR, zMax: top }); // 主爐圓柱
  addCollider("hall", { kind: "box", cx: H.auxStove.x, cz: -H.auxStove.y, hx: H.auxStove.colHx, hz: H.auxStove.colHy, square: true, zMax: top }); // 副爐矩形（方形推出，跟舊版一樣）
}
// 舊名稱：main.js 在玩家移動後呼叫
function tdHallCollide(pos) { resolveHorizontal(pos); }

const raycaster = new THREE.Raycaster();
const downVec = new THREE.Vector3(0, -1, 0);

export { PLAYER, addCollider, analyticGround, groundFromGrid, groundGrid, clearColliders, downVec, raycaster, resolveHorizontal, tdHallAddBox, tdHallAddStoves, tdHallBoxes, tdHallClear, tdHallCollide, walkColliders, world };
