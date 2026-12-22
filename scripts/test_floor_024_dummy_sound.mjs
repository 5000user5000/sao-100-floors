import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { names, loadSfx } from '../docs/demos/floor-024/sfx.js';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');

// The training dummies have no cry of their own like the foes, so a hit on them plays dummy-hit (wired in fight.js and main.js).
test('a hit on a training dummy plays its own sound, loud enough for a phone speaker', async () => {
  assert.ok(names.includes('dummy-hit'));
  const specs = await loadSfx(new URL('../docs/demos/floor-024/sfx/',import.meta.url),async url => ({json:async () => JSON.parse(readFileSync(url,'utf8'))}));
  const spec = specs['dummy-hit'];
  assert.equal(spec?.id,'dummy-hit');
  assert.deepEqual(spec,JSON.parse(read('floors/floor-024/sfx/dummy-hit.json')));
  // Phone speakers drop most of what is under ~250 Hz, where the plain strike thud sits.
  assert.ok(spec.layers.every(l => Math.min(l.frequency.from,l.frequency.to) >= 180));
  assert.ok(spec.gain >= .4);
});
test('fight.js knocks the dummies and main.js plays dummy-hit for it', () => {
  const fight = read('docs/demos/floor-024/fight.js'), main = read('docs/demos/floor-024/main.js');
  assert.match(fight,/if \(!foes\.targets\.includes\(target\)\) thump\(heavy\);/);
  assert.match(main,/thump:heavy => sfx\.play\('dummy-hit'/);
});

// On iOS a context only starts in touchend or click, so every tap also sends audio.unlock (hud.js), which main.js
// lets through to sound.enable() although no action handles it.
test('a phone tap (touchend) unlocks the audio, and music and blows get a running line', async () => {
  const hud = read('docs/demos/floor-024/hud.js'), main = read('docs/demos/floor-024/main.js');
  assert.match(hud,/\['touchend','click','keydown'\]\) document\.addEventListener\(kind,\(\) => send\(\{id:'audio\.unlock'\}\)/);
  assert.match(main,/if \(result === 'unsupported' && event\.id !== 'audio\.unlock'\) return;\s*if \(event\.id !== 'sound\.toggle'\) sound\.enable\(\);/);
  const made = [];
  globalThis.document = {hidden:false,addEventListener() {}};
  globalThis.addEventListener = () => {};
  Object.defineProperty(globalThis,'navigator',{value:{audioSession:{type:'auto'}},configurable:true});
  const node = () => ({connect:n => n ?? node(),gain:{value:1},frequency:{value:0},Q:{value:0},start() {},buffer:null,type:''});
  globalThis.window = globalThis;
  globalThis.AudioContext = class {
    constructor() { this.state = 'suspended'; this.sampleRate = 8000; this.destination = node(); made.push(this); }
    createGain() { return node(); } createBiquadFilter() { return node(); } createBufferSource() { return node(); }
    createBuffer(c,n) { return {getChannelData:() => new Float32Array(n)}; }
    resume() { this.state = 'running'; return Promise.resolve(); }
  };
  const { harborSound } = await import('../docs/demos/floor-024/audio.js');
  const sound = harborSound({x:0});
  assert.equal(sound.line,null);
  sound.enable();
  assert.equal(made.length,1);
  assert.equal(sound.line?.state,'running');
  assert.equal(navigator.audioSession.type,'playback');
});

test('the town picks a town score, the festive piece in the year-end winter, and its files exist', async () => {
  const { createChoice, trackOf } = await import('../docs/demos/floor-024/music.js');
  const choose = createChoice(), kind = choose({fighting:false,inTown:true,zone:'panareze'},.1);
  assert.equal(kind,'town');
  assert.equal(trackOf(kind,12,false),'town-day');
  assert.equal(trackOf(kind,21,false),'town-night');
  assert.equal(trackOf(kind,21,true),'xmas-festive');
  for (const id of ['town-day','town-night','xmas-festive']) assert.equal(JSON.parse(read('docs/demos/floor-024/music/'+id+'.json')).id,id);
});
