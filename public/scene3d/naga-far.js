// 静山寺 · 城外的诸海宫（#762）：低面数的外形，颜色、灯、窗都烘在一张图里（art/vista/naga.py）。做法照忉利天的远景（backdrop.js，docs/sutra/vista.md），
// 不同的是走普通的深度、化进龙宫自己的水色（naga-water.js 的 veil），所以越远越淡，三层隐进深蓝。
// 经只写「命諸海宮供養如來」（海龙王经卷三）：有许多海宫；座数、样子、远近全部是设计。
import * as T from '../vendor/three.module.min.js';
import { Builder } from './backdrop.js';
import { squeeze } from './bc3.js';
import { KIT, SIZE } from './naga-vista-data.js';
import { WATER, END } from './naga-water.js';
import { land } from './naga-land.js';
import { SEA, HALL } from '../shared/naga.js';

const TOP = SEA - 6; // 宫顶都在海面以下
// 离大殿 [多远, 角度（从正后方往两边）, 哪一种, 多大]。三层：180–235、260–330、350–420 米
export const RINGS = [
  [[190, 32, 'palace', .82], [215, 14, 'pagoda', .72], [222, 50, 'manor', 1], [184, 70, 'round', 1], [206, 88, 'palace', .78], [226, 106, 'pagoda', .66], [198, 121, 'manor', .95], [188, 4, 'dome', 1.1]],
  [[272, 8, 'palace', 1], [300, 24, 'manor', 1.2], [284, 41, 'pagoda', .8], [318, 56, 'palace', .95], [270, 72, 'dome', 1.3], [305, 90, 'palace', .95], [290, 107, 'manor', 1.1], [326, 122, 'pagoda', .75]],
  [[368, 3, 'pagoda', .9], [402, 15, 'palace', 1.05], [372, 28, 'round', 1.3], [415, 42, 'palace', 1.05], [380, 57, 'pagoda', .85], [408, 73, 'manor', 1.3], [376, 90, 'palace', 1], [412, 108, 'pagoda', .85]],
];
const NEAR = [[37, -5, 'round', .52], [57, -30, 'dome', .72], [76, -44, 'round', .8], [108, -66, 'manor', .8], [66, -8, 'manor', .55], [98, -22, 'dome', .8]]; // 礁坡上、阶的两旁：走下来一路有灯 [x, z, …]
export function layout(b, low) {
  const put = (name, x, z, s, ry, lod, tint) => { const y = land(x, z) - .6, k = KIT[name], h = Math.min(s, (TOP - y) / k.z1); b.put(name, x, y, z, { s: Math.min(s, h * 1.25), sy: h, ry, lod, tint }); return y; };
  RINGS.forEach((ring, n) => ring.forEach(([r, deg, name, s], i) => { for (const e of [-1, 1]) {
    if (low && n === 2 && i % 2 && e > 0) continue; const a = deg * Math.PI / 180 * e + (e > 0 ? .035 : 0), x = Math.sin(a) * r, z = HALL.z - Math.cos(a) * r; if (Math.abs(x) < 112 && z > -318) continue;
    const ry = Math.atan2(-x, HALL.z + 70 - z), k = s * (e > 0 ? .94 : 1), y = put(name, x, z, k, ry, low || n === 2 ? 1 : 0, n === 1 ? [.94, .98, 1] : [1, 1, 1]);
    if (n === 0 && i % 2 === 0) for (const f of [-1, 1]) { const w = KIT[name].hw * k + 13, X = x + Math.cos(ry) * f * w, Z = z - Math.sin(ry) * f * w; if (Math.abs(X) > 116 || Z < -322) b.put('wall', X, Math.max(y, land(X, Z) - .8), Z, { ry, s: 1 }); } // 宫两边的矮墙
  } }));
  for (const [x, z, name, s] of NEAR) for (const e of [-1, 1]) put(name, x * e + (e > 0 ? 3 : 0), z, s, Math.atan2(-x * e, 14), low ? 1 : 0, [1, 1, 1]);
  const o = KIT.reef; let q = 5; const rnd = () => { q = (Math.imul(q, 1664525) + 1013904223) >>> 0; return q / 4294967296; }; // 城外沙地上的珊瑚丛：两片交叉
  for (let i = 0; i < (low ? 40 : 130); i++) {
    const a = (rnd() * 2 - 1) * 2.35, r = 135 + rnd() * 190, x = Math.sin(a) * r, z = HALL.z - Math.cos(a) * r, s = .6 + rnd() * .9; if (Math.abs(x) < 108 && z > -314 || Math.abs(x) < 62 && z > -100) continue; { const t = rnd() * 6.3; b.at = [x, land(x, z) - .3, z, s, s, Math.sin(t), Math.cos(t)]; }; b.tint = [1, 1, 1];
    for (const [c, d] of [[1, 0], [0, 1]]) b.quad([[-o.hw * c, 0, -o.hw * d], [o.hw * c, 0, o.hw * d], [o.hw * c, o.z1, o.hw * d], [-o.hw * c, o.z1, -o.hw * d]], [b.map(o, -o.hw, 0), b.map(o, o.hw, 0), b.map(o, o.hw, o.z1), b.map(o, -o.hw, o.z1)], c ? 1 : .85);
  }
}
export async function picture(url, signal) {
  const r = await fetch(url, { signal }); if (!r.ok) throw new Error('Vista HTTP ' + r.status);
  const t = new T.Texture(await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })); t.colorSpace = T.SRGBColorSpace; t.flipY = false; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export async function farPalaces(U, map, renderer, low, signal) {
  const b = new Builder(KIT, SIZE); layout(b, low); const atlas = await squeeze(renderer, map, signal);
  const m = new T.Mesh(b.geometry(), new T.ShaderMaterial({ side: T.DoubleSide, vertexColors: true, alphaToCoverage: true, uniforms: { map: { value: atlas }, caus: U.caus, clock: U.clock },
    vertexShader: 'varying vec2 u; varying vec3 k,p; void main(){ u=uv; k=color.rgb; p=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 u; varying vec3 k,p; uniform sampler2D map,caus; uniform float clock; ${WATER}
      void main(){ vec4 t=texture2D(map,u); float a=clamp((t.a-.5)/max(fwidth(t.a),.0001)+.5,0.,1.); if(a<.02) discard;
        float lamp=smoothstep(.45,.80,t.r)*smoothstep(.18,.45,t.r-t.b), d=max(0.,SEA-p.y), net=texture2D(caus,p.xz*.05+p.y*.03+clock*vec2(.010,.006)).r;
        vec3 c=t.rgb*k*mix(${v3s(.46, .74, .86)}*(.42+.75*exp(-d*.03))+${v3s(.3, .5, .48)}*net*exp(-d*.02),vec3(1.15,.92,.62),lamp); gl_FragColor=vec4(veil(c,p,lamp*.7),a);${END}}` }));
  m.name = 'far-palaces'; m.userData.map = atlas; return m;
}
function v3s(...a) { return `vec3(${a.map((v) => v.toFixed(3)).join()})`; }
