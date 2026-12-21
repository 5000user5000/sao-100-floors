// 原創合成音訊格式：樂譜（track）與音效（effect）的校驗與離線渲染。
// 不依賴瀏覽器；瀏覽器端可依同一格式用 WebAudio 即時播放。

export const SAMPLE_RATE = 22050;
const finite = value => typeof value === "number" && Number.isFinite(value);
const TRACK_WAVES = new Set(["sine", "triangle", "sawtooth", "square", "noise"]);
const EFFECT_WAVES = new Set(["sine", "triangle", "sawtooth", "square"]);
const FILTERS = new Set(["lowpass", "highpass", "bandpass", "notch"]);
const CURVES = new Set(["linear", "exponential"]);
const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);

// 限制：拍號分子 1–32、取樣率 8000–48000 Hz，單次渲染最多 RENDER_BUDGET_SAMPLES 個取樣
// （約為 22050 Hz 下 10 分鐘），在配置 Float32Array 之前檢查。
export const MAX_NUMERATOR = 32;
export const MIN_SAMPLE_RATE = 8000;
export const MAX_SAMPLE_RATE = 48000;
export const RENDER_BUDGET_SAMPLES = SAMPLE_RATE * 600;

// track 與 effect 共用的輸出檔名規則：英數開頭，只含英數、底線、連字號，最長 64 字元。
// 不允許路徑分隔符與 "."，因此也排除 ".."。
const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
export function safeFileName(id) {
  if (typeof id !== "string" || !SAFE_ID.test(id)) return null;
  return `${id}.wav`;
}

function checkSampleRate(sampleRate) {
  if (!Number.isInteger(sampleRate) || sampleRate < MIN_SAMPLE_RATE || sampleRate > MAX_SAMPLE_RATE) {
    throw new RangeError(`sampleRate 必須為 ${MIN_SAMPLE_RATE}–${MAX_SAMPLE_RATE} 的整數`);
  }
}

function trackSeconds(track) {
  const beatsPerBar = track.timeSignature[0] * 4 / track.timeSignature[1];
  const noLoop = track.loop?.enabled === false;
  const beats = noLoop ? track.bars * beatsPerBar : track.loop.endBeat - track.loop.startBeat;
  return beats * 60 / track.bpm;
}

// 預估渲染總取樣數（不配置記憶體）。超過預算或非安全整數時丟出 RangeError。
export function estimateSamples(data, { sampleRate = SAMPLE_RATE } = {}) {
  checkSampleRate(sampleRate);
  const seconds = kindOf(data) === "track" ? trackSeconds(data) : data.duration;
  const total = Math.ceil(seconds * sampleRate);
  if (!Number.isSafeInteger(total) || total < 0) throw new RangeError("預估取樣數不是安全整數");
  if (total > RENDER_BUDGET_SAMPLES) {
    throw new RangeError(`預估 ${total} 個取樣，超過渲染預算 ${RENDER_BUDGET_SAMPLES}`);
  }
  return total;
}

export function kindOf(data) {
  if (data && Array.isArray(data.layers)) return "effect";
  if (data && Array.isArray(data.voices)) return "track";
  return null;
}

