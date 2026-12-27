// SAO 100 Floors — Floor 005 Shared Procedural Textures, Constants & 3D Teleport Circle
// Reused by both index.html (world.js) and labyrinth.html (labyrinth.js).

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export function createPrng(seedInit = 5005) {
  let s = seedInit;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

// Shared cross-page geometry/coordinate constants (immutable gameplay specs)
export const TELEPORT_CIRCLE_SPEC = {
  interactRadius: 4.0,
  cooldownSec: 1.0,
  overworld: { x: 48.0, z: -417.0 },
  overworldReturn: { x: 46.8, z: -414.2, yaw: Math.PI, pitch: 0.02 },
  maze: { x: 500.0, z: -53.2 },
  mazeArrival: { x: 500.0, z: -56.5, yaw: 0, pitch: 0.02 },
};

export const MAZE_SPEC = {
  xThreshold: 300,
  centerX: 500,
  centerZ: -60,
  halfW: 8,
  halfD: 8,
};

export const MAZE_GRID_SPEC = {
  cols: 7,
  rows: 26,
  pitch: 7.5,
  wallT: 1.5,
  corrW: 6.0,
  originX: 477.5, // col 0 center (col 3 = 500.0)
  originZ: -72.5, // row 0 center (row 25 = -260.0)
  wallH: 6.2,
};

export const BOSS_ROOM_SPEC = {
  minX: 483,
  maxX: 517,
  minZ: -302,
  maxZ: -272,
  doorZ: -270.0,
  alcoveMinX: 494,
  alcoveMaxX: 506,
  alcoveMinZ: -310,
  alcoveMaxZ: -302,
};

// ─── Procedural Canvas Textures (zero external large image assets) ────────────
export function makeTexture(w, h, paint, repeat = [1, 1], srgb = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  paint(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function limeWallTexture() {
  const rand = createPrng(5113);
  return makeTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#ddd9ce';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) {
      g.strokeStyle = 'rgba(145,140,128,0.35)';
      g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
      const shift = ((y / 32) % 2) * 32;
      for (let x = shift; x < w; x += 64) {
        g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke();
      }
    }
    for (let i = 0; i < 1600; i++) {
      const v = 208 + Math.floor(rand() * 44);
      g.fillStyle = `rgba(${v},${v - 3},${v - 9},0.28)`;
      g.fillRect(rand() * w, rand() * h, 2, 2);
    }
  }, [18, 2]);
}

export function dampRuinGroundTexture() {
  const r = createPrng(5201);
  return makeTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#23373b';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 180; i++) {
      const m = r();
      g.fillStyle = m < 0.55
        ? `rgba(${28 + r() * 22},${52 + r() * 26},${56 + r() * 26},0.34)`
        : `rgba(${26 + r() * 22},${76 + r() * 38},${70 + r() * 32},0.28)`;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 14 + r() * 36, 10 + r() * 24, r() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 4200; i++) {
      const t = r();
      g.fillStyle = t < 0.55
        ? `rgba(${34 + r() * 26},${54 + r() * 28},${58 + r() * 28},0.52)`
        : t < 0.86
          ? `rgba(${26 + r() * 24},${82 + r() * 44},${76 + r() * 38},0.42)`
          : `rgba(${64 + r() * 42},${192 + r() * 52},${176 + r() * 48},0.26)`;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 1.5 + r() * 7, 1 + r() * 4, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = 'rgba(82, 228, 204, 0.34)';
    g.lineWidth = 1.5;
    for (let i = 0; i < 56; i++) {
      let x = r() * w, y = r() * h;
      g.beginPath();
      g.moveTo(x, y);
      for (let st = 0; st < 6; st++) {
        x += (r() - 0.5) * 44;
        y += (r() - 0.5) * 44;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    g.strokeStyle = 'rgba(104, 240, 218, 0.18)';
    g.lineWidth = 0.9;
    for (let i = 0; i < 40; i++) {
      let x = r() * w, y = r() * h;
      g.beginPath();
      g.moveTo(x, y);
      for (let st = 0; st < 5; st++) {
        x += (r() - 0.5) * 32;
        y += (r() - 0.5) * 32;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  }, [28, 32]);
}

export function flagstoneTexture(repeat = [1, 1]) {
  const r = createPrng(5521);
  return makeTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#5c7276';
    g.fillRect(0, 0, w, h);

    const bevel = g.createRadialGradient(w * 0.5, h * 0.5, w * 0.12, w * 0.5, h * 0.5, w * 0.68);
    bevel.addColorStop(0, 'rgba(130, 156, 158, 0.34)');
    bevel.addColorStop(0.68, 'rgba(84, 108, 112, 0.08)');
    bevel.addColorStop(1, 'rgba(34, 50, 54, 0.52)');
    g.fillStyle = bevel;
    g.fillRect(0, 0, w, h);

    for (let i = 0; i < 1400; i++) {
      const t = r();
      const v = 72 + Math.floor(r() * 54);
      g.fillStyle = t < 0.78
        ? `rgba(${v},${v + 16},${v + 20},0.30)`
        : `rgba(${48 + r() * 34},${148 + r() * 52},${136 + r() * 44},0.22)`;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 1.5 + r() * 7, 1 + r() * 4.5, r() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }

    g.strokeStyle = 'rgba(28, 44, 48, 0.34)';
    g.lineWidth = 1.1;
    for (let i = 0; i < 5; i++) {
      let x = w * (0.12 + r() * 0.76), y = h * (0.12 + r() * 0.76);
      let a = r() * Math.PI * 2;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        a += (r() - 0.5) * 0.55;
        const step = 12 + r() * 18;
        x += Math.cos(a) * step;
        y += Math.sin(a) * step;
        g.lineTo(x, y);
      }
      g.stroke();
    }

    for (let i = 0; i < 36; i++) {
      const edge = r() < 0.5;
      const mx = edge ? (r() < 0.5 ? r() * 26 : w - r() * 26) : r() * w;
      const my = edge ? r() * h : (r() < 0.5 ? r() * 26 : h - r() * 26);
      g.fillStyle = `rgba(62, 190, 170, ${(0.12 + r() * 0.16).toFixed(3)})`;
      g.beginPath();
      g.arc(mx, my, 4 + r() * 14, 0, Math.PI * 2);
      g.fill();
    }

    g.strokeStyle = 'rgba(38, 56, 60, 0.36)';
    g.lineWidth = 3;
    g.strokeRect(1.5, 1.5, w - 3, h - 3);
  }, repeat);
}

