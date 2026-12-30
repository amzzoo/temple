// 静山寺 · 龙宫的海：水色、光、海面、光柱、焦散、鱼、浮光。依据和取舍见 docs/sutra/places/naga.md。
// 全部在物体自己的着色器里算，不用后期处理，也不用场景的灯：
//   水色只看「往这个方向望出去有多深」（seaTone），天幕、雾、金的反光用同一个式子，所以远处的东西正好化进背景里；
//   阳光往下走先丢红、再丢绿（sunk），越深越蓝；殿、灯、宝珠自己发光，雾只遮一半。
import * as T from '../vendor/three.module.min.js';
import { PEEK } from './near-far.js';
import { FIN_GLSL, finishTexture } from './finish.js';
import { SEA, FLOOR, HALL, LAMPS, STAIRS } from '../shared/naga.js';

export const SUN = new T.Vector3(.3, .84, -.45).normalize(); // 太阳在前面高处：往下走时迎着光
const f = (v) => (v < 0 ? `(${v.toFixed(3)})` : v.toFixed(3)), v3 = (...a) => `vec3(${a.map(f).join()})`;

// ---------- 贴图：都在程序里算 ----------
const texture = (px, n, repeat) => {
  const t = new T.DataTexture(px, n, n, T.RedFormat); t.magFilter = T.LinearFilter; t.minFilter = repeat ? T.LinearMipmapLinearFilter : T.LinearFilter; t.generateMipmaps = !!repeat;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; t.needsUpdate = true; return t;
};
export function textures() {
  let seed = 91; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const n = 256, v = new Float32Array(n * n), px = new Uint8Array(n * n), s = (t) => t * t * (3 - 2 * t);
  for (let cell = 64, amp = .5; cell >= 2; cell /= 2, amp *= .56) {
    const m = n / cell, grid = Float32Array.from({ length: m * m }, rnd), q = (i, j) => grid[(i % m) + (j % m) * m];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = Math.floor(x / cell), b = Math.floor(y / cell), u = s(x / cell - a), w = s(y / cell - b); v[x + y * n] += amp * ((q(a, b) * (1 - u) + q(a + 1, b) * u) * (1 - w) + (q(a, b + 1) * (1 - u) + q(a + 1, b + 1) * u) * w); }
  }
  for (let i = 0; i < px.length; i++) px[i] = Math.min(255, v[i] * 225);
  // 焦散：几层互相推着走的波，亮线是波聚在一起的地方；四边接得上
  const c = new Uint8Array(n * n), TAU = Math.PI * 2;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const p = x / n * TAU - 250, q = y / n * TAU - 250; let i = p, j = q, k = 1;
    for (let l = 0; l < 5; l++) { const t = 11.5 * (1 - 3.5 / (l + 1)), a = p + Math.cos(t - i) + Math.sin(t + j), b = q + Math.sin(t - j) + Math.cos(t + i); i = a; j = b; k += 1 / Math.hypot(p / (Math.sin(i + t) / .005), q / (Math.cos(j + t) / .005)); }
    c[x + y * n] = 255 * Math.min(1, Math.abs(1.17 - (k / 5) ** 1.4) ** 8);
  }
  const d = new Uint8Array(64 * 64); for (let i = 0; i < d.length; i++) d[i] = 255 * Math.max(0, 1 - Math.hypot(i % 64 - 31.5, Math.floor(i / 64) - 31.5) / 32) ** 2.4;
  return { noise: texture(px, n, true), caustic: texture(c, n, true), dot: texture(d, 64) };
}

