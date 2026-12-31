// 静山寺 · 忉利天的七宝栏楯、罗网、金铃，高精度件（#783）。形体在 traya-rail-carve.js，材质在 carve-material.js、carve-many.js。摆在哪里、远看的粗的一格在 traya-rail-far.js。
//   load(T, { low, slots, uniforms, fade, made }) → hero.js 要的 { meshes, textures, place(spots), dispose }：一格一个 spot = { x, y, z, turn, len, pair }，每格带开头的一根柱。场景用这个。
//   buildHero(T, low, { uniforms, fade, made, bays }) → Group：不管摆几格，一共画三次（栏、网、柱）。收掉用 group.userData.dispose()。
//   bays：row(…) 排出来的一格一格，可以几排接在一起；不给就是原点上的一格。每格一种宝（pair 0…6），userData.set(bays) 换一批。
//   uniforms：要 peek、clock（不给就不随风动）；made：在 worker 里先算好的 carve(low)；fade：hero.js 的交叠。
import { HAZE, SKY } from './traya-look.js';
import { carvedTexture, manyMaterial, manyMesh } from './carve-many.js';
import { LONG, carve } from './traya-rail-carve.js';

const AIR = `${SKY}\nvec3 veil(vec3 c,vec3 wpos){ ${HAZE.replaceAll('gl_FragColor.rgb', 'c')} return c; }\n`;
export const SPOT = Object.freeze({ x: 0, y: 0, z: 0 }), WORK = ['traya-rail-carve.js', 'carve'];
// 「金欄銀桄，銀欄金桄……」（长阿含 18、20）：金银、银金、水精琉璃、琉璃水精、赤珠马瑙、马瑙赤珠、车𤦲众宝。w：0 金属，1 宝石，2 众宝（一根一种）
const METAL = { gold: [.80, .44, .10, 0], silver: [.74, .77, .82, 0] }, STONE = { ice: [.60, .84, .90, 1], lapis: [.03, .12, .42, 1], ruby: [.52, .05, .06, 1], agate: [.62, .27, .12, 1], shell: [.90, .84, .76, 1], many: [.9, .9, .9, 2] };
export const PAIRS = [[METAL.gold, METAL.silver], [METAL.silver, METAL.gold], [STONE.ice, STONE.lapis], [STONE.lapis, STONE.ice], [STONE.ruby, STONE.agate], [STONE.agate, STONE.ruby], [STONE.shell, STONE.many]];
// 从 (x0, z0) 到 (x1, z1) 排一排，正面朝行进方向的左手边；长短凑整格，差的摊进每一格
export function row(x0, z0, x1, z1, y = 0, pair = (i) => i) { const dx = x1 - x0, dz = z1 - z0, l = Math.sqrt(dx * dx + dz * dz), n = Math.max(1, Math.round(l / LONG)), turn = Math.atan2(-dz, dx); return Array.from({ length: n }, (_, i) => ({ x: x0 + dx * (i + .5) / n, y, z: z0 + dz * (i + .5) / n, turn, len: l / n, pair: typeof pair === 'function' ? pair(i) % 7 : pair, end: i === n - 1 })); }

const VERT = { head: 'attribute vec4 iAt; attribute vec2 iHow; uniform float clock; uniform vec4 uPair[14];', // iAt：x y z 转角；iHow：多长、哪一种宝
  place: `float ca=cos(iAt.w),sa=sin(iAt.w),blow=aAux.z/255.*(sin(clock*1.3+iAt.x*.7+iAt.z*.9+P.x*1.1)+.5*sin(clock*2.9+P.x*2.3+iAt.z)); P.z+=blow*.035; P.x*=iHow.x;
    P=vec3(P.x*ca+P.z*sa,P.y,-P.x*sa+P.z*ca)+iAt.xyz; NN=vec3(NN.x*ca+NN.z*sa,NN.y,-NN.x*sa+NN.z*ca);`,
  role: `if(vRole>.5){ vec4 q=uPair[int(iHow.y+.5)*2+int(vRole+.5)-1]; int k=int(vKind.x+.5); if(q.w>1.5) q=vec4(uPair[int(mod(floor(position.x/.335+20.5),6.)+.5)*2].rgb,1.); if(q.w<.5) vC=sqrt(q.rgb); else if(k==1){ vC=sqrt(q.rgb); vKind.x=vKind.y<.5?5.:2.; } }` };
