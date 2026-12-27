// 備用的音效：事先做好的音效包（blows/）沒載到時才用。用共用 synth 的格式寫，載入時才算；聲音比較薄，但該響的地方都會響。
// 正式 Demo 的 sfx/*.json 之外，HEAVY 是整合版自己加的重擊：石板裂開、重步、重劍破風、拖劍、霜碎、兩劍相撞、四招連擊。全部原創。
import { check, renderEffect } from '../../../shared/audio/synth/synth.mjs';
import { context } from './context.mjs';

// 規則事件與招式用到的音效。檔名是 sfx/<名稱>.json，id 是 f093-<名稱>
export const SFX = [
  'echo', 'scatter', 'sweep', 'embrace', 'bind', 'unbind', 'shadow', 'bare', 'refuse', 'wing', 'salute', 'petal', 'dash', 'roots',
  'rush', 'burst', 'beat', 'glint', 'strike', 'gust', 'swing', 'dodge', 'block', 'chop', 'strong', 'skill', 'skill-hit', 'link',
  'guard', 'parry', 'hurt', 'switch', 'dim', 'cut', 'root', 'sleep', 'wake', 'win', 'lose', 'step', 'step-last',
];
const HERE = new URL('./sfx/', import.meta.url),
  // 音效包裡才有的聲音，這裡用最像的頂著
  INSTEAD = { glass: 'frost', shatter: 'frost', dive: 'gust', finisher: 'slab' };

const envelope = ([attack, decay, sustain, release]) => ({ attack, decay, sustain, release });
const noise = (start, duration, gain, type, from, to, q, env) => ({
  source: 'noise', start, duration, frequency: { from: 1000, to: 1000, curve: 'linear' }, gain, envelope: envelope(env),
  filter: { type, from, to, q },
});
const tone = (waveform, start, duration, gain, from, to, env, cutoff = 9000) => ({
  source: 'oscillator', waveform, start, duration, frequency: { from, to, curve: 'exponential' }, gain, envelope: envelope(env),
  filter: { type: 'lowpass', from: cutoff, to: cutoff, q: 0.7 },
});
const effect = (id, title, duration, layers) => ({
  schemaVersion: 1,
  id: 'f093-' + id,
  title,
  purpose: title, original: true,
  duration,
  gain: 1, stackable: true,
  layers,
});

