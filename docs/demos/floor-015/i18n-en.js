// ai_assisted: true · human_reviewed: false
// English copy and lookup helpers for Floor 015 (Tidal Salt-Fjord & Cable Crossings).
// Proper nouns follow floors/floor-015/README.en.md and each quest file's title_en.
// Falls back to the original Chinese string whenever an English entry is missing.

/** True when the active document language is English. */
export const isEn = () => (globalThis.document?.documentElement?.lang || '').toLowerCase().startsWith('en');

/** Pick `en` when English mode is active and `en` is non-empty, otherwise return `zh`. */
export const say = (zh, en) => (isEn() && en ? en : zh);

/** Look up `id` in an English table; fall back to `zh` if missing. */
export const pick = (table, id, zh) => {
  if (!isEn() || !table || id == null || !Object.hasOwn(table, id)) return zh;
  const v = table[id];
  return typeof v === 'string' && v.length ? v : zh;
};

/* ---------------------------------------------------------------- names & short labels */

export const TABS_EN = {
  profile: ['Status', 'CHARACTER'],
  storage: ['Equipment', 'GEAR & BAG'],
  skills: ['Skills', 'SWORD SKILLS'],
  journal: ['Journal', 'QUESTS & FLAGS'],
  map: ['Map', 'FLOOR 15'],
  settings: ['Settings', 'SYSTEM']
};

export const EXTRAS_EN = {
  tools: ['Observatory', 'TIDE & SKY'],
  help: ['Controls', 'HOW TO PLAY'],
  rumors: ['Tidemark Rumors', 'TAVERN TALK'],
  npc: ['Dialogue', 'CONVERSATION'],
  item: ['Item Detail', 'SPECIFICATION']
};

export const TITLES_EN = {
  '攻略先遣劍士': 'Vanguard Swordsman',
  '退路守望者': 'Watcher of the Way Back',
  '雙岬聽濤者': 'Twin-Cape Tide Listener',
  '守燈人之友': 'Friend of the Lamp-Keeper',
  '風雨信使': 'Storm Courier',
  '看過古海的人': 'Witness to the Ancient Sea',
  '三分鐘的火': 'Three-Minute Flame',
  '繪圖的中立者': 'Neutral Cartographer',
  '第一響就走的人': 'Gone at First Bell',
  '帶著一枚硬幣的人': 'Keeper of the Bitten Coin',
  '走過三祠的人': 'Pilgrim of Three Shrines'
};
export const trTitle = (zh) => pick(TITLES_EN, zh, zh);

export const WEAPON_EN = {
  hammer: { name: 'Weathered Steel Warhammer', dmgLabel: 'Blunt (Shell Break ×1.45)', skillName: 'METEOR BREAK' },
  sword: { name: 'Brine-Tempered Straight Sword', dmgLabel: 'Slash (Balanced)', skillName: 'VERTICAL SQUARE' },
  rapier: { name: 'Tide-Mist Rapier', dmgLabel: 'Pierce (Agile Combo)', skillName: 'LINEAR FLURRY' },
  falchion: { name: 'Tide-Cleaver Falchion (LA)', dmgLabel: 'Heavy Slash (Rust-Proof · Shell Break +10%)', skillName: 'TIDE CLEAVER' }
};

export const MATERIAL_EN = {
  weathered_steel_ore: { name: 'Weathered Steel Ore', desc: 'Mined in Rivet-Pillar Hollow at low tide or dropped by Tide-Hollow Lobsters.' },
  salt_shell_shard: { name: 'Crystal Salt Shell', desc: 'Dropped by Brine-Crust Hermits on White Crustflat.' },
  fen_leather: { name: 'Fen Leather', desc: 'Dropped by Reef-Mist Monitors in Brine-Mist Fen; used for slicker coats.' },
  osprey_tendon: { name: 'High-Tensile Tendon', desc: 'Dropped by Cable-Ospreys on East Cliffline Walk; used for ladders and cables.' },
  sluice_gear_core: { name: 'Bronze Gear Core', desc: 'Dropped by Sluice Armored Guards inside Sunken Sluice Labyrinth.' },
  fjord_fish: { name: 'Fresh Fjord Fish', desc: 'Caught off the shore at Herring Bay; sell it or smoke it into fillets.' },
  salted_crab_bait: { name: 'Salted Crab Bait', desc: 'Lures the hermit crabs out of Central Shelter Niche peacefully (Lotti’s quest).' }
};

