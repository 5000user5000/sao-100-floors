// Floor 068 · MIT · AI-assisted · @5000user5000
export const en = new URLSearchParams(location.search).get('lang') === 'en';
export const t = (zh, english) => en ? english : zh;
export const areas = {
  hearth: t('餘燼聚落', 'Ember Settlement'),
  square: t('彩窗廣場', 'Glass Plaza'),
  court: t('育幼庭', 'Nursery Court'),
  tower: t('白塔', 'White Tower'),
  well: t('舊井街', 'Old Well Street'),
  yard: t('井南糧院', 'Granary Yard'),
  nave: t('井下聖堂', 'Buried Nave'),
  archive: t('名冊庫', 'Registry'),
  vault: t('千名墓廊', 'Gallery of Names'),
  bridge: t('年祭橋', 'Procession Bridge'),
  hall: t('中央聖堂・前廳', 'Sanctuary Vestibule'),
  sanctum: t('安息廳', 'Hall of Rest'),
};

// Shared by the paving, collision surface and map. North is -Z.
// A sloped walk runs from its south or west edge toward its destination.
export const paths = [];
function path(area, left, right, north, south, height, rise = 0, across = false) {
  paths.push({ area, left, right, north, south, height, rise, across });
}
path('hearth', -4, 4, 12, 18, 1, -1);
path('hearth', -5, 5, 18, 24, 1);
path('square', -10, 10, -7, 12, 0);
for (const side of [-1, 1]) {
  const lower = side < 0;
  const approach = lower ? 'well' : 'court';
  path(approach, lower ? -21 : 10, lower ? -10 : 21, 2, 6, lower ? -4 : 0, 4, true);
  path(approach, lower ? -27 : 21, lower ? -21 : 27, 2, lower ? 11 : 7, side * 4);
  path(approach, lower ? -27 : 21, lower ? -21 : 27, -10, 2, side * 4, side * 4);
  path(lower ? 'archive' : 'tower', lower ? -27 : 7, lower ? -7 : 27, -17, -10, side * 8);
}
path('nave', -21, -4, 7, 11, -4, -6, true);
path('nave', -4, 4, -4, 11, -10);
path('yard', -29, -19, 11, 21, -4);
path('vault', -26, -21, -28, -17, -8, -4);
path('vault', -29, -18, -36, -28, -12);
path('bridge', -2.5, 2.5, -17, -7, 0);
path('hall', -6, 6, -40, -17, 0);
path('hall', -3.2, 3.2, -45, -40, 0);
path('sanctum', -21.4, 21.4, -83.4, -45, 0);

export function elevation(p, x, z) {
  const fraction = p.across ? (x - p.left) / (p.right - p.left) : (p.south - z) / (p.south - p.north);
  return p.height + fraction * p.rise;
}

export const sites = {
  oven: [-2.65, 1, 21.8],
  desk: [2.65, 1, 21.8],
  tracks: [-24, -4, 11],
  dagan: [-7.1, 0, 9.1],
  edict: [-4.75, 0, -5.1],
  barefoot: [3.75, 0, -4.75],
  heights: [22.62, 4, 2.45],
  slit: [25.7, 8, -11.6],
  glass: [0, 0, 2],
  lookUp: [0, -10, 3.5],
  mason: [-25.8, -4, 5.65],
  name: [-21.15, -9.45, -21],
  number: [-25.92, -11.27, -26],
  bridge: [0, 0, -6],
  birth: [15, 8, -14],
  ladder: [8.5, 8, -11],
  climb: [8.5, 0, -6],
  door: [-17, -8, -12.7],
  pin: [-17, -8, -14.1],
  lift: [-8.5, -8, -11],
  descend: [-8.5, 0, -6],
  rest: [-23.5, -12, -33],
  watch: [-5.35, 0, -35.2],
  line: [0, 0, -43.4],
  page: [0, 0.72, -80.1],
  stair: [0, 0.72, -82.2],
};

