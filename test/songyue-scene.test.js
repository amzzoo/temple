// 嵩岳寺的画面（#763）：和共享地图对得上，能走的地方没有东西挡着，地面和 elevation 一样高，跑得动。
// 整个场景真的建一遍（不用浏览器、不用显卡），直接量三角形。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './_browser-paths.js';
import { AMITA, HALLS, SEVEN, STREAM, TOWER, XIAOYAO, buildSongyue, elevation, toStream, toWorld } from '../shared/songyue.js';
import { walkable } from '../shared/room.js';

const T = await import('../public/vendor/three.module.min.js');
const loaded = new Set();
globalThis.fetch = async (url) => { const b = readFileSync(new URL('../public' + url, import.meta.url)); loaded.add(url); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const { buildScene } = await import('../public/scene3d/songyue-scene.js');
const { armLength } = await import('../public/scene3d/geom.js');
const w = buildSongyue(), scenes = {}; for (const low of [false, true]) { const scene = new T.Scene(); scenes[low] = { scene, b: await buildScene({ scene, renderer: null, lowPower: low }) }; }
const AIR = ['sky', 'water', 'shafts', 'mist', 'contact', 'litter', 'grass']; // 天、水、光、雾、影、落叶、枯草不是挡路的东西
const monk = (o) => !!o && (o.name === 'bhikkhus' || monk(o.parent)); // 走动的比丘（songyue-monks.test.js 另外查）
const seen = (o) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; }, solidOf = (b, far) => { const out = []; b.root.traverse((o) => { if (o.isMesh && !monk(o) && !AIR.includes(o.name) && /-far(-|$)/.test(o.name) === far) out.push(o); }); return out; };

function triangles(o, each) { // 每个三角形的世界坐标
  const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count, m = new T.Matrix4(), v = [0, 1, 2].map(() => new T.Vector3());
  for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
    if (o.isInstancedMesh) o.getMatrixAt(k, m); else m.identity(); m.premultiply(o.matrixWorld);
    for (let i = 0; i < n; i += 3) { for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(p, ix ? ix.getX(i + j) : i + j).applyMatrix4(m); each(...v); }
  }
}

test('共享地图里挡路的每一样，画面上同一个地方都有东西', () => {
  const found = Object.entries(w.blocks).map(([key, poly]) => { const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]); return { key, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), box: new T.Box2() }; }), q = new T.Vector2(), { b } = scenes.false;
  const all = solidOf(b, false); b.root.traverse((o) => { if (o.name === 'water') all.push(o); });
  for (const o of all) if (o.name !== 'land' && !o.name.includes('leaf')) triangles(o, (...vs) => { for (const f of found) if (Math.max(...vs.map((v) => v.x)) >= f.x0 && Math.min(...vs.map((v) => v.x)) <= f.x1 && Math.max(...vs.map((v) => v.z)) >= f.z0 && Math.min(...vs.map((v) => v.z)) <= f.z1) for (const v of vs) { const h = v.y - elevation(v.x, v.z); if ((h > .12 || o.name === 'water' && f.key === 'tan') && h < 6) f.box.expandByPoint(q.set(Math.max(f.x0, Math.min(f.x1, v.x)), Math.max(f.z0, Math.min(f.z1, v.z)))); } });
  for (const { key, x0, x1, z0, z1, box } of found) { assert.ok(!box.isEmpty(), key); const s = box.getSize(new T.Vector2()); assert.ok(Math.max(s.x / (x1 - x0), s.y / (z1 - z0)) >= .5, `${key} 画得太小 ${s.x.toFixed(1)}×${s.y.toFixed(1)}`); }
});

