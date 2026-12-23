// Floor 068 · MIT · AI-assisted · human_reviewed: false
// Isolated dev UI check only. Warps to both counters, supplies plates and simulates quota failure.
import assert from 'node:assert/strict';

export default async function ({ page, ev, key, shot, log }) {
  const touch = await ev(() => {
    const g = globalThis.__f068;
    if (!g?.dev || g.state.returned || g.state.stock) throw Error('Use a fresh isolated dev page');
    g.state.plates = 9;
    return g.touch;
  });
  const click = locator => touch ? locator.tap({ timeout: 4000 }) : locator.click({ timeout: 4000 });
  const result = () => ev(() => {
    const { state, player } = __f068;
    return [state.plates, state.returned, player.max, state.bag.warmstone ?? 0];
  });
  for (const [id, x, z, label, expected] of [
    ['oren', 10.9, 51, /^(生命|Health)/, [4, 1, 112, 0]],
    ['pedlar', 9, 58, /^(暖石|Warm stone)/, [0, 1, 112, 1]],
  ]) {
    await ev(([x, z]) => __f068.warp(x, 6, z), [x, z]);
    await page.waitForFunction(id => __f068.pick.current?.id === 'talk:' + id, id);
    if (touch) await click(page.locator(`.th-interact button[data-target="talk:${id}"]`));
    else await key.tap('e');
    await click(page.locator('#talk[open] button.main'));
    const button = page.locator('#talk[open] button').filter({ hasText: label });
    await button.waitFor({ timeout: 3000 });
    await key.tap('w', .2);
    const view = await ev(id => {
      const g = __f068, person = g.folk.people[id], point = g.eye.project(person.pos, person.up);
      const box = document.querySelector('#talk'), rect = box.getBoundingClientRect();
      return { x: point.x * innerWidth, y: point.y * innerHeight, left: rect.left, top: rect.top,
        overflow: box.scrollWidth - box.clientWidth, moving: g.control.keys.size };
    }, id);
    log(id, view);
    assert.ok(view.x > 0 && view.y > 0 && (view.x < view.left || view.y < view.top));
    assert.equal(view.overflow, 0);
    assert.equal(view.moving, 0);
    await shot(id);
    const before = await result();
    await ev(async () => {
      const { KEY } = await import('./progress.js');
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (key === KEY) {
          Storage.prototype.setItem = set;
          throw new DOMException('Test quota', 'QuotaExceededError');
        }
        return set.call(this, key, value);
      };
    });
    await click(button);
    assert.deepEqual(await result(), before);
    assert.match(await page.locator('#talk-text').innerText(), /無法儲存|Could not save/);
    await click(button);
    assert.deepEqual(await result(), expected);
    if (touch) await click(page.locator('#talk button').last());
    else await key.tap('Escape');
    await page.waitForFunction(() => !__f068.talk.open && !__f068.menu.open);
  }
  assert.deepEqual(await ev(async () => {
    const { readProgress } = await import('./progress.js');
    const s = readProgress();
    return [s.plates, s.vigour, s.bag.warmstone, localStorage.getItem('dolvarren-068-v06')];
  }), [0, 1, 1, null]);
}
