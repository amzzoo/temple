// 静山寺 · 竹林精舍的地和水。地：踩实的土路，两边草地和落叶（在着色器里照位置画，边不齐）；
// 水：清的，映天和竹子（建好以后在池上方拍一次环境图，不是每帧再画一遍）。
import * as T from '../vendor/three.module.min.js';
import { random, vnoise, dataTexture } from './thatch.js';
import { PONDS, CROSS_ROAD } from '../shared/bamboo.js';

const { sin, cos, PI, max, min, floor } = Math;
const clamp = (v) => max(0, min(255, v | 0));

// R：土的颗粒；G：落叶（0 没有，大于 0 是那一片的深浅）
export function litterTexture(seed = 51) {
  const N = 512, r = random(seed), px = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) px.set([clamp(255 * (.5 * vnoise(x / 3, y / 3) + .5 * vnoise(x / 17, y / 17))), 0, 0, 255], (y * N + x) * 4);
  for (let n = 0; n < 2300; n++) {
    const x0 = r() * N, y0 = r() * N, a = r() * PI * 2, len = 9 + r() * 13, wide = 1.6 + r() * 1.5, tone = 70 + r() * 185;
    for (let s = 0; s < len; s += .7) { const w = wide * sin(PI * min(1, .1 + .9 * s / len)); for (let d = -w; d <= w; d += .7) { const x = ((floor(x0 + cos(a) * s - sin(a) * d) % N) + N) % N, y = ((floor(y0 + sin(a) * s + cos(a) * d) % N) + N) % N; px[(y * N + x) * 4 + 1] = clamp(tone * (d > 0 ? 1 : .82)); } }
  }
  const t = dataTexture(N, N, px); t.colorSpace = T.NoColorSpace; return t;
}
export function groundMaterial(litter) {
  const m = new T.MeshStandardMaterial({ name: 'bamboo-ground', roughness: 1 });
  m.onBeforeCompile = (s) => {
    s.uniforms.litterMap = { value: litter };
    s.vertexShader = 'varying vec3 gW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ngW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = 'uniform sampler2D litterMap; varying vec3 gW;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
{ vec2 p=gW.xz; float big=texture2D(litterMap,p*.013).r, mid=texture2D(litterMap,p*.047+.3).r, grain=texture2D(litterMap,p*.31).r;
  float wob=(mid-.5)*2.2+(grain-.5)*.5;
  float lane=1.-smoothstep(1.7,2.6,abs(p.x)+wob); lane*=step(-26.5,p.y)*step(p.y,51.);
  lane=max(lane,(1.-smoothstep(1.4,2.3,abs(p.y-(${CROSS_ROAD.z.toFixed(1)}))+wob))*step(abs(p.x),40.));
  lane=max(lane,(1.-smoothstep(.9,1.6,abs(p.x)+wob*.6))*step(-64.,p.y)*step(p.y,-50.));
  vec3 grass=mix(vec3(.040,.085,.018),vec3(.105,.160,.034),smoothstep(.34,.68,mid)), soil=vec3(.115,.078,.042);
  vec3 land=mix(grass,soil,smoothstep(.56,.76,big*.6+mid*.4))*(.72+.56*grain);
  float assembly=step(abs(p.x),16.)*smoothstep(-44.,-42.,p.y)*(1.-smoothstep(-25.,-22.,p.y));
  land=mix(land,vec3(.19,.14,.075)*(.82+.36*grain),assembly*.6);
  vec3 earth=vec3(.31,.205,.11)*(.80+.30*mid+.14*grain);
  vec3 c=mix(land,earth,lane);
  float leaf=texture2D(litterMap,p*.29).g, leaf2=texture2D(litterMap,p.yx*.17+.41).g;
  float many=smoothstep(.32,.62,texture2D(litterMap,p*.021+.7).r);
  float edge=smoothstep(2.,4.,abs(p.x));
  if(leaf>.05) c=mix(c,mix(vec3(.10,.055,.022),vec3(.36,.25,.08),leaf),(1.-lane*.86)*(.25+.6*many));
  if(leaf2>.05) c=mix(c,mix(vec3(.08,.065,.025),vec3(.30,.22,.09),leaf2),(1.-lane)*edge*.6*many);
  diffuseColor.rgb=c; }`);
  };
  m.customProgramCacheKey = () => 'bamboo-ground';
  return m;
}

export function water(renderer, scene, sunWay, litter, low) {
  const root = new T.Group(), made = [];
  for (const [key, p] of Object.entries(PONDS)) {
    const target = new T.WebGLCubeRenderTarget(low ? 256 : 512, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), eye = new T.CubeCamera(.3, 420, target);
    eye.position.set(p.x, 1.1, p.z);
    const m = new T.ShaderMaterial({ name: 'bamboo-water', uniforms: { env: { value: target.texture }, ripple: { value: litter }, tick: { value: 0 }, sunWay: { value: sunWay }, lo: { value: new T.Vector3(p.x - 19, -.22, p.z - 22) }, hi: { value: new T.Vector3(p.x + 19, 20, p.z + 22) }, mid: { value: eye.position } },
      vertexShader: 'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
      fragmentShader: `varying vec3 w; uniform samplerCube env; uniform sampler2D ripple; uniform float tick; uniform vec3 sunWay,lo,hi,mid;
      void main(){ vec3 v=normalize(w-cameraPosition);
        vec2 a=w.xz*.11+vec2(tick*.006,tick*.004), b=w.xz*.27-vec2(tick*.008,-tick*.005);
        float e=.004; vec2 g=vec2(texture2D(ripple,a+vec2(e,0.)).r-texture2D(ripple,a-vec2(e,0.)).r, texture2D(ripple,a+vec2(0.,e)).r-texture2D(ripple,a-vec2(0.,e)).r)+vec2(texture2D(ripple,b+vec2(e,0.)).r-texture2D(ripple,b-vec2(e,0.)).r, texture2D(ripple,b+vec2(0.,e)).r-texture2D(ripple,b-vec2(0.,e)).r)*.5;
        vec3 n=normalize(vec3(-g.x*.22,1.,-g.y*.22)), R=reflect(v,n); R.y=abs(R.y);
        vec3 t=max((lo-w)/R,(hi-w)/R); float d=min(min(t.x,t.y),t.z); vec3 sky=textureCube(env,w+R*d-mid).rgb;
        float fres=.30+.70*pow(1.-max(0.,dot(-v,n)),3.);
        vec3 deep=mix(vec3(.018,.062,.048),vec3(.060,.125,.070),texture2D(ripple,w.xz*.09).r);
        vec3 c=mix(deep,sky*1.04,fres); c+=vec3(1.,.82,.52)*pow(max(0.,dot(R,sunWay)),420.)*2.5;
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    const o = new T.Mesh(new T.PlaneGeometry(p.w + 1, p.d + 1).rotateX(-PI / 2).translate(p.x, -.22, p.z), m); o.name = `water-${key}`; root.add(o); made.push({ o, m, eye, target });
  }
  return {
    root,
    // 拍环境图：水自己先藏起来
    capture() { if (!renderer?.isWebGLRenderer) return; root.visible = false; for (const k of made) k.eye.update(renderer, scene); root.visible = true; },
    tick(t) { for (const k of made) k.m.uniforms.tick.value = t; },
    dispose() { for (const k of made) k.target.dispose(); },
  };
}
