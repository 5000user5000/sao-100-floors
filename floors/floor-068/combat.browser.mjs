// Run with the floor 068 Playwright harness in dev mode. Warps and forced attacks bypass normal progression.
import assert from 'node:assert/strict';

export default async function ({ page, ev, log, wait }) {
  for (const [width, height] of [[844, 390], [1280, 720], [390, 844]]) {
    await page.setViewportSize({ width, height });
    const gap = await ev(() => {
      const action = document.querySelector('#action'), sub = document.querySelector('#subtitle');
      action.hidden = false;
      action.style.display = 'block';
      action.textContent = 'E   Interact';
      sub.textContent = 'Subtitle';
      const gap = action.getBoundingClientRect().top - sub.getBoundingClientRect().bottom;
      action.style.removeProperty('display');
      return gap;
    });
    log(width, height, gap);
    assert.ok(gap > 0);
  }
  await page.setViewportSize({ width: 960, height: 540 });
  await ev(() => {
    const g = __f068;
    Object.assign(g.state, { f068_bell_birth: true, f068_bell_rest: true });
    g.scenes.met = true;
    g.warp(0, 0, -119, 0, .05);
  });
  await page.waitForFunction(() => __f068.boss.shroud?.ready);
  await ev(() => {
    const g = __f068;
    g.warp(0, 0, -160, 0, .05);
    g.boss.wake();
    g.boss.pos.set(0, 0, -166);
    g.boss.begin('bow');
  });
  await wait(.5);
  log(await ev(async () => {
    const g = __f068, b = g.boss;
    const check = (ok, name) => { if (!ok) throw Error(name); };
    const strip = g.scene.children.find(m => m.visible && m.scale.x === 2.3 && m.scale.y === 15);
    check(strip && g.fight.target === b, 'bow visible and locked');
    b.toll();
    check(!strip.visible, 'bow cancelled');
    b.broken = 0;
    b.begin('gone');
    const deadline = performance.now() + 15000;
    let frames = 0;
    while (b.shroud.away && performance.now() < deadline) {
      check(!g.fight.target, 'hidden target');
      await new Promise(requestAnimationFrame);
      frames++;
    }
    check(frames > 1 && g.fight.target === b, 'visible again');
    await new Promise(requestAnimationFrame);
    check(strip.visible, 'stepout');
    g.act('lock');
    b.toll();
    check(!strip.visible, 'stepout cancelled');
    b.broken = 0;
    b.begin('gone');
    g.act('lock');
    check(!g.fight.target, 'manual lock while hidden');
    b.age = b.span;
    await new Promise(requestAnimationFrame);
    check(!b.shroud.away && !g.fight.target, 'manual unlock');
    return { frames };
  }));
  await ev(() => __f068.warp(0, 90.05, -95, 0, .05));
  await wait(1);
  log(await ev(async () => {
    const g = __f068, f = g.fight.foes.find(q => q.l?.kind === 'captain');
    f.blow = (await import('./kinds.js')).blows.rush;
    f.enter('windup');
    await new Promise(requestAnimationFrame);
    const strip = g.scene.children.find(m => m.visible && m.scale.x === 1.5 && m.scale.y === f.blow.step * f.size + 1.6);
    if (!strip) throw Error('rush missing ' + f.phase);
    f.enter('reel');
    if (strip.visible) throw Error('rush still visible');
    return 'rush cancelled';
  }));

  // Force the last hit between the bell striking and its wave reaching the player.
  // Control case: the same wave still deals 20 damage while he fights.
  for (const finish of [false, true]) {
    const result = await ev(finish => {
      const g = __f068, b = g.boss;
      g.run(false);
      g.warp(0, 0, -172, 0, .05);
      g.fight.reset();
      b.reset();
      b.wake();
      b.begin('toll');
      b.age = .94;
      b.update(.02);
      if (finish) b.wound({damage:2000, poise:0, sure:true});
      for (let i=0; i<50; i++) g.tick(.02);
      return { waiting:b.waiting, hp:g.player.hp };
    }, finish);
    log('last wave', result);
    assert.deepEqual(result, {waiting:finish, hp:finish ? 100 : 80});
  }
}
