// ai_assisted: true · human_reviewed: false
// Floor 015 Attack VFX orchestrator for Boss Arena (F1-F4, F6) and Open World (F5-F6).
// Wraps S33 shared sword-trail (../../shared/sword-trail/sword-trail.js) + pooled instanced VFX.

import { createSwordTrail } from '../../shared/sword-trail/sword-trail.js';
import { prefersReducedMotion } from '../../shared/burst/burst-cinema.js';
import {
  BOSS_TRAIL_COLORS,
  WEAPON_PROFILES,
  WORLD_SKILL_FX,
  getBossMoveFx,
  activeWindowIndex,
  arcBlade,
  computeBossHitPoint,
  computeWorldHitPoint,
  resolveGroundMedium
} from './attack-fx-config.js';
import { createAttackFxParticles } from './attack-fx-particles.js';

/**
 * S33 draws a flat pale band along the outer edge and a star-shaped burst at the end of a thrust. In this hall that
 * reads as grey tape and as a symbol, so floor 015 keeps the shared geometry, pools and timing and swaps the look:
 * a hair-thin bright edge that melts into the weapon colour, and a small round flash where a thrust lands.
 */
const RIBBON_LOOK = /* glsl */ `varying vec3 tint, p;
void main(){
  float edge=smoothstep(.9,.972,p.x)*(1.-smoothstep(.985,1.,p.x));
  float sheen=pow(smoothstep(0.,.96,p.x),2.6)*(1.-smoothstep(.985,1.,p.x));
  float streak=.72+.28*sin(p.x*61.+sin(p.x*23.)*2.4);
  float life=smoothstep(0.,.75,p.y);
  float a=min(1.,sheen*.55*streak+edge*(.45+.55*p.y))*life*p.z;
  vec3 col=mix(tint+.04,mix(tint,vec3(1.),.8),edge*p.y);
  gl_FragColor=vec4(min(col,vec3(1.)),1.);
  #include <colorspace_fragment>
  gl_FragColor=vec4(gl_FragColor.rgb*a,a*.75);
}`;
const MARK_LOOK = /* glsl */ `varying vec2 q; varying vec3 state, tint;
void main(){
  float t=state.x, light=0.;
  if(state.z>2.5){ float r=length(q); light=(1.-smoothstep(0.,.1+.1*t,r))*(1.-t)*(1.-t)*1.1; }
  else if(state.z>.5&&state.z<1.5){
    float head=mix(-.8,1.,smoothstep(0.,.25,t)), tail=mix(-1.,.9,smoothstep(.2,1.,t));
    float u=clamp((q.x-tail)/max(.01,head-tail),0.,1.), w=(.16+.82*u)*(1.-smoothstep(.82,1.,u))*(1.-.6*t);
    float d=abs(q.y);
    light=(step(tail,q.x)*step(q.x,head))*smoothstep(0.,.35,u)*(.45*(1.-smoothstep(0.,max(.02,w),d))+.95*(1.-smoothstep(0.,max(.012,w*.3),d)))*(1.-t*t);
  }
  float a=min(1.,light);
  gl_FragColor=vec4(mix(tint,vec3(1.),smoothstep(.7,1.35,light)*.8),1.);
  #include <colorspace_fragment>
  gl_FragColor=vec4(gl_FragColor.rgb*a,a*.8);
}`;

/** Builds the shared trail with this floor's look. The shared module itself is not changed. */
function createFloorTrail(T, scene, camera, quality) {
  const added = [];
  const trail = createSwordTrail({
    THREE: T,
    scene: { add(o) { added.push(o); scene.add(o); }, remove(o) { scene.remove(o); } },
    camera,
    colors: BOSS_TRAIL_COLORS,
    level: quality === 'fast' ? 'phone' : 'full'
  });
  if (added[0]?.material) added[0].material.fragmentShader = RIBBON_LOOK;
  if (added[1]?.material) added[1].material.fragmentShader = MARK_LOOK;
  // The sheet of water on the floor is see-through too; drawn later it would cover the light above it
  added.forEach((o, i) => { o.renderOrder = 15 + i; });
  return trail;
}

/**
 * Boss Arena attack VFX controller.
 * F1: S33 sword-trail for Kirito's slashes/thrusts & Asuna's pale-pink thrusts.
 * F2: Carapace hit points (bossShellHeight), single-draw-call velocity-stretched sparks & salt chips,
 *     3 unmistakable hit states (armored / exposed / break), and <=0.25s perfect parry clash.
 */
