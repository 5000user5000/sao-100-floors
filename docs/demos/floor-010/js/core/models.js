// 第 10 層 Blender PBR 模型接入：由 models/MANIFEST.json 驅動（23 組、含 _low.glb）
// - 手機一律載入 _low.glb；桌機同樣使用 _low.glb（全套高模貼圖估計約 444 MB，會超出桌機 256 MB 貼圖預算）
// - 重複物件（鳥居、石燈籠、竹叢、民家、竹籬、紅楓、筍、矮叢）以 InstancedMesh 共用幾何與材質
// - 每個實例以 bounding box min.y 校正貼地（世界 Y = 0）
// - 依相機距離做分區可見性剔除，控制 Draw Calls
// - 載入失敗明確 console.error，不靜默吞掉
import * as THREE from 'three';
import { GLTFLoader } from '../../vendor/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../../vendor/libs/meshopt_decoder.module.js';

const MANIFEST_URL = './models/MANIFEST.json';
const MODEL_DIR = './models/';

// 擺放表：x, z, ry（弧度）, s（縮放）, phone（手機是否擺放）
const P = Math.PI;
export const PLACEMENTS = {
  f010_samurai_castle: [{ x: 27, z: 6, ry: -P / 2 }],
  f010_nobori_banner: [
    { x: 17.5, z: 12, ry: -P / 2 }, { x: 17.5, z: 0, ry: -P / 2 },
    { x: -6.5, z: -58, ry: 0.3 }, { x: 6.5, z: -58, ry: -0.3 },
  ],
  f010_torii_gate: [
    { x: 0, z: 30, ry: 0 }, { x: 0, z: 24, ry: 0, phone: false }, { x: 0, z: 18, ry: 0, phone: false },
    { x: 0, z: 12, ry: 0, phone: false }, { x: 0, z: 6, ry: 0 }, { x: 0, z: 0, ry: 0, phone: false },
    { x: 0, z: -52, ry: 0 },
  ],
  f010_dojo_arena: [{ x: 0, z: -84, ry: 0 }],
  f010_katana_rack: [{ x: -5.5, z: -66, ry: 0.6 }, { x: 5.5, z: -66, ry: -0.6, phone: false }],
  f010_bamboo_puppet: [{ x: -9, z: -80, ry: 0.5 }, { x: 9, z: -80, ry: -0.5 }],
  f010_takenoko_minka: [
    { x: -33, z: 16, ry: P / 2 }, { x: -34, z: 6, ry: P / 2, phone: false }, { x: -25, z: 2, ry: 0, phone: false },
    { x: -9.6, z: 36.4, ry: P / 2, s: 0.7, camZ0: 32 }, { x: 9.8, z: 36.8, ry: -P / 2, s: 0.7, camZ0: 32 },
    { x: -22.4, z: 38.2, ry: P / 2, s: 0.64, phone: false, camZ0: 32 }, { x: 23.2, z: 37.6, ry: -P / 2, s: 0.64, phone: false, camZ0: 32 },
    { x: -27.2, z: 19.2, ry: P / 2, s: 0.7, camZ0: 16 }, { x: 27.2, z: 19.2, ry: -P / 2, s: 0.7, phone: false, camZ0: 16 },
  ],
  f010_village_well: [{ x: -29, z: 11, ry: 0 }],
  f010_bamboo_shoots: [
    { x: -30, z: 8, ry: 0.4 }, { x: -27, z: 14, ry: 1.2 }, { x: -31, z: 19, ry: 2.1, phone: false },
  ],
  f010_wind_cliff: [{ x: 35, z: -30, ry: -P / 2 }],
  f010_stone_lantern: [
    { x: -4.2, z: 46, ry: 0 }, { x: 4.2, z: 46, ry: 0 },
    { x: -4.2, z: 36, ry: 0 }, { x: 4.2, z: 36, ry: 0 },
    { x: -3.8, z: 24, ry: 0 }, { x: 3.8, z: 24, ry: 0 },
    { x: -3.8, z: 12, ry: 0, phone: false }, { x: 3.8, z: 12, ry: 0, phone: false },
    { x: -12, z: -60, ry: 0 }, { x: 12, z: -60, ry: 0 },
    { x: -12, z: -84, ry: 0, phone: false }, { x: 12, z: -84, ry: 0, phone: false },
  ],
  f010_bamboo_grove: [
    { x: -12, z: 30, ry: 0.3, phone: false }, { x: 12, z: 28, ry: 1.1, phone: false },
    { x: -14, z: -8, ry: 2.0, phone: false }, { x: 14, z: -12, ry: 0.7 },
    { x: -16, z: -40, ry: 1.6, phone: false }, { x: 16, z: -42, ry: 2.6, phone: false },
    { x: -20, z: 48, ry: 0.9, phone: false }, { x: 20, z: 50, ry: 1.9, phone: false },
    { x: -11.5, z: -22, ry: 0.4, camZ1: 4 }, { x: 12.2, z: -29, ry: 1.8, phone: false, camZ1: 4 },
  ],
  f010_takegaki_fence: [
    { x: -8.5, z: 33, ry: P / 2 }, { x: 8.5, z: 33, ry: P / 2 },
    { x: -8.5, z: -24, ry: P / 2, phone: false }, { x: 8.5, z: -26, ry: P / 2, phone: false },
    { x: -36.4, z: -34, ry: 0, camZ1: 6 }, { x: -31.9, z: -34, ry: 0, camZ1: 6 },
    { x: -27.4, z: -34, ry: 0, camZ1: 6 }, { x: -22.9, z: -34, ry: 0, camZ1: 6 },
    { x: -18.4, z: -34, ry: 0, camZ1: 6 },
    { x: 4.5, z: -34, ry: 0, camZ1: 6 }, { x: 9.0, z: -34, ry: 0, camZ1: 6 },
    { x: 13.5, z: -34, ry: 0, camZ1: 6 }, { x: 18.0, z: -34, ry: 0, camZ1: 6 },
    { x: 22.5, z: -34, ry: 0, camZ1: 6 }, { x: 27.0, z: -34, ry: 0, camZ1: 6 },
    { x: 31.5, z: -34, ry: 0, camZ1: 6 }, { x: 36.0, z: -34, ry: 0, camZ1: 6 },
  ],
  f010_taiko_bridge: [{ x: -17, z: 18, ry: P / 2 }],
  f010_notice_board: [
    { x: -4.8, z: 42, ry: P },
    { x: 5.8, z: 24.2, ry: -P / 2 },
    { x: -31, z: 13, ry: P / 2, phone: false },
  ],
  f010_bamboo_planter: [{ x: 6.2, z: 43.5, ry: -0.4 }, { x: -6.6, z: 47, ry: 0.5, phone: false }],
  f010_bamboo_bush: [
    { x: 6.4, z: 40, ry: 0 }, { x: -7, z: 38, ry: 1 }, { x: 7.5, z: 20, ry: 2 },
    { x: -7.2, z: -2, ry: 0.5, phone: false }, { x: 8, z: -30, ry: 1.5, phone: false },
  ],
  f010_maple_accent: [
    { x: -10, z: 45, ry: 0.2 }, { x: 10.5, z: 39, ry: 1.4 },
    { x: 11, z: -20, ry: 2.2 }, { x: -11, z: -46, ry: 0.8, phone: false },
  ],
  f010_bamboo_hare: [{ x: -7.5, z: -14, ry: 1.2, phone: false }, { x: 8, z: -36, ry: -0.8, phone: false }],
  f010_aotake_snake: [{ x: 7.8, z: -8, ry: 2.4, phone: false }],
  f010_bamboo_monkey: [{ x: -8.5, z: -28, ry: 0.6, phone: false }],
  f010_mist_walker: [{ x: 6.5, z: -40, ry: P, phone: false }, { x: -6.5, z: -46, ry: 0.3, phone: false }],
  f010_bamboo_armor_warrior: [{ x: 8.5, z: -50, ry: P, phone: false }],
};

