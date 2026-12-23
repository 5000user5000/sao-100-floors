/* 橋下街區。門前道路、內院、梯田和河務站共享同一座標。
   超出步行邊界的聚落只作可替換的背風坪景深，不是已開放的新城或交通。 */
"use strict";
/* 對岸玻璃廊，沿原拱廊柱距組裝。以開窗角度、布棚和實際貨類分辨兩翼。
   只用本層既有幾何與材質。對岸仍是不可抵達的遠景，沒有新的門、導航點或存檔狀態。 */
function fitRiverGallery(g,season,cx,front) {
  const {face,box,beam,tube,dusk}=g;
  const teal="#205859",copper="#bd8849",gold="#e7bd6a",iron="#273d46",pine="#6e422a",plank="#a4643b";
  const linen="#f6dfaa",green="#478777",slate="#375b61",red="#a54c38";
  const pair=[-1,1],sin=Math.sin,cos=Math.cos;
  const arch=i=>cx+(i-2)*1.901;
  const wood=(x,y,z,w,h,d,t=plank)=>box(t,x,y,z,w,h,d,1);
  const metal=(x,y,z,w,h,d,t=iron)=>box(t,x,y,z,w,h,d,3);
  function canopy(k,colors,slope){
    const x=arch(k),z=front-.456;
    const rib=(u,v)=>[x+u,3.327-slope*v-.071*sin(v*Math.PI),z-.957*v];
    for(const s of pair){
      const u=.817*s;
      beam(teal,[x+u,2.151,z+.011],rib(u,.98),.045,.06,3);
      for(let i=0;i<4;i++)beam(pine,rib(u,i/4),rib(u,(i+1)/4),.057,.049);
      metal(x+u,3.344,z+.048,.108,.159,.186,copper);
    }
    for(let j=0;j<9;j++){
      const col=j%2?colors[0]:colors[1],u=(j-4.5)*.216,v=u+.216;
      for(let i=0;i<4;i++){
        const a=i/4,b=(i+1)/4;
        face(col,[rib(u,a),rib(v,a),rib(v,b),rib(u,b)],0);
      }
      // 布邊留三個折角，上口和拉桿相接，包邊下方露出滾邊。
      const end=(d,y)=>[x+d,3.317-slope-y,z-.97-.038*y];
      face(col,[end(u,0),end(v,0),end(v,.122),end(u,.122)],0);
      face(col,[end(u,.122),end(v,.122),end(v-.047,.197),end(u+.047,.197)],0);
      beam(gold,end(u+.047,.197),end(v-.047,.197),.017,.015,3);
    }
    tube(copper,rib(-1.004,1),rib(1.004,1),.036,.036,6,3);
  }
  canopy(0,[red,"#e8a05b"],.377);
  canopy(4,["#274e5b","#87b79b"],.484);

  // 木匣的下腳落在同一根通長檯面，朝外有束帶與鉚釘。
  function boxLot(x,y,z,w,h,d,kind){
    wood(x,y+h*.50,z,w,h,d,kind===0?"#b46c39":"#92603a");
    const band=kind===0?teal:"#6d2f28";
    for(const side of pair){
      const a=x+side*w*.326;
      metal(a,y+h*.49,z,.052,h+.014,d+.026,band);
      metal(a,y+h*.757,z-d/2-.023,.043,.038,.024,gold);
    }
    wood(x,y+h*.515,z-d/2-.011,w-.015,.019,.013,pine);
    box(linen,x,y+h*.65,z-d/2-.028,.109,.077,.008,2);
  }
  // 遠望能從剪影分清收料端的封箱、藍綠色窗玻璃架與出貨端的捲材。
  for(const k of [0,1,3,4]){
    const x=arch(k),z=front-.643;
    wood(x,1.266,z,1.433,.923,.573,pine);
    for(let j=0;j<7;j++)wood(x+(j-3)*.193,1.272,z-.314,.184,.797,.054,j%3?slate:teal);
    for(const y of [.876,1.646])metal(x,y,z-.361,1.435,.037,.066,copper);
    wood(x,1.751,z,1.523,.113,.805,"#bf7f49");
    if(k===0||k===3){
      boxLot(x-.306,1.808,z-.108,.69,.361,.406,0);
      boxLot(x+.347,1.808,z-.064,.554,.438,.546,1);
      if(k===0)boxLot(x-.27,2.169,z-.07,.58,.237,.315,1);
      else boxLot(x+.298,2.246,z-.022,.437,.296,.443,0);
    }else if(k===1){
      for(let j=0;j<4;j++){
        const a=x-.508+.311*j,h=[.611,.759,.837,.558][j];
        const col=["#8ecbc2","#528b9d","#52859a","#e9bc6d"][j];
        const v=(d,y,lift=0)=>[a+d+y*.193,1.812+y,z-.144+.08*y-lift];
        face(col,[v(-.144,0),v(.144,0),v(.144,h),v(-.144,h)],7);
        beam(gold,v(-.144,h),v(.144,h),.038,.034,3);
        for(const r of pair)beam(iron,v(r*.143,0),v(r*.143,h),.031,.041,3);
        face("#bfe8cf",[v(-.123,h*.56,.012),v(.108,h*.884,.012),v(.108,h*.778,.012),v(-.123,h*.519,.012)],7);
      }
      wood(x,1.881,z-.255,1.32,.149,.099);
    }else{
      for(let j=0;j<7;j++){
        const u=x+(j<4?j-1.5:j-5)*.324,y=1.965+(j<4?0:.279),v=z-.322+(j%3)*.048;
        tube(j%2?"#bc633e":"#c69058",[u,y,v],[u,y,z+.237],.156,.156,10,1);
        tube("#ecc48a",[u,y,v-.018],[u,y,v-.001],.116,.116,10,2);
        tube(pine,[u,y,v-.026],[u,y,v-.017],.054,.054,7,1);
      }
    }
  }
  // 連續門檻落在原南岸。標牌用原字庫，避免藉 HUD 指認遠方用途。
  const door=arch(2);
  for(const s of pair){
    metal(door+.115*s,1.764,front+.01,.041,.464,.073,copper);
    metal(door+.706*s,1.196,front-.502,.054,.837,.162,teal);
    metal(door+.706*s,1.612,front-.502,.124,.094,.198,gold);
  }
  box("#dcc5a3",door,.821,front-.877,1.438,.072,1.135,2);
  Waymarks.plaque(g,20,arch(0),1.272,front-1.021,1.024,.323,Math.PI);
  Waymarks.plaque(g,15,arch(4),1.272,front-1.021,1.024,.323,Math.PI);

  // 二樓外推氣窗。黃銅鉸鏈落在分格，間隔開啟，留出中央雙葉記號。
  for(const i of [-8,-7,-5,-4,4,7,8]){
    const x=cx+i*.499,z=24.001,open=(Math.abs(i)%4+1)*.081;
    for(const s of pair){
      beam(teal,[x+s*.21,4.819,z],[x+s*.21,4.238,z-open],.032,.045,3);
      beam(copper,[x+s*.197,4.126,z+.066],[x+s*.197,4.269,z-open],.018,.026,3);
    }
    const glass=i<-5?dusk("#53989e","#efb675",26,.7):dusk("#66969a","#795944",26,.33);
    face(glass,[[x-.19,4.819,z],[x+.19,4.819,z],[x+.19,4.237,z-open],[x-.19,4.237,z-open]],7);
    metal(x,4.215,z-open,.469,.056,.078,teal);
    metal(x,4.846,z,.479,.057,.055,copper);
  }
  const leaves=[["#2b705b","#73a361","#f8d697"],["#216454","#5ba784","#e3a875"],["#9a5631","#e39a46","#e9cf81"],["#285959","#498679","#d9e9df"]][season];
  for(const k of [-1,1]){
    const u=cx+3.032*k,z=23.706;
    wood(u,3.872,z,3.495,.256,.321,teal);
    for(const side of pair)metal(u,3.882+side*.091,z-.179,3.51,.027,.041,copper);
    for(const x of [u-1.388,u,u+1.388]){
      beam(iron,[x,3.479,z+.195],[x,3.757,z-.143],.063,.055,3);
      metal(x,3.878,z-.195,.071,.258,.055,iron);
    }
    for(let j=0;j<15;j++){
      const x=u+(j-7)*.226,a=j*3.271+k*.755;
      const h=3.981+.098*sin(a*.711);
      for(let f=0;f<4;f++){
        const angle=a+f*1.255;
        const dx=.158*cos(angle),dz=.133*sin(angle);
        const base=[x,3.984,z-.036],mid=[x+dx*.59,h+.153,z+dz*.56-.079],end=[x+dx,h+.074+.123*cos(a*f*.81),z+dz-.141];
        face(leaves[(j+f)%2],[base,[mid[0]+.069,mid[1]-.045,mid[2]],end,mid],11);
        face(leaves[(j+f+1)%2],[base,mid,end,[mid[0]-.054,mid[1]-.048,mid[2]]],11);
      }
      if(j%3===1)tube(leaves[2],[x,h+.137,z-.107],[x+.017,h+.19,z-.165],.066,.074,5,0);
      if(j%4===1){
        let q=[x,4.02,z-.125];
        for(let f=0;f<6;f++){
          const b=[x+.039*sin(f*.92),3.896-f*.112,z-.264-.08*cos(f*.634)];
          beam(green,q,b,.027,.027,11);
          face(leaves[f%2],[b,[b[0]+.092,b[1]-.138,b[2]-.057],[b[0]-.037,b[1]-.203,b[2]-.044]],11);
          q=b;
        }
      }
    }
  }
  // 對岸水線的護舷、嵌石踏步、舊水尺及繫纜環。取相同水位，不擴張可走範圍。
  for(const side of pair){
    const x=cx+side*3.013;
    for(let j=0;j<2;j++){
      const u=x+j*.25;
      wood(u,.037,21.803,.208,1.442,.169,j?pine:"#533829");
      for(const y of [-.193,.235,.599])metal(u,y,21.698,.226,.056,.051,iron);
    }
    const u=x-.295;
    metal(u,.096,21.863,.202,1.247,.094,linen);
    for(let j=0;j<10;j++)metal(u-.018*(j%2),.666-j*.111,21.806,j%2?.104:.191,.045,.025,j<4?red:teal);
    const at=i=>[x+.124+.142*cos(i*Math.PI/7),.517+.153*sin(i*Math.PI/7),21.613];
    for(let i=0;i<14;i++)beam(copper,at(i),at(i+1),.041,.041,3);
    metal(x+.124,.638,21.677,.067,.079,.159);
  }
}

/* 北巷採光院。配水閥、苗箱、曬紙架都在既有矮欄之外。
   只沿原來的台地做收邊，沒有增加通路、委託或存檔欄位。 */
function fitNurseryGallery(g,season){
  const {face,box,beam,tube,dusk,lantern}=g,{sin,cos,PI}=Math;
  const pair=[-1,1],iron="#203d49",patina="#337876",brass="#dda958",umber="#76432e",oak="#b67446";
  const pale="#f2ddac",rose="#b7503b",water="#80c2c8",mortar="#647771";
  const olive=["#699554","#498455","#9e673c","#4b8776"][season];
  // 一盞沿牆的吊燈掛在一組懸臂梁下。光源與燈罩用同一個中心。
  for(const a of pair){
    const z=-21.653,x=a*2.283;
    const at=(u,h,front=z)=>[a*u,h,front];
    beam(iron,at(2.891,3.663),at(2.173,3.663),.088,.074,3);
    beam(brass,at(2.823,3.263),at(2.343,3.644),.053,.052,3);
    lantern(x,3.221,z,3.685);
    // 依擋土牆實際進深分三段。砌縫藏在原腰帶下方，工作面留在最高土面之上。
    for(let n=0;n<5;n++){
      const v=-18.734-n*1.476;
      box(iron,a*2.769,2.779,v,.123,3.613,.124,3);
      for(const y of [1.332,3.267,4.434]){
        box(brass,a*2.769,y,v,.156,.049,.159,3);
        box(iron,a*2.65,y,v,.091,.041,.041,3);
      }
      beam(patina,at(2.923,3.876,v),at(2.427,4.337,v),.08,.071,3);
    }
    for(const y of [1.355,3.401,4.461]){
      box(patina,a*2.723,y,-21.685,.128,.117,6.131,3);
      box(y<2?oak:brass,a*2.652,y+.05,-21.685,.061,.028,6.107,3);
    }
    for(let i=0;i<4;i++){
      const q=-19.472-i*1.476;
      // 牆腳石與細縫，沿中心線兩端錯開。上方窗框內保留退縮和分格。
      box(mortar,a*2.867,1.642,q,.082,1.346,1.415,2);
      for(let n=0;n<4;n++){
        const k=n%2===0?.46:.8;
        for(const [o,d] of [[-.71+k/2,k],[k/2,1.42-k]]){
          box((n+i)%3===0?"#989b81":"#929985",a*2.812,1.147+n*.327,q+o,.094,.305,d-.024,2);
        }
      }
      box(iron,a*2.797,2.819,q,.109,1.043,1.39,3);
      for(let pane=0;pane<3;pane++){
        const glass=dusk((pane+i)%2?"#497574":"#497b83",i===1?"#e1b572":"#b99064",26,(pane+i+(a>0?2:0))%5===1?.5:1.04);
        box(glass,a*2.731,2.819,q+(pane-1)*.438,.035,.913,.393,7);
      }
      for(const y of [2.337,3.222])box(pale,a*2.695,y,q,.056,.048,1.39,1);
      for(let j=0;j<5;j++){
        const u=q-.557+.279*j;
        const corner=at(2.766,4.318,u),edge=at(2.231,4.047,u);
        beam((j+i)%2?patina:"#66978f",corner,edge,.285,.035,3);
      }
      beam(iron,at(2.232,4.043,q-.733),at(2.232,4.043,q+.733),.064,.08,3);
      for(const f of pair){
        beam(iron,at(2.698,3.672,q+f*.675),at(2.238,4.022,q+f*.675),.045,.045,3);
      }
    }
  }
  // 桶下的白鐵防濺板擋在兩支既有斜撐後面，留細板縫與螺絲頭。
  // 槽燈固定在樑底，短臂朝下，避開正中的落水口。
  box(iron,0,2.638,-24.358,3.113,3.206,.113,3);
  for(let i=-6;i<=6;i++){
    box(i%3===0?"#4c7274":"#4c7777",i*.235,2.689,-24.267,.23,3.104,.071,3);
  }
  for(const y of [1.584,2.669,3.867]){
    box(iron,0,y,-24.199,3.087,.069,.056,3);
    for(let i=-5;i<=5;i+=2)box(brass,i*.235,y,-24.156,.033,.04,.036,3);
  }
  for(const a of pair){
    const x=.746*a,z=-23.429;
    box(oak,x,4.239,z,.558,.154,.356,1);
    tube(iron,[x,3.967,z],[x,4.235,z],.046,.041,9,3);
    tube(patina,[x,3.859,z],[x,4.063,z],.209,.087,14,3);
    tube(brass,[x,3.839,z],[x,3.881,z],.215,.209,14,3);
    tube("#ffe9aa",[x,3.704,z],[x,3.85,z],.089,.148,14,4);
    for(const u of pair)tube(iron,[x+u*.112,3.694,z],[x+u*.164,3.843,z],.013,.014,6,3);
    box(brass,x,3.693,z,.251,.023,.16,3);
    for(const y of [1.915,2.449,3.226,3.783]){
      if(y>3.2&&a<0)continue;
      beam(iron,[a*1.237,y,-24.27],[a*1.237,y,-23.871],.059,.067,3);
    }
  }
  // 左側循水尺接入兩支分水閥，水沿苗箱外緣進入低位槽。
  function pipe(points,r,c){
    for(let j=1;j<points.length;j++){
      const u=points[j-1],v=points[j];
      tube(c,u,v,r,r,8,3);
      if(j>1)box(brass,...u,2.28*r,2.28*r,2.28*r,3);
    }
  }
  pipe([[-1.244,2.696,-23.849],[-2.516,2.696,-23.849],[-2.516,2.696,-18.915],[-2.516,1.094,-18.915]],.066,"#b56a39");
  for(const z of [-19.533,-22.392]){
    pipe([[-2.528,2.697,z],[-2.528,1.701,z],[-2.306,1.701,z],[-2.306,1.354,z]],.048,patina);
    for(const y of [1.731,2.355,2.581])tube(brass,[-2.527,y-.039,z],[-2.527,y+.041,z],.076,.076,8,3);
    tube(brass,[-2.536,2.12,z],[-2.218,2.12,z],.059,.049,8,3);
    const hub=[-2.247,2.12,z],pt=t=>[-2.247,2.12+.251*cos(t),z+.251*sin(t)];
    for(let i=0;i<16;i++){
      const a=pt(i*PI/8),b=pt((i+1)*PI/8);
      beam(rose,a,b,.042,.047,3);
      if(i%4===0)beam("#b56a39",hub,a,.032,.038,3);
    }
    for(const v of pair)beam(iron,[-2.858,2.11,z+v*.116],[-2.51,2.11,z],.047,.063,3);
  }
  for(const z of [-18.87,-20.211,-21.653,-23.114]){
    beam(iron,[-2.854,2.705,z],[-2.529,2.705,z],.071,.086,3);
    tube(brass,[-2.516,2.696,z-.051],[-2.516,2.696,z+.051],.091,.091,8,3);
  }
  // 右側掛起壓過的紙片。有折角和對折木夾，色紙和背牆之間留出陰影。
  box(oak,2.348,2.929,-21.639,.083,.083,5.87,1);
  for(let i=0;i<6;i++){
    const z=-19.248-i*.858,h=.663+(i*3%5)*.088,u=2.343-.019*(i%3);
    const t=(v,r)=>[u-.1*sin(PI*r*.54)-.08*r*v,2.914-h*r,z+v];
    const color=[pale,"#e5a868","#bcd2b9","#ebe0c7","#8cb8af","#d57757"][i];
    for(let n=0;n<3;n++){
      const a=n/3,b=(n+1)/3;
      face(color,[t(-.327,a),t(.327,a),t(.327,b),t(-.327,b)],59);
    }
    for(const v of pair)box(umber,2.289,2.894,z+v*.228,.069,.155,.051,1);
    const mark=(v,r)=>{const p=t(v,r);p[0]-=.026;return p};
    const paperInk=i===5?"#fff0b8":"#a14731";
    // 色紙有摺痕、印泥、葉片拓紋。四角和圖紋一起受風，夾口固定。
    face(paperInk,[mark(-.244,.725),mark(-.139,.725),mark(-.139,.861),mark(-.244,.861)],59);
    for(let j=0;j<2;j++)beam("#84735a",mark(.244,.194+j*.084),mark(-.147+.213*j,.194+j*.084),.006,.023,59);
    const leafInk=i===5?"#ffe0aa":i%2?"#3b6a56":"#5d7b65";
    for(let j=0;j<4;j++){
      const r=.774-.091*j,off=.132-.033*j,ori=(j%2?1:-1)*(i%2?1:-1);
      beam(leafInk,mark(off,r),mark(off-.033,r-.091),.009,.013,59);
      const v=off+.109*ori;
      face(leafInk,[mark(off,r),mark(v,r-.043),mark(v+.052*ori,r-.131),mark(off+.027*ori,r-.091)],59);
    }
  }
  for(let j=0;j<5;j++){
    const z=-18.734-j*1.476;
    beam(patina,[2.795,2.938,z],[2.288,2.938,z],.074,.082,3);
    beam(patina,[2.796,2.542,z],[2.344,2.926,z],.054,.052,3);
  }
  for(const a of pair){
    const v=a*2.486;
    box(umber,v,1.296,-21.735,.433,.309,5.842,1);
    box(iron,v,1.46,-21.735,.463,.048,5.922,3);
    box(a>0?oak:water,v,1.498,-21.735,.397,.032,5.858,a>0?1:7);
    for(let k=0;k<4;k++){
      const z=-19.146-1.494*k;
      beam(patina,[a*2.791,1.012,z],[a*2.285,1.285,z],.061,.06,3);
      if(a>0){
        for(let n=0;n<4;n++)box(n%2?pale:"#dab986",v-.012*n,1.536+n*.052,z+.025*n,.362,.049,.633,0);
        box(rose,v,1.613,z-.028,.482,.22,.043,1);
      }
    }
  }
  // 標牌依附在既有木框上。可從高處分出三列，沒有引入不相符的新任務文字。
  for(let i=-1;i<=1;i++){
    const u=i*1.594,z=-19.732-Math.abs(i)*.498;
    const tone=[patina,"#af6833","#718b4e"][i+1];
    box(umber,u,1.111,z,.565,.201,.056,1);
    box(pale,u,1.111,z+.036,.528,.17,.029,0);
    for(let j=0;j<i+2;j++){
      const x=u+.121*(j-(i+1)*.5);
      face(tone,[[x,1.051,z+.065],[x+.046,1.108,z+.065],[x,1.171,z+.065],[x-.046,1.108,z+.065]],0);
    }
    for(const a of pair)box(iron,u+a*.226,1.112,z+.067,.024,.027,.021,3);
  }
  // 木槽以每片板的收分對準原桶身。細縫高於桶壁、低於箍環。
  for(let i=0;i<32;i++){
    const t=PI*i/16, c=cos(t),s=sin(t),u=i%2===0?1:cos(PI/16);
    const point=(y,r,d=0)=>[c*r*u-d*s,y,-24.466+s*r*u+d*c];
    beam(i%2?"#5a362b":"#4e2c23",point(4.383,1.636),point(6.037,1.761),.019,.026,1);
    if(i%2===0)for(let j=0;j<3;j++){
      const y=4.505+j*.72,r=1.686+j*.064;
      beam(iron,point(y,r-.013),point(y,r+.032),.044,.048,3);
      beam(brass,point(y,r+.025),point(y,r+.038),.021,.034,3);
    }
  }
  for(const a of pair){
    const u=a*1.46;
    beam(patina,[u,4.366,-23.882],[u,3.516,-24.606],.086,.071,3);
    beam(oak,[u,3.549,-24.562],[u,3.554,-23.887],.064,.063,1);
  }
  // 兩側各一處較細的掛藤。不要蓋到水尺、門或銅軌。
  for(const a of pair)for(const [z,drop]of [[-20.533,.683],[-23.932,1.353]]){
    const point=d=>[a*(2.237-.068*sin(d*6)),4.036-drop*d,z+.098*cos(d*6)];
    for(let j=0;j<9;j++){
      const p=point(j/9),q=point((j+1)/9),d=j%2?1:-1;
      beam("#657544",p,q,.017,.016,1);
      const f=[p[0]-.048*a,p[1]-.191,p[2]+.147*d];
      const b=[p[0]-.098*a,p[1]-.089,p[2]+.089*d];
      face(olive,[p,b,f],11);
      face("#80a35e",[p,[p[0]+.037*a,p[1]-.143,p[2]+.033*d],f],11);
    }
  }
}

