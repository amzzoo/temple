// 静山寺 · 须弥山的天空、远近的空气、海、云和七宝的材质（#674、#710）。依据：docs/sutra/light.md、docs/sutra/places/sumeru.md。
// 所有材质共用一份 AIR：越远越接近那个方向的天色，低处、云层里浓，高处清；山分得出前后，靠的是它，不是一层灰。
import * as T from '../vendor/three.module.min.js';
import { SEA } from './sumeru-forms.js';
import { CONTACT } from './ground-shadow.js';

export const SUN = new T.Vector3(.40, .60, .69).normalize(); // 南偏东、半高：顺着山谷照上来，阶道、崖面一边亮一边暗
export const BAND = 7;                                        // 近的、远的两版在这么多米里互相淡过去
const NOISE = 'fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))';

const AIR = `
  uniform sampler2D grainMap; uniform vec3 sunDir; uniform float clock;
  vec3 skyColor(vec3 d) {
    float h=max(d.y,0.), s=max(dot(d,sunDir),0.);
    vec3 low=mix(vec3(.70,.78,.86),vec3(1.0,.87,.68),.25+.75*pow(clamp(.5+.5*dot(normalize(d.xz+1e-5),normalize(sunDir.xz)),0.,1.),2.5));
    vec3 c=mix(low,vec3(.30,.55,.84),smoothstep(0.,.27,h));
    c=mix(c,vec3(.035,.13,.46),smoothstep(.16,.95,h));
    return c+vec3(1.,.76,.48)*(.13*pow(s,6.)+.30*pow(s,70.));
  }
  vec3 airy(vec3 c, vec3 w) {
    vec3 v=w-cameraPosition; float d=length(v); v/=d;
    float y=.5*(w.y+cameraPosition.y), thick=mix(.00185,.00085,smoothstep(0.,120.,y));
    float f=1.-exp(-max(0.,d-18.)*thick);
    return mix(c,skyColor(normalize(vec3(v.x,abs(v.y)*.55+.035,v.z)))*.97,f*.94);
  }`;

