// SAO 100 Floors — Floor 005 Overworld browser prototype v0.6 (MIT)
// 卡爾路因無菌圈廣場 → 北熏蒸門 → 三帶螢光菌毯外環 → 遠北遺跡挖掘場與隱藏傳送陣
// Shared Sky (docs/shared/sky) + Shared BGM (docs/shared/audio/bgm-player.js) via relative imports.

import * as THREE from 'three';
import { AincradClock } from '../../shared/sky/sky-core.js';
import { AincradSky, loadStarData, loadPreset } from '../../shared/sky/sky-render.js';
import { BgmCrossfader } from '../../shared/audio/bgm-player.js?v=1';
import {
  loadInventory,
  saveInventory,
  loadCollectedStrains,
  saveCollectedStrains,
  loadBossState,
  loadAudioMuted,
  saveAudioMuted,
  loadPortraitGuideDismissed,
  savePortraitGuideDismissed,
  consumeSpawnFlag,
  loadQuestProgress,
  setQuestFlag as setQuestFlagBase,
  hasQuestFlag,
  markNpcState,
  deriveQuestProgress,
  getQuestStages,
  getCurrentGoalSummary,
  INHIBITOR_ITEM_NAME,
  WILD_STRAIN_ITEM_NAME,
  BUCKLER_ITEM_NAME,
  TOTAL_WILD_STRAINS,
  STRAIN_RESPAWN_SEC,
  STRAIN_GATHER_YIELD,
} from './floor005-state.js';
import { initSaoUi } from './sao-ui.js';
import { createZoneBanner } from './floor005-zone-banner.js?v=1';
import { createFloor005Sfx } from './floor005-sfx.js';
import {
  startOutgoingTeleport,
  runArrivalTeleport,
  clearArrivalGuardIfIdle,
  isTeleportTransitionActive,
  playTeleportSfx,
  previewTeleportFx,
} from './teleport-fx.js';
import {
  lerp,
  clamp,
  smooth,
  TELEPORT_CIRCLE_SPEC,
  makeTexture,
  limeWallTexture,
  dampRuinGroundTexture,
  flagstoneTexture,
  myceliumGlowPatchTexture,
  ruinStoneTexture,
  cavernRockTexture,
  softRadialTexture,
  teleportCircleTexture,
  teleportPillarTexture,
  buildTeleportCircle,
  buildMushroomKit,
  createWildStrainSpot,
  setupRoomEnvironment,
  createPostFxPipeline,
  scaleBoxUVsToMeters,
  myceliumPatchAlphaTexture,
  createPbrTextureBank,
  createPointerLook,
  createJump,
} from './floor005-common.js?v=3';

const SPEC = {
  eyeHeight: 1.62,
  walkSpeed: 4.5,
  runSpeed: 8.2,
  matSlowdown: 0.78, // environment.yaml: move_speed_modifier_on_mat ~ -25%
  plazaRadius: 32,
  gateSouthZ: -30.5,
  gateNorthZ: -41.5,
  gateHalfW: 3.6,
  beltMinZ: -435,
  beltHalfW: 58,
  excavation: {
    minX: 29,
    maxX: 57,
    minZ: -424,
    maxZ: -381,
  },
  westExcavation: {
    minX: -54,
    maxX: -30,
    minZ: -264,
    maxZ: -230,
  },
  teleportCircle: TELEPORT_CIRCLE_SPEC,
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
      vis: 23,
      scent: '濕熱土腥與發酵麥糊甜味',
      fogColor: 0x1b3d42, // matches docs/shared/sky/presets/floor-005.json
      fogDensity: 0.033,
    },
    excavation: {
      name: '遺跡挖掘場',
      cls: 'excavation',
      temp: 18.2,
      hum: 82,
      vis: 26,
      scent: '碎石粉塵、潮濕木料與微弱孢子',
      fogColor: 0x1e3c40,
      fogDensity: 0.031,
    },
    excavationWest: {
      name: '西側遺跡挖掘區',
      cls: 'excavation',
      temp: 17.8,
      hum: 84,
      vis: 24,
      scent: '碎石粉塵、潮濕木樁與冷孢子氣息',
      fogColor: 0x1a3840,
      fogDensity: 0.033,
    },
  },
};

// Deterministic PRNG for consistent overworld ruin / mycelium layout
let seed = 5005;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

// ─── Overworld-Specific Procedural Canvas Textures ───────────────────────────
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


function signTexture(title, subtitle, bg = '#10191b', fg = '#fffdf4', accent = '#ecd69b', opts = {}) {
  const {
    keySign = true,
    outline = '#060a0c',
    glowColor = null,
    bgBottom = null,
  } = opts;
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 320;
  const g = c.getContext('2d');

  // Deep slate-enamel backing gradient for strong contrast against bright limestone walls
  const grad = g.createLinearGradient(0, 0, 0, 320);
  grad.addColorStop(0, bg);
  grad.addColorStop(1, bgBottom || (keySign ? '#091012' : '#181f1f'));
  g.fillStyle = grad;
  g.fillRect(0, 0, 1024, 320);

  // Outer brass/sterile border & recessed inner hairline
  g.strokeStyle = accent;
  g.lineWidth = keySign ? 10 : 7;
  g.strokeRect(16, 16, 992, 288);
  g.save();
  g.globalAlpha = keySign ? 0.55 : 0.35;
  g.lineWidth = 3;
  g.strokeRect(30, 30, 964, 260);
  g.restore();

  // Architectural corner brackets matching Karlruin limestone-and-brass craft
  if (keySign) {
    g.fillStyle = accent;
    for (const [cx, cy] of [[24, 24], [984, 24], [24, 280], [984, 280]]) {
      g.fillRect(cx, cy, 16, 16);
    }
  }

  // Main title: auto-fitted bold stroke + subtle glow + high-contrast fill
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let titleSize = keySign ? 108 : 88;
  const titleFont = (sz) => `700 ${sz}px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif`;
  g.font = titleFont(titleSize);
  const measuredTitle = g.measureText(title).width;
  if (measuredTitle > 900) {
    titleSize = Math.max(58, Math.floor((titleSize * 900) / measuredTitle));
    g.font = titleFont(titleSize);
  }
  g.lineJoin = 'round';
  g.miterLimit = 2;
  g.lineWidth = keySign ? 12 : 8;
  g.strokeStyle = outline;
  g.strokeText(title, 512, 130);

  g.save();
  if (keySign) {
    g.shadowColor = glowColor || accent;
    g.shadowBlur = 16;
  }
  g.fillStyle = fg;
  g.fillText(title, 512, 130);
  g.restore();

  // Crisp subtitle with dark outline so it survives distance fog & portrait downscaling
  let subSize = keySign ? 38 : 34;
  const subFont = (sz) => `600 ${sz}px ui-monospace, Menlo, monospace`;
  g.font = subFont(subSize);
  const measuredSub = g.measureText(subtitle).width;
  if (measuredSub > 890) {
    subSize = Math.max(24, Math.floor((subSize * 890) / measuredSub));
    g.font = subFont(subSize);
  }
  g.lineWidth = keySign ? 6 : 4;
  g.strokeStyle = outline;
  g.strokeText(subtitle, 512, 236);
  g.fillStyle = accent;
  g.fillText(subtitle, 512, 236);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}


