// 招式影像的目錄。影片在資產倉的 floor-043/video/moves/，檔名是「角色-招式.mp4」。
export const filmOf = (foe, move) => `video/moves/${foe.id}-${move[0]}.mp4`;

const foe = (id, zh, en, moves) => ({ id, name: [zh, en], moves });
export const troupes = [
  {
    name: ['孤塔守層首領', 'Floor bosses'],
    foes: [
      foe('gorgon', '重枷惡魔・戈爾貢', 'Gorgon, the Chained Juggernaut', [
        ['guillotine', '斷頭台裂地斬', 'Guillotine Cleave'],
        ['fetter', '枷鎖拖劍回旋', 'Fettered Drag-Sweep'],
        ['plunge', '煉獄墜劍轟擊', 'Infernal Plunge'],
        ['unchain', '破枷深淵處決', 'Unchained Abyssal Execution'],
      ]),
      foe('seraphina', '折光雙刃・瑟拉菲娜', 'Seraphina, the Refracted Twin-Blades', [
        ['stigmata', '聖痕疾影刺', 'Stigmata Flash-Thrust'],
        ['pirouette', '銀翼回旋斬', 'Silver-Wing Pirouette'],
        ['cage', '盲目審判・十字劍牢', 'Blind Judgment: Crossed-Blade Cage'],
        ['chorale', '終焉聖詠・千羽亂舞', 'Final Chorale: Thousand-Feather Flurry'],
      ]),
      foe('azrael', '五行墮神・阿茲拉爾', 'Azrael, Sovereign of the Fivefold Abyss', [
        ['duplex', '瞬影・雙極十字斬', 'Flash Step: Twin-Pole Cross'],
        ['fivefold', '輪轉・五行裂空劍氣', 'Turning Wheel: Fivefold Rending Waves'],
        ['verdict', '聖魔・天墜斷罪劍', 'Heavenfall Verdict'],
        ['myriad', '終焉・神魔萬劍歸宗', 'Finale: Myriad Blades Return'],
      ]),
    ],
  },
  {
    name: ['五境野外首領', 'Field bosses'],
    foes: [
      foe('canggu', '朽林武尊・蒼骨', 'Canggu, Warlord of the Withered Grove', [
        ['cleave', '裂瓷重劈', 'Crushing Porcelain Cleave'],
        ['maelstrom', '鋸齒旋風斬', 'Serrated Bramble Maelstrom'],
        ['impale', '根須噬劍突', 'Root-Bound Impale'],
        ['sepulcher', '終焉劍技：萬木荒冢', 'Sepulcher of a Thousand Trees'],
      ]),
      foe('kael', '熾骸骨翼・凱爾薩斯', 'Kael’thas, the Cinder Adjudicator', [
        ['flash', '瞬燼・赤閃一文字', 'Flash Cinder'],
        ['flurry', '骨翼・繚亂劫火連斬', 'Wing-Bone Flurry'],
        ['cinder', '灰燼十字・斷罪炎刃', 'Ashen Cross'],
        ['zenith', '終焉・白骨焚天絕劍', 'Zenith of White Bone'],
      ]),
      foe('targon', '縛岩重刑官・塔爾貢', 'Targon, the Bound Earth Executioner', [
        ['cleave', '裂地重劈', 'Earthsplitter'],
        ['drag', '斷岳拖行斬', 'Mountain-Dragging Reave'],
        ['butt', '鎮魂柄刺', 'Soul-Pinning Butt'],
        ['tomb', '荒冢勾魂・崩山絕刑', 'Barrow Hook, Mountainfall Verdict'],
      ]),
      foe('gengjun', '鎏金重鎧龍・庚鈞', 'Geng Jun, the Gilded Foundry Dragon', [
        ['claw', '千鈞碎地爪', 'Thousand-Weight Claw'],
        ['rain', '百煉棘輪雨', 'Ratchet Rain'],
        ['wings', '鎏金鐵翼震', 'Gilded Wing Quake'],
        ['verdict', '庚金神罰・熔金重域', 'Verdict of Molten Gold'],
      ]),
      foe('serentis', '潮汐裁決者・塞壬提斯', 'Tide-Arbiter Serentis', [
        ['crescent', '弦月掠影斬', 'Crescent Skim'],
        ['riptide', '逆潮貫刺', 'Riptide Impale'],
        ['maelstrom', '漩流絞殺輪', 'Maelstrom Chakram'],
        ['moonfall', '朔月裁決墜', 'New Moon Guillotine'],
      ]),
    ],
  },
  {
    name: ['花海怪物', 'Meadow foes'],
    foes: [
      foe('chick', '囚羽雛怪', 'Caged Chick', [
        ['flurry', '雙刃亂擊', 'Sickle Flurry'],
        ['peck', '突刺喙擊', 'Lunging Peck'],
        ['rupture', '囚籠破裂', 'Cage Rupture'],
      ]),
      foe('gallows', '判罪鴉羽', 'Gallows Feather', [
        ['lash', '無常鎖擊', 'Fickle Chain'],
        ['incense', '暗影香薰', 'Shadow Incense'],
        ['dirge', '黑羽葬歌・骨籠禁錮', 'Black Feather Dirge'],
        ['draught', '冷晶過載抽吸', 'Cold-Crystal Draught'],
      ]),
      foe('puppet', '線軸木傀', 'Spool Puppet', [
        ['needles', '雙針突刺', 'Twin Needles'],
        ['threads', '紅線纏繞', 'Red Threads'],
        ['thimble', '頂針鐵頭功', 'Thimble Charge'],
      ]),
      foe('shears', '紅綢剪娘', 'Crimson Shears', [
        ['cross', '交錯雙剪', 'Cross Shears'],
        ['needles', '飛針亂舞', 'Needle Storm'],
        ['execution', '織命絞殺', 'Thread-Cutter'],
        ['decoy', '金蟬脫殼', 'Shed Shell'],
      ]),
      foe('fawn', '星盤幼鹿', 'Astrolabe Fawn', [
        ['gore', '黑角突刺', 'Obsidian Gore'],
        ['stomp', '銅蹄重踏', 'Bronze Stomp'],
        ['rush', '過載衝鋒', 'Overload Rush'],
        ['resonance', '共鳴報信', 'Resonant Call'],
      ]),
      foe('stag', '蝕星重甲鹿神', 'Eclipse Armoured Stag', [
        ['moon', '弦月橫掃・極星貫刺', 'Crescent Sweep & Polar Thrust'],
        ['compass', '羅盤回旋斬', 'Compass Whirl'],
        ['orbit', '星軌引力場', 'Orbital Well'],
        ['starlight', '星芒射線', 'Starlight Ray'],
        ['ratchet', '時序格擋', 'Ratchet Guard'],
      ]),
      foe('hound', '白瓷獵犬', 'Porcelain Hound', [
        ['claws', '鋼爪連撓', 'Steel Claw Flurry'],
        ['pounce', '蓄力撲咬', 'Coiled Pounce'],
        ['hunt', '狩獵協同', 'Pack Hunt'],
      ]),
      foe('lancer', '白瓷王庭槍騎', 'Porcelain Royal Lancer', [
        ['court', '王庭槍術三段', 'Royal Court Spearplay'],
        ['star', '貫星突刺', 'Star-Piercer'],
        ['ribs', '王冠威儀・肋甲格擋', 'Rib-Plate Guard'],
      ]),
      foe('vialbug', '雙針藥罐蟲', 'Twin-Needle Vialbug', [
        ['jab', '雙針穿刺', 'Twin Jab'],
        ['mist', '琥珀毒霧', 'Amber Mist'],
        ['rupture', '藥罐破裂', 'Vial Rupture'],
      ]),
      foe('hornet', '鎏金蜂蠍督軍', 'Gilded Hornet-Scorpion Warlord', [
        ['royal', '皇室雙劍連刺', 'Royal Twin Thrusts'],
        ['sting', '蠍尾致命蟄擊', 'Lethal Sting'],
        ['skim', '琥珀掠影突襲', 'Amber Skim'],
        ['overdose', '雙瓶超載注入', 'Twin-Vial Overdose'],
      ]),
    ],
  },
];
export const foes = troupes.flatMap((t) => t.foes);
