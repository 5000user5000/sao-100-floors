// 起點之鎮的外城牆、城裡的屋頂、西北門四周。門樓與街屋見 city-buildings.js。
import * as THREE from 'three';
import { createWall } from '../lib/walls.js';
import { BUTTRESS, THICKNESS, gateJoint, wallBarrier, wallPieces } from '../terrain/city-wall.js';
import { hash } from '../lib/math.js';
import { SPOTS, cityEdge, groundHeight } from '../terrain/land.js';
import { GATE, GATE_BACK, buildGatehouse, buildStreet } from './city-buildings.js';
import { PropBatch, box, cone, drum, offsetFrom, placeAt } from './prop-batch.js';

const WALL = { height: 12, thickness: THICKNESS, segments: { desktop: 30, laptop: 20, phone: 9 } };
const FINE_SEGMENTS = { desktop: 4, laptop: 3, phone: 2 }; // 門兩邊各幾段有垛口和扶壁
const SEGMENTS_PER_BATCH = 15;
const STREET_HOUSES = { desktop: 6, laptop: 4, phone: 2 };
const STONE = '#c3cad2';
const STONE_DARK = '#a3a9b0';

export function addWallSegment(batch, from, to, isFine) {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const x = (from.x + to.x) / 2;
  const y = (from.y + to.y) / 2;
  const turn = Math.atan2(to.y - from.y, to.x - from.x);
  const base = Math.min(groundHeight(from.x, from.y), groundHeight(to.x, to.y)) - 2;
  const place = (geometry, along, across, height) => geometry
    .translate(along, height, across).rotateY(turn).translate(x, base, -y);

  batch.add(place(box(length + 0.4, WALL.height + 2, WALL.thickness), 0, 0, 0), 'stone', STONE);
  batch.add(place(box(length + 0.4, 1.3, WALL.thickness + 0.9), 0, 0, 0.8), 'stone', STONE_DARK);
  batch.add(place(box(length + 0.4, 0.45, WALL.thickness + 0.8), 0, 0, WALL.height + 1.2), 'stone', STONE_DARK);

  if (!isFine) return; // 遠處的城牆只看得到輪廓
  const outside = -WALL.thickness / 2; // 城外那一面
  const pitch = 2.6;
  const merlons = Math.floor(length / pitch);
  for (let i = 0; i < merlons; i++) {
    const along = (i + 0.5 - merlons / 2) * pitch;
    batch.add(place(box(pitch * 0.55, 1.35, 0.7), along, outside, WALL.height + 2), 'stone', STONE);
  }
  const buttresses = Math.floor(length / BUTTRESS.every);
  for (let i = 0; i < buttresses; i++) {
    const along = (i + 0.5 - buttresses / 2) * BUTTRESS.every;
    batch.add(place(box(BUTTRESS.width, WALL.height * 0.72, BUTTRESS.depth), along, -BUTTRESS.out, 0), 'stone', STONE_DARK);
    batch.add(place(box(0.32, 1.5, 0.2), along + 6.5, outside - 0.02, WALL.height * 0.6), 'plain', '#15130f');
  }
}

export function addWallTower(batch, at, sides) {
  const base = groundHeight(at.x, at.y) - 2;
  const place = (geometry, height) => geometry.translate(at.x, base + height, -at.y);
  batch.add(place(drum(4.1, 4.7, WALL.height + 6, sides), 0), 'stone', STONE);
  batch.add(place(drum(4.9, 4.2, 1.4, sides), WALL.height + 5), 'stone', STONE_DARK);
  batch.add(place(cone(5.3, 6.4, sides), WALL.height + 6.4), 'roof', '#ffffff');
}

// 補在牆頭和門樓中間。分兩截砌：不夠長的只有垛口、沒有扶壁，不會凸到長凳和火把那邊
function addGateJoint(batch, piece) {
  const { from, to } = gateJoint(piece);
  const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
  // 和旁邊那一段同一個方向砌，垛口才在同一面
  addWallSegment(batch, to, middle, piece.isFine);
  addWallSegment(batch, middle, from, piece.isFine);
}

