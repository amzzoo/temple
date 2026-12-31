// 静山寺 · 七宝行树高精度件的材质（#783）：根、枝是一种宝，叶、花、果是另一种，照经文的配对染。形体 tree-carve.js，装起来 tree-hero.js。
// 花纹、金的算法借 carve-kit.js 的 maps、carve-material.js 的 SKIN；天、光、远近的淡用所在那个景自己的算式（PLACES）。不下载图片。
// 叶最费时间：全是不透明的真形状，不剪、不丢（没有 discard）。挡住人的、还没换好的叶，在顶点里整片收掉；只有干和枝带网点。
import { SKIN } from './carve-material.js';
import { PEEK } from './near-far.js';
import { SKY, HAZE } from './traya-look.js';
import { AIR as TUSHITA } from './tushita-light.js';
import { AIR as SUMERU, SUN } from './sumeru-look.js';
import { LEAF, WIDE } from './tree-carve.js';

export const JEWEL = SKIN.slice(SKIN.indexOf('// 宝石里面')); // 只要宝石里面、反光的形状那两个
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
export const TREASURE = `
struct Gem { vec3 c,deep; float metal,clear,rough; };
Gem treasure(int i){
  if(i==0) return Gem(vec3(.93,.60,.225),vec3(.40,.185,.04),1.,0.,.27);
  if(i==1) return Gem(vec3(.83,.86,.90),vec3(.37,.40,.45),1.,0.,.24);
  if(i==2) return Gem(vec3(.66,.88,.94),vec3(.28,.56,.70),0.,1.,.06);
  if(i==3) return Gem(vec3(.10,.33,.80),vec3(.012,.055,.30),0.,.8,.07);
  if(i==4) return Gem(vec3(.86,.10,.085),vec3(.25,.008,.018),0.,.75,.07);
  if(i==5) return Gem(vec3(.80,.40,.19),vec3(.33,.095,.04),0.,.45,.11);
  return Gem(vec3(.93,.88,.82),vec3(.62,.50,.44),0.,.18,.17);
}
float eyes(vec3 p){ p*=1.6; return sin(p.x*3.1+sin(p.y*1.9)*1.3)+sin(p.z*2.7+p.y*1.3+sin(p.x*1.7+p.y*.8)); } // 慢慢起伏的一片，等高的地方连成一圈一圈
vec3 stripes(int i,vec3 c,vec3 deep,float n,float nv){ // 马瑙一圈一圈的纹；车𤦲的虹光
  if(i==5){ float b=sin(n*7.),fine=sin(n*23.); return mix(mix(deep,c,.45+.4*b+.10*fine),vec3(.92,.66,.48),smoothstep(.80,1.,b)*.38); }
  if(i==6) return c*(.90+.12*cos(nv*6.+n*5.+vec3(0.,2.1,4.2)));
  return c; }
vec3 mirrored(vec3 R,float rough){ float w=.05+rough*.6,h=R.y; vec3 s=heaven(normalize(vec3(R.x,max(h,.03),R.z))); float row=exp(-pow((h-.06)/(.09+rough*.25),2.)); return mix(EARTH,s,smoothstep(-w,w,h))*(1.-.62*row*(1.-rough)); } // 金银要映得出一圈暗的，才像金银
vec3 metalLight(vec3 c,vec3 N,vec3 V,float rough,float ao,float sun){ vec3 R=reflect(-V,N),e=mirrored(R,rough); float nv=max(dot(N,V),0.),fr=pow(1.-nv,5.),nl=max(dot(N,LAMP),0.),k=lobe(N,normalize(LAMP+V),rough);
  e=mix(e,vec3(dot(e,vec3(.35,.45,.2))),.62); return c*(e*1.12*ao+around(N)*.24*ao+KEY*sun*(nl*.24+k*.62*step(0.,dot(N,LAMP))))+fr*.3*e*ao; }
`;

export const VERT = (fade, part, sway) => `#define AT_VERTEX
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
export const grow = (fade, body) => body.replace('GROW', fade ? `\n#undef USE_INSTANCING\n${fade.vert.body}\n  keep*=smoothstep(id*.8,id*.8+.2,vHero);` : '');

