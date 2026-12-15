"use strict";
// 各區只作可置換的試排。風雨預覽不觸發野外風季。
const TerraceScene=(()=>{
  const periods=[
    ["晨曦",[-7,4,4],"#e2b79b","#abcfeb",[1.01,.87,.78],.18],
    ["白晝",[5,7,5],"#d6ebeb","#518fd3",[1,.99,.95],0],
    ["黃昏",[7,2.1,3.8],"#efad87","#546599",[.92,.705,.654],.46],
    ["夜間",[-3,6,2],"#45587b","#09162d",[.38,.47,.67],1]
  ];
  const seasons=["春","夏","秋","冬"];
  const leaves=[["#568776","#76a681","#8db981"],["#407862","#89b981","#519375"],["#c26844","#edb665","#e69853"],["#759795","#e2edf1","#aac1c6"]];
  function light(s){
    let [time,sun,sky,top,light,night]=periods[s.time];
    if(s.rain){
      sky=night===1?"#405276":"#a7b9c5";top=night===1?"#18283e":"#6f7d92";
      light=light.map((n,i)=>n*(.71+i*.075));
    }
    return {sun,time,period:s.time,sky,top,light,night,signal:s.flash||0,court:!!s.court,full:s.stage===3,streetBuilt:s.stage>=2,rain:s.rain,haze:s.rain?.048:.013};
  }
  function street(g,env,s){
    const {box,tube,beam,ball,face}=g;
    const metal="#2f5162",oak="#ba8554",wood="#77533d",cream="#f5edd3",brass="#e1b665",snow=s.season===3;
    let seed=724;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    const pick=a=>a[Math.floor(rand()*a.length)];
    // 人站在轉角時，近景從枝間能看穿去另一側的窗。遠樹仍用原有簡化輪廓。
    function fir(x,z,k){
      const axis=y=>[x-.14*k*Math.min(y/3,1)-.027*k*Math.max(0,y-3),y*k,z];
      tube(wood,axis(2.92),axis(6.319),.096*k,.009*k,7,1);
      const foliage=["#2d5658","#3b7370","#518b74","#77a282"];
      // 新梢向上收細，連回中軸。末梢留出不跟著風吹走的樹心。
      tube("#315452",axis(4.55),axis(6.432),.186*k,.009*k,7,27);
      for(let j=0;j<13;j++){
        const a=j*2.399,co=Math.cos(a),si=Math.sin(a),h=4.78+.092*j,r=.324-.014*j;
        const p=(u,v,t)=>{const [A,B,C]=axis(h+t);return [A+k*(u*co-v*si),B,C+k*(u*si+v*co)]};
        for(const d of [-1,1])face(snow?"#d2e0df":foliage[1+j%3],
          [p(0,0,0),p(r*.62,r*.42*d,.158),p(r,0,.384),p(r*.44,0,.204)],27);
      }
      for(let i=0;i<10;i++){
        const n=9-Math.floor(i*.59);
        for(let j=0;j<n;j++){
          const a=2*Math.PI*j/n+i*2.381+x*.312;
          const co=Math.cos(a),si=Math.sin(a),t=i/10;
          const height=1.24+t*5.269+.121*Math.sin(j*14.133);
          const span=(1.247+.139*Math.cos(j*2+i))*(1-.946*t);
          const [u,y,v]=axis(height);
          const p=(s,l,h)=>[u+span*k*(co*s-si*l),y+k*(h-(.362-.488*t)*s),v+span*k*(si*s+co*l)];
          if(i<5)beam(wood,p(-.019,0,0),p(.82,0,-.039),.044*k,.036*k);
          for(const side of [-1,1]){
            const tip=p(1.05,0,.097);
            const up=p(.28,0,.319);
            const e=p(.537,side*.341,.048);
            face(foliage[(i+j)%2],[p(0,0,0),e,tip],27);
            face(snow&&j%2===1?"#dfefed":foliage[1+(j%3===1?1:0)],[p(0,0,.269),up,e],27);
            face(foliage[1+(i+j)%2],[up,e,tip],27);
            for(let l=0;l<4;l++){
              const q=.188+l*.194,r=.586-l*.091;
              const apex=.356-(1-t)*l*.041;
              const end=p(q+.28,side*(r+.087*Math.sin(i*l)),apex-.401);
              const c=snow&&l%2===0?"#d9e9e6":foliage[1+((i+j+l)%3)];
              face(c,[p(q-.138,0,apex-.04),p(q+.211,side*r*.48,apex-.111),end],11);
              face(foliage[(j+l)%2],[p(q,side*.04,.137),end,p(q+.186,side*r*.393,-.122)],11);
            }
          }
        }
      }
    }
    function tree(x,z,k){
      if(s.stage===3&&x===-22.45&&z===2.91){
        for(let i=0;i<7;i++)if(!(snow&&i%2))rand();
        return;
      }
      tube(wood,[x,0,z],[x-.14*k,3*k,z],.21*k,.09*k,8,1);
      if(s.stage===3&&Math.abs(x)<3.5&&z< -3&&z> -5){
        // 維持舊場景其餘樹種的亂數次序。
        for(let i=0;i<7;i++)if(!(snow&&i%2))rand();
        fir(x,z,k);return;
      }
      if(x < -9 || z< -3 || x>9){
        for(let i=0;i<7;i++){
          const y=k*(.69+i*.641),r=k*(1.41-.156*i);
          const c=(snow&&i%2)?"#e3ebef":pick(["#365d5b","#427568","#518978"]);
          tube(c,[x-.17*k,y,z],[x-.22*k,y+1.91*k,z],r,.014,11,5);
          for(let j=0;j<7;j++){
            const a=j*.897+i;
            const tip=[x-.18*k+Math.sin(a)*r*.97,y-.325*k,z+Math.cos(a)*r*.97];
            const v=t=>[x-.18*k+Math.sin(a+t)*r*.851,y+.13*k,z+Math.cos(a+t)*r*.851];
            for(const edge of [-.41,.41])face(c,[tip,v(edge),[x-.18*k,y+1.64*k,z]],5);
          }
        }
        return;
      }
      const streetRise=z>10&&Math.abs(x-1.44)<.002?1.17:0;
      for(let i=0;i<6;i++){
        const t=i*2.398,v=1.06*k,a=x+Math.sin(t)*v,b=z+Math.cos(t)*v,h=k*(2.77+i*.296)+streetRise;
        tube(wood,[x-.107*k,(1.1+i*.29)*k+streetRise*.52,z],[a,h,b],.102*k,.053*k,6,1);
        ball(pick(leaves[s.season]),a,h,b,k*.82,k*.79,k*.87,5);
        for(let j=0;j<7;j++){
          const dir=j*2.4+i,scale=k*(.29+.153*Math.cos(j*4.32));
          ball(leaves[s.season][(i+j)%3],a+.75*k*Math.cos(dir),h+k*(.23* (j%4)-.38),b+.75*k*Math.sin(dir),scale*1.34,scale,scale*1.29,5);
        }
        if(snow)ball("#eeeedd",a,h+.712*k,b,.846*k,.357*k,.858*k,5);
      }
    }
    g.lantern=(x,y,z,h)=>{
      tube(metal,[x,y+.18,z],[x,h,z],.021,.021,8,3);
      tube("#ffdf90",[x,y-.141,z],[x,y+.141,z],.106,.136,8,4);
      tube(metal,[x,y+.133,z],[x,y+.261,z],.196,.051,8,3);
      tube(brass,[x,y-.203,z],[x,y-.139,z],.06,.142,8,3);
      for(const u of [-1,1])for(const v of [-1,1])tube(metal,[x+u*.08,y-.16,z+v*.08],[x+u*.1,y+.15,z+v*.1],.01,.01,5,3);
    };
    box(snow?"#d6e2db":"#9caf86",0,-.205,-9.32,125,.31,39,5);
    if(s.stage===3){
      for(const [x,w] of [[-25.575,73.85],[37.575,49.85]])box("#8a9c80",x,-.206,10.346,w,.31,.34,5);
    }
    box("#66969d",0,-.87,12,148,.63,130,8);
    box("#87a6a3",0,-.44,-36,145,.38,80,2);
    for(let j=0;j<19;j++){
      const a=j*2.53;
      const x=Math.sin(a)*37,z=Math.cos(a)*37;
      const col=pick(["#70928c","#7498a5","#587882"]),h=6+rand()*8;
      if(s.stage!==3)tube(col,[x,-3,z],[x+3,h,z],12.5,.35,9,2);
    }
    // 鋪面、兩側收邊與集水溝
    box("#8d8c81",0,-.057,4.65,45,.099,10.5,2);
    if(s.stage===3){
      // 現城讓磚縫在同一面上交錯延續。保留舊街的鋪面與地景亂數序列。
      box("#d5c7b0",0,-.045,2.885,44,.089,5.05,13);
      box("#b6afa0",0,-.045,7.26,44,.089,3.7,13);
      for(let i=0;i<12*37;i++)rand();
    }else for(let j=0;j<12;j++)for(let i=-18;i<19;i++){
      const c=pick(j>=7?["#b6b6a8","#b0afa1","#b3ab98"]:["#d8c9b5","#cdc0ae","#dbd1bc"]);
      box(c,i*1.192+(j%2)*.596,-.045,.718+j*.719,1.179,.089,.707,13);
    }
    for(const z of [5.416,9.14]){
      for(let i=-22;i<22;i++)box("#e7d1ae",i+.5,.002,z,.99,.031,.163,2);
      for(let i=-10;i<11;i++){
        box(metal,i*2,-.006,z-.165,.481,.028,.14,3);
        for(let k=0;k<7;k++)box("#899490",i*2+.068*k-.204,.009,z-.165,.023,.014,.14,3);
      }
    }
    for(let i=-11;i<=11;i++){
      const x=i*2;
      if(s.stage===3&&(x===12||x===-6))continue;
      box(cream,x,.455,10.12,.174,.958,.176,2);
      box(metal,x,.96,10.12,.24,.085,.24,3);
      if(i<11&&(s.stage!==3||x!==10&&x!==6&&x!==-8))for(const y of [.42,.839])beam(wood,[x,y,10.12],[x+2,y,10.12],.088);
    }
    // 藍窗前的看水臺繞過兩跨欄杆，站在街邊時第三人稱能看見靴子和地面。
    if(s.stage===3){
      box(wood,-6,-.167,10.41,4.11,.184,2.32,1);
      for(let j=0;j<10;j++)box(j%2?"#b48855":"#b88458",-6,-.045,9.371+j*.229,4.08,.086,.223,1);
      for(const a of [-8,-4]){
        for(const x of a===-8?[a,-6]:[a]){
          box(cream,x,.29,11.557,.177,1.284,.176,2);
          box(metal,x,.967,11.557,.244,.085,.236,3);
          box(brass,x,.858,11.557,.199,.047,.197,3);
        }
        for(const y of [.396,.865])beam(wood,[a,y,10.116],[a,y,11.568],.082);
        beam(metal,[a,-.26,10.377],[a,-.085,11.548],.103,.11,3);
      }
      for(const y of [.396,.865])beam(wood,[-8,y,11.559],[-4,y,11.559],.086);
      for(let j=0;j<10;j++){
        const x=-7.81+j*.402;
        for(const a of [-1,1])beam(metal,[x,.412,11.557],[x+.177*a,.846,11.557],.037,.041,3);
        tube(brass,[x,.413,11.49],[x,.413,11.617],.046,.047,8,3);
      }
    }
    box("#56a8b7",0,-.43,16,s.stage===3?82:58,.16,s.stage===3?12.76:12.3,8);
    if(s.stage===3){
      // 灰磚後巷由兩處拐角接回沿河大道。從工坊走向塔樓不必繞過水池。
      box("#938b78",0,-.061,-5.96,41,.091,2.27,2);
      for(let i=-17;i<17;i++)for(let j=0;j<3;j++)
        box(j===1?"#beb7a6":"#b4ac9a",i*1.19+.592,-.047,-6.67+j*.711,1.18,.082,.7,2);
      for(const a of [-1,1])for(let i=0;i<8;i++){
        box("#bdaf9a",a*(a===1?9.87:10.13),-.045,-4.49+i*.635,2.37,.083,.625,2);
        box("#ede0bf",a*(a===1?10.98:11.2),-.029,-4.49+i*.635,.14,.085,.625,2);
      }
      for(let i=0;i<8;i++)box("#bcaf9b",0,-.047,-7.39-i*.69,3.94,.085,.681,2);
    }
    // 塔前環帶、六處放射收邊與進出方向，用同一種黃銅指向沿河步道。
    if(s.stage===3){
      const edge=(r,t,y)=>[14.7+r*Math.cos(t),y,6.7+r*Math.sin(t)];
      for(let i=0;i<48;i++){
        const a=i*Math.PI/24,b=a+Math.PI/24;
        face(i%2?"#94b2b1":"#8ba4ad",[edge(1.63,a,.024),edge(2.21,a,.024),edge(2.21,b,.024),edge(1.63,b,.024)],2);
        beam(cream,edge(2.25,a,.02),edge(2.25,b,.02),.08,.042,2);
        if(i%4===0)face(brass,[edge(1.65,a-.09,.026),edge(2.18,a,.026),edge(1.65,a+.09,.026)],3);
      }
      for(const x of [-15.22,-4.98,0,6,14.42]){
        for(let i=0;i<4;i++){
          const z=4.99-i*.32;
          for(const a of [-1,1])beam(brass,[x+.13*a,.009,z+.053],[x,.009,z-.058],.037,.014,3);
        }
      }
    }
    // 台地後緣連拱與遠近兩排山林。
    if(s.stage!==3)for(let i=0;i<22;i++){
      const r=s.stage===3?33:29;
      const a=i*.29,x=Math.cos(a)*r,z=Math.sin(a)*r;
      const b=(i+1)*.29,ex=Math.cos(b)*r,ez=Math.sin(b)*r;
      const high=5.71;
      box("#708387",x,2.16,z,1.17,7.12,1.18,2);
      beam(metal,[x,high,z],[ex,high,ez],.741,.38,3);
      beam("#9fb6b1",[x,high+.258,z],[ex,high+.258,ez],.871,.164,2);
      const arc=t=>[x+(ex-x)*t,1.85+3.459*Math.sqrt(1-(t*2-1)**2),z+(ez-z)*t];
      for(let j=0;j<12;j++)beam(metal,arc(j/12),arc((j+1)/12),.422,.363,3);
    }
    for(let i=-7;i<=7;i++){
      const x=i*4.36,y=4+rand()*8,z=(s.stage===3?-32:-22)-rand()*7;
      const c=pick(["#8aa4a7","#789b99","#789499"]);
      if(s.stage!==3)tube(c,[x,-1,z],[x-.7,y,z],6.1,.26,7,2);
    }
    // 台地外遠處的雙肋鋼拱
    if(s.stage!==3)for(const z of [-19,-17]){
      const pt=i=>[21*Math.sin(i*.09),-1+17*Math.cos(i*.09),z];
      for(let i=-17;i<17;i++){
        beam(metal,pt(i),pt(i+1),.36,.275,3);
        if(z===-19){
          beam(metal,pt(i),[...pt(i).slice(0,2),-17],.12,.12,3);
          beam("#728793",pt(i),[...pt(i+1).slice(0,2),-17],.087,.087,3);
        }
      }
    }
    for(const [x,z,k] of [[-22.45,2.91,1.285],[-2.83,-3.6,.88],[3.31,-4.2,.87],[12.7,-14.72,1.51],[-8,-14.69,1.6],[7,-15.6,1.2],[-14,-15,1.71],[-1.61,-15.38,1.3],[-10,10.24,.93],[s.stage===3?1.44:4.66,10.24,.86]])tree(x,s.stage===3&&z< -14?-27.5:z,k);
    for(const x of s.siteVisit?[-10.956,3.48,8.932]:[-10.956,-2.18,3.48,8.932]){
      tube(metal,[x,0,5.25],[x,2.95,5.25],.068,.043,10,3);
      tube(metal,[x,.01,5.25],[x,.36,5.25],.16,.1,10,3);
      beam(metal,[x-.35,2.956,5.25],[x+.35,2.956,5.25],.083,.087,3);
      g.lantern(x+.285,2.56,5.25,2.93);
    }
    for(let i=0;i<17;i++){
      const z=i*1.41-10.49;
      const x=-23.68-(i%3)*.78;
      if(s.stage===3){
        if(i%3===0)tree(-33,z,.894+rand()*.751);
        if(i%2)tree(37,z,1.09+rand()*.659);
      }else{
        tree(x,z,.66+rand()*.79);
        if(i%2)tree(-x,z,1.03+rand()*.49);
      }
    }
    for(let i=0;i<38;i++){
      const a=rand()*42-21,b=9.45+rand()*.38;
      if(s.stage===3&&(a>5.652&&a<14.9||a> -8.34&&a< -3.72))continue;
      const leaf=pick(leaves[s.season]);
      if(s.goods?.bench==="tree"&&Math.abs(a-.386)<1.464&&b<9.664)continue;
      ball(leaf,a,.17,b,.32,.29,.21,5);
      ball(s.season===2?"#f1ae48":"#fff5de",a+.12,.433,b,.096,.093,.104,5);
    }
    // 圖冊早期只有草坡、界樁和回光，不會投影現城家屋。
    const markerX=-2.95;
    box("#b4a995",markerX,.472,2.78,.48,1,.42,2);
    box(metal,markerX,.99,2.78,.53,.097,.47,3);
    g.onSky(({signal})=>{
      for(let i=0;i<2;i++)tube(i<signal?"#fff09c":metal,[markerX-.1+i*.2,.768,2.99],[markerX-.1+i*.2,.768,3.03],.065,.065,12,i<signal?4:3);
    });
    if(s.stage===0){
      for(const [x,z] of [[-3.68,3.06],[-2.19,2.57],[-1.82,3.32],[-4.1,2.77],[-3.89,2.41]]){
        ball("#928879",x,.068,z,.33,.24,.26,2);
        for(let j=0;j<9;j++)face(leaves[s.season][j%3],[[x+j*.043-.15,.01,z],[x+j*.043-.068,.01,z],[x+j*.08-.28,.23+rand()*.25,z+.12]],5);
      }
      return;
    }
    if(s.stage===1){
      for(const x of [-6.5,0])for(const a of [-1,1])for(const b of [-1,1]){
        box(wood,x+a*2.5,1.65,b*2.44,.159,3.31,.158,1);
        beam(oak,[x+a*2.5,3.31,b*2.44],[x,5.27,b*2.44],.169);
      }
      return;
    }
    bluePorch(g,env,s);
    // 側院石砌花台。支架、木輪、藤蔓與回收箱都留在同一街角。
    for(let i=0;i<3;i++){
      const x=[s.stage===3?-8.46:-10.34,-2.81,2.94][i],z=[s.stage===3?-3.84:-.09,1.34,1.21][i];
      box(wood,x,.194,z,.96,.428,2.136,1);
      box("#51443a",x,.407,z,.875,.02,2,2);
      for(const d of [-1,1])box(oak,x+d*.455,.408,z,.109,.12,2.21,1);
      for(let j=0;j<19;j++){
        const a=x+(rand()-.5)*.668,b=z+(rand()-.5)*1.857,h=.49+rand()*.32;
        for(let k=0;k<3;k++){
          const t=k*2.1+.31*j;
          face(pick(leaves[s.season]),[[a-.055,.412,b],[a+.055,.412,b],[a+.14*Math.cos(t),h,b+.193*Math.sin(t)]],5);
        }
        if(j%3===0){
          tube("#456c53",[a,.41,b],[a,h,b],.014,.008,5,5);
          ball(j%2?"#eee7b5":"#fab5a1",a,h,b,.054,.05,.048,5);
        }
      }
    }
    for(let i=0;i<9;i++)box(i%2?oak:wood,0,.19+i*.39,-5.041,4.1,.075,.126,1);
// 公用備料間。用牆上實物和施工草圖說明天窗與門扇，不新增選單或虛構互動。
    if(s.stage===3){
      const green="#327c78",blue="#315771",paper="#f5dfab",dark="#432f2b";
      // 以原有橫木前面為基準，突出尺寸以 mm 計。靠近的視點保留鏡頭淨空。
      const z=t=>-4.98+.001*t;
      const piece=(c,x,y,w,h,t,d,m=1)=>box(c,x,y,z(t-d*.5),w,h,d*.001,m);
      const stud=(x,y,t,r=.008)=>tube(brass,[x,y,z(t-4)],[x,y,z(t+3)],r,r*.87,8,3);
      const mark=(c,x,y,u,v,t,d=.008,m=3)=>beam(c,[x,y,z(t)],[u,v,z(t)],.004,d,m);
      const edge=(c,x,y,w,h,t,m=1)=>{
        const d=.011;
        for(const a of [-1,1]){
          piece(c,x+a*w*.5,y,d,h,t,5,m);
          piece(c,x,y+a*h*.5,w+d,d,t+1,5,m);
        }
      };
      // 做一扇有厚度的放樣窗。兩片藍綠玻璃各自入槽，黃銅插銷穿過中縫。
      piece(dark,0,1.68,1.386,1.578,13,13);
      piece("#a76539",0,1.68,1.338,1.53,31,20);
      piece(blue,0,1.665,1.24,1.405,38,10);
      edge("#f8cd86",0,1.665,1.272,1.434,39,3);
      for(const a of [-1,1]){
        piece("#217582",a*.281,1.524,.549,.995,42,7);
        for(let k=0;k<2;k++)for(let r=0;r<2;r++){
          const x=a*(.158+.234*k),y=1.294+.455*r;
          const pane=[["#438a9e","#91c7bc"],["#6ba3ad","#79b0be"]][r][k];
          piece(pane,x,y,.215,.422,49,9,62);
          edge("#e8ca89",x,y,.220,.43,53,3);
        }
        piece(green,a*.554,1.514,.072,1.044,53,18);
        piece("#166072",a*.019,1.527,.032,1.026,56,16);
        for(const y of [1.203,1.839]){
          piece("#b5884c",a*.57,y,.103,.054,62,10,3);
          tube(brass,[a*.594,y-.055,z(62)],[a*.594,y+.055,z(62)],.014,.014,8,3);
          stud(a*.538,y,63);
        }
      }
      piece(green,0,2.038,1.19,.065,57,24);
      piece("#183849",0,2.199,1.133,.245,43,8);
      // 橫楣三枚菱形與門頭的圖樣呼應。每片嵌料為實面，外圍有金屬壓條。
      for(let i=-2;i<=2;i++){
        const x=i*.222,y=2.195;
        const pt=[[x-.103,y],[x,y-.104],[x+.103,y],[x,y+.104]];
        face(i===0?"#f0bb5f":(i%2?"#619eab":"#8bbfa8"),pt.map(([a,b])=>[a,b,z(47)]),62);
        for(let k=0;k<4;k++)mark(brass,...pt[k],...pt[(k+1)%4],51,.012);
      }
      piece("#985f40",0,.953,1.503,.074,74,71);
      piece("#d19b61",0,1.004,1.519,.032,81,79);
      piece("#e9b668",0,.966,1.452,.012,77,4,3);
      piece(metal,0,1.52,.184,.08,60,20,3);
      for(const a of [-1,1]){
        piece(brass,.055*a,1.519,.028,.054,69,9,3);
        stud(a*.054,1.516,70,.007);
      }
      tube("#d39246",[-.077,1.498,z(70)],[.115,1.498,z(70)],.011,.011,9,3);
      tube(brass,[.109,1.497,z(70)],[.133,1.537,z(70)],.009,.01,9,3);
      // 下方三份以布帶收束的尺寸圖。小木牌是料號色籤。
      for(let i=-1;i<=1;i++){
        const x=i*.472;
        piece("#573b2b",x,.659,.46,.465,21,20);
        for(const a of [-1,1])piece(wood,x+a*.216,.666,.029,.402,59,43);
        piece("#b07648",x,.444,.458,.055,68,62);
        for(let j=-1;j<=1;j++){
          const A=x+j*.123,sz=.289+(i-j)*.031;
          piece(j<0?"#93ad96":j>0?"#aebfc3":paper,A,.472+sz*.5,.111,sz,37,20);
          piece(i===j?green:oak,A,.613,.104,.024,41,7);
        }
        piece(oak,x,.549,.419,.149,64,22);
        piece(metal,x,.548,.134,.062,69,8,3);
        piece(["#9cc799","#e2b178","#79b7be"][i+1],x,.548,.105,.043,73,6,0);
      }
      // 左為門窗師傅常用的放樣圖。外輪廓、剖切料厚、細部尺寸線和木尺都落在圖板上。
      const X=-1.249;
      piece("#845a42",X,1.998,.887,1.065,19,19);
      piece("#285e72",X,2.01,.764,.948,27,11,0);
      edge(paper,X,2.02,.696,.858,31,0);
      const chalk="#b8dad0",ink="#93beb9";
      for(let j=0;j<3;j++){
        const x=X-.178+j*.177;
        piece(chalk,x,2.05,.013,.514,32,5,0);
      }
      for(const y of [1.793,2.183,2.31])piece(chalk,X, y,.367,.013,34,5,0);
      for(const i of [-1,1])mark(ink,X,2.185,X+.176*i,2.303,36,.008,0);
      for(const i of [-1,1]){
        const a=X+i*.091;
        for(let k=0;k<2;k++){
          const x=a+i*.042;
          mark(chalk,x,1.862+.035*k,x-.095*i,1.959+.035*k,32,.007,0);
        }
      }
      piece(paper,X,1.723,.453,.006,33,6,0);
      for(const a of [-1,1])piece(paper,X+a*.178,1.734,.007,.059,34,6,0);
      piece(ink,X+.222,2.049,.007,.585,32,5,0);
      for(const v of [1.793,2.183,2.31])piece(ink,X+.226,v,.052,.006,33,6,0);
      piece("#daab63",X-.317,2.013,.059,1.092,48,26);
      for(let j=-8;j<=8;j++)piece(wood,X-.302,2.014+j*.059,j%4?.015:.031,.006,51,4);
      for(let i=-1;i<2;i++){
        piece("#d5ae6f",X+.131*i,2.458,.062,.089,45,28,3);
        stud(X+.131*i,2.463,45,.011);
      }
      // 右為色料、板材和玻璃樣本。相同光線下對照透色與木紋。
      const palette=[["#25506b","#37807d","#88bdae","#dee6c5"],["#894f3e","#b16e47","#cc9359","#edc38e"],["#477d9d","#55a2b0","#88b7bf","#e6b868"]];
      piece(wood,-X,2.00,.896,1.065,17,17);
      for(let j=0;j<3;j++){
        const y=1.646+j*.321;
        piece(dark,-X,y+.031,.789,.243,25,11);
        piece(oak,-X,y-.083,.859,.054,65,57);
        for(let k=0;k<4;k++){
          const x=-X+(k-1.5)*.188;
          piece(palette[j][k],x,y+.061,.152,.216,42,19,j===2?62:1);
          piece("#d6ba83",x,y-.043,.113,.031,54,15,3);
          stud(x,y-.039,54,.006);
        }
      }
      for(const s of [-1,1]){
        const x=s*1.27;
        for(const i of [-1,1]){
          piece("#a7774e",x+i*.494,1.865,.062,1.472,26,25);
          stud(x+i*.494,2.367,26,.015);
          stud(x+i*.494,1.599,26,.015);
        }
        piece("#6a4331",x,1.411,1.067,.091,70,69);
        piece("#c98957",x,1.468,1.129,.034,78,72);
        piece("#c39653",x,2.585,1.049,.064,55,55,3);
      }
      // 檐下的雙燈只向下照。本來的窗和門口主燈保持原位。
      piece("#5d3d32",0,2.714,3.697,.122,32,30);
      piece("#aa7044",0,2.759,3.749,.043,59,54);
      for(const a of [-1,1]){
        const x=a*.492;
        piece(metal,x,2.699,.296,.077,68,41,3);
        piece(brass,x,2.659,.319,.016,74,54,3);
        piece(g.dusk("#fff2c9","#ffd590",26,.21),x,2.629,.254,.044,69,27);
        for(const d of [-1,1])stud(x+.122*d,2.699,68,.012);
      }
    }

    for(const u of [-1,1])for(const z of [-1.08,-3.09]){
      box(wood,u*1.06,.618,z,.084,1.167,.076,1);
      box(wood,u*1.672,.618,z,.084,1.167,.076,1);
      box(oak,u*1.351,1.16,z,.971,.078,.157,1);
    }
    // 公用備料間向街道開放，垛料與雨棚讓入口和私宅可分辨。
    box("#d6ab72",0,.037,-2.66,4.179,.076,5.31,1);
    box(cream,0,1.62,-5.16,4.13,3.27,.13);
    for(const a of [-1,1]){
      // 連續檻牆接兩扇上懸氣窗，從對面的圖桌可以看見木料與公用走道。
      box("#87b8a5",a*2.04,.565,-2.583,.15,1.137,5.16,1);
      box("#87b8a5",a*2.04,2.942,-2.583,.15,.606,5.16,1);
      for(const y of [1.14,2.64])box(wood,a*2.04,y,-2.583,.203,.102,5.16,1);
      for(let k=1;k<=6;k++){
        const z=-.84*k;
        box(wood,a*2.04,1.608,z,.13,3.191,.107,1);
        if(k%3===1)beam(oak,[a*2.04,1.17,z-.81],[a*2.04,2.59,z],.094,.112);
        box("#ba8b5c",a*2.04,2.43,z+.42,.068,.058,.84,1);
        box("#4f8985",a*2.16,2.67,z+.42,.497,.082,.859,1);
      }
      box(wood,a*2.04,1.59,0,.21,3.28,.222,1);
      for(let i=0;i<6;i++)for(let j=i%2;j<4;j++)
        tube(i%2?oak:"#cf985a",[a*1.24+j*.14*a,.18+i*.217,-4.85],[a*1.24+j*.14*a,.18+i*.217,-.442],.102,.102,9,1);
      beam(wood,[a*1.01,3.15,0],[a*2.03,2.42,0],.151);
    }
    box(wood,0,3.14,0,4.55,.24,.21,1);
    for(const u of [-1,1]){
      if(s.goods?.bench==="porch"&&(u<0||s.goods.second))continue;
      const x=u*1.56;
      for(let i=0;i<5;i++)box(i%2?oak:wood,x,.148+i*.169,.149,1,.149,.624,1);
      for(const a of [-1,1]){
        box(wood,x+.458*a,.465,.475,.094,.92,.098,1);
        box(oak,x,.842,.289+a*.157,1.08,.067,.275,1);
      }
      beam(oak,[x-.429,.119,.491],[x+.429,.793,.491],.073);
      for(const j of [-1,1])tube(brass,[x+j*.38,.456+j*.29,.52],[x+j*.38,.456+j*.29,.539],.026,.026,6,3);
    }
    for(let j=0;j<16;j++)beam(j%2?"#5b8e88":"#699f91",[-2.236+j*.298,3.32,.83],[-2.236+j*.298,3.85,-5.45],.295,.12,3);
    for(let j=0;j<7;j++)beam(metal,[-2.239+j*.747,3.395,.848],[-2.239+j*.747,3.929,-5.466],.037,.05,3);
    // 屋面連續天窗，抬高的頂框和側壁在鳥瞰可定位備料間。
    for(const z of [-4.5,-3.85,-3.2,-2.55,-1.9]){
      const y=3.675-z*.0844;
      box(wood,0,y-.17,z,1.47,.346,.65,1);
      box("#76a7b3",0,y+.027,z,1.35,.048,.637,7);
      box(brass,0,y+.069,z-.309,1.49,.06,.054,3);
      for(const end of [-.73,.73])box(metal,end,y+.033,z,.064,.119,.661,3);
    }
    if(!s.siteVisit)g.lantern(0,2.75,.55,3.31);
    if(s.stage===3){
      drawTravelerHouse(g,s.house,s.cut);
      drawArcade(g,env,s);
      drawBellSquare(g,env,s);
      window.drawUpperStreet(g,env,s);
      window.drawValley(g,env,s);
      window.drawTowpath(g,env);
      window.drawStreetGarden(g,env,s);
      window.drawRiverwork(g,env,s);
      window.Slipway.quay(g);
      window.streetTrades(g,env,s);
      if(s.goods)StreetFittings.saved(g,s);
    }
    else if(!s.siteVisit)for(const a of [-1,1])for(const b of [-1,1]){
      box(wood,6+a*2.5,1.61,b*2.47,.18,3.26,.18,1);
      beam(oak,[6+a*2.5,3.26,b*2.47],[6,5,b*2.47],.149);
    }
  }
  return {light,periods,seasons,street};
})();
