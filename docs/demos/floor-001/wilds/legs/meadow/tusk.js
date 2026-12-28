// 不在路上補怪的名單裡。即使只走大路，也會先後從兩面看見同一頭。
import { SUMMIT, RUSH, FALLING, FRAME, contact, silhouetteAt } from './tusk-table.js';
import { BoarBody } from '../../beasts/boar-body.js';
import { Foe } from '../../beasts/foe.js';
import { createFurMaterial } from '../../beasts/fur.js';
import { groundUnder, raiseDust, standOnGround, throwSoil } from '../../beasts/footing.js';
import { FULL_LIFE } from '../../fight/moves.js';
import { clamp, distance, wrapAngle } from '../../lib/math.js';
import { pointOnRoad } from '../../terrain/land.js';

const bearing = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const HIT = 400 * 100 / FULL_LIFE;
const REACH = contact(2.72);
const START = 14 + REACH - 2.72;
const LOOK = 32;
const WARN = 13;

export class Tusk extends Foe {
  constructor({ scene, quality, sound, puffs, hurtPlayer, canStandAt, onDistantCall, flight }) {
    super({ name: '獨牙', kind: 'tusk', life: 1150, tall: 2.65 * FRAME.growth, angryFor: 24, comesBack: 600 });
    const home = pointOnRoad(SUMMIT.along, SUMMIT.right);
    const coat = createFurMaterial();
    coat.setMud(.57);
    const body = new BoarBody({ elder: quality.name, material: coat.material, size: 2.25 * FRAME.growth, seed: .58 });
    scene.add(body.mesh);
    this.flight = flight;
    Object.assign(this, home, { home, sound, puffs, hurtPlayer, canStandAt, onDistantCall, body, reaction: 'old-boar',
      heading: Math.atan2(home.ty, home.tx) - .8, time: 0, sinceHit: Infinity, pending: 0, callsIn: 0 });
    this.calmDown();
  }

  get targets() { return this.awake && !this.isGone ? [this] : []; }
  get isComing() { return this.mood === 'threat' || this.mood === 'charge'; }
  get chargesIn() { return this.mood === 'threat' ? this.left : null; }
  get limps() { return this.life <= this.fullLife / 2; }

  start(mood, seconds = 0) {
    this.mood = mood;
    this.left = seconds;
    if (mood !== 'spent' && mood !== 'hurt') this.shut();
    this.isSteady = this.isComing || mood === 'roar' || mood === 'pivot';
    if (mood === 'threat') {
      this.pawed = false;
      this.sound.at('tusk', this, 'wind');
    }
  }

  calmDown() {
    this.protectedRuns = 0;
    this.enraged = this.again = false;
    this.start('calm');
    this.isStruck = false;
    this.impact = null;
    this.anger = 0;
  }

  flinch({ skill }) {
    // 普攻不重置準備時間。衝出去後連垂直斬也不讓牠原地停住。
    if (this.mood === 'threat') {
      if (!skill || this.protectedRuns > 0) return;
      this.protectedRuns = RUSH.protectedRuns;
      this.start('hurt', .4);
    } else if (!this.isSteady && !['spent', 'hurt'].includes(this.mood)) this.start('hurt', .4);
  }

  stopRush(hit) {
    if (this.enraged && !this.again) {
      this.again = true;
      this.start('pivot', RUSH.pivot);
    } else {
      this.again = false;
      this.start('spent', hit ? RUSH.hitRest : RUSH.rest);
      if (!hit) this.openUp(RUSH.rest); // 沒撞到人：露出破綻
    }
  }

  strike(damage, from, move) {
    const before = this.speed;
    const dead = super.strike(damage, from, move);
    if (dead) this.fall = FALLING.scatter;
    else if (this.mood === 'charge') this.speed = before;
    return dead;
  }

  update(dt, player) {
    const near = distance(this, player);
    const { body, sound } = this;
    this.time += dt;
    if (this.stayAway(dt, player)) {
      if (this.fall > 0) {
        this.fall -= dt;
        const t = FALLING.scatter - this.fall;
        body.falling = t;
        body.roll = clamp((t - FALLING.roll) / (FALLING.land - FALLING.roll), 0, 1);
        body.update(dt, 0, body.roll > 0 ? 'lie' : 'stand');
        if (t >= FALLING.land && t - dt < FALLING.land) {
          raiseDust(this.puffs, this, 14, .65);
          sound.at('tusk', this, 'fall');
        }
        if (t >= FALLING.birds && t - dt < FALLING.birds) sound.hush?.(FALLING.quiet);
        this.flight?.(dt, t - FALLING.birds, this, player);
        if (this.fall <= 0) this.scatter?.();
      }
      body.mesh.visible = this.fall > 0;
      return;
    }
    if (body.falling) {
      Object.assign(this, this.home);
      this.shown = false;
    }
    body.falling = 0;
    this.awake = near < 50;
    body.mesh.visible = near < 690;
    if (!body.mesh.visible && distance(this, this.home) < .35) return;
    this.sinceHit += dt;
    this.left -= dt;
    this.callsIn -= dt;
    if (near > LOOK && near < 620 && player.along >= 325 && player.along <= 1230 && this.callsIn <= 0) {
      this.callsIn = 32;
      sound.at('tusk', this, 'far');
      this.heard ||= this.onDistantCall?.(this);
    }
    const retreat = this.backOff(player, this.canStandAt);
    if (retreat || near > 40 || distance(this, this.home) > 36 || player.isSafe) {
      this.calmDown();
      this.life = this.fullLife;
    }
    this.speed = 0;
    if (retreat) {
      this.heading = retreat.heading;
      this.speed = retreat.speed;
      this.pose = retreat.pose ?? 'stand';
    } else this.decide(player, near, dt);
    if (this.speed) {
      const x = this.x + Math.cos(this.heading) * this.speed * dt;
      const y = this.y + Math.sin(this.heading) * this.speed * dt;
      if (this.canStandAt(x, y)) Object.assign(this, { x, y });
      else if (this.mood === 'charge') this.stopRush(false);
    }
    this.slideBack(dt);
    const gap = distance(this, player);
    const room = this.clearance(player);
    if (gap < room && gap > .001 && this.mood !== 'charge' && !retreat) {
      const push = Math.min(room - gap, dt * 7) / gap;
      const dx = (player.x - this.x) * push, dy = (player.y - this.y) * push;
      if (this.canStandAt(player.x + dx, player.y + dy)) player.nudge(dx, dy);
    }
    // 遠景骨架可降頻，比例仍跟每一格的腳步走。
    body.setSilhouette?.(silhouetteAt(near));
    this.pending += dt;
    if (near > 65 && this.pending < .16 && this.shown) return;
    this.shown = true;
    body.braces = this.protectedRuns > 0;
    standOnGround(body.mesh, this);
    body.mesh.castShadow = near < 25;
    Object.assign(body, { roar: this.mood === 'roar' ? 1 - this.left / RUSH.roar : null, limps: this.limps, winds: this.chargesIn, distant: near > 65 });
    body.update(this.pending, this.speed, this.pose, near < 30 ? groundUnder(body.mesh) : null);
    this.pending = 0;
  }