export function createBossAttackFx({
  THREE: T,
  scene,
  camera,
  quality = 'balanced',
  reducedMotion = prefersReducedMotion()
}) {
  let _reduced = !!reducedMotion;
  let trail = createFloorTrail(T, scene, camera, quality);

  const particles = createAttackFxParticles({
    THREE: T,
    scene,
    quality,
    reducedMotion: _reduced,
    brightnessCap: 1.12
  });

  // Reusable zero-GC scratch vectors
  const _base = new T.Vector3();
  const _tip = new T.Vector3();
  const _prevTip = new T.Vector3();
  const _bladeVel = new T.Vector3(1, 0, 0);
  const _dir = new T.Vector3();
  const _allyBase = new T.Vector3();
  const _allyTip = new T.Vector3();
  const _hitPt = { x: 0, y: 0, z: 0, nx: 0, ny: 0.2, nz: 1 };
  let _hasPrevTip = false;
  // Swing direction relative to the hero, so a wrist turning over between two cuts never folds the ribbon
  const _swing = new T.Vector3();
  const _lastSwing = new T.Vector3();
  const _relTip = new T.Vector3();
  let _hasRelTip = false;
  const MIN_TIP_SPEED = 5.5; // m/s of blade tip against the hero's body

  // Per-move tracking so ribbon windows end cleanly and thrusts fire once per window
  let _lastMoveRef = null;
  let _lastWinIdx = -1;
  let _samplingActive = false;
  let _thrustFiredMask = 0;
  let _mistEmitTimer = 0;
  let _spinDustTimer = 0;
  let _chargeGlintFired = false;

  function _resetMoveTracker() {
    if (_samplingActive) {
      trail.end(0);
      _samplingActive = false;
    }
    _lastMoveRef = null;
    _lastWinIdx = -1;
    _thrustFiredMask = 0;
    _mistEmitTimer = 0;
    _spinDustTimer = 0;
    _hasPrevTip = false;
    _hasRelTip = false;
    _lastSwing.set(0, 0, 0);
  }

  /** One frame of a drawn cut. */
  function _drawArc(player, arc, win, k, look) {
    arcBlade(arc, (k - win[0]) / ((win[1] - win[0]) * 0.86), player.x || 0, player.y || 0, player.z || 0, player.yaw || 0, _base, _tip);
    trail.sample(_base, _tip, look || 'sword', { hand: 0 });
  }

  /** True while the tip is really cutting: fast enough, and still travelling the way it was a frame ago. */
  function _isCutting(player, dt) {
    const x = _tip.x - (player.x ?? 0), y = _tip.y - (player.y ?? 0), z = _tip.z - (player.z ?? 0);
    _swing.set(x - _relTip.x, y - _relTip.y, z - _relTip.z);
    const known = _hasRelTip, dist = _swing.length();
    _relTip.set(x, y, z);
    _hasRelTip = true;
    if (!known || dt <= 0 || dist / dt < MIN_TIP_SPEED) { _lastSwing.set(0, 0, 0); return false; }
    _swing.multiplyScalar(1 / dist);
    const straight = _lastSwing.lengthSq() < 0.5 || _swing.dot(_lastSwing) > -0.35;
    _lastSwing.copy(_swing);
    return straight;
  }

  function _readBladeWorld(playerRig) {
    if (!playerRig?.bladeBase || !playerRig?.bladeTip) return false;
    playerRig.root?.updateMatrixWorld(true);
    playerRig.bladeBase.getWorldPosition(_base);
    playerRig.bladeTip.getWorldPosition(_tip);
    if (_hasPrevTip) {
      _bladeVel.subVectors(_tip, _prevTip);
      if (_bladeVel.lengthSq() > 1e-6) _bladeVel.normalize();
    }
    _prevTip.copy(_tip);
    _hasPrevTip = true;
    return _base.distanceToSquared(_tip) > 1e-4;
  }

  return {
    get swordTrail() { return trail; },
    get particles() { return particles; },

    /** Called every frame AFTER playerAvatar.update / playerGlbRig.updatePose so trails never lag 1 frame. */
    samplePlayer(player, weaponKey, playerRig, dt = 0.016, waterLevel = 0.2, boss = null) {
      if (!player || player.action !== 'move' || !player.move) {
        if (_samplingActive || _lastMoveRef) _resetMoveTracker();
        return;
      }

      const move = player.move;
      const kind = player.kind || 'light';
      const chainIdx = Math.max(0, (player.chain || 1) - 1);
      const fx = getBossMoveFx(kind, weaponKey, chainIdx);

      // New move started: reset per-move window tracker & break previous ribbon
      if (move !== _lastMoveRef) {
        _resetMoveTracker();
        _lastMoveRef = move;
      }

      const k = player.moveK ?? 0;
      const winIdx = activeWindowIndex(fx, k);

      // F4: Mist Step — fast-fading pale sea-mist veil trailing behind Kirito during the dash
      if (fx.mode === 'mist' && fx.mistWindow && k >= fx.mistWindow[0] && k <= fx.mistWindow[1]) {
        _mistEmitTimer -= dt;
        if (_mistEmitTimer <= 0) {
          _mistEmitTimer = 0.036;
          const fwdX = Math.sin(player.yaw || 0), fwdZ = Math.cos(player.yaw || 0);
          particles.spawnDustPuff({
            x: player.x - fwdX * 0.35,
            y: player.y + 0.35,
            z: player.z - fwdZ * 0.35,
            vx: -fwdX * 1.4,
            vy: 0.35,
            vz: -fwdZ * 1.4,
            colorHex: 0xd8eef8,
            count: 2,
            spread: 0.42,
            size0: 0.46,
            size1: 1.12,
            life: 0.34,
            opacity: 0.34
          });
        }
      }

      // F4: Eddy Turn — low centrifugal ground dust/spray ring while spinning
      if (fx.mode === 'eddy' && (winIdx === 0 || winIdx === 1)) {
        _spinDustTimer -= dt;
        if (_spinDustTimer <= 0) {
          _spinDustTimer = 0.075;
          const med = resolveGroundMedium(player.onPlatform ? player.y : Math.max(player.y, waterLevel), waterLevel, player.onPlatform);
          const ang = k * Math.PI * 6;
          particles.spawnDustPuff({
            x: player.x + Math.cos(ang) * 0.95,
            y: player.onPlatform ? player.y : Math.max(player.y, waterLevel),
            z: player.z + Math.sin(ang) * 0.95,
            vx: Math.cos(ang) * 2.4,
            vy: med.isWater ? 0.85 : 0.42,
            vz: Math.sin(ang) * 2.4,
            colorHex: med.colorHex,
            count: 2,
            spread: 0.28,
            size0: 0.34,
            size1: 0.88,
            life: 0.44,
            opacity: 0.32
          });
        }
      }

      if (!_readBladeWorld(playerRig)) return;
      const cutting = _isCutting(player, dt);

      // Outside active swing window (windup / recovery / hammer airborne): ensure ribbon is closed
      if (winIdx < 0) {
        if (_samplingActive) {
          trail.end(0);
          _samplingActive = false;
        }
        _lastWinIdx = -1;
        return;
      }

      // Mode: pure thrust (rapier thrusts, rapier skill 6-hit flurry, riposte)
      // or first window of mist_step (dash thrust -> exit horizontal cut)
      const isThrustWindow = fx.mode === 'thrust'
        || fx.mode === 'riposte'
        || (fx.mode === 'mist' && winIdx === 0);

      if (isThrustWindow) {
        if (_samplingActive) {
          trail.end(0);
          _samplingActive = false;
        }
        const bit = 1 << winIdx;
        if (!(_thrustFiredMask & bit)) {
          _thrustFiredMask |= bit;
          const isFinal = winIdx === (fx.windows.length - 1);
          const look = (isFinal && fx.finalLook) ? fx.finalLook : (fx.look || 'rapier');
          const heavy = fx.mode === 'riposte' || (isFinal && (kind === 'skill' || kind === 'second' || fx.finisher));
          const yaw = player.yaw || 0, fwdX = Math.sin(yaw), fwdZ = Math.cos(yaw), rightX = -fwdZ, rightZ = fwdX;
          // Each needle leaves from its own spot beside the sword arm, so the hero's back never hides it, and they
          // all converge on the shell. Out of reach of the shell it is a plain lunge straight ahead.
          const multi = fx.windows.length > 1 && !isFinal;
          const out = 0.5 + (multi ? ((winIdx * 2) % 3) * 0.2 : 0), up = 1.3 + (multi ? ((winIdx % 3) - 1) * 0.24 : 0);
          const px = player.x ?? _base.x, py = player.y ?? 0, pz = player.z ?? _base.z, reach = heavy ? 3.4 : 2.7;
          _base.set(px + rightX * out + fwdX * 0.5, py + up, pz + rightZ * out + fwdZ * 0.5);
          _tip.set(px + fwdX * reach, py + 1.7, pz + fwdZ * reach);
          if (boss) {
            const hit = computeBossHitPoint(player, boss, _hitPt), far = Math.hypot(hit.x - px, hit.z - pz);
            if (far < reach + 0.8) _tip.set(hit.x, hit.y, hit.z);
          }
          const beam = heavy ? 0.35 : 0.15;
          trail.thrust(_base, _tip, look, heavy, beam);
        }
        _lastWinIdx = winIdx;
        return;
      }

      // If transitioning from one slash window to another (e.g. Sword Skill 4-hit), cut ribbon cleanly
      if (_lastWinIdx !== -1 && winIdx !== _lastWinIdx && _samplingActive) {
        trail.end(0);
        _samplingActive = false;
      }

      const arc = fx.arcs?.[winIdx];
      if (arc) {
        if (_lastWinIdx !== winIdx) trail.end(0);
        _drawArc(player, arc, fx.windows[winIdx], k, arc.look || (fx.mode === 'mist' ? fx.exitLook : fx.look));
        _samplingActive = true;
        _lastWinIdx = winIdx;
        return;
      }

      if (!cutting) {
        if (_samplingActive) {
          trail.end(0);
          _samplingActive = false;
        }
        _lastWinIdx = winIdx;
        return;
      }

      const isFinalWin = winIdx === (fx.windows.length - 1);
      let look = fx.look || (WEAPON_PROFILES[weaponKey] ? weaponKey : 'sword');
      if (fx.mode === 'mist' && winIdx > 0 && fx.exitLook) look = fx.exitLook;
      else if (isFinalWin && kind === 'skill' && weaponKey === 'sword') look = 'charge';

      // Subtle energy extension along the true blade direction so arcs read sharply from 8m arena camera
      _dir.subVectors(_tip, _base);
      const bladeLen = _dir.length();
      if (bladeLen > 0.05) {
        _dir.multiplyScalar(1 / bladeLen);
        const ext = (isFinalWin && fx.finalTipExt) ? fx.finalTipExt : (fx.tipExt || 0.30);
        _tip.addScaledVector(_dir, ext);
        // Eddy Turn: keep center around hero visibly hollow & open
        if (fx.mode === 'eddy' && winIdx === 0) {
          _base.addScaledVector(_dir, bladeLen * 0.36);
        }
        // Counter (Wavestep Cut): push sweep slightly lower & wider so it reads unmistakably distinct
        if (fx.mode === 'counter') {
          _base.y -= 0.14;
          _tip.y -= 0.10;
        }
        // Charge (Breaker Blow): give vertical cleave slight 12-deg cant so the towering arc reads clearly from behind
        if (fx.mode === 'charge') {
          const sx = Math.cos(player.yaw || 0), sz = -Math.sin(player.yaw || 0);
          _tip.x += sx * 0.22;
          _tip.z += sz * 0.22;
        }
      }

      trail.sample(_base, _tip, look, { hand: 0 });
      _samplingActive = true;
      _lastWinIdx = winIdx;
    },

    /** F4: Progressive blade glow during Breaker Blow hold + crisp diamond glint at full charge. */
    onChargeHold(player, weaponKey, playerRig, ratio, justFull) {
      if (playerRig?.bladeMat) {
        const wp = WEAPON_PROFILES[weaponKey] || WEAPON_PROFILES.sword;
        playerRig.bladeMat.emissive.setHex(wp.trailHex);
        playerRig.bladeMat.emissiveIntensity = 0.25 + Math.min(1, Math.max(0, ratio)) * (_reduced ? 1.1 : 2.6);
      }
      if (justFull && !_reduced) {
        _chargeGlintFired = true;
        if (_readBladeWorld(playerRig)) {
          const wp = WEAPON_PROFILES[weaponKey] || WEAPON_PROFILES.sword;
          particles.spawnImpact({
            x: _tip.x, y: _tip.y, z: _tip.z,
            kind: 3,
            colorHex: wp.trailHex,
            scale: 1.55,
            angle: 0.78,
            life: 0.20,
            intensity: 1.05
          });
        }
      } else if (ratio < 0.1) {
        _chargeGlintFired = false;
      }
    },

    /** F4: Per-move non-quake hit accent (e.g. Sword Skill 4th vertical cleave & Charge release ground dust/crack). */
    onMoveHitAccent({ player, weaponKey, kind, isFinal, waterLevel = 0.2 }) {
      const chainIdx = Math.max(0, (player?.chain || 1) - 1);
      const fx = getBossMoveFx(kind, weaponKey, chainIdx);
      const fwdX = Math.sin(player?.yaw || 0), fwdZ = Math.cos(player?.yaw || 0);
      const gx = (player?.x || 0) + fwdX * 1.45;
      const gz = (player?.z || 0) + fwdZ * 1.45;
      const groundY = player?.onPlatform ? player.y : Math.max(player?.y || 0, waterLevel);
      const med = resolveGroundMedium(groundY, waterLevel, !!player?.onPlatform);

      if (isFinal && fx.finalDust) {
        particles.spawnDustRing({
          x: gx, y: groundY, z: gz,
          colorHex: med.colorHex,
          count: Math.round(12 * fx.finalDust),
          innerR: 0.55,
          speed: (med.isWater ? 4.8 : 3.8) * fx.finalDust,
          size0: 0.45 * fx.finalDust,
          size1: 1.35 * fx.finalDust,
          life: 0.68,
          opacity: 0.46,
          lift: 0.85,
          isWater: med.isWater
        });
        if (med.isWater) {
          particles.spawnWaterDroplets({ x: gx, y: groundY, z: gz, colorHex: med.colorHex, count: 16, speed: 5.2, radius: 0.5 });
        }
        if (fx.finalCrack) {
          const wp = WEAPON_PROFILES[weaponKey] || WEAPON_PROFILES.sword;
          particles.spawnGroundCrack({
            x: gx, y: groundY, z: gz,
            radius: 1.65 * fx.finalCrack,
            isWater: med.isWater,
            colorHex: med.isWater ? med.colorHex : wp.trailHex,
            life: med.isWater ? 0.58 : 0.85,
            intensity: 0.78
          });
        }
      } else if (fx.mode === 'counter' && fx.dust) {
        particles.spawnDustRing({
          x: player.x + fwdX * 0.9, y: groundY, z: player.z + fwdZ * 0.9,
          colorHex: med.colorHex,
          count: 10,
          innerR: 0.75,
          speed: 4.4,
          size0: 0.42,
          size1: 1.18,
          life: 0.58,
          opacity: 0.42,
          lift: 0.72,
          isWater: med.isWater
        });
      } else if (fx.mode === 'slam' && !fx.slamScales && fx.slamRadius) {
        // Hammer light combo 3rd hit (AxeHeavyCleave, non-quake): compact heavy dust + debris
        particles.spawnDustRing({
          x: gx, y: groundY, z: gz,
          colorHex: med.colorHex,
          count: 12,
          innerR: 0.55,
          speed: 3.8,
          size0: 0.48,
          size1: 1.32,
          life: 0.68,
          opacity: 0.46,
          lift: 0.85,
          isWater: med.isWater
        });
        particles.spawnGroundCrack({
          x: gx, y: groundY, z: gz,
          radius: 1.75,
          isWater: med.isWater,
          colorHex: med.isWater ? med.colorHex : 0xe8b65a,
          life: 0.78,
          intensity: 0.75
        });
      }
    },

    /** Returns true when blade emissive should stay off (e.g. Hammer Skill airborne jump windup). */
    suppressBladeGlow(player, weaponKey) {
      if (!player || player.action !== 'move') return false;
      return weaponKey === 'hammer' && player.kind === 'skill' && (player.moveK ?? 0) < 0.56;
    },

    /**
     * F2: Hit feedback anchored on Crassus's carapace facing Kirito (using bossShellHeight).
     * Clearly separates 3 states:
     * 1) Armored salt shell (!saltBroken / armoredDeflect): white salt chips + sparse dull sparks, NO slash scar
     * 2) Exposed body (saltBroken): weapon-colored razor slash scar + directional bright spark fan
     * 3) Break / weakpoint (stagger / claw_stuck): longer double scar + crisp fast-fading thin ring + rich sparks
     */
    onBossHit({
      player,
      boss,
      weaponKey = 'sword',
      colorHex = 0x6ce8ff,
      isSkill = false,
      finisher = false,
      armoredDeflect = false,
      saltBroken = false,
      isBreak = false
    }) {
      const hit = computeBossHitPoint(player, boss, _hitPt);
      // A hammer leaves no cut: the shell gives off a burst of powder instead
      if (weaponKey === 'hammer') {
        particles.spawnDustPuff({
          x: hit.x, y: hit.y - 0.25, z: hit.z, vx: hit.nx * 1.6, vy: 0.3, vz: hit.nz * 1.6,
          colorHex: 0xd9d2c2, count: isSkill || finisher ? 6 : 4, spread: 0.5, size0: 0.3, size1: 1.15, life: 0.5, opacity: 0.42
        });
      }
      const wp = WEAPON_PROFILES[weaponKey] || WEAPON_PROFILES.sword;

      // Blade travel tangent for directional spark fan (falls back to perpendicular of attack vector)
      const yaw = player?.yaw ?? 0;
      const sideX = Math.cos(yaw), sideZ = -Math.sin(yaw);
      const tx = _hasPrevTip ? _bladeVel.x : sideX;
      const ty = _hasPrevTip ? _bladeVel.y : 0.15;
      const tz = _hasPrevTip ? _bladeVel.z : sideZ;
      const scarAngle = Math.atan2(ty, tx * sideX + tz * sideZ) + (Math.random() - 0.5) * 0.25;

      // Combine outward shell normal + strong lateral blade sweep so sparks fan cleanly across the screen
      const fanX = hit.nx * 0.52 + tx * 0.82;
      const fanY = hit.ny * 0.58 + Math.max(0.14, ty * 0.45);
      const fanZ = hit.nz * 0.52 + tz * 0.82;

      if (isBreak) {
        // 3) Weakpoint / Break hit: longer double scar + fast-dissipating thin shock halo + intense directional sparks
        if (weaponKey !== 'hammer' && weaponKey !== 'rapier') particles.spawnImpact({
          x: hit.x, y: hit.y, z: hit.z,
          kind: 1,
          colorHex,
          scale: finisher ? 1.6 : 1.3,
          angle: scarAngle,
          life: 0.26,
          intensity: 1.05
        });
        particles.spawnDirectionalSparks({
          x: hit.x, y: hit.y, z: hit.z,
          dx: fanX, dy: fanY, dz: fanZ,
          tx, ty, tz,
          colorHex: weaponKey === 'hammer' ? 0xffd27a : colorHex,
          count: finisher ? 40 : 28,
          speed: wp.sparkSpeed * 1.28,
          spread: wp.sparkSpread * 1.05,
          width: weaponKey === 'rapier' ? 0.028 : 0.044,
          lenMul: weaponKey === 'rapier' ? 0.075 : 0.068
        });
        if (weaponKey === 'hammer') {
          particles.spawnChips({
            x: hit.x, y: hit.y, z: hit.z,
            nx: hit.nx, ny: 0.45, nz: hit.nz,
            colorHex: 0xe6dfd0,
            count: 16,
            speed: 7.4,
            size: 0.098
          });
        }
        return;
      }

      if (armoredDeflect || !saltBroken) {
        // 1) Hit on Salt Armor: matte white salt chips bouncing off, sparse dull sparks, NO slash scar!
        particles.spawnChips({
          x: hit.x, y: hit.y, z: hit.z,
          nx: hit.nx, ny: 0.48, nz: hit.nz,
          colorHex: 0xeee9df,
          count: isSkill || weaponKey === 'hammer' ? 24 : 15,
          speed: weaponKey === 'hammer' ? 7.6 : 5.8,
          size: weaponKey === 'hammer' ? 0.105 : 0.078,
          spread: 0.78
        });
        particles.spawnDirectionalSparks({
          x: hit.x, y: hit.y, z: hit.z,
          dx: fanX, dy: fanY, dz: fanZ,
          tx, ty, tz,
          colorHex: 0xe8d9be,
          count: isSkill ? 10 : 6,
          speed: 6.4,
          spread: 0.55,
          width: 0.028,
          lenMul: 0.046,
          lifeMin: 0.14,
          lifeMax: 0.26
        });
        return;
      }

      // 2) Hit on Exposed body: weapon-colored razor slash scar + directional bright sparks
      if (weaponKey !== 'hammer' && weaponKey !== 'rapier') particles.spawnImpact({
        x: hit.x, y: hit.y, z: hit.z,
        kind: 0,
        colorHex: isSkill ? colorHex : wp.sparkHex,
        scale: finisher ? 1.35 : (isSkill ? 1.15 : 0.95),
        angle: scarAngle,
        life: finisher ? 0.23 : 0.18,
        intensity: 0.98
      });
      particles.spawnDirectionalSparks({
        x: hit.x, y: hit.y, z: hit.z,
        dx: fanX, dy: fanY, dz: fanZ,
        tx, ty, tz,
        colorHex: isSkill ? colorHex : wp.sparkHex,
        count: finisher ? 34 : (isSkill ? 28 : 20),
        speed: wp.sparkSpeed * (isSkill ? 1.18 : 1.02),
        spread: wp.sparkSpread,
        width: weaponKey === 'rapier' ? 0.028 : 0.042,
        lenMul: weaponKey === 'rapier' ? 0.072 : 0.066
      });
      if (weaponKey === 'hammer') {
        particles.spawnChips({
          x: hit.x, y: hit.y, z: hit.z,
          nx: hit.nx, ny: 0.4, nz: hit.nz,
          colorHex: 0xd9d2c2,
          count: 10,
          speed: 6.2,
          size: 0.082
        });
      }
    },

    /**
     * F3: Hammer slam & heavy ground impact (replaces old flat yellow RingGeometry pancake).
     * Automatically selects dry salt dust (0xd9d2c2), water splash+spray (0xbfe6f2), or platform dust+splinters.
     * Anchor Drop's 3rd hit scales noticeably larger than hits 1 & 2 while keeping hero unobstructed.
     */
    onHammerQuake({
      x, y, z,
      waterLevel = 0.2,
      onPlatform = false,
      scale = 1.0,
      isFinal = false,
      colorHex = 0xf7c976
    }) {
      const groundY = onPlatform ? y : Math.max(y, waterLevel);
      const med = resolveGroundMedium(groundY, waterLevel, onPlatform);
      const s = Math.max(0.55, Math.min(1.65, scale));

      // 1. Outward rolling ring of volumetric dust / sea-spray mist (center stays clear for Kirito!)
      particles.spawnDustRing({
        x, y: groundY, z,
        colorHex: med.colorHex,
        count: Math.round((isFinal ? 20 : 12) * s),
        innerR: 0.65 * s,
        speed: (med.isWater ? 5.6 : 4.4) * s,
        size0: 0.58 * s,
        size1: 1.72 * s,
        life: med.isWater ? 0.72 : 0.84,
        opacity: med.isWater ? 0.56 : 0.50,
        lift: med.isWater ? 1.55 * s : 0.95 * s,
        isWater: med.isWater
      });

      // 2. Upward flying debris chips (salt/rock/wood) or foaming water droplets
      if (med.isWater) {
        particles.spawnWaterDroplets({
          x, y: groundY, z,
          colorHex: med.colorHex,
          count: Math.round((isFinal ? 30 : 16) * s),
          speed: 6.2 * s,
          radius: 0.75 * s
        });
      } else {
        particles.spawnChips({
          x, y: groundY + 0.12, z,
          nx: 0, ny: 0.95, nz: 0,
          colorHex: med.chipHex,
          count: Math.round((isFinal ? 24 : 13) * s),
          speed: 6.6 * s,
          size: (med.kind === 'platform' ? 0.085 : 0.095) * Math.sqrt(s),
          spread: 0.95
        });
        // Tight warm amber impact sparks at hammer contact point
        particles.spawnDirectionalSparks({
          x, y: groundY + 0.18, z,
          dx: 0, dy: 0.85, dz: 0.15,
          tx: 1, ty: 0, tz: 0,
          colorHex,
          count: isFinal ? 16 : 8,
          speed: 7.5 * s,
          spread: 1.15,
          width: 0.034,
          lenMul: 0.048,
          lifeMin: 0.14,
          lifeMax: 0.28
        });
      }

      // 3. Procedural radial fracture cracks on ground (or concentric foaming splash ripples on water)
      // Visual radius deliberately kept <= 3.6m so it never misleads beyond actual hit reach
      const crackR = Math.min(3.6, (isFinal ? 2.55 : 1.75) * s);
      particles.spawnGroundCrack({
        x, y: groundY, z,
        radius: crackR,
        isWater: med.isWater,
        colorHex: med.isWater ? med.colorHex : colorHex,
        life: med.isWater ? 0.68 : (isFinal ? 1.08 : 0.82),
        intensity: isFinal ? 1.0 : 0.82
      });
    },

    /** F3: Subtle footstep kick dust / roll drag dust (automatically turns into water splash when flooded). */
    onFootworkDust({ x, y, z, vx = 0, vz = 0, style = 'step', waterLevel = 0.2, onPlatform = false }) {
      const groundY = onPlatform ? y : Math.max(y, waterLevel);
      const med = resolveGroundMedium(groundY, waterLevel, onPlatform);
      if (style === 'roll') {
        particles.spawnDustPuff({
          x, y: groundY, z,
          vx: -vx * 0.18, vy: med.isWater ? 0.95 : 0.45, vz: -vz * 0.18,
          colorHex: med.colorHex,
          count: 2,
          spread: 0.32,
          size0: 0.34,
          size1: 0.92,
          life: 0.48,
          opacity: med.isWater ? 0.46 : 0.36
        });
        if (med.isWater) {
          particles.spawnWaterDroplets({ x, y: groundY, z, colorHex: med.colorHex, count: 4, speed: 3.4, radius: 0.28 });
        }
      } else {
        particles.spawnDustPuff({
          x, y: groundY, z,
          vx: -vx * 0.22, vy: med.isWater ? 0.9 : 0.52, vz: -vz * 0.22,
          colorHex: med.colorHex,
          count: 3,
          spread: 0.35,
          size0: 0.32,
          size1: 0.88,
          life: 0.46,
          opacity: med.isWater ? 0.48 : 0.38
        });
        if (med.isWater) {
          particles.spawnWaterDroplets({ x, y: groundY, z, colorHex: med.colorHex, count: 6, speed: 3.8, radius: 0.25 });
        }
      }
    },

    /** F2: Perfect Parry clash right at weapon contact point, cleanly finished within 0.24s. */
    onPerfectParry(player, boss, playerRig) {
      const yaw = player?.yaw ?? 0;
      let cx = (player?.x ?? 0) + Math.sin(yaw) * 0.95;
      let cy = (player?.y ?? 0) + 1.32;
      let cz = (player?.z ?? 0) + Math.cos(yaw) * 0.95;
      if (playerRig?.bladeTip) {
        playerRig.root?.updateMatrixWorld(true);
        playerRig.bladeTip.getWorldPosition(_tip);
        cx = _tip.x; cy = Math.max(cy - 0.15, _tip.y); cz = _tip.z;
      }
      particles.spawnImpact({
        x: cx, y: cy, z: cz,
        kind: 2,
        colorHex: 0xffe49e,
        scale: 2.35,
        angle: 0.18,
        life: 0.22,
        intensity: 1.05
      });
      const dx = (boss?.x ?? cx) - cx;
      const dz = (boss?.z ?? cz) - cz;
      particles.spawnDirectionalSparks({
        x: cx, y: cy, z: cz,
        dx: -dx * 0.25, dy: 0.55, dz: -dz * 0.25,
        tx: -dz, ty: 0.2, tz: dx,
        colorHex: 0xffe9a8,
        count: 34,
        speed: 11.2,
        spread: 1.15,
        width: 0.030,
        lenMul: 0.056,
        lifeMin: 0.12,
        lifeMax: 0.24
      });
    },

    /** Subtle pale-pink linear thrust for Asuna (thinner & dimmer than Kirito). */
    triggerAllyThrust(ally, boss, allyRig) {
      const yaw = ally?.yaw ?? 0;
      const fwdX = Math.sin(yaw);
      const fwdZ = Math.cos(yaw);
      if (allyRig?.bladeBase && allyRig?.bladeTip) {
        allyRig.root?.updateMatrixWorld(true);
        allyRig.bladeBase.getWorldPosition(_allyBase);
        allyRig.bladeTip.getWorldPosition(_allyTip);
        const len = Math.max(0.8, _allyBase.distanceTo(_allyTip));
        _allyTip.set(_allyBase.x + fwdX * len, _allyBase.y + 0.05, _allyBase.z + fwdZ * len);
      } else {
        const ax = ally?.x ?? 0;
        const ay = (ally?.y ?? 0) + 1.18;
        const az = ally?.z ?? 0;
        _allyBase.set(ax + fwdX * 0.35, ay, az + fwdZ * 0.35);
        _allyTip.set(ax + fwdX * 1.35, ay + 0.08, az + fwdZ * 1.35);
      }
      trail.thrust(_allyBase, _allyTip, 'asuna', false, 0.72);
    },

    /** Asuna's hit sparks land on Crassus's shell facing Asuna, not at the Boss's center. */
    onAllyHit(ally, boss) {
      const hit = computeBossHitPoint(ally, boss, _hitPt);
      particles.spawnDirectionalSparks({
        x: hit.x, y: hit.y, z: hit.z,
        dx: hit.nx, dy: 0.35, dz: hit.nz,
        tx: -hit.nz, ty: 0.1, tz: hit.nx,
        colorHex: 0xe69eb5,
        count: 10,
        speed: 6.4,
        spread: 0.42,
        width: 0.020,
        lenMul: 0.044,
        lifeMin: 0.14,
        lifeMax: 0.26
      });
    },

    /** Compatible spark spawner replacing game.js's old 110-mesh `_spawnSparks`. */
    spawnSparks(x, y, z, colorHex, count = 24, speed = 7.5) {
      particles.spawnLegacySparks(x, y, z, colorHex, count, speed);
    },

    /** Instanced tumbling salt-crust shards & powder puff when Crassus's salt plates shatter (0 extra draw calls). */
    spawnSaltShatter(pos) {
      particles.spawnChips({
        x: pos.x, y: pos.y, z: pos.z,
        nx: 0, ny: 0.6, nz: 0.4,
        colorHex: 0xede7db,
        count: 5,
        speed: 7.4,
        size: 0.145,
        spread: 0.95
      });
      particles.spawnDustPuff({
        x: pos.x, y: Math.max(0.2, pos.y - 0.3), z: pos.z,
        vx: 0, vy: 0.8, vz: 0,
        colorHex: 0xd9d2c2,
        count: 1,
        spread: 0.4,
        size0: 0.65,
        size1: 1.55,
        life: 0.62,
        opacity: 0.38
      });
    },

    /** Rebuild S33 trail if quality changes between fast ('phone') and balanced/cinema ('full'). */
    setQuality(mode) {
      particles.setQuality(mode);
      const nextLevel = mode === 'fast' ? 'phone' : 'full';
      const curLevel = trail.drawCalls <= 2 ? 'phone' : 'full';
      if (nextLevel !== curLevel) {
        trail.dispose();
        trail = createFloorTrail(T, scene, camera, mode);
        _resetMoveTracker();
      }
    },

    setReducedMotion(flag) {
      _reduced = !!flag;
      particles.setReducedMotion(_reduced);
    },

    /** F6: Pre-compile S33 trail & all 4 particle shaders on entry so the first attack never hitches. */
    warmup(renderer, cam = camera) {
      if (!renderer?.compile || !cam) return;
      _base.set(0, -9999, 0);
      _tip.set(0.01, -9999, 0);
      trail.sample(_base, _tip, 'sword', { hand: 0 });
      _tip.set(0.02, -9999, 0.01);
      trail.sample(_base, _tip, 'sword', { hand: 0 });
      trail.thrust(_base, _tip, 'rapier', false, 0.5);
      trail.update(0.016, cam);
      try {
        particles.warmup(renderer, cam);
      } finally {
        _resetMoveTracker();
        trail.clear();
      }
    },

    update(dt, cam = camera, floorY = 0) {
      trail.update(dt * 0.66, cam); // S33 fades in 0.16 s; the taller hall needs about a quarter of a second
      particles.update(dt, cam, floorY);
    },

    clear() {
      _resetMoveTracker();
      trail.clear();
      particles.clear();
    },

    dispose() {
      _resetMoveTracker();
      trail.dispose();
      particles.dispose();
    }
  };
}

