// #444：hook 怎么知道自己在哪个窗口、该看哪个待办档。
// - 窗口用 job ID 认（后台会话的 CLAUDE_JOB_DIR 的最后一段，例如 c57b1269）：清空上下文后 session_id 会变，job ID 不变
//   没有 CLAUDE_JOB_DIR 时，去 ~/.claude/jobs/*/state.json 找 sessionId 对得上的
// - 只有 config.json 里列出的 job 才生效：{"jobs": {"c57b1269": {"todo": "C:/…/inbox.txt", "idleMs": 300000}}}
//   没列出的会话（包括维护者自己开的交互会话）什么都不做
// - 每个 job 的记录（guard.log、rewake.log、lock）放在 ~/.claude/wake/state/<job>/；那里有 pause 档就暂停（维护者要它停时用）
// - 命令行直接给待办档（测试、--settings 实验）时不看 config，记录放在待办档旁边
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const HOME = () => process.env.WAKE_HOME || path.join(os.homedir(), '.claude', 'wake');

function readJson(f) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } }

export function jobId(input, env = process.env) {
  if (env.CLAUDE_JOB_DIR) return path.basename(env.CLAUDE_JOB_DIR.replace(/[\\/]+$/, ''));
  const jobs = env.WAKE_JOBS_DIR || path.join(os.homedir(), '.claude', 'jobs');
  if (!input?.session_id) return null;
  try {
    for (const j of fs.readdirSync(jobs)) {
      const s = readJson(path.join(jobs, j, 'state.json'));
      if (s && (s.sessionId === input.session_id || s.resumeSessionId === input.session_id)) return j;
    }
  } catch {}
  return null;
}

// 回传 { job, todo, dir, idleMs, jobState() }；这个会话不归我们管就回 null
export function resolve(input, argvTodo, env = process.env) {
  const jobs = env.WAKE_JOBS_DIR || path.join(os.homedir(), '.claude', 'jobs');
  const job = jobId(input, env);
  const jobState = () => (job ? readJson(path.join(jobs, job, 'state.json')) : null);
  if (argvTodo) return { job, todo: argvTodo, dir: path.dirname(argvTodo), idleMs: null, jobState };
  if (!job) return null;
  const cfg = readJson(path.join(HOME(), 'config.json'));
  const c = cfg?.jobs?.[job];
  if (!c?.todo) return null;
  const dir = path.join(HOME(), 'state', job);
  fs.mkdirSync(dir, { recursive: true });
  if (fs.existsSync(path.join(dir, 'pause'))) return null;
  return { job, todo: c.todo, dir, idleMs: c.idleMs ?? null, jobState };
}

// 叫醒程序一挂就是几个钟头；这段时间里维护者可能放了 pause 档或 --remove（要停这个窗口）。
// 每次要叫之前重新看一次：暂停了、不登记了就不叫、也不 resume（#462 Fable：不然先 pause 再 claude stop 的窗口会被叫回来）
export function stillActive(r, argvTodo) {
  if (fs.existsSync(path.join(r.dir, 'pause'))) return false;
  if (argvTodo) return true;
  return !!readJson(path.join(HOME(), 'config.json'))?.jobs?.[r.job]?.todo;
}
