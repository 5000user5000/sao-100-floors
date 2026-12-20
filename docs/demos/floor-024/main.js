import * as T from 'three';
import { initialQuality, sampleQuality } from './quality.js';
import { makeGround } from './ground.js';
import { makeCauseway } from './causeway.js';
import { createSettings, levels as qualityLevels } from './settings.js';
import { readFlags } from './flags.js';
import { makeCeiling } from './ceiling.js';
import { makeFarShore } from './far-shore.js';
import { placeIsle } from './isle-props.js';
import { placeMist } from './mist-isles.js';
import { makeReed } from './reed.js';
import { footing, moorings, slide } from './walk.js';
import { createMover } from './mover.js';
import { createLand } from './land.js';
import { field as sunkenTown } from './sunken-plan.js';
import { field as reedShore } from './reed-ground.js';
import { createSunken } from './sunken.js';
import { field as lockChamber } from './chamber-plan.js';
import { createChamber } from './chamber.js';
import { createZones } from './zones.js';
import { systems } from './systems.js';
import { createActions } from './actions.js';
import { createMapState, mapData } from './map-state.js';
import { createMapView } from './map-view.js';
import { createTravel } from './travel.js';
import { createTravelView } from './travel-view.js';
import { createCity, inside } from './city-map.js';
import { buildCity, shoreField } from './city.js';
import { placeShopHouses } from './shop-houses.js';
import { height, pose, ferryAt } from './lake.js';
import { createWater } from './water.js';
import { update as updateLeaves } from './foliage.js';
import { loadHarbor } from './harbor.js';
import { landmarks } from './landmarks.js';
import { shadowProxy } from './shadow-proxies.js';
import { lookAtHero } from './see-through.js';
import { getSmartGltfLoader } from '../floor-001/glb-rig-loader.js';
import { lightPeople, setPeopleLight } from './people-light.js';
import { fitCamera } from './camera-clip.js';
import { createAincradCinemaPipeline } from '../floor-001/aincrad-lighting.js';
import { AincradClock } from '../../shared/sky/sky-core.js';
import { AincradSky, loadStarData } from '../../shared/sky/sky-render.js';

