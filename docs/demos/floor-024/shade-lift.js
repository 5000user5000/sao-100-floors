// Dark timber in the shade. The sky light alone leaves a surface about 14% of its own colour, which pale stone and plaster can bear;
// tarred wood and bark (a few percent of white to begin with) end up black and lose their boards and edges.
// Here brown paint takes more of the sky light the darker it is. Sunlight, lamp light and shadows stay as they are, and so do pale
// surfaces and cool ones (slate, shutters, window glass).
export const lift = {day:2.6,night:3.4,bark:5.5}, pale = .22;

const code = strength => `#include <lights_fragment_end>
  {
    float paint = dot(diffuseColor.rgb,vec3(.3,.59,.11));
    float brown = smoothstep(0.,.45,(diffuseColor.r-diffuseColor.b)/(diffuseColor.r+diffuseColor.b+.001));
    reflectedLight.indirectDiffuse *= 1.+brown*${strength}*(1.-smoothstep(0.,${pale.toFixed(2)},paint));
  }`;

// The same for a shader that is already being changed; `night` is the GLSL name of a 0..1 evening uniform.
export const liftShade = (shader, night) => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>',code(`mix(${lift.day.toFixed(2)},${lift.night.toFixed(2)},${night})`));
};

// For a material of its own, by day and night alike. Keeps what already hooks into its shader.
export function brightenShade(material, amount = lift.day) {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = function (shader, renderer) {
    before.call(this,shader,renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>',code(amount.toFixed(2)));
  };
  material.customProgramCacheKey = () => key()+'|shade-lift '+amount;
  return material;
}