export const FRAG_HEAD = (part) => `precision highp sampler2DArray; varying vec3 wpos,vN; varying vec2 vU; varying vec4 vK; uniform vec4 peek; ${part === 'wood' ? 'flat varying vec2 vKind;' : 'varying vec3 vOut; flat varying float vGem;'}`;
export const OUT = `\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n`;
// 叶上的起伏：高低是一条公式，照它在 uv 里的坡度弯法线（不用屏幕上的差分去量高低，细脉才不会碎成点）。h 单位是叶长
export const BUMP = `vec3 bumped(vec3 N,vec2 slope){ vec3 dx=dFdx(wpos),dy=dFdy(wpos),a=cross(dy,N),b=cross(N,dx); vec2 ux=dFdx(vU),uy=dFdy(vU); float d=dot(dx,a); d=(d<0.?-1.:1.)*max(abs(d),1e-9); vec3 g=((ux.x*a+uy.x*b)*slope.x+(ux.y*a+uy.y*b)*slope.y)*(vK.w/d); return normalize(N-g*min(1.,1.4/(length(g)+1e-5))); }
float soft(float d,float w){ d/=w; return exp(-d*d); }\n`;

// ---------- 干和枝：铸出来、錾过、箍磨亮的金银；或整块雕出来的宝石 ----------
const WOOD = `uniform float uWood;
void main(){ FADE
  { ${PEEK} }
  int g=int(uWood+.5); Gem q=treasure(g); vec3 V=normalize(cameraPosition-wpos),N=normalize(vN); if(!gl_FrontFacing) N=-N; bool ring=vKind.x>6.5;
  vec4 t=texture(uCarve,vec3(vU,floor(vKind.y+.5))); vec2 c2=vec2(wpos.x*.6+wpos.y*.31,wpos.z*.6+wpos.y*.43); vec4 fine=texture(uCarve,vec3(c2*1.7,0.)),wide=texture(uCarve,vec3(c2*.19+.3,0.)); float dist=distance(cameraPosition,wpos),near=1.-smoothstep(9.,34.,dist);
  if(!ring){ vec3 dx=dFdx(wpos),dy=dFdy(wpos); vec2 ux=dFdx(vU),uy=dFdy(vU),n=(t.xy*2.-1.)*(q.metal>.5?1.25:.7); vec3 A=dx*uy.y-dy*ux.y,B=dy*ux.x-dx*uy.x; float turn=sign(ux.x*uy.y-uy.x*ux.y)*inversesqrt(max(dot(A,A),dot(B,B))+1e-20); N=normalize(N*sqrt(max(.12,1.-dot(n,n)))+(A*n.x+B*n.y)*turn*near); vec2 m=fine.xy-.5; N=normalize(N+vec3(m,(m.x-m.y)*.5)*.16*q.metal*near); }
  float cav=ring?.75:t.b,ao=vK.x*mix(.45,1.,smoothstep(.1,.6,cav)),nv=max(dot(N,V),0.),old=smoothstep(.40,.66,wide.b),line=ring?0.:smoothstep(.3,.65,t.a)*step(.5,vKind.y); vec3 c;
  if(q.metal>.5){ float worn=ring?.9:clamp(smoothstep(.16,.66,cav)*(.45+.55*old)+.3*smoothstep(.6,.95,vK.x)*smoothstep(.55,.85,cav),0.,1.); // 凹处留着暗的旧色，鼓出来的磨亮
    c=1.15*metalLight(mix(q.deep*1.35,q.c,worn)*mix(.92,1.06,old),N,V,ring?.15:mix(.5,.23,worn),ao,vK.y); }
  else { // 宝石：看得进去，里面有絮和一片片的面；錾过的地方是磨砂的
    float k; vec3 f=within(N,V,k),R=reflect(-V,N); float fr=.045+.75*pow(1.-nv,4.),frost=line*.8,cloud=smoothstep(.35,.7,texture(uCarve,vec3((c2-V.xy*.22)*.33,0.)).b); vec3 body=stripes(g,mix(q.deep,q.c,clamp(.18+.42*cloud+.55*pow(1.-nv,2.)+frost*.5,0.,1.)),q.deep,eyes(wpos),nv);
    float nl=max(dot(N,LAMP),0.),back=max(-dot(N,LAMP),0.); vec3 inner=q.c*(mirrored(f,.15)*(.18+1.5*k*k*k)+KEY*back*.35)*q.clear*(1.-frost*.7);
    c=body*(around(N)*ao*1.05+KEY*vK.y*nl*mix(.62,.38,q.clear))+inner*ao+mirrored(R,q.rough+frost*.4)*fr*ao*(1.-frost*.6)+KEY*vK.y*lobe(N,normalize(LAMP+V),q.rough+frost*.35)*.32; }
  gl_FragColor=vec4(veil(c*uGain,wpos),1.);${OUT}}`;

