// 静山寺 · 高精度件的材质（#783，夜摩天佛塔、龙宫、兜率天、忉利天的座）：同一套「金、宝、珠、缯」，光照所在的那个景自己的算式，所以换上时颜色接得上。
// 金有三样：凹处深褐、铸出来的地微粗、棱上和线脚磨亮；宝石看得到里面；石里嵌的金花由花纹（carve-kit.js 的 maps）说哪里是金。不下载图片。
// peel：会挡在镜头和人之间的那几件才打网点（discard），别的不带，显卡可以先比深度再上色。
// fade：接 hero.js 的交叠用，{ uniforms, vert: { head, body }, frag: { head, body }, defines }（near-far.js 的 HERO_VERT、HERO_FRAG、heroUniforms），不给就一直是满的。
import { PEEK } from './near-far.js';
import { layered } from './hero.js';

export const SKIN = `
uniform sampler2DArray uCarve;
struct Skin { vec3 base,tint,N,T; float metal,rough,ao,gild,nv,sun; int kind; };
vec3 castGold(vec3 c,float cav,float patina,float burn){ float k=clamp(smoothstep(.1,.62,cav)*(.55+.5*patina)+.35*burn,0.,1.); return pow(max(c,vec3(.001)),vec3(1.45-.45*k))*mix(.30,1.12,k); }
#define GRAIN(p) vec2(p.x*.6+p.y*.37,p.z*.6+p.y*.47)
#ifdef FAR
#define GRAB(at,gx,gy) textureGrad(uCarve,at,gx,gy)
#else
#define GRAB(at,gx,gy) texture(uCarve,at)
#endif
Skin skin(vec3 V,vec4 t,vec3 dx,vec3 dy,vec2 ux,vec2 uy){ // t：这一点的花纹；dx dy ux uy：位置、uv 往右往上一格变多少（在外面先算好，这里可以放在 if 里）
  Skin s; s.kind=int(vKind.x+.5); vec2 q=GRAIN(wpos), qx=GRAIN(dx), qy=GRAIN(dy); vec4 g=GRAB(vec3(q,0.),qx,qy), wide=GRAB(vec3(q*.23+.3,0.),qx*.23,qy*.23);
  vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; bool smoothed=s.kind==3||s.kind==5||s.kind==6; s.T=vec3(0.);
  if(!smoothed){ vec2 n=(t.xy*2.-1.)*1.2; vec3 A=dx*uy.y-dy*ux.y,B=dy*ux.x-dx*uy.x; float turn=sign(ux.x*uy.y-uy.x*ux.y)*inversesqrt(max(dot(A,A),dot(B,B))+1e-20);
    if(s.kind==4) s.T=normalize(A*turn+N*1e-4);
    vec2 m=g.xy-.5; N=normalize(N*sqrt(max(.12,1.-dot(n,n)))+(A*n.x+B*n.y)*turn+vec3(m,(m.x-m.y)*.5)*(s.kind==1||s.kind==2||s.kind==7?.10:.03)); }
  float cav=t.b, patina=smoothstep(.42,.68,wide.b), burn=smoothstep(.42,.8,cav)*(.45+.75*patina); s.N=N; s.nv=max(dot(N,V),0.); s.tint=vC*vC; s.gild=smoothstep(.3,.65,t.a); s.sun=vK.y;
  s.ao=vK.x*(smoothed?1.:mix(.3,1.,smoothstep(.05,.55,cav))); s.metal=0.; s.rough=.35; s.base=s.tint;
  if(s.kind==1){ s.metal=1.; s.base=castGold(s.tint,cav,patina,burn); s.rough=mix(.62,.22,burn); }
  else if(s.kind==7){ s.metal=1.; s.base=mix(castGold(s.tint,cav,patina,burn),s.tint*1.08,.6); s.rough=mix(.32,.16,patina); }
  else if(s.kind==10){ s.metal=s.gild; s.base=mix(s.tint*.5,castGold(GILT,cav,patina,burn)*(vKind.y>4.5?.45:1.),s.gild); s.rough=.4; } // 透光的窗：金的窗棂，后面是灯
  else if(s.kind>=8){ vec3 ag=s.tint*mix(vec3(.36,.38,.42),vec3(1.06),clamp(smoothstep(.02,.5,cav)*(.7+.3*patina)+.3*burn,0.,1.)); s.gild*=s.kind==9?1.:0.; s.metal=1.; s.base=mix(ag,castGold(GILT,cav,patina,burn),s.gild); s.rough=mix(.42,.17,burn); } // 银：凹处氧化发黑，磨到的地方冷白；9 是鎏金银，錾起来的花是金的
  else if(s.kind==2){ s.metal=s.gild; s.base=mix(s.tint*(.62+1.7*g.b*wide.b*.6),castGold(GILT,cav,patina,burn),s.gild); s.rough=mix(.26,mix(.55,.22,burn),s.gild); }
  else if(s.kind==4){ s.metal=s.gild*.55; s.base=mix(s.tint*(.7+.5*cav),castGold(GILT,cav,patina,burn),s.gild*.85); s.rough=mix(.8,.45,s.gild); }
  else if(s.kind==3){ s.rough=.22; s.base=s.tint*(.86+.16*cos(s.nv*5.+vec3(0.,2.1,4.2))); }
  else if(smoothed){ s.rough=.08; s.base=s.tint*(.35+.5*(1.-s.nv))+s.tint*s.tint*.5; }
  return s;
}
Skin skin(vec3 V){ return skin(V,texture(uCarve,vec3(vU,floor(vKind.y+.5))),dFdx(wpos),dFdy(wpos),dFdx(vU),dFdy(vU)); }
// 绸：经线、纬线各有一道亮，转个方向就移开；两色的丝，斜着看换一点颜色
vec3 satin(Skin s,vec3 V,vec3 L,vec3 lamp,vec3 sky){
  vec3 T=normalize(s.T-s.N*dot(s.T,s.N)), B=cross(s.N,T), H=normalize(L+V); float a=dot(T,H), b=dot(B,H), warp=pow(max(1.-a*a,0.),22.)*pow(max(dot(s.N,H),0.),3.), weft=pow(max(1.-b*b,0.),70.)*pow(max(dot(s.N,H),0.),6.), up=max(dot(s.N,L)*.8+.2,0.);
  vec3 shot=mix(s.tint,vec3(dot(s.tint,vec3(.4,.4,.2))),.12)*mix(vec3(.72,.82,1.25),vec3(1.35,1.06,.8),.5+.5*dot(T,V)); return (shot*(1.05*warp+.4*weft)+vec3(.045)*weft)*lamp*up*s.ao*(1.-.6*s.gild)+(shot*.85+.03)*sky*pow(1.-s.nv,2.4)*.55*s.ao;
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
  if(s.kind==4) c+=satin(s,V,LAMP,vec3(1.25,1.12,.86)*mix(.25,1.,sun),e+.35);
  if(s.kind==5||s.kind==6){ float k; vec3 f=within(s.N,V,k); float back=max(.5-.5*dot(s.N,LAMP),0.); c=c*.35+s.tint*s.ao*(envAt(f,.1,open)*(.25+2.4*k*k*k)+.7*back*back); if(s.kind==6) c+=s.tint*.9; }
  return veil(c,wpos);
}`;
// 龙宫：水、殿里殿外的光照 naga-water.js 的 LIGHT
const SEA = `
vec3 shine(Skin s,vec3 V){
  Place p; p.fire=vD; p.way=vW; vec3 F=normalize(p.fire.xyz+vec3(0.,1e-4,0.)); float glow=s.kind==5?.10:s.kind==6?.6:0., spec=lobe(s.N,normalize(F+V),s.rough)*max(dot(s.N,F),0.);
  vec3 lamp=vec3(1.55,1.08,.66)*(p.fire.w+.2), c=lit(s.base,s.metal,(1.-s.rough)*(s.metal>.5?1.15:.8),glow,s.N,V,wpos,pooled(wpos.xz).rgb,p)*mix(.35,1.,s.ao)*mix(.72,1.,s.ao); c+=mix(vec3(s.kind>4&&s.kind<7?.35:.08),s.base*.6,s.metal)*lamp*min(spec,2.5)*s.ao; c*=mix(1.,mix(.5,1.35,smoothstep(-.45,.75,reflect(-V,s.N).y)),s.metal*(1.-s.rough)); c/=1.+.3*s.metal*max(c.r,max(c.g,c.b)); // 金迎着灯的地方不死白
  if(s.kind==4) c+=satin(s,V,F,lamp,lamp*.55);
  if(s.kind==5){ float k; vec3 f=within(s.N,V,k); c=c*.45+s.tint*lamp*s.ao*(.12+(.35+.65*f.y)*k*k*1.3); }
  float top=max(c.r,max(c.g,c.b)); if(top>.7) c*=(.7+(top-.7)*.35)/top; // 灯正照着的背光、白瓣也留得住花纹
  return veil(c,wpos,glow);
}`;

