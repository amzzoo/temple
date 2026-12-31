// 唐招提寺的画面（#777）：和共享地图对得上，能走的地方没有东西挡着，地面和 elevation 一样高，跑得动。
// 整个场景真的建一遍（不用浏览器、不用显卡），直接量三角形。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './_browser-paths.js';
import { buildToshodaiji, elevation, XS, ZS, KONDO, KODO } from '../shared/toshodaiji.js';
import { walkable } from '../shared/room.js';

const T = await import('../public/vendor/three.module.min.js');
let asked = 0; globalThis.fetch = async () => { asked++; throw new Error('不用下载'); };
const { buildScene } = await import('../public/scene3d/toshodaiji-scene.js'), { SUN } = await import('../public/scene3d/toshodaiji-look.js');
const { armLength } = await import('../public/scene3d/geom.js');
const w = buildToshodaiji(), scenes = {}; for (const low of [false, true]) { const scene = new T.Scene(); scenes[low] = { scene, b: await buildScene({ scene, renderer: null, lowPower: low }) }; }
const AIR = ['sky', 'contact', 'tuft'], monk = (o) => !!o && (o.name === 'bhikkhus' || monk(o.parent)), solidOf = (b) => { const out = []; b.root.traverse((o) => { if (o.isMesh && !monk(o) && !AIR.includes(o.name)) out.push(o); }); return out; }; // 天、影、枯草不是挡路的东西；走动的比丘 toshodaiji-monks.test.js 另外查
function triangles(o, each) { // 每个三角形的世界坐标
  const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count, m = new T.Matrix4(), v = [0, 1, 2].map(() => new T.Vector3());
  for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
    if (o.isInstancedMesh) o.getMatrixAt(k, m); else m.identity(); m.premultiply(o.matrixWorld);
    for (let i = 0; i < n; i += 3) { for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(p, ix ? ix.getX(i + j) : i + j).applyMatrix4(m); each(...v); }
  }
}

test('共享地图里挡路的每一样，画面上同一个地方都有东西', () => {
  const found = Object.entries(w.blocks).filter(([k]) => !/Edge|Cheek|kondoFront|kondoBack|kondoSide/.test(k)).map(([key, poly]) => { const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]); return { key, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), box: new T.Box2() }; }), q = new T.Vector2(); // 台沿挡着是因为高，不是因为有东西
  for (const o of solidOf(scenes.false.b)) if (o.name !== 'land') triangles(o, (...vs) => { const x0 = Math.min(vs[0].x, vs[1].x, vs[2].x), x1 = Math.max(vs[0].x, vs[1].x, vs[2].x), z0 = Math.min(vs[0].z, vs[1].z, vs[2].z), z1 = Math.max(vs[0].z, vs[1].z, vs[2].z); if (Math.min(vs[0].y, vs[1].y, vs[2].y) > 6 || Math.max(vs[0].y, vs[1].y, vs[2].y) < .3) return; for (const f of found) if (x1 >= f.x0 && x0 <= f.x1 && z1 >= f.z0 && z0 <= f.z1) for (const v of vs) f.box.expandByPoint(q.set(Math.max(f.x0, Math.min(f.x1, v.x)), Math.max(f.z0, Math.min(f.z1, v.z)))); });
  for (const { key, x0, x1, z0, z1, box } of found) { assert.ok(!box.isEmpty(), key); const s = box.getSize(new T.Vector2()); assert.ok(Math.max(s.x / (x1 - x0), s.y / (z1 - z0)) >= .5, `${key} 画得太小 ${s.x.toFixed(1)}×${s.y.toFixed(1)}`); }
});