export const SHOP_ITEM_EN = {
  'item-f015-smoked-fjord-fillet': 'Smoked Fjord-Salt Fillet',
  'item-f015-salt-bath-oil': 'Salt-Bath Anti-Rust Oil',
  'item-f015-hemp-cleat-boots': 'Hemp-Cleat Salt Boots',
  'item-f015-brine-mist-coat': 'Brine-Mist Slicker Coat',
  'item-f015-tide-gauge-dial': 'Calibrated Tide-Gauge Dial',
  salted_crab_bait: 'Salted Crab Bait',
  weathered_steel_ore: 'Weathered Steel Ore',
  salt_shell_shard: 'Crystal Salt Shell',
  fen_leather: 'Fen Leather',
  osprey_tendon: 'High-Tensile Tendon',
  sluice_gear_core: 'Bronze Gear Core',
  fjord_fish: 'Fresh Fjord Fish'
};

export const SHOP_NAME_EN = {
  brinehold_bazaar: 'Sea-Breeze Bazaar · Felix’s Stall',
  saltledge_caravan: 'Saltledge · Cloud-Sail Caravan Depot',
  smithy_exchange: 'Brine-Smithy Row · Anti-Rust Supply',
  wharf_fishmonger: 'Reef-Cove Wharf · Fresh Fjord Fish Stall'
};

export const WEATHER_EN = {
  crisp_fjord_sun: { name: 'Crisp Fjord Sun', note: 'Clear sightlines; dry salt crust glares bright white.' },
  squall_showers: { name: 'Squall Showers', note: 'Short salty rain melts the frost and leaves timber catwalks slick.' },
  brine_valley_fog: { name: 'Brine Valley Fog', note: 'Cold brine meets warm cliffs, blanketing the canyon floor and fen.' },
  gale_overcast: { name: 'Gale Overcast', note: 'Crosswinds over 14 m/s halt unreinforced cable-cages.' }
};

export const LIGHTING_EN = {
  afternoon: 'Nordic Daylight',
  dawn: 'Dawn Mist',
  dusk: 'Amber Dusk',
  warning: 'Crimson Alert'
};

export const PHASE_EN = {
  low_tide: 'Low Tide',
  rising_surge: 'Rising Surge',
  high_tide: 'High Tide',
  ebbing_drain: 'Ebbing Tide'
};

