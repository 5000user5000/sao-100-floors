// ai_assisted: true · human_reviewed: false
// The second playable hero: a swordswoman with long black hair, half cape and a longsword. Original design by the floor owner.
// She stands on the same bone names and rest pose as the first hero, so the shared clip library drives her as it is.
// Colour, roughness, metal and occlusion are kept per vertex; one image carries the face and the woven patterns.
import * as THREE from 'three';
import { tailor, fastenCape } from './yorin-cut.js';
import { finish } from './surface-finish.js';
import { getSmartGltfLoader } from '../../shared/models/rig-loader.js';
import { withFileUrl } from './disc/files.js';
import { createSurfaceQueue } from './yorin-parts.js';
import { createYorinMotion } from './yorin-motion.js';
import { createStrands } from './hero-strands.js';

const DIR = new URL('./models/disc/', import.meta.url), RIG = new URL('./hero-swordswoman.json', import.meta.url), SKIN = new URL('./textures/disc/swordswoman.webp', import.meta.url);
const read = (name) => withFileUrl(new URL(name, DIR), (u) => getSmartGltfLoader().loadAsync(u), { now: true });

// What hair and cloth may not enter: metres in the bone's own axes (y runs along the bone)
const SOLIDS = [
  ['Head', null, 0.092, [0, 0.055, 0.018], [0, 0.105, 0.012]], ['Head', null, 0.062, [0, -0.01, 0.03], [0, 0.02, 0.05]], ['Neck', 'Head', 0.058],
  ['Chest', null, 0.108, [-0.065, 0.1, 0.0], [0.065, 0.1, 0.0]], ['Chest', null, 0.095, [-0.055, 0.0, 0.012], [0.055, 0.0, 0.012]], ['Spine', null, 0.098, [-0.035, 0.04, 0], [0.035, 0.04, 0]], ['Pelvis', null, 0.118, [-0.045, 0.02, 0], [0.045, 0.02, 0]],
  ['ArmL', 'ForearmL', 0.062], ['ArmR', 'ForearmR', 0.062], ['ForearmL', 'HandL', 0.05], ['ForearmR', 'HandR', 0.05], ['ThighL', 'CalfL', 0.09], ['ThighR', 'CalfR', 0.09]
];

// Strands thinner than a pixel would only flicker, so with distance they melt into one tone
const FAR = /* glsl */ `
  float far = smoothstep(.0012, .0042, min(length(dFdx(vViewPosition)), length(dFdy(vViewPosition))));
  float pin = smoothstep(.18,.38,vMatter.y);
  vec3 strand = diffuseColor.rgb;
  strand *= .71 + .29*(1. - smoothstep(.02,.18,strand.r));
  strand = mix(strand, vec3(.010,.011,.014) + .36*strand, far);
  diffuseColor.rgb = mix(strand, diffuseColor.rgb, pin);
`;

const PAINT = /* glsl */ `
  float painted = 0.;
  if (vInk.x > 0.) {
    // Sweep the lid over the iris in the face island of this 4096px atlas.
    vec2 px = vInk*4096.;
    float x = abs(px.x-768.)-337.;
    float eyes = (1.-smoothstep(178.,214.,abs(x))) * smoothstep(491.,529.,px.y)
               * (1.-smoothstep(743.,762.,px.y)) * step(1.43,vBindHeight);
    float iris = (1.-smoothstep(72.,117.,abs(x+12.))) * smoothstep(568.,608.,px.y)
               * (1.-smoothstep(693.,723.,px.y));
    vec4 ink = texture2D(uSkin, vInk-vec2(eyes*iris*uEyes.y*(13./4096.),0.));
    float aa = max(2.,fwidth(px.y));
    if (eyes>0. && uEyes.x>0.) {
      float t = clamp(x/165.,-1.,1.);
      float line = mix(546.+61.*t*t-42.*t, 702.-68.*t*t-28.*t, uEyes.x);
      float edge = 13.*(1.-.62*t*t);
      float stroke = 1.-smoothstep(edge-aa,edge+aa,abs(px.y-line));
      float swept = 1.-smoothstep(line-aa,line+aa,px.y);
      float weight = eyes*smoothstep(0.,.18,uEyes.x);
      ink.a *= 1.-weight*max(swept,smoothstep(.70,.97,uEyes.x));
      ink = mix(ink,vec4(.033,.012,.009,1.),stroke*weight);
    }
    diffuseColor.rgb = mix(diffuseColor.rgb, ink.rgb, ink.a);
    painted = ink.a;
  }
  // Warm the lower face, keep a soft wedge of shadow under the fringe.
  float brow = smoothstep(1.509,1.555,vBindHeight) * vMatter.z;
  diffuseColor.rgb *= mix(vec3(1.),vec3(.99,.90,.84),vMatter.z * (1.-painted));
  diffuseColor.rgb *= mix(vec3(1.),vec3(.63,.47,.44),brow);
`;

