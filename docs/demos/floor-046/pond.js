// 第 46 層｜殿前池水面：真實的平面反射 + 折射 + 菲涅耳 + Beer-Lambert 吸收
//
// 倒影的物理（boss.md §2，無魔法）：
//   * 反射：另一台鏡像相機把水面以上的世界畫進 reflRT（天空、殿宇、燈籠）。
//   * 折射：主相機把水面以下的世界（池壁、池底、贔屓）畫進 refrRT（連同深度圖）。
//   * 菲涅耳 F = F0 + (1-F0)(1-cosθ)^5：低角度斜看 F 很大，幾乎全是反射；高處陡看 F 小，透射占主導。
//   * 透射光走過水體 L 公尺，被吸收 exp(-σL)（紅光吸收最快）；L 由折射 RT 的深度圖與水面深度相減、
//     再用司乃耳定律換算成折射路徑。贔屓在 8–10 m 深，斜看時路徑長、被吸光，只剩反射；高處陡看路徑短，影子透得出來。
// 沒有任何「靠近就顯示」的判斷：可見性只來自上面的光學公式。
import * as THREE from 'three';
import { POND, PAL } from './config.js';

const VERT = /* glsl */`
uniform vec4 uBulge;      // xy = 水包中心, z = 高度, w = 半徑
uniform float uDraw;      // 池緣退水量（潛流拍岸）
uniform float uRadius;
varying vec3 vWorld;
varying vec3 vView;
varying float vBump;
#include <fog_pars_vertex>
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  float d = distance(wp.xz, uBulge.xy);
  float b = uBulge.z * exp(-d * d / (uBulge.w * uBulge.w));
  float r = length(wp.xz - vec2(${POND.x.toFixed(1)}, ${POND.z.toFixed(1)}));
  float rim = smoothstep(uRadius - 7.0, uRadius, r);
  wp.y += b - uDraw * rim;
  vBump = b;
  vWorld = wp.xyz;
  vec4 mv = viewMatrix * wp;
  vView = mv.xyz;
  vec4 mvPosition = mv;
  gl_Position = projectionMatrix * mv;
  #include <fog_vertex>
}`;

