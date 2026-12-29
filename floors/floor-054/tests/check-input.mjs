// Release events must survive a checkpoint write. Exercise the real bridge and floor adapter.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { controls } from '../../../docs/demos/floor-054/controls.js';

class Element extends EventTarget {
  constructor() {
    super();
    this.style = {};
    this.dataset = {};
    this.firstChild = {style: {}};
    this.classList = {add() {}, remove() {}};
  }
  focus() { document.activeElement = this; }
  setPointerCapture() {}
  getBoundingClientRect() { return {left: 0, top: 0, width: 100, height: 100}; }
  send(type, fields = {}) { this.dispatchEvent(Object.assign(new Event(type), fields)); }
}

test('動作橋接器在存檔期間收到放開或失焦，不會持續移動', t => {
  const stick = new Element();
  const canvas = new Element();
  const page = new Element();
  Object.assign(page, {querySelector: () => stick, querySelectorAll: () => [], getElementById: () => new Element()});
  globalThis.document = page;
  globalThis.window = new Element();
  let saving = false;
  const actions = [];
  const input = controls(canvas, {unlock() {}, pause() {}}, k => actions.push(k), kind => saving && kind !== 'direction');
  t.after(() => {
    input.dispose();
    delete globalThis.window;
    delete globalThis.document;
  });
  canvas.focus();
  const key = (type, code, props = {}) => {
    const e = new Event(type);
    Object.defineProperty(e, 'target', {value: canvas});
    window.dispatchEvent(Object.assign(e, {code}, props));
  };
  key('keydown', 'KeyW');
  assert.equal(input.has('forward'), true);
  saving = true;
  key('keyup', 'KeyW');
  key('keydown', 'KeyJ');
  saving = false;
  input.tick();
  assert.equal(input.has('forward'), false);
  assert.deepEqual(actions, []);
  // A direction change can land exactly on the automatic welcome save.
  key('keydown','KeyS');
  saving=true;
  key('keyup','KeyS');
  key('keydown','KeyW');
  key('keydown','KeyL');
  saving=false;
  input.tick();
  assert.equal(input.has('forward'),true);
  assert.equal(input.has('back'),false);
  assert.equal(input.has('heavy'),false);
  key('keyup','KeyW');
  assert.deepEqual(actions,[]);
  stick.send('pointerdown', {pointerId: 2, pointerType:'touch', clientX:50, clientY:-10});
  assert.equal(input.has('forward'), true);
  assert.equal(input.has('run'), true);
  saving = true;
  stick.send('pointerup', {pointerId: 2});
  saving = false;
  assert.equal(input.has('forward'), false);
  assert.equal(input.has('run'), false);
  key('keydown', 'KeyW', {isComposing: true});
  assert.equal(input.has('forward'), false);
  key('keydown', 'KeyD');
  assert.equal(input.has('right'), true);
  window.send('blur');
  assert.equal(input.inactive, true);
  assert.equal(input.has('right'), false);
  window.send('focus');
  assert.equal(input.inactive, false);
  key('keydown', 'KeyF');
  assert.deepEqual(actions, ['use']);
  key('keydown', 'KeyJ');
  assert.equal(input.has('attack'), true);
  window.send('blur');
  window.send('focus');
  key('keydown', 'KeyJ', {repeat:true});
  assert.equal(input.has('attack'), false);
  key('keyup', 'KeyJ');
  key('keydown', 'KeyL');
  assert.equal(input.has('heavy'), true);
  document.hidden=true;
  document.send('visibilitychange');
  document.hidden=false;
  document.send('visibilitychange');
  assert.equal(input.has('heavy'), false);
  assert.deepEqual(actions, ['use','attack','heavy']);
});

test('滑鼠按下至放開 480 ms 才蓄力，失焦、拖曳、中鍵及取消都不斬',t=>{
  const el=new Element(),canvas=new Element(),actions=[];
  globalThis.window=new Element();
  globalThis.document=Object.assign(new Element(),{querySelector:()=>el,querySelectorAll:()=>[],getElementById:()=>el});
  const input=controls(canvas,{unlock(){},pause(){}},k=>actions.push(k),()=>false);
  t.after(()=>{input.dispose();delete globalThis.document;delete globalThis.window});
  function mouse(type,ms,button=0,x=10){
    const event=new Event('pointer'+type);
    Object.defineProperty(event,'timeStamp',{value:ms});
    canvas.dispatchEvent(Object.assign(event,{button,pointerId:1,pointerType:'mouse',clientX:x,clientY:20}));
  }
  mouse('down',0);mouse('up',479);
  mouse('down',500);mouse('up',980);
  mouse('down',1000,1);mouse('up',1010,1);
  mouse('down',1100);mouse('move',1300,0,40);mouse('up',1900);
  mouse('down',2000);mouse('cancel',3000);mouse('up',3010);
  mouse('down',3100);window.send('blur');window.send('focus');mouse('up',4150);
  assert.deepEqual(actions.filter(k=>k!=='look'),['attack','charged']);
});
