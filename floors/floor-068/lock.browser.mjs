// Floor 068 · MIT · AI-assisted · human_reviewed: false
// Isolated dev check. Warps to the registry gallery and reads the answer so that the lock can be opened on purpose.
import assert from 'node:assert/strict';

export default async function ({ page, ev, key, shot, reload, log }) {
  page.setDefaultTimeout(9000);
  const touch = await ev(() => __f068.touch), id = 'lock:locked';
  const stand = () => ev(() => { __f068.warp(-59, -20.4, -0.9, Math.PI / 2); });
  const bag = () => ev(() => { const { state } = __f068; return [state.plates, state.bag.bronze ?? 0, state.taken.filter(f => f === 'locked').length]; });
  const open = async () => {
    await page.waitForFunction(id => __f068.pick.current?.id === id, id);
    if (touch) await page.locator(`.th-interact button[data-target="${id}"]`).tap(); else await key.tap('e');
    await page.waitForFunction(() => __f068.things.locks.open);
  };
  // Aim with the real dial, then push while the hand is inside the window.
  const aim = async off => {
    const want = await ev(off => { const { state } = __f068.things.locks.lock; return (state.slots[state.stage].angle + off) % 360; }, off);
    if (touch) {
      const box = await page.locator('.lock svg').boundingBox(), a = want * Math.PI / 180, r = box.width * .36;
      await page.touchscreen.tap(box.x + box.width / 2 + Math.sin(a) * r, box.y + box.height / 2 - Math.cos(a) * r);
    } else {
      const now = () => page.locator('.lock svg').getAttribute('aria-valuenow').then(Number), gap = v => ((want - v + 540) % 360) - 180;
      for (let i = 0; i < 40 && Math.abs(gap(await now())) > 8; i++) { const g = gap(await now()), k = g > 0 ? 'ArrowRight' : 'ArrowLeft'; await page.keyboard.down(k); await page.waitForTimeout(Math.max(20, Math.min(900, Math.abs(g) * 8))); await page.keyboard.up(k); }
    }
  };
  const push = async () => {
    await page.waitForFunction(() => { const { lock } = __f068.things.locks, b = lock.beat(), s = lock.state.slots[lock.state.stage]; return b > s.at + .05 && b < s.at + .4; }, null, { polling: 15 });
    if (touch) await page.locator('.lock button').tap(); else await page.keyboard.press('e');
  };
  const stage = () => ev(() => { const { state } = __f068.things.locks.lock; return [state.stage, state.fails, state.status]; });

  await stand(); await open();
  const layout = await ev(() => { const box = document.querySelector('#talk'), r = box.getBoundingClientRect(); return { over: box.scrollWidth - box.clientWidth, tall: box.scrollHeight - box.clientHeight, top: r.top, bottom: innerHeight - r.bottom, moving: __f068.control.keys.size }; });
  log('layout', layout); assert.equal(layout.over, 0); assert.equal(layout.tall, 0, 'the dial must not need scrolling'); assert.ok(layout.top >= 0 && layout.bottom >= 0); assert.equal(layout.moving, 0);
  await aim(100); await push(); assert.deepEqual(await stage(), [0, 1, 'playing']);
  assert.match(await page.locator('#talk-text').innerText(), /偏右|Too far right/);
  assert.ok(await page.locator('.lock .left').getAttribute('d'));
  await shot('lock');
  // Leaving gives nothing, and the lock remembers.
  if (touch) await page.locator('#choices button').last().tap(); else await key.tap('Escape');
  await page.waitForFunction(() => !__f068.talk.open && !__f068.menu.open);
  await page.locator('.lock').waitFor({ state: 'detached' }); assert.deepEqual(await bag(), [0, 0, 0]);
  await open(); assert.deepEqual(await stage(), [0, 1, 'playing']);
  await aim(0); await push(); assert.equal((await stage())[0], 1);
  // Somebody comes at you: the page closes by itself, and a spring that has given stays given.
  await ev(() => { const { fight } = __f068; fight.calm = fight.engaged; fight.engaged = () => true; });
  await page.waitForFunction(() => !__f068.talk.open);
  await ev(() => { const { fight } = __f068; fight.engaged = fight.calm; });
  assert.deepEqual(await bag(), [0, 0, 0]);
  await open(); await aim(0); await push();
  await page.waitForFunction(() => !__f068.talk.open);
  assert.deepEqual(await bag(), [10, 2, 1]);
  await page.waitForTimeout(500);
  assert.notEqual(await ev(() => __f068.pick.current?.id), id);
  await reload(); await stand(); await page.waitForTimeout(500);
  assert.deepEqual(await bag(), [10, 2, 1]); assert.notEqual(await ev(() => __f068.pick.current?.id), id);
  await page.waitForFunction(() => __f068.built.props.children.some(m => m.userData.name === 'chest_open'));
  await ev(() => __f068.photo([-57.8, -19, 0.2], [-60.4, -20, -0.9])); await shot('opened');
}
