// 全塔共用系統的接線：選單（S02）、存檔（S06）、選用的桌面鍵位（S08）。登入（S01）在 entry.js。
// 往後改由主程式掛載時，換掉這一檔和 entry.js 即可，場景不必動。
import { createMenu, paintVolume, settingsPanel, syncSettings } from '../../shared/aincrad-ui/menu.js';
import { entryLevel, openSave, isUnlocked } from '../../shared/aincrad-save/save.js';
import { arrival, prefs, store } from './entry.js';
import { errand } from './errand.js';
import { expToNext, loot } from './duel-plan.js';
import { payBill, shortOf, takeLoot } from './purse.js';
import { OIL, bill, gifts, goals, prize, quests, titles } from './story.js';
import { FLOOR, actionAdapter, grades, lastWalk, owesAct, record, recordAct, recordWalk, visited, writePrefs } from './passage.js';

const by = (id) => document.getElementById(id);
const tabs = { profile: ['角色', 'PLAYER'], journal: ['任務', 'QUESTS'], map: ['地圖', 'MAP'], settings: ['設定', 'SYSTEM'] };
// 本層沒有環境音、小地圖和觀測工具，對應的共用開關不顯示。
const absent = ['.ac-observe', '[data-action=toggle-radar]'];

export function connect(host) {
  const sheet = by('window'),
    menu = createMenu(sheet, tabs, '043');
  const say = (zh, en) => (host.en ? en : zh);
  let page = 'settings',
    save = null,
    state = { status: 'waiting', doc: null },
    // 存檔動作的結果，顯示在角色頁。
    message = null,
    fading = 0;
  function notice(text) {
    const el = by('notice');
    el.textContent = text;
    el.hidden = false;
    clearTimeout(fading);
    fading = setTimeout(() => (el.hidden = true), 2600);
  }

  // ---- 選單 ----
  function describe() {
    const { status, reason, doc } = state;
    if (status === 'waiting') return say('正在讀取存檔', 'Reading the save');
    if (state.notice) return say(state.notice.zh, state.notice.en);
    if (status === 'empty')
      return arrival.formal
        ? say('還沒有共用存檔。瀏覽地圖不需要存檔。', 'No shared save yet. The map works without one.')
        : say('還沒有共用存檔。', 'No shared save yet.');
    if (status === 'unusable') return say('存檔內容有問題，已保留原檔，本頁不寫入。', 'The save cannot be read. It is kept as is and nothing is written.');
    if (status === 'readonly') return say('存檔的版本較新，本頁只讀不寫。', 'The save is from a newer version. Read only here.');
    if (!doc) return say('讀不到存檔', 'Save unavailable') + (reason ? ' · ' + reason : '');
    if (!arrival.formal) return say('直達網址只讀存檔，不留下紀錄。', 'Direct links read the save without changing it.');
    return say('去過的地方會自動記錄。', 'Visited places are recorded.');
  }
  function profile() {
    const { doc } = state,
      p = doc?.player,
      rows = [[say('名稱', 'Name'), p?.handle ?? (arrival.playerId || say('訪客', 'Guest'))]];
    if (doc)
      rows.push(
        [say('等級', 'Level'), p.level],
        [say('柯爾', 'Col'), p.col ?? 0],
        [say('所在樓層', 'Current floor'), doc.progression.current_floor],
        [say('第 43 層', 'Floor 43'), isUnlocked(doc, FLOOR) ? say('已開通', 'Unlocked') : say('未開通', 'Locked')],
        [say('去過的機位', 'Places visited'), visited(doc).length + ' / ' + host.views.length],
      );
    menu.render({
      id: 'profile',
      html: `<dl class="f43-facts">${rows.map(() => '<div><dt></dt><dd></dd></div>').join('')}</dl><p class="f43-note"></p><div class="ac-settings"><div class="ac-links"></div></div>`,
      info: say('共用存檔', 'SHARED SAVE'),
      animate: !prefs.quiet,
    });
    // 名稱來自玩家，只能當純文字放進去。
    [...sheet.querySelectorAll('.f43-facts > div')].forEach((row, i) => {
      row.children[0].textContent = rows[i][0];
      row.children[1].textContent = rows[i][1];
    });
    sheet.querySelector('.f43-note').textContent = [message, describe()].filter(Boolean).join('\n');
    const links = sheet.querySelector('.ac-links'),
      last = doc?.floor043_world?.viewer?.last;
    const offer = (action, text) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.action = action;
      btn.textContent = text;
      links.append(btn);
    };
    if (state.status === 'unavailable') offer('retry', say('重試', 'Retry'));
    if (state.status === 'empty' && arrival.formal) offer('begin', say('從第 43 層建立存檔', 'Create a save on floor 43'));
    if (last && last !== host.current && host.views.some((v) => v.id === last)) offer('go:' + last, say('回到上次的 ', 'Return to ') + last);
    if (lastWalk(doc)) offer('walk', say('從上次步行的位置繼續', 'Continue the last walk'));
    if (doc) offer('export', say('匯出存檔', 'Export save'));
    links.hidden = !links.childElementCount;
  }
  function map() {
    const seen = visited(state.doc);
    menu.render({
      id: 'map',
      html: `<div class="f43-places">${host.views.map((v) => `<button type="button" data-action="go:${v.id}"${v.id === host.current ? ' aria-current="true"' : ''}><b>${v.id}</b><span></span>${seen.includes(v.id) ? '<i>◆</i>' : ''}</button>`).join('')}</div>`,
      info: say('去過 ', 'VISITED ') + seen.length + ' / ' + host.views.length,
      animate: !prefs.quiet,
    });
    sheet.querySelectorAll('.f43-places span').forEach((el, i) => (el.textContent = host.name(host.views[i])));
  }
  function settings() {
    prefs.quality = Object.keys(grades).find((k) => grades[k] === host.quality);
    prefs.quiet = !host.motion;
    menu.render({ id: 'settings', html: settingsPanel(prefs), info: say('本層設定', 'FLOOR SETTINGS'), animate: !prefs.quiet });
    for (const q of absent) sheet.querySelector(q).hidden = true;
    sheet.querySelector('[data-level=ambient]').closest('label, .ac-line, div').hidden = true;
    const level = sheet.querySelector('[data-level=effects]');
    level.value = prefs.effects;
    paintVolume(level);
    const trial = document.createElement('button');
    trial.type = 'button';
    trial.className = 'ac-line';
    trial.dataset.action = 'toggle-desk';
    trial.setAttribute('role', 'switch');
    trial.innerHTML = '<span></span><i class="ac-switch" aria-hidden="true"></i>';
    trial.firstChild.textContent = say('共用鍵位（試行）', 'Shared key layout (trial)');
    // 只有觸控的裝置用不到。
    trial.hidden = !matchMedia('(any-pointer: fine)').matches;
    sheet.querySelector('.ac-audio').before(trial);
    syncSettings(sheet, prefs);
  }
  // 任務頁。進度來自共用任務日誌，與存檔分開。
  function journal() {
    const { stage, taken, kept, warning } = errand,
      list = taken.map((t) => ({ ...t, ...[...quests.values()].find((q) => q.id === t.id) })).reverse();
    menu.render({
      id: 'journal',
      html: `${list.map((q) => `<h3 class="f43-quest"></h3><ol class="f43-steps">${q.steps.map((_, i) => `<li${i < q.done ? ' class="past"' : i === q.done ? ' aria-current="step"' : ''}></li>`).join('')}</ol>`).join('') || '<h3 class="f43-quest"></h3>'}<p class="f43-note"></p>`,
      info: taken.some((q) => q.id === OIL) ? say('第二幕', 'ACT II') : say('第一幕', 'ACT I'),
      animate: !prefs.quiet,
    });
    sheet.querySelectorAll('.f43-quest').forEach((el, i) => (el.textContent = list[i] ? say(...titles[list[i].id]) + (list[i].over ? say('　完成', '　Complete') : '') : say('還沒有接到任務', 'No quests yet')));
    const steps = list.flatMap((q) => q.steps);
    sheet.querySelectorAll('.f43-steps li').forEach((el, i) => (el.textContent = say(...goals[steps[i].id].text)));
    sheet.querySelector('.f43-note').textContent = [
      stage === 'new' && say('按 V 開始步行，到望塔街口的蜜餅攤找榛婆。', 'Press V to walk, then find Granny Hazel at the honey-cake stall.'),
      stage === 'done' && say('第一幕已完成，取得 ', 'Act I complete. Received: ') + say(...prize),
      stage === 'done' && kept && (state.doc?.world_flags?.flag_f043_story_act1 ? say('東西已經放進共用存檔。', 'The items are in your shared save.') : state.status === 'empty' && say('還沒有共用存檔。建立存檔後，東西會自動放進去。', 'No shared save yet. The items go in once you create one.')),
      warning,
      !kept && say('直達網址的任務進度不會保存。從首頁進入才會記錄。', 'Direct links do not keep quest progress. Start from the entry page to record it.'),
    ].filter(Boolean).join('\n');
  }
  errand.onChange(() => {
    refresh();
    bank();
  });
  const pages = { profile, journal, map, settings };
  function open(id = page) {
    page = id;
    message = null;
    host.release();
    // H 隱藏介面時選單也會被藏起來，先恢復。
    document.body.classList.remove('clean');
    pages[id]();
    if (!sheet.open) sheet.showModal();
  }
  const keep = () => {
    if (!writePrefs(store, prefs)) notice(say('瀏覽器不允許保存設定', 'Settings cannot be saved in this browser'));
    syncSettings(sheet, prefs);
  };
  const deeds = {
    close: () => sheet.close(),
    help: () => {
      sheet.close();
      host.help();
    },
    home: () => (location.href = new URL('../../', import.meta.url).href),
    retry: () => load(),
    walk: () => {
      sheet.close();
      host.walk(lastWalk(state.doc));
    },
    begin: () => write(host.current, true),
    export: async () => {
      const r = await save.exportFile();
      message = r.ok ? say('已匯出 ', 'Exported ') + r.filename : say('匯出失敗：', 'Export failed: ') + r.reason;
      refresh();
    },
  };
  sheet.addEventListener('click', (e) => {
    if (e.target === sheet) return sheet.close();
    const act = e.target.closest('[data-action]')?.dataset.action;
    if (!act) return;
    if (pages[act]) open(act);
    else if (act.startsWith('go:')) {
      sheet.close();
      host.go(act.slice(3));
    } else if (act.startsWith('quality-')) {
      prefs.quality = act.slice(8);
      host.quality = grades[prefs.quality];
      keep();
    } else if (act.startsWith('toggle-')) {
      if (act === 'toggle-muted') host.sounding();
      const k = act.slice(7);
      prefs[k] = !prefs[k];
      if (k === 'quiet') host.motion = !prefs.quiet;
      if (k === 'desk') prefs.desk ? takeOver() : handBack();
      keep();
    } else deeds[act]?.();
  });
  sheet.addEventListener('input', (e) => {
    if (e.target.dataset.level !== 'effects') return;
    prefs.effects = +e.target.value;
    paintVolume(e.target);
  });
  sheet.addEventListener('change', (e) => e.target.dataset.level === 'effects' && keep());
  sheet.addEventListener('close', () => host.focus());
  function refresh() {
    if (sheet.open && page !== 'settings') pages[page]();
  }

  // ---- 桌面鍵位試行 ----
  // 本層的舊按鍵掛在畫布的 on* 屬性上，可以整組拿下再放回，兩套不會同時收到同一次按鍵。
  const { canvas } = host,
    handlers = ['onkeydown', 'onkeyup', 'onwheel'],
    native = Object.fromEntries(handlers.map((k) => [k, canvas[k]]));
  let input = null,
    turnOver = 0;
  function handBack() {
    turnOver++;
    input?.dispose();
    input = null;
    Object.assign(canvas, native);
    host.release();
  }
  async function takeOver() {
    const turn = ++turnOver;
    try {
      const { mountDesktop } = await import('../../shared/desktop-input/desktop.mjs');
      if (turn !== turnOver || input) return;
      const adapter = actionAdapter(Object.assign(Object.create(host.controls), { menu: open })),
        // 拖曳和右鍵平移由指標事件處理，不必每次提示。
        quietly = ['camera.look', 'combat.attack', 'move.sprint', 'camera.focus'];
      for (const k of handlers) canvas[k] = null;
      input = mountDesktop({
        canvas,
        floor: FLOOR,
        active: () => !sheet.open && !host.busy,
        getInteractTarget: () => host.target,
        adapter: {
          reset: adapter.reset,
          dispatch(e) {
            const result = adapter.dispatch(e);
            if (result !== 'accepted' && !quietly.includes(e.id)) notice(say('這裡沒有這個動作', 'Not available here'));
            return result;
          },
        },
        present: ({ wheel }) => wheel && notice(say('地圖瀏覽沒有輪盤動作', 'No wheel actions in the map viewer')),
        onError(e) {
          console.error('[floor-043] input', e);
          input = null;
          fallBack();
        },
      });
    } catch (e) {
      console.error('[floor-043] input', e);
      fallBack();
    }
  }
  function fallBack() {
    prefs.desk = false;
    handBack();
    if (sheet.open) syncSettings(sheet, prefs);
    notice(say('共用鍵位無法使用，已換回原本的按鍵', 'Shared keys failed. The original keys are back'));
  }
  if (prefs.desk) takeOver();

  // ---- 共用存檔 ----
  async function load() {
    state = await save.load();
    refresh();
    bank();
  }
  let written = null;
  // 沒有存檔時不自動建立，要玩家自己按。
  async function write(id, create = false) {
    if (!arrival.formal || !(state.status === 'ok' || (create && state.status === 'empty'))) return;
    if (id === written && !create) return;
    written = id;
    const r = await save.patch((w) => record(w, id));
    if (r.ok) state = { status: 'ok', doc: r.doc, notice: r.notice };
    else {
      written = null;
      console.warn('[floor-043] save', r.status, r.reason);
      message = say('這次沒有存成功：', 'Not saved: ') + (r.reason ?? r.status);
      if (!sheet.open) notice(message);
    }
    refresh();
    bank();
    if (create) deposit().then(check);
  }
  // 步行停下或結束時記下位置。沒有存檔就不記，也不改動續玩位置。
  async function keepWalk(at) {
    if (!arrival.formal || state.status !== 'ok') return;
    const r = await save.patch((w) => recordWalk(w, at));
    if (r.ok) state = { status: 'ok', doc: r.doc, notice: r.notice };
    else console.warn('[floor-043] save', r.status, r.reason);
    refresh();
  }
  // 第一幕的旗標和物品。沒有存檔時先不寫，等玩家建立以後再補上。
  let banking = false;
  async function bank() {
    const { stage } = errand;
    if (banking || !save || !arrival.formal || state.status !== 'ok' || !owesAct(state.doc, stage)) return;
    banking = true;
    const r = await save.patch((w) => recordAct(w, stage, gifts)).finally(() => (banking = false));
    if (r.ok) {
      state = { status: 'ok', doc: r.doc, notice: r.notice };
      // 寫入的途中任務又往前走了。
      bank();
    } else {
      console.warn('[floor-043] save', r.status, r.reason);
      notice(say('任務物品沒有存成功，下次進來會再試', 'Quest items were not saved. They will be tried again next time'));
    }
    refresh();
  }
  // ---- 戰利品 ----
  // 沒有共用存檔時收穫先留在這一頁，建立存檔後一次補進去。直達網址永遠不寫。
  const purse = { exp: 0, col: 0, items: new Map() };
  const writable = () => !!save && arrival.formal && state.status === 'ok';
  const holding = () => {
    const doc = writable() ? state.doc : null,
      kept = (id) => (doc?.inventory.items ?? []).filter((o) => o.item_id === id && !o.key_item).reduce((n, o) => n + o.qty, 0);
    return { have: (id) => kept(id) + (purse.items.get(id) ?? 0), col: (doc?.player.col ?? 0) + purse.col };
  };
  const pocket = ({ exp, col, items }) => {
    purse.exp += exp;
    purse.col += col;
    for (const { id, qty } of items) purse.items.set(id, (purse.items.get(id) ?? 0) + qty);
  };
  let flushing = null,
    warnedOnce = false;
  // 把手上還沒寫的一次寫進去。寫失敗就留著，下次再試。
  function deposit() {
    if (!writable() || !(purse.exp || purse.col || purse.items.size)) return Promise.resolve();
    return (flushing ??= (async () => {
      const gain = { exp: purse.exp, col: purse.col, items: [...purse.items].map(([id, qty]) => ({ id, qty })) },
        r = await save.patch((w) => takeLoot(w, gain));
      if (r.ok) {
        purse.exp -= gain.exp;
        purse.col -= gain.col;
        for (const { id, qty } of gain.items) purse.items.get(id) > qty ? purse.items.set(id, purse.items.get(id) - qty) : purse.items.delete(id);
        state = { status: 'ok', doc: r.doc, notice: r.notice };
      } else {
        console.warn('[floor-043] save', r.status, r.reason);
        notice(say('戰利品還沒存成功，先留在這一頁', 'The spoils are not saved yet. They stay on this page'));
      }
      refresh();
    })().finally(() => (flushing = null)));
  }
  // 材料夠了，任務就往前走。
  function check() {
    const { have } = holding();
    if (errand.stage === 'cut-shears' && Object.entries(bill.items).every(([id, n]) => have(id) >= n)) return errand.advance('cut-shears');
  }
  async function earn(gain) {
    pocket(gain);
    await flushing;
    await deposit();
    if (!writable() && !warnedOnce) {
      warnedOnce = true;
      notice(arrival.formal ? say('還沒有共用存檔，收穫先留在這一頁', 'No shared save yet. The spoils stay on this page') : say('直達網址的收穫不會保存', 'Spoils are not kept on a direct link'));
    }
    await check();
  }
  // 付瑪拉的帳單。
  async function pay() {
    await flushing;
    await deposit();
    const { have, col } = holding(),
      lack = shortOf(have, col);
    let why = lack;
    if (!lack && writable()) {
      const r = await save.patch(payBill);
      if (r.ok) state = { status: 'ok', doc: r.doc, notice: r.notice };
      else {
        why = 'save';
        console.warn('[floor-043] save', r.status, r.reason);
      }
    } else if (!lack) {
      purse.col -= bill.col;
      for (const [id, n] of Object.entries(bill.items)) purse.items.set(id, purse.items.get(id) - n);
    }
    refresh();
    if (!why) return true;
    const name = why === 'col' ? ['柯爾', 'Col'] : loot[why] && [loot[why].name_zh, loot[why].name_en];
    notice(why === 'save' ? say('這次沒有存成功，東西和錢都沒有扣', 'Not saved. Nothing was taken') : say('還差 ', 'Still short of ') + say(...name));
    return false;
  }
  let settling = 0;
  arrival.done.then(async () => {
    save = openSave({
      floor: FLOOR,
      handle: arrival.playerId || undefined,
      readOnly: !arrival.formal,
      onStorageIssue: ({ notice: n }) => notice(say(n.zh, n.en)),
    });
    const off = save.onChange(() => load());
    addEventListener('pagehide', () => {
      off();
      save.close();
      input?.dispose();
    }, { once: true });
    addEventListener('pageshow', (e) => {
      if (e.persisted) location.reload();
    });
    await load();
    host.ranked?.();
    write(host.current);
  }).catch((e) => {
    console.error('[floor-043] save', e);
    state = { status: 'failed', doc: null };
    refresh();
  });
  return {
    open,
    earn,
    pay,
    check,
    // 等級和這一級累積的經驗。還沒有存檔時由本層入場等級起算。
    get rank() {
      const p = state.doc?.player,
        low = entryLevel(FLOOR);
      // 等級低於本層入場等級時，戰鬥照入場等級算，存檔裡的等級不動。
      let level = Math.max(low, p?.level ?? 0),
        exp = (p?.level >= low ? p.exp : 0) + purse.exp;
      while (exp >= expToNext(level)) exp -= expToNext(level++);
      return { level, exp, name: p?.handle || arrival.playerId || 'PLAYER' };
    },
    walked: (at) => save && keepWalk(at),
    // 換機位後停留一下才記，連續切換只寫最後一處。
    moved(id) {
      clearTimeout(settling);
      settling = setTimeout(() => save && write(id), 1500);
    },
  };
}
