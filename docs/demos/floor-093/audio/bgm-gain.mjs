// 團長戰前三條血的配樂，改用 WebAudio 放。index.html 的 import map 讓正式 Demo 的 audio/sound.mjs 改拿這一份。
// 共用的 BgmCrossfader 用 <audio>，但 iPhone 不讓網頁改 <audio> 的音量：選單拉桿、換曲淡入淡出、大招前壓低配樂全都沒有作用（層主 2026-12-23 回報）。
// 介面只留 sound.mjs 用得到的幾個。切走分頁時由 stage-music 停住同一個聲音裝置，這裡不用管。
import { context as shared } from './context.mjs';
const clamp01 = v => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
export class BgmCrossfader {
  constructor({
    tracks = {},
    baseVolumes = {},
    defaultVolume = 0.45,
    fadeInMs = 1600,
    fadeOutMs = 1400,
    onFallback = null,
    context = shared,
    load = null,
  } = {}) {
    Object.assign(this, {
      tracks, base: baseVolumes, plain: defaultVolume, fadeIn: fadeInMs, fadeOut: fadeOutMs, onFallback, context, master: 0.8,
      power: 1, muted: false, active: null, ac: null, bus: null, live: new Map(), ready: new Map(),
    });
    this.fetch = load ?? (async url => this.ac.decodeAudioData(await (await fetch(url)).arrayBuffer()));
  }
  // 總音量＝選單 × 靜音 × 目前要多強；每首曲子自己的音量只管淡入淡出
  level() {
    return this.muted ? 0 : clamp01(this.master * this.power);
  }
  ramp(gain, v, ms) {
    const t = this.ac.currentTime;
    gain.cancelScheduledValues(t);
    gain.setValueAtTime(gain.value, t);
    gain.linearRampToValueAtTime(v, t + Math.max(0.01, ms / 1000));
  }
  turn(ms) {
    if (this.bus) this.ramp(this.bus.gain, this.level(), ms);
  }
  // 使用者操作時呼叫：建立聲音裝置，把曲子先讀好
  unlock() {
    if (!this.ac) {
      try {
        this.ac = this.context();
      } catch {
        return;
      }
      this.bus = this.ac.createGain();
      this.bus.gain.value = this.level();
      this.bus.connect(this.ac.destination);
      for (const id of Object.keys(this.tracks)) this.load(id);
    }
    this.ac.resume?.();
    if (this.active) this.start(this.active);
  }
  load(id) {
    if (!this.ready.has(id))
      this.ready.set(
        id,
        this.fetch(this.tracks[id]).catch(e => {
          this.onFallback?.(id, e);
          return null;
        }),
      );
    return this.ready.get(id);
  }
  async start(id) {
    const buffer = await this.load(id);
    if (!buffer || this.active !== id || this.live.has(id)) return;
    const source = this.ac.createBufferSource(),
      gain = this.ac.createGain();
    source.buffer = buffer;
    source.loop = true;
    gain.gain.value = 0;
    source.connect(gain);
    gain.connect(this.bus);
    source.start();
    this.live.set(id, { source, gain });
    this.ramp(gain.gain, this.base[id] ?? this.plain, this.fadeIn);
  }
  end(id, ms) {
    const v = this.live.get(id);
    if (!v) return;
    this.live.delete(id);
    this.ramp(v.gain.gain, 0, ms);
    v.source.stop(this.ac.currentTime + ms / 1000 + 0.05);
    v.source.onended = () => v.gain.disconnect();
  }
  play(id) {
    if (!this.tracks[id]) return false;
    const was = this.active;
    this.active = id;
    if (was && was !== id) this.end(was, this.fadeOut);
    if (this.ac) this.start(id);
    return true;
  }
  stop({ fadeMs = this.fadeOut } = {}) {
    this.active = null;
    for (const id of [...this.live.keys()]) this.end(id, fadeMs);
  }
  setMasterVolume(v, ms = 120) {
    this.master = clamp01(v);
    this.turn(ms);
  }
  setIntensity(v, ms = 900) {
    this.power = Math.max(0, Math.min(1.5, Number.isFinite(v) ? v : 1));
    this.turn(ms);
  }
  setMuted(on, ms = 160) {
    this.muted = !!on;
    this.turn(ms);
  }
  isPlaying(id = this.active) {
    return !!id && this.live.has(id) && !this.muted;
  }
  destroy() {
    for (const id of [...this.live.keys()]) this.end(id, 0);
    this.active = null;
    this.bus?.disconnect();
  }
}