export const HEAVY = {
  // 低音下沉、石頭碎開兩聲、碎石落地
  slab: effect('slab', '石板裂開', 0.9, [
    tone('sine', 0, 0.6, 0.62, 82, 27, [0.004, 0.3, 0.12, 0.1]),
    tone('triangle', 0, 0.16, 0.2, 150, 48, [0.002, 0.1, 0.05, 0.04], 700),
    noise(0, 0.42, 0.5, 'lowpass', 620, 90, 0.8, [0.003, 0.24, 0.1, 0.1]),
    noise(0, 0.07, 0.42, 'bandpass', 2600, 1100, 1.1, [0.001, 0.05, 0.05, 0.01]),
    noise(0.055, 0.06, 0.3, 'bandpass', 1900, 800, 1.3, [0.001, 0.045, 0.05, 0.01]),
    noise(0.2, 0.05, 0.1, 'bandpass', 3100, 2400, 3, [0.001, 0.03, 0.05, 0.01]),
    noise(0.31, 0.05, 0.08, 'bandpass', 2500, 2000, 3, [0.001, 0.03, 0.05, 0.01]),
    noise(0.46, 0.05, 0.05, 'bandpass', 3400, 2700, 3, [0.001, 0.03, 0.05, 0.01]),
  ]),
  thud: effect('thud', '重步', 0.3, [
    tone('sine', 0, 0.2, 0.55, 92, 36, [0.003, 0.13, 0.08, 0.05]),
    noise(0, 0.1, 0.3, 'lowpass', 420, 110, 0.8, [0.002, 0.07, 0.05, 0.03]),
    noise(0.012, 0.03, 0.1, 'bandpass', 2300, 1700, 2, [0.001, 0.02, 0.05, 0.01]),
  ]),
  heavy: effect('heavy', '重劍破風', 0.5, [
    noise(0, 0.15, 0.42, 'bandpass', 190, 760, 0.8, [0.05, 0.08, 0.3, 0.03]),
    noise(0.1, 0.3, 0.48, 'bandpass', 720, 150, 0.8, [0.02, 0.2, 0.12, 0.06]),
    tone('sine', 0.06, 0.24, 0.3, 74, 40, [0.03, 0.15, 0.1, 0.06]),
  ]),
  drag: effect('drag', '劍尖刮過石板', 0.8, [
    noise(0, 0.66, 0.2, 'bandpass', 2300, 3300, 6, [0.08, 0.3, 0.55, 0.1]),
    noise(0, 0.66, 0.12, 'bandpass', 5200, 4300, 8, [0.12, 0.3, 0.4, 0.1]),
    noise(0, 0.5, 0.12, 'lowpass', 300, 180, 0.8, [0.06, 0.2, 0.4, 0.1]),
  ]),
  // 彈反：先是一記悶的撞擊，接著鋼被敲響、慢慢散掉。幾個泛音不成整數倍，才像金屬
  clang: effect('clang', '兩劍相撞', 1, [
    tone('sine', 0, 0.2, 0.6, 150, 48, [0.001, 0.13, 0.06, 0.05]),
    noise(0, 0.03, 0.55, 'highpass', 4800, 3600, 0.8, [0.001, 0.02, 0.05, 0.005]),
    noise(0, 0.08, 0.42, 'bandpass', 1750, 880, 1.1, [0.001, 0.055, 0.05, 0.02]),
    tone('triangle', 0, 0.86, 0.24, 1180, 1172, [0.001, 0.7, 0.02, 0.13], 12000),
    tone('sine', 0, 0.8, 0.2, 1873, 1866, [0.001, 0.62, 0.02, 0.12], 12000),
    tone('sine', 0.002, 0.6, 0.15, 2964, 2955, [0.001, 0.46, 0.02, 0.1], 12000),
    tone('sine', 0.003, 0.4, 0.1, 4418, 4406, [0.001, 0.3, 0.02, 0.07], 12000),
    tone('sine', 0.004, 0.26, 0.06, 6152, 6140, [0.001, 0.18, 0.02, 0.05], 12000),
  ]),
  frost: effect('frost', '霜碎', 0.5, [
    noise(0, 0.12, 0.26, 'highpass', 4200, 7600, 0.8, [0.001, 0.09, 0.05, 0.03]),
    tone('triangle', 0.01, 0.16, 0.12, 3150, 3020, [0.001, 0.12, 0.04, 0.04]),
    tone('triangle', 0.05, 0.16, 0.1, 4230, 4100, [0.001, 0.12, 0.04, 0.04]),
    tone('triangle', 0.11, 0.2, 0.08, 5270, 5120, [0.001, 0.15, 0.04, 0.05]),
    tone('triangle', 0.19, 0.18, 0.05, 3700, 3600, [0.001, 0.13, 0.04, 0.05]),
  ]),
  /* ---------- 四招連擊（層主 2026-12-25：每一劍都要聽得到、要有威壓） ---------- */
  // 很短、很乾：每秒八、九劍也聽得出是一劍一劍的
  flit: effect('flit', '快斬', 0.2, [
    noise(0, 0.075, 0.5, 'bandpass', 5200, 1500, 1.2, [0.001, 0.05, 0.08, 0.02]),
    noise(0, 0.02, 0.4, 'highpass', 6200, 5200, 0.8, [0.001, 0.014, 0.05, 0.004]),
    tone('triangle', 0, 0.08, 0.26, 420, 90, [0.001, 0.05, 0.06, 0.02], 2400),
  ]),
  // 拔刀：先是一線尖銳的風，鋼的餘音拖在後面
  iai: effect('iai', '拔刀斬', 1.4, [
    noise(0, 0.16, 0.62, 'bandpass', 7800, 1300, 0.9, [0.001, 0.1, 0.12, 0.05]),
    noise(0.01, 0.5, 0.16, 'highpass', 5200, 8800, 0.8, [0.002, 0.34, 0.06, 0.12]),
    tone('sine', 0, 0.26, 0.6, 128, 38, [0.001, 0.18, 0.06, 0.06]),
    tone('sine', 0.004, 1.15, 0.15, 2612, 2598, [0.002, 0.95, 0.02, 0.2], 12000),
    tone('sine', 0.006, 0.9, 0.09, 4170, 4158, [0.002, 0.7, 0.02, 0.15], 12000),
  ]),
  // 收鞘：先滑進去，最後喀的一聲
  sheath: effect('sheath', '收劍入鞘', 0.7, [
    noise(0, 0.3, 0.16, 'bandpass', 1500, 4200, 3, [0.05, 0.12, 0.5, 0.05]),
    noise(0.31, 0.02, 0.6, 'bandpass', 3300, 2500, 1.4, [0.001, 0.014, 0.05, 0.004]),
    tone('triangle', 0.31, 0.3, 0.22, 1710, 1698, [0.001, 0.22, 0.03, 0.06], 9000),
    tone('sine', 0.31, 0.1, 0.34, 190, 90, [0.001, 0.06, 0.05, 0.03]),
  ]),
  heart: effect('heart', '心跳', 0.6, [
    tone('sine', 0, 0.17, 0.95, 62, 36, [0.008, 0.11, 0.12, 0.05]),
    noise(0, 0.06, 0.14, 'lowpass', 180, 90, 0.8, [0.004, 0.04, 0.08, 0.02]),
    tone('sine', 0.21, 0.2, 0.66, 54, 33, [0.008, 0.13, 0.1, 0.06]),
  ]),
  // 壓迫感：越來越近的低鳴，最後半拍最滿
  riser: effect('riser', '蓄力', 1.6, [
    tone('triangle', 0, 1.5, 0.34, 46, 104, [1.25, 0.12, 0.7, 0.1], 520),
    tone('sine', 0, 1.5, 0.4, 34, 58, [1.1, 0.2, 0.8, 0.1]),
    noise(0, 1.5, 0.3, 'bandpass', 160, 1900, 1.1, [1.3, 0.1, 0.6, 0.08]),
  ]),
  rumble: effect('rumble', '地鳴', 2.2, [
    noise(0, 1.55, 0.8, 'lowpass', 74, 128, 0.9, [0.5, 0.5, 0.6, 0.6]),
    tone('sine', 0, 1.55, 0.5, 33, 29, [0.4, 0.5, 0.65, 0.6]),
    noise(0.3, 1.4, 0.07, 'bandpass', 900, 640, 2, [0.4, 0.4, 0.4, 0.4]),
  ]),
  // 砸穿地面：先是一記重擊，低音往下沉兩秒，石頭一路滾遠
  boom: effect('boom', '天墜', 3, [
    tone('sine', 0, 1.9, 1, 92, 22, [0.002, 1.2, 0.12, 0.5]),
    tone('triangle', 0, 0.34, 0.5, 210, 34, [0.001, 0.22, 0.06, 0.08], 900),
    noise(0, 0.05, 0.8, 'highpass', 3000, 1800, 0.8, [0.001, 0.035, 0.05, 0.01]),
    noise(0, 1.5, 0.85, 'lowpass', 1500, 60, 0.8, [0.002, 0.9, 0.12, 0.4]),
    noise(0.14, 0.3, 0.3, 'bandpass', 760, 240, 0.9, [0.01, 0.2, 0.08, 0.08]),
    noise(0.3, 0.09, 0.26, 'bandpass', 2100, 900, 1.4, [0.001, 0.06, 0.05, 0.02]),
    noise(0.44, 0.08, 0.2, 'bandpass', 1500, 700, 1.4, [0.001, 0.055, 0.05, 0.02]),
    noise(0.61, 0.08, 0.16, 'bandpass', 2400, 1100, 1.6, [0.001, 0.055, 0.05, 0.02]),
    noise(0.85, 0.08, 0.12, 'bandpass', 1700, 800, 1.6, [0.001, 0.055, 0.05, 0.02]),
    noise(1.15, 0.08, 0.08, 'bandpass', 2000, 900, 1.8, [0.001, 0.055, 0.05, 0.02]),
    noise(0.2, 1.7, 0.24, 'lowpass', 240, 70, 0.8, [0.2, 0.9, 0.35, 1]),
  ]),
};

