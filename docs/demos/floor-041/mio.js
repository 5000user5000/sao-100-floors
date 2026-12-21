// A separate chamber keeps the tower interior out of the outdoor draw calls.
// Its camera shares the coast's post-processing pass.
export function keeper(T, english, twilight) {
  const tr = (zh, en) => english ? en : zh
  const room = new T.Scene()
  const { sin, cos, PI: pi } = Math
  room.background = new T.Color()
  const sky = new T.HemisphereLight(0xfff6e1, 0x78c8ea, 1.7)
  const sun = new T.DirectionalLight(0xffe6bd, 2.6)
  sun.position.set(-3, 7, 4)
  room.add(sky, sun)
  const material = (color) => new T.MeshPhongMaterial({ color, shininess: 35 })
  const porcelain = material(0xfff8df), ink = material(0x103755), gold = material(0xe6a84e)
  const stone = material(0xe0caaa), jade = material(0x228a91)
  const glow = new T.MeshBasicMaterial({ color: 0xffeb96 })
  const sphere = new T.SphereGeometry(1, 40, 24)
  const cylinder = new T.CylinderGeometry(1, 1, 1, 48)
  function part(parent, geo, mat, x, y, z, w = 1, h = 1, d = 1) {
    const obj = new T.Mesh(geo, mat)
    obj.position.set(x, y, z)
    obj.scale.set(w, h, d)
    parent.add(obj)
    return obj
  }
  function ring(parent, mat, x, y, z, r, tube, horizontal = false, arc = pi * 2) {
    const obj = part(parent, new T.TorusGeometry(r, tube, 8, 80, arc), mat, x, y, z)
    if (horizontal) obj.rotation.x = -pi / 2
    return obj
  }
  // Sea-facing arcade with copper trim and a sunlit tidal pool.
  for (let i = -5; i <= 5; i++) {
    const a = i * pi / 10, x = 7 * sin(a), z = -7 * cos(a)
    part(room, cylinder, stone, x, 2.8, z, 0.31, 5.6, 0.31)
    for (const y of [0.6, 1, 3.1, 5.5]) part(room, cylinder, gold, x, y, z, 0.39, 0.14, 0.39)
    if (i === 5) continue
    const b = a + pi / 20
    ring(room, stone, 6.91 * sin(b), 3.1, -6.91 * cos(b), 1.09, 0.23, false, pi).rotation.y = -b
    part(room, sphere, gold, 6.91 * sin(b), 5.06, -6.91 * cos(b), 0.16, 0.27, 0.16)
  }
  for (const y of [0.45, 4.5, 5.6]) {
    const arc = y > 1 ? pi : 2 * pi
    ring(room, ink, 0, y, 0, 7, 0.29, true, arc)
    ring(room, gold, 0, y + 0.29, 0, 7, 0.087, true, arc)
  }
  const tide = new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, dusk: twilight },
    vertexShader: `varying vec2 p;
      void main(){
        p=(modelMatrix*vec4(position,1.)).xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `varying vec2 p; uniform float time, dusk;
      void main(){
        vec2 q=p+0.14*sin(p.yx*3.+time);
        float wave=sin(q.x*4.1+time)+sin(q.y*5.-time)+cos((q.x+q.y)*3.3);
        float glint=pow(1.-abs(wave)*.32,12.);
        vec3 sea=mix(vec3(.015,.23,.34),vec3(.09,.69,.69),smoothstep(0.,7.,length(p)));
        sea+=.12*glint+.017*wave;
        sea=mix(sea,vec3(.025,.25,.43),smoothstep(8.,30.,length(p)));
        sea*=1.-.73*exp(-dot(p*vec2(.39,.8),p*vec2(.39,.8)));
        gl_FragColor=vec4(sea*mix(vec3(1.),vec3(.47,.32,.62),dusk),1.);
      }`,
  })
  part(room, cylinder, tide, 0, -0.15, 0, 120, 0.28, 120)
  const ripples = Array.from({ length: 6 }, (_, i) => {
    const mat = new T.MeshBasicMaterial({ color: 0xbefffe, transparent: true })
    return ring(room, mat, 0, 0.01 + i * 0.006, 0, 1, 0.011, true)
  })
  // A continuous ceramic profile from the round forehead to the upturned tail.
  const whale = new T.Group()
  room.add(whale)
  whale.rotation.y = 0.35
  const contour = new T.CatmullRomCurve3([
    [-3.5, 0, 0], [-3.31, 0, 0.65], [-2.54, 0.04, 1.17], [-1.48, 0.06, 1.32],
    [-0.42, 0, 1.2], [0.86, -0.14, 0.85], [2, -0.13, 0.48], [2.8, 0.34, 0.29], [3.23, 1, 0.14],
  ].map((p) => new T.Vector3(...p)))
  const skin = new T.BufferGeometry(), vertices = [], faces = []
  const rings = contour.getPoints(56)
  rings.forEach(({ x, y, z: r }, i) => {
    for (let j = 0; j < 40; j++) {
      const a = j * pi / 20
      vertices.push(x, y + r * cos(a), r * sin(a))
      if (!i) continue
      const u = (i - 1) * 40 + j, v = (i - 1) * 40 + (j + 1) % 40
      faces.push(u, v, u + 40, v, v + 40, u + 40)
    }
  })
  skin.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  skin.setIndex(faces)
  skin.computeVertexNormals()
  part(whale, skin, porcelain, 0, 0, 0)
  const fins = [], eyes = []
  for (const s of [-1, 1]) {
    const fin = part(whale, sphere, porcelain, -0.4, -0.48, s * 1.46, 0.46, 0.14, 1.12)
    fin.rotation.y = s * 0.67
    fins.push(fin)
    const tail = part(whale, sphere, porcelain, 3.28, 1.27, s * 0.58, 0.47, 0.16, 0.95)
    tail.rotation.set(-s * 0.57, s * 0.46, 0.32)
    eyes.push(part(whale, sphere, ink, -2.53, 0.05, s * 1.16, 0.15, 0.19, 0.084))
    part(whale, sphere, porcelain, -2.57, 0.12, s * 1.23, 0.045, 0.045, 0.035)
    for (let i = 0; i < 7; i++) {
      const x = -1.87 + 0.45 * i
      const p = rings.find((q) => q.x >= x)
      part(whale, sphere, i % 2 ? jade : gold, p.x, p.y + 0.16 * sin(i * 1.4), s * p.z, 0.089, 0.09, 0.046)
    }
  }
  const mirror = part(whale, cylinder, jade, -0.7, 1.65, 0, 0.66, 0.09, 0.66)
  mirror.rotation.x = 1.22
  ring(whale, gold, -0.7, 1.65, 0, 0.67, 0.082).rotation.x = -0.35
  const lamps = [-1, 0, 1].map((i) => {
    const x = i * 2.14, z = i ? -6.12 : -6.52
    ring(room, gold, x, 3.12, z, 0.68, 0.082)
    return part(room, sphere, ink, x, 3.12, z, 0.48, 0.48, 0.48)
  })
  const beam = new T.MeshBasicMaterial({
    color: 0xffed94, transparent: true, opacity: 0.34, blending: T.AdditiveBlending, depthWrite: false,
  })
  const ray = part(whale, cylinder, beam, -0.7, 6.65, 0, 0.26, 10, 0.26)

  const names = tr(['風', '水', '光'], ['Wind', 'Water', 'Light'])
  const directions = tr(['北', '東', '南', '西'], ['North', 'East', 'South', 'West'])
  const clues = [
    tr('東窗的風鈴繫帶飄進塔內。', 'Wind chimes flutter inward at the east window.'),
    tr('水痕從北壁的石渠延伸過來。', 'A trail of water leads to the north wall.'),
    tr('西牆刻著港口的浪紋。', 'The harbour waves are carved on the west wall.'),
  ]
  const solution = [1, 0, 3], notes = [293.66, 440, 659.25]
  const key = 'floor041.mio.v1'
  let locks = 0, handles = 0, cleared = false, audio
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    locks = saved?.locks & 7
    handles = locks === 7 ? saved?.handles & 7 : 0
    cleared = saved?.cleared === true
  } catch { /* Private browsing can disable storage. */ }
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify({ locks, handles, cleared }))
    } catch { /* Keep the current visit playable. */ }
  }
  function chime(i) {
    if (!window.AudioContext) return
    audio ??= new AudioContext()
    const tone = audio.createOscillator(), volume = audio.createGain()
    tone.frequency.value = notes[i]
    volume.gain.setValueAtTime(0.08, audio.currentTime)
    volume.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 1.4)
    tone.connect(volume).connect(audio.destination)
    tone.start()
    tone.stop(audio.currentTime + 1.5)
  }
  const panel = document.createElement('section')
  panel.id = 'trial'
  panel.hidden = true
  panel.innerHTML = '<div><strong></strong><button id="leave"></button></div><article><div id="rings"></div><p aria-live="polite"></p><div id="choices"></div></article>'
  document.body.append(panel)
  panel.querySelector('strong').textContent = tr('三環燈塔　歸港獸・澪', 'Mio, Keeper of the Harbor')
  const leave = panel.querySelector('#leave')
  leave.textContent = tr('返回塔外', 'Return outside')
  const prompt = panel.querySelector('p')
  let current = 0, misses = [0, 0, 0], rise = handles === 7 ? 1 : 0
  function button(id, text, action, selected = false, disabled = false) {
    const b = document.createElement('button')
    b.textContent = text
    b.disabled = disabled
    b.classList.toggle('on', selected)
    b.onclick = action
    panel.querySelector(id).append(b)
  }
  function draw() {
    panel.querySelector('#rings').replaceChildren()
    panel.querySelector('#choices').replaceChildren()
    if (handles === 7) {
      prompt.textContent = tr('澪已甦醒。燈光照回廣場，歸港風鈴響了。', 'Mio wakes. Light reaches the square and the harbour chime rings.')
      button('#choices', tr('重演試煉', 'Replay'), () => {
        locks = handles = current = 0
        misses.fill(0)
        save()
        draw()
      })
      return
    }
    if (locks === 7) {
      prompt.textContent = tr('依次拉下三柄，請蘿莎與諾安一起幫忙。', 'Pull the three levers with Rosa and Noah.')
      ;[tr('拉柄', 'Pull'), tr('請蘿莎幫忙', 'Ask Rosa'), tr('請諾安幫忙', 'Ask Noah')].forEach((name, i) => {
        button('#choices', name, () => {
          handles |= 1 << i
          if (handles === 7) cleared = true
          save()
          chime(i)
          draw()
        }, false, !!(handles & (1 << i)))
      })
      return
    }
    if (locks & (1 << current)) current = names.findIndex((_, i) => !(locks & (1 << i)))
    names.forEach((name, i) => button('#rings', name, () => {
      current = i
      draw()
    }, i === current, !!(locks & (1 << i))))
    prompt.textContent = clues[current]
    if (misses[current] === 1) prompt.textContent += tr('　轉盤空轉了。', ' The dial slipped.')
    if (misses[current] >= 2) prompt.textContent += '　' + ['↑', '→', '↓', '←'][solution[current]] + directions[solution[current]]
    directions.forEach((name, i) => button('#choices', name, () => {
      if (i === solution[current]) {
        locks |= 1 << current
        save()
        chime(current)
      } else misses[current]++
      draw()
    }))
  }
  const enter = document.createElement('button')
  enter.id = 'enterTower'
  enter.textContent = tr('進入三環燈塔', 'Enter lighthouse')
  enter.hidden = true
  document.body.append(enter)
  enter.onclick = () => {
    document.body.classList.add('inside')
    panel.hidden = false
    enter.hidden = true
    draw()
    leave.focus()
  }
  leave.onclick = () => {
    document.body.classList.remove('inside')
    panel.hidden = true
  }
  return {
    enter, leave, panel, room,
    get cleared() { return cleared },
    animate(t, dt, cam) {
      const distance = Math.max(8.3, 4.3 / (cam.aspect * Math.tan(cam.fov * pi / 360)))
      cam.position.set(0, distance * 0.35 + 0.6, distance)
      cam.lookAt(0, 0.24, 0)
      room.background.set(twilight.value ? 0x8f779e : 0x86d6ed)
      tide.uniforms.time.value = t
      sky.intensity = 1.5 - twilight.value * 0.8
      sun.color.set(twilight.value ? 0xffac69 : 0xffefd6)
      sun.intensity = twilight.value ? 1.45 : 2.1
      rise += ((handles === 7 ? 1 : 0) - rise) * (1 - Math.exp(-dt * 2))
      whale.position.y = 0.08 + rise * 1.33 + sin(t * 1.64) * 0.087
      whale.rotation.z = 0.037 * sin(t)
      eyes.forEach((eye) => eye.scale.y = 0.026 + 0.15 * rise)
      fins.forEach((fin, i) => fin.rotation.x = (i ? 1 : -1) * (0.17 + 0.23 * sin(t * 1.9)))
      lamps.forEach((lamp, i) => lamp.material = locks & (1 << i) ? glow : ink)
      ray.visible = rise > 0.5
      mirror.material = ray.visible ? glow : jade
      ripples.forEach((r, i) => {
        const f = (i / ripples.length + t * 0.14) % 1
        r.scale.set(2.9 + f * 3.5, 1.2 + f * 3.9, 1)
        r.material.opacity = 0.36 * sin(f * pi)
      })
    },
  }
}