/* 採光院。矮牆內是工作地坪，後街的雨水沿壓頂落入導水銅管。 */
function fitSeedYard(g,season){
  const {box,face,beam,tube}=g,{sin,cos}=Math;
  const sides=[-1,1],stone="#b4ac92",mortar="#565b54",base="#395657",oak="#86583b",walnut="#574136",iron="#214453",brass="#dbab60",clay="#ad6746",tile="#386d70";
  const fern=["#599051","#417253","#91613e","#578476"][season];
  const sprout=["#a3bc52","#78a758","#c68b46","#91af97"][season];
  const blossom=["#ffe9b8","#f7a98a","#e7b573","#f7ede6"][season];
  // 三箱前緣錯開，最前端仍保留截水槽，右側斷開給紙架。
  box(mortar,0,.989,-19.196,4.672,.017,1.396,2);
  const slab=(x,z,w,d,k)=>{
    box(["#c5b489","#cba986","#ba9871","#b99d84","#adb2a4"][k%5],x,1.0025,z,w-.012,.026,d-.014,2);
    // 朝水槽留一條磨亮的收口。長邊帶淺黃刻痕的石板可供清槽。
    box(k===4?"#f8ce79":"#dfcb9f",x,1.014,z-d/2+.012,w-.018,.009,.014,2);
  };
  for(let i=-4;i<=4;i++){
    slab(i*.517,-18.791,.517,.558,(i+6)%5);
    slab(i*.517,-19.491,.517,.45,(i+7)%5);
  }
  for(const a of sides){
    for(let i=0;i<4;i++)slab(a*(1.017+i*.374),-19.976,.374,.507,2+(i%3));
    box(iron,0,1.012,-19.159+a*.091,4.677,.036,.028,3);
    box(brass,0,1.031,-19.159+a*.098,4.69,.009,.011,3);
    box(iron,a*2.308,1.014,-19.162,.057,.023,.166,3);
  }
  box("#214555",0,1.004,-19.159,4.62,.014,.168,0);
  // 留出兩個格距，讓人看見下方水面。
  for(let i=-23;i<=23;i++){
    if(i===-1||i===0)continue;
    const x=i*.096;
    box(i%5?base:iron,x,1.021,-19.159,i%5?.045:.072,.027,.158,3);
    if(i%5===0)box(brass,x,1.036,-19.159,.022,.009,.027,3);
  }
  box("#37635c",-.049,1.012,-19.159,.231,.009,.147,3);
  for(let i=0;i<4;i++){
    const x=-.107+i*.051;
    box("#688379",x,1.018,-19.165+.046*sin(i*1.45),.024,.005,.014,3);
  }
  for(const a of sides){
    const x=a*.794;
    // 原有苗床底下墊過水木枕，穿過箱底的毛細管與兩端銅套可從側面辨認。
    for(let n=0;n<2;n++){
      const z=-20.11-n*.143,u=a*(1.729-.293*n);
      box(walnut,u,1.022,z,.681,.018,.061,1);
      box(oak,u,1.034,z,.672,.016,.045,1);
    }
    tube("#ab7051",[x,1.089,-19.237],[x,1.089,-21.96],.026,.026,7,3);
    for(let i=0;i<3;i++){
      const z=-19.279-i*.806;
      tube(brass,[x,1.089,z],[x,1.089,z-.068],.042,.042,7,3);
    }
    tube("#ad7552",[x,1.089,-19.246],[x,1.046,-19.177],.026,.026,7,3);
    tube(brass,[x,1.069,-19.213],[x,1.048,-19.181],.034,.034,8,3);
    tube(iron,[x,1.047,-19.179],[x,1.024,-19.162],.023,.021,8,3);
  }
  const foliage=(u,v,t,r,k,n)=>{
    for(let j=0;j<n;j++){
      const phi=j*2.41+k*.691,stem=phi*1.8;
      const x=u+cos(phi)*r*.953,z=t+sin(stem)*r*.459;
      const p=[x,v,z],mid=[x+r*cos(phi)*.28,v+.47*r,z+.43*r];
      const tip=[x+r*cos(phi)*.632,v+r*(j%3?.83:.44),z+r*.854];
      for(const s of sides)face(j%2&&s>0?sprout:fern,[p,[mid[0]+s*.294*r,mid[1]-.024,mid[2]],tip,mid],11);
      if(j%3===1){
        const [a,b,c]=tip;
        face(blossom,[[a-.18*r,b,c+.026],[a,b+r*.21,c],[a+.183*r,b,c+.024],[a,b-r*.2,c+.034]],11);
      }
    }
  };
  for(const a of sides){
    const east=a===1;
    const center=2.611*a;
    // 北街背面兩戶共用簷線，西戶百葉、東戶銅罩，窗外保留可見的暗縫與一層工作檯。
    const front=-28.39,shade=east?tile:walnut;
    for(let level=0;level<2;level++){
      const y=9.272+2.483*level;
      for(const side of sides){
        const x=center+side*1.061415;
        if(level===0&&side<0){
          box(brass,x+.33,8.925,front+.19,.093,.334,.081,3);
          box(tile,x,9.979,front+.167,1.381,.147,.389,3);
          continue;
        }
        const edge=east?"#6fa49a":"#8e5039";
        box(walnut,x,y-.704,front+.193,1.442,.13,.49,1);
        box(stone,x,y-.617,front+.253,1.379,.059,.422,2);
        box(shade,x,y+.716,front+.18,1.47,.114,.456,1);
        for(const d of sides){
          const xx=x+d*.629;
          box(edge,xx,y,front+.124,.21,1.289,.129,1);
          for(let k=-3;k<=3;k++)box(k%2?shade:edge,xx,y+k*.164,front+.218,.22,.116,.086,1);
          box(brass,xx,y+.472,front+.275,.227,.042,.039,3);
          beam(shade,[x+.41*d,y-.978,front],[x+.41*d,y-.748,front+.322],.09,.093,1);
        }
        if(east&&level===1){
          for(let i=-3;i<=3;i++){
            const u=x+i*.215;
            beam(i%2?tile:"#dccda6",[u,y+.868,front],[u,y+.575,front+.826],.213,.065,1);
            box(i%2?tile:"#f7e6b4",u,y+.519,front+.815,.214,.131,.088,1);
          }
        }
        if((level&&side===a)||(!level&&!east)){
          box(clay,x,y-.504,front+.39,1.176,.203,.297,2);
          box("#e19d72",x,y-.39,front+.418,1.207,.038,.326,2);
          for(let i=-1;i<=1;i++)foliage(x+.37*i,y-.364,front+.419,.261,i+a*3,11);
        }else{
          for(const d of sides)box("#cc9861",x+.199*d,y,front+.183,.027,1.151,.026,1);
        }
      }
    }
    // 雨庇外的接水槽依擋土牆頂緣排開。窄、寬兩種植槽形成前景，避開正中央水塔。
    for(let j=0;j<6;j++){
      const u=(j+.5)*1.133*a;
      box(j%2?"#857f68":"#7a8071",u,6.22,-26.371,1.117,2.925,.141,2);
      box(stone,u,7.677,-26.346,1.119,.206,.414,2);
      if(j===0)continue;
      const y=j%2?8.026:7.865;
      box(shade,u,y-.094,-26.583,1.017,.283,.58,1);
      box(edgeColour(j),u,y+.035,-26.56,1.064,.064,.577,1);
      for(const s of sides)foliage(u+s*.199,y+.061,-26.477,.343+.074*sin(j*1.3),j+s*a,10);
    }
    const pipe=a*2.443;
    tube("#854b2e",[pipe,2.46,-26.186],[pipe,7.6,-26.186],.073,.073,9,3);
    for(const y of [5.021,6.413,7.563]){
      tube(brass,[pipe,y,-26.186],[pipe,y+.107,-26.186],.101,.101,9,3);
      box(iron,pipe,y+.046,-26.263,.211,.067,.178,3);
    }
  }
  function edgeColour(j){return j%2?"#ab784e":"#c59258"}
}

