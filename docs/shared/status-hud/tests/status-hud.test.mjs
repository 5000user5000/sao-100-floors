import test from 'node:test';
import assert from 'node:assert/strict';
import { createStatusHud, hpView, levelView, effectsKey, quickLabel, titlePlace, shouldFold, DEFAULT_LABELS } from '../status-hud.js';
import { createMenuPages } from '../pages.js';

// A small stand-in for the DOM: enough for the parts this module builds.
class El {
  constructor(tag) { this.tagName = tag.toUpperCase(); this.children = []; this.dataset = {}; this.style = {setProperty:(k,v) => { this.style[k] = String(v); }};
    this.attrs = {}; this.hidden = false; this._text = ''; this.className = ''; const self = this;
    this.classList = {toggle(c,on) { const s = new Set(self.className.split(' ').filter(Boolean)); (on ?? !s.has(c)) ? s.add(c) : s.delete(c); self.className = [...s].join(' '); },
      add(c) { this.toggle(c,true); }, remove(c) { this.toggle(c,false); }, contains(c) { return self.className.split(' ').includes(c); }}; }
  get textContent() { return this._text+this.children.map(c => c.textContent).join(''); }
  set textContent(v) { this._text = String(v); this.children = []; }
  get firstChild() { return this.children[0]; } get lastChild() { return this.children.at(-1); }
  append(...n) { for (const c of n) { const node = typeof c === 'string' ? Object.assign(new El('#text'),{_text:c}) : c; node.remove?.(); node.parent = this; this.children.push(node); } }
  prepend(n) { n.parent = this; this.children.unshift(n); }
  replaceChildren(...n) { this.children = []; this._text = ''; this.append(...n); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(c => c !== this); this.parent = null; }
  setAttribute(k,v) { this.attrs[k] = v; } getAttribute(k) { return this.attrs[k]; }
  querySelector(sel) { for (const c of this.children) { if (c.tagName === sel.toUpperCase()) return c; const f = c.querySelector?.(sel); if (f) return f; } return null; }
  get offsetWidth() { return 0; }
}
const doc = () => { const body = new El('body'); return {body,createElement:t => new El(t)}; };

test('views stay pure and clamp', () => {
  assert.equal(hpView(null),null);
  assert.deepEqual(hpView({now:20,max:100}),{text:'20',share:.2,low:true});
  assert.equal(hpView({now:120,max:100}).share,1);
  assert.deepEqual(levelView({level:3,exp:5,need:10}),{title:'Lv.3',detail:'5 / 10',share:.5});
  assert.equal(levelView({level:9,exp:0,need:0}).detail,DEFAULT_LABELS.max);
  assert.equal(effectsKey([{id:'poison',left:3},{id:'haste',left:1}]),'poison3,haste1');
  assert.equal(quickLabel({name:'藥水',count:2,left:0,slot:1}),'1 藥水 ×2');
  assert.equal(titlePlace({name:'ab',x:.5,y:.2,age:.5}).opacity,'1');
  assert.equal(shouldFold({ready:true,status:'',chosen:null,fighting:true,fought:11,after:10}),true);
  assert.equal(shouldFold({ready:true,status:'',chosen:false,fighting:true,fought:11,after:10}),false);
  assert.equal(shouldFold({ready:true,status:'載入中',chosen:true,fighting:false,fought:0,after:10}),false);
});

