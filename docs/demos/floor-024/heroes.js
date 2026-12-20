import { keys } from './store.js';
import { lightPeople } from './people-light.js';
import { createExpression } from './expression.js';
import { createStride } from './stride.js';
import { loadKirito } from './kirito.js';
import { loadAsuna } from './asuna.js';
import { loadYuuki } from './yuuki.js';

// The floor's own figures; stride.js walks them until the fight brings its poses. A guest is not remembered.
const heroes = [
  {id:'kirito', name:'桐人', yaw:-Math.PI/2, load:loadKirito},
  {id:'asuna', name:'亞絲娜', yaw:-Math.PI/2, load:loadAsuna},
  {id:'yuuki', name:'優西', yaw:-Math.PI/2, guest:true, load:loadYuuki}
];
const key = keys.hero;
export function storedHero(storage) {
  try { return heroes.find(h => h.id === storage().getItem(key)) || heroes[0]; }
  catch { return heroes[0]; }
}
export async function loadSelection(entry) {
  const model = await entry.load();
  if (!model?.group || !model.updatePose) throw new Error('角色模型或步態無法載入');
  return model;
}
// Takes a figure out of the scene with everything it holds on the graphics card.
export function release(model) {
  model.group.removeFromParent();
  const resources = new Set();
  model.group.traverse(n => {
    if (n.geometry) resources.add(n.geometry);
    if (n.skeleton) resources.add(n.skeleton);
    for (const m of [n.material].flat().filter(Boolean)) {
      resources.add(m);
      for (const v of Object.values(m)) if (v?.isTexture) resources.add(v);
    }
  });
  resources.forEach(r => r.dispose());
}
export async function createHeroes(player, store) {
  let message = '';
  const cache = new Map();
  let current, busy = false, disposed = false;
  const face = createExpression();
  async function select(entry) {
    if (busy || disposed) return;
    busy = true;
    try {
      let model = cache.get(entry);
      if (!model) {
        model = await loadSelection(entry);
        if (disposed) { release(model); return; }
        model.group.rotation.y = entry.yaw;
        model.group.traverse(n => { if (n.isMesh) n.castShadow = n.receiveShadow = true; });
        lightPeople(model.group);
        model.finish?.();
        // The floor's own figures have no clips of their own yet.
        if (model.rig) {
          const walk = createStride(model.model), own = model.updatePose.bind(model);
          let last = 0;
          model.updatePose = pose => { walk(pose,Math.max(0,(pose.time ?? 0)-last)); last = pose.time ?? 0; own(pose); };
        }
        cache.set(entry,model);
      }
      if (current) cache.get(current).group.removeFromParent();
      player.add(model.group);
      current = entry;
      message = '';
      try { if (!entry.guest) store.setItem(key,entry.id); } catch {}
    } catch (error) {
      message = entry.name+'載入失敗｜'+error.message;
      if (!current) throw error;
    } finally { busy = false; }
  }
  const saved = storedHero(() => store);
  await select(heroes[0]);
  if (saved !== current) await select(saved);
  return {
    get message() { return message; },
    // Every downloaded hero, including the one standing by.
    models:() => Object.fromEntries([...cache].map(([entry,model]) => [entry.id,model])),
    party:() => heroes.map((h,i) => ({slot:i+1,id:h.id,name:h.name,active:h === current})),
    select(slot) {
      const entry = heroes[slot-1];
      if (!entry || entry === current || busy) return false;
      select(entry);
    },
    // hurt() for a hit and smile(seconds) for good news; a model without the shapes ignores them.
    face,
    updatePose:pose => cache.get(current).updatePose({...pose,expression:face.weights(pose.time ?? 0)}),
    dispose() {
      disposed = true;
      cache.forEach(release);
      cache.clear();
    }
  };
}
