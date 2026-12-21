import * as T from 'three';
import { getSmartGltfLoader } from '../floor-001/glb-rig-loader.js';
import { compile as peopleShader, lightPeople } from './people-light.js';
import { joined } from './folk.js';
import { lodFile } from './npcs.js';
import { createCrowd, createWalker, crowdShare, fit, routeFrom, stopsFor } from './town-walk.js';
import { crowdCap, crowdHair, crowdKinds, crowdLook, crowdModels, crowdOutfits, crowdPool, crowdRoutes, walkers as walkerData } from './town-life-data.js';

const FRAMES = 12;

// The walk cycle of a crowd file baked into a texture: one row per frame, one texel per vertex. A single draw then moves every
// instance with its own phase, which a skinned mesh cannot do.
async function bakeCrowd(name) {
  const {scene:model,animations} = await getSmartGltfLoader().loadAsync(`./${name}.glb`);
  const clip = animations.find(a => a.name === 'Walk');
  if (!clip) throw Error(name+' 缺少動作 Walk');
  const body = joined(model), count = body.geometry.attributes.position.count;
  const mixer = new T.AnimationMixer(model), action = mixer.clipAction(clip), v = new T.Vector3();
  action.play();
  const data = new Float32Array(count*FRAMES*4);
  for (let f=0;f<FRAMES;f++) {
    mixer.setTime(clip.duration*f/FRAMES);
    model.updateMatrixWorld(true);
    body.skeleton.update();
    for (let i=0;i<count;i++) {
      body.getVertexPosition(i,v).applyMatrix4(body.matrixWorld);
      data.set([v.x,v.y,v.z,1],(f*count+i)*4);
    }
  }
  // The head is the top of the body (a child's a little more); there what is not skin is hair, below it what is not skin is cloth.
  let low = Infinity, high = -Infinity;
  for (let i=0;i<count;i++) { low = Math.min(low,data[i*4+1]); high = Math.max(high,data[i*4+1]); }
  const neck = low+(high-low)*(/child|kid/.test(name) ? .78 : .845), head = new Float32Array(count);
  for (let i=0;i<count;i++) head[i] = data[i*4+1] > neck ? 1 : 0;
  const vat = new T.DataTexture(data,count,FRAMES,T.RGBAFormat,T.FloatType);
  vat.minFilter = vat.magFilter = T.NearestFilter;
  vat.needsUpdate = true;
  const geometry = body.geometry.clone();
  geometry.deleteAttribute('skinIndex'); geometry.deleteAttribute('skinWeight');
  geometry.morphAttributes = {};  // the blink of a walker's face is not baked
  geometry.setAttribute('head',new T.BufferAttribute(head,1));
  const material = body.material.clone();
  material.onBeforeCompile = shader => {
    peopleShader(shader);
    shader.uniforms.vat = {value:vat};
    shader.vertexShader = 'uniform sampler2D vat;\nattribute float cycle, head;\nattribute vec3 clothLight, clothDark, hairTint;\nvarying vec3 vLight, vDark, vHair;\nvarying float vHead;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      vLight = clothLight; vDark = clothDark; vHair = hairTint; vHead = head;
      float at = fract(cycle)*${FRAMES}.;
      int f0 = int(floor(at)) % ${FRAMES}, f1 = (f0+1) % ${FRAMES};
      vec3 transformed = mix(texelFetch(vat,ivec2(gl_VertexID,f0),0).xyz,texelFetch(vat,ivec2(gl_VertexID,f1),0).xyz,fract(at));`);
    shader.fragmentShader = 'varying vec3 vLight, vDark, vHair;\nvarying float vHead;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      {
        vec3 c = diffuseColor.rgb;
        float l = dot(c,vec3(.299,.587,.114));
        // Skin is light and warm: much more red than blue. Linen is light too, but nearly grey.
        float skin = smoothstep(.36,.46,(c.r-c.b)/max(c.r,.001))*smoothstep(.12,.2,l)*step(c.b,c.g);
        float keep = max(skin,1.-smoothstep(.02,.05,l));
        vec3 cloth = mix(vDark*clamp(l/.09,.5,1.6),vLight*clamp(l/.5,.6,1.2),smoothstep(.16,.32,l));
        vec3 hair = vHair*clamp(l/.1,.5,2.)*(1.-smoothstep(.4,.55,l))+c*smoothstep(.4,.55,l);
        diffuseColor.rgb = mix(mix(cloth,hair,vHead),c,keep);
      }`);
  };
  material.customProgramCacheKey = () => 'crowd-walk-bake';
  return {geometry,material};
}