// How freely each loose thing may swing; by chain name without its number or side
const LOOSE = {
  Fall: { drag: 1.8, rest: .55, stiff: .076, carry: .87, swing: [.46, .34, .36, .38, .4] }, Front: { carry: 0.86, swing: [0.45, 0.35, 0.35] }, Lock: { carry: 0.9, swing: [0.3, 0.3] }, Bang: { carry: 0.95, swing: [0.2] },
  Cape: { drag: 2, carry: 0.86, swing: [0.6, 0.45] }, Tail: { drag: 1.6, carry: 0.82, swing: [0.9, 0.55, 0.5] }
};

// The scabbard hangs outside the coat, and the hair outside the cape
const O = [0, 0, 0], PANELS = [
  ...['Side', 'Back'].flatMap((k) => [[`${k}1L`, `${k}2L`, 0.035, O, O, 'Scab'], [`${k}2L`, `${k}3L`, 0.035, O, O, 'Scab'], [`${k}3L`, null, 0.035, O, [0, 0.16, 0], 'Scab']]),
  ...[0, 1, 2, 3].flatMap((k) => [[`Cape${k}1`, `Cape${k}2`, 0.05, O, O, 'Fall'], [`Cape${k}2`, null, 0.05, O, [0, 0.1, 0], 'Fall']]),
  ...[0, 1, 2].flatMap((k) => [[`Cape${k}2`, `Cape${k + 1}2`, 0.045, O, O, 'Fall'], [`Cape${k}2`, `Cape${k + 1}2`, 0.045, [0, 0.09, 0], [0, 0.09, 0], 'Fall']])
];

/** Everything painted per vertex, plus a hair highlight that travels with the eye. */
function material(kind, skin, limbs) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: kind === 'hair' ? 0.55 : 0.9 });
  m.name = `swordswoman_${kind}`;
  const own = { uEyes: limbs.eyes, uSkin: { value: skin }, uLimbA: { value: limbs.a }, uLimbB: { value: limbs.b } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, own);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 _matter;\nvarying vec4 vMatter;\nvarying float vBindHeight;\nvarying vec2 vInk;\nvarying vec3 vFall;\nattribute vec2 ink;' + (kind === 'body' ? OUTSIDE : ''))
      // StandardMaterial has already combined the four bone transforms
      // (including both bind matrices) for the normal and the hair tangent.
      // Reuse the identical linear blend for position on this dense mesh.
      .replace('#include <skinning_vertex>', `
#ifdef USE_SKINNING
  transformed = (skinMatrix * vec4(transformed,1.)).xyz;
#endif
` + (kind === 'body' ? `\nfloat cloth = color.a; if (cloth > .05) { bool coat = cloth > .5; float share = smoothstep(.1, .5, coat ? (cloth - .5) * 2. : cloth * 2.); for (int i = coat ? 2 : 0; i < (coat ? 6 : 2); i++) transformed = clearOf(transformed, uLimbA[i].xyz, uLimbB[i].xyz, uLimbA[i].w, share); }` : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMatter = _matter; vInk = ink;\nvBindHeight = 0.;\n#ifdef USE_SKINNING\nvBindHeight = (bindMatrix * vec4(position,1.)).y;\n#endif')
      // hair runs downwards: gravity laid onto the surface, turned with the bones
      .replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\nvec3 fall = vec3(0., -1., 0.);\n#ifdef USE_SKINNING\nfall = (skinMatrix * vec4(fall, 0.)).xyz;\n#endif\nvFall = normalMatrix * fall;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vMatter;\nvarying float vBindHeight;\nvarying vec2 vInk;\nvarying vec3 vFall;\nuniform sampler2D uSkin; uniform vec2 uEyes;')
      .replace('#include <color_fragment>', `diffuseColor.rgb = vColor.rgb;\n${kind === 'hair' ? FAR : PAINT}`)
      .replace('#include <roughnessmap_fragment>', kind === 'hair' ? 'float roughnessFactor = mix(max(.48,vMatter.x), .94, far) * (1.-pin) + pin*.295;' : 'float roughnessFactor = roughness * vMatter.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * vMatter.y;')
      .replace('#include <aomap_fragment>', 'float shut = mix(.35, 1., vMatter.w); reflectedLight.indirectDiffuse *= shut; reflectedLight.indirectSpecular *= shut * shut;' + (kind === 'hair' ? `
{ // two bands across the strands (Kajiya-Kay): a clean one and a softer, tinted one further down
  vec3 N = normal, T = normalize(vFall - N * dot(N, vFall) + vec3(1e-5)), E = normalize(vViewPosition);
  float grain = (vMatter.z - .5) * (1. - far); vec3 lit = reflectedLight.directDiffuse * PI / max(diffuseColor.rgb, vec3(.004));
  vec3 sum = vec3(0.);
  #if NUM_DIR_LIGHTS > 0
    vec3 H = normalize(directionalLights[0].direction + E); vec3 T1 = normalize(T + N * (.10 + grain * .30)), T2 = normalize(T + N * (-.16 + grain * .42));
    float a = dot(T1, H), b = dot(T2, H);
    sum += lit * (pow(max(0., 1. - a * a), 90.) * .020 * vec3(1., .97, .95) + pow(max(0., 1. - b * b), 22.) * .012 * vec3(1., .78, .74));
  #endif
  vec3 S = normalize(vec3(.0, .82, .25) + E); float c = dot(normalize(T + N * (.02 + grain * .26)), S); // the sky, always a little above the eye
  sum += reflectedLight.indirectDiffuse * PI / max(diffuseColor.rgb, vec3(.004)) * pow(max(0., 1. - c * c), 46.) * .005;
  vec3 sheen = reflectedLight.directSpecular * .07 * (1. - far) + sum * vMatter.w * (.46 - .34 * far);
  reflectedLight.directSpecular = mix(sheen,reflectedLight.directSpecular,pin);
  reflectedLight.indirectSpecular *= mix(.24 * (1. - .6 * far),1.,pin);
}` : ` // skin lets some light through: warmer in the shade, never grey
float flesh = vMatter.z * (1. - .85 * painted); reflectedLight.indirectDiffuse *= mix(vec3(1.), vec3(1.14, 1.02, .98), flesh); reflectedLight.directDiffuse *= mix(vec3(1.), vec3(1.10, 1.02, .96), flesh); reflectedLight.indirectSpecular *= mix(.5, 1., vMatter.y) * (1. - .7 * flesh); reflectedLight.directSpecular *= 1. - .6 * flesh;`));
  };
  m.customProgramCacheKey = () => `f015-swordswoman-2-${kind}`;
  finish(m, kind);
  return m;
}

