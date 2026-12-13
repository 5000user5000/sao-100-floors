/**
 * SAO 100 Floors — Floor 001: Town of Beginnings & Emerald Plains (Extreme GPU Shader Engine)
 *
 * Bleeding-Edge Browser 3D Techniques:
 * 1. Custom GLSL Physical Atmospheric Sky Dome (Rayleigh + Mie Solar Scattering + Animated FBM Clouds)
 * 2. Colossal Overhead Floor 002 Steel Underside Megastructure & Mist Waterfalls (Aincrad Floating Sky)
 * 3. 75,000-Blade GPU Interactive Wind-Wave Grass Field (Single Draw Call InstancedBufferGeometry,
 *    Multi-Octave Wind Ripples, Real-Time Player Trample Bend, Golden Backlit Subsurface Scattering)
 * 4. Custom GLSL Plaza Fountain Water (Gerstner Waves + Voronoi Sunlight Caustics + Fresnel Sky Reflection)
 * 5. Custom GLSL Teleport Gate Helix Beam + Rotating Rune Seal Materialization Shader
 * 6. Volumetric Sun God-Rays + 3,000 GPU-Animated Dandelion Motes + Vertex-Cloth Fluttering Banners
 * 7. Procedural PBR Limestone/Cobblestone Normal Maps + PMREM Sunlit IBL + Selective HDR Bloom
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { TownAudioEngine } from './town-audio.js';

const WEAPONS = {
  sword: { id: 'sword', name: '新手單手直劍', bladeLen: 1.18, bladeCol: 0xdbe4ef, width: 0.068 },
  rapier: { id: 'rapier', name: '精鋼細劍', bladeLen: 1.28, bladeCol: 0xedf2f7, width: 0.028 },
  curved: { id: 'curved', name: '單手曲刀', bladeLen: 1.24, bladeCol: 0xe2dfd9, width: 0.072 }
};

const TIME_PRESETS = {
  afternoon: {
    label: '黃金午後',
    sunDir: new THREE.Vector3(0.42, 0.34, 0.84).normalize(),
    zenith: new THREE.Color(0x0a2968),
    horizon: new THREE.Color(0x5da2d8),
    sunColor: new THREE.Color(0xffe7a8),
    fogColor: new THREE.Color(0x6fa8d6),
    fogDensity: 0.0028,
    hemiSky: 0x7cbcf2,
    hemiGnd: 0x26421d,
    dirColor: 0xffe8b8,
    dirIntensity: 2.25,
    sssColor: new THREE.Color(0x88b818)
  },
  dawn: {
    label: '翡翠晨曦',
    sunDir: new THREE.Vector3(-0.56, 0.22, 0.80).normalize(),
    zenith: new THREE.Color(0x132658),
    horizon: new THREE.Color(0xd98a64),
    sunColor: new THREE.Color(0xffbd78),
    fogColor: new THREE.Color(0xb87d6d),
    fogDensity: 0.0032,
    hemiSky: 0xf0a888,
    hemiGnd: 0x243624,
    dirColor: 0xffb882,
    dirIntensity: 1.95,
    sssColor: new THREE.Color(0xd69e2e)
  },
  dusk: {
    label: '紅玉黃昏',
    sunDir: new THREE.Vector3(0.48, 0.14, 0.86).normalize(),
    zenith: new THREE.Color(0x0f1438),
    horizon: new THREE.Color(0xc84f2c),
    sunColor: new THREE.Color(0xff7b34),
    fogColor: new THREE.Color(0x9a4c38),
    fogDensity: 0.0035,
    hemiSky: 0xe67a52,
    hemiGnd: 0x241814,
    dirColor: 0xff8244,
    dirIntensity: 2.05,
    sssColor: new THREE.Color(0xd9721e)
  }
};

/* =========================================================
 * ANALYTICAL TERRAIN HEIGHTFIELD (MATCHED IN JS + GLSL)
 * ========================================================= */
export function getTerrainHeight(x, z) {
  // Town of Beginnings plaza & palace stay perfectly flat (z <= 27)
  const blend = THREE.MathUtils.smoothstep(z, 26.0, 44.0);
  if (blend <= 0.0001) return 0.0;
  // Keep winding road toward Labyrinth Tower gentle & level
  const roadCenter = Math.sin(z * 0.045) * 4.5;
  const roadDist = Math.abs(x - roadCenter);
  const roadFlat = THREE.MathUtils.smoothstep(roadDist, 3.8, 12.5);
  // Keep Labyrinth Tower plaza flat near z >= 102
  const towerFlat = 1.0 - THREE.MathUtils.smoothstep(z, 100.0, 114.0);

  const hills =
    Math.sin(x * 0.048) * Math.cos(z * 0.042) * 3.1 +
    Math.sin(x * 0.095 + z * 0.075) * 1.15 +
    Math.cos(x * 0.025 - z * 0.03) * 1.8;

  return Math.max(-0.4, hills) * blend * roadFlat * towerFlat;
}

/* =========================================================
 * PROCEDURAL PBR TEXTURES (LIMESTONE, COBBLESTONE, STEEL)
 * ========================================================= */
function makeSobelNormal(height, size, strength = 2.6) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const h = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (h(x + 1, y - 1) + 2 * h(x + 1, y) + h(x + 1, y + 1)) - (h(x - 1, y - 1) + 2 * h(x - 1, y) + h(x - 1, y + 1));
      const dy = (h(x - 1, y + 1) + 2 * h(x, y + 1) + h(x + 1, y + 1)) - (h(x - 1, y - 1) + 2 * h(x, y - 1) + h(x + 1, y - 1));
      let nx = -dx * strength, ny = -dy * strength, nz = 1.0;
      const len = Math.hypot(nx, ny, nz);
      nx /= len; ny /= len; nz /= len;
      const idx = (y * size + x) * 4;
      d[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makePlazaCobblePBR(repX = 12, repY = 12) {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#9b9484';
  ctx.fillRect(0, 0, size, size);

  const step = 32;
  for (let r = 0; r < size / step; r++) {
    const off = (r % 2) * (step / 2);
    for (let col = -1; col <= size / step; col++) {
      const x = col * step + off;
      const y = r * step;
      const base = 196 + ((r * 29 + col * 43) % 28);
      const warm = ((r * 13 + col * 19) % 10) - 4;
      ctx.fillStyle = `rgb(${base + warm}, ${base + warm - 5}, ${base - 14})`;
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      ctx.strokeStyle = 'rgba(255,250,240,0.22)';
      ctx.strokeRect(x + 2.5, y + 2.5, step - 5, step - 5);
    }
  }
  const img = ctx.getImageData(0, 0, size, size).data;
  const height = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) height[i] = img[i * 4] / 255;

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repX, repY);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const normalMap = makeSobelNormal(height, size, 3.0);
  normalMap.repeat.set(repX, repY);
  return { map, normalMap };
}

function makeSteelUndersideTexture() {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1d2430';
  ctx.fillRect(0, 0, size, size);

  const cx = size / 2, cy = size / 2;
  // Concentric riveted iron plates & structural ribs
  for (let r = 36; r < 252; r += 26) {
    ctx.strokeStyle = r % 52 === 0 ? 'rgba(220, 186, 122, 0.36)' : 'rgba(130, 156, 192, 0.24)';
    ctx.lineWidth = r % 52 === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(218, 180, 110, 0.28)' : 'rgba(95, 118, 150, 0.22)';
    ctx.lineWidth = i % 3 === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 32, cy + Math.sin(a) * 32);
    ctx.lineTo(cx + Math.cos(a) * 250, cy + Math.sin(a) * 250);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeTeleportSealTexture() {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const cx = size / 2, cy = size / 2;
  ctx.clearRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(122, 234, 255, 0.92)';
  [230, 214, 165, 154, 96].forEach((r, idx) => {
    ctx.lineWidth = idx % 2 === 0 ? 3.5 : 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 165, cy + Math.sin(a) * 165);
    ctx.lineTo(cx + Math.cos(a) * 214, cy + Math.sin(a) * 214);
    ctx.stroke();
  }
  for (let rot = 0; rot < 2; rot++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot * Math.PI / 4);
    ctx.lineWidth = 2.4;
    ctx.strokeRect(-114, -114, 228, 228);
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSunlitEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(20, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0x7aaee0, side: THREE.BackSide })
  );
  envScene.add(dome);
  const sunOrb = new THREE.Mesh(
    new THREE.SphereGeometry(3.2, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff3d4 })
  );
  sunOrb.position.set(8, 7, 13);
  envScene.add(sunOrb);
  const gnd = new THREE.Mesh(
    new THREE.CircleGeometry(18, 24),
    new THREE.MeshBasicMaterial({ color: 0x4b743e, side: THREE.DoubleSide })
  );
  gnd.rotation.x = -Math.PI / 2;
  gnd.position.y = -5;
  envScene.add(gnd);
  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

