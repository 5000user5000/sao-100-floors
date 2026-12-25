// 劍收到背後：姿勢帶 stow 的時候，未央離開手，斜背在胸甲後面（柄在右肩上方、劍尖在左腰後面）；拔劍時回到手上。
// 用在終末：飛上天時收、墜落時拔（層主 2026-12-25「從背後拔劍」）。只換劍的位置，手的動作在 poses/last-arts-pose.mjs。
import * as THREE from 'three';
import { max, min, smooth } from '../core/math.mjs';

// 收進去、拔出來各幾秒
const IN = 0.24,
  OUT = 0.09,
  AT = new THREE.Vector3(-0.17, 0.3, -0.2),
  WAY = new THREE.Vector3(0.5, -0.86, -0.06).normalize();

export function createStow(cap) {
  const sword = cap.sword.group,
    hand = sword.parent,
    chest = cap.bones.Chest,
    home = { p: new THREE.Vector3(), q: new THREE.Quaternion() },
    back = new THREE.Matrix4().compose(
      AT,
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), WAY),
      new THREE.Vector3(1, 1, 1),
    ),
    m = new THREE.Matrix4(),
    p = new THREE.Vector3(),
    q = new THREE.Quaternion(),
    size = new THREE.Vector3();
  let k = 0;
  return (dt, want) => {
    if (!k && !want) return;
    if (!k) {
      home.p.copy(sword.position);
      home.q.copy(sword.quaternion);
    }
    k = want ? min(1, k + dt / IN) : max(0, k - dt / OUT);
    // 換算成「手的座標」，她整個人移動、離地都不影響
    chest.updateWorldMatrix(true, false);
    hand.updateWorldMatrix(true, false);
    m.copy(hand.matrixWorld).invert().multiply(chest.matrixWorld).multiply(back).decompose(p, q, size);
    sword.position.lerpVectors(home.p, p, smooth(k));
    sword.quaternion.slerpQuaternions(home.q, q, smooth(k));
  };
}