export function checkTrack(track) {
  const errors = [];
  const fail = message => errors.push(message);
  if (!isObject(track)) return ["樂譜必須是物件"];
  if (track.schemaVersion !== 1) fail("schemaVersion 必須為 1");
  for (const field of ["id", "title"]) {
    if (typeof track[field] !== "string" || track[field].length === 0) fail(`${field} 必須為非空字串`);
  }
  if (typeof track.id === "string" && !safeFileName(track.id)) fail("id 只能含英數、底線、連字號（英數開頭，最長 64 字）");
  if (track.original !== true) fail("original 必須為 true");
  if (!finite(track.bpm) || track.bpm < 30 || track.bpm > 240) fail("bpm 必須在 30–240");
  const sig = track.timeSignature;
  if (!Array.isArray(sig) || sig.length !== 2 || !Number.isInteger(sig[0]) || sig[0] < 1 || sig[0] > MAX_NUMERATOR ||
      ![2, 4, 8, 16].includes(sig[1])) {
    fail(`timeSignature 必須是有效拍號（分子 1–${MAX_NUMERATOR}，分母 2/4/8/16）`);
    return errors;
  }
  if (!Number.isInteger(track.bars) || track.bars < 1 || track.bars > 128) fail("bars 必須為 1–128 的整數");
  const beatsPerBar = sig[0] * 4 / sig[1];
  const loop = track.loop;
  if (loop?.enabled === false) {
    if (Object.hasOwn(loop, "startBeat") || Object.hasOwn(loop, "endBeat")) fail("不循環時只可設定 loop.enabled=false");
  } else if (!loop || !finite(loop.startBeat) || !finite(loop.endBeat) || loop.startBeat < 0 ||
      loop.endBeat <= loop.startBeat || loop.endBeat > track.bars * beatsPerBar + 1e-9 ||
      Math.abs(loop.startBeat / beatsPerBar - Math.round(loop.startBeat / beatsPerBar)) > 1e-9 ||
      Math.abs(loop.endBeat / beatsPerBar - Math.round(loop.endBeat / beatsPerBar)) > 1e-9) {
    fail("loop 必須位於曲目內，並落在小節邊界");
  }
  if (!isObject(track.instruments)) {
    fail("instruments 必須是物件");
    return errors;
  }
  const usable = new Map();
  for (const [name, inst] of Object.entries(track.instruments)) {
    if (!isObject(inst)) { fail(`instruments.${name} 必須是物件`); continue; }
    const rangeOk = Array.isArray(inst.range) && inst.range.length === 2 &&
      inst.range.every(v => Number.isInteger(v) && v >= 0 && v <= 127) && inst.range[0] <= inst.range[1];
    if (rangeOk) usable.set(name, inst);
    if (!TRACK_WAVES.has(inst.waveform)) fail(`樂器 ${name} waveform 無效`);
    if (!rangeOk) {
      fail(`樂器 ${name} range 必須是有效 MIDI 區間`);
    }
    if (!finite(inst.gain) || inst.gain < 0 || inst.gain > 1) fail(`樂器 ${name} gain 必須在 0–1`);
    if (!validEnvelope(inst.envelope)) fail(`樂器 ${name} envelope 無效`);
    if (!finite(inst.filterHz) || inst.filterHz <= 0) fail(`樂器 ${name} filterHz 必須大於 0`);
  }
  if (!isObject(track.patterns) || Object.keys(track.patterns).length === 0) {
    fail("patterns 必須含至少一個單小節模式");
    return errors;
  }
  for (const [name, notes] of Object.entries(track.patterns)) {
    if (!Array.isArray(notes)) { fail(`pattern ${name} 必須是音符陣列`); continue; }
    notes.forEach((note, i) => {
      if (!Array.isArray(note) || note.length !== 4 || note.some(v => !finite(v))) {
        fail(`pattern ${name} 音符 ${i} 格式必須為 [beat,pitch,duration,velocity]`);
        return;
      }
      const [beat, pitch, duration, velocity] = note;
      if (beat < 0 || duration <= 0 || beat + duration > beatsPerBar + 1e-9) fail(`pattern ${name} 音符 ${i} 超出 ${beatsPerBar} 拍小節`);
      if (!Number.isInteger(pitch) || pitch < 0 || pitch > 127) fail(`pattern ${name} 音符 ${i} MIDI 音高無效`);
      if (velocity < 0 || velocity > 1) fail(`pattern ${name} 音符 ${i} velocity 必須在 0–1`);
    });
  }
  if (!Array.isArray(track.voices) || track.voices.length === 0) {
    fail("voices 必須含至少一個聲部");
    return errors;
  }
  track.voices.forEach((voice, v) => {
    if (!isObject(voice)) { fail(`voices[${v}] 必須是物件`); return; }
    if (typeof voice.instrument !== "string" || !Object.hasOwn(track.instruments, voice.instrument)) {
      fail(`voices[${v}].instrument 引用不存在的樂器 ${voice.instrument}`);
      return;
    }
    const inst = usable.get(voice.instrument);
    if (!inst) { fail(`voices[${v}].instrument 引用的樂器 ${voice.instrument} 無效`); return; }
    if (!Array.isArray(voice.sequence) || voice.sequence.length !== track.bars) {
      fail(`voices[${v}].sequence 長度必須等於 bars（${track.bars}）`);
      return;
    }
    for (const name of voice.sequence) {
      if (name === null) continue;
      const notes = typeof name === "string" && Object.hasOwn(track.patterns, name) ? track.patterns[name] : null;
      if (!Array.isArray(notes)) { fail(`voices[${v}].sequence 引用不存在的 pattern ${name}`); continue; }
      notes.forEach((note, i) => {
        if (Array.isArray(note) && (note[1] < inst.range[0] || note[1] > inst.range[1])) {
          fail(`voices[${v}].sequence pattern ${name} 音符 ${i} 超出 ${voice.instrument} 音域`);
        }
      });
    }
  });
  if (errors.length === 0) {
    try { estimateSamples(track); } catch (error) { fail(error.message); }
  }
  return errors;
}