test('builds its own sh-* parts with the floor name, labels and colours, and draws state', () => {
  const d = doc(), used = [];
  const hud = createStatusHud({document:d,name:'85F',labels:{currency:'珂爾'},colors:{accent:'#f00'},send:e => used.push(e),foldKey:''});
  const root = d.body.children[0];
  assert.equal(root.className,'sh-root');
  assert.equal(root.dataset.floor,'85F');
  assert.equal(root.style['--sh-accent'],'#f00');
  assert.equal(root.style['--sh-hp-low'],'#f0645a');
  assert.ok(root.children.every(c => c.className.startsWith('sh-')));
  hud.render({place:'某地',objective:'去北方',warning:'小心',hp:{now:10,max:100},growth:{level:2,exp:1,need:4},
    quick:[{id:'p',name:'藥水',count:3,slot:1}],wallet:50,effects:[{id:'poison',name:'中毒',glyph:'毒',left:4,share:.5,text:'扣血'}],
    combat:{count:3,left:.5,numbers:[{id:1,value:12,x:.5,y:.5,age:0}],foes:[{id:'a',name:'狼',level:5,share:.4,x:.1,y:.2,named:true}]}});
  const {nodes} = hud;
  assert.equal(nodes.place.textContent,'某地');
  assert.equal(nodes.objective.textContent,'去北方\n小心');
  assert.equal(nodes.hp.hidden,false);
  assert.ok(nodes.hp.classList.contains('low'));
  assert.equal(nodes.level.querySelector('b').textContent,'Lv.2');
  assert.equal(nodes.quick.querySelector('b').textContent,'50 珂爾');
  assert.equal(nodes.effects.children.length,1);
  assert.equal(nodes.foes.children[0].firstChild.textContent,'Lv.5 狼');
  assert.equal(nodes.combo.hidden,false);
  assert.equal(nodes.hits.children.length,1);
  nodes.quick.children.find(c => c.dataset.item === 'p').onpointerdown();
  assert.deepEqual(used,[{id:'item.use',item:'p'}]);
  hud.render({hp:null,combat:null,quick:[],wallet:0,effects:[]});
  assert.equal(nodes.hp.hidden,true);
  assert.equal(nodes.foes.children.length,0);
  assert.equal(nodes.hits.children.length,0);
  assert.equal(nodes.quick.hidden,true);
});

test('uses nodes a floor hands over and builds nothing for them', () => {
  const d = doc(), hp = new El('div');
  hp.append(new El('span'),new El('i'),new El('b'));
  const nodes = Object.fromEntries(['place','objective','message','hints','level','effects','quick','foes','hits','combo','skillName'].map(p => [p,new El('div')]));
  nodes.level.append(new El('b'),new El('i'),new El('small'));
  nodes.quick.append(new El('b'));
  nodes.combo.append(new El('b'),new El('i'));
  const hud = createStatusHud({document:d,nodes:{...nodes,hp},foldKey:''});
  assert.equal(d.body.children.length,0,'no root is made when every part is given');
  hud.render({hp:{now:80,max:100}});
  assert.equal(hp.querySelector('b').textContent,'80');
  assert.equal(hp.querySelector('i').style['--left'],'0.8');
});

test('hints fold after the set seconds of fighting and unfold when it ends', () => {
  const d = doc(), hud = createStatusHud({document:d,foldKey:'',foldAfter:2});
  hud.render({ready:true,hints:['WASD'],combat:{foes:[{id:'a',name:'x',level:1,share:1,x:0,y:0}]}});
  hud.tick(1);
  assert.equal(hud.nodes.hints.classList.contains('folded'),false);
  hud.tick(1.5);
  assert.equal(hud.nodes.hints.classList.contains('folded'),true);
  hud.render({combat:null});
  hud.tick(.1);
  assert.equal(hud.nodes.hints.classList.contains('folded'),false);
});

test('menu pages build the bag and the log and send menu events', () => {
  const d = doc(), sent = [];
  const pages = createMenuPages({document:d,send:e => sent.push(e)});
  const bag = pages.bag({tabs:[{id:'all',name:'全部',count:1}],sorts:[{id:'new',name:'新'}],list:[{id:'p',name:'藥水',count:2}],
    selected:{id:'p',name:'藥水',count:2,use:true,text:'回復'},slots:[{n:1,key:'Z',name:'藥水',count:2,id:'p'}],empty:'空',sort:'new',tab:'all'});
  assert.equal(bag.className,'mbag');
  const use = bag.children[3].children.find(c => c.attrs['aria-label'] === '操作').children[0];
  use.onclick();
  assert.deepEqual(sent.at(-1),{id:'menu.use',item:'p'});
  const log = pages.log({objective:'走',sections:[{title:'主線',rows:[]}]});
  assert.equal(log.children.at(-1).textContent,'（目前沒有）');
});
