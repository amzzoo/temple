// 极乐世界的画面（#794）：整个场景真的建一遍（不用浏览器、不用显卡），量面数、次数、挡不挡路、经里说的在不在。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './_browser-paths.js';
import { stubs, blank } from '../scripts/build-stall.mjs';
import { setWorld } from '../shared/rules.js';
import { buildSukhavati, at, elevation, BIRDS, POOL, NET } from '../shared/sukhavati.js';
import { walkable } from '../shared/room.js';

const T = await import('../public/vendor/three.module.min.js'); stubs(); setWorld({ map: 'sukhavati' });
const { carve } = await import('../public/scene3d/sukhavati-crowd.js'), { buildScene } = await import('../public/scene3d/sukhavati-scene.js'), { LOTUS } = await import('../public/scene3d/sukhavati-light.js'), { lotuses } = await import('../public/scene3d/sukhavati-far.js');
const w = buildSukhavati(), scenes = {}; for (const low of [false, true]) { const scene = new T.Scene(); scenes[low] = { scene, b: await buildScene({ scene, renderer: blank(), lowPower: low, signal: new AbortController().signal }) }; }
const SPOTS = [[6.2, 0], [17, 0], [29, 8], [45, 0], [63, 0], [78, 30], [96, 0], [122, 20]];
function look(low, u, v, a) { // 站在这里朝这边看：送去画的面数、次数
  const { b, scene } = scenes[low], [x, z] = at(u, v), y = elevation(x, z) + 1.6, cam = new T.PerspectiveCamera(55, low ? .5 : 16 / 9, .1, 1500), f = new T.Vector3(x, y, z); cam.position.set(x + Math.cos(a) * 6.6, y + 1, z + Math.sin(a) * 6.6); cam.lookAt(f); cam.updateMatrixWorld(true);
  b.crowd.update({ x: 1e6, z: 0 }); b.update(1000, f, cam); const see = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); let tris = 0, draws = 0;
  scene.traverseVisible((o) => { if (!o.isMesh || o.frustumCulled && !see.intersectsObject(o)) return; const g = o.geometry, n = (g.index?.count ?? g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry ? g.instanceCount : 1); if (n) { tris += n; draws++; } }); return { tris, draws };
}

test('跑得动：到处转一圈都不超面数、次数（近处的高精度莲花另加三万五，手机一万五）', () => {
  for (const [low, most, extra] of [[false, 320000, 35000], [true, 200000, 15000]]) for (const [u, v] of SPOTS) for (let q = 0; q < 8; q++) { const { tris, draws } = look(low, u, v, q * Math.PI / 4); assert.ok(tris + extra <= most, `${low ? '手机' : '一般'} ${u},${v} 朝 ${q}：${Math.round(tris)} 面`); assert.ok(draws <= 62, `${draws} 次`); }
});

test('能走的地方，腰到头顶之间没有东西挡着（鹦鹉停在栏上，只有巴掌大，不算）', () => {
  const bad = new Map(), p = new T.Vector3(), v = [0, 1, 2].map(() => new T.Vector3());
  for (const o of scenes.false.b.root.children) { if (!o.isMesh || !/^(hall|house|tower|gall|throne|canopy|seat|bird-[cf]|bird-pe|arrival)/.test(o.name) || /-far$|-\d$/.test(o.name)) continue; const g = o.geometry.attributes.position, ix = o.geometry.index;
    const list = o.name.startsWith('bird-') ? BIRDS.filter((b) => 'bird-' + b.kind === o.name).map((b) => { const [x, z] = at(b.u, b.v); return new T.Matrix4().makeRotationY(b.turn).setPosition(x, elevation(x, z) + b.h, z); }) : Array.from({ length: o.isInstancedMesh ? o.count : 1 }, (_, k) => { const M = new T.Matrix4(); if (o.isInstancedMesh) o.getMatrixAt(k, M); return M.premultiply(o.matrixWorld); });
    for (const M of list) for (let i = 0; i < (ix ? ix.count : g.count); i += 3) { for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(g, ix ? ix.getX(i + j) : i + j).applyMatrix4(M); p.copy(v[0]).add(v[1]).add(v[2]).divideScalar(3); const h = p.y - elevation(p.x, p.z); if (h < .75 || h > 1.95 || ![[0, 0], [.15, 0], [-.15, 0], [0, .15], [0, -.15]].every(([x, z]) => walkable(p.x + x, p.z + z, w))) continue; (bad.get(o.name) || bad.set(o.name, []).get(o.name)).push([p.x, h, p.z].map((n) => n.toFixed(1)).join(',')); } }
  assert.deepEqual([...bad].map(([k, l]) => [k, l.length, l.slice(0, 4), Math.max(...l.map((s) => +s.split(',')[1]))]), []);
});

