/**
 * Floor 10 content — quests.
 * Main campaign 靜與鋒 + 4 side quests (道場破門弟子 / 鍛冶師的失傳刀紋 / 茶屋的情報交換 / 竹林走失的採筍童),
 * following the quest_state_machine blocks in floors/floor-010/quests/*.md.
 *
 * Status: available → active → ready_to_turn_in → completed.
 * Gold rule 7: every quest completion (and key milestones) applies an idempotent, visible 3D scene
 * change under the "floor10-content-world" group, and emits 'worldChange' / 'questComplete'.
 */

import { t } from './i18n.js';
import {
  resolveTHREE, resolveScene, playerPos, dist2, createEmitter, mat, mesh, makeLantern, setLanternLit,
  makeMarker, disposeObject, notify,
} from './util.js';

export const QUEST_STATUS = Object.freeze(['available', 'active', 'ready_to_turn_in', 'completed']);

export const QUEST_DEFS = Object.freeze([
  {
    id: 'main', questId: 'quest-f010-main-stillness-and-edge', type: 'main',
    titleKey: 'quest.main.title', givers: ['soichiro', 'ochiyo'],
    rewards: { exp: 3000, note: 'per player; boss pool separate' },
    flags: ['flag_f010_main_three_rules_learned', 'flag_f010_main_approach_mapped', 'flag_f010_main_disciplined_approach', 'flag_f010_main_forced_breakthrough', 'flag_f010_boss_ichimonji_defeated'],
    initialStep: 'S0_arrival',
  },
  {
    id: 'disciple', questId: 'quest-f010-expelled-disciple', type: 'side',
    titleKey: 'quest.disciple.title', givers: ['soichiro', 'aoba'],
    rewards: { col: 1200, exp: 4500, items: ['竹鋼錠 ×1', '道場木劍 ×1'] },
    flags: ['flag_f010_disciple_reconciled', 'flag_f010_disciple_departed', 'flag_f010_sword_grave_known'],
    initialStep: 'S0_available',
  },
  {
    id: 'blade', questId: 'quest-f010-lost-blade-pattern', type: 'side',
    titleKey: 'quest.blade.title', givers: ['genzo'],
    rewards: { col: 1500, exp: 5000, items: ['竹鋼錠 ×2', '初級結晶碎片 ×1'] },
    flags: ['flag_f010_blade_pattern_restored', 'flag_f010_blade_pattern_sealed', 'flag_f010_bamboo_steel_learned'],
    initialStep: 'S0_available',
  },
  {
    id: 'tea', questId: 'quest-f010-teahouse-information', type: 'side',
    titleKey: 'quest.tea.title', givers: ['ochiyo', 'shin'],
    rewards: { col: 1000, exp: 4000, items: ['解毒結晶 ×1', '竹海路線圖 ×1'] },
    flags: ['flag_f010_teahouse_trust', 'flag_f010_false_bamboo_route_exposed', 'flag_f010_information_buyout', 'flag_f010_caravan_seed_to_f011'],
    initialStep: 'S0_available',
  },
  {
    id: 'child', questId: 'quest-f010-lost-bamboo-child', type: 'side',
    titleKey: 'quest.child.title', givers: ['ochiyo', 'villageBoard'],
    rewards: { col: 800, exp: 3500, items: ['藥草 ×3', '竹製水筒 ×1'] },
    flags: ['flag_f010_child_rescued', 'flag_f010_bamboo_navigation_learned', 'flag_f010_shoot_grove_protected'],
    initialStep: 'S0_available',
  },
]);

/** World interactables placed by the content layer (positions in demo coordinates). */
export const WORLD_OBJECTS = Object.freeze([
  { id: 'forestRules', labelKey: 'obj.forestRules', x: 5.8, z: 24.2 },
  { id: 'beaconWind', labelKey: 'obj.beaconWind', x: -6, z: 12 },
  { id: 'beaconNode', labelKey: 'obj.beaconNode', x: 9, z: -20 },
  { id: 'beaconSound', labelKey: 'obj.beaconSound', x: -10, z: -36 },
  { id: 'approachSurvey', labelKey: 'obj.supplyPoint', x: 0, z: -8 },
  { id: 'arenaGate', labelKey: 'zone.arena', x: 0, z: -57 },
  { id: 'swordGrave', labelKey: 'obj.swordGrave', x: 35, z: -31 },
  { id: 'oldBamboo', labelKey: 'obj.oldBamboo', x: 14, z: -44 },
  { id: 'oldForge', labelKey: 'obj.oldForge', x: -27, z: 29 },
  { id: 'falseRoute', labelKey: 'obj.falseRoute', x: -22, z: -26 },
  { id: 'villageBoard', labelKey: 'obj.villageBoard', x: -31, z: 13 },
  { id: 'trailClue1', labelKey: 'obj.trailClue', x: -26, z: 4 },
  { id: 'trailClue2', labelKey: 'obj.trailClue', x: -23, z: 0 },
  { id: 'trailClue3', labelKey: 'obj.trailClue', x: -21, z: -3 },
  { id: 'hut', labelKey: 'obj.hut', x: -20, z: -4.5 },
  { id: 'fogCheck1', labelKey: 'obj.fogCheck', x: -24, z: 1 },
  { id: 'fogCheck2', labelKey: 'obj.fogCheck', x: -28, z: 6 },
  { id: 'fogCheck3', labelKey: 'obj.fogCheck', x: -31, z: 10 },
  { id: 'villageGate', labelKey: 'zone.village', x: -32, z: 12.5 },
  { id: 'groveSurvey', labelKey: 'zone.outskirts', x: -27, z: 8 },
]);

const ALIAS = {};
for (const d of QUEST_DEFS) { ALIAS[d.id] = d.id; ALIAS[d.questId] = d.id; }

