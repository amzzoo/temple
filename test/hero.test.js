// 靠近时换上高精度的一件（#783）：走近才取、到齐才换、照网点互补、走远放掉、取不到照旧、最多两件、守不住就降；试点（三道宝阶的栏楯）不伸进能走的地方
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../public/vendor/three.module.min.js';
import { STAIRS, buildTrayastrimsa } from '../shared/trayastrimsa.js';
import { walkable } from '../shared/room.js';
import './_browser-paths.js';

const { away, createHeroes, heroic, planted, solo } = await import('../public/scene3d/hero.js');
const { HERO_FRAG, HERO_MAX, HERO_VERT, heroUniforms } = await import('../public/scene3d/near-far.js');
const { buildStairs, LAYOUT, SLOPE } = await import('../public/scene3d/jeweled-stairs.js');
const { TILES, carve } = await import('../public/scene3d/stairs-carve.js');
const { FULL, build } = await import('../public/scene3d/stairs-hero.js');

const settle = () => new Promise((r) => setTimeout(r, 5));
const plane = (n) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 9), 3)); return new T.Mesh(g, new T.MeshBasicMaterial()); }; // n 个面
function piece(log, over = {}) {
  return { key: over.key ?? '件', spots: over.spots ?? [{ x: 0, y: 0, z: 0, boxes: [[0, 0, 0, 1, 1, 1]] }], preload: 40, near: 10, far: 14, free: 60, fade: 200, tiers: { hero: { slots: 1, faces: 1000 }, mid: { slots: 1, faces: 200 } }, ...over,
    load: over.load ?? (async ({ tier, slots }) => { log.push(['load', tier, slots]); return { meshes: [plane(tier === 'hero' ? 1000 : 200)], place: (s) => log.push(['place', ...s.map((q) => q.x)]), dispose: () => log.push(['dispose', tier]) }; }) };
}
const walk = (h, step = 16) => { let t = 1000; return async (x, ms, z = 0) => { for (let k = 0; k < ms; k += step) { h.update(t += step, { x, y: 0, z }); if (k % (step * 20) === 0) await settle(); } await settle(); }; };

test('走近才取；场景到齐以前不取；换上是慢慢换，走远换回，再远放掉；中间来回走不会跳', async () => {
  const log = [], root = new T.Scene(); let open; const h = createHeroes({ root, after: new Promise((r) => { open = r; }) }), go = walk(h); h.add(piece(log));
  await go(20, 500); assert.deepEqual(log, [], '场景还没到齐'); open(); await settle();
  await go(50, 500); assert.deepEqual(log, [], '还远'); await go(30, 600); assert.equal(log[0][0], 'load'); assert.equal(h.uniforms.uHeroN.value, 0, '取到了，还没走近，不换'); assert.equal(h.state()[0].state, 'ready');
  const w = () => (h.uniforms.uHeroN.value ? h.uniforms.uHeroAt.value[0].w : 0); let top = 0, last = 0, t = 1e6; h.update(t, { x: 9, y: 0, z: 0 });
  for (let k = 0; k < 40; k++) { h.update(t += 16, { x: 9, y: 0, z: 0 }); assert.ok(w() >= last && w() - last < .1, '一格最多换一点'); last = w(); top = Math.max(top, last); } assert.equal(top, 1);
  for (let k = 0; k < 60; k++) { h.update(t += 16, { x: 9 + k % 2 * 4, y: 0, z: 0 }); assert.equal(w(), 1, '10 到 14 米之间来回走，不换回去'); }
  for (let k = 0; k < 60; k++) h.update(t += 16, { x: 16, y: 0, z: 0 }); assert.equal(w(), 0); assert.equal(log.filter((l) => l[0] === 'dispose').length, 0, '换回去了，还留着');
  for (let k = 0; k < 40; k++) h.update(t += 16, { x: 70, y: 0, z: 0 }); assert.deepEqual(log.at(-1), ['dispose', 'hero']); assert.equal(root.children.length, 0); h.dispose();
});

