// 静山寺 · 化乐天落花树的材质（#783 第 20 件）：白玉的干，一条金藤；花瓣薄，透光，自己带一点光。形体 nirmana-carve.js，装起来 nirmana-hero.js。
// 几棵树一次画：每一朵花都带着它那棵树的原点和花色（aTree）。镜地里的倒影：FLIP，同一个位置翻到地底下画。
import { PEEK } from './near-far.js';
import { AIRS, SOFT } from './lotus-material.js';
import { BUMP, JEWEL, OUT, TREASURE } from './tree-material.js';

// 五种花色 [心, 瓣, 尖]，一种对一种接 nirmanarati-scene.js 的 LEAVES：珠白、粉、淡金、水色、桃
export const HUES = [[0xf6c8b0, 0xfffaf4, 0xffffff], [0xf0a4b0, 0xfadfdc, 0xfff6f2], [0xf2bc70, 0xfbecc8, 0xfffcee], [0x9cccdc, 0xe0f0f4, 0xffffff], [0xf4b090, 0xfce4d4, 0xfff8f0]];
const lin = (h) => [16, 8, 0].map((s) => { const c = (h >> s & 255) / 255; return +(c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4).toFixed(4); });
export const VERT = (fade, part) => { const wood = part === 'wood', at = fade?.vert.body.replace('(modelMatrix*instanceMatrix[3]).xyz', 'aTree.xyz') ?? ''; return `#define AT_VERTEX
attribute vec4 aKind,aTree; ${wood ? '' : 'attribute vec4 aMark;'} uniform vec4 peek; uniform float clock; ${fade?.vert.head ?? ''}
varying vec3 wpos,vN,vOut; varying vec2 vU; varying vec4 vK; flat varying vec2 vT;
void main(){ vec3 p=position,n=normal,root=instanceMatrix[3].xyz; float id=${wood ? '0.' : 'fract(sin(dot(root,vec3(12.9,78.2,37.7)))*43758.5)'},keep=1.; vec4 low=vec4(0.);
  ${wood ? '' : `if(peek.w>.5){ vec3 ab=peek.xyz-cameraPosition,ap=root-cameraPosition; float s=dot(ap,ab)/dot(ab,ab); if(s>.0&&s<.9) keep=smoothstep(1.,1.7+id*.5,length(ap-ab*s)); }
  ${fade ? `{ ${at.replace('if(vHero<=0.) gl_Position', 'if(false) gl_Position').replace('if(vHero>=1.) gl_Position', 'if(false) gl_Position')} } keep*=smoothstep(id*.8,id*.8+.2,vHero);` : ''}`}
  vec4 w=instanceMatrix*vec4(p*keep,1.); mat3 M=mat3(instanceMatrix); vN=M*n; float s=length(M[1]);
  ${part === 'string' ? 'float t=clock*.8+root.x*.4+root.z*.3+id*2.,q=p.y*p.y*s; w.xz+=vec2(sin(t)+.4*sin(t*2.3+id*6.-p.y*2.),cos(t*.8+id*4.))*.085*q;' : wood ? '' : 'float t=clock*1.1+root.x*.5+root.z*.4+id*3.; w.xyz+=M*vec3(sin(t)*.07,0.,cos(t*.8)*.06)*p.y;'}
  vOut=${wood ? 'vec3(0.,1.,0.)' : 'normalize(aMark.xyz)'}; vU=uv; vK=vec4(aKind.z/255.,${wood ? '1.' : 'aMark.w'},id,s); vT=vec2(aKind.x,aTree.w); wpos=w.xyz;
  #ifdef FLIP
    w.y=-w.y;
  #endif
  gl_Position=projectionMatrix*viewMatrix*w;
  ${wood ? at : 'if(keep<=0.) gl_Position=vec4(2.,2.,2.,1.);'} }`; };

