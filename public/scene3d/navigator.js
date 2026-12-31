// 静山寺 · 导航面板（#788）：从这里走过去（这张地图的出口）、所有场景（直接去）。不做小地图，场景里不加牌子和箭头。
// 清单不另外抄：出口照地图的 objects（有 `to` 的），场景照 place-title.js 的 PLACES（测试查它和登记的地图一样）。
// 以后有了 shared/places.js 总表：placesOf 的默认值换成那张表，GROUP 并进表里就好。
// 档放在 scene3d/ 是因为那里照档名自动有路由，不用改 server/。
import { PLACES } from './place-title.js';
import { WORLD } from '../shared/rules.js';
import { approachPoint, findPath, flyRoute } from '../shared/room.js';

// 哪一组。没写的（新加的人间场景）归「历代道场」，所以不会漏
const GROUP = { bamboo: 'buddha', jeta: 'buddha', gijjhakuta: 'buddha',
  sumeru: 'sumeru', trayastrimsa: 'sumeru', yama: 'sumeru', tushita: 'sumeru', nirmanarati: 'sumeru', paranirmita: 'sumeru', naga: 'sumeru',
  vaidurya: 'pure', vimalakirti: 'story' };
export const placesOf = (ids = Object.keys(PLACES.zh)) =>
  ['buddha', 'story', 'ages', 'sumeru', 'pure'].map((key) => ({ key: 'nav_' + key, maps: ids.filter((id) => (GROUP[id] || 'ages') === key) }));
export const exitKeys = (w = WORLD) => Object.keys(w.objects).filter((k) => w.objects[k].to);

// 走到出口 key 的哪一点：光的中心；中心走不到，就在带子里找一个走得到的。有石碑的走到旁边。都走不到是 null
export function exitSpot(key, from, { fly = false, w = WORLD } = {}) {
  const o = w.objects[key], can = (p) => !!(p && (fly ? flyRoute(from, p, w) : findPath(from, p, w)));
  if (!o.edge) { const p = approachPoint(key, from, w); return can(p) ? p : null; }
  const steps = fly ? [0, -.8, .8] : [0, -.45, .45, -.9, .9];
  for (const a of steps) for (const b of steps) {
    const p = { x: Math.round((o.x + a * o.hw) * 100) / 100, z: Math.round((o.z + b * o.hd) * 100) / 100 };
    if (can(p)) return p;
  }
  return null;
}

// 把面板的内容排出来。t：文字；name(map)：地名；at：现在在哪里；walk(出口)、jump(地图)：点了以后
// sights：只有山水寺院有（景点、全程步行、旧版经中境）；npc：有人物开关的地方
export function renderNavigator(el, { t, name, lang, at, walk, jump, sights = null, npc = null, world = WORLD, doc = document }) {
  const make = (tag, cls, text) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const where = PLACES[lang] || PLACES.en;
  const button = (map, cls, go) => {
    const b = make('button', cls); b.type = 'button';
    b.append(make('b', '', name(map)), make('small', '', where[map]));
    b.addEventListener('click', go);
    return b;
  };
  const part = (title, tag = 'h2') => el.append(make(tag, '', t(title)));
  const plain = (cls, text, go) => { const b = make('button', cls, text); b.type = 'button'; b.addEventListener('click', go); return b; };
  el.replaceChildren();
  if (sights) {
    part('nav_sights');
    for (const s of sights.stops) {
      const row = make('div', 'navStop'), title = make('div', '');
      title.append(make('b', '', s.name)); if (s.here) title.append(make('i', '', t('nav_here')));
      if (s.note) { // 考据：小字，点开才有说明和出处
        const [text, label, href] = s.note, d = make('details', ''), a = make('a', '', label + ' ↗');
        a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer';
        d.append(make('summary', '', '考据'), make('p', '', text), a); title.append(d);
      }
      row.append(title);
      for (const [word, go] of [[sights.words[0], sights.walkStop], [sights.words[1], sights.visitStop]]) {
        const b = plain('', word, () => go(s.key)); b.setAttribute('aria-label', word + ' · ' + s.name); row.append(b);
      }
      el.append(row);
    }
    el.append(plain('navTrail', t('nav_trail'), sights.trail));
  }
  if (npc) {
    const l = make('label', 'navNpc'), c = make('input', ''); c.type = 'checkbox'; c.checked = npc.on;
    c.addEventListener('change', () => npc.set(c.checked)); l.append(c, make('span', '', npc.label)); el.append(l);
  }
  part('nav_walk');
  const near = make('div', 'navGrid');
  for (const key of exitKeys(world)) near.append(button(world.objects[key].to, 'navWalk', () => walk(key)));
  el.append(near);
  part('nav_all');
  for (const { key, maps } of placesOf()) {
    part(key, 'h3');
    const grid = make('div', 'navGrid');
    for (const map of maps) {
      const b = button(map, '', () => jump(map));
      if (map === at) { b.setAttribute('aria-current', 'location'); b.append(make('i', '', t('nav_here'))); }
      grid.append(b);
    }
    el.append(grid);
  }
  if (sights?.old.length) {
    part('nav_old');
    const grid = make('div', 'navGrid'); for (const o of sights.old) grid.append(plain('', o.name, o.open)); el.append(grid);
  }
}
