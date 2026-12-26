// Floor 068 · MIT · AI-assisted · human_reviewed: false
// Run on a local static server. The browser profile and clear record are synthetic.
// Skip draws for software-rendered CI. This checks input and persistence, not FPS.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright-core');
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', args: ['--mute-audio'] });
const base = 'http://127.0.0.1:' + Number(process.env.PORT || 8000) + '/demos/floor-068/';
const faults = [];
try {
  const page = await browser.newPage({ viewport: {width: 1280, height: 720}, deviceScaleFactor: 2 });
  page.on('pageerror', e => faults.push(e.message));
  page.on('console', m => { if (m.type() === 'error') faults.push(m.text()); });
  await page.route('**/floor-068/empty.html', r => r.fulfill({ contentType:'text/html', body:'<!doctype html>' }));
  await page.route('**/floor-068/stage.js', async route => {
    const response = await route.fetch();
    const body = (await response.text()).replace('render(hide) { renderer.info.reset();', 'render(hide) { camera.updateMatrixWorld(); return;');
    await route.fulfill({response, body});
  });
  const ready = () => page.waitForSelector('#veil.gone', { timeout: 60000 });
  const keys = () => page.evaluate(() => Object.keys(localStorage).filter(k => /exploration|quest-log|dolvarren-068-v06/.test(k)));
  await page.goto(base);
  const id = page.locator('#sao-ls-id-input');
  await id.fill('TEST');
  await id.press('2');
  assert.equal(await id.inputValue(), 'TEST2');
  await page.waitForTimeout(6000);
  assert.deepEqual(await keys(), []);
  await page.goto(base + 'empty.html');
  assert.deepEqual(await keys(), []);
  const before = await page.evaluate(async () => {
    const { openSave } = await import('../../shared/aincrad-save/save.js');
    const { writeProgress, mend } = await import('./progress.js');
    const save = openSave({floor:68, legacy:null});
    try {
      const won = mend({f068_bell_birth:true, f068_bell_rest:true, reached:true, f068_mourner_defeated:true, pendingClear:true});
      const r = await save.patch(w => writeProgress(w, won));
      if (!r.ok || !r.persistent) throw Error('test clear did not persist');
      return r.doc;
    } finally { save.close(); }
  });
  await page.goto(base + '?cut=1');
  await ready();
  await page.keyboard.down('w');
  try {
    await page.getByText('在火旁歇一會', {exact:false}).first().waitFor({timeout:5000});
  } finally { await page.keyboard.up('w'); }
  await page.keyboard.press('e');
  await page.waitForFunction(() => localStorage.getItem('dolvarren-068-v06') !== null);
  await page.waitForFunction(async rev => {
    const {openSave} = await import('../../shared/aincrad-save/save.js');
    const save = openSave({floor:68, readOnly:true, legacy:null});
    try { return (await save.load()).doc.save_meta.rev > rev; } finally { save.close(); }
  }, before.save_meta.rev, {timeout:5000});
  const after = await page.evaluate(async () => {
    const {openSave} = await import('../../shared/aincrad-save/save.js');
    const save = openSave({floor:68, readOnly:true, legacy:null});
    try { return { doc:(await save.load()).doc, local:JSON.parse(localStorage.getItem('dolvarren-068-v06')) }; }
    finally { save.close(); }
  });
  assert.ok(after.local.f068_mourner_defeated && after.local.reached && after.local.f068_bell_birth && after.local.f068_bell_rest);
  for (const key of ['world_flags','inventory','progression']) assert.deepEqual(after.doc[key], before[key]);
  await page.goto(base + '?dev=1&cut=1&lang=en');
  await ready();
  assert.equal(await page.evaluate(() => document.activeElement.id), 'view');
  await page.locator('#bag').focus();
  const z = () => page.evaluate(() => __f068.pos.z);
  const start = await z();
  await page.keyboard.down('w');
  await page.waitForTimeout(400);
  await page.keyboard.up('w');
  assert.equal(await z(), start);
  await page.keyboard.press('Enter');
  await page.waitForSelector('#window[open]');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.activeElement.id === 'view');
  await page.keyboard.down('w');
  try { await page.waitForFunction(v => __f068.pos.z < v - 0.2, start, {timeout:3000}); }
  finally { await page.keyboard.up('w'); }

  // Check focus in the closing click itself. The native close event can arrive a frame later.
  await page.locator('#menu').click();
  await page.locator('[data-action=settings]').click();
  await page.locator('#window input[type=range]').first().press('Space');
  assert.ok(await page.evaluate(() => __f068.menu.open && !__f068.player.action && !__f068.control.keys.size));
  await page.locator('[data-action=help]').click();
  const guide = await page.locator('#window .lines').innerText();
  await page.evaluate(() => document.addEventListener('click', () => {
    window.focusAtClose = document.activeElement.id;
  }, { once: true }));
  await page.locator('#window [data-action=close]').click();
  await page.keyboard.press('Space');
  assert.equal(await page.evaluate(() => window.focusAtClose), 'view');
  await page.waitForFunction(() => !__f068.menu.open && __f068.player.action === 'evade', null, {timeout:3000});
  assert.match(guide, /\bC\s+Eat/);
  const hints = await page.locator('.sh-hints').innerText();
  for (const key of ['J','K','L','Shift','Space']) assert.ok(hints.split(/\W+/).includes(key), hints);

  // Guarantee both edges of a tap fall between two simulation updates.
  await page.waitForFunction(() => !__f068.player.action);
  await page.evaluate(() => __f068.run(false));
  const step = () => page.evaluate(() => { __f068.tick(1 / 60); return __f068.pos.z; });
  for (const key of ['w', 'ArrowUp']) {
    const beforeTap = await z();
    await page.keyboard.press(key);
    const afterTap = await step();
    assert.ok(afterTap < beforeTap, key);
    assert.equal(await step(), afterTap, 'released key must not keep moving');
  }
  const beforeMenu = await z();
  await page.keyboard.press('w');
  await page.locator('#map').click();
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'view');
  assert.equal(await step(), beforeMenu, 'opening the menu must cancel pending movement');
  await page.evaluate(() => __f068.run(true));

  await page.setViewportSize({ width: 800, height: 450 });
  await page.keyboard.down('ArrowUp');
  try { await page.locator('#action').filter({hasText:'Rest by the fire'}).waitFor({timeout:5000}); }
  finally { await page.keyboard.up('ArrowUp'); }
  const hintBox = await page.locator('.sh-hints').boundingBox();
  const prompt = await page.locator('#action').boundingBox();
  assert.ok(prompt.x + prompt.width <= hintBox.x || prompt.y + prompt.height <= hintBox.y, 'hints overlap the prompt');
  assert.deepEqual(faults, []);
  console.log('PASS login cancellation, shared-only recovery, rest, keyboard ownership, dodge, movement and hints');
} finally { await browser.close(); }
