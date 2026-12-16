"use strict";
// 0.5.1　從藍窗沿街向西，直達雙棚的建材行。座標只是背風坪的遊戲試排。
window.drawArcade = function drawArcade(g, env, s) {
  const oak="#be8354", pine="#795341", navy="#29495a", brass="#e1af56", ivory="#fff4d3";
  const slate="#617884", plum="#ac634b", jade="#488986", blue="#4b7898";
  const snow=s.season===3;
  const roofColors=[
    [blue,"#5586a2","#5986a6","#6c90aa"], [jade,"#68a09c","#579288","#6ca499"],
    [plum,"#c27c5d","#c98867","#b9755f"], [slate,"#758b99","#69818f","#8ba3a7"]
  ];
  const sides=[-1,1];

  // 北街向內轉的兩面工作窗。與本棟屋共牆，檐下放裝盆架和紙夾，地面到石階間保持暢通。
  function workWindow(x,z,w,d,h,west){
    const side=west?1:-1, middle=z-d*.5, edge=x+side*w*.5;
    const P=(a,y,b)=>[edge+side*b,y,middle-side*a];
    const B=(c,a,y,b,length,height,depth,m=1)=>g.box(c,...P(a,y,b),depth,height,length,m);
    const L=(c,p,q,r,thick=r,m=1)=>g.beam(c,P(...p),P(...q),r,thick,m);
    const T=(c,p,q,r,t=r,m=3,n=8)=>g.tube(c,P(...p),P(...q),r,t,n,m);
    const paint=west?"#29645d":"#345571",light=west?"#79b89a":"#87b2cd",frame=west?"#5a422c":"#623f33";
    const span=west?1.435:1.706;
    B("#263a44",0,1.64,.028,span*2,1.658,.076);
    for(let k=0;k<4;k++){
      const length=span*.5,u=length*(k-1.5);
      B(g.dusk(west?"#4998a2":"#7397af",k%3?"#f5b564":"#79a3ae",4),u,1.622,.081,length-.035,1.48,.034,7);
      B(creamPane(k),u,2.234,.11,length-.091,.247,.026,7);
      B(paint,u,1.592,.152,.028,1.51,.047);
      B(ivory,u,2.054,.151,length,.038,.046);
      B(frame,u,1.456,.119,length-.036,.051,.051);
      for(const s of sides)L(paint,[u,2.087,.143],[u+s*(length*.5-.064),2.358,.143],.023);
    }
    function creamPane(k){return g.dusk(k%2?"#89cbd3":"#aad2cc",k%2?"#ffedba":"#e8ce87",4)}
    for(let i=-2;i<=2;i++){
      const a=i*span/2;
      B(frame,a,1.665,.119,.074,1.65,.15);
      B(paint,a,1.64,.19,.061,1.586,.027);
      B(brass,a,2.049,.205,.084,.11,.024,3);
    }
    B(frame,0,2.443,.126,span*2+.172,.132,.229);
    B(oak,0,.876,.201,span*2+.26,.124,.419);
    B(brass,0,.867,.413,span*2+.188,.021,.014,3);
    for(let j=0;j<10;j++){
      const a=(j-4.5)*span*.2;
      B(j%3===0?light:paint,a,.681,.084,span*.2-.016,.249,.148);
      L(snow?"#e6ece7":j%2?paint:light,[a,2.854,.044],[a,2.574,.755],span*.2+.002,.052,2);
      B(j%2?paint:light,a,2.53,.736,span*.2,.104,.046,2);
      B(ivory,a,2.49,.763,span*.2-.013,.018,.018,2);
    }
    B(frame,0,2.564,.726,span*2+.125,.088,.084);
    B(brass,0,2.571,.777,span*2+.139,.036,.031,3);
    for(const a of sides){
      const u=span*a;
      B(paint,u,1.73,.133,.132,2.402,.214);
      B(frame,u,2.741,.371,.078,.072,.508);
      L(oak,[u,2.177,.143],[u,2.56,.681],.085);
      L(paint,[u,2.867,.034],[u,2.555,.779],.091);
      L(navy,[u*.857,.469,.085],[u*.857,.834,.377],.066,.071,3);
      for(const y of [.637,2.351])B(brass,u,y,.251,.155,.055,.053,3);
      const pipe=u*1.126;
      T(paint,[pipe,.217,.119],[pipe,h-.136,.119],.047);
      for(const y of [.286,1.122,2.44,h-.236])T(brass,[pipe,y,.119],[pipe,y+.077,.119],.063);
      T(paint,[pipe,.227,.119],[pipe,.123,.236],.047);
      B("#8e8b7f",pipe,.089,.133,.212,.115,.274,2);
    }
    // 牌面向巷口。吊片雙面都以銅銷穿入，留出門燈的光線。
    const u=-side*(span-.14);
    B(frame,u,2.549,.506,.071,.082,1.187);
    T(brass,[u,2.549,1.073],[u,2.549,1.174],.078,.084);
    for(const b of [.334,.959])T(brass,[u,2.541,b],[u,2.261,b],.018);
    const loc=P(u,2.124,.65);
    Waymarks.plaque(g,west?40:41,loc[0],loc[1],loc[2]+.061,1.008,.339);
    const v=side*(span-.093);
    T(paint,[v,2.522,.547],[v,2.16,.547],.02);
    T(navy,[v,2.238,.547],[v,2.117,.547],.056,.162);
    T(g.dusk("#fff8cb","#fff2a3",4),[v,1.856,.547],[v,2.121,.547],.113,.146,4);
    T(brass,[v,1.809,.547],[v,1.857,.547],.052,.122);
    if(west){
      B(paint,0,1.536,.253,1.728,.081,.293);
      for(const a of sides)L(paint,[a*.773,1.31,.134],[a*.773,1.516,.344],.042);
      for(let j=0;j<10;j++){
        const top=j>5,a=(top?j-7.5:j-2.5)*.419,base=top?1.581:.945;
        const c=j%3===1?ivory:j%3?plum:"#ba7243";
        const m=top?.806:1,b=.278;
        T("#654937",[a,base-.011,b],[a,base+.007,b],.113*m,.104*m,1);
        T(c,[a,base,b],[a,base+.192*m,b],.086*m,.133*m,2);
        T(c,[a,base+.178*m,b],[a,base+.212*m,b],.146*m,.142*m,2);
        T("#513f33",[a,base+.212*m,b],[a,base+.218*m,b],.124*m,.123*m,2);
        if(j%4===1){
          B(ivory,a,base+.099,.401,.1,.076,.017,2);
          B(j===1?jade:plum,a,base+.102,.414,.069,.021,.011,2);
        }
        const y=base+.21*m;
        for(let n=0;n<7;n++){
          const a1=n*2.397+j,co=Math.cos(a1),si=Math.sin(a1);
          const len=m*(.143+.073*Math.sin(n+j)),t=.053*m;
          const p=(u,v,h)=>P(a+u*co-v*si,y+h,b+u*si+v*co);
          const tip=p(len,0,m*(.169+.102*Math.cos(n-j)));
          for(const d of sides)g.face(snow&&n%4===1?"#c1d6c4":d<0?"#407b50":s.season===2?"#b8ad47":"#8dc55f",
            [p(0,0,0),p(len*.47,t*d,len*.718),tip,p(len*.532,0,len*.817)],11);
        }
      }
    }else{
      // 夾上挑高的乾紙，紙角微折，印章在有蓋的木格裡。
      for(const a of sides)T(brass,[a*1.32,1.912,.156],[a*1.32,1.969,.358],.027);
      T(pine,[-1.32,1.969,.357],[1.32,1.969,.357],.016);
      for(let i=0;i<6;i++){
        const a=(i-2.5)*.431,h=1.473+(i%3)*.044,c=[ivory,"#f3d3a2","#cef0de"][i%3];
        const p=(x,y,z)=>P(a+x,y,z);
        g.face(c,[p(-.161,2,.36),p(.161,2,.36),p(.161,h+.089,.314),p(-.161,h+.105,.314)],2);
        g.face(c,[p(-.161,h+.105,.314),p(.161,h+.089,.314),p(.161,h,.375),p(-.161,h,.375)],2);
        B(oak,a,1.982,.391,.053,.157,.044);
        B(brass,a,1.999,.416,.066,.042,.024,3);
        B(paint,a,1.833,.363,.212,.017,.012,2);
        for(let j=0;j<=i%3;j++)B("#766457",a-.022,1.788-j*.047,.353,.161-j*.026,.011,.012,2);
        B(plum,a+.073,h+.045,.38,.059,.053,.009,2);
      }
      const pocket=s.goods?.paper;
      if(pocket)PaperWindow.draw(g,pocket,P,B,L,T);
      for(let i=0;i<3;i++){
        if(i===1&&pocket?.cabinet)continue;
        const a=(i-1)*.869;
        B(frame,a,1.054,.242,.797,.215,.327);
        B(oak,a,1.052,.41,.708,.146,.028);
        B(brass,a,1.052,.438,.142,.033,.046,3);
        for(let j=0;j<=i;j++)B(j%2?"#d5dfc4":ivory,a+.033*Math.sin(j),1.187+j*.051,.266,.632,.034,.262,2);
      }
    }
    if(west)for(const a of sides){
      const j=.695*a;
      B(paint,j,4.021,.072,1.086,1.36,.15);
      B(creamPane(a),j,4.022,.159,.947,1.227,.033,7);
      B(ivory,j,4.022,.206,.048,1.29,.044);
      B(ivory,j,4.177,.207,1.05,.052,.048);
      B(frame,j,3.307,.141,1.228,.117,.34);
    }
  }

  // 每戶以自家門牆正中作原點；轉角的短鋪朝東，其餘朝南。
  function row(x,z,w,d,h,rise,style,index,east=false) {
    const paint=roofColors[style], trim=[navy,"#355d5c",pine,"#424f61"][style];
    const stucco=["#f8e6c4","#e6efd9","#f4ceab","#dfe9e1"][style];
    const at=(u,y,v)=>east?[x+v,y,z-u]:[x+u,y,z+v];
    const b=(c,u,y,v,a,t,k,m=1)=>g.box(c,...at(u,y,v),east?k:a,t,east?a:k,m);
    const bm=(c,A,B,width,thick=width,m=1)=>g.beam(c,at(...A),at(...B),width,thick,m);
    const face=(c,points,m=2)=>g.face(c,points.map(p=>at(...p)),m);
    const tube=(c,A,B,r,n=8,m=3)=>g.tube(c,at(...A),at(...B),r,r,n,m);
    const upper=h>5, annex=index===7, merchant=index===6||annex;
    const half=w/2, over=.205, eave=half+over;
    const ridge=h+rise, slope=rise/half, yAt=u=>ridge-Math.abs(u)*slope;
    const front=.31, back=-d-.18;
    const pane=i=>i%3===1?"#80b8c3":g.dusk("#80b8c3","#ffda88",4);
    function windowFrame(u,y,width,t,num,v=0) {
      b(trim,u,y,v+.029,width+.15,t+.16,.12);
      b(pane(num+index),u,y,v+.098,width,t,.033,7);
      b(ivory,u,y,v+.124,.053,t,.042);
      b(ivory,u,y+t*.102,v+.123,width,.05,.046);
      b(trim,u,y-t*.5-.098,v+.112,width+.31,.106,.284);
      if(num%2===0&&!merchant) {
        for(const a of sides){
          const p=u+a*(width/2+.205);
          b(paint[0],p,y,v+.064,.26,t+.15,.086);
          for(const q of sides)b(trim,p,y+q*t*.32,v+.117,.253,.055,.037,3);
        }
      }
    }
    // 牆腳、過梁與嵌入的窗格分開，黃昏只點亮部分住家。
    // 兩側支巷各有一段台地穿堂。上層仍屬原房屋，後方為遠景，遮欄和通行線對齊。
    const passage=index===1||index===4;
    if(passage){
      const warm=index===1,inner=warm?1:-1,edge=warm?jade:plum;
      const sill=2.794,mid=-d/2;
      b(stucco,0,(h+sill)/2,mid,w,h-sill,d,2);
      b(pine,0,sill-.067,mid,w-.066,.127,d-.04);
      b("#b7ab8e",0,.105,mid,w+.051,.248,d+.067,2);
      // 中間能看到另一側苗台和高街，窗外工作的銅件沿樑柱往內側的石階延伸。
      for(const side of sides){
        const outer=side*(half-.28),slot=side*(half-.16);
        b(stucco,slot,1.44,mid,.314,2.83,d-.026,2);
        b(slate,slot,.304,mid,.428,.323,d+.09,2);
        for(const t of [.06,mid,-d]){
          b(trim,outer,1.466,t,.225,2.78,.228);
          b(brass,outer,.46,t,.251,.109,.274,3);
          b(stucco,outer,.298,t,.323,.355,.342,2);
          b(trim,outer,2.478,t,.318,.205,.292);
          bm(trim,[outer,1.917,t],[outer-side*.83,2.614,t],.136,.154);
          b(oak,outer-side*.23,2.537,t,.844,.08,.258);
        }
        const shelf=outer-side*.238;
        b(oak,shelf,.938,mid,.594,.096,d-.51);
        b(trim,shelf,.879,mid,.571,.041,d-.48);
        for(let k=0;k<6;k++){
          const a=.114+.019*((index+k)%3),z0=-.604-k*(d-1.25)*.2;
          if(warm){
            tube(k%2?plum:pine,[shelf,.987,z0],[shelf,1.203,z0],a,10,2);
            tube(brass,[shelf,1.167,z0],[shelf,1.207,z0],a+.022,10,3);
            for(let n=0;n<5;n++){
              const t=n*2.399+k,h=1.355+.103*Math.sin(n+k);
              face(n%2?"#458871":"#9eb567",[[shelf,1.188,z0],[shelf+.204*Math.cos(t),h,z0+.216*Math.sin(t)],[shelf+.064,1.22,z0+.031]],11);
            }
          }else{
            tube(k%2?navy:jade,[shelf,.986,z0],[shelf,1.279,z0],a,12,7);
            tube(brass,[shelf,1.268,z0],[shelf,1.307,z0],a+.016,12,3);
            tube(ivory,[shelf,1.281,z0],[shelf,1.384,z0],a*.48,10,2);
          }
        }
        if(side===inner){
          const u=outer-side*.18;
          for(let j=0;j<6;j++){
            b(j%2?trim:edge,u,1.679,-d+.287+j*.461,.22,.349,.321);
            b(brass,u-side*.124,1.679,-d+.287+j*.461,.039,.051,.066,3);
          }
        }
      }
      for(const t of [.06,mid,-d]){
        b(trim,0,2.603,t,w-.165,.206,.207);
        b(brass,0,2.524,t+.112,w-.227,.025,.023,3);
      }
      for(let j=-3;j<=3;j++)b(oak,j*.408,2.668,mid,.076,.092,d-.075);
      // 兩道銅管穿堂而過，各自到內院轉折；門楣下收發採光院送來的物件。
      for(const side of sides){
        const u=side*(half-.479);
        tube(edge,[u,2.338,-d],[u,2.338,.112],.068,9,3);
        for(const v of [-d,-d*.72,-d*.45,-d*.15,.08])tube(brass,[u,2.338,v-.04],[u,2.338,v+.032],.084,9);
        tube(brass,[u,2.349,.112],[u,2.665,.112],.036,8);
      }
    }else{
      b(stucco,0,h/2-.046,-d/2,w,h+.092,d,2);
      b("#a69a87",0,.214,-d/2,w+.13,.54,d+.11,2);
    }
    for(const edge of sides) {
      const u=edge*(half-.048);
      b(trim,u,h/2,.022,.146,h,.156);
      b(trim,u,h/2,-d,.148,h,.123);
      b(trim,u,.485,-d/2,.19,.14,d+.22);
      if(upper)b(trim,u,2.765,-d/2,.197,.18,d+.24);
      if((index===2&&edge===1)||(index===3&&edge===-1)){
        workWindow(x,z,w,d,h,index===2);
        continue;
      }
      // 端面沿小巷有實際的開窗與窗沿。
      if(!east) for(const y of upper?[1.58,4.08]:[1.59]){
        const offset=-d*(.41+(index%3)*.09);
        b(trim,edge*half,y,offset,.106,1.33,.94);
        b(pane(index),edge*(half+.062),y,offset,.025,1.18,.8,7);
        b(ivory,edge*(half+.087),y,offset,.04,1.22,.053);
        b(ivory,edge*(half+.087),y+.18,offset,.04,.057,.81);
      }
    }
    for(const y of upper?[.48,2.765,h-.05]:[.48,h-.05])if(!passage||y>.49)b(trim,0,y,.052,w+.111,.145,.152);
    if(east) {
      // 轉角採買小窗，吊起的木板成為雨眉，框後是深色貨架。
      b(pine,0,1.59,.065,3.1,1.72,.15);
      b("#433b38",0,1.59,.15,2.92,1.56,.06);
      for(const y of [.87,1.46,2.03]){
        b(oak,0,y,.271,3.08,.084,.435);
        for(let j=0;j<7;j++){
          const u=(j-3)*.365;
          const a=.21+.05*((j+Math.round(y*10))%4);
          tube([jade,ivory,plum,brass][j%4],[u,y+.042,.26],[u,y+a,.26],.118,8,2);
          tube(oak,[u,y+a,.26],[u,y+a+.055,.26],.122);
          tube(brass,[u,y+a-.023,.26],[u,y+a+.009,.26],.126);
          const tag=y+.046+(a-.046)*.5;
          b(ivory,u,tag,.376,.133,.095,.013,0);
          b([navy,jade,plum][j%3],u,tag,.384,.068,.023,.007,0);
        }
      }
      for(const side of sides)bm(oak,[1.46*side,1.96,.18],[1.46*side,2.38,.64],.074);
      for(let i=0;i<11;i++)bm(i%2?ivory:jade,[(i-5)*.305,2.54,.071],[(i-5)*.305,2.36,.72],.302,.067);
    } else {
      if(!passage){
        const du=merchant?(annex?-.91:1.29):w*(index%2?.222:-.222);
        b(trim,du,1.19,.071,1.19,2.34,.15);
        b(merchant?oak:paint[0],du,1.159,.155,.968,2.12,.041);
        for(const y of [.324,.98,2.079])b(trim,du,y,.193,.964,.078,.062);
        b("#b9dcd8",du,1.547,.189,.678,.688,.048,7);
        b(ivory,du,1.55,.224,.035,.707,.032);
        b(ivory,du,1.55,.224,.681,.035,.032);
        tube(brass,[du+.346,.92,.214],[du+.346,.92,.28],.055);
        b("#cfbda4",du,.047,.253,1.485,.148,.443,2);
        windowFrame(merchant?(annex?.71:-.675):-du*.885,1.54,merchant?1.38:.935,1.178,3);
      }
      if(upper){
        for(const a of sides){
          const u=a*w*.244;
          windowFrame(u,(2.75+h)/2,.896,1.18,index+a+3);
        }
        b(trim,0,(h+2.73)/2,.021,.122,h-2.73,.14);
        if(index===2||index===4||index===6) {
          const uw=w*.39;
          b(oak,0,3.014,.356,uw*2,.119,.716);
          for(const sign of sides){
            bm(trim,[sign*uw*.92,2.44,.103],[sign*uw*.92,3.01,.613],.096);
            b(trim,sign*uw,3.459,.347,.095,.09,.696);
            b(trim,sign*uw,3.453,.684,.106,.829,.1);
          }
          for(let j=-6;j<=6;j++)b(trim,j*uw/7,3.435,.679,.042,.744,.048);
          b(trim,0,3.847,.684,2*uw+.173,.095,.118);
        }
      }
    }

    // 兩側瓦面以錯縫分片，朝前的端面用墀頭、三角木、閣樓氣窗收口。
    for(const v of [0,-d]){
      face(stucco,[[-half,h,v],[half,h,v],[0,ridge,v]]);
      const depth=v===0?v+.044:v-.044;
      b(trim,0,h+rise*.472,depth,.129,rise*.95,.126);
      for(const a of sides)bm(trim,[a*half*.77,h,depth],[0,h+rise*.72,depth],.089);
    }
    if(rise>1.5)windowFrame(0,h+.573,.537,.52,1,.084);
    const steps=merchant?10:7,cols=merchant?10:8;
    for(const side of sides){
      const p=(k,v,off=0)=>[side*k*eave,yAt(k*eave)+off,v];
      face(trim,[p(0,back),p(1,back),p(1,front),p(0,front)]);
      for(let i=0;i<steps;i++){
        const k=i/steps,t=(i+1)/steps;
        const cut=j=>back+(front-back)*Math.min(1,Math.max(0,(j-(i%2)*.5)/cols));
        for(let j=0;j<cols+i%2;j++){
          const v=cut(j)+.005,q=cut(j+1)-.005;
          const c=snow&&i<steps-1?"#ebf1e9":paint[(index+j*j*3+i+j*2)%4];
          face(c,[p(k,v,.042),p(k,q,.042),p(t,q,.082),p(t,v,.082)]);
        }
        face(trim,[p(t,back,.038),p(t,front,.038),p(t,front,.082),p(t,back,.082)],1);
      }
      bm(trim,p(1,front),p(1,back),.146,.164);
      bm(trim,p(1,front),p(0,front),.178,.169);
      bm(paint[2],p(1,front+.086,.022),p(0,front+.086,.022),.038,.093);
      bm(trim,p(1,back),p(0,back),.122,.134);
      if((index===0||index===3||index===6||index===8)&&side===1){
        const v=-d*.364;
        const coords=(k,z)=>p(k,z,.147);
        face("#89bcd4",[coords(.267,v-.438),coords(.692,v-.438),coords(.692,v+.438),coords(.267,v+.438)],7);
        for(const n of [-1,0,1])bm(brass,coords(.245,v+.44*n),coords(.715,v+.44*n),.064,.075,3);
        for(const k of [.265,.692])bm(trim,coords(k,v-.47),coords(k,v+.47),.087,.098);
      }
    }
    tube(trim,[0,ridge+.068,back-.075],[0,ridge+.068,front+.092],.126,8,2);
    if(index!==3&&index!==7){
      const c=(index%2?.52:-.64),v=-d*(index%2?.29:.68),t=ridge+.47;
      b("#bd8871",c,t-.932,v,.446,1.864,.504,2);
      b(ivory,c,t-.153,v,.497,.091,.589,2);
      b(trim,c,t,v,.566,.158,.652,2);
      b("#413f42",c,t+.081,v,.31,.047,.369,2);
    }
  }

  // 北街各家退縮不同，兩側建築和庭院均不越入正中的公共巷道。
  const homes=[
    [-14.52,-8.03,3.68,4.12,3.38,1.74,2],
    [-10.10,-7.62,4.36,4.75,5.72,1.31,0],
    [-4.78,-8.49,4.71,3.87,5.52,2.12,1],
    [4.61,-7.7,4.31,4.61,3.62,1.89,0],
    [9.55,-8.57,4.81,3.84,6.17,1.68,3],
    [15.02,-7.58,4.68,4.4,5.63,1.92,2]
  ];
  homes.forEach((args,i)=>row(...args,i));
  row(-17.27,0,4.03,4.49,5.71,1.84,0,6);
  row(-13.177,0,3.846,3.752,3.62,1.17,1,7);
  row(-18.61,6.55,4.04,2.035,3.285,1.327,2,8,true);

  const {box,beam,tube,face,ball}=g;
  function lamp(x,y,z,top){
    tube(navy,[x,y+.135,z],[x,top,z],.014,.014,6,3);
    tube(g.dusk("#ffefbc","#ffe295"),[x,y-.155,z],[x,y+.138,z],.121,.148,6,4);
    tube(brass,[x,y-.202,z],[x,y-.149,z],.054,.141,6,3);
    tube(navy,[x,y+.128,z],[x,y+.259,z],.178,.055,6,3);
    for(const a of sides)beam(navy,[x+a*.116,y-.153,z+.044],[x+a*.137,y+.134,z+.054],.019,.019,3);
  }
  function planter(x,y,z,n) {
    const w=n*.226;
    box(pine,x,y+.114,z,w,.228,.29,1);
    box(oak,x,y+.213,z,w+.056,.057,.328,1);
    box(snow?"#f6f8ee":"#503f34",x,y+.25,z,w-.034,.036,.247,2);
    for(let i=0;i<n;i++){
      const X=x+.226*(i-(n-1)*.5);
      for(let j=0;j<5;j++){
        const a=j*2.4+i*.94,h=.351+(j%3)*.057;
        const p=[X+.18*Math.cos(a),y+h,z+.208*Math.sin(a)];
        for(const v of sides)face(s.season===2?"#b3863f":j%2?"#528361":"#97b174",
          [[X,y+.253,z],[X+.054*v,y+h-.038,z+.084*Math.sin(a)],p],5);
      }
      if(!snow&&i%2===0)ball(s.season===2?brass:["#ed9787","#fff7c7","#c8b5ea"][i%3],
        X,y+.445,z+.11,.072,.067,.074,5);
    }
  }
  for(const i of [0,2,4]){
    const [x,z,w]=homes[i],v=-7.177,door=x-w*.222;
    const a=door+.698,b=x+w*.498;
    box("#ad9b86",(a+b)/2,.116,v,b-a,.342,.19,2);
    for(let j=0;j<=6;j++){
      const u=a+(b-a)*j/6;
      box(pine,u,.546,v,.092,.702,.098,1);
      box(oak,u,.912,v,.117,.062,.118,1);
    }
    box(oak,(a+b)/2,.776,v,b-a+.122,.091,.113,1);
    box(pine,b,.46,(v+z)/2,.109,.891,v-z,1);
    planter((a+b)*.5,.014,(v+z+.21)/2,Math.floor((b-a)*3));
    for(const u of [door-.681,door+.681]){
      box("#c6ae8e",u,.32,v,.192,.722,.195,2);
      box(navy,u,.701,v,.223,.076,.219,3);
      tube(brass,[u,.738,v],[u,.839,v],.086,.033,6,3);
    }
    box("#bfa88d",door-.681,.171,(v+z)/2,.153,.422,v-z,2);
    for(let j=0;j<3;j++)box("#ead4ac",door,.025,z+(v-z)*(j+.5)/3,1.12,.098,(v-z)/3-.018,2);
  }
  for(const i of [2,4]){
    const [x,z]=homes[i];
    planter(x,3.885,z+.674,6);
  }
  // 西側建材行的兩扇進料門朝向後巷，門前不堆貨。
  for(const [x,z] of [[-17.27,-4.49],[-13.177,-3.752]]){
    const span=4.887+z;
    for(let i=-1;i<=1;i++)box(i?"#c1b49c":"#c7bda5",x+i*.659,.003,z-span*.5,.65,.08,span,2);
    box(pine,x,1.184,z-.041,1.688,2.43,.14,1);
    for(const a of sides){
      const u=x+a*.383;
      box(oak,u,1.158,z-.132,.74,2.261,.101,1);
      for(const y of [.236,1.426,2.126])box(navy,u,y,z-.196,.695,.092,.044,3);
      box("#8eb7b1",u,1.773,z-.194,.534,.502,.051,7);
      box(ivory,u,1.773,z-.225,.045,.5,.027,1);
      tube(brass,[x+a*.134,1.086,z-.163],[x+a*.134,1.086,z-.26],.047,.047,8,3);
    }
    beam(jade,[x,2.62,z],[x,2.48,z-.469],1.973,.083,1);
    for(const a of sides)beam(pine,[x+a*.92,2.147,z-.083],[x+a*.92,2.526,z-.435],.08);
  }
  // 轉角靠窗一排陶罐，側面收邊留下辨識路口的燈與葉盒。
  planter(-19.681,.004,8.705,6);
  beam(pine,[-18.62,2.8,8.269],[-17.988,2.8,8.269],.089);
  lamp(-18.077,2.213,8.269,2.81);

  // 雙棚對接處高起一面工匠商幟。正中保留通往櫃檯的採買路徑。
  const hub=-15.234;
  const posts=[-19.156,-16.762,-13.712,-11.308];
  // 雙開間下的嵌磚與縫間落水管，從巷口辨認店家的範圍。
  box("#a79079",hub,.008,1.45,8.2,.099,2.729,2);
  for(let i=-7;i<=7;i++)for(let j=0;j<5;j++){
    const border=j===4||Math.abs(i)===7;
    box(border?((i+j)%2?"#92b4ab":"#68918a"):(i-j)%2?"#d6bc95":"#ead7b6",
      hub+i*.546,.051,1.445+(j-2)*.543,.535,.048,.534,2);
  }
  box("#54565a",-15.196,1.769,-1.721,.196,3.559,3.495,1);
  tube(navy,[-15.201,.048,.184],[-15.201,3.563,.184],.104,.104,10,3);
  for(const y of [.21,1.42,2.86])tube(brass,[-15.201,y,.184],[-15.201,y+.069,.184],.117,.117,10,3);
  for(const x of posts){
    box("#a39982",x,.154,2.449,.29,.412,.289,2);
    box(pine,x,1.475,2.449,.142,2.38,.16,1);
    box(oak,x,2.523,2.449,.22,.134,.211,1);
    box(navy,x,.414,2.449,.165,.148,.184,3);
    for(const side of sides){
      if(x+side*.509<posts[0]||x+side*.509>posts[3])continue;
      beam(oak,[x,2.028,2.449],[x+side*.56,2.56,2.449],.091);
    }
    beam(pine,[x,2.068,2.43],[x,2.718,1.818],.102);
    beam(pine,[x,3.086,.06],[x,2.555,2.653],.135);
  }
  for(const [y,z] of [[2.591,2.484],[3.052,.206]])box(pine,hub,y,z,8.302,.135,.132,1);
  for(let i=0;i<21;i++){
    const x=hub+(i-10)*.396;
    const cloth=i%2?(i<10?"#5d9b9e":"#5784a2"):ivory;
    const strip=[[-.006,3.206],[.911,2.919],[1.935,2.769],[2.794,2.673]];
    for(let n=0;n<3;n++){
      const [z0,y0]=strip[n],[z1,y1]=strip[n+1];
      beam(cloth,[x,y0,z0],[x,y1,z1],.395,.042,0);
    }
    const edge=(v,h)=>[x+v,2.685-h,2.794];
    face(cloth,[edge(-.198,0),edge(.198,0),edge(.198,.143),edge(.118,.235),edge(0,.262),edge(-.118,.235),edge(-.198,.143)],0);
    if(snow)face("#ecf0ec",[[x-.191,2.961,.924],[x+.191,2.961,.924],[x+.181,2.821,1.935],[x-.182,2.802,1.886]],5);
  }
  lamp(-16.268,2.104,2.392,2.61);
  lamp(-14.207,2.104,2.392,2.61);
  for(const x of [posts[0],posts[3]]){
    tube(brass,[x,2.425,2.485],[x,2.425,2.761],.026,.026,8,3);
    for(let i=0;i<4;i++){
      const h=2.477-i*.144;
      tube(brass,[x,h-.126,2.735],[x,h+.016,2.735],.011,.011,6,3);
      tube(i%2?jade:brass,[x,h-.112,2.735],[x,h-.033,2.735],.019,.081,8,3);
    }
  }
  for(const a of sides){
    const u=hub+a*1.365;
    beam(navy,[u,2.652,2.668],[hub,3.591,2.668],.136,.145);
    beam(brass,[u,2.694,2.739],[hub,3.622,2.739],.034,.072,3);
    beam(oak,[u,2.672,2.644],[u,3.21,0],.082);
    face(jade,[[u,2.651,2.681],[hub,3.562,2.681],[hub,2.651,2.681]],1);
    face("#397584",[[u,2.68,2.662],[hub,3.552,2.662],[hub,3.908,.042],[u,3.243,.042]],3);
  }
  beam(oak,[hub,3.571,2.651],[hub,3.904,.015],.091);
  // 黃銅天平，與貨籤上的印記呼應。
  const seal=(dx,dy,dz=.0)=>[hub+dx,2.981+dy,2.805+dz];
  tube(navy,seal(0,0,-.124),seal(0,0),.456,.456,28,3);
  tube(brass,seal(0,0,.001),seal(0,0,.027),.413,.413,28,3);
  tube("#884f3e",seal(0,0,.028),seal(0,0,.042),.376,.376,28,2);
  const scaleBeam=(a,b,r=.022)=>beam("#ffda86",seal(...a,.066),seal(...b,.066),r,r,3);
  scaleBeam([0,-.232],[0,.284],.044); scaleBeam([-.245,.135],[.245,.135],.036);
  scaleBeam([-.111,-.231],[.111,-.231],.043);
  for(const i of sides){
    const x=i*.195;
    for(const j of sides)scaleBeam([x,.139],[x+j*.099,-.067],.015);
    face("#ffda86",[seal(x-.114,-.061,.078),seal(x+.114,-.061,.078),seal(x+.065,-.132,.078),seal(x-.065,-.132,.078)],3);
  }

  // 西攤展示榫框、木紋和玻璃，東攤是瓦片、石樣和包運清單。
  function counter(x) {
    for(const a of sides)for(const b of sides)
      box(pine,x+a*1.059,.466,2.014+b*.409,.122,.963,.122,1);
    for(let j=0;j<5;j++)box(j%2?oak:"#ce9665",x,.149+j*.157,2.427,2.106,.149,.074,1);
    for(const a of sides){
      box(oak,x+a*1.071,.48,2.014,.087,.744,.811,1);
      box(navy,x+a*1.058,.804,2.427,.145,.127,.138,3);
    }
    box(pine,x,.937,2.014,2.359,.121,1.07,1);
    box(oak,x,.995,2.014,2.409,.051,1.097,1);
    box("#457a81",x,.683,2.478,.901,.448,.031,1);
    for(const a of sides)box(brass,x,.682+a*.183,2.499,.766,.018,.017,3);
    for(let i=-1;i<=1;i++)beam(ivory,[x+i*.184-.062,.676,2.506],[x+i*.184,.767,2.506],.017);
    for(let i=-1;i<=1;i++)beam(ivory,[x+i*.184,.767,2.506],[x+i*.184+.062,.676,2.506],.017);
  }
  counter(-17.965);counter(-12.498);
  // 櫃面前方的小黃銅鉚釘以真實幾何保留近看厚度。
  for(const u of [-17.965,-12.498]){
    for(const a of sides)for(const d of sides){
      const y=.684+d*.161;
      tube(brass,[u+a*.403,y,2.491],[u+a*.403,y,2.519],.022,.017,7,3);
    }
    for(const a of sides){
      const x=u+a*.873;
      for(let i=0;i<3;i++)box(pine,x,.314+i*.195,2.471,.116,.094,.024,1);
      beam(oak,[u+a*.998,.243,2.512],[u+a*.532,.794,2.512],.056);
    }
  }
  for(let j=0;j<3;j++){
    const x=-18.677+j*.719,t=1.653+(j===1?.194:0),z=1.746;
    const frame=[oak,navy,pine][j];
    box(["#3979b5","#6dc3bb","#d3a66b"][j],x,(1.086+t)/2,z,.461,t-1.083,.051,7);
    for(const a of sides){
      box(frame,x+a*.261,(t+1.059)/2,z,.072,t-.958,.122,1);
      box(frame,x,1.04+(a+1)*.5*(t-.982),z,.479,.088,.117,1);
      beam(pine,[x+a*.218,1.083,z-.022],[x+a*.218,1.061,z+.327],.081);
      beam(brass,[x,1.185,z+.04],[x+a*.233,1.433,z+.04],.025,.025,3);
      beam(brass,[x+a*.233,1.433,z+.04],[x,t-.042,z+.04],.026,.026,3);
    }
    box(ivory,x,1.033,2.244,.368,.022,.207);
    for(const a of sides)box(pine,x-.027,1.047,2.244+a*.038,.176,.007,.016);
    tube(plum,[x+.122,1.043,2.236],[x+.122,1.064,2.236],.044,.044,10,2);
  }
  for(let i=0;i<4;i++){
    const x=-13.336+.555*i;
    for(let j=0;j<4-i%3;j++){
      const c=roofColors[i][j];
      box(c,x,1.079+j*.122,1.953,.472,.108,.636,2);
      for(const a of sides)tube(c,[x+a*.163,1.131+j*.122,1.633],[x+a*.163,1.131+j*.122,2.267],.035,.035,6,2);
    }
    box("#ffebbe",x,1.041,2.404,.274,.042,.109,0);
    box(plum,x,1.067,2.408,.12,.01,.031);
  }
};
