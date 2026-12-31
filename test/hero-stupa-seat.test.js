// 夜摩天佛塔、龙宫师子座、兜率天七宝大师子座和宝帐、忉利天帝释御座和中柱的高精度件（#783）：和场景里现在那件对得上（轮廓、尺寸、原点），能走的地方没有多出东西，面数、绘制次数、下载不超过说好的。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import './_browser-paths.js';
import { buildYama, STUPA } from '../shared/yama.js';
import { buildNaga, THRONE } from '../shared/naga.js';
import { buildTushita, THRONE as LION } from '../shared/tushita.js';
import { buildTrayastrimsa, HALL } from '../shared/trayastrimsa.js';
import { walkable } from '../shared/room.js';

const T = await import('../public/vendor/three.module.min.js'), S3 = '../public/scene3d/';
const { stupa, pearls } = await import(S3 + 'yama-forms.js'), { throne, dress } = await import(S3 + 'naga-parts.js'), { unpack } = await import(S3 + 'landscape.js'), LIONS = await import(S3 + 'tushita-forms.js'), PALACE = await import(S3 + 'traya-palaces.js'), { createFinish } = await import(S3 + 'finish.js');
const read = (f) => readFileSync(new URL('../public/' + f, import.meta.url)), silk = () => { const b = read('models/sutra-silkLayers.bin'); return dress(unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)).get('silkLayers').geometry); };
const mesh = (g, m = new T.Matrix4()) => { const o = new T.Mesh(g); o.matrix.copy(m); o.matrixAutoUpdate = false; o.updateMatrixWorld(true); return o; }, box = (x, y, z, r) => mesh(new T.OctahedronGeometry(r, 1).translate(x, y, z));

