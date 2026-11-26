// 存档：原子写入（先写临时文件再改名），坏文件不会被悄悄当成空的
//
// saveSoon（平常用）：有变化后 2 秒内存一次，写文件和 fsync 是异步的，不卡事件循环（#72）。
//   - 单写者：同一时间最多一个在途的写入；写的时候又有变化，就等它写完再存一次最新的（中间的版本不存）。
//   - JSON.stringify 还是在主线程（要拿同一个时刻的状态），耗时用 time('save', ms) 报给指标。
// saveNow（关机、后台设定用）：同步写完才回来。在它之前开始的异步写入不会再改名盖掉它（按版本号判断）。
import fs from 'node:fs';
import path from 'node:path';

export const SAVE_DELAY_MS = 2000;

export function createStore(dir, name = 'state.json', { time = () => {}, delayMs = SAVE_DELAY_MS, beforeReplace = () => {} } = {}) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = path.join(dir, name);
  let timer = null, writing = null, again = null, gen = 0; // gen：saveNow 一次加 1

  function load() {
    let text;
    try { text = fs.readFileSync(file, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return null; throw e; }
    try { return JSON.parse(text); } catch (e) {
      const bad = file + '.corrupt-' + Date.now();
      fs.renameSync(file, bad);
      console.error(`[store] ${name} 损坏，已改名为 ${bad}，从空状态开始`);
      return null;
    }
  }

  function saveNow(data) {
    clearTimeout(timer); timer = null; again = null; gen++;
    const tmp = file + '.tmp';
    const fd = fs.openSync(tmp, 'w', 0o600);
    try { fs.writeSync(fd, JSON.stringify(data)); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    fs.renameSync(tmp, file);
  }

  // 异步写：和 saveNow 用不同的临时文件，免得两边写进同一个文件；写完时有更新的 saveNow 就不改名
  async function write(text, g) {
    const tmp = file + '.tmp-async';
    const fh = await fs.promises.open(tmp, 'w', 0o600);
    try { await fh.writeFile(text); await fh.sync(); } finally { await fh.close(); }
    beforeReplace(); // 测试用
    // 比对版本号和改名要一起做，中间不能让 saveNow 插进来，所以用同步的 renameSync（只改目录项，很快）。
    // 不能用 fs.promises.rename：比对之后它排进线程池，真正改名前 saveNow 可能已经换上新的，旧的会被盖回去（Codex 在 #86 指出）。
    if (g !== gen) { fs.rmSync(tmp, { force: true }); return; }
    fs.renameSync(tmp, file);
  }

  function run(getData) {
    timer = null;
    if (writing) { again = getData; return; }
    let text;
    try { const t0 = performance.now(); text = JSON.stringify(getData()); time('save', performance.now() - t0); }
    catch (e) { console.error('[store] 保存失败', e.message); return; }
    const t1 = performance.now();
    writing = write(text, gen)
      .then(() => time('saveWrite', performance.now() - t1)) // 写入花的时间（异步，不占事件循环）
      .catch((e) => console.error('[store] 保存失败', e.message))
      .finally(() => { writing = null; if (again) { const g = again; again = null; saveSoon(g); } });
  }

  // 有变化后 delayMs 内保存（合并连续的变化）
  function saveSoon(getData) {
    if (writing) { again = getData; return; }
    if (timer) return;
    timer = setTimeout(() => run(getData), delayMs);
  }

  return { load, saveNow, saveSoon, file, idle: async () => { while (writing || timer) await (writing || new Promise((r) => setTimeout(r, 20))); } }; // idle：测试用，等全部写完
}
