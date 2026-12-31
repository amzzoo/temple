// 静山寺 · 须弥山顶的宫城（#710）：就是上面忉利天的城。南门、城墙、角楼、城门、帝释宫、善法堂都用忉利天自己的件（traya-gate.js、traya-palaces.js），不另做模型；
// 近的用中的一种，远的用粗的一种。颜色、花样照忉利天，远近的空气照须弥山（sumeru-look.js 的 AIR）。
// 设计：忉利天的南门到善见城有六十多米的园，善见城宽二百五十米；山顶只放得下前面这一段，所以城墙收近、收窄，各座本身的大小不变。
import * as T from '../vendor/three.module.min.js';
import { CITY } from '../shared/trayastrimsa.js';
import { createBaked } from './backdrop.js';
import { createFinish } from './finish.js';
import { S } from './sumeru-forms.js';
import { AIR } from './sumeru-look.js';
import { build } from './traya-gate.js';
import { materials, noiseTexture } from './traya-look.js';
import { C, DYE, K, Mould, rgb } from './traya-mould.js';
import * as F from './traya-palaces.js';

export const OFFSET = -716.5; // 忉利天的 z 加上它就是山顶的 z：南门外面正对着平台的北端
export const CLOSE = 150; // 离南门多近才用细的一份；山腰、广场上远远看用粗的，形状一样
const TOP = S.summit.y1, SIDE = Math.PI / 2;

export const isClose = (eye) => Math.hypot(eye.x, eye.y - TOP, eye.z + 500) < CLOSE;

// [哪一件, 细度, x, 高出山顶多少, z, 转角, 瓦的颜色]
export function cityPlan(level) { // 2 细、1 手机近处（只有正面的墙细）、0 远看
  const { OUT, BAY } = F, near = Math.min(1, level), mid = level > 1 ? 1 : 0, face = -505, inner = -562, start = 15, end = start + BAY * 3, corner = end + CITY.corner - .4, rows = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) rows.push(['wallBay', near, s * (start + BAY * (i + .5)), 0, face, 0]);
    rows.push(['corner', mid, s * corner, 0, face + OUT - CITY.corner, 0, C.lapis]);
    for (let i = 0; i < 5; i++) rows.push(['wallBay', 0, s * (corner + CITY.corner - OUT), 0, face + OUT - CITY.corner * 2 - BAY * (i + .5), s * SIDE]); // 两边
    for (let i = 0; i < 4; i++) rows.push(['wallBay', 0, s * (14.5 + BAY * (i + .5)), 0, inner, 0]); // 里面一重：善见城的南墙
    rows.push(['corner', mid, s * 28, 0, -538, 0, C.teal], ['corner', 0, s * 50, 0, -548, 0, C.ruby], ['towerHouse', 0, s * 16.5, 0, -550, 0, s < 0 ? 0x5fa8d8 : 0xd9a441], ['dharmaHall', 0, s * 50, 14, -606, 0, C.lapis]); // 园里的高楼：从山下、阶道上越过城墙看得到
  }
  rows.push(['gate', mid, 0, 0, inner, 0, C.teal], ['sakraPalace', mid, 0, 0, -626, 0, 0xd9a441]);
  return rows;
}
// 全部并成一份几何：瓦的颜色直接写在顶点上
export async function cityGeometry(level, pause = () => {}) {
  const parts = new Map(), list = [];
  for (const [name, lod, x, y, z, ry, tint] of cityPlan(level)) {
    const key = name + lod; if (!parts.has(key)) { parts.set(key, F[name](lod)); await pause(); }
    list.push([parts.get(key), x, TOP + y, z, ry, tint]);
  }
  const m = new Mould(0); // 城里的金地、中间一条白玉的路
  m.as([K.diaper, 6, 0], () => m.quad([-72, TOP - .08, -512], [72, TOP - .08, -512], [72, TOP - .08, -664], [-72, TOP - .08, -664], C.gold)); m.quad([-4.6, TOP - .04, -512], [4.6, TOP - .04, -512], [4.6, TOP - .04, -590], [-4.6, TOP - .04, -590], C.shell);
  list.push([m.done(0), 0, 0, 0, 0]);
  const total = list.reduce((n, [g]) => n + g.attributes.position.count, 0), out = { position: new Float32Array(total * 3), normal: new Int8Array(total * 3), color: new Uint8Array(total * 3), pat: new Float32Array(total * 2), mark: new Float32Array(total * 3) }; let o = 0, since = performance.now();
  for (const [g, x, y, z, ry, tint] of list) {
    if (performance.now() - since > 12) { await pause(); since = performance.now(); }
    const { position: p, normal: n, color: c, pat, mark } = g.attributes, u = Math.cos(ry), w = Math.sin(ry), dye = rgb(tint ?? 0xffffff);
    for (let i = 0; i < p.count; i++, o++) {
      const px = p.getX(i), pz = p.getZ(i), nx = n.getX(i), nz = n.getZ(i), k = mark.getX(i), own = k > DYE - .5;
      out.position.set([x + px * u + pz * w, y + p.getY(i), z + pz * u - px * w], o * 3); out.normal.set([(nx * u + nz * w) * 127, n.getY(i) * 127, (nz * u - nx * w) * 127], o * 3);
      out.color.set([c.getX(i), c.getY(i), c.getZ(i)].map((v, j) => Math.min(255, v * (own ? dye[j] : 1) * 255)), o * 3); // 照 traya-look.js：记号五十以上的才染
      out.pat.set([pat.getX(i), pat.getY(i)], o * 2); out.mark.set([k, mark.getY(i), mark.getZ(i)], o * 3);
    }
  }
  for (const g of parts.values()) g.dispose();
  const g = new T.BufferGeometry(); for (const [k, a] of Object.entries(out)) g.setAttribute(k, new T.BufferAttribute(a, k === 'pat' ? 2 : 3, k === 'normal' || k === 'color')); g.computeBoundingSphere(); return g;
}
export const gateGeometry = () => build().geometry().translate(0, TOP, OFFSET);

