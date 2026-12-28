// ai_assisted: true · human_reviewed: false
// Keep the score in the same Web Audio graph as the warning and HP filters.
// No second media clock or HTMLAudio element is left running behind the game.
export const SCORE = {
  town: ['harbor', 3.2, 1.08], field_low: ['march', .67, 1.15],
  field_surge: ['duel', .84, .91], labyrinth: ['vault', 2, 1.15],
  phase1: ['leviathan', .83, .9], phase2: ['breach', 1.2, .94],
  phase3: ['last', .47, 1], victory: ['dawn', 0, .91],
  coast: ['coast', 2.5, 1], cavern: ['cavern', 2, 1]
};

export function sceneFor({ zone, safe, waterY, fighting, previous }) {
  if (!safe && fighting) return 'field_surge';
  if (zone === 'labyrinth' || zone === 'disc_cave' || zone === 'quench_vault') return 'labyrinth';
  if (safe) return 'town';
  if (zone?.startsWith('disc_') || ['crustflat','rivet_hollow','fen','cliffline'].includes(zone)) {
    return waterY > (previous === 'field_surge' ? 2.05 : 2.35) ? 'field_surge' : 'field_low';
  }
  return 'town';
}

// Fold the tail onto the head in decoded PCM. Starting at the end of the
// overlap on subsequent laps avoids a second attack or MP3 padding at wrap.
export function seam(buffer, seconds) {
  const n = Math.min(Math.round(seconds * buffer.sampleRate), Math.floor(buffer.length / 3));
  if (!n) return 0;
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const x = buffer.getChannelData(c);
    for (let i = 0; i < n; i++) {
      const a = (i + 1) / n * Math.PI / 2, j = x.length - n + i;
      x[j] = Math.cos(a) * x[j] + Math.sin(a) * x[i];
    }
  }
  return n / buffer.sampleRate;
}

export async function decode(ctx, name, signal) {
  const url = new URL('./audio/floor-015-' + name + '.mp3', import.meta.url);
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error('Unavailable audio ' + name);
  const raw = await r.arrayBuffer();
  signal.throwIfAborted?.();
  return ctx.decodeAudioData(raw);
}

function ramp(param, now, value, duration) {
  // Linear ramps also allow switching a second time during a crossfade.
  const current = param.value;
  param.cancelScheduledValues(now);
  param.setValueAtTime(current, now);
  param.linearRampToValueAtTime(value, now + duration);
}

export class Channel {
  constructor(ctx, output, read = decode) {
    this.ctx = ctx;
    this.output = output;
    this.read = read;
    this.active = null;
    this.request = null;
    this.disposed = false;
    this.level = 1;
  }

  async play(id, fade = 1) {
    if (this.disposed || this.request?.id === id) return;
    this.request?.cancel.abort();
    this.request = null;
    if (this.active?.id === id) return true;
    const job = this.request = { id, cancel: new AbortController() };
    const [file, overlap, gain] = SCORE[id];
    let buffer;
    try {
      buffer = await this.read(this.ctx, file, job.cancel.signal);
    } catch {
      if (job !== this.request) return;
      this.request = null;
      this.fadeOut(.4);
      return false;
    }
    if (job !== this.request) return;
    this.request = null;
    const ctx = this.ctx, source = ctx.createBufferSource(), trim = ctx.createGain();
    source.buffer = buffer;
    source.loop = !!overlap;
    if (overlap) source.loopStart = seam(buffer, overlap);
    source.connect(trim);
    trim.connect(this.output);
    trim.gain.value = 0;
    const now = ctx.currentTime;
    this.fadeOut(fade);
    this.active = { id, source, trim, gain };
    source.onended = () => {
      source.disconnect();
      trim.disconnect();
      if (this.active?.source === source) this.active = null;
    };
    ramp(trim.gain, now, gain * this.level, fade);
    source.start(now);
    return true;
  }

  fadeOut(sec) {
    const old = this.active;
    if (!old) return;
    this.active = null;
    ramp(old.trim.gain, this.ctx.currentTime, 0, sec);
    old.source.stop(this.ctx.currentTime + sec + .01);
  }

  stop(sec = .36) {
    this.request?.cancel.abort();
    this.request = null;
    this.fadeOut(sec);
  }

  dispose() {
    this.disposed = true;
    this.stop(.02);
  }
}
