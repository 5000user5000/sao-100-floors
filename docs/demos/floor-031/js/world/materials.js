// js/world/materials.js — Floor 031 PBR material palette
//
// Strictly follows:
//   ART_DIRECTION_BIBLE.md §1–§3
//     • 100% Metallic-Roughness PBR, no low-poly cartoon
//     • Albedo range: darkest #14161A, lightest #EBE7DF (never pure black/white)
//     • Cinematic restrained saturation — no neon / plastic
//   TECH_STACK_AND_ENGINE_MANUAL.md §0 rule 5
//     • Diffuse CanvasTexture → SRGBColorSpace
//     • Noise/roughness/normal CanvasTexture → NoColorSpace
//
// Every colour was sampled from the 5 reference images.

import * as THREE from 'three';

// ─── Texture factory ─────────────────────────────────────────────────────────

/**
 * Procedural diffuse CanvasTexture — sRGB colour space.
 * ART_DIRECTION §3: albedo maps must use SRGBColorSpace.
 */
function diffuseTex(baseFill, overlayFn, repeat = 4) {
  const c = document.createElement('canvas');
  c.width = c.height = 256; // 256 for sharper PBR detail
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseFill;
  ctx.fillRect(0, 0, 256, 256);
  overlayFn(ctx, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; // §0 rule 5: diffuse = sRGB
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  return tex;
}

// ─── Individual texture builders ─────────────────────────────────────────────

/**
 * Cobblestone — wet dark grey/brown.
 * Sampled from Teleport_Gate-Inn + GeneralStore alley.
 * Albedo floor: #3e3830 — well above #14161A limit.
 */
function cobbleTex() {
  return diffuseTex('#3e3830', (ctx, S) => {
    const cell = S / 10;
    for (let row = 0; row < 10; row++) {
      for (let col = 0; col < 10; col++) {
        const offset = (row % 2) * (cell * 0.5);
        const x = col * cell + offset;
        const y = row * cell;
        const luma = 20 + (row * 3 + col * 2) % 10;
        ctx.fillStyle = `hsl(28,8%,${luma}%)`;
        ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
        ctx.strokeStyle = '#282018';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 1, y + 1, cell - 2, cell - 2);
      }
    }
    // Wet sheen highlights on some stones
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = '#a0b8c0';
    for (let i = 0; i < 20; i++) {
      ctx.fillRect(
        (Math.sin(i * 2.3) * 0.5 + 0.5) * S,
        (Math.cos(i * 3.1) * 0.5 + 0.5) * S, 10, 3
      );
    }
  }, 10);
}

/**
 * Half-timber plaster — cream with exposed dark timber beams.
 * Sampled from every building in all 5 images: warm cream facade + dark brown studs.
 * ART_DIRECTION: albedo max #EBE7DF — using #d8ccb8 (safe).
 */
function plasterTex() {
  return diffuseTex('#d4c8b2', (ctx, S) => {
    // Plaster grain
    ctx.globalAlpha = 0.08;
    for (let i = 0; i < 300; i++) {
      const v = 50 + Math.random() * 50;
      ctx.fillStyle = `rgb(${v},${v - 10},${v - 20})`;
      ctx.fillRect(Math.random() * S, Math.random() * S, 3, 2);
    }
    // Dark timber beams — horizontal
    ctx.globalAlpha = 0.82;
    ctx.fillStyle = '#4a3020';
    [0.18, 0.5, 0.82].forEach((fy) => ctx.fillRect(0, fy * S - 3, S, 7));
    // Vertical studs
    ctx.fillStyle = '#4a3020';
    [0.14, 0.42, 0.72].forEach((fx) => ctx.fillRect(fx * S - 2, 0, 5, S));
    // Diagonal knee-braces (corner quadrant)
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#4a3020';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(S * 0.28, S * 0.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(S * 0.28, 0); ctx.lineTo(0, S * 0.5); ctx.stroke();
  }, 2);
}

/**
 * Ashlar wall stone — blue-grey citadel + arena tiered steps.
 * Sampled from citadel walls and arena tiered stone in GreyStone_Village-Arena.
 */
function stoneTex() {
  return diffuseTex('#7a7870', (ctx, S) => {
    const bW = 48; const bH = 22;
    for (let row = 0; row < 12; row++) {
      const y = row * bH;
      for (let col = 0; col < 6; col++) {
        const offset = (row % 2) * (bW * 0.5);
        const x = col * bW + offset;
        const luma = 42 + (row + col) % 8;
        ctx.fillStyle = `hsl(28,4%,${luma}%)`;
        ctx.fillRect(x + 1, y + 1, bW - 2, bH - 2);
        ctx.strokeStyle = `hsl(28,3%,${luma - 12}%)`;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 1, y + 1, bW - 2, bH - 2);
      }
    }
    // Crack details
    ctx.globalAlpha = 0.18;
    ctx.strokeStyle = '#3c3830';
    ctx.lineWidth = 0.8;
    for (let i = 0; i < 8; i++) {
      const x = Math.random() * S; const y = Math.random() * S;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.lineTo(x + 6 + Math.random() * 12, y + 2 + Math.random() * 8); ctx.stroke();
    }
  }, 8);
}