  // 吻比肩膀伸得遠，側面仍能近身。
  clearance(at) {
    return contact(1.42 + 1.31 * Math.max(0, Math.cos(bearing(this, at) - this.heading)));
  }

  decide(player, near, dt) {
    const turn = (target, rate) => {
      const diff = wrapAngle(bearing(this, target) - this.heading);
      this.heading += clamp(diff, -dt * rate, dt * rate);
      return Math.abs(diff) < .35;
    };
    const day = this.time % 49;
    this.pose = 'stand';
    if (this.mood === 'calm') {
      if (distance(this, this.home) > .35 && near > WARN) {
        if (turn(this.home, 2)) this.speed = 2;
      } else if (near < LOOK) {
        turn(player, 1.55);
        this.pose = 'look';
        if (near < WARN && !player.isSafe && !player.isAway && !player.isDown && !(player.truceFor > 0)) {
          this.start('warn', 2.6);
          this.sound.at('tusk', this, 'warn');
        }
      } else {
        this.pose = day < 19 ? 'graze' : day < 26 ? 'grind' : day < 36 ? 'sit' : 'look';
        if (this.pose === 'grind' && day - dt < 19 && near < 75) this.sound.at('tusk', this, 'grind');
      }
      return;
    }
    if (this.mood === 'warn') {
      turn(player, 2);
      this.pose = 'look';
      if (near > WARN + 3) this.calmDown();
      return;
    }
    if (this.mood === 'charge') {
      // 一衝只判一次；閃過就順著原方向多衝一段，最後半秒才煞住。
      const elapsed = this.run - this.left;
      this.pose = 'charge';
      this.speed = this.pace * clamp(elapsed / .19, 0, 1) * clamp(this.left / .55, 0, 1);
      if (!this.passed && near < REACH) {
        this.passed = true;
        if (this.hurtPlayer(HIT, this, this.name)) {
          this.speed = 0;
          this.rebound(player, REACH - near);
          this.stopRush(true);
          return;
        }
      }
      if (this.left <= 0) this.stopRush(false);
      else if (Math.random() < dt * 20) raiseDust(this.puffs, this, 2, .42);
      return;
    }
    if (this.mood === 'threat') {
      this.pose = 'threat';
      if (this.left > .25) turn(player, 4.2);
      if (this.left < .72 && !this.pawed) {
        this.pawed = true;
        throwSoil(this.puffs, { x: this.x + .8 * Math.cos(this.heading), y: this.y + .8 * Math.sin(this.heading) }, 12);
        this.sound.at('tusk', this, 'grind');
      }
      if (this.left <= 0) {
        if (this.protectedRuns > 0) this.protectedRuns--;
        this.passed = false;
        this.pace = this.limps ? 9 : 11;
        this.run = (near + 5) / this.pace + .37;
        this.start('charge', this.run);
        this.sound.at('tusk', this, 'rush');
      }
      return;
    }
    // 不吞掉已經出手的衝撞；第一次喘息時才發作。
    if (this.limps && !this.enraged) {
      this.enraged = true;
      this.start('roar', RUSH.roar);
      this.sound.at('tusk', this, 'roar');
      const dx = Math.cos(this.heading), dy = Math.sin(this.heading);
      throwSoil(this.puffs, { x: this.x + dx, y: this.y + dy }, 24, { dx, dy });
    }
    if (this.mood === 'roar') {
      this.pose = 'look';
      const ready = turn(player, 4);
      if (this.left <= 0 && ready) this.start('threat', RUSH.woundedWind);
      return;
    }
    if (this.mood === 'pivot') {
      if (turn(player, RUSH.turnRate) && this.left <= 0) this.start('threat', RUSH.secondWind);
      return;
    }
    if (this.isOpen) this.pose = 'spent';
    if (this.mood === 'spent' && this.left > 1.2) {
      if (!this.isOpen && this.limps && this.left + dt >= 1.55 && this.left < 1.55) this.sound.at('tusk', this, 'pant');
      return;
    }
    if (turn(player, 3.2) && this.left <= 0) {
      if (near > START) this.speed = this.limps ? 2.4 : 4;
      else this.start('threat', this.limps ? RUSH.woundedWind : RUSH.wind);
    }
  }
}