// 一次最多 n 個請求：共用驗收腳本的本機伺服器連線佇列只有 5，一次發 40 多個會被重置
async function pool(list, n, fn) {
  const out = [];
  let i = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < list.length) {
        const k = i++;
        out[k] = await fn(list[k]);
      }
    }),
  );
  return out;
}

// 回傳的格式和 sound.mjs 的 loadPack 一樣
export async function loadSynth(onError = () => {}) {
  const set = {},
    keep = (name, data) => {
      const bad = check(data);
      if (bad.length) return onError(`${data.id}: ${bad[0]}`);
      const { samples, sampleRate } = renderEffect(data);
      let buffer = null;
      set[name] = {
        takes: [
          {
            at: 0, len: samples.length / sampleRate,
            // 真的要放的時候才跟聲音裝置要
            get buffer() {
              if (!buffer) (buffer = context().createBuffer(1, samples.length, sampleRate)).copyToChannel(samples, 0);
              return buffer;
            },
          },
        ],
      };
    };
  const files = await pool(SFX, 3, async n => {
    const r = await fetch(new URL(n + '.json', HERE));
    if (!r.ok) throw new Error(`${r.status} ${n}.json`);
    return [n, await r.json()];
  }).catch(e => {
    onError(String(e.message || e));
    return [];
  });
  for (const [name, data] of [...files, ...Object.entries(HEAVY)]) keep(name, data);
  for (const [name, like] of Object.entries(INSTEAD)) if (set[like]) set[name] = set[like];
  return set;
}
