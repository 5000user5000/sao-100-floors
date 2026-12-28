// 風聲（即時合成，依 environment.yaml 的 4–9 m/s）、腳步、起跳落地與背景音樂。
// MIT. ai_assisted: true, human_reviewed: false
import { BgmCrossfader } from '../../../shared/audio/bgm-player.js';
const F1 = '../floor-001/audio/';
const FILES = {
  metal: [1, 2, 3].map((i) => `${F1}sfx/global/footstep-metal-0${i}.ogg`),
  stone: [1, 2, 3].map((i) => `${F1}sfx/global/footstep-stone-0${i}.ogg`)
};
// 迷宮的機關、戰鬥與寶物：進聖殿時才下載。守層者的聲音在走近無垢之庭時下載
const G1 = `${F1}sfx/global/`, C24 = '../floor-024/sfx/combat/', n24 = (id, n) => Array.from({ length: n }, (_, i) => `${C24}${id}-${i + 1}.mp3`);
const MAZE = {
  lever: [`${G1}world-door-open.ogg`], turn: [`${F1}sfx/boss_gate_open.ogg`], door: [`${G1}world-door-open.ogg`], plate: [`${F1}sfx/boss_step.ogg`], done: [`${G1}quest-update.ogg`],
  chest: [`${G1}world-chest-open.ogg`], pickup: [`${G1}item-pickup.ogg`], crystal: [`${G1}item-crystal-shatter.ogg`], dodge: [`${G1}combat-dodge.ogg`], foeKill: [`${G1}sys-polygon-shatter.ogg`],
  swing: n24('swing-kirito', 3), swingHeavy: n24('swing-kirito-heavy', 2), whiff: n24('whiff', 3), hit: n24('hit-armor', 3), hitHeavy: n24('hit-armor-heavy', 2), clang: n24('block', 3), block: n24('block', 3), parry: n24('parry', 3), hurt: n24('hurt', 3), charge: n24('skill-charge', 2),
  foeTell: n24('boss-glint', 1), foeSwing: n24('boss-swing', 2), foeSlam: n24('boss-slam', 2), foeStep: n24('boss-stamp', 2), foeGroan: n24('boss-groan', 1)
};
const BOSS = { bossSwing: n24('boss-sweep', 2), bossSlam: n24('boss-slam', 2), bossTell: n24('boss-glint', 1) };

