import { readdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = dirname(fileURLToPath(import.meta.url));
const failures = [];
const waveforms = new Set(["sine", "triangle", "sawtooth", "square"]);
const filterTypes = new Set(["lowpass", "highpass", "bandpass", "notch"]);
const curves = new Set(["linear", "exponential"]);
const finite = value => typeof value === "number" && Number.isFinite(value);
const fail = (file, message) => failures.push(`${file}: ${message}`);

function checkLayer(file, effect, layer, index) {
  const label = `layer ${index}`;
  if (!["oscillator", "noise"].includes(layer.source)) fail(file, `${label} source 無效`);
  if (layer.source === "oscillator" && !waveforms.has(layer.waveform)) fail(file, `${label} waveform 無效`);
  if (layer.source === "noise" && Object.hasOwn(layer, "waveform")) fail(file, `${label} noise 不應設定 waveform`);
  if (!finite(layer.start) || layer.start < 0 ||
      !finite(layer.duration) || layer.duration <= 0 ||
      layer.start + layer.duration > effect.duration + 1e-9) {
    fail(file, `${label} 時間範圍超出音效`);
  }
  if (!layer.frequency || !finite(layer.frequency.from) || !finite(layer.frequency.to) ||
      layer.frequency.from <= 20 || layer.frequency.from > 12000 ||
      layer.frequency.to <= 20 || layer.frequency.to > 12000 ||
      (layer.frequency.curve === "exponential" &&
        (layer.frequency.from <= 0 || layer.frequency.to <= 0)) ||
      !curves.has(layer.frequency.curve)) {
    fail(file, `${label} frequency 無效`);
  }
  if (!finite(layer.gain) || layer.gain < 0 || layer.gain > 1) fail(file, `${label} gain 必須在 0–1`);
  const env = layer.envelope;
  if (!env || ["attack", "decay", "sustain", "release"].some(key => !finite(env[key])) ||
      env.attack < 0 || env.decay < 0 || env.release < 0 ||
      env.sustain < 0 || env.sustain > 1 ||
      env.attack + env.decay > layer.duration + 1e-9) {
    fail(file, `${label} envelope 無效`);
  }
  const filter = layer.filter;
  if (!filter || !filterTypes.has(filter.type) ||
      !finite(filter.from) || !finite(filter.to) ||
      filter.from <= 20 || filter.from > 12000 ||
      filter.to <= 20 || filter.to > 12000 ||
      !finite(filter.q) || filter.q < 0.1 || filter.q > 24) {
    fail(file, `${label} filter 無效`);
  }
  if (layer.start + layer.duration + env.release > effect.duration + 0.001) {
    fail(file, `${label} release 超出總長度`);
  }
}

function checkEffect(file, effect) {
  if (effect.schemaVersion !== 1) fail(file, "schemaVersion 必須為 1");
  for (const key of ["id", "title", "purpose", "description"]) {
    if (typeof effect[key] !== "string" || effect[key].length === 0) fail(file, `${key} 必須是非空字串`);
  }
  if (effect.original !== true) fail(file, "original 必須為 true");
  const ambience = effect.category === "ambience";
  if (!["ui", "foe", "ambience", "footstep", "story", "boss"].includes(effect.category ?? "ui")) {
    fail(file, "category 必須是 ui、foe、ambience、footstep、story 或 boss");
  }
  if (ambience && (effect.duration < 8 || effect.duration > 20 || effect.loop !== true)) {
    fail(file, "ambience 必須是 8–20 秒且 loop=true");
  }
  if (!ambience && (!finite(effect.duration) || effect.duration < 0.02 || effect.duration > 3)) {
    fail(file, "非環境音效 duration 必須在 0.02–3 秒");
  }
  if (!finite(effect.duration)) fail(file, "duration 必須是有限數值");
  if (ambience && (typeof effect.zone !== "string" || effect.zone.length === 0 ||
      !finite(effect.recommendedGain) || effect.recommendedGain < 0 || effect.recommendedGain > 0.3)) {
    fail(file, "ambience 必須有 zone 與 0–0.3 recommendedGain");
  }
  if (effect.loop !== undefined && effect.loop !== true && effect.loop !== false) fail(file, "loop 必須是布林值");
  if (!finite(effect.gain) || effect.gain < 0 || effect.gain > 1) fail(file, "gain 必須在 0–1");
  if (typeof effect.stackable !== "boolean") fail(file, "stackable 必須是布林值");
  if (effect.mix !== undefined) {
    const mix=effect.mix;
    if (mix.lowpassHz !== undefined && (!finite(mix.lowpassHz) || mix.lowpassHz < 200 || mix.lowpassHz > 12000)) {
      fail(file, "mix.lowpassHz 必須在 200–12000");
    }
    if (mix.targetLoudnessDb !== undefined && (!finite(mix.targetLoudnessDb) || mix.targetLoudnessDb < -40 || mix.targetLoudnessDb > -6)) {
      fail(file, "mix.targetLoudnessDb 必須在 -40 至 -6 dBFS");
    }
    if (mix.echo !== undefined && (!finite(mix.echo.delayMs) || mix.echo.delayMs < 20 || mix.echo.delayMs > 500 ||
        !finite(mix.echo.feedback) || mix.echo.feedback < 0 || mix.echo.feedback > .45 ||
        !finite(mix.echo.mix) || mix.echo.mix < 0 || mix.echo.mix > .28)) {
      fail(file, "mix.echo 參數無效");
    }
  }
  if (!Array.isArray(effect.layers) || effect.layers.length === 0 || effect.layers.length > 12) {
    fail(file, "layers 必須含 1–12 個合成層");
    return;
  }
  effect.layers.forEach((layer, index) => checkLayer(file, effect, layer, index));
  if ((effect.category === "footstep" && !/^footstep-/.test(effect.id)) ||
      (effect.category === "boss" && !/^boss-/.test(effect.id))) {
    fail(file, "footstep/boss 分類的 id 前綴無效");
  }
  const lastEnd = Math.max(...effect.layers.map(layer =>
    layer.start + layer.duration + layer.envelope.release));
  if (lastEnd > effect.duration + 0.001) fail(file, "總長度不足以容納 release");
}

const names = (await readdir(dir)).filter(name => name.endsWith(".json")).sort();
if (names.length < 12) failures.push(`至少需要 12 個音效，實際 ${names.length}`);
for (const name of names) {
  try {
    checkEffect(name, JSON.parse(await readFile(join(dir, name), "utf8")));
  } catch (error) {
    fail(name, `JSON 讀取或解析失敗：${error.message}`);
  }
}
if (failures.length) {
  console.error(`音效校驗失敗（${failures.length} 項）：`);
  failures.forEach(failure => console.error(`- ${failure}`));
  process.exitCode = 1;
} else {
  const ambienceCount = names.filter(name => name.startsWith("amb-")).length;
  console.log(`音效校驗通過：${names.length} 個（含 ${ambienceCount} 個 8–20 秒環境循環）；時間、音高、包絡、濾波與疊加設定合法。`);
}
