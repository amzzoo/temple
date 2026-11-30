// #320：整群不动就三层都不算（实验 A）+ near() 只扫有人的范围。结果必须和原来的实现完全一样：
// 原来的 server/interest.js 原样留在 test/fixtures/interest-ref.js 当对照，两份照同样的操作并排跑，每一批比对
// update 回传的变化（含顺序）、三层名单（含顺序）、pin（含顺序和到期时间）、远处两层的到期时间、反查表、区域人数，
// 以及鞠躬（force）、离寺（forget）的回传。场景 × 种子 × 200 批，含鞠躬的 pin、离寺、断线重连、新来的人、后台改参数。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Interest } from '../server/interest.js';
import { Interest as Ref } from './fixtures/interest-ref.js';
import { buildWorld } from '../shared/world.js';
import { NEAR } from '../shared/rules.js';

const W = buildWorld();
const opts = (extra = {}) => ({ k: NEAR.k, exit: NEAR.exit, max: NEAR.max, cell: NEAR.cell, core: NEAR.core, stayX: NEAR.stayX, stayM: NEAR.stayM, regions: W.regions || {}, doorM: NEAR.doorM,
  far: NEAR.far, farMs: NEAR.farMs, distMs: NEAR.distMs, distMax: NEAR.distMax, dist: [[NEAR.dist1M, NEAR.dist1Pct / 100], [NEAR.dist2M, NEAR.dist2Pct / 100]], distRest: NEAR.dist3Pct / 100, ...extra });
const rng = (seed) => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
const inPoly = (x, z, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
const bbox = (poly) => [Math.min(...poly.map((p) => p[0])), Math.max(...poly.map((p) => p[0])), Math.min(...poly.map((p) => p[1])), Math.max(...poly.map((p) => p[1]))];
const cm = (v) => Math.round(v * 100) / 100;
const regionAt = (x, z) => { for (const [id, r] of Object.entries(W.regions)) if (inPoly(x, z, r.poly)) return id; return null; };
const spotIn = (r, poly) => { const b = bbox(poly); for (;;) { const x = cm(b[0] + r() * (b[1] - b[0])), z = cm(b[2] + r() * (b[3] - b[2])); if (inPoly(x, z, poly)) return { x, z }; } };
const outside = (r) => { for (;;) { const p = spotIn(r, W.walk); if (!regionAt(p.x, p.z)) return p; } };
const lectures = Object.keys(W.regions).filter((k) => k.startsWith('lecture'));

// 一个人每批（200 ms）朝目的地走 0.25 米，到了换一个目的地
const stepTo = (p, t) => { const dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz); if (d <= 0.25) return { x: t.x, z: t.z, arrived: true }; return { x: cm(p.x + (dx / d) * 0.25), z: cm(p.z + (dz / d) * 0.25), arrived: false }; };

