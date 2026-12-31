// 忉利天的南门、帝释宫走近时换上高精度的（#783）：真的把整个景建一遍，站到跟前、走过去，看换的是哪两座、一共多少面。形体对不对得上在 hero-stupa-seat.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './_browser-paths.js';
import { GATE, buildTrayastrimsa, elevation } from '../shared/trayastrimsa.js';
import { walkable } from '../shared/room.js';

const S3 = '../public/scene3d/', T = await import('../public/vendor/three.module.min.js');
globalThis.fetch = async (full) => { const b = readFileSync(new URL('../public' + String(full).replace(/^.*\/public(?=\/)/, ''), import.meta.url)); return { ok: true, blob: async () => ({}), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
const { buildScene } = await import(S3 + 'trayastrimsa-scene.js'), { createHeroes } = await import(S3 + 'hero.js'), world = buildTrayastrimsa(), rest = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const LOW = [false, true], BUILT = await Promise.all(LOW.map(async (lowPower) => { const scene = new T.Scene(); return { scene, b: await buildScene({ scene, renderer: null, lowPower }), t: 0, lowPower }; }));
const NEAR = { 南门: [[0, 205], [0, 192], [0, 178], [12, 186], [-22, 185]], 帝释宫: [[0, -31], [0, -23], [14, -24], [-30, -30], [37, -36]] }, on = (q) => Object.entries(NEAR).filter(([key]) => !q.lowPower || key === '南门'); // 手机不换帝释宫 // 换上的距离以内

// 站在 (x, z) 往 yaw 看，镜头在身后 6.6 米；走到都换好为止
async function stand(q, x, z, yaw, frames = 120) {
  const camera = new T.PerspectiveCamera(55, q.lowPower ? .5 : 1.6, .075, 330), me = new T.Vector3(x, 1.4 + elevation(x), z);
  camera.position.set(x + Math.sin(yaw) * 6.6, me.y + 1.2, z + Math.cos(yaw) * 6.6); camera.rotation.set(0, yaw, 0); camera.updateMatrixWorld();
  for (let i = 0, wait = 0; i < frames; i++) { q.b.update(q.t += 16, me, camera); q.scene.onBeforeRender(null, q.scene, camera); if (i % 10 === 0) { await rest(); if (q.b.heroes.state().some((s) => s.state === 'loading') && wait++ < 4000) i -= 10; } }
  return q.b.heroes.state();
}
const drawn = (root) => { let n = 0; root.traverseVisible((o) => { if (o.isMesh && o.layers.mask && !o.userData.depthOnly) n += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : o.geometry.isInstancedBufferGeometry ? o.geometry.instanceCount : 1); }); return n; };

test('几米从门面、台前量：很大的一座写 area', async () => {
  const h = createHeroes({ root: new T.Scene() }), p = h.add({ key: '门', near: 15, far: 19, tiers: { hero: { slots: 1, faces: 1 } }, spots: [{ x: 0, y: 0, z: 0, area: [-10, -5, 10, 5], boxes: [[0, 0, 0, 1, 1, 1]] }], load: async () => ({ meshes: [], place() {}, dispose() {} }) }); await rest();
  let t = 1000; for (const [x, z, d] of [[0, 0, 0], [9, 4, 0], [0, 20, 15], [13, 9, 5], [-40, 0, 30]]) { h.update(t += 200, { x, y: 0, z }); assert.ok(Math.abs(p.d - d) < 1e-9, `${x},${z}：${p.d}`); } h.dispose();
});

for (const q of BUILT) {
  const who = q.lowPower ? '手机' : '一般', most = q.lowPower ? 200000 : 380000;
  test(`${who}：站在跟前换上的就是这一座，原来的那一座收起来；一共不超过 ${most / 1e4} 万面，重的最多两件`, async () => {
    const top = {};
    for (const [key, spots] of on(q)) for (const [x, z] of spots) {
      assert.ok(walkable(x, z, world), `${x},${z} 走不到`);
      for (const yaw of [0, 1.57, 3.14, -1.57]) {
        const s = await stand(q, x, z, yaw), me = s.find((p) => p.key === key), on = s.filter((p) => p.on), n = drawn(q.b.root), big = on.filter((p) => p.key !== '七宝栏楯'); top[key] = Math.max(top[key] ?? 0, n);
        assert.ok(n <= most, `${key} ${x},${z},${yaw}：${n | 0} 面`); assert.ok(big.length <= 2, big.map((p) => p.key).join());
        if (!q.lowPower) assert.equal(me.tier, 'hero', `${key} ${x},${z}：${JSON.stringify(me)}`); if (!q.lowPower || me.on) assert.ok(me.on && me.shown === 1 && me.w[0] === 1, `${key} ${x},${z}：${JSON.stringify(s)}`);
        if (me.on) for (const o of q.b.root.children) if (key === '南门' && o.name === 'south-gate') { assert.equal(o.layers.mask, 0, o.name); assert.notEqual(o.getObjectByName('south-gate-top').layers.mask, 0, '楼阁一直用原来的'); } else if (key === '帝释宫' && /^palace(-mid|-far)?$/.test(o.name)) assert.equal(o.layers.mask, 0, o.name); else if (/^(palace|wall|gate|ground|hall)/.test(o.name)) assert.notEqual(o.layers.mask, 0, o.name);
      }
    }
    console.log(who, '最多', Object.entries(top).map((e) => `${e[0]} ${e[1] | 0} 面`).join('、'));
  });
  test(`${who}：远处照原来的；离开就换回来`, async () => {
    for (const [x, z] of [[0, 160], [60, -70], [0, -120], [0, 0]]) { const s = await stand(q, x, z, 0); for (const [key] of on(q)) assert.ok(!s.find((p) => p.key === key).on, `${key} ${x},${z}`); for (const o of q.b.root.children) if (/^(south-gate|palace(-mid|-far)?)$/.test(o.name)) assert.notEqual(o.layers.mask, 0, o.name); }
  });
}
test('换完了就用没有洞的材质；墙真挡在镜头和人之间才换回会挖洞的', async () => {
  const q = BUILT[0]; await stand(q, 0, 178, 3.14); const part = (n) => q.b.root.getObjectByName('traya-gate-hero-' + n).material, holed = (m) => 'HERO' in m.defines || 'PEEL' in m.defines;
  assert.ok(!holed(part('wall')) && !holed(part('hall'))); assert.equal(q.b.root.getObjectByName('traya-gate-hero-wall').userData.hero, '南门', '拍照、量色差的脚本照这个名字认'); const me = new T.Vector3(0, 1.4, 191), camera = new T.PerspectiveCamera(64, 1.6, .12, 1500), see = (x, y, z) => { camera.position.set(x, y, z); camera.updateMatrixWorld(); for (let i = 0; i < 3; i++) q.b.update(q.t += 16, me, camera); return part('wall'); };
  assert.ok(!holed(see(0, 2, 184.5)), '镜头在门外正对着'); const m = see(9, 3, 197); assert.ok('PEEL' in m.defines && !('HERO' in m.defines), '镜头在墩里'); assert.ok(!holed(part('hall')));
});
test('镜头在门洞里：被洞壁挡住的不送去画，从洞口看得到的一件不少', async () => {
  const q = BUILT[0], camera = new T.PerspectiveCamera(64, 16 / 9, .12, 1500); let gone = 0;
  for (const [x, z, yaw] of [[0, 211, 0], [2, 206, .3], [-3, 202, -.4], [1, 205, 3.14]]) {
    camera.position.set(x, 1.6, z); camera.rotation.set(0, yaw, 0); camera.updateMatrixWorld(true); q.b.field.update(camera, true);
    const ball = new T.Sphere(), which = () => new Set(q.b.field.kinds.flatMap(({ name, meshes }) => meshes.flatMap((m) => Array.from({ length: m.count }, (_, j) => [name, ...m.instanceMatrix.array.slice(j * 16 + 12, j * 16 + 15)].join()))));
    const kept = which(), { high } = q.b.field.tunnel; q.b.field.tunnel.high = -1; q.b.field.update(camera, true); const all = which(); q.b.field.tunnel.high = high; assert.ok([...kept].every((k) => all.has(k)));
    for (const { name, M, R, n } of q.b.field.kinds) for (let i = 0; i < n; i++) { const key = [name, ...M.slice(i * 16 + 12, i * 16 + 15)].join(); if (kept.has(key) || !all.has(key)) continue; gone++; ball.center.set(R[i * 4], R[i * 4 + 1], R[i * 4 + 2]); ball.radius = R[i * 4 + 3];
      for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, px = ball.center.x + Math.cos(a) * ball.radius, pz = ball.center.z + Math.sin(a) * ball.radius, end = pz < z ? GATE.z0 : GATE.z1, t = (end - z) / (pz - z); if (t > 0 && t < 1) assert.ok(Math.abs(x + t * (px - x)) > GATE.half, `${name} 从洞口看得到，却没有画：${ball.center.toArray().map((v) => v | 0)}`); } }
  }
  assert.ok(gone > 100, `只少了 ${gone} 件`); q.b.field.update(camera, true);
});
test('从南门走到帝释宫前：来得及在走到跟前以前取好，换上一次、换回一次，不来回跳', async () => {
  const q = BUILT[0], log = []; await stand(q, 0, 209, 0); let was = '';
  for (let z = 209; z > -31; z -= 1.2) { const x = Math.abs(z) < 24 ? (z > 0 ? Math.min(20, (24 - z) * 3) : Math.min(20, (z + 24) * 3)) : 0, s = await stand(q, x, z, 0, 8), now = s.filter((p) => NEAR[p.key] && p.on).map((p) => p.key).join(); if (now !== was) { log.push([was = now, z]); } }
  assert.deepEqual(log.map((e) => e[0]), ['南门', '', '帝释宫'], JSON.stringify(log)); assert.ok(log[1][1] < GATE.z0 - GATE.reach - 15);
});
test('手机不换帝释宫', () => assert.ok(!BUILT[1].b.heroes.state().some((p) => p.key === '帝释宫')));
test('离开时放干净', () => { for (const { b, scene } of BUILT) { b.dispose(); assert.equal(scene.children.length, 0); } });