/**
 * F5: Open World attack VFX controller.
 * Connects F2 surface-anchored hit points & directional sparks/scars + F3 volumetric
 * procedural-noise dust, water splashes & ground cracks to Open World light combos & 9 sword skills.
 */
export function createWorldAttackFx({
  THREE: T,
  scene,
  camera,
  quality = 'balanced',
  reducedMotion = prefersReducedMotion()
}) {
  // Keep particle pools off BLOOM_LAYER so metallic sparks stay razor-sharp and dust never washes out
  const particles = createAttackFxParticles({
    THREE: T,
    scene,
    quality,
    reducedMotion: !!reducedMotion,
    brightnessCap: 1.12,
    dustLight: 1.2,
    bloomLayer: null
  });

  const _hitPt = { x: 0, y: 0, z: 0, nx: 0, ny: 0.2, nz: 1 };

  return {
    get particles() { return particles; },

    /**
     * F2 + F5: Surface-anchored target hit (monster or training dummy) at actual blade height.
     * Returns the computed contact point so world-engine.js can anchor target-side glyphs identically.
     */
    onHit({
      playerPos,
      playerYaw = 0,
      targetPos,
      targetRadius = 0.62,
      bladeY = null,
      weaponId = 'sword',
      colorHex = 0x5ab8ff,
      skillId = null,
      heavy = false,
      armored = false,
      isBreak = false,
      isClash = false
    }) {
      const hit = computeWorldHitPoint(playerPos, targetPos, targetRadius, bladeY, _hitPt);
      const wp = WEAPON_PROFILES[weaponId] || WEAPON_PROFILES.sword;
      const skFx = skillId ? WORLD_SKILL_FX[skillId] : null;
      const sideX = Math.cos(playerYaw), sideZ = -Math.sin(playerYaw);
      const fanX = hit.nx * 0.55 + sideX * 0.78;
      const fanY = 0.36;
      const fanZ = hit.nz * 0.55 + sideZ * 0.78;
      const sparkCount = skFx ? skFx.sparkCount : (heavy ? 20 : 13);
      const isBlunt = weaponId === 'hammer';
      const isPierce = weaponId === 'rapier' || skFx?.style === 'thrust' || skFx?.style === 'heavy_thrust';

      if (isClash || isBreak) {
        if (isClash || !isBlunt) particles.spawnImpact({
          x: hit.x, y: hit.y, z: hit.z,
          kind: isClash ? 2 : 1,
          colorHex: isClash ? 0xffe49e : colorHex,
          scale: isClash ? 1.85 : 1.15,
          angle: (Math.random() - 0.5) * 0.8,
          life: isClash ? 0.22 : 0.24,
          intensity: 0.94
        });
        particles.spawnDirectionalSparks({
          x: hit.x, y: hit.y, z: hit.z,
          dx: fanX, dy: fanY + 0.15, dz: fanZ,
          tx: sideX, ty: 0.15, tz: sideZ,
          colorHex: isClash ? 0xffe49e : colorHex,
          count: Math.round(sparkCount * 1.35),
          speed: wp.sparkSpeed * 1.18,
          spread: isPierce ? 0.28 : 0.62,
          width: isPierce ? 0.016 : 0.024,
          lenMul: isPierce ? 0.082 : 0.072
        });
        if (isBlunt || armored) {
          particles.spawnChips({
            x: hit.x, y: hit.y, z: hit.z,
            nx: hit.nx, ny: 0.45, nz: hit.nz,
            colorHex: 0xded6c6,
            count: 11,
            speed: 6.4,
            size: 0.058
          });
        }
        return hit;
      }

      if (armored && !isBlunt && !heavy) {
        // Glancing blow on hard shell: matte shell chips + sparse sparks, no deep slash scar
        particles.spawnChips({
          x: hit.x, y: hit.y, z: hit.z,
          nx: hit.nx, ny: 0.45, nz: hit.nz,
          colorHex: 0xe4ddd0,
          count: 10,
          speed: 5.5,
          size: 0.054
        });
        particles.spawnDirectionalSparks({
          x: hit.x, y: hit.y, z: hit.z,
          dx: fanX, dy: fanY, dz: fanZ,
          tx: sideX, ty: 0.12, tz: sideZ,
          colorHex: 0xe6d4b2,
          count: 6,
          speed: 6.4,
          spread: 0.55,
          width: 0.018,
          lenMul: 0.055,
          lifeMin: 0.12,
          lifeMax: 0.24
        });
        return hit;
      }

      // Clean exposed hit: crisp weapon-colored razor scar + directional velocity-stretched sparks
      if (!isBlunt && !isPierce) particles.spawnImpact({
        x: hit.x, y: hit.y, z: hit.z,
        kind: 0,
        colorHex,
        scale: heavy ? 1.05 : 0.85,
        angle: (Math.random() - 0.5) * 1.1,
        life: heavy ? 0.20 : 0.16,
        intensity: 0.88
      });
      particles.spawnDirectionalSparks({
        x: hit.x, y: hit.y, z: hit.z,
        dx: fanX, dy: fanY, dz: fanZ,
        tx: sideX, ty: 0.12, tz: sideZ,
        colorHex,
        count: sparkCount,
        speed: wp.sparkSpeed * (heavy ? 1.12 : 0.98),
        spread: isPierce ? 0.24 : wp.sparkSpread,
        width: isPierce ? 0.016 : 0.022,
        lenMul: isPierce ? 0.082 : 0.070
      });
      if (isBlunt) {
        particles.spawnChips({
          x: hit.x, y: hit.y, z: hit.z,
          nx: hit.nx, ny: 0.42, nz: hit.nz,
          colorHex: 0xd9d2c2,
          count: heavy ? 12 : 8,
          speed: 6.2,
          size: 0.058
        });
      }
      return hit;
    },

    /**
     * F3 + F5: Ground wake dust, water splash, debris chips & radial cracks for Sword Skills.
     * Replaces flat horizontal neon ground discs with grounded volumetric dust/water physics.
     */
    onSkillWake({ x, y, z, waterY = 0.2, yaw = 0, colorHex = 0x5ab8ff, skillId = null, hitIdx = 0, isFinal = false }) {
      const skFx = skillId ? WORLD_SKILL_FX[skillId] : null;
      const groundY = Math.max(y, waterY);
      const med = resolveGroundMedium(y, waterY, false);
      const fwdX = Math.sin(yaw), fwdZ = Math.cos(yaw);

      if (skillId === 'meteor_break') {
        const s = isFinal ? 1.28 : 0.88;
        const gx = x + fwdX * 1.45;
        const gz = z + fwdZ * 1.45;
        particles.spawnDustRing({
          x: gx, y: groundY, z: gz,
          colorHex: med.colorHex,
          count: Math.round((isFinal ? 18 : 11) * s),
          innerR: 0.58 * s,
          speed: (med.isWater ? 5.2 : 4.1) * s,
          size0: 0.50 * s,
          size1: 1.52 * s,
          life: med.isWater ? 0.66 : 0.78,
          opacity: med.isWater ? 0.52 : 0.46,
          lift: med.isWater ? 1.35 : 0.88,
          isWater: med.isWater
        });
        if (med.isWater) {
          particles.spawnWaterDroplets({ x: gx, y: groundY, z: gz, colorHex: med.colorHex, count: Math.round(20 * s), speed: 5.8 * s, radius: 0.65 * s });
        } else {
          particles.spawnChips({
            x: gx, y: groundY + 0.12, z: gz,
            nx: 0, ny: 0.95, nz: 0,
            colorHex: med.chipHex,
            count: Math.round((isFinal ? 20 : 12) * s),
            speed: 6.2 * s,
            size: 0.088,
            spread: 0.92
          });
        }
        particles.spawnGroundCrack({
          x: gx, y: groundY, z: gz,
          radius: Math.min(3.1, (isFinal ? 2.5 : 1.75) * s),
          isWater: med.isWater,
          colorHex: med.isWater ? med.colorHex : (colorHex || 0xe8b65a),
          life: med.isWater ? 0.62 : 0.96,
          intensity: isFinal ? 0.96 : 0.78
        });
        return;
      }

      // Dash / lunge / burst skill wake: grounded outward dust or water spray plume behind lunge
      const dustAmt = skFx?.dust ?? 0.75;
      particles.spawnDustRing({
        x: x + fwdX * 0.45, y: groundY, z: z + fwdZ * 0.45,
        colorHex: med.colorHex,
        count: Math.round(9 * dustAmt),
        innerR: 0.52,
        speed: (med.isWater ? 4.4 : 3.4) * dustAmt,
        size0: 0.36 * dustAmt,
        size1: 1.12 * dustAmt,
        life: 0.58,
        opacity: med.isWater ? 0.46 : 0.38,
        lift: med.isWater ? 1.05 : 0.62,
        isWater: med.isWater
      });
      if (med.isWater) {
        particles.spawnWaterDroplets({ x, y: groundY, z, colorHex: med.colorHex, count: 10, speed: 4.5, radius: 0.45 });
      }
    },

    /** F4 + F5: Weapon-specific ground accent on light 3-hit combos (heavy hammer weight, sword 3rd-hit dust). */
    onLightAccent({ x, y, z, waterY = 0.2, yaw = 0, weaponId = 'sword', comboStep = 0 }) {
      const groundY = Math.max(y, waterY);
      const med = resolveGroundMedium(y, waterY, false);
      const fwdX = Math.sin(yaw), fwdZ = Math.cos(yaw);
      const gx = x + fwdX * 1.25;
      const gz = z + fwdZ * 1.25;

      if (weaponId === 'hammer') {
        const isFinisher = comboStep === 2;
        particles.spawnDustRing({
          x: gx, y: groundY, z: gz,
          colorHex: med.colorHex,
          count: isFinisher ? 12 : 6,
          innerR: 0.45,
          speed: isFinisher ? 3.8 : 2.6,
          size0: isFinisher ? 0.44 : 0.32,
          size1: isFinisher ? 1.22 : 0.85,
          life: isFinisher ? 0.66 : 0.48,
          opacity: 0.42,
          lift: 0.72,
          isWater: med.isWater
        });
        if (med.isWater) {
          particles.spawnWaterDroplets({ x: gx, y: groundY, z: gz, colorHex: med.colorHex, count: isFinisher ? 14 : 7, speed: 4.6, radius: 0.4 });
        } else {
          particles.spawnChips({
            x: gx, y: groundY + 0.1, z: gz,
            nx: 0, ny: 0.9, nz: 0,
            colorHex: med.chipHex,
            count: isFinisher ? 12 : 6,
            speed: 5.2,
            size: 0.075
          });
        }
        if (isFinisher) {
          particles.spawnGroundCrack({
            x: gx, y: groundY, z: gz,
            radius: 1.65,
            isWater: med.isWater,
            colorHex: med.isWater ? med.colorHex : 0xe8b65a,
            life: 0.76,
            intensity: 0.75
          });
        }
      } else if (comboStep === 2 && (weaponId === 'sword' || weaponId === 'falchion')) {
        particles.spawnDustPuff({
          x: gx, y: groundY, z: gz,
          vx: fwdX * 2.2, vy: 0.55, vz: fwdZ * 2.2,
          colorHex: med.colorHex,
          count: 4,
          spread: 0.48,
          size0: 0.34,
          size1: 0.96,
          life: 0.52,
          opacity: 0.34
        });
      }
    },

    /** F3 + F5: Footwork kick-up dust or water spray on dodge/dash. */
    onFootwork({ x, y, z, vx = 0, vz = 0, waterY = 0.2 }) {
      const groundY = Math.max(y, waterY);
      const med = resolveGroundMedium(y, waterY, false);
      particles.spawnDustPuff({
        x, y: groundY, z,
        vx: -vx * 0.22, vy: med.isWater ? 0.95 : 0.48, vz: -vz * 0.22,
        colorHex: med.colorHex,
        count: 4,
        spread: 0.36,
        size0: 0.34,
        size1: 0.92,
        life: 0.48,
        opacity: med.isWater ? 0.46 : 0.36
      });
      if (med.isWater) {
        particles.spawnWaterDroplets({ x, y: groundY, z, colorHex: med.colorHex, count: 7, speed: 3.9, radius: 0.28 });
      }
    },

    /** F2 + F5: Crisp golden Just Parry clash (finished within 0.24s). */
    onGuardParry({ playerPos, yaw = 0 }) {
      const cx = playerPos.x + Math.sin(yaw) * 0.85;
      const cy = playerPos.y + 1.22;
      const cz = playerPos.z + Math.cos(yaw) * 0.85;
      particles.spawnImpact({
        x: cx, y: cy, z: cz,
        kind: 2,
        colorHex: 0xffe49e,
        scale: 2.0,
        angle: 0.16,
        life: 0.22,
        intensity: 0.95
      });
      particles.spawnDirectionalSparks({
        x: cx, y: cy, z: cz,
        dx: Math.sin(yaw), dy: 0.55, dz: Math.cos(yaw),
        tx: Math.cos(yaw), ty: 0.2, tz: -Math.sin(yaw),
        colorHex: 0xffe9a8,
        count: 28,
        speed: 10.2,
        spread: 1.05,
        width: 0.028,
        lenMul: 0.052,
        lifeMin: 0.12,
        lifeMax: 0.24
      });
    },

    setQuality(mode) { particles.setQuality(mode); },
    setReducedMotion(flag) { particles.setReducedMotion(flag); },
    /** F6: Pre-compile Open World trail, glyph & particle shaders on entry (zero first-swing hitch). */
    warmup(renderer, cam = camera, combatFx = null) {
      if (!renderer?.compile || !cam) return;
      if (combatFx?.sampleBlade && combatFx?.spawnGlyph) {
        const p0 = new T.Vector3(0, -9999, 0);
        const p1 = new T.Vector3(0.01, -9999, 0.1);
        const p2 = new T.Vector3(0.02, -9999, 0.1);
        combatFx.sampleBlade(p0, p1, 0x5ab8ff, 0.3);
        combatFx.sampleBlade(p0, p2, 0x5ab8ff, 0.3);
        combatFx.spawnGlyph('beam', p0, p1, 0x5ab8ff, 0.01, 0, 0.1);
        combatFx.update(0.016, cam);
      }
      try {
        particles.warmup(renderer, cam);
      } finally {
        combatFx?.clear?.();
      }
    },
    update(dt, cam = camera, floorY = 0) { particles.update(dt, cam, floorY); },
    clear() { particles.clear(); },
    dispose() { particles.dispose(); }
  };
}
