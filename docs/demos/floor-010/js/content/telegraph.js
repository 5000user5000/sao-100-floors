/**
 * Floor 10 content — S43 ground attack telegraphs.
 * Uses the shared S43 module (docs/shared/ground-warn) when ctx supplies it
 * (ctx.createGroundWarn or ctx.groundWarn), otherwise a self-contained fallback decal
 * with the same area semantics:
 *   circle/cone: {x, y, z, radius, facing, halfAngle}   line: {x, y, z, facing, length, width}
 *   ring: circle whose inner radius is excluded (leafWhirl etc.)
 * facing: 0 → +z, π/2 → +x (same as S43 / Math.atan2(dx, dz)).
 * The drawn outline equals the hit area; covers() uses the same numbers.
 */

const EDGE = 1e-6;

export function coversArea(area, x, z) {
  if (!area) return false;
  const dx = x - area.x, dz = z - area.z;
  if (area.shape === 'line' || (area.radius === undefined && area.length !== undefined)) {
    const sin = Math.sin(area.facing || 0), cos = Math.cos(area.facing || 0);
    const ahead = dx * sin + dz * cos;
    return ahead >= -EDGE && ahead <= area.length + EDGE && Math.abs(dx * cos - dz * sin) <= area.width / 2 + EDGE;
  }
  const d = Math.hypot(dx, dz);
  if (d > area.radius + EDGE) return false;
  if (area.shape === 'ring' && d < (area.innerRadius || 0) - EDGE) return false;
  const half = area.halfAngle ?? Math.PI;
  if (half >= Math.PI || d === 0) return true;
  const turn = Math.atan2(dx, dz) - (area.facing || 0);
  return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) <= half + EDGE;
}

function makeFallbackWarn(THREE, scene, color) {
  const grp = new THREE.Group();
  grp.name = 'floor10-ground-warn';
  const matOpts = { color, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide };
  const fillMat = new THREE.MeshBasicMaterial(matOpts);
  const edgeMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
  const fill = new THREE.Mesh(new THREE.BufferGeometry(), fillMat);
  const edge = new THREE.Mesh(new THREE.BufferGeometry(), edgeMat);
  fill.renderOrder = 2; edge.renderOrder = 3;
  fill.raycast = () => {}; edge.raycast = () => {};
  grp.add(edge, fill);
  grp.visible = false;
  scene?.add(grp);
  let area = null, prog = 0, time = 0, fade = 0, flash = 0;

  function buildGeometry(a, scaleFill) {
    const segs = 40;
    if (a.shape === 'line') {
      const g = new THREE.PlaneGeometry(a.width, a.length * scaleFill);
      g.rotateX(-Math.PI / 2);
      g.translate(0, 0, (a.length * scaleFill) / 2);
      return g;
    }
    const half = a.shape === 'cone' ? (a.halfAngle ?? Math.PI / 3) : Math.PI;
    const inner = a.shape === 'ring' ? (a.innerRadius || 0) : 0;
    const r = a.radius * (a.shape === 'ring' ? 1 : scaleFill);
    const rIn = a.shape === 'ring' ? inner + (a.radius - inner) * (1 - scaleFill) : 0;
    const g = new THREE.RingGeometry(Math.max(0.001, rIn), Math.max(0.002, r), segs, 1, Math.PI / 2 - half - (a.facing || 0) + (a.facing || 0) * 0, half * 2);
    // RingGeometry lies in XY and starts at theta; rotate to XZ. theta measured from +x CCW.
    g.rotateX(-Math.PI / 2);
    return g;
  }

  function orient() {
    if (!area) return;
    grp.position.set(area.x, (area.y || 0) + 0.05, area.z);
    if (area.shape === 'line') grp.rotation.y = area.facing || 0;
    else if (area.shape === 'cone') grp.rotation.y = -(area.facing || 0);
    else grp.rotation.y = 0;
  }

  function rebuild() {
    if (!area) return;
    fill.geometry.dispose?.();
    fill.geometry = buildGeometry(area, Math.max(0.02, prog));
    edge.geometry.dispose?.();
    edge.geometry = buildGeometry(area, 1);
    edgeMat.opacity = 0.55;
    orient();
  }

  return {
    mesh: grp,
    get active() { return !!area && fade <= 0; },
    get area() { return area; },
    show(a) {
      area = { ...a };
      if (area.shape === undefined) area.shape = area.length !== undefined && area.radius === undefined ? 'line' : (area.halfAngle !== undefined && area.halfAngle < Math.PI ? 'cone' : 'circle');
      prog = 0; fade = 0; flash = 0;
      if (a.color !== undefined) { fillMat.color.set(a.color); edgeMat.color.set(a.color); }
      else { fillMat.color.set(color); edgeMat.color.set(color); }
      grp.visible = true;
      fillMat.opacity = 0.3;
      rebuild();
    },
    follow(next) { if (!area || fade > 0) return; Object.assign(area, next); rebuild(); },
    progress(k) { if (!area || fade > 0) return; prog = Math.min(1, Math.max(0, k)); rebuild(); },
    land() { if (!area) return; prog = 1; flash = 0.15; fade = 0.0001; rebuild(); fillMat.opacity = 0.75; },
    cancel() { if (!area) return; fade = 0.0001; },
    update(dt) {
      if (!area) return;
      time += dt;
      if (fade > 0) {
        fade += dt;
        const k = Math.max(0, 1 - fade / (flash ? 0.25 : 0.12));
        fillMat.opacity = 0.6 * k; edgeMat.opacity = 0.8 * k;
        if (k <= 0) { area = null; fade = 0; grp.visible = false; }
        return;
      }
      const pulse = 0.5 + 0.5 * Math.sin(time * (6 + prog * 10));
      fillMat.opacity = 0.22 + 0.18 * pulse + prog * 0.15;
      edgeMat.opacity = 0.6 + 0.35 * pulse;
    },
    covers(x, z) { return coversArea(area, x, z); },
    dispose() { grp.parent?.remove(grp); fill.geometry.dispose?.(); edge.geometry.dispose?.(); fillMat.dispose?.(); edgeMat.dispose?.(); },
  };
}

