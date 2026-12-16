"use strict";
// 北塔是原劇本第四段的縮景。橋面及鐘臺與玩家碰撞共用長度、標高和站點。
const TrailTower=(()=>{
  const R=TrailRoute,{pi,sin,cos}={pi:Math.PI,sin:Math.sin,cos:Math.cos};
  const {lamp,windowFrame}=TrailStreet,{bench,timbers,inkLine,wagon}=TrailWorks;
  const {plaque}=Waymarks;
  const teal="#638d88",teak="#b07845";
  const oak="#a46d44",fir="#d99862",end="#fbd19a",dark="#60423b",chalk="#fff0c1";
  const navy="#193d54",iron="#38546a",blue="#376c84",pine="#246d6c",sea="#57b9a5";
  const gold="#f5b95c",brass="#ca8438",coral="#c14936",burgundy="#8c3331",stone="#ae9e86";
  const sides=[-1,1];
  function queen(g){
    // 身形、冠羽與扇尾都在本地座標中，朝向 -X。30、31 是共用著色器的左右肩。
    const {rounded,tube,face}=g;
    const plum="#233858",slate="#3b6486",lapis="#238798",birch="#ffdfaa",tip="#ffc976",red="#ba4b35";
    const feather=(a,b,w,c,d,mat=0,arc=.008)=>{
      const q=(t,f,k=0)=>[a[0]+(b[0]-a[0])*t+f*w,a[1]+(b[1]-a[1])*t+Math.sin(t*pi)*arc+k,a[2]+(b[2]-a[2])*t];
      const u=q(.36,-.81),v=q(.343,.93),e=q(.767,-.592),f=q(.752,.788),m=q(.743,0,.007);
      face(c,[a,u,e,m],mat);face(c,[a,m,f,v],mat);
      face(d,[e,b,m],mat);face(d,[f,m,b],mat);
      face(birch,[q(.169,-.032,.005),q(.169,.05,.005),m],mat);
    };
    rounded(plum,.039,.175,0,.194,.111,.087);
    rounded(lapis,-.077,.174,0,.123,.121,.105);
    rounded(birch,-.115,.14,0,.097,.083,.089);
    rounded(tip,-.113,.185,0,.083,.086,.104);
    rounded(plum,-.1,.271,0,.101,.086,.093);
    for(const d of sides){
      rounded(birch,-.143,.262,d*.061,.075,.048,.042);
      rounded(lapis,-.137,.303,d*.045,.074,.026,.052);
      rounded("#4d301e",-.19,.279,d*.073,.024,.022,.019);
      rounded("#241d26",-.2,.279,d*.079,.017,.018,.014);
      rounded("#fff3cf",-.213,.287,d*.084,.005,.005,.005);
      tube(tip,[-.219,.298,d*.069],[-.101,.326,d*.094],.013,.002,8);
      for(let i=0;i<4;i++){
        const p=[-.109+i*.038,.242-i*.012,.084*d],q=[-.079+i*.053,.177-i*.008,d*(.114-i*.006)];
        tube(i%2?birch:tip,p,q,.025,.003,8);
      }
      for(let i=0;i<5;i++){
        const k=i/5,y=.224-.021*i,x=-.2-.008*k;
        const top=[x,y,d*(.023+.013*i)],a=[x+.035,y-.014,d*(.078+.006*i)];
        const b=[x+.086,y-.062,d*(.081+.003*i)],mid=[x+.012,y-.039,d*(.064+.007*i)];
        face(i<2?"#ae582c":"#d79659",[top,a,b,mid]);
        face(i<2?tip:birch,[top,mid,b,[x-.004,y-.038,d*(.056+.013*i)]]);
      }
      // 足趾向內收，兩翼分主羽、次羽與覆羽三層。
      tube(plum,[.028,.132,d*.041],[.048,.092,d*.056],.028,.017,7);
      tube(brass,[.047,.093,d*.056],[.014,.048,d*.06],.011,.009,7);
      for(const t of [-1,0,1])tube(tip,[.014,.049,d*.06],[-.017,.041,d*.061+t*.017],.008,.003,7);
      const wing=d<0?30:31;
      const v=(x,h,z)=>[x,h,z*d];
      for(let i=0;i<11;i++){
        const p=i/10;
        const a=v(-.116+p*.233,.203-p*.053,.079);
        const b=v(-.047+p*.41,.161-p*.076+sin(pi*p)*.034,.704-p*.302+sin(p*pi)*.083);
        feather(a,b,.068,[plum,slate,plum][i%3],i%4?lapis:tip,wing,.069);
        const c=v(-.115+.344*p,.194-.046*p,.51-p*.266);
        feather(v(a[0],a[1]+.012,.052),c,.061,i%2?lapis:"#247380",i%3?birch:tip,wing,.069);
        const e=v(-.124+p*.309,.222-.038*p,.313-p*.123);
        feather(v(a[0],a[1]+.017,.056),e,.046,i%3?slate:sea,tip,wing,.048);
      }
      for(let i=0;i<4;i++){
        const a=[.143,.179,.026*d],b=[.454-i*.033,.129-i*.011,(i+.29)*.048*d];
        feather(a,b,.045,i%2?plum:lapis,i%2?tip:red);
      }
    }
    // 冠頂向後舒展。喙前端下彎，側面有一條深色合縫。
    for(let i=-2;i<=2;i++){
      const a=[-.117,.322,i*.025],mid=[-.074,.381-Math.abs(i)*.011,i*.041];
      const b=[.103-Math.abs(i)*.013,.43-i*i*.019,i*.058];
      tube(i%2?tip:red,a,mid,.017,.019,8);
      tube(i%2?tip:red,mid,b,.021,.001,8);
    }
    tube(brass,[-.172,.263,0],[-.291,.254,0],.043,.022,12);
    tube(tip,[-.278,.259,0],[-.306,.218,0],.022,.004,10);
    tube(plum,[-.199,.235,0],[-.29,.232,0],.015,.005,9);
    tube("#e59038",[-.17,.226,0],[-.282,.218,0],.029,.006,9);
  }
  function flight(s){
    const battle=s.at==="boss",far=s.at==="climb"||s.at==="retry",low=battle&&s.beat===2;
    const d=s.shadow?1:-1;
    const phase=far?"守塔":low?"收翼":(s.shadow?"東":"西")+(battle?"側俯衝":"臺盤旋");
    return {mesh:queen,sample:t=>{
      const flutter=sin(3.384*t+.56),high=sin(1.692*t-.91);
      const near=low?.68:battle?1.1:1;
      const x=far?1.24*sin(t*.68):low?.105*sin(t*1.826):d*(battle?2.85:4.036)+near*.598*sin(t*.794);
      const y=far?6.945+.32*high:low?1.574+.043*high:battle?(s.beat?2.386:1.747)+.448*high:2.71+.44*high;
      const z=far?-11.787:low?-5.825:battle?(s.beat?-5.091:.284)+.669*cos(t*.794):.335+.646*cos(t*.91);
      return {phase,pos:[x,y,z],yaw:-pi/2+(low?.449:far?.41:-d*.212)+.159*sin(.876*t),
        nod:low?.372+.113*high:-.059+.08*flutter,
        sweep:low?.868+.051*high:.072+.198*(1-flutter),flap:low?-.193+.049*flutter: .179+.414*flutter,
        scale:far?5.207:battle?5.263:4.432};
    }};
  }
  // 山谷留出兩道過風口。遠方拱肋從同一標高起，塔腳的承台落到溪谷。
  function hills(g,high=false){
    const {tube,box,beam}=g;
    const lift=high?13.76:5.97;
    box("#5a98a1",0,-lift-.091,0,180,.18,178,8);
    for(let i=0;i<26;i++){
      const t=i*2.399,a=32+9.66*sin(i*5.993),x=a*cos(t),z=a*sin(t),h=7.39+4.66*cos(i*14.55)-(high?6:0);
      tube(i%2?"#758d8b":"#73999c",[x,-lift-4,z],[x-.622,h,z],8.449,1.734,8,2);
      tube(i%2?"#bdd5cd":"#a3c8be",[x-.622,h-.356,z],[x-.717,h+1.725,z],2.116,.481,8,2);
    }
    for(const z of [-21.6,24.45])for(let j=0;j<4;j++){
      const x=(j-1.5)*10.32;
      const top=high?-1.865:2.666;
      box(stone,x-5.16,(top-lift)*.5,z,.997,top+lift+1.628,2.616,2);
      box(iron,x,top+1.326,z,10.38,.56,2.66,3);
      for(const d of sides){
        const point=a=>[x+4.872*cos(a),top-2.264+3.503*sin(a),z+1.172*d];
        for(let i=0;i<16;i++)beam(i%3?iron:blue,point(i*pi/16),point((i+1)*pi/16),.278,.364,3);
      }
    }
    for(const d of sides)for(let i=0;i<9;i++){
      const x=d*(12.61+sin(i*3.47)*1.106),z=-19+4.183*i,h=(high?-4.615:-1.617)+sin(i*7.453);
      tube(i%2?"#6f857d":"#9c9f88",[x,-lift,z],[x-.6*d,h,z+1],5.938,3.241,8,2);
      for(let n=0;n<3;n++){
        const u=x+.856*n*d,w=z+.873*n;
        tube(dark,[u,h-.16,w],[u,h+2,w],.135,.062,6,1);
        for(let k=0;k<3;k++)tube(k%2?"#3c787b":"#397065",[u,h+.39+k*.762,w],[u,h+2+k*.862,w],1.211-.22*k,.066,7,5);
      }
    }
  }
  function rail(g,a,b,n=4){
    const {box,beam}=g;
    const at=(t,k=0)=>a.map((v,i)=>v+(b[i]-v)*t+(i===1?k:0));
    for(let i=0;i<=n;i++){
      const [x,y,z]=at(i/n);
      box(iron,x,y+.449,z,.119,1.192,.118,3);
      box(gold,x,y+1.009,z,.133,.094,.134,3);
      box(navy,x,y+.126,z,.183,.244,.181,3);
      if(i<n)for(const d of sides)beam(blue,at(i/n,.55+d*.318),at((i+1)/n,.55-d*.318),.037,.042,3);
    }
    for(const h of [.179,.907,1.026])beam(h>1?fir:navy,at(0,h),at(1,h),.093,.1,h>1?1:3);
  }
  function archTower(g){
    const {tube,box,beam}=g;
    const z=-15.451;
    // 塔門前多留一片平台，最後一塊板接到踏面時能看全門框和藍匾。
    const top=R.slope(0,R.frontier(3));
    box(stone,0,(top-6.855)*.5,-9.841,4.802,6.855+top,5.463,2);
    for(let i=0;i<11;i++)box(i%2?"#d6b482":"#c9a77e",0,top+.031,-7.355-i*.33,4.789,.064,.325,2);
    for(const d of sides)rail(g,[2.196*d,top,-10.867],[2.196*d,top,-7.173],4);
    tube("#d7c39e",[0,-7,z],[0,9.94,z],4.996,3.551,16,2);
    for(let i=0;i<16;i++){
      const a=i*pi/8;
      const at=(h,r,t=0)=>[r*sin(a+t),h,z+r*cos(a+t)];
      beam(iron,at(-6.66,5.066),at(9.698,3.656),.323,.401,3);
      if(i!==0)for(const h of [2.989,6.797]){
        const r=4.65-h*.089;
        beam(navy,at(h-1.136,r+.192),at(h+1.116,r-.034),.525,.476,3);
        beam("#ffcf85",at(h-1.018,r+.235),at(h+.953,r+.027),.344,.48,4);
      }
      for(let j=0;j<2;j++){
        const r=6.261-j*.394,h=8.08+j*.212;
        beam(j?iron:oak,at(h,r),at(h,r,pi/8),.237,.497,1);
        beam(teak,at(6.076,4.129),at(h,r),.237,.288,1);
      }
    }
    for(const h of [-2.53,1.572,5.812,8.237,9.883]){
      const r=4.53-h*.076+(h===8.237?2.53:0);
      tube(iron,[0,h-.245,z],[0,h+.015,z],r+.071,r,16,3);
      tube(gold,[0,h+.016,z],[0,h+.111,z],r+.041,r+.018,16,3);
    }
    tube(pine,[0,10.061,z],[0,13.242,z],4.479,.691,16,3);
    tube(brass,[0,13.13,z],[0,14.484,z],.419,.091,9,3);
    box(navy,0,2.817,-11.092,2.762,3.167,.55,1);
    for(let i=-4;i<=4;i++)box(i%2?oak:dark,i*.278,2.941,-10.773,.274,2.948,.115,1);
    for(const d of sides){
      box(iron,d*1.339,3.064,-10.797,.292,3.382,.477,3);
      for(const h of [2.017,3.804])box(brass,d*.668,h,-10.665,1.245,.134,.122,3);
      lamp(g,d*1.343,3.296,-10.52);
    }
    box(iron,0,4.732,-10.68,3.452,.843,.46,3);plaque(g,36,0,4.784,-10.39,2.355,.527);
  }
  function pathDeck(g,s){
    const {beam,box,tube}=g;
    for(let n=0;n<3;n++){
      const from=R.frontier(n),endZ=R.frontier(n+1),done=s.bridge>n;
      const pos=(t,x,h=0)=>{
        const z=from-t*R.span;return [x,R.slope(x,z)+h,z];
      };
      for(const d of sides){
        const cross=pos(1,d*1.161);
        tube(iron,[cross[0],-6.16,cross[2]],cross,.241,.158,8,3);
        for(const u of sides)beam(pine,pos(1,1.167*d,-2.687),pos(1,u*1.159,-.286),.109,.122,3);
        if(done){
          for(const h of [-.22,-.568])beam(h>-.5?oak:iron,pos(0,1.206*d,h),pos(1,1.206*d,h),.201,.226,1);
          rail(g,pos(0,d*1.382),pos(1,d*1.382),3);
          for(let i=0;i<5;i++)beam(brass,pos(.2*i,d*1.225,-.506),pos(.2*i+.2,d*1.225,-.17),.073,.068,3);
        }else{
          for(let j=0;j<14;j++)beam(oak,pos(j/14,1.211*d,-.31-.547*sin(j*pi/14)),pos((j+1)/14,1.211*d,-.31-.547*sin((j+1)*pi/14)),.052,.058,1);
          for(const a of [0,1])beam(dark,pos(a,1.172*d,-.293),pos(a?.863:.119,1.247*d,-.542),.131,.389,1);
        }
      }
      for(let j=0;j<14;j++){
        if(!done&&j>0&&j<13)continue;
        const t=(j+.5)/14,[,y,z]=pos(t,0);
        const col=done?(j%2?"#c88758":"#e1ad78"):dark;
        box(col,0,y-.075,z,2.733,.14,R.span/14-.012,1);
        for(const d of sides){
          tube(iron,[d*1.058,y-.004,z],[d*1.058,y+.011,z],.028,.028,6,3);
          if(done)box(gold,d*.964,y+.006,z,.042,.025,R.span/14,3);
        }
      }
    }
    if(s.bridge<3){
      const z=R.frontier(s.bridge),h=R.slope(0,z);
      for(const d of sides){
        box(navy,d*1.189,h+.309,z,.16,.74,.21,3);
        lamp(g,d*1.188,h+.937,z,s.at==="repair");
      }
      for(let i=0;i<12;i++)box(i%2?chalk:coral,(i-5.5)*.189,h+.117,z+.049,.183,.219,.149,1);
      if(s.at==="repair"){
        const cut=s.shop==="fixed"||s.cut;
        for(let k=-2;k<=2;k++){
          if(cut)box(k%2?fir:end,0,h+.273+(k+2)*.071,z-.137,1.742,.068,.512,1);
          else tube(oak,[-.927,h+.312+(k+2)*.093,z-.104],[.964,h+.312+(k+2)*.093,z-.104],.06,.062,10,1);
        }
      }
    }
  }
  function pennant(g,x,z,y,d,shade){
    const {box,tube,face,beam}=g;
    const c=shade?coral:pine;
    tube(iron,[x,y,z],[x,y+2.94,z],.064,.036,9,3);
    tube(gold,[x,y+2.92,z],[x,y+3.074,z],.083,.011,7,3);
    for(const h of [2.708,1.389])box(brass,x,y+h,z,.176,.052,.169,3);
    for(let i=0;i<8;i++){
      const stripe=i===1||i===6;
      const a=t=>[x+d*.146*t,y+2.726+.046*sin(t*.889),z+.123*sin(t*.791)];
      const b=t=>[x+d*.146*t,y+1.808+.038*sin(t*.889)+Math.max(t-5.013,0)*.121,z+.147*sin(t*.791)];
      face(stripe?end:c,[a(i),a(i+1),b(i+1),b(i)],5);
    }
    const mark=x+.599*d;
    for(const u of sides)beam(chalk,[mark,shade?y+2.123:y+2.417,z+.167],[mark+.277*u,shade?y+2.417:y+2.123,z+.167],.077,.057,5);
  }
  function featherMark(g,x,z,h,hazard){
    const {beam,box,face}=g;
    const paint=hazard?burgundy:pine;
    for(const d of sides){
      for(let j=0;j<4;j++){
        const point=(t,w)=>[x+d*(.096+t*(1.296-j*.119)),h+.027,z+.155*j+.293-t*(.676-j*.049)+w];
        face(hazard?navy:paint,[point(0,0),point(.694,-.194),point(1,-.05),point(.653,.022)],0);
      }
      beam(paint,[x+.072*d,h+.021,z+.85],[x+1.143*d,h+.021,z+.179],.114,.022,1);
      if(hazard)beam(coral,[x-d*.423,h+.053,z+.682],[x+d*.423,h+.053,z-.262],.072,.054,2);
    }
    box(hazard?navy:gold,x,h+.023,z+.08,.128,.043,.797,3);
  }
  function bridge(g,env,s){
    const {beam,box,tube}=g;
    const load=crossingInfo(s);
    env.flight=flight(s);
    hills(g);archTower(g);
    box(stone,0,-3.309,6.728,13.874,6.147,9.509,2);
    box(navy,0,-.264,6.657,14.022,.323,9.118,3);
    for(let i=0;i<37;i++){
      const z=2.195+i*.245;
      for(let j=-1;j<=1;j++)box((i+j)%3?"#ae7551":"#be885f",j*4.605,-.059,z,4.588,.116,.235,1);
      for(const x of [-6.552,-1.346,1.346,6.552]){
        box(iron,x,.01,z,.144,.021,.244,3);
        tube(gold,[x,.021,z],[x,.031,z],.023,.023,7,3);
      }
    }
    for(const d of sides){
      rail(g,[d*6.803,0,2.219],[d*6.803,0,11.13],7);
      rail(g,[d*1.48,0,2.219],[d*6.792,0,2.219],4);
      rail(g,[d*1.979,0,11.13],[d*6.802,0,11.13],4);
      const x=4.051*d,hazard=(d===1)===(s.shadow===1)&&s.at==="supply";
      const c=hazard?coral:sea;
      bench(g,x,2.987,2.427,.857);
      for(const t of sides){
        box(iron,x+t*.967,1.114,2.858,.123,2.237,.136,3);
        beam(iron,[x+t*.969,1.757,2.849],[x+t*.618,2.176,2.849],.083,.081,3);
        box(brass,x+t*.968,2.181,2.851,.153,.137,.167,3);
        lamp(g,x+t*.969,1.539,3.067,!hazard);
      }
      box(c,x,2.163,2.858,2.381,.194,.198,1);
      plaque(g,d===1?35:34,x,2.014,3.033,1.449,.417);
      if(hazard){
        for(const v of sides)beam(coral,[x+v*.424,1.618,3.248],[x-v*.444,.953,3.277],.139,.143,1);
      }else if(s.at==="supply"&&s.cargo)for(let i=0;i<3;i++)
        box(i%2?fir:end,x,.923+i*.13,3.019,1.23,.116,.461,1);
      else box(blue,x,1.031,2.967,.525,.325,.37,1);
      // 通路上也有可在低動態讀出的翼影與叉記，午時與逆光都不只靠顏色。
      featherMark(g,x,4.466,0,hazard);
      pennant(g,x+d*1.812,2.616,0,-d,hazard);
      for(const u of sides)box(c,x+u*1.496,.014,4.558,.082,.027,3.309,3);
      box(dark,d*3.362,.709,9.268,.532,1.436,.863,1);
      lamp(g,d*3.363,1.729,9.263);
    }
    const help=load.relay||load.fast;
    bench(g,-5.941,7.635,1.02);
    for(const u of sides)box(oak,-6.324,1.452,7.676+u*.883,.133,2.909,.144,1);
    box(iron,-6.334,2.71,7.676,.247,.308,2.292,3);
    plaque(g,s.keeper==="local"?37:31,-6.052,2.101,7.676,1.799,.382,pi/2);
    if(help){
      lamp(g,-5.879,1.364,7.365);
      if(load.relay)TrailWorks.kettle(g,-5.881,.957,7.973);
      else for(let i=-2;i<=2;i++)tube(brass,[-5.843,1.051,7.663+i*.141],[-5.643,1.051,7.663+i*.141],.067,.067,7,3);
    }else g.box(navy,-5.899,1.047,7.697,.672,.199,.447,1);
    bench(g,5.894,7.733,1.211);
    if(s.at==="repair"&&!load.fixed&&!s.cut){
      inkLine(g,5.899,7.735);
      for(const v of sides)box(fir,5.803+v*.295,1.233,7.932,.129,.1,.632,1);
    }else for(let j=0;j<6;j++){
      const x=5.519+j*.171;
      tube(j%2?oak:fir,[x,1.061,6.885],[x,1.061,8.69],.083,.083,9,1);
    }
    plaque(g,load.fixed?33:38,5.256,.743,7.752,1.203,.269,-pi/2);
    if(!load.fixed){box(dark,8.147,-.121,7.646,3.325,.235,4.206,1);wagon(g,8.192,7.66)}
    for(const u of sides){
      box(iron,u*1.539,1.452,11.194,.213,3.117,.206,3);
      box(brass,u*1.539,2.538,11.194,.266,.187,.257,3);
    }
    box(dark,0,2.848,11.19,3.568,.241,.29,1);
    pathDeck(g,s);
  }
  function bell(g,x,y,z,r=1){
    const {tube,ball}=g;
    for(const [a,b,ra,rb,c] of [[-.636,-.413,.91,.755,brass],[-.462,-.286,.779,.666,gold],[-.314,.542,.69,.551,brass],
        [.52,.713,.575,.444,gold],[.665,.847,.46,.128,brass],[.836,1.022,.157,.108,iron]]){
      tube(c,[x,y+a*r,z],[x,y+b*r,z],ra*r,rb*r,28,3);
    }
    for(const [a,k] of [[-.597,.934],[-.536,.881],[-.205,.716],[.348,.649],[.509,.612]]){
      tube(gold,[x,y+a*r,z],[x,y+(a+.05)*r,z],k*r,k*r,28,3);
    }
    for(let i=0;i<12;i++){
      const q=i*pi/6;
      ball(navy,x+.647*r*cos(q),y+.063*r,z+.647*r*sin(q),.072*r,.116*r,.072*r,3);
    }
    tube(dark,[x,y-.641*r,z],[x,y-.622*r,z],.829*r,.829*r,28,3);
    tube(iron,[x,y-.634*r,z],[x,y-1.149*r,z],.071*r,.046*r,9,3);
    ball(gold,x,y-.966*r,z,.174*r,.208*r,.174*r,3);
  }
  function crown(g,env,s){
    const {box,beam,tube,face}=g;
    const won=s.at==="won",h=R.rise(0,-1),width=6.471;
    if(!won)env.flight=flight(s);
    hills(g,true);
    tube(stone,[0,-15,0],[0,-.622,0],7.679,7.344,16,2);
    const blocks=[[-6.699,-.75,h],[3.244,7.956,0]];
    for(const [a,b,y] of blocks){
      box(stone,0,(y-1.79)/2,(a+b)/2,2*width,y+1.774,b-a,2);
      for(let i=0;i<19;i++){
        const z=a+(b-a)*(i+.5)/19;
        for(let j=-2;j<=2;j++){
          const x=j*2.572;
          box((j+i)%2?"#bf885c":"#dba971",x,y-.079,z,2.559,.149,(b-a)/19-.009,1);
          for(const d of sides)box(iron,x+1.098*d,y-.002,z,.041,.026,.049,3);
        }
      }
      for(const d of sides)rail(g,[d*6.35,y,a],[d*6.35,y,b],4);
    }
    for(const lane of [-1,0,1]){
      const x=lane*4.258;
      for(let n=0;n<17;n++){
        const z=-.75+3.994*(n+.5)/17;
        box(n%2?oak:fir,x,R.rise(x,z)-.103,z,3.012,.191,.228,1);
      }
      for(const d of sides){
        const p=x+d*1.421;
        beam(iron,[p,-.101,3.284],[p,h-.106,-.82],.132,.214,3);
        beam(brass,[p-d*.154,.013,3.284],[p-d*.154,h+.008,-.82],.071,.033,3);
        if(!lane)rail(g,[p+.274*d,0,3.254],[p+.274*d,h,-.75],3);
        if(lane===d)rail(g,[p+.242*d,0,3.254],[p+.242*d,h,-.75],3);
      }
      if(lane!==0){
        const safe=won||s.beat===2||((s.shadow===0)!==(lane===-1));
        const z=won||s.beat!==0?-2.132:5.035;
        featherMark(g,x,z,R.rise(x,z),!safe);
        for(const a of [-.649,0,.649]){
          const zz=a+1.426;
          for(const d of sides){
            const f=(q,u)=>[x+q,R.rise(x,u)+.037,u];
            beam(safe?chalk:coral,f(d*.321,zz+.133),f(0,zz-.102),.062,.059,1);
          }
        }
        for(const [y,j] of [[h,-4.817],[0,4.066]]){
          const hazard=!safe&&!!y===(z<0);
          pennant(g,lane*6.421,j,y,-lane,hazard);
          lamp(g,lane*6.248,y+1.655,j-.342,!hazard);
        }
        for(let i=0;i<10;i++){
          const z=-.68+i*.392,y=R.rise(x,z);
          box(iron,lane*2.196,y-.143,z,1.344,.277,.374,3);
          for(const d of sides)box(blue,lane*2.21+d*.406,y+.025,z,.128,.072,.328,3);
        }
      }
    }
    // 會合位置的雙環，迎戰時空一半，抵達第三拍才合攏。
    const ready=won||s.beat===2;
    for(let j=0;j<36;j++){
      const point=t=>[.239+1.061*cos(t),h+.014,-1.808+.957*sin(t)];
      beam(j>17&&!ready?navy:j%3?gold:pine,point(j*pi/18),point((j+1)*pi/18),.096,.038,3);
    }
    // 鳥后離開後，移開擋在門後的巢材。仍在本層結算，不提供前往其他樓層的轉移。
    if(won)for(const d of sides)for(let k=0;k<6;k++){
      beam(k%2?oak:dark,[d*2.718,h+.162*k,-7.633],[d*5.363,h+.162*k,-8.057+k*.12],.156,.188,1);
    }else for(let i=0;i<18;i++){
      const q=i*.421+3.432;
      const p=t=>[4.057*cos(t),h+.246+(i%6)*.133,-8.711+1.868*sin(t)];
      beam(i%3?oak:dark,p(q),p(q+1.193),.246,.173,1);
    }
    for(const d of sides){
      for(const x of [2.651,5.762]){
        box(iron,x*d,h+3.299,-6.635,.373,6.61,.378,3);
        for(const k of [.452,2.471,4.62,5.994]){
          box(brass,x*d,h+k,-6.635,.426,.097,.482,3);
          box(navy,x*d,h+k+.124,-6.635,.485,.161,.508,3);
        }
        beam(oak,[x*d,h+4.343,-6.635],[(x-1.134)*d,h+6.461,-6.635],.244,.285,1);
        lamp(g,x*d,h+2.174,-6.316,won);
      }
      for(let i=0;i<17;i++){
        const z=-9+i*.224;
        beam(i%2?navy:blue,[0,h+7.642,z],[d*6.753,h+6.291,z],.219,.188,3);
      }
      beam(brass,[0,h+7.63,-5.279],[d*6.762,h+6.28,-5.279],.092,.171,3);
      box(teal,d*1.94,h+1.833,-6.682,.223,3.621,.306,3);
      box(dark,0,h+6.266,-7.712,5.512,.362,.421,1);
      beam(brass,[2.651*d,h+6.342,-6.602],[2.651*d,h+6.228,-8.032],.178,.187,3);
      // 結算只記本層開通。門後不連接相鄰樓層或其遊戲程式。
      box(iron,d*(won?2.928:.958),h+1.534,-7.046,1.927,3.128,.232,3);
      for(let j=0;j<6;j++){
        const u=d*((won?2:0)+.16+j*.303);
        box(j%2?fir:oak,u,h+1.53,-6.909,.287,2.907,.079,1);
      }
      box(iron,d*2.84,h+1.552,-6.784,1.533,.137,.155,3);
      rail(g,[d*2.727,h,-6.24],[d*6.282,h,-6.24],3);
      rail(g,[d*6.331,0,7.642],[d*1.609,0,7.642],4);
      // 布製風標的下緣與轉換站同色，同一目標在俯瞰也可追蹤。
      for(const x of [2.075,5.793])for(const k of [-1,1]){
        const u=d*x,z=7.779;
        beam(k===1?iron:gold,[u,0,z],[u,2.874,z+k*.255],.078,.069,3);
      }
    }
    box(iron,0,h+3.244,-6.765,4.016,.276,.387,3);
    if(won)for(const d of sides){
      for(let j=0;j<4;j++){
        const h0=h-j*.46;
        box(iron,d*1.183,h0+.273,-7.18-j*1.126,.101,1.162,.101,3);
        lamp(g,d*1.183,h0+1.106,-7.18-j*1.126,true);
        if(j<3)beam(fir,[d*1.182,h0+.642,-7.18-j*1.126],[d*1.182,h0+.182,-8.306-j*1.126],.081);
      }
    }
    box(oak,0,h+6.47,-6.674,12.24,.44,.454,1);
    bell(g,0,h+5.271,-7.636,.942);
    if(won){
      // 補給袋沿用原劇本，已開的塔門只顯示退路。
      box(teak,1.407,h+.331,-3.763,.748,.66,.674,1);
      for(const d of sides)box(iron,1.407+d*.269,h+.338,-3.41,.064,.697,.055,3);
      for(let i=0;i<4;i++)tube(oak,[1.112,h+.74,-4+i*.149],[1.762,h+.74,-4+i*.149],.071,.071,8,1);
      for(const d of sides){
        box(brass,1.407+d*.214,h+.737,-3.763,.041,.168,.629,3);
        for(let i=0;i<14;i++)box(dark,d*1.326,h-.158*i-.113,-6.921-i*.391,.123,.42,.434,1);
      }
      for(let i=0;i<14;i++)box(i%2?oak:fir,0,h-.157*i-.091,-6.921-i*.391,2.71,.191,.399,1);
    }
    if(!won)plaque(g,39,0,h+2.812,-6.479,2.006,.473);
    else for(const d of sides){
      lamp(g,1.756*d,h+2.589,-6.42);
      box(iron,1.76*d,h+2.744,-6.678,.122,.18,.513,3);
    }
  }
  function doorstep(g,env,s,sun){
    const {box,beam}=g;
    TrailWorks.builders(g,env,s,sun);
    // 第二戶在回家後才立起。往北退一個街廓，保留工坊和公庫的動線。
    for(const d of sides)for(const v of sides){
      const x=7.629+d*2.287,z=-7.622+2.214*v;
      box(oak,x,1.652,z,.177,3.283,.178,1);
      box(stone,x,.159,z,.365,.334,.377,2);
      beam(fir,[x,3.271,z],[7.629,5.04,z],.181,.156,1);
      beam(oak,[x,3.203,z],[7.629,3.203,z],.164,.149,1);
    }
    box(dark,7.629,5.024,-7.622,.172,.177,4.886,1);
    if(s.at==="window"){
      box(oak,-7.346,1.306,3.715,2.115,.18,.486,1);
      for(const d of sides){
        box(teak,-7.346+.767*d,.81,3.711,.133,.962,.189,1);
        box(iron,-7.346+.767*d,1.364,3.93,.22,.222,.063,3);
      }
      windowFrame(g,-7.346,2.298,3.667,.947);
      box(chalk,-6.657,1.619,3.891,.281,.388,.041,2);
      g.tube(coral,[-6.657,1.609,3.918],[-6.657,1.609,3.94],.091,.091,14,2);
      g.tube(gold,[-6.657,1.609,3.941],[-6.657,1.609,3.956],.052,.049,9,3);
    }
    if(s.at==="end"){
      // 結束時，水壺和窗台各留一抹綠。
      g.tube(pine,[-6.83,1.222,3.769],[-6.83,1.459,3.769],.104,.084,12,3);
      g.tube(brass,[-6.83,1.45,3.769],[-6.83,1.545,3.769],.06,.062,12,3);
      g.tube("#4c8b58",[-6.83,1.477,3.769],[-6.722,1.859,3.767],.009,.006,6,5);
      for(const d of sides){
        const x=-6.763;
        g.face("#83b654",[[x,1.666,3.767],[x+.078*d,1.745,3.81],[x+.184*d,1.78,3.76],[x+.061*d,1.683,3.754]],5);
      }
    }
  }
  return {bridge,crown,doorstep,flight};
})();
