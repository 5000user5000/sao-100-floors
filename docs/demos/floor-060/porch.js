"use strict";
function bluePorch(g,env,s){
  const {box,tube,beam,ball,face}=g;
  const pine="#80523b",oak="#c28a58",blue="#296080",teal="#60999d",navy="#1f4155",gold="#d8a65b",ivory="#fff1d5",ink="#413633";
  const tau=Math.PI*2,cyan="#82d5ee";
  const x=-6.5;
  const arc=(cx,y,z,r,t)=>[cx+Math.cos(t)*r,y+Math.sin(t)*r,z];
  function rim(c,cx,y,z,r,th,depth,mat=1){
    // 向外一圈倒角收邊，玻璃留在內側。
    for(let i=0;i<56;i++){
      const a=i*tau/56,b=(i+1)*tau/56,f=(k,t,p)=>arc(cx,y,p,k,t);
      for(const k of [r,r-th])face(c,[f(k,a,z),f(k,b,z),f(k,b,z+depth),f(k,a,z+depth)],mat);
      face(c,[f(r,a,z+depth),f(r,b,z+depth),f(r-th,b,z+depth),f(r-th,a,z+depth)],mat);
    }
  }
  function mint(a,y,z,k){
    const point=d=>[a,y+k*d,z];
    tube("#b26649",point(0),point(.29),.145*k,.21*k,18,2);
    tube("#e29e70",point(.24),point(.31),.222*k,.226*k,18,2);
    tube(ink,point(.31),point(.314),.19*k,.19*k,18,2);
    for(let i=0;i<7;i++){
      const t=i*2.4,dx=Math.sin(t),dz=Math.cos(t),h=.49+(i%3)*.09;
      const stem=r=>[a+r*dx*k*.16,y+k*(.31+r*(h-.31)),z+r*dz*k*.16];
      tube("#558454",stem(0),stem(1),.011*k,.006*k,5,5);
      for(const side of [-1,1]){
        const u=stem(side===1?1:.79),end=[u[0]+dz*.15*k*side,u[1]+.105*k,u[2]-dx*.15*k*side];
        const mid=u.map((v,j)=>(v+end[j])/2);mid[1]+=.055*k;
        for(const b of [-1,1]){
          const p=[mid[0]+b*dx*k*.069,mid[1]-.033*k,mid[2]+b*dz*k*.069];
          const point=(v,w)=>v.map((d,j)=>d+(w[j]-d)*.54);
          const low=point(u,p),high=point(p,end);
          for(const v of [low,high]){v[0]+=.016*b*dx*k;v[2]+=.016*b*dz*k}
          const tint=b===1?"#86bc73":"#56936b";
          face(tint,[u,low,mid],5);face(tint,[low,p,mid],5);
          face(tint,[p,high,mid],5);face(tint,[high,end,mid],5);
          tube("#aed287",point(u,mid),low,.0025*k,.001*k,4,5);
        }
        tube("#c0d58e",u,mid,.004*k,.003*k,4,5);
      }
    }
  }
  // 轉入北巷後，背牆仍是同一戶的藍色木作。高窗為壓紋玻璃，遮扇內不開新門。
  if(s.stage===3){
    const lintel=-2.559,pane=g.dusk("#8bb7bd","#f4ba67",4,.34);
    for(let j=0;j<8;j++){
      const px=x+(j-3.5)*.669;
      box(j%2?"#a49382":"#bbad91",px,.291,lintel,.658,.57,.162,2);
      box(j%2?"#83a8a0":"#80a49b",px,.811,lintel,.657,.496,.102,1);
    }
    for(const y of [.581,1.099,2.867,3.411])box(navy,x,y,lintel,5.42,.116,.139,1);
    box(gold,x,1.133,lintel-.074,5.4,.021,.018,3);
    for(const d of [-1,1]){
      const px=x+1.238*d;
      box(blue,px,2.125,lintel,1.787,1.303,.148,1);
      box(navy,px,2.105,lintel-.063,1.677,1.141,.126,1);
      for(let k=-1;k<=1;k++){
        const a=px+k*.533;
        box(pane,a,2.513,lintel-.139,.49,.223,.024,7);
        for(const j of [-1,1])beam(ivory,[a+j*.213,2.59,lintel-.154],[a,2.402,lintel-.154],.025,.023,1);
        box(d<0?teal:blue,a,1.989,lintel-.143,.49,.76,.042,1);
        for(let n=0;n<6;n++)beam(n%2?teal:"#538997",[a-.214,1.695+.112*n,lintel-.177],[a+.214,1.695+.112*n,lintel-.177],.054,.089,1);
        for(const j of [-1,1])box(gold,a+.197*j,1.927,lintel-.204,.028,.275,.026,3);
      }
      box(pine,px,1.485,lintel-.051,1.92,.124,.298,1);
      box(oak,px,1.542,lintel-.051,1.914,.024,.311,1);
      box(gold,px,1.468,lintel-.204,1.883,.041,.021,3);
      for(const j of [-1,1]){
        beam(blue,[px+.713*j,1.176,lintel],[px+.713*j,1.442,lintel-.14],.126,.114,1);
        const u=px+j*.877;
        box(blue,u,2.058,lintel-.048,.111,1.624,.119,1);
        box(navy,u,1.36,lintel-.054,.147,.092,.144,1);
      }
      const end=x+2.469*d;
      tube(teal,[end,.221,-2.656],[end,3.627,-2.656],.053,.061,10,3);
      for(const h of [.412,1.459,2.713,3.338]){
        tube(gold,[end,h,-2.656],[end,h+.074,-2.656],.081,.081,10,3);
        box(blue,end,h+.037,-2.596,.043,.081,.138,3);
      }
    }
    beam(teal,[x-2.444,3.594,-2.634],[x+2.444,3.594,-2.634],.165,.124,3);
    for(let j=-4;j<=4;j++)box(navy,x+j*.566,3.596,-2.638,.055,.195,.166,3);
  }
  // 基座、抹灰牆與榫接角材
  box(ivory,x,1.88,0,5.52,3.44,4.99);
  for(let i=0;i<8;i++)box(["#baaa98","#d2bca2","#c6b29a"][i%3],x-2.45+i*.7,.23,2.52,.69,.42,.13,2);
  for(const t of [-1,1]){
    box(blue,x+t*2.74,2,0,.16,3.22,5.16,1);
    const z=2.5*t;
    for(const edge of [-2.49,2.5])box(navy,x+t*2.73,1.92,edge,.21,3.53,.24,1);
    face(ivory,[[x-2.8,3.6,z],[x+2.8,3.6,z],[x,5.95,z]]);
    for(const a of [-1,1])
      beam(blue,[x+t*2.6,3.6,z+a*.04],[x+t*1.8,4.33,z+a*.04],.135);
  }
  for(const a of [-8.98,-5.87,-4.1])box(teal,a,1.99,2.53,.13,3.08,.17,1);
  for(const y of [.53,3.42,3.67])box(blue,x,y,2.55,5.65,.14,.16,1);
  for(const a of [-1,1]){
    const edge=x+a*2.84;
    for(const z of [-1.15,1.15]){
      box(blue,edge,1.92,z,.127,1.78,1.41,1);
      for(const t of [-1,1]){
        box(cyan,edge+a*.078,1.92,z+t*.316,.042,1.55,.547,10);
        for(const y of [1.587,2.263])box(navy,edge+a*.119,y,z+t*.316,.084,.049,.571,1);
        box(gold,edge+a*.13,1.92,z+t*.321,.045,1.58,.024,3);
        box(teal,edge+a*.149,1.92,z+t*.889,.11,1.669,.348,1);
        for(let j=0;j<8;j++)box(blue,edge+a*.224,1.255+j*.18,z+t*.889,.04,.055,.294,1);
      }
      box(navy,edge+a*.123,2.29,z,.104,.065,1.33,1);
      box(oak,edge+a*.144,.987,z,.424,.105,1.68,1);
    }
    box(pine,edge,1.956,0,.14,3.271,.143,1);
    for(const y of [.55,3.24])box(blue,edge,y,0,.15,.142,5.16,1);
  }
  // 採光側的銅燈座和曬葉架，讓巷子裡也看得出這是薄荷的家。
  beam(navy,[-3.693,3.175,.043],[-3.225,3.175,.043],.063,.056,3);
  beam(navy,[-3.654,2.877,.043],[-3.333,3.153,.043],.039,.048,3);
  g.lantern(-3.275,2.744,.043,3.172);
  for(let j=0;j<3;j++){
    const z=.705+j*.444;
    box(pine,-3.462,1.107,z,.356,.134,.345,1);
    for(const d of [-1,1])box(oak,-3.462,1.191,z+d*.157,.36,.089,.044,1);
    for(let k=0;k<6;k++){
      const a=z+(k%3-1)*.079;
      ball(k%2?"#749755":"#9caf6a",-3.39-.118*Math.floor(k/3),1.197,a,.075,.026,.034,5);
    }
  }
  // 藍窗、金屬壓條、鉸鏈、月牙扣
  const cx=-7.34,y=1.99;
  if(s.window){
    tube("#317ba1",[cx,y,2.499],[cx,y,2.538],1.036,1.036,56,9);
    rim(navy,cx,y,2.50,1.13,.143,.195);
    rim(blue,cx,y,2.695,1.094,.099,.038);
    rim(gold,cx,y,2.70,1.096,.020,.05,3);
    rim(teal,cx,y,2.542,1.007,.046,.076);
    rim(ivory,cx,y,2.555,.835,.028,.036);
    for(let i=0;i<12;i++){
      const t=i*tau/12;
      tube(ivory,arc(cx,y,2.573,.824,t),arc(cx,y,2.573,.974,t),.014,.014,7,1);
      tube(gold,arc(cx,y,2.731,1.043,t),arc(cx,y,2.744,1.043,t),.018,.012,10,3);
    }
    for(let i=0;i<4;i++)beam(blue,[cx,y,2.596],arc(cx,y,2.596,.99,i*tau/4),.064,.074);
    rim(gold,cx,y,2.612,.245,.024,.038,3);
    box(gold,cx,y-.385,2.65,.108,.22,.042,3);
    tube(ink,[cx,y-.38,2.67],[cx,y-.38,2.715],.034,.03,12,3);
    tube(gold,[cx,y-.38,2.708],[cx+.16,y-.32,2.729],.021,.038,10,3);
    for(const u of [-1,1])for(const k of [-1,1]){
      tube(gold,[cx+u*.958,y+k*.48-.08,2.761],[cx+u*.958,y+k*.48+.08,2.761],.036,.036,10,3);
    }
  }else{
    tube("#485262",[cx,y,2.5],[cx,y,2.526],1.02,1.02,32);
    for(const t of [-1,1])beam(oak,[cx-.82,y-t*.76,2.59],[cx+.82,y+t*.76,2.59],.11,.064);
  }
  box(pine,cx,.846,2.72,2.52,.11,.54,1);box(oak,cx,.918,2.75,2.64,.045,.59,1);
  for(const u of [-1,1])beam(pine,[cx+u*.91,.55,2.58],[cx+u*.91,.81,2.909],.084);
  if(s.planted!==false){mint(-7.91,.941,2.83,.91);mint(-8.26,.941,2.825,.56)}
  // 木門深框、插銷與門廊踏步
  const door=-4.98;
  box(ink,door,1.49,2.55,1.48,2.3,.15,1);
  for(let i=0;i<7;i++)box(i%2?blue:"#326681",door+(i-3)*.177,1.49,2.639,.171,2.19,.036,1);
  for(const t of [-1,1]){
    box(pine,door+t*.724,1.56,2.68,.145,2.42,.235,1);
    box(oak,door+t*.724,1.56,2.81,.055,2.41,.032,1);
    box(gold,door+t*.724,.518,2.695,.18,.21,.28,3);
  }
  box(blue,door,2.717,2.67,1.699,.164,.27,1);
  // 雙層實木門板。鉚條、銅信口與三瓣把手保留可從側面看的厚度。
  for(const h of [.92,1.888]){
    const top=h>1?1.026:.79;
    for(const a of [-1,1]){
      const u=door+a*.271;
      box("#1f4c6a",u,h,2.669,.455,top,.059,1);
      box("#367597",u,h,2.699,.385,top-.095,.022,1);
      for(const b of [-1,1]){
        box("#437c95",u+b*.219,h,2.725,.047,top+.027,.047,1);
        box("#79aba5",u,h+b*(top/2-.018),2.722,.411,.043,.051,1);
      }
      box(navy,u,h,2.717,.269,top-.264,.026,1);
      box(blue,u,h,2.737,.23,top-.305,.023,1);
    }
  }
  for(const side of [-1,1]){
    box(navy,door+side*.573,1.51,2.709,.094,2.12,.104,1);
    box(gold,door+side*.552,1.5,2.76,.014,2.108,.022,3);
  }
  for(const h of [.47,1.397,2.51])box(blue,door,h,2.701,1.137,.115,.109,1);
  box(gold,door,1.402,2.782,.394,.096,.052,3);
  box(ink,door,1.407,2.813,.311,.034,.021,3);
  rim(gold,door,1.954,2.761,.103,.022,.035,3);
  tube(gold,[door,2.067,2.727],[door,2.067,2.801],.051,.043,9,3);
  for(const k of [.68,2.28]){
    box(navy,door-.391,k,2.781,.517,.074,.044,3);
    for(const a of [.23,.42,.56])ball(gold,door-a,k,2.813,.017,.017,.017,3);
  }
  box(gold,door+.406,1.39,2.781,.154,.312,.036,3);
  ball(gold,door+.406,1.43,2.853,.078,.078,.077,3);
  box(pine,x,.102,3.341,5.6,.22,1.551,1);
  for(let i=0;i<9;i++)box("#b07a51",x,.306,2.65+i*.174,5.65,.184,.169,1);
// 藍窗門前。踏面高度沿用碰撞層，石材分塊、止滑溝和踏鼻共用一組收邊。
  {
    const patina="#48827e",seam="#7c7161",aged="#865527",warm="#e8b75a";
    for(let i=0;i<3;i++){
      const z=4.785-i*.264,h=.128+i*.13;
      const bounds=i===1?[-.955,-.647,0,.647,.955]:[-.955,-.317,.317,.955];
      box(seam,door,(h-.011)/2,z-.018,1.888,h-.011,.212,2);
      const stone=["#d3c5aa","#e4d6ba","#d9cdb5","#ded0b4"];
      for(let j=1;j<bounds.length;j++){
        const l=door+bounds[j-1]+.004,r=door+bounds[j]-.004,w=r-l,u=(l+r)/2;
        const body=stone[(i+3*j)%4],lighter=stone[(i+j+1)%4];
        box(body,u,h*.5-.016,z-.019,w,h-.032,.213,2);
        box("#958773",u,h-.025,z+.094,w,.014,.038,2);
        const point=(x,y,q)=>[x,h+y,z+q];
        const section=[[-.118,-.035],[.116,-.035],[.13,-.027],[.13,-.012],[.116,0],[-.118,0]];
        for(let k=0;k<section.length;k++){
          const p=section[k],q=section[(k+1)%section.length];
          const coord=(x,v)=>point(x,v[1],v[0]);
          face(k<2?seam:k===3?"#f1e2c1":lighter,[coord(l,p),coord(l,q),coord(r,q),coord(r,p)],2);
        }
        for(const v of [l,r])face(body,section.map(a=>point(v,a[1],a[0])),2);
        for(const t of [.049,.074])box("#a5967e",u,h+.0012,z+t,w-.017,.0025,.009,2);
        if(j===1||j===bounds.length-1){
          const v=j===1?l+.083:r-.083;
          box(aged,v,h+.002,z-.029,.066,.006,.058,3);
          box(gold,v,h+.005,z-.029,.043,.006,.041,3);
        }
      }
    }
    // 門臺前緣包板，角鐵收口避開雨鏈。不延伸到街道。
    for(const [l,r] of [[-9.306,-8.178],[-8.171,-7.119],[-7.113,-5.969],[-3.989,-3.689]]){
      const u=(l+r)*.5,w=r-l;
      box("#874d35",u,.201,4.133,w,.263,.038,1);
      box("#562f29",u,.27,4.157,w,.035,.019,1);
      box(oak,u,.374,4.143,w+.003,.042,.057,1);
      box("#e0a062",u,.344,4.155,w,.019,.032,1);
      for(const v of [l+.061,r-.061]){
        box(navy,v,.195,4.162,.046,.202,.024,3);
        for(const y of [.116,.269])tube(warm,[v,y,4.173],[v,y,4.194],.014,.014,7,3);
      }
    }
    // 銅質楣飾上下護條。山牆正上方的雙葉符號縮成一枚透空壓花。
    box("#1a3b51",door,2.836,2.699,1.859,.121,.263,1);
    box(teal,door,2.914,2.696,1.967,.046,.287,1);
    box(aged,door,2.823,2.854,1.803,.064,.047,3);
    box(warm,door,2.828,2.88,1.848,.019,.017,3);
    for(const side of [-1,1]){
      const pos=(x,y,d)=>[door+side*x,y,d];
      const u=door+side*.725;
      box(teal,u,2.676,2.834,.139,.193,.103,1);
      box(gold,u,2.669,2.889,.097,.109,.026,3);
      tube(ink,[u,2.67,2.886],[u,2.67,2.91],.022,.02,8,3);
      beam(teal,pos(.052,2.972,2.633),pos(.239,3.086,2.535),.074,.06,1);
      face(patina,[pos(.018,2.971,2.748),pos(.061,3.098,2.679),pos(.243,3.151,2.597),pos(.161,3.012,2.692)],3);
      face("#7baf8c",[pos(.018,2.971,2.748),pos(.175,3.039,2.727),pos(.243,3.151,2.597)],3);
      beam(warm,pos(.017,2.953,2.783),pos(.234,3.148,2.607),.018,.024,3);
      for(let j=0;j<3;j++){
        const x=.167+j*.159;
        box(gold,door+side*x,2.712,2.813,.038,.038,.027,3);
      }
      // 手工銅角，左右幾何共用。投信口仍有開縫。
      const hinge=door+side*.2;
      tube(gold,[hinge,1.343,2.798],[hinge,1.457,2.798],.018,.018,7,3);
      beam(gold,pos(.215,1.47,2.768),pos(.172,1.47,2.857),.018,.018,3);
    }
    beam(oak,[door,2.919,2.728],[door,3.063,2.561],.057,.064);
    box(pine,door,1.456,2.795,.439,.028,.134,1);
    box(warm,door,1.456,2.863,.422,.027,.016,3);
    // 立體鎖孔和兩層壓圈。避免手把和底版像貼上去的圖。
    tube(aged,[door+.406,1.43,2.793],[door+.406,1.43,2.826],.098,.077,12,3);
    tube(ink,[door+.406,1.31,2.794],[door+.406,1.31,2.815],.022,.021,9,3);
    box(ink,door+.406,1.285,2.807,.018,.027,.015,3);
    for(const v of [-.054,.054])for(const y of [1.499,1.266])tube(warm,[door+.406+v,y,2.797],[door+.406+v,y,2.808],.009,.009,7,3);
    // 看得到斜撐、桌下橫檔與避水的銅腳套。
    for(const u of [-7.965,-6.475])for(const z of [3.361,3.849]){
      box(aged,u,.451,z,.111,.107,.111,3);
      box(gold,u,.498,z,.12,.023,.12,3);
      beam(pine,[u,.834,z],[u+(u< -7?.204:-.204),1.076,z],.062,.06,1);
    }
    for(const z of [3.361,3.849])box(oak,-7.22,1.029,z,1.496,.098,.062,1);
    for(const u of [-7.965,-6.475])box(pine,u,.621,3.605,.058,.074,.487,1);
    // 兩側門柱做銅箍與錨鉚。維持柱腳範圍和行走空間。
    for(const u of [-9,-4]){
      box(navy,u,.441,3.913,.292,.074,.298,3);
      for(const x of [-.092,.092])for(const z of [-.093,.093])tube(gold,[u+x,.478,3.913+z],[u+x,.506,3.913+z],.014,.015,7,3);
      box(patina,u,.911,4.003,.051,.433,.023,3);
      for(const y of [.768,1.097])tube(gold,[u,y,4.012],[u,y,4.033],.017,.018,7,3);
    }
  }

  box("#cbb080",door,.408,3.144,1.19,.019,.58,1);
  for(const z of [2.922,3.37])box("#965537",door,.424,z,1.18,.008,.034,1);
  for(const a of [-9,-4]){
    box(blue,a,1.977,3.913,.16,3.163,.16,1);
    for(const h of [.51,.67,3.129,3.309])box(h===.67||h===3.129?gold:navy,a,h,3.913,.237,.092,.232,3);
    beam(blue,[a,2.67,3.913],[a+(a<-5?.57:-.57),3.289,3.913],.104);
  }
  box(navy,x,3.357,3.913,5.79,.18,.18,1);
  // 簷下椽、銅集水槽、雨鏈
  for(let i=0;i<13;i++)beam(pine,[x-2.76+.46*i,3.588,2.55],[x-2.76+.46*i,3.441,4.29],.097,.115);
  for(let i=0;i<17;i++){
    const u=x-2.85+.356*i;
    beam(i%2?"#508d92":"#80bbac",[u,3.675,2.54],[u,3.532,4.32],.352,.076,24);
    for(const h of [.168,-.168])beam(i%2?"#8cc8b2":"#9ed4bb",[u+h,3.738,2.54],[u+h,3.59,4.32],.018,.041,3);
    const end=(a,h)=>[u+a*.177,3.472-h,4.337];
    for(let j=0;j<5;j++){
      const u=j*.4-1,v=u+.4,f=a=>.029+.068*Math.sqrt(Math.max(0,1-a*a));
      face(i%2?"#307a7f":"#6bb19c",[end(u,0),end(v,0),end(v,f(v)),end(u,f(u))],1);
      beam(gold,end(u,f(u)),end(v,f(v)),.014,.011,3);
    }
  }
  tube("#926944",[-9.62,3.497,4.35],[-3.39,3.497,4.35],.081,.081,12,3);
  tube(gold,[-9.46,.26,4.35],[-9.46,3.485,4.35],.012,.012,6,3);
  for(let i=0;i<14;i++)tube("#aa7644",[-9.46,.31+.217*i,4.35],[-9.46,.426+.217*i,4.35],.034,.098,8,3);
  tube("#89684b",[-9.46,0,4.35],[-9.46,.27,4.35],.26,.34,16,2);
  const lampPosts=s.siteVisit?[-8.56,-5.959]:[-8.56,-4.52];
  for(const a of lampPosts)g.lantern(a,2.39,3.64,3.51);
  for(const a of lampPosts)for(const j of [-1,1]){
    const p=[a+j*.129,2.394,3.64],turn=[a+j*.213,2.508,3.64];
    tube(gold,p,turn,.016,.014,7,3);
    tube(gold,turn,[a+j*.041,2.646,3.64],.014,.011,7,3);
  }
  // 銅扣沿著集水槽逐一落在椽尾。
  for(let i=0;i<=6;i++){
    const a=x-2.76+.92*i;
    tube(gold,[a-.027,3.497,4.35],[a+.027,3.497,4.35],.089,.089,12,3);
    box(pine,a,3.428,4.281,.062,.135,.159,3);
  }
  // 實體分瓦、脊瓦、山牆斜撐、閣樓通風葉片
  for(const u of [-1,1]){
    const q=(t,z,o=0)=>[x+u*t,6.04-t*.836+o,z];
    beam(blue,q(0,3.11),q(3.22,3.11),.21,.205);
    beam(gold,q(.03,3.226,.024),q(3.25,3.226,.024),.034,.034,3);
    // 交錯魚鱗瓦。靠近坡腳的端面逐片露出，深色坐底填住側縫。
    face("#234457",[q(0,-3.12,.053),q(3.24,-3.12,.053),q(3.24,3.12,.053),q(0,3.12,.053)],6);
    for(let i=0;i<13;i++)for(let j=0;j<15;j++){
      const a=i*.243,b=a+.273,start=(j-(i%2)*.5)*.444-3.108;
      const l=Math.max(-3.108,start)+.006,r=Math.min(3.108,start+.444)-.006;
      if(r-l<.06)continue;
      const c=["#45799b","#366c92","#598ea9","#447fa3","#4a8cad"][(i*17+j*13+(i*j)%7)%5];
      const ridge=.135+.008*Math.sin(i*7+j*2);
      const tile=[q(a,l,.072),q(b-.063,l,ridge-.019),q(b,l+.068,ridge),q(b,r-.068,ridge),q(b-.063,r,ridge-.019),q(a,r,.072)];
      face(c,tile,6);
      for(let k=0;k<5;k++){
        const A=tile[k],B=tile[k+1],lower=([x,y,z])=>[x,y-.062,z];
        face(k===2?"#2b5265":"#284459",[A,B,lower(B),lower(A)],6);
      }
    }
    for(const side of [-1,1]){
      beam(navy,q(.04,3.109*side,.147),q(3.212,3.109*side,.147),.128,.135);
      beam(gold,q(.03,3.114*side,.226),q(3.22,3.114*side,.226),.037,.039,3);
    }
    beam(blue,[x+u*2.55,3.69,2.637],[x,5.79,2.637],.141);
    box(blue,x+u*3.18,3.34,0,.16,.22,6.25,1);
  }
  for(let i=0;i<16;i++){
    const z=-3.24+i*.405;
    tube(i%3?"#376482":"#48799a",[x,6.144,z],[x,6.144,z+.425],.165,.139,14,6);
    tube("#7ca8b0",[x,6.144,z],[x,6.144,z+.035],.177,.166,14,6);
  }
  for(const z of [-3.134,3.134]){
    tube(gold,[x,6.128,z],[x,6.46,z],.088,.045,10,3);
    ball(gold,x,6.493,z,.104,.133,.104,3);
  }
  // 側坡屋頂的採光老虎窗，兩側谷溝與脊瓦收回主坡。
  const xd=-4.004,zd=.32;
  box(blue,xd-.521,4.706,zd,1.05,.978,1.526,1);
  face(ivory,[[xd+.019,5.17,zd-.77],[xd+.019,5.17,zd+.77],[xd+.019,5.777,zd]]);
  box(navy,xd+.035,4.656,zd,.164,.979,1.38,1);
  for(const d of [-1,1]){
    box("#7dc9ce",xd+.125,4.661,zd+d*.312,.05,.8,.555,10);
    const pt=(u,z,y)=>[xd+u,y,zd+z*d];
    face(navy,[pt(-1.46,0,5.812),pt(.344,0,5.812),pt(.344,.944,5.113),pt(-1.46,.944,5.113)],6);
    for(let i=0;i<5;i++)for(let j=0;j<5;j++){
      const a=i*.186,b=a+.192,l=Math.max(-1.46,-1.46+(j-.5*(i%2))*.45);
      const r=Math.min(.341,-1.46+(j-.5*(i%2))*.45+.444);
      if(r-l<.01)continue;
      const top=[pt(l,a,5.844-a*.74),pt(r,a,5.844-a*.74),pt(r,b,5.878-b*.74),pt(l,b,5.878-b*.74)];
      face((i+j)%3?"#437c9c":"#538fa9",top,6);
      face(navy,[top[2],top[3],pt(l,b,5.832-b*.74),pt(r,b,5.832-b*.74)],6);
    }
    beam(blue,pt(.341,0,5.81),pt(.341,.974,5.08),.112);
    beam(gold,pt(.403,0,5.809),pt(.403,.984,5.088),.029,.029,3);
    beam(navy,pt(.308,.929,5.144),pt(-1.46,.929,5.144),.14);
  }
  tube(navy,[xd-1.47,5.854,zd],[xd+.398,5.854,zd],.093,.093,12,6);
  for(const d of [-1,1]){
    const z=zd+d*.655;
    box(teal,xd+.193,4.646,z,.105,.963,.068,1);
    for(const y of [4.344,4.978])tube(gold,[xd+.236,y,z],[xd+.273,y,z],.024,.017,7,3);
    beam(blue,[xd-.85,4.26,zd+d*.79],[xd-.14,5.108,zd+d*.79],.093);
    beam(teal,[xd-.955,5.106,zd+d*.79],[xd-.022,5.106,zd+d*.79],.093);
  }
  box(blue,xd+.178,4.733,zd,.089,.044,1.26,1);
  box(oak,xd+.163,4.158,zd,.319,.09,1.585,1);
  box(gold,xd+.175,4.681,zd,.066,.827,.03,3);
  // 閣樓透氣窗，拱頂、雙層格柵和貼邊銅釘。
  const attic=4.883;
  tube(navy,[x,attic,2.521],[x,attic,2.57],.54,.54,30,1);
  rim(blue,x,attic,2.55,.596,.069,.124);
  rim(gold,x,attic,2.673,.591,.031,.024,3);
  tube("#83cbd8",[x,attic,2.575],[x,attic,2.592],.527,.527,48,22);
  rim(navy,x,attic,2.594,.509,.028,.043);
  rim(ivory,x,attic,2.615,.286,.023,.038);
  for(let j=0;j<8;j++){
    const t=j*tau/8;
    const pt=k=>arc(x,attic,2.645,.487-.206*Math.sin(k*Math.PI),t+k*tau/8);
    for(let k=0;k<6;k++)tube(teal,pt(k/6),pt((k+1)/6),.016,.016,6,1);
  }
  for(let i=0;i<8;i++){
    const a=i*tau/8;
    tube(gold,arc(x,attic,2.692,.105,a),arc(x,attic,2.692,.566,a),.016,.023,8,3);
    ball("#f7cf82",...arc(x,attic,2.704,.553,a),.034,.034,.026,3);
  }
  tube(gold,[x,attic,2.658],[x,attic,2.761],.129,.095,16,3);
  for(const d of [-1,1]){
    beam(teal,[x+d*1.36,3.688,2.572],[x+d*1.36,4.657,2.572],.113,.136);
    beam(blue,[x+d*1.37,3.788,2.594],[x+d*2.01,4.108,2.594],.117,.106);
    for(let i=1;i<=6;i++)ball(gold,x+d*i*.455,6.06-i*.38,3.243,.035,.035,.036,3);
    for(let i=0;i<3;i++)mint(x+d*3.024,1.043,-1.13+(i-1)*.432,.61+.06*i);
  }
  // 梯形簷托、繩結與曬在屋側的香草
  for(let j=0;j<8;j++){
    const z=-2.37+j*.69;
    beam(pine,[x+2.887,2.946,z],[x+3.174,3.319,z],.099);
    tube("#f7cf82",[x+3.174,3.319,z],[x+3.174,3.212,z],.047,.05,8,3);
  }
  for(let j=0;j<3;j++){
    const a=-8.096+.225*j;
    tube(oak,[a,3.27,3.95],[a,2.82+.035*j,3.95],.009,.008,5,1);
    for(let i=-2;i<=2;i++){
      const p=[a+i*.032,2.628+.053*j+.011*i,3.96+(i%2)*.043];
      tube("#79985d",[a,2.85+.035*j,3.95],p,.009,.019,5,5);
      ball(j===1?"#bd9ca9":"#b2af62",...p,.024,.078,.024,5);
    }
    box(gold,a,2.81+.035*j,3.967,.067,.037,.071,3);
  }
  for(let i=0;i<11;i++){
    const y=4.81+.173*i;
    box(i%2?"#8d644c":"#b47555",-5.13,y,-1.859,.649,.168,.712,2);
    box("#d9c4a9",-5.13,y+.081,-1.859,.66,.016,.723,2);
  }
  for(const h of [6.28,6.65])box(navy,-5.13,h,-1.859,.778,.103,.85,3);
  for(const a of [-1,1])tube("#99573c",[-5.13,6.66,-1.859+.163*a],[-5.13,6.992,-1.859+.163*a],.11,.146,12,2);
  // 剖出雙層簷托。弧邊貼住柱頭與挑梁，側面兩片夾木、銅套和穿銷可從巷口辨認。
  for(const d of [-1,1]){
    const p=x+d*2.5,base=[p,3.24,3.913];
    box(teal,p,3.236,3.913,.417,.115,.345,1);
    box(oak,p,3.332,3.913,.541,.086,.397,1);
    beam(pine,[p,3.316,2.582],[p,3.317,4.271],.094,.135,1);
    for(const side of [-1,1]){
      const z=base[2]+.103*side;
      const q=t=>[p-d*(.079+.606*(1-Math.cos(t))),2.622+.573*Math.sin(t),z];
      for(let j=0;j<9;j++){
        const a=j*Math.PI/18,b=(j+1)*Math.PI/18;
        const top=v=>[v[0],3.214,z];
        const l=q(a),r=q(b);
        face("#307281",[l,r,top(r),top(l)],1);
        beam(gold,l,r,.019,.027,3);
      }
      for(const [u,v] of [[.192,3.078],[.259,3.16],[.111,2.881]]){
        const a=p-d*u;
        tube(gold,[a,v,z],[a,v,z+.036*side],.029,.026,9,3);
      }
      const a=p+side*.095;
      beam(teal,[a,2.674,3.801],[a,3.25,3.106],.094,.058,1);
      beam(blue,[a,3.067,3.788],[a,3.076,3.403],.051,.056,1);
      tube(gold,[a,2.795,3.661],[a+.061*side,2.795,3.661],.032,.031,9,3);
    }
    // 山牆外露的桁條有端木紋與夾鐵。側檐收回老虎窗的谷溝。
    for(const u of [.921,1.814,2.577]){
      const y=5.916-u*.836,v=x+d*u;
      beam("#794933",[v,y,2.536],[v,y,3.216],.153,.164,1);
      box(blue,v,y,3.103,.18,.189,.054,3);
      box("#ce9056",v,y,3.222,.144,.141,.043,1);
      for(const t of [-1,1])tube(gold,[v+t*.042,y,3.241],[v+t*.042,y,3.262],.019,.017,8,3);
      beam(teal,[v-d*.169,y-.272,2.571],[v,y-.041,3.056],.084,.087);
    }
    for(const z of [-2.218,-1.021,.811,2.263]){
      const u=x+d*2.832;
      beam(teal,[u,2.223,z],[u+d*.539,3.252,z],.118,.129);
      beam(oak,[u,2.58,z],[u+d*.23,2.58,z],.094,.111);
      beam(blue,[u-.044*d,3.305,z],[u+d*.56,3.305,z],.129,.117);
      for(const t of [-1,1]){
        const a=u+.321*d;
        tube(gold,[a,2.824,z],[a,2.824,z+t*.093],.043,.036,8,3);
      }
    }
  }
  // 由斜簷看到的吊架和小巷遮雨片。繩盤靠牆，不佔公共通道。
  for(const a of [-1,1]){
    const r=x+a*1.463;
    for(let j=0;j<5;j++){
      const h=j*.139;
      beam(j%2?pine:teal,[r+a*h,3.744,2.539],[r+a*h,4.378-h*.793,2.539],.056,.103);
    }
    beam(navy,[x+a*1.182,3.736,2.645],[x+a*1.837,4.179,2.645],.071,.071);
    beam(blue,[x+a*2.581,4.015,2.918],[x+a*2.566,3.827,2.508],.116,.112);
    beam(gold,[x+a*.193,5.915,3.24],[x+a*2.593,3.871,3.24],.04,.05,3);
    for(let i=0;i<7;i++){
      const off=.592+.294*i;
      beam(navy,[x+a*off,5.939-off*.832,2.613],[x+a*off,5.939-off*.832,3.045],.081,.108);
    }
    const v=x+a*2.86;
    for(const b of [-1,1]){
      const z=b*2.323;
      beam(navy,[v,2.445,z],[x+a*3.306,3.313,z],.104,.125);
      beam(oak,[v,3.149,z],[x+a*3.396,3.149,z],.104,.125);
      tube(gold,[x+a*3.394,3.149,z],[x+a*3.394,3.405,z],.086,.062,10,3);
    }
    for(const b of [-1,1])for(let i=0;i<8;i++){
      const z=b*1.159+(i-3.5)*.249;
      beam(i%2?ivory:"#50a0a6",[v,2.946,z],[x+a*3.399,2.679,z],.249,.067,24);
      box(i%2?ivory:"#50a0a6",x+a*3.378,2.622,z,.061,.154,.245,1);
    }
  }
  const trolley=x+3.49;
  for(const z of [1.975,2.334]){
    beam(pine,[x+2.789,3.154,z],[trolley,3.161,z],.069,.09);
    beam(navy,[x+2.768,2.924,z],[trolley-.077,3.161,z],.055,.055,3);
  }
  tube(gold,[trolley,3.157,1.912],[trolley,3.157,2.394],.035,.035,8,3);
  tube(pine,[trolley,3.157,2.076],[trolley,3.157,2.211],.128,.128,15,1);
  for(const a of [-1,1]){
    tube(gold,[trolley,3.157,2.142+a*.065],[trolley,3.157,2.142+a*.079],.178,.176,16,3);
    tube(ivory,[trolley+a*.136,3.161,2.139],[trolley+a*.136,1.419,2.139],.012,.011,6,1);
  }
  box(blue,trolley,1.456,2.139,.447,.306,.471,1);
  for(const dz of [-.23,.23])box(oak,trolley,1.585,2.139+dz,.497,.059,.068,1);
  for(let j=-1;j<=1;j++)tube(ivory,[trolley+.112*j,1.553,2.09],[trolley+.126*j,1.749+.042*j,2.104],.042,.042,7);
  // 靠窗小桌、空茶杯、修過的折頁本
  for(const u of [-1,1])for(const v of [-1,1])box(pine,-7.22+.745*u,.74,3.605+v*.244,.093,.684,.09,1);
  for(let i=0;i<3;i++)box(oak,-7.22,1.111,3.351+i*.254,1.748,.084,.249,1);
  if(s.planted!==false)mint(-7.87,1.154,3.714,.77);
  for(let i=0;i<2;i++){
    const a=-7.36+i*.301;
    box(ink,a,1.17,3.673,.321,.027,.406,1);
    box(ivory,a,1.199,3.673,.297,.048,.378);
    for(let j=0;j<6;j++)box(teal,a,1.224,3.529+j*.044,.195-j*.014,.002,.007);
  }
  tube(teal,[-6.686,1.154,3.533],[-6.686,1.304,3.533],.068,.108,20);
  tube(ink,[-6.686,1.304,3.533],[-6.686,1.305,3.533],.089,.089,20);
  rim(teal,-6.585,1.24,3.534,.054,.013,.016);
  tube(ivory,[-6.686,1.291,3.533],[-6.686,1.306,3.533],.109,.111,20);
  tube("#693921",[-6.686,1.307,3.533],[-6.686,1.308,3.533],.092,.092,20);
  for(const a of [-7.9,-7.68,-7.55])box("#d5b677",a,1.124,3.984,.018,.018,.009,3);
  // 以木桌紋理、紙張裝訂與翻折角標示圖冊厚度。
  for(let i=0;i<3;i++)box("#af8b63",-7.204,1.182+i*.013,3.863,.591,.003,.002);
  for(let i=0;i<4;i++)tube(pine,[-7.226,1.228,3.566+i*.074],[-7.19,1.228,3.566+i*.074],.005,.005,6,1);
  face("#e6bd7e",[[-7.502,1.224,3.859],[-7.418,1.226,3.859],[-7.501,1.259,3.777]]);
  box("#a7513c",-7.184,1.22,3.902,.043,.008,.111);
  box("#a7513c",-7.184,1.193,3.957,.043,.055,.008);
  if(s.window)g.onSky(({signal,night})=>{
    const light=night?"#ffdf99":"#ffefc5";
    for(let i=0;i<Math.min(2,signal);i++){
      const px=cx-.42+.845*i;
      tube(light,[px,2.246,2.585],[px,2.246,2.619],.096,.096,16,4);
      for(let j=0;j<4;j++)tube(light,arc(px,2.246,2.614,.119,j*tau/4),arc(px,2.246,2.614,.197,j*tau/4),.021,.002,6,4);
    }
  });
}