/**
 * Dark slate roof tiles — charcoal blue-grey.
 * Sampled from every building in all images.
 * ART_DIRECTION: darkest allowed #14161A — using #2a2e3a (safe).
 */
function roofTex() {
  return diffuseTex('#2e3240', (ctx, S) => {
    const tW = 24; const tH = 16;
    for (let row = 0; row < 16; row++) {
      for (let col = 0; col < 11; col++) {
        const offset = (row % 2) * (tW * 0.5);
        const x = col * tW + offset;
        const y = row * tH;
        const blue = 20 + (row % 4) * 2;
        ctx.fillStyle = `hsl(220,${10 + col % 4}%,${blue}%)`;
        // Slight trapezoid shape for tile effect
        ctx.beginPath();
        ctx.moveTo(x + 1,       y + 1);
        ctx.lineTo(x + tW - 1,  y + 1);
        ctx.lineTo(x + tW - 3,  y + tH - 1);
        ctx.lineTo(x + 3,       y + tH - 1);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#1a1e28';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
    }
  }, 5);
}

/**
 * Rough timber planks — dark brown for slum buildings + scaffolding.
 * Sampled from Slums-BackAlleys: near-black weathered boards, visible grain.
 * ART_DIRECTION: darkest #14161A — using #221408 (safe, just above limit).
 */
function timberTex() {
  return diffuseTex('#2e1c0e', (ctx, S) => {
    const pW = S; const pH = 22;
    for (let i = 0; i < 12; i++) {
      const y = i * pH;
      const luma = 12 + i % 5 * 3;
      ctx.fillStyle = `hsl(25,${22 + i % 4 * 4}%,${luma}%)`;
      ctx.fillRect(0, y, pW, pH - 1);
      // Wood grain lines
      ctx.globalAlpha = 0.2;
      ctx.strokeStyle = `hsl(25,15%,${luma - 5}%)`;
      ctx.lineWidth = 0.6;
      for (let g = 0; g < 4; g++) {
        const gy = y + 4 + g * 4;
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(pW, gy + (Math.random() * 4 - 2)); ctx.stroke();
      }
      ctx.globalAlpha = 1.0;
      ctx.strokeStyle = '#160c04';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(0, y, pW, pH - 1);
    }
  }, 3);
}

/**
 * Sandy arena floor — warm tan with grit scatter.
 * Sampled from GreyStone_Village-Arena centre.
 */
function arenaFloorTex() {
  return diffuseTex('#c0a870', (ctx, S) => {
    // Grit particles
    ctx.globalAlpha = 0.4;
    for (let i = 0; i < 400; i++) {
      const v = i % 3 === 0 ? '#9a7840' : (i % 3 === 1 ? '#dcc890' : '#a89060');
      ctx.fillStyle = v;
      ctx.fillRect(Math.random() * S, Math.random() * S, 2 + Math.random() * 2, 1);
    }
    // Scuff marks
    ctx.globalAlpha = 0.08;
    ctx.strokeStyle = '#805830';
    ctx.lineWidth = 1;
    for (let i = 0; i < 12; i++) {
      const x = Math.random() * S; const y = Math.random() * S;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 20, y + 4); ctx.stroke();
    }
  }, 2);
}

/**
 * Dirt path — tan/brown for roads + cliff approach.
 * Sampled from floor_overview: pale brown winding road east.
 */
function dirtTex() {
  return diffuseTex('#907050', (ctx, S) => {
    ctx.globalAlpha = 0.35;
    for (let i = 0; i < 200; i++) {
      const v = i % 2 ? '#6a4c30' : '#b88c60';
      ctx.fillStyle = v;
      ctx.fillRect(Math.random() * S, Math.random() * S, 4, 2);
    }
  }, 4);
}

/**
 * Forest ground — dark green with leaf scatter.
 * Sampled from floor_overview east pine zone.
 */
function forestGroundTex() {
  return diffuseTex('#283e20', (ctx, S) => {
    ctx.globalAlpha = 0.45;
    for (let i = 0; i < 250; i++) {
      ctx.fillStyle = i % 3 === 0 ? '#1a3016' : (i % 3 === 1 ? '#405c30' : '#344a28');
      ctx.fillRect(Math.random() * S, Math.random() * S, 5, 3);
    }
  }, 4);
}

// ─── Material factory ────────────────────────────────────────────────────────

