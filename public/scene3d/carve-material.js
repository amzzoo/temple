// 静山寺 · 高精度件的材质（#783，夜摩天佛塔、龙宫师子座）：同一套「金、宝、珠、缯」，光照所在的那个景自己的算式，所以换上时颜色接得上。
// 金有三样：凹处深褐、铸出来的地微粗、棱上和线脚磨亮；宝石看得到里面；石里嵌的金花由花纹（carve-kit.js 的 maps）说哪里是金。不下载图片。
// peel：会挡在镜头和人之间的那几件才打网点（discard），别的不带，显卡可以先比深度再上色。
// fade：接 hero.js 的交叠用，{ uniforms, vert: { head, body }, frag: { head, body }, defines }（near-far.js 的 HERO_VERT、HERO_FRAG、heroUniforms），不给就一直是满的。
import { PEEK } from './near-far.js';

const SKIN = `
uniform sampler2DArray uCarve;
struct Skin { vec3 base,tint,N; float metal,rough,ao,gild,nv,sun; int kind; };
vec3 castGold(vec3 c,float cav,float patina,float burn){ float k=clamp(smoothstep(.1,.62,cav)*(.55+.5*patina)+.35*burn,0.,1.); return pow(max(c,vec3(.001)),vec3(1.45-.45*k))*mix(.30,1.12,k); }
Skin skin(vec3 V){
  Skin s; s.kind=int(vKind.x+.5); float layer=floor(vKind.y+.5); vec4 t=texture(uCarve,vec3(vU,layer)); vec2 q=vec2(wpos.x*.6+wpos.y*.37,wpos.z*.6+wpos.y*.47); vec4 g=texture(uCarve,vec3(q,0.)), wide=texture(uCarve,vec3(q*.23+.3,0.));
  vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; bool smoothed=s.kind==3||s.kind==5||s.kind==6;
  if(!smoothed){ vec3 dx=dFdx(wpos),dy=dFdy(wpos); vec2 ux=dFdx(vU),uy=dFdy(vU),n=(t.xy*2.-1.)*1.2; vec3 A=dx*uy.y-dy*ux.y,B=dy*ux.x-dx*uy.x; float turn=sign(ux.x*uy.y-uy.x*ux.y)*inversesqrt(max(dot(A,A),dot(B,B))+1e-20);
    vec2 m=g.xy-.5; N=normalize(N*sqrt(max(.12,1.-dot(n,n)))+(A*n.x+B*n.y)*turn+vec3(m,(m.x-m.y)*.5)*(s.kind==1||s.kind==2||s.kind==7?.10:.03)); }
  float cav=t.b, patina=smoothstep(.42,.68,wide.b), burn=smoothstep(.42,.8,cav)*(.45+.75*patina); s.N=N; s.nv=max(dot(N,V),0.); s.tint=vC*vC; s.gild=smoothstep(.3,.65,t.a); s.sun=vK.y;
  s.ao=vK.x*(smoothed?1.:mix(.3,1.,smoothstep(.05,.55,cav))); s.metal=0.; s.rough=.35; s.base=s.tint;
  if(s.kind==1){ s.metal=1.; s.base=castGold(s.tint,cav,patina,burn); s.rough=mix(.62,.22,burn); }
  else if(s.kind==7){ s.metal=1.; s.base=mix(castGold(s.tint,cav,patina,burn),s.tint*1.08,.6); s.rough=mix(.32,.16,patina); }
  else if(s.kind==2){ s.metal=s.gild; s.base=mix(s.tint*(.62+1.7*g.b*wide.b*.6),castGold(GILT,cav,patina,burn),s.gild); s.rough=mix(.26,mix(.55,.22,burn),s.gild); }
  else if(s.kind==4){ s.metal=s.gild*.55; s.base=mix(s.tint*(.7+.5*cav),castGold(GILT,cav,patina,burn),s.gild*.85); s.rough=mix(.8,.45,s.gild); }
  else if(s.kind==3){ s.rough=.22; s.base=s.tint*(.86+.16*cos(s.nv*5.+vec3(0.,2.1,4.2))); }
  else if(smoothed){ s.rough=.08; s.base=s.tint*(.35+.5*(1.-s.nv))+s.tint*s.tint*.5; }
  return s;
}
// 宝石里面：光折进去，照在里面一片片的面上
vec3 within(vec3 N,vec3 V,out float spark){ vec3 f=normalize(floor(normalize(-V-.55*N)*3.2+.5)+.21); spark=fract(sin(dot(f,vec3(127.1,311.7,74.7)))*43758.5453); return vec3(f.x,-f.y,f.z); }
float lobe(vec3 N,vec3 H,float rough){ float a=rough*rough+.02, n=max(dot(N,H),0.); a*=a; float d=n*n*(a-1.)+1.; return min(a/(d*d)*.25,6.); }
`;
// 夜摩天：天、灯、雾照 yama-light.js 的 AIR；檐挡住的日光在这里算（檐是一个圆盘）
const SKY = `
uniform vec4 uEave; // 塔心 x z、檐的高、半径
vec3 envAt(vec3 R,float rough,float open){ float w=.05+rough*.55, h=R.y; vec3 sky=mix(vec3(.62,.40,.17),heaven(normalize(vec3(R.x,max(h,.02),R.z))),open); float trees=exp(-pow((h-.05)/(.10+rough*.3),2.)); return mix(vec3(.30,.175,.075),sky,smoothstep(-w,w,h))*(1.-.55*trees*(1.-rough*.6)); }
vec3 shine(Skin s,vec3 V){
  float open=.25+.75*s.sun, sun=s.sun, up=(uEave.z-wpos.y)/LAMP.y; if(up>0.) sun*=smoothstep(uEave.w-.4,uEave.w+.1,length(wpos.xz+LAMP.xz*up-uEave.xy));
  vec3 R=reflect(-V,s.N), e=envAt(R,s.rough,open), amb=around(s.N)*s.ao*mix(vec3(.95,.72,.46),vec3(1.),open), lamp=vec3(1.25,1.12,.86)*sun*max(dot(s.N,LAMP),0.); float spec=lobe(s.N,normalize(LAMP+V),s.rough), fr=pow(1.-s.nv,5.);
  vec3 soft=mix(e,vec3(dot(e,vec3(.35,.45,.2))),.68)*s.ao, stone=s.base*(amb+lamp*.75)+(s.kind>4&&s.kind<7?.13+.7*fr:.04+.7*fr)*(1.-s.rough)*e*s.ao+spec*lamp*(s.kind>4&&s.kind<7?.3:.05), gold=s.base*(soft*1.05+amb*.30+lamp*.22+spec*lamp*.55)+fr*.25*(1.-s.rough)*e*s.ao, c=mix(stone,gold,s.metal);
  if(s.kind==4) c+=s.tint*pow(1.-s.nv,3.)*.35*s.ao;
  if(s.kind==5||s.kind==6){ float k; vec3 f=within(s.N,V,k); float back=max(.5-.5*dot(s.N,LAMP),0.); c=c*.35+s.tint*s.ao*(envAt(f,.1,open)*(.25+2.4*k*k*k)+.7*back*back); if(s.kind==6) c+=s.tint*.9; }
  return veil(c,wpos);
}`;
// 龙宫：水、殿里殿外的光照 naga-water.js 的 LIGHT
const SEA = `
vec3 shine(Skin s,vec3 V){
  Place p; p.fire=vD; p.way=vW; vec3 F=normalize(p.fire.xyz+vec3(0.,1e-4,0.)); float glow=s.kind==5?.10:s.kind==6?.6:0., spec=lobe(s.N,normalize(F+V),s.rough)*max(dot(s.N,F),0.);
  vec3 lamp=vec3(1.55,1.08,.66)*(p.fire.w+.2), c=lit(s.base,s.metal,(1.-s.rough)*(s.metal>.5?1.15:.8),glow,s.N,V,wpos,pooled(wpos.xz).rgb,p)*mix(.35,1.,s.ao)*mix(.72,1.,s.ao); c+=mix(vec3(s.kind>4&&s.kind<7?.35:.08),s.base*.6,s.metal)*lamp*min(spec,2.5)*s.ao; c*=mix(1.,mix(.5,1.35,smoothstep(-.45,.75,reflect(-V,s.N).y)),s.metal*(1.-s.rough)); c/=1.+.3*s.metal*max(c.r,max(c.g,c.b)); // 金迎着灯的地方不死白
  if(s.kind==4) c+=s.tint*lamp*pow(1.-s.nv,3.)*.30*s.ao;
  if(s.kind==5){ float k; vec3 f=within(s.N,V,k); c=c*.45+s.tint*lamp*s.ao*(.12+(.35+.65*f.y)*k*k*1.3); }
  return veil(c,wpos,glow);
}`;

