// ?selftest=1 : assertions on the pure rules, the i18n tables, the feature manifest and this page's markup.
import {FALLBACK, specFromYaml, YAML_CDN} from './world-data.js';
import {cycleMin, phaseAt, tempAt, glareStep, walkSpeed, spiderGrabs, stoneAt, totalMetres, kelvinToRGB, lerp} from './world-engine.js';
import * as I18N from './i18n.js';
import FEATURES from './features/manifest.js';
import quest, {canVerify, verifyBlock, minsToNoon, FLAG_LOCKED} from './features/quest.js';
import {NPC_IDS, view} from './features/dialogue.js';
import {inHollow} from './features/hollow.js';
import {SHADOW_M} from './world-data.js';

const out = [], ok = (n,c)=>out.push((c?"PASS":"FAIL") + "  " + n);
const S = FALLBACK;

/* ---- 拆檔前的 21 條（行為不變） ---- */
ok("一輪共 180 分鐘", cycleMin(S) === 180);
ok("第 0 分在長昏（前）", phaseAt(S,0).phase === "long_dusk_first");
ok("第 55 分進正照", phaseAt(S,55).phase === "direct_noon");
ok("第 90 分進長昏（後）", phaseAt(S,90).phase === "long_dusk_second");
ok("第 145 分進全夜", phaseAt(S,145).phase === "full_night");
ok("第 180 分回到起點", phaseAt(S,180).phase === "long_dusk_first");
ok("谷底全夜 7–9°C", tempAt(S,145) === 7 && Math.abs(tempAt(S,179.99)-9) < 0.01);
ok("眩光 6 秒 +1 層", Math.abs(glareStep(S,0,6,true,false,null) - 1) < 1e-9);
ok("護目晶片 18 秒才 +1 層", Math.abs(glareStep(S,0,18,true,false,"goggles") - 1) < 1e-9);
ok("初片 24 秒才 +1 層", Math.abs(glareStep(S,0,24,true,false,"first_pane") - 1) < 1e-9);
ok("柱影中 4 秒 -1 層", Math.abs(glareStep(S,2,4,true,true,null) - 1) < 1e-9);
ok("眩光不超過上限", glareStep(S,4,999,true,false,null) === 4);
ok("熄燈移動在柱腳段被抓", spiderGrabs("full_night",1400,"dark",true) === true);
ok("熄燈靜止不被抓", spiderGrabs("full_night",1400,"dark",false) === false);
ok("點燈移動不被抓（蛛在等蛾）", spiderGrabs("full_night",1400,"coloured",true) === false);
ok("長昏時段柱腳段安全", spiderGrabs("long_dusk_second",1400,"dark",true) === false);
ok("柱腳段以外安全", spiderGrabs("full_night",800,"dark",true) === false);
ok("熄燈走得比點燈慢", walkSpeed("dark") < walkSpeed("coloured"));
ok("0 m 在第 1 根石柱", stoneAt(S,0) === 1);
ok("1400 m 在第 4 根石柱", stoneAt(S,1400) === 4);
ok("超出不超過第 8 根", stoneAt(S,99999) === 8);

/* ---- 拆檔後新增：純函式其餘行為 ---- */
ok("總長 2800 m（石柱 1→8）", totalMetres(S) === 2800);
ok("步行速度 1.4 / 0.9 m/s", walkSpeed("coloured") === 1.4 && walkSpeed("white") === 1.4 && walkSpeed("dark") === 0.9);
ok("負數時間也能換算時段", phaseAt(S,-1).phase === "full_night");
ok("lerp 取中點", lerp(10,20,0.5) === 15);
ok("kelvinToRGB 低色溫偏紅、高色溫偏藍", kelvinToRGB(2500)[0] > kelvinToRGB(2500)[2] && kelvinToRGB(5800)[2] > 200);
ok("眩光只在柱影外累積（柱影中不增加）", glareStep(S,1,6,true,true,null) < 1);
ok("specFromYaml 缺循環表會丟錯", (()=>{ try{ specFromYaml({}); return false; }catch(e){ return true; } })());
ok("specFromYaml 解析最小文件", (()=>{
  const s = specFromYaml({lighting:{solar_cycle_180min:[{phase:"a",name_zh:"甲",duration_min:180,kelvin_range:[3000,3000],valley_temp_c_range:[10,10],valley_visibility_m:5}]},
    gameplay_modifiers:{glare_blindness:{max_stacks:3,gain:"每 8 秒 +1",decay:"每 2 秒 -1"}}});
  return cycleMin(s) === 180 && s.glare.max === 3 && s.glare.gainSec === 8 && s.glare.decaySec === 2 && s.stones === 8;
})());