test('取不到：一直用原来的，不丢出错误，最多试三次；离开时还在取的不会再放进来', async () => {
  const root = new T.Scene(); let asked = 0; const h = createHeroes({ root }), go = walk(h), warn = console.warn; console.warn = () => {}; await settle();
  h.add(piece([], { load: async () => { asked++; throw new Error('404'); } }));
  try { for (let i = 0; i < 6; i++) { await go(5, 400); await go(80, 400); } } finally { console.warn = warn; } assert.equal(asked, 3); assert.equal(h.uniforms.uHeroN.value, 0); assert.equal(root.children.length, 0); h.dispose();
  let give; const log = [], g = createHeroes({ root }), on = walk(g); await settle(); g.add(piece(log, { load: () => new Promise((r) => { give = r; }) })); await on(5, 400); g.dispose(); give({ meshes: [plane(1)], place() {}, dispose: () => log.push('放掉') }); await settle(); assert.deepEqual(log, ['放掉']); assert.equal(root.children.length, 0);
});

test('同时最多两件；面数超过就用低一档，还不行就不用；手机从中档开始', async () => {
  const names = (h) => h.state().map((s) => (s.state === 'ready' ? s.tier : '-')).join(), run = async (opt, scene, many = 1) => {
    const root = new T.Scene(); root.add(plane(scene)); const h = createHeroes({ root, ...opt }), go = walk(h); await settle(); for (let i = 0; i < many; i++) h.add(piece([], { key: 'k' + i, spots: [{ x: i, y: 0, z: 0, boxes: [[i, 0, 0, .4, 1, 1]] }] })); await go(0, 900); const out = names(h); h.dispose(); return out;
  };
  assert.equal(await run({ most: 5000 }, 100, 3), 'hero,hero,-'); assert.equal(await run({ most: 5000 }, 4500), 'mid'); assert.equal(await run({ most: 5000 }, 4900), '-'); assert.equal(await run({ most: 5000, lowPower: true }, 100), 'mid');
});

test('两个名额都占着、又都没在用：更近的一件来了，最远的那件让出来；正在用的不赶走', async () => {
  const at = (x) => [{ x, y: 0, z: 0, boxes: [[x, 0, 0, .4, 1, 1]] }], h = createHeroes({ root: new T.Scene() }), go = walk(h), on = () => h.state().filter((s) => s.state === 'ready').map((s) => s.key).join(); await settle();
  h.add(piece([], { key: '远树', spots: at(0) })); h.add(piece([], { key: '近树', spots: at(10) })); h.add(piece([], { key: '花', spots: at(60) }));
  await go(22, 900); assert.equal(on(), '远树,近树'); await go(45, 900); assert.equal(on(), '近树,花', '树还没远到要放，花也进得来'); await go(30, 900); assert.equal(on(), '近树,花', '回来一半，不来回换');
  const g = createHeroes({ root: new T.Scene() }), run = walk(g), log = []; await settle(); g.add(piece(log, { key: '甲', far: 30, spots: at(0) })); g.add(piece(log, { key: '乙', far: 30, spots: at(1) })); g.add(piece([], { key: '丙', spots: at(40) }));
  await run(0, 900); await run(26, 900); assert.deepEqual(g.state().map((s) => s.state), ['ready', 'ready', 'idle'], '甲乙还换着，不放'); assert.ok(!log.some((l) => l[0] === 'dispose')); h.dispose(); g.dispose();
});

test('换上以后画面变慢就降一档，降了不再升回去；场景后来变重也一样', async () => {
  const log = [], root = new T.Scene(), h = createHeroes({ root }); await settle(); h.add(piece(log)); let t = 0; const at = (x) => ({ x, y: 0, z: 0 }), run = async (x, ms, n) => { for (let i = 0; i < n; i++) { h.update(t += ms, at(x)); if (i % 20 === 0) await settle(); } await settle(); };
  await run(20, 16, 120); await run(5, 16, 40); assert.equal(h.state()[0].tier, 'hero'); await run(5, 40, 200); assert.equal(h.state()[0].tier, 'mid', '每一格从 16 毫秒变成 40'); await run(5, 16, 300); assert.equal(h.state()[0].tier, 'mid');
  const big = plane(379900); root.add(big); await run(5, 16, 200); assert.equal(h.uniforms.uHeroN.value, 0); root.remove(big); await run(5, 16, 200); assert.equal(h.uniforms.uHeroN.value, 0); h.dispose();
});

