// Floor soundscape wrapper around the original synth engine. Motif/ambient per audio.md [Original].
import { AudioEngine } from './audio-engine.js';
export class WorldAudio {
  constructor(data) { this.data = data; this.engine = new AudioEngine(data.motif); this.muted = false; }
  ensure() { const ok = this.engine.ensure(); if (ok && !this.muted) this.engine.startAmbient(this.data.weather); return ok; }
  setMuted(m) { this.muted = m; this.engine.setMuted(m); if (!m) this.ensure(); }
  sfx(n) { this.engine.sfx(n); }
  motif(missingLast = false) { this.engine.playMotif(missingLast); }
}
