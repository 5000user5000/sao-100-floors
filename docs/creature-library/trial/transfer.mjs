import { recipe } from './recipe.mjs'
// ai_assisted: true · human_reviewed: false
import {
  settings,
  version,
  intervals,
  intervalName,
  fromHash,
  short,
  floors,
  filename,
} from '../kit/config.mjs'
import { template, download, archive } from './packet.mjs'
const $ = id => document.getElementById(id)
const target = n => document.querySelector('input[name=floor][value="' + n + '"]')
const set = (id, v) => ($(id).textContent = v)
const fill = (id, pairs) => $(id).replaceChildren(...pairs.map(([v, n]) => new Option(n, v)))
const perFloor = new Map()
let s, packet
function update(next) {
  s = next
  perFloor.set(s.floor, s)
  const f = floors[s.floor],
    site = f.sites[s.site]
  target(s.floor).checked = true
  fill(
    'site',
    f.sites.map((item, i) => [i, item.name])
  )
  for (const k of ['count', 'respawn', 'site']) $(k).value = String(s[k])
  const stamp = short(s)
  if (location.hash !== stamp)
    try {
      history.replaceState(null, '', stamp)
    } catch {
      location.hash = stamp
    }
  const page = 'scene.html?floor=' + s.floor
  $('preview').src = page + '&view=compact' + stamp
  $('preview').hidden = false
  $('waiting').hidden = true
  $('full').href = page + stamp
  $('blank').href = page + '#empty'
  $('blank').hidden = $('full').hidden = false
  set('world', s.floor + '　' + site.name + ' · ' + s.count + ' 隻')
  set(
    'summary',
    'X ' +
      site.x +
      '　Z ' +
      site.z +
      '　／　' +
      (s.respawn ? '離場後 ' + s.respawn + ' 秒可回場' : '手動回場')
  )
  set('message', '')
  set('blank', '開啟 ' + s.floor + ' 空場景 ↗')
  const r = recipe(s.floor)
  for (const k of ['entry', 'head', 'boot', 'update', 'start', 'tick']) set('recipe-' + k, r[k])
  set(
    'recipe-where',
    s.floor === '032' ? '下方另起一行。' : '前面插入下列一行。保留原本的 .then 與 .catch。'
  )
}
function fail(e) {
  $('error').hidden = false
  set('error', e.message)
  set('waiting', '無法取得同版資料，請從專案根目錄重新啟動本機網站。')
  set('meta', '已停止提供試接包。')
  $('get').disabled = $('settings').disabled = true
}
async function init() {
  const chosen = location.hash ? fromHash(location.hash) : settings('032')
  packet = await template()
  fill(
    'respawn',
    intervals.map(n => [n, intervalName(n)])
  )
  $('settings').disabled = $('get').disabled = false
  set('fingerprint', 'bud-hare.glb · SHA-256　' + packet.digest)
  set('meta', `ZIP · ${(archive(packet.files, chosen).length / 1048576).toFixed(1)} MiB · v${version}`)
  update(chosen)
  $('settings').onchange = e => {
    if (e.target.name === 'floor') update(perFloor.get(e.target.value) || settings(e.target.value))
    else
      update(
        settings(s.floor, {
          count: +$('count').value,
          site: +$('site').value,
          respawn: +$('respawn').value,
        })
      )
  }
  $('get').onclick = () => {
    try {
      const zip = archive(packet.files, s)
      const name = filename(s) + '.zip'
      download(name, zip, 'application/zip')
      set('message', '已送出下載 · ' + name)
      $('blank').focus({ preventScroll: true })
    } catch (e) {
      fail(e)
    }
  }
  document.body.dataset.ready = 'yes'
}
init().catch(fail)
