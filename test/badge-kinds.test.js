// #579 7414595932：人数由服务器分类。在线的人照 tg 分成普通访客 / 测试 / 维护 / NPC（预留），跟着 present 在同几处加减；
// 公开的数字（count、各图人数、快照）只数普通访客；tg 进存档、重启后照旧；宽限期过了同一个 token 回来，照 token 表给回标识。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Room, approachPoint, KINDS, TAG_TTL_MS, TAG_MAX } from '../shared/room.js';
import { GO_MS, GRACE_MS } from '../shared/rules.js';
import { buildWorld } from '../shared/world.js';
import { buildBamboo } from '../shared/bamboo.js';

const tok = (s) => (s + 'abcdefghijklmnopqrstuvwxyz').slice(0, 24);
const BAMBOO = buildBamboo();
const mk = (clock) => new Room({ now: () => clock.t, seats: 300, maps: { nalanda: buildWorld({ courts: 4 }), bamboo: BAMBOO } });
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
// 跟着改的数 = 扫一遍算出来的数；四类加起来 = 实际在线；公开的各图人数加起来 = 公开人数
function check(room, why) {
  const s = room.countsScan();
  assert.deepEqual(room.kinds, s.kinds, why + '：分类');
  assert.deepEqual(room.publicMapCounts(), s.mcPub, why + '：公开的各图人数');
  assert.deepEqual(room.mapCounts(), room.mapCountsScan(), why + '：各图人数');
  assert.equal(sum(room.kindCounts()), room.presentCount(), why + '：四类加起来是实际在线');
  assert.equal(sum(room.publicMapCounts()), room.publicCount(), why + '：公开的各图人数加起来是公开人数');
}
function travel(room, clock, p) {
  const to = p.map === 'bamboo' ? 'nalanda' : 'bamboo', w = room.maps[p.map].world;
  const at = approachPoint(Object.keys(w.objects).find((o) => w.objects[o].to === to), w.spawn, w);
  p.x = p.dx = at.x; p.z = p.dz = at.z; p.mt = clock.t; clock.t += GO_MS + 1;
  return room.go(p.id, to);
}

test('#579 分类：KINDS 是 普通 / 测试 / 维护 / NPC，kindCounts 的键照它', () => {
  assert.deepEqual(KINDS, ['visitors', 'test', 'maint', 'npc']);
  assert.deepEqual(Object.keys(mk({ t: 1 }).kindCounts()), KINDS);
});

test('#579 性质：join（带票、不带票）/ disconnect / remove / go / 宽限期到 / 重启，计数随时等于扫一遍', () => {
  const clock = { t: 20_000_000 };
  let room = mk(clock);
  let seed = 5; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const toks = Array.from({ length: 16 }, (_, i) => tok('kind' + i));
  for (let step = 0; step < 600; step++) {
    clock.t += 700;
    const k = toks[(rnd() * toks.length) | 0], id = room.byToken.get(k), p = id && room.people.get(id), r = rnd();
    if (!p || r < 0.25) room.join(k, rnd() < 0.3 ? 1 + ((rnd() * 2) | 0) : 0);
    else if (r < 0.45) room.disconnect(p.id);
    else if (r < 0.52) room.remove(p.id);
    else if (r < 0.56) { clock.t += GRACE_MS; room.tick(); }
    else if (r < 0.58) { const d = JSON.parse(JSON.stringify(room.toJSON())); room = mk(clock); room.restore(d); } // 重启
    else if (p.online) travel(room, clock, p);
    check(room, `第 ${step} 步`);
  }
});

test('#579 公开人数：快照、各图人数只数普通访客；容量照实际占用', () => {
  const clock = { t: 30_000_000 };
  const room = new Room({ now: () => clock.t, seats: 3, maps: { nalanda: buildWorld({ courts: 4 }), bamboo: BAMBOO } });
  const v = room.join(tok('pv')).person, t = room.join(tok('pt'), 1).person;
  assert.equal(room.presentCount(), 2); assert.equal(room.publicCount(), 1);
  assert.deepEqual(room.kindCounts(), { visitors: 1, test: 1, maint: 0, npc: 0 });
  const s = room.snapshot(v.id); assert.equal(s.count, 1); assert.deepEqual(s.mc, { nalanda: 1, bamboo: 0 });
  assert.deepEqual(travel(room, clock, t).reply, []);
  assert.deepEqual(room.publicMapCounts(), { nalanda: 1, bamboo: 0 }, '带标识的人传送：公开的各图人数不变');
  assert.deepEqual(room.mapCounts(), { nalanda: 1, bamboo: 1 }, '实际的各图人数跟着变');
  assert.deepEqual(travel(room, clock, v).reply, []);
  assert.deepEqual(room.publicMapCounts(), { nalanda: 0, bamboo: 1 });
  room.join(tok('pm'), 2);
  assert.deepEqual(room.join(tok('pfull')), { error: 'full' }, '座位照实际占用：带标识的人也占座');
});

