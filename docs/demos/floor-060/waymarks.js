/* 街道上的字和按鈕使用同一台裝置的繁中字型。每面招牌是位置固定的幾何面，
   會受遮蔽、日夜和透視影響，沒有網路字型或外來圖檔。 */
(() => {
  "use strict";
  const signs=["建 材 行","榫 框  ·  玻 璃","陶 瓦  ·  石 材","封 樣","公 用 備 料 間","木 作 工 坊","報 時 塔","運 材 棧 橋","試 色 所","檢 料 臺","北 巷","東 倉","借 料","門 窗","河 岸","交 貨","←  採 光 院","採 光 院  →","雙 葉 巷","↑  採 光 院","收 料","換 車","轉 移 廣 場","西 北 舊 街","背 風 坪","049  公 開 帳 冊","055  雲 帆 車 隊","022  針 葉 木","住 家","第 二 把 鑰 匙","街 坊 輪 值","公 會 早 班","隨 車 工 坊","預 製 橋 板","西 臺","東 臺","北 塔","街 坊  小 徑","補 運","迎 風 臺","育 苗","曬 紙"];
  const ink=["#144452","#205d65","#714031","#7c422e","#1a5a60","#674332","#234151","#1a4f62"];
  // 三欄讓短牌和長牌的筆畫維持同樣高度。牌緣外再擴 8 像素底色，遠看不會借用隔壁的字。
  const cols=3,W=624,H=104,pad=8,tw=W+2*pad,th=H+2*pad;
  const width=cols*tw,height=Math.ceil(signs.length/cols)*th;
  const cell=i=>[i%cols*tw+pad,Math.floor(i/cols)*th+pad];
  function type(gl,slot,alloc=gl){
    const c=document.createElement("canvas");
    c.width=width;c.height=height;
    const ctx=c.getContext("2d");
    if(!ctx)return;
    ctx.textBaseline="middle";ctx.textAlign="center";
    for(const [i,words] of signs.entries()){
      const [x,y]=cell(i);
      ctx.save();ctx.translate(x,y);
      ctx.fillStyle=ink[i%ink.length];ctx.fillRect(-pad,-pad,tw,th);
      const count=words.replace(/\s/g,"").length;
      ctx.fillStyle="#ffefc6";
      ctx.font='bold 72px "Noto Serif TC","Microsoft JhengHei",serif';
      ctx.save();
      ctx.translate(W*.5,H*.5);
      const weight=count===2?(i===36||i===38?.412:.515):count===3?.67:.793;
      ctx.scale(W*weight/Math.max(1,ctx.measureText(words).width),1);
      ctx.fillText(words,0,2);
      ctx.restore();
      for(const edge of [6,H-8]){
        ctx.fillStyle="#d9ac62";ctx.fillRect(21,edge,W-42,2);
      }
      ctx.restore();
    }
    gl.activeTexture(gl.TEXTURE0+slot);
    const T=gl.TEXTURE_2D;
    gl.bindTexture(T,alloc.createTexture());
    gl.texImage2D(T,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);
    gl.generateMipmap(T);
    gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(T,k,gl.CLAMP_TO_EDGE);
    gl.activeTexture(gl.TEXTURE0);
  }
  function plaque(g,i,x,y,z,w,h,dir=0){
    const sin=Math.sin(dir),cos=Math.cos(dir);
    const at=(a,b,d)=>[x+a*cos+d*sin,y+b,z-a*sin+d*cos];
    const {beam,tube,face}=g;
    beam("#353e43",at(-w*.524,0,-.052),at(w*.524,0,-.052),.103,h+.092,1);
    for(const a of [-1,1]){
      beam("#c99449",at(-w*.524,a*(h*.5+.015),-.005),at(w*.524,a*(h*.5+.015),-.005),.027,.029,3);
      for(const d of [-1,1])tube("#e7ba65",at(a*w*.491,d*h*.347,.006),at(a*w*.491,d*h*.347,.031),.017,.013,6,3);
    }
    const [u0,v0]=cell(i);
    const p=(u,v)=>[...at((u-.5)*w,(.5-v)*h,.019),(u0+1+u*(W-2))/width,(v0+1+v*(H-2))/height];
    face("#ffffff",[p(0,1),p(1,1),p(1,0),p(0,0)],61);
  }
  window.Waymarks={type,plaque};
})();
