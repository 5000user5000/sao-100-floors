import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  check, checkEffect, checkTrack, encodeWav, estimateSamples, kindOf, render, safeFileName,
  MAX_NUMERATOR, MAX_SAMPLE_RATE, RENDER_BUDGET_SAMPLES, SAMPLE_RATE,
} from "../synth.mjs";

const load = name => JSON.parse(readFileSync(new URL(`../examples/${name}`, import.meta.url), "utf8"));
const clone = value => structuredClone(value);
const peakOf = s => s.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

test("兩個範例通過校驗並判斷出種類", () => {
  const track = load("track-example.json");
  const effect = load("sfx-example.json");
  assert.equal(kindOf(track), "track");
  assert.equal(kindOf(effect), "effect");
  assert.deepEqual(check(track), []);
  assert.deepEqual(check(effect), []);
  assert.ok(check({}).length > 0);
});

test("樂譜：音域、序列長度、循環點與音符超出小節會被擋", () => {
  const base = load("track-example.json");
  let t = clone(base); t.patterns.leadA[0][1] = 100;
  assert.ok(checkTrack(t).some(e => e.includes("音域")));
  t = clone(base); t.voices[0].sequence.pop();
  assert.ok(checkTrack(t).some(e => e.includes("sequence")));
  t = clone(base); t.loop.endBeat = 15;
  assert.ok(checkTrack(t).some(e => e.includes("loop")));
  t = clone(base); t.patterns.leadA[2][2] = 3;
  assert.ok(checkTrack(t).some(e => e.includes("超出")));
  t = clone(base); t.loop = { enabled: false };
  assert.deepEqual(checkTrack(t), []);
});

test("音效：release 超出長度、noise 帶 waveform、濾波範圍錯誤會被擋", () => {
  const base = load("sfx-example.json");
  let e = clone(base); e.duration = 0.15;
  assert.ok(checkEffect(e).some(m => m.includes("release")));
  e = clone(base); e.layers[2].waveform = "sine";
  assert.ok(checkEffect(e).some(m => m.includes("noise")));
  e = clone(base); e.layers[0].filter.q = 50;
  assert.ok(checkEffect(e).some(m => m.includes("filter")));
  e = clone(base); e.original = false;
  assert.ok(checkEffect(e).some(m => m.includes("original")));
});

test("渲染長度正確、峰值受限且結果可重現", () => {
  const track = load("track-example.json");
  const a = render(track);
  assert.equal(a.duration, 10);
  assert.equal(a.samples.length, 10 * SAMPLE_RATE);
  const peak = peakOf(a.samples);
  assert.ok(peak > 0.05 && peak <= 0.9 + 1e-6);
  assert.deepEqual(render(track).samples, a.samples);
  const fx = render(load("sfx-example.json"));
  assert.equal(fx.samples.length, Math.ceil(0.3 * SAMPLE_RATE));
  assert.ok(peakOf(fx.samples) <= 0.92 + 1e-6);
});

test("WAV 標頭為單聲道 16-bit PCM", () => {
  const wav = encodeWav(new Float32Array([0, 1, -1, 2]), 22050);
  const view = new DataView(wav.buffer);
  assert.equal(String.fromCharCode(...wav.slice(0, 4)), "RIFF");
  assert.equal(view.getUint16(22, true), 1);
  assert.equal(view.getUint32(24, true), 22050);
  assert.equal(view.getUint16(34, true), 16);
  assert.equal(view.getUint32(40, true), 8);
  assert.equal(view.getInt16(46, true), 32767);
  assert.equal(view.getInt16(48, true), -32768);
  assert.equal(view.getInt16(50, true), 32767);
});

const CLI = fileURLToPath(new URL("../cli.mjs", import.meta.url));
const runCli = (...args) => spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8" });
function withDir(fn) {
  const dir = mkdtempSync(join(tmpdir(), "synth-test-"));
  try { return fn(dir); } finally { rmSync(dir, { recursive: true, force: true }); }
}

test("無效結構回報欄位位置而不拋錯", () => {
  const base = load("track-example.json");
  const cases = [
    [t => { t.voices = [null]; }, "voices[0]"],
    [t => { t.voices[0].instrument = { x: 1 }; }, "voices[0].instrument"],
    [t => { t.instruments.lead = null; }, "instruments.lead"],
    [t => { t.instruments.lead.range = null; }, "range"],
    [t => { t.voices[0].sequence[0] = 5; }, "voices[0].sequence"],
    [t => { t.voices[0].sequence[0] = "toString"; }, "voices[0].sequence"],
    [t => { t.patterns.leadA = null; }, "leadA"],
  ];
  for (const [mutate, path] of cases) {
    const t = clone(base); mutate(t);
    assert.ok(Object.hasOwn(t.instruments, "lead"), "範例需含 lead 樂器");
    const errors = check(t);
    assert.ok(errors.some(e => e.includes(path)), `${path}: ${errors}`);
  }
  const fx = load("sfx-example.json");
  for (const mutate of [e => { e.layers = [null]; }, e => { e.layers[0].frequency = 3; }, e => { e.layers[0].envelope = []; }]) {
    const e = clone(fx); mutate(e);
    assert.ok(check(e).some(m => m.includes("layers[0]")));
  }
  assert.ok(check(null).length > 0);
  assert.ok(check([]).length > 0);
});

