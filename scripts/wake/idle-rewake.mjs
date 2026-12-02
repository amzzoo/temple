// #444：闲着又有待办，就把会话叫醒（Stop / StopFailure 的 asyncRewake hook）。
// 用法：node idle-rewake.mjs <待办档>；环境变量 IDLE_MS（默认 5 分钟）、MAX_MS（最多等多久，默认 23 小时，要小于 hook 的 timeout）
// - 每一轮结束都会起一个；只有最新的一个算数（lock 档记最新的编号），旧的自己退出
// - 会话又动了（对话记录档的修改时间变了）就安静退出
// - 闲满 IDLE_MS 且待办不空：exit 2，stderr 的话会被当成系统提示送进会话、马上叫醒
import fs from 'node:fs';
import path from 'node:path';

const todo = process.argv[2];
const IDLE_MS = Number(process.env.IDLE_MS || 300_000);
const MAX_MS = Number(process.env.MAX_MS || 82_800_000);
const dir = path.dirname(todo);
const LOCK = path.join(dir, 'rewake.lock');
const LOG = path.join(dir, 'rewake.log');
const log = (s) => fs.appendFileSync(LOG, `${new Date().toISOString()} ${s}\n`);

let input = {};
try { input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch {}
const me = `${process.pid}-${Date.now()}`;
fs.writeFileSync(LOCK, me);
const mtime = () => { try { return fs.statSync(input.transcript_path).mtimeMs; } catch { return 0; } };
const items = () => { try { return fs.readFileSync(todo, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#')); } catch { return []; } };

const start = Date.now();
let last = mtime();
let quietSince = Date.now();
log(`armed ${me} event=${input.hook_event_name} err=${input.error || ''}`);

const tick = () => {
  if (fs.readFileSync(LOCK, 'utf8') !== me) { log(`superseded ${me}`); process.exit(0); }
  const m = mtime();
  if (m !== last) { last = m; quietSince = Date.now(); } // 会话在动
  const n = items().length; // 没有待办就接着等（之后进来的事也接得住），不叫
  if (n && Date.now() - quietSince >= IDLE_MS) {
    log(`rewake ${me}: ${n} item(s), idle ${Math.round((Date.now() - quietSince) / 1000)}s`);
    process.stderr.write(`还有 ${n} 件任务没做完（${todo}），会话已经闲了 ${Math.round((Date.now() - quietSince) / 60000)} 分钟。不要因为要确认就停，不要停：要决定的事照工作规则记下来、先照默认做，接着做下一件。`);
    process.exit(2);
  }
  if (Date.now() - start > MAX_MS) { log(`max wait, exit ${me}`); process.exit(0); }
  setTimeout(tick, 10_000);
};
setTimeout(tick, 10_000);
