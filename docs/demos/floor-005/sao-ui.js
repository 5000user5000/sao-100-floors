// SAO 100 Floors — Floor 005 System Menu (Shared aincrad-ui) & Cross-Page Arrival Ribbon
// Pure vanilla JS (no framework), read-only projection of existing HUD/state/inventory/quest/help.
// Uses shared ../../shared/aincrad-ui/menu.js (createMenu) with native <dialog id="window">.

import { createMenu } from '../../shared/aincrad-ui/menu.js';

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
    desc: '採集自菌毯外環、挖掘場與菌母巢道的野生樣本，全層共 12 處採集點，採後會重生；是培養的基質素材。',
  },
  活織圓盾: {
    tag: 'LA 掉落裝備',
    desc: '擊退菌母・米塞莉亞後於後方龕室寶箱台座取得之自修菌絲圓盾。',
  },
};

const TABS = {
  profile: ['狀態', 'STATUS'],
  storage: ['背包', 'STORAGE'],
  journal: ['任務', 'JOURNAL'],
  help: ['操作', 'GUIDE'],
};

const TAB_HEADINGS = {
  profile: ['玩家狀態', 'STATUS'],
  storage: ['背包物品', 'STORAGE'],
  journal: ['任務進度', 'JOURNAL'],
  help: ['操作說明', 'GUIDE'],
};

const TAB_ALIAS = {
  status: 'profile',
  profile: 'profile',
  inventory: 'storage',
  storage: 'storage',
  quest: 'journal',
  journal: 'journal',
  help: 'help',
};

function escHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function sanitizeCssColor(value, fallback = '') {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed || /[;{}<>"]/u.test(trimmed) || /url\s*\(/iu.test(trimmed)) return fallback;
  if (/^(#[0-9a-f]{3,8}|rgba?\([^()]+\)|linear-gradient\([^;{}]+\))$/iu.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

function normalizeTabId(tabId) {
  if (typeof tabId !== 'string') return null;
  return Object.hasOwn(TAB_ALIAS, tabId) ? TAB_ALIAS[tabId] : null;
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
          ? `找維奧拉或哈根確認攻略備料（需抑制劑>=15瓶且已進迷宮；目前 ${inhibCount} 瓶），或直接深入擊敗菌母。`
          : '穿過菌膜門，以培養抑制劑擊敗菌母。';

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

function getCurrentGoalText(getQuestData) {
  const hudGoal = document.getElementById('hud-goal-summary');
  if (hudGoal && hudGoal.textContent && hudGoal.textContent.trim()) {
    return hudGoal.textContent.trim();
  }
  const q = typeof getQuestData === 'function' ? getQuestData() : null;
  if (!q) return '';
  const stages = Array.isArray(q.questStages) && q.questStages.length > 0
    ? q.questStages
    : buildFallbackQuestStages(q);
  const current = stages.find((st) => st.status !== 'done') || stages[stages.length - 1];
  return (current && current.nextHint) || '';
}

function getInventorySummaryText(getInventoryData) {
  const inv = typeof getInventoryData === 'function' ? getInventoryData() : { items: [] };
  const items = inv.items || [];
  if (items.length === 0) return '尚無成品';
  return items.map((it) => `${it.name}×${it.count}`).join('・');
}

export function initSaoUi({
  page = 'overworld',
  arrivalFlag = null,
  arrivalPromise = null,
  getStatusData,
  getInventoryData,
  getQuestData,
  getHelpData,
  isBlocked = () => false,
  onOpen = null,
  onClose = null,
  onUiSound = null,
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
  let sheet = document.getElementById('window');
  if (!(sheet instanceof HTMLDialogElement)) {
    sheet = document.createElement('dialog');
    sheet.id = 'window';
    document.body.appendChild(sheet);
  }
  const menu = createMenu(sheet, TABS, '05');

  const introRibbon = document.getElementById('sao-intro-ribbon');

  let menuOpen = false;
  let activeTab = 'profile';
  let refreshTimer = 0;
  let prevFocusEl = null;
  let ribbonTimer = 0;
  let lastRenderedHtml = '';
  let lastRenderedInfo = '';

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

  // Labyrinth non-blocking arrival ribbon when arriving via teleport
  if (page === 'labyrinth' && Boolean(arrivalFlag) && introRibbon) {
    Promise.resolve(arrivalPromise).then(() => showBriefRibbon(1450));
  }

  // ─── Tab HTML Builders (Pure Read-Only Projection, Escaped) ──────────────
  function buildStatusTab() {
    const data = typeof getStatusData === 'function' ? getStatusData() : {};
    const pageLabel = data.pageLabel || '第 5 層 卡爾路因';
    const skyClock = data.skyClock || '--:--';
    const zone = data.zone || '無菌圈・轉移門廣場';

    const rows = [
      ['氣溫／濕度', data.climate || '--'],
      ['能見度', data.vis || '--'],
      ['氣味氛圍', data.scent || '--'],
      ['背景音樂', data.bgm || '待點擊啟動'],
      ['背包摘要', getInventorySummaryText(getInventoryData)],
    ];

    const goalText = getCurrentGoalText(getQuestData);
    const humPct = Number.isFinite(data.humidityPct) ? Math.max(0, Math.min(100, data.humidityPct)) : 28;
    const humColor = sanitizeCssColor(data.humidityColor, '');
    const humStyle = `width:${humPct}%${humColor ? `;background:${humColor}` : ''}`;

    const parts = [
      `<div class="sao-tab-stack">`,
      `<div class="sao-stat-hero">`,
      `  <div class="sao-stat-hero-top">`,
      `    <span class="sao-tag-pill">${escHtml(pageLabel)}</span>`,
      `    <span class="sao-clock-readout">${escHtml(skyClock)}</span>`,
      `  </div>`,
      `  <div class="sao-stat-zone">${escHtml(zone)}</div>`,
      `</div>`,
    ];

    if (goalText) {
      parts.push(
        `<div class="sao-sub-block sao-goal-block">`,
        `  <div class="sao-kv-key">目前目標</div>`,
        `  <div class="sao-sub-note">${escHtml(goalText)}</div>`,
        `</div>`
      );
    }

    parts.push(`<div class="sao-kv-list">`);
    for (const [k, v] of rows) {
      parts.push(
        `<div class="sao-kv-row"><span class="sao-kv-key">${escHtml(k)}</span><span class="sao-kv-val">${escHtml(v)}</span></div>`
      );
    }
    parts.push(`</div>`);

    parts.push(
      `<div class="sao-gauge-block">`,
      `  <div class="sao-gauge-head"><span class="sao-kv-key">環境濕度指標</span><span class="sao-kv-val">${humPct}%</span></div>`,
      `  <div class="sao-gauge-track"><i class="sao-gauge-fill" style="${humStyle}"></i></div>`,
      `</div>`
    );

    // Optional active culture vat readout (overworld)
    if (data.culture && data.culture.state && data.culture.state !== 'idle') {
      const isReady = data.culture.state === 'ready';
      const cPct = Math.max(0, Math.min(100, Number(data.culture.pct) || 0));
      const cHex = sanitizeCssColor(data.culture.hex, '');
      const cStyle = `width:${cPct}%${cHex ? `;background:${cHex}` : ''}`;
      parts.push(
        `<div class="sao-sub-block">`,
        `  <div class="sao-gauge-head">`,
        `    <span class="sao-kv-key">培養槽即時狀態</span>`,
        `    <span class="${isReady ? 'sao-badge-gold' : 'sao-badge-cyan'}">${isReady ? '可領取' : `${cPct}%`}</span>`,
        `  </div>`,
        `  <div class="sao-sub-note">${escHtml(`${data.culture.strainName} → ${data.culture.productName}`)}</div>`,
        `  <div class="sao-gauge-track"><i class="sao-gauge-fill" style="${cStyle}"></i></div>`,
        `</div>`
      );
    }

    // Optional Boss HUD readout (labyrinth)
    if (data.boss && data.boss.state !== 'inactive') {
      const done = data.boss.state === 'done';
      const maxHp = Math.max(1, Number(data.boss.maxHp) || 3);
      const hp = Math.max(0, Number(data.boss.hp) || 0);
      const bPct = Math.round((hp / maxHp) * 100);
      const bBg = done ? '#1d9b8e' : 'linear-gradient(90deg, #d95b26, #ed9e21)';
      parts.push(
        `<div class="sao-sub-block">`,
        `  <div class="sao-gauge-head">`,
        `    <span class="sao-kv-key">菌母・米塞莉亞</span>`,
        `    <span class="${done ? 'sao-badge-cyan' : 'sao-badge-gold'}">${done ? '已枯萎退去' : `HP ${hp}/${maxHp}`}</span>`,
        `  </div>`,
        `  <div class="sao-gauge-track"><i class="sao-gauge-fill" style="width:${bPct}%;background:${bBg}"></i></div>`,
        `</div>`
      );
    }

    parts.push(`</div>`);
    return {
      heading: TAB_HEADINGS.profile,
      html: parts.join(''),
      info: pageLabel,
    };
  }

  function buildInventoryTab() {
    const data = typeof getInventoryData === 'function' ? getInventoryData() : { items: [] };
    const items = data.items || [];
    const totalCount = items.reduce((acc, it) => acc + (Number(it.count) || 0), 0);

    const parts = [`<div class="sao-tab-stack">`];

    if (items.length === 0) {
      parts.push(
        `<div class="sao-empty-box">`,
        `  <div class="sao-empty-title">尚無持有物品</div>`,
        `  <p class="sao-empty-desc">培養需耗野生菌株作基質：先於菌毯外環、挖掘場與迷宮採集野生菌株（菌叢採後會重生），再回無菌圈東側培養槽培育「靜苔／螢盞菌／鐵鏽絲」。</p>`,
        `</div>`
      );
    } else {
      parts.push(`<div class="sao-item-list">`);
      for (const it of items) {
        const meta = ITEM_METADATA[it.name] || { tag: '探索物品', desc: '第 5 層卡爾路因取得之物品。' };
        parts.push(
          `<div class="sao-item-card">`,
          `  <div class="sao-item-head">`,
          `    <div class="sao-item-title-wrap"><span class="sao-diamond-dot" aria-hidden="true"></span><span class="sao-item-name">${escHtml(it.name)}</span></div>`,
          `    <span class="sao-item-qty">× ${escHtml(it.count)}</span>`,
          `  </div>`,
          `  <div class="sao-item-meta"><span class="sao-tag-pill">${escHtml(meta.tag)}</span></div>`,
          `  <div class="sao-item-desc">${escHtml(meta.desc)}</div>`,
          `</div>`
        );
      }
      parts.push(`</div>`);
    }

    if (data.cultureSummary) {
      parts.push(
        `<div class="sao-sub-block">`,
        `  <div class="sao-gauge-head"><span class="sao-kv-key">培養槽狀態</span><span class="sao-kv-val">${escHtml(data.cultureSummary)}</span></div>`,
        `</div>`
      );
    }

    parts.push(`</div>`);
    return {
      heading: TAB_HEADINGS.storage,
      html: parts.join(''),
      info: `持有 ${totalCount} 件`,
    };
  }

  function buildQuestTab() {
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

    const stages = Array.isArray(q.questStages) && q.questStages.length > 0
      ? q.questStages
      : buildFallbackQuestStages(q);

    const statusMeta = {
      done: { label: '已完成', cls: 'sao-badge-cyan' },
      active: { label: '進行中', cls: 'sao-badge-gold' },
      not_started: { label: '未開始', cls: 'sao-badge-dim' },
    };

    const parts = [`<div class="sao-quest-list">`];

    // 1) Main story 3-stage cards
    for (const stage of stages) {
      const meta = statusMeta[stage.status] || statusMeta.not_started;
      parts.push(
        `<div class="sao-quest-card${stage.status === 'done' ? ' done' : ''}">`,
        `  <div class="sao-quest-head">`,
        `    <span class="sao-quest-title">${escHtml(stage.title || stage.id)}</span>`,
        `    <span class="${meta.cls}">${meta.label}</span>`,
        `  </div>`
      );
      if (stage.nextHint) {
        parts.push(`  <div class="sao-quest-desc">${escHtml(stage.nextHint)}</div>`);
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
        parts.push(`  <div class="sao-quest-flags">${escHtml(line)}</div>`);
      }
      parts.push(`</div>`);
    }

    // 2) Side / Exploration Record: Wild Strain Collection (8 spots across overworld + labyrinth)
    const strainTotal = Math.max(1, Number(q.strainsTotal) || 8);
    const strainCollected = Math.max(0, Number(q.strainsCollected) || 0);
    const strainPct = Math.min(100, Math.round((strainCollected / strainTotal) * 100));
    const strainDone = strainCollected >= strainTotal;
    parts.push(
      `<div class="sao-quest-card${strainDone ? ' done' : ''}">`,
      `  <div class="sao-quest-head">`,
      `    <span class="sao-quest-title">支線／探索紀錄・野生菌株採集調查</span>`,
      `    <span class="${strainDone ? 'sao-badge-cyan' : 'sao-badge-gold'}">${strainCollected} / ${strainTotal}</span>`,
      `  </div>`,
      `  <div class="sao-gauge-track"><i class="sao-gauge-fill" style="width:${strainPct}%"></i></div>`,
      `  <div class="sao-quest-desc">${escHtml(`菌毯外環 ${q.overworldStrains || 0}/3・菌母巢道迷宮 ${q.labyrinthStrains || 0}/5`)}</div>`,
      `</div>`,
      `</div>`
    );

    return {
      heading: TAB_HEADINGS.journal,
      html: parts.join(''),
      info: `野生菌株 ${strainCollected}/${strainTotal}`,
    };
  }

  function buildHelpTab() {
    const h = typeof getHelpData === 'function' ? getHelpData() : {};
    const items = h.controls || [
      { key: 'WASD / 方向鍵', desc: '前後左右移動，按住 Shift 加快步伐' },
      { key: '滑鼠拖曳', desc: '按住畫面拖曳以自由環顧視角' },
      { key: 'E 鍵', desc: '與培養槽、野生菌株、傳送陣、菌膜門或菌母互動' },
      { key: '手機操作', desc: '左半邊拖曳虛擬搖桿移動、右半邊拖曳轉動視角' },
      { key: 'M / Esc', desc: '開啟或關閉 SAO 系統選單' },
    ];

    const parts = [`<div class="sao-tab-stack">`, `<div class="sao-help-list">`];
    for (const row of items) {
      parts.push(
        `<div class="sao-help-row">`,
        `  <span class="sao-help-key">${escHtml(row.key)}</span>`,
        `  <span class="sao-help-desc">${escHtml(row.desc)}</span>`,
        `</div>`
      );
    }
    parts.push(`</div>`);

    if (h.routeNote) {
      parts.push(
        `<div class="sao-sub-block">`,
        `  <div class="sao-kv-key">本區探索指引</div>`,
        `  <div class="sao-sub-note">${escHtml(h.routeNote)}</div>`,
        `</div>`
      );
    }

    parts.push(`</div>`);
    return {
      heading: TAB_HEADINGS.help,
      html: parts.join(''),
      info: 'M / Esc 開關',
    };
  }

  function getTabPayload(tabId) {
    if (tabId === 'storage') return buildInventoryTab();
    if (tabId === 'journal') return buildQuestTab();
    if (tabId === 'help') return buildHelpTab();
    return buildStatusTab();
  }

  function renderActiveTab({ animate = false } = {}) {
    const payload = getTabPayload(activeTab);
    lastRenderedHtml = payload.html;
    lastRenderedInfo = payload.info;
    menu.render({
      id: activeTab,
      heading: payload.heading,
      html: payload.html,
      info: payload.info,
      animate: animate && !document.body.classList.contains('still'),
    });
  }

  function refreshActiveTab() {
    if (!menuOpen || !sheet.open) return;
    if (isBlocked()) {
      closeMenu(true);
      return;
    }
    const payload = getTabPayload(activeTab);
    if (payload.info !== lastRenderedInfo) {
      lastRenderedInfo = payload.info;
      menu.mode(payload.info);
    }
    if (payload.html !== lastRenderedHtml) {
      lastRenderedHtml = payload.html;
      const bodyPanel = sheet.querySelector('#body-panel');
      if (bodyPanel) {
        const savedScroll = bodyPanel.scrollTop;
        bodyPanel.innerHTML = payload.html;
        bodyPanel.scrollTop = savedScroll;
      }
    }
  }

  function setTab(tabId) {
    const nextTab = normalizeTabId(tabId);
    if (!nextTab) return;
    const changed = nextTab !== activeTab;
    activeTab = nextTab;
    if (menuOpen && sheet.open) {
      renderActiveTab({ animate: changed });
    }
    emitUiSound('uiClick');
  }

  function finalizeClose() {
    if (!menuOpen) return;
    menuOpen = false;
    emitUiSound('uiClose');
    clearInterval(refreshTimer);
    refreshTimer = 0;

    if (menuBtn) {
      menuBtn.classList.remove('active');
      menuBtn.setAttribute('aria-expanded', 'false');
    }

    if (typeof onClose === 'function') {
      try {
        onClose();
      } catch {}
    }

    if (prevFocusEl && prevFocusEl.isConnected && !prevFocusEl.hidden && prevFocusEl !== document.body) {
      try {
        prevFocusEl.focus({ preventScroll: true });
      } catch {}
    } else if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    prevFocusEl = null;
  }

  function openMenu(initialTab = null) {
    if (isBlocked()) return false;
    const normalized = normalizeTabId(initialTab);
    const tabChanged = Boolean(normalized && normalized !== activeTab);
    if (normalized) activeTab = normalized;

    if (!menuOpen || !sheet.open) {
      prevFocusEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      menuOpen = true;
      if (typeof onOpen === 'function') {
        try {
          onOpen();
        } catch {}
      }
      emitUiSound('uiOpen');
      if (menuBtn) {
        menuBtn.classList.add('active');
        menuBtn.setAttribute('aria-expanded', 'true');
      }
      renderActiveTab({ animate: false });
      const activeNavBtn = sheet.querySelector('nav [aria-pressed="true"]');
      if (activeNavBtn instanceof HTMLElement) {
        activeNavBtn.autofocus = true;
      }
      if (!sheet.open) {
        sheet.showModal();
      }
      clearInterval(refreshTimer);
      refreshTimer = setInterval(refreshActiveTab, 350);
    } else if (tabChanged) {
      renderActiveTab({ animate: true });
    } else {
      refreshActiveTab();
    }
    return true;
  }

  function closeMenu() {
    if (!menuOpen && !sheet.open) return false;
    if (sheet.open) {
      sheet.close();
    }
    finalizeClose();
    return true;
  }

  function toggleMenu() {
    if (menuOpen && sheet.open) return closeMenu();
    return openMenu();
  }

  // Event wiring
  if (menuBtn) {
    menuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleMenu();
    });
  }

  sheet.addEventListener('click', (e) => {
    if (e.target === sheet) {
      closeMenu();
      return;
    }
    const action = e.target instanceof Element ? e.target.closest('button')?.dataset.action : null;
    if (!action) return;
    if (action === 'close') {
      closeMenu();
      return;
    }
    if (Object.hasOwn(TABS, action)) {
      setTab(action);
    }
  });

  sheet.addEventListener('close', () => {
    finalizeClose();
  });

  return {
    isMenuOpen: () => Boolean(menuOpen && sheet.open),
    openMenu,
    closeMenu,
    toggleMenu,
    setTab,
    getActiveTab: () => activeTab,
  };
}
