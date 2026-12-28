// One stone for the whole city, and one light for everything that stands in it · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { stuff, layerCount } from './level/stuff.js';
import { download } from './files.js';

// Shared by every patched material. The lamplight volume is swapped in when it has been baked.
const blank = (rgba) => { const t = new T.Data3DTexture(new Uint8Array(rgba), 1, 1, 1); t.needsUpdate = true; return t; };
export const air = {
  uGlow: { value: blank([0, 0, 0, 255]) }, uAim: { value: blank([128, 128, 128, 255]) },
  uGlowLow: { value: new T.Vector3(-1e4, -1e4, -1e4) }, uGlowSpan: { value: new T.Vector3(2e4, 2e4, 2e4) }, uGlowRange: { value: 16 },
  uTime: { value: 0 }, uWind: { value: new T.Vector3(0.5, 0, 0.3) },
  uSky: { value: new T.Color(0.165, 0.245, 0.42) }, uGround: { value: new T.Color(0.035, 0.04, 0.055) }, uHorizon: { value: new T.Color(0.05, 0.08, 0.15) },
  uLamps: { value: 1 }, uAsh: { value: 1 }, uMoonFar: { value: 1 },
  uMirror: { value: null }, uMirrorY: { value: -1e4 }, uMirrorOn: { value: 0 }, uMirrorM: { value: new T.Matrix4() }, uScreen: { value: new T.Vector2(1, 1) },
  // Whoever is near enough to throw a shadow: a post from A to B, its thickness, how much of it is there, and which moving lights it stops.
  uBodyA: { value: Array.from({ length: 6 }, () => new T.Vector4()) }, uBodyB: { value: Array.from({ length: 6 }, () => new T.Vector4()) }, uBodyCast: { value: Array.from({ length: 6 }, () => new T.Vector2()) }, uBodies: { value: 0 },
  uMoonAt: { value: new T.Vector3(0, 70, -150) }, uMoonColor: { value: new T.Color(0.62, 0.78, 1) },
  // Morning: how far it has come, what it makes of light that used to be the moon's, where the sun stands, how strongly it comes in at the north window, how wide the shutters are, and how far the baked moonlight can stand in for it.
  uDay: { value: 0 }, uDayTint: { value: new T.Color(2.3, 1.45, 0.78) }, uCold: { value: 1 }, uSunWay: { value: new T.Vector3(0, 0.42, -0.9) }, uSunPane: { value: new T.Color(0, 0, 0) }, uBlinds: { value: 1 }, uBaked: { value: 1 }, uRim: { value: 0 },
  // Lights that move: what you carry, what you strike, and what strikes back. xyz and strength.
  uCarry: { value: [new T.Vector4(), new T.Vector4(), new T.Vector4()] }, uCarryColor: { value: [new T.Color(1, 0.7, 0.4), new T.Color(0.5, 0.75, 1), new T.Color(0.5, 0.7, 1)] },
};

export function hangGlow({ light, aim, size, range, low, span }) {
  for (const [name, data] of [['uGlow', light], ['uAim', aim]]) {
    const t = new T.Data3DTexture(data, size[0], size[2], size[1]);
    t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
    air[name].value.dispose(); air[name].value = t;
  }
  air.uGlowLow.value.fromArray(low); air.uGlowSpan.value.fromArray(span); air.uGlowRange.value = range;
}

