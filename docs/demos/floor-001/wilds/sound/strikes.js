import { FEEL } from '../fight/feel.js';

// 狗頭人在戰鬥資料裡仍叫 metal；只有真砍中才換木棒聲，彈刀照舊。
export function strike(audio, input, bank, start, detail) {
  const { surface, index, ratio, weight, gain, last } = detail;
  const row = ['fur', 'shell', 'metal'].indexOf(surface);
  if (!bank || row < 0) return false;
  const force = gain * (last ? .66 : .87) * (detail.secondary ? .19 : 1);
  const source = audio.createBufferSource(), level = audio.createGain();
  source.buffer = bank.buffer;
  // 最後一下已有留白，避免再把起音拉得太慢，只下沉一部分。
  const rate = last ? Math.sqrt(ratio) : ratio;
  source.playbackRate.value = rate;
  source.connect(level).connect(input);
  const release = start + (FEEL.stops[weight] ?? FEEL.stops.basic) - (last ? FEEL.sound.hush : .01);
  const end = Math.min(start + .46 / rate, release + (last ? .32 : weight === 'skill' ? .22 : .14));
  level.gain.value = force;
  level.gain.setValueAtTime(force, release);
  level.gain.linearRampToValueAtTime(force * .22, release + (end - release) * .55);
  level.gain.linearRampToValueAtTime(0, end);
  source.start(start, bank.lead + (3 * row + index) * .46);
  source.stop(end);
  return true;
}