window.drawValley=function(g,env,s){
  const {face,box,beam,tube,ball,lantern}=g;
  const {sin,cos,PI}=Math,pair=[-1,1],ink="#284858",pine="#704532",brass="#d3a75c",glass="#659dae",cream="#ffefd4",mint="#4a958d",teal="#246771";
  const eaves=["#457786","#4c8d8f","#a65e48","#42657a","#477769","#9f684f"];
  const paint=["#f2dbb5","#eac79d","#f5ddc2","#cddbd2","#f3e7cf","#ffeed0"];
  const leaf=[["#57947a","#a6bd7a","#77b589","#efb2a0"],["#276955","#55805e","#62a178","#559779"],["#a25634","#f5ad49","#d16e35","#9c9250"],["#477776","#699393","#becfc0","#e0eeea"]][s.season];
  const snow=s.season===3;
  let seq=667;
  const rand=()=>((seq=(seq*1664525+1013904223)>>>0)/4294967296);
  function grove(x,y,z,r,k=0,rich=false){
    const tone=leaf[k%4];
    // 轉角行道樹由棚頂上方分枝，讓濕葉、橫檁和坐著的人各留空間。
    if(Math.abs(x-.386)<.001&&z>10){
      tube(pine,[x,y-.05,z],[x-.036,y+1.678,z],.134*r,.099*r,8,1);
      y+=1.512;
    }
    const flower=k===3&&s.season<3;
    tube(pine,[x,y-.072,z],[x+.026,y+1.611*r,z],.119*r,.058*r,6,1);
    const clusters=rich?8:4;
    for(let j=0;j<clusters;j++){
      const a=j*2.398+z,h=(1.466+j*(rich?.151:.272))*r;
      const rr=(.671-.42*(j/clusters))*r;
      const u=x+rr*sin(a),v=z+rr*cos(a);
      if(rich)beam("#70523e",[x,y+1.056*r,z],[u,y+h,v],r*.062,r*.059,1);
      const q=(.521+.098*sin(j*2.71))*r;
      const canopy=flower?["#efaf96","#e89379","#f4c9a4","#ef9f90"][j%4]:j===clusters-1&&snow?cream:j%3?tone:leaf[(k+1)%3];
      const close=rich&&x>=-20.7&&x<=13.46&&((Math.abs(x-.386)<.001&&z>10)||(z<=-5.2&&z> -16.51)||(x< -18.9&&z<3.4));
      if(close){
        // 枝梢沿街分叉，外緣的小葉間留空。花色只在枝末，後牆仍可透過枝條辨認。
        const green=flower&&j%2?"#b3725b":leaf[(k+j%2)%3];
        ball(green,u,y+h,v,q*.536,q*.489,q*.51,27);
        for(let m=0;m<6;m++){
          const t=j*2.15+m*2.401,co=cos(t),si=sin(t);
          const lift=.619*sin(m*3.819+j);
          const head=(a,b,c)=>[u+q*(a*co-b*si),y+h+q*(a*lift+c),v+q*(a*si+b*co)];
          if(m%2)beam(pine,head(.093,0,-.212),head(.74,0,0),.022,.022);
          for(let l=0;l<5;l++){
            const d=l%2?1:-1,s1=.349+l*.104;
            const base=head(s1-.033,0,0);
            const rim=head(s1+.239,.232*d,.093+.09*sin(t+l));
            const c1=leaf[(j+m+l)%3],c2=snow&&l%3===0?"#dceadd":green;
            face(c1,[base,head(s1+.075,.187*d,.026),rim,head(s1+.103,.095*d,.104)],11);
            face(c2,[base,head(s1+.103,.095*d,.104),rim,head(s1+.139,-.047*d,.078)],11);
          }
          if(flower){
            const base=head(.802,0,.019);
            for(let l=0;l<5;l++){
              const phi=l*PI*.4+j,petal=(a,e,d=e*1.27)=>head(.802+cos(a)*d,sin(a)*d,.049+d*.69);
              face(l%2?canopy:"#ffdebb",[base,petal(phi-.749,.103),petal(phi,.237),petal(phi+.749,.153)],11);
            }
          }
        }
      }else ball(canopy,u,y+h,v,q*1.158,q*.927,q,27);
      for(let n=0;n<(close?8:rich?16:7);n++){
        const angle=n*2.397+j;
        const co=cos(angle),si=sin(angle),lift=.963*sin(n*4.568);
        const off=q*Math.sqrt(Math.max(0,1-lift*lift));
        const px=u+co*off,py=y+h+lift*q*.878,pz=v+si*off;
        const c=close?leaf[(j+n)%3]:flower&&n%3===0?"#f7c9ac":n%4?canopy:leaf[(k+1)%3];
        const l=q*(close?.172:.378+.143*sin(n*31.7));
        face(c,[[px-l*si,py-l,pz+l*co],[px+l*si,py-l,pz-l*co],[px+l*(si+co*.327),py+l,pz-l*(co-si*.327)],[px-l*(si-co*.327),py+l,pz+l*(co+si*.327)]],28);
      }
      if(rich&&!close){
        for(let i=0;i<6;i++){
          const p=i*2.39,t=.132*r,b=y+h+.25*r*sin(i*1.391);
          const c=u+q*cos(p),d=v+q*sin(p);
          const m=j%4===1&&!snow?["#fff2bc","#e7a576","#f6cfaa"][i%3]:tone;
          // 採光罩旁的樹在轉角會近看，兩側葉面沿中脈折起。只細分近街樹外緣。
          const along=(f,w,rise)=>[c+t*(cos(p)*f-sin(p)*w),b+t*rise,d+t*(sin(p)*f+cos(p)*w)];
          for(const side of pair){
            const root=along(-.78,0,.06),tip=along(.859,.54*side,.647*side);
            const mid=along(.18,.328*side,.544*side);
            face(m,[root,along(-.086,.812*side,.48*side),tip,mid],11);
            face(m,[root,mid,tip,along(.413,.031*side,.11*side)],11);
          }
        }
      }
    }
  }
// 沿用原本的市街與入口。用平滑的角向半徑繞開四隅高街，橋跨兩端共用座標。
  const spans=44,inc=2*PI/spans;
  function bow(a){return 14.28*sin(2*a)**2}
  function arcPoint(j){
    const a=inc*(j%spans),r=40.74+bow(a);
    return [r*cos(a),r*sin(a)];
  }
  function cliffRadius(a,t){
    return 56.8+t*15.45+bow(a)*(1-.069*t)+1.887*sin(a*5+.343*t);
  }

  // 以稜線分層取代單一錐尖。各層日照、薄雪和潮濕山腳分離。
  const count=128;
  {
    // 山腳連到第一道稜脊、鞍部和兩座後峰。三列原始亂數全取完，街區植栽仍依舊順序。
    const crests=Array.from({length:3},()=>Array.from({length:count},rand));
    let word=0x127ef45;
    const roll=()=>((word=(word*1664525+1013904223)>>>0)/4294967296);
    const clamp=x=>Math.min(1,Math.max(0,x)),mix=(a,b,t)=>a+(b-a)*t;
    const soft=x=>{const t=clamp(x);return t*t*(3-2*t)};
    const blend=(a,b,t)=>a.map((w,i)=>mix(w,b[i],clamp(t)));
    const shade=(c,f=1)=>"#"+c.map(x=>Math.max(0,Math.min(255,Math.round(x*f))).toString(16).padStart(2,"0")).join("");
    const n=count*2,roots=[],rows=20,season=s.season;
    const summer=season===1,fall=season===2;
    const beds=[
      [[62,108,98],[152,181,111],[202,186,127]],
      [[48,94,92],[117,164,99],[193,184,120]],
      [[76,105,87],[177,145,82],[226,163,97]],
      [[68,110,115],[161,183,159],[208,217,196]]
    ][season];
    // 兩個方向的谷口不同。一邊河道在兩崖間向後收束，另一邊有一座較低的岬角。
    const vertices=[];
    for(let i=0;i<n;i++){
      const a=(i+.218*(roll()-.5))*2*PI/n,u=cos(a),v=sin(a);
      const profile=[],foot=cliffRadius(a,0)-11.5;
      const peak=(k)=>{
        const c=crests[k],j=i>>1;
        const grit=(i%2?mix(c[j],c[(j+1)%count],.5):c[j])-.5;
        const rise=sin(3*a+1.74*k)+.65*cos(5*a-.72*k)+.37*sin(11*a+3.06*k);
        const ribs=Math.abs(sin(6*a+.7*k+.71*sin(9*a)));
        return 11.4+k*6.52+rise*(3.1+.58*k)+ribs*3.19+1.92*grit;
      };
      const first=peak(0),second=peak(1),last=peak(2);
      const axes=[0,8,14,20];
      const radii=[foot,cliffRadius(a,0)+1.016*sin(10*a),cliffRadius(a,1)+1.478*cos(9*a),cliffRadius(a,2)+1.156*sin(13*a)];
      for(let j=0;j<=rows;j++){
        const band=j<=8?0:j<=14?1:2,t=(j-axes[band])/(axes[band+1]-axes[band]);
        const f=t+Math.min(t,1-t)*.198*(roll()-.5);
        const r=mix(radii[band],radii[band+1],f),x=r*u,z=r*v;
        const wrinkle=.43*sin(a*5+j*.408)+.27*cos(8*a-j*.283);
        const relief=Math.abs(sin(12*a+wrinkle-.17*j))+Math.abs(cos(5*a+.13*j))*.58;
        const gash=1-Math.abs(sin(9*a-.213*j+.61*sin(3*a)));
        const saddle=band===0?.82:band===1?Math.min(6.35,first*.56):Math.min(8.51,second*.49);
        const lo=[-3,first,second][band],hi=[first,second,last][band];
        const talus=band===0?.63*f+.37*soft(f*1.45):soft(f);
        const pulse=sin(PI*f);
        const crest=mix(lo,hi,talus)+pulse*(2.374*relief-1.44-saddle-3.068*gash**4+1.025*(roll()-.5));
        const line=15.72+sin((r-45)*.264)*(x>0?1.371:2.24)+(r-51)*(x>0?.11:-.27);
        const cut=soft((Math.abs(z-line)-(x>0?1.15:2.683))/(x>0?6.892:9.029));
        const creek=(1-cut)*(1-soft((r-61)/9.71));
        const y=mix(crest,Math.min(crest,-1.89+1.092*cut),creek);
        profile.push([x,y,z]);
      }
      vertices.push(profile);
    }
    // 取面本身的坡度和谷溝分色。河岸是低灌叢，乾坡顯岩骨，林線以上留淺石和雪。
    const tile=(a,b,c,j)=>{
      const x=(a[0]+b[0]+c[0])/3,y=(a[1]+b[1]+c[1])/3,z=(a[2]+b[2]+c[2])/3;
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],ex=c[0]-a[0],ey=c[1]-a[1],ez=c[2]-a[2];
      const ny=dz*ex-dx*ez,l=ny/Math.hypot(ny,dy*ez-dz*ey,dx*ey-dy*ex);
      const seams=sin(.356*x+.251*z+1.095*sin(.255*y))*.218+cos(.338*z-.103*y)*.278+sin(.847*y-.423*x)*.102;
      const altitude=soft((y-11+seams*5)/13),distance=soft((j-6)/16);
      const meadow=clamp(.26+l*.67+seams+roll()*.17-.08);
      const grain=clamp(.46+.254*sin(.391*x-.572*z+.248*y)+.107*roll());
      const crag=clamp((.63-l)*2.122+altitude*.761+seams*.472);
      const granite=blend([73,103,111],[182,176,147],grain);
      const heath=blend(blend(beds[0],beds[1],meadow),beds[2],soft((meadow-.64)*2.46)*grain*.518);
      const grass=blend(heath,granite,crag);
      const rock=blend(grass,[141,168,182],distance*.763);
      const cap=soft((y-(snow?4.72:summer?28.36:23.56)+seams*6.88+2.924*l)/(snow?6.203:5.095));
      const albedo=blend(rock,[226,238,233],cap*(.291+.73*l));
      face(shade(albedo,.943+.085*roll()),[a,b,c],crag>.584?2:5);
      const grove=sin(x*.24+z*.163)+sin(z*.504+sin(y*.354))+.651*cos((x-z)*.537)+.498*sin(x*1.02);
      if(j<14&&y>.8&&y<18.3&&l>.387&&roll()<(.152+.43*soft((grove+.78)*.51))*(1-.741*crag)*(1-altitude*.818)){
        const s=.11+roll()*.533,t=.103+(.83-s)*roll();
        const base=[x,y,z].map((_,k)=>a[k]+s*(b[k]-a[k])+t*(c[k]-a[k]));
        if(base[1]>.587)roots.push([base,grove,l,meadow,altitude]);
      }
    };
    for(let i=0;i<n;i++){
      const a=vertices[i],b=vertices[(i+1)%n];
      for(let j=0;j<rows;j++){
        if(Math.abs(b[j+1][1]-a[j][1])<Math.abs(a[j+1][1]-b[j][1])){
          tile(a[j],b[j],b[j+1],j);tile(a[j],b[j+1],a[j+1],j);
        }else{
          tile(a[j],b[j],a[j+1],j);tile(b[j],b[j+1],a[j+1],j);
        }
      }
    }
    // 山林真正長在坡面上。低處樹冠略寬，高處沿山風生長，樹梢在不同高度分叉。
    for(const [[x,y,z],grove,l,meadow,altitude]of roots){
      const h=Math.max(.927,1.018+2.214*roll()+.429*grove)*(1-.371*altitude)*(.815+.248*l);
      const r=h*(.146+.133*roll()),a=roll()*PI;
      const bough=roll(),tree=snow?[54,97,104]:fall?[102,104,64]:[42,96,83];
      const bark=blend(tree,[71,100,105],.3+altitude*.38);
      const twig=blend(bark,snow?[197,219,220]:fall&&meadow>.66?[205,135,54]:summer?[105,152,94]:[132,175,91],.283+.558*bough);
      const offX=.086*h*cos(a),offZ=.056*h*sin(a);
      const branch=(base,w,top,m,twist,dx,dz,leaf)=>{
        const peak=[x+offX+dx,y+h*top,z+offZ+dz];
        const points=[];
        for(let k=0;k<m;k++){
          const az=a+twist+k*PI*2/m,size=w*(.711+.426*roll());
          points.push([x+dx+size*cos(az),y+h*(base+.081*roll()),z+dz+size*sin(az)]);
        }
        for(let k=0;k<m;k++)face(shade(leaf,.903+.142*roll()),[points[k],peak,points[(k+1)%m]],27);
      };
      for(let k=0;k<3;k++){
        const arm=u=>[x+r*.122*cos(a+2*PI*u/3),y-.159,z+r*.122*sin(a+2*PI*u/3)];
        face("#584832",[arm(k),[x,y+.714*h,z],arm(k+1)],1);
      }
      branch(.18,r,.754,5,0,0,0,blend(bark,twig,.414));
      branch(.415,r*.791,1,5,2.156,offX*.34,offZ*.34,twig);
      if(bough>.544)branch(.224,r*.56,.743,4,1.023,r*.49*cos(a),r*.494*sin(a),blend(bark,twig,.814));
    }
  }
  // 最遠端的連拱穿過山腳，下方仍留河道。掛燈和橋墩對齊。
  for(let i=0;i<spans;i++){
    const p=t=>arcPoint(i+t);
    const [x,z]=p(0),[xx,zz]=p(1),y=10.709+1.19*Math.sin(2*inc*i);
    const end=10.709+1.19*Math.sin(2*inc*(i+1));
    const line=(t,h)=>[x+(xx-x)*t,y+(end-y)*t+h,z+(zz-z)*t];
    const arch=t=>line(t,-4.177+3.526*Math.sqrt(Math.max(0,1-(2*t-1)**2)));
    box("#728c89",x,y*.5-1,z,1.238,y+2,1.324,2);
// 連拱側壁和拱腹用同樣的拱線。每跨的牆厚都朝向圓心，頂部兩道扶手接至下一柱。
    const spanLength=Math.hypot(xx-x,zz-z),radX=(zz-z)/spanLength,radZ=(x-xx)/spanLength;
    const edge=(p,k)=>[p[0]+k*radX,p[1],p[2]+k*radZ];
    const radial=(t,h,out)=>edge(line(t,h),out);
    const reach=(t,h,out)=>{
      const p=edge(arch(t),out);
      p[1]+=h;return p;
    };
    for(let j=0;j<10;j++){
      const a=j/10,b=(j+1)/10;
      face("#3b5959",[reach(a,0,-.448),reach(b,0,-.448),reach(b,0,.448),reach(a,0,.448)],2);
      for(const side of pair){
        const thick=side*.448,k=side*.48;
        face(j%3===1?"#829989":"#739088",[reach(a,.156,thick),reach(b,.156,thick),radial(b,-.188,thick),radial(a,-.188,thick)],2);
        const key=j===4||j===5;
        face(key?"#d5af76":j%2?"#c4b598":"#a5b0a0",[reach(a,-.005,k),reach(b,-.005,k),reach(b,key?.308:.241,k),reach(a,key?.308:.241,k)],2);
        face("#54746e",[reach(a,0,thick),reach(b,0,thick),reach(b,-.005,k),reach(a,-.005,k)],2);
      }
    }
    box("#afad92",x,y-4.023,z,1.461,.198,1.427,2);
    box("#485e5a",x,y-4.297,z,1.365,.328,1.365,2);
    for(const side of pair){
      const t=side*.637;
      beam(ink,radial(-.01,.794,t),radial(1.01,.794,t),.079,.066,3);
      beam(mint,radial(-.01,.488,t),radial(1.01,.488,t),.057,.048,3);
      for(let k=0;k<3;k++)beam(ink,radial(k/3,.253,t),radial(k/3,.833,t),.069,.066,3);
    }
    // 外側舊青銅落水在轉折處加一段短嘴，最外側的水道上方保留淨空。
    if(i%3===0){
      const u=radial(0,-.143,.812);
      beam(teal,radial(0,-.187,.342),u,.238,.194,3);
      beam(ink,u,radial(0,-4.197,.812),.129,.135,3);
      beam(brass,radial(0,-4.147,.812),radial(0,-4.369,1.108),.163,.157,3);
    }

    beam("#819999",line(0,-.074),line(1,-.074),1.429,.416,2);
    beam("#eed9af",line(0,.205),line(1,.205),1.487,.126,2);
    box(ink,x,y+.51,z,.179,.641,.179,3);
    box(g.dusk(cream,"#ffd296",4,.1),x,y+.979,z,.23,.358,.236,4);
  }
  // 背向河面的一至三層坡屋。遠棟用瓦行材質，近棟另加真窗台、泛水、煙道和陽臺。
  function house(x,y,z,w,d,levels,i,turn=0,rich=false){
    const e=eaves[i%6],wall=paint[(i+levels)%6],h=levels*2.483+.336;
    const C=cos(turn),S=sin(turn);
    const at=(u,v,a)=>[x+C*u+S*a,y+v,z+C*a-S*u];
    // 只處理這戶先前已封閉的不透明實心盒。沒有實際埋深、貼面、只遮半面都保留。
    const buried=[];
    const b=(c,u,v,a,dx,dy,dz,m=1)=>{
      const [X,Y,Z]=at(u,v,a),W=Math.abs(C)*dx+Math.abs(S)*dz,T=Math.abs(S)*dx+Math.abs(C)*dz;
      const l=X-W*.5,r=X+W*.5,b=Y-dy*.5,t=Y+dy*.5,k=Z-T*.5,q=Z+T*.5;
      let mask=0;
      for(let n=0;n<buried.length;n+=6){
        const il=buried[n],ir=buried[n+1],ib=buried[n+2],it=buried[n+3],ik=buried[n+4],iq=buried[n+5];
        if(l>=ir||r<=il||b>=it||t<=ib||k>=iq||q<=ik)continue;
        const mx=l>il&&r<ir,my=b>ib&&t<it,mz=k>ik&&q<iq;
        if(mx&&my)mask|=(k>ik?1:0)|(q<iq?4:0);
        if(mz&&my)mask|=(r<ir?2:0)|(l>il?8:0);
        if(mx&&mz)mask|=(b>ib?16:0)|(t<it?32:0);
      }
      if(typeof c==="string"&&(m===1||m===2||m===3||m===7)&&W>.01&&dy>.01&&T>.01)buried.push(l+.002,r-.002,b+.002,t-.002,k+.002,q-.002);
      if(!mask){box(c,X,Y,Z,W,dy,T,m);return}
      if(mask===63)return;
      const low=[[l,b,k],[r,b,k],[r,b,q],[l,b,q]],up=[[l,t,k],[r,t,k],[r,t,q],[l,t,q]];
      for(let n=0;n<4;n++)if(!(mask&(1<<n))){
        const j=(n+1)%4;
        face(c,[low[n],low[j],up[j],up[n]],m);
      }
      if(!(mask&16))face(c,low,m);
      if(!(mask&32))face(c,up,m);
    };
    const bm=(c,a,b,k,l=k,m=1)=>beam(c,at(...a),at(...b),k,l,m);
    const f=(c,vs,m)=>face(c,vs.map(p=>at(...p)),m);
    const r=.236*w+.762,L=w/2+.223,D=d/2+.218,R=(i%3===0?.34:.045)*d;
    b(wall,0,h/2-.079,0,w,h+.16,d,2);
    b("#c9afa1",0,.252,0,w+.103,.528,d+.12,2);
    for(const s of pair){
      const z0=s*D;
      f(s>0?e:eaves[(i+1)%6],[[s*L,h+.033,-D],[s*L,h+.033,D],[0,h+r,D-R],[0,h+r,-D+R]],25);
      f(e,[[L,h+.033,z0],[-L,h+.033,z0],[0,h+r,s*(D-R)]],25);
      bm(ink,[s*L,h,-D],[s*L,h,D],.13,.136,1);
      bm(ink,[-L,h,z0],[L,h,z0],.142,.145,1);
      for(const u of pair)bm(i%2?e:brass,[L*u,h+.052,z0],[0,h+r,s*(D-R)],.084,.073,3);
      b(pine,(w/2-.074)*s,h*.49,d/2,.119,h,.097);
    }
    bm(ink,[0,h+r+.025,-D+R-.041],[0,h+r+.025,D-R+.041],.188,.122,3);
    if(snow)b("#dfe8e4",0,h+r+.089,0,.41,.104,2*(D-R));
    if(i%4!==1){
      b("#bb8367",-.227*w,h+r*.669,.257*d,.461,1.719,.527,2);
      b(ink,-.227*w,h+r*.669+.824,.257*d,.559,.154,.607,3);
    }
    for(let j=0;j<levels;j++){
      const v=1.413+2.483*j;
      b(i%2?pine:ink,0,v+1.137,0,w+.17,.109,d+.18);
      for(const sign of pair){
        const u=sign*w*.229,front=d/2;
        const door=j===0&&sign<0,lit=(i+sign*2+j)%3!==1;
        const pane=c=>lit?g.dusk(glass,c,26,.2):glass;
        if(door){
          b(ink,u,1.102,front+.045,1.174,2.181,.093);
          b(i%3?pine:e,u,1.068,front+.117,.928,2.006,.084);
          b(pane("#ffdc95"),u,1.568,front+.17,.608,.599,.041,7);
          b(cream,u,.083,front+.303,1.281,.162,.714,2);
        }else{
          b(ink,u,v,front+.049,1.041,1.373,.142);
          b(pane("#ffce84"),u,v,front+.135,.871,1.157,.047,7);
          for(let k=0;k<2;k++)b(cream,u,v+k*.152,front+.167,k?.91:.044,k?.04:1.193,.038);
          if(rich){
            b(ink,u,v-.686,front+.182,1.18,.097,.377);
            for(const a of pair)b(e,u+a*.662,v,front+.074,.251,1.369,.087);
          }
        }
        if(rich||i%2===0){
          const u2=sign*w/2;
          b(ink,u2,v,0,.111,1.426,1.277);
          b(pane("#ffe097"),u2+sign*.08,v,0,.089,1.247,1.124,7);
          b(cream,u2+sign*.14,v+.193,0,.09,.058,1.177);
          b(cream,u2+sign*.143,v,0,.079,1.236,.073);
        }
      }
      if(rich&&j>0&&i%2){
        b(pine,0,v-.948,d/2+.301,w*.815,.125,.731);
        b(ink,0,v-.169,d/2+.646,w*.817,.076,.092,3);
        for(let k=-5;k<=5;k++)b(ink,w*.079*k,v-.556,d/2+.648,.054,.781,.077,3);
      }
    }
// 河街上排十三戶。面河的前簷在各自局部正軸，與背巷窗台分開。
    if(y===4.344&&z===34.354){
      const kind=[0,1,2,3,0,2,1,3,2,0,1,3,0][i-1];
      const frame=["#375465","#306b63","#774437","#425659"][kind];
      const tint=["#4f8492","#61968c","#b97048","#699173"][kind];
      const lace=["#f1dab2","#f5e9c8","#ede8cd","#eddfb4"][kind];
      const edge=snow?"#e6efe5":brass,front=d/2;
      const U=w*.229;
      const rect=(c,u,v,z,a,t,m=1)=>f(c,[[u-a/2,v-t/2,front+z],[u+a/2,v-t/2,front+z],[u+a/2,v+t/2,front+z],[u-a/2,v+t/2,front+z]],m);
      // 正面坡頂的透氣窗，按有無斜脊分為貼坡天窗和有雨庇的風口。
      const roof=(u,t,out=0)=>[u,h+.033+t,D-R*t/(r-.033)+out];
      function pitched(c,left,right,y0,y1,lift,m=1){
        f(c,[roof(left,y0,lift),roof(right,y0,lift),roof(right,y1,lift),roof(left,y1,lift)],m);
      }
      if(i%3===0){
        pitched(ink,-.59,.59,.21,.99,.069,3);
        pitched("#699baa",-.49,.49,.28,.909,.089,7);
        pitched(lace,-.035,.035,.26,.925,.105,3);
        pitched(edge,-.599,.599,.951,1.035,.118,3);
        for(const sign of pair)bm(frame,roof(.582*sign,.198,.084),roof(.582*sign,.98,.084),.066,.072,3);
      }else if((i+kind)%2){
        const center=roof(0,.632,.065);
        const ring=(rad,k,depth)=>[rad*cos(k*PI/6),center[1]+rad*sin(k*PI/6),center[2]+depth-rad*sin(k*PI/6)*R/(r-.033)];
        for(let k=0;k<12;k++){
          f(ink,[ring(.39,k,0),ring(.39,k+1,0),center]);
          f(k<6?lace:edge,[ring(.386,k,.019),ring(.386,k+1,.019),ring(.289,k+1,.019),ring(.289,k,.019)],3);
        }
        for(let k=-1;k<=1;k++)bm(tint,ring(.286,k,.03),ring(.286,6-k,.03),.039,.041);
      }else{
        pitched(frame,-.389,.389,.178,.921,.074);
        for(let k=0;k<4;k++){
          const t=.25+.154*k;
          pitched(lace,-.322,.322,t,t+.074,.1);
        }
        b(ink,0,h+.231,D+.054,.928,.083,.193);
        for(const s of pair)bm(lace,roof(s*.528,.838,.104),roof(0,1.116,.104),.09,.086);
      }
      // 降下外簷的小型三面窗，按同戶亮燈規則取採光。斜角窗面、下框與雨披都是有進深的面。
      function oriel(u,v,j,sign){
        const glassColor=(i+sign*2+j)%3!==1?g.dusk("#6299ad","#fed88d",26,.2):"#6d9faf";
        const line=[[-.702,.024],[-.45,.57],[.45,.57],[.702,.024]];
        const pt=(k,y,a=1,l=0)=>[u+line[k][0]*a,v+y,front+line[k][1]*a+l];
        for(let k=0;k<3;k++){
          const n=k+1;
          f(glassColor,[pt(k,-.645),pt(n,-.645),pt(n,.652),pt(k,.652)],7);
          f(snow?"#dfede4":tint,[pt(k,.647,1.17),pt(n,.647,1.17),pt(n,.958,.79),pt(k,.958,.79)],3);
          f(frame,[pt(k,-.698,1.075),pt(n,-.698,1.075),pt(n,-.887,.624),pt(k,-.887,.624)]);
          for(const [y,c,scale] of [[.215,lace,1],[.637,frame,1.17],[-.657,frame,1.075]]){
            bm(c,pt(k,y,scale),pt(n,y,scale),y===.215?.046:.092,y===.215?.053:.107);
          }
        }
        f(tint,[0,1,2,3].map(k=>pt(k,.958,.79)),3);
        f(pine,[0,1,2,3].map(k=>pt(k,-.887,.624)));
        for(let k=0;k<=3;k++)bm(frame,pt(k,-.696),pt(k,.674),.09,.098);
        b(lace,u,v,front+.579,.05,1.289,.06);
        for(const a of pair)bm(pine,[u+a*.273,v-1.099,front-.009],[u+a*.273,v-.807,front+.408],.082,.092);
      }
      function boxGarden(u,v){
        b(frame,u,v-.614,front+.327,1.183,.258,.295);
        rect(brass,u,v-.561,.48,1.124,.035,3);
        for(let k=0;k<7;k++){
          const a=u+(k-3)*.138,t=v-.489,drop=(k+i)%4===0;
          const height=drop?-.356:.15+.131*sin(i*1.71+k*5);
          const w0=drop?.123:.111,tip=[a+.09*sin(k*4),t+height,front+(drop?.521:.455)];
          f(leaf[(k+i)%3],[[a-w0,t-.012,front+.471],[a+w0,t-.012,front+.483],tip],5);
          if(!snow&&!drop&&k%2===1)rect(s.season===2?"#e68146":"#ffca67",tip[0],tip[1],.478,.09,.09,5);
        }
        if(snow)b(lace,u,v-.478,front+.302,1.192,.049,.33,2);
      }
      // 晾台兩端有回頭欄杆，斜撐落在下層樑邊，欄杆內側保留窗台。
      function gallery(v){
        const y0=v-.99;
        b(pine,0,y0,front+.365,3.459,.13,.838);
        b(snow?edge:tint,0,y0+.939,front+.731,3.439,.082,.086,3);
        rect(ink,0,y0+.214,.756,3.363,.07,3);
        for(const a of pair){
          b(frame,a*1.667,y0+.923,front+.38,.08,.094,.72,3);
          b(frame,a*1.667,y0+.488,front+.721,.097,.939,.111,3);
          bm(pine,[a*1.435,y0-.358,front+.008],[a*1.435,y0-.034,front+.61],.098,.079);
        }
        for(let k=-3;k<=3;k++){
          const x0=k*.475,base=y0+.204;
          rect(frame,x0,y0+.494,.734,.058,.857,3);
          for(const a of pair){
            const u=x0+a*.234;
            f(frame,[[x0,base,front+.723],[u,base+.34,front+.723],[u,base+.421,front+.723],[x0,base+.081,front+.723]],3);
          }
        }
      }
      function louver(u,v,a){
        b(tint,u+a*.693,v,front+.067,.279,1.323,.095);
        for(let k=-1;k<=1;k++)rect(frame,u+a*.693,v+k*.405,.121,.248,.079);
      }
      for(let j=0;j<levels;j++){
        const v=1.413+j*2.483;
        const above=j===levels-1,balcony=(kind===1&&above)||(kind===3&&j===1);
        if(balcony)gallery(v);
        for(const a of pair){
          const u=a*U;
          if(j===0&&a<0){
            // 門額可從二樓看見，深色邊框不作指路牌。
            b(frame,u,2.205,front+.196,1.411,.132,.511);
            rect(brass,u,2.161,.457,1.253,.043,3);
            b(brass,u+.353,.996,front+.193,.083,.143,.084,3);
          }else if(above&&!balcony&&((kind===0&&a>0)||(kind===2&&a<0)||(kind===3&&a<0)))oriel(u,v,j,a);
          else{
            b(frame,u,v-.694,front+.139,1.22,.088,.292);
            rect(lace,u,v+.742,.118,1.222,.098);
            if(above&&kind!==1){louver(u,v,-1);louver(u,v,1)}
            else if((j+i)%3===0)louver(u,v,a);
            if(!balcony&&((a>0&&j===0)||(a===1-2*(i%2)&&j>0)))boxGarden(u,v);
          }
        }
        if(above&&kind===1){
          // 深色折邊與黃銅點綴，單片棚面跟樓層分界錯開。
          for(let k=0;k<9;k++){
            const u=(k-4)*.389;
            f(snow?"#e1ebe4":k%2?tint:lace,[[u-.1945,v+.975,front+.025],[u+.1945,v+.975,front+.025],[u+.1945,v+.652,front+.81],[u-.1945,v+.652,front+.81]],5);
            rect(k%2?frame:lace,u,v+.586,.809,.389,.136,5);
          }
          for(const a of pair)bm(frame,[a*1.68,v+.292,front],[a*1.68,v+.652,front+.765],.061,.058,3);
        }
        if(above||j===1){
          for(const a of pair){
            const edgeX=a*(w/2+.021);
            // 側牆補一列退一階的細長窗，避開既有中央窗。
            const start=i%2?0:1.644;
            b(frame,edgeX,v,start,.082,1.365,.816);
            for(const k of pair)b(tint,edgeX+.071*a,v+k*.305,start,.078,.478,.624,7);
            b(lace,edgeX+.071*a,v-.706,start,.218,.086,.94,2);
          }
        }
      }
    }

// 背街也有工作動線。西面工房是通風窗，對岸為凸窗，山腳住家用木板小陽臺。
    // 全部沿用這幢屋的方向與樓高，不碰造景亂數。
    if(y>2.9){
      const hillside=Math.abs(S)>.9,ridge=y>7.8&&z< -29.9;
      const west=hillside&&x<0;
      const back=-d/2;
      const style=(i+(x>0?1:0)+(z>0?2:0))%3;
      const stain=west?["#29515c","#844737","#51766c"][style]:["#475565","#4b7376","#795237"][style];
      const pale=style===1?"#ded2ae":"#efdbb0";
      const trim=style===2?"#426467":pine;
      // 小扇窗面用一層色玻璃，突窗的側邊與窗台則保留進深。
      function panel(c,u,v,w,h,z,m=1){
        f(c,[[u-w/2,v-h/2,z],[u-w/2,v+h/2,z],[u+w/2,v+h/2,z],[u+w/2,v-h/2,z]],m);
      }
      for(const a of pair)b(trim,a*(w/2-.08),h*.5,back,.137,h,.146);
      for(let j=0;j<levels;j++){
        const center=1.422+2.483*j;
        const offset=style===0&&j>0?.3:0;
        const count=ridge&&!j?2:(!hillside&&j%2===1)||style===0&&j===0?1:2;
        const high=count===1?1.093:1.27;
        const span=count===1?2.293:1.027;
        for(let k=0;k<count;k++){
          const u=count===1?0:offset+(k-.5)*w*.458;
          const door=!j&&!k&&(hillside||ridge)&&count===2;
          const bay=!door&&((k+i+j)%3===1||count<2)&&hillside;
          const reach=bay?.332:.116;
          const paneZ=back-reach;
          const glassTone=(i+j+k+Math.round(x))%3?
            g.dusk(["#60989b","#577d90","#6f9494"][style],j===0?"#dfa367":"#ffd996",26,.22+.14*((j+i)%4)):"#517f8c";
          if(door){
            b(ink,u,1.115,back-.059,1.193,2.186,.148,1);
            panel(stain,u,1.107,1.016,1.985,back-.142,1);
            panel(glassTone,u,1.701,.823,.534,back-.176,7);
            for(const t of pair)panel(pale,u+t*.121,1.708,.044,.553,back-.192);
            b(cream,u,.102,back-.294,1.282,.201,.674,2);
            b(brass,u+.299,1.034,back-.173,.144,.068,.126,3);
            continue;
          }
          b(stain,u,center,back-.5*reach,span+.187,high+.206,reach+.048,1);
          panel(glassTone,u,center,span,high,paneZ-.036,7);
          b(trim,u,center-high*.5-.088,paneZ-.026,span+.431,.13,.296,1);
          b(pale,u,center+high*.5+.083,paneZ-.033,span+.343,.112,.148,2);
          for(let part=1;part<(count===1?4:2);part++){
            panel(pale,u+(part/(count===1?4:2)-.5)*span,center,.046,high,paneZ-.046);
          }
          panel(pale,u,center+.123,span,.049,paneZ-.05);
          if(west&&j===levels-1){
            for(const a of pair){
              const leafX=u+a*(span*.5+.235);
              b(stain,leafX,center,back-.116,.257,high,.168,1);
              for(let n=-2;n<=2;n++)panel(n%2?trim:ink,leafX,center+n*.218,.218,.075,back-.214);
            }
          }
          if(bay)for(const a of pair){
            bm(ink,[u+a*span*.396,center-.976,back],[u+a*span*.396,center-.702,paneZ-.075],.076,.084,3);
          }
        }
        if(!ridge&&!hillside&&j>0&&style!==2&&j===levels-1){
          b(stain,0,center-.881,back-.317,w*.803,.115,.618);
          b(ink,0,center-.17,back-.623,w*.804,.068,.094,3);
          for(let n=-4;n<=4;n++)panel(ink,n*w*.097,center-.515,.062,.693,back-.642,3);
        }
      }
      if(hillside){
        const off=style===0?0:-w*.229;
        for(const a of pair)bm(ink,[off+a*.62,1.908,back-.048],[off+a*.62,2.326,back-.802],.075,.078,3);
        for(let k=-3;k<=3;k++)bm(k%2?stain:pale,[off+k*.238,2.572,back],[off+k*.238,2.309,back-.916],.237,.076,1);
        b(pine,off,2.257,back-.908,1.729,.121,.079);
      }
      if(hillside&&style!==2){
        const end=west?-1:1;
        const pt=(t,z,raise)=>[end*L*(1-t),h+.033+(r-.033)*t+raise,z];
        const frame=[pt(.297,-.742,.042),pt(.648,-.742,.042),pt(.648,.742,.042),pt(.297,.742,.042)];
        f(g.dusk("#80b1b2","#ffcd77",26,.5),frame,7);
        for(let k=0;k<4;k++)bm(ink,frame[k],frame[(k+1)%4],.107,.116,3);
        for(const z of [-.271,.271])bm(brass,pt(.29,z,.074),pt(.657,z,.074),.065,.035,3);
      }
    }

// 山腰這十二戶背向熱鬧的堂前，最外一面有各戶出入和照料盆栽的小院。
    if(y>7.8&&z< -29.9){
      const id=(i-11)*2+(x<0?1:0),type=(id+Math.floor(id/4))%4;
      const edge=-d*.5, door=-w*.229;
      const copper=["#286965","#b56744","#408190","#92744b"][type],wood=["#79432a","#925531","#493b39","#895139"][type];
      const moss=leaf[(id+1)%3],dark="#344652";
      const paintBack=(col,u,v,depth,width,height,m=1)=>f(col,[[u-.5*width,v-.5*height,edge-depth],[u-.5*width,v+.5*height,edge-depth],[u+.5*width,v+.5*height,edge-depth],[u+.5*width,v-.5*height,edge-depth]],m);
      const arm=(a,b,r,m=1,c=wood)=>bm(c,[a[0],a[1],edge-a[2]],[b[0],b[1],edge-b[2]],r,r,m);
      function cover(u,wide,v,reach,c){
        for(const a of pair){
          const xx=u+a*wide*.419;
          arm([xx,v-.561,.079],[xx,v-.197,reach*.927],.082,1);
          arm([xx,v,.042],[xx,v-.168,reach],.108,1);
        }
        const n=wide>3?9:5;
        for(let j=0;j<n;j++){
          const start=u+wide*(j/n-.5),end=u+wide*((j+1)/n-.5);
          const tone=snow?"#e9ede1":j%2&&type!==1?"#fae4af":c;
          f(tone,[[start,v+.057,edge],[end,v+.057,edge],[end,v-.131,edge-reach-.069],[start,v-.131,edge-reach-.069]],5);
          paintBack(tone,(start+end)*.5,v-.191,reach+.071,wide/n,.124,5);
        }
        b(dark,u,v-.263,edge-reach,wide+.081,.067,.083,3);
      }
      function trough(u,v,depth,span,stages){
        const low=edge-depth;
        b(type===2?dark:"#aa6240",u,v,low,span,.266,.449,2);
        b(type===2?mint:"#ebb17a",u,v+.121,low,span+.057,.065,.48,2);
        b("#604231",u,v+.159,low,span-.12,.028,.415,2);
        for(let k=0;k<stages;k++){
          const ux=u+span*((k+.5)/stages-.5);
          const mod=sin(k*3.911+id*13),q=snow?.113:.203+.073*mod;
          const hue=snow?"#deeee4":id%3===0&&k%2?"#edaf67":moss;
          for(let j=0;j<6;j++){
            const a=j*PI/3+mod;
            const p=(len,t,sz)=>[ux+len*q*cos(a)-t*.093*sin(a),v+.168+q*sz,low+len*q*sin(a)+t*.093*cos(a)];
            f(j%2?leaf[(id+k)%3]:hue,[p(0,0,0),p(.71,1,.505),p(1.249,0,1.07+.28*mod),p(.6,-1,.41)],11);
          }
          if(!snow&&id%2){
            arm([ux,v+.167,depth+.076],[ux,v+.476+.097*mod,depth+.103],.031,5,moss);
            const col=k%3?"#f4c76f":"#cc5840";
            paintBack(col,ux,v+.476+.097*mod,depth+.11,.163,.157,11);
          }
        }
      }
      // 接雨槽在檐口下，立管止於各戶排水溝。窗扇、門扇與石踏步沿原房子的進深。
      b(dark,0,h-.117,edge-.198,w+.471,.137,.207,3);
      const pipe=-w/2+.198;
      b(copper,pipe,h*.5-.046,edge-.168,.115,h-.129,.11,3);
      for(let j=0;j<levels;j++)b(brass,pipe,.291+2.483*j,edge-.178,.19,.099,.168,3);
      for(const k of [-1,1])b(wood,door+k*.689,1.19,edge-.169,.108,2.213,.174);
      b(brass,door,1.107,edge-.21,.898,.069,.054,3);
      b(cream,door,.051,edge-.834,1.46,.101,.493,2);
      // 日用物件留在人能從門邊走到的位置，主路從檐下外側通過。
      if(type===0||type===3){
        cover(-.051,4.019,2.434,type===0?1.079:.929,copper);
      }else cover(door,1.76,2.48,type===1?.824:1.212,copper);
      if(type===0){
        // 淺雨棚和有側窗的小育苗架。
        for(const a of pair){
          const xx=1.022+a*.927;
          b(dark,xx,.872,edge-1.236,.083,1.728,.084,3);
          arm([xx,1.817,.332],[xx,1.641,1.242],.079,3,dark);
        }
        f("#88bdb5",[[.071,1.86,edge-.279],[1.971,1.86,edge-.279],[1.971,1.677,edge-1.281],[.071,1.677,edge-1.281]],7);
        for(const t of [.257,1.052]){
          b(wood,1.023,t,edge-.795,1.968,.095,.954);
          trough(1.023,t+.173,.901,1.599,4);
        }
      }else if(type===1){
        // 斜格攀架，葉群順著木條生長，冬天只留較低的綠葉。
        for(let j=-1;j<=1;j++){
          arm([1+j*.868,.072,1.287],[1+j*.868,2.357,1.287],.092);
          arm([1+j*.868,2.24,.176],[1+j*.868,2.357,1.287],.087);
        }
        for(let j=0;j<3;j++){
          const hi=.573+.547*j;
          b(wood,1,hi,edge-1.283,1.892,.061,.079);
          for(let a=0;a<2;a++){
            const k=-.741+a*.867;
            arm([1+k,hi,1.287],[1+k+.664,hi+.529,1.287],.079);
            if(snow||j===2&&a)continue;
            for(let n=0;n<4;n++){
              const uu=1+k+.165*n,v=hi+.11*(n+1);
              f(n%2?moss:leaf[0],[[uu-.195,v,edge-1.356],[uu,v+.152,edge-1.427],[uu+.152,v+.069,edge-1.357],[uu-.032,v-.131,edge-1.389]],11);
            }
          }
        }
        trough(1,.133,1.391,2.062,5);
      }else if(type===2){
        // 雙葉窗，外面有窄條案及一疊待烘的板料。
        for(const a of pair){
          b(copper,1.073+a*.772,1.453,edge-.117,.348,1.286,.131);
          for(const t of [.462,1.027])b(pine,1.073+a*.796,.408,edge-t,.132,.816,.152);
        }
        b(wood,1.073,.827,edge-.785,1.989,.094,.766);
        for(let a=0;a<3;a++)b(a%2?"#aa6c48":"#d69653",1.073-.084*a,.934+a*.124,edge-.817,1.334,.119,.477);
        trough(1.417,.133,1.68,1.262,3);
      }else{
        // 乾燥棚附半高花牆，欄杆分開檐廊與街地。
        b("#c4a374",1,.333,edge-1.271,2.352,.667,.26,2);
        trough(1,.796,1.274,2.391,6);
        for(const a of pair)b(copper,1+.989*a,1.158,edge-.884,.114,2.322,.122);
      }
      if(levels>1){
        const top=1.422+2.483*(levels-1);
        if(type===1||type===3){
          cover(0,3.892,top+.923,.873,copper);
          b(wood,0,top-.912,edge-.498,3.813,.172,.99);
          b(dark,0,top-.108,edge-.913,3.834,.073,.099,3);
          for(const k of pair){
            b(dark,k*1.836,top-.086,edge-.495,.097,.099,.936,3);
            arm([k*1.502,top-1.426,.087],[k*1.502,top-.975,.938],.123);
          }
          for(let k=-6;k<=6;k++)b(k%3?dark:copper,.301*k,top-.509,edge-.916,.064,.793,.088,3);
          if(type===3){
            for(const u of [-1.197,-.122])arm([u,top-.466,.914],[u,top-.466,1.29],.091,3,dark);
            trough(-.634,top-.339,1.091,1.58,4);
          }
        }else{
          for(const a of pair){
            if(levels===2)b(copper,1.43*a,top,edge-.116,.467,1.21,.131);
            else b(copper,1.822*a,top,edge-.114,.303,1.231,.136);
          }
          for(const a of pair)arm([a*.774,top-1.065,.028],[a*.774,top-1.065,.532],.104,3,dark);
          trough(0,top-.916,.314,2.691,5);
        }
      }
      if((id+1)%3!==0){
        // 屋坡天窗和防雨泛水，尺寸沿實際簷線放，避免穿進兩坡交線。
        const side=id%2?1:-1;
        const pt=(t,v,elev)=>[side*L*(1-t),h+.033+(r-.033)*t+elev,v];
        const q=[pt(.218,-.971,.05),pt(.713,-.971,.05),pt(.713,.212,.05),pt(.218,.212,.05)];
        f(g.dusk("#6fa6a3","#f5c179",26,.296+.14*(id%4)),q,7);
        for(let k=0;k<4;k++)bm(dark,q[k],q[(k+1)%4],.13,.123,3);
        bm(brass,pt(.218,-.38,.096),pt(.713,-.38,.096),.086,.077,3);
      }
    }

    if(rich){
      const a=w*.236;
      for(const s of pair)bm(pine,[a+s*.596,1.928,d/2],[a+s*.596,2.233,d/2+.779],.077);
      for(let k=-4;k<=4;k++)bm(k%2?cream:e,[a+.195*k,2.479,d/2],[a+.195*k,2.303,d/2+.852],.196,.074,0);
    }
  }
  // 南岸兩級街坊，沿水位變化露出舊樁、石腳與分段駁岸。
  box("#7c9880",0,.051,34.29,80,1.293,24.023,5);
  box("#a59680",0,.718,24.095,73,.142,3.872,2);
  for(let j=-10;j<=10;j++){
    const x=j*3.269;
    box(j%2?"#a28d76":"#998f83",x,-.124,22.317,3.256,1.789,.493,2);
    box(cream,x,.778,22.295,3.267,.153,.682,2);
    box(ink,x,.991,22.035,.25,.673,.248,3);
    box(cream,x,1.319,22.035,.337,.123,.34,2);
    if(j%2===0){
      tube(ink,[x,1.323,22.035],[x,2.979,22.035],.043,.038,7,3);
      box("#ffda8c",x,3.129,22.035,.225,.333,.225,4);
      tube(ink,[x,3.285,22.035],[x,3.475,22.035],.252,.066,6,3);
    }
    if(j<10)beam(mint,[x,1.183,22.035],[x+3.269,1.183,22.035],.07);
  }
  // 玻璃廊對準棧橋。以銅綠歇山和開放柱廊區分後排住家，兩端進貨口在同一條岸路。
  function quayHall(){
    const x=7.596,z=24.189;
    const pane=g.dusk("#81c1ca","#ffdc8e",26),brown="#905631",ivory="#f3daa7";
    const arch=(u,y,d,r,c=ivory)=>{
      const p=(t,q)=>[u+q*cos(t),y+q*sin(t),d];
      for(let j=0;j<18;j++){
        const a=PI*j/18,b=PI*(j+1)/18;
        face(j===8||j===9?"#c68d56":c,[p(a,r),p(b-.009,r),p(b-.009,r+.165),p(a,r+.165)],2);
        beam(teal,p(a,r-.026),p(b,r-.026),.048,.084,3);
      }
      box(brass,u,y+r+.052,d-.018,.183,.28,.117,3);
    };
    box("#bb8d68",x,1.883,26.795,9.825,2.372,4.80,2);
    box(ivory,x,3.552,26.271,10.011,.276,5.148,2);
    box(teal,x,3.759,26.251,10.102,.149,5.213,3);
    for(const side of pair){
      // 二樓畫窗的背板，裝卸廊柱後保留陰影。
      box(ink,x+side*4.89,4.613,26.497,.187,1.686,4.861,3);
      for(let j=0;j<5;j++){
        box(pane,x+side*4.992,4.57,24.695+j*.82,.052,1.406,.759,7);
        box(cream,x+side*5.025,4.56,24.698+j*.82,.042,.049,.766,3);
      }
      if(side<0)for(const k of [-1,1]){
        const t=(a,u)=>[x+5.206*u,5.211+1.815*a,26.33+3.162*k*(1-.71*a)];
        for(let j=-15;j<15;j++)face(j%3?"#337879":"#438689",[t(0,j/15),t(0,(j+1)/15),t(1,(j+1)/15),t(1,j/15)],25);
        if(side<0){
          beam(ink,t(0,-1),t(0,1),.234,.197,3);
          beam(brass,t(.066,-1),t(.066,1),.078,.102,3);
          for(let j=-1;j<=1;j++)beam(teal,t(0,j),t(1,j),.123,.158,3);
        }
      }
      face(ivory,[[x+side*5.034,5.204,23.251],[x+side*5.034,7.012,25.518],
        [x+side*5.034,7.012,27.154],[x+side*5.034,5.204,29.397]],2);
    }
    box(teal,x,6.972,26.339,10.423,.174,2.005,3);
    box(ink,x,4.494,24.26,9.722,1.492,.137,3);
    for(let i=-9;i<=9;i++){
      const u=x+i*.499;
      const transom=i%3===0?"#53848f":
        i<-6?g.dusk("#79a9ae","#f5be75",26,.64):
        i<-3?g.dusk("#5998a2","#b67646",26,.41):
        i<2?g.dusk("#8cb7ac","#f5cb88",26,.26):
        i<6?g.dusk("#76aeb2","#edb868",26,.31):
        g.dusk("#4d8397","#345266",7,.53);
      box(transom,u,4.534,24.133,.456,1.339,.097,7);
      box(cream,u,4.839,24.061,.467,.052,.053,3);
      if(i%3===0){
        box(ivory,u,4.52,24.028,.082,1.407,.109,2);
        box(brass,u,3.916,24.026,.136,.141,.182,3);
      }
    }
    for(let i=0;i<6;i++){
      const u=x+(i-2.5)*1.901;
      box("#cba686",u,1.724,z-.19,.283,1.88,.432,2);
      for(const y of [.914,1.2,2.498]){
        box(ivory,u,y,z-.19,.437,.203,.523,2);
        box(brass,u,y+.097,z-.197,.479,.044,.559,3);
      }
      if(i===5)continue;
      const v=u+.951;
      arch(v,2.42,z-.436,.781);
      box(ink,v,2.038,z+.153,1.571,2.377,.111,3);
      for(const a of pair){
        box(i===2?g.dusk("#46828c","#f4b963",26):i===3?pane:i===1?g.dusk("#5f98a4","#c47c44",26,.58):"#416b78",v+a*.358,2.088,z+.073,.632,2.017,.067,7);
        box(cream,v+a*.354,2.38,z+.017,.661,.051,.071);
        box(brown,v+a*.361,1.123,z-.05,.658,.566,.104,1);
        box(teal,v+a*.653,2.551,z-.417,.114,1.942,.093,3);
      }

      lantern(v,2.778,z-.484,3.315);
    }
    fitRiverGallery(g,s.season,x,z);
    // 朝向棧橋的簷亭，共用採光院的雙葉圖記。銅瓦收分，底圈逐柱投影。
    const y=6.68;
    tube(ink,[x,6.226,26.127],[x,y,26.127],1.52,1.404,12,3);
    for(let j=0;j<12;j++){
      const p=(a,r,h)=>[x+r*cos(a*PI/6),h,26.127+r*sin(a*PI/6)];
      beam(cream,p(j,1.227,y),p(j,1.227,y+1.86),.119,.121,2);
      beam(brass,p(j,1.302,y+.26),p(j+1,1.302,y+.26),.112,.097,3);
      beam(teal,p(j,1.735,y+1.719),p(j,1.21,y+2.811),.091,.117,3);
      beam(teal,p(j,1.21,y+2.811),p(j,.104,y+3.71),.095,.083,3);
    }
    tube(pane,[x,y,26.127],[x,y+1.842,26.127],1.179,1.179,12,7);
    tube(brass,[x,y+1.702,26.127],[x,y+1.798,26.127],1.717,1.714,12,3);
    tube(mint,[x,y+1.794,26.127],[x,y+2.775,26.127],1.665,1.213,12,3);
    tube(teal,[x,y+2.774,26.127],[x,y+3.729,26.127],1.213,.071,12,3);
    tube(brass,[x,y+3.679,26.127],[x,y+4.781,26.127],.062,.041,7,3);
    ball(brass,x,y+3.86,26.127,.182,.189,.182,3);
    for(let j=0;j<6;j++){
      const flag=(k,h)=>[x+k*.233,y+4.693-.31*h+.106*sin(k*.81),26.127+.094*sin(k*.95)];
      face(j%2?ivory:"#df7544",[flag(j,0),flag(j+1,0),flag(j+1,1),flag(j,1)],12);
    }
    tube(ink,[x,4.451,23.684],[x,4.451,23.807],1.076,1.073,40,3);
    tube(brass,[x,4.451,23.605],[x,4.451,23.694],1.012,1.027,40,3);
    tube(teal,[x,4.451,23.576],[x,4.451,23.615],.932,.938,40,3);
    // 在朝南視線前一層，底座背鉚。避免與原岸牆共面。
    leafMark(x,4.515,23.482,.938);
    for(let k=-5;k<=5;k++){
      const u=x+k*.987;
      for(let j=0;j<3;j++)box((j+k)%2?"#907864":"#a48d78",u+.232*(j%2),.602-j*.339,22.018,.977,.332,.104,2);
      if(k%2===0){
        box(ink,u,.138,21.885,.193,1.234,.22,3);
        for(let j=0;j<3;j++)box(brass,u,.598-j*.416,21.876,.209,.044,.271,3);
      }
    }
  }
  quayHall();
  for(let j=-6;j<=6;j++){
    const x=5.234*j;
    if(j!==5&&j!==-5){
      const row=27.05+rand()*.745;
      if(j!==1&&j!==2)house(x,.728,row,4.586,4.596,1+(j+6)%3,j+12,PI,Math.abs(j)<5);
    }
    if(j%3!==0&&j!==2)grove(x-2.059,.795,23.302,.85+rand()*.615,(j+8)%4);
    box("#889984",x,1.571,34.981,5.235,5.426,8.794,2);
    box("#abb787",x,4.292,34.981,5.236,.172,8.91,5);
    house(x-.4,4.344,34.354,4.02,5.423,2+(j+9)%2,j+7,PI);
    grove(x+1.96,4.37,31.611,1.08+rand()*.881,(j+8)%3);
  }
  for(const a of pair){
    // 兩側高街有面河的院落，退後一列留空，讓塔、風磨與貨梯讀成不同的方向。
    for(let j=0;j<6;j++){
      const z=6.618-j*5.377;
      const x=a*(a<0?27.475:32.371);
      box("#a79b81",x,1.035,z,6.474,3.878,5.381,2);
      box("#e5d2aa",x,3.011,z,6.581,.173,5.388,2);
      house(x,3.089,z,4.487,4.377,1+(j+5)%3,8+j,-a*PI/2);
      if(j===0||j===3)grove(x-2.42*a,3.1,z+2.49,1.349,j);
    }
    for(let j=0;j<6;j++){
      const x=a*(2.611+5.49*j);

      house(x,7.859,-30.596,4.635,4.412,1+(j+1)%3,11+j);
    }
  }