const AIRY = AIR.replace(/uniform float clock;/, ''), TONE = '#include <tonemapping_fragment>', TONED = `${TONE}\n gl_FragColor.rgb=airy(gl_FragColor.rgb,wpos);`;
// 换成须弥山的空气；接不上就报出来，不悄悄照旧
export function inAir(shader, uniforms, declare = '') {
  if (!shader.fragmentShader.includes(TONE)) throw new Error('山顶宫城：材质里没有 tonemapping_fragment');
  Object.assign(shader.uniforms, { grainMap: uniforms.grainMap, sunDir: uniforms.sunDir }); shader.fragmentShader = declare + shader.fragmentShader.replace(TONE, TONED).replace('void main()', AIRY + '\nvoid main()');
}
// 先把要等的做完（贴图、几何），画面的状态还没有动；离开得早就停
export async function loadCity({ renderer, lowPower, small, signal }) {
  const pause = async () => { await new Promise((r) => setTimeout(r)); signal?.throwIfAborted(); };
  const gate = createBaked({ name: 'summit-gate', geometry: gateGeometry(), atlas: `/textures/traya-gate${small ? '-half' : ''}.webp`, renderer, signal }); gate.catch(() => {}); // 下面做几何时先不报
  const geometry = await cityGeometry(lowPower ? 1 : 2, pause), coarse = await cityGeometry(0, pause); return { gate: await gate, geometry, coarse };
}
// 穿上材质，回传 { city, far, gate, update, dispose }：城一次绘制（细、粗两份只画一份），南门一次
export function dressCity({ gate, geometry, coarse }, { uniforms, envMap, renderer, lowPower }) {
  const m = gate.material; m.vertexShader = 'varying vec3 wpos; ' + m.vertexShader.replace('u=uv;', 'u=uv; wpos=(modelMatrix*vec4(position,1.)).xyz;'); inAir(m, uniforms, 'varying vec3 wpos;\n');
  const fin = createFinish({ renderer, lowPower }), noise = noiseTexture(), mats = materials({ fin, tex: { noise, net: null, near: noise, plan: null }, peek: uniforms.peek, clock: uniforms.clock, area: new T.Vector4(0, 0, 1, 1), haze: '' }), { stone } = mats;
  for (const [k, o] of Object.entries(mats)) if (k !== 'stone') o.dispose?.();
  Object.assign(stone, { envMap, envMapIntensity: .55, fog: false }); const before = stone.onBeforeCompile, key = stone.customProgramCacheKey;
  stone.onBeforeCompile = (s, r) => { before.call(stone, s, r); inAir(s, uniforms); }; stone.customProgramCacheKey = () => 'summit-' + key.call(stone);
  const city = new T.Mesh(geometry, stone), far = new T.Mesh(coarse, stone); city.name = 'summit-city'; far.name = 'summit-city-far';
  // 整座城是一件，圆的包围球大得多：在山顶往南看（从忉利天下来的那一眼），城全在背后还照样送十万面。照方框再挑一次（#783）
  const frustum = new T.Frustum(), mat = new T.Matrix4(); for (const g of [geometry, coarse]) if (!g.boundingBox) g.computeBoundingBox();
  const seen = (g, camera) => !camera || g.boundingBox.isEmpty() || frustum.setFromProjectionMatrix(mat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).intersectsBox(g.boundingBox);
  return { city, far, gate, update(eye, camera) { const near = isClose(eye); city.visible = near && seen(geometry, camera); far.visible = !near && seen(coarse, camera); }, dispose() { gate.userData.map.dispose(); noise.dispose(); fin.texture.dispose(); } };
}
