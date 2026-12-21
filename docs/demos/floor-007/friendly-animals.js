// 原作者：kttcat。程式碼 MIT、造型設計 CC BY-SA 4.0，零外部模型貼圖；歡迎跨層使用，請標示來源（見 CREDITS.md）。
// 友好動物：愛琴海小貓（近人轉頭搖尾）＋沙灘寄居蟹（近人縮殼）＋躍水海豚。
// 程序化幾何、零外部模型貼圖；eco 減半。介面比照 scenery.js：傳入 THREE，不自行 import。
export function buildFriendlyAnimals(THREE, scene, { eco = false, onPet = null } = {}) {
  const group = new THREE.Group();
  scene.add(group);

  const whiteFur = new THREE.MeshStandardMaterial({ color: 0xf8f5ee, roughness: .9 });
  const gingerFur = new THREE.MeshStandardMaterial({ color: 0xd98a4e, roughness: .9 });
  const shellMat = new THREE.MeshStandardMaterial({ color: 0xc97b5d, roughness: .7 });
  const dolphinMat = new THREE.MeshStandardMaterial({ color: 0x5c8fa8, roughness: .35, metalness: .15 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0xe8f2f5, roughness: .5 });
  const greyFur = new THREE.MeshStandardMaterial({ color: 0x8d9299, roughness: .92 });
  const darkFur = new THREE.MeshStandardMaterial({ color: 0x3a3f46, roughness: .92 });
  const pinkMat = new THREE.MeshStandardMaterial({ color: 0xe88ca0, roughness: .55 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1c2b26, roughness: .25 });
  const eyeHiMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  function part(geo, mat, x, y, z, parent) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  // 小貓落點對齊現況：木棧道 z=62 頂面 y≈.41、南廣場石地 y=.02（避開 x=0 步道與出生點）。
  // 程序化貓身：頭身比約 1:2.2，坐姿為預設、跟走切換行走姿態；花紋依個體（白／橘／灰虎斑／三花）。
  const catSpots = [[-12, .41, 61], [14, .41, 61.5], [-6, .02, 46], [8, .02, 47]];
  const catCoats = [
    { main: whiteFur, patch: gingerFur, stripe: null },
    { main: gingerFur, patch: whiteFur, stripe: whiteFur },
    { main: greyFur, patch: whiteFur, stripe: darkFur },
    { main: whiteFur, patch: darkFur, stripe: gingerFur },
  ];
  const cats = catSpots.slice(0, eco ? 2 : 4).map(([x, y, z], i) => {
    const coat = catCoats[i % catCoats.length];
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = i * 1.7;
    const bodyG = new THREE.Group(); g.add(bodyG);
    // 軀幹：胸腔＋腹＋臀，坐姿時整體後傾
    const chest = part(new THREE.SphereGeometry(.21, 14, 11), coat.main, 0, .34, .1, bodyG);
    chest.scale.set(.88, 1.05, 1.05);
    const belly = part(new THREE.SphereGeometry(.2, 14, 11), coat.patch, 0, .24, -.08, bodyG);
    belly.scale.set(.92, .9, 1.25);
    for (const sx of [-1, 1]) { // 臀部大腿（坐姿外擴）
      const haunch = part(new THREE.SphereGeometry(.13, 12, 9), coat.main, sx * .15, .16, -.14, bodyG);
      haunch.scale.set(.75, 1.05, 1.35);
    }
    if (coat.stripe) for (let k = 0; k < 3; k++) { // 背部虎斑：貼身薄片
      const st = part(new THREE.BoxGeometry(.3 - k * .04, .015, .045), coat.stripe, 0, .47 - k * .045, -.02 - k * .11, bodyG);
      st.rotation.x = -.35 - k * .18;
    }
    if (i === 3) { // 三花色塊
      const p1 = part(new THREE.SphereGeometry(.12, 10, 8), gingerFur, -.13, .4, .02, bodyG); p1.scale.set(.7, .8, 1);
      const p2 = part(new THREE.SphereGeometry(.11, 10, 8), darkFur, .14, .3, -.16, bodyG); p2.scale.set(.7, .85, 1);
    }
    // 頭組：頭顱、口鼻、鼻、眼、耳、鬍鬚
    const head = new THREE.Group(); head.position.set(0, .58, .22); bodyG.add(head);
    const skull = part(new THREE.SphereGeometry(.165, 16, 12), coat.main, 0, 0, 0, head);
    skull.scale.set(1.05, .92, .95);
    for (const sx of [-1, 1]) { // 臉頰
      const cheek = part(new THREE.SphereGeometry(.075, 10, 8), coat.patch, sx * .085, -.055, .1, head);
      cheek.scale.set(1, .8, .9);
    }
    const muzzle = part(new THREE.SphereGeometry(.07, 12, 9), coat.patch, 0, -.06, .14, head);
    muzzle.scale.set(1.25, .72, .85);
    const nose = part(new THREE.ConeGeometry(.022, .03, 4), pinkMat, 0, -.025, .205, head);
    nose.rotation.x = Math.PI / 2; nose.scale.set(1.3, 1, .7);
    for (const sx of [-1, 1]) {
      const eye = part(new THREE.SphereGeometry(.026, 10, 8), eyeMat, sx * .068, .035, .14, head);
      eye.scale.set(.85, 1.25, .55);
      part(new THREE.SphereGeometry(.008, 6, 5), eyeHiMat, sx * .06, .052, .16, head);
      const ear = part(new THREE.ConeGeometry(.062, .15, 6), coat.main, sx * .095, .16, -.01, head);
      ear.scale.set(1, 1, .55); ear.rotation.z = -sx * .18; ear.rotation.x = -.08;
      const inner = part(new THREE.ConeGeometry(.036, .09, 6), pinkMat, sx * .092, .15, .018, head);
      inner.scale.set(1, 1, .4); inner.rotation.z = -sx * .18;
      for (let w = 0; w < 3; w++) { // 鬍鬚：細圓柱外撇
        const wh = part(new THREE.CylinderGeometry(.0016, .0016, .17, 3), eyeHiMat, sx * .14, -.045 + w * .018, .15, head);
        wh.rotation.z = sx * (Math.PI / 2 - .12 + w * .14); wh.rotation.y = -sx * .35;
        wh.castShadow = false;
      }
    }
    if (coat.stripe) for (let k = -1; k <= 1; k++) { // 額頭 M 紋
      const st = part(new THREE.BoxGeometry(.018, .05, .012), coat.stripe, k * .045, .11, .135, head);
      st.rotation.x = -.3; st.rotation.z = k * .25;
    }
    // 腿掌：前腿直立、後掌前伸（坐姿）；行走時四腿擺動
    const legs = [];
    for (const [lx, lz, front] of [[-.09, .16, 1], [.09, .16, 1], [-.16, -.05, 0], [.16, -.05, 0]]) {
      const leg = new THREE.Group(); leg.position.set(lx, .3, lz); bodyG.add(leg);
      const upper = part(new THREE.CylinderGeometry(.038, .032, .26, 8), coat.main, 0, -.13, 0, leg);
      const paw = part(new THREE.SphereGeometry(.045, 10, 8), coat.patch, 0, -.27, .035, leg);
      paw.scale.set(1, .55, 1.45);
      legs.push({ leg, front: !!front, side: Math.sign(lx) });
    }
    // 尾巴三段曲線：尾根→中段→尾尖，坐姿繞到身側
    const tail = new THREE.Group(); tail.position.set(0, .22, -.3); bodyG.add(tail);
    const tailSegs = [];
    let tailParent = tail;
    for (let k = 0; k < 3; k++) {
      const seg = new THREE.Group();
      if (k > 0) seg.position.set(0, .16, 0);
      tailParent.add(seg);
      const m = part(new THREE.CylinderGeometry(.032 - k * .006, .036 - k * .006, .17, 7), k === 2 ? coat.patch : coat.main, 0, .08, 0, seg);
      if (coat.stripe && k === 1) part(new THREE.CylinderGeometry(.037, .037, .04, 7), coat.stripe, 0, .1, 0, seg);
      tailSegs.push(seg); tailParent = seg;
    }
    group.add(g);
    return { g, bodyG, head, tail, tailSegs, legs, phase: i * 1.4, yaw: g.rotation.y, petTimer: 0, pets: 0, followTimer: 0, walkPhase: 0, moving: 0 };
  });

  // 寄居蟹：南側沙灘 z≈69–70（沙面至 z=73、海面北緣 z=70），橫爬 ±2.6m 不進海。
  const crabs = Array.from({ length: eco ? 3 : 6 }, (_, i) => {
    const g = new THREE.Group();
    const baseX = -25 + i * 10;
    const baseZ = 69 + (i % 2) * 1.2;
    g.position.set(baseX, -.02, baseZ);
    const shell = part(new THREE.ConeGeometry(.22, .38, 8), shellMat, 0, .16, 0, g);
    shell.rotation.x = -Math.PI / 2.3;
    const legs = part(new THREE.BoxGeometry(.32, .08, .2), gingerFur, 0, .05, .08, g);
    group.add(g);
    // 三段逃跑狀態機：roam 散步 → shrink 警戒縮殼 → flee 橫向逃跑 → hide 鑽沙躲藏 → return 回家
    return { g, legs, baseX, baseZ, phase: i * 1.1, state: 'roam', since: 0, fleeDir: 1 };
  });

  // 海豚：南海 z=96/106（海面 y=-.38），週期躍水；eco 只留 1 隻。
  const dolphins = [-18, 22].slice(0, eco ? 1 : 2).map((x, i) => {
    const g = new THREE.Group();
    const body = part(new THREE.CapsuleGeometry(.32, 1.35, 6, 12), dolphinMat, 0, 0, 0, g);
    body.rotation.z = Math.PI / 2; // 長軸轉向 x，配合躍水位移方向
    const belly = part(new THREE.CapsuleGeometry(.26, 1.1, 6, 10), bellyMat, 0, -.1, 0, g);
    belly.rotation.z = Math.PI / 2;
    const fin = part(new THREE.ConeGeometry(.16, .42, 6), dolphinMat, -.1, .38, 0, g);
    fin.rotation.z = -.4;
    const fluke = part(new THREE.ConeGeometry(.3, .5, 6), dolphinMat, -1.05, 0, 0, g);
    fluke.rotation.z = Math.PI / 2; fluke.scale.set(1, 1, .35);
    g.position.set(x, -2, 96 + i * 10);
    g.visible = false;
    group.add(g);
    return { g, baseX: x, phase: i * 3.1 };
  });

  // 嚕貓：愛心粒子（粉紅八面體，上升縮小回收）
  const heartMat = new THREE.MeshStandardMaterial({ color: 0xff6b9d, emissive: 0xff3b7f, emissiveIntensity: 1.3, roughness: .3 });
  const hearts = [];
  function spawnHeart(pos) {
    const h = new THREE.Mesh(new THREE.OctahedronGeometry(.14), heartMat);
    h.position.set(pos.x, pos.y + .85, pos.z);
    h.userData.life = 1.4;
    group.add(h); hearts.push(h);
  }
  // 2.6m 內最近小貓撫摸；回傳是否成功（供 E 鍵互動系統判優先序）
  function petNearestCat(playerPos) {
    if (!playerPos) return false;
    let best = null, bestD = 2.6;
    for (const c of cats) {
      const d = Math.hypot(playerPos.x - c.g.position.x, playerPos.z - c.g.position.z);
      if (d < bestD) { best = c; bestD = d; }
    }
    if (!best) return false;
    best.petTimer = 2.5;
    best.pets++;
    spawnHeart(best.g.position);
    if (best.pets >= 3) { // 熟了之後跟走一小段（互動深度，不改玩法數值）
      best.followTimer = 6;
      onPet?.('🐱 小貓認得你了，決定陪你走一段路～');
    } else onPet?.('🐱 愛琴海小貓舒服地呼嚕嚕，蹭了蹭你的褲腳～');
    return true;
  }
  // 蹲下觀察寄居蟹：不驚擾時探出殼揮鉗，給情報式回饋（沙灘生態對齊 README 海濱帶）。
  function observeNearestCrab(playerPos) {
    if (!playerPos) return false;
    let best = null, bestD = 3.2;
    for (const cr of crabs) {
      const d = Math.hypot(playerPos.x - cr.g.position.x, playerPos.z - cr.g.position.z);
      if (d < bestD) { best = cr; bestD = d; }
    }
    if (!best) return false;
    best.legs.visible = true;
    best.g.position.y = .02;
    best.g.rotation.y = Math.atan2(playerPos.x - best.g.position.x, playerPos.z - best.g.position.z);
    spawnHeart(best.g.position);
    onPet?.('🦀 寄居蟹探出殼揮了揮小鉗子——沃爾普塔白沙灘的原住民，別靠太近嚇牠。');
    return true;
  }

  function update(t, playerPos) {
    const dt = Math.min(.05, Math.max(0, t - (update.lastT ?? t)));
    update.lastT = t;
    for (const c of cats) {
      const swayTail = (amp, speed) => {
        c.tail.rotation.z = Math.sin(t * speed + c.phase) * amp;
        c.tailSegs[1].rotation.z = Math.sin(t * speed + c.phase - .7) * amp * .8;
        c.tailSegs[2].rotation.z = Math.sin(t * speed + c.phase - 1.4) * amp * .9;
      };
      const poseSit = (lean = -.32) => { // 坐姿：軀幹後傾、前腿直、後掌前伸、尾繞身側
        c.bodyG.rotation.x += (lean - c.bodyG.rotation.x) * Math.min(1, dt * 8);
        c.bodyG.position.y += (0 - c.bodyG.position.y) * Math.min(1, dt * 8);
        for (const L of c.legs) L.leg.rotation.x += ((L.front ? .12 : -1.15) - L.leg.rotation.x) * Math.min(1, dt * 8);
        c.tail.rotation.x += (-1.9 - c.tail.rotation.x) * Math.min(1, dt * 8);
        c.tailSegs[1].rotation.x = -.5; c.tailSegs[2].rotation.x = -.35;
      };
      const poseWalk = (speed) => { // 行走：軀幹水平、四腿對角擺動、尾巴上翹
        c.bodyG.rotation.x += (-.06 - c.bodyG.rotation.x) * Math.min(1, dt * 8);
        c.walkPhase += dt * speed * 5.2;
        for (const L of c.legs) {
          const diag = (L.front ? 1 : -1) * L.side;
          L.leg.rotation.x = Math.sin(c.walkPhase + (diag > 0 ? 0 : Math.PI)) * .55;
        }
        c.bodyG.position.y = Math.abs(Math.sin(c.walkPhase)) * .025;
        c.tail.rotation.x += (-.55 - c.tail.rotation.x) * Math.min(1, dt * 8);
        c.tailSegs[1].rotation.x = -.3; c.tailSegs[2].rotation.x = .25;
      };
      if (c.petTimer > 0) { // 開心 2.5s：伸懶腰微彈＋快速搖尾＋抬頭蹭
        c.petTimer -= dt;
        poseSit(-.18);
        c.g.scale.y = 1 + Math.sin(t * 14) * .06;
        c.head.position.y = .62 + Math.sin(t * 10 + c.phase) * .02;
        c.head.rotation.x = -.25;
        swayTail(.5, 13);
        continue;
      }
      c.g.scale.y = 1;
      c.head.rotation.x = 0;
      if (c.followTimer > 0 && playerPos) { // 跟走：保持 1.6m 距離小跑跟隨
        c.followTimer -= dt;
        const fx = playerPos.x - c.g.position.x, fz = playerPos.z - c.g.position.z;
        const fd = Math.hypot(fx, fz);
        let moved = 0;
        if (fd > 1.6) {
          moved = Math.min(fd - 1.6, 2.6 * dt);
          c.g.position.x += fx / fd * moved;
          c.g.position.z += fz / fd * moved;
          c.yaw = Math.atan2(fx, fz); c.g.rotation.y = c.yaw;
        }
        if (moved > 0.001) poseWalk(2.6); else poseSit();
        c.head.position.y = .58;
        swayTail(.42, 9);
        continue;
      }
      const dx = playerPos ? playerPos.x - c.g.position.x : 99;
      const dz = playerPos ? playerPos.z - c.g.position.z : 99;
      const near = dx * dx + dz * dz < 30.25; // 5.5m
      poseSit();
      if (near) {
        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - c.yaw;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        c.yaw += diff * .06; // 平滑轉頭，不瞬轉
        c.g.rotation.y = c.yaw;
        c.head.position.y = .6 + Math.sin(t * 3 + c.phase) * .015; // 抬頭
        swayTail(.4, 8);
      } else {
        c.head.position.y = .58;
        swayTail(.18, 2.2);
      }
    }
    for (const cr of crabs) {
      const dx = playerPos ? playerPos.x - cr.g.position.x : 99;
      const dz = playerPos ? playerPos.z - cr.g.position.z : 99;
      const dist2 = dx * dx + dz * dz;
      const setState = (s) => { cr.state = s; cr.since = t; };
      if (cr.state === 'roam') {
        cr.legs.visible = true;
        cr.g.position.y = -.02;
        cr.g.position.x = cr.baseX + Math.sin(t * .7 + cr.phase) * 2.6;
        cr.g.position.z = cr.baseZ;
        cr.g.rotation.y = Math.cos(t * .7 + cr.phase) > 0 ? Math.PI / 2 : -Math.PI / 2;
        if (dist2 < 12.25) setState('shrink'); // 第一段：3.5m 內警戒縮殼
      } else if (cr.state === 'shrink') {
        cr.legs.visible = false;
        cr.g.position.y = -.06; // 縮進殼、貼沙
        if (dist2 > 20.25) setState('roam'); // 玩家退到 4.5m 外，解除警戒
        else if (dist2 < 4.84 || t - cr.since > .8) { // 第二段：逼近 2.2m 或僵持 .8s 就逃
          cr.fleeDir = dx >= 0 ? -1 : 1; // 往遠離玩家的一側橫跑
          setState('flee');
        }
      } else if (cr.state === 'flee') {
        cr.legs.visible = true;
        cr.g.position.y = -.02 + Math.abs(Math.sin(t * 18 + cr.phase)) * .04; // 快跑小跳
        cr.g.position.x += cr.fleeDir * 3.2 * dt; // 逃跑速度約散步 4 倍
        cr.g.position.z = Math.min(71.5, cr.g.position.z + .8 * dt); // 微往海邊斜逃，不進海（沙至 z=73）
        cr.g.rotation.y = cr.fleeDir > 0 ? Math.PI / 2 : -Math.PI / 2;
        if (t - cr.since > 1.2 || dist2 > 49) setState('hide'); // 第三段：逃 1.2s 或拉開 7m 後鑽沙
      } else if (cr.state === 'hide') {
        cr.legs.visible = false;
        cr.g.position.y = Math.max(-.22, cr.g.position.y - .5 * dt); // 鑽進沙，只剩殼尖
        if (dist2 > 36 && t - cr.since > 1.5) setState('return'); // 玩家離開 6m 才探頭
      } else { // return：爬回原活動區
        cr.legs.visible = true;
        cr.g.position.y = Math.min(-.02, cr.g.position.y + .5 * dt);
        const hx = cr.baseX - cr.g.position.x, hz = cr.baseZ - cr.g.position.z;
        const hd = Math.hypot(hx, hz);
        if (hd < .3) setState('roam');
        else {
          cr.g.position.x += hx / hd * 1.2 * dt;
          cr.g.position.z += hz / hd * 1.2 * dt;
          cr.g.rotation.y = Math.atan2(hx, hz);
        }
        if (dist2 < 12.25) setState('shrink'); // 回家途中再被逼近，重新警戒
      }
    }
    for (let i = hearts.length - 1; i >= 0; i--) {
      const h = hearts[i];
      h.userData.life -= dt;
      h.position.y += dt * .75;
      h.rotation.y += dt * 4;
      h.scale.setScalar(Math.max(.01, h.userData.life / 1.4));
      if (h.userData.life <= 0) { group.remove(h); hearts.splice(i, 1); }
    }
    for (const d of dolphins) {
      const cycle = (t + d.phase) % 6;
      if (cycle < 1.8) {
        const p = cycle / 1.8;
        d.g.visible = true;
        d.g.position.y = Math.sin(p * Math.PI) * 3.2 - .9; // 海面 y=-.38，躍高約 2.3m 出水
        d.g.position.x = d.baseX + (p - .5) * 9;
        d.g.rotation.z = (.5 - p) * 1.1;
      } else d.g.visible = false;
    }
  }

  return { group, update, petNearestCat, get catPositions() { return cats.map(c => ({ x: c.g.position.x, z: c.g.position.z })); }, get crabPositions() { return crabs.map(c => ({ x: c.g.position.x, z: c.g.position.z })); }, observeNearestCrab, counts: { cats: cats.length, crabs: crabs.length, dolphins: dolphins.length } };
}
