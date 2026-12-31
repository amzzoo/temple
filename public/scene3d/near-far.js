// 静山寺 · 忉利天的实例构件：近处画细的，远处换粗的（#692、#675）。
// 离访客 radius 米开始换，BAND 米内两种照同一张网点互补地画，换的时候看不出跳；换完了只画一种。
// 着色器用 peek（xyz = 访客的位置，w = 有没有）；没有访客的位置时全部画细的。
import * as T from '../vendor/three.module.min.js';

export const BAND = 6;
const STEP = 1.5; // 访客走了这么远才重排一次
export const DOTS = 'fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))';
export const SWAP_VERT = { head: 'attribute vec2 swap; varying vec2 vSwap; uniform vec4 peek;\n', body: `
vSwap=vec2(0.);
#ifdef USE_INSTANCING
  if(swap.y!=0.&&peek.w>.5) vSwap=vec2((distance(instanceMatrix[3].xz,peek.xz)-swap.x)/${BAND.toFixed(1)},swap.y);
#endif\n` };
export const SWAP_FRAG = { head: 'varying vec2 vSwap; uniform vec4 peek;\n', body: `if(vSwap.y!=0.&&(vSwap.y<0.)==(${DOTS}<vSwap.x)) discard;\n` };
// 靠近时换上高精度的一件（hero.js，#783）：uHeroAt 是圈住哪里（xyz）和换了多少（w），uHeroBox 是圈多大。原点在圈里的，原来的那件淡出、高精度的（#define HERO）淡入，照同一张网点互补；
// 换完了的一边把顶点收到画面外，一个点都不画。放在近处细、远处粗的互换后面，两种换法可以叠着用
export const HERO_MAX = 16;
export const heroUniforms = () => ({ uHeroN: { value: 0 }, uHeroAt: { value: Array.from({ length: HERO_MAX }, () => new T.Vector4()) }, uHeroBox: { value: Array.from({ length: HERO_MAX }, () => new T.Vector3()) } });
export const HERO_VERT = { head: `uniform int uHeroN; uniform vec4 uHeroAt[${HERO_MAX}]; uniform vec3 uHeroBox[${HERO_MAX}]; varying float vHero;\n`, body: `
vHero=0.;
if(uHeroN>0){
  #ifdef USE_INSTANCING
    vec3 heroAt=(modelMatrix*instanceMatrix[3]).xyz;
  #else
    vec3 heroAt=modelMatrix[3].xyz;
  #endif
  for(int i=0;i<${HERO_MAX};i++){ if(i>=uHeroN) break; if(all(lessThan(abs(heroAt-uHeroAt[i].xyz),uHeroBox[i]))) vHero=uHeroAt[i].w; }
}
#ifdef HERO
  if(vHero<=0.) gl_Position=vec4(2.,2.,2.,1.);
#else
  if(vHero>=1.) gl_Position=vec4(2.,2.,2.,1.);
#endif\n` };
export const HERO_FRAG = { head: 'varying float vHero;\n', body: `
#ifdef HERO
  if(vHero<1.&&${DOTS}>=vHero) discard;
#else
  if(vHero>0.&&${DOTS}<vHero) discard;
#endif\n` };
// 镜头和访客之间的东西打成网点，屋顶、树冠、栏杆不会挡住人；要有 varying wpos（世界坐标）
export const PEEK = `if(peek.w>.5){ vec3 ab=peek.xyz-cameraPosition, ap=wpos-cameraPosition; float t=dot(ap,ab)/dot(ab,ab);
  if(t>.0&&t<.9){ float d=length(ap-ab*t), g=${DOTS}; if(d<1.05+g*1.1) discard; } }\n`;

// 同一份几何给两个 mesh 用，各有各的换法
export function share(geometry) {
  const g = new T.BufferGeometry(); g.index = geometry.index; Object.assign(g.attributes, geometry.attributes);
  g.boundingSphere = geometry.boundingSphere; return g;
}

