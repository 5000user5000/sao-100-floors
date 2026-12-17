import { archStone, casting } from './stone.js'

// The gate is visible at arm's length. Reuse each curved profile across its
// instances without increasing the segment counts of the distant town.
export function gateDetails({T, obj, box, cream, blue, iron, gold, brass}) {
  const {sin, cos, PI: pi} = Math
  const bead = new T.SphereGeometry(1, 16, 10)
  const post = new T.CylinderGeometry(1, 1, 1, 32)
  const ring = new T.TorusGeometry(1, .05, 8, 64)
  const cap = new T.ConeGeometry(1, 1, 40)
  const sphere = (c,x,y,z,r,h=r,d=r) => obj(bead,c,x,y,z,r,h,d)
  const cylinder = (x,y,z,r,h,c) => obj(post,c,x,y,z,r,h,r)
  const circle = (x,y,z,r) => obj(ring,brass,x,y,z,r,r,r)

  // Cut the stone and enamel on concentric arcs. The radial seams have a
  // constant angular width, so the inner corners no longer intersect.
  function course(inner, outer, count, z, depth, bevel, colours, studded = false) {
    const start = .143, step = (pi-2*start)/count
    const block = archStone(inner,outer,step,depth,bevel,Math.ceil(96/count),count===1 ? 0 : .003)
    for (let i=0; i<count; i++) {
      const a = start + step*(i+.5)
      obj(block,colours[i%colours.length],0,4.3,z,1,1,1,0,0,a)
      if (studded) {
        const r = (inner+outer)/2
        sphere(cream,r*cos(a),4.3+r*sin(a),z+depth/2,.062,.062,.049)
      }
    }
  }
  course(2.065,2.775,19,-7.8,.92,.018,[cream,0xffe7bf])
  course(2.105,2.235,1,-7.295,.16,.014,[gold])
  course(2.61,2.74,1,-7.295,.16,.014,[gold])
  course(2.24,2.605,29,-7.272,.145,.009,[0x316695,gold],true)

  // Raised compass rose and blue cabochon on each hanging standard.
  const rose = new T.Shape()
  rose.moveTo(.269,0)
  for (let i=1; i<16; i++) {
    const a = i*pi/8, r = i%2 ? .096 : i%4 ? .19 : .269
    rose.lineTo(r*cos(a),r*sin(a))
  }
  rose.closePath()
  const star = casting(rose,.038,.005)
  for (const s of [-1,1]) {
    const x = s*3.51, pole = s*2.983
    cylinder(pole,2.74,-7.53,.041,4.13,gold)
    sphere(brass,pole,4.82,-7.53,.075,.105)
    box(blue,x,3.28,-7.6,.92,2.3,.13)
    box(gold,x,4.48,-7.6,1.24,.1,.2)
    for (const side of [-1,1]) {
      box(brass,x+side*.396,3.28,-7.529,.022,2.11,.022)
      box(brass,x,3.28+side*1.044,-7.527,.813,.022,.022)
      sphere(brass,x,3.28+side*.72,-7.532,.043,.067,.024)
    }
    circle(x,3.28,-7.525,.321)
    obj(star,brass,x,3.28,-7.515,1,1,1)
    sphere(0x5dd5ed,x,3.28,-7.492,.058,.058,.031)

    const u = s*4.45
    cylinder(u,1.56,-6.75,.087,3.12,iron)
    cylinder(u,3.43,-6.75,.24,.64,0xffd57b)
    obj(cap,iron,u,3.94,-6.75,.42,.47,.42)
    for (let j=0; j<5; j++) cylinder(u,.2+j*.136,-6.75,.25-.026*j,.14,iron)
    for (let j=0; j<6; j++)
      cylinder(u+.238*sin(j*pi/3),3.43,-6.75+.238*cos(j*pi/3),.022,.67,iron)
    for (const h of [.87,2.9,3.05,3.76,4.16]) cylinder(u,h,-6.75,h>3 && h<4 ? .27 : .132,.077,brass)
    sphere(gold,u,4.23,-6.75,.083,.12)
    for (const d of [-1,1]) cylinder(s*2.46+d*.23,2.74,-7.05,.046,3,0xc4954d)
    for (let j=0; j<5; j++) {
      const y = 1.65+j*.52
      box(blue,s*2.46,y,-7.057,.214,.214,.06,0,0,pi/4)
      sphere(brass,s*2.46,y,-7.024,.064,.064,.034)
    }
  }
  const orb = new T.SphereGeometry(1,40,24)
  obj(orb,gold,0,7,-7.6,.87,.87,.55)
  obj(orb,0x008cdf,0,7,-7.13,.61,.61,.27)
  for (const r of [.64,.82,.99]) circle(0,7,-7.02,r)
  obj(star,brass,0,7,-6.872,1.65,1.65,1.7)
  sphere(0x63dbff,0,7,-6.84,.116,.116,.065)
}

export function gateBase({T,box,mesh,cream,stone,gold,pot,plantSide,clock}) {
  for (let i = 0; i < 4; i++) box(cream, 0, 0.09 + 0.17 * i, -7.75, 8 - i * 0.55, 0.18, 4.5 - 0.66 * i)
  for (let s of [-1, 1]) {
    let x = 2.46 * s
    box(stone, x, 2.5, -7.8, 0.82, 4.1, 0.95)
    box(cream, x, 2.5, -7.25, 0.53, 4, 0.17)
    for (let y of [0.84, 1.2, 4.24, 4.57]) box(gold, x, y, -7.8, 1.05, 0.17, 1.16)
    pot(s * 4.6, -5.85)
    plantSide?.(s)
  }
  mesh(
    new T.PlaneGeometry(4.42, 5.9),
    new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: {t:clock},
      vertexShader:
        'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 v;uniform float t;void main(){vec2 p=(v-.5)*vec2(2.,2.7);float d=length(vec2(p.x,max(0.,p.y-.35)));if(d>1.)discard;float l=length(p);float a=atan(p.y,p.x);float q=sin(3.*a-7.*l+t+sin(p.y*8.+t)*.45);float h=pow(abs(q),22.)*.5+pow(d,6.)*.69+pow(1.-v.y,5.);gl_FragColor=vec4(vec3(.006,.192,.98)+vec3(.92,.68,.3)*h,1.);}`,
    }),
    0,
    3.62,
    -7.74,
  )
}
