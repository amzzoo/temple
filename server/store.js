// 存档：原子写入（先写临时文件再改名），坏文件不会被悄悄当成空的
import fs from 'node:fs';
import path from 'node:path';

export function createStore(dir, name = 'state.json') {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = path.join(dir, name);
  let timer = null;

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
    clearTimeout(timer); timer = null;
    const tmp = file + '.tmp';
    const fd = fs.openSync(tmp, 'w', 0o600);
    try { fs.writeSync(fd, JSON.stringify(data)); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    fs.renameSync(tmp, file);
  }

  // 有变化后 2 秒内保存（合并连续的变化）
  function saveSoon(getData) {
    if (timer) return;
    timer = setTimeout(() => { timer = null; try { saveNow(getData()); } catch (e) { console.error('[store] 保存失败', e.message); } }, 2000);
  }

  return { load, saveNow, saveSoon, file };
}
