// 他化自在天的画面：和共享地图对得上，地面的高低和 elevation 一样，送过来的宝物不挡人、不挡大殿、没有人形；一般 30 万面、手机 19 万面、绘制 60 次以内。
// 整个场景真的建一遍（不用浏览器、不用显卡），直接量三角形。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import './_browser-paths.js';
import { buildParanirmita, elevation, HALL, LAKES, FAR_FROM, SHORE, FLY_HIGH, SHRINES, KINDS } from '../shared/paranirmita.js';
import { walkable } from '../shared/room.js';

const T = await import('../public/vendor/three.module.min.js');
globalThis.fetch = async (u) => ({ ok: true, blob: async () => readFileSync(new URL('../public' + u, import.meta.url)) }); globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
const { armLength, orbit } = await import('../public/scene3d/geom.js'), { eyeLevel } = await import('../public/scene3d/pilgrims.js'), { buildScene, land } = await import('../public/scene3d/paranirmita-scene.js'), { createGifts, PLACES, WAIT } = await import('../public/scene3d/paranirmita-gifts.js'), { RINGS, RIM, layout } = await import('../public/scene3d/paranirmita-far.js'), { KIT, SIZE } = await import('../public/scene3d/paranirmita-vista-data.js'), { Builder, nearest } = await import('../public/scene3d/backdrop.js');
const w = buildParanirmita(), FREE = /^(sky|ground|glows|petals|flowers|bees|rides.*|gift-.*|backdrop.*)$/;
const clear = (x, z) => [[.15, .15], [-.15, .15], [.15, -.15], [-.15, -.15]].every(([a, b]) => walkable(x + a, z + b, w));
function triangles(o, each, top) {
  const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count, m = new T.Matrix4(), v = [0, 1, 2].map(() => new T.Vector3());
  for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) { if (o.isInstancedMesh) o.getMatrixAt(k, m); else m.identity(); m.premultiply(o.matrixWorld); for (let i = 0; i < n; i += 3) { for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(p, ix ? ix.getX(i + j) : i + j).applyMatrix4(m); if (Math.min(v[0].y, v[1].y, v[2].y) < top) each(...v); } }
}
const count = (b) => { let draws = 0, tris = 0; b.root.traverseVisible((o) => { if (!o.isMesh) return; draws++; const g = o.geometry; tris += (g.index?.count ?? g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry ? g.instanceCount : 1); }); return [draws, tris]; };

test('能走的地方，膝盖到头顶之间没有东西挡着；挡路的地方画面上都有东西；高物（flySolid）包住了建筑', async () => {
  for (const lowPower of [false, true]) {
    const b = await buildScene({ scene: new T.Scene(), renderer: null, lowPower }); b.root.updateMatrixWorld(true); const bad = new Map(), high = new Map(), hit = new Set(), p = new T.Vector3(), blocks = Object.entries(w.blocks).map(([k, q]) => { const xs = q.map((v) => v[0]), zs = q.map((v) => v[1]); return [k, Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]; });
    for (const at of lowPower ? [[0, 1.3, 178]] : [[0, 1.3, 178], [0, 8, -8], [120, 6, 30]]) {
      b.update(1000, new T.Vector3(...at)); b.root.traverseVisible((o) => { if (!o.isMesh || FREE.test(o.name)) return; triangles(o, (a, c, d) => {
        for (const v of [a, c, d]) { const h = v.y - elevation(v.x, v.z); if (h < 2) for (const [k, x0, x1, z0, z1] of blocks) if (!hit.has(k) && v.x > x0 && v.x < x1 && v.z > z0 && v.z < z1) hit.add(k); if (h > 6 && h < 40 && Math.hypot(v.x, v.z) < 206 && !/^swags/.test(o.name) && !w.flySolid.some((s) => Math.hypot(v.x - s.x, v.z - s.z) < s.r + 1 && h < s.high)) high.set(o.name, [v.x, h, v.z].map((q) => q.toFixed(1)).join()); }
        if (Math.min(a.y - elevation(a.x, a.z), c.y - elevation(c.x, c.z), d.y - elevation(d.x, d.z)) > 2.2 && a.distanceTo(c) < 4) return; const big = Math.max(a.distanceTo(c), c.distanceTo(d), d.distanceTo(a)), n = Math.min(80, Math.ceil(big / .35));
        for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { p.set(0, 0, 0).addScaledVector(a, i / n).addScaledVector(c, j / n).addScaledVector(d, (n - i - j) / n); const h = p.y - elevation(p.x, p.z); if (h > .5 && h < 1.95 && !bad.has(o.name) && walkable(p.x, p.z, w) && clear(p.x, p.z)) bad.set(o.name, [p.x, h, p.z].map((v) => v.toFixed(2)).join()); }
      }, 60); });
    }
    assert.deepEqual([...bad], [], '挡着人'); assert.deepEqual([...high], [], '飞会穿过'); assert.deepEqual(blocks.map((q) => q[0]).filter((k) => !hit.has(k)), []); b.dispose();
  }
});

