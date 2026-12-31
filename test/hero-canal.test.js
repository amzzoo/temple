// 兜率天的八色琉璃渠、四门外涌水的宝花（#783 第 13 件），龙宫海边的思夷华树（第 16 件），须弥山的多罗树（第 18 件）：面数、绘制次数、时间；和场景里原来的对得上；接线的形状。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './_browser-paths.js';
import { BASIN, CANAL, FLOWER_AT, TOWER } from '../shared/tushita.js';
import { TREE } from '../shared/naga.js';

const S = '../public/scene3d/', T = await import('../public/vendor/three.module.min.js'), C = await import(S + 'canal-carve.js'), H = await import(S + 'canal-hero.js'), Y = await import(S + 'siyi-carve.js'), Z = await import(S + 'siyi-hero.js'), P = await import(S + 'naga-parts.js'), { gateFlower } = await import(S + 'tushita-forms.js'), { canals, WATER_Y } = await import(S + 'tushita-nature.js'), { WATER } = await import(S + 'naga-water.js'), { carve } = await import(S + 'tree-carve.js');
const timed = (f) => { const t = performance.now(), v = f(); assert.ok(performance.now() - t < 3000, '算太久'); return v; }, canal = [false, true].map((low) => timed(() => C.carve(low))), tree = [false, true].map((low) => timed(() => Y.carve(low)));
const good = (p) => { for (const a of Object.values(p)) for (const v of a) if (!Number.isFinite(v)) assert.fail('有坏数'); assert.ok(Math.max(...p.index) < p.position.length / 3); }, faces = (list) => list.reduce((n, o) => n + (o.visible ? o.geometry.index.count / 3 * o.count : 0), 0);
const hermite = (s, t) => { const u = 1 - t, a = [], g = []; for (const i of [0, 1]) { a.push(s.from[i] * (1 + 2 * t) * u * u + s.from[i + 2] * t * u * u + s.to[i] * t * t * (3 - 2 * t) - s.to[i + 2] * t * t * u); g.push(6 * t * u * (s.to[i] - s.from[i]) + s.from[i + 2] * u * (1 - 3 * t) + s.to[i + 2] * t * (3 * t - 2)); } const l = Math.hypot(...g); return { x: s.x + a[0], z: s.z + a[1], g: [g[0] / l, g[1] / l] }; }; // 和 canal-material.js 的顶点算式一样

