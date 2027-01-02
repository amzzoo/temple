// 兜率天的画面：和共享地图对得上，能走的地方没有东西挡着，地面和 elevation 一样高，数目照经文，手机跑得动。
// 整个场景真的建一遍（不用浏览器、不用显卡），直接量三角形。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './_browser-paths.js';
import { buildTushita, elevation, PALACE, WALL, wallRing, TOWER, THRONE, MANI, TREES, FLY_BOUNDS, FAR_FROM, DEVA } from '../shared/tushita.js';
import { walkable } from '../shared/room.js';

const T = await import('../public/vendor/three.module.min.js');
globalThis.fetch = async () => { throw new Error('兜率天没有要下载的模型'); };
const { buildScene } = await import('../public/scene3d/tushita-scene.js');
const PALACE49 = await import('../public/scene3d/tushita-palace-hero.js'), { tierRows, PEARL_Y, PEARL_R } = await import('../public/scene3d/tushita-forms.js');
const scene = new T.Scene(), built = await buildScene({ scene, renderer: null, lowPower: false }), w = buildTushita();
const AIRY = ['sky', 'clouds', 'glows', 'petals', 'incense', 'dragons', 'far-palaces'], solid = [], named = (n) => solid.filter((o) => o.name === n);
built.root.updateMatrixWorld(true); built.root.traverse((o) => { if (o.isMesh && !AIRY.includes(o.name)) solid.push(o); });

const clear = (x, z) => [[.15, .15], [-.15, .15], [.15, -.15], [-.15, -.15]].every(([a, b]) => walkable(x + a, z + b, w)); // 贴着边 15 厘米以内不算
function triangles(o, each) {
  const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count, m = new T.Matrix4(), v = [0, 1, 2].map(() => new T.Vector3()), box = new T.Box3(), base = new T.Box3().setFromBufferAttribute(p);
  for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
    if (o.isInstancedMesh) o.getMatrixAt(k, m); else m.identity(); m.premultiply(o.matrixWorld);
    if (box.copy(base).applyMatrix4(m).min.y > 22.5) continue; // 比最高的坡上的人还高
    for (let i = 0; i < n; i += 3) { for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(p, ix ? ix.getX(i + j) : i + j).applyMatrix4(m); each(...v); }
  }
}

test('能走的地方，膝盖到头顶之间没有东西挡着（垣、门、柱、树、水、花都算）', () => {
  const bad = new Map(), p = new T.Vector3();
  for (const o of solid) if (o.name !== 'ground') triangles(o, (a, b, c) => {
    const lo = Math.min(a.y, b.y, c.y); if (lo > 20.2) return;
    const x = (a.x + b.x + c.x) / 3, z = (a.z + b.z + c.z) / 3, big = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)); if (lo > elevation(x, z) + 2 + big * .4) return;
    const n = Math.min(80, Math.ceil(big / .3));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
      p.set(0, 0, 0).addScaledVector(a, i / n).addScaledVector(b, j / n).addScaledVector(c, (n - i - j) / n);
      const h = p.y - elevation(p.x, p.z); if (h < .5 || h > 1.95 || !walkable(p.x, p.z, w) || !clear(p.x, p.z)) continue;
      if (!bad.has(o.name)) bad.set(o.name, [p.x, h, p.z].map((v) => v.toFixed(2)).join());
    }
  });
  assert.deepEqual([...bad], []);
});

test('共享地图里挡路的每一样，画面上同一个地方都有东西', () => {
  const hit = new Set(), blocks = Object.entries(w.blocks).map(([k, poly]) => { const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]); return [k, Math.min(...xs) - .4, Math.max(...xs) + .4, Math.min(...zs) - .4, Math.max(...zs) + .4]; });
  for (const o of solid) if (o.name !== 'ground') triangles(o, (...vs) => { for (const v of vs) for (const [k, x0, x1, z0, z1] of blocks) if (!hit.has(k) && v.x > x0 && v.x < x1 && v.z > z0 && v.z < z1 && v.y - elevation(v.x, v.z) < 2) hit.add(k); });
  assert.deepEqual(blocks.map((b) => b[0]).filter((k) => !hit.has(k)), []);
});

