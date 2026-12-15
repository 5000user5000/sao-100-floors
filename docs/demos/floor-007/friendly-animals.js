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

  function part(geo, mat, x, y, z, parent) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  // 小貓落點對齊現況：木棧道 z=62 頂面 y≈.41、南廣場石地 y=.02（避開 x=0 步道與出生點）。
  const catSpots = [[-12, .41, 61], [14, .41, 61.5], [-6, .02, 46], [8, .02, 47]];
  const cats = catSpots.slice(0, eco ? 2 : 4).map(([x, y, z], i) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = i * 1.7;
    const mat = i % 2 === 0 ? whiteFur : gingerFur;
    const body = part(new THREE.SphereGeometry(.28, 12, 10), mat, 0, .22, 0, g);
    body.scale.set(.85, .75, 1.3);
    const head = part(new THREE.SphereGeometry(.19, 12, 10), mat, 0, .42, .28, g);
    for (const sx of [-.09, .09]) part(new THREE.ConeGeometry(.06, .14, 4), mat, sx, .58, .28, g);
    const tailGeo = new THREE.CylinderGeometry(.03, .04, .42, 6);
    tailGeo.translate(0, .21, 0); // 樞軸移到尾根，搖尾不穿身
    const tail = part(tailGeo, mat, 0, .3, -.34, g);
    tail.rotation.x = -.7;
    group.add(g);
    return { g, head, tail, phase: i * 1.4, yaw: g.rotation.y, petTimer: 0, pets: 0, followTimer: 0 };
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
      if (c.petTimer > 0) { // 開心 2.5s：伸懶腰微彈＋快速搖尾＋抬頭蹭
        c.petTimer -= dt;
        c.g.scale.y = 1 + Math.sin(t * 14) * .08;
        c.head.position.y = .48 + Math.sin(t * 10 + c.phase) * .02;
        c.tail.rotation.z = Math.sin(t * 16 + c.phase) * .55;
        continue;
      }
      c.g.scale.y = 1;
      if (c.followTimer > 0 && playerPos) { // 跟走：保持 1.6m 距離小跑跟隨
        c.followTimer -= dt;
        const fx = playerPos.x - c.g.position.x, fz = playerPos.z - c.g.position.z;
        const fd = Math.hypot(fx, fz);
        if (fd > 1.6) {
          c.g.position.x += fx / fd * Math.min(fd - 1.6, 2.6 * dt);
          c.g.position.z += fz / fd * Math.min(fd - 1.6, 2.6 * dt);
          c.yaw = Math.atan2(fx, fz); c.g.rotation.y = c.yaw;
        }
        c.tail.rotation.z = Math.sin(t * 11 + c.phase) * .5;
        continue;
      }
      const dx = playerPos ? playerPos.x - c.g.position.x : 99;
      const dz = playerPos ? playerPos.z - c.g.position.z : 99;
      const near = dx * dx + dz * dz < 30.25; // 5.5m
      if (near) {
        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - c.yaw;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        c.yaw += diff * .06; // 平滑轉頭，不瞬轉
        c.g.rotation.y = c.yaw;
        c.head.position.y = .46 + Math.sin(t * 3 + c.phase) * .015; // 抬頭
        c.tail.rotation.z = Math.sin(t * 9 + c.phase) * .45;
      } else {
        c.head.position.y = .42;
        c.tail.rotation.z = Math.sin(t * 2.2 + c.phase) * .2;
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

  return { group, update, petNearestCat, catPositions: cats.map(c => ({ x: c.g.position.x, z: c.g.position.z })), crabPositions: crabs.map(c => ({ x: c.g.position.x, z: c.g.position.z })), observeNearestCrab, counts: { cats: cats.length, crabs: crabs.length, dolphins: dolphins.length } };
}
