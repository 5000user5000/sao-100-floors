// The people of Danac besides the five named NPCs: passers-by in every street (shared town-life, S28) and eight residents
// who stand at their work and have a few words to say. Bodies are the townspeople of floor 024, dressed in Danac's colours.
import * as THREE from 'three';
import { bakeCrowdModel, createTownCrowd, fit, hexToLinear, routeFrom } from '../../shared/town-life/index.js';
import { getSmartGltfLoader } from '../../shared/models/rig-loader.js';
import { STREETS } from './danac-city.js';

const BODIES = new URL('../floor-024/', import.meta.url);
const body = (name, more) => ({ name, url: new URL(`${name}.glb`, BODIES).href, ...more });
const load = (url) => getSmartGltfLoader().loadAsync(url);

// [light cloth, dark cloth]: undyed wool and flour white, slate, rust, moss, mill blue
const OUTFITS = [
  ['E4DED0', '46525F'], ['CFC7B4', '6A4030'], ['C6D0D6', '34424E'], ['E2D3B0', '56633E'], ['EFE8DA', '6E3431'], ['B9C4C6', '4A4038'],
  ['D8DCCB', '3D5964'], ['DCC3A0', '37474A'], ['CBCAC4', '54506A'], ['EADBC0', '7A5632'], ['AEBBC8', '3F4347']
];
const HAIR = ['1E1814', '3B2A1E', '6A3F22', '8C5A34', '9A9288'];

// x, z: place, yaw: 0 looks to +z. lines follow one another each time; `mended` comes first once the third mill turns again.
const RESIDENTS = [
  { id: 'carter', body: 'folk_porter_low', x: 47, z: -32.4, yaw: 0.5, look: [0, 1], name: '運麥車夫', place: '鐵軸磨坊街',
    lines: ['「十二座風車，每座吃的麥子都不一樣多。風大的日子，我這趟車得跑上六回。」', '「推車別走街心，風從背後一頂，煞都煞不住。貼著磨坊牆腳走才穩。」'],
    mended: '「三號又轉起來了！你聽，那聲音多順。今天總算不用把麥子繞去別座磨。」' },
  { id: 'draper', body: 'folk_matron_low', x: 57, z: -21.7, yaw: Math.PI, look: [4, 2], name: '帆布攤販', place: '鐵軸磨坊街',
    lines: ['「風車的帆布破了別丟，剪一剪就是耐用的圍裙。丹納克人身上穿的，多半都在天上轉過。」', '「挑布先看織得密不密。拿起來對著風，臉上還覺得涼，就是太疏了。」'] },
  { id: 'oldman', body: 'folk_elder_man_low', x: 47, z: 6.6, yaw: Math.PI * 0.9, look: [5, 4], name: '曬太陽的老人', place: '暖石東街',
    lines: ['「這條街的石板吸了一整天太陽，傍晚還是暖的，所以叫暖石街。你坐下來試試。」', '「四月的風最好，不搶你的帽子，只跟你打聲招呼。」'] },
  { id: 'girl', body: 'folk_kid_girl_low', neck: 0.78, x: 59.4, z: -8.4, yaw: 0.6, look: [9, 3], name: '數風車的小孩', place: '井口後院',
    lines: ['「我數過了，一共十二座！有一座躲在後面，要走到後巷才看得到。」', '「往井裡喊一聲，它會慢慢回你。風大的時候，它就不理人了。」'],
    mended: '「三號風車醒了！它的手臂最長，我一眼就認得。」' },
  { id: 'guard', body: 'folk_guard_low', x: 5.6, z: 27.4, yaw: Math.PI, look: [2, 0], name: '南門守望', place: '南門',
    lines: ['「出了這道門就不是安全區了。草坡看著平靜，逆風的時候聽不見身後的腳步，自己多回頭。」', '「往南走到底有棵大榆樹。要休息就去那裡，樹後面背風。」'] },
  { id: 'widow', body: 'folk_elder_woman_low', x: -9.2, z: 14.6, yaw: 2.2, look: [6, 4], name: '餵鴿子的老婦人', place: '風車轉移門廣場',
    lines: ['「鴿子比誰都懂風。牠們全擠到噴泉東邊，就是西風要來了。」', '「餐館的湯別等它涼，這裡的風喝得比你快。」'] },
  { id: 'smith', body: 'crowd_m1', x: 78.5, z: -21.8, yaw: Math.PI, look: [10, 1], name: '工坊學徒', place: '鐵軸磨坊街',
    lines: ['「牆上那些叉形鐵件不是裝飾，是把整面牆拉住的。風車轉久了，房子也會跟著抖。」', '「冷鋼要慢慢敲。塔莉亞的爐子用風車鼓風，火候比我們這邊穩得多。」'] },
  { id: 'weaver', body: 'crowd_f1', x: -31, z: -53, yaw: 1.1, look: [3, 2], name: '補帆婦人', place: '西風巷',
    lines: ['「一面帆九公尺長，補一次要三個人抬。你看見誰肩上有白線頭，那就是我們這行的。」', '「西邊來的風先經過這條巷子。門要是自己響，我就知道該收衣服了。」'] }
];

function dress(kit, places) {
  const mesh = new THREE.InstancedMesh(kit.geometry, kit.material, places.length);
  const add = (name, size, get) => kit.geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(places.flatMap(get)), size));
  add('cycle', 1, (r, i) => [i * 0.31]);
  add('clothLight', 3, (r) => hexToLinear(OUTFITS[r.look[0]][0]));
  add('clothDark', 3, (r) => hexToLinear(OUTFITS[r.look[0]][1]));
  add('hairTint', 3, (r) => hexToLinear(HAIR[r.look[1]]));
  return mesh;
}