// 攀上最北端的坡頂。十二戶共享一道地台，北邊留通行帶，南邊為看向河道的窄欄。
  {
    const y=7.853,stone=snow?"#d7dfd2":"#d5bf99",cap=snow?"#eff4ef":"#f4dfb8";
    const ash="#866955",rail="#305857",verdigris="#427f76",block="#738880",soil="#725546";
    const rect=(col,x,t,z,w,h,d,m=2)=>box(col,x,t+y,z,w,h,d,m);
    const shaft=(col,x,t,z,a,b,c,r,m=1)=>beam(col,[x,t+y,z],[a,b+y,c],r,r,m);
    const tile=(c,x,t,z,w,d,m=2)=>face(c,[[x-w/2,t+y,z-d/2],[x-w/2,t+y,z+d/2],[x+w/2,t+y,z+d/2],[x+w/2,t+y,z-d/2]],m);
    box("#758c82",0,3.18,-32.018,65.531,9.182,11.213,2);
    box(snow?"#c5d2c3":"#a5ad84",0,7.713,-32.018,65.641,.28,11.35,5);
    // 低坡的石牆與上緣交代出高差。側面有伸出牆面的托石，頂部收成有蓋的矮欄。
    for(const side of pair){
      const z=side>0?-26.492:-37.517;
      rect(ash,0,-.257,z-side*.043,65.524,.578,.368);
      rect(stone,0,-.159,z,65.621,.144,.542);
      rect(block,0,.114,z,65.488,.27,.264);
      rect(cap,0,.283,z,65.598,.105,.317);
      rect(rail,0,.884,z,65.793,.092,.114,3);
      rect(rail,0,.481,z,65.675,.078,.085,3);
      for(let k=-12;k<=12;k++){
        const x=k*2.724;
        rect(k%2?rail:stone,x,.649,z,k%2?.147:.268,.847,k%2?.136:.285,k%2?3:2);
        if(!(k%2)){
          rect(cap,x,1.089,z,.379,.115,.376);
          rect(block,x,-4.558,z+.006*side,.549,8.905,.452);
          for(const t of [-1.282,-5.716])rect(stone,x,t,z+.105*side,.791,.256,.531);
          if(k%6===0&&Math.abs(k)!==12){
            rect(rail,x,1.602,z,.125,1.008,.128,3);
            rect(brass,x,2.003,z,.38,.125,.382,3);
            rect(g.dusk("#ffe2a4","#ffca6b",4,.125),x,2.249,z,.265,.398,.264,7);
            rect(rail,x,2.489,z,.465,.105,.45,3);
            rect(brass,x,2.586,z,.151,.154,.157,3);
          }
        }
        if(k===12)continue;
        for(let n=1;n<5;n++)rect(rail,x+n*.5448,.667,z,.066,.439,.063,3);
      }
    }
    for(const a of pair){
      const edge=a*32.688;
      rect(stone,edge,.188,-32,.238,.414,11.044);
      for(let k=0;k<4;k++)rect(rail,edge,.678,-36.24+k*2.806,.131,.653,.152,3);
      rect(rail,edge,.965,-32,.097,.112,11,3);
    }
    // 兩道石路，中間各留窄縫分材。近側一道接門廊，另一道通到後院花架。
    for(const [z,d]of [[-27.351,1.077],[-36.194,1.834]]){
      rect(snow?"#b9c9c5":"#877d70",0,.005,z,65.05,.037,d);
      for(let j=0;j<3;j++){
        const size=d/3,ct=z+(1-j)*size;
        const n=j===1?46:47,w=64.992/n;
        for(let k=0;k<n;k++){
          const idx=(k+11*j)%7;
          tile(snow?(idx%3?"#d7e2db":"#bbc4bf"):idx%4===0?"#be9574":idx===3?"#efd3a5":stone,(k+.5)*w-32.496,.0263,ct,w-.032,size-.021);
        }
      }
      for(const a of pair){
        rect(cap,0,.034,z+a*(d*.5+.037),65.096,.078,.108);
        rect(verdigris,0,.013,z+a*(d*.5+.142),65.118,.041,.079,3);
      }
    }
    // 每扇後門各自走到主巷。地坪留出同一條排水縫，牆邊的卵石地不貼進門縫。
    for(const a of pair)for(let j=0;j<6;j++){
      const center=a*(2.611+j*5.49),door=center-1.061,k=j+(a<0?3:0);
      rect("#9a8b74",center,.003,-33.982,4.651,.027,2.307);
      for(let b=0;b<3;b++)rect(b===1?"#c6a280":stone,door,.017,-34.011-b*.429,1.123,.046,.402);
      for(let b=0;b<4;b++)rect(block,door-.408+.272*b,.064,-35.177,.198,.091,.356);
      // 隔戶的小田，架高土壤，著花只留在嫩梢。與前街不同的顏色跟著季節走。
      const x=center+1.155;
      rect("#967054",x,.154,-34.931,1.983,.294,.406);
      rect(soil,x,.31,-34.931,1.892,.034,.347);
      for(let n=0;n<5;n++){
        const u=x+.365*(n-2),t=.534+.133*sin(n*2.129+k);
        for(const r of pair){
          const l=u+.16*r;
          face(leaf[(k+n+3)%3],[[u,y+.298,-34.902],[l,y+t,-35.077],[l+r*.076,y+t+.113,-34.943],[u+.032*r,y+t,-34.754]],11);
        }
        if(k%2&&n%2===0)rect(snow?"#f3f2e9":k%3?"#fcc258":"#f39873",u,t+.039,-34.944,.193,.155,.18,11);
      }
      // 隔戶排水暗溝蓋住檐管的出口。
      rect(block,center-2.094,.039,-34.02,.244,.061,2.114);
      for(let t=0;t<8;t++)rect("#bcc4a7",center-2.094,.073,-33.115-t*.243,.24,.038,.091);
    }
  }

