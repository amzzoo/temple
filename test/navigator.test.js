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
  assert.deepEqual(placesOf(['naga', 'newplace']).map((g) => g.maps), [[], [], ['newplace'], ['naga'], []]); // 新加的场景不会漏
  assert.deepEqual(placesOf(['vimalakirti'])[1], { key: 'nav_story', maps: ['vimalakirti'] }); // 经中故事
});

test('每种语言：标题、分组都有自己的字', () => {
  for (const [lang, d] of Object.entries(I18N)) for (const k of ['nav_title', 'nav_walk', 'nav_all', 'nav_here', 'nav_stop', 'nav_sights', 'nav_trail', 'nav_old', ...placesOf().map((g) => g.key)]) {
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
    return !k || (walker.tag()?.startsWith('nav:') && walker.tag() !== 'nav:' + k) ? null : w.objects[k].to;
  } });
  const run = () => {
    const at = exitSpot(key, flownAt(p, Date.now()), { fly, w }); if (!at) { failed = 'nowhere'; return; }
    walker.to(at, () => { if (!w.objects[key].edge) { assert.ok(nearObject(key, posAt(p, Date.now()), w)); send(to); } },
      (r, m) => { if (r === 'rate' && again++ < 50) setTimeout(run, m.wait || 300); else failed = r; }, { tag: 'nav:' + key });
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
      if (exitSpot(key, { ...w.spawn, h: groundAt(w.spawn.x, w.spawn.z, w) + rules.FLY_UP }, { fly: true, w })) { const r = walkTo(id, key, w.spawn, true); if (process.env.NAV_LOG) console.log(id, key, '飞', JSON.stringify(r)); assert.equal(r.map, r.to, `飞 ${id} ${key}`); }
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
  bs[0].on.click(); bs[1].on.click(); assert.deepEqual(did, ['toSumeru', placesOf()[0].maps[0]]);
});

test('山水寺院多一段景点：七处各有走过去、直接去，全程步行、人物开关、旧版四处；别处没有；旧的游览选单拿掉了', () => {
  const el = (tag) => ({ tag, children: [], attr: {}, on: {}, append(...k) { this.children.push(...k); }, replaceChildren() { this.children = []; }, setAttribute(k, v) { this.attr[k] = v; }, addEventListener(k, f) { this.on[k] = f; } });
  const flat = (e) => [e, ...e.children.flatMap(flat)], did = [], stops = worlds.mountain.stops;
  const draw = (extra) => { const box = el('nav'); renderNavigator(box, { t: (k) => k, name: (m) => m, lang: 'zh', at: 'mountain', world: worlds.mountain, doc: { createElement: el }, walk() {}, jump() {}, ...extra }); return box; };
  const sights = { stops: stops.map((s) => ({ key: s.key, name: s.key, note: ['说明', '出处', 'https://x'] })), words: ['走', '到'], walkStop: (k) => did.push('走' + k), visitStop: (k) => did.push('到' + k), trail: () => did.push('全程'), old: [{ name: '旧', open: () => did.push('旧') }] };
  const box = draw({ sights, npc: { label: 'npc', on: true, set: (v) => did.push(v) } }), bs = flat(box).filter((e) => e.tag === 'button');
  assert.equal(box.children[0].textContent, 'nav_sights'); assert.equal(stops.length, 7);
  bs.slice(0, 15).forEach((b) => b.on.click()); bs.at(-1).on.click();
  assert.deepEqual(did, [...stops.flatMap((s) => ['走' + s.key, '到' + s.key]), '全程', '旧']);
  const input = flat(box).find((e) => e.tag === 'input'); assert.equal(input.checked, true); input.checked = false; input.on.change(); assert.equal(did.at(-1), false);
  assert.ok(!flat(draw({})).some((e) => ['nav_sights', 'nav_old'].includes(e.textContent) || e.tag === 'input'));
  const html = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8'), app = fs.readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
  for (const gone of ['tour', 'route', 'places', 'where']) { assert.ok(!html.includes(`id="${gone}"`) && !html.includes('#' + gone + '{') && !app.includes(`$('#${gone}')`), gone); }
});

test('山水寺院：每个景点从到达点、从每个入口都走得到；全程的每一段走得通', () => {
  const w = worlds.mountain, from = [w.spawn, ...Object.values(w.arrive || {})];
  for (const s of w.stops) for (const a of from) assert.ok(findPath(a, s, w), s.key);
  for (const [i, j] of [[2, 1], [1, 0], [0, 3], [3, 4], [4, 5], [5, 6]]) assert.ok(findPath(w.stops[i], w.stops[j], w));
});
