// 迷宮的文字：石碑、機關、守衛、道具與提示。中英並列，層主審閱文字時只要看 places.js、ui.js 和這個檔。
// MIT（程式）／CC BY-SA 4.0（文字）. ai_assisted: true, human_reviewed: true
const t = (zh, en) => ({ zh, en });
const READ = t('閱讀', 'Read');

export const MAZE_TEXT = {
  out: { name: t('摺鋼聖殿', 'the Folded Sanctum'), act: t('離開', 'Leave') },
  toCourt: { name: t('無垢之庭', 'the Immaculate Court'), act: t('前往', 'Go to') },
  lever: { name: t('承力桿', 'the load lever'), act: t('扳下', 'Pull') },
  blade: { name: t('折板的承力桿', 'the plate lever'), act: t('扳動', 'Pull') },
  liftUp: [t('懸脊層', 'the Hanging Ridge'), t('承力核心', 'the Load Core')],            // 由承力核心往上、由沉脊層往上
  liftDown: [t('沉脊層', 'the Sunken Ridge'), t('承力核心', 'the Load Core')],            // 由承力核心往下、由懸脊層往下
  up: t('升降台往上', 'Lift up to'),
  down: t('升降台往下', 'Lift down to'),
  mirror: { name: t('折鏡', 'the folding mirror'), act: t('轉動', 'Turn') },
  crank: { name: t('捷徑的門', 'the shortcut gate'), act: t('打開', 'Open') },
  fold: { name: t('折橋桿', 'the bridge lever'), act: t('扳動', 'Pull') },
  seat: { name: t('承力楔', 'the load wedge'), act: t('插上', 'Fit') },
  wedge: { name: t('承力楔', 'the load wedge'), act: t('撿起', 'Pick up') },
  chest: { name: t('摺鋼寶箱', 'the folded-steel chest'), act: t('打開', 'Open') },
  tablet: {
    fore: { name: t('門庭石碑', 'Forecourt tablet'), act: READ,
      text: { zh: ['「這座聖殿的牆會動。扳下承力桿，力就換一條路走，折牆跟著轉向。」', '「迴廊裡有兩根承力桿，都扳下，才走得到中央的承力核心。」', '「抬頭看從主柱拉出來的承力索。順著亮藍燈的那一條找到底，就是接著該扳的桿。轉過的折牆，柱頂會亮起暖色的燈。」', '「折衛正面的折甲打不動。繞到背後，或等它重劈完、折甲張開的時候再出手。」'],
        en: ['“The walls of this sanctum move. Pull a load lever and the force takes another path; the folding walls turn with it.”', '“Two load levers stand in the cloister. Pull both to reach the Load Core at the centre.”', '“Look up at the load cables strung from the central column. Follow the one lit with blue lamps to its end: the next lever stands there. A wall that has turned carries a warm light on its post.”', '“A Fold Sentinel’s front plates will not give. Go round behind it, or strike when they open after its heavy blow.”'] } },
    core: { name: t('承力核心石碑', 'Core tablet'), act: READ,
      text: { zh: ['「承力座缺了兩枚承力楔。楔子沒插回去，五片折板的桿就扳不動。」', '「一枚在樓下的沉脊層，一枚在樓上的懸脊層，都由守楔者看守。搭升降台過去：琥珀色的桿往上，藍色的桿往下。」', '「插回兩枚楔子，再把五片折板都靠上主柱，力才傳得到北側的門。扳動一片，左右兩片會跟著換邊。」'],
        en: ['“Two load wedges are missing from the stand. Until they are back, the five plate levers will not move.”', '“One lies below, on the Sunken Ridge; one above, on the Hanging Ridge. A Wedge Keeper guards each. Take the lift: the amber lever goes up, the blue one down.”', '“Fit both wedges, then rest all five plates on the column, and the load reaches the north doors. Move one plate and its two neighbours move with it.”'] } },
    low: { name: t('沉脊層石碑', 'Sunken Ridge tablet'), act: READ,
      text: { zh: ['「光井的光沿著走道直走，照到折鏡就會轉向。」', '「轉動折鏡，每次轉一格，轉六次回到原位。」', '「光照到門上的鎖，那道門就會沉進地板，之後不再關上。」'],
        en: ['“Light from the well runs straight along the corridors and turns where it meets a folding mirror.”', '“Each push turns a mirror one notch. Six notches bring it back to where it started.”', '“When light falls on the lock of a gate, that gate sinks into the floor and stays open.”'] } },
    high: { name: t('懸脊層石碑', 'Hanging Ridge tablet'), act: READ,
      text: { zh: ['「琥珀色的橋和藍色的橋輪流放下。扳一次折橋桿，兩種橋全部互換。」', '「每支折橋桿的作用都一樣。先想好對岸要哪一種橋，再決定在哪裡扳。」', '「會收放的橋沒有扶手。掉下去會回到最後站過的平台，但會受傷。」'],
        en: ['“Amber bridges and blue bridges come down in turn. Pull a bridge lever and every one of them swaps.”', '“All the bridge levers do the same thing. Work out which bridge you need on the far side before you choose where to pull.”', '“The moving bridges have no rails. If you fall, you return to the last platform you stood on, but you will be hurt.”'] } },
    trial: { name: t('試煉室石碑', 'Trial tablet'), act: READ,
      text: { zh: ['「兩道脊輪流受力，沒輪到的折板會收起來。」', '「別只盯著腳下這一片。看它何時要收、下一片從哪裡展開。」', '「板邊的燈轉紅，就該換位了。」'],
        en: ['“The two ridges bear the load in turn. A plate that is not needed folds away.”', '“Do not watch only the plate under your feet. See when it will fold, and where the next one opens.”', '“When the light at its edge turns red, move on.”'] } }
  }
};

