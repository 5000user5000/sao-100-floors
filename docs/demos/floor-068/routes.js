// Floor 068 · MIT · AI-assisted · @5000user5000
export const en = new URLSearchParams(location.search).get('lang') === 'en';
export const t = (zh, english) => en ? english : zh;
export const areas = {
  hearth: t('餘燼聚落', 'Ember Settlement'),
  square: t('彩窗廣場', 'Glass Plaza'),
  court: t('育幼庭', 'Nursery Court'),
  tower: t('白塔', 'White Tower'),
  well: t('舊井街', 'Old Well Street'),
  archive: t('名冊庫', 'Registry'),
  vault: t('千名墓廊', 'Gallery of Names'),
  bridge: t('年祭橋', 'Procession Bridge'),
  hall: t('中央聖堂・前廳', 'Sanctuary Vestibule'),
};

// Shared by the paving, collision surface and map. North is -Z.
// A sloped walk runs from its south or inner edge toward its destination.
export const paths = [];
function path(area, left, right, north, south, height, rise = 0, across = false) {
  paths.push({ area, left, right, north, south, height, rise, across });
}
path('hearth', -4, 4, 12, 18, 1, -1);
path('square', -10, 10, -7, 12, 0);
for (const side of [-1, 1]) {
  const lower = side < 0;
  const approach = lower ? 'well' : 'court';
  path(approach, lower ? -21 : 10, lower ? -10 : 21, 2, 6, 0, side * 4, true);
  path(approach, lower ? -27 : 21, lower ? -21 : 27, 2, 7, side * 4);
  path(approach, lower ? -27 : 21, lower ? -21 : 27, -10, 2, side * 4, side * 4);
  path(lower ? 'archive' : 'tower', lower ? -27 : 7, lower ? -7 : 27, -17, -10, side * 8);
}
path('vault', -26, -21, -28, -17, -8, -4);
path('vault', -29, -18, -36, -28, -12);
path('bridge', -2.5, 2.5, -17, -7, 0);
path('hall', -6, 6, -27, -17, 0);

export function elevation(p, x, z) {
  const fraction = p.across ? (Math.abs(x) - 10) / 11 : (p.south - z) / (p.south - p.north);
  return p.height + fraction * p.rise;
}

export const sites = {
  glass: [0, 0, 2],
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

export function ground(x, z, open) {
  // Test the player footprint against the union, including seams between stairs.
  function surface(px, pz) {
    return paths.find(p => (open || p.area !== 'bridge') &&
      px >= p.left && px <= p.right && pz >= p.north && pz <= p.south);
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
  return progress;
}

export function both(s) {
  return s.f068_birth_rung && s.f068_rest_rung;
}

export function prompts(s) {
  return {
    glass: t('拂開窗上的灰', 'Brush the glass'),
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
  return t('循兩側石階，敲響雙鐘', 'Follow the east and west steps to both bells');
}