// 状态（含顺序）：每个观看者的三层、pin、到期时间；反查表；区域人数
function state(it) {
  const o = {};
  for (const l of [0, 1, 2]) o['L' + l] = [...it.layers[l]].map(([v, s]) => [v, [...s]]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  o.pins = [...it.pins].map(([v, m]) => [v, [...m]]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  for (const l of [1, 2]) o['due' + l] = [...it.due[l]].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  if (it.reverse) o.watchers = [...it.watchers].map(([id, s]) => [id, [...s]]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  o.counts = it.counts;
  return o;
}

// kind：still / regions / door / walk / events；reverse：主线程（true）或 worker 的副本（false）；ops：主线程把操作记下来送给 worker（比对操作本身）
function run(kind, seed, { N = 150, batches = 200, reverse = true, ops = false } = {}) {
  const r = rng(seed), pos = new Map(), plan = new Map(); // plan：id -> 目的地（null = 不动）
  const id = (i) => 'p' + String(i).padStart(4, '0');
  let nextId = 0;
  const add = (role) => {
    const v = id(nextId++); let p;
    if (role === 'hall') p = spotIn(r, W.regions.hall.poly);
    else if (role === 'lecture') p = spotIn(r, W.regions[lectures[nextId % lectures.length]].poly);
    else p = outside(r);
    pos.set(v, p); plan.set(v, role === 'walk' ? outside(r) : role === 'door' ? { door: true, in: true, t: { x: W.regions.hall.door.x + (r() - 0.5) * 4, z: W.regions.hall.door.z - 4 } } : null);
    return v;
  };
  for (let i = 0; i < N; i++) {
    const q = i / N;
    if (kind === 'still') add(q < 0.8 ? 'hall' : 'stand');
    else if (kind === 'walk') add('walk');
    else if (kind === 'door') add(i < 4 ? 'door' : q < 0.6 ? 'hall' : q < 0.8 ? 'lecture' : 'walk');
    else add(q < 0.6 ? 'hall' : q < 0.8 ? 'lecture' : q < 0.9 ? 'walk' : 'stand'); // regions、events
  }
  let A = new Ref(opts({ reverse })), B = new Interest(opts({ reverse }));
  if (ops) { A.ops = []; B.ops = []; }
  const viewing = new Set(pos.keys());
  let now = 1_000_000;
  const both = (f, what) => { const a = f(A), b = f(B); if (JSON.stringify(b) !== JSON.stringify(a)) assert.deepEqual(b, a, `${kind} 种子 ${seed}：${what}`); return a; }; // 先比字串（快），不一样再用 deepEqual 印出差在哪
  for (let t = 0; t < batches; t++) {
    now += 200;
    // 走动
    for (const [v, pl] of plan) {
      if (!pl || !pos.has(v)) continue;
      if (pl.door) { const s = stepTo(pos.get(v), pl.t); pos.set(v, { x: s.x, z: s.z }); if (s.arrived) { pl.in = !pl.in; const d = W.regions.hall.door; pl.t = { x: cm(d.x + (r() - 0.5) * 4), z: cm(d.z + (pl.in ? -4 : 4)) }; } continue; }
      const s = stepTo(pos.get(v), pl); pos.set(v, { x: s.x, z: s.z }); if (s.arrived) plan.set(v, outside(r));
    }
    if (kind === 'events') {
      // 鞠躬：每 3 批几个人向附近（或殿里殿外）的人鞠躬
      if (t % 3 === 1) for (let j = 0; j < 4; j++) {
        const ids = [...viewing], to = ids[Math.floor(r() * ids.length)], all = [...pos.keys()], by = all[Math.floor(r() * all.length)];
        const until = now + (r() < 0.5 ? 10_000 : 1_500); both((it) => it.force(to, by, until), `force ${to} ${by}`);
      }
      // 离寺：每 7 批一个人
      if (t % 7 === 3) { const all = [...pos.keys()], v = all[Math.floor(r() * all.length)]; pos.delete(v); plan.delete(v); viewing.delete(v); both((it) => it.forget(v), `forget ${v}`); }
      // 断线（暂离，人还在）、再回来（像 hello：place + update）
      if (t % 11 === 5) { const ids = [...viewing], v = ids[Math.floor(r() * ids.length)]; viewing.delete(v); A.stopViewing(v); B.stopViewing(v); }
      if (t % 11 === 9) { const v = [...pos.keys()].find((x) => !viewing.has(x)); if (v) { viewing.add(v); both((it) => { it.place(v, { ...pos.get(v) }); return it.update([v], now); }, `rejoin ${v}`); } }
      // 新来的人（hello）
      if (t % 13 === 6) { const v = add(r() < 0.5 ? 'hall' : 'walk'); viewing.add(v); both((it) => { it.place(v, { ...pos.get(v) }); return it.update([v], now); }, `join ${v}`); }
      // 后台改兴趣范围
      if (t === 120) { const o = opts({ k: 40, exit: 50, max: 60, far: 100 }); A.configure(o); B.configure(o); assert.equal(B.gt.size, 0, '后台改兴趣范围以后跳过的记号全部清掉'); }
      // worker 重开（aoi.js 的 onRestart → resyncOps）：新的副本是空的，照主线程整份送过去的位置和名单接着算；之后换成比对两份新的副本
      if (t === 160) {
        const take = (it) => { const keep = it.ops; it.ops = []; it.resyncOps(); const o = it.ops; it.ops = keep; return o; };
        const oa = take(A), ob = take(B); assert.equal(B.gt.size, 0, '主线程 resyncOps 以后跳过的记号全部清掉'); assert.deepEqual(ob, oa, `${kind} 种子 ${seed}：resyncOps 送的整份`);
        const o = opts({ k: 40, exit: 50, max: 60, far: 100, reverse: false });
        const A2 = new Ref(o), B2 = new Interest(o); A2.replay(oa); B2.replay(ob); A = A2; B = B2;
        both(state, `第 ${t} 批 worker 重开以后的状态`);
      }
      // 离寺、hello 之后、下一次 index 之前就重算别人（正式的 main.js 不会这样，照样要一样）
      if (t % 7 === 3 || t % 13 === 6) { const early = [...viewing].filter((_, i) => i % 5 === (t + 2) % 5); both((it) => it.update(early, now), `第 ${t} 批 index 之前的 update`); }
    }
    const copy = () => { const m = new Map(); for (const [v, p] of pos) m.set(v, { x: p.x, z: p.z }); return m; };
    A.index(copy()); B.index(copy());
    const slice = [...viewing].filter((_, i) => i % 5 === t % 5);
    both((it) => it.update(slice, now), `第 ${t} 批 update`);
    both(state, `第 ${t} 批的状态`);
    if (ops) { both((it) => it.ops, `第 ${t} 批的操作`); A.ops = []; B.ops = []; }
  }
  return B.stats;
}

const SEEDS = [1, 7, 42];
for (const kind of ['still', 'regions', 'door', 'walk', 'events']) {
  test(`整群不动就不算（#320）：${kind} × ${SEEDS.length} 个种子 × 200 批，和原来的实现逐批完全一样`, () => {
    let idle = 0;
    for (const [i, s] of SEEDS.entries()) idle += run(kind, s, { reverse: i !== 1, N: kind === 'walk' ? 100 : 150 }).idle; // 第二个种子用 worker 的副本（没有反查表）；大家都在走的最慢（没得跳过），人少一点
    if (kind === 'still' || kind === 'regions') assert.ok(idle > 0, `${kind}：整群不动的人真的跳过了（${idle}）`);
  });
}

test('整群不动就不算（#320）：主线程记操作送给 worker 时（ops）不用，操作和原来的一模一样', () => {
  const st = run('events', 5, { ops: true, batches: 80 });
  assert.equal(st.idle, 0);
});
