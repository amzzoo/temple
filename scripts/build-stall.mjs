// 建场景时主线程一口气被占住多久（#758）：Node 里建每一处，记两次让出之间最长的一段，和那一段里最花时间的函数。
//   node scripts/build-stall.mjs [地图,地图…] [low|high] [--why 毫秒] [--hash]   # --hash：建出来的东西的指纹，改了分段以后要和原来一样； 不写就全部、两档；--why：超过这么久的每一段都印出花在哪里
// 只量建几何和画贴图里用算式的部分；着色器编译、传进显卡、canvas 要在浏览器里量（scripts/shots/stall.mjs）。
import { readFileSync } from 'node:fs'; import { Session } from 'node:inspector/promises'; import { fileURLToPath } from 'node:url'; import { createHash } from 'node:crypto';
import '../test/_browser-paths.js'; import { setWorld } from '../shared/rules.js';
const T = await import('../public/vendor/three.module.min.js');

export const PLACES = { sumeru: 'sumeru-scene', trayastrimsa: 'trayastrimsa-scene', yama: 'yama-scene', tushita: 'tushita-scene', nirmanarati: 'nirmanarati-scene', naga: 'naga-scene', jeta: 'jeta-scene', gijjhakuta: 'gijjhakuta-place', foguang: 'foguang-scene', samye: 'samye-scene', vimalakirti: 'vimalakirti-scene', jingshansong: 'jingshansong-scene', mogao: 'mogao-scene', songyue: 'songyue-scene', sanchi: 'sanchi-scene', ajanta: 'ajanta-scene', toshodaiji: 'toshodaiji-scene', borobudur: 'borobudur-scene', thaiforest: 'thaiforest-scene', paranirmita: 'paranirmita-scene', vaidurya: 'vaidurya-scene' };
const bytes = (url) => { const b = readFileSync(new URL('../public' + String(url).replace(/^.*\/public/, ''), import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };

export function stubs() {
  globalThis.fetch = async (url) => ({ ok: true, blob: async () => ({}), arrayBuffer: async () => bytes(url) });
  globalThis.createImageBitmap ??= async () => ({ width: 4, height: 4, close() {} }); globalThis.matchMedia ??= () => ({ matches: false });
}

// 不画的 renderer：场景有它才照浏览器那样一段一段让出
const empty = new Proxy(() => {}, { get: (_, k) => (k === 'then' || k === Symbol.toPrimitive ? undefined : empty) });
export const blank = () => new Proxy({ shadowMap: {}, toneMapping: 0, toneMappingExposure: 1, autoClear: true, extensions: { has: () => false }, xr: { enabled: false }, capabilities: { maxTextureSize: 4096, getMaxAnisotropy: () => 8 }, getRenderTarget: () => null, getActiveCubeFace: () => 0, getActiveMipmapLevel: () => 0, getClearColor: (c) => c, getClearAlpha: () => 1, info: { render: {} }, compileAsync: async () => {} }, { get: (o, k) => (k in o ? o[k] : k === 'then' ? undefined : empty) });

// 一直排 setImmediate：两次之间隔多久，主线程就被占了多久
export async function longest(run) {
  const gaps = []; let on = true, last = performance.now();
  const beat = () => { const now = performance.now(); if (now - last > 3) gaps.push([last, now - last]); last = now; if (on) setImmediate(beat); }; setImmediate(beat);
  await new Promise((r) => setImmediate(r)); gaps.length = 0; const t0 = performance.now(); let value, total;
  try { value = await run(); total = performance.now() - t0; await new Promise((r) => setTimeout(r, 5)); } finally { on = false; }
  return { value, total, gaps, max: Math.max(0, ...gaps.map((g) => g[1])) };
}

// 场景里每一件的形体、位置、颜色、贴图：改前改后一样，画面就一样
function print(scene) {
  const h = createHash('sha1'), done = new Set(), data = (a) => { if (!a || done.has(a)) return; done.add(a); h.update(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)); }, tex = (t) => { if (t?.isTexture && ArrayBuffer.isView(t.image?.data)) data(t.image.data); };
  scene.traverse((o) => { h.update([o.type, o.name, o.renderOrder, o.count, o.castShadow, o.receiveShadow, ...o.matrix.elements].join()); if (o.geometry) { for (const [k, a] of Object.entries(o.geometry.attributes)) { h.update(k); data(a.array ?? a.data?.array); } data(o.geometry.index?.array); } data(o.instanceMatrix?.array); data(o.instanceColor?.array);
    for (const m of [o.material].flat().filter(Boolean)) { h.update(m.type + m.customProgramCacheKey()); for (const v of [...Object.values(m), ...Object.values(m.uniforms || {}).map((u) => u?.value)]) tex(v); } });
  return h.digest('hex').slice(0, 12);
}

export async function build(map, lowPower) {
  stubs(); setWorld({ map }); const { buildScene } = await import(`../public/scene3d/${PLACES[map]}.js`), scene = new T.Scene(), life = new AbortController();
  const got = await longest(() => buildScene({ scene, renderer: blank(), lowPower, signal: life.signal })); got.hash = print(scene); life.abort(); try { got.value?.dispose?.(); } catch { /* 量完就算 */ } return got;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), hash = args.includes('--hash') && !!args.splice(args.indexOf('--hash'), 1), w = args.indexOf('--why'), why = w >= 0 ? +args.splice(w, 2)[1] : 0, tier = args.find((a) => a === 'low' || a === 'high'), maps = args.find((a) => a !== tier)?.split(',') || Object.keys(PLACES);
  const s = new Session(); if (why) { s.connect(); await s.post('Profiler.enable'); await s.post('Profiler.setSamplingInterval', { interval: 500 }); }
  for (const map of maps) for (const low of tier ? [tier === 'low'] : [false, true]) {
    if (why) await s.post('Profiler.start'); const at = performance.now(); let r; try { r = await build(map, low); } catch (e) { console.log(map, low ? '手机' : '一般', '建不起来', e.stack.split('\n').slice(0, 5).join(' ')); continue; }
    console.log(map.padEnd(13), low ? '手机' : '一般', '共', r.total.toFixed(0).padStart(5), '最长一段', r.max.toFixed(0).padStart(4), '毫秒；超过 100 的', r.gaps.filter((g) => g[1] > 100).length, '段', hash ? r.hash : '');
    if (!why) continue;
    const { profile: p } = await s.post('Profiler.stop'), byId = new Map(p.nodes.map((n) => [n.id, n])), up = new Map(); for (const n of p.nodes) for (const c of n.children || []) up.set(c, n.id);
    let t = p.startTime / 1000; const base = t, stamp = p.samples.map((_, i) => (t += p.timeDeltas[i] / 1000) - base);
    for (const [from, len] of r.gaps.filter((g) => g[1] > why)) {
      const inc = new Map(); let total = 0; p.samples.forEach((id, i) => { const u = stamp[i] + at - from; if (u < 0 || u > len) return; const d = p.timeDeltas[i] / 1000; total += d; const seen = new Set(); for (let k = id; k; k = up.get(k)) { const f = byId.get(k).callFrame, key = `${f.functionName || '?'}@${f.url.split('/').pop()}:${f.lineNumber + 1}`; if (!seen.has(key)) { seen.add(key); inc.set(key, (inc.get(key) || 0) + d); } } });
      console.log(`   ${(from - at).toFixed(0)} 起 ${len.toFixed(0)} 毫秒：`, [...inc].filter(([k, v]) => v > len * .08 && !/\(root\)|buildScene|build-stall/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${k} ${v.toFixed(0)}`).join('、'));
    }
  }
}
