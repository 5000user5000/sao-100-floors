// 遠方雪原沿用相同高度、UV、法線與邊界頂點。只有內側的索引變稀疏，
// 相鄰兩塊即使在不同細節等級也能相接。碰撞查詢一律用原高度場。
import * as THREE from 'three';

export function farGround(near, n, row, col, size) {
  const xmax=Math.min(n-1,col+size), zmax=Math.min(n-1,row+size), ix=[];
  const v=(x,z)=>z*n+x;
  const next=(a,b)=>b-a<=5?b:a+4;
  for(let z=row; z<zmax; z=next(z,zmax)) for(let x=col; x<xmax; x=next(x,xmax)){
    const X=next(x,xmax), Z=next(z,zmax);
    const a=v(x,z), b=v(x,Z), c=v(X,Z), d=v(X,z);
    if(x>col && X<xmax && z>row && Z<zmax){
      ix.push(a,b,d,d,b,c);
    }else if(X-x<2 || Z-z<2){
      for(let i=x;i<X;i++)for(let j=z;j<Z;j++){
        const k=v(i,j);
        ix.push(k,k+n,k+1,k+1,k+n,k+n+1);
      }
    }else{
      const ctr=v((x+X)>>1,(z+Z)>>1);
      function edge(start,end,step,fine){
        if(fine)for(let t=start;t!==end;t+=step)ix.push(t,t+step,ctr);
        else ix.push(start,end,ctr);
      }
      edge(a,b,n,x===col); edge(b,c,1,Z===zmax);
      edge(c,d,-n,X===xmax); edge(d,a,-1,z===row);
    }
  }
  const far=new THREE.BufferGeometry();
  for(const k in near.attributes)far.setAttribute(k,near.attributes[k]);
  far.setIndex(new THREE.BufferAttribute(new Uint32Array(ix),1));
  far.boundingSphere=near.boundingSphere;far.boundingBox=near.boundingBox;
  return far;
}

// 只登記座標已烘進幾何、直接掛在野外場景下的固定物件。
// 離開時多保留幾公尺，避免鏡頭在門檻附近反覆切換。
export function sceneRanges(W) {
  const list=[], low=W.q.low, gain=low?1:W.q.high?1.65:1.32;
  function register(obj,range,far=null,exact=false){
    if(!obj.geometry.boundingSphere)obj.geometry.computeBoundingSphere();
    const s=obj.isInstancedMesh?obj.boundingSphere:obj.geometry.boundingSphere;
    if(!far && s.radius>70)return; // 繫船柱這種高過天際線的東西，多遠都要看得到
    const enter=(exact?range:range*gain)+s.radius;
    list.push({obj,c:s.center,enter:enter*enter,exit:(enter+7)**2,near:obj.geometry,far,shown:true});
  }
  for(const o of W.g.children){
    if(!o.isInstancedMesh)continue;
    if(o.name==='grass')register(o,low?35:63,null,true);
    else if(o.name==='rock')register(o,152);
    else if(/^(bank_|bush|planter|holly|bench|sled|crates|bollard)/.test(o.name))register(o,77);
    else if(/^(lamp|brazier|stall_|sign)/.test(o.name))register(o,117);
  }
  for(const group of W.townGroups) for(const o of group.children){
    // 雪帽和冰柱緊貼有投影的屋頂與牆。沿用下層建築的陰影。
    if(/^(snow|ice)$/.test(o.name))o.castShadow=false;
    // 合批之後不能一件件藏，改成告訴合批多遠以外不畫；高過天際線的照舊多遠都看得到
    if(/^(ice|carve|iron|cloth)$/.test(o.name)){ if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere(); if(o.geometry.boundingSphere.radius<=70)o.userData.reach=115*gain; }
  }
  for(const tile of W.terrainMesh.children)register(tile,142,tile.userData.far);
  return camera=>{
    for(let i=0;i<list.length;i++){
      const d=list[i],show=camera.distanceToSquared(d.c)<(d.shown?d.exit:d.enter);
      if(show===d.shown)continue;
      d.shown=show;
      if(d.far)d.obj.geometry=show?d.near:d.far;
      else d.obj.visible=show;
    }
  };
}