export const LANDMARK_EN = {
  plaza: { name: 'Brinehold · Teleport Gate Plaza', note: '+32m safe-zone basalt wind-shielded arcade in western Brinehold.' },
  belltower: { name: 'Twin-Pendulum Tide Bell Tower & Tidemark Inn', note: 'E2 bronze bell tolls at 45/20/5m · Heinz and Lotti’s post.' },
  smithy: { name: 'Brine-Smithy Row · Klaus’s Forge', note: 'Weathered steel smithy, anti-rust oil, and dual-tank salt-bath tempering.' },
  cableway_w: { name: 'Main Triple Cableway (West)', note: 'Three forged steel cables spanning the fjord · Marta’s station (15 Col one-way).' },
  saltledge: { name: 'Saltledge (East Salt Village)', note: '+28m eastern cliff village · Tobias’s Cloud-Sail Caravan relay depot.' },
  crustflat: { name: 'White Crustflat (Low-Tide Causeway)', note: '0m valley floor · open at low tide only · moss stone friction 0.24.' },
  rivet_hollow: { name: 'Rivet-Pillar Hollow (6×8m Steel Pillars)', note: '20% steel visibility anchor · 68→132 Hz resonance & weathered steel veins.' },
  quench_vault: { name: 'Hidden: Submerged Quench-Vault', note: 'Exposed for 40m at lowest tide · Unnamed Forgemaster’s relic & F033 stele.' },
  fen: { name: 'Brine-Mist Fen (SW Wetlands)', note: 'Perpetual salty mist · Reef-Mist Monitor habitat & Fen Leather grounds.' },
  cliffline: { name: 'East Cliffline Walk & Suspension Bridges', note: 'High-tide bypass north · fierce crosswinds and Cable-Ospreys.' },
  anchorpost: { name: 'Anchorpost Vanguard Outpost', note: '+22m staging camp (4m above high tide) · DKB/ALS joint raid base.' },
  labyrinth: { name: 'Sunken Sluice Labyrinth (Entrance)', note: 'Floods 9m15s earlier than town charts · 3 bronze winches guard Crassus.' },
  west_bazaar: { name: 'Sea-Breeze Bazaar (West Trade Square)', note: 'Bustling western outer market · Felix’s goods, Mina’s forge & chapel.' },
  nw_ruins: { name: 'NW Old Sluice Ruins & Pine Hamlet', note: 'Old pressure-sluice ruins · guarded by heavy sentinels and a lamp-array lock.' },
  reef_cove: { name: 'Reef-Cove Fishing Wharf (SW Bay)', note: 'Smoked fish stalls, moored fjord boats, and a smuggler’s cipher chest.' },
  windmill_town: { name: 'East Terrace Windmill Saltworks', note: 'Four brine-pumping windmills feeding terraced salt pans · Ingrid’s post.' },
  se_lighthouse: { name: 'SE Cape Great Lighthouse & Pine Village', note: 'Highest lookout on the disc · Twin-Beacon chime & 8.6 km fjord panorama.' },
  south_atolls: { name: 'South Tide-Bell Atolls', note: 'Low-tide stone causeway to the southern basalt reefs and cargo jetty.' },
  training_grounds: { name: 'Brinehold · Sword Skill Training Grounds', note: 'Three gilded training dummies inside the safe zone for combo & parry practice.' }
};

export const CORE_SHORT_EN = {
  plaza: 'Brinehold',
  training_grounds: 'Training Grounds',
  belltower: 'Tide Bell Tower',
  smithy: 'Smithy Row',
  cableway_w: 'Cableway',
  saltledge: 'Saltledge',
  crustflat: 'Crustflat',
  cliffline: 'East Cliffline',
  anchorpost: 'Anchorpost',
  west_bazaar: 'Sea-Breeze Bazaar',
  nw_ruins: 'NW Sluice Ruins',
  windmill_town: 'Windmill Town',
  se_lighthouse: 'SE Lighthouse',
  reef_cove: 'Reef Cove',
  rivet_hollow: 'Rivet Hollow',
  quench_vault: 'Quench-Vault',
  fen: 'Brine-Mist Fen',
  labyrinth: 'Sunken Sluice',
  south_atolls: 'South Atolls'
};

export const CORE_FAR_EN = {
  plaza: 'Brinehold',
  labyrinth: 'Sunken Sluice'
};

export const GORGE_LABEL_EN = {
  '布萊恩港': 'Brinehold',
  '鍛造街': 'Smithy Row',
  '潮鐘樓': 'Bell Tower',
  '西渡口': 'W. Cableway',
  '東渡口': 'E. Cableway',
  '索爾特崖採鹽村': 'Saltledge',
  '高架木橋': 'Timber Bridge',
  '錨石站': 'Anchorpost',
  '海門要塞': 'Seagate Fort',
  '沉潮海閘塔': 'Sunken Sluice',
  '鋼柱潮穴': 'Rivet Hollow',
  '淬火窖': 'Quench-Vault',
  '鹽沼': 'Brine Fen',
  '西崖棧道': 'W. Cliffwalk',
  '東崖棧道': 'E. Cliffwalk',
  '低潮堤道': 'Causeway'
};

/* ---------------------------------------------------------------- outer disc place names */