test('能走的地方，膝盖到头顶之间没有东西挡着（一般、手机都一样）', () => {
  const p = new T.Vector3(), near = [[.06, .06], [-.06, .06], [.06, -.06], [-.06, -.06]], fits = new Map(), ok = (x, z) => { const k = `${Math.round(x * 12)},${Math.round(z * 12)}`; if (!fits.has(k)) fits.set(k, walkable(x, z, w)); return fits.get(k) && walkable(x, z, w); }, bad = new Map();
  for (const low of [false, true]) for (const o of solidOf(scenes[low].b)) triangles(o, (a, b, c) => {
    const lo = Math.min(a.y, b.y, c.y), hi = Math.max(a.y, b.y, c.y); if (lo > 3.1 || hi < .4) return; const n = Math.min(120, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / .25));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
      p.set(0, 0, 0).addScaledVector(a, i / n).addScaledVector(b, j / n).addScaledVector(c, (n - i - j) / n); const h = p.y - elevation(p.x, p.z);
      if (h < .5 || h > 1.95 || !ok(p.x, p.z) || near.some(([x, z]) => !walkable(p.x + x, p.z + z, w))) continue; // 贴着边 6 厘米以内不算
      const k = `${low ? '手机' : '一般'} ${o.name}`; if (!bad.has(k)) bad.set(k, []); if (bad.get(k).length < 4) bad.get(k).push([p.x, h, p.z].map((v) => v.toFixed(2)).join(','));
    }
  });
  assert.deepEqual([...bad], []);
});

test('脚下的地面和 elevation 差不到 12 厘米，没有破洞', () => {
  for (const low of [false, true]) {
    const cell = new Map(), key = (x, z) => Math.floor(x / 2) + ',' + Math.floor(z / 2), wrong = [], F = Math.floor;
    for (const o of solidOf(scenes[low].b)) if (/land|floor|stone/.test(o.name)) triangles(o, (a, b, c) => { const x0 = Math.min(a.x, b.x, c.x), x1 = Math.max(a.x, b.x, c.x), z0 = Math.min(a.z, b.z, c.z), z1 = Math.max(a.z, b.z, c.z); if (x1 < -78 || x0 > 98 || z1 < -67 || z0 > 115) return; const t = [a.clone(), b.clone(), c.clone()]; for (let i = F(Math.max(-78, x0) / 2); i <= F(Math.min(98, x1) / 2); i++) for (let j = F(Math.max(-67, z0) / 2); j <= F(Math.min(115, z1) / 2); j++) { const k = i + ',' + j; (cell.get(k) || cell.set(k, []).get(k)).push(t); } });
    const ray = new T.Ray(new T.Vector3(), new T.Vector3(0, -1, 0)), hit = new T.Vector3(), look = (x, z) => { const y = elevation(x, z); let best = 9; for (const [p, q] of [[0, 0], [.06, .06], [-.06, -.06], [.06, -.06], [-.06, .06]]) { let top = -1e9; ray.origin.set(x + p, y + .45, z + q); for (const t of cell.get(key(x + p, z + q)) || []) if (ray.intersectTriangle(...t, false, hit)) top = Math.max(top, hit.y); if (Math.abs(top - y) < Math.abs(best)) best = top - y; } return best; };
    for (let x = -77.6; x < 97; x += .83) for (let z = -65.7; z < 113; z += .59) { if (!walkable(x, z, w)) continue; const d = look(x, z); if (Math.abs(d) > .12) wrong.push(`${x.toFixed(2)},${z.toFixed(2)} 差 ${d.toFixed(2)}`); }
    assert.ok(wrong.length < 6, `${low ? '手机' : '一般'} ${wrong.length} 处：${wrong.slice(0, 30).join('；')}`);
  }
});

test('下午的斜光照得进金堂前廊：廊里的地大半是亮的，八根柱的影子一条条落在石上', () => {
  const cast = solidOf(scenes.false.b).filter((o) => /^(kondo|court)-(wood|roof|wall|stone|reach)/.test(o.name) && o.castShadow), ray = new T.Raycaster(); const line = []; for (const o of cast) if (o.isInstancedMesh) o.computeBoundingSphere();
  for (let x = XS[0] + 1; x < XS[7] - 1; x += .2) { ray.set(new T.Vector3(x, KONDO.y + .05, ZS[4] - 1.2), SUN); ray.near = .02; line.push(ray.intersectObjects(cast, false).length ? 0 : 1); }
  const lit = line.reduce((a, b) => a + b) / line.length, bands = line.filter((v, i) => i && v && !line[i - 1]).length; assert.ok(lit > .55 && lit < .92, String(lit)); assert.ok(bands >= 6 && bands <= 8, `${bands} ${line.join('')}`);
});

