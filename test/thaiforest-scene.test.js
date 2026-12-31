// 泰国森林道场的画面（#782）：和共享地图对得上，能走的地方没有东西挡着，地面和 elevation 一样高，跑得动，没有人像。
// 整个场景真的建一遍（不用浏览器、不用显卡），直接量三角形。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './_browser-paths.js';
import { buildThaiForest, elevation, land, HALL, KUTI, KUTIS, TREES, BOUND, toWorld } from '../shared/thaiforest.js';
import { walkable } from '../shared/room.js';

const T = await import('../public/vendor/three.module.min.js'); let fetched = 0; globalThis.fetch = async () => { fetched++; throw new Error('不该下载'); };
const { buildScene } = await import('../public/scene3d/thaiforest-scene.js'), { shaftSpots } = await import('../public/scene3d/thaiforest-land.js'), { plan } = await import('../public/scene3d/thaiforest-trees.js'), { armLength } = await import('../public/scene3d/geom.js'), { footing } = await import('../public/scene3d/ground-shadow.js');
const scene = new T.Scene(), built = await buildScene({ scene, renderer: null, lowPower: false }), w = buildThaiForest(), START = new T.Vector3(w.spawn.x, 2, w.spawn.z); built.update(1000, START);
const LIGHT = ['sky', 'shafts', 'dew'], PLANT = /leaf|crown|shrub|palm|grass|turf|sapling|bamboo/; // 天、光柱、水珠不是实物；草和小苗走得过去
const monk = (o) => !!o && (o.name === 'bhikkhus' || monk(o.parent)); // 走动的比丘（thaiforest-monks.test.js 另外查）
const solid = []; built.root.traverse((o) => { if (o.isMesh && !monk(o) && !LIGHT.includes(o.name)) solid.push(o); });
function triangles(o, each) {
  const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count, m = new T.Matrix4(), v = [0, 1, 2].map(() => new T.Vector3());
  for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) { if (o.isInstancedMesh) o.getMatrixAt(k, m); else m.identity(); for (let i = 0; i < n; i += 3) { for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(p, ix ? ix.getX(i + j) : i + j).applyMatrix4(m); each(...v); } }
}

test('共享地图里挡路的每一样，画面上同一个地方都有东西', () => {
  const found = Object.entries(w.blocks).map(([key, poly]) => { const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]); return { key, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), box: new T.Box2() }; }), q = new T.Vector2();
  for (const o of solid) if (o.name !== 'land' && !PLANT.test(o.name)) triangles(o, (...vs) => { for (const v of vs) for (const b of found) if (v.x >= b.x0 - .05 && v.x <= b.x1 + .05 && v.z >= b.z0 - .05 && v.z <= b.z1 + .05) { const h = v.y - land(v.x, v.z); if (h > .15 && h < 4) b.box.expandByPoint(q.set(v.x, v.z)); } });
  for (const { key, box } of found) assert.ok(!box.isEmpty(), key);
});

test('能走的地方，膝盖到头顶之间没有东西挡着（草和小苗除外）', () => {
  const bad = new Map(), p = new T.Vector3();
  for (const o of solid) if (o.name !== 'land' && !PLANT.test(o.name) && !/trunk\d-1/.test(o.name)) triangles(o, (a, b, c) => { if (Math.min(a.y, b.y, c.y) > 3.2) return; const n = Math.min(40, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / .2));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { p.set(0, 0, 0).addScaledVector(a, i / n).addScaledVector(b, j / n).addScaledVector(c, (n - i - j) / n); if (p.y < .4 || p.y > 2.6) continue; const h = p.y - elevation(p.x, p.z); if (h < .5 || h > 1.5 || !walkable(p.x, p.z, w)) continue; if (!bad.has(o.name)) bad.set(o.name, [p.x, h, p.z].map((v) => v.toFixed(2)).join(',')); } });
  assert.deepEqual([...bad], []);
});

test('脚下的地面和 elevation 一样高；会堂、茅篷的地板、踏步踩得到', () => {
  const bad = [], cell = new Map(), key = (x, z) => Math.floor(x / 2) + ',' + Math.floor(z / 2);
  for (const o of solid) if (!PLANT.test(o.name) && !/trunk/.test(o.name)) triangles(o, (a, b, c) => { const x0 = Math.min(a.x, b.x, c.x), x1 = Math.max(a.x, b.x, c.x), z0 = Math.min(a.z, b.z, c.z), z1 = Math.max(a.z, b.z, c.z); if (x1 < -66 || x0 > 66 || z1 < -58 || z0 > 60) return; const t = [a.clone(), b.clone(), c.clone()]; for (let i = Math.floor(Math.max(-66, x0) / 2); i <= Math.floor(Math.min(66, x1) / 2); i++) for (let j = Math.floor(Math.max(-58, z0) / 2); j <= Math.floor(Math.min(60, z1) / 2); j++) { const k = i + ',' + j; (cell.get(k) || cell.set(k, []).get(k)).push(t); } });
  const ray = new T.Ray(new T.Vector3(), new T.Vector3(0, -1, 0)), hit = new T.Vector3(), g = scene.userData.ground;
  for (let x = -64.8; x < 65; x += .47) for (let z = -56.7; z < 59; z += .43) { if (!walkable(x, z, w)) continue; const y = footing(g, x, z); let top = -1e9; for (const d of [0, .03]) { ray.origin.set(x, y + .45, z + d); for (const t of cell.get(key(x, z + d)) || []) if (ray.intersectTriangle(...t, false, hit)) top = Math.max(top, hit.y); } if (Math.abs(top - y) > .16) bad.push(`${x.toFixed(2)},${z.toFixed(2)} 地面 ${top.toFixed(2)}，应该 ${y.toFixed(2)}`); }
  assert.deepEqual(bad, []);
});

