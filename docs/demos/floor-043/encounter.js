// 走近人和物件時的互動：提示（S14）、對話和目前的任務目標。按鍵、觸控和滑鼠都走同一個目標。
import { createInteractTargets } from '../../shared/interact/target.js';
import { errand } from './errand.js';
import { pastAct1 } from './passage.js';
import { lead } from './walk.js';
import { loot } from './duel-plan.js';
import { ASCENT, EARTH, FIRE, GROVE, METAL, OIL, QUEST, SUMMIT, WATER, bearing, bills, goals, prize, sceneOf, sight, sites, spots, title, titles } from './story.js';

const { hypot, round, PI } = Math;
// 塔裡一層疊一層，高度差太多的不算在旁邊。
const apart = (o, at) => ((o.y ?? 0) < 20 && (at.y ?? 0) < 20) || Math.abs((o.y ?? 0) - (at.y ?? 0)) < 2.5 ? hypot(o.x - at.x, o.z - at.z) : Infinity;
const make = (tag, id, html = '') => Object.assign(document.createElement(tag), { id, innerHTML: html });

// host 由 main.js 提供：en、release()、focus()、tell(zh, en)、pay()。
export function createEncounter(host) {
  const prompt = make('button', 'prompt', '<kbd>F</kbd><span></span>'),
    goal = make('div', 'goal', '<b></b><p><i aria-hidden="true"></i><span></span><em></em></p>'),
    talk = make('dialog', 'talk', '<h2 id="speaker"><span></span><small></small></h2><p aria-live="polite"></p><div></div>');
  prompt.type = 'button';
  prompt.hidden = goal.hidden = true;
  talk.setAttribute('aria-labelledby', 'speaker');
  document.body.append(goal, prompt, talk);
  const say = (pair) => pair[+host.en],
    part = (q) => talk.querySelector(q);
  let trek = null,
    hud = null,
    // 正在說話的對象、段落和第幾句。
    who = null,
    script = null,
    node = null,
    line = 0,
    busy = false;

  const pick = createInteractTargets({ margin: 0.5, range: 2.6, blocked: () => talk.open });
  // 路上臨時出現的目標：要上油的木傀、鐵箱、營火。由 host.around() 每幀提供。
  const extras = new Map();
  // 眼前的優先：同一顆路石，沒點亮時的提示不一樣。
  const spotOf = (id) => spots.get(id) ?? (sites.has(id) || extras.has(id) ? { ...sites.get(id), ...extras.get(id) } : undefined);
  const label = (spot) => spot.prompt ?? ['和' + spot.name[0] + '交談', 'Talk to ' + spot.name[1]];
  function signpost(now) {
    const spot = now && spotOf(now.id);
    // 觸控時由共用 HUD 顯示互動鍵。
    hud?.clearInteract();
    if (spot && hud) hud.registerInteract({ id: spot.id, label: label(spot), icon: spot.prompt ? 'hand' : 'read' });
    prompt.hidden = !spot || !!hud;
    if (spot) prompt.lastChild.textContent = say(label(spot));
  }
  pick.onChange(signpost);
  prompt.onclick = () => pick.dispatch({ id: 'world.interact', target: pick.getInteractTarget() });

  // ---- 對話 ----
  function show() {
    const spot = spotOf(who),
      last = line >= node.lines.length - 1,
      options = last ? (node.choices ?? []) : [];
    part('h2 span').textContent = say(spot.name);
    part('h2 small').textContent = spot.role ? say(spot.role) : '';
    part('p').textContent = say(node.lines[line]);
    const row = part('div');
    row.replaceChildren();
    const offer = (text, act, hint) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const key = document.createElement('kbd');
      key.textContent = hint;
      btn.append(key, text);
      btn.onclick = act;
      row.append(btn);
    };
    if (options.length) options.forEach((o, i) => offer(say(o.text), () => choose(o), options.length > 1 ? i + 1 : 'F'));
    else offer(last ? say(['離開', 'Leave']) : say(['繼續', 'Next']), next, 'F');
    row.firstChild.focus({ preventScroll: true });
  }
  function enter(id) {
    node = script[id];
    line = 0;
    trek.peer(node.view === 'scope' ? sight : null);
    trek.folk.veil(node.view === 'scope' ? who : null);
    const spot = spotOf(who),
      { x, z } = trek.at;
    trek.folk.attend(who, node.view === 'back' ? { x: 2 * spot.x - x, z: 2 * spot.z - z } : { x, z });
    document.body.classList.toggle('scoped', node.view === 'scope');
    show();
  }
  function next() {
    if (line < node.lines.length - 1) {
      line++;
      show();
    } else talk.close();
  }
  async function choose(option) {
    if (busy) return;
    busy = true;
    try {
      for (const [i, deed] of (option.do ?? []).entries()) if (!(await act(deed, i > 0))) return talk.close();
    } finally {
      busy = false;
    }
    if (!talk.open) return;
    if (option.to) enter(option.to);
    else talk.close();
  }
  // 接下任務，順便把手上缺的材料補給玩家。已經有的不再給。
  async function granted(quest, what) {
    const items = await host.gift(what),
      list = (i) => items.map(({ id, qty }) => [loot[id].name_zh, loot[id].name_en][i] + (qty > 1 ? ' ×' + qty : '')).join(['、', ', '][i]);
    if (!quest) return host.tell(items.length ? '取得 ' + list(0) : '銅楔夠用了，帶多了反而跑不動', items.length ? 'Received: ' + list(1) : 'You have enough wedges. More would only slow you down');
    host.tell('接到任務：' + titles[quest][0] + (items.length ? '。取得 ' + list(0) : ''), 'New quest: ' + titles[quest][1] + (items.length ? '. Received: ' + list(1) : ''));
  }
  // 任務的進展只在這裡發生。quiet：同一個選項前面已經提示過。
  async function act(deed, quiet) {
    if (deed.startsWith('shop:')) {
      // 先收起對話再開貨架。
      setTimeout(() => host.counter(deed.slice(5)));
      return false;
    }
    if (deed === 'board') {
      setTimeout(() => host.board());
      return false;
    }
    if (deed === 'accept-grove') {
      const ok = await errand.accept(GROVE);
      if (ok) {
        host.tell('接到任務：' + titles[GROVE][0] + '。取得 紅絲潤軸桐油', 'New quest: ' + titles[GROVE][1] + '. Received: Red-Silk Spindle Oil');
        await host.gift();
      }
      return ok;
    }
    if (deed === 'accept-fire') {
      const ok = await errand.accept(FIRE);
      if (ok) host.tell('接到任務：' + titles[FIRE][0], 'New quest: ' + titles[FIRE][1]);
      // 齒輪可能早就打到了。
      await host.check();
      return ok;
    }
    if (deed === 'accept-earth') {
      const ok = await errand.accept(EARTH);
      // 球關節和軸瓦可能早就有了，記帳時會一併檢查。
      if (ok) await granted(EARTH, 'bearing');
      return ok;
    }
    if (deed === 'accept-metal') {
      const ok = await errand.accept(METAL);
      if (ok) {
        await granted(METAL, 'wool');
      }
      return ok;
    }
    if (deed === 'accept-ascent' || deed === 'accept-summit') {
      const quest = deed === 'accept-ascent' ? ASCENT : SUMMIT,
        ok = await errand.accept(quest);
      if (ok && !quiet) host.tell('接到任務：' + titles[quest][0], 'New quest: ' + titles[quest][1]);
      // 可能早就走到更上面了。
      await host.check();
      return ok;
    }
    if (deed === 'wedges') return await granted(null, 'wedges'), true;
    if (deed === 'chimes') return setTimeout(() => host.chimes()), false;
    if (deed.startsWith('warp:')) return setTimeout(() => host.warp(deed.slice(5))), false;
    if (deed === 'accept-water') {
      const ok = await errand.accept(WATER);
      if (ok) {
        // 冷晶粉可能早就打到了，記帳時會一併檢查。
        await granted(WATER, 'frost');
      }
      return ok;
    }
    if (['read-spears', 'read-lid', 'read-plate', 'read-wax', 'read-marks'].includes(deed)) {
      const n = await host.read(deed);
      host.tell(`刻文已收錄（${n} / 5）`, `Inscription recorded (${n} / 5)`);
      return true;
    }
    if (deed === 'accept') {
      const ok = await errand.accept();
      if (ok) host.tell('接到任務：' + title[0], 'New quest: ' + title[1]);
      return ok;
    }
    if (deed === 'accept-oil') {
      const ok = await errand.accept(OIL);
      if (ok) host.tell('接到任務：' + titles[OIL][0], 'New quest: ' + titles[OIL][1]);
      // 材料可能早就打到了。
      await host.check();
      return ok;
    }
    // 先付帳再走這一步。付過以後任務沒記成功，下次再來不會重複收費。
    if (deed in bills && !(await host.pay(deed))) return false;
    const r = await errand.advance(deed);
    if (r.ok && bills[deed]?.gear) {
      const { name_zh, name_en } = loot[bills[deed].gear];
      return host.tell('取得 ' + name_zh, 'Received: ' + name_en), true;
    }
    if (['report-corin', 'report-fire', 'report-metal', 'report-water', 'report-earth'].includes(deed) && r.ok) return await host.bounty(), host.tell('取得 4,500 柯爾', 'Received: 4,500 Col'), true;
    if (deed === 'take-wedges' && r.ok) return await granted(null, 'wedges'), true;
    if (deed === 'hear-market' && r.ok) return host.tell('第 43 層主線已完成', 'The main story of Floor 43 is complete'), true;
    if (r.quest === OIL && r.prize) return host.tell('斷根鋸刃油壺灌好了', 'The root-severing flask is full'), true;
    if (r.quest === QUEST && r.prize) host.tell('取得 ' + prize[0] + '。小地圖已開啟', 'Received: ' + prize[1] + '. Minimap unlocked');
    else if (r.ok && errand.stage === 'ready') host.tell(errand.warning || '任務紀錄沒有存成功', 'The quest record could not be saved');
    else if (r.ok && !quiet) host.tell('任務目標已更新', 'Quest updated');
    return r.ok;
  }
  function open(id) {
    who = id;
    if (['ready', 'filled', 'rooted', 'cooled', 'raised', 'struck', 'crossed', 'climbed', 'sounded'].includes(errand.stage)) errand.settle();
    script = host.script?.(id, errand.stage) ?? sceneOf(id, errand.stage, host.lit?.() ?? []);
    host.release();
    pick.clear();
    const spot = spotOf(id);
    trek.face(spot);
    talk.showModal();
    enter('start');
  }
  talk.addEventListener('close', () => {
    document.body.classList.remove('scoped');
    trek?.peer(null);
    trek?.face(null);
    trek?.folk.veil(null);
    trek?.folk.attend(who, null);
    who = null;
    host.focus();
  });
  // 數字選項、F 繼續、上下鍵換選項。Enter、空白鍵和 Esc 由瀏覽器處理。
  talk.addEventListener('keydown', (e) => {
    if (e.isComposing || e.ctrlKey || e.altKey || e.metaKey) return;
    const list = [...part('div').children],
      k = e.key.toLowerCase();
    // 按住不放時不連續翻頁。
    if (e.repeat && ['f', 'enter', ' '].includes(k)) return e.preventDefault();
    if (k === 'f') list.length === 1 && list[0].click();
    else if (k === 'arrowdown' || k === 'arrowup') {
      const n = list.indexOf(document.activeElement) + (k === 'arrowdown' ? 1 : -1);
      list[(n + list.length) % list.length].focus();
    } else if (/^[1-9]$/.test(k) && list.length > 1) list[k - 1]?.click();
    else return;
    e.preventDefault();
  });
  // 每張臉和每件東西的候選資料。物件重複使用，不必每幀新建。
  const near = [...spots.values()].map((spot) => ({ id: spot.id, distance: Infinity, prompt: say(label(spot)), use: () => open(spot.id) }));

  // ---- 目標 ----
  let written = '';
  function guide(at) {
    const aim = goals[errand.stage];
    goal.hidden = !aim;
    if (!aim) return;
    // 隔著城牆時先指向順路的城門。
    const spot = api.aim(at),
      away = spot.left ?? hypot(spot.x - at.x, spot.z - at.z),
      far = away < 10 ? round(away) : round(away / 5) * 5,
      // 要收集的東西直接寫出數量。
      text = [say(titles[aim.quest] ?? title), say(aim.text), say([far + ' 公尺', far + ' m']), ...(host.tally?.(errand.stage) ?? []).map(([name, n, of]) => `${say(name)} ${n}/${of}`)];
    if (text.join() !== written) {
      written = text.join();
      goal.querySelector('b').textContent = text[0];
      goal.querySelector('span').replaceChildren(
        text[1],
        // 數量自成一段，換行時不從中間斷開。
        ...text.slice(3).flatMap((t) => {
          const o = document.createElement('small');
          o.textContent = t;
          return [' ', o];
        }),
      );
      goal.querySelector('em').textContent = text[2];
    }
    goal.querySelector('i').style.rotate = round((bearing(at, spot, at.yaw) * 180) / PI) + 'deg';
  }
  const api = {
    get open() {
      return talk.open;
    },
    // 頭上要掛記號的人：有新任務是驚嘆號，等著回報是問號。
    get marks() {
      const aim = goals[errand.stage],
        spot = aim?.at && spots.get(aim.at);
      if (!trek || talk.open || !spot?.model) return [];
      const at = trek.at,
        away = apart(spot, at);
      return away < 60 ? [{ id: spot.id + !!aim.turnIn, x: spot.x, y: (spot.y ?? trek.ground.heightAt(spot)) + spot.height + 0.12, z: spot.z, away, done: aim.turnIn }] : [];
    },
    get target() {
      return pick.getInteractTarget();
    },
    // 任務走到哪一步，現在要去哪裡。
    get stage() {
      return errand.stage;
    },
    aim(at) {
      const aim = goals[errand.stage];
      if (!aim) return null;
      const goal = aim.at ? spots.get(aim.at) : (host.place(errand.stage) ?? aim.place);
      // 塔裡沿著樓梯和橋指路。
      return host.route?.(at, goal) ?? lead(at, goal);
    },
    use: (e) => pick.dispatch(e) === 'accepted',
    // 步行中每幀呼叫。
    update(at) {
      trek.folk.take(errand.stage === 'ready' || pastAct1(errand.stage));
      if (!talk.open) {
        for (const c of near) {
          const spot = spots.get(c.id);
          c.distance = apart(spot, at);
          c.prompt = say(label(spot));
        }
        extras.clear();
        const list = [];
        for (const o of host.around(at)) {
          extras.set(o.id, o);
          list.push({ id: o.id, distance: Math.max(0, apart(o, at) - (o.wide ?? 0)), prompt: say(label(o)), use: o.talk ? () => open(o.id) : o.use });
        }
        pick.update(list.length ? [...near, ...list] : near);
      }
      guide(at);
    },
    begin(t, touch) {
      trek = t;
      hud = touch;
      signpost(pick.current);
    },
    // 回到地圖時收起所有提示。
    leave() {
      if (talk.open) talk.close();
      pick.clear();
      signpost(null);
      hud = null;
      goal.hidden = true;
    },
  };
  return api;
}