// 兜率天：照 tushita-light.js 的 jewel 同一条算式（四面匀的天光、mirror 映出来的四周），所以换上时明暗接得上
const TUSHITA = `
vec3 shine(Skin s,vec3 V){
  if(s.kind==2&&vKind.y<3.5){ float k=1.-s.gild; s.ao=mix(s.ao,vK.x,k*.6); s.base*=1.+.22*k; } // 白玉、淡琉璃的地是亮的
  vec3 R=reflect(-V,s.N), e=mix(mirror(R),mirror(normalize(R+s.N*1.6)),smoothstep(.2,.7,s.rough))*mix(.45,1.,s.ao); float nl=dot(s.N,LAMP), key=max(nl*.72+.28,0.)*(.55+.45*s.sun), fr=pow(1.-s.nv,4.), spec=lobe(s.N,normalize(LAMP+V),s.rough); bool gem=s.kind==5||s.kind==6;
  vec3 light=(around(s.N)+vec3(1.,.87,.69)*key*.74)*s.ao, stone=s.base*light+e*(gem?.10+.5*fr:.05+.40*fr)*(1.-s.rough)+vec3(1.,.93,.8)*spec*(gem?.30:.06)*s.ao, gold=s.base*(e*1.02+light*.26+vec3(1.,.93,.8)*spec*.5), c=mix(stone,gold,s.metal);
  if(vKind.y>3.5&&vKind.y<4.5) c+=s.base*(1.-s.metal)*(.10+.34*max(0.,-nl)+.24*pow(1.-s.nv,2.)); // 瓣薄，透光
  if(s.kind==4) c+=satin(s,V,LAMP,vec3(1.,.93,.8)*.8,e*.7+.15);
  if(gem){ float k; vec3 f=within(s.N,V,k); c=c*.55+s.tint*s.ao*(mirror(f)*(.18+1.5*k*k*k)+.8*pow(max(.5-.5*nl,0.),2.)); if(s.kind==6) c+=s.tint*.55; }
  return veil(c,wpos);
}`;
// 忉利天：照 trayastrimsa-scene.js 的天光（西南高处一道柔光、上下两色的天、反光的那一圈天），自己算一遍
const TRAYA = `
const vec3 LAMP=vec3(-.6137,.6137,.4949);
vec3 envAt(vec3 v,float rough){ float h=v.y,t=atan(v.z,v.x),w=.02+rough*.35; vec3 o=mix(vec3(1.46,1.18,.80),vec3(.397,.584,.761),smoothstep(-w,.3+w,h)); o=mix(o,vec3(.029,.099,.325),smoothstep(.22-w,.8+w,h));
  float row=.5+.5*sin(t*9.+2.*sin(t*2.)), eave=smoothstep(-.04-w,w,h)*(1.-smoothstep(.1+.08*row-w,.13+.08*row+w,h)); vec3 d=vec3(.571,.323,.091); o=mix(o,d*mix(.25,.8,row),eave*.6*(1.-rough*.5)); o=mix(o,d*(.4+.7*smoothstep(-1.,-.1,h)),1.-smoothstep(-.06-w,w,h));
  float k=dot(v,vec3(-.5392,.5392,.6470)); return o+vec3(1.,.95,.84)*(mix(7.,1.6,rough)*smoothstep(.93-rough*.3,.985,k)+1.1*smoothstep(.6,.95,k))+vec3(1.,.93,.8)*1.6*(1.-rough)*smoothstep(.9,.97,cos(t*3.+.6))*smoothstep(.2,.3,h)*(1.-smoothstep(.5,.62,h)); }
#ifdef FAR
// 几米以外看：细纹装不进一格，凹处的黑、錾花的影子会把整面压暗、发褐、发麻；而且满屏都照细的算太贵。换成便宜的：只取一次图，花纹占多少照图里的金，凹凸照图里的法线，光和反光用简单的一份，亮和原来那件一致。
// FAR = [四面的光, 斜光, 反光]，FARGOLD 金的平均颜色；uMean：每一层花纹平均多凹、多少金
uniform vec2 uMean[8];
#ifdef PATINA
#define NEARBY vec2(15.,36.)
#define PLAIN .15
#define LEAF vec2(.10,.42)
#else
#define NEARBY vec2(9.,22.)
#define PLAIN .75
#define LEAF vec2(.3,.65)
#endif
vec3 envFar(vec3 v){ float h=v.y; vec3 o=mix(vec3(1.46,1.18,.80),vec3(.397,.584,.761),smoothstep(-.23,.53,h)); o=mix(o,vec3(.029,.099,.325),smoothstep(0.,1.,h)); o=mix(o,vec3(.48,.27,.076),(1.-smoothstep(-.29,.23,h))*.85); return o+vec3(3.4,3.2,2.9)*smoothstep(.75,.985,dot(v,vec3(-.5392,.5392,.6470))); }
vec3 afar(vec4 t,vec3 V,float d,vec3 dx,vec3 dy,vec2 ux,vec2 uy){
  int kind=int(vKind.x+.5); bool metal=kind==1||kind==7, ag=kind==8||kind==9; float shut=1.-vK.y, calm=.85*smoothstep(mix(9.,26.,vK.y),mix(26.,64.,vK.y),d); vec2 all=uMean[int(vKind.y+.5)]; float mean=mix(t.a,all.y,calm), deep=(t.b-all.x)*(1.-calm), m=smoothstep(.12,.88,mean), rich=1.-smoothstep(NEARBY.x,NEARBY.y,d), leafy=mix(m*.23,smoothstep(LEAF.x,LEAF.y,t.a),rich), cut=mix(1.,mix(.34,1.12,smoothstep(.1,.6,t.b)),rich*.85); // rich：不太远的，花还是金的、凹处还是深的，和细的那条接得上； 檐底、门洞里先静下来
  vec3 au=FARGOLD*mix(vec3(1.),vec3(1.,.80,.72),shut*rich), tint=vC*vC, G=normalize(vN); if(!gl_FrontFacing) G=-G; vec2 n=(t.xy*2.-1.)*(1.-calm); vec3 A=dx*uy.y-dy*ux.y,B=dy*ux.x-dx*uy.x; float turn=sign(ux.x*uy.y-uy.x*ux.y)*inversesqrt(max(dot(A,A),dot(B,B))+1e-20); if(kind!=3&&kind!=5&&kind!=6) G=normalize(G+(A*n.x+B*n.y)*turn*(kind==0?PLAIN:.75));
  vec3 a=metal?(kind==7?au*vec3(1.10,1.28,1.)+vec3(0.,0.,.07):au*mix(vec3(1.),vec3(1.08,1.22,1.6),m*.8))*cut:ag?mix(mix(vec3(.66,.69,.62),vec3(.34,.40,.52)*cut,shut*rich),au*cut,kind==9?leafy:0.):kind==2?mix(tint*(tint.b>tint.r*2.5&&tint.b>tint.g*1.5?mix(1.65,1.,rich):1.08),au*cut,leafy):kind==10?(vKind.y>4.5?mix(tint*1.25,au*.3,smoothstep(.1,.6,mean)):mix(tint*1.25,au,m*.6)):tint;
  a*=mix(clamp(1.+1.1*deep,.4,1.7),1.,rich*.85); float nl=max(dot(G,LAMP),0.), ao=mix(.62,1.,vK.x)*(1.-.45*shut); vec3 light=(mix(vec3(1.05,.97,.86),vec3(.92,1.,1.10),G.y*.5+.5)*FAR.x+vec3(1.,.92,.76)*FAR.y*nl*(1.-.8*shut))*ao*mix(vec3(1.),ag?vec3(.86,.80,.76):vec3(.86,.68,.46),shut*rich); // 门洞里只有灯的暖光
  if(kind==10) light=mix(light,vec3(1.),.75); if(kind==5||kind==6) light*=1.15; if(kind==6) light+=.9; vec3 e=envFar(reflect(-V,G));
  #ifdef PATINA
  if(rich>0.){ // 粗糙度有变化：磨亮的地方映出天、有亮边，暗哑的地方只有料的颜色；宝石、嵌金的柱身也有光泽
    vec2 q=GRAIN(wpos)*.31; float w=textureGrad(uCarve,vec3(q,0.),GRAIN(dx)*.31,GRAIN(dy)*.31).b, sheen=smoothstep(.40,.62,w)*rich, up=max(dot(G,normalize(LAMP+V)),0.); a*=1.+(.34*sheen-.17)*rich*(kind==0?.25:1.); if(kind==0) a*=mix(vec3(1.),vec3(1.38,1.14,.86),rich); /* 白阶：走近时和细的那条一样是暖白，不发麻 */ ao*=mix(1.,mix(.72,1.,smoothstep(.05,.45,t.b)),rich*float(kind==2||kind==5));
    if(kind==2||kind==5) return a*light+(e*(.05+.30*pow(1.-max(dot(G,V),0.),3.))+vec3(1.,.92,.78)*(kind==2?mix(.25,1.1,leafy):.8)*pow(up,mix(14.,70.,sheen))*mix(.25,1.,sheen)*(1.-.7*shut))*rich*ao;
  }
  #endif
  if(!metal&&!ag) return a*light+e*.03*FAR.z*ao;
  float near=rich*.55; return a*(light*(1.-near)+e*mix(FAR.z,1.15,near)*mix(1.,.62,shut)*ao+vec3(1.,.9,.7)*near*1.6*pow(max(dot(G,normalize(LAMP+V)),0.),18.)*mix(1.,.45,shut)); // 走近的金、银：少一点平光，多一点映出来的天和亮边，凹凸才立得起来
}
#endif
vec3 shine(Skin s,vec3 V){
  float shut=1.-s.sun; vec3 R=reflect(-V,s.N), e=envAt(R,s.rough)*.55*mix(.4,1.,s.ao)*mix(vec3(1.),vec3(.62,.52,.42),shut), soft=envAt(s.N,1.)*.55*(1.-.62*shut)+vec3(.30,.21,.115)*shut, // shut：门洞里、檐底下，照不到天光，只有灯的一点暖
     sky=mix(vec3(.716,.456,.223),vec3(.791,.871,1.),s.N.y*.5+.5)*.197; float nl=max(dot(s.N,LAMP),0.), fr=pow(1.-s.nv,5.), spec=lobe(s.N,normalize(LAMP+V),s.rough)*nl; vec3 lamp=vec3(1.,.838,.604)*(1.-.9*shut); bool gem=s.kind==5||s.kind==6;
  if(s.kind==8||s.kind==9){ float y=dot(e,vec3(.3,.5,.2)); y=y*mix(.55,1.35,smoothstep(.12,.75,y)); e=mix(mix(e,y*vec3(.90,.98,1.10),.85)*(1.+.5*shut)+vec3(.13,.145,.165)*shut*s.ao,e,s.gild); } // 银不染上天边的黄，明暗拉开
  vec3 light=(sky+soft*.8)*s.ao+lamp*.987*nl*mix(.55,1.,s.ao), stone=s.base*light+(gem?.09+.6*fr:.04+.5*fr)*(1.-s.rough)*e+lamp*spec*(gem?.35:.08), gold=s.base*(e*1.25+light*.24+lamp*spec*1.1)+fr*.2*(1.-s.rough)*e, c=mix(stone,gold,s.metal);
  if(s.kind==4) c+=satin(s,V,LAMP,lamp*1.1,e+.3);
  if(gem){ float k; vec3 f=within(s.N,V,k); float back=max(-dot(s.N,LAMP),0.); c=c*.5+s.tint*s.ao*(envAt(f,.1)*(.12+1.1*k*k*k)+.3*back); if(s.kind==6) c+=s.tint*.6; }
  if(s.kind==8||s.kind==9){ float top=max(c.r,max(c.g,c.b)); if(top>.75) c*=(.75+(top-.75)*.3)/top; } // 银正对着光也看得见錾花
  if(s.kind==10) c+=s.tint*(1.-s.gild)*.85;
  #ifdef FAR
    return c;
  #else
    return veil(c,wpos);
  #endif
}`;
const NEAR = [5, 7.5]; // 给了 far 的：几米以内照细的算，几米以外全用便宜的
const PLACES = { sky: [SKY, 'vec3(.86,.50,.165)'], sea: [SEA, 'vec3(.72,.34,.06)'], tushita: [TUSHITA, 'vec3(.74,.46,.15)'], traya: [TRAYA, 'vec3(.80,.44,.10)'] }; // 光、嵌的金

