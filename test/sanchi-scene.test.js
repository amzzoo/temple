// 桑奇大塔的画面（#771）：和共享地图对得上，能走的地方没有东西挡着，地面和 elevation 一样高，跑得动。
// 整个场景真的建一遍（不用浏览器、不用显卡），直接量三角形。
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './_browser-paths.js';
import { buildSanchi, elevation, polar, STAIR } from '../shared/sanchi.js';
import { walkable } from '../shared/room.js';

const T = await import('../public/vendor/three.module.min.js');
let asked = 0; globalThis.fetch = async () => { asked++; throw new Error('不用下载'); };
const { buildScene } = await import('../public/scene3d/sanchi-scene.js');
const { armLength } = await import('../public/scene3d/geom.js');
const w = buildSanchi(), scenes = {}; for (const low of [false, true]) { const scene = new T.Scene(); scenes[low] = { scene, b: await buildScene({ scene, renderer: null, lowPower: low }) }; }
const AIR = ['sky', 'shafts', 'mist', 'contact', 'litter', 'grass']; // 天、光、雾、影、落叶、枯草不是挡路的东西
const monk = (o) => !!o && (o.name === 'bhikkhus' || monk(o.parent)); // 走动的比丘（sanchi-monks.test.js 另外查）
const solidOf = (b) => { const out = []; b.root.traverse((o) => { if (o.isMesh && !monk(o) && !AIR.includes(o.name)) out.push(o); }); return out; };
function triangles(o, each) { // 每个三角形的世界坐标
  const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count, m = new T.Matrix4(), v = [0, 1, 2].map(() => new T.Vector3());
  for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
    if (o.isInstancedMesh) o.getMatrixAt(k, m); else m.identity(); m.premultiply(o.matrixWorld);
    for (let i = 0; i < n; i += 3) { for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(p, ix ? ix.getX(i + j) : i + j).applyMatrix4(m); each(...v); }
  }
}

test('共享地图里挡路的每一样，画面上同一个地方都有东西', () => {
  const found = Object.entries(w.blocks).map(([key, poly]) => { const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]); return { key, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), box: new T.Box2() }; }), q = new T.Vector2();
  for (const o of solidOf(scenes.false.b)) if (o.name !== 'land' && !/leaf|forest/.test(o.name)) triangles(o, (...vs) => { for (const f of found) if (Math.max(...vs.map((v) => v.x)) >= f.x0 && Math.min(...vs.map((v) => v.x)) <= f.x1 && Math.max(...vs.map((v) => v.z)) >= f.z0 && Math.min(...vs.map((v) => v.z)) <= f.z1) for (const v of vs) if (v.y - elevation(v.x, v.z) > (/^stone/.test(f.key) ? .1 : .3) && v.y < 6) f.box.expandByPoint(q.set(Math.max(f.x0, Math.min(f.x1, v.x)), Math.max(f.z0, Math.min(f.z1, v.z)))); });
  for (const { key, x0, x1, z0, z1, box } of found) { assert.ok(!box.isEmpty(), key); const s = box.getSize(new T.Vector2()); assert.ok(Math.max(s.x / (x1 - x0), s.y / (z1 - z0)) >= .5, `${key} 画得太小 ${s.x.toFixed(1)}×${s.y.toFixed(1)}`); }
});

test('能走的地方，膝盖到头顶之间没有东西挡着（一般、手机都一样）', () => {
  const p = new T.Vector3(), near = [[.06, .06], [-.06, .06], [.06, -.06], [-.06, -.06]], fits = new Map(), ok = (x, z) => { const k = `${Math.round(x * 12)},${Math.round(z * 12)}`; if (!fits.has(k)) fits.set(k, walkable(x, z, w)); return fits.get(k) && walkable(x, z, w); }, bad = new Map();
  for (const low of [false, true]) for (const o of solidOf(scenes[low].b)) triangles(o, (a, b, c) => {
    if (Math.max(a.x, b.x, c.x) < -40 || Math.min(a.x, b.x, c.x) > 54 || Math.min(a.z, b.z, c.z) > 90 || Math.max(a.z, b.z, c.z) < -50 || Math.min(a.y, b.y, c.y) > 7) return;
    const n = Math.min(60, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / .25));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
      p.set(0, 0, 0).addScaledVector(a, i / n).addScaledVector(b, j / n).addScaledVector(c, (n - i - j) / n); const h = p.y - elevation(p.x, p.z);
      if (h < .5 || h > 1.95 || !ok(p.x, p.z) || near.some(([x, z]) => !walkable(p.x + x, p.z + z, w))) continue; // 贴着边 6 厘米以内不算
      const k = `${low ? '手机' : '一般'} ${o.name}`; if (!bad.has(k)) bad.set(k, [p.x, h, p.z].map((v) => v.toFixed(2)).join(','));
    }
  });
  assert.deepEqual([...bad], []);
});