export const OUTER_PLACE_NAMES_EN = {
  market: 'Saltledge Outer Wharf Market',
  plaza: 'Brinehold Fountain Square',
  saltworks: 'White-Crust Terraced Saltworks',
  cave: 'Anchorpost Amber Salt Cavern',
  whitefold: 'Whitefold Pasture',
  oatrow: 'Oatrow Farm',
  ebbchapel: 'Ebbtide Chapel',
  charcoal: 'Charcoal Burners’ Camp',
  oldsluice: 'Outer Old Sluice Ruins',
  windrow: 'Windrow Mills',
  bellstones: 'Tide-Bell Standing Stones',
  northpass: 'North Pass Watchtower',
  shepherd: 'High Shepherd’s Hut',
  basaltpit: 'Basalt Quarry',
  ropewalk: 'The Ropewalk',
  fenstilt: 'Fenstilt Village',
  reedhut: 'Reed-Cutter’s Hut',
  quenchyard: 'Sunken-Iron Forge',
  orchard: 'Salt-Wind Orchard',
  apiary: 'Heather Apiary Slope',
  swbeacon: 'SW Cape Beacon',
  herring: 'Herring Bay',
  tidegraves: 'Tide-Claimed Graveyard',
  rivetpost: 'Rivet Post',
  southgate: 'South Seagate Fortress',
  selight: 'SE Great Lighthouse',
  pinevale: 'Pinevale Hamlet',
  sawmill: 'Waterwheel Sawmill',
  hunters: 'Hunters’ Camp',
  saltinn: 'Salt-Road Coaching Inn',
  terracefarm: 'Terraced Farmstead',
  barrow: 'First Settlers’ Barrow',
  gullcliff: 'Seabird Cliff',
  eastmill: 'Eastwind Mill',
  pineshrine: 'Pine-Shadow Shrine',
  cliffwalk: 'Cliffline Trailhead',
  saltmine: 'Luminous Salt Mine',
  vanguard: 'Raid Vanguard Camp',
  lakewatch: 'Labyrinth Lake Watch',
  labferry: 'Labyrinth Ferry Landing',
  eastfold: 'Eastcliff Pasture',
  beaconhill: 'Beacon Hill',
  tidegauge: 'Old Tide-Gauge Station',
  westlookout: 'West Cable Tower',
  southfarm: 'Southcliff Farm',
  cloudfarm: 'Cloudfoot Farm',
  driftcamp: 'Driftwood Camp',
  saltersrow: 'Salters’ Row',
  rimfold: 'Rimfold Pasture',
  windgap: 'Windgap Mill',
  cragshrine: 'Cragside Shrine',
  eastrim: 'East Rim Lookout',
  ambermine: 'Amber Salt Pit'
};

export const trOuterPlaceName = (id, zh) => pick(OUTER_PLACE_NAMES_EN, id, zh);

/* ---------------------------------------------------------------- crafts & minigames */

export const CRAFT_FISH_EN = {
  'f015-herring': 'Fjord Herring',
  'f015-cod': 'Tidemark Cod',
  'f015-bass': 'Pillar Bass',
  'f015-eel': 'Mist-Fen Silver Eel',
  'f015-wolffish': 'Deep-Sluice Wolffish'
};

export const CRAFT_JOB_EN = {
  ore: { title: 'Mine Weathered Steel Vein', itemName: 'Weathered Steel' },
  fish: { title: 'Herring Bay · Shore Fishing' },
  smoke: { title: 'Smokehouse · Smoke Fjord Fillet', itemName: 'Smoked Fjord-Salt Fillet' },
  anvil: { title: 'Klaus’s Forge · Hand-Temper Steel', itemName: 'Weapon Temper', glow: 'Orange-Red', spots: ['Edge', 'Spine'] }
};

/* ---------------------------------------------------------------- frozen-file text translator */

