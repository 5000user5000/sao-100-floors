// AI 協作，原版已由層主審閱。材質以實際米數展開，陰影沿用主城光源。
import * as T from 'three'
import {noise} from '../relief/surface.mjs'
export const LIME=0,OAK=1,STONE=2,TILE=3,GLASS=4,PLANK=5,BRASS=6,PAVE=7
function signs(labels){
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=1024
  const g=canvas.getContext('2d')
  g.fillStyle='#271f1a';g.fillRect(0,0,1024,1024)
  labels.slice(0,32).forEach((name,i)=>{
    g.save();g.translate(i%4*256,Math.floor(i/4)*128)
    g.fillStyle=['#22605b','#794032','#4e423a','#33404b'][i%4]
    g.fillRect(2,2,252,124)
    g.strokeStyle='#e5b670';g.lineWidth=3
    g.beginPath();g.roundRect(9,9,238,110,20);g.stroke()
    g.lineWidth=1;g.beginPath();g.roundRect(14,14,228,100,18);g.stroke()
    g.font='bold 46px "Songti TC",serif';g.textAlign='center';g.textBaseline='middle'
    g.fillStyle='#ffe5af';g.fillText(name,128,65,205)
    g.restore()
  })
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  return tex
}
export function surfaces(ctx,labels){
  const grain=noise(ctx.rng(325050)),placards=signs(labels)
  const mat=new T.MeshStandardMaterial({side:T.DoubleSide,flatShading:true,roughness:.89,vertexColors:true})
  mat.onBeforeCompile=s=>{
    s.uniforms.grain={value:grain};s.uniforms.placards={value:placards}
    s.vertexShader='attribute vec3 finish; varying vec3 wall;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n wall=finish;')
    s.fragmentShader='varying vec3 wall; uniform sampler2D grain,placards;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float farFade=smoothstep(25.,135.,length(vViewPosition));
    float matID=floor(wall.z+.5);
    vec2 uv=wall.xy;
    vec4 rock=texture2D(grain,uv*.352), timber=texture2D(grain,uv*vec2(.097,.64));
    float fade=.64+.38*rock.r+.21*rock.g+.14*rock.a;
    float relief=.006*rock.g+.002*rock.a;
    if(matID==3.||matID==2.||matID==7.){
      bool tile=matID==3.;
      vec2 unit=tile?vec2(.258,.32):matID==7.?vec2(.59,.35):vec2(.83,.36);
      vec2 q=(uv+(rock.rg-.5)*(tile?.014:.05))/unit;
      q.x+=.5*mod(floor(q.y),2.);
      vec3 dye=texture2D(grain,(floor(q)+.5)/512.,-9.).rgb;
      vec2 f=fract(q);
      vec2 gap=(.5-abs(f-.5))*unit;
      float border=min(gap.x,gap.y);
      float seam=smoothstep(.004,.022,border-.28*max(0.,.061-gap.x-gap.y));
      float bump=tile?1.-f.y-.24*cos(f.x*6.283):.3+.7*seam;
      relief+=.026*seam+.026*bump;
      fade*=mix((.39+.61*seam)*(.64+.62*dye.b)*(.76+.42*bump),.90,farFade);
      diffuseColor.rgb*=1.+vec3(.23,-.02,-.21)*(dye.r-.5);
    }else if(matID==1.||matID==5.){
      fade*=.50+.31*timber.g+.61*timber.b;
      relief+=.008*timber.b;
      if(matID==5.){
        float seam=smoothstep(.004,.015,abs(fract(uv.y/.24+.022*timber.r+.5)-.5)*.24);
        fade*=mix(.35+.65*seam,1.,farFade);
        relief+=.018*seam;
      }
    }else if(matID==4.){
      float crossbar=min(abs(fract(uv.x*3.+.5)-.5),abs(fract(uv.y*4.+.5)-.5));
      fade*=.4+.6*smoothstep(.02,.08,crossbar);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.28,.47,.57),.18+.45*uv.y);
    }else if(matID>=8.){
      float idx=matID-8.;
      vec2 at=vec2(mod(idx,4.),7.-floor(idx/4.));
      diffuseColor.rgb=texture2D(placards,(at+uv)/vec2(4.,8.)).rgb;
    }
    diffuseColor.rgb*=fade;
    `).replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition);
    vec3 rx=cross(sy,normal),ry=cross(normal,sx);
    float det=dot(sx,rx);
    vec3 slope=sign(det)*(dFdx(relief)*rx+dFdy(relief)*ry);
    normal=normalize((abs(det)+.00000001)*normal-.47*(1.-farFade)*slope);
    `).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n if(matID==4.||matID==6.)roughnessFactor=.34;')
  }
  return {mat,dispose(){grain.dispose();placards.dispose();mat.dispose()}}
}
const colors=new Map()
const len=(a,b)=>Math.sqrt((a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2)
const unit=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)}
export function batch(){
  const pos=[],col=[],uv=[],idx=[]
  function face(a,b,c,d,color,type=LIME,w=len(a,b),h=len(a,d),shade=1,ox=0,oy=0){
    const i=pos.length/3
    if(!colors.has(color))colors.set(color,new T.Color(color).multiplyScalar(255).toArray())
    const [r,g,bv]=colors.get(color)
    pos.push(...a,...b,...c,...d)
    for(const m of [shade,shade,1,1])col.push(Math.round(m*r),Math.round(m*g),Math.round(m*bv))
    uv.push(ox,oy,type,ox+w,oy,type,ox+w,oy+h,type,ox,oy+h,type)
    idx.push(i,i+1,i+2,i,i+2,i+3)
  }
  function local(b){
    const p=(x,y,z)=>[b.x+x*b.dz+z*b.dx,b.y+y,b.z-x*b.dx+z*b.dz]
    const q=(a,b,c,d,...opts)=>face(p(...a),p(...b),p(...c),p(...d),...opts)
    function prism(A,B,color,type,caps=true){
      for(let i=0;i<4;i++){
        const j=(i+1)%4
        face(A[i],B[i],B[j],A[j],color,type)
      }
      if(caps){
        face(...A,color,type)
        face(...B,color,type)
      }
    }
    function box(x,y,z,w,h,d,color,type=OAK,caps=true){
      const ring=s=>[p(s,y-h/2,z-d/2),p(s,y-h/2,z+d/2),p(s,y+h/2,z+d/2),p(s,y+h/2,z-d/2)]
      prism(ring(x-w/2),ring(x+w/2),color,type,caps)
    }
    function beam(a,c,w,color,type=OAK,h=w,caps=false){
      const [x,y,z]=unit(c.map((v,i)=>v-a[i])),[u,,v]=Math.abs(y)>.9999?[1,0,0]:unit([z,0,-x])
      const point=(k,s,t)=>p(k[0]+s*u*w/2+t*v*y*h/2,k[1]+t*(u*z-v*x)*h/2,k[2]+s*v*w/2-t*u*y*h/2)
      const ring=k=>[point(k,-1,-1),point(k,1,-1),point(k,1,1),point(k,-1,1)]
      prism(ring(a),ring(c),color,type,caps)
    }
    return {q,p,box,beam}
  }
  function mesh(material,name){
    if(!idx.length)return
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('color',new T.Uint8BufferAttribute(col,3,true))
    g.setAttribute('finish',new T.Float32BufferAttribute(uv,3))
    g.setIndex(idx)
    g.computeBoundingSphere()
    const obj=new T.Mesh(g,material)
    obj.name=name;obj.receiveShadow=true;obj.castShadow=true
    return obj
  }
  function triangle(a,b,c,u,v,w,color,type){
    const i=pos.length/3
    if(!colors.has(color))colors.set(color,new T.Color(color).multiplyScalar(255).toArray())
    const rgb=colors.get(color)
    pos.push(...a,...b,...c);col.push(...rgb,...rgb,...rgb);uv.push(...u,type,...v,type,...w,type);idx.push(i,i+1,i+2)
  }
  return {face,local,mesh,triangle}
}
