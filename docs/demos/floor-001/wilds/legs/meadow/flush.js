// 不是每隔一段就飛：要先跑過一段沒事的路，前面又真的長草。
// 課後留白、停點左右的安靜區跟著 Roam，靜草坡則用風景那個較大的圈。
import { MAP } from '../current.js';
import { distance } from '../../lib/math.js';
import { SURFACE, distanceToRoad, distanceToStream, groundHeight, isInLake, surfaceAt, woodAt } from '../../terrain/land.js';
import { LONG_RUN_SPEED } from '../../play/player.js';
import { LESSON, LESSONS } from './loop-table.js';

const AFTER_CLASS = Math.max(...LESSONS.flatMap(one => one.boars.map(boar => boar.along))) + LESSON.leaves;
const LEAPS = LONG_RUN_SPEED * 1.25; // 每秒比這快就不是跑的，是被搬過去的
const AHEAD = 12;
const RUN = 55;
const PAUSE = 90;
const AGAIN = 240;
const SIDE = 3.6; // 從路肩起飛，直拿也在視野裡
const surfaces = Object.keys(SURFACE);

function inGrass(x, y) {
  return distanceToRoad(x, y) >= 3 && distanceToStream(x, y) > 6 && woodAt(x, y) < .38 &&
    !isInLake(x, y) && surfaces.every(kind => surfaceAt(x, y, kind) < .25);
}

export class Flush {
  constructor({ quietSlope, roam }) {
    this.slope = quietSlope;
    this.quiet = roam.quiet;
    this.clock = this.ran = 0;
    this.recent = [];
    this.next = 0;
    this.side = 1;
  }

  // 量腳下實際跑過的路，滑步、坐車和跳轉位置都不算。
  step(dt, player, runs, interrupted, foes) {
    this.clock += dt;
    const { x, y, along, heading } = player;
    const step = Math.hypot(x - this.x, y - this.y);
    this.x = x;
    this.y = y;
    if (!runs || interrupted || player.inTown || player.seat || player.isDown || !(step > 0 && step <= dt * LEAPS) ||
        along <= AFTER_CLASS || this.quiet.some(([a, b]) => along >= a && along <= b) ||
        distance(this.slope, player) < MAP.quiet.radius ||
        foes.some(foe => !foe.isGone && distance(foe, player) < (foe.comes || foe.isComing || foe.isAngry ? 40 : 25))) {
      this.ran = 0;
      return null;
    }
    this.ran += step;
    if (this.ran < RUN || this.clock < this.next) return null;
    this.ran = 0;
    this.recent = this.recent.filter(at => this.clock - at.time < AGAIN);
    const dx = Math.cos(heading), dy = Math.sin(heading);
    for (const side of [this.side, -this.side, 0]) {
      const at = { x: x + AHEAD * dx - side * SIDE * dy, y: y + AHEAD * dy + side * SIDE * dx };
      if (distance(this.slope, at) < MAP.quiet.radius || along < AFTER_CLASS + AHEAD ||
          this.quiet.some(([a, b]) => along >= a - AHEAD && along <= b + AHEAD) ||
          this.recent.some(last => distance(at, last) < 12) || !inGrass(at.x, at.y)) continue;
      this.side = -this.side;
      this.next = this.clock + PAUSE;
      this.recent.push({ ...at, time: this.clock });
      return { ...at, height: groundHeight(at.x, at.y), dx, dy, side: side || this.side };
    }
    return null;
  }
}
