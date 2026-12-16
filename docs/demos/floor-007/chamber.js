// 地下密室模組（自 index.html 重構抽出）：場景建置＋三幕劇情狀態機。
// 封蠟帳本取得點簡化註記：規格（items.yaml／quest-mediation-and-cage）為停賽舊場地下二層取得，Demo 壓縮為地表暗門進地下密室核對封蠟與外頁編碼，不拆封（openable: false），邏輯無衝突。
// 三幕：第一幕「潛入」發現暗門 → 第二幕「黑幕」查染色桶 → 第三幕「查扣」讀封蠟帳本後開籌碼箱。
// 純程序化幾何，零新增資產；劇情狀態機為純邏輯，可獨立測試。

export const CHAMBER_VIEW = { pos: [0, -12, -33.5], target: [0, -14.2, -41], label: '地下密室：染色桶與封蠟帳本' };

export function buildChamber(THREE, mat, tex, mesh, scene) {
  const chamber = new THREE.Group();
  chamber.position.set(0, -14, -40);
  chamber.visible = false;
  scene.add(chamber);
  const vaultMat = {
    dyePurple: new THREE.MeshStandardMaterial({ color: 0xa832ff, emissive: 0x7b1fa2, emissiveIntensity: 1.8, roughness: .2 }),
    dyeRed: new THREE.MeshStandardMaterial({ color: 0xd93829, emissive: 0x9e1b1b, emissiveIntensity: 1.5, roughness: .25 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xff9f1c, emissiveIntensity: .28, roughness: .3, metalness: .8 }),
    ledger: new THREE.MeshStandardMaterial({ color: 0xf5e6c8, emissive: 0xffb74d, emissiveIntensity: .35, roughness: .8 })
  };
  let chamberTorch = null;
  let chamberDyeLight = null;
  let chipBox = null;
  let chipBoxLid = null;
  let spiceCrate = null;
  let ledger = null;
  let gem = null;
  const dyeBarrels = [];
  let decor = [];
  {
    const room = mesh(new THREE.BoxGeometry(26, 9, 20),
      new THREE.MeshStandardMaterial({ map: tex.stone, color: 0x8a7a5f, roughness: 1, side: THREE.BackSide }), 0, 0, 0, chamber);
    room.castShadow = false;
    for (const sx of [-9, 9]) for (const sz of [-6, 6])
      mesh(new THREE.CylinderGeometry(.7, .9, 9, 10), mat.stone, sx, 0, sz, chamber);

    // 封蠟帳本台：帳本、紅封蠟與原有金色寶箱保留。
    mesh(new THREE.BoxGeometry(4.4, 1.1, 2), mat.iron, 0, -3.9, -5, chamber);
    ledger = mesh(new THREE.BoxGeometry(2.6, .28, 1.7), vaultMat.ledger, 0, -3.2, -5, chamber);
    ledger.name = 'sealedLedger';
    mesh(new THREE.CylinderGeometry(.22, .22, .08, 12), vaultMat.dyeRed, .62, -3.02, -4.72, chamber);
    decor.push(mesh(new THREE.BoxGeometry(2.2, 1.3, 1.5), mat.gold, -5.5, -3.8, -4, chamber));
    gem = mesh(new THREE.OctahedronGeometry(1.15), new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xff9f1c, emissiveIntensity: 1.6, roughness: .3 }), 5.5, -2.4, -4, chamber);
    gem.name = 'chamberGem';

    // 3 個怪物染色劑大桶：紫／赭紅發光液面，對應地下廄舍黑幕。
    [[-8.2, -6.8, vaultMat.dyePurple], [-5.9, -7.3, vaultMat.dyeRed], [-7.1, -4.9, vaultMat.dyePurple]].forEach(([vx, vz, dyeMat]) => {
      dyeBarrels.push(mesh(new THREE.CylinderGeometry(.95, 1.05, 1.8, 14), mat.iron, vx, -3.6, vz, chamber));
      dyeBarrels.push(mesh(new THREE.CylinderGeometry(.84, .84, .1, 14), dyeMat, vx, -2.68, vz, chamber));
      mesh(new THREE.TorusGeometry(.98, .07, 8, 24), mat.gold, vx, -3.05, vz, chamber).rotation.x = Math.PI / 2;
    });

    // 2 座地下怪物鐵籠：直欄、上下框與側欄，放在右側牆邊。
    [-5.8, .2].forEach((cz) => {
      for (let bar = -2; bar <= 2; bar++)
        mesh(new THREE.CylinderGeometry(.06, .06, 3.6, 6), mat.iron, 8.1, -2.7, cz + bar * .55, chamber);
      mesh(new THREE.BoxGeometry(3.2, .18, 3), mat.iron, 9.65, -.85, cz, chamber);
      mesh(new THREE.BoxGeometry(3.2, .18, 3), mat.iron, 9.65, -4.42, cz, chamber);
      for (const side of [-1.35, 1.35])
        mesh(new THREE.BoxGeometry(3.2, .12, .12), mat.iron, 9.65, -2.65, cz + side, chamber);
    });

    // 金庫籌碼箱堆：中央一箱可點擊領取 +300 VC（每輪一次），旁邊兩箱作金庫陳列。
    const decorBoxes = decor;
    [[-4.8, 4.8], [-3.3, 5.5]].forEach(([gx, gz]) => {
      decorBoxes.push(mesh(new THREE.BoxGeometry(1.35, .9, 1.05), vaultMat.gold, gx, -4.02, gz, chamber));
      decorBoxes.push(mesh(new THREE.BoxGeometry(1.45, .16, 1.15), mat.iron, gx, -3.52, gz, chamber));
    });
    chipBox = mesh(new THREE.BoxGeometry(1.8, 1.05, 1.35), vaultMat.gold.clone(), -1.2, -3.95, 4.7, chamber);
    chipBox.name = 'vaultChipBox';
    chipBoxLid = mesh(new THREE.BoxGeometry(1.95, .2, 1.5), mat.iron, -1.2, -3.36, 4.7, chamber);
    chipBoxLid.name = 'vaultChipBoxLid';
    mesh(new THREE.TorusGeometry(.42, .07, 8, 24), mat.gold, -1.2, -3.2, 4.7, chamber).rotation.x = Math.PI / 2;
    // 香料箱查封條：與籌碼箱並排，位置避開右側鐵籠與寶石（外部建議座標會撞籠）。
    spiceCrate = mesh(new THREE.BoxGeometry(1.55, 1.0, 1.2),
      new THREE.MeshStandardMaterial({ color: 0xb85d28, emissive: 0x6b2808, emissiveIntensity: .32, roughness: .72 }),
      1.25, -3.95, 4.7, chamber);
    spiceCrate.name = 'spiceCrate';
    mesh(new THREE.BoxGeometry(1.65, .16, 1.3), mat.iron, 1.25, -3.38, 4.7, chamber);
    mesh(new THREE.BoxGeometry(.9, .34, .04), vaultMat.ledger, 1.25, -3.85, 5.32, chamber); // 商隊封條牌（來源樓層與日期，規格未指定樓層號）

    chamberTorch = new THREE.PointLight(0xff9436, 60, 34, 1.6);
    chamberTorch.position.set(0, 2.5, 0);
    chamberDyeLight = new THREE.PointLight(0xb24dff, 24, 18, 1.8);
    chamberDyeLight.position.set(-7, -1.7, -6);
    chamber.add(chamberTorch, chamberDyeLight);
  }
  const hatch = mesh(new THREE.CylinderGeometry(1.5, 1.5, .22, 24), mat.iron, -6.8, .12, -39.5);
  const hatchRing = mesh(new THREE.TorusGeometry(1.5, .09, 8, 32), mat.gold, -6.8, .26, -39.5);
  hatchRing.rotation.x = Math.PI / 2;
  // 地表紫色發光礦石暗記：與金環暗門同為入口，方便手機點擊。
  const secretCrystal = mesh(new THREE.OctahedronGeometry(.85), vaultMat.dyePurple, 5.5, 2.6, -43.5);
  secretCrystal.name = 'secretCrystal';
  return {
    group: chamber, hatch, hatchRing, secretCrystal, chipBox, chipBoxLid, spiceCrate, dyeBarrels, ledger, decor,
    update(t, claimed) {
      hatchRing.scale.setScalar(1 + Math.sin(t * 2.4) * .06);
      secretCrystal.rotation.y = t * 1.6;
      secretCrystal.position.y = 2.6 + Math.sin(t * 3) * .25;
      if (!chamber.visible) return;
      if (gem) { gem.rotation.y = t * .9; gem.position.y = -2.4 + Math.sin(t * 1.8) * .18; }
      if (chamberTorch) chamberTorch.intensity = 56 + Math.sin(t * 10) * 7;
      if (chamberDyeLight) chamberDyeLight.intensity = 22 + Math.sin(t * 2.6) * 5;
      if (!claimed) {
        if (chipBox) chipBox.material.emissiveIntensity = .34 + Math.sin(t * 3.2) * .14;
        if (spiceCrate) spiceCrate.material.emissiveIntensity = .3 + Math.sin(t * 3.2 + 1.4) * .12;
      }
    }
  };
}

