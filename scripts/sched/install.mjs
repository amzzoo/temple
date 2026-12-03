#!/usr/bin/env node
// #444 Mod 调度的登记（Fable 7358748435 A1）：~/.claude/sched/config.json。不改 settings.json，Mod 靠 --plugin-dir 载入。
// --add、--status 会看 job 固定了没有（只读 ~/.claude/jobs/pins.json），没固定就提醒。
// 同一个 job 只能有一个叫醒者：已经登记在叫醒 hook（~/.claude/wake/config.json）的，这里拒绝；反过来 scripts/wake/install.mjs 也拒绝。
//   node scripts/sched/install.mjs --add <job ID> <待办档> [交接档]   交接档给了才会自动清（门槛见 mod/hooks/decide.mjs）
//   node scripts/sched/install.mjs --boot <job ID> <开机提示|off>      清空以后交一次（后台命令要重开时用）
//   node scripts/sched/install.mjs --remove <job ID>
//   node scripts/sched/install.mjs --status
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CLAUDE = path.join(os.homedir(), '.claude');
export const SCHED_HOME = () => process.env.SCHED_HOME || path.join(CLAUDE, 'sched');
export const WAKE_HOME = () => process.env.WAKE_HOME || path.join(CLAUDE, 'wake');
export const JOBS_HOME = () => process.env.CLAUDE_JOBS_HOME || path.join(CLAUDE, 'jobs');
const fwd = (p) => p.replace(/\\/g, '/');

export function readJson(f, d) {
  try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) {
    if (e.code === 'ENOENT') return d;
    throw new Error(`${f} 不是合法的 JSON，没有改动：${e.message}`);
  }
}
function writeJson(f, o) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f + '.tmp', JSON.stringify(o, null, 2) + '\n');
  fs.renameSync(f + '.tmp', f);
}

// 另一边有没有登记这个 job（两边都用这个函数，规则只写一份）
export function registeredIn(home, job) {
  return !!readJson(path.join(home, 'config.json'), { jobs: {} })?.jobs?.[job];
}

// 固定了没有（#444 Fable 7375464283）：只读 ~/.claude/jobs/pins.json（Claude Code 自己的档，这里绝不写）。
// 没固定的 job 闲 60 分钟就被收回，装在会话里的 Mod 跟着停，没人叫得醒；换了 job（例如第 2 阶段 B 的副本）固定不会跟过来。
// 回 true / false；档不在或读不懂回 null（不知道，不当成固定了）
export function pinned(job) {
  try {
    const pins = JSON.parse(fs.readFileSync(path.join(JOBS_HOME(), 'pins.json'), 'utf8'));
    return Array.isArray(pins) ? pins.includes(job) : null;
  } catch { return null; }
}
export const PIN_HINT = (job) => `未固定：${job} 闲 60 分钟后会被收回，Mod 跟着停、叫不醒；请维护者在 claude agents 里选它按 Ctrl+T`;
const pinLine = (job) => { const p = pinned(job); return p === true ? '' : p === false ? PIN_HINT(job) : `不知道 ${job} 固定了没有（读不到 ${fwd(path.join(JOBS_HOME(), 'pins.json'))}）`; };

export function add(job, todo, handoff) {
  if (!/^[0-9a-f]{8}$/.test(job || '')) throw new Error('job ID 是 8 位十六进制，例如 c57b1269（CLAUDE_JOB_DIR 的最后一段）');
  if (!todo) throw new Error('要给待办档的路径');
  if (registeredIn(WAKE_HOME(), job))
    throw new Error(`${job} 已经登记在叫醒 hook（${fwd(path.join(WAKE_HOME(), 'config.json'))}）：同一个 job 只能有一个叫醒者，先 node scripts/wake/install.mjs --remove ${job}`);
  const f = path.join(SCHED_HOME(), 'config.json');
  const cfg = readJson(f, { jobs: {} });
  cfg.jobs ||= {};
  cfg.jobs[job] = { todo: fwd(path.resolve(todo)), ...(handoff ? { handoff: fwd(path.resolve(handoff)) } : {}) };
  writeJson(f, cfg);
  return cfg.jobs[job];
}

// 清空以后交一次的开机提示（例如「读交接档，重开后台的监看和闹钟」）；off 拿掉。见 README「清上下文」
export function boot(job, text) {
  const f = path.join(SCHED_HOME(), 'config.json');
  const cfg = readJson(f, { jobs: {} });
  if (!cfg.jobs?.[job]) throw new Error(`${job} 还没登记，先 --add`);
  if (!text) throw new Error('要给开机提示（或 off 拿掉）');
  if (text === 'off') delete cfg.jobs[job].boot; else cfg.jobs[job].boot = text;
  writeJson(f, cfg);
  return cfg.jobs[job];
}

export function remove(job) {
  const f = path.join(SCHED_HOME(), 'config.json');
  const cfg = readJson(f, { jobs: {} });
  delete cfg.jobs?.[job];
  writeJson(f, cfg);
}

function status() {
  const cfg = readJson(path.join(SCHED_HOME(), 'config.json'), { jobs: {} });
  const jobs = Object.entries(cfg.jobs || {});
  if (!jobs.length) return console.log('Mod 调度还没有登记任何 job。');
  for (const [job, c] of jobs) {
    let last = '-';
    try { last = fs.readFileSync(path.join(SCHED_HOME(), 'state', job, 'mod.log'), 'utf8').trim().split('\n').pop().slice(0, 160); } catch {}
    const paused = fs.existsSync(path.join(WAKE_HOME(), 'state', job, 'pause'));
    console.log(`${job}  ${c.todo}${c.handoff ? `  交接档 ${c.handoff}` : '  （没给交接档，不自动清）'}${paused ? '  [暂停]' : ''}` +
      `${registeredIn(WAKE_HOME(), job) ? '  ！！也登记在叫醒 hook' : ''}${pinLine(job) ? `\n  ！！${pinLine(job)}` : ''}\n  mod.log: ${last}`);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [cmd, a, b, c] = process.argv.slice(2);
  try {
    if (cmd === '--add') { const r = add(a, b, c); console.log(`Mod 调度登记了 ${a} → ${r.todo}${r.handoff ? `，交接档 ${r.handoff}` : ''}`); if (pinLine(a)) console.log(`！！${pinLine(a)}`); }
    else if (cmd === '--boot') { const r = boot(a, b); console.log(r.boot ? `${a} 清空以后交：${r.boot}` : `${a} 拿掉开机提示`); }
    else if (cmd === '--remove') { remove(a); console.log(`Mod 调度取消登记 ${a}`); }
    else if (cmd === '--status' || !cmd) status();
    else throw new Error(`不认识的参数 ${cmd}`);
  } catch (e) { console.error(e.message); process.exit(1); }
}