test('画出来的地面和 elevation 差不到 13 厘米；材质里长花的高低用同一条式子', () => {
  for (const low of [false, true]) { const g = land(low), p = g.attributes.position, ix = g.index, v = [0, 1, 2].map(() => new T.Vector3()); let most = 0;
    for (let i = 0; i < ix.count; i += 3) { v.forEach((q, j) => q.fromBufferAttribute(p, ix.getX(i + j))); const x = (v[0].x + v[1].x + v[2].x) / 3, z = (v[0].z + v[1].z + v[2].z) / 3; if (Math.hypot(x, z) < 200) most = Math.max(most, Math.abs((v[0].y + v[1].y + v[2].y) / 3 - elevation(x, z))); }
    assert.ok(most < .13, String(most)); }
});

test('「他化」：站定了才送来，从宝殿的光里来，停在身边；走开、飞起来就收回去；没有人形、不写名字，不挡大殿也不挡镜头', () => {
  const at = { x: 0, y: elevation(0, 100) + 1.3, z: 100 }, g = createGifts([[0, 32, -30], [38, 20, 115], [-60, 15, 90], [90, 20, 60]], elevation), run = (s, p) => { for (let i = 0; i < s * 20; i++) g.step(.05, p); };
  run(WAIT - .3, at); assert.ok(g.items.every((o) => o.size === 0)); run(1.5, at); const o = g.items[0]; assert.ok(o.t > 0 && o.t < 1 && Math.hypot(o.x - at.x, o.z - at.z) > 1, '从远处过来');
  run(9, at); assert.ok(g.items.every((v) => v.t === 1)); for (const v of g.items) { const d = Math.hypot(v.x - at.x, v.z - at.z), a = Math.atan2(v.x - at.x, at.z - v.z) * 180 / Math.PI; if (v.kind === 'parasol') assert.ok(v.y > elevation(v.x, v.z) + 5); else assert.ok(d > 3 && d < 6.5 && Math.abs(a) > 30 && Math.abs(a) < 135, `${v.kind} ${a}`); }
  run(.5, { ...at, x: 9 }); assert.ok(g.items.some((v) => v.t > 0 && v.t < 1)); run(3, { ...at, x: 9 }); assert.ok(g.items.filter((v) => !v.on).length === 0 || g.home); g.step(.05, { ...at, x: 9, y: at.y + 20 }); assert.ok(g.items.every((v) => !v.on)); run(4, { ...at, x: 9, y: at.y + 20 }); assert.ok(g.items.every((v) => v.size === 0));
  assert.deepEqual([...new Set(PLACES.map((v) => v.kind))].sort(), ['lamp', 'parasol', 'wreath']);
  for (const f of readdirSync(new URL('../public/scene3d/', import.meta.url)).filter((f) => f.startsWith('paranirmita-'))) assert.doesNotMatch(readFileSync(new URL('../public/scene3d/' + f, import.meta.url), 'utf8'), /pilgrims|monk|avatar|aAnim|fillText/i, f); // 没有真人的影子、倒影、人形、文字
});

