// Floor 049 · underground model below the lakeside cave. human_reviewed: false
import {buildHall} from './labyrinth-hall.js';
import {rng} from './hollow-layout.js';
import {labyrinth} from '../render/basin.js';

// One grid unit is three metres. Rooms and connecting runs share their floor
// mask, so a turn or a second doorway automatically removes the facing wall.
export function dungeonPlan(){
  const cells=new Map();
  const room=(x,z,w,d,label='passage')=>{
    for(let i=x;i<x+w;i++)for(let j=z;j<z+d;j++)cells.set(i+','+j,{i,j,label});
  };
  room(-1,-17,2,13);
  room(-11,-12,23,2);
  room(-13,-11,2,12); room(-11,-1,7,2);
  room(-17,-3,5,2); room(-17,-13,2,11);
  room(10,-12,2,12); room(4,-1,8,2);
  room(12,-10,5,2); room(15,-9,2,17);
  room(7,-8,4,2); room(6,-8,2,4);
  room(-1,4,2,11); room(-14,8,30,2);
  room(-7,4,2,5); room(-11,3,6,2); room(-11,1,2,3);
  room(5,3,2,6); room(6,3,6,2); room(10,4,2,4);
  room(-17,3,2,9); room(-17,11,7,2); room(-12,9,2,3);
  room(-9,12,6,2); room(-9,9,2,4);
  room(3,12,10,2); room(11,9,2,4);
  room(-4,-4,8,8,'hall');
  room(-14,-14,6,6,'cistern');
  room(-18,0,7,7,'vault');
  room(9,-14,7,6,'crystal');
  room(10,6,8,5,'gallery');
  room(-4,10,8,6,'gate');
  room(-1,-17,2,4,'stairs');
  return cells;
}

