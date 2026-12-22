// SAO 100 Floors — Floor 005 browser walk prototype v0.3 (MIT)
// 卡爾路因無菌圈廣場 → 北熏蒸門 → 螢光菌毯外環一小段（感官對比原型）
// Shared Sky (docs/shared/sky) + Shared BGM (docs/shared/audio/bgm-player.js) via relative imports.

import * as THREE from 'three';
import { AincradClock } from '../../shared/sky/sky-core.js';
import { AincradSky, loadStarData, loadPreset } from '../../shared/sky/sky-render.js';
import { BgmCrossfader } from '../../shared/audio/bgm-player.js?v=1';

const SPEC = {
  eyeHeight: 1.62,
  walkSpeed: 4.5,
  runSpeed: 8.2,
  matSlowdown: 0.78, // environment.yaml: move_speed_modifier_on_mat ~ -25%
  plazaRadius: 32,
  gateSouthZ: -30.5,
  gateNorthZ: -41.5,
  gateHalfW: 3.6,
  beltMinZ: -175,
  beltHalfW: 58,
  excavation: {
    minX: 29,
    maxX: 57,
    minZ: -162,
    maxZ: -119,
  },
  maze: {
    xThreshold: 300,
    centerX: 500,
    centerZ: -60,
    halfW: 8,
    halfD: 8,
  },
  mazeGrid: {
    cols: 7,
    rows: 10,
    pitch: 7.5,
    wallT: 1.5,
    corrW: 6.0,
    originX: 477.5, // col 0 center (col 3 = 500.0)
    originZ: -72.5, // row 0 center (row 9 = -140.0)
    wallH: 6.2,
  },
  bossRoom: {
    minX: 483,
    maxX: 517,
    minZ: -182,
    maxZ: -152,
    doorZ: -150.0,
    alcoveMinX: 494,
    alcoveMaxX: 506,
    alcoveMinZ: -190,
    alcoveMaxZ: -182,
  },
  fissure: {
    interactRadius: 4.0,
    cooldownSec: 1.0,
    overworld: { x: 48.0, z: -155.0 },
    overworldReturn: { x: 46.8, z: -152.2, yaw: Math.PI, pitch: 0.02 },
    maze: { x: 500.0, z: -53.2 },
    mazeArrival: { x: 500.0, z: -56.5, yaw: 0, pitch: 0.02 },
  },
  zones: {
    plaza: {
      name: '無菌圈・轉移門廣場',
      cls: '',
      temp: 22.0,
      hum: 28,
      vis: 92,
      scent: '乾燥石灰與微硫磺',
      fogColor: 0xd5dcd7,
      fogDensity: 0.0028,
    },
    gate: {
      name: '北熏蒸門・消毒氣室',
      cls: 'gate',
      temp: 26.5,
      hum: 68,
      vis: 28,
      scent: '硫磺蒸氣與煮醋清香',
      fogColor: 0x7a9a98,
      fogDensity: 0.036,
    },
    belt: {
      name: '螢光菌毯外環・北段遺跡',
      cls: 'wet',
      temp: 17.0,
      hum: 90,
      vis: 18,
      scent: '濕熱土腥與發酵麥糊甜味',
      fogColor: 0x1b3d42, // matches docs/shared/sky/presets/floor-005.json
      fogDensity: 0.039,
    },
    excavation: {
      name: '遺跡挖掘場',
      cls: 'excavation',
      temp: 18.2,
      hum: 82,
      vis: 22,
      scent: '碎石粉塵、潮濕木料與微弱孢子',
      fogColor: 0x1e3c40,
      fogDensity: 0.036,
    },
    maze: {
      name: '迷宮・入口層',
      cls: 'maze',
      temp: 14.5,
      hum: 95,
      vis: 10,
      scent: '濃烈孢子霧與潮濕古石寒氣',
      fogColor: 0x0f2529,
      fogDensity: 0.088,
    },
    mazeDeep: {
      name: '迷宮區・菌母巢道',
      cls: 'maze',
      temp: 14.2,
      hum: 96,
      vis: 10,
      scent: '濃烈孢子霧與微溫菌絲氣息',
      fogColor: 0x0f2529,
      fogDensity: 0.088,
    },
    bossRoom: {
      name: '菌母之室・深巢競技場',
      cls: 'bossroom',
      temp: 15.8,
      hum: 94,
      vis: 22,
      scent: '厚重發酵甜腥與深層孢子氣壓',
      fogColor: 0x10272c,
      fogDensity: 0.040,
    },
  },
};

// Deterministic PRNG for consistent ruin / mycelium layout
let seed = 5005;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// ─── Procedural Canvas Textures (zero external large image assets) ────────────
function makeTexture(w, h, paint, repeat = [1, 1], srgb = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  paint(g, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function limeSlabTexture() {
  return makeTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#e4e0d5';
    g.fillRect(0, 0, w, h);
    const cols = 4, rows = 4, cw = w / cols, ch = h / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const shade = 222 + Math.floor(rand() * 18);
        g.fillStyle = `rgb(${shade},${shade - 3},${shade - 10})`;
        const off = (r % 2) * (cw * 0.5);
        g.fillRect((c * cw + off) % w + 2, r * ch + 2, cw - 4, ch - 4);
      }
    }
    // Fine chalky dust & dry stone grain
    for (let i = 0; i < 3600; i++) {
      const v = 200 + Math.floor(rand() * 52);
      g.fillStyle = `rgba(${v},${v - 2},${v - 6},0.22)`;
      g.fillRect(rand() * w, rand() * h, 1 + rand() * 3, 1 + rand() * 3);
    }
    g.strokeStyle = 'rgba(135, 130, 118, 0.45)';
    g.lineWidth = 2;
    for (let r = 0; r <= rows; r++) {
      g.beginPath(); g.moveTo(0, r * ch); g.lineTo(w, r * ch); g.stroke();
    }
    for (let c = 0; c <= cols; c++) {
      g.beginPath(); g.moveTo(c * cw, 0); g.lineTo(c * cw, h); g.stroke();
    }
  }, [16, 16]);
}

function limeWallTexture() {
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

function dampRuinGroundTexture() {
  let s = 5201;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  return makeTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#23373b';
    g.fillRect(0, 0, w, h);
    // Broad damp soil & mossy humus variation so close-up ground has clear texture
    for (let i = 0; i < 180; i++) {
      const m = r();
      g.fillStyle = m < 0.55
        ? `rgba(${28 + r() * 22},${52 + r() * 26},${56 + r() * 26},0.34)`
        : `rgba(${26 + r() * 22},${76 + r() * 38},${70 + r() * 32},0.28)`;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 14 + r() * 36, 10 + r() * 24, r() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    // Fine damp soil grain, pebbles & lichen flecks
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
    // Fine branching mycelium filaments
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

function gravelGroundTexture(repeat = [6, 9]) {
  let s = 6311;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  return makeTexture(512, 512, (g, w, h) => {
    // Damp compacted crushed limestone & silty excavation gravel
    g.fillStyle = '#4b4d49';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 190; i++) {
      const m = r();
      g.fillStyle = m < 0.52
        ? `rgba(${84 + r() * 34},${82 + r() * 30},${72 + r() * 26},0.32)`
        : m < 0.84
          ? `rgba(${52 + r() * 24},${58 + r() * 24},${56 + r() * 22},0.36)`
          : `rgba(${114 + r() * 32},${106 + r() * 28},${88 + r() * 22},0.24)`;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 10 + r() * 32, 8 + r() * 24, r() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    // Crushed gravel chips & pebbles
    for (let i = 0; i < 5200; i++) {
      const t = r();
      const v = 64 + Math.floor(r() * 84);
      g.fillStyle = t < 0.72
        ? `rgba(${v + 4},${v + 1},${v - 7},0.56)`
        : t < 0.94
          ? `rgba(${v - 18},${v - 12},${v - 10},0.48)`
          : `rgba(${68 + r() * 30},${154 + r() * 44},${142 + r() * 38},0.22)`;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 1 + r() * 4.5, 0.9 + r() * 3.2, r() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    // Faint wheelbarrow / cart wheel tracks & dust streaks
    g.strokeStyle = 'rgba(130, 124, 108, 0.18)';
    g.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      const x = r() * w;
      g.beginPath();
      g.moveTo(x, 0);
      g.quadraticCurveTo(x + (r() - 0.5) * 40, h * 0.5, x + (r() - 0.5) * 28, h);
      g.stroke();
    }
  }, repeat);
}

function woodPlankTexture(repeat = [2, 2]) {
  let s = 6427;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  return makeTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#5c4632';
    g.fillRect(0, 0, w, h);
    const rows = 4;
    const rh = h / rows;
    for (let row = 0; row < rows; row++) {
      const tone = 78 + Math.floor(r() * 24);
      g.fillStyle = `rgb(${tone + 14},${tone - 4},${tone - 22})`;
      g.fillRect(0, row * rh + 1, w, rh - 2);
      for (let i = 0; i < 48; i++) {
        const y = row * rh + 2 + r() * (rh - 4);
        g.strokeStyle = r() < 0.5 ? 'rgba(42, 28, 18, 0.34)' : 'rgba(132, 106, 76, 0.22)';
        g.lineWidth = 1 + r() * 1.4;
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(w, y + (r() - 0.5) * 4);
        g.stroke();
      }
    }
    g.strokeStyle = 'rgba(26, 18, 12, 0.55)';
    g.lineWidth = 2;
    for (let row = 0; row <= rows; row++) {
      g.beginPath();
      g.moveTo(0, row * rh);
      g.lineTo(w, row * rh);
      g.stroke();
    }
  }, repeat);
}

function pitFloorTexture() {
  let s = 6551;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  return makeTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#182224';
    g.fillRect(0, 0, w, h);
    // Excavated sunken ancient foundation blocks
    for (let y = 16; y < h - 16; y += 32) {
      for (let x = 16; x < w - 16; x += 48) {
        const v = 34 + Math.floor(r() * 22);
        g.fillStyle = `rgb(${v},${v + 8},${v + 10})`;
        g.fillRect(x + 2, y + 2, 42, 26);
      }
    }
    // Deep recessed perimeter shadow gradient
    const shade = g.createRadialGradient(w * 0.5, h * 0.5, w * 0.14, w * 0.5, h * 0.5, w * 0.62);
    shade.addColorStop(0.0, 'rgba(10, 18, 20, 0.18)');
    shade.addColorStop(0.7, 'rgba(6, 12, 14, 0.62)');
    shade.addColorStop(1.0, 'rgba(3, 7, 9, 0.92)');
    g.fillStyle = shade;
    g.fillRect(0, 0, w, h);
  }, [1, 1]);
}

function fissureVoidTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);

  // Jagged collapsed dark chasm with faint cold cavern depth glow in the bottom rim
  g.save();
  g.translate(128, 128);
  g.beginPath();
  const pts = [
    [-98, -18], [-76, -54], [-22, -74], [38, -66], [88, -36],
    [104, 14], [74, 58], [16, 76], [-48, 68], [-88, 34],
  ];
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();

  const rim = g.createRadialGradient(0, 0, 18, 0, 0, 108);
  rim.addColorStop(0.0, 'rgba(2, 6, 8, 1.0)');
  rim.addColorStop(0.56, 'rgba(5, 13, 16, 0.98)');
  rim.addColorStop(0.84, 'rgba(26, 46, 50, 0.88)');
  rim.addColorStop(1.0, 'rgba(36, 52, 54, 0.0)');
  g.fillStyle = rim;
  g.fill();

  g.strokeStyle = 'rgba(72, 132, 138, 0.28)';
  g.lineWidth = 3;
  g.stroke();
  g.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function feltWalkwayTexture(repeat = [1, 6], borderAxis = 'x') {
  let s = 5309;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  return makeTexture(512, 512, (g, w, h) => {
    // Warm oatmeal-linen sound-dampening felt that harmonizes with Sterile Ring limestone
    g.fillStyle = '#bab2a1';
    g.fillRect(0, 0, w, h);

    // Subtle longitudinal & cross woven textile banding
    for (let y = 0; y < h; y += 4) {
      const shade = 176 + Math.floor((r() - 0.5) * 14);
      g.fillStyle = `rgba(${shade},${shade - 6},${shade - 18},0.22)`;
      g.fillRect(0, y, w, 2);
    }
    for (let x = 0; x < w; x += 4) {
      const shade = 180 + Math.floor((r() - 0.5) * 14);
      g.fillStyle = `rgba(${shade},${shade - 7},${shade - 19},0.18)`;
      g.fillRect(x, 0, 2, h);
    }

    // Fine felted fiber mottling so close-up view shows organic woven cloth grain
    for (let i = 0; i < 4800; i++) {
      const v = 156 + Math.floor(r() * 44);
      g.fillStyle = `rgba(${v},${v - 6},${v - 16},0.26)`;
      const lw = 1 + r() * 4;
      const lh = 1 + r() * 3;
      g.fillRect(r() * w, r() * h, lw, lh);
    }

    // Subtle woven runner selvedge trim lines along walkway edges
    const drawTrim = (pos, thick, alpha) => {
      g.fillStyle = `rgba(122, 114, 98, ${alpha})`;
      if (borderAxis === 'x') g.fillRect(pos, 0, thick, h);
      else g.fillRect(0, pos, w, thick);
    };
    const span = borderAxis === 'x' ? w : h;
    drawTrim(0, span * 0.045, 0.24);
    drawTrim(span * 0.955, span * 0.045, 0.24);
    drawTrim(span * 0.06, span * 0.012, 0.34);
    drawTrim(span * 0.928, span * 0.012, 0.34);
  }, repeat);
}

function gateFloorTexture() {
  let s = 5413;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  return makeTexture(512, 512, (g, w, h) => {
    // Slightly cooler dampened limestone pavers sized to match plaza slabs (not tiny tiles)
    g.fillStyle = '#c8c5b9';
    g.fillRect(0, 0, w, h);
    const cols = 4, rows = 4, cw = w / cols, ch = h / rows;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const shade = 192 + Math.floor(r() * 18);
        g.fillStyle = `rgb(${shade},${shade - 2},${shade - 9})`;
        const off = (row % 2) * (cw * 0.5);
        g.fillRect((col * cw + off) % w + 3, row * ch + 3, cw - 6, ch - 6);
      }
    }
    for (let i = 0; i < 3200; i++) {
      const v = 166 + Math.floor(r() * 48);
      g.fillStyle = `rgba(${v},${v - 2},${v - 8},0.22)`;
      g.fillRect(r() * w, r() * h, 1 + r() * 3.5, 1 + r() * 3.5);
    }
    // Subtle damp vapor sheen mottling across corridor floor
    for (let i = 0; i < 45; i++) {
      g.fillStyle = `rgba(148, 168, 164, ${(0.05 + r() * 0.06).toFixed(3)})`;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 18 + r() * 44, 14 + r() * 36, r() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = 'rgba(104, 106, 100, 0.48)';
    g.lineWidth = 3;
    for (let row = 0; row <= rows; row++) {
      g.beginPath(); g.moveTo(0, row * ch); g.lineTo(w, row * ch); g.stroke();
    }
    for (let col = 0; col <= cols; col++) {
      g.beginPath(); g.moveTo(col * cw, 0); g.lineTo(col * cw, h); g.stroke();
    }
  }, [2, 3]);
}

function flagstoneTexture(repeat = [1, 1]) {
  let s = 5521;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  return makeTexture(256, 256, (g, w, h) => {
    // Weathered damp blue-slate stone slab with worn lighter center and mossy crevices
    g.fillStyle = '#5c7276';
    g.fillRect(0, 0, w, h);

    // Subtle worn stone center highlight vs weathered bevel perimeter
    const bevel = g.createRadialGradient(w * 0.5, h * 0.5, w * 0.12, w * 0.5, h * 0.5, w * 0.68);
    bevel.addColorStop(0, 'rgba(130, 156, 158, 0.34)');
    bevel.addColorStop(0.68, 'rgba(84, 108, 112, 0.08)');
    bevel.addColorStop(1, 'rgba(34, 50, 54, 0.52)');
    g.fillStyle = bevel;
    g.fillRect(0, 0, w, h);

    // Organic damp rock mottling & mineral grain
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

    // Subtle natural hairline stone veins (gentle directional drift, no zigzag artifacts)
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

    // Subtle damp cyan-moss hints along weathered slab borders
    for (let i = 0; i < 36; i++) {
      const edge = r() < 0.5;
      const mx = edge ? (r() < 0.5 ? r() * 26 : w - r() * 26) : r() * w;
      const my = edge ? r() * h : (r() < 0.5 ? r() * 26 : h - r() * 26);
      g.fillStyle = `rgba(62, 190, 170, ${(0.12 + r() * 0.16).toFixed(3)})`;
      g.beginPath();
      g.arc(mx, my, 4 + r() * 14, 0, Math.PI * 2);
      g.fill();
    }

    // Soft weathered stone edge bevel
    g.strokeStyle = 'rgba(38, 56, 60, 0.36)';
    g.lineWidth = 3;
    g.strokeRect(1.5, 1.5, w - 3, h - 3);
  }, repeat);
}

function myceliumGlowPatchTexture() {
  let s = 5639;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);

  // Soft Gaussian-like core falloff (no solid bright plateau)
  const core = g.createRadialGradient(128, 128, 0, 128, 128, 108);
  core.addColorStop(0.0, 'rgba(92, 245, 218, 0.58)');
  core.addColorStop(0.28, 'rgba(66, 224, 198, 0.34)');
  core.addColorStop(0.56, 'rgba(42, 176, 162, 0.12)');
  core.addColorStop(0.82, 'rgba(24, 112, 110, 0.02)');
  core.addColorStop(1.0, 'rgba(18, 92, 92, 0)');
  g.fillStyle = core;
  g.fillRect(0, 0, 256, 256);

  // Organic mottled mycelium clusters to break up perfect circular disc silhouette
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

  // Delicate luminous mycelium hyphae strands radiating loosely from center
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

  // Strict radial feather reaching zero by r = 0.82 so quad edges are 100% invisible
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

