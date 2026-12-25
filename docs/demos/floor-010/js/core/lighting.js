// 第 10 層電影級光影管線：對齊 /workspace/VISUAL_BENCHMARK_SPEC.md
// 直接採用共用 docs/demos/floor-001/aincrad-lighting.js（4× MSAA + Depth Contact AO + 1/4 Bloom + ACES）
// 搭配 PMREM IBL、靜態陰影快取節流、共用天空 AincradSky，以及背景 shader 預編譯（compileAsync）。
import * as THREE from 'three';
import { createAincradCinemaPipeline } from '../../../floor-001/aincrad-lighting.js';
import { AincradClock } from '../../../../shared/sky/sky-core.js';
import { AincradSky } from '../../../../shared/sky/sky-render.js';

function bakeProceduralPMREM(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  const skyGeo = new THREE.SphereGeometry(20, 16, 12);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      top: { value: new THREE.Color(0x3a6478) },
      horizon: { value: new THREE.Color(0x9fbca8) },
      ground: { value: new THREE.Color(0x2d3b2c) },
    },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 top; uniform vec3 horizon; uniform vec3 ground;
      varying vec3 vP;
      void main() {
        float y = vP.y;
        vec3 col = y >= 0.0 ? mix(horizon, top, pow(clamp(y, 0.0, 1.0), 0.75)) : mix(horizon, ground, clamp(-y * 2.5, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(skyGeo, skyMat));
  const envRT = pmrem.fromScene(envScene, 0.03);
  skyGeo.dispose();
  skyMat.dispose();
  pmrem.dispose();
  return envRT;
}

export function createLighting(renderer, scene, camera, { isPhone = false, snow = false } = {}) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = isPhone ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  scene.background = new THREE.Color(0x6d9385);
  scene.fog = new THREE.FogExp2(0x6e8f80, 0.0068);

  const envRT = bakeProceduralPMREM(renderer);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.56;

  // 主方向日光 + 冷暖半球光（主角補光與 4 盞燈籠點光源池交給 js/visuals/pbr-materials.js，避免重複光源）
  const hemiLight = new THREE.HemisphereLight(0xdceeff, 0x4b5c42, 0.68);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff1dc, 1.55);
  sunLight.position.set(42, 34, 24);
  sunLight.castShadow = true;
  const shadowRes = isPhone ? 1024 : 2048;
  sunLight.shadow.mapSize.set(shadowRes, shadowRes);
  sunLight.shadow.camera.left = -65;
  sunLight.shadow.camera.right = 65;
  sunLight.shadow.camera.top = 65;
  sunLight.shadow.camera.bottom = -65;
  sunLight.shadow.camera.near = 4;
  sunLight.shadow.camera.far = 190;
  sunLight.shadow.bias = -0.00035;
  sunLight.shadow.normalBias = 0.038;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // 共用電影後製管線（4× MSAA + Depth Contact AO + 1/4 Bloom + ACES）
  const cinema = createAincradCinemaPipeline(renderer, camera);
  if (cinema) cinema.setMood('dawn');

  // 共用天空（AincradClock + AincradSky）
  const clock = new AincradClock({ startHour: 9.2 });
  let sky = null;
  try {
    sky = new AincradSky({
      renderer,
      scene,
      camera,
      quality: isPhone ? 'mobile' : 'medium',
      progressive: false,
      sleigh: false,
      fireworks: false,
      preset: {
        floor: 10,
        name: 'floor-010',
        domeHeightM: 380,
        latitudeDeg: 35,
        weather: snow ? 'snow' : 'clear',
      },
    });
  } catch (err) {
    console.error('[floor-010] AincradSky init failed, falling back to procedural sky dome', err);
    sky = null;
  }

  let lastShadowX = 0;
  let lastShadowZ = 44;
  let shadowTimer = 0;

  function invalidateShadow(focusX = lastShadowX, focusZ = lastShadowZ) {
    lastShadowX = focusX;
    lastShadowZ = focusZ;
    sunLight.target.position.set(focusX, 0, focusZ);
    sunLight.position.set(focusX + 38, 34, focusZ + 22);
    sunLight.target.updateMatrixWorld();
    renderer.shadowMap.needsUpdate = true;
  }

  function update(dt, { hour = 9.2, weather = 'clear_morning_mist', playerX = 0, playerZ = 44, zone = 'town' } = {}) {
    shadowTimer += dt;
    const movedSq = (playerX - lastShadowX) ** 2 + (playerZ - lastShadowZ) ** 2;
    if (movedSq >= 2.56 || shadowTimer >= 0.12) {
      shadowTimer = 0;
      if (movedSq >= 2.56) invalidateShadow(playerX, playerZ);
    }

    const isDusk = hour >= 17 && hour < 19.5;
    const isNight = hour >= 19.5 || hour < 5.5;
    if (cinema) cinema.setMood(isDusk || isNight ? 'dusk' : 'dawn');

    const inMaze = zone === 'labyrinth';
    if (weather === 'dense_fog') scene.fog.density = 0.015;
    else if (weather === 'light_rain') scene.fog.density = 0.010;
    else if (inMaze) scene.fog.density = snow ? 0.0164 : 0.0182;
    else if (zone === 'boss_arena') scene.fog.density = snow ? 0.0084 : 0.0074;
    else scene.fog.density = snow ? 0.0076 : 0.0068;

    if (isNight) {
      scene.fog.color.setHex(0x162647);
      sunLight.color.setHex(0xb2ccff);
      sunLight.intensity = 1.05;
      hemiLight.color.setHex(0x335596);
      hemiLight.groundColor.setHex(0x3c2922);
      hemiLight.intensity = 0.72;
      scene.environmentIntensity = 0.58;
    } else if (isDusk) {
      scene.fog.color.setHex(0x6b5c58);
      sunLight.color.setHex(0xffd8b2);
      sunLight.intensity = 1.35;
      hemiLight.color.setHex(0xffd9b0);
      hemiLight.groundColor.setHex(0x4a3b34);
      hemiLight.intensity = 0.68;
      scene.environmentIntensity = 0.52;
    } else if (inMaze) {
      scene.fog.color.setHex(0x2d5c52);
      scene.background.setHex(0x345f56);
      sunLight.color.setHex(0xd8f0d4);
      sunLight.intensity = 1.16;
      hemiLight.color.setHex(0xb7e0d4);
      hemiLight.groundColor.setHex(0x2c4638);
      hemiLight.intensity = 0.58;
      scene.environmentIntensity = 0.46;
    } else if (zone === 'boss_arena') {
      scene.fog.color.setHex(snow ? 0x8aa0aa : 0x8d8778);
      scene.background.setHex(snow ? 0x8eacb6 : 0x8f9388);
      sunLight.color.setHex(0xffe2c0);
      sunLight.intensity = 1.28;
      hemiLight.color.setHex(0xe7d7c0);
      hemiLight.groundColor.setHex(0x5a4e40);
      hemiLight.intensity = 0.56;
      scene.environmentIntensity = 0.5;
    } else {
      scene.fog.color.setHex(snow ? 0x8aa4b0 : 0x6e8f80);
      scene.background.setHex(snow ? 0x8eacb6 : 0x6d9385);
      sunLight.color.setHex(snow ? 0xe8f2ff : 0xfff1dc);
      sunLight.intensity = snow ? 1.42 : 1.55;
      hemiLight.color.setHex(snow ? 0xd4e6f4 : 0xdceeff);
      hemiLight.groundColor.setHex(snow ? 0x6a7380 : 0x4b5c42);
      hemiLight.intensity = snow ? 0.78 : 0.68;
      scene.environmentIntensity = snow ? 0.62 : 0.56;
    }

    if (sky) {
      clock.setHours(hour);
      sky.update(clock.ms, dt, { previewSpeed: 60 });
    }
  }

  function render() {
    if (cinema) cinema.render(scene);
    else renderer.render(scene, camera);
  }

  function dispose() {
    cinema?.dispose?.();
    envRT?.dispose?.();
  }

  return {
    cinema,
    mode: cinema ? 'aincrad-lighting' : 'direct-aces',
    hemiLight,
    sunLight,
    sky,
    invalidateShadow,
    update,
    render,
    dispose,
  };
}

export async function precompileShaders(renderer, scene, camera) {
  if (typeof renderer.compileAsync === 'function') {
    await renderer.compileAsync(scene, camera);
    return 'compileAsync';
  }
  renderer.compile(scene, camera);
  return 'compile';
}