function validEnvelope(env) {
  return isObject(env) && ["attack", "decay", "sustain", "release"].every(k => finite(env[k])) &&
    env.attack >= 0 && env.decay >= 0 && env.release >= 0 && env.sustain >= 0 && env.sustain <= 1;
}

export function checkEffect(effect) {
  const errors = [];
  const fail = message => errors.push(message);
  if (!isObject(effect)) return ["音效必須是物件"];
  if (effect.schemaVersion !== 1) fail("schemaVersion 必須為 1");
  for (const key of ["id", "title"]) {
    if (typeof effect[key] !== "string" || effect[key].length === 0) fail(`${key} 必須是非空字串`);
  }
  if (typeof effect.id === "string" && !safeFileName(effect.id)) fail("id 只能含英數、底線、連字號（英數開頭，最長 64 字）");
  if (effect.original !== true) fail("original 必須為 true");
  if (!finite(effect.duration) || effect.duration < 0.02 || effect.duration > 60) {
    fail("duration 必須在 0.02–60 秒");
    return errors;
  }
  if (effect.loop !== undefined && typeof effect.loop !== "boolean") fail("loop 必須是布林值");
  if (effect.stackable !== undefined && typeof effect.stackable !== "boolean") fail("stackable 必須是布林值");
  if (!finite(effect.gain) || effect.gain < 0 || effect.gain > 1) fail("gain 必須在 0–1");
  if (!Array.isArray(effect.layers) || effect.layers.length === 0 || effect.layers.length > 12) {
    fail("layers 必須含 1–12 個合成層");
    return errors;
  }
  effect.layers.forEach((layer, i) => {
    const label = `layers[${i}]`;
    if (!isObject(layer)) { fail(`${label} 必須是物件`); return; }
    if (!["oscillator", "noise"].includes(layer.source)) fail(`${label} source 無效`);
    if (layer.source === "oscillator" && !EFFECT_WAVES.has(layer.waveform)) fail(`${label} waveform 無效`);
    if (layer.source === "noise" && Object.hasOwn(layer, "waveform")) fail(`${label} noise 不應設定 waveform`);
    if (!finite(layer.start) || layer.start < 0 || !finite(layer.duration) || layer.duration <= 0) {
      fail(`${label} 時間範圍無效`);
      return;
    }
    const f = layer.frequency;
    if (!isObject(f) || !finite(f.from) || !finite(f.to) || f.from <= 20 || f.from > 12000 ||
        f.to <= 20 || f.to > 12000 || !CURVES.has(f.curve)) fail(`${label} frequency 無效`);
    if (!finite(layer.gain) || layer.gain < 0 || layer.gain > 1) fail(`${label} gain 必須在 0–1`);
    const env = layer.envelope;
    if (!validEnvelope(env) || env.attack + env.decay > layer.duration + 1e-9) {
      fail(`${label} envelope 無效`);
      return;
    }
    const flt = layer.filter;
    if (!isObject(flt) || !FILTERS.has(flt.type) || !finite(flt.from) || !finite(flt.to) ||
        flt.from <= 20 || flt.from > 12000 || flt.to <= 20 || flt.to > 12000 ||
        !finite(flt.q) || flt.q < 0.1 || flt.q > 24) fail(`${label} filter 無效`);
    if (layer.start + layer.duration + env.release > effect.duration + 0.001) fail(`${label} 含 release 後超出 duration`);
  });
  return errors;
}