test('化鸟：站着的脚踩实，不落在水里；飞着的在天网下面、一直扇翅膀、绕回原处；花雨不超过三百片', () => {
  for (const b of BIRDS) { const [x, z] = at(b.u, b.v); assert.ok(elevation(x, z) >= 0, `${b.kind} ${b.u}`); if (!b.h) assert.ok(!walkable(x, z, w), b.kind + ' 挡路'); }
  for (const low of [false, true]) { const { b } = scenes[low], find = (n) => b.root.children.find((o) => o.name === n); for (const k of ['crane', 'peacock', 'fan', 'parrot']) { const f = find('bird-' + k).geometry; assert.ok(f.attributes.flex.array.some((v) => v > 0), k); f.computeBoundingBox(); if (k !== 'parrot') assert.ok(Math.abs(f.boundingBox.min.y) < .06, `${k} 脚底 ${f.boundingBox.min.y}`); }
    const fly = find('cranes'), m = new T.Matrix4(), p = new T.Vector3(); assert.ok(fly.geometry.attributes.flex.array.some((v) => v < -.5)); for (let t = 0; t < 240; t += 3) { b.update(t * 1000, { x: 0, y: 0, z: 0 }); for (let i = 0; i < fly.count; i++) { fly.getMatrixAt(i, m); p.setFromMatrixPosition(m); assert.ok(p.y > 14 && p.y < NET.y - 6, String(p.y)); for (const s of b.solids) assert.ok(!(p.x > s.x0 - 1 && p.x < s.x1 + 1 && p.z > s.z0 - 1 && p.z < s.z1 + 1 && p.y < s.y1 + 1 && p.y > s.y0), `${t} 撞上了 ${p.toArray().map((n) => n.toFixed(1))}`); } }
    assert.ok(find('rain').geometry.instanceCount <= 300); }
});

test('经里说的：四色莲都有、大如车轮；池底在水面下；没有佛、菩萨、人的形体', () => {
  const list = lotuses(); for (let k = 0; k < 4; k++) assert.ok(list.filter((f) => f.hue === k).length > 60, LOTUS[k].toString(16)); assert.ok(list.filter((f) => f.kind === 0 && f.size >= .8).length > 60); assert.ok(POOL.deep < POOL.water - 1);
  scenes.false.b.root.traverse((o) => assert.doesNotMatch(o.name, /buddha|statue|monk|figure/));
});

test('离开时放干净', () => { for (const low of [false, true]) { const { b, scene } = scenes[low], things = new Set(), freed = new Set(); b.root.traverse((o) => { for (const r of [o.geometry, o.material]) if (r) { things.add(r); r.addEventListener('dispose', () => freed.add(r)); } }); b.dispose(); assert.equal(scene.children.length, 0); assert.equal(scene.userData.ground, undefined); assert.equal(freed.size, things.size); } });
test('房子分成会挖洞的和不会的两段：一片不多、一片不少，挡在镜头和访客中间的都在会挖洞的那一段', () => {
  const tri = [[0, 0, 0], [10, 0, 0], [0, 0, 30], [3, 1, 1]], g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(tri.flatMap(([x, y, z]) => [x, y, z, x + .5, y, z, x, y + .5, z])), 3)); g.setIndex(new T.BufferAttribute(Uint16Array.from({ length: 12 }, (_, i) => i), 1));
  const m = new T.Mesh(g, new T.MeshBasicMaterial()), hole = carve(m, new T.MeshBasicMaterial()), part = () => { const a = [...g.index.array], n = hole.open.geometry.drawRange.count; return [a.slice(0, n).filter((_, i) => i % 3 === 0).map((v) => v / 3), a.slice(n).filter((_, i) => i % 3 === 0).map((v) => v / 3)]; };
  hole.update({ x: 0, y: 0, z: 0 }, { x: 6, y: 1, z: 0 }, true); let [open, rest] = part(); assert.deepEqual([...open, ...rest].sort(), [0, 1, 2, 3]); assert.ok(open.includes(0) && open.includes(3) && rest.includes(2)); assert.equal(g.drawRange.start, open.length * 3); assert.equal(hole.open.visible, true);
  hole.update({ x: 0, y: 0, z: 30 }, { x: 6, y: 1, z: 30 }, true); [open, rest] = part(); assert.deepEqual(open, [2]); assert.equal(rest.length, 3);
  hole.update({ x: 0, y: 0, z: 99 }, { x: 6, y: 1, z: 99 }, false); assert.equal(g.drawRange.start, 0); assert.equal(hole.open.visible, false);
});