function ruinStoneTexture() {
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

function cavernRockTexture(repeat = [6, 6]) {
  let s = 9105;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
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
    // Subtle dark fissures & damp cyan-slate mineral streaks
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

function signTexture(title, subtitle, bg = '#252c2b', fg = '#efe9d8', accent = '#b8a87e') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 160);
  g.strokeStyle = accent;
  g.lineWidth = 6;
  g.strokeRect(10, 10, 492, 140);
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '600 44px "Noto Sans TC", "PingFang TC", sans-serif';
  g.fillText(title, 256, 66);
  g.fillStyle = accent;
  g.font = '500 22px ui-monospace, Menlo, sans-serif';
  g.fillText(subtitle, 256, 118);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function softRadialTexture(innerRgba, outerRgba, midStop = 0.45, midRgba = innerRgba) {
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

function mistCurtainTexture() {
  let s = 5177;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);

  // Layered wispy steam plumes: richer near lower side brass nozzles, airy across mid-corridor,
  // tapering softly clear near the upper center so the hanging copper bell stays crisp.
  const puffs = [
    // Side nozzle plumes (left & right lower-mid)
    [42, 196, 86, 0.34], [214, 196, 86, 0.34],
    [66, 152, 78, 0.28], [190, 152, 78, 0.28],
    [54, 114, 66, 0.20], [202, 114, 66, 0.20],
    // Low-drifting floor-to-waist mist across the threshold
    [128, 206, 98, 0.30], [92, 178, 76, 0.24], [164, 178, 76, 0.24],
    [128, 146, 82, 0.20], [104, 116, 62, 0.13], [152, 116, 62, 0.13],
  ];
  for (let i = 0; i < 18; i++) {
    const px = 38 + r() * 180;
    const py = 96 + r() * 132;
    const rad = 36 + r() * 52;
    const edgeWeight = 0.72 + 0.55 * (Math.abs(px - 128) / 128);
    const lowWeight = clamp((py - 72) / 160, 0.15, 1.0);
    puffs.push([px, py, rad, 0.10 * edgeWeight * lowWeight]);
  }
  for (const [x, y, rad, a] of puffs) {
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, `rgba(232, 244, 240, ${a.toFixed(3)})`);
    gr.addColorStop(0.5, `rgba(222, 238, 234, ${(a * 0.45).toFixed(3)})`);
    gr.addColorStop(1, 'rgba(216, 234, 230, 0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, rad, 0, Math.PI * 2);
    g.fill();
  }

  // Soft perimeter feather so quad edges are completely invisible from every angle
  g.globalCompositeOperation = 'destination-in';
  const vMask = g.createLinearGradient(0, 0, 0, 256);
  vMask.addColorStop(0.0, 'rgba(255,255,255,0)');
  vMask.addColorStop(0.16, 'rgba(255,255,255,0.28)');
  vMask.addColorStop(0.42, 'rgba(255,255,255,0.85)');
  vMask.addColorStop(0.86, 'rgba(255,255,255,1)');
  vMask.addColorStop(1.0, 'rgba(255,255,255,0)');
  g.fillStyle = vMask;
  g.fillRect(0, 0, 256, 256);

  const hMask = g.createLinearGradient(0, 0, 256, 0);
  hMask.addColorStop(0.0, 'rgba(255,255,255,0)');
  hMask.addColorStop(0.10, 'rgba(255,255,255,1)');
  hMask.addColorStop(0.90, 'rgba(255,255,255,1)');
  hMask.addColorStop(1.0, 'rgba(255,255,255,0)');
  g.fillStyle = hMask;
  g.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function myceliaWallTexture() {
  let s = 5807;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  return makeTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#25393b';
    g.fillRect(0, 0, w, h);
    // Layered organic fibrous mycelium lobes & dark damp folds
    for (let i = 0; i < 220; i++) {
      const m = r();
      g.fillStyle = m < 0.45
        ? `rgba(${46 + r() * 34},${74 + r() * 42},${74 + r() * 38},0.34)`
        : m < 0.80
          ? `rgba(${22 + r() * 20},${42 + r() * 24},${46 + r() * 24},0.42)`
          : `rgba(${132 + r() * 44},${168 + r() * 40},${158 + r() * 36},0.22)`;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 12 + r() * 38, 18 + r() * 54, (r() - 0.5) * 0.9, 0, Math.PI * 2);
      g.fill();
    }
    // Organic pore hollows & striated mycelium web strands
    for (let i = 0; i < 72; i++) {
      const cx = r() * w, cy = r() * h, rad = 5 + r() * 14;
      const hollow = g.createRadialGradient(cx, cy, 1, cx, cy, rad);
      hollow.addColorStop(0, 'rgba(12, 22, 25, 0.65)');
      hollow.addColorStop(0.7, 'rgba(34, 56, 58, 0.25)');
      hollow.addColorStop(1, 'rgba(34, 56, 58, 0)');
      g.fillStyle = hollow;
      g.beginPath();
      g.arc(cx, cy, rad, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = 'rgba(104, 240, 214, 0.32)';
    g.lineWidth = 1.6;
    for (let i = 0; i < 64; i++) {
      let x = r() * w, y = r() * h;
      g.beginPath();
      g.moveTo(x, y);
      for (let st = 0; st < 7; st++) {
        x += (r() - 0.5) * 40;
        y += (r() - 0.35) * 48;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    g.strokeStyle = 'rgba(208, 232, 224, 0.22)';
    g.lineWidth = 1.0;
    for (let i = 0; i < 52; i++) {
      let x = r() * w, y = r() * h;
      g.beginPath();
      g.moveTo(x, y);
      for (let st = 0; st < 6; st++) {
        x += (r() - 0.5) * 32;
        y += (r() - 0.5) * 38;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  }, [3, 2]);
}

function bossFleshTexture() {
  let s = 5861;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  return makeTexture(512, 512, (g, w, h) => {
    // Deep warm brown-purple organic flesh base (contrasts sharply with cool cyan-teal cavern walls)
    g.fillStyle = '#24111c';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 230; i++) {
      const m = r();
      g.fillStyle = m < 0.45
        ? `rgba(${62 + r() * 32},${26 + r() * 18},${38 + r() * 24},0.42)`
        : m < 0.80
          ? `rgba(${22 + r() * 16},${8 + r() * 10},${15 + r() * 14},0.52)`
          : `rgba(${118 + r() * 44},${52 + r() * 24},${36 + r() * 22},0.26)`;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 14 + r() * 42, 20 + r() * 58, (r() - 0.5) * 0.85, 0, Math.PI * 2);
      g.fill();
    }
    // Deep organic pore hollows
    for (let i = 0; i < 74; i++) {
      const cx = r() * w, cy = r() * h, rad = 5 + r() * 15;
      const hollow = g.createRadialGradient(cx, cy, 1, cx, cy, rad);
      hollow.addColorStop(0, 'rgba(10, 3, 7, 0.78)');
      hollow.addColorStop(0.7, 'rgba(38, 16, 26, 0.28)');
      hollow.addColorStop(1, 'rgba(38, 16, 26, 0)');
      g.fillStyle = hollow;
      g.beginPath();
      g.arc(cx, cy, rad, 0, Math.PI * 2);
      g.fill();
    }
    // Subtle warm ember-ochre fibrous veins threading through dark plum flesh
    g.strokeStyle = 'rgba(218, 112, 48, 0.34)';
    g.lineWidth = 1.8;
    for (let i = 0; i < 56; i++) {
      let x = r() * w, y = r() * h;
      g.beginPath();
      g.moveTo(x, y);
      for (let st = 0; st < 7; st++) {
        x += (r() - 0.5) * 42;
        y += (r() - 0.35) * 48;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    g.strokeStyle = 'rgba(164, 88, 72, 0.24)';
    g.lineWidth = 1.1;
    for (let i = 0; i < 46; i++) {
      let x = r() * w, y = r() * h;
      g.beginPath();
      g.moveTo(x, y);
      for (let st = 0; st < 6; st++) {
        x += (r() - 0.5) * 34;
        y += (r() - 0.5) * 38;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  }, [3, 2]);
}

function bossSacTextures() {
  let s = 5903;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const W = 512;
  const H = 512;

  // Pre-generate non-radial meandering branching mycelium veins so map and emissiveMap register 1:1
  const primaryVeins = [];
  const capillaryVeins = [];
  for (let i = 0; i < 44; i++) {
    let vx = r() * W;
    let vy = r() * H;
    let ang = r() * Math.PI * 2;
    const pts = [[vx, vy]];
    const steps = 6 + Math.floor(r() * 5);
    for (let st = 0; st < steps; st++) {
      ang += (r() - 0.5) * 0.72;
      const stepLen = 14 + r() * 14;
      vx += Math.cos(ang) * stepLen;
      vy += Math.sin(ang) * stepLen;
      pts.push([vx, vy]);
    }
    primaryVeins.push(pts);

    for (let b = 1; b < pts.length - 1; b++) {
      if (r() > 0.52) continue;
      let bx = pts[b][0];
      let by = pts[b][1];
      let bang = Math.atan2(pts[b][1] - pts[b - 1][1], pts[b][0] - pts[b - 1][0])
        + (r() < 0.5 ? -1 : 1) * (0.45 + r() * 0.5);
      const bpts = [[bx, by]];
      const fSteps = 3 + Math.floor(r() * 2);
      for (let f = 0; f < fSteps; f++) {
        bang += (r() - 0.5) * 0.55;
        const flen = 9 + r() * 9;
        bx += Math.cos(bang) * flen;
        by += Math.sin(bang) * flen;
        bpts.push([bx, by]);
      }
      capillaryVeins.push(bpts);
    }
  }

  const strokeWrapped = (g, pts, pad = 8) => {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let k = 0; k < pts.length; k++) {
      const px = pts[k][0], py = pts[k][1];
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    const oxs = [0];
    if (minX < pad) oxs.push(W);
    if (maxX > W - pad) oxs.push(-W);
    const oys = [0];
    if (minY < pad) oys.push(H);
    if (maxY > H - pad) oys.push(-H);
    for (const ox of oxs) {
      for (const oy of oys) {
        g.beginPath();
        g.moveTo(pts[0][0] + ox, pts[0][1] + oy);
        for (let k = 1; k < pts.length; k++) g.lineTo(pts[k][0] + ox, pts[k][1] + oy);
        g.stroke();
      }
    }
  };

  // 1) Albedo map: warm crimson-plum organic sac tissue with bright amber/orange-red veins
  const map = makeTexture(W, H, (g, w, h) => {
    g.fillStyle = '#471b22';
    g.fillRect(0, 0, w, h);

    // Irregular organic elliptical membrane lobes & warm tissue folds (toroidally wrapped)
    for (let i = 0; i < 210; i++) {
      const m = r();
      g.fillStyle = m < 0.45
        ? `rgba(${104 + r() * 44},${38 + r() * 24},${36 + r() * 22},0.38)`
        : m < 0.80
          ? `rgba(${40 + r() * 22},${12 + r() * 12},${20 + r() * 14},0.46)`
          : `rgba(${188 + r() * 52},${92 + r() * 38},${42 + r() * 26},0.30)`;
      const cx = r() * w;
      const cy = r() * h;
      const rx = 11 + r() * 34;
      const ry = 15 + r() * 48;
      const rot = (r() - 0.5) * 1.1;
      const maxR = Math.max(rx, ry);
      const oxs = [0];
      if (cx < maxR) oxs.push(w);
      if (cx > w - maxR) oxs.push(-w);
      const oys = [0];
      if (cy < maxR) oys.push(h);
      if (cy > h - maxR) oys.push(-h);
      for (const ox of oxs) {
        for (const oy of oys) {
          g.beginPath();
          g.ellipse(cx + ox, cy + oy, rx, ry, rot, 0, Math.PI * 2);
          g.fill();
        }
      }
    }

    // Sunken dark breathing pores & alveoli scattered uniformly
    for (let i = 0; i < 64; i++) {
      const px = r() * w;
      const py = r() * h;
      const rad = 4 + r() * 9.5;
      const oxs = [0];
      if (px < rad) oxs.push(w);
      if (px > w - rad) oxs.push(-w);
      const oys = [0];
      if (py < rad) oys.push(h);
      if (py > h - rad) oys.push(-h);
      for (const ox of oxs) {
        for (const oy of oys) {
          const pore = g.createRadialGradient(px + ox, py + oy, 0.8, px + ox, py + oy, rad);
          pore.addColorStop(0.0, 'rgba(18, 6, 10, 0.78)');
          pore.addColorStop(0.65, 'rgba(54, 18, 24, 0.30)');
          pore.addColorStop(1.0, 'rgba(54, 18, 24, 0.0)');
          g.fillStyle = pore;
          g.beginPath();
          g.arc(px + ox, py + oy, rad, 0, Math.PI * 2);
          g.fill();
        }
      }
    }

    // Matching meandering warm amber/orange-red veins painted on albedo
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(255, 160, 60, 0.72)';
    g.lineWidth = 2.6;
    for (const pts of primaryVeins) strokeWrapped(g, pts, 6);
    g.strokeStyle = 'rgba(255, 106, 42, 0.50)';
    g.lineWidth = 1.4;
    for (const pts of capillaryVeins) strokeWrapped(g, pts, 4);
  }, [2, 1]);

  // 2) Dedicated warm emissiveMap: warm orange-red subcutaneous core + glowing amber/gold veins
  // so every active lung sac visibly radiates warm light even in still frames
  const emissiveMap = makeTexture(W, H, (g, w, h) => {
    g.fillStyle = '#4a1808';
    g.fillRect(0, 0, w, h);

    // Organic warm internal glow pockets so sacs read as translucent warm organs
    for (let i = 0; i < 60; i++) {
      const cx = r() * w;
      const cy = r() * h;
      const rad = 24 + r() * 54;
      const gr = g.createRadialGradient(cx, cy, 2, cx, cy, rad);
      gr.addColorStop(0.0, 'rgba(255, 122, 42, 0.42)');
      gr.addColorStop(0.55, 'rgba(210, 72, 22, 0.20)');
      gr.addColorStop(1.0, 'rgba(74, 24, 8, 0.0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(cx, cy, rad, 0, Math.PI * 2);
      g.fill();
    }

    g.lineCap = 'round';
    g.lineJoin = 'round';

    // Broad incandescent orange-red subcutaneous glow along primary veins
    g.strokeStyle = 'rgba(255, 106, 42, 0.62)';
    g.lineWidth = 7.2;
    for (const pts of primaryVeins) strokeWrapped(g, pts, 8);

    // Bright amber vein core
    g.strokeStyle = 'rgba(255, 178, 72, 0.96)';
    g.lineWidth = 3.0;
    for (const pts of primaryVeins) strokeWrapped(g, pts, 6);

    // Hot golden center filament
    g.strokeStyle = 'rgba(255, 228, 152, 0.85)';
    g.lineWidth = 1.3;
    for (const pts of primaryVeins) strokeWrapped(g, pts, 4);

    // Warm orange capillary branches
    g.strokeStyle = 'rgba(255, 142, 52, 0.78)';
    g.lineWidth = 1.5;
    for (const pts of capillaryVeins) strokeWrapped(g, pts, 4);
  }, [2, 1]);

  return { map, emissiveMap };
}

function makeBossSacGeometry(seedInit) {
  let s = seedInit;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const p1 = r() * Math.PI * 2;
  const p2 = r() * Math.PI * 2;
  const p3 = r() * Math.PI * 2;
  const p4 = r() * Math.PI * 2;
  const p5 = r() * Math.PI * 2;
  const p6 = r() * Math.PI * 2;
  const geo = new THREE.SphereGeometry(1, 28, 20);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Low-frequency organic harmonic displacement (~±10% radial amplitude) using unit direction (seam-safe)
    const h1 = Math.sin(x * 2.4 + y * 1.9 + p1) * Math.cos(z * 2.2 + p2);
    const h2 = Math.sin(y * 3.6 - z * 2.8 + p3) * Math.cos(x * 3.1 + p4);
    const h3 = Math.sin(z * 4.7 + x * 4.1 - y * 3.3 + p5) * Math.cos(y * 2.5 + p6);
    const disp = 1.0 + h1 * 0.048 + h2 * 0.032 + h3 * 0.020;
    pos.setXYZ(i, x * disp, y * disp, z * disp);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function bossWarningArcTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);

  // Soft ground-blended warm amber-orange danger band contrasting against cool cyan-teal safe circle
  const band = g.createRadialGradient(128, 36, 48, 128, 36, 206);
  band.addColorStop(0.0, 'rgba(255, 118, 42, 0.0)');
  band.addColorStop(0.36, 'rgba(255, 126, 48, 0.14)');
  band.addColorStop(0.74, 'rgba(255, 148, 56, 0.28)');
  band.addColorStop(0.88, 'rgba(255, 182, 82, 0.56)');
  band.addColorStop(0.95, 'rgba(255, 122, 46, 0.16)');
  band.addColorStop(1.0, 'rgba(235, 96, 36, 0.0)');
  g.fillStyle = band;
  g.fillRect(0, 0, 256, 256);

  // Crisp dashed warm amber arc ring marking peak inhale boundary
  g.strokeStyle = 'rgba(255, 214, 134, 0.58)';
  g.lineWidth = 2.8;
  g.setLineDash([12, 10]);
  g.beginPath();
  g.arc(128, 36, 182, 0.16 * Math.PI, 0.84 * Math.PI);
  g.stroke();

  g.globalCompositeOperation = 'destination-in';
  const hMask = g.createLinearGradient(0, 0, 256, 0);
  hMask.addColorStop(0.0, 'rgba(255,255,255,0)');
  hMask.addColorStop(0.14, 'rgba(255,255,255,1)');
  hMask.addColorStop(0.86, 'rgba(255,255,255,1)');
  hMask.addColorStop(1.0, 'rgba(255,255,255,0)');
  g.fillStyle = hMask;
  g.fillRect(0, 0, 256, 256);

  const vMask = g.createLinearGradient(0, 0, 0, 256);
  vMask.addColorStop(0.0, 'rgba(255,255,255,0)');
  vMask.addColorStop(0.14, 'rgba(255,255,255,1)');
  vMask.addColorStop(0.90, 'rgba(255,255,255,1)');
  vMask.addColorStop(1.0, 'rgba(255,255,255,0)');
  g.fillStyle = vMask;
  g.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function bossFrontierRibbonTexture() {
  let s = 5953;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 64);

  // Neutral-white luminance ribbon so material.color cleanly tints cool cyan (safe circle) OR warm amber (Boss frontier)
  const band = g.createLinearGradient(0, 0, 0, 64);
  band.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  band.addColorStop(0.24, 'rgba(235, 240, 240, 0.42)');
  band.addColorStop(0.50, 'rgba(255, 255, 255, 0.78)');
  band.addColorStop(0.76, 'rgba(235, 240, 240, 0.36)');
  band.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  g.fillStyle = band;
  g.fillRect(0, 0, 256, 64);

  // Organic mycelium seepage mottling
  for (let i = 0; i < 42; i++) {
    const px = 14 + r() * 228;
    const py = 16 + r() * 32;
    const rad = 6 + r() * 14;
    const puff = g.createRadialGradient(px, py, 0, px, py, rad);
    puff.addColorStop(0.0, `rgba(255, 255, 255, ${(0.18 + r() * 0.20).toFixed(3)})`);
    puff.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
    g.fillStyle = puff;
    g.beginPath();
    g.arc(px, py, rad, 0, Math.PI * 2);
    g.fill();
  }

  // Feather all four edges cleanly into the damp ground
  g.globalCompositeOperation = 'destination-in';
  const hMask = g.createLinearGradient(0, 0, 256, 0);
  hMask.addColorStop(0.0, 'rgba(255,255,255,0)');
  hMask.addColorStop(0.12, 'rgba(255,255,255,1)');
  hMask.addColorStop(0.88, 'rgba(255,255,255,1)');
  hMask.addColorStop(1.0, 'rgba(255,255,255,0)');
  g.fillStyle = hMask;
  g.fillRect(0, 0, 256, 64);

  const vMask = g.createLinearGradient(0, 0, 0, 64);
  vMask.addColorStop(0.0, 'rgba(255,255,255,0)');
  vMask.addColorStop(0.22, 'rgba(255,255,255,1)');
  vMask.addColorStop(0.76, 'rgba(255,255,255,1)');
  vMask.addColorStop(1.0, 'rgba(255,255,255,0)');
  g.fillStyle = vMask;
  g.fillRect(0, 0, 256, 64);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function steleTextTexture(title, lines, accent = '#7decd8') {
  let s = 7411;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 640;
  const g = c.getContext('2d');
  // Weathered dark slate surface
  g.fillStyle = '#1b2628';
  g.fillRect(0, 0, 512, 640);
  for (let i = 0; i < 1200; i++) {
    const v = 24 + Math.floor(r() * 28);
    g.fillStyle = `rgba(${v},${v + 10},${v + 12},0.35)`;
    g.fillRect(r() * 512, r() * 640, 2 + r() * 6, 2 + r() * 5);
  }
  // Carved double border
  g.strokeStyle = accent;
  g.globalAlpha = 0.55;
  g.lineWidth = 4;
  g.strokeRect(20, 20, 472, 600);
  g.lineWidth = 1.5;
  g.strokeRect(32, 32, 448, 576);
  g.globalAlpha = 1.0;

  // Title header
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = accent;
  g.font = '700 38px "Noto Sans TC", "PingFang TC", sans-serif';
  g.fillText(title, 256, 118);

  // Engraved divider
  g.strokeStyle = accent;
  g.globalAlpha = 0.42;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(86, 168);
  g.lineTo(426, 168);
  g.stroke();
  g.globalAlpha = 1.0;

  // Poem / inscription lines
  g.fillStyle = '#e8f5f0';
  g.font = '500 32px "Noto Sans TC", "PingFang TC", serif';
  const startY = lines.length <= 3 ? 280 : 250;
  const lineGap = lines.length <= 3 ? 86 : 74;
  for (let i = 0; i < lines.length; i++) {
    g.fillText(lines[i], 256, startY + i * lineGap);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function membraneDoorTexture() {
  let s = 7523;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);

  // Translucent bioluminescent mycelium film gradient (warm amber-cyan core)
  const bg = g.createRadialGradient(128, 128, 12, 128, 128, 146);
  bg.addColorStop(0.0, 'rgba(130, 232, 206, 0.56)');
  bg.addColorStop(0.45, 'rgba(66, 186, 168, 0.44)');
  bg.addColorStop(0.82, 'rgba(42, 118, 116, 0.34)');
  bg.addColorStop(1.0, 'rgba(26, 68, 72, 0.20)');
  g.fillStyle = bg;
  g.fillRect(0, 0, 256, 256);

  // Organic translucent membrane cells
  for (let i = 0; i < 42; i++) {
    const px = r() * 256, py = r() * 256, rad = 8 + r() * 24;
    const gr = g.createRadialGradient(px, py, 1, px, py, rad);
    gr.addColorStop(0, r() < 0.35 ? 'rgba(245, 190, 108, 0.30)' : 'rgba(116, 246, 222, 0.26)');
    gr.addColorStop(1, 'rgba(32, 110, 108, 0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(px, py, rad, 0, Math.PI * 2);
    g.fill();
  }

  // Fibrous interwoven mycelium veins
  g.lineCap = 'round';
  for (let i = 0; i < 34; i++) {
    let x = r() * 256, y = r() * 256;
    g.strokeStyle = i % 4 === 0 ? 'rgba(246, 198, 116, 0.46)' : 'rgba(148, 252, 232, 0.42)';
    g.lineWidth = 1.2 + r() * 1.4;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 5; k++) {
      x += (r() - 0.5) * 44;
      y += (r() - 0.5) * 44;
      g.lineTo(x, y);
    }
    g.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function lightShaftTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, 'rgba(255, 244, 210, 0.0)');
  grad.addColorStop(0.14, 'rgba(255, 240, 198, 0.55)');
  grad.addColorStop(0.62, 'rgba(252, 232, 180, 0.26)');
  grad.addColorStop(1.0, 'rgba(245, 222, 165, 0.0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
export async function startWorld() {
  const $ = (id) => document.getElementById(id);
  const canvas = $('world');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SPEC.zones.plaza.fogColor);
  scene.fog = new THREE.FogExp2(SPEC.zones.plaza.fogColor, SPEC.zones.plaza.fogDensity);

  const computeFov = (aspect) => (aspect >= 1 ? 68 : clamp(68 + (1 - aspect) * 22, 68, 80));
  const camera = new THREE.PerspectiveCamera(68, 1, 0.25, 6500);
  camera.rotation.order = 'YXZ';

  let steamMat = null;
  let innerSteamMat = null;
  let northEntrySteamMat = null;
  let isPortrait = false;
  let lastViewW = 0;
  let lastViewH = 0;
  let lastViewDpr = 0;

  function syncViewport(force = false) {
    const rect = canvas.getBoundingClientRect();
    const vv = window.visualViewport;
    const w = Math.max(1, Math.round(rect.width || vv?.width || window.innerWidth));
    const h = Math.max(1, Math.round(rect.height || vv?.height || window.innerHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    if (!force && w === lastViewW && h === lastViewH && dpr === lastViewDpr) return;
    lastViewW = w;
    lastViewH = h;
    lastViewDpr = dpr;
    renderer.setPixelRatio(dpr);
    // Keep updateStyle = false so CSS (position: fixed; inset: 0; 100%/100dvh) owns display sizing on mobile Safari.
    renderer.setSize(w, h, false);
    const aspect = w / h;
    isPortrait = aspect < 1;
    camera.aspect = aspect;
    camera.fov = computeFov(aspect);
    camera.updateProjectionMatrix();
    if (steamMat) {
      steamMat.size = isPortrait ? 1.02 : 1.28;
    }
    if (innerSteamMat) {
      innerSteamMat.size = isPortrait ? 0.92 : 1.18;
    }
    if (northEntrySteamMat) {
      northEntrySteamMat.size = isPortrait ? 1.26 : 1.56;
    }
  }
  syncViewport(true);

  // Spatial lighting architecture:
  // Global hemiLight + dirLight stay at the dim humid cavern baseline (zero outerMix switching)
  // so the Glow Mat Belt is always dark cyan-teal even when viewed from the Sterile Ring / Gate.
  const hemiLight = new THREE.HemisphereLight(0x1f525a, 0x0b1c1f, 0.60);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0x458b94, 0.22);
  dirLight.position.set(45, 95, 35);
  scene.add(dirLight);
  scene.add(dirLight.target);

  // Spatial Sterile Ring Plaza lights (always active, physically confined to the plaza skylight
  // so the plaza stays dry & luminous white even when viewed back through the Fumigation Gate).
  const plazaSun = new THREE.SpotLight(0xfffaf0, 16.5, 86, 0.69, 0.24, 0.42);
  plazaSun.position.set(8, 46, 5);
  plazaSun.target.position.set(0, 0, 1);
  scene.add(plazaSun);
  scene.add(plazaSun.target);

  const plazaFill = new THREE.PointLight(0xfff7e8, 22.0, 42.5, 0.72);
  plazaFill.position.set(0, 15, 0);
  scene.add(plazaFill);

  const plazaNorthFill = new THREE.PointLight(0xfff8ec, 21.0, 28.5, 0.78);
  plazaNorthFill.position.set(0, 11.5, -13.5);
  scene.add(plazaNorthFill);

  const plazaSouthFill = new THREE.PointLight(0xfff6e6, 18.0, 32.0, 0.82);
  plazaSouthFill.position.set(0, 12, 18);
  scene.add(plazaSouthFill);

  // ─── Shared Sky (docs/shared/sky, relative path) ──────────────────────────
  let sky = null;
  const skyClock = new AincradClock(); // Real time (JST) by default
  let skyPreviewMode = 0; // 0: real JST, 1: night preview, 2: noon preview

  async function initSharedSky() {
    try {
      await loadStarData();
      const rawPreset = await loadPreset('../../shared/sky/presets/floor-005.json');
      // Unify the Sterile Ring skylight dome across the full hemisphere so the sky has
      // one consistent time-of-day gradient from every player position and viewing angle
      // (outer belt is physically enclosed by 3D cavern rock, so no 360 m blocked proxy ring
      // or distant crater projection disk creates position-dependent two-tone bands).
      const skyPreset = {
        ...rawPreset,
        dome: {
          ...rawPreset.dome,
          areas: [
            { shape: 'disk', center: [0, 0], radiusM: 500000, show: 'projection' },
          ],
          edgeFeatherM: 60,
          seams: 0.0,
        },
        atmosphere: {
          ...rawPreset.atmosphere,
          exposure: 0.96,
          tint: '#eef6f7',
          gradient: {
            mix: 0.30,
            day: { zenith: '#5688a8', horizon: '#cfe0e2' },
            dusk: { zenith: '#2a3e50', horizon: '#967c68' },
            night: { zenith: '#07131c', horizon: '#122a33' },
          },
        },
        fog: {
          ...rawPreset.fog,
          color: null, // derive natural time-of-day horizon haze rather than dark cavern #1b3d42
          horizonHaze: 0.45,
        },
      };
      sky = new AincradSky({ renderer, scene, camera, preset: skyPreset });
    } catch (err) {
      console.warn('[floor-005] Shared sky fallback:', err);
    }
  }
  initSharedSky();

  // ─── Colliders Registry ───────────────────────────────────────────────────
  const boxColliders = [];    // { minX, maxX, minZ, maxZ }
  const circleColliders = []; // { x, z, r }
  const addBoxCollider = (cx, cz, sx, sz) => {
    boxColliders.push({ minX: cx - sx / 2, maxX: cx + sx / 2, minZ: cz - sz / 2, maxZ: cz + sz / 2 });
  };
  const addCircleCollider = (x, z, r) => circleColliders.push({ x, z, r });

  // ─── Shared Materials ─────────────────────────────────────────────────────
  const limeFloorTex = limeSlabTexture();
  const limeWallTex = limeWallTexture();
  // Subtle baked daylight sky-bounce on Sterile Ring limestone keeps shaded courtyard faces crisp dry white.
  const limeFloorMat = new THREE.MeshStandardMaterial({
    map: limeFloorTex,
    emissive: 0xfff8ec,
    emissiveMap: limeFloorTex,
    emissiveIntensity: 0.22,
    roughness: 0.88,
    metalness: 0.02,
  });
  const limeWallMat = new THREE.MeshStandardMaterial({
    map: limeWallTex,
    emissive: 0xfff8ec,
    emissiveMap: limeWallTex,
    emissiveIntensity: 0.22,
    roughness: 0.86,
    metalness: 0.03,
  });
  const limeTrimMat = new THREE.MeshStandardMaterial({
    color: 0xcbc5b6,
    emissive: 0xe6e0d0,
    emissiveIntensity: 0.18,
    roughness: 0.78,
  });
  // Transitional corridor materials for the Fumigation Gate (dimmer & damper than the sunlit plaza)
  const gateFloorTex = gateFloorTexture();
  const gateFloorMat = new THREE.MeshStandardMaterial({
    map: gateFloorTex,
    emissive: 0xd8d4c8,
    emissiveMap: gateFloorTex,
    emissiveIntensity: 0.06,
    roughness: 0.84,
    metalness: 0.03,
  });
  const gateWallMat = new THREE.MeshStandardMaterial({
    map: limeWallTex,
    emissive: 0xc8c8c0,
    emissiveMap: limeWallTex,
    emissiveIntensity: 0.04,
    roughness: 0.88,
    metalness: 0.04,
  });
  const gateTrimMat = new THREE.MeshStandardMaterial({
    color: 0xb8b3a6,
    emissive: 0x9c988d,
    emissiveIntensity: 0.04,
    roughness: 0.80,
  });
  const feltNorthTex = feltWalkwayTexture([1, 6], 'x');
  const feltEastTex = feltWalkwayTexture([4, 1], 'y');
  const feltMat = new THREE.MeshStandardMaterial({
    map: feltNorthTex,
    emissive: 0xd8d0be,
    emissiveMap: feltNorthTex,
    emissiveIntensity: 0.16,
    roughness: 0.95,
  });
  const feltEastMat = new THREE.MeshStandardMaterial({
    map: feltEastTex,
    emissive: 0xd8d0be,
    emissiveMap: feltEastTex,
    emissiveIntensity: 0.16,
    roughness: 0.95,
  });
  const roofSlateMat = new THREE.MeshStandardMaterial({
    color: 0x5c6362,
    emissive: 0x2b3130,
    emissiveIntensity: 0.15,
    roughness: 0.82,
  });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xb38e52, metalness: 0.78, roughness: 0.34 });
  const warmLampMat = new THREE.MeshBasicMaterial({ color: 0xfff0cc });
  const ruinGroundTex = dampRuinGroundTexture();
  const ruinGroundMat = new THREE.MeshStandardMaterial({
    map: ruinGroundTex,
    emissive: 0x8cc8c4,
    emissiveMap: ruinGroundTex,
    emissiveIntensity: 0.72,
    roughness: 0.68,
    metalness: 0.06,
  });
  const ruinWallMat = new THREE.MeshStandardMaterial({ map: ruinStoneTexture(), roughness: 0.92, metalness: 0.05 });

  // ─── 1. Sterile Ring Plaza (無菌圈廣場) ──────────────────────────────────
  // Solid raised limestone plinth (top y = 0.08, 8 cm above outerGround y = 0) prevents mobile Z-fighting.
  const plazaDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(SPEC.plazaRadius + 0.8, SPEC.plazaRadius + 1.0, 0.16, 64),
    limeFloorMat
  );
  plazaDisc.position.y = 0.0;
  scene.add(plazaDisc);

  // Quiet felt-lined walkways inside the Sterile Ring with clean limestone curbs & gate landing transition
  const northWalk = new THREE.Mesh(new THREE.BoxGeometry(5.36, 0.023, 27.6), feltMat);
  northWalk.position.set(0, 0.0795, -14.8);
  scene.add(northWalk);

  for (const side of [-1, 1]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.027, 24.0), limeTrimMat);
    curb.position.set(side * 2.8, 0.0815, -16.6);
    scene.add(curb);
  }

  // Full-corridor limestone threshold landing bridging northWalk (z=-28.6) into gateFloor (z=-29.5)
  const plazaThresholdTex = gateFloorTex.clone();
  plazaThresholdTex.needsUpdate = true;
  plazaThresholdTex.repeat.set(2, 0.25);
  const plazaThresholdMat = new THREE.MeshStandardMaterial({
    map: plazaThresholdTex,
    color: 0xdedad0,
    emissive: 0xebe6da,
    emissiveMap: plazaThresholdTex,
    emissiveIntensity: 0.16,
    roughness: 0.84,
    metalness: 0.02,
  });
  const southGateThreshold = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.027, 0.90), plazaThresholdMat);
  southGateThreshold.position.set(0, 0.0815, -29.05);
  scene.add(southGateThreshold);

  const southThresholdBarMat = new THREE.MeshStandardMaterial({
    color: 0xa69474,
    emissive: 0x5c5240,
    emissiveIntensity: 0.14,
    roughness: 0.52,
    metalness: 0.38,
  });
  const gateSouthBar = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.020, 0.16), southThresholdBarMat);
  gateSouthBar.position.set(0, 0.098, -29.50);
  scene.add(gateSouthBar);

  // East felt walkway starts flush outside northWalk's east curb (zero coplanar overlap)
  const eastWalk = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.023, 3.4), feltEastMat);
  eastWalk.position.set(10.22, 0.0795, -4);
  scene.add(eastWalk);

  for (const ez of [-5.8, -2.2]) {
    const eCurb = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.027, 0.20), limeTrimMat);
    eCurb.position.set(10.22, 0.0815, ez);
    scene.add(eCurb);
  }

  // Circular 6 m lime-white perimeter wall (with North opening for Fumigation Gate)
  const wallSegs = 40;
  const openHalfAngle = Math.asin((SPEC.gateHalfW + 0.9) / SPEC.plazaRadius);
  for (let i = 0; i < wallSegs; i++) {
    const a0 = (i / wallSegs) * Math.PI * 2;
    const a1 = ((i + 1) / wallSegs) * Math.PI * 2;
    const am = (a0 + a1) * 0.5;
    // North is -Z -> angle around PI (x = sin(a)*R, z = cos(a)*R => north at a = PI)
    const distFromNorth = Math.abs(Math.atan2(Math.sin(am - Math.PI), Math.cos(am - Math.PI)));
    if (distFromNorth < openHalfAngle) continue;

    const segLen = 2 * SPEC.plazaRadius * Math.sin((a1 - a0) * 0.5) + 0.45;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(segLen, 6.2, 1.4), limeWallMat);
    wall.position.set(Math.sin(am) * SPEC.plazaRadius, 3.1, Math.cos(am) * SPEC.plazaRadius);
    wall.rotation.y = am;
    scene.add(wall);

    // Capstone & buttress pilaster every second segment
    const cap = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.1, 0.45, 1.75), limeTrimMat);
    cap.position.set(Math.sin(am) * SPEC.plazaRadius, 6.35, Math.cos(am) * SPEC.plazaRadius);
    cap.rotation.y = am;
    scene.add(cap);

    if (i % 2 === 0) {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(1.1, 6.6, 1.9), limeTrimMat);
      pilaster.position.set(Math.sin(a0) * (SPEC.plazaRadius - 0.1), 3.3, Math.cos(a0) * (SPEC.plazaRadius - 0.1));
      pilaster.rotation.y = a0;
      scene.add(pilaster);
    }
  }

  // Sealed South Fumigation Gate facade (visual symmetry matching lore: N/S gates)
  const southGate = new THREE.Group();
  southGate.position.set(0, 0, SPEC.plazaRadius - 0.4);
  const sLintel = new THREE.Mesh(new THREE.BoxGeometry(10.5, 7.6, 2.2), limeWallMat);
  sLintel.position.y = 3.8;
  southGate.add(sLintel);
  const sDoor = new THREE.Mesh(new THREE.BoxGeometry(5.2, 4.8, 2.4), new THREE.MeshStandardMaterial({ color: 0x6f6a60, roughness: 0.85 }));
  sDoor.position.y = 2.4;
  southGate.add(sDoor);
  const sSign = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.25), new THREE.MeshBasicMaterial({ map: signTexture('南熏蒸門（檢修中）', 'SOUTH FUMIGATION GATE') }));
  sSign.position.set(0, 5.9, -1.16);
  sSign.rotation.y = Math.PI;
  southGate.add(sSign);
  scene.add(southGate);

  // Transfer Gate (轉移門) at origin (0, 0)
  const gateGroup = new THREE.Group();
  const dais1 = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 5.3, 0.35, 32), limeTrimMat);
  dais1.position.y = 0.175;
  gateGroup.add(dais1);
  const dais2 = new THREE.Mesh(new THREE.CylinderGeometry(3.7, 4.0, 0.25, 32), limeFloorMat);
  dais2.position.y = 0.47;
  gateGroup.add(dais2);
  for (const sx of [-3.1, 3.1]) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.95, 5.8, 0.95), limeWallMat);
    pylon.position.set(sx, 3.3, 0);
    gateGroup.add(pylon);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 5.2, 1.15), brassMat);
    fin.position.set(sx, 3.3, 0);
    gateGroup.add(fin);
    addCircleCollider(sx, 0, 0.72);
  }
  const gateBeam = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.7, 1.15), limeTrimMat);
  gateBeam.position.set(0, 6.25, 0);
  gateGroup.add(gateBeam);

  const portalRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.35, 0.14, 12, 48),
    new THREE.MeshBasicMaterial({ color: 0x9de6f5 })
  );
  portalRing.position.set(0, 3.35, 0);
  gateGroup.add(portalRing);

  const portalVeil = new THREE.Mesh(
    new THREE.CircleGeometry(2.22, 36),
    new THREE.MeshBasicMaterial({ color: 0xbaf0fa, transparent: true, opacity: 0.24, side: THREE.DoubleSide })
  );
  portalVeil.position.set(0, 3.35, 0);
  gateGroup.add(portalVeil);
  scene.add(gateGroup);

  // Culture Hall (培養槽大廳) — East-Northeast of plaza
  function buildCultureHall(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = -Math.PI / 2 - 0.18;

    const body = new THREE.Mesh(new THREE.BoxGeometry(13, 6.4, 8.2), limeWallMat);
    body.position.y = 3.2;
    g.add(body);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.65, 8.8), roofSlateMat);
    roof.position.y = 6.65;
    g.add(roof);
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 3.2, 10), limeTrimMat);
    chimney.position.set(4.5, 8.1, -1.8);
    g.add(chimney);

    // Viewing bay windows with glowing culture vat silhouettes
    const bayMat = new THREE.MeshBasicMaterial({ color: 0x2a3335 });
    const vatMat = new THREE.MeshBasicMaterial({ color: 0xffe0a6 });
    for (const bx of [-3.6, 0, 3.6]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.7, 0.25), bayMat);
      frame.position.set(bx, 2.7, 4.12);
      g.add(frame);
      const vat = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.9, 12), vatMat);
      vat.position.set(bx, 2.55, 4.22);
      g.add(vat);
    }

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 1.55),
      new THREE.MeshBasicMaterial({ map: signTexture('培養槽大廳', 'CULTURE HALL · STERILE VATS') })
    );
    sign.position.set(0, 5.15, 4.18);
    g.add(sign);

    scene.add(g);
    addBoxCollider(x, z, 9.2, 13.4);
  }
  buildCultureHall(20.5, -10.5);

  // Interactive Culture Vat (可互動培養槽) in front of Culture Hall
  const CULTURE_VAT_POS = { x: 13.4, z: -10.5 };
  const CULTURE_INTERACT_RADIUS = 2.5;
  const CULTURE_DURATION_SEC = 20;
  const CULTURE_STRAINS = [
    {
      id: 'stillmoss',
      name: '靜苔',
      product: '培養抑制劑',
      desc: '外環北隘口岩縫採集・清除堵塞通道菌毯（原設 12 小時）',
      hex: '#38d49c',
      liquidColor: 0x38d49c,
      emissiveColor: 0x1ea878,
    },
    {
      id: 'glowcup',
      name: '螢盞菌',
      product: '菌燈油',
      desc: '螢光菌毯外環採集・穩定冷光照明燃料（原設 4 小時）',
      hex: '#4ef0e0',
      liquidColor: 0x4ef0e0,
      emissiveColor: 0x22d0c4,
    },
    {
      id: 'rustthread',
      name: '鐵鏽絲',
      product: '礦脈探測液',
      desc: '遺物挖掘場 D1–D2 採集・顯示 20 m 內金屬礦點（原設 8 小時）',
      hex: '#e89b48',
      liquidColor: 0xe89b48,
      emissiveColor: 0xc86e20,
    },
  ];
  const CULTURE_IDLE_LIQUID_COL = new THREE.Color(0x9db8b0);
  const CULTURE_IDLE_EMISSIVE_COL = new THREE.Color(0x365c56);
  const CULTURE_IDLE_RING_COL = new THREE.Color(0x6c8a84);

  function buildInteractiveCultureVat(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0.08, z);
    g.rotation.y = -Math.PI / 2 + 0.48;

    // Limestone plinth & brass collar
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.06, 0.34, 24), limeTrimMat);
    plinth.position.y = 0.17;
    g.add(plinth);
    const lowerCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.82, 0.18, 24), brassMat);
    lowerCollar.position.y = 0.43;
    g.add(lowerCollar);

    // Glowing culture liquid column & bright top meniscus (animated in tick)
    const liquidMat = new THREE.MeshStandardMaterial({
      color: CULTURE_IDLE_LIQUID_COL.clone(),
      emissive: CULTURE_IDLE_EMISSIVE_COL.clone(),
      emissiveIntensity: 0.42,
      roughness: 0.25,
      metalness: 0.05,
      transparent: true,
      opacity: 0.88,
    });
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 1.0, 24), liquidMat);
    liquid.position.y = 0.52 + 0.28;
    liquid.scale.y = 0.56;
    g.add(liquid);

    const meniscusMat = new THREE.MeshStandardMaterial({
      color: 0xdffaf2,
      emissive: CULTURE_IDLE_EMISSIVE_COL.clone(),
      emissiveIntensity: 0.78,
      roughness: 0.18,
      metalness: 0.05,
    });
    const meniscus = new THREE.Mesh(new THREE.CylinderGeometry(0.568, 0.568, 0.045, 24), meniscusMat);
    meniscus.position.y = 0.52 + 0.56;
    g.add(meniscus);

    // Translucent glass vat wall
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xdff5f0,
      emissive: 0x3b5854,
      emissiveIntensity: 0.08,
      roughness: 0.12,
      metalness: 0.16,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 1.72, 24), glassMat);
    glass.position.y = 1.38;
    g.add(glass);

    // Brass frame struts, top lid & glowing status ring
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 1.82, 8), brassMat);
      strut.position.set(Math.cos(a) * 0.71, 1.38, Math.sin(a) * 0.71);
      g.add(strut);
    }
    const upperCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.77, 0.74, 0.18, 24), brassMat);
    upperCollar.position.y = 2.28;
    g.add(upperCollar);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), brassMat);
    dome.position.y = 2.36;
    g.add(dome);

    const statusRingMat = new THREE.MeshStandardMaterial({
      color: CULTURE_IDLE_RING_COL.clone(),
      emissive: CULTURE_IDLE_RING_COL.clone(),
      emissiveIntensity: 0.45,
      roughness: 0.3,
      metalness: 0.2,
    });
    const statusRing = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.036, 10, 32), statusRingMat);
    statusRing.rotation.x = Math.PI / 2;
    statusRing.position.y = 2.28;
    g.add(statusRing);

    // Overhead signboard「培養槽」(readable from both front & back)
    for (const sx of [-0.62, 0.62]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.62, 8), brassMat);
      post.position.set(sx, 2.62, 0);
      g.add(post);
    }
    const signBack = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.62, 0.08), roofSlateMat);
    signBack.position.set(0, 3.04, 0);
    g.add(signBack);
    const vatSignMat = new THREE.MeshBasicMaterial({
      map: signTexture('培養槽', 'CULTURE VAT · STERILE', '#1e2829', '#eef4ee', '#5ce8cf'),
    });
    const signFront = new THREE.Mesh(new THREE.PlaneGeometry(1.78, 0.56), vatSignMat);
    signFront.position.set(0, 3.04, 0.046);
    g.add(signFront);
    const signRear = new THREE.Mesh(new THREE.PlaneGeometry(1.78, 0.56), vatSignMat);
    signRear.position.set(0, 3.04, -0.046);
    signRear.rotation.y = Math.PI;
    g.add(signRear);

    scene.add(g);
    addCircleCollider(x, z, 0.85);
    return { liquid, liquidMat, meniscus, meniscusMat, statusRingMat };
  }
  const vatVisuals = buildInteractiveCultureVat(CULTURE_VAT_POS.x, CULTURE_VAT_POS.z);

  // Titration Hall (滴定廳・藥劑師公會) — East-Southeast of plaza
  function buildTitrationHall(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = -Math.PI / 2 + 0.35;

    const body = new THREE.Mesh(new THREE.BoxGeometry(10.8, 5.6, 7.2), limeWallMat);
    body.position.y = 2.8;
    g.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 2.4, 4), roofSlateMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 6.75;
    g.add(roof);

    for (const wx of [-3.0, 3.0]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.1), warmLampMat);
      win.position.set(wx, 2.7, 3.63);
      g.add(win);
    }
    const door = new THREE.Mesh(new THREE.BoxGeometry(2.1, 3.2, 0.2), new THREE.MeshStandardMaterial({ color: 0x5c4c3c, roughness: 0.85 }));
    door.position.set(0, 1.6, 3.62);
    g.add(door);

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 1.4),
      new THREE.MeshBasicMaterial({ map: signTexture('滴定廳', 'TITRATION HALL · APOTHECARY') })
    );
    sign.position.set(0, 4.55, 3.66);
    g.add(sign);

    scene.add(g);
    addBoxCollider(x, z, 8.6, 10.6);
  }
  buildTitrationHall(18.5, 13.5);

  // Logout Monolith (登出石碑 — quiet small Easter egg volume at West edge; no HUD CTA, no big banner)
  (function buildLogoutMonolith(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = Math.PI / 2 - 0.14;

    const grayStone = new THREE.MeshStandardMaterial({ color: 0x7c8080, roughness: 0.92, metalness: 0.04 });
    const darkRecess = new THREE.MeshStandardMaterial({ color: 0x434849, roughness: 0.85 });
    const buttonStone = new THREE.MeshStandardMaterial({ color: 0x9aa09e, roughness: 0.65, metalness: 0.12 });

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.36, 1.45), limeTrimMat);
    plinth.position.y = 0.18;
    g.add(plinth);

    const stele = new THREE.Mesh(new THREE.BoxGeometry(1.42, 4.15, 0.68), grayStone);
    stele.position.y = 2.36;
    g.add(stele);

    // Subtle recessed circular button on front face
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.08, 24), darkRecess);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 1.48, 0.34);
    g.add(rim);

    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 24), buttonStone);
    btn.rotation.x = Math.PI / 2;
    btn.position.set(0, 1.48, 0.37);
    g.add(btn);

    scene.add(g);
    addBoxCollider(x, z, 1.9, 2.3);
  })(-21.5, -4.5);

  // Sterile Ring Stone Lanterns along the walkway & plaza rim
  const lanternCoords = [
    [-4.8, -10], [4.8, -10], [-4.8, -22], [4.8, -22],
    [-12, 8], [10, 4], [-14, -15],
  ];
  for (const [lx, lz] of lanternCoords) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 3.2, 8), limeTrimMat);
    post.position.set(lx, 1.6, lz);
    scene.add(post);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), warmLampMat);
    bulb.position.set(lx, 3.35, lz);
    scene.add(bulb);
    addCircleCollider(lx, lz, 0.38);
  }

  // ─── 2. North Fumigation Gate (北熏蒸門) ─────────────────────────────────
  const fGate = new THREE.Group();
  const gateMidZ = (SPEC.gateSouthZ + SPEC.gateNorthZ) * 0.5; // -36
  const gateLen = Math.abs(SPEC.gateNorthZ - SPEC.gateSouthZ); // 11 m

  // Dry-to-damp threshold slab inside the corridor (top y = 0.10: cleanly above plazaDisc 0.08 & outerGround 0.00)
  const gateFloor = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.18, gateLen + 2), gateFloorMat);
  gateFloor.position.set(0, 0.01, gateMidZ);
  fGate.add(gateFloor);

  // North exit threshold bar & weathered damp step apron (smoothly steps gateFloor y=0.10 -> step y=0.08 -> flagstones y=0.065)
  const northThresholdBarMat = new THREE.MeshStandardMaterial({
    color: 0x6f7c78,
    emissive: 0x2a3b3b,
    emissiveIntensity: 0.30,
    roughness: 0.58,
    metalness: 0.32,
  });
  const gateNorthBar = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.020, 0.16), northThresholdBarMat);
  gateNorthBar.position.set(0, 0.098, -42.50);
  fGate.add(gateNorthBar);

  const northStepTex = flagstoneTexture([3, 1]);
  const northStepMat = new THREE.MeshStandardMaterial({
    map: northStepTex,
    color: 0xbfc8c6,
    emissive: 0x4c7072,
    emissiveMap: northStepTex,
    emissiveIntensity: 0.38,
    roughness: 0.64,
    metalness: 0.07,
  });
  const northExitStep = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.12, 1.05), northStepMat);
  northExitStep.position.set(0, 0.020, -43.025);
  fGate.add(northExitStep);

  // Twin heavy gate walls & watch towers flanking the corridor
  for (const side of [-1, 1]) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(3.4, 8.6, gateLen + 1.2), gateWallMat);
    tower.position.set(side * 6.0, 4.3, gateMidZ);
    fGate.add(tower);
    addBoxCollider(side * 6.0, gateMidZ, 3.4, gateLen + 1.2);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.5, gateLen + 1.5), gateTrimMat);
    trim.position.set(side * 6.0, 8.75, gateMidZ);
    fGate.add(trim);

    // Brass steam pipes lining the inside of the fumigation corridor
    for (const pz of [-32.5, -36, -39.5]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 4.8, 8), brassMat);
      pipe.position.set(side * 4.22, 2.4, pz);
      fGate.add(pipe);
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 0.35, 8), brassMat);
      nozzle.rotation.z = side * Math.PI / 2;
      nozzle.position.set(side * 4.02, 1.35, pz);
      fGate.add(nozzle);
    }
  }

  // Overhead corridor roof & lintel arches
  const gateRoof = new THREE.Mesh(new THREE.BoxGeometry(10.8, 1.4, gateLen + 1.0), gateWallMat);
  gateRoof.position.set(0, 6.2, gateMidZ);
  fGate.add(gateRoof);

  const northGateSign = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 1.5),
    new THREE.MeshBasicMaterial({ map: signTexture('北熏蒸門', 'NORTH FUMIGATION GATE · STERILE BOUNDARY') })
  );
  northGateSign.position.set(0, 6.25, SPEC.gateSouthZ + 0.55);
  fGate.add(northGateSign);

  const outerGateSign = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 1.5),
    new THREE.MeshBasicMaterial({ map: signTexture('無菌圈入口', 'STERILE RING · FUMIGATION CHAMBER', '#1a2b2d', '#d6f0ea', '#5ce8cf') })
  );
  outerGateSign.position.set(0, 6.25, SPEC.gateNorthZ - 0.55);
  outerGateSign.rotation.y = Math.PI;
  fGate.add(outerGateSign);

  // Hanging copper disinfection bell inside the gate
  const bellGeo = new THREE.LatheGeometry(
    [[0, 0.45], [0.12, 0.42], [0.22, 0.28], [0.28, 0.1], [0.35, 0]].map(([r, y]) => new THREE.Vector2(r, y)),
    16
  );
  const gateBell = new THREE.Mesh(bellGeo, brassMat);
  gateBell.position.set(0, 4.75, gateMidZ);
  fGate.add(gateBell);
  const bellRope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), brassMat);
  bellRope.position.set(0, 5.4, gateMidZ);
  fGate.add(bellRope);

  const gateLight = new THREE.PointLight(0xffdfaa, 2.8, 13.5, 1.3);
  gateLight.position.set(0, 5.1, gateMidZ);
  fGate.add(gateLight);
  scene.add(fGate);

  // Steam / Mist particle curtain inside the Fumigation Gate
  // Two-layer design: ambient nozzle curtain + inner sightline enveloping mist that intensifies inside the chamber
  const steamTex = softRadialTexture(
    'rgba(224, 238, 234, 0.62)',
    'rgba(216, 232, 228, 0)',
    0.42,
    'rgba(220, 235, 231, 0.30)'
  );
  const steamCount = 128;
  const steamGeo = new THREE.BufferGeometry();
  const steamPos = new Float32Array(steamCount * 3);
  const steamVel = new Float32Array(steamCount);
  const pickSteamX = () => {
    if (rand() < 0.54) {
      const side = rand() < 0.5 ? -1 : 1;
      return side * (1.15 + rand() * 2.55);
    }
    return (rand() - 0.5) * 3.4;
  };
  for (let i = 0; i < steamCount; i++) {
    steamPos[i * 3] = pickSteamX();
    steamPos[i * 3 + 1] = 0.2 + rand() * 3.8;
    steamPos[i * 3 + 2] = SPEC.gateNorthZ + 0.35 + rand() * (gateLen - 0.7);
    steamVel[i] = 0.42 + rand() * 0.72;
  }
  steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPos, 3));
  steamMat = new THREE.PointsMaterial({
    map: steamTex,
    color: 0xc2d8d2,
    size: isPortrait ? 1.02 : 1.28,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const steamParticles = new THREE.Points(steamGeo, steamMat);
  scene.add(steamParticles);

  // Inner enveloping disinfection mist: focused along the center sightline, fades in smoothly as the player enters
  const innerSteamCount = 96;
  const innerSteamGeo = new THREE.BufferGeometry();
  const innerSteamPos = new Float32Array(innerSteamCount * 3);
  const innerSteamVel = new Float32Array(innerSteamCount);
  const pickInnerSteamX = () => {
    if (rand() < 0.68) {
      return (rand() - 0.5) * 3.2;
    }
    const side = rand() < 0.5 ? -1 : 1;
    return side * (1.3 + rand() * 2.1);
  };
  for (let i = 0; i < innerSteamCount; i++) {
    innerSteamPos[i * 3] = pickInnerSteamX();
    innerSteamPos[i * 3 + 1] = 0.3 + rand() * 3.3;
    innerSteamPos[i * 3 + 2] = SPEC.gateNorthZ + 0.8 + rand() * (gateLen - 1.6);
    innerSteamVel[i] = 0.36 + rand() * 0.64;
  }
  innerSteamGeo.setAttribute('position', new THREE.BufferAttribute(innerSteamPos, 3));
  innerSteamMat = new THREE.PointsMaterial({
    map: steamTex,
    color: 0xcfe2dc,
    size: isPortrait ? 0.92 : 1.18,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const innerSteamParticles = new THREE.Points(innerSteamGeo, innerSteamMat);
  innerSteamParticles.visible = false;
  scene.add(innerSteamParticles);

  // North entrance spill steam: warm corridor vapor spilling across the north threshold into the
  // cool cavern so approaching the Fumigation Gate from the Glow Mat Belt clearly shows active mist
  // without washing out or blocking the doorway frame, brass pipes, copper bell, or plaza beyond.
  const northEntrySteamCount = 72;
  const northEntrySteamGeo = new THREE.BufferGeometry();
  const northEntrySteamPos = new Float32Array(northEntrySteamCount * 3);
  const northEntrySteamVel = new Float32Array(northEntrySteamCount);
  const pickNorthEntryX = () => {
    if (rand() < 0.56) {
      const side = rand() < 0.5 ? -1 : 1;
      return side * (1.05 + rand() * 2.55);
    }
    return (rand() - 0.5) * 3.5;
  };
  for (let i = 0; i < northEntrySteamCount; i++) {
    northEntrySteamPos[i * 3] = pickNorthEntryX();
    northEntrySteamPos[i * 3 + 1] = 0.16 + rand() * 3.85;
    northEntrySteamPos[i * 3 + 2] = SPEC.gateNorthZ - 1.7 + rand() * 6.0; // -43.2 .. -37.2
    northEntrySteamVel[i] = 0.34 + rand() * 0.58;
  }
  northEntrySteamGeo.setAttribute('position', new THREE.BufferAttribute(northEntrySteamPos, 3));
  northEntrySteamMat = new THREE.PointsMaterial({
    map: steamTex,
    color: 0x8fb5b0,
    size: isPortrait ? 1.26 : 1.56,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const northEntrySteamParticles = new THREE.Points(northEntrySteamGeo, northEntrySteamMat);
  scene.add(northEntrySteamParticles);

  // Symmetrical low-density doorway mist veils near north & south brass nozzles:
  // softly reveal corridor vapor against both the bright sunlit plaza and the dark cavern
  // while fading smoothly on camera proximity and inside-gate depth (zero flat-plane pop).
  const mistVeilTex = mistCurtainTexture();
  const mistVeils = [
    { z: -39.0, baseOpacity: 0.34, driftPhase: 0.0 },
    { z: -33.0, baseOpacity: 0.24, driftPhase: 2.1 },
  ].map((cfg) => {
    const mat = new THREE.MeshBasicMaterial({
      map: mistVeilTex,
      color: 0x8fb5b0,
      transparent: true,
      opacity: cfg.baseOpacity,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 5.4), mat);
    mesh.position.set(0, 2.65, cfg.z);
    scene.add(mesh);
    return { ...cfg, mat, mesh };
  });

  // ─── 3. Glow Mat Belt Outer Ring Segment (螢光菌毯外環・擴大野外遺跡區) ──
  // Continuous subdivided base ground covering enlarged outer belt (x ±58, z -175) and plaza exterior (zero void gaps)
  const outerGround = new THREE.Mesh(new THREE.PlaneGeometry(240, 280, 32, 36), ruinGroundMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.set(0, 0, -85);
  scene.add(outerGround);

  // Cracked damp ruin flagstones forming the north road out of the gate (top y = 0.065, cleanly above outerGround & glow patches)
  const flagstoneTex = flagstoneTexture([1, 1]);
  const flagstoneMat = new THREE.MeshStandardMaterial({
    map: flagstoneTex,
    emissive: 0x528286,
    emissiveMap: flagstoneTex,
    emissiveIntensity: 0.56,
    roughness: 0.56,
    metalness: 0.08,
  });
  for (let z = -43.4; z >= -106; z -= 3.2) {
    const curveX = Math.sin((z + 43) * 0.055) * 3.4;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(3.8 + rand() * 1.1, 0.11, 2.3 + rand() * 0.4), flagstoneMat);
    slab.position.set(curveX + (rand() - 0.5) * 0.4, 0.01, z);
    slab.rotation.y = (rand() - 0.5) * 0.12;
    scene.add(slab);
  }
  // Broken ancient ruin flagstones continuing seamlessly through the former clearing deeper north
  for (let z = -109.2; z >= -171; z -= 3.6) {
    const curveX = Math.sin((z + 43) * 0.042) * 5.2;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(3.4 + rand() * 1.2, 0.10, 2.1 + rand() * 0.5), flagstoneMat);
    slab.position.set(curveX + (rand() - 0.5) * 0.8, 0.01, z);
    slab.rotation.y = (rand() - 0.5) * 0.22;
    scene.add(slab);
  }
  // Weathered lateral stepping flagstones westward into outer ruins (free exploration, non-linear)
  for (let x = -14; x >= -50; x -= 4.2) {
    const zCurve = -118 + Math.sin(x * 0.09) * 7.5;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(2.6 + rand() * 0.8, 0.10, 2.2 + rand() * 0.6), flagstoneMat);
    slab.position.set(x, 0.01, zCurve + (rand() - 0.5) * 0.9);
    slab.rotation.y = (rand() - 0.5) * 0.35;
    scene.add(slab);
  }

  // Bioluminescent mycelium mat patches on the damp ground (soft feathered glow, positioned clear of flagstones & gate exit)
  const glowMats = [];
  const matPatchTex = myceliumGlowPatchTexture();
  const matPalette = [0x26d4b2, 0x32bede, 0x3ed89a];
  for (let i = 0; i < 46; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const rZ = rand();
    const rRoad = rand();
    const rSpread = rand();
    const rRad = rand();
    const rOp = rand();
    const rRot = rand();
    const rPhase = rand();

    const radius = 1.35 + rRad * 1.85;
    const zMax = -45.5 - radius * 0.55;
    const z = zMax - rZ * (107.5 + zMax);
    const roadX = Math.sin((z + 43) * 0.055) * 3.4;
    const minOffset = 2.95 + radius * 0.85;
    const distFromRoad = rRoad < 0.45
      ? minOffset + rSpread * 6.5
      : minOffset + 4.5 + rSpread * Math.max(2.0, 23.5 - minOffset - 4.5);
    const x = clamp(roadX + side * distFromRoad, -31, 31);
    const col = matPalette[i % matPalette.length];
    const m = new THREE.MeshBasicMaterial({
      map: matPatchTex,
      color: col,
      transparent: true,
      opacity: 0.34 + rOp * 0.18,
      depthWrite: false,
      blending: THREE.NormalBlending,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), m);
    patch.rotation.x = -Math.PI / 2;
    patch.rotation.z = rRot * Math.PI * 2;
    patch.position.set(x, 0.018 + (i % 6) * 0.003, z);
    scene.add(patch);
    glowMats.push({ mat: m, base: m.opacity, phase: rPhase * Math.PI * 2 });
  }
  // Additional mycelium mat patches covering the expanded east/west flanks & deep north ruins
  for (let i = 0; i < 64; i++) {
    const rZone = rand();
    const rX = rand();
    const rZ = rand();
    const rRad = rand();
    const rOp = rand();
    const rRot = rand();
    const rPhase = rand();

    const radius = 1.6 + rRad * 2.4;
    let x, z;
    if (rZone < 0.38) {
      // Deep north belt (z -110..-171, x -54..+28)
      x = -54 + rX * 82;
      z = -111 - rZ * 60;
    } else if (rZone < 0.72) {
      // Expanded west flank (x -55..-30, z -48..-170)
      x = -55 + rX * 25;
      z = -48 - rZ * 122;
    } else {
      // Expanded east flank outside excavation pit center (x +30..+55, z -48..-118 or -161..-172)
      x = 30 + rX * 25;
      z = rZ < 0.8 ? (-48 - rZ * 86) : (-160 - (rZ - 0.8) * 60);
    }
    const col = matPalette[(i + 1) % matPalette.length];
    const m = new THREE.MeshBasicMaterial({
      map: matPatchTex,
      color: col,
      transparent: true,
      opacity: 0.30 + rOp * 0.20,
      depthWrite: false,
      blending: THREE.NormalBlending,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), m);
    patch.rotation.x = -Math.PI / 2;
    patch.rotation.z = rRot * Math.PI * 2;
    patch.position.set(x, 0.018 + (i % 6) * 0.003, z);
    scene.add(patch);
    glowMats.push({ mat: m, base: m.opacity, phase: rPhase * Math.PI * 2 });
  }

  // Bioluminescent Mushroom Clusters (螢光菌傘)
  const capProfile = [
    [0.01, 0.52], [0.22, 0.5], [0.58, 0.4], [0.88, 0.24], [1.0, 0.06], [0.92, 0.0], [0.45, 0.1],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const capGeo = new THREE.LatheGeometry(capProfile, 16);
  const stemGeo = new THREE.CylinderGeometry(0.08, 0.14, 1.0, 8);
  stemGeo.translate(0, 0.5, 0);
  const stemMat = new THREE.MeshStandardMaterial({ color: 0xaad4cc, roughness: 0.75, emissive: 0x0f3b38, emissiveIntensity: 0.45 });

  const glowingCapMats = [
    new THREE.MeshStandardMaterial({ color: 0x3ef5d8, emissive: 0x20d4be, emissiveIntensity: 1.55, roughness: 0.45 }),
    new THREE.MeshStandardMaterial({ color: 0x56dcff, emissive: 0x1ea8d8, emissiveIntensity: 1.45, roughness: 0.45 }),
    new THREE.MeshStandardMaterial({ color: 0x76f0a8, emissive: 0x25c47c, emissiveIntensity: 1.4, roughness: 0.45 }),
  ];

  const clusterAnchors = [
    [-6.5, -49], [7.2, -52], [-11.5, -58], [10.5, -62],
    [-6.2, -68], [8.5, -73], [-14.0, -78], [13.2, -82],
    [-7.4, -89], [6.8, -94], [-11.5, -101], [10.8, -103],
    [-21, -60], [22, -66], [-23, -84], [20, -90],
    // Expanded west wilderness
    [-38, -56], [-46, -74], [-36, -98], [-49, -112], [-42, -134], [-51, -152], [-34, -162],
    // Expanded east wilderness (north/south of excavation)
    [38, -58], [48, -76], [36, -96], [49, -108], [26, -138], [25, -158], [52, -168],
    // Deep north wilderness ruins
    [-19, -122], [14, -124], [-8, -136], [11, -144], [-22, -148], [-12, -164], [15, -165], [2, -170],
  ];
  for (let c = 0; c < clusterAnchors.length; c++) {
    const [cx, cz] = clusterAnchors[c];
    const count = 4 + Math.floor(rand() * 5);
    for (let k = 0; k < count; k++) {
      const a = rand() * Math.PI * 2;
      const d = rand() * 2.1;
      const scale = 0.32 + rand() * 1.15;
      const h = (0.55 + rand() * 1.15) * scale;
      const g = new THREE.Group();
      g.position.set(cx + Math.cos(a) * d, 0, cz + Math.sin(a) * d);
      g.rotation.z = (rand() - 0.5) * 0.24;
      g.rotation.x = (rand() - 0.5) * 0.24;

      const stem = new THREE.Mesh(stemGeo, stemMat);
      stem.scale.set(scale, h, scale);
      g.add(stem);

      const cap = new THREE.Mesh(capGeo, glowingCapMats[(c + k) % glowingCapMats.length]);
      cap.scale.set(scale * 0.95, scale * 0.72, scale * 0.95);
      cap.position.y = h;
      g.add(cap);
      scene.add(g);
    }
    addCircleCollider(cx, cz, 1.35);
  }

  // Strategic cool cyan-teal bioluminescent PointLights lighting wet ruin stones (confined to outer belt)
  const bioLights = [];
  for (const [lx, lz, col, baseInt, dist] of [
    [-7, -53, 0x2cead0, 3.2, 21],
    [7.2, -52, 0x36e6d4, 3.0, 19],
    [8, -68, 0x3ecbf5, 3.2, 28],
    [-8, -86, 0x3ef0b4, 3.2, 28],
    [6, -102, 0x2cead0, 3.2, 28],
    // Extended ruins ambient bioluminescence
    [-40, -82, 0x2cead0, 3.0, 34],
    [40, -80, 0x36e6d4, 3.0, 34],
    [-34, -138, 0x3ecbf5, 3.2, 36],
    [0, -138, 0x2cead0, 3.4, 38],
    [-14, -166, 0x3ef0b4, 3.0, 34],
    [18, -164, 0x2cead0, 3.0, 34],
  ]) {
    const pt = new THREE.PointLight(col, baseInt, dist, 1.25);
    pt.position.set(lx, 2.6, lz);
    scene.add(pt);
    bioLights.push({ light: pt, base: baseInt, phase: rand() * Math.PI * 2 });
  }

  // Ruined Stone Walls, Broken Columns & Archways (遺跡石牆與散落石柱)
  const ruinWalls = [
    { x: -16, z: -55, w: 1.6, h: 5.4, d: 12, ry: 0.12 },
    { x: 16.5, z: -59, w: 1.8, h: 4.8, d: 14, ry: -0.15 },
    { x: -19, z: -77, w: 1.8, h: 6.8, d: 16, ry: -0.08 },
    { x: 18, z: -83, w: 1.7, h: 5.6, d: 15, ry: 0.14 },
    { x: -15.5, z: -99, w: 1.6, h: 4.4, d: 12, ry: 0.18 },
    { x: 15.5, z: -101, w: 1.8, h: 6.2, d: 13, ry: -0.12 },
    // Extended west & east outer ruin walls
    { x: -34, z: -68, w: 1.8, h: 5.8, d: 14, ry: 0.22 },
    { x: -46, z: -96, w: 2.0, h: 6.4, d: 15, ry: -0.14 },
    { x: -30, z: -128, w: 1.8, h: 5.2, d: 14, ry: 0.16 },
    { x: -46, z: -146, w: 1.9, h: 6.0, d: 13, ry: -0.20 },
    { x: 34, z: -66, w: 1.8, h: 5.0, d: 13, ry: -0.18 },
    { x: 46, z: -92, w: 1.9, h: 5.6, d: 14, ry: 0.15 },
    // Deep north ruin walls
    { x: -16, z: -136, w: 1.8, h: 6.2, d: 13, ry: -0.10 },
    { x: 15, z: -138, w: 1.8, h: 5.4, d: 12, ry: 0.16 },
    { x: -24, z: -162, w: 1.9, h: 4.8, d: 11, ry: 0.24 },
    { x: 12, z: -164, w: 1.8, h: 5.8, d: 12, ry: -0.18 },
    // Outer perimeter ruin cliff walls sealing cleanly into the vaulted cavern roof (x = ±60)
    { x: -60, z: -111, w: 4.0, h: 18, d: 144, ry: 0 },
    { x: 60, z: -111, w: 4.0, h: 18, d: 144, ry: 0 },
  ];
  for (const rw of ruinWalls) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(rw.w, rw.h, rw.d), ruinWallMat);
    mesh.position.set(rw.x, rw.h * 0.5, rw.z);
    mesh.rotation.y = rw.ry;
    scene.add(mesh);
    if (Math.abs(rw.x) < 55) {
      addBoxCollider(rw.x, rw.z, rw.w + 1.1, rw.d + 0.5);
    }
  }

  // Scattered broken stone columns across the enlarged wilderness ruins
  const ruinPillars = [
    [-28, -54, 5.2], [-42, -62, 6.8], [-39, -86, 4.4], [-51, -124, 7.1],
    [-26, -148, 5.8], [-39, -166, 6.2], [28, -54, 4.8], [44, -68, 6.5],
    [30, -84, 5.4], [24, -108, 6.0], [22, -126, 4.9], [-8, -122, 6.6],
    [7, -125, 5.2], [-6, -154, 7.2], [6, -156, 5.6], [26, -169, 6.4],
  ];
  for (const [px, pz, ph] of ruinPillars) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.92, ph, 10), ruinWallMat);
    col.position.set(px, ph * 0.5, pz);
    col.rotation.z = (rand() - 0.5) * 0.08;
    scene.add(col);
    addCircleCollider(px, pz, 1.05);
  }

  // Broken ruin arches spanning the north road around z = -76 and deeper at z = -146
  for (const az of [-76, -146]) {
    for (const sx of [-6.8, 6.8]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 8.2, 10), ruinWallMat);
      col.position.set(sx, 4.1, az);
      scene.add(col);
      addCircleCollider(sx, az, 1.25);
    }
    const archTop = new THREE.Mesh(new THREE.BoxGeometry(15.2, 1.35, 1.9), ruinWallMat);
    archTop.position.set(0, 8.3, az);
    archTop.rotation.z = az === -76 ? 0.04 : -0.05;
    scene.add(archTop);
  }

  // Northern boundary: mycelium-choked ruined barricade toward North Pass (z = -179.5)
  const northWall = new THREE.Mesh(new THREE.BoxGeometry(124, 12.0, 5.0), ruinWallMat);
  northWall.position.set(0, 6.0, -179.5);
  scene.add(northWall);
  // Dense glowing mycelium curtain draping the northern barricade
  for (let x = -52; x <= 52; x += 4.2) {
    const cap = new THREE.Mesh(capGeo, glowingCapMats[Math.abs(Math.round(x)) % glowingCapMats.length]);
    const s = 1.1 + rand() * 1.3;
    cap.scale.set(s, s * 0.8, s);
    cap.position.set(x + (rand() - 0.5), 1.4 + rand() * 4.8, -176.8);
    cap.rotation.x = Math.PI * 0.38;
    scene.add(cap);
  }

  // Enclosed underground cavern vault above the Glow Mat Belt (leaves Sterile Ring skylight completely open!)
  const cavernMat = new THREE.MeshStandardMaterial({
    map: cavernRockTexture([10, 10]),
    color: 0x1b2c31,
    emissive: 0x08161a,
    emissiveIntensity: 0.45,
    roughness: 0.96,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const cavernEndMat = new THREE.MeshStandardMaterial({
    map: cavernRockTexture([0.08, 0.08]),
    color: 0x18272c,
    emissive: 0x071418,
    emissiveIntensity: 0.42,
    roughness: 0.96,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  // Elliptical barrel-vault cavern roof (crown y = 19.62 m, plunges into side cliff walls at x = ±60, y = 9.1 m)
  const vaultRadius = 63;
  const vaultScaleY = 0.24;
  const vaultBaseY = 4.5;
  const vaultGeo = new THREE.CylinderGeometry(vaultRadius, vaultRadius, 143.0, 42, 1, true, -Math.PI / 2, Math.PI);
  vaultGeo.rotateX(-Math.PI / 2);
  vaultGeo.scale(1, vaultScaleY, 1);
  const cavernVault = new THREE.Mesh(vaultGeo, cavernMat);
  cavernVault.position.set(0, vaultBaseY, -112.5);
  scene.add(cavernVault);

  // Structural rock ribs hugging the cavern vault underside
  const ribGeo = new THREE.TorusGeometry(62.2, 2.8, 8, 32, Math.PI);
  ribGeo.scale(1, 0.232, 1);
  for (const rz of [-54, -72, -90, -108, -126, -144, -162, -176]) {
    const rib = new THREE.Mesh(ribGeo, cavernMat);
    rib.position.set(0, vaultBaseY, rz);
    scene.add(rib);
  }

  // Arched northern cavern back-wall sealing the upper gap above northWall (zero daytime sky leak!)
  const northArchShape = new THREE.Shape();
  northArchShape.moveTo(-64, 0);
  northArchShape.lineTo(64, 0);
  northArchShape.lineTo(64, vaultBaseY);
  for (let i = 0; i <= 32; i++) {
    const t = (i / 32) * Math.PI;
    northArchShape.lineTo(Math.cos(t) * 64, vaultBaseY + Math.sin(t) * (vaultRadius * vaultScaleY + 0.45));
  }
  northArchShape.lineTo(-64, 0);
  const northCavernCap = new THREE.Mesh(
    new THREE.ExtrudeGeometry(northArchShape, { depth: 2.4, bevelEnabled: false }),
    cavernEndMat
  );
  northCavernCap.position.set(0, 0, -182.8);
  scene.add(northCavernCap);

  // Arched southern cavern cliff portal around the North Fumigation Gate (seals cavern ceiling from inside belt;
  // curved profile rises cleanly behind the gate from the plaza without encroaching on the Sterile Ring skylight)
  const southArchShape = new THREE.Shape();
  southArchShape.moveTo(-64, 0);
  southArchShape.lineTo(-4.35, 0);
  southArchShape.lineTo(-4.35, 6.85);
  southArchShape.lineTo(4.35, 6.85);
  southArchShape.lineTo(4.35, 0);
  southArchShape.lineTo(64, 0);
  southArchShape.lineTo(64, vaultBaseY);
  for (let i = 0; i <= 32; i++) {
    const t = (i / 32) * Math.PI;
    southArchShape.lineTo(Math.cos(t) * 64, vaultBaseY + Math.sin(t) * (vaultRadius * vaultScaleY + 0.35));
  }
  southArchShape.lineTo(-64, 0);
  const southCavernBulkhead = new THREE.Mesh(
    new THREE.ExtrudeGeometry(southArchShape, { depth: 0.72, bevelEnabled: false }),
    cavernEndMat
  );
  southCavernBulkhead.position.set(0, 0, -41.92);
  scene.add(southCavernBulkhead);

  // Drifting bioluminescent spore motes across the enlarged outer belt
  const sporeTex = softRadialTexture('rgba(110, 255, 228, 0.95)', 'rgba(60, 220, 200, 0)');
  const sporeCount = 960;
  const sporeGeo = new THREE.BufferGeometry();
  const sporePos = new Float32Array(sporeCount * 3);
  const sporePhase = new Float32Array(sporeCount);
  for (let i = 0; i < sporeCount; i++) {
    sporePos[i * 3] = (rand() - 0.5) * 116;
    sporePos[i * 3 + 1] = 0.35 + rand() * 8.0;
    sporePos[i * 3 + 2] = -42 - rand() * 133;
    sporePhase[i] = rand() * Math.PI * 2;
  }
  sporeGeo.setAttribute('position', new THREE.BufferAttribute(sporePos, 3));
  const sporeMat = new THREE.PointsMaterial({
    map: sporeTex,
    color: 0x7fffe4,
    size: 0.34,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: true,
  });
  const spores = new THREE.Points(sporeGeo, sporeMat);
  scene.add(spores);

  // ─── 3b. East Relic Excavation Site (遺跡挖掘場：x +30..+55, z -120..-160) ──
  const gravelTex = gravelGroundTexture([6, 9]);
  const gravelMat = new THREE.MeshStandardMaterial({
    map: gravelTex,
    emissive: 0x4a504a,
    emissiveMap: gravelTex,
    emissiveIntensity: 0.38,
    roughness: 0.92,
    metalness: 0.04,
  });
  const woodTex = woodPlankTexture([2, 2]);
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    emissive: 0x2e2318,
    emissiveIntensity: 0.24,
    roughness: 0.88,
    metalness: 0.05,
  });
  const crateMat = new THREE.MeshStandardMaterial({
    map: woodPlankTexture([1, 1]),
    color: 0xa68760,
    emissive: 0x2b2014,
    emissiveIntensity: 0.22,
    roughness: 0.84,
    metalness: 0.08,
  });
  const ironBandMat = new THREE.MeshStandardMaterial({
    color: 0x3b4042,
    metalness: 0.65,
    roughness: 0.48,
  });
  const pitFloorMat = new THREE.MeshStandardMaterial({
    map: pitFloorTexture(),
    emissive: 0x162426,
    emissiveIntensity: 0.35,
    roughness: 0.94,
  });

  // Compacted crushed-gravel pad spanning the east excavation branch (open entry, zero doors/signs)
  const excavPad = new THREE.Mesh(new THREE.BoxGeometry(27.5, 0.05, 42.0), gravelMat);
  excavPad.position.set(43.0, 0.005, -140.5);
  scene.add(excavPad);

  // Irregular gravel/stone edging slabs blending the excavation border naturally into the mycelium belt
  const excavBorderSlabs = [
    [29.4, -124, 3.6, 5.2, 0.14], [29.0, -135, 3.2, 6.0, -0.18], [29.6, -149, 3.8, 5.4, 0.22],
    [35.5, -119.5, 6.2, 3.4, -0.12], [46.5, -119.8, 7.0, 3.2, 0.16], [37.0, -161.2, 6.8, 3.4, 0.08],
  ];
  for (const [bx, bz, bw, bd, ry] of excavBorderSlabs) {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.04, bd), gravelMat);
    pad.position.set(bx, 0.006, bz);
    pad.rotation.y = ry;
    scene.add(pad);
  }

  // Main Stepped Excavation Pit (挖掘坑) at (41, -137) with timber shoring & spoil berms
  (function buildExcavationPit(cx, cz, pw, pd) {
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);

    // Dark recessed stone-grid pit floor
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(pw, pd), pitFloorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.036;
    g.add(floor);

    // Timber shoring retaining walls & corner posts around the pit rim
    const rimH = 0.56;
    const northShore = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.4, rimH, 0.28), woodMat);
    northShore.position.set(0, rimH * 0.5, -pd * 0.5);
    g.add(northShore);
    const southShore = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.4, rimH, 0.28), woodMat);
    southShore.position.set(0, rimH * 0.5, pd * 0.5);
    g.add(southShore);
    const westShore = new THREE.Mesh(new THREE.BoxGeometry(0.28, rimH, pd + 0.4), woodMat);
    westShore.position.set(-pw * 0.5, rimH * 0.5, 0);
    g.add(westShore);
    const eastShore = new THREE.Mesh(new THREE.BoxGeometry(0.28, rimH, pd + 0.4), woodMat);
    eastShore.position.set(pw * 0.5, rimH * 0.5, 0);
    g.add(eastShore);

    // Timber cross-struts & exposed stone foundation blocks inside pit
    for (const sz of [-pd * 0.26, pd * 0.26]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.16, 0.18), woodMat);
      strut.position.set(0, 0.44, sz);
      g.add(strut);
    }
    for (const [rx, rz, rw, rh, rd] of [
      [-1.4, -1.2, 1.8, 0.34, 1.4], [1.5, 0.8, 1.6, 0.28, 1.9], [-0.4, 1.8, 2.2, 0.24, 1.1],
    ]) {
      const block = new THREE.Mesh(new THREE.BoxGeometry(rw, rh, rd), ruinWallMat);
      block.position.set(rx, rh * 0.5, rz);
      block.rotation.y = (rx + rz) * 0.12;
      g.add(block);
    }

    // Spoil gravel mounds along east/west rims
    for (const [mx, mz, mr, mh] of [
      [-pw * 0.5 - 0.8, -1.5, 1.35, 0.65], [pw * 0.5 + 0.75, 1.8, 1.4, 0.72],
    ]) {
      const mound = new THREE.Mesh(new THREE.ConeGeometry(mr, mh, 7), gravelMat);
      mound.position.set(mx, mh * 0.5, mz);
      g.add(mound);
    }

    // Timber A-frame pulley gantry spanning north-south across pit center
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.4, 0.24), woodMat);
      post.position.set(side * (pw * 0.5 + 0.2), 2.2, 0);
      g.add(post);
      for (const braceDir of [-1, 1]) {
        const brace = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.7, 0.14), woodMat);
        brace.position.set(side * (pw * 0.5 + 0.2), 0.78, braceDir * 0.65);
        brace.rotation.x = braceDir * 0.55;
        g.add(brace);
      }
    }
    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(pw + 1.2, 0.26, 0.26), woodMat);
    crossBeam.position.set(0, 4.3, 0);
    g.add(crossBeam);
    const pulleyWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.14, 12), ironBandMat);
    pulleyWheel.rotation.x = Math.PI / 2;
    pulleyWheel.position.set(0.2, 3.92, 0);
    g.add(pulleyWheel);
    const hoistRope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.7, 6), brassMat);
    hoistRope.position.set(0.2, 2.55, 0);
    g.add(hoistRope);

    scene.add(g);
    addBoxCollider(cx, cz, pw + 0.5, pd + 0.5);
  })(41.0, -137.0, 6.8, 7.8);

  // Secondary shallow test trench at (35.0, -148.0)
  (function buildTestTrench(cx, cz, pw, pd) {
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(pw, pd), pitFloorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.036;
    g.add(floor);
    for (const sz of [-pd * 0.5, pd * 0.5]) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.3, 0.42, 0.22), woodMat);
      plank.position.set(0, 0.21, sz);
      g.add(plank);
    }
    for (const sx of [-pw * 0.5, pw * 0.5]) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42, pd + 0.3), woodMat);
      plank.position.set(sx, 0.21, 0);
      g.add(plank);
    }
    scene.add(g);
    addBoxCollider(cx, cz, pw + 0.4, pd + 0.4);
  })(35.0, -148.0, 3.8, 3.2);

  // Wooden Scaffolding Rigs (木架/鷹架)
  function buildScaffold(cx, cz, w, d, h, ry = 0) {
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    g.rotation.y = ry;
    const hw = w * 0.5, hd = d * 0.5;
    for (const sx of [-hw, hw]) {
      for (const sz of [-hd, hd]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.20, h, 0.20), woodMat);
        post.position.set(sx, h * 0.5, sz);
        g.add(post);
      }
    }
    // Mid-level plank deck & rails
    const deckY = h * 0.58;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.14, d + 0.35), woodMat);
    deck.position.set(0, deckY, 0);
    g.add(deck);
    for (const sz of [-hd, hd]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.10, 0.10), woodMat);
      rail.position.set(0, deckY + 0.95, sz);
      g.add(rail);
    }
    // Diagonal X-brace on back side
    const diagLen = Math.hypot(w, deckY);
    const diag = new THREE.Mesh(new THREE.BoxGeometry(diagLen, 0.10, 0.10), woodMat);
    diag.position.set(0, deckY * 0.5, -hd);
    diag.rotation.z = Math.atan2(deckY, w);
    g.add(diag);
    // Leaning wooden ladder on front edge
    for (const lx of [-0.36, 0.36]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, deckY + 0.6, 0.08), woodMat);
      rail.position.set(lx, (deckY + 0.2) * 0.5, hd + 0.48);
      rail.rotation.x = -0.24;
      g.add(rail);
    }
    for (let rIdx = 0; rIdx < 6; rIdx++) {
      const ryPos = 0.45 + rIdx * ((deckY - 0.3) / 5);
      const rung = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 0.06), woodMat);
      rung.position.set(0, ryPos, hd + 0.48 + (deckY * 0.5 - ryPos) * 0.24);
      g.add(rung);
    }
    scene.add(g);
    addBoxCollider(cx, cz, w + 0.6, d + 0.6);
  }
  buildScaffold(51.8, -138.5, 2.8, 6.2, 4.6, 0.04);
  buildScaffold(33.2, -136.5, 2.4, 5.2, 4.2, -0.06);

  // Half-Buried Ancient Stelae (半埋石碑)
  function buildHalfBuriedStele(x, z, ry, tiltX, tiltZ, height = 3.2) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry;

    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.55, height, 0.48), ruinWallMat);
    slab.position.set(0, height * 0.36, 0);
    slab.rotation.x = tiltX;
    slab.rotation.z = tiltZ;
    g.add(slab);

    // Weathered recessed carved glyph band
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.18, height * 0.52, 0.52), gateTrimMat);
    band.position.set(0, height * 0.38, 0);
    band.rotation.x = tiltX;
    band.rotation.z = tiltZ;
    g.add(band);

    // Base rubble mound burying the lower half
    const baseMound = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.45, 0.55, 8), gravelMat);
    baseMound.position.set(0, 0.24, 0.12);
    g.add(baseMound);

    scene.add(g);
    addCircleCollider(x, z, 1.15);
  }
  buildHalfBuriedStele(34.5, -129.0, 0.42, 0.22, 0.28, 3.4);
  buildHalfBuriedStele(48.5, -133.5, -0.58, -0.18, -0.34, 3.1);
  buildHalfBuriedStele(38.0, -154.5, 0.85, 0.26, -0.22, 2.9);

  // Scattered Relic Crates (散落遺物箱)
  function buildRelicCrateCluster(cx, cz, specs) {
    let maxR = 0.8;
    for (const [ox, oy, oz, sx, sy, sz, ry] of specs) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), crateMat);
      box.position.set(cx + ox, oy + sy * 0.5, cz + oz);
      box.rotation.y = ry;
      scene.add(box);
      // Iron corner straps
      const band = new THREE.Mesh(new THREE.BoxGeometry(sx + 0.04, 0.12, sz + 0.04), ironBandMat);
      band.position.set(cx + ox, oy + sy * 0.82, cz + oz);
      band.rotation.y = ry;
      scene.add(band);
      maxR = Math.max(maxR, Math.hypot(ox, oz) + Math.max(sx, sz) * 0.55);
    }
    addCircleCollider(cx, cz, maxR * 0.82);
  }
  buildRelicCrateCluster(33.2, -124.5, [
    [0, 0, 0, 1.25, 0.95, 1.05, 0.18],
    [1.15, 0, 0.45, 0.95, 0.80, 0.95, -0.32],
    [0.12, 0.95, -0.06, 0.82, 0.68, 0.78, 0.48],
  ]);
  buildRelicCrateCluster(47.2, -126.5, [
    [0, 0, 0, 1.35, 1.0, 1.1, -0.24],
    [-1.1, 0, 0.55, 0.9, 0.72, 0.9, 0.22],
  ]);
  buildRelicCrateCluster(42.5, -146.5, [
    [0, 0, 0, 1.15, 0.85, 0.95, 0.35],
    [0.95, 0, -0.5, 0.85, 0.70, 0.85, -0.15],
  ]);
  buildRelicCrateCluster(52.5, -146.2, [
    [0, 0, 0, 1.1, 0.9, 1.0, 0.12],
  ]);

  // Two subtle warm excavation work-lanterns on wooden posts (contrasting with cold mycelium belt, not lighting the hidden crack)
  for (const [lx, lz] of [[45.2, -126.5], [38.6, -146.5]]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.5, 0.16), woodMat);
    post.position.set(lx, 1.25, lz);
    scene.add(post);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.12), woodMat);
    arm.position.set(lx + 0.22, 2.42, lz);
    scene.add(arm);
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.28, 8), warmLampMat);
    lamp.position.set(lx + 0.44, 2.22, lz);
    scene.add(lamp);
    const pt = new THREE.PointLight(0xf0be78, 3.2, 16, 1.35);
    pt.position.set(lx + 0.44, 2.25, lz);
    scene.add(pt);
    addCircleCollider(lx, lz, 0.32);
  }

  // Low crumbled stone wall partially screening the deepest back corner (no signs, natural ruin cover)
  const excavScreenWall = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.4, 0.95), ruinWallMat);
  excavScreenWall.position.set(43.5, 1.2, -150.5);
  excavScreenWall.rotation.y = 0.22;
  scene.add(excavScreenWall);
  addBoxCollider(43.5, -150.5, 4.1, 1.35);

  // ─── 3c. Hidden Maze Entrance Fissure & Independent Maze Entry Chamber ───
  // Overworld hidden fissure at deepest Excavation corner (48, -155): NO signs, NO main-path markers.
  const fissureVoidMat = new THREE.MeshBasicMaterial({
    map: fissureVoidTexture(),
    transparent: true,
    opacity: 0.98,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const coldDraftTex = softRadialTexture(
    'rgba(165, 232, 245, 0.56)',
    'rgba(120, 200, 224, 0)',
    0.45,
    'rgba(145, 218, 236, 0.24)'
  );
  const coldDraftMat = new THREE.PointsMaterial({
    map: coldDraftTex,
    color: 0x8ad8e8,
    size: 0.62,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });

  // Build Overworld Hidden Fissure at (48, -155)
  const owFisX = SPEC.fissure.overworld.x;
  const owFisZ = SPEC.fissure.overworld.z;
  const owFissureGroup = new THREE.Group();
  owFissureGroup.position.set(owFisX, 0, owFisZ);

  // Dark collapsed ground chasm
  const owVoid = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 3.2), fissureVoidMat);
  owVoid.rotation.x = -Math.PI / 2;
  owVoid.rotation.z = 0.28;
  owVoid.position.set(0, 0.044, 0);
  owFissureGroup.add(owVoid);

  // Sloped crushed-gravel rubble ramp descending into the fissure from the south-west approach
  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    const stepSlab = new THREE.Mesh(
      new THREE.BoxGeometry(2.5 - t * 0.45, 0.16, 0.95),
      i % 2 === 0 ? gravelMat : ruinWallMat
    );
    stepSlab.position.set(-0.65 + t * 0.55, 0.24 - t * 0.14, 1.85 - t * 0.92);
    stepSlab.rotation.x = 0.26;
    stepSlab.rotation.y = -0.24 + (i - 1.5) * 0.06;
    owFissureGroup.add(stepSlab);
  }

  // Collapsed fractured rock boulders framing the north/east/west lip of the fissure
  const fissureBoulders = [
    [2.7, -0.5, 1.35, 1.55, 0.4],
    [-2.5, -1.1, 1.25, 1.35, -0.5],
    [0.2, -2.5, 1.55, 1.85, 0.2],
    [1.9, -2.0, 1.15, 1.25, 0.8],
    [-1.7, -2.2, 1.05, 1.10, -0.7],
  ];
  for (const [bx, bz, br, bh, ry] of fissureBoulders) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(br, 0), ruinWallMat);
    rock.scale.set(1.05, bh / br, 0.92);
    rock.position.set(bx, bh * 0.42, bz);
    rock.rotation.set(0.25, ry, 0.18);
    owFissureGroup.add(rock);
  }
  addCircleCollider(owFisX + 2.8, owFisZ - 0.6, 1.25);
  addCircleCollider(owFisX - 2.6, owFisZ - 1.2, 1.15);
  addCircleCollider(owFisX + 0.2, owFisZ - 2.6, 1.45);

  // Half-concealing mycelium caps & drooping tendrils around the fissure rim
  const myceliumTendrilMat = new THREE.MeshStandardMaterial({
    color: 0x3ecfb6,
    emissive: 0x1b8f7e,
    emissiveIntensity: 0.72,
    roughness: 0.65,
    transparent: true,
    opacity: 0.78,
  });
  for (const [mx, mz, sc, tiltZ] of [
    [-2.0, 0.4, 0.95, -0.34], [-1.5, -1.3, 0.82, -0.22],
    [2.0, 0.6, 0.88, 0.36], [1.6, -1.4, 0.78, 0.28], [0.1, -1.8, 0.90, 0.12],
  ]) {
    const mGroup = new THREE.Group();
    mGroup.position.set(mx, 0, mz);
    mGroup.rotation.z = tiltZ;
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.scale.set(sc * 0.85, sc * 1.15, sc * 0.85);
    mGroup.add(stem);
    const cap = new THREE.Mesh(capGeo, glowingCapMats[0]);
    cap.scale.set(sc * 0.95, sc * 0.68, sc * 0.95);
    cap.position.y = sc * 1.15;
    mGroup.add(cap);
    owFissureGroup.add(mGroup);
  }
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const tendril = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.06, 1.4 + (i % 3) * 0.35, 6), myceliumTendrilMat);
    tendril.position.set(Math.cos(ang) * 1.85, 0.55, Math.sin(ang) * 1.35);
    tendril.rotation.z = Math.cos(ang) * 0.52;
    tendril.rotation.x = Math.sin(ang) * 0.48;
    owFissureGroup.add(tendril);
  }
  scene.add(owFissureGroup);

  // Faint downward cold-air draft particles over the overworld fissure
  const owDraftCount = 44;
  const owDraftGeo = new THREE.BufferGeometry();
  const owDraftPos = new Float32Array(owDraftCount * 3);
  const owDraftVel = new Float32Array(owDraftCount);
  for (let i = 0; i < owDraftCount; i++) {
    const a = rand() * Math.PI * 2;
    const d = rand() * 1.75;
    owDraftPos[i * 3] = owFisX + Math.cos(a) * d;
    owDraftPos[i * 3 + 1] = 0.18 + rand() * 2.4;
    owDraftPos[i * 3 + 2] = owFisZ + Math.sin(a) * d * 0.78;
    owDraftVel[i] = 0.36 + rand() * 0.42;
  }
  owDraftGeo.setAttribute('position', new THREE.BufferAttribute(owDraftPos, 3));
  const owDraftParticles = new THREE.Points(owDraftGeo, coldDraftMat);
  scene.add(owDraftParticles);

  // ── Independent Maze Entry Chamber at (500, -60), 16×16 stone room (y = 0) ──
  const mazeCx = SPEC.maze.centerX;
  const mazeCz = SPEC.maze.centerZ;
  const mazeHW = SPEC.maze.halfW; // 8 m
  const mazeHD = SPEC.maze.halfD; // 8 m
  const mazeH = 7.4;

  const mazeGroup = new THREE.Group();
  mazeGroup.position.set(mazeCx, 0, mazeCz);

  const mazeFloorMat = new THREE.MeshStandardMaterial({
    map: ruinGroundTex,
    color: 0x6f8486,
    emissive: 0x355c5a,
    emissiveMap: ruinGroundTex,
    emissiveIntensity: 0.42,
    roughness: 0.78,
    metalness: 0.06,
  });
  const mazeFloor = new THREE.Mesh(new THREE.PlaneGeometry(mazeHW * 2 + 2.4, mazeHD * 2 + 2.4, 8, 8), mazeFloorMat);
  mazeFloor.rotation.x = -Math.PI / 2;
  mazeFloor.position.y = 0.0;
  mazeGroup.add(mazeFloor);

  // Damp ancient stone pavers leading from south fissure toward north sealed archway
  for (let lz = 6.2; lz >= -6.6; lz -= 2.4) {
    const paver = new THREE.Mesh(new THREE.BoxGeometry(3.2 + (rand() - 0.5) * 0.5, 0.08, 1.9), flagstoneMat);
    paver.position.set((rand() - 0.5) * 0.25, 0.0, lz);
    paver.rotation.y = (rand() - 0.5) * 0.08;
    mazeGroup.add(paver);
  }

  // Four chamber stone walls (west, east, south, and north with recessed sealed passage opening for Relay 2)
  const wallT = 1.6;
  const westMazeWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, mazeH, mazeHD * 2 + wallT * 2), ruinWallMat);
  westMazeWall.position.set(-(mazeHW + wallT * 0.5), mazeH * 0.5, 0);
  mazeGroup.add(westMazeWall);
  addBoxCollider(mazeCx - (mazeHW + wallT * 0.5), mazeCz, wallT, mazeHD * 2 + wallT * 2);

  const eastMazeWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, mazeH, mazeHD * 2 + wallT * 2), ruinWallMat);
  eastMazeWall.position.set(mazeHW + wallT * 0.5, mazeH * 0.5, 0);
  mazeGroup.add(eastMazeWall);
  addBoxCollider(mazeCx + (mazeHW + wallT * 0.5), mazeCz, wallT, mazeHD * 2 + wallT * 2);

  const southMazeWall = new THREE.Mesh(new THREE.BoxGeometry(mazeHW * 2 + wallT * 2, mazeH, wallT), ruinWallMat);
  southMazeWall.position.set(0, mazeH * 0.5, mazeHD + wallT * 0.5);
  mazeGroup.add(southMazeWall);
  addBoxCollider(mazeCx, mazeCz + (mazeHD + wallT * 0.5), mazeHW * 2 + wallT * 2, wallT);

  // North wall: two flanking sections + upper lintel framing a 6.0m wide open passage into the Maze body
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(6.6, mazeH, 1.5), ruinWallMat);
    wing.position.set(side * 6.3, mazeH * 0.5, -(mazeHD + 0.75));
    mazeGroup.add(wing);
    addBoxCollider(mazeCx + side * 6.3, mazeCz - (mazeHD + 0.75), 6.6, 1.5);

    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.9, 1.55), gateTrimMat);
    jamb.position.set(side * 3.05, 2.45, -(mazeHD + 0.75));
    mazeGroup.add(jamb);
  }
  const northLintel = new THREE.Mesh(new THREE.BoxGeometry(6.6, 2.55, 1.75), ruinWallMat);
  northLintel.position.set(0, 6.12, -(mazeHD + 0.75));
  mazeGroup.add(northLintel);
  const archKeystone = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.48, 1.85), gateTrimMat);
  archKeystone.position.set(0, 4.86, -(mazeHD + 0.75));
  mazeGroup.add(archKeystone);

  // Four interior stone corner pilasters
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.84, mazeH, 8), ruinWallMat);
      pil.position.set(sx * (mazeHW - 0.8), mazeH * 0.5, sz * (mazeHD - 0.8));
      mazeGroup.add(pil);
      addCircleCollider(mazeCx + sx * (mazeHW - 0.8), mazeCz + sz * (mazeHD - 0.8), 0.85);
    }
  }

  // Rough cavern rock ceiling + structural stone ribs sealing the chamber completely from sky
  const mazeCeilMat = new THREE.MeshStandardMaterial({
    map: cavernRockTexture([4, 4]),
    color: 0x162428,
    emissive: 0x071418,
    emissiveIntensity: 0.42,
    roughness: 0.96,
    side: THREE.DoubleSide,
  });
  const mazeCeiling = new THREE.Mesh(new THREE.PlaneGeometry(mazeHW * 2 + 3.2, mazeHD * 2 + 3.2, 6, 6), mazeCeilMat);
  mazeCeiling.rotation.x = Math.PI / 2;
  mazeCeiling.position.y = mazeH - 0.1;
  mazeGroup.add(mazeCeiling);

  for (const rz of [-4.2, 0, 4.2]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(mazeHW * 2 + 0.6, 0.9, 1.1), mazeCeilMat);
    beam.position.set(0, mazeH - 0.55, rz);
    mazeGroup.add(beam);
  }
  // Low hanging rock outcrops along upper ceiling edges
  for (const [rx, rz, rw, rh, rd] of [
    [-5.8, -4.8, 3.2, 1.2, 2.8], [5.6, -3.5, 3.0, 1.1, 3.2],
    [-5.4, 3.8, 2.8, 1.0, 2.6], [5.8, 4.4, 3.1, 1.3, 2.5],
  ]) {
    const rockRib = new THREE.Mesh(new THREE.BoxGeometry(rw, rh, rd), mazeCeilMat);
    rockRib.position.set(rx, mazeH - rh * 0.45, rz);
    rockRib.rotation.y = (rx + rz) * 0.08;
    mazeGroup.add(rockRib);
  }

  // Bioluminescent moss patches & small mushroom clusters inside the Maze chamber
  const mazeMossSpecs = [
    [-5.2, -4.5, 2.1], [5.0, -5.0, 2.3], [-5.4, 2.8, 1.9],
    [5.2, 2.2, 2.0], [-2.8, -6.2, 1.6], [2.8, -6.0, 1.7],
    [-2.8, 4.6, 1.7], [2.8, 4.4, 1.6],
  ];
  for (let i = 0; i < mazeMossSpecs.length; i++) {
    const [mx, mz, mr] = mazeMossSpecs[i];
    const m = new THREE.MeshBasicMaterial({
      map: matPatchTex,
      color: matPalette[i % matPalette.length],
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(mr * 2, mr * 2), m);
    patch.rotation.x = -Math.PI / 2;
    patch.rotation.z = i * 1.1;
    patch.position.set(mx, 0.022, mz);
    mazeGroup.add(patch);
    glowMats.push({ mat: m, base: m.opacity, phase: i * 1.3 });
  }
  for (const [mx, mz, sc] of [
    [-6.6, -2.2, 0.65], [-6.4, 1.8, 0.55], [6.5, -1.6, 0.70], [6.6, 2.4, 0.58],
    [-3.6, -6.9, 0.52], [3.8, -6.8, 0.56],
  ]) {
    const mg = new THREE.Group();
    mg.position.set(mx, 0, mz);
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.scale.set(sc, sc * 0.9, sc);
    mg.add(stem);
    const cap = new THREE.Mesh(capGeo, glowingCapMats[Math.abs(Math.round(mx + mz)) % glowingCapMats.length]);
    cap.scale.set(sc * 0.95, sc * 0.68, sc * 0.95);
    cap.position.y = sc * 0.9;
    mg.add(cap);
    mazeGroup.add(mg);
  }

  // Moody local bioluminescent PointLights inside the Maze chamber
  for (const [lx, ly, lz, col, baseInt, dist] of [
    [0, 3.6, 4.5, 0x4ad6e0, 2.8, 14.5],
    [-4.5, 3.0, -1.5, 0x2cead0, 2.4, 13.5],
    [4.2, 3.0, -4.8, 0x36e6c4, 2.6, 14.0],
  ]) {
    const pt = new THREE.PointLight(col, baseInt, dist, 1.35);
    pt.position.set(lx, ly, lz);
    mazeGroup.add(pt);
    bioLights.push({ light: pt, base: baseInt, phase: rand() * Math.PI * 2 });
  }

  // Maze-side Return Fissure at south side of chamber (local (0, 6.8) -> world (500, -53.2))
  const mazeFissureLocalZ = SPEC.fissure.maze.z - mazeCz; // +6.8
  const mzFissureGroup = new THREE.Group();
  mzFissureGroup.position.set(0, 0, mazeFissureLocalZ);
  // Sloped collapsed rubble scree leaning against the south wall for climbing back up
  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(2.8 - t * 0.4, 0.34, 0.95), ruinWallMat);
    ramp.position.set(0, 0.16 + t * 0.56, -0.9 + t * 0.72);
    ramp.rotation.x = -0.34;
    mzFissureGroup.add(ramp);
  }
  // Jagged dark upper rock fissure in ceiling/south-wall junction
  const mzVoid = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.8), fissureVoidMat);
  mzVoid.position.set(0, 3.8, 1.12);
  mzVoid.rotation.y = Math.PI;
  mzFissureGroup.add(mzVoid);
  const mzCeilingCrack = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.4), fissureVoidMat);
  mzCeilingCrack.rotation.x = Math.PI / 2;
  mzCeilingCrack.position.set(0, mazeH - 0.18, 0.2);
  mzFissureGroup.add(mzCeilingCrack);
  mazeGroup.add(mzFissureGroup);

  scene.add(mazeGroup);

  // Faint downward cold-air draft particles inside the Maze return fissure
  const mzFisX = SPEC.fissure.maze.x;
  const mzFisZ = SPEC.fissure.maze.z;
  const mzDraftCount = 36;
  const mzDraftGeo = new THREE.BufferGeometry();
  const mzDraftPos = new Float32Array(mzDraftCount * 3);
  const mzDraftVel = new Float32Array(mzDraftCount);
  for (let i = 0; i < mzDraftCount; i++) {
    mzDraftPos[i * 3] = mzFisX + (rand() - 0.5) * 2.6;
    mzDraftPos[i * 3 + 1] = 0.4 + rand() * 5.8;
    mzDraftPos[i * 3 + 2] = mzFisZ + (rand() - 0.5) * 1.8;
    mzDraftVel[i] = 0.45 + rand() * 0.48;
  }
  mzDraftGeo.setAttribute('position', new THREE.BufferAttribute(mzDraftPos, 3));
  const mzDraftParticles = new THREE.Points(mzDraftGeo, coldDraftMat);
  scene.add(mzDraftParticles);

  // Dense floating spore motes across the Maze entry chamber, labyrinth corridors & Boss Room
  const mazeSporeCount = 420;
  const mazeSporeGeo = new THREE.BufferGeometry();
  const mazeSporePos = new Float32Array(mazeSporeCount * 3);
  const mazeSporePhase = new Float32Array(mazeSporeCount);
  for (let i = 0; i < mazeSporeCount; i++) {
    if (i < 90) {
      mazeSporePos[i * 3] = mazeCx + (rand() - 0.5) * 14.8;
      mazeSporePos[i * 3 + 1] = 0.35 + rand() * 6.0;
      mazeSporePos[i * 3 + 2] = mazeCz + (rand() - 0.5) * 14.8;
    } else if (i < 310) {
      mazeSporePos[i * 3] = 474.5 + rand() * 51.0;
      mazeSporePos[i * 3 + 1] = 0.35 + rand() * 5.2;
      mazeSporePos[i * 3 + 2] = -70.0 - rand() * 79.0;
    } else {
      mazeSporePos[i * 3] = SPEC.bossRoom.minX + 1.0 + rand() * (SPEC.bossRoom.maxX - SPEC.bossRoom.minX - 2.0);
      mazeSporePos[i * 3 + 1] = 0.45 + rand() * 9.5;
      mazeSporePos[i * 3 + 2] = SPEC.bossRoom.maxZ - 1.0 - rand() * (SPEC.bossRoom.maxZ - SPEC.bossRoom.minZ - 2.0);
    }
    mazeSporePhase[i] = rand() * Math.PI * 2;
  }
  mazeSporeGeo.setAttribute('position', new THREE.BufferAttribute(mazeSporePos, 3));
  const mazeSpores = new THREE.Points(mazeSporeGeo, sporeMat);
  scene.add(mazeSpores);

  // Shared mycelium wall & frontier ribbon textures reused by Maze, Boss Room & overworld Boss
  const myceliaWallTex = myceliaWallTexture();
  const frontierTex = bossFrontierRibbonTexture();

  // ─── 3d. Handcrafted Maze Body (x 470..530, z -70..-145), Landmarks & Exploration ──
  const mazeBodyGroup = new THREE.Group();
  scene.add(mazeBodyGroup);

  const MG = SPEC.mazeGrid;
  const mazeCellX = (c) => MG.originX + c * MG.pitch;
  const mazeCellZ = (r) => MG.originZ - r * MG.pitch;

  const mazeStoneWallMat = new THREE.MeshStandardMaterial({
    map: ruinWallMat.map,
    emissive: 0x16282b,
    emissiveMap: ruinWallMat.map,
    emissiveIntensity: 0.30,
    roughness: 0.90,
    metalness: 0.05,
  });
  const mazeMyceliaWallMat = new THREE.MeshStandardMaterial({
    map: myceliaWallTex,
    color: 0x7ba49e,
    emissive: 0x1f5650,
    emissiveMap: myceliaWallTex,
    emissiveIntensity: 0.42,
    roughness: 0.80,
    metalness: 0.04,
  });

  // Handcrafted spanning-tree labyrinth: 1 unique main path (18 cells) + 6 junctions + 6 dead ends
  const MAZE_EDGES = [
    // Main path: (3,0) -> (3,1) -> (1,1) -> (1,3) -> (4,3) -> (4,5) -> (2,5) -> (2,7) -> (2,8) -> (3,8) -> (3,9)
    [3, 0, 3, 1], [3, 1, 2, 1], [2, 1, 1, 1], [1, 1, 1, 2], [1, 2, 1, 3],
    [1, 3, 2, 3], [2, 3, 3, 3], [3, 3, 4, 3], [4, 3, 4, 4], [4, 4, 4, 5],
    [4, 5, 3, 5], [3, 5, 2, 5], [2, 5, 2, 6], [2, 6, 2, 7], [2, 7, 2, 8],
    [2, 8, 3, 8], [3, 8, 3, 9],
    // Branch 1 (East from (3,1) -> Dead End D1 (5,0) & D2 (5,2))
    [3, 1, 4, 1], [4, 1, 5, 1], [5, 1, 5, 0], [5, 1, 5, 2],
    // Branch 2 (West from (1,3) -> Dead End D3 (0,1))
    [1, 3, 0, 3], [0, 3, 0, 2], [0, 2, 0, 1],
    // Branch 3 (East from (4,5) -> Dead End D4 (6,4) & D5 (6,7))
    [4, 5, 5, 5], [5, 5, 6, 5], [6, 5, 6, 4], [6, 5, 6, 6], [6, 6, 6, 7],
    // Branch 4 (West from (2,7) -> Dead End D6 (0,8))
    [2, 7, 1, 7], [1, 7, 0, 7], [0, 7, 0, 8],
  ];

  const carvedCellMap = new Map();
  const openEdgeSet = new Set();
  const edgeKey = (c1, r1, c2, r2) => (
    c1 < c2 || (c1 === c2 && r1 < r2)
      ? `${c1},${r1}|${c2},${r2}`
      : `${c2},${r2}|${c1},${r1}`
  );
  for (const [c1, r1, c2, r2] of MAZE_EDGES) {
    carvedCellMap.set(`${c1},${r1}`, [c1, r1]);
    carvedCellMap.set(`${c2},${r2}`, [c2, r2]);
    openEdgeSet.add(edgeKey(c1, r1, c2, r2));
  }

  // Continuous damp floor & rough cavern rock ceiling covering entire maze footprint
  const mazeCorridorFloor = new THREE.Mesh(new THREE.PlaneGeometry(62, 84, 12, 16), mazeFloorMat);
  mazeCorridorFloor.rotation.x = -Math.PI / 2;
  mazeCorridorFloor.position.set(500, 0.0, -110.5);
  mazeBodyGroup.add(mazeCorridorFloor);

  const mazeCorridorCeil = new THREE.Mesh(new THREE.PlaneGeometry(62, 84, 10, 14), mazeCeilMat);
  mazeCorridorCeil.rotation.x = Math.PI / 2;
  mazeCorridorCeil.position.set(500, MG.wallH, -110.5);
  mazeBodyGroup.add(mazeCorridorCeil);

  // Stone flagstones along every carved cell and passage + overhead cavern rock ribs
  for (const [c, r] of carvedCellMap.values()) {
    const cx = mazeCellX(c);
    const cz = mazeCellZ(r);
    const paver = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.08, 3.8), flagstoneMat);
    paver.position.set(cx, 0.005, cz);
    paver.rotation.y = (((c * 7 + r * 13) % 5) - 2) * 0.03;
    mazeBodyGroup.add(paver);

    // Subtle overhead stone rib across alternating cells for underground depth
    if ((c + r) % 2 === 0) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(MG.corrW + 0.4, 0.72, 0.88), mazeCeilMat);
      rib.position.set(cx, MG.wallH - 0.36, cz);
      mazeBodyGroup.add(rib);
    }
  }
  for (const [c1, r1, c2, r2] of MAZE_EDGES) {
    const mx = (mazeCellX(c1) + mazeCellX(c2)) * 0.5;
    const mz = (mazeCellZ(r1) + mazeCellZ(r2)) * 0.5;
    const horiz = r1 === r2;
    const linkSlab = new THREE.Mesh(
      new THREE.BoxGeometry(horiz ? 3.5 : 2.8, 0.08, horiz ? 2.8 : 3.5),
      flagstoneMat
    );
    linkSlab.position.set(mx, 0.005, mz);
    mazeBodyGroup.add(linkSlab);
  }
  // Entry transition paver from chamber (500, -68) to cell (3, 0) (500, -72.5)
  const entryLinkPaver = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 3.6), flagstoneMat);
  entryLinkPaver.position.set(500, 0.005, -69.5);
  mazeBodyGroup.add(entryLinkPaver);

  // Deduplicated wall segments (6.0m visual length + 1.5m corner pillars -> zero Z-fighting)
  // Colliders span full pitch (7.5m) into corner blocks -> zero corner leaks, never intrudes into corridors.
  const hWalls = new Map(); // key `${c},${rowLine}` where rowLine in 0..rows (0 = south of r=0, rows = north of r=rows-1)
  const vWalls = new Map(); // key `${colLine},${r}` where colLine in 0..cols (0 = west of c=0, cols = east of c=cols-1)
  const activeCorners = new Set();

  const addHWall = (c, rowLine) => {
    // Keep south entrance at (3,0) and north Boss exit at (3,9) open
    if (c === 3 && rowLine === 0) return;
    if (c === 3 && rowLine === MG.rows) return;
    const key = `${c},${rowLine}`;
    if (hWalls.has(key)) return;
    hWalls.set(key, [c, rowLine]);
    activeCorners.add(`${c},${rowLine}`);
    activeCorners.add(`${c + 1},${rowLine}`);
  };
  const addVWall = (colLine, r) => {
    const key = `${colLine},${r}`;
    if (vWalls.has(key)) return;
    vWalls.set(key, [colLine, r]);
    activeCorners.add(`${colLine},${r}`);
    activeCorners.add(`${colLine},${r + 1}`);
  };

  for (const [c, r] of carvedCellMap.values()) {
    if (!openEdgeSet.has(edgeKey(c, r, c, r - 1))) addHWall(c, r);
    if (!openEdgeSet.has(edgeKey(c, r, c, r + 1))) addHWall(c, r + 1);
    if (!openEdgeSet.has(edgeKey(c, r, c - 1, r))) addVWall(c, r);
    if (!openEdgeSet.has(edgeKey(c, r, c + 1, r))) addVWall(c + 1, r);
  }

  // Deterministic mix of Ruin Stone Wall + Mycelium Wall (mycelium grows denser deeper north)
  const pickMazeWallMat = (a, b, orient) => {
    const h = (a * 37 + b * 17 + orient * 11) % 10;
    const myceliaThreshold = b >= 6 ? 6 : b >= 3 ? 4 : 3;
    return h < myceliaThreshold ? mazeMyceliaWallMat : mazeStoneWallMat;
  };

  for (const [c, rowLine] of hWalls.values()) {
    const wx = mazeCellX(c);
    const wz = (MG.originZ + MG.pitch * 0.5) - rowLine * MG.pitch; // rowLine 0 -> -68.75, rowLine 10 -> -143.75
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(MG.corrW, MG.wallH, MG.wallT),
      pickMazeWallMat(c, rowLine, 1)
    );
    wall.position.set(wx, MG.wallH * 0.5, wz);
    mazeBodyGroup.add(wall);
    addBoxCollider(wx, wz, MG.pitch, MG.wallT);
  }
  for (const [colLine, r] of vWalls.values()) {
    const wx = (MG.originX - MG.pitch * 0.5) + colLine * MG.pitch; // colLine 0 -> 473.75, colLine 7 -> 526.25
    const wz = mazeCellZ(r);
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(MG.wallT, MG.wallH, MG.corrW),
      pickMazeWallMat(colLine, r, 2)
    );
    wall.position.set(wx, MG.wallH * 0.5, wz);
    mazeBodyGroup.add(wall);
    addBoxCollider(wx, wz, MG.wallT, MG.pitch);
  }
  for (const key of activeCorners) {
    const [vc, vr] = key.split(',').map(Number);
    const wx = (MG.originX - MG.pitch * 0.5) + vc * MG.pitch;
    const wz = (MG.originZ + MG.pitch * 0.5) - vr * MG.pitch;
    const pillar = new THREE.Mesh(
      new THREE.BoxGeometry(MG.wallT, MG.wallH, MG.wallT),
      pickMazeWallMat(vc, vr, 3)
    );
    pillar.position.set(wx, MG.wallH * 0.5, wz);
    mazeBodyGroup.add(pillar);
  }

  // ── Two Engraved Stone Stelae (Entry Chamber + Mid-Main-Path) ───────────
  function buildMazeStele(x, z, ry, title, lines, accentHex = '#7decd8') {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry;

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.34, 0.85), gateTrimMat);
    plinth.position.y = 0.17;
    g.add(plinth);

    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.86, 2.55, 0.42), mazeStoneWallMat);
    slab.position.y = 1.60;
    g.add(slab);

    const tex = steleTextTexture(title, lines, accentHex);
    const faceMat = new THREE.MeshBasicMaterial({ map: tex });
    const front = new THREE.Mesh(new THREE.PlaneGeometry(1.70, 2.22), faceMat);
    front.position.set(0, 1.64, 0.22);
    g.add(front);

    // Soft glowing moss puddle at stele base so text reads clearly in dense spore fog
    const baseGlowMat = new THREE.MeshBasicMaterial({
      map: matPatchTex,
      color: new THREE.Color(accentHex),
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const baseGlow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), baseGlowMat);
    baseGlow.rotation.x = -Math.PI / 2;
    baseGlow.position.set(0, 0.025, 0.45);
    g.add(baseGlow);
    glowMats.push({ mat: baseGlowMat, base: 0.42, phase: x * 0.1 });

    scene.add(g);
  }

  // Stele #1: Entry Chamber northwest of open archway (clear of central walkway)
  buildMazeStele(
    495.2,
    -64.8,
    0.46,
    '迷宮區・菌母巢道',
    ['濃霧深處無圖可循', '但看菌光冷暖分明', '循暖光而行，勿貪冷白'],
    '#66ebd4'
  );
  addCircleCollider(495.2, -64.8, 0.88);

  // Stele #2: Mid-Main-Path (cell (3,3) flush against north wall, facing south)
  buildMazeStele(
    500.0,
    -97.2,
    0.0,
    '巢道石碑・循光詩',
    ['青轉幽藍入深紫', '琥珀微溫照母門', '冷白盡頭皆斷路', '循暖光而行，終見菌母'],
    '#9cc8ff'
  );
  addBoxCollider(500.0, -97.35, 2.2, 0.72);

  // ── Directional Color Landmarks (青→藍→紫→琥珀) & Cold-White Dead-End Clusters ──
  const landmarkCapMats = [];
  const landmarkHaloTex = softRadialTexture(
    'rgba(255, 255, 255, 0.88)',
    'rgba(255, 255, 255, 0)',
    0.40,
    'rgba(255, 255, 255, 0.34)'
  );
  function makeLandmarkCapMat(colorHex, emissiveHex, baseIntensity = 1.65) {
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: emissiveHex,
      emissiveIntensity: baseIntensity,
      roughness: 0.42,
    });
    landmarkCapMats.push({ mat, base: baseIntensity, phase: landmarkCapMats.length * 1.15 });
    return mat;
  }

  const LM_MATS = {
    cyan: makeLandmarkCapMat(0x4cf7de, 0x1fd8be, 1.75),
    blue: makeLandmarkCapMat(0x66b8ff, 0x2b84f0, 1.75),
    violet: makeLandmarkCapMat(0xc882ff, 0x9040ec, 1.78),
    amber: makeLandmarkCapMat(0xffbd59, 0xe8861e, 1.85),
    coldWhite: makeLandmarkCapMat(0xe4f3ff, 0xa8c8dc, 1.15),
  };

  function buildMazeCluster(x, z, tier, scale = 1.0, withLight = false) {
    const capMat = LM_MATS[tier];
    const colHex = {
      cyan: 0x2cead0,
      blue: 0x4ca8ff,
      violet: 0xb86bff,
      amber: 0xf5a83c,
      coldWhite: 0xd0e6f5,
    }[tier];
    const isDeadEnd = tier === 'coldWhite';
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    const count = isDeadEnd ? 4 : 6;
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2 + (x + z) * 0.13;
      const d = k === 0 ? 0.08 : (0.35 + (k % 3) * 0.24) * scale;
      const sc = (k === 0 ? 0.85 : 0.38 + ((k * 3) % 4) * 0.14) * scale;
      const h = (0.68 + (k % 3) * 0.34) * sc;
      const m = new THREE.Group();
      m.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
      m.rotation.z = Math.cos(a) * 0.14;
      m.rotation.x = Math.sin(a) * 0.14;
      const st = new THREE.Mesh(stemGeo, stemMat);
      st.scale.set(sc * 0.85, h, sc * 0.85);
      m.add(st);
      const cp = new THREE.Mesh(capGeo, capMat);
      cp.scale.set(sc * 0.96, sc * 0.72, sc * 0.96);
      cp.position.y = h;
      m.add(cp);
      g.add(m);
    }

    // Soft colored floor glow patch
    const pMat = new THREE.MeshBasicMaterial({
      map: matPatchTex,
      color: colHex,
      transparent: true,
      opacity: isDeadEnd ? 0.28 : 0.48,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const pRad = (isDeadEnd ? 1.55 : 2.55) * scale;
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(pRad * 2, pRad * 2), pMat);
    patch.rotation.x = -Math.PI / 2;
    patch.position.y = 0.026;
    g.add(patch);
    glowMats.push({ mat: pMat, base: pMat.opacity, phase: (x - z) * 0.09 });

    // Soft additive halo sprite so colored landmarks read clearly in 8-12m fog
    const haloMat = new THREE.SpriteMaterial({
      map: landmarkHaloTex,
      color: colHex,
      transparent: true,
      opacity: isDeadEnd ? 0.24 : 0.44,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const halo = new THREE.Sprite(haloMat);
    halo.position.set(0, 1.15 * scale, 0);
    halo.scale.setScalar((isDeadEnd ? 2.2 : 3.8) * scale);
    g.add(halo);

    if (withLight) {
      const pt = new THREE.PointLight(colHex, 3.6, 18.0, 1.35);
      pt.position.set(0, 2.4, 0);
      g.add(pt);
      bioLights.push({ light: pt, base: 3.6, phase: (x + z) * 0.07 });
    }

    mazeBodyGroup.add(g);
    addCircleCollider(x, z, isDeadEnd ? 0.52 : 0.65);
  }

  // Main Path Landmarks: Cyan -> Blue -> Violet -> Amber (cool to warm progression)
  buildMazeCluster(498.1, -81.8, 'cyan', 1.12, true);     // Turn 1: Junction (3,1) -> West
  buildMazeCluster(483.2, -78.2, 'cyan', 0.85, false);    // Echo elbow (1,1) -> North
  buildMazeCluster(486.8, -96.8, 'blue', 1.12, true);     // Turn 2: Junction (1,3) -> East
  buildMazeCluster(509.3, -93.2, 'blue', 0.85, false);    // Echo elbow (4,3) -> North
  buildMazeCluster(505.7, -111.8, 'violet', 1.14, true);  // Turn 3: Junction (4,5) -> West
  buildMazeCluster(490.7, -108.2, 'violet', 0.85, false); // Echo elbow (2,5) -> North
  buildMazeCluster(494.3, -126.8, 'amber', 1.16, true);   // Turn 4: Junction (2,7) -> North
  buildMazeCluster(501.8, -130.7, 'amber', 0.88, false);  // Echo elbow (3,8) -> North
  buildMazeCluster(497.9, -141.9, 'amber', 0.92, false);  // Boss Threshold Left Beacon (3,9)
  buildMazeCluster(502.1, -141.9, 'amber', 0.92, false);  // Boss Threshold Right Beacon (3,9)

  // Dead-End Cool-White Small Mushroom Clusters (all 6 dead ends)
  buildMazeCluster(516.7, -70.7, 'coldWhite', 0.72, false);  // Dead End D1 (5,0)
  buildMazeCluster(513.3, -89.3, 'coldWhite', 0.72, false);  // Dead End D2 (5,2)
  buildMazeCluster(475.8, -78.2, 'coldWhite', 0.72, false);  // Dead End D3 (0,1)
  buildMazeCluster(524.2, -100.7, 'coldWhite', 0.72, false); // Dead End D4 (6,4)
  buildMazeCluster(520.8, -126.8, 'coldWhite', 0.72, false); // Dead End D5 (6,7)
  buildMazeCluster(477.5, -134.3, 'coldWhite', 0.72, false); // Dead End D6 (0,8)

  // ── Exploration Elements: 3 Wild Strain Gathering Points + 2 Dead-End Relics ──
  const WILD_STRAIN_ITEM_NAME = '野生菌株';
  const mazeInteractables = [];

  function addWildStrainSpot(id, x, z, subtitle) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    // Mossy stone ledge cradling a bright lime-teal wild mycelium specimen
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), mazeStoneWallMat);
    rock.scale.set(1.25, 0.62, 1.1);
    rock.position.y = 0.24;
    g.add(rock);

    const specimenGroup = new THREE.Group();
    specimenGroup.position.y = 0.42;
    const specMat = new THREE.MeshStandardMaterial({
      color: 0x7effc8,
      emissive: 0x32e8a0,
      emissiveIntensity: 1.8,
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
    }
    g.add(specimenGroup);

    const haloMat = new THREE.SpriteMaterial({
      map: landmarkHaloTex,
      color: 0x62ffbe,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const halo = new THREE.Sprite(haloMat);
    halo.position.set(0, 0.92, 0);
    halo.scale.setScalar(1.85);
    g.add(halo);

    mazeBodyGroup.add(g);
    addCircleCollider(x, z, 0.48);
    mazeInteractables.push({
      id,
      type: 'strain',
      x,
      z,
      radius: 2.8,
      subtitle,
      collected: false,
      specimenGroup,
      specMat,
      halo,
      haloMat,
    });
  }

  addWildStrainSpot('strain_1', 514.4, -70.9, '潮石野生菌株');
  addWildStrainSpot('strain_2', 478.2, -78.4, '幽霧野生菌株');
  addWildStrainSpot('strain_3', 523.1, -126.6, '深層野生菌株');

  function addDeadEndRelic(id, x, z, title, inscription) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.68, 0.72, 8), gateTrimMat);
    base.position.y = 0.36;
    g.add(base);

    const tablet = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.78, 0.16), brassMat);
    tablet.position.set(0, 1.08, 0);
    tablet.rotation.x = -0.18;
    tablet.rotation.y = 0.32;
    g.add(tablet);

    const runeMat = new THREE.MeshBasicMaterial({ color: 0xffe4a8 });
    const runeStrip = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.48), runeMat);
    runeStrip.position.set(0, 1.08, 0.09);
    runeStrip.rotation.x = -0.18;
    runeStrip.rotation.y = 0.32;
    g.add(runeStrip);

    const haloMat = new THREE.SpriteMaterial({
      map: landmarkHaloTex,
      color: 0xffd68a,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const halo = new THREE.Sprite(haloMat);
    halo.position.set(0, 1.16, 0);
    halo.scale.setScalar(1.9);
    g.add(halo);

    mazeBodyGroup.add(g);
    addCircleCollider(x, z, 0.62);
    mazeInteractables.push({
      id,
      type: 'relic',
      x,
      z,
      radius: 2.8,
      title,
      inscription,
      halo,
      haloMat,
    });
  }

  addDeadEndRelic(
    'relic_1',
    515.6,
    -89.1,
    '菌燈匠石板',
    '【遺跡銘文・菌燈匠石板】\n「外環生冷光，深巢藏餘溫。封巢者以四色菌叢標記正道：青起、藍折、紫沉、琥珀為門——切莫追逐冷白死脈。」'
  );
  addDeadEndRelic(
    'relic_2',
    521.9,
    -100.9,
    '舊世代採掘紀事石匣',
    '【遺跡銘文・舊世代採掘紀事】\n「第五層之主非獸非魔，乃整面呼吸之菌壁。若無無菌圈靜苔所煉抑制劑，刀劍難傷其脈；破壁之後，北龕石階直通上層。」'
  );

  // ─── 3e. Boss Room Space (x 483..517, z -152..-182), Membrane Door & Rear Alcove ──
  const BR = SPEC.bossRoom;
  const bossRoomGroup = new THREE.Group();
  scene.add(bossRoomGroup);

  // Boss Approach Corridor linking maze cell (3,9) (z = -143.0) to Boss Room doorway (z = -152.0)
  const approachLen = 9.0;
  const approachMidZ = -147.5;
  for (const side of [-1, 1]) {
    const appWall = new THREE.Mesh(new THREE.BoxGeometry(1.5, MG.wallH, approachLen), mazeMyceliaWallMat);
    appWall.position.set(500 + side * 3.75, MG.wallH * 0.5, approachMidZ);
    bossRoomGroup.add(appWall);
    addBoxCollider(500 + side * 3.75, approachMidZ, 1.5, approachLen);
  }
  const appCeil = new THREE.Mesh(new THREE.PlaneGeometry(9.0, approachLen), mazeCeilMat);
  appCeil.rotation.x = Math.PI / 2;
  appCeil.position.set(500, MG.wallH, approachMidZ);
  bossRoomGroup.add(appCeil);
  for (const pz of [-144.8, -147.8, -150.8]) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.08, 2.2), flagstoneMat);
    slab.position.set(500, 0.005, pz);
    bossRoomGroup.add(slab);
  }

  // Carved stone doorway frame & translucent pulsing Mycelium Membrane Door at z = -150.0
  for (const side of [-1, 1]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 5.4, 1.15), gateTrimMat);
    jamb.position.set(500 + side * 2.98, 2.7, BR.doorZ);
    bossRoomGroup.add(jamb);
  }
  const doorArchTop = new THREE.Mesh(new THREE.BoxGeometry(6.6, 1.1, 1.25), gateTrimMat);
  doorArchTop.position.set(500, 5.65, BR.doorZ);
  bossRoomGroup.add(doorArchTop);

  const membraneDoorTex = membraneDoorTexture();
  const membraneDoorMat = new THREE.MeshBasicMaterial({
    map: membraneDoorTex,
    color: 0x8ef2dc,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const membraneLeft = new THREE.Mesh(new THREE.PlaneGeometry(3.25, 5.25), membraneDoorMat);
  membraneLeft.position.set(500 - 1.52, 2.62, BR.doorZ);
  bossRoomGroup.add(membraneLeft);
  const membraneRight = new THREE.Mesh(new THREE.PlaneGeometry(3.25, 5.25), membraneDoorMat);
  membraneRight.position.set(500 + 1.52, 2.62, BR.doorZ + 0.03);
  bossRoomGroup.add(membraneRight);

  const membraneDoor = {
    state: 'closed',       // 'closed' | 'open' | 'closing'
    openAmount: 0,         // 0 = sealed, 1 = parted
    openTimer: 0,
    openedFromSide: 'south',
  };

  // Boss Room Arena Floor (34m wide x 30m deep: x 483..517, z -152..-182)
  const brW = BR.maxX - BR.minX; // 34
  const brD = BR.maxZ - BR.minZ; // 30
  const brCx = (BR.minX + BR.maxX) * 0.5; // 500
  const brCz = (BR.minZ + BR.maxZ) * 0.5; // -167
  const brWallH = 11.4;

  const brFloor = new THREE.Mesh(new THREE.PlaneGeometry(brW + 3.0, brD + 3.0, 12, 12), mazeFloorMat);
  brFloor.rotation.x = -Math.PI / 2;
  brFloor.position.set(brCx, 0.0, brCz);
  bossRoomGroup.add(brFloor);

  // Entry flagstones from south membrane door toward center arena safe circle
  for (let z = -153.5; z >= -159.5; z -= 2.4) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.08, 1.9), flagstoneMat);
    slab.position.set(brCx, 0.005, z);
    bossRoomGroup.add(slab);
  }

  // Central Arena Safe Circle using existing frontierTex (bossFrontierRibbonTexture)
  const safeRingSegs = 48;
  const safeInnerR = 7.4;
  const safeOuterR = 9.2;
  const safePos = new Float32Array((safeRingSegs + 1) * 2 * 3);
  const safeUvs = new Float32Array((safeRingSegs + 1) * 2 * 2);
  const safeIdx = [];
  for (let i = 0; i <= safeRingSegs; i++) {
    const t = i / safeRingSegs;
    const ang = t * Math.PI * 2;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const b = i * 6;
    safePos[b] = ca * safeInnerR;
    safePos[b + 1] = 0.045;
    safePos[b + 2] = sa * safeInnerR;
    safePos[b + 3] = ca * safeOuterR;
    safePos[b + 4] = 0.045;
    safePos[b + 5] = sa * safeOuterR;
    const ub = i * 4;
    safeUvs[ub] = t * 4;
    safeUvs[ub + 1] = 0;
    safeUvs[ub + 2] = t * 4;
    safeUvs[ub + 3] = 1;
    if (i < safeRingSegs) {
      const a = i * 2, b2 = a + 1, c2 = a + 2, d2 = a + 3;
      safeIdx.push(a, b2, c2, b2, d2, c2);
    }
  }
  const safeRingGeo = new THREE.BufferGeometry();
  safeRingGeo.setAttribute('position', new THREE.BufferAttribute(safePos, 3));
  safeRingGeo.setAttribute('uv', new THREE.BufferAttribute(safeUvs, 2));
  safeRingGeo.setIndex(safeIdx);
  const bossSafeCircleMat = new THREE.MeshBasicMaterial({
    map: frontierTex,
    color: 0x3ef2d6,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const bossSafeCircleMesh = new THREE.Mesh(safeRingGeo, bossSafeCircleMat);
  bossSafeCircleMesh.position.set(brCx, 0, brCz);
  bossRoomGroup.add(bossSafeCircleMesh);

  // Subtle carved flagstone ring framing the inner edge of the frontier safe circle
  const safeStoneRingMat = new THREE.MeshStandardMaterial({
    map: flagstoneTex,
    color: 0x5c8488,
    emissive: 0x1a4448,
    emissiveIntensity: 0.35,
    roughness: 0.72,
    metalness: 0.06,
  });
  const safeStoneRing = new THREE.Mesh(new THREE.RingGeometry(6.9, 7.42, 48), safeStoneRingMat);
  safeStoneRing.rotation.x = -Math.PI / 2;
  safeStoneRing.position.set(brCx, 0.02, brCz);
  bossRoomGroup.add(safeStoneRing);

  // Boss Room Perimeter Walls (West, East, South wings with 6m door opening, North wings with 12m alcove portal)
  const brWestWall = new THREE.Mesh(new THREE.BoxGeometry(1.5, brWallH, brD + 3.0), mazeStoneWallMat);
  brWestWall.position.set(BR.minX - 0.75, brWallH * 0.5, brCz);
  bossRoomGroup.add(brWestWall);
  addBoxCollider(BR.minX - 0.75, brCz, 1.5, brD + 3.0);

  const brEastWall = new THREE.Mesh(new THREE.BoxGeometry(1.5, brWallH, brD + 3.0), mazeStoneWallMat);
  brEastWall.position.set(BR.maxX + 0.75, brWallH * 0.5, brCz);
  bossRoomGroup.add(brEastWall);
  addBoxCollider(BR.maxX + 0.75, brCz, 1.5, brD + 3.0);

  // South flanking walls (opening x 497..503)
  for (const side of [-1, 1]) {
    const sWing = new THREE.Mesh(new THREE.BoxGeometry(15.5, brWallH, 1.5), mazeStoneWallMat);
    sWing.position.set(brCx + side * 10.75, brWallH * 0.5, BR.maxZ + 0.75);
    bossRoomGroup.add(sWing);
    addBoxCollider(brCx + side * 10.75, BR.maxZ + 0.75, 15.5, 1.5);
  }
  // North flanking rock walls (opening x 494..506 for Rear Alcove behind Boss Mycelium Wall)
  for (const side of [-1, 1]) {
    const nWing = new THREE.Mesh(new THREE.BoxGeometry(12.5, brWallH, 1.5), mazeStoneWallMat);
    nWing.position.set(brCx + side * 12.25, brWallH * 0.5, BR.minZ - 0.75);
    bossRoomGroup.add(nWing);
    addBoxCollider(brCx + side * 12.25, BR.minZ - 0.75, 12.5, 1.5);
  }

  // Tall vaulted rock ceiling over the Boss Room (crown y ~ 17.2m) + rock arch ribs + sealed end bulkheads
  const brVaultR = 18.6;
  const brVaultScaleY = 0.38;
  const brVaultBaseY = 10.1;
  const brVaultGeo = new THREE.CylinderGeometry(brVaultR, brVaultR, brD + 3.2, 28, 1, true, -Math.PI / 2, Math.PI);
  brVaultGeo.rotateX(-Math.PI / 2);
  brVaultGeo.scale(1, brVaultScaleY, 1);
  const brVault = new THREE.Mesh(brVaultGeo, mazeCeilMat);
  brVault.position.set(brCx, brVaultBaseY, brCz);
  bossRoomGroup.add(brVault);

  const brRibGeo = new THREE.TorusGeometry(18.2, 1.15, 7, 24, Math.PI);
  brRibGeo.scale(1, brVaultScaleY, 1);
  for (const rz of [-155.5, -161.5, -167.0, -172.5, -178.5]) {
    const rib = new THREE.Mesh(brRibGeo, mazeCeilMat);
    rib.position.set(brCx, brVaultBaseY, rz);
    bossRoomGroup.add(rib);
  }

  // South vaulted gable sealing y = 5.4..17.6 above doorway (zero sky leak)
  const brSouthGable = new THREE.Shape();
  brSouthGable.moveTo(-18.8, 5.4);
  brSouthGable.lineTo(18.8, 5.4);
  brSouthGable.lineTo(18.8, brVaultBaseY);
  for (let i = 0; i <= 24; i++) {
    const t = (i / 24) * Math.PI;
    brSouthGable.lineTo(Math.cos(t) * 18.8, brVaultBaseY + Math.sin(t) * (brVaultR * brVaultScaleY + 0.35));
  }
  brSouthGable.lineTo(-18.8, 5.4);
  const brSouthGableMesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(brSouthGable, { depth: 1.5, bevelEnabled: false }),
    mazeCeilMat
  );
  brSouthGableMesh.position.set(brCx, 0, BR.maxZ);
  bossRoomGroup.add(brSouthGableMesh);

  // North vaulted gable sealing y = 8.5..17.6 above alcove portal (zero sky leak)
  const brNorthGable = new THREE.Shape();
  brNorthGable.moveTo(-18.8, 8.5);
  brNorthGable.lineTo(18.8, 8.5);
  brNorthGable.lineTo(18.8, brVaultBaseY);
  for (let i = 0; i <= 24; i++) {
    const t = (i / 24) * Math.PI;
    brNorthGable.lineTo(Math.cos(t) * 18.8, brVaultBaseY + Math.sin(t) * (brVaultR * brVaultScaleY + 0.35));
  }
  brNorthGable.lineTo(-18.8, 8.5);
  const brNorthGableMesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(brNorthGable, { depth: 1.5, bevelEnabled: false }),
    mazeCeilMat
  );
  brNorthGableMesh.position.set(brCx, 0, BR.minZ - 1.5);
  bossRoomGroup.add(brNorthGableMesh);

  // Perimeter stone pilasters & floor bioluminescent moss patches lining the arena flanks
  for (const side of [-1, 1]) {
    for (const pz of [-157, -167, -177]) {
      const pilX = brCx + side * 16.1;
      const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.96, brWallH, 8), mazeStoneWallMat);
      pil.position.set(pilX, brWallH * 0.5, pz);
      bossRoomGroup.add(pil);
      addCircleCollider(pilX, pz, 0.98);

      const mMat = new THREE.MeshBasicMaterial({
        map: matPatchTex,
        color: 0x32d4ba,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const patch = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), mMat);
      patch.rotation.x = -Math.PI / 2;
      patch.position.set(brCx + side * 13.8, 0.02, pz);
      bossRoomGroup.add(patch);
      glowMats.push({ mat: mMat, base: 0.34, phase: pz * 0.2 + side });
    }
  }

  // Central vaulted cool cyan-teal bioluminescent light (keeps room walls cool so warm Boss stands out)
  const bossRoomCenterLight = new THREE.PointLight(0x36cbb8, 3.6, 36, 1.25);
  bossRoomCenterLight.position.set(brCx, 9.2, brCz);
  bossRoomGroup.add(bossRoomCenterLight);
  bioLights.push({ light: bossRoomCenterLight, base: 3.6, phase: 0.8 });

  // ── Rear Alcove (後方龕室：z -182..-190, x 494..506，HP 0 枯萎後開放) ────────
  const alcW = BR.alcoveMaxX - BR.alcoveMinX; // 12
  const alcD = BR.alcoveMaxZ - BR.alcoveMinZ; // 8
  const alcCz = (BR.alcoveMinZ + BR.alcoveMaxZ) * 0.5; // -186
  const alcH = 10.2;
  const ALCOVE_PEDESTAL_POS = { x: brCx, z: -184.2 };
  const ALCOVE_OBELISK_POS = { x: brCx + 4.4, z: -185.2 };

  const alcoveGroup = new THREE.Group();
  scene.add(alcoveGroup);

  const alcFloor = new THREE.Mesh(new THREE.PlaneGeometry(alcW + 1.5, alcD + 1.5), flagstoneMat);
  alcFloor.rotation.x = -Math.PI / 2;
  alcFloor.position.set(brCx, 0.0, alcCz);
  alcoveGroup.add(alcFloor);

  // Enclosed alcove stone walls (West, East, North) + colliders
  const alcWest = new THREE.Mesh(new THREE.BoxGeometry(1.5, alcH, alcD + 1.5), mazeStoneWallMat);
  alcWest.position.set(BR.alcoveMinX - 0.75, alcH * 0.5, alcCz - 0.4);
  alcoveGroup.add(alcWest);
  addBoxCollider(BR.alcoveMinX - 0.75, alcCz - 0.4, 1.5, alcD + 1.5);

  const alcEast = new THREE.Mesh(new THREE.BoxGeometry(1.5, alcH, alcD + 1.5), mazeStoneWallMat);
  alcEast.position.set(BR.alcoveMaxX + 0.75, alcH * 0.5, alcCz - 0.4);
  alcoveGroup.add(alcEast);
  addBoxCollider(BR.alcoveMaxX + 0.75, alcCz - 0.4, 1.5, alcD + 1.5);

  const alcNorth = new THREE.Mesh(new THREE.BoxGeometry(alcW + 3.0, alcH, 1.5), mazeStoneWallMat);
  alcNorth.position.set(brCx, alcH * 0.5, BR.alcoveMinZ - 0.75);
  alcoveGroup.add(alcNorth);
  addBoxCollider(brCx, BR.alcoveMinZ - 0.75, alcW + 3.0, 1.5);

  // Ceiling + luminous upper skylight shaft cap (no sky leak)
  const alcCeil = new THREE.Mesh(new THREE.PlaneGeometry(alcW + 2.0, alcD + 2.0), mazeCeilMat);
  alcCeil.rotation.x = Math.PI / 2;
  alcCeil.position.set(brCx, alcH, alcCz);
  alcoveGroup.add(alcCeil);

  const skylightCap = new THREE.Mesh(
    new THREE.CircleGeometry(2.1, 20),
    new THREE.MeshBasicMaterial({ color: 0xfff2cc })
  );
  skylightCap.rotation.x = Math.PI / 2;
  skylightCap.position.set(brCx, alcH - 0.06, -187.8);
  alcoveGroup.add(skylightCap);

  // Treasure Chest Pedestal (寶箱台座) + Floating「活織圓盾」Display
  const pedestalGroup = new THREE.Group();
  pedestalGroup.position.set(ALCOVE_PEDESTAL_POS.x, 0, ALCOVE_PEDESTAL_POS.z);
  const pedStep = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.32, 0.24, 8), limeTrimMat);
  pedStep.position.y = 0.12;
  pedestalGroup.add(pedStep);
  const pedBody = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.92, 0.72, 8), gateTrimMat);
  pedBody.position.y = 0.60;
  pedestalGroup.add(pedBody);
  const pedRim = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.05, 8, 24), brassMat);
  pedRim.rotation.x = Math.PI / 2;
  pedRim.position.y = 0.96;
  pedestalGroup.add(pedRim);

  // Sculpted Living-Weave Buckler (活織圓盾) hovering above the pedestal until claimed
  const alcoveShieldGroup = new THREE.Group();
  alcoveShieldGroup.position.set(0, 1.62, 0);
  const bucklerBodyMat = new THREE.MeshStandardMaterial({
    color: 0x4ae0b4,
    emissive: 0x22b88c,
    emissiveIntensity: 0.95,
    roughness: 0.34,
    metalness: 0.28,
  });
  const bucklerDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.09, 24), bucklerBodyMat);
  bucklerDisc.rotation.x = Math.PI / 2;
  alcoveShieldGroup.add(bucklerDisc);
  const bucklerRim = new THREE.Mesh(new THREE.TorusGeometry(0.57, 0.055, 10, 28), brassMat);
  alcoveShieldGroup.add(bucklerRim);
  const bucklerBoss = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xffd990, emissive: 0xe8a43c, emissiveIntensity: 1.2, roughness: 0.28, metalness: 0.55 })
  );
  bucklerBoss.scale.set(1, 1, 0.55);
  bucklerBoss.position.z = 0.05;
  alcoveShieldGroup.add(bucklerBoss);
  const alcoveShieldHaloMat = new THREE.SpriteMaterial({
    map: landmarkHaloTex,
    color: 0xffe49e,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const alcoveShieldHalo = new THREE.Sprite(alcoveShieldHaloMat);
  alcoveShieldHalo.scale.setScalar(2.4);
  alcoveShieldGroup.add(alcoveShieldHalo);
  pedestalGroup.add(alcoveShieldGroup);

  alcoveGroup.add(pedestalGroup);
  addCircleCollider(ALCOVE_PEDESTAL_POS.x, ALCOVE_PEDESTAL_POS.z, 1.18);

  // Return Teleport Obelisk (傳送光碑 — 返回卡爾路因廣場) on East flank of Rear Alcove
  const obeliskGroup = new THREE.Group();
  obeliskGroup.position.set(ALCOVE_OBELISK_POS.x, 0, ALCOVE_OBELISK_POS.z);
  obeliskGroup.rotation.y = -0.35;
  const obPlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.88, 0.28, 8), limeTrimMat);
  obPlinth.position.y = 0.14;
  obeliskGroup.add(obPlinth);
  const obBody = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.46, 2.75, 6), limeWallMat);
  obBody.position.y = 1.64;
  obeliskGroup.add(obBody);
  const obCap = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.62, 6), brassMat);
  obCap.position.y = 3.32;
  obeliskGroup.add(obCap);
  const obRuneMat = new THREE.MeshBasicMaterial({ color: 0x9ef0ff });
  const obRune = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 1.65), obRuneMat);
  obRune.position.set(0, 1.72, 0.435);
  obRune.rotation.x = -0.052;
  obeliskGroup.add(obRune);
  const obeliskRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.68, 0.045, 10, 28),
    new THREE.MeshBasicMaterial({ color: 0x8beeff })
  );
  obeliskRing.position.set(0, 2.05, 0);
  obeliskGroup.add(obeliskRing);
  const obeliskHaloMat = new THREE.SpriteMaterial({
    map: landmarkHaloTex,
    color: 0x8beeff,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const obeliskHalo = new THREE.Sprite(obeliskHaloMat);
  obeliskHalo.position.set(0, 2.05, 0);
  obeliskHalo.scale.setScalar(2.6);
  obeliskGroup.add(obeliskHalo);
  const obeliskLight = new THREE.PointLight(0x88ebff, 0.0, 11, 1.35);
  obeliskLight.position.set(0, 2.2, 0.4);
  obeliskGroup.add(obeliskLight);
  alcoveGroup.add(obeliskGroup);
  addCircleCollider(ALCOVE_OBELISK_POS.x, ALCOVE_OBELISK_POS.z, 0.72);

  // Upward Staircase Imagery (向上階梯意象) rising northward toward Floor 6
  const stairSteps = 8;
  for (let i = 0; i < stairSteps; i++) {
    const sh = 0.30;
    const step = new THREE.Mesh(new THREE.BoxGeometry(4.4, sh * (i + 1), 0.48), limeWallMat);
    step.position.set(brCx, sh * (i + 1) * 0.5, -185.9 - i * 0.46);
    alcoveGroup.add(step);
  }
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.7, 3.9), gateTrimMat);
    rail.position.set(brCx + side * 2.42, 1.35, -187.6);
    alcoveGroup.add(rail);
    addBoxCollider(brCx + side * 2.42, -187.6, 0.48, 3.9);
  }
  const upperPortalGlowMat = new THREE.MeshBasicMaterial({ color: 0xffefc6, transparent: true, opacity: 0.0 });
  const upperPortalGlow = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 4.4), upperPortalGlowMat);
  upperPortalGlow.position.set(brCx, 4.5, -189.88);
  alcoveGroup.add(upperPortalGlow);

  // Overhead Volumetric Light Shaft (上方透下的光柱) illuminating stairs & pedestal (reveals when Boss falls)
  const lightShaftMat = new THREE.MeshBasicMaterial({
    map: lightShaftTexture(),
    color: 0xfff0c4,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const lightShaft = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 2.85, 9.6, 20, 1, true), lightShaftMat);
  lightShaft.position.set(brCx, 5.2, -187.4);
  lightShaft.rotation.x = 0.14;
  alcoveGroup.add(lightShaft);

  const alcoveShaftLight = new THREE.PointLight(0xffe6a8, 0.0, 16, 1.25);
  alcoveShaftLight.position.set(brCx, 5.0, -187.2);
  alcoveGroup.add(alcoveShaftLight);

  // ─── 4. Boss Area: Mycelia, the Breathing Wall (菌母・米塞莉亞 — Boss 房北牆) ──
  const BOSS_CENTER_X = brCx; // 500.0
  const BOSS_MAX_HP = 3;
  const BOSS_BREATH_PERIOD = 6.0;
  const BOSS_WALL_HALF_W = (BR.maxX - BR.minX) * 0.5; // 17.0 (matches 34m Boss Room width)
  const BOSS_WALL_ARC_K = 0.009;
  const BOSS_INTERACT_DIST = 4.6;
  const INHIBITOR_ITEM_NAME = '培養抑制劑';
  const BUCKLER_ITEM_NAME = '活織圓盾';
  const BOSS_BASE_Z_BY_HP = [-181.4, -180.0, -178.4, -176.4];
  const BOSS_PUSH_AMP_BY_HP = [0, 2.2, 2.9, 3.5];

  const BOSS_TRANSITIONS = {
    inactive: new Set(['active']),
    active: new Set(['paused', 'done']),
    paused: new Set(['active']),
    done: new Set(),
  };

  const boss = {
    state: 'inactive',
    hp: BOSS_MAX_HP,
    maxHp: BOSS_MAX_HP,
    breathTime: 0,
    frontZ: BOSS_BASE_Z_BY_HP[BOSS_MAX_HP],
    breathPush: 0,
    hitFlash: 0,
    witherProgress: 0,
    actionCooldown: 0,
    noItemHintCooldown: 0,
    rewardGranted: false,
    segLit: [1, 1, 1], // 0: central core (HP>=1), 1: mid flanks (HP>=2), 2: outer wings (HP>=3)
  };

  function bossWallFrontZ(x) {
    const dx = clamp(x - BOSS_CENTER_X, -BOSS_WALL_HALF_W, BOSS_WALL_HALF_W);
    return boss.frontZ + boss.breathPush - BOSS_WALL_ARC_K * dx * dx;
  }

  // Sculpted Organic Living Mycelium Wall occupying the entire Boss Room north wall (two wings that wither & part)
  const bossGroup = new THREE.Group();
  bossGroup.position.set(BOSS_CENTER_X, 0, boss.frontZ);
  scene.add(bossGroup);

  const bossFleshTex = bossFleshTexture();
  const bossFleshBaseCol = new THREE.Color(0xaa6e7a);   // deep warm brown-purple flesh contrasting cool cyan walls
  const bossFleshWitherCol = new THREE.Color(0x4a403e); // charred ash-brown when withered
  const bossFleshEmissiveCol = new THREE.Color(0x581d2a);
  const bossFleshFlashCol = new THREE.Color(0xffc988);
  const bossFleshMat = new THREE.MeshStandardMaterial({
    map: bossFleshTex,
    color: bossFleshBaseCol.clone(),
    emissive: bossFleshEmissiveCol.clone(),
    emissiveMap: bossFleshTex,
    emissiveIntensity: 0.50,
    roughness: 0.84,
    metalness: 0.04,
  });

  const { map: bossSacTex, emissiveMap: bossSacEmissiveTex } = bossSacTextures();
  const bossSacActiveCol = new THREE.Color(0xe88a54);
  const bossSacDarkCol = new THREE.Color(0x453434);
  const bossSacEmissiveActive = new THREE.Color(0xff7e2e);
  const bossSacEmissiveHot = new THREE.Color(0xffa83e);
  const bossSacEmissiveDark = new THREE.Color(0x1c0d0c);

  const bossNodeActiveCol = new THREE.Color(0xffb44a);
  const bossNodeDarkCol = new THREE.Color(0x3a2e2e);
  const bossNodeEmissiveActive = new THREE.Color(0xff6a2a);
  const bossNodeEmissiveDark = new THREE.Color(0x180a08);

  const bossNodeHaloTex = softRadialTexture(
    'rgba(255, 206, 114, 0.96)',
    'rgba(235, 68, 18, 0)',
    0.42,
    'rgba(255, 120, 42, 0.52)'
  );

  // Per-segment materials (0 = central core HP>=1, 1 = mid flanks HP>=2, 2 = outer wings HP>=3)
  // so HP 3->2->1 visibly extinguishes segments one by one while keeping zero extra texture allocations
  const bossRimCamPos = new THREE.Vector3();
  const bossSacMats = [];
  const bossRimMats = [];
  const bossNodeMats = [];
  const bossNodeHaloMats = [];
  for (let seg = 0; seg < 3; seg++) {
    bossSacMats.push(new THREE.MeshStandardMaterial({
      map: bossSacTex,
      color: bossSacActiveCol.clone(),
      emissive: bossSacEmissiveActive.clone(),
      emissiveMap: bossSacEmissiveTex,
      emissiveIntensity: 1.35,
      roughness: 0.28,
      metalness: 0.06,
    }));
    // FrontSide Fresnel rim-light shader tracing every organic bellows sac silhouette in warm amber-gold
    bossRimMats.push(new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0xffa03c) },
        uOpacity: { value: 0.72 },
        uCamPos: { value: bossRimCamPos },
      },
      vertexShader: `
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform vec3 uCamPos;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        void main() {
          vec3 N = normalize(vWorldNormal);
          vec3 V = normalize(uCamPos - vWorldPos);
          float ndotv = clamp(dot(N, V), 0.0, 1.0);
          float rim = pow(1.0 - ndotv, 2.05);
          float dist = length(uCamPos - vWorldPos);
          float fogAtten = exp(-pow(dist * 0.030, 2.0));
          float alpha = rim * uOpacity * fogAtten;
          gl_FragColor = vec4(uColor * (0.95 + rim * 0.75), alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    bossNodeMats.push(new THREE.MeshStandardMaterial({
      color: bossNodeActiveCol.clone(),
      emissive: bossNodeEmissiveActive.clone(),
      emissiveIntensity: 1.75,
      roughness: 0.30,
      metalness: 0.05,
    }));
    bossNodeHaloMats.push(new THREE.SpriteMaterial({
      map: bossNodeHaloTex,
      color: 0xff9636,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
  }

  const bossLeftWing = new THREE.Group();
  const bossRightWing = new THREE.Group();
  bossGroup.add(bossLeftWing, bossRightWing);

  const bossSacs = [];
  const bossNodes = [];

  for (const side of [-1, 1]) {
    const wing = side < 0 ? bossLeftWing : bossRightWing;
    // Full-width organic dark plum-brown flesh lobes spanning x = ±17.0 (sealing the 8.5m alcove portal while alive)
    // Rounded organic domes & columns avoid boxy staircase edges behind the glowing bellows sacs
    const lobes = [
      { cx: 1.85, w: 4.5, h: 10.2, d: 5.2, y: 5.0 },
      { cx: 5.35, w: 4.6, h: 9.8, d: 5.0, y: 4.8 },
      { cx: 8.85, w: 4.5, h: 9.3, d: 4.8, y: 4.55 },
      { cx: 12.25, w: 4.4, h: 8.8, d: 4.6, y: 4.3 },
      { cx: 15.45, w: 3.9, h: 8.4, d: 4.4, y: 4.1 },
    ];
    for (let li = 0; li < lobes.length; li++) {
      const lb = lobes[li];
      const wx = side * lb.cx;
      const arcZ = -BOSS_WALL_ARC_K * wx * wx;
      const body = new THREE.Mesh(new THREE.BoxGeometry(lb.w, lb.h, lb.d), bossFleshMat);
      body.position.set(wx, lb.y, arcZ - lb.d * 0.5 - 0.65);
      body.rotation.y = -side * lb.cx * 0.016;
      wing.add(body);

      // Organic sculpted ridge mound crowning each lobe so the top silhouette reads as living fungal flesh
      const crownGeo = makeBossSacGeometry(6501 + li * 83 + (side > 0 ? 41 : 0));
      const crown = new THREE.Mesh(crownGeo, bossFleshMat);
      crown.scale.set(lb.w * 0.62, 1.85, lb.d * 0.48);
      crown.position.set(wx, lb.h - 0.35, arcZ - lb.d * 0.42 - 0.45);
      wing.add(crown);

      // Organic rounded root buttresses tucked cleanly behind the lower sacs into the floor
      const root = new THREE.Mesh(new THREE.CylinderGeometry(lb.w * 0.34, lb.w * 0.48, 1.9, 10), bossFleshMat);
      root.scale.set(1.0, 1.0, 0.58);
      root.position.set(wx, 0.85, arcZ - 1.35);
      wing.add(root);
    }

    // Large sculpted warm breathing bellows sacs (肺囊) grouped into 3 distinct HP segments:
    // seg 0 (central heart, HP>=1), seg 1 (mid flanks, HP>=2), seg 2 (outer wings, HP>=3)
    const sacSpecs = [
      { cx: 1.75, y: 3.15, rx: 2.10, ry: 2.55, rz: 1.48, ph: 0.0, seg: 0 },
      { cx: 2.35, y: 6.95, rx: 2.20, ry: 2.50, rz: 1.40, ph: 0.5, seg: 0 },
      { cx: 5.85, y: 3.35, rx: 2.00, ry: 2.45, rz: 1.44, ph: 1.0, seg: 1 },
      { cx: 6.45, y: 7.15, rx: 1.88, ry: 2.20, rz: 1.32, ph: 1.5, seg: 1 },
      { cx: 9.15, y: 4.95, rx: 1.92, ry: 2.35, rz: 1.38, ph: 2.0, seg: 1 },
      { cx: 12.10, y: 3.05, rx: 1.82, ry: 2.22, rz: 1.34, ph: 2.5, seg: 2 },
      { cx: 12.75, y: 6.65, rx: 1.72, ry: 2.10, rz: 1.26, ph: 3.0, seg: 2 },
      { cx: 14.95, y: 4.65, rx: 1.62, ry: 2.00, rz: 1.22, ph: 3.5, seg: 2 },
    ];
    for (let si = 0; si < sacSpecs.length; si++) {
      const sc = sacSpecs[si];
      const sx = side * sc.cx;
      const arcZ = -BOSS_WALL_ARC_K * sx * sx;
      const baseRz = sc.rz * 0.62;
      const sacGeo = makeBossSacGeometry(6101 + si * 137 + (side > 0 ? 71 : 0));
      const sac = new THREE.Mesh(sacGeo, bossSacMats[sc.seg]);
      sac.position.set(sx, sc.y, arcZ + (sc.seg === 2 ? 0.14 : -baseRz * 0.10));
      sac.scale.set(sc.rx, sc.ry, baseRz);
      wing.add(sac);

      // FrontSide Fresnel rim-light overlay shell outlining the organic silhouette in warm amber
      const rimMesh = new THREE.Mesh(sacGeo, bossRimMats[sc.seg]);
      rimMesh.scale.setScalar(1.014);
      sac.add(rimMesh);

      // BackSide additive warm halo shell giving crisp silhouette rim glow from any angle
      const glowMat = new THREE.MeshBasicMaterial({
        color: 0xff8c30,
        transparent: true,
        opacity: 0.24,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const glow = new THREE.Mesh(sacGeo, glowMat);
      glow.scale.setScalar(1.13);
      sac.add(glow);

      bossSacs.push({
        mesh: sac,
        rimMesh,
        glow,
        glowMat,
        seg: sc.seg,
        rx: sc.rx,
        ry: sc.ry,
        rz: baseRz,
        phase: sc.ph + (side > 0 ? 0.35 : 0),
      });
    }

    // Warm glowing core & flank neural ganglia nodes nestled cleanly in the valleys between sacs
    const nodeSpecs = [
      [0.35, 5.1, 0.42, 0], [3.85, 5.2, 0.44, 0], [0.55, 8.9, 0.32, 0],
      [4.25, 1.85, 0.34, 1], [7.55, 5.2, 0.40, 1], [7.85, 8.4, 0.32, 1], [10.4, 2.3, 0.34, 1],
      [10.8, 6.2, 0.36, 2], [13.7, 2.2, 0.32, 2], [14.2, 7.2, 0.32, 2],
    ];
    for (let i = 0; i < nodeSpecs.length; i++) {
      const [nx, ny, nr, seg] = nodeSpecs[i];
      const wx = side * nx;
      const arcZ = -BOSS_WALL_ARC_K * wx * wx;
      const nodeRadius = nr * 0.82;
      const node = new THREE.Mesh(new THREE.SphereGeometry(nodeRadius, 10, 8), bossNodeMats[seg]);
      node.position.set(wx, ny, arcZ + 0.16);
      wing.add(node);

      const halo = new THREE.Sprite(bossNodeHaloMats[seg]);
      halo.position.set(wx, ny, arcZ + 0.38);
      const haloBaseScale = nodeRadius * 5.8;
      halo.scale.setScalar(haloBaseScale);
      wing.add(halo);

      bossNodes.push({
        mesh: node,
        halo,
        seg,
        haloBaseScale,
        baseScale: 1.0,
        phase: i * 0.9 + (side > 0 ? 1.4 : 0),
      });
    }
  }

  // Dedicated warm amber/orange-red lights sculpting the Boss sacs & casting warm rim bounce
  // Tighter decay keeps warm bounce focused on Boss & immediate frontier while preserving cool cyan room walls/safe circle
  const bossLights = [
    { bx: 0.0, by: 5.2, bz: 2.8, col: 0xff8a30, base: 6.4, dist: 18, seg: 0 },
    { bx: -6.8, by: 5.0, bz: 2.4, col: 0xff762a, base: 5.0, dist: 16, seg: 1 },
    { bx: 6.8, by: 5.0, bz: 2.4, col: 0xff762a, base: 5.0, dist: 16, seg: 1 },
    { bx: -13.0, by: 4.8, bz: 1.6, col: 0xff6e28, base: 4.2, dist: 15, seg: 2 },
    { bx: 13.0, by: 4.8, bz: 1.6, col: 0xff6e28, base: 4.2, dist: 15, seg: 2 },
  ].map((cfg) => {
    const pt = new THREE.PointLight(cfg.col, cfg.base, cfg.dist, 1.45);
    pt.position.set(cfg.bx, cfg.by, cfg.bz);
    bossGroup.add(pt);
    return { light: pt, base: cfg.base, seg: cfg.seg };
  });

  // Ground warm glowing breath-warning zone & live curved frontier ribbon inside Boss Room
  const warningArcTex = bossWarningArcTexture();
  const warningZoneMat = new THREE.MeshBasicMaterial({
    map: warningArcTex,
    color: 0xff9438,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const warningZoneMesh = new THREE.Mesh(new THREE.PlaneGeometry(32.8, 10.2), warningZoneMat);
  warningZoneMesh.rotation.x = -Math.PI / 2;
  warningZoneMesh.position.set(BOSS_CENTER_X, 0.068, boss.frontZ + 4.0);
  warningZoneMesh.visible = false;
  scene.add(warningZoneMesh);

  // Curved luminous warm frontier band hugging bossWallFrontZ(x) across the 34m Boss Room floor
  const frontierSegs = 34;
  const frontierPositions = new Float32Array((frontierSegs + 1) * 2 * 3);
  const frontierUvs = new Float32Array((frontierSegs + 1) * 2 * 2);
  const frontierIndices = [];
  for (let i = 0; i <= frontierSegs; i++) {
    const t = i / frontierSegs;
    const x = lerp(-16.2, 16.2, t);
    const zCurve = -BOSS_WALL_ARC_K * x * x;
    const base = i * 6;
    frontierPositions[base] = x;
    frontierPositions[base + 1] = 0.075;
    frontierPositions[base + 2] = zCurve - 0.22;
    frontierPositions[base + 3] = x;
    frontierPositions[base + 4] = 0.075;
    frontierPositions[base + 5] = zCurve + 0.62;
    const uvBase = i * 4;
    frontierUvs[uvBase] = t;
    frontierUvs[uvBase + 1] = 0;
    frontierUvs[uvBase + 2] = t;
    frontierUvs[uvBase + 3] = 1;
    if (i < frontierSegs) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      frontierIndices.push(a, b, c, b, d, c);
    }
  }
  const frontierGeo = new THREE.BufferGeometry();
  frontierGeo.setAttribute('position', new THREE.BufferAttribute(frontierPositions, 3));
  frontierGeo.setAttribute('uv', new THREE.BufferAttribute(frontierUvs, 2));
  frontierGeo.setIndex(frontierIndices);
  const frontierMat = new THREE.MeshBasicMaterial({
    map: frontierTex,
    color: 0xff8c32,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const frontierMesh = new THREE.Mesh(frontierGeo, frontierMat);
  frontierMesh.position.set(BOSS_CENTER_X, 0, boss.frontZ);
  frontierMesh.visible = false;
  scene.add(frontierMesh);

  // Inhibitor impact burst particles (reuses softRadialTexture; zero runtime allocations)
  const inhibBurstCount = 72;
  const inhibBurstGeo = new THREE.BufferGeometry();
  const inhibBurstPos = new Float32Array(inhibBurstCount * 3);
  const inhibBurstVel = new Float32Array(inhibBurstCount * 3);
  inhibBurstGeo.setAttribute('position', new THREE.BufferAttribute(inhibBurstPos, 3));
  const inhibBurstMat = new THREE.PointsMaterial({
    map: softRadialTexture('rgba(165, 255, 224, 0.96)', 'rgba(60, 210, 175, 0)'),
    color: 0x98ffe2,
    size: 0.62,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const inhibBurstPoints = new THREE.Points(inhibBurstGeo, inhibBurstMat);
  inhibBurstPoints.visible = false;
  scene.add(inhibBurstPoints);
  let inhibBurstLife = 0;
  const INHIB_BURST_DUR = 1.15;

  function triggerInhibitorBurst(originX, originZ) {
    inhibBurstLife = INHIB_BURST_DUR;
    inhibBurstPoints.visible = true;
    for (let i = 0; i < inhibBurstCount; i++) {
      const idx = i * 3;
      const spreadX = (Math.random() - 0.5) * 3.6;
      const spreadY = 0.8 + Math.random() * 3.4;
      inhibBurstPos[idx] = originX + spreadX * 0.45;
      inhibBurstPos[idx + 1] = spreadY;
      inhibBurstPos[idx + 2] = originZ + 0.35 + Math.random() * 0.4;
      inhibBurstVel[idx] = spreadX * 1.45;
      inhibBurstVel[idx + 1] = 1.2 + Math.random() * 2.8;
      inhibBurstVel[idx + 2] = 1.6 + Math.random() * 2.8;
    }
    inhibBurstGeo.attributes.position.needsUpdate = true;
  }

  // ─── Spatial Ray-Integrated Fog (視線介質空間化霧) ────────────────────────
  // Replaces Three.js global FogExp2 (which flipped density/color by player zone) with an
  // exact analytical 1D ray integral along world Z across Plaza / Gate / Glow Mat Belt.
  // Result: belt geometry & spores always sit in dense #1b3d42 spore fog whether viewed from
  // the plaza, gate, or belt, while the sunlit plaza stays bright & clear when viewed back
  // through the gate from outside.
  const spatialFogUniforms = {
    uSpatialCamPos: { value: new THREE.Vector3() },
    uPlazaFogColor: { value: new THREE.Color() },
    uGateFogColor: { value: new THREE.Color() },
    uBeltFogColor: { value: new THREE.Color() },
    uMazeFogColor: { value: new THREE.Color() },
    uBossRoomFogColor: { value: new THREE.Color() },
    uPlazaFogDensity: { value: SPEC.zones.plaza.fogDensity },
    uGateFogDensity: { value: 0.011 },
    uBeltFogDensity: { value: SPEC.zones.belt.fogDensity },
    uDeepBeltFogAdd: { value: 0.009 },
    uMazeFogDensity: { value: SPEC.zones.maze.fogDensity },
    uBossRoomFogDensity: { value: SPEC.zones.bossRoom.fogDensity },
  };

  const patchedFogMaterials = new Set();
  function applySpatialFog(mat) {
    if (!mat || patchedFogMaterials.has(mat)) return;
    if (mat.fog === false || mat.isShaderMaterial) return;
    patchedFogMaterials.add(mat);
    const isAdditive = mat.blending === THREE.AdditiveBlending;
    const isSprite = Boolean(mat.isSpriteMaterial);
    const cacheKey = isSprite
      ? (isAdditive ? 'floor005-spatial-fog-sprite-add-v1' : 'floor005-spatial-fog-sprite-v1')
      : (isAdditive ? 'floor005-spatial-fog-add-v1' : 'floor005-spatial-fog-v1');
    mat.customProgramCacheKey = () => cacheKey;
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, spatialFogUniforms);
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <fog_pars_vertex>',
          `#ifdef USE_FOG
            varying vec3 vSpatialFogWorldPos;
          #endif`
        )
        .replace(
          '#include <fog_vertex>',
          isSprite
            ? `#ifdef USE_FOG
                vec4 sfWorldPos = modelMatrix * vec4( 0.0, 0.0, 0.0, 1.0 );
                vSpatialFogWorldPos = sfWorldPos.xyz;
              #endif`
            : `#ifdef USE_FOG
                vec4 sfWorldPos = vec4( transformed, 1.0 );
                #ifdef USE_INSTANCING
                  sfWorldPos = instanceMatrix * sfWorldPos;
                #endif
                sfWorldPos = modelMatrix * sfWorldPos;
                vSpatialFogWorldPos = sfWorldPos.xyz;
              #endif`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <fog_pars_fragment>',
          `#ifdef USE_FOG
            varying vec3 vSpatialFogWorldPos;
            uniform vec3 uSpatialCamPos;
            uniform vec3 uPlazaFogColor;
            uniform vec3 uGateFogColor;
            uniform vec3 uBeltFogColor;
            uniform vec3 uMazeFogColor;
            uniform vec3 uBossRoomFogColor;
            uniform float uPlazaFogDensity;
            uniform float uGateFogDensity;
            uniform float uBeltFogDensity;
            uniform float uDeepBeltFogAdd;
            uniform float uMazeFogDensity;
            uniform float uBossRoomFogDensity;

            float sfRampIntegral( float u, float uA, float uB ) {
              float span = max( uB - uA, 0.001 );
              float t = clamp( u - uA, 0.0, span );
              return 0.5 * t * t / span + max( u - uB, 0.0 );
            }

            float sfAvgRamp( float u0, float u1, float uA, float uB ) {
              float du = u1 - u0;
              if ( abs( du ) < 0.0005 ) {
                return clamp( ( 0.5 * ( u0 + u1 ) - uA ) / max( uB - uA, 0.001 ), 0.0, 1.0 );
              }
              return clamp( ( sfRampIntegral( u1, uA, uB ) - sfRampIntegral( u0, uA, uB ) ) / du, 0.0, 1.0 );
            }
          #endif`
        )
        .replace(
          '#include <fog_fragment>',
          `#ifdef USE_FOG
            float sfRayLen = length( vSpatialFogWorldPos - uSpatialCamPos );
            float sfU0 = -uSpatialCamPos.z;
            float sfU1 = -vSpatialFogWorldPos.z;

            // Spatial medium fractions integrated along the camera-to-fragment ray:
            // Overworld (x < 260): Plaza z > -30.5, Gate -41.5..-30.5, Belt z < -41.5 (extended to -175)
            // Independent Maze space (x > 320, centered at x = 500): dense spore fog
            float sfMazeFrac = sfAvgRamp( uSpatialCamPos.x, vSpatialFogWorldPos.x, 260.0, 320.0 );
            float sfOverworldFrac = max( 0.0, 1.0 - sfMazeFrac );

            float sfBeltFrac = sfAvgRamp( sfU0, sfU1, 40.0, 43.0 );
            float sfGateEnter = sfAvgRamp( sfU0, sfU1, 30.0, 32.0 );
            float sfGateFrac = max( 0.0, sfGateEnter - sfBeltFrac );
            float sfPlazaFrac = max( 0.0, 1.0 - sfGateEnter );
            float sfDeepBeltFrac = sfAvgRamp( sfU0, sfU1, 62.0, 165.0 );

            float sfTauPlaza = sfRayLen * sfOverworldFrac * sfPlazaFrac * uPlazaFogDensity;
            float sfTauGate = sfRayLen * sfOverworldFrac * sfGateFrac * uGateFogDensity;
            float sfTauBelt = sfRayLen * sfOverworldFrac * ( sfBeltFrac * uBeltFogDensity + sfDeepBeltFrac * uDeepBeltFogAdd );
            float sfBossRoomFrac = sfAvgRamp( sfU0, sfU1, 149.0, 153.0 );
            float sfMazeCorrFrac = max( 0.0, 1.0 - sfBossRoomFrac );
            float sfTauMaze = sfRayLen * sfMazeFrac * sfMazeCorrFrac * uMazeFogDensity;
            float sfTauBossRoom = sfRayLen * sfMazeFrac * sfBossRoomFrac * uBossRoomFogDensity;
            float sfTauTotal = sfTauPlaza + sfTauGate + sfTauBelt + sfTauMaze + sfTauBossRoom;

            vec3 sfFogColor = (
              uPlazaFogColor * sfTauPlaza +
              uGateFogColor * sfTauGate +
              uBeltFogColor * sfTauBelt +
              uMazeFogColor * sfTauMaze +
              uBossRoomFogColor * sfTauBossRoom
            ) / max( sfTauTotal, 0.00001 );

            float sfFogFactor = 1.0 - exp( - sfTauTotal * sfTauTotal );
            ${isAdditive
              ? 'gl_FragColor.rgb *= ( 1.0 - sfFogFactor * 0.985 );'
              : 'gl_FragColor.rgb = mix( gl_FragColor.rgb, sfFogColor, sfFogFactor );'
            }
          #endif`
        );
    };
    mat.needsUpdate = true;
  }

  scene.traverse((obj) => {
    if (!obj.material) return;
    if (Array.isArray(obj.material)) {
      for (const m of obj.material) applySpatialFog(m);
    } else {
      applySpatialFog(obj.material);
    }
  });

  // ─── Shared BGM + Browser Autoplay Handling + Gate SFX ───────────────────
  let audioActivated = false;
  let soundOn = true;
  let fallbackActive = false;
  let ac = null, sfxMaster = null, fallbackGain = null, fallbackFilter = null, fallbackOsc = null;
  let steamLoopSrc = null, steamLoopFilter = null, steamLoopGain = null;
  let currentBgmTrack = 'town';
  let lastBgmIntensity = 1.0;
  let fumigationSfxUntil = 0;
  let bossSfxUntil = 0;

  const STEAM_LOOP_MAX_GAIN = 0.06; // subtle continuous corridor mist
  const BGM_DUCK_MIN = 0.55;        // shared BGM intensity at full corridor depth
  const BGM_DUCK_THRESHOLD = 0.025; // only re-fade BGM when target shifts noticeably

  const bgm = new BgmCrossfader({
    tracks: {
      town: '../floor-001/audio/floor-001-town-beginnings.ogg',
      plains: '../floor-001/audio/floor-001-emerald-plains.ogg',
      combat: '../floor-001/audio/floor-001-field-combat.ogg',
      boss: '../floor-001/audio/floor-001-boss-illfang.ogg',
    },
    baseVolumes: { town: 0.40, plains: 0.48, combat: 0.52, boss: 0.56 },
    fadeInMs: 1800,
    fadeOutMs: 1400,
    onFallback: () => {
      fallbackActive = true;
      startFallbackBed();
      updateBgmHud();
    },
  });

  function ensureWebAudio() {
    if (ac) {
      if (ac.state === 'suspended') ac.resume().catch(() => {});
      return ac;
    }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      sfxMaster = ac.createGain();
      sfxMaster.gain.value = soundOn ? 0.85 : 0;
      sfxMaster.connect(ac.destination);
      return ac;
    } catch {
      return null;
    }
  }

  function startFallbackBed() {
    if (!audioActivated || fallbackOsc) return;
    const ctx = ensureWebAudio();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 110;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      const gain = ctx.createGain();
      gain.gain.value = soundOn ? 0.032 * lastBgmIntensity : 0;
      osc.connect(filter).connect(gain).connect(sfxMaster);
      osc.start();
      fallbackOsc = osc;
      fallbackFilter = filter;
      fallbackGain = gain;
    } catch { /* optional fallback */ }
  }

  function ensureSteamLoop() {
    if (!audioActivated || steamLoopSrc) return;
    const ctx = ensureWebAudio();
    if (!ctx) return;
    try {
      const len = Math.floor(ctx.sampleRate * 3.0);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const xf = Math.min(256, Math.floor(len * 0.02));
      for (let i = 0; i < xf; i++) {
        const w = i / xf;
        data[i] = data[i] * w + data[len - xf + i] * (1 - w);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 960;
      bp.Q.value = 1.05;

      const gain = ctx.createGain();
      gain.gain.value = 0;

      src.connect(bp).connect(gain).connect(sfxMaster);
      src.start();

      steamLoopSrc = src;
      steamLoopFilter = bp;
      steamLoopGain = gain;
    } catch { /* optional continuous steam bed */ }
  }

  function playFumigationSfx() {
    if (!audioActivated || !soundOn) return;
    const ctx = ensureWebAudio();
    if (!ctx) return;
    const t = ctx.currentTime;
    fumigationSfxUntil = performance.now() + 2100;
    // Denser steam hiss (bandpass noise)
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 2.05), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1650, t);
    bp.frequency.exponentialRampToValueAtTime(720, t + 1.85);
    bp.Q.value = 1.15;
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.001, t);
    sg.gain.exponentialRampToValueAtTime(0.17, t + 0.22);
    sg.gain.exponentialRampToValueAtTime(0.0005, t + 1.98);
    src.connect(bp).connect(sg).connect(sfxMaster);
    src.start(t);

    // Gentle brass disinfection bell chime
    for (const [freq, amp] of [[587.3, 0.08], [1174.6, 0.035], [1480, 0.02]]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = freq;
      g.gain.setValueAtTime(amp, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.7);
      o.connect(g).connect(sfxMaster);
      o.start(t + 0.05);
      o.stop(t + 1.75);
    }
  }

  function setButtonLabel(id, icon, fullText, shortText) {
    const btn = $(id);
    if (!btn) return;
    const icoEl = btn.querySelector('.ico');
    const fullEl = btn.querySelector('.lbl-full');
    const shortEl = btn.querySelector('.lbl-short');
    if (icoEl && fullEl && shortEl) {
      icoEl.textContent = icon;
      fullEl.textContent = ` ${fullText}`;
      shortEl.textContent = ` ${shortText}`;
    } else {
      btn.textContent = `${icon} ${fullText}`;
    }
    btn.setAttribute('aria-label', fullText);
  }

  function playInhibitorSfx(isVictory = false) {
    if (!audioActivated || !soundOn) return;
    const ctx = ensureWebAudio();
    if (!ctx) return;
    const t = ctx.currentTime;
    bossSfxUntil = performance.now() + (isVictory ? 1900 : 1150);

    // Chemical inhibitor mist hiss
    const dur = isVictory ? 1.5 : 0.85;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1950, t);
    bp.frequency.exponentialRampToValueAtTime(420, t + dur);
    bp.Q.value = 1.4;
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.001, t);
    sg.gain.exponentialRampToValueAtTime(0.18, t + 0.08);
    sg.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    src.connect(bp).connect(sg).connect(sfxMaster);
    src.start(t);

    // Low organic wall recoil groan
    const groan = ctx.createOscillator();
    groan.type = 'triangle';
    groan.frequency.setValueAtTime(isVictory ? 118 : 96, t);
    groan.frequency.exponentialRampToValueAtTime(42, t + (isVictory ? 1.35 : 0.72));
    const gg = ctx.createGain();
    gg.gain.setValueAtTime(0.14, t);
    gg.gain.exponentialRampToValueAtTime(0.0004, t + (isVictory ? 1.4 : 0.78));
    groan.connect(gg).connect(sfxMaster);
    groan.start(t);
    groan.stop(t + (isVictory ? 1.45 : 0.82));

    if (isVictory) {
      for (const [freq, delay, amp] of [[523.25, 0.16, 0.07], [659.25, 0.30, 0.065], [783.99, 0.44, 0.075]]) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.frequency.value = freq;
        g.gain.setValueAtTime(amp, t + delay);
        g.gain.exponentialRampToValueAtTime(0.0001, t + delay + 1.1);
        o.connect(g).connect(sfxMaster);
        o.start(t + delay);
        o.stop(t + delay + 1.15);
      }
    }
  }

  function updateBgmHud() {
    const inMaze = player.x > SPEC.maze.xThreshold;
    const label = currentBgmTrack === 'boss'
      ? '菌母遭遇（boss）'
      : currentBgmTrack === 'plains'
        ? (inMaze ? '迷宮（plains）' : '外環（plains）')
        : '無菌圈（town）';
    if (!audioActivated) {
      $('hud-bgm').textContent = '待點擊啟動';
      setButtonLabel('btn-sound', '🔈', '聲音：點擊啟動', '啟動');
      $('btn-sound').classList.remove('on');
    } else if (!soundOn) {
      $('hud-bgm').textContent = '已靜音';
      setButtonLabel('btn-sound', '🔇', '聲音：靜音', '靜音');
      $('btn-sound').classList.remove('on');
    } else {
      $('hud-bgm').textContent = fallbackActive ? `${label}·合成備援` : label;
      setButtonLabel('btn-sound', '🔊', '聲音：開', '開');
      $('btn-sound').classList.add('on');
    }
  }

  function activateAudioOnGesture() {
    if (audioActivated) return;
    audioActivated = true;
    $('audio-banner').classList.add('hidden');
    document.body.classList.add('audio-activated');
    ensureWebAudio();
    ensureSteamLoop();
    bgm.unlock();
    bgm.play(currentBgmTrack, { fadeInMs: 2200 });
    updateBgmHud();
  }

  function updateSceneAudioMix(gateSteamDepth, outerMix) {
    const nowMs = performance.now();
    const sfxDuck = (audioActivated && soundOn && (nowMs < fumigationSfxUntil || nowMs < bossSfxUntil)) ? 0.8 : 0;
    const duckDepth = Math.max(gateSteamDepth, sfxDuck);
    const targetBgmIntensity = lerp(1.0, BGM_DUCK_MIN, duckDepth);

    // Continuous corridor steam bed (smooth WebAudio ramp, zero per-frame node creation)
    if (steamLoopGain && steamLoopFilter && ac) {
      const now = ac.currentTime;
      const targetSteamGain = (audioActivated && soundOn) ? gateSteamDepth * STEAM_LOOP_MAX_GAIN : 0;
      const targetSteamFreq = lerp(820, 1140, gateSteamDepth);
      steamLoopGain.gain.setTargetAtTime(targetSteamGain, now, targetSteamGain > 0 ? 0.22 : 0.16);
      steamLoopFilter.frequency.setTargetAtTime(targetSteamFreq, now, 0.28);
    }

    // Scene audio priority: duck shared BGM smoothly when corridor steam or gate SFX is active
    if (audioActivated && soundOn) {
      const atRestEndpoint = (targetBgmIntensity >= 1.0 - 0.0005 && lastBgmIntensity < 1.0 - 0.0005)
        || (targetBgmIntensity <= BGM_DUCK_MIN + 0.001 && lastBgmIntensity > BGM_DUCK_MIN + 0.001);
      if (Math.abs(targetBgmIntensity - lastBgmIntensity) >= BGM_DUCK_THRESHOLD || atRestEndpoint) {
        const fadeMs = targetBgmIntensity < lastBgmIntensity ? 650 : 850;
        lastBgmIntensity = targetBgmIntensity;
        bgm.setIntensity(targetBgmIntensity, fadeMs);
      }
    }

    // Update fallback synthetic tone subtly by zone and duck alongside shared BGM
    if (fallbackOsc && fallbackFilter && fallbackGain && ac) {
      const targetFreq = currentBgmTrack === 'boss' ? 64 : (outerMix > 0.5 ? 78 : 132);
      const targetCut = currentBgmTrack === 'boss' ? 180 : (outerMix > 0.5 ? 210 : 420);
      const targetFallbackGain = (audioActivated && soundOn) ? 0.032 * targetBgmIntensity : 0;
      fallbackOsc.frequency.setTargetAtTime(targetFreq, ac.currentTime, 0.35);
      fallbackFilter.frequency.setTargetAtTime(targetCut, ac.currentTime, 0.35);
      fallbackGain.gain.setTargetAtTime(targetFallbackGain, ac.currentTime, 0.25);
    }
  }

  function switchZoneBgm(trackId) {
    if (currentBgmTrack === trackId) return;
    currentBgmTrack = trackId;
    if (audioActivated) {
      bgm.play(trackId, { fadeInMs: 1800, fadeOutMs: 1400 });
    }
    updateBgmHud();
  }

  // ─── Player Controls & Collision ─────────────────────────────────────────
  const SPAWN = { x: 0, z: 12.5, yaw: 0, pitch: 0.04 };
  const player = { ...SPAWN };
  const keys = new Set();

  // Culture vat finite state machine: idle -> culturing -> ready -> claimed -> idle
  const CULTURE_TRANSITIONS = {
    idle: new Set(['culturing']),
    culturing: new Set(['ready']),
    ready: new Set(['claimed']),
    claimed: new Set(['idle']),
  };
  const culture = {
    state: 'idle',
    strain: null,
    elapsed: 0,
    panelOpen: false,
  };
  const inventory = new Map();

  function isNearCultureVat() {
    return Math.hypot(player.x - CULTURE_VAT_POS.x, player.z - CULTURE_VAT_POS.z) <= CULTURE_INTERACT_RADIUS;
  }

  window.addEventListener('keydown', (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.code === 'Escape' && culture.panelOpen) {
      e.preventDefault();
      closeCulturePanel();
      return;
    }
    if (e.code === 'KeyE' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (teleport.phase !== 'idle') return;
      if (culture.panelOpen) {
        e.preventDefault();
        closeCulturePanel();
        return;
      }
      if (isNearCultureVat()) {
        e.preventDefault();
        handleVatInteract();
        return;
      }
      if (isNearBossWall()) {
        e.preventDefault();
        handleBossInteract();
        return;
      }
      if (getNearFissure()) {
        e.preventDefault();
        handleFissureInteract();
        return;
      }
      if (getNearMazeInteractable()) {
        e.preventDefault();
        handleMazeInteract();
        return;
      }
    }
    if (culture.panelOpen || teleport.phase !== 'idle') return;
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });
  window.addEventListener('blur', () => {
    keys.clear();
  });

  const stickEl = $('stick');
  const knobEl = stickEl.firstElementChild;
  let stickMove = { x: 0, y: 0 };
  let movePointer = null;
  let lookPointer = null;
  let stickOrigin = null;
  const pointerPos = {};

  function resetTouchControls() {
    movePointer = null;
    lookPointer = null;
    stickOrigin = null;
    stickMove = { x: 0, y: 0 };
    stickEl.style.display = 'none';
    knobEl.style.transform = '';
    for (const k of Object.keys(pointerPos)) delete pointerPos[k];
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (culture.panelOpen || teleport.phase !== 'idle') return;
    activateAudioOnGesture();
    const isTouch = e.pointerType === 'touch';
    if (isTouch && e.clientX < (canvas.clientWidth || window.innerWidth) * 0.5 && movePointer === null) {
      movePointer = e.pointerId;
      stickOrigin = { x: e.clientX, y: e.clientY };
      stickEl.style.display = 'block';
      stickEl.style.left = `${e.clientX - 58}px`;
      stickEl.style.top = `${e.clientY - 58}px`;
    } else if (lookPointer === null) {
      lookPointer = e.pointerId;
    }
    pointerPos[e.pointerId] = { x: e.clientX, y: e.clientY };
    try { canvas.setPointerCapture(e.pointerId); } catch {}
  });

  canvas.addEventListener('pointermove', (e) => {
    const prev = pointerPos[e.pointerId];
    if (!prev) return;
    if (e.pointerId === movePointer && stickOrigin) {
      const dx = clamp(e.clientX - stickOrigin.x, -48, 48);
      const dy = clamp(e.clientY - stickOrigin.y, -48, 48);
      stickMove = { x: dx / 48, y: dy / 48 };
      knobEl.style.transform = `translate(${dx}px, ${dy}px)`;
    } else if (e.pointerId === lookPointer) {
      player.yaw -= (e.clientX - prev.x) * 0.0042;
      player.pitch = clamp(player.pitch - (e.clientY - prev.y) * 0.0032, -1.05, 1.15);
    }
    pointerPos[e.pointerId] = { x: e.clientX, y: e.clientY };
  });

  const endPointer = (e) => {
    if (e.pointerId === movePointer) {
      movePointer = null;
      stickMove = { x: 0, y: 0 };
      stickEl.style.display = 'none';
      knobEl.style.transform = '';
    }
    if (e.pointerId === lookPointer) lookPointer = null;
    delete pointerPos[e.pointerId];
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  function resolveCollisions(nx, nz, prevX, prevZ) {
    const pr = 0.55;
    const gateInnerHalf = SPEC.gateHalfW - pr;
    const maxR = SPEC.plazaRadius - 1.15;
    const inMazeSpace = prevX > SPEC.maze.xThreshold;
    const mazeMinX = SPEC.mazeGrid.originX - SPEC.mazeGrid.corrW * 0.5 - 0.8;
    const mazeMaxX = SPEC.mazeGrid.originX + (SPEC.mazeGrid.cols - 1) * SPEC.mazeGrid.pitch + SPEC.mazeGrid.corrW * 0.5 + 0.8;
    const mazeMinZ = SPEC.bossRoom.alcoveMinZ + pr;
    const mazeMaxZ = SPEC.maze.centerZ + SPEC.maze.halfD - pr;

    const enforceWorldBounds = (x, z, fromZ) => {
      if (inMazeSpace) {
        x = clamp(x, mazeMinX, mazeMaxX);
        z = clamp(z, mazeMinZ, mazeMaxZ);
        // Dynamic Boss Room Mycelium Membrane Door barrier (blocks passage when sealed; opens on interact)
        if (membraneDoor.state === 'closed' && Math.abs(x - 500) < 3.6) {
          const dzDoor = SPEC.bossRoom.doorZ;
          if (fromZ >= dzDoor + 0.35 && z < dzDoor + pr) {
            z = dzDoor + pr;
          } else if (fromZ <= dzDoor - 0.35 && z > dzDoor - pr) {
            z = dzDoor - pr;
          }
        }
        return [x, z];
      }
      const inGateX = Math.abs(x) < gateInnerHalf;
      // Block off-center crossing across the south or north gate thresholds
      if (fromZ >= SPEC.gateSouthZ && z < SPEC.gateSouthZ && !inGateX) {
        z = SPEC.gateSouthZ;
      } else if (fromZ <= SPEC.gateNorthZ && z > SPEC.gateNorthZ && !inGateX) {
        z = SPEC.gateNorthZ;
      }

      if (z >= SPEC.gateSouthZ) {
        // Inside Sterile Ring plaza: keep inside circular limestone wall except north gate opening
        const r = Math.hypot(x, z);
        if (r > maxR && !(z < -26 && inGateX)) {
          const s = maxR / r;
          x *= s;
          z *= s;
        }
      } else if (z > SPEC.gateNorthZ) {
        // Inside North Fumigation Gate corridor
        x = clamp(x, -gateInnerHalf, gateInnerHalf);
      } else {
        // Outside in Glow Mat Belt & Excavation Site
        x = clamp(x, -SPEC.beltHalfW, SPEC.beltHalfW);
        z = Math.max(z, SPEC.beltMinZ);
      }
      return [x, z];
    };

    // 1) World, Sterile Ring, or Maze chamber boundary geometry
    [nx, nz] = enforceWorldBounds(nx, nz, prevZ);

    // 1b) Living Mycelium Boss Wall dynamic barrier inside Boss Room (parted into left/right wings on victory,
    // cleanly opening x ∈ [494, 506] into the Rear Alcove)
    const enforceBossBarrier = (x, z) => {
      if (!inMazeSpace) return [x, z];
      const dxBoss = x - BOSS_CENTER_X;
      if (boss.state !== 'done') {
        if (Math.abs(dxBoss) < BOSS_WALL_HALF_W + pr && z < SPEC.bossRoom.maxZ) {
          const frontLimit = bossWallFrontZ(x) + pr;
          if (z < frontLimit) {
            z = frontLimit;
          }
        }
      } else if (Math.abs(dxBoss) > 6.0 - pr && Math.abs(dxBoss) < BOSS_WALL_HALF_W + pr && z < SPEC.bossRoom.maxZ) {
        const frontLimit = -181.1 + pr;
        if (z < frontLimit) {
          z = frontLimit;
        }
      }
      return [x, z];
    };
    [nx, nz] = enforceBossBarrier(nx, nz);

    // 2) Circle colliders (pylons, lanterns, mushroom clusters, ruin columns, excavation stelae, maze pilasters)
    const resolveCircles = (x, z) => {
      for (const c of circleColliders) {
        const dx = x - c.x, dz = z - c.z;
        const d = Math.hypot(dx, dz), min = c.r + pr;
        if (d < min && d > 1e-4) {
          x = c.x + (dx / d) * min;
          z = c.z + (dz / d) * min;
        }
      }
      return [x, z];
    };
    [nx, nz] = resolveCircles(nx, nz);

    // 3) Box colliders (buildings, gate towers, monolith, ruin walls, excavation pits/scaffolds, maze walls)
    for (const b of boxColliders) {
      const cx = clamp(nx, b.minX, b.maxX);
      const cz = clamp(nz, b.minZ, b.maxZ);
      const dx = nx - cx, dz = nz - cz;
      const d = Math.hypot(dx, dz);
      if (d < pr) {
        if (d > 1e-4) {
          nx = cx + (dx / d) * pr;
          nz = cz + (dz / d) * pr;
        } else {
          const dl = Math.abs(nx - b.minX), dr = Math.abs(b.maxX - nx);
          const dt = Math.abs(nz - b.minZ), db = Math.abs(b.maxZ - nz);
          const m = Math.min(dl, dr, dt, db);
          if (m === dl) nx = b.minX - pr;
          else if (m === dr) nx = b.maxX + pr;
          else if (m === dt) nz = b.minZ - pr;
          else nz = b.maxZ + pr;
        }
      }
    }

    // 3b) Anti-pinch guarantee on south side of Boss wall inside Boss Room
    if (inMazeSpace && boss.state !== 'done' && Math.abs(nx - BOSS_CENTER_X) < BOSS_WALL_HALF_W + pr && nz < SPEC.bossRoom.maxZ) {
      const frontLimit = bossWallFrontZ(nx) + pr;
      if (nz < frontLimit) {
        nz = frontLimit;
        const dxBoss = nx - BOSS_CENTER_X;
        if (Math.abs(dxBoss) > 0.5) {
          nx -= Math.sign(dxBoss) * 0.35;
        }
        [nx, nz] = resolveCircles(nx, nz);
        [nx, nz] = enforceBossBarrier(nx, nz);
      }
    }

    // 4) Final boundary pass so colliders can never push the player off walkable floor
    [nx, nz] = enforceWorldBounds(nx, nz, prevZ);
    if (inMazeSpace) {
      return [clamp(nx, mazeMinX, mazeMaxX), clamp(nz, mazeMinZ, mazeMaxZ)];
    }
    return [clamp(nx, -SPEC.beltHalfW, SPEC.beltHalfW), clamp(nz, SPEC.beltMinZ, SPEC.plazaRadius - 1.2)];
  }

  // ─── HUD & Buttons ───────────────────────────────────────────────────────
  const hudEl = $('hud');
  const hudToggle = $('hud-toggle');
  if (hudEl && hudToggle) {
    const setHudExpanded = (expanded) => {
      hudEl.classList.toggle('expanded', expanded);
      hudToggle.setAttribute('aria-expanded', String(expanded));
      hudToggle.setAttribute('aria-label', expanded ? '收合環境詳細資訊' : '展開環境詳細資訊');
      const ico = hudToggle.querySelector('.hud-toggle-icon');
      if (ico) ico.textContent = expanded ? '▴' : '▾';
    };
    hudToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      setHudExpanded(!hudEl.classList.contains('expanded'));
    });
    setHudExpanded(false);
  }

  let hintTimer = 0;
  function showHint(text, ms = 4200) {
    const h = $('hint');
    h.textContent = text;
    h.classList.add('on');
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => h.classList.remove('on'), ms);
  }

  $('audio-banner').addEventListener('click', () => {
    activateAudioOnGesture();
    showHint('已啟動共用 BGM 與環境聲景。往北穿過熏蒸門可體驗感官與曲目切換。', 4000);
  });

  $('btn-sound').addEventListener('click', () => {
    if (!audioActivated) {
      activateAudioOnGesture();
      return;
    }
    soundOn = !soundOn;
    if (!soundOn) {
      fumigationSfxUntil = 0;
      bossSfxUntil = 0;
    }
    bgm.setMuted(!soundOn);
    if (sfxMaster) sfxMaster.gain.value = soundOn ? 0.85 : 0;
    if (!soundOn && steamLoopGain && ac) {
      steamLoopGain.gain.setTargetAtTime(0, ac.currentTime, 0.05);
    }
    updateBgmHud();
  });

  $('btn-sky').addEventListener('click', () => {
    skyPreviewMode = (skyPreviewMode + 1) % 3;
    if (skyPreviewMode === 0) {
      skyClock.sync();
      setButtonLabel('btn-sky', '🕒', '天幕：現實 JST', 'JST');
      $('btn-sky').classList.remove('on');
    } else if (skyPreviewMode === 1) {
      skyClock.setHours(22.5);
      skyClock.setSpeed(1);
      setButtonLabel('btn-sky', '🌙', '預覽：深夜天幕', '深夜');
      $('btn-sky').classList.add('on');
    } else {
      skyClock.setHours(12.5);
      skyClock.setSpeed(1);
      setButtonLabel('btn-sky', '☀', '預覽：正午天幕', '正午');
      $('btn-sky').classList.add('on');
    }
  });

  function computeLookNorth() {
    return smooth(-0.45, 0.45, Math.cos(player.yaw) * Math.cos(player.pitch));
  }

  $('btn-reset').addEventListener('click', () => {
    if (culture.panelOpen) closeCulturePanel();
    teleport.phase = 'idle';
    teleport.timer = 0;
    teleport.target = null;
    if (fadeOverlayEl) fadeOverlayEl.style.opacity = '0';
    keys.clear();
    resetTouchControls();
    Object.assign(player, SPAWN);
    smoothLookNorth = computeLookNorth();
    lastZoneKey = 'plaza';
    lastOutside = false;
    switchZoneBgm('town');
    updateBgmHud();
    syncFissureUi(true);
    syncMazeInteractUi(true);
    syncHudDisplay('plaza', 0, 0, 0, 0);
    showHint('已回到無菌圈轉移門廣場。');
  });

  // ─── Hidden Fissure Bidirectional Fade-Teleport Controller ───────────────
  const fissureInteractBtn = $('fissure-interact-btn');
  const fissureInteractFullEl = $('fissure-interact-full');
  const fissureInteractShortEl = $('fissure-interact-short');
  const fadeOverlayEl = $('fade-overlay');

  const FADE_OUT_DUR = 0.36;
  const FADE_HOLD_DUR = 0.10;
  const FADE_IN_DUR = 0.42;

  const teleport = {
    phase: 'idle', // 'idle' | 'fade_out' | 'hold' | 'fade_in'
    timer: 0,
    target: null,  // 'to_maze' | 'to_overworld'
    cooldown: 0,
  };
  let lastFissureSig = '';

  function getNearFissure() {
    if (culture.panelOpen || teleport.phase !== 'idle') return null;
    if (player.x > SPEC.maze.xThreshold) {
      const d = Math.hypot(player.x - SPEC.fissure.maze.x, player.z - SPEC.fissure.maze.z);
      return d <= SPEC.fissure.interactRadius ? 'to_overworld' : null;
    }
    const d = Math.hypot(player.x - SPEC.fissure.overworld.x, player.z - SPEC.fissure.overworld.z);
    return d <= SPEC.fissure.interactRadius ? 'to_maze' : null;
  }

  function syncFissureUi(force = false) {
    const near = getNearFissure();
    const cooling = teleport.cooldown > 0;
    const show = Boolean(near) && teleport.phase === 'idle';
    const sig = `${show}|${near || ''}|${cooling}`;
    if (!force && sig === lastFissureSig) return;
    lastFissureSig = sig;
    if (!fissureInteractBtn || !fissureInteractFullEl || !fissureInteractShortEl) return;
    fissureInteractBtn.hidden = !show;
    if (!show) return;
    fissureInteractBtn.disabled = cooling;
    fissureInteractBtn.classList.toggle('ready', !cooling);
    if (near === 'to_maze') {
      fissureInteractFullEl.textContent = cooling
        ? '穩住腳步中…'
        : '裂縫下方傳來空洞的回音（E：攀下裂縫）';
      fissureInteractShortEl.textContent = cooling ? '穩住中…' : '攀下裂縫';
      fissureInteractBtn.setAttribute('aria-label', '裂縫下方傳來空洞的回音，攀下裂縫進入迷宮');
    } else {
      fissureInteractFullEl.textContent = cooling
        ? '穩住腳步中…'
        : '裂縫上方透出微弱氣流（E：攀回挖掘場）';
      fissureInteractShortEl.textContent = cooling ? '穩住中…' : '攀回挖掘場';
      fissureInteractBtn.setAttribute('aria-label', '沿碎石坡攀回遺跡挖掘場');
    }
  }

  function executeFissureSwap(target) {
    keys.clear();
    resetTouchControls();
    if (target === 'to_maze') {
      Object.assign(player, SPEC.fissure.mazeArrival);
      lastZoneKey = 'maze';
      lastOutside = true;
      switchZoneBgm('plains');
      updateBgmHud();
      syncHudDisplay('maze', 1, 0, 0, 1);
      showHint('攀下裂縫，落入濃霧瀰漫的迷宮入口石室……', 4400);
    } else if (target === 'to_plaza') {
      Object.assign(player, SPAWN);
      lastZoneKey = 'plaza';
      lastOutside = false;
      switchZoneBgm('town');
      updateBgmHud();
      syncHudDisplay('plaza', 0, 0, 0, 0);
      showHint('透過龕室傳送光碑返回卡爾路因・無菌圈廣場。', 4400);
    } else {
      Object.assign(player, SPEC.fissure.overworldReturn);
      lastZoneKey = 'excavation';
      lastOutside = true;
      switchZoneBgm('plains');
      updateBgmHud();
      syncHudDisplay('excavation', 1, 0, 0, 1);
      showHint('沿碎石坡攀出裂縫，回到遺跡挖掘場。', 3800);
    }
    smoothLookNorth = computeLookNorth();
    camera.position.set(player.x, floorHeightAt(player.x, player.z) + SPEC.eyeHeight, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');
  }

  function handleFissureInteract() {
    if (teleport.phase !== 'idle' || teleport.cooldown > 0) return false;
    const near = getNearFissure();
    if (!near) return false;
    activateAudioOnGesture();
    keys.clear();
    resetTouchControls();
    teleport.phase = 'fade_out';
    teleport.timer = 0;
    teleport.target = near;
    syncFissureUi(true);
    return true;
  }

  function updateFissureTeleport(dt) {
    if (teleport.cooldown > 0) {
      teleport.cooldown = Math.max(0, teleport.cooldown - dt);
    }
    if (teleport.phase === 'fade_out') {
      teleport.timer += dt;
      const p = clamp(teleport.timer / FADE_OUT_DUR, 0, 1);
      if (fadeOverlayEl) fadeOverlayEl.style.opacity = String(p);
      if (p >= 1) {
        executeFissureSwap(teleport.target);
        teleport.phase = 'hold';
        teleport.timer = 0;
      }
    } else if (teleport.phase === 'hold') {
      teleport.timer += dt;
      if (fadeOverlayEl) fadeOverlayEl.style.opacity = '1';
      if (teleport.timer >= FADE_HOLD_DUR) {
        teleport.phase = 'fade_in';
        teleport.timer = 0;
      }
    } else if (teleport.phase === 'fade_in') {
      teleport.timer += dt;
      const p = clamp(teleport.timer / FADE_IN_DUR, 0, 1);
      if (fadeOverlayEl) fadeOverlayEl.style.opacity = String(1 - p);
      if (p >= 1) {
        teleport.phase = 'idle';
        teleport.timer = 0;
        teleport.target = null;
        teleport.cooldown = SPEC.fissure.cooldownSec;
        if (fadeOverlayEl) fadeOverlayEl.style.opacity = '0';
      }
    }
    syncFissureUi(false);
  }

  if (fissureInteractBtn) {
    fissureInteractBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      handleFissureInteract();
    });
  }

  // ─── Maze Exploration & Boss Room Membrane Door Interaction Controller ────
  const mazeInteractBtn = $('maze-interact-btn');
  const mazeInteractFullEl = $('maze-interact-full');
  const mazeInteractShortEl = $('maze-interact-short');
  let lastMazeInteractSig = '';

  function isInBossRoom(x, z) {
    return (
      x >= SPEC.bossRoom.minX && x <= SPEC.bossRoom.maxX &&
      z >= SPEC.bossRoom.minZ && z <= SPEC.bossRoom.maxZ
    );
  }

  function playMazeChime(kind = 'strain') {
    if (!audioActivated || !soundOn) return;
    const ctx = ensureWebAudio();
    if (!ctx) return;
    const t = ctx.currentTime;
    const notes = kind === 'membrane'
      ? [[196, 0.0, 0.09, 0.45], [293.7, 0.06, 0.06, 0.48]]
      : kind === 'victory'
        ? [[523.25, 0.0, 0.075, 0.85], [659.25, 0.11, 0.075, 0.92], [783.99, 0.22, 0.085, 1.1], [1046.5, 0.34, 0.07, 1.25]]
        : kind === 'relic'
          ? [[440, 0.0, 0.055, 0.55], [554.4, 0.12, 0.05, 0.62]]
          : [[523.3, 0.0, 0.06, 0.36], [659.3, 0.09, 0.06, 0.42]];
    for (const [freq, delay, amp, dur] of notes) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = kind === 'membrane' ? 'triangle' : 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(amp, t + delay);
      g.gain.exponentialRampToValueAtTime(0.0001, t + delay + dur);
      o.connect(g).connect(sfxMaster);
      o.start(t + delay);
      o.stop(t + delay + dur + 0.04);
    }
  }

  function getNearMazeInteractable() {
    if (culture.panelOpen || teleport.phase !== 'idle') return null;
    if (player.x <= SPEC.maze.xThreshold) return null;

    // 1) Post-victory Rear Alcove interactables: Treasure Chest Pedestal (活織圓盾) & Return Obelisk (返回廣場)
    if (boss.state === 'done') {
      let alcoveBest = null;
      let alcoveBestDist = Infinity;
      if (!boss.rewardGranted) {
        const pedDist = Math.hypot(player.x - ALCOVE_PEDESTAL_POS.x, player.z - ALCOVE_PEDESTAL_POS.z);
        if (pedDist <= 2.9 && pedDist < alcoveBestDist) {
          alcoveBest = { id: 'alcove_shield_pedestal', type: 'alcove_shield' };
          alcoveBestDist = pedDist;
        }
      }
      const obDist = Math.hypot(player.x - ALCOVE_OBELISK_POS.x, player.z - ALCOVE_OBELISK_POS.z);
      if (obDist <= 2.9 && obDist < alcoveBestDist) {
        alcoveBest = { id: 'alcove_return_obelisk', type: 'return_obelisk' };
        alcoveBestDist = obDist;
      }
      if (alcoveBest) return alcoveBest;
    }

    // 2) Boss Room Membrane Door at (500, -150.0) when sealed or re-congealing
    if (membraneDoor.state !== 'open') {
      const doorDist = Math.hypot(player.x - 500, player.z - SPEC.bossRoom.doorZ);
      if (doorDist <= 3.6) {
        return {
          id: 'boss_membrane_door',
          type: 'membrane',
          side: player.z >= SPEC.bossRoom.doorZ ? 'south' : 'north',
        };
      }
    }

    // 3) Wild Strain gathering points & Dead-End relics
    let best = null;
    let bestDist = Infinity;
    for (const item of mazeInteractables) {
      if (item.type === 'strain' && item.collected) continue;
      const d = Math.hypot(player.x - item.x, player.z - item.z);
      if (d <= item.radius && d < bestDist) {
        best = item;
        bestDist = d;
      }
    }
    return best;
  }

  function syncMazeInteractUi(force = false) {
    const near = getNearMazeInteractable();
    const show = Boolean(near);
    const sig = show ? `${near.id}|${near.side || ''}|${membraneDoor.state}|${boss.rewardGranted}|${teleport.cooldown > 0}` : 'none';
    if (!force && sig === lastMazeInteractSig) return;
    lastMazeInteractSig = sig;
    if (!mazeInteractBtn || !mazeInteractFullEl || !mazeInteractShortEl) return;
    mazeInteractBtn.hidden = !show;
    if (!show) return;
    const obCooling = near.type === 'return_obelisk' && teleport.cooldown > 0;
    mazeInteractBtn.disabled = obCooling;
    mazeInteractBtn.classList.toggle(
      'ready',
      !obCooling && (near.type === 'membrane' || near.type === 'strain' || near.type === 'alcove_shield' || near.type === 'return_obelisk')
    );
    if (near.type === 'alcove_shield') {
      mazeInteractFullEl.textContent = `按 E 領取・${BUCKLER_ITEM_NAME}（寶箱台座）`;
      mazeInteractShortEl.textContent = `領取・${BUCKLER_ITEM_NAME}`;
      mazeInteractBtn.setAttribute('aria-label', `從寶箱台座領取 ${BUCKLER_ITEM_NAME}`);
    } else if (near.type === 'return_obelisk') {
      mazeInteractFullEl.textContent = obCooling
        ? '傳送光碑冷卻中…'
        : '按 E 啟動・傳送光碑（返回卡爾路因廣場）';
      mazeInteractShortEl.textContent = obCooling ? '冷卻中…' : '傳送・返回廣場';
      mazeInteractBtn.setAttribute('aria-label', '啟動傳送光碑，直接返回卡爾路因廣場');
    } else if (near.type === 'membrane') {
      const entering = near.side === 'south';
      mazeInteractFullEl.textContent = entering
        ? '按 E 撥開菌膜・進入菌母之室'
        : '按 E 撥開菌膜・返回迷宮';
      mazeInteractShortEl.textContent = entering ? '撥開菌膜・進入' : '撥開菌膜・返回';
      mazeInteractBtn.setAttribute('aria-label', entering ? '撥開菌膜進入菌母之室' : '撥開菌膜返回迷宮');
    } else if (near.type === 'strain') {
      mazeInteractFullEl.textContent = `按 E 採集・${WILD_STRAIN_ITEM_NAME}（${near.subtitle}）`;
      mazeInteractShortEl.textContent = `採集・${WILD_STRAIN_ITEM_NAME}`;
      mazeInteractBtn.setAttribute('aria-label', `採集${near.subtitle}`);
    } else if (near.type === 'relic') {
      mazeInteractFullEl.textContent = `按 E 檢視・${near.title}`;
      mazeInteractShortEl.textContent = '檢視遺物';
      mazeInteractBtn.setAttribute('aria-label', `檢視遺跡遺物：${near.title}`);
    }
  }

  function handleMazeInteract() {
    const near = getNearMazeInteractable();
    if (!near) return false;
    activateAudioOnGesture();
    if (near.type === 'alcove_shield' && boss.state === 'done' && !boss.rewardGranted) {
      boss.rewardGranted = true;
      inventory.set(BUCKLER_ITEM_NAME, (inventory.get(BUCKLER_ITEM_NAME) || 0) + 1);
      renderInventoryHud();
      alcoveShieldGroup.visible = false;
      playMazeChime('victory');
      showHint(
        '獲得 LA 掉落：活織圓盾（自修菌絲盾），已收入背包！\n可啟動東側傳送光碑返回卡爾路因廣場，或沿原路經迷宮裂縫返回。',
        7600
      );
      syncMazeInteractUi(true);
      return true;
    }
    if (near.type === 'return_obelisk' && boss.state === 'done') {
      if (teleport.phase !== 'idle' || teleport.cooldown > 0) return false;
      keys.clear();
      resetTouchControls();
      playMazeChime('relic');
      teleport.phase = 'fade_out';
      teleport.timer = 0;
      teleport.target = 'to_plaza';
      syncMazeInteractUi(true);
      return true;
    }
    if (near.type === 'membrane') {
      membraneDoor.state = 'open';
      membraneDoor.openTimer = 0;
      membraneDoor.openedFromSide = near.side;
      playMazeChime('membrane');
      showHint(
        near.side === 'south'
          ? '撥開半透明菌膜，通往「菌母之室」的入口暫時敞開……'
          : '撥開半透明菌膜，可穿回迷宮巢道……',
        3600
      );
      syncMazeInteractUi(true);
      return true;
    }
    if (near.type === 'strain' && !near.collected) {
      near.collected = true;
      near.specimenGroup.scale.set(0.45, 0.28, 0.45);
      near.specMat.emissiveIntensity = 0.14;
      near.specMat.color.setHex(0x465a54);
      near.halo.visible = false;
      const nextCount = (inventory.get(WILD_STRAIN_ITEM_NAME) || 0) + 1;
      inventory.set(WILD_STRAIN_ITEM_NAME, nextCount);
      renderInventoryHud();
      playMazeChime('strain');
      showHint(`採集到「${WILD_STRAIN_ITEM_NAME} ×1」（${near.subtitle}，已收進背包，累計 ${nextCount}/3）。`, 4600);
      syncMazeInteractUi(true);
      return true;
    }
    if (near.type === 'relic') {
      playMazeChime('relic');
      showHint(near.inscription, 7600);
      return true;
    }
    return false;
  }

  function updateMazeInteractables(dt) {
    // 1) Pulsing landmark mushroom caps (青→藍→紫→琥珀 & 冷白死路)
    for (const lm of landmarkCapMats) {
      lm.mat.emissiveIntensity = lm.base * (0.86 + 0.18 * Math.sin(elapsed * 1.45 + lm.phase));
    }

    // 2) Exploration item subtle halo breathing
    for (const item of mazeInteractables) {
      if (item.type === 'strain' && !item.collected) {
        const pulse = 0.88 + 0.16 * Math.sin(elapsed * 2.4 + item.x);
        item.halo.scale.setScalar(1.85 * pulse);
        item.haloMat.opacity = 0.42 + 0.16 * Math.sin(elapsed * 2.4 + item.x);
      } else if (item.type === 'relic') {
        item.haloMat.opacity = 0.30 + 0.12 * Math.sin(elapsed * 1.7 + item.z);
      }
    }

    // 3) Boss Room Membrane Door pulsing, parting & visual re-congealing behind player
    const doorZ = SPEC.bossRoom.doorZ;
    if (membraneDoor.state === 'open') {
      membraneDoor.openTimer += dt;
      membraneDoor.openAmount = Math.min(1, membraneDoor.openAmount + dt * 2.6);
      const crossedToBoss = membraneDoor.openedFromSide === 'south' && player.z <= doorZ - 2.2;
      const crossedToMaze = membraneDoor.openedFromSide === 'north' && player.z >= doorZ + 2.2;
      const walkedAway = membraneDoor.openTimer > 6.5 && Math.abs(player.z - doorZ) > 1.6;
      if (crossedToBoss || crossedToMaze || walkedAway) {
        membraneDoor.state = 'closing';
        if (crossedToBoss && boss.state === 'done') {
          showHint('重返菌母之室，身後的菌膜重新凝合（靠近仍可撥開返回迷宮）。', 4200);
        } else if (crossedToMaze && boss.state === 'done') {
          showHint('穿回迷宮巢道，身後的菌膜重新凝合。', 3800);
        }
      }
    } else if (membraneDoor.state === 'closing') {
      // Avoid pinching if player stands directly inside the doorway plane while re-congealing
      if (Math.abs(player.z - doorZ) > 0.72) {
        membraneDoor.openAmount = Math.max(0, membraneDoor.openAmount - dt * 1.15);
        if (membraneDoor.openAmount <= 0.01) {
          membraneDoor.openAmount = 0;
          membraneDoor.state = 'closed';
        }
      }
    }
    const openT = smooth(0, 1, membraneDoor.openAmount);
    const memPulse = 0.5 + 0.5 * Math.sin(elapsed * 2.3);
    const slide = openT * 2.45;
    membraneLeft.position.x = 500 - 1.52 - slide;
    membraneRight.position.x = 500 + 1.52 + slide;
    const scaleX = lerp(1.0 + memPulse * 0.03, 0.24, openT);
    const scaleY = lerp(1.0 + memPulse * 0.02, 0.92, openT);
    membraneLeft.scale.set(scaleX, scaleY, 1);
    membraneRight.scale.set(scaleX, scaleY, 1);
    membraneDoorMat.opacity = lerp(0.58 + memPulse * 0.18, 0.08, openT);
    membraneLeft.visible = membraneDoorMat.opacity > 0.09;
    membraneRight.visible = membraneDoorMat.opacity > 0.09;

    // 4) Boss Room cool cyan safe circle + Post-victory Rear Alcove light shaft, shield & return obelisk
    bossSafeCircleMat.opacity = 0.56 + 0.14 * Math.sin(elapsed * 1.35);
    const alcReveal = smooth(0.05, 1.0, boss.witherProgress);
    lightShaftMat.opacity = alcReveal * (0.24 + 0.06 * Math.sin(elapsed * 0.9));
    lightShaft.visible = lightShaftMat.opacity > 0.005;
    upperPortalGlowMat.opacity = alcReveal * 0.52;
    alcoveShaftLight.intensity = alcReveal * 4.4;
    obeliskLight.intensity = alcReveal * 2.8;
    obeliskRing.rotation.y = elapsed * 0.85;
    obeliskRing.rotation.x = Math.sin(elapsed * 0.9) * 0.28;
    obeliskHaloMat.opacity = alcReveal * (0.42 + 0.14 * Math.sin(elapsed * 2.1));
    if (alcoveShieldGroup.visible) {
      alcoveShieldGroup.position.y = 1.62 + Math.sin(elapsed * 2.1) * 0.10;
      alcoveShieldGroup.rotation.y = elapsed * 0.72;
      alcoveShieldHaloMat.opacity = alcReveal * (0.48 + 0.16 * Math.sin(elapsed * 2.6));
    }

    syncMazeInteractUi(false);
  }

  if (mazeInteractBtn) {
    mazeInteractBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      activateAudioOnGesture();
      handleMazeInteract();
    });
  }

  // ─── Culture Vat Interaction & Inventory HUD ─────────────────────────────
  const interactBtn = $('interact-btn');
  const interactFullEl = $('interact-full');
  const interactShortEl = $('interact-short');
  const cultureModalEl = $('culture-modal');
  const culturePanelEl = $('culture-panel');
  const cultureDescEl = $('culture-panel-desc');
  const cultureBodyEl = $('culture-body');
  const cultureCloseBtn = $('culture-close');
  const hudCultureEl = $('hud-culture');
  const hudCultureLabelEl = $('hud-culture-label');
  const hudCultureTrackEl = $('hud-culture-track');
  const hudCultureBarEl = $('hud-culture-bar');
  const hudInvSummaryEl = $('hud-inv-summary');

  let prevFocusEl = null;
  let panelBarEl = null;
  let panelTrackEl = null;
  let panelPctEl = null;
  let panelRemEl = null;
  let lastCultureHudSig = '';
  let lastInteractSig = '';
  const tmpLiquidCol = new THREE.Color();
  const tmpEmissiveCol = new THREE.Color();
  const tmpTargetLiquidCol = new THREE.Color();
  const tmpTargetEmissiveCol = new THREE.Color();

  function transitionCulture(nextState) {
    const allowed = CULTURE_TRANSITIONS[culture.state];
    if (!allowed || !allowed.has(nextState)) return false;
    culture.state = nextState;
    return true;
  }

  function renderInventoryHud() {
    if (!hudInvSummaryEl) return;
    const parts = [];
    for (const [name, count] of inventory.entries()) {
      if (count > 0) parts.push(`${name} ×${count}`);
    }
    if (parts.length === 0) {
      hudInvSummaryEl.textContent = '尚無成品';
      hudInvSummaryEl.classList.add('empty');
    } else {
      hudInvSummaryEl.textContent = parts.join('・');
      hudInvSummaryEl.classList.remove('empty');
    }
  }

  function clearPanelRefs() {
    panelBarEl = null;
    panelTrackEl = null;
    panelPctEl = null;
    panelRemEl = null;
  }

  function renderCulturePanel() {
    if (!cultureBodyEl || !cultureDescEl) return;
    clearPanelRefs();
    cultureBodyEl.replaceChildren();

    if (culture.state === 'idle') {
      cultureDescEl.textContent = `選擇菌株開始培養（演示加速：全程約 ${CULTURE_DURATION_SEC} 秒）。`;
      const list = document.createElement('div');
      list.className = 'strain-list';
      for (const s of CULTURE_STRAINS) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'strain-btn';
        btn.setAttribute('aria-label', `培養 ${s.name}，產出 ${s.product}`);

        const dot = document.createElement('span');
        dot.className = 'strain-dot';
        dot.style.color = s.hex;
        dot.style.background = s.hex;
        dot.setAttribute('aria-hidden', 'true');

        const copy = document.createElement('span');
        copy.className = 'strain-copy';
        const main = document.createElement('span');
        main.className = 'strain-main';
        main.textContent = `${s.name} → ${s.product}`;
        const sub = document.createElement('span');
        sub.className = 'strain-sub';
        sub.textContent = s.desc;

        copy.append(main, sub);
        btn.append(dot, copy);
        btn.addEventListener('click', () => startCulture(s.id));
        list.appendChild(btn);
      }
      cultureBodyEl.appendChild(list);

      const actions = document.createElement('div');
      actions.className = 'culture-actions';
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.textContent = '取消';
      cancelBtn.addEventListener('click', () => closeCulturePanel());
      actions.appendChild(cancelBtn);
      cultureBodyEl.appendChild(actions);
      return;
    }

    if ((culture.state === 'culturing' || culture.state === 'ready') && culture.strain) {
      const isReady = culture.state === 'ready';
      const pct = isReady ? 100 : Math.min(99, Math.floor((culture.elapsed / CULTURE_DURATION_SEC) * 100));
      const rem = isReady ? 0 : Math.max(1, Math.ceil(CULTURE_DURATION_SEC - culture.elapsed));
      cultureDescEl.textContent = isReady
        ? '培養批次已完成，可立即領取成品收入背包。'
        : '目前批次正在無菌培養中，完成前無法重複啟動第二份。';

      const box = document.createElement('div');
      box.className = 'culture-status';

      const head = document.createElement('div');
      head.className = 'culture-status-head';
      const nameEl = document.createElement('strong');
      nameEl.textContent = `${culture.strain.name} → ${culture.strain.product}`;
      const badge = document.createElement('span');
      badge.className = isReady ? 'culture-badge ready' : 'culture-badge';
      badge.textContent = isReady ? '可領取' : '培養中';
      head.append(nameEl, badge);

      const track = document.createElement('div');
      track.className = 'culture-bar';
      track.setAttribute('role', 'progressbar');
      track.setAttribute('aria-label', `${culture.strain.name} 培養進度`);
      track.setAttribute('aria-valuemin', '0');
      track.setAttribute('aria-valuemax', '100');
      track.setAttribute('aria-valuenow', String(pct));
      const fill = document.createElement('i');
      fill.style.width = `${pct}%`;
      fill.style.background = culture.strain.hex;
      track.appendChild(fill);

      const meta = document.createElement('div');
      meta.className = 'culture-meta';
      const pctEl = document.createElement('span');
      pctEl.textContent = `進度 ${pct}%`;
      const remEl = document.createElement('span');
      remEl.textContent = isReady ? '已就緒' : `剩餘約 ${rem} 秒`;
      meta.append(pctEl, remEl);

      box.append(head, track, meta);
      cultureBodyEl.appendChild(box);

      if (!isReady) {
        panelTrackEl = track;
        panelBarEl = fill;
        panelPctEl = pctEl;
        panelRemEl = remEl;
      }

      const actions = document.createElement('div');
      actions.className = 'culture-actions';
      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.textContent = isReady ? '稍後領取' : '關閉繼續漫遊';
      closeBtn.addEventListener('click', () => closeCulturePanel());
      actions.appendChild(closeBtn);
      if (isReady) {
        const claimBtn = document.createElement('button');
        claimBtn.type = 'button';
        claimBtn.className = 'btn-primary';
        claimBtn.textContent = `領取「${culture.strain.product}」`;
        claimBtn.addEventListener('click', () => claimCulture());
        actions.appendChild(claimBtn);
      }
      cultureBodyEl.appendChild(actions);
    }
  }

  function openCulturePanel() {
    if (!cultureModalEl || !culturePanelEl) return;
    keys.clear();
    resetTouchControls();
    prevFocusEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    culture.panelOpen = true;
    renderCulturePanel();
    cultureModalEl.hidden = false;
    syncCultureUi(true);
    const firstFocusable = cultureBodyEl.querySelector('button.btn-primary, button.strain-btn, button') || cultureCloseBtn;
    if (firstFocusable instanceof HTMLElement) firstFocusable.focus();
  }

  function closeCulturePanel() {
    if (!culture.panelOpen) return;
    culture.panelOpen = false;
    clearPanelRefs();
    if (cultureModalEl) cultureModalEl.hidden = true;
    syncCultureUi(true);
    if (prevFocusEl && prevFocusEl.isConnected && !prevFocusEl.hidden && prevFocusEl !== document.body) {
      try { prevFocusEl.focus(); } catch {}
    } else if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    prevFocusEl = null;
  }

  function startCulture(strainId) {
    // Re-entry guard: never start a second batch unless strictly idle
    if (culture.state !== 'idle') {
      showHint('培養槽正在培養中，請等待當前批次完成。', 3200);
      return false;
    }
    const strain = CULTURE_STRAINS.find((s) => s.id === strainId);
    if (!strain) return false;
    if (!transitionCulture('culturing')) return false;
    culture.strain = strain;
    culture.elapsed = 0;
    closeCulturePanel();
    syncCultureUi(true);
    showHint(`開始培養「${strain.name}」→ ${strain.product}（約 ${CULTURE_DURATION_SEC} 秒）。`, 4000);
    return true;
  }

  function claimCulture() {
    if (culture.state !== 'ready' || !culture.strain) return false;
    const product = culture.strain.product;
    if (!transitionCulture('claimed')) return false;
    const nextCount = (inventory.get(product) || 0) + 1;
    inventory.set(product, nextCount);
    closeCulturePanel();
    renderInventoryHud();
    culture.strain = null;
    culture.elapsed = 0;
    transitionCulture('idle');
    syncCultureUi(true);
    showHint(`已領取「${product} ×1」（背包共 ${nextCount} 個），培養槽已重置可再培養。`, 4400);
    return true;
  }

  function handleVatInteract() {
    if (!isNearCultureVat()) return;
    if (culture.state === 'idle' || culture.state === 'culturing') {
      openCulturePanel();
    } else if (culture.state === 'ready') {
      claimCulture();
    }
  }

  function syncCultureUi(force = false) {
    const pct = culture.state === 'ready'
      ? 100
      : culture.state === 'culturing'
        ? Math.min(99, Math.floor((culture.elapsed / CULTURE_DURATION_SEC) * 100))
        : 0;
    const rem = culture.state === 'culturing'
      ? Math.max(1, Math.ceil(CULTURE_DURATION_SEC - culture.elapsed))
      : 0;
    const strainName = culture.strain ? culture.strain.name : '';
    const productName = culture.strain ? culture.strain.product : '';

    // 1) Persistent HUD culture progress bar (visible during culturing & ready)
    const hudSig = `${culture.state}|${strainName}|${pct}`;
    if (force || hudSig !== lastCultureHudSig) {
      lastCultureHudSig = hudSig;
      if (hudCultureEl && hudCultureLabelEl && hudCultureBarEl && hudCultureTrackEl) {
        if (culture.state === 'culturing' && culture.strain) {
          hudCultureEl.hidden = false;
          hudCultureEl.classList.remove('ready');
          hudCultureLabelEl.textContent = `${strainName} ${pct}%`;
          hudCultureBarEl.style.width = `${pct}%`;
          hudCultureBarEl.style.background = culture.strain.hex;
          hudCultureTrackEl.setAttribute('aria-valuenow', String(pct));
        } else if (culture.state === 'ready' && culture.strain) {
          hudCultureEl.hidden = false;
          hudCultureEl.classList.add('ready');
          hudCultureLabelEl.textContent = `完成・領取${productName}`;
          hudCultureBarEl.style.width = '100%';
          hudCultureBarEl.style.background = culture.strain.hex;
          hudCultureTrackEl.setAttribute('aria-valuenow', '100');
        } else {
          hudCultureEl.hidden = true;
          hudCultureEl.classList.remove('ready');
          hudCultureBarEl.style.width = '0%';
          hudCultureTrackEl.setAttribute('aria-valuenow', '0');
        }
      }
      if (culture.panelOpen && culture.state === 'culturing' && panelBarEl && panelTrackEl && panelPctEl && panelRemEl) {
        panelBarEl.style.width = `${pct}%`;
        panelTrackEl.setAttribute('aria-valuenow', String(pct));
        panelPctEl.textContent = `進度 ${pct}%`;
        panelRemEl.textContent = `剩餘約 ${rem} 秒`;
      }
    }

    // 2) Proximity interact prompt / mobile touch button
    const near = isNearCultureVat();
    const showPrompt = near && !culture.panelOpen;
    const interactSig = `${showPrompt}|${culture.state}|${productName}|${pct}`;
    if (force || interactSig !== lastInteractSig) {
      lastInteractSig = interactSig;
      if (interactBtn && interactFullEl && interactShortEl) {
        interactBtn.hidden = !showPrompt;
        interactBtn.classList.toggle('ready', culture.state === 'ready');
        if (showPrompt) {
          if (culture.state === 'ready') {
            interactFullEl.textContent = `按 E 領取・${productName}`;
            interactShortEl.textContent = `領取・${productName}`;
            interactBtn.setAttribute('aria-label', `領取培養成品：${productName}`);
          } else if (culture.state === 'culturing') {
            interactFullEl.textContent = `按 E 培養中（${pct}%）`;
            interactShortEl.textContent = `培養中 ${pct}%`;
            interactBtn.setAttribute('aria-label', `查看培養進度，目前 ${pct}%`);
          } else {
            interactFullEl.textContent = '按 E 互動・培養槽';
            interactShortEl.textContent = '互動・培養槽';
            interactBtn.setAttribute('aria-label', '開啟培養槽選株面板');
          }
        }
      }
    }
  }

  function updateCulture(dt) {
    if (culture.state === 'culturing') {
      culture.elapsed = Math.min(CULTURE_DURATION_SEC, culture.elapsed + dt);
      if (culture.elapsed >= CULTURE_DURATION_SEC) {
        if (transitionCulture('ready')) {
          if (culture.panelOpen) {
            renderCulturePanel();
            const claimBtn = cultureBodyEl && cultureBodyEl.querySelector('button.btn-primary');
            if (claimBtn instanceof HTMLElement) claimBtn.focus();
          }
          syncCultureUi(true);
          showHint(`培養完成：「${culture.strain.product}」已就緒，靠近培養槽互動即可領取！`, 5200);
        }
      }
    }

    // Auto-close panel if player moves out of 2.5 m interaction radius
    if (culture.panelOpen && !isNearCultureVat()) {
      closeCulturePanel();
    }

    // Update 3D culture vat liquid level & color
    let fillLevel = 0.54 + Math.sin(elapsed * 1.4) * 0.015;
    if (culture.state === 'culturing' && culture.strain) {
      const p = clamp(culture.elapsed / CULTURE_DURATION_SEC, 0, 1);
      fillLevel = lerp(0.56, 1.38, p) + Math.sin(elapsed * 3.8) * 0.018;
      tmpTargetLiquidCol.setHex(culture.strain.liquidColor);
      tmpTargetEmissiveCol.setHex(culture.strain.emissiveColor);
      tmpLiquidCol.copy(CULTURE_IDLE_LIQUID_COL).lerp(tmpTargetLiquidCol, p);
      tmpEmissiveCol.copy(CULTURE_IDLE_EMISSIVE_COL).lerp(tmpTargetEmissiveCol, p);
      vatVisuals.liquidMat.color.copy(tmpLiquidCol);
      vatVisuals.liquidMat.emissive.copy(tmpEmissiveCol);
      vatVisuals.liquidMat.emissiveIntensity = lerp(0.46, 0.96, p) + Math.sin(elapsed * 4.5) * 0.08;
      vatVisuals.meniscusMat.emissive.copy(tmpEmissiveCol);
      vatVisuals.meniscusMat.emissiveIntensity = vatVisuals.liquidMat.emissiveIntensity + 0.34;
      vatVisuals.statusRingMat.color.copy(tmpLiquidCol);
      vatVisuals.statusRingMat.emissive.copy(tmpEmissiveCol);
      vatVisuals.statusRingMat.emissiveIntensity = 0.72 + Math.sin(elapsed * 3.4) * 0.22;
    } else if (culture.state === 'ready' && culture.strain) {
      fillLevel = 1.40 + Math.sin(elapsed * 3.0) * 0.02;
      const pulse = Math.sin(elapsed * 5.0);
      tmpTargetLiquidCol.setHex(culture.strain.liquidColor);
      tmpTargetEmissiveCol.setHex(culture.strain.emissiveColor);
      vatVisuals.liquidMat.color.copy(tmpTargetLiquidCol);
      vatVisuals.liquidMat.emissive.copy(tmpTargetEmissiveCol);
      vatVisuals.liquidMat.emissiveIntensity = 1.05 + pulse * 0.32;
      vatVisuals.meniscusMat.emissive.copy(tmpTargetEmissiveCol);
      vatVisuals.meniscusMat.emissiveIntensity = 1.40 + pulse * 0.36;
      vatVisuals.statusRingMat.color.copy(tmpTargetLiquidCol);
      vatVisuals.statusRingMat.emissive.copy(tmpTargetEmissiveCol);
      vatVisuals.statusRingMat.emissiveIntensity = 1.15 + pulse * 0.42;
    } else {
      vatVisuals.liquidMat.color.copy(CULTURE_IDLE_LIQUID_COL);
      vatVisuals.liquidMat.emissive.copy(CULTURE_IDLE_EMISSIVE_COL);
      vatVisuals.liquidMat.emissiveIntensity = 0.40 + Math.sin(elapsed * 1.4) * 0.04;
      vatVisuals.meniscusMat.emissive.copy(CULTURE_IDLE_EMISSIVE_COL);
      vatVisuals.meniscusMat.emissiveIntensity = 0.76;
      vatVisuals.statusRingMat.color.copy(CULTURE_IDLE_RING_COL);
      vatVisuals.statusRingMat.emissive.copy(CULTURE_IDLE_RING_COL);
      vatVisuals.statusRingMat.emissiveIntensity = 0.42;
    }
    vatVisuals.liquid.scale.y = fillLevel;
    vatVisuals.liquid.position.y = 0.52 + fillLevel * 0.5;
    vatVisuals.meniscus.position.y = 0.52 + fillLevel;

    syncCultureUi(false);
  }

  if (interactBtn) {
    interactBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      handleVatInteract();
    });
  }
  if (cultureCloseBtn) {
    cultureCloseBtn.addEventListener('click', () => closeCulturePanel());
  }
  if (cultureModalEl && culturePanelEl) {
    cultureModalEl.addEventListener('click', (e) => {
      if (e.target === cultureModalEl) closeCulturePanel();
    });
    culturePanelEl.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const focusables = culturePanelEl.querySelectorAll('button:not([disabled]), [tabindex]:not([tabindex="-1"])');
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });
  }
  renderInventoryHud();
  syncCultureUi(true);

  // ─── Boss Encounter State Machine, HUD & Interaction ─────────────────────
  const bossHudEl = $('boss-hud');
  const bossHpTextEl = $('boss-hp-text');
  const bossHpTrackEl = $('boss-hp-track');
  const bossHpBarEl = $('boss-hp-bar');
  const bossPhaseEl = $('boss-phase');
  const bossInteractBtn = $('boss-interact-btn');
  const bossInteractFullEl = $('boss-interact-full');
  const bossInteractShortEl = $('boss-interact-short');

  let lastBossHudSig = '';
  let lastBossInteractSig = '';
  const tmpBossCol = new THREE.Color();
  const warnCoolCol = new THREE.Color(0xeb8c34);
  const warnHotCol = new THREE.Color(0xff5a22);
  const bossRimActiveCol = new THREE.Color(0xffa03c);
  const bossRimHotCol = new THREE.Color(0xff6a2a);

  function transitionBoss(nextState) {
    const allowed = BOSS_TRANSITIONS[boss.state];
    if (!allowed || !allowed.has(nextState)) return false;
    boss.state = nextState;
    return true;
  }

  function inBossEncounterZone(x, z) {
    if (x <= SPEC.maze.xThreshold) return false;
    if (z < SPEC.bossRoom.alcoveMinZ - 1.0) return false;
    // Hysteresis across the membrane door (z = -150.0): enter Boss Room on crossing <= -151.2, leave when >= -149.5
    if (boss.state === 'active') {
      return z < SPEC.bossRoom.doorZ + 0.5;
    }
    return isInBossRoom(x, z) || z <= SPEC.bossRoom.doorZ - 1.2;
  }

  function isNearBossWall() {
    if (boss.state !== 'active' || boss.hp <= 0 || culture.panelOpen) return false;
    if (player.x <= SPEC.maze.xThreshold || Math.abs(player.x - BOSS_CENTER_X) > BOSS_WALL_HALF_W) return false;
    const distToWall = player.z - bossWallFrontZ(player.x);
    return distToWall >= -0.8 && distToWall <= BOSS_INTERACT_DIST;
  }

  function getInhibitorCount() {
    return Math.max(0, inventory.get(INHIBITOR_ITEM_NAME) || 0);
  }

  function syncBossUi(force = false) {
    const hudVisible = boss.state === 'active';
    const pct = Math.round((boss.hp / boss.maxHp) * 100);
    const cyclePos = (boss.breathTime % BOSS_BREATH_PERIOD) / BOSS_BREATH_PERIOD;
    const inhaling = boss.state === 'active' && cyclePos < 0.5;
    const phaseText = inhaling ? '吸氣・菌牆前推（注意站位）' : '吐氣・菌牆退回（可靠近削弱）';

    const hudSig = `${hudVisible}|${boss.hp}|${inhaling}`;
    if (force || hudSig !== lastBossHudSig) {
      lastBossHudSig = hudSig;
      document.body.classList.toggle('boss-hud-visible', hudVisible);
      if (bossHudEl) {
        bossHudEl.hidden = !hudVisible;
        bossHudEl.classList.toggle('inhaling', inhaling);
      }
      if (bossHpTextEl) bossHpTextEl.textContent = `HP ${boss.hp}/${boss.maxHp}`;
      if (bossHpTrackEl) bossHpTrackEl.setAttribute('aria-valuenow', String(boss.hp));
      if (bossHpBarEl) {
        bossHpBarEl.style.width = `${pct}%`;
        bossHpBarEl.style.background = boss.hp === 1
          ? 'linear-gradient(90deg, #e04422, #ff8c38)'
          : 'linear-gradient(90deg, #ff6a2a, #ffa03c)';
      }
      if (bossPhaseEl) bossPhaseEl.textContent = phaseText;
    }

    const near = isNearBossWall();
    const inhibCount = getInhibitorCount();
    const cooling = boss.actionCooldown > 0;
    const interactSig = `${near}|${inhibCount}|${cooling}|${boss.state}`;
    if (force || interactSig !== lastBossInteractSig) {
      lastBossInteractSig = interactSig;
      if (bossInteractBtn && bossInteractFullEl && bossInteractShortEl) {
        bossInteractBtn.hidden = !near;
        if (near) {
          if (inhibCount > 0) {
            bossInteractBtn.disabled = cooling;
            bossInteractBtn.classList.add('ready');
            bossInteractFullEl.textContent = cooling
              ? '抑制劑生效中…'
              : `按 E 使用・培養抑制劑（剩餘 ${inhibCount}）`;
            bossInteractShortEl.textContent = cooling
              ? '生效中…'
              : `使用抑制劑（${inhibCount}）`;
            bossInteractBtn.setAttribute(
              'aria-label',
              cooling
                ? '培養抑制劑生效中'
                : `對菌母・米塞莉亞使用培養抑制劑，目前持有 ${inhibCount} 瓶`
            );
          } else {
            bossInteractBtn.disabled = true;
            bossInteractBtn.classList.remove('ready');
            bossInteractFullEl.textContent = '需要培養抑制劑';
            bossInteractShortEl.textContent = '需要培養抑制劑';
            bossInteractBtn.setAttribute('aria-label', '需要培養抑制劑，目前無法使用');
          }
        } else {
          bossInteractBtn.disabled = false;
          bossInteractBtn.classList.remove('ready');
        }
      }
    }
  }

  function handleBossInteract() {
    if (!isNearBossWall()) return false;
    if (boss.actionCooldown > 0) return false;

    const count = getInhibitorCount();
    if (count <= 0) {
      if (boss.noItemHintCooldown <= 0) {
        boss.noItemHintCooldown = 2.0;
        showHint('需要「培養抑制劑」才能削弱菌牆——請回無菌圈東側培養槽培養「靜苔」。', 4200);
      }
      syncBossUi(true);
      return false;
    }

    // Re-entry lock + safe non-negative consumption
    boss.actionCooldown = 0.85;
    const nextCount = Math.max(0, count - 1);
    if (nextCount === 0) {
      inventory.delete(INHIBITOR_ITEM_NAME);
    } else {
      inventory.set(INHIBITOR_ITEM_NAME, nextCount);
    }
    renderInventoryHud();

    boss.hp = Math.max(0, boss.hp - 1);
    boss.hitFlash = 1.0;
    const impactX = clamp(player.x, BOSS_CENTER_X - BOSS_WALL_HALF_W + 1.5, BOSS_CENTER_X + BOSS_WALL_HALF_W - 1.5);
    triggerInhibitorBurst(impactX, bossWallFrontZ(impactX));

    if (boss.hp === 0) {
      if (transitionBoss('done')) {
        boss.actionCooldown = 0;
        playInhibitorSfx(true);
        switchZoneBgm(zoneAt(player.x, player.z) === 'plaza' ? 'town' : 'plains');
        showHint('菌母・米塞莉亞 枯萎退去！\n北牆後方龕室已開啟——前往寶箱台座領取「活織圓盾」。', 7600);
      }
    } else {
      playInhibitorSfx(false);
      const extinguishedDesc = boss.hp === 2 ? '外翼肺囊暖光熄滅' : '中段肺囊暖光熄滅，僅剩核心明滅';
      showHint(`投出培養抑制劑！${extinguishedDesc}，菌絲牆明顯退縮（菌母 HP ${boss.hp}/${boss.maxHp}）`, 4400);
    }

    syncBossUi(true);
    return true;
  }

  if (bossInteractBtn) {
    bossInteractBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      activateAudioOnGesture();
      handleBossInteract();
    });
  }

  function updateBoss(dt) {
    if (boss.actionCooldown > 0) boss.actionCooldown = Math.max(0, boss.actionCooldown - dt);
    if (boss.noItemHintCooldown > 0) boss.noItemHintCooldown = Math.max(0, boss.noItemHintCooldown - dt);
    if (boss.hitFlash > 0) boss.hitFlash = Math.max(0, boss.hitFlash - dt * 1.45);

    // 1) Boss Room entry / exit transitions (inactive -> active <-> paused; done never re-triggers)
    const inArena = inBossEncounterZone(player.x, player.z);
    if (boss.state === 'inactive' && inArena) {
      if (transitionBoss('active')) {
        switchZoneBgm('boss');
        const hasInhib = getInhibitorCount() > 0;
        showHint(
          hasInhib
            ? '遭遇「菌母・米塞莉亞」！注意菌絲牆呼吸推進，靠近使用「培養抑制劑」削弱它。'
            : '遭遇「菌母・米塞莉亞」！菌絲牆會週期呼吸推進——需要「培養抑制劑」才能削弱它（回無菌圈培養槽培養「靜苔」）。',
          5600
        );
      }
    } else if (boss.state === 'paused' && inArena) {
      if (transitionBoss('active')) {
        switchZoneBgm('boss');
        showHint(`重返菌母之室：菌母・米塞莉亞（剩餘 HP ${boss.hp}/${boss.maxHp}）恢復呼吸。`, 4200);
      }
    } else if (boss.state === 'active' && !inArena) {
      if (transitionBoss('paused')) {
        const curZone = zoneAt(player.x, player.z);
        switchZoneBgm(curZone === 'plaza' ? 'town' : 'plains');
        if (curZone === 'mazeDeep' || curZone === 'maze') {
          showHint(`已暫離菌母之室：遭遇暫停，菌母剩餘 HP（${boss.hp}/${boss.maxHp}）已保留。`, 4200);
        }
      }
    }

    // 2) Breathing progression, HP retreat & safe pushback through existing collision resolver
    const targetBaseZ = BOSS_BASE_Z_BY_HP[clamp(boss.hp, 0, BOSS_MAX_HP)];
    boss.frontZ = lerp(boss.frontZ, targetBaseZ, 1 - Math.exp(-dt * 4.2));

    let breathWave = 0;
    if (boss.state === 'active') {
      boss.breathTime += dt;
      const phaseRad = (boss.breathTime / BOSS_BREATH_PERIOD) * Math.PI * 2;
      breathWave = 0.5 - 0.5 * Math.cos(phaseRad); // 0 -> 1 (inhale advance 3s) -> 0 (exhale retreat 3s)
      const targetPush = breathWave * BOSS_PUSH_AMP_BY_HP[clamp(boss.hp, 0, BOSS_MAX_HP)];
      boss.breathPush = lerp(boss.breathPush, targetPush, 1 - Math.exp(-dt * 8.0));
    } else {
      // Inactive, paused or done: breathing stops advancing & eases smoothly back
      boss.breathPush = lerp(boss.breathPush, 0, 1 - Math.exp(-dt * 4.5));
      breathWave = boss.state === 'inactive' ? (0.5 - 0.5 * Math.cos(elapsed * 0.9)) * 0.22 : 0;
    }

    // Push player safely via resolveCollisions if the expanding mycelium wall reaches them inside Boss Room
    if (boss.state === 'active' && player.x > SPEC.maze.xThreshold && Math.abs(player.x - BOSS_CENTER_X) < BOSS_WALL_HALF_W + 0.55) {
      const frontFace = bossWallFrontZ(player.x);
      const wallLimitZ = frontFace + 0.56;
      if (player.z > SPEC.bossRoom.minZ - 2.0 && player.z < wallLimitZ) {
        [player.x, player.z] = resolveCollisions(player.x, wallLimitZ, player.x, player.z);
      }
    }

    // 3) 3D Mycelium Wall visual animation: warm contrast, strong breath pulse, per-segment extinguishing & victory parting
    const hpRatio = boss.hp / boss.maxHp;
    if (boss.state === 'done') {
      boss.witherProgress = Math.min(1, boss.witherProgress + dt * 0.72);
    }
    const w = smooth(0, 1, boss.witherProgress);

    // Smooth per-segment illumination (seg 2 = outer HP>=3, seg 1 = mid HP>=2, seg 0 = core HP>=1)
    const segRate = 1 - Math.exp(-dt * 4.5);
    for (let seg = 0; seg < 3; seg++) {
      const targetLit = boss.hp >= (seg + 1) ? 1.0 : 0.0;
      boss.segLit[seg] = lerp(boss.segLit[seg], targetLit, segRate);
    }

    bossGroup.position.set(BOSS_CENTER_X, 0, boss.frontZ + boss.breathPush);
    // Part wings cleanly outside x ∈ [494, 506] while keeping them inside Boss Room x ∈ [483, 517]
    const partDist = w * 6.2;
    bossLeftWing.position.x = -partDist;
    bossRightWing.position.x = partDist;
    bossLeftWing.position.z = -w * 0.9;
    bossRightWing.position.z = -w * 0.9;
    const wallScaleX = lerp(1.0, 0.62, w);
    const wallScaleY = lerp(1.0 + breathWave * 0.048, 0.72, w);
    const wallScaleZ = lerp(1.0 + breathWave * 0.14, 0.45, w);
    bossLeftWing.scale.set(wallScaleX, wallScaleY, wallScaleZ);
    bossRightWing.scale.set(wallScaleX, wallScaleY, wallScaleZ);

    // Update Fresnel rim camera position
    bossRimCamPos.copy(camera.position);

    // Dark warm plum-brown flesh body: strong value contrast against cool cyan walls, darkens on wither
    bossFleshMat.color.copy(bossFleshBaseCol).lerp(bossFleshWitherCol, clamp((1 - hpRatio) * 0.35 + w * 0.75, 0, 1));
    bossFleshMat.emissive.copy(bossFleshEmissiveCol).lerp(bossFleshFlashCol, boss.hitFlash * 0.85);
    bossFleshMat.emissiveIntensity = lerp(0.24 + hpRatio * 0.30 + breathWave * 0.16, 0.04, w) + boss.hitFlash * 0.85;

    // Update each of the 3 HP segments (sacs, Fresnel rim, nodes & node halos)
    for (let seg = 0; seg < 3; seg++) {
      const lit = boss.segLit[seg] * (1 - w);
      const segBreath = breathWave * lit;

      bossSacMats[seg].color.copy(bossSacDarkCol).lerp(bossSacActiveCol, lit);
      bossSacMats[seg].emissive.copy(bossSacEmissiveDark)
        .lerp(bossSacEmissiveActive, lit)
        .lerp(bossSacEmissiveHot, segBreath * 0.65);
      // Strong warm baseline (1.25) so still screenshots clearly show glowing warm sacs, surging to ~2.45 on inhale
      bossSacMats[seg].emissiveIntensity = lerp(0.05, 1.25 + segBreath * 1.20, lit) + boss.hitFlash * 0.95 * (1 - w);

      bossRimMats[seg].uniforms.uColor.value.copy(bossRimActiveCol).lerp(bossRimHotCol, segBreath * 0.55);
      bossRimMats[seg].uniforms.uOpacity.value = clamp(
        lit * (0.62 + segBreath * 0.52) + boss.hitFlash * 0.45 * (1 - w),
        0,
        1.15
      );

      bossNodeMats[seg].color.copy(bossNodeDarkCol).lerp(bossNodeActiveCol, lit);
      bossNodeMats[seg].emissive.copy(bossNodeEmissiveDark).lerp(bossNodeEmissiveActive, lit);
      bossNodeMats[seg].emissiveIntensity = lerp(0.04, 1.55 + segBreath * 1.15, lit) + boss.hitFlash * 0.9 * (1 - w);

      bossNodeHaloMats[seg].opacity = clamp(
        lit * (0.38 + segBreath * 0.34) + boss.hitFlash * 0.28 * (1 - w),
        0,
        0.78
      );
    }

    for (const s of bossSacs) {
      const lit = boss.segLit[s.seg] * (1 - w);
      const localBreath = boss.state === 'done'
        ? 0
        : (breathWave * 0.26 + Math.sin(elapsed * 1.9 + s.phase) * 0.045) * (0.25 + 0.75 * lit);
      const shrink = lerp(lerp(0.84, 1.0, lit), 0.40, w);
      s.mesh.scale.set(
        s.rx * (1 + localBreath * 0.46) * shrink,
        s.ry * (1 + localBreath * 0.36) * shrink,
        s.rz * (1 + localBreath * 0.88) * shrink
      );
      s.rimMesh.visible = lit > 0.02 || boss.hitFlash > 0.05;
      const pulseFactor = clamp(breathWave * 0.75 + (localBreath + 0.04) * 1.0, 0, 1);
      const glowOp = lit * (0.22 + pulseFactor * 0.30) + boss.hitFlash * 0.24 * (1 - w);
      s.glowMat.opacity = clamp(glowOp, 0, 0.58);
      s.glow.visible = s.glowMat.opacity > 0.004;
    }

    for (const n of bossNodes) {
      const lit = boss.segLit[n.seg] * (1 - w);
      const pulse = boss.state === 'done'
        ? 0.50
        : (0.72 + 0.34 * lit + Math.sin(elapsed * 2.5 + n.phase) * 0.10 * lit);
      n.mesh.scale.setScalar(pulse);
      n.halo.visible = bossNodeHaloMats[n.seg].opacity > 0.004;
      n.halo.scale.setScalar(n.haloBaseScale * pulse);
    }

    for (const bl of bossLights) {
      const lit = boss.segLit[bl.seg] * (1 - w);
      bl.light.intensity = bl.base * lit * (0.88 + breathWave * 0.72) + boss.hitFlash * 2.8 * (1 - w);
    }

    // Ground warm warning zone & curved frontier ribbon
    const showWarning = boss.state === 'active';
    warningZoneMesh.visible = showWarning;
    frontierMesh.visible = showWarning;
    if (showWarning) {
      const maxAmp = BOSS_PUSH_AMP_BY_HP[clamp(boss.hp, 1, BOSS_MAX_HP)];
      // Align texture outer warning arc (+3.57 m south of quad center) with max inhale player boundary (frontZ + maxAmp + 0.55)
      warningZoneMesh.position.set(BOSS_CENTER_X, 0.068, boss.frontZ + maxAmp - 3.0);
      tmpBossCol.copy(warnCoolCol).lerp(warnHotCol, smooth(0.20, 0.92, breathWave));
      warningZoneMat.color.copy(tmpBossCol);
      warningZoneMat.opacity = 0.22 + breathWave * 0.34;

      frontierMesh.position.set(BOSS_CENTER_X, 0, boss.frontZ + boss.breathPush);
      frontierMat.color.copy(tmpBossCol);
      frontierMat.opacity = 0.28 + breathWave * 0.34;
    }

    // Inhibitor impact burst particle simulation
    if (inhibBurstLife > 0) {
      inhibBurstLife = Math.max(0, inhibBurstLife - dt);
      const tNorm = inhibBurstLife / INHIB_BURST_DUR;
      inhibBurstMat.opacity = tNorm * 0.88;
      for (let i = 0; i < inhibBurstCount; i++) {
        const idx = i * 3;
        inhibBurstPos[idx] += inhibBurstVel[idx] * dt;
        inhibBurstPos[idx + 1] += inhibBurstVel[idx + 1] * dt;
        inhibBurstPos[idx + 2] += inhibBurstVel[idx + 2] * dt;
        inhibBurstVel[idx + 1] -= 2.4 * dt;
      }
      inhibBurstGeo.attributes.position.needsUpdate = true;
      if (inhibBurstLife <= 0) inhibBurstPoints.visible = false;
    }

    syncBossUi(false);
  }
  syncBossUi(true);

  showHint('卡爾路因無菌圈：腳下是乾燥的白灰石板。往北穿過熏蒸門即可進入螢光菌毯外環。', 5600);

  // ─── Animation & Sensory Contrast Loop ───────────────────────────────────
  const frameClock = new THREE.Clock();
  const tmpColorA = new THREE.Color();
  const tmpVec = new THREE.Vector3();
  const plazaFogDayCol = new THREE.Color(SPEC.zones.plaza.fogColor);
  const plazaFogNightCol = new THREE.Color(0x1b2c32);
  const plazaFogLiveCol = new THREE.Color(SPEC.zones.plaza.fogColor);
  const gateFogDayCol = new THREE.Color(0xc4d2cd);
  const gateFogNightCol = new THREE.Color(0x22363b);
  const gateFogLiveCol = new THREE.Color(0xc4d2cd);
  const beltFogCol = new THREE.Color(SPEC.zones.belt.fogColor);
  const mazeFogCol = new THREE.Color(SPEC.zones.maze.fogColor);
  const bossRoomFogCol = new THREE.Color(SPEC.zones.bossRoom.fogColor);
  const steamPlazaCol = new THREE.Color(0xaec7c1);
  const steamBeltCol = new THREE.Color(0x6d9390);
  const innerSteamPlazaCol = new THREE.Color(0xc8dcd6);
  const innerSteamBeltCol = new THREE.Color(0x7aa09d);
  const entryMistDayCol = new THREE.Color(0x8fb5b0);
  const entryMistNorthCol = new THREE.Color(0x98bbb5);
  const entryMistNightCol = new THREE.Color(0x223b40);

  let elapsed = 0;
  let lastZoneKey = 'plaza';
  let lastOutside = false;
  let bellSwing = 0;
  let steamBoost = 0;
  let smoothLookNorth = computeLookNorth();

  function zoneAt(x, z) {
    if (x > SPEC.maze.xThreshold) {
      if (z <= SPEC.bossRoom.doorZ - 0.5) return 'bossRoom';
      if (z <= SPEC.maze.centerZ - SPEC.maze.halfD - 1.5) return 'mazeDeep';
      return 'maze';
    }
    if (z > SPEC.gateSouthZ) return 'plaza';
    if (z >= SPEC.gateNorthZ) return 'gate';
    if (
      x >= SPEC.excavation.minX && x <= SPEC.excavation.maxX &&
      z >= SPEC.excavation.minZ && z <= SPEC.excavation.maxZ
    ) {
      return 'excavation';
    }
    return 'belt';
  }

  function floorHeightAt(x, z) {
    if (x > SPEC.maze.xThreshold) {
      // Smooth step ramp on the post-victory Rear Alcove upward staircase (x 497.8..502.2, z -185.6..-189.4)
      if (Math.abs(x - BOSS_CENTER_X) <= 2.25 && z <= -185.6 && z >= -189.6) {
        const t = clamp((-185.6 - z) / 3.68, 0, 1);
        return t * 2.4;
      }
      return 0.0;
    }
    if (z > -29.0) return 0.08;
    if (z > -30.0) return lerp(0.08, 0.10, smooth(29.0, 30.0, -z));
    if (z > -42.5) return 0.10;
    return lerp(0.10, 0.0, smooth(42.5, 43.4, -z));
  }

  function syncHudDisplay(zoneKey, outerMix, inGateFactor, gateSteamDepth, deeperBelt) {
    const zInfo = SPEC.zones[zoneKey];
    const zoneEl = $('hud-zone');
    zoneEl.textContent = zInfo.name;
    zoneEl.className = `zone ${zInfo.cls}`;
    let liveTemp;
    let liveHum;
    let liveVis;
    if (zoneKey === 'maze' || zoneKey === 'mazeDeep' || zoneKey === 'bossRoom') {
      liveTemp = zInfo.temp;
      liveHum = zInfo.hum;
      liveVis = zInfo.vis;
    } else if (zoneKey === 'excavation') {
      liveTemp = zInfo.temp;
      liveHum = zInfo.hum;
      liveVis = zInfo.vis;
    } else {
      liveTemp = lerp(SPEC.zones.plaza.temp, SPEC.zones.belt.temp, outerMix) + inGateFactor * 4.5;
      liveHum = Math.round(lerp(SPEC.zones.plaza.hum, SPEC.zones.belt.hum, outerMix) + inGateFactor * 12);
      const hudBaseDensity = lerp(SPEC.zones.plaza.fogDensity, SPEC.zones.belt.fogDensity + deeperBelt * 0.007, outerMix);
      const hudDensity = Math.max(hudBaseDensity, hudBaseDensity + gateSteamDepth * 0.020 + inGateFactor * steamBoost * 0.014);
      liveVis = Math.max(8, Math.round(1.68 / Math.max(hudDensity, 0.002)));
    }
    $('hud-climate').textContent = `${liveTemp.toFixed(1)}°C／${clamp(liveHum, 28, 96)}%`;
    $('hud-vis').textContent = `${liveVis} m`;
    $('hud-scent').textContent = zInfo.scent;
    const tDesc = skyClock.time;
    $('hud-sky').textContent = `${String(tDesc.hh).padStart(2, '0')}:${String(tDesc.mm).padStart(2, '0')} JST`;
    const humBar = $('hud-hum-bar');
    humBar.style.width = `${clamp(liveHum, 20, 100)}%`;
    humBar.style.background = zoneKey === 'bossRoom'
      ? '#e8c488'
      : (zoneKey === 'maze' || zoneKey === 'mazeDeep')
        ? '#4cd8c8'
        : zoneKey === 'excavation'
          ? '#dfc28c'
          : (outerMix > 0.5 ? '#5ce8cf' : '#d6cdb4');
  }

  function tick() {
    syncViewport();
    const dt = Math.min(frameClock.getDelta(), 0.05);
    elapsed += dt;

    updateFissureTeleport(dt);

    // 1) Player movement (paused while culture panel is open or fading through fissure)
    let mx = 0, mz = 0;
    if (!culture.panelOpen && teleport.phase === 'idle') {
      if (keys.has('KeyW') || keys.has('ArrowUp')) mz += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) mz -= 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
      mx += stickMove.x;
      mz -= stickMove.y;
    }

    const mag = Math.hypot(mx, mz);
    const zoneKey = zoneAt(player.x, player.z);
    if (mag > 0.05) {
      const running = keys.has('ShiftLeft') || keys.has('ShiftRight') || Math.hypot(stickMove.x, stickMove.y) > 0.9;
      const terrainFactor = zoneKey === 'belt'
        ? SPEC.matSlowdown
        : zoneKey === 'excavation'
          ? 0.94
          : (zoneKey === 'maze' || zoneKey === 'mazeDeep' || zoneKey === 'bossRoom')
            ? 0.88
            : 1.0;
      const speed = (running ? SPEC.runSpeed : SPEC.walkSpeed) * terrainFactor * Math.min(mag, 1);
      const sx = mx / mag, sz = mz / mag;
      const dx = (Math.cos(player.yaw) * sx - Math.sin(player.yaw) * sz) * speed * dt;
      const dz = (-Math.sin(player.yaw) * sx - Math.cos(player.yaw) * sz) * speed * dt;
      [player.x, player.z] = resolveCollisions(player.x + dx, player.z + dz, player.x, player.z);
    }

    updateCulture(dt);
    updateBoss(dt);
    updateMazeInteractables(dt);

    const bobAmp = zoneKey === 'belt' ? 0.045 : 0.028;
    const bob = mag > 0.05 ? Math.sin(elapsed * (zoneKey === 'belt' ? 7.5 : 9.2)) * bobAmp : 0;
    const floorY = floorHeightAt(player.x, player.z);
    camera.position.set(player.x, floorY + SPEC.eyeHeight + bob, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');

    // 2) Shared Sky update + Spatial lighting & sightline-consistent atmosphere
    const ms = skyClock.tick(dt);
    if (sky) {
      sky.update(ms, dt);
    }

    const inMaze = player.x > SPEC.maze.xThreshold;
    const outerMix = inMaze ? 1.0 : smooth(-SPEC.gateSouthZ, -SPEC.gateNorthZ, -player.z); // 0 in plaza -> 1 in outer belt
    const inGateFactor = inMaze ? 0.0 : Math.exp(-Math.pow((player.z - gateMidZ) / 4.2, 2));
    const gateSteamDepth = smooth(0.06, 0.72, inGateFactor); // 0 outside corridor -> 1 across inner chamber
    const deeperBelt = inMaze ? 1.0 : smooth(55, 168, -player.z);

    // Spatial lighting: plaza lights depend ONLY on sky time-of-day (never player.z / outerMix),
    // while global dirLight & hemiLight stay fixed at the dim cavern baseline so both sides keep
    // their true brightness whether standing inside them or peering through the Fumigation Gate.
    const nightFactor = sky ? sky.lighting.night : 0;
    plazaSun.intensity = lerp(16.5, 6.2, nightFactor);
    plazaSun.color.setHex(0xfffaf0).lerp(tmpColorA.setHex(0xcfe0ec), nightFactor * 0.55);
    plazaFill.intensity = lerp(22.0, 14.5, nightFactor);
    plazaNorthFill.intensity = lerp(21.0, 13.5, nightFactor);
    plazaSouthFill.intensity = lerp(18.0, 11.5, nightFactor);

    limeFloorMat.emissiveIntensity = lerp(0.22, 0.11, nightFactor);
    limeWallMat.emissiveIntensity = lerp(0.22, 0.10, nightFactor);
    limeTrimMat.emissiveIntensity = lerp(0.18, 0.09, nightFactor);

    // Spatial ray-integrated fog uniforms: fog depends strictly on world geometry & ray segments,
    // never flipping density/color by player zone. Colors are uploaded in renderer.outputColorSpace
    // to match Three.js's post-colorspace fog_fragment pipeline identically.
    plazaFogLiveCol.copy(plazaFogDayCol).lerp(plazaFogNightCol, nightFactor);
    gateFogLiveCol.copy(gateFogDayCol).lerp(gateFogNightCol, nightFactor);
    const fogColorSpace = renderer.outputColorSpace;
    spatialFogUniforms.uSpatialCamPos.value.copy(camera.position);
    plazaFogLiveCol.getRGB(spatialFogUniforms.uPlazaFogColor.value, fogColorSpace);
    gateFogLiveCol.getRGB(spatialFogUniforms.uGateFogColor.value, fogColorSpace);
    beltFogCol.getRGB(spatialFogUniforms.uBeltFogColor.value, fogColorSpace);
    mazeFogCol.getRGB(spatialFogUniforms.uMazeFogColor.value, fogColorSpace);
    bossRoomFogCol.getRGB(spatialFogUniforms.uBossRoomFogColor.value, fogColorSpace);
    spatialFogUniforms.uGateFogDensity.value = 0.011 + steamBoost * 0.010;

    // Keep fallback scene.background & stock FogExp2 steady (day/night only, or dark cavern inside Maze/BossRoom)
    const inBossRoomFog = inMaze && player.z <= SPEC.bossRoom.doorZ;
    scene.fog.color.copy(inBossRoomFog ? bossRoomFogCol : (inMaze ? mazeFogCol : plazaFogLiveCol));
    scene.fog.density = inBossRoomFog
      ? SPEC.zones.bossRoom.fogDensity
      : (inMaze ? SPEC.zones.maze.fogDensity : SPEC.zones.plaza.fogDensity);
    scene.background.copy(inBossRoomFog ? bossRoomFogCol : (inMaze ? mazeFogCol : plazaFogLiveCol));

    // Physical forward-scattering tint on gate steam: cool celadon-white vapor reads cleanly
    // against both the bright sunlit plaza (looking south from belt) and dark cavern (looking north).
    camera.getWorldDirection(tmpVec);
    const targetLookNorth = smooth(-0.45, 0.45, -tmpVec.z); // 0 facing south (plaza), 1 facing north (belt)
    smoothLookNorth = lerp(smoothLookNorth, targetLookNorth, 1 - Math.exp(-dt * 8.0));
    const steamDarkMix = clamp(Math.max(smoothLookNorth, nightFactor * 0.85), 0, 1);
    steamMat.color.copy(steamPlazaCol).lerp(steamBeltCol, steamDarkMix);
    innerSteamMat.color.copy(innerSteamPlazaCol).lerp(innerSteamBeltCol, steamDarkMix);
    tmpColorA.copy(entryMistDayCol).lerp(entryMistNorthCol, smoothLookNorth).lerp(entryMistNightCol, nightFactor * 0.85);
    northEntrySteamMat.color.copy(tmpColorA);
    for (const v of mistVeils) {
      v.mat.color.copy(tmpColorA);
    }

    // 3) Fumigation Gate transition detection, steam surge, bell & BGM crossfade
    const newZone = zoneAt(player.x, player.z);
    if (newZone !== lastZoneKey) {
      if (newZone === 'gate') {
        bellSwing = 0.42;
        steamBoost = 1.0;
        playFumigationSfx();
        if (lastZoneKey === 'plaza') {
          showHint('進入北熏蒸門：銅鈴輕響、硫磺蒸氣湧出——門外就是濕熱的螢光菌毯外環', 4600);
        } else {
          showHint('返回北熏蒸門：蒸氣與石灰粉洗去孢子濕氣——前方是乾燥安靜的無菌圈廣場', 4600);
        }
      } else if ((newZone === 'belt' || newZone === 'excavation' || newZone === 'maze' || newZone === 'mazeDeep' || newZone === 'bossRoom') && !lastOutside) {
        lastOutside = true;
        switchZoneBgm('plains');
        if (newZone === 'belt') {
          showHint('踏出熏蒸門：濕熱土腥與發酵甜味撲面而來，腳下菌毯略微回彈，孢子霧漸濃', 4800);
        }
      } else if (newZone === 'mazeDeep' && lastZoneKey === 'maze') {
        showHint('步入迷宮區・菌母巢道：孢子霧更濃，留心轉角菌光冷暖變化……', 4400);
      } else if (newZone === 'excavation' && lastZoneKey === 'belt') {
        showHint('踏入遺跡挖掘場：碎石地面與木架間散落著半埋石碑與遺物箱', 4000);
      } else if (newZone === 'plaza' && lastOutside) {
        lastOutside = false;
        switchZoneBgm('town');
        showHint('回到無菌圈廣場：空氣立刻乾燥微涼、四周近乎無聲', 4200);
      }
      lastZoneKey = newZone;
      updateBgmHud();
    }

    // Continuous corridor steam bed, scene-priority BGM ducking & fallback bed sync
    updateSceneAudioMix(gateSteamDepth, outerMix);

    // 4) World animations (Transfer Gate, Fumigation Steam & Bell, Bioluminescence, Spores)
    portalRing.rotation.z = elapsed * 0.28;
    portalVeil.material.opacity = 0.2 + Math.sin(elapsed * 2.1) * 0.05;

    const boostDecay = newZone === 'gate' ? 0.30 : 0.85;
    steamBoost = Math.max(0, steamBoost - dt * boostDecay);
    bellSwing *= Math.exp(-dt * 1.4);
    gateBell.rotation.z = Math.sin(elapsed * 10) * bellSwing;

    const steamSpeed = 1 + steamBoost * 1.45 + gateSteamDepth * 0.95;
    steamMat.opacity = clamp(
      0.28 + gateSteamDepth * 0.30 + (0.35 + 0.65 * inGateFactor) * steamBoost * 0.16,
      0.26,
      0.68
    );
    steamMat.size = lerp(isPortrait ? 1.02 : 1.28, isPortrait ? 1.32 : 1.72, gateSteamDepth)
      + steamBoost * (isPortrait ? 0.08 : 0.14);

    const innerOpacity = clamp(gateSteamDepth * 0.52 + inGateFactor * steamBoost * 0.18, 0, 0.60);
    innerSteamMat.opacity = innerOpacity;
    innerSteamMat.size = lerp(isPortrait ? 0.92 : 1.18, isPortrait ? 1.18 : 1.52, gateSteamDepth)
      + steamBoost * (isPortrait ? 0.06 : 0.12);
    innerSteamParticles.visible = innerOpacity > 0.005;

    // North threshold spill steam & symmetrical mist curtains: visible from outside either doorway,
    // easing back inside the gate so approved inside-gate steam density is preserved without overexposure.
    northEntrySteamMat.opacity = clamp(
      lerp(0.34, 0.12, gateSteamDepth) + steamBoost * 0.06,
      0.10,
      0.40
    );
    northEntrySteamMat.size = (isPortrait ? 1.26 : 1.56) + steamBoost * (isPortrait ? 0.06 : 0.10);
    for (const v of mistVeils) {
      const distFade = smooth(0.65, 2.25, Math.abs(player.z - v.z));
      const depthScale = lerp(1.0, 0.28, gateSteamDepth);
      v.mat.opacity = v.baseOpacity * distFade * depthScale;
      v.mesh.visible = v.mat.opacity > 0.005;
      v.mesh.position.x = Math.sin(elapsed * 0.42 + v.driftPhase) * 0.22;
    }

    const minClearR = isPortrait ? 1.45 : 1.0;
    const minClearRSq = minClearR * minClearR;
    const inwardPull = 0.16 + gateSteamDepth * 0.24 + steamBoost * 0.22;

    const stepSteam = (pos, vel, count, maxY, minY, pickX, zMin, zSpan) => {
      for (let i = 0; i < count; i++) {
        const idx = i * 3;
        let px = pos[idx];
        let py = pos[idx + 1] + vel[i] * steamSpeed * dt;
        let pz = pos[idx + 2];

        // Gentle inward curl from side brass nozzles + organic swirl
        if (Math.abs(px) > 0.45) {
          px -= Math.sign(px) * inwardPull * dt;
        }
        px += Math.sin(elapsed * 1.45 + i * 1.17) * 0.22 * dt;

        // Part mist softly around camera lens so no single puff blankets a narrow portrait screen
        if ((inGateFactor > 0.05 || Math.abs(player.z - SPEC.gateNorthZ) < 3.5) && py > 0.7 && py < 2.75) {
          const dx = px - player.x;
          const dz = pz - player.z;
          const dSq = dx * dx + dz * dz;
          if (dSq < minClearRSq) {
            const dist = Math.sqrt(dSq);
            const pushDir = Math.abs(dx) > 0.06 ? Math.sign(dx) : (i % 2 === 0 ? 1 : -1);
            px += pushDir * (1 - dist / minClearR) * 3.4 * dt;
          }
        }

        if (py > maxY) {
          py = minY;
          px = pickX();
          pz = zMin + rand() * zSpan;
        }

        pos[idx] = clamp(px, -3.75, 3.75);
        pos[idx + 1] = py;
        pos[idx + 2] = pz;
      }
    };

    stepSteam(steamPos, steamVel, steamCount, 4.15, 0.18, pickSteamX, SPEC.gateNorthZ + 0.35, gateLen - 0.7);
    steamGeo.attributes.position.needsUpdate = true;

    if (innerSteamParticles.visible) {
      stepSteam(innerSteamPos, innerSteamVel, innerSteamCount, 3.65, 0.26, pickInnerSteamX, SPEC.gateNorthZ + 0.8, gateLen - 1.6);
      innerSteamGeo.attributes.position.needsUpdate = true;
    }

    stepSteam(northEntrySteamPos, northEntrySteamVel, northEntrySteamCount, 4.1, 0.16, pickNorthEntryX, SPEC.gateNorthZ - 1.7, 6.0);
    northEntrySteamGeo.attributes.position.needsUpdate = true;

    // Gentle biological pulse for glowing mycelium mats & mushroom clusters
    for (let i = 0; i < glowingCapMats.length; i++) {
      glowingCapMats[i].emissiveIntensity = 1.42 + Math.sin(elapsed * 1.3 + i * 2.1) * 0.32;
    }
    for (const gm of glowMats) {
      gm.mat.opacity = gm.base * (0.82 + 0.18 * Math.sin(elapsed * 1.1 + gm.phase));
    }
    for (const bl of bioLights) {
      bl.light.intensity = bl.base * (0.86 + 0.14 * Math.sin(elapsed * 1.2 + bl.phase));
    }

    // Drifting luminous spore motes (overworld belt + maze chamber)
    for (let i = 0; i < sporeCount; i++) {
      const ph = sporePhase[i];
      sporePos[i * 3] += Math.sin(elapsed * 0.45 + ph) * 0.28 * dt;
      sporePos[i * 3 + 1] += Math.cos(elapsed * 0.6 + ph) * 0.14 * dt;
      sporePos[i * 3 + 2] += Math.sin(elapsed * 0.3 + ph * 1.7) * 0.18 * dt;
      if (sporePos[i * 3 + 1] < 0.25) sporePos[i * 3 + 1] = 7.6;
      if (sporePos[i * 3 + 1] > 8.2) sporePos[i * 3 + 1] = 0.4;
    }
    sporeGeo.attributes.position.needsUpdate = true;

    for (let i = 0; i < mazeSporeCount; i++) {
      const ph = mazeSporePhase[i];
      mazeSporePos[i * 3] += Math.sin(elapsed * 0.35 + ph) * 0.16 * dt;
      mazeSporePos[i * 3 + 1] += Math.cos(elapsed * 0.5 + ph) * 0.11 * dt;
      mazeSporePos[i * 3 + 2] += Math.sin(elapsed * 0.28 + ph * 1.4) * 0.14 * dt;
      const maxH = i >= 310 ? 9.8 : 5.8;
      if (mazeSporePos[i * 3 + 1] < 0.3) mazeSporePos[i * 3 + 1] = maxH - 0.3;
      if (mazeSporePos[i * 3 + 1] > maxH) mazeSporePos[i * 3 + 1] = 0.4;
    }
    mazeSporeGeo.attributes.position.needsUpdate = true;

    // Faint downward cold-air draft particles at both ends of the hidden fissure
    for (let i = 0; i < owDraftCount; i++) {
      const idx = i * 3;
      owDraftPos[idx] += Math.sin(elapsed * 1.2 + i * 0.9) * 0.16 * dt;
      owDraftPos[idx + 1] -= owDraftVel[i] * dt;
      owDraftPos[idx + 2] += Math.cos(elapsed * 1.0 + i * 1.1) * 0.14 * dt;
      if (owDraftPos[idx + 1] < 0.08) {
        const a = rand() * Math.PI * 2;
        const d = rand() * 1.65;
        owDraftPos[idx] = owFisX + Math.cos(a) * d;
        owDraftPos[idx + 1] = 2.1 + rand() * 0.7;
        owDraftPos[idx + 2] = owFisZ + Math.sin(a) * d * 0.78;
      }
    }
    owDraftGeo.attributes.position.needsUpdate = true;

    for (let i = 0; i < mzDraftCount; i++) {
      const idx = i * 3;
      mzDraftPos[idx] += Math.sin(elapsed * 1.1 + i * 0.8) * 0.14 * dt;
      mzDraftPos[idx + 1] -= mzDraftVel[i] * dt;
      mzDraftPos[idx + 2] += Math.cos(elapsed * 0.9 + i * 1.2) * 0.12 * dt;
      if (mzDraftPos[idx + 1] < 0.25) {
        mzDraftPos[idx] = mzFisX + (rand() - 0.5) * 2.4;
        mzDraftPos[idx + 1] = 5.4 + rand() * 1.2;
        mzDraftPos[idx + 2] = mzFisZ + (rand() - 0.5) * 1.6;
      }
    }
    mzDraftGeo.attributes.position.needsUpdate = true;

    // 5) HUD update
    syncHudDisplay(newZone, outerMix, inGateFactor, gateSteamDepth, deeperBelt);

    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }

  window.addEventListener('resize', () => syncViewport(true));
  window.addEventListener('orientationchange', () => setTimeout(() => syncViewport(true), 120));
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', () => syncViewport(true));
  }
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(() => syncViewport(true)).observe(canvas);
  }

  // Expose lightweight debug hook (mirrors floor-003 convention)
  window.__floor005 = {
    player,
    setPlayer: (x, z, yaw = 0, pitch = 0.04) => {
      Object.assign(player, { x, z, yaw, pitch });
      smoothLookNorth = computeLookNorth();
      const zKey = zoneAt(x, z);
      lastZoneKey = zKey;
      lastOutside = zKey !== 'plaza';
      syncFissureUi(true);
      syncMazeInteractUi(true);
    },
    get zone() { return zoneAt(player.x, player.z); },
    get skyReady() { return Boolean(sky); },
    get boss() { return { state: boss.state, hp: boss.hp, maxHp: boss.maxHp, rewardGranted: boss.rewardGranted }; },
    get inBossRoom() { return isInBossRoom(player.x, player.z); },
    get membraneState() { return membraneDoor.state; },
    get inventory() { return Object.fromEntries(inventory); },
  };

  requestAnimationFrame(tick);
}