test("CLI 逐檔隔離錯誤：錯誤檔在前，合法檔仍檢查，結束碼非零", () => withDir(dir => {
  const bad = clone(load("track-example.json")); bad.voices = [null];
  writeFileSync(join(dir, "a-bad.json"), JSON.stringify(bad));
  writeFileSync(join(dir, "b-good.json"), JSON.stringify(load("sfx-example.json")));
  const r = runCli("check", dir);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /a-bad\.json/);
  assert.match(r.stderr, /voices\[0\]/);
  assert.match(r.stdout, /✓ b-good\.json/);
}));

test("輸出檔名：共用安全規則，非法 id 不寫檔，重複 id 回報不覆蓋", () => {
  for (const id of ["../evil", "a/b", "a\\b", "..", ".hidden", "a.b", "", "x".repeat(65)]) {
    assert.equal(safeFileName(id), null, id);
  }
  assert.equal(safeFileName("town_theme-1"), "town_theme-1.wav");
  withDir(dir => {
    const src = join(dir, "src"); const out = join(dir, "out");
    mkdirSync(src);
    const evil = clone(load("sfx-example.json")); evil.id = "../evil";
    const first = clone(load("sfx-example.json")); first.id = "dup";
    const second = clone(load("track-example.json")); second.id = "dup";
    writeFileSync(join(src, "1-evil.json"), JSON.stringify(evil));
    writeFileSync(join(src, "2-first.json"), JSON.stringify(first));
    writeFileSync(join(src, "3-second.json"), JSON.stringify(second));
    const r = runCli("render", "--out", out, src);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /1-evil\.json/);
    assert.match(r.stderr, /3-second\.json[\s\S]*重複/);
    assert.deepEqual(readdirSync(out), ["dup.wav"]);
    assert.deepEqual(readdirSync(dir).sort(), ["out", "src"]);
    const wav = readFileSync(join(out, "dup.wav"));
    assert.equal(wav.readUInt32LE(40), Math.ceil(0.3 * SAMPLE_RATE) * 2);
  });
});

test("渲染預算：拍號、取樣率與預估總取樣數在配置前檢查", () => {
  const base = load("track-example.json");
  let t = clone(base); t.timeSignature = [MAX_NUMERATOR + 1, 4];
  assert.ok(checkTrack(t).some(e => e.includes("timeSignature")));
  assert.equal(estimateSamples(base), 10 * SAMPLE_RATE);
  // 最長合法曲目：32/2 拍、128 小節、bpm 30 → 遠超預算，只預估不配置。
  t = clone(base);
  t.timeSignature = [MAX_NUMERATOR, 2]; t.bars = 128; t.bpm = 30; t.loop = { enabled: false };
  t.voices = t.voices.map(v => ({ ...v, sequence: Array(128).fill(null) }));
  t.patterns = { rest: [] };
  assert.throws(() => estimateSamples(t), RangeError);
  assert.ok(checkTrack(t).some(e => e.includes("渲染預算")));
  assert.throws(() => render(t), RangeError);
  // 剛好在預算邊界：600 秒。
  const edge = { timeSignature: [4, 4], bpm: 60, bars: 150, loop: { enabled: false }, voices: [] };
  assert.equal(estimateSamples(edge), RENDER_BUDGET_SAMPLES);
  edge.bars = 151;
  assert.throws(() => estimateSamples(edge), /渲染預算/);
  assert.throws(() => estimateSamples(base, { sampleRate: MAX_SAMPLE_RATE + 1 }), /sampleRate/);
  assert.throws(() => estimateSamples(base, { sampleRate: 22050.5 }), /sampleRate/);
  assert.throws(() => estimateSamples({ layers: [], duration: 1e300 }), RangeError);
});

test("輸出檔名僅大小寫不同視為衝突：後者報錯、前者 WAV 保留", () => withDir(dir => {
  const src = join(dir, "src"); const out = join(dir, "out");
  mkdirSync(src);
  const track = clone(load("track-example.json")); track.id = "Demo";
  const fx = clone(load("sfx-example.json")); fx.id = "demo";
  writeFileSync(join(src, "1-track.json"), JSON.stringify(track));
  writeFileSync(join(src, "2-fx.json"), JSON.stringify(fx));
  const r = runCli("render", "--out", out, src);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /2-fx\.json[\s\S]*大小寫/);
  assert.deepEqual(readdirSync(out), ["Demo.wav"]);
  assert.ok(readFileSync(join(out, "Demo.wav")).length > 1000);
  assert.equal(runCli("check", src).status, 1);
}));

test("CLI 不存在的路徑只記該路徑的錯，後面的合法檔仍檢查", () => withDir(dir => {
  const good = join(dir, "good.json");
  writeFileSync(good, JSON.stringify(load("sfx-example.json")));
  const r = runCli("check", join(dir, "missing.json"), good);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /missing\.json/);
  assert.match(r.stdout, /✓ good\.json/);
}));