// Cloth over a moving limb: whatever the bones alone would leave inside an arm or a leg is moved out past its skin.
// Layers keep their order, because the space inside is squeezed, not cut off.
const LIMBS = [['ArmL', 'ForearmL', 0.07, 0], ['ForearmL', 'HandL', 0.046, 0], ['ThighL', 'CalfL', 0.086, 1], ['CalfL', 'FootL', 0.062, 1], ['ThighR', 'CalfR', 0.086, 1], ['CalfR', 'FootR', 0.062, 1]];
const OUTSIDE = `
uniform vec4 uLimbA[6]; uniform vec4 uLimbB[6];
vec3 clearOf(vec3 p, vec3 a, vec3 b, float r, float share) {
  vec3 d = b - a; float t = clamp(dot(p - a, d) / dot(d, d), 0., 1.); vec3 w = p - a - d * t; float l = length(w), R = r * 1.45;
  return l >= R || l < 1e-5 ? p : p + w / l * (r + (R - r) * l / R - l) * share;
}`;

/** Puts the pieces of one surface back together: they were cut only to keep every file small. */
function join(list, name) {
  const pick = (g, k) => g.attributes[k], total = list.reduce((n, g) => n + pick(g, 'position').count, 0), out = new THREE.BufferGeometry();
  for (const [k, to, size, norm] of [['position', 'position', 3, true], ['normal', 'normal', 3, true], ['color', 'color', 4, true], ['_matter', '_matter', 4, true], ['uv', 'ink', 2, true], ['skinIndex', 'skinIndex', 4, false], ['skinWeight', 'skinWeight', 4, true]]) {
    const first = pick(list[0], k); if (!first) continue;
    const src = (a) => a.isInterleavedBufferAttribute ? a.data.array : a.array, stride = first.isInterleavedBufferAttribute ? first.data.stride : first.itemSize, all = new (src(first).constructor)(total * stride);
    let at = 0; for (const g of list) { all.set(src(pick(g, k)), at); at += pick(g, k).count * stride; }
    out.setAttribute(to, stride === size ? new THREE.BufferAttribute(all, size, norm) : new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(all, stride), size, 0, norm));
  }
  const index = new Uint32Array(list.reduce((n, g) => n + g.index.count, 0)); let i = 0, base = 0;
  for (const g of list) { const a = g.index.array; for (let k = 0; k < a.length; k++) index[i + k] = a[k] + base; i += a.length; base += pick(g, 'position').count; }
  out.setIndex(new THREE.BufferAttribute(index, 1)); out.name = name;
  return out;
}

