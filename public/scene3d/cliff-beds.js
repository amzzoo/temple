// 只处理外崖。p.x 是沿崖距离，p.y 是高度。层间距离与侵蚀深度是视觉设计。
export const CLIFF_BEDS = `
float bedShadow = 0.;
float bedHeight = 0.;
void rockBeds(vec2 p, float bed, float exposed, bool lava){
  // 同一片岩面起伏产生凹处遮光和凸缘受光。横向连续，局部破碎，不按固定间距分层。
  float footprint=max(fwidth(p.x),fwidth(p.y));
  float detail=1.-smoothstep(.24,1.0,footprint);
  float erosion=ns(p*vec2(.24,.21)+13.);
  float h=p.y+1.85*(ns(vec2(p.x*.031,5.))-.5)+.55*(erosion-.5);
  float flow=ns(vec2(p.x*.037,h*(lava?.23:.48))+11.);
  float grains=ns(vec2(p.x*.64,h*.85)+29.);
  float level=mix(flow,bed,.18)+.21*(erosion-.5)+.12*(grains-.5)*detail;
  float recess=1.-smoothstep(.18,.53,level);
  float face=smoothstep(.3,.74,level);
  float broken=smoothstep(.26,.71,erosion*.64+.36*grains);
  float joint=0.;
  if(lava){
    // 玄武岩较厚的熔岩流与局部的竖向节理。避开已有的湿痕和绿植。
    float split=ns(vec2(p.x*.31+erosion*.18,p.y*.047));
    joint=(1.-smoothstep(.018,.1,abs(split-.47)))*broken*detail;
  }
  bedHeight=exposed*detail*((face-.45)*(lava?.65:.29)-.31*joint);
  bedShadow=exposed*clamp(.18+.68*recess*(.44+.56*broken)+.52*joint-.19*face,0.,.95);
}
`;

// 用屏幕空间导数将同一个高度场投影到曲折崖面，不增加顶点或切线贴图。
export const BED_NORMAL = `
  vec3 dxBed=dFdx(-vViewPosition),dyBed=dFdy(-vViewPosition);
  vec3 rxBed=cross(dyBed,normal),ryBed=cross(normal,dxBed);
  float detBed=dot(dxBed,rxBed);
  vec3 slopeBed=(dFdx(bedHeight)*rxBed+dFdy(bedHeight)*ryBed)*sign(detBed);
  normal=normalize(normal-slopeBed/max(abs(detBed),1.e-7));
`;

export const BED_LIGHT = `
  reflectedLight.indirectDiffuse *= 1.-.82*bedShadow;
  reflectedLight.directDiffuse *= 1.-.61*bedShadow;
`;
