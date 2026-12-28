import {archWeights} from './hollow-layout.js';
// Myujen crossing. Original procedural geometry based on the floor's
// art/concepts/myujen-crossing.jpg and myujen-ridge.jpg. human_reviewed: false
// Local +X runs from start to end, the 14.8 m deck is at y=0, world Y stays up.
// Only visuals: the caller owns the path, rail collision and approach terrain.
export function buildViaduct(T, group, start, end, baseY){
  const dx = end.x - start.x, dz = end.z - start.z, length = Math.hypot(dx, dz);
  if (!(length >= 12) || Math.abs(end.y - start.y) > 0.001)
    throw new RangeError('Viaduct needs a level deck at least 12 m long');
  const root = new T.Group();
  root.scale.z=1.85;   // paired freight lanes, with walkways outside
  root.name = 'Myujen viaduct';
  root.position.set(start.x, start.y, start.z);
  root.rotation.y = -Math.atan2(dz, dx);
  const ground = (x, side=0) => {
    const h = typeof baseY === 'function' ? baseY(start.x + (dx*x-dz*side)/length, start.z + (dz*x+dx*side)/length) : baseY;
    if (!Number.isFinite(h)) throw new RangeError('Expected a finite viaduct footing height');
    return h - start.y;
  };

  const iron = 0x303242, dark = 0x1b2130, steel = 0x5a5260, copper = 0xae7142;
  const bronze = 0x77513b, brass = 0xe9a84d, stone = 0x81756d, cap = 0xc8ac8c;
  const boxes = [], arches = [], lamps = [];
  const box = (color,x,y,z,w,h,d,rz=0) => boxes.push([color,x,y,z,w,h,d,rz]);
  const sides = [-1,1];

  // Odd span count keeps the centreline of the stream clear. Shorter end
  // spans sit on the rock shoulders. A common spring line joins their arches.
  const weights=archWeights(length);
  const unit = length / weights.reduce((a,b) => a+b,0);
  const rise = Math.max(2, Math.min(unit * 0.4, -ground(length / 2) * 0.38));
  const spring = -rise - 3.1;
  // A shallow approach arch clears the upper fields (deck to crops ~25 m).
  const approachRise = Math.min(14,rise);
  const shaft = Math.min(23, unit * 0.145);
  const abutment = Math.min(7,unit*0.059);
  for (const x of [abutment/2,length-abutment/2]){
    const seat=x<length/2 ? -approachRise-3.1 : spring;
    box(stone,x,seat/2-1.1,0,abutment,-seat+1.8,9);
    box(cap,x,seat,0,abutment,1.6,10);
    box(cap,x,-1.25,0,abutment,1.7,10);
  }

  // Stone approach slabs and warm metal railings. Keep every top flush so
  // the walking plane agrees with the visible surface from either approach.
  box(dark,length/2,-1.18,0,length,1.96,8);
  const slabs = Math.ceil(length/3), step = length/slabs;
  const paving = [0xbda284,0xaf947d,0xb69a83,0xb6a08c,0xc0a992];
  for (let i=0; i<slabs; i++){
    const x = (i+0.5)*step, joint = i%2 ? 0.86 : -0.86;
    for (const s of sides){
      const width = 3.08-s*joint;
      box(paving[(i*3+s+1)%5],x,-0.105,joint+s*width/2,step-0.018,0.21,width-0.018);
      box(paving[(i*2+2-s)%5],x,-0.105,s*3.56,step-0.018,0.21,0.88);
      const z = s*3.84;
      box(stone,x,0.57,z,0.29,1.14,0.29);
      box(cap,x,1.16,z,0.36,0.12,0.32);
      box(bronze,x,-0.42,z,0.58,0.52,0.56);
    }
  }
  for (const s of sides){
    const z = s*3.84;
    box(bronze,length/2,-0.04,s*3.10,length,0.08,0.04);
    box(stone,length/2,0.1,z,length,0.2,0.32);
    box(iron,length/2,0.55,z,length,0.09,0.09);
    box(bronze,length/2,1.03,z,length,0.13,0.16);
    box(cap,length/2,-0.34,s*4,length,0.25,0.42);
    box(copper,length/2,-1.94,s*4,length,0.27,0.38);
  }

  function beacon(x,z){
    box(iron,x,1.14,z,0.44,2.28,0.44);
    for (const y of [0.35,1.25,2.2]) box(brass,x,y,z,0.59,0.12,0.59);
    lamps.push([0xffb32f,x,2.69,z,0.45,0.54,0.45]);
    box(bronze,x,3.19,z,0.74,0.13,0.74);
    box(brass,x,3.37,z,0.24,0.32,0.24);
  }

  function pier(x){
    // Seat the stone foundation below the downhill edge, even on steep slopes.
    let foot = ground(x), uphill = foot;
    for(let i=-4;i<=4;i++) for(let j=-2;j<=2;j++)
    {
      const bed=ground(x+i*(shaft+3)/8,j*2.75);
      foot=Math.min(foot,bed);
      uphill=Math.max(uphill,bed);
    }
    if (foot >= -1.8) return;
    const plinth = Math.min(spring-foot,Math.max(uphill-foot+2,Math.min(8,(spring-foot)*.12)));
    const bottom = foot + Math.max(0,plinth), height = spring - bottom;
    // The solid upright carries the spandrels even where the hillside
    // intersects the arch before the first full lattice bay.
    box(dark,x,(bottom-1.8)/2,0,shaft*0.79,-1.8-bottom,7.7);
    for (const s of sides){
      box(steel,x,(bottom-1.8)/2,s*4,shaft*0.23,-1.8-bottom,0.6);
      box(copper,x,(bottom-1.8)/2,s*4.35,shaft*0.08,-1.8-bottom,0.17);
    }
    if (height <= 0) return;
    box(stone,x,foot+plinth/2-1,0,shaft+3,plinth+2,11);
    box(cap,x,bottom,0,shaft+4,Math.min(1.8,plinth),12);
    const bays = Math.ceil(height/(shaft*1.95)), pitch = height/bays;
    for (const s of sides){
      const px = x+s*shaft*0.44;
      box(iron,px,bottom+height/2,0,shaft*0.17,height,9.3);
      for (const side of sides){
        box(bronze,px,bottom+height/2,side*4.72,shaft*0.14,height,0.25);
        box(copper,px,bottom+height/2,side*4.87,shaft*0.045,height,0.12);
      }
    }
    const run = shaft*0.87;
    for (let i=0; i<bays; i++){
      const y = bottom+(i+0.5)*pitch;
      for (const s of sides){
        // The two crossing straps sit at different depths to avoid z-fighting.
        for (const d of sides)
          box(d>0 ? copper : bronze,x,y,s*(4.32+d*0.19),Math.hypot(run,pitch),shaft*0.07,0.36,d*Math.atan2(pitch,run));
        box(steel,x,y,s*4.68,shaft*0.16,shaft*0.16,0.27,Math.PI/4);
      }
    }
    for (let i=0; i<=bays; i++){
      const y = bottom+i*pitch, top = i===bays;
      box(iron,x,y,0,shaft+1.4,top?3.4:1.52,10.3);
      for (const s of sides){
        box(copper,x,y+s*(top?1.65:0.74),0,shaft+1.6,0.24,10.55);
        for (const dx of [-0.44,0,0.44])
          box(brass,x+dx*shaft,y,s*5.19,0.48,0.48,0.2,Math.PI/4);
      }
    }
  }

  let x = 0;
  for (const weight of weights){
    const span = unit*weight, radius = span/2, mid = x+radius;
    if (x>0) pier(x);
    const arcRise=x===0 ? approachRise : rise, seat=-arcRise-3.1;
    for (const s of sides){
      beacon(mid,s*3.84);
      if (x>0) beacon(x,s*3.84);
      // Concentric flanges on the same unit semi-ring profile.
      arches.push([iron,mid,seat,s*3.1,radius,arcRise,1.85]);
      arches.push([copper,mid,seat,s*4.08,radius,arcRise,0.24]);
      arches.push([steel,mid,seat,s*4.24,radius*0.979,arcRise*0.979,0.16]);
      box(bronze,mid,-3.75,s*4.05,span*0.056,4.7,1.26);
      box(brass,mid,-3.55,s*4.72,1.08,1.08,0.25,Math.PI/4);
      // Posts run from the curved outer edge to the underside of the deck.
      for (const u of [-0.94,-0.8,-0.6,-0.349,0,0.349,0.6,0.8,0.94]){
        const y = seat+arcRise*Math.sqrt(1-u*u)-0.4;
        box(iron,mid+u*radius,(y-2)/2,s*3.2,Math.min(1.55,span*0.018),-2-y,1.2);
      }
    }
    x+=span;
  }

  // Stone gatehouses at both ends frame the cargo route.
  for(const x of [2,length-2]){
    for(const s of sides){
      box(stone,x,5,s*4.65,7,10,2.1);
      for(const y of [.55,7.8,10.2]) box(cap,x,y,s*4.65,7.7,.55,2.43);
      for(const dx of [-3.58,3.58]){
        box(iron,x+dx,6,s*4.65,.2,4.3,.94);
        lamps.push([0xffbe52,x+dx*1.04,5.9,s*4.65,.15,2.5,.42]);
      }
      for(let j=0;j<6;j++) box(j===0?bronze:0x994734,x,10.85+j*.65,s*4.65,8-j*.99,.7,2.8-j*.35);
      box(brass,x,15,s*4.65,.34,1.25,.28);
    }
    box(stone,x,9,0,5.3,2.3,8.6);
    box(cap,x,10.25,0,5.7,.48,8.8);
    box(brass,x,8,0,5.48,.22,8.3);
  }
  // One instanced draw each for all beams, curved ribs and amber lanterns.
  function batch(name,geometry,material,parts){
    const mesh = new T.InstancedMesh(geometry,material,parts.length);
    const obj = new T.Object3D(), tint = new T.Color();
    parts.forEach(([color,x,y,z,w,h,d,rz=0],i)=>{
      obj.position.set(x,y,z);
      obj.scale.set(w,h,d);
      obj.rotation.set(0,0,rz);
      obj.updateMatrix();
      mesh.setMatrixAt(i,obj.matrix);
      mesh.setColorAt(i,tint.setHex(color));
    });
    mesh.name = name;
    mesh.computeBoundingSphere();
    mesh.matrixAutoUpdate = false;
    root.add(mesh);
  }
  const profile = new T.Shape();
  profile.absarc(0,0,1,0,Math.PI,false);
  profile.absarc(0,0,0.925,Math.PI,0,true);
  profile.closePath();
  const rib = new T.ExtrudeGeometry(profile,{depth:1,bevelEnabled:false,curveSegments:24});
  rib.translate(0,0,-0.5);
  const material = new T.MeshLambertMaterial();
  batch('Deck and riveted piers',new T.BoxGeometry(),material,boxes);
  batch('Arch ribs',rib,material,arches);
  batch('Bridge lanterns',new T.OctahedronGeometry(),new T.MeshBasicMaterial({color:0xffffff}),lamps);
  group.add(root);
  return root;
}