// air：景里的 GLSL（'sky' 用 yama-light.js 的 AIR，'sea' 用 naga-water.js 的 WATER + LIGHT）
export function carveMaterial(T, { place, air, map, uniforms = {}, peel = false, fade = null }) {
  const sea = place === 'sea', mine = {}; for (const [k, v] of Object.entries(uniforms)) mine[k] = v; mine.peek ??= { value: new T.Vector4() }; mine.uCarve = { value: map };
  const share = `varying vec3 wpos,vN,vC; varying vec2 vU,vK; flat varying vec2 vKind; ${sea ? 'varying vec4 vD,vW; ' : ''}`;
  const m = new T.ShaderMaterial({
    uniforms: Object.assign(mine, fade?.uniforms), side: T.DoubleSide, defines: { ...(peel ? { PEEL: '' } : {}), ...(fade ? { HERO: '', ...fade.defines } : {}) },
    vertexShader: `#define AT_VERTEX\n${share}attribute vec3 color; attribute vec4 aKind; ${fade?.vert.head ?? ''}${sea ? air : ''}
      void main(){ vec4 w=modelMatrix*vec4(position,1.); wpos=w.xyz; vN=mat3(modelMatrix)*normal; vC=color; vU=uv; vKind=aKind.xy; vK=aKind.zw/255.; ${sea ? 'Place s=place(wpos); vD=s.fire; vW=s.way; ' : ''}gl_Position=projectionMatrix*viewMatrix*w; ${fade?.vert.body ?? ''} }`, // 换完的一边由 fade 把 gl_Position 收到画面外，所以放在最后
    fragmentShader: `precision highp sampler2DArray; ${share}uniform vec4 peek; ${fade?.frag.head ?? ''}${air}\nconst vec3 GILT=${sea ? 'vec3(.72,.34,.06)' : 'vec3(.86,.50,.165)'};\n${SKIN}${sea ? SEA : SKY}
      void main(){ ${fade?.frag.body ?? ''}
        #ifdef PEEL
          if(wpos.y>peek.y-1.9){ ${PEEK} }
        #endif
        vec3 V=normalize(cameraPosition-wpos); gl_FragColor=vec4(shine(skin(V),V),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  m.name = 'carve'; return m;
}

// 数字 → 画面：parts 一件一个 mesh，全部原点相同；peel 是会挡住人的那几件的名字
export function assemble(T, made, { name, place, air, uniforms, peel = [], fade = null, low = false }) {
  const { size, layers, data } = made.map, map = new T.DataArrayTexture(data, size, size, layers); Object.assign(map, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, anisotropy: low ? 2 : 8, needsUpdate: true });
  const group = new T.Group(), kinds = new Map(), mat = (p) => { if (!kinds.has(p)) kinds.set(p, carveMaterial(T, { place, air, map, uniforms, peel: p, fade })); return kinds.get(p); }; group.name = name;
  for (const [k, p] of Object.entries(made.parts)) {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p.position, 3)); g.setAttribute('normal', new T.BufferAttribute(p.normal, 3, true)); g.setAttribute('uv', new T.BufferAttribute(p.uv, 2)); g.setAttribute('color', new T.BufferAttribute(p.color, 3, true)); g.setAttribute('aKind', new T.BufferAttribute(p.kind, 4)); g.setIndex(new T.BufferAttribute(p.index, 1)); g.computeBoundingSphere(); g.computeBoundingBox();
    const o = new T.Mesh(g, mat(peel.includes(k))); o.name = `${name}-${k}`; group.add(o);
  }
  group.userData.textures = [map]; group.userData.dispose = () => { for (const o of group.children) o.geometry.dispose(); for (const m of kinds.values()) m.dispose(); map.dispose(); }; return group;
}
