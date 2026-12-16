"use strict";
// 把圖冊的成果放回同一條街。臨時的水痕、試擺與正式座位分別計算。
const StreetFittings=(()=>{
  const wood="#995c37",oak="#ce8d51",end="#e8bc7c",iron="#1c4552",gold="#daa857",navy="#244e6a";
  const mint="#439680",fabric="#377a77",cream="#ffedbc",slate="#355d66",side=[-1,1],kit=StreetWork.get("seat");
  function works(data,id){
    if(!StreetWork.open(data))return null;
    const active=id==="seat",seen=StreetWork.read(data,"seat");
    const p=active?seen:seen.publicWork?{step:"done",plan:seen.publicWork.plan}:null;
    const paper=StreetWork.get("letter")?.windowState(data,id)||null;
    const beacon=StreetWork.get("beacon")?.lightState(data,id)||null;
    if(!p)return beacon||paper?{paper,beacon}:null;
    const finished=p.step==="done",both=finished||p.step==="trial",partial=both||p.step==="second";
    return {paper,beacon,bench:partial?p.plan:"",second:both,oldBench:!partial&&p.step!=="first",finished,
      trail:active?["start","wheels"].includes(p.step)?0:p.step==="bend"?1:2:0,
      temporary:p.step==="first"?p.plan:"",mobile:data.world.history.shop==="mobile"};
  }
  // 在板邊刻「青岑」。第二字的山偏高一角，兩筆的收尾留淺木色。
  function nameplate(g,x,z,f){
    const strokes=[
      [[1,1,8,1],[2,2.6,7,2.6],[0,4,9,4],[4.4,0,4.4,4],[2,9.6,2,5.4,7,5.4,7,9.7,6.16,9.35],[2,6.8,7,6.8],[2,8.2,7,8.2]],
      [[.9,.9,1.1,3.1,8,2.75,7.86,.25],[4.57,-.3,4.5,3.1],[0,6,4.8,3.5,9.4,5.48],[4.1,5.2,5.32,6.38],[1.3,7.2,7.1,6.9,4.3,10.2]]
    ];
    g.box(end,x,.351,z,.385,.15,.013,1);
    for(const n of side)g.tube(iron,[x+n*.163,.35,z],[x+n*.163,.35,z+f*.013],.009,.009,7,3);
    for(let j=0;j<2;j++)for(const line of strokes[j]){
      const pt=i=>[x+f*(j*.145-.13+line[i]*.0127),.407-line[i+1]*.01158-j*.003,z+f*.009];
      for(let k=2;k<line.length;k+=2)g.beam("#4a3123",pt(k-2),pt(k),.0061,.005,1);
    }
  }
  function bench(g,x,z,span,f,sign=true){
    const {box,tube,beam}=g;
    for(const a of side){
      const u=x+(span*.5-.137)*a;
      for(const t of side){
        const v=z+.145*t;
        beam(wood,[u+.041*a,.039,v+t*.033],[u,.396,v],.086,.087,1);
        box(iron,u+.04*a,.049,v+t*.033,.098,.078,.104,3);
      }
      box(oak,u,.366,z,.107,.121,.473,1);
      box(end,u,.224,z,.059,.061,.397,1);
      beam(wood,[u,.195,z],[u-.154*a,.392,z],.051,.051,1);
    }
    for(let t=-1;t<=1;t++){
      box(t===0?end:oak,x,.447,z+t*.15,span,.063,.145,1);
      for(const a of side)tube(wood,[x+a*(span*.5-.137),.477,z+t*.15],[x+a*(span*.5-.137),.481,z+t*.15],.014,.014,8,1);
    }
    for(const a of side){
      box(wood,x,.357,z+a*.173,span-.127,.128,.079,1);
      box(iron,x,.298,z+a*.178,span-.104,.015,.082,3);
      box(oak,x,.478,z+a*.218,span,.012,.029,1);
    }
    box(wood,x,.184,z,span-.197,.052,.049,1);
    if(sign)nameplate(g,x,.218*f+z,f);
    for(const a of side)for(const t of side)tube(gold,[x+a*(span/2-.139),.354,z+t*.171],[x+a*(span/2-.139),.354,z+t*.223],.021,.021,10,3);
  }
  function cover(g,x,z){
    const {box,beam,tube}=g;
    for(const a of side){
      const u=x+a*1.085;
      box(wood,u,1.101,z+.144,.109,2.208,.121,1);
      box(iron,u,.156,z+.144,.143,.312,.156,3);
      for(const y of [1.853,.307,.047])box(gold,u,y,z+.144,.146,.032,.157,3);
      beam(oak,[u,1.68,z+.137],[u,2.273,z-.589],.083,.091,1);
      beam(oak,[u,1.794,z+.146],[u-a*.447,2.155,z+.146],.063,.074,1);
      beam(wood,[u,2.059,z+.523],[u,2.335,z-.871],.088,.11,1);
      tube(iron,[u,2.138,z+.546],[u+a*.103,2.139,z+.546],.066,.066,12,3);
    }
    box(wood,x,2.116,z+.144,2.41,.124,.151,1);
    for(const d of [-.871,.513])beam(slate,[x-1.312,d<0?2.363:2.096,z+d],[x+1.312,d<0?2.363:2.096,z+d],.091,.086,3);
    for(let i=0;i<13;i++){
      const u=x+(i-6)*.196,c=i%4===1?cream:i%2?mint:fabric;
      beam(c,[u,2.402,z-.872],[u,2.156,z+.526],.199,.082,0);
      box(c,u,2.339,z-.892,.197,.145,.039);
      box(cream,u,2.274,z-.891,.195,.018,.044);
    }
    for(const a of side){
      const u=x+1.103*a;
      tube(gold,[u,2.308,z-.282],[u,2.104,z-.282],.011,.011,7,3);
      tube("#f2c268",[u,1.907,z-.282],[u,2.105,z-.282],.076,.101,8,4);
      tube(iron,[u,2.096,z-.282],[u,2.155,z-.282],.122,.041,8,3);
    }
  }
  function marks(g,goods){
    // 水痕和木座壓痕由鋪面著色器沿實際行程逐段顯出，這裡只放現場粉筆記號。
    if(goods.gauge){
      const {x,z,dx,dz}=goods.gauge;
      const pt=(u,v,h)=>[x+dx*u+dz*v,h,z+dz*u-dx*v];
      for(const k of [-1,0,1]){
        const v=k*.071;
        g.beam(k?oak:end,pt(-.431,v,.068),pt(.431,v,.068),.069,.057,1);
      }
      for(const k of side){
        g.beam(wood,pt(.389*k,-.126,.071),pt(.389*k,.126,.071),.062,.074,1);
        g.beam(iron,pt(.383*k,-.126,.111),pt(.383*k,.126,.111),.018,.007,3);
        const a=pt(.367*k,.062,.11),b=pt(.367*k,.062,.119);
        g.tube(gold,a,b,.021,.021,7,3);
      }
      for(let i=-4;i<=4;i++)g.beam(wood,pt(i*.066,-.095,.099),pt(i*.066,i%2?-.035:.018,.099),.008,.005,1);
      for(const i of [-1,1])g.beam(iron,pt(i*.065,.016,.101),pt(0,.079,.101),.021,.006,3);
    }
    if(goods.temporary){
      const tree=goods.temporary==="tree";
      for(const a of side){
        const x=tree?.386+a*.888:a*1.56,z=tree?9.28:.68;
        g.box(cream,x,.034,z,.515,.008,.04,2);g.box(cream,x,.034,z,.04,.008,.453,2);
      }
    }
  }
  function saved(g,s){
    const c=s.goods;
    if(!c)return;
    marks(g,c);
    if(c.beacon)QuayLight.draw(g,c.beacon);
    if(c.oldBench)bench(g,-1.796,3.535,1.916,1);
    if(c.bench==="porch"){
      bench(g,-1.56,.301,1.066,1);
      if(c.second)bench(g,1.56,.301,1.066,1,false);
    }else if(c.bench==="tree"){
      bench(g,.386,9.265,1.916,-1);
      if(c.second)cover(g,.386,9.265);
    }
    if(c.finished&&c.bench==="porch"){
      // 綁鞋繩的木楦、線輪和已補好的一隻鞋，放在另一塊板上。
      g.box(wood,1.632,.527,.306,.21,.101,.379,1);
      g.box("#573e2d",1.632,.588,.279,.211,.115,.248,1);
      for(let i=0;i<4;i++)g.beam(cream,[1.553,.649,.267+i*.039],[1.699,.648,.277+i*.039],.011);
      g.tube(cream,[1.27,.479,.357],[1.27,.643,.357],.072,.072,12,0);
      for(const y of [.49,.65])g.box(oak,1.27,y,.357,.168,.02,.162,1);
    }
  }
  function block(goods,x,z){
    if(!goods)return false;
    if(goods.paper&&(goods.paper.cabinet||goods.paper.sample)&&x>1.469&&x<2.5&&Math.abs(z+10.005)<(goods.paper.sample?1.795:.633))return true;
    if(goods.oldBench&&Math.abs(x+1.796)<1.154&&Math.abs(z-3.535)<.431)return true;
    return goods.bench==="tree"&&Math.abs(x-.386)<1.337&&z>8.821&&z<9.774;
  }
  function inCart(q,x,z){
    if(!q)return false;
    const c=Math.cos(q.yaw),s=Math.sin(q.yaw),u=(x-q.x)*c-(z-q.z)*s,v=(x-q.x)*s+(z-q.z)*c;
    return Math.abs(u)<.983&&Math.abs(v)<.778||Math.abs(u)<.593&&v> -1.73&&v<=-.778;
  }
  // 投影的膝蓋和板緣都要在車身外。依照實際車道的轉彎逐段檢查。
  function fits({x,z,dx,dz}){
    for(let i=0;i<=144;i++){
      const q=kit.path(i/144);
      for(const u of [-.406,0,.406])for(const v of [-.12,.114,.322])
        if(inCart(q,x+dx*u+dz*v,z+dz*u-dx*v))return false;
    }
    return true;
  }
  function route(s,cam,goal,pass){
    // 原格網每 8.4 公分取樣，恰巧會從窗臺矩形角的兩邊各取到一點。先留轉角餘裕再壓縮折線。
    const can=(x,z,pad=0)=>pass(x,z,0)&&!s.bodies.some(a=>{
      const dx=x-a.pos[0],dz=z-a.pos[2],r=dx*dx+dz*dz;
      return r<(.505+pad)**2&&r+.00001<(cam.x-a.pos[0])**2+(cam.z-a.pos[2])**2;
    });
    const roomy=(x,z)=>{
      const pad=Math.min(.075,Math.hypot(x-cam.x,z-cam.z)*.55,Math.hypot(x-goal.x,z-goal.z)*.55);
      return can(x,z,pad)&&pass(x-pad,z-pad,0)&&pass(x+pad,z-pad,0)&&pass(x-pad,z+pad,0)&&pass(x+pad,z+pad,0);
    };
    const route=TrailRoute.path({pass:roomy},cam,goal);
    return {route,can};
  }
  function cast(town,items,c,cart,rolling){
    if(!c)return items;
    const assign=(id,pos,heading,role)=>{
      const person=town.here.find(p=>p.id===id);
      if(!person)return;
      let a=items.find(p=>p.id===id);
      if(!a){a={id,style:(id-2)%4,dye:[1,1,1],kind:person.kind};items.push(a)}
      Object.assign(a,{pos,heading,activity:0,walk:0,...role});
    };
    if(!c.finished&&(c.oldBench||c.bench||c.temporary)){
      const u=c.oldBench?-1.836:2.464;
      assign(4,[u,0,c.oldBench?2.817:3.553],c.oldBench?.17:-1.485,{activity:6});
      if(cart){
        const a=cart.yaw;
        assign(5,[cart.x-1.29*Math.sin(a),0,cart.z-1.29*Math.cos(a)],a,
          {pushing:true,walk:rolling?.86*Math.cos(cart.right*1.985):0});
      }
    }else if(c.finished){
      const tree=c.bench==="tree",dir=tree?-1:1;
      assign(5,[tree?.847:-1.386,0,(tree?9.265:.301)+dir*.086],tree?Math.PI:0,
        {sitting:true,activity:tree?5:6});
    }
    if(c.beacon?.active){
      // 阿澤仍是名單的第三人。遇到渡口排班時，靠岸側的工作位不會再生一個人。
      // 看潮的旅人站到西邊繩欄，量尺前留給工班。燈口不再正好把右側那位遮掉一半。
      for(const a of items)if(a.id!==3&&a.pier===0){
        a.pos=[3.089,.15,10.688];a.heading=1.406;a.walk=0;
      }
      assign(3,[6.139,.15,10.817],-.359,{activity:5});
    }
    if(c.paper?.active){
      // 同一位攤主來回走。試紙時由玩家自己到北巷，裝好後才在窗的南側等著接手。
      if(c.paper.step==="start"||c.paper.step==="lane"){
        // 市集客滿時，靠前的兩排留一條能容轉身的通道。正拿紙的窗口前有一個空位。
        for(const a of items)if(a.stall>0&&a.stall<8){
          if(a.stall===3)a.pos=[-17.956,0,3.615];
          else a.pos[2]=a.stall<4?3.343:5.247;
        }
        assign(2,[-15.772,.075,2.286],.042,{activity:2});
      }
      else if(c.paper.step==="send")assign(2,[1.197,0,-8.418],-2.88,{activity:5});
    }
    // 板車轉彎時等候列分開讓路。用固定候位序，走到邊界也不在兩個站點間跳動。
    if(c.bench==="tree"||c.temporary==="tree"||cart){
      for(const a of items)if(a.bay>=4&&a.id>5){
        const n=a.bay-4;
        a.pos=n<2?[n?4.387:-4.119,0,4.348]:[2.562+(n-2)*1.417,0,8.929];
        a.heading=n===0?1.144:n===1?-1.28:3.24;
        a.walk=0;
      }
    }
    return items;
  }
  return {works,saved,block,cast,inCart,fits,route};
})();
