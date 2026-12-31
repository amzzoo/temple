// 静山寺 · 七宝行树高精度件的材质（#783）：根、枝是一种宝，叶、花、果是另一种，照经文的配对染。形体 tree-carve.js，装起来 tree-hero.js。
// 花纹、金的算法借 carve-kit.js 的 maps、carve-material.js 的 SKIN；天、光、远近的淡用所在那个景自己的算式（PLACES）。不下载图片。
// 叶最费时间：全是不透明的真形状，不剪、不丢（没有 discard）。挡住人的、还没换好的叶，在顶点里整片收掉；只有干和枝带网点。
import { SKIN } from './carve-material.js';
import { PEEK } from './near-far.js';
import { SKY, HAZE } from './traya-look.js';
import { AIR as TUSHITA } from './tushita-light.js';
import { AIR as SUMERU, SUN } from './sumeru-look.js';
import { LEAF, WIDE } from './tree-carve.js';

const f3 = (v) => (+v).toFixed(4), v3 = (a) => `vec3(${a.map(f3).join()})`;
// 每个景：heaven 天色、LAMP 光从哪边来、around 四面的光、veil 远近的淡；KEY 主光多亮，EARTH 地上映上来的颜色
export const PLACES = {
  traya: `${SKY}\nconst vec3 LAMP=vec3(-.6145,.6145,.4955); const vec3 KEY=vec3(1.04,.87,.62), EARTH=vec3(.46,.30,.13);
vec3 around(vec3 n){ return mix(vec3(.52,.36,.20),vec3(.50,.58,.70),n.y*.5+.5); }
vec3 veil(vec3 c,vec3 wpos){ vec4 q=vec4(c,1.); ${HAZE.replaceAll('gl_FragColor', 'q')} return q.rgb; }`,
  tushita: `${TUSHITA}\nconst vec3 KEY=vec3(.80,.72,.60), EARTH=vec3(.52,.50,.44);`,
  sumeru: `${SUMERU}\nconst vec3 LAMP=${v3(SUN.toArray())}, KEY=vec3(1.10,.78,.48), EARTH=vec3(.36,.26,.15);
vec3 heaven(vec3 d){ return skyColor(d); } vec3 around(vec3 n){ return mix(vec3(.30,.21,.14),vec3(.40,.50,.68),n.y*.5+.5); } vec3 veil(vec3 c,vec3 p){ return airy(c,p); }`,
};

// 七宝：0 金 1 银 2 水精 3 琉璃 4 赤珠 5 马瑙 6 车𤦲。clear：透多少；color2：里面、凹处的颜色
const TREASURE = `
struct Gem { vec3 c,deep; float metal,clear,rough; };
Gem treasure(int i){
  if(i==0) return Gem(vec3(.93,.60,.225),vec3(.30,.13,.025),1.,0.,.27);
  if(i==1) return Gem(vec3(.83,.86,.90),vec3(.20,.23,.28),1.,0.,.24);
  if(i==2) return Gem(vec3(.66,.88,.94),vec3(.28,.56,.70),0.,1.,.06);
  if(i==3) return Gem(vec3(.10,.33,.80),vec3(.012,.055,.30),0.,.8,.07);
  if(i==4) return Gem(vec3(.86,.10,.085),vec3(.25,.008,.018),0.,.75,.07);
  if(i==5) return Gem(vec3(.80,.40,.19),vec3(.30,.075,.03),0.,.30,.13);
  return Gem(vec3(.93,.88,.82),vec3(.62,.50,.44),0.,.18,.17);
}
vec3 stripes(int i,vec3 c,vec3 deep,vec3 p,float n,float nv){ // 马瑙一圈一圈的纹；车𤦲的虹光
  if(i==5){ float b=sin((p.y*2.2+n*5.5+dot(p.xz,vec2(.9,.6)))*5.); return mix(mix(deep,c,.5+.5*b),vec3(.93,.80,.66),smoothstep(.82,.97,b)*.7); }
  if(i==6) return c*(.90+.12*cos(nv*6.+n*5.+vec3(0.,2.1,4.2)));
  return c; }
vec3 mirrored(vec3 R,float rough){ float w=.05+rough*.6,h=R.y; vec3 s=heaven(normalize(vec3(R.x,max(h,.03),R.z))); float row=exp(-pow((h-.06)/(.09+rough*.25),2.)); return mix(EARTH,s,smoothstep(-w,w,h))*(1.-.62*row*(1.-rough)); } // 金银要映得出一圈暗的，才像金银
vec3 metalLight(vec3 c,vec3 N,vec3 V,float rough,float ao,float sun){ vec3 R=reflect(-V,N),e=mirrored(R,rough); float nv=max(dot(N,V),0.),fr=pow(1.-nv,5.),nl=max(dot(N,LAMP),0.),k=lobe(N,normalize(LAMP+V),rough);
  e=mix(e,vec3(dot(e,vec3(.35,.45,.2))),.62); return c*(e*1.12*ao+around(N)*.24*ao+KEY*sun*(nl*.24+k*.62*step(0.,dot(N,LAMP))))+fr*.3*e*ao; }
`;

