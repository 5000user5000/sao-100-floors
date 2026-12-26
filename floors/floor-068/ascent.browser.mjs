// Floor 068 Playwright harness, dev=1&cut=1. Seed a cleared save and warp to the exit.
import assert from 'node:assert/strict';

export default async function ({ page, ev, log, wait, shot, key }) {
  await ev(async () => {
    const { KEY, mend } = await import('./progress.js');
    const g = __f068, s = g.state;
    if (!g.dev || s.f068_mourner_defeated) throw Error('Start with a fresh dev session');
    const gate = g.things.list.find(q => q.id === 'door:ascent');
    gate.use();
    if (gate.label() || g.talk.open || g.mech.doors.get('ascent').goal || mend({ f068_door_ascent: true }).f068_door_ascent) throw Error('early access');
    Object.assign(s, { reached: true, f068_bell_birth: true, f068_bell_rest: true, f068_mourner_defeated: true,
      f068_morning: true, f068_relieved: true, seconds: 3723, falls: 7, returned: 12, taken: g.city.finds.slice(0, 3).map(f => f.id) });
    localStorage.setItem(KEY, JSON.stringify(s));
  });
  const visit = async () => {
    await page.reload();
    await page.waitForFunction(() => globalThis.__f068 && !__f068.busy && document.querySelector('#veil').classList.contains('gone'), null, { timeout: 60000 });
    await ev(() => __f068.warp(10.4, 0, -182, 0, .05));
    await wait(1.5);
    log(await ev(() => document.querySelector('#action').textContent));
    await key.tap('e');
    await page.waitForSelector('#talk[open]', { timeout: 4000 });
  };
  await visit();
  await page.waitForFunction(() => __f068.mech.doors.get('ascent').k === 1);
  await shot('ascent');
  const text = await page.locator('#talk-text').innerText();
  log(text);
  for (const value of ['1:02:', '7', '12 / 30', '3 / 35']) assert.ok(text.includes(value));
  await key.tap('Escape');
  await wait(.4);
  assert.equal(await ev(() => __f068.talk.open), false);
  await visit();
  assert.ok(await ev(() => __f068.state.f068_door_ascent && __f068.mech.doors.get('ascent').k === 1));
  await page.locator('#talk button').click();
  await key.down('w');
  await wait(1.5);
  await key.up('w');
  const z = await ev(() => __f068.pos.z);
  log('threshold', z);
  assert.ok(z < -182 && z > -184.4);
}
