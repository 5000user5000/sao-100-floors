// 第 46 層｜Boss 戰切片：場景幾何與規格數字的單一來源
// 規格來源：floors/floor-046/boss.md（v0.4 分支版）前言與 §3 招式表。改數字時 boss.md 與此檔要一起改。
import * as THREE from 'three';

export const POND = { x: 0, z: 0, r: 20, waterY: -0.5, bedY: -12 };     // 直徑 40 m 靜水池
export const PLATFORM = { halfW: 30, zNorth: -52, zSouth: 6 };           // 無字殿前石砌平台（頂面 y = 0）
export const HALL = { x: 0, z: -48 };
export const MIN_TELEGRAPH = 0.8;                                         // boss.md min_telegraph_sec

// boss.md frontmatter phase2_reflection（原值）
export const P2 = {
  pond_diameter_m: 40, surfacing_points: 6, surfacing_interval_sec: 18, observer_lead_sec: 4,
  frontline_telegraph_sec: 1.0, ripple_blind_sec: 3, switch_window_sec: 6,
};
export const HP_P1_END = 60, HP_P2_END = 25;

// 六座石燈籠，編號 1–6，由西到東，沿池緣（以池心為圓心的方位角，0° = 正北 -z）
export const LANTERN_AZ = [-70, -42, -14, 14, 42, 70];
export const LANTERN_R = POND.r + 2.2;
export function lanternPos(i) {
  const a = THREE.MathUtils.degToRad(LANTERN_AZ[i]);
  return new THREE.Vector3(POND.x + LANTERN_R * Math.sin(a), 0, POND.z - LANTERN_R * Math.cos(a));
}
export function lanternDir(i) { // 池心指向燈籠的單位向量（水平）
  const a = THREE.MathUtils.degToRad(LANTERN_AZ[i]);
  return new THREE.Vector3(Math.sin(a), 0, -Math.cos(a));
}

// 兩座觀測亭：觀魚亭（池東孤石 6 m）、聽雨亭（池西土丘 4 m）
export const PAV = {
  east: { id: 'east', name: '觀魚亭', x: 37, z: -8, h: 6, yaw: -Math.PI / 2 },
  west: { id: 'west', name: '聽雨亭', x: -37, z: -8, h: 4, yaw: Math.PI / 2 },
};

// 世界旗標（boss.md「世界旗標的影響」表）。網址 ?flags=schedule,forced,sketch（也接受完整旗標名）
export function resolveFlags(search) {
  const raw = (new URLSearchParams(search).get('flags') || '').split(',').map((s) => s.trim()).filter(Boolean);
  const has = (...names) => raw.some((r) => names.includes(r));
  const f = {
    sluice_schedule_kept: has('schedule', 'sluice_schedule_kept', 'flag_f046_sluice_schedule_kept'),
    gates_forced_open: has('forced', 'gates_forced_open', 'flag_f046_gates_forced_open'),
    builders_sketch_found: has('sketch', 'builders_sketch_found', 'flag_f046_builders_sketch_found'),
  };
  const kept = f.sluice_schedule_kept && !f.gates_forced_open; // 兩者互斥時以「強開」為準
  return {
    ...f,
    pavilions: kept ? ['east', 'west'] : ['east'],
    frontTelegraph: f.gates_forced_open ? 1.6 : P2.frontline_telegraph_sec,
    rippleBlind: f.builders_sketch_found ? 1.5 : P2.ripple_blind_sec,
    shallow: f.gates_forced_open,
    label: ['未抉擇（預設）'].filter(() => !raw.length).concat(
      f.sluice_schedule_kept ? ['sluice_schedule_kept'] : [], f.gates_forced_open ? ['gates_forced_open'] : [],
      f.builders_sketch_found ? ['builders_sketch_found'] : []).join(' + '),
  };
}

// 招式數字（boss.md §3）。dmg / block 皆為「前衛最大 HP 的百分比」，直接當玩家 HP% 扣。
export const MOVES = {
  charge:  { name: '負碑衝撞', tele: 1.2, dmg: 35, block: 10, laneW: 6, laneL: 25 },
  stomp:   { name: '踏地', tele: 1.0, dmg: 20, radius: 8 },
  rear:    { name: '立身前撲', tele: 1.4, dmg: 45, block: 12, fanDeg: 120, radius: 10, windowBelly: 4, windowMiss: 1 },
  sweep:   { name: '碑尾橫掃', tele: 0.9, dmg: 30, block: 9, radius: 12, knock: 6 },
  bite:    { name: '燈下撲咬', dmg: 25, block: 8 },
  tide:    { name: '潛流拍岸', tele: 1.2, dmg: 12, edge: 2, push: 3 },
  crack:   { name: '碑裂', tele: 1.5, dmg: 15, block: 5, radius: 10, window: 3 },
  triple:  { name: '卸甲三連撲', tele: 0.8, dmg: 20, block: 7, len: 10, rest: 2 },
  spin:    { name: '甩尾旋身', tele: 0.9, dmg: 25, block: 8, radius: 9, knock: 5, dizzy: 1.5 },
  rubble:  { name: '殘碑衝撞', tele: 0.8, dmg: 30, block: 10, laneW: 5, laneL: 30, stuck: 3 },
};

export const PAL = { stone: 0x8a8780, ground: 0x6e6f68, bed: 0x34463f, wall: 0x4a5450, waterColor: 0x2a4a48, sunColor: 0xf4f6f2, celadon: 0x7fa79f };