/** Same bone names and rest pose as the clips were made on: only the path of root and hips has to be fitted to her legs (a roll lifts the root). */
function fitClips(clips, scale) {
  return clips.map((c) => new THREE.AnimationClip(c.name, c.duration, c.tracks.filter((t) => !/\.scale$/.test(t.name) && (/\.quaternion$/.test(t.name) || /^(Root|Pelvis)\.position$/.test(t.name))).filter((t) => !/^(Back|Front|Side)\d/.test(t.name)).map((t) => {
    if (!/\.position$/.test(t.name)) return t;
    const k = t.clone(); k.values = k.values.map((v) => v * scale); return k;
  })));
}

export async function loadSwordswoman(clips) {
  const rig = await (await fetch(RIG)).json();
  const nodes = rig.bones.map((b) => { const n = new THREE.Bone(); n.name = b.name.replace(/\./g, ''); n.position.fromArray(b.t); n.quaternion.fromArray(b.r); return n; }), byName = new Map(nodes.map((n) => [n.name, n]));
  const model = new THREE.Group(); model.name = 'swordswoman';
  rig.bones.forEach((b, i) => (b.parent ? byName.get(b.parent.replace(/\./g, '')) : model).add(nodes[i]));
  const limbs = { eyes: {value:new THREE.Vector2()}, a: LIMBS.map((l) => new THREE.Vector4(0, 0, 0, l[2])), b: LIMBS.map(() => new THREE.Vector4()) };
  const inverse = rig.bones.map((b) => new THREE.Matrix4().fromArray(b.ibm)), skeleton = new THREE.Skeleton(nodes, inverse), pieces = { hair: [], body: [] }, frame = new THREE.Matrix4();
  const queue = createSurfaceQueue();
  const loadPart = async file => {
    const f = await read(file), jobs = [];
    f.scene.traverse(n => {
      if (!n.isMesh) return;
      n.updateWorldMatrix(true,false);
      const hair = /hair/.test(n.name);
      tailor(n.geometry,n.matrixWorld,hair);
      if (!hair) fastenCape(n.geometry,n.matrixWorld,nodes);
      jobs.push(queue.add(n.geometry,n.matrixWorld,hair));
      n.material.dispose();
    });
    await Promise.all(jobs);
    return f;
  };
  const [skin, sword, ...files] = await Promise.all([
    withFileUrl(SKIN, u => new THREE.TextureLoader().loadAsync(u), {now:true}),
    read('swordswoman_sword.glb'), ...rig.files.map(loadPart)
  ]).finally(queue.stop);
  skin.colorSpace = THREE.SRGBColorSpace; skin.flipY = false; skin.anisotropy = 8; skin.needsUpdate = true;
  for (const f of files) f.scene.traverse(n => {
    if (!n.isMesh) return;
    frame.copy(n.matrixWorld);
    pieces[/hair/.test(n.name) ? 'hair' : 'body'].push(n.geometry);
  });
  const meshes = Object.entries(pieces).filter(([, l]) => l.length).map(([kind, list]) => {
    const mesh = new THREE.SkinnedMesh(join(list, kind), material(kind, skin, limbs)); mesh.name = kind; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true;
    mesh.bind(skeleton, frame); model.add(mesh); return mesh; // the bind matrix also undoes the 16-bit packing
  });
  const weapon = new THREE.Group(); weapon.name = 'swordswoman_sword';
  sword.scene.updateMatrixWorld(true); sword.scene.traverse((n) => { if (n.isMesh) { const g = join([n.geometry], 'sword'), m = new THREE.Mesh(g, material('steel', skin, limbs)); m.applyMatrix4(n.matrixWorld); m.castShadow = m.receiveShadow = true; weapon.add(m); } });
  const arm = byName.get('ArmL'), cape = byName.get('CapeRoot'), armRest = arm.quaternion.clone().invert(), capeRest = cape.quaternion.clone(), turn = new THREE.Quaternion(), none = new THREE.Quaternion();
  const bone = (n) => byName.get(n);
  // every finger has its own three joints: the clips only know one bone for all four, so its bend is shared out
  const fists = ['L', 'R'].map((side) => ({ hand: bone('Hand' + side), all: bone('Fingers' + side), full: side === 'R', now: 0,
    joints: Object.entries(rig.closed).filter(([n]) => n.endsWith('.' + side)).map(([n, q]) => { const b = bone(n.replace('.', '')); return { b, finger: Number(n[1]), open: b.quaternion.clone(), shut: new THREE.Quaternion().fromArray(q) }; }) }));
  const y = new THREE.Vector3(), toModel = new THREE.Matrix4();
  const endpoints = LIMBS.flatMap(([a,b],i) => [
    { joint: bone(a), value: limbs.a[i] }, { joint: bone(b), value: limbs.b[i] }
  ]);
  const scabbard = bone('Scab1'), seam = [bone('Side2L'),bone('Side3L')];
  const axis = new THREE.Vector3(), outward = new THREE.Vector3(), lift = new THREE.Quaternion();
  // Capsule collisions can choose the inner side of the cloth on a long
  // stride. Keep the rigid sheath outside the left seam in pelvis space.
  function clearSeam() {
    const hip = scabbard.parent;
    axis.set(0,1,0).applyQuaternion(scabbard.quaternion);
    if (axis.y >= 0) return;
    let slope = axis.x / -axis.y;
    toModel.copy(hip.matrixWorld).invert();
    for (const joint of seam) {
      y.setFromMatrixPosition(joint.matrixWorld).applyMatrix4(toModel).sub(scabbard.position);
      if (y.y < -.075) slope = Math.max(slope, (y.x+.021) / -y.y);
    }
    outward.copy(axis);
    outward.x = Math.max(axis.x,Math.min(1.04,slope)*-axis.y);
    scabbard.quaternion.premultiply(lift.setFromUnitVectors(axis,outward.normalize()));
    scabbard.updateWorldMatrix(false,true);
  }
  return {
    model, meshes, weapon, grip: rig.grip, length: rig.length, height: rig.height, bone, triangles: [...meshes,...weapon.children].reduce((n,m) => n+m.geometry.index.count/3,0),
    controls: (still) => createYorinMotion(bone, still),
    animations: fitClips(clips, rig.legs),
    strands: (still) => createStrands({ model, bone, chains: Object.fromEntries(Object.entries(rig.chains).map(([n, c]) => [n, { ...c, ...LOOSE[n.replace(/[\dLR]+$/, '')] }])), still, solids: [...SOLIDS, ...PANELS], sheets: [['Fall0', 'Fall1', 'Fall2', 'Fall3', 'Fall4'], ['Cape0', 'Cape1', 'Cape2', 'Cape3']] }),
    /** The half cape is lifted by the arm under it. */
    dress() { turn.copy(arm.parent.quaternion).multiply(arm.quaternion).multiply(armRest); const a = 2 * Math.acos(Math.min(1, Math.abs(turn.w))); cape.quaternion.copy(none).slerp(turn, a > 0 ? Math.min(0.8, 1.2 / a) : 0).multiply(capeRest); }, // an arm held overhead slips out from under it
    /** Tells the cloth where arms and legs are; last, when every bone is in place. */
    feel() {
      clearSeam();
      model.updateWorldMatrix(true, false); toModel.copy(model.matrixWorld).invert();
      for (const point of endpoints) {
        y.setFromMatrixPosition(point.joint.matrixWorld).applyMatrix4(toModel);
        point.value.set(y.x,y.y,y.z,point.value.w);
      }
    },
    /** Right hand closed round the grip while `holding`; the left one follows the clip. */
    clench(dt, holding = true, motion) {
      limbs.eyes.value.set(motion.blink,motion.gaze);
      for (const f of fists) {
        const bend = Math.acos(THREE.MathUtils.clamp(y.set(0, 1, 0).applyQuaternion(f.all.quaternion).y, -1, 1)), want = f.full && holding ? 1 : THREE.MathUtils.clamp((bend - 0.35) / 1.25, 0, 0.92);
        f.now += (want - f.now) * (1 - Math.exp(-dt * 16));
        for (const j of f.joints) {
          const curl = f.full ? f.now : THREE.MathUtils.clamp(f.now+motion.curl*(.64+.09*j.finger),0,1);
          j.b.quaternion.slerpQuaternions(j.open,j.shut,curl);
        }
      }
    },
    /** Puts her longsword back into its scabbard, for when she carries something else. */
    sheathe() { weapon.position.fromArray(rig.sheath.at); weapon.quaternion.fromArray(rig.sheath.turn); bone('Scab1').add(weapon); },
    dispose() { skin.dispose(); weapon.traverse((n) => { n.geometry?.dispose(); n.material?.dispose(); }); },
    /** Seats the palm socket where her own fist closes. */
    seat(socket) { socket.position.fromArray(rig.palm.at); socket.quaternion.fromArray(rig.palm.turn); }
  };
}
