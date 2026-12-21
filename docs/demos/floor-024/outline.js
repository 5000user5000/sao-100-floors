import * as T from 'three';

export function createOutline(targets) {
  const size = {value:new T.Vector2()};
  const material = new T.MeshNormalMaterial({side:T.BackSide,transparent:true,depthWrite:false});
  material.onBeforeCompile = shader => {
    shader.uniforms.outlineStep = size;
    shader.fragmentShader = shader.fragmentShader.replace(/}\s*$/, 'gl_FragColor=vec4(1.,.77,.49,opacity); }');
    shader.vertexShader = 'uniform vec2 outlineStep;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vec4 tip=projectionMatrix*vec4(mvPosition.xyz-normalize(transformedNormal),1.);
      vec2 axis=(tip.xy*gl_Position.w-gl_Position.xy*tip.w)/outlineStep;
      gl_Position.xy+=axis/max(length(axis),.00001)*outlineStep*gl_Position.w;`);
  };
  const groups = {};
  for (const [id, roots] of Object.entries(targets)) {
    const meshes = [];
    for (const root of roots) root.traverse(o => { if (o.isMesh) meshes.push(o); });
    groups[id] = meshes.slice(0,4).map(source => {
      const hull = source.clone(false);
      hull.material = material;
      hull.morphTargetInfluences = source.morphTargetInfluences;
      hull.castShadow = hull.receiveShadow = hull.visible = false;
      hull.matrixAutoUpdate = false;
      hull.matrix.identity();
      source.add(hull);
      return hull;
    });
  }
  let current, alpha = 0;
  return {
    update(id,dt,paused) {
      if (!alpha) current = id;
      alpha = paused ? 0 : T.MathUtils.clamp(alpha+(id && current===id ? 1 : -1)*dt*7,0,1);
      material.opacity = alpha;
      size.value.set(4/innerWidth,4/innerHeight);
      for (const key in groups) for (const hull of groups[key]) hull.visible = alpha>0 && key===current;
    },
    dispose() {
      for (const hulls of Object.values(groups)) for (const hull of hulls) hull.removeFromParent();
      material.dispose();
    }
  };
}
