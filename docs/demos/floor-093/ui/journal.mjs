// 地圖上方的主線：平常一行，寫這一章與下一步；點開是走過的每一步。進度在 quest/main.mjs
import { CHAPTERS, STEPS, BUILT } from '../quest/main.mjs';

// again()：從頭再走一次（世界的狀態由 game.mjs 還原），做完重畫這一塊
export function buildJournal({ t, story, again }) {
  const el = (n, text, cls) => {
      const e = document.createElement(n);
      if (text) e.textContent = text;
      if (cls) e.className = cls;
      return e;
    },
    box = el('details', '', 'tale'),
    line = el('summary'),
    page = el('div', '', 'page'),
    built = c => c.every(s => STEPS.indexOf(s) < BUILT),
    now = max0(CHAPTERS.findIndex(c => c.includes(story.next))),
    last = max0(CHAPTERS.filter(built).length - 1);
  line.append(
    el('b', t('q.main')),
    el('strong', t('q.ch' + ((story.next ? now : last) + 1))),
    el('span', story.next ? t('q.goal.' + story.next) : t('q.wait')),
  );
  page.append(el('h3', t('q.title')));
  for (const [i, c] of CHAPTERS.entries()) {
    page.append(el('h4', t('q.ch' + (i + 1))));
    if (!built(c)) {
      page.append(el('p', t('q.soon')));
      continue;
    }
    const list = el('ul');
    for (const s of c) list.append(el('li', t('q.step.' + s), story.passed(s) ? 'done' : s === story.next ? 'now' : ''));
    page.append(list);
  }
  if (story.at > 0) {
    const b = el('button', t('q.replay'));
    b.type = 'button';
    b.onclick = () => {
      again();
      const fresh = buildJournal({ t, story, again });
      fresh.open = true;
      box.replaceWith(fresh);
    };
    page.append(b);
  }
  box.append(line, page);
  return box;
}
const max0 = i => Math.max(0, i);
