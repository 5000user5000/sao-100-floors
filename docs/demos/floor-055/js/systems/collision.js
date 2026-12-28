/**
 * 第 55 層 鋼鐵要塞格朗札姆 — 碰撞系統
 * 職責：碰撞體與滑移解算
 * 來源：原單檔 index.html 第 642–660 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：clamp, lerp
 * 匯出（kernel 共享）：collide, colliders, deck, groundAt, solid, surfaces
 */

let kernel;

    /* {x1,z1,x2,z2,h} or ramp {..,axis,h0,h1} */
/* 旋轉障礙：ry 近 0/180° 直接 AABB、近 90° 交換寬深（皆精確）；
   中間角度存 OBB（cx/cz/hw/hd/ry），collide 轉本地座標解算，
   避免 AABB 近似在塔樓環牆等斜面把通道堵死（2026-12-15 逐棟驗證）。 */
function solid(x,z,w,d,y0,y1,ry){
  var c={y0:y0||0,y1:(y1===undefined?30:y1)};
  if(ry){
    var a=Math.abs(((ry%Math.PI)+Math.PI)%Math.PI);
    if(a<0.01||a>Math.PI-0.01)ry=0;
    else if(Math.abs(a-Math.PI/2)<0.01){var t=w;w=d;d=t;ry=0;}
  }
  if(ry){
    var co=Math.cos(ry),si=Math.sin(ry);
    var ex=Math.abs(co)*w/2+Math.abs(si)*d/2,ez=Math.abs(si)*w/2+Math.abs(co)*d/2;
    c.x1=x-ex;c.x2=x+ex;c.z1=z-ez;c.z2=z+ez;
    c.cx=x;c.cz=z;c.hw=w/2;c.hd=d/2;c.ry=ry;c.co=co;c.si=si;
  }else{
    c.x1=x-w/2;c.z1=z-d/2;c.x2=x+w/2;c.z2=z+d/2;
  }
  kernel.colliders.push(c);return c;
}

function deck(x,z,w,d,h){kernel.surfaces.push({x1:x-w/2,z1:z-d/2,x2:x+w/2,z2:z+d/2,h:h})}

/* 圓形平台支撐（轉移門圓台等）：各階頂高納入地面計算，站上不埋腿 */
function discDeck(x,z,r,h){kernel.surfaces.push({cx:x,cz:z,r:r,h:h,
  x1:x-r,z1:z-r,x2:x+r,z2:z+r})}

function groundAt(x,z,y){
  var best=0;
  for(var i=0;i<kernel.surfaces.length;i++){var s=kernel.surfaces[i];
    if(x<s.x1||x>s.x2||z<s.z1||z>s.z2)continue;
    if(s.r!==undefined&&Math.hypot(x-s.cx,z-s.cz)>s.r)continue;
    var h=s.h;
    if(s.axis==="z")h=kernel.lerp(s.h0,s.h1,kernel.clamp((z-s.z1)/(s.z2-s.z1),0,1));
    if(s.axis==="x")h=kernel.lerp(s.h0,s.h1,kernel.clamp((x-s.x1)/(s.x2-s.x1),0,1));
    if(h<=y+0.62&&h>best)best=h;}
  return best;
}

function collide(p,r,y){
  for(var n=0;n<2;n++)for(var i=0;i<kernel.colliders.length;i++){var c=kernel.colliders[i];
    if(c.off)continue;
    if(y>=c.y1-0.35||y+1.7<=c.y0)continue;
    if(p.x<c.x1-r||p.x>c.x2+r||p.z<c.z1-r||p.z>c.z2+r)continue;
    if(c.ry){ /* OBB：轉本地座標夾取，再把推出向量轉回世界 */
      var ox=p.x-c.cx,oz=p.z-c.cz;
      var lx=ox*c.co-oz*c.si,lz=ox*c.si+oz*c.co;
      var qx=kernel.clamp(lx,-c.hw,c.hw),qz=kernel.clamp(lz,-c.hd,c.hd);
      var ex2=lx-qx,ez2=lz-qz,e2=ex2*ex2+ez2*ez2;
      if(e2>=r*r)continue;
      if(e2>1e-6){var ed=Math.sqrt(e2);lx=qx+ex2/ed*r;lz=qz+ez2/ed*r;}
      else{var ll=lx+c.hw,rr2=c.hw-lx,tt=lz+c.hd,bb=c.hd-lz,mm=Math.min(ll,rr2,tt,bb);
        if(mm===ll)lx=-c.hw-r;else if(mm===rr2)lx=c.hw+r;
        else if(mm===tt)lz=-c.hd-r;else lz=c.hd+r;}
      p.x=c.cx+lx*c.co+lz*c.si;p.z=c.cz-lx*c.si+lz*c.co;
      continue;
    }
    var cx=kernel.clamp(p.x,c.x1,c.x2),cz=kernel.clamp(p.z,c.z1,c.z2);
    var dx=p.x-cx,dz=p.z-cz,d2=dx*dx+dz*dz;
    if(d2>=r*r)continue;
    if(d2>1e-6){var d=Math.sqrt(d2);p.x=cx+dx/d*r;p.z=cz+dz/d*r;}
    else{ /* inside: push out the short way */
      var l=p.x-c.x1,ri=c.x2-p.x,t=p.z-c.z1,bo=c.z2-p.z,m=Math.min(l,ri,t,bo);
      if(m===l)p.x=c.x1-r;else if(m===ri)p.x=c.x2+r;else if(m===t)p.z=c.z1-r;else p.z=c.z2+r;}
  }
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.solid = solid;
  kernel.deck = deck;
  kernel.discDeck = discDeck;
  kernel.groundAt = groundAt;
  kernel.collide = collide;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ============ collision world ============ */
kernel.colliders = [];
   /* {x1,z1,x2,z2,y0,y1,off} */
kernel.surfaces = [];
}
