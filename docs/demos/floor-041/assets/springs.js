export function springBasins({T,scene,cyl,box,ball,rod,clock,twilight,noiseField,rand,lamp,
  pools,level,register=()=>{}}) {
  const {PI:pi,sin,cos}=Math
  const oak=0x955432,navy=0x183e54,rope=0xd7ac70
  // The ripple centre and the end of the bamboo spout share the same local radius.
  const mineral = new T.ShaderMaterial({
    uniforms: { clock, dusk: twilight, field: { value: noiseField } },
    vertexShader: `varying vec2 v;
      void main(){ v=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 v;
      uniform float clock,dusk;
      uniform sampler2D field;
      void main(){
        vec3 n=texture2D(field,v*.24+clock*vec2(.019,-.036)).rgb-.5;
        float d=length(v-vec2(0.,.53))+.045*n.x;
        float ring=pow(max(0.,cos(42.*d-clock*5.)),5.)*exp(-3.3*d);
        float foam=smoothstep(.084,.23,n.b+n.g)*.34;
        vec3 water=mix(vec3(.023,.44,.42),vec3(.53,.91,.77),smoothstep(.03,1.,length(v)+.37*n.g));
        water+=vec3(.6,.87,.94)*(ring+foam+.12*n.b);
        gl_FragColor=vec4(water*mix(vec3(1.),vec3(.48,.46,.68),dusk),1.);
      }`,
  })
  const basin = new T.CircleGeometry(1, 48)
  for (const [x, z, r] of pools) {
    const surface = level(z)
    cyl(x, surface - 0.22, z, r + 1.4, 0.57, 0xe6cfa6)
    cyl(x, surface + 0.08, z, r + 0.45, 0.08, 0xb49372)
    for (const side of [-1, 1]) lamp(x + side * (r + 0.75), surface, z - 0.7)
    box(oak, x, surface + 0.45, z + r + 0.79, 1.85, 0.13, 0.42)
    for (const side of [-1, 1]) box(navy, x + side * 0.7, surface + 0.25, z + r + 0.79, 0.1, 0.45, 0.4)
    const water = new T.Mesh(basin, mineral)
    water.rotation.x = -pi / 2
    water.position.set(x, surface + 0.125, z)
    water.scale.setScalar(r)
    scene.add(water)
    const post = z - r - 0.12, outlet = z - r * 0.63
    cyl(x, surface + 0.47, post, 0.087, 0.94, 0x718645)
    for (const h of [0.44, 0.74, 0.89]) cyl(x, surface + h, post, 0.094, 0.038, rope)
    rod([x, surface + 0.84, post], [x, surface + 0.69, outlet], 0.073, 0xc1af62)
    rod([x, surface + 0.69, outlet], [x, surface + 0.687, outlet + 0.009], 0.052, 0x564020)
    const point = t => [x, surface + 0.68 - 0.55 * t * t, outlet + 0.1 * r * t]
    for (let k = 0; k < 7; k++) rod(point(k / 7), point((k + 1) / 7), 0.025, 0xace6e1)
    const n = Math.round((2 * pi * r) / 0.34)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * pi + rand() * 0.1,
        s = 0.18 + rand() * 0.09
      ball(i % 5 ? 0xd9cbb8 : 0xbfae9c, x + (r + 0.08) * cos(a), surface + 0.12,
        z + (r + 0.08) * sin(a), s * 0.93, s * 0.81, s * 1.14, 0.11 * cos(i), -a, 0.16 * sin(i))
    }
    register(x,z,r+.2)
  }
}
