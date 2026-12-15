/**
 * 第 55 層 鋼鐵要塞格朗札姆 — 碰撞系統
 * 職責：碰撞體與滑移解算
 * 來源：原單檔 index.html 第 642–660 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：clamp, lerp
 * 匯出（kernel 共享）：collide, colliders, deck, groundAt, solid, surfaces
 */

let kernel;

    /* {x1,z1,x2,z2,h} or ramp {..,axis,h0,h1} */
function solid(x,z,w,d,y0,y1,ry){
  if(ry&&Math.abs(Math.sin(ry))>0.7){var t=w;w=d;d=t;}
  var c={x1:x-w/2,z1:z-d/2,x2:x+w/2,z2:z+d/2,y0:y0||0,y1:(y1===undefined?30:y1)};
  kernel.colliders.push(c);return c;
}

function deck(x,z,w,d,h){kernel.surfaces.push({x1:x-w/2,z1:z-d/2,x2:x+w/2,z2:z+d/2,h:h})}

function groundAt(x,z,y){
  var best=0;
  for(var i=0;i<kernel.surfaces.length;i++){var s=kernel.surfaces[i];
    if(x<s.x1||x>s.x2||z<s.z1||z>s.z2)continue;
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
