// 一处场景的演示短片（#771、#784）：node scripts/video/film.mjs <地图> [--look] [--wait] [--repo <工作树>] [--out <文件夹>] [--force] [--sheet 40] [--scale 1.5] [--soft]
// 镜头单在 scenes/<地图>.mjs。横屏 1920×1080、每秒 30 格、没有字、没有声音。每一格画好直接交给 Chrome 的 H.264 编码器，不在硬盘存图；段与段柔和地交叠。
// 一段编好存一份（<out>/work/<地图>/），断了再下同一条命令就接着拍。结束码：0 好了；1 出错；2 拍好了但检查有问题；3 Chrome 有人在用。说明见 README.md。
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { onStage, sleep } from './stage.mjs'; import { mp4 } from './mp4.mjs'; import { trouble } from './judge.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), argv = process.argv.slice(2), flag = (n) => argv.includes('--' + n), val = (n) => { const i = argv.indexOf('--' + n); return i < 0 ? null : argv[i + 1]; };
const names = (argv[0] || '').split(','), name = names[0], list = path.join(here, 'scenes', name + '.mjs'); if (!name || name.startsWith('--') || !fs.existsSync(list)) { console.error('用法：node scripts/video/film.mjs <地图> …；镜头单有：' + fs.readdirSync(path.join(here, 'scenes')).map((f) => f.replace('.mjs', '')).join(' ')); process.exit(1); }
const film = (await import(pathToFileURL(list))).default, { size: [w, h] = [1920, 1080], fps = 30, fade = 24, shots, map, hour = 10 } = film;
const repo = path.resolve(val('repo') || path.join(here, '../..')), dest = path.resolve(val('out') || path.join(os.tmpdir(), 'films')), work = path.join(dest, 'work', name), wait = flag('wait'), t00 = Date.now();
const BUDGET = 460_000, MAX = 18.8e6; // 一次开 Chrome 不超过约 8 分钟；成片 20 MB 以内
if (!fs.existsSync(path.join(repo, 'shared', map + '.js')) && map !== 'mountain') { console.error(`${repo} 里没有 ${map} 这张地图（shared/${map}.js）。${film.branch ? '它在分支 ' + film.branch + '，用 --repo 指到那个分支的工作树' : ''}`); process.exit(1); }
fs.mkdirSync(work, { recursive: true });
const count = (s) => Math.round(s.secs * fps), total = shots.reduce((n, s) => n + count(s), 0) - fade * (shots.length - 1), secs = total / fps, file = (i) => path.join(work, shots[i].name + '.json');
if (secs < 10 || secs > 30) console.log(`注意：全长 ${secs.toFixed(1)} 秒，约定是 10 到 30 秒`);

// 站到这一段的位置；走近才下载的东西先等几秒，边等边走格
async function start(ev, s, W, H, { map, hour = 10 } = film) {
  const go = () => ev(`__cap.start(${JSON.stringify({ ...s, map })},${W},${H},${s.hour ?? hour})`); if (s.wait) { await go(); for (let i = 0; i < s.wait * 4; i++) { await ev('__cap.step(0)'); await sleep(250); } }
  let info = await go(); for (let i = 0; info.undone.length && i < 60; i++) { await sleep(2000); info = await go(); } // 壁画、浮雕还在画：等
  if (info.undone.length) console.log(`${s.name}：等了两分钟还没画好：${info.undone.join('、')}`);
  if (info.people !== 1 || info.placeholder) throw new Error('画面不对（要只有一个小和尚、场景没有被顶替）：' + JSON.stringify(info));
}
const say = (o) => { for (const [k, v] of Object.entries(o)) console.log(`${k}：${v}`); };