export function myceliumGlowPatchTexture() {
  const r = createPrng(5639);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);

  const core = g.createRadialGradient(128, 128, 0, 128, 128, 108);
  core.addColorStop(0.0, 'rgba(92, 245, 218, 0.58)');
  core.addColorStop(0.28, 'rgba(66, 224, 198, 0.34)');
  core.addColorStop(0.56, 'rgba(42, 176, 162, 0.12)');
  core.addColorStop(0.82, 'rgba(24, 112, 110, 0.02)');
  core.addColorStop(1.0, 'rgba(18, 92, 92, 0)');
  g.fillStyle = core;
  g.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 14; i++) {
    const a = r() * Math.PI * 2;
    const dist = 12 + r() * 52;
    const px = 128 + Math.cos(a) * dist;
    const py = 128 + Math.sin(a) * dist;
    const rad = 18 + r() * 36;
    const puff = g.createRadialGradient(px, py, 0, px, py, rad);
    puff.addColorStop(0, `rgba(110, 250, 224, ${(0.12 + r() * 0.14).toFixed(3)})`);
    puff.addColorStop(0.55, 'rgba(56, 206, 186, 0.05)');
    puff.addColorStop(1, 'rgba(24, 112, 110, 0)');
    g.fillStyle = puff;
    g.beginPath();
    g.arc(px, py, rad, 0, Math.PI * 2);
    g.fill();
  }

  g.strokeStyle = 'rgba(130, 255, 232, 0.22)';
  g.lineWidth = 1.2;
  for (let i = 0; i < 24; i++) {
    const a0 = r() * Math.PI * 2;
    let x = 128 + Math.cos(a0) * (4 + r() * 14);
    let y = 128 + Math.sin(a0) * (4 + r() * 14);
    g.beginPath();
    g.moveTo(x, y);
    let a = a0;
    for (let st = 0; st < 5; st++) {
      a += (r() - 0.5) * 0.7;
      const len = 8 + r() * 14;
      x += Math.cos(a) * len;
      y += Math.sin(a) * len;
      g.lineTo(x, y);
    }
    g.stroke();
  }

  g.globalCompositeOperation = 'destination-in';
  const mask = g.createRadialGradient(128, 128, 0, 128, 128, 105);
  mask.addColorStop(0.0, 'rgba(255,255,255,1)');
  mask.addColorStop(0.45, 'rgba(255,255,255,0.78)');
  mask.addColorStop(0.75, 'rgba(255,255,255,0.22)');
  mask.addColorStop(1.0, 'rgba(255,255,255,0)');
  g.fillStyle = mask;
  g.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function ruinStoneTexture() {
  const rand = createPrng(5717);
  return makeTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#2d3739';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) {
      for (let x = 0; x < w; x += 64) {
        const off = ((y / 32) % 2) * 32;
        const b = 36 + Math.floor(rand() * 24);
        g.fillStyle = `rgb(${b},${b + 8},${b + 10})`;
        g.fillRect((x + off) % w + 2, y + 2, 60, 28);
      }
    }
    for (let i = 0; i < 520; i++) {
      g.fillStyle = `rgba(${34 + rand() * 25},${110 + rand() * 65},${100 + rand() * 55},0.22)`;
      g.beginPath();
      g.arc(rand() * w, h * (0.45 + rand() * 0.55), 2 + rand() * 9, 0, Math.PI * 2);
      g.fill();
    }
  }, [2, 2]);
}

export function cavernRockTexture(repeat = [6, 6]) {
  const r = createPrng(9105);
  return makeTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#142125';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 620; i++) {
      const v = 16 + Math.floor(r() * 22);
      g.fillStyle = `rgba(${v},${v + 10},${v + 13},0.42)`;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 6 + r() * 24, 3 + r() * 12, r() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = 'rgba(8, 16, 19, 0.55)';
    g.lineWidth = 2;
    for (let i = 0; i < 26; i++) {
      let x = r() * w, y = r() * h;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        x += (r() - 0.5) * 64;
        y += (r() - 0.5) * 44;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    for (let i = 0; i < 140; i++) {
      g.fillStyle = `rgba(${28 + r() * 20},${86 + r() * 44},${84 + r() * 40},0.16)`;
      g.beginPath();
      g.arc(r() * w, r() * h, 1.5 + r() * 5, 0, Math.PI * 2);
      g.fill();
    }
  }, repeat);
}