test('网站一秒只画 30 格：刚到就换上的、紧接着又换上的，还没量满 40 格，也不当成变慢；真的慢了才降', async () => {
  const log = [], h = createHeroes({ root: new T.Scene() }), next = [{ x: 14, y: 0, z: 0, boxes: [[14, 0, 0, 1, 1, 1]] }]; await settle(); h.add(piece(log)); h.add(piece(log, { key: '旁边', spots: next }));
  let t = 0; const run = async (x, ms, n) => { for (let i = 0; i < n; i++) { h.update(t += ms, { x, y: 0, z: 0 }); if (i % 4 === 0) await settle(); } await settle(); }, now = () => h.state().map((p) => [p.tier, p.on]);
  await run(3, 33.4, 20); assert.deepEqual(now(), [['hero', true], ['hero', false]]); await run(7, 33.4, 150); assert.deepEqual(now(), [['hero', true], ['hero', true]], '一格一直是 33 毫秒');
  await run(7, 60, 150); assert.deepEqual(now().map((p) => p[0]), ['mid', 'mid'], '变成 60 毫秒'); h.dispose();
});

test('成组的：只换最近的几段，人走动时换位，同一段不会画两次', async () => {
  const spots = Array.from({ length: 30 }, (_, i) => ({ x: i * 2, y: 0, z: 0, boxes: [[i * 2, 0, 0, .9, 1, 1]] })), log = [], h = createHeroes({ root: new T.Scene() }), go = walk(h); await settle();
  h.add(piece(log, { spots, tiers: { hero: { slots: 4, faces: 10 } } })); const now = () => h.uniforms.uHeroAt.value.slice(0, h.uniforms.uHeroN.value).filter((v) => v.w === 1).map((v) => v.x).sort((a, b) => a - b);
  await go(21, 1200); assert.deepEqual(now(), [18, 20, 22, 24]); await go(41, 1500); assert.deepEqual(now(), [38, 40, 42, 44]);
  for (let x = 41; x > 10; x -= .1) { h.update(1e6 - x * 1000, { x, y: 0, z: 0 }); const n = h.uniforms.uHeroN.value, xs = h.uniforms.uHeroAt.value.slice(0, n).map((v) => v.x); assert.equal(new Set(xs).size, n); assert.ok(n <= 6); } h.dispose(); assert.equal(h.uniforms.uHeroN.value, 0);
});

test('两边的着色器互补：同一点只有一边画；材质加上以后是不同的程序', () => {
  const old = /#else\s+if\(vHero>0\.&&(.+)<vHero\) discard;/.exec(HERO_FRAG.body)[1], fine = /#ifdef HERO\s+if\(vHero<1\.&&(.+)>=vHero\) discard;/.exec(HERO_FRAG.body)[1]; assert.equal(old, fine); assert.ok(HERO_VERT.head.includes(`[${HERO_MAX}]`));
  const u = heroUniforms(), m = heroic(new T.MeshStandardMaterial(), u), s = { uniforms: {}, vertexShader: '#include <project_vertex>', fragmentShader: '#include <clipping_planes_fragment>' }; m.onBeforeCompile(s);
  assert.ok('HERO' in m.defines && s.uniforms.uHeroAt === u.uHeroAt && s.vertexShader.includes('vHero=0.') && s.fragmentShader.includes('discard')); assert.notEqual(m.customProgramCacheKey(), new T.MeshStandardMaterial().customProgramCacheKey());
  const g = new T.Group(), part = new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial()); part.position.y = 5; g.add(part); const k = solo(() => g, { x: 10, y: 1, z: 20, turn: 1 }, u); // 每个网格的原点都在这一件的脚下，圈得到
  assert.deepEqual(k.meshes[0].position.toArray(), [10, 1, 20]); k.meshes[0].geometry.computeBoundingBox(); assert.equal(k.meshes[0].geometry.boundingBox.min.y, 4.5); k.place([]); assert.equal(k.meshes[0].visible, false); k.dispose();
});