// 這一檔畫質畫了哪幾段，就擋哪幾段。wholeSide：路沿著走的那一側，三檔都畫滿
const piecesFor = (quality, hasGap, wholeSide) => wallPieces(WALL.segments[quality.name], { hasGap, wholeSide, fine: FINE_SEGMENTS[quality.name] });
export const cityBarrier = (quality, says, hasGap = true, wholeSide = 0) => wallBarrier(piecesFor(quality, hasGap, wholeSide), says);

export function buildWalls(quality, materials, hasGap = true, screens = null, wholeSide = 0) {
  const meshes = [];
  const pieces = piecesFor(quality, hasGap, wholeSide);
  // 分成幾段各自一批：整圈合成一批的話，背對著城也裁不掉
  for (const direction of [-1, 1]) {
    let batch = new PropBatch();
    const side = pieces.filter(piece => piece.direction === direction);
    for (const piece of side) {
      const { i, from, to, isFine, isMissing, hasTower } = piece;
      if (i === 0) {
        addGateJoint(batch, piece);
        const joint = gateJoint(piece);
        screens?.push({ ...createWall(joint.from, joint.to), radius: WALL.thickness / 2 });
      }
      if (screens && !isMissing) {
        screens.push({ ...createWall(from, to), radius: WALL.thickness / 2 });
        if (hasTower) screens.push({ ...to, tx: 1, ty: 0, length: 0, radius: 4.7 });
      }
      if (!isMissing) addWallSegment(batch, from, to, isFine);
      if (hasTower && !isMissing) addWallTower(batch, to, isFine ? 10 : 6);
      const isLast = i === side.length - 1;
      if (i % SEGMENTS_PER_BATCH === SEGMENTS_PER_BATCH - 1 || isLast) {
        meshes.push(...batch.build('wall', materials));
        batch = new PropBatch();
      }
    }
  }
  return meshes;
}

// 城裡的屋頂：只從牆頭和門洞看得到
// isKeptClear(x, y)：這裡不要放遠景用的房子
export function buildRooftops(materials, count, isKeptClear = () => false, pieces = 4) {
  const quarters = Array.from({ length: pieces }, () => ({ batch: new PropBatch(), glow: new PropBatch() }));
  let placed = 0;
  for (let k = 0; placed < count && k < 4000; k++) {
    const x = -2300 + 2700 * hash(k, 51);
    const y = -3700 + 1700 * hash(k, 52);
    const nearGate = Math.hypot(x - SPOTS.gate.x, y - SPOTS.gate.y) < 130;
    if (cityEdge(x, y) > 0.965 || Math.hypot(x, y + 3400) < 560 || nearGate || isKeptClear(x, y)) continue;
    placed++;
    const { batch, glow } = quarters[((x < SPOTS.gate.x ? 0 : 1) + (y < -2850 ? 0 : 2)) % pieces];
    const width = 11 + 9 * hash(k, 53);
    const wall = 8 + 6 * hash(k, 55);
    const turn = hash(k, 54) * 3;
    const place = geometry => geometry.rotateY(turn).translate(x, groundHeight(x, y), -y);
    batch.add(place(box(width, wall, width * 1.2)), 'plaster', '#d9ccb2');
    const roof = new THREE.CylinderGeometry(0.01, 1, 1, 4, 1).rotateY(Math.PI / 4)
      .scale(width * 0.78, width * 0.62, width * 0.92).translate(0, wall + width * 0.31, 0);
    batch.add(place(roof), 'roof', '#ffffff');
    glow.add(place(new THREE.PlaneGeometry(1.4, 1.6).translate(0, wall * 0.75, width * 0.6 + 0.06)), 'glow', '#ffc168');
  }
  return quarters.flatMap(({ batch, glow }) => [...batch.build('rooftops', materials), ...glow.build('rooftops', materials)]);
}