// ---------- 共用的水和光 ----------
const WATER = `
const float SEA=${f(SEA)}; const vec3 SUN=${v3(...SUN.toArray())};
vec3 depthTone(float d){ d=max(d,0.); vec3 c=mix(${v3(.13, .47, .48)},${v3(.022, .185, .275)},smoothstep(0.,9.,d)); c=mix(c,${v3(.003, .040, .120)},smoothstep(5.,21.,d)); return mix(c,${v3(.002, .018, .06)},smoothstep(19.,46.,d)); }
vec3 seaTone(vec3 d,float y){ float deep=SEA-y; vec3 c=depthTone(deep-d.y*24.); float s=max(dot(d,SUN),0.); return c+${v3(.35, .75, .72)}*(pow(s,7.)*.22+pow(s,2.)*.04)*exp(-deep*.06); }
vec3 skyTone(vec3 d){ float h=max(d.y,0.); vec3 c=mix(${v3(1.0, .66, .40)},${v3(.56, .66, .66)},smoothstep(0.,.20,h)); c=mix(c,${v3(.10, .30, .48)},smoothstep(.10,.62,h)); float s=max(dot(d,SUN),0.); return c+${v3(1, .82, .55)}*(pow(s,9.)*.35+pow(s,300.)*3.); }
// 从镜头看过去要穿过多少水，就化进多少水色；自己发光的（lamp）只化一半
vec3 veil(vec3 c,vec3 p,float lamp){
  vec3 e=p-cameraPosition; float L=length(e); vec3 d=e/L; float y=cameraPosition.y, over=y-SEA, under=SEA-p.y;
  if(over<=0.) return mix(c,seaTone(d,y),(1.-exp(-pow(L*.0108,1.6)))*(1.-.5*lamp));
  if(under>0.){ float u=L*under/(over+under); return mix(c,depthTone(under*.8),(1.-exp(-pow(u*.0088,1.4)))*(1.-.6*lamp)); }
  return mix(c,skyTone(d),1.-exp(-pow(L*.0052,2.)));
}`;
const LIGHT = `
uniform sampler2D grain,caus; uniform float clock;
float ripple(vec2 q){ return min(texture2D(caus,q*.085+clock*vec2(.011,.007)).r,texture2D(caus,vec2(q.y,-q.x)*.103-clock*vec2(.008,.012)+.37).r); }
// metal：金银照出周围的水光；gloss：琉璃、玉的亮面；glow：自己发光
vec3 lit(vec3 base,float metal,float gloss,float glow,vec3 N,vec3 p){
  vec3 V=normalize(cameraPosition-p), R=reflect(-V,N); float d=max(0.,SEA-p.y), wet=smoothstep(0.,.3,d), up=N.y*.5+.5;
  vec3 sunk=exp(-d*vec3(.080,.026,.017));
  // 殿里：太阳照不到，是殿自己的暖光
  vec3 h=abs(p-vec3(0.,${f(FLOOR + 5)},${f(HALL.z)}))-vec3(16.2,4.6,11.2); float inside=1.-smoothstep(-.6,.5,max(h.x,max(h.y,h.z)));
  float sun=max(dot(N,SUN),0.)*(1.-inside); vec2 q=p.xz-SUN.xz/SUN.y*(p.y-SEA);
  float net=wet>0.?ripple(q)*smoothstep(-.1,.7,N.y)*exp(-d*.035)*(1.-inside):0.;
  vec3 L=mix(mix(${v3(.34, .30, .28)},${v3(.44, .54, .64)},up),mix(${v3(.06, .15, .22)},${v3(.34, .68, .74)},up)*(.12+.80*exp(-d*.085))*exp(-d*vec3(.02,.012,0.)),wet);
  L+=${v3(1.75, 1.5, 1.15)}*sunk*sun*mix(1.,.55,wet)+${v3(1.5, 2.3, 2.1)}*sunk*net*2.3;
  // 大殿的光照到外面的地、阶、墙；四盏明珠灯；阶上望柱的宝珠
  vec3 e=vec3(0.,${f(FLOOR + 6)},${f(HALL.z + 6)})-p; e.x-=clamp(e.x,-9.,9.); float r2=dot(e,e); vec3 warm=vec3(0.);
  warm+=${v3(1.7, .98, .42)}*(.35+.65*max(dot(N,e/sqrt(r2+.01)),0.))/(1.+r2*.011)*(1.-inside)*wet;
  warm+=${v3(1.12, .84, .58)}*inside*(.4+.6*up)*(.35+1./(1.+r2*.012));
  ${LAMPS.map((l) => `e=${v3(l.x, FLOOR + 3.1, l.z)}-p; r2=dot(e,e); warm+=${v3(1.3, 1.15, .85)}*max(dot(N,e/sqrt(r2+.01))*.7+.3,0.)/(1.+r2*.16);`).join('\n  ')}
  float rail=min(abs(abs(p.x)-2.95),abs(abs(p.x)-7.75)); warm+=${v3(.62, .60, .46)}*exp(-rail*.9)*step(${f(STAIRS.z1 - 1)},p.z)*step(p.z,${f(STAIRS.z0)})*wet;
  L+=warm;
  float fres=pow(1.-max(dot(N,V),0.),4.);
  vec3 env=mix(skyTone(R),seaTone(R,p.y)*1.5+vec3(.02,.05,.06),wet); env=mix(env,mix(${v3(.5, .27, .10)},${v3(.95, .60, .28)},smoothstep(-.2,.6,R.y)*(.5+.8*texture2D(grain,R.xz*.8+.1).r)),inside); env+=warm*(.35+.35*texture2D(grain,R.xz*.4+p.xz*.05).r);
  float s=max(dot(R,SUN),0.); env+=${v3(3.2, 2.9, 2.3)}*sunk*(pow(s,24.)*mix(1.,.12,wet)+mix(.35,.16,wet)*pow(s,5.))*(.4+1.1*texture2D(grain,R.xz*1.7+p.xz*.21).r)*(1.-inside);
  float shine=dot(env,vec3(.35,.45,.2)); vec3 stone=base*L*.62+env*gloss*(.035+.38*fres)*(1.-.6*inside), gold=base*(mix(env,vec3(shine),.72)*.72+mix(L,vec3(dot(L,vec3(.35,.45,.2))),.6)*.30);
  return mix(stone,gold,metal)+base*glow;
}`;
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const PLACE = `vec4 q=vec4(transformed,1.);
#ifdef USE_INSTANCING
 q=instanceMatrix*q;
#endif
`;

