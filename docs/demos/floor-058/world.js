import * as T from 'three';
import { AincradClock } from '../../shared/sky/sky-core.js';
import { AincradSky, loadStarData, loadPreset } from '../../shared/sky/sky-render.js';
import { createMenu, settingsPanel, syncSettings, paintVolume } from '../../shared/aincrad-ui/menu.js';
import { getSmartGltfLoader } from '../floor-001/glb-rig-loader.js';
import { createProceduralTextures } from './textures.js?v=058-v14';
import { createGlassTidePipeline } from './lighting.js?v=058-v14';
import { buildGlassTideCitadel } from './citadel.js?v=058-v14';
import { createMirrorLake } from './lake.js?v=058-v14';
import { createFloor058NPCs, createPlayerAvatar } from './npcs.js?v=058-v14';
import { createFloor058Audio } from './audio.js?v=058-v14';

export function startFloor058() {
  const $ = (s) => document.querySelector(s);
  const scene = new T.Scene();
  const baseFov = 60;
  const cam = new T.PerspectiveCamera(baseFov, innerWidth / innerHeight, 0.08, 1200);

  let renderer;
  try {
    renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    $('#err').textContent = '無法啟動 WebGL 2，請開啟瀏覽器硬體加速後重新載入。';
    throw e;
  }
  document.body.prepend(renderer.domElement);

  const resize = () => {
    cam.aspect = innerWidth / innerHeight;
    cam.fov = cam.aspect < 1 ? 74 : baseFov;
    cam.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(1.55, devicePixelRatio, 2000 / innerWidth));
    renderer.setSize(innerWidth, innerHeight);
  };
  resize();
  window.addEventListener('resize', resize);

  // 3072x3072 static PCFSoftShadowMap (manual update only on time/tide change)
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const hemi = new T.HemisphereLight(0xcce6ff, 0x8e9aa8, 0.96);
  const sun = new T.DirectionalLight(0xf8fbff, 2.55);
  sun.position.set(-34, 58, 32);
  sun.castShadow = true;
  sun.shadow.mapSize.set(3072, 3072);
  Object.assign(sun.shadow.camera, { left: -65, right: 65, top: 65, bottom: -65, near: 1, far: 180 });
  sun.shadow.normalBias = 0.025;
  sun.shadow.bias = -0.0002;
  scene.add(hemi, sun);
  scene.fog = new T.FogExp2(0xbcd8f0, 0.0016);
  scene.background = new T.Color(0x9ec8eb);

  const textures = createProceduralTextures(T);

  // InstancedMesh batch collector
  const cube = new T.BoxGeometry();
  const sphere = new T.SphereGeometry(1, 12, 9);
  const cylinder = new T.CylinderGeometry(1, 1, 1, 16);
  const batches = new Map();
  const dummy = new T.Object3D();

  function pushInstance(g, c, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
    dummy.position.set(x, y, z);
    dummy.scale.set(sx, sy, sz);
    dummy.rotation.set(rx, ry, rz);
    dummy.updateMatrix();
    if (!batches.has(g)) batches.set(g, []);
    batches.get(g).push([dummy.matrix.clone(), new T.Color(c)]);
  }
  const box = (...a) => pushInstance(cube, ...a);
  const ball = (...a) => pushInstance(sphere, ...a);
  const cyl = (x, y, z, rad, h, c) => pushInstance(cylinder, c, x, y, z, rad, h, rad);

  const twilight = { value: 0.0 };
  const exposureUniform = { value: 1.0 };
  const citadel = buildGlassTideCitadel({ T, scene, box, cyl, ball, twilight, textures });

  // Finalize InstancedMesh batches with computeBoundingSphere()
  const batchMat = new T.MeshStandardMaterial({
    normalMap: textures.stoneNormal,
    bumpMap: textures.stoneBump,
    bumpScale: 0.05,
    roughnessMap: textures.stoneRoughness,
    roughness: 0.78,
    metalness: 0.08,
  });
  for (const [geo, list] of batches.entries()) {
    const inst = new T.InstancedMesh(geo, batchMat, list.length);
    inst.castShadow = true;
    inst.receiveShadow = true;
    list.forEach(([mat, col], idx) => {
      inst.setMatrixAt(idx, mat);
      inst.setColorAt(idx, col);
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    scene.add(inst);
  }

  const lake = createMirrorLake(T, scene, renderer, cam, textures.noiseField);
  const npcs = createFloor058NPCs(T, scene);
  const playerAvatar = createPlayerAvatar(T, scene);
  const audio = createFloor058Audio();
  const pipeline = createGlassTidePipeline(T, renderer, cam, twilight, exposureUniform);

  // Toast helper
  let toastTimer = null;
  function showToast(msg, durationMs = 2800) {
    const el = $('#hud-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), durationMs);
  }

  // --- Shared Sky (docs/shared/sky/, RFC #305) ---
  const clock = new AincradClock();
  clock.setHours(12.2);
  let sharedSky = null;
  let timeMode = 'noon';

  function setSkyStarsVisible(visible) {
    if (!sharedSky) return;
    if (sharedSky.stars) sharedSky.stars.visible = visible;
    if (sharedSky.group) {
      sharedSky.group.traverse((obj) => {
        if (obj.isPoints || /star/i.test(obj.name || '')) obj.visible = visible;
      });
    }
    const u = sharedSky.uniforms;
    if (u) {
      if (u.uStarBright) u.uStarBright.value = visible ? 0.95 : 0.0;
      if (u.uStarFadeDome) u.uStarFadeDome.value = visible ? 1.0 : 0.0;
      if (u.uStarFadeReal) u.uStarFadeReal.value = visible ? 1.0 : 0.0;
      if (u.uMilky) u.uMilky.value = visible ? 0.45 : 0.0;
    }
  }

  // Override AincradSky's hardcoded Floor 51-75 grey cloud-bank interior band (uLayerBaseY..uDeckY)
  // and match horizon fog seamlessly to the active sky gradient!
  // Note: uFogReal / uFogDome are THREE.Vector3 (x,y,z), NOT THREE.Color (r,g,b) — copying a Color
  // directly yields (undefined, undefined, undefined) -> NaN -> black sky!
  function patchSharedSkyHorizon() {
    if (!sharedSky || !sharedSky.uniforms) return;
    const u = sharedSky.uniforms;
    const fc = scene.fog.color;
    if (u.uLayerBaseY) u.uLayerBaseY.value = 18000;
    if (u.uDeckY) u.uDeckY.value = 22000;
    if (u.uFogReal) u.uFogReal.value.set(fc.r, fc.g, fc.b);
    if (u.uFogDome) u.uFogDome.value.set(fc.r, fc.g, fc.b);
    setSkyStarsVisible(timeMode === 'night');
  }

  function applyTimeLighting(mode) {
    timeMode = mode;
    if (sharedSky) {
      sharedSky.update(clock.tick(0), 0);
      sharedSky.applyLighting({ sun, hemi, fog: scene.fog, distance: 120 });
    }
    if (mode === 'noon') {
      twilight.value = 0.0;
      exposureUniform.value = 1.02;
      sun.color.setHex(0xf8fbff);
      sun.intensity = 2.65;
      sun.position.set(-34, 60, 32);
      hemi.color.setHex(0xcce6ff);
      hemi.groundColor.setHex(0x8e9aa8);
      hemi.intensity = 0.96;
      scene.background.setHex(0x8abce6);
      scene.fog.color.setHex(0xb6dcf8);
    } else if (mode === 'dusk') {
      twilight.value = 0.55;
      exposureUniform.value = 0.88;
      sun.color.setHex(0xffa968);
      sun.intensity = 1.58;
      sun.position.set(-56, 20, 28);
      hemi.color.setHex(0x8278a8);
      hemi.groundColor.setHex(0x6e5a56);
      hemi.intensity = 0.78;
      scene.background.setHex(0x6e5c78);
      scene.fog.color.setHex(0xd49674);
    } else {
      twilight.value = 1.0;
      exposureUniform.value = 0.94;
      sun.color.setHex(0x7fa2c9);
      sun.intensity = 0.72;
      sun.position.set(28, 36, -24);
      hemi.color.setHex(0x3a4b68);
      hemi.groundColor.setHex(0x1b222e);
      hemi.intensity = 0.56;
      scene.background.setHex(0x111824);
      scene.fog.color.setHex(0x162234);
    }
    patchSharedSkyHorizon();
    renderer.shadowMap.needsUpdate = true;
  }

  (async () => {
    try {
      await loadStarData();
      const preset = await loadPreset('./sky-preset-f058.json?v=058-v14');
      sharedSky = new AincradSky({ renderer, scene, camera: cam, preset, quality: 'medium' });
      applyTimeLighting(timeMode);
    } catch (err) {
      console.warn('[floor-058] Shared sky unavailable, keeping fallback atmosphere:', err);
    }
  })();

  // --- Shared PBR .glb Landmarks & Props (Box3 grounded, zero float/clip!) ---
  try {
    const gltfLoader = getSmartGltfLoader();
    const placeGlb = (url, { targetHeight, pos, rotY = 0, groundY }) => {
      gltfLoader.load(
        url,
        (gltf) => {
          const model = gltf.scene;
          model.traverse((n) => {
            if (n.isMesh) {
              n.castShadow = true;
              n.receiveShadow = true;
              if (n.material?.map) n.material.map.colorSpace = T.SRGBColorSpace;
            }
          });
          const b0 = new T.Box3().setFromObject(model);
          const sz = new T.Vector3();
          b0.getSize(sz);
          const scale = targetHeight / Math.max(0.01, sz.y);
          model.scale.setScalar(scale);
          model.rotation.y = rotY;
          model.position.set(pos[0], 0, pos[2]);
          const b1 = new T.Box3().setFromObject(model);
          model.position.y = groundY - b1.min.y;
          scene.add(model);
          renderer.shadowMap.needsUpdate = true;
        },
        undefined,
        (err) => console.warn('[floor-058] GLB load skipped:', url, err)
      );
    };
    // Existing landmarks
    placeGlb('../../shared/models/landmarks/landmark_teleport_gate_arch.glb', {
      targetHeight: 8.5, pos: [0, 1.2, -16.5], rotY: 0, groundY: 1.2,
    });
    placeGlb('../../shared/models/landmarks/landmark_boss_room_bronze_doors.glb', {
      targetHeight: 8.2, pos: [0, -1.7, 38.0], rotY: Math.PI, groundY: -1.7,
    });
    // Newly integrated shared PBR props matching Floor 058 storytelling
    placeGlb('../../shared/models/props/prop_guild_quest_board.glb', {
      targetHeight: 2.6, pos: [-11.5, 1.2, -10.8], rotY: 0.35, groundY: 1.2,
    });
    placeGlb('../../shared/models/props/prop_labyrinth_iron_chest_closed.glb', {
      targetHeight: 0.95, pos: [36.4, 0.5, -0.4], rotY: -Math.PI / 2, groundY: 0.5,
    });
    placeGlb('../../shared/models/props/prop_labyrinth_iron_chest_closed.glb', {
      targetHeight: 0.92, pos: [-34.6, 0.0, -4.4], rotY: 0.5, groundY: 0.0,
    });
    placeGlb('../../shared/models/props/prop_polyhedron_crystal.glb', {
      targetHeight: 0.72, pos: [36.2, 1.66, 2.0], rotY: 0, groundY: 1.66,
    });
  } catch (err) {
    console.warn('[floor-058] Smart GLTF loader unavailable:', err);
  }

  // Hero spawn: eye-height (1.58m above Y=1.2m terrace) in North Tide Temple safe-zone forecourt
  const playerPos = new T.Vector3(0, 2.78, -10.5);
  const velocity = new T.Vector3();
  let verticalVel = 0;
  let isGrounded = true;
  let yaw = 0;
  let pitch = -0.02;
  let tideMode = 'ebb';
  let tokenObtained = false;
  let beamLocked = false;
  let valveCalibrated = false;
  let thirdPerson = false;

  // --- Shared System Menu (docs/shared/aincrad-ui/) + Narrative Dialog Modal ---
  const dialogEl = document.getElementById('window');
  const menuTabs = {
    settings: ['設定', 'SYSTEM'],
    journal: ['任務', 'QUEST'],
    map: ['拓撲', 'MAP'],
  };
  const menuPrefs = {
    quality: 'auto', show: true, skip: false, quiet: false,
    radar: true, muted: true, effects: 75, ambient: 75,
  };
  const menu = dialogEl ? createMenu(dialogEl, menuTabs, '58') : null;
  let activeMenuTab = 'settings';

  // Auto-start BGM & spatial soundscape after LINK START
  let audioAutoStarted = false;
  function enableAudioUI() {
    if (audioAutoStarted) return;
    audioAutoStarted = true;
    const on = audio.toggle();
    if (on) {
      menuPrefs.muted = false;
      $('#btn-audio')?.classList.add('active');
      if ($('#btn-audio')) $('#btn-audio').textContent = '空間聲景：開啟';
    }
  }

  function openNarrativeModal(title, subtitle, bodyHtml) {
    if (!menu || !dialogEl) {
      $('#dlg-name').textContent = title;
      $('#dlg-text').innerHTML = bodyHtml;
      $('#hud-dialog').classList.add('show');
      return;
    }
    keys.clear();
    velocity.set(0, 0, 0);
    menu.render({
      id: 'journal',
      html: `<div class="f58-card"><h3>${title}</h3><p style="color:#7ec8f2;font-size:11.5px;margin-bottom:8px;">${subtitle}</p><p>${bodyHtml}</p></div>`,
      info: '按 Esc 或右上關閉返回探索',
    });
    if (!dialogEl.open) dialogEl.showModal();
  }

  function renderMenuTab(id) {
    if (!menu) return;
    activeMenuTab = id;
    if (id === 'settings') {
      menu.render({ id, html: settingsPanel(menuPrefs), info: '琉璃汐城・系統設定' });
      syncSettings(dialogEl, menuPrefs);
    } else if (id === 'journal') {
      const b1 = tokenObtained ? '<span class="f58-badge done">已完成</span>' : '<span class="f58-badge">進行中</span>';
      const b2 = beamLocked ? '<span class="f58-badge done">已完成</span>' : '<span class="f58-badge">待解鎖</span>';
      const b3 = valveCalibrated ? '<span class="f58-badge done">已完成</span>' : '<span class="f58-badge">待解鎖</span>';
      const boss = tokenObtained && beamLocked && valveCalibrated
        ? '<span class="f58-badge done">已開啟</span> 水位已退去，可由南側石階前往沉沒鏡廳！'
        : '<span class="f58-badge warn">封印中</span> 必須依序完成步驟 1 → 2 → 3。';
      menu.render({
        id,
        html: `
          <div class="f58-card">
            <h3>沉沒鏡廳三段式解鎖流程</h3>
            <p>1. 東側拍賣行封存室取得《潮汐調律信物》 ${b1}</p>
            <p>2. 西側外緣斷崖燈塔轉動光束鎖定湖心 ${b2}</p>
            <p>3. 北側巨型潮汐鐘樓操作排水閥門退潮降霧 ${b3}</p>
            <p style="margin-top:8px;">Boss 入口狀態：${boss}</p>
          </div>
          <div class="f58-card">
            <h3>環境敘事線索</h3>
            <p>神殿前庭「海鹽拓片石桌」・拍賣行「商會拍賣帳冊」・西礁柱廊「紅名暗號刻痕」皆可按 [E] 閱讀。</p>
          </div>`,
        info: 'Floor 058 主線進度',
      });
    } else {
      menu.render({
        id,
        html: `
          <div class="f58-card">
            <h3>北高南低拓撲與紅名埋伏點</h3>
            <p>• <strong>北側高地</strong>：潮汐神殿（極小安全圈・火盆前庭）／巨型潮汐鐘樓（步驟 3）</p>
            <p>• <strong>東側路線</strong>：海鹽群青拍賣行（步驟 1）／凌空白石長橋 <span class="f58-badge warn">⚠️ 熱點 B・0.40m 側滑</span></p>
            <p>• <strong>西側路線</strong>：西礁柱廊哨站 <span class="f58-badge warn">⚠️ 熱點 A</span>／外緣斷崖燈塔（步驟 2）<span class="f58-badge warn">⚠️ 熱點 C</span></p>
            <p>• <strong>南側水下</strong>：沉沒鏡廳 Boss 房入口（48.0m × 22.0m 水下石階）</p>
          </div>`,
        info: 'Glass-Tide Citadel Topology',
      });
    }
  }

  function openSystemMenu() {
    if (!menu || !dialogEl) return;
    keys.clear();
    velocity.set(0, 0, 0);
    renderMenuTab(activeMenuTab);
    if (!dialogEl.open) dialogEl.showModal();
  }

  if (dialogEl && menu) {
    dialogEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      if (action === 'close' || action === 'back') {
        dialogEl.close();
      } else if (menuTabs[action]) {
        renderMenuTab(action);
      } else if (action.startsWith('quality-')) {
        menuPrefs.quality = action.replace('quality-', '');
        syncSettings(dialogEl, menuPrefs);
      } else if (action.startsWith('toggle-')) {
        const k = action.replace('toggle-', '');
        if (k in menuPrefs) menuPrefs[k] = !menuPrefs[k];
        if (k === 'radar') $('#hud-minimap').style.display = menuPrefs.radar ? 'flex' : 'none';
        syncSettings(dialogEl, menuPrefs);
      }
    });
    dialogEl.addEventListener('input', (e) => {
      if (e.target.matches('input[type="range"]')) paintVolume(e.target);
    });
  }

  function getActiveObjective() {
    if (!tokenObtained) return { step: 1, label: '步驟 1：拍賣行調律信物', pos: citadel.tokenPos };
    if (!beamLocked) return { step: 2, label: '步驟 2：斷崖燈塔鎖定湖心', pos: citadel.lighthousePos };
    if (!valveCalibrated) return { step: 3, label: '步驟 3：鐘樓排水閥門校準', pos: citadel.valvePos };
    return { step: 4, label: '終點：南側沉沒鏡廳石階', pos: new T.Vector3(0, -0.3, 34.0) };
  }

  function updateUnlockHUD() {
    const s1 = tokenObtained ? '✓' : '待';
    const s2 = beamLocked ? '✓' : '待';
    const s3 = valveCalibrated ? '✓' : '待';
    const done = tokenObtained && beamLocked && valveCalibrated;
    $('#status-unlock').textContent = done
      ? '沉沒鏡廳已解鎖：水位退去，南側水下石階顯露！'
      : `解鎖進度：1.拍賣信物[${s1}] · 2.燈塔鎖心[${s2}] · 3.鐘樓退潮[${s3}]`;
  }

  function tryCalibrateValve() {
    if (valveCalibrated) {
      openNarrativeModal('巨型潮汐鐘樓排水閥門', '狀態：已校準', '閥門齒輪已恢復流暢嚙合，中空白色神殿石柱正隨著海風奏出穩定的 <strong>D 大調純五度（D–A）</strong>和聲，漲潮霧線永久壓回 <strong>1.1 m</strong>。');
      return false;
    }
    if (!tokenObtained) {
      showToast('無法操作步驟 3：請先前往東側拍賣行取得《潮汐調律信物》（步驟 1）！');
      return false;
    }
    if (!beamLocked) {
      showToast('無法操作步驟 3：請先前往西側外緣斷崖燈塔轉動光束鎖定湖心（步驟 2）！');
      return false;
    }
    const distValve = Math.hypot(playerPos.x - citadel.valvePos.x, playerPos.z - citadel.valvePos.z);
    if (distValve > 4.5) {
      showToast(`距離北側鐘樓排水閥門過遠（約 ${Math.round(distValve)}m），請走到鐘樓底座台座旁再操作！`);
      return false;
    }
    valveCalibrated = true;
    $('#status-valve').textContent = '鐘樓閥門：已校準 (D大調純五度)';
    audio.setState({ calibrated: true, flood: tideMode === 'flood' });
    audio.playCalibrateChime();
    updateUnlockHUD();
    openNarrativeModal(
      '【步驟 3 完成】排水閥門校準',
      'flag_f058_bell_valve_calibrated: true',
      '黃銅閥輪沉穩轉動，卡死在 <strong>11:58</strong> 的失調轟鳴戛然而止。高鹽霧線由 <strong>2.0 m 降至 1.1 m</strong>，中空石柱恢復為澄澈的 <strong>D 大調純五度</strong>海風和聲，南側沉沒鏡廳的 8 級水下石階已完全顯露！'
    );
    renderer.shadowMap.needsUpdate = true;
    return true;
  }

  function refreshValveButton(distValve) {
    const btn = $('#btn-valve');
    if (!btn) return;
    if (valveCalibrated) {
      btn.disabled = false;
      btn.classList.remove('locked');
      btn.classList.add('active');
      btn.textContent = '步驟 3 閥門：已校準 ✓';
      return;
    }
    if (!tokenObtained) {
      btn.disabled = true;
      btn.classList.add('locked');
      btn.textContent = '步驟 3 閥門（缺步驟 1）';
    } else if (!beamLocked) {
      btn.disabled = true;
      btn.classList.add('locked');
      btn.textContent = '步驟 3 閥門（缺步驟 2）';
    } else if (distValve > 4.5) {
      btn.disabled = true;
      btn.classList.add('locked');
      btn.textContent = `靠近鐘樓閥門 (${Math.round(distValve)}m)`;
    } else {
      btn.disabled = false;
      btn.classList.remove('locked');
      btn.textContent = '操作鐘樓排水閥門 [E]';
    }
  }

  // Input & camera drag + Shift Sprint + Space Jump
  const keys = new Set();
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') e.preventDefault();
    if (dialogEl?.open) {
      if (e.code === 'KeyM') dialogEl.close();
      return;
    }
    keys.add(e.code);
    if (e.code === 'Space' && isGrounded) {
      verticalVel = 6.2;
      isGrounded = false;
      return;
    }
    if (e.code === 'KeyM') {
      openSystemMenu();
      return;
    }
    if (e.code === 'KeyV') {
      thirdPerson = !thirdPerson;
      playerAvatar.setVisible(thirdPerson);
      showToast(thirdPerson ? '已切換為第三人稱視角' : '已切換為第一人稱視角', 1500);
    }
    if (e.code === 'KeyE') {
      const distToken = Math.hypot(playerPos.x - citadel.tokenPos.x, playerPos.z - citadel.tokenPos.z);
      const distLight = Math.hypot(playerPos.x - citadel.lighthousePos.x, playerPos.z - citadel.lighthousePos.z);
      const distValve = Math.hypot(playerPos.x - citadel.valvePos.x, playerPos.z - citadel.valvePos.z);
      const distRubbing = Math.hypot(playerPos.x - citadel.loreRubbingPos.x, playerPos.z - citadel.loreRubbingPos.z);
      const distLedger = Math.hypot(playerPos.x - citadel.loreLedgerPos.x, playerPos.z - citadel.loreLedgerPos.z);
      const distScratch = Math.hypot(playerPos.x - citadel.loreScratchPos.x, playerPos.z - citadel.loreScratchPos.z);

      if (distToken < 3.8 && !tokenObtained) {
        tokenObtained = true;
        audio.playCalibrateChime();
        updateUnlockHUD();
        openNarrativeModal(
          '獲得道具：《潮汐調律信物》',
          '【步驟 1 完成】東側拍賣行・私人封存室',
          '你在雕花屏風後方的暗金台座上取下了泛著微藍光澤的多面體結晶信物，旁邊靜靜放著一隻裝滿白石貝殼的舊木箱。<br/><br/>下一步：經西礁柱廊哨站前往<strong>外緣斷崖燈塔</strong>（⚠️ 留意紅名熱點 A／C），轉動燈室光束鎖定南側湖心。'
        );
        return;
      }
      if (distLight < 4.2 && !beamLocked) {
        if (!tokenObtained) {
          showToast('請先前往東側拍賣行取得《潮汐調律信物》（步驟 1）再操作燈塔！');
        } else {
          beamLocked = true;
          audio.playCalibrateChime();
          updateUnlockHUD();
          openNarrativeModal(
            '【步驟 2 完成】燈塔光束鎖定湖心',
            'flag_f058_lighthouse_beam_locked: true',
            '銅製轉盤發出低沉的齒輪咬合聲，頂層八角燈室的冰藍光柱正緩緩轉向，精準鎖定在南側鏡湖中央的<strong>沉沒鏡廳</strong>上方！<br/><br/>最後一步：返回北側高地<strong>巨型潮汐鐘樓</strong>，操作排水閥門退潮降霧。'
          );
        }
        return;
      }
      if (distValve < 4.5) {
        tryCalibrateValve();
        return;
      }
      if (distRubbing < 3.0) {
        openNarrativeModal(
          '環境線索：海鹽拓片石桌',
          '北側高地・潮汐神殿前庭',
          '石桌上壓著幾張以蜂蠟與海鹽結晶拓下的《鏡水》微雕草稿，角落註記：「<em>若鐘樓主閥重歸純五度（D–A），送往第 060 層的群青圓窗便也能與海風同頻。</em>」'
        );
        return;
      }
      if (distLedger < 3.0) {
        openNarrativeModal(
          '環境線索：中立商會拍賣帳冊',
          '東側路線・海鹽群青彩繪玻璃拍賣行',
          '厚重羊皮紙帳冊最後一頁寫著：「<em>壓軸拍品《鏡水》成交落槌之際，槌音與劍脊共振提前引發大潮。圈內銀貨兩訖，圈外生死自負。</em>」'
        );
        return;
      }
      if (distScratch < 3.2) {
        openNarrativeModal(
          '環境線索：柱廊紅名暗號刻痕',
          '西側路線・西礁柱廊哨站（⚠️ 熱點 A）',
          '被鹽蝕的矮牆背面留著幾道急促的短刀刻痕：「<em>霧起兩米，聽水聲辨位；白石長橋急停易滑半步。燈塔出口單線易堵。</em>」'
        );
        return;
      }
      const target = npcs.findNearest(playerPos);
      if (target) {
        openNarrativeModal(target.name, target.role, target.dialog);
        return;
      }
      const obj = getActiveObjective();
      const dObj = Math.round(Math.hypot(playerPos.x - obj.pos.x, playerPos.z - obj.pos.z));
      showToast(`距離目標過遠，請靠近互動設施或 NPC（目前目標「${obj.label}」約 ${dObj}m）`);
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => {
    keys.clear();
    velocity.set(0, 0, 0);
  });

  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  renderer.domElement.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
  });
  window.addEventListener('pointerup', () => (dragging = false));
  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    yaw -= (e.clientX - lastX) * 0.004;
    pitch = Math.max(-0.85, Math.min(0.85, pitch - (e.clientY - lastY) * 0.004));
    lastX = e.clientX;
    lastY = e.clientY;
  });

  // HUD controls
  document.querySelectorAll('[data-time]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-time]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const mode = btn.dataset.time;
      if (mode === 'noon') {
        clock.setHours(12.2);
        $('#status-time').textContent = '正午 6400K';
      } else if (mode === 'dusk') {
        clock.setHours(16.82);
        $('#status-time').textContent = '黃昏 3200K';
      } else {
        clock.setHours(22.5);
        $('#status-time').textContent = '星夜';
      }
      applyTimeLighting(mode);
    });
  });

  document.querySelectorAll('[data-tide]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-tide]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      tideMode = btn.dataset.tide;
      audio.setState({ calibrated: valveCalibrated, flood: tideMode === 'flood' });
      const mistH = valveCalibrated ? 1.1 : 2.0;
      $('#status-tide').textContent =
        tideMode === 'ebb' ? '退潮無霧 (0.20m)' : `漲潮濃霧 (${mistH.toFixed(1)}m)`;
      showToast(
        tideMode === 'flood'
          ? `漲潮來襲！水位上升、動態飄霧升高至 ${mistH.toFixed(1)}m，橋面轉濕滑（0.40m 側滑）。`
          : '退潮開始，水位回落至 0.20m，湖面薄霧散開。',
        2600
      );
      renderer.shadowMap.needsUpdate = true;
    });
  });

  $('#btn-valve').addEventListener('click', tryCalibrateValve);
  $('#btn-menu')?.addEventListener('click', openSystemMenu);
  $('#btn-boss-bgm')?.addEventListener('click', () => {
    const on = audio.toggleBossPreview();
    $('#btn-boss-bgm').classList.toggle('active', on);
    $('#btn-boss-bgm').textContent = on ? 'Boss 音軌：播放中' : 'Boss 音軌測試';
  });

  $('#btn-audio').addEventListener('click', () => {
    audioAutoStarted = true;
    const on = audio.toggle();
    menuPrefs.muted = !on;
    $('#btn-audio').classList.toggle('active', on);
    $('#btn-audio').textContent = on ? '空間聲景：開啟' : '開啟空間聲景';
  });

  try { enableAudioUI(); } catch {}
  const unlockOnGesture = () => {
    if (!audioAutoStarted) enableAudioUI();
    window.removeEventListener('pointerdown', unlockOnGesture);
    window.removeEventListener('keydown', unlockOnGesture);
  };
  window.addEventListener('pointerdown', unlockOnGesture, { once: true });
  window.addEventListener('keydown', unlockOnGesture, { once: true });

  // --- Live Topographic Mini-Map Renderer (labeled 地圖) ---
  const mmCanvas = $('#minimap-canvas');
  const mmCtx = mmCanvas ? mmCanvas.getContext('2d') : null;
  function drawMiniMap(obj, t) {
    if (!mmCtx) return;
    const W = 420;
    const H = 420;
    const toX = (wx) => W / 2 + wx * 3.85;
    const toY = (wz) => H / 2 + (wz - 2) * 3.85;

    mmCtx.clearRect(0, 0, W, H);
    mmCtx.fillStyle = tideMode === 'flood' ? '#132433' : '#0b1826';
    mmCtx.fillRect(0, 0, W, H);

    mmCtx.strokeStyle = 'rgba(76, 163, 221, 0.12)';
    mmCtx.lineWidth = 1;
    for (let i = 40; i < W; i += 40) {
      mmCtx.beginPath(); mmCtx.moveTo(i, 0); mmCtx.lineTo(i, H); mmCtx.stroke();
      mmCtx.beginPath(); mmCtx.moveTo(0, i); mmCtx.lineTo(W, i); mmCtx.stroke();
    }

    const rect = (cx, cz, rw, rd, col) => {
      mmCtx.fillStyle = col;
      mmCtx.fillRect(toX(cx - rw / 2), toY(cz - rd / 2), rw * 3.85, rd * 3.85);
    };
    rect(0, -22, 34, 30, '#3a4654');
    rect(32, 2, 22, 22, '#214c78');
    rect(30, 17, 6, 18, '#53606e');
    rect(0, 23, 64, 5.5, '#53606e');
    rect(0, 9.5, 11, 22, '#53606e');
    rect(-30, 0, 20, 20, '#46515e');
    rect(-34, 12, 5.2, 20, '#53606e');
    rect(-38, 24, 16, 16, '#46515e');
    rect(0, 34, 14, 16, tokenObtained && beamLocked && valveCalibrated ? '#2a5a4e' : '#1b2c3d');

    mmCtx.strokeStyle = '#4ca3dd';
    mmCtx.lineWidth = 2.5;
    mmCtx.beginPath();
    mmCtx.arc(toX(0), toY(-16), 11 * 3.85, 0, Math.PI * 2);
    mmCtx.stroke();

    mmCtx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
    mmCtx.lineWidth = 2;
    for (const [ax, az, r, tag] of [[-30, 0, 7.5, 'A'], [30, 15, 4.2, 'B'], [-38, 24, 7.0, 'C']]) {
      mmCtx.beginPath();
      mmCtx.arc(toX(ax), toY(az), r * 3.85, 0, Math.PI * 2);
      mmCtx.stroke();
      mmCtx.fillStyle = '#fca5a5';
      mmCtx.font = 'bold 18px sans-serif';
      mmCtx.textAlign = 'center';
      mmCtx.fillText(tag, toX(ax), toY(az) + 6);
    }

    mmCtx.fillStyle = '#e2e8f0';
    mmCtx.font = 'bold 17px "Noto Sans TC", sans-serif';
    mmCtx.textAlign = 'center';
    mmCtx.fillText('北・神殿/鐘樓', toX(0), toY(-24));
    mmCtx.fillText('拍賣行①', toX(32), toY(2) + 5);
    mmCtx.fillText('西哨站', toX(-30), toY(-11));
    mmCtx.fillText('燈塔②', toX(-38), toY(36));
    mmCtx.fillText('南・沉沒鏡廳', toX(0), toY(45));

    const ox = toX(obj.pos.x);
    const oy = toY(obj.pos.z);
    const pr = 9 + Math.sin(t * 5) * 3.5;
    mmCtx.strokeStyle = '#facc15';
    mmCtx.lineWidth = 3;
    mmCtx.beginPath();
    mmCtx.arc(ox, oy, pr, 0, Math.PI * 2);
    mmCtx.stroke();
    mmCtx.fillStyle = '#fef08a';
    mmCtx.beginPath();
    mmCtx.arc(ox, oy, 5.5, 0, Math.PI * 2);
    mmCtx.fill();

    const px = toX(playerPos.x);
    const py = toY(playerPos.z);
    mmCtx.save();
    mmCtx.translate(px, py);
    mmCtx.rotate(-yaw);
    mmCtx.fillStyle = '#52e0a8';
    mmCtx.beginPath();
    mmCtx.moveTo(0, -11);
    mmCtx.lineTo(7, 8);
    mmCtx.lineTo(0, 4);
    mmCtx.lineTo(-7, 8);
    mmCtx.closePath();
    mmCtx.fill();
    mmCtx.restore();
  }

  // --- Screen-Edge / On-Screen Objective Waypoint (collision-free below #hud-controls!) ---
  const wpEl = $('#hud-waypoint');
  const wpArrow = $('#wp-arrow');
  const wpLabel = $('#wp-label');
  const wpDist = $('#wp-dist');
  const controlsEl = $('#hud-controls');
  const topEl = $('#hud-top');
  const minimapEl = $('#hud-minimap');
  const bottomEl = $('#hud-bottom');
  const projVec = new T.Vector3();

  function updateWaypointHUD(obj) {
    if (!wpEl) return;
    const dist = Math.round(Math.hypot(playerPos.x - obj.pos.x, playerPos.z - obj.pos.z));
    wpLabel.textContent = obj.label;
    wpDist.textContent = `${dist}m`;

    projVec.set(obj.pos.x, obj.pos.y + 3.0, obj.pos.z).project(cam);
    const behind = projVec.z > 1.0;
    let sx = (projVec.x * 0.5 + 0.5) * innerWidth;
    let sy = (-projVec.y * 0.5 + 0.5) * innerHeight;
    if (behind) {
      sx = innerWidth - sx;
      sy = innerHeight - 120;
    }

    const wpRect = wpEl.getBoundingClientRect();
    const halfW = Math.max(96, (wpRect.width || 210) * 0.5);
    const halfH = Math.max(18, (wpRect.height || 36) * 0.5);

    const ctrlBottom = controlsEl ? controlsEl.getBoundingClientRect().bottom : 120;
    const topBottom = topEl ? topEl.getBoundingClientRect().bottom : 120;
    const safeTop = Math.max(ctrlBottom, topBottom) + halfH + 14;
    const clampedX = Math.max(halfW + 16, Math.min(innerWidth - halfW - 16, sx));

    // Keep waypoint strictly above bottom controls bar and right-bottom minimap!
    let safeBottom = (bottomEl ? bottomEl.getBoundingClientRect().top : innerHeight - 54) - halfH - 12;
    if (minimapEl) {
      const mmRect = minimapEl.getBoundingClientRect();
      if (clampedX + halfW > mmRect.left - 12) {
        safeBottom = Math.min(safeBottom, mmRect.top - halfH - 12);
      }
    }
    const clampedY = Math.max(safeTop, Math.min(Math.max(safeTop, safeBottom), sy));
    wpEl.style.left = `${clampedX}px`;
    wpEl.style.top = `${clampedY}px`;

    if (behind) wpArrow.textContent = '↓';
    else if (sx < halfW + 16) wpArrow.textContent = '←';
    else if (sx > innerWidth - halfW - 16) wpArrow.textContent = '→';
    else if (sy < safeTop) wpArrow.textContent = '↑';
    else wpArrow.textContent = '◆';
  }

  let prev = performance.now();
  let smoothFogDensity = 0.0016;
  let smoothFloodWet = 0.0;
  let smoothFov = baseFov;

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - prev) / 1000);
    const t = now / 1000;
    prev = now;

    if (sharedSky) {
      sharedSky.update(clock.tick(dt), dt);
      patchSharedSkyHorizon();
    }

    const forward = new T.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const move = new T.Vector3();
    if (keys.has('KeyW') || keys.has('ArrowUp')) move.add(forward);
    if (keys.has('KeyS') || keys.has('ArrowDown')) move.sub(forward);
    if (keys.has('KeyA') || keys.has('ArrowLeft')) move.sub(right);
    if (keys.has('KeyD') || keys.has('ArrowRight')) move.add(right);

    const sprinting = (keys.has('ShiftLeft') || keys.has('ShiftRight')) && move.lengthSq() > 0;
    const speed = sprinting ? 10.2 : 5.4;
    if (move.lengthSq() > 0) {
      move.normalize().multiplyScalar(speed);
      velocity.lerp(move, tideMode === 'flood' ? 0.14 : 0.35);
    } else {
      const damping = tideMode === 'flood' ? 0.88 : 0.72;
      velocity.multiplyScalar(damping);
    }
    playerPos.addScaledVector(velocity, dt);
    citadel.resolveCollision(playerPos, 0.48);

    // Smooth Space Jump & Gravity Physics
    const groundY = citadel.getFloorHeight(playerPos.x, playerPos.z) + 1.58;
    if (!isGrounded) {
      verticalVel -= 16.5 * dt;
      playerPos.y += verticalVel * dt;
      if (playerPos.y <= groundY) {
        playerPos.y = groundY;
        verticalVel = 0;
        isGrounded = true;
      }
    } else {
      playerPos.y += (groundY - playerPos.y) * Math.min(1, dt * 12);
    }

    // Smooth FOV sprint feedback (60° -> 66°)
    const targetFov = (cam.aspect < 1 ? 74 : baseFov) + (sprinting ? 6.0 : 0.0);
    if (Math.abs(targetFov - smoothFov) > 0.05) {
      smoothFov += (targetFov - smoothFov) * Math.min(1, dt * 8);
      cam.fov = smoothFov;
      cam.updateProjectionMatrix();
    }

    if (thirdPerson) {
      const camOffset = new T.Vector3(Math.sin(yaw) * 3.8 * Math.cos(pitch), 0.7 - Math.sin(pitch) * 2.2, Math.cos(yaw) * 3.8 * Math.cos(pitch));
      const desiredCam = playerPos.clone().add(camOffset);
      desiredCam.y = Math.max(citadel.getFloorHeight(desiredCam.x, desiredCam.z) + 0.45, desiredCam.y);
      citadel.resolveCollision(desiredCam, 0.35);
      cam.position.copy(desiredCam);
      cam.lookAt(playerPos.x, playerPos.y + 0.1, playerPos.z);
    } else {
      cam.position.copy(playerPos);
      cam.rotation.order = 'YXZ';
      cam.rotation.y = yaw;
      cam.rotation.x = pitch;
    }

    const speedMag = velocity.length();
    playerAvatar.update(t, playerPos, yaw, speedMag);

    const distToken = Math.hypot(playerPos.x - citadel.tokenPos.x, playerPos.z - citadel.tokenPos.z);
    const distLight = Math.hypot(playerPos.x - citadel.lighthousePos.x, playerPos.z - citadel.lighthousePos.z);
    const distValve = Math.hypot(playerPos.x - citadel.valvePos.x, playerPos.z - citadel.valvePos.z);
    const distRubbing = Math.hypot(playerPos.x - citadel.loreRubbingPos.x, playerPos.z - citadel.loreRubbingPos.z);
    const distLedger = Math.hypot(playerPos.x - citadel.loreLedgerPos.x, playerPos.z - citadel.loreLedgerPos.z);
    const distScratch = Math.hypot(playerPos.x - citadel.loreScratchPos.x, playerPos.z - citadel.loreScratchPos.z);
    refreshValveButton(distValve);

    const nearNpc = npcs.findNearest(playerPos);
    if (distToken < 3.8 && !tokenObtained) {
      $('#interact-prompt').textContent = '按 [E] 取得《潮汐調律信物》（步驟 1）';
      $('#interact-prompt').classList.add('show');
    } else if (distLight < 4.2 && !beamLocked) {
      $('#interact-prompt').textContent = tokenObtained
        ? '按 [E] 轉動燈塔光束鎖定湖心（步驟 2）'
        : '需先於拍賣行取得《潮汐調律信物》（步驟 1）';
      $('#interact-prompt').classList.add('show');
    } else if (distValve < 4.5 && !valveCalibrated) {
      $('#interact-prompt').textContent =
        tokenObtained && beamLocked
          ? '按 [E] 操作鐘樓排水閥門退潮降霧（步驟 3）'
          : '鐘樓排水閥門（需先完成步驟 1 與步驟 2）';
      $('#interact-prompt').classList.add('show');
    } else if (distRubbing < 3.0) {
      $('#interact-prompt').textContent = '按 [E] 閱讀「海鹽拓片石桌」';
      $('#interact-prompt').classList.add('show');
    } else if (distLedger < 3.0) {
      $('#interact-prompt').textContent = '按 [E] 閱讀「中立商會拍賣帳冊」';
      $('#interact-prompt').classList.add('show');
    } else if (distScratch < 3.2) {
      $('#interact-prompt').textContent = '按 [E] 檢視「紅名暗號刻痕」';
      $('#interact-prompt').classList.add('show');
    } else if (nearNpc) {
      $('#interact-prompt').textContent = `按 [E] 與 ${nearNpc.name} 對話`;
      $('#interact-prompt').classList.add('show');
    } else {
      $('#interact-prompt').classList.remove('show');
    }

    // Lighter balanced fog so sky color ALWAYS shows cleanly behind the drifting mist!
    const unlocked = tokenObtained && beamLocked && valveCalibrated;
    const targetTideLevel = unlocked ? -0.50 : (tideMode === 'flood' ? 2.00 : 0.20);
    const mistHeight = valveCalibrated ? 1.1 : 2.0;
    const targetWet = !unlocked && tideMode === 'flood' ? 1.0 : 0.0;
    smoothFloodWet += (targetWet - smoothFloodWet) * Math.min(1, dt * 2.2);

    const targetFog = !unlocked && tideMode === 'flood'
      ? (valveCalibrated ? 0.0022 : 0.0042)
      : (timeMode === 'night' ? 0.0012 : 0.00055);
    smoothFogDensity += (targetFog - smoothFogDensity) * Math.min(1, dt * 2.0);
    scene.fog.density = smoothFogDensity;

    const activeObj = getActiveObjective();
    updateWaypointHUD(activeObj);
    drawMiniMap(activeObj, t);
    $('#mm-coords').textContent = `${Math.round(playerPos.x)}, ${Math.round(playerPos.z)}`;

    citadel.update(t, dt, {
      tokenObtained,
      beamLocked,
      calibrated: valveCalibrated,
      dusk: twilight.value,
      floodWetness: smoothFloodWet,
    });
    npcs.update(t, playerPos);
    audio.updateSpatial(dt, playerPos, speedMag);

    lake.update(dt, targetTideLevel, mistHeight, twilight.value);
    lake.renderReflections(scene, cam);
    pipeline.render(scene, cam);
  }
  requestAnimationFrame(animate);
}
