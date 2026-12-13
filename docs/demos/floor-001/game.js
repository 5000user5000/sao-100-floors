/**
 * SAO 100 Floors — Floor 001 Playable 3D Vertical Slice Engine
 * Encounter: Illfang the Kobold Lord (Circular Torchlit Labyrinth Boss Arena)
 *
 * Supports automatic hot-swapping of Tripo3D / Meshy .glb assets dropped into ./models/
 * while running out-of-the-box with sculpted procedural PBR rigs.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SaoAudioEngine } from './audio-engine.js';

const WEAPONS = {
  sword: {
    id: 'sword',
    name: '新手單手直劍',
    en: 'One-Handed Straight Sword',
    lightDmg: 105,
    skillDmg: 310,
    skillName: '垂直四方斬 · Vertical Square',
    trailHex: 0x5ce1ff,
    trailCss: '#5ce1ff',
    recovery: 0.52,
    range: 3.3,
    bladeLen: 1.15,
    bladeCol: 0xcbd5e1
  },
  rapier: {
    id: 'rapier',
    name: '精鋼細劍',
    en: 'Tempered Steel Rapier',
    lightDmg: 90,
    skillDmg: 335,
    skillName: '線性連刺 · Linear Flurry',
    trailHex: 0xffb4c6,
    trailCss: '#ffb4c6',
    recovery: 0.36,
    range: 3.55,
    bladeLen: 1.25,
    bladeCol: 0xe2e8f0
  },
  curved: {
    id: 'curved',
    name: '單手曲刀',
    en: 'One-Handed Curved Sabre',
    lightDmg: 122,
    skillDmg: 350,
    skillName: '奪命擊 · Reaver Arc',
    trailHex: 0xf5c26b,
    trailCss: '#f5c26b',
    recovery: 0.62,
    range: 3.45,
    bladeLen: 1.2,
    bladeCol: 0xd6d3d1
  }
};

function makeStoneFloorTextures() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1b1d22';
  ctx.fillRect(0, 0, 512, 512);

  // Weathered radial stone blocks + mortar joints + subtle damp stains
  const step = 64;
  for (let y = 0; y < 512; y += step) {
    const offset = ((y / step) % 2) * 32;
    for (let x = -32; x < 512; x += step) {
      const shade = 26 + Math.floor(Math.random() * 18);
      ctx.fillStyle = `rgb(${shade + 2}, ${shade + 1}, ${shade})`;
      ctx.fillRect(x + offset + 2, y + 2, step - 4, step - 4);
      // Subtle speckle
      for (let k = 0; k < 14; k++) {
        const sx = x + offset + 4 + Math.random() * (step - 8);
        const sy = y + 4 + Math.random() * (step - 8);
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,240,215,0.05)' : 'rgba(0,0,0,0.16)';
        ctx.fillRect(sx, sy, 2, 2);
      }
    }
  }
  const diffuse = new THREE.CanvasTexture(c);
  diffuse.wrapS = diffuse.wrapT = THREE.RepeatWrapping;
  diffuse.repeat.set(9, 9);
  diffuse.colorSpace = THREE.SRGBColorSpace;
  return diffuse;
}

function makeGlowSpriteTex(inner, mid) {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, inner);
  g.addColorStop(0.42, mid);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/* =========================================================
 * SCULPTED PROCEDURAL 3D RIGS (Auto-replaced if .glb exists)
 * ========================================================= */
function buildHeroRig(coatHex, trimHex, weaponSpec) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const darkMat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.58, metalness: 0.25 });
  const trimMat = new THREE.MeshStandardMaterial({ color: trimHex, roughness: 0.32, metalness: 0.72 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xebd2be, roughness: 0.65, metalness: 0.05 });
  const hairMat = new THREE.MeshStandardMaterial({ color: coatHex === 0x181a20 ? 0x111318 : 0x7c482c, roughness: 0.72 });

  // Torso & armored coat
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.68, 10), darkMat);
  torso.position.y = 1.06;
  torso.castShadow = true;
  body.add(torso);

  // Flowing lower coat / tunic skirt
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.44, 0.66, 12, 1, true), darkMat);
  skirt.material.side = THREE.DoubleSide;
  skirt.position.y = 0.56;
  body.add(skirt);

  // Shoulder pauldrons
  [-0.31, 0.31].forEach(x => {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), trimMat);
    p.scale.set(1.1, 0.7, 1.0);
    p.position.set(x, 1.34, 0);
    body.add(p);
  });

  // Head & hair
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), skinMat);
  head.position.y = 1.56;
  body.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.175, 10, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
  hair.position.set(0, 1.59, -0.02);
  body.add(hair);

  // Flowing cape
  const cape = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 1.02, 2, 4), darkMat);
  cape.position.set(0, 0.88, -0.25);
  cape.rotation.x = 0.16;
  body.add(cape);

  // Right weapon arm pivot
  const armPivot = new THREE.Group();
  armPivot.position.set(0.32, 1.28, 0.04);
  body.add(armPivot);

  const armMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.48, 8), darkMat);
  armMesh.position.set(0, -0.22, 0.06);
  armMesh.rotation.x = -0.35;
  armPivot.add(armMesh);

  // Weapon mount
  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(0, -0.4, 0.18);
  weaponGroup.rotation.x = Math.PI * 0.38;
  armPivot.add(weaponGroup);

  const bladeMat = new THREE.MeshStandardMaterial({
    color: weaponSpec.bladeCol,
    metalness: 0.9,
    roughness: 0.18,
    emissive: 0x000000,
    emissiveIntensity: 0
  });
  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(weaponSpec.id === 'rapier' ? 0.032 : 0.065, weaponSpec.bladeLen, 0.024),
    bladeMat
  );
  blade.position.y = weaponSpec.bladeLen * 0.5 + 0.08;
  weaponGroup.add(blade);

  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.05), trimMat);
  guard.position.y = 0.08;
  weaponGroup.add(guard);

  // Tip tracker for Sword Skill Ribbon Trail
  const bladeTip = new THREE.Object3D();
  bladeTip.position.y = weaponSpec.bladeLen + 0.08;
  weaponGroup.add(bladeTip);
  const bladeBase = new THREE.Object3D();
  bladeBase.position.y = 0.14;
  weaponGroup.add(bladeBase);

  return { root, body, armPivot, cape, bladeMat, bladeTip, bladeBase, weaponGroup };
}

