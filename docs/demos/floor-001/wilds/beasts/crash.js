// 野豬衝過頭，正面撞上樹、大石頭、舊石牆：當場停住，露出破綻（fight/opening.js），彈開半公尺，一屁股坐下。樹晃一下、掉幾片葉子；石頭掉一把灰。
import { FEEL, reactionOf } from '../fight/feel.js';
import { OPENING, isHeadOn } from '../fight/opening.js';
import { wrapAngle } from '../lib/math.js';
import { stopAtTrunk, stopAtWall } from '../lib/walls.js';
import { groundHeight } from '../terrain/land.js';
import { trunksNear } from '../terrain/planting.js';

// 退多遠、退幾秒才坐下。slant 不直直往後，往牠露出樹幹的那一側斜幾弧度：樹後面的人繞過來一樣快搆得到；reels 身體也歪向那一側幾弧度，坐著的側面才看得到
const BACK = { distance: 0.5, seconds: 0.36, slant: 1.2, reels: 1.4 };
const LEAVES = 16; // 手機一半
const GREENS = [[0.1, 0.15, 0.03], [0.2, 0.19, 0.05], [0.07, 0.11, 0.025]]; // 線性的顏色，看起來會亮很多

const toward = (from, to) => {
  const away = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return { x: (to.x - from.x) / away, y: (to.y - from.y) / away };
};

// 這一步碰到哪些硬的東西就停在外面。回傳正面撞上的那一個 { kind: 'tree' 或 'stone', x, y }；擦過、被推過去的是 null
export function stopAtHard(boar, before, { stones = [], stoneWalls = [] }, reach) {
  const wasFast = { heading: boar.heading, speed: boar.speed };
  let struck = null;
  const meet = (kind, to, at) => {
    if (isHeadOn(wasFast, to)) struck ??= { kind, ...at };
    boar.speed *= 0.5;
  };
  for (const trunk of trunksNear(boar.x, boar.y)) if (stopAtTrunk(boar, before, trunk, reach)) meet('tree', toward(boar, trunk), trunk);
  for (const stone of stones) if (stopAtTrunk(boar, before, stone, reach)) meet('stone', toward(boar, stone), stone);
  for (const wall of stoneWalls) {
    if (!stopAtWall(boar, before, wall, reach)) continue;
    const side = Math.sign((before.y - wall.y) * wall.tx - (before.x - wall.x) * wall.ty) || 1;
    meet('stone', { x: wall.ty * side, y: -wall.tx * side }, { x: boar.x + wall.ty * side * reach, y: boar.y - wall.tx * side * reach });
  }
  return struck;
}

// 坐下了沒：退開的那一小段還站著
export const isSeated = ({ isOpen, openedBy, openFor }) => isOpen && openedBy === 'crashed' && openFor < OPENING.crash - BACK.seconds;

// 往後退，離開撞到的東西，永遠退向人的另一邊。後面有樹、有牆，走的時候自己會停（boars.js 的 #move）
function backAway(boar, struck) {
  const { looksTo } = boar.body;
  const way = Math.atan2(boar.y - struck.y, boar.x - struck.x) - looksTo * BACK.slant; // 牠面向樹：左手邊是往外的方向減 90 度
  boar.reelsTo = wrapAngle(boar.heading + looksTo * BACK.reels);
  boar.recoil({ x: boar.x - Math.cos(way), y: boar.y - Math.sin(way) }, { ...FEEL.beast, ...reactionOf(boar), side: looksTo, rears: true, distance: BACK.distance, seconds: BACK.seconds });
}

// 頭歪向樹幹外側：從人那邊看過去，牠露出樹幹的那一邊。白氣也往那邊散，才不會被樹擋住
function sideOut(boar, struck, player) {
  if (!player) return 1;
  const [toX, toY] = [struck.x - player.x, struck.y - player.y];
  const isLeftOfTree = toX * (boar.y - player.y) - toY * (boar.x - player.x) > 0; // 人的左邊
  const left = { x: -Math.sin(boar.heading), y: Math.cos(boar.heading) };
  return (left.x * -toY + left.y * toX > 0) === isLeftOfTree ? 1 : -1;
}

export function crash(boar, struck, { puffs, sound, shakeTree, isPhone, player }) {
  boar.setMood('spent', OPENING.crash);
  boar.openUp(OPENING.crash, 'crashed');
  boar.speed = 0;
  boar.body.looksTo = sideOut(boar, struck, player);
  backAway(boar, struck);
  sound.at('halt', boar); // 蹄聲停
  sound.at('crash', boar, struck.kind);
  if (struck.kind === 'tree') {
    shakeTree?.(struck, boar.heading);
    dropLeaves(puffs, struck, isPhone);
  } else dropGrit(puffs, struck, boar.heading);
}

function dropLeaves(puffs, { x, y }, isPhone) {
  const ground = groundHeight(x, y);
  for (let i = 0; i < (isPhone ? LEAVES / 2 : LEAVES); i++) {
    const [angle, away] = [Math.random() * 6.3, 0.4 + Math.random() * 1.2];
    puffs.emit({ x: x + Math.cos(angle) * away, y: ground + 2.4 + Math.random() * 1.8, z: -y + Math.sin(angle) * away }, {
      vx: (Math.random() - 0.5) * 0.9, vy: -0.5 - Math.random() * 0.4, vz: (Math.random() - 0.5) * 0.9, gravity: 0.5,
      radius: isPhone ? 0.065 : 0.05, grow: 0, opacity: 1, color: GREENS[i % GREENS.length], life: 1.7 + Math.random() * 0.8,
    });
  }
}

function dropGrit(puffs, { x, y }, heading) {
  const ground = groundHeight(x, y);
  for (let i = 0; i < 10; i++) {
    puffs.emit({ x: x + (Math.random() - 0.5) * 0.7, y: ground + 0.3 + Math.random() * 0.5, z: -y + (Math.random() - 0.5) * 0.7 }, {
      vx: -Math.cos(heading) * (0.6 + Math.random()), vy: 0.8 * Math.random(), vz: Math.sin(heading) * (0.6 + Math.random()), gravity: 2,
      radius: 0.1, grow: 0.5, opacity: 0.5, color: [0.55, 0.53, 0.48], life: 0.9,
    });
  }
}
