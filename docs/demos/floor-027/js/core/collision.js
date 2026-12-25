// Collision world: axis-aligned boxes, vertical cylinders and terrain.
// Resolves a moving circle (player) with sliding, and answers spring-arm ray casts
// for the shared follow camera.

import { WORLD, getTerrainHeight } from './zones.js';

export class CollisionWorld {
  constructor() {
    this.boxes = [];
    this.cylinders = [];
    this.platforms = [];
  }

  addBox(id, cx, cz, halfX, halfZ, baseY, height, { camera = true, yaw = 0 } = {}) {
    const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw));
    const hx = halfX * c + halfZ * s, hz = halfX * s + halfZ * c;
    const box = { id, minX: cx - hx, maxX: cx + hx, minZ: cz - hz, maxZ: cz + hz, minY: baseY, maxY: baseY + height, camera };
    this.boxes.push(box);
    return box;
  }

  addCylinder(id, x, z, r, baseY, height, { camera = true } = {}) {
    const cyl = { id, x, z, r, minY: baseY, maxY: baseY + height, camera };
    this.cylinders.push(cyl);
    return cyl;
  }

  addPlatform(id, minX, maxX, minZ, maxZ, topY) {
    this.platforms.push({ id, minX, maxX, minZ, maxZ, topY });
  }

  remove(id) {
    this.boxes = this.boxes.filter(b => b.id !== id);
    this.cylinders = this.cylinders.filter(c => c.id !== id);
    this.platforms = this.platforms.filter(p => p.id !== id);
  }

  groundHeight(x, z, feetY = Infinity, stepUp = 0.55) {
    let g = getTerrainHeight(x, z);
    for (const p of this.platforms) {
      if (x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ && p.topY > g && p.topY <= feetY + stepUp) g = p.topY;
    }
    return g;
  }

  resolveCircle(x, z, r, feetY, height = 1.7) {
    let hit = false;
    const top = feetY + height, bottom = feetY + 0.35;
    for (let iter = 0; iter < 3; iter++) {
      for (const b of this.boxes) {
        if (b.maxY <= bottom || b.minY >= top) continue;
        const cx = Math.max(b.minX, Math.min(x, b.maxX));
        const cz = Math.max(b.minZ, Math.min(z, b.maxZ));
        const dx = x - cx, dz = z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        hit = true;
        if (d2 > 1e-9) {
          const d = Math.sqrt(d2);
          x = cx + dx / d * r; z = cz + dz / d * r;
        } else {
          const pl = x - b.minX + r, pr = b.maxX - x + r, pb = z - b.minZ + r, pf = b.maxZ - z + r;
          const m = Math.min(pl, pr, pb, pf);
          if (m === pl) x = b.minX - r; else if (m === pr) x = b.maxX + r; else if (m === pb) z = b.minZ - r; else z = b.maxZ + r;
        }
      }
      for (const c of this.cylinders) {
        if (c.maxY <= bottom || c.minY >= top) continue;
        const dx = x - c.x, dz = z - c.z;
        const rr = r + c.r;
        const d2 = dx * dx + dz * dz;
        if (d2 >= rr * rr) continue;
        hit = true;
        const d = Math.sqrt(d2) || 1e-6;
        x = c.x + dx / d * rr; z = c.z + dz / d * rr;
      }
    }
    const bx = Math.min(WORLD.maxX, Math.max(WORLD.minX, x));
    const bz = Math.min(WORLD.maxZ, Math.max(WORLD.minZ, z));
    return [bx, bz, hit || bx !== x || bz !== z];
  }

  /** Move with sliding and a step limit. pos is {x,y,z} feet position. Returns true if blocked. */
  moveCircle(pos, dx, dz, r, { maxStep = 0.55 } = {}) {
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (r * 0.5)));
    let blocked = false;
    const tryMove = (mx, mz) => {
      const [tx, tz, hit] = this.resolveCircle(pos.x + mx, pos.z + mz, r, pos.y);
      const tg = this.groundHeight(tx, tz, pos.y, maxStep);
      if (tg - pos.y > maxStep) return false;
      const moved = Math.hypot(tx - pos.x, tz - pos.z) > 1e-5;
      pos.x = tx; pos.z = tz;
      if (hit) blocked = true;
      return moved || (!mx && !mz);
    };
    for (let i = 0; i < steps; i++) {
      const sx = dx / steps, sz = dz / steps;
      if (tryMove(sx, sz)) continue;
      blocked = true;
      if (Math.abs(sx) >= Math.abs(sz)) { if (!tryMove(sx, 0)) tryMove(0, sz); }
      else { if (!tryMove(0, sz)) tryMove(sx, 0); }
    }
    return blocked;
  }

  static rayBox(o, d, b, pad = 0) {
    let tmin = 0, tmax = Infinity;
    const lo = [b.minX - pad, b.minY - pad, b.minZ - pad];
    const hi = [b.maxX + pad, b.maxY + pad, b.maxZ + pad];
    for (let i = 0; i < 3; i++) {
      if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) return Infinity; continue; }
      let t1 = (lo[i] - o[i]) / d[i], t2 = (hi[i] - o[i]) / d[i];
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
      if (tmin > tmax) return Infinity;
    }
    return tmin;
  }

  static rayCylinder(o, d, c, pad = 0) {
    const ox = o[0] - c.x, oz = o[2] - c.z, r = c.r + pad;
    const a = d[0] * d[0] + d[2] * d[2];
    let tEnter = 0, tExit = Infinity;
    if (a < 1e-9) {
      if (ox * ox + oz * oz > r * r) return Infinity;
    } else {
      const bq = 2 * (ox * d[0] + oz * d[2]);
      const cq = ox * ox + oz * oz - r * r;
      const disc = bq * bq - 4 * a * cq;
      if (disc < 0) return Infinity;
      const sq = Math.sqrt(disc);
      tEnter = (-bq - sq) / (2 * a); tExit = (-bq + sq) / (2 * a);
    }
    if (Math.abs(d[1]) < 1e-9) {
      if (o[1] < c.minY - pad || o[1] > c.maxY + pad) return Infinity;
    } else {
      let t1 = (c.minY - pad - o[1]) / d[1], t2 = (c.maxY + pad - o[1]) / d[1];
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tEnter = Math.max(tEnter, t1); tExit = Math.min(tExit, t2);
    }
    if (tEnter > tExit || tExit < 0) return Infinity;
    return Math.max(0, tEnter);
  }

  /** Spring-arm cast for the shared follow camera. origin/dir {x,y,z}, dir unit. */
  castCamera(origin, dir, far) {
    const o = [origin.x, origin.y, origin.z], d = [dir.x, dir.y, dir.z];
    let best = Infinity;
    for (const b of this.boxes) if (b.camera) best = Math.min(best, CollisionWorld.rayBox(o, d, b));
    for (const c of this.cylinders) if (c.camera) best = Math.min(best, CollisionWorld.rayCylinder(o, d, c));
    const step = 0.35;
    for (let t = step; t <= Math.min(far, best); t += step) {
      const y = o[1] + d[1] * t;
      if (y < getTerrainHeight(o[0] + d[0] * t, o[2] + d[2] * t) + 0.25) { best = Math.min(best, Math.max(0, t - step)); break; }
    }
    return best > far ? Infinity : best;
  }
}