// The volume is stored x, z, y.
export const glowChunk = /* glsl */`
  uniform highp sampler3D uGlow, uAim;
  uniform vec3 uGlowLow, uGlowSpan, uDayTint, uSunWay, uSunPane;
  uniform float uGlowRange, uTime, uLamps, uDay, uCold, uBlinds, uBaked;
  vec3 glowSpot(vec3 p) { return ((p - uGlowLow) / uGlowSpan).xzy; }
  float glowInside(vec3 s) { vec3 e = abs(s - 0.5); return step(max(e.x, max(e.y, e.z)), 0.5); }
  float cityHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  // Cold light was only ever the moon's. It goes out with the moon, and through the same windows comes the morning.
  vec3 dayward(vec3 c) { float cold = smoothstep(0.08, 0.5, (c.b - c.r) / max(c.b, 1e-4)); return mix(c, c * uCold + dot(c, vec3(0.25, 0.45, 0.3)) * uDayTint * uDay, cold); }
  // While the shutters fold, the sun comes in between them in bars.
  float blinds(vec3 p) {
    if (uBlinds > 0.995) return 1.0;
    float flat1 = max(length(uSunWay.xz), 1e-3); vec2 w = uSunWay.xz / flat1; float b = dot(p.xz, w), s = sqrt(max(b * b - dot(p.xz, p.xz) + 184900.0, 0.0)) - b;
    float slat = abs(fract((p.y + s * uSunWay.y / flat1) / 6.0) - 0.5) * 2.0; return smoothstep(-0.3, 0.3, uBlinds * 1.6 - 0.3 - slat) * (0.35 + 0.65 * uBlinds) ;
  }
  // The north window of the hall by daylight: every pane has its own colour, and throws it on the floor.
  vec3 paneTone(vec2 p) {
    vec2 q = vec2(p.x * 3.4 + p.y * 2.4, p.x * 3.4 - p.y * 2.4), id = floor(q); float ring = abs(p.x) * 1.4 + fract(p.y * 0.36) * 1.3, own = cityHash(id + 3.7);
    vec3 c = mix(vec3(1.0, 0.72, 0.36), vec3(1.0, 0.4, 0.1), step(0.45, cityHash(vec2(floor(ring * 2.0), id.x))));
    c = mix(c, vec3(0.3, 0.46, 1.0), step(own, 0.2)); c = mix(c, vec3(1.0, 0.16, 0.16), step(0.86, own)); return mix(c, vec3(1.0, 0.92, 0.76), step(0.9, cityHash(id + 9.1)) * 0.85);
  }
  // What of it reaches a place inside. blur is how far the colours have run together on the way.
  vec3 paneLight(vec3 p, float least) {
    if (uSunPane.r <= 0.0 || p.z < -183.9 || p.z > -109.0 || abs(p.x) > 21.4 || uSunWay.z > -0.05) return vec3(0.0);
    vec2 slope = uSunWay.xy / -uSunWay.z; float away = p.z + 184.2;
    if (p.z > -136.2) { vec2 d = p.xy + slope * (p.z + 136.0); if (abs(d.x) > 2.2 || d.y > 6.4) return vec3(0.0); }
    vec2 at = p.xy + slope * away - vec2(0.0, 7.0); float soft = 0.05 + away * 0.009, half1 = at.y > 11.0 ? sqrt(max(59.2 - (at.y - 11.0) * (at.y - 11.0), 0.0)) - 3.194 : 4.5;
    float in1 = smoothstep(-soft, soft, half1 - abs(at.x)) * smoothstep(-soft, soft, at.y); if (in1 <= 0.0) return vec3(0.0);
    float bars = smoothstep(0.02, 0.1 + soft, abs(fract(at.x / 1.5 + 0.5) - 0.5) * 1.5) * smoothstep(0.02, 0.1 + soft, abs(at.y - 5.5));
    float run = max(least, smoothstep(6.0, 46.0, away)); vec3 near = paneTone(at), far = mix(vec3(1.0, 0.62, 0.32), vec3(1.0, 0.44, 0.2), cityHash(floor(at * 0.7)));
    return uSunPane * mix(near, far, run * 0.8) * in1 * mix(bars, 1.0, 0.25 + 0.5 * run);
  }
`;
const common = /* glsl */`
  ${glowChunk}
  uniform vec3 uSky, uGround, uHorizon, uMoonAt, uMoonColor;
  uniform float uMoonFar, uRim; uniform vec4 uCarry[3]; uniform vec3 uCarryColor[3];
  varying vec3 vCity;
  varying vec3 vCityNormal;
  float cityNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(cityHash(i), cityHash(i + vec2(1, 0)), f.x), mix(cityHash(i + vec2(0, 1)), cityHash(i + vec2(1, 1)), f.x), f.y); }
  #ifdef CITY_STONE
    #define CARRY_NEAR 0.6
  #else
    #define CARRY_NEAR 1.7 // A lantern at your own belt should not burn your face.
  #endif
  #ifdef CITY_STONE
    uniform vec4 uBodyA[6], uBodyB[6]; uniform vec2 uBodyCast[6]; uniform int uBodies;
    // What a round-ended post leaves of a light that lies that way, and no further off than so much.
    float bodyShade(vec3 p, vec3 toward, float most, vec3 a, vec3 b, float r, float hard) {
      vec3 ba = b - a, oa = p - a; float oad = dot(oa, toward), dba = dot(toward, ba), baba = dot(ba, ba), oaba = dot(oa, ba);
      float y = clamp((oaba - oad * dba) / max(baba - dba * dba, 1e-4), 0.0, 1.0); vec3 at = a + ba * y - p; float x = clamp(dot(at, toward), 0.03, most);
      return smoothstep(-0.5, 0.5, hard * (length(at - toward * x) - r) / x);
    }
    // How much of everything else it hides from a surface right beside it.
    float bodyNear(vec3 p, vec3 n, vec3 a, vec3 b, float r) {
      vec3 ba = b - a, pa = p - a, d = pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); float l = max(length(d), r);
      return 1.0 - clamp(dot(-d, n) / l, 0.0, 1.0) * r * r / (l * l);
    }
  #endif
`;
// After three has added its own lights, add the baked ones. `reach` is how far off the surface to look.
const lamplight = reach => /* glsl */`
  {
    vec3 cityN = normalize(vCityNormal);
    vec3 spot = glowSpot(vCity + cityN * ${reach});
    float inside = glowInside(spot);
    vec4 glow = texture(uGlow, spot), aim = texture(uAim, spot);
    glow = mix(vec4(0, 0, 0, 1), glow, inside);
    vec3 lamp = dayward(glow.rgb * glow.rgb) * uGlowRange * uLamps * (0.94 + 0.06 * sin(uTime * 9.0 + vCity.x * 0.7 + vCity.z * 0.9) * sin(uTime * 5.3 + vCity.z * 0.3));
    vec3 toLamp = (aim.xyz * 255.0 - 128.0) / 127.0; float focus = clamp(length(toLamp), 0.0, 1.0) * inside;
    vec3 lampView = normalize((viewMatrix * vec4(toLamp + cityN * 0.02, 0.0)).xyz);
    float open = max(glow.a, uRim * smoothstep(50.0, 57.0, vCity.x));
    float up = dot(normalize(cameraPosition - vCity), vec3(0)) + inverseTransformDirection(normal, viewMatrix).y;
    float shadeLamp = 1.0, shadeAll = 1.0;
    #ifdef CITY_STONE
      vec3 lampWay = normalize(toLamp + cityN * 0.02);
      for (int i = 0; i < uBodies; i++) {
        vec3 a = uBodyA[i].xyz, b = uBodyB[i].xyz; float r = uBodyA[i].w, keep = uBodyB[i].w * (1.0 - smoothstep(5.0, 8.0, distance(vCity, (a + b) * 0.5))); if (keep <= 0.0) continue;
        shadeLamp *= 1.0 - keep * 0.9 * smoothstep(0.1, 0.6, focus) * (1.0 - bodyShade(vCity, lampWay, 9.0, a, b, r, 2.7)); shadeAll *= 1.0 - keep * (1.0 - bodyNear(vCity, cityN, a, b, r * 1.25));
      }
    #endif
    irradiance += lamp * PI * mix(1.0, 0.34, focus) * 0.5 * shadeAll * mix(1.0, shadeLamp, 0.35);
    irradiance += mix(uGround, uSky, 0.5 + 0.5 * up) * PI * (pow(open, 0.7) * 0.93 + 0.07) * shadeAll;
    #ifdef RE_Direct
      IncidentLight fromLamp; fromLamp.color = lamp * PI * focus * 0.95 * shadeLamp; fromLamp.direction = lampView; fromLamp.visible = true;
      RE_Direct(fromLamp, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
      for (int i = 0; i < 3; i++) if (uCarry[i].w > 0.0) {
        vec3 toCarry = uCarry[i].xyz - vCity; float gone = dot(toCarry, toCarry), left = clamp(1.0 - gone * gone / 65536.0, 0.0, 1.0);
        if (left > 0.0) { IncidentLight carried; carried.color = uCarryColor[i] * uCarry[i].w * left * left / (CARRY_NEAR + gone); carried.direction = normalize((viewMatrix * vec4(toCarry, 0.0)).xyz); carried.visible = true;
          #ifdef CITY_STONE
            // Somebody between you and your own lantern is seen on the wall before they are seen.
            if (i != 1) { float away = sqrt(gone); for (int k = 0; k < uBodies; k++) { float stops = i == 0 ? uBodyCast[k].x : uBodyCast[k].y; if (stops > 0.0) carried.color *= 1.0 - 0.94 * stops * (1.0 - bodyShade(vCity, toCarry / away, away, uBodyA[k].xyz, uBodyB[k].xyz, uBodyA[k].w, 7.0)); } }
          #endif
          RE_Direct(carried, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); irradiance += carried.color * 0.09; }
      }
      vec3 morning = paneLight(vCity + cityN * 0.03, 0.0);
      if (morning.r + morning.b > 0.0) {
        #ifdef CITY_STONE
          for (int k = 0; k < uBodies; k++) morning *= 1.0 - min(1.0, uBodyB[k].w * 1.4) * (1.0 - bodyShade(vCity, uSunWay, 60.0, uBodyA[k].xyz, uBodyB[k].xyz, uBodyA[k].w, 40.0));
        #endif
        IncidentLight day; day.color = morning; day.direction = normalize((viewMatrix * vec4(uSunWay, 0.0)).xyz); day.visible = true; RE_Direct(day, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
      }
    #endif
    vec3 bounce = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix);
    vec3 far = mix(uHorizon, uSky * 1.3, smoothstep(-0.1, 0.7, bounce.y)) * (open * 0.95 + 0.05) + lamp * 0.22;
    #ifdef RE_IndirectSpecular
      radiance += far;
    #endif
    // Whatever hangs above the lamp is lit from below by it.
    if (vCity.y > 60.0) {
      vec3 toMoon = uMoonAt - vCity; float gone = length(toMoon);
      #ifdef RE_Direct
        IncidentLight fromMoon; fromMoon.color = uMoonColor * smoothstep(60.0, 72.0, vCity.y) * 9.0 / (1.0 + gone * gone / 900.0); fromMoon.direction = normalize((viewMatrix * vec4(toMoon, 0.0)).xyz); fromMoon.visible = true;
        RE_Direct(fromMoon, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
      #endif
    }
    citySky = open;
    // A wet stone glints. It does not become a lamp.
    { vec3 g = reflectedLight.directSpecular; reflectedLight.directSpecular = g / (1.0 + max(g.r, max(g.g, g.b)) * 0.55); }
  }
`;