// 每一层花纹平均多凹（B）、多少金（A）
function averages(T, map) {
  const kept = map.userData ??= {}; if (kept.mean) return kept.mean; const { data, width: w, height: h, depth } = map.image;
  return kept.mean = Array.from({ length: 8 }, (_, k) => { let b = 0, a = 0, n = 0; if (k < depth) for (let i = k * w * h * 4, e = i + w * h * 4; i < e; i += 4 * 61) { b += data[i + 2]; a += data[i + 3]; n++; } return new T.Vector2(b, a).divideScalar(Math.max(1, n) * 255); });
}

const FARAWAY = `vec4 t=texture(uCarve,vec3(vU,floor(vKind.y+.5))); vec3 dx=dFdx(wpos),dy=dFdy(wpos), c=vec3(0.); vec2 ux=dFdx(vU),uy=dFdy(vU);
  float fine=1.-smoothstep(${NEAR[0].toFixed(1)},${NEAR[1].toFixed(1)},away); if(fine>0.) c=shine(skin(V,t,dx,dy,ux,uy),V)*fine; if(fine<1.) c+=afar(t,V,away,dx,dy,ux,uy)*(1.-fine); // 细雕花只在几米内算，其余走便宜的
  #ifdef HALO
  { float q=distance(vec3(abs(wpos.x),wpos.yz),HALO), w=exp(-q*q*.30)*(1.-vK.y), l=dot(c,vec3(.3,.5,.2)); if(int(vKind.x+.5)!=6) c=mix(c,vec3(1.7,.80,.20)*l,w*.9)+vec3(1.,.46,.09)*w*w*(.34+1.2*l)+vec3(1.,.50,.10)*exp(-q*q*1.5)*(1.-vK.y)*(.75+1.6*l); } // 灯龛里灯焰四周的一圈暖光：画在料上，不是真的灯
  #endif
  #ifdef GAIN
  c*=uGain;
  #endif
  c=veil(c,wpos);
  gl_FragColor=vec4(c,1.);`; // 有 far 的（南门、宫）用这几行