test('能走的地方，膝盖到头顶之间没有东西挡着（近看、远看、手机都一样）', () => {
  const p = new T.Vector3(), near = [[.06, .06], [-.06, .06], [.06, -.06], [-.06, -.06]], fits = new Map(), ok = (x, z) => { const k = `${Math.round(x * 12)},${Math.round(z * 12)}`; if (!fits.has(k)) fits.set(k, walkable(x, z, w)); return fits.get(k) && walkable(x, z, w); }, bad = new Map();
  for (const [name, list] of [['近', solidOf(scenes.false.b, false)], ['远', solidOf(scenes.false.b, true).filter((o) => o.name !== 'tower-far')], ['手机', solidOf(scenes.true.b, false)]]) for (const o of list) triangles(o, (a, b, c) => {
    if (Math.max(Math.abs(a.x), Math.abs(b.x), Math.abs(c.x)) > 60 && Math.min(Math.abs(a.x), Math.abs(b.x), Math.abs(c.x)) > 48 || Math.min(a.z, b.z, c.z) > 78 || Math.max(a.z, b.z, c.z) < -60 || Math.min(a.y, b.y, c.y) > 9) return;
    const n = Math.min(60, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / .25));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
      p.set(0, 0, 0).addScaledVector(a, i / n).addScaledVector(b, j / n).addScaledVector(c, (n - i - j) / n); const h = p.y - elevation(p.x, p.z);
      if (h < .5 || h > 1.95 || !ok(p.x, p.z) || near.some(([x, z]) => !walkable(p.x + x, p.z + z, w))) continue; // 贴着边 6 厘米以内不算
      const k = `${name} ${o.name}`; if (!bad.has(k)) bad.set(k, [p.x, h, p.z].map((v) => v.toFixed(2)).join(','));
    }
  });
  assert.deepEqual([...bad], []);
});

test('脚下的地面和 elevation 差不到 12 厘米（手机地面分得粗，两旁草坡 22 厘米），没有破洞；踏步照每一级的面', () => {
  for (const low of [false, true]) {
    const cell = new Map(), key = (x, z) => Math.floor(x / 2) + ',' + Math.floor(z / 2), g = scenes[low].scene.userData.ground, wrong = [];
    for (const o of solidOf(scenes[low].b, false)) triangles(o, (a, b, c) => { const x0 = Math.min(a.x, b.x, c.x), x1 = Math.max(a.x, b.x, c.x), z0 = Math.min(a.z, b.z, c.z), z1 = Math.max(a.z, b.z, c.z); if (x1 < -46 || x0 > 46 || z1 < -60 || z0 > 78) return; const t = [a.clone(), b.clone(), c.clone()]; for (let i = Math.floor(Math.max(-46, x0) / 2); i <= Math.floor(Math.min(46, x1) / 2); i++) for (let j = Math.floor(Math.max(-60, z0) / 2); j <= Math.floor(Math.min(78, z1) / 2); j++) { const k = i + ',' + j; (cell.get(k) || cell.set(k, []).get(k)).push(t); } });
    const ray = new T.Ray(new T.Vector3(), new T.Vector3(0, -1, 0)), hit = new T.Vector3(), stepAt = (x, z) => { for (const f of g.flights) { const v = f.axis === 'x' ? x : z, u = f.axis === 'x' ? z : x, s = (v - f.from) / (f.to - f.from); if (s > 0 && s < 1 && Math.abs(u) <= f.half) return f.y0 + (f.y1 - f.y0) * (Math.floor(s * f.n) + .5) / f.n; } const p = g.pads.find((q) => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1); return p ? p.y : elevation(x, z); };
    for (let x = -45; x < 45; x += .57) for (let z = -58; z < 76; z += .43) {
      if (!walkable(x, z, w)) continue; const y = stepAt(x, z), tops = [0, .06, -.06].map((d) => { let top = -1e9; ray.origin.set(x, y + .5, z + d); for (const t of cell.get(key(x, z + d)) || []) if (ray.intersectTriangle(...t, false, hit)) top = Math.max(top, hit.y); return top; }); // 踏步的边、石板之间的缝：前后六厘米内有一处对就行
      if (!tops.some((top) => top > y - (low ? .22 : .12) && top < y + (low ? .2 : .13))) wrong.push(`${x.toFixed(2)},${z.toFixed(2)} 地面 ${tops[0].toFixed(2)}，应该 ${y.toFixed(2)}`);
    }
    assert.ok(wrong.length < 12, `${low ? '手机' : '一般'} ${wrong.length} 处：${wrong.slice(0, 40).join('；')}`);
  }
});