/**
 * Create a telegraph pool. acquire() returns a warn handle; release(h) hides it.
 */
export function createTelegraphPool(ctx, THREE, scene, { color = '#ff4030' } = {}) {
  const factory = typeof ctx?.createGroundWarn === 'function' ? ctx.createGroundWarn : null;
  const all = [];
  function make() {
    let h = null;
    if (factory && THREE && scene) {
      try {
        const w = factory({ THREE, scene, color });
        // shared S43 has no ring; rings fall back to circle outline (inner radius still excluded in hit test)
        h = {
          shared: true,
          show(a) { const p = { ...a }; if (p.shape === 'ring') { /* circle outline */ } w.show(p); h._area = { ...a }; },
          follow(n) { w.follow?.(n); Object.assign(h._area || {}, n); },
          progress(k) { w.progress?.(k); },
          land() { w.land?.(); },
          cancel() { w.cancel?.(); },
          update(dt) { w.update?.(dt); },
          covers(x, z) { return coversArea(h._area, x, z); },
          get active() { return !!w.active; },
          dispose() { w.dispose?.(); },
        };
      } catch (err) { console.error('[floor10 telegraph] ground warn failed', err); h = null; }
    }
    if (!h && THREE && scene) h = makeFallbackWarn(THREE, scene, color);
    if (!h) {
      // headless: logic-only telegraph
      let area = null;
      h = { headless: true, show(a) { area = { ...a }; }, follow(n) { if (area) Object.assign(area, n); }, progress() {}, land() { area = null; }, cancel() { area = null; }, update() {}, covers(x, z) { return coversArea(area, x, z); }, get active() { return !!area; }, dispose() {} };
    }
    all.push(h);
    return h;
  }
  return {
    make,
    coversArea,
    dispose() { for (const h of all) h.dispose?.(); all.length = 0; },
  };
}
