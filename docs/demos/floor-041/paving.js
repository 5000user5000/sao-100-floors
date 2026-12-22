// Small-scale detail remains in world metres, independent of the SVG raster.
// Keep the paving edge, the land mask and the building shadows in one texture.
export function districtMaterial(T, map, clock, noise, cityLight, twilight) {
  const mat = new T.MeshLambertMaterial({map,alphaTest:.5})
  mat.onBeforeCompile = shader => {
    shader.uniforms.tileTime = clock
    shader.uniforms.pavingDusk = twilight
    shader.uniforms.grit = {value:noise}
    shader.vertexShader = 'attribute float beach;varying float sand;varying vec3 groundPoint;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n groundPoint = position; sand=beach;')
    shader.fragmentShader = `
      varying float sand;
      varying vec3 groundPoint;
      uniform sampler2D grit;
      uniform float tileTime;
      uniform float pavingDusk;
      float fleck(vec2 p) {
        vec3 q = fract(p.xyx * vec3(.1031,.103,.0973));
        q += dot(q,q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
    ` + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      vec2 ground = groundPoint.xz;
      vec3 dye = diffuseColor.rgb;
      vec3 grain = texture2D(grit,ground*.064).rgb-.5;
      float broad = texture2D(grit,ground*.004).r-.5;
      float nearGround = 1.-smoothstep(17.,68.,distance(groundPoint,cameraPosition));
      if(sand>.27+.33*grain.r) {
        vec2 tide = vec2(ground.x-.019*pow(abs(ground.y-125.),2.),ground.y);
        float ripple = sin(tide.x*17.+tide.y*1.7+grain.g*9.+broad*13.);
        float wet = 1.-smoothstep(-.83,-.23,groundPoint.y+.05*ripple);
        vec3 beachColor = mix(vec3(.99,.78,.47),vec3(.54,.315,.14),wet);
        diffuseColor.rgb = beachColor*(1.+grain.b*.2+broad*.21+nearGround*(
          ripple*.027 + .18*(texture2D(grit,ground*.36).g-.5)));
        diffuseColor.rgb *= clamp(dye.g*1.5,.46,1.);
      } else if(dye.b>dye.r+.12 && dye.g>dye.r+.08) {
        // Inland cascades and Mirror Lake are above the open sea.
        float flow = texture2D(grit,ground*.033+vec2(.02,-.035)*tileTime).r;
        float froth = .5+.5*sin(ground.y*5.+ground.x*1.1+tileTime*2.+flow*18.);
        diffuseColor.rgb = mix(vec3(.041,.35,.39),vec3(.17,.62,.62),flow)
          +.12*broad + .23*pow(froth,14.)*flow;
      } else if (dye.g>dye.r*1.02) {
        float meadow = grain.g*.54 + broad*.61;
        diffuseColor.rgb *= vec3(.81,.88,.88)*(1.+meadow+nearGround*.5*grain.r);
        diffuseColor.rgb += vec3(.06,.031,.002)*smoothstep(.08,.32,meadow);
        float grassLight=dot(diffuseColor.rgb,vec3(.213,.715,.072));
        diffuseColor.rgb=mix(diffuseColor.rgb,.72*mix(diffuseColor.rgb,vec3(grassLight),.28),1.-pavingDusk);
      } else if (dye.r > dye.b) {
        vec2 tile = ground*vec2(1.29,2.1) + grain.rg*.034;
        tile.x += .5*mod(floor(tile.y),2.);
        vec2 joint = abs(fract(tile)-.5);
        float aa = min(.095,.48*max(fwidth(tile.x),fwidth(tile.y)));
        float grout = smoothstep(.475-aa,.492+aa,max(joint.x,joint.y));
        float variation = fleck(floor(tile))-.5;
        bool golden = dye.r>dye.g*1.19;
        vec3 limestone = golden ? vec3(.88,.92,1.04) : vec3(.89,.84,.78);
        diffuseColor.rgb = dye*limestone*(1.+.12*broad+.14*grain.r
          +nearGround*(variation*.19+grain.b*.18-grout*.29));
      }
    `)
    cityLight?.apply(shader, 'groundPoint', twilight)
  }
  return mat
}

// Share the original grid's vertex buffers, UVs and smoothed normals.
// Each tile has a tight bound for both the main camera and reflected views.
export function addTerrainTiles(T,scene,grid,material){
  const {widthSegments:width,heightSegments:height}=grid.parameters
  const indices=grid.index.array, pos=grid.attributes.position, point=new T.Vector3()
  const step=80
  for(let z=0;z<height;z+=step) for(let x=0;x<width;x+=step){
    const w=Math.min(width-x,step), h=Math.min(height-z,step)
    const tile=new T.BufferGeometry()
    for(const [name,attr] of Object.entries(grid.attributes)) tile.setAttribute(name,attr)
    const local=new indices.constructor(6*w*h)
    const box=new T.Box3()
    for(let row=0;row<=h;row++){
      if(row<h){
        const start=((z+row)*width+x)*6
        local.set(indices.subarray(start,start+6*w),row*6*w)
      }
      const first=(z+row)*(width+1)+x
      for(let i=first;i<=first+w;i++) box.expandByPoint(point.fromBufferAttribute(pos,i))
    }
    tile.setIndex(new T.BufferAttribute(local,1))
    tile.boundingBox=box
    tile.boundingSphere=box.getBoundingSphere(new T.Sphere())
    const mesh=new T.Mesh(tile,material)
    mesh.receiveShadow=true
    scene.add(mesh)
  }
}
