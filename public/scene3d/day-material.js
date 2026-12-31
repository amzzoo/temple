// 静山寺 · 昼度树高精度件的材质（#783）：活的宝树，不是金属、不是宝石雕的，和七宝行树一眼分得开。形体 day-carve.js，装起来 day-hero.js。
// 花自己带一点光（「花色遍照」，立世三），照亮枝底、树干和地上；树干深沟里有一丝丝光往上走（设计）。天、光、雾用忉利天自己的算式。不下载图片。
// 花、叶、苞是不透明的真形状，没有 discard；只有干（带着云的底子）那一件有，光那一件是半透明的一层。
import { PEEK } from './near-far.js';
import { BUMP, FRAG_HEAD, JEWEL, OUT, PLACES, TREASURE, VEINS, VERT, grow } from './tree-material.js';

// 五种花色，一种对一种换掉 trayastrimsa-scene.js 的 WAS：珊瑚、桃、淡金、玫瑰、珠粉。要像明亮的花云，不像秋天的树；远处那棵照 day-hero.js 的 FAR 一起调
export const WAS = [0xe8604c, 0xf08a5a, 0xf5b46a, 0xe2506a, 0xf7c9a0], HUES = [0xf47d78, 0xfaa794, 0xfbd08c, 0xf27a9e, 0xfde0d6];
const lin = (h) => [16, 8, 0].map((s) => { const c = (h >> s & 255) / 255; return (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4).toFixed(4); });
const BLOOM = `const vec3 GLOW=vec3(1.,.50,.36), GOLD=vec3(1.,.70,.24);
vec3 hue(float k){ int i=int(mod(k,5.)); ${HUES.map((h, i) => `${i < 4 ? `if(i==${i}) ` : ''}return vec3(${lin(h)});`).join(' ')} }
float breath(vec3 p){ return .82+.18*sin(clock*.45+p.x*.21+p.y*.3-p.z*.17); } // 光慢慢地一呼一吸
// 一瓣的颜色：v 从心到尖，u 横着；喉里深，尖上淡
vec3 petal(vec3 h,float u,float v,float fine){ vec3 c=mix(h*vec3(.78,.30,.40),h,smoothstep(.10,.48,v)); c=mix(c,mix(h,vec3(1.,.90,.86),.55),smoothstep(.60,1.,v)*.7+.2*smoothstep(.75,1.,abs(u))*smoothstep(.4,.7,v)); float w=.5+.5*cos(u*(19.-7.*v)); c*=1.-.42*smoothstep(.55,1.,abs(u))*(1.-smoothstep(.35,.85,v)); return c*(1.-.20*pow(w,3.)*fine*smoothstep(.08,.3,v)*(1.-.6*v)); }
`;
const FLOWER = `void main(){
  float id=vK.z,ao=vK.x*vK.y,u=vU.x,v=vU.y,px=max(length(dFdx(vU)),length(dFdy(vU))),fine=1.-smoothstep(.03,.16,px); vec3 V=normalize(cameraPosition-wpos),G=normalize(vN),O=normalize(vOut); if(!gl_FrontFacing) G=-G;
  vec3 h=mix(hue(vGem),hue(vGem+1.+floor(id*4.)),.22*fract(id*5.7)); h=pow(h,vec3(.70+.55*fract(id*7.3))); vec3 c; float lit=.40,heart=0.; // 一朵深一朵浅
  PART
  vec3 T=normalize(mix(G,O,.5)); float nl=dot(normalize(mix(G,O,mix(.72,.30,fine))),LAMP),shade=mix(.40,1.,ao),sun=mix(.25,1.,smoothstep(.45,.95,ao))*smoothstep(-.6,.25,dot(O,LAMP)),fr=pow(1.-max(dot(G,V),0.),4.);
  vec3 o=c*(around(T)*shade*.92+KEY*sun*(max(nl,0.)*.72)+KEY*(.30+.70*sun)*shade*(max(-nl,0.)*.55+pow(max(dot(-V,LAMP),0.),3.)*.7)); // 花瓣薄，光从背面透过来，站在底下看也亮
  o+=c*(lit*breath(wpos)*mix(1.5,.8,ao))+GOLD*heart*breath(wpos)*mix(.25,.55,fine)+heaven(vec3(0.,.6,.8))*fr*.12*shade;
  gl_FragColor=vec4(veil(o,wpos),1.);${OUT}}`;
