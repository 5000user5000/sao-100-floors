/**
 * Floor 10 content — i18n (zh-TW / en)
 * 第 10 層「和風竹林與武士之城」玩法內容雙語字串表。
 * 純資料 + 小型狀態，不依賴 THREE / DOM，可在 Node 與瀏覽器直接使用。
 *
 * API: getLocale(), setLocale(lang), toggleLocale(), t(key, params?), onLocaleChange(cb)
 *      i18n 物件、dictionaries、LOCALES
 */

export const LOCALES = Object.freeze(['zh-TW', 'en']);
export const DEFAULT_LOCALE = 'zh-TW';

const zh = {
  // ---- 樓層 / UI ----
  'floor.name': '第 10 層：和風竹林與武士之城',
  'floor.town': '竹取町',
  'floor.village': '筍芽村',
  'floor.theme': '靜與鋒',
  'ui.interact': '互動',
  'ui.talk': '與{name}對話',
  'ui.inspect': '調查',
  'ui.leave': '離開',
  'ui.next': '繼續',
  'ui.accept': '接受',
  'ui.decline': '先不決定',
  'ui.turnIn': '回報',
  'ui.questLog': '任務日誌',
  'ui.mainQuest': '主線',
  'ui.sideQuest': '支線',
  'ui.objective': '目標',
  'ui.reward': '獎勵',
  'ui.rewardDetail': '{col} Col・EXP {exp}',
  'ui.language': '語言',
  'ui.switchLanguage': '切換語言',
  'ui.hp': 'HP',
  'ui.stamina': '耐力',
  'ui.level': 'Lv.{level}',
  'ui.newQuest': '新任務：{title}',
  'ui.questUpdated': '任務更新：{title}',
  'ui.questComplete': '任務完成：{title}',
  'ui.worldChanged': '世界變化：{change}',
  'ui.rumor': '傳聞',
  'ui.locked': '尚未開放',
  'ui.guide': '竹海嚮導',
  'ui.hireGuide': '聘請青葉擔任嚮導',

  'quest.state.available': '可接取',
  'quest.state.active': '進行中',
  'quest.state.ready_to_turn_in': '可回報',
  'quest.state.completed': '已完成',

  // ---- 區域 ----
  'zone.town': '竹取町（安全圈）',
  'zone.village': '筍芽村（安全圈）',
  'zone.stream': '溪畔小徑',
  'zone.outskirts': '近郊竹林採集區',
  'zone.labyrinth': '竹海迷宮（中圈）',
  'zone.cliff': '聽風崖・無名劍塚',
  'zone.approach': '千本鳥居參道',
  'zone.labyrinthInner': '迷宮區・竹節迴廊與水道機關層',
  'zone.arena': '演武場（Boss 房）',
  'zone.dojo': '神無月道場',
  'zone.forge': '鍛冶町',
  'zone.teahouse': '茶屋「霧笛」',

  // ---- NPC ----
  'npc.soichiro.name': '神無月宗一郎',
  'npc.soichiro.role': '道場師範',
  'npc.ochiyo.name': '阿千代',
  'npc.ochiyo.role': '茶屋「霧笛」老闆娘',
  'npc.genzo.name': '鐵屋源三',
  'npc.genzo.role': '鍛冶師',
  'npc.shin.name': '風見慎',
  'npc.shin.role': '情報商',
  'npc.aoba.name': '青葉',
  'npc.aoba.role': '破門弟子／竹海嚮導',
  'npc.xiaoman.name': '小滿',
  'npc.xiaoman.role': '採筍童',

  'npc.soichiro.catch': '「你的劍太急。」「先聽風，再拔刀。」',
  'npc.ochiyo.catch': '「今天帶來什麼消息？」「茶要慢慢喝，話要慢慢說。」',
  'npc.genzo.catch': '「紋路不在紙上。」「回爐。」',
  'npc.shin.catch': '「情報的價值，是它錯的時候誰付帳。」',
  'npc.aoba.catch': '「路在竹子那邊，不在腳下。」「不急。」',
  'npc.xiaoman.catch': '「筍還新鮮。」「竹子在說話，你聽。」',

  'npc.soichiro.greet': '「剛才那一劍，你看見什麼？」宗一郎看著演武場。「先聽風，再拔刀。」',
  'npc.soichiro.swordLore': '「急著出劍的人，先把自己的破綻遞給對手。」',
  'npc.soichiro.askAoba': '「你的劍太急。」他只說了這句，然後看向東邊。',
  'npc.soichiro.discipleStory': '「青葉天賦最高，卻在切磋中收不住劍，傷了師弟。逐他不是罰他，是救他。」',
  'npc.soichiro.denyRice': '「送米？沒有這種事。」他的耳根卻紅了。',
  'npc.soichiro.riceKnown': '「米，送到了就好。」',
  'npc.soichiro.reconciled': '「他在竹海當嚮導，也好。劍，本來就該為保護而揮。」',
  'npc.soichiro.departed': '演武場上掛著一把刻著「不急」的木劍。他望了它一眼，停頓比平常久。',
  'npc.soichiro.afterBossDisciplined': '「聽見安靜了嗎？」',
  'npc.soichiro.afterBossForced': '「活著回來，不等於學會。」',
  'npc.soichiro.mainOffer': '「竹海的課題只有四個字：靜與鋒。去北門讀『入林三則』，再學會收劍。」',

  'npc.ochiyo.greet': '阿千代斟茶：「今天帶來什麼消息？」',
  'npc.ochiyo.noNews': '你沒帶消息來。她只斟茶，不說話。',
  'npc.ochiyo.exchange': '「你說一件你知道的，我回一件你不知道的。情報不標價，只流通。」',
  'npc.ochiyo.shortcut': '「町裡流傳一條『竹海捷徑』，說直通演武場。已有採集者迷路受傷。你信嗎？」',
  'npc.ochiyo.riceSmile': '你問起送米的事，她笑著續茶，什麼也沒說。',
  'npc.ochiyo.riceKnown': '「送米的事，我早就知道。竹海東側有條險徑，我告訴你。」',
  'npc.ochiyo.trust': '「你為情報負了責。茶屋的進階交換，對你開放。」',
  'npc.ochiyo.buyout': '「這樣也好，茶要慢慢喝。」她的語氣比平常冷淡。',
  'npc.ochiyo.exposed': '「澄清貼出去了，採集者都改走正道。這筆情報，值。」',
  'npc.ochiyo.caravan': '「商隊要招護衛。想去的人，來茶屋問我就行。」',
  'npc.ochiyo.closing': '「情報的價格，從來不是 Col，是你願意為它負責到什麼程度。」',
  'npc.ochiyo.childMissing': '「筍芽村的小滿走失了。她母親在村口小祠邊等了一夜。」',
  'npc.ochiyo.genzoRumor': '「源三的師父晚年只接農具與菜刀的單，不再打武器。」',

  'npc.genzo.greet': '源三盯著爐火，錘子不停：「這是本月回爐的第七把。無紋的刀。」',
  'npc.genzo.craft': '「竹炭滲碳、折疊鍛打、溪水淬火，前三道我都會。唯獨刀紋……」',
  'npc.genzo.pattern': '「紋路不在紙上。」他看向竹海。',
  'npc.genzo.restored': '「改良竹紋刀出爐了。紋淡了些，但不會斷。」',
  'npc.genzo.sealed': '「無紋，但耐用。維護便宜一成，夠了。」',
  'npc.genzo.learned': '「同行。」他第一次抬頭看你，「竹鋼錠的配方，我們慢慢談。」',
  'npc.genzo.service': '竹鋼武器維護 200 Col 起。生活玩家的農具優先。',

  'npc.shin.greet': '風見慎先看了看風向：「竹海路線情報，六百 Col。明碼標價，誤差也寫在價錢裡。」',
  'npc.shin.free': '「免費情報？」他笑了，「那你得先告訴我，錯了誰付帳。」',
  'npc.shin.blindspot': '「交換制的盲點是沒人驗證真偽。假情報就是這樣混進來的。」',
  'npc.shin.fakeMap': '他看見假捷徑地圖，臉色變了：「這條路……我沒驗證過。」',
  'npc.shin.buyout': '「買斷路線，這次是我對了。價格降一成五。」',
  'npc.shin.exposed': '「假捷徑澄清了。這次，交換制比我快。」',
  'npc.shin.caravan': '「商隊護衛與補給需求情報，現在有賣。」',
  'npc.shin.service': '竹海路線情報 600 Col（依時效與誤差浮動）。',

  'npc.aoba.greet': '青葉在劍塚前換清水：「路在竹子那邊，不在腳下。」',
  'npc.aoba.whyNotReturn': '「回去，就是承認我只需要被原諒。」',
  'npc.aoba.story': '「劍塚是我逐出後在竹海沒能救下的採集者。我守的不是墓，是自己的那一劍。」',
  'npc.aoba.slow': '「不急。」',
  'npc.aoba.reconciled': '「師範請我當竹海嚮導。要進迷宮的話，我帶路。」',
  'npc.aoba.graveKnown': '「原來每個月的米……是師父。」他很久沒有說話。',
  'npc.aoba.teachMarks': '他正教採集者辨竹節刻痕：「刻痕朝向町的方向。」',

  'npc.xiaoman.greet': '小滿背著比自己還高的竹簍：「筍還新鮮。」',
  'npc.xiaoman.lost': '小滿縮在廢棄採筍小屋裡，腳扭傷了，還抱著竹簍：「我聽見竹子在說話……」',
  'npc.xiaoman.teach': '「霧裡看不見刻痕，就聞筍衣、摸竹節的凹槽。竹子會指路。」',
  'npc.xiaoman.rescued': '「回家吃飯最重要。」',
  'npc.xiaoman.quiz': '「這根竹子幾歲？你摸摸看節。」',
  'npc.xiaoman.protected': '「筍要留根。我只在輪休開放的地方採。」',
  'npc.xiaoman.sweets': '你給她一塊和菓子，她回贈一根最新鮮的筍。',

  // ---- 傳聞（異聞辨偽：以下皆為誤傳） ----
  'rumor.bossCanon': '誤傳：「第 10 層 Boss 是某原作劍士。」原作未描寫本層守層 Boss，一文字為本計畫原創人形劍士。',
  'rumor.townCanon': '誤傳：「竹取町是原作地名。」竹取町為本計畫原創暫名。',
  'rumor.tamahagane': '誤傳：「玉鋼是超越 Act I 的高階金屬。」玉鋼是鍛鐵階梯內的在地工法名，數值不越階。',
  'rumor.toriiAmbush': '誤傳：「千本鳥居參道有怪物伏擊。」參道無怪物生成，安靜本身就是警告。',
  'rumor.falseShortcut': '町內傳聞：「竹海捷徑」直通演武場。——實地驗證後證實是通往竹甲武者巢穴的死路。',
  'rumor.betaKenpa': '封測式情報：看破只在正面 5 m 內觸發。——正式版 Phase 2 為 8 m，Phase 3 擴大至 10 m，落葉密度即時顯示。',

  // ---- 任務：主線 ----
  'quest.main.title': '靜與鋒（主線戰役）',
  'quest.main.summary': '學會入林三則、穿越無聲的參道，在演武場以耐心擊敗一文字。',
  'quest.main.s0': '與師範宗一郎或茶屋阿千代對話，開啟主線。',
  'quest.main.s1': '第一幕・入林三則：測繪三處導航信標（辨風向、記竹節、莫追聲）。',
  'quest.main.s1.progress': '導航信標 {done}/3',
  'quest.main.s2': '第二幕・參道無聲：穿越竹海迷宮與千本鳥居參道，選擇推進方式。',
  'quest.main.s2a': '紀律推進：依入林三則緩行測繪，抵達演武場。',
  'quest.main.s2b': '強行突破：突破竹甲武者伏擊，抵達演武場。',
  'quest.main.s3': '第三幕・演武場對決：擊敗竹海劍聖・一文字。',
  'quest.main.s4': '第 10 層攻略完成。通往第 11 層的階梯已開啟。',
  'quest.main.choiceDisciplined': '紀律推進（緩行測繪）',
  'quest.main.choiceForced': '強行突破（清怪直進）',
  'quest.main.world.beacons': '三處導航信標亮起，竹海導航輔助解鎖。',
  'quest.main.world.supply': '參道補給點開放。',
  'quest.main.world.stairs': '演武場後方通往上層的階梯開啟，竹葉重新落下。',
  'quest.main.autoCheck': '已學會竹海導航：一項感官檢定自動通過。',

  // ---- 任務：破門弟子 ----
  'quest.disciple.title': '道場破門弟子',
  'quest.disciple.summary': '在師範宗一郎與破門弟子青葉之間傳話，決定這段師徒關係的收尾。',
  'quest.disciple.s0': '在道場與師範對話，或先到聽風崖見青葉。',
  'quest.disciple.s1': '聽師範講述逐出經過。',
  'quest.disciple.s2': '前往聽風崖，聽青葉的故事。',
  'quest.disciple.branch': '選擇：安排兩人在劍塚前見面、替青葉送回木劍，或不傳話只送米。',
  'quest.disciple.s3a': '安排師範與青葉在無名劍塚前見面。',
  'quest.disciple.s3b': '把刻著「不急」的木劍送回道場。',
  'quest.disciple.s3c': '替師範把米送到崖邊，在劍塚前放下清水。',
  'quest.disciple.done': '收劍。沒有人說「原諒」這個詞。',
  'quest.disciple.choiceA': '傳話和解',
  'quest.disciple.choiceB': '尊重訣別（送回木劍）',
  'quest.disciple.choiceC': '維持沉默（送米與清水）',
  'quest.disciple.world.reconciled': '道場掛上「竹海嚮導」新匾，青葉成為町的守護者。',
  'quest.disciple.world.departed': '演武場掛上一把刻著「不急」的木劍，青葉離開竹取町。',
  'quest.disciple.world.graveKnown': '劍塚前多了一碗清水，你成為少數知道送米真相的人。',

  // ---- 任務：失傳刀紋 ----
  'quest.blade.title': '鍛冶師的失傳刀紋',
  'quest.blade.summary': '追查竹鋼刀紋失傳的真相，決定復原、封存或親自試打。',
  'quest.blade.s0': '在鍛冶町與鐵屋源三對話。',
  'quest.blade.s1': '蒐集三條線索：竹海百年老竹、師父舊爐、茶屋傳聞。',
  'quest.blade.s1.progress': '線索 {done}/3',
  'quest.blade.s2': '真相：紋美而脆。決定刀紋工序的去留。',
  'quest.blade.s3a': '與源三以較厚竹皮與二次回火改良工序。',
  'quest.blade.s3b': '把半張拓本交給源三，由他親手燒掉。',
  'quest.blade.s3c': '親自試打（需鍛造熟練度 ≥150、竹鋼錠 ×2、粗鐵礦 ×3）。',
  'quest.blade.done': '爐火邊的話。源三第一次說出師父的名字。',
  'quest.blade.choiceA': '復原並改良',
  'quest.blade.choiceB': '封存真相',
  'quest.blade.choiceC': '生活技解法：親自試打',
  'quest.blade.needLifeSkill': '鍛造熟練度或素材不足，無法親自試打。',
  'quest.blade.world.restored': '鍛冶町開始販售改良竹紋刀，展示架上擺出淡紋新刀。',
  'quest.blade.world.sealed': '拓本在爐中燒成灰，工坊改走無紋實用路線，維護價格下降 10%。',
  'quest.blade.world.learned': '你學會竹鋼工法，工坊旁多了一座試打台。',
  'quest.blade.clue.oldBamboo': '百年老竹的竹節間距與師父刀紋的節距完全吻合。',
  'quest.blade.clue.oldForge': '舊爐夾層藏著半張拓本：「紋美而脆，慎用」。',
  'quest.blade.clue.rumor': '阿千代記得，師父晚年只接農具與菜刀的單。',

  // ---- 任務：茶屋情報 ----
  'quest.tea.title': '茶屋的情報交換',
  'quest.tea.summary': '追查「竹海捷徑」假情報的源頭，在交換與買賣兩套情報倫理之間做決定。',
  'quest.tea.s0': '到茶屋「霧笛」點一杯茶，或在商店街找風見慎。',
  'quest.tea.s1': '與阿千代完成一次情報交換。',
  'quest.tea.s2': '追查假捷徑傳播鏈，到竹海迷宮實地驗證。',
  'quest.tea.branch': '決定假情報的處置方式。',
  'quest.tea.s3a': '透過茶屋交換網絡公開澄清。',
  'quest.tea.s3b': '與風見慎買斷傳播者名單並通知受害者。',
  'quest.tea.s3c': '整理商隊委託，並在公告旁張貼澄清告示。',
  'quest.tea.done': '茶的價格。',
  'quest.tea.choiceShare': '分享一則野外見聞',
  'quest.tea.choiceA': '茶屋公開澄清',
  'quest.tea.choiceB': '明碼標價買斷',
  'quest.tea.choiceC': '商隊委託（第三條路）',
  'quest.tea.world.trust': '茶屋對你開放進階情報交換。',
  'quest.tea.world.exposed': '公告板貼出澄清告示，假捷徑死路被標記，採集者回流近郊。',
  'quest.tea.world.buyout': '風見慎的情報牌更新，價格下降 15%；茶屋冷清了幾天。',
  'quest.tea.world.caravan': '參道補給點提前開放，公告板出現護衛招募與商隊委託。',
  'quest.tea.verified': '你實地驗證：捷徑是通往竹甲武者巢穴的死路。',

  // ---- 任務：採筍童 ----
  'quest.child.title': '竹林走失的採筍童',
  'quest.child.summary': '在濃霧中運用氣味、觸覺與聽覺，找回走失的小滿。',
  'quest.child.s0': '在筍芽村村口公告板接取，或聽阿千代提起後前往筍芽村。',
  'quest.child.s1': '依竹節刻痕與筍衣碎片追蹤小滿。',
  'quest.child.s1.progress': '追蹤線索 {done}/3',
  'quest.child.s2': '在廢棄採筍小屋找到小滿，決定返程方式。',
  'quest.child.s3a': '背負小滿循溪流聲返程，霧中辨路三次。',
  'quest.child.s3a.progress': '霧中辨路 {done}/3',
  'quest.child.s3b': '留在小屋生火，陪小滿等霧散並學習導航。',
  'quest.child.s3c': '調查走失原因，向筍芽村提議筍林保護區。',
  'quest.child.return': '護送小滿回到筍芽村村口。',
  'quest.child.done': '村口的燈。小滿把竹簍遞過去：「筍還新鮮。」',
  'quest.child.choiceA': '背負返程',
  'quest.child.choiceB': '就地等待霧散',
  'quest.child.choiceC': '提議筍林保護區',
  'quest.child.choiceFinish': '直接回村',
  'quest.child.carrySlow': '背負小滿：移動速度下降。',
  'quest.child.world.rescued': '村口公告板的尋人啟事撤下，小祠的燈重新亮起。',
  'quest.child.world.navigation': '竹節路標亮起，竹海迷宮導航輔助永久解鎖。',
  'quest.child.world.protected': '近郊立起筍林保護區告示，採集點產量穩定。',

  // ---- 野外物件 ----
  'obj.forestRules': '入林三則木牌',
  'obj.beaconWind': '導航信標・辨風向',
  'obj.beaconNode': '導航信標・記竹節',
  'obj.beaconSound': '導航信標・莫追聲',
  'obj.swordGrave': '無名劍塚',
  'obj.oldBamboo': '百年老竹',
  'obj.oldForge': '師父的舊爐',
  'obj.falseRoute': '假「竹海捷徑」入口',
  'obj.noticeBoard': '公告板',
  'obj.villageBoard': '筍芽村村口公告板',
  'obj.trailClue': '筍衣碎片',
  'obj.hut': '廢棄採筍小屋',
  'obj.fogCheck': '霧中辨路點',
  'obj.supplyPoint': '參道補給點',
  'obj.stairs': '通往第 11 層的階梯',

  // ---- 怪物 ----
  'monster.hare.name': '竹林野兔',
  'monster.snake.name': '青竹蛇',
  'monster.monkey.name': '竹節猿',
  'monster.mistwalker.name': '霧行者',
  'monster.armored.name': '竹甲武者',
  'monster.puppet.name': '迷宮守衛・竹偶',
  'monster.hare.desc': 'Lv.17 獵物，受驚即逃。',
  'monster.snake.desc': 'Lv.18 伏擊者，夜行溪畔小徑時出沒。',
  'monster.monkey.desc': 'Lv.18 群居，守著採集點。',
  'monster.mistwalker.desc': 'Lv.19 人形怪，靠聲響索敵——莫追聲。',
  'monster.armored.desc': 'Lv.20 菁英，竹甲防斬擊、弱打擊與突刺。',
  'monster.puppet.desc': 'Lv.21 機關造物，守水道機關。',
  'combat.alert.aggro': '{name} 發現了你！',
  'combat.alert.telegraph': '{name} 正在蓄力：{attack}',
  'combat.alert.hit': '{name} 的{attack}命中！-{damage} HP',
  'combat.alert.dodged': '避開了{name}的{attack}！',
  'combat.alert.defeated': '打倒了{name}（+{exp} EXP）',
  'combat.alert.fled': '{name} 逃走了。',
  'combat.alert.quietApproach': '千本鳥居參道異常安靜——這裡沒有怪物。',
  'combat.attack.lunge': '撲咬',
  'combat.attack.bite': '毒牙突襲',
  'combat.attack.slam': '揮棍重擊',
  'combat.attack.sweep': '橫掃',
  'combat.attack.cleave': '竹甲大斬',
  'combat.attack.thrust': '突刺',
  'combat.attack.charge': '衝撞',
  'combat.loot': '掉落：{items}',
  'item.rabbitMeat': '兔肉',
  'item.snakeGall': '蛇膽',
  'item.bamboo': '竹材',
  'item.armorPlate': '竹甲片',
  'item.roughIron': '粗鐵礦',

  // ---- Boss ----
  'boss.name': '竹海劍聖・一文字',
  'boss.short': '一文字',
  'boss.entrance': '一文字背對入口緩慢收刀，轉身、行一禮、按住刀柄。竹葉聲停了一拍——3 秒整隊。',
  'boss.phase1': 'Phase 1・上段・試探',
  'boss.phase2': 'Phase 2・中段・看破',
  'boss.phase3': 'Phase 3・下段・誘敵',
  'boss.stanceShift': '架勢切換：收刀—拔刀的 2 秒，是固定的 Switch 窗口。',
  'boss.skill.ichimonjiSlash': '一文字斬',
  'boss.skill.kesaTriple': '袈裟三連',
  'boss.skill.drawRush': '拔刀突進',
  'boss.skill.leafWhirl': '竹葉旋風',
  'boss.skill.kenpaIai': '看破居合',
  'boss.skill.sandChase': '讀砂追斬',
  'boss.skill.silentStep': '無聲步',
  'boss.skill.midThrust': '中段突刺',
  'boss.skill.lureCounter': '誘敵反斬',
  'boss.skill.ougiFlash': '奧義・竹海一閃',
  'boss.skill.zanshinCombo': '殘心連斬',
  'boss.skill.finalBow': '最後的行禮',
  'boss.telegraph': '一文字蓄力：{skill}',
  'boss.silence': '竹葉聲停了——聽不見聲音的時候，就是最危險的時候。',
  'boss.kenpaWarn': '不要在他正面用長前搖劍技！以佯攻騙出居合。',
  'boss.kenpaCounter': '被看破居合反擊！-{damage} HP',
  'boss.kenpaWhiff': '佯攻成功！看破居合落空，一文字硬直 {sec} 秒。',
  'boss.lureWarn': '露出的背是誘餌——忍住那一刀。',
  'boss.lureTriggered': '誘敵反斬被觸發！',
  'boss.stagger': '一文字硬直！{sec} 秒輸出窗口。',
  'boss.sandRead': '一文字讀出了重複的進攻路線——反擊前搖縮短。',
  'boss.sandReset': '風吹平了白砂，足跡重置。',
  'boss.windChange': '風向轉為{wind}。',
  'boss.bar': '第 {bar} 條血',

  'switch.prompt': 'Switch!',
  'switch.hint': '按 {key} 與夥伴換手連攜',
  'switch.ready': 'Switch 準備完成！',
  'switch.executed': 'Switch! {partner} 接手，連攜 ×{mult}',
  'switch.cooldown': 'Switch 冷卻中（{sec} 秒）',
  'switch.partner': '攻略組夥伴',
  'switch.window': 'Switch 窗口開啟',

  'clear.title': 'CONGRATULATIONS',
  'clear.subtitle': '竹海劍聖・一文字 擊破',
  'clear.floor': '第 10 層攻略完成',
  'clear.time': '戰鬥時間',
  'clear.damage': '造成傷害',
  'clear.switches': 'Switch 次數',
  'clear.feints': '佯攻成功',
  'clear.parries': '精準彈反',
  'clear.lastAttack': 'Last Attack Bonus',
  'clear.laItem': '一文字之鞘（Ichimonji Saya）',
  'clear.rewards': '獎勵',
  'clear.rewardPool': 'EXP 總池 324,000・Col 總池 54,000（依參戰貢獻分配）',
  'clear.drops': '粗鐵礦、竹鋼錠、青竹蛇毒囊、初級結晶碎片、一文字的刀鐔碎片',
  'clear.mainBonus': '主線完成：每位完成者各得 EXP 3,000',
  'clear.continue': '繼續',
  'boss.finalBow': '一文字收刀入鞘，向全隊行禮。竹葉重新落下。',

  // ---- 環境 ----
  'weather.clear_morning_mist': '晨霧晴',
  'weather.overcast_bamboo_shade': '竹蔭陰天',
  'weather.light_rain': '細雨',
  'weather.dense_fog': '濃霧',
  'env.visibility': '能見度 {m} m',
  'env.bambooFog': '竹海霧氣：索敵距離 -30%，竹節刻痕與風向情報更重要。',
  'env.rainSlip': '雨後石板略滑，移動速度下降。',
  'env.denseFog': '濃霧：能見度僅 25 m，聲音索敵的怪物更依賴聽覺。',
  'env.wind.south': '南風',
  'env.wind.north': '北風',
  'env.wind.calm': '無風',
  'env.wind.east': '東風',
  'env.wind.west': '西風',
  'env.windForecast': '風向即將轉變……',
  'env.leafDensity': '落葉密度 {level}',
  'env.safeZone': '安全圈：無法戰鬥，HP 緩慢回復。',
  'env.night': '入夜：溪畔小徑有青竹蛇伏擊。',
  'env.time.morning': '清晨',
  'env.time.day': '白天',
  'env.time.evening': '傍晚',
  'env.time.night': '夜晚',
};

