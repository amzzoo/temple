// 静山寺 · 迦那迦牟尼佛塔里的壁画（卷四十七）：「五道差別各各化現佛塔壁中，如鏡相似，彼色明了……如雜色畫」。
// 五幅的次序照经文说到的先后：地狱、饿鬼、畜生、人、天。图由 art/murals/yama 算出来（没有照描、没有用照片），依据和哪些是设计见 docs/sutra/places/yama-murals.md。
// 五幅拼成一张图，走近塔才在背后下载，手机用一半大小；载不到就是素色的墙，不影响走路。画里没有字；说明是界面上的字，不放进场景。
import { LANDS, STUPA } from '../shared/yama.js';

export const NEAR = 75, SHOW_MS = 9000; // 离塔几米开始下载；说明浮出多久
export const FILES = { full: 'textures/yama-murals.webp', half: 'textures/yama-murals-half.webp' };

// 说明：走进塔里浮出一次；走到「天」那一幅前面再说一句，因为画上照全站的规矩空着佛座
const NOTES = {
  zh: { wall: ['五道差别，各各化现佛塔壁中，如镜相似', '《正法念处经》卷四十七'], heaven: ['天 · 经中在此说法的是释迦牟尼佛，画上只留空座', '《正法念处经》卷四十七'] },
  'zh-Hant': { wall: ['五道差別，各各化現佛塔壁中，如鏡相似', '《正法念處經》卷四十七'], heaven: ['天 · 經中在此說法的是釋迦牟尼佛，畫上只留空座', '《正法念處經》卷四十七'] },
  en: { wall: ['The five paths of rebirth appear on the walls, as if in a mirror', 'Zhengfa nianchu jing (T 721), fascicle 47'], heaven: ['Heaven · In the sutra Shakyamuni Buddha teaches here; the painting leaves his seat empty', 'Zhengfa nianchu jing (T 721), fascicle 47'] },
};
const noteOf = (lang = '') => (/^zh/i.test(lang) ? (/hant|tw|hk|mo/i.test(lang) ? NOTES['zh-Hant'] : NOTES.zh) : NOTES.en);

// 站在哪里该看到哪一句。HEAVEN 是最后一幅，在门的东边；飞在塔上面不算进了塔
export function noteAt(p) {
  if (!p || p.y > LANDS.stupa.y + 3) return null;
  const x = p.x - STUPA.x, z = p.z - STUPA.z, r = Math.hypot(x, z); if (r > STUPA.room) return null;
  return r > 2.6 && x > 0 && Math.atan2(z, x) > .12 && Math.atan2(z, x) < 1.2 ? 'heaven' : 'wall';
}

const CSS = `#muralNote{position:fixed;left:0;right:0;margin:0 auto;width:min(560px,100vw - 32px);top:max(13vh,calc(112px + var(--safe-t)));text-align:center;pointer-events:none;z-index:2;opacity:0;transition:opacity .9s;padding:12px 0;color:#fff6e0;font-size:clamp(17px,2.3vw,21px);letter-spacing:.06em;line-height:1.6;text-shadow:0 0 2px rgba(12,16,20,.9),0 0 6px rgba(12,16,20,.8),0 1px 14px rgba(12,16,20,.8);background:radial-gradient(closest-side,rgba(12,16,20,.5),rgba(12,16,20,.3) 55%,transparent)}
#muralNote.on{opacity:1}
#muralNote span{display:block;font-size:14px;letter-spacing:.04em}
html.ls #muralNote,html.ls #muralNote span{letter-spacing:.01em}
.vision #muralNote{display:none}
@media (prefers-reduced-motion:reduce){#muralNote{transition:none}}`; // 和 place-title.js、exit-glow.js 同一个样子，小一号

export function createNote(doc = globalThis.document) {
  let box = null, css = null, now = null, until = 0; const said = new Set();
  const hide = () => box?.classList.remove('on');
  return {
    update(tms, p) {
      const at = noteAt(p); if (!at) { if (now) hide(); now = null; said.clear(); return; } // 出了塔，下次进来再说
      if (now && tms > until) { hide(); now = null; }
      if (said.has(at) || (now === 'wall' && tms < until - SHOW_MS + 3000)) return; // 上一句至少留三秒
      said.add(at); if (at === 'heaven') said.add('wall'); now = at; until = tms + SHOW_MS;
      if (!box) { css = doc.createElement('style'); css.textContent = CSS; doc.head.append(css); box = doc.createElement('div'); box.id = 'muralNote'; box.setAttribute('role', 'status'); box.append(doc.createElement('b'), doc.createElement('span')); box.children[0].style.fontWeight = '500'; doc.body.append(box); box.offsetWidth; }
      const [line, from] = noteOf(doc.documentElement?.lang)[at]; box.children[0].textContent = line; box.children[1].textContent = from; box.classList.add('on');
    },
    dispose() { box?.remove(); css?.remove(); box = css = null; },
  };
}

async function picture(T, file) {
  const url = new URL('../' + file, import.meta.url).href; let t;
  try { const r = await fetch(url); if (!r.ok) throw new Error(`${file} ${r.status}`); t = new T.Texture(await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none' })); t.needsUpdate = true; } // 解码不占画面的时间
  catch { t = await new T.TextureLoader().loadAsync(url); }
  t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const drop = () => { t.image?.close?.(); t.removeEventListener('dispose', drop); }; t.addEventListener('dispose', drop); return t;
}

// uniforms：picture（拼图，两列三行，第一幅在左上）、shown（0–1 淡入）
export function createMurals(T, { lowPower = false, signal } = {}) {
  const blank = new T.DataTexture(new Uint8Array([96, 74, 62, 128]), 1, 1); blank.colorSpace = T.SRGBColorSpace; blank.needsUpdate = true;
  const uniforms = { picture: { value: blank }, shown: { value: 0 } }, note = typeof document === 'undefined' ? null : createNote(); let state = 0, gone = false, retry = 0, since = 0;
  return {
    uniforms,
    update(tms, focus) {
      if (!focus || !note) return; note.update(tms, focus);
      if (state === 0 && tms >= retry && Math.hypot(focus.x - STUPA.x, focus.z - STUPA.z) < NEAR) {
        state = 1; picture(T, lowPower ? FILES.half : FILES.full).then((t) => { if (gone || signal?.aborted) return t.dispose(); blank.dispose(); uniforms.picture.value = t; state = 2; }, () => { state = 0; retry = tms + 20000; }); // 载不到：二十秒后还在附近再试
      }
      if (state === 2) { since ||= tms; uniforms.shown.value = Math.min(1, (tms - since) / 900); if (uniforms.shown.value === 1) state = 3; }
    },
    dispose() { gone = true; note?.dispose(); uniforms.picture.value.dispose(); },
  };
}
