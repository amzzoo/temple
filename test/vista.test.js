// 忉利天的远景和南门（#718）：接口、预算、活动范围、经文的比例。不用浏览器，真的摆一遍再量。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import './_browser-paths.js';

const file = (url) => new URL('../public' + url, import.meta.url), asked = new Set();
globalThis.fetch = async (url) => { asked.add(url); const b = readFileSync(file(url)); return { ok: true, blob: async () => ({}), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
const T = await import('../public/vendor/three.module.min.js');
const { Builder, createBackdrop, nearest } = await import('../public/scene3d/backdrop.js');
const { KIT, SIZE } = await import('../public/scene3d/traya-vista-data.js');
const { layout, puffs, porch, PORCH, RANGE, GATE_KIT, GATE_SIZE, attachVista } = await import('../public/scene3d/traya-vista.js');
const placed = [], city = new Builder(KIT, SIZE), put = city.put; city.put = function (name, x, y, z, o = {}) { placed.push({ name, x, y, z, s: o.s ?? 1 }); return put.call(this, name, x, y, z, o); }; layout(city);
const gate = new Builder(GATE_KIT, GATE_SIZE); porch(gate);
const size = (names) => names.reduce((a, n) => a + statSync(file(n)).size, 0);

test('摆得出来：没有坏的数字，贴图坐标都在图集里', () => {
  for (const b of [city, gate]) { assert.ok(b.p.every(Number.isFinite)); assert.ok(b.uv.every((v) => v >= 0 && v <= 1)); assert.equal(b.p.length / 3, b.uv.length / 2); assert.equal(Math.max(...b.ix.slice(-6)), b.p.length / 3 - 1); }
  assert.throws(() => new Builder(KIT, SIZE).put('没有的', 0, 0, 0), /没有这种构件/);
});

test('预算：面数、绘制次数、下载', async () => {
  const root = new T.Group(), far = new T.Mesh(); far.name = 'far-residence1'; root.add(far); asked.clear();
  const v = await attachVista({ root, sky: 'vec3 heaven(vec3 d){return d;}', lowPower: false }); const meshes = []; v.group.traverse((o) => o.isMesh && meshes.push(o));
  assert.equal(far.visible, false); assert.ok(meshes.length <= 10, `绘制 ${meshes.length}`); assert.deepEqual(meshes.map((m) => m.name).sort(), ['backdrop-city', 'backdrop-clouds', 'backdrop-horizon', 'south-gate']);
  assert.ok(v.triangles + gate.triangles <= 40000, `面数 ${v.triangles + gate.triangles}`); const full = size([...asked]); assert.ok(full <= 2.5e6, `下载 ${full}`);
  // 远景排在近处之前画，最后一件画完清掉深度：近处的东西一定盖在前面
  const order = meshes.filter((m) => m.name.startsWith('backdrop')).sort((a, b) => a.renderOrder - b.renderOrder), last = order.at(-1); let cleared = 0, mask = false;
  last.onAfterRender({ state: { buffers: { depth: { setMask: (m) => { mask = m; } } } }, clearDepth: () => cleared++ }); assert.ok(order.every((m) => m.renderOrder < -9 && !m.material.transparent)); assert.equal(cleared, 1); assert.equal(mask, true);
  v.update(1000); v.dispose(); assert.equal(v.group.parent, null);
  asked.clear(); await attachVista({ root: new T.Group(), sky: '', lowPower: true }); const half = size([...asked]); assert.ok(half <= 1.25e6, `手机 ${half}`);
});

test('通用：别的场景给自己的 layout 就能用，不给云和天边也行', async () => {
  const v = await createBackdrop({ kit: KIT, size: SIZE, atlas: '/x', layout: (b) => b.put('hall', 0, 0, -300, { s: 2 }), load: async () => new T.Texture() });
  assert.equal(v.group.children.length, 1); assert.ok(v.triangles > 50 && v.triangles < 400); assert.equal(typeof v.group.children[0].onAfterRender, 'function'); v.update(0); v.dispose();
});

test('活动范围：在 RANGE 里面，每一件的一格贴图都不会大过两格屏幕', () => {
  for (const p of placed) { const d = Math.hypot(Math.max(Math.abs(p.x) - RANGE.half, 0), Math.max(Math.abs(p.z) - RANGE.half, 0)); const need = nearest(KIT, p.name, p.s, { rows: 1620, blur: 2 }); assert.ok(d >= need, `${p.name} 在 ${p.x | 0},${p.z | 0}：${d | 0} 米，要 ${need | 0} 米`); }
});

test('南门照长阿含二十：城高一百、上广六十、门高六十、门广三十', () => {
  const thick = PORCH.z1 - PORCH.z0, top = PORCH.spring + 3.6; assert.equal(thick / PORCH.high, .6); assert.equal(top / PORCH.high, .6); assert.equal(PORCH.half * 2 / PORCH.high, .3);
  // 门洞里 6 米宽、膝盖以上没有东西；入寺的地方（z = 76）在门洞里面
  for (let i = 0; i < gate.p.length; i += 3) { const [x, y, z] = gate.p.slice(i, i + 3); if (z > PORCH.z0 && z < PORCH.z1 && y > .1 && y < 8) assert.ok(Math.abs(x) >= PORCH.half - 1e-6, `${x},${y},${z}`); }
  assert.ok(PORCH.z0 < 76 && 76 < PORCH.z1);
});

test('平常不开：没有 ?vista 就不下载、不显示', async () => {
  const { buildScene } = await import('../public/scene3d/trayastrimsa-scene.js'), names = async (search) => { globalThis.location = { search }; asked.clear(); const b = await buildScene({ scene: new T.Scene(), renderer: null, lowPower: true }), out = []; b.root.traverse((o) => out.push(o.name)); b.update(0, null); b.dispose(); return out; };
  assert.ok(!(await names('')).includes('backdrop')); assert.ok(![...asked].some((u) => u.includes('vista'))); assert.ok((await names('?vista')).includes('backdrop-city')); delete globalThis.location;
});
