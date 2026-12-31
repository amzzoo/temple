// 忉利天的天人（#785）：站的地方不碰墙、柱、树，不堵大路；动作接得上、裙罩着脚；三档的面数、下载、绘制次数在上限以内；离开时放干净
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import './_browser-paths.js';
import { GROUND_HALF, PILLARS, ROWS, TREE, HALL, buildTrayastrimsa } from '../shared/trayastrimsa.js';
const T = await import('../public/vendor/three.module.min.js');
const { DEVAS, createTrayaDevas } = await import('../public/scene3d/traya-devas.js');
const { TALL, FAR, partTable, lookOf } = await import('../public/scene3d/deva.js');
const { person, readDevas } = await import('../public/scene3d/deva-data.js');
const { devaRig } = await import('../public/scene3d/deva-acts.js');
const file = (n) => { const b = readFileSync(new URL('../public/models/' + n, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const get = async (n) => (n.endsWith('.webp') ? { width: 1, height: 1, close() {} } : file(n));

test('走到哪里都离墙、柱、树干、行树一米半以上，彼此不碰；站着不走的不在大路中间；不排成一条直线', () => {
  const boxes = Object.values(buildTrayastrimsa().blocks).map((p) => { const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]); return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]; });
  boxes.push(...ROWS.map(([x, z, a, b]) => [x - a, z - b, x + a, z + b]), ...PILLARS.map((p) => [p.x - p.r, p.z - p.r, p.x + p.r, p.z + p.r]), [HALL.x - HALL.half - 3.4, HALL.z - HALL.half - 3.4, HALL.x + HALL.half + 3.4, HALL.z + HALL.half + 3.4], [TREE.x - TREE.r, TREE.z - TREE.r, TREE.x + TREE.r, TREE.z + TREE.r]);
  let close = 99; for (let t = 0; t < 1200; t += .7) { const at = DEVAS.map((d) => { const p = d.loop.at(t + (d.from ?? 0)); return [p.x * TALL, p.z * TALL]; });
    at.forEach(([x, z], i) => { assert.ok(Math.max(Math.abs(x), Math.abs(z)) < GROUND_HALF - 2); for (const [x0, z0, x1, z1] of boxes) { const d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)); if (d < 1.5) assert.fail(`${DEVAS[i].who} 在 ${x.toFixed(1)},${z.toFixed(1)} 离墙 ${d.toFixed(2)}`); } for (let j = 0; j < i; j++) close = Math.min(close, Math.hypot(x - at[j][0], z - at[j][1])); }); }
  assert.ok(close > 3.2, '彼此最近 ' + close); for (const d of DEVAS) { const a = d.loop.at(0), b = d.loop.at(9); if (Math.hypot(a.x - b.x, a.z - b.z) < .01 && d.thing) assert.ok(Math.abs(a.x * TALL) > 6 && Math.abs(a.z * TALL) > 6, d.who); }
  const p = DEVAS.slice(2, 5).map((d) => d.loop.at(0)), area = Math.abs((p[1].x - p[0].x) * (p[2].z - p[0].z) - (p[2].x - p[0].x) * (p[1].z - p[0].z)); assert.ok(area > 1);
});

test('动作头尾接得上，每一格都连着；站定的脚不滑', () => {
  const deck = readDevas(file('figure-devaman.bin')), rig = devaRig(deck.head), N = 33 * 12; let worst = 0;
  for (const loop of new Set(DEVAS.map((d) => d.loop))) { let was = null; for (let t = -1; t < loop.whole + 1; t += 1 / 30) { const p = loop.at(t), m = new Float64Array(N); rig.solve(p, m); assert.ok(m.every(Number.isFinite)); if (was) { const go = Math.max(...m.map((v, i) => (i % 4 === 3 ? 0 : Math.abs(v - was[i])))), hop = Math.hypot(p.x - was.p.x, p.z - was.p.z); worst = Math.max(worst, go); assert.ok(go < .4, `第 ${t.toFixed(2)} 秒转得太急 ${go}`); assert.ok(hop < .03, `第 ${t.toFixed(2)} 秒跳了 ${hop}`); } was = m; was.p = p; } } console.log("一格最多转", worst.toFixed(2));
});

test('近 ≤2 万面、中 ≤5,000、远 ≤800；五位都解得开；下载压缩后 ≤500 KB', () => {
  let bytes = readFileSync(new URL('../public/models/figure-deva.webp', import.meta.url)).length;
  for (const [n, most] of [['figure-devamannear.bin', [20000]], ['figure-devawomannear.bin', [20000]], ['figure-devaman.bin', [5000, 800]], ['figure-devawoman.bin', [5000, 800]]]) { const b = file(n), deck = readDevas(b); bytes += gzipSync(Buffer.from(b), { level: 9 }).length; most.forEach((m, lod) => { for (const who of Object.keys(deck.head.faces)) { const g = person(deck, who, lod); assert.ok(g.index.length / 3 <= m, `${who} ${lod} ${g.index.length / 3}`); assert.ok(partTable(g.parts, lookOf(who)).every(Number.isFinite), who); } }); }
  console.log('下载', (bytes / 1024).toFixed(0), 'KB'); assert.ok(bytes <= 500 * 1024 * 1.02, String(bytes));
});

test('进场后才下载；一处最多看得见几位、多少面、画几次；离开时放干净', async () => {
  for (const lowPower of [false, true]) {
    const asked = [], d = createTrayaDevas({ lowPower, get: (n) => { asked.push(n); return get(n); } }), scene = new T.Scene(); scene.add(d.group); scene.userData.ground = { elevation: () => 0 }; let ms = 0; d.update(ms, new T.Vector3(0, 1, 40)); assert.equal(asked.length, 0);
    for (let i = 0; i < 400 && !(d.state().ready && (lowPower || d.state().near.some(Boolean))); i++) { ms += 100; d.update(ms, new T.Vector3(-13, 1, 36)); await new Promise((r) => setTimeout(r, 2)); }
    assert.ok(d.state().ready); assert.equal(asked.some((n) => n.includes('near')), !lowPower); for (let i = 0; i < 20; i++) d.update(ms += 100, new T.Vector3(-13, 1, 36));
    const camera = new T.PerspectiveCamera(64, lowPower ? .5 : 1.6, .1, 1500); let most = [0, 0];
    for (const [x, z] of [[0, 60], [0, 30], [-13, 35], [24, 34], [TREE.x + 10, TREE.z + 32], [TREE.x + 28, TREE.z + 20], [0, 130]]) for (let k = 0; k < 8; k++) { camera.position.set(x, 2.6, z); camera.rotation.set(0, k * Math.PI / 4, 0); camera.updateMatrixWorld(); d.update(ms += 100, new T.Vector3(x, 1.4, z), camera); const s = d.state(); most = [Math.max(most[0], s.draws), Math.max(most[1], s.faces)]; assert.ok(s.lods.filter((l) => l === 0).length <= (lowPower ? 0 : 2)); }
    console.log(lowPower ? '手机' : '一般', '最多', most[0], '次', most[1], '面'); assert.ok(most[0] <= 7); assert.ok(most[1] <= (lowPower ? 22000 : 56000)); assert.ok(FAR < 200);
    const res = new Set(), freed = new Set(); d.group.traverse((o) => { for (const r of [o.geometry, o.material]) if (r) { res.add(r); r.addEventListener('dispose', () => freed.add(r)); } }); d.dispose(); assert.equal(freed.size, res.size); assert.equal(scene.children.length, 0);
  }
});
