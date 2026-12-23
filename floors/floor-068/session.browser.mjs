// Floor 068 · MIT · AI-assisted · human_reviewed: false
// New, nonpersistent Chrome profile. Start from the kneeling encounter, without dev APIs.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright-core');
const retry = process.argv.includes('--retry');
const sparse = process.argv.includes('--sparse');
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 8000);
const url = origin + '/demos/floor-068/';
const key = 'dolvarren-068-v06';
const waiting = { fire: 'watch', f068_fire_watch: true, reached: true, f068_waiting: true,
  f068_bell_birth: true, f068_bell_rest: true, f068_heights: true, f068_registry: true };
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', args: ['--mute-audio'] });
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2,
    storageState: { cookies: [], origins: [{ origin, localStorage: [{name: key, value: JSON.stringify(waiting)}] }] },
  });
  // Reject the first clear in this isolated tab. Reload restores normal IndexedDB.
  if (retry) await page.addInitScript(key => {
    if (!JSON.parse(localStorage.getItem(key))?.f068_waiting) return;
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      const request = put.apply(this, args);
      if (this.transaction.db.name === 'aincrad-save') this.transaction.abort();
      return request;
    };
  }, key);
  const faults = [];
  page.on('pageerror', e => faults.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error' || (!retry && m.text().includes('shared save not persisted'))) faults.push(m.text());
    if (/Floor 068/.test(m.text())) console.log(m.text());
  });
  // SwiftShader fallback. Keep the login animation, DOM, simulation and storage intact.
  if (sparse) await page.route('**/floor-068/stage.js', async route => {
    const response = await route.fetch();
    const body = (await response.text()).replace('render(hide) { renderer.info.reset();', 'render(hide) { camera.updateMatrixWorld(); return;');
    await route.fulfill({ response, body });
  });
  const tap = selector => page.locator(selector).tap({ timeout: 5000 });
  const local = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
  const read = () => page.evaluate(async () => {
    const {openSave} = await import('../../shared/aincrad-save/save.js');
    const save = openSave({floor:68, readOnly:true, legacy:null});
    try { return (await save.load()).doc; } finally { save.close(); }
  });
  const player = 'WATCH68';
  async function enter(first) {
    const input = page.locator('#sao-ls-id-input');
    await input.waitFor();
    if (first) {
      await input.fill(player);
      await input.press('Enter');
    } else {
      assert.equal(await input.inputValue(),player);
      await tap('.sao-ls-skip');
    }
    await page.waitForSelector('#veil.gone', {timeout:60000});
    await page.waitForSelector('.sao-ls-overlay', {state:'detached'});
    assert.ok(await page.evaluate(() => !globalThis.__f068 && document.activeElement.id==='view'));
    await tap('.th-menu');
    await page.waitForSelector('#window[open]');
    const name = await page.locator('#window [data-id]').textContent({timeout:3000});
    console.log('menu',name);
    await tap('#window [data-action="close"]');
    await page.waitForSelector('#window', {state:'hidden'});
    return name;
  }
  await page.goto(url);
  const name = await enter(true);
  const session = await page.context().newCDPSession(page);
  const finger = (type, touchPoints) => session.send('Input.dispatchTouchEvent', {type, touchPoints});
  await finger('touchStart', [{x:90,y:510}]);
  try {
    await finger('touchMove', [{x:90,y:440}]);
    await page.waitForSelector('.th-interact button[data-target="answer"]', {timeout:60000});
  } finally { await finger('touchEnd', []); }
  await tap('.th-interact button[data-target="answer"]');
  await tap('#talk[open] button.main');
  await page.waitForSelector('body.scene', {state:'attached'});
  await page.touchscreen.tap(195,380);
  await page.waitForSelector('body:not(.scene)', {state:'attached', timeout:5000});
  assert.ok((await local()).f068_relieved);
  const synced = () => page.waitForFunction(key => !JSON.parse(localStorage.getItem(key)).pendingClear, key, {timeout:5000});
  if (retry) {
    await page.locator('.sh-objective').filter({hasText:'通關尚未寫入'}).waitFor({timeout:5000});
    assert.equal((await local()).pendingClear, true);
    assert.equal(await read(), null);
    console.log('write failed, waiting for retry');
    await page.reload();
    assert.equal(await enter(false), player);
  }
  await synced();
  const doc = await read();
  assert.equal(doc.player.handle,player);
  assert.deepEqual(doc.progression.cleared_bosses,[68]);
  assert.ok(doc.progression.unlocked_floors.includes(69));
  assert.deepEqual(doc.progression.last_attack_bonuses,['item-f068-blank-nameplate']);
  assert.equal(doc.world_flags.flag_f068_mourner_defeated,true);
  assert.equal(doc.world_flags.flag_f068_relieved,true);
  assert.equal(doc.world_flags.flag_f068_waiting,false);
  assert.equal(doc.world_flags.flag_f068_door_tower_foot,false);
  assert.deepEqual(doc.inventory.items.map(it => [it.item_id, it.qty]), [['item-f068-blank-nameplate',1]]);
  console.log('cleared',doc?.player.handle,doc?.progression,doc?.inventory.items);
  await page.waitForLoadState('networkidle');
  await page.reload();
  const again = await enter(false);
  assert.ok((await local()).f068_relieved);
  const restored = await read();
  assert.deepEqual(restored.inventory, doc.inventory);
  assert.deepEqual(restored.progression, doc.progression);
  assert.equal(restored.save_meta.rev,doc.save_meta.rev);
  assert.ok(!(await local()).pendingClear);
  assert.equal(name, player);
  assert.equal(again, player);
  // Rotate after re-entry. Each tap must spend its own stamina cost just once.
  await page.setViewportSize({width:844, height:390});
  await tap('.th-menu');
  await tap('#window [data-action="map"]');
  await page.waitForSelector('#plan');
  await tap('#window [data-action="close"]');
  const stamina = () => page.evaluate(() => Math.round(new DOMMatrix(getComputedStyle(document.querySelector('#stamina')).transform).a * 100));
  for (const [button,cost] of [['.th-attack',18], ['.th-skill:has-text("重擊")',38], ['.th-skill:has-text("格開")',14], ['.th-dodge',24]]) {
    await page.waitForFunction(() => document.querySelector('#stamina').style.transform === 'scaleX(1)', null, {timeout:10000});
    await tap(button);
    await page.waitForFunction(() => document.querySelector('#stamina').style.transform !== 'scaleX(1)', null, {timeout:3000});
    const remaining = await stamina();
    console.log(button,remaining);
    assert.equal(remaining,100-cost);
  }
  assert.deepEqual(faults,[]);
  console.log('PASS session');
} finally { await browser.close(); }
