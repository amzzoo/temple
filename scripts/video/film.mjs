// 一处场景的演示短片（#771）：node scripts/video/film.mjs scripts/video/scenes/<地图>.mjs <工作文件夹>
// 横屏 1920×1080、30 格、没有字。每一格画好直接交给 Chrome 的 H.264 编码器，不在硬盘存图；段与段柔和地交叠。
// 一段编好存一份（parts/），中断了接着拍；一次开 Chrome 不超过约 8 分钟。小样：node scripts/video/film.mjs … --draft
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { execFileSync } from 'node:child_process'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { onStage, sleep } from './stage.mjs'; import { mp4 } from './mp4.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), [listFile, workArg] = process.argv.slice(2), work = path.resolve(workArg), film = (await import(pathToFileURL(path.resolve(listFile)))).default;
const { size: [w, h] = [1920, 1080], fps = 30, fade = 24, shots, map, hour = 10 } = film, BUDGET = 460_000, MAX = 23.5e6; // 每段成片 25 MB 以内
fs.mkdirSync(path.join(work, 'parts'), { recursive: true });

if (process.argv.includes('--draft')) { // 每段三格小图，拼成 draft.jpg
  const list = path.join(work, 'draft.mjs'), dir = path.join(work, 'draft'); fs.writeFileSync(list, 'export default ' + JSON.stringify({ ...film, size: [w, h], captions: [], shots: shots.map((s) => ({ ...s, map })) }));
  execFileSync(process.execPath, [path.join(here, 'capture.mjs'), list, dir, '--draft'], { stdio: 'inherit' });
  execFileSync('python', [path.join(here, 'sheet.py'), dir, path.join(work, 'draft.jpg'), '--cols', '3', '--wide', '620'], { stdio: 'inherit', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } }); process.exit(0);
}

const count = (s) => Math.round(s.secs * fps), total = shots.reduce((n, s) => n + count(s), 0) - fade * (shots.length - 1), secs = total / fps;
const cfg = { codec: 'avc1.640028', width: w, height: h, framerate: fps, bitrate: Math.floor(Math.min(film.bitrate || 12e6, MAX * 8 / secs)), bitrateMode: 'variable', latencyMode: 'quality', avc: { format: 'avc' } };
// 自己、前一段（要和它的尾巴叠）、画法改了就重拍
const stamp = (i) => createHash('sha1').update(JSON.stringify([shots[i], shots[i - 1], cfg, fade, hour]) + fs.readFileSync(path.join(here, 'shim.js'))).digest('hex'), file = (i) => path.join(work, 'parts', shots[i].name + '.json');
const done = (i) => fs.existsSync(file(i)) && JSON.parse(fs.readFileSync(file(i), 'utf8')).stamp === stamp(i);
const next = () => shots.findIndex((_, i) => !done(i));

for (let guard = 0; next() >= 0; guard++) {
  if (guard) await sleep(65_000); if (guard > 12) throw new Error('开了太多次还没拍完');
  await onStage({ map, w, h, dir: work }, async ({ ev, began }) => {
    const use = await ev(`__film.pick(${JSON.stringify(cfg)})`); if (!use) throw new Error('这个 Chrome 编不了 H.264'); console.log('编码', use.hardwareAcceleration, (use.bitrate / 1e6).toFixed(1), 'Mbps');
    const start = async (s) => {
      const go = () => ev(`__cap.start(${JSON.stringify({ ...s, map })},${w},${h},${hour})`);
      if (s.wait) { await go(); for (let i = 0; i < s.wait * 4; i++) { await ev('__cap.step(0)'); await sleep(250); } }
      const info = await go(); if (info.people !== 1 || info.placeholder) throw new Error('画面不对：' + JSON.stringify(info));
    };
    let kept = -1, pace = 0;
    for (let i = next(); i >= 0; i = next()) {
      const s = shots[i], n = count(s), tail = i < shots.length - 1 ? fade : 0, head = i ? fade : 0;
      if (pace && Date.now() - began + pace * n > BUDGET) break;
      if (head && kept !== i - 1) { const q = shots[i - 1], m = count(q); await ev('__film.drop()'); await start(q); if (m > fade + 1) await ev(`__cap.skip(${m - fade},${(m - fade - 1) / (m - 1)})`); await ev(`__film.take(${m - fade},${m},${m},0,${fade},true).then(()=>0)`); }
      const t0 = Date.now(), frames = []; await start(s); await ev(`__film.open(${JSON.stringify(use)})`);
      for (let k = 0; k < n; k += 15) frames.push(...await ev(`__film.take(${k},${Math.min(n, k + 15)},${n},${head},${tail})`));
      const { got, desc } = await ev('__film.close()'); frames.push(...got); kept = i; pace = (Date.now() - t0) / n;
      if (frames.length !== n - tail || frames.some((f, k) => k && f.t <= frames[k - 1].t)) throw new Error(`${s.name} 编出 ${frames.length} 格，要 ${n - tail} 格`);
      fs.writeFileSync(file(i), JSON.stringify({ stamp: stamp(i), desc, frames }));
      console.log(s.name, n, '格', Math.round(pace), 'ms/格', (frames.reduce((a, f) => a + f.data.length * .75, 0) / 1e6).toFixed(1), 'MB', JSON.stringify(desc.color));
    }
  });
}
const parts = shots.map((_, i) => JSON.parse(fs.readFileSync(file(i), 'utf8')));
if (new Set(parts.map((p) => p.desc.avcC)).size > 1) throw new Error('各段的编码设定不一样，删掉 parts 重拍');
const out = path.join(work, film.id + '.mp4'); fs.writeFileSync(out, mp4({ video: { w, h, fps, avcC: Buffer.from(parts[0].desc.avcC, 'base64'), frames: parts.flatMap((p) => p.frames.map((f) => ({ key: f.key, data: Buffer.from(f.data, 'base64') }))) } }));
console.log('成片', out, secs.toFixed(1), '秒', (fs.statSync(out).size / 1e6).toFixed(1), 'MB');