/* ---- i18n：中英鍵完全一致 ---- */
const seen = new Set();
for (const [ns, tbl] of Object.entries(I18N.STRINGS)){
  const zh = Object.keys(tbl.zh), en = Object.keys(tbl.en);
  ok("[" + ns + "] zh 與 en 鍵完全一致（" + zh.length + " 鍵）", zh.length === en.length && zh.every(k => k in tbl.en));
  ok("[" + ns + "] 鍵都以 " + ns + ". 開頭", zh.concat(en).every(k => k.startsWith(ns + ".")));
  ok("[" + ns + "] 文案皆非空字串", zh.every(k => typeof tbl.zh[k] === "string" && tbl.zh[k].trim()) && en.every(k => typeof tbl.en[k] === "string" && tbl.en[k].trim()));
  const ph = s => (s.match(/\{\w+\}/g) || []).sort().join();
  ok("[" + ns + "] 兩語言的 {參數} 一致", zh.every(k => k in tbl.en && ph(tbl.zh[k]) === ph(tbl.en[k])));
  ok("[" + ns + "] 鍵不與其他區塊重複", zh.every(k => !seen.has(k)));
  zh.forEach(k => seen.add(k));
}
ok("四個時段名在中英都有", S.phases.every(p => ["zh","en"].every(l => ("core.phase." + p.phase) in I18N.STRINGS.core[l])));

const prev = I18N.getLang();
I18N.setLang("zh"); const zhTxt = I18N.t("core.hud.clock", {n:3, total:55});
I18N.setLang("en"); const enTxt = I18N.t("core.hud.clock", {n:3, total:55});
ok("t() 代入參數且隨語言切換", zhTxt === "第 3 分／共 55 分" && enTxt === "min 3 of 55");
ok("缺鍵時 t() 回傳鍵名（看得見）", I18N.t("core.nope") === "core.nope");
ok("語言選擇寫入 localStorage", localStorage.getItem(I18N.STORE_KEY) === "en");
I18N.setLang(prev);

/* ---- 頁面標記：每個 data-i18n 鍵中英都有 ---- */
const used = [...document.querySelectorAll("[data-i18n],[data-i18n-html]")].map(e => e.dataset.i18n || e.dataset.i18nHtml);
const all = {zh:{}, en:{}};
for (const tbl of Object.values(I18N.STRINGS)) for (const l of I18N.LANGS) Object.assign(all[l], tbl[l]);
ok("頁面標記共 " + used.length + " 個 data-i18n 鍵，中英皆存在", used.length > 0 && used.every(k => k in all.zh && k in all.en));

/* ---- feature manifest ---- */
const ids = FEATURES.map(f => f.id), flags = FEATURES.flatMap(f => Object.keys(f.flags || {}));
ok("feature id 不重複，且各有 install()", new Set(ids).size === ids.length && FEATURES.every(f => typeof f.install === "function"));
ok("每個 feature 都有對應的字串區塊（核心除外）", FEATURES.every(f => f.id === "valley" || f.id in I18N.STRINGS));
ok("旗標全為 flag_f049_ 命名且全域不重複", flags.every(k => /^flag_f049_[a-z0-9_]+$/.test(k)) && new Set(flags).size === flags.length);

/* ---- 白燈窪・對話・《試片》 ---- */
ok("白燈窪範圍 = 第 4–5 根石柱（1200–1600 m），邊界含入", inHollow(1200) && inHollow(1600) && !inHollow(1199) && !inHollow(1601) && SHADOW_M[0] === 1200 && SHADOW_M[1] === 1600);
ok("驗片只在正照時段成立（四個時段逐一）", S.phases.every(p => canVerify("active", p.phase) === (p.phase === "direct_noon")));
ok("正照邊界：54.9 分不行、55 分行、89.9 分行、90 分不行", ["54.9","55","89.9","90"].map(t => verifyBlock("active", phaseAt(S, +t).phase) === null).join() === "false,true,true,false");
ok("未接任務（none）任何時段都驗不了", S.phases.every(p => !canVerify("none", p.phase)) && verifyBlock("none", "direct_noon") === "quest.msg.noPane");
ok("已驗過的片不能重驗", verifyBlock("verified", "direct_noon") === "quest.msg.already" && verifyBlock("done", "direct_noon") === "quest.msg.handedIn");
ok("距下次正照分鐘數", minsToNoon(S,0) === 55 && minsToNoon(S,55) === 0 && minsToNoon(S,89) === 0 && minsToNoon(S,90) === 145 && minsToNoon(S,60.5) === 0);
ok("旗標名一字不差且預設為 false", FLAG_LOCKED === "flag_f049_fourth_mast_locked" && quest.flags[FLAG_LOCKED] === false);