export const FOE_TEXT = {
  sentinel: t('折衛', 'Fold Sentinel'), crawler: t('楔蛛', 'Wedge Crawler'), crane: t('鋼鶴', 'Steel Crane'),
  keeperLow: t('守楔者・沉', 'Wedge Keeper of the Sunken Ridge'), keeperHigh: t('守楔者・懸', 'Wedge Keeper of the Hanging Ridge')
};

// kind：use 消耗品、gear 裝備、key 重要道具、mat 素材。mark：背包裡的小圖示（24×24 的 SVG 路徑）。數值都是機制原型的試作值
export const ITEMS = {
  crystal: { kind: 'use', rarity: 'Common', name: t('回復結晶', 'Healing Crystal'), note: t('回復六成 HP，戰鬥中也能用。', 'Restores 60% of your HP, even in the middle of a fight.'), mark: 'M12 2 17 8 12 22 7 8ZM7 8H17' },
  map: { kind: 'key', rarity: 'Uncommon', name: t('折痕圖', 'Crease Map'), note: t('聖殿三層的構造圖。帶著它，背包裡會顯示目前樓層的地圖。', 'A plan of the sanctum’s three storeys. While you carry it, the bag shows a map of the storey you are on.'), mark: 'M3 6 9 4 15 6 21 4V18L15 20 9 18 3 20ZM9 4V18M15 6V20' },
  wedge: { kind: 'key', rarity: 'Rare', name: t('承力楔', 'Load Wedge'), note: t('要插回承力核心的承力座。', 'Belongs in the stand at the Load Core.'), mark: 'M7 3H17L12 21ZM12 3V21' },
  sword: { kind: 'gear', rarity: 'Rare', name: t('摺鋼直劍・初折', 'Folded Longsword “First Fold”'), note: t('單手直劍。攻擊力比起始的直劍高兩成。', 'One-handed straight sword. Hits 20% harder than the plain sword.'), mark: 'M19 3 9 15 7 13ZM5 13 11 19M8 16 4 20' },
  guard: { kind: 'gear', rarity: 'Uncommon', name: t('承力護腕', 'Load-Bearing Bracer'), note: t('格擋時受到的傷害減半。', 'Halves the damage you take while guarding.'), mark: 'M6 4H18L16 20H8ZM7 9H17M8 15H16' },
  iron: { kind: 'mat', rarity: 'Uncommon', name: t('天穹隕鐵錠', 'Sky-Dome Meteoric Ingot'), note: t('鍛造素材。鍛造還沒有製作。', 'Smithing material. Smithing is not built yet.'), mark: 'M3 17 7 8H17L21 17ZM7 8 9 17M17 8 15 17' },
  marble: { kind: 'mat', rarity: 'Uncommon', name: t('純白神殿大理石核', 'White Temple Marble Core'), note: t('鍛造素材。鍛造還沒有製作。', 'Smithing material. Smithing is not built yet.'), mark: 'M12 3 20 8V16L12 21 4 16V8ZM4 8 12 12 20 8M12 12V21' },
  prism: { kind: 'mat', rarity: 'Rare', name: t('星海共振晶體', 'Starsea Resonance Crystal'), note: t('稀有鍛造素材。鍛造還沒有製作。', 'Rare smithing material. Smithing is not built yet.'), mark: 'M12 2 15 9 22 12 15 15 12 22 9 15 2 12 9 9Z' },
  baleen: { kind: 'mat', rarity: 'Rare', name: t('千折鯨鬚', 'Thousandfold Baleen'), note: t('守層者維爾坎留下的鍛造素材。鍛造還沒有製作。', 'Smithing material left by the floor guardian Vulkan. Smithing is not built yet.'), mark: 'M4 3H20M6 3 7 20M10 3 10.5 21M14 3 13.5 21M18 3 17 20' }
};
export const SWORD_A = t('單手直劍', 'Plain Longsword');
export const COL = t('珂爾', 'Col');