test('飞不过去的高物（flySolid）包住了画面上的建筑：人飞得到的高度里，没有一处建筑在外面', () => {
  const soft = ['ground', 'trees', 'trees-far', 'wall-trees', 'risers', 'falls'], v = new T.Vector3(), m = new T.Matrix4(), bad = new Map();
  for (const o of solid) if (!soft.includes(o.name)) for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
    if (o.isInstancedMesh) o.getMatrixAt(k, m); else m.identity(); m.premultiply(o.matrixWorld); const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i += 3) { v.fromBufferAttribute(p, i).applyMatrix4(m); const h = v.y - elevation(v.x, v.z); if (h < 17 || h > 40) continue;
      if (!w.flySolid.some((s) => { const d = Math.hypot(v.x - s.x, v.z - s.z); return d < s.r + 1.2 && d > (s.r0 ?? 0) - 1.2 && h > (s.low ?? 0) - 1.8 && h < s.high; }) && !bad.has(o.name)) bad.set(o.name, [v.x, h, v.z].map((q) => q.toFixed(1)).join()); }
  }
  assert.deepEqual([...bad], []);
});

test('地面没有破洞，和 elevation 差不到 13 厘米', () => {
  const ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0), floor = named('ground')[0]; let worst = 0, at = '';
  for (let x = -232; x < 235; x += 11.3) for (let z = -240; z < 247; z += 9.1) if (walkable(x, z, w)) {
    const y = elevation(x, z); ray.set(new T.Vector3(x, y + 1.5, z), down); const hit = ray.intersectObject(floor)[0]; assert.ok(hit, `${x},${z}`); const d = Math.abs(hit.point.y - y); if (d > worst) { worst = d; at = `${x.toFixed(1)},${z.toFixed(1)}`; }
  }
  assert.ok(worst < .13, `${worst} ${at}`);
});

test('照经文：七重垣各有七宝、高 25.7 米；四十九重；八色；四门四花四柱；座高 10.3 米；远处的宝宫飞不到', () => {
  const box = new T.Box3().setFromObject(named('walls')[0]); assert.ok(Math.abs(box.max.y - elevation(PALACE.x + wallRing(6).r0 + 3, PALACE.z) + .4 - WALL.height) < 1.6);
  const n = (k) => named(k)[0].count; assert.equal(n('gates'), 7); assert.equal(new Set(PALACE49.bays(T).map((b) => b.tier)).size, 49); assert.ok(named('tushita-palace-hero-far')[0].geometry.instanceCount > 500); assert.equal(tierRows().length, 49); assert.equal(n('gate-flowers'), 4); assert.equal(n('pillars'), 4); assert.equal(n('tower-gates'), 4);
  assert.equal(new Set(Array.from({ length: 512 }, (_, i) => named('curb-beads')[0].instanceColor.array.slice(i * 3, i * 3 + 3).join()).filter((s) => s)).size, 8);
  assert.ok(tierRows()[0].y > 25); // 浮在空中
  const seat = new T.Box3().setFromObject(named('throne')[0]); assert.ok(seat.max.y > DEVA && seat.max.y < DEVA + 5); assert.ok(new T.Box3().setFromObject(named('lion-seat')[0]).max.y > MANI.y + 14); assert.ok(THRONE.tent < 40);
  const far = built.root.getObjectByName('far-palaces'), m = new T.Matrix4(); for (let i = 0; i < far.count; i++) { far.getMatrixAt(i, m); const [x, z] = [m.elements[12], m.elements[14]]; assert.ok(Math.hypot(x, z) > FAR_FROM); assert.ok(x < FLY_BOUNDS.x0 || x > FLY_BOUNDS.x1 || z < FLY_BOUNDS.z0 || z > FLY_BOUNDS.z1); }
});

