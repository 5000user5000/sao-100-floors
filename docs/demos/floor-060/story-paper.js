"use strict";
// 第 060 層《拆城那天》故事美術。由圖層呈現已存在的遊戲狀態，沿用舊版繪圖供玩家對照。
// AI 輔助繪製場景與製作介面，作者審校 @rg147258。插畫 CC BY-SA 4.0，程式 MIT。
function createStoryPaper060(demoPlazaSource){
  const northBackdrop="paper/north.webp";
  const storyPlates={
    street:"paper/street.webp", hill:"paper/hill.webp", yard:"paper/yard.webp",
    house:"paper/house.webp", final:"paper/final.webp"
  };

  // 銜梁鳥后。以胸骨為原點，投影沿用同一組飛羽、尾羽及冠羽的輪廓。
  function northQueen(folded,shadow=false){
    const ns=folded?'nqRest':'nqWind';
    const paint=k=>k.startsWith('#')?k:`url(#${ns}${k})`;
    const grad=(k,colors,dir='x2="0" y2="1"')=>
      `<linearGradient id="${ns}${k}" ${dir}>${colors.split(' ').map((c,i,a)=>
        `<stop offset="${i/(a.length-1)}" stop-color="#${c}"/>`).join('')}</linearGradient>`;
    const defs=shadow?'':`<defs>
      ${grad('quill','234968 40728f 315379 253f62 173955')}
      ${grad('blue','4c9fae 6bb5bd 357a9c 235877 294660')}
      ${grad('teal','8ecac4 62b5b6 3a8ba3 33728a 2d5579')}
      ${grad('mantle','c0e4d9 70b5bf 33809e 225274 193955','x1=".18" x2=".61" y2="1"')}
      ${grad('fold','9ccbc7 488a9f 336788 243b5d 284564')}
      ${grad('honey','fff8d4 f7d78a e9ad55 a76038','x1="0" x2=".72" y2=".9"')}
      ${grad('plume','ffe9ab f8d67c d99241 aa653e','x1=".7" x2=".35" y2=".95"')}
      ${grad('snow','fffdf0 fbf4df e7dbc0 98afb1 456080','x1=".26" x2=".74" y2=".99"')}
      <radialGradient id="${ns}breast" cx=".35" cy=".25" r=".77">
        <stop stop-color="#fffdf0"/><stop offset=".43" stop-color="#fff2d7"/>
        <stop offset=".69" stop-color="#e3d6b9"/><stop offset=".87" stop-color="#9fbbbe"/>
        <stop offset="1" stop-color="#52718a"/>
      </radialGradient>
      <filter id="${ns}wash" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency=".14 .19" numOctaves="3" seed="19" result="grain"/>
        <feColorMatrix in="grain" values="0 0 0 0 1  0 0 0 0 .99  0 0 0 0 .93  0 0 .76 0 -.26" result="paper"/>
        <feComposite in="paper" in2="SourceGraphic" operator="in" result="wash"/>
        <feComposite in="wash" in2="SourceGraphic" operator="over" result="paint"/>
        <feDisplacementMap in="paint" in2="grain" xChannelSelector="G" yChannelSelector="R" scale="1.65"/>
      </filter>
    </defs>`;
    const shape=(d,c,edge='#284767',w=.78)=>shadow?`<path d="${d}"/>`:
      `<path d="${d}" fill="${paint(c)}" stroke="${edge}" stroke-width="${w}"/>`;
    const tint=(d,c,a=1)=>shadow?'':`<path d="${d}" fill="${paint(c)}" opacity="${a}"/>`;
    const ink=(d,c,w=.75,a=.7)=>shadow?'':`<path d="${d}" stroke="${c}" fill="none" stroke-width="${w}" opacity="${a}"/>`;
    const both=f=>[1,-1].map(s=>`<g transform="scale(${s} 1)">${f(s)}</g>`).join('');
    const n=x=>Math.round(x*10)/10;

    // 各片從羽根往外畫。羽軸沿圓弧向尖端彎曲，左右羽瓣寬度不等。
    function pen([x,y,u,v,r,b,c],i){
      const l=Math.hypot(u-x,v-y),a=n(Math.atan2(v-y,u-x)*180/Math.PI);
      const pt=(t,h=0)=>`${n(l*t)} ${n(b*4*t*(1-t)+h*r)}`;
      const end=pt(1),nick=.65+.061*(i%4);
      const split=(r>7&&i%3!==2)?
        `Q${pt(.84,.46)} ${pt(nick,.62)}L${pt(nick-.11,.3)} ${pt(nick-.035,.68)} Q${pt(.35,1.6)} ${pt(0,.55)}`:
        `C${pt(.78,.83)} ${pt(.32,1.54)} ${pt(0,.55)}`;
      return `<g transform="translate(${x} ${y}) rotate(${a})">`+
        shape(`M${pt(0,-.54)}C${pt(.29,-1.18)} ${pt(.69,-.26)} ${pt(.88,-.08)}Q${pt(.96,-.02)} ${end}${split}Z`,c,'#284a66',.62)+
        tint(`M${pt(.07,.55)} Q${pt(.48+r*.002,.32)} ${pt(.92,.04)}Q${pt(.47,1.5)} ${pt(.07,.55)}`,'#a9dadd',.13)+
        ink(`M${pt(.18)}Q${pt(.62,b*.48/r)} ${pt(.96)}
          M${pt(.50,.08)}Q${pt(.62,.22)} ${pt(.73,.52)}
          M${pt(.60,.02)}L${pt(.81,.32)}`,i%4?'#c4e8df':'#ffdc92',.67,.66)+
        '</g>';
    }
    const fan=rows=>rows.map(pen).join('');

    const tail=both(s=>fan(folded?[
      [7,21,27,80,9,-3,'quill'],[5,24,21,94,9,0,'blue'],[3,25,12,104,8,-2,'quill']
    ]:[
      [10,20,52,71,11,5,'quill'],[8,28,42,89,10,3,'blue'],
      [7,28,32,92,9,-1,'quill'],[4,29,21,102+3*s,9,-3,'teal'],
      [2,33,Math.max(3,7+3*s),110+3*s,9,1,'quill']
    ]));
    function soar(s){
      // 兩側翅尖迎風高度及扇面各異。先鋪次級飛羽，再覆初級飛羽和肩羽。
      const lift=s<0?-5:4;
      const long=fan([
        [25,-12,57,37,14,8,'quill'],[33,-21,76,32,14,7,'blue'],
        [41,-26,89,31+lift,14,9,'quill'],[51,-35,108,21+lift,15,8,'quill'],
        [58,-42,131,17+lift,15,9,'blue'],[66,-45,151,3+lift,16,11,'quill'],
        [75,-48,174,-5+lift,16,12,'quill'],[81,-50,187,-24+lift,15,13,'blue'],
        [90,-51,207,-38+lift,15,13,'quill'],[95,-55,220,-61+lift,14,14,'quill'],
        [91,-60,214,-84+lift,12,12,'blue'],[84,-62,188,-98+lift,10,10,'quill']
      ]);
      const middle=fan([
        [23,-12,54,23,10,2,'blue'],[34,-22,71,17,11,3,'teal'],
        [41,-27,84,11,11,2,'blue'],[50,-35,99,7,11,3,'blue'],
        [56,-42,112,-2,12,4,'teal'],[62,-49,126,-11,12,5,'blue'],
        [69,-50,142,-21,12,6,'blue'],[74,-55,155,-34,11,5,'teal'],
        [79,-57,165,-48,10,5,'blue'],[84,-59,172,-62,9,4,'teal']
      ]);
      return long+middle+
        shape('M9 -9C32 -19 45 -54 69 -62Q86 -72 102 -67C117 -65 140 -68 156 -72Q138 -60 108 -57L123 -55Q110 -50 98 -50L109 -46Q101 -44 94 -45Q97 -39 106 -35Q96 -35 86 -40Q90 -33 97 -30Q87 -29 77 -35Q80 -25 88 -23Q75 -21 66 -27Q68 -21 75 -17Q62 -16 55 -22Q57 -14 64 -11L47 -14Q49 -7 56 -3L40 -6Q41 -1 46 4Q32 3 28 0L35 11L16 15Z','mantle')+
        tint('M21 -11Q44 -32 57 -47Q68 -59 82 -61L70 -55Q87 -63 107 -61L95 -59L110 -58Q93 -56 86 -52L91 -51L70 -49L75 -47L59 -42L65 -41Q53 -38 43 -24L45 -29Z','#c0e3d7',.46)+
        tint('M26 -7Q34 -7 45 2Q38 1 30 -1ZM39 -15L56 -4Q46 -6 39 -15ZM51 -24Q59 -16 67 -15Q60 -13 51 -24ZM64 -34Q72 -25 81 -24Q69 -24 64 -34ZM78 -42Q87 -37 91 -35Q82 -36 78 -42ZM91 -54L104 -50Q97 -50 91 -54Z','honey',.98)+
        ink('M28 -17Q37 -23 43 -33M39 -21Q60 -52 76 -55M49 -35Q60 -50 71 -54M69 -57Q81 -66 99 -64M90 -63Q113 -63 132 -67M32 -9L41 -15M53 -26L62 -28M73 -44L82 -46M68 -40L73 -40','#e4f5e5',1.12,.87)+
        ink('M36 -15Q44 -14 48 -9M42 -21Q51 -22 58 -16M55 -31Q62 -28 68 -28M69 -40Q78 -34 84 -34M84 -50Q90 -46 96 -47M55 -37L64 -38M74 -53L87 -54','#2a566d',.86,.78);
    }
    function tuck(s){
      return `<g transform="rotate(${s<0?3:-2} 21 -22)">`+
        shape('M13 -21C34 -40 52 -22 50 8Q48 50 23 84L13 36Z','fold')+
        fan([[32,3,19,91,8,-8,'quill'],[40,0,28,78,9,-7,'blue'],
             [43,-2,35,71,8,-6,'quill'],[44,-7,44,59,7,-6,'blue'],
             [39,-11,46,44,8,-7,'teal'],[35,-14,36,49,9,-5,'blue'],
             [27,-10,30,52,9,-4,'teal']])+
        shape('M16 -21C42 -43 55 -10 49 17L46 8Q47 18 43 26L41 16Q42 29 35 34L34 26Q28 41 19 44Q29 4 16 -21Z','mantle')+
        tint('M29 -20Q44 -26 47 -5L42 -11L43 -6Q37 -19 29 -20ZM36 2L39 15L35 11L34 19L30 10Z','honey',.85)+
        ink('M29 -23Q42 -26 47 -9M43 -1Q46 8 43 16M34 -7L36 -1M31 20L29 26','#d0f0e9',1.1)+
        '</g>';
    }
    const body=shape('M-17 -23C-44 -12 -36 29 -26 49L-26 42Q-22 60 -6 68L-7 63L1 72L4 64L9 68L16 56L16 60Q33 45 34 18L36 25Q43 -11 16 -25Z','fold')+
      shape('M-14 -27C-27 -16 -33 -6 -29 18L-26 12Q-27 29 -19 39L-19 32L-11 48L-11 44Q-7 53 1 57L-1 50L7 55L12 44L12 49Q20 43 22 31L23 36Q31 28 29 8L32 11C33 -24 11 -31 -14 -27Z','breast','#5e7073',.65)+
      tint('M-25 -6Q-26 19 -16 22L-17 15L-10 27L-10 19Q-2 31 5 30L0 21Q16 25 22 13L22 19Q31 11 30 0L16 -13Z','#a79b86',.33)+
      tint('M-25 13Q-21 28 -14 30L-16 23Q-10 33 -5 34L-8 29L4 36L-1 27Q12 33 20 24Q18 36 8 41L9 37L2 41L-6 35L-5 39Q-19 34 -25 13Z','#fff9e3',.64)+
      ink('M-27 5L-25 15M-23 11Q-21 17 -17 20M-15 21L-10 25M-4 29L2 32M5 37L10 36M-6 40L-3 44M-21 37L-15 47M24 36L21 44','#fffbed',1.27,.88)+
      ink('M25 11Q23 19 17 23M17 28L12 32M-15 35L-9 41M2 47L6 45M14 43L9 52','#8c8b81',.67,.76);
    const feet=both(s=>`<g transform="translate(12 ${s===1?52:50})">`+
      shape('M-3 -3L2 -5Q3 1 2 4Q11 3 10 11Q8 7 5 9Q9 14 5 17Q6 10 1 11Q-2 10 -3 16Q-7 11 -2 7L-6 8Q-7 5 -2 3Z','honey','#604839',1)+
      tint('M5 10Q10 14 4 18Q6 14 5 10ZM-4 11L-3 17Q-7 14 -4 11ZM8 7Q13 9 10 13Z','#253747')+
      ink('M-2 7Q3 5 5 9M-1 3L2 2','#ffecb1',1)+
      '</g>');
    const crest=shape('M-18 -39Q-33 -53 -31 -69Q-27 -61 -16 -56Q-25 -69 -22 -79Q-18 -69 -10 -68Q-7 -78 3 -90Q-2 -73 4 -67Q11 -77 26 -85Q16 -72 15 -61Q23 -69 39 -70Q27 -65 21 -52L35 -59Q33 -48 17 -39Z','plume','#996d46',.88)+
      tint('M-21 -60L-16 -54L-17 -48L-26 -60L-18 -55ZM-10 -52Q-12 -65 -1 -81L-5 -64L-2 -67L-5 -56ZM5 -54Q7 -68 20 -78L12 -66L15 -68L9 -57ZM16 -53Q18 -61 29 -67L23 -60Z','#fff3c0')+
      ink('M-19 -55L-25 -60M-12 -63L-17 -69M-8 -55L-5 -68M5 -58Q10 -70 17 -74M14 -51L24 -61M23 -49L30 -54','#a96640',.9,.78);
    const head=shape('M-23 -39C-21 -55 2 -64 17 -52Q26 -47 28 -36L34 -40L30 -31Q35 -29 41 -31Q38 -24 28 -21L35 -20Q31 -14 24 -14L30 -11Q24 -6 15 -7Q8 -2 -4 -1C-17 0 -30 -19 -23 -39Z','mantle')+
      shape('M-24 -34Q-23 -54 -6 -53L-10 -57Q-1 -55 4 -52L4 -55Q14 -52 19 -45L16 -45Q21 -39 27 -42L22 -34L17 -29Q24 -26 33 -28Q29 -23 21 -22L27 -21Q23 -17 18 -16Q18 -12 27 -10L18 -9Q18 -5 24 -4Q21 -1 14 -2L19 0Q13 5 7 5L9 10Q4 10 -3 8L1 13Q-9 12 -14 5L-13 9Q-22 4 -21 -4L-24 -2L-23 -10L-28 -7Q-26 -15 -26 -23L-30 -23Q-26 -27 -24 -34Z','snow','#636e73',.75)+
      tint('M-22 -38Q-12 -50 -3 -47L-4 -43Q2 -48 14 -45L10 -48Q-2 -55 -11 -50L-8 -50Q-16 -50 -22 -38Z','#fffdf3')+
      tint('M-18 -19Q-14 -8 -8 -7L-11 -10Q-4 -4 2 -6L-3 -9Q7 -7 13 -13L8 -8Q12 -6 17 -7Q12 0 0 0L4 4Q-7 4 -15 0L-14 4Q-21 -2 -18 -19Z','#fff9de',.86)+
      ink('M-20 -40L-15 -46M-12 -45L-8 -48M-2 -49L4 -47M-4 -45L0 -46M16 -24L22 -25M11 -17L16 -20M-6 -3L-2 -1M6 2L10 0','#b19977',.71,.69)+
      tint('M-25 -39Q-19 -38 -11 -31L-12 -25L-15 -19L-16 -23Q-24 -27 -25 -39ZM-7 -31Q5 -40 21 -40L16 -36Q23 -35 28 -38Q26 -32 12 -30L15 -28Q8 -26 3 -27L5 -23Q-2 -24 -8 -28Z','#183953')+
      tint('M-25 -42L-16 -39L-13 -35L-21 -38ZM-7 -35Q4 -44 18 -43Q6 -41 -3 -35Z','plume')+
      (shadow?'':`<g fill="#ffc04e" stroke="#100f1b" stroke-width="1">
         <path d="M-22 -35L-14 -30Q-21 -25 -22 -35Z"/><path d="M-3 -31Q1 -35 9 -35Q6 -26 -3 -31Z"/>
         <circle cx="-18.6" cy="-31.6" r="1.6" fill="#102736"/><circle cx="2.4" cy="-32.2" r="2.3" fill="#102736"/>
       </g><g fill="#fffbde"><circle cx="1" cy="-33" r=".9"/><circle cx="-19.3" cy="-32.3" r=".6"/></g>`)+
      shape('M-16 -23L-1 -24Q-3 -14 -13 -14Z','#c87639','#623e32')+
      shape('M-20 -24Q-16 -32 -10 -31Q-5 -31 0 -24Q-7 -25 -12 -20Q-16 -17 -14 -11Q-23 -15 -20 -24Z','honey','#704335',1.17)+
      tint('M-19 -21Q-19 -29 -10 -29L-7 -27Q-15 -28 -19 -21Z','#fff4bd')+
      tint('M-10 -26Q-7 -29 -5 -25ZM-20 -19L-15 -18L-14 -11Q-19 -14 -20 -19Z','#433a3b');
    const finish=shadow?'fill="#263f55" stroke="#263f55" stroke-width=".8" opacity=".46"':`stroke="none" filter="url(#${ns}wash)"`;
    return `<g stroke-linejoin="round" stroke-linecap="round" ${finish}>${defs}${tail}${folded?'':both(soar)}${body}${folded?both(tuck):''}${feet}<g transform="${folded?'translate(-2 8) rotate(-8)':'rotate(-3)'}">${crest}${head}</g></g>`;
  }

  /* 北塔插畫採 920 × 613⅓ 的遊戲座標。臺面、木車、翼影分層，故事判斷仍讀原本的 crossingInfo。 */
  const northPaperScene=(s)=>{
    const {fixed,shadow,repair,lost}=crossingInfo(s),built=s.bridge||0;
    const boss=s.at==='boss',fold=boss&&s.beat===2,passing=built===3&&!boss;
    const x=shadow===1?737:183, flight=boss?460:(repair?920-x:x)<460?242:678;
    const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
    const pt=(x,y)=>x.toFixed(1)+' '+y.toFixed(1);
    const H=n=>356+261*(n/18)**1.5, A=y=>58+(y-356)*.58;
    const L=(a,b,c,d,stroke,w=1,opacity=1)=>`<path d="M${pt(a,b)}L${pt(c,d)}" fill="none" stroke="${stroke}" opacity="${opacity}" stroke-width="${w}"/>`;
    const timber=['#ebc59a','#f4d8ac','#ddb18a','#feddb2','#eac69d','#f0cfaa'];
    const noise=i=>{const v=Math.sin(847.93*i)*3054;return v-Math.floor(v)};
    const plank=n=>{
      const top=H(n),bot=H(n+1),a=A(top),b=A(bot),h=bot-top,m=(top+bot)*.5;
      return `<g>
       <path d="M${pt(460-a,top)} H${460+a} L${pt(460+b,bot)} H${460-b}Z" fill="${timber[n%6]}" stroke="#957558" stroke-width=".95"/>
       <path d="M${pt(460-a,top)} H${460+a} L${pt(460+b,bot)} H${460-b}Z" fill="url(#boardLight)"/>
       ${L(461-a,top+1,459+a,top+1,'#fffae6',1.35)}${L(461-b,bot-1,459+b,bot-1,'#91664c',1.2,.62)}
       ${seq(11,j=>{const seed=n*53+j*6+8,ux=460-a+noise(seed)*1.52*a,uy=m+(noise(seed+2)-.5)*h*.89,len=(.06+noise(seed+1)*.4)*a;
         return `<path d="M${pt(ux,uy)}q${pt(len*.44,noise(seed+3)*2-1.1)} ${len.toFixed(1)} 0" fill="none" stroke="${j%3?'#915931':'#fffceb'}" stroke-width="${j%3?.7:1.15}" opacity="${j%3?.34:.68}"/>`})}
       ${n%4===3?`<ellipse cx="${460+a*(noise(n)-.5)}" cy="${m}" rx="${a*.054}" ry="${h*.092}" fill="none" stroke="#97674e" stroke-opacity=".52"/>`:''}
       ${[-1,1].map(d=>`<circle cx="${460+d*A(m)*.866}" cy="${m}" r="${.88+n*.087}" stroke="#fff4dd" stroke-width=".7" fill="#826b58"/>`).join('')}</g>`;
    };
    function rail(side){
      const line=(offset,w,c)=>L(460+side*(58+offset),355,460+side*(210+offset),617,c,w);
      return line(0,9,'#876e5b')+line(-1,6,'#c19d7d')+line(-2,1.8,'#f6dfb5');
    }
    function tether(d){
      const post=(x,y,k)=>`<g transform="translate(${460+d*x} ${y}) scale(${k})">
        <path d="M-7 5V-66H7V3L0 6Z" fill="#b38f70" stroke="#836a55"/>
        <path d="M-6 -65H2V3H-6Z" fill="#e9be92"/><path d="M-6 -64H6M-5 -55V-22M-2 -14V-7" stroke="#ffecd3" stroke-width="2"/>
        <path d="M-8 -63H8V-56H-8Z M-8 -15H8V-8H-8Z" fill="#607584" stroke="#435e72"/>
        <path d="M-5 -60H-1M-5 -12H-1" stroke="#d9dfdf" stroke-width="2"/>
        <ellipse rx="7.3" ry="2.8" cy="-66" fill="#e3c9a3" stroke="#ad8a64"/>
        ${seq(4,k=>`<path d="M-9 ${-51+3*k}l18 1.4" stroke="#a4784c" stroke-width="3.3"/><path d="M-9 ${-52+3*k}l18 1.4" stroke="#ffebc3" stroke-width="2.1"/>`)}
      </g>`;
      const ps=[[60,360,.38],[112,439,.61],[216,612,1.05]];
      const rope=`M${pt(460+60*d,343)} q${pt(25*d,53)} ${pt(52*d,69)} Q${pt(460+153*d,511)} ${pt(460+216*d,564)}`;
      return `<path d="${rope}" stroke="#956e4c" stroke-width="4" fill="none"/><path d="${rope}" stroke="#ffebba" stroke-width="2.35" fill="none"/><path d="${rope}" stroke="#b5926b" stroke-width="1.3" stroke-dasharray="2.5 4" fill="none"/>`+ps.map(q=>post(...q)).join('');
    }
    function load(cx,kind){
      const logs=kind==='logs';
      return `<g data-cargo="${kind}" transform="translate(${cx} 451)">
        <ellipse rx="77" ry="9" fill="#624d4c" opacity=".26"/>
        ${seq(3,i=>`<g transform="translate(${i*4} ${-i*12})"><path d="M-59 -12L-48 -19L65 -18L57 -10V2H-59Z" fill="${logs?'#b88050':'#e1b07c'}" stroke="#916545"/>
        <path d="M-59 -11L-48 -18H64L57 -11Z" fill="${logs?'#d1955d':'#ffdfaf'}"/><path d="M-55 -6h76m4 0h27M-36 -8H-8" stroke="#986034" stroke-width=".8"/>${logs?'<ellipse cx="-55" cy="-8" rx="7" ry="8" fill="#ffda97" stroke="#a87549"/>':''}</g>`)}
        <path d="M-38 -42L-42 3M37 -41L33 3" stroke="#517e8d" stroke-width="7"/>
        <path d="M43 -30L47 -97" stroke="#946340" stroke-width="3"/><path d="M47 -97Q24 -104 4 -94L13 -83L0 -69Q23 -77 45 -69Z" fill="#ffbf6c" stroke="#d7975c"/>
      </g>`;
    }
    const deck=seq(3,i=>{const n=12-6*i,t=H(n),b=H(n+6);
     if(i<built)return `<g data-deck="${i+1}">${seq(6,j=>plank(n+j))}</g>`;
     const next=i===built&&repair;
     return `<g data-gap="${i+1}"><path d="M${pt(460-A(t)+3,t)}H${457+A(t)}L${pt(457+A(b),b-1)}H${463-A(b)}Z" fill="${next?'#ffda87':'#376a92'}" fill-opacity="${next?.24:.13}" stroke="${next?'#fff3ac':'white'}" stroke-width="2" stroke-dasharray="5 5"/>
     ${[-1,1].map(d=>`<path d="M${pt(460+d*A(t+7),t+7)}l${-d*31} 0l${d*11} 4l${-d*5} 4l${d*31} .4Z" fill="#dab489" stroke="#ad7956"/>`).join('')}</g>`;
    });
    const size=boss?(fold?1.12:1):passing?.56:repair?.57:.77;
    return `<div class="vellum"><img src="${northBackdrop}" alt="" width="1536" height="1024"><svg class="ink-layer" viewBox="0 0 920 613.3333" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">
      <defs>
      <linearGradient id="boardLight"><stop stop-color="#5e6392" stop-opacity=".32"/><stop offset=".16" stop-color="#9390a8" stop-opacity=".13"/><stop offset=".46" stop-color="#fffad7" stop-opacity=".44"/><stop offset=".88" stop-color="#ffe2bd" stop-opacity=".09"/><stop offset="1" stop-color="#80747c" stop-opacity=".25"/></linearGradient>
      <filter id="duskShadow" x="-25%" y="-50%" width="150%" height="200%"><feGaussianBlur stdDeviation="4"/></filter></defs>
      ${rail(-1)+rail(1)}${deck}${tether(-1)+tether(1)}
      ${repair?load(x,fixed||s.cut?'boards':'logs'):''}
      ${lost?`<g transform="translate(${920-x} 460)"><path d="M-54 9Q34 -18 12 4Q6 14 1 8T54 6Q85 8 71 70" fill="none" stroke="#925427" stroke-width="5"/><path d="M-54 8Q34 -19 12 3Q6 13 1 7T54 5Q85 7 71 69" stroke="#ffdd8f" fill="none" stroke-width="3"/></g>`:''}
      ${!repair&&!passing&&!fold?`<g transform="translate(${x} 463) scale(.54 .18)" filter="url(#duskShadow)">${northQueen(false,true)}</g>`:''}
      <g data-queen="${fold?'folded':'spread'}" transform="translate(${flight} ${boss?170:passing?138:171}) scale(${size}) rotate(${boss?0:flight<450?-9:9})">${northQueen(fold)}${lost?'<g transform="translate(-31,72) rotate(-9)" stroke="#805330" stroke-width="1.3"><rect width="85" height="9" rx="3" fill="#cc925d"/><rect y="9" width="87" height="9" rx="3" fill="#eab880"/><path d="M22 0v19M60 0v19" stroke="#406b76" stroke-width="5"/></g>':''}</g>
    </svg></div>`;
  };

  // 只讀既有故事狀態。畫面使用 1536 × 1024 座標，事件、存檔與判定都留在遊戲本身。
  function storyPaperScene(name,s={}){
   const descriptions={
    street:'西北舊街依序留有新杉木、磨亮的舊木和長苔的青石門檻。石階往左上坡，車轍向右。',
    hill:'背風坪的界樁刻著圓窗鎮徽。小琉璃抱著薄荷站在對面，兩側各有一盞燈。',
    yard:'雲帆車伕在兩副屋架前停下最後一車木料，手裡握著韁繩。',
    house:'藍門通往私宅，工坊另有臨街的木門。桌上的兩把鑰匙分別繫著藍色及杏色緞帶。',
    final:s.installed?'小琉璃望著重新安好的藍色圓窗，窗臺上留著薄荷。':'小琉璃站在窗前，藍色圓窗還沒安回去。'
   };
   const lab=(x,y,text,kind='')=>`<span aria-hidden="true" class="place-note ${kind}" style="left:${x}%;top:${y}%">${text}</span>`;
   const tone=`<defs>
    <radialGradient id="glowPear"><stop stop-color="#ffffeb"/><stop offset=".13" stop-color="#fffbb4" stop-opacity=".95"/><stop offset=".34" stop-color="#ffca56" stop-opacity=".75"/><stop offset="1" stop-color="#ffb94b" stop-opacity="0"/></radialGradient>
    <radialGradient id="glassPear"><stop stop-color="#fffde1" stop-opacity=".92"/><stop offset=".73" stop-color="#ffd48d" stop-opacity=".5"/><stop offset="1" stop-color="#ff9a5a" stop-opacity="0"/></radialGradient>
    <linearGradient id="homeDusk" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#564b91" stop-opacity=".3"/><stop offset=".85" stop-color="#b2614d" stop-opacity=".09"/></linearGradient>
   </defs>`;
   const glow=(x,y,z)=>`<g class="letter-light" transform="translate(${x} ${y}) scale(${z})">
    <circle r="134" fill="url(#glowPear)"/><circle r="89" fill="url(#glowPear)" opacity=".7"/>
    <path d="M0 -82Q3 -6 15 -4L66 0Q4 3 3 11L0 95Q-3 6 -12 4L-68 0Q-3 -3 -3 -17Z" fill="#fffde6" opacity=".94"/>
    <circle r="10" fill="#fff"/><circle r="20" fill="none" stroke="#fffcce" stroke-width="2.4"/></g>`;
   let ink='',notes='',description=descriptions[name];
   if(name==='street'){
    const rubbing=(s.marks||0)&7;
    for(const [i,[x,y]] of [[748,475],[707,621],[813,823]].entries()){
     if(rubbing&(1<<i))ink+=`<g data-rubbing="${i}" transform="translate(${x} ${y}) rotate(${i===1?-4:3})">
      <circle r="43" fill="#394d58" opacity=".18" cy="6"/>
      <circle r="41" fill="#fffdf3" stroke="#f6dfb3" stroke-width="3"/><circle r="32" fill="#3c856f"/>
      <path d="M-14 -1L-4 10L16 -11" fill="none" stroke="white" stroke-width="6.3" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    }
    if(s.at==='atlas')ink+=`<path d="M316 426Q214 381 281 317T285 184" fill="none" stroke="#25566f" stroke-width="11" opacity=".35" stroke-linecap="round"/>
    <path d="M316 426Q214 381 281 317T285 184" fill="none" stroke="#fff8d0" stroke-width="7" stroke-dasharray="12 16" stroke-linecap="round"/><path d="M249 230L285 184L291 231" stroke="#fdf4cf" stroke-width="8" fill="none" stroke-linecap="round"/>`;
    description+=' 已拓印 '+[1,2,4].filter(bit=>rubbing&bit).length+' 道。';
   }else if(name==='hill'){
    if(s.light>=1)ink+=glow(505,441,1.23);
    if(s.light>=2)ink+=glow(1223,447,.83);
    description+=s.light===2?' 對面已回光。':s.light?' 界樁旁的燈已亮。':'';
   }else if(name==='yard'){
    if(s.ledger)notes+=lab(33,73,'備用車軸','noted');
    if(s.route)notes+=lab(67,73,'一壺熱茶','noted');
    if(s.at==='frame')ink+=glow(946,276,.41)+glow(1291,303,.41);
   }else if(name==='house'){
    const mobile=s.shop==='mobile';
    if(mobile||s.shop==='fixed'){
     notes=lab(mobile?82:67,60,mobile?'移動工坊':'固定工坊','workshop');
     if(s.at==='rota')ink+=glow(845,421,1.13);
     description+=mobile?' 木匠隨車搶修。':' 木匠留在鎮上。';
    }
   }else if(name==='final'){
    if(!s.installed){
     // 在原畫對應位置引用同棟房子前一幕的實際木窗板，安窗後只需撤下這一層。
     ink+=`<defs><clipPath id="oakCasement"><ellipse cx="569" cy="369" rx="208" ry="212"/></clipPath></defs>
      <g data-panel="shutters" clip-path="url(#oakCasement)">
       <image href="${storyPlates.house}" x="-599" y="-110" width="3379" height="2225" preserveAspectRatio="none"/>
       <rect x="334" y="145" width="488" height="445" fill="url(#homeDusk)"/>
      </g><ellipse cx="569" cy="369" rx="208" ry="212" fill="none" stroke="#755035" stroke-width="8" opacity=".85"/>`;
     if(s.showTicket)notes+=lab(49,79,'琉璃汐城　·　舊貨籤','noted');
    }else{
     if(s.light>0)ink+=`<ellipse cx="574" cy="368" rx="186" ry="186" fill="url(#glassPear)" opacity="${s.light===2?.81:.35}"/>`+glow(491,421,1.03);
     if(s.light>1)ink+=glow(655,420,1.06);
     description+=' 藍窗回光 '+(s.light||0)+' 次。';
    }
   }
   return `<div class="vellum folio-art" data-plate="${name}" data-glints="${s.light||0}">
     <img src="${storyPlates[name]}" width="1536" height="1024" alt="${description}" decoding="sync">
     ${ink?`<svg class="ink-layer" viewBox="0 0 1536 1024" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${tone}${ink}</svg>`:''}
     ${notes}</div>`;
  }

  // 只讀本層圖資。畫冊頁碼與遊戲進度分開，不呼叫 render 或 act。
  function setupStoryAlbum(button){
   const pages=[
    ['plaza','轉移廣場',demoPlazaSource],
    ['street','西北舊街',storyPlates.street],
    ['hill','背風坪',storyPlates.hill],
    ['yard','雲帆材料場',storyPlates.yard],
    ['house','背風坪的家',storyPlates.house],
    ['tower','北塔棧道',northBackdrop],
    ['final','背風坪新街',storyPlates.final]
   ];
   const dialog=document.createElement('dialog');
   dialog.id='storyAlbum';
   dialog.setAttribute('aria-labelledby','albumTitle');
   dialog.setAttribute('aria-describedby','albumWarning');
   dialog.innerHTML=`
    <div class="album-head">
     <strong id="albumTitle">拆城那天　·　畫冊</strong>
     <button type="button" class="album-close" autofocus>關閉</button>
    </div>
    <div id="albumWarning">劇透提醒　翻頁可看到後續章節的插畫。</div>
    <img width="1536" height="1024" alt="" draggable="false">
    <div class="album-turn">
     <button type="button" class="album-prev" aria-label="上一張">‹</button>
     <div aria-live="polite" aria-atomic="true"><small></small><strong></strong></div>
     <button type="button" class="album-next" aria-label="下一張">›</button>
    </div>`;
   document.body.appendChild(dialog);
   const get=s=>dialog.querySelector(s), picture=get('img');
   let index=0,start=null;
   function show(n){
    index=(n+pages.length)%pages.length;
    const [scene,title,source]=pages[index];
    dialog.dataset.scene=scene;
    picture.alt=title+'插畫';
    picture.src=source;
    get('small').textContent='0'+(index+1)+'  /  0'+pages.length;
    get('.album-turn strong').textContent=title;
   }
   button.onclick=()=>{
    show(Math.max(0,pages.findIndex(([scene])=>scene===button.dataset.scene)));
    dialog.showModal();
   };
   get('.album-close').onclick=()=>dialog.close();
   get('.album-prev').onclick=()=>show(index-1);
   get('.album-next').onclick=()=>show(index+1);
   dialog.onkeydown=e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();
    show(index+(e.key==='ArrowLeft'?-1:1));
   };
   picture.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    start=e;
    picture.setPointerCapture(e.pointerId);
   };
   picture.onpointerup=e=>{
    if(start?.pointerId!==e.pointerId)return;
    const dx=e.clientX-start.clientX,dy=e.clientY-start.clientY;
    start=null;
    if(Math.abs(dx)>Math.max(36,Math.abs(dy)))show(index+(dx<0?1:-1));
   };
   picture.onpointercancel=()=>{start=null};
   dialog.onclose=()=>{start=null;picture.removeAttribute('src')};
  }

  // 原版 draw、act 與 crossingInfo 控制故事；對照、畫冊不寫入遊戲狀態。

   const glyphs={
    book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14M5 9l4 1m-4 3 4 1M15 10l4-1m-4 5 4-1',
    home:'M2 11 12 3l10 8M5 9v12h14V9M9 21v-7h6v7M17 6V4h3v5',
    cube:'m12 2 9 5v10l-9 5-9-5V7ZM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5',
    arrow:'M3 12h17m-7-7 7 7-7 7',
    user:'M19.5 20c0-7.5-15-7.5-15 0M16 7.5a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
    album:'M3 4h18v16H3ZM3 16l6-6 6 6 3-3 3 3M17 8a1 1 0 1 0 0 .01',
    sound:'M4 9v6h4l5 4V5L8 9ZM17 9q3 3 0 6M20 6q5 6 0 12',
    mute:'M4 9v6h4l5 4V5L8 9Zm13 1 5 5m0-5-5 5',
    save:'M5 3h12l4 4v14H3V3h2Zm2 0v6h9V3m-9 18v-7h10v7',
    load:'M2 7h8l2-3h7v6M2 7v13h17l3-10H6l-4 10',
    gear:'M3 7h8m4 0h6M3 17h3m5 0h10M15 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM10 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
    pin:'M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 0 1 14 0ZM14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
    view:'M12 2v20M3 4h18v16H3zM6 12h3m6 0h3',
    check:'m4 12 5 5L20 6',
    feather:'M3 21 16 8M6 17Q4 4 21 3q0 5-2 9l-5 1 3 2q-5 4-11 2'
   };
   function icon(k){return `<svg class="p-ico" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${glyphs[k]}"/></svg>`}
   const mark=`<svg class="mark" viewBox="0 0 60 60" width="54" height="54" aria-hidden="true">
    <defs><linearGradient id="bluepanes" x1="1" y1="1" x2=".4" y2="0"><stop stop-color="#cbf1de"/><stop offset="1" stop-color="#8bc6ea"/></linearGradient></defs>
    <circle cx="28" cy="29" r="24" fill="#e6f6fa" stroke="#629dbd" stroke-width="2.5"/><circle cx="28" cy="29" r="19" fill="url(#bluepanes)" stroke="#5d93b5" stroke-width="1.3"/>
    <path d="M12 31L31 12M15 36L36 15" stroke="#eefcff" stroke-width="3.2"/>
    <path d="M28 9V49M8 29H48" stroke="#5084a3" stroke-width="2.5"/><circle cx="28" cy="29" r="3.8" fill="#ffc37e" stroke="#477c9e"/>
    <path d="M32 53Q49 54 54 36" stroke="#408a77" stroke-width="1.7" fill="none"/>
    <path d="M40 52Q30 50 37 41Q42 44 40 52M44 50Q50 45 55 51Q51 56 44 50M47 46Q41 44 46 36Q51 39 47 46M51 43Q54 34 59 39Q58 45 51 43" fill="#78be9f" stroke="#589a8a" stroke-width=".8"/>
    <path d="M48 2Q48 9 55 10Q48 10 48 17Q47 10 40 10Q47 9 48 2" fill="#f2b373"/></svg>`;
   const dq=s=>document.querySelector(s);
   const header=dq('body>header'),footer=dq('body>footer');
   let on=true;
   header.querySelector('.brand').insertAdjacentHTML('afterbegin',mark);
   for (const [k,id] of [['book','storyMode'],['home','townMode'],['cube','walk']])document.getElementById(id).insertAdjacentHTML('afterbegin',icon(k));
   header.querySelectorAll('nav:last-child button').forEach((b,i)=>{
    const kind=['gear','user','album','mute','save','load'][i];
    const el=document.createElement('span');
    el.className='icon-slot';el.innerHTML=icon(kind);
    const annotate=()=>{
     const label=b.textContent.trim();
     b.setAttribute('aria-label',label);b.title=label;
     if(kind==='mute')el.querySelector('svg').outerHTML=icon(label.includes('開')?'sound':'mute');
    };
    b.before(el);el.appendChild(b);annotate();
    if(kind==='mute'||kind==='user')new MutationObserver(annotate).observe(b,{childList:true,characterData:true,subtree:true});
   });
   const row=document.createElement('div');row.className='pathway';footer.before(row);
   const proof=document.createElement('div');proof.className='paper-review';
   proof.innerHTML=`<button id="compareArt" type="button">${icon("view")}<span>原版對照</span></button><button id="openAlbum" type="button" aria-haspopup="dialog" aria-controls="storyAlbum">${icon('album')}畫冊</button>`;
   footer.appendChild(proof);
   const albumButton=dq('#openAlbum');
   setupStoryAlbum(albumButton);
   const paint=(name,flags={})=>{
    if(on&&name==='tower')return northPaperScene(flags);
    if(on&&Object.prototype.hasOwnProperty.call(storyPlates,name))return storyPaperScene(name,flags);
    return window.paintScene(name,flags);
   };
   const cls=document.documentElement.classList;
   function decorate(v,s){
    const art=dq('#book .spread'),story=!!art&&mode==='story';
    cls.toggle('paper',on||!story);
    cls.toggle('paper-town',!story);
    row.hidden=!on||!story;row.replaceChildren();
    dq('#compareArt').hidden=!story;
    albumButton.hidden=!story;
    albumButton.dataset.scene=v.scene;
    if(!story||!on)return;
    const h=art.querySelector('h1'),quote=art.querySelector('blockquote'),caption=art.querySelector('.place');
    art.dataset.scene=v.scene;art.dataset.actAt=s.at;
    h.innerHTML='<span></span>';h.firstChild.textContent=v.title;
    if(v.scene!=='plaza'){
     quote.classList.add('with-portrait');
     const frame=document.createElement('span'),portrait=document.createElement('img');
     frame.className='liuli-portrait';portrait.alt='';portrait.src=demoPlazaSource;
     frame.appendChild(portrait);quote.prepend(frame);
    }
    if(v.title.length>7)h.parentElement.setAttribute('data-long','');
    if(!quote.textContent.trim())quote.hidden=true;
    const status=art.querySelector('.status');if(!status.textContent.trim())status.textContent='';
    caption.textContent=caption.textContent.replace(/^◇\s*/,'');
    caption.insertAdjacentHTML('afterbegin',icon('pin'));
    const kicker=art.querySelector('.kicker');
    kicker.textContent=kicker.textContent.replace('　／　','　·　');
    art.querySelectorAll('.choice').forEach(b=>b.insertAdjacentHTML('beforeend',icon('arrow')));
    art.querySelectorAll('.lane').forEach(b=>{if(b.textContent.includes('接通'))b.insertAdjacentHTML('afterbegin',icon('check'))});
    const prompt=art.querySelector('.trail-enter');
    if(prompt)prompt.insertAdjacentHTML('afterbegin',icon('cube'));
    if(art.querySelector('.haul')){
     const hold=art.querySelector('.haul');
     const label=hold.firstChild;
     const m=document.createElement('span');m.className='sheets';m.setAttribute('aria-label','三段棧道，已接通 '+(s.bridge||0)+' 段');
     m.innerHTML=Array.from({length:3},(_,i)=>'<b class="'+(i<(s.bridge||0)?'lit':'')+'"></b>').join('');
     label.before(m);
    }
    row.innerHTML='<div class="itinerary" aria-label="故事進度">'+['找地','蓋家','交鑰匙','上塔','回鎮'].map((name,i)=>{
      const n=i+1,now=n===v.step,earlier=n<v.step;
      return `<span class="node ${now?'current':earlier?'visited':'later'}" ${now?'aria-current="step"':''}><b>${earlier?icon('check'):['壹','貳','參','肆','伍'][i]}</b>${name}</span>`;
    }).join('')+'</div>';
   }
   function toggle(){
    const lastStatus=dq('#book .status')?.textContent??'';
    on=!on;dq('#compareArt span').textContent=on?'原版對照':'回新版';
    render(lastStatus);
    window.scrollTo(0,0);
   }
   dq('#compareArt').onclick=toggle;
   return {paint,decorate};
}
