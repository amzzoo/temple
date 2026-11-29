// 静山寺 · 启动 Node 时要给的 V8 参数（#72）：新生代大小（后台设定 node.semiSpaceMB）V8 只在启动时读，程序跑起来以后改不了
// （v8.setFlagsFromString 在启动后设没有作用，2026-11-28 量过）。systemd 的 unit 先跑这个、把印出来的参数接在 node 后面：
//   ExecStart=/bin/sh -c 'exec node $(node server/flags.js) server/main.js'
// 优先顺序和服务器一样：后台改过的值（DATA_DIR/settings.json）> 环境变量 NODE_SEMI_SPACE_MB > 设定表的默认值。
// 出任何错都什么都不印、退出码 0：参数只是调效能，不能让服务因为它起不来。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { settingOf, validate } from '../shared/settings.js';

const KEY = 'node.semiSpaceMB';
export function semiSpaceMB(env = {}, saved = null) {
  if (saved && typeof saved === 'object' && !Array.isArray(saved) && KEY in saved) {
    const r = validate({ [KEY]: saved[KEY] }); if (r.ok) return r.values[KEY];
  }
  const n = parseInt(env.NODE_SEMI_SPACE_MB, 10);
  return Number.isFinite(n) && n >= settingOf(KEY).min ? n : settingOf(KEY).def;
}
export const v8Flags = (mb) => (mb > 0 ? [`--max-semi-space-size=${mb}`] : []);

export function flagsFromDisk(env = process.env) {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
  const dir = env.DATA_DIR || path.join(root, 'data');
  let saved = null;
  try { saved = JSON.parse(fs.readFileSync(path.join(dir, 'settings.json'), 'utf8')); } catch {}
  return v8Flags(semiSpaceMB(env, saved));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let out = '';
  try { out = flagsFromDisk().join(' '); } catch {}
  process.stdout.write(out);
}
