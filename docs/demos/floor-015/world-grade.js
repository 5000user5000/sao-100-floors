// ai_assisted: true · human_reviewed: false
import * as THREE from 'three';

/**
 * Film grade and valley air for floor 015: a dark-fantasy look (muted stone and timber, warm key light against
 * cold shade, mist lying on the water). Everything hooks into three.js shader chunks, so every built-in material and
 * every ShaderMaterial that includes the fog/tone-mapping chunks gets the same picture at no extra draw call.
 */

// Plain objects on purpose: UniformsUtils.clone() copies them by reference, so one write reaches every material.
const fogSunDir = { x: 0, y: 1, z: 0 };
const fogSunCol = { x: 0, y: 0, z: 0 };
const fogMist = { x: 0, y: 0, z: 9 }; // density at the base, base height (m), falloff height (m)

const MOODS = {
  afternoon: { glow: [0.30, 0.205, 0.095], mist: 0.0034, height: 10 },
  dawn: { glow: [0.26, 0.15, 0.06], mist: 0.0046, height: 12 },
  dusk: { glow: [0.42, 0.17, 0.03], mist: 0.0036, height: 11 },
  warning: { glow: [0.24, 0.03, 0.03], mist: 0.0040, height: 12 }
};

const LOOK_HOOK = 'color = AgXOutsetMatrix * color;';
const LOOK = /* glsl */ `
	// contrast around mid grey
	color = clamp( color, 0.0, 1.0 );
	color = mix(
		0.42 * pow( color / 0.42, vec3( 1.075 ) ),
		1.0 - 0.58 * pow( ( 1.0 - color ) / 0.58, vec3( 1.26 ) ),
		step( 0.42, color )
	);
	// bleach: strong hues lose the most, stone and skin keep theirs; greens go towards olive
	float gradeL = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
	float gradeS = max( color.r, max( color.g, color.b ) ) - min( color.r, min( color.g, color.b ) );
	float gradeGreen = clamp( ( color.g - max( color.r, color.b ) ) * 6.0, 0.0, 1.0 );
	color = mix( vec3( gradeL ), color, mix( 1.04, 0.86, smoothstep( 0.10, 0.50, gradeS ) ) );
	color = mix( color, gradeL * vec3( 1.04, 1.02, 0.80 ), gradeGreen * 0.44 );
	// cold shade, warm light
	color *= mix( vec3( 0.89, 0.995, 1.13 ), vec3( 1.06, 1.014, 0.943 ), smoothstep( 0.25, 0.68, gradeL ) );
	${LOOK_HOOK}`;

let installed = false;

export function installFloor15Grade() {
  if (installed) return;
  installed = true;
  const chunk = THREE.ShaderChunk;
  // 塔鐘入夜時天光可能趨近零，但峽谷仍有很強的主光。為漫反射保留
  // 方向性的天光與地面反彈光下限。保留材質色、法線、金屬度與後續 AO。
  // 放在燈光計算內，讓直接輸出、電影後製與倒影使用相同的照明。
  chunk.lights_fragment_begin += /* glsl */`
#if defined( RE_IndirectDiffuse )
  vec3 fjordNormal = geometryNormal * mat3(viewMatrix);
  float skyShare = 0.5 + 0.5 * fjordNormal.y;
  vec3 bounce = mix(vec3(0.29, 0.258, 0.23), vec3(0.55, 0.69, 0.87), skyShare);
  // The key stays warm. Let scattered skylight reach up-facing stone
  // and carry a weaker warm bounce into the undersides of the eaves.
  irradiance = max(irradiance, bounce);
  // Warm bounce under eaves and a cool horizon along vertical surfaces.
  float horizon = 1.0 - abs(fjordNormal.y);
  irradiance *= mix(vec3(1.14,1.01,.91),vec3(.79,.94,1.14),skyShare);
  #if NUM_DIR_LIGHTS > 0
    float back = max(0., -dot(geometryNormal,directionalLights[0].direction));
    irradiance += vec3(.09,.16,.23)*horizon*back;
    irradiance += vec3(.20,.123,.057)*max(0.,-fjordNormal.y);
  #endif
#endif
`;
  if (chunk.tonemapping_pars_fragment.includes(LOOK_HOOK)) {
    chunk.tonemapping_pars_fragment = chunk.tonemapping_pars_fragment.replace(LOOK_HOOK, LOOK);
  }

  chunk.fog_pars_vertex = '#ifdef USE_FOG\n\tvarying float vFogDepth;\n\tvarying vec3 vFogView;\n#endif';
  chunk.fog_vertex = '#ifdef USE_FOG\n\tvFogDepth = - mvPosition.z;\n\tvFogView = mvPosition.xyz;\n#endif';
  chunk.fog_pars_fragment = /* glsl */ `
#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	varying vec3 vFogView;
	uniform vec3 fogSunDir;
	uniform vec3 fogSunCol;
	uniform vec3 fogMist;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`;
  chunk.fog_fragment = /* glsl */ `
#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	vec3 fogRay = vFogView * mat3( viewMatrix ); // row vector times view rotation = back to world space
	float fogLen = max( length( fogRay ), 0.001 );
	if ( fogMist.x > 0.0 ) {
		// Height mist integrated along the ray: thick over the water, gone at the cliff tops.
		float fogK = fogRay.y / fogMist.z;
		// Integrate from the lower endpoint to keep long downward rays finite.
		float drop = abs(fogK);
		float fogRun = drop > .001 ? (1. - exp(-drop)) / drop : 1.;
		float fogAmt = fogMist.x * min( fogLen, 900.0 ) * exp( - max( cameraPosition.y + min(0.,fogRay.y) - fogMist.y, 0.0 ) / fogMist.z ) * fogRun;
		fogFactor = 1.0 - ( 1.0 - fogFactor ) * exp( - min( fogAmt, 1.35 ) );
	}
	float fogGlow = max( dot( fogRay / fogLen, fogSunDir ), 0.0 );
	// Layer the cliffs without veiling the nearby player.
	float air = (1. - exp(-.00155 * max(0.,fogLen - 12.))) * smoothstep(12.,65.,fogLen);
	float shaft = fogGlow*fogGlow; shaft *= shaft; shaft *= shaft;
	fogFactor += (1.-fogFactor) * air * (.52+.42*shaft);
	fogGlow = .78*fogGlow*fogGlow*fogGlow + 1.32*shaft*shaft;
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor + fogSunCol * fogGlow, fogFactor );
#endif`;

  const shared = { fogSunDir: { value: fogSunDir }, fogSunCol: { value: fogSunCol }, fogMist: { value: fogMist } };
  Object.assign(THREE.UniformsLib.fog, shared);
  for (const lib of Object.values(THREE.ShaderLib)) {
    if (lib.uniforms?.fogColor) for (const k in shared) lib.uniforms[k] = { value: shared[k].value };
  }
}

export function setGradeMood(mood) {
  const m = MOODS[mood] || MOODS.afternoon;
  [fogSunCol.x, fogSunCol.y, fogSunCol.z] = m.glow;
  fogMist.x = m.mist;
  fogMist.z = m.height;
}

export function updateGrade(sunDir, waterY) {
  fogSunDir.x = sunDir.x; fogSunDir.y = sunDir.y; fogSunDir.z = sunDir.z;
  fogMist.y = waterY;
}
