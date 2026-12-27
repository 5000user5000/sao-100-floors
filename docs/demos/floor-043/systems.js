// 全塔共用系統的接線：選單（S02）、存檔（S06）、選用的桌面鍵位（S08）。登入（S01）在 entry.js。
// 往後改由主程式掛載時，換掉這一檔和 entry.js 即可，場景不必動。
import { createMenu, paintVolume, settingsPanel, syncSettings } from '../../shared/aincrad-ui/menu.js';
import { entryLevel, openSave, isUnlocked } from '../../shared/aincrad-save/save.js';
import { arrival, prefs, store } from './entry.js';
import { errand } from './errand.js';
import { expToNext, loot } from './duel-plan.js';
import { FILLED, payBill, shortOf, takeLoot, toTake, worthOf } from './purse.js';
import { ASCENT, QUEST, SUMMIT, bill, bills, bounty, gifts, goals, prize, quests, titles } from './story.js';
import { GLAZE, JOINT, PATTENS, WATERSKIN, WEDGE, hushed, owesSpire, recordSpire, rise, lay, owesEarth, recordEarth, rough } from './wares.js';
import { AMBER, BELL, BLOSSOM, CANVAS, COG, GEAR, GEM, GLASS, HIGH, HONEY, MID, PLUGS, POWDER, SALT, SALVE, SILK, STRAPS, TUNG, achieved, blend, calm, cold, fresh, join, lit, merge, mix, oilIn, owesGrove, owesKiln, owesRail, owesTide, recordGrove, recordKiln, recordRail, recordTide, still, trade } from './wares.js';
import { coat } from './root-plan.js';
import { FLOOR, actionAdapter, afterOil, grades, lastWalk, owesAct, record, recordAct, recordWalk, visited, writePrefs } from './passage.js';

const by = (id) => document.getElementById(id);
const tabs = { profile: ['角色', 'PLAYER'], journal: ['任務', 'QUESTS'], map: ['地圖', 'MAP'], skills: ['招式', 'MOVES'], settings: ['設定', 'SYSTEM'] };
// 本層沒有環境音和觀測工具，對應的共用開關不顯示。
const absent = ['.ac-observe'];