/* =========================================================
 * SCULPTED CHARACTER & NPC RIGS (AUTO-SWAPPED IF .GLB EXISTS)
 * ========================================================= */
function buildSwordsmanRig(coatHex, trimHex, weaponKey = 'sword', hairHex = 0x161922) {
  const spec = WEAPONS[weaponKey] || WEAPONS.sword;
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const coatMat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.48, metalness: 0.25 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x262932, roughness: 0.45, metalness: 0.32 });
  const trimMat = new THREE.MeshStandardMaterial({ color: trimHex, roughness: 0.22, metalness: 0.88 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1d7c4, roughness: 0.56 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.62 });

  const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.78, 10), leatherMat);
  leftLeg.position.set(-0.12, 0.40, 0);
  leftLeg.castShadow = true;
  const rightLeg = leftLeg.clone();
  rightLeg.position.x = 0.12;
  body.add(leftLeg, rightLeg);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.19, 0.64, 14), coatMat);
  torso.position.y = 1.12;
  torso.scale.set(1.08, 1, 0.78);
  torso.castShadow = true;
  body.add(torso);

  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.68, 0.37), trimMat);
  strap.position.set(0, 1.14, 0);
  strap.rotation.z = 0.58;
  body.add(strap);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.225, 0.085, 14), trimMat);
  belt.position.y = 0.83;
  belt.scale.set(1.08, 1, 0.82);
  body.add(belt);

  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.45, 0.70, 16, 1, true, -Math.PI * 0.82, Math.PI * 1.64), coatMat);
  skirt.material.side = THREE.DoubleSide;
  skirt.position.y = 0.48;
  skirt.rotation.y = Math.PI;
  skirt.castShadow = true;
  body.add(skirt);

  [-0.29, 0.29].forEach((x, idx) => {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), trimMat);
    p.scale.set(1.16, 0.76, 1.05);
    p.position.set(x, 1.38, 0);
    p.rotation.z = idx === 0 ? 0.28 : -0.28;
    p.castShadow = true;
    body.add(p);
  });

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 14), skinMat);
  head.position.y = 1.59;
  head.castShadow = true;
  body.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.68), hairMat);
  hair.position.set(0, 1.62, -0.02);
  body.add(hair);

  const cape = new THREE.Mesh(new THREE.PlaneGeometry(0.60, 1.08, 3, 5), coatMat);
  cape.material.side = THREE.DoubleSide;
  cape.position.set(0, 0.92, -0.23);
  cape.rotation.x = 0.16;
  cape.castShadow = true;
  body.add(cape);

  // Sheathed Sword slung across the back (iconic SAO Town Safe Area silhouette!)
  const scabbardGroup = new THREE.Group();
  scabbardGroup.position.set(0.05, 1.15, -0.25);
  scabbardGroup.rotation.z = -0.46;
  body.add(scabbardGroup);

  const bladeMat = new THREE.MeshStandardMaterial({ color: spec.bladeCol, metalness: 0.95, roughness: 0.15 });
  const scabbard = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 1.18, spec.bladeLen, 0.035), leatherMat);
  scabbard.position.y = -0.15;
  scabbardGroup.add(scabbard);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.05), trimMat);
  guard.position.y = spec.bladeLen * 0.5 - 0.15;
  scabbardGroup.add(guard);
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.26, 8), bladeMat);
  hilt.position.y = spec.bladeLen * 0.5;
  scabbardGroup.add(hilt);

  return { root, body, cape, leftLeg, rightLeg };
}

/* =========================================================
 * MAIN FLOOR 001 WORLD CLASS (TOWN + 75K-GRASS PLAINS)
 * ========================================================= */
export class Floor001TownWorld {
  constructor({ canvas, hud }) {
    this.canvas = canvas;
    this.hud = hud;
    this.audio = new TownAudioEngine();
    this.gltfLoader = new GLTFLoader();

    this.mode = 'orbit'; // orbit | linking | explore
    this.weaponKey = this._loadSavedWeapon();
    this.timeKey = 'afternoon';
    this.zone = 'town';

    this.keys = {};
    this.camYaw = Math.PI; // Faces South across Fountain -> South Gate -> Emerald Plains -> Floor 002 Rim!
    this.camPitch = 0.17;
    this.camDist = 7.4;
    this.isDragging = false;
    this.lastPtr = { x: 0, y: 0 };

    this.player = { x: 0, y: 0, z: 0, vy: 0, yaw: 0, grounded: true, walkPhase: 0 };
    this.teleportBeamAlpha = 1.0;
    this.interactables = [];
    this.activeInteract = null;
    this.bannerMeshes = [];
    this.npcCursors = [];
    this.colliders = [];
    this._proj = new THREE.Vector3();

    this._initRenderer();
    this._buildAtmosphericSky();
    this._buildFloor002OverheadRim();
    this._buildTerrainAndPlaza();
    this._buildBlackIronPalaceAndTown();
    this._buildCausticsFountain();
    this._buildGpuEmeraldGrass();
    this._buildPlainsTreesAndLabyrinth();
    this._buildVolumetricRaysAndParticles();
    this._buildTeleportBeam();
    this._buildPlayerAndNpcs();
    this._bindInputs();
    this._tryLoadPlayerGlb();

    this.setTimeOfDay('afternoon');
    this.clock = new THREE.Clock();
    this._loop();
  }

  _loadSavedWeapon() {
    try {
      const w = localStorage.getItem('sao_f001_weapon');
      if (w && WEAPONS[w]) return w;
    } catch {}
    return 'sword';
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xaecce0, 0.0046);
    this.scene.environment = createSunlitEnvMap(this.renderer);
    this.scene.environmentIntensity = 0.82;

    this.camera = new THREE.PerspectiveCamera(50, 1, 0.15, 650);
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();