// 台地後側。拱腳各有一圈防水護腳，水順銅槽到苗圃。只在遠景用到，沿用原臺地與橋墩橫座標。
  {
    const granite="#617672",rock="#9e9b7a",sand=snow?"#dbe6e4":"#e0c789";
    const soil="#5b5541",dark="#344f4e",blue="#267372";
    const steps=Array.from({length:11},(_,i)=>arcPoint(28+i));
    const pavement=(color,a,b,c,d,m=2)=>face(color,[a,b,c,d],m);
    const band=(u,v,w,t,h,y)=>pavement(t,[u[0],y,u[1]+w],[v[0],y,v[1]+w],
       [v[0],y,v[1]+h],[u[0],y,u[1]+h],w>1?13:2);
    const stem=(a,b,color,width=.14,m=3)=>beam(color,a,b,width,width,m);
    const leafset=[["#47684a","#859f59","#ffc387"],["#2a6557","#8cb84e","#f5de77"],["#924739","#b16a32","#f7ae48"],["#486861","#79a294","#dae4d7"]][s.season];
    // 將苗排在箱裡，從俯瞰能看見各畦的輪作方向和整排小籬。
    const plot=(x,z,w,d,k)=>{
      box(granite,x,-.033,z,w,.445,d,2);
      box(soil,x,.211,z,w-.125,.057,d-.12,5);
      for(const side of pair)box(side===1?sand:rock,x,.244,z+side*(d*.5-.047),w,.095,.089,2);
      for(let j=0;j<4;j++){
        const col=leafset[(k+j)%3?1:0],t=z+(j-1.5)*(d-.19)/4;
        const run=(w-.41)*.5,ht=.49+.154*sin(k*2.576+j*.52),r=(d-.227)*.106;
        const point=(u,v,h)=>[x+run*u,h,t+v*r];
        for(const side of pair){
          const edge=u=>point(u,side,.244);
          for(let i=0;i<4;i++){
            const u=i*.5-1;
            const high=x=>point(x,0,ht+.09*sin(x*5.787+j*3.196));
            pavement(snow&&side>0?"#cbdad3":side>0?leafset[0]:col,edge(u),edge(u+.5),high(u+.5),high(u),27);
            if(!snow&&(i+k)%3===0){
              const base=point(u+.216,0,ht+.033);
              face(leafset[2],[base,point(u+.114,.529*side,ht+.207),point(u+.355,side*.97,ht+.126)],11);
            }
          }
          face(leafset[0],[point(side,-1,.244),point(side,1,.244),point(side,0,ht+.09*sin(side*5.787+j*3.196))],27);
        }
      }
    };
    const grades=steps.slice(1).map(([x,z],i)=>Math.abs((z-steps[i][1])/(x-steps[i][0])));
    // 以每座方礎前後兩跨較斜的那一邊決定退縮，保留兩跨共用同一斷面。
    const inside=steps.map((_,j)=>1.105+.978*Math.max(grades[j-1]||0,grades[j]||0));
    for(let j=0;j<10;j++){
      const u=steps[j],v=steps[j+1],dx=v[0]-u[0],dz=v[1]-u[1];
      const at=(t,y,off=0)=>[u[0]+t*dx,y,u[1]+t*dz+off];
      const rear=-37.906;
      // 近城保留步道，沿水溝一側為細料，橋座外為山腳草地。
      pavement(snow?"#bdcec6":j%3===2?"#65845e":"#70855d",at(0,-.218,-2.04),at(1,-.218,-2.04),
        [v[0],-.218,rear],[u[0],-.218,rear],5);
      band(u,v,-.752,granite,.828,-.188);
      band(u,v,.919,rock,1.887,-.161);
      band(u,v,1.049,sand,1.604,-.124);
      for(let i=0;i<12;i++){
        const a=i/12+.003,b=(i+1)/12-.003;
        pavement(i%3===2?"#c3ae83":"#cdb688",at(a,-.096,1.156),at(b,-.096,1.156),at(b,-.096,1.723),at(a,-.096,1.723),13);
      }
      // 三面石沿，近山細渠經過每一墩北面。柱心留白，實體不能穿過橋墩。
      const edge=(t,h,m)=>at(t,h,-(m<1.3?inside[j+t]+m-1.03:m));
      for(const a of [1.03,1.826]){
        const corner=h=>[edge(0,h,a),edge(1,h,a)];
        pavement(granite,...corner(-.22),...corner(.177).reverse());
        const b=a+(a>1.3?.128:-.128);
        pavement(sand,...corner(.178),edge(1,.178,b),edge(0,.178,b));
        pavement(rock,edge(0,-.202,b),edge(1,-.202,b),edge(1,.177,b),edge(0,.177,b));
      }
      pavement("#41898a",edge(0,.043,1.029),edge(1,.043,1.029),edge(1,.043,1.828),edge(0,.043,1.828),8);
      if(j===4||j===5){
        for(const d of pair){
          stem(at(.5-.113,-.041,.314*d),at(.5+.113,-.041,.314*d),rock,.17,2);
        }
        for(let i=0;i<8;i++){
          const t=.487+.021*(i-3.5);
          stem(at(t,.271,-2.007),at(t,.271,.966),i%3===1?"#a87349":"#89513a",.113,1);
        }
        for(const t of [.382,.591])stem(at(t,.207,-2.035),at(t,.207,1.123),dark,.167,1);
      }
      for(let n=0;n<2;n++){
        const q=n===0?.247:.762;
        const [x,,z]=at(q,0,0);
        const maxZ=Math.max(z-dz*.186,z+dz*.186)+2.002;
        if(rear-maxZ>.966)plot(x,(maxZ+rear)*.5,dx*.356,(rear-maxZ)*.869,j+n);
        // 橋墩間沿著石路種植，從檯面往外看可分辨樹間缺口。
        if(j!==4&&j!==5){
          const z1=z+.039;
          copse(x,-.191,z1,.735+.414*(1+sin(3.517*j+4.418*n)),j*2+n);
        }
      }
      if(j<3||j>6){
        const [x,,z]=at(.497,0,0);
        const maxZ=z+2.256;
        const pos=(rear+maxZ)*.5;
        const tiles=1+Math.floor((rear-maxZ)*1.72);
        for(let t=0;t<tiles;t++){
          const v=rear-.252-(rear-maxZ-.211)*t/tiles;
          box(t%2?rock:sand,x,-.114,v,1.022,.221,.373,2);
        }
        for(const a of pair)stem([x+a*.466,-.006,maxZ],[x+a*.466,-.006,rear-.04],dark,.077);
        box(blue,x,.445,pos,.41,1.061,.384,3);
        box(brass,x,.846,pos,.484,.176,.412,3);
        stem([x-.177,.924,pos],[x-.177,.924,maxZ-.25],blue,.157,3);
      }
    }
    for(let j=0;j<=10;j++){
      const [x,z]=steps[j];
      box(dark,x,-.068,z,1.674,.559,1.631,2);
      box(rock,x,.235,z,1.772,.198,1.778,2);
      box(sand,x,.439,z,1.509,.226,1.497,2);
      box(blue,x,.578,z,1.422,.092,1.434,3);
      box(granite,x,1.822,z,1.332,.155,1.432,2);
      if(j%2===1){
        const arm=[x,2.433,z+.865];
        stem([x,2.443,z+.641],arm,ink,.10);
        box(brass,x,2.456,z+.961,.395,.126,.398,3);
        box(g.dusk("#f6e8a3","#ffc275",4,.13),x,2.206,z+.961,.275,.386,.274,7);
        box(blue,x,1.967,z+.961,.346,.108,.348,3);
      }
    }
  }

  // 北巷盡頭是一座照料幼苗的採光院。中間直下四段石階，兩邊坡腳形成可轉身的前庭。
  for(const a of pair){
    box("#9e9982",a*7.441,.214,-14.112,10.653,.566,2.427,2);
    box("#7ca479",a*7.441,.536,-14.112,10.686,.171,2.509,5);
    for(let j=0;j<4;j++)grove(a*(j===3?12.172:2.913+2.025*j),.611,-14.627+rand()*.81,.78+rand()*.454,j,j===0);
    beam(cream,[a*2.19,.694,-12.888],[a*12.77,.694,-12.888],.183,.193,2);
    beam(cream,[a*2.19,.694,-12.888],[a*2.19,.694,-15.394],.18,.195,2);
  }
  for(let j=0;j<5;j++){
    const z=-12.838-j*.382;
    box(j%2?"#d5c6a2":"#dfceb8",0,.013+j*.069,z,4.182,.241+.138*j,.387,2);
    box(ink,0,.128+j*.138,z+.184,4.178,.032,.049,3);
  }
  box("#c4b498",0,.221,-16.503,5.962,.932,3.843,2);
  // 兩扇玻璃移門收到柱後。門中、案邊、盡頭各留一層可看的景物，
  // 軸線穿過通風口，對準後面台地上的雙坡花圃和水箱。
  const greenGlass=g.dusk("#65a9ab","#ffcd83",26);
  const ribs=[-15.16,-16.714,-18.27];
  // 兩片矮門沿銅軌橫移，左右收進固定的玻璃側片前。門扇、影子和鏡像共用同一位移。
  for(const h of [.705,.781])box(h<.75?teal:brass,0,h,-14.808,5.296,.039,.123,3);
  for(const a of pair)box(brass,a*2.62,.796,-14.808,.085,.122,.135,3);
  function leafMark(x,y,z,r){
    for(const sign of pair){
      const p=[x,y-r*.68,z],q=[x+sign*r*.82,y+r*.52,z-.011];
      const mid=[x+sign*r*.414,y+r*.067,z+.08*r];
      face("#90c49a",[p,[x+sign*r*.098,y+r*.369,z],q,mid],3);
      face(mint,[p,[x+sign*r*.766,y-r*.176,z],q,mid],3);
      beam(brass,p,q,.042*r,.048*r,3);
    }
  }
  for(const z of ribs){
    for(const a of pair){
      const x=2.226*a;
      box(ink,x,2.442,z,.132,3.561,.144,3);
      for(const h of [.776,1.13,3.876,4.191])box(brass,x,h,z,.181,.065,.191,3);
      beam(teal,[x,4.196,z],[0,5.594,z],.156,.15,3);
      beam(ink,[x,3.344,z],[x*.607,4.116,z],.104,.105,3);
      beam(brass,[x*.65,4.147,z],[x*.48,4.857,z],.057,.062,3);
      if(z===ribs[0]){
        // 疊合在邊框內的門片、收折扣和下導軌。
        box(teal,a*1.425,2.401,z,.091,3.461,.124,3);
        for(const h of [.768,1.442,2.296,3.16,4.118])box(cream,a*1.826,h,z,.797,.061,.146);
        for(let j=0;j<4;j++)box(greenGlass,a*1.826,1.11+j*.853,z-.013,.716,.799,.057,7);
        box(brass,a*1.388,2.061,z+.096,.061,.333,.059,3);
        box(teal,a*1.837,.712,z,.923,.037,.28,3);
        lantern(a*1.632,3.244,z+.182,4.193);
      }
    }
    box(teal,0,4.179,z,4.881,.121,.162,3);
    tube(brass,[0,4.15,z],[0,5.585,z],.058,.065,7,3);
  }
  for(const a of pair){
    for(let k=0;k<4;k++){
      const z=-14.984-k*.913;
      face("#67a5a1",[[a*2.487,4.07,z],[0,5.59,z],[0,5.59,z-.908],[a*2.487,4.07,z-.908]],7);
      beam(ink,[a*2.476,4.151,z],[0,5.659,z],.071,.079,3);
    }
    for(const x of [.76,1.48,2.34])beam(cream,[a*x,5.607-x*.614,-14.98],[a*x,5.607-x*.614,-18.654],.058,.058);
    box(teal,a*2.442,4.061,-16.69,.181,.153,3.721,3);
    for(const z of [-15.421,-16.814,-18.062]){
      box(ink,1.682*a,1.057,z,.777,.73,.092,3);
      box(brass,1.682*a,1.215,z,.833,.064,.119,3);
    }
    for(const n of [0,1,2])box(n%2?"#b37644":"#bd8149",a*(1.399+n*.291),1.471,-16.806,.277,.103,2.992,1);
    // 竹筐內各一列育苗盆。葉片隨原有風場動，中心主芽逐盆增高。
    for(let j=0;j<6;j++){
      const x=a*(1.601+(j%2)*.219),z=-15.625-.456*j,h=.223+.047*j;
      tube("#905033",[x,1.517,z],[x,1.756,z],.102,.149,10,2);
      tube("#db9061",[x,1.727,z],[x,1.779,z],.162,.165,10,2);
      tube("#59321f",[x,1.779,z],[x,1.785,z],.142,.142,10);
      const green=s.season===2?"#ac7540":"#568659";
      for(let k=0;k<7;k++){
        const t=j+k*2.403,r=.115+.071*sin(k+j);
        const p=[x,1.787,z],m=[x+.48*r*cos(t),1.882+h*.352,z+.48*r*sin(t)];
        const tip=[x+r*cos(t),1.784+h*(k+4)/10,z+r*sin(t)];
        for(const side of pair)face(side>0?green:"#9fbf73",[p,[m[0]+side*.06*sin(t),m[1]-.038,m[2]-side*.061*cos(t)],tip,m],11);
      }
      if(j%2===1){
        beam(pine,[x+.071,1.778,z],[x+.135,2.165,z],.021);
        box(cream,x+.146,2.139,z,.161,.084,.018);
        box(teal,x+.131,2.143,z+.014,.094,.016,.014);
      }
    }
    box(teal,a*2.158,2.234,-16.728,.077,.063,3.19,3);
    box(pine,a*1.223,.949,-18.333,.09,.536,.097,1);
    beam(mint,[a*1.217,2.936,-18.318],[a*2.176,4.127,-18.318],.064,.064,3);
    for(const z of [-16.176,-17.64]){
      const stem=[a*1.725,2.753,z];
      for(const t of pair)beam(pine,[a*1.724+t*.211,2.792,z],[a*1.724,4.386,z],.016);
      tube("#bb663e",stem,[a*1.725,2.921,z],.14,.247,11,2);
      for(let j=0;j<10;j++){
        const t=j*2.41,x=a*1.725+cos(t)*.226,v=z+sin(t)*.222;
        beam("#568b62",[a*1.725,2.935,z],[x,3.016,v],.027,.04,11);
        for(let k=0;k<2+j%4;k++)ball(k%2?"#71964c":"#699e76",x+.021*sin(k*3.),2.986-k*.089,v,.064,.091,.058,11);
      }
    }
  }
  for(let i=-3;i<=3;i++)for(let j=0;j<7;j++){
    box((i+j)%2?"#e2c89e":"#e9d1a8",i*.374,.679,-14.851-j*.532,.365,.022,.526,2);
  }
  // 靠台地的一端是育苗院眺臺，實體低欄與止步位置對齊。
  for(const y of [.826,1.137,1.523])box(y>1.4?pine:teal,0,y,-18.333,4.457,.062,.093,3);
  for(let i=-7;i<=7;i++)box(ink,i*.294,1.122,-18.332,.039,.811,.039,3);
  box(teal,0,3.907,-18.295,2.35,.142,.158,3);
  tube(brass,[0,3.685,-18.283],[0,3.914,-18.283],.034,.052,8,3);
  lantern(0,3.551,-18.282,3.878);
  Waymarks.plaque(g,10,0,3.966,-14.98,1.316,.366);
  leafMark(0,4.687,-14.996,.475);
  // 沿眺臺往內看，水從高桶經閥門落入葉形紋洗槽，兩側的分水管接回苗床。
  const copper="#b86d47",patina="#478d87";
  function conduit(points,r=.063,color=copper){
    for(let n=1;n<points.length;n++){
      const p=points[n-1],q=points[n];
      tube(color,p,q,r,r,9,3);
      if(n>1)ball(brass,...p,r*1.28,r*1.28,r*1.28,3);
    }
  }
  conduit([[0,4.51,-23.66],[0,4.075,-23.66],[0,4.075,-22.802],[0,3.68,-22.802],[0,3.68,-22.438],[0,3.496,-22.438]],.099);
  for(const [y,z,r] of [[4.257,-23.66,.17],[3.886,-22.802,.138],[3.544,-22.438,.127]]){
    tube(brass,[0,y-.043,z],[0,y+.043,z],r,r,12,3);
  }
  for(const a of pair){
    const x=a*1.244;
    box(ink,x,2.616,-23.86,.281,2.946,.183,3);
    box(cream,x,2.748,-23.747,.192,2.412,.037,2);
    box("#419eb3",x,2.373,-23.706,.176,1.651,.048,6);
    for(let j=0;j<15;j++){
      const w=j%5===0?.138:.067;
      box(j>10?teal:cream,x+a*(.095-w*.5),1.692+.151*j,-23.665,w,.024,.026,3);
    }
    conduit([[x,3.99,-23.849],[x,4.219,-23.849],[x,4.219,-23.51],[x,4.426,-23.51]],.058);
    conduit([[x,1.692,-23.849],[x,1.378,-23.849],[x,1.378,-22.961],[a*.674,1.378,-22.961]],.06,patina);
    conduit([[a*.699,1.443,-22.653],[a*1.19,1.443,-22.653],[a*1.19,1.443,-22.001],[a*1.19,1.346,-22.001]],.055);
    for(const y of [1.546,3.968])box(brass,x,y,-23.798,.342,.075,.315,3);
    for(let j=0;j<4;j++){
      const y=1.709+j*.622;
      beam(teal,[1.344*a,y,-23.871],[1.682*a,y,-24.086],.058,.064,3);
    }
  }
  const basin=-22.743;
  tube(ink,[0,.975,basin],[0,1.172,basin],.771,.641,18,2);
  tube(patina,[0,1.131,basin],[0,1.631,basin],.59,.971,18,3);
  tube(brass,[0,1.574,basin],[0,1.657,basin],.98,.989,18,3);
  tube("#498997",[0,1.659,basin],[0,1.692,basin],.948,.948,18,8);
  for(let j=0;j<18;j++){
    const p=2*PI*j/18,c=cos(p),d=sin(p);
    beam(j%2?brass:teal,[c*.625,1.157,basin+d*.625],[c*.95,1.573,basin+d*.95],.042,.051,3);
  }
  tube("#9dd9ec",[0,1.682,-22.438],[0,3.516,-22.438],.041,.073,9,29);
  for(let j=0;j<11;j++){
    const t=2*PI*j/11;
    ball("#dcf8eb",cos(t)*.08,1.699+.064*(j%3),-22.438+sin(t)*.076,.026,.048,.029,29);
  }
  // 牆面格柵托起攀葉。壓暗槽底，木板、土壤與幼葉分層。
  for(const a of pair)for(let n=0;n<5;n++){
    const y=1.696+n*.575;
    beam("#936541",[a*1.872,y,-24.635],[a*3.894,y,-24.635],.053,.061,1);
    beam(pine,[a*(1.944+.453*n),1.022,-24.632],[a*(1.944+.453*n),4.166,-24.632],.051,.052,1);
    for(let j=0;j<8;j++){
      const x=a*(2.689+.202*cos(n*3.1+j)+.218*sin(j*.863+n)),v=y+j*.071;
      face(leaf[(j+n)%3],[[x,v,-24.6],[x+a*.128,v-.07,-24.461],[x+.062,v-.204,-24.418],[x-a*.07,v-.108,-24.47]],11);
    }
  }
  for(let i=-3;i<=3;i++){
    const z=-20.812-Math.abs(i)*.498,u=i*1.594;
    box("#574335",u,1.104,z,1.461,.303,2.091,2);
    for(const a of pair){
      for(let j=0;j<2;j++){
        box(j?"#ac7046":"#955634",u,1.059+j*.143,z+a*1.039,1.526,.138,.064,1);
        box(j?"#975835":"#85462a",u+a*.732,1.059+j*.143,z,.064,.138,2.076,1);
      }
      box("#d59a59",u,1.272,z+a*1.031,1.546,.042,.092,1);
      box("#c28348",u+a*.723,1.27,z,.099,.043,1.98,1);
      box(teal,u+a*.608,1.126,z+1.078,.074,.287,.037,3);
      for(const y of [1.039,1.226])box(brass,u+a*.608,y,z+1.101,.027,.027,.016,3);
    }
    for(let j=0;j<3;j++)for(let k=0;k<4;k++){
      const x=u+j*.455-.457,t=z-.766+k*.51,phase=i*2.4+j*.7+k*2.92;
      const h=1.483+.089*cos(phase)+.036*j+.029*sin(i+k),bud=[x+.03*sin(phase),h,t+.03*cos(phase)];
      beam("#4f7852",[x,1.216,t],bud,.02,.021,11);
      for(let n=0;n<7;n++){
        const a=n*2.4+phase,c=cos(a),d=sin(a),l=.216-n*.011+.025*sin(1.588*i+.783*k),v=1.319+n*.014+.014*j;
        const mid=[x+l*.61*c,v+.077,t+l*.61*d],tip=[x+l*c,v+.021*n,t+l*d],st=[x,1.263+n*.012,t];
        for(const side of pair){
          const p=[x+l*.584*c+side*.057*d,v+.034,t+l*.584*d-side*.057*c];
          const hues=i===-1?["#afbd6d","#83954f","#567850"]:i===1?["#72b6a3","#44877e","#2a665e"]:["#83b472","#488964","#397657"];
          face(hues[n%3===0?0:side>0?1:2],[st,p,tip,mid],11);
        }
      }
      if((j+k+i+6)%3!==1){
        const top=[bud[0],h+.046,bud[2]],tone=snow?cream:["#ffdaa1","#f09e87","#fcf7cc","#91b9ef"][(k+i+7)%4];
        for(let n=0;n<5;n++){
          const a=phase+n*PI*.4,c=cos(a),d=sin(a);
          face(tone,[bud,[top[0]+c*.065+d*.05,h+.061,top[2]+d*.065-c*.05],[top[0]+c*.083,h+.098,top[2]+d*.083],[top[0]+c*.065-d*.05,h+.061,top[2]+d*.065+c*.05]],11);
        }
        ball("#edab3f",top[0],top[1]+.01,top[2],.037,.03,.033,11);
      }
    }
  }
  box("#7e9b77",0,-.09,-22.507,25.223,2.146,8.169,5);
  for(const a of pair){
    for(let j=0;j<4;j++)grove(a*(3.014+j*1.516),.978,-24.971+j*.43,.71+.14*j,(2+j)%4,j===0);
    beam(teal,[a*1.842,1.037,-24.086],[a*1.582,5.133,-24.086],.156,.162,3);
    beam(pine,[a*1.826,1.201,-24.086],[-a*1.572,4.267,-24.086],.094);
    for(const sign of pair)box(teal,a*1.516,3.176,-24.566+.49*sign,.149,4.511,.169,3);
  }
  tube(pine,[0,4.326,-24.466],[0,6.129,-24.466],1.626,1.764,16,1);
  for(let i=0;i<3;i++)tube(brass,[0,4.471+i*.72,-24.466],[0,4.539+i*.72,-24.466],1.681+i*.064,1.691+i*.064,16,3);
  tube(teal,[0,6.041,-24.466],[0,6.977,-24.466],2.032,.148,16,3);
  tube(brass,[0,6.917,-24.466],[0,7.409,-24.466],.075,.048,8,3);
  leafMark(0,5.448,-22.647,.698);
  fitNurseryGallery(g,s.season);
  fitSeedYard(g,s.season);
  // 穿出建材行，兩邊的嵌銅路磚和巷口雨棚都指向同一對嫩芽。
  function inlay(x,z,t){
    const p=(u,v,h=.018)=>[x+u*cos(t)-v*sin(t),h,z+u*sin(t)+v*cos(t)];
    for(const side of pair){
      const point=p(side*.143,-.162),root=p(0,.091),spine=p(side*.062,-.041,.026);
      face(teal,[root,p(side*.027,-.117),point,spine],3);
      face(mint,[point,p(side*.14,.019),root,spine],3);
      beam(brass,root,point,.019,.013,3);
    }
  }
  const axes=[[-10.285,-1],[10.264,1]];
  for(const [x,sign] of axes){
    for(const q of pair){
      box(teal,x+q*.211,.006,.464,.043,.023,12.993,3);
      box(brass,x+q*.25,.006,.464,.024,.022,13.012,3);
      box(teal,x*.5,.003,-5.946+q*.211,Math.abs(x),.018,.047,3);
    }
    for(let j=0;j<10;j++)inlay(x,6.698-j*1.301,0);
    for(let j=1;j<8;j++)inlay(sign*1.24*j,-5.947,-sign*PI/2);
    // 牌舉到廊楣，欄下的兩條細銅線轉彎。後面仍可看見內側的苗台和較遠的送水高架。
    const gate=sign>0?10.195:-10.264,screen=sign<0?teal:"#853e31",rim=sign<0?mint:"#c27a51";
    const depth=-7.027;
    for(const d of pair){
      const pole=gate+d*1.139;
      box(ink,pole,1.376,depth,.152,2.762,.157,1);
      box(cream,pole,.218,depth,.276,.41,.267,2);
      for(const h of [.44,.851,1.995,2.483])box(brass,pole,h,depth,.184,.043,.186,3);
      beam(screen,[pole,2.197,depth],[pole,2.779,-6.38],.098,.083,3);
      beam(ink,[pole,2.163,depth],[pole-d*.511,2.584,depth],.107,.094,1);
      tube(brass,[gate+d*.462,2.389,depth],[gate+d*.462,2.712,depth],.015,.015,8,3);
      const out=gate+d*1.384;
      beam(screen,[out,.414,depth],[out,2.333,depth],.089,.104,3);
      beam(brass,[out,2.304,depth],[out,2.304,-6.66],.056,.047,3);
      lantern(out,2.034,-6.696,2.322);
      // 矮欄上的金屬帽與銅扣和下方格框相連，交代可見而不開放通行的工位。
      box(ink,gate+d*1.606,.463,depth,.722,.887,.148,1);
      for(let i=0;i<4;i++){
        const x=out+d*(i-.5)*.152;
        box(pine,x,.403,depth+.083,.142,.726,.045,1);
      }
    }
    box(pine,gate,2.734,depth,2.713,.191,.188,1);
    for(let j=0;j<11;j++){
      const px=gate+(j-5)*.235,c=j%2?screen:cream;
      beam(c,[px,2.998,-7.36],[px,2.817,-6.403],.234,.041,0);
      box(c,px,2.747,-6.39,.234,.14,.043,0);
    }
    box(screen,gate,.554,depth,2.262,.106,.113,3);
    for(let j=-5;j<=5;j++){
      const x=gate+j*.203;
      box(j%2?rim:screen,x,.412,depth,.045,.828,.047,3);
      if(j%2)box(brass,x,.444,depth,.057,.027,.061,3);
    }
    box(ink,gate,.893,depth,4.014,.153,.212,1);
    box("#c89959",gate,.981,depth,4.038,.043,.197,3);
    box(brass,gate,.817,depth+.113,3.988,.025,.025,3);
    leafMark(gate,.693,depth+.097,.163);
    box(ink,gate,2.317,depth+.077,1.162,.283,.116,1);
    Waymarks.plaque(g,sign>0?16:17,gate,2.313,depth+.148,1.093,.239);
    const k=3*PI/14;
    inlay(gate-sign*.625*(1-cos(k)),-5.322-.625*sin(k),-sign*k);
    // 視線穿過一樓到達前方花台。兩處以入盆苗和晾紙作業分辨方向。
    const stockX=gate+sign*.927;
    const stockZ=-8.96;
    for(const t of pair){
      box(pine,stockX+t*.336,.601,stockZ,.067,.825,.329,1);
      beam(brass,[stockX+t*.336,.46,stockZ],[stockX,1.122,stockZ],.035,.035,3);
    }
    box(pine,stockX,1.069,stockZ,.989,.086,.627,1);
    if(sign<0){
      for(let j=0;j<3;j++){
        const x=stockX+(j-1)*.269;
        tube("#c97749",[x,1.113,stockZ],[x,1.336,stockZ],.081,.124,8,2);
        tube(pine,[x,1.304,stockZ],[x,1.346,stockZ],.132,.132,8,2);
        for(let n=0;n<7;n++){
          const a=n*2.4+j,h=1.581+.09*cos(n+j);
          face(leaf[(j+n)%3],[[x,1.33,stockZ],[x+.214*cos(a),h,stockZ+.183*sin(a)],[x+.06,1.398,stockZ+.054]],11);
        }
      }
    }else{
      for(let j=0;j<7;j++)box(j%2?cream:"#ebd8a6",stockX,1.134+j*.026,stockZ-j*.006,.529+j*.022,.024,.419,0);
      for(const d of pair)box(screen,stockX+d*.173,1.201,stockZ,.021,.208,.474,0);
    }
    // 兩端穿堂朝同一座採光院。西面送苗，東面收紙。二樓的窄橋跨過水道，底下的料車沿雙軌往返。
    const bay=-15.163,post=2.476;
    for(const d of pair){
      const px=gate+d*post;
      box("#a49b81",px,.383,bay,.537,1.696,1.314,2);
      box(cream,px,1.199,bay,.588,.136,1.397,2);
      for(const l of pair){
        const edge=bay+l*.478;
        box(screen,px,2.686,edge,.147,3.193,.146,3);
        for(const h of [1.39,3.123,4.04])box(brass,px,h,edge,.175,.105,.18,3);
        beam(ink,[px,2.388,edge],[px-d*.952,3.208,edge],.103,.113,3);
        beam(rim,[px,1.358,edge],[px,3.111,bay-l*.479],.069,.069,3);
        box(screen,px-d*.494,1.38,edge,.989,.092,.094,3);
      }
      box("#bf8f63",px-d*.519,1.464,bay,1.201,.137,1.049,1);
    }
    for(const side of pair){
      const z=bay+.222*side;
      box(ink,gate,3.218,z,5.371,.141,.092,3);
      box(brass,gate,3.174,z,5.273,.041,.144,3);
      const l=bay+side*.534;
      box(screen,gate,3.369,l,5.31,.194,.118,3);
      for(let j=-5;j<=5;j++){
        box(rim,gate+.451*j,3.833,l,.085,.827,.093,3);
        if(j!==5)beam(brass,[gate+.451*j,3.517,l],[gate+.451*(j+1),4.056,l],.047,.039,3);
      }
      box(screen,gate,4.18,l,5.126,.107,.125,3);
    }
    for(let j=-8;j<=8;j++)box(pine,gate+j*.303,3.412,bay,.294,.091,1.062,1);
    const casework=(c,x,y,z,w,h,d,m=57)=>box(c,gate+x,y,bay+z,w,h,d,m);
    for(const a of pair){
      casework("#cf9850",0,3.088,a*.221,.707,.126,.145,58);
      casework(ink,a*.296,2.793,0,.04,.519,.047,58);
      beam(brass,[gate+a*.287,2.788,bay],[gate+a*.558,1.936,bay],.029,.03,58);
      for(const s of pair)beam(screen,[gate+a*.586,2.526,bay],[gate+a*.586,1.932,bay+s*.337],.037,.038,58);
      casework(screen,a*.592,1.858,0,.049,.226,.715);
      casework(rim,0,1.847,a*.361,1.249,.202,.034);
      casework("#ecc16d",0,1.962,a*.363,1.282,.053,.053,58);
      casework(brass,a*.389,1.879,.396,.071,.226,.031,58);
    }
    casework(ink,0,3.034,0,.621,.096,.453,58);
    casework(cream,0,2.552,0,1.253,.076,.112);
    casework(pine,0,1.752,0,1.254,.082,.762);
    if(sign<0){
      for(let j=-1;j<=1;j++){
        const x=gate+j*.334;
        tube("#c26a41",[x,1.786,bay],[x,2.033,bay],.094,.155,9,57);
        tube("#f7af7d",[x,1.965,bay],[x,2.016,bay],.169,.169,9,57);
        for(let n=0;n<7;n++){
          const t=n*2.399+j,h=2.289+.14*cos(n*5+j),u=.241*cos(t),v=.214*sin(t);
          const low=[x,2.012,bay],tip=[x+u,h,bay+v],mid=[x+u*.61,2.21,bay+v*.61];
          for(const a of pair)face(a<0?"#61ab72":"#a7c570",[low,[mid[0]+a*.075*sin(t),2.17,mid[2]-a*.075*cos(t)],tip,mid],57);
        }
      }
    }else{
      for(let n=0;n<6;n++){
        const x=gate+((n%3)-1)*.292,y=n<3?2.077:2.309;
        tube(n%2?"#f1b97c":"#ffebc6",[x,y,bay-.319],[x,y,bay+.319],.134,.134,12,57);
        tube(pine,[x,y,bay+.317],[x,y,bay+.327],.065,.065,10,57);
        tube(cream,[x,y,bay+.327],[x,y,bay+.33],.042,.042,10,57);
        tube(screen,[x,y,bay+.147],[x,y,bay+.226],.144,.144,12,57);
      }
    }
    const lintel=sign>0?4.243:3.322;
    for(const d of pair){
      const post=gate+d*.874;
      box(ink,post,1.438,lintel,.116,2.876,.14,3);
      box(brass,post,.22,lintel,.149,.42,.169,3);
      beam(teal,[post,2.076,lintel],[post-d*.476,2.68,lintel],.086,.086,3);
    }
    beam(teal,[gate-1.014,2.728,lintel],[gate+1.014,2.728,lintel],.13,.104,3);
    Waymarks.plaque(g,19,gate,2.503,lintel+.034,1.241,.245);
    leafMark(gate,3.008,lintel+.049,.296);
    for(let j=0;j<3;j++){
      const px=sign*(2.7+2.30*j);
      tube(teal,[px,.012,-6.991],[px,2.687,-6.991],.057,.061,8,3);
      beam(brass,[px,2.686,-6.989],[px,2.686,-6.42],.058,.06,3);
      lantern(px,2.31,-6.495,2.702);
      for(const y of [.56,2.528])tube(brass,[px,y,-6.948],[px,y+.069,-6.948],.091,.091,8,3);
    }
    const u=sign*5.361;
    beam(teal,[u-3.266,2.578,-6.96],[u+3.266,2.578,-6.96],.09,.09,3);
    for(let j=0;j<8;j++){
      const px=sign*(2.861+.737*j);
      box(pine,px,.664,-6.96,.714,.157,.168,1);
      box("#6e8e68",px,.78,-6.96,.673,.101,.161,5);
      for(let n=0;n<5;n++){
        const c=px+(n-2)*.137,h=.82+.122*sin(n*5.2+j);
        for(const d of pair)face(n%2?"#43846d":"#8fb475",[[c,.782,-6.914],[c+d*.115,h+.195,-6.878],[c+d*.066,.788,-6.854]],11);
      }
    }
  }
  for(let n=0;n<5;n++)inlay(0,-6.455-1.246*n,0);
  for(const q of pair)box(teal,q*.216,.006,-9.283,.055,.019,6.57,3);
  for(let n=0;n<5;n++){
    const z=-12.838-n*.382,y=.142+n*.138;
    for(const q of pair)box(brass,q*.238,y,z,.045,.022,.387,3);
  }
  // 從高架往下也能沿雙葉的銅脊找到育苗院。
  for(const d of pair){
    const p=(x,z,y)=>[x*d,y,z];
    const a=p(.047,-15.946,5.609),b=p(1.311,-17.253,4.839);
    face("#c7e0a4",[a,p(.272,-17.253,5.475),b,p(1.132,-16.182,4.94)],3);
    beam(brass,a,b,.046,.053,3);
  }
  // 前街轉入窄巷時，青銅屋脊的轉角樓與不同樹冠包住路口。
  house(-19.248,.012,-9.893,4.012,4.763,2,7,0,true);
  house(20.165,.012,-9.949,4.582,4.794,3,11,0,true);
  house(-22.025,.012,-2.465,4.317,4.281,2,3,Math.PI/2,true);
  for(const [x,z,r,k] of [[-20.674,7.416,1.342,2],[-19.922,-5.367,1.142,1],[-2.642,-7.756,.724,0],[2.633,-7.635,.649,2],[7.04,-7.759,.724,3],[12.33,-7.553,.781,0],[-7.336,-7.722,.771,3],[22.746,2.079,1.16,0],[22.828,8.220,.899,2],[21.608,-6.76,.809,3]])grove(x,0,z,r,k,true);
  // 沿水退縮的香草槽與遮蔭木，保留通往碼頭、北巷與門廊的視線。
  for(const [x,z,h,k] of [[-22,7.7,2.481,3],[-19.978,1.93,1.386,3],[-12.278,9.795,1.319,0],[-3.774,9.922,1.142,2],[.386,10.079,1.111,0],[17.344,9.866,1.355,3],[25.762,7.724,2.038,0],[26.561,3.832,2.014,3],[-23.666,-8.576,2.45,0],[-21.226,-12.706,2.064,3],[14.919,-13.685,1.411,3],[-17.634,-13.896,1.284,1]])grove(x,-.038,z,h,k,true);
  for(let j=0;j<33;j++){
    const a=2*PI*j/33,r=36.78;
    const z=sin(a)*r;
    if(z<9||z>22.62)grove(cos(a)*r,z>22?1.145:-.19,z,1.97+rand()*1.51,j%3,false);
  }