export function buildLabyrinth(T){
  const root=new T.Group(), rand=rng(491019), cells=dungeonPlan();
  root.name='Sunwell labyrinth';
  // The entry corridor faces the cave. The hall is under the southeastern lake bed.
  root.rotation.y=Math.PI;
  root.position.set(labyrinth.x,labyrinth.y,labyrinth.z);
  const batches=new Map(), cube=new T.BoxGeometry(), shaft=new T.CylinderGeometry(1,1,1,10);
  const gem=new T.OctahedronGeometry(1), rubble=new T.DodecahedronGeometry(1);
  const orient=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z));
  const matrix=new T.Object3D();
  function part(color,x,y,z,w,h,d,q,geometry=cube){
    if(!batches.has(geometry))batches.set(geometry,[]);
    matrix.position.set(x,y,z);matrix.scale.set(w,h,d);
    if(q)matrix.quaternion.copy(q);else matrix.quaternion.identity();
    matrix.updateMatrix();
    const tint=new T.Color(color);
    if(typeof color==='number' && [0xffc668,0x73e8ff].includes(color))tint.multiplyScalar(3.8);
    batches.get(geometry).push([matrix.matrix.clone(),tint]);
  }
  const stone=[0x565975,0x494d67,0x595e72,0x434762], trim=0xa18761, dark=0x292636;
  const block=()=>stone[Math.floor(rand()*stone.length)];
  const dirs=[[1,0],[-1,0],[0,1],[0,-1]];
  for(const {i,j,label} of cells.values()){
    const x=i*3+1.5,z=j*3+1.5, hall=label==='hall', steps=label==='stairs';
    const pool=label==='cistern' && i>-14 && i<-9 && j>-14 && j<-9;
    const rise=steps?(-13-j)*1.25:0;
    part(dark,x,-.67,z,3.02,1,3.02);
    if(steps){
      for(let n=0;n<6;n++)part(n%2?0xb59a75:0x947c63,x,(rise-n*1.25/6)/2-.1,z-1.25+n*.5,3,rise-n*1.25/6+.2,.5);
    }else if(pool){
      part(0x17809a,x,-.11,z,3,.06,3);
      for(let n=0;n<8;n++)part(0x6accd3,x+rand()*2-1,-.073,z+rand()*2.9-1.45,.14+rand()*.78,.014,.044);
    }else{
      for(const a of [-.75,.75])for(const b of [-.75,.75]){
        const tint=new T.Color(hall?0x867368:0x666780).multiplyScalar(.73+.32*rand());
        part(tint,x+a,-.104,z+b,1.476,.2,1.476);
      }
      if(label==='gallery' || label==='gate')part(trim,x,.01,z,1.08,.04,1.08,orient(0,.785,0));
    }
    for(const [dx,dz] of dirs){
      if(cells.has((i+dx)+','+(j+dz)) || (steps && dz===-1))continue;
      const a=x+dx*1.5,b=z+dz*1.5,h=hall?9:steps?rise+2:4.8;
      const wall=(color,y,w,height,thick,offset=0,along=0)=>
        part(color,a-dx*offset+dz*along,y,b-dz*offset+dx*along,dx?thick:w,height,dx?w:thick);
      wall(dark,h/2,3.08,h,1.01);
      const rows=Math.ceil(h/1.1);
      for(let k=0;k<rows;k++)for(const l of [-.75,.75])
        wall(block(),(k+.5)*h/rows,1.48,h/rows-.035,1.21+rand()*.13,0,l);
      wall(0x827868,h+.09,3.01,.22,1.55);
      wall(trim,h-.22,3,.09,1.43);
      wall(0x433c45,.26,3,.55,1.56);
      if((i+2*j)%4===0 && !steps){
        wall(dark,2.03,.42,2.03,.42,.84);
        wall(trim,1.89,.78,.26,.75,1.1);
        part(label==='crystal'?0x73e8ff:0xffc668,a-dx*1.12,2.48,b-dz*1.12,.41,.71,.41,null,gem);
      }
    }
    if(label==='crystal' && (i>12 || j<-12)){
      for(let n=0;n<6;n++){
        const h=.8+rand()*4;
        part(n%3?0x449fc2:0x73e8ff,x+rand()*2-1,h*.46,z+rand()*2-1,.41,h*.65,.54,orient(rand()*.4,n,rand()-.5),gem);
      }
    }
    if(label==='vault' && (i+j)%2===0){
      for(let n=0;n<5;n++)part(block(),x+rand()*2-1,.2,z+rand()*2-1,1,.41+rand(),.7,orient(n,0,n),rubble);
    }
  }
  // Arched portals between the four passages and the central rotunda.
  for(const [dx,dz] of dirs){
    const q=orient(0,Math.atan2(dx,dz),0);
    for(const side of [-1,1]){
      const x=dx*12+side*dz*3,z=dz*12-side*dx*3;
      part(0x766551,x,2.32,z,.64,4.64,.64,null,shaft);
      for(const y of [.3,3.96,4.58])part(trim,x,y,z,.86,.36,.86,null,shaft);
    }
    for(let n=0;n<19;n++){
      const a=(n+.5)*Math.PI/19,u=Math.cos(a)*3;
      part(n===9?0xe9a430:0x8b775e,dx*12+dz*u,4.65+Math.sin(a)*3,dz*12-dx*u,
        1.22,.55,1.31,q.clone().multiply(orient(0,0,a)));
    }
    part(0x3b3340,dx*12,8.48,dz*12,6.65,1.04,1.25,q);
  }
  for(const x of [-10.5,10.5])for(const z of [33,39,45]){
    part(trim,x,3,z,1,6,1,null,shaft);
    part(0xffc668,x,6.35,z,.7,1,.7,null,gem);
  }
  for(let i=0;i<17;i++)part(i%2?trim:dark,(i-8)*.85,3.85,47.1,.48,7.7,.79);
  buildHall(T,part);
  const material=new T.MeshStandardMaterial({roughness:.84,side:T.DoubleSide});
  for(const [geo,items] of batches){
    const mesh=new T.InstancedMesh(geo,material,items.length);
    items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c);});
    root.add(mesh);
  }
  const ceiling=new T.Mesh(new T.BoxGeometry(110,.5,105),new T.MeshLambertMaterial({color:0x1c202f}));
  ceiling.position.y=9.31;ceiling.name='Ceiling';root.add(ceiling);
  for(const [x,z,col,power] of [[0,0,0xffbf6b,180],[-32,-33,0x47baff,245],[37,-34,0x43e2ff,310],[0,41,0xff963e,290],[-10,0,0x7ddfff,95],[10,0,0x7ddfff,95]]){
    const light=new T.PointLight(col,power,23,2);light.position.set(x,5,z);root.add(light);
  }
  return root;
}