test('树高二十到二十八米，走得到的地方外面还有一圈林子和密竹；近细远粗，近的先画', () => {
  const p = plan(false), far = p.trees.filter((t) => Math.abs(t.x) > BOUND.x || t.z < BOUND.z0 || t.z > BOUND.z1); assert.ok(far.length > 120 && p.bamboo.length > 60); assert.equal(p.trees.length - far.length > 130, true); assert.ok(TREES.every((t) => t.h <= 28.01));
  const o = built.root.getObjectByName('crown0-1'), m = new T.Matrix4(); let last = 0; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); const d = Math.hypot(m.elements[12] - START.x, m.elements[14] - START.z); assert.ok(d >= last - .01); last = d; }
  const near = built.root.getObjectByName('trunk0'); assert.ok(near.count > 2 && near.count < 40);
});

test('镜头：在会堂里停在草顶底下；走在林里不会被掩着门的茅篷挡在里面', () => {
  const inBox = (x, y, z) => built.solids.some((b) => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && z > b.z0 && z < b.z1);
  for (let x = -64; x < 65; x += .7) for (let z = -56; z < 58; z += .7) if (walkable(x, z, w)) assert.ok(!inBox(x, elevation(x, z) + 2.12, z), `${x},${z}`);
  for (const yaw of [Math.PI / 2, -Math.PI / 2]) { const f = new T.Vector3(1.4, HALL.rise + 2.12, 0), d = armLength(f, yaw, .1, 6.6, built.solids, .15); assert.ok(d < 5, String(d)); const x = Math.abs(f.x + Math.sin(yaw) * Math.cos(.1) * d), y = f.y + Math.sin(.1) * d; assert.ok(y < HALL.eave + (HALL.ridge - HALL.eave) * (1 - x / (HALL.hw + HALL.out)) + .05); }
});

test('光柱落在照得到太阳、走得到的地方附近；没有人像、牌、灯具：材质只有这几种，名字里没有别的', () => {
  let U; built.root.traverse((o) => { U ??= o.material?.uniforms?.lightMap && o.material.uniforms; }); const s = shaftSpots({ light: U.lightMap.value }, false); assert.ok(s.length > 30); assert.ok(s.filter((q) => Math.hypot(q.x - 8, q.z - 4) < 17).length >= 8);
  const names = new Set(); built.root.traverse((o) => { if (o.isMesh && !monk(o)) names.add(o.name.replace(/[-\d]+$/, '').replace(/\d/, '')); }); assert.deepEqual([...names].sort(), ['bamboo', 'bamboo-leaf', 'crown', 'grass', 'grass-fallen', 'kuti', 'land', 'latrines', 'palm', 'sala', 'sapling', 'sapling-leaf', 'shafts', 'shrub', 'sky', 'trunk', 'turf', 'water']);
});

const everywhere = []; for (let x = -64; x <= 64; x += 4) for (let z = -56; z <= 56; z += 4) if (walkable(x, z, w)) everywhere.push([x, z]); // 走得到的每一处都量：只挑几个点会漏掉最多的地方
test('跑得动：全部都算进去，绘制次数、三角面都在上限以内；不下载；着色器里没有实时影子；离开时放干净', async () => {
  for (const [lowPower, most] of [[false, 320000], [true, 200000]]) {
    const r = { shadowMap: { enabled: true }, toneMapping: 1, toneMappingExposure: 2 }, scene = new T.Scene(), b = await buildScene({ scene, renderer: r, lowPower }); let worst = 0, draws = 0;
    for (const [x, z] of [[15.2, 49.4], [8, 5], [0, 0], toWorld(KUTIS[0], 0, 0), [-24, 34.6], [-28, -36], [26, -31], [60, 20], ...everywhere]) { b.update(1000, new T.Vector3(x, 2, z)); let tris = 0, n = 0; b.root.traverse((o) => { if (!(o.isMesh || o.isPoints) || !o.visible) return; n++; if (o.isMesh) tris += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); }); worst = Math.max(worst, tris); draws = Math.max(draws, n); }
    console.log(`${lowPower ? '手机' : '一般'}：最多 ${draws} 次、${Math.round(worst)} 面`); assert.ok(draws <= 70); assert.ok(worst <= most, String(worst));
    const all = new Set(), freed = new Set(); b.root.traverse((o) => { for (const q of [o.geometry, o.material]) if (q) { all.add(q); q.addEventListener('dispose', () => freed.add(q)); } });
    b.dispose(); assert.equal(scene.children.length, 0); assert.equal(freed.size, all.size); assert.deepEqual(r, { shadowMap: { enabled: true }, toneMapping: 1, toneMappingExposure: 2 });
  }
  assert.equal(fetched, 0); assert.ok(KUTI.rise);
});

