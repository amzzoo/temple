// 静山寺 · 忉利天两个版本对着看（#717、#698）。只有网址带 ?compare 才下载这个档。
// 版本 A：Codex 做的经景「三十三天」（sutra.js 第 1 景）；版本 B：Claude 做的 trayastrimsa-scene.js。
// 人一直在服务器确认的忉利天里：看 A 时只是这个浏览器换了画面，A 里走动不送给服务器，也不画别人。
import { PCFShadowMap } from '../vendor/three.module.min.js';
import { createInert } from './stage.js';
import { COMPARED, scripture } from './sutra.js';

export const SCENE_A = COMPARED; // sutra.js 里「三十三天」，只留给这里用

// 只画经景的画面，对外的方法和 createMountain、createRealm 一样
export function createStudy(cv, opts) {
  const { renderer, lowPower, fps } = opts, life = new AbortController();
  const on = (el, type, fn, opt) => el.addEventListener(type, fn, { ...opt, signal: life.signal });
  const auto = renderer.shadowMap.autoUpdate;
  Object.assign(renderer.shadowMap, { enabled: true, type: PCFShadowMap, autoUpdate: false }); // 和 landscape.js 的 daylight 一样
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lowPower ? 1 : 1.5));
  const viewer = scripture(cv, renderer, on);
  const resize = () => renderer.setSize(innerWidth, innerHeight, false);
  on(window, 'resize', resize); resize();
  let last = 0;
  function frame(tms) {
    if (life.signal.aborted) return;
    requestAnimationFrame(frame);
    if (!viewer.active || tms - last < 1000 / fps() - 2) return;
    last = tms; viewer.frame(tms);
  }
  requestAnimationFrame(frame);
  function release(root) {
    root.traverse((o) => {
      o.geometry?.dispose(); o.shadow?.dispose?.(); if (o.isInstancedMesh) o.dispose();
      for (const m of [o.material].flat().filter(Boolean)) { m.map?.dispose(); m.dispose(); }
    });
  }
  return { ...createInert(), three: true, viewer, on, renderer, ready: Promise.resolve(), follow() {}, visit() {},
    get width() { return innerWidth; },
    dispose() { life.abort(); viewer.dispose(release); renderer.shadowMap.autoUpdate = auto; renderer.renderLists.dispose(); } };
}

const TEXT = {
  zh: { version: '版本', A: 'Codex 做的。只换你这里的画面，你在寺里的位置没有动', B: 'Claude 做的。就是你现在站的忉利天' },
  en: { version: 'Version', A: 'By Codex. Only your view changes; your place in the temple has not moved', B: 'By Claude. The heaven you are standing in now' },
};
const CSS = `#compare{position:fixed;left:12px;top:calc(122px + var(--safe-t));z-index:9;width:172px;padding:9px 11px;border-radius:14px;background:rgba(12,16,20,.8);border:1px solid var(--line);font-size:13px;line-height:1.5}
#compare[hidden]{display:none}
#compare div{display:flex;align-items:center;gap:6px;margin-bottom:5px}
#compare button{min-width:40px;height:34px;border-radius:9px;border:1px solid var(--line)}
#compare button[aria-pressed=true]{background:#dbc08d;color:#172728;font-weight:600}`;

// 左上角的小开关。pick(true) 看 A，pick(false) 看 B
export function mountCompare({ chinese, pick }) {
  const make = (tag, parent) => parent.appendChild(document.createElement(tag));
  make('style', document.head).textContent = CSS;
  const box = make('section', document.body); box.id = 'compare'; box.hidden = true;
  const row = make('div', box), label = make('span', row), note = make('p', box); note.style.margin = 0; note.setAttribute('role', 'status');
  const [a, b] = ['A', 'B'].map((k) => { const el = make('button', row); el.type = 'button'; el.textContent = k; el.onclick = () => { el.blur(); pick(k === 'A'); }; return el; });
  return (shown, isA) => {
    const w = TEXT[chinese() ? 'zh' : 'en'];
    box.hidden = !shown; label.textContent = w.version; note.textContent = isA ? w.A : w.B;
    a.setAttribute('aria-pressed', String(isA)); b.setAttribute('aria-pressed', String(!isA));
  };
}