test('额珠可用球面光路，托座、莲瓣和顶珠都在采样范围外', () => {
  const ends = named('tower-ends')[0], p = ends.geometry.attributes.position;
  let count = 0;
  for (let i = 0; i < p.count; i++) {
    const d = Math.hypot(p.getX(i), p.getY(i) - PEARL_Y, p.getZ(i));
    if (d < PEARL_R + .1) {
      assert.ok(Math.abs(d - PEARL_R) < .001, '珠面应贴合折射用球体');
      count++;
    } else assert.ok(d > PEARL_R + .4, '与托座要留出余量');
  }
  assert.ok(count > 500);
  assert.equal(ends.position.x, TOWER.x);
  assert.equal(ends.position.z, TOWER.z);
  assert.ok(!named('curb-beads')[0].material.fragmentShader.includes('throughOrb'));
});

test('跑得动：站在各处，连镜头外的都算进去，绘制次数和三角面都在上限以内；远处换成粗的、一座都不少；离开时放干净', async () => {
  // 场景以外还要画的：进出口的光约 5,000 面、自己 1,818 面，一起算在上限里。[-84, 98] 是垣中间，最多的一处（门楼、龛、宝宫都是细的）
  const REST = 5000 + 1818;
  for (const [lowPower, most] of [[false, 320000], [true, 200000]]) {
    const scene = new T.Scene(), t = performance.now(), b = await buildScene({ scene, renderer: null, lowPower }), ms = performance.now() - t, seen = [];
    for (const [x, z] of [[0, 231], [4, 90], [-52, 134], [-112, 74], [30, -20], [126, 12], [30, -60], [-84, 98], [-90, 92], [38, -120], [90, 128]]) {
      let draws = 0, tris = 0; b.update(1000, new T.Vector3(x, 18, z)); const n = (k) => { const o = b.root.getObjectByName(k); return o?.visible ? o.count ?? 1 : 0; };
      b.root.traverse((o) => { if (!o.isMesh || !o.visible) return; draws++; const g = o.geometry; tris += (g.index?.count ?? g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry ? g.instanceCount : 1); });
      assert.ok(draws <= 60, String(draws)); assert.ok(tris + REST <= most, `${x},${z}：${tris}`); seen.push(Math.round(tris));
      assert.equal(n('gates') + n('gates-far'), 7); assert.equal(n('trees') + n('trees-far'), TREES.length); assert.equal(n('palace') + n('palace-far'), 1); assert.equal(n('mani-hall') + n('mani-far'), 1);
      const both = (k) => n(k) + n(k + '-far'); for (const [k, m] of [['tower-lotus', 6], ['tower-gates', 4], ['gate-flowers', 4], ['strings', 4]]) assert.equal(both(k), m, k); if (!lowPower) assert.deepEqual([both('kiosks'), both('lilies'), both('bells')], [108, 50, 108]);
    }
    for (const k of ['trees', 'trees-far']) { const o = b.root.getObjectByName(k), c = o.instanceColor.array; for (let i = 0; i < c.length; i += 3) assert.ok(Math.max(c[i], c[i + 1], c[i + 2]) > .15, `${k} 第 ${i / 3} 棵的树冠是黑的`); } // 七种宝都有颜色：颜色写错成黑的，面数看不出来
    console.log(`${lowPower ? '手机' : '一般'}：各处 ${seen.join('、')} 面，建场景 ${Math.round(ms)} 毫秒，没有模型下载`);
    b.update(1000);
    const all = new Set(), freed = new Set(); b.root.traverse((o) => { for (const r of [o.geometry, o.material]) if (r) { all.add(r); r.addEventListener('dispose', () => freed.add(r)); } });
    b.dispose(); assert.equal(scene.children.length, 0); assert.equal(freed.size, all.size);
  }
});