const HUE = `struct Hue { vec3 heart,body,tip; }; Hue hue(float k){ int i=int(k+.5); ${HUES.map((q, i) => `${i < 4 ? `if(i==${i}) ` : ''}return Hue(${q.map((h) => `vec3(${lin(h).join()})`).join()});`).join(' ')} }
vec3 petal(Hue q,float u,float v,float fine){ vec3 c=mix(q.heart*.95,q.body,smoothstep(.10,.50,v)); c=mix(c,q.tip,smoothstep(.6,1.,v)*.7); float w=.5+.5*cos(u*15.); return c*(1.-.14*w*w*w*fine*smoothstep(.1,.3,v)*(1.-v)); }
float glint(float d,float w){ float f=fwidth(d)+1e-4; return (1.-smoothstep(w,w+f*1.5,abs(d)))*min(1.,w*3./f); }
`;
const BLOOM = `void main(){ vec3 V=normalize(cameraPosition-wpos),G=normalize(vN),O=normalize(vOut); if(!gl_FrontFacing) G=-G;
  #ifdef FLIP
    if(wpos.y<-.02) discard; G=dot(normalize(vN),V)<0.?-normalize(vN):normalize(vN);
  #endif
  float u=vU.x,v=vU.y,id=vK.z,ao=vK.x*vK.y,px=max(length(dFdx(vU)),length(dFdy(vU))),fine=1.-smoothstep(.03,.16,px); Hue q=hue(vT.y); vec3 c,N=normalize(mix(G,O,.42)); float lit=.27;
  PART
  gl_FragColor=vec4(veil(thin(c,N,V,mix(.62,1.,ao),.45*(1.-v)+.1,lit,.18),wpos),1.);${OUT}}`;