/** 無垢之庭的守層戰 */
export const COURT_TEXT = {
  whale: t('千折之鯨・維爾坎', 'Vulkan, the Thousandfold Whale'), chains: t('鎖鏈', 'Chains'),
  winch: t('鉤鎖絞盤', 'the hook winch'), fire: t('發射', 'Fire'), again: t('再戰', 'Fight again:'),
  title: t('第 87 層守層者', 'Guardian of Floor 87'), skip: t('略過', 'Skip'),
  goalHook: t('用鉤鎖拖住維爾坎', 'Hook Vulkan with the winches'), goalCut: t('砍斷發光的鎖栓', 'Cut the glowing latch'), goalHit: t('攻擊張開的鰓', 'Hit the open gills'),
  get baleen() { return ITEMS.baleen.name; }
};

/** 寶箱內容。給過就不再給 */
export const CHESTS = {
  main1: { col: 600, items: { map: 1 } },
  main2: { col: 900, items: { crystal: 2 } },
  low1: { col: 1200, items: { crystal: 2 } },
  low2: { col: 1500, items: { iron: 2 } },
  low3: { col: 2400, items: { sword: 1 } },
  high1: { col: 1600, items: { guard: 1 } },
  high2: { col: 1600, items: { crystal: 2, marble: 1 } },
  trial: { col: 5000, items: { prism: 1, crystal: 1 } }
};

export const HUD_TEXT = {
  goalGate: t('打開門庭的門', 'Open the forecourt gate'),
  goalLever: t('扳下迴廊的承力桿', 'Pull the load levers in the cloister'),
  goalWedge: t('取回承力楔', 'Recover the load wedges'),
  goalSeat: t('把承力楔插上承力座', 'Fit the load wedges into the stand'),
  goalCore: t('五片折板都靠上主柱', 'Rest all five plates on the column'),
  goalTrial: t('穿過雙脊試煉室', 'Cross the Twin-Ridge Trial'),
  goalCourt: t('前往無垢之庭', 'Go on to the Immaculate Court'),
  guard: t('格擋', 'Guard'), parry: t('彈反', 'Parry'), dodge: t('閃避', 'Dodge'), armour: t('折甲擋住', 'Armoured'), level: t('Lv.', 'Lv.'),
  slant: t('斜斬', 'Slant'), hits: t('連擊', 'hits'), heal: t('回復結晶', 'Healing Crystal'), got: t('獲得', 'You got'), effects: t('狀態效果', 'Status effects'), bag: t('背包', 'Bag'), empty: t('背包是空的。', 'The bag is empty.'),
  map: t('折痕圖', 'Crease Map'), noMap: t('還沒有聖殿的地圖。', 'You have no map of the sanctum yet.'), equip: t('裝備', 'Equip'), equipped: t('裝備中', 'Equipped'), you: t('你', 'You'),
  use: t('消耗品', 'Consumable'), gear: t('裝備', 'Gear'), key: t('重要道具', 'Key item'), mat: t('素材', 'Material'),
  trialNote: t('數值是機制原型的試作值。', 'All numbers are prototype values.'),
  storeyLow: t('沉脊層', 'Sunken Ridge'), storeyMain: t('承力迴廊與承力核心', 'Cloister and Load Core'), storeyHigh: t('懸脊層', 'Hanging Ridge')
};

