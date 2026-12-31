// 婆罗浮屠的画面（#778）：和共享地图对得上，能走的地方没有东西挡着，廊里的镜头不穿墙，浮雕不重样，跑得动。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './_browser-paths.js';
import { buildBorobudur, elevation, FLIGHTS, GALLERIES, ringAt } from '../shared/borobudur.js';
import { walkable } from '../shared/room.js';

const T = await import('../public/vendor/three.module.min.js');
const { buildScene, inside, morning, places } = await import('../public/scene3d/borobudur-scene.js');
const { spot, free, createView, ways } = await import('../public/scene3d/borobudur-view.js');
const { panels, CELLS } = await import('../public/scene3d/borobudur-relief.js');
const scene = new T.Scene(), built = await buildScene({ scene, renderer: null, lowPower: false }), w = buildBorobudur(), cam = new T.PerspectiveCamera(55, 16 / 9, .075, 420), NOT = /sky|mist|leaf|grass|grove/;
const whole = (b) => { cam.updateMatrixWorld(); b.cull.run(cam, null, true); return b; };
function triangles(o, each) {
  const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix.count, m = new T.Matrix4(), v = [0, 1, 2].map(() => new T.Vector3());
  for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) { if (o.isInstancedMesh) o.getMatrixAt(k, m); else m.identity(); for (let i = 0; i < n; i += 3) { for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(p, ix.getX(i + j)).applyMatrix4(m); each(...v); } }
}
whole(built); const monk = (o) => !!o && (o.name === 'bhikkhus' || monk(o.parent)); // 走动的比丘（borobudur-monks.test.js 另外查）
const solid = []; built.root.traverse((o) => { if (o.isMesh && !monk(o) && !NOT.test(o.name)) solid.push(o); });

test('能走的地方，膝盖到头顶之间没有东西挡着', () => {
  const bad = new Map(), p = new T.Vector3(), near = [[.06, .06], [-.06, .06], [.06, -.06], [-.06, -.06]];
  for (const o of solid) triangles(o, (a, b, c) => {
    const n = Math.min(240, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / .3));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
      p.set(0, 0, 0).addScaledVector(a, i / n).addScaledVector(b, j / n).addScaledVector(c, (n - i - j) / n); const h = p.y - elevation(p.x, p.z); if (h < .55 || h > 1.6 || !walkable(p.x, p.z, w) || near.some(([x, z]) => !walkable(p.x + x, p.z + z, w))) continue;
      if (!bad.has(o.name)) bad.set(o.name, [p.x, h, p.z].map((v) => v.toFixed(2)).join(','));
    }
  });
  assert.deepEqual([...bad], []);
});

test('脚下的地面和 elevation 差不到 14 厘米，没有破洞', () => {
  const bad = [], cell = new Map(), key = (x, z) => Math.floor(x / 2) + ',' + Math.floor(z / 2);
  for (const o of solid) if (/court|base|band|terraces|soil/.test(o.name)) triangles(o, (a, b, c) => { const t = [a.clone(), b.clone(), c.clone()], X = [a.x, b.x, c.x], Z = [a.z, b.z, c.z]; for (let i = Math.floor(Math.max(-76, Math.min(...X)) / 2); i <= Math.floor(Math.min(150, Math.max(...X)) / 2); i++) for (let j = Math.floor(Math.max(-76, Math.min(...Z)) / 2); j <= Math.floor(Math.min(76, Math.max(...Z)) / 2); j++) { const k = i + ',' + j; (cell.get(k) || cell.set(k, []).get(k)).push(t); } });
  const ray = new T.Ray(new T.Vector3(), new T.Vector3(0, -1, 0)), hit = new T.Vector3();
  const check = (x, z) => { if (!walkable(x, z, w)) return; const y = elevation(x, z); let top = -1e9; if ([[.03, 0], [-.03, 0], [0, .03], [0, -.03]].some(([a, b]) => elevation(x + a, z + b) !== y) && Math.abs(x) < 76) return; /* 正好在级的边上不量 */ ray.origin.set(x, y + .5, z); for (const t of cell.get(key(x, z)) || []) if (ray.intersectTriangle(...t, true, hit)) top = Math.max(top, hit.y); if (!(top > y - .14 && top < y + .12)) bad.push(`${x.toFixed(2)},${z.toFixed(2)} 地面 ${top.toFixed(2)}，应该 ${y.toFixed(2)}`); };
  for (let x = -74.3; x < 149; x += .83) for (let z = -74.1; z < 75; z += .67) check(x, z); for (const f of FLIGHTS) for (let i = 0; i < f.n; i++) for (const t of [-.3, .31]) { const a = f.a1 - (i + .5) * (f.a1 - f.a0) / f.n; check(a, t); check(-a, t); check(t, a); check(t, -a); }
  assert.deepEqual(bad, []);
});

