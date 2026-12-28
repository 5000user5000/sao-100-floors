// ai_assisted: true · human_reviewed: false
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { HERO_MOVES, clipAt } from './hero-moves.js';

// Use a checked-in Three build so the rig checks also work offline.
const lib = new URL('../floor-041/three.module.min.js', import.meta.url).href;
registerHooks({ resolve: (name, ctx, next) => next(name === 'three' ? lib : name, ctx) });
const THREE = await import(lib);
const { createYorinMotion } = await import('./yorin-motion.js');
const rig = JSON.parse(readFileSync(new URL('./hero-swordswoman.json', import.meta.url), 'utf8'));

function setup(still=false) {
  const root = new THREE.Group(), nodes = new Map();
  const get = name => nodes.get(name.replaceAll('.', ''));
  for (const {name, t, r, parent} of rig.bones) {
    const node = new THREE.Bone();
    node.position.fromArray(t);
    node.quaternion.fromArray(r);
    nodes.set(name.replaceAll('.', ''),node);
    (parent ? get(parent) : root).add(node);
  }
  root.updateMatrixWorld(true);
  const bind = [...nodes.values()].map(b => b.matrixWorld.clone());
  const layer = createYorinMotion(get, still);
  root.updateMatrixWorld(true);
  [...nodes.values()].forEach((b,i) => assert.ok(b.matrixWorld.equals(bind[i])));
  const pose = (move,t,dt=1/60) => layer.pose(dt, { move, part:clipAt(move,t) }, {
    activeActionTime: t*move.dur, activeActionDuration: move.dur
  });
  return {layer, pose, root, get, driven: name => get(name).parent.quaternion};
}

test('roll tucks the neck, releases on exit and keeps root travel in gameplay', () => {
  const {layer,pose,root,get,driven} = setup();
  const move = HERO_MOVES.dodge.forward;
  pose(move,.36);
  assert.ok(layer.rolling && driven('Neck').x > .08);
  const frozen = driven('Neck').clone();
  pose(move,.66,0);
  assert.ok(frozen.equals(driven('Neck')));
  root.rotation.x = Math.PI;
  root.position.set(3,1.4,7);
  root.updateMatrixWorld(true);
  layer.settle(root,0);
  assert.ok(get('Head').matrixWorld.elements[13] >= .191);
  assert.equal(root.position.x,3);
  assert.equal(root.position.z,7);
  pose(move,.97);
  assert.ok(!layer.rolling);
});

test('all four sword hits have distinct acceleration and follow-through at 30, 60 and 120 Hz', () => {
  const move = HERO_MOVES.skill.sword;
  for (const hz of [30,60,120]) {
    const {pose,driven} = setup();
    const samples = move.hits.map(() => []);
    const steps = Math.ceil(move.dur*hz);
    for (let i=0; i<steps; i++) {
      const u = i/steps, part = clipAt(move,u);
      pose(move,u,move.dur/steps);
      samples[part[4]].push(driven('HandR').y);
      for (const joint of ['Chest','ClavicleR','ForearmR','HandR','HandL']) {
        assert.ok(Math.abs(driven(joint).length()-1)<1e-6);
      }
    }
    for (const stroke of samples) assert.ok(Math.max(...stroke)-Math.min(...stroke)>.03);
    assert.ok(samples[0].some(x=>x>.02) && samples[1].some(x=>x<-.02));
  }
});

test('dodge bank and counterweight mirror between sides', () => {
  const left = setup(), right = setup();
  left.pose(HERO_MOVES.dodge.left,.41);
  right.pose(HERO_MOVES.dodge.right,.41);
  assert.ok(left.driven('Chest').z * right.driven('Chest').z < 0);
  assert.ok(left.driven('Neck').y * right.driven('Neck').y < 0);
});

test('free arm opens on overhead wind-up and returns after the cut', () => {
  const {pose,driven} = setup();
  const move = HERO_MOVES.skill.sword;
  for (let i=0; i<=73; i++) pose(move,i/100,move.dur/100);
  assert.ok(driven('ArmL').x < -.25);
  for (let i=74; i<=100; i++) pose(move,i/100,move.dur/100);
  assert.ok(Math.abs(driven('ArmL').x)<.002);
});

test('shoulder swing follows playback phase and a held charge stays braced', () => {
  const poseAt = time => {
    const {layer,driven} = setup();
    layer.pose(.05,null,{grounded:true,speed:1},{time,getClip:()=>({duration:.8})});
    return driven('Chest').y;
  };
  assert.ok(poseAt(.2)*poseAt(.6)<0);
  const {layer,driven} = setup();
  for (const t of [.4,1,5,12]) {
    layer.pose(.05,null,{activeAction:'SkillCharge',activeActionTime:t,activeActionDuration:30});
    assert.ok(driven('Spine').y < -.02);
  }
});

test('eyelids, gaze and free hand pause on hit stop and respect reduced motion', () => {
  const idle = {grounded:true,speed:0};
  const {layer,pose}=setup(), reduced=setup(true);
  for (let i=0;i<133;i++) {
    layer.pose(1/60,null,idle);
    reduced.layer.pose(1/60,null,idle);
  }
  assert.ok(layer.blink>.95);
  assert.equal(reduced.layer.blink,0);
  assert.equal(reduced.layer.gaze,0);
  for (let i=0;i<15;i++) layer.pose(1/60,null,idle);
  assert.equal(layer.blink,0);
  pose(HERO_MOVES.dodge.left,.18);
  const expression=()=>[layer.blink,layer.gaze,layer.curl];
  const held=expression();
  assert.ok(layer.gaze>0 && layer.curl<0);
  pose(HERO_MOVES.dodge.left,.72,0);
  assert.deepEqual(expression(),held);
});

test('one knee leads on ascent and the free arm extends for landing', () => {
  const {layer,driven}=setup();
  const air={speed:.3,grounded:false};
  for (let i=0;i<11;i++) layer.pose(1/60,null,air);
  assert.ok(driven('ThighR').x-driven('ThighL').x>.09);
  for (let i=0;i<28;i++) layer.pose(1/60,null,air);
  assert.ok(driven('ArmL').x<-.19);
});
