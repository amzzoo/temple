// 比丘真的踩在画出来的地上（#785）：把每处场景真的建一遍，量每位比丘每个动作身体最低的一点离脚下那块地面多高。
// 往下放到 10 厘米：祇园有两级砖阶，共享地图当成斜坡，脚踏上去会陷进阶角几厘米。
// 地面是场景里实际画的三角形，不是共享地图的 elevation：两者差了，人就会浮着或陷进去。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './_browser-paths.js';
const T = await import('../public/vendor/three.module.min.js'); globalThis.fetch = async () => { throw new Error('不用下载'); };
const { createRig, BONES } = await import('../public/scene3d/bhikkhu-motion.js'), { readBody, readDress, readWhole, wear } = await import('../public/scene3d/bhikkhu-data.js');
const raw = (n) => { const b = readFileSync(new URL('../public/models/bhikkhu-' + n, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const skins = {}; function skin(kind) { // 身体上看得见的点（粗的那一档）和骨头
  if (skins[kind]) return skins[kind]; if (kind === 'tang') { const { head, levels: [g] } = readWhole(raw('tang.bin')), on = [...Array(g.position.length / 3).keys()].filter((i) => g.position[i * 3 + 1] < .16); return skins[kind] = { g, on, rig: createRig(head.joints, head.bind, head.skirt), out: new Float64Array(BONES.length * 12) }; }
  const d = readDress(raw(kind + '.bin')), g = wear(readBody(raw('body.bin'), BONES)[0], d, 0), on = [...new Set(g.index)].filter((i) => g.mark[i * 4 + 1] < .5); return skins[kind] = { g, on, rig: createRig(d.head.joints, d.head.bind), out: new Float64Array(BONES.length * 12) };
}
function points({ g, on, rig, out }, pose) {
  rig.solve(pose, out); return on.map((i) => { const p = [0, 0, 0]; for (let k = 0; k < 4; k++) { const w = g.weight[i * 4 + k] / 63; if (!w) continue; const b = g.bone[i * 4 + k] * 12; for (let r = 0; r < 3; r++) p[r] += w * (out[b + r * 4] * g.position[i * 3] + out[b + r * 4 + 1] * g.position[i * 3 + 1] + out[b + r * 4 + 2] * g.position[i * 3 + 2] + out[b + r * 4 + 3]); } return p; });
}
// 场景里画的地：一米一格收好朝上的三角形，问的时候取人那个高度上下最高的一块
function drawn(root, spots) {
  const cells = new Map(), want = new Set(); for (const [x, , z] of spots) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) want.add(`${Math.floor(x) + i},${Math.floor(z) + j}`);
  const v = [0, 1, 2].map(() => new T.Vector3()), m = new T.Matrix4(), monk = (o) => !!o && (o.name === 'bhikkhus' || monk(o.parent)); root.updateMatrixWorld(true);
  root.traverse((o) => { if (!o.isMesh || monk(o) || o.material.transparent || /sky|water|shafts|mist|contact|litter|leaf|crown|shrub|palm|grass|turf|sapling|bamboo|dew|petal/.test(o.name)) return; const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count;
    for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) { if (o.isInstancedMesh) o.getMatrixAt(k, m); else m.identity(); m.premultiply(o.matrixWorld);
      for (let i = 0; i + 2 < n; i += 3) { for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(p, ix ? ix.getX(i + j) : i + j).applyMatrix4(m); const a = v.map((q) => [q.x, q.y, q.z]), x0 = Math.floor(Math.min(a[0][0], a[1][0], a[2][0])), x1 = Math.floor(Math.max(a[0][0], a[1][0], a[2][0])), z0 = Math.floor(Math.min(a[0][2], a[1][2], a[2][2])), z1 = Math.floor(Math.max(a[0][2], a[1][2], a[2][2]));
        if ((x1 - x0 + 1) * (z1 - z0 + 1) > want.size) { for (const key of want) { const [x, z] = key.split(',').map(Number); if (x >= x0 && x <= x1 && z >= z0 && z <= z1) (cells.get(key) ?? cells.set(key, []).get(key)).push(a); } continue; }
        for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const key = `${x},${z}`; if (want.has(key)) (cells.get(key) ?? cells.set(key, []).get(key)).push(a); } } } });
  return (x, y, z) => { let best = -1e9; for (const [a, b, c] of cells.get(`${Math.floor(x)},${Math.floor(z)}`) ?? []) { const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (Math.abs(d) < 1e-9) continue; const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, w = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d; if (u < -1e-6 || w < -1e-6 || u + w > 1 + 1e-6) continue; const h = u * a[1] + w * b[1] + (1 - u - w) * c[1]; if (h < y + .15 && h > best) best = h; } return best; };
}
for (const [name, map] of [['祇园', 'jeta'], ['桑奇', 'sanchi'], ['森林道场', 'thaiforest'], ['佛光寺', 'foguang'], ['唐招提寺', 'toshodaiji'], ['径山寺', 'jingshansong'], ['桑耶寺', 'samye'], ['莫高窟', 'mogao'], ['嵩岳寺', 'songyue'], ['阿旃陀', 'ajanta'], ['婆罗浮屠', 'borobudur'], ['灵鹫山', 'gijjhakuta']]) test(`${name}：每位比丘每个动作，最低的一点离画出来的地面不超过 2 厘米`, async () => {
  const { MONKS, TIMES, play } = await import(`../public/scene3d/${map}-monks.js`), { buildScene } = await import(`../public/scene3d/${map === 'gijjhakuta' ? 'gijjhakuta-place' : map + '-scene'}.js`), whole = Math.max(...Object.values(TIMES)), at = [];
  for (let t = .5; t < whole; t += whole / 240) play(t).monks.forEach(({ pose, seen }, i) => { if (seen > 0) at.push({ t, i, pose }); });
  const scene = new T.Scene(), built = await buildScene({ scene, renderer: null, lowPower: false }), ground = drawn(built.root, at.map(({ pose: p }) => [p.x, p.y, p.z])), bad = []; let most = -1, least = 1;
  for (const { t, i, pose } of at) { let low = 1e9; for (const [x, y, z] of points(skin(MONKS[i].kind), pose)) { if (y > pose.y + .17) continue; const h = ground(x, pose.y, z); if (h > -1e8) low = Math.min(low, y - h); } most = Math.max(most, low); least = Math.min(least, low); if (!(low < .02 && low > -.10)) bad.push(`第 ${i} 位 ${t.toFixed(1)} 秒 ${(low * 100).toFixed(1)} 厘米`); }
  if (process.env.SAY) console.log(name, at.length, (least * 100).toFixed(1), (most * 100).toFixed(1), bad.length, bad.slice(0, 12)); built.dispose?.(); assert.deepEqual(bad, []);
});

