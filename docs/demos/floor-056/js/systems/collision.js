/**
 * 第 56 層 帕尼村與巨樹古道 — 碰撞系統
 * 職責：碰撞體、支撐面、岩石實測碰撞、滑移解算
 * 來源：原單檔 index.html 第 887–1153 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：M4, P, TAU, V3, WALL_R, camera, clamp, composeM, groundH, inGap, lerp, prep
 * 匯出（kernel 共享）：ACTOR_OCCLUDERS, actorVisible, bigGlowPts, chimneys, closestSeg, collide, collideBox, collideRock, collideSeg, colliderPush, colliders, dynamicColliders, fireSrc, glowPts, highestSupport, lanternHeads, lineBlocked, lowestSupportAbove, mergeList, nearbyColliders, resolveCollisions, supportBox, supportCircle, supportRamp, supports, worldPt
 */

let kernel;
let colliderGrid, supportGrid, GRID, queryStamp, ROCK_SECTORS;


function gridInsert(grid,item,b){
  const x0=Math.floor(b[0]/GRID),x1=Math.floor(b[1]/GRID);
  const z0=Math.floor(b[2]/GRID),z1=Math.floor(b[3]/GRID);
  for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
    const k=x+","+z;let a=grid.get(k);if(!a)grid.set(k,a=[]);a.push(item)}
}

function gridQuery(grid,x,z,r){
  const out=[],stamp=++queryStamp;
  const x0=Math.floor((x-r)/GRID),x1=Math.floor((x+r)/GRID);
  const z0=Math.floor((z-r)/GRID),z1=Math.floor((z+r)/GRID);
  for(let gx=x0;gx<=x1;gx++)for(let gz=z0;gz<=z1;gz++){
    const a=grid.get(gx+","+gz);if(!a)continue;
    for(const it of a)if(it._q!==stamp){it._q=stamp;out.push(it)}}
  return out;
}

function bodyBounds(c){
  if(c.type==="circle")return [c.x-c.r,c.x+c.r,c.z-c.r,c.z+c.r];
  if(c.type==="radial")return [c.x-c.rmax,c.x+c.rmax,c.z-c.rmax,c.z+c.rmax];
  if(c.type==="box"){const r=Math.hypot(c.hx,c.hz);return [c.x-r,c.x+r,c.z-r,c.z+r]}
  const r=c.r||c.width/2||0;
  return [Math.min(c.x1,c.x2)-r,Math.max(c.x1,c.x2)+r,
          Math.min(c.z1,c.z2)-r,Math.max(c.z1,c.z2)+r];
}

function addCollider(c){
  kernel.colliders.push(c);
  if(c.dynamic)kernel.dynamicColliders.push(c);else gridInsert(colliderGrid,c,bodyBounds(c));
  return c;
}

function collide(x,z,r,o){
  const g=kernel.groundH(x,z);
  return addCollider(Object.assign({type:"circle",x:x,z:z,r:r,y0:g-1.2,y1:g+4},o||{}));
}

function collideBox(x,z,hx,hz,ry,o){
  const g=kernel.groundH(x,z);
  return addCollider(Object.assign({type:"box",x:x,z:z,hx:hx,hz:hz,ry:ry||0,y0:g-1.2,y1:g+5},o||{}));
}

function collideSeg(x1,z1,x2,z2,r,o){
  const g1=kernel.groundH(x1,z1),g2=kernel.groundH(x2,z2);
  return addCollider(Object.assign({type:"segment",x1:x1,z1:z1,x2:x2,z2:z2,r:r,
    y0:Math.min(g1,g2)-1.2,y1:Math.max(g1,g2)+3},o||{}));
}