export function materials(tex, lowPower = false) {
  const U = { clock: { value: 0 }, peek: { value: new T.Vector4() }, grain: { value: tex.noise }, caus: { value: tex.caustic }, finTex: { value: finishTexture() } };
  // 殿、阶、栏楯、珊瑚……：顶点颜色加 mat = (金属, 亮面, 发光)
  const solid = (defines = {}) => new T.ShaderMaterial({
    uniforms: U, defines, side: T.DoubleSide,
    vertexShader: `attribute vec3 color,mat; varying vec3 wpos,vN,vC,vM; uniform float clock;
      void main(){ vec3 transformed=position; vC=color; vM=mat;
        #ifdef USE_INSTANCING_COLOR
          vC*=instanceColor;
        #endif
        #ifdef USE_INSTANCING
          vC*=.88+.2*fract(sin(dot(instanceMatrix[3].xz,vec2(12.9,78.2)))*43.7); // 一件和一件不同
        #endif
        ${PLACE}
        #ifdef SWAY
          float w=max(position.y,0.); w*=w*.035; q.xz+=w*vec2(sin(clock*.55+q.x*.35+position.y*.5),cos(clock*.43+q.z*.3+position.y*.4));
        #endif
        vec3 n=normal;
        #ifdef USE_INSTANCING
          n=mat3(instanceMatrix)*n;
        #endif
        vec4 w4=modelMatrix*q; wpos=w4.xyz; vN=mat3(modelMatrix)*n; gl_Position=projectionMatrix*viewMatrix*w4; }`,
    fragmentShader: `${lowPower ? '#define FIN_LOW\n' : ''}varying vec3 wpos,vN,vC,vM; uniform vec4 peek; ${WATER}${LIGHT}${FIN_GLSL}
      void main(){
        #ifndef FAR
        ${PEEK}
        #endif
        vec3 N=normalize(vN); if(dot(N,cameraPosition-wpos)<0.) N=-N;
        #ifdef FAR
        vec3 c=lit(vC*(.80+.38*texture2D(grain,wpos.xz*.23+wpos.y*vec2(.31,.27)).r),vM.x,vM.y,vM.z,N,wpos);
        #else
        vec3 tone=finTone(vC,wpos); N=finTurn(N,.06+.1*vM.x); // 宝石的纹脉、金的细磨（finish.js）
        vec3 c=lit(tone,vM.x,vM.y*(1.3-1.6*finRough),vM.z,N,wpos); c+=finRim*pow(1.-max(dot(N,normalize(cameraPosition-wpos)),0.),2.6)*.16*vM.y*(1.-vM.x);
        #endif
        gl_FragColor=vec4(veil(c,wpos,min(1.,vM.z*.6)),1.);${END}}`,
  });
  return { U, solid: solid(), far: solid({ FAR: 1 }), sway: solid({ SWAY: 1, FAR: 1 }), ground: ground(U) };
}

