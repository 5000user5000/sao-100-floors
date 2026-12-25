// 素材索引的 3D 預覽。只在打開模型時才載入；頁面的 importmap 要提供 three 與 three/addons/。
// ai_assisted: true · human_reviewed: false

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

const TRANSCODER = `https://cdn.jsdelivr.net/npm/three@0.${THREE.REVISION}.0/examples/jsm/libs/basis/`;
let view, current = 0;

// 整頁共用一個 WebGL 畫面，連續翻看模型時不會一直新增。
function setup() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  const key = new THREE.DirectionalLight(0xffe2b0, 1.6);
  key.position.set(2, 4, 3);
  scene.add(key);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.addEventListener('start', () => { controls.autoRotate = false; });
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(new KTX2Loader().setTranscoderPath(TRANSCODER).detectSupport(renderer));
  const resize = new ResizeObserver(([{ contentRect: { width, height } }]) => {
    if (!width || !height) return;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  });
  return { renderer, scene, camera, controls, loader, resize, model: null };
}

function release(root) {
  root?.traverse(({ geometry, material, skeleton }) => {
    geometry?.dispose();
    skeleton?.dispose();
    for (const item of [material].flat()) {
      for (const value of Object.values(item ?? {})) if (value?.isTexture) { value.dispose(); value.source.data?.close?.(); }
      item?.dispose();
    }
  });
  root?.removeFromParent();
}

export function hideModel() {
  current++;
  if (!view) return;
  view.renderer.setAnimationLoop(null);
  view.resize.disconnect();
  view.renderer.domElement.remove();
  release(view.model);
  view.model = null;
}

// 回傳 { triangles, size: [寬, 高, 深], clips }；期間又打開別的模型時回傳 null。
export async function showModel(host, url, { onProgress = () => {}, still = false } = {}) {
  hideModel();
  const mine = current;
  view ??= setup();
  const { renderer, scene, camera, controls, loader, resize } = view;
  const gltf = await loader.loadAsync(url, ({ loaded, total }) => { if (mine === current) onProgress(total ? Math.min(loaded / total, 1) : 0); });
  if (mine !== current) { release(gltf.scene); return null; }

  const root = view.model = gltf.scene, box = new THREE.Box3().setFromObject(root), sphere = box.getBoundingSphere(new THREE.Sphere());
  if (box.isEmpty()) throw new Error('模型沒有可顯示的內容');
  let triangles = 0;
  root.traverse(({ isMesh, isInstancedMesh, count, geometry }) => {
    if (isMesh) triangles += (geometry.index?.count ?? geometry.attributes.position.count) / 3 * (isInstancedMesh ? count : 1);
  });
  const radius = sphere.radius || 1;
  scene.add(root);
  host.append(renderer.domElement);
  resize.observe(host);
  camera.near = radius / 100;
  camera.far = radius * 30;
  // 直式畫面以寬度為準，模型才不會被切掉。
  const half = THREE.MathUtils.degToRad(camera.fov / 2), narrow = Math.min(half, Math.atan(Math.tan(half) * host.clientWidth / host.clientHeight));
  camera.position.copy(sphere.center).add(new THREE.Vector3(0.6, 0.32, 1).normalize().multiplyScalar(radius / Math.sin(narrow)));
  camera.updateProjectionMatrix();
  controls.target.copy(sphere.center);
  controls.minDistance = radius * 0.2;
  controls.maxDistance = radius * 12;
  controls.autoRotate = !still;
  controls.autoRotateSpeed = 1.4;

  const idle = still ? null : gltf.animations.find(({ name }) => /idle/i.test(name)), mixer = idle && new THREE.AnimationMixer(root), clock = new THREE.Clock();
  mixer?.clipAction(idle).play();
  renderer.setAnimationLoop(() => {
    mixer?.update(clock.getDelta());
    controls.update();
    renderer.render(scene, camera);
  });
  return { triangles: Math.round(triangles), size: box.getSize(new THREE.Vector3()).toArray(), clips: gltf.animations.length };
}
