// 每一处的比丘都要守的（#785）：不碰墙和树、一格一格接得上、手拿得到东西、脸不同、下载和绘制次数有上限、看不到大家时不画。各处的测试只写自己的路线。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import './_browser-paths.js';
const T = await import('../public/vendor/three.module.min.js');
const { createRig, BONES } = await import('../public/scene3d/bhikkhu-motion.js');
const { createBhikkhus } = await import('../public/scene3d/bhikkhu.js');
const { MODEL_FILE } = await import('../server/static-routes.js');
const { HEAD, HEAD_NEAR, PARTS, PARTS_NEAR } = await import('../public/scene3d/bhikkhu-tang.js');
const file = (n) => readFileSync(new URL('../public/models/bhikkhu-' + n, import.meta.url)), buffer = (n) => { const b = file(n); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const apart = (x, z, poly) => { // 点离多边形多远；里面是 0
  let inside = false, d = 1e9; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[j], [bx, bz] = poly[i], l = (bx - ax) ** 2 + (bz - az) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l)); d = Math.min(d, Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az))); if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside; }
  return inside ? 0 : d;
};
// place：jeta-monks.js 那样的模组；blocks、elevation：共享地图；whole：几秒以内都查过；spots：绕着看的几个位置；skip(i, 名字)：这一位本来就要靠着的东西；also：这一处自己的规矩
export function monksKeep(name, { MONKS, THINGS, play, FLAT = false }, { blocks, elevation, whole, spots, skip = () => false, also = () => {}, step = .25 }) {
  test(`${name}：各走各的，不碰墙和树，彼此不撞`, () => {
    for (let t = 0; t < whole; t += step) {
      const all = play(t).monks, p = all.filter((m) => m.seen > 0); also(all, t);
      all.forEach(({ pose, seen }, i) => { if (seen > 0) for (const [k, poly] of Object.entries(blocks)) { if (skip(i, k)) continue; const d = apart(pose.x, pose.z, poly); assert.ok(d > .24, `第 ${i} 位 ${t} 秒离 ${k} 只有 ${d.toFixed(2)} 米（${pose.x.toFixed(1)}, ${pose.z.toFixed(1)}）`); } });
      for (let i = 0; i < p.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(p[i].pose.x - p[j].pose.x, p[i].pose.z - p[j].pose.z) > .9, `${t} 秒两位碰到了`);
    }
  });
  test(`${name}：一段接一段不跳，脚不陷进地里`, () => {
    const H = .04, turned = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))); let was = play(0).monks;
    for (let t = H; t < whole + 5; t += H) {
      const p = play(t).monks; p.forEach(({ pose: a, seen }, i) => {
        const { pose: b, seen: old } = was[i]; if (!(Math.min(seen, old) > 0)) return; const at = `第 ${i} 位 ${t.toFixed(2)} 秒`;
        assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < .05, `${at}跳了一下`); assert.ok(turned(a.yaw, b.yaw) < .09, `${at}转得太急 ${turned(a.yaw, b.yaw)}`); assert.ok(Math.abs(a.drop - b.drop) < .035 && Math.abs(a.fore - b.fore) < .035, `${at}身子跳了一下`);
        for (const f of ['footL', 'footR']) { const u = a[f].world, v = b[f].world, d = Math.hypot(...u.map((k, j) => k - v[j])); assert.ok(d < .17, `${at}脚跳了一下 ${d.toFixed(2)}`); assert.ok(u[1] > elevation(a.x, a.z) - .16, `${at}脚在地面以下`); }
        for (const s of ['armL', 'armR']) if (a[s]?.goal && b[s]?.goal) { const d = Math.hypot(...a[s].goal.map((k, j) => k - b[s].goal[j])); assert.ok(d < .09, `${at}手跳了一下 ${d.toFixed(2)}`); }
      }); was = p;
    }
  });
  test(`${name}：手够得到手里的东西`, () => {
    const rigs = MONKS.map((m) => { const b = buffer(m.kind + '.bin'), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); return createRig(h.joints.map((q) => q.map((v) => v * (m.size ?? 1))), h.bind, h.skirt); }), out = new Float64Array(BONES.length * 12);
    for (let t = 0; t < whole; t += step * 2) play(t).monks.forEach(({ pose: p, seen }, i) => { if (!seen) return; rigs[i].solve(p, out); for (const s of ['L', 'R']) { const g = p['arm' + s]?.goal; if (!g) continue; const c = Math.cos(p.yaw), e = Math.sin(p.yaw), at = [p.x + c * g[0] + e * g[2], p.y + g[1], p.z - e * g[0] + c * g[2]], d = Math.hypot(...at.map((v, k) => v - rigs[i].P[rigs[i].B['hand' + s]][k])); assert.ok(d < .055, `第 ${i} 位的${s === 'L' ? '左' : '右'}手在 ${t} 秒差 ${(d * 100).toFixed(1)} 厘米`); } });
  });
  test(`${name}：脸都不同；下载 400 KB 以内（唐式的颜色在贴图里，800 KB），手机少一半以上`, () => {
    assert.equal(new Set(MONKS.map((m) => JSON.stringify(m.face))).size, MONKS.length); const kinds = [...new Set(MONKS.map((m) => m.kind))], sum = (l) => l.reduce((n, f) => n + (f.endsWith('.webp') ? file(f).length : gzipSync(file(f)).length), 0), tang = kinds.includes('tang'), wool = MONKS.some((m) => m.over), south = MONKS.some((m) => m.face.south && m.kind !== 'tang'), rest = kinds.filter((k) => k !== 'tang'), body = (n) => (rest.length ? [n] : []), small = sum([...body('body.bin'), ...rest.flatMap((k) => [k + '.bin', k + '.webp']), ...(tang ? PARTS : []), ...(south ? HEAD : []), ...(wool ? ['wool.bin', 'wool.webp'] : [])]), all = small + sum([...body('body-near.bin'), ...rest.map((k) => k + '-near.bin'), ...(tang ? PARTS_NEAR : []), ...(south ? HEAD_NEAR : []), ...(wool ? ['wool-near.bin'] : [])]);
    for (const n of [...kinds.flatMap((k) => [k + '.bin', k + '-near.bin', k + '.webp']), ...(tang ? [...PARTS, ...PARTS_NEAR] : []), ...(south ? [...HEAD, ...HEAD_NEAR] : []), ...(wool ? ['wool.bin', 'wool-near.bin', 'wool.webp'] : [])]) assert.match('bhikkhu-' + n, MODEL_FILE, '服务器不放行');
    assert.ok(all < (tang ? 800 : 400) * 1024, `${(all / 1024).toFixed(0)} KB`); assert.ok(small < all / 2, `${(small / 1024).toFixed(0)} KB`);
  });
  test(`${name}：最多画六次；手机不下载细的；看不到大家时不画、不下载；一格不到半毫秒`, async () => {
    for (const lowPower of [false, true]) {
      const asked = []; let t = 30; const scene = new T.Scene(), b = createBhikkhus({ monks: MONKS, things: THINGS, play, lowPower, flat: FLAT, now: () => t, get: async (n) => { asked.push(n); return n.endsWith('.webp') ? { width: 1, height: 1 } : buffer(n); } }); scene.userData.ground = { elevation, light: { dir: [.5, .8, .3], cast: .5, soft: .1 } }; scene.add(b.group); const see = (x, z, ms) => b.update(ms, { x, y: 1, z });
      b.group.visible = false; for (let i = 0; i < 40; i++) see(...spots[0], i * 100); await new Promise((r) => setTimeout(r, 20)); assert.deepEqual(asked, [], '看不到大家时不下载');
      b.group.visible = true; for (let i = 0; i < 80 * spots.length && b.state().kinds.some(([, s]) => s[1] === null || !lowPower && s[0] === null); i++) { const { pose } = play(t).monks[(i >> 2) % MONKS.length]; see(pose.x, pose.z, 4000 + i * 100); await new Promise((r) => setTimeout(r, 15)); }
      assert.equal(asked.some((n) => n.includes('near')), !lowPower); let most = 0, faces = 0; const took = [];
      for (t = 0; t < whole; t += whole / 60) for (const [x, z] of spots) { const from = performance.now(); see(x, z, 90000 + t * 1000); took.push(performance.now() - from); const on = b.group.children.filter((o) => o.visible); most = Math.max(most, on.length); faces = Math.max(faces, ...on.map((o) => (/^bhikkhu-/.test(o.name) && o.geometry.index.count / 3) || 0)); }
      const ms = took.sort((a, b) => a - b)[took.length >> 1]; // 取中间那一格：刚开始还没编译好的、机器正忙的不算
      assert.ok(most <= 6, `${most} 次`); assert.ok(faces <= (lowPower ? 5100 : 20000), `${faces} 面`); assert.ok(ms < .5, `一格 ${ms.toFixed(2)} 毫秒`); for (const o of b.group.children) assert.equal(o.castShadow, false); b.dispose(); assert.equal(b.group.parent, null);
    }
  });
}