test('镜头：门、廊、堂里转一圈，不钻进墙里', () => {
  const { b } = scenes.false, walls = solidOf(b).filter((o) => /-wall/.test(o.name)).map((o) => new T.Mesh(o.geometry, new T.MeshBasicMaterial({ side: T.DoubleSide }))), ray = new T.Raycaster(); let n = 0, cut = 0; const seen = [];
  for (const [x, z] of [[0, 93], [0, 48], [0, 40], [-9, 5.7], [9, 5.7], [0, 2], [9.4, -3], [0, -6], [0, -41], [-12, -44], [31.3, 25], [-31.3, 30], [22, 5.6]]) for (let yaw = 0; yaw < 6.28; yaw += .2) { const f = new T.Vector3(x, elevation(x, z) + 1.45, z), arm = armLength(f, yaw, .155, 6.6, b.solids, .15); if (arm < .6) continue; ray.set(f, new T.Vector3(Math.sin(yaw) * Math.cos(.155), Math.sin(.155), Math.cos(yaw) * Math.cos(.155))); ray.far = arm - .05; n++; if (ray.intersectObjects(walls)[0]) { cut++; seen.push(`${x},${z},${yaw.toFixed(1)}`); } }
  assert.ok(n > 250); assert.ok(cut <= n * .04, `${cut}/${n} ${seen.slice(0, 12).join(' ')}`);
});

test('金堂的三手先：第三跳由斜伸的尾垂木挑着，头伸出檐桁外，一层托一层到桁底；东塔还是两跳平伸', async () => {
  const { reach3, ODARUKI: o } = await import('../public/scene3d/toshodaiji-hall.js'), far = (g) => { g.computeBoundingBox(); return g.boundingBox; };
  for (const low of [false, true]) {
    const g = reach3(low), p = g.attributes.position, ray = new T.Raycaster(), m = new T.Mesh(g, new T.MeshBasicMaterial({ side: T.DoubleSide })), top = (z, x = 0) => { ray.set(new T.Vector3(x, 3, z), new T.Vector3(0, -1, 0)); return ray.intersectObject(m).map((h) => h.point.y); };
    assert.ok(Math.abs(far(g).max.z - o.nose) < .08, String(far(g).max.z)); const tip = Math.max(...top(o.at)); assert.ok(Math.abs(tip - 1.285) < .02, String(tip)); // 桁底 1.275
    const a = Math.max(...top(1.85)), b = Math.max(...top(1.35)); assert.ok(a < b - .2 && a < 1.0, `外低里高 ${a} ${b}`); const under = Math.min(...top(o.at)); assert.ok(under > .5 && under < .65, `第三跳底下只有尾垂木 ${under}`); assert.ok(p.count > 100);
  }
  assert.ok(far(reach3(true, 1, 1, 2)).max.z < 1.4);
});

test('跑得动；不用下载模型；只有叶子才挖洞；没有灯和像；离开时放干净', () => {
  assert.equal(asked, 0); assert.ok(KODO.y > 0);
  for (const [low, most] of [[false, 320000], [true, 200000]]) {
    const { b, scene } = scenes[low]; let draws = 0, tris = 0; b.root.traverse((o) => { if (!o.isMesh) return; draws++; tris += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); if (o.material.alphaTest) assert.match(o.name, /leaf|forest|hagi|tuft/); assert.doesNotMatch(o.name, /buddha|statue|lamp/); for (const v of o.geometry.attributes.position.array) if (!Number.isFinite(v)) assert.fail(o.name); });
    console.log(low ? '手机' : '一般', draws, Math.round(tris)); assert.ok(draws <= 45, `${draws} 次`); assert.ok(tris <= most, `${tris} 面`);
    const things = new Set(), freed = new Set(); b.root.traverse((o) => { for (const r of [o.geometry, o.material]) if (r) { things.add(r); r.addEventListener('dispose', () => freed.add(r)); } }); b.update(1000, { x: 0, z: 0 }); b.dispose(); assert.equal(scene.children.length, 0); assert.equal(scene.userData.ground, undefined); assert.equal(freed.size, things.size);
  }
});
