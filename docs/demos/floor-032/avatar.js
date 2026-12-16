// AI-assisted. Use the shared town player mesh, rig and textures directly.
import * as T from 'three';
import { loadTownPlayer } from '../floor-001/town-player.js';
import { loadSmartGlb } from '../floor-001/glb-rig-loader.js?v=17';
export async function traveller() {
  const rig = await loadTownPlayer();
  if (!rig?.updatePose) throw Error('共用跑姿未載入');
  const bones = [],
    nativeMeshes = [];
  rig.model.traverse((o) => {
    if (o.isBone) bones.push(o);
    if (o.isMesh) {
      nativeMeshes.push([o, o.visible]);
      o.frustumCulled = false;
    }
  });
  if (!nativeMeshes.some(([o, shown]) => shown && o.isSkinnedMesh)) throw Error('共用角色缺少可見蒙皮');
  rig.group.updateMatrixWorld(true);
  const joint = (name) => bones.find((o) => o.name === name);
  // Measure contact in the authored cycle. Cancel tangential movement of each
  // supporting sole, not the ankle (which is meant to roll over the toe).
  const pose = rig.updatePose,
    feet = ['FootL', 'FootR'].map(joint);
  const overlay = ['ThighL', 'CalfL', 'ArmL', 'ArmR', 'ThighR', 'CalfR', 'FootL', 'FootR'].map(joint);
  const base = overlay.map((o) => o.quaternion.clone()),
    rest = feet.map((o) => o.position.clone());
  const sampleCount = 96;
  // Build a small support hull from the rendered boots in the normalized idle pose.
  const skin = [[], []];
  const soles = [[], []],
    vtx = new T.Vector3();
  const footX = feet.map((o) => o.getWorldPosition(new T.Vector3()).x);
  for (const [mesh, shown] of nativeMeshes) {
    if (!shown || !mesh.isSkinnedMesh) continue;
    const unique = new Set();
    for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
      mesh.getVertexPosition(i, vtx).applyMatrix4(mesh.matrixWorld);
      if (vtx.y >= 0.09) continue;
      const j = +(Math.abs(vtx.x - footX[1]) < Math.abs(vtx.x - footX[0]));
      soles[j].push(vtx.clone());
      const key = [vtx.x, vtx.y, vtx.z].join(',');
      if (unique.has(key)) continue;
      unique.add(key);
      skin[j].push({ mesh, i });
    }
  }
  const shoePoints = feet.map((o, j) => {
    const points = soles[j],
      toLocal = o.matrixWorld.clone().invert();
    if (!points.length) throw Error('共用角色腳底取樣失敗');
    const hull = new Set();
    for (const tilt of [0, 0.15, 0.4, 1, 3, 15]) {
      for (let k = 0; k < 16; k++) {
        const a = (k * Math.PI) / 8,
          x = Math.cos(a) * tilt,
          z = Math.sin(a) * tilt;
        let min = Infinity,
          best;
        for (const p of points) {
          const score = p.x * x + p.y + p.z * z;
          if (score < min) {
            min = score;
            best = p;
          }
        }
        hull.add(best);
      }
    }
    return Array.from(hull, (p) => p.applyMatrix4(toLocal));
  });
  function sample(speed, stride) {
    const frames = [];
    for (let k = 0; k < sampleCount; k++) {
      pose({ speed, time: 0, walkPhase: (k * 2 * Math.PI) / sampleCount, turnBank: 0 });
      rig.group.updateMatrixWorld(true);
      frames.push(
        feet.map((o, j) => {
          const pts = shoePoints[j].map((v) => v.clone().applyMatrix4(o.matrixWorld));
          let low = 0;
          for (let i = 1; i < pts.length; i++) if (pts[i].y < pts[low].y) low = i;
          return { low, pts };
        }),
      );
    }
    return feet.map((o, j) => {
      const center = Math.round((j ? 0.092 : 0.59) * sampleCount);
      const curve = Array.from({ length: sampleCount }, () => new T.Vector3());
      const at = (n) => frames[(n + sampleCount) % sampleCount][j];
      for (const dir of [-1, 1]) {
        let dx = 0,
          dz = 0;
        for (let step = 0; step <= sampleCount / 2; step++) {
          const k = center + dir * step,
            a = at(k),
            b = at(k + dir);
          const fade =
            1 -
            T.MathUtils.smoothstep(
              step / sampleCount,
              speed < 0.5 ? 0.248 : 0.12,
              speed < 0.5 ? 0.39 : 0.205,
            );
          const floor = a.pts[a.low].y;
          // Slow walking needs toe support through heel strike. Keep the
          // approach to the ground and the faster running cycles unchanged.
          const lift = T.MathUtils.smoothstep(
            step / sampleCount,
            speed < 0.5 ? (dir > 0 ? 0.26 : 0.214) : 0.071,
            speed < 0.5 ? (dir > 0 ? 0.425 : 0.335) : 0.145,
          );
          const dy =
            speed < 0.5
              ? 0.003 + 0.066 * lift - floor
              : Math.max((0.003 - floor) * fade, 0.003 + 0.064 * lift - floor);
          const target = curve[(k + sampleCount) % sampleCount];
          target.set(dx * fade, dy, dz * fade);
          const id = dir === 1 ? a.low : b.low;
          dx += a.pts[id].x - b.pts[id].x;
          dz += a.pts[id].z - b.pts[id].z - (dir * stride) / sampleCount;
        }
      }
      return curve;
    });
  }
  const walk = sample(0.275, 1.32),
    run = sample(0.6, 2.75),
    sprint = sample(0.6, 3.32);
  pose({ speed: 0, time: 0, walkPhase: 0, turnBank: 0 });
  feet.forEach((o, j) => rest[j].copy(o.position));
  overlay.forEach((o, i) => base[i].copy(o.quaternion));
  // Reuse scratch space for the two legs and the successive terrain solves.
  const h = new T.Vector3(), k = new T.Vector3(), f = new T.Vector3(),
    leg = new T.Vector3(), bend = new T.Vector3(), axis = new T.Vector3(),
    mid = new T.Vector3(), forward = new T.Vector3(),
    source = new T.Vector3(), dest = new T.Vector3(),
    parent = new T.Quaternion(), rotation = new T.Quaternion(),
    local = new T.Quaternion(), arc = new T.Quaternion(), heading = new T.Quaternion();
  function aim(bone) {
    bone.parent.getWorldQuaternion(parent);
    arc.setFromUnitVectors(source.normalize(), dest.normalize());
    bone.quaternion.premultiply(local.copy(parent).invert().multiply(arc).multiply(parent));
  }
  // Analytical two-link leg solve. Keep limb lengths and the recorded foot roll.
  function solve(foot, offset) {
    const knee = foot.parent,
      hip = knee.parent;
    foot.getWorldQuaternion(rotation);
    hip.getWorldPosition(h);
    knee.getWorldPosition(k);
    foot.getWorldPosition(f);
    rig.group.getWorldQuaternion(heading);
    const a = k.distanceTo(h),
      b = f.distanceTo(k);
    axis.copy(f).add(offset.applyQuaternion(heading)).sub(h);
    const r = T.MathUtils.clamp(axis.length(), Math.abs(a - b) + 0.001, a + b - 0.0001);
    axis.normalize();
    const along = (r * r + a * a - b * b) / (2 * r),
      bow = Math.sqrt(Math.max(0, a * a - along * along));
    // Project the recorded knee plane onto the solved leg direction.
    // Near full extension the old goal-relative pole could flip sideways.
    leg.subVectors(f, h).normalize();
    bend.subVectors(k, h);
    bend.addScaledVector(leg, -bend.dot(leg));
    bend.addScaledVector(axis, -bend.dot(axis));
    forward.set(0, 0, 1).applyQuaternion(heading);
    forward.addScaledVector(axis, -forward.dot(axis)).normalize();
    bend.addScaledVector(forward, Math.max(0.025, 0.075 - bend.dot(forward)));
    mid.copy(h).addScaledVector(axis, along).addScaledVector(bend.normalize(), bow);
    source.subVectors(k, h);
    dest.subVectors(mid, h);
    aim(hip);
    foot.getWorldPosition(source).sub(mid);
    dest.copy(h).addScaledVector(axis, r).sub(mid);
    aim(knee);
    foot.quaternion.copy(knee.getWorldQuaternion(parent).invert().multiply(rotation));
  }
  const delta = new T.Vector3(),
    point = new T.Vector3(),
    origin = rig.group.position,
    previous = origin.clone(),
    inverse = new T.Quaternion(),
    target = new T.Vector3();
  const contacts = feet.map((foot) => ({
    idle: foot.getWorldPosition(new T.Vector3()),
    restRotation: foot.getWorldQuaternion(new T.Quaternion()),
    anchor: new T.Vector3(),
    start: new T.Vector3(),
    release: new T.Vector3(),
    sole: null,
    pivot: 0,
    replant: -1,
    quickStep: false,
    low: Infinity,
  }));
  let lastTime = -1,
    lastYaw = 0,
    moving = false,
    pivoting = false,
    stop = null;

  // During braking, plant the lower boot and step the other one home first.
  // Track a material point through a turn so rolling onto the toe is still possible.
  function placeFeet({ time, speed, jump }) {
    const dt = time - lastTime,
      yaw = rig.group.rotation.y;
    const distance = Math.hypot(origin.x - previous.x, origin.z - previous.z);
    const reset = lastTime < 0 || dt <= 0 || dt > 0.1 || distance > 0.5 || jump > 0;
    const yawDelta = yaw - lastYaw,
      turning = Math.abs(yawDelta) > 0.0001;
    // A standstill turn can rotate before the first horizontal step. Only
    // shorten the pivot steps when entering such a turn from rest.
    if (reset || Math.abs(yawDelta) <= dt * 4) pivoting = false;
    else if (speed < 0.001) pivoting = true;
    const braking = !reset && !turning && distance < 0.0001;
    if (!braking) stop = null;
    else if (moving && speed > 0.001) {
      stop = { time: lastTime, first: contacts[1].low > contacts[0].low ? 1 : 0 };
    }
    lastTime = time;
    lastYaw = yaw;
    previous.copy(origin);
    moving = !reset && distance >= 0.0001;
    if (reset || (speed < 0.001 && !pivoting)) {
      contacts.forEach((c) => {
        c.pivot = 0;
        c.sole = null;
        c.replant = -1;
      });
      stop = null;
      if (reset && jump > 0) return;
    }
    inverse.copy(rig.group.quaternion).invert();
    // The body can turn in place before drive resumes. Stagger the boots
    // instead of rotating both soles together on the pavement.
    const openTurn = pivoting && speed < 0.001 && contacts[1].sole && !contacts[1].pivot;
    const reach = turning ? 0.1 : 0.14;
    feet.forEach((foot, j) => {
      const c = contacts[j];
      const t = stop
        ? T.MathUtils.clamp((time - stop.time - (j === stop.first ? 0 : 0.16)) / 0.20, 0, 1)
        : 0;
      // Absorb the first part of a turn at the hip. The supporting boot
      // keeps its world heading and unwinds as the leg swings through.
      c.pivot = c.sole && !stop && time > c.replant
        ? T.MathUtils.clamp(c.pivot + yawDelta, -0.58, 0.58)
        : c.pivot * Math.exp(-Math.max(dt, 0) * 25);
      if (Math.abs(c.pivot) > 0.001) {
        foot.parent.getWorldQuaternion(parent).invert();
        forward.set(0, 1, 0).applyQuaternion(parent);
        foot.quaternion.premultiply(arc.setFromAxisAngle(forward, -c.pivot));
      }
      // Rotate the swinging boot into its idle pitch before touchdown.
      if (t > 0) {
        foot.parent.getWorldQuaternion(local).invert().multiply(rig.group.quaternion).multiply(c.restRotation);
        foot.quaternion.slerp(local, T.MathUtils.smoothstep(t, 0.15, 0.8));
      }
      foot.updateWorldMatrix(true, false);
      let low = Infinity,
        sole;
      for (const v of shoePoints[j]) {
        point.copy(v).applyMatrix4(foot.matrixWorld);
        if (point.y < low) {
          low = point.y;
          sole = v;
        }
      }
      low -= origin.y;
      delta.set(0, 0, 0);
      if (stop) {
        target.copy(c.start).lerp(c.idle, T.MathUtils.smoothstep(t, 0.20, 0.80));
        point.setFromMatrixPosition(foot.matrixWorld).sub(origin).applyQuaternion(inverse);
        delta.copy(target).sub(point);
        // Carry the same material toe / heel through the planted portion
        // of braking while the recorded foot pitch returns to rest.
        if (c.sole && t < 0.5) {
          point.copy(c.sole).applyMatrix4(foot.matrixWorld);
          delta.lerp(target.copy(c.anchor).sub(point).applyQuaternion(inverse),
            1 - T.MathUtils.smoothstep(t, 0.17, 0.45));
        }
        const lift = 0.056 * Math.sin(Math.PI * t) ** 2;
        const landing = j === stop.first ? 0.20 : 0.115;
        const remaining = 1 - T.MathUtils.smoothstep(time - stop.time, 0, landing);
        delta.y = Math.max(lift + 0.002, c.low * remaining) - low;
      } else {
        if (c.sole && low < 0.05 && time > c.replant) {
          point.copy(c.sole).applyMatrix4(foot.matrixWorld);
          delta.copy(c.anchor).sub(point).applyQuaternion(inverse);
          delta.y = 0;
          // Release an unreachable footprint with a short lift instead of sliding it sideways.
          delta.clampLength(0, reach + 0.14).multiplyScalar(1 - T.MathUtils.smoothstep(low, 0.022, 0.05));
          if (delta.length() > reach || Math.abs(c.pivot) >= 0.57 || (openTurn && j === 0)) {
            c.replant = time + (pivoting ? (speed < 0.1 ? 0.078 : 0.064) : 0.112);
            c.release.copy(delta);
            c.quickStep = pivoting;
          }
        }
        if (time <= c.replant) {
          const t = (c.replant - time) / (c.quickStep ? 0.10 : 0.138);
          delta.copy(c.release).multiplyScalar(T.MathUtils.smoothstep(t, 0.1, 0.7));
          delta.y = Math.max(0, (c.quickStep ? 0.040 : 0.048) * Math.sin(Math.PI * t) - low);
        }
        delta.y = Math.max(delta.y, 0.003 - low);
        c.low = low + delta.y;
        // A boot may touch down between physics steps. Restore
        // anchoring as soon as the first material point has landed.
        if (c.low < 0.024) c.replant = -1;
      }
      if (delta.lengthSq() > 1e-8) {
        solve(foot, delta);
        foot.updateWorldMatrix(true, false);
      }
      if (!stop) c.start.setFromMatrixPosition(foot.matrixWorld).sub(origin).applyQuaternion(inverse);
      c.sole = low + delta.y < 0.024 ? sole : null;
      c.anchor.copy(sole).applyMatrix4(foot.matrixWorld);
    });
  }
  let pelvisDrop = 0, terrainStep = 0, paving;
  const modelY = rig.model.position.y;
  const floorTargets = feet.map(() => ({ lift: 0, down: 0 }));
  // Nearby map pins can move less than half a metre or only change facing.
  // A teleport still needs a new stance on its very first frame.
  rig.resetContacts = () => {
    lastTime = -1;
  };
  rig.updatePose = (data) => {
    terrainStep = data.time - lastTime;
    if (terrainStep <= 0 || terrainStep > 0.1 || data.jump > 0 || origin.distanceTo(previous) > 0.5) {
      pelvisDrop = 0;
      terrainStep = 0;
    }
    rig.model.position.y = modelY;
    overlay.forEach((o, i) => o.quaternion.copy(base[i]));
    feet.forEach((o, j) => o.position.copy(rest[j]));
    pose(data);
    overlay.forEach((o, i) => base[i].copy(o.quaternion));
    feet.forEach((o, j) => rest[j].copy(o.position));
    const air = Math.min(1, (data.jump || 0) * 5);
    if (air) {
      joint('ThighL').rotateX(-0.52 * air);
      joint('CalfL').rotateX(0.65 * air);
      joint('ArmL').rotateZ(0.32 * air);
      joint('ArmR').rotateZ(-0.32 * air);
    }
    if (data.speed > 0.001 && air < 1) {
      const k = ((data.walkPhase / (2 * Math.PI)) % 1) * sampleCount,
        i = Math.floor(k);
      const track = (data.velocity || 0) > 6 ? sprint : (data.velocity || 0) > 2.5 ? run : walk;
      const magnitude = T.MathUtils.smoothstep(data.speed, 0, data.velocity > 2.5 ? 0.5 : 0.275) * (1 - air);
      rig.group.updateWorldMatrix(true, false);
      feet.forEach((o, j) => {
        const a = track[j];
        delta.lerpVectors(a[i], a[(i + 1) % a.length], k - i).multiplyScalar(magnitude);
        solve(o, delta);
      });
    }
    placeFeet(data);
    // A boot can brush a raised stone just before the reference point lands.
    // Use the same paving as the previous grounded pose, correcting upward only.
    if (air && data.jump < 0.10 && paving) {
      rig.group.updateMatrixWorld(true);
      feet.forEach((o, j) => {
        let lift = 0;
        for (const { mesh, i } of skin[j]) {
          mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld);
          lift = Math.max(lift, paving(point.x, -point.z) + 0.003 - point.y);
        }
        if (lift > 0) solve(o, delta.set(0, lift, 0));
      });
    }
  };
  // A second solve uses actual paving facets under each sole throughout the route.
  rig.followGround = (surface) => {
    paving = surface;
    let drop = 0;
    rig.group.updateWorldMatrix(true, false);
    feet.forEach((o, j) => {
      o.updateWorldMatrix(true, false);
      let gap = Infinity,
        low = Infinity;
      for (const v of shoePoints[j]) {
        point.copy(v).applyMatrix4(o.matrixWorld);
        low = Math.min(low, point.y - rig.group.position.y);
        // Include the narrow lip between heel/toe samples, including the
        // 4 mm joints in the stone. Never pull a supported heel through it.
        const sill = Math.abs(point.z + 69) < 4.4 && Math.abs(Math.abs(point.x) - 4.19) < 0.315;
        gap = Math.min(gap, point.y - (sill ? 0.18 : surface(point.x, -point.z)));
      }
      // Only a potential downward reach into a hollow needs the more
      // expensive deforming sole. The hull alone misses stones under the arch.
      if (low < 0.067 && gap > low + 0.012) {
        rig.group.updateMatrixWorld(true);
        for (const { mesh, i } of skin[j]) {
          mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld);
          gap = Math.min(gap, point.y - surface(point.x, -point.z));
        }
      }
      const support = 1 - T.MathUtils.smoothstep(low, 0.02, 0.067);
      // Preserve intentional braking and pivot lifts. Ease the normal
      // toe-off sample towards its contact height on uneven ground.
      const release = stop || contacts[j].replant >= lastTime ? 1 : T.MathUtils.smoothstep(low, 0.019, 0.026);
      const clearance = T.MathUtils.clamp(low * (0.5 + 0.5 * release), 0.003, 0.041);
      const target = floorTargets[j];
      target.lift = T.MathUtils.clamp(clearance - gap, -0.115, 0.20) * (gap < clearance ? 1 : support);
      target.down = 0;
      if (target.lift >= 0) return;
      // A vertical correction must not drag a planted heel sideways when the
      // knee is already fully extended. Find the available vertical reach.
      o.parent.parent.getWorldPosition(h);
      o.parent.getWorldPosition(k);
      o.getWorldPosition(f);
      const reach = k.distanceTo(h) + f.distanceTo(k) - 0.0001;
      const span2 = (h.x - f.x) ** 2 + (h.z - f.z) ** 2;
      target.down = Math.max(0, Math.sqrt(Math.max(0, reach * reach - span2)) - (h.y - f.y));
      drop = Math.max(drop, (-target.lift - target.down) * support);
    });
    // Bend at the pelvis before stretching either leg past its reach. Keep
    // the collision centre, camera target and phase independent of the rig.
    // Settle quickly onto the leading heel, recover more slowly into swing.
    pelvisDrop += T.MathUtils.clamp(Math.min(0.045, drop) - pelvisDrop,
      -0.55 * terrainStep, 1.1 * terrainStep);
    drop = pelvisDrop;
    rig.model.position.y = modelY - drop;
    feet.forEach((o, j) => {
      const target = floorTargets[j];
      const lift = Math.max(-target.down, target.lift + drop);
      if (Math.abs(lift) > 0.0005) solve(o, delta.set(0, lift, 0));
    });
  };
  const equipment = {};
  for (const [id, name, role] of [
    ['sword', 'straight_sword', 'weapon_sword'],
    ['rapier', 'rapier', 'weapon_rapier'],
  ]) {
    const res = await loadSmartGlb('weapon_' + name + '.glb', { role, targetHeight: 1.18 });
    if (!res) throw Error('裝備載入失敗 ' + name);
    const o = (equipment[id] = res.group);
    rig.backSocket.add(o);
    o.position.set(-0.2, 0.34, 0.028);
    o.rotation.set(0.06, 0.08, -2.62);
  }
  rig.equip = (e) => {
    for (const k in equipment) equipment[k].visible = k === e.main_hand;
  };
  return rig;
}