const VERT = (fade, part, sway) => `#define AT_VERTEX
varying vec3 wpos,vN; varying vec2 vU; varying vec4 vK; ${part === 'wood' ? 'flat varying vec2 vKind;' : 'varying vec3 vOut; flat varying float vGem; attribute vec4 aMark; attribute float aKin; uniform float uLeaf;'}
attribute vec4 aKind; uniform vec4 peek; uniform float clock; ${fade?.vert.head ?? ''}
void main(){ vec3 p=position,n=normal; vU=uv;
${part === 'wood' ? `  vec4 w=modelMatrix*vec4(p,1.); vN=mat3(modelMatrix)*n; vKind=aKind.xy; vK=vec4(aKind.z/255.,aKind.w/255.,0.,length(modelMatrix[1].xyz));` : `
  vec4 root=modelMatrix*instanceMatrix[3]; float id=fract(sin(dot(instanceMatrix[3].xyz,vec3(12.9,78.2,37.7)))*43758.5), keep=1.;
  ${sway ? `float t=clock*1.3+root.x*.5+root.z*.4+id*3.; { float a=sin(t)*.07+sin(t*2.3+id*6.)*.03,b=cos(t*.8+id*4.)*.05; p.xz+=vec2(b,a)*p.y; n.xz-=vec2(b,a)*.5; }` : ''}
  if(peek.w>.5){ vec3 ab=peek.xyz-cameraPosition,ap=root.xyz-cameraPosition; float s=dot(ap,ab)/dot(ab,ab); if(s>.0&&s<.9) keep=smoothstep(1.,1.7+id*.5,length(ap-ab*s)); }
  GROW
  vec4 w=modelMatrix*(instanceMatrix*vec4(p*keep,1.)); vN=mat3(modelMatrix)*(mat3(instanceMatrix)*n); vOut=normalize(mat3(modelMatrix)*aMark.xyz); vK=vec4(aKind.z/255.,aMark.w,id,length(mat3(modelMatrix)*instanceMatrix[1].xyz)); vGem=uLeaf>6.5?aKin:uLeaf;`}
  wpos=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;
  ${part === 'wood' ? fade?.vert.body ?? '' : 'if(keep<=0.) gl_Position=vec4(2.,2.,2.,1.);'} }`;
// 叶的交叠：hero.js 说换了多少（vHero），照它一片一片长出来，不打网点。实例的原点是叶根，所以先把 USE_INSTANCING 收起来，让它照整棵树的原点算
const grow = (fade, body) => body.replace('GROW', fade ? `\n#undef USE_INSTANCING\n${fade.vert.body}\n  keep*=smoothstep(id*.8,id*.8+.2,vHero);` : '');

const FRAG_HEAD = (part) => `precision highp sampler2DArray; varying vec3 wpos,vN; varying vec2 vU; varying vec4 vK; uniform vec4 peek; ${part === 'wood' ? 'flat varying vec2 vKind;' : 'varying vec3 vOut; flat varying float vGem;'}`;
const OUT = `\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n`;
// 高低 → 法线（h 单位米）
const BUMP = `vec3 bumped(vec3 N,float h,float k){ vec3 dx=dFdx(wpos),dy=dFdy(wpos),a=cross(dy,N),b=cross(N,dx); float d=dot(dx,a); return normalize(abs(d)*N-k*sign(d)*(dFdx(h)*a+dFdy(h)*b)); }\n`;