// 可見距離（公尺，從相機到擺放點）；未列者永遠顯示
// 分區可見性（手機）：相機 z 不在區間內時整組隱藏，壓低同畫面 Draw Calls
const PHONE_Z_BAND = {
  f010_dojo_arena: [-Infinity, -40],
  f010_bamboo_puppet: [-Infinity, -40],
  f010_katana_rack: [-Infinity, -36],
  f010_wind_cliff: [-70, 10],
  f010_samurai_castle: [-20, 24],
  f010_taiko_bridge: [-10, Infinity],
  f010_takenoko_minka: [-5, Infinity],
  f010_village_well: [-5, Infinity],
  f010_notice_board: [8, Infinity],
  f010_bamboo_planter: [28, Infinity],
  f010_maple_accent: [-50, Infinity],
  f010_bamboo_bush: [-8, Infinity],
  f010_takegaki_fence: [-40, Infinity],
  f010_bamboo_grove: [-20, 40],
  f010_stone_lantern: [-70, Infinity],
  f010_bamboo_hare: [-80, 8],
  f010_aotake_snake: [-80, 8],
  f010_bamboo_monkey: [-80, 8],
  f010_mist_walker: [-80, 8],
  f010_bamboo_armor_warrior: [-80, 8],
  f010_bamboo_puppet: [-80, -20],
};

