// 到了新地方浮出地名（#717）；?compare 平常不下载
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { I18N } from '../public/i18n.js';
import { PLACES, NAMES, createPlaceTitle, FIRST_MS, SHOW_MS } from '../public/scene3d/place-title.js';

function setup(opt = {}) {
  const el = () => ({ children: [], classes: new Set(), textContent: '', append(...k) { this.children.push(...k); }, setAttribute() {},
    get classList() { return { add: (c) => this.classes.add(c), remove: (c) => this.classes.delete(c) }; } });
  const doc = { createElement: el, head: el(), body: el() }, timers = [];
  const title = createPlaceTitle({ lang: () => 'zh', name: (m) => I18N.zh['map_' + m] || '山水寺院', doc,
    later: (fn, ms) => { const j = { fn, ms }; timers.push(j); return j; }, cancel: (j) => { if (j) j.off = true; }, ...opt });
  const run = () => { const j = timers.shift(); if (!j.off) j.fn(); return j.ms; };
  const text = () => { const b = doc.body.children[0]; return b?.classes.has('on') ? b.children.map((c) => c.textContent) : null; };
  return { title, timers, run, text };
}

test('11 种语言、每一处都有地名和小字', () => {
  assert.deepEqual(Object.keys(PLACES).sort(), Object.keys(I18N).sort());
  const maps = Object.keys(I18N.zh).filter((k) => k.startsWith('map_')).map((k) => k.slice(4)).concat('mountain').sort();
  for (const [lang, p] of Object.entries(PLACES)) {
    assert.deepEqual(Object.keys(p).sort(), maps, lang);
    for (const s of Object.values(p)) assert.ok(s.trim());
    assert.ok(['zh', 'zh-Hant', 'en'].includes(lang) || NAMES[lang], lang);
  }
  assert.equal(PLACES.zh.trayastrimsa, '须弥山顶 · 第二层天');
});

test('第一次等入寺画面淡完；换了地方马上显示，几秒后收起；重连不重复', async () => {
  const s = setup();
  await s.title.arrive('nalanda'); assert.equal(s.text(), null);
  assert.equal(s.run(), FIRST_MS); assert.deepEqual(s.text(), ['那烂陀寺', PLACES.zh.nalanda]);
  assert.equal(s.run(), SHOW_MS); assert.equal(s.text(), null);
  await s.title.arrive('nalanda'); assert.equal(s.timers.length, 0);
  await s.title.arrive('trayastrimsa', Promise.reject(new Error('x'))); // 画面载不到也照样说到了哪里
  assert.deepEqual(s.text(), ['忉利天', '须弥山顶 · 第二层天']);
});

test('画面还没载好就又走了：不显示旧的地名；静坐中不显示', async () => {
  const s = setup(); let done;
  await s.title.arrive('nalanda'); s.run(); s.run();
  const old = s.title.arrive('sumeru', new Promise((r) => { done = r; }));
  await s.title.arrive('trayastrimsa'); done(); await old;
  assert.equal(s.text()[0], '忉利天');
  const q = setup({ busy: () => true }); await q.title.arrive('nalanda'); q.run(); assert.equal(q.text(), null);
});

test('两版对比只在网址带 ?compare 时才下载', () => {
  const app = fs.readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
  assert.equal(app.match(/scene3d\/compare\.js'/g).length, 1);
  assert.match(app, /if \(qp\.has\('compare'\) && scene3d\) import\('\.\/scene3d\/compare\.js'\)/);
  assert.doesNotMatch(fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8'), /scene3d\/compare\.js/);
});
