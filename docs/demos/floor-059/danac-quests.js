/**
 * SAO 100 Floors — Floor 059: 3D Quest State Machine & Interactive World Props
 * Complies with Aincrad Gold Standard Iron Law 7 (Living World & 3D Quest Loop):
 * - 3 full spatial quests with real 3D physical props, meaningful choices, and
 *   permanent 3D scene mutations backed by world_flags (persisted in localStorage).
 */

import * as THREE from 'three';

const STORAGE_KEY = 'sao_f059_world_flags_v2';

export function createDanacQuestSystem(scene, pbr, walkHeight, onStateChanged) {
  let flags = {};
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) flags = JSON.parse(saved) || {};
  } catch { /* ignore storage restrictions */ }

  function saveFlags() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(flags)); } catch {}
    if (onStateChanged) onStateChanged(flags);
  }

  function setFlag(key, val = true) {
    flags[key] = val;
    saveFlags();
    syncWorldProps();
  }

  function resetFlags() {
    flags = {};
    saveFlags();
    syncWorldProps();
  }

  // =========================================================================
  // 1. 3D INTERACTIVE QUEST PROPS & PERMANENT WORLD MUTATION OBJECTS
  // =========================================================================
  const propsGroup = new THREE.Group();
  scene.add(propsGroup);

  // --- Q1 Prop A: Windmill #3 Coldsteel Brake Lever (-24.2, -33.2) ---
  const leverBase = new THREE.Group();
  leverBase.position.set(-24.2, walkHeight(-24.2, -33.2), -33.2);
  const leverBox = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.75, 0.7), pbr.matColdsteel);
  leverBox.position.y = 0.38;
  leverBox.castShadow = true;
  const leverPivot = new THREE.Group();
  leverPivot.position.set(0, 0.65, 0);
  const leverArm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.35, 8), pbr.matGold);
  leverArm.position.y = 0.68;
  const leverKnob = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xe04f3e, emissive: 0x7a1c12, emissiveIntensity: 0.8 })
  );
  leverKnob.position.y = 1.36;
  leverPivot.add(leverArm, leverKnob);
  leverBase.add(leverBox, leverPivot);
  propsGroup.add(leverBase);

  // --- Q1 Visual Mutation: Windmill #3 Metallic Friction Sparks (active before repair) ---
  const SPARK_COUNT = 55;
  const spGeo = new THREE.BufferGeometry();
  const spArr = new Float32Array(SPARK_COUNT * 3);
  const spMeta = [];
  for (let i = 0; i < SPARK_COUNT; i++) {
    spMeta.push({ phase: Math.random(), vx: (Math.random() - 0.5) * 3.2, vy: 1.5 + Math.random() * 2.8, vz: (Math.random() - 0.5) * 3.2 });
  }
  spGeo.setAttribute('position', new THREE.BufferAttribute(spArr, 3));
  const sparkPoints = new THREE.Points(
    spGeo,
    new THREE.PointsMaterial({ color: 0xffa63d, size: 0.28, transparent: true, opacity: 0.92, depthWrite: false })
  );
  propsGroup.add(sparkPoints);

  // --- Q1 Prop B: Shear-Wind Canyon Obsidian Crystal Vein (-78, -2) ---
  const oreGroup = new THREE.Group();
  oreGroup.position.set(-78, walkHeight(-78, -2), -2);
  const oreMat = new THREE.MeshStandardMaterial({
    color: 0x262d3d, roughness: 0.22, metalness: 0.72, emissive: 0x38bdf8, emissiveIntensity: 0.65
  });
  for (const [ox, oy, oz, rx, rz, h] of [[0, 0.5, 0, 0.1, -0.1, 1.3], [0.45, 0.35, 0.2, 0.3, 0.25, 0.95], [-0.4, 0.4, -0.25, -0.25, 0.2, 1.05]]) {
    const cry = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), oreMat);
    cry.scale.set(0.7, h, 0.7);
    cry.position.set(ox, oy, oz);
    cry.rotation.set(rx, 0, rz);
    cry.castShadow = true;
    oreGroup.add(cry);
  }
  const oreBeacon = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 0.95, 24),
    new THREE.MeshBasicMaterial({ color: 0x7deaff, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
  );
  oreBeacon.rotation.x = -Math.PI / 2;
  oreBeacon.position.y = 0.08;
  oreGroup.add(oreBeacon);
  propsGroup.add(oreGroup);

  // --- Q2 Visual Mutation: Steaming Herb Tea Kettle on Quiet Elm Stone Bench (8.8, 84.0) ---
  const kettleGroup = new THREE.Group();
  const ky = walkHeight(8.8, 84.0);
  kettleGroup.position.set(8.8, ky + 0.56, 84.0);
  const kettleBody = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.20, 0.26, 12), pbr.matGold);
  kettleBody.position.y = 0.13;
  const kettleLid = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), pbr.matGold);
  kettleLid.position.y = 0.26;
  kettleGroup.add(kettleBody, kettleLid);
  // Subtle rising steam particles
  const STM_N = 18;
  const stmGeo = new THREE.BufferGeometry();
  const stmArr = new Float32Array(STM_N * 3);
  stmGeo.setAttribute('position', new THREE.BufferAttribute(stmArr, 3));
  const steamPts = new THREE.Points(
    stmGeo,
    new THREE.PointsMaterial({ color: 0xffffff, size: 0.16, transparent: true, opacity: 0.55, depthWrite: false })
  );
  kettleGroup.add(steamPts);
  propsGroup.add(kettleGroup);

  // --- Q3 Prop: Lost Mirrorwater Rubbing Copper Tube in Canyon Fissure (-81, 15) ---
  const tubeGroup = new THREE.Group();
  tubeGroup.position.set(-81, walkHeight(-81, 15) + 0.25, 15);
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xd9864e, roughness: 0.28, metalness: 0.85, emissive: 0xd8b87e, emissiveIntensity: 0.55
  });
  const tubeMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.72, 12), copperMat);
  tubeMesh.rotation.z = Math.PI * 0.42;
  const tubeRing = new THREE.Mesh(
    new THREE.RingGeometry(0.6, 0.78, 24),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
  );
  tubeRing.rotation.x = -Math.PI / 2;
  tubeRing.position.y = -0.18;
  tubeGroup.add(tubeMesh, tubeRing);
  propsGroup.add(tubeGroup);

  // --- Q3 Visual Mutation: Gleaming Prototype Coldsteel Blade on Talia's Forge Rack ---
  const protoBladeGroup = new THREE.Group();
  protoBladeGroup.position.set(22.9, 1.38, -23.0);
  const protoMat = new THREE.MeshStandardMaterial({
    color: 0xe6f2ff, roughness: 0.14, metalness: 0.95, emissive: 0x7deaff, emissiveIntensity: 0.45
  });
  const protoBlade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.32, 0.025), protoMat);
  const protoGuard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.06), pbr.matGold);
  protoGuard.position.y = -0.52;
  const protoGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.26, 8), pbr.matWood);
  protoGrip.position.y = -0.68;
  protoBladeGroup.add(protoBlade, protoGuard, protoGrip);
  protoBladeGroup.rotation.set(0.18, 0.4, -0.25);
  propsGroup.add(protoBladeGroup);

  function syncWorldProps() {
    const q1Fixed = !!flags.flag_f059_windmill_three_repaired;
    const q1Braked = !!flags.q1_braked && !q1Fixed;
    leverPivot.rotation.x = q1Braked ? 0.72 : -0.35;
    sparkPoints.visible = !q1Fixed && !q1Braked;
    oreGroup.visible = !!flags.q1_braked && !flags.q1_has_ore && !q1Fixed;

    kettleGroup.visible = !!flags.flag_f059_shieldman_rested;
    tubeGroup.visible = !!flags.q3_clue && !flags.q3_has_tube && !flags.flag_f059_mirrorwater_rubbing_recovered;
    protoBladeGroup.visible = !!flags.flag_f059_mirrorwater_rubbing_recovered;
  }
  syncWorldProps();

  // =========================================================================
  // 2. DYNAMIC DIALOGUE TREES & BRANCHING CHOICES FOR ALL 5 NPCs + PROPS
  // =========================================================================
  function finishMillThree() {
    setFlag('flag_f059_windmill_three_repaired', true);
    setFlag('flag_f059_sixth_pillar_surveyed', true);
  }

  function getDialogue(targetId) {
    // --- ANDY VANEKEEPER (@andyy0216) ---
    if (targetId === 'andy') {
      if (flags.flag_f059_windmill_three_repaired) {
        return {
          speaker: '安迪・測風者 // FLOOR 059 KEEPER (@andyy0216)',
          text: '「聽聽三號風車現在的轉動聲——那才是丹納克該有的節拍。這張是我剛標完的『風脊迷宮靜風死角圖』，你進迷宮前記得順著風標看方向。累了就去南坡大榆樹下坐會兒吧。」',
          choices: [{ label: '謝謝安迪，我會留意的', action: () => {} }]
        };
      }
      if (flags.q1_has_ore) {
        return {
          speaker: '安迪・測風者 // FLOOR 059 KEEPER (@andyy0216)',
          text: '「這批黑曜晶石純度真夠高！新軸承我這就套上去。不過齒輪箱也得重新裝，磨盤要轉得夠快，鼓風爐才有風。這部分你來，還是我來？」',
          choices: [
            {
              label: '我來裝齒輪',
              accent: 'gold',
              action: () => {},
              repair: { level: 'gears_three', stand: '請安迪接手', done: finishMillThree }
            },
            { label: '交給你，我在旁邊看', action: finishMillThree }
          ]
        };
      }
      if (flags.q1_braked) {
        return {
          speaker: '安迪・測風者 // FLOOR 059 KEEPER (@andyy0216)',
          text: '「煞車拉得真穩！三號風車已經安全停機了。接下來麻煩你出西門往『剪風峽谷』走，在蓄風哨站西側岩邊採一塊發藍光的黑曜晶石回來重鑄軸承。」',
          choices: [{ label: '沒問題，我這就去西郊剪風峽谷', action: () => {} }]
        };
      }
      if (flags.q1_accepted) {
        return {
          speaker: '安迪・測風者 // FLOOR 059 KEEPER (@andyy0216)',
          text: '「冷鋼制動桿就在我身後三號大風車基座旁！快去按 E 拉下煞車，不然主軸再這樣冒火星下去，葉片飛脫會砸壞磨坊街屋頂！」',
          choices: [{ label: '馬上過去拉下制動桿！', action: () => {} }]
        };
      }
      return {
        speaker: '安迪・測風者 // FLOOR 059 KEEPER (@andyy0216)',
        text: '「歡迎來到第 59 層丹納克！不過你來得正好——三號大風車的冷鋼主軸因為連日陣風卡死了，你看上面一直在冒火花。能幫我先去風車基座拉下『冷鋼煞車桿』停機嗎？」',
        choices: [
          { label: '【接取支線】《斷裂的主風軸》：我這就去拉煞車桿', accent: 'gold', action: () => setFlag('q1_accepted', true) },
          { label: '我先逛逛城鎮，晚點再來幫忙', action: () => {} }
        ]
      };
    }

    // --- HELGA HEARTH ---
    if (targetId === 'helga') {
      if (flags.flag_f059_shieldman_rested) {
        return {
          speaker: '赫爾嘉・暖爐 // 暖石餐館',
          text: '「多虧了你！克勞斯那孩子剛才卸下塔盾去南坡大榆樹下睡了一覺，氣色好多了，還特地帶了一壺我剛泡好的洋甘菊草茶過去呢。今天餐館的黑麥麵包算我請你的！」',
          choices: [{ label: '看到他能安心休息真好', action: () => {} }]
        };
      }
      if (flags.flag_f059_shieldman_pushed_on) {
        return {
          speaker: '赫爾嘉・暖爐 // 暖石餐館',
          text: '「哎……克勞斯回來時左肩甲裂了好大一道口子。前線的人總是太愛逞強，你下次出城可千萬別把自己逼得太緊呀。」',
          choices: [{ label: '我會記住的，老闆娘', action: () => {} }]
        };
      }
      return {
        speaker: '赫爾嘉・暖爐 // 暖石餐館',
        text: '「先把劍靠牆放著，這兒是安全區！對了，你看站在旁邊石階上的老盾衛克勞斯——他已經連站四天前線，剛才拿湯匙手都在抖，卻死活不肯請假。你能不能過去勸勸他？」',
        choices: [{ label: '我過去跟克勞斯聊聊', action: () => {} }]
      };
    }

    // --- KLAUS IRONWARD (NEW 5th NPC) ---
    if (targetId === 'klaus') {
      if (flags.flag_f059_shieldman_rested) {
        return {
          speaker: '克勞斯・鐵衛 // 南坡・靜憩大榆樹',
          text: '「……剛才不知不覺真的睡了半小時。四月的風吹過三葉草的聲音，居然能讓人忘記這是在近六十層高空。石椅旁那壺草茶留給路過的前線夥伴，謝謝你替我扛了那班哨。」',
          choices: [
            { label: '在他旁邊坐下，靠著大榆樹小憩', accent: 'gold', next: 'elm', action: () => {} },
            { label: '好好歇著吧，前線還需要你這面老盾', action: () => {} }
          ]
        };
      }
      if (flags.flag_f059_shieldman_pushed_on) {
        return {
          speaker: '克勞斯・鐵衛 // 暖石餐館前',
          text: '「抱歉……最後那頭鐵骨狼順風撲上來時我慢了半拍，左肩甲被抓裂了。這是說好的 2,400 Col 協防酬勞——你說得沒錯，下次我該早點聽勸休息的。」',
          choices: [{ label: '先養好傷再回前線吧', action: () => {} }]
        };
      }
      if (flags.q2_branch_a) {
        return {
          speaker: '克勞斯・鐵衛 // 暖石餐館前',
          text: '「你真的願意替我跟西郊蓄風哨站的『索倫』交班？……好，只要索倫點頭確認有人頂班，我立刻卸下塔盾去南坡大榆樹下睡半小時。」',
          choices: [{ label: '交給我，我馬上跑一趟蓄風哨站找索倫', action: () => {} }]
        };
      }
      return {
        speaker: '克勞斯・鐵衛 // 前線支援隊老盾衛',
        text: '「（右手握著塔盾微微發抖）我還能撐！現在 57 層剛傳出圈內事件，後面補位的新手還沒熟練逆風站位，我這時候跑去樹下睡覺，西郊哨站出事誰負責？」',
        choices: [
          {
            label: '【分支 A・代班休整】我去西郊找索倫替你頂哨，你去大榆樹睡半小時！',
            accent: 'gold',
            action: () => setFlag('q2_branch_a', true)
          },
          {
            label: '【分支 B・硬撐紀律】既然你堅持，那我陪你硬扛這班（立刻領 2,400 Col）',
            action: () => setFlag('flag_f059_shieldman_pushed_on', true)
          },
          { label: '我再想想怎麼勸他', action: () => {} }
        ]
      };
    }

    // --- TALIA COLDSTEEL ---
    if (targetId === 'talia') {
      if (flags.flag_f059_mirrorwater_rubbing_recovered) {
        const msg = flags.flag_f059_cloudsplit_clue_logged
          ? '「你看鍛造架上那把冷鋼試作刃！照著鏡水銘文的逆風重心淬火，揮起來完全不偏心！而且拓片最後還提到第 79 層雲海夾層藏著第四把試作刃『雲裂』——總有一天我一定要親眼看看！」'
          : '「拓片雖然拿回來了，但城裡已經開始流傳粗製濫造的仿品……算了，這把試作刃就當謝禮擺在架上吧，我還得專心打磨自己的手藝。」';
        return {
          speaker: '塔莉亞・冷鋼 // 磨坊街風力鼓風爐',
          text: msg,
          choices: [{ label: '這把劍的重心確實極佳', action: () => {} }]
        };
      }
      if (flags.q3_has_tube) {
        return {
          speaker: '塔莉亞・冷鋼 // 磨坊街風力鼓風爐',
          text: '「你真的從剪風峽谷把鏡水拓片銅管找回來了！！不過剛才有第 58 層大公會的收購人偷偷塞了張紙條，開價 4,500 Col 只求抄錄一份副本……你覺得該怎麼做？」',
          choices: [
            {
              label: '【分支 A・守護匠人】原件交給你，絕不外流給拍賣公會（解鎖 F79 雲裂伏筆）',
              accent: 'gold',
              action: () => {
                setFlag('flag_f059_mirrorwater_rubbing_recovered', true);
                setFlag('flag_f059_cloudsplit_clue_logged', true);
              }
            },
            {
              label: '【分支 B・現實妥協】讓公會抄錄換 4,500 Col 與重鍛鋼，原件照樣留給你',
              action: () => setFlag('flag_f059_mirrorwater_rubbing_recovered', true)
            }
          ]
        };
      }
      if (flags.q3_accepted) {
        return {
          speaker: '塔莉亞・冷鋼 // 磨坊街風力鼓風爐',
          text: flags.q3_clue
            ? '「索倫說銅管被強風吹進剪風峽谷南側岩縫了？拜託你快幫我找回來，就在蓄風哨站西南方發金光的地方！」'
            : '「裝著第 58 層『鏡水』鍛造拓片的銅管被剪風鷹撞飛進西郊峽谷了！先去西郊蓄風哨站問問『索倫』今天的強風迴流點吧！」',
          choices: [{ label: '我這就去幫你找回來', action: () => {} }]
        };
      }
      return {
        speaker: '塔莉亞・冷鋼 // 磨坊街風力鼓風爐（F55 格朗札姆出身）',
        text: '「別跟我報帳面攻擊力！好劍要看重心回彈和劍技共振——糟糕的是，我從第 58 層『鏡水』拍賣會換來的鍛造拓片銅管，剛才在西郊被剪風鷹撞飛了！你能幫我問問索倫、把銅管找回來嗎？」',
        choices: [
          { label: '【接取支線】《來自第 58 層的鍛造銘文》：交給我吧', accent: 'gold', action: () => setFlag('q3_accepted', true) },
          { label: '我待會再來幫忙', action: () => {} }
        ]
      };
    }

    // --- SOREN KITEWATCH ---
    if (targetId === 'soren') {
      const choices = [];
      if (flags.q2_branch_a && !flags.flag_f059_shieldman_rested) {
        choices.push({
          label: '【回報支線二】我來替克勞斯頂這班哨，請讓他去大榆樹休整！',
          accent: 'gold',
          action: () => setFlag('flag_f059_shieldman_rested', true)
        });
      }
      if (flags.q3_accepted && !flags.q3_clue && !flags.flag_f059_mirrorwater_rubbing_recovered) {
        choices.push({
          label: '【推進支線三】塔莉亞的銅管被風吹去哪了？幫我測一下風向',
          accent: 'gold',
          action: () => setFlag('q3_clue', true)
        });
      }
      choices.push({ label: '了解，我會留意 WSW 強陣風', action: () => {} });

      let text = '「風從西邊來，味兒不對——看到頭頂那支測風鳶了嗎？只要它劇烈甩尾，就代表剪風峽谷陣風超過每秒 12 公尺。要進谷挖礦或尋物，記得壓低重心。」';
      if (flags.q3_clue && !flags.q3_has_tube && !flags.flag_f059_mirrorwater_rubbing_recovered) {
        text = '「照今天 WSW 的迴流角算，那支銅管一定卡在我西南方 18 公尺的剪風峽谷岩縫裡（發著金光很好認），快去撿吧！」';
      }
      return { speaker: '索倫・風鳶 // 西郊蓄風哨站', text, choices };
    }

    // --- PHYSICAL WORLD PROPS ---
    if (targetId === 'prop_lever') {
      return {
        speaker: '三號大風車・冷鋼制動桿',
        text: '你雙手握住冰冷的鍛鐵制動桿，頭頂的火星一陣一陣落下來。安迪在身後大喊：「別用蠻力！聽齒輪的節奏，分三段壓！」',
        choices: [
          { label: '配合節奏，分三段壓下制動桿', accent: 'gold', action: () => {}, repair: { level: 'brake', stand: '請安迪接手', done: () => setFlag('q1_braked', true) } },
          { label: '先退開一步', action: () => {} }
        ]
      };
    }
    if (targetId === 'prop_ore') {
      return {
        speaker: '剪風峽谷・高純度黑曜晶石礦脈',
        text: '你在強勁陣風中穩住下盤，敲下三塊切面冷冽、泛著淡藍微光的「風蝕黑曜晶石」。這正是重鑄三號風車冷鋼軸承所需的頂級 Act VI 礦材！',
        choices: [{ label: '收進道具欄，帶回磨坊街交給安迪', accent: 'gold', action: () => setFlag('q1_has_ore', true) }]
      };
    }
    if (targetId === 'prop_tube') {
      return {
        speaker: '剪風峽谷岩縫・鏡水拓片銅管',
        text: '你從黑曜岩縫中拾起這支沾滿礦粉的黃銅卷軸管——裡面完好收著第 58 層「無名試作刃・鏡水」的劍脊銘文拓片。趕緊帶回磨坊街鼓風鍛爐交給塔莉亞吧！',
        choices: [{ label: '收好銅管，返回鍛爐找塔莉亞', accent: 'gold', action: () => setFlag('q3_has_tube', true) }]
      };
    }
    if (targetId === 'elm') {
      const restedNote = flags.flag_f059_shieldman_rested
        ? '石椅旁克勞斯留下的黃銅茶壺正冒著淡淡洋甘菊清香。'
        : flags.q2_branch_a
        ? '這裡背風又安靜，等索倫點頭換班，克勞斯就能來這裡睡上半小時。'
        : '石椅還空著。暖石餐館前那位握盾的手一直在發抖的老盾衛，也許正需要這樣一個地方。';
      return {
        speaker: '回憶錨點 // 2024 年 4 月 11 日・風之高原',
        text: `你靠著粗壯的榆樹幹坐下。高空橫風在坡頂被枝葉柔化成輕緩的四月微風，白三葉草與蒲公英隨風起伏沙響。${restedNote}頭頂鉛灰雲隙後仍是第 60 層龐大的冷鋼底盤，但至少在這半小時裡，你不必握緊劍柄。`,
        choices: [
          { label: '閉上眼睛，聽一會兒風', accent: 'gold', next: 'elm_rest', action: () => {} },
          { label: '起身繼續探索第 59 層', action: () => {} }
        ]
      };
    }
    if (targetId === 'elm_rest') {
      return {
        speaker: '靜憩大榆樹 // 風停的半小時',
        text: flags.flag_f059_shieldman_rested
          ? '你閉上眼。風車的聲音遠得像另一層樓的事，身旁老盾衛的呼吸又沉又慢。再睜開眼時，樹影已經移了一掌寬，肩上不知什麼時候多了一條帶著茶香的毯子。'
          : '你閉上眼。葉子沙沙響，遠處的風車一圈一圈數著時間。再睜開眼時，樹影已經移了一掌寬，掌心壓出幾道草痕，肩膀比來時鬆了許多。',
        choices: [{ label: '拍掉身上的草葉，站起來', action: () => {} }]
      };
    }
    if (targetId === 'overlook') {
      return {
        speaker: '北側石砌觀測廊道 // STEEL VISIBILITY 50%',
        text: '你扶著石砌女牆與鍛鐵欄杆望向北方雲海。抬頭即是第 60 層的巨型鉚接承重桁架與天穹人工光盤；遠方東北角，風脊迷宮塔正靜靜佇立在強風之中。',
        choices: [{ label: '離開觀景欄', action: () => {} }]
      };
    }
    return null;
  }

  // =========================================================================
  // 3. DYNAMIC INTERACTABLE LIST, NPC MARKERS & QUEST TRACKER SUMMARY
  // =========================================================================
  function getActiveInteractables(klausPos) {
    const list = [
      { id: 'andy',     pos: new THREE.Vector3(-19.5, 0, -25.5), radius: 5.2, label: '與「安迪・測風者（@andyy0216）」對話' },
      { id: 'helga',    pos: new THREE.Vector3(-15.5, 0,  21.0), radius: 5.5, label: '與暖石餐館老闆娘「赫爾嘉」對話' },
      { id: 'klaus',    pos: klausPos.clone(),                   radius: flags.flag_f059_shieldman_rested ? 2.8 : 5, label: '與老盾衛「克勞斯」對話' },
      { id: 'talia',    pos: new THREE.Vector3( 21.5, 0, -21.5), radius: 5.2, label: '與鍛造學徒「塔莉亞」對話' },
      { id: 'soren',    pos: new THREE.Vector3(-67.5, 0,   4.0), radius: 5.8, label: '與蓄風哨站斥候「索倫」對話' },
      { id: 'elm',      pos: new THREE.Vector3(  6.0, 0,  86.0), radius: 7.5, label: '在「靜憩大榆樹」下小憩片刻' },
      { id: 'overlook', pos: new THREE.Vector3(  0.0, 3.2,-112.0), radius: 6.5, label: '俯瞰雲海與仰望第 60 層鋼鐵底盤' }
    ];
    if (flags.q1_accepted && !flags.q1_braked && !flags.flag_f059_windmill_three_repaired) {
      list.unshift({ id: 'prop_lever', pos: leverBase.position.clone(), radius: 4.2, label: '拉下三號大風車「冷鋼制動桿」停機' });
    }
    if (oreGroup.visible) {
      list.unshift({ id: 'prop_ore', pos: oreGroup.position.clone(), radius: 4.5, label: '採集「風蝕黑曜晶石」軸承礦材' });
    }
    if (tubeGroup.visible) {
      list.unshift({ id: 'prop_tube', pos: tubeGroup.position.clone(), radius: 4.5, label: '拾取遺落的「鏡水拓片銅管」' });
    }
    return list;
  }

  function getNpcMarkerState(npcId) {
    // Returns 'available' (gold !), 'turnin' (cyan ?), or 'idle' (green SAO diamond)
    if (npcId === 'andy') {
      if (flags.flag_f059_windmill_three_repaired) return 'idle';
      if (flags.q1_has_ore) return 'turnin';
      if (!flags.q1_accepted) return 'available';
    }
    if (npcId === 'klaus') {
      if (flags.flag_f059_shieldman_rested || flags.flag_f059_shieldman_pushed_on) return 'idle';
      if (!flags.q2_branch_a) return 'available';
    }
    if (npcId === 'soren') {
      if ((flags.q2_branch_a && !flags.flag_f059_shieldman_rested) || (flags.q3_accepted && !flags.q3_clue && !flags.flag_f059_mirrorwater_rubbing_recovered)) {
        return 'turnin';
      }
    }
    if (npcId === 'talia') {
      if (flags.flag_f059_mirrorwater_rubbing_recovered) return 'idle';
      if (flags.q3_has_tube) return 'turnin';
      if (!flags.q3_accepted) return 'available';
    }
    return 'idle';
  }

  function getQuestSummary() {
    const q1 = flags.flag_f059_windmill_three_repaired
      ? { title: '斷裂的主風軸', done: true, step: '已修復三號風車，鼓風恢復全速' }
      : flags.q1_has_ore
      ? { title: '斷裂的主風軸', done: false, step: '帶黑曜晶石回磨坊街交給安迪' }
      : flags.q1_braked
      ? { title: '斷裂的主風軸', done: false, step: '前往西郊剪風峽谷採集藍光黑曜晶石' }
      : flags.q1_accepted
      ? { title: '斷裂的主風軸', done: false, step: '操作三號大風車基座的冷鋼制動桿' }
      : { title: '斷裂的主風軸', done: false, step: '未接取（找三號風車前的安迪）' };

    const q2 = flags.flag_f059_shieldman_rested
      ? { title: '四月風停的半小時', done: true, step: '分支A：克勞斯已於靜憩大榆樹安眠' }
      : flags.flag_f059_shieldman_pushed_on
      ? { title: '四月風停的半小時', done: true, step: '分支B：硬扛輪班（克勞斯肩甲受損）' }
      : flags.q2_branch_a
      ? { title: '四月風停的半小時', done: false, step: '前往西郊蓄風哨站向索倫交班頂哨' }
      : { title: '四月風停的半小時', done: false, step: '未接取（找暖石餐館前的克勞斯）' };

    const q3 = flags.flag_f059_mirrorwater_rubbing_recovered
      ? { title: '第 58 層的鍛造銘文', done: true, step: flags.flag_f059_cloudsplit_clue_logged ? '已還原試作刃＋解鎖 F79 雲裂伏筆' : '已交回拓片並展示冷鋼試作刃' }
      : flags.q3_has_tube
      ? { title: '第 58 層的鍛造銘文', done: false, step: '帶銅管回鼓風鍛爐交給塔莉亞抉擇' }
      : flags.q3_clue
      ? { title: '第 58 層的鍛造銘文', done: false, step: '在剪風峽谷西南岩縫拾取發光銅管' }
      : flags.q3_accepted
      ? { title: '第 58 層的鍛造銘文', done: false, step: '前往蓄風哨站向索倫詢問風向迴流' }
      : { title: '第 58 層的鍛造銘文', done: false, step: '未接取（找鼓風鍛爐的塔莉亞）' };

    const mended = Object.keys(flags).filter((key) => flags[key] && /^f059_mill_\w+_repaired$/.test(key)).length;
    const q4 = { title: '磨坊巡修', done: mended === 4, step: mended === 4 ? '四座風車都恢復運轉，十二座一起吃風' : `修好停擺的風車（${mended}/4，找頭上有金色菱形的工具箱）` };

    return [q1, q2, q3, q4];
  }

  function updateProps(dt, t) {
    // Animate sparks bursting from Windmill #3 rear gearbox (-26, 18.2, -40.6) while broken
    if (sparkPoints.visible) {
      for (let i = 0; i < SPARK_COUNT; i++) {
        const m = spMeta[i];
        const u = (t * 1.45 + m.phase) % 1.0;
        spArr[i * 3]     = -26.0 + m.vx * u;
        spArr[i * 3 + 1] = 18.2 + m.vy * u - 6.5 * u * u;
        spArr[i * 3 + 2] = -40.5 + m.vz * u;
      }
      spGeo.attributes.position.needsUpdate = true;
    }
    // Gentle bobbing & beacon spin for collectible props
    if (oreGroup.visible) oreBeacon.scale.setScalar(1 + Math.sin(t * 3.0) * 0.12);
    if (tubeGroup.visible) {
      tubeMesh.rotation.y = t * 1.2;
      tubeRing.scale.setScalar(1 + Math.sin(t * 3.2) * 0.14);
    }
    if (protoBladeGroup.visible) {
      protoBladeGroup.position.y = 1.38 + Math.sin(t * 2.2) * 0.04;
    }
    // Rising tea steam at Quiet Elm Stone Bench
    if (kettleGroup.visible) {
      for (let i = 0; i < STM_N; i++) {
        const u = (t * 0.55 + i / STM_N) % 1.0;
        stmArr[i * 3]     = Math.sin(t * 2 + i) * 0.06 * u;
        stmArr[i * 3 + 1] = 0.34 + u * 0.85;
        stmArr[i * 3 + 2] = Math.cos(t * 1.7 + i) * 0.05 * u;
      }
      stmGeo.attributes.position.needsUpdate = true;
    }
  }

  return {
    get flags() { return flags; },
    setFlag,
    getDialogue,
    getActiveInteractables,
    getNpcMarkerState,
    getQuestSummary,
    updateProps,
    resetFlags
  };
}