const FRAG = /* glsl */`
#include <common>
#include <packing>
uniform sampler2D tRefl; uniform sampler2D tRefr; uniform sampler2D tDepth; uniform sampler2D tNormals;
uniform mat4 reflMatrix;
uniform vec2 uRes;
uniform float uTime, uNear, uFar, uRipple, uCover;
uniform vec2 uRippleCenter;
uniform vec3 uWaterColor, uSunColor, uSunDir, uAbsorb;
uniform vec4 uBulge;
varying vec3 vWorld; varying vec3 vView; varying float vBump;
#include <fog_pars_fragment>
void main() {
  // 法線：兩層捲動的法線貼圖 + 漣漪 + 水包坡度
  vec2 p = vWorld.xz;
  vec3 n1 = texture2D(tNormals, p / 7.0 + vec2(uTime * 0.012, uTime * 0.007)).xyz * 2.0 - 1.0;
  vec3 n2 = texture2D(tNormals, p / 3.1 - vec2(uTime * 0.009, -uTime * 0.014)).xyz * 2.0 - 1.0;
  vec2 slope = (n1.xy + n2.xy) * 0.12;
  vec2 rv = p - uRippleCenter; float rd = length(rv) + 1e-3;
  float ringEnv = uRipple * exp(-rd * 0.07);
  slope += ringEnv * sin(rd * 2.4 - uTime * 7.0) * 0.16 * (rv / rd);
  vec2 bv = p - uBulge.xy; slope -= 2.0 * bv / (uBulge.w * uBulge.w) * vBump * 0.5;
  vec3 N = normalize(vec3(slope.x, 1.0, slope.y));
  vec3 V = normalize(cameraPosition - vWorld);
  float cosI = clamp(dot(N, V), 0.02, 1.0);
  // 菲涅耳（Schlick, n_water = 1.333 → F0 ≈ 0.02）
  float F = 0.02 + 0.98 * pow(1.0 - cosI, 5.0);
  F = clamp(F + uCover * (1.0 - F) , 0.0, 1.0);   // 漣漪遮蔽：水面被擾亂，等同鏡面化
  // 反射
  vec4 ruv = reflMatrix * vec4(vWorld, 1.0);
  ruv.xy += slope * 0.9 * ruv.w;
  vec3 refl = texture2DProj(tRefl, ruv).rgb;
  // 折射 + 吸收
  vec2 suv = gl_FragCoord.xy / uRes;
  vec2 duv = suv + slope * 0.06;
  float zWater = -vView.z;
  float zS = -perspectiveDepthToViewZ(texture2D(tDepth, duv).x, uNear, uFar);
  if (zS < zWater) { duv = suv; zS = -perspectiveDepthToViewZ(texture2D(tDepth, duv).x, uNear, uFar); }
  vec3 under = texture2D(tRefr, duv).rgb;
  float sinT = sqrt(max(1.0 - cosI * cosI, 0.0)) / 1.333;
  float cosT = sqrt(max(1.0 - sinT * sinT, 0.0));
  float path = max(zS - zWater, 0.0) / max(-normalize(vView).z, 0.15) * (cosI / cosT);
  vec3 T = exp(-uAbsorb * path);
  float sunLit = 0.55 + 0.45 * clamp(dot(N, normalize(uSunDir)), 0.0, 1.0);
  vec3 deep = uWaterColor * sunLit;                         // 水體本色（天青 0x2a4a48）
  vec3 trans = under * T + deep * (1.0 - T);
  vec3 col = mix(trans, refl, F);
  // 太陽高光
  vec3 H = normalize(normalize(uSunDir) + V);
  col += uSunColor * pow(max(dot(N, H), 0.0), 320.0) * 0.9 * (1.0 - uCover * 0.5);
  // 水包浪頭泡沫
  float foam = smoothstep(0.08, 0.5, vBump);
  col = mix(col, vec3(0.78, 0.8, 0.77), foam * 0.55);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

export function createPond(renderer, camera, sunDir) {
  const tl = new THREE.TextureLoader();
  const normals = tl.load('./textures/waternormals.png');
  normals.wrapS = normals.wrapT = THREE.RepeatWrapping; // 法線貼圖：線性空間
  normals.colorSpace = THREE.NoColorSpace;

  const size = new THREE.Vector2(); renderer.getDrawingBufferSize(size);
  const mk = (scale, depth) => {
    const rt = new THREE.WebGLRenderTarget(Math.max(2, Math.round(size.x * scale)), Math.max(2, Math.round(size.y * scale)), { type: THREE.HalfFloatType });
    if (depth) { rt.depthTexture = new THREE.DepthTexture(rt.width, rt.height); rt.depthTexture.type = THREE.UnsignedIntType; }
    return rt;
  };
  const reflRT = mk(0.5, false);
  const refrRT = mk(0.5, true);

  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    tRefl: { value: null }, tRefr: { value: null }, tDepth: { value: null }, tNormals: { value: normals },
    reflMatrix: { value: new THREE.Matrix4() }, uRes: { value: size.clone() },                                  // 畫面（drawing buffer）尺寸：gl_FragCoord 用的是畫面像素，不是半解析度 RT
    uTime: { value: 0 }, uNear: { value: camera.near }, uFar: { value: camera.far }, uRipple: { value: 0 }, uCover: { value: 0 },
    uRippleCenter: { value: new THREE.Vector2() },
    uWaterColor: { value: new THREE.Color(PAL.waterColor) }, uSunColor: { value: new THREE.Color(PAL.sunColor) },
    uSunDir: { value: sunDir.clone().normalize() },
    uAbsorb: { value: new THREE.Vector3(0.24, 0.078, 0.064) },      // 每公尺吸收（R, G, B）：紅光衰減最快
    uBulge: { value: new THREE.Vector4(0, 0, 0, 2.4) }, uDraw: { value: 0 }, uRadius: { value: POND.r },
  }]);
  uniforms.tRefl.value = reflRT.texture; uniforms.tRefr.value = refrRT.texture; uniforms.tDepth.value = refrRT.depthTexture; // RT 貼圖不能經 mergeUniforms 複製，所以合併後再指定
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, fog: true });
  const ring = new THREE.RingGeometry(0.001, POND.r + 0.6, 128, 48); ring.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(ring, mat);
  mesh.position.set(POND.x, POND.waterY, POND.z); mesh.name = 'pond-water'; mesh.frustumCulled = false;

  const mirror = new THREE.PerspectiveCamera();
  const planeRefl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -POND.waterY - 0.02);
  const planeRefr = new THREE.Plane(new THREE.Vector3(0, -1, 0), POND.waterY + 0.02);
  const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const v = { pos: new THREE.Vector3(), dir: new THREE.Vector3(), up: new THREE.Vector3() };

  function resize() {
    renderer.getDrawingBufferSize(size);
    reflRT.setSize(Math.max(2, Math.round(size.x * 0.5)), Math.max(2, Math.round(size.y * 0.5)));
    refrRT.setSize(Math.max(2, Math.round(size.x * 0.5)), Math.max(2, Math.round(size.y * 0.5)));
    uniforms.uRes.value.copy(size);
  }

  // 每幀先畫反射、折射兩張圖，再由主流程畫畫面（水面本身在這兩趟隱藏）
  function renderPasses(scene) {
    uniforms.uNear.value = camera.near; uniforms.uFar.value = camera.far;
    const prevTarget = renderer.getRenderTarget(), prevShadowAuto = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    mesh.visible = false;
    camera.updateMatrixWorld();
    camera.getWorldPosition(v.pos); camera.getWorldDirection(v.dir); v.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    const wy = POND.waterY;
    mirror.position.set(v.pos.x, 2 * wy - v.pos.y, v.pos.z);
    mirror.up.set(v.up.x, -v.up.y, v.up.z);
    mirror.lookAt(v.pos.x + v.dir.x, 2 * wy - (v.pos.y + v.dir.y), v.pos.z + v.dir.z);
    mirror.fov = camera.fov; mirror.aspect = camera.aspect; mirror.near = camera.near; mirror.far = camera.far;
    mirror.updateProjectionMatrix(); mirror.updateMatrixWorld();
    uniforms.reflMatrix.value.copy(bias).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);

    renderer.clippingPlanes = [planeRefl];
    renderer.setRenderTarget(reflRT); renderer.clear(); renderer.render(scene, mirror);
    renderer.clippingPlanes = [planeRefr];
    renderer.setRenderTarget(refrRT); renderer.clear(); renderer.render(scene, camera);
    renderer.clippingPlanes = [];
    renderer.setRenderTarget(prevTarget);
    mesh.visible = true;
    renderer.shadowMap.autoUpdate = prevShadowAuto;
  }

  function dispose() {
    reflRT.dispose(); refrRT.dispose(); refrRT.depthTexture.dispose(); normals.dispose(); ring.dispose(); mat.dispose();
  }
  return { mesh, uniforms, renderPasses, resize, dispose };
}