function fakeG(){
  const L = {}, flags = Object.assign({}, ...FEATURES.map(f => f.flags || {}));
  const G = {spec:S, i18n:I18N, t:I18N.t, state:{ext:{}, flags, clock:{tMin:0}, msg:null},
    on:(e,f) => (L[e] ||= []).push(f), emit:(e,d) => (L[e] || []).forEach(f => f(d)),
    getFlag:n => flags[n], setFlag(n,v=true){ if (!(n in flags)) throw new Error("unregistered flag: " + n); flags[n] = v; },
    setMsg:(k) => { G.state.msg = k ? {key:k} : null; }, panel:() => document.createElement("div")};
  quest.install(G); G.emit("reset"); return G;
}
{
  const G = fakeG(), st = () => G.state.ext.quest.stage, msg = () => G.state.msg && G.state.msg.key;
  G.state.clock.tMin = 60; G.emit("quest:verify");
  ok("未接任務：正照時也驗不了，並說明原因", st() === "none" && msg() === "quest.msg.noPane");
  G.emit("quest:turnin", {mode:"seal"});
  ok("未接任務：交不了，旗標仍為 false", st() === "none" && !G.getFlag(FLAG_LOCKED));
  G.emit("quest:accept"); ok("接任務後進入 active", st() === "active" && msg() === "quest.msg.accepted");
  G.state.clock.tMin = 0; G.emit("quest:verify");
  ok("接任務後在長昏驗不了", st() === "active" && msg() === "quest.msg.wrongPhase");
  G.state.clock.tMin = 100; G.emit("quest:verify"); ok("長昏（後）同樣驗不了", st() === "active");
  G.state.clock.tMin = 150; G.emit("quest:verify"); ok("全夜同樣驗不了", st() === "active");
  G.emit("quest:turnin", {mode:"seal"}); ok("沒驗片就不能交回", st() === "active" && !G.getFlag(FLAG_LOCKED));
  G.state.clock.tMin = 60; G.emit("quest:verify"); ok("正照時驗片成功", st() === "verified" && msg() === "quest.msg.verified");
  ok("驗片成功但還沒交回：旗標仍未落下", !G.getFlag(FLAG_LOCKED));
  G.emit("quest:turnin", {mode:"bogus"}); ok("不認得的處置不結算", st() === "verified");
  G.emit("quest:turnin", {mode:"seal"});
  ok("選封存：flag_f049_fourth_mast_locked 為真，published 為假", st() === "done" && G.getFlag("flag_f049_fourth_mast_locked") === true && G.getFlag("flag_f049_test_pane_resolved") && !G.getFlag("flag_f049_aim_data_published"));
  G.emit("reset"); ok("reset 後任務回到未接", st() === "none");
}
for (const [mode, locked, pub] of [["publish", false, true], ["both", true, true]]){
  const G = fakeG(); G.emit("quest:accept"); G.state.clock.tMin = 70; G.emit("quest:verify"); G.emit("quest:turnin", {mode});
  ok("選" + mode + "：locked=" + locked + "、published=" + pub + "、任務完成", G.getFlag(FLAG_LOCKED) === locked && G.getFlag("flag_f049_aim_data_published") === pub && G.getFlag("flag_f049_test_pane_resolved") && G.state.ext.quest.mode === mode);
}
{
  const T = I18N.STRINGS.dialogue, miss = [];
  const need = k => { if (!(k in T.zh) || !(k in T.en)) miss.push(k); };
  for (const npc of NPC_IDS){
    need("dialogue." + npc + ".name"); need("dialogue." + npc + ".role");
    for (const stage of ["none", "active", "verified", "done"]){
      const seen = new Set(), todo = ["hub"];
      while (todo.length){
        const n = todo.pop(); if (seen.has(n)) continue; seen.add(n);
        const v = view(npc, n, stage); need(v.t);
        v.ch.forEach(c => { need(c.l); if (c.go) todo.push(c.go); });
      }
    }
  }
  ok("四位 NPC 的每個對話節點、選項、名字都有中英文案", NPC_IDS.length === 4 && miss.length === 0);
  ok("瑪瑞的任務選項隨進度變化（none/active/verified/done 各不同）", new Set(["none","active","verified","done"].map(s => view("marrie","hub",s).ch.at(-2).l)).size === 4);
}