export function check(data) {
  if (!isObject(data)) return ["頂層必須是 JSON 物件"];
  const kind = kindOf(data);
  if (kind === "track") return checkTrack(data);
  if (kind === "effect") return checkEffect(data);
  return ["無法判斷格式：需含 voices（樂譜）或 layers（音效）"];
}

function envelopeAt(time, duration, env) {
  if (time < 0 || time >= duration + env.release) return 0;
  if (time < env.attack) return env.attack === 0 ? 1 : time / env.attack;
  if (time < env.attack + env.decay) {
    return 1 + (env.sustain - 1) * (time - env.attack) / Math.max(env.decay, 1e-9);
  }
  if (time < duration) return env.sustain;
  return env.sustain * Math.max(0, 1 - (time - duration) / Math.max(env.release, 1e-9));
}

function wave(type, phase) {
  if (type === "sine") return Math.sin(phase);
  if (type === "triangle") return (2 / Math.PI) * Math.asin(Math.sin(phase));
  if (type === "sawtooth") return 2 * ((phase / (2 * Math.PI)) % 1) - 1;
  return Math.sin(phase) >= 0 ? 1 : -1;
}

function hashNoise(seed) {
  let v = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b);
  v = Math.imul(v ^ (v >>> 16), 0x45d9f3b);
  return ((v ^ (v >>> 16)) >>> 0) / 4294967295 * 2 - 1;
}

function normalize(samples, ceiling) {
  let peak = 0;
  for (const s of samples) peak = Math.max(peak, Math.abs(s));
  const master = peak > ceiling ? ceiling / peak : 1;
  if (master !== 1) for (let i = 0; i < samples.length; i++) samples[i] *= master;
  return samples;
}

// 渲染一個循環（不循環則渲染整首）。回傳 { samples: Float32Array, duration, sampleRate }。
export function renderTrack(track, { sampleRate = SAMPLE_RATE } = {}) {
  const beatsPerBar = track.timeSignature[0] * 4 / track.timeSignature[1];
  const beatSeconds = 60 / track.bpm;
  const noLoop = track.loop?.enabled === false;
  const loopStart = noLoop ? 0 : track.loop.startBeat;
  const loopEnd = noLoop ? track.bars * beatsPerBar : track.loop.endBeat;
  const duration = (loopEnd - loopStart) * beatSeconds;
  const samples = new Float32Array(estimateSamples(track, { sampleRate }));
  let seed = 0x5a17c9e3;
  for (const voice of track.voices) {
    const inst = track.instruments[voice.instrument];
    const alpha = 1 - Math.exp(-2 * Math.PI * Math.min(inst.filterHz, sampleRate * 0.45) / sampleRate);
    voice.sequence.forEach((name, bar) => {
      for (const [beat, midi, beats, velocity] of track.patterns[name] ?? []) {
        const startBeat = bar * beatsPerBar + beat;
        if (startBeat + beats <= loopStart || startBeat >= loopEnd) continue;
        const offset = (startBeat - loopStart) * beatSeconds;
        const first = Math.max(0, Math.floor(offset * sampleRate));
        const noteSeconds = beats * beatSeconds;
        const tail = Math.min(inst.envelope.release, duration - first / sampleRate);
        const last = Math.min(samples.length, first + Math.ceil((noteSeconds + tail) * sampleRate));
        const hz = 440 * 2 ** ((midi - 69) / 12);
        let filtered = 0;
        for (let i = first; i < last; i++) {
          const t = i / sampleRate - offset;
          seed = (seed + 0x6d2b79f5) >>> 0;
          const raw = inst.waveform === "noise" ? hashNoise(seed) : wave(inst.waveform, 2 * Math.PI * hz * Math.max(0, t));
          filtered += alpha * (raw - filtered);
          samples[i] += (inst.waveform === "noise" ? filtered : raw) * inst.gain * velocity *
            envelopeAt(t, noteSeconds, inst.envelope);
        }
      }
    });
  }
  return { samples: normalize(samples, 0.9), duration, sampleRate };
}