test('脚下的地面和 elevation 差不到 12 厘米（手机 20 厘米），没有破洞；阶梯踩在每一级的面上', () => {
  for (const low of [false, true]) {
    const cell = new Map(), key = (x, z) => Math.floor(x / 2) + ',' + Math.floor(z / 2), wrong = [];
    for (const o of solidOf(scenes[low].b)) if (/land|path|stupa|third/.test(o.name)) triangles(o, (a, b, c) => { const x0 = Math.min(a.x, b.x, c.x), x1 = Math.max(a.x, b.x, c.x), z0 = Math.min(a.z, b.z, c.z), z1 = Math.max(a.z, b.z, c.z); if (x1 < -38 || x0 > 50 || z1 < -50 || z0 > 90) return; const t = [a.clone(), b.clone(), c.clone()]; for (let i = Math.floor(Math.max(-38, x0) / 2); i <= Math.floor(Math.min(50, x1) / 2); i++) for (let j = Math.floor(Math.max(-50, z0) / 2); j <= Math.floor(Math.min(90, z1) / 2); j++) { const k = i + ',' + j; (cell.get(k) || cell.set(k, []).get(k)).push(t); } });
    const ray = new T.Ray(new T.Vector3(), new T.Vector3(0, -1, 0)), hit = new T.Vector3(), look = (x, z) => { const y = elevation(x, z); let best = 9; for (const [p, q] of [[0, 0], [.05, .05], [-.05, -.05], [.05, -.05], [-.05, .05]]) { let top = -1e9; ray.origin.set(x + p, y + .45, z + q); for (const t of cell.get(key(x + p, z + q)) || []) if (ray.intersectTriangle(...t, false, hit)) top = Math.max(top, hit.y); if (Math.abs(top - y) < Math.abs(best)) best = top - y; } return best; }; // 踏步、石板的边：五厘米内有一处对就行
    for (let x = -35; x < 49; x += .61) for (let z = -48; z < 88; z += .47) { if (!walkable(x, z, w)) continue; const d = look(x, z); if (Math.abs(d) > (low ? .2 : .12)) wrong.push(`${x.toFixed(2)},${z.toFixed(2)} 差 ${d.toFixed(2)}`); }
    for (let b = -.55; b < .55; b += .004) { const [x, , z] = polar(21.8, STAIR.a + b); if (Math.abs(look(x, z)) > .03) wrong.push(`阶梯 ${b.toFixed(3)} 差 ${look(x, z).toFixed(2)}`); }
    assert.ok(wrong.length < 6, `${low ? '手机' : '一般'} ${wrong.length} 处：${wrong.slice(0, 30).join('；')}`);
  }
});

test('镜头：两条绕塔道、门口、三号塔里转一圈，不钻进塔里；往前走时不被石栏卡住', () => {
  const { b } = scenes.false, walls = solidOf(b).filter((o) => /-lime/.test(o.name)).map((o) => new T.Mesh(o.geometry, new T.MeshBasicMaterial({ side: T.DoubleSide }))), ray = new T.Raycaster(); let n = 0, cut = 0; const seen = [];
  for (const [r, list] of [[22, [1.6, 2.4, 3.1, 4, 4.7]], [19, [.6, 1.6, 2.4, 3.1, 4, 4.7]], [24.6, [0, .3]], [32, [0, 2]]]) for (const a of list) {
    const [x, , z] = polar(r, a); for (let yaw = 0; yaw < 6.28; yaw += .2) { const f = new T.Vector3(x, elevation(x, z) + 1.45, z), arm = armLength(f, yaw, .155, 6.6, b.solids, .15); if (arm < .6) continue; ray.set(f, new T.Vector3(Math.sin(yaw) * Math.cos(.155), Math.sin(.155), Math.cos(yaw) * Math.cos(.155))); ray.far = arm - .05; n++; if (ray.intersectObjects(walls)[0]) { cut++; seen.push(`${r},${a},${yaw.toFixed(1)}`); } }
    if (r < 23 && a > 1.5) { const back = a + Math.PI / 2 - .1; /* 右绕：a 变小，镜头在后面 */ const f = new T.Vector3(x, elevation(x, z) + 1.45, z); assert.ok(armLength(f, back, .155, 6.6, b.solids, .15) > 4, `${r},${a} 后面太挤`); }
  }
  assert.ok(n > 150); assert.ok(cut <= n * .06, `${cut}/${n} ${seen.slice(0, 12)}`);
});

