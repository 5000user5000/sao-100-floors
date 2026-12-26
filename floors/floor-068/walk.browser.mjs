// Isolated dev session. Northern routes and endings need existing progress. Read game state for steering and assertions only. No warps or stat changes.
import finale from './finale.browser.mjs';
import assert from 'node:assert/strict';

export default async function ({ page, key, ev, wait, log, shot, args, ending, reload, until = page.waitForFunction.bind(page) }) {
  const read = () => ev(() => {
    const { pos, eye, player, fight, quarter, pick, state, mech } = __f068;
    return { x: pos.x, y: pos.y, z: pos.z, yaw: eye.yaw, hp: player.hp, action: player.action, quarter,
      prompt: pick.current?.id, birth: state.f068_bell_birth, lift: mech.lifts.find(l => l.id === 'tower')?.k,
      foes: fight.foes.filter(f => f.engaged && f.hp > 0 && !f.boss).map(f => [f.id, Math.round(fight.gap(f)*10)/10, f.hp]) };
  });
  const landing = id => ev(id => {
    const { x, z } = __f068.mech.lifts.find(l => l.id === id);
    return { x, z };
  }, id);
  async function checkGuardianLift(id, visible) {
    const status = await ev(id => {
      const l = __f068.mech.lifts.find(l => l.id === id);
      return [!!__f068.state[l.reveal], l.body.visible, l.cap.visible, l.seal.visible];
    }, id);
    assert.deepEqual(status, [visible, visible, visible, !visible], id + ' guardian lift');
  }
  const held = new Set();
  async function press(keys = []) {
    for (const k of held) if (!keys.includes(k)) { await key.up(k); held.delete(k); }
    for (const k of keys) if (!held.has(k)) { await key.down(k); held.add(k); }
  }
  const show = s => log(JSON.stringify(s, (_, v) => typeof v === 'number' ? +v.toFixed(2) : v));
  async function go(x,z,r=.45,run=true,attack=true) {
    const limit = Date.now()+18000; let best = Infinity, since = Date.now();
    for (;;) {
      const s = await read(), dx = x-s.x, dz = z-s.z, d = Math.hypot(dx,dz);
      if (d < r) return;
      if (Date.now()>limit) throw Error("timeout "+[x,z]);
      if (attack && s.hp && s.foes.some(([id,d]) => d!=null && d<2.3 && (s.quarter === 'leads' && id.startsWith('archer') || /reaper|knifeman|quarryman|kneeler|hanged/.test(id)))) {
        await press(); await key.tap(s.quarter!=='tower' && s.quarter!=='ridge' && s.foes.some(([id,d,hp])=>d!=null && d<2.3 && hp>=48) ? 'k' : 'j'); await wait(.18); since=Date.now(); continue;
      }
      if (!s.hp || Date.now()-since > 2500) throw Error('blocked towards '+[x,z]);
      if (d < best-.1) { best=d; since=Date.now(); }
      const a = Math.round((Math.atan2(dx,-dz)+s.yaw)*4/Math.PI);
      const keys = [...['w','wd','d','ds','s','sa','a','aw'][(a%8+8)%8]];
      if (run && d>1) keys.push('Shift');
      await press(keys);
      await wait(d<1 ? .032 : .065);
    }
  }
  async function mark(name) { await press(); await wait(.12); log(name); show(await read()); await shot(name); }
  async function duel(kind) {
    await press();
    for (let i=0;i<1800;i++) {
      const f=await ev(kind => {
        const {fight,player}=__f068, b=fight.foes.find(q=>q.l?.kind===kind);
        return { hp:b.hp, phase:b.phase, attack:b.last, remaining:b.blow?.wind-b.age, d:fight.gap(b), age:b.age, opened:b.opened, loaves:player.loaves, hero:player.hp, sp:player.stamina, action:player.action };
      },kind);
      if (!f.hero || !f.hp) { show(f); assert.ok(f.hero,'defeated by '+kind); return; }
      if (i%100===0) show(f);
      if (!f.action && f.phase==='windup' && f.remaining<.16 && f.attack!=='dive') {
        if (f.attack==='pound' && f.remaining>.10) { await wait(.016); continue; }
        if (f.attack==='pound') { await key.down('d'); await key.tap('Space'); await key.up('d'); }
        else await key.tap('l');
      } else if (!f.action && f.phase==='strike' && f.attack==='dive' && f.age>.43) { await key.down('w'); await key.tap('Space'); await key.up('w'); }
      else if (!f.action && f.phase==='broken' && !f.opened) {
        if (f.d<3) await key.tap('j'); else await key.tap('w',.12);
      } else if (!f.action && ['reel','roar'].includes(f.phase) && f.age<.95 && f.hero<60 && f.loaves) await key.tap('c');
      else if (!f.action && ['recover','reel','roar'].includes(f.phase) && f.age<.9 && f.d<3.2 && f.sp>=62) await key.tap('k');
      else if (!f.action && f.phase==='stalk' && f.d>3) await key.tap('w',.09);
      await wait(.04);
    }
    throw Error(kind+' timeout');
  }
  async function useTarget(id) {
    await press();
    await until(id => __f068.pick.current?.id === id, id, { timeout: 3500 });
    await key.tap('e');
  }
  async function village() {
    const bag = () => ev(() => {
      const {state,player}=__f068;
      return {plates:state.plates,lost:state.lost,fallen:state.falls,returned:state.returned,max:player.max,bag:state.bag};
    });
    await go(-3,12,1.8); await press();
    for(let i=0;i<30 && !(await bag()).plates;i++) { await key.tap('j'); await wait(.14); }
    assert.ok((await bag()).plates);
    await go(10,0,1.2,true,false); await press(); await mark('fall-site'); await key.tap('j');
    await until(()=>__f068.state.falls>0,null,{timeout:35000});
    const dropped=await bag(); show(dropped);
    assert.ok(dropped.lost && dropped.plates===0);
    await until(()=>__f068.player.hp>0 && !__f068.busy && __f068.quarter==='hearth');
    await go(0,16); const [x,,z]=dropped.lost.at;
    await go(x,z,1.6); await mark('recover'); await useTarget('lost'); await wait(.2);
    const recovered=await bag(); show(recovered);
    assert.ok(!recovered.lost && recovered.plates>=dropped.lost.n);
    for (const [a,b] of [[3.3,-8.7],[-14.4,-.5],[-15.1,-16.3]]) {
      await go(a,b,1.55); await press();
      const old=(await bag()).plates;
      for(let i=0;i<20 && (await bag()).plates===old;i++) { await key.tap('j'); await wait(.16); }
    }
    await go(20,-12); await go(22,-22.7); await mark('stall'); await useTarget('find:plaza_stall'); await wait(.3);
    await go(20,-12); await go(0,16); await go(0,49.5); await go(10.96,51,.16);
    const visit = async (id, option, name) => {
      await mark(id);
      await useTarget('talk:' + id);
      await page.locator('#talk[open] button.main').click({timeout:3000});
      const choice = page.locator('#talk[open] button').filter({ hasText: option });
      await choice.waitFor({ timeout: 3000 });
      await shot(name);
      await choice.click({timeout:2500});
      await key.tap('Escape');
      await until(() => !__f068.talk.open && !__f068.menu.open);
      const result = await bag(); show(result);
      return result;
    };
    const before = await bag();
    assert.ok(before.plates >= 9, 'need 5 plates for Oren and 4 for the pedlar');
    const returned = await visit('oren', /^(生命|Health)/, 'returning');
    assert.equal(returned.returned, 1);
    assert.equal(returned.plates, before.plates - 5);
    assert.equal(returned.max, before.max + 12);
    await go(9,58);
    const bought = await visit('pedlar', /^(暖石|Warm stone)/, 'shop');
    assert.equal(bought.plates, returned.plates - 4);
    assert.equal(bought.bag.warmstone, 1);
    const saved = await ev(async () => (await import('./progress.js')).readProgress());
    assert.equal(saved.plates, bought.plates);
    assert.equal(saved.vigour, 1);
    assert.equal(saved.bag.warmstone, 1);
    await go(6,54);
    await mark('away');
  }
  // Begin north with both bells already rung. 'works' resumes from that fire.
  async function north() {
    assert.ok(await ev(() => __f068.mech.bridge.down), 'the bridge must be down');
    await go(0,-39); await go(0,-71); await mark('bridge');
    await go(0,-95.8); await mark('court');
    await go(9,-99); await go(23,-101.8); await go(30,-101.8);
    await go(32,-99.5,.22); await go(37,-99.5); await mark('hall');
    await go(37,-112); await go(37,-124); await go(42,-125); await go(42,-120);
    await go(45,-120); await go(45,-132); await mark('upper');
    await go(35.2,-132); await go(35.2,-120); await mark('roof');
    await eatIfHurt();
    await go(20,-120); await go(20,-138); await mark('archer'); await eatIfHurt();
    await go(20,-163); await mark('pier'); await eatIfHurt();
    await climb('pier',19.7);
    await go(22.1,-162,.19); await go(15,-162,.21); await go(15,-163.1,.21,false);
    await climb('clerestory',31.2);
    await go(14.75,-141); await press(); await eatIfHurt();
    await go(14.75,-126); await go(5,-126); await mark('works');
    await clockworks();
  }
  async function eatIfHurt() {
    if ((await read()).hp < 80 && await ev(() => __f068.player.loaves > 0)) {
      await key.tap('c'); await wait(1.6);
    }
  }
  async function climb(id, height) {
    await useTarget('foot:' + id);
    await press(['w','Shift']);
    await until(y => !__f068.mech.climb && __f068.pos.y >= y-.05, height, {timeout:6000});
    await mark(id + '-top');
  }
  async function spiral(direction) {
    for (let i=0; i<=120; i++) {
      const a = .5 + direction * Math.PI*10*i/120;
      await go(1.4*Math.sin(a), -156.8+1.4*Math.cos(a), .23, false);
    }
  }
  async function clockworks() {
    assert.equal((await read()).quarter,'works');
    await eatIfHurt();
    await go(-2,-126); await go(-2,-114.45,.12); await go(-6.9,-114.45,.18);
    await go(-6.9,-129.1); await go(7,-129.1); await go(7,-114.3); await mark('crown');
    await go(5,-114.6); await go(-7,-114.6); await go(-7,-129);
    await go(0,-129); await go(0,-132.2); await mark('hoist');
    await until(() => __f068.pos.y > 90, null, {timeout:15000});
    await mark('hand');
    await go(0,-154.9,.23); await mark('tip'); await spiral(-1);
    await mark('moon'); assert.equal((await read()).quarter,'moon');
    await go(2.9,-154.9,.2); await go(3,-160); await go(-2.3,-160); await mark('moon-fire');
    assert.equal((await read()).prompt,'fire:moon');
    await go(3,-160); await go(2.9,-154.9,.2); await go(.73,-155.65,.2,false);
    await spiral(1); await go(0,-154.4); await mark('back');
    await go(0,-134.8); await go(2,-134.9); await go(2,-129.25); await go(0,-128.8);
    await go(0,-115); await mark('watchman'); await go(0,-66); await mark('hub');
    await go(0,-63.3); await go(3.3,-62); await go(3.3,-56.6); await go(3.64,-53.4);
    await mark('cable'); await useTarget('car:0');
    await until(() => __f068.state.f068_car_down && !__f068.mech.riding, null, {timeout:20000});
    await mark('back-home'); assert.equal((await read()).quarter,'hearth');
  }
  try {
    await mark('start');
    for (const k of ['m','i','Escape']) {
      await key.tap(k); await wait(.15);
      assert.ok(await ev(() => __f068.menu.open), k);
      await key.tap('Escape'); await wait(.2);
      assert.ok(!await ev(() => __f068.menu.open));
    }
    await page.mouse.move(400,220); await page.mouse.down(); await page.mouse.move(400,255,{steps:5}); await page.mouse.up();
    if (ending) return await finale({ page, reload, key, ev, wait, until, press, mark, go, useTarget, show, kind: args[0] });
    if (args[0]==='works') return await clockworks();
    await go(0,16); await mark('plaza');
    if (args[0]==='north') return await north();
    if (args[0]==='village') return await village();
    if (args[0]==='west' || args[0]==='bells') {
      await go(-23.4,5.4); await go(-36.4,5.4,.28); await go(-36.8,15.4); await mark('lanes');
      if((await read()).hp<75) { await key.tap('c'); await wait(1.6); }
      await go(-40.5,19.8); await go(-44,21.6); await go(-55.8,20); await go(-56.7,18.8);
      await go(-56.7,13); await go(-51.3,7.2); await go(-51.4,4.5); await mark('well');
      await key.tap('e'); await wait(.6); await press(['s','Shift']);
      await until(() => __f068.pos.y < -17.95, null, {timeout:4000});
      await mark('bottom');
      if ((await read()).hp<70) { await key.tap('c'); await wait(1.6); }
      await go(-53,8.1); await go(-52,10.4); await go(-12,10.4); await go(0,13.5); await go(6,16.5);
      await mark('chapel');
      for(let n=0;n<55;n++) {
        const s=await read();
        if (s.prompt?.startsWith('fire:')) break;
        if (!s.hp) throw Error('death before chapel');
        if (s.foes.some(([,d])=>d!=null&&d<2.8)) await key.tap('j');
        else if (!s.foes.length) await go(6.3,16.7);
        await wait(.2);
      }
      await key.tap('e'); await wait(3); await mark('chapel-fire');
      assert.ok(await ev(()=>!!__f068.seat),'chapel fire');
      await go(-3,10); await go(-12,-8); await go(-23.4,-13.5); await go(-34.2,-14.4); await go(-36,-16.2);
      await go(-37,-21.6); await go(-59.4,-21.6); await go(-59.4,-5.4); await go(-58.5,-5.4); await go(-53.6,-6.4); await go(-53.6,-9); // Round the end of the desk, not through it.
      await mark('registry');
      await go(-52.2,-4.5); await go(-50.4,-1.8); await go(-45.9,2.7); await go(-45.9,20.7); await mark('crypt'); if ((await read()).hp<85) { await key.tap('c'); await wait(1.6); }
      await go(-39.6,24.3); await go(-14.4,25.2); await go(0,27); await go(5.4,24.3);
      await go(14.4,24.3); await go(15.3,25.2); await go(15.3,35);
      await checkGuardianLift('rope', false); await mark('digger'); await go(13,38); await press();
      await duel('digger'); await go(8.6,42.6); await mark('rest-bell');
      await checkGuardianLift('rope', true);
      await key.tap('e'); await wait(.8); assert.ok(await ev(()=>__f068.state.f068_bell_rest));
      await page.waitForFunction(()=>!!__f068.film); await key.tap('Escape'); await wait(.4);
      const well = await landing('rope');
      await go(15.5,well.z); await go(well.x,well.z,.26); await mark('rope'); await until(()=>__f068.pos.y>=5.99,null,{timeout:15000});
      await mark('home'); assert.equal((await read()).quarter,'hearth');
      if (args[0]==='west') return;
      await go(15.5,well.z); await go(13,45); await go(9,46.5); await go(1.4,46.5);
      await useTarget('fire:hearth'); await wait(1.2);
      assert.ok(await ev(() => __f068.seat?.id === 'hearth'));
      await go(0,16); await mark('second-plaza');
    }
    // Line up with the ramp arch even when the return from the hoist leaves the camera oblique.
    await go(15.3,8.1); await go(26,6); await go(35,6,.3); await go(51,6); await go(56,10); await mark('foundling');
    await go(58.5,20.7); await go(64.8,23.4); await go(69.5,23); await mark('ridge');
    await go(71.9,17); await go(72,6); await go(74.8,4); await go(74.8,-3.3); await go(78.4,-3.3,.29); await go(78.3,-5.4); await go(78,-14.6); await go(76,-16.3); await go(71.4,-16.3); await go(69.6,-18.6);
    await go(66.8,-23); await mark('watch');
    await go(58,-24); await go(50.7,-31.3); await mark('tower'); if ((await read()).hp < 70) { await key.tap('c'); await wait(1.6); }
    for(let i=0;i<=43;i++) {
      if ([22,36].includes(i)) {
        await press(); await wait(.7); await mark('step'+i);
        if ((await read()).hp<80) { await key.tap('c'); await wait(1.55); }
      }
      const a=1.2054+(Math.PI*4-.9)*i/44;
      await go(46+6.35*Math.sin(a),-36+6.35*Math.cos(a),.52);
    }
    await press(); await checkGuardianLift('tower', false); await mark('stairs'); if ((await read()).foes.some(([id])=>id.startsWith('belfry'))) await duel('belfry');
    // A dive can leave us on the outer lip at y=42, still across the stair railing.
    const stair = await read();
    if (stair.y<41.95 || stair.z>-31.1) { await go(49.7,-31.1); await go(49.2,-33.4); }
    await go(46,-32.5); await mark('bell'); await checkGuardianLift('tower', true);
    await key.tap('e'); await wait(.8);
    assert.ok((await read()).birth, 'birth bell');
    await page.waitForFunction(() => !!__f068.film);
    await key.tap('Escape'); await wait(.4);
    const bay = await landing('tower');
    await go(46,-36,.45); await go(bay.x,bay.z,.26); await mark('lift');
    await until(() => __f068.pos.y < .1, null, {timeout:18000});
    await mark('base'); assert.equal((await read()).quarter,'tower'); await go(46,bay.z);
    await go(42,-35.2); await mark('fire');
    await key.tap('e'); await wait(3); await mark('rest');
    assert.ok(await ev(() => __f068.state.f068_fire_tower));
    await go(40.7,-30.7); await mark('tower-door');
    await key.tap('e'); await wait(1.4);
    await go(34,-24); await go(31,-21.5); await go(25.4,-21.5); await mark('gate');
    await key.tap('e'); await wait(1.4);
    await go(21,-21.5); await mark('return');
    assert.equal((await read()).quarter,'square');
    if (args[0]==='bells') {
      assert.ok(await ev(() => __f068.state.f068_bell_rest && __f068.mech.bridge.down));
      await go(0,-21.5); await go(0,-55); await mark('crossing');
      assert.equal((await read()).quarter,'bridge');
    }
  } catch (e) { await mark('stop'); throw e; }
  finally { await press(); }
}
