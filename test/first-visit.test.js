// 第一次打开（#758）：?go= 的清单、先用的那一小份人物，都要和现在的程序、模型一致
import './_browser-paths.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { graph, line, lists, ready } from '../scripts/go-list.mjs';
import { packFirst } from '../scripts/monk-first.mjs';
import { staticRoutes } from '../server/static-routes.js';

const { BYTES, CLIPS, FIRST_FRAMES, VAT, unpackFirst } = await import('../public/scene3d/monk-vat.js');
const root = fileURLToPath(new URL('..', import.meta.url)), read = (f) => fs.readFileSync(root + '/' + f), routes = staticRoutes(root);

test('go.js 的清单和现在的 import 一致（改了场景要重跑 scripts/go-list.mjs），每个档都拿得到', () => {
  const go = read('public/go.js').toString();
  assert.ok(go.includes(line()), '重跑 node scripts/go-list.mjs');
  const names = [...read('public/app.js').toString().matchAll(/^ {2}(\w+): \{ elevation:/gm)].map((m) => m[1]);
  assert.deepEqual(Object.keys(lists()).sort(), [...names, 'mountain', 'nalanda'].sort());
  for (const f of Object.values(lists()).flat()) assert.ok(routes['/' + f], f);
  for (const f of ['go.js', 'models/monk-first.bin', 'models/monk-first.webp']) assert.ok(routes['/' + f], f);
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

test('先用的那一小份人物：和整份比，站、坐、走一样，内插的格子差不到 8 厘米（模型的单位）；没有的动作先站着', async () => {
  const whole = read('public/models/monk-vat.bin'), small = read('public/models/monk-first.bin');
  assert.deepEqual(new Uint8Array(small), packFirst(whole), '重跑 node scripts/monk-first.mjs');
  const out = unpackFirst(small.buffer.slice(small.byteOffset, small.byteOffset + small.length)); assert.equal(out.byteLength, BYTES.vat);
  const all = new Uint16Array(whole.buffer.slice(whole.byteOffset, whole.byteOffset + whole.length)), row = VAT.width * 12;
  const same = (a, b, f) => { for (let v = 0; v < VAT.verts; v++) for (const k of [0, 1, 2, 4, 5, 6]) assert.equal(a[f * row + v * 8 + k], b[f * row + v * 8 + k], `${f} ${v}`); };
  for (const f of FIRST_FRAMES) same(out, all, f);
  const { fromHalfFloat: h } = (await import('../public/vendor/three.module.min.js')).DataUtils; let far = 0;
  for (let f = CLIPS.walk[0] + 1; f < CLIPS.walk[0] + CLIPS.walk[1]; f += 2) for (let v = 0; v < VAT.verts; v++) far = Math.max(far, Math.hypot(...[0, 1, 2].map((k) => h(out[f * row + v * 8 + k]) - h(all[f * row + v * 8 + k]))));
  assert.ok(far < .08, String(far));
  const still = CLIPS.idle[0] * row, bow = (CLIPS.bow[0] + 9) * row; assert.deepEqual(out.slice(bow, bow + 64), out.slice(still, still + 64));
  assert.throws(() => unpackFirst(new ArrayBuffer(8)));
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