test('很重的那一件（昼度树）在旁边时只留它：别的换回去、放掉，走远了别的再回来', async () => {
  const root = new T.Scene(), h = createHeroes({ root }); await settle(); const spot = (x) => ({ spots: [{ x, y: 0, z: 0, boxes: [[x, 0, 0, 1, 1, 1]] }] }), at = (x) => ({ x, y: 0, z: 0 }); let t = 0;
  const run = async (x, n) => { for (let i = 0; i < n; i++) { h.update(t += 16, at(x)); if (i % 20 === 0) await settle(); } }, on = () => h.state().filter((s) => s.shown).map((s) => s.key).join();
  h.add(piece([], { key: '树', ...spot(0) })); h.add({ ...piece([], { key: '重', ...spot(48) }), alone: true, near: 12, far: 16, preload: 44 }); await run(0, 120); assert.equal(on(), '树'); await run(6, 200); assert.equal(on(), '', '重的开始取了，树先换回去'); assert.equal(h.state()[0].state, 'idle');
  await run(40, 200); assert.equal(on(), '重'); await run(2, 260); assert.equal(on(), '树'); h.dispose();
});

test('种下去的（行树）：一棵一个 spot，只圈树脚；只有一棵的，换完了原来的不再送，换回来照旧', async () => {
  const P = planted({ key: 'k', file: 'tree-hero.js', form: 'tala', own: { peek: { value: new T.Vector4() } }, spots: [{ x: 1, y: 2, z: 3, turn: 0, scale: [1, 1, 1], pair: 2 }], tiers: { mid: { slots: 1, faces: 1 } } }); assert.deepEqual(P.spots[0].boxes, [[1, 2, 3, .05, .05, .05]]); assert.equal(P.saves, undefined);
  const old = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial()), one = planted({ key: 'd', file: 'tree-hero.js', form: 'tala', own: {}, spots: [{ x: 0, y: 0, z: 0 }], was: () => [old] }); assert.equal(one.saves(), 12);
  const kit = await one.load({ tier: 'mid', slots: 1, uniforms: heroUniforms(), away: async (file, name, ...a) => (await import('../public/scene3d/' + file))[name](...a, 16) }); kit.full(true); assert.equal(old.layers.mask, 0); kit.full(false); assert.equal(old.layers.mask, 1); kit.full(true); kit.dispose(); assert.equal(old.layers.mask, 1);
  const root = new T.Scene(); root.add(old); const { prepass } = await import('../public/scene3d/prepass.js'); old.renderOrder = 1; prepass(root); assert.ok(root.children.length > 1, '有替身'); // 名字一样开头，会一起圈到：收起来、放回来，本尊都要在
  const two = planted({ key: 'd', file: 'tree-hero.js', form: 'tala', own: {}, spots: [{ x: 0, y: 0, z: 0 }], was: () => [...root.children] }), k2 = await two.load({ tier: 'mid', slots: 1, uniforms: heroUniforms(), away: async (file, name, ...a) => (await import('../public/scene3d/' + file))[name](...a, 16) });
  assert.equal(two.saves(), 12); k2.full(true); assert.equal(old.layers.mask, 0); k2.full(false); assert.equal(old.layers.mask, 1, '换回来还看得见'); k2.dispose();
});

// ---------- 试点：三道宝阶的栏楯 ----------
const stairs = await buildStairs({}), hero = stairs.hero, made = { hero: carve('hero', { BAY: LAYOUT.BAY, SLOPE }), mid: carve('mid', { BAY: LAYOUT.BAY, SLOPE }) }, tiers = { hero: made.hero.fine, mid: made.mid.fine }, count = (a) => a.index.length / 3;

test('每一间圈到的刚好是这一间原来的那几件；踏步不受影响；断口的望柱也有', () => {
  const m = new T.Matrix4(), inside = (x, y, z) => hero.spots.filter(({ boxes }) => boxes.some(([a, b, c, d, e, f]) => Math.abs(x - a) < d && Math.abs(y - b) < e && Math.abs(z - c) < f)), got = new Map(hero.spots.map((s) => [s, {}]));
  for (const o of stairs.group.children) { const kind = /^stairs-(\w+)$/.exec(o.name)?.[1]; if (!kind) continue; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); const [x, y, z] = m.elements.slice(12), s = inside(x, y, z); if (!/curb|post|bar|coping|newel/.test(kind)) assert.equal(s.length, 0, kind); else { assert.ok(s.length <= 1); for (const q of s) got.get(q)[kind] = (got.get(q)[kind] ?? 0) + 1; } } }
  for (const [s, n] of got) assert.deepEqual([n.curb, n.bar, n.coping, n.post ?? 0, n.newel ?? 0], [1, 1, 1, s.post === null ? 0 : 1, s.newels.length], JSON.stringify(s)); assert.ok(hero.spots.length > 250);
});