// air：景里的 GLSL（'sky' 用 yama-light.js 的 AIR，'sea' 用 naga-water.js 的 WATER + LIGHT，'tushita' 用 tushita-light.js 的 AIR，'traya' 用 traya-look.js 的 SKY 和雾）
// sheer：薄纱，透光（帐身），不写深度
// far：[四面的光, 斜光, 反光, 金的红, 绿, 蓝]，几米以外换成便宜的一条（只有忉利天的楼阁给；座、塔不给，照旧）
// uniforms.uGain：红绿蓝各乘多少，换上时和原来那份的平均颜色对齐；场景要才给
export function carveMaterial(T, { place, air, map, uniforms = {}, peel = false, fade = null, sheer = false, far = null, halo = null, patina = false }) {
  const sea = place === 'sea', mine = {}; for (const [k, v] of Object.entries(uniforms)) mine[k] = v; mine.peek ??= { value: new T.Vector4() }; mine.uCarve = { value: map }; if (far) mine.uMean = { value: averages(T, map) };
  const share = `varying vec3 wpos,vN,vC; varying vec2 vU,vK; flat varying vec2 vKind; ${sea ? 'varying vec4 vD,vW; ' : ''}`;
  const m = new T.ShaderMaterial({
    uniforms: Object.assign(mine, fade?.uniforms), side: T.DoubleSide, transparent: sheer, depthWrite: !sheer, defines: { ...(uniforms.uGain ? { GAIN: '' } : {}), ...(far ? { FAR: `vec3(${far.slice(0, 3).map((v) => v.toFixed(3)).join()})`, FARGOLD: `vec3(${far.slice(3).map((v) => v.toFixed(3)).join()})` } : {}), ...(halo ? { HALO: `vec3(${halo.map((v) => v.toFixed(2)).join()})` } : {}), ...(patina ? { PATINA: '' } : {}), ...(sheer ? { SHEER: '' } : {}), ...(peel ? { PEEL: '' } : {}), ...(fade ? { HERO: '', ...fade.defines } : {}) },
    vertexShader: `#define AT_VERTEX\n${share}attribute vec3 color; attribute vec4 aKind; ${fade?.vert.head ?? ''}${sea ? air : ''}
      void main(){ vec4 w=modelMatrix*vec4(position,1.); wpos=w.xyz; vN=mat3(modelMatrix)*normal; vC=color; vU=uv; vKind=aKind.xy; vK=aKind.zw/255.; ${sea ? 'Place s=place(wpos); vD=s.fire; vW=s.way; ' : ''}gl_Position=projectionMatrix*viewMatrix*w; ${fade?.vert.body ?? ''} }`, // 换完的一边由 fade 把 gl_Position 收到画面外，所以放在最后
    fragmentShader: `precision highp sampler2DArray; ${share}uniform vec4 peek; ${uniforms.uGain ? 'uniform vec3 uGain; ' : ''}${fade?.frag.head ?? ''}${air}\nconst vec3 GILT=${PLACES[place][1]};\n${SKIN}${PLACES[place][0]}
      void main(){ ${fade?.frag.body ?? ''}
        #ifdef PEEL
          if(wpos.y>peek.y-1.9){ ${PEEK} }
        #endif
        vec3 V=cameraPosition-wpos; float away=length(V); V/=away;
        #ifdef SHEER
          vec3 N=normalize(vN); float side=abs(dot(N,V)); if(dot(N,V)<0.) N=-N; gl_FragColor=vec4(veil(vC*vC*(around(N)+.55),wpos),.30+.30*pow(1.-side,1.5));
        #else
        ${far ? FARAWAY : 'gl_FragColor=vec4(shine(skin(V),V),1.);'}
        #endif
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  m.name = 'carve'; return m;
}

// 数字 → 画面：parts 一件一个 mesh，全部原点相同；peel 是会挡住人的那几件的名字
// 交叠完了：fade 的、挡人的洞都还写在着色器里，显卡就不能先比深度，一格多 0.5 到 2.5 毫秒。group.userData.settle(true) 换成没有洞的一份；
// peel 的那几件，真挡在镜头和人之间（blocks 说）才换回有洞的：group.userData.clear(镜头, 人)，每一格叫一次。编译用的几件在 group.userData.also
export function assemble(T, made, { name, place, air, uniforms, peel = [], sheer = [], fade = null, low = false, far = null, halo = null, patina = false, blocks = () => true }) {
  const map = layered(made.map, low ? 2 : 8);
  const group = new T.Group(), kinds = new Map(), mat = (p, thin) => { const k = `${p}${thin}`; if (!kinds.has(k)) kinds.set(k, carveMaterial(T, { place, air, map, uniforms, peel: p, fade, sheer: thin, far, halo, patina })); return kinds.get(k); }; group.name = name;
  for (const [k, p] of Object.entries(made.parts)) {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p.position, 3)); g.setAttribute('normal', new T.BufferAttribute(p.normal, 3, true)); g.setAttribute('uv', new T.BufferAttribute(p.uv, 2)); g.setAttribute('color', new T.BufferAttribute(p.color, 3, true)); g.setAttribute('aKind', new T.BufferAttribute(p.kind, 4)); g.setIndex(new T.BufferAttribute(p.index, 1)); g.computeBoundingSphere(); g.computeBoundingBox();
    const o = new T.Mesh(g, mat(peel.includes(k), sheer.includes(k))); if (sheer.includes(k)) o.renderOrder = 2; o.name = `${name}-${k}`; group.add(o);
  }
  const also = [], calm = new Map(); let full = false;
  if (fade) for (const o of group.children) if (!o.material.transparent) { const hole = peel.includes(o.name.slice(name.length + 1)), like = (p) => { const k = 'calm' + p; if (!kinds.has(k)) { kinds.set(k, carveMaterial(T, { place, air, map, uniforms, peel: p, far, halo, patina })); } const m = kinds.get(k), q = new T.Mesh(o.geometry, m); q.position.copy(o.position); also.push(q); return m; }; calm.set(o, { fade: o.material, solid: like(false), hole: hole && like(true) }); }
  const wear = (camera, focus) => { let shut = null; for (const [o, m] of calm) o.material = !full ? m.fade : m.hole && (shut ??= !camera || blocks(camera, focus)) ? m.hole : m.solid; };
  group.userData.also = also; group.userData.settle = (on) => { full = on; wear(); }; group.userData.clear = (camera, focus) => { if (full) wear(camera, focus); };
  group.userData.textures = [map]; group.userData.dispose = () => { for (const o of group.children) o.geometry.dispose(); for (const m of kinds.values()) m.dispose(); map.dispose(); }; return group;
}