const { min, max } = Math;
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
      info: taken.some((q) => q.id === SUMMIT) ? say('第四幕', 'ACT IV') : taken.some((q) => q.id === ASCENT) ? say('第三幕', 'ACT III') : taken.some((q) => q.id !== QUEST) ? say('第二幕', 'ACT II') : say('第一幕', 'ACT I'),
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
  // 招式頁。點開才載入，影片放在資產倉。
  let leave = null;
  async function skills() {
    menu.render({ id: 'skills', html: '<p class="f43-note"></p>', info: say('招式影像', 'MOVE FILMS'), animate: !prefs.quiet });
    const note = sheet.querySelector('.f43-note');
    note.textContent = say('載入中', 'Loading');
    try {
      const { artsPanel, openArts } = await import('./arts.js');
      // 載入的途中可能已經換頁或關掉。
      if (!note.isConnected || !sheet.open) return;
      note.outerHTML = artsPanel;
      leave = openArts(sheet.querySelector('.f43-arts'), { say, volume: () => (prefs.muted ? 0 : prefs.effects / 100) });
    } catch (e) {
      console.warn('[floor-043] arts', e);
      note.textContent = say('招式頁沒有載入成功，請再開一次', 'The page did not load. Please open it again');
    }
  }
  function quit() {
    leave?.();
    leave = null;
  }
  errand.onChange(() => {
    refresh();
    bank();
  });
  const pages = { profile, journal, map, skills, settings };
  function open(id = page) {
    quit();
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
  sheet.addEventListener('close', () => {
    quit();
    host.focus();
  });
  function refresh() {
    // 設定和招式頁不顯示存檔，重畫會打斷操作和播放。
    if (sheet.open && !['settings', 'skills'].includes(page)) pages[page]();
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
    adopt();
    refresh();
    bank();
    await keep2();
    host.lit?.(realms());
    // 上次可能在記下材料之後、推進任務之前就關了頁面。
    if (arrival.formal && state.status === 'ok') await check();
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
    if (create) deposit().then(keep2).then(check);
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
  // ---- 軸木林、古窯、階硯臺、鳴鉚嶺、鏡堤和孤塔 ----
  // 油量、砍斷的樹瘤、開過的箱子。沒有存檔時留在這一頁，建立以後補寫。
  let act2 = fresh(),
    kiln = cold(),
    rail = still(),
    tide = calm(),
    quarry = rough(),
    high = hushed(),
    // 已經用掉、還沒寫進存檔的消耗品。
    owed = {},
    syncing = null;
  function adopt() {
    if (!syncing) act2.oil = state.doc && arrival.formal ? max(oilIn(state.doc), 0) : act2.oil;
    act2 = blend(arrival.formal ? state.doc?.floor043_world?.act2 : null, act2);
    kiln = mix(arrival.formal ? state.doc?.floor043_world?.kiln : null, kiln);
    rail = join(arrival.formal ? state.doc?.floor043_world?.rail : null, rail);
    tide = merge(arrival.formal ? state.doc?.floor043_world?.tide : null, tide);
    quarry = lay(arrival.formal ? state.doc?.floor043_world?.quarry : null, quarry);
    high = rise(arrival.formal ? state.doc?.floor043_world?.spire : null, high);
    if (!syncing) host.packed?.();
  }
  function keep2() {
    host.packed?.();
    if (syncing || !writable() || (!owesGrove(state.doc, act2) && !owesKiln(state.doc, kiln) && !owesRail(state.doc, rail) && !owesTide(state.doc, tide) && !owesEarth(state.doc, quarry) && !owesSpire(state.doc, high) && !Object.values(owed).some(Boolean))) return syncing ?? Promise.resolve();
    const used = { ...owed },
      now = structuredClone(act2),
      fire = structuredClone(kiln),
      ore = structuredClone(rail),
      sea = structuredClone(tide),
      land = structuredClone(quarry),
      peak = structuredClone(high);
    return (syncing = save
      .patch((w) => {
        for (const [id, n] of Object.entries(used)) if (n) w.removeItem(id, min(n, w.count(id)) || 1);
        recordGrove(w, now);
        if (owesKiln(w.get(), fire)) recordKiln(w, fire);
        if (owesRail(w.get(), ore)) recordRail(w, ore);
        if (owesTide(w.get(), sea)) recordTide(w, sea);
        if (owesEarth(w.get(), land)) recordEarth(w, land);
        if (owesSpire(w.get(), peak)) recordSpire(w, peak);
      })
      .then((r) => {
        if (r.ok) {
          for (const id in used) owed[id] -= used[id];
          state = { status: 'ok', doc: r.doc, notice: r.notice };
        } else {
          console.warn('[floor-043] save', r.status, r.reason);
          notice(say('進度還沒存成功，下次會再試', 'Progress is not saved yet. It will be tried again'));
        }
        return r.ok;
      })
      .catch((e) => (console.error('[floor-043] save', e), false))
      .then((ok) => {
        syncing = null;
        refresh();
        host.packed?.();
        // 寫入途中又有變化。
        if (ok) return keep2();
      }));
  }
  const left = (id) => max(0, holding().have(id) - (owed[id] ?? 0));
  // 用掉一個。這一頁暫存的先扣。
  function use(id) {
    const mine = purse.items.get(id) ?? 0;
    if (mine) mine > 1 ? purse.items.set(id, mine - 1) : purse.items.delete(id);
    else owed[id] = (owed[id] ?? 0) + 1;
    return keep2();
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
  async function check() {
    const { have } = holding();
    if (errand.stage === 'cut-shears' && Object.entries(bill.items).every(([id, n]) => have(id) >= n)) return errand.advance('cut-shears');
    // 境域裡的步驟可能早就做到了，一次補上。
    while (achieved(errand.stage, act2, kiln, (id) => holding().have(id), rail, tide, quarry, high)) if (!(await errand.advance(errand.stage)).ok) return;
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
  // 付一張帳單。name 是任務的那一步，見 story.js 的 bills。
  async function pay(name = 'fill-flask') {
    const due = bills[name],
      worn = { bracers: rail, boots: tide, treads: quarry }[due.slot] ?? kiln;
    if (due.slot && worn[due.slot]) return true;
    await flushing;
    await deposit();
    const { have, col } = holding(),
      lack = shortOf(have, col, due);
    let why = lack;
    if (!lack && writable()) {
      const r = await save.patch((w) => payBill(w, name));
      if (r.ok) state = { status: 'ok', doc: r.doc, notice: r.notice };
      else {
        why = 'save';
        console.warn('[floor-043] save', r.status, r.reason);
      }
    } else if (!lack) {
      purse.col -= due.col;
      for (const [k, need] of Object.entries(due.items)) for (const [id, n] of toTake(have, k, need, due)) purse.items.set(id, purse.items.get(id) - n);
    }
    refresh();
    if (!why) {
      if (due.slot) worn[due.slot] = true;
      else act2.oil = coat.charges;
      keep2();
      return true;
    }
    const lacking = why === 'col' ? ['柯爾', 'Col'] : loot[why] && [loot[why].name_zh, loot[why].name_en];
    notice(why === 'save' ? say('這次沒有存成功，東西和錢都沒有扣', 'Not saved. Nothing was taken') : say('還差 ', 'Still short of ') + say(...lacking));
    return false;
  }
  // 在店裡買一件。傳回買到沒有，meal 和 refill 當場生效。
  const refusal = { not_enough_col: ['柯爾不夠', 'Not enough Col'], bag_full: ['油壺還是滿的', 'The flask is already full'], save: ['這次沒有存成功，錢沒有扣', 'Not saved. Nothing was charged'] };
  async function buy(who, id) {
    await flushing;
    await deposit();
    const full = (k) => k === 'refill' && act2.oil >= coat.charges,
      done = [];
    let r;
    const deal = (book) => trade(book, who, id, full, realms());
    if (writable()) {
      let result = null;
      const wrote = await save.patch((w) => {
        done.length = 0;
        result = deal({
          col: () => w.get().player.col ?? 0,
          add: (n) => {
            if (!w.addCol(n)) throw Error('col');
          },
          count: (k) => w.count(k),
          give: (k, n) => (k in { meal: 1, refill: 1 } ? done.push(k) : w.addItem(k, n, { category: 'material', ...loot[k] })),
        });
        if (!result.ok) throw Error(result.reason);
      }).catch((e) => ({ ok: false, reason: e.message }));
      if (wrote.ok) state = { status: 'ok', doc: wrote.doc, notice: wrote.notice };
      r = wrote.ok ? result : result && !result.ok ? result : { ok: false, reason: 'save' };
    } else r = deal({ col: () => holding().col, add: (n) => (purse.col += n), count: left, give: (k, n) => (k in { meal: 1, refill: 1 } ? done.push(k) : pocket({ exp: 0, col: 0, items: [{ id: k, qty: n }] })) });
    if (r.ok && done.includes('refill')) act2.oil = coat.charges;
    refresh();
    await keep2();
    host.packed?.();
    // 買齊了縫斗篷的帆布。
    if (r.ok) await check();
    return { ok: r.ok, why: r.ok ? null : say(...(refusal[r.reason] ?? refusal.save)) };
  }
  // 戰鬥裡用掉的東西是哪一樣。
  const goods = { high: HIGH, mid: MID, gem: GEM, tender: SILK, salve: SALVE, cog: COG, plugs: PLUGS, honey: HONEY, bell: BELL, salt: SALT, straps: STRAPS, glaze: GLAZE, pattens: PATTENS, wedge: WEDGE, water: WATERSKIN };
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
  const realms = () => [...new Set([...lit(arrival.formal ? state.doc : null), ...(act2.cleared ? ['wood'] : []), ...(kiln.cleared ? ['fire'] : []), ...(rail.cleared ? ['metal'] : []), ...(tide.cleared ? ['water'] : []), ...(quarry.cleared ? ['earth'] : [])])];
  return {
    open,
    buy,
    // 身上有什麼。戰鬥時的快捷欄照這份填。
    get pack() {
      return { oil: act2.oil, high: left(HIGH), mid: left(MID), gem: left(GEM), tender: left(SILK), tung: left(TUNG), salve: left(SALVE), cog: left(COG), canvas: left(CANVAS), blossom: left(BLOSSOM), gear: left(GEAR), glass: left(GLASS), plugs: left(PLUGS), honey: left(HONEY), amber: left(AMBER), bell: left(BELL), salt: left(SALT), straps: left(STRAPS), powder: worthOf(left, POWDER, bills['forge-boots']), boots: tide.boots, joint: left(JOINT), glaze: left(GLAZE), pattens: left(PATTENS), treads: quarry.treads, wedge: left(WEDGE), water: left(WATERSKIN), fork: high.fork, bracers: rail.bracers, cloak: kiln.cloak, goggles: kiln.goggles, col: holding().col };
    },
    // 油壺灌過油沒有。
    get flask() {
      return act2.oil > 0 || afterOil(errand.stage) || !!state.doc?.world_flags?.[FILLED];
    },
    get grove() {
      return act2;
    },
    get kiln() {
      return kiln;
    },
    get rail() {
      return rail;
    },
    get tide() {
      return tide;
    },
    get quarry() {
      return quarry;
    },
    get spire() {
      return high;
    },
    // 存檔裡的旗標。
    flag: (id) => state.doc?.world_flags?.[id],
    // 身上有幾個。
    has: (id) => left(id),
    get lit() {
      return realms();
    },
    spend(id) {
      if (id === 'oil') act2.oil = max(0, act2.oil - 1);
      else if (id in goods) return use(goods[id]);
      else return;
      return keep2();
    },
    // 營火旁用一份桐油補滿油壺。
    brew() {
      if (!left(TUNG) || act2.oil >= coat.charges) return false;
      act2.oil = coat.charges;
      use(TUNG);
      return true;
    },
    // 境域裡做成了一件事。
    async note(change) {
      change(act2, kiln, rail, tide, quarry, high);
      host.lit?.(realms());
      await keep2();
      await check();
    },
    bounty: () => earn({ exp: 0, col: bounty, items: [] }),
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
