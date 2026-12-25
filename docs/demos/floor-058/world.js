import * as T from 'three';
import { AincradClock } from '../../shared/sky/sky-core.js';
import { AincradSky, loadStarData, loadPreset } from '../../shared/sky/sky-render.js';
import { createMenu, settingsPanel, syncSettings, paintVolume } from '../../shared/aincrad-ui/menu.js';
import { getSmartGltfLoader } from '../floor-001/glb-rig-loader.js';
import { createProceduralTextures } from './textures.js?v=058-v8';
import { createGlassTidePipeline } from './lighting.js?v=058-v8';
import { buildGlassTideCitadel } from './citadel.js?v=058-v8';
import { createMirrorLake } from './lake.js?v=058-v8';
import { createFloor058NPCs, createPlayerAvatar } from './npcs.js?v=058-v8';
import { createFloor058Audio } from './audio.js?v=058-v8';

export function startFloor058() {
  const $ = (s) => document.querySelector(s);
  const scene = new T.Scene();
  const cam = new T.PerspectiveCamera(62, innerWidth / innerHeight, 0.08, 1200);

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
    cam.fov = cam.aspect < 1 ? 76 : 62;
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

  const hemi = new T.HemisphereLight(0xdcecff, 0xa8acb2, 1.05);
  const sun = new T.DirectionalLight(0xf6f9ff, 2.75);
  sun.position.set(-34, 48, 32);
  sun.castShadow = true;
  sun.shadow.mapSize.set(3072, 3072);
  Object.assign(sun.shadow.camera, { left: -65, right: 65, top: 65, bottom: -65, near: 1, far: 160 });
  sun.shadow.normalBias = 0.025;
  sun.shadow.bias = -0.0002;
  scene.add(hemi, sun);
  scene.fog = new T.FogExp2(0xb8cfe5, 0.0042);
  scene.background = new T.Color(0xaec8e4);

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
  const pipeline = createGlassTidePipeline(T, renderer, cam, twilight);

  // --- Shared Sky (docs/shared/sky/, RFC #305) ---
  const clock = new AincradClock();
  clock.setHours(12.2);
  let sharedSky = null;
  (async () => {
    try {
      await loadStarData();
      const preset = await loadPreset('./sky-preset-f058.json?v=058-v8');
      sharedSky = new AincradSky({ renderer, scene, camera: cam, preset, quality: 'medium' });
      sharedSky.update(clock.tick(0), 0);
      sharedSky.applyLighting({ sun, hemi, fog: scene.fog, distance: 120 });
      renderer.shadowMap.needsUpdate = true;
    } catch (err) {
      console.warn('[floor-058] Shared sky unavailable, keeping fallback atmosphere:', err);
    }
  })();

  // --- Shared PBR .glb Landmarks (docs/shared/models/ via floor-001 glb-rig-loader) ---
  try {
    const gltfLoader = getSmartGltfLoader();
    const placeLandmark = (url, { targetHeight, pos, rotY = 0, groundY }) => {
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
        (err) => console.warn('[floor-058] Landmark load skipped:', url, err)
      );
    };
    // North Tide Temple Teleport Gate Arch (grounded on Y=1.2m highland forecourt)
    placeLandmark('../../shared/models/landmarks/landmark_teleport_gate_arch.glb', {
      targetHeight: 8.5,
      pos: [0, 1.2, -16.5],
      rotY: 0,
      groundY: 1.2,
    });
    // South Sunken Mirror Hall Boss Room Bronze Double Doors (grounded at entrance stairs base)
    placeLandmark('../../shared/models/landmarks/landmark_boss_room_bronze_doors.glb', {
      targetHeight: 8.2,
      pos: [0, -1.7, 38.0],
      rotY: Math.PI,
      groundY: -1.7,
    });
  } catch (err) {
    console.warn('[floor-058] Smart GLTF loader unavailable:', err);
  }

  // Hero spawn: eye-height (1.58m above Y=1.2m terrace) in North Tide Temple safe-zone forecourt
  const playerPos = new T.Vector3(0, 2.78, -10.5);
  const velocity = new T.Vector3();
  let yaw = 0;
  let pitch = -0.02;
  let tideMode = 'ebb';
  let tokenObtained = false;
  let beamLocked = false;
  let valveCalibrated = false;
  let thirdPerson = false;

  // --- Shared System Menu (docs/shared/aincrad-ui/) ---
  const dialogEl = document.getElementById('window');
  const menuTabs = {
    settings: ['設定', 'SYSTEM'],
    journal: ['任務', 'QUEST'],
    map: ['拓撲', 'MAP'],
  };
  const menuPrefs = {
    quality: 'auto',
    show: true,
    skip: false,
    quiet: false,
    radar: true,
    muted: true,
    effects: 75,
    ambient: 75,
  };
  const menu = dialogEl ? createMenu(dialogEl, menuTabs, '58') : null;
  let activeMenuTab = 'settings';

  function renderMenuTab(id) {
    if (!menu) return;
    activeMenuTab = id;
    if (id === 'settings') {
      menu.render({ id, html: settingsPanel(menuPrefs), info: '琉璃汐城・系統設定' });
      syncSettings(dialogEl, menuPrefs);
    } else if (id === 'journal') {
      const s1 = tokenObtained ? '已完成' : '未完成';
      const s2 = beamLocked ? '已完成' : '未完成';
      const s3 = valveCalibrated ? '已完成' : '未完成';
      const boss = tokenObtained && beamLocked && valveCalibrated ? '已解鎖（可前往南側水下石階）' : '封印中（需依序完成 1 → 2 → 3）';
      menu.render({
        id,
        html: `<div style="padding:14px 4px;line-height:1.85;font-size:13px;">
          <p><strong>沉沒鏡廳三段式解鎖</strong></p>
          <p>1. 東側拍賣行取得《潮汐調律信物》：${s1}</p>
          <p>2. 西側斷崖燈塔轉動光束鎖定湖心：${s2}</p>
          <p>3. 北側潮汐鐘樓操作排水閥門退潮降霧：${s3}</p>
          <p style="margin-top:10px;color:#c9a96e;">狀態：${boss}</p>
        </div>`,
        info: 'Floor 058 主線進度',
      });
    } else {
      menu.render({
        id,
        html: `<div style="padding:14px 4px;line-height:1.85;font-size:13px;">
          <p><strong>北高南低拓撲與紅名熱點</strong></p>
          <p>• 北側高地：潮汐神殿（極小安全圈）／巨型潮汐鐘樓（步驟 3）</p>
          <p>• 東側路線：海鹽群青拍賣行（步驟 1）／凌空白石長橋（⚠️ 紅名夾擊 B・0.40m 側滑）</p>
          <p>• 西側路線：西礁柱廊哨站（⚠️ 紅名埋伏 A）／外緣斷崖燈塔（步驟 2・⚠️ 堵截 C）</p>
          <p>• 南側水下：沉沒鏡廳（48.0m × 22.0m Boss 房入口）</p>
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
        syncSettings(dialogEl, menuPrefs);
      }
    });
    dialogEl.addEventListener('input', (e) => {
      if (e.target.matches('input[type="range"]')) paintVolume(e.target);
    });
  }

  function updateUnlockHUD() {
    const s1 = tokenObtained ? '✓' : '待';
    const s2 = beamLocked ? '✓' : '待';
    const s3 = valveCalibrated ? '✓' : '待';
    const done = tokenObtained && beamLocked && valveCalibrated;
    $('#status-unlock').textContent = done
      ? '沉沒鏡廳已解鎖：南側水下石階顯露！'
      : `解鎖進度：1.拍賣信物[${s1}] · 2.燈塔鎖心[${s2}] · 3.鐘樓退潮[${s3}]`;
  }

  function toggleValveCalibration() {
    valveCalibrated = !valveCalibrated;
    $('#btn-valve').classList.toggle('active', valveCalibrated);
    $('#status-valve').textContent = valveCalibrated ? '鐘樓閥門：已校準 (D大調純五度)' : '鐘樓閥門：失調';
    audio.setState({ calibrated: valveCalibrated, flood: tideMode === 'flood' });
    audio.playCalibrateChime();
    if (tideMode === 'flood') {
      $('#status-tide').textContent = `漲潮濃霧 (${valveCalibrated ? '1.1' : '2.0'}m)`;
    }
    updateUnlockHUD();
  }

  // Input & camera drag
  const keys = new Set();
  window.addEventListener('keydown', (e) => {
    if (dialogEl?.open) {
      if (e.code === 'KeyM') dialogEl.close();
      return;
    }
    keys.add(e.code);
    if (e.code === 'KeyM') {
      openSystemMenu();
      return;
    }
    if (e.code === 'KeyV') {
      thirdPerson = !thirdPerson;
      playerAvatar.setVisible(thirdPerson);
    }
    if (e.code === 'KeyE') {
      const distToken = Math.hypot(playerPos.x - citadel.tokenPos.x, playerPos.z - citadel.tokenPos.z);
      const distLight = Math.hypot(playerPos.x - citadel.lighthousePos.x, playerPos.z - citadel.lighthousePos.z);
      const distValve = Math.hypot(playerPos.x - citadel.valvePos.x, playerPos.z - citadel.valvePos.z);
      if (distToken < 3.5 && !tokenObtained) {
        tokenObtained = true;
        audio.playCalibrateChime();
        updateUnlockHUD();
        return;
      }
      if (distLight < 3.5 && tokenObtained && !beamLocked) {
        beamLocked = true;
        audio.playCalibrateChime();
        updateUnlockHUD();
        return;
      }
      if (distValve < 3.5) {
        toggleValveCalibration();
        return;
      }
      const target = npcs.findNearest(playerPos);
      if (target) {
        $('#dlg-name').textContent = target.name;
        $('#dlg-text').textContent = target.dialog;
        $('#hud-dialog').classList.add('show');
      }
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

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

  let timeMode = 'noon';
  function applyTimeLighting(mode) {
    timeMode = mode;
    if (sharedSky) {
      sharedSky.update(clock.tick(0), 0);
      sharedSky.applyLighting({ sun, hemi, fog: scene.fog, distance: 120 });
    }
    if (mode === 'noon') {
      twilight.value = 0.0;
      sun.color.setHex(0xf6f9ff);
      sun.intensity = Math.max(sun.intensity, 2.75);
      hemi.color.setHex(0xdcecff);
      hemi.groundColor.setHex(0xa8acb2);
      hemi.intensity = Math.max(hemi.intensity, 1.05);
      scene.background.setHex(0xaec8e4);
      scene.fog.color.setHex(0xb8cfe5);
    } else if (mode === 'dusk') {
      // Keep winter dusk clearly above horizon: warm amber key + twilight violet/peach fill
      twilight.value = 0.45;
      sun.color.setHex(0xffb875);
      sun.intensity = Math.max(sun.intensity, 2.25);
      if (sun.position.y < 18) sun.position.set(-56, 22, 26);
      hemi.color.setHex(0xa892bf);
      hemi.groundColor.setHex(0xc48b63);
      hemi.intensity = Math.max(hemi.intensity, 0.98);
      scene.background.setHex(0x8a6d82);
      scene.fog.color.setHex(0xba8468);
    } else {
      twilight.value = 1.0;
      sun.color.setHex(0x7fa2c9);
      sun.intensity = Math.min(sun.intensity, 0.72);
      hemi.color.setHex(0x3a4b68);
      hemi.groundColor.setHex(0x1b222e);
      hemi.intensity = 0.55;
      scene.background.setHex(0x141b26);
      scene.fog.color.setHex(0x1a2433);
    }
    renderer.shadowMap.needsUpdate = true;
  }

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
        // 16:49 JST aligns winter outer horizon scattering with warm sunset orange-amber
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
      renderer.shadowMap.needsUpdate = true;
    });
  });

  $('#btn-valve').addEventListener('click', toggleValveCalibration);
  $('#btn-menu')?.addEventListener('click', openSystemMenu);
  $('#btn-boss-bgm')?.addEventListener('click', () => {
    const on = audio.toggleBossPreview();
    $('#btn-boss-bgm').classList.toggle('active', on);
    $('#btn-boss-bgm').textContent = on ? 'Boss 音軌：播放中' : 'Boss 音軌測試';
  });

  $('#btn-audio').addEventListener('click', () => {
    const on = audio.toggle();
    menuPrefs.muted = !on;
    $('#btn-audio').classList.toggle('active', on);
    $('#btn-audio').textContent = on ? '空間聲景：開啟' : '開啟空間聲景';
  });

  let prev = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - prev) / 1000);
    const t = now / 1000;
    prev = now;

    if (sharedSky) {
      sharedSky.update(clock.tick(dt), dt);
    }

    const forward = new T.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const move = new T.Vector3();
    if (keys.has('KeyW') || keys.has('ArrowUp')) move.add(forward);
    if (keys.has('KeyS') || keys.has('ArrowDown')) move.sub(forward);
    if (keys.has('KeyA') || keys.has('ArrowLeft')) move.sub(right);
    if (keys.has('KeyD') || keys.has('ArrowRight')) move.add(right);

    const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 9.2 : 5.4;
    if (move.lengthSq() > 0) {
      move.normalize().multiplyScalar(speed);
      velocity.lerp(move, tideMode === 'flood' ? 0.14 : 0.35);
    } else {
      const damping = tideMode === 'flood' ? 0.88 : 0.72;
      velocity.multiplyScalar(damping);
      if ($('#hud-dialog').classList.contains('show') && !npcs.findNearest(playerPos)) {
        $('#hud-dialog').classList.remove('show');
      }
    }
    playerPos.addScaledVector(velocity, dt);
    citadel.resolveCollision(playerPos, 0.48);

    const targetY = citadel.getFloorHeight(playerPos.x, playerPos.z) + 1.58;
    playerPos.y += (targetY - playerPos.y) * Math.min(1, dt * 12);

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
    const nearNpc = npcs.findNearest(playerPos);
    if (distToken < 3.5 && !tokenObtained) {
      $('#interact-prompt').textContent = '按 [E] 取得《潮汐調律信物》（步驟 1）';
      $('#interact-prompt').classList.add('show');
    } else if (distLight < 3.5 && !beamLocked) {
      $('#interact-prompt').textContent = tokenObtained
        ? '按 [E] 轉動燈塔光束鎖定湖心（步驟 2）'
        : '需先於拍賣行取得《潮汐調律信物》';
      $('#interact-prompt').classList.add('show');
    } else if (distValve < 3.5) {
      $('#interact-prompt').textContent = '按 [E] 操作鐘樓排水閥門退潮降霧（步驟 3）';
      $('#interact-prompt').classList.add('show');
    } else if (nearNpc) {
      $('#interact-prompt').textContent = `按 [E] 與 ${nearNpc.name} 對話`;
      $('#interact-prompt').classList.add('show');
    } else {
      $('#interact-prompt').classList.remove('show');
    }

    citadel.update(t, dt, { tokenObtained, beamLocked, calibrated: valveCalibrated, dusk: twilight.value });
    npcs.update(t, playerPos);
    audio.updateSpatial(dt, playerPos, speedMag);

    const unlocked = tokenObtained && beamLocked && valveCalibrated;
    const tideLevel = unlocked ? -0.35 : (tideMode === 'flood' ? 1.55 : 0.25);
    const mistHeight = valveCalibrated ? 1.1 : 2.0;
    lake.update(dt, tideLevel, mistHeight, twilight.value);
    lake.renderReflections(scene, cam);
    pipeline.render(scene, cam);
  }
  requestAnimationFrame(animate);
}