export const FROZEN_EN = {
  // Zone names from world-gorge.js / world-engine.js / disc/index.js
  '主城：索橋鎮・布萊恩港（+32m 安全圈）': 'Main Town: Brinehold (+32m Safe Zone)',
  '東岸採鹽村・索爾特崖（+28m 安全圈）': 'East Salt Village: Saltledge (+28m Safe Zone)',
  '北岬避潮前哨・錨石站（+22m 安全圈）': 'North Outpost: Anchorpost (+22m Safe Zone)',
  '白殼鹽灘（0m 底谷）': 'White Crustflat (0m Valley Floor)',
  '鋼柱潮穴（6×8m 鋼柱）': 'Rivet-Pillar Hollow (6×8m Steel Pillars)',
  '隱藏：沉鐵淬火室（低潮露口）': 'Hidden: Submerged Quench-Vault',
  '海霧鹽沼（西南濕地）': 'Brine-Mist Fen (SW Wetlands)',
  '東岸斷崖棧道（+25m）': 'East Cliffline Walk (+25m)',
  '沉潮海閘塔（迷宮入口）': 'Sunken Sluice Labyrinth',
  '海門要塞・城牆步道（+22m）': 'Seagate Fortress · Rampart Walk (+22m)',
  '海風市集・西崖貿易廣場（+32m 安全圈）': 'Sea-Breeze Bazaar (+32m Safe Zone)',
  '北西古閘遺跡群（+19m）': 'NW Old Sluice Ruins (+19m)',
  '礁灣漁村碼頭（+18m 安全圈）': 'Reef-Cove Wharf (+18m Safe Zone)',
  '東台風車鹽田鎮（+30m 安全圈）': 'Windmill Saltworks (+30m Safe Zone)',
  '南東岬角大燈塔（+38m）': 'SE Cape Great Lighthouse (+38m)',
  '南峽潮鐘環礁（+5m）': 'South Tide-Bell Atolls (+5m)',
  '白殼峽谷・退潮灘地': 'Crustflat Gorge · Tidal Flats',
  '西岸高地': 'West Highlands',
  '東岸高地': 'East Highlands',
  '避潮石龕': 'Shelter Niche',

  // Surfaces from world-gorge.js / disc/index.js
  '防滑玄武岩板': 'Grippy Basalt',
  '結晶鹽殼': 'Salt Crust',
  '濕黑鹽泥': 'Wet Salt Mud',
  '濕鹽苔古石道': 'Moss-Slick Causeway',
  '松脂木棧道': 'Pine-Tar Catwalk',
  '海霧鹽沼淺泥': 'Fen Silt',
  '防鏽鋼桁架台': 'Steel Truss Deck',
  '浸水鹽灘': 'Flooded Crustflat',
  '草地': 'Grassland',
  '木棧板': 'Timber Deck',
  '石板': 'Flagstone',
  '淺灘': 'Shallows',
  '退潮泥灘': 'Ebb Mudflat',
  '潮痕岩坡': 'Tidal Rock Slope',
  '夯土路': 'Packed Dirt Road',
  '田地': 'Farmland',
  '林地松針': 'Pine Needles',
  '岩坡': 'Rocky Slope',
  '礁霧蜥黏液地（friction 0.22！）': 'Monitor Slime (μ=0.22!)',

  // Niches from world-gorge.js
  '北避潮石龕（+20m）': 'North Shelter Niche (+20m)',
  '中央避潮石龕（+20m）': 'Central Shelter Niche (+20m)',
  '南避潮石龕（+20m）': 'South Shelter Niche (+20m)',
  '東4號避潮石龕（+20m）': 'East #4 Shelter Niche (+20m)',
  '北避潮石龕': 'North Shelter Niche',
  '中避潮石龕': 'Central Shelter Niche',
  '南避潮石龕': 'South Shelter Niche',
  '東4避潮石龕': 'East #4 Shelter Niche',

  // Stairs from world-gorge.js
  '[E] 走塔內旋梯下到海門拱道（低潮堤道）': '[E] Take tower spiral stairs down to Seagate Arch (Causeway)',
  '[E] 走塔內旋梯登上海門城牆步道（+22m）': '[E] Climb tower spiral stairs to Seagate Rampart (+22m)',
  '[E] 走岩中石階下到海門城牆步道（+22m）': '[E] Take rock-cut steps down to Seagate Rampart (+22m)',
  '[E] 走岩中石階登上西崖牧道（+46m）': '[E] Climb rock-cut steps up to West Cliff Pasture (+46m)',

  // Chests, nodes, shrines, stories, facilities, boards, dummies from frozen files
  '鹽市後巷補給箱': 'Salt Market Alley Supply Chest',
  '棧橋頭轉角鐵箱': 'Boardwalk Corner Iron Chest',
  '斷崖北端鹽蝕寶箱': 'North Cliff Salt-Worn Chest',
  '鹽沼岸邊遺箱': 'Fen-Edge Forgotten Chest',
  '舊潮閘殘跡暗箱': 'Old Sluice Hidden Chest',
  '海閘前哨補給箱': 'Sluice Outpost Supply Chest',
  '北西古閘殘骸鐵箱': 'NW Ruins Iron Chest',
  '風車鹽田儲藏箱': 'Windmill Saltworks Stash',
  '南東岬角守燈箱': 'SE Cape Keeper’s Chest',

  '潮蝕沉鐵（退潮露出）': 'Tide-Worn Sunken Iron (Low Tide)',
  '粗鹽結晶簇': 'Coarse Salt Crystal Cluster',
  '峽灣厚殼貝': 'Thick-Shelled Fjord Clam',
  '崖風鹽晶': 'Cliff-Wind Salt Crystal',
  '風蝕鐵礦晶': 'Weathered Iron Ore Vein',
  '高崖海貝堆': 'High-Cliff Shell Heap',
  '霜白鹽晶簇': 'Frost-White Salt Cluster',
  '石龕旁鐵鹽礦': 'Niche-Side Iron-Salt Ore',
  '南龕潮間貝群': 'South Niche Tidal Clams',
  '鹹霧驅寒藥草': 'Brine-Mist Warming Herb',
  '海沼苦鹽草': 'Marsh Bitter-Salt Herb',

  '荒廢舊潮閘': 'Abandoned Old Sluice',
  '生鏽的青銅閘門卡在岩縫中，上面刻著舊時代的水位警線——這裡比現在的峽灣高出足足三公尺。': 'A rusted bronze gate wedged into the rock, marked with an old tide line three full meters higher than today’s fjord.',
  '斷裂的舊吊籠': 'Shattered Old Cable-Cage',
  '第一代懸索測試的殘骸。斷口整齊得不像是生鏽斷裂，倒像是強風中急剎扯斷了主索。': 'Wreckage from the first cableway trials. Too clean a break for rust—looks like an emergency brake snapped the main strand in a gale.',
  '翻覆的運鹽車': 'Overturned Salt Cart',
  '輪軸還卡著白色結晶鹽塊，車板上留著匆忙逃避怒潮時抓出的指痕，旁邊散落幾隻空鹽袋。': 'Salt crust jams the axle. Scratched finger marks line the wagon bed where someone bolted ahead of the bore, leaving empty sacks behind.',
  '廢棄鹽工棚': 'Abandoned Salters’ Shed',
  '棚頂還掛著褪色的紅布條——當年鹽工在這裡避過驟雨，牆上炭筆寫著：「鐘響兩聲就別下鹽灘」。': 'Faded red cloth still hangs from the eaves. Charcoal scrawled on the wall reads: "Two bells means stay off the flats."',
  '沉船肋骨': 'Shipwreck Ribs',
  '扭曲的松木船骨半埋進鹹泥裡，船底沾滿早已乾裂的白殼鹽霜。沒有人記得哪條船曾駛進過這座內陸峽灣。': 'Twisted pine ribs half-buried in brine mud, crusted in cracked salt. Nobody remembers a ship ever sailing this inland fjord.',
  '南岬舊洩水閘': 'South Cape Old Spillway',
  '早已堵塞的副洩水閘，閘輪覆滿海苔與鹽晶，據老鹽婦說這是封測時期留下的舊排水道。': 'A silted-up spillway choked with moss and salt crust. Old salters swear it’s a leftover drain from the beta test.',

  '索爾特崖鹽市集': 'Saltledge Salt Market',
  '鹽工休息棚（回復/存檔）': 'Salters’ Rest Shelter (Heal / Save)',
  '修理補給台': 'Repair & Sharpening Bench',
  '東岸渡口候船棚': 'East Cableway Waiting Shed',
  '峽谷中段觀測樁': 'Mid-Canyon Tide Marker',
  '高架木橋頭觀景台': 'Timber Bridge Overlook',
  '海門要塞・城牆步道': 'Seagate Fortress · Rampart Walk',
  '克萊斯戰前觀測點': 'Crassus Pre-Raid Lookout',
  '方向里程碑': 'Road Signpost',

  '距西岸布萊恩港約 70m、距北端沉潮海閘塔約 84m。注意腳下濕鹽苔石道極滑，急漲前請向東西避潮石龕靠攏。': 'About 70m from Brinehold and 84m from Sunken Sluice. Watch your footing on the slick moss causeway, and move toward the cliff niches before the surge.',
  '由此向北可遠眺錨石站營火、海門要塞與後方的沉潮海閘塔。木橋跨過海蝕凹洞，受強側風影響，下方灘地只在低潮時露出通行窗。': 'Anchorpost’s campfires, Seagate Fortress, and Sunken Sluice lie ahead. Expect strong crosswinds across the timber bridge; the flats below open only at low tide.',
  '腳下就是海門拱道，低潮時堤道從這裡穿過去。往北看得到沉潮海閘塔，往南是整條鹽峽、兩岸棧道與懸索吊籠。東端直通錨石站，西端的岩中石階通往西崖牧道。': 'Seagate Arch runs directly below—the low-tide causeway cuts right through it. Sunken Sluice stands to the north; the whole fjord and cableway stretch south. East leads to Anchorpost, west steps climb to the pasture.',
  '【戰前情報】守層 Boss「斷潮重螯・克萊斯」有三段水位變化（0.2m→0.9m→4.2m）。滿潮時務必退上四座 +5.5m 鹽柱懸台，等牠右爪卡柱 3.2s 再全力反擊！': '[Raid Brief] Crassus the Tide-Breaker shifts water across three stages (0.2m → 0.9m → 4.2m). At high tide, climb the +5.5m suspended platforms and wait for its 3.2s Pillar-Smash stuck claw!',

  '路標：往西為懸索渡口（跨度 116m）｜往北為高架木橋 38m｜往東為採鹽曬場': 'Sign: West to Cableway (116m span) | North 38m to Timber Bridge | East to Salt Pans',
  '方向牌：↖ 高架木橋 22m → 北岬錨石站 102m ｜ ↓ 索爾特崖採鹽村 24m': 'Sign: ↖ Timber Bridge 22m → Anchorpost 102m | ↓ Saltledge 24m',
  '方向牌：↑ 高架木橋往錨石站 88m / 海閘塔 130m ｜ ↓ 索爾特崖 36m（橋上注意強側風）': 'Sign: ↑ Timber Bridge to Anchorpost 88m / Sluice 130m | ↓ Saltledge 36m (mind crosswinds)',
  '方向牌：↑ 錨石站 11m ｜ ← 海門城牆步道（穿過兩座城樓往西崖牧道；塔內旋梯可下到低潮堤道）': 'Sign: ↑ Anchorpost 11m | ← Seagate Rampart (to West Cliff Pasture; spiral stairs down to Causeway)',
  '里程碑：白殼鹽灘中段｜↑ 沉潮海閘塔 120m ｜ ↓ 鋼柱潮穴 118m': 'Milestone: Mid Crustflat | ↑ Sunken Sluice 120m | ↓ Rivet-Pillar Hollow 118m',
  '方向牌：↓ 俯瞰海霧鹽沼（由東北方斷崖階梯經白殼鹽灘可抵達鹽沼藥草區）': 'Sign: ↓ Overlooking Brine-Mist Fen (take NE cliff stairs across Crustflat to reach the fen)',
  '方向牌：↑ 穿過海門拱道往沉潮海閘塔前庭（Boss 巢穴警告：斷潮重螯・克萊斯）': 'Sign: ↑ Through Seagate Arch to Sunken Sluice Forecourt (Boss Warning: Crassus the Tide-Breaker)',

  '[E] 閱讀方向牌': '[E] Read Signpost',
  '[E] 檢視潮位刻度柱／校準潮鐘': '[E] Check Tide Gauge / Calibrate Bell',
  '[E] 逛「索爾特崖鹽市集」快速補給': '[E] Browse Saltledge Market Bundle',
  '[E] 在「鹽工休息棚」休息回血並存檔': '[E] Rest & Save at Salters’ Shelter',
  '[E] 修理補給台（免費磨刃回滿耐久）': '[E] Repair Bench (Free Sharpening to 100%)',
  '[E] 查看東岸渡口候船班次表': '[E] Check East Cableway Timetable',
  '[E] 觀測峽谷中段潮線指引': '[E] Read Mid-Canyon Tide Guide',
  '[E] 眺望鹽峽全景與指引': '[E] View Fjord Overlook Guide',
  '[E] 從城牆上眺望鹽峽': '[E] Survey Fjord from Rampart',
  '[E] 檢視克萊斯戰前情報': '[E] Read Crassus Raid Brief',

  '老鹽婦・瑪琳': 'Old Salter Marin',
  '「索爾特崖曬出的粗鹽比主城便宜三成。想買煙燻魚排或鹽漬餌筐，直接點市集攤位就行啦！」': '“Coarse salt dried here at Saltledge runs thirty percent cheaper than in town. Need smoked fillets or crab bait? Just check the market stall.”',
  '候船管理員・托倫': 'Ferry Master Torren',
  '「吊籠跨過眼前這 116 公尺峽口只要十幾秒，不過陣風超過 14 m/s 瑪爾塔那頭就會拉紅旗停駛。」': '“Takes barely fifteen seconds for the cage to cross this 116-meter gap—unless gusts top 14 m/s. Then Marta runs up the red flag and locks the brake.”',

  '布萊恩港・公會懸賞佈告欄': 'Brinehold · Guild Bounty Board',
  '海風市集・公會任務佈告欄': 'Sea-Breeze Bazaar · Quest Board',
  '索爾特崖・委託佈告欄': 'Saltledge · Notice Board',
  '錨石站・攻略組前線看板': 'Anchorpost · Frontline Raid Board',
  '訓練木人・甲': 'Training Dummy A',
  '訓練木人・乙（重裝）': 'Training Dummy B (Armored)',
  '訓練木人・丙': 'Training Dummy C'
};