// 粗的版本：同一格里的顶点并成一点，压扁了的、重叠的三角形不要
export function coarse(geometry, cell) {
  const { position: p, color: c } = geometry.attributes, ix = geometry.index, n = ix ? ix.count : p.count, id = new Int32Array(p.count), cells = new Map(), sum = [];
  const q = (v) => Math.round(v / cell) + 2000;
  for (let i = 0; i < p.count; i++) {
    const key = (q(p.getX(i)) * 4000 + q(p.getY(i))) * 4000 + q(p.getZ(i)); let k = cells.get(key);
    if (k === undefined) { k = sum.length; cells.set(key, k); sum.push([0, 0, 0, 0]); }
    const s = sum[k]; s[0] += p.getX(i); s[1] += p.getY(i); s[2] += p.getZ(i); s[3]++; id[i] = k;
  }
  const at = sum.map(([x, y, z, w]) => [x / w, y / w, z / w]), seen = new Set(), P = [], C = [];
  for (let i = 0; i < n; i += 3) {
    const v = [0, 1, 2].map((j) => (ix ? ix.getX(i + j) : i + j)), k = v.map((j) => id[j]);
    if (k[0] === k[1] || k[1] === k[2] || k[0] === k[2]) continue;
    const same = [...k].sort((a, b) => a - b).join(); if (seen.has(same)) continue; seen.add(same);
    for (let j = 0; j < 3; j++) { P.push(...at[k[j]]); C.push(c.getX(v[j]), c.getY(v[j]), c.getZ(v[j])); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
  g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}

// 镜头外的不送去画：镜头转过几度、走了几米才要重排一次，取舍时留这么多余量
const TURN = Math.cos(2.5 * Math.PI / 180);
export function gaze(MOVE = 1.2) {
  const eye = new T.Vector3(1e9, 0, 0), look = new T.Vector3(), way = new T.Vector3(), at = new T.Vector3(), box = new T.Frustum(), wide = new T.PerspectiveCamera(), m4 = new T.Matrix4(); let shape = '';
  return {
    eye, box, MOVE,
    moved(camera, force) {
      camera.getWorldDirection(way); at.setFromMatrixPosition(camera.matrixWorld);
      const now = `${camera.fov},${camera.aspect},${camera.view?.offsetY}`; if (!force && now === shape && at.distanceTo(eye) < MOVE && way.dot(look) > TURN) return false;
      shape = now; eye.copy(at); look.copy(way);
      wide.fov = Math.min(170, camera.fov + 7); wide.aspect = camera.aspect * 1.08; wide.near = .1; wide.view = camera.view; wide.far = camera.far; wide.updateProjectionMatrix(); box.setFromProjectionMatrix(m4.multiplyMatrices(wide.projectionMatrix, camera.matrixWorldInverse)); return true;
    },
    sees(x, y, z, r) { const P = box.planes; for (let k = 0; k < 5; k++) { const p = P[k], a = p.normal; if (a.x * x + a.y * y + a.z * z + p.constant < -r - MOVE) return false; } return true; },
  };
}

export function createSwaps() {
  const list = [], lens = gaze(); let at = null;
  const add = (mesh, radius, side) => {
    const g = mesh.geometry, n = mesh.count, own = Object.values(g.attributes).filter((a) => a.isInstancedBufferAttribute);
    g.setAttribute('swap', new T.InstancedBufferAttribute(new Float32Array(n * 2).map((_, i) => (i % 2 ? side : radius)), 2));
    if (!g.boundingSphere) g.computeBoundingSphere(); list.push({ mesh, radius, side, ball: g.boundingSphere, arrays: [mesh.instanceMatrix, mesh.instanceColor, ...own].filter(Boolean).map((a) => ({ a: a.setUsage(T.DynamicDrawUsage), all: a.array.slice() })) });
    if (side > 0) { mesh.count = 0; mesh.visible = false; }
  };
  return {
    near: (mesh, radius) => add(mesh, radius, -1), far: (mesh, radius) => add(mesh, radius, 1),
    // f：访客在哪里；camera：有就把镜头外的也去掉（构件只有平移和缩放，没有转）
    update(f, camera = null) {
      const turned = camera?.isPerspectiveCamera && lens.moved(camera); if (!f || !turned && at && Math.hypot(f.x - at.x, f.z - at.z) < STEP) return;
      at = { x: f.x, z: f.z };
      for (const { mesh, radius, side, arrays, ball } of list) {
        const m = arrays[0].all, { x, y, z } = ball.center, r = ball.radius; let n = 0;
        for (let i = 0; i < m.length / 16; i++) {
          const d = Math.hypot(m[i * 16 + 12] - f.x, m[i * 16 + 14] - f.z);
          if (side < 0 ? d > radius + BAND + STEP : d < radius - STEP) continue; if (camera && !lens.sees(m[i * 16 + 12] + x * m[i * 16], m[i * 16 + 13] + y, m[i * 16 + 14] + z, r)) continue;
          for (const { a, all } of arrays) { const s = a.itemSize; for (let j = 0; j < s; j++) a.array[n * s + j] = all[i * s + j]; }
          n++;
        }
        mesh.count = n; mesh.visible = n > 0; for (const { a } of arrays) a.needsUpdate = true;
      }
    },
  };
}