function collideRock(geo,x,y,z,o,co){
  co=co||{};
  const m=kernel.M4.clone().multiply(kernel.composeM(x||0,y||0,z||0,o||{}));
  const C=new kernel.V3(0,0,0).applyMatrix4(m),e=m.elements;
  const surfY=co.surfY!=null?co.surfY:kernel.groundH(C.x,C.z)-.2;
  const y1=co.y1!=null?co.y1:C.y+3;
  const pos=geo.attributes.position,idx=geo.index,lv=[];
  for(let i=0;i<pos.count;i++){
    let lz=pos.getZ(i);
    if(co.clipZ!=null)lz=Math.min(lz,co.clipZ);   // keep a facade/gate face flat
    lv.push([pos.getX(i),pos.getY(i),lz]);
  }
  /* Sample triangle interiors, not just vertices: on a big displaced rock
     the vertex rows are over a metre apart, so a height band can contain
     no vertex at some angle while the face itself is right there. */
  const world=[];                                 // flat [x,y,z, ...]
  const emit=(a,b,c,u,v)=>{
    const w=1-u-v,lx=a[0]*u+b[0]*v+c[0]*w,ly=a[1]*u+b[1]*v+c[1]*w,lz=a[2]*u+b[2]*v+c[2]*w;
    const wy=e[1]*lx+e[5]*ly+e[9]*lz+e[13];
    if(wy<surfY-.35||wy>y1+.12)return;
    world.push(e[0]*lx+e[4]*ly+e[8]*lz+e[12],wy,e[2]*lx+e[6]*ly+e[10]*lz+e[14]);
  };
  if(idx)for(let i=0;i<idx.count;i+=3){
    const a=lv[idx.getX(i)],b=lv[idx.getX(i+1)],c=lv[idx.getX(i+2)];
    for(let u=0;u<=2;u++)for(let v=0;v<=2-u;v++)emit(a,b,c,u/2,v/2);
  }else lv.forEach(a=>emit(a,a,a,1,0));
  if(!world.length)return null;
  const pts=[];                                   // flat [y, sector, radius]
  for(let i=0;i<world.length;i+=3){
    const dx=world[i]-C.x,dz=world[i+2]-C.z,r=Math.hypot(dx,dz);if(r<.02)continue;
    let k=Math.round(Math.atan2(dz,dx)/kernel.TAU*ROCK_SECTORS)%ROCK_SECTORS;
    if(k<0)k+=ROCK_SECTORS;
    pts.push(world[i+1],k,r);
  }
  const span=Math.max(.3,y1-surfY),nb=kernel.clamp(Math.ceil(span/.75),2,24),bands=[];
  for(let b=0;b<nb;b++){
    const lo=surfY+span*b/nb-.12,hi=surfY+span*(b+1)/nb+1.82; // body above the feet
    const raw=new Array(ROCK_SECTORS).fill(0);
    for(let i=0;i<pts.length;i+=3){
      if(pts[i]<lo||pts[i]>hi)continue;
      if(pts[i+2]>raw[pts[i+1]])raw[pts[i+1]]=pts[i+2];
    }
    if(!raw.some(v=>v>0)){bands.push(bands.length?bands[bands.length-1].slice():raw);continue}
    for(let k=0;k<ROCK_SECTORS;k++)if(!raw[k]){          // sparse cap: borrow neighbours
      let d=1;while(d<ROCK_SECTORS&&!raw[(k+d)%ROCK_SECTORS]&&!raw[(k-d+ROCK_SECTORS)%ROCK_SECTORS])d++;
      raw[k]=Math.max(raw[(k+d)%ROCK_SECTORS],raw[(k-d+ROCK_SECTORS)%ROCK_SECTORS])*.92;
    }
    bands.push(raw.map((v,k)=>Math.max(v,
      raw[(k+1)%ROCK_SECTORS]*.99,raw[(k-1+ROCK_SECTORS)%ROCK_SECTORS]*.99,
      raw[(k+2)%ROCK_SECTORS]*.968,raw[(k-2+ROCK_SECTORS)%ROCK_SECTORS]*.968)+.035));
  }
  let rmax=0;bands.forEach(b=>b.forEach(v=>{if(v>rmax)rmax=v}));
  return addCollider(Object.assign({type:"radial",x:C.x,z:C.z,rmax:rmax,bands:bands,
    surfY:surfY,y0:surfY-1.2,y1:y1},co,{type:"radial",x:C.x,z:C.z,rmax:rmax,bands:bands,surfY:surfY}));
}

function addSupport(s){kernel.supports.push(s);gridInsert(supportGrid,s,bodyBounds(s));return s}

