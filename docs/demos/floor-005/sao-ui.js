// SAO 100 Floors — Floor 005 SAO-Style Main Menu & Opening Title Sequence
// Pure vanilla JS (no framework), read-only projection of existing HUD/state/inventory/help.
// Visual grammar: chamfered polygonal frames, thin luminous ice-cyan edges, diamond markers,
// vertical hierarchical menu column, and blue diamond light particles echoing teleport-fx.

const LAST_PAGE_KEY = 'sao_f005_last_page';

const ITEM_METADATA = {
  培養抑制劑: {
    tag: '攻略消耗品',
    desc: '於無菌圈培養槽以「靜苔」培育而成，可削弱深巢菌母・米塞莉亞的菌絲牆。',
  },
  菌燈油: {
    tag: '照明耗材',
    desc: '以「螢盞菌」提煉的冷光照明燃料，穩定照亮潮濕菌毯外環。',
  },
  礦脈探測液: {
    tag: '探索試劑',
    desc: '以「鐵鏽絲」培育而成，能標記遺跡挖掘場周邊的金屬礦脈。',
  },
  野生菌株: {
    tag: '採集樣本',
    desc: '採集自菌毯外環與菌母巢道的野生樣本，全層共 8 處採集點。',
  },
  活織圓盾: {
    tag: 'LA 掉落裝備',
    desc: '擊退菌母・米塞莉亞後於後方龕室寶箱台座取得之自修菌絲圓盾。',
  },
};

function getNavigationType() {
  try {
    if (typeof performance !== 'undefined' && performance.getEntriesByType) {
      const entries = performance.getEntriesByType('navigation');
      if (entries && entries.length > 0 && entries[0].type) {
        return entries[0].type;
      }
    }
  } catch {
    // Ignore unsupported Navigation Timing API
  }
  return 'navigate';
}

function readLastPage() {
  try {
    return window.sessionStorage ? window.sessionStorage.getItem(LAST_PAGE_KEY) : null;
  } catch {
    return null;
  }
}

