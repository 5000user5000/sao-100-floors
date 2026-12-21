// AI-assisted. Town only: other consumers keep the shared procedural rig.
import * as THREE from 'three';
import { loadSmartGlb } from './glb-rig-loader.js?v=17';
import { ensureAvatarSockets } from '../../shared/avatar/weapon-profiles.js';

export async function loadTownPlayer() {
  const options = { targetHeight: 1.74, role: 'player' };
  const player = await loadSmartGlb('player-run.glb', { ...options, enableAutoRig: false });
  const chest = player?.model.getObjectByName('Chest');
  const run = player?.animations.find(clip => clip.name === 'Run');
  const idle = player?.animations.find(clip => clip.name === 'Idle');
  if (!player?.hasSkin || !chest?.isBone || !run?.duration || !idle?.duration) {
    return loadSmartGlb('player_swordsman.glb', options);
  }

  // Preserve the town attachment's axes regardless of the authored bone roll.
  player.group.updateMatrixWorld(true);
  const socket = new THREE.Group();
  socket.position.set(0, 1.74 * 0.68, -1.74 * 0.075);
  player.group.add(socket);
  chest.attach(socket);
  player.backSocket = socket;

  // Calibrate 46-bone right/left palm sockets so shared weapon mounts attach cleanly to HandR / HandL.
  const sockets = ensureAvatarSockets(player.model, 1.74, { backSocket: null });
  player.sockets = sockets;
  player.rightHandSocket = sockets.rightHandSocket;
  player.leftHandSocket = sockets.leftHandSocket;
  player.backSocketRight = sockets.backSocketRight;
  player.backSocketLeft = sockets.backSocketLeft;
  if (sockets.rightHandSocket) player.rightHandBone = sockets.rightHandSocket;
  if (sockets.leftHandSocket) player.leftHandBone = sockets.leftHandSocket;

  const mixer = new THREE.AnimationMixer(player.model);
  const standing = mixer.clipAction(idle).play();
  const running = mixer.clipAction(run).play();
  player.updatePose = ({ speed, time, walkPhase, turnBank }) => {
    // Sample both clips at explicit times so loading mid-stride never restarts the cycle.
    const blend = THREE.MathUtils.smoothstep(speed, 0, 0.5);
    standing.time = (time * 0.35) % idle.duration;
    running.time = (walkPhase / (2 * Math.PI) % 1) * run.duration;
    standing.setEffectiveWeight(1 - blend);
    running.setEffectiveWeight(blend);
    mixer.update(0);
    player.group.rotation.z = -turnBank * blend * 0.08;
  };
  player.updatePose({ speed: 0, time: 0, walkPhase: 0, turnBank: 0 });
  return player;
}