const PART = {
  bloom: 'if(u>9.){ heart=mix(.35,1.,v); c=mix(vec3(.75,.28,.12),GOLD,v); } else if(u>7.){ c=GOLD*mix(.5,.95,v); heart=.55*v; } else { c=petal(h,u,v,fine); heart=exp(-v*7.)*.5; }',
  spray: 'c=petal(h,u,v,fine); float eye=1.-smoothstep(.13,.19+px,v),dots=smoothstep(.22,.5,max(cos(u*13.),0.)*max(1.-abs(v-.27)/.065,0.))*fine; c=mix(c,GOLD*.9,max(eye,dots*.8)); heart=eye*.7+exp(-v*7.)*.3+dots*.3;',
  bud: 'float cup=1.-smoothstep(.22,.34,v); c=mix(mix(h*vec3(.75,.42,.5),h*1.1+.06,smoothstep(.35,1.,v)),vec3(.24,.30,.09),cup); lit=.34*(1.-cup)+.06;',
  leaf: 'vec2 q=vec2(u*.55,v),vv=vein(q,px)*vec2(1.,fine); float line=max(pow(vv.x,5.),pow(vv.y,2.)*.6); c=mix(vec3(.20,.36,.13),vec3(.52,.62,.26),fract(id*3.7)*.8+.2*v); c=mix(c,h,.30*smoothstep(.45,1.,v)); c=mix(c,vec3(.86,.72,.34),line*.8); lit=.07; vec2 sl=vec2(relief(q+vec2(.01,0.),px)-relief(q-vec2(.01,0.),px),relief(q+vec2(0.,.01),px)-relief(q-vec2(0.,.01),px))*50.; G=bumped(G,sl*fine*.8);',
};
const WOOD = `float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
// 云的底子上画的花：一格一朵，歪着、叠着。回传 xy 往哪边斜、z 从心到边多远、w 哪一朵；没有花的地方 w < 0
vec4 blossoms(vec2 p){ vec2 b=floor(p-.5); vec4 best=vec4(0.,0.,1.,-1.); float top=-1.; for(int k=0;k<4;k++){ vec2 i=b+vec2(k&1,k>>1); float h=hash(i),h2=hash(i+7.7); vec2 d=p-i-.5-(vec2(h,h2)-.5)*.6; float r=length(d)/(.57+.22*h2),a=atan(d.y,d.x)+h*6.28,e=.42+.58*pow(abs(cos(a*2.5)),.45),z=h2*.6-r*.45; if(r<e&&z>top){ top=z; best=vec4(d/(length(d)+1e-4)*(.25+r),r/e,h); } } return best; }
void main(){ FADE
  { ${PEEK} }
  vec3 V=normalize(cameraPosition-wpos),N=normalize(vN),c; if(!gl_FrontFacing) N=-N; float dist=distance(cameraPosition,wpos),near=1.-smoothstep(14.,46.,dist),high=smoothstep(2.5,8.5,wpos.y);
  if(vKind.x>3.5&&vKind.x<4.5){ vec3 A=abs(N); vec2 p=(A.y>.55?wpos.xz:A.x>A.z?wpos.zy+31.:wpos.xy+57.)*1.55; vec4 f=blossoms(p); vec3 h=hue(floor(vU.x)); if(f.w<0.) discard; h=mix(h,hue(floor(vU.x)+1.+floor(f.w*4.)),.22*fract(f.w*9.1)); h=pow(h,vec3(.72+.55*fract(f.w*17.3)));
    vec3 X=normalize(cross(N,vec3(.3,.1,.9))),G=normalize(N+(X*f.x+cross(X,N)*f.y)*.55); vec3 k=petal(h,.5,f.z,0.); float eye=1.-smoothstep(.14,.22,f.z); eye*=mix(.35,1.,near); k=mix(k,GOLD*.9,eye); float ao=vK.x*mix(.72,1.,f.z),nl=dot(G,LAMP);
    c=k*(around(G)*ao*.85+KEY*(max(mix(dot(N,LAMP),nl,near),0.)*.66+max(-nl,0.)*.30)*smoothstep(-.5,.3,dot(N,LAMP))*ao)+k*.42*breath(wpos)+GOLD*eye*.18; }
  else { // 树干、枝：一股股的纹顺着长，鼓的地方磨得润，沟里暗，沟底有光往上走
    vec4 t=texture(uCarve,vec3(vU.x,vU.y*.13,0.)),s=texture(uCarve,vec3(vU.x*2.+.3,vU.y*.42,0.)),m=texture(uCarve,vec3(vU.x,vU.y*.045+.4,0.)); float fibre=.5+.5*cos(vU.x*25.133+t.b*7.+m.b*5.),lift=clamp(t.b*.45+s.b*.25+fibre*.18+.08,0.,1.),ao=vK.x;
    vec3 dx=dFdx(wpos),dy=dFdy(wpos); vec2 ux=dFdx(vU),uy=dFdy(vU),n=(t.xy+s.xy*.7-.85)*1.9+vec2(sin(vU.x*25.133+t.b*7.+m.b*5.)*.16,0.); vec3 A=dx*uy.y-dy*ux.y,B=dy*ux.x-dx*uy.x; float w=sign(ux.x*uy.y-uy.x*ux.y)*inversesqrt(max(dot(A,A),dot(B,B))+1e-20); N=normalize(N+(A*n.x+B*n.y)*w*near*.62);
    float nl=dot(N,LAMP),nv=max(dot(N,V),0.),worn=smoothstep(.42,.80,lift)*smoothstep(.4,.95,ao); vec3 k=mix(vec3(.060,.016,.012),vec3(.30,.105,.045),smoothstep(.15,.68,lift)*mix(.15,1.,ao)); k=mix(k,vec3(.58,.30,.13),worn*.55);
    float leafy=smoothstep(.40,.62,texture(uCarve,vec3(wpos.xz*.07+wpos.y*.05+clock*.002,0.)).b),sun=mix(.18+.75*leafy,.45,high); // 透过花漏下来的日光
    c=k*(around(N)*mix(.55,1.,ao)*.95+KEY*max(nl,0.)*sun)+KEY*lobe(N,normalize(LAMP+V),.42)*sun*.16*worn+mirrored(reflect(-V,N),.45)*(.03+.35*pow(1.-nv,4.))*ao;
    float below=.5-.5*N.y; c+=(k*.8+.012)*vec3(1.,.60,.50)*(high*(.22+1.05*below*below)+.14)*breath(wpos)*mix(.4,1.,ao); // 花光：越往上越亮，枝底最亮
    float d=abs(fract(vU.x+.5)-.5)+(s.b-.5)*.10,vein=soft(d,.034)*smoothstep(.30,.50,m.b)*mix(.25,1.,near),run=.30+.70*smoothstep(.2,1.,.5+.5*sin(vU.y*1.1-clock*.55+m.b*6.)); c+=vec3(1.,.55,.20)*vein*run*1.3; }
  gl_FragColor=vec4(veil(c,wpos),1.);${OUT}}`;