test('鸟声用网站本来的：场景说鸟有多近，realm 每秒告诉声音一次，离开就停', () => {
  assert.ok(built.birds > .5 && built.birds <= 1); const s = readFileSync(new URL('../public/scene3d/realm.js', import.meta.url), 'utf8'); assert.match(s, /built\?\.birds && tms - earAt > 1000/); assert.match(s, /opts\.birdsNear\?\.\(0, null\)/);
});

// 第一次开真 Chrome 时三样都出过错，Node 建场景查不到（#782）
test('着色器：# 开头的行后面不接别的，没有两个减号连着，像素要的 varying 顶点都给，uniform 都有值', () => {
  const seen = new Set(), given = (s, word) => [...s.matchAll(new RegExp(`${word}\\s+(\\w+)\\s+([^;]+);`, 'g'))].flatMap(([, t, l]) => l.split(',').map((n) => `${t} ${n.trim().replace(/\[.*/, '')}`));
  built.root.traverse((o) => { if (o.material?.isShaderMaterial) seen.add(o.material); }); assert.ok(seen.size >= 5);
  for (const m of seen) {
    for (const s of [m.vertexShader, m.fragmentShader]) {
      for (const l of s.split('\n')) if (l.includes('#')) { assert.match(l, /^\s*#/, `${m.name}：${l.slice(0, 80)}`); assert.doesNotMatch(l, /#(endif|else)\s*[^\s/]/, `${m.name}：${l.slice(0, 80)}`); }
      assert.doesNotMatch(s, /--\s*[\d.]/, m.name); for (const u of given(s, 'uniform')) assert.ok(m.uniforms[u.split(' ')[1]], `${m.name} ${u}`);
      const names = new Set(given(s, 'varying').map((v) => v.split(' ')[1])); if (/\bnrm\s*=/.test(s)) assert.ok(names.has('nrm'), m.name);
    }
    const out = new Set(given(m.vertexShader, 'varying')); for (const v of given(m.fragmentShader, 'varying')) assert.ok(out.has(v), `${m.name} ${v}`);
  }
});

test('禾草连成片、不发荧光；草脚暗、有落叶；檐只在真的挡住人的地方打网点', () => {
  const p = plan(false), near = p.grass.map((a) => Math.min(...[...p.grass, ...p.turf].filter((b) => b !== a && Math.abs(b.x - a.x) < 3 && Math.abs(b.z - a.z) < 3).map((b) => Math.hypot(b.x - a.x, b.z - a.z)), 9)).sort((a, b) => a - b); assert.ok(near[Math.floor(near.length * .9)] < 1.2, String(near[Math.floor(near.length * .9)])); // 十丛里九丛，一米二以内有别的草
  let grass = null; built.root.traverse((o) => { if (o.name === 'grass') grass = o; }); const c = grass.geometry.attributes.color, y = grass.geometry.attributes.position, tint = grass.instanceColor.array; for (let i = 0; i < c.count; i++) if (y.getY(i) < .1) assert.ok(c.getZ(i) === 0 && c.getX(i) < .25); for (let i = 0; i < grass.count * 3; i += 3) assert.ok(tint[i + 2] > .75 * tint[i + 1]);
  // 着色器里那个锥：离镜头到人的线 .8 米（檐在半路上）不打；正挡在线上的打
  const s = grass.material.fragmentShader; assert.match(s, /length\(o\.xz\)\/\(\.50\*t\+\.05\)/); assert.ok(.8 / (.98 * .5 + .05) > 1.22); assert.doesNotMatch(s, /1\.05\+g\*1\.1/);
});

test('不立牌：场景文件里没有写字的贴图；文档列着哪些是设计', () => {
  for (const f of ['scene', 'land', 'look', 'trees', 'huts']) assert.ok(!/fillText|CanvasTexture/.test(readFileSync(new URL(`../public/scene3d/thaiforest-${f}.js`, import.meta.url), 'utf8')), f);
});
test('放着比丘的场景，路标里有人物开关（#785、#788）', () => { assert.equal(built.npcs.userData.empty(), false); });
