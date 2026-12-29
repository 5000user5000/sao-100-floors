// ai_assisted: true · human_reviewed: false
import * as THREE from 'three';

// The large directional shadow map is cached between steps of the camera.
// Keep a short, soft core under moving characters even on the fast preset.
// Read the actual drawn crowd buffers so culled walkers don't leave shadows.
export function footContact(engine) {
  const capacity = 160;
  const geometry = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2,2));
  const spots = new THREE.InstancedBufferAttribute(new Float32Array(capacity*4),4);
  geometry.setAttribute('spot',spots.setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-2,
    vertexShader: /* glsl */ `
      attribute vec4 spot;
      varying vec2 offset;
      varying float strength;
      void main(){
        offset = position.xy;
        vec3 world = spot.xyz + vec3(offset.x,.0,-offset.y)*spot.w;
        vec4 eye = viewMatrix*vec4(world,1.);
        strength = (1.-smoothstep(17.,43.,-eye.z))*smoothstep(.03,.23,(cameraPosition.y-world.y)/max(.1,-eye.z));
        gl_Position = projectionMatrix*eye;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 offset;
      varying float strength;
      void main(){
        float r = dot(offset,offset);
        float occlusion = .27*exp(-4.5*r)+.24*exp(-20.*r);
        gl_FragColor = vec4(.014,.018,.029,occlusion*strength);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh = new THREE.Mesh(geometry,material);
  mesh.name = 'floor-015-foot-contact';
  mesh.frustumCulled = false;
  mesh.visible = false;
  engine.scene.add(mesh);
  let count;
  const add = (x,y,z,size) => {
    const p = engine.camera.position;
    if (count >= capacity || (x-p.x)**2+(z-p.z)**2 > 44**2 || y < engine.waterY) return;
    spots.setXYZW(count++,x,y+.024,z,size);
  };
  return function update() {
    count = 0;
    if (engine.onGround && engine.playerGroup.visible && !engine.ridingCage) {
      const p = engine.playerPos;
      add(p.x,p.y,p.z,.82);
    }
    for (const {mesh:actor} of engine.npcs) {
      if (actor.visible) add(actor.position.x,actor.position.y,actor.position.z,.78);
    }
    for (const w of engine.townCrowd?.listAll() ?? []) add(w.x,w.y,w.z,w.kid ? .53 : .74);
    const crowd = engine.disc?.crowd;
    if (crowd?.group.visible) {
      for (const key in crowd.types) for (const lod of crowd.types[key].lods) {
        if (!lod.mesh.visible) continue;
        const pos = lod.P.array;
        for (let i=0; i<lod.n*4; i+=4) add(pos[i],pos[i+1]+.01,pos[i+2],.72);
      }
    }
    mesh.visible = count > 0;
    geometry.instanceCount = count;
    if (count) {
      spots.clearUpdateRanges();
      spots.addUpdateRange(0,count*4);
      spots.needsUpdate = true;
    }
  };
}
