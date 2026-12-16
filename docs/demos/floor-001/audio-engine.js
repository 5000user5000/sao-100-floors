/**
 * Web Audio API Procedural Combat SFX & Adaptive Streaming Boss BGM
 * Authentic SAO acoustic palette: metallic parry clangs, luminous sword-skill charge,
 * crystal shatter heals, boss footsteps, Phase 2 nodachi unsheathing, and polygon shatter.
 * Streams compressed `floor-001-boss-illfang.ogg` / `floor-001-field-combat.ogg` with
 * smooth fade-in, Phase 2 dynamic intensity swell, and victory/defeat fade-out.
 */

import { BgmCrossfader } from '../../shared/audio/bgm-player.js?v=2';
import { Floor001SfxBank } from './sfx-bank.js?v=1';

export class SaoAudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambientLevel = 0.8;
    this.bgmTimer = null;
    this.phase = 1;
    this.track = 'boss'; // 'boss' | 'combat'
    this.step = 0;
    this.running = false;
    this.sfx = new Floor001SfxBank();
    this.bgm = new BgmCrossfader({
      tracks: {
        boss: './audio/floor-001-boss-illfang.ogg',
        combat: './audio/floor-001-field-combat.ogg',
      },
      baseVolumes: {
        boss: 0.56,
        combat: 0.50,
      },
      fadeInMs: 1200,
      fadeOutMs: 1200,
      onFallback: () => this._startProceduralFallback(),
    });
  }

  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
        this.effects = this.ctx.createGain();
        this.effects.gain.value = this.muted ? 0 : this.level ?? 0.7;
        this.effects.connect(this.ctx.destination);
      }
    }
    if (this.ctx) {
      this.sfx.attach(this.ctx, this.effects);
      this.sfx.preloadGroup('boss');
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    }
    this.bgm.unlock();
  }

  setAmbientLevel(ambient = 0.8) {
    this.ambientLevel = ambient;
    this.bgm.setMasterVolume(ambient);
  }

  setMuted(m) {
    this.muted = !!m;
    this.bgm.setMuted(this.muted, 240);
    if (this.ctx) this.effects.gain.setTargetAtTime(this.muted ? 0 : this.level ?? 0.7, this.ctx.currentTime, 0.02);
  }

  _now() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  playSlash(heavy = false, variant = 0) {
    if (!this.ctx || this.muted) return;
    const key = `skill_slash_${(Math.abs(variant | 0) % 3) + 1}`;
    this.sfx.play(key, {
      gain: heavy ? 0.62 : 0.42,
      rate: heavy ? 0.96 : 1.08,
      rateJitter: 0.04,
    });
    const t = this._now();
    // Filtered noise burst for blade air whoosh
    const dur = heavy ? 0.24 : 0.14;
    const bufferSize = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.4));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(heavy ? 1400 : 2100, t);
    filter.frequency.exponentialRampToValueAtTime(heavy ? 380 : 620, t + dur);
    filter.Q.value = 1.8;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(heavy ? 0.28 : 0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    src.connect(filter).connect(gain).connect(this.effects);
    src.start(t);
  }

  playFootstep(pan = 0) {
    if (!this.ctx || this.muted) return;
    this.sfx.play(['step_marble_01', 'step_marble_02', 'step_marble_03'], {
      gain: 0.34,
      rate: 1.04,
      rateJitter: 0.05,
      pan,
      minIntervalMs: 170,
      groupTag: 'boss_arena_step',
    });
  }

  playDodge() {
    if (!this.ctx || this.muted) return;
    this.sfx.play('dodge_dash', { gain: 0.56, rateJitter: 0.04, minIntervalMs: 180 });
  }

  playParryRaise() {
    if (!this.ctx || this.muted) return;
    this.sfx.play('parry_guard', { gain: 0.46, rateJitter: 0.03, minIntervalMs: 180 });
  }

  playBossStep(relX = 0) {
    if (!this.ctx || this.muted) return;
    const pan = Math.max(-0.7, Math.min(0.7, relX / 14));
    this.sfx.play('boss_step', { gain: 0.58, rateJitter: 0.04, pan, minIntervalMs: 320 });
  }

  playBossSlam(relX = 0) {
    if (!this.ctx || this.muted) return;
    const pan = Math.max(-0.7, Math.min(0.7, relX / 14));
    this.sfx.play('boss_slam', { gain: 0.84, rateJitter: 0.03, pan, minIntervalMs: 250 });
  }

  playSkillCharge() {
    if (!this.ctx || this.muted) return;
    const t = this._now();
    const freqs = [587.33, 880, 1174.66];
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f * 0.85, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.15, t + 0.22);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.09 / (idx + 1), t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);

      osc.connect(g).connect(this.effects);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  playHit(critical = false) {
    if (!this.ctx || this.muted) return;
    const t = this._now();
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(critical ? 190 : 140, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(critical ? 0.32 : 0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = critical ? 900 : 520;

    osc.connect(lp).connect(g).connect(this.effects);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  playParryClang() {
    if (!this.ctx || this.muted) return;
    const t = this._now();
    // Inharmonic metallic ringing overtones
    const partials = [1180, 1790, 2640, 3920];
    partials.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.96, t + 0.48);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.18 / (i + 1), t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.48);

      osc.connect(g).connect(this.effects);
      osc.start(t);
      osc.stop(t + 0.5);
    });
  }

  playCrystalHeal() {
    if (!this.ctx || this.muted) return;
    const t = this._now();
    const notes = [880, 1108.73, 1318.51, 1760];
    notes.forEach((n, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n, t + i * 0.055);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.13, t + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.055 + 0.45);
      osc.connect(g).connect(this.effects);
      osc.start(t + i * 0.055);
      osc.stop(t + i * 0.055 + 0.46);
    });
  }

  playSwitchCue() {
    if (!this.ctx || this.muted) return;
    const t = this._now();
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(1040, t + 0.16);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(g).connect(this.effects);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  playPhase2Unsheathe() {
    if (!this.ctx || this.muted) return;
    const t = this._now();
    // Deep boss roar boom + sharp metallic nodachi draw ring
    const boom = this.ctx.createOscillator();
    boom.type = 'sawtooth';
    boom.frequency.setValueAtTime(110, t);
    boom.frequency.exponentialRampToValueAtTime(36, t + 0.75);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 260;
    const bg = this.ctx.createGain();
    bg.gain.setValueAtTime(0.35, t);
    bg.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
    boom.connect(lp).connect(bg).connect(this.effects);
    boom.start(t);
    boom.stop(t + 0.82);

    // Steel unsheathe shimmer
    const ring = this.ctx.createOscillator();
    ring.type = 'sine';
    ring.frequency.setValueAtTime(2200, t + 0.25);
    ring.frequency.exponentialRampToValueAtTime(3400, t + 0.65);
    const rg = this.ctx.createGain();
    rg.gain.setValueAtTime(0.001, t + 0.25);
    rg.gain.linearRampToValueAtTime(0.14, t + 0.35);
    rg.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
    ring.connect(rg).connect(this.effects);
    ring.start(t + 0.25);
    ring.stop(t + 1.0);
  }

  playPolygonShatter() {
    if (!this.ctx || this.muted) return;
    const t = this._now();
    for (let i = 0; i < 14; i++) {
      const delay = i * 0.038 + Math.random() * 0.02;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      const freq = 950 + Math.random() * 2400;
      osc.frequency.setValueAtTime(freq, t + delay);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, t + delay + 0.32);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.08, t + delay);
      g.gain.exponentialRampToValueAtTime(0.0008, t + delay + 0.34);
      osc.connect(g).connect(this.effects);
      osc.start(t + delay);
      osc.stop(t + delay + 0.36);
    }
  }

  playVictoryChord() {
    if (!this.ctx || this.muted) return;
    const t = this._now();
    const chord = [293.66, 369.99, 440.0, 587.33, 739.99]; // Radiant D Major
    chord.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.075 / (1 + idx * 0.15), t + 0.45);
      g.gain.exponentialRampToValueAtTime(0.001, t + 3.2);
      osc.connect(g).connect(this.effects);
      osc.start(t);
      osc.stop(t + 3.3);
    });
  }

  setPhase(p) {
    this.phase = p;
    this.bgm.setIntensity(p === 2 ? 1.08 : 0.86, 1200);
  }

  setTrack(track = 'boss', { fadeInMs = 1000, fadeOutMs = 1000 } = {}) {
    if (!['boss', 'combat'].includes(track)) return;
    this.track = track;
    if (this.bgm.activeId || this.running) {
      this.bgm.play(track, { fadeInMs, fadeOutMs });
    }
  }

  startBgm({ track = this.track || 'boss', fadeInMs = 1200, restart = true } = {}) {
    this.init();
    this.track = track;
    this._stopProceduralFallback();
    this.bgm.setMasterVolume(this.ambientLevel ?? 0.8);
    this.bgm.setIntensity(this.phase === 2 ? 1.08 : 0.86, 300);
    if (!this.bgm.play(track, { fadeInMs, restart })) {
      this._startProceduralFallback();
    }
  }

  _startProceduralFallback() {
    if (!this.ctx || this.running) return;
    this.running = true;
    this.step = 0;
    const bassP1 = [73.42, 73.42, 87.31, 82.41, 73.42, 73.42, 98.0, 82.41]; // D minor tension
    const bassP2 = [82.41, 82.41, 98.0, 110.0, 82.41, 98.0, 123.47, 110.0]; // E minor intensity

    const tick = () => {
      if (!this.running) return;
      if (this.ctx && !this.muted) {
        const t = this._now();
        const seq = this.phase === 2 ? bassP2 : bassP1;
        const freq = seq[this.step % seq.length];

        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t);
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(this.phase === 2 ? 420 : 280, t);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.09, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(lp).connect(g).connect(this.effects);
        osc.start(t);
        osc.stop(t + 0.25);

        if (this.phase === 2 && this.step % 4 === 0) {
          const lead = this.ctx.createOscillator();
          lead.type = 'triangle';
          lead.frequency.setValueAtTime(freq * 4, t);
          const lg = this.ctx.createGain();
          lg.gain.setValueAtTime(0.045, t);
          lg.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
          lead.connect(lg).connect(this.effects);
          lead.start(t);
          lead.stop(t + 0.34);
        }
      }
      this.step++;
      const interval = this.phase === 2 ? 205 : 245;
      this.bgmTimer = setTimeout(tick, interval);
    };
    tick();
  }

  _stopProceduralFallback() {
    this.running = false;
    if (this.bgmTimer) {
      clearTimeout(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  stopBgm({ fadeMs = 1200 } = {}) {
    this._stopProceduralFallback();
    this.bgm.stop({ fadeMs });
  }
}