const moonlit = (() => {
  const text = T.ShaderChunk.lights_fragment_begin, at = text.indexOf('RE_Direct( directLight', text.indexOf('NUM_SPOT_LIGHTS > 0'));
  return text.slice(0, at) + `
    #if defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX == 0 && NUM_SPOT_LIGHT_SHADOWS > 0
      { vec3 c = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w, e = abs(c - 0.5); float sharp = receiveShadow ? 1.0 - smoothstep(0.46, 0.5, max(e.x, max(e.y, e.z))) : 0.0;
        vec3 s = glowSpot(vCity + normalize(vCityNormal) * 1.2); float seen = smoothstep(0.1, 0.75, texture(uAim, s).a); if (uBaked < 1.0) seen = mix(smoothstep(0.3, 0.85, max(texture(uGlow, s).a, uRim * smoothstep(52.0, 54.0, vCity.x))), seen, uBaked);
        directLight.color *= mix(mix(1.0, seen, glowInside(s)), 1.0, sharp) * blinds(vCity); }
    #endif
    ` + text.slice(at);
})();

// Teach any standard material to stand in the city's light.
export function inCity(material, { reach = '0.55', key = '', head = '', body } = {}) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before?.call(material, shader, renderer);
    Object.assign(shader.uniforms, air);
    // Outside the sharp shadow map the moon falls back to what was baked.
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', moonlit);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vCity; varying vec3 vCityNormal;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 cityPoint = vec4(transformed, 1.0);
          #ifdef USE_BATCHING
            cityPoint = batchingMatrix * cityPoint;
          #endif
          #ifdef USE_INSTANCING
            cityPoint = instanceMatrix * cityPoint;
          #endif
          vCity = (modelMatrix * cityPoint).xyz;
          #ifndef FLAT_SHADED
            vCityNormal = inverseTransformDirection(transformedNormal, viewMatrix);
          #else
            vCityNormal = vec3(0.0, 1.0, 0.0);
          #endif
        }`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      ${common}
      float citySky = 1.0;
      ${head}`)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        ${lamplight(reach)}`);
    body?.(shader);
  };
  const id = 'city:' + reach + key;
  material.customProgramCacheKey = () => id;
  return material;
}

const names = Object.values(stuff);
const L = Object.fromEntries(names.map(s => [s.name, s.layer]));

// The world material. Every vertex says which surface it is, so whole quarters share one draw.
export function cityStone(atlas, { mirror = true } = {}) {
  const material = new T.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  material.defines = { ...material.defines, CITY_STONE: 1 };
  inCity(material, { reach: '0.85', key: ':stone', body(shader) {
    Object.assign(shader.uniforms, { uColour: { value: atlas.colour }, uRelief: { value: atlas.relief } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aSurf; attribute vec4 aTint; attribute float aSway;
        uniform float uTime; uniform vec3 uWind;
        varying vec2 vLay; varying vec4 vTint; varying vec3 vSurf; flat varying float vLayer;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vLay = uv; vTint = aTint; vLayer = aSurf.x; vSurf = vec3(aSurf.y / 255.0, aSurf.z / 255.0, aSurf.w);
        if (aSway > 0.001) {
          float phase = position.x * 0.7 + position.z * 0.5;
          transformed += (uWind * (0.55 + 0.45 * sin(uTime * 1.1 + phase)) + vec3(sin(uTime * 2.7 + phase * 2.0 + position.y * 2.0), 0.0, cos(uTime * 2.3 + phase + position.y * 1.6)) * 0.13) * aSway * aSway;
        }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('float citySky = 1.0;', `float citySky = 1.0;
        uniform highp sampler2DArray uColour, uRelief;
        uniform float uAsh; uniform sampler2D uMirror; uniform float uMirrorY, uMirrorOn; uniform mat4 uMirrorM;
        varying vec2 vLay; varying vec4 vTint; varying vec3 vSurf; flat varying float vLayer;
        vec4 cityColour, cityRelief; float cityRough, cityMetal, cityWet, cityFlood = 0.0; vec3 cityGlow;
        // Leaded panes. Every quarry has its own thickness, so each one holds the light differently.
        vec3 leadedGlass(vec2 p, float style, vec3 tint, float power, out float cames) {
          vec2 q; vec2 id;
          // The perforations in the moon's reflector share its flame.
          if (style > 9.5) { cames = 0.0; return tint * power * uMoonColor.b; }
          if (style > 8.5) { cames = 0.0; vec2 m = abs(fract(p * vec2(1.0, 1.0)) - 0.5); return tint * power * (0.8 + 0.3 * cityHash(floor(p))); }
          if (style > 7.5) { cames = 0.0; return tint * power * (0.85 + 0.15 * sin(uTime * 13.0 + vCity.x * 9.0 + vCity.z * 7.0)); }
          if (style > 0.5 && style < 1.5) { q = p * vec2(4.2, 3.1); id = floor(q); }
          else { q = vec2(p.x * 3.4 + p.y * 2.4, p.x * 3.4 - p.y * 2.4); id = floor(q); }
          vec2 e = min(fract(q), 1.0 - fract(q)); float w = fwidth(q.x) + 0.02;
          cames = 1.0 - smoothstep(0.035, 0.05 + w * 0.8, min(e.x, e.y));
          float own = cityHash(id + 3.7);
          vec3 c = tint;
          if (style > 1.5 && style < 2.5) {
            float ring = abs(p.x) * 1.4 + fract(p.y * 0.36) * 1.3;
            vec3 deep = tint.b > tint.r ? vec3(0.1, 0.2, 0.75) : vec3(0.95, 0.42, 0.1);
            c = mix(tint, deep, step(0.45, cityHash(vec2(floor(ring * 2.0), id.x))));
            c = mix(c, tint.b > tint.r ? vec3(0.5, 0.2, 0.55) : vec3(0.75, 0.1, 0.06), step(0.88, own));
            c = mix(c, vec3(1.0, 0.86, 0.6), step(0.93, cityHash(id + 9.1)) * 0.8);
          }
          // The morning behind it, and the sun itself where it stands behind it.
          if (tint.b > tint.r) { vec3 way = normalize(vCity - cameraPosition); float blaze = max(dot(way, uSunWay), 0.0); c = c * uCold + paneTone(p) * uDay * dot(uDayTint, vec3(0.3, 0.5, 0.2)) * (0.7 + 1.6 * pow(blaze, 10.0) + 14.0 * pow(blaze, 260.0)); }
          return c * power * (0.5 + own * 0.8) * (0.8 + 0.35 * cityNoise(p * 7.0));
        }`)
      .replace('#include <map_fragment>', `
        int layer = int(vLayer + 0.5);
        cityColour = texture(uColour, vec3(vLay, vLayer)); cityRelief = texture(uRelief, vec3(vLay, vLayer));
        vec3 geoN = normalize(vCityNormal);
        // Plate iron is large and all alike, so rust is laid over it twice, in two sizes.
        if (layer == ${L.metal}) { vec2 q = vLay * 0.23 + 0.31; float k = smoothstep(0.3, 0.7, cityNoise(vLay * 0.61 + 5.0)); cityColour = mix(cityColour, texture(uColour, vec3(q, vLayer)), k); }
        float flatUp = smoothstep(0.55, 0.86, geoN.y);
        vec4 airHere = texture(uGlow, glowSpot(vCity + geoN * 0.85));
        float openSky = mix(1.0, airHere.a, glowInside(glowSpot(vCity)));
        // Large stains break up the repeat, streaks run down the faces.
        vec2 side = abs(geoN.x) > abs(geoN.z) ? vCity.zy : vCity.xy;
        float broad = cityNoise(vCity.xz * 0.17 + vCity.y * vec2(0.11, 0.07)) * 0.6 + cityNoise(vCity.xz * 0.61 + vCity.y * 0.33) * 0.4;
        float streak = cityNoise(vec2(side.x * 1.7, side.y * 0.12)) * (1.0 - flatUp);
        cityRough = cityColour.a; cityMetal = layer == ${L.metal} ? 0.85 : 0.0; cityWet = 0.0; cityGlow = vec3(0.0);
        vec3 stone = cityColour.rgb * vTint.rgb * vTint.rgb;
        if (layer == ${L.glass}) {
          float cames; vec3 lit = leadedGlass(vLay, vSurf.z, vTint.rgb * vTint.rgb, vTint.a * 255.0 / 32.0, cames);
          stone = mix(vec3(0.02, 0.028, 0.045), vec3(0.05), cames); cityRough = mix(0.12, 0.5, cames); cityMetal = 0.0;
          cityGlow = lit * (1.0 - cames) * 1.15 * uLamps;
          cityRelief = vec4(0.5, 0.5, 1.0, 0.5);
        } else {
          // Metal inlays can catch light even in the dark.
          if (layer == ${L.metal}) cityGlow = vTint.rgb * vTint.rgb * (vTint.a * 255.0 / 32.0);
          stone *= mix(0.68, 1.16, broad) * mix(1.0, mix(0.66, 1.0, smoothstep(0.25, 0.62, streak)), 0.8);
          stone *= mix(0.62, 1.0, cityRelief.b);
          // Ash lies on whatever faces the open sky, first in the joints.
          float bed = flatUp * (vSurf.z > 5.5 && vSurf.z < 6.5 ? 1.0 : openSky) * vSurf.x * uAsh;
          float ash = smoothstep(0.44, 0.7, bed * (0.62 + 0.75 * cityNoise(vCity.xz * 0.23 + 7.0)) + (0.5 - cityRelief.a) * 0.24 + (cityNoise(vCity.xz * 2.3) - 0.5) * 0.18);
          stone = mix(stone, vec3(0.40, 0.42, 0.47) * (0.82 + 0.3 * cityNoise(vCity.xz * 5.1)), ash * 0.86);
          cityRough = mix(cityRough, 0.94, ash);
          // Meltwater, frozen thin.
          float pool = vSurf.y * flatUp * (1.0 - ash) * smoothstep(0.5, 0.63, cityNoise(vCity.xz * 0.21 + 31.0) * 0.72 + cityNoise(vCity.xz * 0.9) * 0.2 + (0.5 - cityRelief.a) * 0.3);
          cityWet = max(pool, vSurf.y * flatUp * (1.0 - ash) * 0.16);
          if (vSurf.z > 4.5 && vSurf.z < 5.5 && flatUp > 0.5) { cityWet = 0.96; cityFlood = 1.0; }
          stone *= mix(1.0, cityFlood > 0.5 ? 0.07 : 0.5, cityWet); cityRough = mix(cityRough, 0.06, cityWet);
        }
        diffuseColor.rgb = stone;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(cityRough, 0.05, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = cityMetal;')
      .replace('#include <normal_fragment_maps>', `{
          vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); vec2 ux = dFdx(vLay), uy = dFdy(vLay);
          vec3 a = cross(py, normal), b = cross(normal, px), t = a * ux.x + b * uy.x, s = a * ux.y + b * uy.y;
          float scale = inversesqrt(max(max(dot(t, t), dot(s, s)), 1e-20));
          vec2 dent = (cityRelief.xy * 2.0 - 1.0) * (1.0 - cityWet * 0.92) * 1.15;
          normal = normalize(t * scale * dent.x + s * scale * dent.y + normal);
        }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += cityGlow;')
      .replace('#include <opaque_fragment>', `
        ${mirror ? `if (uMirrorOn > 0.5 && cityWet > 0.01 && abs(vCity.y - uMirrorY) < 0.09) {
          vec4 at = uMirrorM * vec4(vCity, 1.0); vec2 wob = (cityNoise(vCity.xz * 3.0 + uTime * 0.05) - 0.5) * vec2(0.006, 0.014) + (normal.xy - normalize(vNormal).xy) * mix(0.05, 0.02, cityFlood) + cityFlood * vec2(sin(vCity.x * 1.9 + vCity.z * 1.1 + uTime * 0.7), cos(vCity.z * 2.3 - vCity.x * 0.8 + uTime * 0.6)) * 0.0011;
          vec3 seen = texture2D(uMirror, at.xy / at.w + wob).rgb;
          float grazing = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 4.0);
          outgoingLight += seen * (mix(0.05, 0.5, cityFlood) + mix(0.85, 0.7, cityFlood) * grazing) * smoothstep(0.02, 0.55, cityWet);
        }` : ''}
        #include <opaque_fragment>`);
  } });
  return material;
}

