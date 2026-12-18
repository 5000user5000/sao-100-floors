// ai_assisted: true · human_reviewed: false
// Set the import map before the first module. Each scene uses its own host's Three.js.
const preview = document.body.hasAttribute('data-preview')
const label = document.getElementById(preview ? 'load' : 'cover')
async function start() {
  const query = new URLSearchParams(location.search)
  const floor = preview ? '032' : (query.get('floor') ?? '032')
  if (floor !== '032' && floor !== '034') throw Error('請從匯入頁選擇 032 或 034。')
  if (!preview) {
    document.body.dataset.floor = floor
    const title = floor === '032' ? '巨木步道' : '城外獸道'
    document.getElementById('floor').textContent = floor
    document.getElementById('place').textContent = title
    document.getElementById('where').textContent = '第 ' + floor + ' 層'
    document.title = floor + ' · ' + title + '｜芽角兔試接'
  }
  const root = 'https://cdn.jsdelivr.net/npm/three@' + (floor === '032' ? '0.187.0' : '0.170.0')
  const map = document.createElement('script')
  map.type = 'importmap'
  map.textContent = JSON.stringify({
    imports: { three: root + '/build/three.module.js', 'three/addons/': root + '/examples/jsm/' },
  })
  document.head.append(map)
  if (preview) await import('../preview/main.mjs')
  else await import('./host.mjs')
}
start().catch(error => {
  document.body.dataset.ready = 'failed'
  label.hidden = false
  label.setAttribute('role', 'alert')
  label.textContent = '無法載入 3D 預覽。請確認以本機 HTTP 開啟，且可連上 jsDelivr。' + error.message
})