test('渠一段不过 15,000 面，手机不过四分之一；两次画完', () => canal.forEach((made, low) => {
  for (const p of Object.values(made.parts)) good(p); assert.ok(made.stats.reach <= [15000, 3750][low], `${made.stats.reach}`); assert.ok(made.stats.bay <= made.stats.reach);
  const k = H.load(T, { low: !!low, slots: 3, made }); assert.equal(k.meshes.length, 2); k.place([]); assert.ok(k.meshes.every((o) => !o.visible)); k.place(H.REACHES.slice(3, 6)); assert.equal(faces(k.meshes), made.stats.reach * 3); k.place(H.REACHES.slice(0, 3)); assert.equal(faces(k.meshes), made.stats.reach * 3 + made.stats.bay); k.dispose();
}));
test('渠：八条都切满，段和段接得上，不偏离原来的线；照原来的宽；原来的水面都在渠沿里面；差不多不出挡路的圈', () => {
  for (let k = 0; k < CANAL.n; k++) { const own = H.REACHES.filter((s) => s.k === k), r = (p) => Math.hypot(p.x - TOWER.x, p.z - TOWER.z); assert.equal(own.filter((s) => s.bay).length, 1); assert.ok(Math.abs(r(hermite(own[0], 0)) - CANAL.to) < .02 && Math.abs(r(hermite(own.at(-1), 1)) - BASIN.r - .4) < .02); let jumps = 0;
    own.forEach((s, i) => { const L = Math.hypot(s.from[2], s.from[3]); assert.ok(L > 7 && L < 9, `一段 ${L} 米`); if (i) { const a = hermite(own[i - 1], 1), b = hermite(s, 0), d = Math.hypot(a.x - b.x, a.z - b.z); if (d > 1) jumps++; else { assert.ok(d < .02, `接缝 ${d}`); assert.ok(a.g[0] * b.g[0] + a.g[1] * b.g[1] > .9999); } }
      for (const t of [.25, .5, .75]) { const p = hermite(s, t); let best = 9; for (let j = 0; j <= 4000; j++) { const q = CANAL.from + (CANAL.to - CANAL.from) * j / 4000, a = (k + .5) / CANAL.n * Math.PI * 2 + CANAL.swirl * (q - 58) / (CANAL.to - CANAL.from); best = Math.min(best, Math.hypot(TOWER.x + Math.cos(a) * q - p.x, TOWER.z + Math.sin(a) * q - p.z)); } assert.ok(best < .05, `偏 ${best}`); } }); assert.equal(jumps, 1); } // 只在平桥那里断一次
  const p = canal[0].parts.reach.position; for (let i = 0; i < p.length; i += 3) assert.ok(Math.abs(p[i]) <= C.OUTER + 1e-6 && p[i + 2] > -.01 && p[i + 2] < 1.01);
  // 渠越往外越窄：原来的水（canals）投到每一段里量，都比渠沿的外边窄、比新的水面低；挡路的圈最多被渠沿探出一掌宽
  const wide = (r) => (CANAL.half * 1.22 + .1) / Math.hypot(1, r * CANAL.swirl / (CANAL.to - CANAL.from)) - .364, lip = C.OUTER - C.HALF, q = H.tuck(canals(Array(8).fill(0xffffff))).attributes.position, dots = H.REACHES.flatMap((s) => Array.from({ length: 21 }, (_, i) => hermite(s, i / 20))); let seen = 0;
  assert.ok(C.WATER > WATER_Y); for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i), r = Math.hypot(x - TOWER.x, z - TOWER.z); if (r < CANAL.gap[1] + 4) continue; let d = 9; for (const o of dots) d = Math.min(d, Math.hypot(o.x - x, o.z - z)); assert.ok(d < wide(r) + lip, `水露出来 ${d} ${wide(r) + lip}`); seen++; } assert.ok(seen > 200);
  for (let r = BASIN.r; r <= CANAL.to; r++) { const block = (CANAL.half * 1.22 + .6) / Math.hypot(1, r * CANAL.swirl / (CANAL.to - CANAL.from)); assert.ok(wide(r) + lip - block < .3, `${r} 探出 ${wide(r) + lip - block}`); assert.ok(wide(r) > .8); }
});
test('远的渠：八条两次画完，不过 11,500 面（原来的渠沿和珠 9,120）', () => { for (const low of [false, true]) { const k = H.loadFar(T, { low }); assert.equal(k.meshes.length, 2); assert.equal(k.meshes[0].count, H.REACHES.length); assert.equal(k.meshes[1].count, CANAL.n); assert.ok(faces(k.meshes) <= [11500, 5000][+low], `${faces(k.meshes)}`); k.place(H.REACHES.slice(0, 5)); assert.equal(k.meshes[1].count, 1); k.dispose(); } });
test('宝花：在四门外原来的地方；瓣尖对得上原来那一朵；水落到池里；三次画完', () => {
  assert.deepEqual(H.BLOOMS.map((b) => [b.x, b.z]), FLOWER_AT.map((p) => [...p])); const { flower: m } = C.spring(false), was = gateFlower({ smooth: false }, true); was.computeBoundingBox(); let r = 0, y = -9; const q = m.p[0]; for (let i = 0; i < q.length; i += 3) { r = Math.max(r, Math.hypot(q[i], q[i + 2])); y = Math.max(y, q[i + 1]); }
  assert.ok(Math.abs(r - was.boundingBox.max.x) < .7, `${r} ${was.boundingBox.max.x}`); assert.ok(Math.abs(y - was.boundingBox.max.y) < .6, `${y} ${was.boundingBox.max.y}`); assert.ok(C.BLOOM.foot < 5.8);
  canal.forEach((made, low) => { const k = H.loadBloom(T, { low: !!low, made }); assert.equal(k.meshes.length, 3); k.place([H.BLOOMS[2]]); assert.ok(faces(k.meshes) <= [22000, 5500][low], `${faces(k.meshes)}`); assert.equal(k.meshes.filter((o) => o.material.transparent).length, 1); k.dispose(); });
});
test('思夷华树：不过 40,000 面，手机约四分之一；四次画完；枝头和场景里那棵一样；树脚不出圈', () => {
  P.reseed(3); const old = P.tree().tips, B = Y.bones(); assert.equal(B.tips.length, old.length); old.forEach((o, i) => assert.ok(Math.hypot(o.x - B.tips[i].p[0], o.y - B.tips[i].p[1], o.z - B.tips[i].p[2]) < 1e-9));
  tree.forEach((made, low) => { for (const p of Object.values(made.parts)) good(p); const k = Z.load(T, { air: WATER, low: !!low, made }); assert.equal(k.meshes.length, 4); k.place(Z.SPOTS); assert.equal(faces(k.meshes), made.stats.faces); assert.ok(made.stats.faces <= [40000, 10000][low], `${made.stats.faces}`); for (const o of k.meshes) { assert.equal(o.material.transparent, false); if (!o.name.endsWith('wood')) assert.ok(!/discard/.test(o.material.fragmentShader)); } k.dispose(); const p = made.parts.wood.position; for (let i = 0; i < p.length; i += 3) if (p[i + 1] > 0 && p[i + 1] < 1.8) assert.ok(Math.hypot(p[i], p[i + 2]) <= TREE.r + .02, `${p[i + 1]} ${Math.hypot(p[i], p[i + 2])}`); });
});
test('圈得住：原来的花团都在圈里', () => { const [[cx, cy, cz, a, b, c]] = Z.BOXES; for (const t of Y.bones().tips) assert.ok(Math.abs(t.p[0] - cx) < a && Math.abs(t.p[1] + .1 - cy) < b && Math.abs(t.p[2] - cz) < c); assert.ok(cy - b < 0 && cy + b > 0); });
test('多罗树沿用行树的那一份：不过 40,000 面，手机约四分之一', () => { assert.ok(carve(false, 'tala').stats.faces <= 40000); assert.ok(carve(true, 'tala').stats.faces <= 10000); });