// Clothes and hair of the crowd as colours per person on the shared texture, so no texture is added.
const linear = hex => new T.Color('#'+hex).toArray();
const outfits = crowdOutfits.map(([light,dark]) => [linear(light),linear(dark)]), hairs = crowdHair.map(linear);

// Walking townspeople and the crowd between them. `ground(x,z,from)` is the walker's footing (null where nothing may be stood on),
// `free(x,y)` the same test in map metres, `shown` lets a rule from outside (a cutscene, a shop) hide them all.
export function createTownLife({scene, data, ground, free, quality = () => 'laptop', shown = () => true, look = () => null}) {
  const people = walkerData.map((d,i) => {
    const route = routeFrom(data,d.route);
    fit(route,free);
    const stops = stopsFor(route,data.furniture);
    const walker = createWalker(route,{speed:d.speed,start:d.start,lane:d.lane,stops,rank:(i+1)/(walkerData.length+1)});
    return {file:d.file,walker,here:true,blink:2+i};
  });
  const routes = crowdRoutes.map(spec => routeFrom(data,spec));
  for (const r of routes) fit(r,free);
  const crowd = createCrowd(routes,crowdPool,{kinds:crowdKinds});
  crowd.members.forEach((m,i) => { m.index = i; });
  const kits = new Map(), meshes = new Map();
  let time = 0, loading = false, level = null;
  const crowdTotal = () => crowdCap[level === 'laptop' ? 'laptop' : 'phone'];

  async function load(p) {
    loading = p.asked = true;
    try {
      const {scene:model,animations} = await getSmartGltfLoader().loadAsync(lodFile(p.file,level));
      p.mixer = new T.AnimationMixer(model);
      p.actions = Object.fromEntries(animations.map(a => [a.name,p.mixer.clipAction(a)]));
      for (const need of ['Idle','Walk','Talk']) if (!p.actions[need]) throw Error(p.file+' 缺少動作 '+need);
      p.body = joined(model);
      p.model = model;
      p.current = null;
      lightPeople(model);
      model.visible = false;
      scene.add(model);
    } finally {
      loading = false;
    }
  }

  function play(p, name) {
    const next = p.actions[name] ?? p.actions.Talk;
    if (p.current === next) return;
    next.reset().play();
    if (p.current) p.current.crossFadeTo(next,.25,false);
    p.current = next;
  }

  async function makeKit(name) {
    if (kits.has(name)) return;
    kits.set(name,null);
    try {
      const kit = await bakeCrowd(name);
      const cap = crowdCap.laptop, mesh = new T.InstancedMesh(kit.geometry,kit.material,cap);
      mesh.frustumCulled = false; mesh.castShadow = false; mesh.count = 0; mesh.visible = false;
      mesh.geometry.setAttribute('cycle',new T.InstancedBufferAttribute(new Float32Array(cap),1));
      for (const key of ['clothLight','clothDark','hairTint']) mesh.geometry.setAttribute(key,new T.InstancedBufferAttribute(new Float32Array(cap*3),3));
      scene.add(mesh);
      meshes.set(name,mesh);
      kits.set(name,kit);
    } catch (e) {
      kits.delete(name);
      console.warn(e);
    }
  }

  const spot = new T.Object3D();
  let drawn = [];
  function drawCrowd(player, hours, dt, phone) {
    const names = crowdModels[phone ? 'phone' : 'laptop'], reach = phone ? 32 : 50;
    for (const [n,m] of meshes) if (!names.includes(n)) { m.count = 0; m.visible = false; }
    const pool = names.map(() => []), near = [];
    drawn = [];
    let moved = 0;
    const dir = look(), flat = dir ? Math.hypot(dir.x,dir.z) : 0, heading = flat > .01 ? {x:dir.x/flat,y:-dir.z/flat} : null;
    for (const m of crowd.members) {
      m.cycle = (m.cycle ?? m.phase)+dt*m.speed/1.2;
      if (m.fade < .03) continue;
      let d = Math.hypot(m.x-player.x,m.y+player.z);
      const dx = m.x-player.x, dy = m.y+player.z, behind = heading && d > 12 && (dx*heading.x+dy*heading.y)/d < -.3;
      if ((d > reach+6 || behind) && moved < 2 && crowd.recycle(m,player.x,-player.z,reach*.2,reach-8,heading)) { moved++; d = Math.hypot(m.x-player.x,m.y+player.z); }
      if (d < reach) near.push([d,m]);
    }
    // The nearest are drawn, whatever their body, so a thin street on the phone still shows all it may.
    for (const [d,m] of near.sort((x,y) => x[0]-y[0]).slice(0,crowdTotal())) pool[m.kind % names.length].push([d,m]);
    names.forEach((name,k) => {
      const mesh = meshes.get(name);
      if (!mesh) { makeKit(name); return; }
      const list = pool[k], {cycle,clothLight,clothDark,hairTint} = mesh.geometry.attributes;
      list.forEach(([d,m],i) => {
        const y = ground(m.x,-m.y,m.h) ?? m.h ?? .8;
        m.h = y;
        const edge = Math.min(1,(reach-d)/6);
        spot.position.set(m.x,y,-m.y);
        spot.rotation.set(0,m.yaw,0);
        spot.scale.set(1,.94+m.tint%.1*1.2,1).multiplyScalar(Math.max(.001,m.fade*edge));
        spot.updateMatrix();
        mesh.setMatrixAt(i,spot.matrix);
        cycle.setX(i,m.cycle);
        const look = crowdLook(m.index,names);
        clothLight.setXYZ(i,...outfits[look.outfit][0]); clothDark.setXYZ(i,...outfits[look.outfit][1]); hairTint.setXYZ(i,...hairs[look.hair]);
        drawn.push(`${name}|${look.outfit}|${look.hair}`);
      });
      mesh.count = list.length; mesh.visible = list.length > 0 && shown();
      mesh.instanceMatrix.needsUpdate = cycle.needsUpdate = clothLight.needsUpdate = clothDark.needsUpdate = hairTint.needsUpdate = true;
    });
  }

  return {
    people,crowd,meshes,
    looks: () => new Set(drawn).size,
    update(player, hours, dt, current = quality()) {
      time += dt;
      level = current;
      const phone = level !== 'laptop', share = crowdShare(hours), here = [player.x,-player.z];
      crowd.update(dt,hours);
      people.forEach((p, i) => {
        const w = p.walker, far = Math.hypot(w.x-here[0],w.y-here[1]);
        // Who is out follows the hour, but nobody appears or vanishes in front of the player.
        if (far > 25 || !p.model?.visible) p.here = w.rank <= share && (!phone || i === 0);
        w.update(dt,far < 30 ? here : null,free);
        w.h = ground(w.x,-w.y,w.h) ?? w.h ?? .8;
        if (!p.asked && !loading && far < 60 && p.here) load(p);
        if (!p.model) return;
        const visible = p.here && shown() && far < (phone ? 30 : 45);
        p.model.visible = visible;
        if (!visible) return;
        p.model.position.set(w.x,w.h,-w.y);
        p.model.rotation.y = w.yaw;
        p.body.castShadow = far < 16;
        play(p,w.clip);
        p.current.timeScale = w.mode === 'walk' ? w.rate : 1;
        p.mixer.update(dt);
        if (time > p.blink+.16) p.blink = time+2+3*Math.random();
        if (p.body.morphTargetInfluences) p.body.morphTargetInfluences[0] = Math.sin(Math.PI*T.MathUtils.clamp((time-p.blink)/.16,0,1));
      });
      drawCrowd(player,hours,dt,phone);
    }
  };
}