/** Translate a string that may come from a frozen module (exact lookup or dynamic wrapper). */
export function trFrozen(zh) {
  if (!isEn() || typeof zh !== 'string' || !zh) return zh;
  if (Object.hasOwn(FROZEN_EN, zh)) return FROZEN_EN[zh];
  let m;
  if ((m = zh.match(/^\[E\] 採集「(.+)」$/))) return `[E] Gather ${trFrozen(m[1])}`;
  if ((m = zh.match(/^\[E\] 開啟寶箱「(.+)」$/))) return `[E] Open Chest: ${trFrozen(m[1])}`;
  if ((m = zh.match(/^\[E\] 靠泊「(.+)」避潮祈安$/))) return `[E] Shelter at ${trFrozen(m[1])}`;
  if ((m = zh.match(/^\[E\] 調查「(.+)」$/))) return `[E] Inspect ${trFrozen(m[1])}`;
  if ((m = zh.match(/^\[E\] 與「(.+)」交談$/))) return `[E] Talk to ${trFrozen(m[1])}`;
  if ((m = zh.match(/^\[E\] 瀏覽「(.+)」$/))) return `[E] Read ${trFrozen(m[1])}`;
  if ((m = zh.match(/^(.+)（海拔 (-?\d+) m(・安全圈)?）$/))) {
    const placeName = Object.values(OUTER_PLACE_NAMES_EN).includes(m[1]) ? m[1] : trFrozen(m[1]);
    return `${placeName} (Elev. ${m[2]}m${m[3] ? ' · Safe Zone' : ''})`;
  }
  return zh;
}

/** Translate a shrine label or place name from world-fill / world-gorge. */
export function trShrineLabel(zh) {
  if (!isEn() || !zh) return zh;
  if (Object.hasOwn(FROZEN_EN, zh)) return FROZEN_EN[zh];
  return zh
    .replace('避潮小祠', 'Tide-Shelter Shrine')
    .replace('高崖避潮點', 'High-Cliff Refuge')
    .replace('東岸', 'East ')
    .replace('西岸', 'West ')
    .replace('北岬', 'North Cape ')
    .replace('南岬', 'South Cape ');
}