// 接回山腳的背巷。門前延伸壓頂，靠水側留出晒臺和石階。白線是引水的石槽，不是新入口。
  for(const a of pair){
    const home=a<0?27.475:32.371;
    const back=home+3.291;
    const path=back+.696;
    const edge=back+1.468;
    const stone=a<0?"#8b8d7f":"#807766";
    const m=3.086;
    // 兩邊都留出鏡頭可見的通道，面河的一端由短階下至沿岸。
    for(let i=0;i<6;i++){
      const z=6.618-5.377*i;
      box(stone,a*path,1.282,z,1.513,3.361,5.377,2);
      box(i%2?"#c9ae86":"#d4b994",a*path,3.019,z,1.443,.133,5.368,2);
      box("#6f827a",a*(edge-.143),3.043,z,.279,.112,5.345,3);
      box("#e1cf9d",a*edge,m,z-(a<0&&i===0?.657:0),.174,.164,a<0&&i===0?4.058:5.372,2);
      for(const dir of pair){
        box("#59686a",a*edge,m+.068,z+dir*1.372,.242,.356,.332,2);
        box("#286271",a*edge,m+.507,z+dir*1.372,.072,.871,.077,3);
      }
      for(const h of [.459,.911]){
        const short=a<0&&i===0;
        box(h>.5?"#2d5661":"#5a8e83",a*edge,m+h,z-(short?.657:0),.072,.075,short?4.074:5.388,3);
      }
      // 轉角的支撐同時收住轉折與排水嘴。
      for(let k=0;k<=2;k++){
        const v=z+(k-1)*1.791;
        box(k===1?"#837e6b":"#958c78",a*(edge+.017),1.35,v,.176,3.214,1.746,2);
        if(k!==1||a<0&&i===0)continue;
        box(stone,a*(edge+.164),1.274,v,.353,3.256,.472,2);
        box("#cab997",a*(edge+.241),2.75,v,.465,.231,.652,2);
        box("#466963",a*(edge+.621),2.885,v,.394,.134,.291,3);
      }
      if(i%2===(a<0?1:0)&&!(a<0&&i===1)){
        const x=a*(edge+.331),v=z+.974;
        box("#557363",x,2.948,v,.519,.278,1.12,2);
        for(const k of pair){
          const u=v+k*.218;
          ball(leaf[(i+3+k)%3],x,3.175,u,.32,.24,.34,27);
          for(const j of pair){
            const y=3.185+j*.046;
            beam("#597350",[x,y,u],[x+a*.284,y-.555,u+j*.12],.038,.048,1);
            const c=snow?cream:i>1?"#dd8a73":"#e4be83";
            face(c,[[x,y+.198,u],[x+a*.145,y+.284,u+j*.133],[x+a*.258,y+.166,u+j*.088]],11);
          }
        }
      }
    }
    if(a<0){
      // 最下一階接在岸上，避開橋墩。梯側的支撐以每三步一折收邊。
      const x=-(edge+.797),z=8.856,high=3.1;
      for(let j=0;j<16;j++){
        const y=high*(1-j/16),v=z-j*.302;
        box(j%2?"#988c77":"#9a907f",x,y/2-.037,v,1.378,y+.061,.305,2);
        box("#dbcba5",x,y-.016,v+.15,1.386,.052,.072,2);
        if(j%3===0)box(ink,x-.588,y+.397,v,.059,.857,.082,3);
      }
      box("#c2b390",x,1.536,z+.303,1.533,3.078,.309,2);
      box(ink,x+.034,3.895,z+.303,1.351,.081,.067,3);
      box(ink,x+.689,3.504,z+.303,.084,.848,.092,3);
      box(ink,x-.599,3.504,z+.303,.084,.848,.092,3);
      beam(ink,[x-.588,3.917,z],[x-.588,1.012,z-4.523],.077,.059,3);
      beam(ink,[x-.588,3.56,z],[x-.588,.655,z-4.523],.059,.042,3);
    }
  }
  // 山坳較暗的林帶在兩列房子背後。樹冠、矮牆與拱腹錯開，不靠隨機擺設。
  function copse(x,y,z,r,i){
    const k=(i+12)%3;
    tube("#5e5244",[x,y-.194,z],[x+r*.095,y+r*1.671,z-r*.162],.158*r,.093*r,5,1);
    for(let j=0;j<4;j++){
      const t=i+j*2.396,h=y+r*(1.276+j*.366),a=x+r*.593*cos(t),v=z+r*.519*sin(t);
      const tone=snow&&j===3?"#dae5dd":j===2&&i%7===2&&s.season===0?"#e1a188":leaf[(k+j)%3];
      const q=(.936-j*.092)*r;
      const apex=[a+.136*q,h+q*.744,v-.123*q],bottom=[a-.063*q,h-q*.987,v+.089*q];
      const point=n=>{
        const l=t+n*PI/3,f=1+.115*cos(n*3.142+j);
        return [a+cos(l)*q*f,h+q*.233*sin(l*3+j*.765),v+sin(l)*q*f];
      };
      for(let n=0;n<6;n++){
        const p=point(n),b=point((n+1)%6);
        face(n%3?tone:leaf[(k+j+1)%3],[apex,p,b],27);
        face(n%3?leaf[k]:tone,[bottom,b,p],27);
      }
    }
  }
  for(const a of pair){
    for(let j=0;j<16;j++){
      const z=7.671-j*1.941;
      const d=(a<0?35.377:38.151)+sin(j*1.5)*.511-(j>9?(j-9)*.116:0);
      if(a<0||j<10)copse(d*a,-.076,z,.872+.314*cos(j*2.379+a),j);
    }
    for(let i=0;i<28;i++){
      const z=8.072-i*1.096;
      const x=41.822+.87*sin(i*.419)+.92*sin(i*1.712);
      const r=(1.642+.446*cos(i*1.907)+.268*cos(.813*i+a));
      copse(a*x,-.073,z,r,i);
      if(i%2===0)copse(a*(x+2.416),.076,z+.219,r*1.352,i+5);
    }
  }