// Rest points. A fire keeps the way you came by; falling in battle returns you to the last one.
export const fires = {
  hearth: { at: [-3.9, 1, 18.9], stand: [-0.7, 1, 18.7], turn: 0 },
  registry: { at: [-26.1, -8, -13.4], stand: [-24.6, -8, -13.2], turn: -1.5, flag: 'f068_fire_registry' },
  hall: { at: [4.5, 0, -21.9], stand: [2.9, 0, -21.6], turn: 0.4, flag: 'f068_fire_hall' },
};

export const inscriptions = {
  mason: {
    title: t('石匠・洛恩', 'Lorn, stonemason'),
    lines: en
      ? ['He built this well.', 'In summer he soaked', 'his feet in it, scrambling', 'for his boots at the', 'rattle of a pail.']
      : ['他砌了這口井。', '夏天總把腳泡在井水裡，', '聽見提桶聲', '才慌忙穿鞋。'],
  },
  name: { title: t('伊芙', 'Ive'), note: t('姓名下面該刻編號的地方，被人磨平了。', 'Below the name, where a number belongs, the stone has been ground flat.') },
  number: { title: '417', note: t('待補刻姓名。', 'Name to be added.'),
    answered: t('底下多了兩個字：伊芙。刻得太深，有點歪。\n石粉還是白的。', 'One word has been added beneath: Ive. Cut too deep, and not quite level.\nThe stone dust is still white.') },
  edict: {
    title: t('封橋贖罪敕', 'Edict of the Closed Bridge'),
    lines: en
      ? ['The ash is a judgement', 'upon the whole city.', 'Let the south bank kneel', 'here. When its guilt is', 'spent the bridge will fall.']
      : ['灰寒天降，罰及全城。', '南岸之民，跪此思過。', '罪盡之日，橋自當落。', '', '　　　　　■■■　■'],
    note: t('「灰寒天降，罰及全城。南岸之民，跪此思過。罪盡之日，橋自當落。」落款被人用鑿子刮掉了。',
      '“The ash is a judgement. Let the south bank kneel here until its guilt is spent.” The signature has been chiselled away.'),
  },
  watch: {
    title: t('值更規', 'Rule of the Watch'),
    lines: en
      ? ['When the watch gives', 'the hour, the sky brightens.', 'When the roll is answered,', 'the watch may be relieved.', 'Leave no one unanswered.']
      : ['值更者報時，天乃明。', '名冊點畢，方可交班。', '不得留一人未應。'],
    note: t('「值更者報時，天乃明。名冊點畢，方可交班。不得留一人未應。」',
      '“When the watch gives the hour, the sky brightens. When the roll is answered, the watch may be relieved. Leave no one unanswered.”'),
  },
  heights: { bare: true, title: t('門框', 'Door frame'),
    note: t('一道道刻痕記著孩子的身高。最矮的一道在膝蓋旁邊：「伊芙，四歲」。往上沒有再刻。',
      'Notches record how tall the children grew. The lowest is beside your knee: “Ive, four.” Nothing is cut above it.') },
  barefoot: { bare: true, title: t('跪在最前排的人', 'The man in the front row'),
    note: t('他光著腳，腳底全是石粉。懷裡護著一雙新刻的木鞋，很小，還沒有人穿過。',
      'He is barefoot, his soles white with stone dust. He is sheltering a new pair of wooden shoes. They are very small. No one has worn them.'),
    morning: t('別人都站起來了，只有他還跪著。他把那雙小鞋擺到前面，鞋尖朝著亮的地方。',
      'The others have risen. He alone still kneels. He has set the little shoes down in front of him, toes to the light.'),
    answered: t('別人都站起來了，只有他還跪著，嘴唇在動，一遍一遍，像在練習一個很久沒說的名字。\n那雙小鞋擺在他面前，鞋尖朝著亮的地方。',
      'The others have risen. He alone still kneels, lips moving, over and over, as if practising a name he has not said for a long time.\nThe little shoes stand in front of him, toes to the light.') },
};