const hollow = () => [mesh(new T.BoxGeometry(5.4 * 1.7, 1.22 * 1.7, 4.7 * 1.7).translate(0, 1.35 * 1.7, 0))]; // 座沿底下、座基上面凹进去的一圈：天缯从座沿垂进这里，不出座沿
// 现在场景里的那几件（yama-scene.js、naga-scene.js 摆的样子），移到原点
const PIECES = {
  stupa: { file: 'stupa', faces: 60000, spot: [STUPA.x, STUPA.z], world: buildYama(), was: (low) => [mesh(stupa()), ...pearls(low).map((p) => box(...p))], flat: [0, 1, 2] },
  throne: { file: 'throne', faces: 40000, spot: [THRONE.x, THRONE.z], world: buildNaga(), was: () => [mesh(throne(), new T.Matrix4().makeScale(1.7, 1.7, 1.7)), ...[0, 1, 2].map((i) => mesh(silk(), new T.Matrix4().makeTranslation(0, (1.98 + i * .19) * 1.7, .25).scale(new T.Vector3((1.2 - i * .1) * 1.7, 1.7, (1.75 - i * .14) * 1.7)))), ...hollow()], flat: [0, 1, 2] },
  // 束腰四角的金柱原来上下都悬空 20 厘米，高精度的顶天立地（那两块盒子）。罗网和铃在场景里是照世界的座标摆的；铃是一个一个的实例
  'tushita-seat': { file: 'tushita-seat', faces: 60000, spot: [LION.x, LION.z], world: buildTushita(), half: 15, high: 36, was: (low) => { const fin = createFinish({ renderer: null }), home = new T.Matrix4().makeTranslation(-LION.x, 0, -LION.z), bell = LIONS.bell(); return [mesh(LIONS.throne(fin)), mesh(new T.BoxGeometry(10.5, .24, 10.5).translate(0, 2.3, 0)), mesh(new T.BoxGeometry(10.4, .24, 10.4).translate(0, 6.5, 0)), mesh(LIONS.tentFrame(fin)), mesh(LIONS.tentNet(), home), ...LIONS.bells(low).map(([x, y, z, s]) => mesh(bell, home.clone().multiply(new T.Matrix4().makeTranslation(x, y, z)).scale(new T.Vector3(s, s, s))))]; }, flat: [0, 1, 2] },
  // 天衣从座垫垂到束腰前面：在仰莲的边底下，不出座沿
  'traya-seat': { file: 'traya-seat', faces: 40000, spot: [HALL.x, HALL.z], world: buildTrayastrimsa(), high: 32, was: () => [mesh(PALACE.throne(2)), mesh(new T.BoxGeometry(6.4, 1.3, 6.4).translate(0, 1.2, 0)), mesh(new T.BoxGeometry(2.9, .95, .6).translate(0, 2.4, 2.92))], flat: [0, 1, 2] },
};
const each = (list, fn) => { const v = [0, 1, 2].map(() => new T.Vector3()); for (const o of list) { const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count; for (let i = 0; i < n; i += 3) { v.forEach((q, j) => q.fromBufferAttribute(p, ix ? ix.getX(i + j) : i + j).applyMatrix4(o.matrixWorld)); fn(...v); } } };
const STEP = .02; let HALF, W, H; const frame = ({ half = 13, high = 20 }) => { HALF = half; W = half * 2 / STEP; H = (high + 1) / STEP; }; // 一格两厘米
function shadow(list, axis) { // 从 axis 方向看过去的剪影
  const on = new Uint8Array(W * (axis === 1 ? W : H)), hh = axis === 1 ? W : H, a = (v) => ((axis === 0 ? v.z : v.x) + HALF) / STEP, b = (v) => (axis === 1 ? v.z + HALF : v.y + 1) / STEP;
  each(list, (p, q, r) => {
    const X = [a(p), a(q), a(r)], Y = [b(p), b(q), b(r)], area = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]); for (let j = 0; j < 3; j++) { const k = (j + 1) % 3, m = Math.ceil(Math.max(Math.abs(X[k] - X[j]), Math.abs(Y[k] - Y[j]), 1)); for (let t = 0; t <= m; t++) on[Math.floor(Y[j] + (Y[k] - Y[j]) * t / m) * W + Math.floor(X[j] + (X[k] - X[j]) * t / m)] = 1; } // 边（薄的侧着看也有一条）
     if (Math.abs(area) < 1e-6) return;
    for (let y = Math.max(0, Math.floor(Math.min(...Y))); y <= Math.min(hh - 1, Math.max(...Y)); y++) for (let x = Math.max(0, Math.floor(Math.min(...X))); x <= Math.min(W - 1, Math.max(...X)); x++) { const u = ((x + .5 - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (y + .5 - Y[0])) / area, v = ((X[1] - X[0]) * (y + .5 - Y[0]) - (x + .5 - X[0]) * (Y[1] - Y[0])) / area; if (u >= 0 && v >= 0 && u + v <= 1) on[y * W + x] = 1; }
  });
  return on;
}
const grow = (on, r) => { const h = on.length / W; let a = on; for (let k = 0; k < r; k++) { const b = a.slice(); for (let y = 1; y < h - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (!a[i] && (a[i - 1] || a[i + 1] || a[i - W] || a[i + W])) b[i] = 1; } a = b; } return a; };

const fill = (on) => { const h = on.length / W, seen = new Uint8Array(on.length), todo = [0]; seen[0] = 1; while (todo.length) { const i = todo.pop(), x = i % W, y = (i - x) / W; for (const [q, ok] of [[i - 1, x > 0], [i + 1, x < W - 1], [i - W, y > 0], [i + W, y < h - 1]]) if (ok && !seen[q] && !on[q]) { seen[q] = 1; todo.push(q); } } return seen.map((v) => 1 - v); }; // 四面围住的小洞（花瓣和帐脚中间）填上不算伸出去

