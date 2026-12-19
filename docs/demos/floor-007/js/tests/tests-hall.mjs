// tests-hall.mjs — 邏輯測試（mock THREE 最小面，不執行上游程式）
import assert from 'node:assert';
// 最小 THREE mock
class V { constructor(){this.position={set(){}};this.rotation={set(){}};this.scale={set(){},copy(){},setScalar(){}};this.quaternion={setFromUnitVectors(){}};} }
class Group extends V { constructor(){super();this.children=[];} add(...c){this.children.push(...c);} traverse(f){f(this);this.children.forEach(c=>c.traverse?.(f));} }
class Mesh extends V { constructor(g,m){super();this.geometry=g;this.material=m;this.isMesh=true;} }
const geo = class { constructor(...a){this.args=a;this.attributes={position:{count:3,getX:()=>0,getY:()=>0,getZ:()=>0,setXYZ(){},setZ(){},setY(){},needsUpdate:false}};} setAttribute(){} setIndex(){} computeVertexNormals(){} };
const THREE = { Group, Mesh, CanvasTexture: geo, PlaneGeometry: geo, BoxGeometry: geo,
  CylinderGeometry: geo, SphereGeometry: geo, TorusGeometry: geo, ConeGeometry: geo, CircleGeometry: geo, OctahedronGeometry: geo, LatheGeometry: geo, TubeGeometry: geo, CatmullRomCurve3: geo, Vector2: class{constructor(x,y){this.x=x;this.y=y;}}, Vector3: class{constructor(x,y,z){this.x=x;this.y=y;this.z=z;} set(x,y,z){this.x=x;this.y=y;this.z=z;}}, Sprite: class extends V{constructor(m){super();this.material=m;}}, SpriteMaterial: class{constructor(o){Object.assign(this,o);}}, InstancedMesh: class extends V{constructor(g,m,n){super();} setMatrixAt(){}}, Matrix4: class{compose(){}}, Quaternion: class{setFromEuler(){}}, Euler: class{set(){}},
  MeshStandardMaterial: class { constructor(o){Object.assign(this,o);} }, MeshPhysicalMaterial: class { constructor(o){Object.assign(this,o);} }, BufferGeometry: class { setAttribute(){} setIndex(){} computeVertexNormals(){} }, BufferAttribute: class { constructor(a,n){this.array=a;this.count=a.length/n;} }, Color: class { constructor(c){this.c=c;} clone(){return new this.constructor(this.c);} offsetHSL(){return this;} lerp(){return this;} multiplyScalar(){return this;} getHex(){return this.c;} getHexString(){return 'ffffff';} convertLinearToSRGB(){return this;} },
  PointLight: class extends V {}, BackSide: 1, RepeatWrapping: 1 };
let opened = 0, info = 0;
const { createCasinoHall } = await import('../world/casino-hall.js');
const { HALL_CONFIG, SKY_PRESET_007 } = await import('../config.js');
const hall = createCasinoHall(THREE, { casino: { openPanel: () => opened++, buyInfo: () => { info++; return { msg: 'ok' }; } }, onStatus: () => {} });
assert.equal(hall.interactables.length, 17, 'interactables 8+9npc');
assert.ok(hall.colliders.length >= 12, 'colliders');
assert.equal(hall.npcs.npcs.length, 9, 'npcs');
const c = HALL_CONFIG.center;
const near = hall.nearestInteract({ x: c[0] - 7, y: c[1] + 1, z: c[2] + 0 });
assert.equal(near?.id, 'tide'); near.action(); assert.equal(opened, 1);
const far = hall.nearestInteract({ x: c[0], y: c[1] + 9, z: c[2] });
assert.equal(far, null, 'deltaY guard');
hall.interactables.find(i => i.id === 'info').action(); assert.equal(info, 1);
hall.update(1.23);
assert.equal(SKY_PRESET_007.name, 'floor-007-eternal-summer');
const npcIt = hall.interactables.filter(i => i.id.startsWith('npc-'));
assert.equal(npcIt.length, 9, 'npc dialogue');
npcIt.forEach(i => { i.action(); i.action(); }); // 台詞輪替不爆
const roul = hall.interactables.find(i => i.id === 'roulette'); roul.action(); hall.update(10);
console.log('tests-hall: PASS (17 interactables, 9 NPC dialogue, roulette spin, panel/info, deltaY)');