export function ground(x, z, height, open) {
  // Test the player footprint against the union, including seams between stairs.
  function surface(px, pz) {
    return paths.find(p => (open || p.area !== 'bridge') &&
      px >= p.left && px <= p.right && pz >= p.north && pz <= p.south &&
      Math.abs(elevation(p, px, pz) - height) < 0.5);
  }
  const p = surface(x, z);
  if (!p) return;
  for (const dx of [-0.36, 0.36]) {
    for (const dz of [-0.36, 0.36]) {
      if (!surface(x + dx, z + dz)) return;
    }
  }
  for (const id of ['birth', 'rest']) {
    const [cx, , cz] = sites[id];
    if (Math.hypot(cx - x, cz - z) < 1.55) return;
  }
  return p;
}

export function initial() {
  return {
    f068_ladder_down: false, f068_lift_ready: false, f068_birth_free: false,
    f068_pin: '門栓', f068_birth_rung: false, f068_rest_rung: false,
    f068_hound_cleared: false, f068_paper: false, f068_rubbing: false, f068_lorn: false,
    f068_heights: false, f068_registry: false,
    f068_fire_registry: false, f068_fire_hall: false, f068_met_dagan: false,
    reached: false, f068_mourner_defeated: false, f068_relieved: false,
  };
}

export function readProgress(key) {
  const progress = initial();
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    for (const name in progress) {
      if (typeof saved?.[name] === 'boolean' && name !== 'f068_pin') progress[name] = saved[name];
    }
    if (['已取出', '已裝回'].includes(saved?.f068_pin)) progress.f068_pin = saved.f068_pin;
  } catch {
    return progress;
  }
  if (!progress.f068_birth_free) progress.f068_birth_rung = false;
  if (progress.f068_pin !== '已裝回') progress.f068_rest_rung = false;
  if (!both(progress)) progress.reached = false;
  if (!progress.reached) progress.f068_mourner_defeated = false;
  if (!progress.f068_mourner_defeated) progress.f068_relieved = false;
  if (!progress.f068_rubbing) progress.f068_lorn = false;
  return progress;
}

export function both(s) {
  return s.f068_birth_rung && s.f068_rest_rung;
}

// Two halves of one record: a height cut into a door frame, and a line in the registry.
export function knowsIve(s) {
  return s.f068_heights && s.f068_registry;
}

export function prompts(s) {
  return {
    oven: s.f068_rubbing && !s.f068_lorn ? t('把拓片拿給米拉', 'Give Mira the rubbing') : t('和米拉說話', 'Talk to Mira'),
    desk: t('找拓碑師奧倫', 'Speak to Oren'),
    tracks: s.f068_hound_cleared ? t('循爪印再戰獵犬', 'Follow tracks to fight again') : '',
    glass: t('拂開窗上的灰', 'Brush the glass'),
    lookUp: t('仰望彩窗', 'Look up through the glass'),
    mason: s.f068_rubbing ? t('讀井旁的碑文', 'Read the well tablet') : t('拓下井旁的碑文', 'Copy the well tablet'),
    name: t('拂去碑上的石粉', 'Brush dust off the stone'),
    number: t('查看末排的編號', 'Read the last row'),
    bridge: t('查看橋鎖', 'Inspect locks'),
    birth: s.f068_birth_free ? t('敲響初誕之鐘', 'Ring the Birth bell') : t('扳開結冰的舊扣', 'Release the frozen clasp'),
    ladder: s.f068_ladder_down ? t('攀下垂梯', 'Climb down') : t('放下垂梯', 'Lower ladder'),
    climb: s.f068_ladder_down ? t('攀上白塔', 'Climb to tower') : '',
    pin: s.f068_pin === '門栓' ? t('抽出門栓', 'Draw the bolt') : t('翻閱名冊', 'Read the registry'),
    door: s.f068_pin !== '門栓' ? '' : t('推門', 'Push the door'),
    dagan: t('和達根說話', 'Speak to Dagan'),
    edict: t('讀橋頭的敕碑', 'Read the edict'),
    barefoot: t('看看最前排的人', 'Look at the front row'),
    heights: t('看門框上的刻痕', 'Look at the notches'),
    slit: t('湊近望遠筒', 'Look through the spyglass'),
    watch: t('讀值更規', 'Read the rule of the watch'),
    page: s.f068_mourner_defeated ? t('翻開名冊最後一頁', 'Open the last page') : '',
    stair: s.f068_mourner_defeated ? t('推開往上的門', 'Try the stair to Floor 69') : '',
    lift: s.f068_lift_ready ? t('升回廣場', 'Ride to plaza') : t('接合升降梯配重', 'Engage counterweight'),
    descend: s.f068_lift_ready ? t('降至名冊庫', 'Ride to registry') : '',
    rest: s.f068_pin === '已裝回' ? t('敲響長眠之鐘', 'Ring the Rest bell')
      : s.f068_pin === '已取出' ? t('裝回缺角銷軸', 'Fit the notched pin') : t('檢查缺角鐘架', 'Inspect bell socket'),
    line: s.f068_mourner_defeated ? '' : t('越過白線', 'Cross the white line'),
  };
}

