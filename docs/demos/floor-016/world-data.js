// Floor 16 world data — values follow floors/floor-016 documents, no new inventions.
// Rainmarsh/crocodile content: community contribution @isc777 (Issue #112).
export const FLOOR16 = {
  floor: 16, nameZh: '鹽脈濕木與換殼隱者', nameEn: 'Salt Veins, Wetwood, and The Strike Hermit',
  level: [28, 32], diameterKm: 8.5, steelVisibility: 0.20,
  lighting: { noonKelvin: 5900, sunsetKelvin: 2750, fogColor: 0xd8e4dd },
  zones: [
    { id: 'veinwell', zh: '汲脈鎮', en: 'Veinwell Town', pos: [0, 0], tag: 'safe_zone', spawn: true },
    { id: 'saltcamp', zh: '鹽殼營地', en: 'Saltcrust Camp', pos: [-60, -60], tag: 'safe_zone', spawn: true },
    { id: 'wetwatch', zh: '濕木哨站', en: 'Wetwood Watch', pos: [70, 70], tag: 'safe_zone', spawn: true },
    { id: 'heatplain', zh: '鹽鏡熱原', en: 'Salt Mirror Heatplain', pos: [-70, -40], tag: 'field' },
    { id: 'wetwood', zh: '維納薩爾圖斯濕木林', en: 'Venasaltus Wetwood', pos: [80, 60], tag: 'field' },
    { id: 'rainmarsh', zh: '雨林沼澤子區', en: 'Wetwood Rainmarsh', pos: [95, 105], tag: 'field', credit: '@isc777 #112' },
    { id: 'labyrinth', zh: '鹽閘迷宮塔', en: 'Saltgate Labyrinth', pos: [115, 0], tag: 'labyrinth' },
  ],
  npcs: [
    { id: 'talia', zh: '塔莉亞·汲水', role: '水務官', pos: [4, 6], color: 0x3a7ca5, lines: ['配水表在廣場中央。最後一桶清水給誰，由你決定。', '水位帳本會隨測繪隊送往第 17 層。'] },
    { id: 'oren', zh: '奧倫·鹽秤', role: '鹽商', pos: [-6, 4], color: 0xc9a227, lines: ['假泉圖？那種東西害人不淺。真情報，價格好談。', '雲帆商隊的鹽從布萊恩港來，托比亞斯那條線。'] },
    { id: 'sia', zh: '希婭·根讀者', role: '濕木林嚮導（投擲刃與根索）', pos: [66, 64], color: 0x4a7c59, lines: ['聽根的聲音就知道水在哪。鳥鳴停了——沼澤鱷群在附近。', 'Dozuchi 掘鬆的根道別硬踩，踩空掉進乾洞。'] },
    { id: 'baru', zh: '巴魯·蒸餾師', role: '蒸餾匠人', pos: [8, -6], color: 0xb5651d, lines: ['清水是算出來的。鹽堵清掉，蒸餾棚就能擴產。', '我和 35 層的巴魯加沒關係，別搞混。'] },
  ],
  monsters: [
    { zh: '鹽殼跳蜥', lv: 28, pos: [-50, -30], color: 0xd9c9a3 }, { zh: '濕木根蛙', lv: 29, pos: [75, 55], color: 0x6a994e },
    { zh: '鹽塵獵犬', lv: 30, pos: [-65, -55], color: 0xa68a64 }, { zh: '濕木甲蟲', lv: 31, pos: [85, 75], color: 0x5f6c37 },
    { zh: '沼澤鱷群', lv: 31, pos: [92, 100], color: 0x386641, credit: '@isc777 #112' },
    { zh: '鱷魚王琦利克（野外菁英）', lv: 32, pos: [100, 112], color: 0x1b4332, elite: true, credit: '@isc777 #112' },
    { zh: '土蛟・雷萊納 Dozuchi（菁英）', lv: 32, pos: [88, 48], color: 0x7f5539, elite: true },
  ],
  questChain: [
    { id: 'last_barrel', zh: '《最後一桶清水》', npc: 'talia', flag: 'flag_f016_water_ration_reformed' },
    { id: 'rootmap', zh: '《濕木林的根脈地圖》', npc: 'sia', flag: 'flag_f016_wetwood_roots_repaired' },
    { id: 'false_spring', zh: '《鹽殼下的假泉》', npc: 'oren', flag: 'flag_f016_false_spring_exposed' },
    { id: 'empty_shell', zh: '《換殼者留下的空殼》', npc: 'baru', flag: 'flag_f016_hermit_shell_intel' },
  ],
  crossFloor: {
    fromF015: ['flag_f015_cableway_reinforced', 'flag_f015_salt_convoy_canyon_route'],
    response: 'flag_f016_caravan_water_route',
    toF017: 'flag_f016_water_ledger_to_f017',
  },
  boss: { zh: '換殼隱者', en: 'The Strike Hermit', hpBars: 5, phases: [[100, 60, '鹽殼'], [60, 25, '濕木殼'], [25, 0, '裸核']], telegraphMinS: 0.8, la: '汲脈長槍 Veinwell Spear', skill: 'skill-f016-vein-probe' },
};