function wayfindingSteleTexture(header, entries) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 448;
  const g = c.getContext('2d');

  // Carved dark-slate tablet inset with warm brass linework
  const grad = g.createLinearGradient(0, 0, 0, 448);
  grad.addColorStop(0, '#142022');
  grad.addColorStop(1, '#0b1214');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 448);

  // Subtle carved limestone/slate mottling
  g.fillStyle = 'rgba(255, 248, 228, 0.028)';
  for (let i = 0; i < 48; i++) {
    const px = ((i * 97) % 480) + 16;
    const py = ((i * 61) % 416) + 16;
    g.fillRect(px, py, 24 + (i % 5) * 8, 2);
  }

  // Recessed double brass border
  g.strokeStyle = '#d4bc84';
  g.lineWidth = 7;
  g.strokeRect(14, 14, 484, 420);
  g.strokeStyle = 'rgba(212, 188, 132, 0.42)';
  g.lineWidth = 2;
  g.strokeRect(26, 26, 460, 396);

  // Header engraved caption
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '600 22px "Noto Sans TC", "PingFang TC", ui-monospace, sans-serif';
  g.fillStyle = '#cbb47e';
  g.fillText(header, 256, 62);

  g.strokeStyle = 'rgba(212, 188, 132, 0.55)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(46, 90);
  g.lineTo(466, 90);
  g.stroke();

  // Helper to draw an understated carved compass-chevron glyph (architectural, not a UI sticker)
  function drawEngravedGlyph(cx, cy, dir, color) {
    g.save();
    g.translate(cx, cy);
    if (dir === 'east') g.rotate(Math.PI / 2);
    // Outer engraved diamond medallion
    g.strokeStyle = 'rgba(212, 188, 132, 0.48)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(0, -34);
    g.lineTo(30, 0);
    g.lineTo(0, 34);
    g.lineTo(-30, 0);
    g.closePath();
    g.stroke();
    // Pointed compass needle silhouette pointing in target direction
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, -24);
    g.lineTo(13, 6);
    g.lineTo(0, -2);
    g.lineTo(-13, 6);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(255, 248, 224, 0.45)';
    g.beginPath();
    g.arc(0, 14, 3.5, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  entries.forEach((entry, idx) => {
    const cy = 172 + idx * 156;
    if (idx > 0) {
      g.strokeStyle = 'rgba(212, 188, 132, 0.32)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(46, cy - 78);
      g.lineTo(466, cy - 78);
      g.stroke();
    }
    const accent = entry.accent || '#ecd69b';
    drawEngravedGlyph(86, cy, entry.dir, accent);

    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.font = '700 48px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
    g.lineWidth = 7;
    g.strokeStyle = '#060a0c';
    g.strokeText(entry.title, 138, cy - 16);
    g.fillStyle = '#fffdf4';
    g.fillText(entry.title, 138, cy - 16);

    g.font = '600 22px "Noto Sans TC", ui-monospace, Menlo, sans-serif';
    g.lineWidth = 4;
    g.strokeStyle = '#060a0c';
    g.strokeText(entry.subtitle, 140, cy + 32);
    g.fillStyle = accent;
    g.fillText(entry.subtitle, 140, cy + 32);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}


function windowInteriorTexture(style = 'apothecary') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const g = c.getContext('2d');

  if (style === 'culture') {
    // Sterile Culture Hall interior: cool-teal laboratory depth + warm overhead lamp & vat silhouettes
    const bg = g.createLinearGradient(0, 0, 0, 320);
    bg.addColorStop(0.0, '#182426');
    bg.addColorStop(0.26, '#304442');
    bg.addColorStop(0.62, '#243536');
    bg.addColorStop(1.0, '#121b1d');
    g.fillStyle = bg;
    g.fillRect(0, 0, 256, 320);

    // Warm overhead sterile lab lamp glow
    const lamp = g.createRadialGradient(128, 74, 8, 128, 118, 138);
    lamp.addColorStop(0.0, 'rgba(255, 232, 174, 0.88)');
    lamp.addColorStop(0.45, 'rgba(232, 198, 126, 0.36)');
    lamp.addColorStop(0.82, 'rgba(84, 176, 168, 0.16)');
    lamp.addColorStop(1.0, 'rgba(18, 27, 29, 0)');
    g.fillStyle = lamp;
    g.fillRect(0, 0, 256, 320);

    // Background sterile vat glow & faint cyan core behind main 3D vat
    const vatHalo = g.createRadialGradient(128, 196, 10, 128, 196, 92);
    vatHalo.addColorStop(0.0, 'rgba(130, 236, 214, 0.42)');
    vatHalo.addColorStop(0.6, 'rgba(244, 196, 114, 0.24)');
    vatHalo.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    g.fillStyle = vatHalo;
    g.fillRect(0, 0, 256, 320);

    // Ceiling header shadow & side brass conduit pipe silhouettes
    g.fillStyle = 'rgba(12, 18, 20, 0.72)';
    g.fillRect(0, 0, 256, 26);
    g.fillRect(24, 24, 10, 296);
    g.fillRect(222, 24, 10, 296);
    // Horizontal lab shelf & specimen jars in silhouette
    g.fillStyle = 'rgba(16, 24, 26, 0.78)';
    g.fillRect(14, 136, 228, 10);
    g.fillRect(14, 268, 228, 52);
    for (const [jx, jw, jh, col] of [
      [44, 18, 32, 'rgba(116, 230, 208, 0.55)'],
      [70, 14, 24, 'rgba(250, 206, 126, 0.50)'],
      [182, 16, 28, 'rgba(116, 230, 208, 0.48)'],
      [204, 14, 22, 'rgba(244, 188, 104, 0.46)'],
    ]) {
      g.fillStyle = 'rgba(16, 24, 26, 0.75)';
      g.fillRect(jx, 136 - jh, jw, jh);
      g.fillStyle = col;
      g.fillRect(jx + 3, 136 - jh + 8, jw - 6, jh - 11);
    }
  } else if (style === 'watchtower') {
    // North Fumigation Gate guardhouse interior: deep slate stone + warm amber lantern & steam gauge silhouette
    const bg = g.createLinearGradient(0, 0, 0, 320);
    bg.addColorStop(0.0, '#141c1e');
    bg.addColorStop(0.35, '#2b2824');
    bg.addColorStop(0.75, '#3b2e22');
    bg.addColorStop(1.0, '#161a1c');
    g.fillStyle = bg;
    g.fillRect(0, 0, 256, 320);

    const lantern = g.createRadialGradient(128, 146, 10, 128, 152, 132);
    lantern.addColorStop(0.0, 'rgba(255, 224, 152, 0.94)');
    lantern.addColorStop(0.38, 'rgba(232, 168, 86, 0.54)');
    lantern.addColorStop(0.76, 'rgba(104, 78, 54, 0.22)');
    lantern.addColorStop(1.0, 'rgba(18, 24, 26, 0)');
    g.fillStyle = lantern;
    g.fillRect(0, 0, 256, 320);

    // Subtle arched stone reveal shadow at top & brass pipe/valve silhouette
    g.fillStyle = 'rgba(14, 18, 20, 0.76)';
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(256, 0);
    g.lineTo(256, 56);
    g.quadraticCurveTo(128, 10, 0, 56);
    g.closePath();
    g.fill();

    // Hanging guard lantern chain & body silhouette
    g.fillStyle = 'rgba(24, 20, 18, 0.85)';
    g.fillRect(124, 24, 8, 76);
    g.fillRect(108, 98, 40, 10);
    g.fillRect(114, 162, 28, 8);
    // Side vertical steam pipe & sill shadow
    g.fillRect(36, 40, 12, 280);
    g.fillRect(0, 268, 256, 52);
  } else {
    // Apothecary Titration Hall interior: warm amber hearth/pendant light + bottle shelves & flasks in silhouette
    const bg = g.createLinearGradient(0, 0, 0, 320);
    bg.addColorStop(0.0, '#1e1916');
    bg.addColorStop(0.28, '#4a3522');
    bg.addColorStop(0.68, '#362519');
    bg.addColorStop(1.0, '#181210');
    g.fillStyle = bg;
    g.fillRect(0, 0, 256, 320);

    const glow = g.createRadialGradient(128, 108, 12, 128, 130, 152);
    glow.addColorStop(0.0, 'rgba(255, 236, 178, 0.96)');
    glow.addColorStop(0.36, 'rgba(245, 186, 98, 0.62)');
    glow.addColorStop(0.75, 'rgba(142, 86, 42, 0.24)');
    glow.addColorStop(1.0, 'rgba(22, 16, 14, 0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, 256, 320);

    // Timber ceiling beam + hanging lamp shade silhouette
    g.fillStyle = 'rgba(24, 17, 14, 0.82)';
    g.fillRect(0, 0, 256, 28);
    g.fillRect(125, 24, 6, 46);
    g.beginPath();
    g.moveTo(96, 86);
    g.lineTo(160, 86);
    g.lineTo(146, 68);
    g.lineTo(110, 68);
    g.closePath();
    g.fill();

    // Two apothecary shelf silhouettes with backlit flask & bottle profiles
    g.fillStyle = 'rgba(24, 17, 14, 0.84)';
    g.fillRect(10, 168, 236, 10);
    g.fillRect(10, 252, 236, 12);
    g.fillRect(0, 264, 256, 56);

    const flasks = [
      [34, 168, 18, 34, 'rgba(255, 206, 112, 0.62)'],
      [62, 168, 14, 26, 'rgba(92, 224, 198, 0.55)'],
      [88, 168, 22, 38, 'rgba(255, 186, 96, 0.58)'],
      [158, 168, 16, 30, 'rgba(130, 218, 232, 0.52)'],
      [186, 168, 20, 36, 'rgba(255, 198, 108, 0.60)'],
      [48, 252, 24, 42, 'rgba(242, 174, 88, 0.52)'],
      [118, 252, 28, 46, 'rgba(110, 232, 204, 0.50)'],
      [190, 252, 22, 38, 'rgba(248, 188, 98, 0.52)'],
    ];
    for (const [fx, fy, fw, fh, liq] of flasks) {
      g.fillStyle = 'rgba(24, 17, 14, 0.86)';
      g.fillRect(fx + fw * 0.32, fy - fh, fw * 0.36, fh * 0.36);
      g.beginPath();
      if (typeof g.roundRect === 'function') {
        g.roundRect(fx, fy - fh * 0.68, fw, fh * 0.68, 5);
      } else {
        g.rect(fx, fy - fh * 0.68, fw, fh * 0.68);
      }
      g.fill();
      g.fillStyle = liq;
      g.fillRect(fx + 3, fy - fh * 0.48, fw - 6, fh * 0.42);
    }
  }

  // Subtle dark perimeter vignette for recessed window-reveal depth
  const vig = g.createRadialGradient(128, 160, 72, 128, 160, 190);
  vig.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1.0, 'rgba(8, 12, 14, 0.46)');
  g.fillStyle = vig;
  g.fillRect(0, 0, 256, 320);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}


function npcNameplateTexture(name) {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 96;
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);

  // Chamfered SAO-style ice-cyan nameplate pill
  const pad = 8;
  const cut = 14;
  const x0 = pad, y0 = pad, x1 = c.width - pad, y1 = c.height - pad;
  g.beginPath();
  g.moveTo(x0 + cut, y0);
  g.lineTo(x1, y0);
  g.lineTo(x1, y1 - cut);
  g.lineTo(x1 - cut, y1);
  g.lineTo(x0, y1);
  g.lineTo(x0, y0 + cut);
  g.closePath();
  g.fillStyle = 'rgba(10, 22, 30, 0.84)';
  g.fill();
  g.lineWidth = 3.5;
  g.strokeStyle = 'rgba(92, 232, 207, 0.88)';
  g.stroke();

  g.fillStyle = '#eefaf7';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '600 38px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
  g.fillText(name, c.width / 2, c.height / 2 + 1);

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


export async function startWorld() {
  const $ = (id) => document.getElementById(id);
  const canvas = $('world');

  // ─── Staged Loading Gate & Cross-Page Arrival Flag ────────────────────────
  const LINK_START_DONE_KEY = 'sao_f005_linkstart_done';
  const arrivalFlag = consumeSpawnFlag();
  const returningViaTeleport = Boolean(
    arrivalFlag && (arrivalFlag.transition || arrivalFlag.from === 'labyrinth')
  );
  const loadingEl = $('f005-loading');
  const loadingFillEl = $('f005-loading-fill');
  const loadingStageEl = $('f005-loading-stage');
  const loadingPctEl = $('f005-loading-pct');
  let loadingActive = !returningViaTeleport;
  let loginActive = false;
  let loginDone = false;
  let loginSkipped = false;
  let loginAutoSkipped = false;
  let loginSkipReason = null;
  let loginSubmitGesture = false;
  let activePlayerId = '';
  let currentLoadStage = '鋪設菌毯';
  let currentLoadPct = 12;
  const loadStageHistory = [];

  const yieldToPaint = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));

  function setLoadStage(pct, stageLabel) {
    currentLoadPct = pct;
    currentLoadStage = stageLabel;
    const prev = loadStageHistory[loadStageHistory.length - 1];
    if (!prev || prev.label !== stageLabel) {
      loadStageHistory.push({ pct, label: stageLabel, t: Math.round(performance.now()) });
    } else {
      prev.pct = pct;
    }
    if (loadingFillEl) loadingFillEl.style.width = `${pct}%`;
    if (loadingStageEl) loadingStageEl.textContent = stageLabel;
    if (loadingPctEl) loadingPctEl.textContent = `${pct}%`;
  }

  function dismissLoadingOverlay(immediate = false) {
    loadingActive = false;
    document.body.classList.remove('f005-loading');
    if (!loadingEl) return;
    if (immediate) {
      loadingEl.remove();
      return;
    }
    loadingEl.classList.add('fading');
    setTimeout(() => {
      if (loadingEl.parentNode) loadingEl.remove();
    }, 380);
  }

  setLoadStage(18, '鋪設菌毯');
  if (!returningViaTeleport) await yieldToPaint();

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.28;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SPEC.zones.plaza.fogColor);
  scene.fog = new THREE.FogExp2(SPEC.zones.plaza.fogColor, SPEC.zones.plaza.fogDensity);
  setupRoomEnvironment(renderer, scene, 0.32);
  const pbr = createPbrTextureBank(renderer, 'floor-005:world');
  const matPatchAlphaTex = myceliumPatchAlphaTexture();
  const MOSS_OFFSETS = [[0.0, 0.0], [0.37, 0.19], [0.63, 0.41], [0.18, 0.73]];

  const computeFov = (aspect) => (aspect >= 1 ? 68 : clamp(68 + (1 - aspect) * 22, 68, 80));
  const camera = new THREE.PerspectiveCamera(68, 1, 0.25, 6500);
  camera.rotation.order = 'YXZ';

  let postFx = null;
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
    if (postFx) {
      postFx.resize(w, h, dpr);
    }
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
  const hemiLight = new THREE.HemisphereLight(0x2a6a72, 0x16333a, 1.0);
  scene.add(hemiLight);

  const DIR_LIGHT_OFFSET = { x: 45, y: 95, z: 35 };
  const dirLight = new THREE.DirectionalLight(0x458b94, 0.40);
  dirLight.position.set(DIR_LIGHT_OFFSET.x, DIR_LIGHT_OFFSET.y, DIR_LIGHT_OFFSET.z);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.left = -36;
  dirLight.shadow.camera.right = 36;
  dirLight.shadow.camera.top = 36;
  dirLight.shadow.camera.bottom = -36;
  dirLight.shadow.camera.near = 10;
  dirLight.shadow.camera.far = 180;
  dirLight.shadow.bias = -0.0005;
  dirLight.shadow.normalBias = 0.04;
  scene.add(dirLight);
  scene.add(dirLight.target);

  // Spatial Sterile Ring Plaza lights (always active, physically confined to the plaza skylight
  // so the plaza stays dry & luminous white even when viewed back through the Fumigation Gate).
  // Balanced with RoomEnvironment IBL so lit white limestone stays below the 0.85 HDR bloom threshold
  // while plazaSun casts crisp soft shadows across the courtyard.
  const plazaSun = new THREE.SpotLight(0xfffaf0, 5.4, 92, 0.82, 0.30, 0.42);
  plazaSun.position.set(16, 34, 14);
  plazaSun.target.position.set(0, 0, -2);
  plazaSun.castShadow = true;
  plazaSun.shadow.mapSize.set(1024, 1024);
  plazaSun.shadow.camera.near = 10;
  plazaSun.shadow.camera.far = 85;
  plazaSun.shadow.bias = -0.0004;
  plazaSun.shadow.normalBias = 0.04;
  scene.add(plazaSun);
  scene.add(plazaSun.target);

  postFx = createPostFxPipeline({
    renderer,
    scene,
    camera,
    pageTag: 'floor-005:world',
    bloomStrength: 0.40,
    bloomRadius: 0.6,
    bloomThreshold: 0.85,
    shadowLights: [dirLight],
    secondaryShadowLights: [plazaSun],
  });

  const plazaFill = new THREE.PointLight(0xfff7e8, 3.0, 42.5, 0.72);
  plazaFill.position.set(0, 15, 0);
  scene.add(plazaFill);

  const plazaNorthFill = new THREE.PointLight(0xfff8ec, 2.8, 28.5, 0.78);
  plazaNorthFill.position.set(0, 11.5, -13.5);
  scene.add(plazaNorthFill);

  const plazaSouthFill = new THREE.PointLight(0xfff6e6, 2.6, 32.0, 0.82);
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
  const sharedSkyPromise = initSharedSky();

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
  pbr.applyToMaterial(limeFloorMat, 'plazaPaving', {
    repeat: [7, 7], // 4x4 stone slabs/tile -> ~2.34m per slab across 65.6m Sterile Ring plaza
    offset: [0.12, 0.08],
    normalScale: [0.85, 0.85],
    roughness: 0.94,
    color: 0xffffff,
    emissive: 0xecf3ff,
    emissiveIntensity: 0.06,
    syncEmissiveMap: true,
  });
  const daisFloorMat = new THREE.MeshStandardMaterial({
    map: limeFloorTex,
    emissive: 0xfff8ec,
    emissiveMap: limeFloorTex,
    emissiveIntensity: 0.22,
    roughness: 0.88,
    metalness: 0.02,
  });
  pbr.applyToMaterial(daisFloorMat, 'plazaPaving', {
    repeat: [1, 1], // ~1.85m per slab across 7.4m Teleport Gate dais
    offset: [0.05, 0.05],
    normalScale: [0.85, 0.85],
    roughness: 0.94,
    color: 0xffffff,
    emissive: 0xecf3ff,
    emissiveIntensity: 0.06,
    syncEmissiveMap: true,
  });
  const limeWallMat = new THREE.MeshStandardMaterial({
    map: limeWallTex,
    emissive: 0xfff8ec,
    emissiveMap: limeWallTex,
    emissiveIntensity: 0.22,
    roughness: 0.86,
    metalness: 0.03,
  });
  pbr.applyToMaterial(limeWallMat, 'plazaPaving', {
    repeat: [3, 2],
    offset: [0.31, 0.17],
    normalScale: [0.45, 0.45],
    roughness: 0.90,
    color: 0xf2ecdd,
    emissive: 0xfff8ec,
    emissiveIntensity: 0.22,
    syncEmissiveMap: true,
  });
  const limeTrimMat = new THREE.MeshStandardMaterial({
    color: 0xcbc5b6,
    emissive: 0xe6e0d0,
    emissiveIntensity: 0.18,
    roughness: 0.78,
  });
  pbr.applyToMaterial(limeTrimMat, 'plazaPaving', {
    repeat: [1, 1],
    offset: [0.55, 0.4],
    normalScale: [0.3, 0.3],
    roughness: 0.82,
    color: 0xd8d2c2,
    emissive: 0xe6e0d0,
    emissiveIntensity: 0.18,
    syncEmissiveMap: true,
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
  pbr.applyToMaterial(gateFloorMat, 'plazaPaving', {
    repeat: [3, 3],
    offset: [0.2, 0.6],
    normalScale: [0.6, 0.6],
    roughness: 0.88,
    color: 0xcfccc2,
    emissive: 0xd8d4c8,
    emissiveIntensity: 0.06,
    syncEmissiveMap: true,
  });
  const gateWallMat = new THREE.MeshStandardMaterial({
    map: limeWallTex,
    emissive: 0xc8c8c0,
    emissiveMap: limeWallTex,
    emissiveIntensity: 0.04,
    roughness: 0.88,
    metalness: 0.04,
  });
  pbr.applyToMaterial(gateWallMat, 'plazaPaving', {
    repeat: [2, 2],
    offset: [0.47, 0.23],
    normalScale: [0.5, 0.5],
    roughness: 0.90,
    color: 0xd6d2c6,
    emissive: 0xc8c8c0,
    emissiveIntensity: 0.04,
    syncEmissiveMap: true,
  });
  const gateTrimMat = new THREE.MeshStandardMaterial({
    color: 0xb8b3a6,
    emissive: 0x9c988d,
    emissiveIntensity: 0.04,
    roughness: 0.80,
  });
  pbr.applyToMaterial(gateTrimMat, 'plazaPaving', {
    repeat: [1, 1],
    offset: [0.7, 0.15],
    normalScale: [0.3, 0.3],
    roughness: 0.84,
    color: 0xc4bfb2,
    emissive: 0x9c988d,
    emissiveIntensity: 0.04,
    syncEmissiveMap: true,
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
  pbr.applyToMaterial(roofSlateMat, 'ruinRock', {
    repeat: [2, 2],
    offset: [0.25, 0.75],
    normalScale: [0.5, 0.5],
    roughness: 0.88,
    color: 0x707a78,
    emissive: 0x2b3130,
    emissiveIntensity: 0.15,
    syncEmissiveMap: true,
  });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xb38e52, metalness: 0.78, roughness: 0.34 });
  const signBackMat = new THREE.MeshStandardMaterial({ color: 0x1a2224, roughness: 0.76, metalness: 0.18 });
  const darkFrameMat = new THREE.MeshStandardMaterial({ color: 0x2a3133, roughness: 0.62, metalness: 0.38 });
  const winGlassMat = new THREE.MeshStandardMaterial({
    color: 0xd8eef0,
    emissive: 0x3b585c,
    emissiveIntensity: 0.08,
    roughness: 0.12,
    metalness: 0.24,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
  });
  const signHoodStripMat = new THREE.MeshStandardMaterial({
    color: 0xfff0cc,
    emissive: 0xffd584,
    emissiveIntensity: 1.12,
    roughness: 0.28,
  });

  // Shared layered window interior textures & materials
  const winInteriorMats = {
    culture: (() => {
      const tex = windowInteriorTexture('culture');
      return new THREE.MeshStandardMaterial({
        map: tex,
        emissive: 0xffe8c2,
        emissiveMap: tex,
        emissiveIntensity: 0.92,
        roughness: 0.72,
        metalness: 0.05,
      });
    })(),
    apothecary: (() => {
      const tex = windowInteriorTexture('apothecary');
      return new THREE.MeshStandardMaterial({
        map: tex,
        emissive: 0xffdea0,
        emissiveMap: tex,
        emissiveIntensity: 0.96,
        roughness: 0.74,
        metalness: 0.04,
      });
    })(),
    watchtower: (() => {
      const tex = windowInteriorTexture('watchtower');
      return new THREE.MeshStandardMaterial({
        map: tex,
        emissive: 0xffd690,
        emissiveMap: tex,
        emissiveIntensity: 0.88,
        roughness: 0.78,
        metalness: 0.05,
      });
    })(),
  };

  // Architectural mounted sign plaque (preserves original face dimensions; adds slate backing, brass trim & controlled emissive contrast)
  function createSignPlaque(w, h, tex, opts = {}) {
    const {
      emissiveTint = 0xfff8e6,
      emissiveIntensity = 0.90,
      brassTrim = true,
      hood = false,
    } = opts;
    const g = new THREE.Group();

    const backing = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, h + 0.18, 0.12), signBackMat);
    backing.position.z = -0.06;
    backing.castShadow = true;
    backing.receiveShadow = true;
    g.add(backing);

    if (brassTrim) {
      for (const sy of [-1, 1]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.06, 0.15), brassMat);
        bar.position.set(0, sy * (h * 0.5 + 0.085), -0.055);
        g.add(bar);
      }
      for (const sx of [-1, 1]) {
        const sideBar = new THREE.Mesh(new THREE.BoxGeometry(0.055, h + 0.14, 0.14), brassMat);
        sideBar.position.set(sx * (w * 0.5 + 0.085), 0, -0.055);
        g.add(sideBar);
      }
    }

    if (hood) {
      // Subtle architectural brass lamp hood framing major landmark signs from afar
      const hoodPlate = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.06, 0.34), darkFrameMat);
      hoodPlate.position.set(0, h * 0.5 + 0.15, 0.06);
      hoodPlate.rotation.x = 0.14;
      g.add(hoodPlate);
      const hoodStrip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.024, 0.06), signHoodStripMat);
      hoodStrip.position.set(0, h * 0.5 + 0.115, 0.12);
      g.add(hoodStrip);
      for (const bx of [-w * 0.32, w * 0.32]) {
        const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.08, 0.26), brassMat);
        bracket.position.set(bx, h * 0.5 + 0.12, 0.04);
        g.add(bracket);
      }
    }

    const faceMat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: new THREE.Color(emissiveTint),
      emissiveMap: tex,
      emissiveIntensity,
      roughness: 0.62,
      metalness: 0.06,
    });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), faceMat);
    face.position.z = 0.008;
    g.add(face);
    return g;
  }

  // Architectural 3D layered window (stone surround, recessed interior depth, mullions & glass pane)
  function buildLayeredWindow(opts) {
    const {
      w,
      h,
      style = 'apothecary',
      surroundMat = limeTrimMat,
      mullionMat = darkFrameMat,
      depth = 0.26,
      cols = 2,
      rows = 2,
      innerVat = false,
      vatMat = null,
    } = opts;
    const g = new THREE.Group();

    // Dark recessed outer box backing so window reveals stay crisp at grazing angles
    const recessBox = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, h + 0.04, 0.04), signBackMat);
    recessBox.position.z = 0.02;
    g.add(recessBox);

    // Layered procedural interior plane (warm light gradient + interior room silhouettes)
    const interior = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.12, h - 0.12), winInteriorMats[style] || winInteriorMats.apothecary);
    interior.position.z = 0.048;
    g.add(interior);

    // Optional recessed 3D glowing culture vat silhouette inside Culture Hall viewing bays
    if (innerVat && vatMat) {
      const vatGroup = new THREE.Group();
      vatGroup.position.set(0, -0.06, 0.145);
      const vatCore = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, h * 0.68, 12), vatMat);
      vatCore.scale.z = 0.52;
      vatGroup.add(vatCore);
      for (const cy of [-h * 0.35, h * 0.35]) {
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.10, 12), brassMat);
        cap.scale.z = 0.56;
        cap.position.y = cy;
        vatGroup.add(cap);
      }
      // Flanking silhouette conduit pipe inside the bay
      const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, h * 0.86, 8), darkFrameMat);
      conduit.position.set(w * 0.28, 0, -0.02);
      vatGroup.add(conduit);
      g.add(vatGroup);
    }

    // Subtle reflective glass pane in front of recessed interior
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.10, h - 0.10), winGlassMat);
    glass.position.z = depth - 0.045;
    g.add(glass);

    // Inner dark bronze casement frame & mullions
    const mZ = depth - 0.025;
    const barT = 0.07;
    const barD = 0.06;
    for (const sy of [-1, 1]) {
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(w, barT, barD), mullionMat);
      hBar.position.set(0, sy * (h * 0.5 - barT * 0.5), mZ);
      g.add(hBar);
    }
    for (const sx of [-1, 1]) {
      const vBar = new THREE.Mesh(new THREE.BoxGeometry(barT, h, barD), mullionMat);
      vBar.position.set(sx * (w * 0.5 - barT * 0.5), 0, mZ);
      g.add(vBar);
    }
    for (let c = 1; c < cols; c++) {
      const mx = -w * 0.5 + (w * c) / cols;
      const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.055, h - barT, 0.05), mullionMat);
      mullionV.position.set(mx, 0, mZ);
      g.add(mullionV);
    }
    for (let r = 1; r < rows; r++) {
      // Place transom slightly above mid-height for classic guild window proportions
      const frac = rows === 2 ? 0.62 : r / rows;
      const my = -h * 0.5 + h * frac;
      const mullionH = new THREE.Mesh(new THREE.BoxGeometry(w - barT, 0.055, 0.05), mullionMat);
      mullionH.position.set(0, my, mZ);
      g.add(mullionH);
    }

    // Carved limestone architectural surround: jamb pilasters, projecting sill & lintel cap
    const jambW = 0.15;
    for (const sx of [-1, 1]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(jambW, h + 0.08, depth + 0.04), surroundMat);
      jamb.position.set(sx * (w * 0.5 + jambW * 0.5 - 0.01), 0, (depth + 0.04) * 0.5);
      jamb.castShadow = true;
      jamb.receiveShadow = true;
      g.add(jamb);
    }
    const sill = new THREE.Mesh(new THREE.BoxGeometry(w + jambW * 2 + 0.14, 0.15, depth + 0.12), surroundMat);
    sill.position.set(0, -h * 0.5 - 0.07, (depth + 0.12) * 0.5);
    sill.castShadow = true;
    sill.receiveShadow = true;
    g.add(sill);

    const lintel = new THREE.Mesh(new THREE.BoxGeometry(w + jambW * 2 + 0.16, 0.18, depth + 0.10), surroundMat);
    lintel.position.set(0, h * 0.5 + 0.09, (depth + 0.10) * 0.5);
    lintel.castShadow = true;
    lintel.receiveShadow = true;
    g.add(lintel);

    return g;
  }

  // Understated Karlruin limestone-and-brass directional stele (in-world wayfinding marker)
  function buildWayfindingStele(cfg) {
    const { x, z, rotationY = 0, scale = 1.0, header, entries, pointers = [] } = cfg;
    const g = new THREE.Group();
    g.position.set(x, 0.08, z);
    g.rotation.y = rotationY;
    g.scale.setScalar(scale);

    // Stepped limestone plinth
    const plinthLower = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.16, 0.58), limeTrimMat);
    plinthLower.position.y = 0.08;
    plinthLower.castShadow = true;
    plinthLower.receiveShadow = true;
    g.add(plinthLower);

    const plinthUpper = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.14, 0.46), limeTrimMat);
    plinthUpper.position.y = 0.23;
    plinthUpper.castShadow = true;
    plinthUpper.receiveShadow = true;
    g.add(plinthUpper);

    // Main carved limestone stele body
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.44, 0.32), limeWallMat);
    shaft.position.y = 1.02;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    g.add(shaft);

    // Molded cornice & low pyramidal stone finial cap
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.12, 0.42), limeTrimMat);
    cornice.position.y = 1.78;
    cornice.castShadow = true;
    cornice.receiveShadow = true;
    g.add(cornice);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.44, 0.20, 4), limeTrimMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.y = 1.94;
    cap.castShadow = true;
    g.add(cap);

    const finialCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.10, 12), brassMat);
    finialCollar.position.y = 2.07;
    g.add(finialCollar);
    const finialOrb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), brassMat);
    finialOrb.position.y = 2.15;
    g.add(finialOrb);

    // Subtle warm brass accent strip tucked under cornice
    const capGlow = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.025, 0.03), signHoodStripMat);
    capGlow.position.set(0, 1.71, 0.17);
    g.add(capGlow);

    // Recessed dark-slate & brass engraved directory tablet on front face
    const tabletTex = wayfindingSteleTexture(header, entries);
    const tabletBack = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.68, 0.05), signBackMat);
    tabletBack.position.set(0, 1.24, 0.165);
    g.add(tabletBack);

    const tabletMat = new THREE.MeshStandardMaterial({
      map: tabletTex,
      emissive: 0xfff5dc,
      emissiveMap: tabletTex,
      emissiveIntensity: 0.84,
      roughness: 0.64,
      metalness: 0.08,
    });
    const tabletFace = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.64), tabletMat);
    tabletFace.position.set(0, 1.24, 0.194);
    g.add(tabletFace);

    for (const sy of [-1, 1]) {
      const trimH = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.035, 0.065), brassMat);
      trimH.position.set(0, 1.24 + sy * 0.34, 0.17);
      g.add(trimH);
    }

    // Subtle decorative brass inlay on rear face so stele looks finished from behind
    const backInlay = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.02), darkFrameMat);
    backInlay.position.set(0, 1.24, -0.165);
    g.add(backInlay);

    // Forged-brass 3D directional pointer blades aligned in true world directions on the upper finial collar
    for (const worldAngle of pointers) {
      const localYaw = worldAngle - rotationY;
      const bladePivot = new THREE.Group();
      bladePivot.position.set(0, 2.07, 0);
      bladePivot.rotation.y = localYaw;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.042, 0.44), brassMat);
      arm.position.set(0, 0, -0.22);
      bladePivot.add(arm);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.050, 0.14, 4), brassMat);
      tip.rotation.x = -Math.PI / 2;
      tip.position.set(0, 0, -0.50);
      bladePivot.add(tip);
      g.add(bladePivot);
    }

    scene.add(g);
    addCircleCollider(x, z, 0.48 * scale);
    return g;
  }
  const warmLampMat = new THREE.MeshStandardMaterial({
    color: 0xfff0cc,
    emissive: 0xffd480,
    emissiveIntensity: 1.75,
    roughness: 0.22,
  });
  const ruinGroundTex = dampRuinGroundTexture();
  const outerGroundTex = ruinGroundTex.clone();
  outerGroundTex.repeat.set(28, 60);
  outerGroundTex.needsUpdate = true;
  const ruinGroundMat = new THREE.MeshStandardMaterial({
    map: outerGroundTex,
    emissive: 0x8cc8c4,
    emissiveMap: outerGroundTex,
    emissiveIntensity: 0.72,
    roughness: 0.68,
    metalness: 0.06,
  });
  pbr.applyToMaterial(ruinGroundMat, 'outerSoil', {
    repeat: [56, 120], // ~4.3m x 4.3m dark damp soil tile across 240x520m outer ground
    offset: [0.23, 0.11],
    normalScale: [1.10, 1.10],
    roughness: 0.95,
    color: 0x486266,
    emissive: 0x264b4e,
    emissiveIntensity: 0.36,
    syncEmissiveMap: true,
  });
  const ruinWallMat = new THREE.MeshStandardMaterial({ map: ruinStoneTexture(), roughness: 0.92, metalness: 0.05 });
  pbr.applyToMaterial(ruinWallMat, 'ruinRock', {
    repeat: [3, 2],
    offset: [0.15, 0.05],
    normalScale: [1.15, 1.15],
    roughness: 0.96,
    color: 0x90a0a4,
  });

  // ─── 1. Sterile Ring Plaza (無菌圈廣場) ──────────────────────────────────
  setLoadStage(40, '架設培養槽');
  if (!returningViaTeleport) await yieldToPaint();

  // Solid raised limestone plinth (top y = 0.08, 8 cm above outerGround y = 0) prevents mobile Z-fighting.
  const plazaDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(SPEC.plazaRadius + 0.8, SPEC.plazaRadius + 1.0, 0.16, 64),
    limeFloorMat
  );
  plazaDisc.position.y = 0.0;
  plazaDisc.receiveShadow = true;
  scene.add(plazaDisc);

  // Quiet felt-lined walkways inside the Sterile Ring with clean limestone curbs & gate landing transition
  const northWalk = new THREE.Mesh(new THREE.BoxGeometry(5.36, 0.023, 27.6), feltMat);
  northWalk.position.set(0, 0.0795, -14.8);
  northWalk.receiveShadow = true;
  scene.add(northWalk);

  for (const side of [-1, 1]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.027, 24.0), limeTrimMat);
    curb.position.set(side * 2.8, 0.0815, -16.6);
    curb.receiveShadow = true;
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
  pbr.applyToMaterial(plazaThresholdMat, 'plazaPaving', {
    repeat: [2, 1],
    offset: [0.15, 0.85],
    normalScale: [0.5, 0.5],
    roughness: 0.88,
    color: 0xdedad0,
    emissive: 0xebe6da,
    emissiveIntensity: 0.16,
    syncEmissiveMap: true,
  });
  const southGateThreshold = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.027, 0.90), plazaThresholdMat);
  southGateThreshold.position.set(0, 0.0815, -29.05);
  southGateThreshold.receiveShadow = true;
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
  eastWalk.receiveShadow = true;
  scene.add(eastWalk);

  for (const ez of [-5.8, -2.2]) {
    const eCurb = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.027, 0.20), limeTrimMat);
    eCurb.position.set(10.22, 0.0815, ez);
    eCurb.receiveShadow = true;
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
    wall.castShadow = true;
    wall.receiveShadow = true;
    scene.add(wall);

    // Capstone & buttress pilaster every second segment
    const cap = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.1, 0.45, 1.75), limeTrimMat);
    cap.position.set(Math.sin(am) * SPEC.plazaRadius, 6.35, Math.cos(am) * SPEC.plazaRadius);
    cap.rotation.y = am;
    cap.castShadow = true;
    scene.add(cap);

    if (i % 2 === 0) {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(1.1, 6.6, 1.9), limeTrimMat);
      pilaster.position.set(Math.sin(a0) * (SPEC.plazaRadius - 0.1), 3.3, Math.cos(a0) * (SPEC.plazaRadius - 0.1));
      pilaster.rotation.y = a0;
      pilaster.castShadow = true;
      pilaster.receiveShadow = true;
      scene.add(pilaster);
    }
  }

  // Sealed South Fumigation Gate facade (visual symmetry matching lore: N/S gates)
  const southGate = new THREE.Group();
  southGate.position.set(0, 0, SPEC.plazaRadius - 0.4);
  const sLintel = new THREE.Mesh(new THREE.BoxGeometry(10.5, 7.6, 2.2), limeWallMat);
  sLintel.position.y = 3.8;
  sLintel.castShadow = true;
  sLintel.receiveShadow = true;
  southGate.add(sLintel);
  const sDoor = new THREE.Mesh(new THREE.BoxGeometry(5.2, 4.8, 2.4), new THREE.MeshStandardMaterial({ color: 0x6f6a60, roughness: 0.85 }));
  sDoor.position.y = 2.4;
  sDoor.castShadow = true;
  sDoor.receiveShadow = true;
  southGate.add(sDoor);
  const sSign = createSignPlaque(
    4.4,
    1.25,
    signTexture('南熏蒸門（檢修中）', 'SOUTH FUMIGATION GATE', '#1d2424', '#dcd6c6', '#a89c7c', { keySign: false }),
    { emissiveTint: 0xe6dfd0, emissiveIntensity: 0.50, brassTrim: false }
  );
  sSign.position.set(0, 5.9, -1.22);
  sSign.rotation.y = Math.PI;
  southGate.add(sSign);
  scene.add(southGate);

  // Transfer Gate (轉移門) at origin (0, 0)
  const gateGroup = new THREE.Group();
  const dais1 = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 5.3, 0.35, 32), limeTrimMat);
  dais1.position.y = 0.175;
  dais1.castShadow = true;
  dais1.receiveShadow = true;
  gateGroup.add(dais1);
  const dais2 = new THREE.Mesh(
    new THREE.CylinderGeometry(3.7, 4.0, 0.25, 32),
    [limeTrimMat, daisFloorMat, limeTrimMat]
  );
  dais2.position.y = 0.47;
  dais2.castShadow = true;
  dais2.receiveShadow = true;
  gateGroup.add(dais2);
  for (const sx of [-3.1, 3.1]) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.95, 5.8, 0.95), limeWallMat);
    pylon.position.set(sx, 3.3, 0);
    pylon.castShadow = true;
    pylon.receiveShadow = true;
    gateGroup.add(pylon);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 5.2, 1.15), brassMat);
    fin.position.set(sx, 3.3, 0);
    fin.castShadow = true;
    gateGroup.add(fin);
    addCircleCollider(sx, 0, 0.72);
  }
  const gateBeam = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.7, 1.15), limeTrimMat);
  gateBeam.position.set(0, 6.25, 0);
  gateBeam.castShadow = true;
  gateBeam.receiveShadow = true;
  gateGroup.add(gateBeam);

  const portalRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.35, 0.14, 12, 48),
    new THREE.MeshStandardMaterial({
      color: 0x9de6f5,
      emissive: 0x5cd8f5,
      emissiveIntensity: 1.55,
      roughness: 0.25,
      metalness: 0.12,
    })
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
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.65, 8.8), roofSlateMat);
    roof.position.y = 6.65;
    roof.castShadow = true;
    g.add(roof);
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 3.2, 10), limeTrimMat);
    chimney.position.set(4.5, 8.1, -1.8);
    chimney.castShadow = true;
    g.add(chimney);

    // Recessed 3D viewing bay windows with stone surrounds, brass mullions & glowing culture vat silhouettes
    const vatMat = new THREE.MeshStandardMaterial({
      color: 0xffe4ad,
      emissive: 0xffc668,
      emissiveIntensity: 1.22,
      roughness: 0.28,
    });
    for (const bx of [-3.6, 0, 3.6]) {
      const bayWin = buildLayeredWindow({
        w: 2.45,
        h: 2.55,
        style: 'culture',
        surroundMat: limeTrimMat,
        mullionMat: darkFrameMat,
        depth: 0.32,
        cols: 2,
        rows: 2,
        innerVat: true,
        vatMat,
      });
      bayWin.position.set(bx, 2.65, 4.10);
      g.add(bayWin);
    }

    // South-facing (+X) laboratory windows so Culture Hall shows warm architectural depth from spawn
    for (const sz of [-1.9, 1.9]) {
      const sideWin = buildLayeredWindow({
        w: 1.85,
        h: 2.20,
        style: 'culture',
        surroundMat: limeTrimMat,
        mullionMat: darkFrameMat,
        depth: 0.24,
        cols: 2,
        rows: 2,
      });
      sideWin.position.set(6.50, 3.15, sz);
      sideWin.rotation.y = Math.PI / 2;
      g.add(sideWin);
    }

    const sign = createSignPlaque(
      5.2,
      1.55,
      signTexture('培養槽大廳', 'CULTURE HALL · STERILE VATS', '#0d1a1c', '#f4fffd', '#7ef2df', {
        keySign: true,
        glowColor: '#5ce8cf',
      }),
      { emissiveTint: 0xeafffb, emissiveIntensity: 0.92, hood: true }
    );
    sign.position.set(0, 5.15, 4.22);
    g.add(sign);

    scene.add(g);
    addBoxCollider(x, z, 9.2, 13.4);
  }
  buildCultureHall(20.5, -10.5);

  // Interactive Culture Vat (可互動培養槽) in front of Culture Hall
  const CULTURE_VAT_POS = { x: 13.4, z: -10.5 };
  const CULTURE_INTERACT_RADIUS = 2.5;
  const CULTURE_DURATION_SEC = 12;
  // Culture feedstock: every batch consumes wild strains as substrate and
  // yields exactly x1 product. Inhibitor (stillmoss) costs x2 per bottle.
  const CULTURE_STRAINS = [
    {
      id: 'stillmoss',
      name: '靜苔',
      product: '培養抑制劑',
      cost: 2,
      desc: '外環北隘口岩縫採集・清除堵塞通道菌毯（原設 12 小時）',
      hex: '#38d49c',
      liquidColor: 0x38d49c,
      emissiveColor: 0x1ea878,
    },
    {
      id: 'glowcup',
      name: '螢盞菌',
      product: '菌燈油',
      cost: 1,
      desc: '螢光菌毯外環採集・穩定冷光照明燃料（原設 4 小時）',
      hex: '#4ef0e0',
      liquidColor: 0x4ef0e0,
      emissiveColor: 0x22d0c4,
    },
    {
      id: 'rustthread',
      name: '鐵鏽絲',
      product: '礦脈探測液',
      cost: 1,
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
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    g.add(plinth);
    const lowerCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.82, 0.18, 24), brassMat);
    lowerCollar.position.y = 0.43;
    lowerCollar.castShadow = true;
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
      strut.castShadow = true;
      g.add(strut);
    }
    const upperCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.77, 0.74, 0.18, 24), brassMat);
    upperCollar.position.y = 2.28;
    upperCollar.castShadow = true;
    g.add(upperCollar);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), brassMat);
    dome.position.y = 2.36;
    dome.castShadow = true;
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
    const vatSignTex = signTexture('培養槽', 'CULTURE VAT · STERILE', '#0d1a1c', '#f4fffd', '#7ef2df', {
      keySign: true,
      glowColor: '#5ce8cf',
    });
    const vatSignMat = new THREE.MeshStandardMaterial({
      map: vatSignTex,
      emissive: 0xeafffb,
      emissiveMap: vatSignTex,
      emissiveIntensity: 0.88,
      roughness: 0.60,
      metalness: 0.08,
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
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 2.4, 4), roofSlateMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 6.75;
    roof.castShadow = true;
    g.add(roof);

    for (const wx of [-3.1, 3.1]) {
      const win = buildLayeredWindow({
        w: 1.75,
        h: 2.05,
        style: 'apothecary',
        surroundMat: limeTrimMat,
        mullionMat: darkFrameMat,
        depth: 0.26,
        cols: 2,
        rows: 2,
      });
      win.position.set(wx, 2.45, 3.60);
      g.add(win);
    }
    // Plaza-facing (-X) apothecary windows for depth when viewed from central courtyard
    for (const sz of [-1.65, 1.65]) {
      const sideWin = buildLayeredWindow({
        w: 1.60,
        h: 1.95,
        style: 'apothecary',
        surroundMat: limeTrimMat,
        mullionMat: darkFrameMat,
        depth: 0.24,
        cols: 2,
        rows: 2,
      });
      sideWin.position.set(-5.40, 2.55, sz);
      sideWin.rotation.y = -Math.PI / 2;
      g.add(sideWin);
    }
    const door = new THREE.Mesh(new THREE.BoxGeometry(2.1, 3.2, 0.2), new THREE.MeshStandardMaterial({ color: 0x5c4c3c, roughness: 0.85 }));
    door.position.set(0, 1.6, 3.62);
    g.add(door);

    const sign = createSignPlaque(
      4.6,
      1.4,
      signTexture('滴定廳', 'TITRATION HALL · APOTHECARY', '#12181b', '#fffcf0', '#ecd495', {
        keySign: true,
        glowColor: '#e8c474',
      }),
      { emissiveTint: 0xfff6e0, emissiveIntensity: 0.86 }
    );
    sign.position.set(0, 4.55, 3.72);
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
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    g.add(plinth);

    const stele = new THREE.Mesh(new THREE.BoxGeometry(1.42, 4.15, 0.68), grayStone);
    stele.position.y = 2.36;
    stele.castShadow = true;
    stele.receiveShadow = true;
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
    post.castShadow = true;
    scene.add(post);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), warmLampMat);
    bulb.position.set(lx, 3.35, lz);
    scene.add(bulb);
    addCircleCollider(lx, lz, 0.38);
  }

  // Understated Sterile Ring Limestone-and-Brass Wayfinding Steles (spawn forecourt & walkway junction)
  // Spawn forecourt stele: placed east of central sightline so it reads clearly in portrait FOV without obstructing Transfer Gate
  buildWayfindingStele({
    x: 2.15,
    z: 5.8,
    rotationY: -0.26,
    scale: 1.0,
    header: '無菌圈導引 · STERILE RING',
    entries: [
      { dir: 'north', title: '北熏蒸門', subtitle: 'NORTH GATE · 直行往外環', accent: '#f0d796' },
      { dir: 'east', title: '培養槽大廳', subtitle: 'CULTURE HALL · 東側步道', accent: '#7ef2df' },
    ],
    // Forged-brass upper directional pointers aligned to true North (-Z) and East-Northeast (Culture Hall)
    pointers: [0, -Math.PI * 0.32],
  });

  // Walkway junction stele where northWalk branches into eastWalk toward Culture Hall
  buildWayfindingStele({
    x: 3.55,
    z: -6.55,
    rotationY: -0.28,
    scale: 0.88,
    header: '步道指標 · PLAZA JUNCTION',
    entries: [
      { dir: 'north', title: '北熏蒸門', subtitle: 'NORTH GATE · 正北直行', accent: '#f0d796' },
      { dir: 'east', title: '培養槽大廳', subtitle: 'CULTURE HALL · 右轉東行', accent: '#7ef2df' },
    ],
    pointers: [0, -Math.PI * 0.43],
  });

  // ─── Overworld NPCs (主世界四名駐場 NPC) ──────────────────────────────────
  const NPC_INTERACT_RADIUS = 2.2;
  const NPC_GLB_TIMEOUT_MS = 15000;
  const NPC_NAMEPLATE_GAP_M = 0.34;
  // Nameplates fade out between these distances and hide beyond the far one,
  // so distant plates never float over fog/walls (2026-12-25 playtest fix).
  const NPC_NAMEPLATE_FADE_START_M = 24;
  const NPC_NAMEPLATE_HIDE_M = 28;
  const NPC_SPECS = [
    {
      id: 'nell',
      name: '涅爾・培特',
      shortName: '涅爾',
      role: '培養槽大廳管理員',
      modelUrl: '../../shared/models/npcs/npc_female_blacksmith_lisbeth.glb',
      modelRole: 'npc_female',
      targetHeight: 1.62,
      x: 11.2,
      z: -7.6,
      scale: 0.92,
      phase: 0.0,
      skinColor: 0xe6c3a4,
      hairColor: 0x3b261a,
      torsoColor: 0xe8f2f0,
      accentColor: 0x86d6cc,
      legColor: 0x3f4c54,
      bootColor: 0x2c2e30,
      torsoWidthScale: 0.96,
      torsoTiltX: 0,
    },
    {
      id: 'viola',
      name: '維奧拉・菲爾',
      shortName: '維奧拉',
      role: '藥劑師公會會長／滴定廳主持',
      // Reselected 2026-12-25: potion_crystal_merchant's face is male — wrong
      // for Viola. classic is the most natural mature female face in the
      // shared set; apron + satchel bottles read as apothecary guild master.
      modelUrl: '../../shared/models/npcs/npc_female_blacksmith_classic.glb',
      modelRole: 'npc_female',
      targetHeight: 1.68,
      // Stood 0.6 m off the Titration Hall collider edge — body/nameplate
      // visually clipped into the wall/window frame. Pulled ~1.5 m SW into
      // open plaza ground (playtest fix, v0.10).
      x: 12.3,
      z: 9.8,
      scale: 1.0,
      phase: 1.55,
      skinColor: 0xe4c2a8,
      hairColor: 0x9aa2a8,
      torsoColor: 0x462866,
      accentColor: 0xcab07a,
      legColor: 0x351d4d,
      bootColor: 0x261d2c,
      torsoWidthScale: 0.95,
      torsoTiltX: 0,
    },
    {
      id: 'hagen',
      name: '哈根・石鎬',
      shortName: '哈根',
      role: '挖掘者公會工頭',
      // Reselected 2026-12-25: assault_light_knight reads ~25 with half-lidded
      // eyes. kob_shield_guard's white hair + stern, well-defined face is the
      // closest age read to a 52-year-old foreman (armor is KoB-styled — a
      // face-first tradeoff, see npc-model-catalog).
      modelUrl: '../../shared/models/npcs/npc_kob_shield_guard.glb',
      modelRole: 'npc_blacksmith',
      targetHeight: 1.78,
      x: 5.5,
      z: 17.5,
      scale: 1.04,
      phase: 3.15,
      skinColor: 0xd9ae89,
      hairColor: 0xc7ccd0,
      torsoColor: 0xb88b44,
      accentColor: 0x4f3823,
      legColor: 0x5c4731,
      bootColor: 0x332418,
      torsoWidthScale: 1.25,
      torsoTiltX: 0,
    },
    {
      id: 'olaf',
      name: '歐拉夫',
      shortName: '歐拉夫',
      role: '碑守／茶攤',
      // Reselected 2026-12-25: intel_ranger is a female model — wrong for
      // Olaf. town_gate_guard has the most natural friendly male face in the
      // shared set; its satchel reads as the ledger bag. (No elderly/bearded
      // male model exists in the shared set — age read ~30 is an asset cap.)
      modelUrl: '../../shared/models/npcs/npc_town_gate_guard.glb',
      modelRole: 'npc_male',
      targetHeight: 1.70,
      x: -19.0,
      z: -2.6,
      scale: 0.98,
      phase: 4.7,
      skinColor: 0xdcb492,
      hairColor: 0xd2d6d8,
      torsoColor: 0x6c4f3a,
      accentColor: 0x4a3729,
      legColor: 0x4e4238,
      bootColor: 0x2f251e,
      torsoWidthScale: 1.02,
      torsoTiltX: 0.175, // ~10° forward hunch
    },
  ];

  function buildNpcFigure(cfg) {
    const rootGroup = new THREE.Group();
    rootGroup.position.set(cfg.x, 0.08, cfg.z);

    const bodyGroup = new THREE.Group();
    const baseYaw = Math.atan2(-cfg.x, -cfg.z);
    bodyGroup.rotation.y = baseYaw;
    rootGroup.add(bodyGroup);

    // Geometric procedural body kept as immediate placeholder & offline/404 fallback
    const fallbackGroup = new THREE.Group();
    fallbackGroup.scale.setScalar(cfg.scale || 1.0);
    bodyGroup.add(fallbackGroup);

    const skinMat = new THREE.MeshStandardMaterial({ color: cfg.skinColor, roughness: 0.78, metalness: 0.02 });
    const hairMat = new THREE.MeshStandardMaterial({ color: cfg.hairColor, roughness: 0.85, metalness: 0.04 });
    const torsoMat = new THREE.MeshStandardMaterial({ color: cfg.torsoColor, roughness: 0.82, metalness: 0.04 });
    const accentMat = new THREE.MeshStandardMaterial({ color: cfg.accentColor, roughness: 0.76, metalness: 0.08 });
    const legMat = new THREE.MeshStandardMaterial({ color: cfg.legColor, roughness: 0.86, metalness: 0.03 });
    const bootMat = new THREE.MeshStandardMaterial({ color: cfg.bootColor, roughness: 0.88, metalness: 0.06 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1b2024, roughness: 0.5 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c5838, roughness: 0.86 });
    const darkIronMat = new THREE.MeshStandardMaterial({ color: 0x4b5358, roughness: 0.45, metalness: 0.65 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xbec9cc, roughness: 0.34, metalness: 0.72 });

    const tw = cfg.torsoWidthScale || 1.0;

    // Legs & Boots
    if (cfg.id === 'viola') {
      // Deep purple long robe skirt over boots
      const robeSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.34, 0.84, 14), legMat);
      robeSkirt.position.y = 0.46;
      robeSkirt.castShadow = true;
      robeSkirt.receiveShadow = true;
      fallbackGroup.add(robeSkirt);
      const robeHem = new THREE.Mesh(new THREE.CylinderGeometry(0.335, 0.35, 0.06, 14), accentMat);
      robeHem.position.y = 0.07;
      fallbackGroup.add(robeHem);
      for (const sx of [-0.09, 0.09]) {
        const boot = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.08, 0.16), bootMat);
        boot.position.set(sx, 0.04, 0.04);
        fallbackGroup.add(boot);
      }
    } else {
      for (const sx of [-0.11 * Math.min(tw, 1.12), 0.11 * Math.min(tw, 1.12)]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.068, 0.74, 10), legMat);
        leg.position.set(sx, 0.43, 0);
        leg.castShadow = true;
        leg.receiveShadow = true;
        fallbackGroup.add(leg);
        const boot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.21), bootMat);
        boot.position.set(sx, 0.06, 0.03);
        boot.castShadow = true;
        fallbackGroup.add(boot);
      }
    }

    // Upper body pivot (allows subtle breathing + Olaf's ~10° forward hunch)
    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, 0.82, 0);
    torsoGroup.rotation.x = cfg.torsoTiltX || 0;
    fallbackGroup.add(torsoGroup);

    const torsoW = 0.40 * tw;
    const torsoH = 0.56;
    const torsoD = 0.24;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(torsoW, torsoH, torsoD), torsoMat);
    torso.position.y = torsoH * 0.5;
    torso.castShadow = true;
    torso.receiveShadow = true;
    torsoGroup.add(torso);

    // Waist belt
    const belt = new THREE.Mesh(new THREE.BoxGeometry(torsoW + 0.03, 0.075, torsoD + 0.03), accentMat);
    belt.position.y = 0.06;
    torsoGroup.add(belt);

    // Neck & Head group (for idle micro head-turns)
    const headGroup = new THREE.Group();
    headGroup.position.set(0, torsoH + 0.19, 0);
    // Counter-pitch slightly for Olaf so his face looks forward despite hunched torso
    headGroup.rotation.x = -(cfg.torsoTiltX || 0) * 0.45;
    torsoGroup.add(headGroup);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.10, 10), skinMat);
    neck.position.y = -0.14;
    headGroup.add(neck);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 14), skinMat);
    head.scale.set(0.95, 1.04, 0.96);
    head.castShadow = true;
    headGroup.add(head);

    for (const ex of [-0.052, 0.052]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 6), eyeMat);
      eye.position.set(ex, 0.015, 0.138);
      headGroup.add(eye);
    }

    // Left & Right Arms (individually posed per NPC)
    const leftArm = new THREE.Group();
    leftArm.position.set(-(torsoW * 0.5 + 0.06), torsoH - 0.06, 0);
    const rightArm = new THREE.Group();
    rightArm.position.set(torsoW * 0.5 + 0.06, torsoH - 0.06, 0);
    torsoGroup.add(leftArm, rightArm);

    const armRadius = cfg.id === 'hagen' ? 0.068 : 0.054;
    const armLen = 0.50;
    for (const armGroup of [leftArm, rightArm]) {
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(armRadius, armRadius * 0.86, armLen, 10), torsoMat);
      sleeve.position.y = -armLen * 0.48;
      sleeve.castShadow = true;
      armGroup.add(sleeve);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(armRadius * 0.88, 10, 8), skinMat);
      hand.position.y = -armLen - 0.01;
      armGroup.add(hand);
    }

    // ─── Per-NPC Distinct Silhouette, Hair & Signature Props ───
    if (cfg.id === 'nell') {
      // Pale-cyan sterile apron & collar trim
      const apron = new THREE.Mesh(new THREE.BoxGeometry(torsoW * 0.78, 0.46, 0.025), accentMat);
      apron.position.set(0, 0.14, torsoD * 0.5 + 0.014);
      torsoGroup.add(apron);
      const collar = new THREE.Mesh(new THREE.BoxGeometry(torsoW * 0.62, 0.07, torsoD + 0.02), accentMat);
      collar.position.set(0, torsoH - 0.02, 0);
      torsoGroup.add(collar);

      // Short dark-brown hair ending above ears
      const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.166, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
      hairCap.position.y = 0.02;
      headGroup.add(hairCap);
      const bangs = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.065, 0.06), hairMat);
      bangs.position.set(0, 0.095, 0.125);
      headGroup.add(bangs);
      const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.09), hairMat);
      backHair.position.set(0, 0.01, -0.11);
      headGroup.add(backHair);

      // Waist string of wooden tags (腰間一串木牌)
      const tagMat = new THREE.MeshStandardMaterial({ color: 0xc29864, roughness: 0.82 });
      const tagGroup = new THREE.Group();
      tagGroup.position.set(-(torsoW * 0.5 + 0.01), 0.04, 0.06);
      for (let t = 0; t < 5; t++) {
        const tag = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.105, 0.012), tagMat);
        const angle = (t - 2) * 0.22;
        tag.position.set(Math.sin(angle) * 0.04, -0.075 - (t % 2) * 0.018, (t - 2) * 0.022);
        tag.rotation.set(0.12 * (t - 2), 0.35 + angle * 0.4, angle * 0.5);
        tagGroup.add(tag);
      }
      torsoGroup.add(tagGroup);

      // Right hand holds a long-handled spatula/scraper (長柄刮匙)
      leftArm.rotation.set(0.12, 0, 0.08);
      rightArm.rotation.set(-0.62, -0.12, -0.14);
      const spatula = new THREE.Group();
      spatula.position.set(0, -armLen - 0.02, 0.02);
      spatula.rotation.set(0.45, 0, -0.18);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.84, 8), woodMat);
      handle.position.y = 0.18;
      spatula.add(handle);
      const bladeNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.14, 8), steelMat);
      bladeNeck.position.y = 0.64;
      spatula.add(bladeNeck);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.17, 0.016), steelMat);
      blade.position.y = 0.78;
      blade.castShadow = true;
      spatula.add(blade);
      rightArm.add(spatula);
    } else if (cfg.id === 'viola') {
      // Deep purple collar/stole trim
      const stole = new THREE.Mesh(new THREE.BoxGeometry(torsoW * 0.88, 0.12, torsoD + 0.04), accentMat);
      stole.position.set(0, torsoH - 0.05, 0);
      torsoGroup.add(stole);

      // Gray hair + low bun at back of head (灰髮低髻)
      const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.166, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
      hairCap.position.y = 0.018;
      headGroup.add(hairCap);
      const lowBun = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), hairMat);
      lowBun.position.set(0, -0.04, -0.175);
      lowBun.castShadow = true;
      headGroup.add(lowBun);
      const hairPin = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.24, 6), accentMat);
      hairPin.rotation.z = Math.PI * 0.42;
      hairPin.position.set(0, -0.03, -0.18);
      headGroup.add(hairPin);

      // Forehead goggles (額頭護目鏡: strap + two circular frames + tinted lenses)
      const goggleStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.036, 18, 1, true), bootMat);
      goggleStrap.position.set(0, 0.095, 0);
      headGroup.add(goggleStrap);
      const goggleFrameMat = new THREE.MeshStandardMaterial({ color: 0xc29e5c, roughness: 0.35, metalness: 0.72 });
      const goggleLensMat = new THREE.MeshStandardMaterial({
        color: 0x62ecd8,
        emissive: 0x2ca898,
        emissiveIntensity: 0.55,
        roughness: 0.18,
        metalness: 0.25,
      });
      for (const gx of [-0.056, 0.056]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.011, 8, 16), goggleFrameMat);
        ring.position.set(gx, 0.102, 0.148);
        headGroup.add(ring);
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.038, 14), goggleLensMat);
        lens.position.set(gx, 0.102, 0.151);
        headGroup.add(lens);
      }

      // Waist small glass vials with colored liquids (腰間掛數支小玻璃瓶)
      const glassMat = new THREE.MeshStandardMaterial({
        color: 0xdff6f4,
        transparent: true,
        opacity: 0.48,
        roughness: 0.12,
        metalness: 0.1,
      });
      const corkMat = new THREE.MeshStandardMaterial({ color: 0x9e744a, roughness: 0.9 });
      const vialColors = [0x38e2a8, 0x56d8f2, 0xe8a84c, 0x9b70f2];
      for (let v = 0; v < vialColors.length; v++) {
        const vx = -0.15 + v * 0.10;
        const vial = new THREE.Group();
        vial.position.set(vx, 0.0, torsoD * 0.5 + 0.045);
        vial.rotation.z = (v - 1.5) * 0.06;
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.125, 10), glassMat);
        vial.add(tube);
        const liqMat = new THREE.MeshStandardMaterial({
          color: vialColors[v],
          emissive: vialColors[v],
          emissiveIntensity: 0.42,
          roughness: 0.25,
        });
        const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.082, 8), liqMat);
        liq.position.y = -0.016;
        vial.add(liq);
        const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.014, 0.024, 8), corkMat);
        cork.position.y = 0.072;
        vial.add(cork);
        torsoGroup.add(vial);
      }

      leftArm.rotation.set(-0.24, 0.18, 0.14);
      rightArm.rotation.set(-0.34, -0.15, -0.12);
    } else if (cfg.id === 'hagen') {
      // Broad shoulder reinforcements & heavy vest straps
      for (const sx of [-1, 1]) {
        const shoulderPad = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, torsoD + 0.04), accentMat);
        shoulderPad.position.set(sx * (torsoW * 0.48), torsoH - 0.03, 0);
        shoulderPad.castShadow = true;
        torsoGroup.add(shoulderPad);
      }
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.13, 0.09), accentMat);
      pouch.position.set(-(torsoW * 0.42), 0.04, torsoD * 0.5 + 0.04);
      torsoGroup.add(pouch);

      // Gray-white rugged hair & bushy eyebrows (灰白眉髮)
      const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.168, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
      hairCap.position.y = 0.025;
      headGroup.add(hairCap);
      const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.11), hairMat);
      backHair.position.set(0, 0.02, -0.105);
      headGroup.add(backHair);
      for (const bx of [-0.056, 0.056]) {
        const brow = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.024, 0.032), hairMat);
        brow.position.set(bx, 0.048, 0.142);
        brow.rotation.z = bx < 0 ? -0.12 : 0.12;
        headGroup.add(brow);
      }
      const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.032, 0.03), hairMat);
      mustache.position.set(0, -0.042, 0.142);
      headGroup.add(mustache);

      // Two-handed pickaxe shouldered on right shoulder (肩扛雙手鶴嘴鎬)
      leftArm.rotation.set(0.10, 0.08, 0.12);
      rightArm.rotation.set(-1.35, -0.12, -0.18);
      const pickaxe = new THREE.Group();
      pickaxe.position.set(0.02, -armLen + 0.04, 0.02);
      pickaxe.rotation.set(0.95, 0.12, 0.06);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 1.38, 8), woodMat);
      shaft.position.y = 0.24;
      shaft.castShadow = true;
      pickaxe.add(shaft);
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.095, 0.09), darkIronMat);
      collar.position.y = 0.88;
      pickaxe.add(collar);
      // Curved pickaxe head via TorusGeometry arc + pointed tips
      const pickArc = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.028, 8, 18, Math.PI * 0.56), darkIronMat);
      pickArc.position.set(0, 0.59, 0);
      pickArc.rotation.z = Math.PI * 0.22;
      pickArc.castShadow = true;
      pickaxe.add(pickArc);
      for (const side of [-1, 1]) {
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.14, 6), darkIronMat);
        tip.position.set(side * 0.29, 0.78, 0);
        tip.rotation.z = side * -1.12;
        pickaxe.add(tip);
      }
      rightArm.add(pickaxe);
    } else if (cfg.id === 'olaf') {
      // Weathered shawl across hunched shoulders
      const shawl = new THREE.Mesh(new THREE.BoxGeometry(torsoW + 0.08, 0.16, torsoD + 0.07), accentMat);
      shawl.position.set(0, torsoH - 0.06, -0.01);
      torsoGroup.add(shawl);

      // Gray-white side/back hair & long tapered beard (灰白長鬍子)
      const hairBand = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.164, 0.11, 14, 1, true, Math.PI * 0.25, Math.PI * 1.5), hairMat);
      hairBand.position.set(0, 0.03, -0.01);
      headGroup.add(hairBand);
      const beard = new THREE.Mesh(new THREE.ConeGeometry(0.115, 0.34, 10), hairMat);
      beard.position.set(0, -0.20, 0.105);
      beard.rotation.x = Math.PI - 0.16;
      beard.castShadow = true;
      headGroup.add(beard);
      const beardUpper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.06), hairMat);
      beardUpper.position.set(0, -0.05, 0.135);
      headGroup.add(beardUpper);

      // Holding a thick application ledger (手持厚申請簿)
      leftArm.rotation.set(-0.78, 0.34, 0.12);
      rightArm.rotation.set(-0.76, -0.34, -0.12);
      const ledger = new THREE.Group();
      ledger.position.set(0, 0.24, torsoD * 0.5 + 0.21);
      ledger.rotation.set(-0.55, 0, 0.04);
      const coverMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.85 });
      const pagesMat = new THREE.MeshStandardMaterial({ color: 0xe8dfc8, roughness: 0.9 });
      const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xb84638, roughness: 0.7 });
      const cover = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.078), coverMat);
      cover.castShadow = true;
      ledger.add(cover);
      const pages = new THREE.Mesh(new THREE.BoxGeometry(0.255, 0.315, 0.064), pagesMat);
      pages.position.set(0.014, 0, 0);
      ledger.add(pages);
      const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.11, 0.012), ribbonMat);
      ribbon.position.set(0.04, -0.20, 0.02);
      ledger.add(ribbon);
      torsoGroup.add(ledger);

      // Short pickaxe leaning beside Olaf against a low tea stool (身旁放短鎬靠放)
      const sideProp = new THREE.Group();
      sideProp.position.set(0.46, 0, -0.18);
      const stool = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.38, 0.30), woodMat);
      stool.position.y = 0.19;
      stool.castShadow = true;
      stool.receiveShadow = true;
      sideProp.add(stool);
      const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.12, 10), darkIronMat);
      kettle.position.set(-0.04, 0.44, 0.02);
      sideProp.add(kettle);
      const shortPick = new THREE.Group();
      shortPick.position.set(0.18, 0.42, 0.05);
      shortPick.rotation.set(0.18, 0.25, 0.26);
      const spShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.020, 0.86, 8), woodMat);
      spShaft.castShadow = true;
      shortPick.add(spShaft);
      const spHead = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.020, 8, 14, Math.PI * 0.56), darkIronMat);
      spHead.position.set(0, 0.22, 0);
      spHead.rotation.z = Math.PI * 0.22;
      shortPick.add(spHead);
      sideProp.add(shortPick);
      rootGroup.add(sideProp);
    }

    // Overhead nameplate Sprite (Canvas texture, Traditional Chinese, y ≈ 2.3)
    // depthTest ON (2026-12-25 correction): the earlier depthTest:false +
    // renderOrder 999 fix made plates visible through buildings from outside
    // the sterile ring — X-ray nameplates. Plates are now occluded normally;
    // the original "Viola's plate clipped by the window frame" issue is
    // solved by her stand position (moved to (12.3, 9.8) in c5eaaf4f) plus
    // the measured-bbox plate height with NPC_NAMEPLATE_GAP_M clearance.
    // Distance fade/hide lives in updateNpcs (NPC_NAMEPLATE_* below).
    const nameMat = new THREE.SpriteMaterial({
      map: npcNameplateTexture(cfg.name),
      transparent: true,
      depthWrite: false,
      depthTest: true,
    });
    const nameSprite = new THREE.Sprite(nameMat);
    nameSprite.position.set(0, 2.30, 0);
    nameSprite.scale.set(1.52, 0.38, 1);
    rootGroup.add(nameSprite);

    scene.add(rootGroup);
    addCircleCollider(cfg.x, cfg.z, 0.45);

    return {
      ...cfg,
      rootGroup,
      bodyGroup,
      fallbackGroup,
      torsoGroup,
      headGroup,
      nameSprite,
      baseYaw,
      currentYaw: baseYaw,
      glbGroup: null,
      glbActive: false,
      glbUpdatePose: null,
      glbMixer: null,
      glbHeadBone: null,
      modelStatus: 'loading',
      measuredHeight: null,
      propsAttached: cfg.id === 'olaf' ? ['tea_stool_short_pick'] : [],
    };
  }

  const npcs = NPC_SPECS.map((cfg) => buildNpcFigure(cfg));

  // Tight posed vertex bounds measurement (bypasses rig-loader's padded 1.25*H frustum culling Box3)
  function measureTightModelBox(rootObj) {
    rootObj.updateMatrixWorld(true);
    const invRoot = new THREE.Matrix4().copy(rootObj.matrixWorld).invert();
    const toLocal = new THREE.Matrix4();
    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    rootObj.traverse((node) => {
      if (!node.isMesh || !node.geometry) return;
      const pos = node.geometry.attributes?.position;
      if (!pos || pos.count === 0) return;
      toLocal.multiplyMatrices(invRoot, node.matrixWorld);
      const step = pos.count > 12000 ? Math.ceil(pos.count / 12000) : 1;
      const useSkinned = Boolean(node.isSkinnedMesh && typeof node.getVertexPosition === 'function');
      for (let i = 0; i < pos.count; i += step) {
        if (useSkinned) {
          node.getVertexPosition(i, v);
        } else {
          v.fromBufferAttribute(pos, i);
        }
        v.applyMatrix4(toLocal);
        box.expandByPoint(v);
      }
    });
    return box;
  }

  const npcPropMats = {
    wood: new THREE.MeshStandardMaterial({ color: 0x7c5838, roughness: 0.86 }),
    darkIron: new THREE.MeshStandardMaterial({ color: 0x4b5358, roughness: 0.45, metalness: 0.65 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xbec9cc, roughness: 0.34, metalness: 0.72 }),
    goggleFrame: new THREE.MeshStandardMaterial({ color: 0xc29e5c, roughness: 0.35, metalness: 0.72 }),
    goggleLens: new THREE.MeshStandardMaterial({
      color: 0x62ecd8,
      emissive: 0x2ca898,
      emissiveIntensity: 0.55,
      roughness: 0.18,
      metalness: 0.25,
    }),
    cover: new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.85 }),
    pages: new THREE.MeshStandardMaterial({ color: 0xe8dfc8, roughness: 0.9 }),
    ribbon: new THREE.MeshStandardMaterial({ color: 0xb84638, roughness: 0.7 }),
  };

  function attachNpcSignatureProps(npc, res, measuredHeight) {
    const H = measuredHeight || npc.targetHeight || 1.68;
    const attached = npc.id === 'olaf' ? ['tea_stool_short_pick'] : [];
    const rightHand = res.rightHandBone || null;
    const leftHand = res.leftHandBone || null;
    const headBone = res.bones?.head || null;

    if (npc.id === 'nell') {
      // Long-handled culture vat spatula (長柄刮匙) held in right hand
      const spatula = new THREE.Group();
      spatula.name = 'prop_nell_spatula';
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.78, 8), npcPropMats.wood);
      handle.position.y = 0.22;
      handle.castShadow = true;
      spatula.add(handle);
      const bladeNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.13, 8), npcPropMats.steel);
      bladeNeck.position.y = 0.65;
      spatula.add(bladeNeck);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.16, 0.015), npcPropMats.steel);
      blade.position.y = 0.78;
      blade.castShadow = true;
      spatula.add(blade);
      if (rightHand) {
        spatula.position.set(-0.04, -0.02, 0.05);
        spatula.rotation.set(0.28, 0.12, -0.26);
        rightHand.add(spatula);
      } else {
        spatula.position.set(-0.34, H * 0.44, 0.10);
        spatula.rotation.set(0.22, 0, -0.10);
        res.group.add(spatula);
      }
      attached.push('spatula');
    } else if (npc.id === 'viola') {
      // Forehead apothecary goggles (額頭護目鏡) perched above the brow line
      const goggles = new THREE.Group();
      goggles.name = 'prop_viola_goggles';
      for (const gx of [-0.046, 0.046]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.009, 8, 16), npcPropMats.goggleFrame);
        ring.position.set(gx, 0, 0);
        goggles.add(ring);
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.030, 14), npcPropMats.goggleLens);
        lens.position.set(gx, 0, 0.004);
        goggles.add(lens);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.012, 0.012), npcPropMats.goggleFrame);
      goggles.add(bridge);
      if (headBone) {
        goggles.position.set(0, 0.14 * H, 0.088 * H);
        goggles.rotation.x = -0.28;
        headBone.add(goggles);
      } else {
        goggles.position.set(0, H * 0.94, 0.14);
        goggles.rotation.x = -0.28;
        res.group.add(goggles);
      }
      attached.push('goggles');
    } else if (npc.id === 'hagen') {
      // Two-handed excavator pickaxe (雙手鶴嘴鎬) carried upright at right side
      const pickaxe = new THREE.Group();
      pickaxe.name = 'prop_hagen_pickaxe';
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 1.38, 8), npcPropMats.wood);
      shaft.position.y = 0.24;
      shaft.castShadow = true;
      pickaxe.add(shaft);
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.092, 0.088), npcPropMats.darkIron);
      collar.position.y = 0.88;
      pickaxe.add(collar);
      const pickArc = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.026, 8, 18, Math.PI * 0.56), npcPropMats.darkIron);
      pickArc.position.set(0, 0.60, 0);
      pickArc.rotation.z = Math.PI * 0.22;
      pickArc.castShadow = true;
      pickaxe.add(pickArc);
      for (const side of [-1, 1]) {
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.135, 6), npcPropMats.darkIron);
        tip.position.set(side * 0.28, 0.78, 0);
        tip.rotation.z = side * -1.12;
        pickaxe.add(tip);
      }
      if (rightHand) {
        pickaxe.position.set(-0.11, -0.06, 0.07);
        pickaxe.rotation.set(0.12, 0.56, -0.36);
        rightHand.add(pickaxe);
      } else {
        pickaxe.position.set(-0.46, H * 0.44, 0.08);
        pickaxe.rotation.set(0.12, 0.45, -0.12);
        res.group.add(pickaxe);
      }
      attached.push('pickaxe');
    } else if (npc.id === 'olaf') {
      // Thick monolith application ledger (厚申請簿) carried in left hand
      const ledger = new THREE.Group();
      ledger.name = 'prop_olaf_ledger';
      const cover = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.30, 0.068), npcPropMats.cover);
      cover.castShadow = true;
      ledger.add(cover);
      const pages = new THREE.Mesh(new THREE.BoxGeometry(0.218, 0.278, 0.056), npcPropMats.pages);
      pages.position.set(0.012, 0, 0);
      ledger.add(pages);
      const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.10, 0.012), npcPropMats.ribbon);
      ribbon.position.set(0.035, -0.18, 0.018);
      ledger.add(ribbon);
      if (leftHand) {
        ledger.position.set(0.05, -0.11, 0.09);
        ledger.rotation.set(-0.20, -0.58, 0.20);
        leftHand.add(ledger);
      } else {
        ledger.position.set(0.32, H * 0.44, 0.10);
        ledger.rotation.set(-0.15, -0.5, 0.08);
        res.group.add(ledger);
      }
      attached.push('ledger');
    }
    return attached;
  }

  function loadWithTimeout(promise, timeoutMs) {
    let timer = null;
    const timeoutPromise = new Promise((resolve) => {
      timer = setTimeout(() => resolve(null), timeoutMs);
    });
    return Promise.race([
      promise.then(
        (val) => { if (timer) clearTimeout(timer); return val; },
        () => { if (timer) clearTimeout(timer); return null; }
      ),
      timeoutPromise,
    ]);
  }

  async function hydrateNpcGlbs() {
    let loadModelFromUrl = null;
    try {
      const mod = await import('../../shared/models/rig-loader.js');
      loadModelFromUrl = mod && typeof mod.loadModelFromUrl === 'function' ? mod.loadModelFromUrl : null;
    } catch {
      loadModelFromUrl = null;
    }
    if (!loadModelFromUrl) {
      for (const npc of npcs) npc.modelStatus = 'fallback';
      return;
    }

    await Promise.allSettled(npcs.map(async (npc) => {
      if (!npc.modelUrl) {
        npc.modelStatus = 'fallback';
        return;
      }
      try {
        const res = await loadWithTimeout(
          loadModelFromUrl(npc.modelUrl, {
            targetHeight: npc.targetHeight,
            role: npc.modelRole,
          }),
          NPC_GLB_TIMEOUT_MS
        );
        if (!res || !res.group) {
          npc.modelStatus = 'fallback';
          return;
        }

        // Apply initial idle pose before measuring tight bounds
        if (typeof res.updatePose === 'function') {
          res.updatePose({ speed: 0, walkPhase: 0, time: npc.phase, combatReady: false });
        }

        const box = measureTightModelBox(res.group);
        let topY = npc.targetHeight || 1.68;
        let measuredH = topY;
        if (!box.isEmpty() && Number.isFinite(box.min.y) && Number.isFinite(box.max.y)) {
          if (Math.abs(box.min.y) < 0.5) {
            res.group.position.y = -box.min.y;
          }
          measuredH = Number((box.max.y - box.min.y).toFixed(3));
          topY = box.max.y + res.group.position.y;
        }

        // Optional native Idle AnimationMixer if a natively-rigged GLB has animations
        let mixer = null;
        if (!res.updatePose && Array.isArray(res.animations) && res.animations.length > 0) {
          const idleClip = res.animations.find((a) => /idle/i.test(a.name)) || res.animations[0];
          if (idleClip) {
            mixer = new THREE.AnimationMixer(res.model || res.group);
            mixer.clipAction(idleClip).play();
            mixer.update(0);
          }
        }

        npc.propsAttached = attachNpcSignatureProps(npc, res, measuredH);

        // Swap fallback procedural figure out for GLB model
        npc.fallbackGroup.visible = false;
        npc.bodyGroup.remove(npc.fallbackGroup);
        npc.bodyGroup.position.y = 0;
        npc.bodyGroup.add(res.group);

        // Recalibrate overhead nameplate height from measured GLB top (depthTest stays ON — plates occlude normally)
        npc.nameSprite.position.y = Number((topY + NPC_NAMEPLATE_GAP_M).toFixed(3));

        npc.glbGroup = res.group;
        npc.glbActive = true;
        npc.glbUpdatePose = typeof res.updatePose === 'function' ? res.updatePose : null;
        npc.glbMixer = mixer;
        npc.glbHeadBone = res.bones?.head || null;
        npc.measuredHeight = measuredH;
        npc.modelStatus = 'glb';
      } catch {
        npc.modelStatus = 'fallback';
      }
    }));
  }

  const npcGlbsSettledPromise = hydrateNpcGlbs();

  // ─── 2. North Fumigation Gate (北熏蒸門) ─────────────────────────────────
  const fGate = new THREE.Group();
  const gateMidZ = (SPEC.gateSouthZ + SPEC.gateNorthZ) * 0.5; // -36
  const gateLen = Math.abs(SPEC.gateNorthZ - SPEC.gateSouthZ); // 11 m

  // Dry-to-damp threshold slab inside the corridor (top y = 0.10: cleanly above plazaDisc 0.08 & outerGround 0.00)
  const gateFloor = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.18, gateLen + 2), gateFloorMat);
  gateFloor.position.set(0, 0.01, gateMidZ);
  gateFloor.receiveShadow = true;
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
  pbr.applyToMaterial(northStepMat, 'plazaPaving', {
    repeat: [2, 1],
    offset: [0.4, 0.5],
    normalScale: [0.7, 0.7],
    roughness: 0.80,
    color: 0xbfc8c6,
    emissive: 0x4c7072,
    emissiveIntensity: 0.38,
    syncEmissiveMap: true,
  });
  const northExitStep = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.12, 1.05), northStepMat);
  northExitStep.position.set(0, 0.020, -43.025);
  northExitStep.receiveShadow = true;
  fGate.add(northExitStep);

  // Twin heavy gate walls & watch towers flanking the corridor
  for (const side of [-1, 1]) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(3.4, 8.6, gateLen + 1.2), gateWallMat);
    tower.position.set(side * 6.0, 4.3, gateMidZ);
    tower.castShadow = true;
    tower.receiveShadow = true;
    fGate.add(tower);
    addBoxCollider(side * 6.0, gateMidZ, 3.4, gateLen + 1.2);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.5, gateLen + 1.5), gateTrimMat);
    trim.position.set(side * 6.0, 8.75, gateMidZ);
    trim.castShadow = true;
    fGate.add(trim);

    // Plaza-facing watchtower observation window with stone frame, mullions & warm guardroom interior
    const towerWin = buildLayeredWindow({
      w: 1.15,
      h: 2.05,
      style: 'watchtower',
      surroundMat: gateTrimMat,
      mullionMat: darkFrameMat,
      depth: 0.24,
      cols: 2,
      rows: 3,
    });
    towerWin.position.set(side * 6.05, 5.45, gateMidZ + (gateLen + 1.2) * 0.5);
    fGate.add(towerWin);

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
  gateRoof.castShadow = true;
  gateRoof.receiveShadow = true;
  fGate.add(gateRoof);

  const northGateSign = createSignPlaque(
    5.6,
    1.5,
    signTexture('北熏蒸門', 'NORTH FUMIGATION GATE · STERILE BOUNDARY', '#0f181a', '#fffef5', '#f0d796', {
      keySign: true,
      glowColor: '#f0ce7e',
    }),
    { emissiveTint: 0xfff8e6, emissiveIntensity: 0.92, hood: true }
  );
  northGateSign.position.set(0, 6.25, SPEC.gateSouthZ + 0.62);
  fGate.add(northGateSign);

  const outerGateSign = createSignPlaque(
    5.6,
    1.5,
    signTexture('無菌圈入口', 'STERILE RING · FUMIGATION CHAMBER', '#0d1a1c', '#f2fffc', '#7ef2df', {
      keySign: true,
      glowColor: '#5ce8cf',
    }),
    { emissiveTint: 0xeafffb, emissiveIntensity: 0.90 }
  );
  outerGateSign.position.set(0, 6.25, SPEC.gateNorthZ - 0.62);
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

  // ─── 3. Glow Mat Belt Outer Ring Segment (螢光菌毯外環・大尺度三帶遺跡區) ──
  setLoadStage(66, '點亮菌燈');
  if (!returningViaTeleport) await yieldToPaint();

  // Continuous subdivided base ground covering extended outer belt (x ±58, z -435) and plaza exterior (zero void gaps)
  const outerGround = new THREE.Mesh(new THREE.PlaneGeometry(240, 520, 32, 64), ruinGroundMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.set(0, 0, -205);
  outerGround.receiveShadow = true;
  scene.add(outerGround);

  // Shared unit geometries for extended wilderness architecture & props (minimal GPU/draw overhead)
  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  const unitColGeo = new THREE.CylinderGeometry(0.8, 1.0, 1.0, 10);
  const sharedPatchGeo = new THREE.PlaneGeometry(2, 2);
  const instDummy = new THREE.Object3D();

  // Meandering main road centerline across the 393 m outer belt (z -43.4 .. -426)
  const BELT_ROAD_WAYPOINTS = [
    [-106, 1.1],
    [-146, 0.0],
    [-178, -4.0],
    [-215, 11.5],
    [-248, -11.0],
    [-285, -17.0],
    [-320, 7.5],
    [-355, -9.5],
    [-388, 13.5],
    [-412, 8.0],
    [-426, 4.0],
  ];
  function beltRoadX(z) {
    if (z >= -106) return Math.sin((z + 43) * 0.055) * 3.4;
    for (let i = 0; i < BELT_ROAD_WAYPOINTS.length - 1; i++) {
      const [z0, x0] = BELT_ROAD_WAYPOINTS[i];
      const [z1, x1] = BELT_ROAD_WAYPOINTS[i + 1];
      if (z <= z0 && z >= z1) {
        const t = (z0 - z) / (z0 - z1);
        const s = t * t * (3 - 2 * t);
        return x0 + (x1 - x0) * s;
      }
    }
    return BELT_ROAD_WAYPOINTS[BELT_ROAD_WAYPOINTS.length - 1][1];
  }

  // Cracked damp ruin flagstones forming the north road out of the gate (top y = 0.065, cleanly above outerGround & glow patches)
  const flagstoneTex = flagstoneTexture([1, 1]);
  const flagstoneMat = new THREE.MeshStandardMaterial({
    map: flagstoneTex,
    emissive: 0x528286,
    emissiveMap: flagstoneTex,
    emissiveIntensity: 0.56,
    roughness: 0.56,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  pbr.applyToMaterial(flagstoneMat, 'plazaPaving', {
    repeat: [1, 1],
    offset: [0.09, 0.33],
    normalScale: [0.9, 0.9],
    roughness: 0.78,
    color: 0xaebbb8,
    emissive: 0x528286,
    emissiveIntensity: 0.56,
    syncEmissiveMap: true,
  });
  for (let z = -43.4, i = 0; z >= -106; z -= 3.2, i++) {
    const curveX = beltRoadX(z);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(3.8 + rand() * 1.1, 0.11, 2.3 + rand() * 0.4), flagstoneMat);
    slab.position.set(curveX + (rand() - 0.5) * 0.4, 0.01 + (i % 4) * 0.003, z);
    slab.rotation.y = (rand() - 0.5) * 0.12;
    slab.receiveShadow = true;
    scene.add(slab);
  }

  // Instanced extended meandering flagstones (z -109.2..-426) + lateral spurs (single draw call)
  const extFlagSpecs = [];
  for (let z = -109.2; z >= -426; z -= 3.4) {
    const cx = beltRoadX(z);
    const nx = beltRoadX(z - 2.0);
    const tangentYaw = Math.atan2(nx - cx, -2.0);
    extFlagSpecs.push({
      x: cx + (rand() - 0.5) * 0.65,
      z,
      sx: 3.4 + rand() * 1.25,
      sy: 0.10,
      sz: 2.15 + rand() * 0.5,
      ry: -tangentYaw + (rand() - 0.5) * 0.18,
      yOff: (extFlagSpecs.length % 4) * 0.003,
    });
  }
  // Westward stepping flagstones into near-belt outer ruins (x -14..-50, z ~ -118)
  for (let x = -14; x >= -50; x -= 4.2) {
    const zCurve = -118 + Math.sin(x * 0.09) * 7.5;
    extFlagSpecs.push({
      x,
      z: zCurve + (rand() - 0.5) * 0.9,
      sx: 2.6 + rand() * 0.8,
      sy: 0.10,
      sz: 2.2 + rand() * 0.6,
      ry: (rand() - 0.5) * 0.35,
      yOff: (extFlagSpecs.length % 4) * 0.003,
    });
  }
  // West branch spur from main road (-11, -248) into West Second Excavation Site (-30, -247)
  for (let i = 1; i <= 6; i++) {
    const t = i / 6;
    extFlagSpecs.push({
      x: lerp(-11.0, -29.2, t) + (rand() - 0.5) * 0.35,
      z: lerp(-248.0, -247.0, t) + Math.sin(t * Math.PI) * 1.2 + (rand() - 0.5) * 0.35,
      sx: 2.7 + rand() * 0.6,
      sy: 0.10,
      sz: 2.1 + rand() * 0.4,
      ry: Math.PI * 0.5 + (rand() - 0.5) * 0.24,
      yOff: (extFlagSpecs.length % 4) * 0.003,
    });
  }
  // East branch spur from main road (13.5, -388) into Far-North Main Excavation Site (29.5, -394)
  for (let i = 1; i <= 6; i++) {
    const t = i / 6;
    extFlagSpecs.push({
      x: lerp(13.5, 29.2, t) + (rand() - 0.5) * 0.35,
      z: lerp(-388.0, -394.0, t) + (rand() - 0.5) * 0.35,
      sx: 2.9 + rand() * 0.7,
      sy: 0.10,
      sz: 2.2 + rand() * 0.4,
      ry: -0.35 + (rand() - 0.5) * 0.2,
      yOff: (extFlagSpecs.length % 4) * 0.003,
    });
  }
  const extFlagInst = new THREE.InstancedMesh(unitBoxGeo, flagstoneMat, extFlagSpecs.length);
  for (let i = 0; i < extFlagSpecs.length; i++) {
    const s = extFlagSpecs[i];
    instDummy.position.set(s.x, 0.01 + (s.yOff || 0), s.z);
    instDummy.rotation.set(0, s.ry, 0);
    instDummy.scale.set(s.sx, s.sy, s.sz);
    instDummy.updateMatrix();
    extFlagInst.setMatrixAt(i, instDummy.matrix);
  }
  extFlagInst.instanceMatrix.needsUpdate = true;
  extFlagInst.computeBoundingSphere();
  extFlagInst.frustumCulled = false;
  extFlagInst.receiveShadow = true;
  scene.add(extFlagInst);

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
    const roadX = beltRoadX(z);
    const minOffset = 2.95 + radius * 0.85;
    const distFromRoad = rRoad < 0.45
      ? minOffset + rSpread * 6.5
      : minOffset + 4.5 + rSpread * Math.max(2.0, 23.5 - minOffset - 4.5);
    const x = clamp(roadX + side * distFromRoad, -31, 31);
    const col = matPalette[i % matPalette.length];
    const baseOp = 0.34 + rOp * 0.18;
    const m = new THREE.MeshStandardMaterial({
      map: matPatchTex,
      color: col,
      emissive: col,
      emissiveMap: matPatchTex,
      emissiveIntensity: 0.72,
      roughness: 0.94,
      metalness: 0.02,
      transparent: true,
      opacity: baseOp,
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
    patch.receiveShadow = true;
    scene.add(patch);
    const gmEntry = { mat: m, base: baseOp, phase: rPhase * Math.PI * 2 };
    glowMats.push(gmEntry);
    pbr.applyToMaterial(m, 'myceliumMoss', {
      repeat: [1.8, 1.8],
      offset: MOSS_OFFSETS[i % MOSS_OFFSETS.length],
      normalScale: [1.15, 1.15],
      roughness: 0.94,
      color: new THREE.Color(col).lerp(new THREE.Color(0x528876), 0.45),
      emissiveIntensity: 0.68,
      alphaMap: matPatchAlphaTex,
    }).then((ok) => {
      if (ok) gmEntry.base = Math.min(0.88, baseOp + 0.34);
    });
  }
  // Additional Band 1 mycelium mat patches covering near-belt east/west flanks & former excavation site (now normal belt landscape)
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
      x = -54 + rX * 82;
      z = -111 - rZ * 60;
    } else if (rZone < 0.72) {
      x = -55 + rX * 25;
      z = -48 - rZ * 122;
    } else {
      x = 30 + rX * 25;
      z = -48 - rZ * 124;
    }
    const col = matPalette[(i + 1) % matPalette.length];
    const baseOp = 0.30 + rOp * 0.20;
    const m = new THREE.MeshStandardMaterial({
      map: matPatchTex,
      color: col,
      emissive: col,
      emissiveMap: matPatchTex,
      emissiveIntensity: 0.72,
      roughness: 0.94,
      metalness: 0.02,
      transparent: true,
      opacity: baseOp,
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
    patch.receiveShadow = true;
    scene.add(patch);
    const gmEntry = { mat: m, base: baseOp, phase: rPhase * Math.PI * 2 };
    glowMats.push(gmEntry);
    pbr.applyToMaterial(m, 'myceliumMoss', {
      repeat: [2.0, 2.0],
      offset: MOSS_OFFSETS[(i + 1) % MOSS_OFFSETS.length],
      normalScale: [1.15, 1.15],
      roughness: 0.94,
      color: new THREE.Color(col).lerp(new THREE.Color(0x528876), 0.45),
      emissiveIntensity: 0.68,
      alphaMap: matPatchAlphaTex,
    }).then((ok) => {
      if (ok) gmEntry.base = Math.min(0.88, baseOp + 0.34);
    });
  }

  // Band 2 (Mid Belt z -175..-310) & Band 3 (Deep Belt z -310..-435) instanced ground glow patches (6 shared materials)
  const extPatchPalettes = [
    // Band 2: cool aqua-blue / sapphire-teal
    { cols: [0x28b8dc, 0x309ee6, 0x2ec8ba], zMin: -308, zMax: -176, count: 54 },
    // Band 3: deep indigo-blue / glacial violet-cyan
    { cols: [0x3e8ee8, 0x6a6ae0, 0x30b6d6], zMin: -432, zMax: -310, count: 60 },
  ];
  for (let bIdx = 0; bIdx < extPatchPalettes.length; bIdx++) {
    const band = extPatchPalettes[bIdx];
    const buckets = [[], [], []];
    for (let i = 0; i < band.count; i++) {
      const z = band.zMax - rand() * (band.zMax - band.zMin);
      const radius = 1.65 + rand() * 2.55;
      let x = -54 + rand() * 108;
      // Keep clear of main road flagstones & excavation gravel pads
      const rx = beltRoadX(z);
      if (Math.abs(x - rx) < 3.4 + radius * 0.65) {
        x = clamp(rx + (x < rx ? -1 : 1) * (4.2 + radius * 0.75), -54, 54);
      }
      if (x >= -55 && x <= -28.5 && z >= -266 && z <= -228) x = -22 + rand() * 6;
      if (x >= 27.5 && x <= 58 && z >= -426 && z <= -379) x = 18 - rand() * 8;
      buckets[i % 3].push({ x, z, radius, rot: rand() * Math.PI * 2, yOff: 0.018 + (i % 6) * 0.003 });
    }
    for (let cIdx = 0; cIdx < 3; cIdx++) {
      const list = buckets[cIdx];
      if (!list.length) continue;
      const baseOp = bIdx === 0 ? 0.40 : 0.44;
      const col = band.cols[cIdx];
      const mat = new THREE.MeshStandardMaterial({
        map: matPatchTex,
        color: col,
        emissive: col,
        emissiveMap: matPatchTex,
        emissiveIntensity: 0.74,
        roughness: 0.94,
        metalness: 0.02,
        transparent: true,
        opacity: baseOp,
        depthWrite: false,
        blending: THREE.NormalBlending,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const gmEntry = { mat, base: baseOp, phase: (bIdx * 3 + cIdx) * 1.15 };
      glowMats.push(gmEntry);
      pbr.applyToMaterial(mat, 'myceliumMoss', {
        repeat: [2.0, 2.0],
        offset: MOSS_OFFSETS[(bIdx * 3 + cIdx) % MOSS_OFFSETS.length],
        normalScale: [1.15, 1.15],
        roughness: 0.94,
        color: new THREE.Color(col).lerp(new THREE.Color(0x4b7e7c), 0.42),
        emissiveIntensity: 0.70,
        alphaMap: matPatchAlphaTex,
      }).then((ok) => {
        if (ok) gmEntry.base = Math.min(0.88, baseOp + 0.34);
      });
      const inst = new THREE.InstancedMesh(sharedPatchGeo, mat, list.length);
      for (let k = 0; k < list.length; k++) {
        const p = list[k];
        instDummy.position.set(p.x, p.yOff, p.z);
        instDummy.rotation.set(-Math.PI / 2, 0, p.rot);
        instDummy.scale.set(p.radius, p.radius, 1);
        instDummy.updateMatrix();
        inst.setMatrixAt(k, instDummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      inst.frustumCulled = false;
      inst.receiveShadow = true;
      scene.add(inst);
    }
  }

  // Bioluminescent Mushroom Clusters (螢光菌傘 — 3 生態深度分帶：色溫與形態漸變)
  const { stemGeo, capGeo, gillGeo, gillMat, addMushroom } = buildMushroomKit();
  const stemMat = new THREE.MeshStandardMaterial({ color: 0xaad4cc, roughness: 0.75, emissive: 0x0f3b38, emissiveIntensity: 0.45 });

  // Band 1 (Near Belt): warm-emerald / cyan-mint caps
  const glowingCapMats = [
    new THREE.MeshStandardMaterial({ color: 0x3ef5d8, emissive: 0x20d4be, emissiveIntensity: 1.55, roughness: 0.45 }),
    new THREE.MeshStandardMaterial({ color: 0x56dcff, emissive: 0x1ea8d8, emissiveIntensity: 1.45, roughness: 0.45 }),
    new THREE.MeshStandardMaterial({ color: 0x76f0a8, emissive: 0x25c47c, emissiveIntensity: 1.4, roughness: 0.45 }),
  ];
  // Band 2 (Mid Belt): cooler aqua / sapphire-teal slender tall lantern caps
  const midBeltCapMats = [
    new THREE.MeshStandardMaterial({ color: 0x44dcff, emissive: 0x1e9ee0, emissiveIntensity: 1.52, roughness: 0.44 }),
    new THREE.MeshStandardMaterial({ color: 0x38b4f0, emissive: 0x1c7ed4, emissiveIntensity: 1.48, roughness: 0.44 }),
    new THREE.MeshStandardMaterial({ color: 0x46e6c8, emissive: 0x1ea8a0, emissiveIntensity: 1.46, roughness: 0.44 }),
  ];
  // Band 3 (Deep Belt): glacial-blue / bioluminescent indigo-violet broad umbrella caps
  const deepBeltCapMats = [
    new THREE.MeshStandardMaterial({ color: 0x66a6ff, emissive: 0x3574e8, emissiveIntensity: 1.62, roughness: 0.42 }),
    new THREE.MeshStandardMaterial({ color: 0x9478f5, emissive: 0x6848dc, emissiveIntensity: 1.64, roughness: 0.42 }),
    new THREE.MeshStandardMaterial({ color: 0x48d0e8, emissive: 0x2298c8, emissiveIntensity: 1.56, roughness: 0.42 }),
  ];
  const allBeltCapMats = [...glowingCapMats, ...midBeltCapMats, ...deepBeltCapMats];

  // Band 1 anchors (including natural mycelium clusters reclaiming former east excavation zone x 34..52, z -125..-155)
  const clusterAnchors = [
    [-6.5, -49], [7.2, -52], [-11.5, -58], [10.5, -62],
    [-6.2, -68], [8.5, -73], [-14.0, -78], [13.2, -82],
    [-7.4, -89], [6.8, -94], [-11.5, -101], [10.8, -103],
    [-21, -60], [22, -66], [-23, -84], [20, -90],
    [-38, -56], [-46, -74], [-36, -98], [-49, -112], [-42, -134], [-51, -152], [-34, -162],
    [38, -58], [48, -76], [36, -96], [49, -108], [26, -138], [25, -158], [52, -168],
    [38, -130], [47, -144], [36, -154],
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
      g.rotation.y = rand() * Math.PI * 2;

      addMushroom(g, {
        stemMat,
        capMat: glowingCapMats[(c + k) % glowingCapMats.length],
        h,
        scale,
        withRing: scale >= 0.5,
        jitterX: 0.92 + rand() * 0.16,
        jitterZ: 0.92 + rand() * 0.16,
        castShadow: scale >= 0.45,
      });
      scene.add(g);
    }
    addCircleCollider(cx, cz, 1.35);
  }

  // Band 2 (Mid Belt) & Band 3 (Deep Belt) instanced mushroom clusters (morphological & color gradient)
  const midClusterAnchors = [
    [-16, -184], [12, -186], [-38, -190], [34, -188],
    [-28, -206], [42, -210], [-8, -218], [19, -222],
    [-22, -236], [14, -242], [36, -246], [48, -256],
    [-20, -264], [8, -266], [26, -264], [-44, -278],
    [-30, -280], [2, -286], [40, -288], [-48, -300],
    [-14, -304], [16, -302],
  ];
  const deepClusterAnchors = [
    [-36, -314], [28, -316], [46, -324], [-10, -334],
    [14, -334], [-42, -338], [38, -348], [-16, -356],
    [6, -352], [-44, -366], [28, -368], [46, -366],
    [-34, -378], [-8, -378], [18, -376], [-48, -388],
    [-24, -396], [2, -394], [-34, -408], [-12, -412],
    [22, -414], [-48, -422], [-22, -428], [14, -430],
  ];

  const extStemMatrices = [];
  const extCapBuckets = [[], [], [], [], [], []]; // 0..2 = midBeltCapMats, 3..5 = deepBeltCapMats
  const extGillMatrices = [];
  const tmpStemMat4 = new THREE.Matrix4();
  const tmpCapMat4 = new THREE.Matrix4();
  const tmpGillMat4 = new THREE.Matrix4();
  const tmpParentMat4 = new THREE.Matrix4();
  const tmpLocalMat4 = new THREE.Matrix4();
  const tmpQuat = new THREE.Quaternion();
  const gillRotQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  const tmpEuler = new THREE.Euler();
  const tmpPos = new THREE.Vector3();
  const tmpScale = new THREE.Vector3();

  function populateInstancedBeltClusters(anchors, isDeep) {
    for (let c = 0; c < anchors.length; c++) {
      const [cx, cz] = anchors[c];
      const count = 4 + Math.floor(rand() * 4);
      for (let k = 0; k < count; k++) {
        const a = rand() * Math.PI * 2;
        const d = rand() * 2.15;
        const scale = isDeep ? (0.45 + rand() * 1.15) : (0.38 + rand() * 1.05);
        // Morphology gradient: Band 2 tall slender lanterns vs Band 3 broad deep-cavern canopies
        const h = isDeep
          ? (0.52 + rand() * 0.95) * scale
          : (0.85 + rand() * 1.25) * scale;
        const stemRad = isDeep ? scale * 1.18 : scale * 0.78;
        const capW = isDeep ? scale * 1.28 : scale * 1.12;
        const capH = isDeep ? scale * 0.86 : scale * 0.58;

        tmpPos.set(cx + Math.cos(a) * d, 0, cz + Math.sin(a) * d);
        tmpEuler.set((rand() - 0.5) * 0.22, rand() * Math.PI * 2, (rand() - 0.5) * 0.22);
        tmpQuat.setFromEuler(tmpEuler);
        tmpScale.set(1, 1, 1);
        tmpParentMat4.compose(tmpPos, tmpQuat, tmpScale);

        tmpLocalMat4.makeScale(stemRad, h, stemRad);
        tmpStemMat4.multiplyMatrices(tmpParentMat4, tmpLocalMat4);
        extStemMatrices.push(tmpStemMat4.clone());

        tmpLocalMat4.compose(
          tmpPos.set(0, h, 0),
          tmpQuat.identity(),
          tmpScale.set(capW, capH, capW)
        );
        tmpCapMat4.multiplyMatrices(tmpParentMat4, tmpLocalMat4);
        const bucketIdx = (isDeep ? 3 : 0) + ((c + k) % 3);
        extCapBuckets[bucketIdx].push(tmpCapMat4.clone());

        tmpLocalMat4.compose(
          tmpPos.set(0, h + 0.115 * capH, 0),
          gillRotQuat,
          tmpScale.set(capW * 0.84, capW * 0.84, 1)
        );
        tmpGillMat4.multiplyMatrices(tmpParentMat4, tmpLocalMat4);
        extGillMatrices.push(tmpGillMat4.clone());
      }
      addCircleCollider(cx, cz, 1.35);
    }
  }
  populateInstancedBeltClusters(midClusterAnchors, false);
  populateInstancedBeltClusters(deepClusterAnchors, true);

  const extStemInst = new THREE.InstancedMesh(stemGeo, stemMat, extStemMatrices.length);
  for (let i = 0; i < extStemMatrices.length; i++) extStemInst.setMatrixAt(i, extStemMatrices[i]);
  extStemInst.instanceMatrix.needsUpdate = true;
  extStemInst.computeBoundingSphere();
  extStemInst.frustumCulled = false;
  extStemInst.castShadow = true;
  scene.add(extStemInst);

  const extCapMatList = [...midBeltCapMats, ...deepBeltCapMats];
  for (let b = 0; b < 6; b++) {
    const mats = extCapBuckets[b];
    if (!mats.length) continue;
    const inst = new THREE.InstancedMesh(capGeo, extCapMatList[b], mats.length);
    for (let i = 0; i < mats.length; i++) inst.setMatrixAt(i, mats[i]);
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.frustumCulled = false;
    inst.castShadow = true;
    scene.add(inst);
  }

  const extGillInst = new THREE.InstancedMesh(gillGeo, gillMat, extGillMatrices.length);
  for (let i = 0; i < extGillMatrices.length; i++) extGillInst.setMatrixAt(i, extGillMatrices[i]);
  extGillInst.instanceMatrix.needsUpdate = true;
  extGillInst.computeBoundingSphere();
  extGillInst.frustumCulled = false;
  scene.add(extGillInst);

  // Strategic cool cyan-teal bioluminescent PointLights lighting wet ruin stones (confined to outer belt)
  // Baseline 11 near-belt lights + 3 deep-belt strategic lights (+1 warm west excavation lantern below => total +4 PointLights)
  const bioLights = [];
  for (const [lx, lz, col, baseInt, dist] of [
    [-7, -53, 0x2cead0, 4.16, 26.25],
    [7.2, -52, 0x36e6d4, 3.9, 23.75],
    [8, -68, 0x3ecbf5, 4.16, 35],
    [-8, -86, 0x3ef0b4, 4.16, 35],
    [6, -102, 0x2cead0, 4.16, 35],
    [-40, -82, 0x2cead0, 3.9, 42.5],
    [40, -80, 0x36e6d4, 3.9, 42.5],
    [-34, -138, 0x3ecbf5, 4.16, 45],
    [0, -138, 0x2cead0, 4.42, 47.5],
    [-14, -166, 0x3ef0b4, 3.9, 42.5],
    [18, -164, 0x2cead0, 3.9, 42.5],
    // Extended mid/deep belt strategic PointLights (+3)
    [12, -216, 0x32d6df, 4.16, 52.5],
    [-8, -344, 0x4ca8f5, 4.29, 55],
    [6, -408, 0x5ec2f0, 4.16, 52.5],
  ]) {
    const pt = new THREE.PointLight(col, baseInt, dist, 1.25);
    pt.position.set(lx, 2.6, lz);
    scene.add(pt);
    bioLights.push({ light: pt, base: baseInt, phase: rand() * Math.PI * 2 });
  }

  // Soft emissive additive halo sprites (zero extra PointLights) giving distant mid/deep belt ruins subtle bioluminescent accents
  const fakeGlowTex = softRadialTexture(
    'rgba(255, 255, 255, 0.85)',
    'rgba(255, 255, 255, 0)',
    0.42,
    'rgba(255, 255, 255, 0.30)'
  );
  const fakeGlowSpecs = [
    // Band 2 accents
    [-22, 3.2, -206, 0x38d0f0, 6.2],
    [28, 3.4, -220, 0x34c4e8, 6.4],
    [-16, 2.8, -284, 0x34b8e6, 5.8],
    [32, 3.0, -290, 0x38d8d0, 5.6],
    // Band 3 accents
    [16, 3.4, -330, 0x5c9eff, 6.6],
    [-26, 3.2, -354, 0x8672f2, 6.4],
    [-22, 3.0, -396, 0x54b2f0, 6.2],
    [-14, 3.4, -424, 0x7488f5, 6.8],
  ];
  for (const [fx, fy, fz, fcol, fscale] of fakeGlowSpecs) {
    const spMat = new THREE.SpriteMaterial({
      map: fakeGlowTex,
      color: fcol,
      transparent: true,
      opacity: 0.30,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const sp = new THREE.Sprite(spMat);
    sp.position.set(fx, fy, fz);
    sp.scale.setScalar(fscale);
    scene.add(sp);
  }

  // Ruined Stone Walls, Broken Columns & Archways (遺跡石牆、散落石柱與兩處大型遺跡群落)
  const ruinWalls = [
    { x: -16, z: -55, w: 1.6, h: 5.4, d: 12, ry: 0.12 },
    { x: 16.5, z: -59, w: 1.8, h: 4.8, d: 14, ry: -0.15 },
    { x: -19, z: -77, w: 1.8, h: 6.8, d: 16, ry: -0.08 },
    { x: 18, z: -83, w: 1.7, h: 5.6, d: 15, ry: 0.14 },
    { x: -15.5, z: -99, w: 1.6, h: 4.4, d: 12, ry: 0.18 },
    { x: 15.5, z: -101, w: 1.8, h: 6.2, d: 13, ry: -0.12 },
    // Extended west & east outer ruin walls (Band 1)
    { x: -34, z: -68, w: 1.8, h: 5.8, d: 14, ry: 0.22 },
    { x: -46, z: -96, w: 2.0, h: 6.4, d: 15, ry: -0.14 },
    { x: -30, z: -128, w: 1.8, h: 5.2, d: 14, ry: 0.16 },
    { x: -46, z: -146, w: 1.9, h: 6.0, d: 13, ry: -0.20 },
    { x: 34, z: -66, w: 1.8, h: 5.0, d: 13, ry: -0.18 },
    { x: 46, z: -92, w: 1.9, h: 5.6, d: 14, ry: 0.15 },
    { x: -16, z: -136, w: 1.8, h: 6.2, d: 13, ry: -0.10 },
    { x: 15, z: -138, w: 1.8, h: 5.4, d: 12, ry: 0.16 },
    { x: -24, z: -162, w: 1.9, h: 4.8, d: 11, ry: 0.24 },
    { x: 12, z: -164, w: 1.8, h: 5.8, d: 12, ry: -0.18 },
    // Ruin Cluster 1 — 中帶・沉沒列柱廊 (z -195..-236)
    { x: -24, z: -212, w: 1.8, h: 5.8, d: 14, ry: 0.12 },
    { x: 34, z: -214, w: 1.8, h: 6.4, d: 15, ry: -0.14 },
    { x: -10, z: -195, w: 10, h: 4.2, d: 1.6, ry: 0.08 },
    { x: 22, z: -236, w: 11, h: 4.6, d: 1.7, ry: -0.10 },
    // Mid-belt transition ruins (z -268..-312)
    { x: 26, z: -284, w: 1.9, h: 5.6, d: 13, ry: 0.16 },
    { x: -36, z: -296, w: 1.8, h: 6.0, d: 14, ry: -0.18 },
    { x: 42, z: -270, w: 1.8, h: 5.0, d: 12, ry: -0.12 },
    { x: 44, z: -310, w: 1.9, h: 5.8, d: 13, ry: 0.14 },
    // Ruin Cluster 2 — 深帶・雙拱迴廊遺跡 (z -319..-366)
    { x: -34, z: -344, w: 2.0, h: 6.8, d: 16, ry: 0.10 },
    { x: 30, z: -342, w: 1.9, h: 6.2, d: 15, ry: -0.12 },
    { x: -18, z: -319, w: 11, h: 4.8, d: 1.8, ry: 0.15 },
    { x: 18, z: -366, w: 12, h: 5.0, d: 1.8, ry: -0.12 },
    { x: -32, z: -366, w: 9, h: 4.4, d: 1.7, ry: 0.20 },
    // Far-north wilderness ruins west of Main Excavation (z -380..-428)
    { x: -20, z: -386, w: 1.8, h: 5.6, d: 13, ry: -0.14 },
    { x: -42, z: -396, w: 2.0, h: 6.2, d: 15, ry: 0.18 },
    { x: -14, z: -418, w: 1.8, h: 5.2, d: 12, ry: 0.12 },
    { x: -38, z: -424, w: 1.9, h: 5.8, d: 13, ry: -0.16 },
    { x: 16, z: -422, w: 1.8, h: 5.4, d: 11, ry: -0.20 },
  ];
  for (const rw of ruinWalls) {
    const mesh = new THREE.Mesh(unitBoxGeo, ruinWallMat);
    mesh.scale.set(rw.w, rw.h, rw.d);
    mesh.position.set(rw.x, rw.h * 0.5, rw.z);
    mesh.rotation.y = rw.ry;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    addBoxCollider(rw.x, rw.z, rw.w + 1.1, rw.d + 0.5);
  }

  // Outer perimeter ruin cliff walls sealing cleanly into the vaulted cavern roof (x = ±60, z -39..-443 in 3 shared segments)
  const outerCliffGeo = scaleBoxUVsToMeters(new THREE.BoxGeometry(4.0, 18, 135), 4.8, 4.8, [3, 2]);
  for (const sx of [-60, 60]) {
    for (const cz of [-106.5, -241.0, -375.5]) {
      const cliff = new THREE.Mesh(outerCliffGeo, ruinWallMat);
      cliff.position.set(sx, 9.0, cz);
      scene.add(cliff);
    }
  }

  // Scattered broken stone columns across the enlarged wilderness & both ruin clusters (sharing unitColGeo)
  const ruinPillars = [
    // Band 1
    [-28, -54, 5.2], [-42, -62, 6.8], [-39, -86, 4.4], [-51, -124, 7.1],
    [-26, -148, 5.8], [-39, -166, 6.2], [28, -54, 4.8], [44, -68, 6.5],
    [30, -84, 5.4], [24, -108, 6.0], [22, -126, 4.9], [-8, -122, 6.6],
    [7, -125, 5.2], [-6, -154, 7.2], [6, -156, 5.6], [26, -169, 6.4],
    // Ruin Cluster 1 — Sunken Colonnade (8 columns)
    [-14, -202, 6.4], [-18, -214, 7.6], [-14, -226, 5.1], [24, -204, 6.8],
    [26, -218, 5.6], [22, -230, 7.2], [-5, -234, 4.2], [-2, -198, 4.8],
    // Mid-belt wilderness columns
    [14, -278, 5.4], [32, -298, 6.6], [-28, -286, 5.8], [-8, -296, 4.6], [20, -308, 6.2],
    // Ruin Cluster 2 — Twin-Arch Cloister (8 columns)
    [20, -326, 7.4], [24, -340, 6.0], [18, -354, 7.8], [-20, -328, 6.2],
    [-28, -342, 5.0], [-24, -362, 6.8], [10, -362, 5.4], [-12, -322, 4.5],
    // Far-north wilderness columns
    [-30, -380, 6.4], [-4, -398, 5.2], [-26, -410, 7.0], [-46, -414, 5.8],
    [20, -378, 6.2], [18, -430, 5.5],
  ];
  for (const [px, pz, ph] of ruinPillars) {
    const col = new THREE.Mesh(unitColGeo, ruinWallMat);
    col.scale.set(0.92, ph, 0.92);
    col.position.set(px, ph * 0.5, pz);
    col.rotation.z = (rand() - 0.5) * 0.08;
    col.castShadow = true;
    col.receiveShadow = true;
    scene.add(col);
    addCircleCollider(px, pz, 1.05);
  }

  // Fallen broken column drums decorating Ruin Clusters 1 & 2
  const fallenDrums = [
    [-8.5, -210, 3.6, 0.42], [18.5, -212, 3.2, -0.58], [4.5, -230, 2.9, 0.95],
    [-15.5, -336, 3.8, -0.35], [12.5, -346, 3.4, 0.68], [-2.5, -360, 3.0, -0.82],
  ];
  for (const [dx, dz, dLen, ry] of fallenDrums) {
    const drum = new THREE.Mesh(unitColGeo, ruinWallMat);
    drum.scale.set(0.76, dLen, 0.76);
    drum.position.set(dx, 0.62, dz);
    drum.rotation.z = Math.PI / 2;
    drum.rotation.y = ry;
    drum.castShadow = true;
    drum.receiveShadow = true;
    scene.add(drum);
    addCircleCollider(dx, dz, 1.15);
  }

  // Reusable ruined stone arch builder (shared unitColGeo / unitBoxGeo & ruinWallMat)
  function buildRuinArch(cx, cz, ry = 0, halfSpan = 6.8, height = 8.2, lintelTilt = 0.04) {
    const cos = Math.cos(ry);
    const sin = Math.sin(ry);
    for (const sx of [-halfSpan, halfSpan]) {
      const px = cx + sx * cos;
      const pz = cz - sx * sin;
      const col = new THREE.Mesh(unitColGeo, ruinWallMat);
      col.scale.set(1.15, height, 1.15);
      col.position.set(px, height * 0.5, pz);
      col.castShadow = true;
      col.receiveShadow = true;
      scene.add(col);
      addCircleCollider(px, pz, 1.25);
    }
    const archTop = new THREE.Mesh(unitBoxGeo, ruinWallMat);
    archTop.scale.set(halfSpan * 2 + 1.6, 1.35, 1.9);
    archTop.position.set(cx, height + 0.1, cz);
    archTop.rotation.y = ry;
    archTop.rotation.z = lintelTilt;
    archTop.castShadow = true;
    archTop.receiveShadow = true;
    scene.add(archTop);
  }

  // Band 1 road arches (preserved)
  buildRuinArch(0, -76, 0, 6.8, 8.2, 0.04);
  buildRuinArch(0, -146, 0, 6.8, 8.2, -0.05);
  // Ruin Cluster 1 road arches (Sunken Colonnade)
  buildRuinArch(beltRoadX(-206), -206, -0.22, 6.8, 8.4, 0.03);
  buildRuinArch(beltRoadX(-224), -224, 0.24, 6.8, 8.0, -0.04);
  // Ruin Cluster 2 arches (Twin-Arch Cloister: 2 nave arches + 1 west side cloister arch)
  buildRuinArch(beltRoadX(-328), -328, 0.30, 6.8, 8.6, 0.04);
  buildRuinArch(beltRoadX(-348), -348, 0.22, 6.8, 8.4, -0.05);
  buildRuinArch(-20.0, -354.0, 0.12, 5.4, 7.2, 0.03);
  // Far-north road-end ruined arch
  buildRuinArch(beltRoadX(-412), -412, 0.14, 6.8, 8.2, -0.03);

  // Northern boundary: mycelium-choked ruined barricade toward North Pass (z = -439.5)
  const northWall = new THREE.Mesh(
    scaleBoxUVsToMeters(new THREE.BoxGeometry(124, 12.0, 5.0), 4.5, 4.5, [3, 2]),
    ruinWallMat
  );
  northWall.position.set(0, 6.0, -439.5);
  northWall.castShadow = true;
  northWall.receiveShadow = true;
  scene.add(northWall);
  // Dense glowing mycelium curtain draping the northern barricade (Band 3 deep-belt caps)
  for (let x = -52; x <= 52; x += 4.2) {
    const shelfGroup = new THREE.Group();
    const s = 1.1 + rand() * 1.3;
    const capH = s * 0.8;
    shelfGroup.position.set(x + (rand() - 0.5), 1.4 + rand() * 4.8, -436.8);
    shelfGroup.rotation.x = Math.PI * 0.38;

    const cap = new THREE.Mesh(capGeo, deepBeltCapMats[Math.abs(Math.round(x)) % deepBeltCapMats.length]);
    cap.scale.set(s, capH, s);
    shelfGroup.add(cap);

    const gill = new THREE.Mesh(gillGeo, gillMat);
    gill.rotation.x = -Math.PI / 2;
    gill.position.y = 0.115 * capH;
    gill.scale.set(s, s, 1);
    shelfGroup.add(gill);

    scene.add(shelfGroup);
  }

  // Enclosed underground cavern vault above the Glow Mat Belt (leaves Sterile Ring skylight completely open!)
  const cavernMat = new THREE.MeshStandardMaterial({
    map: cavernRockTexture([10, 28]),
    color: 0x1b2c31,
    emissive: 0x08161a,
    emissiveIntensity: 0.45,
    roughness: 0.96,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  pbr.applyToMaterial(cavernMat, 'ruinRock', {
    repeat: [10, 28],
    offset: [0.13, 0.07],
    normalScale: [1.0, 1.0],
    roughness: 0.97,
    color: 0x3a4a4e,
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
  pbr.applyToMaterial(cavernEndMat, 'ruinRock', {
    repeat: [3, 3],
    offset: [0.61, 0.29],
    normalScale: [1.0, 1.0],
    roughness: 0.97,
    color: 0x35454a,
  });

  // Elliptical barrel-vault cavern roof (crown y = 19.62 m, spans z -41..-444)
  const vaultRadius = 63;
  const vaultScaleY = 0.24;
  const vaultBaseY = 4.5;
  const vaultGeo = new THREE.CylinderGeometry(vaultRadius, vaultRadius, 403.0, 42, 1, true, -Math.PI / 2, Math.PI);
  vaultGeo.rotateX(-Math.PI / 2);
  vaultGeo.scale(1, vaultScaleY, 1);
  const cavernVault = new THREE.Mesh(vaultGeo, cavernMat);
  cavernVault.position.set(0, vaultBaseY, -242.5);
  scene.add(cavernVault);

  // Structural rock ribs hugging the extended cavern vault underside (every ~22 m)
  const ribGeo = new THREE.TorusGeometry(62.2, 2.8, 8, 32, Math.PI);
  ribGeo.scale(1, 0.232, 1);
  for (const rz of [
    -54, -76, -98, -120, -142, -164, -186, -208, -230,
    -252, -274, -296, -318, -340, -362, -384, -406, -428, -436,
  ]) {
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
  northCavernCap.position.set(0, 0, -442.8);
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

  // ─── 3a. Underground Crater Basin Horizon Seal (盆地遠景岩壁、霧色漸層與遠處微光菌群) ──
  // Extends v0.7/v0.8 shared sky + spatial fog so looking over the Sterile Ring perimeter walls
  // reveals layered Karluin underground crater walls rather than a dark void horizon.
  // Dedicated PRNG keeps global `rand()` sequence unchanged; custom materials keep draw calls minimal.
  const basinHorizon = (() => {
    let bs = 5903;
    const bRand = () => ((bs = (bs * 16807) % 2147483647) - 1) / 2147483646;

    const group = new THREE.Group();
    group.name = 'karluin-basin-horizon';

    // Lift bottom skirt above the northern Glow Mat Belt cavern roof (|x|<64, z -41..-444, crown y=19.62)
    // so zero distant horizon geometry ever intersects the enclosed cavern interior.
    function cavernSafeFloorY(x, z, defaultFloorY) {
      if (z > -38 || z < -450 || Math.abs(x) > 70) return defaultFloorY;
      const xMask = 1 - smooth(61, 70, Math.abs(x));
      const zMask = smooth(-38, -43, z) * (1 - smooth(-442, -450, z));
      return lerp(defaultFloorY, 20.4, xMask * zMask);
    }

    function sampleCraterProfile(angle, cfg) {
      const n =
        0.36 * Math.sin(angle * cfg.f1 + cfg.p1) +
        0.26 * Math.sin(angle * cfg.f2 + cfg.p2) +
        0.20 * Math.cos(angle * cfg.f3 + cfg.p3) +
        0.18 * Math.sin(angle * cfg.f4 + cfg.p4);
      const u = clamp(n * 0.5 + 0.5, 0, 1);
      // Craggy stepped limestone terrace shaping so the rim reads as underground pit rock, not soft hills
      const ridge = 1 - Math.abs(Math.sin(angle * cfg.f2 * 0.5 + cfg.p3));
      const stepped = clamp(u * 0.82 + ridge * 0.18 + 0.08 * Math.sin(u * Math.PI * 5), 0, 1);
      const rWave =
        0.55 * Math.cos(angle * cfg.rf1 + cfg.rp1) +
        0.45 * Math.sin(angle * cfg.rf2 + cfg.rp2);
      const r = cfg.radius * (1 + cfg.radialJitter * rWave);
      const h = lerp(cfg.minH, cfg.maxH, stepped);
      return { r, h };
    }

    function buildCraterCliffGeo(cfg) {
      const { radialSegs, heightSegs, baseFloorY } = cfg;
      const cols = radialSegs + 1;
      const rows = heightSegs + 1;
      const positions = new Float32Array(cols * rows * 3);
      const heightFracs = new Float32Array(cols * rows);
      const indices = [];

      for (let i = 0; i <= radialSegs; i++) {
        const angle = (i % radialSegs) / radialSegs * Math.PI * 2;
        const sinA = Math.sin(angle);
        const cosA = Math.cos(angle);
        const { r: baseR, h: crestH } = sampleCraterProfile(angle, cfg);
        const floorY = cavernSafeFloorY(sinA * baseR, cosA * baseR, baseFloorY);
        const topY = Math.max(floorY + cfg.minSpanAboveCavern, crestH);

        for (let j = 0; j <= heightSegs; j++) {
          const v = j / heightSegs;
          const idx = i * rows + j;
          const y = lerp(floorY, topY, v);
          // Slight inward talus batter + horizontal strata ledges
          const ledge = Math.sin(v * Math.PI * 5 + angle * 3 + cfg.p1) * 0.022 * (1 - v * 0.4);
          const r = baseR * (lerp(0.94, 1.04, v) + ledge);
          positions[idx * 3] = sinA * r;
          positions[idx * 3 + 1] = y;
          positions[idx * 3 + 2] = cosA * r;
          heightFracs[idx] = v;
        }
      }

      for (let i = 0; i < radialSegs; i++) {
        for (let j = 0; j < heightSegs; j++) {
          const v00 = i * rows + j;
          const v01 = i * rows + (j + 1);
          const v10 = (i + 1) * rows + j;
          const v11 = (i + 1) * rows + (j + 1);
          // Inward-facing winding toward plaza center (0, 0)
          indices.push(v00, v01, v10);
          indices.push(v10, v01, v11);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('aHeightFrac', new THREE.BufferAttribute(heightFracs, 1));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    }

    function buildMistCylinderGeo(radius, radialSegs, baseFloorY, topY) {
      const cols = radialSegs + 1;
      const rows = 2;
      const positions = new Float32Array(cols * rows * 3);
      const heightFracs = new Float32Array(cols * rows);
      const indices = [];

      for (let i = 0; i <= radialSegs; i++) {
        const angle = (i % radialSegs) / radialSegs * Math.PI * 2;
        const x = Math.sin(angle) * radius;
        const z = Math.cos(angle) * radius;
        const floorY = cavernSafeFloorY(x, z, baseFloorY);
        const i0 = i * 2;
        const i1 = i0 + 1;
        positions[i0 * 3] = x;
        positions[i0 * 3 + 1] = floorY;
        positions[i0 * 3 + 2] = z;
        heightFracs[i0] = 0;
        positions[i1 * 3] = x;
        positions[i1 * 3 + 1] = topY;
        positions[i1 * 3 + 2] = z;
        heightFracs[i1] = 1;
      }

      for (let i = 0; i < radialSegs; i++) {
        const v00 = i * 2;
        const v01 = i * 2 + 1;
        const v10 = (i + 1) * 2;
        const v11 = (i + 1) * 2 + 1;
        indices.push(v00, v01, v10);
        indices.push(v10, v01, v11);
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('aHeightFrac', new THREE.BufferAttribute(heightFracs, 1));
      geo.setIndex(indices);
      return geo;
    }

    const sharedUniforms = {
      uRockDark: { value: new THREE.Color() },
      uRockLit: { value: new THREE.Color() },
      uFogLow: { value: new THREE.Color() },
      uFogHigh: { value: new THREE.Color() },
      uRimGlow: { value: new THREE.Color() },
      uLightDir: { value: new THREE.Vector3(0.35, 0.85, 0.35).normalize() },
      uNight: { value: 0.0 },
      uTime: { value: 0.0 },
    };

    function createCraterCliffMat(fogAmount, bottomFogStrength) {
      return new THREE.ShaderMaterial({
        uniforms: {
          uRockDark: sharedUniforms.uRockDark,
          uRockLit: sharedUniforms.uRockLit,
          uFogLow: sharedUniforms.uFogLow,
          uFogHigh: sharedUniforms.uFogHigh,
          uRimGlow: sharedUniforms.uRimGlow,
          uLightDir: sharedUniforms.uLightDir,
          uNight: sharedUniforms.uNight,
          uFogAmount: { value: fogAmount },
          uBottomFogStrength: { value: bottomFogStrength },
        },
        vertexShader: /* glsl */ `
          attribute float aHeightFrac;
          varying vec3 vNormalW;
          varying vec3 vWorldPos;
          varying float vHeightFrac;
          void main() {
            vHeightFrac = aHeightFrac;
            vNormalW = normalize(mat3(modelMatrix) * normal);
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uRockDark;
          uniform vec3 uRockLit;
          uniform vec3 uFogLow;
          uniform vec3 uFogHigh;
          uniform vec3 uRimGlow;
          uniform vec3 uLightDir;
          uniform float uNight;
          uniform float uFogAmount;
          uniform float uBottomFogStrength;
          varying vec3 vNormalW;
          varying vec3 vWorldPos;
          varying float vHeightFrac;
          void main() {
            vec3 N = normalize(vNormalW);
            float ndl = dot(N, normalize(uLightDir)) * 0.5 + 0.5;
            float strata = 0.5 + 0.5 * sin(vWorldPos.y * 0.34 + sin(vWorldPos.x * 0.038 + vWorldPos.z * 0.038) * 2.4);
            float rockShade = clamp(ndl * 0.62 + vHeightFrac * 0.28 + strata * 0.14 - 0.08, 0.0, 1.0);
            vec3 col = mix(uRockDark, uRockLit, rockShade);

            // Subtle cool fungal underglow bounced from the humid outer basin floor
            float underBand = smoothstep(32.0, 5.0, vWorldPos.y) * smoothstep(-4.0, 9.0, vWorldPos.y);
            col += uRimGlow * underBand * (0.55 + 0.45 * strata);

            // Blend seamlessly into lower basin mist and upper sky-horizon haze
            vec3 horizonFog = mix(uFogLow, uFogHigh, smoothstep(0.18, 0.96, vHeightFrac));
            float lowMist = smoothstep(22.0, -3.0, vWorldPos.y) * uBottomFogStrength;
            float rimHaze = smoothstep(0.68, 1.0, vHeightFrac) * (0.20 + 0.10 * uNight);
            float fogMix = clamp(max(uFogAmount + rimHaze, lowMist), 0.0, 0.94);
            col = mix(col, horizonFog, fogMix);
            gl_FragColor = vec4(col, 1.0);
          }
        `,
        fog: false,
        depthWrite: true,
        side: THREE.FrontSide,
      });
    }

    function createMistVeilMat({ peakY, fadeStartY, fadeEndY, baseAlpha, maxAlpha, sealBottom }) {
      return new THREE.ShaderMaterial({
        uniforms: {
          uFogLow: sharedUniforms.uFogLow,
          uFogHigh: sharedUniforms.uFogHigh,
          uNight: sharedUniforms.uNight,
          uPeakY: { value: peakY },
          uFadeStartY: { value: fadeStartY },
          uFadeEndY: { value: fadeEndY },
          uBaseAlpha: { value: baseAlpha },
          uMaxAlpha: { value: maxAlpha },
          uSealBottom: { value: sealBottom ? 1.0 : 0.0 },
        },
        vertexShader: /* glsl */ `
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uFogLow;
          uniform vec3 uFogHigh;
          uniform float uNight;
          uniform float uPeakY;
          uniform float uFadeStartY;
          uniform float uFadeEndY;
          uniform float uBaseAlpha;
          uniform float uMaxAlpha;
          uniform float uSealBottom;
          varying vec3 vWorldPos;
          void main() {
            float y = vWorldPos.y;
            float gradT = smoothstep(6.0, uFadeEndY * 0.72, y);
            vec3 col = mix(uFogLow, uFogHigh, gradT);

            float upperFade = 1.0 - smoothstep(uFadeStartY, uFadeEndY, y);
            upperFade = upperFade * upperFade * (3.0 - 2.0 * upperFade);
            float alpha;
            if (uSealBottom > 0.5) {
              float solidBase = 1.0 - smoothstep(8.0, 26.0, y);
              alpha = max(solidBase, upperFade * mix(uBaseAlpha, uMaxAlpha, uNight));
            } else {
              float lowerRise = smoothstep(-4.0, uPeakY, y);
              alpha = lowerRise * upperFade * mix(uBaseAlpha, uMaxAlpha, uNight);
            }
            if (alpha <= 0.004) discard;
            gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
          }
        `,
        fog: false,
        transparent: true,
        depthWrite: false,
        side: THREE.FrontSide,
      });
    }

    // Layer 1: Mid-distant Inner Crater Cliff Rim (R ~ 118 m, 64x5 low-poly rocky silhouette)
    const innerCliffCfg = {
      radius: 118,
      radialSegs: 64,
      heightSegs: 5,
      baseFloorY: -6.0,
      minH: 22.0,
      maxH: 37.5,
      minSpanAboveCavern: 14.0,
      radialJitter: 0.11,
      f1: 3, p1: 0.65,
      f2: 7, p2: 2.15,
      f3: 11, p3: 1.05,
      f4: 17, p4: 4.30,
      rf1: 4, rp1: 0.90,
      rf2: 9, rp2: 2.60,
    };
    const innerCliff = new THREE.Mesh(
      buildCraterCliffGeo(innerCliffCfg),
      createCraterCliffMat(0.18, 0.54)
    );
    innerCliff.frustumCulled = false;
    group.add(innerCliff);

    // Layer 2: Far Outer Towering Underground Pit Wall (R ~ 265 m, 64x5 silhouette)
    const outerCliffCfg = {
      radius: 265,
      radialSegs: 64,
      heightSegs: 5,
      baseFloorY: -14.0,
      minH: 64.0,
      maxH: 112.0,
      minSpanAboveCavern: 48.0,
      radialJitter: 0.09,
      f1: 2, p1: 1.95,
      f2: 5, p2: 0.45,
      f3: 9, p3: 3.10,
      f4: 15, p4: 1.75,
      rf1: 3, rp1: 2.10,
      rf2: 7, rp2: 0.55,
    };
    const outerCliff = new THREE.Mesh(
      buildCraterCliffGeo(outerCliffCfg),
      createCraterCliffMat(0.46, 0.78)
    );
    outerCliff.frustumCulled = false;
    group.add(outerCliff);

    // Fog-Gradient Veil 1: Mid-basin aerial haze separating inner & outer rock walls
    const midMist = new THREE.Mesh(
      buildMistCylinderGeo(186, 48, -6.0, 108.0),
      createMistVeilMat({
        peakY: 14.0,
        fadeStartY: 22.0,
        fadeEndY: 100.0,
        baseAlpha: 0.30,
        maxAlpha: 0.42,
        sealBottom: false,
      })
    );
    midMist.renderOrder = -20;
    midMist.frustumCulled = false;
    group.add(midMist);

    // Fog-Gradient Veil 2: Outer horizon-to-sky transition skirt sealing the rim seamlessly into AincradSky
    const outerMist = new THREE.Mesh(
      buildMistCylinderGeo(322, 48, -24.0, 164.0),
      createMistVeilMat({
        peakY: 12.0,
        fadeStartY: 28.0,
        fadeEndY: 158.0,
        baseAlpha: 0.74,
        maxAlpha: 0.84,
        sealBottom: true,
      })
    );
    outerMist.renderOrder = -30;
    outerMist.frustumCulled = false;
    group.add(outerMist);

    // Basin floor skirt below outerGround (y = -0.28) closing south/east/west ground edge gaps
    const basinFloorSkirtMat = new THREE.MeshBasicMaterial({ color: 0x1b3d42, fog: false });
    const basinFloorSkirt = new THREE.Mesh(
      new THREE.RingGeometry(33, 330, 48, 1),
      basinFloorSkirtMat
    );
    basinFloorSkirt.rotation.x = -Math.PI / 2;
    basinFloorSkirt.position.y = -0.28;
    group.add(basinFloorSkirt);

    // Sparse Distant Bioluminescent Mycelium Accents clinging to inner crater cliff ledges (1 draw call)
    const glowPosArr = [];
    const glowColArr = [];
    const glowSizeArr = [];
    const glowPhaseArr = [];
    const glowPalette = [
      [0.24, 0.92, 0.78], // mint-cyan
      [0.22, 0.78, 0.92], // cool turquoise
      [0.34, 0.90, 0.64], // pale aqua-green
    ];
    const clusterCount = 15;
    for (let c = 0; c < clusterCount; c++) {
      // Distribute clusters around the 360° basin rim with organic jitter
      const baseAngle = ((c + 0.35 + (bRand() - 0.5) * 0.48) / clusterCount) * Math.PI * 2;
      const { r: wallR, h: wallH } = sampleCraterProfile(baseAngle, innerCliffCfg);
      const cx = Math.sin(baseAngle) * (wallR - 6.5);
      const cz = Math.cos(baseAngle) * (wallR - 6.5);
      const safeMinY = cavernSafeFloorY(cx, cz, 10.5);
      const minY = Math.max(11.5, safeMinY + 2.2);
      const maxY = Math.max(minY + 3.5, Math.min(wallH - 3.5, 29.5));
      const baseY = lerp(minY, maxY, bRand());
      const dotsInCluster = 3 + Math.floor(bRand() * 3);
      const basePal = glowPalette[c % glowPalette.length];

      for (let k = 0; k < dotsInCluster; k++) {
        const aOff = (bRand() - 0.5) * 0.065;
        const a = baseAngle + aOff;
        const r = sampleCraterProfile(a, innerCliffCfg).r - (5.2 + bRand() * 3.8);
        const px = Math.sin(a) * r;
        const pz = Math.cos(a) * r;
        const py = clamp(baseY + (bRand() - 0.5) * 3.2, Math.max(10.8, cavernSafeFloorY(px, pz, 10.0) + 1.8), wallH - 2.2);
        glowPosArr.push(px, py, pz);
        const tint = 0.86 + bRand() * 0.24;
        glowColArr.push(
          clamp(basePal[0] * tint, 0, 1),
          clamp(basePal[1] * tint, 0, 1),
          clamp(basePal[2] * tint, 0, 1)
        );
        // 1 larger focal cap glow + smaller satellite spores per colony
        glowSizeArr.push(k === 0 ? (5.2 + bRand() * 2.0) : (2.4 + bRand() * 2.1));
        glowPhaseArr.push(bRand() * Math.PI * 2);
      }
    }

    const glowGeo = new THREE.BufferGeometry();
    glowGeo.setAttribute('position', new THREE.Float32BufferAttribute(glowPosArr, 3));
    glowGeo.setAttribute('aColor', new THREE.Float32BufferAttribute(glowColArr, 3));
    glowGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(glowSizeArr, 1));
    glowGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(glowPhaseArr, 1));

    const glowUniforms = {
      uTime: sharedUniforms.uTime,
      uGlowStrength: { value: 0.45 },
      uPixelScale: { value: 360.0 },
    };
    const glowMat = new THREE.ShaderMaterial({
      uniforms: glowUniforms,
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aPhase;
        uniform float uTime;
        uniform float uPixelScale;
        varying vec3 vColor;
        varying float vPulse;
        void main() {
          vColor = aColor;
          vPulse = 0.78 + 0.22 * sin(uTime * 1.15 + aPhase);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(aSize * uPixelScale / max(-mv.z, 1.0), 2.5, 28.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uGlowStrength;
        varying vec3 vColor;
        varying float vPulse;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
          if (d > 1.0) discard;
          float halo = pow(1.0 - d, 2.3);
          float core = pow(1.0 - d, 6.0) * 0.55;
          float a = (halo * 0.65 + core) * vPulse * uGlowStrength;
          gl_FragColor = vec4(vColor * a, a);
        }
      `,
      fog: false,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const glowPoints = new THREE.Points(glowGeo, glowMat);
    glowPoints.renderOrder = -10;
    glowPoints.frustumCulled = false;
    group.add(glowPoints);

    scene.add(group);

    // Scratch colors (zero per-frame allocations)
    const cRockDarkDay = new THREE.Color(0x1d2e33);
    const cRockDarkNight = new THREE.Color(0x091318);
    const cRockLitDay = new THREE.Color(0x465b5f);
    const cRockLitNight = new THREE.Color(0x1b333b);
    const cFogLowDayTint = new THREE.Color(0x698587);
    const cRimGlowDay = new THREE.Color(0x164448);
    const cRimGlowNight = new THREE.Color(0x144b52);
    const cWorkA = new THREE.Color();
    const cWorkB = new THREE.Color();
    const cFogLow = new THREE.Color();
    const cFogHigh = new THREE.Color();

    function update(nowElapsed, nightFactor, fogColorSpace) {
      // Hide when deep inside the enclosed Glow Mat Belt cavern (zero draw cost underground)
      const visible = player.z > -110;
      group.visible = visible;
      if (!visible) return;

      sharedUniforms.uTime.value = nowElapsed;
      sharedUniforms.uNight.value = nightFactor;
      glowUniforms.uPixelScale.value = Math.max(180, lastViewH * lastViewDpr * 0.65);

      // Follow live shared sky + plaza/belt fog parameters across dawn / noon / dusk / night
      const skyLit = sky && sky.lighting ? sky.lighting : null;
      if (skyLit) {
        sharedUniforms.uLightDir.value.copy(skyLit.keyDir);
        if (sharedUniforms.uLightDir.value.y < 0.22) {
          sharedUniforms.uLightDir.value.y = 0.22;
          sharedUniforms.uLightDir.value.normalize();
        }
      }

      // Upper horizon haze tracks live sky.lighting.fogColor blended with plazaFogLiveCol
      cFogHigh.copy(plazaFogLiveCol);
      if (skyLit) {
        cFogHigh.lerp(skyLit.fogColor, 0.58);
      }

      // Lower basin haze blends plaza fog with cooler humid pit-floor tint & beltFogCol
      cWorkA.copy(plazaFogLiveCol).lerp(cFogLowDayTint, 0.45);
      cWorkB.copy(plazaFogLiveCol).lerp(beltFogCol, 0.55);
      cFogLow.copy(cWorkA).lerp(cWorkB, nightFactor);
      if (skyLit) {
        cFogLow.lerp(skyLit.fogColor, 0.22);
      }

      // Rock shadow & lit faces respond smoothly to day/night & live sky hemisphere color
      cWorkA.copy(cRockDarkDay).lerp(cRockDarkNight, nightFactor);
      cWorkB.copy(cRockLitDay).lerp(cRockLitNight, nightFactor);
      if (skyLit) {
        cWorkB.lerp(skyLit.hemiSky, lerp(0.24, 0.16, nightFactor));
      }
      cWorkA.getRGB(sharedUniforms.uRockDark.value, fogColorSpace);
      cWorkB.getRGB(sharedUniforms.uRockLit.value, fogColorSpace);

      cFogLow.getRGB(sharedUniforms.uFogLow.value, fogColorSpace);
      cFogHigh.getRGB(sharedUniforms.uFogHigh.value, fogColorSpace);

      cWorkA.copy(cRimGlowDay).lerp(cRimGlowNight, nightFactor);
      cWorkA.multiplyScalar(lerp(0.28, 0.95, nightFactor));
      cWorkA.getRGB(sharedUniforms.uRimGlow.value, fogColorSpace);

      basinFloorSkirtMat.color.copy(cFogLow);
      glowUniforms.uGlowStrength.value = lerp(0.50, 0.86, nightFactor);
    }

    return { group, update };
  })();

  // Drifting bioluminescent spore motes across the 3 ecological depth bands (increasing density & cooler hue shift)
  const sporeTex = softRadialTexture('rgba(110, 255, 228, 0.95)', 'rgba(60, 220, 200, 0)');
  const sporeCount = 1920; // 420 near (3.2/m) + 640 mid (4.7/m) + 860 deep (6.9/m) in 1 draw call
  const sporeGeo = new THREE.BufferGeometry();
  const sporePos = new Float32Array(sporeCount * 3);
  const sporeCol = new Float32Array(sporeCount * 3);
  const sporePhase = new Float32Array(sporeCount);
  for (let i = 0; i < sporeCount; i++) {
    sporePos[i * 3] = (rand() - 0.5) * 116;
    sporePos[i * 3 + 1] = 0.35 + rand() * 8.0;
    if (i < 420) {
      // Band 1: Near Belt (z -42..-175), mint-cyan
      sporePos[i * 3 + 2] = -42 - rand() * 133;
      sporeCol[i * 3] = 0.50; sporeCol[i * 3 + 1] = 1.00; sporeCol[i * 3 + 2] = 0.89;
    } else if (i < 1060) {
      // Band 2: Mid Belt (z -175..-310), azure-cyan
      sporePos[i * 3 + 2] = -175 - rand() * 135;
      sporeCol[i * 3] = 0.42; sporeCol[i * 3 + 1] = 0.89; sporeCol[i * 3 + 2] = 1.00;
    } else {
      // Band 3: Deep Belt (z -310..-435), pale indigo-cyan
      sporePos[i * 3 + 2] = -310 - rand() * 125;
      sporeCol[i * 3] = 0.56; sporeCol[i * 3 + 1] = 0.72; sporeCol[i * 3 + 2] = 1.00;
    }
    sporePhase[i] = rand() * Math.PI * 2;
  }
  sporeGeo.setAttribute('position', new THREE.BufferAttribute(sporePos, 3));
  sporeGeo.setAttribute('color', new THREE.BufferAttribute(sporeCol, 3));
  // Shared non-vertexColor material preserved for mazeSpores; beltSpores uses vertexColors for 3-band tint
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
  const beltSporeMat = new THREE.PointsMaterial({
    map: sporeTex,
    color: 0xffffff,
    vertexColors: true,
    size: 0.34,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: true,
  });
  const spores = new THREE.Points(sporeGeo, beltSporeMat);
  scene.add(spores);

  // ─── 3b. Far-North Main Excavation Site (x +29..+57, z -424..-381) & West Second Excavation Site ──
  setLoadStage(86, '開啟迷宮門');
  if (!returningViaTeleport) await yieldToPaint();

  const EXCAV_DZ = -262.0; // Relocates main excavation & hidden teleport circle from z -162..-119 to z -424..-381
  const gravelTex = gravelGroundTexture([6, 9]);
  const gravelMat = new THREE.MeshStandardMaterial({
    map: gravelTex,
    emissive: 0x4a504a,
    emissiveMap: gravelTex,
    emissiveIntensity: 0.38,
    roughness: 0.92,
    metalness: 0.04,
  });
  pbr.applyToMaterial(gravelMat, 'outerSoil', {
    repeat: [10, 15], // Reuses #3 Ground036 at ~2.7m compacted gravel scale (0 extra downloads)
    offset: [0.41, 0.27],
    normalScale: [1.05, 1.05],
    roughness: 0.96,
    color: 0x868a82,
    emissive: 0x3b423c,
    emissiveIntensity: 0.28,
    syncEmissiveMap: true,
  });
  const gravelSmallMat = new THREE.MeshStandardMaterial({
    map: gravelTex,
    emissive: 0x4a504a,
    emissiveMap: gravelTex,
    emissiveIntensity: 0.38,
    roughness: 0.92,
    metalness: 0.04,
  });
  pbr.applyToMaterial(gravelSmallMat, 'outerSoil', {
    repeat: [2, 2],
    offset: [0.19, 0.53],
    normalScale: [1.05, 1.05],
    roughness: 0.96,
    color: 0x868a82,
    emissive: 0x3b423c,
    emissiveIntensity: 0.28,
    syncEmissiveMap: true,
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

  // Compacted crushed-gravel pad spanning the relocated far-north east excavation branch (open entry, zero doors/signs)
  const excavPad = new THREE.Mesh(new THREE.BoxGeometry(27.5, 0.05, 42.0), gravelMat);
  excavPad.position.set(43.0, 0.005, -140.5 + EXCAV_DZ);
  excavPad.receiveShadow = true;
  scene.add(excavPad);

  // Irregular gravel/stone edging slabs blending the excavation border naturally into the mycelium belt
  const excavBorderSlabs = [
    [29.4, -124 + EXCAV_DZ, 3.6, 5.2, 0.14], [29.0, -135 + EXCAV_DZ, 3.2, 6.0, -0.18], [29.6, -149 + EXCAV_DZ, 3.8, 5.4, 0.22],
    [35.5, -119.5 + EXCAV_DZ, 6.2, 3.4, -0.12], [46.5, -119.8 + EXCAV_DZ, 7.0, 3.2, 0.16], [37.0, -161.2 + EXCAV_DZ, 6.8, 3.4, 0.08],
  ];
  for (const [bx, bz, bw, bd, ry] of excavBorderSlabs) {
    const pad = new THREE.Mesh(unitBoxGeo, gravelSmallMat);
    pad.scale.set(bw, 0.04, bd);
    pad.position.set(bx, 0.006, bz);
    pad.rotation.y = ry;
    pad.receiveShadow = true;
    scene.add(pad);
  }

  // Reusable Stepped Excavation Pit builder (timber shoring, exposed blocks, spoil mounds, A-frame pulley gantry)
  function buildExcavationPit(cx, cz, pw, pd) {
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);

    // Dark recessed stone-grid pit floor
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(pw, pd), pitFloorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.036;
    floor.receiveShadow = true;
    g.add(floor);

    // Timber shoring retaining walls & corner posts around the pit rim
    const rimH = 0.56;
    const northShore = new THREE.Mesh(unitBoxGeo, woodMat);
    northShore.scale.set(pw + 0.4, rimH, 0.28);
    northShore.position.set(0, rimH * 0.5, -pd * 0.5);
    northShore.castShadow = true;
    g.add(northShore);
    const southShore = new THREE.Mesh(unitBoxGeo, woodMat);
    southShore.scale.set(pw + 0.4, rimH, 0.28);
    southShore.position.set(0, rimH * 0.5, pd * 0.5);
    southShore.castShadow = true;
    g.add(southShore);
    const westShore = new THREE.Mesh(unitBoxGeo, woodMat);
    westShore.scale.set(0.28, rimH, pd + 0.4);
    westShore.position.set(-pw * 0.5, rimH * 0.5, 0);
    westShore.castShadow = true;
    g.add(westShore);
    const eastShore = new THREE.Mesh(unitBoxGeo, woodMat);
    eastShore.scale.set(0.28, rimH, pd + 0.4);
    eastShore.position.set(pw * 0.5, rimH * 0.5, 0);
    eastShore.castShadow = true;
    g.add(eastShore);

    // Timber cross-struts & exposed stone foundation blocks inside pit
    for (const sz of [-pd * 0.26, pd * 0.26]) {
      const strut = new THREE.Mesh(unitBoxGeo, woodMat);
      strut.scale.set(pw, 0.16, 0.18);
      strut.position.set(0, 0.44, sz);
      strut.castShadow = true;
      g.add(strut);
    }
    for (const [rx, rz, rw, rh, rd] of [
      [-1.4, -1.2, 1.8, 0.34, 1.4], [1.5, 0.8, 1.6, 0.28, 1.9], [-0.4, 1.8, 2.2, 0.24, 1.1],
    ]) {
      const block = new THREE.Mesh(unitBoxGeo, ruinWallMat);
      block.scale.set(rw, rh, rd);
      block.position.set(rx * (pw / 6.8), rh * 0.5, rz * (pd / 7.8));
      block.rotation.y = (rx + rz) * 0.12;
      block.castShadow = true;
      block.receiveShadow = true;
      g.add(block);
    }

    // Spoil gravel mounds along east/west rims
    for (const [mx, mz, mr, mh] of [
      [-pw * 0.5 - 0.8, -1.5, 1.35, 0.65], [pw * 0.5 + 0.75, 1.8, 1.4, 0.72],
    ]) {
      const mound = new THREE.Mesh(new THREE.ConeGeometry(mr, mh, 7), gravelSmallMat);
      mound.position.set(mx, mh * 0.5, mz);
      mound.castShadow = true;
      mound.receiveShadow = true;
      g.add(mound);
    }

    // Timber A-frame pulley gantry spanning north-south across pit center
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(unitBoxGeo, woodMat);
      post.scale.set(0.24, 4.4, 0.24);
      post.position.set(side * (pw * 0.5 + 0.2), 2.2, 0);
      post.castShadow = true;
      g.add(post);
      for (const braceDir of [-1, 1]) {
        const brace = new THREE.Mesh(unitBoxGeo, woodMat);
        brace.scale.set(0.14, 1.7, 0.14);
        brace.position.set(side * (pw * 0.5 + 0.2), 0.78, braceDir * 0.65);
        brace.rotation.x = braceDir * 0.55;
        g.add(brace);
      }
    }
    const crossBeam = new THREE.Mesh(unitBoxGeo, woodMat);
    crossBeam.scale.set(pw + 1.2, 0.26, 0.26);
    crossBeam.position.set(0, 4.3, 0);
    crossBeam.castShadow = true;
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
  }

  // Reusable Shallow Test Trench builder
  function buildTestTrench(cx, cz, pw, pd) {
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(pw, pd), pitFloorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.036;
    floor.receiveShadow = true;
    g.add(floor);
    for (const sz of [-pd * 0.5, pd * 0.5]) {
      const plank = new THREE.Mesh(unitBoxGeo, woodMat);
      plank.scale.set(pw + 0.3, 0.42, 0.22);
      plank.position.set(0, 0.21, sz);
      g.add(plank);
    }
    for (const sx of [-pw * 0.5, pw * 0.5]) {
      const plank = new THREE.Mesh(unitBoxGeo, woodMat);
      plank.scale.set(0.22, 0.42, pd + 0.3);
      plank.position.set(sx, 0.21, 0);
      g.add(plank);
    }
    scene.add(g);
    addBoxCollider(cx, cz, pw + 0.4, pd + 0.4);
  }

  // Main Stepped Excavation Pit & Shallow Test Trench (relocated far north)
  buildExcavationPit(41.0, -137.0 + EXCAV_DZ, 6.8, 7.8);
  buildTestTrench(35.0, -148.0 + EXCAV_DZ, 3.8, 3.2);

  // Wooden Scaffolding Rigs (木架/鷹架, reusing unitBoxGeo & woodMat)
  function buildScaffold(cx, cz, w, d, h, ry = 0) {
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    g.rotation.y = ry;
    const hw = w * 0.5, hd = d * 0.5;
    for (const sx of [-hw, hw]) {
      for (const sz of [-hd, hd]) {
        const post = new THREE.Mesh(unitBoxGeo, woodMat);
        post.scale.set(0.20, h, 0.20);
        post.position.set(sx, h * 0.5, sz);
        post.castShadow = true;
        g.add(post);
      }
    }
    // Mid-level plank deck & rails
    const deckY = h * 0.58;
    const deck = new THREE.Mesh(unitBoxGeo, woodMat);
    deck.scale.set(w + 0.35, 0.14, d + 0.35);
    deck.position.set(0, deckY, 0);
    deck.castShadow = true;
    deck.receiveShadow = true;
    g.add(deck);
    for (const sz of [-hd, hd]) {
      const rail = new THREE.Mesh(unitBoxGeo, woodMat);
      rail.scale.set(w + 0.2, 0.10, 0.10);
      rail.position.set(0, deckY + 0.95, sz);
      g.add(rail);
    }
    // Diagonal X-brace on back side
    const diagLen = Math.hypot(w, deckY);
    const diag = new THREE.Mesh(unitBoxGeo, woodMat);
    diag.scale.set(diagLen, 0.10, 0.10);
    diag.position.set(0, deckY * 0.5, -hd);
    diag.rotation.z = Math.atan2(deckY, w);
    g.add(diag);
    // Leaning wooden ladder on front edge
    for (const lx of [-0.36, 0.36]) {
      const rail = new THREE.Mesh(unitBoxGeo, woodMat);
      rail.scale.set(0.08, deckY + 0.6, 0.08);
      rail.position.set(lx, (deckY + 0.2) * 0.5, hd + 0.48);
      rail.rotation.x = -0.24;
      g.add(rail);
    }
    for (let rIdx = 0; rIdx < 6; rIdx++) {
      const ryPos = 0.45 + rIdx * ((deckY - 0.3) / 5);
      const rung = new THREE.Mesh(unitBoxGeo, woodMat);
      rung.scale.set(0.76, 0.06, 0.06);
      rung.position.set(0, ryPos, hd + 0.48 + (deckY * 0.5 - ryPos) * 0.24);
      g.add(rung);
    }
    scene.add(g);
    addBoxCollider(cx, cz, w + 0.6, d + 0.6);
  }
  buildScaffold(51.8, -138.5 + EXCAV_DZ, 2.8, 6.2, 4.6, 0.04);
  buildScaffold(33.2, -136.5 + EXCAV_DZ, 2.4, 5.2, 4.2, -0.06);

  // Half-Buried Ancient Stelae (半埋石碑)
  const steleMoundGeo = new THREE.CylinderGeometry(0.95, 1.45, 0.55, 8);
  function buildHalfBuriedStele(x, z, ry, tiltX, tiltZ, height = 3.2) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry;

    const slab = new THREE.Mesh(unitBoxGeo, ruinWallMat);
    slab.scale.set(1.55, height, 0.48);
    slab.position.set(0, height * 0.36, 0);
    slab.rotation.x = tiltX;
    slab.rotation.z = tiltZ;
    slab.castShadow = true;
    slab.receiveShadow = true;
    g.add(slab);

    // Weathered recessed carved glyph band
    const band = new THREE.Mesh(unitBoxGeo, gateTrimMat);
    band.scale.set(1.18, height * 0.52, 0.52);
    band.position.set(0, height * 0.38, 0);
    band.rotation.x = tiltX;
    band.rotation.z = tiltZ;
    g.add(band);

    // Base rubble mound burying the lower half
    const baseMound = new THREE.Mesh(steleMoundGeo, gravelSmallMat);
    baseMound.position.set(0, 0.24, 0.12);
    baseMound.castShadow = true;
    baseMound.receiveShadow = true;
    g.add(baseMound);

    scene.add(g);
    addCircleCollider(x, z, 1.15);
  }
  buildHalfBuriedStele(34.5, -129.0 + EXCAV_DZ, 0.42, 0.22, 0.28, 3.4);
  buildHalfBuriedStele(48.5, -133.5 + EXCAV_DZ, -0.58, -0.18, -0.34, 3.1);
  buildHalfBuriedStele(38.0, -154.5 + EXCAV_DZ, 0.85, 0.26, -0.22, 2.9);

  // Scattered Relic Crates (散落遺物箱)
  function buildRelicCrateCluster(cx, cz, specs) {
    let maxR = 0.8;
    for (const [ox, oy, oz, sx, sy, sz, ry] of specs) {
      const box = new THREE.Mesh(unitBoxGeo, crateMat);
      box.scale.set(sx, sy, sz);
      box.position.set(cx + ox, oy + sy * 0.5, cz + oz);
      box.rotation.y = ry;
      box.castShadow = true;
      box.receiveShadow = true;
      scene.add(box);
      // Iron corner straps
      const band = new THREE.Mesh(unitBoxGeo, ironBandMat);
      band.scale.set(sx + 0.04, 0.12, sz + 0.04);
      band.position.set(cx + ox, oy + sy * 0.82, cz + oz);
      band.rotation.y = ry;
      scene.add(band);
      maxR = Math.max(maxR, Math.hypot(ox, oz) + Math.max(sx, sz) * 0.55);
    }
    addCircleCollider(cx, cz, maxR * 0.82);
  }
  buildRelicCrateCluster(33.2, -124.5 + EXCAV_DZ, [
    [0, 0, 0, 1.25, 0.95, 1.05, 0.18],
    [1.15, 0, 0.45, 0.95, 0.80, 0.95, -0.32],
    [0.12, 0.95, -0.06, 0.82, 0.68, 0.78, 0.48],
  ]);
  buildRelicCrateCluster(47.2, -126.5 + EXCAV_DZ, [
    [0, 0, 0, 1.35, 1.0, 1.1, -0.24],
    [-1.1, 0, 0.55, 0.9, 0.72, 0.9, 0.22],
  ]);
  buildRelicCrateCluster(42.5, -146.5 + EXCAV_DZ, [
    [0, 0, 0, 1.15, 0.85, 0.95, 0.35],
    [0.95, 0, -0.5, 0.85, 0.70, 0.85, -0.15],
  ]);
  buildRelicCrateCluster(52.5, -146.2 + EXCAV_DZ, [
    [0, 0, 0, 1.1, 0.9, 1.0, 0.12],
  ]);

  // Reusable work-lantern builder (optionally uses emissive halo sprite instead of PointLight to hold light budget)
  const lampBulbGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.28, 8);
  function buildWorkLantern(lx, lz, armDir = 1, withPointLight = true) {
    const post = new THREE.Mesh(unitBoxGeo, woodMat);
    post.scale.set(0.16, 2.5, 0.16);
    post.position.set(lx, 1.25, lz);
    scene.add(post);
    const arm = new THREE.Mesh(unitBoxGeo, woodMat);
    arm.scale.set(0.55, 0.12, 0.12);
    arm.position.set(lx + armDir * 0.22, 2.42, lz);
    scene.add(arm);
    const lamp = new THREE.Mesh(lampBulbGeo, warmLampMat);
    lamp.position.set(lx + armDir * 0.44, 2.22, lz);
    scene.add(lamp);
    if (withPointLight) {
      const pt = new THREE.PointLight(0xf0be78, 4.2, 21, 1.35);
      pt.position.set(lx + armDir * 0.44, 2.25, lz);
      scene.add(pt);
    } else {
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: fakeGlowTex,
        color: 0xffd28c,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }));
      halo.position.set(lx + armDir * 0.44, 2.22, lz);
      halo.scale.setScalar(3.2);
      scene.add(halo);
    }
    addCircleCollider(lx, lz, 0.32);
  }

  // Two subtle warm excavation work-lanterns relocated with Main Excavation Site (+0 net PointLights)
  buildWorkLantern(45.2, -126.5 + EXCAV_DZ, 1, true);
  buildWorkLantern(38.6, -146.5 + EXCAV_DZ, 1, true);

  // Low crumbled stone wall partially screening the deepest back corner (no signs, natural ruin cover)
  const excavScreenWall = new THREE.Mesh(unitBoxGeo, ruinWallMat);
  excavScreenWall.scale.set(4.0, 2.4, 0.95);
  excavScreenWall.position.set(43.5, 1.2, -150.5 + EXCAV_DZ);
  excavScreenWall.rotation.y = 0.22;
  excavScreenWall.castShadow = true;
  excavScreenWall.receiveShadow = true;
  scene.add(excavScreenWall);
  addBoxCollider(43.5, -150.5 + EXCAV_DZ, 4.1, 1.35);

  // ── West Second Excavation Site (西側第二挖掘區：x -54..-30, z -264..-230，規模略小、共用構件) ──
  const westExcavPad = new THREE.Mesh(unitBoxGeo, gravelMat);
  westExcavPad.scale.set(23.5, 0.05, 33.0);
  westExcavPad.position.set(-42.0, 0.005, -247.0);
  westExcavPad.receiveShadow = true;
  scene.add(westExcavPad);
  for (const [bx, bz, bw, bd, ry] of [
    [-30.0, -236.0, 3.2, 5.0, -0.15],
    [-29.8, -254.0, 3.4, 4.8, 0.18],
    [-38.0, -230.2, 5.8, 3.0, 0.12],
    [-45.5, -263.8, 6.2, 3.0, -0.10],
  ]) {
    const pad = new THREE.Mesh(unitBoxGeo, gravelSmallMat);
    pad.scale.set(bw, 0.04, bd);
    pad.position.set(bx, 0.006, bz);
    pad.rotation.y = ry;
    pad.receiveShadow = true;
    scene.add(pad);
  }
  buildExcavationPit(-42.5, -247.5, 5.4, 6.2);
  buildTestTrench(-36.0, -256.5, 3.2, 2.8);
  buildScaffold(-49.8, -246.0, 2.4, 5.2, 4.2, -0.05);
  buildHalfBuriedStele(-35.2, -238.5, -0.45, 0.20, -0.26, 3.1);
  buildHalfBuriedStele(-48.5, -257.5, 0.62, -0.18, 0.30, 2.8);
  buildRelicCrateCluster(-34.8, -234.0, [
    [0, 0, 0, 1.2, 0.90, 1.0, -0.22],
    [-1.05, 0, 0.42, 0.9, 0.76, 0.9, 0.28],
    [0.08, 0.90, -0.05, 0.78, 0.64, 0.74, -0.40],
  ]);
  buildRelicCrateCluster(-46.8, -236.5, [
    [0, 0, 0, 1.25, 0.95, 1.05, 0.24],
    [1.05, 0, 0.48, 0.88, 0.72, 0.88, -0.18],
  ]);
  buildRelicCrateCluster(-43.0, -257.0, [
    [0, 0, 0, 1.15, 0.85, 0.95, -0.32],
    [-0.92, 0, -0.45, 0.82, 0.68, 0.82, 0.16],
  ]);
  // +1 warm PointLight (+1 of +4 total budget) & +1 emissive-halo-only lantern (0 extra PointLights)
  buildWorkLantern(-38.2, -237.5, -1, true);
  buildWorkLantern(-46.2, -254.0, 1, false);


  // ─── 3c. Hidden Overworld Teleport Circle (挖掘場最深處隱藏傳送陣) ───────
  // Concealed behind ruin wall (43.5, -412.5) at deepest Excavation corner (48.0, -417.0):
  // NO road signs, NO main-path markers; stays dormant until player approaches <= 4.0 m.
  const owTpX = SPEC.teleportCircle.overworld.x;
  const owTpZ = SPEC.teleportCircle.overworld.z;
  const tpCircleTex = teleportCircleTexture();
  const tpPillarTex = teleportPillarTexture();
  const tpParticleTex = softRadialTexture(
    'rgba(182, 248, 255, 0.96)',
    'rgba(48, 178, 255, 0)',
    0.42,
    'rgba(96, 218, 255, 0.56)'
  );
  const overworldTeleportCircle = buildTeleportCircle({
    x: owTpX,
    z: owTpZ,
    stoneMat: ruinWallMat,
    circleTex: tpCircleTex,
    pillarTex: tpPillarTex,
    particleTex: tpParticleTex,
    isReturn: false,
  });
  scene.add(overworldTeleportCircle.group);

  // Weathered rock boulders & mycelium rim framing the secluded north/east/west corner behind the circle
  const cornerBoulders = [
    [2.7, -0.5, 1.35, 1.55, 0.4],
    [-2.5, -1.1, 1.25, 1.35, -0.5],
    [0.2, -2.5, 1.55, 1.85, 0.2],
    [1.9, -2.0, 1.15, 1.25, 0.8],
    [-1.7, -2.2, 1.05, 1.10, -0.7],
  ];
  const cornerFrameGroup = new THREE.Group();
  cornerFrameGroup.position.set(owTpX, 0, owTpZ);
  for (const [bx, bz, br, bh, ry] of cornerBoulders) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(br, 0), ruinWallMat);
    rock.scale.set(1.05, bh / br, 0.92);
    rock.position.set(bx, bh * 0.42, bz);
    rock.rotation.set(0.25, ry, 0.18);
    rock.castShadow = true;
    rock.receiveShadow = true;
    cornerFrameGroup.add(rock);
  }
  addCircleCollider(owTpX + 2.8, owTpZ - 0.6, 1.25);
  addCircleCollider(owTpX - 2.6, owTpZ - 1.2, 1.15);
  addCircleCollider(owTpX + 0.2, owTpZ - 2.6, 1.45);

  for (const [mx, mz, sc, tiltZ] of [
    [-2.0, 0.4, 0.95, -0.34], [-1.5, -1.3, 0.82, -0.22],
    [2.0, 0.6, 0.88, 0.36], [1.6, -1.4, 0.78, 0.28], [0.1, -1.8, 0.90, 0.12],
  ]) {
    const mGroup = new THREE.Group();
    mGroup.position.set(mx, 0, mz);
    mGroup.rotation.z = tiltZ;
    mGroup.rotation.y = rand() * Math.PI * 2;
    addMushroom(mGroup, {
      stemMat,
      capMat: glowingCapMats[0],
      h: sc * 1.15,
      scale: sc,
      withRing: sc >= 0.5,
      jitterX: 0.92 + rand() * 0.16,
      jitterZ: 0.92 + rand() * 0.16,
      castShadow: sc >= 0.45,
    });
    cornerFrameGroup.add(mGroup);
  }
  scene.add(cornerFrameGroup);

  // ─── 3d. Overworld Wild Strain Gathering Points (7 spots: 5 belt + 2 excavation) ──
  // Spots are a renewable feedstock source: each yields x2 wild strains and
  // regrows STRAIN_RESPAWN_SEC after gathering. collectedStrains is kept as a
  // first-discovery survey record only; it no longer blocks re-gathering.
  const collectedStrains = loadCollectedStrains();
  const wildStrainRockGeo = new THREE.DodecahedronGeometry(0.46, 0);
  const wildStrainRockMat = new THREE.MeshStandardMaterial({
    map: ruinWallMat.map,
    emissive: 0x16282b,
    emissiveMap: ruinWallMat.map,
    emissiveIntensity: 0.30,
    roughness: 0.90,
    metalness: 0.05,
  });
  const strainHaloTex = softRadialTexture(
    'rgba(255, 255, 255, 0.88)',
    'rgba(255, 255, 255, 0)',
    0.40,
    'rgba(255, 255, 255, 0.34)'
  );
  const fieldInteractables = [
    ['overworld_strain_1', -24.5, -182.0, '外環濕原野生菌株'],
    ['overworld_strain_2', 31.0, -274.5, '古跡裂隙野生菌株'],
    ['overworld_strain_3', -20.0, -368.0, '深帶幽光野生菌株'],
    ['overworld_strain_4', 14.0, -228.0, '中帶岩縫野生菌株'],
    ['overworld_strain_5', -16.0, -330.0, '深帶岩縫野生菌株'],
    ['excavation_strain_1', 34.0, -388.0, '挖掘場野生菌株'],
    ['excavation_strain_2', -33.5, -238.0, '西側挖掘區野生菌株'],
  ].map(([id, x, z, subtitle]) => createWildStrainSpot({
    id,
    x,
    z,
    subtitle,
    parentGroup: scene,
    stemGeo,
    capGeo,
    gillGeo,
    gillMat,
    stemMat,
    rockGeo: wildStrainRockGeo,
    rockMat: wildStrainRockMat,
    haloTex: strainHaloTex,
    addCircleCollider,
    collected: false,
  }));

  // ─── Spatial Ray-Integrated Fog (視線介質空間化霧) ────────────────────────
  // Exact analytical 1D ray integral along world Z across Plaza / Gate / 3-band Glow Mat Belt.
  const spatialFogUniforms = {
    uSpatialCamPos: { value: new THREE.Vector3() },
    uPlazaFogColor: { value: new THREE.Color() },
    uGateFogColor: { value: new THREE.Color() },
    uBeltFogColor: { value: new THREE.Color() },
    uMidBeltFogColor: { value: new THREE.Color() },
    uDeepBeltFogColor: { value: new THREE.Color() },
    uPlazaFogDensity: { value: SPEC.zones.plaza.fogDensity },
    uGateFogDensity: { value: 0.011 },
    uBeltFogDensity: { value: SPEC.zones.belt.fogDensity },
    uDeepBeltFogAdd: { value: 0.007 },
  };

  const patchedFogMaterials = new Set();
  function applySpatialFog(mat) {
    if (!mat || patchedFogMaterials.has(mat)) return;
    if (mat.fog === false || mat.isShaderMaterial) return;
    patchedFogMaterials.add(mat);
    const isAdditive = mat.blending === THREE.AdditiveBlending;
    const isSprite = Boolean(mat.isSpriteMaterial);
    const cacheKey = isSprite
      ? (isAdditive ? 'floor005-ow-spatial-fog-sprite-add-v2' : 'floor005-ow-spatial-fog-sprite-v2')
      : (isAdditive ? 'floor005-ow-spatial-fog-add-v2' : 'floor005-ow-spatial-fog-v2');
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
            uniform vec3 uMidBeltFogColor;
            uniform vec3 uDeepBeltFogColor;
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

            float sfBeltFrac = sfAvgRamp( sfU0, sfU1, 40.0, 43.0 );
            float sfGateEnter = sfAvgRamp( sfU0, sfU1, 30.0, 32.0 );
            float sfGateFrac = max( 0.0, sfGateEnter - sfBeltFrac );
            float sfPlazaFrac = max( 0.0, 1.0 - sfGateEnter );
            float sfDeepBeltFrac = sfAvgRamp( sfU0, sfU1, 62.0, 420.0 );
            float sfMidEcoFrac = sfAvgRamp( sfU0, sfU1, 160.0, 200.0 );
            float sfDeepEcoFrac = sfAvgRamp( sfU0, sfU1, 295.0, 340.0 );

            float sfTauPlaza = sfRayLen * sfPlazaFrac * uPlazaFogDensity;
            float sfTauGate = sfRayLen * sfGateFrac * uGateFogDensity;
            float sfTauBelt = sfRayLen * ( sfBeltFrac * uBeltFogDensity + sfDeepBeltFrac * uDeepBeltFogAdd );
            float sfTauTotal = sfTauPlaza + sfTauGate + sfTauBelt;

            vec3 sfBeltColorLive = mix( uBeltFogColor, uMidBeltFogColor, sfMidEcoFrac );
            sfBeltColorLive = mix( sfBeltColorLive, uDeepBeltFogColor, sfDeepEcoFrac );

            vec3 sfFogColor = (
              uPlazaFogColor * sfTauPlaza +
              uGateFogColor * sfTauGate +
              sfBeltColorLive * sfTauBelt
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

  // ─── Cross-Page Landing Flag & Initial Spawn Resolution ──────────────────
  const SPAWN = { x: 0, z: 12.5, yaw: 0, pitch: 0.04 };
  const landedAtExcavation = arrivalFlag && arrivalFlag.dest === 'overworld_excavation';
  const landedFromObelisk = arrivalFlag && arrivalFlag.dest === 'overworld_plaza';
  const player = landedAtExcavation
    ? { ...SPEC.teleportCircle.overworldReturn }
    : { ...SPAWN };

  // ─── Shared BGM + Browser Autoplay Handling + Gate SFX ───────────────────
  let audioActivated = false;
  let soundOn = !loadAudioMuted();
  let fallbackActive = false;
  let ac = null, sfxMaster = null, fallbackGain = null, fallbackFilter = null, fallbackOsc = null;
  let steamLoopSrc = null, steamLoopFilter = null, steamLoopGain = null;
  let currentBgmTrack = landedAtExcavation ? 'plains' : 'town';
  let lastBgmIntensity = 1.0;
  let fumigationSfxUntil = 0;

  const STEAM_LOOP_MAX_GAIN = 0.06;
  const BGM_DUCK_MIN = 0.55;
  const BGM_DUCK_THRESHOLD = 0.025;

  const bgm = new BgmCrossfader({
    tracks: {
      town: '../floor-001/audio/floor-001-town-beginnings.ogg',
      plains: '../floor-001/audio/floor-001-emerald-plains.ogg',
      combat: '../floor-001/audio/floor-001-field-combat.ogg',
    },
    baseVolumes: { town: 0.40, plains: 0.48, combat: 0.52 },
    fadeInMs: 1800,
    fadeOutMs: 1400,
    onFallback: () => {
      fallbackActive = true;
      startFallbackBed();
      updateBgmHud();
    },
  });
  bgm.setMuted(!soundOn);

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

  let sceneSfxDuckUntil = 0;
  const sfx = createFloor005Sfx({
    getContext: () => (audioActivated ? ensureWebAudio() : null),
    getMaster: () => sfxMaster,
    isEnabled: () => audioActivated && soundOn,
  });
  sfx.setSceneDuck((ms) => {
    sceneSfxDuckUntil = Math.max(sceneSfxDuckUntil, performance.now() + ms);
  });

  let syncGoalSummary = () => {};

  function setQuestFlag(id, value = true) {
    const before = hasQuestFlag(id);
    const ok = setQuestFlagBase(id, value);
    const after = hasQuestFlag(id);
    if (ok && after && !before) {
      sfx.play('questFlag');
    }
    if (ok) syncGoalSummary();
    return ok;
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

  function playGatherChime() {
    if (!audioActivated || !soundOn) return;
    const ctx = ensureWebAudio();
    if (!ctx) return;
    const t = ctx.currentTime;
    for (const [freq, delay, amp, dur] of [[523.3, 0.0, 0.06, 0.36], [659.3, 0.09, 0.06, 0.42]]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(amp, t + delay);
      g.gain.exponentialRampToValueAtTime(0.0001, t + delay + dur);
      o.connect(g).connect(sfxMaster);
      o.start(t + delay);
      o.stop(t + delay + dur + 0.04);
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
    if (!soundOn) {
      $('hud-bgm').textContent = '已靜音';
      setButtonLabel('btn-sound', '🔇', '聲音：靜音', '靜音');
      $('btn-sound').classList.remove('on');
    } else if (!audioActivated) {
      $('hud-bgm').textContent = '待點擊啟動';
      setButtonLabel('btn-sound', '🔈', '聲音：點擊啟動', '啟動');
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
    soundOn = true;
    saveAudioMuted(false);
    $('audio-banner').classList.add('hidden');
    document.body.classList.add('audio-activated');
    ensureWebAudio();
    ensureSteamLoop();
    if (sfxMaster) sfxMaster.gain.value = 0.85;
    bgm.setMuted(false);
    bgm.unlock();
    bgm.play(currentBgmTrack, { fadeInMs: 2200 });
    updateBgmHud();
  }

  if (!soundOn) {
    $('audio-banner').classList.add('hidden');
    document.body.classList.add('audio-activated');
  }
  updateBgmHud();

  function updateSceneAudioMix(gateSteamDepth, outerMix) {
    const nowMs = performance.now();
    const sfxDuck = (audioActivated && soundOn && (nowMs < fumigationSfxUntil || nowMs < sceneSfxDuckUntil)) ? 0.8 : 0;
    const duckDepth = Math.max(gateSteamDepth, sfxDuck);
    const targetBgmIntensity = lerp(1.0, BGM_DUCK_MIN, duckDepth);

    if (steamLoopGain && steamLoopFilter && ac) {
      const now = ac.currentTime;
      const targetSteamGain = (audioActivated && soundOn) ? gateSteamDepth * STEAM_LOOP_MAX_GAIN : 0;
      const targetSteamFreq = lerp(820, 1140, gateSteamDepth);
      steamLoopGain.gain.setTargetAtTime(targetSteamGain, now, targetSteamGain > 0 ? 0.22 : 0.16);
      steamLoopFilter.frequency.setTargetAtTime(targetSteamFreq, now, 0.28);
    }

    if (audioActivated && soundOn) {
      const atRestEndpoint = (targetBgmIntensity >= 1.0 - 0.0005 && lastBgmIntensity < 1.0 - 0.0005)
        || (targetBgmIntensity <= BGM_DUCK_MIN + 0.001 && lastBgmIntensity > BGM_DUCK_MIN + 0.001);
      if (Math.abs(targetBgmIntensity - lastBgmIntensity) >= BGM_DUCK_THRESHOLD || atRestEndpoint) {
        const fadeMs = targetBgmIntensity < lastBgmIntensity ? 650 : 850;
        lastBgmIntensity = targetBgmIntensity;
        bgm.setIntensity(targetBgmIntensity, fadeMs);
      }
    }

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
  const inventory = loadInventory();
  let saoUi = null;
  let dialogueOpen = false;
  let dialogueState = null;

  function isNearCultureVat() {
    return Math.hypot(player.x - CULTURE_VAT_POS.x, player.z - CULTURE_VAT_POS.z) <= CULTURE_INTERACT_RADIUS;
  }

  function getNearNpc() {
    if (culture.panelOpen || dialogueOpen || isTeleportTransitionActive()) return null;
    let best = null;
    let bestDist = Infinity;
    for (const npc of npcs) {
      const d = Math.hypot(player.x - npc.x, player.z - npc.z);
      if (d <= NPC_INTERACT_RADIUS && d < bestDist) {
        best = npc;
        bestDist = d;
      }
    }
    return best;
  }

  function getNearestInteractCandidate() {
    if (culture.panelOpen || dialogueOpen || isTeleportTransitionActive()) return null;
    let best = null;
    const consider = (type, dist, payload) => {
      if (best === null || dist < best.dist) {
        best = { type, dist, ...payload };
      }
    };
    const nearNpc = getNearNpc();
    if (nearNpc) {
      consider('npc', Math.hypot(player.x - nearNpc.x, player.z - nearNpc.z), { npc: nearNpc });
    }
    if (isNearCultureVat()) {
      consider('vat', Math.hypot(player.x - CULTURE_VAT_POS.x, player.z - CULTURE_VAT_POS.z), {});
    }
    if (isNearTeleportCircle()) {
      consider(
        'teleport',
        Math.hypot(player.x - SPEC.teleportCircle.overworld.x, player.z - SPEC.teleportCircle.overworld.z),
        {}
      );
    }
    const nearGather = getNearGatherable();
    if (nearGather) {
      consider('gather', Math.hypot(player.x - nearGather.x, player.z - nearGather.z), { item: nearGather });
    }
    return best;
  }

  function isGateBlocked() {
    return loadingActive || loginActive || isTeleportTransitionActive();
  }

  window.addEventListener('keydown', (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.code === 'Escape' && saoUi && saoUi.isMenuOpen()) {
      e.preventDefault();
      saoUi.closeMenu(false);
      return;
    }
    if (e.code === 'Escape' && dialogueOpen) {
      e.preventDefault();
      closeDialogue();
      return;
    }
    if (e.code === 'Escape' && culture.panelOpen) {
      e.preventDefault();
      closeCulturePanel();
      return;
    }
    if (e.code === 'KeyM' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (!isGateBlocked() && !culture.panelOpen && !dialogueOpen && saoUi) {
        e.preventDefault();
        // Opening the menu needs a free cursor: leave pointer lock first.
        if (!saoUi.isMenuOpen()) pointerLook.release();
        saoUi.toggleMenu();
        return;
      }
    }
    if (e.code === 'Space' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (!isCameraControlBlocked()) {
        e.preventDefault();
        jump.tryJump();
        return;
      }
    }
    if ((e.code === 'Enter' || e.code === 'NumpadEnter') && dialogueOpen && !e.repeat) {
      const targetBtn = e.target instanceof HTMLElement ? e.target.closest('#npc-dialog button') : null;
      if (!targetBtn) {
        e.preventDefault();
        advanceDialogue();
      }
      return;
    }
    if (e.code === 'KeyR' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (!isCameraControlBlocked()) {
        e.preventDefault();
        recenterCamera();
        return;
      }
    }
    if (e.code === 'KeyE' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (isGateBlocked() || (saoUi && saoUi.isMenuOpen())) return;
      if (dialogueOpen) {
        e.preventDefault();
        advanceDialogue();
        return;
      }
      if (culture.panelOpen) {
        e.preventDefault();
        closeCulturePanel();
        return;
      }
      const nearest = getNearestInteractCandidate();
      if (nearest) {
        e.preventDefault();
        if (nearest.type === 'npc') {
          openDialogue(nearest.npc.id);
        } else if (nearest.type === 'vat') {
          handleVatInteract();
        } else if (nearest.type === 'teleport') {
          handleTeleportInteract();
        } else if (nearest.type === 'gather') {
          handleGatherInteract();
        }
        return;
      }
      e.preventDefault();
      showNoInteractTargetHint();
      return;
    }
    if (culture.panelOpen || dialogueOpen || (saoUi && saoUi.isMenuOpen()) || isGateBlocked()) return;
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
  const DOUBLE_TAP_MAX_MS = 340;
  const DOUBLE_TAP_MAX_DIST_PX = 44;
  const TAP_MAX_DURATION_MS = 280;
  const TAP_MAX_MOVE_PX = 18;
  let cameraRecenterActive = false;
  let lookTapStart = null;
  let lastLookTap = null;

  function isCameraControlBlocked() {
    return (
      culture.panelOpen ||
      dialogueOpen ||
      (saoUi && saoUi.isMenuOpen()) ||
      isGateBlocked()
    );
  }

  function recenterCamera() {
    if (isCameraControlBlocked()) return false;
    cameraRecenterActive = true;
    return true;
  }

  // Pointer Lock mouse look (desktop): tap the scene to lock, ESC releases.
  // Drag-look below stays as the pre-lock / unsupported fallback; while
  // locked the pointerdown drag path is bypassed.
  const pointerLook = createPointerLook(canvas, {
    isActive: () => !isCameraControlBlocked(),
    hintEl: document.getElementById('plock-hint'),
    onLook: (dx, dy) => {
      if (dx !== 0 || dy !== 0) cameraRecenterActive = false;
      player.yaw -= dx * 0.0042;
      player.pitch = clamp(player.pitch - dy * 0.0032, -1.05, 1.15);
    },
  });

  // Jump: vertical offset only; horizontal collision is unchanged, so a
  // jump can never cross a wall or enter a building collider.
  const jump = createJump();
  const jumpBtnEl = document.getElementById('btn-jump');
  if (jumpBtnEl) {
    jumpBtnEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!isCameraControlBlocked()) jump.tryJump();
    });
  }

  function resetTouchControls() {
    movePointer = null;
    lookPointer = null;
    stickOrigin = null;
    stickMove = { x: 0, y: 0 };
    lookTapStart = null;
    lastLookTap = null;
    stickEl.style.display = 'none';
    knobEl.style.transform = '';
    for (const k of Object.keys(pointerPos)) delete pointerPos[k];
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (culture.panelOpen || dialogueOpen || (saoUi && saoUi.isMenuOpen()) || isGateBlocked()) return;
    // While pointer-locked, mouse look is driven by movementX/Y instead.
    if (e.pointerType === 'mouse' && document.pointerLockElement === canvas) return;
    const isTouch = e.pointerType === 'touch';
    if (isTouch && e.clientX < (canvas.clientWidth || window.innerWidth) * 0.5 && movePointer === null) {
      movePointer = e.pointerId;
      stickOrigin = { x: e.clientX, y: e.clientY };
      stickEl.style.display = 'block';
      stickEl.style.left = `${e.clientX - 58}px`;
      stickEl.style.top = `${e.clientY - 58}px`;
    } else if (lookPointer === null) {
      lookPointer = e.pointerId;
      lookTapStart = isTouch
        ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 }
        : null;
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
      const moveDx = e.clientX - prev.x;
      const moveDy = e.clientY - prev.y;
      if (lookTapStart && lookTapStart.id === e.pointerId) {
        lookTapStart.moved += Math.hypot(moveDx, moveDy);
      }
      if (moveDx !== 0 || moveDy !== 0) {
        cameraRecenterActive = false;
      }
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
    if (e.pointerId === lookPointer) {
      if (e.type === 'pointerup' && lookTapStart && lookTapStart.id === e.pointerId) {
        const now = performance.now();
        const dtTap = now - lookTapStart.t;
        const totalMove = Math.max(
          lookTapStart.moved,
          Math.hypot(e.clientX - lookTapStart.x, e.clientY - lookTapStart.y)
        );
        if (dtTap <= TAP_MAX_DURATION_MS && totalMove <= TAP_MAX_MOVE_PX) {
          if (
            lastLookTap &&
            now - lastLookTap.t <= DOUBLE_TAP_MAX_MS &&
            Math.hypot(e.clientX - lastLookTap.x, e.clientY - lastLookTap.y) <= DOUBLE_TAP_MAX_DIST_PX
          ) {
            lastLookTap = null;
            recenterCamera();
          } else {
            lastLookTap = { x: e.clientX, y: e.clientY, t: now };
          }
        } else {
          lastLookTap = null;
        }
      } else if (e.type !== 'pointerup') {
        lastLookTap = null;
      }
      lookTapStart = null;
      lookPointer = null;
    }
    delete pointerPos[e.pointerId];
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('dblclick', (e) => {
    if (isCameraControlBlocked()) return;
    e.preventDefault();
    recenterCamera();
  });

  function resolveCollisions(nx, nz, prevX, prevZ) {
    const pr = 0.55;
    const gateInnerHalf = SPEC.gateHalfW - pr;
    const maxR = SPEC.plazaRadius - 1.15;

    const enforceWorldBounds = (x, z, fromZ) => {
      const inGateX = Math.abs(x) < gateInnerHalf;
      if (fromZ >= SPEC.gateSouthZ && z < SPEC.gateSouthZ && !inGateX) {
        z = SPEC.gateSouthZ;
      } else if (fromZ <= SPEC.gateNorthZ && z > SPEC.gateNorthZ && !inGateX) {
        z = SPEC.gateNorthZ;
      }

      if (z >= SPEC.gateSouthZ) {
        const r = Math.hypot(x, z);
        if (r > maxR && !(z < -26 && inGateX)) {
          const s = maxR / r;
          x *= s;
          z *= s;
        }
      } else if (z > SPEC.gateNorthZ) {
        x = clamp(x, -gateInnerHalf, gateInnerHalf);
      } else {
        x = clamp(x, -SPEC.beltHalfW, SPEC.beltHalfW);
        z = Math.max(z, SPEC.beltMinZ);
      }
      return [x, z];
    };

    [nx, nz] = enforceWorldBounds(nx, nz, prevZ);

    for (const c of circleColliders) {
      const dx = nx - c.x, dz = nz - c.z;
      const d = Math.hypot(dx, dz), min = c.r + pr;
      if (d < min && d > 1e-4) {
        nx = c.x + (dx / d) * min;
        nz = c.z + (dz / d) * min;
      }
    }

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

    [nx, nz] = enforceWorldBounds(nx, nz, prevZ);
    return [clamp(nx, -SPEC.beltHalfW, SPEC.beltHalfW), clamp(nz, SPEC.beltMinZ, SPEC.plazaRadius - 1.2)];
  }

  // ─── HUD & Buttons ───────────────────────────────────────────────────────
  const hudEl = $('hud');
  const hudToggle = $('hud-toggle');
  const hudGoalSummaryEl = $('hud-goal-summary');
  const portraitGuideCard = $('portrait-guide-card');
  const portraitGuideGoalEl = $('portrait-guide-goal');
  const portraitGuideCloseBtn = $('portrait-guide-close');
  const portraitGuideOkBtn = $('portrait-guide-ok');

  syncGoalSummary = () => {
    if (!hudGoalSummaryEl && !portraitGuideGoalEl) return;
    const bossSnap = loadBossState(3);
    const inhibitorCount = Math.max(0, inventory.get(INHIBITOR_ITEM_NAME) || 0);
    const rewardGranted = Boolean(bossSnap.rewardGranted || (inventory.get(BUCKLER_ITEM_NAME) || 0) > 0);
    const questProgress = deriveQuestProgress({
      inventory,
      collectedStrains,
      boss: { ...bossSnap, maxHp: 3 },
    });
    const goalText = getCurrentGoalSummary(questProgress, {
      page: 'overworld',
      inhibitorCount,
      bossState: bossSnap.state,
      bossHp: bossSnap.hp,
      bossMaxHp: 3,
      rewardGranted,
    });
    if (hudGoalSummaryEl) hudGoalSummaryEl.textContent = goalText;
    if (portraitGuideGoalEl) portraitGuideGoalEl.textContent = goalText;
  };
  syncGoalSummary();

  if (portraitGuideCard) {
    const dismissPortraitGuide = (e) => {
      if (e) e.stopPropagation();
      portraitGuideCard.hidden = true;
      savePortraitGuideDismissed(true);
      sfx.play('uiClose');
    };
    portraitGuideCard.addEventListener('pointerdown', (e) => e.stopPropagation());
    portraitGuideCard.addEventListener('click', (e) => e.stopPropagation());
    if (portraitGuideCloseBtn) portraitGuideCloseBtn.addEventListener('click', dismissPortraitGuide);
    if (portraitGuideOkBtn) portraitGuideOkBtn.addEventListener('click', dismissPortraitGuide);
    if (!loadPortraitGuideDismissed()) {
      portraitGuideCard.hidden = false;
    }
  }

  if (hudEl && hudToggle) {
    const setHudExpanded = (expanded) => {
      hudEl.classList.toggle('expanded', expanded);
      hudToggle.setAttribute('aria-expanded', String(expanded));
      hudToggle.setAttribute('aria-label', expanded ? '收合環境詳細資訊' : '展開環境詳細資訊');
      const ico = hudToggle.querySelector('.hud-toggle-icon');
      if (ico) ico.textContent = expanded ? '▴' : '▾';
      if (expanded) syncGoalSummary();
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

  const NO_INTERACT_HINT_COOLDOWN_MS = 1500;
  let lastNoInteractHintAt = -Infinity;
  function showNoInteractTargetHint() {
    const now = performance.now();
    if (now - lastNoInteractHintAt < NO_INTERACT_HINT_COOLDOWN_MS) return false;
    lastNoInteractHintAt = now;
    showHint('附近沒有可互動的物件', 1500);
    return true;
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
    saveAudioMuted(!soundOn);
    if (!soundOn) {
      fumigationSfxUntil = 0;
      sceneSfxDuckUntil = 0;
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
    if (isGateBlocked()) return;
    if (saoUi && saoUi.isMenuOpen()) saoUi.closeMenu(true);
    if (dialogueOpen) closeDialogue();
    if (culture.panelOpen) closeCulturePanel();
    keys.clear();
    resetTouchControls();
    cameraRecenterActive = false;
    Object.assign(player, SPAWN);
    footstepDist = 0;
    smoothLookNorth = computeLookNorth();
    lastZoneKey = 'plaza';
    lastOutside = false;
    switchZoneBgm('town');
    updateBgmHud();
    syncTeleportUi(true);
    syncGatherUi(true);
    syncNpcUi(true);
    syncCultureUi(true);
    syncHudDisplay('plaza', 0, 0, 0, 0);
    showHint('已回到無菌圈轉移門廣場。');
  });

  // ─── Hidden Teleport Circle Controller (遠北挖掘場隱藏傳送陣 → 迷宮頁) ──
  const teleportInteractBtn = $('teleport-interact-btn');
  const teleportInteractFullEl = $('teleport-interact-full');
  const teleportInteractShortEl = $('teleport-interact-short');

  let teleportCooldown = arrivalFlag ? SPEC.teleportCircle.cooldownSec : 0;
  let lastTeleportSig = '';

  function isNearTeleportCircle() {
    if (culture.panelOpen || dialogueOpen || isTeleportTransitionActive()) return false;
    const d = Math.hypot(
      player.x - SPEC.teleportCircle.overworld.x,
      player.z - SPEC.teleportCircle.overworld.z
    );
    return d <= SPEC.teleportCircle.interactRadius;
  }

  function syncTeleportUi(force = false) {
    const near = isNearTeleportCircle();
    const nearest = near ? getNearestInteractCandidate() : null;
    const cooling = teleportCooldown > 0;
    const show = near && !isTeleportTransitionActive() && Boolean(nearest && nearest.type === 'teleport');
    const sig = `${show}|${cooling}`;
    if (!force && sig === lastTeleportSig) return;
    lastTeleportSig = sig;
    if (!teleportInteractBtn || !teleportInteractFullEl || !teleportInteractShortEl) return;
    teleportInteractBtn.hidden = !show;
    if (!show) return;
    teleportInteractBtn.disabled = cooling;
    teleportInteractBtn.classList.toggle('ready', !cooling);
    teleportInteractFullEl.textContent = cooling
      ? '傳送陣穩流冷卻中…'
      : '按 E 啟動・傳送陣（進入迷宮）';
    teleportInteractShortEl.textContent = cooling ? '冷卻中…' : '傳送陣';
    teleportInteractBtn.setAttribute('aria-label', '啟動隱藏傳送陣，傳送進入迷宮入口層');
  }

  function handleTeleportInteract() {
    if (isTeleportTransitionActive() || teleportCooldown > 0) return false;
    if (!isNearTeleportCircle()) return false;
    if (saoUi && saoUi.isMenuOpen()) saoUi.closeMenu(true);
    keys.clear();
    resetTouchControls();
    sfx.play('teleportCharge');
    if (audioActivated && soundOn) playTeleportSfx(ensureWebAudio(), sfxMaster, soundOn, audioActivated, 'out');
    syncTeleportUi(true);
    return startOutgoingTeleport({
      targetUrl: './labyrinth.html',
      dest: 'labyrinth_entry',
      from: 'overworld',
      label: '傳送陣啟動・前往迷宮入口層…',
      durationMs: 1450,
      onWriteState: () => {
        saveInventory(inventory);
        saveCollectedStrains(collectedStrains);
        setQuestFlag('flag_f005_teleport_circle_found');
        setQuestFlag('flag_f005_labyrinth_entered');
      },
    });
  }

  if (teleportInteractBtn) {
    teleportInteractBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      handleTeleportInteract();
    });
  }

  // ─── Overworld Wild Strain Gathering Controller ──────────────────────────
  const gatherInteractBtn = $('gather-interact-btn');
  const gatherInteractFullEl = $('gather-interact-full');
  const gatherInteractShortEl = $('gather-interact-short');
  let lastGatherSig = '';

  function getNearGatherable() {
    if (culture.panelOpen || dialogueOpen || isTeleportTransitionActive()) return null;
    let best = null;
    let bestDist = Infinity;
    for (const item of fieldInteractables) {
      if (item.collected) continue;
      const d = Math.hypot(player.x - item.x, player.z - item.z);
      if (d <= item.radius && d < bestDist) {
        best = item;
        bestDist = d;
      }
    }
    return best;
  }

  function syncGatherUi(force = false) {
    const near = getNearGatherable();
    const nearest = near ? getNearestInteractCandidate() : null;
    const show = Boolean(near) && Boolean(nearest && nearest.type === 'gather');
    const sig = show ? near.id : 'none';
    if (!force && sig === lastGatherSig) return;
    lastGatherSig = sig;
    if (!gatherInteractBtn || !gatherInteractFullEl || !gatherInteractShortEl) return;
    gatherInteractBtn.hidden = !show;
    if (!show) return;
    gatherInteractBtn.disabled = false;
    gatherInteractBtn.classList.add('ready');
    gatherInteractFullEl.textContent = `按 E 採集・${WILD_STRAIN_ITEM_NAME}（${near.subtitle}）`;
    gatherInteractShortEl.textContent = `採集・${WILD_STRAIN_ITEM_NAME}`;
    gatherInteractBtn.setAttribute('aria-label', `採集${near.subtitle}`);
  }

  function handleGatherInteract() {
    const near = getNearGatherable();
    if (!near || near.collected) return false;
    near.collected = true;
    near.regrowAt = elapsed + STRAIN_RESPAWN_SEC;
    const firstDiscovery = !collectedStrains.has(near.id);
    collectedStrains.add(near.id);
    saveCollectedStrains(collectedStrains);
    near.specimenGroup.scale.set(0.45, 0.28, 0.45);
    near.specMat.emissiveIntensity = 0.14;
    near.specMat.color.setHex(0x465a54);
    near.halo.visible = false;
    const nextCount = (inventory.get(WILD_STRAIN_ITEM_NAME) || 0) + STRAIN_GATHER_YIELD;
    inventory.set(WILD_STRAIN_ITEM_NAME, nextCount);
    saveInventory(inventory);
    renderInventoryHud();
    playGatherChime();
    sfx.play('gather');
    showHint(
      firstDiscovery
        ? `採集到「${WILD_STRAIN_ITEM_NAME} ×${STRAIN_GATHER_YIELD}」（${near.subtitle}，背包持有 ${nextCount}；採集調查 ${collectedStrains.size}/${TOTAL_WILD_STRAINS}，菌叢約 ${STRAIN_RESPAWN_SEC} 秒後重生）。`
        : `採集到「${WILD_STRAIN_ITEM_NAME} ×${STRAIN_GATHER_YIELD}」（${near.subtitle}，背包持有 ${nextCount}，菌叢約 ${STRAIN_RESPAWN_SEC} 秒後重生）。`,
      4600
    );
    syncGatherUi(true);
    return true;
  }

  function updateGatherables() {
    for (const item of fieldInteractables) {
      if (item.collected) {
        if (typeof item.regrowAt === 'number' && elapsed >= item.regrowAt) {
          item.collected = false;
          item.regrowAt = null;
          item.specimenGroup.scale.set(1, 1, 1);
          item.specMat.emissiveIntensity = 1.8;
          item.specMat.color.setHex(0x7effc8);
          item.halo.visible = true;
        }
        continue;
      }
      const pulse = 0.88 + 0.16 * Math.sin(elapsed * 2.4 + item.x);
      item.halo.scale.setScalar(1.85 * pulse);
      item.haloMat.opacity = 0.42 + 0.16 * Math.sin(elapsed * 2.4 + item.x);
    }
    syncGatherUi(false);
  }

  if (gatherInteractBtn) {
    gatherInteractBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      handleGatherInteract();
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
    syncGoalSummary();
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
      cultureDescEl.textContent = `選擇菌株開始培養（演示加速：全程約 ${CULTURE_DURATION_SEC} 秒）。每批耗野生菌株作基質、產出成品 ×1；基質可於外環、挖掘場與迷宮採集，採過的菌叢會重生。`;
      const list = document.createElement('div');
      list.className = 'strain-list';
      for (const s of CULTURE_STRAINS) {
        const cost = s.cost || 0;
        const owned = inventory.get(WILD_STRAIN_ITEM_NAME) || 0;
        const lacking = Math.max(0, cost - owned);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'strain-btn';
        btn.disabled = lacking > 0;
        btn.setAttribute(
          'aria-label',
          lacking > 0
            ? `培養 ${s.name}，產出 ${s.product}，基質不足，還缺${WILD_STRAIN_ITEM_NAME} ${lacking} 個`
            : `培養 ${s.name}，消耗${WILD_STRAIN_ITEM_NAME} ${cost} 個，產出 ${s.product}`
        );

        const dot = document.createElement('span');
        dot.className = 'strain-dot';
        dot.style.color = s.hex;
        dot.style.background = s.hex;
        dot.setAttribute('aria-hidden', 'true');

        const copy = document.createElement('span');
        copy.className = 'strain-copy';
        const main = document.createElement('span');
        main.className = 'strain-main';
        main.textContent = `${s.name} → ${s.product} ×1`;
        const sub = document.createElement('span');
        sub.className = 'strain-sub';
        sub.textContent = s.desc;
        const costLine = document.createElement('span');
        costLine.className = lacking > 0 ? 'strain-sub strain-cost lacking' : 'strain-sub strain-cost';
        costLine.textContent = lacking > 0
          ? `基質：${WILD_STRAIN_ITEM_NAME} ×${cost}（持有 ${owned}，還缺 ${lacking}）`
          : `基質：${WILD_STRAIN_ITEM_NAME} ×${cost}（持有 ${owned}）`;

        copy.append(main, sub, costLine);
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
    pointerLook.release();
    if (saoUi && saoUi.isMenuOpen()) saoUi.closeMenu(true);
    if (dialogueOpen) closeDialogue();
    keys.clear();
    resetTouchControls();
    if (hasQuestFlag('flag_f005_sterile_rule_learned')) {
      setQuestFlag('flag_f005_vat_rented');
    }
    prevFocusEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    culture.panelOpen = true;
    sfx.play('uiOpen');
    renderCulturePanel();
    cultureModalEl.hidden = false;
    syncCultureUi(true);
    syncNpcUi(true);
    const firstFocusable = cultureBodyEl.querySelector('button.btn-primary, button.strain-btn, button') || cultureCloseBtn;
    if (firstFocusable instanceof HTMLElement) firstFocusable.focus();
  }

  function closeCulturePanel() {
    if (!culture.panelOpen) return;
    culture.panelOpen = false;
    sfx.play('uiClose');
    clearPanelRefs();
    if (cultureModalEl) cultureModalEl.hidden = true;
    syncCultureUi(true);
    syncNpcUi(true);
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
    const cost = strain.cost || 0;
    const owned = inventory.get(WILD_STRAIN_ITEM_NAME) || 0;
    if (cost > owned) {
      showHint(`基質不足：培養「${strain.name}」需${WILD_STRAIN_ITEM_NAME} ×${cost}，目前持有 ${owned}，還缺 ${cost - owned}。外環、挖掘場與迷宮的菌叢可採集，採過約 ${STRAIN_RESPAWN_SEC} 秒重生。`, 5200);
      return false;
    }
    if (!transitionCulture('culturing')) return false;
    if (cost > 0) {
      inventory.set(WILD_STRAIN_ITEM_NAME, owned - cost);
      saveInventory(inventory);
      renderInventoryHud();
    }
    sfx.play('uiClick');
    culture.strain = strain;
    culture.elapsed = 0;
    closeCulturePanel();
    syncCultureUi(true);
    showHint(`開始培養「${strain.name}」→ ${strain.product}（耗${WILD_STRAIN_ITEM_NAME} ×${cost}，約 ${CULTURE_DURATION_SEC} 秒）。`, 4000);
    return true;
  }

  function claimCulture() {
    if (culture.state !== 'ready' || !culture.strain) return false;
    const product = culture.strain.product;
    if (!transitionCulture('claimed')) return false;
    sfx.play('cultureClaim');
    const yieldCount = 1; // every culture batch yields exactly x1 product
    const nextCount = (inventory.get(product) || 0) + yieldCount;
    inventory.set(product, nextCount);
    saveInventory(inventory);
    setQuestFlag('flag_f005_first_strain_cultured');
    if (product === INHIBITOR_ITEM_NAME) {
      setQuestFlag('flag_f005_inhibitor_brewed');
    }
    closeCulturePanel();
    renderInventoryHud();
    culture.strain = null;
    culture.elapsed = 0;
    transitionCulture('idle');
    syncCultureUi(true);
    showHint(`已領取「${product} ×${yieldCount}」（背包共 ${nextCount} 個），培養槽已重置可再培養。`, 4400);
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
    const nearest = near ? getNearestInteractCandidate() : null;
    const showPrompt = near && !culture.panelOpen && !dialogueOpen && Boolean(nearest && nearest.type === 'vat');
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
          sfx.play('cultureReady');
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

  // ─── Overworld NPC Dialogue System & Animations ──────────────────────────
  const npcInteractBtn = $('npc-interact-btn');
  const npcInteractFullEl = $('npc-interact-full');
  const npcInteractShortEl = $('npc-interact-short');
  const npcDialogEl = $('npc-dialog');
  const npcDialogNameEl = $('npc-dialog-name');
  const npcDialogRoleEl = $('npc-dialog-role');
  const npcDialogPageEl = $('npc-dialog-page');
  const npcDialogBodyEl = $('npc-dialog-body');
  const npcDialogTextEl = $('npc-dialog-text');
  const npcDialogChoicesEl = $('npc-dialog-choices');
  const npcDialogNextBtn = $('npc-dialog-next');
  const npcDialogCloseBtn = $('npc-dialog-close');

  let lastNpcSig = '';
  let dialoguePrevFocusEl = null;

  const DIALOGUES = {
    nell: (ctx) => {
      const f = ctx.flags;
      if (!f.flag_f005_sterile_rule_learned) {
        return [
          {
            text: '「蓋子先，人再說話。」——我是涅爾・培特，這座培養槽大廳的管理員。無菌圈能一直維持乾燥乾淨，靠的就是每個人進門跟開槽都照規矩來。',
          },
          {
            text: '第一步是熏蒸門。每次從北邊外環回來，進出無菌圈都得先穿過熏蒸門，讓硫磺蒸氣把沾在衣服上的孢子洗淨，千萬別把潮氣帶進廣場。',
          },
          {
            text: '第二步是無菌手套，第三步是槽蓋。碰培養槽前先把無菌手套戴好，看過槽內狀況立刻把蓋子壓緊回位；還有，在無菌圈裡絕不能打開培養槽以外的任何菌種容器。',
          },
          {
            text: '這幾條記牢就行。學會規矩後就能去旁邊的培養槽面板登記使用槽位、挑選菌株培養。我這就替你把無菌規矩登記完成。',
            onComplete: () => {
              setQuestFlag('flag_f005_sterile_rule_learned');
              markNpcState('nell', { taught: true });
              showHint('已學會無菌圈規矩，可前往東側培養槽面板登記使用槽位。', 4200);
            },
          },
        ];
      }
      if (!f.flag_f005_first_strain_cultured) {
        return [
          {
            text: '「蓋子先，人再說話。」——不錯，規矩都記著。你現在可以直接去旁邊的培養槽面板登記槽位，挑一種菌株啟動培養。記得每批培養都要耗野生菌株作基質：外環、挖掘場和迷宮都採得到，採過的菌叢過一陣子會再長回來，不必省著採。',
          },
          {
            text: '等第一批成品培養完成、領取到手後再來找我聊聊。記得，查看槽內後一定要把蓋子壓好。',
          },
        ];
      }
      return [
        {
          text: '恭喜你，第一批成品順利出槽了！戴手套、壓槽蓋的節奏都很穩，培養槽大廳隨時歡迎你再來登記培養。',
        },
        {
          text: '如果想進一步了解怎麼配抑制劑、或是北邊那條被菌毯擋住的路，往廣場東南側的滴定廳找維奧拉會長吧，她比我清楚得多。',
        },
      ];
    },

    viola: (ctx) => {
      const f = ctx.flags;
      if (!f.flag_f005_first_strain_cultured) {
        return [
          {
            text: '我是藥劑師公會會長、滴定廳主持維奧拉。近來北坡水井一帶陸續有人因 C 株孢子污染病倒，我們一直在追蹤樣本與對策。',
          },
          {
            text: '想幫忙或自己調配藥劑之前，請先去培養槽大廳向涅爾學完無菌規矩，並完成第一批培養。沒有無菌習慣就把外環樣本帶回廣場，只會釀出更大的麻煩。',
          },
        ];
      }
      const pages = [
        {
          text: '看來你已經順利完成第一批培養。北坡水井的病患是被 C 株毒素所傷；水井與菌毯之間的取捨公會裡意見分歧，我不會替你選邊，該怎麼站由你自己判斷。',
        },
        {
          text: '至於開路的方法——以「靜苔」在培養槽培育出的培養抑制劑，能有效壓制毒素並把異常菌毯推回一段距離。',
        },
        {
          text: '往北穿過熏蒸門、一路深入遠北遺跡挖掘場，那裡藏著通往迷宮的傳送陣。出發前請務必備妥素材與 15 瓶抑制劑——抑制劑每瓶要耗野生菌株 ×2 作基質，先把素材採夠再回來培養。',
        },
      ];
      if (ctx.inhibitorCount >= 15 && ctx.labyrinthEntered) {
        if (f.flag_f005_raid_prepared) {
          pages.push({
            text: '你的攻略備料已經在滴定廳登記確認過了。帶著這批培養抑制劑從挖掘場傳送陣深入迷宮吧，務必小心回報。',
          });
        } else {
          pages[pages.length - 1].choices = [
            { label: '確認攻略備料', action: 'raid_confirm' },
          ];
        }
      }
      return pages;
    },

    hagen: (ctx) => {
      const f = ctx.flags;
      const pages = [
        {
          text: '我是挖掘者公會工頭哈根。下坑前規矩只有一條：先聽土聲，再揮鎬頭。外環坑道能穩穩撐到今天，全靠菌根支撐梁把頂岩拉住。',
        },
        {
          text: '外面老有人喊著放火焚毯，可焚毯就等於燒掉撐住整片坑道的屋樑，真塌下來誰也擔不起這個代價。',
        },
        {
          text: '不過我也不會裝沒看見——維奧拉那邊抬進滴定廳的病人是真的。至於怎麼配抑制劑？那是藥劑師的事，我只負責把撐梁跟弟兄守好。',
        },
      ];
      if (f.flag_f005_first_strain_cultured) {
        pages.push({
          text: '你也做出培養成品了啊。北坡供水受污染的事兩邊各有立場，一邊要護水源、一邊要保坑道支撐，我不替你選邊，你自己走出去親眼看過再拿主意。',
        });
      }
      if (ctx.inhibitorCount >= 15 && ctx.labyrinthEntered) {
        if (f.flag_f005_raid_prepared) {
          pages.push({
            text: '攻略備料我這邊已經替你確認記下了。抑制劑跟家當都帶齊的話，隨時回挖掘場傳送陣往深處推進吧。',
          });
        } else {
          pages[pages.length - 1].choices = [
            { label: '確認攻略備料', action: 'raid_confirm' },
          ];
        }
      }
      return pages;
    },

    olaf: () => [
      {
        text: '來口熱茶歇歇腳嗎？我是歐拉夫，守著這塊石碑順便看茶攤。身後這座「登出石碑」其實是哈根出的主意——他說弟兄們挖累回來，總得有個讓人笑一下、能安心下線的地方。',
      },
      {
        text: '我手裡這本厚申請簿記滿了大家留下的請假小故事，不過在你自己決定要不要按石碑之前，我可不會先翻開來唸。',
      },
      {
        text: '按不按完全交給你決定，沒人會催。逛累了就靠這兒喝口茶、吹吹無菌圈的乾風再出發吧。',
      },
    ],
  };

  function buildDialogueCtx() {
    const bossSnap = loadBossState(3);
    const progress = deriveQuestProgress({
      inventory,
      collectedStrains,
      boss: { ...bossSnap, maxHp: 3 },
    });
    const flags = (progress && progress.flags) || loadQuestProgress().flags;
    const inhibitorCount = Math.max(0, inventory.get(INHIBITOR_ITEM_NAME) || 0);
    const labyrinthEntered = Boolean(flags.flag_f005_labyrinth_entered);
    return { flags, inhibitorCount, labyrinthEntered };
  }

  function renderDialoguePage() {
    if (!dialogueState || !npcDialogEl) return;
    const npc = npcs.find((n) => n.id === dialogueState.npcId);
    const page = dialogueState.pages[dialogueState.index];
    if (!npc || !page) return;

    if (npcDialogNameEl) npcDialogNameEl.textContent = npc.name;
    if (npcDialogRoleEl) npcDialogRoleEl.textContent = npc.role;
    if (npcDialogPageEl) npcDialogPageEl.textContent = `${dialogueState.index + 1} / ${dialogueState.pages.length}`;
    if (npcDialogTextEl) npcDialogTextEl.textContent = page.text;

    const isLast = dialogueState.index >= dialogueState.pages.length - 1;
    if (npcDialogNextBtn) {
      npcDialogNextBtn.textContent = isLast ? '完成' : '下一步';
    }

    if (npcDialogChoicesEl) {
      npcDialogChoicesEl.replaceChildren();
      const choices = Array.isArray(page.choices) ? page.choices : [];
      if (choices.length > 0) {
        npcDialogChoicesEl.hidden = false;
        for (const ch of choices) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'npc-dialog-choice-btn';
          btn.textContent = ch.label;
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            handleDialogueChoice(ch);
          });
          npcDialogChoicesEl.appendChild(btn);
        }
      } else {
        npcDialogChoicesEl.hidden = true;
      }
    }
  }

  function handleDialogueChoice(choice) {
    if (!dialogueOpen || !dialogueState || !choice) return;
    if (choice.action === 'raid_confirm') {
      setQuestFlag('flag_f005_raid_prepared');
      const replyText = dialogueState.npcId === 'viola'
        ? '清點完畢——你已備妥十五份以上培養抑制劑，也踏查過迷宮入口。滴定廳替你記下攻略備料確認，深入時請多留意霧氣變化。'
        : '好！手頭備齊十五份以上抑制劑，也摸過傳送陣那頭的路了。我這邊替你把攻略備料確認記上——下去之後穩著走，別硬拆撐梁！';
      dialogueState.pages = [
        ...dialogueState.pages.slice(0, dialogueState.index + 1).map((p) => ({ text: p.text })),
        { text: replyText },
      ];
      dialogueState.index = dialogueState.pages.length - 1;
      renderDialoguePage();
      if (npcDialogNextBtn instanceof HTMLElement) npcDialogNextBtn.focus();
      showHint('已完成攻略備料確認。', 3600);
    }
  }

  function openDialogue(npcId) {
    pointerLook.release();
    const npc = npcs.find((n) => n.id === npcId);
    const builder = DIALOGUES[npcId];
    if (!npc || !builder || !npcDialogEl) return false;
    if (saoUi && saoUi.isMenuOpen()) saoUi.closeMenu(true);
    if (culture.panelOpen) closeCulturePanel();
    keys.clear();
    resetTouchControls();
    markNpcState(npcId, { talked: true });

    const ctx = buildDialogueCtx();
    const pages = builder(ctx);
    if (!Array.isArray(pages) || pages.length === 0) return false;

    dialoguePrevFocusEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialogueState = { npcId, pages, index: 0 };
    dialogueOpen = true;
    sfx.play('uiOpen');
    renderDialoguePage();
    npcDialogEl.hidden = false;

    syncNpcUi(true);
    syncCultureUi(true);
    syncTeleportUi(true);
    syncGatherUi(true);

    const firstFocus = (npcDialogChoicesEl && npcDialogChoicesEl.querySelector('button')) || npcDialogNextBtn;
    if (firstFocus instanceof HTMLElement) firstFocus.focus();
    return true;
  }

  function closeDialogue() {
    if (!dialogueOpen) return;
    dialogueOpen = false;
    sfx.play('uiClose');
    dialogueState = null;
    if (npcDialogEl) npcDialogEl.hidden = true;
    if (npcDialogChoicesEl) {
      npcDialogChoicesEl.replaceChildren();
      npcDialogChoicesEl.hidden = true;
    }

    syncNpcUi(true);
    syncCultureUi(true);
    syncTeleportUi(true);
    syncGatherUi(true);

    if (
      dialoguePrevFocusEl
      && dialoguePrevFocusEl.isConnected
      && !dialoguePrevFocusEl.hidden
      && dialoguePrevFocusEl !== document.body
    ) {
      try { dialoguePrevFocusEl.focus(); } catch {}
    } else if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    dialoguePrevFocusEl = null;
  }

  function advanceDialogue() {
    if (!dialogueOpen || !dialogueState) return;
    const currentPage = dialogueState.pages[dialogueState.index];
    if (dialogueState.index + 1 < dialogueState.pages.length) {
      dialogueState.index += 1;
      sfx.play('dialogueNext');
      renderDialoguePage();
      const firstChoice = npcDialogChoicesEl && npcDialogChoicesEl.querySelector('button');
      if (firstChoice instanceof HTMLElement) firstChoice.focus();
      else if (npcDialogNextBtn instanceof HTMLElement) npcDialogNextBtn.focus();
      return;
    }
    if (currentPage && typeof currentPage.onComplete === 'function') {
      currentPage.onComplete();
    }
    closeDialogue();
  }

  function syncNpcUi(force = false) {
    const near = getNearNpc();
    const nearest = near ? getNearestInteractCandidate() : null;
    const show = Boolean(near) && Boolean(nearest && nearest.type === 'npc');
    const sig = show ? near.id : 'none';
    if (!force && sig === lastNpcSig) return;
    lastNpcSig = sig;
    if (!npcInteractBtn || !npcInteractFullEl || !npcInteractShortEl) return;
    npcInteractBtn.hidden = !show;
    if (!show) return;
    npcInteractBtn.classList.add('ready');
    npcInteractFullEl.textContent = `按 E 對話・${near.name}`;
    npcInteractShortEl.textContent = `對話・${near.shortName}`;
    npcInteractBtn.setAttribute('aria-label', `與${near.name}對話`);
  }

  function updateNpcs(dt) {
    const yawRate = 1 - Math.exp(-dt * 5.5);
    const headReturnRate = 1 - Math.exp(-dt * 6.0);
    for (const npc of npcs) {
      const dx = player.x - npc.x;
      const dz = player.z - npc.z;
      const dist = Math.hypot(dx, dz);
      const targetYaw = dist <= 6.0 ? Math.atan2(dx, dz) : npc.baseYaw;
      const diff = Math.atan2(Math.sin(targetYaw - npc.currentYaw), Math.cos(targetYaw - npc.currentYaw));
      npc.currentYaw += diff * yawRate;
      npc.bodyGroup.rotation.y = npc.currentYaw;

      // Nameplate distance fade: full opacity up close, fade 24→28 m, hidden beyond.
      const plate = npc.nameSprite;
      if (dist > NPC_NAMEPLATE_HIDE_M) {
        plate.visible = false;
      } else {
        plate.visible = true;
        plate.material.opacity = dist > NPC_NAMEPLATE_FADE_START_M
          ? 1 - (dist - NPC_NAMEPLATE_FADE_START_M) / (NPC_NAMEPLATE_HIDE_M - NPC_NAMEPLATE_FADE_START_M)
          : 1;
      }

      if (npc.glbActive) {
        npc.bodyGroup.position.y = 0;
        if (npc.glbMixer) {
          npc.glbMixer.update(dt);
        } else if (npc.glbUpdatePose) {
          npc.glbUpdatePose({
            speed: 0,
            walkPhase: 0,
            time: elapsed + npc.phase,
            combatReady: false,
          });
        }
        if (npc.glbHeadBone && dist <= 3.2) {
          npc.glbHeadBone.rotation.y = lerp(npc.glbHeadBone.rotation.y, 0, headReturnRate);
        }
      } else {
        const breath = Math.sin(elapsed * 2.0 + npc.phase);
        npc.bodyGroup.position.y = breath * 0.016;
        npc.torsoGroup.scale.set(1 + breath * 0.012, 1 + breath * 0.014, 1 + breath * 0.012);

        if (dist <= 3.2) {
          npc.headGroup.rotation.y = lerp(npc.headGroup.rotation.y, 0, headReturnRate);
        } else {
          const gWave = Math.sin(elapsed * 0.55 + npc.phase * 1.7);
          npc.headGroup.rotation.y = Math.sign(gWave) * Math.pow(Math.abs(gWave), 2.2) * 0.16;
        }
      }
    }
  }

  if (npcInteractBtn) {
    npcInteractBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const near = getNearNpc();
      if (near) openDialogue(near.id);
    });
  }
  if (npcDialogNextBtn) {
    npcDialogNextBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      advanceDialogue();
    });
  }
  if (npcDialogCloseBtn) {
    npcDialogCloseBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeDialogue();
    });
  }
  if (npcDialogBodyEl) {
    npcDialogBodyEl.addEventListener('click', (e) => {
      if (e.target instanceof HTMLElement && e.target.closest('button')) return;
      e.stopPropagation();
      advanceDialogue();
    });
  }
  if (npcDialogEl) {
    npcDialogEl.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const focusables = npcDialogEl.querySelectorAll('button:not([disabled]):not([hidden])');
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
  const midBeltFogCol = new THREE.Color(0x153340);
  const deepBeltFogCol = new THREE.Color(0x132a3c);
  const steamPlazaCol = new THREE.Color(0xaec7c1);
  const steamBeltCol = new THREE.Color(0x6d9390);
  const innerSteamPlazaCol = new THREE.Color(0xc8dcd6);
  const innerSteamBeltCol = new THREE.Color(0x7aa09d);
  const entryMistDayCol = new THREE.Color(0x8fb5b0);
  const entryMistNorthCol = new THREE.Color(0x98bbb5);
  const entryMistNightCol = new THREE.Color(0x223b40);

  let elapsed = 0;
  let footstepDist = 0;
  let lastZoneKey = landedAtExcavation ? 'excavation' : 'plaza';
  let lastOutside = landedAtExcavation;
  let bellSwing = 0;
  let steamBoost = 0;
  let smoothLookNorth = computeLookNorth();

  function zoneAt(x, z) {
    if (z > SPEC.gateSouthZ) return 'plaza';
    if (z >= SPEC.gateNorthZ) return 'gate';
    if (
      x >= SPEC.excavation.minX && x <= SPEC.excavation.maxX &&
      z >= SPEC.excavation.minZ && z <= SPEC.excavation.maxZ
    ) {
      return 'excavation';
    }
    if (
      x >= SPEC.westExcavation.minX && x <= SPEC.westExcavation.maxX &&
      z >= SPEC.westExcavation.minZ && z <= SPEC.westExcavation.maxZ
    ) {
      return 'excavationWest';
    }
    return 'belt';
  }

  const RUIN_DEPTHS_RADIUS = SPEC.teleportCircle.interactRadius * 2.5;
  const WORLD_BANNER_ZONES = {
    plaza: {
      title: '主城・卡爾路因',
      subtitle: '無菌圈白石廣場・乾燥清淨的起始據點',
    },
    belt: {
      title: '螢光菌毯帶',
      subtitle: '孢子霧湧動的外環・微光菌群綿延向北',
    },
    excavation: {
      title: '遺跡挖掘場',
      subtitle: '碎石探坑與半埋古碑・留存著勘探痕跡',
    },
    excavationWest: {
      title: '西側遺跡挖掘區',
      subtitle: '廢棄木架與古石探坑・冷孢子霧氣縈繞',
    },
    ruinDepths: {
      title: '遺跡深處',
      subtitle: '石柱環伺的幽暗凹地・空氣中流轉微弱共鳴',
    },
  };

  function bannerZoneAt(x, z) {
    const zKey = zoneAt(x, z);
    if (zKey === 'gate') return null;
    if (zKey === 'excavation') {
      const distToDepths = Math.hypot(
        x - SPEC.teleportCircle.overworld.x,
        z - SPEC.teleportCircle.overworld.z
      );
      if (distToDepths <= RUIN_DEPTHS_RADIUS) return 'ruinDepths';
      return 'excavation';
    }
    return zKey;
  }

  const zoneBanner = createZoneBanner({ zones: WORLD_BANNER_ZONES });
  if (landedAtExcavation) {
    zoneBanner.seedCurrent(bannerZoneAt(player.x, player.z), player.x, player.z);
  }

  function footstepSurfaceAt(x, z) {
    const zKey = zoneAt(x, z);
    if (zKey === 'plaza' || zKey === 'gate') return 'stone';
    if (zKey === 'excavation' || zKey === 'excavationWest') return 'soil';
    return 'mycelium';
  }

  function floorHeightAt(x, z) {
    if (z > -29.0) return 0.08;
    if (z > -30.0) return lerp(0.08, 0.10, smooth(29.0, 30.0, -z));
    if (z > -42.5) return 0.10;
    return lerp(0.10, 0.0, smooth(42.5, 43.4, -z));
  }

  function syncHudDisplay(zoneKey, outerMix, inGateFactor, gateSteamDepth, deeperBelt) {
    const zInfo = SPEC.zones[zoneKey];
    const zoneEl = $('hud-zone');
    let zoneLabel = zInfo.name;
    let liveScent = zInfo.scent;
    if (zoneKey === 'belt') {
      if (player.z < -310) {
        zoneLabel = '螢光菌毯外環・深帶幽原';
        liveScent = '濃重深層孢子霧與微冷菌絲氣息';
      } else if (player.z < -175) {
        zoneLabel = '螢光菌毯外環・古跡濕原';
        liveScent = '潮濕古石、苔霧與微涼孢子甜味';
      }
    }
    zoneEl.textContent = zoneLabel;
    zoneEl.className = `zone ${zInfo.cls}`;
    let liveTemp;
    let liveHum;
    let liveVis;
    if (zoneKey === 'excavation' || zoneKey === 'excavationWest') {
      liveTemp = zInfo.temp;
      liveHum = zInfo.hum;
      liveVis = zInfo.vis;
    } else {
      liveTemp = lerp(SPEC.zones.plaza.temp, SPEC.zones.belt.temp - deeperBelt * 1.2, outerMix) + inGateFactor * 4.5;
      liveHum = Math.round(lerp(SPEC.zones.plaza.hum, SPEC.zones.belt.hum + deeperBelt * 4, outerMix) + inGateFactor * 12);
      const hudBaseDensity = lerp(SPEC.zones.plaza.fogDensity, SPEC.zones.belt.fogDensity + deeperBelt * 0.006, outerMix);
      const hudDensity = Math.max(hudBaseDensity, hudBaseDensity + gateSteamDepth * 0.020 + inGateFactor * steamBoost * 0.014);
      liveVis = Math.max(8, Math.round(1.68 / Math.max(hudDensity, 0.002)));
    }
    $('hud-climate').textContent = `${liveTemp.toFixed(1)}°C／${clamp(liveHum, 28, 96)}%`;
    $('hud-vis').textContent = `${liveVis} m`;
    $('hud-scent').textContent = liveScent;
    const tDesc = skyClock.time;
    $('hud-sky').textContent = `${String(tDesc.hh).padStart(2, '0')}:${String(tDesc.mm).padStart(2, '0')} JST`;
    const humBar = $('hud-hum-bar');
    humBar.style.width = `${clamp(liveHum, 20, 100)}%`;
    humBar.style.background = (zoneKey === 'excavation' || zoneKey === 'excavationWest')
      ? '#dfc28c'
      : (outerMix > 0.5 ? (player.z < -310 ? '#78a8ff' : '#5ce8cf') : '#d6cdb4');
  }

  // Arrival transition coordination (waits for window load + first rendered 3D frame)
  let resolveSceneReady = null;
  let sceneReadyResolved = false;
  const sceneReadyPromise = new Promise((res) => { resolveSceneReady = res; });

  const initialHint = landedAtExcavation
    ? '傳送陣光粒子消散，已返回遠北遺跡挖掘場。'
    : landedFromObelisk
      ? '透過龕室傳送光碑返回卡爾路因・無菌圈廣場。'
      : '卡爾路因無菌圈：腳下是乾燥的白灰石板。往北穿過熏蒸門即可進入螢光菌毯外環。';

  let arrivalDonePromise = Promise.resolve();
  if (arrivalFlag && arrivalFlag.transition) {
    arrivalDonePromise = runArrivalTeleport({
      readyPromise: sceneReadyPromise,
      label: landedFromObelisk ? '傳送抵達・無菌圈廣場' : '傳送抵達・遺跡挖掘場',
      durationMs: 1250,
    }).then(() => {
      teleportCooldown = SPEC.teleportCircle.cooldownSec;
      syncTeleportUi(true);
      showHint(initialHint, 4800);
    });
  } else {
    clearArrivalGuardIfIdle();
  }

  saoUi = initSaoUi({
    page: 'overworld',
    arrivalFlag,
    arrivalPromise: arrivalDonePromise,
    isBlocked: () => isGateBlocked(),
    onOpen: () => {
      if (dialogueOpen) closeDialogue();
      if (culture.panelOpen) closeCulturePanel();
      keys.clear();
      resetTouchControls();
    },
    onUiSound: (n) => sfx.play(n),
    getStatusData: () => {
      const humWidth = parseFloat(($('hud-hum-bar') && $('hud-hum-bar').style.width) || '28');
      const humColor = ($('hud-hum-bar') && $('hud-hum-bar').style.background) || '#5ce8cf';
      const pct = culture.state === 'ready'
        ? 100
        : culture.state === 'culturing'
          ? Math.min(99, Math.floor((culture.elapsed / CULTURE_DURATION_SEC) * 100))
          : 0;
      return {
        pageLabel: '第 5 層 主世界',
        zone: ($('hud-zone') && $('hud-zone').textContent) || '無菌圈・轉移門廣場',
        climate: ($('hud-climate') && $('hud-climate').textContent) || '22.0°C／28%',
        vis: ($('hud-vis') && $('hud-vis').textContent) || '92 m',
        scent: ($('hud-scent') && $('hud-scent').textContent) || '乾燥石灰與微硫磺',
        skyClock: ($('hud-sky') && $('hud-sky').textContent) || '--:--',
        bgm: ($('hud-bgm') && $('hud-bgm').textContent) || '待點擊啟動',
        humidityPct: Number.isFinite(humWidth) ? Math.round(humWidth) : 28,
        humidityColor: humColor,
        culture: culture.strain
          ? {
            state: culture.state,
            strainName: culture.strain.name,
            productName: culture.strain.product,
            hex: culture.strain.hex,
            pct,
          }
          : null,
      };
    },
    getInventoryData: () => {
      const items = [];
      for (const [name, count] of inventory.entries()) {
        if (count > 0) items.push({ name, count });
      }
      let cultureSummary = '待命（可於東側培養槽選擇菌株）';
      if (culture.state === 'culturing' && culture.strain) {
        const pct = Math.min(99, Math.floor((culture.elapsed / CULTURE_DURATION_SEC) * 100));
        cultureSummary = `培養中：${culture.strain.name} → ${culture.strain.product}（${pct}%）`;
      } else if (culture.state === 'ready' && culture.strain) {
        cultureSummary = `可領取：${culture.strain.product}`;
      }
      return { items, cultureSummary };
    },
    getQuestData: () => {
      let overworldStrains = 0;
      let labyrinthStrains = 0;
      for (const id of collectedStrains) {
        if (id.startsWith('overworld_')) overworldStrains += 1;
        else labyrinthStrains += 1;
      }
      const bossSnap = loadBossState(3);
      let cultureStatusText = '待命';
      if (culture.state === 'culturing' && culture.strain) {
        const pct = Math.min(99, Math.floor((culture.elapsed / CULTURE_DURATION_SEC) * 100));
        cultureStatusText = `培養中 ${culture.strain.product} ${pct}%`;
      } else if (culture.state === 'ready' && culture.strain) {
        cultureStatusText = `可領取 ${culture.strain.product}`;
      }
      const inhibitorCount = Math.max(0, inventory.get(INHIBITOR_ITEM_NAME) || 0);
      const rewardGranted = Boolean(bossSnap.rewardGranted || (inventory.get(BUCKLER_ITEM_NAME) || 0) > 0);
      const questProgress = deriveQuestProgress({
        inventory,
        collectedStrains,
        boss: { ...bossSnap, maxHp: 3 },
      });
      const questStages = getQuestStages(questProgress, {
        inhibitorCount,
        bossState: bossSnap.state,
        bossHp: bossSnap.hp,
        bossMaxHp: 3,
        rewardGranted,
      });
      return {
        strainsCollected: collectedStrains.size,
        strainsTotal: TOTAL_WILD_STRAINS,
        overworldStrains,
        labyrinthStrains,
        inhibitorCount,
        cultureStatusText,
        bossState: bossSnap.state,
        bossHp: bossSnap.hp,
        bossMaxHp: 3,
        rewardGranted,
        questProgress,
        questStages,
      };
    },
    getHelpData: () => ({
      routeNote: '東側培養槽大廳前可培養菌株；往北穿過「北熏蒸門」可探索菌毯外環與遠北遺跡挖掘場，並由挖掘場傳送陣深入迷宮。',
    }),
  });

  function tick(nowMs = performance.now()) {
    syncViewport();
    postFx.recordFrame(nowMs, isTeleportTransitionActive());
    const dt = Math.min(frameClock.getDelta(), 0.05);
    elapsed += dt;

    if (teleportCooldown > 0 && !isTeleportTransitionActive()) {
      teleportCooldown = Math.max(0, teleportCooldown - dt);
    }

    // Auto-skip active Link Start overlay if FPS ladder drops to Bloom-disabled tier
    if (loginActive && postFx && (!postFx.bloomEnabled || postFx.tier >= 2)) {
      loginAutoSkipped = true;
      loginSkipReason = 'low_fps_tier';
      const skipBtn = document.querySelector('.sao-ls-skip');
      if (skipBtn instanceof HTMLElement) skipBtn.click();
    }

    // 1) Player movement (paused while culture panel, NPC dialogue, SAO menu, loading/login gate, or teleport is active)
    let mx = 0, mz = 0;
    if (!culture.panelOpen && !dialogueOpen && !(saoUi && saoUi.isMenuOpen()) && !isGateBlocked()) {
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
        : (zoneKey === 'excavation' || zoneKey === 'excavationWest')
          ? 0.94
          : 1.0;
      const speed = (running ? SPEC.runSpeed : SPEC.walkSpeed) * terrainFactor * Math.min(mag, 1);
      const sx = mx / mag, sz = mz / mag;
      const dx = (Math.cos(player.yaw) * sx - Math.sin(player.yaw) * sz) * speed * dt;
      const dz = (-Math.sin(player.yaw) * sx - Math.cos(player.yaw) * sz) * speed * dt;
      const prevX = player.x;
      const prevZ = player.z;
      [player.x, player.z] = resolveCollisions(player.x + dx, player.z + dz, player.x, player.z);
      const moved = Math.hypot(player.x - prevX, player.z - prevZ);
      if (moved > 0.0005 && jump.grounded) {
        footstepDist += moved;
        const stride = running ? 2.7 : 2.0;
        if (footstepDist >= stride) {
          footstepDist %= stride;
          sfx.footstep(footstepSurfaceAt(player.x, player.z), { running });
        }
      }
    }

    updateCulture(dt);
    updateGatherables();
    updateNpcs(dt);
    syncNpcUi(false);
    const distToTp = Math.hypot(player.x - owTpX, player.z - owTpZ);
    overworldTeleportCircle.update(dt, elapsed, distToTp, isTeleportTransitionActive());
    syncTeleportUi(false);

    if (cameraRecenterActive) {
      if (isCameraControlBlocked()) {
        cameraRecenterActive = false;
      } else {
        const recenterRate = 1 - Math.exp(-dt * 18);
        player.pitch = lerp(player.pitch, 0, recenterRate);
        if (Math.abs(player.pitch) < 0.002) {
          player.pitch = 0;
          cameraRecenterActive = false;
        }
      }
    }

    jump.step(dt);
    const bobAmp = zoneKey === 'belt' ? 0.045 : 0.028;
    const bob = mag > 0.05 && jump.grounded ? Math.sin(elapsed * (zoneKey === 'belt' ? 7.5 : 9.2)) * bobAmp : 0;
    const floorY = floorHeightAt(player.x, player.z);
    camera.position.set(player.x, floorY + SPEC.eyeHeight + bob + jump.y, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');

    // 2) Shared Sky update + Spatial lighting & sightline-consistent atmosphere
    const ms = skyClock.tick(dt);
    if (sky) {
      sky.update(ms, dt);
    }

    const outerMix = smooth(-SPEC.gateSouthZ, -SPEC.gateNorthZ, -player.z);
    const inGateFactor = Math.exp(-Math.pow((player.z - gateMidZ) / 4.2, 2));
    const gateSteamDepth = smooth(0.06, 0.72, inGateFactor);
    const deeperBelt = smooth(55, 425, -player.z);

    const nightFactor = sky ? sky.lighting.night : 0;
    plazaSun.intensity = lerp(5.4, 4.4, nightFactor);
    plazaSun.color.setHex(0xfffaf0).lerp(tmpColorA.setHex(0xcfe0ec), nightFactor * 0.55);
    plazaFill.intensity = lerp(3.0, 2.4, nightFactor);
    plazaNorthFill.intensity = lerp(2.8, 2.2, nightFactor);
    plazaSouthFill.intensity = lerp(2.6, 2.0, nightFactor);

    limeFloorMat.emissiveIntensity = lerp(0.06, 0.04, nightFactor);
    daisFloorMat.emissiveIntensity = limeFloorMat.emissiveIntensity;
    limeWallMat.emissiveIntensity = lerp(0.06, 0.04, nightFactor);
    limeTrimMat.emissiveIntensity = lerp(0.05, 0.03, nightFactor);

    // Keep directional shadow frustum tightly centered on the player (0.5 m snap avoids edge shimmer)
    const snapX = Math.round(player.x * 2) * 0.5;
    const snapZ = Math.round(player.z * 2) * 0.5;
    dirLight.target.position.set(snapX, 0, snapZ);
    dirLight.position.set(snapX + DIR_LIGHT_OFFSET.x, DIR_LIGHT_OFFSET.y, snapZ + DIR_LIGHT_OFFSET.z);
    dirLight.target.updateMatrixWorld();
    plazaSun.castShadow = postFx.secondaryShadowsAllowed && player.z > -58;

    plazaFogLiveCol.copy(plazaFogDayCol).lerp(plazaFogNightCol, nightFactor);
    gateFogLiveCol.copy(gateFogDayCol).lerp(gateFogNightCol, nightFactor);
    // RenderPass writes linear HDR into EffectComposer; OutputPass applies tone mapping + sRGB once.
    const fogColorSpace = postFx.fogColorSpace;
    spatialFogUniforms.uSpatialCamPos.value.copy(camera.position);
    plazaFogLiveCol.getRGB(spatialFogUniforms.uPlazaFogColor.value, fogColorSpace);
    gateFogLiveCol.getRGB(spatialFogUniforms.uGateFogColor.value, fogColorSpace);
    beltFogCol.getRGB(spatialFogUniforms.uBeltFogColor.value, fogColorSpace);
    midBeltFogCol.getRGB(spatialFogUniforms.uMidBeltFogColor.value, fogColorSpace);
    deepBeltFogCol.getRGB(spatialFogUniforms.uDeepBeltFogColor.value, fogColorSpace);
    spatialFogUniforms.uGateFogDensity.value = 0.011 + steamBoost * 0.010;

    scene.fog.color.copy(plazaFogLiveCol);
    scene.fog.density = SPEC.zones.plaza.fogDensity;
    scene.background.copy(plazaFogLiveCol);
    basinHorizon.update(elapsed, nightFactor, fogColorSpace);

    camera.getWorldDirection(tmpVec);
    const targetLookNorth = smooth(-0.45, 0.45, -tmpVec.z);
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
      } else if ((newZone === 'belt' || newZone === 'excavation' || newZone === 'excavationWest') && !lastOutside) {
        lastOutside = true;
        switchZoneBgm('plains');
        if (newZone === 'belt') {
          showHint('踏出熏蒸門：濕熱土腥與發酵甜味撲面而來，腳下菌毯略微回彈，孢子霧漸濃', 4800);
        }
      } else if (newZone === 'excavation' && lastZoneKey === 'belt') {
        showHint('踏入遠北遺跡挖掘場：碎石地面與木架間散落著半埋石碑與遺物箱', 4000);
      } else if (newZone === 'excavationWest' && lastZoneKey === 'belt') {
        showHint('踏入西側遺跡挖掘區：廢棄木架與探坑間仍留有未運走的石碑與遺物箱', 4000);
      } else if (newZone === 'plaza' && lastOutside) {
        lastOutside = false;
        switchZoneBgm('town');
        showHint('回到無菌圈廣場：空氣立刻乾燥微涼、四周近乎無聲', 4200);
      }
      lastZoneKey = newZone;
      updateBgmHud();
    }

    if (isTeleportTransitionActive()) {
      zoneBanner.hideImmediate();
    } else if (!isGateBlocked()) {
      zoneBanner.update(bannerZoneAt(player.x, player.z), player.x, player.z, nowMs);
    }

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

        if (Math.abs(px) > 0.45) {
          px -= Math.sign(px) * inwardPull * dt;
        }
        px += Math.sin(elapsed * 1.45 + i * 1.17) * 0.22 * dt;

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

    for (let i = 0; i < allBeltCapMats.length; i++) {
      allBeltCapMats[i].emissiveIntensity = 1.46 + Math.sin(elapsed * 1.3 + i * 2.1) * 0.30;
    }
    for (const gm of glowMats) {
      gm.mat.opacity = gm.base * (0.82 + 0.18 * Math.sin(elapsed * 1.1 + gm.phase));
    }
    for (const bl of bioLights) {
      bl.light.intensity = bl.base * (0.86 + 0.14 * Math.sin(elapsed * 1.2 + bl.phase));
    }

    for (let i = 0; i < sporeCount; i++) {
      const ph = sporePhase[i];
      sporePos[i * 3] += Math.sin(elapsed * 0.45 + ph) * 0.28 * dt;
      sporePos[i * 3 + 1] += Math.cos(elapsed * 0.6 + ph) * 0.14 * dt;
      sporePos[i * 3 + 2] += Math.sin(elapsed * 0.3 + ph * 1.7) * 0.18 * dt;
      if (sporePos[i * 3 + 1] < 0.25) sporePos[i * 3 + 1] = 7.6;
      if (sporePos[i * 3 + 1] > 8.2) sporePos[i * 3 + 1] = 0.4;
    }
    sporeGeo.attributes.position.needsUpdate = true;

    // 5) HUD update
    syncHudDisplay(newZone, outerMix, inGateFactor, gateSteamDepth, deeperBelt);

    postFx.render();
    if (!sceneReadyResolved) {
      sceneReadyResolved = true;
      if (resolveSceneReady) resolveSceneReady();
    }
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

  // Expose lightweight debug hook
  window.__floor005 = {
    page: 'overworld',
    player,
    setPlayer: (x, z, yaw = 0, pitch = 0.04) => {
      cameraRecenterActive = false;
      Object.assign(player, { x, z, yaw, pitch });
      footstepDist = 0;
      smoothLookNorth = computeLookNorth();
      const zKey = zoneAt(x, z);
      lastZoneKey = zKey;
      lastOutside = zKey !== 'plaza';
      syncTeleportUi(true);
      syncGatherUi(true);
      syncNpcUi(true);
      syncCultureUi(true);
    },
    get zone() { return zoneAt(player.x, player.z); },
    get pointerLocked() { return pointerLook.locked; },
    get jumpY() { return jump.y; },
    get jumpGrounded() { return jump.grounded; },
    tryJump: () => jump.tryJump(),
    releasePointerLook: () => pointerLook.release(),
    get zoneBanner() { return zoneBanner.getState(); },
    get skyReady() { return Boolean(sky); },
    get inventory() { return Object.fromEntries(inventory); },
    get teleportCircleActivation() { return overworldTeleportCircle.getActivation(); },
    get npcs() {
      return npcs.map((n) => ({
        id: n.id,
        name: n.name,
        x: n.x,
        z: n.z,
        modelUrl: n.modelUrl,
        modelRole: n.modelRole,
        modelStatus: n.modelStatus,
        glbActive: n.glbActive,
        measuredHeight: n.measuredHeight,
        nameplateY: Number(n.nameSprite.position.y.toFixed(3)),
        nameplateRenderOrder: n.nameSprite.renderOrder,
        nameplateDepthTest: n.nameSprite.material.depthTest,
        propsAttached: n.propsAttached.slice(),
      }));
    },
    npcsSettled: () => npcGlbsSettledPromise,
    get dialogueOpen() { return dialogueOpen; },
    get perf() {
      return {
        tier: postFx.tier,
        avgFps: postFx.avgFps,
        bloomEnabled: postFx.bloomEnabled,
        bloomResScale: postFx.bloomResScale,
        shadowMapSize: dirLight.shadow.mapSize.x,
      };
    },
    get pbr() { return pbr.status; },
    pbrSettled: () => pbr.whenSettled(),
    previewTeleportFx,
    get sfxStats() { return sfx.stats(); },
    playSfx: (n, o) => sfx.play(n, o),
    get loadingState() {
      return {
        active: loadingActive,
        stage: currentLoadStage,
        pct: currentLoadPct,
        history: loadStageHistory.slice(),
      };
    },
    get loginState() {
      return {
        active: loginActive,
        done: loginDone,
        skipped: loginSkipped,
        autoSkipped: loginAutoSkipped,
        reason: loginSkipReason,
        playerId: activePlayerId,
      };
    },
    ui: saoUi,
    get worldBounds() {
      return {
        beltMinZ: SPEC.beltMinZ,
        beltHalfW: SPEC.beltHalfW,
        excavation: SPEC.excavation,
        westExcavation: SPEC.westExcavation,
        teleportCircle: SPEC.teleportCircle.overworld,
      };
    },
  };

  syncTeleportUi(true);
  syncGatherUi(true);
  syncNpcUi(true);
  requestAnimationFrame(tick);

  // ─── Staged Loading Completion Gate -> Shared LINK START Login ────────────
  function markLinkStartSessionDone() {
    try {
      if (window.sessionStorage) window.sessionStorage.setItem(LINK_START_DONE_KEY, '1');
    } catch {}
  }

  function finishLoginGate({ playerId = '', skipped = false, autoSkipped = false, reason = null } = {}) {
    if (loginDone) return;
    loginActive = false;
    loginDone = true;
    loginSkipped = Boolean(skipped);
    if (autoSkipped) loginAutoSkipped = true;
    if (reason) loginSkipReason = reason;
    activePlayerId = playerId || '';
    document.body.classList.remove('f005-login-active');
    markLinkStartSessionDone();
    // Completing interactive LINK START counts as a user gesture (even if low-FPS ladder short-circuits the dive);
    // always respect persisted mute preference.
    if ((!skipped || loginSubmitGesture) && soundOn && !loadAudioMuted()) {
      activateAudioOnGesture();
    }
    if (!returningViaTeleport) {
      showHint(initialHint, 5600);
    }
  }

  function getAutoSkipReason() {
    const reducedMotion = typeof window !== 'undefined'
      && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return 'reduced_motion';
    if (postFx && (!postFx.bloomEnabled || postFx.tier >= 2)) return 'low_fps_tier';
    return null;
  }

  await Promise.all([
    sceneReadyPromise,
    Promise.race([sharedSkyPromise, new Promise((resolve) => setTimeout(resolve, 1500))]),
  ]);

  setLoadStage(100, 'LINK START');
  if (returningViaTeleport) {
    dismissLoadingOverlay(true);
    finishLoginGate({ skipped: true, autoSkipped: true, reason: 'teleport_return' });
    return;
  }

  await yieldToPaint();
  await new Promise((resolve) => setTimeout(resolve, 220));
  const autoSkipReason = getAutoSkipReason();
  if (autoSkipReason) {
    dismissLoadingOverlay(false);
    finishLoginGate({ skipped: true, autoSkipped: true, reason: autoSkipReason });
    return;
  }

  loginActive = true;
  document.body.classList.add('f005-login-active');
  try {
    const { launchLinkStartLogin } = await import('../../shared/link-start-login.js');
    launchLinkStartLogin({
      floorNumber: 5,
      floorTitle: '地下遺跡與遺物之都（卡爾路因）',
      floorSubtitle: 'FLOOR 005 // KARLUIN — CITY OF RUINS & RELICS',
      allowCustomId: true,
      muted: !soundOn,
      onComplete: ({ playerId, skipped }) => {
        finishLoginGate({
          playerId,
          skipped,
          autoSkipped: loginAutoSkipped,
          reason: loginSkipReason || (skipped ? 'user_skip' : 'authenticated'),
        });
      },
    });
    // Prime streaming BGM synchronously on the user's LINK START click/Enter gesture
    const lsSubmit = document.getElementById('sao-ls-submit');
    const lsInput = document.getElementById('sao-ls-id-input');
    const primeOnGesture = () => {
      loginSubmitGesture = true;
      if (soundOn && !loadAudioMuted()) bgm.prime([currentBgmTrack]);
    };
    if (lsSubmit) lsSubmit.addEventListener('click', primeOnGesture, { once: true });
    if (lsInput) {
      lsInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') primeOnGesture();
      });
    }
    await yieldToPaint();
    dismissLoadingOverlay(false);
  } catch (err) {
    console.warn('[floor-005] Shared Link Start login fallback:', err);
    dismissLoadingOverlay(false);
    finishLoginGate({ skipped: true, autoSkipped: true, reason: 'import_error' });
  }
}
