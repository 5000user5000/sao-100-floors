// Floor 068 · MIT · AI-assisted · human_reviewed: false
// Run against docs served on localhost. See development-plan.md for setup and scenario limits.
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import walk from './walk.browser.mjs';
import combat from './combat.browser.mjs';
import counters from './counters.browser.mjs';
import lock from './lock.browser.mjs';

const [route = 'village', ...flags] = process.argv.slice(2);
const ending = ['cut','relieved','morning'].includes(route);
if (!ending && !['village','counters','lock','combat','west','east','bells','north','works'].includes(route)) throw Error('Unknown route');
const touch = flags.includes('--touch'), sparse = flags.includes('--sparse'), step = flags.includes('--step');
if (touch && !['counters','lock'].includes(route)) throw Error('Walking routes use a desktop keyboard');
if (step && (!sparse || ['village','counters','lock','combat'].includes(route))) throw Error('Use --step with --sparse on a keyboard route outside the village');
const out = join(tmpdir(), 'f068-' + route + '-' + process.pid);
await mkdir(out, { recursive: true });
const { chromium } = createRequire(import.meta.url)('playwright-core');
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', args: ['--mute-audio'] });
const faults = [];
try {
  const page = await browser.newPage({
    viewport: touch ? { width: 390, height: 844 } : { width: 800, height: 450 },
    isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1,
  });
  page.on('pageerror', error => faults.push(error.message));
  page.on('console', m => { if (m.type() === 'error') faults.push(m.text()); });
  page.on('response', r => { if (r.status() >= 400) faults.push(r.status() + ' ' + r.url()); });
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 8000);
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const seeded = ending || route === 'north' || route === 'works';
  console.log({ route, seeded, sparse, step, touch, out });
  if (seeded) await page.addInitScript(route => {
    if (localStorage.getItem('dolvarren-068-v06-dev')) return;
    const progress = { f068_bell_birth: true, f068_bell_rest: true };
    if (route !== 'north') Object.assign(progress, { fire: 'works', f068_fire_works: true });
    if (['relieved','morning'].includes(route)) Object.assign(progress, { f068_heights: true, f068_registry: true });
    if (route === 'morning') Object.assign(progress, { f068_handbell: true, f068_told: true, f068_diary: true, f068_met_lighter: true, f068_promise: true });
    localStorage.setItem('dolvarren-068-v06-dev', JSON.stringify(progress));
  }, route);
  await page.goto(origin + '/demos/floor-068/?dev=1&cut=1' + (flags.includes('--en') ? '&lang=en' : ''));
  async function ready() {
    await page.waitForFunction(() => !!globalThis.__f068);
    // Software rendering can take seconds per frame. In sparse mode only draw selected
    // screenshots. The normal simulation, collisions and camera still run.
    if (sparse) await ev(() => {
      const { stage, camera } = __f068, render = stage.render;
      stage.render = function (hide) {
        camera.updateMatrixWorld();
        if (this.capture) { render.call(this, hide); this.capture = false; }
      };
    });
    await page.waitForFunction(() => !__f068.busy && document.querySelector('#veil').classList.contains('gone'));
    await page.waitForTimeout(400);
    if (step) await ev(() => __f068.run(false));
  }
  await ready();
  const reload = async () => { await page.reload(); await ready(); };
  const shot = async name => {
    if (step) return;
    if (sparse) {
      if (!['returning','shop','oren','pedlar','stop','lock','opened'].includes(name)) return;
      await ev(() => { __f068.stage.capture = true; });
      await page.waitForFunction(() => !__f068.stage.capture);
    }
    await page.screenshot({ path: join(out, name + '.png') });
  };
  // Accelerated simulations are route checks only. Scene and fire timers use wall time.
  const wait = async seconds => {
    if (!step || seconds >= .75) await page.waitForTimeout(seconds * 1000);
    if (step) await ev(s => {
      const n = Math.ceil(s * 45);
      for (let i = 0; i < n; i++) __f068.tick(s / n);
    }, seconds);
  };
  const until = async (fn, arg, { timeout = 30000 } = {}) => {
    if (!step) return page.waitForFunction(fn, arg, { timeout });
    for (let i = 0; i < timeout / 100; i++) {
      if (await ev(fn, arg)) return;
      await wait(.1);
    }
    throw Error('Timed out waiting for ' + fn);
  };
  const key = {
    down: k => page.keyboard.down(k), up: k => page.keyboard.up(k),
    async tap(k, s = .06) { await key.down(k); await wait(s); await key.up(k); },
  };
  const run = route === 'counters' ? counters : route === 'lock' ? lock : route === 'combat' ? combat : walk;
  await run({ page, key, ev, wait, until, shot, ending, reload, log: console.log, args: [route] });
  if (faults.length) throw Error(faults.join('\n'));
  console.log('PASS', route);
} finally {
  if (faults.length) console.error(faults);
  await browser.close();
}