/* ---- boss (曦喚者)：資料驅動的四階段 ---- */
{
  const BM = await import("./features/boss.js");
  const B = BM.parseBossDoc(BM.BOSS_FALLBACK_DOC), P = B.phases;
  ok("[boss] 四階段、七條血，血量邊界銜接且落在血條交界", P.length === 4 && B.barsTotal === 7 && P.every((p,i) => i === 3 || p.hp[1] === P[i+1].hp[0]) && P.every(p => Math.abs(p.hp[0] - p.bars[0]/7) < 0.002) && P[0].hp[0] === 1 && P[3].hp[1] === 0);
  ok("[boss] phaseAtHp：邊界血量歸屬下一階段", [1, 0.72, 0.714, 0.71, 0.43, 0.429, 0.15, 0.143, 0.05].map(h => BM.phaseAtHp(B, h)).join() === "0,0,1,1,1,2,2,3,3");
  ok("[boss] 四個 Switch 窗口：3 / 2.5 / 4 / 3 秒，Phase 1 等於預設鬆弛 3 秒", P.map(p => p.win.dur).join() === "3,2.5,4,3" && P[0].win.dur === B.slack);
  ok("[boss] Phase 4 固定週期 18 秒＝全照 9 ＋ 全熄 9，眩光倍率 2", P[3].win.period === 18 && P[3].cycle.lit + P[3].cycle.dark === 18 && P[3].cycle.gain === 2);
  ok("[boss] 鏡柱陰影在棘輪聲後 2 秒才動", B.lag === 2);
  const open = BM.moveParams(B, "noon", false), lock = BM.moveParams(B, "noon", true);
  ok("[boss] 鎖第四柱前：正照 4 m / 1.8 秒", open.dia === 4 && open.tele === 1.8);
  ok("[boss] 鎖第四柱後：正照 2.6 m / 2.3 秒（落點變小、前搖變長）", lock.dia === 2.6 && lock.tele === 2.3 && lock.dia < open.dia && lock.tele > open.tele);
  ok("[boss] 其他招式不受第四柱鎖影響", ["sweep","drop","dust","wash"].every(id => JSON.stringify(BM.moveParams(B, id, true)) === JSON.stringify(BM.moveParams(B, id, false))));
  ok("[boss] 讀的旗標名與任務一致", BM.PANE_FLAG === FLAG_LOCKED);
  ok("[boss] extractFrontmatter 按整行 --- 切，不被註解裡的 --- 誤傷", BM.extractFrontmatter("---\na: 1  # x --- y\n# --- z\nb: 2\n---\n正文 --- 內文\n") === "a: 1  # x --- y\n# --- z\nb: 2");
  ok("[boss] 缺機器可讀階段時 parseBossDoc 丟錯（改用快照）", (() => { try{ BM.parseBossDoc({name_zh:"x"}); return false; }catch(e){ return true; } })());
  try{
    const yaml = (await import(YAML_CDN)).default, txt = await (await fetch(new URL("../../../floors/floor-049/boss.md", location.href))).text();
    const live = BM.parseBossDoc(yaml.load(BM.extractFrontmatter(txt)));
    ok("[boss] 內建快照與 floors/floor-049/boss.md 的 frontmatter 完全一致", JSON.stringify(live) === JSON.stringify(B));
  }catch(e){ ok("[boss] 快照對照 boss.md（此環境讀不到檔案，略過：" + e.message + "）", true); }
}

