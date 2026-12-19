// Posts, ropes, lamps and reed that come between the camera and the hero dissolve into a fine screen pattern. The pixels
// are left out, not blended: no second draw and no sorting. Shadows use another material and stay whole.
import * as T from 'three';

const hero = {value:new T.Vector3(0,-1000,0)};

export const lookAtHero = ({x,y,z}) => hero.value.set(x,y+1,z);

const place = `
  #include <fog_vertex>
  vec4 sightAt = vec4(transformed,1.);
  #ifdef USE_BATCHING
    sightAt = batchingMatrix*sightAt;
  #endif
  #ifdef USE_INSTANCING
    sightAt = instanceMatrix*sightAt;
  #endif
  vSight = (modelMatrix*sightAt).xyz;`;

// Gone within a metre of the camera, whole from 1.7 m on. Around the line to the hero the free tube widens to his size.
const dissolve = `
  #include <clipping_planes_fragment>
  if (vThin > .5) {
    vec3 way = sightHero-cameraPosition, off = vSight-cameraPosition;
    float along = dot(off,way)/dot(way,way);
    vec3 beside = off-way*along;
    beside.y *= .6;
    float tube = .3+.45*along, kept = smoothstep(1.,1.7,length(off));
    if (along > 0. && along < .93) kept = min(kept,smoothstep(tube*.75,tube*1.25,length(beside)));
    if (kept < fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))+.004) discard;
  }`;

// With `marked`, only the parts whose attribute `thin` is set dissolve.
export function seeThrough(material, marked = false) {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader,renderer) => {
    before.call(material,shader,renderer);
    shader.uniforms.sightHero = hero;
    shader.vertexShader = `${marked ? 'attribute float thin;\n' : ''}varying vec3 vSight; varying float vThin;\n`
      +shader.vertexShader.replace('#include <fog_vertex>',`${place}\nvThin = ${marked ? 'thin' : '1.'};`);
    shader.fragmentShader = 'uniform vec3 sightHero; varying vec3 vSight; varying float vThin;\n'
      +shader.fragmentShader.replace('#include <clipping_planes_fragment>',dissolve);
  };
  material.customProgramCacheKey = () => `see-through ${marked} ${key}`;
  return material;
}

// For batches, where every part needs the same attributes.
export function markThin(geometry, thin) {
  geometry.setAttribute('thin',new T.BufferAttribute(new Uint8Array(geometry.attributes.position.count).fill(Number(thin)),1));
}
