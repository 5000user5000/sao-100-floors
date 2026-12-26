// Floor 068 · MIT · AI-assisted · human_reviewed: false
// Isolated synthetic progress, muted Chrome. Skip 3D draws only, as in release.browser.mjs.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright-core');
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', args: ['--mute-audio'] });
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 8000);
const base = origin + '/demos/floor-068/';
const seed = {
  fire: 'tower', f068_fire_tower: true, f068_bell_birth: true, f068_bell_rest: true,
  f068_handbell: true, f068_met_dagan: true, reached: true, f068_mourner_defeated: true,
  bag: { warmstone: 2 }, plates: 37,
};
try {
  for (const touch of [false, true]) {
    const key = 'dolvarren-068-v06' + (touch ? '' : '-dev');
    const page = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 960, height: 540 },
      isMobile: touch, hasTouch: touch,
      storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: key, value: JSON.stringify(seed) }] }] },
    });
    const faults = [];
    page.on('pageerror', e => faults.push(e.message));
    page.on('console', m => { if (m.type() === 'error') faults.push(m.text()); });
    await page.route('**/floor-068/stage.js', async route => {
      const response = await route.fetch();
      const body = (await response.text()).replace('render(hide) { renderer.info.reset();', 'render(hide) { camera.updateMatrixWorld(); return;');
      await route.fulfill({ response, body });
    });
    // Keep the first model download pending until the test releases it.
    async function holdModel() {
      let release, pending = false;
      const hold = new Promise(resolve => { release = resolve; });
      await page.route('**/monster_living_heavy_knight.glb', async route => {
        pending = true;
        await hold;
        pending = false;
        await route.continue();
      }, { times: 1 });
      return { release, get pending() { return pending; } };
    }
    const model = touch ? null : await holdModel();
    const ready = () => page.waitForSelector('#veil.gone', { timeout: 90000 });
    const press = selector => page.locator(selector)[touch ? 'tap' : 'click']({ timeout: 5000 });
    const action = id => press('#window [data-action="' + id + '"]');
    const open = async () => { await press(touch ? '.th-menu' : '#menu'); await action('settings'); };
    const saved = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
    const pref = () => page.evaluate(() => localStorage.getItem('dolvarren-068-lang'));
    const url = base + (touch ? '?cut=1' : '?dev=1&cut=1&fps=1&dynres=0') + '#test';
    await page.goto(url);
    await ready();
    await open();
    const before = await saved();
    await action('lang-zh');
    assert.equal(await page.locator('#window').getAttribute('data-page'), 'settings');
    await action('lang-en');
    if (touch) await action('cancel-language');
    else {
      await page.evaluate(() => { void __f068.cast.shape('knight'); });
      await action('confirm-language');
      assert.equal(await page.locator('[data-action=confirm-language]').isDisabled(), true);
      assert.equal(await page.evaluate(() => __f068.menu.switchingLanguage), true);
      await page.keyboard.press('Escape');
      assert.equal(await page.evaluate(() => __f068.menu.switchingLanguage), false);
      assert.ok(model.pending);
      model.release();
      await page.evaluate(() => __f068.cast.waitForModels());
      assert.equal(page.url(), url);
    }
    assert.equal(await page.locator('#window').getAttribute('data-page'), 'settings');
    assert.equal(await pref(), null);
    assert.deepEqual(await saved(), before);
    await action('quality-smooth');
    assert.equal(await page.locator('[data-action=lang-zh]').getAttribute('aria-pressed'), 'true');
    await action('lang-en');
    const target = new URL(url);
    target.searchParams.set('lang', 'en');
    await Promise.all([page.waitForURL(target.href), action('confirm-language')]);
    await ready();
    assert.equal(await pref(), 'en');
    assert.equal(await page.locator('html').getAttribute('lang'), 'en');
    assert.equal(await page.locator('.sh-place').innerText(), 'White Tower');
    const after = await saved();
    for (const [field, value] of Object.entries(seed)) assert.deepEqual(after[field], value, field);
    if (!touch) {
      assert.equal(await page.evaluate(() => localStorage.getItem('dolvarren-068-v06')), null);
      assert.equal(await page.evaluate(() => document.activeElement.id), 'view');
    } else await page.setViewportSize({ width: 844, height: 390 });
    await open();
    assert.equal(await page.locator('[data-action=quality-smooth]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#language-label').innerText(), 'Language');
    await action('journal');
    assert.match(await page.locator('#body-panel').innerText(), /The Relief/);
    await action('storage');
    assert.match(await page.locator('#body-panel').innerText(), /Warm stone/);
    await action('settings');
    await action('lang-zh');
    // A later write from another tab must prevent both navigation and a preference change.
    const newer = { ...after, plates: 81 };
    await page.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [key, newer]);
    await action('confirm-language');
    await page.waitForSelector('#window [role=alert]:not([hidden])', { timeout: 3000 });
    assert.equal(page.url(), target.href);
    assert.equal(await pref(), 'en');
    assert.deepEqual(await saved(), newer);
    await action('cancel-language');
    await action('close');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'view');
    if (!touch) {
      // Returning to play after a failed save must resume the frame loop.
      const pausedAt = await page.evaluate(() => __f068.time);
      await page.waitForFunction(t => __f068.time > t, pausedAt, { timeout: 3000 });
      // A clean URL picks up the remembered language and the other tab's newer run.
      const stalled = await holdModel();
      await page.goto(url);
      await ready();
      assert.equal(await page.locator('html').getAttribute('lang'), 'en');
      await page.evaluate(() => { void __f068.cast.shape('knight'); });
      await open();
      await action('lang-zh');
      target.searchParams.set('lang', 'zh');
      // Navigation must start even if the old page's background download never finishes.
      try {
        assert.ok(stalled.pending);
        await action('confirm-language');
        await page.waitForURL(target.href, { waitUntil: 'commit', timeout: 3000 });
      } finally { stalled.release(); }
      await ready();
      assert.equal(await pref(), 'zh');
      assert.equal(await page.locator('.sh-place').innerText(), '白塔');
      assert.equal((await saved()).plates, newer.plates);
    } else {
      // Even reading the storage property can throw. Direct language links must still open.
      await page.addInitScript(() => {
        Object.defineProperty(window, 'localStorage', {
          get() { throw new DOMException('Storage blocked for test', 'SecurityError'); },
        });
      });
      await page.goto(target.href);
      await ready();
      assert.equal(await page.locator('html').getAttribute('lang'), 'en');
      await open();
      await action('lang-zh');
      await action('confirm-language');
      await page.waitForSelector('#window [role=alert]:not([hidden])', { timeout: 3000 });
      assert.equal(page.url(), target.href);
      await action('cancel-language');
      await action('close');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'view');
    }
    assert.deepEqual(faults, []);
    console.log('PASS language', touch ? 'touch' : 'desktop');
    await page.close();
  }
} finally { await browser.close(); }
