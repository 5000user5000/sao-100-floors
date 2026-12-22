import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { frameMarkup, buttonMarkup, skillCell, nextHero, THUMB_EVENTS, DEFAULT_KEYS } from '../frame.js';

const ids = html => [...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]);

test('the frame has every part of the floor-024 look, with the floor names passed in', () => {
  const {main,minimap} = frameMarkup({hero:'桐人',place:'尼德拉特',title:'85F　／　清流',loading:'載入中',slots:['board'],
    asideButtons:[{id:'reset',text:'重設'}],keys:{main:'K',burst:'L',guard:'Q'},
    buttons:[{id:'sound',label:'音樂',icon:'M0 0',toggle:['音樂開','音樂關']},{id:'night',label:'夜晚',icon:'M1 1',pressed:false},
      {id:'atlas',label:'百層塔圖',icon:'M2 2',href:'../../#atlas'},{id:'switch',label:'切換主角',icon:'<circle r="1"/>',party:true,solo:true}]});
  for (const id of ['stick','hero','lv','hp','fx','sound','night','atlas','switch','board','summary','heroMessage','reset','foes','hits','combo','combat','skillName','quick','inspect'])
    assert.ok(ids(main).includes(id),id);
  assert.deepEqual(ids(minimap),['minimap']);
  assert.match(main,/<button id="hero" title="切換主角">桐人<\/button><h1>尼德拉特<\/h1>/);
  assert.match(main,/<strong>85F　／　清流<\/strong><div id="board"><\/div><div id="summary">/);
  assert.match(main,/<output class="hf" aria-live="polite">載入中<\/output>/);
  assert.match(main,/data-act="main"><kbd>K<\/kbd>/);
  assert.match(main,/data-act="dash"><kbd>Q<\/kbd>/,'keys not given keep the default');
  for (const part of ['stick','header','nav','aside','output']) assert.match(main,new RegExp(`<${part === 'stick' ? 'div id="stick"' : part} class="hf"`));
});

test('round buttons: switch, link, plain and solo', () => {
  assert.equal(buttonMarkup({id:'sound',icon:'M0',toggle:['開','關'],pressed:false}),
    '<label class="round"><svg viewBox="0 0 24 24"><path d="M0"/></svg><button id="sound" aria-pressed="false">關</button></label>');
  assert.match(buttonMarkup({id:'a',label:'塔',icon:'M0',href:'x'}),/^<a class="round" id="a" href="x" aria-label="塔">/);
  assert.match(buttonMarkup({id:'s',label:'換',icon:'<circle/>',solo:true}),/class="round hf-solo".*<svg viewBox="0 0 24 24"><circle\/><\/svg>/);
  assert.match(buttonMarkup({id:'n',label:'夜',icon:'M0',pressed:true}),/aria-pressed="true"/);
  assert.doesNotMatch(buttonMarkup({id:'x',label:'<b>',icon:'M0'}),/<b>/,'labels are escaped');
});

test('a skill button shows seconds, energy or a lock', () => {
  assert.deepEqual(skillCell({left:.5,seconds:3}),{over:'3',left:.5,ready:false,locked:false});
  assert.deepEqual(skillCell({left:0,full:.42}),{over:'42%',left:.5800000000000001,ready:false,locked:false});
  assert.deepEqual(skillCell({left:0,full:1}),{over:'',left:0,ready:true,locked:false});
  assert.equal(skillCell({locked:true}).over,'未學');
});

test('the party switch takes the first hero not playing', () => {
  assert.equal(nextHero([{slot:1,active:true},{slot:2},{slot:3}]).slot,2);
  assert.equal(nextHero([{slot:1,active:true}]),undefined);
  assert.equal(nextHero(undefined),undefined);
});

test('the thumb buttons send the floor-024 events', () => {
  assert.deepEqual(Object.keys(THUMB_EVENTS).sort(),['attack','burst','dash','dodge','main']);
  assert.deepEqual(DEFAULT_KEYS,{dash:'Q',main:'E',guard:'R',burst:'T'});
});

test('frame.css adds no specificity to the element rules and hides the replaced parts under ?hud=shared', () => {
  const css = readFileSync(new URL('../frame.css',import.meta.url),'utf8');
  assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g,''),/(^|})\s*(header|nav|aside|output|h1|strong)[\s{,]/,'element rules are scoped with :where(.hf)');
  assert.match(css,/\[data-hud=shared\] :is\(#hp,#fx,#stick,#hero,#combat,#inspect,#minimap,\.hf-solo/);
});
