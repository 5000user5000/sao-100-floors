// Raises the city: stone, light and borrowed things arrive from the workers and are set in place · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { loadAtlas, cityStone, cutStone, hangGlow } from './surface.js';
import { placeProps } from './props.js';
import { city, dial } from './level/index.js';

// What can be seen from where. Quarters that share a view share a set.
export const views = {
  deep: ['under', 'registry', 'names', 'gate', 'restBell'],
  rim: ['gate', 'rim', 'names'],
  inner: ['nave', 'north'],
  hall: ['hall', 'north', 'south', 'far', 'sky', 'pendulum', 'tower'],
  works: ['works', 'north', 'far', 'sky', 'hand', 'cog_main', 'cog_second', 'cog_drive', 'cog_crown', 'cog_low', 'cog_west', 'hourBell'],
  high: ['south', 'old', 'east', 'roofs', 'tower', 'north', 'far', 'sky', 'hand', 'minute', 'pendulum', 'birthBell', 'high'],
  open: ['south', 'old', 'east', 'roofs', 'tower', 'north', 'far', 'sky', 'hand', 'minute', 'pendulum', 'swing', 'birthBell'],
};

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
  const swings = {}, meshes = [];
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
  for (const c of stone.chunks) {
    const mesh = new T.Mesh(cutStone(c), material), distant = ['far', 'sky', 'hand', 'minute', 'pendulum'].includes(c.tag);
    mesh.castShadow = !distant && !c.fine; mesh.receiveShadow = true; const data = mesh.userData = { tag: c.tag, fine: c.fine, rough: false };
    // Both cuts lie in one buffer. Shadows and water always take the rough one; the eye takes it for whatever is across the square.
    const { geometry } = mesh, whole = c.idx.length, cut = (from, n) => { geometry.drawRange.start = from; geometry.drawRange.count = n; }; cut(0, c.close);
    if (whole > c.close) { mesh.onBeforeShadow = () => cut(c.close, whole - c.close); mesh.onBeforeRender = (r, s, eye) => data.rough || !eye.userData.eye ? cut(c.close, whole - c.close) : cut(0, c.close); }
    if (pivot[c.tag]) { mesh.position.fromArray(pivot[c.tag]).negate(); swings[c.tag].add(mesh); } else { mesh.matrixAutoUpdate = false; root.add(mesh); }
    meshes.push(mesh);
  }
  // Somebody has drawn the pendulum aside and tied it to the tower.
  swings.pendulum.rotation.z = dial.pendulum.tilt;
  let shown;
  return {
    root, props, meshes, material, atlas, swings,
    // Hide whole quarters, and trim that is too far off to read.
    show(tags) { if (shown === tags) return; shown = tags; const on = new Set(tags); for (const m of [...meshes, ...props.children]) m.userData.on = on.has(m.userData.tag) || !!city.homes[m.userData.tag]?.some(tag => on.has(tag)); },
    cull(eye, reach = 62) { for (const m of meshes) { const s = m.geometry.boundingSphere, d = m.userData, far = s.center.distanceTo(eye) - s.radius; m.visible = d.on !== false && (!d.fine || far < reach); d.rough = far > (d.rough ? 22 : 25); } for (const m of props.children) { const s = m.boundingSphere; m.visible = m.userData.on !== false && (!s || s.center.distanceTo(eye) - s.radius < 130); } },
  };
}