async function look() { // 走位：每段三格小图，再查镜头有没有穿过东西；几处用逗号隔开，一次开 Chrome 看完
  const W = 960, H = 540; let found = 0;
  await onStage({ map: null, w: W, h: H, dir: work, repo, wait, scale: 1 }, async ({ ev, go, errs, bad }) => {
    for (const name of names) {
      const film = (await import(pathToFileURL(path.join(here, 'scenes', name + '.mjs')))).default, { shots, map } = film, notes = [], t0 = Date.now(), secs = shots.reduce((n, s) => n + s.secs, 0) - (film.fade ?? 24) / 30 * (shots.length - 1); await go(map);
      for (const s of shots) { const n = Math.round(s.secs * 30); await start(ev, s, W, H, film); let at = 0; for (const u of [0, .5, 1]) { const i = Math.round(u * (n - 1)); if (i > at + 1) await ev(`__cap.skip(${i - at - 1},${(i - 1) / (n - 1)})`); at = i; const g = await ev(`__film.still(${u},640)`); if (g[0] < 8 || g[1] < 3) notes.push(`${s.name} ${u}：几乎全黑或一片空白`); } const hit = await ev(`__film.walls(${JSON.stringify(s)})`); if (hit.length) notes.push(`${s.name} 镜头碰到：${hit.join('、')}`); }
      const jpg = path.join(dest, name + '-look.jpg'); fs.writeFileSync(jpg, Buffer.from(await ev(`__film.sheet(3,${JSON.stringify(shots.flatMap((s) => [0, .5, 1].map((u) => s.name + ' ' + u)))})`), 'base64'));
      notes.push(...(await ev('__film.holes()')).map((x) => '贴图没有载进来：' + x), ...[...bad].map((x) => '下载失败：' + x), ...errs.slice(0, 4).map((x) => '页面报错：' + x)); bad.clear(); errs.length = 0; found += notes.length;
      say({ 走位图: jpg, 全长: secs.toFixed(1) + ' 秒', 耗时: Math.round((Date.now() - t0) / 1000) + ' 秒', 异常: notes.length ? '\n  ' + notes.join('\n  ') : '没有' });
    }
  });
  return found ? 2 : 0;
}

