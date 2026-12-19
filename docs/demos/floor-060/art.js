// 原創的紙上小鎮。全部繪圖元素均以本地座標建立。
(() => {
  const many = (n, draw) => Array.from({length:n}, (_,i)=>draw(i)).join('');
  const wash = (id,...stops) => `<linearGradient id="fp-${id}" x2=".18" y2="1">${stops.map((c,i)=>`<stop offset="${i/(stops.length-1)}" stop-color="#${c}"/>`).join('')}</linearGradient>`;
  const defs = `<defs>
    ${wash("sky","78b7ce","c2e5e5","ffedcd","ffedcd")}
    ${wash("stone","deb996","fff1ce","edcfae")}
    ${wash("blue","164880","4d9dca","96d8dc")}
    ${wash("grass","7ab2a3","d1db91","54978b")}
    ${wash("silver","fffef4","dae9ee","88abc3")}
    ${wash("mint","b3e3c3","54b5ad","255e77")}
    <radialGradient id="fp-ray"><stop stop-color="#fffae8"/><stop offset="1" stop-color="#fff2bf" stop-opacity="0"/></radialGradient>
    <filter id="fp-paper"><feTurbulence type="fractalNoise" baseFrequency=".47" numOctaves="3" stitchTiles="stitch"/></filter>
  </defs>`;
  const windowBlue = `<g stroke="#205381">
    <circle r="106" stroke-width="11" fill="#6f999c"/>
    <circle cx="-6" cy="-3" r="105" fill="#347fab" stroke-width="3"/>
    <circle cx="-6" cy="-3" r="98" fill="none" stroke="#92d1ee" stroke-width="2"/>
    <circle cx="-6" cy="-3" r="88" fill="url(#fp-blue)" stroke="#ffde8f" stroke-width="6"/>
    <path fill="#d7fcff" opacity=".5" stroke="none" d="M-88 -20L-36 -82Q-18 -90 16 -85L-86 22ZM-83 33L26 -83L36 -78L-78 44ZM-28 76L73 -34L79 -10L-4 82Z"/>
    <path d="M-6 -91V84M-95 -3H82" stroke-width="10"/>
    <path d="M-9 -91V84M-95 -6H82" stroke-width="4" stroke="#6cadce"/>
    <circle cx="-6" cy="-3" r="11" fill="#ffd786" stroke-width="3"/>
    ${many(12,i=>`<circle transform="translate(-6 -3) rotate(${i*30})" cy="-97" r="3.5" fill="#fff1af"/>`)}
  </g>`;
  function home(x,y,s,roof) {
    return `<g transform="translate(${x} ${y}) scale(${s})" stroke="#906958" stroke-width="2">
      <path d="M-58 0V-90L-13 -138L31 -86V0Z" fill="#ffeac6"/>
      <path d="M31 0V-93H120V0Z" fill="#c59f87"/>
      <path d="M-59 -81V-2M28 -91V0M-59 -44H117M-58 -84H117M114 -90V0" stroke-width="6"/>
      <path d="M52 -103V-155H69V-100" fill="#fbdeb7"/>
      <path d="M-69 -85L-14 -147L84 -143L133 -82H28L-14 -131L-60 -77Z" fill="#${roof}"/>
      <path d="M-67 -84L-14 -145L28 -87H130" stroke="#ffdc9c" fill="none" stroke-width="4"/>
      ${many(4,i=>`<path opacity=".35" d="M${i*10} ${i*12-134}h89"/>`)}
      <circle cx="-13" cy="-103" r="11" fill="#477784"/>
      ${[-51,2,43,83].map(a=>`<path d="M${a} -74h18v22h-18Z" fill="#447583"/><path d="M${a+9} -74v22m-9 -14h18" stroke="#ffefbf"/>`).join("")}
      <path d="M-29 0V-18Q-18 -44 2 -20V0M44 0V-28H99V0" fill="#6b5853"/>
      <path d="M32 -36H113L102 -17H23Z" fill="#db7658"/>
      <path d="M43 -35l-10 16m30 -16l-10 16m30 -16l-10 16m30 -16l-10 16" stroke="#fff2d0" stroke-width="10"/>
    </g>`;
  }
  function leaves(x,y,s=1) {
    return `<g transform="translate(${x} ${y}) scale(${s})">${many(15,i=>`<ellipse transform="rotate(${i*47-100})" rx="${7+i%4}" ry="${15+i%4*4}" cy="${-22-i%4*6}" fill="#${["418680","6eaa87","a3c57c","ffdb8d","265e6e"][i%5]}"/>`)}</g>`;
  }
  const skyline = `<rect width="920" height="600" fill="url(#fp-sky)"/>
    <circle cx="320" cy="122" r="300" fill="url(#fp-ray)"/>
    <path fill="#fffcf1" opacity=".75" d="M0 123Q45 57 111 113Q172 87 193 132L358 152H0ZM495 114Q526 87 551 94Q600 13 693 77Q729 43 763 79L920 85V120Z"/>
    <path fill="#87b8bd" d="M0 184L174 140L314 212L398 170L477 201L683 106L797 145L920 111V355H0Z"/>
    <g fill="#527b87" opacity=".63">
    <path d="M409 264L424 124H474L493 264Z"/>
    <path fill="#fff1d3" d="M426 135H446L435 261H406Z"/>
    <path d="M403 125L424 108V82L449 22L473 82V110L493 125Z"/>
    <path d="M449 37V5L490 11L450 21" fill="#bd6444"/>
    <path d="M419 82H478M410 130H489M408 169H486" stroke="#eff0cf" stroke-width="5"/>
    <circle cx="446" cy="101" r="12" fill="#fdf2bb"/>
    ${many(8,i=>`<path transform="translate(${i*130-58} 195)" d="M0 124V0H130V124H120V66A55 55 0 0 0 10 66V124Z"/>`)}
    <path d="M0 189H920" stroke="#37596d" stroke-width="5"/>
    </g>
    <g fill="none" stroke="#607c82" stroke-width="2">${many(5,i=>`<path transform="translate(${280+i*23} ${87+i*i*3-11*i})" d="M-9 -5Q-4 -6 0 0Q5 -8 11 -6"/>`)}</g>
    <g opacity=".78">${many(13,i=>home(i*82-22,316-(i%4)*7,.48+(i%3)*.08,["4699a4","c9836f","5f8aa5"][i%3]))}</g>`;
  const town = `${skyline}
    <path fill="url(#fp-stone)" d="M0 292H920V600H0Z"/>
    <g stroke="#ab806e" stroke-width="2" opacity=".33" fill="none">
      ${many(12,i=>`<path d="M0 ${295+i*i*3}H920"/>`)}
      ${many(12,i=>`<path d="M${249+i*33} 291L${i*135-307} 600"/>`)}
    </g>
    ${home(194,329,.85,"438e93")}${home(598,326,.84,"db9c68")}
    ${home(16,385,1.77,"4783a0")}${home(833,390,1.83,"568e8d")}
    <path fill="#487888" opacity=".25" d="M0 372L287 334L194 378L321 395L0 520ZM920 319L682 345L543 489L459 512L641 531L716 600H920Z"/>
    <path d="M-15 2Q448 296 948 -5" stroke="#806356" stroke-width="2" fill="none"/>
    ${many(20,i=>`<path transform="translate(${i*49-12} ${4+29.9*i-1.57*i*i}) rotate(${33-i*3.5})" d="M0 0H30L18 36Z" fill="#${['cf7457','fff6d3','4c8da9','eda94e','5aa99a'][i%5]}"/>`)}
    ${leaves(38,367,1.45)}${leaves(898,328,1.55)}`;
  const girl = `<g transform="translate(675 295)" stroke-linejoin="round" stroke="#426580" stroke-width="3">
    <path fill="url(#fp-silver)" d="M-92 4Q-118 -108 12 -116Q136 -108 113 39C155 125 56 179 232 201Q171 243 122 212Q140 246 202 240Q119 302 59 230L-80 185Q-161 172 -134 211Q-173 158 -104 101Z"/>
    <path fill="#ffdbba" d="M-38 57H17L33 144L-68 130Z"/>
    <path fill="url(#fp-mint)" d="M-155 330L-118 154Q-112 114 -42 96L-13 125L25 95Q112 96 128 188L171 323Z"/>
    <path fill="#fff5d9" d="M-89 320L-78 169L-100 120L-39 88L-16 134L22 87L87 114L60 164L97 321Z"/>
    <path fill="#295581" d="M-15 136L-62 114L-61 157L-21 145L-46 204L-12 183L-6 150L26 195L9 151L41 157L39 116Z"/>
    <circle cx="-12" cy="139" r="10" fill="#ffd478"/>
    <path fill="#ffe2c6" d="M-93 -41C-103 27 -87 73 -32 88Q22 97 70 29L62 -58Z"/>
    <path fill="#ffc2a2" stroke="none" d="M-94 0L-41 -19L-52 4L-17 -21L12 1L3 -23L44 20L67 -55L-83 -62Z"/>
    ${[-67,1].map(x=>`<g transform="translate(${x} 23)">
      <ellipse cy="23" rx="16" ry="7" fill="#f6a08f" opacity=".55" stroke="none"/>
      <ellipse rx="10" ry="16" fill="url(#fp-blue)"/>
      <circle cx="-3" cy="-7" r="5" stroke="none" fill="#fff"/>
      <path d="M-13 -11Q-1 -23 16 -12L21 -19" stroke-width="4" fill="none"/>
      <path d="M-14 -29Q-4 -37 11 -30" fill="none"/>
    </g>`).join("")}
    <path d="M-49 56Q-41 62 -32 55" fill="none" stroke="#bc7266"/>
    <path fill="url(#fp-silver)" d="M-90 14Q-109 86 -82 131Q-153 80 -109 -41C-94 -134 71 -159 103 -45Q124 103 45 152Q68 83 48 18L10 -32L14 -6L-29 -38L-62 -6L-54 -34Z"/>
    <path fill="none" stroke="white" stroke-width="5" d="M-94 -52Q-60 -112 13 -103M41 -91Q114 -59 79 57M-101 3Q-119 35 -106 78"/>
    <path d="M91 -6L81 -71L111 -54L98 -15L141 -54L146 -18Z" fill="#25739c"/>
    <path d="M95 -11Q181 11 239 -20M96 -4Q131 58 262 20" stroke="#3796ad" stroke-width="10" fill="none"/>
    <circle cx="93" cy="-13" r="14" fill="#ffda7c"/>
    <g transform="translate(-111 195)" stroke="#345d51">
      ${many(10,i=>`<g transform="rotate(${i*17-80}) scale(${.55+(i%4)*.11})"><path fill="#${['62bc87','92cc6b','35856d'][i%3]}" d="M0 0Q-54 -51 0 -113Q55 -54 0 0Z"/><path d="M0 0V-99M-18 -62L0 -45L18 -62" fill="none"/></g>`)}
      <path fill="#b96048" d="M-65 0H64L47 94H-42Z"/><path fill="#ed9569" d="M-71 0H72V21H-71Z"/>
    </g>
    <path d="M-178 297Q-228 194 -179 204L-145 245L-166 269L-143 296ZM-17 287Q-142 284 -107 259L-70 245L-76 225Q-59 222 -35 245L9 251" fill="#ffdfc0"/>
    <path d="M128 180Q158 331 -29 306L-46 242Q28 241 36 196" fill="url(#fp-mint)"/>
  </g>`;
  const plaza = `${town}<ellipse cx="210" cy="486" rx="185" ry="27" fill="#375567" opacity=".25"/>
    ${[125,377].map((x,i)=>`<g transform="translate(${x} 332) scale(${i?-1:1} 1)" stroke="#4b5365" stroke-width="3">
      <path d="M-16 82L-32 154H-6L7 97L39 146H67L16 80Z" fill="#425169"/>
      <path d="M-22 0L-32 95L22 91L11 6Z" fill="#d48b55"/>
      <circle cy="-11" r="22" fill="#e8b887"/>
      <path d="M-28 -16Q-17 -58 16 -31L34 -18Z" fill="#664d3b"/>
      <path d="M-15 18L0 64L44 55" stroke="#f1cda1" fill="none" stroke-width="17"/>
    </g>`).join("")}
    <g transform="translate(253 321)">${windowBlue}</g>${girl}`;
  const street = `${town}${many(3,i=>`<g transform="translate(460 ${335+79*i}) scale(${.8+i*.18})" stroke="#80594a" stroke-width="3">
    <path d="M-228 0H228L262 30V54H-262V30Z" fill="#${['987662','b26c4c','cb9262'][i]}"/>
    <path d="M-228 0H228L262 30H-262Z" fill="#f5cf91"/>
    <path d="M-165 14H155M-140 42H92" stroke="#a97853"/>
    ${[-202,202].map(x=>`<circle cx="${x}" cy="15" r="6" fill="#444d52"/>`).join("")}
  </g>`)}${leaves(50,541,2.6)}${leaves(902,530,2.6)}`;
  function hill(light) {
    return `${skyline}
      <path fill="url(#fp-grass)" d="M0 210Q348 408 920 174V600H0Z"/>
      ${many(8,i=>`<path transform="translate(${460-i*26} ${319+i*22+i*i*2}) scale(${.45+i*.2})" d="M-96 0H88L100 22V38H-112V19Z" fill="#eedabb" stroke="#838982" stroke-width="3"/>`)}
      <path d="M552 434L562 251L588 220L630 246L647 435Z" fill="#b58b62" stroke="#70543c" stroke-width="5"/>
      <path d="M552 434L562 251L588 220L597 429Z" fill="#f3d298"/>
      <path d="M559 277L703 275L726 296L700 320L559 318Z" fill="#256677" stroke="#f3d298" stroke-width="5"/>
      ${many(9,i=>leaves(i*95+480,473+i%3*58,1.1+i%3*.4))}${leaves(12,480,2.4)}${leaves(876,325,2.3)}
      ${many(2,i=>`<g transform="translate(${378+93*i} 205)"><circle r="${light>i?115:0}" fill="url(#fp-ray)"/><circle r="20" fill="${light>i?'#fff6a0':'#508495'}" stroke="white" stroke-width="4"/></g>`)}`;
  }
  // 木場的車輪、貨物與篷布共用一個局部座標系，移動工坊沿用同一輛車。
  const wheel = `<g stroke="#60473f" stroke-width="7">
    <circle r="55" fill="none" stroke-width="13"/>
    <circle r="55" fill="none" stroke="#d59b66" stroke-width="6"/>
    ${many(6,i=>`<path transform="rotate(${30*i})" d="M0 -50V50"/>`)}
    <circle r="14" fill="#efc078"/><circle r="5" fill="#fff3d8" stroke="none"/>
  </g>`;
  function lumber(n=3){
    return many(n,i=>`<g transform="translate(${i%2*22} ${-i*40})" stroke="#965d3d" stroke-width="3">
      <path d="M0 21L282 6Q307 -15 284 -37L0 -21" fill="#c98b56"/>
      <path d="M0 -15L284 -32" stroke="#efbd7a" stroke-width="8"/>
      <path d="M57 -1L128 -7M156 -3L258 -10" opacity=".6"/>
      <circle r="21" fill="#ffda94"/><circle r="12" fill="none" opacity=".65"/>
      <path d="M-3 -1L10 -18" opacity=".7"/>
    </g>`);
  }
  function wagon(mobile) {
    return `<g stroke-linejoin="round" stroke="#6c4c40" stroke-width="4">
      <path d="M-164 -96H162L160 -24H-158Z" fill="#c48551"/>
      ${mobile?`<path fill="#ad7658" d="M-161 -89V-213H155V-85Z"/>
        <path d="M-120 -199H84V-105H-120Z" fill="#644839"/>
        <path d="M-174 -206Q-162 -278 -106 -264H110Q164 -263 175 -206Z" fill="#ffe9b9"/>
        <path d="M-112 -261Q-145 -243 -144 -207M17 -264V-207M91 -261Q116 -250 119 -208" stroke="#b78f67" fill="none"/>
        <path d="M-183 -218H176V-195Q144 -174 119 -194Q89 -174 60 -194Q30 -174 0 -194Q-31 -174 -59 -194Q-90 -174 -121 -194Q-151 -174 -183 -194Z" fill="#4cafa4"/>
        <path d="M-68 -175V-118M-92 -171L-45 -180M29 -175V-118" stroke-width="10" stroke="#dfb474"/>
        <path d="M-13 -162H52L45 -146H-13Z" fill="#b4cbc2"/>
        <path d="M-155 -210V-130M124 -210V-130" stroke-width="3"/>
        ${[-155,124].map(x=>`<rect x="${x-9}" y="-149" width="19" height="33" rx="7" fill="#ffdd7c"/>`).join('')}`:
        `<g transform="translate(-149 -120)">${lumber(4)}</g>
         <path d="M-94 -278Q-77 -200 -96 -99M85 -284Q106 -185 89 -97" fill="none" stroke="#347c7f" stroke-width="11"/>`}
      <path d="M-180 -105H177V-79H-180ZM-170 -31H175V-10H-170Z" fill="#ffd392"/>
      <path d="M-140 -60H144M113 -9L280 -20" stroke-width="12"/>
      ${[-110,107].map(x=>`<g transform="translate(${x} 0)">${wheel}</g>`).join("")}
    </g>`;
  }
  const yard = `${town}<ellipse cx="445" cy="526" rx="302" ry="26" fill="#745946" opacity=".29"/>
    <g transform="translate(403 432) scale(1.45)">${wagon(false)}</g>
    <g transform="translate(684 550) rotate(-6)">${lumber(3)}</g>
    <g transform="translate(-6 487) scale(.85)">${lumber(2)}</g>
    ${leaves(18,548,1.4)}${leaves(754,604)}${leaves(859,575,1.6)}`;
  const mintPot = `<g stroke="#745948" stroke-width="3">
    <path d="M-23 4L-14 38H16L26 4Z" fill="#be684f"/>
    ${many(5,i=>`<g transform="rotate(${-66+33*i})"><path fill="#${['52a17f','87bc6c','40896d'][i%3]}" d="M0 1Q-25 -25 0 -55Q24 -28 0 1Z"/><path d="M0 0V-44" stroke="#2a674f"/></g>`)}
    <path d="M-27 0H28V10H-27Z" fill="#f3aa77"/>
  </g>`;
  function cottage({shop,light=0,installed=false},ending) {
    const lit=ending&&installed;
    return `${skyline}
      <path fill="url(#fp-grass)" d="M0 236Q394 405 920 242V600H0Z"/>
      <path d="M0 460L334 418L741 420L920 473L920 525L477 458L308 600H-34L278 454Z" fill="#f4d9ac"/>
      ${ending?`<g fill="none" stroke="#87634e" stroke-width="9">
        <path d="M595 395V240L679 164L773 246V394M596 243H774M679 164V362M774 244H913L830 165H679M910 245V403M829 166V388"/>
      </g>`:''}
      <g transform="translate(649 351) scale(.89)">${home(0,0,1.26,'4a8d98')}</g>
      <path d="M74 462L87 196L275 43L465 206V454Z" fill="#fff4d4" stroke="#795744" stroke-width="7"/>
      <path d="M466 440V194H579V423Z" fill="#b37a53" stroke="#795744" stroke-width="6"/>
      <path d="M455 210L262 42L415 43L630 213Z" fill="#38778b" stroke="#315367" stroke-width="6"/>
      ${many(7,i=>`<path d="M${294+i*24} ${64+21*i}h146" stroke="#75b4b2" stroke-width="5"/>`)}
      <path d="M43 230L275 25L501 229L463 242L275 76L68 250Z" fill="#47899a" stroke="#35566a" stroke-width="7"/>
      <path d="M51 230L275 35L493 230" fill="none" stroke="#ffd699" stroke-width="6"/>
      <path d="M93 457V216M451 454V223M97 319H450" stroke="#af7952" stroke-width="19"/>
      <path d="M201 459V366Q268 301 335 366V459Z" fill="#3a988d" stroke="#695242" stroke-width="7"/>
      <circle cx="308" cy="407" r="9" fill="#ffdf8f" stroke="#685539" stroke-width="4"/>
      <circle cx="275" cy="226" r="85" fill="#6b5445" stroke="#c99160" stroke-width="9"/>
      ${lit?`<g transform="translate(278 227) scale(.78)">${windowBlue}</g>
        ${many(2,i=>`<circle cx="${244+i*62}" cy="225" r="${light>i?95:0}" fill="url(#fp-ray)"/><circle cx="${244+i*62}" cy="225" r="${light>i?15:0}" fill="#fff3a3"/>`)}
        <path d="M173 310H368" stroke="#c7835b" stroke-width="14"/>
        <g transform="translate(326 280) scale(.69)">${mintPot}</g>`:
        '<path d="M191 225H359M273 144V306" stroke="#b08865" stroke-width="12"/>'}
      ${shop==='fixed'?home(727,494,1.45,'386e83'):shop==='mobile'?`<g transform="translate(705 467) scale(.91)">${wagon(true)}</g>`:''}
      ${leaves(46,445,1.42)}${leaves(126,457)}${leaves(461,447,1.23)}${leaves(901,548,1.7)}${leaves(62,591,1.7)}${leaves(824,593)}
    `;
  }
  // 鳥后的方位與投影共用 shadow，棧道由近到遠逐段補齊。
  const bird = folded=>`<g stroke-linejoin="round" stroke="#243851" stroke-width="3">
    ${[1,-1].map(m=>`<g transform="scale(${m} 1)">
      <g transform="${folded?'rotate(83) scale(.51 .7)':'rotate(0)'}">
      <path d="M4 12Q44 -80 94 -71Q145 -65 224 -99Q189 -55 137 -39L203 -52Q165 -16 113 -10L169 -15Q137 13 92 9L127 21Q106 32 67 25L77 41Q44 40 9 18Z" fill="#314866"/>
      <path d="M11 1Q67 -94 116 -68Q159 -61 217 -97Q178 -57 131 -43L106 -44L89 -30L68 -30L47 -5Z" fill="#679398"/>
      ${many(4,i=>`<path transform="translate(${33*i+38} ${-17-i*13})" d="M0 0L14 -18L37 -14L14 -9Z" fill="#ffcc79" stroke="none"/>`)}
      </g><path d="M7 35L41 102L6 81L0 113V20Z" fill="#263f5a"/>
    </g>`).join("")}
    <path d="M-10 79Q-60 -11 4 -34Q60 -11 14 76L1 95Z" fill="#446579"/>
    <path d="M-28 -39L-5 -27L8 -56L18 -28L41 -35L24 -8Q40 30 9 51L-12 31L-33 18Z" fill="#ffebc4"/>
    <path d="M-29 -10L-4 3L23 -14L14 5L-12 11Z" fill="#244054"/>
    <path d="M-15 8L-4 1L7 10L-13 29Z" fill="#ffb136"/>
  </g>`;
  // 棧道每片板共用同一條透視線，三段相鄰，從近岸往塔樓亮起。
  function decking(bridge,repair){
    const y=n=>249+351*(n/12)**1.45;
    const half=row=>59+(y(row)-249)*.218;
    const plank=(n,fill)=>{
      const a=half(n),b=half(n+1),t=y(n),u=y(n+1);
      return `<g fill="${fill}" stroke="#745444" stroke-width="3">
        <path d="M${460-a} ${t}h${2*a}L${460+b} ${u}H${460-b}Z"/>
        <path fill="none" stroke="#fff0c4" d="M${466-a} ${t+3}h${2*a-12}"/>
        <path stroke="#a27654" opacity=".68" d="M${467-a} ${(t+u)/2}q${a*.3} -4 ${a} 1"/>
        <g fill="#51483b" stroke="none">${[-1,1].map(d=>`<circle cx="${460+d*(a-11)}" cy="${(t+u)/2}" r="${2+n/7}"/>`).join("")}</g>
      </g>`;
    };
    return many(3,i=>{
      const n=8-i*4;
      if(i<bridge)return `<g data-deck="${i+1}">${many(4,j=>plank(n+j,j%2?"#d6a373":"#eec08c"))}</g>`;
      const a=half(n),b=half(n+4),t=y(n),u=y(n+4);
      const next=repair&&bridge===i;
      return `<path stroke="${next?'#ffe39a':'#f3eee1'}" stroke-dasharray="8 8" stroke-width="3" fill="${next?'#fed78d':'#18384b'}" fill-opacity=".32" d="M${460-a} ${t}h${a*2}L${460+b} ${u}H${460-b}Z"/>
       <path transform="translate(460 ${t}) scale(${a/100} ${(u-t)/110})" d="M-98 10L-54 20L-79 26L-36 38L-102 41ZM100 98L35 88L64 79L41 75L94 65Z" fill="#c0946a" stroke="#80543f" stroke-width="4"/>`;
    });
  }
  function north(s) {
    const {bridge=0,at}=s;
    const {fixed,shadow,repair,lost}=crossingInfo(s);
    const battle=at==="boss",folded=battle&&s.beat===2,passing=bridge===3&&!battle;
    const x=shadow===1?715:205;
    const boards=`<g stroke="#855732" stroke-width="4">${many(3,i=>`<path transform="translate(${i*4} ${-i*19})" d="M-107 -9L100 -22L114 -10V7L-92 19L-107 9Z" fill="#e9b776"/>`)}<path d="M-45 -46L-33 13M37 -51L49 11" stroke="#407478" stroke-width="11"/></g>`;
    function cargo(i){
      if(!repair||i!==shadow)return "";
      const prop=fixed||s.cut?boards:`<g transform="translate(-107 0) scale(.72)">${lumber(2)}</g>`;
      return `<g data-cargo="${fixed||s.cut?'boards':'logs'}" transform="translate(0 -36)">
        <ellipse cy="11" rx="126" ry="16" opacity=".2" fill="#331f17"/>
        ${prop}<path d="M92 -36V-133" stroke="#563825" stroke-width="6"/>
        <path d="M93 -131q-25 13 -65 1v44q30 13 65 -2Z" fill="#fff4ba" stroke="#876c3c" stroke-width="3"/>
      </g>`;
    }
    return `${skyline}<rect width="920" height="600" fill="#264261" opacity=".43"/>
      <g stroke="#334f64" stroke-width="6" fill="#6f8d96">
        <path d="M340 600L382 104H548L583 600Z"/>
        <path d="M382 104L341 600H412L440 104Z" fill="#a1b6ac"/>
        <path d="M340 94H576L557 131H361Z" fill="#436079"/>
        <path d="M371 92L385 62H537L555 92Z" fill="#b6a181"/>
        <path d="M455 60V2L504 18L458 32" fill="#e5a55f"/>
        <path d="M419 261V191Q461 137 503 191V261Z" fill="#233e57"/>
        <path d="M390 204H531M350 244H575" stroke="#dfb581" stroke-width="10"/>
        ${many(3,i=>`<path d="M389 ${280+i*88}L525 ${366+i*88}M525 ${280+i*88}L389 ${366+i*88}"/>`)}
      </g>
      <path fill="none" stroke="#bdd4d4" stroke-width="4" opacity=".8" d="M-11 140Q123 108 217 133M536 63Q688 72 917 44M530 235Q760 289 932 203M10 197Q79 177 177 183M643 124H793"/>
      <path d="M0 450Q150 372 366 400T920 354V600H0Z" fill="#b3c5be"/>
      <path d="M0 485Q190 381 406 443T920 417V600H0Z" fill="#d9dcc9"/>
      <path d="M399 249L322 600M518 249L602 600" stroke="#554941" stroke-width="11"/>
      ${decking(bridge,repair)}
      ${[205,715].map((cx,i)=>`<g transform="translate(${cx} 392)" stroke="#34495a" stroke-width="6">
         <path d="M-149 0H139V223H-149Z" fill="#476777"/>
         <path d="M-135 40L118 212M118 45L-135 212" stroke-width="16"/>
         <path d="M-142 -68H121L143 0V36H-156V0Z" fill="#c39c71"/>
         <path d="M-156 0H143M-147 -34H130" stroke="#745640"/>
         <path d="M-150 5H138" stroke="#e1bf8a" stroke-width="4"/>
         ${cargo(i)}
         ${lost&&shadow!==i?'<path d="M-102 -19q80 15 77 -14t42 -3q9 23 77 9t7 92" stroke="#ffdda4" stroke-width="7" fill="none"/>':""}
       </g>`).join('')}
      ${!repair&&!passing&&!folded?`<g transform="translate(${x} 351) scale(.74 .44)" style="filter:brightness(.15)" opacity=".67">${bird(false)}</g>`:""}
      <g transform="translate(${battle?460:repair?920-x:x} ${battle?153:134}) scale(${battle?1.48:(repair||passing)?0.62:0.88})">${bird(folded)}</g>
      ${lost?`<g transform="translate(${x-58} 205) scale(.43)">${lumber(1)}</g>`:""}
      ${!bridge&&!repair&&!lost&&at!=="boss"?`<g transform="translate(460 559) scale(.49)">${fixed?boards:wagon(true)}</g>`:""}`;
  }
  const scenes = {plaza:()=>plaza,street:()=>street,hill:f=>hill(f.light),yard:()=>yard,house:f=>cottage(f,false),tower:north,final:f=>cottage(f,true)};
  window.paintScene = (scene,flags={}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 600" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true" stroke-linejoin="round">${defs}${(scenes[scene]||scenes.plaza)(flags)}<rect width="920" height="600" opacity=".14" filter="url(#fp-paper)" pointer-events="none"/></svg>`;
})();
