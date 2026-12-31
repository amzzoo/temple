// 静山寺 · 佛光寺的光和材质：秋天下午，太阳在西南偏西，斜照东大殿朝西的正面；檐下、殿里照位置压暗。
// 材质是 three 自带的 MeshStandardMaterial 加几段：贴图只取深浅（颜色在顶点上）、旧木旧瓦的斑驳、檐下的暗、带方向的雾。
import * as T from '../vendor/three.module.min.js';
import { normalMap } from './normal-map.js';
import { photoPath } from './photo-textures.js';
import { FLOOR, HALL, WENSHU } from '../shared/foguang.js';
import { noise, fbm } from './foguang-kit.js';

export const SUN = new T.Vector3(-.80, .43, .40).normalize();
const HAZE = 0xb9b7ae, GLOW = 0xf2d3a0;

// ---- 程序算的贴图：旧木、方砖、平闇、松针 ----
function* grid(n, f) { const h = new Float32Array(n * n); for (let y = 0; y < n; y++) { for (let x = 0; x < n; x++) h[y * n + x] = f(x / n, y / n); if (y % 16 === 15) yield; } return h; }
function toTexture(h, n, k = 1) {
  const b = new Uint8Array(n * n * 4); h.forEach((v, i) => { const c = Math.max(0, Math.min(255, v * 255 * k)); b.set([c, c, c, 255], i * 4); });
  const t = new T.DataTexture(b, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
const wrap = (f) => (x, y) => { const a = f(x, y), b = f(x - 1, y), c = f(x, y - 1), d = f(x - 1, y - 1); return (a * (1 - x) + b * x) * (1 - y) + (c * (1 - x) + d * x) * y; }; // 接得上边
export function* textures() { // 每 yield 一次可以让出（warm.js 的 pacer）
  const n = 256, wood = yield* grid(n, wrap((x, y) => { // 木纹顺着 y：细纹、裂缝、一两个节
    const bend = noise(x * 3 + 20, y * 1.6 + 7) * .09, g = noise((x + bend) * 46 + 50, y * 2.2 + 9), f = noise((x + bend) * 110 + 9, y * 5 + 31), crack = noise((x + bend * .6) * 24 + 77, y * 1.3 + 3);
    return .62 + (g - .5) * .3 + (f - .5) * .16 - (crack > .8 ? (crack - .8) * 2.6 : 0);
  }));
  const tile = yield* grid(n, (x, y) => { // 四块方砖：缝、磨圆的边、每块深浅不同
    const j = Math.floor(y * 4), sx = x * 4 + (j % 2) * .5, i = Math.floor(sx) % 4, u = sx - Math.floor(sx), v = y * 4 - j, e = Math.min(u, v, 1 - u, 1 - v), chip = noise(x * 40, y * 40) * .035;
    return (e < .010 + chip * .5 ? .42 : .58 + noise(i * 3.7 + 1, j * 5.3 + 2) * .24) * (.82 + .3 * fbm(x * 9 + 3, y * 9)) - .06 * Math.max(0, 1 - e / .06);
  });
  const coffer = yield* grid(n, (x, y) => { const u = x * 4 % 1, v = y * 4 % 1, e = Math.min(u, v, 1 - u, 1 - v) / .5; return e < .34 ? .95 - .1 * noise(x * 50, y * 50) : e < .4 ? .2 : .3 + .12 * noise(x * 9, y * 9); }); // 平闇：椽方 10 厘米、档空 20 厘米
  const cloud = yield* grid(n, wrap((x, y) => fbm(x * 7 + 11, y * 7 + 3)));
  // 草木的一张图，四格：左下松针、右下云杉落叶松的侧影、左上草
  const N = 256, green = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) green.set([120, 120, 120, 0], i * 4);
  const dot = (cell, x, y, c) => { x = Math.round(x); y = Math.round(y); if (x < 1 || y < 1 || x > 126 || y > 126) return; green.set([c, c, c, 255], (((cell >> 1) * 128 + y) * N + (cell & 1) * 128 + x) * 4); };
  for (let k = 0; k < 64; k++) { // 六十来簇，每簇十几根针，疏密不匀，外缘不成圆
    const q = k * 2.39996, r = Math.sqrt((k + .5) / 64) * (.60 + .26 * noise(k * .9, 3)), cx = 64 + Math.cos(q) * r * 62, cy = 64 + Math.sin(q) * r * 58, tone = 110 + 120 * noise(k * 1.7, 9);
    for (let i = 0; i < 15; i++) { const a = q + (i / 15 - .5) * 4.6 + noise(k, i) * .5, l = 9 + 9 * noise(k * 3.1, i * 1.3); for (let t = 0; t < l; t += .5) { const x = cx + Math.cos(a) * t, y = cy + Math.sin(a) * t, c = tone * (.7 + .4 * t / l); dot(0, x, y, c); if (t < l * .6) dot(0, x + 1, y, c); } }
  }
  for (let y = 2; y < 16; y++) for (let x = -2; x <= 2; x++) dot(1, 64 + x, y, 70);
  for (let k = 0; k < 34; k++) for (const s of [-1, 1]) { // 一层层往下垂的枝
    const h = 10 + k / 34 * 112, w = (124 - h) * .46 * (.42 + .85 * noise(k * .83, s * 3 + 9)) * (noise(k * 2.7, s * 5 + 2) < .16 ? .45 : 1) + 2; for (let t = 0; t < w; t += .6) { const y = h + 5 - t * .26 - t * t * .004, th = 4.2 * (1 - t / w * .7) + 2 * noise(t * .5, k); for (let d = 0; d < th; d++) dot(1, 64 + s * t, y - d, (95 + 105 * (1 - d / th) * (.5 + .5 * t / w)) * (.8 + .4 * noise(k * 2.2, t * .2))); }
  }
  for (let k = 0; k < 34; k++) { const x0 = 40 + 48 * noise(k * 1.9, 2), lean = (noise(k * 2.3, 7) - .5) * 70, l = 50 + 70 * noise(k * 1.1, 13); for (let t = 0; t < 1; t += .012) { const x = x0 + lean * t * t, c = 100 + 130 * t; for (let d = 0; d < 2.6 * (1 - t); d++) dot(2, x + d, 2 + l * t, c); } }
  const leaf = new T.DataTexture(green, N, N); leaf.magFilter = T.LinearFilter; leaf.minFilter = T.LinearMipmapLinearFilter; leaf.generateMipmaps = true; leaf.anisotropy = 4; leaf.needsUpdate = true;
  const out = {}; for (const [k, h] of Object.entries({ wood, tile, coffer, cloud })) { yield; out[k] = toTexture(h, n); yield; out[k + 'N'] = normalMap(h, n); } out.leaf = leaf; yield;
  if (typeof document !== 'undefined') { // 测试没有浏览器：不载照片贴图（站里已有的 CC0 那一套，public/textures/README.md）
    const load = new T.TextureLoader(), get = (kind, map) => { const t = load.load(photoPath(kind, map)); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; };
    for (const k of ['stone', 'brick', 'ground', 'paving']) { out[k] = get(k, 'color'); out[k + 'N'] = get(k, 'normal'); }
  }
  return out;
}

const V3 = (v) => `vec3(${v.map((q) => q.toFixed(3)).join()})`;
const GLSL = `
uniform sampler2D cloudMap; uniform float ambK; uniform vec3 sunWay,hazeCol,glowCol; varying vec3 vW; varying vec3 vWN;
float cloudAt(vec3 p,float s){ return texture2D(cloudMap,vec2(p.x+p.y*.37,p.z+p.y*.71)*s).r; }
// 一座殿的檐下和殿里：a 是到殿心的水平距离，half 是柱心的半宽，reach 出檐，floor、eave 是地面和檐口的高；front 是进门的方向
float roofed(vec3 q,vec2 half_,float reach,float eave,vec2 front){
  vec2 d=abs(q.xz)-half_; float out_=max(d.x,d.y);
  if(out_>reach||q.y<-.35||q.y>eave+3.2) return 1.;
  float edge=1.-clamp(out_/reach,0.,1.), high=smoothstep(eave*.22,eave*.93,q.y);
  float o=1.-edge*(.12+.34*high)-.14*smoothstep(.55,1.,edge)*(1.-smoothstep(.0,.7,q.y));
  float in_=smoothstep(.0,-.55,out_); if(in_>0.){ float deep=dot(q.xz,-front)+dot(half_,abs(front)); o=mix(o,mix(.92,.62,smoothstep(0.,13.,deep))*mix(1.,.82,smoothstep(3.5,8.5,q.y)),in_); }
  return o;
}`;
const UNDER = `
float under(vec3 p){
  return min(roofed(p-${V3([HALL.x, FLOOR, 0])},vec2(${HALL.hx.toFixed(3)},${HALL.hz.toFixed(3)}),3.7,6.9,vec2(-1.,0.)),
    roofed(p-${V3([WENSHU.x, WENSHU.base, WENSHU.z])},vec2(${(WENSHU.hw - WENSHU.out).toFixed(2)},${(WENSHU.hd - WENSHU.out).toFixed(2)}),2.8,5.6,vec2(0.,1.)));
}`;
// 背着太阳的面不去查影子（本来就照不到，结果一样）；查影子用 textureLod，不然显卡会把 if 摊平、两边都算
const LIGHTS = T.ShaderChunk.lights_fragment_begin.replace('directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap', 'if ( dot( geometryNormal, directLight.direction ) <= 0.0 ) directLight.color = vec3( 0.0 ); else directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap')
  .replaceAll('RE_Direct( directLight', 'if ( directLight.color != vec3( 0.0 ) ) RE_Direct( directLight');
const SHADOW = T.ShaderChunk.shadowmap_pars_fragment.replace(/texture\( shadowMap, (vec3\( shadowCoord\.xy \+ vogelDiskSample\( \d, 5, phi \) \* radius, shadowCoord\.z \)) \)/g, 'textureLod( shadowMap, $1, 0.0 )');
if (!LIGHTS.includes('geometryNormal, directLight.direction ) <=') || SHADOW.split('textureLod( shadowMap').length !== 6) throw new Error('foguang: three 的光照片段改了');
// kind：'wood' 旧的土朱木作，'roof' 瓦，'stone' 石、砖、土，'plain' 其余
export function look(U, { kind = 'plain', map = null, normal = null, scale = 1, bump = 1, rough = .9, occ = true, detail = 1, side = T.FrontSide, alpha = 0, vertexColors = true, age = null, under = UNDER, haze = '', name = 'foguang' } = {}) { // age、under、haze：别的寺（径山寺）给自己的斑驳、檐下的暗、雾（GLSL）
  const m = new T.MeshStandardMaterial({ map, normalMap: normal, roughness: rough, metalness: 0, vertexColors, side, alphaTest: alpha }); m.normalScale.set(bump, bump); m.userData.shared = true;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN;').replace('#include <uv_vertex>', `#include <uv_vertex>
      #ifdef USE_MAP
        vMapUv*=${scale.toFixed(4)};
      #endif
      #ifdef USE_NORMALMAP
        vNormalMapUv*=${scale.toFixed(4)};
      #endif`).replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 q=vec4(transformed,1.); vec3 k=objectNormal;
      #ifdef USE_INSTANCING
        q=instanceMatrix*q; k=mat3(instanceMatrix)*k;
      #endif
        vW=(modelMatrix*q).xyz; vWN=k; }`);
    const AGE = {
      // 土朱：晒的一面褪色，低处、边上露出灰木；朝上的面积灰；雨痕顺着往下
      wood: `float c1=cloudAt(vW,.16), c2=cloudAt(vW,.83), streak=texture2D(cloudMap,vec2((vW.x+vW.z)*1.9,vW.y*.09)).r; vec3 base=diffuseColor.rgb;
        float red=smoothstep(.12,.3,base.r-base.b), worn=smoothstep(.40,.72,c2*.45+c1*.32+streak*.38)*red;
        base=mix(base,vec3(dot(base,vec3(.35,.45,.2)))*vec3(1.17,1.,.82)*1.02,worn*.72); base*=.72+.56*c1; base*=.86+.28*streak;
        base=mix(base,vec3(.30,.27,.22),smoothstep(.45,.95,normalize(vWN).y)*(.32+.3*c2)); diffuseColor.rgb=base;`,
      // 瓦：一片压一片的横缝、每片深浅不同、苔和灰
      roof: `float t=vMapUv.y/${(.38 * scale).toFixed(4)}, one=fract(sin(dot(floor(vec2(vMapUv.x/${(.9 * scale).toFixed(4)},t)),vec2(12.9,78.2)))*43758.5), f=fract(t), c1=cloudAt(vW,.07), c2=cloudAt(vW,.61);
        vec3 base=diffuseColor.rgb*(.74+.42*one)*(.62+.7*c1); float far=clamp(fwidth(t)*1.6,0.,1.); base*=mix(1.-.52*(1.-smoothstep(.0,.13,f))-.12*f,.86,far);
        base=mix(base,vec3(.21,.205,.115),smoothstep(.52,.74,c2*.6+c1*.42)*.5); base=mix(base,vec3(.37,.36,.31),smoothstep(.6,.8,cloudAt(vW,1.7))*.22); diffuseColor.rgb=base;`,
      // 石、砖、土：大片深浅，靠下潮、发绿
      stone: `float c1=cloudAt(vW,.055), c2=cloudAt(vW,.42), up=smoothstep(.5,.9,normalize(vWN).y); diffuseColor.rgb*=(.66+.62*c1)*(.8+.4*c2);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.18,.095),smoothstep(.5,.72,c2*.55+cloudAt(vW,1.3)*.45)*.38*(1.-.6*up));
        float side_=1.-smoothstep(.2,.5,abs(normalize(vWN).y)), drip=texture2D(cloudMap,vec2((vW.x+vW.z)*.23+c1*.5,vW.y*.045+.3)).r; diffuseColor.rgb*=1.-side_*.26*smoothstep(.42,.80,drip);`,
      // 青砖：一皮 7 厘米、上下错缝，每块深浅不同；远了缝自己淡掉
      brick: `float c1=cloudAt(vW,.07), c2=cloudAt(vW,.52), flat_=smoothstep(.6,.9,abs(normalize(vWN).y)); float row=vW.y/.07, r=floor(row), across=abs(normalize(vWN).x)>.7?vW.z:vW.x, col=across/.34+mod(r,2.)*.5;
        float far=clamp(max(fwidth(row),fwidth(col)*2.)*1.3,0.,1.), one=fract(sin(dot(vec2(floor(col),r),vec2(12.9,78.2)))*43758.5), gap=max(1.-smoothstep(.06,.15,min(fract(row),1.-fract(row))),1.-smoothstep(.014,.035,min(fract(col),1.-fract(col))));
        diffuseColor.rgb*=(.70+.52*c1)*(.86+.28*c2)*mix(mix(.80+.36*one,1.,far),1.,flat_)*(1.-.42*gap*(1.-far)*(1.-flat_)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.34,.30),smoothstep(.62,.76,c2*.6+cloudAt(vW,1.9)*.4)*.4);`,
      // 旧墙：土朱一层层刷过，褪成深浅的云片，低处剥落露出灰泥，檐水顺着流下
      wall: `float c1=cloudAt(vW,.09), c2=cloudAt(vW,.47), c3=cloudAt(vW,2.1); vec3 base=diffuseColor.rgb*(.66+.6*c1)*(.88+.24*c2)*(.95+.1*c3);
        float drip=texture2D(cloudMap,vec2((vW.x+vW.z)*.33,vW.y*.035)).r; base=mix(base,base*vec3(.66,.62,.60),smoothstep(.52,.78,drip)*.5);
        base=mix(base,vec3(.41,.36,.29),smoothstep(.62,.70,c2*.55+c3*.2+c1*.25)*.55); diffuseColor.rgb=base;`,
      // 泥地：干草、落叶、踩实的土
      earth: `float c1=cloudAt(vW,.045), c2=cloudAt(vW,.33), c3=cloudAt(vW,1.9), up=smoothstep(.75,.95,normalize(vWN).y); diffuseColor.rgb*=(.62+.66*c1)*(.84+.32*c2);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.235,.225,.095)*(.6+.8*c3),smoothstep(.50,.66,c2*.5+c1*.3+c3*.22)*.62*up); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.25,.07),smoothstep(.70,.76,cloudAt(vW,5.3))*.55*up);`,
      plain: 'diffuseColor.rgb*=.78+.42*cloudAt(vW,.3);',
    };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + GLSL + under)
      .replace('#include <map_fragment>', map ? (alpha ? '#include <map_fragment>' : `{ vec3 t=texture2D(map,vMapUv).rgb, mean=textureLod(map,vMapUv,20.).rgb; float d=dot(t,vec3(.333))/max(.05,dot(mean,vec3(.333))); diffuseColor.rgb*=mix(1.,d,${detail.toFixed(2)}); }`) : '')
      .replace('#include <color_fragment>', '#include <color_fragment>\n{' + (age || AGE[kind]) + '}')
      .replace('#include <normal_fragment_begin>', alpha ? 'float faceDirection=1.; vec3 normal=normalize(vNormal), nonPerturbedNormal=normal;' : '#include <normal_fragment_begin>') // 叶片两面用同一个朝外的法线，背光面不会变黑
      .replace('#include <lights_fragment_begin>', LIGHTS).replace('#include <shadowmap_pars_fragment>', SHADOW)
      .replace('#include <aomap_fragment>', `{ float o=${occ ? 'under(vW)' : '1.'}; reflectedLight.indirectDiffuse*=o*ambK; }`)
      .replace('#include <fog_fragment>', `{ vec3 v=normalize(vW-cameraPosition); float warm=pow(max(0.,dot(v,sunWay)*.5+.5),5.), f=1.-exp(-vFogDepth*vFogDepth*fogDensity*fogDensity); ${haze} gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(hazeCol,glowCol,warm*.8),f); }`);
  };
  m.customProgramCacheKey = () => [name, kind, !!map, !!normal, scale, detail, occ, alpha].join(); return m;
}

export function uniforms(tex) { return { cloudMap: { value: tex.cloud }, ambK: { value: 1 }, sunWay: { value: SUN }, hazeCol: { value: new T.Color(HAZE) }, glowCol: { value: new T.Color(GLOW) } }; }
export const fog = () => new T.FogExp2(HAZE, .0042);

// 天：西边低，亮；一层层远山在着色器里画，往西是开阔的川谷，山低而远
export function sky(U) {
  const m = new T.Mesh(new T.SphereGeometry(300, 48, 32), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { cloudMap: U.cloudMap, sunWay: U.sunWay, hazeCol: U.hazeCol, glowCol: U.glowCol },
    vertexShader: 'varying vec3 r; void main(){ r=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 r; uniform sampler2D cloudMap; uniform vec3 sunWay,hazeCol,glowCol;
      float n1(float x){ return textureLod(cloudMap,vec2(x,.37),0.).r; }
      void main(){ vec3 v=normalize(r); float h=v.y, s=max(0.,dot(v,sunWay)), warm=pow(s*.5+.5,5.);
        vec3 low=mix(hazeCol*1.12,glowCol*1.12,warm), c=mix(low,vec3(.34,.50,.66),smoothstep(.0,.42,h)); c=mix(c,vec3(.13,.27,.47),smoothstep(.3,1.,h));
        vec2 q=v.xz/(max(h,.03)+.22); float cl=texture2D(cloudMap,q*vec2(.05,.13)+.2).r*.6+texture2D(cloudMap,q*vec2(.16,.31)).r*.4; // 几丝高云
        c=mix(c,mix(vec3(.86,.85,.84),vec3(1.05,.88,.66),warm),smoothstep(.50,.74,cl)*.55*smoothstep(.03,.2,h));
        c+=vec3(1.,.74,.42)*(pow(s,420.)*3.+pow(s,24.)*.22);
        float az=atan(v.z,v.x), west=smoothstep(.0,.9,-v.x);
        for(int i=0;i<4;i++){ float k=float(i), a=az/6.28318; float rid=(n1(a*(3.+k)+k*.31)*.62+n1(a*(11.+3.*k)+k*.7)*.26+n1(a*41.+k)*.1), top=mix(.30-.055*k,.125-.022*k,west)*rid*1.15-.012;
          float in_=smoothstep(.0025,-.0015,h-top); vec3 g=mix(vec3(.19,.215,.20),low*.92,.80-.17*k); c=mix(c,g*(.93+.14*n1(a*60.)),in_); }
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); m.name = 'sky'; m.frustumCulled = false; m.renderOrder = -1; return m;
}

// 贴地的柔边暗影：rows = [x, y, z, 宽, 深]
export function contact(rows) {
  const n = 32, b = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const d = Math.hypot(Math.max(0, Math.abs(x / 15.5 - 1) - .45), Math.max(0, Math.abs(y / 15.5 - 1) - .45)) / .55; b.set([4, 3, 2, Math.round(Math.max(0, 1 - d) ** 1.7 * 200)], (y * n + x) * 4); }
  const map = new T.DataTexture(b, n, n); map.magFilter = map.minFilter = T.LinearFilter; map.needsUpdate = true;
  const m = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), rows.length), o = new T.Object3D();
  rows.forEach(([x, y, z, w, d], i) => { o.position.set(x, y + .015, z); o.scale.set(w, 1, d); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.name = 'contact'; m.computeBoundingSphere(); return m;
}
