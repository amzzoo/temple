// 静山寺 · 唐招提寺的光、天、材质（#777）：秋天下午，太阳在西南、低，斜着照进金堂敞开的前廊，把八根柱的影子一条条投在石上。时刻、天气是设计。
// 材质的底子和佛光寺共用（foguang-look.js 的 look()），瓦垄的贴图和径山寺共用（jingshansong-look.js）。
import * as T from '../vendor/three.module.min.js';
import { look as base, textures as common } from './foguang-look.js';
import { tiles } from './jingshansong-look.js';
import { noise } from './foguang-kit.js';
import { atOnce } from './warm.js';
import { CONTACT } from './ground-shadow.js';
import { KONDO, KODO, CHUMON, NANDAIMON, CORRIDOR, PAGODA, KURA, SIX, ROAD } from '../shared/toshodaiji.js';
import { PLOT } from './toshodaiji-yard.js';

export const SUN = new T.Vector3(-.60, .45, .66).normalize();
const HAZE = 0xcfc7b3, GLOW = 0xf6d19a;

// ---------- 草木的一张图，四格：左下松针、右下远处的一棵松、左上秋天的阔叶、右上萩（垂下来的细枝，小叶，零星的淡红花） ----------
function* greens() {
  const N = 512, H = N / 2, px = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) px.set([112, 112, 112, 0], i * 4);
  const dot = (cell, x, y, c, d = c, e = c) => { x = Math.round(x); y = Math.round(y); if (x < 2 || y < 2 || x > H - 3 || y > H - 3) return; px.set([Math.min(255, c), Math.min(255, d), Math.min(255, e), 255], (((cell >> 1) * H + y) * N + (cell & 1) * H + x) * 4); };
  const line = (cell, x, y, a, l, w, c0, c1, bend = 0, to = null) => { for (let t = 0; t < l; t += .6) { const k = t / l, q = a + bend * k, r = w * Math.sin(Math.PI * Math.min(1, .15 + k * .85)) ** .7; x += Math.cos(q) * .6; y += Math.sin(q) * .6; for (let d = -r; d <= r; d += .7) dot(cell, x - Math.sin(q) * d, y + Math.cos(q) * d, (c0 + (c1 - c0) * k) * (d > 0 ? 1.08 : .88)); } to?.(x, y); };
  for (let k = 0; k < 74; k++) { // 松：一簇簇往上张开的长针
    const q = k * 2.39996, r = 100 * Math.sqrt((k + .5) / 74), x0 = H / 2 + Math.cos(q) * r, y0 = H / 2 - 14 + Math.sin(q) * r * .84, tone = 92 + 110 * noise(k * 1.7, 9); for (let i = 0; i < 19; i++) { const a = Math.PI / 2 + (i / 18 - .5) * 3.5 + (noise(k, i) - .5) * .4; line(0, x0, y0, a, 17 + 9 * noise(k * 3.1, i * 1.3), .9, tone * .62, tone * 1.2, (noise(i, k) - .5) * .5); } if (k % 8 === 0) yield;
  }
  for (let y = 2; y < 150; y++) for (let x = -4; x <= 4; x++) if (Math.abs(x) < 5 - y * .018) dot(1, H / 2 + x + 9 * Math.sin(y * .035), y, 60 + 16 * noise(x, y * .2)); // 远处的松：弯的干，一层层平的冠
  for (const [i, [cx, cy, w, h]] of [[-34, 118, 52, 15], [38, 138, 56, 17], [-22, 164, 62, 19], [24, 188, 56, 18], [0, 212, 42, 17]].entries()) { for (let k = 0; k < 150; k++) { const u = noise(k * 1.37, i * 7 + 2) * 2 - 1, v = noise(k * 2.11, i * 5 + 9), tone = 64 + 88 * v + 22 * u; line(1, H / 2 + cx + u * w, cy + (v - .35) * h * (1 - u * u * .6), Math.PI / 2 - u * .7, 9 + 6 * noise(k, 8), 2.8, tone * .7, tone * 1.2); } yield; }
  for (let k = 0; k < 58; k++) { const a = k * 2.39996, r = 106 * Math.sqrt((k + .5) / 58), x = H / 2 + Math.cos(a) * r, y = H / 2 + Math.sin(a) * r, q = a + 2 * noise(k, 3), tone = 124 + 105 * noise(k * 1.9, 4); if (k % 3 === 0) line(2, H / 2 + Math.cos(a) * r * .3, H / 2 + Math.sin(a) * r * .3, a, r * .7, .8, 76, 88); line(2, x, y, q, 17 + 8 * noise(k, 7), 6, tone * .8, tone * 1.1, .3); if (k % 2) line(2, x, y, q + 2.2, 14 + 8 * noise(k, 11), 5, tone * .75, tone, -.3); } yield;
  for (let k = 0; k < 21; k++) { // 萩：从根上分出、弯着垂下的枝
    const s = k / 20 * 2 - 1, l = 150 + 60 * noise(k, 5); let x = H / 2 + s * 22, y = 4, a = Math.PI / 2 - s * .45; for (let t = 0; t < l; t += 1.4) { const u = t / l; a -= s * .013 * (1 + 1.7 * u) + (noise(k, t * .05) - .5) * .02; x += Math.cos(a) * 1.4; y += Math.sin(a) * 1.4; dot(3, x, y, 78, 84, 60); if (u > .16 && Math.floor(t / 1.4) % 4 === 0) for (const e of [-1, 1]) { const tone = 96 + 92 * noise(k * 3.1, t * .3); line(3, x, y, a + e * 1.1, 7 + 4 * noise(k, t), 2.6, tone * .8, tone * 1.1); if (u > .5 && noise(k * 5.3, t * .9) > .60) for (let i = 0; i < 7; i++) dot(3, x + e * (3 + i % 3), y + 2 + (i >> 1), 236, 150, 196); } } if (k % 5 === 0) yield;
  }
  const t = new T.DataTexture(px, N, N); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export async function textures(pause = async () => {}) { const run = pause.run || (async (it) => atOnce(it)), t = await run(common()); t.leaf.dispose(); t.coffer.dispose(); t.cofferN.dispose(); delete t.coffer; delete t.cofferN; await pause(); [t.roof, t.roofN] = tiles(); await pause(); t.leaf = await run(greens()); await pause(); return t; }