// Inspection mode uses the floor's existing renderer and sizing. No gameplay,
// clock, saves or input bindings for the unconnected underground level.
export function inspectLabyrinth(T,app,mode){
  const {renderer,camera}=app, canvas=renderer.domElement;
  const scene=new T.Scene(), root=buildLabyrinth(T);
  scene.add(root);
  scene.background=new T.Color(0x0c101b);
  const fill=new T.HemisphereLight(0xd3e4ff,0x927764,1.05);
  const key=new T.DirectionalLight(0xffddb5,1.82);
  key.position.set(45,80,-36);
  scene.add(fill,key);
  const hall=mode==='hall';
  root.getObjectByName('Ceiling').visible=hall;
  if(hall)scene.fog=new T.FogExp2(0x12152a,.027);
  let angle=root.rotation.y+(hall?.14:.22), tilt=hall?.32:1.098, distance=hall?11.8:113;
  const target=root.position.clone();
  target.y+=hall?1.15:1;
  let pending=false;
  function redraw(immediate = false){
    if(pending)return;
    pending=true;
    const draw = () => {
      pending=false;
      const d=hall ? distance : distance*Math.max(1,1.28/camera.aspect);
      camera.position.set(Math.sin(angle)*Math.cos(tilt)*d,Math.sin(tilt)*d,-Math.cos(angle)*Math.cos(tilt)*d).add(target);
      camera.lookAt(target);
      renderer.render(scene,camera);
    };
    if (immediate === true) draw(); else requestAnimationFrame(draw);
  }
  const nav=document.createElement('nav');
  nav.style.cssText='position:absolute;top:14px;left:16px;display:flex;gap:6px;padding:6px;background:#0f1321df;border:1px solid #bb975b77;border-radius:8px;z-index:10';
  for(const [name,label] of [['maze','迷宮剖面'],['hall','祈光大廳']]){
    const link=document.createElement('a'),url=new URL(location.href);
    url.searchParams.set('vista',name);link.href=url;link.textContent=label;
    link.style.cssText='padding:7px 12px;border-radius:4px;font-size:14px;text-decoration:none;color:#ffe9bf;background:'+(name===mode?'#895420':'transparent');
    nav.append(link);
  }
  canvas.parentElement.append(nav);
  for(const id of ['ui','hud','menubtn','combat','msg','plate'])document.getElementById(id).style.display='none';
  let drag;
  canvas.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener('pointermove',e=>{
    if(!drag)return;
    angle+=(e.clientX-drag[0])*.007;
    tilt=Math.max(.08,Math.min(hall?.68:1.56,tilt+(e.clientY-drag[1])*.006));
    drag=[e.clientX,e.clientY];redraw();
  });
  canvas.addEventListener('lostpointercapture',()=>{drag=null;});
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();distance=Math.min(hall?12.4:194,Math.max(hall?4:24,distance*Math.exp(e.deltaY*.001)));redraw();
  },{passive:false});
  document.body.dataset.scene='labyrinth-model';
  document.title='049 · '+(hall?'祈光大廳':'地下迷宮')+' · 3D';
  new ResizeObserver(redraw).observe(canvas);
  redraw(true);
}
