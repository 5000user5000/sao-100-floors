// ai_assisted: true · human_reviewed: false
import test from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { sceneFor, SCORE, Channel, seam } from './tide-score.js';
import { CUTS } from './sound-cuts.js';
import { locate, bladeStroke, FX } from './tidal-foley.js';
import { MOVE_SOUNDS, EVENT_SOUNDS, createBossSounds } from './boss-sounds.js';

test('all score, ambience and encounter layers resolve inside the floor', () => {
  for (const name of ['foley', ...Object.values(SCORE).map(v=>v[0])]) {
    assert.ok(statSync(new URL('./audio/floor-015-'+name+'.mp3',import.meta.url)).size>100000);
  }
  let end=0;
  for (const [offset,duration] of Object.values(CUTS)) {
    assert.ok(offset>end && duration>0);
    end=offset+duration;
  }
  assert.ok(end<35.175);
  for (const list of [...Object.values(MOVE_SOUNDS).flatMap(Object.values),...Object.values(EVENT_SOUNDS)]) {
    for (const [key] of list) assert.ok(key==='toll' || FX[key],key);
  }
  const blades=['sword','hammer','rapier','falchion'].map(w=>bladeStroke(w,true,1,true));
  assert.equal(new Set(blades.map(b=>JSON.stringify(b))).size,4);
  for (const list of [...Object.values(FX),...blades]) {
    for (const [key] of list) assert.ok(CUTS[key],key);
  }
});

test('tide hysteresis, outside disc, safe areas and combat precedence', () => {
  const s={zone:'crustflat',waterY:2.2};
  assert.equal(sceneFor(s),'field_low');
  assert.equal(sceneFor({...s,previous:'field_surge'}),'field_surge');
  assert.equal(sceneFor({...s,waterY:2.4}),'field_surge');
  assert.equal(sceneFor({...s,zone:'disc_west'}),'field_low');
  assert.equal(sceneFor({...s,zone:'disc_cave',safe:true}),'labyrinth');
  assert.equal(sceneFor({...s,zone:'labyrinth',fighting:true}),'field_surge');
  assert.equal(sceneFor({...s,safe:true,fighting:true}),'town');
});

test('crossfade reaches the next PCM sample on both channels', () => {
  const channels = [1,-1].map(sign=>Float32Array.from({length:100},(_,i)=>i*sign));
  const b={sampleRate:100,length:100,numberOfChannels:2,getChannelData:c=>channels[c]};
  assert.equal(seam(b,.2),.2);
  for (const x of channels) {
    assert.ok(Math.abs(x[99]-x[19])<.001);
    assert.equal(Math.abs(x[20]-x[99]),1);
    assert.equal(Math.abs(x[79]),79);
  }
});

test('stale decodes, retry, failed tracks and dispose cannot resume an old score', async () => {
  const jobs={}, starts=[], stops=[];
  const param = {value:0,cancelScheduledValues(){},setValueAtTime(){},linearRampToValueAtTime(){}};
  const c=new Channel({
    currentTime:1,
    createGain:()=>({gain:param,connect(){}}),
    createBufferSource:()=>({connect(){},start(){ starts.push(this.buffer.name); },stop(){ stops.push(this.buffer.name); }})
  },{},(_,name,signal)=>new Promise((resolve,reject)=>{
    jobs[name]={signal,ok:()=>resolve({length:0,sampleRate:44100,name}),reject};
  }));
  const a=c.play('phase1'), b=c.play('phase2');
  assert.ok(jobs.leviathan.signal.aborted);
  jobs.breach.ok(); await b;
  jobs.leviathan.ok(); await a;
  const pending=c.play('phase3');
  await c.play('phase2');
  jobs.last.ok(); await pending;
  assert.deepEqual(starts,['breach']);
  const failed=c.play('town');
  jobs.harbor.reject();
  assert.equal(await failed,false);
  assert.deepEqual(stops,['breach']);
  const late=c.play('victory');
  c.dispose();
  jobs.dawn.ok(); await late;
  assert.deepEqual(starts,['breach']);
});

test('camera-relative panning reverses and distant warnings remain audible', () => {
  const at={x:0,z:0}, other={x:47,z:0}, camera={matrixWorld:{elements:[1,0,0]}};
  const a=locate(at,other,camera);
  assert.ok(a.pan>0 && a.pan<1 && a.gain>=.47 && a.gain<1);
  camera.matrixWorld.elements[0]=-1;
  assert.equal(locate(at,other,camera).pan,-a.pan);
  assert.equal(locate(at,at,camera).gain,1);
});

test('a cancelled tell silences playing layers, a retry also clears death and flood tails', () => {
  const timers=new Set(), calls=[];
  const events=createBossSounds((key,options)=>{calls.push(options.group);return true;},{
    silence:()=>calls.push('silenced'),later:f=>{timers.add(f);return f;},cancel:f=>timers.delete(f)
  });
  events.tell('pillar_smash');
  assert.ok(calls.includes('tell') && timers.size>0);
  events.hush();
  assert.equal(calls.at(-1),'silenced');
  assert.equal(timers.size,0);
  events.event('flood');
  events.event('died');
  assert.ok(timers.size>1);
  events.reset();
  assert.equal(timers.size,0);
});
