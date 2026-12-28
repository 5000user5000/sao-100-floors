// 軸木林地底的聲音：很低的脈動混著木頭受力的細響。還有鳴汽谷的噴氣。現場合成，不下載檔案。volume() 傳回 0 到 1。
const { max, min } = Math;
export function createRumble(volume) {
  let ctx = null,
    out = null,
    creak = null,
    wait = 2,
    hiss = null,
    grain = null,
    roll = null,
    clack = 0,
    loud = 0;
  return {
    start(context) {
      if (ctx) return;
      ctx = context;
      out = ctx.createGain();
      out.gain.value = 0;
      out.connect(ctx.destination);
      // 兩個相近的低音疊在一起，自己會一起一伏。
      for (const f of [41, 43.1, 82.4]) {
        const o = ctx.createOscillator(),
          g = ctx.createGain();
        o.type = f > 80 ? 'triangle' : 'sine';
        o.frequency.value = f;
        g.gain.value = f > 80 ? 0.12 : 0.4;
        o.connect(g).connect(out);
        o.start();
      }
      const beat = ctx.createOscillator(),
        depth = ctx.createGain();
      beat.frequency.value = 0.494;
      depth.gain.value = 0;
      beat.connect(depth).connect(out.gain);
      beat.start();
      creak = depth;
      // 蒸汽：兩秒的雜音循環播放，只留中高頻。
      const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate),
        d = b.getChannelData(0),
        n = ctx.createBufferSource(),
        f = ctx.createBiquadFilter();
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      hiss = ctx.createGain();
      hiss.gain.value = 0;
      n.buffer = grain = b;
      n.loop = true;
      f.type = 'bandpass';
      f.frequency.value = 2300;
      f.Q.value = 0.5;
      n.connect(f).connect(hiss).connect(ctx.destination);
      // 車輪碾過鐵軌：同一段雜音只留低頻。
      const low = ctx.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = 210;
      roll = ctx.createGain();
      roll.gain.value = 0;
      n.connect(low).connect(roll).connect(ctx.destination);
      n.start();
    },
    // d 是離最近一處活著的樹瘤多遠。
    set(d) {
      const near = max(0, 1 - d / 75) ** 1.6;
      loud = near * volume();
      if (!out) return;
      out.gain.setTargetAtTime(loud * 0.16, ctx.currentTime, 0.35);
      creak.gain.setTargetAtTime(loud * 0.11, ctx.currentTime, 0.35);
      if (loud > 0.12 && ctx.currentTime > wait) {
        wait = ctx.currentTime + 1.6 + Math.random() * 3.4;
        // 木頭的吱嘎：一段很窄的雜音，音高往下滑。
        const len = 0.25 + Math.random() * 0.3,
          n = ctx.createBufferSource(),
          b = ctx.createBuffer(1, (ctx.sampleRate * len) | 0, ctx.sampleRate),
          d0 = b.getChannelData(0),
          f = ctx.createBiquadFilter(),
          g = ctx.createGain(),
          t = ctx.currentTime;
        for (let i = 0; i < d0.length; i++) d0[i] = (Math.random() * 2 - 1) * (Math.random() < 0.06 ? 1 : 0.12);
        n.buffer = b;
        f.type = 'bandpass';
        f.Q.value = 9;
        f.frequency.setValueAtTime(420 + Math.random() * 260, t);
        f.frequency.exponentialRampToValueAtTime(190, t + len);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(min(0.5, loud * 0.9), t + 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, t + len);
        n.connect(f).connect(g).connect(ctx.destination);
        n.start();
      }
    },
    // 峽道的噴氣有多猛，零到一。
    steam(k) {
      hiss?.gain.setTargetAtTime(k * k * volume() * 0.22, ctx.currentTime, k > 0.3 ? 0.08 : 0.4);
    },
    // 礦車跑多快，s 是走到第幾公尺。每過一節鐵軌喀噔兩聲。
    rail(speed, s = 0) {
      if (!roll) return;
      const v = volume();
      roll.gain.setTargetAtTime(min(1, speed / 20) * v * 0.9, ctx.currentTime, 0.12);
      const joint = Math.floor(s / 6);
      if (!speed || joint === clack) return;
      clack = joint;
      for (const [d, f] of [[0, 190], [0.9 / max(2, speed) + 0.03, 150]]) {
        const o = ctx.createOscillator(),
          g = ctx.createGain(),
          t = ctx.currentTime + d;
        o.type = 'triangle';
        o.frequency.setValueAtTime(f * 2, t);
        o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 0.05);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(max(0.0002, 0.16 * v), t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
        o.connect(g).connect(ctx.destination);
        o.start(t);
        o.stop(t + 0.1);
      }
    },
    // 水聲：落水、划手、涉水、結冰、冰裂。同一段雜音換濾波的走勢。
    water(kind, k = 1) {
      const v = volume();
      if (!ctx || !v || !hiss) return;
      const [type, a, b, q, len, loud] = { plunge: ['lowpass', 1900, 240, 0.8, 0.95, 0.62], stroke: ['bandpass', 1500, 520, 0.7, 0.34, 0.2], wade: ['bandpass', 1100, 480, 0.8, 0.26, 0.24], freeze: ['highpass', 3400, 7200, 1.6, 0.22, 0.09], crackle: ['bandpass', 5200, 2600, 6, 0.12, 0.22] }[kind],
        n = ctx.createBufferSource(),
        f = ctx.createBiquadFilter(),
        g = ctx.createGain(),
        t = ctx.currentTime;
      n.buffer = grain;
      n.playbackRate.value = 0.85 + 0.3 * Math.random();
      f.type = type;
      f.Q.value = q;
      f.frequency.setValueAtTime(a, t);
      f.frequency.exponentialRampToValueAtTime(b, t + len);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(max(0.0002, loud * k * v), t + (kind === 'stroke' ? 0.06 : 0.012));
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      n.connect(f).connect(g).connect(ctx.destination);
      n.start(t, Math.random());
      n.stop(t + len + 0.05);
    },
    // 塔上的鐘：基音加上幾個泛音，越高的收得越快。
    toll(hz) {
      const v = volume();
      if (!ctx || !v) return;
      const t = ctx.currentTime,
        low = ctx.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = 4200;
      low.connect(ctx.destination);
      for (const [n, loud, len] of [[0.5, 0.11, 7], [1, 0.16, 6], [1.2, 0.07, 4.2], [1.5, 0.05, 3.4], [2, 0.09, 2.8], [2.74, 0.04, 1.7], [4.1, 0.025, 0.9]]) {
        const o = ctx.createOscillator(),
          g = ctx.createGain();
        o.frequency.value = hz * n * (1 + (Math.random() - 0.5) * 0.0016);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(loud * v, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + len);
        o.connect(g).connect(low);
        o.start(t);
        o.stop(t + len + 0.05);
      }
    },
    // 單一個音，leaves 是泛音：[倍數, 音量, 幾秒消失]。
    note(hz, leaves, k = 1, rise = 0.006) {
      const v = volume() * k;
      if (!ctx || !v) return;
      const t = ctx.currentTime;
      for (const [n, loud, len] of leaves) {
        const o = ctx.createOscillator(),
          g = ctx.createGain();
        o.frequency.value = hz * n;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(max(0.0002, loud * v), t + rise);
        g.gain.exponentialRampToValueAtTime(0.0001, t + len);
        o.connect(g).connect(ctx.destination);
        o.start(t);
        o.stop(t + len + 0.05);
      }
    },
    // 小編鐘、校音叉、銅鍋。鍋沿的泛音不成整數倍，所以聽起來是鍋子。
    chime(hz, k = 1) {
      this.note(hz * 2, [[1, 0.1, 1.6], [2.76, 0.04, 0.7], [5.4, 0.015, 0.3]], k);
    },
    fork(hz, k = 1) {
      this.note(hz, [[1, 0.3, 6], [2, 0.05, 3], [6.27, 0.05, 0.5]], k);
    },
    pan(hz) {
      this.note(hz, [[1, 0.12, 2.6], [1.51, 0.05, 1.4], [2.32, 0.05, 0.9], [3.87, 0.03, 0.4]], 0.8);
    },
    // 心跳：很低的兩下。
    beat(k = 1) {
      this.note(52, [[1, 0.5, 0.24], [2, 0.12, 0.12]], k, 0.012);
      setTimeout(() => this.note(46, [[1, 0.36, 0.26]], k, 0.012), 190);
    },
    // 尺八：一個帶氣聲的長音，音頭往上滑，尾巴有一點抖。
    flute(hz, len, gain = 1) {
      const v = volume() * gain;
      if (!ctx || !v || !hiss) return;
      const t = ctx.currentTime,
        o = ctx.createOscillator(),
        two = ctx.createOscillator(),
        g = ctx.createGain(),
        soft = ctx.createGain(),
        shake = ctx.createOscillator(),
        deep = ctx.createGain(),
        n = ctx.createBufferSource(),
        f = ctx.createBiquadFilter(),
        air = ctx.createGain();
      o.type = 'triangle';
      soft.gain.value = 0.18;
      for (const [w, m] of [[o, 1], [two, 2]]) {
        w.frequency.setValueAtTime(hz * m * 0.94, t);
        w.frequency.exponentialRampToValueAtTime(hz * m, t + 0.14);
      }
      shake.frequency.value = 4.6;
      deep.gain.setValueAtTime(0, t);
      deep.gain.linearRampToValueAtTime(hz * 0.012, t + len);
      shake.connect(deep).connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.17 * v, t + 0.1);
      g.gain.setValueAtTime(0.17 * v, t + len * 0.5);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.35);
      o.connect(g);
      two.connect(soft).connect(g);
      n.buffer = grain;
      n.loop = true;
      f.type = 'bandpass';
      f.frequency.value = hz * 2;
      f.Q.value = 3;
      air.gain.value = 0.35;
      n.connect(f).connect(air).connect(g);
      g.connect(ctx.destination);
      for (const w of [o, two, shake, n]) (w.start(t), w.stop(t + len + 0.4));
    },
    // 大門的門軸：很低、慢慢往上爬的摩擦聲。
    creak(sec) {
      const v = volume();
      if (!ctx || !v || !hiss) return;
      const t = ctx.currentTime,
        n = ctx.createBufferSource(),
        f = ctx.createBiquadFilter(),
        g = ctx.createGain();
      n.buffer = grain;
      n.loop = true;
      f.type = 'bandpass';
      f.Q.value = 9;
      f.frequency.setValueAtTime(92, t);
      f.frequency.linearRampToValueAtTime(148, t + sec);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.8 * v, t + 0.4);
      g.gain.setValueAtTime(0.8 * v, t + sec * 0.5);
      g.gain.exponentialRampToValueAtTime(0.0001, t + sec);
      n.connect(f).connect(g).connect(ctx.destination);
      n.start(t);
      n.stop(t + sec + 0.05);
    },
    // 隔著湖傳來的歡呼：雜音切成好幾段人聲的共鳴，各自起伏，高頻都被水面吃掉。
    cheer(sec) {
      const v = volume();
      if (!ctx || !v || !hiss) return;
      const t = ctx.currentTime,
        low = ctx.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = 1500;
      low.connect(ctx.destination);
      for (let k = 0; k < 7; k++) {
        const n = ctx.createBufferSource(),
          f = ctx.createBiquadFilter(),
          g = ctx.createGain(),
          at = t + Math.random() * 0.6;
        n.buffer = grain;
        n.loop = true;
        f.type = 'bandpass';
        f.Q.value = 5;
        f.frequency.setValueAtTime(420 + 130 * k, at);
        f.frequency.linearRampToValueAtTime(520 + 140 * k, at + 0.7);
        f.frequency.linearRampToValueAtTime(400 + 110 * k, at + sec);
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(0.09 * v, at + 0.9);
        for (let s = 1; s < sec - 1.5; s += 0.5) g.gain.linearRampToValueAtTime(0.09 * v * (1 - s / sec) * (0.55 + 0.6 * Math.random()), at + 0.9 + s);
        g.gain.linearRampToValueAtTime(0, at + sec);
        n.connect(f).connect(g).connect(low);
        n.start(at, Math.random());
        n.stop(at + sec + 0.05);
      }
    },
    // 大招落地前安靜一瞬。
    duck(sec) {
      if (!hiss) return;
      for (const g of [out, hiss, roll]) (g.gain.cancelScheduledValues(ctx.currentTime), g.gain.setValueAtTime(0, ctx.currentTime), g.gain.setTargetAtTime(0, ctx.currentTime, sec));
    },
    stop() {
      if (hiss) hiss.gain.value = roll.gain.value = 0;
      if (out) out.gain.value = 0;
    },
  };
}