export function softRadialTexture(innerRgba, outerRgba, midStop = 0.45, midRgba = innerRgba) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, innerRgba);
  gr.addColorStop(midStop, midRgba);
  gr.addColorStop(1, outerRgba);
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ─── SAO-Style Teleport Circle Textures & 3D Builder ─────────────────────────
export function teleportCircleTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const cx = 256, cy = 256;

  // Soft radial cyan-blue core glow
  const coreGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 240);
  coreGrad.addColorStop(0.0, 'rgba(220, 252, 255, 0.92)');
  coreGrad.addColorStop(0.24, 'rgba(104, 224, 255, 0.56)');
  coreGrad.addColorStop(0.62, 'rgba(42, 168, 255, 0.22)');
  coreGrad.addColorStop(0.88, 'rgba(28, 132, 228, 0.08)');
  coreGrad.addColorStop(1.0, 'rgba(20, 110, 210, 0)');
  ctx.fillStyle = coreGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Outer dual concentric rings
  ctx.strokeStyle = 'rgba(182, 246, 255, 0.96)';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 232, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(118, 226, 255, 0.85)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(cx, cy, 214, 0, Math.PI * 2);
  ctx.stroke();

  // SAO geometric radial rune ticks between outer rings
  ctx.strokeStyle = 'rgba(206, 250, 255, 0.9)';
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const major = i % 4 === 0;
    ctx.lineWidth = major ? 3.2 : 1.5;
    const r0 = major ? 196 : 214;
    const r1 = 232;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  // Mid segmented arcane arcs
  ctx.strokeStyle = 'rgba(148, 238, 255, 0.88)';
  ctx.lineWidth = 3.0;
  for (let i = 0; i < 6; i++) {
    const a0 = (i / 6) * Math.PI * 2 + 0.08;
    const a1 = ((i + 1) / 6) * Math.PI * 2 - 0.08;
    ctx.beginPath();
    ctx.arc(cx, cy, 178, a0, a1);
    ctx.stroke();
  }

  // Interlocked geometric hexagram (two equilateral triangles)
  ctx.strokeStyle = 'rgba(176, 244, 255, 0.82)';
  ctx.lineWidth = 2.6;
  for (const offset of [0, Math.PI / 3]) {
    ctx.beginPath();
    for (let i = 0; i <= 3; i++) {
      const a = offset + (i / 3) * Math.PI * 2 - Math.PI / 2;
      const px = cx + Math.cos(a) * 168;
      const py = cy + Math.sin(a) * 168;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Inner circle & subtle rune nodes at 6 vertices
  ctx.strokeStyle = 'rgba(216, 252, 255, 0.95)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(cx, cy, 102, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(128, 230, 255, 0.72)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(cx, cy, 66, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    const nx = cx + Math.cos(a) * 168;
    const ny = cy + Math.sin(a) * 168;
    ctx.fillStyle = 'rgba(232, 253, 255, 0.96)';
    ctx.beginPath();
    ctx.arc(nx, ny, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function teleportPillarTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 256, 0, 0);
  g.addColorStop(0.0, 'rgba(180, 246, 255, 0.95)');
  g.addColorStop(0.22, 'rgba(92, 214, 255, 0.62)');
  g.addColorStop(0.65, 'rgba(54, 178, 255, 0.22)');
  g.addColorStop(1.0, 'rgba(32, 138, 230, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 256);

  // Subtle vertical luminous ribbons around cylinder circumference
  for (let i = 0; i < 8; i++) {
    const x = (i + 0.5) * 16;
    const sg = ctx.createLinearGradient(0, 256, 0, 0);
    sg.addColorStop(0.0, 'rgba(235, 253, 255, 0.65)');
    sg.addColorStop(0.45, 'rgba(140, 232, 255, 0.28)');
    sg.addColorStop(1.0, 'rgba(80, 196, 255, 0.0)');
    ctx.fillStyle = sg;
    ctx.fillRect(x - 2, 0, 4, 256);
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildTeleportCircle({
  x,
  z,
  stoneMat,
  circleTex,
  pillarTex,
  particleTex,
  isReturn = false,
}) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  // Low weathered stone ring rim flush with floor (blends discreetly into ruins when dormant)
  const rimMat = stoneMat || new THREE.MeshStandardMaterial({ color: 0x566466, roughness: 0.9 });
  const outerRim = new THREE.Mesh(new THREE.RingGeometry(1.92, 2.28, 28), rimMat);
  outerRim.rotation.x = -Math.PI / 2;
  outerRim.position.y = 0.028;
  group.add(outerRim);

  const dormantCol = new THREE.Color(0x28566a);
  const activeCol = new THREE.Color(isReturn ? 0x72ecff : 0x5edcff);
  const surgeCol = new THREE.Color(0xc8f8ff);

  // Outer engraved SAO rune circle on floor
  const outerRuneMat = new THREE.MeshBasicMaterial({
    map: circleTex,
    color: dormantCol.clone(),
    transparent: true,
    opacity: 0.10,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const outerRune = new THREE.Mesh(new THREE.PlaneGeometry(4.15, 4.15), outerRuneMat);
  outerRune.rotation.x = -Math.PI / 2;
  outerRune.position.y = 0.048;
  group.add(outerRune);

  // Inner counter-rotating rune ring
  const innerRuneMat = new THREE.MeshBasicMaterial({
    map: circleTex,
    color: dormantCol.clone(),
    transparent: true,
    opacity: 0.06,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const innerRune = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 2.55), innerRuneMat);
  innerRune.rotation.x = -Math.PI / 2;
  innerRune.position.y = 0.056;
  group.add(innerRune);

  // Translucent vertical SAO light pillar (only illuminates when player approaches <= 4m)
  const pillarMat = new THREE.MeshBasicMaterial({
    map: pillarTex,
    color: 0x62dcff,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.52, 1.82, 5.4, 24, 1, true), pillarMat);
  pillar.position.y = 2.72;
  pillar.visible = false;
  group.add(pillar);

  // Rising blue-cyan SAO light particles inside circle
  const pCount = 48;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(pCount * 3);
  const pVel = new Float32Array(pCount);
  const pRad = new Float32Array(pCount);
  const pAng = new Float32Array(pCount);
  const rnd = createPrng(isReturn ? 5091 : 5077);
  for (let i = 0; i < pCount; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 0.45 + rnd() * 1.48;
    pAng[i] = a;
    pRad[i] = r;
    pPos[i * 3] = Math.cos(a) * r;
    pPos[i * 3 + 1] = 0.1 + rnd() * 4.4;
    pPos[i * 3 + 2] = Math.sin(a) * r;
    pVel[i] = 0.72 + rnd() * 0.95;
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    map: particleTex,
    color: 0x7ce6ff,
    size: 0.34,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const particles = new THREE.Points(pGeo, pMat);
  particles.visible = false;
  group.add(particles);

  // Local point light (intensity 0 when dormant > 4m so circle remains completely hidden)
  const pointLight = new THREE.PointLight(0x52d4ff, 0.0, 11.5, 1.35);
  pointLight.position.set(0, 1.65, 0);
  group.add(pointLight);

  let activation = 0;

  function update(dt, elapsed, distToPlayer, isFiring = false) {
    const inRange = distToPlayer <= TELEPORT_CIRCLE_SPEC.interactRadius;
    const targetAct = isFiring ? 1.35 : (inRange ? 1.0 : 0.0);
    activation = lerp(activation, targetAct, 1 - Math.exp(-dt * (isFiring ? 9.0 : 5.2)));

    const actClamp = clamp(activation, 0, 1);
    const surge = Math.max(0, activation - 1.0);
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3.1);

    outerRune.rotation.z += dt * lerp(0.05, 0.48, actClamp);
    innerRune.rotation.z -= dt * lerp(0.08, 0.72, actClamp);

    outerRuneMat.color.copy(dormantCol).lerp(activeCol, actClamp).lerp(surgeCol, clamp(surge * 2.5, 0, 1));
    outerRuneMat.opacity = lerp(0.08, 0.88 + pulse * 0.10, actClamp);

    innerRuneMat.color.copy(dormantCol).lerp(activeCol, actClamp).lerp(surgeCol, clamp(surge * 2.5, 0, 1));
    innerRuneMat.opacity = lerp(0.04, 0.72 + pulse * 0.14, actClamp);

    const pillarOp = actClamp * (0.28 + pulse * 0.08) + surge * 0.45;
    pillarMat.opacity = clamp(pillarOp, 0, 0.82);
    pillar.visible = pillarMat.opacity > 0.008;
    pillar.rotation.y = elapsed * 0.35;
    pillar.scale.set(1.0 + surge * 0.18, lerp(0.65, 1.0, actClamp) + surge * 0.35, 1.0 + surge * 0.18);

    const partOp = actClamp * (0.76 + pulse * 0.14) + surge * 0.25;
    pMat.opacity = clamp(partOp, 0, 0.96);
    particles.visible = pMat.opacity > 0.01;
    if (particles.visible) {
      const speedMul = lerp(0.45, 1.15, actClamp) + surge * 1.4;
      for (let i = 0; i < pCount; i++) {
        const idx = i * 3;
        pAng[i] += dt * (0.45 + (i % 3) * 0.18);
        pPos[idx] = Math.cos(pAng[i]) * pRad[i];
        pPos[idx + 1] += pVel[i] * speedMul * dt;
        pPos[idx + 2] = Math.sin(pAng[i]) * pRad[i];
        if (pPos[idx + 1] > 4.8) {
          pPos[idx + 1] = 0.08;
        }
      }
      pGeo.attributes.position.needsUpdate = true;
    }

    pointLight.intensity = actClamp * (2.6 + pulse * 0.55) + surge * 2.4;
  }

  return { group, update, pointLight, getActivation: () => activation };
}

export function mushroomGillTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  const cx = 128;
  const cy = 128;

  // Creamy off-white radial base shading
  const baseGrad = g.createRadialGradient(cx, cy, 8, cx, cy, 128);
  baseGrad.addColorStop(0.0, '#ddd4be');
  baseGrad.addColorStop(0.22, '#efe9d8');
  baseGrad.addColorStop(0.78, '#f4efe2');
  baseGrad.addColorStop(1.0, '#d8ceb8');
  g.fillStyle = baseGrad;
  g.fillRect(0, 0, 256, 256);

  // Primary radial gill lamellae
  const primaryCount = 48;
  g.strokeStyle = 'rgba(122, 108, 88, 0.56)';
  g.lineWidth = 1.4;
  for (let i = 0; i < primaryCount; i++) {
    const a = (i / primaryCount) * Math.PI * 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14);
    g.lineTo(cx + Math.cos(a) * 128, cy + Math.sin(a) * 128);
    g.stroke();
  }

  // Secondary shorter inter-gills (lamellulae)
  g.strokeStyle = 'rgba(142, 126, 104, 0.38)';
  g.lineWidth = 1.0;
  for (let i = 0; i < primaryCount; i++) {
    const a = ((i + 0.5) / primaryCount) * Math.PI * 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * 52, cy + Math.sin(a) * 52);
    g.lineTo(cx + Math.cos(a) * 128, cy + Math.sin(a) * 128);
    g.stroke();
  }

  // Soft center stem-socket shadow
  const socketGrad = g.createRadialGradient(cx, cy, 0, cx, cy, 26);
  socketGrad.addColorStop(0.0, 'rgba(98, 88, 74, 0.45)');
  socketGrad.addColorStop(1.0, 'rgba(98, 88, 74, 0)');
  g.fillStyle = socketGrad;
  g.beginPath();
  g.arc(cx, cy, 26, 0, Math.PI * 2);
  g.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function buildMushroomKit() {
  // 1. Stem: LatheGeometry (height 1.0, 12 segments) + quadratic bend x += 0.18 * y * y
  const stemProfile = [
    [0.001, 0.0],
    [0.20, 0.0],
    [0.215, 0.05],
    [0.16, 0.16],
    [0.115, 0.38],
    [0.095, 0.62],
    [0.10, 0.80],
    [0.125, 0.94],
    [0.135, 1.0],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const stemGeo = new THREE.LatheGeometry(stemProfile, 12);
  const stemPos = stemGeo.attributes.position;
  for (let i = 0; i < stemPos.count; i++) {
    const x = stemPos.getX(i);
    const y = stemPos.getY(i);
    stemPos.setX(i, x + 0.18 * y * y);
  }
  stemPos.needsUpdate = true;
  stemGeo.computeVertexNormals();

  // 2. Cap: LatheGeometry (24 segments) + wavy rim margin perturbation (y < 0.3)
  const capProfile = [
    [0.02, 0.14],
    [0.42, 0.135],
    [0.72, 0.12],
    [0.90, 0.13],
    [1.0, 0.19],
    [1.0, 0.26],
    [0.92, 0.40],
    [0.74, 0.55],
    [0.48, 0.68],
    [0.22, 0.77],
    [0.02, 0.80],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const capGeo = new THREE.LatheGeometry(capProfile, 24);
  const capPos = capGeo.attributes.position;
  for (let i = 0; i < capPos.count; i++) {
    const x = capPos.getX(i);
    const y = capPos.getY(i);
    const z = capPos.getZ(i);
    if (y < 0.3) {
      const r = Math.hypot(x, z);
      if (r > 0.0001) {
        const ang = Math.atan2(z, x);
        const nr = r + Math.sin(ang * 7) * 0.015;
        const factor = nr / r;
        capPos.setX(i, x * factor);
        capPos.setZ(i, z * factor);
      }
    }
  }
  capPos.needsUpdate = true;
  capGeo.computeVertexNormals();

  // 3. Gill disc + radial lamellae texture
  const gillTex = mushroomGillTexture();
  const gillGeo = new THREE.CircleGeometry(0.80, 24);
  const gillMat = new THREE.MeshStandardMaterial({
    map: gillTex,
    emissive: 0x9aa294,
    emissiveMap: gillTex,
    emissiveIntensity: 0.38,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });

  // 4. Annulus (ring) open-ended skirt cone + default lighter ring material
  const ringGeo = new THREE.ConeGeometry(0.16, 0.09, 12, 1, true);
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xcce8e2,
    emissive: 0x164a46,
    emissiveIntensity: 0.35,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });

  const derivedRingMats = new WeakMap();
  const lightenTarget = new THREE.Color(0xffffff);
  function resolveRingMat(stemMat, customRingMat) {
    if (customRingMat) return customRingMat;
    if (!stemMat || !stemMat.color) return ringMat;
    let cached = derivedRingMats.get(stemMat);
    if (!cached) {
      cached = new THREE.MeshStandardMaterial({
        color: stemMat.color.clone().lerp(lightenTarget, 0.28),
        emissive: stemMat.emissive ? stemMat.emissive.clone() : new THREE.Color(0x000000),
        emissiveIntensity: stemMat.emissiveIntensity !== undefined ? stemMat.emissiveIntensity * 0.85 : 0,
        roughness: 0.72,
        side: THREE.DoubleSide,
      });
      derivedRingMats.set(stemMat, cached);
    }
    return cached;
  }

  function addMushroom(group, {
    stemMat,
    capMat,
    h,
    scale,
    withRing = false,
    jitter = null,
    jitterX = 1,
    jitterZ = 1,
    ringMat: customRingMat = null,
    castShadow = false,
  }) {
    const jx = Array.isArray(jitter) ? jitter[0] : (typeof jitter === 'number' ? jitter : jitterX);
    const jz = Array.isArray(jitter) ? jitter[1] : (typeof jitter === 'number' ? jitter : jitterZ);

    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.scale.set(scale, h, scale);
    stem.castShadow = castShadow;
    group.add(stem);

    const capW = scale * 0.95;
    const capH = scale * 0.72;
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.y = h;
    cap.scale.set(capW * jx, capH, capW * jz);
    cap.castShadow = castShadow;
    group.add(cap);

    const gill = new THREE.Mesh(gillGeo, gillMat);
    gill.rotation.x = -Math.PI / 2;
    gill.position.y = h + 0.115 * capH;
    gill.scale.set(capW * jx, capW * jz, 1);
    group.add(gill);

    let ring = null;
    if (withRing) {
      ring = new THREE.Mesh(ringGeo, resolveRingMat(stemMat, customRingMat));
      ring.position.set(0.18 * 0.78 * 0.78 * scale, h * 0.78, 0);
      ring.scale.set(scale, scale, scale);
      group.add(ring);
    }

    return { stem, cap, gill, ring };
  }

  return { stemGeo, capGeo, gillGeo, gillMat, ringGeo, ringMat, addMushroom };
}

export function createWildStrainSpot({
  id,
  x,
  z,
  subtitle,
  parentGroup,
  stemGeo,
  capGeo,
  gillGeo = null,
  gillMat = null,
  stemMat,
  rockGeo,
  rockMat,
  haloTex,
  addCircleCollider,
  collected = false,
}) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  const rock = new THREE.Mesh(rockGeo, rockMat);
  rock.scale.set(1.25, 0.62, 1.1);
  rock.position.y = 0.24;
  rock.castShadow = true;
  rock.receiveShadow = true;
  g.add(rock);

  const specimenGroup = new THREE.Group();
  specimenGroup.position.y = 0.42;
  const specMat = new THREE.MeshStandardMaterial({
    color: collected ? 0x465a54 : 0x7effc8,
    emissive: 0x32e8a0,
    emissiveIntensity: collected ? 0.14 : 1.8,
    roughness: 0.35,
  });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.3;
    const sc = i === 0 ? 0.36 : 0.24;
    const st = new THREE.Mesh(stemGeo, stemMat);
    st.position.set(Math.cos(a) * 0.16, 0, Math.sin(a) * 0.16);
    st.scale.set(sc, sc * 1.4, sc);
    specimenGroup.add(st);
    const cp = new THREE.Mesh(capGeo, specMat);
    cp.position.set(Math.cos(a) * 0.16, sc * 1.4, Math.sin(a) * 0.16);
    cp.scale.set(sc * 1.05, sc * 0.85, sc * 1.05);
    specimenGroup.add(cp);
    if (gillGeo && gillMat) {
      const gl = new THREE.Mesh(gillGeo, gillMat);
      gl.rotation.x = -Math.PI / 2;
      gl.position.set(Math.cos(a) * 0.16, sc * 1.4 + 0.115 * sc * 0.85, Math.sin(a) * 0.16);
      gl.scale.set(sc * 1.05, sc * 1.05, 1);
      specimenGroup.add(gl);
    }
  }
  if (collected) {
    specimenGroup.scale.set(0.45, 0.28, 0.45);
  }
  g.add(specimenGroup);

  const haloMat = new THREE.SpriteMaterial({
    map: haloTex,
    color: 0x62ffbe,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.position.set(0, 0.92, 0);
  halo.scale.setScalar(1.85);
  halo.visible = !collected;
  g.add(halo);

  parentGroup.add(g);
  addCircleCollider(x, z, 0.48);

  return {
    id,
    type: 'strain',
    x,
    z,
    radius: 2.8,
    subtitle,
    collected,
    specimenGroup,
    specMat,
    halo,
    haloMat,
  };
}

// ─── v0.8 Shared Post-Processing, RoomEnvironment, Shadows & Adaptive Perf ──

/**
 * Generates a procedural PMREM environment texture via Three.js RoomEnvironment
 * (zero external assets) and assigns it to scene.environment with low intensity
 * so PBR materials gain specular depth without washing out cool/warm color balance.
 */
export function setupRoomEnvironment(renderer, scene, intensity = 0.30) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envRT = pmrem.fromScene(roomEnv, 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = intensity;
  roomEnv.dispose();
  pmrem.dispose();
  return envRT;
}

/**
 * Reallocates a light's shadow map to a new square resolution cleanly in Three.js r170.
 */
export function resizeLightShadowMap(light, size) {
  if (!light || !light.shadow) return;
  light.shadow.mapSize.set(size, size);
  if (light.shadow.map) {
    light.shadow.map.dispose();
    light.shadow.map = null;
  }
  if (light.shadow.mapPass) {
    light.shadow.mapPass.dispose();
    light.shadow.mapPass = null;
  }
  light.shadow.needsUpdate = true;
}

/**
 * Creates the EffectComposer pipeline (RenderPass -> UnrealBloomPass -> OutputPass)
 * and a monotonic rolling-FPS auto-degradation controller.
 *
 * Degradation ladder (sustained avg FPS < 45, never auto-upgrades):
 *   Tier 0: Full bloom resolution (1.0x), conservative bloom strength, 1024 shadows
 *   Tier 1: Bloom resolution halved (0.5x)
 *   Tier 2: Bloom disabled (enabled = false, strength = 0)
 *   Tier 3: Primary shadow map downgraded to 512x512 (and secondary shadow lights disabled)
 */
export function createPostFxPipeline({
  renderer,
  scene,
  camera,
  pageTag = 'floor-005',
  bloomStrength = 0.42,
  bloomRadius = 0.6,
  bloomThreshold = 0.85,
  shadowLights = [],
  secondaryShadowLights = [],
  fpsThreshold = 45,
  sampleWindowMs = 2000,
  consecutiveWindows = 2,
  warmupMs = 2000,
} = {}) {
  const initialSize = renderer.getSize(new THREE.Vector2());
  const initialDpr = renderer.getPixelRatio();
  let viewW = Math.max(1, initialSize.x);
  let viewH = Math.max(1, initialSize.y);
  let viewDpr = initialDpr;

  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(viewDpr);
  composer.setSize(viewW, viewH);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(Math.max(64, Math.round(viewW * viewDpr)), Math.max(64, Math.round(viewH * viewDpr))),
    bloomStrength,
    bloomRadius,
    bloomThreshold
  );
  composer.addPass(bloomPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  let tier = 0; // 0: full, 1: half-res bloom, 2: bloom off, 3: shadow 512
  let bloomResScale = 1.0;
  let lastAvgFps = null;

  // Rolling FPS window state (measured in real wall-clock ms, ignoring hidden tabs & spikes)
  let startNow = 0;
  let lastFrameNow = 0;
  let windowElapsedMs = 0;
  let windowFrames = 0;
  let lowFpsStreak = 0;

  function applyBloomSize() {
    const bw = Math.max(64, Math.round(viewW * viewDpr * bloomResScale));
    const bh = Math.max(64, Math.round(viewH * viewDpr * bloomResScale));
    bloomPass.resolution.set(bw, bh);
    bloomPass.setSize(bw, bh);
  }

  function resize(w, h, dpr) {
    viewW = Math.max(1, w);
    viewH = Math.max(1, h);
    viewDpr = dpr;
    composer.setPixelRatio(viewDpr);
    composer.setSize(viewW, viewH);
    // EffectComposer.setSize resets every pass to full resolution; re-apply degraded bloom scale.
    if (bloomResScale !== 1.0) {
      applyBloomSize();
    }
  }

  function degradeOneTier(avgFps) {
    if (tier >= 3) return;
    tier += 1;
    lowFpsStreak = 0;
    if (tier === 1) {
      bloomResScale = 0.5;
      applyBloomSize();
      console.log(
        `[${pageTag}][perf] degrade -> tier 1 (avg ${avgFps.toFixed(1)} FPS < ${fpsThreshold}): bloom resolution 0.5x`
      );
    } else if (tier === 2) {
      bloomPass.strength = 0;
      bloomPass.enabled = false;
      console.log(
        `[${pageTag}][perf] degrade -> tier 2 (avg ${avgFps.toFixed(1)} FPS < ${fpsThreshold}): bloom disabled`
      );
    } else if (tier === 3) {
      for (const light of shadowLights) {
        resizeLightShadowMap(light, 512);
      }
      for (const light of secondaryShadowLights) {
        if (light) light.castShadow = false;
      }
      renderer.shadowMap.needsUpdate = true;
      console.log(
        `[${pageTag}][perf] degrade -> tier 3 (avg ${avgFps.toFixed(1)} FPS < ${fpsThreshold}): shadow map 512`
      );
    }
  }

  function recordFrame(nowMs, paused = false) {
    if (paused || (typeof document !== 'undefined' && document.hidden)) {
      lastFrameNow = 0;
      return;
    }
    if (!startNow) {
      startNow = nowMs;
      lastFrameNow = nowMs;
      return;
    }
    if (!lastFrameNow) {
      lastFrameNow = nowMs;
      return;
    }
    const rawDtMs = nowMs - lastFrameNow;
    lastFrameNow = nowMs;

    // Ignore tab-switch or debugger pauses > 1s
    if (rawDtMs <= 0 || rawDtMs > 1000) return;

    // Warmup period protects desktop/normal GPUs during initial shader compilation
    if (nowMs - startNow < warmupMs) return;

    windowElapsedMs += rawDtMs;
    windowFrames += 1;

    if (windowElapsedMs >= sampleWindowMs) {
      const avgFps = (windowFrames * 1000) / windowElapsedMs;
      lastAvgFps = avgFps;
      windowElapsedMs = 0;
      windowFrames = 0;

      if (tier < 3) {
        if (avgFps < fpsThreshold) {
          lowFpsStreak += 1;
          if (lowFpsStreak >= consecutiveWindows) {
            degradeOneTier(avgFps);
          }
        } else {
          lowFpsStreak = 0;
        }
      }
    }
  }

  function render() {
    composer.render();
  }

  return {
    composer,
    renderPass,
    bloomPass,
    outputPass,
    resize,
    recordFrame,
    render,
    get tier() { return tier; },
    get avgFps() { return lastAvgFps; },
    get bloomEnabled() { return bloomPass.enabled; },
    get bloomResScale() { return bloomResScale; },
    get secondaryShadowsAllowed() { return tier < 3; },
    get fogColorSpace() { return THREE.LinearSRGBColorSpace; },
  };
}

// ─── v0.8 CC0 PBR Texture Bank, UV Helpers & Canvas Fallback ────────────────

export const PBR_TEXTURE_SETS = {
  plazaPaving: {
    id: 'PavingStones136',
    color: './assets/tex/plaza-paving_color.jpg',
    normal: './assets/tex/plaza-paving_normal.jpg',
    roughness: './assets/tex/plaza-paving_roughness.jpg',
  },
  ruinRock: {
    id: 'Rock014',
    color: './assets/tex/ruin-rock_color.jpg',
    normal: './assets/tex/ruin-rock_normal.jpg',
    roughness: './assets/tex/ruin-rock_roughness.jpg',
  },
  outerSoil: {
    id: 'Ground036',
    color: './assets/tex/outer-soil_color.jpg',
    normal: './assets/tex/outer-soil_normal.jpg',
    roughness: './assets/tex/outer-soil_roughness.jpg',
  },
  myceliumMoss: {
    id: 'Moss003',
    color: './assets/tex/mycelium-moss_color.jpg',
    normal: './assets/tex/mycelium-moss_normal.jpg',
    roughness: './assets/tex/mycelium-moss_roughness.jpg',
  },
};

/**
 * Scales a BoxGeometry's per-face UVs to physical world meters so non-uniform walls
 * and pillars maintain uniform PBR texel density without stretching.
 */
export function scaleBoxUVsToMeters(boxGeo, tileW = 3.2, tileH = 3.2, baseRepeat = [1, 1]) {
  const uv = boxGeo.attributes.uv;
  const norm = boxGeo.attributes.normal;
  const p = boxGeo.parameters || {};
  if (!uv || !norm || !p.width || !p.height || !p.depth) return boxGeo;
  const rx = baseRepeat[0] || 1;
  const ry = baseRepeat[1] || 1;
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    let su, sv;
    if (nx > 0.5) {
      su = p.depth / (tileW * rx);
      sv = p.height / (tileH * ry);
    } else if (ny > 0.5) {
      su = p.width / (tileW * rx);
      sv = p.depth / (tileH * ry);
    } else {
      su = p.width / (tileW * rx);
      sv = p.height / (tileH * ry);
    }
    uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  }
  uv.needsUpdate = true;
  return boxGeo;
}

/**
 * Scales a PlaneGeometry's UVs to physical world meters.
 */
export function scalePlaneUVsToMeters(planeGeo, tileW = 3.6, tileH = 3.6, baseRepeat = [1, 1]) {
  const uv = planeGeo.attributes.uv;
  const p = planeGeo.parameters || {};
  if (!uv || !p.width || !p.height) return planeGeo;
  const su = p.width / (tileW * (baseRepeat[0] || 1));
  const sv = p.height / (tileH * (baseRepeat[1] || 1));
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  }
  uv.needsUpdate = true;
  return planeGeo;
}

/**
 * Scales a CylinderGeometry's UVs to physical world meters (circumference x height).
 */
export function scaleCylinderUVsToMeters(cylGeo, tileW = 3.0, tileH = 3.0, baseRepeat = [1, 1]) {
  const uv = cylGeo.attributes.uv;
  const p = cylGeo.parameters || {};
  if (!uv || !p.height) return cylGeo;
  const rMean = ((p.radiusTop ?? 1) + (p.radiusBottom ?? 1)) * 0.5;
  const circ = Math.max(0.5, 2 * Math.PI * rMean);
  const su = circ / (tileW * (baseRepeat[0] || 1));
  const sv = p.height / (tileH * (baseRepeat[1] || 1));
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  }
  uv.needsUpdate = true;
  return cylGeo;
}

