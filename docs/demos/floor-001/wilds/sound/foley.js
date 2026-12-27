// 玩家開聲後才讀取。舊 Safari 用 callback；解碼期間不等、不補播。
export async function loadBank(audio, file, length) {
  try {
    const response = await fetch(new URL(file, import.meta.url));
    if (!response.ok) return null;
    const data = await response.arrayBuffer();
    const buffer = await new Promise((resolve, reject) => {
      audio.decodeAudioData(data, resolve, reject)?.catch(reject);
    });
    // 首段一百毫秒不播。用標記校正保留 MP3 前導靜音的解碼器。
    const marker = buffer.getChannelData(0).findIndex(x => Math.abs(x) > .25) / buffer.sampleRate;
    const lead = Math.round((marker + .08) * buffer.sampleRate) / buffer.sampleRate;
    if (marker < .018 || marker > .14 || buffer.duration < length + lead - .002) return null;
    return { buffer, lead };
  } catch { return null; }
}

export function playClip(audio, input, buffer, start, offset, seconds, rate, gain) {
  const source = audio.createBufferSource(), volume = audio.createGain();
  source.buffer = buffer.buffer;
  source.playbackRate.value = rate;
  source.connect(volume).connect(input);
  volume.gain.value = gain;
  const end = start + seconds / rate;
  volume.gain.setValueAtTime(gain, end - .022);
  volume.gain.linearRampToValueAtTime(0, end);
  source.start(start, buffer.lead + offset);
  source.stop(end);
}

const surfaces = ['dirt', 'grass', 'road', 'wood', 'water', 'mud'];
const slot = .29;
export class Footfalls {
  phases = new WeakMap();
  recent = new WeakMap();

  // 後腳各半圈一次。衝撞自帶整串蹄聲；狼撲起和撐住都留給戰鬥聲。
  track(scene, sound) {
    for (const foe of scene.foes ?? []) {
      if (foe.kind !== 'boar' && foe.kind !== 'wolf' && foe.alike !== 'boar') continue;
      const phase = Math.floor(foe.body?.stride * 2);
      if (!Number.isFinite(phase)) continue;
      const last = this.phases.get(foe);
      this.phases.set(foe, phase);
      if (last == null || last === phase || foe.isGone || foe.mood === 'charge' ||
          foe.bite || foe.isOpen || Math.abs(foe.speed) < .45) continue;
      if (Math.hypot(foe.x - scene.ear.x, foe.y - scene.ear.y) < 11)
        sound.at('step', foe, scene.footingSound(foe.x, foe.y));
    }
  }

  play(audio, input, buffer, start, who, surface) {
    const row = surfaces.indexOf(surface);
    if (!buffer || row < 0) return false;
    const wolf = who.kind === 'wolf', beast = wolf || who.kind === 'boar' || who.alike === 'boar';
    const speed = Math.abs(who.speed ?? 2.55);
    const pace = speed < 2 ? 0 : speed < 4 ? 1 : 2;
    const last = this.recent.get(who);
    const take = last == null ? Math.floor(Math.random() * 4) : (last + 1 + Math.floor(Math.random() * 3)) % 4;
    this.recent.set(who, take);
    const rate = [.91, 1, 1.12][pace] * (wolf ? 1.32 : beast ? .79 : 1) * (.96 + .08 * Math.random());
    const gain = [.115, .155, .21][pace] * (beast ? .65 : 1) * (.9 + .18 * Math.random());
    playClip(audio, input, buffer, start, (row * 4 + take) * slot, beast ? .11 : slot, rate, gain);
    // 蹄爪有前後兩次輕重不一的落點，靴子則保留鞋底的摩擦尾巴。
    if (beast) playClip(audio, input, buffer, start + .055 + Math.random() * .028,
      ((wolf ? 1 : 3) * 4 + (take + 2) % 4) * slot, .09, rate * 1.35, gain * .93);
    return true;
  }
}
