// 走近人和物件時的互動：提示（S14）、對話和目前的任務目標。按鍵、觸控和滑鼠都走同一個目標。
import { createInteractTargets } from '../../shared/interact/target.js';
import { errand } from './errand.js';
import { pastAct1 } from './passage.js';
import { lead } from './walk.js';
import { OIL, bearing, goals, prize, sceneOf, sight, spots, title, titles } from './story.js';

const { hypot, round, PI } = Math;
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
  const label = (spot) => spot.prompt ?? ['和' + spot.name[0] + '交談', 'Talk to ' + spot.name[1]];
  function signpost(now) {
    const spot = now && spots.get(now.id);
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
    const spot = spots.get(who),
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
    const spot = spots.get(who),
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
  // 任務的進展只在這裡發生。quiet：同一個選項前面已經提示過。
  async function act(deed, quiet) {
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
    if (deed === 'fill-flask' && !(await host.pay())) return false;
    const r = await errand.advance(deed);
    if (r.quest === OIL && r.prize) return host.tell('斷根鋸刃油壺灌好了', 'The root-severing flask is full'), true;
    if (r.prize) host.tell('取得 ' + prize[0], 'Received: ' + prize[1]);
    else if (r.ok && errand.stage === 'ready') host.tell(errand.warning || '任務紀錄沒有存成功', 'The quest record could not be saved');
    else if (r.ok && !quiet) host.tell('任務目標已更新', 'Quest updated');
    return r.ok;
  }
  function open(id) {
    who = id;
    if (['ready', 'filled'].includes(errand.stage)) errand.settle();
    script = sceneOf(id, errand.stage);
    host.release();
    pick.clear();
    const spot = spots.get(id);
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
    const spot = lead(at, aim.place ?? spots.get(aim.at)),
      away = hypot(spot.x - at.x, spot.z - at.z),
      far = away < 10 ? round(away) : round(away / 5) * 5,
      text = [say(titles[aim.quest] ?? title), say(aim.text), say([far + ' 公尺', far + ' m'])];
    if (text.join() !== written) {
      written = text.join();
      goal.querySelector('b').textContent = text[0];
      goal.querySelector('span').textContent = text[1];
      goal.querySelector('em').textContent = text[2];
    }
    goal.querySelector('i').style.rotate = round((bearing(at, spot, at.yaw) * 180) / PI) + 'deg';
  }
  return {
    get open() {
      return talk.open;
    },
    // 頭上要掛記號的人：有新任務是驚嘆號，等著回報是問號。
    get marks() {
      const aim = goals[errand.stage],
        spot = aim?.at && spots.get(aim.at);
      if (!trek || talk.open || !spot?.model) return [];
      const at = trek.at,
        away = hypot(spot.x - at.x, spot.z - at.z);
      return away < 60 ? [{ id: spot.id + !!aim.turnIn, x: spot.x, y: trek.ground.heightAt(spot) + spot.height + 0.12, z: spot.z, away, done: aim.turnIn }] : [];
    },
    get target() {
      return pick.getInteractTarget();
    },
    use: (e) => pick.dispatch(e) === 'accepted',
    // 步行中每幀呼叫。
    update(at) {
      trek.folk.take(errand.stage === 'ready' || pastAct1(errand.stage));
      if (!talk.open) {
        for (const c of near) {
          const spot = spots.get(c.id);
          c.distance = hypot(spot.x - at.x, spot.z - at.z);
          c.prompt = say(label(spot));
        }
        pick.update(near);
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
}
