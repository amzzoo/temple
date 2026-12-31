// 静山寺 · 天女散花（《观众生品》「即以天華散諸菩薩、大弟子上。華至諸菩薩即皆墮落，至大弟子便著不墮」）。花从天女右手里出来，顺着气流飘。
// 三种去处：到菩萨肩上，停一停就顺着衣滑下去、落在地上；到大弟子衣上，粘着不掉；别的飘落在地上。摆位都在顶点着色器里算，CPU 每格只传一个时间。
import * as T from '../vendor/three.module.min.js';
import { FLOOR } from '../shared/vimalakirti.js';
import { ROUND, TIME } from './vimalakirti-grow.js';

const f = (v) => (Number.isInteger(v) ? v + '.' : String(v)), hash = (n) => { const s = Math.sin(n * 78.233 + 1.7) * 43758.5453; return s - Math.floor(s); };
export const HALF = .37;                          // 菩萨身上：滑到地上时离中心多远
// goals：{ stuck: [[x, y, z, nx, ny, nz]]（大弟子衣上的点）, slide: [{ x, z }]（菩萨、文殊站的地方） }
export function rows(n, { stuck, slide }) {
  const goal = new Float32Array(n * 4), way = new Float32Array(n * 4), normal = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const k = i % 5, a = hash(i) * Math.PI * 2, h = hash(i + .37); way.set([hash(i + .71), hash(i + .13), a, 0], i * 4);
    if (k < 2 && stuck.length) { const p = stuck[Math.floor(h * stuck.length)]; goal.set([p[0] + p[3] * .006, p[1] + p[4] * .006, p[2] + p[5] * .006, 2], i * 4); normal.set(p.slice(3), i * 3); }
    else if (k < 4 && slide.length) { const p = slide[(i >> 1) % slide.length]; goal.set([p.x, FLOOR, p.z, 1], i * 4); }
    else { const r = Math.sqrt(h); goal.set([2.6 + Math.cos(a) * r * 5.2, FLOOR, Math.sin(a) * r * 4.2, 0], i * 4); }
  }
  return { goal, way, normal };
}
const VERT = `attribute vec4 goal, way; attribute vec3 onto; uniform float uT; uniform vec3 uHand; varying vec3 wpos; varying float vNear;
mat3 spin(vec3 a, float t){ float c=cos(t), s=sin(t); a=normalize(a); vec3 q=a*(1.-c); return mat3(q.x*a.x+c,q.x*a.y+s*a.z,q.x*a.z-s*a.y, q.y*a.x-s*a.z,q.y*a.y+c,q.y*a.z+s*a.x, q.z*a.x+s*a.y,q.z*a.y-s*a.x,q.z*a.z+c); }
mat3 lay(vec3 n, float t){ vec3 u=normalize(cross(n,abs(n.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.))), v=cross(n,u); return mat3(u*cos(t)+v*sin(t),n,v*cos(t)-u*sin(t)); }
float skirt(float y){ return y>1.1?mix(.19,.25,clamp((y-1.1)/.25,0.,1.)):mix(${f(HALF)},.19,smoothstep(0.,1.,y/1.1)); }
vec3 drift(vec3 a, vec3 b, float e, vec4 w){ // 先往上、往外撒开，再慢慢飘下来：左右摇，越近越稳
  vec3 out_=vec3(cos(w.z),0.,sin(w.z))*(.5+w.x*.9), c=a+out_+vec3(0.,.55+.5*w.y,0.), d=b+vec3(out_.x*.25,.62+.4*w.x,out_.z*.25); float k=1.-e; vec3 p=a*k*k*k+3.*c*k*k*e+3.*d*k*e*e+b*e*e*e; float s=sin(3.1416*e); return p+s*vec3(.17*sin(e*13.+w.z*3.),.05*sin(e*21.+w.z),.17*cos(e*11.+w.z*5.)); }
void place(out vec3 at, out mat3 turn, out float size){
  float kind=goal.w, first=${f(TIME.devi + 1.2)}+way.x*${f(ROUND)}, t=uT-first, fly=4.2+way.y*2.2, a=way.z; size=0.; at=vec3(0.,-99.,0.); turn=mat3(1.); if(t<0.) return;
  if(kind<1.5) t=mod(t,${f(ROUND)}); float e=clamp(t/fly,0.,1.); size=smoothstep(0.,.05,e)*(.46+.26*way.y); vec3 to=goal.xyz; float y0=1.40+.05*way.x;
  if(kind>.5&&kind<1.5) to=goal.xyz+vec3(cos(a)*skirt(y0),y0,sin(a)*skirt(y0)); at=drift(uHand,to,e,way); vec3 ax=vec3(sin(a*7.),.6,cos(a*5.)); mat3 tumble=spin(ax,e*(9.+6.*way.x)+a*3.);
  if(e<1.){ turn=tumble; if(e>.86){ vec3 n=kind>1.5?onto:kind>.5?normalize(vec3(cos(a),.8,sin(a))):vec3(0.,1.,0.); mat3 l=lay(n,a*3.); float q=smoothstep(.86,1.,e); turn=mat3(normalize(mix(tumble[0],l[0],q)),normalize(mix(tumble[1],l[1],q)),normalize(mix(tumble[2],l[2],q))); } return; }
  if(kind>1.5){ turn=lay(onto,a*3.); return; } // 粘着
  float s=t-fly; if(kind>.5){ // 停不住：先慢后快顺着衣滑下去，离地时往外一飘
    float g=clamp((s-.35)/(2.3+way.x),0.,1.), y=y0*(1.-g*g*(1.6-.6*g)), r=skirt(y)+.012+.22*smoothstep(.86,1.,g)*(.4+way.y), b=a+.35*sin(g*5.+a)*g; at=vec3(goal.x+cos(b)*r,${f(FLOOR)}+max(.010,y),goal.z+sin(b)*r); vec3 n=normalize(vec3(cos(b),mix(.55,.25,g)+3.*smoothstep(.9,1.,g),sin(b))); turn=lay(n,a*3.+g*4.); }
  else { at.y=${f(FLOOR)}+.010; turn=lay(normalize(vec3(.1*sin(a),1.,.1*cos(a))),a*3.); }
  size*=1.-smoothstep(${f(ROUND - 2)},${f(ROUND - .1)},t); }`;
export function petals(geometry, n, goals, u) {
  const r = rows(n, goals); geometry.setAttribute('goal', new T.InstancedBufferAttribute(r.goal, 4)); geometry.setAttribute('way', new T.InstancedBufferAttribute(r.way, 4)); geometry.setAttribute('onto', new T.InstancedBufferAttribute(r.normal, 3)); geometry.instanceCount = n;
  const m = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .7 }); m.name = 'vima-petal';
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('void main() {', VERT + '\nvoid main() { vec3 pAt; mat3 pTurn; float pSize; place(pAt,pTurn,pSize);').replace('#include <beginnormal_vertex>', 'vec3 objectNormal=pTurn*normal;').replace('#include <begin_vertex>', 'vec3 transformed=pAt+pTurn*(position*pSize);');
    s.fragmentShader = s.fragmentShader.replace('#include <aomap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*.22;'); }; // 花瓣薄，透一点光
  m.customProgramCacheKey = () => 'vima-petal'; const mesh = new T.Mesh(geometry, m); mesh.name = 'petals'; mesh.frustumCulled = false; return mesh;
}