test('#579 a：重启后 tg 照旧，回来还是带标识，不算进公开人数', () => {
  const clock = { t: 40_000_000 };
  const r1 = mk(clock); r1.join(tok('ra'), 2); r1.join(tok('rb'));
  const d = JSON.parse(JSON.stringify(r1.toJSON()));
  clock.t += 5000;
  const r2 = mk(clock); r2.restore(d);
  check(r2, '读回来'); assert.equal(r2.presentCount(), 0);
  const a = r2.join(tok('ra')); assert.equal(a.resumed, true); assert.equal(a.person.tg, 2);
  r2.join(tok('rb'));
  assert.equal(r2.publicCount(), 1); assert.deepEqual(r2.kindCounts(), { visitors: 1, test: 0, maint: 1, npc: 0 });
  check(r2, '回来以后');
  // 不认得的值照普通访客
  const bad = { ...d, people: d.people.map((p) => ({ ...p, tg: p.tg ? 9 : undefined })) };
  const r3 = mk(clock); r3.restore(bad); assert.ok([...r3.people.values()].every((p) => !p.tg));
});

test('#579 a：宽限期过了同一个 token 回来，照 token 表给回标识；别的 token 不给；24 小时到期；也进存档', () => {
  const clock = { t: 50_000_000 };
  const room = mk(clock);
  const a = room.join(tok('ga'), 1).person;
  room.disconnect(a.id); clock.t += GRACE_MS + 1; room.tick();
  assert.equal(room.people.size, 0, '宽限期到了，人物没了');
  const back = room.join(tok('ga')); assert.equal(back.resumed, false); assert.equal(back.person.tg, 1, '新建人物照表给');
  assert.equal('tg' in room.join(tok('gother')).person, false, '别的 token 不给');
  check(room, '回来以后');
  // 存档带 token 表；重启、再过宽限期，同一个 token 还是带标识
  room.disconnect(back.person.id);
  const d = JSON.parse(JSON.stringify(room.toJSON()));
  assert.deepEqual(d.tags.map((e) => e.slice(0, 2)), [[tok('ga'), 1]]);
  const r2 = mk(clock); r2.restore(d);
  clock.t += GRACE_MS + 1; r2.tick(); assert.equal(r2.byToken.has(tok('ga')), false);
  assert.equal(r2.join(tok('ga')).person.tg, 1, '重启后表还在');
  // 最后一次上线、断线后 24 小时到期
  r2.disconnect(r2.people.get(r2.byToken.get(tok('ga'))).id);
  clock.t += TAG_TTL_MS; r2.tick();
  assert.equal('tg' in r2.join(tok('ga')).person, false, '24 小时到期');
  // 过期的不读回来；没有标识的人，存档不写 tags（旧存档样子不变）
  const plain = mk(clock); plain.join(tok('np'));
  assert.equal('tags' in plain.toJSON(), false);
  const r3 = mk(clock); r3.restore({ ...d, people: [], tags: [[tok('old'), 2, clock.t - 1], ['bad token', 1, clock.t + 1000], [tok('x'), 7, clock.t + 1000]] });
  assert.equal(r3.tagged.size, 0, '过期、token 不对、不认得的值都不要');
});

test('#579 a：token 表最多 TAG_MAX 个，最旧的先丢', () => {
  const clock = { t: 60_000_000 };
  const room = new Room({ now: () => clock.t, seats: TAG_MAX + 10 });
  for (let i = 0; i <= TAG_MAX; i++) { room.join(tok('cap' + i), 1); clock.t += 1; }
  assert.equal(room.tagged.size, TAG_MAX);
  assert.equal(room.tagged.has(tok('cap0')), false, '最旧的丢掉');
  assert.equal(room.tagged.has(tok('cap' + TAG_MAX)), true);
});

test('#579 b：公开人数、分类、公开的各图人数不扫全寺（读计数）', () => {
  const clock = { t: 70_000_000 };
  const room = mk(clock);
  room.join(tok('na')); room.join(tok('nb'), 2);
  const values = room.people.values; room.people.values = () => { throw new Error('扫了全寺'); };
  try {
    assert.equal(room.publicCount(), 1);
    assert.deepEqual(room.kindCounts(), { visitors: 1, test: 0, maint: 1, npc: 0 });
    assert.deepEqual(room.publicMapCounts(), { nalanda: 1, bamboo: 0 });
  } finally { room.people.values = values; }
});