// ---------- 干和枝：铸出来、錾过、箍磨亮的金银；或整块雕出来的宝石 ----------
const WOOD = `uniform float uWood;
void main(){ FADE
  { ${PEEK} }
  int g=int(uWood+.5); Gem q=treasure(g); vec3 V=normalize(cameraPosition-wpos),N=normalize(vN); if(!gl_FrontFacing) N=-N; bool ring=vKind.x>6.5;
  vec4 t=texture(uCarve,vec3(vU,floor(vKind.y+.5))); vec2 c2=vec2(wpos.x*.6+wpos.y*.31,wpos.z*.6+wpos.y*.43); vec4 fine=texture(uCarve,vec3(c2*1.7,0.)),wide=texture(uCarve,vec3(c2*.19+.3,0.)); float dist=distance(cameraPosition,wpos),near=1.-smoothstep(9.,34.,dist);
  if(!ring){ vec3 dx=dFdx(wpos),dy=dFdy(wpos); vec2 ux=dFdx(vU),uy=dFdy(vU),n=(t.xy*2.-1.)*(q.metal>.5?1.25:.7); vec3 A=dx*uy.y-dy*ux.y,B=dy*ux.x-dx*uy.x; float turn=sign(ux.x*uy.y-uy.x*ux.y)*inversesqrt(max(dot(A,A),dot(B,B))+1e-20); N=normalize(N*sqrt(max(.12,1.-dot(n,n)))+(A*n.x+B*n.y)*turn*near); vec2 m=fine.xy-.5; N=normalize(N+vec3(m,(m.x-m.y)*.5)*.16*q.metal*near); }
  float cav=ring?.75:t.b,ao=vK.x*mix(.45,1.,smoothstep(.1,.6,cav)),nv=max(dot(N,V),0.),old=smoothstep(.40,.66,wide.b),line=ring?0.:smoothstep(.3,.65,t.a)*step(.5,vKind.y); vec3 c;
  if(q.metal>.5){ float worn=ring?.9:clamp(smoothstep(.16,.66,cav)*(.45+.55*old)+.3*smoothstep(.6,.95,vK.x)*smoothstep(.55,.85,cav),0.,1.); // 凹处留着暗的旧色，鼓出来的磨亮
    c=metalLight(mix(q.deep,q.c,worn)*mix(.8,1.06,old),N,V,ring?.15:mix(.5,.23,worn),ao,vK.y); }
  else { // 宝石：看得进去，里面有絮和一片片的面；錾过的地方是磨砂的
    float k; vec3 f=within(N,V,k),R=reflect(-V,N); float fr=.045+.75*pow(1.-nv,4.),frost=line*.8,cloud=smoothstep(.35,.7,texture(uCarve,vec3((c2-V.xy*.22)*.33,0.)).b); vec3 body=stripes(g,mix(q.deep,q.c,clamp(.18+.42*cloud+.55*pow(1.-nv,2.)+frost*.5,0.,1.)),q.deep,wpos,wide.b,nv);
    float nl=max(dot(N,LAMP),0.),back=max(-dot(N,LAMP),0.); vec3 inner=q.c*(mirrored(f,.15)*(.18+1.5*k*k*k)+KEY*back*.35)*q.clear*(1.-frost*.7);
    c=body*(around(N)*ao*1.05+KEY*vK.y*nl*mix(.62,.38,q.clear))+inner*ao+mirrored(R,q.rough+frost*.4)*fr*ao*(1.-frost*.6)+KEY*vK.y*lobe(N,normalize(LAMP+V),q.rough+frost*.35)*.32; }
  gl_FragColor=vec4(veil(c,wpos),1.);${OUT}}`;