// 两个尺度的杂纹，四个通道互不相同，接缝处连续
export function grain() {
  const n = 128, data = new Uint8Array(n * n * 4);
  let seed = 41;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  for (let c = 0; c < 4; c++) {
    const v = new Float32Array(n * n);
    let amp = .5;
    for (let side = 4; side <= 64; side *= 2, amp *= .55) {
      const g = Float32Array.from({ length: side * side }, () => random() - .5), q = n / side, at = (x, y) => g[(x % side) + (y % side) * side];
      for (let i = 0; i < n * n; i++) {
        const u = (i % n) / q, w = Math.floor(i / n) / q, a = Math.floor(u), b = Math.floor(w), e = u - a, f = w - b;
        const s = e * e * (3 - 2 * e), t = f * f * (3 - 2 * f);
        v[i] += amp * ((at(a, b) * (1 - s) + at(a + 1, b) * s) * (1 - t) + (at(a, b + 1) * (1 - s) + at(a + 1, b + 1) * s) * t);
      }
    }
    for (let i = 0; i < n * n; i++) data[i * 4 + c] = Math.max(0, Math.min(255, 128 + v[i] * 210));
  }
  const t = new T.DataTexture(data, n, n);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

// plain：给反光用的那一版：没有云，多一圈暗的山影和几扇亮的天光，金银才有明有暗，不会像黄漆
export function skyMesh(uniforms, plain) {
  return new T.Mesh(new T.SphereGeometry(plain ? 50 : 1, 32, 20), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, depthTest: !plain, uniforms, defines: plain ? {} : { FULL: 1 },
    // 天空永远在最远处，跟着镜头，不受镜头远近范围影响
    vertexShader: `varying vec3 ray; void main(){ ray=position; vec4 p=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);
      #ifdef FULL
      p.z=p.w*.999999;
      #endif
      gl_Position=p;
    }`,
    fragmentShader: `varying vec3 ray; ${AIR}
      void main(){
        vec3 d=normalize(ray), c=skyColor(vec3(d.x,max(d.y,0.),d.z)); float s=max(dot(d,sunDir),0.);
        #ifdef FULL
        c+=vec3(1.,.93,.75)*1.8*smoothstep(.99935,.9997,s);
        vec2 q=d.xz/(max(d.y,0.)+.14); // 卷云：两层，拉成长丝
        float w=texture2D(grainMap,q*vec2(.045,.028)+vec2(clock*.0006,0.)).r*.55+texture2D(grainMap,q*vec2(.10,.24)+q.yx*.03).g*.3+texture2D(grainMap,q*vec2(.33,.55)).b*.15;
        c=mix(c,vec3(1.,.97,.93),smoothstep(.50,.72,w)*smoothstep(.03,.22,d.y)*.66);
        #else
        float a=atan(d.x,d.z), row=.5+.5*sin(a*7.+1.7*sin(a*3.));
        c=mix(c*1.15,vec3(.10,.13,.22)+.25*row*vec3(.5,.45,.4),smoothstep(-.02,.02,d.y)*(1.-smoothstep(.10+.12*row,.17+.14*row,d.y))*.7);
        c=mix(c,mix(vec3(.62,.50,.33),vec3(.20,.17,.16),smoothstep(-.1,-.9,d.y)),1.-smoothstep(-.05,.0,d.y));
        c+=vec3(1.,.92,.78)*(7.*smoothstep(.965,.99,s)+.8*smoothstep(.6,.95,s))+vec3(.9,.97,1.1)*1.3*smoothstep(.86,.97,cos(a*3.+.6))*smoothstep(.2,.3,d.y)*(1.-smoothstep(.5,.62,d.y));
        #endif
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  }));
}

// 七宝：颜色、金属度、粗糙度、自己的光、边上透出来的另一色（docs/sutra/light.md：琉璃边金，水精边带虹）
const PALETTE = `
  vec3 gemColor(int i, vec3 p, vec4 g, out float metal, out float rough, out float glow, out vec3 rim) {
    metal=0.; rough=.3; glow=0.; rim=vec3(.5);
    if (i==0) { metal=.92; rough=.24+.2*g.r; glow=.05; rim=vec3(1.,.72,.3); return mix(vec3(.86,.44,.10),vec3(1.,.66,.25),g.g); }
    if (i==1) { metal=.9; glow=.03; rough=.2+.2*g.g; rim=vec3(.8,.9,1.); return vec3(.80,.84,.90)*(.86+.24*g.r); }
    if (i==2) { rough=.06; glow=.10; rim=mix(vec3(.7,.95,1.),vec3(1.,.8,.95),g.a); return mix(vec3(.42,.72,.84),vec3(.86,.95,.98),smoothstep(.3,.72,g.b)); }
    if (i==3) { rough=.14; glow=.04; rim=vec3(.5,.62,1.); float v=smoothstep(.655,.72,g.a); metal=v*.8; return mix(mix(vec3(.012,.045,.27),vec3(.05,.21,.60),g.r),vec3(.95,.66,.25),v*.8); }
    if (i==4) { rough=.11; glow=.05; rim=vec3(1.,.35,.2); return mix(vec3(.30,.008,.03),vec3(.70,.05,.055),g.g); }
    if (i==5) { rough=.16; rim=vec3(1.,.7,.45); float b=.5+.5*sin((p.y*4.+g.r*9.+g.g*5.)*2.4); return mix(vec3(.40,.085,.035),vec3(.85,.50,.30),b*b*.75); }
    if (i==6) { rough=.2; rim=vec3(1.,.85,.8); return mix(vec3(.70,.64,.55),vec3(.88,.84,.76),g.r)+.03*sin(vec3(0.,2.,4.)+g.g*14.); }
    rough=.14; glow=.05; rim=vec3(1.,.9,.6);
    float h=floor(fract(dot(floor(p*2.2),vec3(.37,.61,.23)))*5.);
    return h<1. ? vec3(.55,.025,.05) : h<2. ? vec3(.04,.15,.55) : h<3. ? vec3(.95,.60,.18) : h<4. ? vec3(.50,.80,.92) : vec3(.08,.42,.28);
  }`;

const TONED = '#include <tonemapping_fragment>\n gl_FragColor.rgb=airy(gl_FragColor.rgb,vW);';

export function jewelled(uniforms, envMap, { solid = false, water = null, ...extra } = {}) {
  const mat = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, envMap, envMapIntensity: 1, fog: false, ...extra });
  if (solid) mat.defines.SOLID = 1; // 网、栏的空处直接不画（不用半透明）
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = `attribute float surface; attribute vec4 pair; varying float vTag; varying vec2 vPair; varying vec3 vW, vO, vNW; varying vec2 vSwap; uniform vec4 peek;\n` + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vTag=surface; vPair=pair.xy; vO=position; vSwap=vec2(0.);
      if (surface==10.) vTag=20.+pair.x; else if (surface==11.||surface==42.) vTag=20.+pair.y; else if (surface==5.) vTag=20.;
      if (surface==42.) vTag+=30.;
      vec4 jw=vec4(transformed,1.); vec3 jn=objectNormal;
      #ifdef USE_INSTANCING
      jw=instanceMatrix*jw; jn=mat3(instanceMatrix)*jn;
      if (pair.w!=0.&&peek.w>.5) vSwap=vec2((distance(instanceMatrix[3].xyz,peek.xyz)-pair.z)/${BAND.toFixed(1)},pair.w);
      #endif
      vW=(modelMatrix*jw).xyz; vNW=normalize(mat3(modelMatrix)*jn);`);
    s.fragmentShader = `varying float vTag; varying vec2 vPair, vSwap; varying vec3 vW, vO, vNW; uniform vec4 peek, nearArea; uniform sampler2D nearMap; ${CONTACT}
      float jMetal, jRough, jGlow; vec3 jBump=vec3(0.), jRim=vec3(0.); ${AIR} ${PALETTE}
      float edge(float d) { float w=fwidth(d); return smoothstep(-w,w,d); }
      // 莲花纹：n 瓣，半径 r；大于 0 在花里
      float lotus(vec2 p, float n, float r) { float f=abs(fract(atan(p.y,p.x)/6.2831853*n)-.5)*2.; return r*(.66+.34*pow(1.-f,.62))-length(p); }
      ` + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      if (vSwap.y!=0.&&(vSwap.y<0.)==(${NOISE}<vSwap.x)) discard;
      if (vTag<30.5&&peek.w>.5) { vec3 ab=peek.xyz-cameraPosition, ap=vW-cameraPosition; float t=dot(ap,ab)/dot(ab,ab); if (t>0.&&t<.88&&length(ap-ab*t)<.9+${NOISE}*1.1) discard; } // 挡在镜头和访客之间的，打成网点`).replace('#include <color_fragment>', `
      int tag=int(vTag+.5); vec3 leaf=vColor.rgb; bool isLeaf=tag>=50; diffuseColor.rgb*=isLeaf?vec3(vColor.r):vColor.rgb; if (isLeaf) tag-=30; jMetal=0.; jRough=.62; jGlow=0.;
      vec3 bend=abs(vNW)+1e-5;
      vec2 guv=bend.y>.7 ? vW.xz : bend.x>bend.z ? vW.zy : vW.xy;
      vec4 g=texture2D(grainMap,guv*.13), fine=texture2D(grainMap,guv*.83);
      if (tag>=20 && tag<28) {
        diffuseColor.rgb*=gemColor(tag-20,vW,mix(g,fine,.4),jMetal,jRough,jGlow,jRim);
        if (isLeaf) { // 扇叶：褶、裂开的叶缘，尖上带金
          float r=leaf.b, a=(leaf.g-.5*(1.-r))/max(r,.05), t=fract(a*15.)-.5, w=fwidth(a*15.), far=smoothstep(.25,.7,w);
          float cut=.5-.46*smoothstep(.62,1.,r)*(1.-far); if (abs(t)>cut) discard;
          float fold=(1.-abs(t)*4.)*(1.-far); diffuseColor.rgb*=(.62+.45*r)*(1.+.28*fold); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.74,.34),.45*smoothstep(.72,1.,r)); jGlow+=.10; jRough=max(jRough,.3); jMetal*=.7;
        } else {
          // 立面上刻的缠枝圆纹，和手工锤打的起伏；远了就淡掉，不闪
          vec2 c0=guv/.46; float w=max(fwidth(c0.x),fwidth(c0.y)), near=1.-smoothstep(.05,.28,w);
          vec2 p=fract(c0)-.5, q=fract(c0+.5)-.5;
          float cut=min(abs(length(p)-.5),abs(length(q)-.5)), line=(1.-smoothstep(.018,.03+w,cut))*step(bend.y,.6)*near;
          diffuseColor.rgb*=1.-.16*line; jRough+=.2*line; diffuseColor.rgb*=.80+.4*texture2D(grainMap,guv*.031).a;
          jBump=(vec3(fine.r,g.g,fine.b)-.5)*(.16+.16*jMetal)*near;
        }
      }
      else if (tag==40) { // 罗网：斜格加珠
        vec2 q=vec2(vO.z+vO.y,vO.z-vO.y)*2.6, f=.5-abs(fract(q)-.5), w=fwidth(q)*1.1;
        float line=1.-min(smoothstep(.05,.05+w.x,f.x),smoothstep(.05,.05+w.y,f.y)), knot=1.-smoothstep(.15,.15+w.x,length(f)), far=smoothstep(.25,.9,max(w.x,w.y));
        diffuseColor.rgb*=gemColor(int(vPair.x+.5),vW,g,jMetal,jRough,jGlow,jRim); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.95,.85),knot*(1.-far)*.6); jGlow+=.08;
        float a=mix(max(line,knot),.34,far);
        #ifdef SOLID
          if (a<${NOISE}*.9+.05) discard;
        #else
          diffuseColor.a=a; if (a<.04) discard;
        #endif
      }
      else if (tag==41) { // 远处的栏楯：柱、三道横桄、圆纹
        vec2 q=vec2(vO.z/1.5,vO.y); float w=fwidth(q.y), post=1.-smoothstep(.08,.08+fwidth(q.x),abs(fract(q.x+.5)-.5)), bar=1.-smoothstep(.10,.10+w,abs(fract((q.y-.17)/.34)-.5)*.34), top=step(1.18,q.y);
        float a=max(max(post,bar),top); a=mix(a,.72,smoothstep(.1,.34,w)); if (a<${NOISE}*.9+.05) discard;
        diffuseColor.rgb*=gemColor(int((post>.5||top>.5?vPair.x:vPair.y)+.5),vW,g,jMetal,jRough,jGlow,jRim)*(.55+.45*smoothstep(0.,1.2,q.y));
      }
      else if (tag==31) { // 七宝阶道：中间车磲，两边各七道宝线，踢面刻莲瓣
        float wide=vPair.x, x=wide-abs(vW.x), k=x/(wide*.15)*7.; vec3 rim_;
        vec3 c=gemColor(6,vW,mix(g,fine,.4),jMetal,jRough,jGlow,rim_); jRim=rim_;
        float slab=abs(fract(vW.x/(wide*.2)+.5)-.5)*wide*.2; c*=.78+.22*smoothstep(0.,.05,slab); c*=.9+.2*fract(sin(floor(vW.x/(wide*.2)+.5)*7.3+floor(vW.y/.16+.01)*3.1)*43.7);
        float mid=smoothstep(wide*.16,wide*.16-.04,abs(vW.x)); // 正中一条莲花路
        if (vPair.y>.5) { float n=wide*2./.42, f=abs(fract(vW.x/.42)-.5)*2., y=fract(vW.y/.16+.001); c=k<7. ? vec3(.80,.55,.25)*(.7+.3*y) : c*mix(.72,1.02,smoothstep(.0,.35,1.-f*f-y*.8+.12)); }
        else if (k<7.) {
          float f=fract(k); int i=int(k); i=i==0?0:i==1?3:i==2?2:i==3?4:i==4?6:i==5?5:0;
          c=gemColor(i,vW,mix(g,fine,.45),jMetal,jRough,jGlow,jRim);
          float r=smoothstep(.17,.17+fwidth(k),min(f,1.-f)); c=mix(vec3(.95,.60,.22),c,r); jMetal=mix(.75,jMetal,r);
        } else if (mid>0.) { vec2 p=vec2(vW.x,fract(vW.z/2.2)*2.2-1.1); float e=edge(lotus(p,12.,wide*.13)), i2=edge(lotus(p,12.,wide*.13-.07)); vec3 r2; float a,b,q; c=mix(c,vec3(.95,.62,.24),(e-i2)*mid); c=mix(c,gemColor(3,vW,g,a,b,q,r2)*.9+.05,i2*mid*.55); }
        diffuseColor.rgb*=c; jRough=max(jRough,.26);
      }
      else if (tag==32) { // 平台：莲花宝地；四天王天正中一朵大的
        float cell=vPair.x<.5?8.:4.; vec2 c0=vW.xz/cell, id=floor(c0), p=(fract(c0)-.5)*cell; vec3 r2;
        vec3 gilt=vec3(.95,.62,.22), ground=gemColor(6,vW,mix(g,fine,.4),jMetal,jRough,jGlow,jRim)*vec3(.90,.89,.90);
        float checker=mod(id.x+id.y,2.), S=cell*.25;
        ground=mix(ground,vec3(.30,.44,.58)*(.7+.6*g.r),checker*.62);
        float l=length(p), sq=max(abs(p.x),abs(p.y)), h=cell*.5;
        float m1=edge(lotus(p,16.,1.45*S)), m2=edge(lotus(p,16.,1.38*S)), m4=edge(lotus(p,8.,.86*S)), m5=edge(lotus(p,8.,.79*S)), m3=edge(.24*S-l), br=max(1.-edge(h-.05-sq),edge(sq-h+.30)*edge(h-.24-sq));
        float a,b,q; vec3 petal=gemColor(checker>.5 ? 3 : 5,vW,g,a,b,q,r2);
        vec3 pale=mix(ground,vec3(.80,.76,.70),.6), inner=mix(petal,vec3(.55,.60,.66),.15); float line=max(max(m1-m2,m4-m5),max(br*.9,m3));
        if (vPair.x<.5) { // 大莲花：三圈瓣，一圈宝石一圈金
          vec2 o=vW.xz-vec2(0.,-257.); float R=length(o); if (R<15.2) {
            float A=edge(lotus(o,24.,14.6)), A2=edge(lotus(o,24.,14.3)), B=edge(lotus(o.yx,16.,10.4)), B2=edge(lotus(o.yx,16.,10.1)), C=edge(lotus(o,12.,6.2)), C2=edge(lotus(o,12.,5.95)), D=edge(2.1-R), D2=edge(1.9-R), ring=edge(15.2-R)-edge(14.95-R);
            vec3 blue=gemColor(3,vW,g,a,b,q,r2), red=gemColor(4,vW,g,a,b,q,r2), ice=gemColor(2,vW,g,a,b,q,r2), base=vec3(.78,.74,.68)*(.85+.25*g.r);
            ground=mix(base,blue,A2); ground=mix(ground,ice*.9,B2); ground=mix(ground,red,C2); ground=mix(ground,vec3(.95,.62,.22),D2);
            m2=m5=0.; line=max(max(max(A-A2,B-B2),max(C-C2,D)),ring);
          } }
        ground=mix(ground,pale,m2); ground=mix(ground,inner,m5); ground=mix(ground,gilt,line);
        jMetal=line*.8; jRough=.16+.2*fine.r; jBump=(fine.rgb-.5)*.03;
        diffuseColor.rgb*=ground*(.86+.28*texture2D(grainMap,vW.xz*.017).r);
      }
      else if (tag==43) { // 殿里的地和藻井：以殿心为中心的一圈圈莲瓣
        vec2 o=vO.xz; float R=length(o); vec3 r2; float a,b,q;
        vec3 c=gemColor(6,vW,mix(g,fine,.4),jMetal,jRough,jGlow,jRim)*.92, blue=gemColor(3,vW,g,a,b,q,r2), second=gemColor(int(vPair.y+.5),vW,g,a,b,q,r2);
        float A=edge(lotus(o,20.,4.9)), A2=edge(lotus(o,20.,4.78)), B=edge(lotus(o.yx,20.,3.6)), B2=edge(lotus(o.yx,20.,3.5)), sq=min(5.-min(abs(o.x),abs(o.y)),11.), fr=edge(sq-.18)-edge(sq-.30), tile=R>5.05?max(edge(.03-abs(fract(o.x/1.25)-.5)*1.25),edge(.03-abs(fract(o.y/1.25)-.5)*1.25)):0.;
        c=mix(c,mix(blue,vec3(.5),.12),A2); c=mix(c,second,B2); float line=max(max(A-A2,B-B2),max(fr,tile*.7)); c=mix(c,vec3(.95,.62,.22),line); jMetal=line*.8; jRough=.14+.14*fine.r; diffuseColor.rgb*=c; jGlow=.06;
      }
      else if (tag==33) { // 花园：短草和小花，一重一色
        vec4 dot_=texture2D(grainMap,vW.xz*1.7);
        vec3 c=mix(vec3(.020,.10,.055),vec3(.17,.34,.10),clamp(dot_.r*1.1+g.g*.7-.45,0.,1.)); vec3 r2;
        float a,b,q; c=mix(c,gemColor(int(mod(vPair.x+2.,7.)),vW,g,a,b,q,r2)*1.25,smoothstep(.57,.64,texture2D(grainMap,vW.xz*2.9).b)*smoothstep(.40,.55,fine.a)*.95);
        jRough=.85; diffuseColor.rgb*=c;
      }
      else if (tag==34) { // 金沙；靠水的一圈湿
        float ripple=.5+.5*sin(vW.z*5.+g.r*13.+g.g*7.+sin(vW.x*.5)*1.7); ripple*=1.-smoothstep(.3,1.4,fwidth(vW.z*5.)); vec4 wide=texture2D(grainMap,vW.xz*.021);
        vec3 c=mix(vec3(.66,.42,.17),vec3(.95,.74,.42),clamp(g.g*.6+ripple*.26+wide.r*.7-.35,0.,1.));
        float spark=smoothstep(.76,.88,texture2D(grainMap,vW.xz*3.1).a*.6+fine.b*.5)*(1.-smoothstep(12.,40.,distance(vW,cameraPosition)));
        float swash=${SEA.toFixed(2)}+.17+.09*sin(clock*.6+vW.x*.12)+.12*(g.r-.5), wet=1.-smoothstep(swash,swash+.22,vW.y);
        c=mix(c,vec3(1.3,1.05,.55),spark*.8); jMetal=spark*.7; jRough=mix(.8,.2,wet); jBump=vec3((ripple-.5)*.25,0.,(fine.r-.5)*.2);
        c*=mix(1.,.52,wet); c=mix(c,vec3(.95,.97,.95),(1.-smoothstep(.0,.035,abs(vW.y-swash)))*.75*smoothstep(.35,.6,fine.r));
        diffuseColor.rgb*=c;
      }
      else if (tag==36) { // 莲池的水：清的，看得到池底的宝沙，水面映天
        vec2 r=texture2D(grainMap,vW.xz*.11+clock*vec2(.006,.004)).rg-.5, r1=texture2D(grainMap,vW.zx*.37-clock*vec2(.011,.008)).ba-.5; jBump=vec3(r.x+r1.x*.6,0.,r.y+r1.y*.6)*.22;
        float web=1.-abs(texture2D(grainMap,vW.xz*.16+r*.2+clock*.004).g-.5)*9.; diffuseColor.rgb*=mix(vec3(.02,.20,.27),vec3(.10,.50,.52),g.r)+vec3(.5,.6,.45)*max(web,0.)*.22; jRough=.03; jGlow=.05;
      }
      else diffuseColor.rgb*=.78+.44*g.r;
      if (tag>=31 && tag<=34 && bend.y>.6) diffuseColor.rgb*=grounded(nearMap,nearArea,vW.xz,1.);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=jRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=jMetal;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+(viewMatrix*vec4(jBump,0.)).xyz);')
      // 薄边透光：边上亮一圈另一色；「四天王宮殿……光明」：宝自己也有一点光
      .replace('#include <emissivemap_fragment>', 'float jEdge=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.); totalEmissiveRadiance+=diffuseColor.rgb*jGlow+jRim*jEdge*(1.-jMetal*.6)*.20*step(.01,jRim.r);')
      .replace('#include <tonemapping_fragment>', TONED);
  };
  mat.customProgramCacheKey = () => 'sumeru-jewel' + solid;
  return mat;
}

