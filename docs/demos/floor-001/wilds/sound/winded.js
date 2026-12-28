// 玩家開聲後才抓一份單聲道 MP3。解碼失敗或還沒到就略過，不補播過期的喘聲。
// Safari 舊版 decodeAudioData 只有 callback；用同一個 AudioContext 解碼、重採樣。
export async function loadBreaths(audio) {
  try {
    const response = await fetch(new URL('./winded.mp3', import.meta.url));
    if (!response.ok) return null;
    const data = await response.arrayBuffer();
    const buffer = await new Promise((resolve, reject) => {
      audio.decodeAudioData(data, resolve, reject)?.catch(reject);
    });
    // 有的解碼器保留 MP3 前導靜音。找第一口的起點，避免整排都晚半拍。
    const samples = buffer.getChannelData(0);
    const first = samples.findIndex(value => Math.abs(value) > .025);
    if (first < 0 || first > buffer.sampleRate * .12 || buffer.duration < 7.82) return null;
    return { buffer, lead: Math.max(0, first / buffer.sampleRate - .0107) };
  } catch {
    return null;
  }
}

export function exhale(audio, bank, note, input) {
  if (!bank || !note) return;
  const { currentTime: now } = audio;
  const { offset, rate, seconds } = note;
  const source = audio.createBufferSource();
  const level = audio.createGain();
  source.buffer = bank.buffer;
  source.playbackRate.value = rate;
  source.connect(level).connect(input);
  const end = now + seconds;
  level.gain.setValueAtTime(0, now);
  level.gain.linearRampToValueAtTime(.79, now + .006);
  level.gain.setValueAtTime(.79, end - Math.min(.055, seconds * .36));
  level.gain.linearRampToValueAtTime(0, end);
  source.start(now, bank.lead + offset);
  source.stop(end);
  return () => {
    const t = audio.currentTime;
    if (t >= end - .025) return;
    level.gain.cancelScheduledValues(t);
    level.gain.setTargetAtTime(0, t, .005);
    source.stop(t + .025);
  };
}