test('窄廊和阶梯上的镜头：转到哪里都不出廊、不进墙，人看得到；沿着廊跑一圈、上阶梯也一样', () => {
  const at = []; for (const g of GALLERIES) { const m = (g.out + g.in) / 2; for (let t = -m; t <= m; t += 1.9) at.push([m, t], [-m, t], [t, m], [t, -m]); } for (let a = 27; a < 53; a += .7) at.push([a, 0], [-a, .3], [0, a], [-.3, -a]); let n = 0;
  for (const [x, z] of at) if (walkable(x, z, w)) for (let i = 0; i < 12; i++) for (const pitch of [-.2, .155, .6]) for (const dist of [2, 6.6, 12]) {
    const y = elevation(x, z), s = spot({ x, y, z }, i * Math.PI / 6, pitch, dist), where = `${[x, z, i, pitch, dist].join()} → ${[s.eye.x, s.eye.z].map((v) => v.toFixed(2)).join()}`; assert.ok(free(s.eye.x, s.eye.z, .1), where); n++;
    for (let k = 1; k < 8; k++) assert.ok(free(x + (s.eye.x - x) * k / 8, z + (s.eye.z - z) * k / 8, .02), '人和镜头之间隔着墙 ' + where); const h = s.eye.y - elevation(s.eye.x, s.eye.z); assert.ok(h >= .5 && h < 2.9, `高 ${h.toFixed(2)} ${where}`);
    const d = [s.at.x - s.eye.x, s.at.z - s.eye.z], e = [x - s.eye.x, z - s.eye.z], cos = (d[0] * e[0] + d[1] * e[1]) / (Math.hypot(...d) * Math.hypot(...e) || 1); assert.ok(cos > Math.cos(.66), '人出了画面 ' + where);
  }
  assert.ok(n > 5000); assert.equal(ways(20, 0), null); assert.equal(ways(56, 0), null); assert.equal(ways(47.5, 12).length, 2);
  for (const [r, wall] of [[20.2, 19.1], [14.1, 13.1]]) for (let a = 0; a < 6.28; a += .13) for (let i = 0; i < 16; i++) { // 圆台上：镜头不跑到高的那一层上面去，人没有被台边挡掉
    const x = r * Math.cos(a), z = r * Math.sin(a), yaw = i * Math.PI / 8, s = spot({ x, y: elevation(x, z), z }, yaw, .155, 6.6), e = s ? s.eye : { x: x + Math.sin(yaw) * 6, z: z + Math.cos(yaw) * 6 }, axis = Math.min(Math.abs(x), Math.abs(z)) < .9; if (!axis) assert.ok(Math.hypot(e.x, e.z) > wall + .2, [r, a, yaw].map((v) => v.toFixed(2)).join()); if (s) assert.ok(Math.hypot(s.eye.x - x, s.eye.z - z) > 1.7 && elevation(s.eye.x, s.eye.z) === elevation(x, z)); }
  const g = GALLERIES[0], m = (g.out + g.in) / 2, run = createView(); let ms = 0, last = null; const eye = { x: 0, y: 0, z: 0 }; // 沿着第一廊跑一圈，每秒 2.4 米
  for (let s = 0; s < 8 * m; s += .04) { const q = s % (8 * m), [x, z, yaw] = q < 2 * m ? [m, m - q, 0] : q < 4 * m ? [m - (q - 2 * m), -m, 1.571] : q < 6 * m ? [-m, -m + (q - 4 * m), 3.142] : [-m + (q - 6 * m), m, -1.571]; const y = elevation(x, z); Object.assign(eye, { x: x + Math.sin(yaw) * 6, y: y + 3, z: z + Math.cos(yaw) * 6 }); run(eye, { x, y: y + 2, z }, 2, { yaw, pitch: .155, dist: 6.6 }, 0, ms += 16.7); if (s > 2) { assert.ok(free(eye.x, eye.z, .08), [x, z, eye.x, eye.z].map((v) => v.toFixed(2)).join()); assert.ok(Math.hypot(eye.x - last.x, eye.z - last.z) < .3, '镜头跳了 ' + [x, z].map((v) => v.toFixed(1)).join()); } last = { ...eye }; }
  { const run = createView(), R = 20.2, path = []; for (let x = 32; x > R; x -= .04) path.push([x, 0, 1.571]); for (let a = 0; a < 6.28; a += .04 / R) path.push([R * Math.cos(a), -R * Math.sin(a), -a]); let yaw = 1.571; last = null; // 上到圆台，再绕第一圆台一圈（塔在左手边那样走也一样）
    for (const [x, z, to] of path) { const y = elevation(x, z); const off = Math.atan2(Math.sin(to - yaw), Math.cos(to - yaw)); yaw += off * .14; Object.assign(eye, { x: x + Math.sin(yaw) * 6, y: y + 3, z: z + Math.cos(yaw) * 6 }); run(eye, { x, y: y + 2, z }, 2, { yaw, pitch: .155, dist: 6.6 }, 0, ms += 16.7); if (last && Math.abs(off) < .2) /* 平常的镜头自己在转的时候不算 */ assert.ok(Math.hypot(eye.x - last.x, eye.z - last.z) < .45, '圆台上跳了 ' + [x, z].map((v) => v.toFixed(1)).join()); assert.ok(eye.y > elevation(eye.x, eye.z) + .4); if (x !== path[0][0]) last = { ...eye }; } }
  // 从阶梯转进廊、从廊转上阶梯：镜头经过路口，不抄近路穿墙
  for (const h of GALLERIES) for (const dir of [1, -1]) for (const down of [0, 1]) { const c = (h.out + h.in) / 2, legs = down ? [[c, dir * 9, 0], [c, 0, dir > 0 ? 0 : 3.142], [c - 5, 0, 1.571]] : [[c + 4.5, 0, 1.571], [c, 0, 1.571], [c, dir * 9, dir > 0 ? 3.142 : 0]], run = createView(); let yaw = legs[0][2]; last = null;
    for (let i = 1; i < 3; i++) { const [x0, z0] = legs[i - 1], [x1, z1, to] = legs[i], n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / .04); for (let j = 0; j <= n; j++) { const x = x0 + (x1 - x0) * j / n, z = z0 + (z1 - z0) * j / n, y = elevation(x, z), face = i === 1 && !down ? 1.571 : to; yaw += Math.atan2(Math.sin(face - yaw), Math.cos(face - yaw)) * .14; Object.assign(eye, { x: x + Math.sin(yaw) * 6, y: y + 3, z: z + Math.cos(yaw) * 6 }); run(eye, { x, y: y + 2, z }, 2, { yaw, pitch: .155, dist: 6.6 }, 0, ms += 16.7); if (last) { assert.ok(free(eye.x, eye.z, .05), '阶梯和廊之间 ' + [h.out, dir, down, x, z, eye.x, eye.z].map((v) => v.toFixed(2)).join()); assert.ok(Math.hypot(eye.x - last.x, eye.z - last.z) < .45, '跳了'); } if (j > 60 || i > 1) last = { ...eye }; } } }
});