const en = {
  'floor.name': 'Floor 10: Bamboo Sea and the Samurai Town',
  'floor.town': 'Taketori-machi',
  'floor.village': 'Takenoko Village',
  'floor.theme': 'Stillness and Edge',
  'ui.interact': 'Interact',
  'ui.talk': 'Talk to {name}',
  'ui.inspect': 'Inspect',
  'ui.leave': 'Leave',
  'ui.next': 'Continue',
  'ui.accept': 'Accept',
  'ui.decline': 'Not yet',
  'ui.turnIn': 'Turn in',
  'ui.questLog': 'Quest Log',
  'ui.mainQuest': 'Main Quest',
  'ui.sideQuest': 'Side Quest',
  'ui.objective': 'Objective',
  'ui.reward': 'Reward',
  'ui.rewardDetail': '{col} Col · EXP {exp}',
  'ui.language': 'Language',
  'ui.switchLanguage': 'Switch language',
  'ui.hp': 'HP',
  'ui.stamina': 'Stamina',
  'ui.level': 'Lv.{level}',
  'ui.newQuest': 'New quest: {title}',
  'ui.questUpdated': 'Quest updated: {title}',
  'ui.questComplete': 'Quest complete: {title}',
  'ui.worldChanged': 'World changed: {change}',
  'ui.rumor': 'Rumor',
  'ui.locked': 'Locked',
  'ui.guide': 'Bamboo Sea Guide',
  'ui.hireGuide': 'Hire Aoba as your guide',

  'quest.state.available': 'Available',
  'quest.state.active': 'In progress',
  'quest.state.ready_to_turn_in': 'Ready to turn in',
  'quest.state.completed': 'Completed',

  'zone.town': 'Taketori-machi (Safe Zone)',
  'zone.village': 'Takenoko Village (Safe Zone)',
  'zone.stream': 'Streamside Path',
  'zone.outskirts': 'Outer Bamboo Grove',
  'zone.labyrinth': 'Bamboo Sea Labyrinth (Middle Ring)',
  'zone.cliff': 'Windlistening Cliff · Nameless Sword Grave',
  'zone.approach': 'Thousand Torii Approach',
  'zone.labyrinthInner': 'Labyrinth · Bamboo-Node Corridor & Waterworks',
  'zone.arena': 'Training Ground (Boss Room)',
  'zone.dojo': 'Kannazuki Dojo',
  'zone.forge': 'Smiths\' Quarter',
  'zone.teahouse': 'Kiribue Teahouse',

  'npc.soichiro.name': 'Soichiro Kannazuki',
  'npc.soichiro.role': 'Dojo Master',
  'npc.ochiyo.name': 'Ochiyo',
  'npc.ochiyo.role': 'Mistress of the Kiribue Teahouse',
  'npc.genzo.name': 'Genzo Tetsuya',
  'npc.genzo.role': 'Blacksmith',
  'npc.shin.name': 'Shin Kazami',
  'npc.shin.role': 'Information Broker',
  'npc.aoba.name': 'Aoba',
  'npc.aoba.role': 'Expelled Disciple / Bamboo Sea Guide',
  'npc.xiaoman.name': 'Xiaoman',
  'npc.xiaoman.role': 'Bamboo-Shoot Gatherer',

  'npc.soichiro.catch': '"Your sword is too hasty." "Listen to the wind before you draw."',
  'npc.ochiyo.catch': '"What news do you bring today?" "Tea is for sipping, talk is for taking slow."',
  'npc.genzo.catch': '"The pattern is not on paper." "Back into the forge."',
  'npc.shin.catch': '"Information is worth whatever someone pays when it is wrong."',
  'npc.aoba.catch': '"The road is over by the bamboo, not under your feet." "No rush."',
  'npc.xiaoman.catch': '"The shoots are still fresh." "The bamboo is talking. Listen."',

  'npc.soichiro.greet': '"That last strike — what did you see?" Soichiro looks toward the training ground. "Listen to the wind before you draw."',
  'npc.soichiro.swordLore': '"Those who rush to strike hand their own opening to the opponent."',
  'npc.soichiro.askAoba': '"Your sword is too hasty." That is all he says, and he looks east.',
  'npc.soichiro.discipleStory': '"Aoba had the greatest talent, but could not hold back in a spar and hurt a junior. I expelled him not to punish him, but to save him."',
  'npc.soichiro.denyRice': '"Rice? There is no such thing." Yet the tips of his ears turn red.',
  'npc.soichiro.riceKnown': '"The rice arrived. That is enough."',
  'npc.soichiro.reconciled': '"Guiding others through the bamboo sea suits him. A sword should be drawn to protect."',
  'npc.soichiro.departed': 'A wooden sword carved with "No rush" hangs in the training hall. He glances at it, pausing longer than usual.',
  'npc.soichiro.afterBossDisciplined': '"Did you hear the silence?"',
  'npc.soichiro.afterBossForced': '"Coming back alive is not the same as learning."',
  'npc.soichiro.mainOffer': '"The bamboo sea asks only for stillness and edge. Read the Three Forest Rules at the north gate, then learn to sheathe your sword."',

  'npc.ochiyo.greet': 'Ochiyo pours tea. "What news do you bring today?"',
  'npc.ochiyo.noNews': 'You bring no news. She only pours tea and says nothing.',
  'npc.ochiyo.exchange': '"Tell me one thing you know, and I will tell you one thing you do not. Information is not priced here; it circulates."',
  'npc.ochiyo.shortcut': '"Word around town says a \'bamboo sea shortcut\' leads straight to the training ground. Gatherers have already gotten lost and hurt. Do you believe it?"',
  'npc.ochiyo.riceSmile': 'You ask about the rice. She smiles, refills your tea, and says nothing.',
  'npc.ochiyo.riceKnown': '"I have known about the rice all along. There is a steep trail on the east side of the bamboo sea — let me tell you."',
  'npc.ochiyo.trust': '"You took responsibility for what you learned. Advanced exchanges at the teahouse are open to you."',
  'npc.ochiyo.buyout': '"Perhaps it is for the best. Tea is for sipping slowly." Her tone is cooler than usual.',
  'npc.ochiyo.exposed': '"The correction is posted, and the gatherers are back on the proper road. That information was worth it."',
  'npc.ochiyo.caravan': '"The caravan is recruiting guards. Anyone interested can ask me here."',
  'npc.ochiyo.closing': '"The price of information was never Col. It is how far you are willing to take responsibility for it."',
  'npc.ochiyo.childMissing': '"Xiaoman from Takenoko Village is missing. Her mother waited by the village shrine all night."',
  'npc.ochiyo.genzoRumor': '"In his later years Genzo\'s master only took orders for farm tools and kitchen knives. He stopped forging weapons."',

  'npc.genzo.greet': 'Genzo stares into the forge, hammer never stopping. "Seventh blade reforged this month. No pattern."',
  'npc.genzo.craft': '"Charcoal carburizing, folding, stream quenching — I know the first three. Only the blade pattern..."',
  'npc.genzo.pattern': '"The pattern is not on paper." He looks toward the bamboo sea.',
  'npc.genzo.restored': '"The improved bamboo-pattern blade is done. The grain is fainter, but it will not break."',
  'npc.genzo.sealed': '"No pattern, but durable. Maintenance is a tenth cheaper. That is enough."',
  'npc.genzo.learned': '"Fellow smith." He looks up at you for the first time. "Let us talk about the bamboo-steel recipe."',
  'npc.genzo.service': 'Bamboo-steel weapon maintenance from 200 Col. Farm tools for crafters come first.',

  'npc.shin.greet': 'Shin Kazami checks the wind first. "Bamboo sea route intel, 600 Col. Clearly priced — the margin of error is in the price."',
  'npc.shin.free': '"Free information?" He smiles. "Then tell me who pays when it is wrong."',
  'npc.shin.blindspot': '"The blind spot of bartering is that nobody verifies anything. That is how false intel slips in."',
  'npc.shin.fakeMap': 'He sees the fake shortcut map and his face changes. "This road... I never verified it."',
  'npc.shin.buyout': '"Buying out the route — I was right this time. Prices down fifteen percent."',
  'npc.shin.exposed': '"The fake shortcut is exposed. This time, bartering was faster than me."',
  'npc.shin.caravan': '"Caravan guard and supply demand intel is now for sale."',
  'npc.shin.service': 'Bamboo sea route intel: 600 Col (varies by freshness and margin of error).',

  'npc.aoba.greet': 'Aoba changes the water at the sword grave. "The road is over by the bamboo, not under your feet."',
  'npc.aoba.whyNotReturn': '"Going back would mean admitting all I need is forgiveness."',
  'npc.aoba.story': '"The grave belongs to a gatherer I failed to save after my expulsion. I am not guarding a grave. I am guarding my own sword."',
  'npc.aoba.slow': '"No rush."',
  'npc.aoba.reconciled': '"The master asked me to be the bamboo sea guide. If you are heading into the labyrinth, I will lead."',
  'npc.aoba.graveKnown': '"So the rice every month... was from my master." He is silent for a long time.',
  'npc.aoba.teachMarks': 'He is teaching gatherers to read the marks on bamboo nodes. "The marks face toward town."',

  'npc.xiaoman.greet': 'Xiaoman carries a basket taller than herself. "The shoots are still fresh."',
  'npc.xiaoman.lost': 'Xiaoman huddles in an abandoned gathering hut, ankle twisted, clutching her basket. "I heard the bamboo talking..."',
  'npc.xiaoman.teach': '"When fog hides the marks, smell the shoot husks and feel the grooves in the nodes. The bamboo shows the way."',
  'npc.xiaoman.rescued': '"Getting home for dinner matters most."',
  'npc.xiaoman.quiz': '"How old is this bamboo? Feel its nodes."',
  'npc.xiaoman.protected': '"Leave the roots. I only gather where the rotation allows."',
  'npc.xiaoman.sweets': 'You give her a sweet, and she gives you the freshest shoot in return.',

  'rumor.bossCanon': 'False rumor: "The Floor 10 boss is a canon swordsman." The source work never described this floor\'s boss; Ichimonji is an original human swordsman.',
  'rumor.townCanon': 'False rumor: "Taketori-machi is a canon place name." It is an original working name of this project.',
  'rumor.tamahagane': 'False rumor: "Tamahagane is a high-tier metal beyond Act I." Here it is a local forging method within the wrought-iron tier.',
  'rumor.toriiAmbush': 'False rumor: "Monsters ambush travelers on the Thousand Torii Approach." No monsters spawn there; the silence itself is the warning.',
  'rumor.falseShortcut': 'Town rumor: the "bamboo sea shortcut" leads straight to the training ground. — Field verification proves it is a dead end into a bamboo-armored warrior nest.',
  'rumor.betaKenpa': 'Beta-style intel: Insight only triggers within 5 m in front. — In the release, Phase 2 reaches 8 m and Phase 3 extends to 10 m, shown live by leaf density.',

  'quest.main.title': 'Stillness and Edge (Main Campaign)',
  'quest.main.summary': 'Learn the Three Forest Rules, cross the silent approach, and defeat Ichimonji with patience.',
  'quest.main.s0': 'Talk to Master Soichiro or Ochiyo at the teahouse to begin the main quest.',
  'quest.main.s1': 'Act I · Three Forest Rules: survey the three navigation beacons (read the wind, remember the nodes, do not chase sounds).',
  'quest.main.s1.progress': 'Navigation beacons {done}/3',
  'quest.main.s2': 'Act II · Silent Approach: cross the bamboo labyrinth and the Thousand Torii Approach; choose how to advance.',
  'quest.main.s2a': 'Disciplined advance: survey slowly by the Three Rules and reach the training ground.',
  'quest.main.s2b': 'Forced breakthrough: break through the bamboo-armored ambush and reach the training ground.',
  'quest.main.s3': 'Act III · Duel at the Training Ground: defeat Ichimonji, Sword Saint of the Bamboo Sea.',
  'quest.main.s4': 'Floor 10 cleared. The stairs to Floor 11 are open.',
  'quest.main.choiceDisciplined': 'Disciplined advance (slow survey)',
  'quest.main.choiceForced': 'Forced breakthrough (fight straight through)',
  'quest.main.world.beacons': 'The three navigation beacons light up; bamboo sea navigation aid unlocked.',
  'quest.main.world.supply': 'The approach supply point is open.',
  'quest.main.world.stairs': 'The stairs to the next floor open behind the training ground, and the bamboo leaves fall again.',
  'quest.main.autoCheck': 'Bamboo navigation learned: one sensory check passes automatically.',

  'quest.disciple.title': 'The Expelled Disciple',
  'quest.disciple.summary': 'Carry words between Master Soichiro and the expelled disciple Aoba, and decide how their bond ends.',
  'quest.disciple.s0': 'Talk to the master at the dojo, or meet Aoba at Windlistening Cliff first.',
  'quest.disciple.s1': 'Hear the master\'s account of the expulsion.',
  'quest.disciple.s2': 'Go to Windlistening Cliff and hear Aoba\'s story.',
  'quest.disciple.branch': 'Choose: arrange a meeting at the sword grave, return Aoba\'s wooden sword, or say nothing and deliver the rice.',
  'quest.disciple.s3a': 'Arrange for the master and Aoba to meet at the nameless sword grave.',
  'quest.disciple.s3b': 'Return the wooden sword carved "No rush" to the dojo.',
  'quest.disciple.s3c': 'Deliver the master\'s rice to the cliff and set fresh water at the grave.',
  'quest.disciple.done': 'Sheathing the sword. No one says the word "forgiveness."',
  'quest.disciple.choiceA': 'Carry words and reconcile',
  'quest.disciple.choiceB': 'Respect the farewell (return the sword)',
  'quest.disciple.choiceC': 'Keep the silence (rice and water)',
  'quest.disciple.world.reconciled': 'A new "Bamboo Sea Guide" plaque hangs at the dojo; Aoba becomes a guardian of the town.',
  'quest.disciple.world.departed': 'A wooden sword carved "No rush" hangs in the training hall; Aoba leaves Taketori-machi.',
  'quest.disciple.world.graveKnown': 'A fresh bowl of water stands at the sword grave; you are one of the few who know the truth about the rice.',

  'quest.blade.title': 'The Lost Blade Pattern',
  'quest.blade.summary': 'Uncover why the bamboo-steel blade pattern was lost, and decide whether to restore, seal, or reforge it yourself.',
  'quest.blade.s0': 'Talk to Genzo Tetsuya in the Smiths\' Quarter.',
  'quest.blade.s1': 'Gather three clues: the century-old bamboo, the master\'s old forge, and teahouse rumor.',
  'quest.blade.s1.progress': 'Clues {done}/3',
  'quest.blade.s2': 'The truth: beautiful, but brittle. Decide the fate of the pattern.',
  'quest.blade.s3a': 'Improve the process with Genzo using thicker bamboo sheath and a second temper.',
  'quest.blade.s3b': 'Give the half rubbing to Genzo so he can burn it himself.',
  'quest.blade.s3c': 'Forge it yourself (requires Smithing proficiency ≥150, Bamboo Steel Ingot ×2, Rough Iron Ore ×3).',
  'quest.blade.done': 'Words by the forge. Genzo speaks his master\'s name for the first time.',
  'quest.blade.choiceA': 'Restore and improve',
  'quest.blade.choiceB': 'Seal the truth',
  'quest.blade.choiceC': 'Life-skill solution: forge it yourself',
  'quest.blade.needLifeSkill': 'Not enough smithing proficiency or materials to forge it yourself.',
  'quest.blade.world.restored': 'The Smiths\' Quarter begins selling improved bamboo-pattern blades; a faintly grained blade is displayed.',
  'quest.blade.world.sealed': 'The rubbing burns to ash in the forge; the workshop turns to plain, practical blades and maintenance drops 10%.',
  'quest.blade.world.learned': 'You learned the bamboo-steel method; a trial anvil appears beside the workshop.',
  'quest.blade.clue.oldBamboo': 'The node spacing of the century-old bamboo matches the spacing of the master\'s blade pattern exactly.',
  'quest.blade.clue.oldForge': 'Half a rubbing is hidden in the old forge wall: "Beautiful, but brittle. Use with care."',
  'quest.blade.clue.rumor': 'Ochiyo remembers the master only took orders for farm tools and kitchen knives in his later years.',

  'quest.tea.title': 'Teahouse Information Exchange',
  'quest.tea.summary': 'Trace the source of the false "bamboo sea shortcut" and choose between bartered and priced information.',
  'quest.tea.s0': 'Order tea at the Kiribue Teahouse, or find Shin Kazami on the shopping street.',
  'quest.tea.s1': 'Complete one information exchange with Ochiyo.',
  'quest.tea.s2': 'Trace the false shortcut and verify it in the bamboo labyrinth.',
  'quest.tea.branch': 'Decide how to deal with the false information.',
  'quest.tea.s3a': 'Publish the correction through the teahouse exchange network.',
  'quest.tea.s3b': 'Buy out the list of spreaders with Shin and notify the victims.',
  'quest.tea.s3c': 'Draft a caravan commission and post the correction beside it.',
  'quest.tea.done': 'The price of tea.',
  'quest.tea.choiceShare': 'Share a field observation',
  'quest.tea.choiceA': 'Teahouse public correction',
  'quest.tea.choiceB': 'Buyout at a set price',
  'quest.tea.choiceC': 'Caravan commission (a third way)',
  'quest.tea.world.trust': 'The teahouse opens advanced information exchanges to you.',
  'quest.tea.world.exposed': 'A correction is posted on the notice board, the dead-end shortcut is marked, and gatherers return to the outskirts.',
  'quest.tea.world.buyout': 'Shin updates his intel board and cuts prices 15%; the teahouse is quiet for a few days.',
  'quest.tea.world.caravan': 'The approach supply point opens early; guard recruitment and caravan commissions appear on the board.',
  'quest.tea.verified': 'You verified it yourself: the shortcut is a dead end into a bamboo-armored warrior nest.',

  'quest.child.title': 'The Lost Bamboo-Shoot Child',
  'quest.child.summary': 'Use smell, touch, and hearing in the dense fog to find the missing Xiaoman.',
  'quest.child.s0': 'Accept at the Takenoko Village notice board, or hear of it from Ochiyo and go to the village.',
  'quest.child.s1': 'Track Xiaoman by bamboo-node marks and shoot husks.',
  'quest.child.s1.progress': 'Tracking clues {done}/3',
  'quest.child.s2': 'Find Xiaoman in the abandoned gathering hut and choose how to return.',
  'quest.child.s3a': 'Carry Xiaoman back by the sound of the stream; find the way in the fog three times.',
  'quest.child.s3a.progress': 'Fog navigation {done}/3',
  'quest.child.s3b': 'Stay, light a fire, and wait out the fog while Xiaoman teaches you navigation.',
  'quest.child.s3c': 'Investigate why she got lost and propose a protected shoot grove to the village.',
  'quest.child.return': 'Escort Xiaoman back to the village entrance.',
  'quest.child.done': 'The lamp at the village gate. Xiaoman holds out her basket: "The shoots are still fresh."',
  'quest.child.choiceA': 'Carry her back',
  'quest.child.choiceB': 'Wait for the fog to lift',
  'quest.child.choiceC': 'Propose a protected shoot grove',
  'quest.child.choiceFinish': 'Return to the village',
  'quest.child.carrySlow': 'Carrying Xiaoman: movement speed reduced.',
  'quest.child.world.rescued': 'The missing-person notices come down from the village board, and the shrine lamp is lit again.',
  'quest.child.world.navigation': 'Bamboo-node trail markers light up; the labyrinth navigation aid is permanently unlocked.',
  'quest.child.world.protected': 'A shoot-grove protection sign stands in the outskirts; gathering yields stabilize.',

  'obj.forestRules': 'Three Forest Rules sign',
  'obj.beaconWind': 'Navigation beacon · Read the wind',
  'obj.beaconNode': 'Navigation beacon · Remember the nodes',
  'obj.beaconSound': 'Navigation beacon · Do not chase sounds',
  'obj.swordGrave': 'Nameless sword grave',
  'obj.oldBamboo': 'Century-old bamboo',
  'obj.oldForge': 'The master\'s old forge',
  'obj.falseRoute': 'False "bamboo sea shortcut" entrance',
  'obj.noticeBoard': 'Notice board',
  'obj.villageBoard': 'Takenoko Village notice board',
  'obj.trailClue': 'Shoot husk',
  'obj.hut': 'Abandoned gathering hut',
  'obj.fogCheck': 'Fog navigation point',
  'obj.supplyPoint': 'Approach supply point',
  'obj.stairs': 'Stairs to Floor 11',

  'monster.hare.name': 'Bamboo Hare',
  'monster.snake.name': 'Green Bamboo Snake',
  'monster.monkey.name': 'Bamboo-Node Monkey',
  'monster.mistwalker.name': 'Mist Walker',
  'monster.armored.name': 'Bamboo-Armored Warrior',
  'monster.puppet.name': 'Labyrinth Guardian · Bamboo Puppet',
  'monster.hare.desc': 'Lv.17 prey; flees when startled.',
  'monster.snake.desc': 'Lv.18 ambusher on the streamside path at night.',
  'monster.monkey.desc': 'Lv.18 pack creature guarding gathering spots.',
  'monster.mistwalker.desc': 'Lv.19 humanoid that hunts by sound — do not chase sounds.',
  'monster.armored.desc': 'Lv.20 elite; bamboo armor resists slashes, weak to blunt and piercing hits.',
  'monster.puppet.desc': 'Lv.21 mechanical construct guarding the waterworks.',
  'combat.alert.aggro': '{name} spotted you!',
  'combat.alert.telegraph': '{name} is winding up: {attack}',
  'combat.alert.hit': '{name}\'s {attack} hit! -{damage} HP',
  'combat.alert.dodged': 'Dodged {name}\'s {attack}!',
  'combat.alert.defeated': 'Defeated {name} (+{exp} EXP)',
  'combat.alert.fled': '{name} fled.',
  'combat.alert.quietApproach': 'The Thousand Torii Approach is strangely quiet — no monsters here.',
  'combat.attack.lunge': 'lunge',
  'combat.attack.bite': 'venomous strike',
  'combat.attack.slam': 'club slam',
  'combat.attack.sweep': 'sweep',
  'combat.attack.cleave': 'armored cleave',
  'combat.attack.thrust': 'thrust',
  'combat.attack.charge': 'charge',
  'combat.loot': 'Loot: {items}',
  'item.rabbitMeat': 'Rabbit Meat',
  'item.snakeGall': 'Snake Gall',
  'item.bamboo': 'Bamboo',
  'item.armorPlate': 'Bamboo Armor Plate',
  'item.roughIron': 'Rough Iron Ore',

  'boss.name': 'Ichimonji, Sword Saint of the Bamboo Sea',
  'boss.short': 'Ichimonji',
  'boss.entrance': 'Ichimonji stands with his back to the entrance, slowly sheathing his blade. He turns, bows, and grips the hilt. The bamboo leaves pause for a beat — 3 seconds to form up.',
  'boss.phase1': 'Phase 1 · High Stance · Probing',
  'boss.phase2': 'Phase 2 · Middle Stance · Insight',
  'boss.phase3': 'Phase 3 · Low Stance · Luring',
  'boss.stanceShift': 'Stance change: the 2-second sheath-and-draw is a fixed Switch window.',
  'boss.skill.ichimonjiSlash': 'Ichimonji Slash',
  'boss.skill.kesaTriple': 'Triple Kesa Cut',
  'boss.skill.drawRush': 'Draw-and-Rush',
  'boss.skill.leafWhirl': 'Bamboo Leaf Whirlwind',
  'boss.skill.kenpaIai': 'Insight Iai Counter',
  'boss.skill.sandChase': 'Sand-Reading Pursuit',
  'boss.skill.silentStep': 'Silent Step',
  'boss.skill.midThrust': 'Middle Thrust',
  'boss.skill.lureCounter': 'Luring Counter',
  'boss.skill.ougiFlash': 'Secret Art · Bamboo Sea Flash',
  'boss.skill.zanshinCombo': 'Zanshin Chain',
  'boss.skill.finalBow': 'The Final Bow',
  'boss.telegraph': 'Ichimonji winds up: {skill}',
  'boss.silence': 'The bamboo leaves fall silent — when you cannot hear, the danger is greatest.',
  'boss.kenpaWarn': 'Do not use long-windup sword skills in front of him! Feint to draw out the iai.',
  'boss.kenpaCounter': 'Countered by Insight Iai! -{damage} HP',
  'boss.kenpaWhiff': 'Feint succeeded! The iai whiffs and Ichimonji is staggered for {sec}s.',
  'boss.lureWarn': 'The exposed back is bait — hold that strike.',
  'boss.lureTriggered': 'Luring Counter triggered!',
  'boss.stagger': 'Ichimonji is staggered! {sec}s damage window.',
  'boss.sandRead': 'Ichimonji read your repeated approach — his counter windup shortens.',
  'boss.sandReset': 'The wind smooths the white sand; footprints reset.',
  'boss.windChange': 'The wind turns {wind}.',
  'boss.bar': 'HP bar {bar}',

  'switch.prompt': 'Switch!',
  'switch.hint': 'Press {key} to tag in your partner',
  'switch.ready': 'Switch ready!',
  'switch.executed': 'Switch! {partner} takes over, combo ×{mult}',
  'switch.cooldown': 'Switch cooling down ({sec}s)',
  'switch.partner': 'Assault Team Partner',
  'switch.window': 'Switch window open',

  'clear.title': 'CONGRATULATIONS',
  'clear.subtitle': 'Ichimonji, Sword Saint of the Bamboo Sea defeated',
  'clear.floor': 'Floor 10 cleared',
  'clear.time': 'Battle time',
  'clear.damage': 'Damage dealt',
  'clear.switches': 'Switches',
  'clear.feints': 'Successful feints',
  'clear.parries': 'Just parries',
  'clear.lastAttack': 'Last Attack Bonus',
  'clear.laItem': 'Ichimonji Saya',
  'clear.rewards': 'Rewards',
  'clear.rewardPool': 'EXP pool 324,000 · Col pool 54,000 (shared by contribution)',
  'clear.drops': 'Rough Iron Ore, Bamboo Steel Ingot, Green Bamboo Snake Venom Sac, Lesser Crystal Shard, Ichimonji Guard Fragment',
  'clear.mainBonus': 'Main quest: EXP 3,000 for each player who completes it',
  'clear.continue': 'Continue',
  'boss.finalBow': 'Ichimonji sheathes his blade and bows to the party. The bamboo leaves fall again.',

  'weather.clear_morning_mist': 'Clear Morning Mist',
  'weather.overcast_bamboo_shade': 'Overcast Bamboo Shade',
  'weather.light_rain': 'Light Rain',
  'weather.dense_fog': 'Dense Fog',
  'env.visibility': 'Visibility {m} m',
  'env.bambooFog': 'Bamboo sea fog: detection range -30%; node marks and wind cues matter more.',
  'env.rainSlip': 'Wet stone is slippery; movement speed reduced.',
  'env.denseFog': 'Dense fog: visibility only 25 m; sound-hunting monsters rely more on hearing.',
  'env.wind.south': 'south',
  'env.wind.north': 'north',
  'env.wind.calm': 'calm',
  'env.wind.east': 'east',
  'env.wind.west': 'west',
  'env.windForecast': 'The wind is about to shift...',
  'env.leafDensity': 'Leaf density {level}',
  'env.safeZone': 'Safe zone: no combat; HP slowly recovers.',
  'env.night': 'Night: green bamboo snakes ambush the streamside path.',
  'env.time.morning': 'Morning',
  'env.time.day': 'Day',
  'env.time.evening': 'Evening',
  'env.time.night': 'Night',
};