/**
 * Generates an organic radial grayscale alphaMap for ground mycelium moss patches
 * so PBR moss textures feather seamlessly into the surrounding dark soil.
 */
export function myceliumPatchAlphaTexture() {
  const r = createPrng(5683);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#000000';
  g.fillRect(0, 0, 256, 256);

  const core = g.createRadialGradient(128, 128, 6, 128, 128, 108);
  core.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  core.addColorStop(0.38, 'rgba(255,255,255,0.88)');
  core.addColorStop(0.68, 'rgba(255,255,255,0.34)');
  core.addColorStop(0.90, 'rgba(255,255,255,0.04)');
  core.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  g.fillStyle = core;
  g.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 12; i++) {
    const a = r() * Math.PI * 2;
    const dist = 20 + r() * 32;
    const px = 128 + Math.cos(a) * dist;
    const py = 128 + Math.sin(a) * dist;
    const rad = 18 + r() * 24;
    const lobe = g.createRadialGradient(px, py, 0, px, py, rad);
    lobe.addColorStop(0.0, 'rgba(255,255,255,0.42)');
    lobe.addColorStop(0.60, 'rgba(255,255,255,0.12)');
    lobe.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    g.fillStyle = lobe;
    g.beginPath();
    g.arc(px, py, rad, 0, Math.PI * 2);
    g.fill();
  }

  // Paint a smooth black RGB vignette around the perimeter (alphaMap reads the G channel,
  // not canvas alpha, so painting #000000 guarantees zero outer rim ring at the edge).
  const vignette = g.createRadialGradient(128, 128, 62, 128, 128, 118);
  vignette.addColorStop(0.0, 'rgba(0,0,0,0.0)');
  vignette.addColorStop(0.55, 'rgba(0,0,0,0.32)');
  vignette.addColorStop(0.84, 'rgba(0,0,0,0.82)');
  vignette.addColorStop(1.0, 'rgba(0,0,0,1.0)');
  g.fillStyle = vignette;
  g.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Shared CC0 PBR texture bank with deduplicated HTTP loading, renderer-capped
 * anisotropy (<= 8), proper colorSpace (SRGB for Color, NoColorSpace for Normal/Roughness),
 * and automatic Canvas fallback if any texture fails to load.
 */