/** solid(x, z, pad): something stands there. height(x, z): the ground. */
export function createDanacFolk({ scene, camera, solid, height, flags }) {
  const phone = matchMedia('(pointer: coarse)').matches;
  // Streets cut where something stands in the middle of them (the gate, the fountain, a well), each piece a route of its own.
  const routes = [];
  const walkable = (x, y) => !solid(x, -y, 0.35);
  const addRoute = (points, more = {}) => {
    const route = routeFrom([], { points, ...more });
    fit(route, walkable, 2.6);
    if (route.length > 9) routes.push(route);
  };
  for (const { id, a, b, w } of STREETS) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]), at = (s) => [a[0] + (b[0] - a[0]) * s / length, -(a[1] + (b[1] - a[1]) * s / length)];
    let from = null;
    for (let s = 1; s <= length; s += 0.5) {
      const ok = s < length - 1.5 && !solid(at(s)[0], -at(s)[1], 0.8);
      if (ok && from === null) from = s;
      if (!ok && from !== null) { addRoute([at(from), at(s - 0.5)], { id: `${id}-${from}`, dense: w < 7, weight: (s - from) * (w > 7 ? 1.4 : 0.8) }); from = null; }
    }
  }
  const ring = (r, n = 20) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * Math.PI * 2) * r, Math.sin(i / n * Math.PI * 2) * r]);
  addRoute(ring(20), { id: 'plaza', loop: true, weight: 150 });

  const frustum = new THREE.Frustum(), view = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 1.3), dir = new THREE.Vector3();
  const crowd = createTownCrowd({
    scene, routes, load,
    models: {
      laptop: [body('crowd_f1'), body('crowd_m1'), body('crowd_f2'), body('crowd_m2'), body('folk_porter_low'), body('folk_matron_low'),
        body('folk_kid_boy_low', { neck: 0.78, kid: true }), body('folk_kid_girl_low', { neck: 0.78, kid: true }), body('folk_elder_man_low'), body('folk_elder_woman_low')],
      phone: [body('crowd_f1'), body('crowd_m1')]
    },
    ground: (x, z) => height(x, z),
    quality: () => (phone ? 'phone' : 'laptop'),
    caps: { laptop: 26, phone: 8 }, pool: 130, outfits: OUTFITS, hair: HAIR,
    look: () => camera.getWorldDirection(dir),
    seen: (x, y, z) => { ball.center.set(x, y + 0.9, z); return frustum.intersectsSphere(ball); },
    onError: (error) => console.warn('路人模型未載入', error)
  });

  // Residents, one mesh for each body
  const people = RESIDENTS.map((r) => ({ ...r, y: height(r.x, r.z), turn: r.yaw, said: 0 })), standing = [];
  for (const name of new Set(people.map((r) => r.body))) {
    const places = people.filter((r) => r.body === name);
    load(new URL(`${name}.glb`, BODIES).href)
      .then((gltf) => bakeCrowdModel(gltf, { clip: 'Idle', neck: places[0].neck }))
      .then((kit) => {
        const mesh = dress(kit, places);
        mesh.frustumCulled = false;
        scene.add(mesh);
        standing.push({ mesh, places });
      })
      .catch((error) => console.warn('居民模型未載入', name, error));
  }

  // One soft shadow under everybody
  const blobs = new THREE.InstancedMesh(
    new THREE.CircleGeometry(0.42, 14).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 64);
  blobs.frustumCulled = false;
  scene.add(blobs);

  const place = new THREE.Object3D(), m = new THREE.Matrix4(), spot = new THREE.Vector3();
  const others = people.map((r) => ({ x: r.x, y: -r.z }));
  return {
    crowd, people, routes,
    /** Named NPCs the passers-by walk around. */
    avoid(x, z) { others.push({ x, y: -z }); },
    interactables: people.map((r) => ({ id: `folk_${r.id}`, pos: new THREE.Vector3(r.x, r.y, r.z), radius: 3, label: `與${r.name}說話` })),
    getDialogue(id) {
      const r = people.find((one) => `folk_${one.id}` === id);
      if (!r) return null;
      const lines = r.mended && flags().flag_f059_windmill_three_repaired ? [r.mended, ...r.lines] : r.lines;
      return { speaker: `${r.name} // ${r.place}`, text: lines[r.said++ % lines.length], choices: [{ label: '告辭', action: () => {} }] };
    },
    update(dt, player, hours) {
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      crowd.update(player, hours, dt, undefined, others);
      let n = 0;
      const shade = (x, y, z) => { if (n < 64) blobs.setMatrixAt(n++, m.makeTranslation(x, y + 0.03, z)); };
      for (const { mesh, places } of standing) {
        const cycle = mesh.geometry.attributes.cycle;
        places.forEach((r, i) => {
          const near = Math.hypot(player.x - r.x, player.z - r.z);
          const want = near < 5 ? Math.atan2(player.x - r.x, player.z - r.z) : r.yaw;
          r.turn += Math.atan2(Math.sin(want - r.turn), Math.cos(want - r.turn)) * Math.min(1, dt * 4);
          place.position.set(r.x, r.y, r.z);
          place.rotation.y = r.turn;
          place.updateMatrix();
          mesh.setMatrixAt(i, place.matrix);
          cycle.setX(i, cycle.getX(i) + dt / 4);
          if (near < 60) shade(r.x, r.y, r.z);
        });
        mesh.visible = places.some((r) => Math.hypot(player.x - r.x, player.z - r.z) < 70);
        mesh.instanceMatrix.needsUpdate = cycle.needsUpdate = true;
      }
      for (const mesh of crowd.meshes.values()) for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, m);
        spot.setFromMatrixPosition(m);
        shade(spot.x, spot.y, spot.z);
      }
      blobs.count = n;
      blobs.instanceMatrix.needsUpdate = true;
    }
  };
}