// 光：地上一片（只加亮，不遮）；落下来的花瓣
const GLOW_VERT = (fade) => `#define AT_VERTEX
uniform float clock; varying vec3 wpos,vN; varying vec4 vG; ${fade?.vert.head ?? ''}
void main(){ vec3 p=position; vG=vec4(uv,0.,1.); vN=vec3(0.,1.,0.);
  if(uv.x>=0.){ float id=floor(uv.x),h=fract(sin(id*12.98)*43758.5),g=fract(h*57.3),t=fract(clock*(.016+.012*g)+h*7.),a=t*(26.+20.*g)+id,b=t*17.+h*6.; vec3 q=vec3(normal.x,0.,normal.z)*(.085+.05*g); // 翻着、荡着往下
    q=vec3(q.x*cos(b),q.x*sin(b),q.z); q=vec3(q.x*cos(a)-q.z*sin(a),q.y,q.x*sin(a)+q.z*cos(a)); vN=normalize(vec3(-sin(b)*cos(a),cos(b),-sin(b)*sin(a))); p=vec3(position.x+sin(t*9.+h*6.)*1.1,mix(11.,.06,t),position.z+cos(t*7.+g*6.)*1.1)+q; vG.zw=vec2(id,smoothstep(0.,.05,t)*(1.-smoothstep(.95,1.,t))); }
  vec4 w=modelMatrix*vec4(p,1.); wpos=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;
  ${fade?.vert.body ?? ''} }`;
