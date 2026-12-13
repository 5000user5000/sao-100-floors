import { mountAincradScene } from './aincrad-scene.js';

const REPO_URL = 'https://github.com/waterdolphinkiller/sao-100-floors';
const LANG = document.documentElement.dataset.lang === 'en' ? 'en' : 'zh';
const BASE = document.documentElement.dataset.base || '.';

const COPY = {
  zh: {
    floorTitle: (f) => `第 ${f.floor} 層：${f.name}`,
    canon: '⭐ 原著錨點層',
    free: '✨ 全球自由原創',
    upper: '未竟傳說空白區',
    ruby: '紅玉宮頂點',
    dtFloor: '樓層編號',
    dtArea: '圓盤直徑與面積',
    dtKeeper: '現任層主（Floor Keeper）',
    areaVal: (d, a) => `${d.toFixed(2)} km · 約 ${a} km²`,
    openKeeper: '虛位以待 — 等你來認領',
    noteHasFolder: '該樓層已建立結構化檔案骨架，包含地圖拓撲、Boss 機制、全感官環境參數（environment.yaml）與配樂規格。歡迎檢視並透過 PR 擴寫支線、NPC 與環境細節。',
    noteOpen: '此樓層目前仍為未開拓狀態。認領成為層主即可主導其生態、主城建築與守層 Boss，並可將自己的原創角色設為常駐 NPC。',
    btnView: (n) => `檢視第 ${n} 層檔案 ↗`,
    btnClaim: (n) => `認領第 ${n} 層成為層主 ↗`,
    btnPolicy: '設定修改規則',
    btnPlay: '🎮 Link Start · 複製 AI 試玩提示詞',
    btnPlay3D: '⚔️ Link Start · 進入 3D 實機試玩',
    btnPlayCopied: '✓ 已複製！貼給 AI 即可潛行試玩',
    claimTitle: (pad, name) => `[Floor Claim] 認領第 ${pad} 層：${name}`,
    statusText: (s, raw) => raw,
    cardAlt: (h) => `SAO 100 Floors 建造者 @${h} 狀態卡`,
    playPrompt: (f, pad) => [
      `【SYSTEM: LINK START — SAO 100 Floors 第 ${f.floor} 層沉浸模擬】`,
      `你現在是艾恩葛朗特世界模擬引擎（GM），請嚴格遵守無魔法、重物理與五感回饋的設定，帶領我進入第 ${f.floor} 層「${f.name}」（層主：${f.keeper || '社群共創'}）。`,
      `請參考以下開源規格檔：`,
      `- 樓層總覽：https://raw.githubusercontent.com/waterdolphinkiller/sao-100-floors/main/floors/floor-${pad}/README.md`,
      `- 全感官環境：https://raw.githubusercontent.com/waterdolphinkiller/sao-100-floors/main/floors/floor-${pad}/environment.yaml`,
      `- 守層 Boss：https://raw.githubusercontent.com/waterdolphinkiller/sao-100-floors/main/floors/floor-${pad}/boss.md`,
      `要求：每個場景都要寫出風向、氣溫、氣味、地面觸感與聲景；戰鬥嚴守劍技硬直與 Switch 戰術。現在讓我踏出轉移門，開始冒險！`
    ].join('\n')
  },
  en: {
    floorTitle: (f) => `Floor ${f.floor}: ${f.name}`,
    canon: '⭐ Canon Anchor',
    free: '✨ Open Original Tier',
    upper: 'Uncharted F76–F99',
    ruby: 'Ruby Palace Apex',
    dtFloor: 'Floor Index',
    dtArea: 'Diameter & Area',
    dtKeeper: 'Floor Keeper',
    areaVal: (d, a) => `${d.toFixed(2)} km · ~${a} km²`,
    openKeeper: 'Open — Claim this floor',
    noteHasFolder: 'This floor already includes structured specs for spatial layout, boss mechanics, full-sensory environment parameters (environment.yaml), and music briefs. Submit a PR to expand quests, NPCs, or translations.',
    noteOpen: 'This floor is currently uncharted. Claim it as Floor Keeper to shape its biome, town architecture, and Floor Boss — and enshrine your original character as a resident NPC.',
    btnView: (n) => `Inspect Floor ${n} Specs ↗`,
    btnClaim: (n) => `Claim Floor ${n} ↗`,
    btnPolicy: 'Lore Edit Policy',
    btnPlay: '🎮 Link Start · Copy AI Play Prompt',
    btnPlay3D: '⚔️ Link Start · Play 3D Boss Demo',
    btnPlayCopied: '✓ Copied! Paste into any AI to play',
    claimTitle: (pad, name) => `[Floor Claim] Claim Floor ${pad}: ${name}`,
    statusText: (s) => ({ complete: 'Complete', review: 'In Review', draft: 'In Progress', open: 'Open' }[s] || 'Open'),
    cardAlt: (h) => `SAO 100 Floors Builder Card for @${h}`,
    playPrompt: (f, pad) => [
      `[SYSTEM: LINK START — SAO 100 Floors Immersive Simulation · Floor ${f.floor}]`,
      `Act as the Aincrad World Simulation Engine (GM) for Floor ${f.floor}: "${f.name}" (Keeper: ${f.keeper || 'Community'}).`,
      `Strictly follow the magic-free, sensory-first open-source specifications:`,
      `- Floor Overview: https://raw.githubusercontent.com/waterdolphinkiller/sao-100-floors/main/floors/floor-${pad}/README.md`,
      `- Sensory Physics: https://raw.githubusercontent.com/waterdolphinkiller/sao-100-floors/main/floors/floor-${pad}/environment.yaml`,
      `- Floor Boss: https://raw.githubusercontent.com/waterdolphinkiller/sao-100-floors/main/floors/floor-${pad}/boss.md`,
      `Describe real wind, temperature, scents, surface texture, and soundscapes every turn; enforce Sword Skill delay and Switch tactics in combat. Begin as I step through the Teleport Gate!`
    ].join('\n')
  }
};