test('跑得动；不用下载模型；只有叶子才挖洞；没有灯和佛像的件；离开时放干净', () => {
  assert.equal(asked, 0);
  for (const [low, most] of [[false, 320000], [true, 200000]]) {
    const { b, scene } = scenes[low]; let draws = 0, tris = 0; b.update(1000); const seen = new Set(); b.root.traverseVisible((o) => seen.add(o)); /* 柱头分远近两份，只算这一刻画的；最重的一座近看另外加上 */ let most1 = 0; for (const o of b.root.children) if (/^capital-\w+$/.test(o.name)) most1 = Math.max(most1, o.children.reduce((a, m) => a + m.geometry.attributes.position.count / 3, 0)); tris += most1; draws += 2; b.root.traverse((o) => { if (!o.isMesh) return; if (seen.has(o)) draws++; else o.skip = true; if (!o.skip) tris += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); if (o.material.alphaTest) assert.match(o.name, /leaf|forest|grass|litter/); assert.doesNotMatch(o.name, /buddha|lamp/); for (const v of o.geometry.attributes.position.array) if (!Number.isFinite(v)) assert.fail(o.name); }); console.log(`${low ? '手机' : '一般'}：${draws} 件、${Math.round(tris)} 面`); assert.ok(draws <= 45 && tris <= most, `${draws} ${tris}`);
    const things = new Set(), freed = new Set(); b.root.traverse((o) => { for (const r of [o.geometry, o.material]) if (r) { things.add(r); r.addEventListener('dispose', () => freed.add(r)); } }); b.update(1000); b.dispose(); assert.equal(scene.children.length, 0); assert.equal(scene.userData.ground, undefined); assert.equal(freed.size, things.size);
  }
});

test('四座门的总高照 Fergusson：北 35 英尺、东 33 英尺，南、西在中间；北门下梁宽 20 英尺；柱头顶上就是下梁的底，圆雕的柱头正好 1.37 米高', async () => {
  const { torana, capitals, BEAMS, CAPITAL } = await import('../public/scene3d/sanchi-gate.js'), { capital, FAR, PHONE, FINE } = await import('../public/scene3d/sanchi-capital.js'), { Batch, place } = await import('../public/scene3d/foguang-kit.js'), size = (key, bare) => { const b = new Batch(); for (const _ of torana(b, place(0, 0, 0), key, false, bare)); const g = b.build(); g.computeBoundingBox(); return g.boundingBox.getSize(new T.Vector3()); };
  const [n, e, s, W] = ['n', 'e', 's', 'w'].map((k) => size(k)), ft = (m) => m / .3048; assert.ok(Math.abs(ft(n.y) - 35) < .1 && Math.abs(ft(e.y) - 33) < .1 && Math.abs(ft(n.x) - 20) < .1); for (const g of [s, W]) assert.ok(g.y < n.y && g.y > e.y); assert.ok(Math.abs(ft(size('s', true).y) - 17) < .1);
  assert.ok(Math.abs(BEAMS[0][0] + .079 - CAPITAL.y - CAPITAL.h) < .01); for (const kind of ['elephant', 'lion', 'dwarf']) for (const level of [FAR, PHONE, FINE]) { const g = capital(kind, level); g.computeBoundingBox(); assert.ok(Math.abs(g.boundingBox.min.y) < .001 && Math.abs(g.boundingBox.max.y - CAPITAL.h) < .001, kind + level); let foot = 0; const p = g.attributes.position; for (let i = 0; i < p.count; i++) { assert.ok(Number.isFinite(p.getX(i))); if (p.getY(i) < .001) foot = Math.max(foot, Math.abs(p.getX(i))); } assert.ok(Math.abs(foot * 2 - CAPITAL.w) < .001); }
  assert.deepEqual(['n', 'e', 's', 'w'].map((k) => capitals(place(0, 0, 0), k).kind), ['elephant', 'elephant', 'lion', 'dwarf']);
});
test('比丘三位都放出来：右绕两位也有看得到的时候，供花礼塔的一位一直在（#785）', async () => {
  const { play } = await import('../public/scene3d/sanchi-monks.js'), most = [0, 0, 0]; let least = 1;
  for (let t = 0; t < 400; t += .5) { const m = play(t).monks; m.forEach((k, i) => { most[i] = Math.max(most[i], k.seen); }); least = Math.min(least, m[2].seen); }
  assert.deepEqual(most, [1, 1, 1]); assert.equal(least, 1, '人物开关不会忽有忽无'); assert.equal(scenes[false].b.npcs.userData.empty(), false);
  assert.match(readFileSync(new URL('../public/scene3d/sanchi-scene.js', import.meta.url), 'utf8'), /things: THINGS, play, lowPower/);
});
test('大塔的覆钵：圆心在地面，台面上半径 18.1、离地 16.5 米处截平；露出来的一截一开始就往里倾（Marshall p.29）', async () => {
  const { domeLine } = await import('../public/scene3d/sanchi-stupa.js'), { STUPA: Q } = await import('../shared/sanchi.js'), { wide, rise, from, to } = domeLine(Q), at = (t) => [wide * Math.cos(t), rise * Math.sin(t)], near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ${b}`);
  near(at(from)[0], Q.r); near(at(from)[1], Q.deck); near(at(to)[0], Q.flat); near(at(to)[1], Q.top); const a = at(from), b = at(from + .01), lean = Math.atan2(a[0] - b[0], b[1] - a[1]) * 180 / Math.PI; assert.ok(lean > 14 && lean < 20, String(lean)); assert.ok(rise / wide > .85 && rise / wide <= 1, '差不多半圆');
});
