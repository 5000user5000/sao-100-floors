/**
 * 第 47 層 回憶之丘與繁花之城 — 碰撞系統
 * 職責：全場碰撞與滑移解算
 * 來源：原單檔 index.html 第 674–705 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：_mark, clamp, colliderNear
 * 匯出（kernel 共享）：colBox, colCircle, colliders, resolveCollisions
 */

let kernel;

 // {x,z,r} 圓 | {x,z,hw,hd,ry} 旋轉盒
function colCircle(x,z,r,y0,y1){kernel.colliders.push({x,z,r,y0,y1})}

function colBox(x,z,hw,hd,ry,y0,y1){kernel.colliders.push({x,z,hw,hd,ry:ry||0,cos:Math.cos(ry||0),sin:Math.sin(ry||0),y0,y1})}

function resolveCollisions(p,rad,extra,refY){ /* refY: 角色腳底高度，樓上家具不擋樓下（y0/y1 範圍外略過） */
  for(let iter=0;iter<3;iter++){
    for(const c of kernel.colliderNear(p.x,p.z)){
      if(refY!==undefined&&c.y0!==undefined&&(refY<c.y0-0.45||refY>c.y1))continue;
      const dx=p.x-c.x,dz=p.z-c.z;
      if(c.r!==undefined){const d2=dx*dx+dz*dz,rr2=c.r+rad;
        if(d2<rr2*rr2&&d2>1e-6){const d=Math.sqrt(d2);p.x=c.x+dx/d*rr2;p.z=c.z+dz/d*rr2}
        else if(d2<=1e-6)p.x=c.x+rr2;
      }else{
        if(Math.abs(dx)>c.hw+c.hd+rad+1||Math.abs(dz)>c.hw+c.hd+rad+1)continue;
        const lx=dx*c.cos-dz*c.sin, lz=dx*c.sin+dz*c.cos;
        const qx=kernel.clamp(lx,-c.hw,c.hw), qz=kernel.clamp(lz,-c.hd,c.hd);
        let ox=lx-qx, oz=lz-qz; const d2=ox*ox+oz*oz;
        if(d2<rad*rad){
          let nx,nz;
          if(d2>1e-8){const d=Math.sqrt(d2);nx=qx+ox/d*rad;nz=qz+oz/d*rad}
          else{const px=c.hw-Math.abs(lx),pz=c.hd-Math.abs(lz);
            if(px<pz){nx=(lx>=0?1:-1)*(c.hw+rad);nz=lz}else{nx=lx;nz=(lz>=0?1:-1)*(c.hd+rad)}}
          p.x=c.x+nx*c.cos+nz*c.sin; p.z=c.z-nx*c.sin+nz*c.cos;
        }
      }
    }
    if(extra)for(const c of extra){const dx=p.x-c.x,dz=p.z-c.z,d2=dx*dx+dz*dz,rr2=c.r+rad;
      if(d2<rr2*rr2&&d2>1e-6){const d=Math.sqrt(d2);p.x=c.x+dx/d*rr2;p.z=c.z+dz/d*rr2}}
    if(kernel.dynamicColliders)for(const c of kernel.dynamicColliders){ /* 門/花門動態碰撞 */
      const dx=p.x-c.x,dz=p.z-c.z,d2=dx*dx+dz*dz,rr2=c.r+rad;
      if(d2<rr2*rr2&&d2>1e-6){const d=Math.sqrt(d2);p.x=c.x+dx/d*rr2;p.z=c.z+dz/d*rr2}}
  }
  const rr3=Math.hypot(p.x,p.z+18);
  if(rr3>168){p.x*=168/rr3;p.z=-18+(p.z+18)*168/rr3}
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.colCircle = colCircle;
  kernel.colBox = colBox;
  kernel.resolveCollisions = resolveCollisions;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ---------- 碰撞 ---------- */
kernel.colliders = [];


kernel._mark("helpers");
}
