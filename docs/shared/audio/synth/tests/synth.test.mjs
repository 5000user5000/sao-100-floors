import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { check, checkEffect, checkTrack, encodeWav, kindOf, render, SAMPLE_RATE } from "../synth.mjs";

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