test('在廊里只画自己这一环的两道墙，别的环不画', () => {
  assert.equal(inside(47.5, 7.5, 12), 0); assert.equal(inside(47.5, 7.5, 1), -1); assert.equal(inside(47.5, 9.2, 12), -1); assert.equal(inside(20, 17, 0), -1); assert.equal(ringAt(47.5, 12), 0);
  cam.position.set(47.5, 7.6, 12); cam.lookAt(47.5, 7.4, -20); cam.updateMatrixWorld(); scene.onBeforeRender(null, scene, cam); const on = built.root.children.filter((o) => /^band/.test(o.name) && o.visible).map((o) => o.name[4]); assert.deepEqual([...new Set(on)], ['0', '1']);
});

test('浮雕：四面开头各不相同，前后四格不重样；没有佛像，也没有人物', () => {
  const seen = new Set(); for (const [gallery, row] of [[0, 0], [0, 1], [1, 0], [2, 0], [3, 0], [0, 2], [1, 2]]) { const first = new Set(); for (let side = 0; side < 4; side++) for (const half of [1, -1]) { const names = panels(20, { gallery, row, side, half }).flatMap((p) => p.map((c) => c.name)); if (half > 0) first.add(names.slice(0, 2).join()); names.forEach((n, i) => { assert.ok(CELLS[n], n); seen.add(n); if (i) assert.ok(!names.slice(Math.max(0, i - 3), i).includes(n), `${gallery},${row},${side} 第 ${i} 格 ${names.slice(Math.max(0, i - 3), i + 1)}`); }); } assert.equal(first.size, 4, `${gallery},${row}`); }
  for (const n of ['conception', 'departure', 'turning', 'visit', 'tower']) assert.ok(seen.has(n), n);
  const p = places(); assert.equal(p.niche.length, 432); assert.equal(p.lattice.length, 56); assert.equal(p.square.length, 16); assert.equal(p.gate.length, 20); assert.equal(p.lion.length, 32); // 432 座小龛、72 座漏孔塔
  built.root.traverse((o) => assert.ok(!/buddha|figure|monk|statue|佛/i.test(o.name), o.name));
});