/** 畫面下方的短訊息。ui.js 併入自己的字典 */
export const NOTES = {
  zh: {
    gateOpen: '門開了，前面是承力迴廊。', crank1: '遠處傳來鋼板轉動的聲音，兩面折牆換了方向。', crank2: '又有兩面折牆換了方向，承力核心可以進去了。', coreDone: '五片折板都靠上主柱，北側的門依序打開。',
    hint: '地面亮起了承力線，沿著它走就能繼續前進。', coreHint: '主柱上有一道光在閃，扳動它下方的承力桿。', trialSlow: '折板的節奏放慢了。', trialDone: '你走過了雙脊試煉室。前面那道門外就是無垢之庭。',
    seatNeed: '折板的桿扳不動。承力座還缺承力楔。', seat1: '一枚楔子卡進承力座，還差一枚。', seat2: '兩枚承力楔都到位了，五片折板的桿可以扳了。', wedge: '拿到承力楔。把它帶回承力核心的承力座。', wedge2: '兩枚承力楔都在手上了，回承力核心插上。',
    lowGate: '光照進受光鎖，門沉進地板。', lowCrank: '門開了，這裡可以直接回到升降台。', lowHint: '地上的承力線會帶你到接著該轉的折鏡。', highHint: '地上的承力線會帶你到接著該去的平台。',
    foldA: '琥珀色的橋放下，藍色的橋收起。', foldB: '藍色的橋放下，琥珀色的橋收起。',
    fight: '守衛醒了。左鍵揮劍，右鍵格擋；在它打中前的瞬間格擋，能讓它失去平衡。', fightTouch: '守衛醒了。按「攻擊」揮劍，按「格擋」擋下來；在它打中前的瞬間格擋，能讓它失去平衡。', armour: '正面有折甲，傷害很低。繞到背後，或等折甲張開。', redArea: '紅色範圍擋不住，要閃開。', noCrystal: '沒有回復結晶了。', fullHp: 'HP 是滿的。',
    down: 'HP 歸零，你被送回升降台旁。進度都還在。', downFore: 'HP 歸零，你被送回門庭。進度都還在。', downNear: 'HP 歸零，你被送回這一區的入口。進度都還在。', fall: '你掉了下去，回到剛才的平台。', newSword: '換上摺鋼直劍・初折。在背包裡可以換回來。',
    whaleFight: '維爾坎在高處盤旋。等牠游近發出藍光的絞盤，按 E 射出鉤鎖。', whaleFightTouch: '維爾坎在高處盤旋。等牠游近發出藍光的絞盤，按「發射」射出鉤鎖。',
    hookFar: '鯨魚還沒進入射程。等絞盤發出藍光再發射。', hookBusy: '先砍斷另一座絞盤的鎖栓。', hookTautFirst: '鉤住了！快砍絞盤旁發光的鎖栓，讓配重落下，把牠往下拖。', hookTaut: '鉤住了！快去砍鎖栓。', hookLocked: '配重落下，鎖鏈拉緊了。', hookTorn: '鉤鎖被扯斷了。絞盤稍後會重新上膛。',
    whaleDownFirst: '維爾坎墜地！牠頭後兩側的鰓張開了，那裡傷害最高。琥珀色的攻擊擋得住，紅色的要躲開。', whaleDown: '維爾坎墜地！快打張開的鰓。', whaleHide: '身上的折甲很厚，傷害較低。改打頭後兩側發光的鰓。', whaleRise: '牠掙脫了鎖鏈。再把牠拖下來。', whaleRise2: '牠掙脫了鎖鏈，招式變得更急。這次要鎖住三條鎖鏈。',
    whaleWon: '千折之鯨・維爾坎倒下了，無垢之庭安靜下來。走到庭中央可以再戰一次。', whaleReset: '你離開了無垢之庭，維爾坎回到高處。', whaleLost: 'HP 歸零，你被送回庭外。維爾坎恢復了體力，再試一次吧。',
    courtLoading: '正在前往無垢之庭…', courtFail: '守層者載入失敗，稍後會自動再試。'
  },
  en: {
    gateOpen: 'The gate is open. The Load-Bearing Cloister lies ahead.', crank1: 'Steel turns somewhere far off. Two folding walls have changed direction.', crank2: 'Two more folding walls have changed direction. You can now reach the Load Core.', coreDone: 'All five plates rest on the column. The north doors open one after another.',
    hint: 'A load line lights up on the floor. Follow it onward.', coreHint: 'A line on the column is blinking. Pull the lever below it.', trialSlow: 'The plates slow down.', trialDone: 'You crossed the Twin-Ridge Trial. The Immaculate Court lies beyond the door ahead.',
    seatNeed: 'The plate levers will not move. The stand is still missing a load wedge.', seat1: 'One wedge locks into the stand. One more to go.', seat2: 'Both wedges are in place. The five plate levers can move now.', wedge: 'You have a load wedge. Take it back to the stand at the Load Core.', wedge2: 'You have both wedges. Take them back to the Load Core.',
    lowGate: 'Light falls on the lock and the gate sinks into the floor.', lowCrank: 'The gate opens. This way leads straight back to the lift.', lowHint: 'The load line on the floor leads to the next mirror to turn.', highHint: 'The load line on the floor leads to the next platform.',
    foldA: 'The amber bridges come down; the blue ones fold up.', foldB: 'The blue bridges come down; the amber ones fold up.',
    fight: 'A guardian wakes. Left click attacks, right click guards. Guard just before its blow lands to break its balance.', fightTouch: 'A guardian wakes. Use Attack and Guard. Guard just before its blow lands to break its balance.', armour: 'The front plates take most of the blow. Go round behind it, or wait until they open.', redArea: 'You cannot guard inside the red area. Get out of it.', noCrystal: 'You have no healing crystals left.', fullHp: 'Your HP is full.',
    down: 'Your HP ran out. You are back beside the lift, and your progress is kept.', downFore: 'Your HP ran out. You are back in the forecourt, and your progress is kept.', downNear: 'Your HP ran out. You are back at the entrance of this area, and your progress is kept.', fall: 'You fell, and you are back on the last platform.', newSword: 'You equip the Folded Longsword. You can switch back in the bag.',
    whaleFight: 'Vulkan circles high above. When it nears a winch that glows blue, press E to fire the hook.', whaleFightTouch: 'Vulkan circles high above. When it nears a winch that glows blue, tap Fire.',
    hookFar: 'The whale is out of range. Fire when the winch glows blue.', hookBusy: 'Cut the latch on the other winch first.', hookTautFirst: 'Hooked! Cut the glowing latch beside the winch. The counterweight will drop and drag it down.', hookTaut: 'Hooked! Cut the latch.', hookLocked: 'The counterweight drops and the chain pulls tight.', hookTorn: 'The hook tore loose. The winch will reload shortly.',
    whaleDownFirst: 'Vulkan crashes down! The gills behind its head are open; hit them for the most damage. Amber attacks can be guarded. Dodge the red ones.', whaleDown: 'Vulkan crashes down! Hit the open gills.', whaleHide: 'The folded hide soaks up most of the damage. Go for the glowing gills behind its head.', whaleRise: 'It broke free of the chains. Bring it down again.', whaleRise2: 'It broke free, and its attacks come faster. This time you need three chains.',
    whaleWon: 'Vulkan, the Thousandfold Whale, has fallen and the Immaculate Court is quiet. Walk to the centre to fight it again.', whaleReset: 'You left the Immaculate Court, and Vulkan returned to the heights.', whaleLost: 'Your HP ran out. You are back outside the court and Vulkan has recovered. Try again.',
    courtLoading: 'On the way to the Immaculate Court…', courtFail: 'The guardian could not load. It will try again shortly.'
  }
};
