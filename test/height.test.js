import { test } from 'node:test';
import assert from 'node:assert/strict';
import './_browser-paths.js';
import * as THREE from '../public/vendor/three.module.min.js';
import { WORLD } from '../shared/rules.js';
import { buildWorld } from '../shared/world.js';
import { createRelief, exactHeight, flatFeatures, subdivide, reliefHit, valueNoise, rawRelief, pathWeight, PATH_HALF, APRON, RAMP } from '../public/scene3d/height.js';
import { reliefGround, lift, GROUND_EDGE } from '../public/scene3d/relief.js';
import { normalizeEffects } from '../public/scene3d/effects-config.js';
const { groundHit } = await import('../public/scene3d/geom.js'); // geom.js 用 ../shared/：_browser-paths.js 的对应要先装好

const relief = createRelief(WORLD, { on: true, height: 0.6 });
const bboxOf = (poly) => ({ x0: Math.min(...poly.map((p) => p[0])), x1: Math.max(...poly.map((p) => p[0])), z0: Math.min(...poly.map((p) => p[1])), z1: Math.max(...poly.map((p) => p[1])) });

test('地势起伏（#73）：建筑、殿、讲堂、说法场、山门、物件周围和地图边缘是平的', () => {
  const near = []; // 每个压平处：中心、四角外 APRON 米内
  for (const poly of [...Object.values(WORLD.blocks), ...Object.values(WORLD.regions).map((r) => r.poly)]) {
    const b = bboxOf(poly);
    near.push([(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2], ...poly); // 中心和每个角（不是外框的角：塔是八角形）
    const [[ax, az], [bx, bz]] = poly, l = Math.hypot(bx - ax, bz - az) || 1; // 第一条边往外 APRON 的六成
    near.push([(ax + bx) / 2 + (bz - az) / l * APRON * 0.6, (az + bz) / 2 - (bx - ax) / l * APRON * 0.6], [(ax + bx) / 2 - (bz - az) / l * APRON * 0.6, (az + bz) / 2 + (bx - ax) / l * APRON * 0.6]);
  }
  for (const k of ['hall', 'assembly']) { const z = WORLD.zones[k]; near.push([(z.x0 + z.x1) / 2, (z.z0 + z.z1) / 2], [z.x0, z.z0], [z.x1, z.z1]); }
  near.push([WORLD.spawn.x, WORLD.spawn.z]);
  for (const o of Object.values(WORLD.objects)) near.push([o.x, o.z], [o.x + o.reach, o.z]);
  const w = bboxOf(WORLD.walk);
  near.push([w.x0, 0], [w.x1, 10], [0, w.z1], [w.x0 + 0.5, w.z1 - 0.5]);
  for (const [x, z] of near) {
    assert.equal(exactHeight(x, z, WORLD, 0.6), 0, `(${x}, ${z})`);
    assert.ok(Math.abs(relief.at(x, z)) < 0.02, `格子内插 (${x}, ${z})：${relief.at(x, z)}`);
  }
  // 门口（殿、讲堂的门）也是平的：门在区域的边上，离区域 0 米
  for (const r of Object.values(WORLD.regions)) assert.equal(exactHeight(r.door.x, r.door.z, WORLD, 0.6), 0);
});

test('地势起伏：开阔的地方真的有高低，幅度和坡度在范围内；格子内插和原式对得上', () => {
  const w = bboxOf(WORLD.walk);
  let max = 0, slope = 0, err = 0, n = 0, rough = 0;
  for (let x = w.x0; x <= w.x1; x += 0.7) for (let z = w.z0; z <= w.z1; z += 0.7) {
    const h = relief.at(x, z); max = Math.max(max, Math.abs(h)); n++;
    const e = Math.abs(h - exactHeight(x, z, WORLD, 0.6)); err = Math.max(err, e); if (e >= 0.03) rough++;
    slope = Math.max(slope, Math.abs(relief.at(x + 0.5, z) - relief.at(x - 0.5, z)), Math.abs(relief.at(x, z + 0.5) - relief.at(x, z - 0.5)));
  }
  assert.ok(max > 0.15, `最大高低 ${max.toFixed(3)} m：不是一张平面`);
  assert.ok(max <= 0.6 * 1.25 + 1e-9, `最大高低 ${max.toFixed(3)} m：不超过幅度 × 1.25`);
  assert.ok(slope < 0.2, `坡度最多 ${(slope * 100).toFixed(1)}%（每米）：缓坡`);
  // 林荫树之间的折线上内插差一点（temple-front#143 最大 4.4 公分）；地面和人都照同一张格子，不会浮空或陷进去
  assert.ok(err < 0.05 && rough / n < 0.001, `格子内插误差最多 ${(err * 100).toFixed(1)} 公分，超过 3 公分的 ${rough} / ${n} 点`);
  assert.ok(relief.max > 0.15 && relief.max <= 0.75);
  // 幅度照比例；关掉或幅度 0 就是平地
  const twice = createRelief(WORLD, { on: true, height: 1.2 });
  for (const [x, z] of [[-12, 20], [14, 8], [-30, 60]]) assert.ok(Math.abs(twice.at(x, z) - 2 * relief.at(x, z)) < 1e-5);
  for (const flat of [createRelief(WORLD, { on: false, height: 0.6 }), createRelief(WORLD, { on: true, height: 0 })]) {
    assert.equal(flat.on, false); assert.equal(flat.at(-12, 20), 0);
  }
  assert.notEqual(createRelief(WORLD, { height: 0.6 }).key, twice.key, '缓存键带幅度和版本（#133）');
  assert.ok(Math.abs(valueNoise(0.3, 0.7, 1)) <= 1 && valueNoise(0.3, 0.7, 1) === valueNoise(0.3, 0.7, 1), '确定的');
});

test('地势起伏：石板路上没有局部起伏，只跟着大范围的缓坡走', () => {
  const north = WORLD.regions.hall.door.z;
  for (let z = north + 3; z < 40; z += 0.5) {
    for (const x of [0, -0.8, 0.8, PATH_HALF]) assert.equal(pathWeight(x, z, north), 0, `石板上 (${x}, ${z})`);
    assert.equal(pathWeight(PATH_HALF + 4, z, north), 1, '离路 4 米以外照常有局部起伏');
    // 一块 1 米长的石板两端的高低差只是缓坡（公分级），不是坑洼
    const a = relief.at(0.8, z), b = relief.at(0.8, z + 1); assert.ok(Math.abs(a - b) < 0.06, `石板 z = ${z}：${(a - b).toFixed(3)}`);
  }
  // 路上 = 只有大范围的那一项：局部起伏的种子换掉，路上的高度不变、路外的变
  const f = flatFeatures(WORLD);
  const z = 10, x = 0.5, m = exactHeight(x, z, WORLD, 0.6, f, north) / (0.6 * rawRelief(x, z).big);
  assert.ok(m >= 0 && m <= 1 + 1e-9, `路上的高度 = 压平权重 × 幅度 × 大范围（权重 ${m}）`);
});

test('地势起伏：换院落数（courts）的地图照样平顺、边缘是平的', () => {
  for (const courts of [1, 3]) {
    const W = buildWorld({ courts }), r = createRelief(W, { height: 0.6 }), b = bboxOf(W.walk);
    assert.equal(r.at(b.x0, (b.z0 + b.z1) / 2), 0);
    for (const poly of Object.values(W.blocks)) { const q = bboxOf(poly); assert.ok(Math.abs(r.at((q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2)) < 0.02); }
  }
});

test('地面切细：每条边不超过上限、面积不变、相邻三角形切出来的点一样（没有裂缝）', () => {
  // 一个 9 × 7 的长方形，两个三角形共用对角线
  const tri = new Float32Array([0, 0, 0, 9, 0, 0, 9, 0, 7, 0, 0, 0, 9, 0, 7, 0, 0, 7]);
  const out = subdivide(tri, 1.5);
  let area = 0, maxE = 0;
  const edges = new Map(), key = (x, z) => `${x.toFixed(4)},${z.toFixed(4)}`;
  for (let i = 0; i < out.length; i += 9) {
    const p = [[out[i], out[i + 2]], [out[i + 3], out[i + 5]], [out[i + 6], out[i + 8]]];
    area += Math.abs((p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1])) / 2;
    for (let k = 0; k < 3; k++) {
      const a = p[k], b = p[(k + 1) % 3]; maxE = Math.max(maxE, Math.hypot(a[0] - b[0], a[1] - b[1]));
      const e = [key(...a), key(...b)].sort().join('|'); edges.set(e, (edges.get(e) || 0) + 1);
    }
  }
  assert.ok(maxE <= 1.5 + 1e-6, `最长边 ${maxE}`);
  assert.ok(Math.abs(area - 63) < 1e-3, `面积 ${area}`);
  // 没有裂缝：每条内部的边正好两个三角形共用；只用一次的边都在外框上
  for (const [e, n] of edges) {
    assert.ok(n <= 2, e);
    if (n === 1) { const [[x1, z1], [x2, z2]] = e.split('|').map((s) => s.split(',').map(Number)); assert.ok((x1 === x2 && (x1 === 0 || x1 === 9)) || (z1 === z2 && (z1 === 0 || z1 === 7)), `只用一次的边 ${e} 不在外框上（裂缝）`); }
  }
});

test('地面和石板路照同一个高度抬高；点地面走路照起伏的地面算', () => {
  const shape = new THREE.Shape(WORLD.walk.map(([x, z]) => new THREE.Vector2(x, -z)));
  const flat = new THREE.ShapeGeometry(shape); flat.rotateX(-Math.PI / 2);
  assert.equal(reliefGround(flat, createRelief(WORLD, { on: false })), flat, '关掉：原来的平面');
  const g = reliefGround(flat, relief), p = g.attributes.position, nrm = g.attributes.normal;
  assert.ok(p.count / 3 > 1000 && p.count / 3 < 60000, `${p.count / 3} 个三角形`);
  for (let i = 0; i < p.count; i += 97) {
    assert.ok(Math.abs(p.getY(i) - relief.at(p.getX(i), p.getZ(i))) < 1e-6);
    assert.ok(nrm.getY(i) > 0.97, '法线朝上（缓坡）');
  }
  const slab = new THREE.BoxGeometry(1.5, 0.02, 1); slab.translate(10, 0.011, 12);
  const y0 = Array.from(slab.attributes.position.array).filter((_, i) => i % 3 === 1);
  lift(slab, relief.at);
  const sp = slab.attributes.position;
  for (let i = 0; i < sp.count; i++) assert.ok(Math.abs(sp.getY(i) - (y0[i] + relief.at(sp.getX(i), sp.getZ(i)))) < 1e-6, '石板的每个顶点抬高它那里的地面高度');
  // 点地面：光线和起伏的地面相交的那一点，高度对得上（误差 < 1 公分）；没有起伏就和 y = 0 一样
  const o = { x: 6, y: 9, z: 30 };
  for (const d of [{ x: 0.3, y: -1, z: -0.4 }, { x: -0.5, y: -0.6, z: 0.2 }]) {
    const l = Math.hypot(d.x, d.y, d.z), u = { x: d.x / l, y: d.y / l, z: d.z / l };
    const h = groundHit(o, u, relief.at), t = (relief.at(h.x, h.z) - o.y) / u.y;
    assert.ok(Math.hypot(o.x + u.x * t - h.x, o.z + u.z * t - h.z) < 0.01, '交点在地面上');
    assert.deepEqual(groundHit(o, u, null), reliefHit(o, u, () => 0, 0));
  }
  assert.equal(groundHit(o, { x: 0, y: 1, z: 0 }, relief.at), null, '朝上的光线碰不到地面');
});

test('点地面：低视角、起伏 2 米也交在第一个交点上（#219：原来俯角 0.12 时偏 8 米）', () => {
  const r2 = createRelief(WORLD, { on: true, height: 2 }), b = bboxOf(WORLD.walk);
  // 对照：沿光线每 1 公分走一步，第一个"光线在地面以下"的地方再对半找
  const truth = (o, d) => {
    const f = (t) => o.y + d.y * t - r2.at(o.x + d.x * t, o.z + d.z * t);
    let a = 0; while (f(a + 0.01) > 0) { a += 0.01; if (a > 500) return null; }
    let c = a + 0.01; for (let i = 0; i < 40; i++) { const m = (a + c) / 2; if (f(m) > 0) a = m; else c = m; }
    return { x: o.x + d.x * c, z: o.z + d.z * c };
  };
  // #219 的例子
  const o0 = { x: 25, y: 1.6, z: -24 }, d0 = { x: -Math.cos(0.12), y: -Math.sin(0.12), z: 0 };
  const h0 = groundHit(o0, d0, r2.at, r2.max, r2.box), t0 = truth(o0, d0); // 对照约 x = 19.77，原来是 11.74
  assert.ok(Math.hypot(h0.x - t0.x, h0.z - t0.z) < 0.05, `#219 的例子：差 ${Math.hypot(h0.x - t0.x, h0.z - t0.z).toFixed(2)} 米`);
  // 地图里规则取样：四个方向、俯角 0.12 / 0.3，镜头在当地地面上 1.6 米。
  // 交点要在地面上，交点之前光线不能钻到地面下超过 1 公分（擦过小土包几毫秒的切点不算交到，那是点不到的）
  let n = 0, deep = 0, off = 0;
  for (let x = b.x0 + 5; x < b.x1 - 5; x += 7) for (let z = b.z0 + 5; z < b.z1 - 5; z += 7) for (const yaw of [0, 1.57, 3.14, 4.71]) for (const pitch of [0.12, 0.3]) {
    const o = { x, y: r2.at(x, z) + 1.6, z }, d = { x: Math.cos(yaw) * Math.cos(pitch), y: -Math.sin(pitch), z: Math.sin(yaw) * Math.cos(pitch) };
    const h = groundHit(o, d, r2.at, r2.max, r2.box); if (!h) continue;
    const th = Math.abs(d.x) > Math.abs(d.z) ? (h.x - o.x) / d.x : (h.z - o.z) / d.z;
    off = Math.max(off, Math.abs(o.y + d.y * th - r2.at(h.x, h.z)));
    for (let t = 0; t < th - 0.01; t += 0.02) deep = Math.max(deep, r2.at(o.x + d.x * t, o.z + d.z * t) - (o.y + d.y * t));
    n++;
  }
  assert.ok(n > 1000, `取样 ${n} 条`);
  assert.ok(off < 0.001, `交点离地面 ${(off * 100).toFixed(2)} 公分`);
  assert.ok(deep < 0.01, `交点之前光线钻到地面下 ${(deep * 100).toFixed(2)} 公分`);
});

test('点地面：几乎水平的光线不会走几百万步（#259 Codex）；有起伏的范围外面照平的地面算', () => {
  const r2 = createRelief(WORLD, { on: true, height: 2 });
  let calls = 0; const at = (x, z) => { calls++; return r2.at(x, z); };
  const o = { x: 0, y: 2.28, z: 70 }, l = Math.hypot(1.01e-6, 1), d = { x: 0, y: -1.01e-6 / l, z: -1 / l };
  const t = performance.now(), h = groundHit(o, d, at, r2.max, r2.box);
  assert.ok(calls < 2000, `heightAt 叫了 ${calls} 次`); assert.ok(performance.now() - t < 20);
  const tp = -o.y / d.y; // 出了有起伏的地方，交在平的地面上
  assert.ok(Math.abs(h.z - (o.z + d.z * tp)) < 1 && Math.abs(h.x) < 1e-6);
  // 从外面往里看：先碰到外面平的地面就停在那里；没碰到就照样交在里面的起伏上
  const out = { x: 0, y: 1, z: 200 }, down = { x: 0, y: -1 / Math.hypot(1, 50), z: -50 / Math.hypot(1, 50) };
  const g = groundHit(out, down, r2.at, r2.max, r2.box); assert.ok(Math.abs(g.z - (200 - 50)) < 1e-6, '进 box 之前就碰到平的地面');
  const hi = { x: 3, y: 30, z: 120 }, dd = { x: 0, y: -0.5, z: -1 }, n = Math.hypot(0.5, 1), u = { x: 0, y: dd.y / n, z: dd.z / n };
  const k = groundHit(hi, u, r2.at, r2.max, r2.box), tt = (k.z - hi.z) / u.z;
  assert.ok(Math.abs(hi.y + u.y * tt - r2.at(k.x, k.z)) < 0.001, '从外面进来，交在起伏的地面上');
});

test('前台设定：地势起伏可以开关、调幅度（0–2 米），默认开、0.6 米', () => {
  const d = normalizeEffects(null);
  assert.deepEqual(d.relief, { on: true, height: 0.6 });
  assert.deepEqual(normalizeEffects({ relief: { on: false, height: 9 } }).relief, { on: false, height: 2 });
  assert.ok(RAMP > APRON);
});
