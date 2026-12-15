"use strict";
(function(S){
  const {pick,retry,stop}=S;
  const steps=["wheels","bend","tracks","choose","name","first","second","trial","done"];
  const titles={porch:"門廊兩張短座板",tree:"樹下長凳與斜雨棚"};
  const wood=stop("備料間外的長凳",-1.72,5.488,[-1.769,.954,3.47],.398);
  const fork=stop("轉角的兩道水痕",-.928,7.468,[.704,.092,6.551],.788);
  const walk=stop("跟車到燈柱邊",-1.26,4.772,[.014,.855,2.12],.64);
  const bend=stop("拐彎處的雙葉磚",-1.685,7.816,[.283,.537,5.208],.458);
  const planNames=stop("凳腳旁的刻字",-1.796,4.65,[-1.796,.369,3.75],.462);
  const sites={
    porch:[stop("備料間西柱",-1.565,1.573,[-1.56,.483,.33],.585),
           stop("備料間東柱",1.56,1.573,[1.56,.494,.33],.585),
           stop("西邊的短座板",-.741,3.285,[-1.151,.822,.37],.472)],
    tree:[stop("轉角樹下西側",-.77,8.219,[.32,.354,9.266],.45),
          stop("轉角樹下東側",1.45,8.18,[.369,1.396,9.256],.45),
          stop("樹蔭裡的長凳",-.72,6.124,[.386,.938,9.256],.411)]
  };
  const row=(goal,heading,line,action,...choices)=>({goal,heading,line,action,choices});
  const seat=plan=>plan==="tree"?[.38,9.265,0]:[-1.56,.301,1];
  function event(p,history){
    const plan=p.plan,fixed=history.shop==="fixed",tree=plan==="tree",site=sites[plan],past=p.publicWork;
    switch(p.step){
      case "start":return row(wood,"青岑把凳子往回搬了兩寸",
        "「對不起，又要挪了。」他拍拍凳面。雨落在兩端，中間還留著一小塊乾的座印。這是今天第三回。","聽青岑說",
        pick("take",past?"跟他重走那段車路":"一起找個不用讓車的地方","wheels"));
      case "wheels":return row(walk,"小琉璃抱著薄荷，站在簷下",
        "「你有沒有發現，他每次都先跟椅子說對不起？」"+(fixed?"巷裡傳來木槌聲。工坊的板車正要出門。":"工坊跟車走了，門廊邊還壓著舊車轍。今天送木料的車也走這裡。"),"等車出門",
        pick("depart","讓板車從面前過","bend",{effect:"depart"}));
      case "bend":return row(bend,"前輪已經拐出去了",
        "「昨晚我就是照前輪擺的。怎麼最後還是碰到？」青岑收住手。再等後輪來一次。","看後輪",
        pick("corner","沿著輪軸看它轉彎","tracks",{effect:"corner"}));
      case "tracks":return row(fork,"哪一側能伸直腿？",
        "兩道輪痕，外圈淺，內圈深。深色水痕旁還有三對凳腳印。把一截短木靠在候選位置，試試看。","試放短木",
        retry("pinch","放進兩條輪痕中間","輪子沒碰到，板車底下的橫木卻正好掃過膝蓋。往樹的方向再退一步。"),
        pick("clear","移到兩道水痕外面","choose",{effect:"tap"}));
      case "choose":{
        const plans=past?[past.plan]:["porch","tree"];
        const note=p.conflict?"你離開時街坊先裝好了。":past?"這一段留在鎮上。":"你決定把那一小塊乾的地方留在哪裡。";
        return row(fork,"青岑在手心畫了兩筆",note+(past?"沿著原樣再試，不會拆掉現場的成品。":"柱子間放得下兩張短板。樹下能留整張，得多做一片雨棚。"),past?"翻看舊圖":"翻看兩張圖",
          ...plans.map(plan=>pick(plan,(past?"沿用　":"")+titles[plan],"name",{plan,effect:"paper"})));
      }
      case "name":return row(planNames,"凳腳下兩個歪字",
        "青岑第一次刻自己的名字。「岑」字的山，一角高了一點。他把砂紙折成一小方，正想把它磨平。","翻看刻字",
        retry("hide","把這一面翻到裡側","「下次要是找到更好的地方，我還認得它嗎？」青岑用手指描了一遍。"),
        pick("keep","把刻名朝街，照原樣留著","first",{effect:"tap"}));
      case "first":return row(site[0],tree?"搬到樹蔭下":"兩根柱子之間",
        tree?"青岑扶著另一頭。對準樹前的淺色記號，讓長凳靠邊坐穩。":"沿舊榫眼分成兩張短板，各補一道封邊。帶刻字的這張，先裝進西側的凹處。",tree?"擺好長凳":"安第一張",
        pick("fit",tree?"安放長凳，刻名朝外":"對準西柱，嵌入短板","second",{effect:"tap"}));
      case "second":return row(site[1],tree?"讓雨從椅背後面落下":"門口還能通車",
        tree?"站在另一頭，把小雨棚的滴水邊轉向樹根。座板上不該再有水線。":"另一片滑入東柱下。讓出中間一整道，凳腳都收進柱線。",tree?"搭小雨棚":"安第二張",
        pick("finish",tree?"壓住棚角，扣上銅環":"放下東側座板，扣上兩端","trial",{effect:"tap"}));
      case "trial":return row(site[2],"這回輪到你先坐",
        "「等等，那車又來了。」青岑站起來，你還坐在原處。看看輪子從哪一邊過去。","坐下試試",
        pick("record","把圖樣收進我的圖冊","done",{need:"passed",effect:"paper",
          msg:tree?"車伕在樹下招了招手。這一回，沒有人得站起來。":"岳叔把鞋翻個面，低頭接著縫，一針也沒停。"}));
      case "done":return row(site[2],titles[plan],
        tree?"板車上的人知道在這裡招手。雨大的時候，等車的人往裡坐一點，就能再讓出半張凳子。":"鞋線穿過最後一個洞，板車也拐出去了。岳叔連頭都沒抬。青岑刻的名字還是歪歪的。","看看現在的座位");
    }
  }
  // 板車沿直線、圓弧、直線走。以輪距和後軸為基準，兩側依各自的弧長滾動。
  const clear=3.56,R=2.38,width=.658,h=R*Math.PI/2,total=clear+h+4.246;
  function path(progress){
    const d=Math.max(0,Math.min(1,progress))*total,a=Math.min(Math.PI/2,Math.max(0,d-clear)/R);
    const side=R*(1-Math.cos(a)),end=Math.max(0,d-clear-h);
    return {d,x:side+end,z:1.44+Math.min(clear,d)+R*Math.sin(a),yaw:a,
      left:(d+width*a)/.244,right:(d-width*a)/.244};
  }
  // 用短料試出座位和雙膝需要的空間。三個停點依次在車心、外輪和樹邊。
  function gauge(index){
    const angle=.65,q=path((clear+R*angle)/total);
    const distance=[0,width,1.478][index];
    const dx=Math.sin(angle),dz=Math.cos(angle);
    return {x:q.x-dz*distance,z:q.z+dx*distance,dx,dz,distance};
  }
  const sequence={depart:[0,clear/total],corner:[clear/total,1],sit:[0,1]};
  const distance=state=>state==="bend"?sequence.depart[1]:["start","wheels"].includes(state)?0:1;
  S.register({id:"seat",title:"學徒的第一張凳子",client:4,owner:"青岑",site:"備料間",steps,choose:"choose",
    plans:Object.keys(titles),titles,intro:"板車一轉彎，坐著的人就得站起來。跟車走一次，幫青岑挪好第一件作品。",
    weather:"rain",event,path,gauge,sequence,distance,seat});
})(typeof window==="undefined"?require("./street-work.js"):window.StreetWork);
