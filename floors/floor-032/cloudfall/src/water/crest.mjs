// AI 協作，原版已由層主審閱。水面與飛流交會處共用世界空間紋理，銜接反射、流速與含氣量。
export const crestShader=/* glsl */`
  uniform vec3 lip;
  vec3 crestWater(vec3 water,vec3 P){
    vec2 q=P.xz-lip.xz;
    if(abs(q.x)>46.||q.y< -44.||q.y>30.||P.y<lip.y-18.)return water;
    // 將流線彎向河道。沿程座標的導數遞減，過瀑緣時水紋自然拉長。
    float l=q.y;
    float travel=l-.017*min(l,12.)*min(l,12.)-.408*max(0.,l-12.);
    float x=q.x-.0035*min(0.,l)*min(0.,l);
    float seed=texture2D(grain,vec2(x*.024,l*.004)).r;
    float surge=travel-time*4.2;
    vec4 broad=texture2D(grain,vec2(x*.038,surge*.014)+.019*seed);
    vec4 wakes=texture2D(grain,vec2(x*.13,surge*.027)+.038*broad.rg);
    vec4 fine=texture2D(grain,vec2(x*.31,surge*.078)+.049*wakes.rg);
    float froth=.49*broad.r+.23*wakes.r+.17*wakes.g+.11*fine.g;
    float band=(seed-.5)*11.+(broad.r-.5)*6.;
    float fall=smoothstep(-13.,14.,l+band);
    float air=smoothstep(.65-.24*fall,.85-.21*fall,froth);
    float streak=smoothstep(.58,.88,wakes.g*.54+fine.g*.27+broad.r*.19);
    vec3 V=normalize(cameraPosition-P);
    float angle=pow(1.-clamp(V.y+.022*(fine.r-.5),0.,1.),3.);
    vec3 base=mix(vec3(.024,.146,.164),vec3(.125,.32,.332),broad.r);
    base+=vec3(.19,.23,.27)*angle*(1.-fall);
    base*=.81+.36*wakes.r+.12*(fine.b-.5);
    vec3 airy=mix(vec3(.43,.72,.75),vec3(1.17,1.33,1.39),wakes.r);
    vec3 tint=mix(base,airy,clamp(.065*fall+.67*air+(.07+.30*fall)*streak,0.,1.));
    float weight=smoothstep(-39.,-3.,l+band)*(1.-smoothstep(3.,20.,l+band));
    // ±1 m 內即使 seed 取極端值，也由同一紋理全覆蓋。
    weight=max(weight,1.-smoothstep(1.,6.,abs(l)))*(1.-smoothstep(38.,46.,abs(q.x)));
    return mix(water,tint,weight);
  }
`
