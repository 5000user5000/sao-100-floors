// ai_assisted: true · human_reviewed: false
import * as THREE from 'three';

// Pick exposed patches in the bind pose. Each growth inherits the four weights
// of its root vertex, including the moving pincers. Never change the rig's hull.
export function deposits(position, normal, joint) {
  const out = [], grid = new Map();
  for (let i=0; i<position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const ny = normal.getY(i), nz = normal.getZ(i);
    const claw = joint(i)?.startsWith('Claw');
    const breast = !claw && z > 0.56 && Math.abs(x)<1.18 && y>2.8 && y<3.76 && nz>0.46;
    if (!breast && (ny<0.52 || (claw ? y<1.65 : y<4.05))) continue;
    if (!claw && !breast && z>1.15 && Math.abs(x)<1.3) continue;
    const step = breast ? 0.33 : claw ? 0.43 : 0.56;
    const key = [step,Math.floor(x/step),Math.floor((breast ? y : z)/step)].join('/');
    const score = breast ? z : y;
    if (!grid.has(key) || grid.get(key).score < score) grid.set(key,{i,score,breast,claw});
  }
  for (const patch of grid.values()) out.push(patch);
  return out;
}

export function saltMantle(model) {
  let source;
  model.traverse(n => { if (n.isSkinnedMesh && n.skeleton.getBoneByName('Body')) source = n; });
  if (!source) return null;
  const { position,normal,skinIndex,skinWeight } = source.geometry.attributes;
  const joint = i => source.skeleton.bones[skinIndex.getX(i)]?.name;
  const roots = deposits(position,normal,joint);
  if (!roots.length) return null;
  const pos = [], color = [], weights = [], bones = [], index = [];
  const point = new THREE.Vector3(), up = new THREE.Vector3(0,1,0);
  const local = new THREE.Vector3(), axis = new THREE.Vector3(), rot = new THREE.Quaternion();
  for (const { i,breast,claw } of roots) {
    point.fromBufferAttribute(position,i);
    const seed = (i*37%101)/101;
    const r = breast ? 0.238 : claw ? 0.135 : 0.235;
    const h = breast ? 0.16 : claw ? 0.12+seed*0.17 : 0.13+seed*seed*0.67;
    axis.fromBufferAttribute(normal,i);
    axis.x += point.x*0.18;
    axis.z -= breast ? 0 : 0.4;
    rot.setFromUnitVectors(up,axis.normalize());
    // Stepped, skewed prisms. Separate faces give the salt crisp cleavage planes.
    function vertex(k,level) {
      const a = k*Math.PI/3+seed;
      const width = r*[0.82,1,0.68,0.16][level];
      local.set(width*Math.cos(a),[-0.14,0,h*0.72,h][level],width*Math.sin(a)*(breast?0.84:0.77));
      if (level>1) local.y += local.x*0.36;
      local.applyQuaternion(rot).add(point);
      pos.push(local.x,local.y,local.z);
      const light = [0.04,0.12,0.37,.77][level]*(0.34+seed*0.61);
      color.push(light*(breast?1.1:0.57),light*0.92,light*(breast?0.71:1.05));
      for (let j=0; j<4; j++) {
        bones.push(skinIndex.getComponent(i,j));
        weights.push(skinWeight.getComponent(i,j));
      }
    }
    for (let k=0; k<6; k++) {
      for (let l=0; l<3; l++) {
        const a = pos.length/3;
        vertex(k,l); vertex(k,l+1); vertex(k+1,l+1); vertex(k+1,l);
        index.push(a,a+1,a+2,a,a+2,a+3);
      }
    }
    const cap = pos.length/3;
    for (let k=0;k<6;k++) vertex(k,3);
    for (let k=1;k<5;k++) index.push(cap,cap+k+1,cap+k);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(color,3));
  geo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(bones,4));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.28,metalness:0.08});
  const mesh = new THREE.SkinnedMesh(geo,mat);
  mesh.name = 'breakable-halite';
  mesh.bind(source.skeleton,source.bindMatrix);
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  source.add(mesh);

  // Amber compound eyes set into the brow, following the body (not the
  // removable shell). Offsets are in this model's bind-space metres.
  const body = source.skeleton.getBoneByName('Body');
  const sockets = new THREE.Group();
  sockets.applyMatrix4(source.skeleton.boneInverses[source.skeleton.bones.indexOf(body)]);
  body.add(sockets);
  const eye = new THREE.SphereGeometry(1,16,10);
  const rim = new THREE.MeshStandardMaterial({color:0x301c13,roughness:0.33,metalness:0.36});
  const amber = new THREE.MeshStandardMaterial({color:0xdb731b,emissive:0xf67612,emissiveIntensity:1.8,roughness:0.19});
  for (const side of [-1,1]) {
    const seat = new THREE.Mesh(eye,rim);
    seat.scale.set(.224,.164,.22);
    seat.position.set(side*.395,4.88,1.66);
    seat.rotation.z = side*.33;
    sockets.add(seat);
    const lens = new THREE.Mesh(eye,amber);
    lens.position.set(side*.15,0,.64);
    lens.scale.set(.72,.46,.54);
    seat.add(lens);
  }
  return mesh;
}
