// #444：闲着又有待办就叫醒；额度挡住了就在恢复后叫醒（Stop / StopFailure 的 asyncRewake hook）。
// 用法：node idle-rewake.mjs [待办档]（不给就照 resolve.mjs：job ID → ~/.claude/wake/config.json；没列出的会话什么都不做）
// 环境变量：IDLE_MS（闲多久叫，默认 5 分钟；config 的 idleMs 优先）、RETRY_MS（读不到恢复时间时多久再试，默认 5 分钟）、
//           MAX_MS（最多等多久，默认 23 小时，要小于 hook 的 timeout）
// - 每一轮结束（Stop）或失败（StopFailure）都会起一个；只有最新的一个算数（lock 档记最新的编号），旧的自己退出
// - Stop 之后：待办（todo.mjs 的 actionable）不空、会话（对话记录档）闲满 IDLE_MS、job 状态不是在做事，就 exit 2：
//   stderr 送进会话、马上叫醒；会话又动了就重新计时；没有待办就接着等，之后进来的也接得住
// - StopFailure 之后（额度、服务器错误）：被打断的那一轮本身就是没做完的事，待办空着也叫——
//   读得到恢复时间就在恢复后 60 秒，读不到就 RETRY_MS 后；叫了还被挡，下一个 StopFailure 会再挂一个
// - 压缩震荡（state.json 的 Autocompact is thrashing）不叫：叫醒只会再满一次；记一笔，等人 /clear 或照交接重开
// - 每次挂上都把收到的栏位记进 rewake.log（StopFailure 的格式文档没写全，照实记）
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { actionable, resetAt, wakeBlock } from './todo.mjs';
import { resolve, stillActive } from './resolve.mjs';

let input = {};
try { input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch {}
const r = resolve(input, process.argv[2]);
if (!r) process.exit(0);
const { todo, dir, jobState } = r;
const IDLE_MS = Number(r.idleMs ?? process.env.IDLE_MS ?? 300_000);
const RETRY_MS = Number(process.env.RETRY_MS || 300_000);
const MAX_MS = Number(process.env.MAX_MS || 82_800_000);
const LOCK = path.join(dir, 'rewake.lock');
const LOG = path.join(dir, 'rewake.log');
const log = (s) => fs.appendFileSync(LOG, `${new Date().toISOString()} ${s}\n`);

const me = `${process.pid}-${Date.now()}`;
fs.writeFileSync(LOCK, me);
const mtime = () => { try { return fs.statSync(input.transcript_path).mtimeMs; } catch { return 0; } };
const items = () => { try { return actionable(fs.readFileSync(todo, 'utf8')); } catch { return []; } };

const failed = input.hook_event_name === 'StopFailure';
const errText = [input.error, input.error_details, input.last_assistant_message]
  .map((v) => (typeof v === 'string' ? v : v ? JSON.stringify(v) : '')).join(' ');
const reset = failed ? resetAt(errText) : null;
const wakeAt = failed ? (reset ? reset + 60_000 : Date.now() + RETRY_MS) : null;

const start = Date.now();
let last = mtime();
let quietSince = Date.now();
let noted = '';
const fields = Object.fromEntries(Object.entries(input).filter(([k]) => !/transcript|prompt/.test(k))
  .map(([k, v]) => [k, typeof v === 'string' ? v.slice(0, 300) : v]));
log(`armed ${me} job=${r.job || '?'} event=${input.hook_event_name}${failed ? ` wakeAt=${new Date(wakeAt).toISOString()} reset=${reset ? new Date(reset).toISOString() : 'unknown'}` : ''} fields=${JSON.stringify(fields).slice(0, 1500)}`);

// 闲满 60 分钟的后台会话，进程会被收回（#444 实测：04:31 收回，这个背景程序还活着）。
// 叫之前先看会话进程还在不在：在就照常 exit 2；不在了就用官方的 `claude --resume <会话 ID> --bg` 在原 ID 上叫回来。
// 只在确认进程不在时才这样做（维护者：stop/resume 不当日常通知，只当进程真的不在时的兜底）。
const [CLAUDE_BIN, ...CLAUDE_PRE] = JSON.parse(process.env.WAKE_CLAUDE_CMD || '["claude"]'); // 测试换成假的
function sessionGone() {
  if (process.env.WAKE_ASSUME_ALIVE === '1' || !r.job) return false;
  try {
    const out = execFileSync(CLAUDE_BIN, [...CLAUDE_PRE, 'agents', '--json', '--all'], { encoding: 'utf8', timeout: 60_000, windowsHide: true });
    const a = JSON.parse(out).find((x) => x.id === r.job);
    if (!a) return false; // 读不到就当它还在，不冒险叫出副本
    if (!a.pid) return true;
    try { process.kill(a.pid, 0); return false; } catch { return true; }
  } catch (e) { log(`agents check failed: ${e.message.slice(0, 120)}`); return false; }
}
const wake = (msg) => {
  waking = true;
  if (sessionGone()) {
    const sid = jobState()?.sessionId || input.session_id;
    log(`resume ${me}: process gone, claude --resume ${sid} --bg`);
    const p = spawn(CLAUDE_BIN, [...CLAUDE_PRE, '--resume', sid, '--bg', msg], { cwd: input.cwd || undefined, detached: true, stdio: 'ignore', windowsHide: true });
    p.on('error', (e) => { log(`resume failed: ${e.message}`); process.exit(0); });
    p.unref();
    setTimeout(() => process.exit(0), 3000);
    return;
  }
  log(`rewake ${me}: ${msg.slice(0, 80)}`); process.stderr.write(msg); process.exit(2);
};
let waking = false;

const tick = () => {
  if (waking) return;
  if (fs.readFileSync(LOCK, 'utf8') !== me) { log(`superseded ${me}`); process.exit(0); }
  if (!stillActive(r, process.argv[2])) { log(`paused/removed, exit ${me}`); process.exit(0); }
  const n = items().length;
  const block = wakeBlock(jobState());
  if (block && block !== noted) { noted = block; log(`hold ${me}: ${block}`); }
  if (!block) noted = '';
  if (failed) {
    if (Date.now() >= wakeAt && block !== 'thrashing') {
      wake(`上一轮被打断了（${input.error || 'API 错误'}${reset ? `，额度 ${new Date(reset).toISOString()} 恢复` : ''}）。接着做被打断的事` +
        (n ? `，待办还有 ${n} 件（${todo}）` : '') + `。不要因为要确认就停，不要停。`);
    }
  } else {
    const m = mtime();
    if (m !== last || block === 'busy') { last = m; quietSince = Date.now(); } // 会话在动
    if (n && !block && Date.now() - quietSince >= IDLE_MS) {
      wake(`还有 ${n} 件任务没做完（${todo}），会话已经闲了 ${Math.round((Date.now() - quietSince) / 60000)} 分钟。` +
        `不要因为要确认就停，不要停：要决定的事照工作规则记下来、先照默认做，接着做下一件。`);
    }
  }
  if (Date.now() - start > MAX_MS) { log(`max wait, exit ${me}`); process.exit(0); }
  setTimeout(tick, Number(process.env.TICK_MS || 10_000));
};
setTimeout(tick, Number(process.env.TICK_MS || 10_000));