// ---------- 叶、花、果：打得极薄的金银叶，或琉璃、水精磨成的薄片；中脉和侧脉錾出来，边上一道亮 ----------
export const VEINS = { // vein(q)：x 中脉、y 侧脉，0…1；relief：高低
  leaf: `vec2 vein(vec2 q,float px){ float x=abs(q.x),s=(q.y-x*.30*(1.+.6*x))*6.5,d=abs(fract(s)-.5)/6.5; return vec2(soft(x,.055*(1.25-q.y)+px),soft(d,.0085+px*.8)*smoothstep(.03,.12,x)*smoothstep(.05,.14,q.y)*smoothstep(1.,.8,q.y)); }
float relief(vec2 q,float px){ vec2 v=vein(q,px); float s=(q.y-abs(q.x)*.30*(1.+.6*abs(q.x)))*6.5; return v.x*.016+v.y*.0045+.0065*cos(s*6.2832); }`,
  fan: `vec2 vein(vec2 q,float px){ float x=q.x-10.; return vec2(soft(abs(x)-1.,.09+px),.5+.5*cos(x*9.4248)); } float relief(vec2 q,float px){ return .0022*cos((q.x-10.)*9.4248); }`,
  flower: `vec2 vein(vec2 q,float px){ float k=floor((q.x+1.)*.25),u=q.x-k*4.; return k>4.5?vec2(0.,.5+.5*cos(q.x*37.7)):vec2(soft(u,.05+px),.5+.5*cos(u*(44.-14.*q.y))); } float relief(vec2 q,float px){ vec2 v=vein(q,px); return v.x*.02+v.y*.007; }`,
};
const THIN = (kind, L) => `${VEINS[kind]}
void main(){
  int g=int(vGem+.5); Gem q=treasure(g); vec3 V=normalize(cameraPosition-wpos),G=normalize(vN),O=normalize(vOut); if(!gl_FrontFacing) G=-G; float ao=vK.x*vK.y,px=max(length(dFdx(vU)),length(dFdy(vU))),fine=1.-smoothstep(.02,.10,px),e=.004+px*.5,rim,ring;
  vec2 vv=vein(vU,px)*vec2(1.,fine); vec2 slope=vec2(relief(vU+vec2(e,0.),px)-relief(vU-vec2(e,0.),px),relief(vU+vec2(0.,e),px)-relief(vU-vec2(0.,e),px))/(2.*e); vec3 N=bumped(G,slope*fine);
  ${{ leaf: `float W=vU.y<${f3(L[0])}?mix(.12,${f3(L[1])},vU.y/${f3(L[0])}):vU.y<${f3(L[2])}?mix(${f3(L[1])},${f3(L[3])},(vU.y-${f3(L[0])})/${f3(L[2] - L[0])}):mix(${f3(L[3])},0.,(vU.y-${f3(L[2])})/${f3(1 - L[2])}),edge=(W-abs(vU.x))*${f3(WIDE / 2)}; rim=1.-smoothstep(.010,.010+.012+px,edge); ring=edge*3.4+vK.z*3.;`,
    fan: 'rim=max(smoothstep(.955,.99,vU.y),vv.x*smoothstep(.2,.8,vU.y)*.6); ring=vU.y*1.8+vK.z*3.;',
    flower: 'float k=floor((vU.x+1.)*.25); rim=k>4.5?0.:smoothstep(.80,.96,vU.y+abs(vU.x-k*4.)*.28); ring=vU.y*1.3+vK.z*3.; ao*=k>4.5?1.:mix(.55,1.,smoothstep(0.,.5,vU.y));' }[kind]}
  float vein=max(vv.x,vv.y*${kind === 'leaf' ? '.55' : '.3'}),nv=max(dot(N,V),0.); vec3 T=normalize(mix(N,O,.45)),c;
  float shade=mix(.42,1.,ao),sun=mix(.30,1.,smoothstep(.45,.95,ao))*smoothstep(-.55,.25,dot(O,LAMP)); // 树冠自己挡住的光
  if(q.metal>.5){ float rough=q.rough+.10*(1.-fine)+.08*vK.z; vec3 base=mix(q.c,q.deep,(.05+.26*vK.z)*(1.-rim)*(1.-.7*vein))*(.92+.14*vein+.16*rim); // 一片新一片旧
    c=metalLight(base,normalize(mix(N,T,.25*(1.-fine)+.12)),V,rough,shade,sun);
    c+=q.c*q.c*KEY*pow(max(dot(-V,LAMP),0.),3.)*sun*.35+q.c*around(T)*(.12+rim*.22)*shade; } // 薄得透出一点光，边上最亮
  else { // 宝石磨的薄片：越厚越深（照厚薄衰减），边上收厚、颜色更深；背着光的透亮；脉是嵌进去的细金线；面上映着一层天
    float line=max(pow(vv.x,${kind === 'leaf' ? '7.' : '5.'}),${kind === 'leaf' ? 'pow(vv.y,3.)*.75' : '0.'})*mix(.35,1.,fine),nl=dot(N,LAMP),deepEdge=${{ leaf: '1.-smoothstep(.0,.075,edge)', fan: 'max(smoothstep(.80,1.,vU.y),vv.y*.35)', flower: 'smoothstep(.70,1.,vU.y)' }[kind]},own=fract(vK.z*7.31);
    float thick=.42+1.15*own*own+.95*deepEdge+.30*vv.y${kind === 'fan' ? '+.6*(1.-vU.y)' : ''}; vec3 pass=pow(min(q.c*1.08+.02,vec3(1.)),vec3(thick)); // 一片厚一片薄，同一棵里深浅不一样
    if(g==5){ float b=ring*2.2+eyes(wpos*.45)*.45+own*5.,s=.5+.5*sin(b*2.4),t=.5+.5*sin(b*11.+1.); vec3 pale=vec3(.88,.62,.40),honey=vec3(.80,.36,.12),dark=vec3(.50,.155,.055); pass=mix(mix(dark,honey,smoothstep(.05,.75,s)),pale,smoothstep(.70,1.,s)*(.35+.35*t)); pass*=mix(1.12,.60,own*.75+deepEdge*.5)*(.93+.07*t); } // 马瑙：一层一层，深褐、蜜、乳白
    else pass=stripes(g,pass,q.deep,ring,nv);
    vec3 F=normalize(mix(N,G,.65)); float fr=.05+.70*pow(1.-max(dot(F,V),0.),4.),back=max(-nl,0.)*.95+pow(max(dot(-V,LAMP),0.),3.)*1.1;
    vec3 through=pass*(heaven(normalize(vec3(-V.x,abs(V.y)*.6+.15,-V.z)))*.55+KEY*back*sun)*q.clear*(1.-.45*deepEdge);
    c=pass*(around(T)*shade*mix(.95,.50,q.clear)+KEY*sun*max(nl,0.)*mix(.72,.46,q.clear))+through*mix(.55,1.,shade);
    c=mix(c,metalLight(vec3(.93,.60,.225),normalize(mix(N,T,.2)),V,.28,shade,sun)*1.05+vec3(.93,.60,.225)*.10*shade,line*.85);
    vec3 sheen=heaven(normalize(vec3(reflect(-V,F).x,abs(reflect(-V,F).y)+.12,reflect(-V,F).z))); c+=(sheen*(fr+.05*max(F.y,0.))+KEY*sun*lobe(F,normalize(LAMP+V),q.rough+.10)*.34)*mix(.45,1.,shade); }
  gl_FragColor=vec4(veil(c*uGain,wpos),1.);${OUT}}`;

