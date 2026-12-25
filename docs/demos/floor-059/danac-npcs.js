// The five residents of Danac as models of their own (npcs/*.glb, made by floors/floor-059/tools/build_danac_npcs.py).
// Each has the clips Idle, Talk and Gesture (a habit of that person, played now and then) and the face shapes Blink and Talk.
import * as THREE from 'three';
import { getSmartGltfLoader } from '../floor-001/glb-rig-loader.js';

const FAR = 70; // metres from which a resident keeps still

// scale: brings the model to the height on the character card. every: seconds between two gestures.
const RESIDENTS = {
  andy:  { scale: 0.99, every: 15 },
  helga: { scale: 1.045, every: 13 },
  klaus: { scale: 1.005, every: 14 },
  talia: { scale: 1.02, every: 11 },
  soren: { scale: 0.99, every: 12 }
};

// The sky of this floor is a strong blue light and turns painted skin and steel blue. Residents keep the brightness of the
// light but only a part of its colour (the approach of ../floor-024/people-light.js). The scene lights stay as they are.
const evenLight = `
  {
    vec3 own = max(diffuseColor.rgb, vec3(.04)), got = outgoingLight / own;
    got = mix(got, dot(got, vec3(.3, .55, .15)) * vec3(1.05, 1., .94), .72);
    outgoingLight = got * own;
  }
  #include <opaque_fragment>`;
function keepColours(shader) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', evenLight);
}

export async function loadResident(id) {
  const { scale, every } = RESIDENTS[id];
  const url = new URL(`./npcs/${id}.glb`, import.meta.url).href;
  const { scene: group, animations } = await getSmartGltfLoader().loadAsync(url);
  group.scale.setScalar(scale);
  let face = null;
  group.traverse(object => {
    if (!object.isMesh) return;
    object.castShadow = object.receiveShadow = true;
    object.material.onBeforeCompile = keepColours;
    if (object.morphTargetDictionary) face = object;
  });

  const mixer = new THREE.AnimationMixer(group);
  const [idle, talk, gesture] = ['Idle', 'Talk', 'Gesture'].map(name => {
    const clip = THREE.AnimationClip.findByName(animations, name);
    if (!clip) throw new Error(`${id}.glb 缺少動作 ${name}`);
    return mixer.clipAction(clip);
  });
  idle.play();
  talk.play().setEffectiveWeight(0);
  gesture.setLoop(THREE.LoopOnce).setEffectiveWeight(0);

  let speech = 0, habit = 0, time = 0;
  let nextBlink = 1 + 3 * Math.random(), nextGesture = every * (0.3 + 0.6 * Math.random());
  const shape = (name, value) => {
    const index = face?.morphTargetDictionary[name];
    if (index !== undefined) face.morphTargetInfluences[index] = value;
  };

  return {
    group,
    update(dt, talking, distance) {
      if (distance > FAR) return;
      time += dt;
      if (talking) nextGesture = Math.max(nextGesture, time + 4);
      else if (time > nextGesture) {
        gesture.reset().play();
        nextGesture = time + every * (0.8 + 0.4 * Math.random());
      }
      speech = THREE.MathUtils.damp(speech, talking ? 1 : 0, 6, dt);
      habit = THREE.MathUtils.damp(habit, gesture.isRunning() ? 1 : 0, 8, dt);
      talk.setEffectiveWeight(speech);
      gesture.setEffectiveWeight(habit * (1 - speech));
      idle.setEffectiveWeight((1 - habit) * (1 - speech));
      mixer.update(dt);

      if (time > nextBlink + 0.16) nextBlink = time + 1.8 + 3 * Math.random();
      shape('Blink', Math.sin(Math.PI * THREE.MathUtils.clamp((time - nextBlink) / 0.16, 0, 1)));
      shape('Talk', speech * (0.5 + 0.3 * Math.sin(time * 17) + 0.2 * Math.sin(time * 29)));
    }
  };
}
