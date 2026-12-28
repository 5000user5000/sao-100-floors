// SAO 100 Floors — Floor 003 demo strings (zh / en). MIT.
// TECH_STACK_AND_ENGINE_MANUAL §8.4：UI 字串、物品名、技能名與樓層名提供雙語鍵值。
const S = {
  'floor.title': ['第 3 層・迷霧森林與巨樹之城茲姆福特', 'Floor 3 — The Forest of Wavering Mists & Zumfut'],
  'floor.sub': ['FLOOR 003 // ZUMFUT', 'FLOOR 003 // ZUMFUT'],
  'name.spider': ['灌木蜘蛛', 'Thicket Spider'], 'name.dark': ['黑暗精靈騎士', 'Dark Elven Knight'], 'name.forest': ['森林精靈聖騎士', 'Forest Elven Hallowed Knight'],
  'name.boss': ['邪惡樹人・涅里烏斯', 'Nerius the Evil Treant'], 'name.you': ['你', 'You'], 'name.ally': ['夥伴', 'Ally'],
  'hud.potion': ['藥水', 'Potion'], 'hud.heal': ['回復水晶', 'Heal'], 'hud.anti': ['解毒結晶', 'Antidote'], 'hud.poison': ['中毒 {s}s', 'Poisoned {s}s'], 'hud.target': ['仇恨目標：{t}', 'Aggro: {t}'],
  'btn.toTp': ['第三人稱', '3rd person'], 'btn.toFp': ['第一人稱', '1st person'], 'p.viewFp': ['第一人稱視角', 'First-person view'], 'p.viewTp': ['第三人稱視角', 'Third-person view'],
  'w.sword': ['新手單手直劍', 'One-Handed Straight Sword'], 'w.rapier': ['精鋼細劍', 'Tempered Steel Rapier'], 'w.curved': ['單手曲刀', 'One-Handed Curved Sabre'],
  'sk.sword': ['VERTICAL SQUARE · 垂直四方斬', 'VERTICAL SQUARE'], 'sk.rapier': ['LINEAR FLURRY · 線性連刺', 'LINEAR FLURRY'], 'sk.curved': ['REAVER ARC · 奪命弧斬', 'REAVER ARC'],
  'src.glb': ['劍身：第一層 GLB', 'Blade: floor-001 GLB'], 'src.proc': ['劍身：程序生成', 'Blade: procedural'], 'p.weapon': ['武器：{w}', 'Weapon: {w}'],
  'btn.pause': ['選單', 'Menu'], 'btn.soundOn': ['音效 開', 'Sound on'], 'btn.soundOff': ['音效 關', 'Sound off'], 'btn.lang': ['EN', '中文'],
  'pad.atk': ['攻擊<small>長按＝劍技</small>', 'Attack<small>hold = skill</small>'], 'pad.skill': ['劍技', 'Skill'], 'pad.dodge': ['閃避', 'Dodge'], 'pad.parry': ['彈反', 'Parry'], 'pad.switch': ['Switch', 'Switch'], 'pad.crys': ['回復', 'Heal'], 'pad.wpn': ['換武', 'Weapon'], 'pad.pot': ['藥水', 'Potion'], 'pad.anti': ['解毒', 'Cure'], 'pad.lock': ['鎖定', 'Lock'],
  'intro.title': ['FLOOR 003｜迷霧森林', 'FLOOR 003 | Forest of Wavering Mists'],
  'intro.lead': ['依 floors/floor-003 規格製作的 3D 闖關 Demo。原作只取已確立的骨架，戰鬥數值與演出為本計畫原創；主角為原創劍士。', 'A 3D stage demo built from the floors/floor-003 spec. Only established canon is used; combat values and staging are original, and the hero is an original swordsman.'],
  'intro.goals': ['四段目標', 'Four stages'],
  'intro.g1': ['<b>霧中鈴聲</b>：找樹城的製圖師歐文領三只指標鈴，掛進迷霧森林。戰鬥會把霧攪散，20 秒後霧會回流。', '<b>Bells in the Mist</b>: get three marker bells from Owen the cartographer and hang them in the forest. Fighting stirs the mist; it flows back after 20 s.'],
  'intro.g2': ['<b>兩名騎士</b>：找到霧中交戰的兩名精靈騎士並選邊——<b>選定後不可更換</b>——再和他並肩作戰。', '<b>Two Knights</b>: find two dueling elf knights and pick a side — <b>permanently</b> — then fight beside your knight.'],
  'intro.g3': ['<b>山間隘口</b>：叫醒擋路的野外 Boss 怠惰樹人，在小村代塞爾整補。', '<b>The Mountain Pass</b>: wake the field boss blocking the way, then resupply in the village of Dessel.'],
  'intro.g4': ['<b>枯根之廳</b>：擊敗守層 Boss 邪惡樹人・涅里烏斯（4 條血）。正式版的牠會用毒霧。', '<b>Hall of Withered Roots</b>: defeat the floor boss Nerius (4 HP bars). The release version uses poison mist.'],
  'intro.side': ['樹城裡還有兩件支線：《公會的證明》（女王蜘蛛巢穴）與《拉繩人的最後一趟》（升降籃）。', 'Two side quests start in town: “Proof of a Guild” (the queen spider’s nest) and “The Rope-Puller’s Last Haul” (the lift).'],
  'intro.mode': ['死亡模式', 'Death mode'],
  'intro.explorer': ['探索模式<br><small>倒下後在轉移門廣場復活，扣 10% Col</small>', 'Explorer<br><small>Respawn at the Teleport Gate plaza, lose 10% Col</small>'],
  'intro.ironman': ['硬核死亡遊戲<br><small>一命通關，倒下即永久封存存檔</small>', 'Aincrad Ironman<br><small>One life — death seals the save forever</small>'],
  'intro.keys': ['操作', 'Controls'],
  'intro.keylist': ['<b>移動</b><span>WASD／方向鍵・左搖桿・手機左半邊拖曳</span><b>視角</b><span>滑鼠拖曳・右搖桿・手機右半邊拖曳；V 切換第一／第三人稱</span><b>連斬</b><span>左鍵（長按蓄力放開＝劍技）</span><b>劍技</b><span>E：目前武器的劍技，出招後硬直</span><b>互動</b><span>E：靠近人物、路石、升降籃時（畫面下方會出現提示條，手機直接點）</span><b>技能快捷欄</b><span>1 水平斬・2 斜斬・3 垂直斬（與第一層共用，可在選單「技能」改鍵）</span><b>彈反</b><span>右鍵：抓準時機彈開攻擊</span><b>翻滾</b><span>Space（有無敵幀、耗體力）</span><b>Switch</b><span>Q：與夥伴換手</span><b>結晶</b><span>F 回復結晶（×3，回 38%）・T 解毒結晶</span><b>鎖敵</b><span>Tab（巨型 Boss 會自動拉遠鏡頭）</span><b>選單</b><span>M 選單・I 裝備（換武器）・K 技能・J 日誌・Esc 關閉</span>',
    '<b>Move</b><span>WASD / arrows · left stick · drag left half on touch</span><b>Camera</b><span>Mouse drag · right stick · drag right half; V toggles 1st/3rd person</span><b>Combo</b><span>Left click (hold and release = sword skill)</span><b>Skill</b><span>E: your weapon’s sword skill, then post-motion delay</span><b>Interact</b><span>E near people, waystones or the lift (a prompt appears; tap it on touch)</span><b>Skill slots</b><span>1 Horizontal · 2 Slant · 3 Vertical (shared with Floor 1; rebind under Skills)</span><b>Parry</b><span>Right click with good timing</span><b>Dodge</b><span>Space (i-frames, stamina)</span><b>Switch</b><span>Q: swap with your ally</span><b>Crystals</b><span>F healing crystal (×3, 38%) · T antidote</span><b>Lock-on</b><span>Tab (camera pulls back for giant bosses)</span><b>Menu</b><span>M menu · I equipment (weapons) · K skills · J journal · Esc close</span>'],
  'ks.move': ['移動', 'Move'], 'ks.atk': ['連斬', 'Combo'], 'ks.skill': ['劍技／互動', 'Skill / interact'], 'ks.slots': ['技能快捷欄', 'Skill slots'], 'ks.parry': ['彈反', 'Parry'], 'ks.dodge': ['翻滾', 'Dodge'], 'ks.heal': ['回復結晶', 'Heal'], 'ks.anti': ['解毒結晶', 'Antidote'], 'ks.lock': ['鎖敵', 'Lock-on'], 'ks.menu': ['選單', 'Menu'],
  'ta.switch': ['換手', 'Switch'], 'ta.heal': ['回復', 'Heal'], 'ta.lock': ['鎖定', 'Lock'], 'ta.anti': ['解毒', 'Cure'], 'ta.dodge': ['翻滾', 'Dodge'], 'ta.parry': ['彈反', 'Parry'], 'ta.skill': ['劍技', 'Skill'], 'ta.atk': ['連斬', 'Combo'],
  'ph.1': ['PHASE I · 枝臂根刺', 'PHASE I · BRANCH & ROOT'], 'ph.2': ['PHASE II · 腐葉毒霧', 'PHASE II · ROT MIST'], 'ph.3': ['PHASE III · 枯萎狂暴', 'PHASE III · WITHERING RAGE'],
  'phq.1': ['PHASE I · 蛛絲毒牙', 'PHASE I · WEB & FANG'], 'phq.2': ['PHASE II · 卵囊孵化', 'PHASE II · THE BROOD'], 'phq.3': ['PHASE III · 女王之怒', 'PHASE III · QUEEN’S WRATH'],
  'pht.1': ['PHASE I · 慢半拍', 'PHASE I · HALF ASLEEP'], 'pht.2': ['PHASE II · 起床氣', 'PHASE II · WOKEN GRUMPY'], 'pht.3': ['PHASE II · 起床氣', 'PHASE II · WOKEN GRUMPY'],
  'name.queen': ['女王蜘蛛', 'Nephila Regina'], 'name.treent': ['怠惰樹人', 'The Indolent Treent'],
  'intro.start': ['開始潛行 ▸', 'Link start ▸'], 'intro.continue': ['繼續存檔（第 {n} 關）', 'Continue save (stage {n})'],
  'choose.title': ['兩名騎士', 'Two Knights'],
  'choose.b1': ['霧被劍風撕開一個洞。一名深色皮甲的黑暗精靈騎士，與一名淺色鎧甲的森林精靈聖騎士正在交戰，兩人頭上都浮著任務標記。', 'Sword-wind tears a hole in the mist. A dark-armored Dark Elven Knight and a pale-armored Forest Elven Hallowed Knight are locked in a duel, both marked with quest icons.'],
  'choose.b2': ['<b>選定後不可更換。</b>這個選擇會跟著你一直到第 9 層。', '<b>This choice is permanent</b> and follows you up to Floor 9.'],
  'choose.dark': ['站在黑暗精靈騎士這邊', 'Side with the Dark Elf'], 'choose.forest': ['站在森林精靈聖騎士這邊', 'Side with the Forest Elf'],
  'pause.title': ['暫停', 'Paused'], 'pause.resume': ['繼續', 'Resume'], 'pause.restart': ['從目前關卡重來', 'Restart stage'],
  'pause.quality': ['畫質', 'Quality'], 'q.auto': ['自動', 'Auto'], 'q.ultra': ['Ultra', 'Ultra'], 'q.high': ['High', 'High'], 'q.performance': ['Performance', 'Performance'],
  'pause.save': ['存檔（.sao.json）', 'Save (.sao.json)'], 'pause.export': ['下載存檔', 'Download save'], 'pause.copy': ['複製存檔 JSON', 'Copy save JSON'], 'pause.import': ['匯入存檔', 'Import save'],
  'lo.eyebrow': ['FLOOR 03　 /　 守層大廳', 'FLOOR 03　 /　 BOSS HALL'], 'lo.title': ['邪惡樹人・涅里烏斯', 'Nerius the Evil Treant'], 'lo.desc': ['枯根之門就在前方。確認隨身裝備與攻略規則，再與隊友一同進入。', 'The gate of withered roots is ahead. Check your gear and the rules, then go in with your ally.'],
  'lo.h1': ['01　/　確認裝備', '01　/　LOADOUT'], 'lo.h2': ['02　/　攻略規則', '02　/　RULES'], 'lo.ally': ['{who}隊友待命中', '{who} ally standing by'], 'lo.allyNone': ['隊友待命中', 'Ally standing by'],
  'lo.sword': ['劍技：垂直四方斬<br/>蒼藍光軌 · 均衡收招', 'Skill: Vertical Square<br/>Blue trail · balanced recovery'], 'lo.rapier': ['劍技：線性連刺<br/>櫻粉光軌 · 極速硬直', 'Skill: Linear Flurry<br/>Pink trail · very short recovery'], 'lo.curved': ['劍技：奪命弧斬<br/>琥珀光軌 · 高傷重斬', 'Skill: Reaver Arc<br/>Amber trail · heavy damage'],
  'lo.explorer': ['<strong>探索模式 · Explorer</strong><span>標準攻略，陣亡後可在轉移門廣場復活，扣 10% Col。</span>', '<strong>Explorer</strong><span>Standard rules. If you fall, you revive at the Teleport Gate plaza and lose 10% Col.</span>'],
  'lo.ironman': ['<strong>鐵人一命模式 · Ironman</strong><span>HP 歸零時播放碎裂與生命之碑劃線演出，存檔作廢。</span>', '<strong>Ironman</strong><span>One life. At zero HP your name is struck on the Monument of Life and the save is void.</span>'],
  'lo.back': ['返回探索', 'Keep exploring'], 'lo.start': ['推開枯根之門　›', 'Open the gate　›'],
  'end.title': ['涅里烏斯已化為多邊形消散', 'Nerius has shattered into polygons'], 'end.sub': ['第 3 層守層戰果 · 已登錄攻略記錄', 'Floor 3 boss result · recorded in your log'], 'end.detail': ['攻略記錄明細', 'Details'],
  'aria.keys': ['戰鬥操作提示', 'Combat controls'], 'aria.pull': ['拉繩', 'Pull the rope'],
  'end.again': ['再玩一次', 'Play again'], 'end.stay': ['留在第 3 層', 'Stay on Floor 3'], 'end.walk': ['自由漫遊', 'Free roam'], 'end.clear': ['🏆 FLOOR 003 CLEAR', '🏆 FLOOR 003 CLEAR'],
  'end.body': ['用時　<b>{t}</b><br>受到傷害　<b>{d}</b>（最大 HP 的 {p}%）<br>藥水／結晶　<b>{pot}</b> ／ <b>{cry}</b>　Switch　<b>{sw}</b>　彈反　<b>{par}</b><br>陣營　<b>{fac}</b>　鈴　<b>{bell}</b>　EXP　<b>+{exp}</b><br>稱號　<b style="font-size:19px">「{title}」</b><br><small>寫入的 World Flags：{flags}</small>',
    'Time <b>{t}</b><br>Damage taken <b>{d}</b> ({p}% of max HP)<br>Potions / crystals <b>{pot}</b> / <b>{cry}</b> · Switch <b>{sw}</b> · Parries <b>{par}</b><br>Faction <b>{fac}</b> · Bells <b>{bell}</b> · EXP <b>+{exp}</b><br>Title <b style="font-size:19px">“{title}”</b><br><small>World flags written: {flags}</small>'],
  'end.time': ['{m} 分 {s} 秒', '{m}m {s}s'],
  'title.dancer': ['霧中的劍舞者', 'Sword Dancer of the Mist'], 'title.quiet': ['靜鈴之人', 'Keeper of Quiet Bells'], 'title.switch': ['換手的默契', 'Perfect Switch'], 'title.parry': ['鋼之回響', 'Echo of Steel'], 'title.survivor': ['迷霧森林的生還者', 'Survivor of the Mists'],
  'fac.dark': ['黑暗精靈', 'Dark Elves'], 'fac.forest': ['森林精靈', 'Forest Elves'], 'bell.bronze': ['銅鈴', 'Bronze'], 'bell.muffled': ['消音鈴', 'Muffled'],
  'death.title': ['HP 歸零', 'HP depleted'], 'death.explorer': ['身體化為光的碎片散去……<br>你在茲姆福特的轉移門廣場重新凝聚。<br><small>懲罰：失去 {col} Col（10%）。道具保留。</small>', 'Your body scatters into shards of light…<br>You reform at Zumfut’s Teleport Gate plaza.<br><small>Penalty: lost {col} Col (10%). Items kept.</small>'],
  'death.revive': ['在轉移門廣場復活', 'Respawn at the gate'],
  'death.ironTitle': ['GAME OVER', 'GAME OVER'], 'death.ironman': ['硬核死亡遊戲：這份存檔已永久封存。<br>你的名字被刻在黑鐵宮的生命之碑上。', 'Ironman: this save is sealed for good.<br>Your name is carved into the Monument of Life in the Black Iron Palace.'],
  'death.memorial': ['生命之碑', 'Monument of Life'], 'death.newgame': ['以新角色重新開始', 'Start a new character'],
  's1.main': ['霧 中 鈴 聲', 'BELLS IN THE MIST'], 's1.sub': ['STAGE 1 — 戰鬥會攪散霧，20 秒後霧會回流', 'STAGE 1 — combat stirs the mist; it returns after 20 s'],
  's2.main': ['兩 名 騎 士', 'TWO KNIGHTS'], 's2.sub': ['STAGE 2 — 選邊之後不可更換', 'STAGE 2 — your choice is permanent'],
  's4.main': ['山 間 隘 口', 'THE MOUNTAIN PASS'], 's4.sub': ['STAGE 3 — 野外 Boss 守著通往迷宮的窄口', 'STAGE 3 — a field boss guards the gap to the labyrinth'], 's5.main': ['茲 姆 福 特', 'ZUMFUT'], 's5.sub': ['第 3 層已攻略——未完成的任務還在等你', 'Floor 3 is cleared; unfinished quests are still waiting'],
  'nest.main': ['女王蜘蛛巢穴', 'THE QUEEN SPIDER’S NEST'], 'nest.sub': ['蛛網會吃掉腳步聲——別跑太快', 'The webs swallow footsteps — do not rush'], 'nest.torch': ['火把點燃了：黏網會燒掉，蜘蛛慢半拍', 'Your torch is lit: webs burn and spiders hesitate'],
  'dessel.main': ['代 塞 爾', 'DESSEL'], 'dessel.sub': ['迷宮前最後一個村子——安全圈', 'The last village before the labyrinth — a safe zone'],
  's3.main': ['枯 根 之 廳', 'HALL OF WITHERED ROOTS'], 's3.sub': ['BOSS — NERIUS THE EVIL TREANT', 'BOSS — NERIUS THE EVIL TREANT'],
  'obj.s1.stage': ['STAGE 1　霧中鈴聲', 'STAGE 1  Bells in the Mist'], 'obj.s2.stage': ['STAGE 2　兩名騎士', 'STAGE 2  Two Knights'], 'obj.s4.stage': ['STAGE 3　山間隘口', 'STAGE 3  The Mountain Pass'], 'obj.s3.stage': ['STAGE 4　枯根之廳', 'STAGE 4  Hall of Withered Roots'], 'obj.s5.stage': ['FLOOR 3　攻略完成', 'FLOOR 3  Cleared'],
  'obj.s1.owen': ['和製圖師<b>歐文</b>談談<br><small>他的桌子在廣場東側，牆上釘滿地圖</small>', 'Talk to <b>Owen</b> the cartographer<br><small>His table stands on the east side of the plaza</small>'],
  'obj.s1.pack': ['查看最後一棵指標樹的樹洞<br><small>有東西在樹根邊發亮</small>', 'Look inside the hollow of the last marker tree<br><small>Something glints among the roots</small>'],
  'obj.s4.pass': ['穿過北部隘口，前往小村代塞爾<br><small>有棵樹睡在窄口前，擋住了路</small>', 'Cross the northern pass to the village of Dessel<br><small>A tree is asleep in front of the gap, blocking the way</small>'],
  'obj.s4.dessel': ['根牆沉下去了，往代塞爾走<br><small>岩壁下灰白的晶簇是迷宮灰石</small>', 'The root wall is gone. Head for Dessel<br><small>The pale crystals are labyrinth greystone</small>'],
  'obj.s4.door': ['準備好之後，推開石化巨木之門<br><small>瑪蒂達賣解毒結晶，也能在營火邊休息</small>', 'When you are ready, open the petrified gate<br><small>Matilda sells antidotes; you can rest by her fire</small>'],
  'obj.s4.back': ['回到{where}<br><small>用路石可以直接傳送</small>', 'Return to {where}<br><small>A waystone will take you straight there</small>'],
  'obj.nest.stage': ['支線　公會的證明', 'SIDE QUEST  Proof of a Guild'], 'obj.nest.queen': ['深入巢穴，擊敗女王蜘蛛<br><small>黏網可以斬斷；她撲擊落地後會露出破綻</small>', 'Go deeper and defeat the queen spider<br><small>Webs can be cut; she is open after every leap</small>'], 'obj.nest.out': ['巢穴深處有寶箱，拿到後離開<br><small>把公會憑證交給樹城的書記官</small>', 'Open the chest at the back, then leave<br><small>Take the guild proof to the clerk in town</small>'],
  'obj.s5': ['自由探索第 3 層', 'Explore Floor 3 freely'],
  'obj.s1': ['掛起三只指標鈴（<b>{n}</b> / 3）<br><small>{route}</small>', 'Hang three marker bells (<b>{n}</b> / 3)<br><small>{route}</small>'],
  'obj.s1.bronze': ['銅鈴：會引來蜘蛛', 'Bronze: lures spiders'], 'obj.s1.muffled': ['消音鈴：40 m 內才聽得出距離', 'Muffled: distance only within 40 m'],
  'obj.s2.find': ['循著金屬撞擊聲，找到霧中的空地', 'Follow the clash of steel to the clearing'],
  'obj.s2.fight': ['與{ally}並肩，擊退{foe}<br><small>Q：Switch 換手・右鍵：彈反</small>', 'Fight beside the {ally} and drive off the {foe}<br><small>Q: Switch · right click: parry</small>'],
  'obj.s2.portal': ['跟著騎士走向發光的靈樹，穿到森林北側', 'Follow the knight to the glowing spirit tree and cross to the north'],
  'obj.s3': ['擊敗邪惡樹人・涅里烏斯<br><small>聽到吸氣聲就往場邊撤；紅光前搖可彈反橫掃</small>', 'Defeat Nerius the Evil Treant<br><small>Back off when it inhales; parry the red-flash sweep</small>'],
  'obj.return': ['穿過轉移門返回{where}', 'Step through the Teleport Gate to return to {where}'], 'where.2': ['精靈交戰的空地', 'the elves’ clearing'], 'where.3': ['枯根之廳', 'the Hall of Withered Roots'], 'where.4': ['北部隘口', 'the northern pass'], 'where.dessel': ['代塞爾', 'Dessel'],
  'weather.canopy_dappled': ['天氣：樹冠碎光', 'Weather: dappled canopy'], 'weather.drizzle_under_canopy': ['天氣：樹冠下細雨（路面濕滑反光）', 'Weather: drizzle under the canopy (wet ground)'], 'weather.heavy_mist_surge': ['天氣：濃霧外溢（能見度 −25%）', 'Weather: heavy mist surge (−25% visibility)'],
  'p.hang': ['掛起指標鈴…{p}%', 'Hanging the bell… {p}%'], 'p.bronze': ['鈴聲在霧裡傳開……也把灌木蜘蛛引過來了！', 'The bell rings through the mist… and draws the spiders in!'], 'p.muffled': ['悶悶的「咚」一聲。霧裡沒有東西被驚動。', 'A dull thunk. Nothing in the mist stirs.'],
  'p.stray': ['霧太濃，前面沒有路了。跟著金色箭頭走回小徑', 'The mist is too thick and there is no path ahead. Follow the gold arrow back'], 'p.menuTip': ['點「選單」可以看任務、地圖與操作說明', 'Tap Menu for quests, the map and the controls guide'],
  'p.regroup': ['霧，回來了。', 'The mist is coming back.'], 'p.poisoned': ['中毒！按 T 捏碎解毒結晶', 'Poisoned! Press T to crush an antidote crystal'], 'p.knocked': ['被震倒了！', 'Knocked down!'],
  'p.weak': ['主根外露！攻擊傷害提升', 'Main root exposed! Bonus damage'], 'p.inhale': ['牠在吸氣——撤到場邊！', 'It’s inhaling — get to the edge!'], 'p.stagger': ['乾枯僵直！2 秒內集中攻擊節瘤', 'Withered stagger! Hit the knot for 2 s'],
  'p.nets': ['根網：走進去會變慢，可以砍斷（3 擊）', 'Root nets slow you; cut them (3 hits)'], 'p.netCut': ['根網砍斷了', 'Root net cut'],
  'p.potion': ['回復藥水：3 秒內回復 35% HP', 'Potion: restores 35% HP over 3 s'], 'p.heal': ['「Heal！」回復水晶碎裂', '“Heal!” — healing crystal shatters'], 'p.anti': ['「Antidote！」', '“Antidote!”'],
  'p.notPoisoned': ['沒有中毒', 'Not poisoned'], 'p.noItem': ['沒有可用的道具', 'Nothing to use'], 'p.switchCd': ['Switch 冷卻中（{s}s）', 'Switch on cooldown ({s}s)'], 'p.noFoe': ['沒有可以換手的對手', 'No foe to switch on'], 'p.noAlly': ['還沒有夥伴', 'No ally yet'],
  'p.webbed': ['被蛛絲纏住了！翻滾可以掙脫', 'Webbed! Dodge to break free'], 'p.queenWeak': ['女王踉蹌——集中攻擊！', 'The queen staggers — strike now!'], 'p.sticky': ['黏網：揮劍斬斷，或點著火把走過去', 'Sticky web: cut it, or walk through with a lit torch'],
  'p.nap': ['它又打起瞌睡，HP 在回復！用劍技叫醒它', 'It dozes off and heals! Wake it with a sword skill'], 'p.napBreak': ['被叫醒了——大破綻！', 'Rudely awakened — a big opening!'], 'p.napEnd': ['它睡飽了', 'It has slept enough'],
  'p.leanWeak': ['整棵壓下來了——趁它爬起來之前！', 'It threw its whole weight — hit it before it gets up!'], 'p.yawn': ['它要打呵欠了——離開正前方！', 'It is about to yawn — get out of its way!'], 'p.drowsy': ['花粉讓你眼皮發沉……', 'The pollen makes your eyelids heavy…'],
  'p.venom': ['毒牙生效', 'The fang bites'], 'p.chest': ['寶箱：{l}、+150 Col', 'Chest: {l}, +150 Col'], 'item.rope': ['繩索', 'rope'],
  'p.stiff': ['劍技硬直中…', 'Post-motion delay…'], 'p.skillCd': ['劍技冷卻中', 'Sword skill cooling down'], 'p.parry': ['彈反成功！', 'Parry!'], 'p.safe': ['安全圈內：攻擊被犯罪防止光牆彈開', 'Safe zone: the anti-crime barrier blocks the attack'],
  'p.lockOn': ['鎖定：{n}', 'Locked on: {n}'], 'p.lockOff': ['解除鎖定', 'Lock-on released'], 'p.charged': ['劍技蓄力完成——放開發動', 'Skill charged — release!'],
  'p.saved': ['已自動存檔', 'Autosaved'], 'p.saveFail': ['這個瀏覽器無法存檔（隱私模式或沙盒限制）', 'This browser can’t store saves (private mode or sandbox)'], 'p.copied': ['存檔 JSON 已複製', 'Save JSON copied'], 'p.copyFail': ['無法複製（瀏覽器限制）', 'Copy blocked by the browser'],
  'p.imported': ['存檔已匯入，從第 {n} 關繼續', 'Save imported — continuing at stage {n}'], 'p.importBad': ['這不是 save-schema v1.0 的存檔', 'Not a save-schema v1.0 file'],
  'p.quality': ['畫質：{q}', 'Quality: {q}'], 'p.autoDown': ['偵測到掉幀，畫質自動調為 {q}', 'Frame drops detected — quality set to {q}'],
  'p.allySwitch': ['夥伴：「Switch！」', 'Ally: “Switch!”'], 'p.allyAnti': ['夥伴丟來解毒結晶', 'Your ally tosses you an antidote crystal'], 'p.allyHeal': ['夥伴丟來回復結晶', 'Your ally tosses you a healing crystal'],
  'p.teleport': ['「轉移！」', '“Teleport!”'], 'p.colLoss': ['失去 {col} Col', 'Lost {col} Col'],
  'b.chosenDark': ['選定：黑暗精靈', 'Sided with the Dark Elf'], 'b.chosenForest': ['選定：森林精靈', 'Sided with the Forest Elf'], 'b.chosenSub': ['此選擇不可更換——擊退另一名騎士', 'No turning back — drive off the other knight'],
  'b.win': ['勝 利', 'VICTORY'], 'b.winDark': ['黑暗精靈騎士活了下來——封測的結局被改寫了', 'The Dark Elven Knight lives — the beta’s ending is rewritten'], 'b.winForest': ['聖騎士收劍：「人族的劍，比我想的乾淨。」', 'The Hallowed Knight sheathes: “A human’s blade, cleaner than I thought.”'],
  'b.wake': ['枯 樹 拔 根', 'THE DEAD TREE WAKES'], 'b.wakeSub': ['涅里烏斯醒了——看前搖，趁破綻攻擊', 'Nerius stirs — read the wind-ups, strike the openings'], 'p.dormant': ['大廳中央只有一棵枯樹……走近看看', 'Only a dead tree stands in the hall… step closer'], 'p.mud': ['軟泥破口：移動變慢', 'Soft mud: you move slower'],
  'b.mist': ['毒 霧', 'POISON MIST'], 'b.mistSub': ['正式版新增——封測沒有的廣域毒技', 'New in the release — a wide poison attack absent from the beta'],
  'b.enrage': ['枯 萎 狂 暴', 'WITHERING RAGE'], 'b.enrageSub': ['每次毒霧後有 2 秒硬直，集中輸出節瘤！', 'A 2 s stagger follows each mist — hit the knot!'],
  'b.queen': ['女 王 降 臨', 'THE QUEEN DESCENDS'], 'b.queenSub': ['NEPHILA REGINA — 撲擊落地後會露出破綻', 'NEPHILA REGINA — she is open after every leap'], 'b.brood': ['卵 囊 裂 開', 'THE EGGS SPLIT'], 'b.broodSub': ['蜘蛛從牆邊湧出來', 'Spiders pour from the walls'],
  'b.queenWin': ['巢 穴 攻 略', 'NEST CLEARED'], 'b.queenWinSub': ['獲得　女王蜘蛛毒牙・公會憑證', 'Received: Queen Spider’s Poison Fang and the guild proof'],
  'b.treent': ['怠 惰 樹 人', 'THE INDOLENT TREENT'], 'b.treentSub': ['它伸了個懶腰——重擊之後破綻很長', 'It stretches — long openings follow its heavy blows'], 'b.treentWin': ['隘 口 開 通', 'THE PASS IS OPEN'], 'b.treentWinSub': ['根牆沉回地底　獲得　古樹硬木', 'The root wall sinks away. Received: ancient hardwood'],
  'b.switch': ['S W I T C H', 'S W I T C H'], 'b.switchSub': ['夥伴接下仇恨——1.6 秒內傷害提升', 'Your ally takes aggro — bonus damage for 1.6 s'],
  'b.clear': ['樓 層 攻 略', 'FLOOR CLEARED'], 'b.clearSub': ['FLOOR 003 CLEARED — 第 4 層轉移門已開啟', 'FLOOR 003 CLEARED — the Floor 4 gate is open'],
};
export function tr(lang, key, vars) {
  const e = S[key]; let s = e ? e[lang === 'en' ? 1 : 0] : key;
  if (vars) for (const k in vars) s = s.split('{' + k + '}').join(vars[k]);
  return s;
}
export function applyDom(lang, root = document) {
  root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = tr(lang, el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = tr(lang, el.dataset.i18nHtml); });
  root.querySelectorAll('[data-i18n-label]').forEach(el => { el.setAttribute('aria-label', tr(lang, el.dataset.i18nLabel)); });
  document.documentElement.lang = lang === 'en' ? 'en' : 'zh-Hant';
}