// ---------- 接进场景 ----------
const frames = (built, at, eye, n = 40, t0 = { t: 1000 }) => { const cam = new T.PerspectiveCamera(50, 16 / 9, .1, 1500); cam.position.set(...eye); cam.lookAt(...at); cam.updateMatrixWorld(); cam.updateProjectionMatrix(); const p = new T.Vector3(...at); for (let i = 0; i < n * 3; i++) built.update(t0.t += 16, p, cam); return cam; };
const settle = async (built, at, eye, t, until) => { for (let i = 0; i < 60; i++) { frames(built, at, eye, 12, t); if (until()) return frames(built, at, eye, 40, t); await new Promise((r) => setTimeout(r, 25)); } assert.fail(JSON.stringify(built.heroes.state())); };
const drawnFaces = (root) => { let n = 0; root.traverseVisible((o) => { if (!o.isMesh || !o.layers.mask || o.userData.depthOnly) return; const g = o.geometry; n += (g.index?.count ?? g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry ? g.instanceCount : 1); }); return Math.round(n); };
const { readFileSync } = await import('node:fs'); globalThis.fetch = async (full) => { const b = readFileSync(new URL('../public' + String(full).replace(/^.*\/public(?=\/)/, ''), import.meta.url)); return { ok: true, blob: async () => ({}), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; }; globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
const quiet = async (f) => { const w = console.warn, said = []; console.warn = (...a) => said.push(a.join(' ')); try { await f(); } finally { console.warn = w; } assert.deepEqual(said, []); };

test('兜率天：到齐以后换上新的远渠；身边 2 段、门外 1 朵换细的；整场不过上限；飞在宝宫旁边渠用远的；离开放干净', () => quiet(async () => {
  const { buildScene } = await import(S + 'tushita-scene.js');
  for (const lowPower of [false, true]) {
    const built = await buildScene({ scene: new T.Scene(), renderer: null, lowPower }), get = (n) => built.root.getObjectByName(n), t = { t: 1000 }, of = (k) => built.heroes.state().find((s) => s.key === k), most = lowPower ? 200000 : 380000;
    await settle(built, [0, 14, 231], [0, 17, 238], t, () => !get('curbs')); assert.equal(get('curb-beads'), undefined); assert.equal(get('canal-far').count, H.REACHES.length); assert.equal(get('canal-farBay').count, CANAL.n); assert.ok(of('八色渠') && of('宝花'));
    const s = H.REACHES.find((q) => q.k === 3 && q.bay), l = Math.hypot(s.from[2], s.from[3]), by = [s.x + s.from[3] / l * 4, 0, s.z - s.from[2] / l * 4];
    await settle(built, by, [by[0] + 4, 3, by[2] + 4], t, () => of('八色渠').on); const q = of('八色渠'); assert.equal(q.shown, lowPower ? 1 : 2); assert.equal(q.tier, lowPower ? 'mid' : 'hero'); assert.ok(q.faces <= (lowPower ? 5400 : 60100), `${q.faces}`); assert.ok(drawnFaces(built.root) + 6818 <= most, `${drawnFaces(built.root)}`);
    const F = H.BLOOMS[1]; await settle(built, [F.x + 9, 0, F.z + 12], [F.x + 12, 3, F.z + 17], t, () => of('宝花').on); assert.equal(of('宝花').shown, 1); assert.ok(drawnFaces(built.root) + 6818 <= most, `${drawnFaces(built.root)}`);
    // 贴着宝宫飞（离地 28 米以上）：渠只用远的
    await settle(built, [TOWER.x + 48, 34, TOWER.z], [TOWER.x + 54, 36, TOWER.z], t, () => !of('八色渠').on && !of('八色渠').shown);
    built.dispose();
  }
}));
test('龙宫：走近思夷华树换上高精度的，原来的不再画；镜头贴着花换成手机那一档，退开换回来', () => quiet(async () => {
  const { buildScene } = await import(S + 'naga-scene.js'), built = await buildScene({ scene: new T.Scene(), renderer: null, lowPower: false }), t = { t: 1000 }, { x, z } = TREE, of = () => built.heroes.state().find((s) => s.key === '思夷华树'), get = (n) => built.root.getObjectByName(n), at = [x + 4, 0, z + 5];
  await settle(built, at, [x + 6, 3, z + 11], t, () => of().on && of().w.every((w) => w === 1)); assert.equal(of().tier, 'hero'); assert.equal(get('tree').layers.mask, 0); assert.equal(get('blossom').layers.mask, 0); assert.ok(get('siyi-hero-bloom').visible); assert.ok(!get('siyi-less-bloom').visible); assert.ok(of().faces >= 39000);
  const tip = tree[0].crowds.bloom.at, eye = [tip[12] + x, tip[13] + 1.5, tip[14] + z + 1]; frames(built, at, eye, 60, t); assert.ok(!get('siyi-hero-bloom').visible); assert.ok(get('siyi-less-bloom').visible && get('siyi-hero-wood').visible);
  frames(built, at, [x + 6, 3, z + 14], 60, t); assert.ok(get('siyi-hero-bloom').visible && !get('siyi-less-bloom').visible); built.dispose();
}));