test('竖屏手机到达时，送来的莲灯整盏在画面里（至少 4 盏），不挡人、不挡路、不挡大殿的门；横屏的停法不变；转屏会重新送', () => {
  const x = 0, z = 178, y = elevation(x, z), at = { x, y: y + 1.3, z }, g = createGifts([[0, 32, -30], [38, 20, 115], [-60, 15, 90], [90, 20, 60]], elevation), run = (s, tall) => { for (let i = 0; i < s * 20; i++) g.step(.05, at, tall); };
  const spots = () => g.items.map((o) => [o.x, o.y, o.z].map((v) => +v.toFixed(3)));
  const view = (w, h) => { const c = new T.PerspectiveCamera(55, w / h, .075, 330), f = new T.Vector3(x, y + eyeLevel(6.6), z), p = orbit(f, 0, .155, 6.6); c.position.set(p.x, p.y, p.z); c.lookAt(f); c.updateMatrixWorld(); return (a, b, d) => new T.Vector3(a, b, d).project(c); }; // 和 realm.js 到达时的镜头一样
  const lamps = (P) => g.items.filter((o) => o.kind === 'lamp').map((o) => [[-.5, 0], [.5, 0], [0, .5], [0, -.4]].map(([a, b]) => P(o.x + a, o.y + b, o.z))).filter((q) => q.every((v) => Math.abs(v.x) < 1 && v.y < .8 && v.y > -.72 && v.z < 1)); // 下面是动作钮，上面是角上的钮
  run(9, false); const wide = spots(); for (const o of g.items) if (o.kind !== 'parasol') assert.ok(Math.abs(Math.atan2(o.x - x, z - o.z)) > .5); assert.equal(lamps(view(390, 844)).length, 0, '横屏的停法在竖屏上看不到，所以要另外排');
  run(12, true); assert.notDeepEqual(spots(), wide); assert.ok(g.items.every((o) => o.t === 1));
  for (const [w, h] of [[390, 844], [360, 800], [412, 915], [768, 1024]]) { const P = view(w, h), seen = lamps(P); console.log(`${w}×${h} 看得到 ${seen.length} 盏`); assert.ok(seen.length >= 4, `${w}×${h}：${seen.length}`);
    const man = P(x + .55, y + 1, z).x, door = P(HALL.x + 9, HALL.y + 10, HALL.z + 34).x; for (const q of seen) { const near = Math.min(...q.map((v) => Math.abs(v.x))); assert.ok(near > man && near > door, `${near}`); } }
  for (const o of g.items) if (o.kind !== 'parasol') { assert.ok(Math.abs(o.x) > 1.5 && Math.abs(o.x) < 4, '中间留着路'); assert.ok(z - o.z >= 3.9 && z - o.z < 10.5); }
  { const P = view(390, 844), rows = g.items.filter((o) => o.kind === 'lamp' && o.x > 0).map((o) => ({ top: P(o.x, o.y + .45, o.z).y, foot: P(o.x, o.y - .36, o.z).y, x: P(o.x, o.y, o.z).x })).sort((a, b) => a.foot - b.foot); console.log(rows.map((r) => `${r.x.toFixed(2)}：${r.foot.toFixed(3)}～${r.top.toFixed(3)}`).join('，')); for (let i = 1; i < rows.length; i++) assert.ok(rows[i].foot > rows[i - 1].top - .012, '一盏叠着一盏'); }
  run(12, false); assert.deepEqual(spots(), wide, '转回横屏，和原来一样');
});

test('远景：都在飞得到的地方外面，一重比一重高，北边低、大殿露得出来；贴图够细；下载 1.3 MB、手机 0.6 MB 以内', () => {
  assert.ok(RIM > FAR_FROM); assert.ok(RINGS.every((r, i) => !i || (r.r > RINGS[i - 1].r && r.y > RINGS[i - 1].y))); let most = 0;
  for (const low of [false, true]) { const b = new Builder(KIT, SIZE); layout(b, low); assert.ok(b.p.every(Number.isFinite) && b.uv.every((v) => v >= 0 && v <= 1)); assert.ok(b.triangles < 28000, String(b.triangles)); for (let i = 0; i < b.p.length; i += 3) { const [x, y, z] = b.p.slice(i, i + 3); assert.ok(Math.hypot(x, z) > FAR_FROM, `${x},${z}`); if (Math.abs(x / (z - 178)) < .13 && z < 0) most = Math.max(most, (y - 22.5) / Math.hypot(x, z - 178)); } }
  assert.ok(most < (HALL.y + 60 - 22.5) / 208, `正北太高：${most}`); // 大殿最上面一截衬着天
  const near = RIM - Math.max(...SHORE.map(([x, z]) => Math.hypot(x, z))); assert.ok(near > nearest(KIT, 'arcade', 1, { rows: 1080, blur: 2 }) * .9, String(near));
  for (const [end, down] of [['', 1.3e6], ['-half', .6e6]]) { const bytes = ['paranirmita-vista', 'traya-vista-clouds'].reduce((a, n) => a + statSync(new URL(`../public/textures/${n}${end}.webp`, import.meta.url)).size, 0); console.log(end || '一般', bytes, '字节'); assert.ok(bytes < down); }
});

