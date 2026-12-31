// 净琉璃世界的画面：挡路的每一样画面上都有，能走的地方没有东西挡着；一般 30 万面、手机 20 万面、绘制 70 次以内；没有经文没写的东西。
// 整个场景真的建一遍（不用浏览器、不用显卡），直接量三角形。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import './_browser-paths.js';
import { buildVaidurya, elevation, CITY, HALO, THRONE, TERRACE, SUN, MOON, QUE, PAVILION, QUARTER } from '../shared/vaidurya.js';
import { walkable } from '../shared/room.js';

const T = await import('../public/vendor/three.module.min.js');
globalThis.fetch = async (u) => { throw Error('这一处不该下载东西：' + u); };
const { buildScene } = await import('../public/scene3d/vaidurya-scene.js'), F = await import('../public/scene3d/vaidurya-forms.js');
const w = buildVaidurya(), scene = new T.Scene(), before = scene.background, built = await buildScene({ scene, renderer: null, lowPower: false }), phone = await buildScene({ scene: new T.Scene(), renderer: null, lowPower: true });
const LIGHT = /^(sky|floor|net|beads|glow|aura|flame|ropes|far\d|mirror|emblem)$/;
const meshes = (b) => { const out = []; b.root.traverse((o) => { if (o.isMesh) out.push(o); }); return out; };
const faces = (o) => (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : o.geometry.isInstancedBufferGeometry ? o.geometry.instanceCount : 1);
function triangles(o, each) {
  const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count, m = new T.Matrix4(), v = [0, 1, 2].map(() => new T.Vector3()); o.updateWorldMatrix(true, false);
  for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) { if (o.isInstancedMesh) o.getMatrixAt(k, m); else m.identity(); m.premultiply(o.matrixWorld); for (let i = 0; i < n; i += 3) { for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(p, ix ? ix.getX(i + j) : i + j).applyMatrix4(m); each(...v); } }
}
const solid = meshes(built).filter((o) => !LIGHT.test(o.name));

test('面数和绘制次数：一般 30 万面、手机 20 万面、70 次以内（倒影里的粗城也算）', (t) => {
  for (const [b, most] of [[built, 300000], [phone, 200000]]) { const list = meshes(b), n = list.reduce((s, o) => s + faces(o), 0); t.diagnostic(`${n} 面 ${list.length} 件`); assert.ok(n > 100000 && n <= most - 12000, String(n)); assert.ok(list.length <= 40); } // 留 8000 面给人和出口的光
});

test('挡路的每一样，画面上同一个地方都有东西', () => {
  const found = Object.entries(w.blocks).filter(([k]) => !k.startsWith('edge')).map(([key, poly]) => { const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]); return { key, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), box: new T.Box2() }; }), q = new T.Vector2();
  for (const o of solid) triangles(o, (...vs) => { for (const v of vs) for (const b of found) if (v.x >= b.x0 && v.x <= b.x1 && v.z >= b.z0 && v.z <= b.z1) { const h = v.y - elevation(v.x, v.z); if (h > .2 && h < 5) b.box.expandByPoint(q.set(v.x, v.z)); } });
  for (const { key, x0, x1, z0, z1, box } of found) { assert.ok(!box.isEmpty(), key); const s = box.getSize(new T.Vector2()); assert.ok(Math.max(s.x / (x1 - x0), s.y / (z1 - z0)) >= .4, `${key} 画得太小 ${s.x.toFixed(1)}×${s.y.toFixed(1)}`); }
});

