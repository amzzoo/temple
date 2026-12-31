// 静山寺 · 思夷华树「意乐」的材质（#783 第 16 件）：褐里带银的老皮，花瓣薄、透光，花心一颗珠。形体 siyi-carve.js，装起来 siyi-hero.js。
// 天、光、水汽用龙宫自己的算式（naga-water.js 的 WATER，由场景交进来）；摆动、换档的顶点算式和化乐天落花树一样（nirmana-material.js 的 VERT）。
import { PEEK } from './near-far.js';
import { SOFT } from './lotus-material.js';
import { VERT } from './nirmana-material.js';
import { BUMP, JEWEL, OUT, TREASURE } from './tree-material.js';

// 四种花色 [心, 瓣, 尖]，次序照 naga-scene.js 那一批花：淡粉、乳白、桃红、淡金（颜色是设计）
export const HUES = [[0xd9607c, 0xf5b6b6, 0xfde4de], [0xe89a86, 0xfae6d6, 0xfffaf2], [0xb8385c, 0xee8f9c, 0xf9cdcb], [0xe08a4a, 0xfad69c, 0xfff0d2]];
const lin = (h) => [16, 8, 0].map((s) => { const c = (h >> s & 255) / 255; return +(c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4).toFixed(4); });
// 海面以上的光：天是夕照（skyTone），日光、四面的光照 naga-water.js 的 lit() 在水面以上的那一半
const shore = (WATER) => `${WATER.replace('vec3 veil(vec3 c,vec3 p,float lamp)', 'vec3 sunk(vec3 c,vec3 p,float lamp)')}\nconst vec3 LAMP=SUN, KEY=vec3(1.10,.94,.72), EARTH=vec3(.30,.25,.19);
vec3 heaven(vec3 d){ return skyTone(d); } vec3 around(vec3 n){ return mix(vec3(.29,.26,.23),vec3(.36,.43,.50),n.y*.5+.5); } vec3 veil(vec3 c,vec3 p){ return sunk(c,p,0.); }`;
const HEAD = (fade) => `precision highp float; varying vec3 wpos,vN,vOut; varying vec2 vU; varying vec4 vK; flat varying vec2 vT; uniform vec4 peek; ${fade}uniform float clock;`;
const HUE = `struct Hue { vec3 heart,body,tip; }; Hue hue(float k){ int i=int(k+.5); ${HUES.map((q, i) => `${i < 3 ? `if(i==${i}) ` : ''}return Hue(${q.map((h) => `vec3(${lin(h).join()})`).join()});`).join(' ')} }\n`;
const THIN = (part) => `void main(){ vec3 V=normalize(cameraPosition-wpos),G=normalize(vN),O=normalize(vOut); if(!gl_FrontFacing) G=-G; float u=vU.x,v=vU.y,id=vK.z,ao=vK.x*vK.y,px=max(length(dFdx(vU)),length(dFdy(vU))),fine=1.-smoothstep(.03,.16,px); Hue q=hue(vT.y); vec3 c,N=normalize(mix(G,O,.34)),o;
  ${{ bloom: `if(u>7.){ float nv=max(dot(G,V),0.); c=vec3(.98,.93,.86)*(.96+.07*cos(vec3(0.,2.1,4.2)+nv*7.+id*6.)); o=c*(around(G)*.95+KEY*max(dot(G,LAMP),0.)*.6+.16)*mix(.7,1.,ao)+heaven(reflect(-V,G))*(.06+.5*pow(1.-nv,4.))+KEY*lobe(G,normalize(LAMP+V),.12)*.5; } // 珠
  else { float w=.5+.5*cos(u*(15.-5.*v)),rib=w*w*w*fine*smoothstep(.05,.25,v)*(1.-v),mid=exp(-u*u*160.)*fine*(1.-v); float st=1.-smoothstep(.30,.36+.05*cos(u*6.),v+.10*abs(u)); c=mix(q.heart,q.body,smoothstep(.22,.50,v)); c=mix(c,q.heart*q.heart*.9+.02,st*smoothstep(.0,.2,v)*.55); c=mix(c,q.tip,mid*smoothstep(.12,.3,v)*.5); c=mix(c,q.tip,smoothstep(.55,1.,v)*.85); c=mix(c,q.heart,rib*.40); c*=mix(.88,1.05,fract(id*7.3)); N=normalize(N+(cross(G,V)*sin(u*15.)*.10*fine)); o=thin(c,N,V,mix(.45,1.,ao),.42*(1.-v)+.08,.10,.26); }`,
  bud: 'float g=smoothstep(.55,.12,v); c=mix(mix(q.heart,q.body,.35),vec3(.13,.24,.09),g); o=thin(c,N,V,ao,.6,.06,.3);',
  leaf: 'float mid=exp(-u*u*140.),s=abs(fract((v-abs(u)*.32)*7.)-.5),rib=smoothstep(.12,.0,s)*fine; c=mix(vec3(.045,.165,.075),vec3(.13,.29,.10),fract(id*3.7)); c=mix(c,vec3(.36,.20,.11),smoothstep(.75,1.,fract(id*9.1))*.6*v); c=mix(c,vec3(.46,.56,.30),max(mid,rib*.45)*.55); N=normalize(mix(G,O,.15)); o=thin(c,N,V,mix(.45,1.,ao),.5+.3*mid,.02,.55);' }[part]}
  gl_FragColor=vec4(veil(o,wpos),1.);${OUT}}`;
