// 九色鹿本生的画面（#794）：整个场景真的建一遍（不用浏览器、不用显卡），量面数、绘制次数；鹿走路时踩着地的蹄不滑；人、鹿站在该站的地方。
import { readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './_browser-paths.js';
import { BOW, DRINK, KING, RESCUE, RIVER, STROLL, land } from '../shared/deerking.js';

const T = await import('../public/vendor/three.module.min.js'), file = (u) => new URL(`../public${u}`, import.meta.url), asked = new Set();
globalThis.fetch = async (u) => { asked.add(u); const b = readFileSync(file(u)); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };
const { buildScene } = await import('../public/scene3d/deerking-scene.js'), { DRINKING } = await import('../public/scene3d/deerking-story.js'), S = {}, files = {};
for (const low of [false, true]) { asked.clear(); const scene = new T.Scene(); S[low] = { scene, b: await buildScene({ scene, renderer: null, lowPower: low }) }; files[low] = [...asked]; }
const cam = new T.PerspectiveCamera(), at = (x, y, z) => { cam.position.set(x, y, z); cam.updateMatrixWorld(true); return cam; }, tris = (o) => (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : Number.isFinite(o.geometry.instanceCount) ? o.geometry.instanceCount : 1);
const shown = (root) => { const l = []; root.traverseVisible((o) => { if (o.isMesh) l.push(o); }); return l; }, sum = (l) => l.reduce((s, o) => s + tris(o), 0);

test('五处都看过一遍：面数、绘制次数在规格里（连同画影子的那一格）', () => {
  // 和显卡真的收到的一样算：每处朝十二个方向看，镜头外面的整件不算（three 自己也这样剔），再加影子那一格
  const F = new T.Frustum(), M = new T.Matrix4(), ball = new T.Sphere(), inside = (o) => { if (!o.frustumCulled) return true; const g = o.boundingSphere || (o.geometry.boundingSphere || (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere)); return F.intersectsSphere(ball.copy(g).applyMatrix4(o.matrixWorld)); };
  for (const low of [false, true]) { const { b } = S[low]; let most = 0, calls = 0; for (const [x, z] of [[-42.6, -20.2], [-37, -20.8], [-20, -21.4], [-6.6, -11], [6.4, -4.8], [24.8, -3.2], [1.5, 11.6]]) { b.update(9000, null, at(x, 1.6, z)); b.root.updateMatrixWorld(true); const l = shown(b.root); b.story.cast(); const s = shown(b.root).filter((o) => o.castShadow), dark = sum(s); b.story.back(); const eye = new T.PerspectiveCamera(50, 16 / 9, .1, 420); eye.position.set(x, 1.6, z);
    for (let k = 0; k < 12; k++) { eye.rotation.y = k * Math.PI / 6; eye.updateMatrixWorld(true); F.setFromProjectionMatrix(M.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse)); const v = l.filter(inside); most = Math.max(most, sum(v) + dark); calls = Math.max(calls, v.length + s.length); } } console.log(low ? '手机' : '一般', '最多', Math.round(most), '面', calls, '次绘制（连影子）'); assert.ok(most < (low ? 180000 : 300000), `${low} ${most}`); assert.ok(calls <= 71, `${low} ${calls}`); }
});
test('要下载的东西：手机不拿近看的鹿；压缩后一共不到 1.5 MB', () => {
  assert.ok(files.false.includes('/models/deerking-deer-near.bin') && !files.true.includes('/models/deerking-deer-near.bin')); const size = (l) => l.reduce((s, u) => s + gzipSync(readFileSync(file(u))).length, 0) + statSync(file('/models/deerking-coat.webp')).size; assert.ok(size(files.false) < 1.2e6, `${size(files.false)}`); assert.ok(size(files.true) < .95e6, `${size(files.true)}`);
});
test('鹿绕圈走：踩着地的蹄一动不动（不到 1 厘米），走完回到喝水的地方，一直在让出来的圈里', () => {
  const a = S.false.b.story.deer.drink, C = a.C.stroll, q = new T.Quaternion(), v = new T.Vector3(), sub = 4, way = {}; assert.ok(Math.abs(C.n / 12 - DRINKING.find((p) => p[0] === 'stroll')[1]) < .2);
  for (let i = 0; i <= (C.n - 1) * sub; i++) { const [p, r, u] = a.play(C, i / sub); a.group.position.set(...[0, 1, 2].map((e) => C.m[p * 7 + e] + (C.m[r * 7 + e] - C.m[p * 7 + e]) * u)); a.group.quaternion.fromArray(C.m, p * 7 + 3).slerp(q.fromArray(C.m, r * 7 + 3), u); a.group.updateMatrixWorld(true); assert.ok(Math.hypot(a.group.position.x - STROLL.x, a.group.position.z - STROLL.z) < STROLL.r + .05); for (const n of ['fetL', 'fetR', 'fetHL', 'fetHR']) { a.bones[a.id.get(n)].getWorldPosition(v); (way[n] ||= []).push([v.x, v.y, v.z]); } }
  assert.ok(Math.hypot(a.group.position.x - DRINK.x, a.group.position.z - DRINK.z) < .05); for (const [n, l] of Object.entries(way)) { let from = null, worst = 0, still = 0; for (let i = 1; i < l.length; i++) { const step = Math.hypot(l[i][0] - l[i - 1][0], l[i][2] - l[i - 1][2]) * 12 * sub; if (step < .1) { from ??= l[i]; still++; worst = Math.max(worst, Math.hypot(l[i][0] - from[0], l[i][2] - from[2])); } else from = null; } assert.ok(worst < .01, `${n} 滑了 ${worst.toFixed(4)}`); assert.ok(still / l.length > .5, `${n} 踩地 ${still / l.length}`); }
});
test('溺人的两只手捉着角；水里的鹿露出背来；叩头的人头碰到地；王坐在车上的高座', () => {
  const { b } = S.false, s = b.story, p = new T.Vector3(); b.update(0, null, at(-20, 1.6, -21.4)); s.root.updateMatrixWorld(true); const where = (a, n) => a.bones[a.id.get(n)].getWorldPosition(p.clone()); const head = where(s.deer.wade, 'head'); for (const n of ['handL', 'handR']) { const h = where(s.people.rider, n); assert.ok(h.y > head.y && h.distanceTo(head) < .5, `${n} ${h.distanceTo(head)}`); }
  assert.ok(where(s.deer.wade, 'chest').y > RIVER.water && Math.abs(head.x - RESCUE.x) < 2); b.update(500, null, at(-6.6, 1.6, -11)); const low = where(s.people.bowed, 'head'); assert.ok(low.y - land(low.x, low.z) < .35 && Math.abs(low.x - BOW.x) < 3, `${low.y}`); assert.ok(where(s.people.king, 'hips').y - land(KING.x, KING.z) > 1.4);
});
test('动作跑三分钟，骨头里没有坏数字；离开时收干净', () => {
  for (const low of [false, true]) { const { b, scene } = S[low]; for (let t = 0; t < 180000; t += 370) b.update(t, null, at(-37 + t / 2600, 1.6, -18)); for (const a of b.story.all) for (const o of a.bones) { o.updateMatrixWorld(true); assert.ok(o.matrixWorld.elements.every(Number.isFinite), a.group.name); } b.dispose(); assert.equal(scene.children.length, 0); assert.equal(scene.userData.ground, undefined); }
});
