// 複合瞬態先在同一張單聲道緩衝裡合成。用既有噪音當氣流，重播只變速、變包絡。
// 以噪音緩衝為鍵，跟著音場一起釋放。
const cache = new WeakMap();
const rate = 24000;
const tau = 2 * Math.PI;

export function contactBuffer(context, noise, render) {
  if (!cache.has(noise)) cache.set(noise, new Map());
  const bank = cache.get(noise);
  if (!bank.has(render)) {
    const clip = context.createBuffer(1, rate * .4, rate);
    render(clip.getChannelData(0), noise.getChannelData(0));
    bank.set(render, clip);
  }
  return bank.get(render);
}

// 刀尖帶起的高頻很快被吃掉；進肉後一束束拉斷，沒有第二次落地的拍點。
export const slices = [0, 1, 2].map(index => (out, air) => {
  let edge = 0, grain = index;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    edge += tau / rate * (2740 + 1930 * Math.exp(-t * 33) + 130 * Math.sin(grain));
    grain += tau / rate * (43 + 147 * Math.exp(-t * 21));
    const steel = (.25 * Math.sin(edge) + .12 * Math.sin(edge * 1.59)) * Math.exp(-t * 21);
    const tear = Math.max(0, Math.sin(grain + .46 * Math.sin(grain * .63)));
    out[i] = steel + air[i + index * 4100] * (.47 + 1.22 * tear ** 3) + .36 * tear * Math.sin(grain * 4.7);
  }
  // 零碎的濕裂聲夾在刃擦尾端，大小和出現時間都隨刀變。
  for (let j = 0; j < 17; j++) {
    const at = Math.floor(rate * (.059 + .006 * j + .004 * Math.abs(air[100 * index + j])));
    const f = 550 + 1150 * Math.abs(air[at]);
    for (let n = 0; n < 300; n++) {
      const t = n / rate;
      out[at + n] += .67 * Math.sin(tau * t * f * (1 - 36 * t)) * Math.exp(-t * 430);
    }
  }
});

// 胸腔受壓先漏氣，喉頭才合起。每個聲門脈衝激發兩個口腔共鳴，末尾閉口。
export function winded(out, air) {
  let age = 0, period = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    const u = Math.max(0, (t - .065) / .27);
    if (age >= period) {
      age = 0;
      period = (1 + .19 * air[i]) / (124 + 49 * Math.sin(.54 + 3.8 * u));
    }
    const throat = Math.sin(tau * age * (690 - 355 * u)) * Math.exp(-age * 470)
      + .44 * Math.sin(tau * age * (1270 - 175 * u)) * Math.exp(-age * 620);
    const voiced = Math.min(1, 9 * u, Math.max(0, (1 - u) * 3));
    out[i] = air[i] * (Math.max(.32 - .11 * voiced, 1 - 9 * t)) + .35 * voiced * throat;
    age += 1 / rate;
  }
}

// 衰減的弦振動用前兩個樣本遞推，避免第一下交手時計算數萬次三角函數。
function ring(out, at, hz, strength, decay) {
  const angle = tau * hz / rate;
  const r = Math.exp(-decay / rate);
  const a = 2 * r * Math.cos(angle), b = r * r;
  let previous = 0, current = strength * r * Math.sin(angle);
  for (let i = at + 1; i < out.length; i++) {
    out[i] += current;
    const next = a * current - b * previous;
    previous = current;
    current = next;
  }
}

// 刃背被夾住時很快止振；滑脫的一刻自由振動，留下不成和弦的金屬泛音。
export function deflect(out, air) {
  const modes = [[684, .2, 29], [1117, .17, 21], [1146, .13, 17],
    [1841, .13, 22], [2662, .11, 29], [3217, .09, 18], [4850, .065, 34]];
  const release = .104;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate, free = t - release;
    const scrape = .18 + .17 * Math.sin(tau * t * (54 + 260 * t));
    out[i] = air[i] * (free < 0 ? .84 * Math.exp(-t * 99) + scrape : .45 * Math.exp(-free * 28));
  }
  for (const [hz, strength, decay] of modes) {
    ring(out, 0, hz * .83, strength, 68);
    ring(out, Math.round(release * rate), hz, strength, decay);
  }
}
