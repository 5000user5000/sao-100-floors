// 4x MSAA + DepthTexture 14-tap Contact AO + 1/4 Bloom + Hermite S-curve tone mapping with exposure control
export function createGlassTidePipeline(T, renderer, cam, twilightUniform, exposureUniform) {
  const surface = new T.WebGLRenderTarget(2, 2, {
    samples: Math.min(renderer.capabilities.maxSamples, 4),
  });
  surface.depthTexture = new T.DepthTexture(2, 2, T.UnsignedIntType);

  const light = new T.WebGLRenderTarget(2, 2, { depthBuffer: false });
  const texel = { value: new T.Vector2() };
  const stretch = { value: new T.Vector2() };
  const orthoCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new T.PlaneGeometry(2, 2);
  const vertexShader = 'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}';

  function makePass(fragmentShader, uniforms) {
    const mat = new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      depthTest: false,
      depthWrite: false,
    });
    const plane = new T.Mesh(quad, mat);
    plane.frustumCulled = false;
    const sc = new T.Scene();
    sc.add(plane);
    return sc;
  }

  const bloomPass = makePass(
    `
    varying vec2 coord;
    uniform sampler2D picture;
    uniform vec2 texel;
    void main() {
      vec3 acc = vec3(0.);
      for (int i = 0; i < 4; i++) {
        vec2 p = vec2(i % 2, i / 2) * 2. - 1.;
        vec3 c = texture2D(picture, coord + texel * p).rgb;
        acc += c * smoothstep(.58, .95, dot(c, vec3(.32, .52, .16)));
      }
      gl_FragColor = vec4(acc * .25, 1.);
    }
    `,
    { picture: { value: surface.texture }, texel }
  );

  const compositePass = makePass(
    `
    varying vec2 coord;
    uniform sampler2D picture, depth, light;
    uniform vec2 texel, stretch, frustum;
    uniform float dusk, exposure;

    float zAt(vec2 uv) {
      float d = texture2D(depth, uv).r;
      return frustum.x * frustum.y / (frustum.y + d * (frustum.x - frustum.y));
    }
    vec3 eye(vec2 uv) { return vec3((uv - .5) * stretch, -1.) * zAt(uv); }
    vec3 slope(vec3 p, vec2 delta) {
      vec3 a = eye(coord + delta) - p, b = p - eye(coord - delta);
      return abs(a.z) < abs(b.z) ? a : b;
    }
    float contactAO() {
      vec3 p = eye(coord);
      if (-p.z > 95.) return 1.;
      vec3 n = normalize(cross(slope(p, vec2(texel.x, 0.)), slope(p, vec2(0., texel.y))));
      float r = clamp(-p.z * .079, .21, 1.96);
      float occ = 0.;
      float init = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00583)))) * 3.;
      vec2 dir = vec2(cos(init), sin(init));
      for (int i = 0; i < 14; i++) {
        float s = (float(i) + 1.) / 14.;
        vec2 xy = coord + dir * (.057 + s * s * .943) * r / (-p.z * stretch);
        vec3 d = eye(xy) - p;
        float dist = max(.00001, length(d));
        occ += max(0., dot(n, d) / dist - .106) * (1. - smoothstep(0., r, dist));
        dir = mat2(-.73739, .67549, -.67549, -.73739) * dir;
      }
      return 1. - min(.62, occ * .154) * (1. - smoothstep(45., 95., -p.z));
    }
    void main() {
      vec3 c = texture2D(picture, coord).rgb * exposure;
      vec3 glow = texture2D(light, coord).rgb * 2.;
      for (int j = 0; j < 10; j++) {
        float a = float(j) * 2.39996;
        glow += texture2D(light, coord + vec2(cos(a), sin(a)) * texel * (4. + float(j) * 1.53)).rgb;
      }
      glow /= 12.;
      float ao = contactAO();
      c *= mix(vec3(.92, .95, 1.), vec3(1.), ao) * ao;
      c += glow * (.11 + .18 * dusk) * (1. - c * .82);
      // Soft shoulder rolloff prevents dusk yellow washout on white stone
      c = c / (vec3(1.) + c * 0.22);
      c = pow(max(vec3(0.), c), vec3(.45455));
      c = mix(c, c * c * (3. - 2. * c), .20);
      c += vec3(.012, .018, .042) * (1. - c) * (1. - .52 * dusk);
      // Neutral cool-clean balance at noon, gentle warmth only toward dusk
      c *= mix(vec3(0.99, 1.0, 1.015), vec3(1.015, 0.99, 0.965), dusk);
      vec2 r = coord - .5;
      c *= 1.02 - .30 * dot(r, r);
      gl_FragColor = vec4(c, 1.);
    }
    `,
    {
      picture: { value: surface.texture },
      depth: { value: surface.depthTexture },
      light: { value: light.texture },
      frustum: { value: new T.Vector2(cam.near, cam.far) },
      dusk: twilightUniform,
      exposure: exposureUniform || { value: 1.0 },
      texel,
      stretch,
    }
  );

  const size = new T.Vector2();
  return {
    render(scene, activeCam) {
      renderer.getDrawingBufferSize(size);
      const { x: w, y: h } = size;
      if (surface.width !== w || surface.height !== h) {
        surface.setSize(w, h);
        light.setSize(Math.ceil(w / 4), Math.ceil(h / 4));
        texel.value.set(1 / w, 1 / h);
        stretch.value.set(2 / activeCam.projectionMatrix.elements[0], 2 / activeCam.projectionMatrix.elements[5]);
      }
      renderer.setRenderTarget(surface);
      renderer.render(scene, activeCam);
      renderer.setRenderTarget(light);
      renderer.render(bloomPass, orthoCam);
      renderer.setRenderTarget(null);
      renderer.render(compositePass, orthoCam);
    },
  };
}
