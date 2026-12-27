import { playClip } from './foley.js';

// 每格間隔 40 毫秒，前五格野豬、後五格狼。各格的有效長度不同，避免排隊播放靜音。
const lengths = [.68, .39, .79, .36, 1.14, .56, .69, .51, .37, 1.18];
const offsets = lengths.map((_, i) => lengths.slice(0, i).reduce((n, d) => n + d + .04, 0));
const moods = ['idle', 'notice', 'warn', 'pain', 'fall'];
const force = [.25, .43, .68, .44, .59];

export class Calls {
  watches = new WeakSet();
  bites = new WeakSet();
  idleAfter = 8;
  quietUntil = 0;
  softerUntil = 0;

  track(foes, ear, now, emit) {
    for (const foe of foes ?? []) {
      if (foe.isGone || foe.awake === false) continue;
      if (foe.kind === 'boar') {
        if (foe.mood !== 'watch') this.watches.delete(foe);
        else if (!this.watches.has(foe)) {
          this.watches.add(foe);
          emit(foe, 'notice');
        }
      } else if (foe.kind === 'wolf') {
        if (foe.bite && foe.chargesIn > 0 && !this.bites.has(foe.bite)) {
          this.bites.add(foe.bite);
          // 撐住自有預告；北狼撐住時只踩草。
          if (!foe.isSteady) emit(foe, 'warn');
        } else if (now > this.idleAfter && !foe.isComing && !foe.isAngry && !foe.isOpen &&
            Math.abs(foe.speed) > .5 && Math.hypot(ear.x - foe.x, ear.y - foe.y) < 18) {
          this.idleAfter = now + 10 + Math.random() * 9;
          emit(foe, 'idle');
        }
      }
    }
  }

  play(audio, input, bank, start, foe, mood) {
    const index = moods.indexOf(mood);
    if (index < 0 || !bank || (foe.kind !== 'boar' && foe.kind !== 'wolf')) return false;
    const row = index + (foe.kind === 'wolf' ? 5 : 0);
    // 危險訊號留前景；一刀掃到三隻只突出第一聲。
    if (index < 2 && start < this.quietUntil) return true;
    if (index === 2) this.quietUntil = start + .82;
    const soft = index !== 2 && (start < this.softerUntil || start < this.quietUntil);
    this.softerUntil = start + .23;
    playClip(audio, input, bank, start, offsets[row], lengths[row],
      .945 + Math.random() * .11, force[index] * (soft ? .32 : 1));
    return true;
  }
}
