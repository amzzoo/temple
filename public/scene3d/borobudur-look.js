// 静山寺 · 婆罗浮屠的光、天、材质（#778）。摆放见 borobudur-scene.js，依据见 docs/sutra/places/borobudur.md。
// 光跟着人走：到的时候天还没亮，东边一条红，塔是一个青灰的影子，四百多个小龛里各有一点暖光；一层层绕上去，天一点点亮；上到圆台，太阳出来，雾是金的。上去以后再下来，天就一直亮着。
// 新凿的安山岩：浅灰、发涩，一块块之间只有细缝，不涂白、不上彩。山的方位、高低照实地算，天边以下的平原不建几何，照视线打到平地上的那一点画。
import * as T from '../vendor/three.module.min.js';
import { TABLE } from './samye-kit.js';
import { FADED } from './ajanta-fade.js';
import { CONTACT } from './ground-shadow.js';
import { reseed, rnd } from './foguang-kit.js';
import { COURT, ROAD } from '../shared/borobudur.js';

const AZ = 110 * Math.PI / 180, ALT = 12 * Math.PI / 180; // 太阳刚离开地平线；天上那团光、照石头的光、影子都从这里来
export const SUN = new T.Vector3(Math.sin(AZ) * Math.cos(ALT), Math.sin(ALT), -Math.cos(AZ) * Math.cos(ALT)).normalize();
export const DENSE = .0031, PLAIN = -15, EDGE = 250; // 雾；平原多低；地面的几何铺到多远，再过去是画的
const f = (v) => v.toFixed(4);
const NOISE = 'uniform sampler2D specks; float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return textureLod(specks,(i+f+.5)/256.,0.).r;} float fb(vec2 p){return ns(p)*.55+ns(p*2.1+7.)*.3+ns(p*4.3+3.)*.15;}\n';
// 克杜平原：水田一格格、田埂、椰子和杂树的林子、雾。天上那一层和近处的地面共用，接得上
const FIELD = `
uniform float dawn, tick;
vec3 field(vec2 p,float w){ // w：一个像素多大
  float fine=1.-smoothstep(2.,26.,w); vec2 b=p+vec2(ns(p*.011),ns(p*.013+40.))*34., g=b/vec2(46.,29.); g.x+=.41*floor(g.y); float one=h21(floor(g)), hedge=smoothstep(.07,.02,min(min(fract(g.x),1.-fract(g.x)),min(fract(g.y),1.-fract(g.y))))*fine;
  vec3 rice=mix(vec3(.118,.170,.060),vec3(.205,.215,.090),smoothstep(.2,.8,one)), wet=mix(vec3(.20,.23,.27),vec3(.62,.50,.38),dawn)*.9, c=mix(rice,wet,step(.80,one)*.75*fine); c=mix(vec3(.150,.185,.080),c,fine); c=mix(c,vec3(.085,.110,.048),hedge*.8);
  float wood=smoothstep(.50,.60,ns(p*.0105+9.)*.62+ns(p*.031)*.38); return mix(c,vec3(.048,.070,.034)*(.75+.7*mix(.5,ns(p*.16),fine)),wood*.94); }
float veil(vec2 p){ return smoothstep(.34,.66,ns(p*vec2(.0068,.0040)+vec2(tick*.006,3.))*.6+ns(p*vec2(.0170,.0105)+vec2(tick*.011,0.))*.4); } // 贴着田的雾
vec3 glowing(vec3 haze,vec2 dir){ return mix(haze,mix(vec3(.74,.300,.155),vec3(1.10,.575,.235),dawn),pow(max(0.,dot(normalize(dir),vec2(${f(SUN.x / Math.hypot(SUN.x, SUN.z))},${f(SUN.z / Math.hypot(SUN.x, SUN.z))}))*.5+.5),3.2)*.80); } // 天边的颜色：朝太阳那边暖
`;

// 天色：dawn 从 0（天将亮）到 1（日出）
const mixc = (a, b) => (t, out) => out.setRGB(...a.map((v, i) => v + (b[i] - v) * t));
// 光的强弱（#787）：天亮以后主光 key 比天光 air 强，石头才一面暖亮、一面冷暗；lamp 是天亮时龛里那点光剩多少
export const MOOD = { key: 7.5, air: 1.61, lamp: .12, exposure: 1.0 };
export const TINT = { haze: mixc([.180, .212, .310], [.60, .535, .490]), sky: mixc([.40, .52, .80], [.50, .66, 1.0]), ground: mixc([.20, .20, .22], [.40, .32, .25]), east: mixc([.30, .185, .15], [.34, .20, .10]) };