function buildIllfangRig() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const furMat = new THREE.MeshStandardMaterial({ color: 0x8f2424, roughness: 0.78, metalness: 0.08 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2c303a, roughness: 0.36, metalness: 0.82 });
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xd8cdb8, roughness: 0.58, metalness: 0.1 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffb300, emissive: 0xff6a00, emissiveIntensity: 2.2 });

  // Massive torso (2.65m tall Kobold Lord)
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.46, 1.18, 12), furMat);
  chest.position.y = 1.65;
  chest.castShadow = true;
  body.add(chest);

  const armorBelt = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.58, 0.45, 10), ironMat);
  armorBelt.position.y = 1.12;
  body.add(armorBelt);

  // Legs
  [-0.3, 0.3].forEach(x => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.96, 8), furMat);
    leg.position.set(x, 0.48, 0);
    leg.castShadow = true;
    body.add(leg);
  });

  // Spiked bone & iron pauldrons
  [-0.74, 0.74].forEach(x => {
    const pad = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), ironMat);
    pad.position.set(x, 2.12, 0);
    body.add(pad);
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 6), boneMat);
    spike.position.set(x * 1.15, 2.42, 0);
    spike.rotation.z = x > 0 ? -0.45 : 0.45;
    body.add(spike);
  });

  // Wolf/Kobold Head + glowing amber eyes
  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), furMat);
  head.position.set(0, 2.46, 0.08);
  body.add(head);
  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.38, 6), furMat);
  snout.rotation.x = Math.PI * 0.5;
  snout.position.set(0, 2.4, 0.38);
  body.add(snout);
  [-0.11, 0.11].forEach(x => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeMat);
    eye.position.set(x, 2.52, 0.32);
    body.add(eye);
  });

  // Right arm pivot (holds Bone Axe in P1 -> Nodachi in P2!)
  const rightArm = new THREE.Group();
  rightArm.position.set(0.76, 2.02, 0.05);
  body.add(rightArm);
  const rLimb = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.9, 8), furMat);
  rLimb.position.set(0, -0.42, 0.12);
  rLimb.rotation.x = -0.3;
  rightArm.add(rLimb);

  // Phase 1: Massive Bone Axe
  const axeGroup = new THREE.Group();
  axeGroup.position.set(0, -0.78, 0.32);
  axeGroup.rotation.x = Math.PI * 0.42;
  rightArm.add(axeGroup);
  const axeHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 8), boneMat);
  axeHandle.position.y = 0.7;
  axeGroup.add(axeHandle);
  const axeHead = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.52, 0.08), ironMat);
  axeHead.position.set(0.24, 1.55, 0);
  axeGroup.add(axeHead);

  // Phase 2: Gleaming Curved 2.4m Nodachi (hidden in P1, unsheathed in P2!)
  const nodachiGroup = new THREE.Group();
  nodachiGroup.position.set(0, -0.78, 0.34);
  nodachiGroup.rotation.x = Math.PI * 0.4;
  nodachiGroup.visible = false;
  rightArm.add(nodachiGroup);
  const nodachiMat = new THREE.MeshStandardMaterial({
    color: 0xe6edf5,
    metalness: 0.94,
    roughness: 0.12,
    emissive: 0xb3283b,
    emissiveIntensity: 0.35
  });
  const nodachiBlade = new THREE.Mesh(new THREE.BoxGeometry(0.085, 2.35, 0.028), nodachiMat);
  nodachiBlade.position.y = 1.3;
  nodachiGroup.add(nodachiBlade);
  const nodachiHilt = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.55, 8), new THREE.MeshStandardMaterial({ color: 0x61131e }));
  nodachiHilt.position.y = -0.15;
  nodachiGroup.add(nodachiHilt);

  // Left arm + Phase 1 Round Shield
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.76, 2.02, 0.05);
  body.add(leftArm);
  const lLimb = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.88, 8), furMat);
  lLimb.position.set(0, -0.4, 0.1);
  leftArm.add(lLimb);
  const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.1, 16), ironMat);
  shield.rotation.x = Math.PI * 0.5;
  shield.position.set(-0.18, -0.58, 0.38);
  leftArm.add(shield);

  return { root, body, rightArm, leftArm, axeGroup, nodachiGroup, shield, furMat, ironMat, eyeMat };
}

/* =========================================================
 * MAIN GAME ENGINE CLASS
 * ========================================================= */
export class Floor001SliceGame {
  constructor({ canvas, hud }) {
    this.canvas = canvas;
    this.hud = hud;
    this.audio = new SaoAudioEngine();
    this.gltfLoader = new GLTFLoader();

    this.state = 'menu'; // menu | playing | phase2_cut | victory | defeat
    this.weaponKey = 'sword';
    this.ironman = false;
    this.lockOn = true;

    this.keys = {};
    this.inputBuffer = null; // { action, expires }
    this.hitstopTimer = 0;
    this.shakeAmp = 0;
    this.elapsedFight = 0;
    this.parryCount = 0;
    this.switchCount = 0;

    this.sparks = [];
    this.shatterShards = [];
    this.shockwaves = [];
    this.afterimages = [];
    this.thrownProps = [];
    this.trailPoints = [];

    this._initRenderer();
    this._buildArena();
    this._initEntities();
    this._initVfxPools();
    this._bindInputs();
    this._tryLoadCustomGlbs();

    this.clock = new THREE.Clock();
    this._loop();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0a0e);
    this.scene.fog = new THREE.FogExp2(0x0b0a0e, 0.022);

    this.camera = new THREE.PerspectiveCamera(48, 1, 0.1, 110);
    this.camera.position.set(0, 6.2, 16.5);
    this.camLook = new THREE.Vector3(0, 1.8, -4);

