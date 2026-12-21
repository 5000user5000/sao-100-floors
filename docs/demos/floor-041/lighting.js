// One geometry pass, a quarter-size light buffer and a depth-aware composite.
// Work in linear light. Only the final canvas pass applies display encoding.
export function coastLight(T, renderer, cam, twilight, enhanced = false, afternoon = false) {
  const hdr = enhanced && renderer.extensions.has('EXT_color_buffer_float')
  const type = hdr ? T.HalfFloatType : T.UnsignedByteType
  const gl = renderer.getContext()
  const available = hdr ? gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)?.[0] ?? 0
    : renderer.capabilities.maxSamples
  const surface = new T.WebGLRenderTarget(2, 2, { type, samples: Math.min(available, 4) })
  surface.depthTexture = new T.DepthTexture(2, 2, T.UnsignedIntType)
  const light = new T.WebGLRenderTarget(2, 2, { type, depthBuffer: false })
  const texel = { value: new T.Vector2() },
    stretch = { value: new T.Vector2() }
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const quad = new T.PlaneGeometry(2, 2)
  const vertexShader = 'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}'
  function pass(fragmentShader, uniforms) {
    const mat = new T.ShaderMaterial({
      defines: { ...(hdr ? { QUAY_HDR: 1 } : {}), AFTERNOON: afternoon ? '1.0' : '0.0' },
      vertexShader,
      fragmentShader,
      uniforms,
      depthTest: false,
      depthWrite: false,
    })
    const plane = new T.Mesh(quad, mat)
    plane.frustumCulled = false
    const scene = new T.Scene()
    scene.add(plane)
    return scene
  }
  const bloom = pass(
    `
  varying vec2 coord;uniform sampler2D picture;uniform vec2 texel;
  uniform float dusk;
  void main(){
   float day=AFTERNOON*(1.-dusk);
   vec3 light=vec3(0.);
   for(int i=0;i<4;i++){
    vec2 p=vec2(i%2,i/2)*2.-1.;
    vec3 c=texture2D(picture,coord+texel*p).rgb;
    #ifdef QUAY_HDR
    light+=min(c,vec3(6.))*smoothstep(.85+.25*day,1.65+.3*day,dot(c,vec3(.32,.52,.16)));
    #else
    light+=c*smoothstep(.53+.19*day,.91+.07*day,dot(c,vec3(.32,.52,.16)));
    #endif
   }
   gl_FragColor=vec4(light*.25,1.);
  }
 `,
    { picture: { value: surface.texture }, texel, dusk: twilight },
  )
  const composite = pass(
    `
  varying vec2 coord;
  uniform sampler2D picture,depth,light;
  uniform vec2 texel,stretch,frustum;
  uniform float dusk;
  float zAt(vec2 uv){
   float d=textureLod(depth,uv,0.).r;
   return frustum.x*frustum.y/(frustum.y+d*(frustum.x-frustum.y));
  }
  vec3 eye(vec2 uv){return vec3((uv-.5)*stretch,-1.)*zAt(uv);}
  vec3 slope(vec3 p,vec2 delta){
   vec3 a=eye(coord+delta)-p,b=p-eye(coord-delta);
   return abs(a.z)<abs(b.z)?a:b;
  }
  float contact(){
   vec3 p=eye(coord);
   if(-p.z>88.)return 1.;
   vec3 n=normalize(cross(slope(p,vec2(texel.x,0.)),slope(p,vec2(0.,texel.y))));
   float r=clamp(-p.z*.079,.21,1.96);
   float occlusion=0.;
   float initial=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.0671,.00583))))*3.;
   vec2 dir=vec2(cos(initial),sin(initial));
   for(int i=0;i<14;i++){
    float s=(float(i)+1.)/14.;
    vec2 xy=coord+dir*(.057+s*s*.943)*r/(-p.z*stretch);
    vec3 d=eye(xy)-p;
    float dist=max(.00001,length(d));
    occlusion+=max(0.,dot(n,d)/dist-.106)*(1.-smoothstep(.0,r,dist));
    dir=mat2(-.73739,.67549,-.67549,-.73739)*dir;
   }
   return 1.-min(.64,occlusion*.154)*(1.-smoothstep(41.,88.,-p.z));
  }
  void main(){
   float day=AFTERNOON*(1.-dusk);
   vec3 c=texture2D(picture,coord).rgb;
   vec3 glow=texture2D(light,coord).rgb*2.;
   for(int j=0;j<10;j++){
    float a=float(j)*2.39996;
    glow+=texture2D(light,coord+vec2(cos(a),sin(a))*texel*(4.+float(j)*1.53)).rgb;
   }
   glow/=12.;
   float ao=contact();
   c*=mix(vec3(.94,.96,1.),vec3(1.),ao)*ao;
   #ifdef QUAY_HDR
   // Narkowicz ACES fit on linear scene light, before display encoding.
   c=max(vec3(0.),c+glow*(.065+.12*dusk))*(.89-.09*day);
   c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
   #else
   c+=glow*(.145+.24*dusk)*(1.-c*.81);
   #endif
   // A restrained contrast curve and warm highlights help the white walls retain colour.
   c=pow(max(vec3(.0),c),vec3(.45455));
   c=mix(c, c*c*(3.-2.*c),.23);
   c+=mix(vec3(.021,.025,.06),vec3(.012,.016,.023),day)*(1.-c)*(1.-.56*dusk);
   c*=mix(vec3(1.016,1.,.974),vec3(1.),day);
   vec2 r=coord-.5;c*=1.033-.362*dot(r,r);
   gl_FragColor=vec4(c,1.);
  }
 `,
    {
      picture: { value: surface.texture },
      depth: { value: surface.depthTexture },
      light: { value: light.texture },
      frustum: { value: new T.Vector2(cam.near, cam.far) },
      dusk: twilight,
      texel,
      stretch,
    },
  )
  const size = new T.Vector2()
  return (scene) => {
    renderer.getDrawingBufferSize(size)
    const { x: w, y: h } = size
    if (surface.width !== w || surface.height !== h) {
      surface.setSize(w, h)
      light.setSize(Math.ceil(w / 4), Math.ceil(h / 4))
      texel.value.set(1 / w, 1 / h)
      stretch.value.set(2 / cam.projectionMatrix.elements[0], 2 / cam.projectionMatrix.elements[5])
    }
    renderer.setRenderTarget(surface)
    renderer.render(scene, cam)
    renderer.setRenderTarget(light)
    renderer.render(bloom, camera)
    renderer.setRenderTarget(null)
    renderer.render(composite, camera)
  }
}
