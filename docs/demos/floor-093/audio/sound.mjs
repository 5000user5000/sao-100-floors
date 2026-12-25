// 音效（接入索引 S09）與配樂的開關。打鬥的聲音事先做好、包成一個檔（blows/，由 tools/sfx/build.py 產生，層主 2026-12-25：音效則是所有技能都要加強）。
// 沒載到就退回本層的合成樂譜（synth-sfx.mjs），遊戲照常。頁面剛開時不出聲，第一次操作才建立聲音裝置，和配樂共用同一個。
// 庭院照舊呼叫 play、stop、intensity，這裡只記下該放哪一首，由 boss/court.mjs 每格轉告 stage-music.mjs。
import { context } from './context.mjs';

// 前三條血各放哪一首。這裡沒有人用，但上線版的 zones/court.mjs 會匯入：它沿用舊的正式 Demo，少了這個名字整頁開不起來
export const BAR_TRACK = ['oath', 'shade', 'night'];

const HERE = new URL('./blows/', import.meta.url),
  // 開頭有一聲「嗒」：每個瀏覽器解開 mp3 的起點差幾十毫秒，靠它對準（和 band.mjs 同一個做法）
  tickAt = (data, rate) => {
    for (let i = 0; i < rate * 0.22; i++) if (Math.abs(data[i]) > 0.35) return i / rate;
    return -1;
  };
// 解壓不必等玩家按開始：用離線的聲音裝置就能做
const unzip = bytes => {
  const Off = globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext;
  return new Off(1, 1, 44100).decodeAudioData(bytes);
};

// 每個音效：takes 幾個版本 [{ buffer, at 第幾秒, len 幾秒 }]；dip 配樂讓開到剩幾成；bend 播放速度要照幾成改
export async function loadPack({ base = HERE, get = fetch, decode = unzip } = {}) {
  const file = async name => {
      const r = await get(new URL(name, base));
      if (!r.ok) throw new Error(`${r.status} ${name}`);
      return r;
    },
    index = await (await file('index.json')).json(),
    buffer = await decode(await (await file(index.file)).arrayBuffer()),
    tick = tickAt(buffer.getChannelData(0), buffer.sampleRate),
    shift = tick < 0 ? 0 : tick - index.click;
  return Object.fromEntries(
    Object.entries(index.sounds).map(([name, s]) => [
      name,
      { ...s, takes: s.takes.map(([at, len]) => ({ buffer, at: at + shift, len })) },
    ]),
  );
}

// onError(訊息)：載入失敗時呼叫，遊戲照常進行
export function createSound({ volume = 70, muted = false, onError = () => {}, pack = loadPack } = {}) {
  let vol = volume,
    mute = muted,
    set = {},
    out = null,
    music = null,
    track = null,
    power = 1;
  const turn = {},
    level = () => (mute ? 0 : vol / 100),
    ready = pack()
      .catch(async e => {
        onError(String(e?.message || e));
        return (await import('./synth-sfx.mjs')).loadSynth(onError);
      })
      .then(s => (set = s));
  // 全部的音效先進同一條線：很多聲音疊在一起時把尖峰壓住，才不會爆音
  const line = () => {
    if (out) return out;
    const ac = context();
    out = ac.createGain();
    out.gain.value = level();
    const press = ac.createDynamicsCompressor?.();
    if (press) {
      press.threshold.value = -9;
      press.knee.value = 8;
      press.ratio.value = 7;
      press.attack.value = 0.002;
      press.release.value = 0.11;
      out.connect(press).connect(ac.destination);
    } else out.connect(ac.destination);
    return out;
  };
  return {
    ready,
    has: n => !!set[n],
    // 再加一包音效（節日活動用）。格式同 blows/，名字不可以重複
    more: base => Promise.all([ready, pack({ base })]).then(([, s]) => (set = { ...s, ...set })),
    // 配樂的播放器（stage-music.mjs）做好之後接上來
    attach(m) {
      music = m;
    },
    // 每次使用者操作時呼叫
    unlock() {
      try {
        line();
        context().resume?.();
      } catch {
        // 這台裝置沒有聲音
      }
    },
    // pan：-1 左到 1 右；rate：播放速度（也改音高）。同一個音效有好幾個版本就輪流放，每次的音高差一點點，連斬才不像機關槍
    sfx(n, { pan = 0, rate = 1, gain = 1 } = {}) {
      const s = set[n];
      if (!s || !out || mute || vol <= 0) return;
      const ac = context(),
        k = (turn[n] = ((turn[n] ?? -1) + 1) % s.takes.length),
        { buffer, at, len } = s.takes[k],
        src = ac.createBufferSource(),
        g = ac.createGain();
      src.buffer = buffer;
      src.playbackRate.value = (1 + (rate - 1) * (s.bend ?? 1)) * (s.takes.length > 1 ? 0.975 + 0.05 * Math.random() : 1);
      g.gain.value = gain;
      let node = src.connect(g);
      if (pan && ac.createStereoPanner) {
        const p = ac.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, pan));
        node = node.connect(p);
      }
      node.connect(out);
      src.start(ac.currentTime, at, len);
      // 重擊的那一下，配樂先讓開
      if (s.dip) music?.dip?.(1 - (1 - s.dip) * Math.min(1, gain));
    },
    play(k) {
      track = k;
    },
    stop() {
      track = null;
    },
    intensity(v, ms = 300) {
      power = v;
      music?.power(v, ms / 1000);
    },
    setVolume(v) {
      vol = v;
      if (out) out.gain.value = level();
    },
    setMuted(m) {
      mute = m;
      if (out) out.gain.value = level();
    },
    state: () => ({ track, intensity: power, volume: vol, muted: mute }),
  };
}