test('礼塔跪下去的时候，影子跟着身体往前，手、肘、额、膝挨着地的地方有暗', async () => {
  const { MONKS, TIMES, play } = await import('../public/scene3d/sanchi-monks.js'), { rig, out } = skin(MONKS[2].kind); let down = 0, flat = 0;
  for (let t = 0; t < TIMES.offering; t += .25) { const { pose: p, sit = 0, mid = 0 } = play(t).monks[2]; if (sit < 1) continue; rig.solve(p, out); const at = (n) => { const q = rig.P[rig.B[n]]; return (q[0] - p.x) * Math.sin(p.yaw) + (q[2] - p.z) * Math.cos(p.yaw); };
    const body = [at('footL'), Math.max(at('head'), at('shinL'))]; assert.ok(mid > body[0] && mid < body[1], `${t} 秒影子在 ${mid.toFixed(2)}，身体在 ${body.map((v) => v.toFixed(2))}`); down++;
    const low = ['handL', 'handR', 'foreL', 'foreR', 'head'].map((n) => rig.P[rig.B[n]][1] - p.y); if (low[4] < .2) { flat++; assert.ok(Math.max(...low.slice(0, 2)) < .06 && Math.max(...low.slice(2, 4)) < .08, `${t} 秒手肘没有着地`); } }
  assert.ok(down > 20 && flat >= 12, `${down} ${flat}`);
});
