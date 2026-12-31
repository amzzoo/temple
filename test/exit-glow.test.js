// 可以去下一处的地方的光（#734）：每张地图每个出口都有，位置照 objects，合起来两次绘制；走近才说地名，刚到、飞过不说。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './_browser-paths.js';
import { setWorld } from '../shared/rules.js';
import { edgeAt } from '../shared/room.js';
import { I18N } from '../public/i18n.js';

const T = await import('../public/vendor/three.module.min.js');
const { createExitGlow, createNotice, exitDistance, exitsOf, toneOf, NEAR, LEAVE, MOTES, MIST } = await import('../public/scene3d/exit-glow.js');
const MAPS = ['nalanda', 'mountain', ...Object.keys(I18N.zh).filter((k) => k.startsWith('map_')).map((k) => k.slice(4)).filter((m) => m !== 'nalanda')];
const HEIGHT = Object.fromEntries(await Promise.all(['sumeru', 'trayastrimsa', 'yama', 'tushita', 'naga', 'jeta', 'gijjhakuta', 'foguang', 'samye', 'jingshansong', 'mogao', 'songyue', 'sanchi', 'ajanta', 'toshodaiji', 'borobudur', 'thaiforest', 'deerking', 'nirmanarati', 'paranirmita', 'land'].map(async (m) => [m === 'land' ? 'mountain' : m, (await import(`../shared/${m}.js`)).elevation])));
const world = (map) => setWorld({ map });
const camera = new T.PerspectiveCamera(55, 1, .1, 300);
const page = () => { // 只够放一行字的页面
  const el = () => ({ on: false, textContent: '', style: {}, append() {}, setAttribute() {}, remove() { this.gone = true; }, get classList() { return { add: () => { this.on = true; }, remove: () => { this.on = false; } }; } }), made = [];
  return { made, head: el(), body: el(), getElementById: () => ({}), createElement() { const e = el(); made.push(e); return e; }, get text() { const b = made.at(-1); return b?.on && !b.gone ? b.textContent : null; } };
};
const make = (map, opt = {}) => { const S = { map, me: 'a', status: 'live', people: new Map() }, scene = new T.Scene(), doc = page(), heightAt = HEIGHT[map] || (() => 0); return { S, scene, doc, heightAt, w: world(map), g: createExitGlow(scene, { S, heightAt, doc, exitName: (m) => '往' + m, still: null, ...opt }) }; };
const stand = (S, x, z, more = {}) => S.people.set('a', { id: 'a', x, z, dx: x, dz: z, mt: 0, ...more });

test('每张地图的每个出口都有光，位置照 objects，贴着地面', () => {
  for (const map of MAPS) {
    const { w, g, scene, heightAt } = make(map), want = Object.entries(w.objects).filter(([, o]) => o.to);
    if (map === 'deerking') { assert.equal(want.length, 0); continue; } // 九色鹿本生没有出口，只从导航进出
    assert.ok(want.length, map); assert.deepEqual(g.exits.map((e) => [e.key, e.to, e.x, e.z]), want.map(([k, o]) => [k, o.to, o.x, o.z]));
    const meshes = []; scene.traverse((o) => { if (o.isMesh) meshes.push(o); }); assert.ok(meshes.length <= 2, map + ' 绘制 ' + meshes.length);
    const [pool, motes] = meshes, p = pool.geometry.attributes.position, rel = pool.geometry.attributes.rel, seat = motes.geometry.attributes.seat, way = motes.geometry.attributes.way;
    want.forEach(([k, o], i) => {
      let lit = 0, best = 9; for (let v = 0; v < p.count; v++) if (rel.getZ(v) === i) {
        assert.ok(Math.abs(p.getY(v) - heightAt(p.getX(v), p.getZ(v))) < .2, `${map} ${k} 离地`);
        const d = Math.hypot(p.getX(v) - o.x, p.getZ(v) - o.z); best = Math.min(best, d); if (d < .5 || exitDistance(g.exits[i], p.getX(v), p.getZ(v)) === 0) lit = Math.max(lit, rel.getW(v));
      }
      assert.ok(best < .5 && lit >= .6, `${map} ${k} 出口上要有亮的地方（路的尽头就在带子里的，外半边会淡） ${best} ${lit}`);
      const mine = [...Array(motes.geometry.instanceCount).keys()].filter((n) => way.getZ(n) === i), dots = mine.filter((n) => way.getW(n) > 0);
      assert.ok(dots.length >= MOTES && dots.length <= MOTES + 4, k); assert.equal(mine.length - dots.length, MIST);
      for (const n of mine) assert.ok(exitDistance(g.exits[i], seat.getX(n), seat.getZ(n)) < 2, `${map} ${k} 光点在出口上`);
    });
    const tri = pool.geometry.index.count / 3 + motes.geometry.instanceCount * 2; assert.ok(tri < 5000, map + ' 三角面 ' + tri);
    g.dispose(); assert.equal(scene.children.length, 0);
  }
});

test('带子的光从走进去就换图的那一条往外化开；往外飘是离开入寺处的方向', () => {
  for (const map of MAPS) { const w = world(map); for (const e of exitsOf(w)) if (w.objects[e.key].edge) { assert.equal(edgeAt({ x: e.x, z: e.z }), e.key); assert.ok(e.out[0] * (e.x - w.spawn.x) + e.out[1] * (e.z - w.spawn.z) > 0, map + ' ' + e.key); } }
});

