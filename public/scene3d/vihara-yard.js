// 静山寺 · 那烂陀寺大道两边：细沙土和草、树、小佛塔（#788）。能走的地方不变：树和小塔都站在 shared/world.js 的 shadeTree* 那 20 处障碍上。
// 依据：義淨「方列大窣覩波……及諸制底」；考古在三号寺四周挖出一群群砖砌抹灰的小佛塔。哪一处是树、哪一处是塔、树种，都是设计：院门正前方和大殿前面不种树，看得到门。
// 树的形体、叶子的图借祇园的（jeta-trees.js）：芒果、娑罗、菩提。
import * as T from '../vendor/three.module.min.js';
import { KINDS, atlas, barkForm, grow, leafMaterial, reseed, shrub } from './jeta-trees.js';
import { PEEK } from './near-far.js';
import { Mason, KIND, TINT, geometry } from './vihara-form.js';

// 哪几处是树：[种类（KINDS 的次序：0 芒果 1 娑罗 2 开花的 3 菩提）, 大小]；其余是小佛塔
export const PLANTED = { W4: [1, .95], E4: [0, 1], W5: [3, .8], E5: [0, .92], W8: [0, 1.02], E8: [1, .92], W9: [1, .85], E9: [2, .95] };
export const spots = (world) => Object.entries(world.blocks).filter(([k]) => k.startsWith('shadeTree')).map(([k, p]) => ({ id: k.slice(9), x: (p[0][0] + p[2][0]) / 2, z: (p[0][1] + p[2][1]) / 2, tree: PLANTED[k.slice(9)] || null }));

// ---------- 小佛塔：方的基坛两级，圆鼓，覆钵，方平头，几层伞盖 ----------
export function shrines(world, heightAt) {
  const m = new Mason(), solids = [], K = KIND, C = TINT;
  for (const [i, { x, z }] of spots(world).filter((s) => !s.tree).entries()) {
    const k = [1, .86, .94, 1.05, .9][i % 5], g = heightAt(x, z) - .04, sq = (r, a, b, c, t) => m.box(x - r, g + a * k, z - r, x + r, g + b * k, z + r, c, t, 'y'), L = K.lime, B = K.brick;
    sq(.76, 0, .16, C.deep, B); sq(.7, .16, .26, C.brick, B); sq(.63, .26, .78, i % 3 ? C.lime : C.brick, i % 3 ? L : B); sq(.71, .78, .87, C.deep, B); sq(.6, .87, .97, C.brick, B);
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const w = .15, y0 = g + .32 * k, y1 = g + .7 * k, at = (u, y, d) => [x - nz * u + nx * d, y, z + nx * u + nz * d]; m.quad(at(-w, y0, .642), at(w, y0, .642), at(w, y1, .642), at(-w, y1, .642), [nx, 0, nz], C.dark, K.dark); for (const s of [-1, 1]) m.quad(at(s * .52 - .07, g + .26 * k, .66), at(s * .52 + .07, g + .26 * k, .66), at(s * .52 + .07, g + .78 * k, .66), at(s * .52 - .07, g + .78 * k, .66), [nx, 0, nz], C.lime, L); }
    m.lathe(x, z, [[.56, .97], [.56, 1.2], [.6, 1.22], [.6, 1.29], [.53, 1.31], [.56, 1.5], [.52, 1.72], [.4, 1.92], [.2, 2.03], [.1, 2.05]].map(([r, y]) => [r, g + y * k]), 14, C.lime, L);
    m.box(x - .17, g + 2.03 * k, z - .17, x + .17, g + 2.2 * k, z + .17, C.lime, L, 'y'); m.box(x - .23, g + 2.2 * k, z - .23, x + .23, g + 2.26 * k, z + .23, C.deep, B);
    m.lathe(x, z, [[.06, 2.26], [.05, 2.36], [.24, 2.38], [.22, 2.43], [.05, 2.46], [.045, 2.55], [.18, 2.57], [.16, 2.61], [.04, 2.64], [.04, 2.72], [.12, 2.74], [.1, 2.78], [.03, 2.82], [.01, 3]].map(([r, y]) => [r, g + y * k]), 10, C.stone, K.stone);
    solids.push([x - .7, 0, z - .7, x + .7, g + .85 * k, z + .7], [x - .45, g + .9, z - .45, x + .45, g + 1.8 * k, z + .45]);
  }
  return { mason: m, solids };
}

