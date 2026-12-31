// 忉利天的栏楯罗网、兜率天的四十九重宝宫（#783）：接进场景以前、以后，同一个机位各一张，轮流画、量一格多久、多少面。不走进寺（没有先画深度、没有人），真入寺的用 hero.mjs。
//   先把以前的场景存成旁边的档（量完删掉，不要提交）：node scripts/shots/hero-palace.mjs <以前的 commit>
//   node scripts/shot.mjs <repo> "x" <out.png> "true" 5 scripts/shots/hero-palace.mjs <输出文件夹> [tushita] [trayastrimsa] [low 接着量手机画质] [phone 只量手机画质] [fit 找中远景的颜色]
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const PAIR = { 'tushita-scene.js': 'tushita-forms.js', 'trayastrimsa-scene.js': 'traya-palaces.js' }, DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../public/scene3d');
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) for (const [scene, parts] of Object.entries(PAIR)) { const was = (f) => execFileSync('git', ['show', `${process.argv[2]}:public/scene3d/${f}`], { cwd: DIR, encoding: 'utf8', maxBuffer: 1e8 }); fs.writeFileSync(path.join(DIR, 'old-' + scene), was(scene).replace(`'./${parts}'`, `'./old-${parts}'`)); fs.writeFileSync(path.join(DIR, 'old-' + parts), was(parts)); }
// 眼睛、看哪里（世界座标）、fov。兜率天的从宝宫正中量，最后一个数是整个绕着转多少
const VIEWS = {
  tushita: { mid: [24, 44, 72, -2, 48, 30, 55, 1.15], mid2: [-10, 60, 84, 0, 52, 20, 50, 2.6], ground: [30, 1.7, 74, 2, 50, 0, 62, 0], far: [100, 40, 190, 0, 84, 0, 50, 0], near: [5, 36.4, 53, -1, 35.2, 42, 58, .75] },
  trayastrimsa: { avenue: [0, 2.4, 96, -5, 2.4, 60, 60], beside: [-5.2, 2.0, 68, -9.6, 2.0, 60, 62], under: [-6.6, 1.75, 64, -9, 3.1, 61.5, 62], garden: [150, 2.6, 30, 137, 2.2, 45, 60], hall: [4, 2.4, 40, -9, 3, 66, 60] },
};
const page = async (place, low) => {
  const T = await import('/vendor/three.module.min.js'), mods = [await import(`/scene3d/old-${place}-scene.js`), await import(`/scene3d/${place}-scene.js`)], middle = place === 'tushita' ? (await import('/shared/tushita.js')).TOWER : { x: 0, z: 0 };
  document.body.innerHTML = ''; document.body.style.cssText = 'margin:0;overflow:hidden'; window.hp?.end();
  const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), bad = [], sets = [], gl = r.getContext(), one = new Uint8Array(4), done = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one), rest = (ms) => new Promise((ok) => setTimeout(ok, ms)); r.setSize(innerWidth, innerHeight); document.body.append(r.domElement); r.debug.onShaderError = (g, p, v, f) => bad.push((g.getShaderInfoLog(v) + g.getShaderInfoLog(f) + g.getProgramInfoLog(p)).slice(0, 900));
  for (const { buildScene } of mods) { const scene = new T.Scene(), t = performance.now(), built = await buildScene({ scene, renderer: r, lowPower: low }); sets.push({ scene, built, ms: Math.round(performance.now() - t) }); }
  const cam = new T.PerspectiveCamera(50, innerWidth / innerHeight, .05, 900), at = new T.Vector3(), up = new T.Vector3(0, 1, 0); let t = 1000;
  const draw = (k) => { sets[k].built.update(t, at, cam); r.render(sets[k].scene, cam); }, grab = () => { const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, q = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, q); return q; };
  window.hp = { end() { for (const s of sets) s.built.dispose(); r.dispose(); r.forceContextLoss(); }, draw,
    async look(v) { // 站好，等高精度的都换上
      const p = (i) => new T.Vector3(v[i], v[i + 1], v[i + 2]).applyAxisAngle(up, v[7] ?? 0).add(new T.Vector3(middle.x, 0, middle.z)); cam.fov = v[6]; cam.position.copy(p(0)); cam.updateProjectionMatrix(); cam.lookAt(p(3)); cam.updateMatrixWorld(); at.copy(cam.position).addScaledVector(p(3).sub(cam.position).normalize(), -.6); // 人在镜头后面，不打网点
      for (let i = 0; i < 260; i++) { t += 40; draw(0); draw(1); if (i % 4 === 0) await rest(12); if (i > 45 && [0, 1].every((k) => sets[k].built.heroes.state().every((s) => s.state !== 'loading' && s.w.every((w) => w === 0 || w === 1)))) break; }
    },
    async cost() { const l = [[], []], tris = []; for (let n = 0; n < 5; n++) for (const k of [0, 1]) { const a = performance.now(); for (let i = 0; i < 8; i++) draw(k); done(); l[k].push((performance.now() - a) / 8); tris[k] = [r.info.render.triangles, r.info.render.calls]; } return { ms: l.map((a) => +a.sort((x, y) => x - y)[2].toFixed(2)), tris, on: sets.map((s) => s.built.heroes.state().filter((q) => q.shown).map((q) => `${q.key} ${q.tier} ${q.shown}`).join('，')), bad: bad.splice(0) }; },
    tone() { draw(0); const a = grab(); draw(1); const b = grab(), s = [[0, 0, 0], [0, 0, 0]]; let n = 0; for (let i = 0; i < a.length; i += 4) { if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) < 7) continue; n++; for (let c = 0; c < 3; c++) { s[0][c] += a[i + c]; s[1][c] += b[i + c]; } } return s.map((v) => v.map((x) => +(x / Math.max(1, n)).toFixed(1))); },
    lift(v) { sets[1].scene.traverse((o) => { if (o.material?.name === 'tushita-palace') { o.material.fragmentShader = o.material.fragmentShader.replace(/LIFT=vec3\([^)]*\)/, `LIFT=vec3(${v.map((x) => x.toFixed(3))})`); o.material.needsUpdate = true; } }); },
  };
  return sets.map((s) => s.ms);
};
export default async function ({ ev, send, shot, sleep, port, args: [dir, ...flags] }) {
  await send('Page.navigate', { url: `http://127.0.0.1:${port}/none` }); await sleep(800); const has = (f) => flags.includes(f);
  for (const place of ['tushita', 'trayastrimsa'].filter(has)) for (const low of has('phone') ? [true] : has('low') ? [false, true] : [false]) {
    const who = `${place}-${low ? '手机' : '一般'}`; console.log(who, '建场景，以前、现在（毫秒）', JSON.stringify(await ev(`(${page})(${JSON.stringify(place)},${low}).catch(e=>String(e.stack))`)));
    if (place === 'tushita' && has('fit')) { let v = [1, 1, 1]; for (let i = 0; i < 6; i++) { const sum = [[0, 0, 0], [0, 0, 0]]; await ev(`hp.lift(${JSON.stringify(v)})`); for (const k of ['mid', 'mid2']) { await ev(`hp.look(${JSON.stringify(VIEWS.tushita[k])})`); (await ev('hp.tone()')).forEach((q, j) => q.forEach((x, c) => { sum[j][c] += x / 2; })); } console.log('LIFT', v.map((x) => x.toFixed(3)).join(), '以前', sum[0].map((x) => x.toFixed(1)).join(), '现在', sum[1].map((x) => x.toFixed(1)).join()); if (i < 5) v = v.map((x, c) => Math.min(3, Math.max(.4, x * (sum[0][c] / sum[1][c]) ** 1.8))); } }
    for (const [name, v] of Object.entries(VIEWS[place])) { await ev(`hp.look(${JSON.stringify(v)})`); const c = await ev('hp.cost()'); console.log(name.padEnd(7), `${c.ms.join(' → ')} 毫秒，面数 ${c.tris.map((q) => q[0]).join(' → ')}，绘制 ${c.tris.map((q) => q[1]).join(' → ')}`, c.on.join(' → '), '平均色', JSON.stringify(await ev('hp.tone()')), c.bad.length ? '着色器错误 ' + c.bad.join() : ''); for (const k of [0, 1]) { await ev(`hp.draw(${k})`); await shot(`${who}-${name}-${k ? 'now' : 'was'}`); } }
  }
}
