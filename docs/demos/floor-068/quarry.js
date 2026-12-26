// Raises the city: stone, light and borrowed things arrive from the workers and are set in place · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { loadAtlas, cityStone, hangGlow } from './surface.js';
import { placeProps } from './props.js';
import { layStone, layShade } from './batch.js';
import { city, dial } from './level/index.js';

// What can be seen from where. Quarters that share a view share a set.
export const views = {
  deep: ['under', 'registry', 'names', 'gate', 'restBell', 'ropeShaft'],
  rim: ['gate', 'rim', 'names'],
  inner: ['nave', 'north'],
  hall: ['hall', 'north', 'south', 'far', 'sky', 'pendulum', 'tower'],
  works: ['works', 'north', 'far', 'sky', 'hand', 'cog_main', 'cog_second', 'cog_drive', 'cog_crown', 'cog_low', 'cog_west', 'hourBell'],
  high: ['south', 'old', 'east', 'roofs', 'tower', 'north', 'far', 'sky', 'hand', 'minute', 'pendulum', 'birthBell', 'high'],
  open: ['south', 'ropeShaft', 'old', 'east', 'roofs', 'tower', 'north', 'far', 'sky', 'hand', 'minute', 'pendulum', 'swing', 'birthBell'],
};

// How far off a thing still says something: a crate for a street, a statue for the whole square.
const sight = m => m.userData.sight ??= (() => { const s = (m.geometry.boundingSphere ?? (m.geometry.computeBoundingSphere(), m.geometry.boundingSphere)).clone(), at = new T.Matrix4(); m.getMatrixAt(0, at); return Math.max(30, Math.min(130, s.applyMatrix4(at).radius * 45)); })();
const nearest = (places, eye) => { let best = Infinity; for (const { at } of places) best = Math.min(best, (at[0] - eye.x) ** 2 + (at[1] - eye.y) ** 2 + (at[2] - eye.z) ** 2); return Math.sqrt(best); };

function job(name, report) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./level/works.worker.js', import.meta.url), { type: 'module' });
    worker.onerror = event => reject(Error(event.message || name));
    worker.onmessage = ({ data }) => {
      if (data.done != null) return report(data.done);
      worker.terminate();
      data.error ? reject(Error(data.error)) : resolve(data);
    };
    worker.postMessage({ job: name });
  });
}

export async function raiseCity(scene, { size = 1024, report = () => {} } = {}) {
  const share = { atlas: 0, stone: 0, glow: 0, props: 0 }, tell = () => report(share.atlas * 0.34 + share.stone * 0.16 + share.glow * 0.3 + share.props * 0.2);
  const root = new T.Group(), props = new T.Group(); scene.add(root, props);
  const swings = {};
  const pivot = { hand: dial.hub, minute: dial.hub, pendulum: [dial.hub[0], dial.hub[1] - 2, dial.hub[2]], ...city.swings };
  for (const [name, at] of Object.entries(pivot)) { const g = new T.Group(); g.position.fromArray(at); root.add(g); swings[name] = g; }

  const t0 = performance.now(), mark = globalThis.__f068?.marks ?? (globalThis.cityMarks = {}), stamp = k => v => { mark[k] = Math.round(performance.now() - t0); return v; };
  const [atlas, stone] = await Promise.all([
    loadAtlas(size, d => { share.atlas += d; tell(); }).then(stamp('atlas')),
    job('stone').then(d => { share.stone = 1; tell(); return d; }).then(stamp('stone')),
    job('glow', d => { share.glow = d; tell(); }).then(({ glow }) => { share.glow = 1; tell(); hangGlow(glow); }).then(stamp('glow')),
    (async () => { let n = 0; const kinds = new Set(city.props.map(p => p.name + p.tag)).size; await placeProps(city.props, props, (name, error) => console.warn('Floor 068: borrowed model unavailable', name, error)); share.props = 1; tell(); })().then(stamp('props')),
  ]);
  const material = cityStone(atlas);
  // Whatever is made of stone is one body, and the furniture has one shadow between them.
  const walls = layStone(stone.chunks, material, { swings, pivot }), { pieces } = walls.userData, focus = new T.Vector3(1e9, 0, 0), shade = layShade(props.children, focus);
  // Lift meshes are baked at their first stop. Measure detail at the moving
  // deck, or the dial loses its markings halfway through a long ride.
  const moved = new T.Vector3();
  for (const p of pieces) if (p.tag.startsWith('lift_') || p.tag.startsWith('tread_')) p.homeY = pivot[p.tag][1];
  root.add(walls); if (shade) root.add(shade); stamp('laid')();
  // Somebody has drawn the pendulum aside and tied it to the tower.
  swings.pendulum.rotation.z = dial.pendulum.tilt;
  let shown;
  return {
    root, props, pieces, material, atlas, swings,
    // Hide whole quarters, and trim that is too far off to read.
    show(tags) { if (shown === tags) return; shown = tags; const on = new Set(tags), has = tag => on.has(tag) || !!city.homes[tag]?.some(t => on.has(t)); for (const p of pieces) p.on = has(p.tag); for (const m of props.children) m.userData.on = has(m.userData.tag); },
    // `at` is where the shadows are wanted.
    cull(eye, at = eye, reach = 62) {
      focus.copy(at);
      for (const p of pieces) {
        const { center, radius } = p.sphere;
        const here = p.homeY == null ? center : moved.copy(center);
        if (p.homeY != null) here.y += p.group.position.y - p.homeY;
        const far = here.distanceTo(eye) - radius;
        p.close = far < reach; p.rough = far > (p.rough ? 22 : 25);
      }
      for (const m of props.children) { const d = m.userData, s = m.boundingSphere; m.visible = d.on !== false && (!s || s.center.distanceTo(eye) - s.radius < 130); if (m.visible && d.places.length) m.visible = (d.away = nearest(d.places, eye)) < sight(m); }
    },
  };
}
