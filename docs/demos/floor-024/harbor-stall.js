// Dressing for 澄's stall at the harbour, from shapes already in the scene: fish trays along the counter, a warm pool of light
// on the counter under the awning, soft shadows at the stall's feet and a drawn fishing net on the outer right post.
// The talking space in front of the stall and the travel stone to its right stay free.
export const counter = {x:-430,y:1.81,z:-3.02,width:3.5};
// Trays: [x, colour of the catch]. The ledger and the inkwell keep the middle of the counter.
export const trays = [[-431.45,0x9fb3bd],[-430.85,0xc85a48],[-428.75,0x8fa6b4]];
export const legs = [[-432,-5],[-432,-2.6],[-428,-5],[-428,-2.6]];
export const netPost = [-428,-5]; // the back right post, away from the talking space

export function dressStall(T, scene) {
  const group = new T.Group();
  group.name = 'harbor-stall-dress';
  const wood = new T.MeshStandardMaterial({color:0x6b4a2c,roughness:.85});
  const fish = new T.MeshStandardMaterial({roughness:.3,metalness:.2,emissive:0x2a2a28});
  const at = new T.Object3D();
  // Each tray is a shallow wooden box on a low block, raised on a block above the counter's lip and tipped 30 degrees towards the front so the catch faces the quay,
  // with a pale bed of ice that sets the fish off from the counter.
  const tray = new T.BoxGeometry(.56,.05,.38), rim = new T.BoxGeometry(.56,.07,.03), side = new T.BoxGeometry(.03,.07,.38);
  const bed = new T.MeshStandardMaterial({color:0xdfeaf0,roughness:.4,emissive:0x1c2226});
  const body = new T.SphereGeometry(1,8,5), stand = new T.BoxGeometry(.5,.2,.14);
  trays.forEach(([x,colour]) => {
    const holder = new T.Group();
    holder.position.set(x,counter.y+.13,counter.z+.02);
    holder.rotation.x = .55;
    const base = new T.Mesh(tray,wood);
    base.castShadow = base.receiveShadow = true;
    const ice = new T.Mesh(new T.PlaneGeometry(.5,.32).rotateX(-Math.PI/2),bed);
    ice.position.y = .027;
    holder.add(base,ice);
    for (const z of [-.175,.175]) { const r = new T.Mesh(rim,wood); r.position.set(0,.035,z); holder.add(r); }
    for (const sx of [-.265,.265]) { const r = new T.Mesh(side,wood); r.position.set(sx,.035,0); holder.add(r); }
    for (let k=0;k<4;k++) {
      const one = new T.Mesh(body,fish.clone());
      one.material.color.set(colour).offsetHSL(0,0,(k%2)*.06);
      one.position.set(-.15+k*.1,.05,k%2 ? .05 : -.05);
      one.rotation.y = .5+k*.35;
      one.scale.set(.17,.034,.052);
      holder.add(one);
    }
    group.add(holder);
    // The back of the tray rests on a block.
    const block = new T.Mesh(stand,wood);
    block.position.set(x,counter.y+.1,counter.z-.12);
    group.add(block);
  });
  // The counter catches the morning light under the awning (an additive strip; no light of its own).
  const pool = new T.Mesh(new T.PlaneGeometry(counter.width,.5).rotateX(-Math.PI/2),new T.ShaderMaterial({transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 vUv;void main(){vec2 d=abs(vUv-.5)*2.;float a=(1.-smoothstep(.55,1.,d.x))*(1.-smoothstep(.3,1.,d.y));gl_FragColor=vec4(vec3(.5,.36,.17)*a,1.);}'}));
  pool.position.set(counter.x,counter.y+.004,counter.z);
  pool.name = 'stall-light';
  group.add(pool);
  // Dark feet: the legs and the plank seams under the stall sink into shadow.
  const feet = new T.InstancedMesh(new T.PlaneGeometry(.9,.9).rotateX(-Math.PI/2),new T.ShaderMaterial({transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 vUv;void main(){float r=length(vUv-.5)*2.;gl_FragColor=vec4(.04,.025,.015,.5*(1.-smoothstep(.2,1.,r)));}'}),legs.length+1);
  legs.forEach(([x,z],i) => { at.position.set(x,.812,z); at.rotation.set(0,0,0); at.scale.set(1,1,1); at.updateMatrix(); feet.setMatrixAt(i,at.matrix); });
  // One long soft shadow under the counter itself.
  at.position.set(-430,.811,-3.6); at.scale.set(4.6,1,2.4); at.updateMatrix(); feet.setMatrixAt(legs.length,at.matrix);
  group.add(feet);
  // A fishing net hung on the outer side of the right front post: a drawn mesh on one quad (the card's low-cost way).
  const canvas = document.createElement('canvas');
  canvas.width = 128; canvas.height = 256;
  const g = canvas.getContext('2d');
  g.strokeStyle = '#d9c9a0'; g.lineWidth = 2.2;
  for (let i=-16;i<24;i++) {
    g.beginPath(); g.moveTo(i*16,0); g.lineTo(i*16+256,256); g.stroke();
    g.beginPath(); g.moveTo(i*16,0); g.lineTo(i*16-256,256); g.stroke();
  }
  g.lineWidth = 6; g.beginPath(); g.moveTo(0,3); g.lineTo(128,3); g.stroke();
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const sheet = new T.PlaneGeometry(.7,1.3,4,6), pos = sheet.attributes.position;
  // Gathered at the top, hanging open and a little bellied below.
  for (let i=0;i<pos.count;i++) {
    const y = pos.getY(i), t = (.65-y)/1.3;
    pos.setX(i,pos.getX(i)*(.45+.55*t));
    pos.setZ(i,.08*Math.sin(Math.PI*t)*(1-Math.abs(pos.getX(i))*2));
  }
  sheet.computeVertexNormals();
  const net = new T.Mesh(sheet,new T.MeshStandardMaterial({map,alphaTest:.4,transparent:false,side:T.DoubleSide,roughness:.9}));
  net.position.set(netPost[0]+.16,2.3,netPost[1]+.02);
  net.rotation.y = Math.PI/2;
  net.name = 'stall-net';
  group.add(net);
  // Floats along the bottom of the net.
  const floats = new T.InstancedMesh(new T.SphereGeometry(.045,6,4),new T.MeshStandardMaterial({color:0xd98a3a,roughness:.6}),3);
  [-.18,0,.18].forEach((dz,i) => { at.position.set(netPost[0]+.2,1.68,netPost[1]+.02+dz); at.rotation.set(0,0,0); at.scale.set(1,1,1); at.updateMatrix(); floats.setMatrixAt(i,at.matrix); });
  group.add(floats);
  // Morning light of the harbour, local only: a warm soft pool on the boards in front of the stall and a faint shaft
  // slanting in from the east. Additive quads; the global light and the water stay as they are.
  const warm = (inner, strength) => new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 vUv;void main(){${inner}gl_FragColor=vec4(vec3(.42,.27,.11)*a*${strength},1.);}`});
  const glow = new T.Mesh(new T.PlaneGeometry(9,6).rotateX(-Math.PI/2),warm('float a=1.-smoothstep(.15,1.,length((vUv-.5)*2.));',.55));
  glow.position.set(-427.5,.813,-.8);
  glow.name = 'morning-pool';
  group.add(glow);
  const shaft = new T.Mesh(new T.PlaneGeometry(2.2,5.5),warm('float a=(1.-smoothstep(.2,1.,abs(vUv.x-.5)*2.))*smoothstep(0.,.5,vUv.y)*(1.-smoothstep(.75,1.,vUv.y));',.22));
  shaft.position.set(-426.2,3.2,-1.4);
  shaft.rotation.set(0,-.9,.5);
  shaft.name = 'morning-shaft';
  group.add(shaft);
  scene.add(group);
  return group;
}