export function createPbrTextureBank(renderer, pageTag = 'floor-005') {
  const loader = new THREE.TextureLoader();
  const maxAniso = Math.min(renderer?.capabilities?.getMaxAnisotropy?.() || 4, 8);
  const setPromises = new Map();
  const variantCache = new Map();
  const loadedSets = new Set();
  const failedSets = new Set();
  const pendingPromises = [];

  function loadOne(url, colorSpace) {
    return new Promise((resolve, reject) => {
      loader.load(
        url,
        (tex) => {
          tex.colorSpace = colorSpace;
          tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
          tex.anisotropy = maxAniso;
          resolve(tex);
        },
        undefined,
        (err) => reject(err || new Error(`Failed to load texture: ${url}`))
      );
    });
  }

  function loadSet(setKey) {
    if (setPromises.has(setKey)) return setPromises.get(setKey);
    const spec = PBR_TEXTURE_SETS[setKey];
    if (!spec) {
      const p = Promise.resolve(null);
      setPromises.set(setKey, p);
      return p;
    }
    const p = Promise.all([
      loadOne(spec.color, THREE.SRGBColorSpace),
      loadOne(spec.normal, THREE.NoColorSpace),
      loadOne(spec.roughness, THREE.NoColorSpace),
    ])
      .then(([color, normal, roughness]) => {
        loadedSets.add(setKey);
        return { color, normal, roughness };
      })
      .catch((err) => {
        failedSets.add(setKey);
        console.warn(`[${pageTag}][pbr] Fallback to Canvas texture for "${setKey}" (${spec.id}):`, err?.message || err);
        return null;
      });
    setPromises.set(setKey, p);
    return p;
  }

  function getVariant(setKey, baseSet, repeat, offset) {
    const rx = repeat[0] ?? 1;
    const ry = repeat[1] ?? 1;
    const ox = offset[0] ?? 0;
    const oy = offset[1] ?? 0;
    const key = `${setKey}|${rx}|${ry}|${ox}|${oy}`;
    if (variantCache.has(key)) return variantCache.get(key);

    const makeClone = (src, colorSpace) => {
      const t = src.clone();
      t.colorSpace = colorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(rx, ry);
      t.offset.set(ox, oy);
      t.anisotropy = maxAniso;
      t.needsUpdate = true;
      return t;
    };

    const variant = {
      color: makeClone(baseSet.color, THREE.SRGBColorSpace),
      normal: makeClone(baseSet.normal, THREE.NoColorSpace),
      roughness: makeClone(baseSet.roughness, THREE.NoColorSpace),
    };
    variantCache.set(key, variant);
    return variant;
  }

  /**
   * Upgrades an existing MeshStandardMaterial (which already holds its procedural Canvas
   * fallback texture) to a CC0 PBR texture set once loaded. On any load error, the material
   * cleanly remains on its original Canvas texture without throwing.
   */
  function applyToMaterial(mat, setKey, {
    repeat = [1, 1],
    offset = [0, 0],
    normalScale = [0.85, 0.85],
    roughness = 0.92,
    color = null,
    emissive = null,
    emissiveIntensity = null,
    syncEmissiveMap = false,
    alphaMap = null,
    opacity = null,
  } = {}) {
    if (!mat) return Promise.resolve(false);
    const task = loadSet(setKey).then((baseSet) => {
      if (!baseSet) return false;
      const v = getVariant(setKey, baseSet, repeat, offset);
      mat.map = v.color;
      mat.normalMap = v.normal;
      mat.normalScale = new THREE.Vector2(normalScale[0], normalScale[1]);
      mat.roughnessMap = v.roughness;
      mat.roughness = roughness;
      if (color !== null) mat.color.set(color);
      if (emissive !== null && mat.emissive) mat.emissive.set(emissive);
      if (emissiveIntensity !== null) mat.emissiveIntensity = emissiveIntensity;
      if (syncEmissiveMap) mat.emissiveMap = v.color;
      if (alphaMap !== null) mat.alphaMap = alphaMap;
      if (opacity !== null) mat.opacity = opacity;
      mat.needsUpdate = true;
      return true;
    });
    pendingPromises.push(task);
    return task;
  }

  return {
    maxAnisotropy: maxAniso,
    applyToMaterial,
    whenSettled: () => Promise.all(pendingPromises),
    get status() {
      return {
        maxAnisotropy: maxAniso,
        loaded: [...loadedSets],
        failed: [...failedSets],
        totalSetsRequested: setPromises.size,
      };
    },
  };
}