    const onResize = () => {
      const w = this.canvas.clientWidth || window.innerWidth;
      const h = this.canvas.clientHeight || window.innerHeight;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    };
    onResize();
    window.addEventListener('resize', onResize);
  }

  _buildArena() {
    this.arenaRadius = 21.0;

    // Ambient + Key Overhead Moonlight + 4 Flickering Torch Point Lights (strict 4-light budget!)
    this.scene.add(new THREE.HemisphereLight(0x6e7b99, 0x2b1b12, 0.55));
    const dirKey = new THREE.DirectionalLight(0xffddb5, 1.35);
    dirKey.position.set(8, 22, 10);
    dirKey.castShadow = true;
    dirKey.shadow.mapSize.set(1024, 1024);
    dirKey.shadow.camera.near = 2;
    dirKey.shadow.camera.far = 55;
    dirKey.shadow.camera.left = -24;
    dirKey.shadow.camera.right = 24;
    dirKey.shadow.camera.top = 24;
    dirKey.shadow.camera.bottom = -24;
    this.scene.add(dirKey);

    const floorTex = makeStoneFloorTextures();
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      bumpMap: floorTex,
      bumpScale: 0.08,
      roughness: 0.52,
      metalness: 0.14
    });
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(this.arenaRadius + 1.5, this.arenaRadius + 1.5, 0.6, 48), floorMat);
    floor.position.y = -0.3;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Subtle brass compass ring inlaid on stone floor
    const floorRing = new THREE.Mesh(
      new THREE.RingGeometry(11.8, 12.05, 64),
      new THREE.MeshBasicMaterial({ color: 0xc9a96e, transparent: true, opacity: 0.24, side: THREE.DoubleSide })
    );
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = 0.015;
    this.scene.add(floorRing);

    // Circular enclosing cathedral walls
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x1b1c22, roughness: 0.85, metalness: 0.12, side: THREE.BackSide });
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(this.arenaRadius + 1.2, this.arenaRadius + 1.2, 19, 36, 1, true), wallMat);
    wall.position.y = 9.5;
    this.scene.add(wall);

    // 12 Ruin Stone Pillars (InstancedMesh) + Colliders
    const pillarGeo = new THREE.CylinderGeometry(0.95, 1.08, 15.5, 12);
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x2c2d34, roughness: 0.78, metalness: 0.16 });
    const pillarInst = new THREE.InstancedMesh(pillarGeo, pillarMat, 12);
    pillarInst.castShadow = true;
    pillarInst.receiveShadow = true;
    this.pillars = [];
    const dummy = new THREE.Object3D();
    const torchGlowTex = makeGlowSpriteTex('rgba(255,230,150,0.95)', 'rgba(255,115,30,0.45)');
    this.torchSprites = [];
    this.torchLights = [];

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
      const px = Math.cos(a) * 16.8;
      const pz = Math.sin(a) * 16.8;
      dummy.position.set(px, 7.75, pz);
      dummy.rotation.set(0, a, 0);
      dummy.updateMatrix();
      pillarInst.setMatrixAt(i, dummy.matrix);
      this.pillars.push({ x: px, z: pz, r: 1.15 });

      // Blazing wall torch on inner face of every pillar
      const tx = Math.cos(a) * 15.65;
      const tz = Math.sin(a) * 15.65;
      const flame = new THREE.Sprite(new THREE.SpriteMaterial({
        map: torchGlowTex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      }));
      flame.position.set(tx, 3.6, tz);
      flame.scale.set(1.55, 2.05, 1);
      this.scene.add(flame);
      this.torchSprites.push({ sprite: flame, phase: i * 1.1 });

      // Only 4 real dynamic PointLights (every 3rd pillar) to guarantee 60fps
      if (i % 3 === 0) {
        const pl = new THREE.PointLight(0xff8c38, 18, 22, 1.8);
        pl.position.set(tx, 3.8, tz);
        this.scene.add(pl);
        this.torchLights.push({ light: pl, phase: i * 1.7 });
      }
    }
    this.scene.add(pillarInst);

    // North Crimson Boss Throne
    const throneMat = new THREE.MeshStandardMaterial({ color: 0x3b181d, roughness: 0.65, metalness: 0.25 });
    const throne = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.6, 2.4), throneMat);
    throne.position.set(0, 1.8, -18.2);
    this.scene.add(throne);

    // South Massive Bronze Doors
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x4b3b28, roughness: 0.45, metalness: 0.72 });
    const door = new THREE.Mesh(new THREE.BoxGeometry(5.6, 7.8, 0.5), doorMat);
    door.position.set(0, 3.9, 20.6);
    this.scene.add(door);

    // Floor 2 Azure Teleport Gate (materializes upon defeating Illfang!)
    this.portalGroup = new THREE.Group();
    this.portalGroup.position.set(0, 2.8, -14.0);
    this.portalGroup.visible = false;
    const portalRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.3, 0.14, 12, 48),
      new THREE.MeshStandardMaterial({ color: 0x5ce1ff, emissive: 0x38bdf8, emissiveIntensity: 2.2 })
    );
    const portalCore = new THREE.Mesh(
      new THREE.CircleGeometry(2.15, 36),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    this.portalLight = new THREE.PointLight(0x5ce1ff, 22, 16, 1.6);
    this.portalGroup.add(portalRing, portalCore, this.portalLight);
    this.scene.add(this.portalGroup);

    // Floating Torch Embers
    const eCount = 90;
    const ePos = new Float32Array(eCount * 3);
    for (let i = 0; i < eCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 4 + Math.random() * 16;
      ePos[i * 3] = Math.cos(a) * r;
      ePos[i * 3 + 1] = Math.random() * 10;
      ePos[i * 3 + 2] = Math.sin(a) * r;
    }
    this.arenaEmbers = new THREE.Points(
      new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(ePos, 3)),
      new THREE.PointsMaterial({ map: torchGlowTex, size: 0.22, transparent: true, opacity: 0.72, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    this.scene.add(this.arenaEmbers);
  }

  _initEntities() {
    // Player
    this.playerRig = buildHeroRig(0x181a20, 0xc9a96e, WEAPONS[this.weaponKey]);
    this.scene.add(this.playerRig.root);
    this.player = {
      x: 0, z: 10.5, yaw: Math.PI,
      hp: 1000, hpMax: 1000,
      crystals: 3,
      action: 'idle', // idle | attack | skill | recovery | dodge | parry | heal
      timer: 0,
      comboStep: 0,
      hitApplied: false,
      invuln: 0,
      parryWindow: 0,
      switchCooldown: 0
    };

    // AI Rapier Ally (responds to Q -> SWITCH!)
    this.allyRig = buildHeroRig(0x8e1e2d, 0xf3efe6, WEAPONS.rapier);
    this.scene.add(this.allyRig.root);
    this.ally = {
      x: -3.2, z: 10.8, yaw: Math.PI,
      aggroTimer: 0,
      attackCd: 0,
      dashTimer: 0
    };

    // Floor 1 Boss: Illfang the Kobold Lord (4 HP Bars = 4000 HP)
    this.bossRig = buildIllfangRig();
    this.scene.add(this.bossRig.root);
    this.boss = {
      x: 0, z: -8.5, yaw: 0,
      hp: 4000, hpMax: 4000,
      phase: 1,
      state: 'idle', // idle | stalk | windup | strike | recover | stagger | dead
      attackType: 'cleave',
      timer: 1.1,
      hitApplied: false,
      target: 'player'
    };

    // Ground Telegraph Danger Ring under Boss
    this.telegraphRing = new THREE.Mesh(
      new THREE.RingGeometry(0.4, 4.8, 36),
      new THREE.MeshBasicMaterial({ color: 0xd94b5f, transparent: true, opacity: 0.0, side: THREE.DoubleSide })
    );
    this.telegraphRing.rotation.x = -Math.PI / 2;
    this.telegraphRing.position.y = 0.04;
    this.scene.add(this.telegraphRing);

    // Healing Aura Cylinder around Player
    this.healAura = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.15, 2.4, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    this.scene.add(this.healAura);
  }

  _initVfxPools() {
    // Sword Skill Ribbon Trail Mesh (dynamic vertex strip)
    const maxSeg = 18;
    this.maxTrailSeg = maxSeg;
    const positions = new Float32Array(maxSeg * 2 * 3);
    const indices = [];
    for (let i = 0; i < maxSeg - 1; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
    this.trailGeo = new THREE.BufferGeometry();
    this.trailGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.trailGeo.setIndex(indices);
    this.trailMat = new THREE.MeshBasicMaterial({
      color: 0x5ce1ff,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.trailMesh = new THREE.Mesh(this.trailGeo, this.trailMat);
    this.trailMesh.frustumCulled = false;
    this.scene.add(this.trailMesh);
  }

  async _tryLoadCustomGlbs(onlySlot = null) {
    try {
      if (!this._modelManifest) {
        const res = await fetch('./models/manifest.json', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        this._modelManifest = new Set(Array.isArray(data.enabled) ? data.enabled : []);
      }
    } catch {
      return;
    }

    const trySwap = (filename, targetRoot, fallbackBody, targetHeight) => {
      if (!this._modelManifest || !this._modelManifest.has(filename)) return;
      this.gltfLoader.load(
        `./models/${filename}`,
        (gltf) => {
          const model = gltf.scene;
          const box = new THREE.Box3().setFromObject(model);
          const size = new THREE.Vector3();
          box.getSize(size);
          if (size.y > 0.01) {
            const scale = targetHeight / size.y;
            model.scale.setScalar(scale);
            model.position.y = -box.min.y * scale;
          }
          model.traverse(n => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
          fallbackBody.visible = false;
          targetRoot.add(model);
          console.log(`[Floor 001] Loaded custom Tripo3D model: ${filename}`);
        },
        undefined,
        () => { /* Fallback to procedural PBR rig */ }
      );
    };

    if (!onlySlot || onlySlot === 'player') {
      trySwap('player_swordsman.glb', this.playerRig.root, this.playerRig.body, 1.72);
    }
    if (!onlySlot || onlySlot === 'ally') {
      trySwap('ally_rapier_fencer.glb', this.allyRig.root, this.allyRig.body, 1.62);
    }
    if (!onlySlot || onlySlot === 'boss') {
      trySwap('boss_illfang.glb', this.bossRig.root, this.bossRig.body, 2.65);
    }
  }

  setWeapon(key) {
    if (!WEAPONS[key]) return;
    this.weaponKey = key;
    const spec = WEAPONS[key];
    // Rebuild player rig cleanly with selected weapon silhouette
    this.scene.remove(this.playerRig.root);
    this.playerRig = buildHeroRig(0x181a20, 0xc9a96e, spec);
    this.playerRig.root.position.set(this.player.x, 0, this.player.z);
    this.playerRig.root.rotation.y = this.player.yaw;
    this.scene.add(this.playerRig.root);
    this.trailMat.color.setHex(spec.trailHex);
    this._tryLoadCustomGlbs('player');
  }

  setMuted(flag) {
    this.audio.setMuted(!!flag);
  }

  setIronman(flag) {
    this.ironman = !!flag;
  }

  startFight() {
    this.audio.init();
    this.audio.setPhase(1);
    this.audio.startBgm();

    this.state = 'playing';
    this.elapsedFight = 0;
    this.parryCount = 0;
    this.switchCount = 0;
    this.hitstopTimer = 0;
    this.shakeAmp = 0;
    this.portalGroup.visible = false;

    // Reset player
    Object.assign(this.player, {
      x: 0, z: 10.5, yaw: Math.PI,
      hp: 1000, hpMax: 1000, crystals: 3,
      action: 'idle', timer: 0, comboStep: 0,
      hitApplied: false, invuln: 0, parryWindow: 0, switchCooldown: 0
    });
    // Reset ally
    Object.assign(this.ally, { x: -3.2, z: 10.8, yaw: Math.PI, aggroTimer: 0, attackCd: 0.8, dashTimer: 0 });
    // Reset Boss
    this.bossRig.root.visible = true;
    this.bossRig.axeGroup.visible = true;
    this.bossRig.shield.visible = true;
    this.bossRig.nodachiGroup.visible = false;
    Object.assign(this.boss, {
      x: 0, z: -8.5, yaw: 0,
      hp: 4000, hpMax: 4000, phase: 1,
      state: 'stalk', timer: 1.0, hitApplied: false, target: 'player'
    });

    this.hud.onStart();
    this.hud.showBanner('LINK START · 第 1 層守層 BOSS 戰開始', '狗頭人領主・伊爾方（HP 條 ×4）');
  }

  _bindInputs() {
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      this.keys[code] = true;
      if (this.state !== 'playing') return;
      if (code === 'Space') { e.preventDefault(); this._queueAction('dodge'); }
      if (code === 'KeyE') { this._queueAction('skill'); }
      if (code === 'KeyQ') { this._triggerSwitch(); }
      if (code === 'KeyF') { this._triggerHeal(); }
      if (code === 'Tab') { e.preventDefault(); this.lockOn = !this.lockOn; this.hud.setLockOn(this.lockOn); }
    });
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.state !== 'playing') return;
      if (e.button === 0) this._queueAction('attack');
      if (e.button === 2) this._queueAction('parry');
    });
  }

  _queueAction(action) {
    // 120ms Souls-like Input Buffer!
    this.inputBuffer = { action, expires: performance.now() + 140 };
  }

  _consumeBuffer() {
    if (!this.inputBuffer) return;
    if (performance.now() > this.inputBuffer.expires) {
      this.inputBuffer = null;
      return;
    }
    const act = this.inputBuffer.action;
    if (this.player.action === 'idle') {
      this.inputBuffer = null;
      this._startPlayerAction(act);
    }
  }

  _startPlayerAction(act) {
    const spec = WEAPONS[this.weaponKey];
    if (act === 'attack') {
      this.player.action = 'attack';
      this.player.timer = 0.34;
      this.player.comboStep = (this.player.comboStep + 1) % 3;
      this.player.hitApplied = false;
      this._faceBoss(this.player);
      this.audio.playSlash(false);
    } else if (act === 'skill') {
      this.player.action = 'skill';
      this.player.timer = 0.46;
      this.player.hitApplied = false;
      this._faceBoss(this.player);
      this.audio.playSkillCharge();
      this.audio.playSlash(true);
      this.hud.showCallout(spec.skillName, spec.trailCss);
    } else if (act === 'parry') {
      this.player.action = 'parry';
      this.player.timer = 0.38;
      this.player.parryWindow = 0.28;
      this._faceBoss(this.player);
    } else if (act === 'dodge') {
      this.player.action = 'dodge';
      this.player.timer = 0.38;
      this.player.invuln = 0.34;
      this._spawnSparks(this.player.x, 0.2, this.player.z, 0xc9a96e, 14, 3.2);
    }
  }

  _triggerSwitch() {
    if (this.player.switchCooldown > 0 || this.boss.state === 'dead') return;
    this.player.switchCooldown = 10.0;
    this.switchCount++;
    this.ally.aggroTimer = 5.8;
    this.ally.dashTimer = 0.35;
    this.boss.target = 'ally';
    this.audio.playSwitchCue();
    this.hud.showCallout('⚡ SWITCH! 隊友切入承接仇恨！', '#7dd3fc');
    // Spawn cyan Switch afterimage burst
    this._spawnSparks(this.ally.x, 1.1, this.ally.z, 0x5ce1ff, 28, 5.5);
  }

  _triggerHeal() {
    if (this.player.crystals <= 0 || this.player.hp >= this.player.hpMax) return;
    this.player.crystals--;
    this.player.hp = Math.min(this.player.hpMax, this.player.hp + Math.round(this.player.hpMax * 0.38));
    this.healAura.material.opacity = 0.85;
    this.audio.playCrystalHeal();
    this.hud.showCallout('💎 HEAL! 回復結晶碎裂 (+38% HP)', '#34d399');
    this._spawnSparks(this.player.x, 0.8, this.player.z, 0x34d399, 36, 4.5);
  }

  _faceBoss(ent) {
    ent.yaw = Math.atan2(this.boss.x - ent.x, this.boss.z - ent.z);
  }

  _spawnSparks(x, y, z, hex, count = 24, speed = 7) {
    const geo = new THREE.BoxGeometry(0.06, 0.06, 0.24);
    const mat = new THREE.MeshBasicMaterial({ color: hex });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.4 + Math.random() * 0.9);
      const vy = 2.0 + Math.random() * 5.2;
      this.scene.add(m);
      this.sparks.push({ mesh: m, vx: Math.cos(a) * sp, vy, vz: Math.sin(a) * sp, life: 0.45 + Math.random() * 0.35 });
    }
  }

  _spawnShockwave(x, z, hex, maxR = 9.5) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.4, 0.95, 36),
      new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.08, z);
    this.scene.add(ring);
    this.shockwaves.push({ mesh: ring, r: 1, maxR, hitPlayer: false });
  }

  _spawnPolygonShatter(x, z) {
    const shardGeo = new THREE.TetrahedronGeometry(0.22, 0);
    for (let i = 0; i < 180; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xffffff : (i % 3 === 1 ? 0x5ce1ff : 0xf2dcac),
        transparent: true,
        opacity: 0.95
      });
      const m = new THREE.Mesh(shardGeo, mat);
      m.position.set(x + (Math.random() - 0.5) * 1.8, 0.4 + Math.random() * 2.4, z + (Math.random() - 0.5) * 1.8);
      this.scene.add(m);
      this.shatterShards.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 4.2,
        vy: 1.5 + Math.random() * 4.5,
        vz: (Math.random() - 0.5) * 4.2,
        life: 2.2 + Math.random() * 1.4
      });
    }
  }

  _triggerPhase2() {
    this.boss.phase = 2;
    this.boss.state = 'recover';
    this.boss.timer = 1.4;
    this.hitstopTimer = 0.25;
    this.shakeAmp = 0.55;
    this.audio.playPhase2Unsheathe();
    this.audio.setPhase(2);

    // Visually hurl away Bone Axe & Round Shield and unsheathe gleaming curved Nodachi!
    this.bossRig.axeGroup.visible = false;
    this.bossRig.shield.visible = false;
    this.bossRig.nodachiGroup.visible = true;

    const discardedAxe = this.bossRig.axeGroup.clone();
    discardedAxe.visible = true;
    discardedAxe.position.set(this.boss.x, 1.8, this.boss.z);
    this.scene.add(discardedAxe);
    this.thrownProps.push({ mesh: discardedAxe, vx: 6.5, vy: 5.5, vz: 2.0, life: 2.5 });

    const discardedShield = this.bossRig.shield.clone();
    discardedShield.visible = true;
    discardedShield.position.set(this.boss.x, 1.6, this.boss.z);
    this.scene.add(discardedShield);
    this.thrownProps.push({ mesh: discardedShield, vx: -6.2, vy: 4.8, vz: -1.5, life: 2.5 });

    this._spawnSparks(this.boss.x, 1.8, this.boss.z, 0xd94b5f, 75, 9.0);
    this.hud.showBanner('⚠️ PHASE 2 · 情報差殺機！', '伊爾方拋棄骨斧與圓盾，拔出雙手野太刀！');
  }

  _damageBoss(amount, isSkill = false) {
    if (this.boss.state === 'dead') return;
    const mult = this.boss.state === 'stagger' ? 1.75 : 1.0;
    const dmg = Math.round(amount * mult);
    this.boss.hp = Math.max(0, this.boss.hp - dmg);
    this.audio.playHit(isSkill || mult > 1);
    this._spawnSparks(this.boss.x, 1.5, this.boss.z, isSkill ? WEAPONS[this.weaponKey].trailHex : 0xffd166, isSkill ? 34 : 16, 7.5);
    this.hitstopTimer = isSkill ? 0.065 : 0.032;
    this.shakeAmp = isSkill ? 0.28 : 0.12;

    if (this.boss.phase === 1 && this.boss.hp > 0 && this.boss.hp <= this.boss.hpMax * 0.25) {
      this._triggerPhase2();
      return;
    }

    if (this.boss.hp <= 0) {
      this.boss.state = 'dead';
      this.state = 'victory';
      this.bossRig.root.visible = false;
      this.telegraphRing.material.opacity = 0;
      this.audio.stopBgm();
      this.audio.playPolygonShatter();
      setTimeout(() => this.audio.playVictoryChord(), 380);
      this._spawnPolygonShatter(this.boss.x, this.boss.z);
      this.portalGroup.visible = true;

      const rank = (this.elapsedFight < 75 && this.parryCount >= 2) ? 'S' : (this.elapsedFight < 120 ? 'A' : 'B');
      setTimeout(() => {
        this.hud.onVictory({
          timeSec: this.elapsedFight,
          parries: this.parryCount,
          switches: this.switchCount,
          rank
        });
      }, 1500);
    }
  }

  _damagePlayer(amount) {
    if (this.player.invuln > 0 || this.state !== 'playing') return;

    // Precise Parry Check -> 55ms Hitstop + 140 Sparks + Metal Clang + Boss Stagger!!
    if (this.player.parryWindow > 0) {
      this.parryCount++;
      this.player.parryWindow = 0;
      this.player.invuln = 0.5;
      this.hitstopTimer = 0.068;
      this.shakeAmp = 0.36;
      this.boss.state = 'stagger';
      this.boss.timer = 2.1;
      this.audio.playParryClang();
      this._spawnSparks(this.player.x, 1.35, this.player.z, 0xfff3c4, 95, 11.5);
      this.hud.showCallout('⚡ PERFECT PARRY! 完美彈反（Boss 硬直 1.75x 增傷！）', '#fde68a');
      return;
    }

    this.player.hp = Math.max(0, this.player.hp - amount);
    this.player.invuln = 0.55;
    this.shakeAmp = 0.42;
    this.audio.playHit(true);
    this._spawnSparks(this.player.x, 1.2, this.player.z, 0xd94b5f, 24, 6.0);

    if (this.player.hp <= 0) {
      this.state = 'defeat';
      this.audio.stopBgm();
      this.audio.playPolygonShatter();
      this._spawnPolygonShatter(this.player.x, this.player.z);
      this.hud.onDefeat(this.ironman);
    }
  }

  _constrainToArena(ent, r = 0.5) {
    const dist = Math.hypot(ent.x, ent.z);
    const maxR = this.arenaRadius - r;
    if (dist > maxR) {
      ent.x = (ent.x / dist) * maxR;
      ent.z = (ent.z / dist) * maxR;
    }
    for (const p of this.pillars) {
      const dx = ent.x - p.x;
      const dz = ent.z - p.z;
      const d = Math.hypot(dx, dz);
      const minD = p.r + r;
      if (d < minD && d > 0.001) {
        ent.x = p.x + (dx / d) * minD;
        ent.z = p.z + (dz / d) * minD;
      }
    }
  }

  _updatePlayer(dt) {
    const p = this.player;
    const spec = WEAPONS[this.weaponKey];
    if (p.invuln > 0) p.invuln -= dt;
    if (p.parryWindow > 0) p.parryWindow -= dt;
    if (p.switchCooldown > 0) p.switchCooldown -= dt;

    this._consumeBuffer();

    // Camera-relative WASD input vector
    let mx = 0, mz = 0;
    if (this.keys.KeyW || this.keys.ArrowUp) mz -= 1;
    if (this.keys.KeyS || this.keys.ArrowDown) mz += 1;
    if (this.keys.KeyA || this.keys.ArrowLeft) mx -= 1;
    if (this.keys.KeyD || this.keys.ArrowRight) mx += 1;
    const mag = Math.hypot(mx, mz);

    const camFwd = new THREE.Vector3();
    this.camera.getWorldDirection(camFwd);
    camFwd.y = 0;
    camFwd.normalize();
    const camRight = new THREE.Vector3(-camFwd.z, 0, camFwd.x);

    if (p.action === 'idle') {
      if (mag > 0.01) {
        mx /= mag; mz /= mag;
        const wx = camRight.x * mx + camFwd.x * (-mz);
        const wz = camRight.z * mx + camFwd.z * (-mz);
        const speed = 7.4;
        p.x += wx * speed * dt;
        p.z += wz * speed * dt;
        p.yaw = Math.atan2(wx, wz);
      } else if (this.lockOn) {
        this._faceBoss(p);
      }
      this.playerRig.armPivot.rotation.set(0, 0, 0);
      this.playerRig.bladeMat.emissive.setHex(0x000000);
      this.playerRig.bladeMat.emissiveIntensity = 0;
    } else {
      p.timer -= dt;
      if (p.action === 'dodge') {
        const speed = 13.8;
        p.x += Math.sin(p.yaw) * speed * dt;
        p.z += Math.cos(p.yaw) * speed * dt;
        this.playerRig.body.rotation.x = 0.55;
      } else if (p.action === 'attack') {
        const prog = 1 - Math.max(0, p.timer / 0.34);
        const swing = -1.6 + prog * 3.2;
        this.playerRig.armPivot.rotation.set(-0.6, p.comboStep % 2 === 0 ? swing : -swing, 0.3);
        this.playerRig.bladeMat.emissive.setHex(spec.trailHex);
        this.playerRig.bladeMat.emissiveIntensity = 0.8;
        p.x += Math.sin(p.yaw) * 3.2 * dt;
        p.z += Math.cos(p.yaw) * 3.2 * dt;
        if (!p.hitApplied && prog > 0.42) {
          p.hitApplied = true;
          if (Math.hypot(this.boss.x - p.x, this.boss.z - p.z) <= spec.range + 1.1) {
            this._damageBoss(spec.lightDmg, false);
          }
        }
      } else if (p.action === 'skill') {
        const prog = 1 - Math.max(0, p.timer / 0.46);
        this.playerRig.armPivot.rotation.set(-0.9 + Math.sin(prog * Math.PI * 3) * 0.8, -2.2 + prog * 4.6, 0.4);
        this.playerRig.bladeMat.emissive.setHex(spec.trailHex);
        this.playerRig.bladeMat.emissiveIntensity = 2.6;
        p.x += Math.sin(p.yaw) * 8.2 * dt;
        p.z += Math.cos(p.yaw) * 8.2 * dt;
        if (!p.hitApplied && prog > 0.45) {
          p.hitApplied = true;
          if (Math.hypot(this.boss.x - p.x, this.boss.z - p.z) <= spec.range + 1.6) {
            this._damageBoss(spec.skillDmg, true);
          }
        }
      } else if (p.action === 'parry') {
        this.playerRig.armPivot.rotation.set(-1.1, -0.7, 0.85);
        this.playerRig.bladeMat.emissive.setHex(0xfde68a);
        this.playerRig.bladeMat.emissiveIntensity = p.parryWindow > 0 ? 1.8 : 0.2;
      } else if (p.action === 'recovery') {
        // Authentic SAO Post-Motion Delay!
        this.playerRig.armPivot.rotation.set(0.3, 0.4, 0);
        this.playerRig.bladeMat.emissiveIntensity = 0.15;
      }

      if (p.timer <= 0) {
        this.playerRig.body.rotation.x = 0;
        if (p.action === 'skill') {
          p.action = 'recovery';
          p.timer = spec.recovery;
        } else {
          p.action = 'idle';
        }
      }
    }

    this._constrainToArena(p, 0.55);
    this.playerRig.root.position.set(p.x, 0, p.z);
    this.playerRig.root.rotation.y = p.yaw;
    this.playerRig.cape.rotation.x = 0.18 + (mag > 0 ? 0.35 : 0.05) + Math.sin(this.elapsedFight * 5.2) * 0.06;

    // Record Sword Skill Ribbon Trail during attack & skill
    if (p.action === 'attack' || p.action === 'skill') {
      const tip = new THREE.Vector3();
      const base = new THREE.Vector3();
      this.playerRig.bladeTip.getWorldPosition(tip);
      this.playerRig.bladeBase.getWorldPosition(base);
      this.trailPoints.unshift({ tip, base });
      if (this.trailPoints.length > this.maxTrailSeg) this.trailPoints.pop();
    } else if (this.trailPoints.length > 0) {
      this.trailPoints.pop();
    }
    this._updateTrailMesh();
  }

  _updateTrailMesh() {
    const pos = this.trailGeo.attributes.position.array;
    const n = this.trailPoints.length;
    if (n < 2) {
      this.trailMesh.visible = false;
      return;
    }
    this.trailMesh.visible = true;
    for (let i = 0; i < this.maxTrailSeg; i++) {
      const pt = this.trailPoints[Math.min(i, n - 1)];
      const idx = i * 6;
      pos[idx] = pt.tip.x; pos[idx + 1] = pt.tip.y; pos[idx + 2] = pt.tip.z;
      pos[idx + 3] = pt.base.x; pos[idx + 4] = pt.base.y; pos[idx + 5] = pt.base.z;
    }
    this.trailGeo.attributes.position.needsUpdate = true;
  }

  _updateAlly(dt) {
    const a = this.ally;
    if (this.boss.state === 'dead') return;
    if (a.aggroTimer > 0) {
      a.aggroTimer -= dt;
      if (a.aggroTimer <= 0) this.boss.target = 'player';
    }
    if (a.attackCd > 0) a.attackCd -= dt;

    // Orbit flank or rush Boss aggressively during Switch!
    const dx = this.boss.x - a.x;
    const dz = this.boss.z - a.z;
    const dist = Math.hypot(dx, dz);
    const desired = a.aggroTimer > 0 ? 2.5 : 5.2;
    const speed = a.aggroTimer > 0 ? 11.5 : 6.2;

    if (dist > desired + 0.4) {
      a.x += (dx / dist) * speed * dt;
      a.z += (dz / dist) * speed * dt;
    } else if (dist < desired - 0.5) {
      a.x -= (dx / dist) * 4.0 * dt;
      a.z -= (dz / dist) * 4.0 * dt;
    } else {
      // Strafe around flank
      a.x += (-dz / dist) * 3.2 * dt;
      a.z += (dx / dist) * 3.2 * dt;
    }
    a.yaw = Math.atan2(dx, dz);
    this._constrainToArena(a, 0.5);
    this.allyRig.root.position.set(a.x, 0, a.z);
    this.allyRig.root.rotation.y = a.yaw;

    if (dist < 3.6 && a.attackCd <= 0) {
      a.attackCd = a.aggroTimer > 0 ? 1.15 : 2.3;
      this.allyRig.armPivot.rotation.set(-0.9, 0.2, 0);
      this._spawnSparks(this.boss.x, 1.4, this.boss.z, 0xffb4c6, 10, 5.0);
      this.boss.hp = Math.max(1, this.boss.hp - (a.aggroTimer > 0 ? 55 : 28));
    } else {
      this.allyRig.armPivot.rotation.x *= 0.88;
    }
  }

  _updateBoss(dt) {
    const b = this.boss;
    if (b.state === 'dead') return;

    const tgt = b.target === 'ally' ? this.ally : this.player;
    const dx = tgt.x - b.x;
    const dz = tgt.z - b.z;
    const dist = Math.hypot(dx, dz);

    b.timer -= dt;

    if (b.state === 'stagger') {
      this.bossRig.body.rotation.x = 0.28;
      this.bossRig.rightArm.rotation.set(0.4, 0.8, 0.5);
      this.telegraphRing.material.opacity = 0;
      if (b.timer <= 0) {
        this.bossRig.body.rotation.x = 0;
        b.state = 'stalk';
        b.timer = 0.7;
      }
    } else if (b.state === 'stalk') {
      this.telegraphRing.material.opacity = 0;
      b.yaw = Math.atan2(dx, dz);
      const speed = b.phase === 2 ? 6.2 : 4.3;
      if (dist > 3.6) {
        b.x += (dx / dist) * speed * dt;
        b.z += (dz / dist) * speed * dt;
      }
      this.bossRig.rightArm.rotation.set(Math.sin(this.elapsedFight * 4) * 0.15, 0, 0);
      if (dist < (b.phase === 2 ? 6.2 : 5.0) || b.timer <= 0) {
        b.state = 'windup';
        const r = Math.random();
        b.attackType = r < 0.55 ? 'cleave' : (r < 0.82 ? 'charge' : 'slam');
        b.timer = b.phase === 2 ? 0.76 : 0.92; // >= 0.75s fair readable telegraph!
        b.hitApplied = false;
      }
    } else if (b.state === 'windup') {
      b.yaw = Math.atan2(dx, dz);
      // Crimson Telegraph Warning Glow + Ground Danger Ring!
      this.bossRig.rightArm.rotation.set(-2.0, -0.7, 0.2);
      this.telegraphRing.position.set(b.x, 0.05, b.z);
      this.telegraphRing.scale.setScalar(b.attackType === 'slam' ? 1.45 : 1.0);
      this.telegraphRing.material.opacity = 0.35 + Math.sin(this.elapsedFight * 24) * 0.2;
      if (b.timer <= 0) {
        b.state = 'strike';
        b.timer = 0.36;
        this.audio.playSlash(true);
      }
    } else if (b.state === 'strike') {
      this.telegraphRing.material.opacity = 0.0;
      const prog = 1 - Math.max(0, b.timer / 0.36);
      this.bossRig.rightArm.rotation.set(-2.0 + prog * 3.4, -0.7 + prog * 1.9, 0.2);
      if (b.attackType === 'charge') {
        b.x += Math.sin(b.yaw) * (b.phase === 2 ? 15.5 : 12.0) * dt;
        b.z += Math.cos(b.yaw) * (b.phase === 2 ? 15.5 : 12.0) * dt;
      }
      if (!b.hitApplied && prog > 0.38) {
        b.hitApplied = true;
        if (b.attackType === 'slam') {
          this._spawnShockwave(b.x, b.z, 0xd94b5f, 10.5);
          this.shakeAmp = 0.35;
        }
        const pDist = Math.hypot(this.player.x - b.x, this.player.z - b.z);
        const reach = b.phase === 2 ? 5.2 : 4.5;
        if (pDist <= reach) {
          this._damagePlayer(b.phase === 2 ? 230 : 175);
        }
      }
      if (b.timer <= 0) {
        b.state = 'recover';
        b.timer = b.phase === 2 ? 0.65 : 1.05;
      }
    } else if (b.state === 'recover') {
      this.bossRig.rightArm.rotation.x *= 0.9;
      if (b.timer <= 0) {
        b.state = 'stalk';
        b.timer = 1.1;
      }
    }

    this._constrainToArena(b, 1.0);
    this.bossRig.root.position.set(b.x, 0, b.z);
    this.bossRig.root.rotation.y = b.yaw;
  }

  _updateVfx(dt, t) {
    // Flickering torches
    for (const ts of this.torchSprites) {
      const s = 1.0 + Math.sin(t * 11 + ts.phase) * 0.14;
      ts.sprite.scale.set(1.5 * s, 2.0 * s, 1);
    }
    for (const tl of this.torchLights) {
      tl.light.intensity = 16 + Math.sin(t * 9 + tl.phase) * 3.5;
    }

    // Rising arena embers
    const ePos = this.arenaEmbers.geometry.attributes.position;
    for (let i = 0; i < ePos.count; i++) {
      let y = ePos.getY(i) + 0.65 * dt;
      if (y > 11) y = 0.2;
      ePos.setY(i, y);
    }
    ePos.needsUpdate = true;

    // Heal aura fade
    if (this.healAura.material.opacity > 0) {
      this.healAura.position.set(this.player.x, 1.2, this.player.z);
      this.healAura.rotation.y += dt * 4.5;
      this.healAura.material.opacity = Math.max(0, this.healAura.material.opacity - dt * 1.1);
    }

    // Portal rotation
    if (this.portalGroup.visible) {
      this.portalGroup.rotation.z += dt * 1.2;
    }

    // Physics sparks (with floor bounce!)
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      s.vy -= 14.5 * dt;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      if (s.mesh.position.y < 0.05) {
        s.mesh.position.y = 0.05;
        s.vy *= -0.42;
        s.vx *= 0.72;
        s.vz *= 0.72;
      }
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        this.sparks.splice(i, 1);
      }
    }

    // Thrown Boss Axe & Shield in Phase 2 transition
    for (let i = this.thrownProps.length - 1; i >= 0; i--) {
      const tp = this.thrownProps[i];
      tp.life -= dt;
      tp.vy -= 12 * dt;
      tp.mesh.position.x += tp.vx * dt;
      tp.mesh.position.y = Math.max(0.2, tp.mesh.position.y + tp.vy * dt);
      tp.mesh.position.z += tp.vz * dt;
      tp.mesh.rotation.x += dt * 6;
      tp.mesh.rotation.z += dt * 4;
      if (tp.life <= 0) {
        this.scene.remove(tp.mesh);
        this.thrownProps.splice(i, 1);
      }
    }

    // Expanding ground shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.r += dt * 12.5;
      sw.mesh.scale.setScalar(sw.r);
      sw.mesh.material.opacity = Math.max(0, 1 - sw.r / sw.maxR);
      if (!sw.hitPlayer) {
        const pd = Math.hypot(this.player.x - sw.mesh.position.x, this.player.z - sw.mesh.position.z);
        if (Math.abs(pd - sw.r) < 1.1) {
          sw.hitPlayer = true;
          this._damagePlayer(150);
        }
      }
      if (sw.r >= sw.maxR) {
        this.scene.remove(sw.mesh);
        this.shockwaves.splice(i, 1);
      }
    }

    // SAO Polygon Shatter Shards
    for (let i = this.shatterShards.length - 1; i >= 0; i--) {
      const sh = this.shatterShards[i];
      sh.life -= dt;
      sh.mesh.position.x += sh.vx * dt;
      sh.mesh.position.y += sh.vy * dt;
      sh.mesh.position.z += sh.vz * dt;
      sh.mesh.rotation.x += dt * 4.5;
      sh.mesh.rotation.y += dt * 3.2;
      sh.mesh.material.opacity = Math.min(1, sh.life * 0.7);
      if (sh.life <= 0) {
        this.scene.remove(sh.mesh);
        this.shatterShards.splice(i, 1);
      }
    }
  }

  _updateCamera(dt, t) {
    if (this.state === 'menu') {
      const a = t * 0.18;
      this.camera.position.set(Math.sin(a) * 14, 5.2, Math.cos(a) * 14);
      this.camera.lookAt(0, 2.0, -5);
      return;
    }

    // Dynamic Souls-like Over-the-Shoulder Lock-On Camera
    let desiredPos, desiredLook;
    if (this.lockOn && this.boss.state !== 'dead') {
      const dx = this.boss.x - this.player.x;
      const dz = this.boss.z - this.player.z;
      const dist = Math.max(1.0, Math.hypot(dx, dz));
      const nx = dx / dist, nz = dz / dist;
      const camBack = 7.4 + Math.min(3.5, dist * 0.14);
      desiredPos = new THREE.Vector3(this.player.x - nx * camBack + nz * 1.4, 4.1, this.player.z - nz * camBack - nx * 1.4);
      desiredLook = new THREE.Vector3(
        this.player.x * 0.35 + this.boss.x * 0.65,
        1.9,
        this.player.z * 0.35 + this.boss.z * 0.65
      );
    } else {
      desiredPos = new THREE.Vector3(this.player.x, 5.8, this.player.z + 9.8);
      desiredLook = new THREE.Vector3(this.player.x, 1.5, this.player.z - 4);
    }

    this.camera.position.lerp(desiredPos, Math.min(1, dt * 6.5));
    this.camLook.lerp(desiredLook, Math.min(1, dt * 8.0));

    // Micro screen shake on parries & impacts
    if (this.shakeAmp > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeAmp;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeAmp;
      this.shakeAmp *= Math.pow(0.05, dt);
    }
    this.camera.lookAt(this.camLook);
  }

  _loop() {
    requestAnimationFrame(() => this._loop());
    const rawDt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.getElapsedTime();

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= rawDt;
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.state === 'playing') {
      this.elapsedFight += rawDt;
      this._updatePlayer(rawDt);
      this._updateAlly(rawDt);
      this._updateBoss(rawDt);
    }

    this._updateVfx(rawDt, t);
    this._updateCamera(rawDt, t);
    this.hud.sync(this.player, this.boss, this.elapsedFight);
    this.renderer.render(this.scene, this.camera);
  }
}