// ---------- 叶、花、果：打得极薄的金银叶，或琉璃、水精磨成的薄片；中脉和侧脉錾出来，边上一道亮 ----------
const THIN = (part, L, fan) => `
void main(){
  int g=int(vGem+.5); Gem q=treasure(g); vec3 V=normalize(cameraPosition-wpos),G=normalize(vN),O=normalize(vOut); float face=gl_FrontFacing?1.:-1.; G*=face; float ao=vK.x*vK.y,dist=distance(cameraPosition,wpos),px=length(fwidth(vU)),fine=1.-smoothstep(.02,.11,px),h=0.,rim=0.,vein=0.; vec3 N=G;
  ${part === 'leaf' ? (fan ? `float x=vU.x-10.; // 扇叶：每一瓣顺着长的细脉，折起来的脊和谷亮、暗各一道
  { float s=abs(fract(x*2.5+.5)-.5); vein=max((1.-smoothstep(.05,.05+px*2.6,s))*.6,smoothstep(.86,1.,x)); rim=max(smoothstep(.95,1.,vU.y),smoothstep(.93,1.,x)); h=vein*.012; }` : `float W=vU.y<${f3(L[0])}?mix(.12,${f3(L[1])},vU.y/${f3(L[0])}):vU.y<${f3(L[2])}?mix(${f3(L[1])},${f3(L[3])},(vU.y-${f3(L[0])})/${f3(L[2] - L[0])}):mix(${f3(L[3])},.0,(vU.y-${f3(L[2])})/${f3(1 - L[2])}),x=abs(vU.x),e=(W-x)*${f3(WIDE / 2)};
  { float mid=1.-smoothstep(.030*(1.2-vU.y),.030*(1.2-vU.y)+px*1.4,x*${f3(WIDE / 2)}*2.),s=(vU.y-x*.34*(1.+.5*x))*7.5,d=abs(fract(s)-.5),side=(1.-smoothstep(.035,.035+px*9.,d))*smoothstep(.0,.05,e)*step(.04,vU.y); vein=max(mid,side*.62); rim=1.-smoothstep(.014,.014+px*1.6,e); h=mid*.022+side*.010+.014*rim+.020*sqrt(clamp(d*2.,0.,1.)); }`) : part === 'flower' ? `float u=vU.x,k=floor((u+1.)*.25); u-=k*4.; // 瓣：从根散开的细脉，尖上磨亮
  if(k<4.5){ float s=abs(fract(u*(9.-3.*vU.y))-.5); vein=(1.-smoothstep(.06,.06+px*8.,s))*smoothstep(.05,.3,vU.y)*.6; rim=smoothstep(.80,.97,vU.y+abs(u)*.28); h=vein*.02; ao*=mix(.62,1.,smoothstep(0.,.45,vU.y)); }` : `float s=abs(fract(vU.x*6.)-.5); vein=(1.-smoothstep(.03,.03+px*8.,s))*.4; rim=smoothstep(.8,1.,vU.y); h=vein*.02;`}
  h*=vK.w; N=bumped(G,h,fine); float nv=max(dot(N,V),0.); vec3 T=normalize(mix(N,O,.45)); vec3 c;
  float shade=mix(.42,1.,ao),sun=mix(.30,1.,smoothstep(.45,.95,ao))*smoothstep(-.55,.25,dot(O,LAMP)); // 树冠自己挡住的光
  if(q.metal>.5){ float rough=q.rough+.10*(1.-fine)+.05*vK.z; vec3 base=mix(q.c,q.deep,(.16+.34*vK.z*(1.-rim))*(1.-.6*vein))*(.86+.28*vein+.25*rim);
    c=metalLight(base,normalize(mix(N,T,.25*(1.-fine)+.12)),V,rough,shade,sun);
    c+=q.c*q.c*KEY*pow(max(dot(-V,LAMP),0.),3.)*sun*.35+q.c*around(T)*rim*.22; } // 薄得透出一点光，边上最亮
  else { float nl=dot(N,LAMP),thick=mix(.55,1.35,vein)*(1.-.45*rim),fr=.04+.8*pow(1.-nv,4.); vec3 pass=mix(q.c,q.deep,clamp(thick*.42+.10*vK.z,0.,1.)); pass=stripes(g,pass,q.deep,wpos*3.,vK.z,nv); // 光从背面透过来：薄处亮，脉深
    vec3 through=pass*(heaven(normalize(vec3(-V.x,abs(V.y)*.6+.15,-V.z)))*.40+KEY*(max(-nl,0.)*.75+pow(max(dot(-V,LAMP),0.),4.)*.9)*sun)*q.clear;
    c=pass*(around(T)*shade*mix(.95,.55,q.clear)+KEY*sun*max(nl,0.)*mix(.62,.40,q.clear))+through*mix(.55,1.,shade)+mirrored(reflect(-V,N),q.rough+.08*(1.-fine))*fr*shade+KEY*sun*lobe(N,normalize(LAMP+V),q.rough+.04)*.30*mix(.35,1.,fine)+q.c*(heaven(vec3(0.,.6,.8))*.5+KEY*.2)*rim*(.25+.5*q.clear)*shade+vein*q.c*.07*(1.-q.clear*.5); }
  gl_FragColor=vec4(veil(c,wpos),1.);${OUT}}`;

// part：wood、leaf、flower、fruit；pair：[根枝, 叶花果]，叶那一格 7 是「眾寶」：一枝一种
export function treeMaterial(T, { part, form, place = 'traya', pair, map, uniforms = {}, fade = null, low = false }) {
  const wood = part === 'wood', L = low ? LEAF.mid : LEAF.hero, mine = { ...uniforms }; mine.peek ??= { value: new T.Vector4() }; mine.clock ??= { value: 0 }; mine.uWood = { value: pair[0] }; mine.uLeaf = { value: pair[1] }; mine.uCarve = { value: map }; mine.sunDir ??= { value: SUN }; mine.grainMap ??= { value: null };
  const clocked = place === 'sumeru' ? '' : 'uniform float clock;', skin = SKIN.slice(SKIN.indexOf('// 宝石里面')); // 只要宝石里面、反光的形状那两个
  const m = new T.ShaderMaterial({
    uniforms: Object.assign(mine, fade?.uniforms), side: T.DoubleSide, defines: fade ? { HERO: '', ...fade.defines } : {},
    vertexShader: grow(fade, VERT(fade, part, part === 'leaf' && form !== 'tala')),
    fragmentShader: `${FRAG_HEAD(part)} uniform sampler2DArray uCarve; ${wood ? fade?.frag.head ?? '' : ''}${clocked}${PLACES[place]}\n${skin}${TREASURE}${wood ? WOOD.replace('FADE', fade?.frag.body ?? '') : BUMP + THIN(part, L, form === 'tala')}`,
  });
  m.name = `tree-${part}`; return m;
}