function glide(from, to, p, curve) {
  return curve === "exponential" ? from * (to / from) ** p : from + (to - from) * p;
}

function biquad(type, input, cutoff, q, s, sampleRate) {
  const w = 2 * Math.PI * Math.min(cutoff, sampleRate * 0.45) / sampleRate;
  const alpha = Math.sin(w) / (2 * Math.max(q, 0.1));
  const c = Math.cos(w);
  let b0, b1, b2;
  if (type === "lowpass") { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; }
  else if (type === "highpass") { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
  else if (type === "bandpass") { b0 = Math.sin(w) / 2; b1 = 0; b2 = -b0; }
  else { b0 = 1; b1 = -2 * c; b2 = 1; }
  const a0 = 1 + alpha;
  const out = (b0 * input + b1 * s.x1 + b2 * s.x2 + 2 * c * s.y1 - (1 - alpha) * s.y2) / a0;
  s.x2 = s.x1; s.x1 = input; s.y2 = s.y1; s.y1 = out;
  return out;
}

export function renderEffect(effect, { sampleRate = SAMPLE_RATE } = {}) {
  const samples = new Float32Array(estimateSamples(effect, { sampleRate }));
  effect.layers.forEach((layer, index) => {
    const first = Math.floor(layer.start * sampleRate);
    const last = Math.min(samples.length, Math.ceil((layer.start + layer.duration + layer.envelope.release) * sampleRate));
    const state = { x1: 0, x2: 0, y1: 0, y2: 0 };
    let phase = 0;
    let seed = (0x9e3779b9 ^ Math.imul(index + 1, 0x85ebca6b)) >>> 0;
    for (let i = first; i < last; i++) {
      const t = i / sampleRate - layer.start;
      const p = Math.max(0, Math.min(1, t / layer.duration));
      let raw;
      if (layer.source === "noise") {
        seed = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b) >>> 0;
        raw = seed / 4294967295 * 2 - 1;
      } else {
        phase += 2 * Math.PI * glide(layer.frequency.from, layer.frequency.to, p, layer.frequency.curve) / sampleRate;
        raw = wave(layer.waveform, phase);
      }
      const cutoff = glide(layer.filter.from, layer.filter.to, p, "linear");
      samples[i] += biquad(layer.filter.type, raw, cutoff, layer.filter.q, state, sampleRate) *
        layer.gain * effect.gain * envelopeAt(t, layer.duration, layer.envelope);
    }
  });
  return { samples: normalize(samples, 0.92), duration: effect.duration, sampleRate };
}

export function render(data, options) {
  return kindOf(data) === "track" ? renderTrack(data, options) : renderEffect(data, options);
}

// 單聲道 16-bit PCM WAV。
export function encodeWav(samples, sampleRate = SAMPLE_RATE) {
  const bytes = samples.length * 2;
  const out = new Uint8Array(44 + bytes);
  const view = new DataView(out.buffer);
  const text = (offset, s) => { for (let i = 0; i < s.length; i++) out[offset + i] = s.charCodeAt(i); };
  text(0, "RIFF"); view.setUint32(4, 36 + bytes, true); text(8, "WAVE"); text(12, "fmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true); text(36, "data"); view.setUint32(40, bytes, true);
  for (let i = 0; i < samples.length; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, Math.round(v < 0 ? v * 32768 : v * 32767), true);
  }
  return out;
}
