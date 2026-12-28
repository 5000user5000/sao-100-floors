// ai_assisted: true · human_reviewed: false
import * as THREE from 'three';
import { HALL } from './boss-moves.js';

// One local batch per finish and moving parent. The door leaves, cogwheels,
// destructible piers and cable-cut decks keep their own transforms.
export function stamp(parent, shape, material, transforms, shadow = false) {
  const batch = new THREE.InstancedMesh(shape, material, transforms.length);
  transforms.forEach((m, i) => batch.setMatrixAt(i, m));
  batch.receiveShadow = true;
  batch.castShadow = shadow;
  parent.add(batch);
  return batch;
}
const tau = Math.PI * 2;
const box = () => new THREE.BoxGeometry();
function at(x, y, z, w, h, d, angle = 0) {
  return new THREE.Matrix4().makeRotationZ(angle).scale(new THREE.Vector3(w,h,d)).setPosition(x,y,z);
}

export function arcade(scene, wall, iron, bronze) {
  const stone = wall.clone();
  stone.side = THREE.FrontSide;
  stone.color.setHex(0x96968e);
  const blocks = [], bands = [], beams = [], banners = [];
  const radius = HALL.radius - 1.35;
  for (let i = 0; i < 12; i++) {
    const a = i * tau / 12;
    const radial = new THREE.Matrix4().makeRotationY(a);
    const place = (...args) => at(...args).premultiply(radial);
    beams.push(place(0, 15, radius + 0.65, 1.2, 30, 1.4));
    for (const y of [6, 13, 14, 21, 22]) {
      bands.push(place(0, y, radius + 0.31, 2.05, 0.24, 1.93));
      blocks.push(place(0, y + 0.37, radius + 0.35, 1.87, 0.48, 1.8));
    }
    for (const side of [-1,1]) {
      beams.push(place(side * 0.69, 14, radius, 0.23, 16, 0.63));
      bands.push(place(side * 0.69, 10, radius - 0.33, 0.07, 6, 0.09));
    }
    // Lantern brackets reach the cages on alternating piers.
    if (i % 2) {
      beams.push(place(0, 9.36, radius - 0.36, 0.16, 0.16, 1.36));
      bands.push(place(0, 9.06, radius - 0.85, 0.08, 0.48, 0.08));
    }
    // Leave the central two bays clear for the moving floodgate.
    if (i === 5 || i === 6) continue;
    const bay = new THREE.Matrix4().makeRotationY(a + Math.PI / 12);
    const inset = (...args) => at(...args).premultiply(bay);
    for (let j = 0; j < 23; j++) {
      const t = (j + 0.5) * Math.PI / 23;
      const arch = (r,w,h,d) => inset(r*Math.cos(t),13.5+r*Math.sin(t),
        Math.sqrt(radius**2 - (r*Math.cos(t))**2) + 0.48, w,h,d,t);
      blocks.push(arch(7.78, j === 11 ? 1.98 : 1.34,1.02,1.85));
      bands.push(arch(7.03,0.14,0.96,1.68));
    }
    if (i !== 0 && i !== 11) {
      // A full width tie and hangers carry the standard from the arch.
      beams.push(inset(0,17.65,radius,4.7,0.15,0.25));
      for (const side of [-1,1]) bands.push(inset(side*1.65,19.15,radius,0.064,3,0.095));
      banners.push(inset(0,17.61,radius-0.08,1,1,1));
    }
  }
  stamp(scene,box(),stone,blocks);
  stamp(scene,box(),iron,beams);
  stamp(scene,box(),bronze,bands);
  stamp(scene,standard(),new THREE.MeshStandardMaterial({
    vertexColors:true,side:THREE.DoubleSide,roughness:0.82
  }),banners);
}

