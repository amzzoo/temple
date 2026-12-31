// 把各台机器拍的格子接成片（ffmpeg）：node scripts/ci/join.mjs <镜头单> <格子的文件夹> <成片.mp4>。镜头之间照镜头单交叠（预设 24 格），接缝量 PSNR
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const [list, dir, out] = process.argv.slice(2), film = (await import(pathToFileURL(path.resolve(list)))).default, { shots, fade = 24 } = film, pad = (i, n = 4) => String(i).padStart(n, '0'), ff = (...a) => execFileSync('ffmpeg', ['-hide_banner', '-y', ...a], { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1e8 });
const count = shots.map((s) => Math.round(s.secs * 30)); shots.forEach((s, k) => { for (let i = 0; i < count[k]; i++) if (!fs.existsSync(path.join(dir, pad(k, 2), pad(i) + '.jpg'))) throw new Error(`${s.name} 少了第 ${i} 格`); });
const psnr = (a, b) => { const r = execFileSync('sh', ['-c', 'ffmpeg -hide_banner -i "$1" -i "$2" -lavfi psnr -f null - 2>&1', '-', a, b]).toString(); return /average:(\S+)/.exec(r)?.[1]; };
for (const f of fs.existsSync(path.join(dir, 'seam')) ? fs.readdirSync(path.join(dir, 'seam')).sort() : []) {
  const [k, i] = [f.slice(0, 2), +f.slice(3, 7)], at = (j) => path.join(dir, k, pad(j) + '.jpg'), one = path.join(dir, 'seam', f), db = psnr(one, at(i)), low = +db < 38; console.log(`接缝 ${shots[+k].name} 第 ${i} 格：两台机器画同一格 PSNR ${db}；平常相邻两格 ${psnr(at(i), at(i + 1))}${low ? '  ← 看 seam 图' : ''}`);
  if (low) ff('-i', one, '-i', at(i), '-filter_complex', '[0:v]scale=960:-2,split[a][a2];[1:v]scale=960:-2,split[b][b2];[a2][b2]blend=all_mode=difference,format=gray,lutyuv=y=val*5,format=yuvj420p[d];[a][b][d]vstack=3', '-q:v', '3', out.replace(/\.mp4$/, `-seam-${k}-${pad(i)}.jpg`)); // 上：前一台；中：后一台；下：差（亮五倍）
}
let chain = '', last = '[0:v]', at = 0; count.slice(1).forEach((_, i) => { at += count[i] - fade; chain += `${last}[${i + 1}:v]xfade=duration=${fade / 30}:offset=${at / 30}[x${i}];`; last = `[x${i}]`; });
ff(...count.flatMap((_, k) => ['-framerate', '30', '-i', path.join(dir, pad(k, 2), '%04d.jpg')]), '-filter_complex', `${chain}${last}scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v]`, '-map', '[v]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-maxrate', '10M', '-bufsize', '20M', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', out);
const total = count.reduce((a, b) => a + b, 0) - fade * (shots.length - 1); // 六宫格：每个镜头正中一格，不落在交叠里
const mids = count.map((n, k) => count.slice(0, k).reduce((a, b) => a + b - fade, 0) + (n >> 1)); ff('-i', out, '-vf', `select='${mids.map((m) => `eq(n,${m})`).join('+')}',scale=640:-2,tile=3x${Math.ceil(mids.length / 3)}`, '-frames:v', '1', '-q:v', '3', out.replace(/\.mp4$/, '.jpg'));
ff('-ss', String(total / 60), '-i', out, '-frames:v', '1', '-q:v', '2', out.replace(/\.mp4$/, '-mid.jpg')); // 正中一格原大，看清不清楚
console.log(out, (total / 30).toFixed(1), '秒', (fs.statSync(out).size / 1e6).toFixed(1), 'MB');