// 西巷末的拼玻璃樣窗。以東向為正面，兩旁各留一道採光縫。展示座以外仍是原本的走道。
  {
    const at=(u,y,v)=>[-21.795+v,y,3.556-u],iron="#254552",jade="#207371",crown="#d89446";
    const cedar="#884432",limestone="#efdfbf",zinc="#437884",oak="#bd784a";
    const block=(c,u,y,v,w,h,d,m=1)=>box(c,...at(u,y,v),d,h,w,m);
    const spar=(c,p,q,r,t=r,m=1)=>beam(c,at(...p),at(...q),r,t,m);
    const stem=(c,p,q,r,t=r,n=8,m=3)=>tube(c,at(...p),at(...q),r,t,n,m);
    const plate=(c,points,m=2)=>face(c,points.map(t=>at(...t)),m);
    const bead=(c,u,y,v,x,h=x,z=x,m=3)=>ball(c,...at(u,y,v),z,h,x,m);
    const rose=["#d07b46","#f3b94f","#7bb5a7","#3b99a4","#4375a0","#965674"];
    // 深色背襯及斜收邊。頂部的採光罩向上收起，四條肋骨落在承梁上。
    block("#a69b83",0,.14,-.94,4.362,.428,2.004,2);
    block("#f5d4a8",0,1.713,-.979,4.286,2.862,1.954,2);
    block(cedar,0,3.187,-.979,4.511,.173,2.143);
    block(iron,0,3.287,-.991,4.615,.084,2.185,3);
    for(const a of pair){
      const u=2.11*a;
      block(cedar,u,1.615,.027,.152,3.09,.204);
      block(cedar,u,1.615,-1.90,.159,3.094,.163);
      block("#89765e",u,.278,.055,.277,.451,.289,2);
      for(let j=0;j<3;j++){
        const x=-1.711+j*.654;
        block(iron,u,1.864,x,.142,1.749,.558,3);
        block(g.dusk("#7da7b3","#fbc173",26,.28),u+a*.081,1.864,x,.029,1.58,.464,7);
        block(cream,u+a*.102,2.08,x,.025,.066,.537,1);
      }
      for(const y of [.463,2.816,3.04])block(cedar,a*2.13,y,-.94,.118,.098,2.077);
    }
    const croft=(j,k)=>[j*1.168,3.34+1.422*sin(PI*k/10),-.951+1.218*cos(PI*k/10)];
    for(let i=-2;i<2;i++)for(let j=0;j<10;j++){
      const u=croft(i,j),z=croft(i+1,j),a=croft(i,j+1),b=croft(i+1,j+1);
      plate((j+i)%2?"#558d94":"#619da5",[u,z,b,a],7);
      spar(j%5?iron:crown,u,z,.043,j%5?.032:.065,3);
      spar(j%3?jade:brass,u,a,.071,.068,3);
      if(i===1)spar(j%3?jade:brass,z,b,.07,.073,3);
      if(Math.abs(i+.5)>1.2){
        const sign=i<0?-2:2;
        const p=croft(sign,j),q=croft(sign,j+1),root=[p[0],3.318,-.951];
        plate("#244f5e",[root,p,q],3);if(j%2===0)spar(brass,root,p,.042,.057,3);
      }
    }
    for(const y of [3.36,4.77])spar(y>4?brass:iron,[-2.41,y,y>4?-.95:.242],[2.41,y,y>4?-.95:.242],.123,.092,3);
    for(const a of pair){
      stem(iron,[a*2.31,4.665,-.951],[a*2.31,5.076,-.951],.087,.027);
      bead(crown,a*2.31,5.083,-.951,.088);
    }
    // 單一扇形樣窗，不留可誤認為入口的門扇。每片玻璃各自退在銅質壓條後。
    const fan=(r,i,front)=>[r*cos(PI*i/18),1.584+r*sin(PI*i/18),front];
    block(iron,0,1.181,.044,2.713,.953,.115);
    for(let j=0;j<18;j++){
      for(const [k,r,t,m]of[[0,0,.432,0],[1,.428,.73,1],[2,.727,1.137,2],[3,1.13,1.266,3],[4,1.258,1.398,4]]){
        const v=[.165,.147,.143,.16,.073][k];
        const n=(j<9?j:17-j),id=[1,n%3===0?1:0,2+n%3,n%2?5:1,0][k];
        const c=k===4?j%2?"#e4c290":"#eccdaa":rose[id];
        const pts=[fan(r,j,v),fan(t,j,v),fan(t,j+1,v)];
        if(r)pts.push(fan(r,j+1,v));
        plate(c,pts,k===4?2:62);
        spar(k===4?pine:k===2?iron:brass,fan(t,j,v+.027),fan(t,j+1,v+.027),k===4?.059:.04,k===4?.096:.056,3);
        if((j%2===0||k>=2)&&k<4)spar(k===0?crown:iron,fan(r,j,.208),fan(t,j,.208),.027,.042,3);
      }
      if(j%3===1)stem(brass,fan(1.343,j+.5,.061),fan(1.343,j+.5,.149),.044,.038);
    }
    for(let j=-4;j<=4;j++){
      const x=.273*j;
      block(rose[(j+8)%6],x,1.139,.118,.251,.753,.023,62);
      block(iron,x+.139,1.151,.163,.031,.791,.062,3);
      block(brass,x,1.336,.173,.239,.032,.04,3);
    }
    block(iron,0,1.574,.168,2.61,.075,.122,3);
    stem(brass,[0,1.589,.196],[0,1.589,.267],.199,.198,20);
    stem(iron,[0,1.589,.269],[0,1.589,.29],.14,.14,16);
    bead("#f3c86e",0,1.589,.31,.082);
    for(const a of pair){
      block(cedar,a*1.333,1.094,.092,.15,1.091,.16);
      for(const y of [.437,1.59,2.984])block(iron,1.718*a,y,.097,.561,.091,.169,3);
      block("#694836",1.712*a,1.697,.042,.539,2.617,.058);
      for(let j=0;j<5;j++){
        const y=.733+j*.474;
        block(iron,1.715*a,y-.012,.118,.454,.39,.082);
        block(rose[(j+3+a)%6],1.715*a,y-.01,.171,.371,.312,.038,62);
        stem(brass,[1.712*a,y,.215],[1.712*a,y,.232],.057,.052,6);
      }
      spar(iron,[a*2.107,2.99,.112],[a*2.107,2.99,.833],.047,.065,3);
      spar(iron,[a*2.107,2.704,.112],[a*2.107,2.986,.62],.037,.041,3);
      lantern(-21.076,2.51,3.556-2.107*a,2.981);
    }
    block("#6c6359",0,.361,.089,3.131,.728,.57,2);
    block(iron,0,.703,.129,3.279,.095,.715,3);
    block("#f4e4bf",0,.778,.159,3.365,.084,.767,2);
    // 臺前的低座是開放樣窗的西界。三片水平通道從金屬分水嘴到石砌落水口。
    block("#887969",0,.103,1.177,1.855,.217,1.726,2);
    block("#576a64",0,.213,1.177,1.619,.083,1.654,2);
    block("#3e8a99",0,.271,1.253,1.614,.025,1.314,8);
    for(const a of pair){
      block("#dbc597",a*.841,.247,1.125,.149,.239,1.761,2);
      block("#f2e5cb",a*.857,.386,1.125,.184,.071,1.789,2);
      for(let j=0;j<4;j++)block("#7f7762",a*.857,.392,.421+j*.448,.187,.077,.019,2);
    }
    for(const [v,y,w] of [[1.975,.31,1.88],[.585,.36,1.705],[.408,.491,1.633]]){
      block("#e4ca9d",0,y*.57,v,w,y*1.14,.151,2);
      block("#68928a",0,y*1.16,v,w+.036,.067,.167,2);
    }
    for(const j of [-1,0,1]){
      const z=j*.409;
      stem(brass,[z,.64,.371],[z,.64,.817],.056,.049,10);
      stem(iron,[z,.641,.809],[z,.566,.813],.083,.057,10);
      stem("#7fc2bc",[z,.576,.814],[z,.276,.814],.025,.039,7,29);
      for(let k=0;k<12;k++){
        const p=j=>[z+.112*cos(j*PI/6),.289,.814+.112*sin(j*PI/6)];
        spar("#a1e0cc",p(k),p(k+1),.016,.011,8);
      }
    }
    for(let j=0;j<7;j++){
      const u=(j-3)*.236;
      block(iron,u,.227,2.056,.145,.163,.017,3);
      block(rose[(j+3)%6],u,.227,2.073,.103,.096,.032,2);
      block(brass,u,.227,2.095,.057,.052,.034,3);
    }
    // 一深一淺的水路上，銅片刻度與石槽收水，止於原本的步行界線外。
    block("#bda174",0,.037,2.181,1.967,.071,.239,2);
    block(iron,0,.079,2.161,1.644,.016,.109,3);
    for(let j=0;j<=20;j++)block(brass,(j-10)*.081,.094,2.161,.023,.016,.117,3);
    // 玻璃旁的兩道細植槽。個別莖從土裡長出，葉片依季節換色，花束朝通道偏轉。
    const flower=(x,y,z,k)=>{
      const tip=(u,h,v)=>[x+u,y+h,z+v];
      const end=tip(.11*cos(k),.346+.087*sin(k*1.225),.097*sin(k));
      stem("#526631",tip(0,0,0),end,.012,.009,5,5);
      for(let j=0;j<5;j++){
        const a=.72*k+j*2.399;
        const l=(d,lift,b=0)=>tip(d*cos(a)-b*sin(a),lift,d*sin(a)+b*cos(a));
        const h=.037+.029*j,t=.221+.031*sin(j*k);
        const pet=leaf[(j+k)%3],pt=tip(.11*cos(k)*h/.34,h,.097*sin(k)*h/.34);
        for(const d of pair)plate(pet,[pt,l(.133,h+.017,.069*d),l(t,h+.12),l(.117,h+.079)],11);
      }
      if(snow){
        bead("#f0eddf",...end,.067,.043,.078,2);
        return;
      }
      const c=["#e78566","#ffc468","#ffecd4","#77ccc4","#ef956a"][k%5];
      for(let j=0;j<6;j++){
        const a=j*PI/3+.46;
        const pet=(x,y,k)=>[end[0]+x*cos(a)-y*sin(a),end[1]+x*.439+k,end[2]+x*sin(a)+y*cos(a)];
        plate(c,[end,pet(.078,-.053,.017),pet(.125,-.035,.028),pet(.118,.039,.023),pet(.065,.058,.012)],11);
      }
      bead("#efaa48",...end,.041,.033,.047,5);
    };
    for(const sign of pair){
      const u=1.408*sign;
      block(iron,u,.234,.722,.755,.467,.709);
      for(let k=0;k<4;k++)block(k%2?"#a56341":oak,u,.102+.093*k,1.084,.776,.087,.067);
      block(cedar,u,.476,.721,.842,.069,.773);
      block("#5b4e35",u,.515,.72,.746,.016,.694,2);
      for(let j=0;j<8;j++)flower(u+((j%4)-1.5)*.174,.521,j<4?.69:.945,11+j+sign*3);
    }
    // 轉角店的側牆鑲三片材質樣板，從巷子裡貼近也有收邊和泛水。
    const side=(c,x,y,z,w,h,d,m=1)=>box(c,x,y,z,w,h,d,m);
    side(iron,-19.579,1.553,4.493,1.627,1.818,.082,3);
    side("#f2daaf",-19.579,1.557,4.439,1.491,1.676,.051,2);
    for(const x of [-20.361,-18.797])side(cedar,x,1.556,4.445,.084,1.912,.141);
    for(const y of [.693,2.435])side(cedar,-19.579,y,4.414,1.709,.086,.183);
    for(let j=0;j<3;j++){
      const x=-20.051+j*.472;
      side(iron,x,1.598,4.398,.428,1.17,.041,3);
      side(rose[j*2],x,1.596,4.364,.367,1.059,.048,62);
      side(brass,x,1.854,4.333,.397,.039,.062,3);
      side(brass,x,.902,4.357,.314,.084,.036,3);
      for(const a of pair)for(const d of pair)beam(cream,[x+a*.143,1.445,4.335],[x,1.445+d*.219,4.335],.016,.024,3);
    }
    side("#2b7875",-19.579,2.538,4.427,1.795,.111,.316,3);
    side(brass,-19.579,2.558,4.266,1.822,.084,.034,3);
  }

  // 東倉前的裝車院向後巷開口，交貨窗和廊架照亮步行轉折。
  box("#c6bca6",20.535,-.034,-1.474,5.776,.059,6.845,13);
  box("#a4aa93",19.286,-.041,2.961,3.125,.063,2.073,2);
  for(const x of [18.208,20.556,22.946]){
    box(ink,x,1.764,-.807,.17,3.538,.176,1);
    for(const d of pair)beam(pine,[x,2.581,-.826],[x,3.426,-.811+d*.713],.113);
    beam(teal,[x,3.379,-4.722],[x,3.539,.739],.126,.115,3);
    if(x<22)lantern(x,2.886,.49,3.563);
  }
  for(let i=0;i<20;i++){
    const x=18.089+.253*i;
    beam(i%2?"#bc8055":"#efcca1",[x,3.467,-4.722],[x,3.622,.739],.249,.068,0);
    box(i%2?"#bc8055":"#efcca1",x,3.503,.746,.247,.225,.062,0);
  }
  box(ink,20.573,3.326,.667,5.215,.148,.131,1);
  Waymarks.plaque(g,11,20.566,3.174,.819,1.409,.361);
  for(const x of [18.366,22.177])for(let i=0;i<3;i++){
    const y=.257+.479*i;
    box(i%2?pine:"#bc844e",x,y,-3.417,.819,.467,.923,1);
    for(const a of pair)box(ink,x+a*.329,y,-2.938,.044,.439,.043,3);
    box(cream,x,y,-2.937,.292,.146,.019);
  }
  // 橋頭的側道巷燈與沿街雙線呼應，低光仍能尋回轉角。
  for(const [x,z] of [[-11.19,-4.421],[11.238,-4.394],[-1.627,-6.743],[1.626,-6.742]]){
    tube(ink,[x,0,z],[x,2.318,z],.061,.04,8,3);
    tube(brass,[x,.033,z],[x,.265,z],.121,.093,8,3);
    tube("#ffdd9a",[x,2.264,z],[x,2.63,z],.147,.181,8,4);
    tube(ink,[x,2.634,z],[x,2.834,z],.24,.038,8,3);
  }
};