test('镜头：塔心室、殿里转一圈，臂伸到的地方中间没有墙', () => {
  const { b } = scenes.false, walls = solidOf(b, false).filter((o) => /tower|south-brick|seven-wall|seven-wood|amita-wall|dipa-wall/.test(o.name)).map((o) => { const m = new T.Mesh(o.geometry, new T.MeshBasicMaterial({ side: T.DoubleSide })); return m; }), ray = new T.Raycaster(); let n = 0, cut = 0;
  for (const [x, z] of [[0, 0], [1, -1], [0, 4.2], [34, 0], [31, -6], [0, -46], [-6, -47], [-31, 0]]) { assert.ok(walkable(x, z, w), `${x},${z}`); for (let yaw = 0; yaw < 6.28; yaw += .2) { const f = new T.Vector3(x, elevation(x, z) + 1.45, z), arm = armLength(f, yaw, .155, 6.6, b.solids, .15); if (arm < .6) continue; ray.set(f, new T.Vector3(Math.sin(yaw) * Math.cos(.155), Math.sin(.155), Math.cos(yaw) * Math.cos(.155))); ray.far = arm; n++; const hit = ray.intersectObjects(walls)[0]; if (hit) { cut++; if (cut < 6) console.log(x, z, yaw.toFixed(1), arm.toFixed(2), hit.distance.toFixed(2), hit.point.toArray().map((v) => v.toFixed(1)).join()); } } }
  assert.ok(n > 120); assert.ok(cut <= n * .06, `${cut}/${n}`);
});

test('四座房只展开最近的一座；影子那一帧全用近看的；跑得动；不用下载模型；离开时放干净', async () => {
  assert.equal(loaded.size, 0);
  const tally = (b) => { let draws = 0, tris = 0; b.root.traverse((o) => { if (!o.isMesh || monk(o) || !seen(o)) return; draws++; tris += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); }); return [draws, tris]; };
  for (const [low, most] of [[false, 300000], [true, 185000]]) {
    const { b, scene } = scenes[low], sky = b.root.getObjectByName('sky'); let worst = [0, 0];
    for (const [x, z] of [[7, 70], [0, 16], [0, -1], [24, 0], [34, 3], [31, -20], [26, -27], [0, -34], [0, -45], [-25, -47], [-26, 0], [-18, -30]]) { sky.onBeforeRender(null, null, { matrixWorld: new T.Matrix4().setPosition(x, elevation(x, z) + 2, z + 5) }); b.update(1000, new T.Vector3(x, elevation(x, z), z)); const [d, t] = tally(b); worst = [Math.max(worst[0], d), Math.max(worst[1], t)]; assert.ok(HALLS.filter((h) => b.root.getObjectByName(h.key).visible).length <= 1); for (const h of HALLS) assert.notEqual(b.root.getObjectByName(h.key).visible, b.root.getObjectByName(h.key + '-far').visible); }
    for (const h of [SEVEN, AMITA]) { sky.onBeforeRender(null, null, { matrixWorld: new T.Matrix4().setPosition(h.x, 6, h.z) }); b.update(1000, new T.Vector3(h.x, 1, h.z)); assert.ok(b.root.getObjectByName(h.key).visible); }
    let all = 0; b.root.traverse((o) => { if (o.isMesh && !monk(o)) all++; }); console.log(`${low ? '手机' : '一般'}：最多 ${worst[0]} 次、${worst[1]} 面（同时看得见的）；网格一共 ${all}`); assert.ok(all <= 65); assert.ok(worst[1] <= most, String(worst));
    const things = new Set(), freed = new Set(); b.root.traverse((o) => { for (const r of [o.geometry, o.material]) if (r) { things.add(r); r.addEventListener('dispose', () => freed.add(r)); } }); b.dispose(); assert.equal(scene.children.length, 0); assert.equal(scene.userData.ground, undefined); assert.equal(freed.size, things.size);
  }
  const r = { shadowMap: { needsUpdate: false }, toneMappingExposure: 1 }, scene = new T.Scene(), b = await buildScene({ scene, renderer: r, lowPower: true }); b.update(0, new T.Vector3(7, 0, 65)); assert.ok(HALLS.every((h) => b.root.getObjectByName(h.key).visible)); assert.ok(b.root.getObjectByName('tower').parent.visible); r.shadowMap.needsUpdate = false; b.update(16, new T.Vector3(7, 0, 65)); assert.ok(!b.root.getObjectByName('amita').visible); b.dispose(); assert.equal(r.toneMappingExposure, 1);
});

test('溪水往下流，不流进殿和路里；石坎上下差两米多', () => { for (let i = 1; i < STREAM.length; i++) assert.ok(toStream(...STREAM[i]) < .01); for (const h of HALLS) assert.ok(toStream(...toWorld(h, 0, 0)) > h.hd + h.out); assert.ok(elevation(26, -26) - elevation(26, -18.6) > 2 && XIAOYAO.terrace > 2 && TOWER.base === .85); });
