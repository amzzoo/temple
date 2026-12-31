// 拍镜头：node scripts/video/capture.mjs <镜头表.mjs> <输出文件夹> [--shots a,b] [--draft] [--force]
// 一个 Chrome 只拍一张地图的镜头，约 80 秒就先关掉，隔一分多钟再接着拍；--draft 每个镜头只拍 3 格小图。
// 已经有一个自动化的 Chrome 在跑就等（和 scripts/shot.mjs 同一条规则：#683 同时只能开一个）。
import { execFileSync } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { onStage, sleep } from './stage.mjs';

const argv = process.argv.slice(2), flag = (n) => argv.includes('--' + n), val = (n) => { const i = argv.indexOf('--' + n); return i < 0 ? null : argv[i + 1]; };
const [listFile, outDir] = argv, film = (await import(pathToFileURL(path.resolve(listFile)))).default;
const draft = flag('draft'), only = val('shots')?.split(','), BUDGET = 78_000, REST = 65_000; // 每次开 Chrome 不超过约 90 秒，两次之间让别人用
const [w, h] = draft ? film.size.map((v) => Math.round(v / 3)) : film.size;
const count = (s) => Math.round(s.secs * 30);
const frames = (s) => (draft ? [0, .5, 1].map((t) => Math.round(t * (count(s) - 1))) : [...Array(count(s)).keys()]);
const file = (s, i) => path.join(outDir, s.name, String(i).padStart(4, '0') + '.jpg');

// 镜头表改过的镜头要重拍：每个文件夹记下当时的设定
const stamp = (s) => { const { name, ...look } = s; return JSON.stringify(look); };
const todo = [];
for (const s of film.shots) {
  if (only && !only.includes(s.name)) continue;
  const dir = path.join(outDir, s.name), mark = path.join(dir, 'shot.json');
  if (flag('force') || !fs.existsSync(mark) || fs.readFileSync(mark, 'utf8') !== stamp(s)) fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(mark, stamp(s));
  if (frames(s).some((i) => !fs.existsSync(file(s, i)))) todo.push(s);
}
const session = (map, shots) => onStage({ map, w, h, dir: outDir }, async ({ ev, began }) => {
    let last = null;
    for (const s of shots) {
      const left = frames(s); if (left.every((i) => fs.existsSync(file(s, i)))) continue; // 拍到一半断掉的整个重拍，水和光才接得上
      if (last && Date.now() - began + last * left.length > BUDGET) break;
      const start = () => ev(`__cap.start(${JSON.stringify(s)},${w},${h},${film.hour ?? 10})`);
      if (s.wait) { await start(); for (let i = 0; i < s.wait * 4; i++) { await ev('__cap.step(0)'); await sleep(250); } } // 走近才下载的人物：先站过去等几秒，中间照样走几格（一位载完才载下一位）
      const t0 = Date.now(), info = await start();
      if (info.people !== 1 || info.placeholder) throw new Error('画面不对：' + JSON.stringify(info)); // 只能有连线的这一个小和尚
      const n = count(s);
      for (let i = 0; i < n; i++) {
        const u = n > 1 ? i / (n - 1) : 0;
        if (draft && i && left.includes(i)) await ev(`__cap.skip(${i - left[left.indexOf(i) - 1] - 1 || 1},${u})`); // 小样中间的不画
        if (draft && !left.includes(i)) continue;
        if (left.includes(i)) fs.writeFileSync(file(s, i), Buffer.from(await ev(`__cap.grab(${u})`), 'base64')); else await ev(`__cap.step(${u})`);
      }
      last = (Date.now() - t0) / left.length; console.log(s.name, left.length, '格', Math.round(last), 'ms/格', JSON.stringify(info));
    }
});

if (argv.includes('--one')) await session(todo[0].map, todo.filter((s) => s.map === todo[0].map));
else for (let guard = 0, fails = 0; guard < 80; guard++) { // 每次另开一个 node：服务器和 Chrome 都从头来
  const next = film.shots.filter((s) => todo.includes(s) && frames(s).some((i) => !fs.existsSync(file(s, i)))); if (!next.length) { console.log('都拍好了'); break; }
  try { execFileSync(process.execPath, [fileURLToPath(import.meta.url), listFile, outDir, '--one', '--shots', next.map((s) => s.name).join(','), ...(draft ? ['--draft'] : [])], { stdio: 'inherit' }); fails = 0; }
  catch (e) { if (++fails > 3) throw e; console.log('这一次没拍成（多半是和别人同时开），等一下再来'); }
  await sleep(REST); // 让排队的人先用
}
