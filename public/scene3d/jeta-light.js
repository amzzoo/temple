// 静山寺 · 祇树给孤独园的地面、材质、天、水、光。摆放见 jeta-scene.js，依据见 docs/sutra/places/jeta.md。
// 光：下午的太阳在西南，穿过树冠落在地上；树荫里是凉的青绿，光斑是淡金。影子只画一次（树和房子不动）。
import * as T from '../vendor/three.module.min.js';
import { fbm, smooth, rnd } from './naga-parts.js';
import { normalMap } from './normal-map.js';
import { photoPath } from './photo-textures.js';
import { PEEK } from './near-far.js';
import { PARK, MOAT, FORE, POND, GANDHA, HALL, DINING, KOSAMBA, KITCHEN, BATH, WELL, WALKWAY, PATH, GOLD, BODHI, MANGO, LATRINE, TOWERS, HUTS, TREES } from '../shared/jeta.js';

export const SUN = new T.Vector3(-.42, .74, .52).normalize();
export const AIR = 0xb9ccb6; // 雾、天边：淡青绿带一点金
export const WATER = -.72;

// ---------- 地 ----------
const out = (x, z) => Math.max(PARK.x0 - x, x - PARK.x1, PARK.z0 - z, z - PARK.z1); // 离园墙里面多远
const D0 = MOAT.x0 - PARK.x1, D1 = MOAT.x1 - PARK.x1;
export function land(x, z) {
  const d = out(x, z), px = Math.abs(x - POND.x), pz = Math.abs(z - POND.z);
  if (px < POND.hw - .4 && pz < POND.hd - .4) return -1.5;
  if (d > D0 + .01 && d < D1 - .01) return -1.75 * Math.min(1, (d - D0) / .9, (D1 - d) / .9);
  return x > FORE.x0 - 1 && x < FORE.x1 + 6 && Math.abs(z) < 24 ? 0 : smooth(16, 60, d) * (fbm(x * .02 + 5, z * .02) - .25) * 5;
}
export function terrain() {
  const lines = (a, b, cuts) => { const s = new Set(cuts); for (let v = a; v <= b; v += v < a + 100 || v > b - 100 ? 12 : 5) s.add(v); return [...s].sort((p, q) => p - q).filter((v, i, l) => !i || v - l[i - 1] > .05 || cuts.includes(v)); }, m = (p) => [D0, D0 + .9, D1 - .9, D1].map((d) => p + d), w = (p) => [D0, D0 + .9, D1 - .9, D1].map((d) => p - d), k = (c, h) => [c - h + .35, c - h + .45, c + h - .45, c + h - .35];
  const X = lines(-160, 170, [...m(PARK.x1), ...w(PARK.x0), ...k(POND.x, POND.hw)]), Z = lines(-250, 170, [...m(PARK.z1), ...w(PARK.z0), ...k(POND.z, POND.hd)]), p = [], ix = [], n = X.length;
  for (const z of Z) for (const x of X) p.push(x, land(x, z), z); for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; ix.push(a, a + n, a + 1, a + n, a + n + 1, a + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(p.filter((_, i) => i % 3 !== 1), 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
// 地面的底色图：路、沙地、苔草、落叶土，墙脚和树根边压暗。一个像素约 13–26 厘米，细处靠照片贴图
export const MAP = { x: 4, z: 0, size: 136 };
const TABLE = Float32Array.from({ length: 65536 }, (_, i) => { const v = Math.sin((i & 255) * 127.1 + (i >> 8) * 311.7) * 43758.5453; return v - Math.floor(v); }); // 画地面要几百万次，查表比每次算快十倍
export function cloud(x, z) { let s = 0, w = .55; for (let o = 0; o < 3; o++) { const a = Math.floor(x), b = Math.floor(z), u = x - a, v = z - b, p = u * u * (3 - 2 * u), q = v * v * (3 - 2 * v), i = a & 255, j = (a + 1) & 255, k = (b & 255) << 8, l = ((b + 1) & 255) << 8; s += w * ((TABLE[i + k] * (1 - p) + TABLE[j + k] * p) * (1 - q) + (TABLE[i + l] * (1 - p) + TABLE[j + l] * p) * q); x = x * 2.1 + 7; z = z * 2.1 + 3; w = o ? .15 : .3; } return s; }
export async function paint(n, breathe = () => {}) {
  const A = new Float32Array(n * n), O = new Float32Array(n * n).fill(1), S = new Float32Array(n * n), px = MAP.size / n, X0 = MAP.x - MAP.size / 2, Z0 = MAP.z - MAP.size / 2, col = new Uint8Array(n * n * 4), hex = (h) => [h >> 16, h >> 8 & 255, h & 255];
  const N1 = new Float32Array(n * n), N2 = new Float32Array(n * n); for (let j = 0; j < n; j++) { if (j % 64 === 0) await breathe(); for (let i = 0; i < n; i++) { const x = X0 + (i + .5) * px, z = Z0 + (j + .5) * px, k = j * n + i; N1[k] = cloud(x * .16 + 40, z * .16 + 9); N2[k] = cloud(x * 1.1 + 3, z * 1.1 + 70); } }
  await breathe(); const each = (x0, x1, z0, z1, f) => { for (let j = Math.max(0, Math.floor((z0 - Z0) / px)); j < Math.min(n, (z1 - Z0) / px); j++) for (let i = Math.max(0, Math.floor((x0 - X0) / px)); i < Math.min(n, (x1 - X0) / px); i++) f(j * n + i, X0 + (i + .5) * px, Z0 + (j + .5) * px); };
  const road = (x0, z0, x1, z1, w, to = A, soft = .8) => { const dx = x1 - x0, dz = z1 - z0, l = dx * dx + dz * dz || 1, r = w + soft + 1; each(Math.min(x0, x1) - r, Math.max(x0, x1) + r, Math.min(z0, z1) - r, Math.max(z0, z1) + r, (k, x, z) => { const t = Math.min(1, Math.max(0, ((x - x0) * dx + (z - z0) * dz) / l)), d = Math.hypot(x - x0 - dx * t, z - z0 - dz * t) + (N2[k] - .5) * 1.1 + (N1[k] - .5) * .8; to[k] = Math.max(to[k], 1 - smooth(w - soft * .5, w + soft, d)); }); };
  const pad = (p, hw, hd, to = S) => each(p.x - hw - 2, p.x + hw + 2, p.z - hd - 2, p.z + hd + 2, (k, x, z) => { const d = Math.max(Math.abs(x - p.x) - hw, Math.abs(z - p.z) - hd) + (N2[k] - .5) * 1.2; to[k] = Math.max(to[k], 1 - smooth(-.6, 1.1, d)); });
  const dark = (p, hw, hd, amt = .5, r = 1.5) => each(p.x - hw - r, p.x + hw + r, p.z - hd - r, p.z + hd + r, (k, x, z) => { const d = Math.hypot(Math.max(0, Math.abs(x - p.x) - hw), Math.max(0, Math.abs(z - p.z) - hd)); O[k] *= 1 - amt * (1 - smooth(0, r, d)); });
  await breathe(); const g = GANDHA, front = g.x + g.hw; // 路
  road(front + 2, 0, FORE.x0 + 8, 0, 2.5); road(57, -68, 57, 68, 3.4); road(HALL.x, -2, HALL.x, HALL.z + HALL.hd, 1.7); road(-7, -3, DINING.x + 3, DINING.z + DINING.hd + 1, 1.2); road(DINING.x, DINING.z + 6, KITCHEN.x, KITCHEN.z + 4, 1); road(POND.x - 4, 2, POND.x - 4, POND.z - POND.hd, 1.2); road(POND.x - 4, 16.5, POND.x + POND.hw + 2, 16.5, 1); road(POND.x + POND.hw + 2, 16.5, BATH.x - 5, BATH.z, 1.1); road(BATH.x - 5, BATH.z, WELL.x - 1, WELL.z - 2, 1);
  road(-10, 4, PATH.x1, PATH.z, 1.1); road(PATH.x0, PATH.z, -42, 21, 1.1); road(-42, 21, -44, 38, 1.2); road(-44, 38, WALKWAY.x - WALKWAY.hw - 2, WALKWAY.z, 1); road(WALKWAY.x + WALKWAY.hw + 2, WALKWAY.z, POND.x - 11, 34, 1); road(POND.x - 11, 34, POND.x - 11, 17, 1); road(POND.x - 11, 17, POND.x - 4, 16, 1); road(PATH.x0, PATH.z, -34, -8, 1.1); road(-34, -8, KOSAMBA.x, KOSAMBA.z + 4, 1); road(-34, -8, -39, -22, 1); road(-39, -22, LATRINE.x + 2, LATRINE.z + 3, .9); road(KOSAMBA.x, KOSAMBA.z + 4, -10, -6, 1); road(30, -4, GOLD.x, GOLD.z, 1.4);
  for (const p of TOWERS) road(p.x + 4, p.z, -34, p.z, .9); for (const p of HUTS) if (p.x < -34 && p.z > 0) road(p.x, p.z + 2.6, -44, Math.min(38, Math.max(21, p.z + 3)), .7);
  pad({ x: g.x + 2, z: 0 }, g.hw + 5, g.hd + 3); pad({ x: HALL.x, z: HALL.z + 1 }, HALL.hw + 1.4, HALL.hd + 3); pad({ x: (PATH.x0 + PATH.x1) / 2, z: PATH.z }, (PATH.x1 - PATH.x0) / 2, PATH.half + .1); pad(DINING, DINING.hw + 1, DINING.hd + 2.4, A); road(GOLD.x, GOLD.z, GOLD.x, GOLD.z, GOLD.r - .6, S); for (const p of [BODHI, MANGO]) road(p.x, p.z, p.x, p.z, p.r + 1, A); for (const p of HUTS) pad({ x: p.x, z: p.z + 1 }, p.r + .5, p.r + 1, A);
  await breathe(); dark(g, g.hw, g.hd, .55); dark(HALL, HALL.hw, HALL.hd, .5); dark(DINING, DINING.hw, DINING.hd, .5); for (const p of [KOSAMBA, KITCHEN, LATRINE, ...TOWERS]) dark(p, p.hw, p.hd, .55); for (const p of HUTS) dark(p, p.r - .2, p.r - .2, .55); dark(BATH, BATH.r - .4, BATH.r - .4, .5); dark(WELL, 1, 1, .5); dark(WALKWAY, WALKWAY.hw, WALKWAY.hd, .6, 1); for (const t of TREES) dark(t, .3, .3, .5, 1.7); for (const p of [BODHI, MANGO]) dark(p, .8, .8, .5, 2);
  for (const s of [-1, 1]) { dark({ x: PARK.x1 + 1.1, z: s * 27 }, .4, 22, .5); dark({ x: -10, z: s * (PARK.z1 + 1.1) }, 48, .4, .5); } dark({ x: PARK.x0 - 1.1, z: 0 }, .4, 49, .5);
  const litter = hex(0x7d6340), moss = hex(0x76804e), grass = hex(0x7f9150), earth = hex(0xc0a077), sand = hex(0xd8c39c);
  for (let k = 0; k < n * n; k++) {
    if (k % (n * 64) === 0) await breathe();
    const x = X0 + (k % n + .5) * px, z = Z0 + (Math.floor(k / n) + .5) * px, d = out(x, z), a = smooth(.42, .62, N1[k] + (N2[k] - .5) * .3), b = smooth(7, 16, d), v = (.86 + .28 * N2[k]) * O[k];
    for (let c = 0; c < 3; c++) { let q = litter[c] + (moss[c] - litter[c]) * a; q += (grass[c] - q) * b; q += (earth[c] - q) * A[k] * .92; q += (sand[c] - q) * S[k] * .9; col[k * 4 + c] = Math.min(255, q * v); } col[k * 4 + 3] = 255 * Math.max(A[k], S[k]);
  }
  const t = new T.DataTexture(col, n, n); t.colorSpace = T.SRGBColorSpace; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  t.userData.moss = (x, z) => N1[Math.min(n - 1, Math.max(0, Math.floor((z - Z0) / px))) * n + Math.min(n - 1, Math.max(0, Math.floor((x - X0) / px)))];
  t.userData.free = (x, z) => { const i = Math.floor((x - X0) / px), j = Math.floor((z - Z0) / px); return i < 0 || j < 0 || i >= n || j >= n ? 1 : 1 - Math.max(A[j * n + i], S[j * n + i]); }; return t; // 那一点有多像树林的地
}

// ---------- 贴图、材质 ----------
// 乱数从一张小贴图取：地面、水面每一点要取十几次，比现算快得多
export const NOISE = 'uniform sampler2D specks; float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return textureLod(specks,(i+f+.5)/256.,0.).r;} float fb(vec2 p){return ns(p)*.55+ns(p*2.1+7.)*.3+ns(p*4.3+3.)*.15;}\n';
const specks = () => { const t = new T.DataTexture(Uint8Array.from(TABLE, (v) => v * 255), 256, 256, T.RedFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t; };
function grain(n, h, lo) { // 程序算的颜色和法线：草的丝、泥的毛
  const H = new Float32Array(n * n), px = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) H[y * n + x] = h(x / n, y / n);
  for (let i = 0; i < n * n; i++) { const v = 255 * (lo + (1 - lo) * Math.min(1, Math.max(0, H[i]))); px.set([v, v, v, 255], i * 4); }
  const map = new T.DataTexture(px, n, n); map.colorSpace = T.SRGBColorSpace; map.wrapS = map.wrapT = T.RepeatWrapping; map.magFilter = T.LinearFilter; map.minFilter = T.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4; map.needsUpdate = true; const normal = normalMap(H, n); normal.anisotropy = 4; return { map, normal };
}
export async function materials(ground, low, breathe = () => {}) {
  const U = { clock: { value: 0 }, peek: { value: new T.Vector4(0, 0, 0, 0) }, specks: { value: specks() } }, own = [ground], all = [];
  const strands = Array.from({ length: 256 }, (_, i) => [TABLE[i * 3 + 9000], .3 + .7 * TABLE[i * 5 + 20011], TABLE[i * 7 + 40009]]);
  const straw = grain(256, (x, y) => { const s = strands[Math.floor((x + .0015 * Math.sin(y * 12.566)) * 128 + 128) % 128] || strands[0], t = (y + s[0]) % 1; return s[1] * (t < .06 ? .35 : 1) * (.8 + .2 * s[2]); }, .5);
  const wrap = (f) => (x, y) => { const a = f(x, y), b = f(x - 1, y), c = f(x, y - 1), d = f(x - 1, y - 1); return (a * (1 - x) + b * x) * (1 - y) + (c * (1 - x) + d * x) * y; }, mud = grain(256, wrap((x, y) => cloud(x * 9 + 60, y * 9 + 60) * .6 + cloud(x * 38 + 90, y * 38 + 90) * .4), .72); own.push(U.specks.value, straw.map, straw.normal, mud.map, mud.normal); await breathe();
  // 照片贴图（那烂陀寺现成的）：下载不到就用顶点颜色
  const photo = (m, kind, sx, sy, k) => { if (typeof document === 'undefined') return; const load = new T.TextureLoader(); for (const [slot, ch] of low ? [['map', 'color']] : [['map', 'color'], ['normalMap', 'normal']]) load.loadAsync(photoPath(kind, ch)).then((t) => { if (m.userData.gone) return t.dispose(); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(sx, sy); t.anisotropy = low ? 2 : 4; if (slot === 'map') t.colorSpace = T.SRGBColorSpace; else m.normalScale.setScalar(k); own.push(t); m[slot] = t; m.needsUpdate = true; }, () => {}); };
  const shade = (m, { body = '', vert = '', key = '' } = {}) => { // 每种材质都加：挡在镜头和访客中间的打成网点；墙脚的潮气、大范围的深浅
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U); s.vertexShader = 'varying vec3 wpos; uniform float clock; uniform vec4 peek;\n' + s.vertexShader.replace('#include <project_vertex>', `${vert}\n#include <project_vertex>\nvec4 wp=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwp=instanceMatrix*wp;\n#endif\nwpos=(modelMatrix*wp).xyz;`);
      s.fragmentShader = 'varying vec3 wpos; uniform vec4 peek; uniform float clock;\n' + NOISE + s.fragmentShader.replace('#include <map_fragment>', `${PEEK}\n#include <map_fragment>\n${body}`);
    }; m.customProgramCacheKey = () => 'jeta' + key; all.push(m); return m;
  };
  const solid = (o) => new T.MeshStandardMaterial({ vertexColors: true, roughness: .93, metalness: 0, ...o }), worn = 'float mott=fb(wpos.xz*.55+wpos.y*.4); diffuseColor.rgb*=.86+.28*mott;', foot = 'float ft=smoothstep(.75,0.,wpos.y-.5*ns(wpos.xz*1.7)); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.62,.66,.5),ft*.55);';
  const brick = shade(solid({}), { body: worn + foot, key: 'b' }), wood = shade(solid({ roughness: .8 }), { body: worn, key: 'w' }), earth = shade(solid({ map: mud.map, normalMap: low ? null : mud.normal }), { body: worn + foot + 'diffuseColor.rgb*=mix(1.,.8+.2*smoothstep(.2,.6,ns(vec2(wpos.x+wpos.z,wpos.y*.15)*3.)),.5);', key: 'e' }), thatch = shade(solid({ map: straw.map, normalMap: low ? null : straw.normal, roughness: 1 }), { key: 't' }), plain = shade(solid({ roughness: .75, side: T.DoubleSide }), { key: 'p' });
  straw.map.repeat.set(1.1, .8); straw.normal.repeat.set(1.1, .8); mud.map.repeat.set(.5, .5); mud.normal.repeat.set(.5, .5); if (!low) { thatch.normalScale.setScalar(.9); earth.normalScale.setScalar(.5); }
  photo(brick, 'brick', .56, .56, .8); photo(wood, 'wood', .8, .8, .5);
  const bark = shade(solid({ map: straw.map, normalMap: low ? null : straw.normal }), { body: worn + 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.25,.10),.5*smoothstep(.55,.8,fb(wpos.xz*1.3+wpos.y*.5))*smoothstep(5.,0.,wpos.y));', key: 'k' }); if (!low) bark.normalScale.setScalar(1.3);
  const tuft = shade(solid({}), { vert: 'if(peek.w>.5) transformed*=1.-smoothstep(30.,40.,distance(instanceMatrix[3].xz,peek.xz));', key: 't' }); // 草和落叶：远处小得看不见，收掉
  const gold = shade(new T.MeshStandardMaterial({ color: 0xf2b134, roughness: .34, metalness: .55, emissive: 0x7a4a08, emissiveIntensity: .55 }), { body: 'diffuseColor.rgb*=.75+.5*h21(floor(wpos.xz*4.));', key: 'g' });
  // 地：底色图 × 照片的细节（两种大小叠着，看不出重复）
  const soil = shade(new T.MeshStandardMaterial({ roughness: .97 }), { key: 's', body: `
vec2 g2=(wpos.xz-vec2(${MAP.x.toFixed(1)},${MAP.z.toFixed(1)}))/${MAP.size.toFixed(1)}+.5; vec4 tint=texture2D(ground,g2); vec3 fine=vec3(1.);
#ifdef USE_MAP
 fine=diffuseColor.rgb*texture2D(map,vMapUv*.27+.31).rgb; float lum=dot(fine,vec3(.33)); fine=mix(vec3(lum),fine,.35)*6.2; fine=mix(vec3(1.),fine,.42);
#endif
 float edge=smoothstep(.47,.5,max(abs(g2.x-.5),abs(g2.y-.5))); vec3 wild=vec3(0.); if(edge>0.){ wild=mix(vec3(.17,.25,.09),vec3(.33,.36,.13),fb(wpos.xz*.045)); wild=mix(wild,vec3(.42,.36,.17),step(.6,ns(floor(wpos.xz/vec2(23.,31.))*3.3))*.6); }
 vec3 soilTone=mix(tint.rgb,wild,edge); float cover=(1.-tint.a*.86)*(1.-edge); // 落叶：一格一片，大小、方向、颜色各不相同
 float seen=distance(cameraPosition,wpos); if(cover>.06&&seen<46.) for(int i=0;i<2;i++){ float cs=i==0?.17:.115; vec2 q=(i==0?mat2(.8,.6,-.6,.8):mat2(.96,-.28,.28,.96))*wpos.xz/cs+float(i)*17.3, ce=floor(q); float r1=h21(ce+.5), r2=h21(ce+7.7), an=r1*6.283; vec2 o=fract(q)-.5-(vec2(r2,h21(ce+3.1))-.5)*.5; o=mat2(cos(an),-sin(an),sin(an),cos(an))*o; float lf=1.-smoothstep(.8,1.,length(o/(vec2(.38,.15+.07*r2)*(.65+.5*r1)))); vec3 lc=mix(vec3(.30,.17,.07),vec3(.55,.36,.12),r2); lc=mix(lc,vec3(.42,.42,.14),step(.8,r1)); soilTone=mix(soilTone,lc*(1.-.35*step(abs(o.y),.02)),lf*step(h21(ce+11.9)*.95+.05,cover*(.08+.75*smoothstep(.25,.85,ns(wpos.xz*.7))))*.7*(1.-smoothstep(28.,46.,seen))); }
 float turf=smoothstep(.01,.07,soilTone.g-soilTone.r); vec2 gp=wpos.xz; if(turf>.01&&seen<34.){ float blades=ns(vec2(gp.x*52.+ns(gp*3.)*9.,gp.y*15.))*.55+ns(vec2(gp.x*17.,gp.y*60.+ns(gp*2.7)*9.))*.45; soilTone*=mix(1.,.55+.95*blades,turf*(1.-smoothstep(12.,34.,seen))); } // 近处的草皮有草叶的细纹
 diffuseColor.rgb=soilTone*fine*(.8+.4*fb(wpos.xz*.9)); if(wpos.y<-.12) diffuseColor.rgb*=mix(vec3(1.),vec3(.42,.4,.34),smoothstep(-.12,-.75,wpos.y));` });
  const base = soil.onBeforeCompile; soil.onBeforeCompile = (s) => { base(s); s.uniforms.ground = { value: ground }; s.fragmentShader = 'uniform sampler2D ground;\n' + s.fragmentShader; }; photo(soil, 'ground', .85, .85, .6);
  return { U, brick, wood, earth, thatch, plain, tuft, bark, gold, soil, shade, dispose() { for (const m of all) { m.userData.gone = true; m.dispose(); } for (const t of own) t.dispose(); } };
}

// ---------- 天、水 ----------
const SKY = `vec3 skyTone(vec3 d){ float h=clamp(d.y,-.05,1.); vec3 c=mix(vec3(.60,.70,.60),vec3(.42,.63,.74),smoothstep(0.,.28,h)); c=mix(c,vec3(.17,.38,.62),smoothstep(.2,.95,h)); float s=max(0.,dot(d,SUN)); c+=vec3(1.,.82,.5)*(.32*pow(s,6.)+.9*pow(s,90.)); return c; }\n`;
const sunGlsl = `#define SUN vec3(${SUN.toArray().map((v) => v.toFixed(4)).join(',')})\n`;
export function sky(U) {
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { clock: U.clock, specks: U.specks }, vertexShader: 'varying vec3 dir; void main(){ dir=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: sunGlsl + 'varying vec3 dir; uniform float clock;\n' + NOISE + SKY + 'void main(){ vec3 d=normalize(dir); vec3 c=skyTone(d); if(d.y>.01){ vec2 q=d.xz/(d.y+.18)*1.5; float k=fb(q+clock*.004); float m=smoothstep(.5,.78,k)*smoothstep(.02,.22,d.y); c=mix(c,vec3(1.,.97,.9),m*.75);} gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const o = new T.Mesh(new T.SphereGeometry(1, 24, 16), m); o.name = 'sky'; o.frustumCulled = false; o.renderOrder = -1; return o;
}
export function water(U) { // 堑和水池：同一张水面，天光、树影、细细的波纹
  const m = new T.ShaderMaterial({ fog: true, uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { clock: { value: 0 } }]), vertexShader: 'varying vec3 wpos;\n#include <fog_pars_vertex>\nvoid main(){ vec4 w=modelMatrix*vec4(position,1.); wpos=w.xyz; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: sunGlsl + 'varying vec3 wpos; uniform float clock;\n#include <fog_pars_fragment>\n' + NOISE + SKY + `void main(){ vec2 p=wpos.xz; float t=clock*.35; vec2 e=vec2(.06,0.); float a=fb(p*1.1+t*.4)+.5*ns(p*3.+vec2(t,-t)), b=fb((p+e)*1.1+t*.4)+.5*ns((p+e)*3.+vec2(t,-t)), c=fb((p+e.yx)*1.1+t*.4)+.5*ns((p+e.yx)*3.+vec2(t,-t));
 vec3 n=normalize(vec3((a-b)*.55,1.,(a-c)*.55)), v=normalize(cameraPosition-wpos), r=reflect(-v,n); r.y=abs(r.y); float f=.06+.94*pow(1.-max(0.,dot(n,v)),4.);
 float trees; float az=atan(r.z,r.x), line=.22+.3*ns(vec2(az*5.,3.))+.13*ns(vec2(az*17.,8.)); trees=1.-smoothstep(line-.05,line+.05,r.y); vec3 mirror=mix(skyTone(normalize(r)),vec3(.05,.085,.03)*(.6+.8*ns(vec2(az*24.,r.y*14.))),trees*.94); vec3 deep=mix(vec3(.018,.04,.028),vec3(.05,.065,.03),fb(p*.4)); vec3 q=mix(deep,mirror,clamp(f*1.25+.2,0.,1.)); q+=vec3(1.,.86,.6)*pow(max(0.,dot(normalize(r),SUN)),180.)*1.4*(1.-trees);
 gl_FragColor=vec4(q,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <fog_fragment>\n}` });
  m.uniforms.clock = U.clock; m.uniforms.specks = U.specks; const o = new T.Mesh(new T.PlaneGeometry(130, 130).rotateX(-Math.PI / 2), m); o.name = 'water'; o.position.set(-10, WATER, 0); return o;
}

// ---------- 光柱、浮尘、落叶 ----------
export function shafts(U, rows) { // [x, z, 宽, 长, 强弱]：顺着太阳的方向，永远侧对镜头
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('at', new T.InstancedBufferAttribute(new Float32Array(rows.flatMap((r) => [r[0], r[1], r[2], r[3]])), 4)); g.setAttribute('amp', new T.InstancedBufferAttribute(new Float32Array(rows.map((r) => r[4])), 1)); g.instanceCount = rows.length;
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { clock: U.clock }, vertexShader: sunGlsl + 'attribute vec4 at; attribute float amp; varying vec2 q; varying float k; uniform float clock; void main(){ vec3 b=vec3(at.x,-.4,at.y), p=b+SUN*(position.y*at.w), s=normalize(cross(SUN,cameraPosition-p)); p+=s*position.x*at.z*(1.+.25*position.y); q=vec2(position.x,position.y); float d=distance(cameraPosition,p); k=amp*(.8+.2*sin(clock*.3+at.x))*smoothstep(2.,9.,d); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
    fragmentShader: 'varying vec2 q; varying float k; void main(){ float e=1.-abs(q.x); e*=e*(.7+.3*sin(q.x*9.+k*40.)); float a=e*smoothstep(.05,.4,q.y)*(1.-smoothstep(.5,1.,q.y))*k; gl_FragColor=vec4(vec3(1.,.9,.62)*a,1.);\n#include <colorspace_fragment>\n}' });
  const o = new T.Mesh(g, m); o.name = 'shafts'; o.frustumCulled = false; o.renderOrder = 4; return o;
}
export function drift(U, count) { // 慢慢落下来的叶子和花瓣
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, -.45, 1, 0, -.45, 1, 0, .45, -1, 0, .45], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = [], b = []; for (let i = 0; i < count; i++) { a.push(PARK.x0 + rnd() * 116, 7 + rnd() * 4, PARK.z0 + rnd() * 96, rnd() * 100); b.push(...(i % 3 ? [.55 + rnd() * .3, .42 + rnd() * .2, .12] : [.95, .86, .74]), .035 + rnd() * .03); }
  g.setAttribute('at', new T.InstancedBufferAttribute(new Float32Array(a), 4)); g.setAttribute('ink', new T.InstancedBufferAttribute(new Float32Array(b), 4)); g.instanceCount = count;
  const m = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { clock: U.clock }, vertexShader: 'attribute vec4 at,ink; varying vec3 c; uniform float clock; void main(){ float t=clock*.05+at.w, f=fract(t), y=at.y*(1.-f), s=clock*.9+at.w*7.; vec3 p=position*ink.w; float a=sin(s)*.9,b=s*.7; p=vec3(p.x*cos(a),p.x*sin(a),p.z); p=vec3(p.x*cos(b)-p.z*sin(b),p.y,p.x*sin(b)+p.z*cos(b)); p+=vec3(at.x+sin(s*.6)*.5+f*1.6,y,at.z+cos(s*.5)*.5); c=ink.rgb*(.55+.45*abs(cos(a))); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }', fragmentShader: 'varying vec3 c; void main(){ gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' });
  const o = new T.Mesh(g, m); o.name = 'drift'; o.frustumCulled = false; return o;
}
