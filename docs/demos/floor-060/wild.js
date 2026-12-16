/* 第 060 層｜外環圖誌。座標與點數是原型參數，公尺以廣場為原點。 */
(() => {
  'use strict';
  const LAYERS = ['地表','地下','高架'];
  const RADIUS = 2050;
  const SITES = [
    // 名字、東、北、地景、收集動作、木、幣、額外運輸
    ['轉移廣場',0,0,'車輪咯噔一聲，碾過三道舊街留下的印子。圖冊亭外，有人正等著收下一張圖。'],
    ['雲杉灣',-1060,480,'一排排木頭曬在碎石灘上，年輪裡還藏著湖水。','撿漂木',3,0,'馬車'],
    ['南岸水磨',820,-1120,'水聲把話切成好幾截。磨坊主人指了指積滿枝條的水槽。','清水槽',1,1,'馬車'],
    ['北風隘',140,1510,'北塔的翼影已經遠去。背對風口，還能看見山下那扇藍窗。'],
    ['舊井梯',0,0,'腳步一路往下，鋼肋低鳴。梯頂的亮光縮成銅錢大小。'],
    ['沉木渠',-1110,-600,'鑿過記號的舊屋樑擱淺在暗渠。有人認出了小時候的身高。','撈沉木',2,1,'軌道'],
    ['銅輪房',1080,490,'齒輪每轉一圈，手心就震一下。值班人請你幫忙將回收件分箱。','分五金',0,3,'升降'],
    ['回音洞',-640,1390,'洞裡的風先於人聲抵達。地底下也藏著能讓車隊過夜的地方。'],
    ['天橋梯',0,0,'順著梯子登上塔肩。薄荷盆小得像一粒綠豆。'],
    ['舊吊場',-1030,630,'吊鉤卸下空木箱，箱底烙著雲帆商隊的船紋。','拆空箱',4,0,'升降'],
    ['飛索臺',1070,-540,'遠處的雲霧沾濕每一捆繩。替送貨人點完數，他留了一件小禮物。','點貨',1,2,'纜車'],
    ['雲端棧',-400,-1450,'雲從腳底經過，舊旗被吹得獵獵作響。這條路還有人走。']
  ];
  const site = i => SITES[i][0];
  const layer = i => Math.floor(i / 4);
  const isCamp = i => i % 4 === 3;
  const modes = ctx => window.City?.modes?.(ctx) ?? ['步行'];
  const MILL = 2, QUAY = 2;
  const remote = i => i % 4 !== 0;
  const storm = w => !!w.camp?.warning;
  const stranded = (w,p) => storm(w) && remote(p.here) && !(p.here===MILL && w.quay===QUAY);
  function state({world,player,players}) {
    const w = world.wild ??= {season:1, camp:null, last:null, print:0, offers:{}, serial:0};
    w.quay ??= 0;
    w.charter ??= Object.values(players).some(person=>person?.guild);
    const p = player.wild ??= {here:0, map:0, taken:false, seen:[0], panel:'trail', work:0};
    return {w,p};
  }
  const owns = (ctx,c) => !!c && ctx.id === c.owner;
  const helps = (ctx,c) => !!c && (c.shared ? ctx.player.guild : owns(ctx,c));
  const cost = w => w.print ? 3 : 5;
  const harvest = (ctx,w,p) => {
    const [,,,,task,wood,coin,vehicle] = SITES[p.here];
    const bonus = !storm(w) && modes(ctx).includes(vehicle);
    const shed = helps(ctx,w.camp) && w.camp.stock === 3 && !w.camp.warning;
    const lost = stranded(w,p) ? 1 : 0;
    return {task, wood:wood + Number(bonus) - (wood>0 ? lost : 0),
      coin:coin + Number(shed) - (wood===0 ? lost : 0), vehicle, bonus, shed};
  };
  const goods = (wood,coin) => [wood && '木料 +' + wood,coin && '銀幣 +' + coin].filter(Boolean).join('、');
  function act(ctx,action,value = '') {
    const {player,id,players} = ctx;
    value = String(value);
    const {w,p} = state(ctx);
    const c = w.camp;
    const here = p.here;
    const i = Number(value);
    const away = '請先在圖上走到前哨所在地。';
    const no = '這項操作已變動，請看最新的圖誌。';
    if (stranded(w,p) && ['sell','buy','offer','cancel','trade'].includes(action))
      return '風季停送，走回任一層中央站或已通航的水磨渡口交易。';
    switch (action) {
      case 'panel':
        if (!['trail','market','camp'].includes(value)) return no;
        p.panel = value;
        return {trail:'點選地標前往，換層會經過中央梯。',market:'雲帆商隊沿途收送，掛單由商隊保管。',camp:'各層的旗幟是營地，這一季共用一座前哨。'}[value];
      case 'map':
        if (!/^[012]$/.test(value)) return no;
        p.map = i;
        return LAYERS[i] + '圖已攤開。選一個地標才會移動。';
      case 'go': {
        if (!/^(\d|1[01])$/.test(value) || layer(i) !== p.map) return no;
        if (here !== i) { p.here = i; p.taken = false; }
        if (!p.seen.includes(i)) p.seen.push(i);
        p.panel = isCamp(i) ? 'camp' : 'trail';
        const via = layer(i) !== layer(here) ? '經中央梯轉往' : '抵達';
        return (storm(w)?'徒步':'') + via + LAYERS[p.map] + '・' + site(i) + '。' + SITES[i][3];
      }
      case 'quay':
        if (here!==MILL) return '請先去地表南岸水磨聽聽居民的決定。';
        if (w.quay===QUAY || player.wood<1) return '渡口已完成或木料不足。';
        player.wood--; w.quay++; p.work++;
        return w.quay===QUAY ? '水磨聚落掛上船燈。風季也能在這裡補給和交易。':'村民收下了木料。再送一份，渡口就能營運。';
      case 'take': {
        if (!SITES[here][4] || p.taken) return '換個地點走走，下次回來才有新的收穫。';
        const h = harvest(ctx,w,p);
        player.wood += h.wood; player.coin += h.coin; p.taken = true;
        return h.task + '完成。' + goods(h.wood,h.coin) + '，已入背包。';
      }
      case 'sell':
        if (player.wood < 2) return '需要兩份木料。';
        player.wood -= 2; player.coin += 2;
        return '車伕卸下木頭，把兩枚銀幣放到你手裡。';
      case 'buy':
        if (player.coin < 4) return '需要四枚銀幣。';
        player.coin -= 4; player.wood += 2;
        return '車伕解開捆繩，交給你兩份木料。';
      case 'offer':
        if (player.wood < 2 || w.offers[id]) return '要有兩份木料，每人限掛一單。';
        player.wood -= 2; w.offers[id] = ++w.serial;
        return '商隊收存兩份木料。有人買下就匯回三枚銀幣。';
      case 'cancel':
        if (!w.offers[id] || String(w.offers[id]) !== value) return no;
        delete w.offers[id]; player.wood += 2;
        return '取回寄賣的兩份木料。';
      case 'trade': {
        const seller = Object.keys(w.offers).find(key => String(w.offers[key]) === value);
        if (!seller || !Object.hasOwn(players,seller) || seller === id || !Number.isFinite(players[seller].coin)) return no;
        if (player.coin < 3) return '還沒有三枚銀幣。';
        delete w.offers[seller];
        players[seller].coin += 3;
        player.coin -= 3; player.wood += 2;
        return '交易完成，木料兩份已入袋，三枚銀幣已送往攤主手裡。';
      }
      case 'join':
        if (!w.charter) {
          w.charter = true;
          player.guild = true;
          return '你把兩把鑰匙刻上木牌，成立藍窗工匠公會。後來的旅人也能加入。';
        }
        player.guild = true;
        return '已加入工匠公會。可參加城內共建，也能幫忙修車棚。';
      case 'leave':
        player.guild = false;
        return '已離開公會，先前的捐料留在原地。營主仍可撤回自建前哨。';
      case 'build':
        if (c || !isCamp(here) || here === w.last) return '請找另一面營旗，舊址這一季封閉。';
        if (player.wood < cost(w)) return '木料不足，先探訪有木料的地標或逛商隊。';
        player.wood -= cost(w);
        w.camp = {where:here, owner:id, shared:false, stock:0, warning:false, improved:false};
        p.work++;
        return (w.print ? '沿用圖冊亭的改良圖，省下兩份木料。' : '') + site(here) + '的避風屋升起炊煙。';
      default:
        if (!c || c.where !== here) return away;
        if (!helps(ctx,c) && !(owns(ctx,c) && ['evac','wind'].includes(action))) return '這座前哨尚未向你開放。';
        if (!c.warning && action === 'donate') {
          if (c.stock >= 3 || player.wood < 1) return '木料不足或修車棚已完工。';
          player.wood--; c.stock++; p.work++;
          return c.stock === 3 ? '修車棚落成！能用車棚的成員每次採集多一枚銀幣。' : '樑架又多了一根。修車棚進度 ' + c.stock + '／3。';
        }
        if (!c.warning && action === 'print') {
          if (c.improved || !player.wood) return '每季限改圖一次，需要一份木料。';
          player.wood--; c.improved = true; w.print++; p.work++;
          return '你把試做的折疊窗板畫進圖冊，商隊已送回鎮上。此後每次搭營少花兩份木料。';
        }
        if (!owns(ctx,c)) return '只有營主能更改前哨的開放方式或撤營。';
        if (action === 'share' && player.guild && !c.warning && !c.shared) {
          c.shared = true;
          return '這一季開放公會共建。會員可捐料、改圖並共享車棚，營主負責撤離。';
        }
        if (action === 'wind' && !c.warning) {
          c.warning = true;
          return '風旗橫了。前哨停工，請選兩份物資帶回。城鎮、背包與攻略進度保留。';
        }
        if (action === 'evac' && c.warning && ['wood','mix'].includes(value)) {
          const mix = value === 'mix';
          player.wood += mix ? 1 : 2;
          if (mix) player.coin++;
          w.last = here; w.camp = null; w.season++;
          p.here = p.map = 0; p.taken = false;
          return '撤回廣場，取回' + (mix ? '一木一幣' : '兩份木料') + '。' + site(here) + '休養一季，換層找另一面旗吧。';
        }
        return no;
    }
  }
  const escape = text => String(text).replace(/[&<>"']/g, x => '&#' + x.charCodeAt(0) + ';');
  const button = (text,action,value='',on=false,off=false) =>
    `<button type="button" data-wild="${action}" data-value="${value}"${on?' class="chosen"':''}${off?' disabled':''}>${text}</button>`;
  const xy = i => [230 + SITES[i][1]*214/RADIUS, 230 - SITES[i][2]*214/RADIUS];
  const repeat = (n,fn) => Array.from({length:n},(_,i) => fn(i)).join('');
  function atlas(map,wind) {
    const [base,bank,field,ridge,water,ink] = [
      ['#f6edd3','#cddbb2','#9bc7b0','#487e74','#63afc0','#284f51'],
      ['#e6dfc8','#c6b7a5','#6b8790','#445865','#88c9c5','#243b47'],
      ['#e0f1ee','#bcdbe0','#90b4ce','#5a839c','#fafbf2','#294862']
    ][map];
    const motifs = [
      // 河谷、西側湖泊與杉林
      `<path d="M52 119Q119 60 147 129T133 207Q144 229 87 221T52 119M174 0Q177 76 148 119L110 117Q163 73 152 0" fill="${water}"/>
      <path d="M119 214 C139 314 278 243 297 319S389 322 424 398" fill="none" stroke="${water}" stroke-width="22"/>
      <path d="M159 0Q179 58 124 119M112 195C139 314 278 243 297 319S389 322 424 398" fill="none" stroke="white" stroke-width="3" opacity=".6" stroke-dasharray="24 14"/>
      <g fill="${ridge}">${repeat(58,i => {
        const x = 37 + (i*53+i*i*7)%365, y = 92 + (i*157+i*i*11)%279;
        return (y > 239 && x < 135 || y < 212 && x > 245 || y > 302 && x < 254) ?
          `<path transform="translate(${x} ${y}) scale(${.6+i%5*.13})" d="M0 -18L-6 -6H-3L-9 4H-1V9H1V4H9L3 -6H6Z"/>` : '';
      })}</g>`,
      // 暗渠、齒輪房與軌枕
      `<path d="M-5 98L158 244L156 320L220 462M294 0L230 116L230 182L467 348" stroke="${water}" stroke-width="24" fill="none"/>
      ${[[132,137,50],[328,307,61],[263,364,27]].map(([x,y,r])=>
        `<g transform="translate(${x} ${y}) scale(${r/50})" fill="none" stroke="${ink}" opacity=".5"><circle r="46" stroke-width="7"/><circle r="17" stroke-width="7"/>
        ${repeat(12,i=>`<path d="M0 17V45M0 45V55" stroke-width="5" transform="rotate(${i*30})"/>`)}</g>`).join('')}
      <path d="M50 147L128 238L170 367L388 284" fill="none" stroke="${bank}" stroke-width="15" stroke-dasharray="2 7"/>`,
      // 高架路拱、流雲與塔索
      `<g opacity=".75" stroke="${ridge}" fill="none">${repeat(6,i=>`<path d="M20 ${89+i*14} Q160 ${22+i*14} 480 ${174+i*14}"/>`)}
      <path d="M10 320L118 208L359 112L447 80M10 329L119 217L360 121L447 89" stroke-width="4"/></g>
      <g fill="${water}" opacity=".8">${repeat(12,i=>`<path transform="translate(${i*97%350} ${42+i*83%364})" d="M0 0Q-7 -12 18 -13Q26 -43 53 -19Q79 -26 82 -7Q117 -6 121 0Z"/>`)}</g>`
    ];
    return `<svg viewBox="0 0 460 460" aria-hidden="true">
      <defs><clipPath id="wild-disc"><circle cx="230" cy="230" r="214"/></clipPath>
      <pattern id="wild-grid" width="26" height="26" patternUnits="userSpaceOnUse"><path d="M0 26V0H26" fill="none" stroke="${ink}" opacity=".25"/></pattern></defs>
      <g clip-path="url(#wild-disc)">
      <circle cx="230" cy="230" r="214" fill="${base}"/>
      ${repeat(10,i => `<path transform="rotate(${i*52} 230 230)" d="M-25 51Q145 -59 291 46T458 17L454 81 Q308 74 257 116 T72 79L-25 154Z" fill="${i%2 ? bank : field}" opacity=".76" stroke="${ridge}"/>`)}
      ${motifs[map]}
      <rect width="460" height="460" fill="url(#wild-grid)"/>
      ${repeat(3,i=>{
        const [x,y] = xy(map*4+i+1);
        const d = `M230 230Q${x-30} ${(y+230)/2} ${x} ${y}`;
        return `<path d="${d}" stroke="#fff5d8" stroke-width="7" fill="none"/><path d="${d}" stroke="${wind?'#aa4d34':ink}" stroke-width="${wind?4:2}" stroke-dasharray="${wind?'2 6':'5 4'}" fill="none"/>`;
      })}
      ${wind ? '<g stroke="#fffdf5" stroke-width="4" opacity=".86" fill="none" stroke-linecap="round"><path d="M-20 104Q99 70 180 83Q199 88 192 75T177 73M-8 117Q102 86 161 93M238 342Q329 310 423 317T454 295M296 339L458 323"/></g>':''}
      <g fill="#f8e6b7" stroke="${ink}" stroke-width="1.5">${repeat(11,i=>`<path transform="translate(230 230) rotate(${i*32}) translate(0 35)" d="M-6 0L0 -6 6 0V11H-6Z"/>`)}</g>
      <circle cx="230" cy="230" r="209" stroke="${ink}" stroke-width="8" fill="none" stroke-dasharray="1 9" opacity=".55"/>
      </g>
      <g stroke="${ink}" fill="none"><circle cx="230" cy="230" r="214"/><circle cx="230" cy="230" r="219"/>
      <path d="M38 28L47 66L38 59L29 66Z" fill="${ink}"/><path d="M38 29V57" stroke="white"/>
      <path d="M358 435h52m-52 -5v10m52 -10v10" stroke-width="2"/></g>
      <g font-size="14" font-weight="bold" fill="${ink}" text-anchor="middle"><text x="38" y="24">北</text><text x="384" y="426">500 m</text></g>
    </svg>`;
  }
  function mapPage(w,p) {
    return `<div class="wild-paper"><div class="wild-tabs" aria-label="外環圖層">${LAYERS.map((label,i)=>button(label,'map',i,p.map===i)).join('')}</div>
      <div class="wild-map">${atlas(p.map,storm(w))}
      ${repeat(4,n => {
        const i = p.map*4+n, [x,y] = xy(i);
        const mark = p.here === i ? '在此' : w.camp?.where === i ? '營地' : w.last === i ? '封閉' : isCamp(i) ? '⚑' : i===MILL ? '自治聚落' : p.seen.includes(i) ? '✓' : '';
        return `<button type="button" style="left:${x/4.6}%;top:${y/4.6}%" data-wild="go" data-value="${i}"${p.here===i?' aria-current="location"':''}>${site(i)}<small>${mark}</small></button>`;
      })}
      </div><div class="wild-key">直徑 4.1 公里　·　探訪 ${p.seen.length}／12　·　⚑ 營地<br>換層先看圖，點地名再前往。跨層經中央梯。</div></div>`;
  }
  function trail(ctx,w,p) {
    const h = harvest(ctx,w,p);
    return `<h2>${site(p.here)}</h2><p>${SITES[p.here][3]}</p>
      ${h.task ? (p.taken ? '<p>這裡已經收齊。去別處走走再回來。</p>' :
        button(h.task+' ・ '+goods(h.wood,h.coin),'take','',true)) +
        `<p class="wild-note">${storm(w)?stranded(w,p)?'風大，徒步只能少帶一份':'渡口仍通航，保住平日的基本收穫':h.bonus?h.vehicle+'幫忙載運，含額外木料一份':'城內解鎖'+h.vehicle+'後多帶一份木料'}${h.shed?'。修車棚另有一幣津貼':''}。</p>` :
        '<p>旗幟處能紮營。其他地點可以換取木料或銀幣。</p>'}
      ${p.here===MILL?`<div class="wild-line"><b>水磨自治聚落　·　渡口 ${w.quay}／${QUAY}</b>
        ${w.quay===QUAY?'<p>村民輪流撐船，風季照常供貨。渡口跨季保留。</p>':
        '<p>「我們村議會決定在湖灣留一處渡口。等湊齊兩份木料，起風時就能在這裡交易。」</p>'+button('送一木給村民','quay','',false,ctx.player.wood<1)}</div>`:''}
      <div class="wild-line"><b>此層物產</b>
      ${[p.map*4+1,p.map*4+2].map(i=>button(site(i)+'・'+SITES[i][4],'go',i)).join('')}</div>`;
  }
  function market(ctx,w) {
    const {player,players,id} = ctx;
    if (stranded(w,player.wild)) return `<h2>商隊暫停外送</h2>
      <p>寄賣留在商隊。到中央站或建好渡口的水磨聚落交易。</p>
      ${button('徒步回'+site(player.wild.map*4),'go',player.wild.map*4,true)}`;
    return `<h2>雲帆商隊</h2>
      <p>「篷車到哪裡，市集就到哪裡。」車伕按兩份木料一捆收送。</p>
      <div class="wild-row">${button('賣兩木・得兩幣','sell','',false,player.wood<2)}${button('買兩木・付四幣','buy','',false,player.coin<4)}</div>
      <div class="wild-line"><b>旅人寄賣</b>
      <p>每人限一單，兩木換三幣。商隊先收木料，其他玩家買下後才會付款。</p>
      ${w.offers[id]?button('撤單・取回兩木','cancel',w.offers[id]):button('寄賣兩木','offer','',true,player.wood<2)}
      ${Object.entries(w.offers).filter(([key])=>key!==id).map(([key,no])=>button('付三幣買下'+escape(players[key]?.name??'旅人')+'的木料','trade',no,false,player.coin<3)).join('')}
      </div>`;
  }
  function camp(ctx,w,p) {
    const c = w.camp, {player} = ctx;
    const print = w.print ? '鎮上有第 '+w.print+' 版圖，搭屋省兩木。' : '還沒有改良圖。搭屋後可改圖送回鎮。';
    let info = '';
    if (!c) {
      info = `<p>${w.last !== null? site(w.last)+'本季封閉，請選另一處重建。':'全鎮每季共用一座前哨。獨自就能搭屋，營主也能開放公會共建。'}</p>`;
      if (isCamp(p.here) && p.here !== w.last) {
        info += button('在'+site(p.here)+(w.last!==null?'重建':'搭避風屋')+' ・ 木料 −'+cost(w),'build','',true,player.wood<cost(w));
        if (player.wood<cost(w)) info += '<p>木料不足，去商隊或沿路收集。</p>';
      }
      info += '<div class="wild-row">'+LAYERS.map((label,i)=>button(label+'・'+site(i*4+3),'map',i,p.map===i,w.last===i*4+3)).join('')+'</div><p class="wild-note">選層後，點圖中營旗前往。</p>';
    } else if (c.where !== p.here) {
      info = `<p>前哨在${LAYERS[layer(c.where)]}的${site(c.where)}。請到現場查看。</p>` +
        (p.map === layer(c.where) ? button('前往'+site(c.where),'go',c.where,true) : button('翻到'+LAYERS[layer(c.where)]+'圖','map',layer(c.where),true));
    } else if (c.warning) {
      info = '<p>風季來臨，這座前哨停用。營主只能取回兩份物資。修車棚會一同撤走，城鎮與個人背包不受影響。</p>' +
        (owns(ctx,c) ? button('帶兩木撤離','evac','wood',true)+button('帶一木一幣撤離','evac','mix') : '營主正準備撤離。');
    } else if (!helps(ctx,c)) {
      info = c.shared ? '<p>公會前哨。加入公會後就能共建。</p>' : '<p>這是獨建前哨，由營主決定是否開放公會。</p>';
      if (owns(ctx,c)) info += button('推進至風季・前哨停工','wind');
    } else {
      info = `<p>${c.shared?'公會共建':'獨建前哨'}　·　修車棚 ${c.stock}／3　·　${owns(ctx,c)?'你是營主':'你是工匠'}</p>
      ${owns(ctx,c)&&!c.shared ? player.guild ? button('本季開放公會共建','share') : '<p class="wild-note">加入公會後可開放共建。</p>' : ''}
      ${c.stock<3 ? button('捐一木搭車棚','donate','',false,player.wood<1) : ''}
      ${c.improved ? '' : button('用一木改圖送回鎮','print','',false,player.wood<1)}
      <p class="wild-note">車棚完工後，每次採集多一幣。圖紙永久保存，前哨和捐料只留一季。</p>
      ${owns(ctx,c)?button('推進至風季・前哨停工','wind'):''}`;
    }
    return `<h2>${c?site(c.where)+'前哨':'找一處避風地'}</h2><p>${print}</p>${info}`;
  }
  function render(ctx) {
    const {w,p} = state(ctx);
    const {player} = ctx;
    const [name,x,y] = SITES[p.here];
    const loc = !x&&!y?'中央':(x<0?'西':'東')+Math.abs(x)+' · '+(y<0?'南':'北')+Math.abs(y)+' m';
    return `<section class="wild" aria-label="外環圖誌">${mapPage(w,p)}
      <div class="wild-log">
      <div class="wild-top"><b>外環圖誌 ／ 第 ${w.season} 季</b><span>木料 ${player.wood}　銀幣 ${player.coin}</span></div>
      ${storm(w)?'<p class="wild-wind">風季　·　野外改走步道，補給縮減。中央站與已建渡口照常交易。</p>':''}
      <div class="wild-tabs">${[['行旅','trail'],['商隊','market'],['前哨','camp']].map(([label,key])=>button(label,'panel',key,p.panel===key)).join('')}</div>
      <p class="wild-note">所在　${LAYERS[layer(p.here)]}・${name}　${loc}</p>
      ${({trail,market,camp})[p.panel](ctx,w,p)}
      <div class="wild-line"><b>藍窗工匠公會　·　外環貢獻 ${p.work} 次</b>
      ${player.guild?button('退出公會','leave'):button(w.charter?'加入公會':'成立公會','join')}</div>
      </div></section>`;
  }
  // 0.1–0.3 舊存檔沒有野外進度。遇到不完整的新檔，交由主程式保留原檔。
  function valid(world,players) {
    const natural = n => Number.isSafeInteger(n) && n >= 0;
    const point = n => natural(n) && n < SITES.length;
    const camp = n => point(n) && isCamp(n);
    const obj = o => !!o && typeof o === 'object' && !Array.isArray(o);
    if (!obj(world) || !obj(players)) return false;
    const owner = id => typeof id === 'string' && Object.hasOwn(players,id) && obj(players[id]);
    const w = world.wild;
    if (w !== undefined) {
      if (!obj(w) || !natural(w.season) || !w.season || !natural(w.print) ||
          (w.quay!==undefined && (!natural(w.quay) || w.quay>QUAY)) ||
          (w.charter!==undefined && typeof w.charter!=='boolean') ||
          w.print > w.season || !natural(w.serial) || !obj(w.offers) ||
          (w.last !== null && !camp(w.last))) return false;
      const tickets = Object.values(w.offers);
      if (!Object.keys(w.offers).every(owner) || new Set(tickets).size !== tickets.length ||
          tickets.some(n=>!natural(n) || !n || n>w.serial)) return false;
      const c = w.camp;
      if (c !== null && (!obj(c) || !owner(c.owner) || !camp(c.where) ||
          c.where === w.last || !natural(c.stock) || c.stock > 3 ||
          [c.improved,c.shared,c.warning].some(v=>typeof v !== 'boolean'))) return false;
    }
    return Object.values(players).every(person=>{
      const p = person?.wild;
      return p === undefined || (obj(w) && obj(p) && natural(p.map) && p.map < 3 &&
        point(p.here) && typeof p.taken === 'boolean' && Array.isArray(p.seen) &&
        p.seen.every(point) && p.seen.includes(p.here) && new Set(p.seen).size === p.seen.length &&
        natural(p.work) && ['trail','market','camp'].includes(p.panel));
    });
  }
  window.Wild = {act,render,valid};
})();
