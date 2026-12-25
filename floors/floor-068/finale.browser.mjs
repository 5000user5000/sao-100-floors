// Floor 068 · MIT · AI-assisted · human_reviewed: false
import assert from 'node:assert/strict';

export default async function finale({ page, reload, key, ev, wait, until, press, mark, go, useTarget, show, kind }) {
  await go(-2,-126); await go(-2,-116); await go(-4.75,-116,.15); await go(-4.95,-118.7);
  await mark('weight');
  await until(() => __f068.pos.y < .1, null, { timeout: 15000 });
  await go(0,-119.4); await mark('watch'); await useTarget('fire:watch');
  await wait(3);
  assert.equal(await ev(() => __f068.state.fire), 'watch');
  await go(0,-125);
  assert.notEqual(await ev(() => __f068.pick.current?.id), 'line');
  await go(0,-135.5); await mark('line');
  assert.equal(await ev(() => __f068.state.reached), false);
  await useTarget('line');
  await until(() => !__f068.busy && __f068.boss.awake);
  await mark('inside');
  // Let the three invulnerable transitions pass and reserve the parry for the dash.
  const hold = new Set(['change','snuff','gone','stepout','dash']);
  const stages = new Set();
  const start = await ev(() => {
    const {boss,player,time} = __f068;
    return {boss:boss.hp, hero:player.hp, loaves:player.loaves, time};
  });
  assert.equal(start.boss,980);
  assert.equal(start.hero,100);
  assert.equal(start.loaves,3);
  let previous = start;
  const events = [];
  for (let i=0;i<1800;i++) {
    const f=await ev(() => {
      const {fight,player,boss:b}=__f068;
      return { time:__f068.time, hp:b.hp, stage:b.stage, phase:b.phase, d:fight.gap(b), age:b.age, opened:b.opened, loaves:player.loaves, hero:player.hp, sp:player.stamina, action:player.action, lock:fight.target===b };
    });
    if (!stages.has(f.stage)) { show(f); stages.add(f.stage); }
    if (previous.hero!==f.hero || previous.loaves!==f.loaves || f.phase==='broken' && previous.phase!=='broken') {
      events.push({at:f.time-start.time, phase:f.phase, hp:f.hero, loaves:f.loaves});
    }
    if (!f.hero || f.phase==='final') show({elapsed:f.time-start.time, hp:f.hero, loaves:f.loaves, events});
    previous = f;
    assert.ok(f.hero,'defeated by Mourner');
    if (f.phase==='final') { await press(); await mark('kneeling'); break; }
    const approach = f.lock && f.d>2.1 && !hold.has(f.phase);
    await press(approach ? ['w'] : []);
    if (!f.action) {
      if (f.phase==='broken' && !f.opened && f.d<3) await key.tap('j');
      else if (f.phase==='dash' && f.d<5) await key.tap('l');
      else if (f.hero<55 && f.loaves && !['windup','stepout','dash','charge'].includes(f.phase)) await key.tap('c');
      else if (!hold.has(f.phase) && f.d<3 && f.sp>=12) await key.tap('k');
    }
    await wait(.05);
  }
  assert.ok(await ev(() => __f068.boss.waiting), 'Mourner did not reach the final conversation');
  assert.deepEqual([...stages], [1,2,3]);
  const saved = () => ev(async () => (await import('./progress.js')).readProgress());
  const waiting = async () => {
    const s = await saved();
    assert.ok(s.reached && s.f068_waiting && !s.f068_mourner_defeated && !s.f068_door_ascent);
    assert.ok(await ev(() => __f068.boss.hp === 1 && !__f068.boss.awake && !__f068.fight.target));
  };
  await waiting();
  if (kind==='relieved') {
    await reload();
    await mark('resumed');
    assert.equal(await ev(() => __f068.quarter), 'watch');
    await waiting();
    await go(0,-139);
  }
  await until(() => __f068.boss.age>2 && !__f068.player.action);
  const [x,z] = await ev(() => [__f068.boss.pos.x,__f068.boss.pos.z]);
  await go(x,z,1.8,false);
  await useTarget('answer');
  const buttons = page.locator('#talk[open] button');
  const labels = await buttons.allTextContents();
  show(labels);
  assert.equal(labels.length, {cut:1,relieved:2,morning:3}[kind]);
  if (kind==='cut') {
    assert.match(labels[0], /去找她的名字|Go and find her name/);
    await key.tap('Escape');
    await until(() => !__f068.talk.open && !__f068.eye.photo);
    await key.tap('j'); await until(() => __f068.boss.hurt>0);
    await waiting();
    await until(() => !__f068.player.action);
    await wait(.65); await key.tap('j');
    await until(() => __f068.state.f068_mourner_defeated, null, {timeout:2000});
  } else {
    const main = page.locator('#talk[open] button.main');
    assert.match(await main.innerText(), kind==='relieved' ? /伊芙|Ive/ : /喚名鈴|calling bell/);
    await main.click({timeout:3000});
    await page.waitForFunction(() => __f068.state.f068_mourner_defeated, null, {timeout:5000});
  }
  assert.ok(await ev(() => !!__f068.film), 'handover has started');
  if (kind!=='morning') await key.tap('Space');
  await until(() => !__f068.busy && !__f068.film, null, {timeout:60000});
  await mark('daybreak');
  const result = await saved();
  assert.ok(result.f068_mourner_defeated && !result.f068_waiting);
  assert.equal(result.f068_relieved,kind!=='cut');
  assert.equal(result.f068_morning,kind==='morning');
  assert.equal(await ev(() => __f068.stage.flame === 0), kind === 'morning');
  assert.ok(await ev(() => {
    const { clock, sky, running } = __f068.stage.daybreak;
    return clock.following && !running && sky.northDeg === 0 && !sky.describe().hasProjection
      && sky.state.real.time.ms === clock.ms;
  }), 'the tower clock and compass must be restored after playing or skipping sunrise');
  assert.ok(await ev(() => !__f068.boss.waiting && !__f068.boss.body.visible && __f068.pick.current?.id!=='answer'), 'no prompt after departure');
  assert.equal(await ev(() => localStorage.getItem('dolvarren-068-v06')), null);
  await go(10.4,-182); await mark('door'); await useTarget('door:ascent');
  const title = await page.locator('#talk-title').innerText();
  show(title);
  assert.match(title, {cut:/無人應聲|No Answer/,relieved:/交班|The Watch Relieved/,morning:/天亮之前|Before the Morning/}[kind]);
  await until(() => __f068.mech.doors.get('ascent').k===1);
  assert.ok((await saved()).f068_door_ascent);
  await key.tap('Escape'); await go(10,-176); await mark('away');
}
