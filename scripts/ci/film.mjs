// 拍短片的一小段（docs/ci-shots.md）：JOB='{ film, shot, from, to, … }' node scripts/ci/film.mjs <网站的工作树> <输出文件夹>
// 镜头单、shim.js 用 scripts/video/ 的。一台机器只拍一段：每台的钟、随机数都从同一点开始，接得上。多拍的一格放进 seam/，合成时拿来量接缝
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { onStage, sleep } from './stage.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), [repo, out] = process.argv.slice(2).map((p) => path.resolve(p)), job = JSON.parse(process.env.JOB), film = (await import(pathToFileURL(path.resolve(here, '../..', job.film)))).default;
const { size: [w, h] = [1920, 1080], hour = 10, map, shots } = film, s = { ...shots[job.shot], map: shots[job.shot].map || map }, n = Math.round(s.secs * 30), T0 = Date.now(), pad = (i) => String(i).padStart(4, '0') + '.jpg'; const big = Math.max(1, (job.scale ?? 1.5) / 1.5); let code = 0; // scale：画大几倍再缩小。网站自己最多画 1.5 倍，更大就把视窗开大
const dir = path.join(out, String(job.shot).padStart(2, '0')), seam = path.join(out, 'seam'); fs.mkdirSync(dir, { recursive: true });
// shim.js 每次开始只把钟拨快 1 秒；几台机器要一样，改成每次拨到固定的地方
const CLOCK = 'perf = Math.max(1e6, perf + 1000)', shim = fs.readFileSync(path.join(here, '../video/shim.js'), 'utf8'); if (!shim.includes(CLOCK)) throw new Error('scripts/video/shim.js 改过了，这里拨钟的一句要跟着改');
const STEP = 'step(t) { u = t;'; if (!shim.includes(STEP)) throw new Error('scripts/video/shim.js 改过了，这里加 idle 的一句要跟着改');
// 准备、快进的时候不必格格都画：每 12 格画一格
const DRY = `(()=>{const r=__js.scene.renderer,raw=r.render.bind(r);let n=0;window.__dry=false;r.render=(s,c)=>{const main=c.isPerspectiveCamera&&!r.getRenderTarget();if(main)window.__root=s;if(!window.__dry||window.__dry!=="all"&&n%12===0)raw(s,c);if(main)n++}})()`;
// 步伐、龙宫的水钟是一格一格累计的，各台准备时走的格数不同：开拍前让小和尚重新出现一次、钟归到同一点，不然每个接缝步伐和鱼会跳一下
const EVEN = `(()=>{const P=__js.S.people,me=__js.S.me,p=P.get(me);P.delete(me);__cap.step(0);P.set(me,p);const R=__js.scene.renderer.properties,did=new Set();__root.traverse((o)=>{for(const m of [o.material].flat()){const c=m&&(R.get(m).uniforms?.clock||m.uniforms?.clock);if(c&&typeof c.value==='number'&&!did.has(c)){did.add(c);c.value=100}}});return did.size})()`;
try {
  await onStage({ repo, map: s.map, hour, gl: job.gl, size: [480, 270], scale: 1.5, shim: shim.replace(CLOCK, 'perf = 1e6 + (window.__take = (window.__take || 0) + 1) * 1e5').replace(STEP, 'idle() { flush(perf); }, ' + STEP) }, async ({ ev, errs, busy, sec, size }) => {
    await size(w * big, h * big, 1.5); await sleep(300); // 载入时画小的，快很多
    const go = () => ev(`__cap.start(${JSON.stringify(s)},${w},${h},${s.hour ?? hour})`); await ev(DRY); await ev('__dry=true');
    // 高精度件分很多小步做，每步等一次画面刷新：时间停着，只刷新画面，等它做完，每台换上去的那一格才一样。等的时候不真的画
    let waited = 0; const loading = () => ev(`(__js.scene.debug.heroes?.state?.()||[]).filter((h)=>h.state==='loading').map((h)=>h.key||h.name||'?').join()`);
    const loaded = async () => { const t = Date.now(); let left; while ((left = await loading()) && Date.now() - t < 60000) { await ev('(()=>{const d=__dry;__dry="all";for(let i=0;i<6;i++)__cap.idle();__dry=d})()'); await sleep(40); } const ms = Date.now() - t; if (ms > 1000) { waited += ms; console.log(s.name, '等高精度件', Math.round(ms / 100) / 10, '秒', left ? '还没好：' + left : '好了'); } };
    await go(); for (let i = 0; i < 40 && (i < (s.wait || 1) * 4 || await busy()); i++) { await ev('for(let i=0;i<6;i++)__cap.step(0)'); await sleep(250); }
    let info; for (let i = 0; i < 30; i++) { await loaded(); await ev(EVEN); await ev('__seed()'); info = await go(); if (await loading()) continue; if (!info.undone.length) break; await sleep(1000); } // 东西都到了再从头开始：钟和随机数每台机器都一样
    if (info.people !== 1 || info.placeholder) throw new Error('画面不对：' + JSON.stringify(info));
    for (let i = 0; i < job.from; i++) { await loaded(); await ev(`__cap.step(${i / (n - 1)})`); }
    await ev('__dry=false'); console.log(s.name, '网站自己降到几倍（要是 1）', await ev('__js.scene.debug.scale')); console.log(s.name, job.from, '到', job.to, '准备好', sec(), '秒，画布', info.size.join('×')); const t0 = Date.now(); waited = 0;
    for (let i = job.from; i < Math.min(n, job.to + 1); i++) { // 多拍一格量接缝
      await loaded();
      const jpg = Buffer.from(await ev(`__cap.grab(${n > 1 ? i / (n - 1) : 0})`), 'base64'); if (i === job.to) { fs.mkdirSync(seam, { recursive: true }); fs.writeFileSync(path.join(seam, String(job.shot).padStart(2, '0') + '-' + pad(i)), jpg); } else fs.writeFileSync(path.join(dir, pad(i)), jpg);
    }
    console.log(s.name, '每格', Math.round((Date.now() - t0 - waited) / (Math.min(n, job.to + 1) - job.from)), '毫秒'); if (errs.length) console.log('页面警告、错误\n  ' + [...new Set(errs)].slice(0, 8).join('\n  '));
  });
} catch (e) { console.error(s.name, '没有拍完', e.message); code = 1; }
console.log('共', Math.round((Date.now() - T0) / 1000), '秒'); process.exit(code);
