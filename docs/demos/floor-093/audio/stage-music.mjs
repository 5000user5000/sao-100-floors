// 走路的地圖與第四階段的配樂（層內共用）。一首曲子拆成幾層樂器，各自控音量；曲目在 scores/，由 compose.mjs 產生。
// 用全塔共用的 score-player 即時播放，不用先算成音檔。前三條血的配樂仍由正式 Demo 的 audio/sound.mjs 播放。
import { createScorePlayer, secondsOf } from '../../../shared/audio/synth/score-player.mjs';
export const IDS = ['city', 'avenue', 'forge', 'grave', 'oath-full', 'hill', 'golem', 'vow', 'last-note'];
export const layersOf = spec => [...new Set(spec.voices.map(v => v.layer ?? 'main'))];
export const split = spec =>
  Object.fromEntries(layersOf(spec).map(l => [l, { ...spec, voices: spec.voices.filter(v => (v.layer ?? 'main') === l) }]));

// 依位置決定的音量在邊界會來回跳，所以進去和離開用不同的距離
export function near(was, d, [inside, outside]) {
  return was ? d < outside : d < inside;
}

export function createStageMusic({
  scores,
  volume = 70,
  muted = false,
  context = () => new (globalThis.AudioContext ?? globalThis.webkitAudioContext)(),
}) {
  let ac = null,
    master = null,
    vol = volume,
    mute = muted,
    now = null,
    cue = null,
    held = false,
    zero = 0,
    hushed = false;
  const parts = {},
    level = () => (mute ? 0 : (vol / 100) * 0.55);
  for (const [id, spec] of Object.entries(scores))
    parts[id] = Object.entries(split(spec)).map(([layer, one]) => {
      const p = { id, layer, gain: null, want: 1 };
      p.player = createScorePlayer(() => ac, { x: one }, { out: () => p.gain });
      return p;
    });
  const ramp = (g, v, sec) => {
    const t = ac.currentTime;
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(g.gain.value, t);
    g.gain.linearRampToValueAtTime(v, t + sec);
  };
  function start(id, fade, mix) {
    zero = ac.currentTime + 0.05;
    hushed = false;
    for (const p of parts[id]) {
      p.want = mix?.[p.layer] ?? 1;
      p.gain.gain.cancelScheduledValues(0);
      p.gain.gain.value = p.want;
      p.player.play('x', { fade });
    }
  }
  const end = (id, fade) => {
    for (const p of parts[id]) p.player.stop(fade);
  };
  return {
    // 第一次操作時呼叫
    unlock() {
      if (!ac) {
        try {
          ac = context();
        } catch {
          return;
        }
        master = ac.createGain();
        master.gain.value = level();
        master.connect(ac.destination);
        for (const list of Object.values(parts))
          for (const p of list) {
            p.gain = ac.createGain();
            p.gain.connect(master);
          }
      }
      if (!held) ac.resume?.();
    },
    // 每格呼叫：現在該放哪一首、每一層多大聲。同一首不會重頭播。id 給 null 就停
    scene(id, mix = null, fade = 2.4) {
      if (!ac || cue) return;
      if (id !== now) {
        if (now) end(now, fade);
        now = id;
        if (id) start(id, fade, mix);
        return;
      }
      if (id && mix)
        for (const p of parts[id]) {
          const v = mix[p.layer] ?? 1;
          if (Math.abs(v - p.want) > 0.02 || (v !== p.want && (v === 0 || v === 1))) {
            p.want = v;
            if (!hushed) ramp(p.gain, v, 0.9);
          }
        }
    },
    // 插播一次短曲：目前的曲子先讓開，播完回來
    cue(id, { duck = 0.15, resume = true } = {}) {
      if (!ac || !parts[id]) return;
      cue = { id, left: secondsOf(scores[id]), back: now, resume };
      if (now) for (const p of parts[now]) ramp(p.gain, p.want * duck, 0.5);
      start(id, 0.02);
    },
    // 目前的曲子走到第幾拍；沒有在放、或聲音裝置還沒啟動，就回傳 null
    get beat() {
      return now && ac?.state === 'running' && !cue ? Math.max(0, ((ac.currentTime - zero) * scores[now].bpm) / 60) : null;
    },
    // 暫時安靜，但曲子照樣往前走
    hush(on, sec = on ? 0.5 : 1.6) {
      if (!now || !ac || hushed === on) return;
      hushed = on;
      for (const p of parts[now]) ramp(p.gain, on ? 0 : p.want, sec);
    },
    stop(fade = 1.2) {
      if (now && ac) end(now, fade);
      now = null;
      if (cue) {
        end(cue.id, fade);
        cue = null;
      }
    },
    update(dt) {
      if (!ac) return;
      if (now) for (const p of parts[now]) p.player.update();
      if (!cue) return;
      for (const p of parts[cue.id]) p.player.update();
      if ((cue.left -= dt) <= 0) {
        const c = cue;
        cue = null;
        end(c.id, 1.5);
        if (c.back && c.back === now) {
          if (c.resume) for (const p of parts[now]) ramp(p.gain, p.want, 2);
          else {
            end(now, 0.1);
            now = null;
          }
        }
      }
    },
    setVolume(v) {
      vol = v;
      if (ac) ramp(master, level(), 0.05);
    },
    setMuted(m) {
      mute = m;
      if (ac) ramp(master, level(), 0.05);
    },
    // 手機切回來時，系統不一定讓聲音自己恢復：碰一下畫面就再試一次
    wake() {
      if (ac && !held && ac.state !== 'running') ac.resume?.();
    },
    // 切走分頁時停住，回來從同一拍接著放
    hold(on) {
      held = on;
      if (!ac) return;
      on ? ac.suspend?.() : ac.resume?.();
    },
    state: () => ({ now, cue: cue?.id ?? null, mix: now ? Object.fromEntries(parts[now].map(p => [p.layer, p.want])) : null }),
    dispose() {
      ac?.close?.();
    },
  };
}
export async function loadScores(onError = () => {}) {
  const out = {};
  for (let i = 0; i < IDS.length; i += 3)
    await Promise.all(
      IDS.slice(i, i + 3).map(async id => {
        try {
          const r = await fetch(new URL(`./scores/${id}.json`, import.meta.url));
          if (!r.ok) throw new Error(r.status + ' ' + id);
          out[id] = await r.json();
        } catch (e) {
          onError(String(e.message || e));
        }
      }),
    );
  return out;
}