// A folded, tapering field with a double border and a brass compass rose.
function standard() {
  const g = new THREE.PlaneGeometry(3.7,8.9,48,48);
  const p = g.attributes.position, uv = g.attributes.uv, shades = [];
  const red = new THREE.Color(0x59141a), gold = new THREE.Color(0xebba68);
  for (let i=0;i<p.count;i++) {
    const x = p.getX(i), u = uv.getX(i), t = 1-uv.getY(i);
    const y = -t*8.9 + Math.abs(x)*0.76*t**3;
    const wave = Math.sin(x*7+0.6*t)+Math.sin(14*x+t)*0.32;
    p.setXYZ(i,x,y,wave*0.13-0.21*t*t);
    const b = Math.min(u,1-u), v = y+3.55;
    const r = Math.hypot(x,v), angle = Math.atan2(x,v);
    const star = r < 0.28+0.71*Math.pow(Math.cos(angle*4),8);
    const stitch = b<0.025 || Math.abs(b-.068)<.011 || (t>.94 && t<.99) ||
      Math.abs(r-1.11)<.082 || (star && r>.15);
    shades.push(...(stitch?gold:red).clone().multiplyScalar(0.72+0.17*wave).toArray());
  }
  g.setAttribute('color',new THREE.Float32BufferAttribute(shades,3));
  g.computeVertexNormals();
  return g;
}

export function fitGate(game, iron, bronze) {
  const trim = [];
  for (const x of [-6.5,6.5]) {
    for (const y of [1,5,10,12.4,15,17.48]) trim.push(at(x,y,0,2.24,0.31,2.75));
    for (const s of [-1,1]) trim.push(at(x+s*0.67,8.5,1.24,0.12,16,0.18));
  }
  for (let i = -12; i <= 12; i++) trim.push(at(i*0.46,16.45,1.32,0.2,i%3 ? 0.58 : 1.32,0.21));
  stamp(game.sluiceGroup,box(),bronze,trim);
  for (const door of [game.sluiceLeftDoor,game.sluiceRightDoor]) {
    const rivets = [], ribs = [];
    for (let i = -2; i <= 2; i++) {
      ribs.push(at(0,i*2.75,0,5.7,0.48,1.15));
      for (let j = -4; j <= 4; j++) rivets.push(at(j*0.6,i*2.75,0.6,0.133,0.133,0.09));
      if (i < 2) for (const s of [-1,1]) ribs.push(at(s*1.31,(i+0.5)*2.75,0.45,3.74,0.21,0.19,s*0.79));
    }
    stamp(door,box(),iron,ribs);
    stamp(door,new THREE.IcosahedronGeometry(1),bronze,rivets);
  }
  for (const wheel of game.sluiceGears) {
    const teeth = [at(0,0,0,0.71,0.71,0.66,Math.PI/4)];
    for (let i = 0; i < 24; i++) {
      const t = i * tau / 24;
      const bar = (r,w,h) => at(Math.cos(t)*r,Math.sin(t)*r,0,w,h,0.37,t);
      teeth.push(bar(1.9,0.36,0.24));
      if (i%3 === 0) teeth.push(bar(0.9,1.45,0.18));
    }
    stamp(wheel,box(),bronze,teeth);
  }
}

// Clustered, cleaved halite with distinct shoulders and uneven termini.
export function saltPier(group, material, index) {
  const shape = new THREE.CylinderGeometry(0.72,1,1,5,1,false);
  const p = shape.attributes.position;
  for (let i=0; i<p.count; i++) if (p.getY(i)>0) p.setY(i,0.5+p.getX(i)*0.14);
  shape.computeVertexNormals();
  const shards = [];
  for (let i=0; i<29; i++) {
    const t = i*2.4 + index, r = 1.42, w = 0.13 + 0.23*(i%5)/4;
    const h = 0.65 + (i*17%29)*0.087;
    const m = at(r, i<16 ? h*0.4 : 2.8+(i%6)*0.23,0,w,h,w,-0.09-0.12*Math.cos(t));
    shards.push(m.premultiply(new THREE.Matrix4().makeRotationY(t)));
  }
  stamp(group,shape,material,shards,true);
}
