// 静山寺 · 婆罗浮屠的浮雕怎么拼（#778）。图是 scripts/borobudur-relief.py 算出来的一张高低图：五幅长的（入胎、出家、转法轮、参访、楼阁）、十七幅半长的小景、三条花边。
// 一块浮雕要么是一幅长的，要么是两幅小景左右拼起来，还可以左右翻：第一廊上排讲佛传，下排是本生、林野，第二廊讲善财参学，第三、四廊各混着用。
// 四面开头几块各不相同，前后几块不重样。佛、菩萨不出现，人都没有五官。
import * as T from '../vendor/three.module.min.js';

const S = 2048, ROW = 256, WIDE = ['conception', 'departure', 'turning', 'visit', 'tower'], HALF = ['teacher', 'devas', 'elephants', 'deer', 'plough', 'barn', 'women', 'ship', 'city', 'procession', 'pond', 'wishing', 'shrine', 'throne', 'hermit', 'animals', 'music', 'kala'];
export const CELLS = {}; // 名字 → 图上的左右下上（0 到 1，下是 0）
{ let x = 0, y = 0; for (const [k, w] of [...WIDE.map((n) => [n, 1024]), ...HALF.map((n) => [n, 512])]) { if (x + w > S) { x = 0; y += ROW; } CELLS[k] = { u0: (x + 3) / S, u1: (x + w - 3) / S, v0: 1 - (y + ROW - 3) / S, v1: 1 - (y + 3) / S, wide: w > 600 }; x += w; } }
const strip = (y, h) => ({ v0: 1 - (y + h - 1) / S, v1: 1 - (y + 1) / S, h: h / S }); // h：高和整张宽的比；整张宽接得上
export const BANDS = { scroll: strip(1792, 96), petal: strip(1888, 64), garland: strip(1952, 96) };

const LIFE = ['teacher', 'devas', 'women', 'city', 'procession', 'shrine', 'throne', 'wishing', 'music', 'hermit'], WILD = ['elephants', 'deer', 'plough', 'barn', 'ship', 'pond', 'animals', 'hermit', 'wishing', 'procession'], ALL = HALF.filter((n) => n !== 'kala');
// 每一处：长幅用哪几张、小景用哪几张、四面第一块是什么
const PLAN = {
  '0,0': { wide: [], half: WILD, first: [['plough', 'barn'], ['ship', 'pond'], ['elephants', 'hermit'], ['deer', 'animals']] },             // 第一廊里墙下排：本生、林野、在家
  '0,1': { wide: ['conception', 'departure', 'turning'], half: LIFE, first: ['conception', 'departure', 'turning', ['throne', 'devas']] }, // 第一廊里墙上排：佛传
  '1,0': { wide: ['visit', 'tower'], half: ['teacher', 'devas', 'women', 'ship', 'city', 'shrine', 'wishing', 'music', 'pond', 'hermit'], first: ['visit', ['ship', 'teacher'], 'tower', ['teacher', 'city']] }, // 第二廊里墙：善财参学
  '2,0': { wide: ['tower'], half: ALL, first: ['tower', ['wishing', 'throne'], ['music', 'teacher'], ['shrine', 'devas']] },
  '3,0': { wide: ['visit'], half: ['devas', 'shrine', 'throne', 'wishing', 'pond', 'music'], first: [['devas', 'throne'], ['shrine', 'wishing'], 'visit', ['throne', 'music']] },
  rail: { wide: [], half: ALL, first: [['procession', 'city'], ['elephants', 'deer'], ['pond', 'women'], ['music', 'shrine']] },         // 各廊外墙（栏背）
};
const hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
// 一面的半边要 m 块：回传每一块由哪几格拼成。from、to 是占这一块的哪一截（面对着墙，左是 0）
export function panels(m, { gallery, row, side, half }) {
  const plan = row === 2 ? PLAN.rail : PLAN[`${gallery},${row}`] || PLAN.rail, seed = (gallery + 1) * 97 + row * 31 + side * 13 + (half > 0 ? 5 : 0), old = [], out = [];
  const put = (names, turn) => { const list = turn ? [...names].reverse() : names, k = list.length; return list.map((n, i) => { const { u0, u1, v0, v1 } = CELLS[n], f = turn; return { name: n, u0: f ? u1 : u0, u1: f ? u0 : u1, v0, v1, from: i / k, to: (i + 1) / k }; }); };
  for (let j = 0; j < m; j++) {
    const r = (q) => hash(seed * 7.3 + j * 3.1 + q * 17.7), turn = r(1) < .5; let names;
    if (!j) names = [plan.first[(side + (half > 0 ? 0 : 2)) % 4]].flat(); else {
      const fresh = (l, q) => { const free = l.filter((n) => !old.includes(n)); return (free.length ? free : l)[Math.floor(r(q) * (free.length || l.length))]; };
      if (plan.wide.some((n) => !old.includes(n)) && r(2) < plan.wide.length * .12 + .06 && !WIDE.includes(old.at(-1))) names = [fresh(plan.wide, 3)]; else { const a = fresh(plan.half, 4); old.push(a); names = [a, fresh(plan.half, 5)]; }
    }
    old.push(...names); while (old.length > 5) old.shift(); out.push(put(names, turn));
  }
  return out;
}

