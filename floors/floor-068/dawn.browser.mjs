// Run with the floor 068 dev harness. Warp to the edge, then force a skipped ending.
import assert from 'node:assert/strict';

export default async function ({ page, ev, wait, key, shot, log }) {
  await ev(async () => {
    const g = __f068;
    await g.stage.prepare();
    g.warp(58, -46, 23, -Math.PI / 2, .05);
  });
  await wait(1);
  assert.ok(await ev(() => {
    const { clock, sky } = __f068.stage.daybreak;
    return clock.following && sky.group.visible && !sky.describe().hasProjection && sky.state.real.time.ms === clock.ms;
  }), 'the rim shows the real tower sky before the end of the watch');
  await key.tap('e');
  await page.waitForFunction(() => __f068.film?.age > 1);
  await shot('outside');
  await page.waitForFunction(() => __f068.film?.i === 1 && __f068.film.age > 2);
  await shot('clouds');
  await page.waitForFunction(() => !__f068.film);
  assert.ok(await ev(() => __f068.state.f068_edge));
  await ev(() => {
    const g = __f068;
    g.scenes.met = true;
    g.warp(0, 0, -160);
  });
  await wait(2);
  await ev(() => {
    const g = __f068;
    g.state.f068_mourner_defeated = true;
    g.scenes.handover('cut');
  });
  await page.waitForFunction(() => __f068.film?.i === 2 && __f068.film.age > .5);
  await key.tap('Escape');
  await wait(2);
  log(await ev(() => ({ dawn: __f068.stage.dawn, film: !!__f068.film, busy: __f068.busy })));
  assert.ok(await ev(() => !__f068.film && !__f068.busy && __f068.boss.gone && __f068.stage.dawn === 1));
}
