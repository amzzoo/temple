// #321（#72 P2）：一起改状态、一起离开时名单外两层只扫一遍。结果必须和一个一个做完全一样（含回传的观看者顺序、之后的状态）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Interest } from '../server/interest.js';
import { buildWorld } from '../shared/world.js';
import { NEAR } from '../shared/rules.js';

const W = buildWorld();
const opts = () => ({ k: NEAR.k, exit: NEAR.exit, max: NEAR.max, cell: NEAR.cell, core: NEAR.core, stayX: NEAR.stayX, stayM: NEAR.stayM, regions: W.regions || {}, doorM: NEAR.doorM,
  far: NEAR.far, farMs: NEAR.farMs, distMs: NEAR.distMs, distMax: NEAR.distMax, dist: [[NEAR.dist1M, NEAR.dist1Pct / 100], [NEAR.dist2M, NEAR.dist2Pct / 100]], distRest: NEAR.dist3Pct / 100 });
const rng = (seed) => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
const xs = W.walk.map((p) => p[0]), zs = W.walk.map((p) => p[1]);
const inPoly = (x, z, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };

function build(seed, N) {
  const r = rng(seed), pos = new Map();
  while (pos.size < N) {
    const x = Math.round((Math.min(...xs) + r() * (Math.max(...xs) - Math.min(...xs))) * 100) / 100, z = Math.round((Math.min(...zs) + r() * (Math.max(...zs) - Math.min(...zs))) * 100) / 100;
    if (inPoly(x, z, W.walk)) pos.set('p' + String(pos.size).padStart(4, '0'), { x, z });
  }
  const it = new Interest(opts()), ids = [...pos.keys()];
  let now = 1_000_000;
  for (let i = 0; i < 12; i++) { now += 1000; it.index(pos); it.update(ids, now); } // 三层都算好
  return { it, ids, r };
}
const dump = (it) => JSON.stringify({ L: it.layers.map((m) => [...m].map(([v, s]) => [v, [...s]])), due: [1, 2].map((l) => [...it.due[l]]), w: [...it.watchers].map(([k, s]) => [k, [...s]]),
  sets: [...it.sets].map(([k, s]) => [k, [...s]]), pins: [...it.pins].map(([k, m]) => [k, [...m]]), gt: [...it.gt.keys()] });

for (const seed of [1, 2, 3]) {
  test(`#321 audienceOfMany 和一个一个 audienceOf 一样（种子 ${seed}）`, () => {
    const { it, ids, r } = build(seed, 400);
    const pick = new Set(ids.filter(() => r() < 0.3));
    for (const l of [1, 2]) {
      const many = it.audienceOfMany(l, pick);
      assert.ok([...many.values()].reduce((n, s) => n + s.size, 0) > 0, `第 ${l} 层要有人，不然比对没有意义`);
      for (const id of pick) assert.deepEqual([...many.get(id)], [...it.audienceOf(l, id)], `${l} ${id}`);
    }
  });
  test(`#321 forgetMany 和照顺序 forget 完全一样（种子 ${seed}）`, () => {
    const a = build(seed, 400), b = build(seed, 400);
    assert.equal(dump(a.it), dump(b.it));
    const r = rng(seed * 7), gone = a.ids.filter(() => r() < 0.4);
    for (const id of gone.slice(0, 3)) { a.it.stopViewing(id); b.it.stopViewing(id); } // 有的人已经断线（不再观看），有的人还在看
    a.it.ops = []; b.it.ops = [];
    const many = a.it.forgetMany(gone);
    const seq = new Map(gone.map((id) => [id, b.it.forget(id)]));
    for (const id of gone) assert.deepEqual(many.get(id), seq.get(id), id);
    assert.deepEqual(a.it.ops, b.it.ops);
    assert.equal(dump(a.it), dump(b.it));
  });
}
