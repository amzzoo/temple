// 四色莲花、化乐天的宝莲和落花树的高精度件（#783 第 19、20 件）：面数、绘制次数、时间；大小和场景里原来的一样；补的苞、叶不出格；接线的形状。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './_browser-paths.js';
import { HALL } from '../shared/nirmanarati.js';

const S = '../public/scene3d/', T = await import('../public/vendor/three.module.min.js'), C = await import(S + 'lotus-carve.js'), H = await import(S + 'lotus-hero.js'), M = await import(S + 'lotus-material.js'), NC = await import(S + 'nirmana-carve.js'), N = await import(S + 'nirmana-hero.js');
const { AIR } = await import(S + 'nirmanarati-light.js'), { AIR: YAMA } = await import(S + 'yama-light.js'), { WATER } = await import(S + 'naga-water.js'), { tree } = await import(S + 'tushita-nature.js');
const timed = (f) => { const t = performance.now(), v = f(); assert.ok(performance.now() - t < 3000, '算太久'); return v; }, four = [false, true].map((low) => timed(() => C.carve(low))), great = [false, true].map((low) => timed(() => C.carve(low, 'great'))), trees = [false, true].map((low) => timed(() => NC.carve(low))), mirror = NC.carve(true, 'mirror');
const faces = (list) => list.reduce((n, o) => n + (o.visible ? o.geometry.index.count / 3 * (o.isInstancedMesh ? o.count : 1) : 0), 0), good = (p) => { for (const a of Object.values(p)) for (const v of a) if (!Number.isFinite(v)) assert.fail('有坏数'); assert.ok(Math.max(...p.index) < p.position.length / 3); };
const span = (a, fn) => { const box = new T.Box3(), v = new T.Vector3(); for (let i = 0; i < a.length; i += 3) if (fn(i / 3)) box.expandByPoint(v.fromArray(a, i)); return box; }, tone = (h) => new T.Color(h);

