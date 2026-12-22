// Small-scale detail remains in world metres, independent of the SVG raster.
// Keep the paving edge, the land mask and the building shadows in one texture.
export function districtMaterial(T, map, clock, noise, cityLight, twilight, lines) {
  const mat = new T.MeshLambertMaterial({map,alphaTest:.5})
  mat.onBeforeCompile = shader => {
    shader.uniforms.tileTime = clock
    shader.uniforms.pavingDusk = twilight
    shader.uniforms.grit = {value:noise}
    shader.uniforms.groundLines = {value:lines}
    shader.vertexShader = 'attribute float beach;varying float sand;varying vec3 groundPoint;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n groundPoint = position; sand=beach;')
    shader.fragmentShader = `
      varying float sand;
      varying vec3 groundPoint;
      uniform sampler2D grit,groundLines;
      uniform float tileTime;
      uniform float pavingDusk;
      float fleck(vec2 p) {
        vec3 q = fract(p.xyx * vec3(.1031,.103,.0973));
        q += dot(q,q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
      // Distances in metres to the road, bank and courtyard edges.
      vec3 edges(vec2 p) {
        return (texture2D(groundLines,(p+vec2(240.,220.))/480.).rgb*255.-128.)/24.;
      }
      // Coursed setts. x is the joint, y a value for each stone.
      vec2 setts(vec2 p, vec2 scale, vec2 wobble) {
        vec2 tile = p*scale + wobble;
        tile.x += .5*mod(floor(tile.y),2.);
        vec2 joint = abs(fract(tile)-.5);
        float aa = min(.095,.48*max(fwidth(tile.x),fwidth(tile.y)));
        return vec2(smoothstep(.465-aa,.492+aa,max(joint.x,joint.y)),fleck(floor(tile))-.5);
      }
    ` + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      vec2 ground = groundPoint.xz;
      vec3 dye = diffuseColor.rgb;
      vec3 grain = texture2D(grit,ground*.064).rgb-.5;
      float broad = texture2D(grit,ground*.004).r-.5;
      float nearGround = 1.-smoothstep(17.,68.,distance(groundPoint,cameraPosition));
      vec3 edge = edges(ground);
      float road = edge.r, bank = edge.g, court = edge.b;
      float seam = max(.02,.7*fwidth(road)), courtSeam = max(.02,.7*fwidth(court));
      bool meadowDye = dye.g>dye.r*1.02 && dye.g>dye.b;
      // Grass shows through at every seam, so its colour cannot come from the raster.
      if(!meadowDye && min(road,court)>-.05 && min(road,court)<.75 && sand<.2 && bank>.6)
        dye = vec3(.31,.43,.15);
      if(sand>.27+.33*grain.r) {
        vec2 tide = vec2(ground.x-.019*pow(abs(ground.y-125.),2.),ground.y);
        float ripple = sin(tide.x*17.+tide.y*1.7+grain.g*9.+broad*13.);
        float wet = 1.-smoothstep(-.83,-.23,groundPoint.y+.05*ripple);
        vec3 beachColor = mix(vec3(.99,.78,.47),vec3(.54,.315,.14),wet);
        diffuseColor.rgb = beachColor*(1.+grain.b*.2+broad*.21+nearGround*(
          ripple*.027 + .18*(texture2D(grit,ground*.36).g-.5)));
        diffuseColor.rgb *= clamp(dye.g*1.5,.46,1.);
      } else if(bank<.35 && groundPoint.y>-1.4) {
        // The bed below river.js: dark pebbles with paler gravel along the bank.
        vec3 pebble = texture2D(grit,ground*.55).rgb-.5;
        diffuseColor.rgb = mix(vec3(.10,.12,.085),vec3(.33,.28,.20),smoothstep(-1.3,.3,bank))*(1.+pebble.r*.9+grain.g*.5);
      } else if(dye.b>dye.r+.12 && dye.g>dye.r+.08) {
        // The stream above the falls has no mesh of its own.
        float flow = texture2D(grit,ground*.033+vec2(.02,-.035)*tileTime).r;
        float froth = .5+.5*sin(ground.y*5.+ground.x*1.1+tileTime*2.+flow*18.);
        diffuseColor.rgb = mix(vec3(.041,.35,.39),vec3(.17,.62,.62),flow)
          +.12*broad + .23*pow(froth,14.)*flow;
      } else if (dye.g>dye.r*1.02 && dye.g>dye.b) {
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
      if(sand<.2 && groundPoint.y>-.9) {
        vec3 pebble = texture2D(grit,ground*.55).rgb-.5;
        // A strip of washed gravel and damp soil follows the water.
        float shore = (1.-smoothstep(.5,1.5+grain.g*1.6,bank))*step(.35,bank);
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.29,.235,.155)*(1.+pebble.r*.9+grain.b*.5),shore*.9);
        // Shared courts: small warm setts inside a single row of edging stones.
        float inside = 1.-smoothstep(-courtSeam,courtSeam,court);
        if(inside>0. && road>-.2 && bank>.35) {
          vec2 sett = setts(ground.yx+grain.gr*.05,vec2(2.35,3.6),vec2(0.));
          float ao = clamp(dot(dye,vec3(.3,.6,.1))/.52,.55,1.12);
          if(meadowDye) ao = 1.;
          vec3 floorTone = mix(vec3(.50,.385,.27),vec3(.42,.335,.255),smoothstep(-.12,.16,broad+grain.r*.4));
          floorTone *= ao*(1.+.16*grain.r+nearGround*(sett.y*.24+grain.b*.2-sett.x*.34));
          float curb = smoothstep(-.3-courtSeam,-.3+courtSeam,court);
          floorTone = mix(floorTone,vec3(.61,.52,.405)*ao*(1.+.2*grain.b),curb);
          diffuseColor.rgb = mix(diffuseColor.rgb,floorTone,inside);
        }
        // A worn earth verge, then a pale kerb with a dark joint, then the road.
        float worn = 1.-smoothstep(.1,.72+grain.g*1.1+broad*.5,road);
        if(court>0.) diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.27,.225,.125)*(1.+pebble.g*.6),worn*.62*step(.35,bank));
        float lane = 1.-smoothstep(-seam,seam,road-.12);
        if(lane>0. && bank>.1) {
          float ao = clamp(dot(dye,vec3(.3,.6,.1))/.56,.5,1.1);
          vec2 slab = setts(ground+grain.rg*.034,vec2(1.29,2.1),vec2(0.));
          vec3 stone = mix(vec3(.60,.505,.385),vec3(.53,.465,.38),smoothstep(-.15,.15,broad));
          bool plaza = !meadowDye && (abs(dye.r-dye.g)>.16 || dye.b>dye.r);
          if(plaza) { stone = dye; ao = 1.; }
          // Feet polish the middle of a lane and leave its sides darker.
          stone *= .88+.14*smoothstep(-.35,-1.25,road);
          stone *= ao*(1.+.12*broad+.14*grain.r+nearGround*(slab.y*.2+grain.b*.18-slab.x*.31));
          float curb = smoothstep(-.17-seam,-.17+seam,road);
          float groove = (1.-smoothstep(.02,.05+seam,abs(road+.19)))*min(1.,.05/seam);
          vec3 curbStone = vec3(.70,.625,.50)*(1.+.16*grain.b+.12*(fleck(floor(ground*1.15))-.5));
          stone = mix(stone,curbStone,curb)*(1.-.45*groove);
          diffuseColor.rgb = mix(diffuseColor.rgb,stone,lane);
        }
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