const CULL_DISTANCE = {
  f010_stone_lantern: [70, 55],
  f010_bamboo_grove: [30, 65],
  f010_bamboo_bush: [55, 42],
  f010_maple_accent: [80, 60],
  f010_takegaki_fence: [60, 45],
  f010_bamboo_shoots: [60, 45],
  f010_nobori_banner: [90, 70],
  f010_bamboo_hare: [60, 45],
  f010_aotake_snake: [60, 45],
  f010_bamboo_monkey: [60, 45],
  f010_mist_walker: [65, 50],
  f010_bamboo_armor_warrior: [70, 55],
  f010_bamboo_puppet: [70, 55],
  f010_katana_rack: [60, 45],
  f010_bamboo_planter: [70, 55],
  f010_notice_board: [80, 48],
  f010_takenoko_minka: [78, 58],
};

function downscaleTexture(tex, maxSize) {
  const img = tex.image;
  if (!img || !img.width || !img.height) return;
  const big = Math.max(img.width, img.height);
  if (big <= maxSize) return;
  const k = maxSize / big;
  const w = Math.max(1, Math.round(img.width * k));
  const h = Math.max(1, Math.round(img.height * k));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, w, h);
  tex.image = canvas;
  tex.needsUpdate = true;
}

function collectParts(scene) {
  scene.updateMatrixWorld(true);
  const parts = [];
  scene.traverse((o) => {
    if (o.isMesh && o.geometry) parts.push({ geometry: o.geometry, material: o.material, matrix: o.matrixWorld.clone() });
  });
  return parts;
}