test('能走的地方没有东西挡在身上，脚下的地和 elevation 一样高', () => {
  const bad = new Map(), deep = (x, z) => [[.3, .3], [-.3, .3], [.3, -.3], [-.3, -.3], [0, 0]].every(([a, b]) => walkable(x + a, z + b, w));
  for (const o of solid) triangles(o, (a, b, c) => { const x = (a.x + b.x + c.x) / 3, z = (a.z + b.z + c.z) / 3, y = (a.y + b.y + c.y) / 3 - elevation(x, z); if (y > .45 && y < 1.7 && deep(x, z)) { const k = o.name; bad.set(k, [...(bad.get(k) || []), [x, y, z].map((v) => +v.toFixed(1))]); } });
  assert.deepEqual([...bad].map(([k, v]) => [k, v.length, [0, 1, 2].map((i) => `${Math.min(...v.map((p) => p[i]))}..${Math.max(...v.map((p) => p[i]))}`).join(" ")]), []);
  const ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0), ground = meshes(built).filter((o) => /^(floor|terrace)$/.test(o.name)); built.root.updateMatrixWorld(true); for (const o of ground) o.material = new T.MeshBasicMaterial({ side: T.DoubleSide });
  let n = 0; for (let x = -150; x < 56; x += 3.1) for (let z = -54; z < 55; z += 3.3) if (deep(x, z)) { const y = elevation(x, z); ray.set(new T.Vector3(x, y + 1.5, z), down); const h = ray.intersectObjects(ground)[0]; assert.ok(h && Math.abs(h.point.y - y) < .3, `${x.toFixed(1)},${z.toFixed(1)} ${y} ${h?.point.y}`); n++; } assert.ok(n > 500);
});

test('没有经文没写的东西；座空着；焰网是大圆，比日阁、月阁亮；日阁暖、月阁冷', () => {
  const src = readdirSync(new URL('../public/scene3d/', import.meta.url)).filter((f) => f.startsWith('vaidurya-')).map((f) => readFileSync(new URL('../public/scene3d/' + f, import.meta.url), 'utf8')).join('\n');
  assert.ok(!/name: '(pool|lotus|tree|bird|petal|music|statue|buddha|lamp-wheel|banner)/.test(src)); assert.ok(!meshes(built).some((o) => /pool|lotus|tree|bird|petal|statue|buddha|sign/.test(o.name)));
  let high = 0; for (const o of solid) if (o.name !== 'pavilion') triangles(o, (...vs) => { for (const v of vs) if (Math.abs(v.x - THRONE.x) < THRONE.hx && Math.abs(v.z) < THRONE.hz) high = Math.max(high, v.y); }); assert.ok(high > TERRACE.y + 1 && high < TERRACE.y + THRONE.high + .6, `座上 ${high}`);
  const flame = meshes(built).find((o) => o.name === 'flame'), b = new T.Box3().setFromObject(flame), s = b.getSize(new T.Vector3()); assert.ok(s.y > HALO.r * 1.7 && Math.abs(s.y / s.z - 1) < .25);
  { const seven = [['pavilion', 'gold'], ['moon', 'moon'], ['que', 'lapis'], ...QUARTER.map((k) => ['palace-' + k, k])]; for (const [name] of seven) assert.ok(meshes(built).some((o) => o.name === name), name); const c = seven.map(([, k]) => new T.Color(F.TREASURE[k].crystal)); for (let i = 0; i < 7; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(c[i].r - c[j].r, c[i].g - c[j].g, c[i].b - c[j].b) > .1, `${seven[i][0]} 和 ${seven[j][0]} 颜色太近`); }
  const hue = (k) => { const c = new T.Color(F.TREASURE[k].crystal); return c.r - c.b; }; assert.ok(hue('sun') > .3 && hue('moon') < -.1);
});

test('高低照共享地图：双阙、高阁、日月阁；城墙围成一圈；收掉以后场景和原来一样', () => {
  const top = (name) => { const o = meshes(built).find((m) => m.name === name); return new T.Box3().setFromObject(o).max.y; };
  assert.ok(Math.abs(top('que') - QUE.crown) < 2.5); assert.ok(Math.abs(top('pavilion') - PAVILION.top) < 3); assert.ok(Math.abs(top('sun') - SUN.top) < 3 && Math.abs(top('moon') - MOON.top) < 3);
  const wall = new T.Box3().setFromObject(meshes(built).find((m) => m.name === 'wall')); for (const v of [wall.max.x, wall.max.z, -wall.min.x, -wall.min.z]) assert.ok(v > CITY.half && v < CITY.half + CITY.thick + 1);
  built.update(1000, new T.Vector3(0, 2, 0), new T.PerspectiveCamera()); built.dispose(); phone.dispose(); assert.equal(scene.background, before); assert.equal(scene.userData.ground, undefined);
});