// 同一行程同時供顯示與通行淨寬取樣，門板的木條、滾輪及門栓固定在同一扇。
window.courtTravel=fraction=>1.325*Math.min(1,Math.max(0,fraction));
window.drawCourtPanel=function(g,a){
  const {box,beam,tube}=g;
  const teal="#246771",mint="#4a958d",cream="#ffefd4",pine="#704532",brass="#d3a75c",pair=[-1,1];
  const x=a*.681,z=-14.808;
  for(const h of [.829,1.591])box(teal,x,h,z,1.343,.097,.088,3);
  for(let j=-3;j<=3;j++)box(j%2?mint:cream,x+j*.195,1.218,z,.091,.704,.048,1);
  beam(pine,[x-.534*a,.882,z+.048],[x+.517*a,1.552,z+.048],.067,.043);
  for(const q of pair)box(teal,x+q*.632,1.217,z,.087,.786,.093,3);
  tube(brass,[x-a*.526,1.553,z+.038],[x-a*.526,1.553,z+.114],.054,.054,9,3);
  box(brass,x,1.659,z,1.372,.039,.101,3);
  for(const d of pair){
    const w=x+d*.478;
    tube(teal,[w,.821,z-.064],[w,.821,z+.063],.052,.052,10,3);
    tube(brass,[w,.821,z+.065],[w,.821,z+.081],.023,.023,8,3);
  }
};
