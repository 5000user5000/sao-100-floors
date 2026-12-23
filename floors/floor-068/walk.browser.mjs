// Fresh dev session. Read game state for steering and assertions only. No warps or stat changes.
import assert from 'node:assert/strict';

export default async function ({ page, key, ev, wait, log, shot, args }) {
  const read = () => ev(() => {
    const { pos, eye, player, fight, quarter, pick, state, mech } = __f068;
    return { x: pos.x, y: pos.y, z: pos.z, yaw: eye.yaw, hp: player.hp, action: player.action, quarter,
      prompt: pick.current?.id, birth: state.f068_bell_birth, lift: mech.lifts.find(l => l.id === 'tower')?.k,
      foes: fight.foes.filter(f => f.engaged && f.hp > 0 && !f.boss).map(f => [f.id, Math.round(fight.gap(f)*10)/10, f.hp]) };
  });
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
      if (attack && s.hp && s.foes.some(([id,d]) => d!=null && d<2.3 && /reaper|knifeman|quarryman|kneeler|hanged/.test(id))) {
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
        if (f.attack==='pound' && f.remaining>.10) continue;
        if (f.attack==='pound') { await key.down('d'); await key.tap('Space'); await key.up('d'); }
        else await key.tap('l');
      } else if (!f.action && f.phase==='strike' && f.attack==='dive' && f.age>.43) { await key.down('w'); await key.tap('Space'); await key.up('w'); }
      else if (!f.action && f.phase==='broken' && !f.opened) {
        if (f.d<3) await key.tap('j'); else await key.tap('w',.12);
      } else if (!f.action && ['reel','roar'].includes(f.phase) && f.age<.95 && f.hero<60 && f.loaves) await key.tap('f');
      else if (!f.action && ['recover','reel','roar'].includes(f.phase) && f.age<.9 && f.d<3.2 && f.sp>=62) await key.tap('k');
      else if (!f.action && f.phase==='stalk' && f.d>3) await key.tap('w',.09);
      await wait(.04);
    }
    throw Error(kind+' timeout');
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
    await page.waitForFunction(()=>__f068.state.falls>0,null,{timeout:35000});
    const dropped=await bag(); show(dropped);
    assert.ok(dropped.lost && dropped.plates===0);
    await page.waitForFunction(()=>__f068.player.hp>0 && !__f068.busy && __f068.quarter==='hearth');
    await go(0,16); const [x,,z]=dropped.lost.at;
    await go(x,z,1.6); await mark('recover'); await key.tap('e'); await wait(.2);
    const recovered=await bag(); show(recovered);
    assert.ok(!recovered.lost && recovered.plates>=dropped.lost.n);
    for (const [a,b] of [[3.3,-8.7],[-14.4,-.5],[-15.1,-16.3]]) {
      await go(a,b,1.55); await press();
      const old=(await bag()).plates;
      for(let i=0;i<20 && (await bag()).plates===old;i++) { await key.tap('j'); await wait(.16); }
    }
    await go(20,-12); await go(22,-22.7); await mark('stall'); await key.tap('e'); await wait(.3);
    await go(20,-12); await go(0,16); await go(0,49.5); await go(10.9,51); await mark('oren');
    await key.tap('e'); await wait(.5);
    const visit = async index => {
      await page.locator('#talk button.main').click({timeout:3000}); await wait(.5);
      const buttons=page.locator('#talk button'); log(await buttons.allTextContents());
      await buttons.nth(index).click({timeout:2500}); await wait(.3); show(await bag());
      await key.tap('Escape'); await wait(.5);
    };
    await visit(0);
    assert.equal((await bag()).returned,1);
    await go(9,58); await mark('pedlar'); await key.tap('e'); await wait(.5);
    if ((await bag()).plates>=4) { await visit(1); assert.equal((await bag()).bag.warmstone,1); }
    else { await page.locator('#talk button.main').click({timeout:3000}); await wait(.5); await mark('shop'); await key.tap('Escape'); }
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
    await go(0,16); await mark('plaza');
    if (args[0]==='village') return await village();
    if (args[0]==='west') {
      await go(-23.4,5.4); await go(-36.4,5.4,.28); await go(-36.8,15.4); await mark('lanes');
      if((await read()).hp<75) { await key.tap('f'); await wait(1.6); }
      await go(-40.5,19.8); await go(-44,21.6); await go(-55.8,20); await go(-56.7,18.8);
      await go(-56.7,13); await go(-51.3,7.2); await go(-51.4,4.5); await mark('well');
      await key.tap('e'); await wait(.6); await press(['s','Shift']);
      await page.waitForFunction(() => __f068.pos.y < -17.95, null, {timeout:4000});
      await mark('bottom');
      if ((await read()).hp<70) { await key.tap('f'); await wait(1.6); }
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
      await go(-37,-21.6); await go(-59.4,-21.6); await go(-59.4,-5.4); await go(-58.5,-5.4); await go(-53.6,-9);
      await mark('registry');
      await go(-52.2,-4.5); await go(-50.4,-1.8); await go(-45.9,2.7); await go(-45.9,20.7); await mark('crypt'); if ((await read()).hp<85) { await key.tap('f'); await wait(1.6); }
      await go(-39.6,24.3); await go(-14.4,25.2); await go(0,27); await go(5.4,24.3);
      await go(14.4,24.3); await go(15.3,25.2); await go(15.3,35);
      await mark('digger'); await go(13,38); await press();
      await duel('digger'); await go(8.6,42.6); await mark('rest-bell');
      await key.tap('e'); await wait(.8); assert.ok(await ev(()=>__f068.state.f068_bell_rest));
      await page.waitForFunction(()=>__f068.film); await key.tap('Escape'); await wait(.4);
      await go(13,42); await mark('rope'); await page.waitForFunction(()=>__f068.pos.y>=5.99,null,{timeout:15000});
      await mark('home'); assert.equal((await read()).quarter,'hearth');
      return;
    }
    await go(15.3,8.1); await go(26,6); await go(51,6); await go(56,10); await mark('foundling');
    await go(58.5,20.7); await go(64.8,23.4); await go(69.5,23); await mark('ridge');
    await go(71.9,17); await go(72,6); await go(74.8,4); await go(74.8,-3.3); await go(78.4,-3.3,.29); await go(78.3,-5.4); await go(78,-14.6); await go(76,-16.3); await go(71.4,-16.3); await go(69.6,-18.6);
    await go(66.8,-23); await mark('watch');
    await go(58,-24); await go(50.7,-31.3); await mark('tower'); if ((await read()).hp < 70) { await key.tap('f'); await wait(1.6); }
    for(let i=0;i<=43;i++) {
      if ([22,36].includes(i)) {
        await press(); await wait(.7); await mark('step'+i);
        if ((await read()).hp<80) { await key.tap('f'); await wait(1.55); }
      }
      const a=1.2054+(Math.PI*4-.9)*i/44;
      await go(46+6.35*Math.sin(a),-36+6.35*Math.cos(a),.52);
    }
    await press(); await mark('stairs'); if ((await read()).foes.some(([id])=>id.startsWith('belfry'))) await duel('belfry');
    if ((await read()).y<41.95) await go(48.7,-30.5); await go(46,-32.5); await mark('bell');
    await key.tap('e'); await wait(.8);
    assert.ok((await read()).birth, 'birth bell');
    await page.waitForFunction(() => __f068.film);
    await key.tap('Escape'); await wait(.4);
    await go(46,-36,.45); await mark('lift');
    await page.waitForFunction(() => __f068.pos.y < .1, null, {timeout:18000});
    await mark('base');
    await go(42,-35.2); await mark('fire');
    await key.tap('e'); await wait(3); await mark('rest');
    assert.ok(await ev(() => __f068.state.f068_fire_tower));
    await go(40.7,-30.7); await mark('tower-door');
    await key.tap('e'); await wait(1.4);
    await go(34,-24); await go(31,-21.5); await go(25.4,-21.5); await mark('gate');
    await key.tap('e'); await wait(1.4);
    await go(21,-21.5); await mark('return');
    assert.equal((await read()).quarter,'square');
  } catch (e) { await mark('stop'); throw e; }
  finally { await press(); }
}