const materials = (T, map, uniforms, fade) => [false, true].map((peel) => manyMaterial(T, { place: 'traya', air: AIR, map, uniforms: { clock: { value: 0 }, ...uniforms, uPair: { value: PAIRS.flat().map((v) => new T.Vector4(...v)) } }, peel, fade, name: 'traya-rail', vert: VERT, frag: { head: '', paint: '' } }));
const write = (g, i, b, long) => { g.attributes.iAt.setXYZW(i, b.x, b.y, b.z, b.turn); g.attributes.iHow.setXY(i, long, b.pair); }, postOf = (b, e) => ({ ...b, x: b.x + Math.cos(b.turn) * e * b.len / 2, z: b.z - Math.sin(b.turn) * e * b.len / 2 });
function around(ball, list) { let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity], y = 0; for (const b of list) { x0 = Math.min(x0, b.x); x1 = Math.max(x1, b.x); z0 = Math.min(z0, b.z); z1 = Math.max(z1, b.z); y = b.y; } ball.center.set((x0 + x1) / 2, y + 1.85, (z0 + z1) / 2); ball.radius = Math.hypot(x1 - x0, z1 - z0) / 2 + LONG; return ball; }
// 每一格自己换自己的：交叠照这一格的位置认，不照整件的原点
const each = (fade) => { if (!fade) return null; const body = fade.vert.body.replace('modelMatrix[3].xyz', 'iAt.xyz'); if (body === fade.vert.body) throw new Error('near-far.js 改过了，接不上'); return { ...fade, vert: { ...fade.vert, body } }; };
export function load(T, { low = false, slots = 8, uniforms = {}, fade = null, made = carve(low) } = {}) {
  const map = carvedTexture(T, made.map, low), mats = materials(T, map, uniforms, each(fade)), ball = new T.Sphere(), kit = ['rail', 'net', 'post'].map((k, i) => manyMesh(T, made.parts[k], mats[i ? 1 : 0], `traya-rail-hero-${k}`, { iAt: 4, iHow: 2 }, slots, ball));
  return {
    meshes: kit, textures: [map],
    place(spots) { if (spots.length) around(ball, spots); kit.forEach((o, k) => { const g = o.geometry; spots.slice(0, slots).forEach((b, i) => write(g, i, k === 2 ? postOf(b, -1) : b, k === 2 ? 1 : b.len / LONG)); g.instanceCount = Math.min(slots, spots.length); o.visible = spots.length > 0; g.attributes.iAt.needsUpdate = g.attributes.iHow.needsUpdate = true; }); },
    dispose() { for (const o of kit) o.geometry.dispose(); for (const m of mats) m.dispose(); map.dispose(); },
  };
}
export function buildHero(T, low = false, { uniforms = {}, fade = null, made = carve(low), bays = [{ x: 0, y: 0, z: 0, turn: 0, len: LONG, pair: 0, end: true }] } = {}) {
  const map = carvedTexture(T, made.map, low), group = new T.Group(), mats = materials(T, map, uniforms, fade); group.name = 'traya-rail-hero';
  const set = (list) => {
    for (const o of [...group.children]) { o.geometry.dispose(); group.remove(o); } const posts = list.flatMap((b) => [-1, 1].slice(0, b.end ? 2 : 1).map((e) => postOf(b, e))), ball = around(new T.Sphere(), posts);
    for (const [k, all] of [['rail', list], ['net', list], ['post', posts]]) { const o = manyMesh(T, made.parts[k], mats[k === 'rail' ? 0 : 1], `traya-rail-hero-${k}`, { iAt: 4, iHow: 2 }, all.length, ball), g = o.geometry; all.forEach((b, i) => write(g, i, b, k === 'post' ? 1 : b.len / LONG)); g.instanceCount = all.length; o.visible = all.length > 0; group.add(o); }
  };
  set(bays); group.userData = { textures: [map], set, dispose() { for (const o of group.children) o.geometry.dispose(); for (const m of mats) m.dispose(); map.dispose(); } }; return group;
}
