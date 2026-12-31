// 静山寺 · 一件重复很多次的高精度件（#783，忉利天的栏楯、兜率天的四十九重宝宫）：在 carve-kit.js、carve-material.js 上面加一层，那两个档不改。
// 每个点多带 aAux =（扮什么 role，跟哪一个半径走 zone，随风摆多少 sway，0）；每一个实例带自己的数字，摆在哪里、什么颜色由各件的 GLSL 说。
import { Shape } from './carve-kit.js';
import { carveMaterial } from './carve-material.js';
import { DOTS } from './near-far.js';

export class Piece extends Shape {
  constructor() { super(); this.x = []; this.zone = 0; this.sway = 0; }
  v(p, n, u, v, ink, ao, tint) { this.x.push(ink.role ?? 0, this.zone, Math.round(255 * (typeof this.sway === 'function' ? this.sway(p) : this.sway)), 0); return super.v(p, n, u, v, ink, ao, tint); }
  in(zone, fn) { const was = this.zone; this.zone = zone; fn(this); this.zone = was; return this; }
  done() { return { ...super.done(), aux: Uint8Array.from(this.x) }; }
}

function swap(text, pairs) { for (const [a, b] of pairs) { if (!text.includes(a)) throw new Error(`carve-material.js 改过了，接不上：${a}`); text = text.replace(a, () => b); } return text; }

// vert：{ head, place, role }。place 从 position、normal 算出 P、NN（这一件自己的座标），role 改 vC、vKind；frag：{ head, skin, paint }，skin 在算光以前改 s，paint 里有 s（表面）、c（颜色）、V、vRole。
// dots：实例可以交叠（vFade：1 全画，0…1 画这么多，负的画剩下的）
export function manyMaterial(T, { vert, frag, dots = false, name, ...rest }) {
  const m = carveMaterial(T, rest), flat = 'flat varying float vRole,vFade; varying vec3 vLoc;\n'; m.name = name;
  m.vertexShader = flat + swap(m.vertexShader, [
    ['void main(){', `attribute vec4 aAux; ${vert.head}\nvoid main(){ vec3 P=position,NN=normal; vRole=aAux.x; vFade=1.; vLoc=position; ${vert.place}\n`],
    ['vec4(position,1.)', 'vec4(P,1.)'], ['mat3(modelMatrix)*normal;', 'mat3(modelMatrix)*NN;'], ['vK=aKind.zw/255.;', `vK=aKind.zw/255.; ${vert.role}\n`]]);
  m.fragmentShader = flat + swap(m.fragmentShader, [
    ['void main(){', `${frag.head}\nvoid main(){ ${dots ? `if(vFade<1.){ float g=${DOTS}; if(vFade>=0.?g>=vFade:g<-vFade) discard; }` : ''}\n`],
    ['gl_FragColor=vec4(shine(skin(V),V),1.);', `Skin s=skin(V); ${frag.skin ?? ''} vec3 c=shine(s,V); ${frag.paint}\n gl_FragColor=vec4(c,1.);`]]);
  return m;
}

export function carvedTexture(T, { size, layers, data }, low) { const map = new T.DataArrayTexture(data, size, size, layers); return Object.assign(map, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, anisotropy: low ? 2 : 8, needsUpdate: true }); }

// 一份形体、很多个实例，画一次。each：{ 名字: 每个几个数 }；几何上的 instanceCount 是现在画几个
export function manyMesh(T, p, material, name, each, max, sphere) {
  const g = new T.InstancedBufferGeometry(); for (const [k, a, n, unit] of [['position', p.position, 3], ['normal', p.normal, 3, true], ['uv', p.uv, 2], ['color', p.color, 3, true], ['aKind', p.kind, 4], ['aAux', p.aux, 4]]) g.setAttribute(k, new T.BufferAttribute(a, n, !!unit));
  g.setIndex(new T.BufferAttribute(p.index, 1)); for (const [k, n] of Object.entries(each)) g.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(max * n), n).setUsage(T.DynamicDrawUsage)); g.instanceCount = 0; g.boundingSphere = sphere;
  const o = new T.Mesh(g, material); o.name = name; o.visible = false; return o;
}