export function objective(p, s) {
  if (s.f068_mourner_defeated) {
    if (s.f068_rubbing && !s.f068_lorn && p === 'hearth') return t('把洛恩的拓片帶到爐邊', 'Bring the rubbing to the oven');
    return p === 'sanctum' ? t('往上的門開了', 'The stair to Floor 69 is open') : t('夜班交下去了　·　往上的門開著', 'The watch is handed on · The way up is open');
  }
  if (p === 'hearth') return s.f068_lorn ? t('爐邊的倒字　·　已完成', 'Upside Down · Complete')
    : s.f068_rubbing ? t('把洛恩的拓片帶到爐邊', 'Bring the rubbing to the oven')
    : s.f068_paper ? t('去西側舊井街，拓下井旁的碑文', 'Copy the tablet beside the old well')
    : t('到爐邊找米拉，或向北上廣場', 'Speak to Mira or go north to the plaza');
  if (p === 'yard') return t('向北回舊井街', 'Go north to Old Well Street');
  if (s.f068_rubbing && !s.f068_lorn) {
    if (p === 'well') return t('從井邊沿東側石階回廣場，再向南到聚落', 'Take the east steps from the well to the plaza, then head south to the settlement');
    if (p === 'square') return t('向南到餘燼聚落，把拓片交給米拉', 'Head south to the Ember Settlement and bring the rubbing to Mira');
  }
  if (p === 'well' && s.f068_paper && !s.f068_rubbing) return t('井旁有塊記載石匠生平的碑', 'Find the mason’s tablet beside the well');
  if (p === 'nave') return t('沿長椅走到藍光下，原路可回舊井街', 'Find the blue light. Retrace the west stairs to the well.');
  if (s.reached) return t('已抵達前廳　·　白線之後，它還在點名', 'Vestibule reached · Beyond the line it is still calling the roll');
  if (p === 'hall') return t('把火點起來，再越過白線', 'Light the brazier, then cross the white line');
  if (both(s) && p !== 'tower' && p !== 'archive' && p !== 'vault') return t('越過年祭橋', 'Cross the bridge');
  if (p === 'tower') return s.f068_birth_rung ? t('塔西側的垂梯通往廣場', 'The west ladder returns to the plaza') : prompts(s).birth;
  if (p === 'court') return t('沿石階登上白塔', 'Follow the steps up to the tower');
  if (['archive', 'vault', 'well'].includes(p)) {
    if (s.f068_rest_rung) return t('搭名冊庫東側的升降梯返回', 'Return by the east registry lift');
    if (s.f068_pin === '門栓') return p === 'archive' ? t('門從裡面閂著。西邊的書架塌了一段', 'The door is barred from within. The shelves to the west have collapsed')
      : t('沿街下行，找名冊庫', 'Follow the street down to the registry');
    return t('往墓廊深處修復長眠之鐘', 'Restore the bell deep in the gallery');
  }
  if (s.f068_birth_rung) return t('向西下行，尋找長眠之鐘', 'Go west to the Rest bell');
  if (s.f068_rest_rung) return t('向東登高，尋找初誕之鐘', 'Go east to the Birth bell');
  return t('兩座鐘鎖著橋　·　東邊上塔，西邊下井', 'Two bells hold the bridge · East up the tower, west down the well');
}

