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
  const blocks = [], bands = [], beams = [], banners = [], windows = [];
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
    // Two recessed lancets flank each standard. Keep the sills clear of
    // the upper walk and keep the gate bays dark for the warning lamps.
    for (const side of [-1,1]) {
      const ray = new THREE.Matrix4().makeRotationY(a + Math.PI/12 + side*.119);
      const fit = (...args) => at(...args).premultiply(ray);
      windows.push(fit(0,12.25,31.80,2.20,8.4,1));
      blocks.push(fit(0,7.92,31.67,2.82,.32,.79));
      bands.push(fit(0,8.08,31.64,2.5,.12,.61));
      for (const x of [-1.11,1.11]) {
        beams.push(fit(x,11.38,31.80,.16,6.5,.5));
        for (const y of [8.48,14.44]) bands.push(fit(x,y,31.72,.33,.21,.51));
      }
      // Raked stone eyebrows above the crown.
      blocks.push(fit(.58,15.59,31.75,2.33,.24,.61,-1.02));
      blocks.push(fit(-.58,15.59,31.75,2.33,.24,.61,1.02));
    }
    if (i !== 0 && i !== 11) {
      // A full width tie and hangers carry the standard from the arch.
      beams.push(inset(0,17.65,radius,4.7,0.15,0.25));
      for (const side of [-1,1]) bands.push(inset(side*1.65,19.15,radius,0.064,3,0.095));
      banners.push(inset(0,17.61,radius-0.08,1,1,1));
    }
  }
  stamp(scene,ashlar(),stone,blocks);
  stamp(scene,box(),iron,beams);
  stamp(scene,box(),bronze,bands);
  stamp(scene,standard(),damask(),banners);
  stamp(scene,new THREE.PlaneGeometry(),leadedGlass(),windows);

}

// Cut the tops of the panes to the pitch of the stone. Pale glass
// catches the skylight in the upper facets, fading to smoke at the sill.
function leadedGlass() {
  const m = new THREE.MeshBasicMaterial({ side:THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec2 pane;\n'+s.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\npane=uv;');
    s.fragmentShader = 'varying vec2 pane;\n'+s.fragmentShader.replace(
      '#include <color_fragment>', /* glsl */ `
      vec2 p = (pane-vec2(.5,0.))*vec2(2.2,8.4);
      float x = abs(p.x);
      float border = min(min(p.y,1.1-x), (8.4-p.y-1.64*x)*.52);
      float aa = clamp(.6*length(fwidth(p)),.005,.12);
      if (border < 0.) discard;
      vec2 lattice = vec2(p.x*2.15+p.y*1.45,p.x*2.15-p.y*1.45);
      vec2 cell = abs(fract(lattice)-.5);
      float facet = fract(dot(floor(lattice),vec2(.4142,.732)));
      float solder = min(.4*(.5-max(cell.x,cell.y)),abs(x-.52)-.026);
      solder = min(solder,abs(mod(p.y+.05,2.07)-1.035)-.032);
      float crown = length(p-vec2(0.,6.23));
      float rim = min(abs(border-.14),abs(crown-.68));
      float amber = 1.-smoothstep(.044-aa,.044+aa,rim);
      vec3 glass = mix(vec3(.058,.13,.18),vec3(.55,.9,1.12),pane.y*pane.y);
      glass *= .5+.55*facet;
      glass = mix(glass,vec3(1.4,.71,.23),amber);
      float frame = smoothstep(.018-aa,.018+aa,min(border-.042,solder));
      diffuseColor.rgb = mix(vec3(.014,.022,.031),glass,frame);
      `);
  };
  return m;
}

// Subdivide only the small bevels. Shared block geometry keeps the arch
// instanced, with a thin lip of light between adjoining voussoirs.
function ashlar() {
  const g = new THREE.BoxGeometry(1,1,1,3,3,3);
  const p = g.attributes.position, n = g.attributes.normal;
  const core = new THREE.Vector3(), edge = new THREE.Vector3();
  for (let i=0; i<p.count; i++) {
    core.fromBufferAttribute(p,i).multiplyScalar(3).clampScalar(-.46,.46);
    edge.fromBufferAttribute(p,i);
    for (const axis of ['x','y','z']) {
      if (Math.abs(edge[axis]) < .4) edge[axis] = core[axis];
    }
    edge.sub(core).normalize();
    core.addScaledVector(edge,.04);
    p.setXYZ(i,core.x,core.y,core.z);
    n.setXYZ(i,edge.x,edge.y,edge.z);
  }
  // Reproject the original face UVs so the middle is not stretched.
  const uv = g.attributes.uv, stops = [0,.04,.96,1];
  for (let i=0; i<uv.count; i++) {
    uv.setXY(i, stops[Math.round(3*uv.getX(i))],
      stops[Math.round(3*uv.getY(i))]);
  }
  return g;
}

function standard() {
  const g = new THREE.PlaneGeometry(3.7,8.9,48,32);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i=0;i<p.count;i++) {
    const x = p.getX(i), t = 1-uv.getY(i);
    const y = -t*8.9 + Math.abs(x)*.76*t**3;
    const wave = Math.sin(x*7+.6*t)+Math.sin(14*x+t)*.32;
    p.setXYZ(i,x,y,wave*.13-.21*t*t);
  }
  g.computeVertexNormals();
  return g;
}

// Gold thread is evaluated on the folded surface. Filter the small ticks
// and nested rose at pixel scale, including at grazing camera angles.
function damask() {
  const m = new THREE.MeshStandardMaterial({side:THREE.DoubleSide,roughness:.82});
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec2 loom;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nloom=uv;');
    shader.fragmentShader = 'varying vec2 loom;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>', /* glsl */ `
      vec2 p = (loom-vec2(.5,.60))*vec2(3.7,8.9);
      float aa = max(.001, .6*length(fwidth(p)));
      float r = length(p), a = atan(p.y,p.x+.00001);
      vec2 d = abs(p);
      float lace = min(1.85-d.x, 8.9*min(loom.y,1.-loom.y));
      float sd = min(abs(lace-.085)-.042,abs(lace-.20)-.014);
      sd = min(sd,abs(r-1.23)-.028);
      sd = min(sd,abs(r-.96)-.014);
      sd = min(sd,max(abs(r-1.095)-.065,r*abs(sin(24.*a))*.042-.013));
      float rose = max(d.x,d.y)*.235+min(d.x,d.y);
      float petals = max(abs(d.x-d.y)*.7+.19*r-.154, .26-r);
      sd = min(sd,min(abs(rose-.345)-.035,petals));
      sd = min(sd,abs(r-.235)-.045);
      float tail = abs(d.x+.30*abs(p.y+2.48)-.24)-.035;
      sd = min(sd,min(tail,max(d.x-.022,abs(p.y+3.26)-1.53)));
      float silk = 1.-smoothstep(-aa,aa,sd);
      float weave = sin(438.*p.y)*sin(376.*p.x)*(1.-smoothstep(.002,.012,aa));
      diffuseColor.rgb = mix(vec3(.105,.005,.014),vec3(.88,.55,.21),silk)
        * (.84+.12*sin(p.x*7.+loom.y)+.07*weave);
      `).replace('#include <metalnessmap_fragment>', 'float metalnessFactor = .49*silk;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = .84-.46*silk;');
  };
  return m;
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
