// 维摩诘宅的画面：面数、绘制次数；能走的地方没有东西挡着；室外永远是小房；三万二千座一张不少；天女的花落在哪里
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './_browser-paths.js';
import { FIGURES, FLOOR, buildVimalakirti, elevation } from '../shared/vimalakirti.js';
import { walkable } from '../shared/room.js';

const T = await import('../public/vendor/three.module.min.js');
const { buildScene } = await import('../public/scene3d/vimalakirti-scene.js'), { TIME } = await import('../public/scene3d/vimalakirti-grow.js'), w = buildVimalakirti(), make = (lowPower) => buildScene({ scene: new T.Scene(), lowPower }), full = await make(false), phone = await make(true), here = { x: 3, y: 1, z: 0 };
const copies = (o) => (o.isInstancedMesh ? o.count : o.geometry.isInstancedBufferGeometry ? o.geometry.instanceCount : 1), size = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
const count = (b) => { let faces = 0, draws = 0; b.root.traverseVisible((o) => { if (!o.isMesh || !copies(o) || !o.geometry.attributes.position) return; draws++; faces += size(o.geometry) * copies(o); }); return { faces, draws }; };

test('没有人的时候：一般 ≤ 22 万面、手机 ≤ 15 万 5 千面（人和影子另占，合起来 ≤ 30 万、18 万）', () => {
  for (const [name, b, most] of [['一般', full, 2.2e5], ['手机', phone, 1.55e5]]) for (const [t, inside, where] of [[0, false, '室外'], [0, true, '小室'], [15, true, '飞座'], [60, true, '变大后']]) { b.show(t, { inside, focus: here }); const c = count(b); console.log(name, where, Math.round(c.faces), '面', c.draws, '次'); assert.ok(c.faces <= most && c.draws <= 20, `${name}${where}`); }
});
test('座一张不少：中间一档加远处的卡正好三万二千，近处用细的那几座在中间一档里跳过', () => {
  for (const b of [full, phone]) { b.show(60, { inside: true, focus: here }); const [near, mid, far] = ['throne', 'throne-mid', 'throne-far'].map((n) => b.root.getObjectByName(n)); assert.equal(copies(mid) + copies(far), 32000); assert.equal(mid.geometry.attributes.skip.array.reduce((a, v) => a + v, 0), near.count); }
});
test('能走的地方，膝盖到头顶之间没有东西挡着（变大以后）', () => {
  full.show(60, { inside: true, focus: here }); const bad = new Map(), m = new T.Matrix4(), v = [0, 1, 2].map(() => new T.Vector3()), p = new T.Vector3(); full.root.updateMatrixWorld(true);
  for (const name of ['bed', 'west-wall', 'throne']) { const o = full.root.getObjectByName(name), a = o.geometry.attributes.position, ix = o.geometry.index;
    for (let k = 0; k < copies(o); k++) { if (o.isInstancedMesh) o.getMatrixAt(k, m); else m.identity(); for (let i = 0; i < size(o.geometry) * 3; i += 3) { for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(a, ix ? ix.getX(i + j) : i + j).applyMatrix4(m); const N = Math.min(40, Math.ceil(Math.max(v[0].distanceTo(v[1]), v[1].distanceTo(v[2]), v[2].distanceTo(v[0])) / .3)); for (let c = 0; c <= N; c++) for (let d = 0; d <= N - c; d++) { p.set(0, 0, 0).addScaledVector(v[0], c / N).addScaledVector(v[1], d / N).addScaledVector(v[2], (N - c - d) / N); const h = p.y - elevation(p.x, p.z); if (h > .5 && h < 1.95 && walkable(p.x, p.z, w) && !bad.has(name)) bad.set(name, p.toArray().map((q) => q.toFixed(2)).join()); } } } }
  assert.deepEqual([...bad], []);
});
test('走到床前变大，镜头出了门就还原；设了「减少动态效果」的直接到变大以后', async () => {
  const cam = (x) => ({ position: { x } }), far = (b) => b.root.getObjectByName('throne-far').visible, far_ = { x: 1, y: 1, z: 0 }; full.update(0, far_, cam(.5)); assert.ok(!far(full) && full.time === 0);
  full.update(1000, here, cam(1)); full.update(1000 + (TIME.last + 1) * 1000, here, cam(1)); assert.ok(far(full) && full.time > TIME.last); full.update(40000, { x: -4, y: 1, z: 0 }, cam(-9)); assert.ok(!far(full) && full.root.getObjectByName('shell').visible && full.time === 0);
  globalThis.matchMedia = () => ({ matches: true }); const calm = await make(true); delete globalThis.matchMedia; const seen = new Set(); for (let ms = 0; ms < 4000; ms += 16) { calm.update(ms, here, cam(1)); seen.add(calm.time > TIME.last ? '大' : calm.time === 0 ? '小' : '中间'); } assert.deepEqual([...seen], ['小', '大']);
});
test('花：到弟子的粘在衣上，到菩萨的都落到地上', async () => {
  const { rows } = await import('../public/scene3d/vimalakirti-petals.js'), stuck = FIGURES.disciples.map((p) => [p.x, FLOOR + 1, p.z, 0, 0, 1]), slide = FIGURES.bodhisattvas, r = rows(500, { stuck, slide }), kinds = [0, 0, 0];
  for (let i = 0; i < 500; i++) { const [x, y, z, k] = r.goal.slice(i * 4, i * 4 + 4); kinds[k]++; if (k === 2) assert.ok(FIGURES.disciples.some((p) => Math.hypot(p.x - x, p.z - z) < .05) && y > FLOOR + .5); if (k === 1) assert.ok(slide.some((p) => Math.hypot(p.x - x, p.z - z) < .01) && Math.abs(y - FLOOR) < 1e-5); } assert.deepEqual(kinds, [100, 200, 200]);
});
test('维摩诘的头：四个部分，下巴在 0，面数不过二万一千', async () => {
  const { readHead } = await import('../public/scene3d/vimalakirti-head.js'), b = readFileSync('public/models/figure-sage.bin'), h = readHead(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); assert.deepEqual(h.parts.map((p) => p.kind), ['skin', 'eye', 'cap', 'beard']); let faces = 0; for (const p of h.parts) { faces += p.index.length / 3; assert.ok(Math.max(...p.index) < p.position.length / 3 && p.position.every(Number.isFinite)); } assert.ok(faces < 21000);
});
test('座的远近两档：正面、斜侧面看过去，颜色差 ≤ 5%（照 vimalakirti-look.js 的 rich 算底色、金、凹处，在 Node 里画出来比）', async () => {
  const { carving, throne } = await import('../public/scene3d/vimalakirti-throne.js'), t = carving(true), S = t.image.width, D = t.image.data, mix = (a, b, k) => a + (b - a) * k, ss = (a, b, v) => { const q = Math.min(1, Math.max(0, (v - a) / (b - a))); return q * q * (3 - 2 * q); }, frac = (v) => v - Math.floor(v);
  const shot = (g, yaw) => {
    const W = 185, H = 330, z = new Float32Array(W * H).fill(-1e9), out = new Float32Array(W * H * 3), A = g.attributes, ix = g.index.array, c = Math.cos(yaw), s = Math.sin(yaw), P = A.position.array, sum = [0, 0, 0]; let seen = 0;
    const at = (v) => [(P[v * 3] * c + P[v * 3 + 2] * s) * 20 + W / 2, H - P[v * 3 + 1] * 25, P[v * 3 + 2] * c - P[v * 3] * s];
    for (let i = 0; i < ix.length; i += 3) { const T3 = [ix[i], ix[i + 1], ix[i + 2]], [a, b, d] = T3.map(at), area = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]); if (Math.abs(area) < 1e-7) continue;
      for (let y = Math.max(0, Math.ceil(Math.min(a[1], b[1], d[1]) - .5)); y < Math.min(H, Math.max(a[1], b[1], d[1]) + .5); y++) for (let x = Math.max(0, Math.ceil(Math.min(a[0], b[0], d[0]) - .5)); x < Math.min(W, Math.max(a[0], b[0], d[0]) + .5); x++) {
        const px = x + .5, py = y + .5, v = ((px - a[0]) * (d[1] - a[1]) - (py - a[1]) * (d[0] - a[0])) / area, w = ((b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0])) / area, u = 1 - v - w; if (u < 0 || v < 0 || w < 0) continue; const deep = a[2] * u + b[2] * v + d[2] * w, k = y * W + x; if (deep <= z[k]) continue; z[k] = deep;
        const get = (n, j) => { const q = A[n]; return q.getComponent(T3[0], j) * u + q.getComponent(T3[1], j) * v + q.getComponent(T3[2], j) * w; }, kind = Math.round(A.kind.getX(T3[0]) * 255), layer = Math.round(A.kind.getY(T3[0]) * 255), o = (layer * S * S + Math.floor(frac(get('carve', 1)) * S) * S + Math.floor(frac(get('carve', 0)) * S)) * 4, h = D[o + 2] / 255, m = D[o + 3] / 255, col = [0, 1, 2].map((j) => get('color', j) ** 2), au = [.95, .62, .20], g_ = ss(.35, .65, m); let r = col;
        if ([1, 7, 8, 9].includes(kind)) r = col.map((q, j) => au[j] * mix(1, q * 1.35, .45) * mix(.50, 1.12, h)); else if (kind === 2) r = col.map((q, j) => mix(q * 1.25, au[j], g_)); else if (kind === 4) r = col.map((q, j) => mix(q, au[j] * .8, g_ * .8)); else if (kind === 5) r = col.map((q) => q * 1.2); const dark = mix(.42, 1, get('kind', 2)); for (let j = 0; j < 3; j++) out[k * 3 + j] = r[j] * dark; } }
    for (let k = 0; k < W * H; k++) if (z[k] > -1e8) { seen++; for (let j = 0; j < 3; j++) sum[j] += out[k * 3 + j]; } return { color: sum.map((v) => v / seen), seen };
  };
  const fine = throne(2), mid = throne(1); for (const yaw of [0, .6]) { const a = shot(fine, yaw), b = shot(mid, yaw), srgb = (v) => 1.055 * v ** (1 / 2.4) - .055, off = a.color.map((v, j) => Math.abs(srgb(v) - srgb(b.color[j]))), cover = Math.abs(a.seen / b.seen - 1); console.log('色差', yaw, off.map((v) => (v * 100).toFixed(1) + '%').join(' '), '轮廓差', (cover * 100).toFixed(1) + '%', a.color.map((v) => v.toFixed(3)).join(), b.color.map((v) => v.toFixed(3)).join()); assert.ok(Math.max(...off) <= .05 && cover <= .05, String(yaw)); }
});
test('维摩诘的衣：两档都读得开，坐在脚上面，一整件（边只有领、两袖口、下摆和领带、腰带自己的边）', async () => {
  const { readRobe } = await import('../public/scene3d/vimalakirti-head.js'); for (const [n, most] of [['', 19000], ['low', 13000]]) { const b = readFileSync(`public/models/figure-sagerobe${n}.bin`), parts = readRobe(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); assert.deepEqual(parts.map((p) => p.kind), ['robe', 'skin']); let faces = 0; for (const p of parts) { faces += p.index.length / 3; assert.ok(Math.max(...p.index) < p.position.length / 3); for (let i = 1; i < p.position.length; i += 3) assert.ok(p.position[i] > .10 && p.position[i] < 1.25); } assert.ok(faces < most, String(faces)); }
});
test('两位菩萨变大身：从站的地方起、越来越大，坐定在前排两张不同的座前，6.3 米；挡住镜头的人淡出，两位主角不淡', async () => {
  const { GIANT, ascending, shade } = await import('../public/scene3d/vimalakirti-people.js'), { seats } = await import('../public/scene3d/vimalakirti-grow.js'), ends = [0, 1].map((n) => { const p = FIGURES.bodhisattvas[GIANT.who[n]], a = ascending(n, 0); assert.ok(a.S === 1 && Math.hypot(a.x - p.x, a.z - p.z) < 1e-6 && Math.abs(a.y - FLOOR) < 1e-6); let big = 0; for (let t = TIME.rise; t <= TIME.sit; t += .1) { const q = ascending(n, t); assert.ok(q.S >= big); big = q.S; } return ascending(n, TIME.sit + 1); });
  assert.notEqual(ends[0].seat, ends[1].seat); for (const e of ends) { assert.ok(Math.abs(e.S * 1.75 - 6.3) < 1e-6 && e.sit === 1 && Math.hypot(e.x - seats[e.seat * 7], e.z - seats[e.seat * 7 + 2]) < 4.5); }
  const eye = { x: 0, z: 0 }, me = { x: 3, z: 0 }; assert.equal(shade({ x: .4, z: 0 }, eye, me), 0); assert.ok(shade({ x: 2, z: .1 }, eye, me) < .2); assert.equal(shade({ x: 2, z: 1.5 }, eye, me), 1); assert.equal(shade({ x: 2, z: .1 }, eye, me, true), 1);
});