test('高精度的不伸进能走的地方：每一间的每一个点，和原来的一样离开走道', async () => {
  const world = buildTrayastrimsa(), { x0, x1, half, lanes } = STAIRS, m = new T.Matrix4(), v = new T.Vector3();
  for (const tier of ['hero', 'mid']) {
    const kit = await build({ tier, slots: hero.spots.length, uniforms: { peek: { value: new T.Vector4() } }, lowPower: false, away: async () => ({ ...made[tier], plain: null }) }); kit.place(hero.spots);
    for (const o of kit.meshes) { const p = o.geometry.attributes.position, seen = new Set(), pts = []; for (let k = 0; k < p.count; k++) { const key = [p.getX(k), p.getZ(k)].map((q) => Math.round(q * 100)).join(); if (!seen.has(key)) { seen.add(key); pts.push(k); } }
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); for (const k of pts) { v.fromBufferAttribute(p, k).applyMatrix4(m); if (v.x > x1 - .001) continue; assert.ok(!(v.x > x0 && lanes.some((l) => Math.abs(v.z - l.z) < half + .005)), `${o.name} ${v.x},${v.z}`); if (!(i % 5)) assert.ok(!(walkable(v.x - .002, v.z, world) && walkable(v.x + .002, v.z, world)), `${o.name} 挡在 ${v.x.toFixed(2)},${v.z.toFixed(2)}`); } } }
    kit.dispose();
  }
});

test('面数：一间是原来的 8 到 12 倍，手机的一档 3 倍左右；登记的面数不少报；外框和原来的一样大，面都朝外', () => {
  const by = Object.fromEntries(stairs.group.children.map((o) => [o.name, o.geometry])), n = (g) => g.attributes.position.count / 3, was = ['curb', 'bar', 'coping', 'post'].reduce((s, k) => s + n(by['stairs-' + k]), 0), of = (t) => count(tiers[t].bay) + count(tiers[t].post);
  console.log('一间', was, '→', of('hero'), '/', of('mid'), '；望柱', n(by['stairs-newel']), '→', count(tiers.hero.newel), '/', count(tiers.mid.newel)); assert.ok(of('hero') > was * 8 && of('hero') < was * 12); assert.ok(of('mid') < was * 4);
  for (const t of ['hero', 'mid']) { const { slots, faces } = hero.tiers[t]; const full = t === 'hero' ? FULL : slots; assert.ok(full * of(t) + (slots - full) * of('mid') + 3 * count(tiers[t].newel) <= faces, t); }
  const box = (g) => { g.computeBoundingBox(); return g.boundingBox; }, size = (a) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(a.position, 3)); return box(g); };
  for (const t of ['hero', 'mid']) for (const [k, names] of [['bay', ['curb', 'bar', 'coping']], ['post', ['post']], ['newel', ['newel']]]) { const b = new T.Box3(); for (const q of names) b.union(box(by['stairs-' + q])); const c = size(tiers[t][k]); for (const q of ['x', 'y', 'z']) { assert.ok(Math.abs(c.min[q] - b.min[q]) < .015 && Math.abs(c.max[q] - b.max[q]) < .015, `${t} ${k} ${q} ${c.min[q]}..${c.max[q]} / ${b.min[q]}..${b.max[q]}`); } }
  // 朝外：整个形体里，每一片照自己的法线走一点，离开的是实心（体积为正），而且顶点的法线和面同一边
  for (const t of ['hero', 'mid']) for (const k of ['bay', 'post', 'newel']) { const { position: p, normal: N, index } = tiers[t][k], a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), e = new T.Vector3(), w = new T.Vector3(); let back = 0; for (let i = 0; i < index.length; i += 3) { const [q, r, s] = [index[i], index[i + 1], index[i + 2]]; a.fromArray(p, q * 3); b.fromArray(p, r * 3); c.fromArray(p, s * 3); e.subVectors(b, a).cross(c.sub(a)); w.set(N[q * 3] + N[r * 3] + N[s * 3], N[q * 3 + 1] + N[r * 3 + 1] + N[s * 3 + 1], N[q * 3 + 2] + N[r * 3 + 2] + N[s * 3 + 2]); if (e.dot(w) < -1e-9) back++; } assert.equal(back, 0, `${t} ${k}`); }
  const { position: p, normal: N } = tiers.hero.bay; let up = 0, down = 0; for (let i = 0; i < p.length / 3; i++) { const y = p[i * 3 + 1] + SLOPE * p[i * 3]; if (Math.abs(p[i * 3 + 2]) < .1 && y > 1.16) N[i * 3 + 1] > 0 ? up++ : down++; } assert.ok(up > 10 && !down, '压顶的背朝上');
});

