/**
 * 第 56 層 帕尼村與巨樹古道 — 聖龍聯合要塞
 * 職責：東側高地要塞與城牆
 * 來源：原單檔 index.html 第 1925–1952 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：CONE, CYL, FORT, RB, SPH, TAU, TOR, archPlane, archTrim, bigGlowPts, brazier, collide, collideBox, flags, glowPts, groundH, pop, push, put, rr, worldPt
 * 匯出（kernel 共享）：buildFortress, wavyBanner
 */

let kernel;


/* ══════════ Divine Dragon fortress, eastern highland ══════════ */
function wavyBanner(w,h,amp){
  const g=new kernel.THREE.PlaneGeometry(w,h,12,16),p=g.attributes.position;
  for(let i=0;i<p.count;i++){const px=p.getX(i),py=p.getY(i),t=(h/2-py)/h;
    p.setZ(i,Math.sin(px*2.6+t*4)*amp*t+Math.sin(t*7)*amp*.4*t);
    p.setX(i,px*(1-t*.06))}
  g.computeVertexNormals();return g}

function tower(x,z,r,h,roof){
  const y=kernel.groundH(x,z);
  kernel.put("stone",kernel.CYL(r,r*1.14,h,20),x,y+h/2-1,z,{uvx:6,uvy:Math.round(h/4.4),uv:1});
  kernel.put("stone",kernel.CYL(r*1.2,r*1.02,1.1,20),x,y+h-.6,z,{uvx:6,uv:1});
  for(let i=0;i<16;i++){const a=i/16*kernel.TAU;                                  // corbels + merlons
    kernel.put("stone",kernel.RB(.34,.8,.5,.05),x+Math.cos(a)*(r+.18),y+h-1.4,z+Math.sin(a)*(r+.18),{ry:-a,uv:1});
    if(i%2===0)kernel.put("stone",kernel.RB(.85,1.0,.36,.05),x+Math.cos(a)*(r*1.14),y+h+.45,z+Math.sin(a)*(r*1.14),{ry:-a+Math.PI/2,uv:1.1})}
  for(let i=0;i<4;i++){const a=i/4*kernel.TAU+.6,wy=y+h*.42+i*1.4;                // arrow slits, lit
    kernel.push(x+Math.cos(a)*(r+.06),wy,z+Math.sin(a)*(r+.06),{ry:-a+Math.PI/2});
    kernel.put("dark",kernel.archPlane(.5,1.5),0,0,0);
    kernel.put("window",kernel.archPlane(.3,1.28),0,.06,.04);
    kernel.glowPts.push(kernel.worldPt(0,.7,.5));kernel.pop()}
  if(roof){
    kernel.put("slate",kernel.CONE(r*1.34,r*1.85,20),x,y+h+r*.92+.6,z,{uvx:7,uvy:2.4,uv:1});
    kernel.put("iron",kernel.CYL(.05,.07,3.4,7),x,y+h+r*1.85+1.6,z);
    kernel.put("brass",kernel.SPH(.2,10,8),x,y+h+r*1.85+.8,z);
    kernel.flags.push({x:x,y:y+h+r*1.85+3.1,z:z,s:1.15,ry:kernel.rr(0,3)});
  }
  kernel.collide(x,z,r+.28,{y0:y-1.5,y1:y+h+2,kind:"tower"});
  return y;
}