function supportBox(x,z,hx,hz,ry,y,o){
  return addSupport(Object.assign({type:"box",x:x,z:z,hx:hx,hz:hz,ry:ry||0,y:y,thick:.22},o||{}));
}

function supportCircle(x,z,r,y,o){
  return addSupport(Object.assign({type:"circle",x:x,z:z,r:r,y:y,thick:.22},o||{}));
}

function supportRamp(x1,z1,y1,x2,z2,y2,width,o){
  return addSupport(Object.assign({type:"ramp",x1:x1,z1:z1,y1:y1,x2:x2,z2:z2,y2:y2,width:width,thick:.2},o||{}));
}

function nearbyColliders(x,z,r){
  const out=gridQuery(colliderGrid,x,z,r);
  for(const c of kernel.dynamicColliders){
    if(c.enabled===false)continue;
    const b=bodyBounds(c);
    if(x+r>=b[0]&&x-r<=b[1]&&z+r>=b[2]&&z-r<=b[3])out.push(c);
  }
  return out;
}

function closestSeg(x,z,x1,z1,x2,z2){
  const dx=x2-x1,dz=z2-z1,L2=dx*dx+dz*dz||.0001;
  const t=kernel.clamp(((x-x1)*dx+(z-z1)*dz)/L2,0,1);
  return {x:x1+dx*t,z:z1+dz*t,t:t};
}

function colliderPush(c,x,z,r,y){
  if(c.type==="radial"){
    let dx=x-c.x,dz=z-c.z,d=Math.hypot(dx,dz);
    if(d>=c.rmax+r)return null;
    if(d<.0001){dx=1;dz=0;d=1}
    const band=c.bands[y==null?0:kernel.clamp(Math.floor((y-c.surfY)/
      Math.max(.1,(c.y1-c.surfY)/c.bands.length)),0,c.bands.length-1)];
    const f=((Math.atan2(dz,dx)/kernel.TAU*ROCK_SECTORS)%ROCK_SECTORS+ROCK_SECTORS)%ROCK_SECTORS;
    const k=Math.floor(f),R=kernel.lerp(band[k],band[(k+1)%ROCK_SECTORS],f-k);
    const min=R+r;if(d>=min)return null;
    const nx=dx/d,nz=dz/d;
    return {x:c.x+nx*min,z:c.z+nz*min,nx:nx,nz:nz,depth:min-d};
  }
  if(c.type==="circle"||c.type==="segment"){
    const q=c.type==="circle"?c:kernel.closestSeg(x,z,c.x1,c.z1,c.x2,c.z2);
    let dx=x-q.x,dz=z-q.z,d=Math.hypot(dx,dz);const min=c.r+r;
    if(d>=min)return null;
    if(d<.0001){dx=1;dz=0;d=1}
    const nx=dx/d,nz=dz/d;
    return {x:q.x+nx*min,z:q.z+nz*min,nx:nx,nz:nz,depth:min-d};
  }
  const co=Math.cos(c.ry),si=Math.sin(c.ry),dx=x-c.x,dz=z-c.z;
  let lx=dx*co-dz*si,lz=dx*si+dz*co;
  const qx=kernel.clamp(lx,-c.hx,c.hx),qz=kernel.clamp(lz,-c.hz,c.hz);
  let nx,nz,depth;
  if(Math.abs(lx)<=c.hx&&Math.abs(lz)<=c.hz){
    if(c.hx-Math.abs(lx)<c.hz-Math.abs(lz)){
      nx=lx<0?-1:1;nz=0;depth=c.hx-Math.abs(lx)+r;lx=nx*(c.hx+r);
    }else{
      nx=0;nz=lz<0?-1:1;depth=c.hz-Math.abs(lz)+r;lz=nz*(c.hz+r);
    }
  }else{
    const ex=lx-qx,ez=lz-qz,d=Math.hypot(ex,ez);
    if(d>=r||d<.0001)return null;
    nx=ex/d;nz=ez/d;depth=r-d;lx=qx+nx*r;lz=qz+nz*r;
  }
  return {x:c.x+lx*co+lz*si,z:c.z-lx*si+lz*co,
          nx:nx*co+nz*si,nz:-nx*si+nz*co,depth:depth};
}