// ---------- 树 ----------
// 寺外的树：东、西、北三面老位置，加上山门外两边
const OUTSIDE = [[-71, -42], [-76, -46], [-72, -3], [-79, 38], [-81, 43], [-78, 63], [72, 55], [77, 51], [72, 10], [70, -26], [77, -32], [69, -66], [-39, -81], [-46, -85], [33, -82], [-70, -62], [-74, -22], [73, -8], [71, 32]];
export function* trees(world, heightAt, U, low) {
  const shade = (m, { body = '', vert = '', key = '' } = {}) => { // jeta-trees.js 的 leafMaterial 要的：世界座标、时间、挡在镜头和人中间的打成网点
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U); const leaf = key === 'leaf'; if (leaf) vert += '\nvMapUv=(uv+cell_)*.5;';
      s.vertexShader = `varying vec3 wpos; uniform float clock;${leaf ? ' attribute vec2 cell_;' : ''}\n` + s.vertexShader.replace('#include <project_vertex>', `${vert}\n#include <project_vertex>\nvec4 wp=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwp=instanceMatrix*wp;\n#endif\nwpos=(modelMatrix*wp).xyz;`);
      s.fragmentShader = 'varying vec3 wpos; uniform vec4 peek; uniform sampler2D vhCloud;\n' + s.fragmentShader.replace('#include <map_fragment>', `${PEEK}\n#include <map_fragment>\n${body}`);
    }; m.customProgramCacheKey = () => 'vihara-' + key; return m;
  };
  reseed(788); const near = barkForm(), far = barkForm(), rows = [[], [], [], []], away = [[], [], [], []], zS = world.spawn.z + 4;
  for (const { x, z, tree } of spots(world)) if (tree) { const y = heightAt(x, z); grow(near, rows, { x, z, y, kind: tree[0], s: tree[1] }, low ? .55 : 1); for (let i = 0; i < 4; i++) { const a = i * 1.7 + x; shrub(rows, x + Math.cos(a) * 1.25, y - .1, z + Math.sin(a) * 1.25, .42, i % 2 ? 1 : 2); } yield; }
  const list = OUTSIDE.map(([x, z], i) => [x, z > 30 ? z + zS - 69 : z, [0, 1, 1, 2, 0][i % 5], .95 + .1 * (i % 5)]); for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1; list.push([s * (12 + (i * 7.3) % 26), zS + 3 + (i >> 1) * 5.6, [1, 0, 0, 2][i % 4], .9 + .08 * (i % 4)]); }
  for (const [x, z, kind, s] of list) { grow(far, away, { x, z, y: -.1, kind, s }, low ? .22 : .34, true); yield; }
  const own = [], map = atlas(), leaf = leafMaterial(map, shade), wood = shade(new T.MeshLambertMaterial({ vertexColors: true }), { key: 'bark', body: 'float gr=texture2D(vhCloud,vec2((wpos.x-wpos.z)*.55,wpos.y*.05)).r, ms=texture2D(vhCloud,wpos.xz*.21+wpos.y*.07).r; diffuseColor.rgb*=.62+.72*gr; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.115,.045),smoothstep(.5,.7,ms)*smoothstep(4.5,0.,wpos.y)*.55); diffuseColor.rgb*=.6+.4*smoothstep(-.1,1.1,wpos.y);' }), out = [], look = new T.Vector3(0, 0, 1), o = new T.Object3D(), q = new T.Quaternion(), v = new T.Vector3();
  const { rnd, span } = yield* dice(), tint = new T.Color(), LEAF = new T.Color(1.02, 1.24, 1.0);
  for (const [name, form, sets] of [['trees', near, rows], ['trees-far', far, away]]) {
    const b = new T.Mesh(form.done(), wood), all = sets.flatMap((r, k) => r.map((c) => ({ ...c, k }))), n = all.length, g = new T.PlaneGeometry(1, 1), N = new Float32Array(n * 3), cell = new Float32Array(n * 2), m = new T.InstancedMesh(g, leaf, n); yield;
    all.forEach(({ p, n: d, c, s, k }, i) => { o.position.copy(p); v.set(span(-.7, .7), span(-.6, .3), span(-.7, .7)); o.quaternion.setFromUnitVectors(look, v.add(d).normalize()).multiply(q.setFromAxisAngle(look, span(-.8, .8))); o.scale.set(s, s * .92, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, tint.copy(c).multiply(LEAF)); N.set([d.x, d.y, d.z], i * 3); cell.set([k % 2, 1 - (k >> 1)], i * 2); });
    g.setAttribute('round_', new T.InstancedBufferAttribute(N, 3)); g.setAttribute('cell_', new T.InstancedBufferAttribute(cell, 2)); m.computeBoundingSphere(); b.name = name; m.name = name + '-leaves'; const cast = name === 'trees'; b.castShadow = m.castShadow = b.receiveShadow = m.receiveShadow = cast; out.push(b, m); own.push(b.geometry, g, m); yield;
  }
  own.push(leaf, wood); if (map) own.push(map); return { meshes: out, own };
}
function* dice() { let a = 4021; const rnd = () => (a = a * 16807 % 2147483647) / 2147483647; return { rnd, span: (x, y) => x + (y - x) * rnd() }; }
export { KINDS };

export function* yard(world, heightAt) { const { mason, solids } = shrines(world, heightAt); return yield* geometry(mason, solids); }