const PART = {
  bloom: 'if(u>7.){ c=mix(vec3(.85,.42,.08),vec3(1.,.74,.24),v); lit=.45; } else c=petal(q,u,v,fine); c*=mix(.93,1.,fract(id*7.3));',
  string: 'c=u>9.?vec3(.40,.50,.24):petal(q,u,v,fine); c*=mix(.94,1.,fract(id*7.3));',
  leaf: 'float mid=glint(u,.05),rib=glint(fract(v*6.-abs(u)*1.6)-.5,.05)*fine; c=mix(vec3(.24,.40,.24),vec3(.46,.58,.34),fract(id*3.7)); c=mix(c,vec3(.93,.72,.32),max(mid,rib*.5)*.8); c=mix(c,q.body,.22*v); lit=.05;',
};
// 干、藤、花团的底子
const WOOD = `
vec4 blossoms(vec2 p){ vec2 b=floor(p-.5); vec4 best=vec4(0.,0.,1.,-1.); float top=-1.; for(int k=0;k<4;k++){ vec2 i=b+vec2(k&1,k>>1); float h=cell(i),h2=cell(i+7.7); vec2 d=p-i-.5-(vec2(h,h2)-.5)*.6; float r=length(d)/(.58+.22*h2),a=atan(d.y,d.x)+h*6.28,e=.42+.58*pow(abs(cos(a*2.5)),.45),z=h2*.6-r*.45; if(r<e&&z>top){ top=z; best=vec4(d/(length(d)+1e-4)*(.25+r),r/e,h); } } return best; }
void main(){ FADE
  #ifdef FLIP
    if(wpos.y<-.02) discard;
  #else
    { ${PEEK} } if(wpos.y<-.01) discard; // 埋在地里的一截不画，那里是倒影
  #endif
  vec3 V=normalize(cameraPosition-wpos),N=normalize(vN),o; bool f=gl_FrontFacing;
  #ifdef FLIP
    f=!f;
  #endif
  if(!f) N=-N; float ao=vK.x,dist=distance(cameraPosition,wpos),near=1.-smoothstep(16.,48.,dist); Hue q=hue(vT.y);
  if(vT.x>3.5&&vT.x<4.5){ vec3 A=abs(N); vec2 p=(A.y>.55?wpos.xz:A.x>A.z?wpos.zy+31.:wpos.xy+57.)*1.25; vec4 b=blossoms(p); if(b.w<0.) discard; vec3 X=normalize(cross(N,vec3(.3,.1,.9))),G=normalize(N+(X*b.x+cross(X,N)*b.y)*.5); vec3 c=petal(q,.5,b.z,0.); float eye=(1.-smoothstep(.13,.22,b.z))*mix(.4,1.,near); c=mix(c,vec3(1.,.70,.24),eye*.8)*mix(.9,1.,fract(b.w*9.)); o=thin(c,G,V,mix(.6,1.,ao)*mix(.78,1.,b.z),.3,.26,.1); }
  else if(vT.x>6.5) o=metalLight(vec3(.93,.60,.225),N,V,.24,ao,1.)+vec3(.93,.60,.225)*.07;
  else { // 白玉：里面透一点光，淡淡的云纹、几丝金脉；湿润的亮光
    float a=vU.x*6.2832,y=vU.y,m=sin(a*2.+y*1.3+1.4*sin(y*.9+a))+.6*sin(a*5.-y*2.7+1.7*sin(a*3.+y*.6)),far=mix(.25,1.,near),nv=max(dot(N,V),0.); vec3 c=mix(vec3(.80,.74,.68),vec3(.95,.92,.87),smoothstep(-1.2,1.2,m)); c=mix(c,vec3(.62,.72,.66),smoothstep(.7,1.5,m)*.35); c*=.93+.07*cos(vec3(0.,2.1,4.2)+nv*4.+y*.4);
    float rough=.10,hi=smoothstep(4.,9.,wpos.y); o=thin(c,N,V,mix(.42,1.,ao),.35,.05,.35); o+=heaven(normalize(vec3(reflect(-V,N).x,abs(reflect(-V,N).y)+.02,reflect(-V,N).z)))*(.05+.45*pow(1.-nv,4.))*ao+KEY*lobe(N,normalize(LAMP+V),rough+.1)*.22*ao; o+=c*q.body*hi*.16*breath(wpos);
    float w=m-.15+.35*sin(y*3.1+a*2.); vec3 g=metalLight(vec3(.93,.60,.225),N,V,.26,1.,1.); o=mix(o,g,glint(w,.035)*far*.8); }
  gl_FragColor=vec4(veil(o,wpos),1.);${OUT}}`;

export function blossomMaterial(Tn, { part, place = 'nirmana', air, uniforms = {}, fade = null, flip = false }) {
  const mine = { ...uniforms }; mine.peek ??= { value: new Tn.Vector4(0, 0, 0, 0) }; mine.clock ??= { value: 0 }; Object.assign(mine, fade?.uniforms); const wood = part === 'wood';
  const m = new Tn.ShaderMaterial({ uniforms: mine, side: Tn.DoubleSide, defines: { ...(flip && { FLIP: '' }), ...(fade && { HERO: '', ...fade.defines }) }, vertexShader: VERT(fade, part),
    fragmentShader: `#ifdef FLIP\n#define EYE vec3(cameraPosition.x,-cameraPosition.y,cameraPosition.z)\n#else\n#define EYE cameraPosition\n#endif\nvarying vec3 wpos,vN,vOut; varying vec2 vU; varying vec4 vK; flat varying vec2 vT; uniform vec4 peek; ${wood ? fade?.frag.head ?? '' : ''}uniform float clock;` + `${AIRS[place](air)}\n${JEWEL}${TREASURE}${BUMP}${SOFT}${HUE}${wood ? WOOD.replace('FADE', fade?.frag.body ?? '') : BLOOM.replace('PART', PART[part])}`.replaceAll('cameraPosition', 'EYE') });
  m.name = `blossom-${part}${flip ? '-under' : ''}`; return m;
}