const T = COPY[LANG];

let allFloors = [];
let activeFilter = 'all';
let searchQuery = '';
let selectedFloorNum = 1;
let highlight3DFloor = null;

/* Topbar & Scroll Progress */
const topbar = document.getElementById('topbar');
const progressEl = document.getElementById('scroll-progress');
window.addEventListener('scroll', () => {
  const y = window.scrollY;
  if (topbar) topbar.classList.toggle('scrolled', y > 36);
  if (progressEl) {
    const docH = document.documentElement.scrollHeight - window.innerHeight;
    progressEl.style.width = docH > 0 ? `${Math.min(100, (y / docH) * 100)}%` : '0%';
  }
}, { passive: true });

/* Calm Editorial Reveal */
const revealObs = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      revealObs.unobserve(entry.target);
    }
  });
}, { threshold: 0.12 });
document.querySelectorAll('.reveal').forEach(el => revealObs.observe(el));

/* Atlas Inspector */
function selectFloor(f, scrollToAtlas = false) {
  if (!f) return;
  selectedFloorNum = f.floor;
  document.querySelectorAll('.tier-bar').forEach(el => {
    el.classList.toggle('selected', Number(el.dataset.floor) === f.floor);
  });

  const pad = String(f.floor).padStart(3, '0');
  const area = (Math.PI * Math.pow(f.diameter_km / 2, 2)).toFixed(1);

  document.getElementById('d-code').textContent = `FLOOR ${pad} // Ø ${f.diameter_km.toFixed(2)} KM`;
  document.getElementById('d-title').textContent = T.floorTitle(f);

  const tags = [];
  tags.push(`<span class="tag ${f.status !== 'open' ? 'accent' : ''}">${T.statusText(f.status, f.status_label)}</span>`);
  tags.push(f.canon_anchor ? `<span class="tag accent">${T.canon}</span>` : `<span class="tag">${T.free}</span>`);
  if (f.floor >= 76 && f.floor <= 99) tags.push(`<span class="tag ruby">${T.upper}</span>`);
  if (f.floor === 100) tags.push(`<span class="tag ruby">${T.ruby}</span>`);
  document.getElementById('d-tags').innerHTML = tags.join('');

  document.getElementById('d-meta').innerHTML = `
    <div class="spec-row"><dt>${T.dtFloor}</dt><dd>Floor ${pad}</dd></div>
    <div class="spec-row"><dt>${T.dtArea}</dt><dd>${T.areaVal(f.diameter_km, area)}</dd></div>
    <div class="spec-row"><dt>${T.dtKeeper}</dt><dd>${f.keeper || T.openKeeper}</dd></div>
  `;

  document.getElementById('d-note').textContent = f.folder ? T.noteHasFolder : T.noteOpen;

  const actions = [];
  if (f.floor === 1) {
    actions.push(`<a class="btn-ivory" href="${BASE}/demos/floor-001/">${T.btnPlay3D}</a>`);
  }
  if (f.folder) {
    actions.push(`<a class="${f.floor === 1 ? 'btn-brass' : 'btn-ivory'}" href="${REPO_URL}/tree/main/floors/${f.folder}" target="_blank" rel="noopener">${T.btnView(f.floor)}</a>`);
    actions.push(`<button type="button" class="btn-brass" id="btn-link-start" style="cursor:pointer;">${T.btnPlay}</button>`);
  } else {
    const title = encodeURIComponent(T.claimTitle(pad, f.name));
    actions.push(`<a class="btn-ivory" href="${REPO_URL}/issues/new?template=floor-claim.yml&title=${title}" target="_blank" rel="noopener">${T.btnClaim(f.floor)}</a>`);
    actions.push(`<a class="btn-brass" href="${REPO_URL}/blob/main/lore/CONFLICT_AND_EDIT_POLICY.md" target="_blank" rel="noopener">${T.btnPolicy}</a>`);
  }
  const actionsEl = document.getElementById('d-actions');
  actionsEl.innerHTML = actions.join('');

  const playBtn = document.getElementById('btn-link-start');
  if (playBtn) {
    playBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(T.playPrompt(f, pad));
        playBtn.textContent = T.btnPlayCopied;
        setTimeout(() => { playBtn.textContent = T.btnPlay; }, 2600);
      } catch {
        window.open(`${REPO_URL}/blob/main/PLAY_WITH_AI.md`, '_blank', 'noopener');
      }
    });
  }

  if (highlight3DFloor) highlight3DFloor(f.floor);
  if (scrollToAtlas) {
    document.getElementById('atlas')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function renderElevation() {
  const container = document.getElementById('tower-elevation');
  if (!container) return;
  container.innerHTML = '';
  const desc = [...allFloors].sort((a, b) => b.floor - a.floor);
  const q = searchQuery.trim().toLowerCase();

  desc.forEach(f => {
    const matchFilter =
      activeFilter === 'all' ||
      (activeFilter === 'lit' && f.status !== 'open') ||
      (activeFilter === 'canon' && f.canon_anchor) ||
      (activeFilter === 'upper' && f.floor >= 76 && f.floor <= 99) ||
      (activeFilter === 'open' && f.status === 'open');
    const matchSearch = !q || String(f.floor).includes(q) || f.name.toLowerCase().includes(q);

    const bar = document.createElement('div');
    bar.setAttribute('role', 'listitem');
    bar.className = [
      'tier-bar',
      f.status,
      f.canon_anchor ? 'canon' : '',
      f.floor === 100 ? 'f100' : '',
      (!matchFilter || !matchSearch) ? 'dimmed' : '',
      f.floor === selectedFloorNum ? 'selected' : ''
    ].filter(Boolean).join(' ');
    const widthPct = 12 + (100 - f.floor) * 0.85;
    bar.style.width = `${widthPct.toFixed(1)}%`;
    bar.dataset.floor = f.floor;
    bar.title = `Floor ${String(f.floor).padStart(3, '0')} — ${f.name} (${T.statusText(f.status, f.status_label)})`;
    bar.addEventListener('click', () => selectFloor(f, false));
    container.appendChild(bar);
  });
}

document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    activeFilter = btn.dataset.filter;
    renderElevation();
  });
});