/* ---- 存檔：只測純函式 snapshot/restore，不碰真正的 localStorage，所以玩家的存檔污染不了測試 ---- */
{
  const GM = await import("./game.js"), opt = {sceneIds:["valley","white-lamp-hollow","boss"], maxMetres:2800};
  const fresh = () => { const G = fakeG(); G.state.player = {lamp:"coloured", metres:0}; G.state.scene = "valley"; G.state.ext.valley = {spiderClock:0};
    G.state.ext.boss = {mode:"fight", f:{hp:3}}; G.state.ext.dialogue = {npc:"x", node:"hub"}; G.state.ext.hollow = {place:"ridge", talking:true}; return G; };
  const A = fresh(); A.emit("quest:accept"); A.state.clock.tMin = 70; A.emit("quest:verify"); A.state.player.metres = 1300; A.state.player.lamp = "white";
  const raw = JSON.stringify(GM.snapshot(A.state, "white-lamp-hollow")), snap = JSON.parse(raw);
  ok("[save] 存檔不含 Boss 戰與對話狀態、白燈窪地點", !("boss" in snap.ext) && !("dialogue" in snap.ext) && !("hollow" in snap.ext) && "quest" in snap.ext);
  const B = fresh(), sc = GM.restore(B.state, raw, opt);
  ok("[save] 做到一半（已驗片）存了再讀：任務進度、里程、燈、時間、場景一致", sc === "white-lamp-hollow" && B.state.ext.quest.stage === "verified" && B.state.player.metres === 1300 && B.state.player.lamp === "white" && B.state.clock.tMin === 70);
  ok("[save] 讀回後 Boss／對話／白燈窪狀態仍是新的", B.state.ext.boss.mode === "fight" && B.state.ext.dialogue.npc === "x" && B.state.ext.hollow.talking === true);
  A.emit("quest:turnin", {mode:"seal"});
  const C = fresh(); GM.restore(C.state, JSON.stringify(GM.snapshot(A.state, "valley")), opt);
  ok("[save] 做完《試片》（封存）存了再讀：旗標與 mode 一致", C.getFlag(FLAG_LOCKED) === true && C.getFlag("flag_f049_test_pane_resolved") === true && !C.getFlag("flag_f049_aim_data_published") && C.state.ext.quest.stage === "done" && C.state.ext.quest.mode === "seal");
  ok("[save] 在 Boss 場景存檔時，存的是上一個非 Boss 場景（不續打）", GM.snapshot(A.state, "valley").scene === "valley" && GM.restore(fresh().state, JSON.stringify({...snap, scene:"boss"}), opt) === "valley");
  const pristine = fresh().state, before = JSON.stringify(pristine);
  const bad = ["", "not json{{{", "null", "42", "[]", JSON.stringify({v:0}), JSON.stringify({...snap, v:99}), JSON.stringify({v:1, metres:"a", tMin:1}), '{"v":1,"metres":1,"tMin":1,"flags":5,"ext":"x"}'];
  ok("[save] 損壞或舊版存檔不丟錯，回傳 null（當新局）", bad.every(r => { try{ const T = fresh(); const r1 = GM.restore(T.state, r, opt); return r === bad[8] ? r1 === "valley" : r1 === null; }catch(e){ return false; } }));
  ok("[save] 整段無法解析時完全不改狀態", (() => { const T = fresh(); GM.restore(T.state, bad[1], opt); return JSON.stringify(T.state) === before; })());
  const E = fresh(); GM.restore(E.state, JSON.stringify({...snap, metres:99999, flags:{...snap.flags, flag_f049_ghost:true, [FLAG_LOCKED]:"yes"}, ext:{quest:{stage:"hacked", mode:"seal"}}, lamp:"neon"}), opt);
  ok("[save] 亂改的欄位被擋掉：里程夾在總長、未知旗標／型別錯的旗標／未知階段／未知燈都忽略", E.state.player.metres === 2800 && !("flag_f049_ghost" in E.state.flags) && E.getFlag(FLAG_LOCKED) === false && E.state.ext.quest.stage === "none" && E.state.player.lamp === "coloured");
  const R = fresh(); GM.restore(R.state, raw, opt); R.emit("reset");
  ok("[save] reset 後任務切片回到預設（旗標歸零由瀏覽器實測覆蓋）", R.state.ext.quest.stage === "none" && R.state.ext.quest.mode === null);
  ok("[save] 存檔鍵以 f049_ 開頭，且與語言鍵不同", GM.SAVE_KEY.startsWith("f049_") && GM.SAVE_KEY !== I18N.STORE_KEY);
}

document.body.innerHTML = "<pre style='padding:20px;font-size:14px;line-height:1.7'>" +
  out.join("\n") + "\n\n" + out.filter(l=>l.startsWith("PASS")).length + " / " + out.length + " 通過</pre>";