export async function loadManifestModels(root, { isPhone = false, onLoaded } = {}) {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const group = new THREE.Group();
  group.name = 'floor010-manifest-models';
  root.add(group);

  const res = await fetch(MANIFEST_URL);
  if (!res.ok) {
    console.error('[floor-010] MANIFEST.json load failed: HTTP', res.status, MANIFEST_URL);
    return { group, loaded: [], failed: ['MANIFEST'], cullables: [], templates: new Map(), updateVisibility() {} };
  }
  const manifest = await res.json();
  const models = Array.isArray(manifest.models) ? manifest.models : [];
  const loaded = [];
  const failed = [];
  const cullables = [];
  const missingPlacements = [];
  const templates = new Map();

  const shot = new URLSearchParams(location.search).get('shot');
  const PRIORITY = {
    town: ['f010_torii_gate', 'f010_stone_lantern', 'f010_notice_board', 'f010_takenoko_minka', 'f010_samurai_castle', 'f010_maple_accent', 'f010_bamboo_bush', 'f010_bamboo_planter', 'f010_bamboo_grove', 'f010_takegaki_fence'],
    '1': ['f010_torii_gate', 'f010_stone_lantern', 'f010_notice_board', 'f010_bamboo_grove', 'f010_maple_accent', 'f010_bamboo_bush', 'f010_takegaki_fence'],
    maze: ['f010_bamboo_grove', 'f010_takegaki_fence', 'f010_stone_lantern', 'f010_bamboo_hare', 'f010_aotake_snake', 'f010_bamboo_monkey', 'f010_mist_walker', 'f010_bamboo_armor_warrior', 'f010_wind_cliff'],
    boss: ['f010_dojo_arena', 'f010_bamboo_puppet', 'f010_stone_lantern', 'f010_katana_rack', 'f010_torii_gate', 'f010_nobori_banner'],
  };
  const firstIds = new Set(PRIORITY[shot] || PRIORITY.town);
  const first = models.filter((m) => firstIds.has(m.id));
  const rest = models.filter((m) => !firstIds.has(m.id));

  async function loadOne(m) {
    const file = m.lowFile || m.file;
    let lastErr = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const gltf = await loader.loadAsync(MODEL_DIR + file);
        return { m, file, gltf };
      } catch (err) {
        lastErr = err;
        console.warn('[floor-010] model load retry', m.id, file, 'attempt', attempt + 1, err);
        await new Promise((resolve) => setTimeout(resolve, 120 * (attempt + 1)));
      }
    }
    throw lastErr || new Error('model load failed: ' + file);
  }

  const results = [];
  results.push(...await Promise.allSettled(first.map(loadOne)));
  const restPromise = Promise.allSettled(rest.map(loadOne));

  const dummy = new THREE.Object3D();
  const box = new THREE.Box3();

  function ingest(batch, list) {
    batch.forEach((r, i) => {
    const m = list[i];
    if (r.status !== 'fulfilled') {
      failed.push(m.id);
      console.error('[floor-010] model load failed:', m.id, m.lowFile || m.file, r.reason);
      return;
    }
    const { gltf, file } = r.value;
    const spots = (PLACEMENTS[m.id] || []).filter((p) => !isPhone || p.phone !== false);
    const parts = collectParts(gltf.scene);
    if (!parts.length) {
      failed.push(m.id);
      console.error('[floor-010] model has no mesh:', m.id, file);
      return;
    }
    box.setFromObject(gltf.scene);
    const minY = Number.isFinite(box.min.y) ? box.min.y : 0;
    templates.set(m.id, { scene: gltf.scene, parts, minY, file });

    if (isPhone) {
      const seen = new Set();
      for (const part of parts) {
        for (const mat of [part.material].flat()) {
          if (!mat) continue;
          for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) {
            const t = mat[key];
            if (t && !seen.has(t)) { seen.add(t); downscaleTexture(t, 128); }
          }
        }
      }
    }

    if (!spots.length) {
      missingPlacements.push(m.id);
      return;
    }

    const n = spots.length;
    const meshes = parts.map((part) => {
      const im = new THREE.InstancedMesh(part.geometry, part.material, n);
      im.name = m.id;
      im.castShadow = false; // 靜態陰影快取：新增模型不投影，避免陰影通道 Draw Calls 與幀時間暴增
      im.receiveShadow = true;
      im.frustumCulled = true;
      return im;
    });

    spots.forEach((p, idx) => {
      const s = p.s ?? 1;
      dummy.position.set(p.x, -(minY * s), p.z);
      dummy.rotation.set(0, p.ry || 0, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      meshes.forEach((im, pi) => {
        const mat4 = new THREE.Matrix4().multiplyMatrices(dummy.matrix, parts[pi].matrix);
        im.setMatrixAt(idx, mat4);
      });
    });
    meshes.forEach((im) => { im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); group.add(im); });

    const cull = CULL_DISTANCE[m.id];
    cullables.push({
      id: m.id,
      meshes,
      spots: spots.map((p) => ({ x: p.x, z: p.z })),
      parts,
      base: spots.map((p) => ({
        x: p.x, z: p.z, ry: p.ry || 0, s: p.s ?? 1,
        camZ0: p.camZ0, camZ1: p.camZ1,
      })),
      minY,
      dist: cull ? cull[isPhone ? 1 : 0] : Infinity,
      lastKey: '',
    });
    loaded.push({ id: m.id, file, instances: n, minY: +minY.toFixed(3) });
    });
  }

  ingest(results, first);
  document.documentElement.dataset.manifest010 = loaded.length + '/' + models.length;
  onLoaded?.({ loaded, failed });
  const restResults = await restPromise;
  ingest(restResults, rest);

  const tmp = new THREE.Object3D();
  function updateVisibility(camera) {
    if (!camera) return;
    const cx = camera.position.x, cz = camera.position.z;
    for (const c of cullables) {
      const hasCamBand = c.base.some((p) => p.camZ0 != null || p.camZ1 != null);
      if (!Number.isFinite(c.dist) && !hasCamBand && !(isPhone && PHONE_Z_BAND[c.id])) continue;
      const band = PHONE_Z_BAND[c.id] && (isPhone || /hare|snake|monkey|mist_walker|armor_warrior|bamboo_puppet/.test(c.id))
        ? PHONE_Z_BAND[c.id]
        : (isPhone ? PHONE_Z_BAND[c.id] : null);
      const inBand = !band || (cz >= band[0] && cz <= band[1]);
      const vis = c.base.map((p) => {
        const camOk = (p.camZ0 == null || cz >= p.camZ0) && (p.camZ1 == null || cz <= p.camZ1);
        return camOk && inBand && Math.hypot(p.x - cx, p.z - cz) <= c.dist;
      });
      const key = vis.map((v) => (v ? 1 : 0)).join('');
      if (key === c.lastKey) continue;
      c.lastKey = key;
      let count = 0;
      c.base.forEach((p, idx) => {
        if (!vis[idx]) return;
        tmp.position.set(p.x, -(c.minY * p.s), p.z);
        tmp.rotation.set(0, p.ry, 0);
        tmp.scale.setScalar(p.s);
        tmp.updateMatrix();
        c.meshes.forEach((im, pi) => {
          im.setMatrixAt(count, new THREE.Matrix4().multiplyMatrices(tmp.matrix, c.parts[pi].matrix));
        });
        count++;
      });
      c.meshes.forEach((im) => {
        im.count = count;
        im.visible = count > 0;
        im.instanceMatrix.needsUpdate = true;
      });
    }
  }

  document.documentElement.dataset.manifest010 = loaded.length + '/' + models.length;
  if (failed.length) console.error('[floor-010] manifest models failed:', failed.join(','));
  onLoaded?.({ loaded, failed });
  return { group, loaded, failed, cullables, updateVisibility, missingPlacements, templates };
}
