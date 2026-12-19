// The Christmas fir on the east side of the plaza and the decorations of the city.
// Everything loads on the first frame that the event is open, so `?winter=off` and the off-season never fetch it.
import * as T from 'three';
import { getSmartGltfLoader } from '../floor-001/glb-rig-loader.js';
import { fir, caps, placements } from './xmas-data.js';
import { lit } from './winter-data.js';

const pieces = {wreath:'xmas_wreath',ribbon:'xmas_rail_ribbon',candle:'xmas_window_candle',icicle:'xmas_icicles',snowman:'xmas_snowman',gifts:'xmas_gifts'};
const range = {laptop:{near:48,drop:150},phone:{near:0,drop:90}};
const tints = {wave:0x6fb7ff,fish:0xff9a4a,oars:0x7fe08a};
const foot = {snowman:.6,gifts:.75};

// `data` is the city's map data and `ground` a walkable city; `height(x, z)` the ground of the scene; `open()` tells whether the event is on.
export function placeXmas(scene, {data, ground, height, open, hung, lantern}) {
  const all = placements(data,ground,{phone:false}), root = new T.Group(), parts = {};
  root.visible = false;
  scene.add(root);
  const glow = [], base = new WeakMap();
  let loading = false, built = false, phone = true, hooked = null, tree = null, glints = null, light = null;

  const loader = getSmartGltfLoader();
  const load = name => loader.loadAsync(`./${name}.glb`).then(g => { g.scene.updateMatrixWorld(true); return g.scene; }).catch(() => null);
  function remember(model) {
    model.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = false;
      for (const m of [].concat(o.material)) if (/Glow/.test(m.name) && !base.has(m)) { base.set(m,m.emissiveIntensity); glow.push(m); }
    });
  }
  function meshes(model) {
    const list = [];
    model.traverse(o => { if (o.isMesh) list.push({geometry:o.geometry,material:o.material,local:o.matrixWorld.clone()}); });
    return list;
  }

  function decor(key, models) {
    const list = all[key], spots = [], set = {};
    for (const lod of ['near','low']) set[lod] = (models[lod] ?? []).map(part => {
      const mesh = new T.InstancedMesh(part.geometry,part.material,Math.max(1,list.length));
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.castShadow = false;
      root.add(mesh);
      return {mesh,part};
    });
    const q = new T.Quaternion(), up = new T.Vector3(0,1,0);
    for (const e of list) {
      const x = e.at[0], z = -e.at[1];
      spots.push({x,y:e.y,z,matrix:new T.Matrix4().compose(new T.Vector3(x,e.y,z),q.setFromAxisAngle(up,e.yaw),new T.Vector3(1,1,1))});
    }
    parts[key] = {spots,set};
  }

  async function build() {
    loading = true;
    const names = ['xmas_fir_low',...Object.values(pieces).map(n => n+'_low')];
    const laptop = !phone;
    if (laptop) names.push('xmas_fir',...Object.values(pieces));
    const models = Object.fromEntries(await Promise.all(names.map(async n => [n,await load(n)])));
    if (!models.xmas_fir_low) { loading = false; return; }
    const x = fir.center[0], z = -fir.center[1];
    tree = new T.Group();
    tree.position.set(x,height(x,z) ?? .8,z);
    for (const n of ['xmas_fir','xmas_fir_low']) if (models[n]) { remember(models[n]); tree.add(models[n]); }
    tree.userData.near = models.xmas_fir ?? null;
    tree.userData.low = models.xmas_fir_low;
    let info = null;
    models.xmas_fir_low.traverse(o => { if (o.userData.xmas_fir) info = o.userData.xmas_fir; });
    const spots = info?.lights ?? [], hook = info?.hook ?? fir.hook;
    const pos = new Float32Array(spots.length*3);
    spots.forEach((p,i) => pos.set(p,i*3));
    const geo = new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(pos,3));
    glints = new T.Points(geo,new T.PointsMaterial({color:0xffc070,size:.42,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,sizeAttenuation:true}));
    glints.frustumCulled = false;
    tree.add(glints);
    light = new T.PointLight(0xffb060,0,14,1.6);
    light.position.set(0,3,0);
    tree.add(light);
    if (lantern) {
      hooked = new T.Mesh(lantern.geometry,lantern.material.clone());
      hooked.material.emissive = hooked.material.emissive?.clone() ?? new T.Color(0xffb35a);
      hooked.position.set(hook[0],hook[1]-.25,hook[2]);
      hooked.visible = false;
      tree.add(hooked);
    }
    root.add(tree);
    for (const key of Object.keys(pieces)) {
      for (const model of [models[pieces[key]],models[pieces[key]+'_low']]) if (model) remember(model);
      decor(key,{near:models[pieces[key]] ? meshes(models[pieces[key]]) : [],low:models[pieces[key]+'_low'] ? meshes(models[pieces[key]+'_low']) : []});
    }
    built = true;
    loading = false;
  }

  const centre = new T.Vector3(), frustum = new T.Frustum(), screen = new T.Matrix4(), mix = new T.Matrix4(), sphere = new T.Sphere();
  let since = 1;
  function refresh(camera, level) {
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(screen.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const r = range[level === 'laptop' ? 'laptop' : 'phone'], c = camera.position;
    for (const [key,{spots,set}] of Object.entries(parts)) {
      const limit = Math.min(spots.length,caps[key][level === 'laptop' ? 'laptop' : 'phone']);
      const used = {near:0,low:0};
      for (let i = 0; i < limit; i++) {
        const s = spots[i], d = Math.hypot(s.x-c.x,s.z-c.z);
        if (d > r.drop || !frustum.intersectsSphere(sphere.set(centre.set(s.x,s.y+1,s.z),4))) continue;
        const lod = level === 'laptop' && d < r.near && set.near.length ? 'near' : 'low';
        const targets = set[lod].length ? set[lod] : set[lod === 'near' ? 'low' : 'near'];
        const at = set[lod].length ? lod : (lod === 'near' ? 'low' : 'near');
        for (const {mesh,part} of targets) mesh.setMatrixAt(used[at],mix.multiplyMatrices(s.matrix,part.local));
        used[at]++;
      }
      for (const lod of ['near','low']) for (const {mesh} of set[lod]) {
        mesh.count = used[lod];
        mesh.instanceMatrix.needsUpdate = true;
      }
      parts[key].shown = used.near+used.low;
    }
  }

  function update({player, camera, hours, level, dt, time}) {
    const on = open();
    root.visible = on && built;
    if (!on) return;
    phone = level !== 'laptop';
    if (!built) { if (!loading) build(); return; }
    const night = lit(hours);
    for (const m of glow) m.emissiveIntensity = (base.get(m) ?? 1)*(night ? 1 : .2);
    glints.material.opacity += ((night ? .9+.1*Math.sin(time*2.3) : 0)-glints.material.opacity)*Math.min(1,dt*3);
    light.intensity = night ? 5 : 0;
    const near = Boolean(tree.userData.near) && !phone && Math.hypot(tree.position.x-player.x,tree.position.z-player.z) < 60;
    if (tree.userData.near) tree.userData.near.visible = near;
    tree.userData.low.visible = !near;
    if (hooked) {
      const mark = hung(), tint = tints[mark];
      hooked.visible = Boolean(tint);
      if (tint) {
        hooked.material.emissive.setHex(tint);
        hooked.material.emissiveIntensity = night ? 1.6+.2*Math.sin(time*2.1) : .35;
        hooked.rotation.y = Math.sin(time*.9)*.25;
      }
    }
    since += dt;
    if (since > .1) { since = 0; refresh(camera,level); }
  }

  const live = key => all[key].slice(0,caps[key][phone ? 'phone' : 'laptop']);
  return {
    group:root,
    update,
    get built() { return built; },
    get phone() { return phone; },
    get hooked() { return hooked?.visible ?? false; },
    get glints() { return glints; },
    get light() { return light; },
    get tree() { return tree; },
    planned:live,
    shown:() => Object.fromEntries(Object.keys(parts).map(k => [k,parts[k].shown ?? 0])),
    // Whether a point of the map is on the fir or on a snowman or a pile of gifts.
    solid(x, y) {
      if (!open()) return false;
      if (Math.hypot(x-fir.center[0],y-fir.center[1]) < fir.solid) return true;
      return ['snowman','gifts'].some(k => live(k).some(e => Math.hypot(x-e.at[0],y-e.at[1]) < foot[k]));
    },
    dispose() { scene.remove(root); }
  };
}