export const dictionaries = Object.freeze({ 'zh-TW': Object.freeze(zh), en: Object.freeze(en) });

const ALIASES = {
  zh: 'zh-TW', 'zh-tw': 'zh-TW', 'zh-hant': 'zh-TW', 'zh-hk': 'zh-TW', tw: 'zh-TW',
  'zh-cn': 'zh-TW', 'zh-hans': 'zh-TW',
  en: 'en', 'en-us': 'en', 'en-gb': 'en',
};

export function normalizeLocale(lang) {
  if (!lang) return null;
  const k = String(lang).trim();
  if (LOCALES.includes(k)) return k;
  return ALIASES[k.toLowerCase()] || null;
}

function detectLocale() {
  try {
    const g = globalThis;
    const q = g.location?.search ? new URLSearchParams(g.location.search) : null;
    const fromQuery = normalizeLocale(q?.get('lang'));
    if (fromQuery) return fromQuery;
    const stored = normalizeLocale(g.localStorage?.getItem?.('floor010-locale'));
    if (stored) return stored;
    const nav = normalizeLocale(g.navigator?.language);
    if (nav) return nav;
  } catch (err) { console.error('[floor10 i18n] locale detect failed', err); }
  return DEFAULT_LOCALE;
}

let current = DEFAULT_LOCALE;
let detected = false;
const listeners = new Set();
const missing = new Set();