function writeLastPage(page) {
  try {
    if (window.sessionStorage) {
      window.sessionStorage.setItem(LAST_PAGE_KEY, page);
    }
  } catch {
    // Ignore storage restriction
  }
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

// ─── Blue Diamond Particle Canvas for Opening Title (echoes teleport-fx visual vocabulary) ──
function createIntroParticles(count = 46) {
  let s = 50521;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const list = [];
  for (let i = 0; i < count; i++) {
    const central = i < count * 0.58;
    list.push({
      xNorm: central ? 0.5 + (rnd() - 0.5) * (0.28 + rnd() * 0.34) : rnd(),
      yNorm: rnd(),
      speed: central ? 0.16 + rnd() * 0.28 : 0.08 + rnd() * 0.18,
      size: central ? 2.4 + rnd() * 3.4 : 1.5 + rnd() * 2.2,
      streak: central ? 16 + rnd() * 34 : 8 + rnd() * 18,
      phase: rnd() * Math.PI * 2,
      sway: 0.006 + rnd() * 0.012,
      bright: rnd() > 0.45,
    });
  }
  return list;
}

export function initSaoUi({
  page = 'overworld',
  arrivalFlag = null,
  readyPromise = null,
  arrivalPromise = null,
  getStatusData,
  getInventoryData,
  getQuestData,
  getHelpData,
  isBlocked = () => false,
  onOpen = null,
  onClose = null,
  onUiSound = null,
  titleConfig = {},
}) {
  function emitUiSound(name) {
    if (typeof onUiSound === 'function') {
      try {
        onUiSound(name);
      } catch {
        // Ignore sound callback errors
      }
    }
  }
  const menuBtn = document.getElementById('sao-menu-btn');
  const menuModal = document.getElementById('sao-menu-modal');
  const menuShell = document.getElementById('sao-menu-shell');
  const menuCloseBtn = document.getElementById('sao-menu-close');
  const menuTabBtns = Array.from(document.querySelectorAll('.sao-menu-tab'));
  const menuPanelTitle = document.getElementById('sao-detail-title');
  const menuPanelCode = document.getElementById('sao-detail-code');
  const menuPanelBody = document.getElementById('sao-detail-body');

  const introOverlay = document.getElementById('sao-intro');
  const introCanvas = document.getElementById('sao-intro-canvas');
  const introRibbon = document.getElementById('sao-intro-ribbon');

  let menuOpen = false;
  let activeTab = 'status';
  let refreshTimer = 0;
  let closeAnimTimer = 0;
  let prevFocusEl = null;

  // ─── Opening Title Sequence Controller ───────────────────────────────────
  let introActive = false;
  let introRaf = 0;
  let introFadeTimer = 0;
  let introEndTimer = 0;
  let ribbonTimer = 0;
  let introLastMs = 0;
  let introParticles = null;

  const lastVisitedPage = readLastPage();
  const navType = getNavigationType();
  const cameFromOtherPage = Boolean(arrivalFlag) || (
    lastVisitedPage && lastVisitedPage !== page && navType !== 'reload'
  );
  writeLastPage(page);

  function stopIntroCanvas() {
    if (introRaf) {
      cancelAnimationFrame(introRaf);
      introRaf = 0;
    }
  }

  function finishIntroImmediate() {
    stopIntroCanvas();
    clearTimeout(introFadeTimer);
    clearTimeout(introEndTimer);
    introActive = false;
    if (introOverlay) {
      introOverlay.classList.remove('active', 'fading', 'skipping');
      introOverlay.hidden = true;
      introOverlay.setAttribute('aria-hidden', 'true');
    }
  }

  function skipIntro() {
    if (!introActive || !introOverlay) return;
    clearTimeout(introFadeTimer);
    clearTimeout(introEndTimer);
    introOverlay.classList.add('skipping', 'fading');
    introEndTimer = setTimeout(() => {
      finishIntroImmediate();
    }, 240);
  }

  function runIntroCanvasLoop() {
    if (!introCanvas) return;
    const ctx = introCanvas.getContext('2d');
    if (!ctx) return;
    introParticles = createIntroParticles(44);
    introLastMs = performance.now();
    const t0 = introLastMs;

    const frame = (nowMs) => {
      if (!introActive) {
        stopIntroCanvas();
        return;
      }
      const dt = Math.min((nowMs - introLastMs) / 1000, 0.05);
      introLastMs = nowMs;
      const tSec = (nowMs - t0) / 1000;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, window.innerWidth || 390);
      const h = Math.max(1, window.innerHeight || 844);
      const pw = Math.round(w * dpr);
      const ph = Math.round(h * dpr);
      if (introCanvas.width !== pw || introCanvas.height !== ph) {
        introCanvas.width = pw;
        introCanvas.height = ph;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Subtle central vertical SAO cyan aura band
      const cx = w * 0.5;
      const halfW = Math.max(52, Math.min(w * 0.30, 160));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const colGrad = ctx.createLinearGradient(cx - halfW, 0, cx + halfW, 0);
      colGrad.addColorStop(0, 'rgba(30, 150, 220, 0)');
      colGrad.addColorStop(0.5, 'rgba(92, 224, 240, 0.12)');
      colGrad.addColorStop(1, 'rgba(30, 150, 220, 0)');
      ctx.fillStyle = colGrad;
      ctx.fillRect(cx - halfW, 0, halfW * 2, h);

      // Rising blue diamond shards echoing teleport-fx.js
      for (let i = 0; i < introParticles.length; i++) {
        const pt = introParticles[i];
        pt.yNorm -= pt.speed * dt;
        if (pt.yNorm < -0.06) pt.yNorm += 1.12;
        const px = (pt.xNorm + Math.sin(tSec * 1.8 + pt.phase) * pt.sway) * w;
        const py = pt.yNorm * h;
        const alpha = (0.34 + 0.34 * Math.sin(tSec * 5.0 + pt.phase)) * (pt.bright ? 0.92 : 0.62);

        const grad = ctx.createLinearGradient(px, py, px, py + pt.streak);
        grad.addColorStop(0, pt.bright ? `rgba(210, 250, 255, ${alpha})` : `rgba(104, 222, 255, ${alpha})`);
        grad.addColorStop(1, 'rgba(38, 166, 240, 0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(1.1, pt.size * 0.45);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px, py + pt.streak);
        ctx.stroke();

        const r = pt.size;
        ctx.fillStyle = `rgba(226, 252, 255, ${Math.min(1, alpha * 1.15)})`;
        ctx.beginPath();
        ctx.moveTo(px, py - r * 1.35);
        ctx.lineTo(px + r * 0.85, py);
        ctx.lineTo(px, py + r * 1.35);
        ctx.lineTo(px - r * 0.85, py);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      introRaf = requestAnimationFrame(frame);
    };
    introRaf = requestAnimationFrame(frame);
  }

  let introRunToken = 0;

  function showOpeningSequence(durationMs = 2200, waitReady = null) {
    if (!introOverlay) return;
    clearTimeout(introFadeTimer);
    clearTimeout(introEndTimer);
    stopIntroCanvas();

    const myToken = ++introRunToken;
    const totalMs = Math.min(2500, Math.max(1100, durationMs));
    const fadeDurationMs = 520;
    const holdMs = Math.max(500, totalMs - fadeDurationMs);

    introActive = true;
    introOverlay.hidden = false;
    introOverlay.classList.remove('fading', 'skipping');
    void introOverlay.offsetWidth;
    introOverlay.classList.add('active');
    introOverlay.setAttribute('aria-hidden', 'false');
    runIntroCanvasLoop();

    const armTimers = () => {
      if (!introActive || myToken !== introRunToken) return;
      introFadeTimer = setTimeout(() => {
        if (!introActive || myToken !== introRunToken) return;
        introOverlay.classList.add('fading');
      }, holdMs);

      introEndTimer = setTimeout(() => {
        if (myToken !== introRunToken) return;
        finishIntroImmediate();
      }, totalMs);
    };

    if (waitReady) {
      Promise.resolve(waitReady).then(armTimers);
    } else {
      armTimers();
    }
  }

  function showBriefRibbon(durationMs = 1450) {
    if (!introRibbon) return;
    clearTimeout(ribbonTimer);
    introRibbon.hidden = false;
    // Force layout flush so CSS transition triggers reliably
    void introRibbon.offsetWidth;
    introRibbon.classList.add('on');
    ribbonTimer = setTimeout(() => {
      introRibbon.classList.remove('on');
      ribbonTimer = setTimeout(() => {
        introRibbon.hidden = true;
      }, 360);
    }, durationMs);
  }

  if (introOverlay) {
    introOverlay.addEventListener('click', (e) => {
      e.stopPropagation();
      skipIntro();
    });
  }

  // Decide initial intro mode per page & cross-page arrival flag
  const fullDurationMs = Number(titleConfig.durationMs) || (page === 'overworld' ? 2200 : 1650);
  if (cameFromOtherPage) {
    // Cross-page arrival (teleport or returning between world <-> labyrinth):
    // never replay full dark intro; labyrinth shows a short non-blocking ribbon after arrival fades.
    finishIntroImmediate();
    if (page === 'labyrinth' && introRibbon) {
      Promise.resolve(arrivalPromise).then(() => showBriefRibbon(1450));
    }
  } else {
    // Fresh load / direct reload: show immediately, start 2.2s countdown once 3D first frame is ready
    showOpeningSequence(fullDurationMs, readyPromise);
  }

  // ─── SAO Menu Rendering (Pure Read-Only Projection) ──────────────────────
  const TAB_META = {
    status: { title: '玩家狀態', code: 'STATUS // 環境與感官讀數' },
    inventory: { title: '背包物品', code: 'ITEMS // 持有成品與樣本' },
    quest: { title: '任務進度', code: 'QUEST // 第 5 層攻略紀錄' },
    help: { title: '操作說明', code: 'GUIDE // 移動與互動指引' },
  };

  function updateTabCounts() {
    const inv = typeof getInventoryData === 'function' ? getInventoryData() : { items: [] };
    const totalCount = (inv.items || []).reduce((acc, it) => acc + (it.count || 0), 0);
    const invBadge = document.getElementById('sao-tab-badge-inventory');
    if (invBadge) invBadge.textContent = totalCount > 0 ? `${totalCount}` : '0';

    const q = typeof getQuestData === 'function' ? getQuestData() : null;
    const questBadge = document.getElementById('sao-tab-badge-quest');
    if (questBadge && q) {
      questBadge.textContent = `${q.strainsCollected}/${q.strainsTotal}`;
    }
  }

  function renderStatusTab(container) {
    const data = typeof getStatusData === 'function' ? getStatusData() : {};

    // Primary location banner
    const locCard = el('div', 'sao-stat-hero');
    const locTop = el('div', 'sao-stat-hero-top');
    locTop.append(
      el('span', 'sao-tag-pill', data.pageLabel || '第 5 層 卡爾路因'),
      el('span', 'sao-clock-readout', data.skyClock || '--:--')
    );
    const locZone = el('div', 'sao-stat-zone', data.zone || '無菌圈・轉移門廣場');
    locCard.append(locTop, locZone);
    container.appendChild(locCard);

    // Core environment rows
    const grid = el('div', 'sao-kv-list');
    const rows = [
      ['氣溫／濕度', data.climate || '--'],
      ['能見度', data.vis || '--'],
      ['氣味氛圍', data.scent || '--'],
      ['背景音樂', data.bgm || '待點擊啟動'],
    ];
    for (const [k, v] of rows) {
      const row = el('div', 'sao-kv-row');
      row.append(el('span', 'sao-kv-key', k), el('span', 'sao-kv-val', v));
      grid.appendChild(row);
    }
    container.appendChild(grid);

    // Humidity gauge mirroring existing HUD bar
    const humPct = Number.isFinite(data.humidityPct) ? Math.max(0, Math.min(100, data.humidityPct)) : 28;
    const gaugeWrap = el('div', 'sao-gauge-block');
    const gaugeHead = el('div', 'sao-gauge-head');
    gaugeHead.append(el('span', 'sao-kv-key', '環境濕度指標'), el('span', 'sao-kv-val', `${humPct}%`));
    const track = el('div', 'sao-gauge-track');
    const fill = el('i', 'sao-gauge-fill');
    fill.style.width = `${humPct}%`;
    if (data.humidityColor) fill.style.background = data.humidityColor;
    track.appendChild(fill);
    gaugeWrap.append(gaugeHead, track);
    container.appendChild(gaugeWrap);

    // Optional active culture vat readout (overworld)
    if (data.culture && data.culture.state && data.culture.state !== 'idle') {
      const cultCard = el('div', 'sao-sub-block');
      const head = el('div', 'sao-gauge-head');
      const isReady = data.culture.state === 'ready';
      head.append(
        el('span', 'sao-kv-key', '培養槽即時狀態'),
        el('span', isReady ? 'sao-badge-gold' : 'sao-badge-cyan', isReady ? '可領取' : `${data.culture.pct}%`)
      );
      const desc = el(
        'div',
        'sao-sub-note',
        `${data.culture.strainName} → ${data.culture.productName}`
      );
      const cTrack = el('div', 'sao-gauge-track');
      const cFill = el('i', 'sao-gauge-fill');
      cFill.style.width = `${data.culture.pct}%`;
      if (data.culture.hex) cFill.style.background = data.culture.hex;
      cTrack.appendChild(cFill);
      cultCard.append(head, desc, cTrack);
      container.appendChild(cultCard);
    }

    // Optional Boss HUD readout (labyrinth)
    if (data.boss && data.boss.state !== 'inactive') {
      const bossCard = el('div', 'sao-sub-block');
      const head = el('div', 'sao-gauge-head');
      const done = data.boss.state === 'done';
      head.append(
        el('span', 'sao-kv-key', '菌母・米塞莉亞'),
        el('span', done ? 'sao-badge-cyan' : 'sao-badge-gold', done ? '已枯萎退去' : `HP ${data.boss.hp}/${data.boss.maxHp}`)
      );
      const bTrack = el('div', 'sao-gauge-track');
      const bFill = el('i', 'sao-gauge-fill');
      bFill.style.width = `${Math.round((data.boss.hp / Math.max(1, data.boss.maxHp)) * 100)}%`;
      bFill.style.background = done ? '#5ce8cf' : 'linear-gradient(90deg, #ff6a2a, #ffa03c)';
      bTrack.appendChild(bFill);
      bossCard.append(head, bTrack);
      container.appendChild(bossCard);
    }
  }

  function renderInventoryTab(container) {
    const data = typeof getInventoryData === 'function' ? getInventoryData() : { items: [] };
    const items = data.items || [];

    if (items.length === 0) {
      const emptyBox = el('div', 'sao-empty-box');
      emptyBox.append(
        el('div', 'sao-empty-title', '尚無持有物品'),
        el(
          'p',
          'sao-empty-desc',
          '可於無菌圈東側培養槽培育「靜苔／螢盞菌／鐵鏽絲」，或於菌毯外環與迷宮採集野生菌株。'
        )
      );
      container.appendChild(emptyBox);
    } else {
      const list = el('div', 'sao-item-list');
      for (const it of items) {
        const meta = ITEM_METADATA[it.name] || { tag: '探索物品', desc: '第 5 層卡爾路因取得之物品。' };
        const row = el('div', 'sao-item-card');
        const head = el('div', 'sao-item-head');
        const left = el('div', 'sao-item-title-wrap');
        left.append(
          el('span', 'sao-diamond-dot', ''),
          el('span', 'sao-item-name', it.name)
        );
        head.append(left, el('span', 'sao-item-qty', `× ${it.count}`));
        const sub = el('div', 'sao-item-meta');
        sub.append(el('span', 'sao-tag-pill', meta.tag));
        const desc = el('div', 'sao-item-desc', meta.desc);
        row.append(head, sub, desc);
        list.appendChild(row);
      }
      container.appendChild(list);
    }

    if (data.cultureSummary) {
      const foot = el('div', 'sao-sub-block');
      const head = el('div', 'sao-gauge-head');
      head.append(el('span', 'sao-kv-key', '培養槽狀態'), el('span', 'sao-kv-val', data.cultureSummary));
      foot.appendChild(head);
      container.appendChild(foot);
    }
  }

  function buildFallbackQuestStages(q) {
    const rawFlags = (q.questProgress && q.questProgress.flags) || q.flags || {};
    const inhibCount = Math.max(0, Math.floor(Number(q.inhibitorCount) || 0));
    const bossMaxHp = Number.isFinite(Number(q.bossMaxHp)) && Number(q.bossMaxHp) > 0 ? Number(q.bossMaxHp) : 3;
    const bossHp = Number.isFinite(Number(q.bossHp)) ? Number(q.bossHp) : bossMaxHp;
    const bossState = typeof q.bossState === 'string' ? q.bossState : 'inactive';
    const bossDone = bossState === 'done' || bossHp === 0;
    const bossWeakened = (bossState !== 'inactive' && bossHp < bossMaxHp) || bossDone;
    const reward = Boolean(q.rewardGranted);

    const sterile = Boolean(rawFlags.flag_f005_sterile_rule_learned);
    const vat = Boolean(rawFlags.flag_f005_vat_rented);
    const cultured = Boolean(rawFlags.flag_f005_first_strain_cultured) || inhibCount > 0;
    const inhibitor = Boolean(rawFlags.flag_f005_inhibitor_brewed) || inhibCount > 0 || bossWeakened;
    const tpFound = Boolean(rawFlags.flag_f005_teleport_circle_found);
    const labEntered = Boolean(rawFlags.flag_f005_labyrinth_entered);
    const raidPrep = Boolean(rawFlags.flag_f005_raid_prepared);
    const cleared = Boolean(rawFlags.flag_f005_mycelia_cleared) || bossDone || reward;
    const buckler = Boolean(rawFlags.flag_f005_buckler_claimed) || (cleared && reward);

    const s1Status = cultured ? 'done' : (sterile || vat ? 'active' : 'not_started');
    const s1Hint = cultured
      ? '已完成無菌圈入門培養，可推進至「02 路被吃掉了」。'
      : !sterile
        ? '找涅爾學規矩，了解無菌圈與培養槽使用原則。'
        : !vat
          ? '開培養面板租槽，啟動東側培養槽。'
          : '選擇菌株完成培養並領取成品。';

    const s2Status = labEntered ? 'done' : (cultured || inhibitor || tpFound ? 'active' : 'not_started');
    const s2Hint = labEntered
      ? '已進入迷宮推進，可展開「03 會呼吸的牆」。'
      : !cultured && !inhibitor && !tpFound
        ? '先完成「01 無菌圈的規矩」，再於培養槽培養抑制劑。'
        : !inhibitor
          ? '於東側培養槽以「靜苔」培養抑制劑並領取。'
          : !tpFound
            ? '去挖掘場深處傳送陣（北隘口・西廊・塔門廳在 Demo 切片中合併於「經傳送陣進入迷宮」呈現）。'
            : '啟動挖掘場深處傳送陣，進入迷宮推進。';

    const s3Status = buckler ? 'done' : (labEntered || raidPrep || cleared ? 'active' : 'not_started');
    const s3Hint = buckler
      ? '主線完成！已擊敗菌母並領取「活織圓盾」。'
      : cleared
        ? '前往深巢北側後方龕室台座領取活織圓盾。'
        : !labEntered && !raidPrep
          ? '先進入迷宮並備足培養抑制劑，再展開深巢攻略。'
          : !raidPrep
            ? `找維奧拉或哈根確認攻略備料（需抑制劑>=3瓶且已進迷宮；目前 ${inhibCount} 瓶），或直接深入擊敗菌母。`
            : '循五色菌光穿過菌膜門，以培養抑制劑擊敗菌母。';

    return [
      {
        id: 'main01',
        title: '01 無菌圈的規矩',
        status: s1Status,
        nextHint: s1Hint,
        flags: [
          { id: 'flag_f005_sterile_rule_learned', label: '習得無菌規矩', done: sterile },
          { id: 'flag_f005_vat_rented', label: '租用培養槽', done: vat },
          { id: 'flag_f005_first_strain_cultured', label: '領取培養成品', done: cultured },
        ],
      },
      {
        id: 'main02',
        title: '02 路被吃掉了',
        status: s2Status,
        nextHint: s2Hint,
        flags: [
          { id: 'flag_f005_inhibitor_brewed', label: '備妥培養抑制劑', done: inhibitor },
          { id: 'flag_f005_teleport_circle_found', label: '發現挖掘場傳送陣', done: tpFound },
          { id: 'flag_f005_labyrinth_entered', label: '進入迷宮推進', done: labEntered },
        ],
      },
      {
        id: 'main03',
        title: '03 會呼吸的牆',
        status: s3Status,
        nextHint: s3Hint,
        flags: [
          { id: 'flag_f005_raid_prepared', label: '確認攻略備料', done: raidPrep },
          { id: 'flag_f005_mycelia_cleared', label: '擊敗菌母', done: cleared },
          { id: 'flag_f005_buckler_claimed', label: '領取活織圓盾', done: buckler },
        ],
      },
    ];
  }

  function renderQuestTab(container) {
    const q = typeof getQuestData === 'function' ? getQuestData() : {
      strainsCollected: 0,
      strainsTotal: 8,
      overworldStrains: 0,
      labyrinthStrains: 0,
      inhibitorCount: 0,
      cultureStatusText: '待命',
      bossState: 'inactive',
      bossHp: 3,
      bossMaxHp: 3,
      rewardGranted: false,
    };

    const list = el('div', 'sao-quest-list');
    const stages = Array.isArray(q.questStages) && q.questStages.length > 0
      ? q.questStages
      : buildFallbackQuestStages(q);

    const statusMeta = {
      done: { label: '已完成', cls: 'sao-badge-cyan' },
      active: { label: '進行中', cls: 'sao-badge-gold' },
      not_started: { label: '未開始', cls: 'sao-badge-dim' },
    };

    // 1) Main story 3-stage cards
    for (const stage of stages) {
      const meta = statusMeta[stage.status] || statusMeta.not_started;
      const card = el('div', `sao-quest-card${stage.status === 'done' ? ' done' : ''}`);
      const head = el('div', 'sao-quest-head');
      head.append(
        el('span', 'sao-quest-title', stage.title || stage.id),
        el('span', meta.cls, meta.label)
      );
      card.appendChild(head);

      if (stage.nextHint) {
        card.appendChild(el('div', 'sao-quest-desc', stage.nextHint));
      }

      if (Array.isArray(stage.flags) && stage.flags.length > 0) {
        const line = stage.flags
          .map((fl) => {
            if (fl && typeof fl === 'object') {
              return `${fl.done ? '✓' : '・'} ${fl.label || fl.id}`;
            }
            return `・ ${String(fl)}`;
          })
          .join('　');
        const flagsRow = el('div', 'sao-quest-desc', line);
        flagsRow.style.fontSize = '11.5px';
        flagsRow.style.opacity = '0.82';
        card.appendChild(flagsRow);
      }

      list.appendChild(card);
    }

    // 2) Side / Exploration Record: Wild Strain Collection (8 spots across overworld + labyrinth)
    const strainPct = Math.round((q.strainsCollected / Math.max(1, q.strainsTotal)) * 100);
    const strainDone = q.strainsCollected >= q.strainsTotal;
    const qStrain = el('div', `sao-quest-card${strainDone ? ' done' : ''}`);
    const qStrainHead = el('div', 'sao-quest-head');
    qStrainHead.append(
      el('span', 'sao-quest-title', '支線／探索紀錄・野生菌株採集調查'),
      el('span', strainDone ? 'sao-badge-cyan' : 'sao-badge-gold', `${q.strainsCollected} / ${q.strainsTotal}`)
    );
    const qStrainTrack = el('div', 'sao-gauge-track');
    const qStrainFill = el('i', 'sao-gauge-fill');
    qStrainFill.style.width = `${strainPct}%`;
    qStrainTrack.appendChild(qStrainFill);
    const qStrainDesc = el(
      'div',
      'sao-quest-desc',
      `菌毯外環 ${q.overworldStrains}/3・菌母巢道迷宮 ${q.labyrinthStrains}/5`
    );
    qStrain.append(qStrainHead, qStrainTrack, qStrainDesc);
    list.appendChild(qStrain);

    container.appendChild(list);
  }

  function renderHelpTab(container) {
    const h = typeof getHelpData === 'function' ? getHelpData() : {};
    const items = h.controls || [
      { key: 'WASD / 方向鍵', desc: '前後左右移動，按住 Shift 加快步伐' },
      { key: '滑鼠拖曳', desc: '按住畫面拖曳以自由環顧視角' },
      { key: 'E 鍵', desc: '與培養槽、野生菌株、傳送陣、菌膜門或菌母互動' },
      { key: '手機操作', desc: '左半邊拖曳虛擬搖桿移動、右半邊拖曳轉動視角' },
      { key: 'M / Esc', desc: '開啟或關閉 SAO 系統選單' },
    ];

    const list = el('div', 'sao-help-list');
    for (const row of items) {
      const card = el('div', 'sao-help-row');
      card.append(el('span', 'sao-help-key', row.key), el('span', 'sao-help-desc', row.desc));
      list.appendChild(card);
    }
    container.appendChild(list);

    if (h.routeNote) {
      const note = el('div', 'sao-sub-block');
      note.append(
        el('div', 'sao-kv-key', '本區探索指引'),
        el('div', 'sao-sub-note', h.routeNote)
      );
      container.appendChild(note);
    }
  }

  function renderActiveTab() {
    if (!menuPanelBody || !menuPanelTitle || !menuPanelCode) return;
    const meta = TAB_META[activeTab] || TAB_META.status;
    menuPanelTitle.textContent = meta.title;
    menuPanelCode.textContent = meta.code;

    for (const btn of menuTabBtns) {
      const isSelected = btn.dataset.tab === activeTab;
      btn.classList.toggle('active', isSelected);
      btn.setAttribute('aria-selected', String(isSelected));
    }

    updateTabCounts();
    menuPanelBody.replaceChildren();
    if (activeTab === 'status') renderStatusTab(menuPanelBody);
    else if (activeTab === 'inventory') renderInventoryTab(menuPanelBody);
    else if (activeTab === 'quest') renderQuestTab(menuPanelBody);
    else if (activeTab === 'help') renderHelpTab(menuPanelBody);
  }

  function setTab(tabId) {
    if (!TAB_META[tabId]) return;
    activeTab = tabId;
    renderActiveTab();
    emitUiSound('uiClick');
  }

  function openMenu(initialTab = null) {
    if (!menuModal || isBlocked()) return false;
    if (introActive) finishIntroImmediate();
    clearTimeout(closeAnimTimer);
    if (initialTab && TAB_META[initialTab]) activeTab = initialTab;

    if (!menuOpen) {
      prevFocusEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      menuOpen = true;
      if (typeof onOpen === 'function') {
        try { onOpen(); } catch {}
      }
      emitUiSound('uiOpen');
      if (menuBtn) {
        menuBtn.classList.add('active');
        menuBtn.setAttribute('aria-expanded', 'true');
      }
      menuModal.hidden = false;
      menuModal.classList.remove('closing');
      renderActiveTab();
      menuModal.classList.add('open');
      clearInterval(refreshTimer);
      refreshTimer = setInterval(() => {
        if (!menuOpen) return;
        if (isBlocked()) {
          closeMenu(true);
          return;
        }
        renderActiveTab();
      }, 350);
      if (menuCloseBtn instanceof HTMLElement) {
        setTimeout(() => {
          if (menuOpen) menuCloseBtn.focus({ preventScroll: true });
        }, 40);
      }
    } else {
      renderActiveTab();
    }
    return true;
  }

  function closeMenu(immediate = false) {
    if (!menuOpen) return false;
    menuOpen = false;
    emitUiSound('uiClose');
    clearInterval(refreshTimer);
    refreshTimer = 0;
    clearTimeout(closeAnimTimer);

    if (menuBtn) {
      menuBtn.classList.remove('active');
      menuBtn.setAttribute('aria-expanded', 'false');
    }

    if (menuModal) {
      menuModal.classList.remove('open');
      if (immediate) {
        menuModal.classList.remove('closing');
        menuModal.hidden = true;
      } else {
        menuModal.classList.add('closing');
        closeAnimTimer = setTimeout(() => {
          if (!menuOpen && menuModal) {
            menuModal.classList.remove('closing');
            menuModal.hidden = true;
          }
        }, 180);
      }
    }

    if (typeof onClose === 'function') {
      try { onClose(); } catch {}
    }

    if (prevFocusEl && prevFocusEl.isConnected && !prevFocusEl.hidden && prevFocusEl !== document.body) {
      try { prevFocusEl.focus({ preventScroll: true }); } catch {}
    } else if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    prevFocusEl = null;
    return true;
  }

  function toggleMenu() {
    if (menuOpen) return closeMenu(false);
    return openMenu();
  }

  // Event wiring
  if (menuBtn) {
    menuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleMenu();
    });
  }
  if (menuCloseBtn) {
    menuCloseBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeMenu(false);
    });
  }
  if (menuModal) {
    menuModal.addEventListener('click', (e) => {
      if (e.target === menuModal) closeMenu(false);
    });
  }
  if (menuShell) {
    menuShell.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const focusables = menuShell.querySelectorAll('button:not([disabled]), [tabindex]:not([tabindex="-1"])');
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });
  }
  for (const btn of menuTabBtns) {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const tabId = btn.dataset.tab;
      if (tabId) setTab(tabId);
    });
  }

  window.addEventListener('keydown', (e) => {
    if (introActive && (e.code === 'Escape' || e.code === 'Space' || e.code === 'Enter')) {
      e.preventDefault();
      skipIntro();
    }
  });

  return {
    isMenuOpen: () => menuOpen,
    openMenu,
    closeMenu,
    toggleMenu,
    setTab,
    getActiveTab: () => activeTab,
    isIntroActive: () => introActive,
    skipIntro,
    replayIntro: (ms = fullDurationMs) => showOpeningSequence(ms),
    previewIntro: (on = true) => {
      if (!introOverlay) return false;
      clearTimeout(introFadeTimer);
      clearTimeout(introEndTimer);
      stopIntroCanvas();
      if (!on) {
        finishIntroImmediate();
        return true;
      }
      introActive = true;
      introOverlay.hidden = false;
      introOverlay.classList.remove('fading', 'skipping');
      introOverlay.classList.add('active');
      introOverlay.setAttribute('aria-hidden', 'false');
      runIntroCanvasLoop();
      return true;
    },
    get introMode() {
      return cameFromOtherPage ? (page === 'labyrinth' ? 'ribbon' : 'skip') : 'full';
    },
    get introDurationMs() {
      return fullDurationMs;
    },
  };
}