// ---------- 地：海边的石台、斜坡、海底的沙、海城的铺地、殿里的琉璃地 ----------
function ground(U) {
  return new T.ShaderMaterial({
    uniforms: U,
    vertexShader: 'varying vec3 wpos,vN; void main(){ vec4 w=modelMatrix*vec4(position,1.); wpos=w.xyz; vN=normal; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 wpos,vN; ${WATER}${LIGHT}
      float line(float d,float w){ float k=fwidth(d)+.001; return 1.-smoothstep(w-k,w+k,abs(d)); }
      float bloom(vec2 q,float r,float k){ float a=atan(q.y,q.x); return length(q)-r*(.74+.26*abs(cos(a*k))); }
      void main(){ vec3 N=normalize(vN), c; vec2 p=wpos.xz, a=abs(p); float n1=texture2D(grain,p*.017).r,n2=texture2D(grain,p*.09+.3).r,n3=texture2D(grain,p*.7).r, metal=0.,gloss=0.,glow=0.;
        #define GOLD(k) { float g=(k); c=mix(c,${v3(.92, .60, .20)},g); metal=max(metal,g*.9); }
        bool hall=wpos.y>${f(FLOOR + HALL.rise - .06)}&&a.x<17.6&&abs(p.y-${f(HALL.z)})<12.6&&wpos.y<${f(FLOOR + 2)}, city=abs(wpos.y-${f(FLOOR)})<.05&&N.y>.99&&a.x<41.5;
        if(hall){ // 紺琉璃地，紫磨黄金的线
          vec2 t=(p-vec2(0.,${f(HALL.z)}))/2.75, m=abs(fract(t+.5)-.5); c=mix(${v3(.006, .035, .19)},${v3(.016, .08, .34)},n2); gloss=1.;
          GOLD(line(.5-max(m.x,m.y),.022)) GOLD(line(bloom(fract(t+.5)-.5,.33,4.),.016)*.9) GOLD(line(bloom(fract(t+.5)-.5,.14,4.),.012)*.9)
          float carpet=1.-smoothstep(2.05,2.1,a.x); if(p.y>-53.) { c=mix(c,${v3(.20, .022, .03)}*(.8+.5*n3),carpet); gloss*=1.-carpet*.9; metal*=1.-carpet; GOLD(line(a.x-1.9,.06)) GOLD(line(abs(fract(p.y/1.4)-.5)*1.4+abs(a.x)*.6-.62,.02)*carpet*.7) }
        } else if(city){
          // 外面一圈是水纹铺地（一片片叠起来的弧），越靠近城墙沙越厚；中间的大道是白玉、青琉璃
          vec2 s=p/vec2(2.2,1.1); float row=floor(s.y), best=9., ring=0.; vec2 cell=vec2(0.);
          for(int i=0;i<3;i++){ float r=row+float(i); vec2 o=vec2(floor(s.x+.5*mod(r,2.))+.5-.5*mod(r,2.),r); float l=length((s-o)*vec2(1.,.5)); if(l<.5){ ring=l; cell=o; } }
          float h=fract(sin(dot(cell,vec2(12.9,78.2)))*43758.5); c=mix(${v3(.17, .37, .40)},${v3(.42, .56, .52)},h*.6+n1*.4); c*=.72+.6*ring; c=mix(c,${v3(.74, .74, .62)},line(ring-.46,.018)*.5); c=mix(c,${v3(.10, .26, .33)},line(ring-.3,.02)*.5); gloss=.35;
          float sandy=smoothstep(.50,.62,n1*.55+n2*.25+.30*smoothstep(16.,40.,a.x)+.12*smoothstep(-60.,-68.,p.y)); float dune=sin(p.y*3.2+p.x*.7+n1*14.+n2*5.);
          c=mix(c,${v3(.60, .57, .45)}*(.86+.12*dune+.2*n3),sandy); gloss*=1.-sandy; N=normalize(N+sandy*vec3(.05,0.,.16)*cos(p.y*3.2+p.x*.7+n1*14.+n2*5.));
          // 到珊瑚、宝珠两处和侧殿的路
          float path=min(max(abs(p.y+31.)-1.9,max(6.-a.x,a.x-26.)),max(abs(a.x-26.-6.*smoothstep(-36.,-46.,p.y))-1.6,max(p.y+31.,-49.-p.y))); path=min(path,abs(length(vec2(a.x-26.,p.y+31.))-6.5)-1.5);
          float road=max(a.x-6.9,max(-35.2-p.y,p.y+15.6)); road=min(road,max(max(a.x-20.2,-65.6-p.y),p.y+35.));
          float on=1.-smoothstep(-.03,.03,path); vec2 sl=abs(fract(p/1.6)-.5); c=mix(c,mix(${v3(.60, .64, .58)},${v3(.74, .71, .60)},h)*(.85+.25*n3)*(1.-.35*line(.5-max(sl.x,sl.y),.02)),on); gloss=mix(gloss,.5,on); GOLD(line(path+.12,.05)*step(0.,road)*.9)
          on=1.-smoothstep(-.03,.03,road); if(on>0.){ vec2 u=vec2(p.x,p.y+22.5)/3.2, m=abs(fract(u+.5)-.5), id=floor(u+.5); float hh=fract(sin(dot(id,vec2(41.3,17.7)))*9173.3);
            vec3 r=mix(${v3(.30, .40, .41)},${v3(.47, .50, .46)},hh)*(.86+.24*n2); float mid=1.-smoothstep(1.55,1.6,a.x); if(p.y>-35.) r=mix(r,${v3(.02, .10, .27)}*(.8+.5*n2),mid);
            c=mix(c,r,on); metal*=1.-on; gloss=mix(gloss,.8,on); vec2 fl=fract(u+.5)-.5;
            c=mix(c,${v3(.12, .42, .50)},line(bloom(fl,.34,4.),.018)*on*.8*(1.-mid)); GOLD(line(bloom(fl,.34,4.),.016)*on*mid) GOLD(line(bloom(fl,.17,4.),.013)*on*mid)
            GOLD(line(.5-max(m.x,m.y),.010)*on*.8) GOLD(line(a.x-1.6,.05)*step(-35.,p.y)*on) GOLD(line(road+.22,.09)*on) }
          // 殿、台、墙脚的暗处
          vec2 e=abs(p-vec2(0.,${f(HALL.z)}))-vec2(17.4,12.4); c*=1.-.55*exp(-max(max(e.x,e.y),0.)*1.1)*step(5.4,a.x+max(0.,-39.-p.y)); c*=1.-.5*exp(-(41.2-a.x)*.7);
        } else if(p.y>${f(STAIRS.z0 - .3)}&&a.x<13.6&&abs(wpos.y)<.05&&N.y>.99){ // 海边的石台
          vec2 u=vec2(p.x,p.y-.5)/2.6, m=abs(fract(u+.5)-.5), id=floor(u+.5); float hh=fract(sin(dot(id,vec2(41.3,17.7)))*9173.3); c=mix(${v3(.40, .37, .30)},${v3(.55, .50, .40)},hh)*(.75+.45*n2); gloss=.35;
          c=mix(c,${v3(.24, .48, .50)},line(bloom(fract(u+.5)-.5,.32,4.),.018)*.7); c*=1.-.4*line(.5-max(m.x,m.y),.010); float mid=line(bloom(p-vec2(0.,57.5),4.4,6.),.05)+line(bloom(p-vec2(0.,57.5),2.3,6.),.04)+line(length(p-vec2(0.,57.5))-5.,.07); GOLD(min(1.,mid))
          GOLD(line(min(13.2-a.x,p.y-50.3),.09))
        } else { // 沙和礁石
          float steep=1.-smoothstep(.72,.93,N.y+(n2-.5)*.3), dune=p.y*2.1+p.x*.5+n1*16.+n2*5.; c=mix(${v3(.70, .60, .44)},${v3(.56, .54, .44)},smoothstep(0.,-6.,wpos.y))*(.78+.12*sin(dune)+.3*n3);
          vec3 rock=mix(${v3(.13, .17, .19)},${v3(.30, .27, .29)},n2)*(.6+.8*n3); rock=mix(rock,${v3(.34, .16, .22)},smoothstep(.56,.7,texture2D(grain,p*.05+wpos.y*.04).r)*.7); rock=mix(rock,${v3(.10, .28, .22)},smoothstep(.55,.72,texture2D(grain,p*.037-wpos.y*.05).r)*.7);
          c=mix(c,rock,wpos.y>-.6?steep*.6:steep); N=normalize(N+(1.-steep)*vec3(.03,0.,.12)*cos(dune)+(n3-.5)*.5*steep); c*=1.-.35*smoothstep(-.2,-1.3,wpos.y)*(1.-smoothstep(-1.5,-3.,wpos.y)); // 湿沙
        }
        gl_FragColor=vec4(veil(lit(c,metal,gloss,glow,N,wpos),wpos,metal*.2),1.);${END}}`,
  });
}

// ---------- 天幕：镜头在水上是早晨的天，在水下是水色 ----------
export function dome() {
  const m = new T.Mesh(new T.SphereGeometry(300, 24, 16), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, depthTest: false, uniforms: {},
    vertexShader: 'varying vec3 ray; void main(){ ray=position; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); }',
    // 天边那座山是安明山（须弥山）：经里龙王住在那里请佛；画在哪一边是设计
    fragmentShader: `varying vec3 ray; ${WATER} void main(){ vec3 d=normalize(ray), c; if(cameraPosition.y<SEA) c=seaTone(d,cameraPosition.y); else { c=skyTone(d);
        float a=(atan(d.x,-d.z)-.60)/.16, h=d.y/.15, k=h*5., w=.92-.15*(floor(k)+smoothstep(.55,1.,fract(k))); float in_=.8*(1.-smoothstep(w-.02,w+.02,abs(a)))*(1.-smoothstep(.97,1.,h)); c=mix(c,mix(c,${v3(.36, .50, .64)},.62)*(1.+.16*clamp(a*2.,-1.,1.)),in_*smoothstep(.02,.5,h)); }
      gl_FragColor=vec4(c,1.);${END}}`,
  }));
  m.name = 'sky'; m.renderOrder = -10; m.frustumCulled = false; return m;
}

// ---------- 海面：一张面，两边看不一样 ----------
// 从上看：映着天；阶前一路的水是清的，看得见底下的殿（经：「化大海水令不復現」，这里取它的意思，水还在）
// 从下看：头顶一圈亮的天窗（真的水面是 48.6 度以内看得见天；这里放宽到约 65 度，镜头抬到头就看得到，是设计），圈外映出海里的暗蓝
export function surface(tex, U, land) {
  const g = new T.PlaneGeometry(420, 420, 56, 56).rotateX(-Math.PI / 2), p = g.attributes.position, h = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) h[i] = SEA - land(p.getX(i), p.getZ(i)); g.setAttribute('under', new T.BufferAttribute(h, 1));
  const m = new T.Mesh(g, new T.ShaderMaterial({
    side: T.DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true, uniforms: U,
    vertexShader: 'attribute float under; varying vec3 wpos; varying float deep; void main(){ vec4 w=modelMatrix*vec4(position,1.); wpos=w.xyz; deep=under; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 wpos; varying float deep; uniform sampler2D grain,caus; uniform float clock; ${WATER}
      void main(){ if(deep<-1.) discard; vec2 p=wpos.xz; vec3 e=wpos-cameraPosition; float L=length(e); vec3 d=e/L; float t=clock*.02;
        vec2 a=p*.045+t*vec2(1.,.6), b=p*.021-t*vec2(.5,.8), k=vec2(.012,0.); float near=1./(1.+L*.02);
        vec2 s=vec2(texture2D(grain,a+k).r-texture2D(grain,a-k).r,texture2D(grain,a+k.yx).r-texture2D(grain,a-k.yx).r)+1.3*vec2(texture2D(grain,b+k).r-texture2D(grain,b-k).r,texture2D(grain,b+k.yx).r-texture2D(grain,b-k.yx).r);
        vec3 c; float al=1.;
        if(cameraPosition.y>SEA){ vec3 N=normalize(vec3(s.x*1.1*near,1.,s.y*1.1*near)), R=reflect(d,N); R.y=abs(R.y); float fr=.03+.97*pow(1.-max(dot(-d,N),0.),5.);
          float lane=(1.-smoothstep(8.,17.+6.*texture2D(grain,p*.02).r,abs(p.x)))*smoothstep(-75.,-45.,p.y);
          vec3 body=depthTone(clamp(deep,0.,14.)*.9); float g=pow(max(dot(R,SUN),0.),180.)*3.; fr*=1.-lane*.82;
          c=mix(body,skyTone(R),clamp(fr,0.,1.))+vec3(1.,.86,.62)*g; al=mix(smoothstep(-.2,5.,deep)*.75+.12,.10,lane); al=max(al,clamp(fr+g,0.,1.));
          float foam=(1.-smoothstep(.0,.9,deep+(texture2D(grain,p*.12+t).r-.5)*1.3))*smoothstep(.35,.6,texture2D(grain,p*.4-t).r); c=mix(c,vec3(.95,.97,.94),foam); al=max(al,foam*.85);
          float away=1.-exp(-pow(L*.0052,2.)); c=mix(c,skyTone(vec3(d.x,.0,d.z)),away); al=max(al,away);
        } else { float up=d.y+dot(s,normalize(d.xz+.001))*.62+(s.x+s.y)*.3, hole=smoothstep(.36,.66,up), sun=max(dot(normalize(vec3(d.x+s.x*.8,d.y,d.z+s.y*.8)),SUN),0.), web=texture2D(caus,p*.05+t*.3).r*texture2D(caus,p.yx*.043-t*.2).r;
          c=mix(depthTone(4.+8.*(1.-d.y)),${v3(.26, .70, .72)},hole*.8)+${v3(.60, .85, .78)}*web*(.3+3.*hole)+${v3(1.0, .96, .80)}*(pow(sun,60.)*2.6+pow(sun,9.)*.5);
          c=veil(c,wpos,.25+.45*hole); }
        gl_FragColor=vec4(c,al);${END}}`,
  }));
  m.name = 'sea-surface'; m.position.y = SEA; m.renderOrder = 4; m.frustumCulled = false; return m;
}

