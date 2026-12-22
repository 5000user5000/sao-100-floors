// 原創合成聲景：風、撥弦（Karplus–Strong）、沉鐘與 Boss 鼓點。全部即時產生，沒有外部音檔。
export function createSound() {
  let ctx, out, wind, windF, volume = .6, mood = 'town', next = 0, step = 0, seed = 7;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, cache = new Map();
  const noise = sec => { const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
  function pluck(midi, when, gain = .3) {
    if (!cache.has(midi)) { const f = 440 * 2 ** ((midi - 69) / 12), n = Math.round(ctx.sampleRate / f), b = ctx.createBuffer(1, ctx.sampleRate * 2.4, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; for (let i = n + 1; i < d.length; i++) d[i] = (d[i - n] + d[i - n - 1]) * .4982; cache.set(midi, b); }
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = cache.get(midi); g.gain.value = gain; s.connect(g).connect(out); s.start(when);
  }
  function tone(f, when, dur, gain, type = 'sine', to = f) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, when); o.frequency.exponentialRampToValueAtTime(Math.max(1, to), when + dur); g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(gain, when + .008); g.gain.exponentialRampToValueAtTime(.0001, when + dur); o.connect(g).connect(out); o.start(when); o.stop(when + dur + .05); }
  function hiss(when, dur, gain, freq, q = 1) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise(dur + .05); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(gain, when); g.gain.exponentialRampToValueAtTime(.0001, when + dur); s.connect(f).connect(g).connect(out); s.start(when); }
  // E 小調五聲的八小節動機；0 是休止。原創旋律。
  const TOWN = [52, 0, 59, 64, 0, 62, 59, 0, 55, 0, 62, 67, 0, 64, 62, 59, 50, 0, 57, 62, 0, 64, 66, 0, 52, 0, 59, 64, 67, 0, 71, 0];
  function schedule() {
    if (!ctx || ctx.state !== 'running') return;
    while (next < ctx.currentTime + .25) {
      const spb = mood === 'boss' ? .2 : mood === 'town' ? .31 : .62, i = step % 32;
      if (mood === 'town') { const n = TOWN[i]; if (n) pluck(n, next, i % 8 ? .17 : .26); }
      else if (mood === 'waste') { if (i % 8 === 0 || rnd() < .13) pluck([40, 47, 52, 55, 59][Math.floor(rnd() * 5)], next, .15); }
      else if (mood === 'ruins') { if (i % 12 === 0) tone(55, next, 4, .09, 'triangle', 52); if (rnd() < .07) pluck(76 + Math.floor(rnd() * 4), next, .05); }
      else { if (i % 4 === 0) tone(82, next, .28, .5, 'sine', 38); if (i % 8 === 6) tone(70, next, .2, .32, 'sine', 40); if (i % 2) hiss(next, .06, .1, 5200, 2); const n = [40, 0, 40, 43, 0, 40, 46, 45][i % 8]; if (n) pluck(n + (i >= 16 ? 1 : 0), next, .24); }
      next += spb; step++;
    }
  }
  return {
    start() { if (ctx) { ctx.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A(); out = ctx.createGain(); out.gain.value = volume; const comp = ctx.createDynamicsCompressor(); out.connect(comp).connect(ctx.destination); const s = ctx.createBufferSource(); s.buffer = noise(5); s.loop = true; windF = ctx.createBiquadFilter(); windF.type = 'bandpass'; windF.frequency.value = 420; windF.Q.value = .8; wind = ctx.createGain(); wind.gain.value = .1; s.connect(windF).connect(wind).connect(out); s.start(); next = ctx.currentTime + .2; setInterval(schedule, 90); document.addEventListener('visibilitychange', () => (document.hidden ? ctx.suspend() : ctx.resume())); },
    setVolume(v) { volume = v; if (out) out.gain.value = v; },
    setMood(m) { if (m !== mood) { mood = m; step = 0; if (ctx) next = Math.max(next, ctx.currentTime + .4); } },
    update(t, storm) { if (!wind) return; wind.gain.value = .075 + Math.sin(t * .37) * .025 + Math.sin(t * .13) * .02 + storm * .22; windF.frequency.value = 400 + Math.sin(t * .29) * 150 + storm * 380; },
    play(k) { if (!ctx) return; const n = ctx.currentTime; if (k === 'swing') hiss(n, .16, .3, 1900, .9); if (k === 'hit') { hiss(n, .11, .55, 900, .7); tone(190, n, .12, .3, 'triangle', 80); } if (k === 'heavy') { hiss(n, .3, .7, 600, .6); tone(120, n, .3, .5, 'sine', 40); } if (k === 'parry') for (const f of [1870, 2790, 4130]) tone(f, n, .5, .13); if (k === 'hurt') tone(150, n, .24, .4, 'sawtooth', 60); if (k === 'bell') for (const [f, a] of [[98, .4], [197, .3], [236, .2], [394, .12], [588, .06]]) tone(f, n, 5.5, a); if (k === 'ui') tone(1180, n, .12, .1); if (k === 'heal') [660, 880, 1320].forEach((f, i) => tone(f, n + i * .08, .4, .1)); if (k === 'win') [52, 59, 64, 67, 71, 76].forEach((m, i) => pluck(m, n + i * .16, .35)); if (k === 'rumble') { hiss(n, 1, .6, 130, .5); tone(46, n, 1, .4, 'sine', 34); } },
  };
}