export function createAudio() {
  let ac = null, master, wind, windF, edge, rumble, tone, humG = null, ready = false, n = 0, vol = { sfx: .8, music: .5 }, muted = false, track = null;
  const buf = {};
  let music = null, hiss = null, busy = 0;
  async function start() {
    if (ac) { ac.resume?.(); return; }
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain();
    master.connect(ac.destination);
    const noise = (pink) => {
      const b = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate), d = b.getChannelData(0);
      let l = 0;
      for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; l = pink ? l * .97 + w * .16 : w; d[i] = pink ? l : w * .6; }
      const s = ac.createBufferSource();
      s.buffer = b; s.loop = true; s.start();
      return s;
    };
    const bq = (type, f, q = 1) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
    const amp = () => { const g = ac.createGain(); g.gain.value = 0; return g; };
    const white = noise(false), pink = noise(true);
    hiss = white.buffer;
    tone = bq('lowpass', 16000);
    tone.connect(master);
    rumble = amp(); wind = amp(); edge = amp();
    windF = bq('bandpass', 420, 2.2);
    pink.connect(bq('lowpass', 170)).connect(rumble).connect(tone);
    white.connect(windF).connect(wind).connect(tone);
    [262, 392, 588, 880].forEach((f, i) => { const g = ac.createGain(); g.gain.value = .30 - i * .05; white.connect(bq('bandpass', f, 22)).connect(g).connect(edge); });
    edge.connect(tone);
    music = new BgmCrossfader({ tracks: { town: `${F1}bgm-teleport-plaza.ogg`, plain: `${F1}floor-001-emerald-plains.ogg` }, defaultVolume: .45 });               // 基準音量；滑桿只走 setMasterVolume
    music.unlock();
    apply();
    ready = true;
    if (track) music.play(track);
    await Promise.all(Object.entries(FILES).map(async ([k, us]) => { buf[k] = await Promise.all(us.map(load)); }));
  }
  /** 一組音效各自下載；少一個檔只少那個聲音 */
  const fetchSet = (set) => Promise.all(Object.entries(set).map(async ([k, us]) => { try { buf[k] ??= await Promise.all(us.map(load)); } catch (e) { console.warn('sound', k, e); } }));
  const load = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(`${u} ${r.status}`); return r.arrayBuffer(); }).then((b) => ac.decodeAudioData(b));
  /** 折板受力時的低鳴（environment.yaml：low metallic hum when plates take load） */
  function startHum() {
    if (!ac || humG) return;
    humG = ac.createGain();
    humG.gain.value = 0;
    humG.connect(master);
    [[55, .5], [82.6, .32], [110.7, .2], [165.9, .08]].forEach(([f, g], i) => { const o = ac.createOscillator(), a = ac.createGain(); o.type = i ? 'sine' : 'triangle'; o.frequency.value = f; a.gain.value = g; o.connect(a).connect(humG); o.start(); });
  }
  function apply() {
    if (!ac) return;
    master.gain.setTargetAtTime(muted ? 0 : vol.sfx, ac.currentTime, .05);
    music?.setMasterVolume(vol.music);
    music?.setMuted(muted);
  }
  function hit(set, gain, rate, when = 0) {
    const l = buf[set];
    if (!ready || !l) return;
    const s = ac.createBufferSource(), g = ac.createGain();
    s.buffer = l[n++ % l.length];
    s.playbackRate.value = rate * (1 + (Math.random() - .5) * .08);
    g.gain.value = gain;
    s.connect(g).connect(master);
    s.start(ac.currentTime + when);
  }
  /** 守層戰的合成音層：k 秒後拆線；同時太多層就不再加 */
  function layer(long, gain, build) {
    if (!ready || gain < .015 || busy > 14) return;
    const now = ac.currentTime, g = ac.createGain();
    g.connect(master); busy++;
    build(now, g);
    setTimeout(() => { g.disconnect(); busy--; }, (long + .3) * 1000);
  }
  const tones = (now, long, out, list) => { for (const [f0, f1, g, type = 'sine', d = long] of list) { const o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, now); o.frequency.exponentialRampToValueAtTime(f1, now + d * .6); a.gain.setValueAtTime(g, now); a.gain.exponentialRampToValueAtTime(.0008, now + d); o.connect(a).connect(out); o.start(now); o.stop(now + d); } };
  const air = (now, long, out, type, f0, f1, q, shape) => { const n = ac.createBufferSource(), b = ac.createBiquadFilter(), a = ac.createGain(); n.buffer = hiss; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, now); b.frequency.exponentialRampToValueAtTime(f1, now + long); shape(a.gain); n.connect(b).connect(a).connect(out); n.start(now, Math.random() * 2); n.stop(now + long); };
  return {
    start,
    get ready() { return ready; },
    setVolumes(v) { vol = { ...vol, ...v }; apply(); },
    setMuted(m) { muted = m; apply(); },
    step(surface, mode, inside) { hit(surface, (mode === 'sprint' ? .55 : mode === 'walk' ? .24 : .40) * (inside ? 1.25 : 1), mode === 'sprint' ? 1.06 : .97); },
    jump(surface) { hit(surface, .22, 1.25); },
    land(surface, v) { const k = Math.min(1, v / 10); hit(surface, .35 + .5 * k, .82); hit(surface, .25 * k, .7, .03); },
    /** 迷宮的機關聲；失敗時照常遊玩 */
    async maze() {
      if (!ac) return;
      startHum();
      if (music) { music.trackUrls.maze = `${F1}bgm-monument-of-life.ogg`; music.prime(['maze']); }      // 在按鍵當下解鎖，手機才放得出來
      await fetchSet(MAZE);
    },
    async boss() { if (!ac) return; if (music) { music.trackUrls.whale = `${F1}floor-001-boss-illfang.ogg`; music.baseVolumes.whale = .52; music.prime(['whale']); } await fetchSet(BOSS); },
    fx(name, gain = .5, rate = 1, when = 0) { hit(name, gain, rate, when); },
    /** 巨鯨的鳴叫，即時合成：兩個低音滑音加一點回聲。kind：0 長鳴、1 上揚（回響前）、2 低沉下滑 */
    song(kind = 0, gain = .6) {
      if (!ready || gain < .01) return;
      const now = ac.currentTime, line = [[78, 128, 104, 66], [88, 96, 176, 232], [120, 92, 58, 38]][kind], long = [3.4, 1.9, 2.8][kind];
      const out = ac.createGain(), low = ac.createBiquadFilter(), echo = ac.createDelay(1), back = ac.createGain();
      low.type = 'lowpass'; low.frequency.value = 620; low.Q.value = 2.5;
      echo.delayTime.value = .34; back.gain.value = .36;
      out.gain.setValueAtTime(0, now);
      out.gain.linearRampToValueAtTime(.30 * gain, now + long * .22);
      out.gain.setValueAtTime(.30 * gain, now + long * .6);
      out.gain.linearRampToValueAtTime(0, now + long);
      out.connect(low); low.connect(master); low.connect(echo); echo.connect(back); back.connect(echo); back.connect(master);
      const wob = ac.createOscillator(), deep = ac.createGain();
      wob.frequency.value = 5.2; deep.gain.value = 9; wob.connect(deep); wob.start(now); wob.stop(now + long);
      [[1, 'sawtooth', .5], [1.503, 'triangle', .5], [.5, 'sine', .8]].forEach(([m, type, g]) => {
        const o = ac.createOscillator(), a = ac.createGain();
        o.type = type; a.gain.value = g; deep.connect(o.detune);
        line.forEach((f, i) => (i ? o.frequency.exponentialRampToValueAtTime(f * m, now + long * i / 3) : o.frequency.setValueAtTime(f * m, now)));
        o.connect(a).connect(out); o.start(now); o.stop(now + long);
      });
      setTimeout(() => { low.disconnect(); echo.disconnect(); back.disconnect(); }, (long + 4) * 1000);      // 回聲散完才拆線
    },
    /** 重擊的低頻下墜：f 為落點頻率 */
    boom(gain = .6, f = 55, when = 0) { layer(1.5 + when, gain, (t, g) => { const at = t + when; g.gain.value = .75 * gain; tones(at, 1.3, g, [[f * 3.2, f * .62, .9], [f * 1.5, f * .5, .35, 'triangle', .5]]); air(at, .5, g, 'lowpass', 900, 90, .7, (a) => { a.setValueAtTime(.55, at); a.exponentialRampToValueAtTime(.001, at + .5); }); }); },
    /** 鋼板的餘音：非整數倍的泛音，越高的越快消失 */
    ring(gain = .4, f = 220, long = 2) { layer(long, gain, (t, g) => { g.gain.value = .20 * gain; tones(t, long, g, [[1, .55], [2.76, .34], [5.40, .20], [8.93, .11], [13.3, .05]].map(([m, a], i) => [f * m * (1 + (Math.random() - .5) * .012), f * m * .995, a, 'sine', long / (1 + i * .55)])); }); },
    /** 蓄力：越來越高、越來越大聲，最後收掉 */
    rise(long = 1, gain = .5) { layer(long + .1, gain, (t, g) => { g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(.22 * gain, t + long * .92); g.gain.linearRampToValueAtTime(0, t + long); air(t, long, g, 'bandpass', 180, 2600, 5, (a) => a.setValueAtTime(1.1, t)); for (const [f, d] of [[55, 0], [82.6, 7]]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.detune.value = d; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 4, t + long); const b = ac.createBiquadFilter(); b.type = 'lowpass'; b.frequency.setValueAtTime(200, t); b.frequency.exponentialRampToValueAtTime(1400, t + long); o.connect(b).connect(g); o.start(t); o.stop(t + long); } }); },
    /** 氣流掃過；back 為 1 時由遠而近一直吸 */
    whoosh(long = .8, gain = .6, back = 0) { layer(long, gain, (t, g) => { g.gain.value = .55 * gain; air(t, long, g, 'bandpass', back ? 240 : 420, back ? 900 : 1500, .9, (a) => { a.setValueAtTime(.001, t); a.linearRampToValueAtTime(.9, t + long * (back ? .85 : .35)); a.linearRampToValueAtTime(.001, t + long); }); }); },
    /** 守層者的怒吼，即時合成：壓碎的低吼、喉音的顫動、金屬撕裂聲，最後留下長長的殘響 */
    roar(long = 2.6, gain = .8) {
      if (!ready || gain < .015) return;
      const now = ac.currentTime, end = now + long, sum = ac.createGain(), crush = ac.createWaveShaper(), out = ac.createGain(), wet = ac.createGain(), room = ac.createConvolver();
      crush.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 4.2)); crush.oversample = '2x';
      const rate = ac.sampleRate, tail = ac.createBuffer(2, rate * 3.2, rate);
      for (let c = 0; c < 2; c++) { const d = tail.getChannelData(c); let l = 0; for (let i = 0; i < d.length; i++) { const k = i / d.length, w = Math.random() * 2 - 1; l += (w - l) * (.65 - .5 * k); d[i] = l * (1 - k) ** 3.2; } }
      room.buffer = tail; wet.gain.value = .55;
      out.gain.setValueAtTime(.0001, now); out.gain.exponentialRampToValueAtTime(.52 * gain, now + .10); out.gain.setValueAtTime(.52 * gain, now + long * .62); out.gain.exponentialRampToValueAtTime(.0006, end);
      sum.gain.value = .55; sum.connect(crush);
      const formant = (f0, f1, f2, q, g) => { const b = ac.createBiquadFilter(), a = ac.createGain(); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f0, now); b.frequency.exponentialRampToValueAtTime(f1, now + long * .25); b.frequency.exponentialRampToValueAtTime(f2, end); a.gain.value = g; crush.connect(b).connect(a).connect(out); };
      formant(130, 210, 90, .8, 1.5); formant(380, 760, 300, 2.0, 1.5); formant(1100, 1900, 700, 2.8, 1.0);
      const beat = ac.createGain(), flut = ac.createOscillator(), deep = ac.createGain();                      // 喉音：每秒二十幾次的顫動
      flut.type = 'sawtooth'; flut.frequency.setValueAtTime(31, now); flut.frequency.linearRampToValueAtTime(17, end); deep.gain.value = .42; beat.gain.value = .6; flut.connect(deep).connect(beat.gain); beat.connect(sum); flut.start(now); flut.stop(end);
      for (const [f, type, g] of [[46, 'sawtooth', .55], [69.7, 'sawtooth', .40], [93.5, 'square', .22], [141, 'sawtooth', .16]]) { const o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f * .8, now); o.frequency.exponentialRampToValueAtTime(f * 1.55, now + long * .2); o.frequency.exponentialRampToValueAtTime(f * .62, end); a.gain.value = g; o.connect(a).connect(beat); o.start(now); o.stop(end); }
      { const s = ac.createBufferSource(), a = ac.createGain(); s.buffer = hiss; s.loop = true; a.gain.value = .55; s.connect(a).connect(beat); s.start(now, Math.random() * 2); s.stop(end); }
      for (const [f, d] of [[523, .16], [811, .11], [1277, .08], [1949, .05]]) { const o = ac.createOscillator(), a = ac.createGain(); o.frequency.setValueAtTime(f * .7, now); o.frequency.exponentialRampToValueAtTime(f * 1.25, now + long * .3); o.frequency.exponentialRampToValueAtTime(f * .5, end); a.gain.setValueAtTime(.0001, now); a.gain.exponentialRampToValueAtTime(d, now + .25); a.gain.exponentialRampToValueAtTime(.0005, end); o.connect(a).connect(sum); o.start(now); o.stop(end); }
      out.connect(master); out.connect(room); room.connect(wet).connect(master);
      this.boom(.8 * gain, 44);
      setTimeout(() => { for (const x of [out, room, wet, sum, crush, beat]) x.disconnect(); }, (long + 3.6) * 1000);
    },
    hum(k) { if (humG) humG.gain.setTargetAtTime(.055 * k, ac.currentTime, .5); },
    /** ms：風速；shelter：0 迎風、1 室內或屋簷下；edgeK：靠近鋼緣 */
    wind(ms, shelter, edgeK) {
      if (!ready) return;
      const w = Math.max(.05, (ms - 2.5) / 7), t = ac.currentTime, k = 1 - .72 * shelter;
      rumble.gain.setTargetAtTime((.10 + .30 * w) * k, t, .3);
      wind.gain.setTargetAtTime((.03 + .16 * w) * k, t, .3);
      edge.gain.setTargetAtTime((.01 + .26 * w * edgeK) * k, t, .4);
      windF.frequency.setTargetAtTime(300 + 520 * w, t, .3);
      tone.frequency.setTargetAtTime(shelter > .6 ? 900 : 16000 - 9000 * shelter, t, .4);
      if (humG && shelter < .85) humG.gain.setTargetAtTime(0, t, .3);
    },
    /** 空字串是安靜。守層戰的曲子每次都從頭開始 */
    music(id) { if (track === id) return; track = id; if (!ready) return; if (id) music.play(id, id === 'whale' ? { restart: true, fadeInMs: 1200, fadeOutMs: 500 } : {}); else music.stop({ fadeMs: 900 }); },
    /** 戰況越緊，音樂越大聲 */
    intensity(k) { music?.setIntensity(k); },
    suspend(x) { if (ac) x ? ac.suspend() : ac.resume(); },
    dispose() { music?.destroy(); ac?.close(); ac = null; ready = false; }
  };
}
