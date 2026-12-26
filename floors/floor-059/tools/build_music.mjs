// Writes the music of floor 59 as scores for the shared synth (docs/shared/audio/synth, README there).
//   node floors/floor-059/tools/build_music.mjs
// Tunes are original. A bar is written "D5:2 B4:1 -:3": note, length in the unit of the part; "-" is a rest.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../../../docs/demos/floor-059/music/', import.meta.url));
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (n) => { const [, l, s, o] = /^([A-G])([#b]?)(\d)$/.exec(n); return STEP[l] + (s === '#' ? 1 : s === 'b' ? -1 : 0) + 12 * (+o + 1); };
/** "D5:2 B4:1" -> notes. unit: quarter notes for length 1. */
const line = (text, unit, vel = 0.7, accent = 0.1) => { let at = 0; const out = []; for (const w of text.trim().split(/\s+/)) { const [n, l] = w.split(':'), len = +l * unit; if (n !== '-') for (const q of n.split('+')) out.push([at, midi(q), len, at === 0 ? vel + accent : vel]); at += len; } return out; };
const bars = (text, unit, vel, accent) => text.split('|').map((b) => (b.trim() === '' ? null : line(b, unit, vel, accent)));
const rest = (n) => Array(n).fill(null), times = (n, list) => Array.from({ length: n }, () => list).flat();
const shift = (list, by, vel = 1) => list.map((b) => b?.map(([a, m, l, v]) => [a, m + by, l, +(v * vel).toFixed(3)]) ?? null);

function score({ id, title, bpm, sig, parts, instruments, description }) {
  const count = parts[0].bars.length, patterns = {}, names = new Map(), range = {};
  const voices = parts.map(({ instrument, pan, bars: list }) => {
    if (list.length !== count) throw new Error(`${id}/${instrument}: ${list.length} bars, not ${count}`);
    return { instrument, ...(pan === undefined ? {} : { pan }), sequence: list.map((b) => {
      if (!b?.length) return null;
      const k = JSON.stringify(b); if (!names.has(k)) { names.set(k, `p${names.size + 1}`); patterns[names.get(k)] = b; }
      const r = range[instrument] ??= [127, 0]; for (const n of b) { r[0] = Math.min(r[0], n[1]); r[1] = Math.max(r[1], n[1]); }
      return names.get(k);
    }) };
  });
  const inst = Object.fromEntries(Object.entries(instruments).map(([n, [waveform, gain, attack, decay, sustain, release, filterHz]]) => [n, { waveform, range: range[n], gain, envelope: { attack, decay, sustain, release }, filterHz }]));
  const data = { schemaVersion: 1, id, title, original: true, license: 'CC-BY-SA-4.0', description, bpm, timeSignature: sig, bars: count, loop: { startBeat: 0, endBeat: count * sig[0] * 4 / sig[1] }, instruments: inst, patterns, voices };
  writeFileSync(`${OUT}${id}.json`, JSON.stringify(data).replace(/("p\d+":)/g, '\n$1').replace(/(\{"instrument")/g, '\n$1') + '\n');
}

// ── Danac: 6/8, G major, 98 ────────────────────────────────────────────
{
  const G = { G: [43, 50, 55, 59, 62, 59], D: [42, 50, 57, 62, 66, 62], Em: [40, 52, 55, 59, 64, 59], C: [48, 52, 55, 60, 64, 60], Am: [45, 52, 57, 60, 64, 60], B: [47, 54, 59, 63, 66, 63] };
  const PAD = { G: [55, 59], D: [54, 57], Em: [55, 59], C: [55, 60], Am: [57, 60], B: [54, 59] };
  const intro = 'G G C G Em C D D', A = 'G D Em C G C Am D G D Em C G D G G', B = 'C G Am Em C G D D', C = 'Em C G D Em C Am B Em D C G Am C D D';
  const pick = (names, v = 0.62) => names.split(' ').map((c) => G[c].map((m, i) => [i * 0.5, m, 0.5, i === 0 ? v + 0.2 : i === 3 ? v + 0.06 : v - 0.08]));
  const pad = (names, v = 0.6) => names.split(' ').map((c) => PAD[c].map((m) => [0, m, 3, v]));
  const tune = bars(`D5:2 B4:1 G4:2 A4:1 | A4:3 F#4:2 A4:1 | B4:2 G4:1 E4:2 G4:1 | E4:3 G4:3 | D5:2 B4:1 D5:2 E5:1 | G5:3 E5:2 D5:1 | C5:2 B4:1 A4:2 B4:1 | A4:5 -:1 |
    D5:2 B4:1 G4:2 A4:1 | A4:3 D5:2 C5:1 | B4:2 E5:1 D5:2 B4:1 | G4:3 C5:2 B4:1 | B4:2 D5:1 G5:2 F#5:1 | E5:1 D5:2 A4:2 B4:1 | G4:6 | -:6`, 0.5, 0.66);
  const bridge = bars('E5:3 G5:2 E5:1 | D5:3 B4:3 | C5:2 D5:1 E5:2 C5:1 | B4:6 | E5:3 G5:2 A5:1 | G5:3 D5:3 | F#5:2 E5:1 D5:2 A4:1 | D5:5 -:1', 0.5, 0.66);
  const minor = bars(`E4:4 G4:2 | G4:3 E4:3 | D4:4 G4:2 | F#4:6 | E4:3 B4:3 | C5:4 B4:2 | A4:3 C5:3 | B4:6 | G4:4 F#4:2 | F#4:3 A4:3 | G4:4 E4:2 | D4:6 | E4:3 A4:3 | G4:3 C5:3 | A4:4 B4:2 | A4:6`, 0.5, 0.62);
  // The viola answers where the flute holds its breath
  const answer = bars(`B3:6 | A3:6 | G3:6 | G3:3 E4:3 | G3:6 | C4:3 E4:3 | E4:3 C4:3 | F#4:2 E4:1 D4:3 | B3:6 | F#3:3 A3:3 | G3:6 | E4:3 G3:3 | D4:3 B3:3 | A3:6 | B3:2 C4:1 D4:2 E4:1 | D4:3 B3:3`, 0.5, 0.55);
  const beat = [[0, 40, 0.4, 0.8], [1, 40, 0.3, 0.3], [1.5, 40, 0.4, 0.55], [2.5, 40, 0.3, 0.35]], fill = [...beat, [2, 40, 0.3, 0.4]], drum = (n) => Array.from({ length: n }, (_, i) => (i % 8 === 7 ? fill : beat));
  score({
    id: 'danac-town', title: '丹納克風車街', bpm: 98, sig: [6, 8], description: 'audio.md 第 1 節：木吉他分解和弦、木長笛主旋律、中提琴呼應，中段轉 E 小調由手風琴接手',
    instruments: { guitar: ['triangle', 0.3, 0.004, 0.42, 0.06, 0.35, 2600], flute: ['sine', 0.24, 0.07, 0.12, 0.8, 0.22, 5000], breath: ['triangle', 0.05, 0.09, 0.1, 0.7, 0.2, 2400], viola: ['sawtooth', 0.075, 0.16, 0.2, 0.75, 0.35, 1100], accordion: ['square', 0.05, 0.12, 0.15, 0.8, 0.25, 1500], pad: ['sawtooth', 0.032, 0.5, 0.3, 0.8, 0.7, 700], bodhran: ['noise', 0.5, 0.003, 0.09, 0, 0.05, 210] },
    parts: [
      { instrument: 'guitar', pan: -0.25, bars: [...pick(intro), ...pick(A), ...pick(B), ...pick(C, 0.52), ...pick(A)] },
      { instrument: 'flute', pan: 0.15, bars: [...rest(8), ...tune, ...bridge, ...rest(16), ...tune] },
      { instrument: 'breath', pan: 0.2, bars: [...rest(8), ...shift(tune, 12), ...shift(bridge, 12), ...rest(16), ...shift(tune, 12)] },
      { instrument: 'viola', pan: 0.35, bars: [...rest(16), ...answer.slice(8), ...rest(8), ...shift(minor, -12, 0.8), ...answer] },
      { instrument: 'accordion', pan: -0.1, bars: [...rest(32), ...minor, ...rest(16)] },
      { instrument: 'pad', bars: [...rest(8), ...pad(A), ...pad(B), ...pad(C, 0.9), ...pad(A)] },
      { instrument: 'bodhran', bars: [...rest(8), ...drum(24), ...rest(8), ...drum(8), ...drum(16)] }
    ]
  });
}

// ── The plateau under the elm: 4/4, D major, 68, much of it silent ─────
{
  const piano = bars(`D4:1 A4:1 F#5:2 | D5:3 -:1 | B3:1 F#4:1 D5:2 | | A4:1 D5:1 E5:2 | B4:3 -:1 | G4:1 B4:1 E5:2 | |
    F#5:1.5 E5:0.5 D5:2 | B4:2 D5:2 | A4:1 F#4:1 D4:2 | | G4:1 B4:1 D5:1 G5:1 | F#5:3 -:1 | E5:1 D5:1 B4:2 | A4:2 -:2 |
    D4:1 A4:1 F#5:2 | A5:1 G5:1 D5:2 | B4:1 D5:1 F#5:2 | | B4:2 D5:2 | C#5:1 E5:3 | D5:4 | `, 1, 0.55, 0.06);
  const cello = bars('D3:4 | G2:4 | B2:4 | A2:4 | D3:4 | G2:4 | E3:4 | A2:4 | B2:4 | G2:4 | D3:4 | | G2:4 | D3:4 | E3:4 | A2:2 C#3:2 | D3:4 | G2:4 | B2:4 | A2:4 | G2:4 | A2:4 | D3:4 | ', 1, 0.6, 0);
  const low = bars('D3:4 | G3:4 | B2:4 | | D3:4 | G3:4 | E3:4 | | B2:4 | G3:4 | D3:4 | | G3:4 | D3:4 | E3:4 | A3:4 | D3:4 | G3:4 | B2:4 | | G3:4 | A3:4 | D3+A3:4 | ', 1, 0.36, 0);
  score({
    id: 'danac-plateau', title: '靜憩古樹坡', bpm: 68, sig: [4, 4], description: 'audio.md 第 2 節：極簡鋼琴與單把大提琴，留白讓風聲主導',
    instruments: { piano: ['triangle', 0.34, 0.005, 1.5, 0.05, 1.2, 2300], air: ['sine', 0.1, 0.004, 0.9, 0.02, 0.9, 5000], cello: ['sawtooth', 0.1, 0.55, 0.4, 0.8, 0.9, 520] },
    parts: [{ instrument: 'piano', pan: -0.1, bars: piano.map((b, i) => (b || low[i] ? [...(b ?? []), ...(low[i] ?? [])] : null)) }, { instrument: 'air', pan: 0.2, bars: shift(piano, 12) }, { instrument: 'cello', pan: 0.15, bars: cello }]
  });
}

// ── The canyon: 4/4, D minor, 84, low strings that tremble ─────────────
{
  const base = bars('D2:4 | D2:4 | Bb1:4 | C2:4 | D2:4 | F2:4 | G2:4 | A1:4 | Bb1:4 | C2:4 | D2:4 | D2:4 | G2:4 | F2:4 | E2:4 | A1:4', 1, 0.8, 0);
  const shake = bars('D3+A3 | D3+A3 | D3+Bb3 | E3+G3 | D3+A3 | F3+A3 | D3+G3 | E3+A3 | D3+F3 | E3+G3 | D3+A3 | D3+F3 | D3+Bb3 | C3+A3 | E3+G3 | C#3+A3'.replaceAll(/([^|]+)/g, (q) => ` ${q.trim()}:1 `), 1, 0.5).map((b) => Array.from({ length: 16 }, (_, i) => b.map(([, m]) => [i * 0.25, m, 0.2, +(0.32 + 0.3 * Math.sin(Math.PI * i / 15) + (i % 4 ? 0 : 0.12)).toFixed(2)])).flat());
  const call = bars('- : 4 | -:4 | D4:3 F4:1 | E4:4 | -:4 | A4:3 G4:1 | Bb4:2 A4:2 | A4:4 | -:4 | -:4 | F4:3 E4:1 | D4:4 | G4:2 Bb4:2 | A4:2 F4:2 | G4:1 F4:1 E4:2 | E4:4'.replaceAll(' : ', ':'), 1, 0.6, 0.06);
  const whistle = bars('A5:4 | | | | D6:4 | | | | A5:4 | | | | Bb5:4 | | | A5:4', 1, 0.5, 0), pulse = [[0, 38, 0.6, 0.9], [1.5, 38, 0.4, 0.4], [2, 38, 0.5, 0.6]];
  score({
    id: 'danac-canyon', title: '剪風峽谷', bpm: 84, sig: [4, 4], description: 'audio.md 第 2 節：低音大提琴急促的碎弓，加上風穿過岩縫的哨音',
    instruments: { bass: ['sawtooth', 0.2, 0.3, 0.4, 0.8, 0.5, 260], shake: ['sawtooth', 0.075, 0.02, 0.06, 0.6, 0.05, 900], horn: ['triangle', 0.2, 0.18, 0.3, 0.75, 0.6, 1400], whistle: ['sine', 0.035, 1.2, 0.6, 0.7, 1.5, 6000], drum: ['sine', 0.4, 0.004, 0.3, 0.03, 0.2, 400] },
    parts: [{ instrument: 'bass', bars: [...base, ...base] }, { instrument: 'shake', pan: -0.25, bars: [...shake, ...shake] }, { instrument: 'horn', pan: 0.15, bars: [...rest(16), ...call] }, { instrument: 'whistle', pan: 0.4, bars: [...whistle, ...whistle] }, { instrument: 'drum', bars: [...rest(8), ...times(24, [pulse])] }]
  });
}

// ── The spire: two scores that run together. Wind brings up the first and hides the second ──
{
  const base = bars('D2+A2:4 | D2+A2:4 | D2+A2:4 | D2+Bb2:4 | D2+A2:4 | D2+A2:4 | C2+G2:4 | C2+A2:4 | D2+A2:4 | D2+A2:4 | Bb1+F2:4 | Bb1+G2:4 | D2+A2:4 | D2+F2:4 | D2+G2:4 | D2+A2:4', 1, 0.7, 0);
  const pulse = [[0, 26, 3, 0.9], [2.5, 26, 1.5, 0.45]], chain = [[0.5, 60, 0.08, 0.5], [0.75, 60, 0.08, 0.3], [1, 60, 0.08, 0.4], [1.5, 60, 0.08, 0.22]], hit = (b, v) => [[b, 66, 1, v], [b, 73, 1, v * 0.7], [b, 80, 1, v * 0.4]];
  score({
    id: 'spire-low', title: '風脊迷宮塔・風洞', bpm: 60, sig: [4, 4], description: 'audio.md 第 3 節：冷鋼風洞的低鳴、鐵鍊與遠方風閘的撞擊',
    instruments: { drone: ['sawtooth', 0.14, 1.4, 0.6, 0.85, 1.8, 190], hum: ['sine', 0.34, 0.6, 0.8, 0.6, 1.2, 400], chain: ['noise', 0.09, 0.002, 0.05, 0, 0.04, 5200], gate: ['square', 0.03, 0.002, 0.7, 0, 0.3, 1700] },
    parts: [{ instrument: 'drone', bars: base }, { instrument: 'hum', bars: times(16, [pulse]) }, { instrument: 'chain', pan: 0.55, bars: [null, chain, null, null, null, null, chain, null, null, chain, null, null, null, null, chain, null] }, { instrument: 'gate', pan: -0.6, bars: [null, null, null, hit(2, 0.8), null, null, null, null, hit(1, 0.5), null, null, hit(3, 0.9), null, null, null, null] }]
  });
  const bell = bars('D5:4 | | A4:4 | | -:1 F5:3 | | E5:4 | | D5:2 A5:2 | | C5:4 | | Bb4:4 | | A4:4 | ', 1, 0.7, 0);
  score({
    id: 'spire-bell', title: '風脊迷宮塔・靜風', bpm: 60, sig: [4, 4], description: 'audio.md 第 3 節：無風處只剩清冷的單音鐘琴',
    instruments: { bell: ['sine', 0.3, 0.004, 3.2, 0, 0.3, 6000], second: ['sine', 0.12, 0.003, 2, 0, 0.3, 7000], third: ['sine', 0.07, 0.002, 1.1, 0, 0.2, 8000] },
    parts: [{ instrument: 'bell', pan: 0.1, bars: bell }, { instrument: 'second', pan: 0.15, bars: shift(bell, 12) }, { instrument: 'third', pan: 0.05, bars: shift(bell, 18) }]
  });
}

// ── The boss, first phase: 4/4, D minor, 138 ───────────────────────────
{
  const T = { Dm: [62, 65, 69], Bb: [58, 62, 65], C: [60, 64, 67], Gm: [55, 58, 62], A: [57, 61, 64], F: [57, 60, 65] }, ROOT = { Dm: 38, Bb: 34, C: 36, Gm: 43, A: 33, F: 41 };
  const RUN = [0, 0, 1, 0, 0, 2, 0, 1, 0, 0, 1, 0, 2, 1, 0, 1], STRESS = [0, 3, 6, 8, 11, 14];
  const intro = 'Dm Dm Dm A', A = 'Dm Dm Bb C Dm Dm Gm A', B = 'Bb F C Dm Bb Gm A A', turn = 'Dm Dm Dm A', all = [intro, A, A, B, turn].join(' ').split(' ');
  const strings = all.map((c) => RUN.map((k, i) => [i * 0.25, T[c][k], 0.22, STRESS.includes(i) ? 0.9 : 0.5]));
  const bass = all.map((c) => [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((t, i) => [t, ROOT[c] + (i === 7 ? 12 : 0), 0.42, i % 2 ? 0.6 : 0.9]));
  const theme = bars(`D5:1.5 E5:0.5 F5:1 A5:1 | G5:1 F5:0.5 E5:0.5 D5:2 | D5:1.5 F5:0.5 Bb5:2 | A5:1 G5:1 E5:2 | F5:1.5 G5:0.5 A5:1 D6:1 | C6:1 A5:1 F5:2 | G5:1 Bb5:1 A5:0.5 G5:0.5 F5:1 | E5:2 C#5:2`, 1, 0.7);
  const broad = bars('D5:3 F5:1 | C5:3 A4:1 | E5:2 G5:2 | F5:4 | F5:2 D5:2 | Bb4:2 D5:2 | C#5:2 E5:2 | A5:4', 1, 0.75);
  const kettle = [[0, 38, 0.6, 1], [1.5, 38, 0.4, 0.6], [2, 45, 0.5, 0.8], [3.5, 38, 0.4, 0.6]], roll = Array.from({ length: 8 }, (_, i) => [i * 0.5, i % 2 ? 45 : 38, 0.4, 0.5 + i * 0.06]), kettles = all.map((_, i) => (i % 8 === 3 ? roll : kettle));
  const skin = kettles.map((b) => b.map(([t, , l, v]) => [t, 40, 0.1, v])), forge = [[1, 86, 0.3, 0.7], [3, 86, 0.3, 0.9], [1, 93, 0.3, 0.45], [3, 93, 0.3, 0.6]];
  score({
    id: 'gale-boss', title: '斷風之律・順風調律', bpm: 138, sig: [4, 4], description: 'audio.md 第 4 節第一階段：十六分音符弦樂、定音鼓與打鐵聲。第二、三階段等戰鬥實作時再寫',
    instruments: { strings: ['sawtooth', 0.085, 0.006, 0.08, 0.45, 0.06, 2400], bass: ['sawtooth', 0.2, 0.006, 0.12, 0.55, 0.07, 480], violin: ['sawtooth', 0.1, 0.05, 0.12, 0.8, 0.16, 3000], brass: ['square', 0.05, 0.06, 0.15, 0.8, 0.2, 1400], kettle: ['sine', 0.5, 0.003, 0.24, 0.05, 0.16, 500], skin: ['noise', 0.16, 0.002, 0.06, 0, 0.04, 700], anvil: ['square', 0.022, 0.001, 0.22, 0, 0.1, 5200] },
    parts: [
      { instrument: 'strings', pan: -0.3, bars: strings }, { instrument: 'bass', bars: bass },
      { instrument: 'violin', pan: 0.25, bars: [...rest(4), ...theme, ...theme, ...shift(broad, 0), ...rest(4)] },
      { instrument: 'brass', pan: -0.1, bars: [...rest(12), ...shift(theme, -12), ...shift(broad, -12), ...rest(4)] },
      { instrument: 'kettle', bars: kettles }, { instrument: 'skin', bars: skin }, { instrument: 'anvil', pan: 0.4, bars: all.map((_, i) => (i < 4 && i % 2 === 0 ? null : forge)) }
    ]
  });
}