async function shoot() {
  const cfg = { codec: 'avc1.640028', width: w, height: h, framerate: fps, bitrate: Math.floor(Math.min(film.bitrate || 12e6, MAX * 8 / secs)), bitrateMode: 'variable', latencyMode: 'quality', avc: { format: 'avc' } }, scale = Number(val('scale')) || 1.5, soft = flag('soft'); // scale：画大几倍再缩小；soft：显卡编码有问题时改用软件编码
  // 自己、前一段（要和它的尾巴叠）、画法、网站是哪一版改了就重拍
  const { execFileSync } = await import('node:child_process'); const git = (...a) => execFileSync('git', ['-C', repo, ...a]).toString(), site = git('rev-parse', 'HEAD:public', 'HEAD:shared') + git('diff', 'HEAD', '--', 'public', 'shared');
  const stamp = (i) => createHash('sha1').update(JSON.stringify([shots[i], shots[i - 1], cfg, fade, hour, scale, soft]) + site + fs.readFileSync(path.join(here, 'shim.js'))).digest('hex');
  const read = (i) => JSON.parse(fs.readFileSync(file(i), 'utf8')), done = (i) => { try { return read(i).stamp === stamp(i); } catch { return false; } }, next = () => shots.findIndex((_, i) => !done(i));
  if (flag('force')) for (let i = 0; i < shots.length; i++) fs.rmSync(file(i), { force: true });
  const out = path.join(dest, name + '.mp4'), jpg = path.join(dest, name + '.jpg'), cuts = shots.slice(1).map((_, i) => (shots.slice(0, i + 1).reduce((n, s) => n + count(s), 0) - fade * (i + 1)) / fps), // 每一次交叠从几秒开始
    clear = (list) => list.map((t) => { const c = cuts.find((c) => t > c - .1 && t < c + fade / fps + .1); return c === undefined ? t : +(t < c + fade / fps / 2 ? c - .1 : c + fade / fps + .1).toFixed(3); }), spread = (n) => [...Array(n).keys()].map((i) => +((i + .5) * secs / n).toFixed(3)), marks = clear(spread(6)), many = Number(val('sheet')) || 0; let notes = [];

  // 装成 mp4，再用 Chrome 真的放一遍：长度、大小对不对，截六张图
  async function finish(ev, send) {
    const parts = shots.map((_, i) => read(i)); if (new Set(parts.map((p) => p.desc.avcC)).size > 1) throw new Error('各段的编码设定不一样：加 --force 重拍');
    const bytes = mp4({ video: { w, h, fps, avcC: Buffer.from(parts[0].desc.avcC, 'base64'), frames: parts.flatMap((p) => p.frames.map((f) => ({ key: f.key, data: Buffer.from(f.data, 'base64') }))) } });
    fs.writeFileSync(out, bytes); await send('Page.navigate', { url: 'about:blank' }); await sleep(800);
    for (let i = 0; i < bytes.length; i += 3e6) await ev(`__film.add("${bytes.subarray(i, i + 3e6).toString('base64')}")`);
    const seen = await ev(`__film.check(${JSON.stringify(marks)},640)`); fs.writeFileSync(jpg, Buffer.from(await ev('__film.sheet(3)'), 'base64'));
    if (many) { const m = spread(many); await ev(`__film.check(${JSON.stringify(m)},384)`); fs.writeFileSync(path.join(dest, name + '-sheet.jpg'), Buffer.from(await ev(`__film.sheet(5,${JSON.stringify(m.map((t) => t.toFixed(1) + ' s'))})`), 'base64')); } // 细看用
    if (Math.abs(seen.secs - secs) > .1 || seen.w !== w || seen.h !== h) notes.push(`成片不对：${seen.secs} 秒、${seen.w}×${seen.h}`);
    seen.g.forEach((g, i) => { if (g[0] < 8 || g[1] < 3) notes.push(`成片 ${marks[i]} 秒几乎全黑或空白`); });
    parts.forEach((p, i) => notes.push(...trouble(shots[i].name, p.gauges, i ? fade : 0, fps), ...p.notes));
  }

  let turns = 0;
  for (let finished = false; !finished; turns++) {
    if (turns && wait) await sleep(65_000); if (turns > 40) throw new Error('开了太多次还没拍完'); // 两次之间让排队的人先用
    const none = next() < 0;
    await onStage({ map: none ? null : map, w, h, dir: work, repo, scale, wait: wait || turns > 0 }, async ({ ev, send, began, errs, bad }) => {
      if (none) { await finish(ev, send); finished = true; return; }
      const use = await ev(`__film.pick(${JSON.stringify(cfg)}, ${soft})`); if (!use) throw new Error('这个 Chrome 编不了 H.264');
      let kept = -1, pace = 0;
      for (let i = next(); i >= 0; i = next()) {
        const s = shots[i], n = count(s), tail = i < shots.length - 1 ? fade : 0, head = i ? fade : 0; if (pace && Date.now() - began + pace * n > BUDGET) return;
        if (head && kept !== i - 1) { const q = shots[i - 1], m = count(q); await ev('__film.drop()'); await start(ev, q, w, h); if (m > fade + 1) await ev(`__cap.skip(${m - fade},${(m - fade - 1) / (m - 1)})`); await ev(`__film.take(${m - fade},${m},${m},0,${fade},true).then(()=>0)`); }
        const t0 = Date.now(), frames = [], e0 = errs.length; await start(ev, s, w, h); await ev('__film.gauges()'); await ev(`__film.open(${JSON.stringify(use)})`);
        for (let k = 0; k < n; k += 15) frames.push(...await ev(`__film.take(${k},${Math.min(n, k + 15)},${n},${head},${tail})`));
        const { got, desc } = await ev('__film.close()'); frames.push(...got); kept = i; pace = (Date.now() - t0) / n;
        if (frames.length !== n - tail || frames.some((f, k) => k && f.t <= frames[k - 1].t)) throw new Error(`${s.name} 编出 ${frames.length} 格，要 ${n - tail} 格`);
        const flaws = [...(await ev('__film.holes()')).map((x) => '贴图没有载进来：' + x), ...[...bad].map((x) => '下载失败：' + x), ...errs.slice(e0 && i ? e0 : 0, e0 + 4).map((x) => '页面报错：' + x)]; bad.clear();
        fs.writeFileSync(file(i), JSON.stringify({ stamp: stamp(i), desc, frames, gauges: await ev('__film.gauges()'), notes: flaws }));
        console.log(`${s.name} ${n} 格，每格 ${Math.round(pace)} 毫秒`);
      }
      await finish(ev, send); finished = true;
    });
  }
  const mb = fs.statSync(out).size / 1e6; if (mb > 20) notes.push("超过 20 MB"); notes = [...new Set(notes)];
  say({ 成片: out, 截图: jpg, 长度: `${secs.toFixed(1)} 秒，${total} 格，${w}×${h}`, 大小: mb.toFixed(1) + ' MB', 耗时: Math.round((Date.now() - t00) / 1000) + ' 秒', 异常: notes.length ? '\n  ' + notes.join('\n  ') : '没有' });
  return notes.length ? 2 : 0;
}
try { process.exit(await (flag('look') ? look() : shoot())); } catch (e) { console.error(e.exit ? e.message : e); process.exit(e.exit || 1); }
