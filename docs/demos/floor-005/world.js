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
  beltMinZ: -110,
  beltHalfW: 33,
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
  }, [22, 24]);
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

// ─── Main World Entry ────────────────────────────────────────────────────────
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

  // ─── 3. Glow Mat Belt Outer Ring Segment (螢光菌毯外環一小段) ────────────
  // Continuous subdivided base ground covering both outer belt and plaza exterior (zero void gaps anywhere)
  const outerGround = new THREE.Mesh(new THREE.PlaneGeometry(190, 210, 24, 26), ruinGroundMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.set(0, 0, -55);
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
  ]) {
    const pt = new THREE.PointLight(col, baseInt, dist, 1.25);
    pt.position.set(lx, 2.6, lz);
    scene.add(pt);
    bioLights.push({ light: pt, base: baseInt, phase: rand() * Math.PI * 2 });
  }

  // Ruined Stone Walls, Broken Columns & Archways (遺跡石牆)
  const ruinWalls = [
    { x: -16, z: -55, w: 1.6, h: 5.4, d: 12, ry: 0.12 },
    { x: 16.5, z: -59, w: 1.8, h: 4.8, d: 14, ry: -0.15 },
    { x: -19, z: -77, w: 1.8, h: 6.8, d: 16, ry: -0.08 },
    { x: 18, z: -83, w: 1.7, h: 5.6, d: 15, ry: 0.14 },
    { x: -15.5, z: -99, w: 1.6, h: 4.4, d: 12, ry: 0.18 },
    { x: 15.5, z: -101, w: 1.8, h: 6.2, d: 13, ry: -0.12 },
    // Outer perimeter ruin cliff walls sealing cleanly into the vaulted cavern roof
    { x: -35, z: -79, w: 3.2, h: 15, d: 80, ry: 0 },
    { x: 35, z: -79, w: 3.2, h: 15, d: 80, ry: 0 },
  ];
  for (const rw of ruinWalls) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(rw.w, rw.h, rw.d), ruinWallMat);
    mesh.position.set(rw.x, rw.h * 0.5, rw.z);
    mesh.rotation.y = rw.ry;
    scene.add(mesh);
    if (Math.abs(rw.x) < 30) {
      addBoxCollider(rw.x, rw.z, rw.w + 1.1, rw.d + 0.5);
    }
  }

  // Broken ruin arch spanning the road around z = -76
  for (const sx of [-6.8, 6.8]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 8.2, 10), ruinWallMat);
    col.position.set(sx, 4.1, -76);
    scene.add(col);
    addCircleCollider(sx, -76, 1.25);
  }
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(15.2, 1.35, 1.9), ruinWallMat);
  archTop.position.set(0, 8.3, -76);
  archTop.rotation.z = 0.04;
  scene.add(archTop);

  // Northern boundary: mycelium-choked ruined barricade toward North Pass (B1)
  const northWall = new THREE.Mesh(new THREE.BoxGeometry(72, 9.5, 4.2), ruinWallMat);
  northWall.position.set(0, 4.75, -114.5);
  scene.add(northWall);
  // Dense glowing mycelium curtain draping the northern barricade
  for (let x = -18; x <= 18; x += 3.6) {
    const cap = new THREE.Mesh(capGeo, glowingCapMats[Math.abs(Math.round(x)) % glowingCapMats.length]);
    const s = 1.1 + rand() * 1.2;
    cap.scale.set(s, s * 0.8, s);
    cap.position.set(x + (rand() - 0.5), 1.4 + rand() * 4.2, -112.2);
    cap.rotation.x = Math.PI * 0.38;
    scene.add(cap);
  }

  // Enclosed underground cavern vault above the Glow Mat Belt (leaves Sterile Ring skylight completely open!)
  const cavernMat = new THREE.MeshStandardMaterial({
    map: cavernRockTexture([6, 6]),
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

  // Elliptical barrel-vault cavern roof (crown y = 16.09 m, plunges into side cliff walls at x = ±35, y = 9.0 m)
  const vaultRadius = 38;
  const vaultScaleY = 0.305;
  const vaultBaseY = 4.5;
  const vaultGeo = new THREE.CylinderGeometry(vaultRadius, vaultRadius, 78.6, 36, 1, true, -Math.PI / 2, Math.PI);
  vaultGeo.rotateX(-Math.PI / 2);
  vaultGeo.scale(1, vaultScaleY, 1);
  const cavernVault = new THREE.Mesh(vaultGeo, cavernMat);
  cavernVault.position.set(0, vaultBaseY, -80.4);
  scene.add(cavernVault);

  // Structural rock ribs hugging the cavern vault underside (visible receding through the north gate doorway)
  const ribGeo = new THREE.TorusGeometry(37.5, 2.4, 8, 28, Math.PI);
  ribGeo.scale(1, 0.29, 1);
  for (const rz of [-52, -66, -80, -94, -108]) {
    const rib = new THREE.Mesh(ribGeo, cavernMat);
    rib.position.set(0, vaultBaseY, rz);
    scene.add(rib);
  }

  // Arched northern cavern back-wall sealing the upper gap above northWall (zero daytime sky leak!)
  const northArchShape = new THREE.Shape();
  northArchShape.moveTo(-39, 0);
  northArchShape.lineTo(39, 0);
  northArchShape.lineTo(39, vaultBaseY);
  for (let i = 0; i <= 28; i++) {
    const t = (i / 28) * Math.PI;
    northArchShape.lineTo(Math.cos(t) * 39, vaultBaseY + Math.sin(t) * (vaultRadius * vaultScaleY + 0.35));
  }
  northArchShape.lineTo(-39, 0);
  const northCavernCap = new THREE.Mesh(
    new THREE.ExtrudeGeometry(northArchShape, { depth: 2.2, bevelEnabled: false }),
    cavernEndMat
  );
  northCavernCap.position.set(0, 0, -117.6);
  scene.add(northCavernCap);

  // Arched southern cavern cliff portal around the North Fumigation Gate (seals cavern ceiling from inside belt;
  // curved profile rises cleanly behind the gate from the plaza without encroaching on the Sterile Ring skylight)
  const southArchShape = new THREE.Shape();
  southArchShape.moveTo(-38.5, 0);
  southArchShape.lineTo(-4.35, 0);
  southArchShape.lineTo(-4.35, 6.85);
  southArchShape.lineTo(4.35, 6.85);
  southArchShape.lineTo(4.35, 0);
  southArchShape.lineTo(38.5, 0);
  southArchShape.lineTo(38.5, vaultBaseY);
  for (let i = 0; i <= 28; i++) {
    const t = (i / 28) * Math.PI;
    southArchShape.lineTo(Math.cos(t) * 38.5, vaultBaseY + Math.sin(t) * (vaultRadius * vaultScaleY + 0.25));
  }
  southArchShape.lineTo(-38.5, 0);
  const southCavernBulkhead = new THREE.Mesh(
    new THREE.ExtrudeGeometry(southArchShape, { depth: 0.72, bevelEnabled: false }),
    cavernEndMat
  );
  southCavernBulkhead.position.set(0, 0, -41.92);
  scene.add(southCavernBulkhead);

  // Drifting bioluminescent spore motes in the outer belt
  const sporeTex = softRadialTexture('rgba(110, 255, 228, 0.95)', 'rgba(60, 220, 200, 0)');
  const sporeCount = 520;
  const sporeGeo = new THREE.BufferGeometry();
  const sporePos = new Float32Array(sporeCount * 3);
  const sporePhase = new Float32Array(sporeCount);
  for (let i = 0; i < sporeCount; i++) {
    sporePos[i * 3] = (rand() - 0.5) * 64;
    sporePos[i * 3 + 1] = 0.35 + rand() * 7.5;
    sporePos[i * 3 + 2] = -42 - rand() * 68;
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
    uPlazaFogDensity: { value: SPEC.zones.plaza.fogDensity },
    uGateFogDensity: { value: 0.011 },
    uBeltFogDensity: { value: SPEC.zones.belt.fogDensity },
    uDeepBeltFogAdd: { value: 0.009 },
  };

  const patchedFogMaterials = new Set();
  function applySpatialFog(mat) {
    if (!mat || patchedFogMaterials.has(mat)) return;
    if (mat.fog === false || mat.isShaderMaterial) return;
    patchedFogMaterials.add(mat);
    const isAdditive = mat.blending === THREE.AdditiveBlending;
    const cacheKey = isAdditive ? 'floor005-spatial-fog-add-v1' : 'floor005-spatial-fog-v1';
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
          `#ifdef USE_FOG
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
            uniform float uPlazaFogDensity;
            uniform float uGateFogDensity;
            uniform float uBeltFogDensity;
            uniform float uDeepBeltFogAdd;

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
            // Plaza: z > -30.5 (u < 30.5), Gate corridor: -41.5.. -30.5 (u 30.5..41.5), Belt: z < -41.5 (u > 41.5)
            float sfBeltFrac = sfAvgRamp( sfU0, sfU1, 40.0, 43.0 );
            float sfGateEnter = sfAvgRamp( sfU0, sfU1, 30.0, 32.0 );
            float sfGateFrac = max( 0.0, sfGateEnter - sfBeltFrac );
            float sfPlazaFrac = max( 0.0, 1.0 - sfGateEnter );
            float sfDeepBeltFrac = sfAvgRamp( sfU0, sfU1, 58.0, 108.0 );

            float sfTauPlaza = sfRayLen * sfPlazaFrac * uPlazaFogDensity;
            float sfTauGate = sfRayLen * sfGateFrac * uGateFogDensity;
            float sfTauBelt = sfRayLen * sfBeltFrac * uBeltFogDensity + sfRayLen * sfDeepBeltFrac * uDeepBeltFogAdd;
            float sfTauTotal = sfTauPlaza + sfTauGate + sfTauBelt;

            vec3 sfFogColor = (
              uPlazaFogColor * sfTauPlaza +
              uGateFogColor * sfTauGate +
              uBeltFogColor * sfTauBelt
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

  function updateBgmHud() {
    const label = currentBgmTrack === 'plains' ? '外環（plains）' : '無菌圈（town）';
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
    const sfxDuck = (audioActivated && soundOn && performance.now() < fumigationSfxUntil) ? 0.8 : 0;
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
      const targetFreq = outerMix > 0.5 ? 78 : 132;
      const targetCut = outerMix > 0.5 ? 210 : 420;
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

  window.addEventListener('keydown', (e) => {
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  const stickEl = $('stick');
  const knobEl = stickEl.firstElementChild;
  let stickMove = { x: 0, y: 0 };
  let movePointer = null;
  let lookPointer = null;
  let stickOrigin = null;
  const pointerPos = {};

  canvas.addEventListener('pointerdown', (e) => {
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

  function resolveCollisions(nx, nz, prevZ) {
    const pr = 0.55;
    const gateInnerHalf = SPEC.gateHalfW - pr;
    const maxR = SPEC.plazaRadius - 1.15;

    const enforceWorldBounds = (x, z, fromZ) => {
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
        // Outside in Glow Mat Belt
        x = clamp(x, -SPEC.beltHalfW, SPEC.beltHalfW);
        z = Math.max(z, SPEC.beltMinZ);
      }
      return [x, z];
    };

    // 1) World & Sterile Ring boundary geometry
    [nx, nz] = enforceWorldBounds(nx, nz, prevZ);

    // 2) Circle colliders (pylons, lanterns, mushroom clusters, ruin columns)
    for (const c of circleColliders) {
      const dx = nx - c.x, dz = nz - c.z;
      const d = Math.hypot(dx, dz), min = c.r + pr;
      if (d < min && d > 1e-4) {
        nx = c.x + (dx / d) * min;
        nz = c.z + (dz / d) * min;
      }
    }

    // 3) Box colliders (buildings, gate towers, monolith, interior ruin walls)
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

    // 4) Final boundary pass so colliders can never push the player off walkable floor
    [nx, nz] = enforceWorldBounds(nx, nz, prevZ);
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
    if (!soundOn) fumigationSfxUntil = 0;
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
    Object.assign(player, SPAWN);
    smoothLookNorth = computeLookNorth();
    showHint('已回到無菌圈轉移門廣場。');
  });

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

  function zoneAt(z) {
    if (z > SPEC.gateSouthZ) return 'plaza';
    if (z >= SPEC.gateNorthZ) return 'gate';
    return 'belt';
  }

  function floorHeightAt(z) {
    if (z > -29.0) return 0.08;
    if (z > -30.0) return lerp(0.08, 0.10, smooth(29.0, 30.0, -z));
    if (z > -42.5) return 0.10;
    return lerp(0.10, 0.0, smooth(42.5, 43.4, -z));
  }

  function tick() {
    syncViewport();
    const dt = Math.min(frameClock.getDelta(), 0.05);
    elapsed += dt;

    // 1) Player movement
    let mx = 0, mz = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) mz += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) mz -= 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
    mx += stickMove.x;
    mz -= stickMove.y;

    const mag = Math.hypot(mx, mz);
    const zoneKey = zoneAt(player.z);
    if (mag > 0.05) {
      const running = keys.has('ShiftLeft') || keys.has('ShiftRight') || Math.hypot(stickMove.x, stickMove.y) > 0.9;
      const terrainFactor = zoneKey === 'belt' ? SPEC.matSlowdown : 1.0;
      const speed = (running ? SPEC.runSpeed : SPEC.walkSpeed) * terrainFactor * Math.min(mag, 1);
      const sx = mx / mag, sz = mz / mag;
      const dx = (Math.cos(player.yaw) * sx - Math.sin(player.yaw) * sz) * speed * dt;
      const dz = (-Math.sin(player.yaw) * sx - Math.cos(player.yaw) * sz) * speed * dt;
      [player.x, player.z] = resolveCollisions(player.x + dx, player.z + dz, player.z);
    }

    const bobAmp = zoneKey === 'belt' ? 0.045 : 0.028;
    const bob = mag > 0.05 ? Math.sin(elapsed * (zoneKey === 'belt' ? 7.5 : 9.2)) * bobAmp : 0;
    const floorY = floorHeightAt(player.z);
    camera.position.set(player.x, floorY + SPEC.eyeHeight + bob, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');

    // 2) Shared Sky update + Spatial lighting & sightline-consistent atmosphere
    const ms = skyClock.tick(dt);
    if (sky) {
      sky.update(ms, dt);
    }

    const outerMix = smooth(-SPEC.gateSouthZ, -SPEC.gateNorthZ, -player.z); // 0 in plaza -> 1 in outer belt
    const inGateFactor = Math.exp(-Math.pow((player.z - gateMidZ) / 4.2, 2));
    const gateSteamDepth = smooth(0.06, 0.72, inGateFactor); // 0 outside corridor -> 1 across inner chamber
    const deeperBelt = smooth(55, 105, -player.z);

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
    spatialFogUniforms.uGateFogDensity.value = 0.011 + steamBoost * 0.010;

    // Keep fallback scene.background & stock FogExp2 steady (day/night only, never tinted by outerMix)
    scene.fog.color.copy(plazaFogLiveCol);
    scene.fog.density = SPEC.zones.plaza.fogDensity;
    scene.background.copy(plazaFogLiveCol);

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
    const newZone = zoneAt(player.z);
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
      } else if (newZone === 'belt' && !lastOutside) {
        lastOutside = true;
        switchZoneBgm('plains');
        showHint('踏出熏蒸門：濕熱土腥與發酵甜味撲面而來，腳下菌毯略微回彈，孢子霧漸濃', 4800);
      } else if (newZone === 'plaza' && lastOutside) {
        lastOutside = false;
        switchZoneBgm('town');
        showHint('回到無菌圈廣場：空氣立刻乾燥微涼、四周近乎無聲', 4200);
      }
      lastZoneKey = newZone;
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

    // Drifting luminous spore motes
    for (let i = 0; i < sporeCount; i++) {
      const ph = sporePhase[i];
      sporePos[i * 3] += Math.sin(elapsed * 0.45 + ph) * 0.28 * dt;
      sporePos[i * 3 + 1] += Math.cos(elapsed * 0.6 + ph) * 0.14 * dt;
      sporePos[i * 3 + 2] += Math.sin(elapsed * 0.3 + ph * 1.7) * 0.18 * dt;
      if (sporePos[i * 3 + 1] < 0.25) sporePos[i * 3 + 1] = 7.2;
      if (sporePos[i * 3 + 1] > 7.8) sporePos[i * 3 + 1] = 0.4;
    }
    sporeGeo.attributes.position.needsUpdate = true;

    // 5) HUD update
    const zInfo = SPEC.zones[newZone];
    const zoneEl = $('hud-zone');
    zoneEl.textContent = zInfo.name;
    zoneEl.className = `zone ${zInfo.cls}`;
    const liveTemp = lerp(SPEC.zones.plaza.temp, SPEC.zones.belt.temp, outerMix) + inGateFactor * 4.5;
    const liveHum = Math.round(lerp(SPEC.zones.plaza.hum, SPEC.zones.belt.hum, outerMix) + inGateFactor * 12);
    const hudBaseDensity = lerp(SPEC.zones.plaza.fogDensity, SPEC.zones.belt.fogDensity + deeperBelt * 0.007, outerMix);
    const hudDensity = Math.max(hudBaseDensity, hudBaseDensity + gateSteamDepth * 0.020 + inGateFactor * steamBoost * 0.014);
    const liveVis = Math.max(8, Math.round(1.68 / Math.max(hudDensity, 0.002)));
    $('hud-climate').textContent = `${liveTemp.toFixed(1)}°C／${clamp(liveHum, 28, 96)}%`;
    $('hud-vis').textContent = `${liveVis} m`;
    $('hud-scent').textContent = zInfo.scent;
    const tDesc = skyClock.time;
    $('hud-sky').textContent = `${String(tDesc.hh).padStart(2, '0')}:${String(tDesc.mm).padStart(2, '0')} JST`;
    const humBar = $('hud-hum-bar');
    humBar.style.width = `${clamp(liveHum, 20, 100)}%`;
    humBar.style.background = outerMix > 0.5 ? '#5ce8cf' : '#d6cdb4';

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
    },
    get zone() { return zoneAt(player.z); },
    get skyReady() { return Boolean(sky); },
  };

  requestAnimationFrame(tick);
}
