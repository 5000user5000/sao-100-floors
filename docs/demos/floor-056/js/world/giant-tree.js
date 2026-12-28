/**
 * 第 56 層 帕尼村與巨樹古道 — 巨樹古道
 * 職責：巨樹、鋼柱、螺旋棧道、瞭望台
 * 來源：原單檔 index.html 第 1741–1741 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：CONE, CYL, PLANE, RB, SPH, TAU, TOR, TREE, V3, beam, brazier, canopy, clamp, collide, collideBox, collideSeg, fbm, groundH, lanternHead, lanternPost, lerp, pop, push, put, rng, rr, standingStone, steelColumn, supportBox, supportRamp, tube, worldPt
 * 匯出（kernel 共享）：buildTree
 */

let kernel;


/* ══════════ the giant tree + riveted steel column ══════════ */
function buildTree(){
  const{x,z}=kernel.TREE,y0=kernel.groundH(x,z);
  // trunk: flared, gnarled, leaning a breath toward the village
  const tg=new kernel.THREE.CylinderGeometry(1.5,4.6,44,26,30);
  const p=tg.attributes.position,v=new kernel.V3();
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);
    const t=(v.y+22)/44,a=Math.atan2(v.z,v.x);
    const gnarl=1+(kernel.fbm(Math.cos(a)*2.2+5,t*7+Math.sin(a)*2.2,4)-.5)*.38
                 +Math.sin(a*7+t*5)*.07*(1-t);
    const flare=1+Math.pow(Math.max(0,1-t*4.4),2)*.62*(0.7+0.5*Math.max(0,Math.sin(a*6+1.2)));
    v.x*=gnarl*flare;v.z*=gnarl*flare;
    v.x+=Math.sin(t*2.1)*1.6*t;v.z+=t*t*2.4;
    p.setXYZ(i,v.x,v.y,v.z)}
  tg.computeVertexNormals();
  kernel.put("bark",tg,x,y0+20.5,z,{uvx:5,uvy:7,uv:1});
  // root buttresses + surface roots the road climbs over
  for(let i=0;i<9;i++){const a=i/9*kernel.TAU+.35,L=kernel.rr(9,15);
    kernel.put("bark",kernel.tube([
      [x+Math.cos(a)*2.2,y0+5.5,z+Math.sin(a)*2.2],
      [x+Math.cos(a)*4.6,y0+1.7,z+Math.sin(a)*4.6],
      [x+Math.cos(a)*L*.65,kernel.groundH(x+Math.cos(a)*L*.65,z+Math.sin(a)*L*.65)+.75,z+Math.sin(a)*L*.65],
      [x+Math.cos(a)*L,kernel.groundH(x+Math.cos(a)*L,z+Math.sin(a)*L)-.2,z+Math.sin(a)*L]],
      .62,18,8),0,0,0,{uvy:3,uv:1});
    kernel.collideSeg(x+Math.cos(a)*3.2,z+Math.sin(a)*3.2,x+Math.cos(a)*6.6,z+Math.sin(a)*6.6,.62,
      {y0:y0-1,y1:y0+2.15,kind:"root"});
    kernel.collideSeg(x+Math.cos(a)*6.6,z+Math.sin(a)*6.6,x+Math.cos(a)*L*.82,z+Math.sin(a)*L*.82,.48,
      {y0:y0-1,y1:y0+.84,kind:"root",los:false})}
  // tapered trunk bands: the stair can hug the bark without entering it
  [[7.35,-1,3.2,0,0],[6.05,3.2,8,.18,.08],[5.0,8,14,.42,.24],
   [4.1,14,22.5,.68,.48],[3.35,22.5,46,.95,.9]].forEach(b=>
    kernel.collide(x+b[3],z+b[4],b[0],{y0:y0+b[1],y1:y0+b[2],kind:"gianttree"}));
  // great limbs, then second-order branches
  const tips=[];
  for(let i=0;i<11;i++){const a=i/11*kernel.TAU+kernel.rr(-.25,.25),h=y0+24+kernel.rng()*15,L=kernel.rr(11,19)*(1-(h-y0-24)/38);
    const bx=x+Math.sin((h-y0)/44*2.1)*1.6,bz=z+Math.pow((h-y0)/44,2)*2.4;
    const mx=bx+Math.cos(a)*L*.52,mz=bz+Math.sin(a)*L*.52,my=h+2.6+kernel.rng()*2;
    const ex=bx+Math.cos(a)*L,ez=bz+Math.sin(a)*L,ey=h+5.5+kernel.rng()*3.5;
    kernel.put("bark",kernel.tube([[bx,h-1.5,bz],[bx+Math.cos(a)*2.4,h+.8,bz+Math.sin(a)*2.4],[mx,my,mz],[ex,ey,ez]],.52,18,8),0,0,0,{uvy:3,uv:1});
    tips.push([ex,ey,ez,L]);
    for(let j=0;j<4;j++){const a2=a+kernel.rr(-.9,.9),t=.45+j*.16;
      const sx=kernel.lerp(bx,ex,t),sy=kernel.lerp(h,ey,t)+1.2,sz=kernel.lerp(bz,ez,t),L2=kernel.rr(4,7.5);
      kernel.put("bark",kernel.tube([[sx,sy,sz],[sx+Math.cos(a2)*L2*.5,sy+1.6,sz+Math.sin(a2)*L2*.5],
        [sx+Math.cos(a2)*L2,sy+3.2+kernel.rng()*1.6,sz+Math.sin(a2)*L2]],.17,10,6),0,0,0,{uv:1.6});
      tips.push([sx+Math.cos(a2)*L2,sy+3.6,sz+Math.sin(a2)*L2,L2])}}
  tips.forEach(t=>kernel.canopy(t[0],t[1]+1.2,t[2],kernel.clamp(t[3]*.34,2.6,6),46,3.4,6.2));
  kernel.canopy(x+1.5,y0+47,z+2.5,9.5,220,4,7.5);
  // hanging moss + lantern strings in the lower limbs
  for(let i=0;i<26;i++){const a=kernel.rr(0,kernel.TAU),r=kernel.rr(6,14),lx=x+Math.cos(a)*r,lz=z+Math.sin(a)*r,ly=y0+kernel.rr(24,33);
    kernel.put("leaf",kernel.PLANE(kernel.rr(.7,1.3),kernel.rr(2.4,4.6)),lx,ly-1.6,lz,{ry:kernel.rr(0,3)})}
  /* steel column the tree has grown around — Act VI anchor, up to the ceiling */
  const cx=x+11.2,cz=z-4.0;
  kernel.steelColumn(cx,cz,1.7,94,y0-2);
  for(let y=y0+10;y<y0+46;y+=8){                                        // truss ties to the trunk
    const t=(y-y0)/44,tx=x+Math.sin(t*2.1)*1.6+2.2,tz=z+t*t*2.4;
    kernel.beam("iron",[cx-1.4,y,cz],[tx,y+1.2,tz],.11);
    kernel.beam("iron",[cx-1.4,y+4,cz],[tx,y+1.2,tz],.07);
    kernel.put("iron",kernel.TOR(2.5-t*1.1,.09),x+Math.sin(t*2.1)*1.6,y+1.2,z+t*t*2.4,{rx:Math.PI/2});
    kernel.put("steel",kernel.RB(2.6,.18,2.6,.04),cx,y+4.4,cz,{uv:1.4});}
  kernel.put("iron",kernel.tube([[cx+1.9,y0,cz+1],[cx+2.1,y0+22,cz+1.2],[cx+1.9,y0+48,cz+1],[cx+1.2,92,cz]],.22,24,8),0,0,0,{uvy:8,uv:1});
  kernel.put("brass",kernel.tube([[cx-2.0,y0+2,cz+1.4],[cx-2.2,y0+26,cz+1.6],[cx-1.6,y0+52,cz+1]],.1,20,7),0,0,0);
  // a root has swallowed the column base
  kernel.put("bark",kernel.tube([[x+3,y0+3.4,z-1],[cx-2.4,y0+2.2,cz+.6],[cx+.6,y0+3.6,cz-1.9],[cx+2.6,y0+.6,cz-.4]],.55,16,8),0,0,0,{uvy:2.4,uv:1});
  /* Spiral plank walkway + lookout. One route function feeds the treads,
     stringers, rails and support ribbon, so what you see is what you stand on. */
  const stairA0=1.35,stairTurns=1.9,stairSteps=104;
  function stairPt(t,radial){
    const a=stairA0+t*kernel.TAU*stairTurns;
    const r=kernel.lerp(10.2,6.6,Math.pow(t,.82))+(radial||0);
    const y=y0+.24+t*21.94;
    return {a:a,r:r,x:x+t*.8+Math.cos(a)*r,y:y,z:z+t*.7+Math.sin(a)*r};
  }
  const railOuter=[],railOuterMid=[],railInner=[],stringerO=[],stringerI=[];
  for(let i=0;i<stairSteps;i++){
    const t=i/(stairSteps-1),q=stairPt(t,0);
    kernel.put("wood",kernel.RB(2.55,.11,1.2,.02),q.x,q.y-.055,q.z,{ry:-q.a,uv:1.15});
    kernel.put("log",kernel.RB(2.35,.09,.14,.02),q.x,q.y-.16,q.z,{ry:-q.a,uv:1});
    if(i%4===0||i===stairSteps-1){
      const o=stairPt(t,1.18),n=stairPt(t,-1.18);
      kernel.put("log",kernel.CYL(.055,.075,1.24,7),o.x,q.y+.62,o.z);
      kernel.put("log",kernel.CYL(.045,.06,1.08,7),n.x,q.y+.54,n.z);
      railOuter.push([o.x,q.y+1.24,o.z]);railOuterMid.push([o.x,q.y+.68,o.z]);
      railInner.push([n.x,q.y+1.08,n.z]);
      stringerO.push([o.x,q.y-.22,o.z]);stringerI.push([n.x,q.y-.22,n.z]);
      // diagonal brackets back into the trunk
      kernel.beam("log",[o.x,q.y-.18,o.z],[x+t*.8+Math.cos(q.a)*(q.r-2.4),q.y-1.65,
        z+t*.7+Math.sin(q.a)*(q.r-2.4)],.075);
      if(i%16===8)kernel.lanternHead(o.x,q.y+1.48,o.z,.92);
    }
    if(i>0&&i%2===0){
      const a=stairPt((i-2)/(stairSteps-1),0);
      kernel.supportRamp(a.x,a.z,a.y,q.x,q.z,q.y,2.38,{kind:"treestair",thick:.16});
    }
    if(i>0&&i%4===0){
      const t0=(i-4)/(stairSteps-1);
      [[1.18,"rail"],[-1.18,"rail"]].forEach(rr2=>{
        const a=stairPt(t0,rr2[0]),b=stairPt(t,rr2[0]);
        kernel.collideSeg(a.x,a.z,b.x,b.z,.07,{y0:Math.min(a.y,b.y)+.04,
          y1:Math.max(a.y,b.y)+1.2,kind:rr2[1],los:false});
      });
    }
  }
  kernel.put("rope",kernel.tube(railOuter,.05,150,6),0,0,0);
  kernel.put("rope",kernel.tube(railOuterMid,.036,150,6),0,0,0);
  kernel.put("rope",kernel.tube(railInner,.042,150,6),0,0,0);
  kernel.put("log",kernel.tube(stringerO,.09,130,7),0,0,0,{uvy:18,uv:1});
  kernel.put("log",kernel.tube(stringerI,.085,130,7),0,0,0,{uvy:18,uv:1});
  // grounded entry landing, offering ribbons and a clear first step
  const entry=stairPt(0,0);
  kernel.put("stone",kernel.RB(3.4,.22,2.2,.06),entry.x-Math.sin(entry.a)*-1.15,kernel.groundH(entry.x,entry.z)+.08,
    entry.z-Math.cos(entry.a)*1.15,{ry:-entry.a,uv:1.5});
  [-1,1].forEach(s=>{
    const q=stairPt(0,s*1.35);
    kernel.put("log",kernel.CYL(.09,.13,2.5,9),q.x,kernel.groundH(q.x,q.z)+1.25,q.z);
    kernel.lanternHead(q.x,kernel.groundH(q.x,q.z)+2.65,q.z,1.05);
    kernel.collide(q.x,q.z,.18,{y1:kernel.groundH(q.x,q.z)+2.6,kind:"stairpost",los:false});
  });
  for(let i=0;i<14;i++){
    const q=stairPt(.012+i*.006,1.18);
    kernel.put("fabric",kernel.PLANE(.13,.52),q.x,q.y+.82,q.z,
      {ry:-q.a+Math.PI/2,rx:.12,col:[0xb8543f,0xd8c9a4,0x2e6d78,0xc8a468][i%4]});
  }
  // lookout platform facing the village and the labyrinth road
  const end=stairPt(1,0),la=end.a,ly=y0+22.24;
  const lx=x+.8+Math.cos(la)*8.1,lz=z+.7+Math.sin(la)*8.1;
  kernel.push(lx,ly,lz,{ry:-la});
  for(let i=0;i<11;i++)kernel.put("wood",kernel.RB(5.8,.12,.5,.02),0,-.06,-2.55+i*.51,{uv:1.3});
  [-2.9,2.9].forEach(px=>kernel.put("log",kernel.RB(.18,.18,5.8,.03),px,-.18,0));
  [[-2.65,-2.55],[2.65,-2.55],[-2.65,2.55],[2.65,2.55]].forEach(p=>{
    kernel.beam("log",[p[0],-.1,p[1]],[p[0]*.25,-4.8,p[1]*.25],.11);
    kernel.put("log",kernel.CYL(.09,.11,3.7,8),p[0],1.85,p[1]);
    const w=kernel.worldPt(p[0],0,p[1]);
    kernel.collide(w.x,w.z,.17,{y0:ly,y1:ly+3.7,kind:"lookoutpost",los:false});
  });
  kernel.put("shingle",kernel.CONE(4.65,1.95,4),-.25,4.55,0,{ry:Math.PI/4,uvx:4,uvy:1.5,uv:1,sx:1.08,sz:1.02});
  kernel.put("log",kernel.CYL(.06,.06,1.0,7),-.25,5.85,0);
  kernel.put("brass",kernel.SPH(.13,10,8),-.25,6.42,0);
  function deckRail(a,b){
    kernel.beam("log",[a[0],1.12,a[1]],[b[0],1.12,b[1]],.06);
    kernel.beam("log",[a[0],.6,a[1]],[b[0],.6,b[1]],.04);
    const n=Math.max(2,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/.46));
    for(let i=0;i<=n;i++)kernel.put("log",kernel.CYL(.04,.05,1.1,6),
      kernel.lerp(a[0],b[0],i/n),.55,kernel.lerp(a[1],b[1],i/n));
    const wa=kernel.worldPt(a[0],0,a[1]),wb=kernel.worldPt(b[0],0,b[1]);
    kernel.collideSeg(wa.x,wa.z,wb.x,wb.z,.07,{y0:ly+.04,y1:ly+1.18,kind:"rail",los:false});
  }
  deckRail([2.9,-2.8],[2.9,2.8]);                    // outer edge
  deckRail([-2.9,-2.8],[-2.9,2.8]);                  // trunk edge
  deckRail([-2.9,2.8],[2.9,2.8]);                    // far side
  deckRail([-2.9,-2.8],[-2.15,-2.8]);                // stair-side, with its gap
  deckRail([-.45,-2.8],[2.9,-2.8]);
  kernel.brazier(1.85,.03,1.85,.9);
  const lb=kernel.worldPt(1.85,0,1.85);
  kernel.collide(lb.x,lb.z,.56,{y0:ly,y1:ly+1.2,kind:"brazier",los:false});
  // spyglass, chart table, bench and stored signal lanterns
  kernel.put("brass",kernel.tube([[2.32,.05,-.25],[2.32,1.08,-.25]],.07,4,7),0,0,0);
  kernel.put("brass",kernel.CYL(.09,.14,1.15,10),2.48,1.3,-.25,{rz:-1.22});
  kernel.put("wood",kernel.RB(1.55,.09,.92,.02),.55,.82,2.15,{ry:.08,uv:1.1});
  [[-.65,-.36],[.65,-.36],[-.65,.36],[.65,.36]].forEach(p=>
    kernel.put("log",kernel.CYL(.05,.065,.82,7),.55+p[0],.41,2.15+p[1]));
  kernel.put("fabric",kernel.PLANE(1.28,.72),.55,.88,2.15,{rx:-Math.PI/2,ry:.08,col:0xd8c9a4});
  kernel.put("wood",kernel.RB(1.7,.09,.42,.02),-1.65,.5,2.25);
  [-.7,.7].forEach(o=>kernel.put("log",kernel.RB(.12,.5,.38,.02),-1.65+o,.25,2.25));
  {const bp=kernel.worldPt(-1.65,0,2.25); // 瞭望台長凳可坐
   if(kernel.addFurniture)kernel.addFurniture("chair",bp.x,ly,bp.z,-la,
     "瞭望台長凳",{seatY:.55});}
  {const sp=kernel.worldPt(2.48,1.5,-.25); // 望遠鏡目鏡世界座標（combat 用）
   kernel.lookoutSpyglass={x:sp.x,y:sp.y,z:sp.z,
     yaw:Math.atan2(Math.cos(-la),-Math.sin(-la))};}
  kernel.lanternHead(2.55,2.15,2.45,1);kernel.lanternHead(2.55,2.15,-2.45,1);
  const tw=kernel.worldPt(.55,0,2.15);
  kernel.collideBox(tw.x,tw.z,.82,.5,-la,{y0:ly,y1:ly+.92,kind:"charttable",los:false});
  kernel.supportBox(lx,lz,2.9,2.8,-la,ly,{kind:"lookout",thick:.18});
  kernel.pop();
  window.__treeLookout={x:lx,y:ly,z:lz,a:la,entry:{x:entry.x,y:entry.y,z:entry.z}};
  // shrine stones + offering lanterns at the roots
  for(let i=0;i<7;i++){const a=1.1+i*.34;
    kernel.standingStone(x+Math.cos(a)*11.5,z+Math.sin(a)*11.5,kernel.rr(1.6,3.2),-a,i%2===0)}
  kernel.lanternPost(x+4.5,z+10.5,2.6);kernel.lanternPost(x-5,z+9.5,.6);
  // ancient slab road from the postern
  const road=[[-10.2,-35],[-13,-46],[-17,-57],[-21,-67],[-23,-73]];
  for(let i=0;i<road.length-1;i++){const[a,b]=[road[i],road[i+1]],n=Math.hypot(b[0]-a[0],b[1]-a[1])/1.15;
    for(let j=0;j<n;j++){const t=j/n,px=kernel.lerp(a[0],b[0],t),pz=kernel.lerp(a[1],b[1],t);
      if(kernel.rng()>.9)continue;
      [-.85,.85].forEach(o=>{const qx=px+o+(kernel.rng()-.5)*.3,qz=pz+(kernel.rng()-.5)*.3;
        kernel.put("stone",kernel.RB(kernel.rr(1.2,1.6),.14,kernel.rr(.9,1.2),.05),qx,kernel.groundH(qx,qz)+.07,qz,
          {ry:(kernel.rng()-.5)*.24,rz:(kernel.rng()-.5)*.05,uv:1.2})})}}
  kernel.standingStone(-15.5,-50,3.4,.5,true);kernel.standingStone(-11,-52,2.6,-.3,false);
  kernel.standingStone(-20,-64,3.9,.9,true);
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.buildTree = buildTree;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;
}