export function rock(uniforms, envMap) {
  const mat = new T.MeshStandardMaterial({ vertexColors: true, envMap, envMapIntensity: .9, fog: false });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = 'varying vec3 vW, vNW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz; vNW=objectNormal;');
    s.fragmentShader = `varying vec3 vW, vNW; float jMetal, jRough, jRimK; vec3 jN; ${AIR}\n` + s.fragmentShader.replace('#include <color_fragment>', `
      vec3 data=vColor.rgb; float ao=data.r*data.r, ridge=clamp((data.b-.5)*2.6,-1.,1.);
      vec3 flat_=normalize(cross(dFdx(vW),dFdy(vW))), sm=normalize(vNW); if (dot(flat_,sm)<0.) flat_=-flat_; vec3 fn=normalize(flat_*.62+sm*.5), an=abs(fn);
      vec2 side=an.x>an.z ? vW.zy : vW.xy; float dist=distance(vW,cameraPosition);
      vec4 broad=texture2D(grainMap,side*vec2(.017,.006)+vW.xz*.002), streak=texture2D(grainMap,side*vec2(.21,.017)), fine=texture2D(grainMap,side*vec2(.55,.16)+vW.xz*.05), huge_=texture2D(grainMap,vW.xz*.0035+vW.y*.002);
      float steep=1.-smoothstep(.5,.85,abs(sm.y));
      // 直立的晶柱：竖的细棱，近处再细一层
      vec3 along=normalize(vec3(fn.z,0.,-fn.x)+1e-5); float nearK=1.-smoothstep(60.,170.,dist);
      jN=normalize(fn+steep*(along*((streak.r-.5)*1.5+(fine.g-.5)*.9*nearK)+vec3(0.,1.,0.)*(fine.r-.5)*.5*nearK));
      // 四面四宝：南琉璃、东银、西水精、北金，交界处互相渗进去
      float bx=vW.x+(broad.r-.5)*70., bz=vW.z+(broad.g-.5)*50.;
      float tone=clamp(data.b*.35+streak.b*.75+huge_.r*.5-.42,0.,1.), up01=smoothstep(10.,170.,vW.y);
      vec3 c=mix(mix(vec3(.010,.045,.21),vec3(.045,.24,.55),tone),mix(vec3(.05,.17,.46),vec3(.30,.58,.84),tone),up01*.8);
      c=mix(c,mix(vec3(.02,.30,.36),vec3(.10,.55,.58),tone),smoothstep(.55,.72,huge_.g)*.55); // 青绿的一片一片
      c=mix(c,vec3(.72,.78,.86)*(.6+.6*streak.g),smoothstep(105.,150.,bx));
      c=mix(c,vec3(.55,.82,.90)*(.6+.6*streak.g),smoothstep(105.,150.,-bx));
      c=mix(c,vec3(.88,.60,.22)*(.6+.6*streak.g),smoothstep(505.,560.,-bz));
      // 四峰「雜色間廁，七寶所成」：一层一层的宝
      float t=vW.y*.095+broad.b*3.+fine.r*.25, k=mod(floor(t),5.), seam=1.-smoothstep(.0,.07,abs(fract(t)-.5)*-1.+.5);
      vec3 gem=k<1.?vec3(.92,.62,.22):k<2.?vec3(.58,.84,.93):k<3.?vec3(.55,.11,.11):k<4.?vec3(.90,.86,.80):vec3(.08,.27,.64);
      c=mix(c,gem*(.6+.7*streak.g),data.g*.8);
      c*=.62+.75*texture2D(grainMap,side*vec2(.9,.06)).b;
      // 金脉：顺着岩层走的细线，和斜着的一两道
      float bed=vW.y+9.*broad.r+4.*streak.a, v=abs(fract(bed/13.)-.5)*13., w=fwidth(bed), lay=(1.-smoothstep(.10,.18+w*1.2,v))*smoothstep(.45,.6,broad.a+.12*(fine.a-.5));
      float x2=abs(texture2D(grainMap,side*vec2(.03,.017)+7.3).g-.5+(fine.b-.5)*.05), w2=fwidth(x2), vein=max(lay,(1.-smoothstep(.004,.008+w2*1.4,x2))*smoothstep(.45,.6,broad.b));
      vein=max(vein*steep,data.g*seam*.8); c=mix(c,vec3(1.,.68,.26),vein*.9); jMetal=vein*.85; jRough=.24+.3*fine.g;
      c*=1.+.55*max(ridge,0.); c=mix(c,vec3(.75,.88,1.)*max(c.b,.25),max(ridge,0.)*.28*(1.-data.g)); ao*=1.-.45*max(-ridge,0.);
      // 石顶长草苔，山脚金沙
      float up=smoothstep(.66,.88,sm.y)*(1.-data.g);
      c=mix(c,mix(vec3(.05,.22,.13),vec3(.30,.46,.16),clamp(fine.r*.8+broad.a*.7-.25,0.,1.)),up*.9); jRough=mix(jRough,.9,up); jMetal*=1.-up;
      c=mix(c,vec3(.86,.60,.27)*(.7+.5*fine.g),(1.-smoothstep(.8,4.5+4.*(broad.a-.5),vW.y))*.9);
      jRimK=(1.-up)*(1.-jMetal); diffuseColor.rgb=c*mix(ao,1.,.06);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=jRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=jMetal;')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(jN,0.)).xyz);')
      .replace('#include <emissivemap_fragment>', 'float jEdge=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.); totalEmissiveRadiance+=vec3(.16,.34,.62)*jEdge*.22*jRimK*data.r;')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=.35+.65*data.r; reflectedLight.indirectSpecular*=data.r*data.r;')
      .replace('#include <tonemapping_fragment>', TONED);
  };
  mat.customProgramCacheKey = () => 'sumeru-rock';
  return mat;
}

// 七金山：金的山脊，一重比一重淡
export function ringMaterial(uniforms) {
  return new T.ShaderMaterial({ uniforms, vertexColors: true, side: T.DoubleSide,
    vertexShader: 'varying vec3 vW, vN, vC; void main(){ vC=color; vN=normal; vec4 p=modelMatrix*vec4(position,1.); vW=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: `varying vec3 vW, vN, vC; ${AIR}
      void main(){ vec3 n=normalize(vN); if (dot(n,cameraPosition-vW)<0.) n=-n;
        vec2 a=vec2(atan(vW.x,vW.z+270.)*60.,vW.y); vec4 g=texture2D(grainMap,a*vec2(.16,.012)), f=texture2D(grainMap,a*vec2(.6,.05));
        n=normalize(n+vec3(g.r-.5,(f.b-.5)*.4,g.g-.5)*1.2); float sun=max(dot(n,sunDir),0.), sky=.5+.5*n.y;
        vec3 c=mix(vec3(.42,.21,.06),vec3(.95,.62,.22),clamp(g.b*.6+f.r*.5-.1,0.,1.)); c*=(sun*1.55+.42*sky)*mix(.45,1.,vC.r); c+=vec3(1.,.75,.4)*pow(max(dot(reflect(normalize(vW-cameraPosition),n),sunDir),0.),18.)*.5;
        c=mix(c,vec3(.10,.24,.16)*(.5+sun),smoothstep(.45,.62,f.a*.6+g.a*.4)*(1.-smoothstep(.2,.7,vC.r-.55))*.5);
        gl_FragColor=vec4(airy(c,vW),1.);
        #include <colorspace_fragment>
      }` });
}

export function seaMesh(uniforms) {
  const mesh = new T.Mesh(new T.RingGeometry(1, 2900, 96, 14), new T.ShaderMaterial({ uniforms,
    vertexShader: 'varying vec3 vW; void main(){ vec4 p=modelMatrix*vec4(position,1.); vW=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: `varying vec3 vW; ${AIR}
      void main(){
        vec3 v=vW-cameraPosition; float d=length(v); v/=d;
        vec2 a=texture2D(grainMap,vW.xz*.011+clock*vec2(.0045,.003)).rg-.5, b=texture2D(grainMap,vW.zx*.047-clock*vec2(.009,.006)).gb-.5, e=texture2D(grainMap,vW.xz*.23+clock*vec2(.02,-.016)).ba-.5, l=texture2D(grainMap,vW.xz*.0016+clock*.0004).ra-.5;
        float calm=1./(1.+d*.010);
        vec2 slope=(a*1.1+b*.9*calm+e*.6*calm*calm)*.6*(calm*.8+.05);
        vec3 n=normalize(vec3(slope.x,1.,slope.y)), r=reflect(v,n); r.y=abs(r.y);
        float fres=.03+.97*pow(1.-max(dot(-v,n),0.),5.);
        vec2 out_=vec2(max(abs(vW.x)-34.,0.),max(vW.z-44.,0.)); float shore=smoothstep(46.,0.,length(out_))*step(-20.,vW.z);
        float base=smoothstep(60.,0.,length(vec2(max(abs(vW.x)-196.,0.),max(max(vW.z-4.,-680.-vW.z),0.)))); // 山脚的浅水
        vec3 deep=mix(vec3(.008,.085,.21),vec3(.02,.22,.34),clamp(.5+l.x*1.6+a.x*.5,0.,1.)); deep=mix(deep,vec3(.06,.42,.46),clamp(max(shore*.95,base*.55)+a.x*.25,0.,1.));
        vec3 sky=skyColor(r);
        // 山映在水里：反射出去的那条线碰到山的方块就压暗、带蓝
        float hit=smoothstep(.42,.10,r.y)*base*step(vW.z,60.); sky=mix(sky,vec3(.10,.22,.42),hit*.6*smoothstep(0.,-.5,r.z+.25));
        vec3 c=mix(deep,sky,fres*.9);
        float sp=max(dot(r,sunDir),0.); c+=vec3(1.,.84,.58)*(pow(sp,420.)*4.+pow(sp,30.)*.16);
        c+=vec3(.9,.95,1.)*smoothstep(.71,.80,texture2D(grainMap,vW.xz*vec2(.05,.09)+clock*vec2(.006,.002)).b+l.y*.25)*calm*.35; // 浪花
        gl_FragColor=vec4(airy(c,vW),1.);
        #include <colorspace_fragment>
      }` }));
  mesh.rotation.x = -Math.PI / 2; mesh.position.set(0, SEA, -200);
  return mesh;
}

// 云：一团一个朝着镜头的方片，朝着太阳的一边亮、背面带紫蓝；靠近镜头就淡掉。spots：[x, y, z, 宽, 浓]
export function cloudMesh(uniforms, spots) {
  const g = new T.InstancedBufferGeometry(), quad = new T.PlaneGeometry(1, 1);
  g.index = quad.index; g.setAttribute('position', quad.getAttribute('position'));
  g.setAttribute('spot', new T.InstancedBufferAttribute(new Float32Array(spots.flatMap((s) => s.slice(0, 4))), 4));
  g.setAttribute('thick', new T.InstancedBufferAttribute(new Float32Array(spots.map((s) => s[4] ?? .85)), 1));
  g.instanceCount = spots.length;
  const mesh = new T.Mesh(g, new T.ShaderMaterial({ uniforms, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 spot; attribute float thick; varying vec2 q, sun2; varying float id, near; varying vec3 vW; uniform float clock; uniform vec3 sunDir;
      void main(){ q=position.xy*2.; id=fract(spot.x*.137+spot.z*.071+spot.y*.03);
        vec3 c=spot.xyz+vec3(sin(clock*.016+id*40.)*spot.w*.05,0.,0.); vW=c; vec4 p=viewMatrix*vec4(c,1.); sun2=(viewMatrix*vec4(sunDir,0.)).xy;
        near=smoothstep(spot.w*.18,spot.w*.75,-p.z)*thick; p.xy+=position.xy*spot.w*vec2(1.,.46); gl_Position=projectionMatrix*p; if (near<.01) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: `varying vec2 q, sun2; varying float id, near; varying vec3 vW; ${AIR}
      float puff(vec2 p){ vec2 u=p*vec2(.24,.13)+id*vec2(7.3,3.1); return texture2D(grainMap,u+clock*.0007).r*.52+texture2D(grainMap,u*2.6-clock*.001).g*.30+texture2D(grainMap,u*6.3).b*.18; }
      void main(){ float n=puff(q), m=puff(q+sun2*.13);
        float body=1.-length(q*vec2(1.,1.+.35*step(q.y,0.))), a=smoothstep(.10,.72,body*1.15+(n-.5)*2.4)*smoothstep(0.,.42,body);
        float lit=clamp(.52+(n-m)*5.2+q.y*.35,0.,1.);
        vec3 c=mix(vec3(.50,.58,.78),vec3(1.05,1.,.93),lit); gl_FragColor=vec4(airy(c,vW),a*near);
        #include <colorspace_fragment>
      }` }));
  mesh.frustumCulled = false; mesh.renderOrder = 5;
  return mesh;
}

// 「無數眾鳥相和而鳴」：几群白鸟绕着山飞
export function birdMesh(uniforms, n) {
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute([0, 0, .5, 0, 0, -.35, -1, 0, -.1, 0, 0, .5, 1, 0, -.1, 0, 0, -.35], 3));
  g.setAttribute('seat', new T.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, (_, i) => { const f = Math.sin(Math.floor(i / 4) * 12.9898 + (i % 4) * 78.233) * 43758.5453; return f - Math.floor(f); }), 4));
  g.instanceCount = n;
  const mesh = new T.Mesh(g, new T.ShaderMaterial({ uniforms, side: T.DoubleSide,
    vertexShader: `attribute vec4 seat; uniform float clock; varying vec3 vW;
      void main(){ float flock=floor(seat.w*4.), a=clock*(.045+.01*flock)+flock*1.7+seat.x*.35, r=24.+flock*12.+seat.y*9., h=a+1.5708;
        vec3 c=vec3(sin(a)*r,18.+flock*24.+seat.z*7.+sin(a*3.)*1.5,-46.-flock*78.+cos(a)*r);
        vec3 p=position*.95; p.y+=abs(position.x)*sin(clock*6.+seat.x*30.)*.5;
        vW=c+vec3(p.x*cos(h)+p.z*sin(h),p.y,-p.x*sin(h)+p.z*cos(h)); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: `varying vec3 vW; ${AIR} void main(){ gl_FragColor=vec4(airy(vec3(.98,.96,.93),vW),1.);
        #include <colorspace_fragment>
      }` }));
  mesh.frustumCulled = false;
  return mesh;
}

// 门里的光：走进去就到忉利天，不用牌子
export function glowMesh(uniforms, w, h) {
  return new T.Mesh(new T.PlaneGeometry(w, h), new T.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 q; uniform float clock; void main(){ float x=abs(q.x-.5)*2., a=(1.-smoothstep(.1,1.,x))*(1.-smoothstep(.1,1.,q.y));
      gl_FragColor=vec4(vec3(1.,.80,.48)*a*(.42+.05*sin(clock*.8)),1.);
      #include <colorspace_fragment>
    }` }));
}