// 老皮：顺着扭的沟，一道一道横的皮孔；凸的地方磨得发银，沟里深褐；根脚和朝上的一面有一点苔（海边潮，设计）
const WOOD = (fade) => `${BUMP.replaceAll('vK.w', '1.')}
float grit(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(cell(i),cell(i+vec2(1.,0.)),f.x),mix(cell(i+vec2(0.,1.)),cell(i+1.),f.x),f.y); }
float bark(vec2 p){ float turns=2.,a=p.x/turns*6.2832; vec2 q=vec2(cos(a),sin(a))*1.6; float w=grit(vec2(q.x*3.+q.y*2.1,p.y*1.4+q.y*2.)),row=p.y*21.+w*.9,slot=smoothstep(.22,.0,abs(fract(row)-.5))*smoothstep(.56,.70,grit(vec2(q.x*3.6+floor(row)*3.7,q.y*3.6+floor(row)*1.3))); return .55*w+.35*grit(vec2(q.x*9.+q.y*4.,p.y*7.+q.y*7.))-.34*slot+.10*sin(p.y*46.+w*9.); }
void main(){ ${fade?.frag.body ?? ''}
  { ${PEEK} }
  vec3 V=normalize(cameraPosition-wpos),G=normalize(vN),N; if(!gl_FrontFacing) G=-G; float ao=vK.x,px=max(length(dFdx(vU)),length(dFdy(vU))),near=1.-smoothstep(.02,.10,px),h=bark(vU),e=.012+px*.5; N=bumped(G,vec2(bark(vU+vec2(e,0.))-h,bark(vU+vec2(0.,e))-h)/e*.018*near);
  float high=clamp(h*1.1+.15+.5*(ao-.6),0.,1.),wide=grit(wpos.xz*1.3+wpos.y*.9); vec3 c=mix(vec3(.060,.032,.020),vec3(.27,.18,.125),smoothstep(.1,.75,high)); c=mix(c,vec3(.40,.36,.33),smoothstep(.55,1.,high)*(.35+.5*wide)); c=mix(c,vec3(.10,.17,.075),smoothstep(.45,.75,wide+.35*G.y+.35*smoothstep(1.4,0.,wpos.y))*smoothstep(3.6,.2,wpos.y)*.65);
  vec3 o=thin(c,N,V,ao*mix(.6,1.,smoothstep(0.,.5,high)),1.,.0,.12); gl_FragColor=vec4(veil(o,wpos),1.);${OUT}}`;

// less：{ value: 0…1 }，镜头贴着花的时候换成少一点的那一批（siyi-hero.js）；few：这是少的那一批。少的先长出来，多的再收，一朵一朵换，中间不空
const THIN_OUT = (few) => `keep*=${few ? 'smoothstep(id*.8,id*.8+.2,min(1.,less*2.))' : '1.-smoothstep(id*.8,id*.8+.2,max(0.,less*2.-1.))'}; vec4 w=instanceMatrix*vec4(p*keep,1.);`;
export function siyiMaterial(Tn, { part, air, uniforms = {}, fade = null, less = null, few = false }) {
  const mine = { ...uniforms }, wood = part === 'wood'; mine.peek ??= { value: new Tn.Vector4(0, 0, 0, 0) }; mine.clock ??= { value: 0 }; Object.assign(mine, fade?.uniforms); let vertexShader = VERT(fade, part); if (less && !wood) { mine.less = less; vertexShader = vertexShader.replace('uniform float clock;', 'uniform float clock,less;').replace('vec4 w=instanceMatrix*vec4(p*keep,1.);', THIN_OUT(few)); }
  const m = new Tn.ShaderMaterial({ uniforms: mine, side: Tn.DoubleSide, defines: fade ? { HERO: '', ...fade.defines } : {}, vertexShader, fragmentShader: `${HEAD(wood ? fade?.frag.head ?? '' : '')}${shore(air)}\n${JEWEL}${TREASURE}${SOFT}${HUE}${wood ? WOOD(fade) : THIN(part)}` }); m.name = `siyi-${part}`; return m;
}