export function createQuestSystem(ctx = {}, deps = {}) {
  const THREE = resolveTHREE(ctx);
  const scene = resolveScene(ctx);
  const events = createEmitter();
  const flags = {};
  const world = { root: null, changes: new Map(), objects: new Map(), animated: [] };
  let npcs = deps.npcs || null;

  const quests = new Map();
  for (const def of QUEST_DEFS) {
    quests.set(def.id, { id: def.id, questId: def.questId, status: 'available', step: def.initialStep, branch: null, data: {}, startedVia: null });
  }

  const q = id => quests.get(ALIAS[id]);
  const defOf = id => QUEST_DEFS.find(d => d.id === ALIAS[id]);

  function setFlag(name, value = true) {
    if (flags[name] === value) return;
    flags[name] = value;
    events.emit('flag', { flag: name, value });
    try { ctx.setFlag?.(name, value); ctx.seed?.setFlag?.(name, value); } catch (err) { console.error('[floor10 quests] setFlag failed', name, err); }
    applyFlagVisuals(name);
  }

  // ---------------------------------------------------------------- 3D world
  function initWorld() {
    if (!THREE || !scene) return;
    const root = new THREE.Group();
    root.name = 'floor10-content-world';
    scene.add(root);
    world.root = root;
    for (const o of WORLD_OBJECTS) {
      const g = new THREE.Group();
      g.name = 'obj-' + o.id;
      g.position.set(o.x, 0, o.z);
      let body;
      if (o.id.startsWith('beacon')) {
        body = mesh(THREE, new THREE.CylinderGeometry(0.12, 0.16, 1.8, 6), mat(THREE, 0x6b8f4e), 'beacon-post');
        body.position.y = 0.9;
        const top = makeMarker(THREE, 0x88aaff, 2.05);
        top.name = 'beacon-light';
        g.add(top);
      } else if (o.id.startsWith('trailClue')) {
        body = mesh(THREE, new THREE.ConeGeometry(0.18, 0.35, 5), mat(THREE, 0xc9b27a), 'husk');
        body.position.y = 0.12;
      } else if (o.id === 'hut') {
        body = mesh(THREE, new THREE.BoxGeometry(3, 2, 2.6), mat(THREE, 0x7a6242), 'hut-body');
        body.position.y = 1;
        body.visible = false;
        const roof = mesh(THREE, new THREE.ConeGeometry(2.4, 1.1, 4), mat(THREE, 0x4f5d3a), 'hut-roof');
        roof.position.y = 2.5; roof.rotation.y = Math.PI / 4;
        roof.visible = false;
        g.add(roof);
      } else if (o.id === 'swordGrave') {
        body = mesh(THREE, new THREE.BoxGeometry(0.5, 1.1, 0.25), mat(THREE, 0x8a8a86), 'grave-stone');
        body.position.y = 0.55;
        const sword = mesh(THREE, new THREE.BoxGeometry(0.06, 1.3, 0.02), mat(THREE, 0xbfc4c9), 'grave-sword');
        sword.position.set(0.45, 0.65, 0); sword.rotation.z = 0.08;
        g.add(sword);
      } else if (o.id === 'oldBamboo') {
        body = mesh(THREE, new THREE.CylinderGeometry(0.22, 0.26, 7, 8), mat(THREE, 0x5f8a3c), 'old-bamboo');
        body.position.y = 3.5;
        body.visible = false;
      } else if (o.id === 'oldForge') {
        body = mesh(THREE, new THREE.BoxGeometry(1.6, 1.1, 1.2), mat(THREE, 0x3b3330), 'old-forge');
        body.position.y = 0.55;
      } else if (o.id.endsWith('Board') || o.id === 'forestRules') {
        body = mesh(THREE, new THREE.BoxGeometry(1.6, 1.0, 0.08), mat(THREE, 0x8a6a42), 'board');
        body.position.y = 1.3;
        body.visible = false;
        for (const sx of [-0.7, 0.7]) {
          const leg = mesh(THREE, new THREE.BoxGeometry(0.1, 1.4, 0.1), mat(THREE, 0x5a4328), 'board-leg');
          leg.position.set(sx, 0.7, 0);
          leg.visible = false;
          g.add(leg);
        }
      } else {
        body = mesh(THREE, new THREE.CylinderGeometry(0.3, 0.35, 0.25, 8), mat(THREE, 0x9a9486), 'spot');
        body.position.y = 0.12;
      }
      g.add(body);
      const mk = makeMarker(THREE, 0xffe27a, o.id === 'oldBamboo' ? 2.2 : 2.0);
      mk.visible = false;
      g.add(mk);
      g.userData.marker = mk;
      root.add(g);
      world.objects.set(o.id, g);
    }
  }

  function group(name) {
    if (!world.root) return null;
    let g = world.changes.get(name);
    if (!g) { g = new THREE.Group(); g.name = 'change-' + name; world.root.add(g); world.changes.set(name, g); }
    return g;
  }

  function lanternRow(g, pts, lit = true) {
    for (const [x, z] of pts) { const l = makeLantern(THREE, lit); l.position.set(x, 0, z); g.add(l); }
  }

  function signBoard(g, x, z, color, ry = 0) {
    const b = mesh(THREE, new THREE.BoxGeometry(1.2, 0.8, 0.06), mat(THREE, color), 'sign');
    b.position.set(x, 1.25, z); b.rotation.y = ry;
    const leg = mesh(THREE, new THREE.BoxGeometry(0.08, 1.2, 0.08), mat(THREE, 0x5a4328), 'sign-leg');
    leg.position.set(x, 0.6, z - 0.02);
    g.add(b, leg);
    return b;
  }

  /**
   * Idempotent world-change appliers (Gold rule 7). Each returns true if applied now.
   */
  const APPLIERS = {
    // ---- main ----
    main_beacons() {
      const g = group('main_beacons'); if (!g) return;
      for (const id of ['beaconWind', 'beaconNode', 'beaconSound']) {
        const o = world.objects.get(id);
        const light = o?.getObjectByName('beacon-light');
        if (light?.material?.color) light.material.color.setHex(0x7dffb0);
        if (light) light.scale.setScalar(1.6);
        const glow = new THREE.PointLight(0x9dffc0, 6, 7, 2);
        glow.position.set(o.position.x, 2.2, o.position.z);
        g.add(glow);
      }
    },
    main_supply_early() { supplyPoint(true); },
    main_supply() { supplyPoint(false); },
    main_stairs() {
      const g = group('main_stairs'); if (!g) return;
      for (let i = 0; i < 9; i++) {
        const s = mesh(THREE, new THREE.BoxGeometry(4, 0.3, 0.9), mat(THREE, 0xb9b3a6), 'stair');
        s.position.set(0, 0.15 + i * 0.3, -88 - i * 0.9);
        g.add(s);
      }
      const gate = mesh(THREE, new THREE.TorusGeometry(2.2, 0.18, 8, 24, Math.PI), new THREE.MeshStandardMaterial({ color: 0x9fd8ff, emissive: 0x4aa8ff, emissiveIntensity: 1.4 }), 'upper-gate');
      gate.position.set(0, 2.9, -96.2);
      g.add(gate);
      const glow = new THREE.PointLight(0xbfe6ff, 10, 14, 2);
      glow.position.set(0, 4, -94);
      g.add(glow);
      // bamboo leaves fall again: gentle particle sheet
      const count = 120;
      const pos = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) { pos[i * 3] = (Math.random() - 0.5) * 30; pos[i * 3 + 1] = 4 + Math.random() * 10; pos[i * 3 + 2] = -72 + (Math.random() - 0.5) * 30; }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const leaves = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xb9d98a, size: 0.18, transparent: true, opacity: 0.85 }));
      leaves.name = 'falling-leaves';
      g.add(leaves);
      world.animated.push({ kind: 'leaves', obj: leaves });
      const early = world.changes.get('main_supply_early');
      if (early) early.visible = true;
    },
    // ---- disciple ----
    disciple_reconciled() {
      const g = group('disciple_reconciled'); if (!g) return;
      const plaque = mesh(THREE, new THREE.BoxGeometry(2.2, 0.6, 0.1), mat(THREE, 0x3f7f78), 'guide-plaque');
      plaque.position.set(18, 3.2, 38.5);
      g.add(plaque);
      lanternRow(g, [[33, -29], [36, -29]]);
    },
    disciple_departed() {
      const g = group('disciple_departed'); if (!g) return;
      const rack = mesh(THREE, new THREE.BoxGeometry(1.4, 0.1, 0.3), mat(THREE, 0x4a3524), 'sword-rack');
      rack.position.set(20.5, 1.6, 38.2);
      const bokken = mesh(THREE, new THREE.BoxGeometry(1.05, 0.05, 0.06), mat(THREE, 0xc8a46a), 'bokken-furawazu');
      bokken.position.set(20.5, 1.7, 18.2 * 0 + 38.05);
      g.add(rack, bokken);
    },
    disciple_graveKnown() {
      const g = group('disciple_graveKnown'); if (!g) return;
      const bowl = mesh(THREE, new THREE.CylinderGeometry(0.14, 0.1, 0.08, 12), mat(THREE, 0xe8e2d0), 'water-bowl');
      bowl.position.set(35, 0.04, -30.3);
      const water = mesh(THREE, new THREE.CylinderGeometry(0.12, 0.12, 0.01, 12), new THREE.MeshStandardMaterial({ color: 0x9fd0e8, roughness: 0.1 }), 'water');
      water.position.set(35, 0.085, -30.3);
      const rice = mesh(THREE, new THREE.BoxGeometry(0.3, 0.22, 0.2), mat(THREE, 0xd8c9a0), 'rice-bag');
      rice.position.set(35.6, 0.11, -30.6);
      g.add(bowl, water, rice);
    },
    // ---- blade ----
    blade_restored() {
      const g = group('blade_restored'); if (!g) return;
      const stand = mesh(THREE, new THREE.BoxGeometry(1.6, 0.9, 0.4), mat(THREE, 0x4a3524), 'blade-stand');
      stand.position.set(-22.5, 0.45, 30);
      g.add(stand);
      for (let i = 0; i < 3; i++) {
        const blade = mesh(THREE, new THREE.BoxGeometry(0.05, 1.0, 0.02), new THREE.MeshStandardMaterial({ color: 0xd6dde3, metalness: 0.8, roughness: 0.25 }), 'patterned-blade');
        blade.position.set(-23.1 + i * 0.6, 1.35, 30);
        for (let k = 0; k < 4; k++) {
          const band = mesh(THREE, new THREE.BoxGeometry(0.055, 0.03, 0.025), mat(THREE, 0x7f8c96), 'pattern-band');
          band.position.set(-23.1 + i * 0.6, 1.05 + k * 0.2, 30);
          g.add(band);
        }
        g.add(blade);
      }
    },
    blade_sealed() {
      const g = group('blade_sealed'); if (!g) return;
      const ash = mesh(THREE, new THREE.CylinderGeometry(0.35, 0.4, 0.05, 10), mat(THREE, 0x2b2b2b), 'rubbing-ash');
      ash.position.set(-24, 0.03, 29.8);
      g.add(ash);
      signBoard(g, -22.5, 30, 0xbfae8a);
    },
    blade_learned() {
      const g = group('blade_learned'); if (!g) return;
      const anvil = mesh(THREE, new THREE.BoxGeometry(0.7, 0.45, 0.3), mat(THREE, 0x3a3d42), 'trial-anvil');
      anvil.position.set(-25.6, 0.55, 32);
      const base = mesh(THREE, new THREE.CylinderGeometry(0.25, 0.3, 0.35, 8), mat(THREE, 0x5a4328), 'anvil-base');
      base.position.set(-25.6, 0.17, 32);
      g.add(anvil, base);
    },
    // ---- tea ----
    tea_exposed() {
      const g = group('tea_exposed'); if (!g) return;
      const board = world.objects.get('villageBoard');
      signBoard(g, -13.2, 36.5, 0xf1ead6); // clarification notice by the teahouse
      const x1 = mesh(THREE, new THREE.BoxGeometry(1.2, 0.08, 0.08), mat(THREE, 0xc0392b), 'dead-end-x1');
      const x2 = x1.clone();
      x1.position.set(-22, 1.4, -26); x2.position.set(-22, 1.4, -26);
      x1.rotation.z = Math.PI / 4; x2.rotation.z = -Math.PI / 4;
      const post = mesh(THREE, new THREE.BoxGeometry(0.08, 1.4, 0.08), mat(THREE, 0x5a4328), 'dead-end-post');
      post.position.set(-22, 0.7, -26);
      g.add(x1, x2, post);
      void board;
      // gatherers return to the outskirts
      for (let i = 0; i < 3; i++) {
        const p = new THREE.Group();
        const body = mesh(THREE, new THREE.CylinderGeometry(0.22, 0.3, 1.0, 8), mat(THREE, 0x6d7f55), 'gatherer');
        body.position.y = 0.5;
        const head = mesh(THREE, new THREE.SphereGeometry(0.18, 8, 6), mat(THREE, 0xe8c4a0), 'gatherer-head');
        head.position.y = 1.15;
        p.add(body, head);
        p.position.set(-8 + i * 3, 0, 9 + (i % 2) * 2);
        g.add(p);
      }
    },
    tea_trust() {
      const g = group('tea_trust'); if (!g) return;
      lanternRow(g, [[-17.5, 33.5], [-12.5, 33.5]], true);
    },
    tea_buyout() {
      const g = group('tea_buyout'); if (!g) return;
      signBoard(g, 7, 29.6, 0xd9c27a); // Shin's updated price board
      const lamp = makeLantern(THREE, false); lamp.position.set(-17.5, 0, 33.5); g.add(lamp); // teahouse dimmer
    },
    tea_caravan() {
      const g = group('tea_caravan'); if (!g) return;
      supplyPoint(true);
      signBoard(g, 2.2, -7.5, 0xe8d9a8);
      for (let i = 0; i < 3; i++) {
        const crate = mesh(THREE, new THREE.BoxGeometry(0.8, 0.8, 0.8), mat(THREE, 0x9c7a4a), 'caravan-crate');
        crate.position.set(-2.6 + i * 0.9, 0.4, -6.2);
        g.add(crate);
      }
      const wheel = mesh(THREE, new THREE.TorusGeometry(0.5, 0.06, 6, 16), mat(THREE, 0x4a3524), 'cart-wheel');
      wheel.position.set(3.4, 0.5, -6.5);
      g.add(wheel);
    },
    // ---- child ----
    child_rescued() {
      const g = group('child_rescued'); if (!g) return;
      const board = world.objects.get('villageBoard');
      if (board) {
        const paper = mesh(THREE, new THREE.BoxGeometry(1.62, 1.02, 0.02), mat(THREE, 0x8a6a42), 'board-cleared');
        paper.position.set(0, 1.3, 0.05);
        board.add(paper);
      }
      const lamp = makeLantern(THREE, true);
      lamp.position.set(-33.5, 0, 14.2);
      g.add(lamp);
      const shrine = mesh(THREE, new THREE.BoxGeometry(0.8, 1.0, 0.7), mat(THREE, 0x7a3b2e), 'village-shrine');
      shrine.position.set(-34.5, 0.5, 14.5);
      g.add(shrine);
    },
    child_navigation() {
      const g = group('child_navigation'); if (!g) return;
      const pts = [[-4, -14], [4, -24], [-3, -34], [6, -46]];
      for (const [x, z] of pts) {
        const post = mesh(THREE, new THREE.CylinderGeometry(0.09, 0.11, 1.4, 6), mat(THREE, 0x6b8f4e), 'node-marker');
        post.position.set(x, 0.7, z);
        const tag = makeMarker(THREE, 0x9dffc0, 1.6);
        tag.position.set(x, 1.6, z);
        g.add(post, tag);
      }
    },
    child_protected() {
      const g = group('child_protected'); if (!g) return;
      signBoard(g, -27, 8, 0xa8c686);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const stake = mesh(THREE, new THREE.CylinderGeometry(0.04, 0.05, 0.8, 5), mat(THREE, 0x8a6a42), 'rope-stake');
        stake.position.set(-27 + Math.cos(a) * 4, 0.4, 8 + Math.sin(a) * 4);
        g.add(stake);
      }
      for (let i = 0; i < 6; i++) {
        const shoot = mesh(THREE, new THREE.ConeGeometry(0.1, 0.45, 6), mat(THREE, 0xb59a55), 'shoot');
        shoot.position.set(-28.5 + i * 0.6, 0.22, 7 + (i % 2) * 0.5);
        g.add(shoot);
      }
    },
  };

  function supplyPoint(early) {
    const name = early ? 'main_supply_early' : 'main_supply';
    if (world.changes.has(name)) { world.changes.get(name).visible = true; return; }
    const g = group(name); if (!g) return;
    const stall = mesh(THREE, new THREE.BoxGeometry(2.4, 0.9, 1.0), mat(THREE, 0x8a6a42), 'supply-stall');
    stall.position.set(0, 0.45, -8);
    const roof = mesh(THREE, new THREE.BoxGeometry(2.8, 0.08, 1.4), mat(THREE, 0x4f5d3a), 'supply-roof');
    roof.position.set(0, 2.2, -8);
    g.add(stall, roof);
    for (const sx of [-1.2, 1.2]) {
      const post = mesh(THREE, new THREE.BoxGeometry(0.1, 2.2, 0.1), mat(THREE, 0x5a4328), 'supply-post');
      post.position.set(sx, 1.1, -8.5); g.add(post);
    }
    lanternRow(g, [[-1.8, -7], [1.8, -7]], true);
  }

  const applied = new Set();
  function applyWorldChange(id, meta = {}) {
    if (applied.has(id)) return false;
    applied.add(id);
    try { APPLIERS[id]?.(); } catch (e) { console.error('[floor10 quests] world change failed', id, e); }
    const payload = { change: id, applied3D: !!(THREE && scene), ...meta };
    events.emit('worldChange', payload);
    return true;
  }

  function applyFlagVisuals(flag) {
    const map = {
      flag_f010_main_three_rules_learned: 'main_beacons',
      flag_f010_main_approach_mapped: 'main_supply',
      flag_f010_boss_ichimonji_defeated: 'main_stairs',
      flag_f010_disciple_reconciled: 'disciple_reconciled',
      flag_f010_disciple_departed: 'disciple_departed',
      flag_f010_sword_grave_known: 'disciple_graveKnown',
      flag_f010_blade_pattern_restored: 'blade_restored',
      flag_f010_blade_pattern_sealed: 'blade_sealed',
      flag_f010_bamboo_steel_learned: 'blade_learned',
      flag_f010_false_bamboo_route_exposed: 'tea_exposed',
      flag_f010_teahouse_trust: 'tea_trust',
      flag_f010_information_buyout: 'tea_buyout',
      flag_f010_caravan_seed_to_f011: 'tea_caravan',
      flag_f010_child_rescued: 'child_rescued',
      flag_f010_bamboo_navigation_learned: 'child_navigation',
      flag_f010_shoot_grove_protected: 'child_protected',
    };
    if (map[flag]) applyWorldChange(map[flag], { flag });
  }

  // ---------------------------------------------------------------- lifecycle
  function emitQuest(type, qq, extra = {}) {
    const def = defOf(qq.id);
    const payload = { id: qq.id, questId: qq.questId, status: qq.status, step: qq.step, branch: qq.branch, title: t(def.titleKey), ...extra };
    events.emit(type, payload);
    return payload;
  }

  function startQuest(id, opts = {}) {
    const qq = q(id);
    if (!qq || qq.status !== 'available') return qq ? getQuest(qq.id) : null;
    qq.status = 'active';
    qq.startedVia = opts.via || null;
    switch (qq.id) {
      case 'main': qq.step = 'S1_three_rules'; qq.data.beacons = {}; break;
      case 'disciple':
        qq.data = { masterStory: false, discipleStory: false };
        if (opts.via === 'aoba') { qq.step = 'S2_disciple_story'; qq.data.discipleStory = true; }
        else { qq.step = 'S1_master_story'; qq.data.masterStory = true; }
        break;
      case 'blade': qq.step = 'S1_three_clues'; qq.data.clues = {}; break;
      case 'tea': qq.step = 'S1_exchange_rule'; break;
      case 'child': qq.step = 'S1_tracking'; qq.data.clues = {}; break;
      default: break;
    }
    const p = emitQuest('questStart', qq);
    notify(ctx, t('ui.newQuest', { title: p.title }));
    return getQuest(qq.id);
  }

  function complete(qq, extra = {}) {
    if (qq.status === 'completed') return getQuest(qq.id);
    qq.status = 'completed';
    qq.step = qq.id === 'main' ? 'S4_cleared' : 'S4_resolved';
    const def = defOf(qq.id);
    const p = emitQuest('questComplete', qq, { rewards: def.rewards, ...extra });
    notify(ctx, t('ui.questComplete', { title: p.title }), 'success');
    npcs?.refreshPlacements?.();
    return getQuest(qq.id);
  }

  function chooseBranch(id, branch, opts = {}) {
    const qq = q(id);
    if (!qq || qq.status !== 'active') return qq ? getQuest(qq.id) : null;
    branch = String(branch || '').toUpperCase();
    if (!['A', 'B', 'C'].includes(branch)) return getQuest(qq.id);
    switch (qq.id) {
      case 'main': {
        if (qq.step !== 'S2_silent_approach') return getQuest(qq.id);
        if (branch === 'C') return getQuest(qq.id);
        qq.branch = branch;
        if (branch === 'A') { qq.step = 'S2A_disciplined_approach'; setFlag('flag_f010_main_disciplined_approach'); }
        else { qq.step = 'S2B_forced_breakthrough'; setFlag('flag_f010_main_forced_breakthrough'); }
        break;
      }
      case 'disciple': {
        const d = qq.data;
        if (!(d.masterStory && d.discipleStory) || qq.branch) return getQuest(qq.id);
        qq.branch = branch;
        qq.step = { A: 'S3A_reconcile', B: 'S3B_farewell', C: 'S3C_silence' }[branch];
        break;
      }
      case 'blade': {
        if (qq.step !== 'S2_truth' || qq.branch) return getQuest(qq.id);
        if (branch === 'C') {
          const prof = opts.smithing ?? ctx.player?.smithing ?? 0;
          const inv = opts.inventory ?? ctx.player?.inventory ?? {};
          const ok = opts.force || (prof >= 150 && (inv.bambooSteel ?? inv['竹鋼錠'] ?? 0) >= 2 && (inv.roughIron ?? inv['粗鐵礦'] ?? 0) >= 3);
          if (!ok) { notify(ctx, t('quest.blade.needLifeSkill'), 'warn'); return { ...getQuest(qq.id), rejected: 'needLifeSkill' }; }
        }
        qq.branch = branch;
        qq.step = { A: 'S3A_restore', B: 'S3B_seal', C: 'S3C_forge' }[branch];
        break;
      }
      case 'tea': {
        if (qq.step !== 'S2_trace_false_route' || !qq.data.verified || qq.branch) return getQuest(qq.id);
        qq.branch = branch;
        qq.step = { A: 'S3A_teahouse_clarify', B: 'S3B_buyout', C: 'S3C_caravan_seed' }[branch];
        break;
      }
      case 'child': {
        if (qq.step === 'S2_found_child' && !qq.branch && branch !== 'C') {
          qq.branch = branch;
          qq.step = branch === 'A' ? 'S3A_carry_back' : 'S3B_wait_fog';
          qq.data.fogChecks = 0;
          if (branch === 'B') qq.data.waitT = 0;
        } else if (branch === 'C' && qq.data.returned && !qq.data.protected) {
          qq.step = 'S3C_protect_grove';
          qq.data.wantsProtect = true;
        }
        break;
      }
      default: break;
    }
    emitQuest('questUpdate', qq);
    npcs?.refreshPlacements?.();
    return getQuest(qq.id);
  }

  /** Generic progress hook. action examples: 'beacon', 'clue', 'masterStory', 'kill', 'bossDefeated'. */
  function progress(id, action, payload = {}) {
    const qq = q(id);
    if (!qq) return null;
    if (qq.status === 'available' && payload.autostart) startQuest(id, payload);
    if (qq.status !== 'active' && qq.status !== 'ready_to_turn_in') return getQuest(qq.id);
    const d = qq.data;
    switch (qq.id) {
      case 'main': {
        if (action === 'beacon' && qq.step === 'S1_three_rules') {
          d.beacons = d.beacons || {};
          d.beacons[payload.beacon] = true;
          let done = Object.keys(d.beacons).length;
          const auto = flags.flag_f010_bamboo_navigation_learned || flags.flag_f010_child_rescued;
          if (auto && done >= 2) { d.autoCheck = true; done = 3; }
          if (done >= 3) { setFlag('flag_f010_main_three_rules_learned'); qq.step = 'S2_silent_approach'; }
        } else if (action === 'survey' && (qq.step === 'S2A_disciplined_approach' || qq.step === 'S2B_forced_breakthrough')) {
          setFlag('flag_f010_main_approach_mapped');
          qq.step = 'S3_arena_duel';
        } else if (action === 'bossDefeated' && qq.step === 'S3_arena_duel') {
          setFlag('flag_f010_boss_ichimonji_defeated');
          complete(qq, { boss: payload });
          return getQuest(qq.id);
        }
        break;
      }
      case 'disciple': {
        if (action === 'masterStory') { d.masterStory = true; if (!d.discipleStory) qq.step = 'S1_master_story'; }
        if (action === 'discipleStory') { d.discipleStory = true; qq.step = 'S2_disciple_story'; }
        if (action === 'meet' && qq.branch === 'A') { setFlag('flag_f010_disciple_reconciled'); return complete(qq); }
        if (action === 'deliverSword' && qq.branch === 'B') { setFlag('flag_f010_disciple_departed'); return complete(qq); }
        if (action === 'offerWater' && qq.branch === 'C') { setFlag('flag_f010_sword_grave_known'); return complete(qq); }
        break;
      }
      case 'blade': {
        if (action === 'clue' && qq.step === 'S1_three_clues') {
          d.clues = d.clues || {};
          d.clues[payload.clue] = true;
          if (['oldBamboo', 'oldForge', 'rumor'].every(k => d.clues[k])) qq.step = 'S2_truth';
        } else if (action === 'finishBranch' && qq.branch) {
          if (qq.branch === 'A') setFlag('flag_f010_blade_pattern_restored');
          if (qq.branch === 'B') setFlag('flag_f010_blade_pattern_sealed');
          if (qq.branch === 'C') { setFlag('flag_f010_bamboo_steel_learned'); setFlag('flag_f010_blade_pattern_restored'); }
          return complete(qq);
        }
        break;
      }
      case 'tea': {
        if (action === 'exchange' && qq.step === 'S1_exchange_rule') qq.step = 'S2_trace_false_route';
        if (action === 'verify' && qq.step === 'S2_trace_false_route') { d.verified = true; notify(ctx, t('quest.tea.verified')); }
        if (action === 'finishBranch' && qq.branch && qq.step.startsWith('S3')) {
          if (qq.branch === 'A') { setFlag('flag_f010_false_bamboo_route_exposed'); setFlag('flag_f010_teahouse_trust'); }
          if (qq.branch === 'B') setFlag('flag_f010_information_buyout');
          if (qq.branch === 'C') { setFlag('flag_f010_caravan_seed_to_f011'); setFlag('flag_f010_false_bamboo_route_exposed'); }
          return complete(qq);
        }
        break;
      }
      case 'child': {
        if (action === 'trail' && qq.step === 'S1_tracking') {
          d.clues = d.clues || {};
          d.clues[payload.clue || Object.keys(d.clues).length] = true;
          if (Object.keys(d.clues).length >= 3) qq.step = 'S2_found_child';
        } else if (action === 'foundHut' && qq.step === 'S1_tracking') {
          d.clues = { a: 1, b: 1, c: 1 };
          qq.step = 'S2_found_child';
        } else if (action === 'fogCheck' && qq.step === 'S3A_carry_back') {
          d.fogDone = d.fogDone || {};
          d.fogDone[payload.check || Object.keys(d.fogDone).length] = true;
          d.fogChecks = Object.keys(d.fogDone).length;
        } else if (action === 'waitFog' && qq.step === 'S3B_wait_fog') {
          d.fogCleared = true;
        } else if (action === 'returnVillage' && (qq.step === 'S3A_carry_back' || qq.step === 'S3B_wait_fog')) {
          const readyA = qq.step === 'S3A_carry_back' && (d.fogChecks || 0) >= 3;
          const readyB = qq.step === 'S3B_wait_fog' && d.fogCleared;
          if (readyA || readyB || payload.force) {
            d.returned = true;
            setFlag('flag_f010_child_rescued');
            if (readyB) setFlag('flag_f010_bamboo_navigation_learned');
            qq.status = 'ready_to_turn_in';
            qq.step = 'S3_returned';
          }
        } else if (action === 'protect' && qq.status === 'ready_to_turn_in') {
          qq.step = 'S3C_protect_grove';
          setFlag('flag_f010_shoot_grove_protected');
          return complete(qq);
        } else if (action === 'finish' && qq.status === 'ready_to_turn_in') {
          return complete(qq);
        }
        break;
      }
      default: break;
    }
    emitQuest('questUpdate', qq);
    npcs?.refreshPlacements?.();
    return getQuest(qq.id);
  }

  // ---------------------------------------------------------------- event hooks
  function onTalk(npcId) {
    // Talking itself is recorded; quest starts happen through explicit dialogue choices.
    events.emit('talk', { npcId });
  }

  function onKill(info = {}) {
    events.emit('kill', info);
  }

  function onBossDefeated(info = {}) {
    const m = q('main');
    if (m.status === 'available') startQuest('main', { via: 'boss' });
    if (m.status === 'active') {
      // Boss reachable only after acts I–II in normal play; if skipped, still record the clear.
      if (m.step !== 'S3_arena_duel') m.step = 'S3_arena_duel';
      progress('main', 'bossDefeated', info);
    }
  }

  /** Interact with a world object by id. Returns a result descriptor. */
  function interactObject(objectId, opts = {}) {
    const o = WORLD_OBJECTS.find(w => w.id === objectId);
    if (!o) return null;
    const res = { objectId, label: t(o.labelKey), handled: false };
    const main = q('main'), disciple = q('disciple'), blade = q('blade'), tea = q('tea'), child = q('child');
    if (objectId === 'forestRules') { res.handled = true; res.text = t('quest.main.s1'); }
    if (objectId.startsWith('beacon') && main.status === 'active') { progress('main', 'beacon', { beacon: objectId }); res.handled = true; }
    if (objectId === 'approachSurvey' && main.status === 'active') {
      if (main.step === 'S2_silent_approach' && opts.branch) chooseBranch('main', opts.branch);
      if (main.step.startsWith('S2') && main.branch) progress('main', 'survey');
      res.handled = true;
    }
    if (objectId === 'arenaGate' && main.status === 'active' && main.step.startsWith('S2') && main.branch) { progress('main', 'survey'); res.handled = true; }
    if (objectId === 'swordGrave' && disciple.status === 'active' && disciple.branch === 'C') { progress('disciple', 'offerWater'); res.handled = true; }
    if (objectId === 'swordGrave' && disciple.status === 'active' && disciple.branch === 'A') { progress('disciple', 'meet'); res.handled = true; }
    if ((objectId === 'oldBamboo' || objectId === 'oldForge') && blade.status === 'active') {
      progress('blade', 'clue', { clue: objectId }); res.handled = true;
      res.text = t(objectId === 'oldBamboo' ? 'quest.blade.clue.oldBamboo' : 'quest.blade.clue.oldForge');
    }
    if (objectId === 'falseRoute' && tea.status === 'active') { progress('tea', 'verify'); res.handled = true; }
    if (objectId === 'villageBoard' && child.status === 'available') { startQuest('child', { via: 'villageBoard' }); res.handled = true; }
    if (objectId.startsWith('trailClue') && child.status === 'active') { progress('child', 'trail', { clue: objectId }); res.handled = true; }
    if (objectId === 'hut' && child.status === 'active') { progress('child', 'foundHut'); res.handled = true; }
    if (objectId.startsWith('fogCheck') && child.status === 'active') { progress('child', 'fogCheck', { check: objectId }); res.handled = true; }
    if (objectId === 'villageGate' && child.status === 'active') { progress('child', 'returnVillage', opts); res.handled = true; }
    else if (objectId === 'villageGate' && child.status === 'ready_to_turn_in') {
      if (opts.protect) progress('child', 'protect'); else progress('child', 'finish');
      res.handled = true;
    }
    if (objectId === 'groveSurvey' && child.status === 'ready_to_turn_in') { progress('child', 'protect'); res.handled = true; }
    res.quest = null;
    return res;
  }

  function nearestObject(pos, range = 2.6) {
    let best = null, bd = range;
    for (const o of WORLD_OBJECTS) {
      if (!isObjectRelevant(o.id)) continue;
      const d = dist2(pos, o);
      if (d <= bd) { bd = d; best = o; }
    }
    return best ? { id: best.id, distance: bd, label: t(best.labelKey), prompt: t('ui.inspect') + '：' + t(best.labelKey) } : null;
  }

  function isObjectRelevant(id) {
    const main = q('main'), disciple = q('disciple'), blade = q('blade'), tea = q('tea'), child = q('child');
    if (id === 'forestRules') return true;
    if (id.startsWith('beacon')) return main.status === 'active' && main.step === 'S1_three_rules' && !main.data.beacons?.[id];
    if (id === 'approachSurvey' || id === 'arenaGate') return main.status === 'active' && main.step.startsWith('S2');
    if (id === 'swordGrave') return disciple.status === 'active' && (disciple.branch === 'A' || disciple.branch === 'C');
    if (id === 'oldBamboo' || id === 'oldForge') return blade.status === 'active' && blade.step === 'S1_three_clues' && !blade.data.clues?.[id];
    if (id === 'falseRoute') return tea.status === 'active' && tea.step === 'S2_trace_false_route' && !tea.data.verified;
    if (id === 'villageBoard') return child.status === 'available';
    if (id.startsWith('trailClue')) return child.status === 'active' && child.step === 'S1_tracking' && !child.data.clues?.[id];
    if (id === 'hut') return child.status === 'active' && child.step === 'S1_tracking';
    if (id.startsWith('fogCheck')) return child.status === 'active' && child.step === 'S3A_carry_back' && !child.data.fogDone?.[id];
    if (id === 'villageGate') return child.status === 'ready_to_turn_in' || (child.status === 'active' && (child.step === 'S3A_carry_back' || child.step === 'S3B_wait_fog'));
    if (id === 'groveSurvey') return child.status === 'ready_to_turn_in';
    return false;
  }

  // ---------------------------------------------------------------- views
  function objectiveText(qq) {
    const d = qq.data || {};
    switch (qq.id) {
      case 'main':
        if (qq.status === 'available') return t('quest.main.s0');
        if (qq.status === 'completed') return t('quest.main.s4');
        if (qq.step === 'S1_three_rules') return t('quest.main.s1') + ' ' + t('quest.main.s1.progress', { done: Math.min(3, Object.keys(d.beacons || {}).length) });
        if (qq.step === 'S2_silent_approach') return t('quest.main.s2');
        if (qq.step === 'S2A_disciplined_approach') return t('quest.main.s2a');
        if (qq.step === 'S2B_forced_breakthrough') return t('quest.main.s2b');
        return t('quest.main.s3');
      case 'disciple':
        if (qq.status === 'available') return t('quest.disciple.s0');
        if (qq.status === 'completed') return t('quest.disciple.done');
        if (!(d.masterStory && d.discipleStory)) return d.masterStory ? t('quest.disciple.s2') : d.discipleStory ? t('quest.disciple.s1') : t('quest.disciple.s0');
        if (!qq.branch) return t('quest.disciple.branch');
        return t({ A: 'quest.disciple.s3a', B: 'quest.disciple.s3b', C: 'quest.disciple.s3c' }[qq.branch]);
      case 'blade':
        if (qq.status === 'available') return t('quest.blade.s0');
        if (qq.status === 'completed') return t('quest.blade.done');
        if (qq.step === 'S1_three_clues') return t('quest.blade.s1') + ' ' + t('quest.blade.s1.progress', { done: Object.keys(d.clues || {}).length });
        if (qq.step === 'S2_truth') return t('quest.blade.s2');
        return t({ A: 'quest.blade.s3a', B: 'quest.blade.s3b', C: 'quest.blade.s3c' }[qq.branch] || 'quest.blade.s2');
      case 'tea':
        if (qq.status === 'available') return t('quest.tea.s0');
        if (qq.status === 'completed') return t('quest.tea.done');
        if (qq.step === 'S1_exchange_rule') return t('quest.tea.s1');
        if (qq.step === 'S2_trace_false_route') return d.verified ? t('quest.tea.branch') : t('quest.tea.s2');
        return t({ A: 'quest.tea.s3a', B: 'quest.tea.s3b', C: 'quest.tea.s3c' }[qq.branch] || 'quest.tea.s2');
      case 'child':
        if (qq.status === 'available') return t('quest.child.s0');
        if (qq.status === 'completed') return t('quest.child.done');
        if (qq.status === 'ready_to_turn_in') return t('quest.child.s3c');
        if (qq.step === 'S1_tracking') return t('quest.child.s1') + ' ' + t('quest.child.s1.progress', { done: Object.keys(d.clues || {}).length });
        if (qq.step === 'S2_found_child') return t('quest.child.s2');
        if (qq.step === 'S3A_carry_back') return (d.fogChecks || 0) >= 3 ? t('quest.child.return') : t('quest.child.s3a') + ' ' + t('quest.child.s3a.progress', { done: d.fogChecks || 0 });
        if (qq.step === 'S3B_wait_fog') return d.fogCleared ? t('quest.child.return') : t('quest.child.s3b');
        return t('quest.child.return');
      default: return '';
    }
  }

  function getQuest(id) {
    const qq = q(id);
    if (!qq) return null;
    const def = defOf(qq.id);
    return {
      id: qq.id, questId: qq.questId, type: def.type, status: qq.status, step: qq.step, branch: qq.branch,
      data: JSON.parse(JSON.stringify(qq.data || {})),
      title: t(def.titleKey), objective: objectiveText(qq), statusLabel: t('quest.state.' + qq.status),
      rewards: def.rewards,
    };
  }

  function markerForNpc(npcId) {
    for (const def of QUEST_DEFS) {
      const qq = quests.get(def.id);
      if (!def.givers.includes(npcId)) continue;
      if (qq.status === 'available') return 'available';
      if (qq.status === 'ready_to_turn_in') return 'turnin';
    }
    if (npcId === 'xiaoman' && q('child').status === 'active') return 'active';
    if (npcId === 'aoba' && q('disciple').status === 'active') return 'active';
    return null;
  }

  function update(dt, state = {}) {
    dt = Number.isFinite(dt) ? dt : 0;
    const child = q('child');
    if (child.status === 'active' && child.step === 'S3B_wait_fog' && !child.data.fogCleared) {
      child.data.waitT = (child.data.waitT || 0) + dt;
      const weather = state.weather || deps.env?.state?.weather;
      if (child.data.waitT >= (ctx.questTuning?.fogWaitS ?? 20) || (weather && weather !== 'dense_fog' && child.data.waitT > 3)) {
        progress('child', 'waitFog');
      }
    }
    // world object markers
    if (world.root) {
      for (const [id, g] of world.objects) {
        const mk = g.userData.marker;
        if (mk) { mk.visible = isObjectRelevant(id) && id !== 'forestRules'; mk.rotation.y += dt * 1.2; }
      }
      for (const a of world.animated) {
        if (a.kind === 'leaves') {
          const arr = a.obj.geometry.attributes.position;
          for (let i = 0; i < arr.count; i++) {
            let y = arr.getY(i) - dt * 0.8;
            if (y < 0) y = 14;
            arr.setY(i, y);
            arr.setX(i, arr.getX(i) + Math.sin(y + i) * dt * 0.3);
          }
          arr.needsUpdate = true;
        }
      }
    }
  }

  initWorld();

  return {
    defs: QUEST_DEFS,
    events,
    on: events.on,
    attachNpcs(n) { npcs = n; },
    startQuest,
    chooseBranch,
    progress,
    interactObject,
    nearestObject,
    onTalk,
    onKill,
    onBossDefeated,
    applyWorldChange,
    setFlag,
    getFlag: name => !!flags[name],
    getFlags: () => ({ ...flags }),
    getQuest,
    list: () => QUEST_DEFS.map(d => getQuest(d.id)),
    markerForNpc,
    isCarryingChild: () => { const c = q('child'); return c.status === 'active' && c.step === 'S3A_carry_back'; },
    worldChanges: () => [...applied],
    update,
    snapshot() {
      return { quests: QUEST_DEFS.map(d => { const s = getQuest(d.id); return { id: s.id, status: s.status, step: s.step, branch: s.branch }; }), flags: { ...flags }, worldChanges: [...applied] };
    },
    serialize() { return { quests: [...quests.values()].map(x => ({ ...x, data: JSON.parse(JSON.stringify(x.data)) })), flags: { ...flags } }; },
    restore(save) {
      if (!save) return;
      for (const s of save.quests || []) { const qq = quests.get(s.id); if (qq) Object.assign(qq, s); }
      for (const [k, v] of Object.entries(save.flags || {})) if (v) setFlag(k, v);
    },
    dispose() {
      events.clear();
      if (world.root) disposeObject(world.root);
    },
  };
}
