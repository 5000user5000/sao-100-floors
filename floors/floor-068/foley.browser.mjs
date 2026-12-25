// Floor 068 · MIT · AI-assisted · human_reviewed: false
// Serve docs as for chart.browser.mjs. Exercise the real Web Audio graph in isolation.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright-core');
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', args: ['--mute-audio'] });
try {
  const page = await browser.newPage();
  const errors = [], warnings = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'warning') warnings.push(m.text()); });
  await page.route('**/floor-068/main.js', route => route.fulfill({ body: '', contentType: 'text/javascript' }));
  await page.goto('http://127.0.0.1:' + Number(process.env.PORT || 8000) + '/demos/floor-068/?dev=1');
  await page.evaluate(async () => {
    const { soundscape } = await import('./sound.js');
    const { cuts } = await import('./foley.js');
    const seen = new Map(), calls = [], contexts = [];
    for (const [key, variants] of Object.entries(cuts)) {
      for (const [offset, length] of variants) seen.set(offset, { key, length });
    }
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (when, offset, ...args) {
      const ms = Math.round(offset * 1000);
      if (this.buffer.duration > 45) {
        const { key, length } = seen.get(ms);
        calls.push({ key, ms, length, rate: this.playbackRate.value });
        window.bank = this.buffer;
      } else if (this.buffer.duration < 0.3) calls.push({ key: 'ice' });
      return start.call(this, when, offset, ...args);
    };
    window.AudioContext = class extends AudioContext {
      constructor() { super(); contexts.push(this); }
    };
    const audio = soundscape(), original = audio.hit;
    Object.assign(window, { audio, original, seen, calls, contexts, soundscape });
  });
  assert.equal(await page.evaluate(() => contexts.length), 0);
  await page.evaluate(() => { audio.start(); audio.start(); });
  await page.waitForFunction(() => audio.hit !== original && contexts[0].state === 'running');
  const probe = await page.evaluate(() => {
    const take = () => calls.splice(0).map(c => c.key);
    audio.swing(false);
    const swing = take();
    audio.parry();
    const parry = take();
    audio.hit(true, 'bronze');
    const bronze = take();
    audio.hit(false, 'stone');
    const rock = take();
    audio.step('glass');
    const glass = take();
    audio.step('water');
    const water = take();
    for (let i = 0; i < 5; i++) audio.step('stone');
    const steps = calls.splice(0).map(c => c.ms);
    audio.at({ x: 100, y: 0, z: 0 }, 'chain');
    const far = take();
    audio.at({ x: -6, y: 0, z: 0 }, 'chain');
    const near = take();
    for (const key of ['birth', 'rest', 'hour']) audio.bell(key);
    const bells = calls.splice(0).map(c => c.rate);
    const samples = bank.getChannelData(0), perMs = bank.sampleRate / 1000;
    let previous = -1;
    for (const [offset, { length, key }] of seen) {
      if (offset < previous || offset + length > bank.duration * 1000) throw Error('Invalid cut ' + key);
      previous = offset + length;
      const slice = samples.subarray(Math.round(offset * perMs), Math.round(previous * perMs));
      if (!slice.some(v => Math.abs(v) > 0.01)) throw Error('Silent cut ' + key);
    }
    return { swing, parry, bronze, rock, glass, water, steps, far, near, bells, count: contexts.length, clips: seen.size };
  });
  assert.deepEqual(probe.swing, ['swish']);
  assert.deepEqual(probe.parry, ['parry', 'impact']);
  assert.deepEqual(probe.bronze, ['impact', 'plate']);
  assert.deepEqual(probe.rock, ['impact', 'rubble']);
  assert.deepEqual(probe.glass, ['stone', 'wood']);
  assert.deepEqual(probe.water, ['wet', 'splash']);
  assert.equal(new Set(probe.steps.slice(0, 4)).size, 4);
  assert.equal(probe.steps[0], probe.steps[4]);
  assert.deepEqual(probe.near, ['chain']);
  assert.deepEqual(probe.far, []);
  assert.ok(Math.abs(probe.bells[0] / probe.bells[1] - 1.5) < 0.001 && probe.bells[2] < probe.bells[1]);
  assert.equal(probe.count, 1);
  await page.waitForFunction(() => { calls.length = 0; audio.step('snow'); return calls.some(c => c.key === 'ice'); });
  const silent = await page.evaluate(async () => {
    const levels = muted => audio.levels({ muted, effects: 80, ambient: 80 });
    calls.length = 0;
    levels(true);
    audio.hit(true, 'stone');
    levels(false);
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
    audio.bell('rest');
    return calls.length;
  });
  assert.equal(silent, 0);
  await page.waitForFunction(() => contexts[0].state === 'suspended');
  await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForFunction(() => contexts[0].state === 'running');
  await page.evaluate(() => audio.dispose());
  await page.waitForFunction(() => contexts[0].state === 'closed');
  assert.deepEqual(warnings.filter(m => m.includes('Floor 068:')), []);

  // Simulate a broken file. An impact and the music controls must still work.
  await page.route('**/foley.ogg', route => route.fulfill({ body: 'broken', contentType: 'audio/ogg' }));
  const warning = page.waitForEvent('console', { predicate: m => m.text().includes('using synthesized effects') });
  await page.evaluate(() => { window.fallback = soundscape(); fallback.start(); });
  await warning;
  const oscillators = await page.evaluate(() => {
    let n = 0;
    const ctx = contexts.at(-1), osc = ctx.createOscillator.bind(ctx);
    ctx.createOscillator = () => { n++; return osc(); };
    fallback.hit(false, 'steel');
    fallback.dispose();
    return n;
  });
  assert.ok(oscillators > 0);
  assert.deepEqual(errors, []);
  console.log('Validated', probe.clips, 'cuts, shared ice, event routing, mute, visibility, disposal and decode fallback');
} finally {
  await browser.close();
}