// ─── Pointer Lock mouse look (desktop) ─────────────────────────────────────
// Pattern follows floor-007's player-controls.js createPointerLook: click the
// scene to lock the mouse and look around, ESC releases the cursor (native
// browser behaviour). The shared desktop-input module (RFC-0004) replaces a
// page's whole keyboard/HUD input stack, which is disproportionate here, so
// floor-005 keeps this lightweight helper instead. A short tap (not a drag)
// on the canvas requests the lock, so the existing drag-look stays usable as
// the pre-lock / unsupported-browser fallback; while locked, movementX/Y
// drive the camera and drag-look is bypassed by the page handlers.
export function createPointerLook(canvas, { isActive = () => true, onLook = null, onLockChange = null, hintEl = null } = {}) {
  const doc = canvas.ownerDocument;
  const win = doc.defaultView;
  const finePointer = typeof win.matchMedia === 'function' &&
    (win.matchMedia('(pointer: fine)').matches || !win.matchMedia('(pointer: coarse)').matches);
  let locked = false;
  let downInfo = null;
  let lastUnlockAt = 0;

  function syncHint() {
    if (!hintEl) return;
    hintEl.hidden = !finePointer || locked || !isActive();
  }
  const hintTimer = finePointer && hintEl ? win.setInterval(syncHint, 200) : null;

  function request() {
    if (!finePointer || locked || !isActive()) return;
    // Chrome refuses re-lock for ~1.25s after an ESC exit; skip silently
    // instead of surfacing a pointerlockerror / rejected promise.
    if (performance.now() - lastUnlockAt < 1250) return;
    try {
      const r = canvas.requestPointerLock && canvas.requestPointerLock();
      if (r && typeof r.catch === 'function') r.catch(() => {});
    } catch { /* unsupported: drag-look remains available */ }
  }

  function onPointerDown(e) {
    if (e.pointerType !== 'mouse' || !finePointer) return;
    // Use event timeStamps, not handler execution time: on a busy main
    // thread the two handlers can run >1s apart for a genuine quick tap.
    downInfo = { x: e.clientX, y: e.clientY, t: e.timeStamp };
  }
  function onPointerUp(e) {
    if (e.pointerType !== 'mouse' || !downInfo) return;
    const moved = Math.hypot(e.clientX - downInfo.x, e.clientY - downInfo.y);
    const dtMs = e.timeStamp - downInfo.t;
    downInfo = null;
    if (moved <= 6 && dtMs <= 800) request();
  }
  function onMouseMove(e) {
    if (!locked || !isActive()) return;
    if (onLook) onLook(e.movementX || 0, e.movementY || 0);
  }
  function handleLockChange() {
    const nowLocked = doc.pointerLockElement === canvas;
    if (locked && !nowLocked) lastUnlockAt = performance.now();
    locked = nowLocked;
    syncHint();
    if (onLockChange) onLockChange(locked);
  }

  if (finePointer) {
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    doc.addEventListener('mousemove', onMouseMove);
    doc.addEventListener('pointerlockchange', handleLockChange);
    syncHint();
  }

  return {
    get locked() { return locked; },
    get supported() { return finePointer; },
    release() {
      if (locked && doc.exitPointerLock) {
        try { doc.exitPointerLock(); } catch {}
      }
    },
    dispose() {
      if (hintTimer) win.clearInterval(hintTimer);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      doc.removeEventListener('mousemove', onMouseMove);
      doc.removeEventListener('pointerlockchange', handleLockChange);
    },
  };
}

