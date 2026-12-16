"use strict";
// 小街指引只回傳步行折線。沒有角色移動、儲存或授予權限的能力。
const WardPath=(()=>{
  // 一樓門前的站位與快捷鏡位是兩回事，兩者都沿用背風坪的座標。
  const places=[
    ["court","北巷","採光院矮門",0,-13.71,"","沿石階上去，親手推開矮門"],
    ["shop","工坊","東邊的工坊",14.43,2.965,"shop","找水池北邊的木輪"],
    ["bell","鐘塔","報時塔",13.491,3.69,"bell","站到水池與工坊之間看塔"],
    ["quay","棧橋","運材棧橋",6.955,11.871,"quay","從兩根繫纜柱之間走上去"],
    ["entry","自宅","旅人的家",6,3.42,"entry","沿著銅線，穿過自宅門洞"],
    ["blueDoor","藍窗","小琉璃家門廊",-5.37,4.58,"blueDoor","私宅只到花架旁"],
    ["market","市集","西邊的建材行",-15.12,3.885,"market","彩釉掛在左邊的木架上"],
    ["public","備料","公用備料間",0,1.16,"public","公用入口朝南，兩側都能到"]
  ].map(([id,label,title,x,z,jump,tip],i)=>({id,label,title,x,z,jump,tip,i}));
  const nodes=[
    [-15.2,5.92],[-10.31,6.07],[-5.43,6.57],[0,6.46],[6,6.19],[10.22,6.17],[12.15,6.25],
    [-10.31,3.877],[-10.31,-2.233],[-10.31,-5.975],[0,-5.957],[10.18,-5.977],[10.18,-1.05],[10.18,3.46],
    [0,-11.875],[0,-13.836],[0,-.45],[6,3.34],[6,1.491],[6.994,1.28],[6.994,-1.745],
    [7,8.74],[7,10.755],[6.983,11.67],[12,3.542],[14.4,3.61],[17,3.58],[17.95,6.453],[17.84,-5.995],
    [-15.214,3.31],[-5.46,4.78],[.04,1.48],[6,8.77],[-5.2,8.79],[.3,8.61],[-15.58,8.073]
  ].map(([x,z])=>({x,z}));
  const lines=[
    [0,1,2,3,4,5,6,24,25,26,27],[1,7,8,9,10,11,12,13,5],[10,14,15],[16,31,3],
    [4,17,18,19,20],[5,24],[13,24],[4,21,22,23],[6,5,21],[25,24],[11,28],[29,0,35,33,34,32,21],
    [30,2,33],[3,34],[4,32],[9,8],[0,7],[2,7],[17,13]
  ];
  const delta=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
  function visible(pass,a,b,margin=.092){
    const n=Math.ceil(delta(a,b)/.068);
    for(let k=1;k<=n;k++){
      const t=k/n,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;
      if(!pass(x,z))return false;
      const m=Math.min(k*.032,(n-k)*.032,margin);
      if(m>0&&(!pass(x-m,z-m)||!pass(x+m,z+m)||!pass(x-m,z+m)||!pass(x+m,z-m)))return false;
    }
    return true;
  }
  function network(pass){
    let graph=null;
    function links(){
      if(graph)return graph;
      graph=nodes.map(()=>[]);
      for(const row of lines)for(let k=1;k<row.length;k++){
        const i=row[k-1],j=row[k];
        if(!graph[i].includes(j)&&pass(nodes[i].x,nodes[i].z)&&visible(pass,nodes[i],nodes[j])){
          graph[i].push(j);graph[j].push(i);
        }
      }
      return graph;
    }
    function near(p){
      const ids=nodes.map((q,i)=>[i,delta(p,q)]).sort((a,b)=>a[1]-b[1]);
      const found=[];
      for(const [k,d] of ids){
        if(found.length>=4||found.length&&d>8.3)break;
        if(visible(pass,p,nodes[k]))found.push(k);
      }
      return found;
    }
    function plan(a,b){
      if(!pass(a.x,a.z)||!pass(b.x,b.z))return [];
      if(visible(pass,a,b))return [b];
      // 只在選地點或真的走偏時探索路口。移動手指和轉頭不重建整條街。
      const roads=links(),start=near(a),finish=new Set(near(b));
      const cost=nodes.map(()=>Infinity),prev=nodes.map(()=>-1),pool=new Set(start);
      for(const k of start)cost[k]=delta(a,nodes[k]);
      let tail=-1,best=Infinity;
      while(pool.size){
        let i=-1;
        for(const k of pool)if(i<0||cost[k]<cost[i])i=k;
        pool.delete(i);
        if(cost[i]>=best)break;
        if(finish.has(i)&&cost[i]+delta(nodes[i],b)<best){
          best=cost[i]+delta(nodes[i],b);tail=i;
        }
        for(const j of roads[i]){
          const d=cost[i]+delta(nodes[i],nodes[j]);
          if(d<cost[j]){cost[j]=d;prev[j]=i;pool.add(j)}
        }
      }
      if(tail<0)return [];
      const leg=[b];
      for(let k=tail;k>=0;k=prev[k])leg.unshift(nodes[k]);
      let p=a;const route=[];
      for(let j=0;j<leg.length;j++){
        for(let t=leg.length-1;t>j;t--)if(visible(pass,p,leg[t])){j=t;break}
        if(!visible(pass,p,leg[j]))return [];
        p=leg[j];route.push(p);
      }
      return route;
    }
    return {plan,open:(a,b)=>visible(pass,a,b,.048)};
  }
  return {places,network,delta};
})();
if(typeof module!=="undefined")module.exports=WardPath;