// 三幕劇情狀態機：act 0 未入 → 1 潛入 → 2 黑幕 → 3 查扣 → 4 完結。
export function createChamberStory() {
  let act = 0;
  let heatResist = false;
  let choice = null; // 'chips'（香料只查封條，依規格不私自交易）
  const hints = {
    1: '第一幕・潛入：點左側發光染色桶，查地下廄舍的黑幕',
    2: '第二幕・黑幕：染色劑證據確鑿，核對封蠟與外頁編碼（不拆封）',
    3: '第三幕・查扣：點金色籌碼箱查扣 +300 VC（provisional）；香料箱只查封條，不私自交易',
    4: '三幕完結：抉擇已生效（Esc 返回地表）'
  };
  return {
    get act() { return act; },
    get heatResist() { return heatResist; },
    get choice() { return choice; },
    enter() {
      if (act === 0) act = 1;
      return hints[act];
    },
    inspectDye() {
      if (act === 1) { act = 2; return '🕵️ 染色桶裡是怪物染色劑——鬣犬的毛色是染的！' + hints[2]; }
      return hints[act] || hints[1];
    },
    inspectLedger() {
      if (act === 2) { act = 3; return '📜 封蠟完整，外頁只有編號與日期；內容不可拆封（openable: false），只能原封護送至轉移門。' + hints[3]; }
      if (act === 1) return '帳本封著蠟，先查染色桶再來對帳';
      return hints[act] || hints[1];
    },
    inspectSpice() {
      // 規格：封蠟帳本護送至轉移門、香料由商隊運入料理攤；此處只查封條，不自創交易。
      return { ok: false, message: '📦 貨箱封條標有來源樓層與日期，耐熱香料屬商隊貨，只查封條、不私自取用。' };
    },
    claim() {
      if (act === 3) { act = 4; choice = 'chips'; return { ok: true, message: '🎁 黑幕曝光！查扣籌碼 +300 VC 已入帳' }; }
      if (act === 4) return { ok: false, message: '籌碼箱已領取：+300 VC 只限一次' };
      return { ok: false, message: '籌碼箱鎖著：' + (hints[act] || hints[1]) };
    }
  };
}
