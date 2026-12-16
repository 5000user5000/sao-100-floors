import { TextureLoader, SRGBColorSpace, CatmullRomCurve3, Vector3, TubeGeometry } from '../three.module.min.js'
import { boards, turned } from './profiles.js'
import { archStone } from './architecture/stone.js'

const stones = new Map()
const arm = new TubeGeometry(new CatmullRomCurve3([
  [0,.394,.216],[0,.547,.205],[0,.723,.132],[0,.772,.022],[0,.767,-.17],[0,.755,-.32],
].map(v=>new Vector3(...v))),16,.032,8)
const bowl = turned([[.273,.044],[.3,.094],[.38,.172],[.444,.29],[.469,.43],
  [.46,.545],[.427,.656],[.359,.767],[.352,.821],[.369,.857]],32)
const lip = turned([[.351,.792],[.39,.809],[.408,.845],[.4,.879],[.377,.9],
  [.34,.902],[.321,.877],[.323,.816]],32)

// Share one face between the street, the gallery model and its thumbnails.
const sign = await new TextureLoader().loadAsync(new URL('./cafe-sign.svg', import.meta.url).href)
  .catch(() => null)
if (sign) {
  sign.colorSpace = SRGBColorSpace
  sign.anisotropy = 8
}

// The scene and gallery supply their own geometry sink and random stream.
export function townKit({T, box, cyl, ball, rod, obj, sphere, cone, leaf, rim, cluster, texture, mesh, rnd}) {
  const {sin, cos, PI:pi} = Math
  const pick = a => a[Math.floor(rnd()*a.length)]

  const cream = 0xffefcf,
    white = 0xfff8ec,
    blue = 0x225497,
    iron = 0x243d53,
    gold = 0xd09039,
    stone = 0xd9af82,
    wood = 0x945230,
    roof = 0xc05a32
  const brass = 0xf4b958
  const mahogany = 0x60331e,
    biscuit = 0xcf8641,
    berry = 0xa52745

  function arch(x, y, z, R, w, c, depth = w*1.3) {
    const trim = w < .1, count = trim ? 1 : 19, step = pi/count
    const key = [R,w,depth].join('/')
    if (!stones.has(key)) {
      const shape = (extra,bevel) =>
        archStone(R-w/2-extra,R+w/2+extra,step,depth,bevel,trim ? 56 : 3,trim ? 0 : .003)
      stones.set(key,trim ? [shape(0,.006)] : [shape(0,.013),shape(0,.021),shape(.062,.021)])
    }
    const cuts = stones.get(key)
    const hues = c===stone ? [c,0xe1b889,0xd5ab80,0xe5bf94] : [c,0xffe2b6,0xf6d39f,0xffebc2]
    for (let j=0; j<count; j++) {
      const a = (j+.5)*step, crown = !trim && j===(count-1)/2
      const cut = crown ? 2 : !trim && j%3===1 ? 1 : 0
      const dz = trim ? 0 : crown ? .042 : .012*sin(j*4.3+x)
      obj(cuts[cut],crown ? cream : hues[j%4],x,y,z+dz,1,1,crown ? 1.1 : 1,0,0,a)
    }
  }

  function windowAt(x, y, z, w = 1.1) {
    box(cream, x, y, z, w + 0.26, 1.94, 0.21)
    box(0x164268, x, y, z + 0.12, w, 1.68, 0.12)
    box(cream, x, y, z + 0.2, 0.06, 1.69, 0.06)
    box(cream, x, y + 0.18, z + 0.21, w, 0.07, 0.06)
    for (let s of [-1, 1]) {
      box(blue, x + s * w * 0.8, y, z + 0.13, w * 0.47, 1.76, 0.17)
      for (let j = 0; j < 6; j++) box(0x386ca4, x + s * w * 0.8, y - 0.65 + j * 0.26, z + 0.23, w * 0.41, 0.048, 0.06)
    }
    box(stone, x, y - 0.96, z + 0.18, w + 0.5, 0.16, 0.48)
  }

  function flowers(x, y, z, s = 1, n = 30) {
    let k = n > 10 ? 4 : 2
    for (let j = 0; j < k; j++)
      cluster(
        'pink',
        x + (rnd() - 0.5) * s * 1.3,
        y + s * (0.18 + rnd() * 0.28),
        z + rnd() * 0.17 * s,
        s * 1.56,
        s * 1.28,
        (j * pi) / k,
        rnd() - 0.5,
      )
  }
  function pot(x, z) {
    obj(bowl,cream,x,0,z,1,1,1)
    obj(lip,blue,x,0,z,1,1,1)
    cyl(x,.042,z,.3,.084,blue)
    cyl(x,.833,z,.326,.032,0x57341c)
    for (const [h,r] of [[.245,.426],[.64,.437],[.69,.409]]) rim(x,h,z,r,.014,blue,pi/2)
    for (let j = 0; j < 24; j++) {
      let a = (j * pi) / 12
      const r = .464+.004*sin(j*3)
      ball(j%3 ? blue : 0x3677a2,x+r*cos(a),.44+.023*sin(3*a+x),z+r*sin(a),
        .036,.087+.009*cos(5*a),.014,0,pi/2-a,j%2 ? .54 : -.54)
    }
    flowers(x, 0.9, z, 0.8)
  }

  function swags(a, b, dip, count, beads) {
    let prev = a
    for (let k = 1; k <= count; k++) {
      let f = k / count,
        v = a.map((n, i) => n + (b[i] - n) * f)
      v[1] -= 4 * dip * f * (1 - f)
      rod(prev, v, 0.014, iron)
      prev = v
      if (beads && k % 2 === 1) {
        let [x, y, z] = v
        let dy = 0.13 + 0.13 * rnd()
        cyl(x, y - dy / 2, z, 0.013, dy, wood)
        cyl(x, y - dy, z, 0.055, 0.079, gold)
        ball(0xffe6a2, x, y - dy - 0.1, z, 0.084, 0.11, 0.084)
        if (k % 4 === 1) {
          cyl(x, y - dy - 0.3, z, 0.009, 0.2, gold)
          box(pick([0x277ea3, 0xe67354, 0xffdda2]), x, y - dy - 0.51, z, 0.1, 0.31, 0.014, 0.22, rnd(), 0.09)
        }
      }
    }
  }
  function plaque(x, y, z, w, h, title, sub, col = '#123f59') {
    let t = texture(512, (c) => {
      c.fillStyle = col
      c.fillRect(0, 0, 512, 512)
      c.strokeStyle = '#e8bd72'
      c.lineWidth = 5
      c.strokeRect(8, 12, 496, 488)
      c.lineWidth = 2
      c.strokeRect(15, 25, 482, 462)
      c.fillStyle = '#fff1cb'
      c.textAlign = 'center'
      c.save()
      c.scale(1, w / h)
      c.font = 'bold ' + Math.min((405 / title.length) * 1.56, (125 * h) / w) + 'px Georgia'
      c.fillText(title, 256, (235 * h) / w, 440)
      c.font = 'italic ' + Math.min((74 * h) / w, (360 / sub.length) * 1.75) + 'px Georgia'
      c.fillText(sub, 256, (395 * h) / w, 403)
      c.restore()
      c.fillStyle = '#edbc70'
      c.fillRect(138, 285, 236, 4)
    })
    box(0x593421, x, y, z - 0.045, w + 0.08, h + 0.09, 0.08)
    mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t }), x, y, z)
  }
  function wallLamp(x, y, z) {
    box(iron, x, y + 0.38, z, 0.11, 0.095, 0.69)
    cyl(x, y + 0.23, z + 0.32, 0.04, 0.32, iron)
    let u = z + 0.32
    obj(cone, iron, x, y + 0.12, u, 0.205, 0.22, 0.205)
    cyl(x, y - 0.14, u, 0.14, 0.35, 0xffdf8a)
    cyl(x, y - 0.336, u, 0.17, 0.072, iron)
    for (let j = 0; j < 4; j++)
      cyl(x + 0.14 * sin((j * pi) / 2), y - 0.15, u + 0.14 * cos((j * pi) / 2), 0.014, 0.38, iron)
    ball(brass, x, y - 0.413, u, 0.053, 0.07, 0.053)
  }
  function railing(x, y, z, w) {
    for (let j = 0; j < 2; j++) box(iron, x, y + j * 0.63, z, w, 0.055, 0.066)
    for (let j = 0; j <= 10; j++) {
      let u = x - w * 0.5 + (w * j) / 10
      cyl(u, y + 0.32, z, 0.019, 0.68, iron)
      if (!(j % 2)) ball(gold, u, y + 0.7, z, 0.04, 0.051, 0.04)
    }
    for (let j = 0; j < 5; j++) rim(x - w * 0.4 + j * w * 0.2, y + 0.32, z, w * 0.09, 0.017, iron)
  }

  function gardenWall(x, z, w, h) {
    box(stone, x, h / 2, z, w, h, 0.73)
    for (let i = 0; i < w; i++) {
      box(cream, x - w * 0.5 + i + 0.5, h, z, 0.993, 0.12, 0.89)
      cluster(i % 4 ? 'lemon' : 'pink', x - w * 0.5 + i + 0.5, h + 0.36, z + 0.27, 1.81, 1.41, 0.45 * sin(i), 0.12)
    }
  }

  function produce(j, i, x, z) {
    const colors = [
      [0xfecd17, 0xf4820d, 0x98c232, 0xffba0f],
      [0xf33821, 0xff8038, 0x78912d, 0xc51b38],
    ]
    if (j === 2) return
    if (j === 3) {
      for (let k = 0; k < 7; k++) {
        let u = x + ((k % 3) - 1) * 0.236,
          v = z - 0.34 + Math.floor(k / 3) * 0.34
        ball(k % 2 ? 0xcd752c : 0xe4973b, u, 1.31, v, 0.132, 0.134, 0.237, 0.13, 0, 0.11)
        for (let l of [-1, 0, 1]) ball(0xffdb9c, u, 1.421, v + l * 0.096, 0.077, 0.021, 0.012, 0, 0.5, 0.17)
      }
      return
    }
    for (let k = 0; k < 18; k++) {
      let u = x + ((k % 3) - 1) * 0.232 + 0.033 * (rnd() - 0.5),
        v = z - 0.394 + Math.floor((k % 12) / 3) * 0.248
      const h = k < 12 ? 1.28 : 1.443
      if (k >= 12) v += 0.104
      let size = j && i >= 2 ? 0.094 : 0.124
      ball(colors[j][i], u, h, v, size, i === 0 && !j ? 0.15 : size, size, 0.13, k, 0.23)
      if (k % 3 === 0) leaf(0x548537, u + 0.037, h + size, v, 0.083, 0.017, 0.039, 0, k * 0.3, 0.51)
    }
  }

  function bottle(x, y, z, col, s = 1) {
    const c = s * 0.089
    cyl(x, y + 0.143 * s, z, c, 0.286 * s, col)
    ball(col, x, y + 0.27 * s, z, c, 0.073 * s, c)
    cyl(x, y + 0.337 * s, z, c * 0.44, 0.129 * s, col)
    cyl(x, y + 0.404 * s, z, c * 0.51, 0.035 * s, brass)
    cyl(x, y + 0.151 * s, z, c * 1.02, 0.114 * s, 0xffe5b2)
    cyl(x, y + 0.19 * s, z, c * 1.03, 0.01 * s, 0xb07625)
    cyl(x, y + 0.103 * s, z, c * 1.03, 0.01 * s, 0xb07625)
    ball(berry, x, y + 0.153 * s, z + (z > -2 ? -c : c), 0.022 * s, 0.03 * s, 0.006)
  }
  function pastry(x, y, z, k) {
    const jam = [berry, 0xfbb322, 0x8a4225, 0xdc4e70][k % 4]
    cyl(x, y + 0.009, z, 0.207, 0.019, white)
    cyl(x, y + 0.064, z, 0.155, 0.09, k % 2 ? biscuit : mahogany)
    cyl(x, y + 0.09, z, 0.157, 0.024, cream)
    cyl(x, y + 0.117, z, 0.151, 0.042, jam)
    for (let i = 0; i < 6; i++)
      ball(cream, x + 0.119 * cos((i * pi) / 3), y + 0.146, z + 0.119 * sin((i * pi) / 3), 0.038, 0.035, 0.038)
    ball(berry, x, y + 0.162, z, 0.047, 0.049, 0.047)
  }
  function mug(x, y, z, col) {
    cyl(x, y + 0.012, z, 0.127, 0.024, white)
    cyl(x, y + 0.084, z, 0.078, 0.131, col)
    cyl(x, y + 0.15, z, 0.08, 0.014, gold)
    cyl(x, y + 0.158, z, 0.073, 0.009, mahogany)
    rim(x + 0.094, y + 0.096, z, 0.049, 0.011, col)
  }
  function chalk(x, y, z, title, rows) {
    let t = texture(768, (c, n) => {
      c.fillStyle = '#1b393b'
      c.fillRect(0, 0, n, n)
      c.strokeStyle = '#dfbd78'
      c.lineWidth = 3
      c.strokeRect(14, 14, 740, 740)
      c.strokeRect(24, 24, 720, 720)
      c.fillStyle = '#f6c36b'
      c.textAlign = 'center'
      c.font = 'italic bold 84px Georgia'
      c.fillText(title, 384, 141, 660)
      c.font = '28px Georgia'
      c.fillText('~   C A F É    D E S    C H A T S   ~', 384, 206)
      c.fillRect(94, 236, 580, 3)
      rows.forEach(([a, b], j) => {
        c.font = 'italic 52px Georgia'
        c.textAlign = 'left'
        c.fillStyle = '#fff2ce'
        c.fillText(a, 76, 334 + j * 99, 496)
        c.fillStyle = '#efc777'
        c.textAlign = 'right'
        c.fillText(b, 687, 334 + j * 99)
      })
      c.font = '31px Georgia'
      c.textAlign = 'center'
      c.fillText('✧     P O R T    0 4 1     ✧', 384, 710)
    })
    box(mahogany, x, y, z - 0.036, 2.04, 1.8, 0.071)
    mesh(new T.PlaneGeometry(1.94, 1.7), new T.MeshBasicMaterial({ map: t }), x, y, z)
  }

  function bench(x) {
    for (let j=0; j<4; j++)
      obj(boards[j%3],[0xaf703e,0xb57949,0xaa6739,0xb07141][j],x,.43,8.09+j*.135,1.94+.012*sin(x+j),.075,.122)
    for (let j=0; j<3; j++)
      obj(boards[j],[wood,0x9f5b34,0xac693e][j],x,.63+j*.157,8.043,1.94,.13,.07,0,0,.003*cos(j+x))
    for (let q of [-0.77, 0.77]) {
      box(iron, x + q, 0.51, 8, 0.063, 1.02, 0.069)
      box(iron, x + q, 0.214, 8.57, 0.067, 0.43, 0.064)
      box(iron,x+q,.368,8.29,.081,.063,.644)
      obj(arm,iron,x+q,0,8.32,1,1,1)
      obj(boards[0],wood,x+q,.805,8.294,.48,.044,.095,0,pi/2)
      for (const y of [.63,.944]) ball(gold,x+q,y,8.08,.022,.022,.013)
      for (const z of [8,8.57]) cyl(x+q,.024,z,.068,.048,iron)
    }
  }

  function catSign() {
    const face = new T.MeshBasicMaterial({ map: sign, color: sign ? 0xffffff : cream, side: T.DoubleSide })
    mesh(new T.CircleGeometry(0.645, 96), face, -9.55, 3.38, -1.604)
    box(iron, -9.55, 4.22, -2.29, 0.074, 0.085, 1.62)
    box(iron, -9.55, 4.22, -1.604, 0.71, 0.058, 0.065)
    for (const s of [-1, 1]) {
      const x = -9.55 + s * .29
      cyl(x, 4.09, -1.604, .018, .26, iron)
      ball(brass, x, 4.22, -1.604, .045, .045, .045)
    }
    obj(new T.TorusGeometry(.65, .042, 12, 80), brass, -9.55, 3.38, -1.604, 1, 1, 1)
  }

  function menu() {
    plaque(-9.89, 0.82, 0.84, 0.94, 1.19, 'MENU', 'Lemon tart    12', '#194239')
    for (let dx of [-0.45, 0.45]) box(wood, -9.89 + dx, 0.72, 0.78, 0.066, 1.41, 0.071)
  }

  function coffeeMenu() {
    chalk(-15, 2.63, -8.81, 'Maison 041', [
      ['Espresso', '6'],
      ['Café au lait', '9'],
      ['Tarte au citron', '12'],
      ['Brioche', '8'],
    ])
  }

  function pendant(u) {
    cyl(u, 3.31, -4.69, 0.024, 1.22, iron)
    cyl(u, 2.78, -4.69, 0.244, 0.085, iron)
    obj(cone, iron, u, 2.92, -4.69, 0.25, 0.29, 0.25)
    ball(0xffdf8a, u, 2.675, -4.69, 0.116, 0.134, 0.116)
  }

  function balcony(x) {
    box(cream, x, 4.79, -2.7, 2.96, 0.16, 0.85)
    railing(x, 4.95, -2.24, 2.84)
    for (let k = 0; k < 3; k++) {
      let u = x - 0.83 + k * 0.84
      box(0xa45030, u, 5.05, -2.34, 0.7, 0.28, 0.26)
      flowers(u, 5.17, -2.23, 0.5)
    }
  }

  function counter(x) {
    box(wood, x, 0.52, -8, 3.7, 1.04, 1)
    box(stone, x, 1.1, -8, 3.78, 0.13, 1.15)
    for (let k = 0; k < 5; k++) ball(0xdb8936, x - 1.4 + k * 0.65, 1.29, -8, 0.31, 0.15, 0.21)
    for (let y of [1.33, 1.48]) box(0xd8a359, x, y, -9, 3.85, 0.043, 0.14)
    box(0x723918, x, 0.6, -7.48, 3.58, 0.93, 0.054)
    for (let k = 0; k < 12; k++) box(0xaf6533, x - 1.65 + k * 0.3, 0.57, -7.435, 0.259, 0.82, 0.06)
    for (let j = 0; j < 2; j++) box(0x48231b, x, 1.272 + j * 0.5, -7.501, 3.45, 0.037, 0.059)

    mesh(
      new T.PlaneGeometry(3.43, 0.49),
      new T.MeshPhongMaterial({ transparent: true, opacity: 0.169, color: 0xc5ecff, depthWrite: false }),
      x,
      1.52,
      -7.51,
    )
    for (let j = 0; j < 3; j++) {
      box(0xe1b778, x, 0.235 + j * 0.295, -7.39, 3.49, 0.02, 0.022)
      for (let k = 0; k < 10; k++) {
        let a = x - 1.51 + k * 0.331
        if (x === -15 && k > 1 && k < 8) continue
        let y = 1.605 + j * 0.68
        if ((k + j) % 4 === 0) {
          for (let q = 0; q < 4; q++) cyl(a, y + 0.033 + q * 0.046, -9.114, 0.136, 0.036, q % 2 ? white : blue)
        } else bottle(a, y, -9.113, pick([0x315d55, 0x7c3115, 0x28677b, 0xcc7626]), 0.77 + rnd() * 0.48)
      }
    }
    for (let i = 0; i < 6; i++) {
      let a = x - 1.46 + 0.58 * i
      pastry(a, 1.18, -7.788, i + (x === -15 ? 1 : 0))
      if (i % 2 === 1) mug(a, 1.81, -7.73, blue)
    }
    box(mahogany, x, 1.772, -7.95, 3.56, 0.059, 0.98)
    box(gold, x, 1.78, -7.445, 3.61, 0.036, 0.047)
    for (let i = 0; i < 4; i++) cyl(x - 1.71 + 1.14 * i, 1.475, -7.49, 0.025, 0.595, brass)
  }

  function column(x) {
    box(stone, x, 1.23, -3, 0.53, 2.46, 0.72)
    box(cream, x, 2.29, -3, 0.72, 0.23, 0.86)
    box(cream, x, 0.27, -3, 0.82, 0.54, 0.88)
    for (let i = 0; i < 9; i++) box(i % 3 ? 0xf7dab7 : 0xe9ca9c, x, 0.62 + i * 0.175, -2.622, 0.514, 0.162, 0.063)
  }

  function globe(x) {
    cyl(x, 3.48, -5, 0.026, 1.1, iron)
    ball(0xffcb58, x, 2.9, -5, 0.27, 0.34, 0.27)
  }

  function cafeShell() {
    box(white, -15, 5.75, -6.5, 13, 3.7, 7)
    box(cream, -15, 2, -9.78, 13, 4, 0.4)
    box(roof, -15, 7.88, -6.5, 13.7, 0.43, 7.7)
    box(0xe38145, -15, 8.18, -6.5, 12.85, 0.21, 6.6)
    box(cream, -15, 4, -3, 13.3, 0.4, 0.6)
    for (let j = 0; j < 4; j++) {
      let x = -21.15 + j * 4.1
      column(x)
      flowers(x, 4, -2.6, 1.08)
      for (let i = 0; i < 6; i++) flowers(x + 0.26 * sin(i), 4.3 - i * 0.32, -2.58, 0.48, 8)
      if (j === 3) break
      arch(x + 2.05, 2.24, -3, 2.04, 0.49, stone)
      windowAt(x + 2.05, 5.85, -2.99, 1.35)
      globe(x + 2)
    }
  }

  function cafeDetails() {
    for (let j = 0; j < 3; j++) {
      let x = -19.1 + j * 4.1
      balcony(x)
      arch(x,2.24,-2.645,2.046,.416,0xf7d5a2,.12)
      arch(x, 2.24, -2.56, 1.84, 0.055, 0xaf7846)

      for (let k = 0; k < 2; k++) {
        let u = x - 1.04 + k * 2.08
        pendant(u)
      }
    }
    for (let j = 0; j < 4; j++) {
      let x = -21.15 + j * 4.1
      wallLamp(x, 2.07, -2.5)
      for (let k = 0; k < 12; k++) {
        let y = 7.4 - k * 0.278
        cluster(
          k % 3 ? 'pink' : 'lemon',
          x + 0.24 * sin(k * 0.66),
          y,
          -2.64,
          0.8 + rnd() * 0.65,
          1.14,
          0.27 * sin(k),
          k,
        )
      }
    }
    for (let k = 0; k < 65; k++) {
      let x = -21.7 + k * 0.21
      rod([x, 8.09, -2.65], [x, 8.41, -5.41], 0.111, pick([0xa84321, 0xcb5432, 0xde6e40]))
    }
    box(cream, -15, 7.39, -2.73, 13.44, 0.155, 0.62)
    plaque(-15, 4.37, -2.126, 2.75, 0.62, 'Café des Chats', 'Pâtisserie  ·  041')
  }

  function cafeInterior() {
    for (let x of [-19.1, -15, -10.9]) {
      for (let i = 0; i < 12; i++) box(0x834027, x - 1.65 + i * 0.3, 3.849, -6.23, 0.284, 0.052, 6.69)
      for (let s of [-1, 1]) {
        box(mahogany, x + 1.83 * s, 2.1, -9.18, 0.15, 3.56, 0.25)
        box(brass, x + 1.83 * s, 3.4, -9.035, 0.093, 0.112, 0.063)
        wallLamp(x + 1.82 * s, 2.89, -8.91)
      }
      for (let i = 0; i < 3; i++) box(0x5c321b, x, 3.748, -3.46 - i * 2.39, 4.1, 0.2, 0.214)
      counter(x)
    }
    for (let x of [-21.29, -17.06, -12.95, -8.71]) {
      box(mahogany, x, 3.704, -6.36, 0.225, 0.286, 6.5)
      box(wood, x, 1.864, -9.35, 0.295, 3.74, 0.29)
    }
    for (let s of [-1, 1]) {
      let x = -15 + 6.45 * s
      box(cream, x, 1.946, -7.9, 0.145, 3.9, 3.7)
      box(mahogany, x - s * 0.09, 0.525, -7.9, 0.101, 1.05, 3.76)
      box(brass, x - s * 0.17, 1.07, -7.9, 0.1, 0.053, 3.76)
    }
    for (let z of [-6.82, -3.63]) box(blue, -15, 0.012, z, 12.54, 0.022, 0.06)
    for (let i = 0; i < 8; i++) {
      let x = -20.6 + i * 1.58
      box(0xf1cf8c, x, 0.015, -6.41, 0.39, 0.017, 0.39, 0, 0.785)
      box(blue, x, 0.025, -6.41, 0.26, 0.015, 0.26, 0, 0.785)
    }
  }

  const panel = new T.BufferGeometry()
  panel.setAttribute('position', new T.Float32BufferAttribute([0, 0.36, 0, 0, -0.36, 2.03, 1.015, -0.36, 1.758], 3))
  panel.computeVertexNormals()

  function parasol(x) {
    cyl(x, 1.55, 0.35, 0.053, 3.1, wood)
    for (let i = 0; i < 12; i++) obj(panel, i % 2 ? blue : white, x, 2.88, 0.35, 1, 1, 1, 0, (i * pi) / 6)
    for (let j = 0; j < 24; j++) {
      let a = (j * pi) / 12

      if (j % 2 === 0) rod([x, 3.218, 0.35], [x + 2.013 * sin(a), 2.495, 0.35 + 2.013 * cos(a)], 0.017, cream)
    }
    ball(gold, x, 3.31, 0.35, 0.09, 0.125, 0.09)
    for (let j = 0; j < 12; j++) {
      let a = ((j + 0.5) * pi) / 6
      box(j % 2 ? blue : white, x + 1.961 * sin(a), 2.416, 0.35 + 1.961 * cos(a), 1.052, 0.222, 0.029, 0, a)
      box(0xe3c38a, x + 1.962 * sin(a), 2.321, 0.35 + 1.962 * cos(a), 1.057, 0.032, 0.037, 0, a)
    }
  }

  function chair(x,s) {
    const u = x + s * 1.42
    cyl(u, 0.47, 0.35, 0.42, 0.13, wood)
    for (let a of [-0.23, 0.23]) for (let b of [-0.21, 0.21]) cyl(u + a, 0.24, 0.35 + b, 0.043, 0.48, wood)
    cyl(u, 0.544, 0.35, 0.394, 0.072, blue)
    // Bentwood hoops connect directly to the seat and replace the solid chair panel.
    for (const r of [0.33, 0.217]) {
      const point = a => [u + s * (0.37 + 0.06 * sin(a)), 1 + r * sin(a), 0.35 + r * cos(a)]
      for (let i = 0; i < 12; i++) rod(point(i * pi / 12), point((i + 1) * pi / 12), 0.031, wood)
      for (const a of [0, pi]) rod([u + s * 0.26, 0.48, 0.35 + r * cos(a)], point(a), 0.033, wood)
    }
    for (let a of [-0.3, 0.3]) box(0xcb8855, u, 0.38, 0.35 + a, 0.51, 0.042, 0.066)
    for (let side of [-1, 1]) {
      const z = 0.35 + side * 0.33
      rod([u + s * 0.33, 0.855, z], [u - s * 0.18, 0.76, z], 0.03, wood)
      rod([u - s * 0.18, 0.76, z], [u - s * 0.18, 0.51, z], 0.029, wood)
    }
  }

  function tart(x) {
    cyl(x - 0.14, 0.931, 0.96, 0.23, 0.018, white)
    cyl(x - 0.14, 0.973, 0.96, 0.175, 0.074, 0xd66f29)
    cyl(x - 0.14, 1.015, 0.96, 0.151, 0.017, 0xffdc54)
    for (let i = 0; i < 8; i++)
      ball(white, x - 0.14 + 0.124 * sin((i * pi) / 4), 1.044, 0.96 + 0.124 * cos((i * pi) / 4), 0.032, 0.04, 0.032)
  }

  function table(x) {
    cyl(x, 0.85, 0.35, 0.93, 0.12, cream)
    cyl(x, 0.41, 0.35, 0.12, 0.84, wood)
    for (let [dx, dz] of [
      [-0.43, 0.23],
      [0.26, -0.46],
      [0.33, 0.23],
    ]) {
      let u = x + dx,
        z = 0.35 + dz
      cyl(u, 0.928, z, 0.197, 0.02, white)
      cyl(u, 0.997, z, 0.099, 0.13, white)
      cyl(u, 1.064, z, 0.089, 0.01, 0x53231a)
      rim(u + 0.102, 1, z, 0.041, 0.013, cream)
    }
    tart(x)
  }

  function terrace(x) {
    parasol(x)
    table(x)
    for (const s of [-1,1]) chair(x,s)
  }

  function cafe() {
    cafeShell()
    cafeDetails()
    cafeInterior()
    for (const x of [-19,-13]) terrace(x)
    for (const x of [-22,-8.3]) pot(x,2.7)
    coffeeMenu()
    catSign()
    menu()
    swags([-21,6.6,-2.18],[-8.7,6.45,-2.18],1.77,32,true)
  }

  return {
    arch, column, globe, windowAt, flowers, pot, swags, plaque, wallLamp, railing, gardenWall, produce,
    bottle, pastry, mug, bench, catSign, menu, coffeeMenu, pendant, balcony, counter,
    cafeShell, cafeDetails, cafeInterior, cafe, parasol, chair, table, tart, terrace
  }
}