// What the traveller carries. Read them in the pack; nobody explains them aloud.
export function pack(s, loaves) {
  const items = [[t('熱餅', 'Hot loaf') + ' × ' + loaves,
    t('米拉烤的。咬下去得停一停，燙。\n恢復生命。在任何一堆火旁都能再拿。\n\n整座城裡，只剩這個東西還天天出爐。',
      'Baked by Mira. You have to stop to bite it. It burns.\nRestores health. Refilled at any fire.\n\nThe only thing in this city still made fresh every day.')]];
  if (s.f068_lorn) items.push([t('特別小的餅', 'A very small loaf'),
    t('孩子捏的，比別的小一圈，留給洛恩。\n洛恩沒有來拿。孩子想了想，給了你。\n\n行囊裡的熱餅多一個。', 'Shaped by the child and saved for Lorn. He never came for it, so the child gave it to you.\n\nYou can carry one more loaf.')]);
  if (s.f068_pin === '已取出') items.push([t('缺角的門栓', 'Notched bolt'),
    t('青銅銷軸。缺口原本是為了扣住鐘架才銼的，後來有人拆下來，拿去閂門。\n\n它插在門的北面。你抽出它的時候，自己也站在北面。',
      'A bronze pin, notched to hold a bell. Someone took it down and used it to bar a door.\n\nIt was fitted on the north side. When you drew it, so were you.')]);
  if (s.f068_paper || s.f068_rubbing) items.push([s.f068_rubbing ? t('洛恩的拓片', 'Rubbing of Lorn') : t('拓紙與炭條', 'Paper and charcoal'),
    s.f068_rubbing ? t('「夏天總把腳泡在井水裡，聽見提桶聲，才慌忙穿鞋。」\n\n碑腳刻著兩隻鞋。一隻大的，一隻小的。', '“He soaked his feet in the well all summer, and scrambled for his boots at the sound of the pail.”\n\nTwo shoes are carved at the foot. One large, one small.')
      : t('奧倫裁的紙，剛好蓋住一塊碑。', 'Cut by Oren to fit one tablet exactly.')]);
  if (s.f068_heights) items.push([t('記下的刻痕', 'A copied notch'), t('「伊芙，四歲」。\n\n育幼庭的門框，離地不到一公尺。', '“Ive, four.”\n\nFrom the nursery door, less than a metre from the floor.')]);
  if (s.f068_registry) items.push([t('抄下的末行', 'The last line, copied'),
    t('「四一七。女，約四歲。在糧院找到。沒有人來認。」\n\n旁邊是另一個人的字：「不能寫『約』。問到為止。」', '“417. Girl, about four. Found in the granary. Unclaimed.”\n\nIn another hand: “Do not write *about*. Keep asking.”')]);
  if (s.f068_mourner_defeated) items.push([t('空白銘牌', 'Blank nameplate'),
    t('最後的送葬者當作臉戴著的牌子。邊框只刻了半圈。\n\n每個人的名字都由下一個人刻。輪到它的時候，已經沒有下一個人了。', 'The Last Mourner wore this for a face. Its border was finished only halfway round.\n\nEach name is cut by whoever comes next. When its turn came, there was no one next.')]);
  if (s.f068_relieved) items.push([t('大鐘的上鏈鑰', 'Winding key'),
    t('握柄磨得發亮，刻著一行小字：\n「天亮以後，請交給下一位。」', 'The grip is worn bright. Small letters read:\n“When it is light, please hand to the next.”')]);
  return items;
}
