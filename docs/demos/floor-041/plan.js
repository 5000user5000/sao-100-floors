// The SVG viewBox uses metres, with north at the top and +Z to the south.
export function setupPlan(position, resetControls, english) {
  const dialog = document.querySelector('#plan')
  const open = document.querySelector('#openPlan')
  const view = dialog.querySelector('#planView')
  const image = view.querySelector('img')
  const point = view.querySelector('#planPoint')
  const scales = dialog.querySelectorAll('[data-scale]')
  const close = dialog.querySelector('#closePlan')
  const locate = dialog.querySelector('#locatePlan')
  const fit = dialog.querySelector('#fitPlan')
  if (english) {
    open.textContent = 'Map'
    dialog.querySelector('strong').textContent = 'Coast map'
    locate.textContent = 'Locate'
    fit.textContent = 'Fit'
    close.ariaLabel = 'Close'
    scales[0].ariaLabel = 'Zoom out'
    scales[1].ariaLabel = 'Zoom in'
    image.alt = 'Whitecat Coast street map'
    point.ariaLabel = 'Current position'
  }
  open.hidden = false
  const width = 496, height = 534
  let x, y, scale, left, top
  const minimum = () => Math.min(view.clientWidth / width, view.clientHeight / height)
  const bound = (offset, space) => space > 0 ? space / 2 : Math.min(0, Math.max(space, offset))
  function draw() {
    left = bound(left, view.clientWidth - width * scale)
    top = bound(top, view.clientHeight - height * scale)
    image.style.width = width * scale + 'px'
    image.style.height = height * scale + 'px'
    image.style.left = left + 'px'
    image.style.top = top + 'px'
    point.style.left = left + x * scale + 'px'
    point.style.top = top + y * scale + 'px'
    point.hidden = x < 8 || x > 488 || y < 29 || y > 509
    scales[0].disabled = scale <= minimum()
    scales[1].disabled = scale >= 12
  }
  function center(full) {
    scale = full ? minimum() : Math.max(minimum(), 3.4)
    left = view.clientWidth / 2 - x * scale
    top = view.clientHeight / 2 - y * scale
    draw()
  }
  function zoom(factor, u = view.clientWidth / 2, v = view.clientHeight / 2) {
    const next = Math.min(12, Math.max(minimum(), scale * factor))
    left = u - (u - left) * next / scale
    top = v - (v - top) * next / scale
    scale = next
    draw()
  }
  open.onclick = () => {
    resetControls()
    const p = position()
    x = p.x + 248
    y = p.z + 249
    if (!image.hasAttribute('src')) image.src = dialog.querySelector('a').href
    dialog.showModal()
    center(x < 8 || x > 488 || y < 29 || y > 509)
  }
  locate.onclick = () => center(false)
  fit.onclick = () => center(true)
  close.onclick = () => dialog.close()
  dialog.onclick = e => { if (e.target === dialog) dialog.close() }
  for (const button of scales) button.onclick = () => zoom(Number(button.dataset.scale))
  view.onwheel = e => {
    e.preventDefault()
    zoom(Math.exp(-e.deltaY * 0.002), e.offsetX, e.offsetY)
  }
  const touches = new Map()
  view.onpointerdown = e => {
    view.setPointerCapture(e.pointerId)
    touches.set(e.pointerId, e)
  }
  view.onpointermove = e => {
    const prev = touches.get(e.pointerId)
    if (!prev) return
    touches.set(e.pointerId, e)
    if (touches.size === 2) {
      const other = [...touches.values()].find(t => t.pointerId !== e.pointerId)
      const distance = t => Math.hypot(t.clientX - other.clientX, t.clientY - other.clientY)
      zoom(distance(e) / Math.max(1, distance(prev)), other.offsetX, other.offsetY)
    } else {
      left += e.clientX - prev.clientX
      top += e.clientY - prev.clientY
      draw()
    }
  }
  view.onlostpointercapture = e => touches.delete(e.pointerId)
  dialog.onclose = () => touches.clear()
  window.addEventListener('resize', () => { if (dialog.open) center(false) })
  return dialog
}
