// Floor 068 · MIT · AI-assisted · human_reviewed: false
// Isolated menu rendering only. No WebGL or game progress. Serve docs and run like session.browser.mjs.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright-core');
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' });
const url = 'http://127.0.0.1:' + Number(process.env.PORT || 8000) + '/demos/floor-068/?dev=1&lang=';
try {
  for (const lang of ['zh', 'en']) {
    const page = await browser.newPage({ viewport: { width: 1120, height: 630 }, hasTouch: true, deviceScaleFactor: 2 });
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.route('**/floor-068/main.js', route => route.fulfill({ body: '', contentType: 'text/javascript' }));
    await page.goto(url + lang);
    await page.evaluate(async () => {
      const { systemMenu, defaults } = await import('./panel.js');
      const { layers } = await import('./chart.js');
      const { areas } = await import('./lore.js');
      const { createExploration } = await import('../../shared/exploration/exploration.js');
      const seen = createExploration({ storage: null, readOnly: true });
      seen.enterFloor(68, 'hearth');
      const data = { area: 'hearth', state: {}, pos: { x: 0, z: 49.5 }, level: id => seen.level(68, id) };
      const menu = systemMenu({ sheet: document.querySelector('#window'), prefs: defaults, look: () => data });
      const proto = CanvasRenderingContext2D.prototype;
      const { setTransform, fillText } = proto;
      window.ink = [];
      proto.setTransform = function (...args) { ink.length = 0; return setTransform.call(this, ...args); };
      proto.fillText = function (name, x, y) {
        const width = this.measureText(name).width, size = Number(/(\d+)px/.exec(this.font)[1]);
        const left = this.textAlign === 'center' ? x - width / 2 : x;
        ink.push({name, left, right: left + width, y, size});
        return fillText.call(this, name, x, y);
      };
      Object.assign(window, { menu, data, seen, areas, layers });
      menu.show('map');
    });
    const canvas = page.locator('#plan');
    const inspect = async () => {
      await page.waitForFunction(() => ink.length && document.querySelector('#plan').width === 2 * document.querySelector('#plan').clientWidth);
      const result = await page.evaluate(() => {
        const box = document.querySelector('#plan'), labels = ink.filter(l => Object.values(areas).includes(l.name));
        const layer = document.querySelector('.layers [aria-pressed=true]').dataset.action.slice(6);
        const expected = layers[layer].zones.filter(id => seen.level(68, id) !== 'hidden').map(id => areas[id]);
        return { labels, expected, ink, width: box.clientWidth, height: box.clientHeight };
      });
      assert.deepEqual(result.labels.map(l => l.name).sort(), result.expected.sort());
      for (const l of result.ink) {
        assert.ok(l.size >= 12 && l.left >= 0 && l.right <= result.width && l.y >= 7 && l.y < result.height - 6, l.name);
      }
      for (const [i, a] of result.labels.entries()) {
        assert.ok(a.size >= 14);
        for (const b of result.labels.slice(i+1)) {
          assert.ok(a.right <= b.left || a.left >= b.right || Math.abs(a.y - b.y) >= 19, a.name + ' / ' + b.name);
        }
      }
    };
    const snapshot = () => canvas.evaluate(c => c.toDataURL());
    const first = await snapshot();
    await inspect();
    await page.evaluate(() => { seen.chart(68, ['bridge']); menu.show('map'); });
    await inspect();
    assert.equal(await page.evaluate(() => seen.canTravel(68, 'bridge')), false);
    await page.evaluate(() => {
      for (const layer of Object.values(layers)) for (const id of layer.zones) seen.visit(68,id);
      menu.show('map');
    });
    await inspect();
    const before = await snapshot();
    assert.notEqual(first, before);
    await page.evaluate(() => { data.bridgeDown = true; menu.show('map'); });
    await inspect();
    const fit = await snapshot();
    assert.notEqual(before, fit, 'moving leaf should appear over the gap');
    await page.locator('[data-scale="1.5"]').click();
    const zoom = await snapshot();
    assert.notEqual(fit, zoom);
    await canvas.focus();
    await page.keyboard.press('ArrowUp');
    assert.notEqual(zoom, await snapshot());
    const box = await canvas.boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.wheel(0, -120);
    await page.mouse.down();
    const wheel = await snapshot();
    await page.mouse.move(x, y - 60);
    await page.mouse.up();
    assert.notEqual(wheel, await snapshot());
    await page.locator('[data-scale="0"]').click();
    assert.ok(fit === await snapshot(), "reset restores all pixels");
    const cdp = await page.context().newCDPSession(page);
    for (const [type, distance] of [['touchStart', 40], ['touchMove', 85], ['touchEnd', 0]]) {
      await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: distance ? [ { x:x-distance, y, id:1 }, { x:x+distance, y, id:2 } ] : [] });
    }
    assert.notEqual(fit, await snapshot(), 'pinch did not change the map');
    await page.locator('[data-scale="0"]').tap();
    for (const [width, height] of [[390,844], [844,390], [667,375], [320,568]]) {
      await page.setViewportSize({width,height});
      for (const id of ['city', 'above', 'below']) {
        await page.locator('[data-action="layer-' + id + '"]').tap();
        await inspect();
      }
    }
    await page.keyboard.press('Escape');
    await canvas.waitFor({state:'hidden'});
    assert.deepEqual(errors, []);
    await page.close();
    console.log('PASS chart', lang);
  }
} finally { await browser.close(); }