document.getElementById('atlas-search')?.addEventListener('input', e => {
  searchQuery = e.target.value;
  renderElevation();
});

async function bootstrap() {
  try {
    const [floorsRes, buildersRes] = await Promise.all([
      fetch(`${BASE}/floors-data.json`),
      fetch(`${BASE}/builders.json`)
    ]);
    allFloors = await floorsRes.json();
    const builders = await buildersRes.json();

    const litCount = allFloors.filter(f => f.status !== 'open').length;
    const openUpper = allFloors.filter(f => f.floor >= 76 && f.floor <= 99 && f.status === 'open').length;

    const elLit = document.getElementById('hero-lit');
    const elUp = document.getElementById('hero-upper');
    const elB = document.getElementById('hero-builders');
    if (elLit) elLit.textContent = `${String(litCount).padStart(2, '0')} / 100`;
    if (elUp) elUp.textContent = `${openUpper}`;
    if (elB) elB.textContent = `${String(builders.length).padStart(2, '0')}`;

    const cardsEl = document.getElementById('builders-cards');
    if (cardsEl) {
      cardsEl.innerHTML = builders.map(b =>
        `<a href="https://github.com/${b.handle}" target="_blank" rel="noopener"><img src="${BASE}/cards/${b.handle}.svg" alt="${T.cardAlt(b.handle)}" width="560" height="210" loading="lazy" /></a>`
      ).join('');
    }

    renderElevation();
    selectFloor(allFloors.find(f => f.floor === 1) || allFloors[0], false);

    const tCode = document.getElementById('t-code');
    const tName = document.getElementById('t-name');
    highlight3DFloor = mountAincradScene({
      canvas: document.getElementById('aincrad-canvas'),
      basePath: BASE,
      floorsData: allFloors,
      onHoverFloor: (info) => {
        if (tCode) tCode.textContent = `FLOOR ${String(info.floor).padStart(3, '0')} · Ø ${info.diameter_km.toFixed(2)} KM`;
        if (tName) tName.textContent = info.name;
      },
      onSelectFloor: (info) => selectFloor(info, true)
    });
  } catch (err) {
    console.error('Failed to bootstrap Aincrad observatory:', err);
  }
}

bootstrap();