// part：wood、leaf、flower、fruit；pair：[根枝, 叶花果]，叶那一格 7 是「眾寶」：一枝一种
export function treeMaterial(T, { part, form, place = 'traya', pair, map, uniforms = {}, fade = null, low = false }) {
  const wood = part === 'wood', L = low ? LEAF.mid : LEAF.hero, mine = { ...uniforms }; mine.peek ??= { value: new T.Vector4() }; mine.clock ??= { value: 0 }; mine.uWood = { value: pair[0] }; mine.uLeaf = { value: pair[1] }; mine.uGain = { value: 1 }; mine.uCarve = { value: map }; mine.sunDir ??= { value: SUN }; mine.grainMap ??= { value: null };
  const clocked = place === 'sumeru' ? '' : 'uniform float clock;';
  const m = new T.ShaderMaterial({
    uniforms: Object.assign(mine, fade?.uniforms), side: T.DoubleSide, defines: fade ? { HERO: '', ...fade.defines } : {},
    vertexShader: grow(fade, VERT(fade, part, part === 'leaf' && form !== 'tala')),
    fragmentShader: `${FRAG_HEAD(part)} uniform sampler2DArray uCarve; uniform float uGain; ${wood ? fade?.frag.head ?? '' : ''}${clocked}${PLACES[place]}\n${JEWEL}${TREASURE}${wood ? WOOD.replace('FADE', fade?.frag.body ?? '') : BUMP + THIN(part === 'leaf' ? (form === 'tala' ? 'fan' : 'leaf') : 'flower', L)}`,
  });
  m.name = `tree-${part}`; return m;
}
