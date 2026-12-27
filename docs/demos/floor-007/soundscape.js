// 第 7 層空間聲景（第三階段）：WebAudio PannerNode/HRTF＋材質腳步＋ogg 分區切歌。
// 全部程序化合成（零外部音檔依賴）＋本地原創 ogg 增強層；任一環節失敗靜默降級，不阻擋場景。
// 對接 audio.md：籠門鐵鏈四道音高辨位、海浪拍岸、觀眾歡呼／異常寂靜、主城→野外→鬥技場→Boss 切歌。

const MUSIC = {
  town:  { file: 'floor-007-town-theme',    vol: .34 }, // 100 BPM G 大調
  field: { file: 'floor-007-field-ambience', vol: .30 }, // 72 BPM A 小調
  arena: { file: 'floor-007-arena-drums',    vol: .36 }, // 96 BPM 鼓點
  boss:  { file: 'floor-007-boss-theme',     vol: .40 }  // 132 BPM D 小調
};

export function createSoundscape({ eco = false } = {}) {
  let ctx = null, master = null, noiseBuf = null, unlocked = false, muted = false;
  const loops = {};           // sea / crowd / wind：{ gain, base }
  const tracks = {};          // zone -> HTMLAudioElement（ogg 增強層，載入失敗即缺席）
  let zone = null, crowdLevel = .5, windLevel = .3, cheerBoost = 0;
  // Boss 三階段動態音軌最小實作（audio.md §4）：ogg 單一混音無 stem，
  // Phase 2 疊程序化鐵鏈打擊層，Phase 3 壓低底層曲並疊鼓與鈴鐺鏈（provisional）。
  let bossPhase = 1, bossLayerTimer = 0;
  const BOSS_PHASE_MIX = { 1: { vol: .40, layerEvery: 0 }, 2: { vol: .40, layerEvery: 1.82 }, 3: { vol: .22, layerEvery: .91 } }; // 132 BPM 四拍/兩拍，provisional

  function ensureCtx() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : .9;
      master.connect(comp).connect(ctx.destination);
      // 共用白噪聲 buffer（2s），海浪／歡呼／風／腳步全由濾波塑形。
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + .02 * w) / 1.02; d[i] = (last * 3.2 + w * .35) * .7; }
      startLoops();
      return true;
    } catch { ctx = null; return false; }
  }

  function panner(x, y, z, refDistance = 14, maxDistance = 160) {
    const p = ctx.createPanner();
    p.panningModel = 'HRTF'; p.distanceModel = 'inverse';
    p.refDistance = refDistance; p.maxDistance = maxDistance; p.rolloffFactor = 1.1;
    if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; }
    else p.setPosition(x, y, z);
    return p;
  }

  function noiseLoop({ type, freq, q = .8, pos, ref, base }) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(f).connect(g);
    if (pos) g.connect(panner(...pos, ref)).connect(master); else g.connect(master);
    src.start();
    return { gain: g, filter: f, base };
  }

  function startLoops() {
    // 海浪：南側海面座標，低通噪聲＋慢 LFO 拍岸呼吸。
    loops.sea = noiseLoop({ type: 'lowpass', freq: 520, pos: [0, 1, 88], ref: 26, base: .5 });
    const lfo = ctx.createOscillator(), lfoG = ctx.createGain();
    lfo.frequency.value = .09; lfoG.gain.value = .16;
    lfo.connect(lfoG).connect(loops.sea.gain.gain); lfo.start();
    // 觀眾：看台環座標，帶通人聲噪聲；異常聲浪時壓到近乎寂靜（聽覺情報）。
    loops.crowd = noiseLoop({ type: 'bandpass', freq: 900, q: .45, pos: [0, 6, 0], ref: 30, base: .34 });
    // 海風：非定位環境層，音量跟統一風場強度走。
    loops.wind = noiseLoop({ type: 'bandpass', freq: 420, q: .6, base: .16 });
  }

  // ---- 一次性空間音效 ----
  function burst({ pos, type = 'bandpass', freq = 800, q = 1, dur = .3, vol = .3, sweepTo = null }) {
    if (!ctx || muted) return;
    try {
      const t = ctx.currentTime;
      const src = ctx.createBufferSource(); src.buffer = noiseBuf;
      src.playbackRate.value = .8 + Math.random() * .4;
      const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
      f.frequency.setValueAtTime(freq, t);
      if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(.001, t + dur);
      src.connect(f).connect(g);
      if (pos) g.connect(panner(...pos, 10)).connect(master); else g.connect(master);
      src.start(t, Math.random() * 1.2); src.stop(t + dur + .05);
    } catch { /* 音效為增強層 */ }
  }
  function tone({ pos, freq = 660, dur = .25, vol = .12, type = 'triangle' }) {
    if (!ctx || muted) return;
    try {
      const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(.001, t + dur);
      o.connect(g);
      if (pos) g.connect(panner(...pos, 12)).connect(master); else g.connect(master);
      o.start(t); o.stop(t + dur + .02);
    } catch { /* 同上 */ }
  }

  // 籠門鐵鏈：四道門四種音高（audio.md 辨位教學），金屬短擊＋鏈條噪聲串。
  const GATE_PITCH = [392, 494, 587, 698];
  function chain(gateIndex = 0, pos = [0, 2.5, 0]) {
    const base = GATE_PITCH[gateIndex % 4];
    for (let i = 0; i < 5; i++) {
      setTimeout(() => {
        tone({ pos, freq: base * (1 + (i % 2) * .5), dur: .12, vol: .07, type: 'square' });
        burst({ pos, type: 'highpass', freq: 2600, dur: .09, vol: .12 });
      }, i * 110);
    }
  }
  function cheer(pos = [0, 6, 0]) {
    cheerBoost = 1;
    burst({ pos, type: 'bandpass', freq: 1100, q: .4, dur: 1.6, vol: .5, sweepTo: 700 });
    tone({ pos, freq: 1568, dur: .8, vol: .05, type: 'sine' }); // 判定銅鑼泛音
  }
  // 材質腳步：沙＝低通悶響、石＝短促硬擊、水溝＝水花高頻、木棧道＝空心敲擊、泥濘＝黏滯低鳴。
  const STEP = {
    sand:   { type: 'lowpass',  freq: 380,  dur: .16, vol: .20 },
    stone:  { type: 'bandpass', freq: 1400, dur: .07, vol: .16 },
    ditch:  { type: 'highpass', freq: 1800, dur: .22, vol: .22, sweepTo: 900 },
    wood:   { type: 'bandpass', freq: 620,  dur: .10, vol: .18 },
    mud:    { type: 'lowpass',  freq: 240,  dur: .24, vol: .26, sweepTo: 140 }
  };
  function footstep(surface = 'sand', pos = null) {
    const s = STEP[surface] || STEP.sand;
    burst({ pos, ...s, freq: s.freq * (.9 + Math.random() * .2) });
  }

  // ---- ogg 分區切歌（交叉淡化；eco 或載入失敗靜默缺席）----
  function trackFor(z) {
    if (eco || tracks[z] === null) return null;
    if (!tracks[z]) {
      try {
        const probe = document.createElement('audio');
        if (!probe.canPlayType('audio/ogg; codecs="vorbis"')) { console.warn('[floor-007] 此瀏覽器不支援 ogg，音樂缺席（m4a 未產出）'); tracks[z] = null; return null; }
        const a = new Audio('./audio/' + MUSIC[z].file + '.ogg'); // Pages 只發布 docs/，音檔隨 Demo 出貨
        a.loop = true; a.preload = 'auto'; a.volume = 0;
        a.addEventListener('error', () => { console.warn('[floor-007] 音檔載入失敗', a.src); tracks[z] = null; }, { once: true });
        tracks[z] = a;
      } catch (err) { console.warn('[floor-007] 音檔建立失敗', err); tracks[z] = null; return null; }
    }
    return tracks[z];
  }
  function setZone(next) {
    if (next === zone || !MUSIC[next]) return;
    const prev = zone; zone = next;
    if (!unlocked || muted) return;
    const fade = (a, to, done) => {
      if (!a) return done?.();
      const from = a.volume, t0 = performance.now();
      const step = () => {
        const f = Math.min(1, (performance.now() - t0) / 1400);
        try { a.volume = from + (to - from) * f; } catch { /* 降級 */ }
        if (f < 1) requestAnimationFrame(step); else done?.();
      };
      step();
    };
    const cur = trackFor(next);
    if (cur) { cur.play().catch(() => { tracks[next] = null; }); fade(cur, next === 'boss' ? BOSS_PHASE_MIX[bossPhase].vol : MUSIC[next].vol); }
    if (prev && tracks[prev]) fade(tracks[prev], 0, () => { try { tracks[prev].pause(); } catch { /* 同上 */ } });
  }

  return {
    // 首次使用者手勢解鎖（瀏覽器自動播放政策）；之後補播當前分區曲。
    unlock() {
      if (!ensureCtx()) return false;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      if (!unlocked) { unlocked = true; const z = zone; zone = null; if (z) setZone(z); }
      return true;
    },
    get unlocked() { return unlocked; },
    get zone() { return zone; },
    setMuted(m) {
      muted = m;
      if (master) master.gain.value = m ? 0 : .9;
      Object.values(tracks).forEach(a => { if (a) a.muted = m; });
      if (!m && unlocked && zone) { const z = zone; zone = null; setZone(z); }
    },
    setZone,
    // Boss phase 切換：1 底層曲／2 疊鐵鏈打擊／3 壓低底層曲疊鼓與鈴鐺鏈（provisional，完整抽旋律待分軌 stem）。
    setBossPhase(p) {
      const next = Math.min(3, Math.max(1, p | 0));
      if (next === bossPhase) return bossPhase;
      bossPhase = next; bossLayerTimer = 0;
      if (zone === 'boss' && tracks.boss) { try { tracks.boss.volume = BOSS_PHASE_MIX[bossPhase].vol; } catch { /* 降級 */ } }
      return bossPhase;
    },
    get bossPhase() { return bossPhase; },
    chain, cheer, footstep, tone,
    // 供共用音效沿用同一個 context 與總音量；解鎖前為 null。
    get audioBus() { return ctx && master ? { ctx, master } : null; },
    get muted() { return muted; },
    // 每幀：listener 跟相機、loop 音量平滑趨近目標（歡呼衰減／異常寂靜／風場強度）。
    update(camera, dt, { crowd = .5, wind = .3 } = {}) {
      crowdLevel = crowd; windLevel = wind;
      // Boss 動態層節拍：Phase 2 鐵鏈、Phase 3 鼓加鈴鐺鏈（provisional 間隔）。
      if (zone === 'boss' && bossPhase >= 2 && unlocked && !muted && !eco) {
        bossLayerTimer += dt;
        if (bossLayerTimer >= BOSS_PHASE_MIX[bossPhase].layerEvery) {
          bossLayerTimer = 0;
          chain(bossPhase - 2, [0, 2.5, 0]);
          if (bossPhase === 3) { burst({ type: 'lowpass', freq: 160, dur: .18, vol: .3 }); tone({ freq: 2637, dur: .3, vol: .035, type: 'sine' }); }
        }
      }
      if (!ctx || !unlocked) return;
      try {
        const L = ctx.listener, p = camera.position;
        const e = camera.matrixWorld.elements; // 前向 = -Z 軸，零依賴讀矩陣
        const fwd = { x: -e[8], y: -e[9], z: -e[10] };
        if (L.positionX) {
          const t = ctx.currentTime;
          L.positionX.setTargetAtTime(p.x, t, .05); L.positionY.setTargetAtTime(p.y, t, .05); L.positionZ.setTargetAtTime(p.z, t, .05);
          L.forwardX.setTargetAtTime(fwd.x, t, .05); L.forwardY.setTargetAtTime(fwd.y, t, .05); L.forwardZ.setTargetAtTime(fwd.z, t, .05);
          L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0;
        } else { L.setPosition(p.x, p.y, p.z); L.setOrientation(fwd.x, fwd.y, fwd.z, 0, 1, 0); }
        cheerBoost = Math.max(0, cheerBoost - dt * .5);
        const k = Math.min(1, dt * 2.5);
        const aim = (loop, v) => { if (loop) loop.gain.gain.value += (v - loop.gain.gain.value) * k; };
        aim(loops.sea, loops.sea.base * (eco ? .6 : 1));
        aim(loops.crowd, loops.crowd.base * Math.min(1.6, crowdLevel + cheerBoost));
        aim(loops.wind, loops.wind.base * windLevel * 2.2);
        if (loops.wind) loops.wind.filter.frequency.value = 320 + windLevel * 520;
      } catch { /* 聲景為增強層 */ }
    }
  };
}

// 統一風場：單一向量同時驅動棕櫚、彩旗、橫幅、海風音量與風沙方向感。
// 基礎海風由南往北（+z→-z），陣風以慢正弦疊加；驟雨／風沙機關提高強度。
export function createWindField() {
  let strength = .32, gustPhase = Math.random() * 10;
  return {
    update(t, dt, { rain = false, sand = false } = {}) {
      const target = sand ? 1 : rain ? .72 : .32;
      strength += (target - strength) * Math.min(1, dt * .8);
      gustPhase += dt * (0.5 + strength);
      const gust = .75 + .25 * Math.sin(gustPhase) * Math.sin(gustPhase * .37 + 1.3);
      const dir = Math.sin(t * .05) * .35; // 風向緩慢擺動，不瞬跳
      return {
        strength: strength * gust,
        x: Math.sin(dir) * strength * gust,   // 側向分量
        z: -Math.cos(dir) * strength * gust,  // 主分量：海風吹向城區
        phase: gustPhase
      };
    }
  };
}