test('贴图：四样都有起伏，左右接得上；在 worker 里算，算的那一份不碰画面', async () => {
  const { size, layers, data } = made.hero.map; assert.equal(size, 512); assert.equal(made.mid.map.size, 256); assert.equal(made.mid.plain, null); assert.equal(data.length, size * size * 4 * layers);
  for (let l = 0; l < 4; l++) { let steep = 0, dark = 0; for (let i = l * size * size; i < (l + 1) * size * size; i++) { if (Math.abs(data[i * 4] - 128) > 20) steep++; if (data[i * 4 + 2] < 200) dark++; } assert.ok(steep > size * size * .05 && dark > size * size * .03, `第 ${l} 张 ${steep} ${dark}`); }
  for (const l of [1, 2]) for (let v = .003; v < 1; v += .01) assert.ok(Math.abs(TILES[l][0](1e-6, v) - TILES[l][0](1 - 1e-6, v)) < .004, `第 ${l} 张左右 ${v}`);
  const fs = await import('node:fs'), src = fs.readFileSync(new URL('../public/scene3d/stairs-carve.js', import.meta.url), 'utf8'); assert.ok(!/\bimport\b|document|window/.test(src));
  assert.deepEqual(Object.keys(await away('stairs-carve.js', 'relief', [16])), ['size', 'layers', 'data']); // 没有 worker 就在这里算
  const post = []; globalThis.self = { postMessage: (m, t) => post.push([m, t]) }; await import('../public/scene3d/hero-worker.js'); await globalThis.self.onmessage({ data: { file: 'stairs-carve.js', name: 'relief', args: [16] } }); await globalThis.self.onmessage({ data: { file: 'stairs-carve.js', name: 'nothing', args: [] } }); delete globalThis.self;
  assert.equal(post[0][1].length, 1, '数字整个搬过去'); assert.equal(post[0][0].value.data.length, 16 * 16 * 4 * 5); assert.ok(post[1][0].error);
});
test('重的那一件（昼度树）在旁边，不占名额的（栏楯）照样换得上，只取一次', async () => {
  const light = [], alone = [], h = createHeroes({ root: new T.Scene() }), go = walk(h); await settle(); h.add(piece(light, { key: '栏', light: true })); h.add({ ...piece(alone, { key: '重', spots: [{ x: 30, y: 0, z: 0, boxes: [[30, 0, 0, 1, 1, 1]] }] }), alone: true });
  await go(0, 3000); assert.equal(light.filter((l) => l[0] === 'load').length, 1); assert.ok(h.state()[0].on); assert.equal(alone.filter((l) => l[0] === 'load').length, 1); h.dispose();
});

test('宝阶和南门在 10 帧/秒下按时换完，长卡顿不一帧跳完', async () => {
  for (const fade of [900, 1100]) {
    const h = createHeroes({ root: new T.Scene() }), near = { x: 5, y: 0, z: 0 }, far = { ...near, x: 16 };
    h.add(piece([], { fade })); await settle();
    let t = 1000;
    h.update(t, near); await settle(); h.update(t += 200, near);
    const weight = () => h.uniforms.uHeroN.value ? h.uniforms.uHeroAt.value[0].w : 0;
    assert.equal(weight(), 0);
    for (let ms = 100; ms <= fade; ms += 100) {
      h.update(t += 100, near);
      assert.ok(Math.abs(weight() - ms / fade) < 1e-6);
    }
    h.update(t += 200, far);
    h.update(t += 2000, far);
    assert.ok(Math.abs(weight() - 5 / 6) < 1e-6);
    for (let ms = 0; ms < fade; ms += 100) h.update(t += 100, far);
    assert.equal(weight(), 0);
    h.dispose();
  }
});