export function getLocale() {
  if (!detected) { detected = true; current = detectLocale(); }
  return current;
}

export function setLocale(lang) {
  const next = normalizeLocale(lang);
  detected = true;
  if (!next || next === current) return current;
  const prev = current;
  current = next;
  try { globalThis.localStorage?.setItem?.('floor010-locale', next); } catch (err) { console.error('[floor10 i18n] locale persist failed', err); }
  for (const cb of [...listeners]) { try { cb(next, prev); } catch (e) { console.warn('[floor10 i18n] listener failed', e); } }
  return current;
}

export function toggleLocale() {
  return setLocale(getLocale() === 'zh-TW' ? 'en' : 'zh-TW');
}

export function onLocaleChange(cb) {
  if (typeof cb !== 'function') return () => {};
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function interpolate(str, params) {
  if (!params) return str;
  return str.replace(/\{(\w+)\}/g, (m, k) => (params[k] !== undefined && params[k] !== null ? String(params[k]) : m));
}

/** Translate a key. Falls back to zh-TW, then to the key itself. */
export function t(key, params) {
  const loc = getLocale();
  let s = dictionaries[loc]?.[key];
  if (s === undefined) s = dictionaries[DEFAULT_LOCALE][key];
  if (s === undefined) {
    if (!missing.has(key)) { missing.add(key); }
    return interpolate(String(key), params);
  }
  return interpolate(s, params);
}

/** Pick a localized field from a record like { zh: '...', en: '...' } or { 'zh-TW': ... }. */
export function pick(record) {
  if (record == null) return '';
  if (typeof record === 'string') return record;
  const loc = getLocale();
  return record[loc] ?? record[loc === 'en' ? 'en' : 'zh'] ?? record['zh-TW'] ?? record.zh ?? '';
}

export function hasKey(key) {
  return Object.prototype.hasOwnProperty.call(zh, key);
}

export function missingKeys() {
  return [...missing];
}

/** Keys present in one dictionary but not the other (should be empty). */
export function diffKeys() {
  const a = Object.keys(zh), b = new Set(Object.keys(en));
  const zs = new Set(a);
  return { missingInEn: a.filter(k => !b.has(k)), missingInZh: [...b].filter(k => !zs.has(k)) };
}

export const i18n = {
  LOCALES, DEFAULT_LOCALE, dictionaries,
  getLocale, setLocale, toggleLocale, onLocaleChange, t, pick, hasKey, missingKeys, diffKeys, normalizeLocale,
};

export default i18n;
