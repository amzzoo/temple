// 第一次打开（#758）：?go= 的清单、先用的那一小份人物，都要和现在的程序、模型一致
import './_browser-paths.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { graph, line, lists, ready } from '../scripts/go-list.mjs';
import { both } from '../scripts/monk-first.mjs';
import { staticRoutes } from '../server/static-routes.js';

const { ACT_FRAMES, BYTES, CLIPS, FIRST_FRAMES, FIRST_FILES, VAT, createMonkVat, unpackActs, unpackFirst } = await import('../public/scene3d/monk-vat.js');
const root = fileURLToPath(new URL('..', import.meta.url)), read = (f) => fs.readFileSync(root + '/' + f), routes = staticRoutes(root);

test('go.js 的清单和现在的 import 一致（改了场景要重跑 scripts/go-list.mjs），每个档都拿得到', () => {
  const go = read('public/go.js').toString();
  assert.ok(go.includes(line()), '重跑 node scripts/go-list.mjs');
  const names = [...read('public/app.js').toString().matchAll(/^ {2}(\w+): \{ elevation:/gm)].map((m) => m[1]);
  assert.deepEqual(Object.keys(lists()).sort(), [...names, 'mountain', 'nalanda'].sort());
  for (const f of Object.values(lists()).flat()) assert.ok(routes['/' + f], f);
  for (const f of ['go.js', 'models/monk-first.bin', 'models/monk-first.webp', 'models/monk-acts.bin']) assert.ok(routes['/' + f], f);
});

test('app.js 静态 import 的档都在 index.html 里预先载入，不用等第二层', () => {
  const have = ready(); assert.deepEqual([...graph('app.js')].filter((f) => !have.has(f)), []);
});

test('网址带 ?go= 就叫那一处的，不叫那烂陀寺的；乱写的名字、没写是那烂陀寺', () => {
  const run = (search) => { const asked = []; vm.runInNewContext(read('public/go.js').toString(), { URL, URLSearchParams, location: { search }, document: { currentScript: { src: 'https://x/r/abc/go.js' }, createElement: () => ({}), head: { appendChild: (l) => asked.push(l) } } }); return asked; };
  for (const s of ['', '?go=nowhere', '?go=__proto__', '?go=constructor', '?go=nalanda']) { const l = run(s).map((x) => x.href); assert.ok(l.includes('https://x/r/abc/scene3d/index.js'), s); assert.ok(!l.some((h) => /models|realm/.test(h)), s); }
  const got = run('?enter&go=sumeru').map((l) => l.href);
  for (const f of ['scene3d/sumeru-scene.js', 'scene3d/realm.js', 'models/monk-first.bin']) assert.ok(got.includes('https://x/r/abc/' + f), f);
  assert.ok(!got.some((h) => /scene3d\/(index|temple)\.js/.test(h)));
});

test('先用的两小份人物：和整份比，取的那几格差不到 2.5 毫米，内插的差不到 9 厘米、平均 4.5 厘米以内；动作没到以前先站着、坐着', async () => {
  const whole = read('public/models/monk-vat.bin'), small = both(whole), T = await import('../public/vendor/three.module.min.js'), h = T.DataUtils.fromHalfFloat, cut = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
  for (const [n, b] of Object.entries(small)) assert.ok(Buffer.from(b).equals(read('public/models/' + n)), '重跑 node scripts/monk-first.mjs');
  const all = new Uint16Array(cut(whole)), row = VAT.width * 12, off = (a, f, v) => Math.hypot(...[0, 1, 2].map((k) => h(a[f * row + v * 8 + k]) - h(all[f * row + v * 8 + k]))) * VAT.scale;
  const most = (a, f) => { let m = 0, sum = 0; for (let v = 0; v < VAT.verts; v++) { const d = off(a, f, v); m = Math.max(m, d); sum += d; } return [m, sum / VAT.verts]; };
  const one = unpackFirst(cut(small['monk-first.bin'])), two = await unpackActs(cut(small['monk-acts.bin']), one, async () => {}); assert.equal(two.byteLength, BYTES.vat);
  for (const f of FIRST_FRAMES) assert.ok(most(one, f)[0] < .0025, String(f)); for (const f of ACT_FRAMES) assert.ok(most(two, f)[0] < .0025, String(f));
  for (const [name, [s, n]] of Object.entries(CLIPS)) if (name !== 'idleV6') for (let i = 0; i < n; i++) { const [m, mean] = most(two, s + i); assert.ok(m < .09 && mean < .045, `${name} ${i} ${m} ${mean}`); }
  const same = (f, g) => assert.deepEqual(one.slice(f * row, (f + 1) * row), one.slice(g * row, (g + 1) * row)); same(CLIPS.worshipV34[0] + 9, CLIPS.idle[0]); same(CLIPS.sit[0] + 5, CLIPS.sit[0]);
  assert.throws(() => unpackFirst(new ArrayBuffer(8)));
});

test('人物换成整份：同一个网格、同一个材质，人数、位置、影子都不动，只换贴图的内容；第二份断了一次也会再试', async () => {
  const T = await import('../public/vendor/three.module.min.js'), scene = new T.Scene(), asked = []; let see, down = true; const after = new Promise((r) => { see = r; });
  const vat = createMonkVat(scene, { quick: true, after, loadImage: async (u) => Object.assign(new T.Texture(), { name: u }), fetchBytes: async (u) => { asked.push(u.replace(/^.*\//, '')); if (u === FIRST_FILES.acts && down) { down = false; throw new Error('断了'); } const b = fs.readFileSync(fileURLToPath(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); } });
  const until = async (p) => { for (let i = 0; i < 600 && vat.part !== p; i++) await new Promise((r) => setTimeout(r, 10)); assert.equal(vat.part, p); };
  vat.configure(true); await until('first'); assert.ok(!asked.includes('monk-vat.bin') && !asked.includes('monk-acts.bin'), '地面出来以前不下载后两份');
  const mesh = scene.getObjectByName('monk-vat'), mat = mesh.material, m = new T.Matrix4().makeTranslation(3, 1, 2), draw = () => { vat.begin(); vat.add(m, [CLIPS.walk[0], CLIPS.walk[1], 5.5], 1); vat.end(); }; draw(); see();
  await until('whole'); draw(); assert.deepEqual(asked.slice(-3), ['monk-acts.bin', 'monk-acts.bin', 'monk-vat.bin']); assert.equal(scene.getObjectByName('monk-vat'), mesh); assert.equal(mesh.material, mat); assert.equal(mesh.count, 1); assert.equal(mesh.castShadow, true); assert.ok(mesh.visible); assert.match(mat.map.name, /monk-color/);
  const now = new T.Matrix4(); mesh.getMatrixAt(0, now); assert.deepEqual(now.elements, m.elements); vat.dispose();
});

test('须弥山：几何还没做好就送去编译的那一份，正好是地面真的用的着色器；地面和宝作各编各的，没有画错的编号', async () => {
  const { stubs } = await import('../scripts/build-stall.mjs'), { fakeRenderer } = await import('../scripts/shader-count.mjs'), { setWorld } = await import('../shared/rules.js'), { arrivals } = await import('../public/scene3d/warm.js'), T = await import('../public/vendor/three.module.min.js');
  stubs(); setWorld({ map: 'sumeru' }); const { buildScene } = await import('../public/scene3d/sumeru-scene.js');
  for (const lowPower of [false, true]) {
    const scene = new T.Scene(), renderer = fakeRenderer(), life = new AbortController(), camera = new T.PerspectiveCamera(), come = arrivals(renderer, scene, camera, { signal: life.signal }), of = (o) => renderer.properties.get(o.material).currentProgram; let sent = null, same = null;
    const b = await buildScene({ scene, renderer, lowPower, signal: life.signal, early(list) { come.early(list); sent = list.map(of); }, first() { const g = scene.getObjectByName('ground'); renderer.compile(g, camera, scene); same = of(g); } });
    assert.ok(sent[0] && sent.length === 3); assert.equal(same, sent[0]);
    b.update(1000, new T.Vector3(0, 2, 0)); const used = { GROUND: new Set(), WORKS: new Set() };
    scene.traverse((o) => { const t = o.geometry?.attributes.surface; if (t && o.material.name === 'sumeru-jewel') for (const v of new Set(t.array)) used[o.material.defines.GROUND ? 'GROUND' : 'WORKS'].add(v); });
    assert.ok([...used.GROUND].every((v) => v >= 20 && v <= 36), '地面多了没编进去的一种'); assert.ok([...used.WORKS].every((v) => v < 31 || v > 36), '宝作用了只有地面才有的一种');
    b.dispose(); come.dispose(); life.abort(); scene.traverse((o) => o.geometry?.dispose());
  }
});