// 共用模組（系統選單外框、設定頁、第一層的技能快捷欄）只有中文字。英文模式時逐段對照替換，切回中文時還原；
// 查不到對照的字保留原文，共用模組改版也只會露出中文，不會壞掉。
export const SHARED_EN = {
  主選單: 'Main menu', 返回: 'Back', 關閉: 'Close', 角色: 'Status', 裝備: 'Gear', 技能: 'Skills', 日誌: 'Journal', 地圖: 'Map', 設定: 'System',
  偏好設定: 'Preferences', 畫質: 'Quality', 自動: 'Auto', 精細: 'Detailed', 流暢: 'Smooth', 觀測模式: 'Observer mode', 觀測工具: 'Observatory', 略過登入動畫: 'Skip login animation', 減少動態效果: 'Reduce motion', 顯示小地圖: 'Show minimap',
  靜音: 'Mute', 系統音效: 'Sound effects', 環境音量: 'Ambient volume', 操作手冊: 'Controls', 返回百層觀測塔: 'Back to the tower site',
  技能快捷欄: 'Skill slots', 水平斬: 'Horizontal', 斜斬: 'Slant', 垂直斬: 'Vertical', 空欄: 'Empty', 右鍵管理: 'right-click to manage', 登錄或解除: 'Assign or clear', 欄位: 'Slot', 快捷鍵: 'key', 未登錄: 'Not assigned', 已登錄: 'Assigned',
  點欄位登錄或交換: 'Tap a slot to assign or swap', 點已選欄位解除: 'tap the selected slot to clear it', 下拉可改鍵: 'The list changes its key',
  已更新快捷欄: 'Skill bar updated', 城鎮與守層挑戰共用: 'shared with the other floors', 儲存空間不可用: 'Storage is unavailable', 僅在本頁生效: 'this change lasts until you leave the page',
};
const HAS = /[\u3400-\u9fff]/, RUN = /[\u3400-\u9fff]+/g, MARK = { '，': ', ', '。': '. ', '、': ', ', '：': ': ', '？': '?', '　': ' ' }, kept = new WeakMap();
export function sharedEn(s) { const r = s.replace(RUN, w => SHARED_EN[w] ?? w); return HAS.test(r) ? r : r.replace(/[，。、：？　]/g, c => MARK[c]).replace(/ +$/, ''); }
export function localize(root, lang) {
  const swap = (key, old, get, set) => { if (lang === 'en') { const v = get(); if (v && HAS.test(v)) { const r = sharedEn(v); if (r !== v) { old[key] = v; set(r); } } } else if (key in old) { set(old[key]); delete old[key]; } };
  const memo = (n) => { let o = kept.get(n); if (!o) kept.set(n, o = {}); return o; }, attrs = (el) => { for (const a of ['aria-label', 'title']) if (el.hasAttribute(a)) swap(a, memo(el), () => el.getAttribute(a), v => el.setAttribute(a, v)); };
  attrs(root); const w = root.ownerDocument.createTreeWalker(root, 5); // 5＝元素＋文字
  for (let n = w.nextNode(); n; n = w.nextNode()) { if (n.nodeType === 3) swap('text', memo(n), () => n.data, v => { n.data = v; }); else attrs(n); }
}