for (const [key, piece] of Object.entries(PIECES)) {
  const { buildHero, SPOT } = await import(`${S3}${piece.file}-hero.js`), { carve } = await import(`${S3}${piece.file}-carve.js`), built = [false, true].map((low) => buildHero(T, low, { made: carve(low, 32) })), count = (g) => g.children.reduce((n, o) => n + o.geometry.index.count / 3, 0);

  test(`${key}：面数、绘制次数、材质、下载`, () => {
    const [full, less] = built.map(count); assert.ok(full <= piece.faces && full > piece.faces * .8, `高精度 ${full} 面`); assert.ok(less < full * .4 && less > full * .22, `手机 ${less} 面`);
    for (const g of built) { assert.ok(g.children.length <= 6, `画 ${g.children.length} 次`); assert.ok(g.children.some((o) => 'PEEL' in o.material.defines) && g.children.some((o) => !('PEEL' in o.material.defines)), '只有会挡镜头的才打网点'); for (const o of g.children) for (const a of Object.values(o.geometry.attributes)) for (const v of a.array) if (!Number.isFinite(v)) assert.fail(o.name + ' 有坏数'); }
    const files = ['carve-kit.js', 'carve-material.js', `${piece.file}-carve.js`, `${piece.file}-hero.js`], size = files.reduce((n, f) => n + gzipSync(read('scene3d/' + f)).length, 0); assert.ok(size < 600 * 1024, `下载 ${size}`);
  });
  test(`${key}：轮廓和现在那件对得上，往外不超过 5 厘米`, () => { frame(piece);
    for (const [k, g] of built.entries()) { g.position.set(0, 0, 0); g.updateMatrixWorld(true); const was = piece.was(!!k);
      for (const axis of piece.flat) { const a = shadow(was, axis), b = shadow(g.children, axis), wide = fill(grow(a, 4)), near = grow(b, 9); let out = 0, gone = 0, all = 0; const where = []; for (let i = 0; i < a.length; i++) { all += a[i]; if (b[i] && !wide[i] && ++out) where.push([(i % W) * STEP - HALF, Math.floor(i / W) * STEP - (axis === 1 ? HALF : 1)].map((v) => v.toFixed(2)).join()); if (a[i] && !near[i]) gone++; } // 4 格 = 8 厘米的菱形，斜着正好 5.6
        assert.equal(out, 0, `${k ? '手机' : '高精度'} 从 ${'xyz'[axis]} 看，伸出去 ${out} 格：${where.filter((_, i) => i % Math.ceil(where.length / 14) === 0).join(' / ')}`); assert.ok(gone < all * .002, `从 ${'xyz'[axis]} 看，少了 ${gone} / ${all} 格`); }
      const [p, q] = [was, g.children].map((l) => { const r = new T.Box3(); each(l, (...v) => v.forEach((e) => r.expandByPoint(e))); return r; }); for (const e of 'xyz') { assert.ok(Math.abs(p.min[e] - q.min[e]) < .055 && Math.abs(p.max[e] - q.max[e]) < .055, `${e}：${p.min[e]}…${p.max[e]} → ${q.min[e]}…${q.max[e]}`); }
    }
  });
  test(`${key}：能走的地方没有多出东西`, () => {
    const [X, Z] = piece.spot, clear = (x, z) => [[.1, .1], [-.1, .1], [.1, -.1], [-.1, -.1]].every(([a, b]) => walkable(x + a, z + b, piece.world)), bad = [], dots = (list, fn) => each(list, (p, q, r) => { const n = Math.min(200, Math.ceil(Math.max(p.distanceTo(q), q.distanceTo(r), r.distanceTo(p)) / .08)); for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const a = i / n, b = j / n, c = 1 - a - b, y = p.y * a + q.y * b + r.y * c; if (y > .25 && y < 3.4) fn(p.x * a + q.x * b + r.x * c, y, p.z * a + q.z * b + r.z * c); } }), cell = (x, y, z) => ((Math.floor(x * 10) + 200) * 1000 + Math.floor(y * 10) + 200) * 1000 + Math.floor(z * 10) + 200;
    const had = new Set(); dots(piece.was(false), (x, y, z) => { for (const a of [-.1, 0, .1]) for (const b of [-.1, 0, .1]) for (const c of [-.1, 0, .1]) had.add(cell(x + a, y + b, z + c)); }); // 现在那件本来就伸出来的（龛里的圆宝）不算
    for (const g of built) dots(g.children, (x, y, z) => { if (!had.has(cell(x, y, z)) && clear(X + x, Z + z)) bad.push([x, y, z].map((v) => v.toFixed(2)).join()); });
    assert.deepEqual(bad.slice(0, 5), []);
  });
  test(`${key}：原点就是场景里摆的地方`, () => { assert.equal(SPOT.x, piece.spot[0]); assert.equal(SPOT.z, piece.spot[1]); assert.ok(Number.isFinite(SPOT.y)); });
}