test('面数：一朵花不过 4,000，荷叶不过 800；手机版约四分之一', () => four.forEach((m, low) => { for (const k of C.PARTS) { good(m.parts[k]); assert.equal(m.parts[k].index.length / 3, m.stats[k]); assert.ok(m.stats[k] <= [k === 'leaf' ? 800 : 4000, k === 'leaf' ? 200 : 1000][low], `${k} ${m.stats[k]}`); } }));
test('四种花盛开时半径都是 1；合起来是苞：又窄又高；花瓣的数、宽都不一样', () => {
  const seen = C.KINDS.map((k) => { const p = four[0].parts[k], own = (i) => p.kind[i * 4] <= 1, [open, half, bud] = [p.position, p.half, p.bud].map((a) => span(a, own)); let r = 0; for (let i = 0; i < p.position.length; i += 3) if (own(i / 3)) r = Math.max(r, Math.hypot(p.position[i], p.position[i + 2])); assert.ok(Math.abs(r - 1) < 1e-4, `${k} ${r}`);
    const wide = (b) => (b.max.x - b.min.x + b.max.z - b.min.z) / 4; assert.ok(wide(bud) < .5 && wide(half) > wide(bud) && wide(half) < 1, `${k} 苞 ${wide(bud)} 半开 ${wide(half)}`); assert.ok(bud.max.y > wide(bud) * 1.5, k); return new Set(Array.from({ length: p.kind.length / 4 }, (_, i) => own(i) ? p.kind[i * 4 + 3] * 8 + p.kind[i * 4 + 1] : 0)).size - 1; }); assert.ok(seen[3] > seen[0] && seen[0] > seen[1], `${seen}`); // 分陀利最多，钵头摩最少
});
test('四种颜色两两分得开', () => { const c = C.KINDS.map((k) => tone(M.TONES[k][0][2]).getHSL({})); for (let i = 0; i < 4; i++) for (let j = 0; j < i; j++) { const turn = Math.abs(c[i].h - c[j].h), d = Math.min(turn, 1 - turn); assert.ok(d > .1 || Math.abs(c[i].l - c[j].l) > .25, `${C.NAMES[i]} ${C.NAMES[j]}`); } });
test('分格：原来的花一朵不少、位置大小照旧；补的不出这一格；圈得住', () => {
  const list = Array.from({ length: 60 }, (_, i) => ({ kind: i % 4, x: (i * 7.3) % 41 - 20, y: -.8, z: i % 9 ? (i * 3.1) % 29 - 14 : i % 5 * 8 - 16, turn: i, size: 1 + (i % 3) * .3 })), spots = H.beds(list, { keep: (x) => x < 15 }), all = spots.flatMap((s) => s.items);
  for (const f of list) assert.ok(all.some((o) => o.x === f.x && o.z === f.z && o.size === f.size && o.part === C.KINDS[f.kind])); assert.deepEqual(H.beds(list, { keep: (x) => x < 15 }), spots); // 每次一样
  for (const s of spots) { const [[cx, cy, cz, a, b, c]] = s.boxes; assert.equal(s.boxes.length, 1); for (const o of s.items) { assert.ok(Math.abs(o.x - cx) < a && Math.abs(o.z - cz) < c && Math.abs(o.y + o.stalk - cy) < b && Math.abs(o.y - cy) < b); assert.ok(o.x < 15 || list.some((f) => f.x === o.x && f.z === o.z)); } }
  for (const k of C.PARTS) assert.ok(all.some((o) => o.part === k), `没有${k}`); assert.ok(all.some((o) => o.open < .15 && C.KINDS.includes(o.part)) && all.some((o) => o.open > .35 && o.open < .65 && C.KINDS.includes(o.part))); // 有苞、有半开
});
test('莲花接线的形状：六次画完；四个景的空气都接得上', () => {
  const spots = H.beds(Array.from({ length: 12 }, (_, i) => ({ kind: i % 4, x: i * 1.9, y: 0, z: 1, size: 1 }))); for (const [place, air] of [['traya'], ['sumeru'], ['yama', YAMA], ['nirmana', AIR], ['naga', WATER]]) { const k = H.load(T, { place, air, slots: 2, spots, made: four[0] }); assert.equal(k.meshes.length, 6); k.place([]); assert.ok(k.meshes.every((o) => !o.visible)); k.place(spots.slice(0, 2)); const want = spots.slice(0, 2).flatMap((s) => s.items).length; assert.equal(k.meshes.reduce((n, o) => n + o.count, 0), want); for (const o of k.meshes) for (const w of ['heaven(', 'around(', 'veil(', 'LAMP', 'KEY']) assert.ok(o.material.fragmentShader.includes(w)); k.dispose(); }
});
test('宝莲：不出挡路的圈；连倒影不过 12,000 面；开合照 grow', () => {
  let open = .12; great.forEach((made, low) => { good(made.parts.great); const b = span(made.parts.great.position, () => true); assert.ok(b.max.x <= HALL.lotus && b.max.x > 7, `${b.max.x}`); assert.ok(Math.abs(b.max.y - C.GREAT.high) < .5, `高 ${b.max.y}`);
    const k = H.loadGreat(T, { air: AIR, low: !!low, made, less: great[1], grow: () => open }); assert.equal(k.meshes.length, 2); k.place([{ x: HALL.x, y: 0, z: HALL.z }]); const n = faces(k.meshes); assert.ok(n <= [12000, 6000][low], `${n}`); k.meshes[0].onBeforeRender(); assert.ok(Math.abs(k.meshes[1].geometry.attributes.aLot.array[0] - .12) < 1e-6); open = .7; k.meshes[0].onBeforeRender(); assert.ok(Math.abs(k.meshes[1].geometry.attributes.aLot.array[0] - .7) < 1e-6); open = .12; k.dispose(); });
});
test('落花树：连倒影不过 40,000 面，手机约四分之一；六次画完；和原来那棵一样大；头上走得过去', () => {
  const a = tree(112, 7, 9); a.computeBoundingBox(); const was = a.boundingBox; trees.forEach((made, low) => {
    for (const p of Object.values(made.parts)) good(p); const k = N.load(T, { air: AIR, low: !!low, slots: 2, made, less: mirror }), one = { x: 0, y: 0, z: 0, scale: [1, 1, 1] }; assert.equal(k.meshes.length, 6); k.place([]); assert.ok(k.meshes.every((o) => !o.visible)); k.place([one]); const n = faces(k.meshes); assert.ok(n <= [40000, 12000][low], `${n} 面`); k.place([one, { ...one, x: 30, hue: 3 }]); assert.equal(faces(k.meshes), n * 2);
    k.place([one]); const box = new T.Box3(), m = new T.Matrix4(), v = new T.Vector3(); let foot = 0, low1 = 9; for (const o of k.meshes) { if (o.name.endsWith('under')) continue; const q = o.geometry.attributes.position; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); for (let j = 0; j < q.count; j++) { v.fromBufferAttribute(q, j).applyMatrix4(m); box.expandByPoint(v); if (v.y < 3) foot = Math.max(foot, Math.hypot(v.x, v.z)); if (Math.hypot(v.x, v.z) > 2) low1 = Math.min(low1, v.y); } } }
    assert.ok(foot * 1.6 * 1.08 <= 2, `树脚 ${foot}`); assert.ok(low1 * 1.6 > 5.5, `垂到 ${low1}`); for (const e of ['x', 'y', 'z']) assert.ok(Math.abs(box.max[e] - was.max[e]) < 1.9 && (e === 'y' || Math.abs(box.min[e] - was.min[e]) < 1.9), `${e} ${box.max[e]} ${was.max[e]} ${box.min[e]} ${was.min[e]}`); k.dispose(); });
});
test('花瓣不剪不丢：没有 discard 的镂空，换档不打网点', () => { const k = N.load(T, { air: AIR, slots: 1, made: trees[0], less: mirror }); for (const o of k.meshes) { assert.equal(o.material.transparent, false); if (/bloom|leaf|string$/.test(o.name)) assert.ok(!/discard/.test(o.material.fragmentShader.replace(/#ifdef FLIP[\s\S]*?#endif/g, ''))); } });

test('登记莲花：场景到齐以后才读模组；面数照最多花的四格写；自己那份淡出只管莲花', async () => {
  const { createHeroes, lotusBeds } = await import(S + 'hero.js'), { heroUniforms } = await import(S + 'near-far.js');
  const list = Array.from({ length: 40 }, (_, i) => ({ kind: i % 4, x: i * 1.7, y: 0, z: 1, size: 1 })), mine = heroUniforms(); let open; const h = createHeroes({ root: new T.Scene(), after: new Promise((r) => { open = r; }) }); let asked = 0;
  h.soon(async () => { asked++; return lotusBeds({ place: 'traya', list, uniforms: mine, slots: { hero: 4, mid: 8 } }); }); await new Promise((r) => setTimeout(r, 20)); assert.equal(asked, 0); open(); for (let i = 0; i < 100 && !h.state().length; i++) await new Promise((r) => setTimeout(r, 20)); assert.equal(h.state().length, 1); h.dispose();
  const b = await lotusBeds({ place: 'traya', list, uniforms: mine, slots: { hero: 4, mid: 8 } }); assert.equal(b.uniforms, mine); four.forEach((made, low) => { const k = H.load(T, { place: 'traya', low: !!low, slots: 4, spots: b.spots, made }), t = b.tiers[low ? 'mid' : 'hero'];
    for (let i = 0; i + 4 <= b.spots.length; i++) { k.place(b.spots.slice(i, i + 4)); const n = faces(k.meshes); assert.ok(n > 0 && n <= t.faces, `${n} > ${t.faces}`); } k.dispose(); });
  const g = createHeroes({ root: new T.Scene() }), warn = console.warn; let said = 0; console.warn = () => said++; g.soon(async () => { throw new Error('404'); }); await new Promise((r) => setTimeout(r, 20)); console.warn = warn; assert.equal(said, 1); assert.equal(g.state().length, 0); g.dispose();
});
test('一件带自己的 uniforms：换上时只写它那一份，场景共用的那一份不动', async () => {
  const { createHeroes } = await import(S + 'hero.js'), { heroUniforms } = await import(S + 'near-far.js'), mine = heroUniforms(), h = createHeroes({ root: new T.Scene() }), wait = () => new Promise((r) => setTimeout(r, 5)); await wait();
  h.add({ key: 'a', uniforms: mine, spots: [{ x: 0, y: 0, z: 0, boxes: [[0, 0, 0, 1, 1, 1]] }], near: 10, far: 14, fade: 100, tiers: { hero: { slots: 1, faces: 10 } }, load: async ({ uniforms }) => { assert.equal(uniforms, mine); return { meshes: [new T.Mesh(new T.BoxGeometry())], place() {}, dispose() {} }; } });
  let t = 0; for (let i = 0; i < 80; i++) { h.update(t += 16, { x: 3, y: 0, z: 0 }); if (i % 10 === 0) await wait(); } assert.equal(mine.uHeroN.value, 1); assert.equal(mine.uHeroAt.value[0].w, 1); assert.equal(h.uniforms.uHeroN.value, 0); h.dispose(); assert.equal(mine.uHeroN.value, 0);
});
