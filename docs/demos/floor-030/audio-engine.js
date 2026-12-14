// Original WebAudio synth engine (no official OST / no sampled assets). [Original to this project]
export class AudioEngine {
  constructor(motif = [440]) { this.motif = motif; this.ctx = null; this.muted = false; this.ambientNodes = []; }
  ensure() {
    if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return false; } }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return true;
  }
  setMuted(m) { this.muted = m; if (m) this.stopAmbient(); }
  tone(freq, dur = 0.35, type = 'sine', gain = 0.12, when = 0) {
    if (this.muted || !this.ensure()) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + dur + 0.05);
  }
  noise(dur = 0.2, gain = 0.08, freq = 800) {
    if (this.muted || !this.ensure()) return;
    const n = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.value = gain;
    src.connect(f).connect(g).connect(this.ctx.destination); src.start();
  }
  playMotif(missingLast = false) {
    const notes = missingLast ? this.motif.slice(0, -1) : this.motif;
    notes.forEach((f, i) => this.tone(f, 0.9, 'sine', 0.1, i * 0.28));
  }
  sfx(name) {
    if (name === 'swing') this.noise(0.12, 0.06, 1800);
    else if (name === 'hit') { this.noise(0.15, 0.12, 500); this.tone(140, 0.15, 'triangle', 0.1); }
    else if (name === 'skill') { this.tone(880, 0.3, 'sawtooth', 0.05); this.tone(1320, 0.4, 'sine', 0.08, 0.08); }
    else if (name === 'bell') this.tone(this.motif[0] * 2, 1.4, 'sine', 0.12);
    else if (name === 'quest') this.playMotif(false);
    else if (name === 'shatter') { this.noise(0.6, 0.14, 2600); this.tone(1560, 0.8, 'sine', 0.07, 0.05); }
    else if (name === 'hurt') this.tone(196, 0.25, 'square', 0.06);
    else if (name === 'crystal') { this.tone(1046, 0.5, 'sine', 0.1); this.tone(1568, 0.7, 'sine', 0.09, 0.12); }
    else if (name === 'denied') this.tone(220, 0.3, 'square', 0.07);
  }
  startAmbient(kind) {
    if (this.muted || !this.ensure() || this.ambientNodes.length) return;
    const n = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = buf.getChannelData(0); let last = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = kind === 'rain' ? w * 0.25 : last * 2.2; }
    const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = kind === 'rain' ? 2400 : 500;
    const g = this.ctx.createGain(); g.gain.value = kind === 'rain' ? 0.035 : 0.05;
    src.connect(f).connect(g).connect(this.ctx.destination); src.start();
    this.ambientNodes = [src, g];
  }
  stopAmbient() { this.ambientNodes.forEach(x => { try { x.stop ? x.stop() : x.disconnect(); } catch {} }); this.ambientNodes = []; }
}
