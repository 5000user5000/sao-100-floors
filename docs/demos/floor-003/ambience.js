// SAO 100 Floors — Floor 003：環境音景（Web Audio 即時合成，無音檔；MIT）
// 對照 environment.yaml：樹冠風聲跟著風場、霧越濃高頻越悶、林下滴水、樹城木頭吱嘎、枯根之廳低鳴。
export function createAmbience(ac, out) {
  const buf = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate); { const d = buf.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = b * 6; } }
  const muffle = ac.createBiquadFilter(); muffle.type = 'lowpass'; muffle.frequency.value = 6000; muffle.connect(out);
  const layer = (type, f, Q) => { const s = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = buf; s.loop = true; bp.type = type; bp.frequency.value = f; bp.Q.value = Q; g.gain.value = 0; s.connect(bp).connect(g).connect(muffle); s.start(0, Math.random() * 3); return { bp, g }; };
  const wind = layer('lowpass', 420, 0.3), leaves = layer('bandpass', 2600, 0.7), rain = layer('highpass', 3200, 0.3), drone = layer('bandpass', 70, 5), gas = layer('bandpass', 900, 0.8);
  const to = (p, v, tc = 0.8) => p.setTargetAtTime(v, ac.currentTime, tc);
  function ping(f0, f1, dur, vol, type = 'sine', delay = 0) { const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain(), pan = ac.createStereoPanner?.(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); if (pan) { pan.pan.value = Math.random() * 1.6 - 0.8; g.connect(pan).connect(muffle); } else g.connect(muffle); o.start(t); o.stop(t + dur + 0.02); }
  const drip = (v) => { const f = 900 + Math.random() * 900; ping(f, f * 1.7, 0.07, v); };
  const bird = () => { const f = 1900 + Math.random() * 1300, n = 2 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) ping(f * (1 + (i % 2) * 0.16), f * 0.86, 0.12, 0.022, 'sine', i * 0.17); };
  const creak = (v) => { const f = 70 + Math.random() * 60; ping(f, f * 1.5, 0.5 + Math.random() * 0.4, v, 'sawtooth'); };
  const skitter = (v) => { const n = 5 + (Math.random() * 6 | 0), f = 2600 + Math.random() * 1400; for (let i = 0; i < n; i++) ping(f * (1 + Math.random() * 0.2), f * 0.8, 0.025, v, 'triangle', i * (0.035 + Math.random() * 0.02)); };
  const crackle = (v) => { for (let i = 0; i < 2; i++) ping(1200 + Math.random() * 2200, 500, 0.03, v * (0.5 + Math.random()), 'square', Math.random() * 0.2); };
  let next = 0;
  function update(now, { place, wind: w = 0, vis = 60, raining = false, mist = 0 }) { // place: town | forest | hall | cave | pass | camp
    if (now < next) return; next = now + 0.25; const cave = place === 'cave', hall = place === 'hall' || cave, open = place === 'pass' || place === 'camp', per = (sec) => Math.random() < 0.25 / sec;
    to(muffle.frequency, hall ? 2600 : 1400 + Math.min(1, vis / 80) * 6000); // 霧中聲音衰減
    to(wind.g.gain, hall ? 0.05 : 0.1 + w * 0.09); to(wind.bp.frequency, hall ? 160 : open ? 520 : 300 + w * 170); to(leaves.g.gain, hall ? 0 : open ? 0.012 : 0.02 + w * 0.05); to(rain.g.gain, raining && !hall ? 0.16 : 0); to(drone.g.gain, cave ? 0.22 : hall ? 0.5 : 0); to(gas.g.gain, mist > 0 ? 0.22 : 0, 0.4);
    if (cave) { if (per(2.2)) drip(0.045); if (per(5)) skitter(0.02); if (per(11)) creak(0.02); } else if (place === 'camp') { if (per(0.7)) crackle(0.03); if (per(9)) bird(); } else if (open) { if (per(16)) bird(); } else if (hall) { if (per(4)) drip(0.05); if (per(7)) creak(0.03); } else if (place === 'town') { if (per(6)) bird(); if (per(9)) creak(0.018); } else { if (per(raining ? 0.8 : 3)) drip(0.03); if (per(13) && vis > 30) bird(); }
  }
  return { update };
}
