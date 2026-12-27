// 店鋪的視窗。貨品和價錢在 wares.js，付帳由 systems.js 處理，這裡只負責選和顯示。
import { about, priceOf, shelves } from './wares.js';

// host：en、realms()、pack()、buy(who, id)、done(id)、sound(name)、close()。
export function createCounter(host) {
  const say = (pair) => pair[+host.en],
    box = Object.assign(document.createElement('dialog'), { id: 'counter', innerHTML: '<header><h2></h2><span><b></b> Col</span></header><ul></ul><footer><p role="status"></p><button type="button"></button></footer>' }),
    part = (q) => box.querySelector(q);
  document.body.append(box);
  let who = null,
    busy = false;
  const held = { mat_f043_silk_oil: 'tender', cons_f043_potion_high: 'high', cons_f043_potion_mid: 'mid', cons_f043_heal_crystal: 'gem', cons_f043_cool_salve: 'salve', mat_f043_calibration_cog: 'cog', mat_f043_canvas: 'canvas', cons_f043_pure_honey: 'honey', cons_f043_wax_earplugs: 'plugs', cons_f043_salt_pack: 'salt', cons_f043_cryo_straps: 'straps', mat_f043_silver_bell: 'bell', mat_f043_porcelain_glaze: 'glaze', cons_f043_wood_pattens: 'pattens', cons_f043_water_skin: 'water', refill: 'oil' };
  const money = () => (part('b').textContent = host.pack().col.toLocaleString('en-US'));
  function stock() {
    const pack = host.pack();
    [...part('ul').children].forEach((li) => {
      const { id } = li.dataset,
        n = pack[held[id]];
      li.querySelector('small').textContent = say(about[id].note) + (id in held ? say(['　目前 ', '　You have ']) + n : '');
      li.firstChild.setAttribute('aria-disabled', priceOf(who, id, host.realms()) > pack.col);
    });
    money();
  }
  async function take(id) {
    if (busy) return;
    busy = true;
    const r = await host.buy(who, id).finally(() => (busy = false));
    if (!box.open) return;
    const name = say(about[id].name),
      row = part(`[data-id="${id}"] button`);
    part('footer p').textContent = r.ok ? say(['買下 ', 'Bought: ']) + name : r.why;
    if (r.ok) {
      host.done(id);
      row.classList.remove('done');
      void row.offsetWidth;
      row.classList.add('done');
    }
    host.sound(r.ok ? 'pick' : 'denied');
    stock();
  }
  part('footer button').onclick = () => box.close();
  box.addEventListener('click', (e) => e.target === box && box.close());
  box.addEventListener('close', () => host.close());
  box.addEventListener('keydown', (e) => {
    if (e.isComposing || e.ctrlKey || e.altKey || e.metaKey) return;
    const list = [...part('ul').querySelectorAll('button')],
      k = e.key.toLowerCase();
    if (k === 'arrowdown' || k === 'arrowup') {
      const n = list.indexOf(document.activeElement) + (k === 'arrowdown' ? 1 : -1);
      list[(n + list.length) % list.length].focus();
    } else if (/^[1-9]$/.test(k) && !e.repeat) list[k - 1]?.click();
    else if (k === 'f' && !e.repeat) box.close();
    else return;
    e.preventDefault();
  });
  return {
    get open() {
      return box.open;
    },
    show(id) {
      who = id;
      const { name, list } = shelves[id];
      part('h2').textContent = say(name);
      part('footer p').textContent = say(['數字鍵購買，F 離開', 'Number keys buy, F leaves']);
      part('footer button').textContent = say(['離開', 'Leave']);
      part('ul').replaceChildren(
        ...Object.keys(list).map((item, i) => {
          const price = priceOf(id, item, host.realms()),
            li = document.createElement('li');
          li.dataset.id = item;
          li.innerHTML = `<button type="button"><kbd>${i + 1}</kbd><span><strong></strong><small></small></span><em></em></button>`;
          li.querySelector('strong').textContent = say(about[item].name);
          li.querySelector('em').textContent = price.toLocaleString('en-US') + ' Col';
          li.firstChild.onclick = () => take(item);
          return li;
        }),
      );
      stock();
      if (!box.open) box.showModal();
      part('ul button').focus({ preventScroll: true });
    },
    shut: () => box.open && box.close(),
  };
}
