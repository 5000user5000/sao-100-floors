/**
 * SAO 100 Floors — Floor 001 Spatial Web Audio Engine (Town of Beginnings & Emerald Plains)
 * Zero-dependency procedural soundscape:
 * - LINK START hyper-tunnel sweep + Teleport Gate arrival chime
 * - Safe-Area sunlit D-major harp arpeggios & distant bell resonance
 * - Dynamic crossfade into Emerald Plains wind rush & open pastoral chords
 * - Proximity-based Plaza Fountain water trickle + subtle UI/NPC chimes
 */

export class TownAudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.running = false;
    this.zone = 'town'; // 'town' | 'plains'
    this.fountainProx = 0.3;
    this.bgmTimer = null;
    this.step = 0;
    this.windGain = null;
    this.waterGain = null;
  }

  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.effects = this.ctx.createGain();
      this.ambient = this.ctx.createGain();
      this.effects.connect(this.ctx.destination);
      this.ambient.connect(this.ctx.destination);
      this.setLevels();
      this._setupAmbientLoops();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  setLevels(effects = this.effectLevel ?? 0.7, ambient = this.ambientLevel ?? 0.8) {
    this.effectLevel = effects;
    this.ambientLevel = ambient;
    if (!this.ctx) return;
    this.effects.gain.setTargetAtTime(this.muted ? 0 : effects, this.ctx.currentTime, 0.025);
    this.ambient.gain.setTargetAtTime(this.muted ? 0 : ambient, this.ctx.currentTime, 0.025);
  }

  setMuted(flag) {
    this.muted = !!flag;
    this.setLevels();
    if (this.windGain && this.ctx) {
      this.windGain.gain.setTargetAtTime(this.muted ? 0 : (this.zone === 'plains' ? 0.095 : 0.025), this.ctx.currentTime, 0.25);
    }
    if (this.waterGain && this.ctx) {
      this.waterGain.gain.setTargetAtTime(this.muted ? 0 : this.fountainProx * 0.065, this.ctx.currentTime, 0.2);
    }
  }

  setZone(zone) {
    if (this.zone === zone) return;
    this.zone = zone;
    if (this.windGain && this.ctx && !this.muted) {
      this.windGain.gain.setTargetAtTime(zone === 'plains' ? 0.095 : 0.025, this.ctx.currentTime, 0.6);
    }
  }

  setFountainProximity(p) {
    this.fountainProx = Math.max(0, Math.min(1, p));
    if (this.waterGain && this.ctx && !this.muted) {
      this.waterGain.gain.setTargetAtTime(this.fountainProx * 0.065, this.ctx.currentTime, 0.25);
    }
  }

  _setupAmbientLoops() {
    // 2-second seamless noise buffer for wind & fountain water
    const sr = this.ctx.sampleRate;
    const len = sr * 2;
    const buf = this.ctx.createBuffer(1, len, sr);
    const ch = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.03 * white) / 1.03;
      ch[i] = last * 3.2;
    }

    // Wind Loop (low-mid sweeping pastoral breeze)
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = buf;
    windSrc.loop = true;
    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 340;
    windFilter.Q.value = 1.6;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.001;
    windSrc.connect(windFilter).connect(this.windGain).connect(this.ambient);
    windSrc.start();

    // Fountain Water Trickle (high sparkly bandpass)
    const waterSrc = this.ctx.createBufferSource();
    waterSrc.buffer = buf;
    waterSrc.loop = true;
    const waterFilter = this.ctx.createBiquadFilter();
    waterFilter.type = 'bandpass';
    waterFilter.frequency.value = 1850;
    waterFilter.Q.value = 2.4;
    this.waterGain = this.ctx.createGain();
    this.waterGain.gain.value = 0.001;
    waterSrc.connect(waterFilter).connect(this.waterGain).connect(this.ambient);
    waterSrc.start();
  }

  playLinkStart() {
    this.init();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    // Crystalline NerveGear ascending neural chime + harmonic rush
    const notes = [587.33, 739.99, 880.0, 1174.66, 1479.98, 1760.0];
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      const st = t + idx * 0.085;
      osc.frequency.setValueAtTime(freq, st);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0008, st);
      g.gain.linearRampToValueAtTime(0.11 / (1 + idx * 0.14), st + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0005, st + 0.85);

      osc.connect(g).connect(this.effects);
      osc.start(st);
      osc.stop(st + 0.9);
    });
  }

  playTeleportArrive() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const chord = [293.66, 440.0, 587.33, 739.99, 1174.66]; // Luminous D Major 9
    chord.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.065 / (1 + i * 0.18), t + 0.12);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 2.4);
      osc.connect(g).connect(this.effects);
      osc.start(t);
      osc.stop(t + 2.45);
    });
  }

  playNpcPing() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    [880, 1318.5].forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      const st = t + idx * 0.06;
      osc.frequency.setValueAtTime(f, st);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.075, st);
      g.gain.exponentialRampToValueAtTime(0.0006, st + 0.24);
      osc.connect(g).connect(this.effects);
      osc.start(st);
      osc.stop(st + 0.26);
    });
  }

  /**
   * Canon Episode 1 Town of Beginnings Cathedral Bell synthesis (inharmonic bronze partials!)
   * omen = false -> sunlit distant chime on arrival; omen = true -> deep Episode 1 Kayaba toll!
   */
  playCathedralBell(omen = false) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const base = omen ? 98.0 : 293.66; // Deep G2 omen toll vs sunlit D4 town bell
    const partials = [
      { mult: 1.0,  amp: omen ? 0.14 : 0.075, dur: omen ? 4.8 : 3.2 },
      { mult: 2.0,  amp: omen ? 0.09 : 0.050, dur: omen ? 3.8 : 2.6 },
      { mult: 2.4,  amp: omen ? 0.065 : 0.032, dur: omen ? 3.1 : 2.0 },
      { mult: 3.0,  amp: omen ? 0.045 : 0.022, dur: omen ? 2.4 : 1.5 },
      { mult: 4.18, amp: omen ? 0.030 : 0.015, dur: omen ? 1.8 : 1.1 }
    ];
    partials.forEach(p => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * p.mult, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0008, t);
      g.gain.linearRampToValueAtTime(p.amp, t + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0004, t + p.dur);
      osc.connect(g).connect(this.effects);
      osc.start(t);
      osc.stop(t + p.dur + 0.05);
    });
  }

  startAmbience() {
    this.init();
    if (this.running || !this.ctx) return;
    this.running = true;

    if (!this.muted) {
      this.windGain.gain.setTargetAtTime(0.028, this.ctx.currentTime, 0.4);
      this.waterGain.gain.setTargetAtTime(this.fountainProx * 0.065, this.ctx.currentTime, 0.4);
    }

    // Gentle SAO Aincrad Pastoral Harp & String Motifs (D Major / B Minor)
    const townHarp = [293.66, 369.99, 440.0, 587.33, 659.25, 587.33, 440.0, 369.99,
                      246.94, 369.99, 440.0, 493.88, 587.33, 493.88, 440.0, 369.99];
    const plainsLead = [587.33, 659.25, 739.99, 880.0, 739.99, 659.25, 587.33, 440.0];

    this.bgmTimer = setInterval(() => {
      if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
      const t = this.ctx.currentTime;
      const note = townHarp[this.step % townHarp.length];

      // Plucked Harp Voice
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note, t);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2200, t);
      lp.frequency.exponentialRampToValueAtTime(520, t + 0.85);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(this.zone === 'town' ? 0.048 : 0.026, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0006, t + 0.92);
      osc.connect(lp).connect(g).connect(this.ambient);
      osc.start(t);
      osc.stop(t + 0.95);

      // Sweeping Pastoral Pad on every 4th beat (stronger in Emerald Plains)
      if (this.step % 4 === 0) {
        const padFreq = this.zone === 'plains'
          ? plainsLead[(this.step / 4) % plainsLead.length] * 0.5
          : (this.step % 16 < 8 ? 146.83 : 123.47);
        const pad = this.ctx.createOscillator();
        pad.type = 'sine';
        pad.frequency.setValueAtTime(padFreq, t);
        const pg = this.ctx.createGain();
        pg.gain.setValueAtTime(0.001, t);
        pg.gain.linearRampToValueAtTime(this.zone === 'plains' ? 0.055 : 0.032, t + 0.45);
        pg.gain.exponentialRampToValueAtTime(0.0008, t + 2.3);
        pad.connect(pg).connect(this.ambient);
        pad.start(t);
        pad.stop(t + 2.35);
      }

      this.step++;
    }, 520);
  }
}