// ─── Jump physics ──────────────────────────────────────────────────────────
// Vertical-only offset on top of floorHeightAt(): horizontal collision
// (resolveCollisions) is untouched, so jumping can never cross walls or enter
// building colliders, and x/z interaction triggers are unaffected.
// JUMP_VELOCITY² / (2·GRAVITY) ≈ 1.0m apex; airtime ≈ 0.75s.
export const JUMP_GRAVITY = 14.5;
export const JUMP_VELOCITY = 5.4;
export function createJump() {
  let y = 0;
  let vy = 0;
  let grounded = true;
  return {
    get y() { return y; },
    get grounded() { return grounded; },
    tryJump() {
      if (!grounded) return false;
      vy = JUMP_VELOCITY;
      grounded = false;
      return true;
    },
    reset() {
      y = 0;
      vy = 0;
      grounded = true;
    },
    // Returns true on the landing frame. Substepped (<=1/240s) so the arc
    // and apex stay consistent even when the caller's frame dt is clamped
    // or the frame rate is low.
    step(dt) {
      if (grounded) return false;
      let remaining = dt;
      while (remaining > 0) {
        const h = Math.min(remaining, 1 / 240);
        remaining -= h;
        vy -= JUMP_GRAVITY * h;
        y += vy * h;
        if (y <= 0) {
          y = 0;
          vy = 0;
          grounded = true;
          return true;
        }
      }
      return false;
    },
  };
}
