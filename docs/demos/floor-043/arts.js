// 選單的招式頁：挑角色，點招式，從資產倉（S44）下載那一段影片來播。沒點之前不下載任何影片。
import { createAssets } from '../../shared/assets/assets.js';
import { filmOf, foes, troupes } from './arts-plan.js';

// 換頁、關選單再回來時，停在上次看的角色。
let chosen = foes[0].id;

export const artsPanel = '<div class="f43-arts"><video playsinline controls hidden></video><p role="status"></p><select></select><div class="f43-moves"></div></div>';

// root 是剛放進選單的 artsPanel。回傳離開這一頁時要呼叫的收尾。
export function openArts(root, { say, volume }) {
  const [film, status, select, list] = root.children;
  let assets = null,
    url = null;
  // 同一時間只留一段：換招式就取消前一段的下載，並釋放影片。
  function stop() {
    assets?.dispose();
    assets = null;
    film.pause();
    film.removeAttribute('src');
    film.load();
    url = null;
  }
  async function play(who, move, button) {
    stop();
    for (const b of list.children) b.setAttribute('aria-pressed', String(b === button));
    film.hidden = true;
    const tell = (zh, en) => (status.textContent = say(zh, en));
    tell('下載影片中', 'Loading the film');
    const mine = (assets = createAssets({
      base: import.meta.url,
      manifest: './asset-manifest.json',
      onProgress: ({ loaded, total }) => total && tell(`下載影片中 ${Math.round((loaded / total) * 100)}%`, `Loading the film ${Math.round((loaded / total) * 100)}%`),
      onWait: ({ seconds }) => tell(`下載人數較多，${Math.ceil(seconds)} 秒後再試`, `The host is busy. Trying again in ${Math.ceil(seconds)} s`),
    }));
    try {
      url = await mine.blobUrl(filmOf(who, move));
      if (mine !== assets) return;
      film.src = url;
      film.volume = volume();
      film.setAttribute('aria-label', say(move[1], move[2]));
      film.hidden = false;
      status.textContent = '';
      // 瀏覽器不讓自動播放時，留給玩家按播放鍵。
      await film.play().catch(() => {});
    } catch (e) {
      if (mine !== assets) return;
      console.warn('[floor-043] film', e);
      e.retryAfterSeconds
        ? tell(`下載人數過多，約 ${Math.ceil(e.retryAfterSeconds / 60)} 分鐘後再點一次`, `Too many downloads. Try again in about ${Math.ceil(e.retryAfterSeconds / 60)} min`)
        : tell('影片沒有載入成功，再點一次招式重試', 'The film did not load. Pick the move again to retry');
    }
  }
  function show() {
    stop();
    film.hidden = true;
    status.textContent = say('點招式觀看影片，每段約 1 到 4 MB。', 'Pick a move to watch it. Each film is about 1 to 4 MB.');
    const who = foes.find((f) => f.id === chosen);
    list.replaceChildren(
      ...who.moves.map((move) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = say(move[1], move[2]);
        b.setAttribute('aria-pressed', 'false');
        b.onclick = () => play(who, move, b);
        return b;
      }),
    );
  }
  select.setAttribute('aria-label', say('角色', 'Foe'));
  for (const t of troupes) {
    const group = document.createElement('optgroup');
    group.label = say(...t.name);
    for (const f of t.foes) group.append(new Option(say(...f.name), f.id, false, f.id === chosen));
    select.append(group);
  }
  select.onchange = () => {
    chosen = select.value;
    show();
  };
  show();
  return stop;
}