function block(parent, dimensions, position, color) {
  const mesh = new T.Mesh(new T.BoxGeometry(...dimensions),
    new T.MeshStandardMaterial({ color }));
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

async function place(scene, path, height, x, z, yaw = 0) {
  const { scene: model } = await getSmartGltfLoader().loadAsync('../../shared/models/' + path);
  const bounds = new T.Box3().setFromObject(model);
  const size = bounds.getSize(new T.Vector3());
  if (!(size.y > 0)) throw Error('模型尺寸異常 ' + path);
  model.scale.multiplyScalar(height / size.y);
  model.rotation.y = yaw;
  bounds.setFromObject(model);
  const center = bounds.getCenter(new T.Vector3());
  model.position.add(new T.Vector3(x - center.x, .8 - bounds.min.y, z - center.z));
  scene.add(model);
  return model;
}

async function loadProps() {
  const { scene } = await getSmartGltfLoader().loadAsync('./props.glb');
  return (name, parent, position, yaw = 0) => {
    const source = scene.getObjectByName(name);
    if (!source) throw Error('道具不存在 ' + name);
    const copy = source.clone();
    copy.position.set(...position);
    copy.rotation.set(0, yaw, 0);
    parent.add(copy);
    return copy;
  };
}

// A plain stand-in for the walker. The characters come with the next change.
function walker() {
  const body = new T.Group();
  const cloth = new T.MeshStandardMaterial({ color: 0x25272e });
  const skin = new T.MeshStandardMaterial({ color: 0xe6c3a3 });
  const torso = new T.Mesh(new T.CapsuleGeometry(.26, .75, 4, 10), cloth);
  torso.position.y = .98;
  const head = new T.Mesh(new T.SphereGeometry(.2, 14, 10), skin);
  head.position.y = 1.72;
  body.add(torso, head);
  return body;
}

export async function start() {
  const [world,shapes,cityData] = await Promise.all(['data','shapes','city'].map(async name => {
    const response = await fetch('./world/'+name+'.json');
    if (!response.ok) throw Error('地圖資料讀取失敗 ' + response.status);
    return response.json();
  }));
  const renderer = new T.WebGLRenderer({ antialias: true });
  renderer.shadowMap.enabled = true;
  document.body.append(renderer.domElement);
  const scene = new T.Scene();
  scene.fog = new T.FogExp2(0xabcddd, .008);
  const camera = new T.PerspectiveCamera(48, 1, .1, 9000);
  const params = new URLSearchParams(location.search);
  const review = params.get('map') === 'review';
  const hud = await systems.hud(params.get('hud'))(renderer.domElement);
  const store = await systems.store();
  const settings = createSettings(store), urlQuality = params.get('quality');
  const chosenQuality = () => urlQuality ?? qualityLevels[settings.get('quality')] ?? null;
  let override = chosenQuality();
  let level = initialQuality(matchMedia('(pointer:coarse)').matches,override);
  let slow = 0, resumed = performance.now();
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(level === 'laptop' ? Math.min(devicePixelRatio, 1.5) : 1);
    renderer.setSize(innerWidth, innerHeight);
  }
  resize();
  addEventListener('resize', resize);
  const pipeline = createAincradCinemaPipeline(renderer, camera);
  const sun = new T.DirectionalLight();
  const hemi = new T.HemisphereLight(), shade = new T.Color(), aim = new T.Vector3();
  scene.add(sun, sun.target, hemi);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(level === 'laptop' ? 2048 : 1024);
  Object.assign(sun.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:200,far:360});
  sun.shadow.normalBias = .03;
  await loadStarData();
  const sky = new AincradSky({ renderer, scene, camera, preset: { floor: 24 } });
  const clock = new AincradClock();
  const live = readFlags(store,{review,listed:params.get('flag')});
  const charted = mapData(world,shapes,live), [yard] = charted.yards;
  const city = createCity({...cityData,yard:yard.objects});
  const land = createLand(charted,city,[sunkenTown,reedShore,lockChamber]), zones = createZones(world,charted.places);
  const isle = land.islands.find(i => i.ring), {table:desk,bell} = isle.spots;
  const shores = [...city.islands,...land.decks].map(d => d.polygon);
  const {water,updateWater} = createWater(T,scene,shoreField(shores,[-170,-185,600,916]),isle.center);
  const updateGround = makeGround(T,scene,land), causeway = makeCauseway(T,scene,land), updateCeiling = makeCeiling(scene), updateShore = makeFarShore(scene), updateIsle = placeIsle(scene,land), updateMist = placeMist(scene,land.islands.find(i => i.id === 'mist-isles').center), sunken = createSunken(scene), reed = makeReed(scene), chamber = createChamber(scene);
  let groundWetness = 0;
  const player = new T.Group();
  scene.add(player);
  player.position.y = .8;
  const prop = await loadProps();
  const avatar = walker();
  player.add(avatar);
  // Night fill so the walker stays readable between the path lamps.
  const glow = new T.PointLight(0xbcd2ff,0,9,1.4);
  glow.position.set(2.2,2.6,.8);
  player.add(glow);
  const harbor = await loadHarbor(scene,land);
  const lightPath = landmarks(scene,world,land,harbor);
  const townKit = (await getSmartGltfLoader().loadAsync('./town.glb')).scene;
  const town = buildCity(scene,city,townKit,land.props);
  const shopHouses = await placeShopHouses(scene,city);
  const solids = [...town.solids,sunken.barrier,chamber.barrier];
  // Simple proxies keep camera and sight rays cheap. The visible stall is a single model.
  function proxy(size, position) {
    const mesh = block(scene,size,position,0);
    mesh.visible = false;
    solids.push(mesh);
  }
  for (const x of [-432,-428]) {
    for (const z of [-5,-2.6]) proxy([.22,3,.22],[x,2.3,z]);
  }
  proxy([5.2,.16,3.1],[-430,4.05,-3.8]);
  // Testing the gate's own 220,000 triangles every frame cost up to 12 ms.
  for (const x of [-1.8,1.8]) proxy([1.4,5.6,1.8],[x,3.6,-4.5]);
  proxy([.5,1.8,.5],[3.7,1.7,-3.1]);
  prop('Stall',scene,[-430,.8,-3.5]);
  prop('Ledger',scene,[-430.05,1.81,-2.86],.08);
  prop('Inkwell',scene,[-429.62,1.81,-2.92]);
  const [deskX,deskY] = desk.center;
  prop('Table',scene,[deskX,.8,-deskY],-Math.PI/2);
  prop('Map',scene,[deskX,1.568,-deskY-.1],-Math.PI/2);
  prop('Inkwell',scene,[deskX+.16,1.568,-deskY+.46]);
  prop('Bell',scene,[bell.center[0],.8,-bell.center[1]],-Math.PI/2+.3);
  const boat = (await getSmartGltfLoader().loadAsync('./skiff.glb')).scene;
  const buoy = new T.Group();
  scene.add(buoy);
  prop('Buoy',buoy,[0,0,0]);
  prop('Pennant',buoy,[0,1.68,0],Math.PI/2);
  scene.add(boat);
  const ferry = boat.clone();
  scene.add(ferry);
  harbor.canopy(ferry);
  moorings.forEach((x,i)=>prop('Bollard',scene,[x,.8,6.55],i*1.7));
  const results = await Promise.allSettled([
    place(scene, 'landmarks/landmark_teleport_gate_arch.glb', 6, 0, -4.5),
    place(scene, 'npcs/npc_town_gate_guard.glb', 1.78, 3.7, -3.1),
    place(scene, 'props/prop_guild_quest_board.glb', 2.8, -16.5, 18.5, 2.52)
  ]);
  if (results[1].value) lightPeople(results[1].value);
  const questBoard = results[2].value;
  const failures = results.filter(r => r.status === 'rejected');
  for (const failure of failures) console.error(failure.reason);
  const map = createMapState(charted,() => store,review);
  const miniCanvas = document.createElement('canvas'), fullCanvas = document.createElement('canvas');
  const travel = createTravel({map,prepare:id => Promise.all([sunken.prepare(id) ?? reed.prepare(id) ?? chamber.prepare(id) ?? updateIsle.prepare(id) ?? updateMist.prepare(id)]),move:arrive,at:() => [player.position.x,-player.position.z]});
  const updateTravel = createTravelView(scene,travel.points);
  const charts = createMapView(map,miniCanvas,fullCanvas,city,travel.points);
  hud.setMinimap(miniCanvas);
  hud.setMap(fullCanvas);
  let mapOpen = false, mapNote = '', mapDue = 0, placeLabel = '', crossing = '', ready = false, notes = '', chosen = null;
  const paused = () => mapOpen || travel.moving;
  function drawMap(full) {
    const point = [player.position.x,-player.position.z];
    const heading = Math.atan2(-Math.cos(player.rotation.y),-Math.sin(player.rotation.y));
    const target = map.nav ? map.nav.arrive : null;
    if (full) charts.full(point,heading,target,chosen);
    else charts.mini(point,heading,target);
  }
  function present() {
    const {notice,points,blocked} = travel.view();
    hud.render({prompt:travel.near(),message:[map.warning,notice].filter(Boolean).join('\n'),
      place:placeLabel,crossing,mapOpen,mapNote,ready,status:notes,
      travel:{points,chosen,blocked}});
  }
  function toggleMap() {
    if (travel.moving) return false;
    mapOpen = !mapOpen;
    chosen = null;
    mapNote = review ? '審查模式：點地點可直接跳過去' : '點地點可設為導航目標　虛線為尚未開放';
    if (mapOpen) drawMap(true);
  }
  // The only place that moves the player without walking.
  function arrive({arrive:[x,y],level:ground = .8,yaw = actions.yaw}) {
    player.position.set(x,ground,-y);
    actions.face(yaw);
    player.rotation.y = yaw;
    carried = 0;
    mover.stop();
    follow(0);
  }
  let sprint = false;
  const mover = createMover(), ground = {city,land};
  const actions = createActions({
    'world.interact':() => travel.near() ? toggleMap() : false,
    'move.sprint':e => { sprint = e.phase === 'start'; },
    'ui.map':toggleMap,
    'travel.to'(e) {
      const refusal = travel.request(e.place);
      if (refusal) { mapNote = refusal; return false; }
      mapOpen = false;
    },
    'ui.back'() { if (mapOpen) mapOpen = false; else return false; },
    'map.pan'(e) { if (!mapOpen) return false; charts.pan(e.dx,e.dy); drawMap(true); },
    'map.zoom'(e) { if (!mapOpen) return false; charts.zoom(e.factor,e.x,e.y); drawMap(true); },
    'map.pick'(e) {
      const id = mapOpen && charts.pick(e.x,e.y);
      if (!id) return false;
      const place = map.places.find(p => p.id === id);
      if (review) {
        arrive(place);
        mapNote = '已移到'+place.name+(place.open ? '' : '，這裡尚未製作');
      } else {
        mapNote = map.navigate(id);
        chosen = travel.usable(id) ? id : null;
      }
      drawMap(true);
    }
  },paused,(event,result) => {
    if (result === 'accepted' && !event.id.startsWith('move.') && event.id !== 'camera.look') present();
  },1.31,() => settings.get('sensitivity')); // Arrivals face the canal and the fish market.
  player.rotation.y = actions.yaw;
  hud.connect(actions);
  const flag = new T.Group();
  flag.position.set(-432,5.3,-2.6);
  flag.rotation.y = -Math.PI/4;
  block(scene,[.08,2,.08],[-432,4.6,-2.6],0x663f2d);
  block(flag,[1.25,.42,.04],[.625,0,0],0xf09836);
  scene.add(flag);
  const board = new T.Group();
  board.position.set(-10,3.75,-8);
  board.rotation.y = -.67;
  scene.add(board);
  const plaza = block(board,[.1,1.25,3.4],[0,0,0],0x254133);
  harbor.frame(board);
  solids.push(plaza);
  const plazaCanvas = document.createElement('canvas');
  plazaCanvas.width = 512;
  plazaCanvas.height = 192;
  const sign = new T.CanvasTexture(plazaCanvas);
  sign.colorSpace = T.SRGBColorSpace;
  plaza.material.map = sign;
  plaza.material.color.set(0xffffff);
  plaza.material.emissiveMap = sign;
  plaza.material.emissive.setScalar(.65);
  const ctx = plazaCanvas.getContext('2d');
  let lastSlot;
  const ferryRules = world.ferry;
  // The ferry sails every interval; weather and wind stay fair here.
  const trip = ms => ({slot:Math.floor(ms/(ferryRules.interval_game_minutes*60000)),weather:'clear',wind:3,reasons:[]});
  function updateHarbor(now,dt,t) {
    if (lastSlot !== now.slot) {
      lastSlot = now.slot;
      sky.setPreset({floor:24,weather:{type:'clear',intensity:0}});
      ctx.fillStyle = '#112f36';
      ctx.fillRect(0,0,512,192);
      ctx.fillStyle = '#f8dc91';
      ctx.font = 'bold 40px sans-serif';
      ctx.fillText('決鬥小島　渡船',22,51);
      ctx.fillStyle = 'white';
      ctx.fillText('正常發船',22,111);
      ctx.fillStyle = '#ffda92';
      ctx.font = '30px sans-serif';
      ctx.fillText('決鬥小島 · 出北橋門',22,165);
      sign.needsUpdate = true;
    }
    flag.rotation.z = -.4 + .035*now.wind + .06*Math.sin(5*t);
    updateGround(groundWetness);
    scene.fog.density = .00029 + updateMist.fog({x:player.position.x,z:player.position.z});
  }
  const target = new T.Vector3();
  const offset = new T.Vector3();
  const ray = new T.Raycaster();
  let zone;
  const castSolids = (from, dir, far) => {
    ray.set(from,dir);
    ray.far = far;
    return ray.intersectObjects(solids,true)[0]?.distance ?? Infinity;
  };
  function follow(dt) {
    const p = player.position, {yaw} = actions;
    if (dt) {
      const x = p.x, z = p.z, gone = mover.step(actions,player.rotation.y,{combat:false,held:sprint,target:0},dt), [vx,vz] = mover.velocity;
      player.rotation.y = gone.yaw;
      if (vx || vz) slide(p,vx*dt,vz*dt,ground);
      if (p.x === x && p.z === z && Math.hypot(vx,vz) > 1) mover.stop();
    }
    // Just under three metres above the ground, looking down 6 degrees, so buildings fill the view.
    target.set(p.x,p.y+2.15,p.z);
    lookAtHero(p);
    offset.set(5.8*Math.cos(yaw),.61,-5.8*Math.sin(yaw));
    fitCamera(target,offset,castSolids,[],camera.position);
    camera.lookAt(target);
    const point = [p.x,-p.z];
    zone = zones.at(point,zone?.id);
    const road = zone.id ? null : land.road(...point);
    placeLabel = (road ? [road.name,road.stop ?? (road.to && '距'+road.to+' '+Math.round(road.left)+' m')]
      : [zone.name || '帕納雷澤',city.islands.find(i => inside(point,i.polygon))?.name]).filter(Boolean).join(' · ');
  }
  scene.traverse(object => {
    if (!object.isMesh || object.material === water || object.material.isShaderMaterial) return;
    object.receiveShadow = true;
    // A road lies on the ground and casts nothing; its pass through the shared depth material would also draw a stale map from the island.
    object.castShadow = !object.material.userData?.ground && !object.userData.flat;
  });
  ['gate','guard'].forEach((name,i) => {
    const model = results[i].value;
    if (!model) return;
    model.traverse(o => { o.castShadow = false; });
    scene.add(shadowProxy(name));
  });
  const quayLight = new T.PointLight(0xffc386,0,20,1.5);
  quayLight.position.set(-432,4.4,6);
  scene.add(quayLight);
  function applyQuality() {
    resize();
    sun.shadow.mapSize.setScalar(level === 'laptop' ? 2048 : level === 'phone' ? 1024 : 512);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
    scene.traverse(o => {
      if (!o.isMesh) return;
      if (level !== 'laptop' && !o.isSkinnedMesh) o.castShadow = false;
      if (o.material === water || o.material.userData?.ground) {
        o.material.defines = {...o.material.defines,PHONE_DETAIL:Number(level !== 'laptop')};
        o.material.needsUpdate = true;
      }
    });
  }
  applyQuality();
  // Lowering applies at once; shadows that were switched off stay off until the page loads again.
  settings.subscribe(key => {
    if (key !== 'quality') return;
    override = chosenQuality();
    if (override && override !== level) { level = override; applyQuality(); }
  });
  const timer = new T.Timer();
  timer.connect(document);
  const step = 1/60;
  let carried = 0;
  let animation;
  follow(0);
  let elapsed = 0;
  function frame(now) {
    animation = requestAnimationFrame(frame);
    timer.update(now);
    if (document.hidden) return;
    const dt = Math.min(.05,Math.max(0,timer.getDelta()));
    const sample = sampleQuality(level,slow,timer.getDelta()*1000,now-resumed>3000 && !override);
    slow = sample.slow;
    if (level !== sample.level) { level = sample.level; applyQuality(); }
    elapsed += dt;
    sky.update(clock.tick(dt), dt);
    sun.target.position.copy(player.position);
    sky.applyLighting({ sun, hemi, fog: scene.fog });
    // Pale paving and plaster throw daylight back into the shaded side of the streets.
    hemi.intensity *= 1.7;
    const grey = hemi.color.r*.3+hemi.color.g*.5+hemi.color.b*.2;
    hemi.color.lerp(shade.setRGB(grey*1.05,grey,grey*.93),.4);
    hemi.groundColor.multiplyScalar(2.4);
    // A low sun turns golden and lights the trunk and the meadow from the side.
    const low = aim.subVectors(sun.position,sun.target.position).normalize().y;
    const gold = sun.color.r > sun.color.b ? 1-T.MathUtils.smoothstep(low,.10,.42) : 0;
    sun.color.lerp(shade.setRGB(1,.63,.25),.55*gold);
    sun.intensity *= 1+1.1*gold;
    hemi.groundColor.lerp(shade.setRGB(.42,.27,.12),.45*gold);
    const x = -430 + .65 * Math.sin(elapsed * .23);
    hud.tick(dt);
    travel.step(dt);
    carried = paused() ? 0 : carried+dt;
    while (carried >= step) {
      follow(step);
      carried -= step;
    }
    const now2 = trip(clock.ms), wind = now2.wind;
    updateLeaves(elapsed,wind);
    // The shared board has 95,000 triangles, so it only shows where it can be read.
    if (questBoard) questBoard.visible = Math.hypot(player.position.x+16.5,player.position.z-18.5) < 45;
    const motion = pose(x,8.6,elapsed,wind);
    boat.position.set(x,motion.y,8.6);
    boat.rotation.set(motion.roll,0,motion.pitch);
    buoy.position.set(-434,height(-434,7.5,elapsed,wind),7.5);
    const route = ferryAt(clock.ms,now2,world);
    const tilt = pose(route.x,route.z,elapsed,wind,route.yaw);
    ferry.position.set(route.x,tilt.y,route.z);
    ferry.rotation.set(tilt.roll,route.yaw,tilt.pitch,'YXZ');
    crossing = player.position.x < -423 ? '渡船 · '+route.status : '';
    updateWater(elapsed,wind,sun,clock.time.hours);
    updateHarbor(now2,dt,elapsed);
    updateCeiling(sky.lighting,scene.fog.density);
    updateShore(sky.lighting,scene.fog.density);
    causeway.userData.refresh();
    causeway.userData.update(player.position,level);
    updateIsle(player.position,level);
    updateMist(player.position,level);
    sunken.update(player.position,level,{time:elapsed,wind,wet:groundWetness,day:1-sky.lighting.night});
    chamber.update(player.position,level,{time:elapsed,camera});
    glow.intensity = clock.time.hours < 6 || clock.time.hours >= 18 ? 7 : 0;
    lightPath(clock.time.hours,false);
    const {hours} = clock.time;
    const evening = T.MathUtils.smoothstep(hours,17.2,18.6)+1-T.MathUtils.smoothstep(hours,5.2,6.4);
    setPeopleLight(evening);
    updateTravel(elapsed,evening,travel.view().dark);
    const lampNear = town.update(player.position,level,evening,groundWetness,quayLight);
    shopHouses.update(player.position,level);
    if (!lampNear) quayLight.position.set(-432,4.4,6);
    quayLight.intensity = evening*(lampNear ? 26 : 12);
    reed.update(player.position,camera.position,{level,time:elapsed,hours,evening,wind,wet:groundWetness,fog:scene.fog.color,sun,lamp:quayLight});
    map.update([player.position.x,-player.position.z],dt);
    if (elapsed >= mapDue) { mapDue = elapsed+1/15; drawMap(false); }
    present();
    pipeline.render(scene, camera);
  }
  function resetTime() {
    carried = 0;
    slow = 0;
    resumed = performance.now();
    timer.reset();
  }
  document.addEventListener('visibilitychange',resetTime);
  document.addEventListener('resume',resetTime);
  addEventListener('pagehide', event => {
    if (event.persisted) return;
    cancelAnimationFrame(animation);
    removeEventListener('resize',resize);
    scene.remove(quayLight);
    sun.shadow.dispose();
    timer.dispose();
    pipeline.dispose();
    sky.dispose();
    const resources = new Set();
    scene.traverse(object => {
      if (object.isInstancedMesh) resources.add(object);
      if (object.geometry) resources.add(object.geometry);
      if (!object.material) return;
      for (const material of [object.material].flat()) {
        resources.add(material);
        for (const value of Object.values(material)) if (value?.isTexture) resources.add(value);
      }
    });
    resources.forEach(resource => resource.dispose());
    renderer.dispose();
  });
  ready = true;
  notes = failures.map(f => '模型載入失敗｜' + f.reason.message).join('\n');
  frame(performance.now());
}
