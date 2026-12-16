"use strict";
// 東側街景。塔面朝西，磨坊式天窗朝街。材質與光照沿用 TerraceGL。
window.drawBellSquare = (g,env,s) => {
  const {face,box,beam,tube,ball}=g;
  const PI=Math.PI, tau=2*PI, sin=Math.sin, cos=Math.cos;
  const blue="#21435a",ink="#152e40",slate="#376883",mint="#5aa293",cream="#f0e1bd",
    gold="#e7b763",bronze="#ab673b",copper="#c27c49",dark="#55362b",wood="#925c3b",
    oak="#c88950",birch="#e3b478",tile="#567b8b",grout="#607476",pale="#dfd4b9";
  const ice=s.season===3, lamp=g.dusk("#f9dfac","#ffe19b",4,.33);
  const stones=["#cdbfa9","#e3d6bb","#b7ae9b","#dfc6a0","#cbb699"];
  const planks=["#bd7944","#c68851","#b07649","#cb9563","#dfaf7d"];
  const metal=(c,a,b,w,d=w)=>beam(c,a,b,w,d,3);
  // 以同一斷面雕出池沿、鐘唇和圓框。每段可異材，段間不重疊封蓋。
  function profile(point,rows,n=24,from=0,to=tau){
    for(let j=1;j<rows.length;j++){
      const [a,b]=rows[j-1], [u,v,c,m=3]=rows[j];
      for(let i=0;i<n;i++){
        const t=from+(to-from)*i/n, e=from+(to-from)*(i+1)/n;
        const p=point(a,b,t), q=point(u,v,t);
        if(!a)face(c,[p,q,point(u,v,e)],m);
        else if(!u)face(c,[p,q,point(a,b,e)],m);
        else face(c,[p,q,point(u,v,e),point(a,b,e)],m);
      }
    }
  }
  const vertical=(x,z)=>(r,y,t)=>[x+r*sin(t),y,z+r*cos(t)];
  const front=(x,y)=>(r,z,t)=>[x+r*sin(t),y+r*cos(t),z];
  const west=(y,z)=>(r,x,t)=>[x,y+r*cos(t),z+r*sin(t)];
  function light(x,y,z,h){
    tube(ink,[x,y+.14,z],[x,h,z],.017,.016,6,3);
    profile(vertical(x,z),[[0,y-.27],[.081,y-.2,gold],[.15,y-.18,blue],
      [.19,y+.14,lamp,4],[.24,y+.145,blue],[.056,y+.27,slate],[0,y+.31,gold]],6);
    for(let j=0;j<6;j++)metal(ink,vertical(x,z)(.15,y-.18,j*PI/3),vertical(x,z)(.19,y+.14,j*PI/3),.019);
  }

  // 引水坪。六片搥銅葉片由蓄水鼓托住，六道水弧落在不同顏色的扇形磚前。
  function fountain(){
    const x=14.7,z=6.7, point=vertical(x,z), aqua="#45a5af", foam="#cbf4e6";
    profile(point,[[1.61,0],[1.61,.095,grout,2],[1.53,.16,pale,2],[1.44,.18,grout,2],
      [1.44,.35,blue,6],[1.53,.392,gold],[1.53,.443,grout,2],[1.3,.443,grout,2],
      [1.3,.337,mint,6],[0,.337,aqua,8]],48);
    for(let j=0;j<24;j++){
      const a=j*tau/24,b=a+tau/24;
      profile(point,[[1.529,.391],[1.539,.435,stones[j%5],2],[1.511,.466,pale,2],
        [1.307,.466,j%3===0?"#80cbbc":cream,6],[1.285,.431,tile,6],[1.285,.34,slate,6]],2,a+.003,b-.003);
      face(j%3===0?gold:mint,[point(1.446,.20,a),point(1.457,.257,a+.043),point(1.446,.326,a),point(1.457,.257,a-.043)],3);
      if(j%3===0)face(blue,[point(1.315,.469,a+.13),point(1.40,.469,a+.192),
        point(1.493,.469,a+.13),point(1.4,.469,a+.068)],6);
    }
    profile(point,[[.45,.31],[.445,.448,slate],[.36,.494,gold],[.26,.56,blue],
      [.218,.798,slate],[.43,.89,bronze],[.50,.927,gold],[.42,.95,mint],[0,.95,aqua,8]],24);
    profile(point,[[.153,.93],[.124,1.06,gold],[.17,1.135,bronze],[.125,1.27,gold],
      [0,1.46,"#70bfcc",7]],12);
    for(let j=0;j<6;j++){
      const t=j*PI/3;
      const v=(r,h,offset=0)=>point(r,h,t+offset);
      const tip=v(.368,1.345);
      for(const sign of [-1,1]){
        face(sign<0?"#4d9e8b":"#80cbb3",[v(.104,.94),v(.293,1.023,.37*sign),v(.324,1.14),tip],3);
        metal(gold,v(.293,1.023,.37*sign),tip,.019);
      }
      tube(bronze,v(.39,.896),v(.524,.954),.106,.076,8,3);
      tube(gold,v(.51,.95),v(.558,.969),.098,.09,8,3);
      const jet=f=>v(.532+.527*f,.959+.684*f-1.284*f*f);
      for(let k=0;k<8;k++){
        const p=jet(k/8),q=jet((k+1)/8);
        tube("#7fd5e0",p,q,.038,.039,6,8);
        face(foam,[[p[0]-.015,p[1]+.038,p[2]],[p[0],p[1]+.042,p[2]+.008],
          [q[0],q[1]+.042,q[2]+.008],[q[0]-.015,q[1]+.038,q[2]]],8);
      }
      const [cx,,cz]=jet(1);
      for(const r of [.095,.183])profile(vertical(cx,cz),[[r,.343],[r+.016,.346,foam,8]],14);
      for(let k=0;k<3;k++)tube(foam,v(1.04,.342),v(1.13,.452-.022*k,(k-1)*.08),.039,.006,5,8);
    }
  }

  // 西向鐘盤。金色短針配深色分針，銅嵌線依共用時段指向盤刻。
  function dial(){
    const y=6.66,z=6.7, P=west(y,z);
    const ivory=g.dusk("#ffefcd","#ffe4aa",4,.3);
    profile(P,[[1.5,18.98],[1.516,18.84,ink],[1.474,18.765,gold],[1.389,18.765,bronze],
      [1.357,18.738,gold],[1.292,18.738,cream],[1.267,18.778,blue],[.838,18.778,blue],
      [.812,18.771,gold],[.793,18.786,bronze],[0,18.786,ivory,0]],60);
    for(let i=0;i<60;i++){
      const t=i*tau/60;
      metal(i%5?ink:bronze,P(i%5?1.336:1.307,18.72,t),P(1.356,18.72,t),i%5?.017:.034);
    }
    for(let i=0;i<12;i++){
      const t=i*PI/6;
      const glyph=["XII","I","II","III","IV","V","VI","VII","VIII","IX","X","XI"][i];
      const xy=(a,r)=>[18.754,y+r*cos(t)-a*sin(t),z+r*sin(t)+a*cos(t)];
      const stroke=(a,r,b,u)=>metal("#ffde8d",xy(a,r),xy(b,u),.026);
      for(let j=0;j<glyph.length;j++){
        const letter=glyph[j], a=(j-(glyph.length-1)*.5)*.143;
        if(letter==="I"){
          stroke(a,.945,a,1.176);
          for(const h of [.945,1.176])stroke(a-.036,h,a+.036,h);
        }else{
          stroke(a-.061,1.18,a+(letter==="X"?.061:0),.94);
          stroke(a+.061,1.18,a-(letter==="X"?.061:0),.94);
        }
      }
      face("#d0ab63",[P(.22,18.773,t),P(.44,18.773,t-.048),P(i%3?.54:.71,18.773,t),P(.44,18.773,t+.048)],3);
      metal(bronze,P(1.421,18.72,t),P(1.421,18.79,t),.065);
    }
    const hand=(a,length,w,d,c)=>{
      metal(c,P(.24,d,a+PI),P(length*.78,d,a),w);
      face(c,[P(length*.48,d-.012,a),P(length*.72,d-.012,a+.114),P(length,d-.012,a),P(length*.72,d-.012,a-.114)],3);
    };
    g.onSky(({period})=>{
      const minutes=[10,12,38,9][period]??0;
      hand((((([6,9,17,19][period]??9)%12)+minutes/60)/12)*tau,.705,.086,18.664,"#814626");
      hand(minutes*tau/60,.948,.048,18.582,ink);
    });
    tube(gold,[18.527,y,z],[18.815,y,z],.104,.094,14,3);
    ball(blue,18.517,y,z,.044,.063,.063,7);
  }
  function tower(){
    const x=20.5,z=6.7;
    const trim=(y,w,h,c,m=3)=>box(c,x,y,z,w,h,w,m);
    trim(.119,4,.238,grout,2);
    trim(.271,3.925,.124,pale,2);
    trim(1.77,3.552,2.99,cream,2);
    trim(3.4,3.764,.22,blue);
    trim(3.55,3.854,.102,gold);
    trim(3.686,3.92,.173,slate);
    trim(3.827,3.533,.117,cream,2);
    for(let n=0;n<8;n++){
      for(const side of [-1,1]){
        const len=n%2?.535:.71;
        box(stones[(n*3+1)%5],18.714,.52+.36*n,z+side*(1.895-len/2),.205,.345,len,2);
        for(const end of [-1,1]){
          box(stones[(n*3+2)%5],x+end*(1.754-len/2),.52+.36*n,z+side*1.783,len,.346,.215,2);
        }
      }
    }
    // 門樓的銅格扇窗與拱石。
    const door=west(1.912,z);
    box(ink,18.691,1.097,z,.086,1.695,1.975,3);
    for(let i=0;i<10;i++){
      const tz=z+.175*(i-4.5);
      box(i%2?"#316869":"#367570",18.629,1.122,tz,.071,1.629,.17,1);
      for(const y of [.51,1.687])tube(gold,[18.594,y,tz],[18.55,y,tz],.027,.024,6,3);
    }
    for(const y of [.51,1.687,1.902])box(blue,18.581,y,z,.042,.085,1.793,3);
    box(dark,18.588,1.133,z,.061,1.623,.058,1);
    for(const k of [-1,1]){
      const q=z+k*.975;
      box(blue,18.647,1.105,q,.178,1.689,.15,3);
      for(let n=0;n<5;n++)box(stones[n],18.623,.478+n*.345,q+k*.116,.225,.329,.216,2);
      box(gold,18.599,1.883,q,.198,.131,.391,3);
      box(blue,18.671,2.683,z+k*1.373,.163,.314,.141,3);
      light(18.366,2.39,z+k*1.373,2.87);
      metal(ink,[18.692,2.875,z+k*1.373],[18.291,2.875,z+k*1.373],.054);
      tube(gold,[18.623,1.044,z+k*.152],[18.542,1.044,z+k*.152],.114,.086,10,3);
      profile(west(1.013,z+k*.152),[[.058,18.524],[.092,18.524,bronze]],12);
    }
    profile(door,[[0,18.677],[.91,18.677,"#568591",7],[.93,18.586,gold],[1.02,18.558,blue]],18,-PI/2,PI/2);
    for(let i=0;i<=10;i++){
      const t=(i-5)*PI/10;
      metal(gold,door(.07,18.594,t),door(.923,18.594,t),.025);
    }
    for(let i=0;i<13;i++){
      const t=(i-6)*PI/13;
      profile(door,[[1.013,18.728],[1.013,18.537,grout,2],[i===6?1.341:1.218,18.537,i===6?gold:stones[i%5],2],
        [i===6?1.341:1.218,18.73,pale,2]],2,t-.116,t+.116);
    }
    for(let i=0;i<3;i++){
      const y=.1+i*.1;
      box(stones[i],18.721+.029*i,y/2,z,.422,.095+i*.1,2.51-i*.108,2);
    }
    // 轉入側巷時可見的雙拱窗，窗心以青銅扣住色玻璃。
    for(const sign of [-1,1]){
      const along=h=>z+sign*h;
      box(tile,x,.488,along(1.78),2.37,.227,.138,2);
      box(blue,x,.763,along(1.801),2.454,.154,.214,3);
      box(cream,x,.876,along(1.855),2.476,.103,.226,2);
      box(blue,x,2.958,along(1.799),2.291,.126,.202,3);
      for(const k of [-1,1]){
        const xx=x+k*.522,V=front(xx,2.123);
        const glass=g.dusk("#569592","#ffe19b",4,.33),mat=7;
        box(glass,xx,1.515,along(1.806),.756,1.23,.078,mat);
        profile(V,[[0,along(1.84)],[.375,along(1.84),glass,mat],[.417,along(1.891),gold],
          [.513,along(1.89),blue],[.513,along(1.753),slate]],12,-PI/2,PI/2);
        for(const u of [-1,1])box(blue,xx+u*.438,1.524,along(1.832),.116,1.284,.128,3);
        for(let j=-1;j<=1;j++)
          metal(gold,[xx,2.112,along(1.876)],V(.392,along(1.876),j*PI/4),.036);
        box(blue,xx,1.511,along(1.873),.047,1.194,.055,3);
        for(const h of [1.413,2.125])box(blue,xx,h,along(1.873),.823,.054,.05,3);
        for(const u of [-1,1])for(const end of [-1,1])
          metal(bronze,[xx+u*.389,1.72,along(1.885)],[xx,1.72+end*.314,along(1.885)],.025);
        tube(gold,[xx,1.72,along(1.881)],[xx,1.72,along(1.917)],.084,.075,8,3);
      }
    }
    // 鐘盤下方的齒輪層，側邊有鉚接交叉撐和窄窗。
    trim(4.483,2.943,1.226,cream);
    trim(5.102,3.552,.216,blue);
    trim(5.21,3.635,.072,gold);
    trim(6.705,3.163,2.968,slate);
    for(const k of [-1,1]){
      const zz=z+1.589*k;
      box(blue,x,6.658,zz,2.77,2.729,.067,3);
      for(let j=-2;j<=2;j++){
        const h=1.641-.115*Math.abs(j);
        box(g.dusk("#8fb6bc","#ffe19b",4,.33),x+j*.426,6.782,zz+k*.044,.359,h,.063,7);
      }
      for(let j=0;j<3;j++)box(gold,x,6.208+j*.567,zz+k*.089,2.227,.055,.078,3);
      for(const end of [-1,1]){
        const xx=x+1.552*end;
        box(blue,xx,6.043,zz,.191,4.377,.191,3);
        box(gold,xx-.093,6.683,zz,.031,2.831,.077,3);
        metal(ink,[xx,3.841,zz],[x-1.552*end,5.082,zz],.111,.126);
        metal(ink,[xx,3.841,zz],[xx,5.082,z-1.589*k],.111,.126);
        box(gold,xx,4.931,zz,.227,.115,.228,3);
        box(cream,xx,7.909,zz,.263,.237,.268,2);
      }
    }
    for(let i=-3;i<=3;i++){
      box(g.dusk("#80b1bd","#ffe19b",4,.33),19.006,4.47,z+i*.38,.085,.839,.291,7);
    }
    // 橫撐前調速齒輪組的軸與框架連接。
    for (const [r,x0,y0,z0,n] of [[.51,18.791,4.487,z,18],[.316,18.823,4.388,z+.808,12],[.316,18.823,4.388,z-.808,12]]){
      const q=west(y0,z0),drive=n===18?15:z0>z?16:17;
      profile(q,[[r*.74,x0+.065],[r*.74,x0,bronze,drive],[r,x0,gold,drive],[r,x0+.06,bronze,drive]],n*2);
      for(let j=0;j<n;j++){
        const t=j*tau/n;
        beam(copper,q(r*.96,x0+.037,t),q(r+.043,x0+.037,t),.066,.08,drive);
        if(j%(n/6)===0)beam(gold,q(.065,x0+.021,t),q(r*.79,x0+.021,t),.049,.049,drive);
      }
      tube(ink,[x0-.038,y0,z0],[19.038,y0,z0],.086,.113,9,3);
      tube(gold,[x0-.059,y0,z0],[x0-.031,y0,z0],.057,.073,9,3);
    }
    dial();
    trim(8.173,3.61,.163,ink);
    trim(8.304,3.838,.11,gold);
    trim(8.402,3.961,.088,blue);
    // 懸鐘置於四組鋼架之間，斜街也看得見鐘唇及吊槌。
    for(const u of [-1,1])for(const v of [-1,1]){
      const a=x+u*1.36,b=z+v*1.36;
      box(blue,a,9.375,b,.184,1.923,.184,3);
      box(gold,a,8.626,b,.275,.274,.275,3);
      box(mint,a,10.129,b,.255,.265,.255,3);
      for(const dx of [0,1])metal(slate,[a,9.247,b],[a-u*dx*.825,10.186,b-v*(1-dx)*.825],.104);
      metal(gold,[x+u*1.758,8.433,z+v*1.758],[x+u*1.758,8.932,z+v*1.758],.099);
      for(const y of [8.62,8.87])metal(blue,[x+u*1.758,y,z+v*1.758],[x+u*1.758,y,z-v*1.758],.068);
    }
    for(const end of [-1,1])for(const h of [8.62,8.87])
      metal(blue,[x-1.758,h,z+end*1.758],[x+1.758,h,z+end*1.758],.068);
    const bell=x-.786,P=vertical(bell,z);
    box(dark,bell,10.202,z,.245,.163,3.061,1);
    profile(P,[[0,10.231],[.174,10.231,blue],[.189,10.096,bronze],[.392,10.056,copper],
      [.488,9.956,gold],[.523,9.766,copper],[.546,9.72,gold],[.546,9.633,bronze],
      [.647,9.309,copper],[.712,9.191,gold],[.855,9.062,copper],[.864,8.994,gold],
      [.772,8.994,bronze],[.627,9.267,dark],[0,9.279,"#42251c"]]);
    tube(ink,[bell,9.446,z],[bell,8.845,z],.046,.041,8,3);
    ball(bronze,bell,8.836,z,.122,.175,.122,3);
    for(let i=0;i<12;i++){
      const a=i*PI/6;
      face(gold,[P(.641,9.347,a),P(.61,9.452,a-.098),P(.578,9.598,a),P(.61,9.452,a+.098)],3);
    }
    // 兩度折線的折板銅頂，鋼脊匯到風向標。
    trim(10.27,3.334,.168,blue);
    trim(10.36,3.72,.095,gold);
    const roof=[[2.12,10.428],[1.49,10.9],[1.001,11.933],[.65,12.21],[.178,13.39]];
    for(let i=1;i<roof.length;i++){
      const [r,h]=roof[i-1],[R,H]=roof[i];
      for(let k=0;k<4;k++){
        const pos=(r,h,f)=>[x+r*[f,1,-f,-1][k],h,z+r*[-1,f,1,-f][k]];
        for(let j=0;j<10;j++){
          const f=j*.2-1;
          face([blue,slate,"#386d78","#31637a"][(j+2*i+k)%4],
            [pos(r,h,f),pos(r,h,f+.2),pos(R,H,f+.2),pos(R,H,f)],3);
          if(j%2===0)metal(j?tile:gold,pos(r,h,f),pos(R,H,f),j?.038:.081);
        }
        metal(i===1?gold:mint,pos(r,h,-1),pos(r,h,1),i===1?.107:.065);
      }
    }
    trim(13.413,.418,.102,bronze);
    ball(gold,x,13.573,z,.159,.165,.159,3);
    metal(gold,[x,13.626,z],[x,14.239,z],.042);
    metal(blue,[x,13.991,z-.615],[x,13.991,z+.659],.036);
    face(gold,[[x,13.991,z-.766],[x,14.131,z-.386],[x,13.851,z-.386]],3);
    for(const d of [-1,1])face(mint,[[x,13.99,z+.23],[x,13.99,z+.617],[x,13.99+d*.205,z+.761],[x,13.99+d*.196,z+.461]],3);
  }
  function joinery(){
    const x=14.4,beamBlue="#327473";
    const pane=g.dusk("#75acb7","#ffca78",4,.33),glaze=7;
    // 深簷前廊朝南，兩側為上料、組輪工位，中央通道直抵掛圖。
    box(grout,x,.04,-1.15,6.14,.08,6.986,2);
    box(cream,x,1.625,-4.594,6.026,3.25,.172);
    for(let i=0;i<11;i++)box(i%2?"#b39065":"#ba976e",x,.092,2.166-i*.303,6.022,.039,.299,1);
    box(wood,x,.088,2.336,6.068,.054,.061,1);
    box(blue,x,1.582,-1.21,5.937,3.136,.172,1);
    for(let i=0;i<29;i++)box(i%2?"#6f9d91":"#74a399",11.55+i*.204,1.624,-1.11,.199,3.002,.084,1);
    for(const k of [-1,1]){
      const xx=x+k*2.96;
      box(cream,xx,1.614,-2.87,.148,3.136,3.495);
      for(let i=0;i<3;i++){
        const z=-1.826-i*1.062;
        box(blue,xx+k*.094,1.726,z,.075,1.546,.977,1);
        box(pane,xx+k*.144,1.754,z,.041,1.291,.846,glaze);
        box(blue,xx+k*.181,1.749,z,.065,1.314,.055,1);
        box(blue,xx+k*.163,1.968,z,.073,.055,.851,1);
        box(oak,xx+k*.12,.995,z,.231,.103,1.043,1);
      }
      for(const z of [-4.548,-1.126,2.21]){
        box(dark,xx,1.704,z,.238,3.368,.258,1);
        box(blue,xx,.244,z,.33,.364,.333,3);
        box(gold,xx,.432,z,.344,.047,.346,3);
        box(oak,xx,3.05,z,.313,.135,.331,1);
      }
      for(const z of [2.196,-1.15]){
        beam(wood,[xx,2.279,z],[xx-.93*k,3.257,z],.172,.138);
        beam(dark,[xx,2.545,z],[xx-.659*k,3.249,z],.113,.079);
      }
      beam(wood,[xx,2.337,2.195],[xx,3.193,1.289],.174);
      box(wood,xx,3.22,-1.14,.263,.234,7.203,1);
      for(let j=0;j<6;j++){
        const z=-.667+j*.487;
        box(wood,xx,.745,z,.126,1.276,.13,1);
        box(beamBlue,xx,.691,z,.096,.929,.471,1);
      }
      box(oak,xx,1.19,.519,.209,.13,3.32,1);
      box(blue,xx,2.871,-2.89,.19,.121,3.434,3);
    }
    // 屋脊採光帶架高在兩道坡面之間，銅皮封邊，前山牆掛輪輻記號。
    const roofHeight=u=>5.088-Math.abs(u)*.544;
    for(const k of [-1,1]){
      const p=(r,z,h=0)=>[x+k*r,roofHeight(r)+h,z];
      face("#3b686f",[p(0,-4.798),p(3.185,-4.798),p(3.185,2.482),p(0,2.482)],3);
      for(let j=0;j<13;j++)for(let n=0;n<9;n++){
        const start=-4.795+j*.56,end=start+.552;
        const r=.350*n;
        const c=ice?"#d3e3e3":["#387678","#387678","#3a8381","#478884","#41817f"][(j*7+n*3)%5];
        face(c,[p(r,start,.034),p(r+.348,start,.057),p(r+.348,end,.057),p(r,end,.034)],3);
        face(blue,[p(r+.348,start,.057),p(r+.348,start,.03),p(r+.348,end,.03),p(r+.348,end,.057)],3);
      }
      for(let j=0;j<=13;j++){
        const z=-4.78+j*.557;
        metal(mint,p(.01,z,.056),p(3.154,z,.056),.032,.043);
      }
      for(let j=0;j<10;j++){
        const z=-4.49+j*.716;
        beam(wood,p(0,z,-.134),p(3.12,z,-.134),.117,.124);
      }
      box(blue,x+k*3.111,3.28,-1.143,.142,.246,7.248,1);
      box(copper,x+k*3.156,3.377,-1.145,.069,.062,7.262,3);
      for(const z of [-4.558,2.248]){
        const end=z>0?1:-1;
        face(cream,[[x,3.294,z],[x,5.069,z],p(3.09,z,-.033)]);
        beam(dark,p(0,z+.061*end,-.16),p(3.105,z+.061*end,-.16),.186,.18);
        beam(oak,p(0,z+.165*end,-.058),p(3.146,z+.165*end,-.058),.11,.151);
        for(let j=1;j<4;j++){
          const r=j*.722;
          box(wood,x+k*r,3.32+(1.568-r*.544)/2,z+.065*end,.111,1.568-r*.544,.109,1);
        }
        beam(wood,[x+k*.753,3.331,z+.064*end],p(1.754,z+.064*end,-.132),.104);
      }
      // 凸起的屋脊天窗與玻璃分格
      box(ink,x+k*.589,5.041,-1.994,.099,.527,3.961,3);
      for(let i=0;i<8;i++)box(pane,x+k*.646,5.021,-3.699+i*.487,.029,.385,.41,glaze);
      for(let i=0;i<9;i++)metal(gold,[x+k*.733,5.298,-4.048+i*.516],[x,5.632,-4.048+i*.516],.044);
      face("#3a6679",[[x,5.626,-4.053],[x+k*.747,5.284,-4.053],[x+k*.747,5.284,.102],[x,5.626,.102]],3);
      box(gold,x+k*.689,5.251,-1.963,.118,.093,4.159,3);
    }
    for(const z of [-4.019,.018]){
      box(wood,x,5.12,z,1.203,.411,.098,1);
      face(blue,[[x-.689,5.296,z],[x+.689,5.296,z],[x,5.613,z]],3);
    }
    for(const z of [-4.533,-1.092,2.267])box(dark,x,3.227,z,6.332,.226,.213,1);
    box(gold,x,5.137,1.26,.166,.106,2.409,3);
    const crest=front(x,3.996);
    profile(crest,[[0,2.355],[.52,2.355,blue],[.578,2.4,gold],[.618,2.337,wood],[.622,2.168,dark]],24);
    for(let i=0;i<10;i++)beam(birch,crest(.078,2.393,i*tau/10),crest(.548,2.393,i*tau/10),.041);
    tube(gold,[x,3.996,2.399],[x,3.996,2.472],.154,.132,10,3);
    for(let j=0;j<2;j++){
      const z=1.828-j*2.223;
      box(wood,x,3.147,z,5.734,.133,.127,1);
      light(x,2.684,z,3.108);
    }
    // 排氣罩與箍圈。出料口在屋後，工坊屋頂輪廓和住宅明顯不同。
    const chimney=vertical(16.506,-3.412);
    profile(chimney,[[.361,3.57],[.354,4.197,blue],[.229,4.304,bronze],[.225,5.698,blue],
      [.274,5.739,gold],[.269,5.861,slate],[.218,5.877,ink],[0,5.878,ink]],10);
    for(let i=0;i<4;i++)metal(blue,chimney(.245,5.811,i*PI/2),chimney(.245,6.165,i*PI/2),.042);
    profile(chimney,[[0,6.107],[.408,6.107,ink],[.416,6.152,gold],[.094,6.41,slate],[0,6.41,blue]],10);
    for(const y of [4.586,5.361])tube(copper,[16.506,y,-3.412],[16.506,y+.061,-3.412],.242,.242,10,3);

    // 工序一：帶皮原木、剖好的板片、靠牆整料架。
    for(let layer=0;layer<3;layer++){
      for(let i=0;i<4-layer;i++){
        const q=11.817+i*.443+layer*.211,y=.337+layer*.37,depth=.427+(i%2)*.138;
        tube(dark,[q,y,-1.104],[q,y,depth],.223,.217,10,1);
        for(let j=0;j<3;j++)tube([birch,oak,"#d9a96d"][j],[q,y,depth+.004*j],[q,y,depth+.006+.004*j],.19-j*.036,.19-j*.036,11,1);
      }
    }
    for(let k=0;k<7;k++)box(planks[k%5],16.37,.19+k*.121,-.398+(k%2)*.046,1.819,.109,.668,1);
    for(let k=0;k<5;k++){
      const xp=15.82+k*.301;
      beam(planks[(k*3)%5],[xp,.098,.543],[xp,1.977+k*.157,-.823],.261,.119);
    }
    // 工序二：鉗口夾住半成品，手刨前有薄薄的捲屑與刨痕。
    const deskX=12.56;
    for(const x of [11.796,13.31])for(const z of [1.249,2.081]){
      box(wood,x,.562,z,.135,.909,.135,1);
      box(blue,x,.169,z,.16,.111,.157,3);
    }
    for(const z of [1.252,2.083]){
      box(oak,deskX,.39,z,1.597,.093,.085,1);
      box(wood,deskX,.913,z,1.79,.22,.104,1);
      for(const i of [-1,1])tube(gold,[deskX+i*.743,.916,z],[deskX+i*.743,.916,z+.074],.029,.024,6,3);
    }
    for(let i=0;i<5;i++)box(planks[i],deskX,1.064,1.174+i*.244,1.958,.1,.238,1);
    box(birch,12.562,1.17,1.854,1.819,.105,.312,1);
    for(let i=0;i<3;i++)box(oak,12.119,1.224,1.743+i*.072,.703,.003,.008,1);
    // 手刨及螺桿木鉗。
    box(dark,12.689,1.268,1.845,.381,.088,.147,1);
    box(gold,12.686,1.235,1.845,.394,.021,.152,3);
    beam(blue,[12.653,1.26,1.845],[12.708,1.407,1.845],.113,.062,3);
    ball(oak,12.563,1.354,1.845,.048,.078,.046,1);
    beam(wood,[12.797,1.263,1.845],[12.884,1.415,1.845],.068);
    for(const dx of [-.083,.083])box(blue,11.943+dx,1.068,2.101,.047,.356,.288,3);
    box(oak,11.944,1.062,2.247,.341,.241,.098,1);
    tube(blue,[11.944,1.032,2.261],[11.944,1.032,2.408],.052,.052,8,3);
    beam(oak,[11.844,1.183,2.378],[12.044,.876,2.378],.041);
    for(let j=0;j<5;j++){
      const pos=i=>[12.091+.119*j+cos(.671*i)*(.041-.0016*i),1.164+sin(.671*i)*(.041-.0016*i),2.088+.011*(j%3)];
      for(let i=0;i<12;i++)beam("#f1c986",pos(i),pos(i+1),.022,.007);
    }
    // 三角規、木槌與成排的掛具在深色工具牆上留下空位。
    box(dark,12.594,1.905,-.984,1.828,1.36,.112,1);
    for(const y of [1.461,2.382])box(oak,12.587,y,-.848,1.891,.101,.144,1);
    for(let i=0;i<5;i++){
      const x=11.883+.15*i;
      box("#9caeb7",x,1.89,-.764,.048+i*.009,.574,.038,3);
      tube(planks[i],[x,1.473,-.763],[x,1.817,-.763],.04,.055,7,1);
      tube(gold,[x,1.784,-.763],[x,1.83,-.763],.059,.059,7,3);
    }
    beam(wood,[12.851,1.522,-.763],[12.851,2.157,-.763],.064);
    box(birch,12.851,2.146,-.763,.348,.167,.158,1);
    box(gold,13.224,1.844,-.75,.067,.713,.047,3);
    box(gold,13.073,1.52,-.75,.344,.066,.047,3);
    // 手繪輪輻分料圖、木框與兩枚銅釘
    box(wood,x,1.871,-1.014,1.415,1.327,.099,1);
    box("#346481",x,1.871,-.949,1.277,1.182,.052);
    const paper=front(x,1.894);
    for(const r of [.077,.312,.398])profile(paper,[[r,-.917],[r+.012,-.917,"#d7f2dc",0]],24);
    for(let j=0;j<10;j++)beam(cream,paper(.078,-.91,j*PI/5),paper(.313,-.91,j*PI/5),.012);
    for(const d of [-1,1]){
      tube(gold,[x+d*.564,2.381,-.93],[x+d*.564,2.381,-.877],.033,.032,7,3);
      box(cream,x,.411*d+1.872,-.916,.996,.01,.008);
      box(cream,x+d*.467,1.867,-.916,.011,.932,.008);
    }
    // 工序三：車輪靠在承架上，開口旁另放尚未裝上的弧木。
    for(const xx of [15.791,16.96]){
      box(wood,xx,.191,1.623,.13,.158,1.187,1);
      beam(wood,[xx,.253,1.055],[xx,1.621,1.418],.096);
      beam(oak,[xx,.254,1.955],[xx,1.621,1.418],.101);
    }
    box(wood,16.376,1.137,1.464,1.572,.171,.143,1);
    const wheel=front(16.371,1.118);
    for(let j=0;j<12;j++){
      const t=j*PI/6;
      if(j!==10){
        profile(wheel,[[.759,1.685],[.759,1.847,dark,1],[.908,1.847,planks[j%5],1],[.908,1.685,wood,1],[.759,1.685,oak,1]],4,t-.253,t+.253);
        profile(wheel,[[.893,1.851],[.938,1.851,blue],[.938,1.671,slate],[.893,1.671,blue]],4,t-.26,t+.26);
        tube(gold,wheel(.831,1.846,t),wheel(.831,1.867,t),.023,.019,6,3);
      }
      beam(j%2?birch:oak,wheel(.145,1.766,t),wheel(.782,1.766,t),.078,.097);
    }
    profile(wheel,[[.137,1.453],[.198,1.647,blue],[.214,1.732,oak,1],[.185,1.963,wood,1],
      [.161,1.983,gold],[.091,2.022,blue],[0,2.026,ink]],16);
    profile(front(16.316,-.736),[[.923,2.076],[.923,2.292,wood,1],[1.061,2.292,birch,1],[1.061,2.076,oak,1]],9,-.246,.246);
    // 從西街來先看見的是木工角尺和分規的銅招牌。
    const mark=west(2.152,.417);
    profile(mark,[[0,11.32],[.56,11.32,blue],[.612,11.27,gold],[.663,11.304,wood,1],
      [.663,11.434,dark,1],[0,11.434,beamBlue,1]],12);
    for(const k of [-1,1]){
      tube(ink,[11.342,2.521,.417+k*.376],[11.342,3.21,.417+k*.376],.022,.022,7,3);
      metal(birch,[11.282,1.811,.417+k*.396],[11.282,2.479,.417],.062);
      metal(gold,[11.259,2.226,.417+k*.373],[11.259,1.86,.417],.09);
    }
    tube(copper,[11.239,2.491,.417],[11.334,2.491,.417],.092,.084,9,3);
    // 午後收工留下的一盞茶與剛解開的布卷。
    tube("#4b8184",[13.197,1.106,1.348],[13.197,1.295,1.348],.07,.093,10,6);
    tube("#5c3525",[13.197,1.291,1.348],[13.197,1.299,1.348],.073,.073,10,0);
    profile(front(13.273,1.201),[[.046,1.35],[.066,1.35,mint,6]],8,0,PI);
    tube(cream,[11.852,1.154,1.328],[12.615,1.154,1.328],.047,.046,9,0);
  }
  fountain();
  tower();
  joinery();
};
