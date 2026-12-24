// All drops, shelf streams and impact pools share one indexed mesh. Travel time
// is linear along the mesh, so the same foam accelerates over each parabolic lip.
export function cascades(T, scene, clock, dusk, noise) {
  const vertices = [], uv = [], flow = [], triangles = []
  const spray = [], launch = []
  function strip(cols, rows, sample, width, seconds, seed, mode) {
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const u = i / cols, t = j / rows, a = vertices.length / 3
        vertices.push(...sample(u - 0.5, t))
        uv.push(u, t)
        flow.push(width, seconds, seed, mode)
        if (i && j) triangles.push(a - cols - 2, a - 1, a, a - cols - 2, a, a - cols - 1)
      }
    }
  }

  function drop(p, top, bottom, width, reach, seed, sea) {
    const height = top - bottom
    const seconds = Math.sqrt(2 * height / 9.81)
    const { sin, cos } = Math
    const big = width > 6
    // Separate tongues leave small gaps, each with its own speed and projection.
    const parts = big ? [[-0.399, 0.19, 0.89], [-0.17, 0.31, 1.13], [0.146, 0.4, 0.99], [0.441, 0.13, 1.2]]
      : width > 3 ? [[-0.21, 0.61, 1.06], [0.27, 0.48, 0.96]] : [[0, 1, 1]]
    for (const [centre, span, speed] of parts) {
      const k = seed + 23 * centre
      strip(big ? 18 : 10, 18, (u, t) => {
        const fan = 1 + 0.19 * t + 0.055 * sin(t * 8 + k) * t
        const offset = (centre + span * u * fan) * width
        const run = reach * t * speed + Math.min(0.31, width * 0.04) * sin(8 * u + k) * t
        const bend = 0.036 * width * t * sin(k + t * 2)
        return p(offset + bend, top - height * t * t, run)
      }, width * span, seconds, k, 0)
    }
    if (sea || width > 1.2) {
      // Keep the fringe on the water surface, in front of the impact line.
      const depth = Math.min(width * 0.85, 7)
      const pools = big ? parts : [[0, 1, 1]]
      for (const [offset, span, speed] of pools) {
        const scale = big ? 0.61 + span : 1
        strip(1, 1, (u, t) => p((offset + u * span * 2.1) * width, bottom + 0.067,
          reach * speed + depth * scale * (t - 0.36)), width, seconds, seed + offset, 2)
      }
      // Ballistic spray is batched separately from the slow, rising mist.
      for (let i = 0; i < (big ? 138 : 19); i++) {
        const phase = (i * 0.618034 + 0.01 * Math.abs(seed)) % 1
        const a = i * 2.4 + seed
        const speed = big ? 1.85 : 0.68
        const origin = p(0, 0, 0)
        const vel = p(cos(a) * speed, speed * (2.3 + 0.86 * sin(i * 7.15)), speed * (0.94 + 0.66 * sin(a)))
        spray.push(...p(width * (phase - 0.5), bottom + 0.05, reach * (1 + 0.11 * cos(a))))
        launch.push(...vel.map((v, j) => v - origin[j]), (i * 0.314158 + phase) % 1)
      }
    }
  }
  function brook(sample, width, seed) {
    strip(8, 10, sample, width, 2.2, seed, 1)
  }
  function finish() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setAttribute('flow', new T.Float32BufferAttribute(flow, 4))
    g.setIndex(triangles)
    const material = new T.ShaderMaterial({
      uniforms: { clock, dusk, field: { value: noise } },
      side: T.DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true,
      vertexShader: `
        attribute vec4 flow;
        varying vec4 params;
        varying vec2 v;
        varying float distanceToEye;
        void main() {
          params=flow;
          v=uv;
          vec4 eye=modelViewMatrix*vec4(position,1.);
          distanceToEye=length(eye.xyz);
          gl_Position=projectionMatrix*eye;
        }`,
      fragmentShader: `
        uniform sampler2D field;
        uniform float clock,dusk;
        varying vec4 params;
        varying vec2 v;
        varying float distanceToEye;
        void main(){
          float seed=params.z;
          float t=clock*.84+seed;
          float travel=v.y*params.y-t;
          float x=(v.x-.5)*params.x;
          vec3 shade;
          float alpha;
          if(params.w>1.5){
            vec2 p=(v-vec2(.5,.36))*vec2(2.,2.25);
            vec3 eddy=texture2D(field,p*.35+vec2(t*.031,-t*.08)).rgb-.5;
            float r=length(p+eddy.rg*.54);
            float ripples=smoothstep(.63,.97,sin(31.*r-5.*t+eddy.g*4.));
            float froth=1.-smoothstep(.18,.73,r-eddy.b*.78);
            shade=mix(vec3(.065,.64,.67),vec3(.93,1.,1.),froth+.42*ripples);
            alpha=(1.-smoothstep(.65,.99,r))*(.32+.55*froth+.42*ripples);
          }else{
            float bank=2.*min(v.x,1.-v.x);
            float drift=.085*sin(x*4.+seed+v.y*3.)+.053*sin(t*2.+v.y*5.);
            vec3 body=texture2D(field,vec2(x*.19+seed,travel*.13)).rgb-.5;
            vec3 threads=texture2D(field,vec2((x+drift)*.68+seed,travel*.047)).rgb-.5;
            float surge=texture2D(field,vec2((x+drift)*.081,travel*.18)).r-.5;
            float lace=smoothstep(.055,.18,threads.g+.62*body.b);
            float edge=1.-smoothstep(.01,.32,bank);
            float bands=texture2D(field,vec2(x*.097+seed,travel*.024)).b-.5;
            float white=.28+body.r*.74+threads.r*.39+.24*lace+edge*.31+surge*.87+bands*1.5;
            if(params.w<.5){
              white+=.47*smoothstep(.69,1.,v.y)+.38*(1.-smoothstep(.0,.19,v.y));
            }else{
              white*=.56;
            }
            shade=mix(vec3(.025,.35,.48),vec3(.94,1.,1.),clamp(white,0.,1.));
            float fray=threads.b*.49+body.g*.36+sin(12.*v.y+seed)*.046;
            alpha=smoothstep(.0,.22,bank+fray)*(.96+.04*lace-.28*edge);
          }
          shade=mix(shade,vec3(.54,.75,.96),1.-exp(-.000047*distanceToEye*distanceToEye));
          gl_FragColor=vec4(shade*mix(vec3(1.),vec3(.49,.39,.69),dusk),alpha);
        }`,
    })
    const water = new T.Mesh(g, material)
    water.renderOrder = 2
    scene.add(water)
    const drops = new T.BufferGeometry()
    drops.setAttribute('position', new T.Float32BufferAttribute(spray, 3))
    drops.setAttribute('launch', new T.Float32BufferAttribute(launch, 4))
    const points = new T.Points(drops, new T.ShaderMaterial({
      uniforms: { clock, dusk }, transparent: true, depthWrite: false,
      vertexShader: `
        attribute vec4 launch;
        uniform float clock;
        varying float fade;
        void main(){
          float life=2.*launch.y/9.81;
          float f=fract(clock/life+launch.w);
          float t=f*life;
          vec3 pos=position+launch.xyz*t-vec3(0.,4.905*t*t,0.);
          vec4 eye=modelViewMatrix*vec4(pos,1.);
          gl_Position=projectionMatrix*eye;
          gl_PointSize=clamp(56./max(1.,-eye.z),1.,5.);
          fade=sin(3.14159*f)*(1.-smoothstep(26.,65.,-eye.z));
        }`,
      fragmentShader: `
        uniform float dusk;
        varying float fade;
        void main(){
          float a=1.-smoothstep(.13,.5,length(gl_PointCoord-.5));
          gl_FragColor=vec4(mix(vec3(.96,1.,1.),vec3(.75,.53,.87),dusk),a*fade);
        }`,
    }))
    points.renderOrder = 5
    scene.add(points)
  }
  return { drop, brook, finish }
}