// ---------- 光柱：从海面斜着照下来的几片光，永远侧对镜头 ----------
export function rays(U, list) { // [x, z, 宽, 长]
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('at', new T.InstancedBufferAttribute(new Float32Array(list.flat()), 4)); g.instanceCount = list.length;
  const m = new T.Mesh(g, new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: U,
    vertexShader: `attribute vec4 at; varying vec2 u; varying float id,dist; const vec3 S=${v3(...SUN.toArray())}; void main(){ vec3 top=vec3(at.x,${f(SEA)},at.y), c=top-S*at.w*position.y; vec3 side=normalize(cross(S,cameraPosition-(top-S*at.w*.5))); u=position.xy; id=at.x*.37+at.y*.21; vec3 w=c+side*position.x*at.z*(1.+position.y*.7); dist=distance(w,cameraPosition); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: `uniform sampler2D grain; uniform float clock; varying vec2 u; varying float id,dist; void main(){ if(cameraPosition.y>${f(SEA)}) discard; float n=texture2D(grain,vec2(u.x*.16+id,clock*.006+id)).r*.6+texture2D(grain,vec2(u.x*.42-id,clock*.011)).r*.4; float e=1.-u.x*u.x; float a=smoothstep(.42,.72,n)*e*e*smoothstep(0.,.05,u.y)*pow(1.-u.y,1.3)*smoothstep(2.,11.,dist)*exp(-dist*.012); gl_FragColor=vec4(${v3(.42, .85, .86)}*a*.6,1.); }`,
  }));
  m.name = 'rays'; m.frustumCulled = false; m.renderOrder = 6; return m;
}

// ---------- 鱼：几群，远远地绕着走 ----------
export function fish(U, list) { // [圈心 x, y, z, 半径, 相位, 快慢, 大小]
  const P = [], C = [], tri = (...v) => { for (const [x, y, z, k] of v) { P.push(x, y, z); C.push(k); } }, nose = [0, 0, .5, .9], tail = [0, 0, -.34, .7];
  const ring = [[0, .15, .1, .45], [.055, 0, .12, .8], [0, -.13, .1, 1.25], [-.055, 0, .12, .8]];
  for (let i = 0; i < 4; i++) { const a = ring[i], b = ring[(i + 1) % 4]; tri(nose, a, b); tri(a, tail, b); }
  tri(tail, [0, .15, -.56, .6], [0, 0, -.45, .8]); tri(tail, [0, 0, -.45, .8], [0, -.14, -.56, .7]); tri([0, .14, .08, .5], [0, .24, -.1, .6], [0, .08, -.16, .5]);
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('shade', new T.BufferAttribute(new Float32Array(C), 1));
  g.setAttribute('path', new T.InstancedBufferAttribute(new Float32Array(list.flatMap((r) => r.slice(0, 4))), 4)); g.setAttribute('gait', new T.InstancedBufferAttribute(new Float32Array(list.flatMap((r) => r.slice(4, 8))), 4)); g.instanceCount = list.length;
  const m = new T.Mesh(g, new T.ShaderMaterial({
    side: T.DoubleSide, uniforms: U,
    vertexShader: `attribute float shade; attribute vec4 path,gait; uniform float clock; varying vec3 wpos,vC; void main(){ float a=gait.x+clock*gait.y/path.w, c=cos(a), s=sin(a), w=sign(gait.y); vec3 q=position*gait.z; q.x+=sin(clock*4.*abs(gait.y)+gait.x*40.-position.z*5.)*.07*gait.z*(.5-position.z);
      vec3 fwd=vec3(-s*w,0.,c*w*.62), side; fwd=normalize(fwd); side=vec3(fwd.z,0.,-fwd.x); wpos=path.xyz+vec3(c*path.w,sin(a*2.+gait.x*9.)*.5,s*path.w*.62)+side*q.x+vec3(0.,q.y,0.)+fwd*q.z; vC=mix(vec3(.50,.66,.70),vec3(.86,.62,.30),gait.w)*shade; gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.); }`,
    fragmentShader: `varying vec3 wpos,vC; ${WATER} void main(){ float d=max(0.,SEA-wpos.y); gl_FragColor=vec4(veil(vC*(vec3(1.1,1.15,1.05)*exp(-d*vec3(.05,.02,.012))),wpos,0.),1.);${END}}`,
  }));
  m.name = 'fish'; m.frustumCulled = false; return m;
}

// ---------- 光点：宝珠、灯的光晕；水里的浮光；殿前殿里的散花 ----------
export function halos(U, tex, list) { // [x, y, z, 大小, r, g, b]
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(list.flatMap((r) => r.slice(0, 3))), 3)); g.setAttribute('size', new T.BufferAttribute(new Float32Array(list.map((r) => r[3])), 1)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(list.flatMap((r) => r.slice(4, 7))), 3));
  const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { dot: { value: tex.dot }, tall: { value: 760 } },
    vertexShader: 'attribute float size; attribute vec3 color; varying vec3 c; uniform float tall; void main(){ vec4 v=viewMatrix*vec4(position,1.); float d=length(v.xyz); c=color*exp(-d*.0085)*smoothstep(max(1.5,size*.25),max(5.,size*.8),d); gl_PointSize=min(size*tall/-v.z,tall*.9); gl_Position=projectionMatrix*v; }',
    fragmentShader: 'uniform sampler2D dot; varying vec3 c; void main(){ gl_FragColor=vec4(c*texture2D(dot,gl_PointCoord).r,1.); }' }));
  m.name = 'halos'; m.frustumCulled = false; m.renderOrder = 7; return m;
}
export function motes(U, tex, count) { // 跟着镜头走的一小箱浮光，走出一边从另一边回来
  const g = new T.BufferGeometry(), p = new Float32Array(count * 3); let s = 7; const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; for (let i = 0; i < p.length; i++) p[i] = rnd() * 26; g.setAttribute('position', new T.BufferAttribute(p, 3));
  const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { clock: U.clock, dot: { value: tex.dot }, tall: { value: 760 } },
    vertexShader: `uniform float clock,tall; varying float a; void main(){ vec3 q=position+vec3(sin(clock*.13+position.y),clock*-.09,cos(clock*.11+position.x)); q=mod(q-cameraPosition,26.)-13.+cameraPosition; vec4 v=viewMatrix*vec4(q,1.); float d=length(v.xyz); a=smoothstep(1.,3.,d)*(1.-smoothstep(8.,13.,d))*smoothstep(${f(SEA)},${f(SEA - 1)},q.y)*step(cameraPosition.y,${f(SEA)}); gl_PointSize=max(1.,.055*tall/-v.z); gl_Position=projectionMatrix*v; }`,
    fragmentShader: `uniform sampler2D dot; varying float a; void main(){ gl_FragColor=vec4(${v3(.55, .8, .78)}*a*.5*texture2D(dot,gl_PointCoord).r,1.); }` }));
  m.name = 'motes'; m.frustumCulled = false; m.renderOrder = 8; return m;
}
export function petals(U, list) { // [x, 顶, z, 落多高, 相位, 大小, 颜色号, 快慢]：「散眾色華，紛紛如雪」
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([0, 0, -.5, .3, .08, 0, 0, 0, .5, -.3, .08, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('at', new T.InstancedBufferAttribute(new Float32Array(list.flatMap((r) => r.slice(0, 4))), 4)); g.setAttribute('way', new T.InstancedBufferAttribute(new Float32Array(list.flatMap((r) => r.slice(4, 8))), 4)); g.instanceCount = list.length;
  const m = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: U,
    vertexShader: `attribute vec4 at,way; uniform float clock; varying vec3 wpos,vC; void main(){ float k=fract(way.x+clock*way.w), a=way.x*40.+clock*.5, b=sin(a*1.3)*.9; vec3 q=position*way.y*smoothstep(0.,.05,k)*smoothstep(1.,.96,k); q=vec3(q.x*cos(a)-q.z*sin(a),q.y,q.x*sin(a)+q.z*cos(a)); q=vec3(q.x,q.y*cos(b)-q.z*sin(b),q.y*sin(b)+q.z*cos(b));
      wpos=vec3(at.x+sin(a*.7)*.6,at.y-k*at.w,at.z+cos(a*.6)*.6)+q; vC=way.z<.5?${v3(1, .55, .62)}:way.z<1.5?${v3(1, .95, .86)}:way.z<2.5?${v3(1, .78, .30)}:way.z<3.5?${v3(.50, .78, 1)}:${v3(.95, .30, .30)}; gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.); }`,
    fragmentShader: `varying vec3 wpos,vC; ${WATER} void main(){ gl_FragColor=vec4(veil(vC*.8,wpos,.3),1.);${END}}` }));
  m.name = 'petals'; m.frustumCulled = false; return m;
}