test('手机画质光点减半；减少动态时停住、不呼吸', () => {
  const count = (g) => { const w = g.root.children[1].geometry.attributes.way; return [...Array(w.count).keys()].filter((i) => w.getW(i) > 0).length; };
  const full = count(make('sumeru').g), low = make('sumeru', { lowPower: true, still: { matches: true } }); assert.ok(Math.abs(count(low.g) - full / 2) <= 1.5);
  low.g.update(50000, camera, 600); const u = low.g.root.children[1].material.uniforms; assert.deepEqual([u.uTime.value, u.uBreath.value], [0, 0]);
  const move = make('sumeru'); move.g.update(50000, camera, 600); assert.equal(move.g.root.children[1].material.uniforms.uTime.value, 50);
});

test('走近 8 米说地名，离开 10 米收起；刚到时旁边的出口先不说，走开再回来才说', () => {
  const e = { key: 'a', to: 'x', x: 0, z: 0, hw: 5, hd: 1 }, far = { key: 'b', to: 'y', x: 100, z: 0, hw: 1, hd: 1 };
  let n = createNotice([e, far]); const z = (d) => 1 + d;
  assert.equal(n(0, z(30)), null); assert.equal(n(0, z(NEAR + .1)), null); assert.equal(n(0, z(NEAR - .1)), e); assert.equal(n(0, z(LEAVE - .1)), e); assert.equal(n(0, z(LEAVE + .1)), null); assert.equal(n(0, z(LEAVE - .5)), null);
  n = createNotice([e, far]); // 刚从 a 走出来
  assert.equal(n(0, z(4)), null); assert.equal(n(0, z(1)), null); assert.equal(n(99, 3), far, '别的出口照说'); assert.equal(n(0, z(4)), e);
  n = createNotice([e]); n(0, z(40)); assert.equal(n(0, z(2), true), null, '飞着经过'); assert.equal(n(0, z(2), false), e);
});

test('每一处换过来落脚的地方都不会一到就提示；真的走过去就会', () => {
  for (const map of MAPS) {
    const w = world(map), at = [w.spawn, ...Object.values(w.arrive || {})], exits = exitsOf(w);
    for (const p of at) assert.equal(createNotice(exits)(p.x, p.z), null, map);
    for (const e of exits) { const n = createNotice(exits); n(e.x + 300, e.z + 300); assert.equal(n(e.x, e.z), e); }
  }
});

test('屏幕上的字：只有要去的地名；看不到大家、静坐中、换图就收起', () => {
  const { S, doc, g } = make('trayastrimsa'); let t = 0; const step = () => { g.update(t += 1000, camera, 600); return doc.text; };
  assert.equal(step(), null); stand(S, 0, 0); assert.equal(step(), null); stand(S, 0, -204); assert.equal(step(), '往yama');
  S.status = 'offline'; assert.equal(step(), null); S.status = 'live'; assert.equal(step(), '往yama');
  stand(S, 0, -204, { fly: true, dx: 0, dz: 300, mt: Date.now() }); assert.equal(step(), null); stand(S, 0, 204); assert.equal(step(), '往sumeru'); g.dispose(); assert.equal(doc.text, null);
  const quiet = make('trayastrimsa', { exitName: () => '' }); stand(quiet.S, 0, 0); quiet.g.update(0, camera, 600); stand(quiet.S, 0, -204); quiet.g.update(50, camera, 600); assert.equal(quiet.doc.text, null);
});

test('三种颜色；三处共用的画面都接上了，新地图不用另外写', () => {
  assert.deepEqual(MAPS.map(toneOf).filter((v, i, a) => a.indexOf(v) === i).sort(), ['heaven', 'human', 'water']);
  assert.deepEqual(['nalanda', 'bamboo', 'mountain', 'jeta', 'gijjhakuta', 'foguang', 'samye', 'jingshansong', 'mogao', 'songyue', 'sanchi', 'ajanta', 'toshodaiji', 'borobudur', 'thaiforest', 'deerking'].map(toneOf), Array(16).fill('human')); assert.equal(toneOf('naga'), 'water'); for (const m of ['yama', 'tushita', 'nirmanarati', 'paranirmita']) assert.equal(toneOf(m), 'heaven');
  for (const f of ['realm', 'mountain', 'index']) assert.match(readFileSync(new URL(`../public/scene3d/${f}.js`, import.meta.url), 'utf8'), /createExitGlow\(scene/);
});

test('兜率天、灵鹫山两头的出口都有光；每个出口的地名 11 种语言都有', () => {
  const pairs = MAPS.flatMap((map) => exitsOf(world(map)).map((e) => `${map}>${e.to}`));
  for (const p of ['yama>tushita', 'tushita>yama', 'tushita>nirmanarati', 'nirmanarati>paranirmita', 'paranirmita>nirmanarati', 'bamboo>gijjhakuta', 'gijjhakuta>bamboo', 'mountain>foguang', 'foguang>mountain', 'mountain>samye', 'samye>mountain', 'mountain>jingshansong', 'jingshansong>mountain', 'mountain>mogao', 'mountain>toshodaiji', 'toshodaiji>mountain', 'mogao>mountain', 'mountain>songyue', 'songyue>mountain', 'jeta>sanchi', 'sanchi>jeta', 'mogao>ajanta', 'sanchi>borobudur', 'borobudur>sanchi', 'ajanta>mogao', 'bamboo>thaiforest', 'thaiforest>bamboo']) assert.ok(pairs.includes(p), p);
  for (const [lang, words] of Object.entries(I18N)) for (const to of new Set(pairs.map((p) => p.split('>')[1]))) if (to !== 'mountain') assert.ok(words['map_' + to], `${lang} ${to}`); // 山水寺院的名字在 place-title.js
});
