// Dolvarren's errands in the tower's shared quest log · MIT · AI-assisted · @5000user5000
import { defineQuests, createQuestLog } from '../../shared/quest-log/quest-log.js';
import { t } from './words.js';

export const quests = [
  { floor: 68, id: 'the-relief', title: t('交班', 'The Relief'), steps: [
    { id: 'first-bell', text: t('敲響一座鐘', 'Ring one of the bells') },
    { id: 'second-bell', text: t('敲響另一座鐘，讓橋落下來', 'Ring the other, and bring down the bridge') },
    { id: 'cross', text: t('過橋，穿過聖堂的灰幕', 'Cross the bridge and pass through the veil in the sanctuary') },
    { id: 'end-the-watch', text: t('讓夜班結束', 'End the watch') },
  ] },
  { floor: 68, id: 'upside-down', title: t('爐邊的倒字', 'Upside Down'), steps: [
    { id: 'rubbing', text: t('到舊井街拓下洛恩的碑', 'Take a rubbing of Lorn’s tablet in Old Well Street') },
    { id: 'deliver', text: t('把拓片交給爐邊的米拉', 'Bring it to Mira at the oven') },
  ], reward: { id: 'f068-small-loaf' } },
  { floor: 68, id: 'about-four', title: t('不能寫「約」', 'Do Not Write “About”'), steps: [
    { id: 'line', text: t('在名冊庫看見四一七那一行', 'Read line 417 in the registry') },
    { id: 'name', text: t('找到她的名字', 'Find out her name') },
    { id: 'teller', text: t('去問那個答應來接她的人', 'Ask the one who promised to fetch her') },
  ] },
  { floor: 68, id: 'the-pin', title: t('停在子時', 'Stopped at Midnight'), steps: [
    { id: 'journal', text: t('讀守鐘長的日誌', 'Read the Head Warden’s journal') },
    { id: 'pin', text: t('把銷軸裝回大鐘機室', 'Put the pin back in the clock room') },
  ] },
];
const defined = defineQuests(quests);

// Which steps this floor's own record says are done. `null` until the errand is known.
export function steps(id, s) {
  if (id === 'upside-down') return s.f068_paper || s.f068_rubbing || s.f068_lorn ? [s.f068_rubbing || s.f068_lorn, s.f068_lorn] : null;
  if (id === 'about-four') return s.f068_registry || s.f068_heights ? [s.f068_registry, s.f068_registry && s.f068_heights, s.f068_registry && s.f068_heights && (s.f068_met_lighter || s.f068_relieved)] : null;
  if (id === 'the-pin') return s.f068_diary ? [true, s.f068_pin_back] : null;
  const rung = Number(s.f068_bell_birth) + Number(s.f068_bell_rest);
  return [rung > 0, rung > 1, s.reached, s.f068_mourner_defeated];
}
// The shared log follows the floor. It only ever moves forward, and one write waits for the last.
export function questLog(options) {
  const log = createQuestLog({ quests: defined, ...options });
  let last = Promise.resolve();
  const sync = async s => {
    for (const q of quests) {
      const done = steps(q.id, s);
      if (!done) continue;
      await log.accept(68, q.id);
      for (let next = log.next(68, q.id); next && done[q.steps.findIndex(step => step.id === next.id)]; next = log.next(68, q.id)) {
        if (!(await log.advance(68, q.id, next.id)).ok) break;
      }
      if (log.state(68, q.id) === 'ready') await log.claim(68, q.id); // The loaf itself is kept by the floor.
    }
  };
  return {
    follow(state) { const s = { ...state }; last = last.then(() => sync(s)).catch(error => console.warn('Floor 068: quest log', error)); return last; },
    get warning() { return log.warning; }, entries: log.entries, state: id => log.state(68, id),
  };
}
