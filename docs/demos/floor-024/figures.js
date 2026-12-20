// The monsters, the guardian, the rival and the forged blades stand where they will live, playing a resting clip.
// They only show themselves here: fighting them, and the rules that move them, come with a later change.
import * as T from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { getSmartGltfLoader } from '../floor-001/glb-rig-loader.js';
import { wilds as shore } from './reed-ground.js';
import { wilds as town } from './sunken-plan.js';
import { arena, floor, toMap } from './chamber-plan.js';
import { dressSlime } from './slime.js';
import { lightBeast, lightPeople } from './people-light.js';

const shared = name => '../../shared/models/monsters/monster_'+name;
// The fine model and the one for afar, and the clip each one rests in.
const kinds = {
  crab:{file:shared('crab.glb'),far:shared('crab_low.glb'),clip:'idle'},
  wolf:{file:shared('reedshade_wolf.glb'),far:shared('reedshade_wolf_low.glb'),clip:'idle'},
  perch:{file:shared('perch.glb'),far:shared('perch_low.glb'),clip:'idle'},
  goblin:{file:shared('goblin.glb'),far:shared('goblin_low.glb'),clip:'idle'},
  guard:{file:shared('lockguard.glb'),far:shared('lockguard_low.glb'),clip:'idle'},
  slime:{file:'./slime.glb',far:'./slime_low.glb',clip:'idle'},
  frostcrab:{file:'./winter_crab.glb',far:'./winter_crab_low.glb',clip:'idle'},
  guardian:{file:'./boss.glb',far:'./boss_low.glb',clip:'sleep'},
  rival:{file:'./rival.glb',far:'./rival.glb',clip:'idle'}
};
const nearBy = {laptop:18,phone:12}, seen = {laptop:110,phone:70};
// Where the year-end crab waits: in the lee of the reed screen of the reed shallows.
const frostCrab = [-23.4,1452.6,2.4];

/** `stand(x, z)` is the height of the ground; `isle` the duel isle of the land; `open()` whether the year-end event is on. */
export async function placeFigures(scene, {stand, isle, open = () => false}) {
  const loader = getSmartGltfLoader(), files = new Map();
  const load = name => {
    if (!files.has(name)) files.set(name,loader.loadAsync(name).catch(error => { console.error(error); return null; }));
    return files.get(name);
  };
  const [cx,cy] = toMap([arena.sleep[0],arena.sleep[1]]);
  const spots = [
    ...[shore,town].flatMap(({areas}) => areas.flatMap(({kind,spawns}) => spawns.map(([x,y,yaw]) => ({kind,x,z:-y,yaw})))),
    {kind:'guardian',x:cx,z:-cy,y:floor,yaw:arena.sleep[2]},
    {kind:'rival',x:isle.ring.center[0],z:-isle.ring.center[1],yaw:Math.PI/2},
    {kind:'frostcrab',x:frostCrab[0],z:-frostCrab[1],yaw:frostCrab[2],seasonal:true}
  ].filter(s => kinds[s.kind]);
  const placed = (await Promise.all(spots.map(async spot => {
    const kind = kinds[spot.kind], [fine,coarse] = await Promise.all([load(kind.file),load(kind.far)]);
    if (!fine || !coarse) return null;
    const holder = new T.Group();
    holder.position.set(spot.x,spot.y ?? stand(spot.x,spot.z) ?? .8,spot.z);
    holder.rotation.y = spot.yaw ?? 0;
    const views = [fine,coarse].map(source => {
      const model = clone(source.scene);
      model.traverse(o => {
        if (!o.isMesh) return;
        o.material = o.material.clone();
        lightBeast(o.material);
        // Only the nearest of them would need one; none keeps the shadow pass of a crowd cheap.
        o.castShadow = false;
        o.userData.flat = true; // main.js leaves such meshes without a shadow
        o.receiveShadow = true;
      });
      const slime = spot.kind === 'slime' ? dressSlime(model) : null;
      const mixer = new T.AnimationMixer(model), clip = source.animations.find(c => c.name === kind.clip) ?? source.animations[0];
      if (clip) mixer.clipAction(clip).play();
      // Each one starts somewhere else in its clip, so a pack does not breathe as one.
      mixer.update(Math.random()*(clip?.duration ?? 0));
      holder.add(model);
      return {model,mixer,slime};
    });
    scene.add(holder);
    return {holder,views,spot,shown:null};
  }))).filter(Boolean);
  const blades = await placeBlades(scene,load,stand);

  return {
    placed,
    blades,
    update(player, level, dt) {
      const q = level === 'laptop' ? 'laptop' : 'phone', on = open();
      for (const p of placed) {
        const d = Math.hypot(p.holder.position.x-player.x,p.holder.position.z-player.z);
        p.holder.visible = d < seen[q] && (!p.spot.seasonal || on);
        if (!p.holder.visible) continue;
        const use = d < nearBy[q]+(p.shown === p.views[0] ? 1.5 : 0) ? p.views[0] : p.views[1];
        if (use !== p.shown) {
          p.views.forEach(v => { v.model.visible = v === use; });
          p.shown = use;
        }
        use.mixer.update(dt);
        use.slime?.update(dt);
      }
      const near = Math.hypot(blades.position.x-player.x,blades.position.z-player.z) < seen[q]/2;
      blades.visible = near;
    }
  };
}

// The blades the smithy forges, and the two heroes' own swords, stand in a rack before the counter.
async function placeBlades(scene, load, stand) {
  const rack = new T.Group(), names = ['s1','s2','s3','r1','r2','r3'].map(c => `./weapon_${c}.glb`);
  const x0 = -117.2, y = 28.4;
  rack.position.set(x0,stand(x0,-y) ?? .8,-y);
  scene.add(rack);
  const sources = await Promise.all([...names,'./arms.glb','./arms_yuuki.glb'].map(load));
  let at = 0;
  for (const source of sources) {
    if (!source) continue;
    const model = source.scene.clone();
    lightPeople(model);
    const box = new T.Box3().setFromObject(model), size = box.getSize(new T.Vector3());
    model.position.set(at-(box.min.x+box.max.x)/2,.12-box.min.y,-(box.min.z+box.max.z)/2);
    at += Math.max(.32,size.x+.18);
    rack.add(model);
  }
  return rack;
}
