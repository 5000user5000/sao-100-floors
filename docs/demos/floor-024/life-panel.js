// The overlay of a life-skill minigame: the shared touch panel, a title and a give-up button. While it is open the stick and the combat
// buttons are hidden (body.mg-on). Portrait: full width above the bottom safe area; landscape: centred, about 70vw.
const css = `#life{position:fixed;z-index:60;left:50%;bottom:max(12px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(70vw,860px,max(300px,calc((100vh - 200px)*16/9 + 12px)));
max-height:calc(100vh - 24px - env(safe-area-inset-top) - env(safe-area-inset-bottom));overflow:auto;box-sizing:border-box}
#life header{position:absolute;top:10px;left:10px;right:10px;display:flex;align-items:flex-start;justify-content:space-between;gap:8px;color:#eef4ff;font:600 14px/1.3 system-ui,sans-serif;pointer-events:none;text-shadow:0 1px 2px #000}
#life header span{background:rgba(10,16,28,.7);padding:3px 8px;border-radius:8px}
#life header button{pointer-events:auto;min-width:52px;min-height:44px;border-radius:10px;border:2px solid #f28c28;background:rgba(10,16,28,.8);color:#eef4ff;font:inherit}
#life .mg-panel{--mg-max:100%;padding:6px}
#life .mg-panel .mg-row{margin-top:4px}
@media (orientation:portrait){#life{width:100vw;left:0;transform:none;padding:0 env(safe-area-inset-right) 0 env(safe-area-inset-left)}}
body.mg-on #stick,body.mg-on #combat,body.mg-on #inspect,body.mg-on #quick{display:none!important}`;

export function mountLife(game, {title = '', names} = {}, mg) {
  if (!mg) return null;
  if (!document.getElementById('life-style')) { const st = document.createElement('style'); st.id = 'life-style'; st.textContent = css; document.head.appendChild(st); }
  const box = document.createElement('section');
  box.id = 'life'; box.setAttribute('role','dialog'); box.setAttribute('aria-label',title);
  const head = document.createElement('header'), h = document.createElement('span'), quit = document.createElement('button');
  h.textContent = title; quit.type = 'button'; quit.textContent = '放棄'; quit.onclick = () => game.abort();
  head.append(h,quit); box.append(head); document.body.append(box); document.body.classList.add('mg-on');
  // The panel labels the brew buttons from a {id: name} table.
  const table = typeof names === 'function' ? Object.fromEntries((game.state.recipe?.order ?? []).map(id => [id,names(id)])) : names;
  const panel = mg.mountMinigamePanel(box,game,{art:new URL('../../shared/minigames/assets/',import.meta.url),icons:false,names:table});
  const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); game.abort(); } };
  window.addEventListener('keydown',onKey,true);
  return {el:box,destroy() { window.removeEventListener('keydown',onKey,true); panel?.destroy?.(); box.remove(); document.body.classList.remove('mg-on'); }};
}