export function sky(U, low) {
  const m = new T.Mesh(new T.SphereGeometry(300, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { specks: U.specks, dawn: U.dawn, tick: U.tick, haze: U.haze },
    vertexShader: 'varying vec3 r; void main(){ r=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 r; uniform vec3 haze; ${NOISE}${FIELD}
      #define LAYERS ${low ? 4 : 5}
      #define LAYSTEP ${low ? '.50' : '.59'}
      float cone(float a,float c,float H,float w){ float d=abs(mod(a-c+3.14159,6.28318)-3.14159)/w; return H*max(0.,exp(-d*1.15)*1.06-.06-.10*smoothstep(.10,.0,d)); } // 火山：上陡下缓，尖上缺一点
      void main(){ vec3 v=normalize(r); float h=v.y, az=atan(v.x,-v.z), up=mix(-.05,${f(SUN.y)},smoothstep(.28,.92,dawn)); vec3 s=normalize(vec3(${f(SUN.x)},up,${f(SUN.z)})); float side=max(0.,dot(normalize(v.xz),normalize(s.xz))*.5+.5), warm=pow(side,3.2);
        vec3 zen=mix(vec3(.055,.090,.190),vec3(.150,.265,.480),dawn), mid=mix(vec3(.140,.180,.310),vec3(.415,.470,.560),dawn), rim=mix(vec3(.74,.300,.155),vec3(1.10,.575,.235),dawn), low=mix(haze,rim,warm*.80), c;
        c=mix(low,mix(mid,rim*vec3(.86,.80,.84),warm*.55),smoothstep(.0,.17,h)); c=mix(c,zen,smoothstep(.10,.85,h)); c=mix(c,mix(vec3(.30,.235,.33),vec3(.62,.46,.50),dawn),(1.-side)*.5*smoothstep(.03,.14,h)*smoothstep(.38,.16,h)); // 西边天上一条粉紫
        vec2 q=v.xz/(max(h,.02)+.16); float cl=ns(q*vec2(1.3,4.6)+vec2(tick*.012,3.))*.55+ns(q*vec2(3.7,11.)+9.)*.30+ns(q*vec2(9.,23.)+4.)*.15; c=mix(c,mix(mix(vec3(.19,.17,.25),vec3(.74,.60,.58),dawn),rim*1.25,pow(side,2.)),smoothstep(.52,.80,cl)*.62*smoothstep(.02,.10,h)*smoothstep(.75,.25,h));
        // 太阳：没有边的一团暖光，贴着地平线，下半边化在雾里，几缕薄雾横着穿过去
        { vec3 o=v-s; float wide=length(vec3(o.x*.80,o.y*1.25,o.z*.80)), sunk=smoothstep(-.015,.105,h), thin=1.-.50*smoothstep(.42,.72,ns(vec2(az*9.+tick*.01,h*95.))); c*=mix(vec3(1.),vec3(1.02,.80,.54),exp(-wide/.24)*.75*dawn); c+=((vec3(1.,.56,.20)*exp(-wide*wide/.0022)*.80+vec3(1.,.72,.36)*exp(-wide*wide/.00034)*.62)*mix(.25,1.,sunk)*thin+vec3(1.,.52,.18)*(exp(-wide/.115)*.36+exp(-wide/.42)*.20))*(.35+.65*dawn)*smoothstep(-.05,.03,up); }
        // 山：默拉皮（东偏北，尖上一缕烟）、默巴布、松宾、辛多罗，南边一道门诺勒山
        float rough=(ns(vec2(az*38.,2.))-.5)*.010+(ns(vec2(az*121.,5.))-.5)*.0035, far1=max(max(cone(az,1.300,.121,.135),cone(az,.995,.116,.185)),max(cone(az,-.541,.134,.150),cone(az,-.600,.092,.130)));
        float south=smoothstep(3.0,3.5,mod(az+6.28318,6.28318))*smoothstep(4.95,4.5,mod(az+6.28318,6.28318)), near1=.086*south*(.55+.65*ns(vec2(az*7.,8.)))+rough*1.3*south, hills=.010+.012*ns(vec2(az*9.,31.)); far1+=rough*smoothstep(.02,.08,far1);
        float e=fwidth(h)*1.2+1e-5; vec3 blue=mix(vec3(.085,.105,.175),vec3(.300,.335,.430),dawn); blue=mix(blue,rim*.42,warm*.45); float rib=.90+.22*ns(vec2(az*90.+h*60.,h*34.)); // 山腰的沟
        { float d=mod(az-1.300+3.14159,6.28318)-3.14159, y=h-.112, bend=d-.55*y-.10*sqrt(max(0.,y))-.02*(ns(vec2(y*70.-tick*.3,3.))-.5); float sm=exp(-pow(bend/(.004+.20*max(0.,y)),2.))*smoothstep(-.004,.006,y)*smoothstep(.10,.0,y); c=mix(c,mix(vec3(.30,.27,.33),vec3(1.10,.80,.58),dawn),sm*.75*(.6+.6*ns(vec2(d*160.,y*120.-tick*.5)))); }
        c=mix(c,mix(blue*rib,low,.18+.72*smoothstep(.095,.0,h)),smoothstep(e,-e,h-far1)*step(.0005,far1)); c=mix(c,mix(blue*.62*rib,low,.14+.78*smoothstep(.062,.0,h)),smoothstep(e,-e,h-near1)*south); c=mix(c,mix(blue*.7,low,.62),smoothstep(e,-e,h-hills)*.8);
        if(h<.004){ float t=(cameraPosition.y+${f(-PLAIN)})/max(-h,.0011); vec2 p=cameraPosition.xz+v.xz*t; float w=t*t*fwidth(h)/(cameraPosition.y+${f(-PLAIN)})*.35+.02, base=exp(-pow(min(t,${EDGE}.)*${f(DENSE)},2.)), hz=1.-base*exp(-max(0.,t-${EDGE}.)*.00085);
          vec3 g=field(p,w)*mix(vec3(.30,.36,.52),vec3(1.02,.90,.76),dawn)*1.15; g=mix(g,low*1.06,veil(p)*.86*smoothstep(90.,420.,t)); g=mix(g,low,hz); c=mix(c,g,smoothstep(.004,-.002,h)); }
        // 一层层的低雾：从远到近几道，每道先是露出来的树梢、小丘，底下化进雾里，雾再散开，看得见一点田
        if(h<.05&&h>-.22){ float eyeH=cameraPosition.y+${f(-PLAIN)}, th=h/length(v.xz), px=fwidth(th)*1.2+1e-5; vec2 dir=normalize(v.xz);
          for(int i=0;i<LAYERS;i++){ float n=float(i), D=3000.*pow(LAYSTEP,n); vec2 p=cameraPosition.xz+dir*D; float y=th*D+eyeH, a=ns(p*.0031+n*17.), hill=26.*smoothstep(.50,.90,a)*(1.+D*.0006), crown=(5.+D*.0022)*ns(p*(46./D)+n*5.)+(3.+D*.0012)*ns(p*(150./D)+n*9.);
            float tall=hill+2.+crown, wood=smoothstep(.30,.46,ns(p*.0056+n*29.)*.6+a*.4), edge=px*D, tree=smoothstep(edge,-edge,y-tall)*smoothstep(-4.,1.,y)*wood, drift=ns(p*.0043+vec2(tick*.008,n*13.)), top=3.+hill*.45+9.*drift;
            vec3 dim=mix(mix(vec3(.050,.066,.080),vec3(.120,.125,.088),dawn),low,(1.-exp(-D*.00062))*.86); c=mix(c,dim,tree); c=mix(c,mix(low,haze,.18)*1.07,smoothstep(top+4.,top-5.,y)*smoothstep(-34.,-3.,y)*(.62+.36*drift)); } }
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); m.name = 'sky'; m.frustumCulled = false; return m;
}
// 平地上的雾：几片横着的，正对着塔，软边，慢慢飘，只在塔外低处。rows：[x, y, z, 宽, 高, 四点的地面高]，挨着地的那一边也化开，不会切出一条线
export function mist(U, rows) {
  const g = new T.PlaneGeometry(1, 1), foot = new T.InstancedBufferAttribute(new Float32Array(rows.flatMap((r) => r[5])), 4); g.setAttribute('foot', foot);
  const m = new T.InstancedMesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { specks: U.specks, dawn: U.dawn, tick: U.tick, haze: U.haze },
    vertexShader: 'attribute vec4 foot; varying vec2 u; varying vec3 w; varying vec4 low4; varying float id; void main(){ u=uv; low4=foot; id=instanceMatrix[3].x*.13+instanceMatrix[3].z*.07; w=(instanceMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: `varying vec2 u; varying vec3 w; varying vec4 low4; varying float id; uniform float dawn,tick; uniform vec3 haze; ${NOISE} void main(){ float k=u.x*3., land=mix(mix(low4.x,low4.y,clamp(k,0.,1.)),mix(low4.z,low4.w,clamp(k-2.,0.,1.)),clamp(k-1.,0.,1.)); vec2 e=abs(u*2.-1.); float a=(1.-smoothstep(.2,1.,e.x))*(1.-smoothstep(.0,1.,u.y))*smoothstep(.2,4.5,w.y-land), n=ns(vec2(u.x*5.+id+tick*.05,u.y*2.+id))*.6+ns(vec2(u.x*13.-tick*.06,u.y*5.+id))*.4; a*=smoothstep(.25,.75,n); vec3 v=normalize(w-cameraPosition); float warm=pow(max(0.,dot(normalize(v.xz),vec2(${f(SUN.x)},${f(SUN.z)}))*.5+.5),3.2); gl_FragColor=vec4(mix(haze,mix(vec3(.74,.30,.155),vec3(1.10,.60,.27),dawn),warm*.66)*1.06,a*.85*smoothstep(14.,60.,distance(w,cameraPosition)));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }), rows.length), o = new T.Object3D(); rows.forEach(([x, y, z, a, b], i) => { o.position.set(x, y, z); o.rotation.y = Math.atan2(x, z); o.scale.set(a, b, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.name = 'mist'; m.frustumCulled = false; return m;
}

// 叶子的图，四格横排：椰子的一片大叶、一团树叶、草、（空）
function leaves(H) {
  const W = H * 4, px = new Uint8Array(W * H * 4); for (let i = 0; i < W * H; i++) px.set([110, 110, 110, 0], i * 4); reseed(778);
  const dot = (c, x, y, v) => { x = Math.round(x); y = Math.round(y); if (x < 1 || y < 1 || x > H - 2 || y > H - 2) return; v = Math.min(255, v); px.set([v, v, v, 255], (y * W + c * H + x) * 4); }, S = H / 128;
  const leaf = (c, x, y, a, l, w, v) => { for (let t = 0; t < l; t += .6) { const k = t / l, q = w * Math.sin(Math.PI * Math.min(1, .1 + k * .9)) ** .7; for (let d = -q; d <= q; d += .7) dot(c, x + Math.cos(a) * t - Math.sin(a) * d, y + Math.sin(a) * t + Math.cos(a) * d, v * (Math.abs(d) < .7 ? 1.2 : d > 0 ? 1.06 : .86)); } };
  for (let i = 0; i < 46; i++) { const y = (4 + i * 2.5) * S, k = i / 46, l = 60 * S * Math.sin(Math.PI * (.16 + .80 * k)) ** .7, v = 120 + 90 * rnd(); for (const s of [-1, 1]) leaf(0, H / 2, y, Math.PI / 2 - s * (1.12 - .5 * k), l, 1.5 * S, v); } for (let y = 0; y < H; y++) for (let d = -1; d <= 1; d++) dot(0, H / 2 + d * S, y, 190); // 羽状的叶，中间一根筋
  for (let i = 0; i < 96; i++) { const a = i * 2.39996, r = 52 * S * Math.sqrt((i + .5) / 96); leaf(1, H / 2 + Math.cos(a) * r * .92, H / 2 + Math.sin(a) * r * .92, a + 2 * rnd() - 1, (10 + 6 * rnd()) * S, 4.2 * S, 104 + 116 * rnd()); }
  for (let i = 0; i < 60; i++) { const x = (30 + 68 * rnd()) * S, tilt = (x - H / 2) * 1.0 + (rnd() - .5) * 40 * S, l = (50 + 70 * rnd()) * S; for (let t = 0; t < 1; t += .006) for (let d = 0; d < 2 * S * (1 - t) + .6; d++) dot(2, x + tilt * t * t + d, 1 + l * t, 96 + 130 * t); }
  const t = new T.DataTexture(px, W, H); Object.assign(t, { magFilter: T.LinearFilter, minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true }); return t;
}

export function materials(low) {
  const own = [], all = [], specks = new T.DataTexture(Uint8Array.from(TABLE, (v) => v * 255), 256, 256, T.RedFormat); Object.assign(specks, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, magFilter: T.LinearFilter, minFilter: T.LinearFilter, needsUpdate: true });
  const blank = new T.DataTexture(new Uint8Array([128, 128, 70, 255]), 1, 1), leafMap = leaves(low ? 128 : 256); blank.needsUpdate = true; own.push(specks, blank, leafMap);
  const U = { tick: { value: 0 }, dawn: { value: 0 }, haze: { value: new T.Color() }, east: { value: new T.Color() }, lamp: { value: 1 }, relief: { value: blank }, done: { value: 0 }, specks: { value: specks }, peek: { value: new T.Vector4() }, tune: { value: new T.Vector4(1, 1, 1, 1) }, feet: { value: blank }, feetAt: { value: new T.Vector4(0, 0, 1, 1) }, footing: { value: 0 } };
  const shade = (m, key, { vhead = '', vert = '', head = '', cut = '', body = '', bump = '', after = '', glow = '' }) => {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U); s.vertexShader = 'varying vec3 wpos; varying vec3 wn0; varying vec2 uv0;\n' + vhead + s.vertexShader.replace('#include <project_vertex>', `${vert}\n#include <project_vertex>\nvec4 wp=vec4(transformed,1.); vec3 wn_=objectNormal;\n#ifdef USE_INSTANCING\nwp=instanceMatrix*wp; wn_=mat3(instanceMatrix)*wn_;\n#endif\nwpos=wp.xyz; wn0=wn_; uv0=uv;`);
      s.fragmentShader = `varying vec3 wpos; varying vec3 wn0; varying vec2 uv0; uniform vec3 east,haze; uniform float lamp;\n${NOISE}${FIELD}${head}` + s.fragmentShader.replace('#include <map_fragment>', `${cut}\n#include <map_fragment>`).replace('#include <color_fragment>', body).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${bump}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${glow}`).replace('#include <aomap_fragment>', after);
    }; m.customProgramCacheKey = () => 'borobudur-' + key; all.push(m); return m;
  };
  const lambert = (o) => new T.MeshLambertMaterial({ vertexColors: true, ...o });
  // 天光：occ 是顶点上记的，东边那一片亮的天从侧面照过来，浮雕才有深浅
  const AIR = (k = '') => `{ vec3 w=inverseTransformDirection(normal,viewMatrix); float o=pow(occ,2.3)${k}; reflectedLight.indirectDiffuse*=o; reflectedLight.indirectDiffuse+=diffuseColor.rgb*east*max(0.,dot(w,vec3(.80,.52,.30))+.12)*o*.42; }`;
  // 外面的地和草木：远了化进天边同一种颜色里，和天上画的平原接得上
  const FAR = `{ float t=distance(cameraPosition,wpos)*${f(DENSE)}, k=exp(-t*t); reflectedLight.directDiffuse*=k; reflectedLight.indirectDiffuse*=k; totalEmissiveRadiance=totalEmissiveRadiance*k+glowing(haze,wpos.xz-cameraPosition.xz)*(1.-k); }`;
  const STONE = { vhead: 'attribute vec4 cell; varying vec4 vCell;\n', vert: 'vCell=cell;', head: CONTACT + 'varying vec4 vCell; uniform vec4 tune,feetAt; uniform sampler2D feet; uniform float footing; uniform sampler2D relief; uniform float done; vec3 tn=vec3(0.,0.,1.); float hollow=1.; vec3 push=vec3(0.);\n', body: `
float occ=vColor.g; vec3 N0=normalize(wn0); float dist=distance(cameraPosition,wpos), near_=1.-smoothstep(5.,20.,dist); bool lie=N0.y>.72, plain=vCell.w<.5; vec2 q=lie?wpos.xz:uv0, pair=lie?vec2(2.04,1.28):vec2(1.32,.464), g=q/pair;
// 两层一组、两块一组，分界偏一点：石块有大有小，层有高有低，不是一格格
float ry=floor(g.y), cy=.5+(h21(vec2(ry,41.))-.5)*.28, fy=fract(g.y), hi=step(cy,fy), row=ry*2.+hi, hy=mix(cy,1.-cy,hi); g.x+=fract(sin(row*12.9898)*437.58); float rx=floor(g.x), cx=.5+(h21(vec2(rx+5.,row))-.5)*.46, fx=fract(g.x), rt=step(cx,fx), hx=mix(cx,1.-cx,rt);
vec2 id=vec2(rx*2.+rt,row), size=vec2(hx,hy)*pair, fr=vec2((fx-rt*cx)/hx,(fy-hi*cy)/hy), d=min(fr,1.-fr)*size; float one, two, px=length(vec2(length(dFdx(q)),length(dFdy(q))))*.7;
if(vCell.w>.2&&vCell.w<.5){ vec2 at=vCell.z>1.5?vec2(.5):vCell.xy; id=floor(at)+vec2(31.,7.); fr=fract(at); size=vec2(.55,.185); d=min(fr,1.-fr)*size; } // 这一件自己说石缝在哪里
one=h21(id+vec2(3.,17.)); two=h21(id+vec2(29.,5.));
float big=ns(q*.55+(lie?20.:0.))*.62+ns(q*1.3+7.)*.38, mid=ns(q*3.1+5.), nick=ns(q*13.+one*9.), chip=near_*.011*smoothstep(.56,.84,nick), joint=(1.-smoothstep(.0015,.0065+px*.9,min(d.x,d.y)-chip))*(1.-smoothstep(.03,.15,px));
float knock=h21(id*3.+step(.5,fr)+vec2(11.,2.)), gone=near_*step(.80,knock)*smoothstep(.030+.20*(knock-.80),.018,d.x+d.y*1.3+(nick-.5)*.026); // 棱上的小缺口、角上磕掉的一点（凿和搬的时候碰的，新茬，没有风化）
vec3 c=mix(vec3(.258,.262,.266),vec3(.374,.368,.353),one*.80+big*.20)*(.84+.30*big)*(.93+.14*mid)*(1.-.15*step(.88,two)); tn.xy+=(vec2(one,two)-.5)*.11*(1.-smoothstep(18.,55.,dist)); c=mix(c,vec3(.375,.345,.300)*(.8+.4*mid),smoothstep(.80,.96,h21(id+7.))*.42); c*=lie?mix(vec3(1.),vec3(.97,.94,.90),smoothstep(.4,.7,big)):vec3(1.);
if(near_>0.){ float gr=ns(q*47.), po=ns(q*39.+31.); c*=1.+near_*((gr-.5)*.30+(ns(q*vec2(17.,71.))-.5)*.10); c*=1.-near_*.26*smoothstep(.84,.95,po); c=mix(c,vec3(.56,.55,.53),near_*.40*smoothstep(.86,.95,ns(q*63.+9.))); vec2 e=(1.-smoothstep(vec2(0.),vec2(.016),d))*sign(fr-.5)*.42+gone*sign(fr-.5)*.38; c*=1.-.24*gone; tn.xy+=near_*(e${low ? '' : '+vec2(ns(q*47.+vec2(.6,0.))-gr,ns(q*47.+vec2(0.,.6))-gr)*.16'}); }
if(vCell.z>1.5){ // 石狮的螺卷（2）和眼（3）：螺旋的沟、眼珠，不用图，照这一片自己的坐标算
 vec2 s=vCell.xy, sx=dFdx(s), sy=dFdy(s); float r=length(s)+1e-4, k, wide=max(length(sx),length(sy)), cut, dr; vec2 up;
 if(vCell.z<2.5){ float w=6.28318*(r*1.75)-atan(s.y,s.x), e=1.-smoothstep(.86,1.,r); cut=.5-.5*cos(w); dr=-sin(w)*.0050*e; up=dr*(11.*s/r-vec2(-s.y,s.x)/(r*r+.012)); k=1.-smoothstep(.10,.34,wide); }
 else { float a=(r-.50)/.075; cut=max(.7*exp(-a*a),1.-smoothstep(.12,.26,r)); up=s/r*.0075*2.*a/.075*exp(-a*a); k=1.-smoothstep(.10,.40,wide); }
 vec3 p1=dFdx(wpos), p2=dFdy(wpos), r1=cross(p2,N0), r2=cross(N0,p1); float det=dot(p1,r1); push=(r1*dot(up,sx)+r2*dot(up,sy))*k/(abs(det)<1e-12?1e-12:det); push*=min(1.,1.3/max(length(push),1e-4)); hollow=1.-.45*cut*k; c*=1.-.22*cut*k; }
else if(abs(vCell.z)>.5){ vec2 at=vCell.xy;
${low ? '' : ' if(dist<9.){ vec3 V=normalize(cameraPosition-wpos), R=normalize(cross(vec3(0.,1.,0.),N0)); at+=vec2(dot(V,R)*sign(vCell.z),V.y)/max(.40,dot(V,N0))*(texture2D(relief,at).b-.42)*.0032*done; }'}
 vec4 t=texture2D(relief,at); float soft_=abs(vCell.z)>.9?1.:.93; vec2 k=(t.xy*2.-1.)*vec2(sign(vCell.z),1.)*done*soft_; float away=1.-smoothstep(14.,46.,dist); tn=vec3(tn.xy*.6+k*1.05*(.35+.65*away),sqrt(max(.06,1.-dot(k,k)))); hollow=mix(1.,t.a,done*.92*soft_); c*=mix(1.,.76+.50*t.b,done*soft_); joint*=.55; }
c*=1.-.40*joint; if(!plain) c=vec3(.34);
diffuseColor.rgb=c*mix(1.,occ,.35);`,
  bump: '{ vec3 R=lie?vec3(1.,0.,0.):normalize(cross(vec3(0.,1.,0.),N0)+vec3(1e-5,0.,0.)), B=lie?vec3(0.,0.,1.):cross(N0,R); vec3 w=normalize(R*tn.x+B*tn.y+N0*tn.z-push); if(plain) normal=normalize((viewMatrix*vec4(w,0.)).xyz); }',
  // 龛里、漏孔塔里的那点光：越靠近越亮。远处的漏孔塔，孔是画的；从近处的孔看进去，对面那一面壁上的孔也是画的，透进外面的天光
  glow: `if(!plain){ vec3 fire=vec3(1.,.60,.27)*lamp; if(vCell.w<1.5) diffuseColor.rgb*=.22, totalEmissiveRadiance+=fire*(1.10*exp(-uv0.x*uv0.x*5.5)+.05); else if(vCell.w<2.5){ float lay=floor(uv0.y+.001); vec2 e=vec2(fract(uv0.x+mod(lay,2.)*.5),fract(uv0.y))-.5; float in_=vCell.w>2.15?max(abs(e.x)/.285,abs(e.y)/.40):abs(e.x)/.372+abs(e.y)/.455, a=fwidth(in_); float k=smoothstep(1.+a,1.-a,in_)*(1.-.5*smoothstep(.4,1.2,a)); diffuseColor.rgb=mix(c*mix(1.,occ,.35),vec3(.05),k); totalEmissiveRadiance+=fire*k*(.62-.16*lay); } else if(vCell.w<3.5){ diffuseColor.rgb=c*.9; totalEmissiveRadiance+=fire*.30*smoothstep(.37,.18,uv0.x); } else { float lay=floor(uv0.y+.001); vec2 e=vec2(fract(uv0.x+mod(lay,2.)*.5),fract(uv0.y))-.5; float in_=vCell.w>4.15?max(abs(e.x)/.285,abs(e.y)/.40):abs(e.x)/.372+abs(e.y)/.455, a=fwidth(in_), k=lay>3.5?0.:smoothstep(1.+a,1.-a,in_)*(1.-.5*smoothstep(.4,1.2,a)); diffuseColor.rgb=mix(c*.8,vec3(0.),k); totalEmissiveRadiance+=mix(fire*(.62*exp(-uv0.y*.62)+.04),haze*.95,k); } }`,
  after: AIR('*hollow') + ' reflectedLight.directDiffuse*=mix(1.,hollow,.45)*mix(1.,smoothstep(.62,1.,occ),.62); if(!lie){ float m_=max(abs(wpos.x),abs(wpos.z)); if(m_>48.6){ vec3 w_=m_>58.?vec3(0.,1.30,1.):m_>52.?vec3(1.76,1.44,1.):vec3(4.04,2.52,1.7); float e_=wpos.y-w_.x, u_=w_.y-e_, k_=(1.-.50*exp(-max(e_,0.)/.24))*(1.-.62*step(0.,u_)*exp(-u_/.30*w_.z/1.7)); reflectedLight.directDiffuse*=k_; reflectedLight.indirectDiffuse*=mix(1.,k_,.7); } } if(lie){ float d_=max(apart(feet,feetAt,wpos.xz),0.); vec3 g=mix(vec3(1.),vec3(1.-min(.88,.58*exp(-d_/.13)+.42*exp(-pow(d_/1.1,1.25)))),smoothstep(-.12,.02,apart(feet,feetAt,wpos.xz))*footing*tune.y); reflectedLight.directDiffuse*=g; reflectedLight.indirectDiffuse*=g; }' };
  const stone = shade(lambert({ shadowSide: T.DoubleSide }), 'stone' + low, STONE), stoneCut = shade(lambert({ shadowSide: T.DoubleSide }), 'cut' + low, { ...STONE, vhead: STONE.vhead + FADED.vhead, vert: STONE.vert + FADED.vert, head: STONE.head + FADED.head, cut: FADED.peek });
  // 地：近处的草坡、土路，远了就是 field() 那一片田。颜色 r 路、g 天光、b 离塔近（修过的草地）
  const soil = shade(lambert({ fog: false }), 'soil', { body: `
float occ=vColor.g, dist=distance(cameraPosition,wpos), near_=1.-smoothstep(10.,50.,dist); vec2 q=wpos.xz; float a=fb(q*.21), b=ns(q*1.7), s=ns(q*7.3), w=length(vec2(length(dFdx(q)),length(dFdy(q))));
// 路边：踩出来的，草稀、矮、发黄，边是破的；离开路才是草坡。草坡上一片深一片浅，草尖有露水，斜着看发灰亮
float way=step(${f(COURT)},q.x)*(1.-smoothstep(170.,300.,q.x)), lane=q.y+.7*sin(q.x*.055), off=abs(lane)-.7*sin(lane*.3)-${f(ROAD.half)}+(fb(q*.31)-.5)*2.8+(s-.5)*.6*near_, bare=smoothstep(.45,-.60,off)*way, worn=smoothstep(4.6,.0,off)*way*(1.-bare), mead=ns(q*.083+11.), dew=pow(1.-abs(dot(normalize(cameraPosition-wpos),normalize(wn0))),2.5);
vec3 far_=field(q,w), sod=mix(mix(vec3(.108,.134,.060),vec3(.226,.208,.112),smoothstep(.30,.72,a)),vec3(.180,.182,.122),smoothstep(.45,.75,mead)*.8)*(.70+.42*b+.30*s*near_), dirt=mix(vec3(.215,.165,.112),vec3(.330,.262,.185),b)*(.80+.40*mix(.5,s,near_)); sod*=1.+near_*((ns(q*vec2(29.,17.))-.5)*.55+(ns(q*61.)-.5)*.30); dirt*=(1.-.13*near_*smoothstep(.62,.86,ns(q*19.)))*(.90+.20*smoothstep(2.2,.3,abs(lane)));
sod=mix(sod,vec3(.215,.186,.120)*(.74+.42*b),worn*(.30+.55*s)); sod=mix(sod,vec3(.350,.400,.410),(1.-.75*worn)*(.25+.75*mead)*(.10+.50*dew)); sod+=near_*(1.-worn)*.10*smoothstep(.80,.95,ns(q*47.+3.));
vec3 c=mix(far_,sod,smoothstep(.05,.5,vColor.b)); c=mix(c,dirt,bare); c=mix(c,sod*.92,smoothstep(.64,.82,ns(q*.83+4.))*bare*smoothstep(-2.2,-.4,off)*.6); float v=veil(q)*.86*smoothstep(90.,420.,dist); diffuseColor.rgb=c;`, after: AIR() + FAR, glow: 'totalEmissiveRadiance+=glowing(haze,wpos.xz-cameraPosition.xz)*1.06*v; diffuseColor.rgb*=1.-v;' });
  const leaf = shade(lambert({ map: leafMap, alphaTest: low ? .35 : .4, side: T.DoubleSide, fog: false }), 'leaf', { body: 'float occ=1.; diffuseColor.rgb*=vColor.rgb;', bump: 'normal=normalize((viewMatrix*vec4(normalize(wn0),0.)).xyz);', after: `{ vec3 V=normalize(wpos-cameraPosition); reflectedLight.directDiffuse+=diffuseColor.rgb*east*1.1*pow(max(0.,dot(V,vec3(${SUN.toArray().map(f).join()}))),3.); }` + FAR });
  const bark = shade(lambert({ fog: false }), 'bark', { body: 'float occ=vColor.g; diffuseColor.rgb=vec3(.235,.205,.170)*(.7+.5*ns(vec2(uv0.x*9.,uv0.y*5.)))*(.75+.4*step(.18,fract(uv0.y*3.6)));', after: AIR() + FAR });
  return { U, own, stone, stoneCut, soil, leaf, bark, dispose() { for (const m of all) m.dispose(); for (const t of own) t.dispose(); } };
}
