// ai_assisted: true · human_reviewed: false
// S28 town-life: passers-by in the streets of Brinehold. (The outer ring has residents of its own, see disc/crowd.js.)
// Bodies are floor 24's townspeople, loaded from there and never copied.
import { routeFrom, fit, createTownCrowd } from '../../shared/town-life/index.js';
import { getFloor15WalkableHeight, getFloor15ModelLoader } from './world-assets.js';

const BODY = new URL('../floor-024/', import.meta.url);
const body = (name, more) => ({ name, url: new URL(`${name}.glb`, BODY).href, ...more });
const TOWN = { x: -82, z: 0, r: 78, y: 26 };
// Scene [x, z] along streets that are free of stalls and houses
const STREETS = [
  { id: 'gate-loop', points: [[-94, -14.6], [-78, -14.6], [-78, 11.2], [-86, 11.2], [-94, 10.8]], loop: true, weight: 50, dense: true },
  { id: 'south-loop', points: [[-85, 14], [-85, 32], [-68, 32], [-68, 14]], loop: true, weight: 40 },
  { id: 'north-lane', points: [[-78, -15], [-70, -16], [-70, -34], [-106, -34]], weight: 35 }
];
// [light cloth, dark cloth]: salt-washed linen, oilskin and wool
const OUTFITS = [['D9D0BC', '3C4A58'], ['C9B28F', '4A3B2E'], ['B9C4C6', '2F3D46'], ['D8C6A8', '5A4632'], ['A9B5A0', '37433A'], ['CDB9A6', '6A3E36'], ['BFC7D0', '3A3F55']];

export function createBrineholdCrowd(engine) {
  const free = (x, y) => {
    const z = -y, h = getFloor15WalkableHeight(x, z, 33);
    if (Math.abs(h - 32) > 1.2) return false;
    const c = engine._resolveHorizontalColliders(x, z, h, 0.35, false);
    return Math.hypot(c.x - x, c.z - z) < 0.05;
  };
  const routes = STREETS.map((s) => routeFrom([], { ...s, points: s.points.map(([x, z]) => [x, -z]) }));
  for (const r of routes) fit(r, free, 1.6);
  const small = matchMedia('(pointer: coarse)').matches;
  let here = false;
  const town = createTownCrowd({
    scene: engine.scene, routes,
    models: {
      laptop: [body('crowd_f1'), body('crowd_m1'), body('crowd_f2'), body('crowd_m2'), body('folk_kid_girl_low', { neck: 0.78, kid: true }), body('folk_elder_man_low')],
      phone: [body('crowd_f1'), body('crowd_m1')]
    },
    load: (url) => getFloor15ModelLoader().loadAsync(url),
    ground: (x, z, last) => getFloor15WalkableHeight(x, z, (last || 32) + 0.6),
    quality: () => (small || engine.qualityMode === 'fast' ? 'phone' : 'laptop'),
    caps: { laptop: 16, phone: 7 }, pool: 42,
    outfits: OUTFITS,
    shown: () => here,
    onError: (e) => console.warn('[Floor015] a passer-by is missing:', e)
  });
  const describe = (m) => {
    const k = m.kind % (small ? 2 : 6);
    return {
      index: m.index,
      kind: m.kind,
      kid: !!m.kid,
      elder: !small && k === 5,
      female: k === 0 || k === 2 || !!m.kid,
      x: m.x,
      y: m.h ?? 32,
      z: -m.y
    };
  };
  return {
    routes,
    get around() { return here ? town.around() : 0; },
    nearby(pos, maxDist = 3.2, limit = 2) {
      if (!here || !pos) return [];
      const hits = [];
      for (const m of town.crowd.members) {
        if (m.fade < 0.03) continue;
        const z = -m.y;
        const y = m.h ?? 32;
        if (Math.abs(y - pos.y) > 2.4) continue;
        const d = Math.hypot(m.x - pos.x, z - pos.z);
        if (d <= maxDist) hits.push({ ...describe(m), dist: d });
      }
      hits.sort((a, b) => a.dist - b.dist);
      return hits.slice(0, limit);
    },
    /** Whoever is being talked to stays where he is, turned to the player; to be repeated while the talk lasts. */
    hold(index, pos) {
      const m = town.crowd.members[index];
      if (!m) return;
      if (m.mode !== 'stop') { m.mode = 'stop'; m.rest = m.yaw; }
      m.clip = 'Talk'; m.timer = 0.6; m.look = [pos.x, -pos.z];
    },
    byIndex(index) {
      const m = town.crowd.members[index];
      return m ? describe(m) : null;
    },
    update(dt) {
      const p = engine.playerPos, near = p.y > TOWN.y && Math.hypot(p.x - TOWN.x, p.z - TOWN.z) < TOWN.r;
      if (near !== here) { here = near; if (!near) for (const m of town.meshes.values()) m.visible = false; }
      if (near && dt > 0) town.update(p, engine.aincradClock.time.hours, dt);
    },
    dispose: town.dispose
  };
}
