// 洛安身上的東西和坐在車尾的姿勢。人是共用的輕甲騎士，隨身物件照 npc-rowan-carter.md：
// 肩上的厚麻布巾、腰間的小銅槌、一捲紅油布路標旗、一疊用麻繩捆好的貨運清單。
import { T, Batch, group, matte, metal, wood } from './kit.js';

const { sin, cos, max, min, PI } = Math;
// folk.js 載入時的身高。
const TALL = 1.74;
const smooth = (t) => ((t = min(1, max(0, t))), t * t * (3 - 2 * t));

// made 是 rig-loader.js 傳回的人。傳回每幀呼叫的函式。
export function createCarter(made) {
  const { hips, spine, head, leftArm, rightArm, leftForeArm, rightForeArm, leftUpperLeg, rightUpperLeg, leftLowerLeg, rightLowerLeg } = made.bones;
  // 披風下襬垂在手臂旁邊，自動綁骨架時有幾塊算進了手臂，抬手就被扯出去。手掌以下和背後的改跟著腰和背。
  const skins = [];
  made.group.traverse((o) => o.isSkinnedMesh && skins.push(o.geometry));
  for (const { attributes: g } of skins)
    for (let i = 0; i < g.position.count; i++) {
      const y = g.position.getY(i),
        z = g.position.getZ(i);
      if (![3, 4, 5, 6].includes(g.skinIndex.getX(i)) || g.skinWeight.getX(i) + g.skinWeight.getY(i) < 0.01) continue;
      if (y > 0.42 * TALL && z > -0.075 * TALL) continue;
      const back = min(1, max(0, (y / TALL - 0.49) / 0.1));
      g.skinIndex.setXYZW(i, 0, 1, 2, 0);
      g.skinWeight.setXYZW(i, 1 - back, back, 0, 0);
    }
  // 肩膀附近的表面有多高、往前往後各多深，布巾照著鋪。
  const surface = (x, y) => {
    let front = -1,
      rear = 1,
      top = 0;
    for (const { attributes: g } of skins)
      for (let i = 0; i < g.position.count; i++) {
        if (Math.abs(g.position.getX(i) - x) > 0.035) continue;
        const v = g.position.getY(i),
          z = g.position.getZ(i);
        if (v < 0.86 * TALL) top = max(top, v);
        if (Math.abs(v - y) < 0.03) ((front = max(front, z)), (rear = min(rear, z)));
      }
    return { front, rear, top };
  };
  // 麻布巾：搭過右肩，前後各垂一段。
  const linen = new T.PlaneGeometry(1, 1, 5, 26),
    p = linen.attributes.position,
    root = hips.position.y + spine.position.y;
  for (let col = 0; col <= 5; col++) {
    const x = -0.085 - 0.03 * col,
      { top } = surface(x, 0),
      path = [];
    // 從胸前往上，越過肩頭，再順著背後往下。
    for (let k = 0; k <= 26; k++) {
      const v = k / 13 - 1,
        y = top + 0.012 - max(0, Math.abs(v) - 0.12) * (v < 0 ? 0.36 : 0.44),
        o = surface(x, y);
      path.push([y, v < 0 ? o.front : o.rear, v]);
    }
    // 肩頭那幾格前後相接，其餘取鄰近最突出的，免得陷進皺褶。
    for (let k = 0; k <= 26; k++) {
      const v = path[k][2],
        near = path.slice(max(0, k - 2), k + 3).filter((o) => Math.sign(o[2]) === Math.sign(v) && Math.abs(o[1]) < 0.9),
        reach = near.length ? (v < 0 ? max(...near.map((o) => o[1])) + 0.014 : min(...near.map((o) => o[1])) - 0.014) : 0,
        z = v ? reach * smooth(Math.abs(v) / 0.16) : 0;
      p.setXYZ(k * 6 + col, x + 0.006 * sin(k * 0.9 + col), path[k][0] - root, z + 0.004 * sin(col * 2.6 + k * 0.35));
    }
  }
  linen.computeVertexNormals();
  spine.add(new T.Mesh(linen, new T.MeshStandardMaterial({ color: 0xc2ab80, roughness: 0.96, side: T.DoubleSide })));
  // 掛在腰帶上的幾樣。
  const belt = group(hips, 0, 0, 0.07, 0),
    b = new Batch();
  b.beam(wood, 0x7a5230, [0.185, -0.24, 0.05], [0.178, 0.03, 0.04], 0.022);
  b.b(metal, 0xb8703a, 0.178, 0.035, 0.04, 0.045, 0.045, 0.11);
  b.beam(matte, 0xb3261e, [-0.19, -0.02, 0.09], [-0.19, -0.02, -0.1], 0.07);
  b.beam(wood, 0x7a5230, [-0.19, -0.02, 0.13], [-0.19, -0.02, -0.14], 0.018);
  for (let k = 0; k < 4; k++) b.b(matte, k % 2 ? 0xe8dcc0 : 0xd6c69e, 0.08, -0.07, 0.135 + k * 0.007, 0.09, 0.13, 0.006, 0, -0.08);
  b.b(matte, 0x8d7044, 0.08, -0.07, 0.15, 0.094, 0.01, 0.036, 0, -0.08);
  b.finish(belt, false);

  let sat = 0,
    was = 0;
  // now 是秒數，ride 是坐在車上時的車速和坡度，talking 是不是正在說話。
  return (now, ride, talking) => {
    const dt = min(0.1, max(0, now - was));
    was = now;
    sat = ride ? min(1, sat + dt * 4) : 0;
    if (!ride) {
      // 站著的時候微微側頭聽，偶爾拿手背敲一下。
      if (!talking) head.rotation.z += 0.09 * smooth(0.5 + 0.5 * sin(now * 0.4));
      return;
    }
    // 蹲在車尾，兩手拉著煞車桿，跟著車身晃，坡越陡越往後仰。
    const k = smooth(sat),
      shake = sin(now * 27) * 0.014 * min(1, (ride.speed ?? 0) / 8);
    hips.position.y -= 0.24 * k;
    hips.rotation.z += (ride.roll ?? 0) * 0.5;
    spine.rotation.x += (0.2 + (ride.pitch ?? 0) * 0.6 + shake) * k;
    spine.rotation.z -= (ride.roll ?? 0) * 0.8;
    head.rotation.x += (-0.16 + shake) * k;
    head.rotation.y += 0.22 * sin(now * 0.9) * k;
    for (const [leg, shin, side] of [[leftUpperLeg, leftLowerLeg, 1], [rightUpperLeg, rightLowerLeg, -1]]) {
      leg.rotation.x -= (0.92 + 0.1 * side) * k;
      leg.rotation.z += side * 0.14 * k;
      shin.rotation.x += (1.5 + 0.1 * side) * k;
    }
    for (const [arm, fore, side] of [[leftArm, leftForeArm, 1], [rightArm, rightForeArm, -1]]) {
      arm.rotation.x -= (0.85 + shake * 3) * k;
      arm.rotation.z -= side * 0.1 * k;
      fore.rotation.x -= 0.5 * k;
      fore.rotation.z -= side * 0.12 * k;
    }
    // 彎道上騰出一隻手指路。
    const bend = smooth((Math.abs(ride.roll ?? 0) - 0.05) / 0.06);
    if (bend > 0) {
      const arm = ride.roll > 0 ? leftArm : rightArm;
      arm.rotation.x -= 0.6 * bend;
      arm.rotation.z += (ride.roll > 0 ? 1 : -1) * (PI / 7) * bend;
    }
  };
}