function buildFortress(){
  const{x,z}=kernel.FORT,y=kernel.groundH(x,z);
  // curtain walls with wall-walk
  const W=17,D=13;
  [[0,-D,W*2,0,Math.PI],[0,D,W*2,0,0],[-W,0,D*2,1,-Math.PI/2],[W,0,D*2,1,Math.PI/2]].forEach(wl=>{
    const wx=x+wl[0],wz=z+wl[1],len=wl[2],vert=wl[3];
    kernel.push(wx,y-1,wz,{ry:wl[4]});
    if(wl[0]===-W){ // west wall carries the gate
      [-1,1].forEach(s=>kernel.put("stone",kernel.RB(len/2-3.4,8.5,2.2,.12),s*(len/4+1.7),4.25,0,kernel.wallUV(len/2-3.4,8.5)));
      kernel.put("stone",kernel.RB(8.6,3.4,2.4,.12),0,6.9,0,{uvx:2.4,uv:1});
      kernel.put("dark",kernel.archPlane(4.6,5.6),0,0,1.16);
      kernel.put("door",kernel.archPlane(4.1,5.3),0,.1,1.24);
      kernel.archTrim(4.5,5.5,1.2);
      for(let i=0;i<7;i++)kernel.put("iron",kernel.CYL(.05,.05,5.4,6),-1.8+i*.6,2.9,1.5);   // portcullis
      [1.2,2.9,4.6].forEach(yy=>kernel.put("iron",kernel.CYL(.045,.045,4.0,6),0,yy,1.5,{rz:Math.PI/2}));
      [-1,1].forEach(s=>{kernel.put("banner",kernel.wavyBanner(2.0,5.2,.3),s*4.6,5.4,1.45);
        kernel.put("iron",kernel.CYL(.05,.05,2.5,7),s*4.6,8.15,1.4,{rz:Math.PI/2});
        kernel.brazier(s*3.4,.4,2.6,1.15)});
    }else kernel.put("stone",kernel.RB(len,8.5,2.2,.12),0,4.25,0,kernel.wallUV(len,8.5));
    kernel.put("stone",kernel.RB(len,.5,2.9,.06),0,8.7,0,{uvx:8,uv:1});
    for(let i=0;i<len/1.7;i++)kernel.put("stone",kernel.RB(1.0,1.05,.4,.05),-len/2+.8+i*1.7,9.45,1.15,{uv:1.1});
    kernel.pop();
    if(wl[0]===-W){
      [-1,1].forEach(s=>{
        kernel.collideBox(wx,z+s*8.2,1.14,4.85,0,{y0:y-1.5,y1:y+8.4,kind:"fortwall"});
        kernel.collide(wx-2.6,z+s*3.4,.68,{y0:y-1,y1:y+1.7,kind:"brazier",los:false});
      });
      // lowered portcullis and barred timber door fill the opening
      kernel.collideBox(wx,z,1.22,3.42,0,{y0:y-1.2,y1:y+6.2,kind:"portcullis"});
    }else if(vert)kernel.collideBox(wx,wz,1.14,len/2,0,{y0:y-1.5,y1:y+8.4,kind:"fortwall"});
    else kernel.collideBox(wx,wz,len/2,1.14,0,{y0:y-1.5,y1:y+8.4,kind:"fortwall"});
  });
  tower(x-W,z-D,3.6,15,true);tower(x-W,z+D,3.6,14,true);
  tower(x+W,z-D,3.4,13,true);tower(x+W,z+D,3.4,13.5,false);
  tower(x-W,z-6.5,2.5,12,true);tower(x-W,z+6.5,2.5,12,true);
  // keep: stepped mass, great window, twin spires
  kernel.push(x+4,y-1,z,{ry:-.06});
  kernel.put("stone",kernel.RB(15,13,12,.18),0,6.5,0,kernel.wallUV(15,13));
  kernel.put("stone",kernel.RB(11.5,7,9.5,.15),.6,16.4,0,{uvx:4,uvy:2,uv:1});
  kernel.put("stone",kernel.RB(15.8,.7,12.8,.08),0,13.2,0,{uvx:5,uv:1});
  for(let i=0;i<9;i++)kernel.put("stone",kernel.RB(1.05,1.1,.42,.05),-6.8+i*1.7,14.1,6.1,{uv:1.1});
  for(let i=0;i<9;i++)kernel.put("stone",kernel.RB(1.05,1.1,.42,.05),-6.8+i*1.7,14.1,-6.1,{uv:1.1});
  [-1,1].forEach(s=>{ // slate gables
    kernel.put("slate",kernel.RB(12.6,.22,6.4,.05),.6,22.3,s*2.5,{rx:s*.72,uvx:5,uvy:2.2,uv:1});
    const sh=new kernel.THREE.Shape();sh.moveTo(-4.7,0);sh.lineTo(4.7,0);sh.lineTo(0,3.6);sh.closePath();
    kernel.put("stone",new kernel.THREE.ShapeGeometry(sh),.6+s*5.7,19.9,0,{ry:s>0?Math.PI/2:-Math.PI/2,uv:.3})});
  kernel.put("iron",kernel.CYL(.12,.14,12.8,9),.6,24.6,0,{rz:Math.PI/2});
  // great west window, glowing over the village
  kernel.push(-7.56,5.2,0,{ry:-Math.PI/2});
  kernel.put("dark",kernel.archPlane(3.6,7.4),0,0,0);
  kernel.put("window",kernel.archPlane(3.1,7.0),0,.14,.07);
  kernel.archTrim(3.5,7.3,.06);
  [-1.05,0,1.05].forEach(px=>kernel.put("stone",kernel.RB(.2,6.6,.16,.03),px,3.4,.14,{uv:1.2}));
  kernel.put("stone",kernel.TOR(1.05,.13),0,5.6,.14,{uv:1.2});
  kernel.bigGlowPts.push(kernel.worldPt(0,3.8,1.2));
  kernel.pop();
  [-3.6,3.6].forEach(pz=>{kernel.push(-7.56,2.4,pz,{ry:-Math.PI/2});
    kernel.put("window",kernel.archPlane(.9,2.0),0,0,.05);kernel.archTrim(.95,2.0,.04);
    kernel.glowPts.push(kernel.worldPt(0,1,.5));kernel.pop()});
  [-1,1].forEach(s=>kernel.put("banner",kernel.wavyBanner(2.4,7.5,.36),-7.9,9.5,s*4.6,{ry:-Math.PI/2}));
  kernel.pop();
  kernel.collideBox(x+4,z,7.55,6.05,-.06,{y0:y-1.5,y1:y+21,kind:"keep"});
  tower(x+11,z-7.5,2.7,24,true);tower(x+11,z+7.5,2.7,22,true);
  tower(x+4.6,z,2.2,30,true);
  kernel.flags.push({x:x-13,y:y+13.5,z:z,s:1.5,ry:.6});
  kernel.put("iron",kernel.CYL(.06,.09,7,8),x-13,y+10.5,z);
  kernel.collide(x-13,z,.2,{y0:y+6,y1:y+14,kind:"flagpole",los:false});
  // approach: banners, braziers, standing stones of the guild
  for(let i=0;i<4;i++){const px=x-24-i*7,pz=z+2+i*1.6;
    [-1,1].forEach(s=>{const qx=px,qz=pz+s*4.6,qy=kernel.groundH(qx,qz);
      kernel.put("log",kernel.CYL(.09,.13,7.5,9),qx,qy+3.75,qz);
      kernel.put("iron",kernel.CYL(.04,.04,2.0,6),qx,qy+7.2,qz,{rz:Math.PI/2,ry:.4});
      kernel.put("banner",kernel.wavyBanner(1.5,3.6,.24),qx,qy+5.3,qz,{ry:.4+Math.PI/2});
      kernel.put("brass",kernel.SPH(.13,9,7),qx,qy+7.7,qz);
      kernel.collide(qx,qz,.2,{y1:qy+7.6,kind:"bannerpole",los:false})})}
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.wavyBanner = wavyBanner;
  kernel.buildFortress = buildFortress;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;
}