// Fetch and pack the surfaces in the background.
export function loadAtlas(size, report = () => {}) {
  const layer = size * size * 4, colour = new Uint8Array(layer * layerCount), relief = new Uint8Array(layer * layerCount), missing = [];
  // Painted surfaces take longest, so they are handed out first.
  const queue = Object.keys(stuff).sort((a, b) => !!stuff[b].draw - !!stuff[a].draw), hands = Math.min(4, Math.max(2, (navigator.hardwareConcurrency ?? 4) - 3));
  const make = (pixels, space) => {
    const t = new T.DataArrayTexture(pixels, size, size, layerCount);
    t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.colorSpace = space; t.wrapS = t.wrapT = T.RepeatWrapping;
    t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.flipY = false; t.needsUpdate = true;
    // The card has its own copy now.
    t.onUpdate = () => { t.image.data = null; t.onUpdate = null; };
    return t;
  };
  return Promise.all(Array.from({ length: hands }, () => new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./level/atlas.worker.js', import.meta.url), { type: 'module' });
    // Pictures are fetched here and not in the workers, so that two surfaces made from one picture ask for it once.
    const next = async () => {
      const name = queue.shift(); if (!name) { worker.terminate(); return resolve(); }
      const files = {}; await Promise.all(Object.entries(stuff[name].from ?? {}).map(async ([kind, url]) => { try { files[kind] = (await download(new URL(url, import.meta.url).href)).buffer; } catch (error) { missing.push(error.message); } }));
      worker.postMessage({ size, name, files }, Object.values(files));
    };
    worker.onerror = event => reject(Error(event.message || 'atlas'));
    worker.onmessage = ({ data }) => {
      if (data.error) { worker.terminate(); return reject(Error(data.error)); }
      colour.set(data.colour, data.layer * layer); relief.set(data.relief, data.layer * layer); missing.push(...data.missing);
      report(1 / layerCount); next().catch(reject);
    };
    next().catch(reject);
  }))).then(() => {
    if (missing.length) console.warn('Floor 068: surfaces replaced by plain ones', missing);
    return { colour: make(colour, T.SRGBColorSpace), relief: make(relief, T.NoColorSpace) };
  });
}

// Wrap the mason's arrays without copying them.
export function cutStone({ pos, nor, uv, col, surf, idx }) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  const n = new T.InterleavedBuffer(nor, 4);
  g.setAttribute('normal', new T.InterleavedBufferAttribute(n, 3, 0, true)); g.setAttribute('aSway', new T.InterleavedBufferAttribute(n, 1, 3, true));
  g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('aTint', new T.BufferAttribute(col, 4, true)); g.setAttribute('aSurf', new T.BufferAttribute(surf, 4));
  g.setIndex(new T.BufferAttribute(idx, 1));
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}
