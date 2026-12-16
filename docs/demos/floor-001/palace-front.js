import * as THREE from 'three';
import { masonry, tinted } from './architecture.js';

export function buildPalaceFront(m) {
  const { add, box, solid, finish } = masonry();
  const stone = tinted(m.limestoneMat, 0x637287);
  const trim = tinted(m.tudorMat, 0xadb7c3);
  stone.userData.tileSize = 4.6;
  const iron = m.wroughtIronMat, gold = m.brassMat;
  const glass = new THREE.MeshStandardMaterial({
    color: 0x112c47, emissive: 0x2a557c, emissiveIntensity: .33, roughness: .24, metalness: .55
  });
  const ring = (mat,x,y,z,r,t,arc=Math.PI*2) =>
    add(mat,new THREE.TorusGeometry(r,t,8,48,arc),x,y,z);

  // The soffit and the mouldings follow the same curve all the way through the wall.
  const header = new THREE.Shape();
  header.moveTo(-5.2,7);
  header.absarc(0,7,5.2,Math.PI,0,true);
  header.lineTo(5.2,23);
  header.lineTo(-5.2,23);
  header.closePath();
  solid(stone,header,0,0,18.2,2.4);
  for (const [r,t,z,mat] of [[6.3,.26,19.65,iron],[6,.18,19.9,trim],[5.76,.1,20,gold],
    [5.5,.22,19.85,iron],[5.24,.15,19.65,trim],[5.16,.06,19.84,gold]]) {
    ring(mat,0,7,z,r,t,Math.PI);
    for (const sign of [-1,1]) {
      add(mat,new THREE.CylinderGeometry(t,t*1.1,7,12),sign*r,3.5,z);
    }
  }
  for (let i=0;i<23;i++) {
    const a = Math.PI*(i+.5)/23;
    box(i===11?gold:trim,6.62*Math.cos(a),7+6.62*Math.sin(a),19.6,
      i===11?.94:.48,.78,.6,a);
  }
  function lancet(x,y,z,r,h) {
    const pane = new THREE.Shape();
    pane.moveTo(-r,0);
    pane.lineTo(-r,h);
    pane.quadraticCurveTo(-r,h+r,0,h+1.65*r);
    pane.quadraticCurveTo(r,h+r,r,h);
    pane.lineTo(r,0);
    pane.closePath();
    solid(glass,pane,x,y,z,.14);
    for (const s of [-1,1]) {
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(s*r,h,0), new THREE.Vector3(s*r,h+r,0), new THREE.Vector3(0,h+1.65*r,0));
      add(trim,new THREE.TubeGeometry(curve,12,.115,6),x,y,z+.1);
      box(trim,x+s*r,y+h/2,z+.1,.2,h,.35);
    }
    box(iron,x,y+h*.5,z+.12,.08,h,.16);
    for(let i=1;i<=4;i++) box(iron,x,y+h*i/4,z+.1,2*r,.07,.14);
    ring(gold,x,y+h+r*.56,z+.12,r*.47,.055);
    box(trim,x,y,z,2*r+.38,.22,.52);
  }

  for(const s of [-1,1]) {
    box(stone,s*12.5,11.5,18.2,14.6,23,2.4);
    for (const level of [1.2,7.2,21.7,23.4]) {
      box(trim,s*11.5,level,19.55,10,.38,.8);
      box(iron,s*11.5,level-.34,19.5,10,.26,.65);
    }
    for(const x of [9.35,11.05,12.75]) {
      lancet(s*x,9,19.48,.68,9.3);
      lancet(s*x,2,19.48,.68,3.1);
    }
    for(const x of [7.3,14.8]) {
      for(const [y,w,h,d] of [[3.5,2.1,7,2.1],[12.5,1.65,11,1.65],[21.5,1.28,7,1.2]]) {
        box(stone,s*x,y,19.95,w,h,d);
        box(iron,s*x,y,19.95+d/2,w*.55,h,.16);
        box(trim,s*x,y+h/2,19.95,w+.42,.4,d+.44);
        box(gold,s*x,y+h/2-.3,19.95,w+.28,.12,d+.32);
        for (const side of [-1,1]) {
          add(trim,new THREE.CylinderGeometry(.12,.15,h,8),s*x+side*w*.38,y,19.95+d/2);
        }
      }
      add(iron,new THREE.ConeGeometry(1.2,4.7,8),s*x,27.5,19.95);
      add(gold,new THREE.SphereGeometry(.19,10,8),s*x,29.8,19.95);
    }
    // Octagonal corner towers, recessed lights and projecting galleries.
    const x=s*19.5;
    const tower = new THREE.CylinderGeometry(3.7,4,31,8);
    const uv = tower.attributes.uv;
    for (let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*1.8,uv.getY(i)*3.4);
    add(stone,tower,x,15.5,18,0,Math.PI/8);
    for(const y of [1,8,20,29,31]) {
      add(trim,new THREE.CylinderGeometry(4.25,4,.52,8),x,y,18,0,Math.PI/8);
      add(iron,new THREE.CylinderGeometry(4,3.95,.32,8),x,y-.42,18,0,Math.PI/8);
    }
    for (const y of [10,22]) lancet(x,y,21.72,.95,y===10?6.8:4.1);
    for (const side of [-1,1]) {
      const offset=side*1.5;
      add(iron,new THREE.CylinderGeometry(.13,.18,29,8),x+offset,15.5,21.48);
      add(gold,new THREE.CylinderGeometry(.045,.065,29,8),x+offset,15.5,21.61);
    }
    add(m.slateRoofMat,new THREE.ConeGeometry(4.45,13,8),x,37.65,18,0,Math.PI/8);
    add(gold,new THREE.ConeGeometry(.24,3,8),x,44.8,18);
    for(let j=0;j<8;j++){
      const a=(j+.5)*Math.PI/4;
      add(iron,new THREE.ConeGeometry(.64,3.6,6),x+3.8*Math.sin(a),33,18+3.8*Math.cos(a));
    }
  }

  box(stone,0,23.5,19.5,32,1.3,1.4);
  for(const y of [22.9,24.15]) box(trim,0,y,19.7,32,.24,1.55);
  for(let i=-12;i<=12;i++) {
    box(iron,i*1.27,23.52,20.23,.85,.84,.12);
    ring(gold,i*1.27,23.53,20.34,.32,.045);
  }
  const y=17.9;
  add(m.roseGlassMat,new THREE.CircleGeometry(3.67,64),0,y,19.5);
  for(const [r,t,mat] of [[4.16,.18,trim],[3.92,.13,iron],[3.7,.09,gold],[.85,.1,gold]]) {
    ring(mat,0,y,19.76,r,t);
  }
  for(let i=0;i<12;i++) {
    const a=i*Math.PI/6;
    const petal=new THREE.TorusGeometry(1,.085,6,32);
    petal.scale(1.42,.54,1);
    add(iron,petal,2.22*Math.cos(a),y+2.22*Math.sin(a),19.7,a);
    ring(gold,3.07*Math.cos(a),y+3.07*Math.sin(a),19.77,.34,.045);
  }
  return finish('Black Iron Palace • south portal');
}
