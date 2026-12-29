// AI-assisted original floor implementation for @Angus20030.
// The floor keeper's generated character models (models/cast/*.glb), made from the
// 第 84 層角色概念圖 sheet, replacing the primitive cast once each file loads.
//
// Like hero-avatar.ts, the models come without a skeleton, so each is skinned at
// load time to the rig's own pivots and then copies the rotations that animateRig
// writes every frame:
//   people  — torso, two arms (shoulder→hand capsule, plus the held weapon or
//             shield), two legs (columns below the hip)
//   hound   — body and four legs (columns below each leg joint)
// Joint positions were measured on front and side views of each model, in the
// model's own metres after cleanup (feet at y = 0, facing +z). Models that hold
// the weapon in the left hand are mirrored, so the swing animation moves the
// blade and not the shield. If a file cannot load, the primitive figure stays.
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
// x is measured as seen from the front, so negative x is the figure's right side.
const PEOPLE = {
    ally: {
        file: 'companion', mirror: true,
        shoulders: [[-.29, 1.34], [.275, 1.34]], hands: [[-.375, .84], [.26, .86]],
        tips: [[-.46, .5], [.4, 1.18]], tipRadius: [.07, .15],
        armRadius: .1, hipY: .85, legX: [-.26, .2], legRadius: .14,
    },
    smith: {
        file: 'smith',
        shoulders: [[-.18, 1.4], [.22, 1.4]], hands: [[-.35, .87], [.4, .86]],
        tips: [[-.22, .71], null], tipRadius: [.08, 0],
        armRadius: .09, hipY: .85, legX: [-.16, .24], legRadius: .14,
    },
    astronomer: {
        // arms folded around the spyglass: they stay with the body
        file: 'astronomer', arms: false,
        shoulders: [[-.22, 1.32], [.2, 1.32]], hands: [[-.19, 1.16], [.24, .9]],
        armRadius: .08, hipY: .82, legX: [-.15, .13], legRadius: .12,
    },
    worker: {
        file: 'worker',
        shoulders: [[-.2, 1.38], [.2, 1.38]], hands: [[-.325, .85], [.29, .875]],
        tips: [null, [.29, .45]], tipRadius: [0, .1],
        armRadius: .085, hipY: .85, legX: [-.16, .15], legRadius: .13,
    },
    guard: {
        file: 'overseer',
        shoulders: [[-.35, 1.62], [.33, 1.62]], hands: [[-.59, .97], [.45, .95]],
        tips: [null, [-.05, .42]], tipRadius: [0, .08],
        armRadius: .14, hipY: 1.0, legX: [-.32, .25], legRadius: .17,
    },
    boss: {
        file: 'emperor', mirror: true,
        shoulders: [[-.33, 1.42], [.25, 1.42]], hands: [[-.51, 1.1], [.37, 1.05]],
        tips: [[-.575, .34], [.45, .4]], tipRadius: [.06, .2],
        armRadius: .12, hipY: .95, legX: [-.3, .2], legRadius: .15,
    },
};
// front left, front right, hind left, hind right: [x, z, y of the joint]
const HOUND = { file: 'hound', legs: [[-.15, .32, .46], [.15, .32, .46], [-.15, -.3, .45], [.15, -.3, .45]], legTop: .46, legRadius: .13 };
const smooth = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
};
const segment = new THREE.Line3(), closest = new THREE.Vector3(), point = new THREE.Vector3();
function capsule(p, a, b, radius) {
    segment.set(a, b);
    segment.closestPointToPoint(p, true, closest);
    return 1 - smooth(radius, radius + .045, closest.distanceTo(p));
}
// average depth of the surface around (x, y): where the joint sits front to back
function depthAt(position, x, y) {
    let sum = 0, n = 0;
    for (let i = 0; i < position.count; i++) {
        if (Math.abs(position.getX(i) - x) < .07 && Math.abs(position.getY(i) - y) < .07) {
            sum += position.getZ(i);
            n++;
        }
    }
    return n ? sum / n : 0;
}
function mirrorGeometry(geometry) {
    geometry.scale(-1, 1, 1);
    const index = geometry.index;
    if (index) {
        for (let i = 0; i < index.count; i += 3) {
            const a = index.getX(i + 1);
            index.setX(i + 1, index.getX(i + 2));
            index.setX(i + 2, a);
        }
        index.needsUpdate = true;
    }
    geometry.computeVertexNormals();
}
function skinPerson(geometry, spec) {
    const position = geometry.attributes.position;
    const flip = (p) => spec.mirror ? [-p[0], p[1]] : p;
    // after mirroring, side 0 is −x (shoulders[0], the shield arm) and side 1 is +x
    const pick = (pair) => spec.mirror ? [pair[1], pair[0]] : pair;
    const shoulders = pick(spec.shoulders).map(flip), hands = pick(spec.hands).map(flip);
    const tips = spec.tips ? pick(spec.tips).map(t => t && flip(t)) : [null, null];
    const tipRadius = spec.tipRadius ? pick(spec.tipRadius) : [0, 0];
    const legX = pick(spec.legX).map(x => spec.mirror ? -x : x);
    const v3 = ([x, y]) => new THREE.Vector3(x, y, depthAt(position, x, y));
    const S = shoulders.map(v3), H = hands.map(v3), T = tips.map(t => t ? v3(t) : null);
    const count = position.count;
    const index = new Uint16Array(count * 4), weight = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
        point.fromBufferAttribute(position, i);
        let arm = 0, side = 0;
        if (spec.arms !== false) {
            for (let s = 0; s < 2; s++) {
                // start the arm just below the shoulder so the joint blends into the torso
                const reach = point.y < S[s].y + .05 ? 1 : 1 - smooth(S[s].y + .05, S[s].y + .14, point.y);
                let w = capsule(point, S[s], H[s], spec.armRadius) * reach * smooth(.02, .09, Math.abs(point.x) - Math.abs(S[s].x) * .55);
                const tip = T[s];
                if (tip)
                    w = Math.max(w, capsule(point, H[s], tip, tipRadius[s]));
                if (w > arm) {
                    arm = w;
                    side = s;
                }
            }
        }
        const legSide = Math.abs(point.x - legX[0]) < Math.abs(point.x - legX[1]) ? 0 : 1;
        const leg = (1 - smooth(spec.hipY - .12, spec.hipY + .04, point.y)) * (1 - smooth(spec.legRadius, spec.legRadius + .05, Math.abs(point.x - legX[legSide])));
        const o = i * 4;
        // bones: 0 torso, 1 −x arm, 2 +x arm, 3 −x leg, 4 +x leg
        if (arm >= leg) {
            index[o] = 0;
            weight[o] = 1 - arm;
            index[o + 1] = 1 + side;
            weight[o + 1] = arm;
        }
        else {
            index[o] = 0;
            weight[o] = 1 - leg;
            index[o + 1] = 3 + legSide;
            weight[o + 1] = leg;
        }
    }
    geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(index, 4));
    geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4));
    return { S, legX, hipY: spec.hipY };
}
function skinHound(geometry, spec) {
    const position = geometry.attributes.position;
    const count = position.count;
    const index = new Uint16Array(count * 4), weight = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
        const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
        let best = 0, which = 0;
        spec.legs.forEach(([lx, lz, ly], k) => {
            const w = (1 - smooth(ly - .1, ly + .03, y)) * (1 - smooth(spec.legRadius, spec.legRadius + .05, Math.hypot(x - lx, (z - lz) * .9)));
            if (w > best) {
                best = w;
                which = k;
            }
        });
        const o = i * 4;
        index[o] = 0;
        weight[o] = 1 - best;
        index[o + 1] = 1 + which;
        weight[o + 1] = best;
    }
    geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(index, 4));
    geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4));
}
const TONE = .1;
const ARM_GAIN = .4, TWIST = .35;
const loaded = new Map();
function load(kind) {
    let promise = loaded.get(kind);
    if (promise)
        return promise;
    const spec = PEOPLE[kind];
    const file = spec ? spec.file : HOUND.file;
    promise = new GLTFLoader().loadAsync(new URL(`../models/cast/${file}.glb`, import.meta.url).href).then(gltf => {
        let source = null;
        gltf.scene.traverse(object => { if (!source && object instanceof THREE.Mesh)
            source = object; });
        if (!source)
            throw new Error(`${file}.glb has no mesh`);
        const mesh = source;
        mesh.updateWorldMatrix(true, false);
        const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
        if (!geometry.attributes.normal)
            geometry.computeVertexNormals();
        // The textures were brightened to read in the preview; under the floor's sun,
        // sky and exposure they need taking back down, and less metal sheen, or the
        // rust turns chalky.
        const material = mesh.material.clone();
        material.color.setScalar(TONE);
        material.metalness = 0;
        material.roughness = 1;
        if (!spec) {
            skinHound(geometry, HOUND);
            return {
                geometry, material, make() {
                    const body = new THREE.Bone(), root = new THREE.Bone();
                    root.add(body);
                    const legs = HOUND.legs.map(([x, z, y]) => { const b = new THREE.Bone(); b.position.set(x, y, z); root.add(b); return b; });
                    const holder = new THREE.Group();
                    holder.add(root);
                    return { holder, bones: [body, ...legs] };
                },
            };
        }
        if (spec.mirror)
            mirrorGeometry(geometry);
        const joints = skinPerson(geometry, spec);
        return {
            geometry, material, make() {
                const torso = new THREE.Bone(), root = new THREE.Bone();
                root.add(torso);
                // arms bind at the rig's resting outward tilt (±0.1 rad), so copying the
                // rig's rotation leaves the model's own arm pose unchanged at rest
                const arms = joints.S.map((s, i) => { const b = new THREE.Bone(); b.position.copy(s); b.rotation.z = (i ? 1 : -1) * .1; torso.add(b); return b; });
                const legs = joints.legX.map(x => { const b = new THREE.Bone(); b.position.set(x, joints.hipY, 0); root.add(b); return b; });
                const holder = new THREE.Group();
                holder.add(root);
                return { holder, bones: [torso, ...arms, ...legs] };
            },
        };
    });
    loaded.set(kind, promise);
    return promise;
}
const synced = [];
/** Swaps a rig's primitive figure for its generated model once the file has loaded. */
export function attachCastModel(rig, hidePrimitive) {
    load(rig.kind).then(built => {
        const { holder, bones } = built.make();
        const skinned = new THREE.SkinnedMesh(built.geometry, built.material);
        skinned.castShadow = true;
        skinned.receiveShadow = true;
        skinned.frustumCulled = false;
        holder.add(skinned);
        // models are in metres; only the boss keeps the rig's giant scale
        if (rig.kind !== 'boss')
            holder.scale.setScalar(1 / rig.root.scale.x);
        holder.updateMatrixWorld(true);
        skinned.bind(new THREE.Skeleton(bones));
        rig.root.add(holder);
        hidePrimitive();
        // limbs follow the rig's shoulders and hips (for the hound: front legs, then hind)
        const [body, ...limbs] = bones;
        const drivers = [rig.shoulders[0], rig.shoulders[1], rig.hips[0], rig.hips[1]];
        const hound = rig.kind === 'beast';
        synced.push(() => {
            if (!rig.root.visible)
                return;
            body.position.copy(rig.torso.position);
            if (hound) {
                body.rotation.copy(rig.torso.rotation);
                limbs.forEach((bone, i) => bone.rotation.copy(drivers[i].rotation));
                return;
            }
            // These meshes have the arms fused to the body, so a full swing tears the
            // skin between them. The arms take part of the swing and the upper body
            // twists into the strike, which reads as the same attack.
            const t = rig.torso.rotation, swing = rig.shoulders[1].rotation;
            body.rotation.set(t.x - Math.min(0, swing.x) * .08, t.y + swing.y * TWIST, t.z);
            limbs.forEach((bone, i) => {
                const d = drivers[i].rotation;
                if (i < 2)
                    bone.rotation.set(d.x * ARM_GAIN, d.y * ARM_GAIN, d.z);
                else
                    bone.rotation.copy(d);
            });
        });
    }).catch(error => console.warn(`Floor 084 cast model for ${rig.kind} unavailable, keeping the primitive figure`, error));
}
/** Copies this frame's rig pose onto every loaded model. */
export function syncCastModels() {
    for (const sync of synced)
        sync();
}
