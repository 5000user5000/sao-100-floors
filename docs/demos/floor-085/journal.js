// 任務日誌面板：列出主線與已接支線（進行中在前、完成在後），每步標示完成與目前步驟。
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function journalHTML(list) {
  const sorted = [...list.filter((q) => q.state !== 'done'), ...list.filter((q) => q.state === 'done')];
  return sorted.map((q) => {
    const now = q.steps.findIndex((s) => !s.done);
    const items = q.steps.map((s, i) => `<li class="${s.done ? 'done' : i === now ? 'now' : ''}">${esc(s.text)}</li>`).join('');
    return `<section data-quest="${esc(q.id)}" data-state="${q.state}"><h3>${esc(q.title)}<small>${q.kind}・${q.state === 'done' ? '已完成' : '進行中'}</small></h3><ol>${items}</ol>${q.reward ? `<div class="rw">獎勵：${esc(q.reward)}</div>` : ''}</section>`;
  }).join('');
}

export class Journal {
  constructor(quest, sfx) {
    this.quest = quest; this.sfx = sfx;
    this.el = document.getElementById('journal'); this.list = document.getElementById('jlist'); this.btn = document.getElementById('journalbtn');
    this.btn.addEventListener('click', () => this.toggle());
    document.getElementById('closejournal').addEventListener('click', () => this.toggle(false));
  }
  get open() { return this.el.classList.contains('on'); }
  toggle(on = !this.open) {
    if (on) this.list.innerHTML = journalHTML(this.quest.journal());
    this.el.classList.toggle('on', on); this.btn.setAttribute('aria-pressed', String(on));
    this.sfx?.play('click');
  }
}
