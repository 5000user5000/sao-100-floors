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
path('hall', -6, 6, -27, -17, 0);

export function elevation(p, x, z) {
  const fraction = p.across ? (x - p.left) / (p.right - p.left) : (p.south - z) / (p.south - p.north);
  return p.height + fraction * p.rise;
}

export const sites = {
  oven: [-2.65, 1, 21.8],
  desk: [2.65, 1, 21.8],
  tracks: [-24, -4, 11],
  glass: [0, 0, 2],
  lookUp: [0, -10, 3.5],
  mason: [-25.8, -4, 5.65],
  name: [-21.15, -9.45, -21],
  number: [-25.92, -11.27, -26],
  bridge: [0, 0, -6],
  birth: [15, 8, -14],
  ladder: [8.5, 8, -11],
  climb: [8.5, 0, -6],
  pin: [-17, -8, -14],
  lift: [-8.5, -8, -11],
  descend: [-8.5, 0, -6],
  rest: [-23.5, -12, -33],
  line: [0, 0, -24],
};

export const inscriptions = {
  mason: {
    title: t('石匠・洛恩', 'Lorn, stonemason'),
    lines: en
      ? ['He built this well.', 'In summer he soaked', 'his feet in it, scrambling', 'for his boots at the', 'rattle of a pail.']
      : ['他砌了這口井。', '夏天總把腳泡在井水裡，', '聽見提桶聲', '才慌忙穿鞋。'],
  },
  name: { title: t('伊芙', 'Ive'), note: t('姓名下方，石面已磨平。', 'Below the name the stone is smooth.') },
  number: { title: '417', note: t('待補刻', 'Awaiting inscription') },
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
  for (const id of ['birth', 'rest', 'pin']) {
    const [cx, , cz] = sites[id];
    if (Math.hypot(cx - x, cz - z) < (id === 'pin' ? 0.95 : 1.55)) return;
  }
  return p;
}

export function initial() {
  return {
    f068_ladder_down: false, f068_lift_ready: false, f068_birth_free: false,
    f068_pin: '門栓', f068_birth_rung: false, f068_rest_rung: false,
    f068_hound_cleared: false, f068_paper: false, f068_rubbing: false, f068_lorn: false,
    reached: false,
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
  if (!progress.f068_rubbing) progress.f068_lorn = false;
  return progress;
}

export function both(s) {
  return s.f068_birth_rung && s.f068_rest_rung;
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
    pin: s.f068_pin === '門栓' ? t('抽出缺角銷軸', 'Pull notched pin') : t('翻閱名冊', 'Read the registry'),
    lift: s.f068_lift_ready ? t('升回廣場', 'Ride to plaza') : t('接合升降梯配重', 'Engage counterweight'),
    descend: s.f068_lift_ready ? t('降至名冊庫', 'Ride to registry') : '',
    rest: s.f068_pin === '已裝回' ? t('敲響長眠之鐘', 'Ring the Rest bell')
      : s.f068_pin === '已取出' ? t('裝回缺角銷軸', 'Fit the notched pin') : t('檢查缺角鐘架', 'Inspect bell socket'),
    line: s.reached ? '' : t('停在白線前', 'Stop at the white line'),
  };
}

export function objective(p, s) {
  if (p === 'hearth') return s.f068_lorn ? t('爐邊的倒字　·　已完成', 'Upside Down · Complete')
    : s.f068_rubbing ? t('把洛恩的拓片帶到爐邊', 'Bring the rubbing to the oven')
    : s.f068_paper ? t('去西側舊井街，拓下井旁的碑文', 'Copy the tablet beside the old well')
    : t('到爐邊找米拉，或向北回廣場', 'Speak to Mira or go north to the plaza');
  if (p === 'yard') return t('向北回舊井街', 'Go north to Old Well Street');
  if (s.f068_rubbing && !s.f068_lorn) {
    if (p === 'well') return t('從井邊沿東側石階回廣場，再向南到聚落', 'Take the east steps from the well to the plaza, then head south to the settlement');
    if (p === 'square') return t('向南到餘燼聚落，把拓片交給米拉', 'Head south to the Ember Settlement and bring the rubbing to Mira');
  }
  if (p === 'well' && s.f068_paper && !s.f068_rubbing) return t('井旁有塊記載石匠生平的碑', 'Find the mason’s tablet beside the well');
  if (p === 'nave') return t('沿長椅走到藍光下，原路可回舊井街', 'Find the blue light. Retrace the west stairs to the well.');
  if (s.reached) return t('雙鐘相應　·　已抵達前廳', 'Both bells answered · Vestibule reached');
  if (both(s) && p !== 'tower' && p !== 'archive' && p !== 'vault') return t('越過年祭橋，走到白線前', 'Cross the bridge to the white line');
  if (p === 'tower') return s.f068_birth_rung ? t('塔西側的垂梯通往廣場', 'The west ladder returns to the plaza') : prompts(s).birth;
  if (p === 'court') return t('沿石階登上白塔', 'Follow the steps up to the tower');
  if (['archive', 'vault', 'well'].includes(p)) {
    if (s.f068_rest_rung) return t('搭名冊庫東側的升降梯返回', 'Return by the east registry lift');
    if (s.f068_pin === '門栓') return t('在名冊庫的門上找缺角銷軸', 'Find the notched door pin in the registry');
    return t('往墓廊深處修復長眠之鐘', 'Restore the bell deep in the gallery');
  }
  if (s.f068_birth_rung) return t('向西下行，尋找長眠之鐘', 'Go west to the Rest bell');
  if (s.f068_rest_rung) return t('向東登高，尋找初誕之鐘', 'Go east to the Birth bell');
  return t('沿東西石階尋鐘　·　南邊是聚落', 'East & west to the bells · South to the hearth');
}
