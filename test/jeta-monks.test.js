// 祇园里的四位比丘：走的路不碰墙和树、不占着阶道中间；一格一格接得上；手拿得到东西；看不到大家时不画；画的次数、下载多大。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import './_browser-paths.js';
import { buildJeta, elevation } from '../shared/jeta.js';

const T = await import('../public/vendor/three.module.min.js');
const { MONKS, THINGS, ROUND, TIMES, play } = await import('../public/scene3d/jeta-monks.js');
const { createRig, BONES } = await import('../public/scene3d/bhikkhu-motion.js');
const { createBhikkhus } = await import('../public/scene3d/bhikkhu.js');
const file = (n) => readFileSync(new URL('../public/models/bhikkhu-' + n, import.meta.url)), w = buildJeta(), polys = Object.entries(w.blocks);
const buffer = (n) => { const b = file(n); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const apart = (x, z, poly) => { // 点离多边形多远；里面是 0
  let inside = false, d = 1e9; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[j], [bx, bz] = poly[i], l = (bx - ax) ** 2 + (bz - az) ** 2, t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l)); d = Math.min(d, Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az))); if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside; }
  return inside ? 0 : d;
};
const WHOLE = Math.max(ROUND, TIMES.pacing, TIMES.sweeping);

test('四位各走各的：不碰墙和树，不进阶道和讲堂前的正中，彼此不撞', () => {
  for (let t = 0; t < WHOLE; t += .25) {
    const p = play(t).monks.filter((m) => m.seen > 0);
    for (const { pose } of p) for (const [k, poly] of polys) { const d = apart(pose.x, pose.z, poly); assert.ok(d > .24, `${t} 秒离 ${k} 只有 ${d.toFixed(2)} 米（${pose.x.toFixed(1)}, ${pose.z.toFixed(1)}）`); }
    for (const { pose: { x, z } } of p) { assert.ok(!(x > -9 && x < 30 && Math.abs(z) < 2), '阶道中间要空着'); assert.ok(!(Math.abs(x - 9) < 2 && z < -6 && z > -20), '讲堂前面要空着'); }
    for (let i = 0; i < p.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(p[i].pose.x - p[j].pose.x, p[i].pose.z - p[j].pose.z) > .9, `${t} 秒两位碰到了`);
  }
});

test('一段接一段不跳：人、方向、脚都接得上，脚不陷进地里', () => {
  const H = .04; let was = play(0).monks;
  for (let t = H; t < WHOLE + 5; t += H) {
    const p = play(t).monks;
    p.forEach(({ pose: a, seen }, i) => {
      const { pose: b, seen: old } = was[i]; if (!(Math.min(seen, old) > 0)) return;
      assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < .05, `${i} 在 ${t.toFixed(2)} 秒跳了一下`); assert.ok(Math.abs(Math.atan2(Math.sin(a.yaw - b.yaw), Math.cos(a.yaw - b.yaw))) < .09, `${i} 在 ${t.toFixed(2)} 秒转得太急`);
      for (const f of ['footL', 'footR']) { const u = a[f].world, v = b[f].world; assert.ok(Math.hypot(...u.map((k, j) => k - v[j])) < .17, `${i} 的脚在 ${t.toFixed(2)} 秒跳了一下 ${Math.hypot(...u.map((k, j) => k - v[j]))}`); assert.ok(u[1] > a.y - .12, '脚在地面以下'); }
    });
    was = p;
  }
});

test('手够得到手里的东西', () => {
  const rigs = MONKS.map((m) => { const b = buffer(m.kind + '.bin'), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); assert.deepEqual(h.bones, [...BONES]); return createRig(h.joints, h.bind); }), out = new Float64Array(BONES.length * 12); let worst = 0;
  for (let t = 0; t < WHOLE; t += .5) play(t).monks.forEach(({ pose: p, seen }, i) => { if (!seen) return; rigs[i].solve(p, out); for (const s of ['L', 'R']) { const g = p['arm' + s]?.goal; if (!g) continue; const c = Math.cos(p.yaw), e = Math.sin(p.yaw), at = [p.x + c * g[0] + e * g[2], p.y + g[1], p.z - e * g[0] + c * g[2]], d = Math.hypot(...at.map((v, k) => v - rigs[i].P[rigs[i].B['hand' + s]][k])); worst = Math.max(worst, d); assert.ok(d < .055, `${i} 的${s === 'L' ? '左' : '右'}手在 ${t} 秒差 ${(d * 100).toFixed(1)} 厘米`); } });
});

test('四张脸不同；下载连手里的器物不超过 400 KB，手机少一半以上', () => {
  assert.equal(new Set(MONKS.map((m) => JSON.stringify([m.face, m.tone]))).size, MONKS.length);
  const kinds = [...new Set(MONKS.map((m) => m.kind))], size = (n) => (n.endsWith('.webp') ? file(n).length : gzipSync(file(n)).length), small = ['body.bin', ...kinds.flatMap((k) => [k + '.bin', k + '.webp'])].reduce((n, f) => n + size(f), 0), all = small + ['body-near.bin', ...kinds.map((k) => k + '-near.bin')].reduce((n, f) => n + size(f), 0);
  assert.ok(all < 400 * 1024, `${(all / 1024).toFixed(0)} KB`); assert.ok(small < all / 2, `${(small / 1024).toFixed(0)} KB`);
});

test('画的次数：最多六次；手机不下载细的；看不到大家时不画、不下载；一格不到半毫秒', async () => {
  for (const lowPower of [false, true]) {
    const asked = []; let t = 30; const scene = new T.Scene(), b = createBhikkhus({ monks: MONKS, things: THINGS, play, lowPower, now: () => t, get: async (n) => { asked.push(n); return n.endsWith('.webp') ? { width: 1, height: 1 } : buffer(n); } }); scene.userData.ground = { elevation, light: { dir: [.5, .8, .3], cast: .5, soft: .1 } }; scene.add(b.group);
    b.group.visible = false; for (let i = 0; i < 40; i++) b.update(i * 100, { x: 0, y: 1, z: -12 }); await new Promise((r) => setTimeout(r, 20)); assert.deepEqual(asked, [], '看不到大家时不下载');
    b.group.visible = true; for (let i = 0; i < 60; i++) { b.update(4000 + i * 100, { x: 12, y: 1, z: -10 }); await new Promise((r) => setTimeout(r, 25)); }
    assert.equal(asked.some((n) => n.includes('near')), !lowPower); let most = 0, tris = 0; const spots = [[12, -10], [-5, -26], [-20, 11], [40, 0], [0, -10]], t0 = process.cpuUsage(); let n = 0;
    for (t = 0; t < WHOLE; t += 2.5) for (const [x, z] of spots) { b.update(20000 + t * 1000, { x, y: 1, z }); n++; const on = b.group.children.filter((o) => o.visible); most = Math.max(most, on.length); tris = Math.max(tris, ...on.map((o) => (o.name.startsWith('bhikkhu-') && o.geometry.index.count / 3) || 0)); }
    const cpu = process.cpuUsage(t0); assert.ok(most <= 6, `${most} 次`); assert.ok(tris <= (lowPower ? 5100 : 20000), `${tris} 面`); assert.ok((cpu.user + cpu.system) / 1000 / n < .5, `一格 ${((cpu.user + cpu.system) / 1000 / n).toFixed(2)} 毫秒`);
    for (const o of b.group.children) assert.equal(o.castShadow, false); b.dispose(); assert.equal(b.group.parent, null);
  }
});
