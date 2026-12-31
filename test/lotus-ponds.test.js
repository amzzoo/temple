// 走近每一个莲池，身边的四色莲花真的换上高精度的（#783）：2026-12-31 第一次看图时须弥山、忉利天一朵都没有换，因为要走到离一格的正中 7 米以内，隔着栏杆走不到。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './_browser-paths.js';
import { walkable } from '../shared/room.js';
import { PONDS as YP, buildYama, elevation as yamaY } from '../shared/yama.js';
import { POOL as NANDA, PONDS as TP, buildTrayastrimsa, elevation as trayaY } from '../shared/trayastrimsa.js';
import { POOLS, buildSumeru, elevation as sumeruY } from '../shared/sumeru.js';

const T = await import('../public/vendor/three.module.min.js'), S = '../public/scene3d/', { createHeroes, lotusBeds } = await import(S + 'hero.js');
globalThis.fetch = async (full) => { const url = String(full).replace(/^.*\/public(?=\/)/, ''), b = readFileSync(new URL('../public' + url, import.meta.url)); return { ok: true, blob: async () => ({}), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
const wait = (ms = 5) => new Promise((r) => setTimeout(r, ms));

// 池边四面，各取离池最近、走得到的一点
function shore(p, hx, hz, w) { const out = []; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let k = 0; k < 9; k += .25) { const x = p.x + a * (hx + k), z = p.z + b * (hz + k); if (walkable(x, z, w)) { out.push([x, z]); break; } } return out; }
async function stand(heroes, x, z, y, p, step) { // 走到这里、看着池子站着，直到换完；step：连场景一起走一格（远近换法、只画看得到的，面数才对）
  const at = { x, y: y(x, z) + 1.5, z }; const s = () => heroes.state().find((p) => p.key === '莲花'); let q; stand.t ??= 1000; const cam = new T.PerspectiveCamera(55, 1.78, .075, 330), d = Math.hypot(p.x - x, p.z - z) || 1; cam.position.set(x - (p.x - x) / d * 6.4, at.y + 1.6, z - (p.z - z) / d * 6.4); cam.lookAt(at.x, at.y, at.z); cam.updateMatrixWorld();
  for (let i = 0; i < 4000; i++) { if (step && i % 10 === 0) step(stand.t += 16, at, cam); else heroes.update(stand.t += 16, at, cam); if (i % 20 === 0) await wait(1); q = s(); if (q?.on && q.shown && q.w.every((v) => v === 0 || v === 1) && i > 400) break; } return q;
}
const every = async (name, heroes, ponds, w, y, step, least = 4) => { let n = 0; for (const [i, [p, hx, hz]] of ponds.entries()) for (const [x, z] of shore(p, hx, hz, w)) { const q = await stand(heroes, x, z, y, p, step); n++; assert.ok(q?.on && q.shown >= Math.min(least, q.reach), `${name} 第 ${i + 1} 个池，站在 ${x.toFixed(1)},${z.toFixed(1)}：最近 ${q?.d.toFixed(1)} 米，${q?.state} ${q?.tier}，只换了 ${q?.shown} 格，整场 ${q?.scene} 面`); } assert.ok(n >= ponds.length, `${name} 只有 ${n} 处走得到池边`); return n; };

test('夜摩天：每个莲池边，身边四格都换上', async () => { const { buildScene } = await import(S + 'yama-scene.js'), scene = new T.Scene(), b = await buildScene({ scene, renderer: null, lowPower: false }), step = (t, at, cam) => { b.update(t, at, cam); scene.updateMatrixWorld(); scene.onBeforeRender(null, scene, cam); }; await wait(300); await every('夜摩天', b.heroes, YP.map((p) => [p, p.rx, p.rz]), buildYama(), yamaY, step); b.dispose(); });
test('忉利天：难陀池和门里六个池边，身边四格都换上', async () => { const { buildScene } = await import(S + 'trayastrimsa-scene.js'), scene = new T.Scene(), b = await buildScene({ scene, renderer: null, lowPower: false }), step = (t, at, cam) => { b.update(t, at, cam); scene.updateMatrixWorld(); scene.onBeforeRender(null, scene, cam); }; await wait(300); await every('忉利天', b.heroes, [[NANDA, NANDA.half, NANDA.half], ...TP.map((p) => [p, p.hx, p.hz])], buildTrayastrimsa(), trayaY, step); b.dispose(); });
test('须弥山：四个莲池边，身边四格都换上（整场面数照 Chrome 量到最多的）', async () => {
  const { plant } = await import(S + 'sumeru-scene.js'), { unpackTight } = await import(S + 'sumeru-forms.js'), { createField } = await import(S + 'sumeru-field.js'), { heroUniforms } = await import(S + 'near-far.js'), load = (k) => { const b = readFileSync(new URL(`../public/models/sumeru-${k}.bin`, import.meta.url)); return unpackTight(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
  const mat = new T.MeshBasicMaterial(), lily = heroUniforms(), { lotus } = plant(createField(new T.Group(), heroUniforms()), { kit: load('kit'), city: load('city') }, { jewel: mat, lace: mat, lowPower: false, keep: (v) => v, lily }), root = new T.Scene(), rest = new T.BufferGeometry(); rest.setAttribute('position', new T.BufferAttribute(new Float32Array(220500 * 9), 3)); root.add(new T.Mesh(rest, mat));
  const h = createHeroes({ root }); h.soon(() => lotusBeds({ place: 'sumeru', list: lotus, uniforms: lily, keep: (x, z) => POOLS.some((p) => Math.abs(x - p.x) < p.hx - .7 && Math.abs(z - p.z) < p.hz - .7) })); await wait(100); await every('须弥山', h, POOLS.map((p) => [p, p.hx, p.hz]), buildSumeru(), sumeruY); h.dispose();
});
test('须弥山远看的莲花：四种各带自己的编号，材质照编号乘 FAR.sumeru，只染瓣', async () => {
  const { plant } = await import(S + 'sumeru-scene.js'), { unpackTight } = await import(S + 'sumeru-forms.js'), { FAR } = await import(S + 'lotus-far.js'), load = (k) => { const b = readFileSync(new URL(`../public/models/sumeru-${k}.bin`, import.meta.url)); return unpackTight(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
  let got = null; const kit = load('kit'), { lotus } = plant({ add: (o) => { if (o.near === kit.get('lotus')) got = o.items; } }, { kit, city: load('city') }, { jewel: null, lace: null }); assert.equal(got.length, lotus.length);
  assert.deepEqual([...new Set(got.map((o, i) => `${Math.round(o.pair[0] % 1 * 10)}|${lotus[i].kind + 1}`))].sort(), ['1|1', '2|2', '3|3', '4|4']); assert.equal(FAR.sumeru.length, 4);
  const look = readFileSync(new URL('../public/scene3d/sumeru-look.js', import.meta.url), 'utf8'); assert.ok(look.includes('LILY.sumeru.map') && look.includes('else if(tag>=20&&tag<28){ int k=int(fract(vPair.x+.02)*10.)') && look.includes('if (surface==11.||surface==42.||surface==5.) vPair.x=floor') && !/`[^`]*vTag=surface;[^\n]*\/\//.test(look));
});
test('难陀池：九朵，盛开的宽 5.2–6.8 米（「其一花葉蔭一由旬」，一由旬 6.5 米），两朵半开；不相叠、不出池、不排成格子；换上高精度时茎露出不到 0.3 米', async () => {
  const { buildScene } = await import(S + 'trayastrimsa-scene.js'), { WAS } = await import(S + 'lotus-far.js'), { BLOOMS } = await import(S + 'traya-land.js'), { beds } = await import(S + 'lotus-hero.js'), open = BLOOMS.filter((b) => b[4] >= .6);
  assert.equal(BLOOMS.length, 9); assert.equal(open.length, 7); for (const [x, z, r] of BLOOMS) { assert.ok(r * 2 >= 5.2 && r * 2 <= 6.8); assert.ok(Math.max(Math.abs(x), Math.abs(z)) + r * .56 < NANDA.half - 3); } for (const [x, z, r] of open) assert.ok(Math.max(Math.abs(x), Math.abs(z)) + r < NANDA.half - 3, '出了水面');
  for (const [i, [x, z, r, , o]] of BLOOMS.entries()) for (const [a, c, d, , q] of BLOOMS.slice(i + 1)) assert.ok(Math.hypot(a - x, c - z) > r * (o < .6 ? .56 : 1) + d * (q < .6 ? .56 : 1), '两朵叠在一起'); assert.equal(new Set(BLOOMS.map((b) => b[0])).size, 9); assert.equal(new Set(BLOOMS.map((b) => b[1])).size, 9);
  const one = beds([{ kind: 'padma', x: 0, y: 0, z: 0, size: 3, alone: true, open: .5, stalk: .24, lean: [0, 0] }]); assert.deepEqual(one.map((s) => s.items.map((o) => [o.open, o.stalk])), [[[.5, .24]]]);
  for (const lowPower of [false, true]) {
    const scene = new T.Scene(), b = await buildScene({ scene, renderer: null, lowPower }), at = { x: NANDA.x, y: 1.5, z: NANDA.z + NANDA.half + 2 }, cam = new T.PerspectiveCamera(75, 1.78, .075, 900); cam.position.set(at.x, 26, at.z + 14); cam.lookAt(NANDA.x, 0, NANDA.z); cam.updateMatrixWorld(); b.update(100000, at, cam); scene.updateMatrixWorld(); scene.onBeforeRender(null, scene, cam);
    const m = new T.Matrix4(), p = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3(), got = []; scene.traverse((o) => { if (o.isInstancedMesh && /^lotus(-\d|$)/.test(o.name)) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); m.decompose(p, q, s); if (Math.max(Math.abs(p.x - NANDA.x), Math.abs(p.z - NANDA.z)) < NANDA.half) got.push(s.x * WAS.traya.r); } });
    assert.equal(got.length, 9, lowPower ? '手机' : '一般'); await wait(300); let state; for (let i = 0; i < 600; i++) { b.update(100016 + i * 16, at, cam); if (i % 20 === 0) await wait(2); state = b.heroes.state().find((k) => k.key === '莲花'); } console.log(lowPower ? '手机' : '一般', JSON.stringify(state)); b.dispose();
  }
});
