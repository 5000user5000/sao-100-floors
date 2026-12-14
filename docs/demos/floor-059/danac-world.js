/**
 * SAO 100 Floors — Floor 059: Danac & The Wind Plateau (3D Playable World v0.1)
 * Floor Keeper: @andyy0216
 *
 * Reuses shared CC0 PBR textures & 3D character assets from ../floor-001/
 * (zero binary duplication) while rendering Danac's signature coldsteel windmills,
 * Warmstone Tavern, Breezy Plateau with the Quiet Elm Tree, Northern Steel Overlook,
 * and the massive Floor 60 steel underside overhead.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const PBR_BASE = '../floor-001/textures/pbr/';
const MODEL_BASE = '../floor-001/models/';

// Compact walkable showcase scale (1 unit = 1 meter, landmarks 25–110 m apart for smooth exploration)
const SPOTS = {
  plaza:     { pos: [0, 0, 0],       yaw: Math.PI,     zone: '風車轉移門廣場（安全區）' },
  windmill3: { pos: [-22, 0, -28],   yaw: Math.PI * 0.85, zone: '鐵軸磨坊街・三號大風車' },
  tavern:    { pos: [-26, 0, 26],    yaw: -Math.PI * 0.25, zone: '暖石餐館（背風窪地）' },
  elm:       { pos: [6, 0, 82],      yaw: Math.PI * 0.12, zone: '南坡・靜憩大榆樹（原著錨點）' },
  overlook:  { pos: [0, 3.2, -108],  yaw: Math.PI,     zone: '北側鋼骨觀測廊道（鋼鐵可見度 50%）' }
};

const MOODS = {
  spring: {
    skyTop: 0x3b76a8, skyHorizon: 0xb7d9ee, fog: 0xa9cde2, fogDensity: 0.0024,
    sunColor: 0xfff3dc, sunIntensity: 2.8, sunPos: [95, 115, 75],
    hemiSky: 0xbbe0ff, hemiGround: 0x3b4d38, hemiIntensity: 0.95,
    windBase: 6.4, exposure: 1.08
  },
  dusk: {
    skyTop: 0x263452, skyHorizon: 0xe69a63, fog: 0xc28460, fogDensity: 0.0031,
    sunColor: 0xffa65c, sunIntensity: 3.1, sunPos: [-110, 42, 60],
    hemiSky: 0xffbf88, hemiGround: 0x2b242c, hemiIntensity: 0.8,
    windBase: 8.2, exposure: 1.02
  },
  gust: {
    skyTop: 0x2e3b4a, skyHorizon: 0x7e8f9e, fog: 0x728392, fogDensity: 0.0042,
    sunColor: 0xd8e6f2, sunIntensity: 1.75, sunPos: [50, 95, -45],
    hemiSky: 0x9cb0c4, hemiGround: 0x29333a, hemiIntensity: 0.9,
    windBase: 12.8, exposure: 0.96
  }
};

const INTERACTABLES = [
  {
    id: 'andy',
    pos: new THREE.Vector3(-19.5, 0, -25.5),
    radius: 5.0,
    label: '與「安迪・測風者（@andyy0216）」對話',
    speaker: '安迪・測風者 // FLOOR 059 KEEPER (@andyy0216)',
    text: '「歡迎來到第 59 層丹納克。在五十九層，順風走省力，逆風走保命——別讓自己背對風口。我剛校準完三號大風車的冷鋼軸承，如果你最近在前線繃得太緊，不妨往南坡那棵大榆樹走走，那裡剛好在風切面下緣，很適合吹十分鐘風。」'
  },
  {
    id: 'helga',
    pos: new THREE.Vector3(-23.0, 0, 24.5),
    radius: 5.5,
    label: '與暖石餐館老闆娘「赫爾嘉」對話',
    speaker: '赫爾嘉・暖爐 // 暖石餐館',
    text: '「先把劍靠牆放著，這兒是安全區，湯涼了才真要命！剛烤好的黑麥麵包和慢燉牛肉湯都還熱著。對了——最近天黑以後別在巷口跟陌生人買來路不明的打折結晶，安迪和索倫都在盯這件事呢。」'
  },
  {
    id: 'elm',
    pos: new THREE.Vector3(6.0, 0, 86.0),
    radius: 7.5,
    label: '在「靜憩大榆樹」下小憩片刻',
    speaker: '回憶錨點 // 2024 年 4 月 11 日・風之高原',
    text: '你靠著粗壯的榆樹幹坐下。高空橫風在坡頂被枝葉柔化成輕緩的四月微風，草海隨風發出綿長的沙沙聲——頭頂鉛灰雲隙後仍是第 60 層龐大的冷鋼底盤，但至少在這半小時裡，你不必握緊劍柄。'
  },
  {
    id: 'overlook',
    pos: new THREE.Vector3(0.0, 3.2, -112.0),
    radius: 6.5,
    label: '俯瞰雲海與仰望第 60 層鋼鐵底盤',
    speaker: '北側鋼骨觀測廊道 // STEEL VISIBILITY 50%',
    text: '冰冷的冷鋼格柵在強風中微微震顫。抬頭望去，第 60 層的巨型鉚接承重桁架與天穹人工光盤的金屬邊框近在咫尺；遠方東北角，風脊迷宮塔正靜靜佇立在強風之中。'
  }
];

function terrainHeight(x, z) {
  // Dramatic northern rim cliff drop-off beyond z = -94 so the steel overlook truly cantilevers over the sky!
  if (z < -94) {
    const t = Math.min(1, (-94 - z) / 26);
    return -32 * t * t;
  }
  // Gentle rolling hill on southern plateau (z > 36)
  if (z > 36) {
    const t = Math.min(1, (z - 36) / 38);
    const hill = Math.sin(x * 0.025) * 1.4 + Math.cos((z - 80) * 0.03) * 2.2 + 2.4;
    return hill * t * t * (3 - 2 * t);
  }
  return 0;
}

function walkHeight(x, z) {
  // Northern Steel Overlook deck (x in [-18, 18], z in [-118, -96])
  if (z <= -96 && z >= -118 && Math.abs(x) <= 18) return 3.2;
  // Steel ramp connecting town north road (z = -82, y = 0) up to overlook (z = -96, y = 3.2)
  if (z < -82 && z > -96 && Math.abs(x) <= 5.2) {
    const t = (-82 - z) / 14;
    return 3.2 * t;
  }
  return terrainHeight(x, z);
}

function loadPbrSet(texLoader, name, repeatX = 1, repeatY = 1) {
  const mk = (file, srgb = false) => {
    const t = texLoader.load(`${PBR_BASE}${file}`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return {
    map: mk(`${name}_diff.webp`, true),
    normalMap: mk(`${name}_nor.webp`, false),
    roughnessMap: mk(`${name}_rough.webp`, false)
  };
}

export async function startDanacWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = MOODS.spring.exposure;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(MOODS.spring.skyHorizon);
  scene.fog = new THREE.FogExp2(MOODS.spring.fog, MOODS.spring.fogDensity);

  const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.2, 950);

  // Environment IBL (shared CC0 HDRI from floor-001)
  const pmrem = new THREE.PMREMGenerator(renderer);
  new RGBELoader().load(
    `${PBR_BASE}aincrad_sky_1k.hdr`,
    (hdr) => {
      scene.environment = pmrem.fromEquirectangular(hdr).texture;
      hdr.dispose();
      pmrem.dispose();
    },
    undefined,
    () => { pmrem.dispose(); }
  );

  // Lights
  const hemiLight = new THREE.HemisphereLight(MOODS.spring.hemiSky, MOODS.spring.hemiGround, MOODS.spring.hemiIntensity);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(MOODS.spring.sunColor, MOODS.spring.sunIntensity);
  sunLight.position.set(...MOODS.spring.sunPos);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.left = -120;
  sunLight.shadow.camera.right = 120;
  sunLight.shadow.camera.top = 120;
  sunLight.shadow.camera.bottom = -120;
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 380;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  // Sky Dome
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(MOODS.spring.skyTop) },
      bottomColor: { value: new THREE.Color(MOODS.spring.skyHorizon) }
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        float t = pow(max(h, 0.0), 0.55);
        gl_FragColor = vec4(mix(bottomColor, topColor, t), 1.0);
      }
    `
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(480, 32, 20), skyMat));

  // Shared PBR Materials
  const texLoader = new THREE.TextureLoader();
  const matCobble = new THREE.MeshStandardMaterial({ ...loadPbrSet(texLoader, 'cobble', 18, 18), roughness: 0.82, metalness: 0.08 });
  const matStone = new THREE.MeshStandardMaterial({ ...loadPbrSet(texLoader, 'castle_stone', 2, 3), roughness: 0.85, metalness: 0.05 });
  const matPlaster = new THREE.MeshStandardMaterial({ ...loadPbrSet(texLoader, 'plaster', 2, 2), roughness: 0.9, color: 0xf0e9dc });
  const matRoof = new THREE.MeshStandardMaterial({ ...loadPbrSet(texLoader, 'roof', 3, 2), roughness: 0.78 });
  const matColdsteel = new THREE.MeshStandardMaterial({ ...loadPbrSet(texLoader, 'dark_iron', 4, 4), roughness: 0.58, metalness: 0.72, color: 0x4b5663 });
  const matDeckStone = new THREE.MeshStandardMaterial({ ...loadPbrSet(texLoader, 'cobble', 6, 4), roughness: 0.84, metalness: 0.06, color: 0xb8c0c8 });
  const matWood = new THREE.MeshStandardMaterial({ ...loadPbrSet(texLoader, 'oak_wood', 2, 2), roughness: 0.78 });
  const matSail = new THREE.MeshStandardMaterial({ color: 0xf4efe3, roughness: 0.85, side: THREE.DoubleSide });
  const matGold = new THREE.MeshStandardMaterial({ color: 0xd8b87e, roughness: 0.32, metalness: 0.85 });

  // Ground Mesh (rolling plateau + cobblestone plaza)
  const groundGeo = new THREE.PlaneGeometry(360, 360, 96, 96);
  groundGeo.rotateX(-Math.PI / 2);
  const posAttr = groundGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const gx = posAttr.getX(i);
    const gz = posAttr.getZ(i);
    posAttr.setY(i, terrainHeight(gx, gz));
  }
  groundGeo.computeVertexNormals();
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x4b7447, roughness: 0.92, metalness: 0.02 });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = true;
  scene.add(ground);

  // Danac Cobblestone Town Plaza & Mill Row Road
  const plazaDisc = new THREE.Mesh(new THREE.CylinderGeometry(28, 28.5, 0.25, 48), matCobble);
  plazaDisc.position.set(0, 0.02, 0);
  plazaDisc.receiveShadow = true;
  scene.add(plazaDisc);

  const millRoad = new THREE.Mesh(new THREE.BoxGeometry(118, 0.22, 14), matCobble);
  millRoad.position.set(0, 0.01, -28);
  millRoad.receiveShadow = true;
  scene.add(millRoad);

  const northRoad = new THREE.Mesh(new THREE.BoxGeometry(10, 0.22, 82), matCobble);
  northRoad.position.set(0, 0.01, -41);
  northRoad.receiveShadow = true;
  scene.add(northRoad);

  const southPath = new THREE.Mesh(new THREE.BoxGeometry(7, 0.16, 40), matCobble);
  southPath.position.set(0, 0.01, 20);
  southPath.receiveShadow = true;
  scene.add(southPath);

  // Teleport Gate Arch + Wind Vane at Plaza Center
  const gateGroup = new THREE.Group();
  const pillarL = new THREE.Mesh(new THREE.BoxGeometry(1.6, 8.5, 1.6), matStone);
  pillarL.position.set(-4.5, 4.25, -4);
  pillarL.castShadow = true;
  const pillarR = pillarL.clone();
  pillarR.position.x = 4.5;
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(11.4, 1.4, 2.0), matColdsteel);
  lintel.position.set(0, 8.8, -4);
  lintel.castShadow = true;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.14, 12, 36), matGold);
  ring.position.set(0, 4.8, -4);
  gateGroup.add(pillarL, pillarR, lintel, ring);
  scene.add(gateGroup);

  // Rotating Windmill Fleet (6 signature 22m Coldsteel Windmills along Mill Row)
  const windmillRotors = [];
  function buildColdsteelWindmill(x, z, isNo3 = false) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    // Stone base tower
    const towerH = isNo3 ? 19.5 : 17.5;
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 4.2, towerH, 12), matStone);
    tower.position.y = towerH / 2;
    tower.castShadow = true;
    tower.receiveShadow = true;
    g.add(tower);

    // Conical roof cap
    const cap = new THREE.Mesh(new THREE.ConeGeometry(3.1, 3.6, 12), matRoof);
    cap.position.y = towerH + 1.6;
    cap.castShadow = true;
    g.add(cap);

    // Exposed Coldsteel Gearbox & Vertical Shaft on the back (Act VI 50% Steel Visibility!)
    const gearbox = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.0, 2.8), matColdsteel);
    gearbox.position.set(0, towerH - 2.2, -2.5);
    gearbox.castShadow = true;
    g.add(gearbox);

    const verticalShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, towerH - 2, 10), matColdsteel);
    verticalShaft.position.set(0, (towerH - 2) / 2, -3.2);
    verticalShaft.castShadow = true;
    g.add(verticalShaft);

    // Steel bracing rings around tower
    for (const ry of [5, 11, 15.5]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(4.2 - (ry / towerH) * 1.5, 0.14, 8, 24), matColdsteel);
      band.rotation.x = Math.PI / 2;
      band.position.y = ry;
      g.add(band);
    }

    // Windmill Rotor Hub & 4 Sails (facing WSW / front)
    const rotor = new THREE.Group();
    rotor.position.set(0, towerH - 1.5, 3.1);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 1.4, 12), matColdsteel);
    hub.rotation.x = Math.PI / 2;
    rotor.add(hub);

    const bladeLen = isNo3 ? 10.2 : 9.0;
    for (let i = 0; i < 4; i++) {
      const armGroup = new THREE.Group();
      armGroup.rotation.z = (i * Math.PI) / 2;
      const spar = new THREE.Mesh(new THREE.BoxGeometry(0.28, bladeLen, 0.24), matWood);
      spar.position.y = bladeLen / 2;
      spar.castShadow = true;
      const sail = new THREE.Mesh(new THREE.PlaneGeometry(1.9, bladeLen - 1.4), matSail);
      sail.position.set(1.05, bladeLen / 2 + 0.5, 0.05);
      sail.castShadow = true;
      armGroup.add(spar, sail);
      rotor.add(armGroup);
    }
    g.add(rotor);
    windmillRotors.push({ rotor, speedMul: isNo3 ? 1.15 : 0.85 + Math.random() * 0.3 });

    // Workshop shed beside Windmill #3 (Andy's Workshop)
    if (isNo3) {
      const shed = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.2, 6.0), matPlaster);
      shed.position.set(5.6, 2.1, 1.2);
      shed.castShadow = true;
      shed.receiveShadow = true;
      const shedRoof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 2.4, 4), matRoof);
      shedRoof.rotation.y = Math.PI / 4;
      shedRoof.position.set(5.6, 5.4, 1.2);
      shedRoof.castShadow = true;
      const lamp = new THREE.PointLight(0xffb86c, 6, 16);
      lamp.position.set(5.6, 3.4, 4.6);
      g.add(shed, shedRoof, lamp);
    }

    scene.add(g);
  }

  [
    [-54, -38, false],
    [-26, -38, true],   // Windmill #3 (Andy's Workshop)
    [4,   -38, false],
    [34,  -38, false],
    [-38, -62, false],
    [22,  -62, false]
  ].forEach(([wx, wz, is3]) => buildColdsteelWindmill(wx, wz, is3));

  // Warmstone Tavern (South-West sheltered hollow)
  {
    const tav = new THREE.Group();
    tav.position.set(-28, 0, 26);
    const body = new THREE.Mesh(new THREE.BoxGeometry(14, 6.2, 10), matPlaster);
    body.position.y = 3.1;
    body.castShadow = true;
    body.receiveShadow = true;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(10.5, 4.6, 4), matRoof);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.15, 1, 0.85);
    roof.position.y = 8.4;
    roof.castShadow = true;
    // Glowing amber windows
    const winMat = new THREE.MeshStandardMaterial({ color: 0xffc978, emissive: 0xffa03a, emissiveIntensity: 2.2 });
    for (const wx of [-3.6, 0, 3.6]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.8), winMat);
      w.position.set(wx, 3.0, 5.06);
      tav.add(w);
    }
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3.8, 1.5), matStone);
    chimney.position.set(4.5, 9.2, -2.0);
    const warmLight = new THREE.PointLight(0xffa94d, 10, 24);
    warmLight.position.set(0, 3.4, 7.5);
    tav.add(body, roof, chimney, warmLight);
    scene.add(tav);
  }

  // Quiet Elm Tree (Canon Anchor on Breezy Plateau, south slope)
  {
    const ex = 6, ez = 86;
    const ey = terrainHeight(ex, ez);
    const elm = new THREE.Group();
    elm.position.set(ex, ey, ez);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.15, 6.4, 10), matWood);
    trunk.position.y = 3.2;
    trunk.castShadow = true;
    elm.add(trunk);

    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3f7d46, roughness: 0.85 });
    const crowns = [
      [0, 7.8, 0, 4.6], [-2.8, 6.8, 1.4, 3.2], [2.9, 7.0, -1.2, 3.4],
      [0.6, 6.6, 2.8, 3.0], [-1.6, 7.2, -2.5, 3.1]
    ];
    for (const [cx, cy, cz, cr] of crowns) {
      const c = new THREE.Mesh(new THREE.DodecahedronGeometry(cr, 1), leafMat);
      c.position.set(cx, cy, cz);
      c.scale.y = 0.72;
      c.castShadow = true;
      elm.add(c);
    }

    // Leeward Stone Bench beside the Elm Tree
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 0.8), matStone);
    bench.position.set(2.4, 0.28, -1.8);
    bench.rotation.y = -0.35;
    bench.castShadow = true;
    elm.add(bench);
    scene.add(elm);
  }

  // GPU-Instanced Wind-Swaying Grass on the Breezy Plateau (3,500 blades)
  const GRASS_COUNT = 3500;
  const bladeGeo = new THREE.PlaneGeometry(0.18, 0.78);
  bladeGeo.translate(0, 0.39, 0);
  const grassUniforms = { uTime: { value: 0 }, uWind: { value: 1.0 } };
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x5c9652, roughness: 0.88, side: THREE.DoubleSide
  });
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = grassUniforms.uTime;
    shader.uniforms.uWind = grassUniforms.uWind;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uWind;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec4 instPos = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
         float bend = position.y * position.y * 0.42 * uWind;
         float wave = sin(uTime * (2.2 + uWind * 0.6) + instPos.x * 0.14 + instPos.z * 0.09);
         transformed.x += (0.45 + 0.35 * wave) * bend;
         transformed.z -= (0.20 + 0.18 * wave) * bend;`
      );
  };
  const grassMesh = new THREE.InstancedMesh(bladeGeo, grassMat, GRASS_COUNT);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < GRASS_COUNT; i++) {
    const gx = (Math.random() - 0.5) * 140;
    const gz = 34 + Math.random() * 92;
    const gy = terrainHeight(gx, gz);
    dummy.position.set(gx, gy, gz);
    dummy.rotation.y = Math.random() * Math.PI;
    const sc = 0.75 + Math.random() * 0.7;
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(i, dummy.matrix);
  }
  grassMesh.instanceMatrix.needsUpdate = true;
  scene.add(grassMesh);

  // Northern Overlook: Medieval Stonework & Wrought-Iron Gothic Gallery (y = 3.2, z = -96..-118)
  {
    const overlookGroup = new THREE.Group();

    // Stone masonry base slab + cobblestone deck surface (no stretched modern metal sheet)
    const deckBase = new THREE.Mesh(new THREE.BoxGeometry(36.4, 1.4, 22.4), matStone);
    deckBase.position.set(0, 2.35, -107);
    deckBase.receiveShadow = true;
    deckBase.castShadow = true;
    overlookGroup.add(deckBase);

    const deckTop = new THREE.Mesh(new THREE.BoxGeometry(35.6, 0.25, 21.6), matDeckStone);
    deckTop.position.set(0, 3.12, -107);
    deckTop.receiveShadow = true;
    overlookGroup.add(deckTop);

    // Heavy medieval stone masonry buttresses & curved stone corbel arches descending into the cliff
    for (const px of [-15, -5, 5, 15]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.4, 28, 2.8), matStone);
      pier.position.set(px, -11.5, -115.2);
      overlookGroup.add(pier);

      // Stepped stone corbel capital supporting the underside of the balcony
      const corbelUpper = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.4, 5.4), matStone);
      corbelUpper.position.set(px, 1.1, -113.4);
      const corbelLower = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.6, 3.8), matStone);
      corbelLower.position.set(px, -0.4, -114.2);
      overlookGroup.add(corbelUpper, corbelLower);

      // Curved stone rib arch bridging back toward the cliff wall
      const corbelArch = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.55, 8, 20, Math.PI * 0.5), matStone);
      corbelArch.rotation.y = Math.PI / 2;
      corbelArch.position.set(px, -5.2, -108.4);
      overlookGroup.add(corbelArch);
    }

    // Cobblestone ramp with low stone parapet walls from z = -82 (y = 0) up to z = -96 (y = 3.2)
    const rampLen = Math.hypot(14, 3.2);
    const rampAngle = Math.atan2(3.2, 14);
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.6, rampLen), matDeckStone);
    ramp.position.set(0, 1.32, -89);
    ramp.rotation.x = rampAngle;
    ramp.receiveShadow = true;
    ramp.castShadow = true;
    overlookGroup.add(ramp);

    for (const sx of [-5.2, 5.2]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.25, rampLen), matStone);
      curb.position.set(sx, 1.85, -89);
      curb.rotation.x = rampAngle;
      curb.castShadow = true;
      overlookGroup.add(curb);
    }

    // Stone corner & intermediate piers with warm wrought-iron wind lanterns
    const lanternGlow = new THREE.MeshStandardMaterial({ color: 0xffd28a, emissive: 0xffa03a, emissiveIntensity: 2.6 });
    for (const [lx, lz] of [[-17.4, -117.4], [-6.0, -117.4], [6.0, -117.4], [17.4, -117.4], [-17.4, -96.6], [17.4, -96.6]]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.8, 1.15), matStone);
      post.position.set(lx, 4.1, lz);
      post.castShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.22, 1.38), matStone);
      cap.position.set(lx, 5.05, lz);
      const ironFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.65, 6), matColdsteel);
      ironFrame.position.set(lx, 5.48, lz);
      const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.18), lanternGlow);
      bulb.position.set(lx, 5.48, lz);
      overlookGroup.add(post, cap, ironFrame, bulb);
    }
    const deckLightL = new THREE.PointLight(0xffb45c, 8, 22);
    deckLightL.position.set(-12, 6.2, -115);
    const deckLightR = deckLightL.clone();
    deckLightR.position.x = 12;
    overlookGroup.add(deckLightL, deckLightR);

    // Slender medieval wrought-iron railings between stone piers
    const railTopN = new THREE.Mesh(new THREE.BoxGeometry(35.0, 0.12, 0.14), matColdsteel);
    railTopN.position.set(0, 4.35, -117.4);
    const railMidN = railTopN.clone();
    railMidN.position.y = 3.82;
    const railW = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 20.8), matColdsteel);
    railW.position.set(-17.4, 4.35, -107);
    const railE = railW.clone();
    railE.position.x = 17.4;
    overlookGroup.add(railTopN, railMidN, railW, railE);

    for (let rx = -16.2; rx <= 16.2; rx += 1.6) {
      const baluster = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.15, 6), matColdsteel);
      baluster.position.set(rx, 3.78, -117.4);
      overlookGroup.add(baluster);
    }

    // 3 Overhead Wrought-Iron Arched Ribs framing the view toward Floor 60 steel underside
    for (const az of [-98, -107, -116]) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(17.2, 0.34, 8, 28, Math.PI), matColdsteel);
      arch.position.set(0, 3.2, az);
      overlookGroup.add(arch);
    }

    // Soft cloudbank sea below the northern rim cliff
    const cloudSea = new THREE.Mesh(
      new THREE.PlaneGeometry(420, 180),
      new THREE.MeshBasicMaterial({ color: 0xcbdbe8, transparent: true, opacity: 0.45, depthWrite: false })
    );
    cloudSea.rotation.x = -Math.PI / 2;
    cloudSea.position.set(0, -18, -170);
    overlookGroup.add(cloudSea);

    scene.add(overlookGroup);
  }

  // Overhead Floor 60 Colossal Steel Underside & Artificial Light Disc (Act VI 50% Steel Visibility)
  {
    const ceilGroup = new THREE.Group();
    ceilGroup.position.y = 148;
    const underside = new THREE.Mesh(
      new THREE.CylinderGeometry(240, 220, 8, 32),
      new THREE.MeshStandardMaterial({ color: 0x334152, roughness: 0.68, metalness: 0.72 })
    );
    ceilGroup.add(underside);
    // Radial steel truss ribs
    for (let i = 0; i < 8; i++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(440, 6, 5), matColdsteel);
      rib.position.y = -6;
      rib.rotation.y = (i * Math.PI) / 8;
      ceilGroup.add(rib);
    }
    // Artificial Light Disc Ring
    const lightRing = new THREE.Mesh(
      new THREE.TorusGeometry(62, 2.8, 12, 48),
      new THREE.MeshBasicMaterial({ color: 0xfff4d8 })
    );
    lightRing.rotation.x = Math.PI / 2;
    lightRing.position.y = -8;
    ceilGroup.add(lightRing);
    scene.add(ceilGroup);
  }

  // Distant Northeast Windspine Spire Silhouette (Labyrinth Tower)
  {
    const spire = new THREE.Group();
    spire.position.set(145, 0, -145);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(16, 24, 118, 12), matColdsteel);
    base.position.y = 59;
    const ringArena = new THREE.Mesh(new THREE.CylinderGeometry(22, 20, 8, 24), matStone);
    ringArena.position.y = 120;
    spire.add(base, ringArena);
    scene.add(spire);
  }

  // Simple NPC Markers for Andy & Helga
  function makeNpcAvatar(x, z, coatHex) {
    const g = new THREE.Group();
    g.position.set(x, terrainHeight(x, z), z);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.9, 6, 12), new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.7 }));
    body.position.y = 0.85;
    body.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), new THREE.MeshStandardMaterial({ color: 0xf1d2b6, roughness: 0.6 }));
    head.position.y = 1.56;
    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshBasicMaterial({ color: 0x7deaff }));
    beacon.position.y = 2.18;
    g.add(body, head, beacon);
    scene.add(g);
    return beacon;
  }
  const npcBeacons = [
    makeNpcAvatar(-19.5, -25.5, 0x26384d), // Andy Vanekeeper
    makeNpcAvatar(-23.0,  24.5, 0x8b4a3a)  // Helga Hearth
  ];

  // Windborne Leaf / Dust Particles
  const P_COUNT = 260;
  const pGeo = new THREE.BufferGeometry();
  const pArr = new Float32Array(P_COUNT * 3);
  for (let i = 0; i < P_COUNT; i++) {
    pArr[i * 3]     = (Math.random() - 0.5) * 180;
    pArr[i * 3 + 1] = 1.5 + Math.random() * 28;
    pArr[i * 3 + 2] = (Math.random() - 0.5) * 180;
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pArr, 3));
  const pMat = new THREE.PointsMaterial({ color: 0xe6f2e2, size: 0.28, transparent: true, opacity: 0.65 });
  const windParticles = new THREE.Points(pGeo, pMat);
  scene.add(windParticles);

  // Player Group (loads shared ../floor-001/models/player_swordsman.glb with clean fallback)
  const player = new THREE.Group();
  player.position.set(0, 0, 4);
  scene.add(player);

  const fallbackBody = new THREE.Group();
  const fbCoat = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.92, 6, 12), new THREE.MeshStandardMaterial({ color: 0x161b24, roughness: 0.55 }));
  fbCoat.position.y = 0.86;
  fbCoat.castShadow = true;
  const fbHead = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 12), new THREE.MeshStandardMaterial({ color: 0xf1d2b6, roughness: 0.6 }));
  fbHead.position.y = 1.56;
  fallbackBody.add(fbCoat, fbHead);
  player.add(fallbackBody);

  const gltfLoader = new GLTFLoader();
  gltfLoader.setMeshoptDecoder(MeshoptDecoder);
  gltfLoader.load(
    `${MODEL_BASE}player_swordsman.glb`,
    (gltf) => {
      const m = gltf.scene;
      const box = new THREE.Box3().setFromObject(m);
      const sz = new THREE.Vector3();
      const ctr = new THREE.Vector3();
      box.getSize(sz);
      box.getCenter(ctr);
      if (sz.y > 0.01) {
        const s = 1.74 / sz.y;
        m.scale.setScalar(s);
        m.position.set(-ctr.x * s, -box.min.y * s, -ctr.z * s);
      }
      m.traverse((n) => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
      player.remove(fallbackBody);
      player.add(m);
    },
    undefined,
    () => { /* keep fallback avatar silently */ }
  );

  // Camera Orbit & Player Movement Controls
  let camYaw = 0;
  let camPitch = 0.28;
  let camDist = 8.5;
  let dragging = false;
  let lastX = 0, lastY = 0;
  let currentWindSpeed = MOODS.spring.windBase;
  const keys = {};

  canvas.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; });
  window.addEventListener('pointerup', () => { dragging = false; });
  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    camYaw -= (e.clientX - lastX) * 0.0055;
    camPitch = Math.max(-0.12, Math.min(1.15, camPitch + (e.clientY - lastY) * 0.0045));
    lastX = e.clientX; lastY = e.clientY;
  });
  canvas.addEventListener('wheel', (e) => {
    camDist = Math.max(4.0, Math.min(24.0, camDist + e.deltaY * 0.01));
  }, { passive: true });

  // Dialogue & Interact UI
  const hintEl = document.getElementById('interact-hint');
  const labelEl = document.getElementById('interact-label');
  const dlgBox = document.getElementById('dialogue-box');
  const dlgSpeaker = document.getElementById('dialogue-speaker');
  const dlgText = document.getElementById('dialogue-text');
  const dlgClose = document.getElementById('dialogue-close');
  const zoneEl = document.getElementById('hud-zone');
  const windEl = document.getElementById('hud-wind');

  let activeTarget = null;
  let dialogueOpen = false;

  function openDialogue(item) {
    dialogueOpen = true;
    dlgSpeaker.textContent = item.speaker;
    dlgText.textContent = item.text;
    dlgBox.classList.add('show');
  }
  function closeDialogue() {
    dialogueOpen = false;
    dlgBox.classList.remove('show');
  }
  dlgClose.addEventListener('click', closeDialogue);

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    keys[k] = true;
    if (k === 'e') {
      if (dialogueOpen) closeDialogue();
      else if (activeTarget) openDialogue(activeTarget);
    }
  });
  window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

  // Teleport Presets
  document.querySelectorAll('#teleport-btns button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const spot = SPOTS[btn.dataset.spot];
      if (!spot) return;
      document.querySelectorAll('#teleport-btns button').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const [sx, , sz] = spot.pos;
      player.position.set(sx, walkHeight(sx, sz), sz);
      camYaw = spot.yaw;
      closeDialogue();
    });
  });

  // Weather / Lighting Mood Presets
  function applyMood(key) {
    const m = MOODS[key];
    if (!m) return;
    skyMat.uniforms.topColor.value.setHex(m.skyTop);
    skyMat.uniforms.bottomColor.value.setHex(m.skyHorizon);
    scene.fog.color.setHex(m.fog);
    scene.fog.density = m.fogDensity;
    sunLight.color.setHex(m.sunColor);
    sunLight.intensity = m.sunIntensity;
    sunLight.position.set(...m.sunPos);
    hemiLight.color.setHex(m.hemiSky);
    hemiLight.groundColor.setHex(m.hemiGround);
    hemiLight.intensity = m.hemiIntensity;
    renderer.toneMappingExposure = m.exposure;
    currentWindSpeed = m.windBase;
  }
  document.querySelectorAll('#weather-btns button').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#weather-btns button').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      applyMood(btn.dataset.mood);
    });
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // Main Animation Loop
  const clock = new THREE.Clock();
  const moveVec = new THREE.Vector3();

  function detectZone(x, z) {
    if (z < -92) return '北側鋼骨觀測廊道（鋼鐵可見度 50%）';
    if (z > 48)  return '南坡・風之高原（靜憩大榆樹）';
    if (x < -14 && z > 10 && z <= 48) return '暖石餐館（背風窪地）';
    if (z < -16 && z >= -75) return '鐵軸磨坊街（12 座冷鋼大風車）';
    return '風車轉移門廣場（安全區）';
  }

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, clock.getDelta());
    const t = clock.elapsedTime;

    // Movement
    moveVec.set(0, 0, 0);
    if (!dialogueOpen) {
      if (keys['w'] || keys['arrowup'])    moveVec.z -= 1;
      if (keys['s'] || keys['arrowdown'])  moveVec.z += 1;
      if (keys['a'] || keys['arrowleft'])  moveVec.x -= 1;
      if (keys['d'] || keys['arrowright']) moveVec.x += 1;
    }
    if (moveVec.lengthSq() > 0) {
      moveVec.normalize();
      const speed = keys['shift'] ? 13.5 : 7.2;
      const sinY = Math.sin(camYaw), cosY = Math.cos(camYaw);
      const wx = moveVec.x * cosY + moveVec.z * sinY;
      const wz = -moveVec.x * sinY + moveVec.z * cosY;
      player.position.x = THREE.MathUtils.clamp(player.position.x + wx * speed * dt, -140, 140);
      const nextZ = THREE.MathUtils.clamp(player.position.z + wz * speed * dt, -116.5, 130);
      // Keep player on deck/ramp when north of cliff edge (z < -94)
      if (nextZ < -94 && Math.abs(player.position.x) > 17.2) {
        player.position.x = Math.sign(player.position.x) * 17.2;
      }
      player.position.z = nextZ;
      player.rotation.y = Math.atan2(wx, wz);
      player.position.y = walkHeight(player.position.x, player.position.z) + Math.abs(Math.sin(t * (keys['shift'] ? 14 : 9))) * 0.08;
    } else {
      player.position.y = walkHeight(player.position.x, player.position.z);
    }

    // Windmill rotors spin dynamically with live wind speed
    const windFactor = currentWindSpeed / 6.4;
    for (const w of windmillRotors) {
      w.rotor.rotation.z -= dt * 0.55 * windFactor * w.speedMul;
    }

    // Grass & windborne particles
    grassUniforms.uTime.value = t;
    grassUniforms.uWind.value = windFactor;
    const pa = windParticles.geometry.attributes.position.array;
    for (let i = 0; i < P_COUNT; i++) {
      pa[i * 3]     += dt * currentWindSpeed * 1.1;
      pa[i * 3 + 2] -= dt * currentWindSpeed * 0.45;
      if (pa[i * 3] > 90) pa[i * 3] = -90;
      if (pa[i * 3 + 2] < -90) pa[i * 3 + 2] = 90;
    }
    windParticles.geometry.attributes.position.needsUpdate = true;

    // Bobbing NPC beacons
    for (const b of npcBeacons) {
      b.rotation.y = t * 1.6;
      b.position.y = 2.18 + Math.sin(t * 2.5) * 0.1;
    }

    // Proximity interact check
    activeTarget = null;
    for (const item of INTERACTABLES) {
      if (player.position.distanceTo(item.pos) <= item.radius) {
        activeTarget = item;
        break;
      }
    }
    if (activeTarget && !dialogueOpen) {
      labelEl.textContent = activeTarget.label;
      hintEl.classList.add('show');
    } else {
      hintEl.classList.remove('show');
    }

    // HUD updates
    zoneEl.textContent = `區域：${detectZone(player.position.x, player.position.z)}`;
    const liveWind = (currentWindSpeed + Math.sin(t * 0.7) * 0.6).toFixed(1);
    windEl.textContent = `WSW ${liveWind} m/s`;

    // Smooth third-person follow camera
    const targetCamPos = new THREE.Vector3(
      player.position.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist,
      player.position.y + 1.8 + Math.sin(camPitch) * camDist,
      player.position.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist
    );
    camera.position.lerp(targetCamPos, Math.min(1, dt * 8));
    camera.lookAt(player.position.x, player.position.y + 1.5, player.position.z);

    renderer.render(scene, camera);
  }
  animate();

  return {
    onLoginComplete: () => {}
  };
}