// ---------- 檐下、堂里、廊里的明暗 ----------
const f3 = (v) => v.toFixed(3), hut = (x, y, z, hw, hd, reach, eave) => `roofed(p-vec3(${f3(x)},${f3(y)},${f3(z)}),vec2(${f3(hw)},${f3(hd)}),${f3(reach)},${f3(eave)},vec2(0.,1.))`, gate = (g) => hut(0, g.y, g.z, g.hw, g.hd, 2.1, g.column + (g === CHUMON ? 1.4 : 1)), kura = (k) => hut(k.x, 0, k.z, k.hx - .3, k.hz - .3, 1.8, k.floor + 3.4);
const front = 11 * .2965, deep = (KONDO.hd * 2 - front) / 2, C = CORRIDOR; // 金堂的暗从第二排柱算起：前廊是敞着的
const UNDER = `uniform sampler2D groundMap,feet; uniform vec4 feetAt;${CONTACT}
float under(vec3 p){
  float a=abs(p.x);
  if(p.z<-34.&&a<21.5) return ${hut(0, KODO.y, KODO.z, KODO.hw, KODO.hd, 2.3, KODO.column + 1.1)};
  if(a<17.1&&p.z<14.) return ${hut(0, KONDO.y, KONDO.hd - front - deep, KONDO.hw, deep, 5.8, 7)};
  if(p.x>44.){ vec3 q=p-vec3(${f3(PAGODA.x)},${f3(PAGODA.y)},${f3(PAGODA.z)}); if(max(abs(q.x),abs(q.z))<5.2&&q.y>0.&&q.y<17.) return 1.-.42*smoothstep(.45,.95,fract((p.y-2.1)/3.2)); return p.x>78.?min(${kura(KURA[0])},${kura(KURA[1])}):1.; }
  if(p.z>90.&&a<13.) return ${gate(NANDAIMON)};
  if(a<${f3(C.to - .1)}&&p.z>45.&&p.z<55.) return ${gate(CHUMON)};
  if(p.z>-.6&&p.z<54.6&&a<37.6){ float d=a>28.8&&p.z>8.2&&p.z<45.8?abs(a-${f3(C.x)}):min(a>28.8?abs(a-${f3(C.x)}):9.,min(a<33.?abs(p.z-${f3(C.z0)}):9.,a<33.?abs(p.z-${f3(C.z1)}):9.)); return 1.-(.50-.24*smoothstep(0.,3.3,d))*smoothstep(4.7,3.3,d); }
  return 1.;
}`;
// 新旧：讲堂最旧，校仓的素木也旧，金堂和两座门半新，东塔刚立
const OLD = 'float old=vW.z<-34.?1.:vW.x>44.?(vW.x<62.?0.:.9):.42;';
const AGE = {
  wood: `${OLD} float c1=cloudAt(vW,.16), c2=cloudAt(vW,.83), st=texture2D(cloudMap,vec2((vW.x+vW.z)*1.9,vW.y*.09)).r; vec3 b=diffuseColor.rgb; b=mix(b,vec3(dot(b,vec3(.40,.50,.26)))*vec3(1.30,1.02,.80),(.20+.24*old)+(.20+.42*old)*smoothstep(.38,.74,c2*.4+c1*.34+st*.4)); float red_=smoothstep(.10,.26,b.r-b.b), grain=texture2D(cloudMap,vec2((vW.x+vW.z)*5.3,vW.y*.21)).r, pale=red_*smoothstep(.44,.70,st*.5+c1*.3+grain*.2); b=mix(b,vec3(dot(b,vec3(.34,.50,.16)))*vec3(1.30,1.01,.84),red_*.42); b=mix(b,vec3(.30,.185,.135)*(.8+.5*grain),pale*.42); b*=1.-red_*(.14+.30*(1.-grain)); b*=(.80+.40*c1)*(.88+.24*st); b=mix(b,vec3(.30,.27,.22),smoothstep(.45,.95,normalize(vWN).y)*(.08+.40*old*c2)); diffuseColor.rgb=b;`,
  roof: `${OLD} float c1=cloudAt(vW,.06), c2=cloudAt(vW,.55), c3=cloudAt(vW,2.3); vec3 b=diffuseColor.rgb*vec3(.84,.93,1.02)*(.74+.46*c1)*(.88+.24*c2); b=mix(b,vec3(.33,.32,.27)*(.7+.6*c3),old*.55*smoothstep(.52,.74,c2*.55+c1*.42)); diffuseColor.rgb=b;`,
  wall: `${OLD} float c1=cloudAt(vW,.10), c2=cloudAt(vW,.46), c3=cloudAt(vW,2.2); vec3 b=diffuseColor.rgb*(.86+.22*c1)*(.93+.14*c2); float drip=texture2D(cloudMap,vec2((vW.x+vW.z)*.36,vW.y*.04)).r; b=mix(b,b*vec3(.76,.72,.64),smoothstep(.50,.80,drip)*(.25+.45*old)); b=mix(b,vec3(.50,.42,.29),smoothstep(.645,.70,c2*.55+c3*.24+c1*.21)*.6*old); diffuseColor.rgb=b;`,
  floor: 'float c1=cloudAt(vW,.07), c2=cloudAt(vW,.45), c3=cloudAt(vW,1.7); vec3 b=diffuseColor.rgb*(.80+.34*c1)*(.86+.28*c2); b=mix(b,vec3(.52,.44,.30),smoothstep(.54,.74,c2*.6+c3*.4)*.28); diffuseColor.rgb=b;', // 石上薄薄一层沙
  stone: 'float c1=cloudAt(vW,.09), c2=cloudAt(vW,.6), c3=cloudAt(vW,3.1), side_=1.-smoothstep(.2,.6,abs(normalize(vWN).y)); vec3 b=diffuseColor.rgb*vec3(1.06,1.02,.92)*(.76+.42*c1)*(.84+.32*c2)*(.92+.16*c3); b*=1.-.24*side_*smoothstep(.34,.02,vW.y+(c2-.5)*.3); b*=1.-.22*side_*smoothstep(.42,.8,texture2D(cloudMap,vec2((vW.x+vW.z)*.23,vW.y*.045+.3)).r); diffuseColor.rgb=b;', // 凝灰岩：软，发黄灰
  // 地：回廊里是扫过的砂（扇形的扫痕、中轴走出来的浅道、檐下滴水的小石、台脚一点潮）；外面草有疏密，露着土，踩出来的路、松针、落叶、墙脚的草照 groundMap（toshodaiji-yard.js）
  earth: `float c1=cloudAt(vW,.045), c2=cloudAt(vW,.33), c3=cloudAt(vW,1.9), a=abs(vW.x), z=vW.z; vec3 b=diffuseColor.rgb; vec2 q=vW.xz;
    float edge=min(28.94-a,min((a<8.2?45.24:45.94)-z,z-(a>17.8?8.06:11.5))), yard=smoothstep(-.8,-.3,edge), away=max(a-37.06,max(z-54.06,-.06-z)), line=yard>.5?edge:away;
    if(yard>.5){
      vec3 sand=mix(vec3(.52,.457,.35),vec3(.54,.478,.369),smoothstep(.15,.85,c1))*(.92+.14*c1)*(.95+.10*c3)*(.93+.14*texture2D(cloudMap,vec2(vW.x*.021+.3,z*.13)).r);
      float ax=smoothstep(2.7,1.1,a+(c2-.5)*2.2+.35*sin(z*.21)), row=z/2.3, k=floor(row); vec2 f=vec2((fract(vW.x/3.1+.5*mod(k,2.)+.23*k)-.5)*3.1,(fract(row)+.4)*2.3); float r=length(f*vec2(.8,1.))*27.+c2*2.4;
      sand*=1.+.12*smoothstep(.40,.62,c1*.6+cloudAt(vW+vec3(19.,0.,7.),.11)*.4)*sin(r)*smoothstep(1.5,.7,abs(f.x))*(1.-smoothstep(.10,.42,fwidth(r)/3.14))*(1.-.85*ax);
      sand=mix(sand,vec3(.47,.40,.30)*(.72+.56*c3),ax*.74); sand*=1.-.20*smoothstep(1.5,.25,edge+(c2-.5)*2.4); b=sand;
    } else {
      vec4 m=texture2D(groundMap,(q-vec2(${f3(PLOT[0])},${f3(PLOT[1])}))/vec2(${f3(PLOT[2])},${f3(PLOT[3])})); float blade=texture2D(cloudMap,vec2(vW.x*3.3,z*1.25)).r, tone=clamp(dot(b,vec3(.333))/.2157,.55,1.5), site=1.-smoothstep(4.,40.,max(abs(vW.x-10.)-90.,abs(z-22.)-92.));
      float thick=smoothstep(.37,.56,c1*.55+c2*.45), lush=smoothstep(.40,.64,cloudAt(vW+vec3(37.,0.,11.),.021)); vec3 soil=vec3(.37,.298,.195)*(.74+.5*c2)*(.84+.32*c3), grass=mix(vec3(.315,.275,.125),vec3(.155,.185,.072),lush*.8+.2*c2)*(.56+.86*blade);
      vec3 g=mix(soil,grass,thick*.92)*tone; g=mix(g,vec3(.165,.185,.075)*(.55+.9*blade),smoothstep(.36,.80,m.a+(c2-.5)*1.1+(c3-.5)*.4)*.8);
      g=mix(g,vec3(.50,.415,.29)*(.74+.52*c3)*(.9+.2*c1),smoothstep(.24,.74,m.r+(c2-.5)*.75+(c3-.5)*.55)*.86);
      g=mix(g,vec3(.30,.175,.092)*(.5+1.*blade),smoothstep(.14,.66,m.g+(c2-.5)*.6+(c3-.5)*.6)*.68);
      if(m.b>.02){ vec2 u=q*8.+c2*3., j=floor(u); float h=fract(sin(dot(j,vec2(12.9,78.2)))*43758.5), h2=fract(h*57.3); vec2 w=fract(u)-.5; w=mat2(cos(h*6.),-sin(h*6.),sin(h*6.),cos(h*6.))*w; float far=smoothstep(.25,.9,max(fwidth(u.x),fwidth(u.y))), leaf=mix(step(h2,m.b*.9)*smoothstep(.44,.36,length(w*vec2(1.,1.7))),m.b*.34,far); g=mix(g,mix(vec3(.56,.33,.06),vec3(.43,.11,.035),fract(h*13.7))*(.7+.5*h2),leaf*.9); }
      float path=smoothstep(3.4+1.6*c2,2.2,a)*smoothstep(${f3(SIX[5].z - 3)},${f3(SIX[5].z)},z)*smoothstep(${f3(ROAD.z1 + 60)},${f3(ROAD.z1)},z), hard=path*smoothstep(80.,68.,z); g=mix(g,vec3(.47,.385,.265)*(.8+.4*c3),path*.85); g=mix(g,vec3(.50,.45,.36)*(.62+.76*c3),hard*.7);
      b=mix(b*(.66+.58*c1)*(.82+.36*c2),g,site); b*=1.-.16*smoothstep(1.2,.1,away+(c2-.5)*1.4)*step(0.,away)*step(17.5,a);
    }
    float drop=smoothstep(.27,.17,abs(line-.34))*step(a<18.4&&z<16.?1.:0.,.5); if(drop>0.){ vec2 u=q*8.5+vec2(c3,c2)*1.3, j=floor(u), w=fract(u)-.5; float h=fract(sin(dot(j,vec2(41.3,17.7)))*43758.5), far=smoothstep(.3,1.,fwidth(u.x)+fwidth(u.y)); vec3 s=mix(vec3(.27,.235,.175),mix(vec3(.37,.335,.27),vec3(.57,.51,.41),h),mix(smoothstep(.56,.36,length(w+(h-.5)*.22)),.72,far)); b=mix(b,s,drop*(.82+.18*c3)); }
    b*=grounded(feet,feetAt,q,.88); diffuseColor.rgb=b;`, // 殿基、廊脚、塔、墙脚的接触暗（#787）
  iron: 'float c1=cloudAt(vW,1.1), c3=cloudAt(vW,9.); diffuseColor.rgb*=(.84+.3*c1)*(.9+.2*c3);',
};
const matte = (m) => { const on = m.onBeforeCompile, key = m.customProgramCacheKey; m.onBeforeCompile = (s, r) => { on.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular=vec3(0.);'); }; m.customProgramCacheKey = () => key.call(m) + ',matte'; return m; }; // 叶片不要反光
export function materials(tex, U, low) {
  const bump = (k) => (low ? null : tex[k + 'N']), look = (kind, o) => base(U, { kind: 'plain', age: AGE[kind] || null, under: UNDER, name: 'toshodaiji-' + kind, ...o });
  return {
    wood: look('wood', { map: tex.wood, normal: bump('wood'), scale: .8, bump: .6, rough: .80, detail: .85 }), roof: look('roof', { map: tex.roof, normal: tex.roofN, scale: 1.25, bump: 1, rough: .84, detail: .9, occ: false }), wall: look('wall', { map: tex.cloud, normal: bump('cloud'), scale: .5, bump: .3, rough: .95, detail: .12 }),
    stone: look('stone', { map: tex.cloud, normal: bump('cloud'), scale: .9, rough: .93, detail: .45 }), floor: look('floor', { map: tex.tile, normal: bump('tile'), scale: 1 / 2.8, bump: .5, rough: .86, detail: .75 }),
    earth: look('earth', { map: tex.ground || tex.cloud, normal: bump('ground'), scale: .47, bump: .28, rough: .97, occ: false, detail: .4 }), iron: look('iron', { map: tex.cloud, scale: 1.6, rough: .46, detail: .3, occ: false }), leaf: matte(look('leaf', { map: tex.leaf, alpha: .4, rough: .9, occ: false, side: T.DoubleSide })),
  };
}
export function uniforms(tex) { return { cloudMap: { value: tex.cloud }, groundMap: { value: tex.groundMap || null }, feet: { value: tex.feet || null }, feetAt: { value: tex.feet?.userData.area || new T.Vector4(0, 0, 1, 1) }, ambK: { value: 1 }, sunWay: { value: SUN }, hazeCol: { value: new T.Color(HAZE) }, glowCol: { value: new T.Color(GLOW) } }; }
export const fog = () => new T.FogExp2(HAZE, .0034);

// 天：高、淡，几缕秋天的卷云；西边生驹一带的山低而逆光，东边春日、高圆一带的山近，照着斜阳。山的轮廓是设计
export function sky(U) {
  const m = new T.Mesh(new T.SphereGeometry(320, 32, 18), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { cloudMap: U.cloudMap, sunWay: U.sunWay, hazeCol: U.hazeCol, glowCol: U.glowCol },
    vertexShader: 'varying vec3 r; void main(){ r=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 r; uniform sampler2D cloudMap; uniform vec3 sunWay,hazeCol,glowCol; float n1(float x,float y){ return textureLod(cloudMap,vec2(x,y),0.).r; }
      void main(){ vec3 v=normalize(r); float h=v.y, s=max(0.,dot(v,sunWay)), warm=pow(s*.5+.5,4.); vec3 low=mix(hazeCol*1.12,glowCol*1.14,warm), c=mix(low,vec3(.50,.63,.70),smoothstep(.0,.30,h)); c=mix(c,vec3(.20,.37,.56),smoothstep(.28,1.,h));
        vec2 q=v.xz/(max(h,.03)+.26), w=vec2(dot(q,vec2(.86,.5)),dot(q,vec2(-.5,.86))); float cl=texture2D(cloudMap,w*vec2(.045,.19)+.3).r*.55+texture2D(cloudMap,w*vec2(.12,.61)+.1*texture2D(cloudMap,w*.05).r).r*.45; c=mix(c,mix(vec3(.90,.89,.87),vec3(1.12,.95,.70),warm),smoothstep(.49,.76,cl)*.55*smoothstep(.04,.26,h));
        c+=vec3(1.,.77,.44)*(pow(s,420.)*3.+pow(s,16.)*.24); float a=atan(v.x,-v.z)/6.28318, west=pow(max(0.,-v.x),1.5), east=pow(max(0.,v.x),1.2);
        for(int i=0;i<3;i++){ float k=float(i), roll=n1(a*(3.+2.*k)+k*.37+.1,.31)*.70+n1(a*(11.+4.*k)+k*.7,.57)*.24+n1(a*53.+k,.83)*.06, top=(i==0?.022+.058*west+.030*east:i==1?.012+.016*west+.110*east:.004+.040*east)*(.45+1.05*roll); float in_=smoothstep(.0020,-.0010,h-top); if(in_<=0.) continue;
          float rib=n1(a*41.+h*2.+k*.3,h*2.1+.2), lit=smoothstep(.36,.62,rib+.16*v.x)*(.3+.7*step(0.,v.x)); vec3 g=mix(vec3(.17,.20,.15),vec3(.44,.40,.24),lit*.8); g=mix(g,low*.93,i==0?.72:i==1?.48:.30); c=mix(c,g,in_); }
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); m.name = 'sky'; m.frustumCulled = false; m.renderOrder = 3; return m;
}
