// AI-assisted original floor implementation for @Angus20030.
// Loads the floor keeper's original player model (models/star-rivet-swordsman.glb)
// and drives it with the existing procedural rig.
//
// The model ships as a static T-pose mesh with no skeleton, so this file skins it
// at load time: every vertex is weighted to one of five bones (torso, two arms,
// two legs) by its distance to the limb axes, then the bones copy the rotations
// that animateRig already writes to the kitbash rig each frame. The mantle and the
// hip scabbard sit away from the arm and leg axes, so they stay on the torso.
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const HEIGHT = 1.72;
// Joints of the T-pose model after scaling to HEIGHT, measured from its vertices.
const SHOULDER = { x: .20, y: 1.38 };
const HAND = { x: .84, y: 1.15 };
const HIP = { x: .10, y: .90 };
const ARM_RADIUS = .12, LEG_HALF_WIDTH = .21;
const ARM_DROP = Math.atan2(SHOULDER.y - HAND.y, HAND.x - SHOULDER.x);
const smooth = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
};
function skin(geometry, armZ) {
    const position = geometry.attributes.position;
    const count = position.count;
    const index = new Uint16Array(count * 4);
    const weight = new Float32Array(count * 4);
    const axis = new THREE.Vector2(HAND.x - SHOULDER.x, HAND.y - SHOULDER.y);
    const length = axis.length();
    axis.normalize();
    for (let i = 0; i < count; i++) {
        const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
        const side = x < 0 ? 0 : 1;
        // arm: projection onto the shoulder-to-hand axis, then radial falloff
        const dx = Math.abs(x) - SHOULDER.x, dy = y - SHOULDER.y;
        const along = dx * axis.x + dy * axis.y;
        const radial = Math.hypot(dx - along * axis.x, dy - along * axis.y, z - armZ);
        const arm = along > length + .2 ? 0 : smooth(-.03, .07, along) * (1 - smooth(ARM_RADIUS, ARM_RADIUS + .05, radial));
        // leg: below the hip, inside the leg column, split left and right
        const leg = (1 - smooth(HIP.y - .14, HIP.y + .06, y)) * (1 - smooth(LEG_HALF_WIDTH, LEG_HALF_WIDTH + .05, Math.abs(x)));
        const across = smooth(-.035, .035, x);
        const o = i * 4;
        // bones: 0 torso, 1 left arm, 2 right arm, 3 left leg, 4 right leg
        const limb = Math.max(arm, leg);
        index[o] = 0;
        weight[o] = 1 - limb;
        if (arm >= leg) {
            index[o + 1] = 1 + side;
            weight[o + 1] = arm;
        }
        else {
            index[o + 1] = 3;
            weight[o + 1] = leg * (1 - across);
            index[o + 2] = 4;
            weight[o + 2] = leg * across;
        }
    }
    geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(index, 4));
    geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4));
}
export async function loadHeroAvatar(rig, url, onReady) {
    const gltf = await new GLTFLoader().loadAsync(url.href);
    let source = null;
    gltf.scene.traverse(object => { if (!source && object instanceof THREE.Mesh)
        source = object; });
    if (!source)
        throw new Error('hero model has no mesh');
    const mesh = source;
    mesh.updateWorldMatrix(true, false);
    const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    const scale = HEIGHT / (box.max.y - box.min.y);
    geometry.translate(-(box.min.x + box.max.x) / 2, -box.min.y, 0).scale(scale, scale, scale);
    if (!geometry.attributes.normal)
        geometry.computeVertexNormals();
    // average depth of the hands sets the arm axis
    const position = geometry.attributes.position;
    let armZ = 0, hands = 0;
    for (let i = 0; i < position.count; i++) {
        if (Math.abs(position.getX(i)) > HAND.x - .2) {
            armZ += position.getZ(i);
            hands++;
        }
    }
    armZ = hands ? armZ / hands : 0;
    skin(geometry, armZ);
    const material = mesh.material.clone();
    // The export carries no metalness, which glTF reads as fully metallic; the
    // armour shine is already painted into the texture.
    material.metalness = .18;
    material.roughness = Math.min(material.roughness, .72);
    const torso = new THREE.Bone();
    const arms = [new THREE.Bone(), new THREE.Bone()];
    const legs = [new THREE.Bone(), new THREE.Bone()];
    arms.forEach((bone, i) => {
        const side = i === 0 ? -1 : 1;
        bone.position.set(side * SHOULDER.x, SHOULDER.y, armZ);
        // bind pose: the arm points along the model's T-pose direction
        bone.rotation.z = side * (Math.PI / 2 - ARM_DROP);
        torso.add(bone);
    });
    const root = new THREE.Bone();
    root.add(torso);
    legs.forEach((bone, i) => { bone.position.set((i === 0 ? -1 : 1) * HIP.x, HIP.y, 0); root.add(bone); });
    const skinned = new THREE.SkinnedMesh(geometry, material);
    skinned.castShadow = true;
    skinned.frustumCulled = false;
    const holder = new THREE.Group();
    holder.add(root, skinned);
    holder.updateMatrixWorld(true);
    skinned.bind(new THREE.Skeleton([torso, arms[0], arms[1], legs[0], legs[1]]));
    // The sword moves from the kitbash hand to the new arm, at the model's grip.
    // The blade, guard and lamp strip sit under one grip pivot (tilted down-forward).
    const sword = rig.blade.parent;
    const grip = Math.hypot(HAND.x - SHOULDER.x, HAND.y - SHOULDER.y) - .1;
    sword.position.y += .56 - grip;
    sword.traverse(part => { part.visible = true; });
    arms[1].add(sword);
    rig.root.add(holder);
    onReady();
    return {
        sync() {
            torso.position.copy(rig.torso.position);
            torso.rotation.copy(rig.torso.rotation);
            for (let i = 0; i < 2; i++) {
                arms[i].rotation.copy(rig.shoulders[i].rotation);
                legs[i].rotation.copy(rig.hips[i].rotation);
            }
        },
    };
}