function resolveCollisions(pos,radius,height,opts){
  opts=opts||{};let last=null;
  for(let iter=0;iter<4;iter++){
    let moved=false;
    for(const c of kernel.nearbyColliders(pos.x,pos.z,radius+1.2)){
      if(c.enabled===false||c===opts.ignore||(opts.owner&&c.owner===opts.owner))continue;
      if(pos.y>=c.y1-.04||pos.y+height<=c.y0+.04)continue;
      const p=kernel.colliderPush(c,pos.x,pos.z,radius,pos.y);if(!p)continue;
      pos.x=p.x;pos.z=p.z;moved=true;last={c:c,nx:p.nx,nz:p.nz,depth:p.depth};
      if(opts.vel){
        const vn=opts.vel.x*p.nx+opts.vel.z*p.nz;
        if(vn<0){opts.vel.x-=vn*p.nx;opts.vel.z-=vn*p.nz}
      }
      if(opts.onHit)opts.onHit(c,p);
    }
    if(opts.palisade!==false){
      const r=Math.hypot(pos.x,pos.z),a=Math.atan2(pos.z,pos.x);
      const top=kernel.groundH(pos.x,pos.z)+6.4;
      if(r>.01&&Math.abs(r-kernel.WALL_R)<.58+radius&&pos.y<top&&!kernel.inGap(a)){
        const side=r<kernel.WALL_R?-1:1,nx=Math.cos(a)*side,nz=Math.sin(a)*side;
        const rr2=kernel.WALL_R+side*(.58+radius);
        pos.x=Math.cos(a)*rr2;pos.z=Math.sin(a)*rr2;moved=true;
        last={c:{kind:"palisade"},nx:nx,nz:nz,depth:.58+radius-Math.abs(r-kernel.WALL_R)};
        if(opts.vel){const vn=opts.vel.x*nx+opts.vel.z*nz;
          if(vn<0){opts.vel.x-=vn*nx;opts.vel.z-=vn*nz}}
      }
    }
    if(!moved)break;
  }
  return last;
}

function supportHeightAt(s,x,z){
  if(s.type==="circle")return Math.hypot(x-s.x,z-s.z)<=s.r?s.y:null;
  if(s.type==="box"){
    const co=Math.cos(s.ry),si=Math.sin(s.ry),dx=x-s.x,dz=z-s.z;
    return Math.abs(dx*co-dz*si)<=s.hx&&Math.abs(dx*si+dz*co)<=s.hz?s.y:null;
  }
  const q=kernel.closestSeg(x,z,s.x1,s.z1,s.x2,s.z2);
  return Math.hypot(x-q.x,z-q.z)<=s.width/2?kernel.lerp(s.y1,s.y2,q.t):null;
}

function supportCandidates(x,z){
  const out=[{y:kernel.groundH(x,z),s:null}];
  for(const s of gridQuery(supportGrid,x,z,.6)){
    const y=supportHeightAt(s,x,z);if(y!=null)out.push({y:y,s:s});
  }
  return out;
}

function highestSupport(x,z,maxY){
  let best={y:kernel.groundH(x,z),s:null};
  for(const c of supportCandidates(x,z))if(c.y<=maxY&&c.y>best.y)best=c;
  return best;
}

function lowestSupportAbove(x,z,minY){
  let best=null;
  for(const c of supportCandidates(x,z))
    if(c.s&&c.y>minY&&(!best||c.y<best.y))best=c;
  return best;
}

function lineBlocked(ax,ay,az,bx,by,bz,kinds){
  const d=Math.hypot(bx-ax,bz-az),n=Math.max(1,Math.ceil(d/1.15));
  for(let i=1;i<n;i++){
    const t=i/n,x=kernel.lerp(ax,bx,t),y=kernel.lerp(ay,by,t),z=kernel.lerp(az,bz,t);
    const r=Math.hypot(x,z);
    if(Math.abs(r-kernel.WALL_R)<.72&&y<kernel.groundH(x,z)+6.2&&!kernel.inGap(Math.atan2(z,x)))return true;
    for(const c of kernel.nearbyColliders(x,z,.35)){
      if(c.dynamic||c.los===false||(kinds&&!kinds.has(c.kind))||
        y<=c.y0+.25||y>=c.y1-.15)continue;
      if(kernel.colliderPush(c,x,z,.04,y))return true;
    }
  }
  return false;
}

