// Work in metres on each face so a rotated brace
// carries its grain along the timber and a wide shop doesn't stretch the tiles.
export function ridgeMaterial(T,noiseTex){
  const mat=new T.MeshLambertMaterial();
  mat.customProgramCacheKey=()=> '049-ridge-joinery-v1';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.uNoise={value:noiseTex};
    const vars='varying vec4 vFace; varying vec3 vPart;\n';
    shader.vertexShader=vars+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      #ifdef USE_INSTANCING
      vec3 dim=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vec3 n=abs(normal);
      vec2 extent=n.x>.5?dim.zy:(n.y>.5?dim.xz:dim.xy);
      vec2 st=n.x>.5?position.zy:(n.y>.5?position.xz:position.xy);
      float type=0.;
      if(min(dim.x,dim.z)>4. && dim.y>3.) type=1.; // lime render
      else if(min(dim.x,dim.z)>2. && dim.y<.4 && n.y>.5) type=2.;
      else if(min(dim.x,dim.z)>3. && dim.y<1.) type=3.;
      else if(instanceColor.r>instanceColor.g*1.38 && instanceColor.r<.55) type=4.;
      bool swapAxes=type==2.?abs(instanceMatrix[0].y)>.01:type==4. && extent.y>extent.x;
      if(swapAxes){extent=extent.yx;st=st.yx;}
      vFace=vec4(st*extent,extent);
      vPart=vec3(type,fract(instanceMatrix[3].x*.371+instanceMatrix[3].y*.77),
        swapAxes?instanceMatrix[0].y:instanceMatrix[2].y);
      #else
      // The upper faces of the folded roof strips have their own slope.
      vec3 n=abs(normal);
      bool roof=n.y>.55 && n.y<.999;
      bool board=n.z>.99 && color.r>color.g*1.5 && color.r<.46 && color.g>color.b*1.3;
      vec2 st=roof?(n.z>n.x?position.xz:position.zx):
        (n.x>n.z?position.zy:position.xy);
      vFace=vec4(board?st.yx:st,6000.,6000.);
      vPart=vec3(roof?2.:(board?4.:0.),0.,1.);
      #endif
    `);
    shader.fragmentShader=vars+'uniform sampler2D uNoise;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=vFace.xy, edge=vFace.zw*.5-abs(p);
      float border=min(edge.x,edge.y);
      float px=max(length(fwidth(p)),.001);
      float closeUp=1.-smoothstep(.055,.20,px);
      vec2 uv=p+vPart.y*19.;
      vec3 pat=texture2D(uNoise,uv*.51).rgb-.5;
      float grit=texture2D(uNoise,uv*3.5).r-.5;
      float shade=1.+grit*.38;
      if(vPart.x<.5){
        shade+=pat.r*.26;
      }else if(vPart.x<1.5){
        float foot=p.y+vFace.w*.5;
        float top=vFace.w-foot;
        float corners=smoothstep(.05,.72,edge.x);
        float wash=smoothstep(.25,2.1,foot+.55*pat.g);
        shade=(.66+.34*corners)*(.6+.4*wash)*(.52+.48*smoothstep(.1,1.18,top));
        shade*=1.19+pat.r*.54+grit*.62+pat.g*.28;
        diffuseColor.rgb*=vec3(1.06,1.,.92);
      }else if(vPart.x<3.5){
        bool tile=vPart.x<2.5;
        vec2 q=(p+vFace.zw*.5)/(tile?vec2(.345,.37):vec2(.83,.32));
        #ifndef USE_INSTANCING
        q=vec2(p.x/.345,.5);
        #endif
        if(tile && vPart.z<0.) q.y=(vFace.w*.5-p.y)/.37;
        q.x+=.5*mod(floor(q.y),2.);
        vec2 f=fract(q);
        float tint=texture2D(uNoise,floor(q)*.093+vPart.y).b;
        float seam=min(min(f.x,1.-f.x),min(f.y,1.-f.y));
        float grout=smoothstep(.012,.068,seam);
        float lip=smoothstep(.0,.12,f.y)*(1.-smoothstep(.12,.22,f.y));
        float relief=tile?.78+.26*sin(f.x*3.14159)+.18*f.y:1.;
        shade=mix(1.,(.56+.44*grout)*relief+.28*lip+.57*(tint-.5),closeUp)+pat.b*.35;
      }else{
        vec2 grain=vec2(uv.x*.085,uv.y*1.65+pat.g*.08);
        float fibre=texture2D(uNoise,grain).b-.5;
        float rings=sin(uv.y*154.+fibre*9.+pat.r*5.);
        shade=1.09+fibre*1.4+pat.r*.62+closeUp*(.19*rings+.35*grit);
        shade+=.42*(1.-smoothstep(.002,.019+px*.35,border))*closeUp;
      }
      diffuseColor.rgb*=max(.24,shade);
    `);
  };
  return mat;
}

// Keep the original time-of-day brightness and batching. Tall, thin glass
// boxes get warm interior falloff and a cool diagonal reflection.
export function windowLight(T){
  const mat=new T.MeshBasicMaterial();
  mat.customProgramCacheKey=()=> '049-hollow-glass-v1';
  mat.onBeforeCompile=shader=>{
    const vars='varying vec3 vGlass;\n';
    shader.vertexShader=vars+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vGlass=vec3(0.);
      #ifdef USE_INSTANCING
        float w=length(instanceMatrix[0].xyz), h=length(instanceMatrix[1].xyz), d=length(instanceMatrix[2].xyz);
        if(h>1. && min(w,d)<.10 && max(w,d)>1.){
          vGlass=vec3(w>d?position.x:position.z,position.y,1.+fract(instanceMatrix[3].x*.43));
        }
      #endif
    `);
    shader.fragmentShader=vars+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      if(vGlass.z>.5){
        vec2 p=vGlass.xy;
        float edge=1.-smoothstep(.33,.51,max(abs(p.x),abs(p.y)));
        float light=1.-smoothstep(.02,.72,length(p+vec2(.16*sin(vGlass.z*8.),.19)));
        float gleam=1.-smoothstep(.012,.085,abs(p.y-.56*p.x-.26));
        diffuseColor.rgb*=mix(vec3(.65,.43,.33),vec3(2.2,1.53,.79),light)*(.55+.45*edge);
        diffuseColor.rgb+=vec3(.14,.16,.2)*gleam*edge;
      }
    `);
  };
  return mat;
}
