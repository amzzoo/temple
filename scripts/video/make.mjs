// 做一支短片：node scripts/video/make.mjs <镜头表.mjs> <工作文件夹> [--draft]
//   --draft：每个镜头三格小图，加字幕拼成 draft.jpg，约一分钟；看好再拍正式的。
//   不带 --draft：拍全部的帧（拍过、没改的镜头不重拍）→ 字幕、封面 → 成片 → 联系表。
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), [listFile, workArg] = process.argv.slice(2), draft = process.argv.includes('--draft');
const work = path.resolve(workArg), film = (await import(pathToFileURL(path.resolve(listFile)))).default, blender = process.env.BLENDER || 'C:/temple/tools/blender-4.5.18-windows-x64/blender.exe';
const run = (cmd, args, opt) => execFileSync(cmd, args, { stdio: 'inherit', env: { ...process.env, PYTHONIOENCODING: 'utf-8' }, ...opt }), py = (name, ...args) => run('python', [path.join(here, name), ...args]);
const frames = path.join(work, draft ? 'draft' : 'frames'), caps = path.join(work, 'captions'), json = path.join(work, 'film.json'); fs.mkdirSync(work, { recursive: true });
fs.writeFileSync(json, JSON.stringify({ ...film, frames, coverOut: path.join(work, `cover-${film.id}.jpg`) }));
run(process.execPath, [path.join(here, 'capture.mjs'), listFile, frames, ...(draft ? ['--draft'] : [])]);
py('captions.py', json, caps);
if (draft) py('sheet.py', frames, path.join(work, 'draft.jpg'), '--film', json, '--caps', caps);
else {
  const mp4 = path.join(work, `temple-${film.id}.mp4`), still = path.join(work, 'check');
  run(blender, ['-b', '--factory-startup', '--python-exit-code', '1', '-P', path.join(here, 'compose.py'), '--', json, caps, mp4], { stdio: ['ignore', 'ignore', 'inherit'] });
  const small = path.join(work, `temple-${film.id}-small.mp4`), kbps = Math.min(9000, Math.floor(42e6 * 8 / 1000 / film.shots.reduce((a, s) => a + s.secs, 0))); // 给 GitHub 的：45 MB 以内
  run(blender, ['-b', '--factory-startup', '--python-exit-code', '1', '-P', path.join(here, 'compose.py'), '--', json, caps, small, String(kbps)], { stdio: ['ignore', 'ignore', 'inherit'] });
  fs.rmSync(still, { recursive: true, force: true }); fs.mkdirSync(still);
  run(blender, ['-b', '--factory-startup', '--python-exit-code', '1', '-P', path.join(here, 'check.py'), '--', mp4, still], { stdio: ['ignore', 'pipe', 'inherit'] });
  py('sheet.py', path.join(still, 'all'), path.join(work, `sheet-${film.id}.jpg`)); py('sheet.py', path.join(still, 'hook'), path.join(work, `hook-${film.id}.jpg`));
  console.log('成片', mp4, (fs.statSync(mp4).size / 1e6).toFixed(1), 'MB；小的', (fs.statSync(small).size / 1e6).toFixed(1), 'MB');
}
