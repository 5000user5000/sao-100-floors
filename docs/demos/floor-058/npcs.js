// Upgraded multi-part humanoid characters (Player + Dominic + Victor + Kael), cute seated calico cat, and high-contrast nameplates
function makeNameplateSprite(T, title, subtitle) {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 160;
  const ctx = c.getContext('2d');

  ctx.fillStyle = 'rgba(10, 15, 22, 0.90)';
  ctx.fillRect(14, 14, 740, 132);
  ctx.strokeStyle = '#d4b375';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 740, 132);
  ctx.fillStyle = '#4ca3dd';
  ctx.fillRect(14, 14, 10, 132);

  ctx.fillStyle = '#f5f1e8';
  ctx.font = 'bold 38px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 388, 60, 700);

  ctx.fillStyle = '#7ec8f2';
  ctx.font = '600 24px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
  ctx.fillText(subtitle, 388, 112, 700);

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new T.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
  const sp = new T.Sprite(mat);
  sp.scale.set(3.25, 0.68, 1);
  sp.position.y = 2.52;
  sp.renderOrder = 999;
  return sp;
}

function buildHumanoid(T, { coatColor, shirtColor = 0xebe7df, hairColor = 0x1b2028, accentColor = 0xc9a96e, cloak = false, sword = false, prop = 'none' }) {
  const root = new T.Group();
  const coatMat = new T.MeshStandardMaterial({ color: coatColor, roughness: 0.72 });
  const lapelMat = new T.MeshStandardMaterial({ color: coatColor, roughness: 0.64 });
  const shirtMat = new T.MeshStandardMaterial({ color: shirtColor, roughness: 0.78 });
  const skinMat = new T.MeshStandardMaterial({ color: 0xe9cfbc, roughness: 0.58 });
  const hairMat = new T.MeshStandardMaterial({ color: hairColor, roughness: 0.62 });
  const bootMat = new T.MeshStandardMaterial({ color: 0x222024, roughness: 0.62 });
  const leatherMat = new T.MeshStandardMaterial({ color: 0x4b3222, roughness: 0.78 });
  const brassMat = new T.MeshStandardMaterial({ color: accentColor, metalness: 0.78, roughness: 0.24 });

  // Articulated legs & boots
  const legL = new T.Group();
  legL.position.set(-0.12, 0.78, 0);
  const legLM = new T.Mesh(new T.CylinderGeometry(0.082, 0.068, 0.76, 12), bootMat);
  legLM.position.y = -0.38;
  legLM.castShadow = true;
  const footL = new T.Mesh(new T.BoxGeometry(0.11, 0.08, 0.20), bootMat);
  footL.position.set(0, -0.74, 0.04);
  legL.add(legLM, footL);

  const legR = new T.Group();
  legR.position.set(0.12, 0.78, 0);
  const legRM = new T.Mesh(new T.CylinderGeometry(0.082, 0.068, 0.76, 12), bootMat);
  legRM.position.y = -0.38;
  legRM.castShadow = true;
  const footR = new T.Mesh(new T.BoxGeometry(0.11, 0.08, 0.20), bootMat);
  footR.position.set(0, -0.74, 0.04);
  legR.add(legRM, footR);

  // Layered torso + linen shirt front + leather utility belt + coat tails
  const torso = new T.Mesh(new T.CylinderGeometry(0.205, 0.235, 0.62, 14), coatMat);
  torso.position.y = 1.10;
  torso.castShadow = true;

  const shirtFront = new T.Mesh(new T.BoxGeometry(0.14, 0.44, 0.06), shirtMat);
  shirtFront.position.set(0, 1.18, 0.19);

  const belt = new T.Mesh(new T.CylinderGeometry(0.238, 0.238, 0.09, 14), leatherMat);
  belt.position.y = 0.86;
  const buckle = new T.Mesh(new T.BoxGeometry(0.08, 0.08, 0.04), brassMat);
  buckle.position.set(0, 0.86, 0.23);

  const collar = new T.Mesh(new T.CylinderGeometry(0.16, 0.21, 0.12, 14), lapelMat);
  collar.position.y = 1.40;

  const coatTail = new T.Mesh(new T.CylinderGeometry(0.24, 0.35, 0.56, 14, 1, true), coatMat);
  coatTail.position.y = 0.62;

  // Shoulders
  const shL = new T.Mesh(new T.SphereGeometry(0.095, 10, 8), coatMat);
  shL.position.set(-0.24, 1.35, 0);
  const shR = new T.Mesh(new T.SphereGeometry(0.095, 10, 8), coatMat);
  shR.position.set(0.24, 1.35, 0);

  // Head + layered hair volume
  const head = new T.Mesh(new T.SphereGeometry(0.148, 16, 14), skinMat);
  head.position.y = 1.60;
  head.castShadow = true;
  const hairTop = new T.Mesh(new T.SphereGeometry(0.162, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.64), hairMat);
  hairTop.position.set(0, 1.62, -0.015);
  const hairBack = new T.Mesh(new T.SphereGeometry(0.145, 12, 10), hairMat);
  hairBack.position.set(0, 1.56, -0.06);

  // Arms + cuffs + hands
  const armL = new T.Group();
  armL.position.set(-0.26, 1.34, 0);
  const armLM = new T.Mesh(new T.CylinderGeometry(0.062, 0.052, 0.52, 10), coatMat);
  armLM.position.y = -0.26;
  armLM.castShadow = true;
  const handL = new T.Mesh(new T.SphereGeometry(0.048, 8, 8), skinMat);
  handL.position.y = -0.54;
  armL.add(armLM, handL);

  const armR = new T.Group();
  armR.position.set(0.26, 1.34, 0);
  const armRM = new T.Mesh(new T.CylinderGeometry(0.062, 0.052, 0.52, 10), coatMat);
  armRM.position.y = -0.26;
  armRM.castShadow = true;
  const handR = new T.Mesh(new T.SphereGeometry(0.048, 8, 8), skinMat);
  handR.position.y = -0.54;
  armR.add(armRM, handR);

  if (cloak) {
    const cape = new T.Mesh(new T.CylinderGeometry(0.22, 0.44, 1.08, 12, 1, true, Math.PI * 0.55, Math.PI * 0.9), coatMat);
    cape.position.set(0, 0.92, -0.06);
    root.add(cape);
  }
  if (sword) {
    const scabbard = new T.Mesh(new T.BoxGeometry(0.06, 1.05, 0.04), new T.MeshStandardMaterial({ color: 0x1a4b84, metalness: 0.6, roughness: 0.3 }));
    scabbard.position.set(-0.08, 1.02, -0.24);
    scabbard.rotation.z = -0.45;
    root.add(scabbard);
  }
  if (prop === 'tuningFork') {
    // Detailed U-shaped brass tuning fork + clipboard in left hand
    const stem = new T.Mesh(new T.CylinderGeometry(0.015, 0.015, 0.14, 8), brassMat);
    stem.position.set(0, -0.56, 0.08);
    const prongL = new T.Mesh(new T.BoxGeometry(0.018, 0.22, 0.018), brassMat);
    prongL.position.set(-0.032, -0.42, 0.08);
    const prongR = new T.Mesh(new T.BoxGeometry(0.018, 0.22, 0.018), brassMat);
    prongR.position.set(0.032, -0.42, 0.08);
    armR.add(stem, prongL, prongR);

    const board = new T.Mesh(new T.BoxGeometry(0.24, 0.32, 0.025), leatherMat);
    board.position.set(0.02, -0.46, 0.12);
    board.rotation.x = -0.6;
    armL.add(board);
  } else if (prop === 'gavel') {
    const handle = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 0.28, 8), leatherMat);
    handle.position.set(0, -0.54, 0.08);
    const headG = new T.Mesh(new T.CylinderGeometry(0.048, 0.048, 0.18, 10), brassMat);
    headG.rotation.z = Math.PI / 2;
    headG.position.set(0, -0.44, 0.12);
    armR.add(handle, headG);
  } else if (prop === 'spyglass') {
    const scope = new T.Mesh(new T.CylinderGeometry(0.038, 0.056, 0.38, 10), brassMat);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(-0.18, 1.44, 0.14);
    root.add(scope);
  }

  root.add(legL, legR, torso, shirtFront, belt, buckle, collar, coatTail, shL, shR, head, hairTop, hairBack, armL, armR);
  return { root, legL, legR, armL, armR };
}