// 埃米爾放在門邊的兩個碗，和他的燈
export function buildGateProps(materials, hasBowls = true) {
  const batch = new PropBatch();
  const glow = new PropBatch();
  const gate = SPOTS.gate;
  const bench = { right: 5.6, forward: 5.2, turn: 0.15 };
  batch.add(placeAt(gate, box(1.7, 0.46, 0.62), bench), 'stone', STONE);
  const profile = [[0.03, 0], [0.09, 0.01], [0.17, 0.07], [0.2, 0.13], [0.185, 0.13], [0.15, 0.075], [0.02, 0.035]];
  const bowl = () => new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 14);
  if (hasBowls) {
    batch.add(placeAt(gate, bowl(), { ...bench, right: bench.right - 0.38, height: 0.46 }), 'plain', '#c8a173');
    batch.add(placeAt(gate, bowl(), { ...bench, right: bench.right + 0.38, height: 0.46 }), 'plain', '#8fa3a0');
  }
  for (const right of [-4.6, 4.6]) {
    batch.add(placeAt(gate, box(0.12, 0.12, 0.7), { right, forward: 1.3, height: 4.4 }), 'plain', '#2a2622');
    glow.add(placeAt(gate, box(0.34, 0.5, 0.34), { right, forward: 1.6, height: 3.8 }), 'glow', '#ffc977');
  }
  return [...batch.build('gate-props', materials), ...glow.build('gate-lamps', materials)];
}

// 門洞兩側和門樓正反面，只給鏡頭用，不擋走路的人。沿著門洞兩側轉進去，不把門洞封死
export function gateScreens() {
  const screens = [];
  for (const side of [-1, 1]) {
    const edge = sign => offsetFrom(SPOTS.gate, side * GATE.halfPassage, GATE_BACK + (sign * GATE.depth) / 2);
    screens.push(createWall(edge(-1), edge(1)));
    for (const sign of [-1, 1]) screens.push(createWall(edge(sign), offsetFrom(SPOTS.gate, side * GATE.halfWidth, GATE_BACK + (sign * GATE.depth) / 2)));
  }
  return screens;
}

// hasGap：西北門往西那一段沒砌完的牆；從別的城門看出去沒有。wholeSide：路沿著哪一側的牆走，見 terrain/city-wall.js。hasBowls：埃米爾的兩個碗。says：碰到牆的時候說什麼
export function createCity(quality, materials, { hasGap = true, wholeSide = 0, hasBowls = true, says } = {}) {
  const gate = SPOTS.gate;
  const screens = gateScreens();
  const { walls, solids } = cityBarrier(quality, says, hasGap, wholeSide);
  for (const side of [-1, 1]) {
    for (const right of [6.6, 11, 15.4]) {
      solids.push({ ...offsetFrom(gate, side * right, -7), radius: 4.2 });
    }
  }
  solids.push({ ...offsetFrom(gate, 5.6, 5.2), radius: 0.9 });
  const rooftops = { desktop: 260, laptop: 150, phone: 36 }[quality.name];

  return {
    solids, walls, screens,
    meshes: [
      ...buildGatehouse(materials).map(mesh => ({ mesh, tall: 21, castsShadow: true })),
      ...buildStreet(materials, STREET_HOUSES[quality.name]).map(mesh => ({ mesh, within: 300 })), // 只從門洞看得到
      ...buildGateProps(materials, hasBowls).map(mesh => ({ mesh, tall: 0.7 })),
      ...buildWalls(quality, materials, hasGap, screens, wholeSide).map(mesh => ({ mesh, tall: WALL.height })),
      ...buildRooftops(materials, rooftops).map(mesh => ({ mesh, tall: WALL.height })),
    ],
  };
}