test('天跟着人走高慢慢亮：廊里还暗，上到圆台日出；再下来不会又变黑', async () => {
  const r = { shadowMap: {}, toneMappingExposure: 1 }, s = new T.Scene(), b = await buildScene({ scene: s, renderer: r, lowPower: true }).catch((e) => e); if (b instanceof Error) throw b; const go = (x, z, sec) => { for (let i = 0; i < sec * 30; i++) b.update(t += 33, new T.Vector3(x, elevation(x, z) + 1.6, z)); }; let t = 0;
  go(139, 0, 1); const dark = b.sun.intensity; assert.equal(dark, 0); go(47.5, 12, 20); const mid = b.dawn; assert.ok(mid > .1 && mid < .4, String(mid)); go(20.2, 0, 1); assert.ok(b.dawn < .7, '不是一下子亮的'); go(20.2, 0, 20); assert.equal(b.dawn, 1); assert.ok(b.sun.intensity > 3); go(47.5, 12, 5); assert.equal(b.dawn, 1); assert.equal(morning(-13), 0); b.dispose(); assert.equal(r.toneMappingExposure, 1);
});

test('跑得动：每个角度的三角面、绘制次数都在上限以内；离开时放干净', async () => {
  for (const [lowPower, most, aspect] of [[false, 320000, 16 / 9], [true, 200000, .5], [true, 200000, 16 / 9]]) {
    const s = new T.Scene(), b = await buildScene({ scene: s, renderer: null, lowPower }), c = new T.PerspectiveCamera(55, aspect, .075, b.far), F = new T.Frustum(); let top = [0], many = 0;
    for (const [x, z] of [[139, 0], [90, 0], [72, 0], [72, 72], [56, 20], [47.5, 0], [47.5, 12], [41.7, -20], [35.8, 0], [30, 8], [20.2, 0], [0, 20.2], [-14, 0], [9.4, 0]]) for (let i = 0; i < 8; i++) {
      const y = elevation(x, z), yaw = i * Math.PI / 4, f = new T.Vector3(x, y + 2, z); b.update(1000, f); c.position.set(x + Math.sin(yaw) * 6.5, y + 3, z + Math.cos(yaw) * 6.5); const v = createView()(c.position, f, 2, { yaw, pitch: .155, dist: 6.6 }, 0, 1); c.lookAt(v ? v.x : f.x, v ? v.y : f.y, v ? v.z : f.z); c.updateMatrixWorld(); s.onBeforeRender(null, s, c); F.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); let tris = 0, draws = 0;
      s.traverseVisible((o) => { if (!o.isMesh || o.isInstancedMesh && !o.count || o.frustumCulled && !F.intersectsObject(o)) return; draws++; tris += o.geometry.index.count / 3 * (o.isInstancedMesh ? o.count : 1); }); if (tris > top[0]) top = [tris, x, z, i]; many = Math.max(many, draws);
    }
    console.log(`${lowPower ? '手机' : '一般'}：最多 ${many} 次、${Math.round(top[0])} 面（${top.slice(1)}）`); assert.ok(many <= 70, String(many)); assert.ok(top[0] <= most, String(top));
    const all = new Set(), freed = new Set(); b.root.traverse((o) => { for (const r of [o.geometry, o.material]) if (r) { all.add(r); r.addEventListener('dispose', () => freed.add(r)); } }); b.dispose(); assert.equal(s.children.length, 0); assert.equal(freed.size, all.size); assert.equal(s.userData.ground, undefined); assert.equal(s.fog, null);
  }
});