// Well-proportioned seated calico cat with pink inner ears, expressive face, paws, haunches, scarf & curved swaying tail
function buildSeatedCalicoCat(T) {
  const cat = new T.Group();
  const creamMat = new T.MeshStandardMaterial({ color: 0xf0e9dd, roughness: 0.85 });
  const gingerMat = new T.MeshStandardMaterial({ color: 0xc97b3b, roughness: 0.85 });
  const darkMat = new T.MeshStandardMaterial({ color: 0x2a2625, roughness: 0.82 });
  const pinkMat = new T.MeshStandardMaterial({ color: 0xe3a6ae, roughness: 0.72 });
  const eyeMat = new T.MeshBasicMaterial({ color: 0x1a261f });
  const scarfMat = new T.MeshStandardMaterial({ color: 0x1a4b84, roughness: 0.72 });

  // Breathing body group (seated upright, grounded flush at y = 0)
  const bodyGroup = new T.Group();
  const belly = new T.Mesh(new T.SphereGeometry(0.145, 16, 12), creamMat);
  belly.scale.set(0.95, 1.18, 1.05);
  belly.position.set(0, 0.16, -0.02);
  belly.castShadow = true;
  bodyGroup.add(belly);

  // Calico patch on back
  const patch = new T.Mesh(new T.SphereGeometry(0.105, 12, 10), gingerMat);
  patch.position.set(0.04, 0.21, -0.08);
  bodyGroup.add(patch);

  // Bent hind haunches resting flush on ground
  for (const sx of [-1, 1]) {
    const haunch = new T.Mesh(new T.SphereGeometry(0.085, 12, 10), sx > 0 ? darkMat : creamMat);
    haunch.scale.set(0.9, 0.82, 1.25);
    haunch.position.set(sx * 0.09, 0.072, -0.05);
    bodyGroup.add(haunch);
  }

  // Front legs & paws grounded at y = 0
  for (const sx of [-1, 1]) {
    const pawLeg = new T.Mesh(new T.CylinderGeometry(0.036, 0.032, 0.19, 10), creamMat);
    pawLeg.position.set(sx * 0.058, 0.10, 0.095);
    const paw = new T.Mesh(new T.SphereGeometry(0.038, 10, 8), creamMat);
    paw.scale.set(1.0, 0.58, 1.3);
    paw.position.set(sx * 0.058, 0.022, 0.125);
    bodyGroup.add(pawLeg, paw);
  }

  // Blue scarf collar
  const scarf = new T.Mesh(new T.TorusGeometry(0.092, 0.026, 8, 18), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.set(0, 0.295, 0.035);
  const knot = new T.Mesh(new T.BoxGeometry(0.04, 0.09, 0.03), scarfMat);
  knot.position.set(0.05, 0.24, 0.115);
  knot.rotation.z = -0.35;
  bodyGroup.add(scarf, knot);

  // Round head + calico forehead patch + ears with pink inner triangles + eyes & pink nose
  const headGroup = new T.Group();
  headGroup.position.set(0, 0.375, 0.045);
  const head = new T.Mesh(new T.SphereGeometry(0.112, 16, 14), creamMat);
  head.scale.set(1.08, 0.96, 1.0);
  head.castShadow = true;
  headGroup.add(head);

  const fPatch = new T.Mesh(new T.SphereGeometry(0.058, 10, 8), gingerMat);
  fPatch.position.set(-0.045, 0.06, 0.055);
  headGroup.add(fPatch);

  for (const sx of [-1, 1]) {
    const ear = new T.Mesh(new T.ConeGeometry(0.046, 0.092, 4), sx < 0 ? gingerMat : darkMat);
    ear.position.set(sx * 0.072, 0.108, 0.0);
    ear.rotation.set(0.08, Math.PI / 4, -sx * 0.24);
    const inner = new T.Mesh(new T.ConeGeometry(0.026, 0.058, 4), pinkMat);
    inner.position.set(sx * 0.072, 0.102, 0.022);
    inner.rotation.set(0.08, Math.PI / 4, -sx * 0.24);
    headGroup.add(ear, inner);

    // Eyes
    const eye = new T.Mesh(new T.SphereGeometry(0.015, 8, 8), eyeMat);
    eye.position.set(sx * 0.042, 0.014, 0.102);
    headGroup.add(eye);
  }
  const nose = new T.Mesh(new T.SphereGeometry(0.012, 8, 8), pinkMat);
  nose.scale.set(1.2, 0.85, 0.8);
  nose.position.set(0, -0.016, 0.11);
  headGroup.add(nose);
  bodyGroup.add(headGroup);

  // Curved swaying long tail
  const tailPivot = new T.Group();
  tailPivot.position.set(0, 0.05, -0.14);
  const seg1 = new T.Mesh(new T.CylinderGeometry(0.024, 0.028, 0.16, 8), darkMat);
  seg1.position.set(0, 0.04, -0.06);
  seg1.rotation.x = -1.1;
  const seg2 = new T.Mesh(new T.CylinderGeometry(0.02, 0.024, 0.18, 8), gingerMat);
  seg2.position.set(0.02, 0.14, -0.12);
  seg2.rotation.x = -0.35;
  const tip = new T.Mesh(new T.SphereGeometry(0.022, 8, 8), creamMat);
  tip.position.set(0.03, 0.22, -0.15);
  tailPivot.add(seg1, seg2, tip);

  cat.add(bodyGroup, tailPivot);
  return { cat, bodyGroup, headGroup, tailPivot };
}

export function createPlayerAvatar(T, scene) {
  const rig = buildHumanoid(T, {
    coatColor: 0x1c2430,
    shirtColor: 0xd8dce2,
    hairColor: 0x16181e,
    cloak: true,
    sword: true,
  });
  rig.root.visible = false;
  scene.add(rig.root);

  return {
    setVisible(v) {
      rig.root.visible = v;
    },
    update(t, pos, yaw, speedMag) {
      rig.root.position.set(pos.x, pos.y - 1.58, pos.z);
      rig.root.rotation.y = yaw + Math.PI;
      const stride = Math.min(1, speedMag / 5.4);
      const swing = Math.sin(t * 9.5) * 0.55 * stride;
      rig.legL.rotation.x = swing;
      rig.legR.rotation.x = -swing;
      rig.armL.rotation.x = -swing * 0.7;
      rig.armR.rotation.x = swing * 0.7;
    },
  };
}

export function createFloor058NPCs(T, scene) {
  const npcDefs = [
    {
      id: 'dominic',
      name: '鐘樓調音師・Dominic',
      role: '北側拓片石桌旁 / 聲學調音師',
      pos: new T.Vector3(10.2, 1.2, -19.2), // Safely >3.5m away from brazier (13.8, -22.8)!
      coatColor: 0x1b365d,
      prop: 'tuningFork',
      hasCat: true,
      dialog: [
        '「你聽——每隔十五秒，鐘樓就會傳來一記卡在 11:58 的失調減五度雜音。這座聖殿當年因為排水閥門崩塌才被迫漲潮起霧。」',
        '「要重新校準閥門【步驟 3】，得先拿到東側拍賣行的《潮汐調律信物》，再去西側斷崖燈塔轉動光束鎖定湖心。至於拍賣行後頭紅名公會有沒有暗中交易？我整天待在石階測音叉，那種內幕我可不清楚。」',
      ].join('<br/><br/>'),
    },
    {
      id: 'victor',
      name: '維克多・洛朗',
      role: '東側拍賣行 / 首席拍賣官',
      pos: new T.Vector3(24.5, 0.5, 5.5), // Grounded cleanly on Auction Hall plinth (y=0.5m)
      coatColor: 0x1e2c3d,
      hairColor: 0x5c4b3c,
      prop: 'gavel',
      hasCat: false,
      dialog: [
        '「諸位，彩繪玻璃圓頂之下唯有契約具備效力——踏出驅霧火盆與拱門之後，便是各位各自的命運了。」',
        '「你要找的《潮汐調律信物》【步驟 1】就放在大廳東側封存室屏風後方；至於紅名在白石長橋哪裡埋伏、或是鐘樓閥門齒輪怎麼修，中立商會從不過問。」',
      ].join('<br/><br/>'),
    },
    {
      id: 'kael',
      name: '「灰隼」凱爾',
      role: '西礁柱廊哨站 (⚠️熱點A) / 情報販子',
      pos: new T.Vector3(-26.5, 0.0, 4.0),
      coatColor: 0x9aa3ab,
      hairColor: 0x2c3038,
      cloak: true,
      prop: 'spyglass',
      hasCat: false,
      dialog: [
        '「……距離下一次反潮起霧不遠了。這座西礁哨站柱廊死角多（⚠️ 熱點 A），紅名最喜歡躲在石柱後面等過路人。」',
        '「往南過橋到外緣斷崖燈塔（⚠️ 熱點 C）轉動光束鎖定湖心【步驟 2】時千萬留心高台堵截。至於維克多拍賣行封存室裡還收著什麼、或是鐘樓的聲學維修工法，那些我一概不知。」',
      ].join('<br/><br/>'),
    },
  ];

  const npcs = [];
  for (const def of npcDefs) {
    const rig = buildHumanoid(T, def);
    rig.root.position.copy(def.pos);
    rig.root.add(makeNameplateSprite(T, def.name, def.role));

    let catRig = null;
    if (def.hasCat) {
      catRig = buildSeatedCalicoCat(T);
      catRig.cat.position.set(0.82, 0, 0.42);
      catRig.cat.rotation.y = -0.35;
      rig.root.add(catRig.cat);
    }

    scene.add(rig.root);
    npcs.push({ ...def, rig, catRig });
  }

  return {
    findNearest(playerPos, maxDist = 4.2) {
      let best = null;
      let bestD = maxDist;
      for (const n of npcs) {
        const d = Math.hypot(playerPos.x - n.pos.x, playerPos.z - n.pos.z);
        if (d < bestD) {
          bestD = d;
          best = n;
        }
      }
      return best;
    },
    update(t, playerPos) {
      for (const n of npcs) {
        const dx = playerPos.x - n.pos.x;
        const dz = playerPos.z - n.pos.z;
        if (dx * dx + dz * dz < 81) {
          n.rig.root.rotation.y = Math.atan2(dx, dz);
        }
        n.rig.armR.rotation.x = Math.sin(t * 1.6 + n.pos.x) * 0.06;
        if (n.catRig) {
          n.catRig.bodyGroup.scale.y = 1.0 + Math.sin(t * 2.4) * 0.025;
          n.catRig.tailPivot.rotation.z = Math.sin(t * 3.1) * 0.34;
          n.catRig.headGroup.rotation.y = Math.sin(t * 0.9) * 0.16;
        }
      }
    },
  };
}
