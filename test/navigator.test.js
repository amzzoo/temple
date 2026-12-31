// 导航面板（#788）：清单和地图表一致、语言不缺字；每张地图的每个出口，都能从到达点自己走到、服务器放行
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import './_browser-paths.js';
import './_static-cache.js'; // 起服务器的共用压好的静态档

const { I18N } = await import('../public/i18n.js');
const { placesOf, exitKeys, exitSpot, renderNavigator } = await import('../public/scene3d/navigator.js');
const { createWalker } = await import('../public/walk.js');
const { createEdge } = await import('../public/edge.js');
const rules = await import('../shared/rules.js');
const { Room, edgeAt, posAt, airborne, findPath, nearObject, groundAt, flownAt } = await import('../shared/room.js');
const { start } = await import('../server/main.js');

const all = placesOf().flatMap((g) => g.maps);
const worlds = Object.fromEntries(all.map((id) => [id, rules.setWorld({ map: id })]));
rules.setWorld();

test('所有场景和服务器登记的地图一样，每处一次；出口都在清单里', async () => {
  const app = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', AOI_WORKER: 'off', DATA_DIR: fs.mkdtempSync(os.tmpdir() + '/js-nav-') });
  await new Promise((r) => app.server.once('listening', r));
  try { assert.deepEqual([...all].sort(), Object.keys(app.room.maps).sort()); } finally { await app.stop(); }
  assert.ok(all.every(rules.isMap)); assert.equal(new Set(all).size, all.length);
  for (const [id, w] of Object.entries(worlds)) { const ks = exitKeys(w); assert.ok(ks.length, id); for (const k of ks) assert.ok(all.includes(w.objects[k].to), k); }
  assert.deepEqual(placesOf(['naga', 'newplace']).map((g) => g.maps), [[], ['newplace'], ['naga']]); // 新加的场景不会漏
});

test('每种语言：标题、分组都有自己的字', () => {
  for (const [lang, d] of Object.entries(I18N)) for (const k of ['nav_title', 'nav_walk', 'nav_all', 'nav_here', 'nav_stop', ...placesOf().map((g) => g.key)]) {
    assert.ok(d[k]?.trim(), `${lang} ${k}`); if (lang !== 'en') assert.notEqual(d[k], I18N.en[k], `${lang} ${k}`);
  }
});

// 和 app.js 一样接：真的 Room（服务器的规则）、真的 walker、真的 edge
function walkTo(map, key, from, fly = false) {
  const w = rules.setWorld({ map }), to = w.objects[key].to;
  const room = new Room({ maps: Object.fromEntries([[map, w], ...exitKeys(w).map((k) => [w.objects[k].to, worlds[w.objects[k].to]])]) });
  const p = room.join('navigatortest0123456789', 0, map).person; assert.equal(p.map, map);
  if (from) Object.assign(p, { x: from.x, z: from.z, dx: from.x, dz: from.z, mt: Date.now() });
  if (fly) { const h = groundAt(p.x, p.z, w) + rules.FLY_UP; Object.assign(p, { fly: true, land: false, h, dh: h, mt: Date.now() }); } // 已经在空中
  let legs = 0, failed = null, again = 0;
  const walker = createWalker({ me: () => p, send: (m) => {
    legs++;
    const r = m.t === 'go' ? (room.go(p.id, m.map), null) : room.move(p.id, m.x, m.z, false, undefined, m.fly === true && m);
    if (r) setTimeout(() => { for (const e of r.events) walker.onMove(e); for (const e of r.reply) if (e.t === 'no') walker.onReject(e); }, 20);
    return true;
  } });
  const send = (go) => room.go(p.id, go);
  const edge = createEdge({ send, find: () => {
    const k = p.map === map && !airborne(p, Date.now()) ? edgeAt(posAt(p, Date.now()), w) : null;
    return !k || (walker.tag()?.startsWith('exit:') && walker.tag() !== 'exit:' + k) ? null : w.objects[k].to;
  } });
  const run = () => {
    const at = exitSpot(key, flownAt(p, Date.now()), { fly, w }); if (!at) { failed = 'nowhere'; return; }
    walker.to(at, () => { if (!w.objects[key].edge) { assert.ok(nearObject(key, posAt(p, Date.now()), w)); send(to); } },
      (r, m) => { if (r === 'rate' && again++ < 50) setTimeout(run, m.wait || 300); else failed = r; }, { tag: 'exit:' + key });
  };
  const t0 = Date.now(); mock.timers.tick(5000); run();
  while (p.map === map && !failed && Date.now() - t0 < 900_000) { mock.timers.tick(150); edge.tick(); }
  return { map: p.map, to, failed, legs, again, secs: Math.round((Date.now() - t0 - 5000) / 1000) };
}

for (const id of all) test(`${id}：每个出口从到达点、从别处进来的地方都走得到`, () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1e12 });
  try {
    const w = worlds[id], starts = [['spawn', null], ...Object.entries(w.arrive || {})], keys = exitKeys(w);
    for (const key of keys) for (const [name, from] of starts) {
      const r = walkTo(id, key, from && Number.isFinite(from.x) ? from : null);
      if (process.env.NAV_LOG) console.log(id, key, name, JSON.stringify(r));
      assert.equal(r.failed, null, `${id} ${key} ← ${name}`); assert.equal(r.map, r.to, `${id} ${key} ← ${name}`);
    }
    if (w.fly) for (const key of keys) { // 在空中：飞得到就飞；飞不到（app.js 先降落、改用走的）也要走得到
      if (exitSpot(key, { ...w.spawn, h: groundAt(w.spawn.x, w.spawn.z, w) + rules.FLY_UP }, { fly: true, w })) { const r = walkTo(id, key, null, true); if (process.env.NAV_LOG) console.log(id, key, '飞', JSON.stringify(r)); assert.equal(r.map, r.to, `飞 ${id} ${key}`); }
      else { if (process.env.NAV_LOG) console.log(id, key, '飞不到，改走'); assert.ok(findPath(w.spawn, exitSpot(key, w.spawn, { w }), w)); }
    }
  } finally { mock.timers.reset(); rules.setWorld(); }
});

test('面板：只有一个出口也列；现在这一处标出来；点了交给走过去、直接去', () => {
  const el = (tag) => ({ tag, children: [], attr: {}, on: {}, append(...k) { this.children.push(...k); }, replaceChildren() { this.children = []; }, setAttribute(k, v) { this.attr[k] = v; }, addEventListener(k, f) { this.on[k] = f; } });
  const box = el('nav'), did = [], flat = (e) => [e, ...e.children.flatMap(flat)];
  renderNavigator(box, { t: (k) => k, name: (m) => '名' + m, lang: 'zh', at: 'naga', world: worlds.naga, doc: { createElement: el }, walk: (k) => did.push(k), jump: (m) => did.push(m) });
  const bs = flat(box).filter((e) => e.tag === 'button'), here = bs.filter((b) => b.attr['aria-current']);
  assert.equal(bs.length, 1 + all.length); assert.equal(here.length, 1); assert.equal(here[0].children[0].textContent, '名naga');
  bs[0].on.click(); bs[1].on.click(); assert.deepEqual(did, ['toSumeru', 'nalanda']);
});