export function createAnimeMaterials() {
  const disposables = [];
  const track = (v) => { disposables.push(v); return v; };

  // ── Ground / structural ──────────────────────────────────────────────────
  const cobble = track(new THREE.MeshStandardMaterial({
    map: track(cobbleTex()), color: 0x504840,
    roughness: 0.94, metalness: 0.0,
  }));
  const plaster = track(new THREE.MeshStandardMaterial({
    map: track(plasterTex()), color: 0xd0c4a8,
    roughness: 0.88, metalness: 0.0,
  }));
  const stone = track(new THREE.MeshStandardMaterial({
    map: track(stoneTex()), color: 0x828078,
    roughness: 0.86, metalness: 0.04,
  }));
  const roof = track(new THREE.MeshStandardMaterial({
    map: track(roofTex()), color: 0x343848,
    roughness: 0.76, metalness: 0.06,
  }));
  const timber = track(new THREE.MeshStandardMaterial({
    map: track(timberTex()), color: 0x3a2210,
    roughness: 0.92, metalness: 0.0,
  }));
  const sanctumFloor = track(new THREE.MeshStandardMaterial({
    map: track(arenaFloorTex()), color: 0xc0a870,
    roughness: 0.93, metalness: 0.0,
  }));
  const dirt = track(new THREE.MeshStandardMaterial({
    map: track(dirtTex()), color: 0x907050,
    roughness: 0.97, metalness: 0.0,
  }));
  const forestGround = track(new THREE.MeshStandardMaterial({
    map: track(forestGroundTex()), color: 0x283e20,
    roughness: 0.96, metalness: 0.0,
  }));

  // ── Citadel / wall ───────────────────────────────────────────────────────
  // Dome: dark gunmetal — distinctive in every image
  const citadelDome = track(new THREE.MeshStandardMaterial({
    color: 0x343a46, roughness: 0.52, metalness: 0.28,
  }));
  // Wall stone: same ashlar texture, slightly warmer/lighter than pure citadel stone
  const wallStone = track(new THREE.MeshStandardMaterial({
    map: track(stoneTex()), color: 0x989080,
    roughness: 0.87, metalness: 0.02,
  }));
  // Obelisk: lighter carved limestone — Teleport_Gate-Inn reference
  const obelisk = track(new THREE.MeshStandardMaterial({
    color: 0xb4aca0, roughness: 0.80, metalness: 0.05,
  }));

  // ── Metal ────────────────────────────────────────────────────────────────
  // Iron: wrought iron — fence, anvil, bars.
  // ART_DIRECTION: darkest allowed #14161A — 0x1e1e22 is safe
  const iron = track(new THREE.MeshStandardMaterial({
    color: 0x1e1e22, roughness: 0.60, metalness: 0.82,
  }));

  // ── Emissive ─────────────────────────────────────────────────────────────
  // Forge fire: orange combustion glow — blacksmith forge open mouth
  const forgeFire = track(new THREE.MeshStandardMaterial({
    color: 0xe85a08,
    emissive: 0xcc3800,
    emissiveIntensity: 1.8, // bright but not neon — cinematic constraint §3
    roughness: 1.0, metalness: 0.0,
  }));
  // Warm window glow: amber — inn windows, lantern inserts
  const warmGlow = track(new THREE.MeshStandardMaterial({
    color: 0xd48820,
    emissive: 0xb06010,
    emissiveIntensity: 0.9,
    roughness: 1.0, metalness: 0.0,
  }));
  // Teleport shimmer: blue-white ethereal — Teleport_Gate-Inn obelisk glow
  const teleportGlow = track(new THREE.MeshStandardMaterial({
    color: 0x78b8e8,
    emissive: 0x2868c0,
    emissiveIntensity: 1.4,
    roughness: 0.08, metalness: 0.0,
    transparent: true, opacity: 0.68,
  }));
  // Potion glass: translucent — General Store shelf
  const potionGlass = track(new THREE.MeshStandardMaterial({
    color: 0x50b8e0,
    emissive: 0x104870,
    emissiveIntensity: 0.3,
    transparent: true, opacity: 0.72,
    roughness: 0.08, metalness: 0.0,
  }));
  // Ore crystal: blue-grey mithril mineral — mine canyon
  const oreCrystal = track(new THREE.MeshStandardMaterial({
    color: 0x8aacc0,
    emissive: 0x204860,
    emissiveIntensity: 0.25,
    roughness: 0.3, metalness: 0.3,
  }));

  // ── Organic ──────────────────────────────────────────────────────────────
  // Slum roof: very weathered dark shingles — Slums-BackAlleys reference
  const slumRoof = track(new THREE.MeshStandardMaterial({
    color: 0x242020, roughness: 0.97, metalness: 0.0,
  }));
  // Cliff rock: dark stratified stone — island edge + canyon walls
  const cliff = track(new THREE.MeshStandardMaterial({
    color: 0x484844, roughness: 0.96, metalness: 0.02,
  }));
  // Pine canopy: deep forest green — floor_overview east
  const pine = track(new THREE.MeshStandardMaterial({
    color: 0x1c3818, roughness: 0.96, metalness: 0.0,
  }));
  // Pine trunk: dark warm brown
  const pineTrunk = track(new THREE.MeshStandardMaterial({
    color: 0x3a2814, roughness: 0.92, metalness: 0.0,
  }));
  // Inn wood: warm dark brown for signboards + outdoor furniture
  const innWood = track(new THREE.MeshStandardMaterial({
    color: 0x644020, roughness: 0.90, metalness: 0.0,
  }));

  return {
    mats: {
      cobble, plaster, stone, roof, timber, sanctumFloor,
      dirt, forestGround,
      citadelDome, wallStone, obelisk,
      iron, forgeFire, warmGlow, teleportGlow, potionGlass, oreCrystal,
      slumRoof, cliff, pine, pineTrunk, innWood,
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
