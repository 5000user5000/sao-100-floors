// ai_assisted: true · human_reviewed: false
// Floor 015 Attack VFX orchestrator for Boss Arena (F1-F4, F6) and Open World (F5-F6).
// Wraps S33 shared sword-trail (../../shared/sword-trail/sword-trail.js) without modifying shared/.

import { createSwordTrail } from '../../shared/sword-trail/sword-trail.js';
import {
  BOSS_TRAIL_COLORS,
  WEAPON_PROFILES,
  getBossMoveFx,
  activeWindowIndex
} from './attack-fx-config.js';

/**
 * Boss Arena attack VFX controller.
 * F1: S33 sword-trail for Kirito's slashes/thrusts & Asuna's pale-pink thrusts.
 */
export function createBossAttackFx({ THREE: T, scene, camera, quality = 'balanced' }) {
  let trail = createSwordTrail({
    THREE: T,
    scene,
    camera,
    colors: BOSS_TRAIL_COLORS,
    level: quality === 'fast' ? 'phone' : 'full'
  });

  // Reusable zero-GC scratch vectors
  const _base = new T.Vector3();
  const _tip = new T.Vector3();
  const _dir = new T.Vector3();
  const _allyBase = new T.Vector3();
  const _allyTip = new T.Vector3();

  // Per-move tracking so ribbon windows end cleanly and thrusts fire once per window
  let _lastMoveRef = null;
  let _lastWinIdx = -1;
  let _samplingActive = false;
  let _thrustFiredMask = 0;

  function _resetMoveTracker() {
    if (_samplingActive) {
      trail.end(0);
      _samplingActive = false;
    }
    _lastMoveRef = null;
    _lastWinIdx = -1;
    _thrustFiredMask = 0;
  }

  function _readBladeWorld(playerRig) {
    if (!playerRig?.bladeBase || !playerRig?.bladeTip) return false;
    playerRig.root?.updateMatrixWorld(true);
    playerRig.bladeBase.getWorldPosition(_base);
    playerRig.bladeTip.getWorldPosition(_tip);
    return _base.distanceToSquared(_tip) > 1e-4;
  }

  return {
    get swordTrail() { return trail; },

    /** Called every frame AFTER playerAvatar.update / playerGlbRig.updatePose so trails never lag 1 frame. */
    samplePlayer(player, weaponKey, playerRig) {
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

      // Outside active swing window (windup / recovery / hammer airborne): ensure ribbon is closed
      if (winIdx < 0) {
        if (_samplingActive) {
          trail.end(0);
          _samplingActive = false;
        }
        _lastWinIdx = -1;
        return;
      }

      if (!_readBladeWorld(playerRig)) return;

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
          const beam = (isFinal && fx.finalBeam) ? fx.finalBeam : (fx.beam || 1.2);
          // Anchor thrust cleanly along the extended rapier line from hand forward toward the target
          const fwdX = Math.sin(player.yaw || 0);
          const fwdZ = Math.cos(player.yaw || 0);
          const px = player.x ?? _base.x;
          const pz = player.z ?? _base.z;
          const handY = Math.max((player.y ?? 0) + 1.02, _base.y);
          _base.set(px + fwdX * 0.55, handY, pz + fwdZ * 0.55);
          _tip.set(px + fwdX * 1.95, handY + 0.06, pz + fwdZ * 1.95);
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
        // For Eddy Turn (dual spin), leave center around hero visibly hollow & clear
        if (fx.mode === 'eddy' && winIdx === 0) {
          _base.addScaledVector(_dir, bladeLen * 0.32);
        }
      }

      trail.sample(_base, _tip, look, { hand: 0 });
      _samplingActive = true;
      _lastWinIdx = winIdx;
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
      // Dimmer, thinner pale-pink thrust ('asuna' preset, heavy=false, shorter beam 0.72)
      trail.thrust(_allyBase, _allyTip, 'asuna', false, 0.72);
    },

    /** Rebuild S33 trail if quality changes between fast ('phone') and balanced/cinema ('full'). */
    setQuality(mode) {
      const nextLevel = mode === 'fast' ? 'phone' : 'full';
      const curLevel = trail.drawCalls <= 2 ? 'phone' : 'full';
      if (nextLevel !== curLevel) {
        trail.dispose();
        trail = createSwordTrail({
          THREE: T,
          scene,
          camera,
          colors: BOSS_TRAIL_COLORS,
          level: nextLevel
        });
        _resetMoveTracker();
      }
    },

    update(dt, cam = camera) {
      trail.update(dt, cam);
    },

    clear() {
      _resetMoveTracker();
      trail.clear();
    },

    dispose() {
      _resetMoveTracker();
      trail.dispose();
    }
  };
}