const GLOW_FRAG = (fade) => `precision highp sampler2DArray; varying vec3 wpos,vN; varying vec4 vG; uniform sampler2DArray uCarve; ${fade ? 'varying float vHero;' : ''}uniform float clock; ${PLACES.traya}\n${BLOOM}
void main(){ float on=${fade ? 'clamp(vHero,0.,1.)' : '1.'}; vec3 V=normalize(cameraPosition-wpos);
  if(vG.x<0.){ float a=texture(uCarve,vec3(wpos.xz*.045+clock*.0016,0.)).b,b=texture(uCarve,vec3(wpos.zx*.081-clock*.0013,0.)).b,r=vG.y; float l=(.35+1.3*smoothstep(.36,.62,a*.6+b*.4))*smoothstep(1.,.45,r); // 花光从叶缝里落下来，一片一片
    gl_FragColor=vec4(GLOW*l*.032*breath(wpos)*on,0.); }
  else { vec3 h=hue(vG.z),N=normalize(vN); if(dot(N,V)<0.) N=-N; vec3 c=petal(h,0.,.35+.6*vG.y,0.); c=c*(around(N)*.9+KEY*(abs(dot(N,LAMP))*.5))+c*.35; float k=vG.w*on; gl_FragColor=vec4(veil(c,wpos),1.); }${OUT}
  if(vG.x>=0.) gl_FragColor=vec4(gl_FragColor.rgb,1.)*(vG.w*on); }`;

export function dayMaterial(T, { part, map, uniforms = {}, fade = null }) {
  const wood = part === 'wood', mine = { ...uniforms, uCarve: { value: map }, uWood: { value: 0 }, uLeaf: { value: 7 } }; mine.peek ??= { value: new T.Vector4() }; mine.clock ??= { value: 0 }; Object.assign(mine, fade?.uniforms); const defines = fade ? { HERO: '', ...fade.defines } : {};
  if (part === 'glow') { const m = new T.ShaderMaterial({ uniforms: mine, defines, side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, vertexShader: GLOW_VERT(fade), fragmentShader: GLOW_FRAG(fade) }); m.name = 'day-glow'; return m; }
  const m = new T.ShaderMaterial({ uniforms: mine, defines, side: T.DoubleSide, vertexShader: grow(fade, VERT(fade, wood ? 'wood' : 'leaf', !wood)),
    fragmentShader: `${FRAG_HEAD(part)} uniform sampler2DArray uCarve; ${wood ? fade?.frag.head ?? '' : ''}uniform float clock;${PLACES.traya}\n${JEWEL}${TREASURE}${BUMP}${part === 'leaf' ? VEINS.leaf : ''}\n${BLOOM}${wood ? WOOD.replace('FADE', fade?.frag.body ?? '') : FLOWER.replace('PART', PART[part])}` });
  m.name = `day-${part}`; return m;
}