test('换石构件的口子：别人的件朝 +Z、原点在底面中心，写一行就换上，摆放和数目不变', async () => {
  const { KIT, fit } = await import('../public/scene3d/borobudur-kit.js'), box = (t) => new t.BoxGeometry(.6, 1.4, 1).translate(0, .7, .2); const g = fit(box(T)); g.computeBoundingBox(); assert.ok(Math.abs(g.boundingBox.max.x - .7) < 1e-6 && Math.abs(g.boundingBox.min.y) < 1e-6, '脸转到朝 +X'); for (const k of ['uv', 'color', 'cell']) assert.ok(g.attributes[k], k);
  KIT.lion = KIT.square = { build: box, buildFar: box }; try { const s = new T.Scene(), b = whole(await buildScene({ scene: s, renderer: null, lowPower: true })); let n = 0, m = 0; b.root.traverse((o) => { if (o.name === 'lion' || o.name === 'lion-far') { n += o.count; assert.equal(o.geometry.attributes.position.count, 24); } if (o.name === 'square' || o.name === 'square-far') m += o.count; }); assert.equal(m, 16); assert.equal(n, 32); b.dispose(); } finally { delete KIT.lion; delete KIT.square; }
});

test('石构件的面数照单子（#733）；漏孔塔的孔是真的，有壁厚；没有 NaN', async () => {
  const C = await import('../public/scene3d/borobudur-carve.js'), most = { lattice: [2400, 160], gate: [6000, 300], niche: [900, 60], lion: [3500, 150], spout: [1200, 80] };
  for (const [k, list] of Object.entries(most)) for (const [i, n] of list.entries()) for (const more of k === 'lattice' ? [false, true] : [undefined]) { const g = C[k](!!i, more); assert.ok(g.index.count / 3 <= n, `${k} ${i ? '远' : '近'} ${g.index.count / 3} 面`); for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite), k); for (let q = 0, m = g.attributes.normal.array; q < m.length; q += 3) assert.ok(Math.abs(Math.hypot(m[q], m[q + 1], m[q + 2]) - 1) < .1, k + ' 有一处没有法线，会是一个白点'); if (i) continue;
    if (k === 'lattice') { const m = new T.Mesh(g, new T.MeshBasicMaterial()), y = (.935 + 1.335) / 2, a = Math.PI / 12, dir = new T.Vector3(-Math.cos(a), 0, -Math.sin(a)), hit = new T.Raycaster(new T.Vector3(3 * Math.cos(a), y, 3 * Math.sin(a)), dir).intersectObject(m)[0]; assert.ok(hit.distance > 3.5, '从孔里看得到对面的壁 ' + hit.distance); } }
});