/* Draw-call budget: articulated actors are the expensive part, and most of
   the ones in the frustum are behind the palisade or a rock house. Cache a
   coarse occlusion test per actor; anyone close enough to talk to or fight
   is always drawn, so nothing pops in interaction range. */
function actorVisible(a,pos,d,maxD,h,time){
  if(d>maxD)return false;
  if(d<17)return true;
  const moved=a._visX==null||Math.hypot(kernel.P.pos.x-a._visX,kernel.P.pos.z-a._visZ)>5;
  if(moved||a._visAt==null||time>=a._visAt){
    a._visAt=time+.24+((a.phase||0)%1)*.12;a._visX=kernel.P.pos.x;a._visZ=kernel.P.pos.z;
    a._vis=!kernel.lineBlocked(kernel.camera.position.x,kernel.camera.position.y,kernel.camera.position.z,
      pos.x,pos.y+(h||1.1),pos.z,kernel.ACTOR_OCCLUDERS);
  }
  return a._vis!==false;
}


function worldPt(x,y,z){return new kernel.V3(x,y,z).applyMatrix4(kernel.M4)}

function mergeList(list){return kernel.THREE.BufferGeometryUtils.mergeGeometries(
  list.map(it=>{const g=kernel.prep(it[0],it[4]||{});g.applyMatrix4(kernel.composeM(it[1]||0,it[2]||0,it[3]||0,it[4]||{}));return g}),false)}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.collide = collide;
  kernel.collideBox = collideBox;
  kernel.collideSeg = collideSeg;
  kernel.collideRock = collideRock;
  kernel.supportBox = supportBox;
  kernel.supportCircle = supportCircle;
  kernel.supportRamp = supportRamp;
  kernel.nearbyColliders = nearbyColliders;
  kernel.closestSeg = closestSeg;
  kernel.colliderPush = colliderPush;
  kernel.resolveCollisions = resolveCollisions;
  kernel.highestSupport = highestSupport;
  kernel.lowestSupportAbove = lowestSupportAbove;
  kernel.lineBlocked = lineBlocked;
  kernel.actorVisible = actorVisible;
  kernel.worldPt = worldPt;
  kernel.mergeList = mergeList;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;

/* ══════════ collision world: simple bodies, separate from the visuals ══════════
   Static circles / oriented boxes / segment capsules live in a spatial grid;
   doors, people and monsters are dynamic. Supports are the walkable tops of
   stairs, decks, ramps and low props. The player is a vertical capsule in
   plan view, pushed out iteratively so walls slide instead of sticking. */
kernel.colliders = [];
kernel.dynamicColliders = [];
colliderGrid = new Map();

kernel.supports = [];
supportGrid = new Map();

GRID = 8;
queryStamp = 0;

/* Rock collider measured from the actual displaced geometry, not guessed:
   the visual silhouette of rockGeo bulges 0.77–1.19x its nominal radius, so
   the old 0.76–0.82x boxes/circles let the player sink into every edge.
   Here the mesh itself (transformed exactly as put() transforms it,
   triangle interiors included) is sampled into a
   48-sector radial profile in ~0.75m height bands, dilated across
   neighbouring sectors so a spike between two sector centres still
   blocks, and pushed out radially — rounded, so you slide around the
   stone instead of snagging on it. Bands are keyed to the feet, so the
   base of a canyon wall is only as wide as the rock near the ground,
   and jumping beside a tapered top meets the narrower upper profile. */
ROCK_SECTORS = 48;

kernel.ACTOR_OCCLUDERS = new Set(["house","houserock","fortwall","portcullis","keep",
  "tower","labyrinth","gianttree","canyonrock","crag","archrock","stable","door"]);

kernel.glowPts = [];
kernel.bigGlowPts = [];
kernel.fireSrc = [];
kernel.chimneys = [];
kernel.lanternHeads = [];
}