test('跑得动：站在各处、飞起来，一般 30 万面、手机 19 万面、绘制 60 次以内；离开时放干净', async () => {
  for (const [lowPower, most] of [[false, 295000], [true, 186000]]) {
    const scene = new T.Scene(), t = performance.now(), b = await buildScene({ scene, renderer: null, lowPower }), ms = performance.now() - t, seen = []; let now = 0;
    for (const [x, z, up = 0] of [[0, 178], [0, 100], [0, 62], [0, -18], [45, 62], [LAKES[1][0] + 20, LAKES[1][1]], [100, 60], [88, 100], [47, 116], [-170, -10], [0, -190], [0, 90, FLY_HIGH - elevation(0, 90)], [150, -60, FLY_HIGH - elevation(150, -60)]]) {
      for (let i = 0; i < 120; i++) b.update(now += 100, new T.Vector3(x, elevation(x, z) + 1.3 + up, z)); const [draws, tris] = count(b); assert.ok(draws <= 60, String(draws)); assert.ok(tris <= most, `${x},${z}：${tris}`); seen.push(`${Math.round(tris)}（${draws} 次）`); }
    console.log(`${lowPower ? '手机' : '一般'}：各处 ${seen.join('、')} 面，建场景 ${Math.round(ms)} 毫秒`);
    // 整个场景里走一遍：站着，宝物真的画出来；走开就没有了（只测 createGifts 会漏掉场景没有叫它）
    const sent = () => { const n = {}; b.root.traverse((o) => { if (/^gift-/.test(o.name) && o.visible) n[o.name] = o.count; }); return n; }, stand = (s, x, z) => { for (let i = 0; i < s * 20; i++) b.update(now += 50, new T.Vector3(x, elevation(x, z) + 1.3, z)); };
    stand(9, 0, 178); assert.deepEqual(sent(), { 'gift-lamp': 8, 'gift-parasol': 1, 'gift-wreath': 2 }); for (const o of b.gifts.items) assert.ok(o.t === 1 && Math.hypot(o.x, o.z - 178) < 7);
    for (let i = 0; i < 60; i++) stand(.05, 0, 168 - i * .1); assert.deepEqual(sent(), {});
    const all = new Set(), freed = new Set(); b.root.traverse((o) => { for (const r of [o.geometry, o.material]) if (r) { all.add(r); r.addEventListener('dispose', () => freed.add(r)); } }); b.dispose(); assert.equal(scene.children.length, 0); assert.equal(freed.size, all.size);
  }
});

test('站在坡上的宝殿旁边，镜头不钻进殿里和台脚，镜头和人中间也不隔着殿', async () => {
  const b = await buildScene({ scene: new T.Scene(), renderer: null, lowPower: true }); let tried = 0; const bad = [];
  for (const o of SHRINES) { if (o.ring > 2) continue; const { w: W, d: D } = KINDS[o.kind], c = Math.cos(o.a), s = Math.sin(o.a), base = elevation(o.x, o.z) - .5;
    const inside = (x, y, z) => { const u = c * (x - o.x) - s * (z - o.z), v = s * (x - o.x) + c * (z - o.z), h = (y - base) / o.size, q = .3 * o.size - .35; return h > -4.6 && h < 12 && (o.kind === 'round' ? Math.hypot(u, v) < W * o.size + q : Math.abs(u) < W * o.size + q && Math.abs(v) < D * o.size + q); };
    for (let i = 0; i < 30; i++) for (const far of [10, 11, 12, 13, 15]) { const t = i / 15 * Math.PI, x = o.x + Math.cos(t) * far * o.size, z = o.z + Math.sin(t) * far * o.size; if (!walkable(x, z, w)) continue; const eye = { x, y: elevation(x, z) + 1.3, z };
      for (let k = 0; k < 16; k++) for (const pitch of [-.05, .15, .4]) { const yaw = k / 8 * Math.PI, arm = Math.min(8, Math.max(1.2, armLength(eye, yaw, pitch, 8, b.solids, .15))); tried++; // 从人到镜头，一段一段都不在殿里
        for (let j = 0; j <= 20; j++) { const a = arm * j / 20; if (inside(x + Math.sin(yaw) * Math.cos(pitch) * a, eye.y + Math.sin(pitch) * a, z + Math.cos(yaw) * Math.cos(pitch) * a)) { bad.push([o.kind, x, z, yaw, pitch].join()); break; } } } } }
  assert.ok(tried > 50000, String(tried)); assert.deepEqual(bad.slice(0, 4), [], String(bad.length)); b.dispose();
});
