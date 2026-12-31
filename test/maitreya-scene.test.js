// 弥勒楼阁的画面（#794）：走近弹指、门才开；从门洞看进去是里面，进去以后门合上；面数、绘制次数照镜头真的看得到的算；座空着，没有名字牌
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readChild } from '../public/scene3d/maitreya-child.js';
import './_browser-paths.js';
import { buildMaitreya, elevation, SEAT, CHILD, DOOR } from '../shared/maitreya.js';
import { walkable } from '../shared/room.js';

const T = await import('../public/vendor/three.module.min.js');
globalThis.fetch = async (u) => { assert.match(String(u), /models\/figure-sudhana\.bin$/, '这一处只下载善财'); const b = readFileSync(new URL('../public/models/figure-sudhana.bin', import.meta.url)); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };
const { buildScene } = await import('../public/scene3d/maitreya-scene.js');
const w = buildMaitreya(), heard = [], make = (low, play) => buildScene({ scene: new T.Scene(), renderer: null, lowPower: low, play }), built = await make(false, (k) => heard.push(k)), phone = await make(true);
let clock = 1000;
const see = (b, x, z, look = [1, 0], seconds = 3) => { const cam = new T.PerspectiveCamera(55, 16 / 9, .075, b.far), y = elevation(x, z) + 2.12, eye = [x - look[0] * 6.6, y + .4, z - look[1] * 6.6]; cam.position.set(...eye); cam.lookAt(x, y, z); cam.updateMatrixWorld(); b.root.updateMatrixWorld(true); for (let t = 0; t < seconds; t += .05) { clock += 50; b.update(clock, new T.Vector3(x, y, z), cam); } b.root.updateMatrixWorld(true); return cam; };
const shown = (b, cam) => { const f = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), out = []; b.root.traverseVisible((o) => { if (o.isMesh && o.count !== 0 && (!o.frustumCulled || f.intersectsObject(o))) out.push(o); }); return out; };
const faces = (o) => (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : o.geometry.isInstancedBufferGeometry ? o.geometry.instanceCount : 1);
const names = (list) => new Set(list.map((o) => o.name));

test('弹指一声，门才开；从门洞看得到里面；进去以后换成里面，门在身后合上；出来又开', () => {
  let n = names(shown(built, see(built, -40, 0))); assert.ok(n.has('tower') && !n.has('seat') && !n.has('mask')); assert.equal(heard.length, 0);
  see(built, -7, 0, [1, 0], .1); assert.deepEqual(heard, ['snap']); assert.ok(built.mode.open < .01, '声音先响');
  n = names(shown(built, see(built, -7, 0))); assert.equal(built.mode.open, 1); for (const k of ['tower', 'mask', 'punch', 'door-sky', 'seat', 'far']) assert.ok(n.has(k), k); for (const k of ['gate', 'leaf-in', 'inner-sky', 'floor-back']) assert.ok(!n.has(k), k);
  n = names(shown(built, see(built, 5, 0))); assert.ok(built.mode.inside && built.mode.open === 0); assert.ok(n.has('seat') && !n.has('tower') && !n.has('mask') && !n.has('wash')); assert.equal(heard.length, 1);
  see(built, 30, 0); n = names(shown(built, see(built, 4, 0, [-1, 0]))); assert.equal(heard.length, 2); assert.ok(built.mode.open === 1 && n.has('gate') && n.has('leaf-in')); see(built, -30, 0); assert.ok(!built.mode.inside);
});

test('面数和绘制次数：一般 31 万面、手机 20 万面、70 次以内，几处看过去都是', (t) => {
  for (const [b, most, tag] of [[built, 310000, '一般'], [phone, 200000, '手机']]) for (const [x, z, look] of [[-76, 0, [1, 0]], [-25, 8, [1, 0]], [-7, 0, [1, 0]], [5, 0, [1, 0]], [50, 0, [1, 0]], [60, 0, [-1, 0]], [62, 36, [0, 1]]]) { const list = shown(b, see(b, x, z, look)), n = Math.round(list.reduce((s, o) => s + faces(o), 0)); t.diagnostic(`${tag} ${x},${z}：${n} 面 ${list.length} 件`); assert.ok(n < most, `${tag} ${x},${z} ${n}`); assert.ok(list.length <= 64, String(list.length)); }
});

test('善财的模型：两档、五百多 KB、法线都是好的；头发和脸以外都有衣服', () => {
  const b = readFileSync(new URL('../public/models/figure-sudhana.bin', import.meta.url)); assert.ok(b.length < 600e3); const { near, far, head } = readChild(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); assert.ok(head.lods[0][1] < 30000 && head.lods[1][1] < 1000);
  for (const g of [near, far]) { const m = g.attributes.mark, p = g.attributes.position; for (let i = 0; i < m.count; i++) { assert.ok(Math.hypot(m.getX(i), m.getY(i), m.getZ(i)) > 100); if (m.getW(i) === 1) assert.ok(p.getY(i) > .6 || p.getY(i) < .12, '衣服里面的身体不打包'); } for (const i of g.index.array) assert.ok(i < p.count); }
});

test('能走的地方没有东西挡在身上；座空着；善财两处都在、脚踩着地', () => {
  see(built, 50, 0); const a = new T.Vector3(), m = new T.Matrix4(), bad = new Map(), deep = (x, z) => [[0, 0], [.35, .35], [-.35, .35], [.35, -.35], [-.35, -.35]].every(([p, q]) => walkable(x + p, z + q, w)); let top = 0;
  for (const g of built.root.children) if (g.isGroup) for (const o of g.children) { if (!o.isInstancedMesh || /^(under|crown-under|mirrors?|mirror-frames)/.test(o.name) || o.userData.pair && !/^(hall|sudhana)/.test(o.name)) continue; const p = o.geometry.attributes.position; for (let k = 0; k < o.count; k++) { o.getMatrixAt(k, m); for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i).applyMatrix4(m); const h = a.y - elevation(a.x, a.z), side = g.name === 'inside' ? a.x > 1.8 : a.x < -.7; if (side && h > .3 && h < 1.7 && deep(a.x, a.z)) bad.set(o.name, (bad.get(o.name) || 0) + 1); if (o.name === 'seat' && Math.hypot(a.x - SEAT.x, a.z) < 1.2) top = Math.max(top, a.y); } } }
  assert.deepEqual([...bad], []); assert.ok(top > 2 && top < SEAT.top + .2, `座面 ${top}，上面没有像`);
  const all = []; built.root.traverse((o) => all.push(o)); const kid = all.find((o) => o.name === 'sudhana'); kid.geometry.computeBoundingBox(); const b = kid.geometry.boundingBox; assert.ok(Math.abs(b.min.y) < .02 && b.max.y > 1 && b.max.y < 1.2, `${b.min.y} ${b.max.y}`); assert.ok(CHILD.out.x < 0 && CHILD.in.x > DOOR.swap); assert.ok(!all.some((o) => /sign|label|plaque|buddha|maitreya-figure/.test(o.name)));
});