    // Selective HDR Bloom (High threshold 0.84 so sunlight/water/teleport beam gleam cleanly)
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.34, 0.62, 0.84);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // Sunlight + Sky Hemisphere
    this.hemiLight = new THREE.HemisphereLight(0x9cd0ff, 0x4d6b3c, 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff0cc, 2.35);
    this.sunLight.position.set(46, 38, 80);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.bias = -0.00045;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 220;
    this.sunLight.shadow.camera.left = -65;
    this.sunLight.shadow.camera.right = 65;
    this.sunLight.shadow.camera.top = 65;
    this.sunLight.shadow.camera.bottom = -65;
    this.scene.add(this.sunLight);

    window.addEventListener('resize', () => {
      const nw = this.canvas.clientWidth || window.innerWidth;
      const nh = this.canvas.clientHeight || window.innerHeight;
      this.renderer.setSize(nw, nh, false);
      this.camera.aspect = nw / nh;
      this.camera.updateProjectionMatrix();
      this.composer.setSize(nw, nh);
    });
  }

  /* =========================================================
   * 1. CUSTOM GLSL RAYLEIGH + MIE SKY + ANIMATED FBM CLOUDS
   * ========================================================= */
  _buildAtmosphericSky() {
    this.skyUniforms = {
      uTime: { value: 0 },
      uSunDir: { value: TIME_PRESETS.afternoon.sunDir.clone() },
      uZenith: { value: TIME_PRESETS.afternoon.zenith.clone() },
      uHorizon: { value: TIME_PRESETS.afternoon.horizon.clone() },
      uSunColor: { value: TIME_PRESETS.afternoon.sunColor.clone() }
    };

    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: this.skyUniforms,
      vertexShader: /* glsl */ `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uSunColor;
        varying vec3 vWorldDir;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash(i);
          float b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0));
          float d = hash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float amp = 0.5;
          for (int i = 0; i < 4; i++) {
            v += amp * noise(p);
            p = p * 2.04 + vec2(11.3, 7.1);
            amp *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);

          // Rayleigh Zenith-to-Horizon atmospheric gradient
          vec3 col = mix(uHorizon, uZenith, pow(h, 0.52));

          // Mie forward-scattering golden solar halo & crisp sun disc
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          col += uSunColor * pow(sunDot, 7.0) * 0.36;
          col += uSunColor * pow(sunDot, 180.0) * 1.45;
          col += vec3(1.5, 1.42, 1.25) * smoothstep(0.9985, 0.9996, sunDot);

          // Animated multi-octave sunlit clouds above horizon
          if (dir.y > 0.03) {
            vec2 uv = dir.xz / (dir.y + 0.22) * 1.35 + vec2(uTime * 0.014, uTime * 0.008);
            float c1 = fbm(uv);
            float c2 = fbm(uv * 2.1 - vec2(uTime * 0.01, 0.0));
            float cloud = smoothstep(0.47, 0.80, c1 * 0.72 + c2 * 0.28);
            float horizonFade = smoothstep(0.03, 0.22, dir.y);
            vec3 cloudLit = mix(vec3(0.86, 0.90, 0.96), uSunColor * 1.15, pow(sunDot, 2.5) * 0.65 + 0.25);
            col = mix(col, cloudLit, cloud * horizonFade * 0.68);
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(460, 40, 24), skyMat);
    this.scene.add(this.skyDome);
  }

  /* =========================================================
   * 2. COLOSSAL OVERHEAD FLOOR 002 STEEL UNDERSIDE IN THE SKY
   * ========================================================= */
  _buildFloor002OverheadRim() {
    const group = new THREE.Group();
    // Framed dramatically across the upper horizon sky so the sweeping steel underside
    // of Floor 002 curves unmistakably above both Town Plaza & Emerald Plains!
    group.position.set(14, 78, 178);
    group.rotation.x = 0.22;
    group.rotation.z = -0.06;

    const steelTex = makeSteelUndersideTexture();
    const hullMat = new THREE.MeshStandardMaterial({
      map: steelTex,
      color: 0x4b5d75,
      roughness: 0.52,
      metalness: 0.82
    });
    const ribMat = new THREE.MeshStandardMaterial({ color: 0x263242, roughness: 0.42, metalness: 0.86 });
    const glowNodeMat = new THREE.MeshBasicMaterial({ color: 0xffd788 });

    // Main gigantic circular steel underside hull
    const disk = new THREE.Mesh(new THREE.CylinderGeometry(165, 138, 12, 56), hullMat);
    group.add(disk);

    // Outer stepped cantilever steel rim ring
    const rim = new THREE.Mesh(new THREE.TorusGeometry(156, 3.8, 12, 64), ribMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -4;
    group.add(rim);

    // 16 Monumental radial iron ribs + glowing structural beacon nodes
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const beam = new THREE.Mesh(new THREE.BoxGeometry(3.2, 5.2, 152), ribMat);
      beam.position.set(Math.cos(a) * 76, -7.5, Math.sin(a) * 76);
      beam.rotation.y = -a + Math.PI / 2;
      group.add(beam);

      const pylon = new THREE.Mesh(new THREE.ConeGeometry(4.0, 16, 6), ribMat);
      pylon.position.set(Math.cos(a) * 144, -14.5, Math.sin(a) * 144);
      pylon.rotation.x = Math.PI;
      group.add(pylon);

      if (i % 2 === 0) {
        const node = new THREE.Mesh(new THREE.SphereGeometry(1.4, 8, 8), glowNodeMat);
        node.position.set(Math.cos(a) * 144, -22.5, Math.sin(a) * 144);
        group.add(node);
      }
    }

    // 3 Distant Mist-Shrouded Sky Waterfalls cascading softly off Floor 002's rim
    const fallMat = new THREE.MeshBasicMaterial({
      color: 0xdff5ff,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    [-0.55, 0.12, 0.68].forEach(ang => {
      const fall = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 92), fallMat);
      fall.position.set(Math.cos(ang + Math.PI / 2) * 148, -52, Math.sin(ang + Math.PI / 2) * 148);
      fall.lookAt(0, -52, 0);
      group.add(fall);
    });

    this.floor2Group = group;
    this.scene.add(group);
  }

  /* =========================================================
   * 3. ROLLING EMERALD TERRAIN + SUNLIT PLAZA STONEWORK
   * ========================================================= */
  _buildTerrainAndPlaza() {
    // Rolling Emerald Ground Mesh with vertex-colored lush meadow + worn dirt road
    const segs = 128;
    const terrainGeo = new THREE.PlaneGeometry(260, 260, segs, segs);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const col = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i) + 48; // Center terrain over Town + Emerald Plains
      pos.setZ(i, z);
      const y = getTerrainHeight(x, z);
      pos.setY(i, y);

      const roadCenter = Math.sin(z * 0.045) * 4.5;
      const roadDist = Math.abs(x - roadCenter);
      const onRoad = z > 24 && z < 118 ? (1.0 - THREE.MathUtils.smoothstep(roadDist, 2.2, 4.8)) : 0.0;
      const hillTint = THREE.MathUtils.clamp((y + 1.0) * 0.06, 0, 0.18);

      // Properly calibrated linear-space pigments (no washed-out pastel road!)
      col.setRGB(
        THREE.MathUtils.lerp(0.035 + hillTint * 0.10, 0.28, onRoad),
        THREE.MathUtils.lerp(0.145 + hillTint * 0.12, 0.22, onRoad),
        THREE.MathUtils.lerp(0.032 + hillTint * 0.02, 0.14, onRoad)
      );
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.04
    });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.receiveShadow = true;
    this.scene.add(terrain);

    // Town of Beginnings Paved Cobblestone Plaza Deck (y = 0.04)
    const cobble = makePlazaCobblePBR(14, 14);
    const plazaMat = new THREE.MeshStandardMaterial({
      map: cobble.map,
      normalMap: cobble.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.72,
      metalness: 0.08
    });
    const plazaDeck = new THREE.Mesh(new THREE.BoxGeometry(58, 0.4, 72), plazaMat);
    plazaDeck.position.set(0, -0.16, -9);
    plazaDeck.receiveShadow = true;
    this.scene.add(plazaDeck);

    // Engraved Teleport Gate Circular Marble Dais at Spawn (0, 0, 0)
    const daisStone = new THREE.MeshStandardMaterial({ color: 0xe6e0d2, roughness: 0.46, metalness: 0.16 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4b47c, roughness: 0.26, metalness: 0.88 });
    const spawnPad = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.2, 0.18, 48), daisStone);
    spawnPad.position.set(0, 0.06, 0);
    spawnPad.receiveShadow = true;
    this.scene.add(spawnPad);

    const spawnRing = new THREE.Mesh(new THREE.TorusGeometry(5.45, 0.09, 10, 56), brassMat);
    spawnRing.rotation.x = Math.PI / 2;
    spawnRing.position.set(0, 0.16, 0);
    this.scene.add(spawnRing);

    // Glowing Rotating SAO Teleport Rune Seal on Spawn Floor
    this.sealMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(9.6, 9.6),
      new THREE.MeshBasicMaterial({
        map: makeTeleportSealTexture(),
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.sealMesh.rotation.x = -Math.PI / 2;
    this.sealMesh.position.set(0, 0.17, 0);
    this.scene.add(this.sealMesh);
  }

  /* =========================================================
   * 4. BLACK IRON PALACE + EUROPEAN TOWN ARCADES + SOUTH GATE
   * ========================================================= */
  _buildBlackIronPalaceAndTown() {
    const stonePBR = makePlazaCobblePBR(4, 3);
    const ivoryStone = new THREE.MeshStandardMaterial({
      map: stonePBR.map,
      normalMap: stonePBR.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      color: 0xf4eee2,
      roughness: 0.72,
      metalness: 0.06
    });
    const blackIron = new THREE.MeshStandardMaterial({ color: 0x262c38, roughness: 0.36, metalness: 0.76 });
    const slateRoof = new THREE.MeshStandardMaterial({ color: 0x334054, roughness: 0.48, metalness: 0.42 });
    const terracotta = new THREE.MeshStandardMaterial({ color: 0xb15037, roughness: 0.65, metalness: 0.08 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xd4b47c, roughness: 0.24, metalness: 0.88 });
    const warmWindow = new THREE.MeshBasicMaterial({ color: 0xffe4a8 });

    // --- NORTH: MONUMENTAL BLACK IRON PALACE (黑鐵宮) ---
    const palace = new THREE.Group();
    palace.position.set(0, 0, -35);

    const steps = new THREE.Mesh(new THREE.BoxGeometry(26, 1.4, 8), ivoryStone);
    steps.position.set(0, 0.7, 9);
    steps.receiveShadow = true;
    palace.add(steps);

    const nave = new THREE.Mesh(new THREE.BoxGeometry(24, 17, 16), blackIron);
    nave.position.set(0, 8.5, 0);
    nave.castShadow = true;
    nave.receiveShadow = true;
    palace.add(nave);

    // Central Gothic Rose Window & Soaring Main Spire (Height 48m!)
    const roseRing = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.35, 10, 32), brass);
    roseRing.position.set(0, 12.2, 8.15);
    palace.add(roseRing);
    const roseGlass = new THREE.Mesh(new THREE.CircleGeometry(3.0, 28), new THREE.MeshBasicMaterial({ color: 0x8be2ff }));
    roseGlass.position.set(0, 12.2, 8.08);
    palace.add(roseGlass);

    const mainSpireBase = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.4, 14, 8), blackIron);
    mainSpireBase.position.set(0, 23, -1);
    mainSpireBase.castShadow = true;
    palace.add(mainSpireBase);

    const mainSpireCone = new THREE.Mesh(new THREE.ConeGeometry(4.4, 20, 8), slateRoof);
    mainSpireCone.position.set(0, 40, -1);
    mainSpireCone.castShadow = true;
    palace.add(mainSpireCone);

    // Twin Flanking Bell Towers
    [-11.5, 11.5].forEach(tx => {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(5.6, 26, 5.6), blackIron);
      tower.position.set(tx, 13, 4.5);
      tower.castShadow = true;
      palace.add(tower);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 11.5, 4), slateRoof);
      roof.position.set(tx, 31.6, 4.5);
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      palace.add(roof);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.35, 5.9), brass);
      trim.position.set(tx, 25.8, 4.5);
      palace.add(trim);
    });

    // Monument of Life Obelisk (生命之碑) in front of Black Iron Palace
    const monument = new THREE.Mesh(new THREE.BoxGeometry(2.2, 5.4, 0.45), new THREE.MeshStandardMaterial({
      color: 0x161922, roughness: 0.22, metalness: 0.85, emissive: 0x1c2b3d, emissiveIntensity: 0.4
    }));
    monument.position.set(0, 3.6, 10.6);
    monument.castShadow = true;
    palace.add(monument);
    const monFrame = new THREE.Mesh(new THREE.BoxGeometry(2.45, 5.65, 0.35), brass);
    monFrame.position.set(0, 3.6, 10.55);
    palace.add(monFrame);

    this.scene.add(palace);
    this.colliders.push({ x: 0, z: -32, r: 14.5 });

    // --- WEST & EAST EUROPEAN LIMESTONE TOWN HOUSES & ARCADES ---
    const buildHouse = (x, z, rotY, w, h, d, roofMat) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = rotY;
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), ivoryStone);
      body.position.y = h / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);

      // Pitched Terracotta / Slate Gable Roof
      const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, h * 0.56, 4), roofMat);
      roof.position.y = h + h * 0.28;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      g.add(roof);

      // Warm Glowing Windows
      for (let i = -1; i <= 1; i += 2) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.8), warmWindow);
        win.position.set(i * (w * 0.24), h * 0.58, d / 2 + 0.04);
        g.add(win);
      }
      this.scene.add(g);
      this.colliders.push({ x, z, r: Math.max(w, d) * 0.58 });
    };

    buildHouse(-21.5, -14, Math.PI / 2, 10, 9.5, 8.5, terracotta);
    buildHouse(-22.0, 2, Math.PI / 2, 11, 11.5, 9, slateRoof);
    buildHouse(-21.0, 15, Math.PI / 2, 9.5, 8.8, 8.5, terracotta);
    buildHouse(21.5, -14, -Math.PI / 2, 10, 10.5, 8.5, slateRoof);
    buildHouse(22.0, 2, -Math.PI / 2, 11, 9.2, 9, terracotta);
    buildHouse(21.0, 15, -Math.PI / 2, 9.5, 11.0, 8.5, terracotta);

    // Blacksmith Wooden Weapon Stall on East Plaza (x = 12, z = 5)
    const stall = new THREE.Group();
    stall.position.set(12.2, 0, 5.2);
    stall.rotation.y = -Math.PI * 0.42;
    const wood = new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.8 });
    const awning = new THREE.MeshStandardMaterial({ color: 0x8e2432, roughness: 0.72 });
    const counter = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.05, 1.3), wood);
    counter.position.y = 0.52;
    counter.castShadow = true;
    stall.add(counter);
    [-1.9, 1.9].forEach(px => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.0, 8), wood);
      post.position.set(px, 1.5, -0.5);
      stall.add(post);
    });
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.14, 2.2), awning);
    canopy.position.set(0, 3.0, 0);
    canopy.rotation.x = 0.18;
    canopy.castShadow = true;
    stall.add(canopy);
    this.scene.add(stall);
    this.colliders.push({ x: 12.2, z: 5.2, r: 2.0 });

    // --- SOUTH MONUMENTAL TOWN GATE ARCHWAY (LEADS TO EMERALD PLAINS!) ---
    const gate = new THREE.Group();
    gate.position.set(0, 0, 26);

    [-8.5, 8.5].forEach(gx => {
      const bastion = new THREE.Mesh(new THREE.BoxGeometry(6.8, 13.5, 6.2), ivoryStone);
      bastion.position.set(gx, 6.75, 0);
      bastion.castShadow = true;
      bastion.receiveShadow = true;
      gate.add(bastion);

      const spire = new THREE.Mesh(new THREE.ConeGeometry(4.8, 7.5, 4), terracotta);
      spire.position.set(gx, 17.2, 0);
      spire.rotation.y = Math.PI / 4;
      spire.castShadow = true;
      gate.add(spire);
      this.colliders.push({ x: gx, z: 26, r: 3.6 });
    });

    // Archway Bridge Overhead spanning x = -5.5..+5.5 (wide sunlit frame for Emerald Plains!)
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(11.5, 3.6, 5.4), ivoryStone);
    bridge.position.set(0, 10.6, 0);
    bridge.castShadow = true;
    gate.add(bridge);
    const bridgeTrim = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.3, 5.7), brass);
    bridgeTrim.position.set(0, 8.85, 0);
    gate.add(bridgeTrim);

    // Extending Town Perimeter Walls left & right
    [-26, 26].forEach(wx => {
      const wallSeg = new THREE.Mesh(new THREE.BoxGeometry(28, 8.5, 3.2), ivoryStone);
      wallSeg.position.set(wx, 4.25, 0);
      wallSeg.castShadow = true;
      gate.add(wallSeg);
    });
    this.scene.add(gate);

    // --- VERTEX-CLOTH WIND BANNERS (CUSTOM GLSL) ---
    this.clothUniforms = { uTime: { value: 0 } };
    const clothMat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        uTime: this.clothUniforms.uTime,
        uColorA: { value: new THREE.Color(0x9d1d30) },
        uColorB: { value: new THREE.Color(0xd9b87a) }
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          float pin = 1.0 - uv.y; // Pinned at top, billows at bottom
          p.z += sin(uv.y * 5.0 - uTime * 3.6 + p.x * 2.0) * 0.26 * pin;
          p.x += cos(uv.y * 3.5 - uTime * 2.8) * 0.08 * pin;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        varying vec2 vUv;
        void main() {
          float border = step(0.12, vUv.x) * step(vUv.x, 0.88);
          float crest = smoothstep(0.18, 0.14, length((vUv - vec2(0.5, 0.56)) * vec2(1.0, 1.5)));
          vec3 col = mix(uColorB, uColorA, border);
          col = mix(col, uColorB, crest);
          // Subtle fabric fold shading
          col *= 0.84 + 0.24 * sin(vUv.y * 10.0);
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });

    const bannerSpots = [
      [-6.8, 7.6, 22.8], [6.8, 7.6, 22.8],
      [-9.5, 11.2, -26.5], [9.5, 11.2, -26.5],
      [-15.5, 6.8, 0], [15.5, 6.8, 0]
    ];
    bannerSpots.forEach(([bx, by, bz]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 4.6, 4, 14), clothMat);
      m.position.set(bx, by, bz);
      if (Math.abs(bx) > 14) m.rotation.y = bx > 0 ? -Math.PI / 2 : Math.PI / 2;
      this.scene.add(m);
    });
  }

  /* =========================================================
   * 5. CUSTOM GLSL GERSTNER + CAUSTICS + FRESNEL FOUNTAIN
   * ========================================================= */
  _buildCausticsFountain() {
    const fGroup = new THREE.Group();
    fGroup.position.set(0, 0, 11.5);

    const stone = new THREE.MeshStandardMaterial({ color: 0xebe5d8, roughness: 0.42, metalness: 0.12 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xd4b47c, roughness: 0.22, metalness: 0.88 });

    // Sculpted Limestone Fountain Basin + Center Pedestal
    const outerRim = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.36, 12, 48), stone);
    outerRim.rotation.x = Math.PI / 2;
    outerRim.position.y = 0.62;
    outerRim.castShadow = true;
    outerRim.receiveShadow = true;
    fGroup.add(outerRim);

    const basinWall = new THREE.Mesh(new THREE.CylinderGeometry(3.85, 4.05, 0.65, 40), stone);
    basinWall.position.y = 0.32;
    basinWall.receiveShadow = true;
    fGroup.add(basinWall);

    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.82, 2.7, 16), stone);
    pedestal.position.y = 1.45;
    pedestal.castShadow = true;
    fGroup.add(pedestal);

    const bowlUpper = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 0.52, 0.48, 24), stone);
    bowlUpper.position.y = 2.65;
    fGroup.add(bowlUpper);

    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), brass);
    finial.position.y = 3.45;
    fGroup.add(finial);

    // Custom GLSL Caustics + Gerstner Ripples + Fresnel Sky Reflection Water Surface
    this.waterUniforms = {
      uTime: { value: 0 },
      uSunDir: this.skyUniforms.uSunDir,
      uSkyCol: this.skyUniforms.horizon
    };
    const waterMat = new THREE.ShaderMaterial({
      transparent: true,
      uniforms: {
        uTime: this.waterUniforms.uTime,
        uSunDir: this.skyUniforms.uSunDir,
        uHorizon: this.skyUniforms.uHorizon
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying vec3 vWorldPos;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          float d = length(p.xy);
          p.z += sin(d * 5.2 - uTime * 3.8) * 0.032 + cos(p.x * 3.6 + uTime * 2.4) * 0.018;
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uHorizon;
        varying vec3 vWorldPos;
        varying vec2 vUv;

        float caustics(vec2 p, float t) {
          float v = 0.0;
          v += sin(p.x * 6.5 + t * 2.2 + sin(p.y * 5.5 - t * 1.7));
          v += sin(p.y * 7.2 - t * 2.5 + cos(p.x * 6.0 + t * 1.9));
          v += sin((p.x + p.y) * 5.0 + t * 1.6);
          return pow(clamp(v * 0.25 + 0.5, 0.0, 1.0), 4.0);
        }

        void main() {
          vec2 p = (vUv - 0.5) * 6.0;
          float r = length(p);
          // Analytical normal perturbation from concentric ripples
          vec3 N = normalize(vec3(
            cos(r * 5.2 - uTime * 3.8) * p.x * 0.14,
            1.0,
            cos(r * 5.2 - uTime * 3.8) * p.y * 0.14
          ));
          vec3 V = normalize(cameraPosition - vWorldPos);
          float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

          // Turquoise depth + glowing sunlight caustics web
          float caust = caustics(p, uTime);
          vec3 deepCol = vec3(0.08, 0.36, 0.48);
          vec3 shallowCol = vec3(0.24, 0.72, 0.80);
          vec3 waterCol = mix(deepCol, shallowCol, clamp(1.0 - r * 0.22, 0.0, 1.0));
          waterCol += vec3(0.75, 0.96, 1.0) * caust * 0.72;

          // Sky Fresnel reflection + crisp HDR solar sparkle
          vec3 col = mix(waterCol, uHorizon * 1.08, fresnel * 0.65);
          vec3 H = normalize(normalize(uSunDir) + V);
          float spec = pow(max(dot(N, H), 0.0), 96.0);
          col += vec3(1.5, 1.42, 1.2) * spec * 1.25;

          gl_FragColor = vec4(col, 0.90);
        }
      `
    });
    const waterMesh = new THREE.Mesh(new THREE.CircleGeometry(3.62, 48), waterMat);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.y = 0.66;
    fGroup.add(waterMesh);

    // Rising Shimmering Fountain Spray Particles (GPU Vertex Driven)
    const sprayN = 220;
    const spraySeeds = new Float32Array(sprayN * 3);
    for (let i = 0; i < sprayN; i++) {
      spraySeeds[i * 3] = Math.random() * Math.PI * 2;
      spraySeeds[i * 3 + 1] = 0.4 + Math.random() * 0.8;
      spraySeeds[i * 3 + 2] = Math.random();
    }
    const sprayGeo = new THREE.BufferGeometry();
    sprayGeo.setAttribute('position', new THREE.BufferAttribute(spraySeeds, 3));
    const sprayMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: this.waterUniforms.uTime },
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying float vAlpha;
        void main() {
          float ang = position.x;
          float spd = position.y;
          float life = fract(uTime * 0.92 + position.z);
          float r = life * 1.65 * spd;
          float y = 2.85 + life * 2.1 - life * life * 4.25;
          vec3 p = vec3(cos(ang) * r, max(0.66, y), sin(ang) * r);
          vAlpha = sin(life * 3.14159) * 0.85;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = clamp(24.0 / -mv.z, 2.0, 9.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.1, d) * vAlpha;
          gl_FragColor = vec4(0.84, 0.97, 1.0, a);
        }
      `
    });
    fGroup.add(new THREE.Points(sprayGeo, sprayMat));

    this.scene.add(fGroup);
    this.colliders.push({ x: 0, z: 11.5, r: 4.1 });
  }

  /* =========================================================
   * 6. 75,000-BLADE GPU INTERACTIVE WIND-WAVE EMERALD GRASS!!
   * ========================================================= */
  _buildGpuEmeraldGrass() {
    // 5-vertex curved tapered grass blade geometry (3 triangles per blade)
    const baseGeo = new THREE.BufferGeometry();
    const bladeVerts = new Float32Array([
      -0.044, 0.0, 0.0,
       0.044, 0.0, 0.0,
      -0.026, 0.36, 0.03,
       0.026, 0.36, 0.03,
       0.000, 0.78, 0.10
    ]);
    const bladeUvs = new Float32Array([
      0, 0,  1, 0,
      0, 0.5, 1, 0.5,
      0.5, 1.0
    ]);
    baseGeo.setAttribute('position', new THREE.BufferAttribute(bladeVerts, 3));
    baseGeo.setAttribute('uv', new THREE.BufferAttribute(bladeUvs, 2));
    baseGeo.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);

    const COUNT = 75000;
    const offsets = new Float32Array(COUNT * 3);
    const scales = new Float32Array(COUNT);
    const rots = new Float32Array(COUNT);
    const tints = new Float32Array(COUNT);

    let placed = 0;
    let attempts = 0;
    while (placed < COUNT && attempts < COUNT * 3) {
      attempts++;
      // Lush meadows spanning outside South Town Gate (z = 28..122, x = -74..+74)
      // plus framing emerald lawns flanking the outside of the city walls
      const z = 27.5 + Math.pow(Math.random(), 0.88) * 92.0;
      const x = (Math.random() - 0.5) * 142.0;

      // Carve clean cobblestone road leading to Labyrinth Tower
      const roadCenter = Math.sin(z * 0.045) * 4.5;
      if (Math.abs(x - roadCenter) < 3.0 && z < 112) continue;
      // Clear Labyrinth Gate courtyard
      if (Math.hypot(x, z - 120) < 15.0) continue;

      const y = getTerrainHeight(x, z);
      offsets[placed * 3] = x;
      offsets[placed * 3 + 1] = y - 0.03;
      offsets[placed * 3 + 2] = z;
      scales[placed] = 0.65 + Math.random() * 0.95;
      rots[placed] = Math.random() * Math.PI * 2;
      tints[placed] = Math.random();
      placed++;
    }

    const instGeo = new THREE.InstancedBufferGeometry();
    instGeo.index = baseGeo.index;
    instGeo.attributes.position = baseGeo.attributes.position;
    instGeo.attributes.uv = baseGeo.attributes.uv;
    instGeo.instanceCount = placed;
    instGeo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 3));
    instGeo.setAttribute('aScale', new THREE.InstancedBufferAttribute(scales, 1));
    instGeo.setAttribute('aRot', new THREE.InstancedBufferAttribute(rots, 1));
    instGeo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tints, 1));

    this.grassUniforms = {
      uTime: { value: 0 },
      uPlayerPos: { value: new THREE.Vector3(0, 0, 0) },
      uSunDir: this.skyUniforms.uSunDir,
      uFogColor: { value: TIME_PRESETS.afternoon.fogColor.clone() },
      uFogDensity: { value: TIME_PRESETS.afternoon.fogDensity },
      uSssColor: { value: TIME_PRESETS.afternoon.sssColor.clone() }
    };

    const grassMat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: this.grassUniforms,
      vertexShader: /* glsl */ `
        attribute vec3 aOffset;
        attribute float aScale;
        attribute float aRot;
        attribute float aTint;

        uniform float uTime;
        uniform vec3 uPlayerPos;

        varying float vHeight;
        varying float vWave;
        varying float vTint;
        varying float vDist;
        varying vec3 vWorldPos;

        void main() {
          vHeight = uv.y;
          vTint = aTint;

          // Rotate blade around Y and scale height
          float c = cos(aRot);
          float s = sin(aRot);
          vec3 local = vec3(
            position.x * c - position.z * s,
            position.y * aScale,
            position.x * s + position.z * c
          );

          // Multi-octave rolling emerald wind waves across the plains
          float wave1 = sin(aOffset.x * 0.085 + aOffset.z * 0.065 - uTime * 2.15);
          float wave2 = cos(aOffset.x * 0.19 - aOffset.z * 0.14 + uTime * 3.1) * 0.45;
          float gust = (wave1 + wave2) * 0.5;
          vWave = gust;

          float bend = vHeight * vHeight;
          local.x += (0.28 + gust * 0.34) * bend * aScale;
          local.z += (0.14 + gust * 0.22) * bend * aScale;

          // Real-Time Physical Player Trample / Parting Interaction!
          vec2 toBlade = aOffset.xz - uPlayerPos.xz;
          float pDist = length(toBlade);
          float push = smoothstep(2.15, 0.2, pDist) * bend;
          if (pDist > 0.001) {
            vec2 dir = toBlade / pDist;
            local.x += dir.x * push * 0.92;
            local.z += dir.y * push * 0.92;
            local.y *= (1.0 - push * 0.46);
          }

          vec3 wp = aOffset + local;
          vWorldPos = wp;
          vec4 mv = viewMatrix * vec4(wp, 1.0);
          vDist = -mv.z;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uSunDir;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform vec3 uSssColor;

        varying float vHeight;
        varying float vWave;
        varying float vTint;
        varying float vDist;
        varying vec3 vWorldPos;

        void main() {
          // Deep, velvety linear-space Studio Ghibli / Genshin emerald grass pigments!
          vec3 rootCol = vec3(0.014, 0.058, 0.020);
          vec3 midCol  = mix(vec3(0.032, 0.165, 0.042), vec3(0.062, 0.215, 0.038), vTint);
          vec3 tipCol  = mix(vec3(0.135, 0.345, 0.062), vec3(0.245, 0.420, 0.088), vTint);

          vec3 col = mix(rootCol, midCol, smoothstep(0.0, 0.55, vHeight));
          col = mix(col, tipCol, smoothstep(0.45, 1.0, vHeight));

          // Dramatic sweeping sunlit wind-wave crests & shadows
          col *= 0.72 + 0.48 * (vWave * 0.5 + 0.5) * vHeight;

          // Backlit Golden Subsurface Scattering (SSS) when looking toward the sun!
          vec3 V = normalize(cameraPosition - vWorldPos);
          float backLight = pow(max(dot(-V, normalize(uSunDir)), 0.0), 3.2);
          col += uSssColor * backLight * vHeight * 0.44;

          // Subtle aerial perspective horizon fog
          float fogFactor = 1.0 - exp(-pow(vDist * uFogDensity, 2.0));
          col = mix(col, uFogColor, clamp(fogFactor * 0.85, 0.0, 0.85));

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });

    const grassMesh = new THREE.Mesh(instGeo, grassMat);
    grassMesh.frustumCulled = false;
    this.scene.add(grassMesh);
  }

  /* =========================================================
   * 7. EMERALD PLAINS TREES + DISTANT FLOOR 001 LABYRINTH TOWER
   * ========================================================= */
  _buildPlainsTreesAndLabyrinth() {
    // Stylized Sunlit Emerald Trees dotting the hills
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x523926, roughness: 0.9 });
    const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x2f6d31, roughness: 0.72 });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x458b36, roughness: 0.68 });

    const treeSpots = [
      [-18, 42], [19, 44], [-28, 56], [26, 58], [-15, 68], [21, 72],
      [-34, 78], [32, 82], [-22, 92], [24, 94], [-42, 48], [40, 50],
      [-36, 36], [36, 38], [-46, 68], [45, 70]
    ];
    treeSpots.forEach(([tx, tz], idx) => {
      const ty = getTerrainHeight(tx, tz);
      const scale = 0.85 + (idx % 4) * 0.22;
      const t = new THREE.Group();
      t.position.set(tx, ty, tz);
      t.scale.setScalar(scale);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, 3.6, 8), trunkMat);
      trunk.position.y = 1.8;
      trunk.castShadow = true;
      t.add(trunk);
      const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.3, 1), idx % 2 === 0 ? leafMat1 : leafMat2);
      crown1.position.set(0, 4.4, 0);
      crown1.castShadow = true;
      const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.65, 1), leafMat2);
      crown2.position.set(1.1, 3.8, 0.6);
      const crown3 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.55, 1), leafMat1);
      crown3.position.set(-1.0, 4.1, -0.5);
      t.add(crown1, crown2, crown3);
      this.scene.add(t);
    });

    // --- MONUMENTAL FLOOR 001 LABYRINTH TOWER (z = 122, PBR Ashlar + Buttresses!) ---
    const tower = new THREE.Group();
    tower.position.set(0, 0, 122);
    const towerPBR = makePlazaCobblePBR(8, 12);
    const darkStone = new THREE.MeshStandardMaterial({
      map: towerPBR.map,
      normalMap: towerPBR.normalMap,
      normalScale: new THREE.Vector2(1.2, 1.2),
      color: 0x565d6e,
      roughness: 0.74,
      metalness: 0.22
    });
    const bronze = new THREE.MeshStandardMaterial({ color: 0xc2985b, roughness: 0.30, metalness: 0.88 });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 14.5, 22, 16), darkStone);
    base.position.y = 11;
    base.castShadow = true;
    tower.add(base);

    // 8 Carved Gothic Exterior Buttress Ribs rising along the Labyrinth Tower
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(1.8, 42, 2.6), darkStone);
      rib.position.set(Math.cos(a) * 11.4, 21, Math.sin(a) * 11.4);
      rib.rotation.y = -a;
      tower.add(rib);
    }

    const mid = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 11.2, 26, 16), darkStone);
    mid.position.y = 35;
    tower.add(mid);

    const crown = new THREE.Mesh(new THREE.ConeGeometry(9.5, 22, 12), darkStone);
    crown.position.y = 59;
    tower.add(crown);

    // Gilded & Crimson Boss Beacon Rings circling the Labyrinth Spire
    const brassRing = new THREE.Mesh(new THREE.TorusGeometry(11.6, 0.38, 10, 48), bronze);
    brassRing.rotation.x = Math.PI / 2;
    brassRing.position.y = 22.0;
    tower.add(brassRing);

    const beaconRing = new THREE.Mesh(
      new THREE.TorusGeometry(9.2, 0.22, 10, 48),
      new THREE.MeshBasicMaterial({ color: 0xff5a6e })
    );
    beaconRing.rotation.x = Math.PI / 2;
    beaconRing.position.y = 46.5;
    tower.add(beaconRing);

    // Bronze Boss Gate Portal at North Base of Labyrinth Tower
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(7.2, 8.6, 1.8), darkStone);
    doorFrame.position.set(0, 4.3, -12.6);
    tower.add(doorFrame);
    const bronzeGate = new THREE.Mesh(new THREE.BoxGeometry(5.2, 7.2, 0.7), bronze);
    bronzeGate.position.set(0, 3.6, -13.1);
    tower.add(bronzeGate);

    const portalAura = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.05, 36),
      new THREE.MeshBasicMaterial({ color: 0xff6b7a, transparent: true, opacity: 0.78, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })
    );
    portalAura.position.set(0, 3.9, -13.6);
    tower.add(portalAura);

    this.scene.add(tower);
    this.colliders.push({ x: 0, z: 122, r: 13.0 });

    this.interactables.push({
      id: 'labyrinth_gate',
      x: 0, y: 3.4, z: 108.0,
      radius: 6.5,
      prompt: 'E · 推開迷宮青銅巨門 → 挑戰第 1 層守層 Boss 伊爾方',
      type: 'boss_gate'
    });
  }

  /* =========================================================
   * 8. SILKY FRESNEL VOLUMETRIC GOD-RAYS + 3,000 GPU MOTES
   * ========================================================= */
  _buildVolumetricRaysAndParticles() {
    const rayMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uColor: this.skyUniforms.uSunColor },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewPos;
        void main() {
          vUv = uv;
          vNormalV = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewPos;
        void main() {
          float fres = pow(abs(dot(normalize(vNormalV), normalize(vViewPos))), 2.6);
          float vert = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
          gl_FragColor = vec4(uColor, fres * vert * 0.085);
        }
      `
    });

    [
      [-9, 14, 18, 0.35],
      [8, 16, 28, 0.35],
      [0, 18, 48, 0.32],
      [-12, 16, -12, 0.38]
    ].forEach(([rx, ry, rz, tilt]) => {
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 9.5, 38, 16, 1, true), rayMat);
      cone.position.set(rx, ry, rz);
      cone.rotation.z = -tilt;
      cone.rotation.x = -0.22;
      this.scene.add(cone);
    });

    // 3,000 GPU-Simulated Dandelion Fluff & Sunlit Pollen Motes (Zero CPU cost!)
    const PCOUNT = 3000;
    const pPos = new Float32Array(PCOUNT * 3);
    const pSeed = new Float32Array(PCOUNT);
    for (let i = 0; i < PCOUNT; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 140;
      pPos[i * 3 + 1] = 0.6 + Math.random() * 18;
      pPos[i * 3 + 2] = -25 + Math.random() * 135;
      pSeed[i] = Math.random() * 6.283;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    pGeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 1));

    const pMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: this.skyUniforms.uTime,
        uColor: this.skyUniforms.uSunColor
      },
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uTime;
        varying float vAlpha;
        void main() {
          vec3 p = position;
          p.x += sin(uTime * 0.45 + aSeed) * 2.2 + mod(uTime * 0.9, 24.0) - 12.0;
          p.y += sin(uTime * 0.8 + aSeed * 1.7) * 0.85;
          p.z += cos(uTime * 0.35 + aSeed) * 1.6;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float dist = -mv.z;
          vAlpha = smoothstep(95.0, 22.0, dist) * (0.45 + 0.45 * sin(uTime * 2.1 + aSeed));
          gl_PointSize = clamp(28.0 / max(dist, 1.0), 1.5, 6.5);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.05, d) * vAlpha;
          gl_FragColor = vec4(uColor * 1.15, a);
        }
      `
    });
    this.scene.add(new THREE.Points(pGeo, pMat));
  }

  /* =========================================================
   * 9. CUSTOM GLSL TELEPORT GATE HELIX LIGHT BEAM
   * ========================================================= */
  _buildTeleportBeam() {
    this.beamUniforms = {
      uTime: { value: 0 },
      uAlpha: { value: 0.72 }
    };
    const beamMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: this.beamUniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uAlpha;
        varying vec2 vUv;
        void main() {
          float helix1 = sin(vUv.x * 18.849 + vUv.y * 16.0 - uTime * 5.2);
          float helix2 = cos(vUv.x * 12.566 - vUv.y * 12.0 - uTime * 3.8);
          float ribbons = smoothstep(0.35, 0.96, helix1 * 0.6 + helix2 * 0.4);
          float vertFade = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
          vec3 col = mix(vec3(0.28, 0.82, 1.0), vec3(0.92, 0.99, 1.0), ribbons);
          float a = (0.16 + ribbons * 0.62) * vertFade * uAlpha;
          gl_FragColor = vec4(col * 1.35, a);
        }
      `
    });
    this.teleportBeam = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 34, 32, 1, true), beamMat);
    this.teleportBeam.position.set(0, 17, 0);
    this.scene.add(this.teleportBeam);
  }

  /* =========================================================
   * 10. PLAYER & 3 INTERACTIVE TOWN NPCS (WITH SAO CURSORS)
   * ========================================================= */
  _buildPlayerAndNpcs() {
    this.playerRig = buildSwordsmanRig(0x171a22, 0xd4b47c, this.weaponKey, 0x151822);
    this.playerRig.root.position.set(0, 0.15, 0);
    this.scene.add(this.playerRig.root);

    const cursorGeo = new THREE.OctahedronGeometry(0.18, 0);
    const greenCursor = new THREE.MeshBasicMaterial({ color: 0x34e0a1 });
    const goldCursor = new THREE.MeshBasicMaterial({ color: 0xf6c85f });

    const npcSpecs = [
      {
        id: 'argo',
        name: '情報販子・阿爾戈（Argo）',
        role: 'INFO BROKER',
        x: -5.4, z: 9.2, yaw: 0.72,
        coat: 0x6b4b30, trim: 0xd4b47c, weapon: 'rapier', hair: 0x9c5a2d,
        cursorMat: goldCursor,
        prompt: 'E · 與情報販子・阿爾戈交談',
        dialog: '「歡迎來到第 1 層『起點之鎮』！免費送你一條救命情報——迷宮塔底層的守層 Boss 伊爾方，在最後一條血條（25%）會突然丟掉骨斧圓盾、拔出封測版沒見過的雙手野太刀！記得留著 Q 鍵呼叫隊友 Switch 換手！」'
      },
      {
        id: 'blacksmith',
        name: '鍛造師・新手武器匠',
        role: 'BLACKSMITH',
        x: 9.8, z: 5.5, yaw: -1.45,
        coat: 0x7d232e, trim: 0xe6decb, weapon: 'curved', hair: 0xc26e79,
        cursorMat: greenCursor,
        prompt: 'E · 檢視鍛造屋武器架（免費切換冷兵器）',
        dialog: '「艾恩葛朗特沒有魔法也沒有弓箭，唯一能信賴的就是手裡的冷兵器！你可以隨時在下方切換單手直劍、精鋼細劍或單手曲刀，我會幫你同步封存，帶進迷宮 Boss 戰直接開打！」',
        isBlacksmith: true
      },
      {
        id: 'scout',
        name: '攻略組先鋒斥候',
        role: 'FRONTLINE SCOUT',
        x: 4.4, z: 22.8, yaw: -2.65,
        coat: 0x243b55, trim: 0xc9a96e, weapon: 'sword', hair: 0x3b2a22,
        cursorMat: greenCursor,
        prompt: 'E · 詢問城外翡翠草原與迷宮動向',
        dialog: '「穿過身後的南城門就是第 1 層翡翠草原！順著石子路一直向南跑過整片草海，就能看見第 1 層迷宮之塔的青銅巨門——抬起頭看天上，那座巨大的鋼鐵底盤就是第 2 層烏爾巴斯。祝你武運昌隆！」'
      }
    ];

    npcSpecs.forEach(n => {
      const rig = buildSwordsmanRig(n.coat, n.trim, n.weapon, n.hair);
      rig.root.position.set(n.x, 0.04, n.z);
      rig.root.rotation.y = n.yaw;
      this.scene.add(rig.root);

      const cursor = new THREE.Mesh(cursorGeo, n.cursorMat);
      cursor.position.set(n.x, 2.18, n.z);
      this.scene.add(cursor);
      this.npcCursors.push({ mesh: cursor, baseY: 2.18, phase: Math.random() * 6.28 });

      this.interactables.push({
        id: n.id,
        name: n.name,
        role: n.role,
        dialog: n.dialog,
        isBlacksmith: !!n.isBlacksmith,
        x: n.x, y: 1.8, z: n.z,
        radius: 3.4,
        prompt: n.prompt,
        type: 'npc'
      });
    });
  }

  async _tryLoadPlayerGlb() {
    try {
      const res = await fetch('./models/manifest.json', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (!Array.isArray(data.enabled) || !data.enabled.includes('player_swordsman.glb')) return;
      this.gltfLoader.load('./models/player_swordsman.glb', (gltf) => {
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const sz = new THREE.Vector3();
        box.getSize(sz);
        if (sz.y > 0.01) {
          const s = 1.72 / sz.y;
          model.scale.setScalar(s);
          model.position.y = -box.min.y * s;
        }
        model.traverse(n => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
        this.playerRig.body.visible = false;
        this.playerRig.root.add(model);
      });
    } catch {}
  }

  /* =========================================================
   * PUBLIC CONTROLS (LINK START, TELEPORT VISTAS, TIME, WEAPON)
   * ========================================================= */
  startLinkStart() {
    this.audio.playLinkStart();
    this.mode = 'linking';
    this.teleportBeamAlpha = 1.65;
    this.player.x = 0;
    this.player.z = 0;
    this.player.y = 0.15;
    this.player.yaw = 0;
    this.camYaw = Math.PI;
    this.camPitch = 0.17;
    this.hud.playHyperTunnel(() => {
      this.mode = 'explore';
      this.audio.playTeleportArrive();
      this.audio.startAmbience();
      this.hud.onEnterWorld();
      this.hud.showZoneBanner('SAFE AREA · 起點之鎮 轉移門廣場', 'FLOOR 001 // TOWN OF BEGINNINGS');
    });
  }

  teleportTo(spot) {
    const map = {
      plaza: { x: 0, z: 0, yaw: 0, camYaw: Math.PI, title: 'SAFE AREA · 起點之鎮 轉移門廣場', sub: 'FLOOR 001 // TOWN OF BEGINNINGS' },
      palace: { x: 0, z: -12, yaw: Math.PI, camYaw: 0, title: 'LANDMARK · 黑鐵宮與生命之碑', sub: 'BLACK IRON PALACE // MONUMENT OF LIFE' },
      plains: { x: -4, z: 52, yaw: 0, camYaw: Math.PI - 0.16, camPitch: 0.04, title: 'FIELD · 第 1 層 翡翠草原', sub: 'EMERALD PLAINS // 75,000 GPU WIND BLADES' },
      gate: { x: 0, z: 101, yaw: 0, camYaw: Math.PI, camPitch: 0.08, title: 'DUNGEON · 第 1 層 迷宮之塔入口', sub: 'LABYRINTH GATE // ILLFANG BOSS CHAMBER AHEAD' }
    };
    const t = map[spot];
    if (!t) return;
    this.player.x = t.x;
    this.player.z = t.z;
    this.player.y = getTerrainHeight(t.x, t.z);
    this.player.yaw = t.yaw;
    this.camYaw = t.camYaw;
    if (typeof t.camPitch === 'number') this.camPitch = t.camPitch;
    this.audio.playNpcPing();
    this.hud.showZoneBanner(t.title, t.sub);
  }

  setWeapon(key) {
    if (!WEAPONS[key]) return;
    this.weaponKey = key;
    try { localStorage.setItem('sao_f001_weapon', key); } catch {}
    const pos = this.playerRig.root.position.clone();
    const rot = this.playerRig.root.rotation.y;
    this.scene.remove(this.playerRig.root);
    this.playerRig = buildSwordsmanRig(0x171a22, 0xd4b47c, key, 0x151822);
    this.playerRig.root.position.copy(pos);
    this.playerRig.root.rotation.y = rot;
    this.scene.add(this.playerRig.root);
    this._tryLoadPlayerGlb();
    this.audio.playNpcPing();
  }

  setTimeOfDay(key) {
    const p = TIME_PRESETS[key];
    if (!p) return;
    this.timeKey = key;
    this.skyUniforms.uSunDir.value.copy(p.sunDir);
    this.skyUniforms.uZenith.value.copy(p.zenith);
    this.skyUniforms.uHorizon.value.copy(p.horizon);
    this.skyUniforms.uSunColor.value.copy(p.sunColor);

    this.scene.fog.color.copy(p.fogColor);
    this.scene.fog.density = p.fogDensity;
    this.grassUniforms.uFogColor.value.copy(p.fogColor);
    this.grassUniforms.uFogDensity.value = p.fogDensity;
    this.grassUniforms.uSssColor.value.copy(p.sssColor);

    this.hemiLight.color.setHex(p.hemiSky);
    this.hemiLight.groundColor.setHex(p.hemiGnd);
    this.sunLight.color.setHex(p.dirColor);
    this.sunLight.intensity = p.dirIntensity;
    this.sunLight.position.copy(p.sunDir).multiplyScalar(110);
  }

  setMuted(flag) {
    this.audio.setMuted(flag);
  }

  triggerInteract() {
    if (!this.activeInteract) return;
    this.audio.playNpcPing();
    if (this.activeInteract.type === 'boss_gate') {
      window.location.href = './boss.html';
    } else {
      this.hud.openNpcDialog(this.activeInteract);
    }
  }

  _bindInputs() {
    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      if (this.mode !== 'explore') return;
      if (e.code === 'Space' && this.player.grounded) {
        e.preventDefault();
        this.player.vy = 6.8;
        this.player.grounded = false;
      }
      if (e.code === 'KeyE') {
        this.triggerInteract();
      }
    });
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.mode !== 'explore') return;
      this.isDragging = true;
      this.lastPtr = { x: e.clientX, y: e.clientY };
    });
    window.addEventListener('pointerup', () => { this.isDragging = false; });
    window.addEventListener('pointermove', (e) => {
      if (!this.isDragging || this.mode !== 'explore') return;
      const dx = e.clientX - this.lastPtr.x;
      const dy = e.clientY - this.lastPtr.y;
      this.lastPtr = { x: e.clientX, y: e.clientY };
      this.camYaw -= dx * 0.0055;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.004, -0.42, 0.65);
    });
    this.canvas.addEventListener('wheel', (e) => {
      if (this.mode !== 'explore') return;
      this.camDist = THREE.MathUtils.clamp(this.camDist + e.deltaY * 0.005, 4.2, 16.0);
    }, { passive: true });
  }

  _updateExplore(dt) {
    const p = this.player;
    let mx = 0, mz = 0;
    if (this.keys.KeyW || this.keys.ArrowUp) mz += 1;
    if (this.keys.KeyS || this.keys.ArrowDown) mz -= 1;
    if (this.keys.KeyA || this.keys.ArrowLeft) mx -= 1;
    if (this.keys.KeyD || this.keys.ArrowRight) mx += 1;
    if (this.keys.KeyQ) this.camYaw += dt * 1.8;

    const mag = Math.hypot(mx, mz);
    const sprint = this.keys.ShiftLeft || this.keys.ShiftRight;
    const speed = sprint ? 13.5 : 7.8;

    if (mag > 0.01) {
      mx /= mag; mz /= mag;
      // Move relative to camera yaw
      const fwdX = -Math.sin(this.camYaw);
      const fwdZ = -Math.cos(this.camYaw);
      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);

      const vx = fwdX * mz + rightX * mx;
      const vz = fwdZ * mz + rightZ * mx;
      p.x += vx * speed * dt;
      p.z += vz * speed * dt;

      const targetYaw = Math.atan2(vx, vz);
      let diff = targetYaw - p.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.yaw += diff * Math.min(1, dt * 11);
      p.walkPhase += dt * (sprint ? 14 : 9.5);
    }

    // Clamp world bounds + solid colliders
    p.x = THREE.MathUtils.clamp(p.x, -66, 66);
    p.z = THREE.MathUtils.clamp(p.z, -24, 110);
    for (const c of this.colliders) {
      const dx = p.x - c.x, dz = p.z - c.z;
      const d = Math.hypot(dx, dz);
      const minD = c.r + 0.55;
      if (d < minD && d > 0.001) {
        p.x = c.x + (dx / d) * minD;
        p.z = c.z + (dz / d) * minD;
      }
    }

    // Terrain height & Jump gravity
    const groundY = (p.z < 26.5 ? 0.04 : getTerrainHeight(p.x, p.z)) + (Math.hypot(p.x, p.z) < 5.7 ? 0.12 : 0);
    if (!p.grounded) {
      p.vy -= 18.5 * dt;
      p.y += p.vy * dt;
      if (p.y <= groundY) {
        p.y = groundY;
        p.vy = 0;
        p.grounded = true;
      }
    } else {
      p.y = groundY;
    }

    // Animate Player Rig legs & billowing cape
    this.playerRig.root.position.set(p.x, p.y, p.z);
    this.playerRig.root.rotation.y = p.yaw;
    const stride = mag > 0.01 ? Math.sin(p.walkPhase) * 0.48 : 0;
    this.playerRig.leftLeg.rotation.x = stride;
    this.playerRig.rightLeg.rotation.x = -stride;
    this.playerRig.cape.rotation.x = 0.16 + (mag > 0.01 ? (sprint ? 0.45 : 0.25) : 0.04) + Math.sin(performance.now() * 0.004) * 0.06;

    // Feed real-time player position into the 75,000-blade Grass Shader!
    this.grassUniforms.uPlayerPos.value.set(p.x, p.y, p.z);

    // Zone Transition & Spatial Fountain Audio
    const newZone = p.z > 27.5 ? 'plains' : 'town';
    if (newZone !== this.zone) {
      this.zone = newZone;
      this.audio.setZone(newZone);
      this.hud.setZone(newZone);
      if (newZone === 'plains') {
        this.hud.showZoneBanner('FIELD · 翡翠草原（EMERALD PLAINS）', '安全區解除 — 遠方可見第 1 層迷宮之塔');
      } else {
        this.hud.showZoneBanner('SAFE AREA · 起點之鎮 轉移門廣場', '進入安全圈 — 無法進行戰鬥');
      }
    }
    const fDist = Math.hypot(p.x, p.z - 11.5);
    this.audio.setFountainProximity(1.0 - THREE.MathUtils.smoothstep(fDist, 4.0, 26.0));

    // Check Nearest Interactable NPC or Labyrinth Gate
    let nearest = null;
    let bestD = Infinity;
    for (const it of this.interactables) {
      const d = Math.hypot(p.x - it.x, p.z - it.z);
      if (d <= it.radius && d < bestD) {
        bestD = d;
        nearest = it;
      }
    }
    if (nearest !== this.activeInteract) {
      this.activeInteract = nearest;
      this.hud.setInteractPrompt(nearest ? nearest.prompt : null);
    }

    // Smooth Third-Person Orbit Camera
    const camX = p.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * this.camDist;
    const camY = p.y + 1.9 + Math.sin(this.camPitch) * this.camDist;
    const camZ = p.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * this.camDist;
    const minCamY = getTerrainHeight(camX, camZ) + 0.7;

    this.camera.position.lerp(new THREE.Vector3(camX, Math.max(minCamY, camY), camZ), Math.min(1, dt * 8.5));
    this.camera.lookAt(p.x, p.y + 1.55, p.z);

    this.hud.updateCoords(p.x, p.z, this.zone);
  }

  _loop() {
    requestAnimationFrame(() => this._loop());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.getElapsedTime();

    this.skyUniforms.uTime.value = t;
    this.clothUniforms.uTime.value = t;
    this.waterUniforms.uTime.value = t;
    this.grassUniforms.uTime.value = t;
    this.beamUniforms.uTime.value = t;

    // Gentle Teleport Seal rotation & beam settle
    this.sealMesh.rotation.z = t * 0.22;
    const targetBeam = this.mode === 'explore' ? 0.24 : 0.72;
    this.teleportBeamAlpha += (targetBeam - this.teleportBeamAlpha) * Math.min(1, dt * 1.4);
    this.beamUniforms.uAlpha.value = this.teleportBeamAlpha;

    // Subtle overhead Floor 002 majestic slow drift
    this.floor2Group.rotation.y = t * 0.003;

    // Bobbing SAO NPC Cursor Diamonds
    for (const c of this.npcCursors) {
      c.mesh.rotation.y = t * 1.8 + c.phase;
      c.mesh.position.y = c.baseY + Math.sin(t * 3.0 + c.phase) * 0.08;
    }

    if (this.mode === 'orbit' || this.mode === 'linking') {
      // Sweeping cinema establishing shot framing Teleport Plaza, Fountain, South Gate, Emerald Plains & Floor 002 Sky Rim!
      const sway = Math.sin(t * 0.22) * 14.0;
      this.camera.position.set(sway, 9.2 + Math.sin(t * 0.18) * 1.2, -11.5);
      this.camera.lookAt(0, 4.8, 32);
    } else {
      this._updateExplore(dt);
    }

    this.composer.render();
  }
}