// 高低图载好以后，在显卡上算一次法线和凹处的暗，存成一张（r、g 法线，b 高低，a 暗）。只算一次，分几格做，不会卡住一下
export async function bake(renderer, url, pause, signal) {
  const src = await new T.TextureLoader().loadAsync(url); if (signal?.aborted) { src.dispose(); return null; } Object.assign(src, { minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false, wrapS: T.RepeatWrapping, colorSpace: T.NoColorSpace });
  const rt = new T.WebGLRenderTarget(S, S, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.ClampToEdgeWrapping, anisotropy: 8 });
  const m = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { src: { value: src } }, vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `varying vec2 q; uniform sampler2D src; const float P=1./${S}.; float H(vec2 o){ return pow(textureLod(src,q+o*P,0.).r,1.2195)*.46; } // 图上存的是 0.82 次方
    void main(){ float a=0., w=0.; vec2 g=vec2(0.); for(int i=-3;i<=3;i++) for(int j=-3;j<=3;j++){ vec2 o=vec2(float(i),float(j)); float k=exp(-dot(o,o)/3.6), h=H(o); a+=h*k; w+=k; g+=o*h*k; } a/=w; g=g/w/1.8*256.; // 高斯的斜率：抹掉八位的台阶
      float shut=0., n=0.; for(int r=1;r<=3;r++) for(int i=0;i<10;i++){ float t=float(i)*.6283+float(r)*.4, R=float(r*r)*4.; shut+=max(0.,H(vec2(cos(t),sin(t))*R)-a-.004*float(r))/(R/256.)*(r==1?.7:1.); n+=1.; }
      vec3 v=normalize(vec3(-g*1.0,1.)); gl_FragColor=vec4(v.xy*.5+.5,a/.46,clamp(1.-shut/n*1.05,.25,1.)); }` });
  const scene = new T.Scene(), cam = new T.Camera(), quad = new T.Mesh(new T.PlaneGeometry(2, 2), m); quad.frustumCulled = false; scene.add(quad);
  const draw = (y, h, last) => { const old = renderer.getRenderTarget(), auto = renderer.autoClear, tone = renderer.toneMapping; rt.scissorTest = true; rt.scissor.set(0, y, S, h); renderer.toneMapping = T.NoToneMapping; renderer.autoClear = false; rt.texture.generateMipmaps = last; renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(old); renderer.autoClear = auto; renderer.toneMapping = tone; };
  try { const n = 4; for (let i = 0; i < n; i++) { if (signal?.aborted) throw new DOMException('Aborted', 'AbortError'); draw(i * S / n, S / n, i === n - 1); await pause(); } } catch (e) { rt.dispose(); throw e; } finally { quad.geometry.dispose(); m.dispose(); src.dispose(); }
  return rt;
}
