// SPDX-License-Identifier: MIT
// ai_assisted: true · human_reviewed: false
import test from 'node:test';
import assert from 'node:assert/strict';
import {mountDesktop} from '../desktop.mjs';
import {createSettings} from '../settings.mjs';
import {defaults} from '../bindings.mjs';

function fixture(options={}) {
  const win=new EventTarget(), doc=new EventTarget(), canvas=new EventTarget();
  Object.assign(doc,{defaultView:win,activeElement:canvas,hasFocus:()=>true});
  canvas.ownerDocument=doc;
  let time=0, state, active=true;
  const events=[], resets=[], errors=[];
  const hooks={canvas,now:()=>time,active:()=>active,present:s=>state=s,onError:e=>errors.push(e),
    adapter:{dispatch(e){events.push(e);return 'accepted'},reset:r=>resets.push(r)},...options};
  const api=mountDesktop(hooks);
  function fire(target,type,props={}) {
    const e=Object.assign(new Event(type,{cancelable:true}),props);
    target.dispatchEvent(e);
    return e.defaultPrevented;
  }
  const key=(code,extra)=>fire(win,'keydown',{code,...extra});
  const up=(code,extra)=>fire(win,'keyup',{code,...extra});
  return {win,doc,canvas,api,hooks,fire,key,up,events,resets,errors,state:()=>state,
    enabled:v=>active=v,tick:t=>{time=t;api.tick()},
    log:()=>events.map(e=>e.id+':'+e.phase)};
}
test('every binding resolves including all slots, modifiers and mouse axes',()=>{
  for(const a of defaults.actions) for(const b of a.bindings) {
    const f=fixture({floor:100});
    const code=b.code.split('+').at(-1);
    if (a.mode==='chord') f.key('AltLeft');
    if (code==='Wheel') f.fire(f.canvas,'wheel',{deltaY:1});
    else if(code==='MouseMove') f.fire(f.canvas,'mousemove',{movementX:1,movementY:2});
    else if(code.startsWith('Mouse')) {
      f.fire(f.canvas,'mousedown',{button:+code.at(-1)});
      f.fire(f.win,'mouseup',{button:+code.at(-1)});
    } else f.key(code);
    if (a.id==='ui.wheel') assert.ok(f.state().wheel);
    else if (a.id==='ui.cursor') assert.ok(f.state().cursor);
    else {
      f.up(code);
      assert.equal(f.events[0]?.id,a.id,code);
      assert.equal(f.events[0].slot,b.slot);
    }
    assert.deepEqual(f.errors,[]);
    f.api.dispose();
  }
});
test('A holds one timer across two sources, B dashes once, no fallback after rejection',()=>{
  for(const scheme of ['a','b']){
    const f=fixture({scheme});
    f.key('ShiftLeft'); f.tick(170); f.fire(f.canvas,'mousedown',{button:2});
    f.up('ShiftLeft'); f.tick(180); f.tick(500); f.fire(f.win,'mouseup',{button:2});
    assert.deepEqual(f.events.map(e=>e.phase),scheme==='a'?['hold','stop']:['tap','hold','stop']);
  }
  const f=fixture(); f.hooks.adapter.dispatch=e=>{f.events.push(e);return 'rejected'};
  f.key('ShiftLeft'); f.tick(180); f.up('ShiftLeft'); f.key('Space'); f.up('Space');
  f.key('KeyF'); f.key('KeyF',{repeat:true});
  assert.deepEqual(f.log(),['move.sprint:hold','move.jump:start','world.interact:fire']);
});
test('wheel keeps movement, cancels items and charged attacks, commits only once',()=>{
  const f=fixture({charged:['combat.attack']});
  f.key('KeyW'); f.key('KeyZ'); f.fire(f.canvas,'mousedown',{button:0});
  f.key('Tab'); f.key('ArrowDown'); f.up('KeyZ'); f.up('Tab'); f.up('Tab'); f.up('KeyW');
  assert.deepEqual(f.log(),['move.forward:start','combat.attack:start','combat.attack:stop','item.crystal:fire','move.forward:stop']);
  assert.equal(f.events[2].cancelled,true);
  for(const {via,id} of defaults.extensions) {
    const g=fixture(); g.key('Tab'); g.key(via); g.up('Tab');
    assert.deepEqual(g.log(),[id+':fire']);
  }
});
test('center, Esc, blur and Shift+Tab never confirm',()=>{
  const f=fixture();
  f.key('Tab'); f.fire(f.canvas,'mousemove',{movementX:0,movementY:-20});
  assert.equal(f.state().selection,'combat.parry');
  f.fire(f.canvas,'mousemove',{movementX:0,movementY:20}); f.up('Tab');
  f.key('Tab'); f.key('ArrowDown'); f.key('Escape'); f.up('Tab');
  f.key('Tab'); f.key('ArrowLeft'); f.fire(f.win,'blur'); f.up('Tab');
  assert.equal(f.key('Tab',{shiftKey:true}),false);
  assert.deepEqual(f.log(),[]);
});
test('Ctrl pace keeps movement and yields shortcuts',()=>{
  const f=fixture(); f.key('KeyW'); f.key('ControlLeft'); f.key('KeyW',{repeat:true});
  f.up('KeyW',{ctrlKey:true}); f.up('ControlLeft');
  f.key('ControlLeft'); assert.equal(f.key('KeyF',{ctrlKey:true}),false); f.up('ControlLeft');
  assert.deepEqual(f.log(),['move.forward:start','move.forward:stop','move.pace:fire']);
});
test('inactive, focus, composing, lock loss, lifecycle and faults',()=>{
  const f=fixture();
  assert.throws(()=>mountDesktop(f.hooks));
  f.enabled(false); f.key('KeyF'); f.enabled(true); f.doc.activeElement={}; f.key('Space');
  f.doc.activeElement=f.canvas; f.key('Digit1',{isComposing:true});
  f.key('KeyZ'); f.enabled(false); f.tick(400); f.enabled(true); f.up('KeyZ');
  f.doc.pointerLockElement=f.canvas; f.fire(f.doc,'pointerlockchange');
  f.key('Escape'); f.doc.pointerLockElement=null; f.fire(f.doc,'pointerlockchange');
  f.key('F2'); assert.deepEqual(f.log(),[]);
  f.hooks.adapter.dispatch=()=>{throw Error('broken')}; f.key('KeyQ');
  assert.equal(f.errors.length,1); assert.equal(f.resets.at(-1),'fault');
  mountDesktop(f.hooks).dispose(); f.key('KeyE'); assert.equal(f.errors.length,1);
});
test('confirmed swaps, skill slots and aliases use only the active profile',()=>{
  const prefs=createSettings();
  const preview=prefs.remap('world.interact','KeyE',{swap:true});
  assert.throws(()=>fixture({snapshot:preview})); prefs.confirm();
  prefs.configureSlots(['6','7','8'],[1,0,2]);
  const f=fixture({snapshot:prefs.confirm()});
  f.key('KeyE'); f.key('KeyF'); f.key('Numpad6');
  assert.deepEqual(f.log(),['world.interact:fire','combat.skill:fire','skill.slot:fire']);
  assert.equal(f.events[2].skill,1);
});
test('Alt, repeated Space and a cancelled pointer cannot trigger another action',()=>{
  const f=fixture();
  f.key('AltLeft'); f.key('Digit2',{altKey:true}); f.up('Digit2');
  f.key('Escape'); f.up('AltLeft'); f.up('Escape');
  assert.equal(f.state().cursor,false);
  assert.equal(f.key('Space'),true);
  assert.equal(f.key('Space',{repeat:true}),true);
  f.up('Space');
  f.fire(f.canvas,'mousedown',{button:2}); f.fire(f.canvas,'pointercancel');
  f.fire(f.win,'mouseup',{button:2});
  assert.deepEqual(f.log(),['party.burst:fire','move.jump:start','move.jump:stop']);
  assert.equal(f.events[0].slot,2);
});
test('UI thresholds and frame-boundary cancellation',()=>{
  const f=fixture();
  f.key('KeyZ'); f.tick(349); f.up('KeyZ');
  f.key('KeyV'); f.tick(699); f.up('KeyV');
  f.key('KeyZ'); f.api.reset('scene'); f.tick(1200); f.up('KeyZ');
  assert.deepEqual(f.log(),['item.gadget:tap','quest.navigate:hold','quest.navigate:stop']);
});
