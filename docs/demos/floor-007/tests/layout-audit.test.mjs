// layout-audit.test.mjs — 佈局審查回歸測試（2026-12-19 審查九項＋補審三項）
// 跑法：node docs/demos/floor-007/tests/layout-audit.test.mjs
// 斷言：觀眾席無雙圈重疊且 count 對齊、外圈房屋地形壓平、棕櫚不穿屋、
// 樓梯頂走廊全寬、貼花跟 PALM_LAYOUT、seed 子流隔離、材質鍵穩定。
import { readFileSync } from 'node:fs';
import { createTerrainField, seededRng, OUTER_HOUSES, RING_STALLS, ALLEYS } from '../terrain.js';
import { HOUSE_LAYOUT, PALM_LAYOUT, FRONT_STAIR, STREET_TREES, buildAudience } from '../scenery.js';

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${detail ? ' ' + detail : ''}`);
};
const src = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const indexSrc = src('index.html'), scenerySrc = src('scenery.js'),
  terrainSrc = src('terrain.js'), hallSrc = src('js/world/casino-hall.js');

// 1) 觀眾席：stub THREE 實跑 buildAudience，座位無重疊、count 對齊實際座位
{
  class IM {
    constructor(geo, mat, count) { this.count = count; this.instanceColor = null; }
    setColorAt() { this.instanceColor = { needsUpdate: false }; }
    setMatrixAt() {}
  }
  class Geo { translate() {} }
  class Obj { constructor() { this.position = { set() {} }; this.rotation = { set() {} }; } updateMatrix() {} }
  const THREE = {
    InstancedMesh: IM, CylinderGeometry: Geo, SphereGeometry: Geo, BoxGeometry: Geo,
    MeshStandardMaterial: class {}, Color: class { constructor(c) { this.c = c; } },
    Object3D: Obj,
  };
  const scene = { add() {} };
  const aud = buildAudience(THREE, scene);
  check('audience count=382', aud.count === 382, `count=${aud.count}`);
  check('audience instanced count aligned',
    aud.bodies.count === aud.count && aud.heads.count === aud.count && aud.arms.count === aud.count,
    `bodies=${aud.bodies.count} heads=${aud.heads.count} arms=${aud.arms.count}`);
  check('audience no double-ring loop', !scenerySrc.includes('per * 2'));
}

// 2) 外圈高度＋分層次序：鬥技場 r<=35.6 → 走巷 → 市集 r~40-52
//    → 房屋 r62-90（市集外側、山體之前）→ 山體；南北軸線清空、內圈無建築
{
  const field = createTerrainField();
  const worst = Math.max(...[...OUTER_HOUSES, ...HOUSE_LAYOUT.map((h) => [h.x, h.z])]
    .map(([x, z]) => field.heightAt(x, z)));
  check('outer houses terrain flat', worst < 0.5, `worst h=${worst.toFixed(2)}`);
  check('mountain still rises outside plaza', field.heightAt(110, 0) > 5,
    `h(110,0)=${field.heightAt(110, 0).toFixed(1)}`);
  check('outer houses count 34 eco 23', OUTER_HOUSES.length === 34
    && OUTER_HOUSES.filter((_, i) => i % 3 !== 2).length === 23,
    `n=${OUTER_HOUSES.length}`);
  const houseR = OUTER_HOUSES.map(([x, z]) => Math.hypot(x, z));
  const stallR = [...RING_STALLS.map(([x, z]) => Math.hypot(x, z)), 40, Math.hypot(33, 40)]; // 含南排 z40
  check('layer order arena<alley<market<alley<houses<mountain',
    35.6 < Math.min(...stallR) && Math.max(...stallR) < Math.min(...houseR)
    && Math.max(...houseR) < 92,
    `stall r${Math.min(...stallR).toFixed(1)}-${Math.max(...stallR).toFixed(1)} house r${Math.min(...houseR).toFixed(1)}-${Math.max(...houseR).toFixed(1)}`);
  check('inner arena clear of houses', Math.min(...houseR) > 60);
  check('north/south entrance axes clear', OUTER_HOUSES.every(([x]) => Math.abs(x) >= 40),
    `min|x|=${Math.min(...OUTER_HOUSES.map(([x]) => Math.abs(x)))}`);
}

// 3) 棕櫚房屋重疊：場景棕櫚幹距所有房屋 >7m；植被取樣排除房屋 footprint
{
  const houses = [...HOUSE_LAYOUT.map((h) => [h.x, h.z]), ...OUTER_HOUSES];
  let min = Infinity;
  for (const [px, pz] of PALM_LAYOUT) for (const [hx, hz] of houses)
    min = Math.min(min, Math.hypot(px - hx, pz - hz));
  check('palm-house trunk clearance', min > 7, `min=${min.toFixed(1)}m`);
  check('veg sample excludes houses', terrainSrc.includes('植被不入房屋 footprint'));
  check('veg exclusion legacy-only (no seed drift)', terrainSrc.includes('buildings.slice(0, eco ? 10 : 14)'));
}

// 4) 樓梯頂隱形牆：走廊全寬 halfW、高台頂地面全寬、門面仍封
check('stair-top corridor full width',
  indexSrc.includes('Math.abs(x) < FRONT_STAIR.halfW && z < -63.1 && z > -66.15'));
check('platform-top ground full width', indexSrc.includes('platformTop'));
check('stair geometry sane', FRONT_STAIR.halfW === 4.5 && FRONT_STAIR.steps === 18);

// 5) 貼花跟搬：棕櫚貼花讀 PALM_LAYOUT、花槽座標對齊、花園房屋貼花傳入
check('decals follow PALM_LAYOUT', scenerySrc.includes('...PALM_LAYOUT.map'));
check('flower trough decal aligned', scenerySrc.includes('[-4.9, -34.9'));
check('density house decals passed', indexSrc.includes('terrainFx.densityPlacements.map'));
check('palm colliders follow layout', indexSrc.includes('...PALM_LAYOUT.map(([x, z])'));

// 6) seed 漂移：子流隔離存在；同子種子可重現、不同子種子不同流
{
  for (const name of [':scatter-trees', ':scatter-rocks', ':stalls', ':veg-palms',
    ':fill-patches', ':density:', ':facade:', ':crates:'])
    check(`seed substream ${name}`, terrainSrc.includes(name));
  const a = seededRng('f007-aegean01:stalls'), b = seededRng('f007-aegean01:stalls');
  check('seed reproducible', a() === b() && a() === b());
}

// 7) 藍毯逐級貼踏面（非斜面埋鼻）
check('carpet per-tread instanced', scenerySrc.includes('carpetIM') && !scenerySrc.includes('carpet.rotation.x'));

// 8) 材質鍵：hall M() 穩定鍵＋函式入鍵；風化鍵含 groundY
check('hall material key stable', hallSrc.includes('restKey') && hallSrc.includes("k + '=fn:'"));
check('weathering key includes groundY', scenerySrc.includes("groundY.toFixed(2)"));

// 9) 矩陣凍結：動態根排除村民/生態/分區，hall 凍結排除 spinners/NPC
check('merge excludes dynamic groups',
  indexSrc.includes('VILLAGERS.group, ECOLOGY.group, DISTRICTS.group'));
check('hall freeze excludes dynamic', hallSrc.includes('dynamic.has(a)'));

// 10) 文件數字：量測文件不再宣稱新 calls 未量（深夜補記已量）
{
  const doc = src('MEASUREMENT-20261218.md');
  check('doc numbers current', !doc.includes('新 calls/FPS/實機觀感未量'));
}

// 11) 四類佈局兩兩外接圓無重疊＋貼花/污漬座標一致＋地圖座標同步（選 a：維持棕櫚 8 點）
{
  const items = [
    ...HOUSE_LAYOUT.map((h) => ({ id: 'whiteHouse#' + h.i, x: h.x, z: h.z, r: Math.hypot(h.w, h.d) / 2 })),
    ...PALM_LAYOUT.map(([x, z], i) => ({ id: 'palm#' + i, x, z, r: 2.2 })),
    ...OUTER_HOUSES.map(([x, z], i) => ({ id: 'outerHouse#' + i, x, z, r: 5.5 })),
    ...RING_STALLS.map(([x, z], i) => ({ id: 'stall#' + i, x, z, r: 1.7 })),
  ];
  const hits = [];
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = items[i], b = items[j], d = Math.hypot(a.x - b.x, a.z - b.z);
    if (d < a.r + b.r) hits.push(`${a.id}<->${b.id} ${d.toFixed(2)}<${(a.r + b.r).toFixed(2)}`);
  }
  check('layout footprints no overlap', hits.length === 0, `checked=${items.length} hits=${hits.join(';') || 0}`);
  check('layout items 62 (white4+palm8+outer34+stall16)', items.length === 62, `n=${items.length}`);
  check('palm layout keeps 8 points', PALM_LAYOUT.length === 8, `n=${PALM_LAYOUT.length}`);
  check('wall stain at platform south face', scenerySrc.includes('-63.92') && !scenerySrc.includes('-43.92'));
  check('map casino coord synced -78', indexSrc.includes("[0,-78,'賭場'") && indexSrc.includes('pz=-78'));
  check('map avenue north end -54.6', indexSrc.includes('road([[0,58],[0,-54.6]],4)'));
  check('hall material color key hex', hallSrc.includes('color?.isColor ? color.getHex() : color'));
  check('flickers intensity only', hallSrc.includes('f.light.intensity') && !/flickers[^}]*\.position/.test(hallSrc));
}

// 12) 走巷：分層半徑次序、放射道淨空、南北軸線無放射道、地圖同源
{
  const stallR = [...RING_STALLS.map(([x, z]) => Math.hypot(x, z)), 40, Math.hypot(33, 40)];
  const houseR = OUTER_HOUSES.map(([x, z]) => Math.hypot(x, z));
  // 南角兩攤 r56.4 佔外圈巷帶中段：驗兩側通行寬度，不假裝巷帶全空
  const encroach = stallR.filter((r) => r > ALLEYS.outer.r0);
  check('alley layer radii arena<inner<market<outer<houses',
    35.6 < ALLEYS.inner.r0 && ALLEYS.inner.r1 <= 44.5
    && ALLEYS.outer.r1 < Math.min(...houseR) - 2.4
    && encroach.length === 2
    && encroach.every((r) => r - 0.9 - ALLEYS.outer.r0 >= 1.5 && ALLEYS.outer.r1 - (r + 0.9) >= 1.5),
    `inner ${ALLEYS.inner.r0}-${ALLEYS.inner.r1} outer ${ALLEYS.outer.r0}-${ALLEYS.outer.r1} encroach=${encroach.map((r) => r.toFixed(1)).join(',')} houseMin=${Math.min(...houseR).toFixed(1)}`);
  check('alley widths walkable', ALLEYS.inner.r1 - ALLEYS.inner.r0 >= 4
    && ALLEYS.outer.r1 - ALLEYS.outer.r0 >= 4 && ALLEYS.spokeWidth >= 3);
  // 放射道淨空：線段距攤位/房屋/白屋/棕櫚/噴泉 footprint 外接圓 > 半寬
  const items = [
    ...RING_STALLS.map(([x, z]) => ({ x, z, r: 1.7 })),
    ...Array.from({ length: 12 }, (_, i) => ({ x: -33 + i * 6, z: 40, r: 1.7 })),
    ...OUTER_HOUSES.map(([x, z]) => ({ x, z, r: 5.5 })),
    ...HOUSE_LAYOUT.map((h) => ({ x: h.x, z: h.z, r: Math.hypot(h.w, h.d) / 2 })),
    ...PALM_LAYOUT.map(([x, z]) => ({ x, z, r: 2.2 })),
    { x: 16, z: 46, r: 3.4 },
  ];
  const segDist = (px, pz, ax, az, bx, bz) => {
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
  };
  let worst = Infinity;
  for (const deg of ALLEYS.spokesDeg) {
    const a = deg * Math.PI / 180, ux = Math.cos(a), uz = Math.sin(a);
    for (const it of items)
      worst = Math.min(worst, segDist(it.x, it.z, ux * ALLEYS.inner.r0, uz * ALLEYS.inner.r0,
        ux * ALLEYS.outer.r1, uz * ALLEYS.outer.r1) - it.r - ALLEYS.spokeWidth / 2);
  }
  check('alley spokes clear of footprints', worst > 0, `worst clearance=${worst.toFixed(2)}m spokes=${ALLEYS.spokesDeg.length}`);
  check('alley spokes off north/south axis',
    ALLEYS.spokesDeg.every((d) => Math.abs(((d - 90) % 180 + 180) % 180) > 20
      && Math.abs(((d - 90) % 180 + 180) % 180) < 160),
    `spokes=${ALLEYS.spokesDeg.join(',')}`);
  check('alley single-source scene+map', indexSrc.includes("import { buildTerrain, ALLEYS, OUTER_HOUSES }")
    && indexSrc.includes('ALLEYS.inner.r0') && indexSrc.includes('ALLEYS.spokesDeg'));
  check('alley zero collision (pavement only)', !indexSrc.includes('alleys') || !/colliders\.push\([^)]*alley/i.test(indexSrc));
  // 道路分級：主大道 > 環路 > 放射道 > 巷弄（寬度遞減）
  check('road hierarchy widths main>ring>spoke>lane',
    ALLEYS.mainWidth > ALLEYS.inner.r1 - ALLEYS.inner.r0
    && ALLEYS.outer.r1 - ALLEYS.outer.r0 > ALLEYS.spokeWidth
    && ALLEYS.spokeWidth > ALLEYS.laneWidth && ALLEYS.laneWidth >= 2,
    `main=${ALLEYS.mainWidth} ring=${(ALLEYS.inner.r1 - ALLEYS.inner.r0).toFixed(1)}/${(ALLEYS.outer.r1 - ALLEYS.outer.r0).toFixed(1)} spoke=${ALLEYS.spokeWidth} lane=${ALLEYS.laneWidth}`);
  // 巷弄：起點接外圈環路、終點接外圈步道（無斷頭），逐段避房屋 footprint
  const laneItems = [
    ...OUTER_HOUSES.map(([x, z]) => ({ x, z, r: 4.3 })),
    ...HOUSE_LAYOUT.map((h) => ({ x: h.x, z: h.z, r: 4.6 })),
    ...PALM_LAYOUT.map(([x, z]) => ({ x, z, r: 1.2 })),
  ];
  let laneWorst = Infinity;
  for (const lane of ALLEYS.lanes)
    for (let i = 0; i < lane.length - 1; i++)
      for (const it of laneItems)
        laneWorst = Math.min(laneWorst, segDist(it.x, it.z, lane[i][0], lane[i][1],
          lane[i + 1][0], lane[i + 1][1]) - it.r - ALLEYS.laneWidth / 2);
  check('lanes clear of house footprints', laneWorst > 0,
    `worst clearance=${laneWorst.toFixed(2)}m lanes=${ALLEYS.lanes.length}`);
  check('lanes connect ring to promenade (no dead ends)', ALLEYS.lanes.every((lane) => {
    const r0 = Math.hypot(...lane[0]), r1 = Math.hypot(...lane[lane.length - 1]);
    return r0 >= ALLEYS.outer.r0 && r0 <= ALLEYS.outer.r1 && r1 >= 92 && r1 <= 99;
  }), ALLEYS.lanes.map((l) => `${Math.hypot(...l[0]).toFixed(0)}->${Math.hypot(...l[l.length - 1]).toFixed(0)}`).join(' '));
  check('road structure single-source map', indexSrc.includes('ALLEYS.lanes')
    && indexSrc.includes('ALLEYS.mainSouthZ') && indexSrc.includes('GRADE'));
}

// 13) 鬥技場南北入口淨空：石牆/貼片/拱門/台地環不跨通道，淨寬 ≥7.2m
{
  // 石牆：中心 |x|<5.1 跳過、石寬 2.9 → 邊緣 |x|≥3.65，淨寬 ≥7.3
  check('arena stone wall entrance gap', scenerySrc.includes('Math.abs(Math.cos(a)*r)<5.1')
    && 2 * (5.1 - 2.9 / 2) >= 7.2, `clear=${(2 * (5.1 - 1.45)).toFixed(1)}m`);
  check('arena arches skip north/south', scenerySrc.includes('gI===2||gI===6'));
  // 貼片：中心 |x|<4.9 跳過、寬 2.4 → 邊緣 |x|≥3.6，淨寬 ≥7.2
  check('wall stain entrance gap', scenerySrc.includes('Math.abs(Math.cos(a)*35.25)<4.9')
    && 2 * (4.9 - 2.4 / 2) >= 7.2, `clear=${(2 * (4.9 - 1.2)).toFixed(1)}m`);
  // 台地環：分段缺口半角 .11rad，r40.5 淨寬 2*r*sin(.11)≈8.9
  check('terrace rings entrance gap', scenerySrc.includes('const gap = .11')
    && 2 * 40.5 * Math.sin(.11) >= 7.2, `clear=${(2 * 40.5 * Math.sin(.11)).toFixed(1)}m`);
}

// 14) 街道樹：16 棵、離南北軸線、避攤位/房屋/棕櫚/巷弄/放射道、碰撞同步
{
  check('street trees count 16', STREET_TREES.length === 16, `n=${STREET_TREES.length}`);
  check('street trees off entrance axis', STREET_TREES.every(([x]) => Math.abs(x) >= 8),
    `min|x|=${Math.min(...STREET_TREES.map(([x]) => Math.abs(x))).toFixed(1)}`);
  // 鬥技場半徑 35.6（看台/石牆）：樹幹＋樹冠不得入場，留邊距 r>40
  check('street trees outside arena', STREET_TREES.every(([x, z]) => Math.hypot(x, z) > 40),
    `min r=${Math.min(...STREET_TREES.map(([x, z]) => Math.hypot(x, z))).toFixed(1)}`);
  const near = (pts, d) => Math.min(...STREET_TREES.flatMap(([x, z]) =>
    pts.map(([px, pz]) => Math.hypot(x - px, z - pz)))) > d;
  check('street trees clear of stalls', near(RING_STALLS, 4));
  check('street trees clear of houses', near([...HOUSE_LAYOUT.map((h) => [h.x, h.z]),
    ...OUTER_HOUSES], 7));
  check('street trees clear of palms', near(PALM_LAYOUT, 6));
  const segDist = (px, pz, ax, az, bx, bz) => {
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
  };
  let laneWorst = Infinity, spokeWorst = Infinity;
  for (const [x, z] of STREET_TREES) {
    for (const lane of ALLEYS.lanes)
      for (let i = 0; i < lane.length - 1; i++)
        laneWorst = Math.min(laneWorst, segDist(x, z, lane[i][0], lane[i][1], lane[i + 1][0], lane[i + 1][1]));
    for (const deg of ALLEYS.spokesDeg) {
      const a = deg * Math.PI / 180;
      spokeWorst = Math.min(spokeWorst, segDist(x, z, Math.cos(a) * ALLEYS.inner.r0,
        Math.sin(a) * ALLEYS.inner.r0, Math.cos(a) * ALLEYS.outer.r1, Math.sin(a) * ALLEYS.outer.r1));
    }
  }
  check('street trees clear of lanes', laneWorst > 3, `worst=${laneWorst.toFixed(1)}m`);
  check('street trees clear of spokes', spokeWorst > 3, `worst=${spokeWorst.toFixed(1)}m`);
  check('street tree colliders synced', indexSrc.includes('...STREET_TREES.map(([x, z]) => ({ x, z, r: .4 }))'));
}

console.log(`failed=${failed}`);
process.exit(failed ? 1 : 0);
