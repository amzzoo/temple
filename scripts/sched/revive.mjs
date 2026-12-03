#!/usr/bin/env node
// #547（Fable 7379620913）：登记在 Mod 调度的 job 被收回（没固定、闲满 60 分钟）时自动叫回来。维护者固定以后留着当后备。
// 这样的 job 存着的参数已经带了 --plugin-dir，所以用完整的 sessionId、不带参数 resume，Mod 会一起回来（2026-12-03 10:29、13:00 两次实测）。
//   node scripts/sched/revive.mjs --once           看一次
//   node scripts/sched/revive.mjs --every <秒>      一直看（默认 120 秒）；由一个会在线的会话放在背景跑（写进它交接档的开机步骤）
// 每个 job：不在 `claude agents --json`（不带 --all）里、待办有能做的行、没暂停，就从 state.json 的 cwd 跑
//   claude --resume <完整 sessionId> --bg "<开机提示>"（只给 8 位 job ID 会开出副本，README「踩过的坑」）。
// 故意停的不叫：state.json 是 stopped（claude stop 写的）或有暂停档。换 Mod 版本、维护者停 job 前先放暂停档（README）。
// 防误开副本：不见了要先等 graceMs（job 刚 stop 就 resume 会回「还在跑」开出副本），动手前再查一次。
// 失败上限：叫了以后还不在，下一次照退避加倍再叫；连着 maxFails 次都没回来就停手、记一行，看到它回来才重新算。
// 只读 state.json（维护者 2026-12-02 18:55：内部状态档不准改）。记录写 ~/.claude/sched/state/<job>/revive.log，状态 revive.json。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
import { SCHED_HOME, WAKE_HOME, JOBS_HOME, readJson } from './install.mjs';
import { actionable } from './mod/hooks/decide.mjs';

export const REVIVE = { graceMs: 120_000, backoffMs: 300_000, maxFails: 3 };

// 回 { action: 'none' | 'wait' | 'resume' | 'give-up', why, rec }；rec 是下一次要存的 { goneSince, fails, lastTry, gaveUp }
export function decideRevive({ now, alive, paused, todoText, st, rec = {}, cfg = {} }) {
  const c = { ...REVIVE, ...cfg };
  if (alive) return { action: 'none', why: rec.lastTry ? 'back' : 'alive', rec: {} };
  const r = { ...rec, goneSince: rec.goneSince ?? now };
  const no = (action, why) => ({ action, why, rec: r });
  if (paused) return no('none', 'pause');
  if (!actionable(todoText).length) return no('none', 'no-work');
  if (!st?.sessionId || !st?.cwd) return no('none', 'no-state');
  // 有人 claude stop：state.json 写 stopped（82b82bf1、7f2ad913）；被收回的留着最后一轮的 done（e5b1ffdf）。故意停的不叫回来（#555 Fable 7379932427）
  if (st.state === 'stopped') return no('none', 'stopped');
  if (now - r.goneSince < c.graceMs) return no('wait', 'grace');
  const fails = r.fails || 0;
  if (r.lastTry != null && now - r.lastTry < c.backoffMs * 2 ** Math.max(0, fails - 1)) return no('wait', 'backoff');
  if (fails >= c.maxFails) return r.gaveUp ? no('none', 'gave-up') : { action: 'give-up', why: `failed ${fails} times`, rec: { ...r, gaveUp: true } };
  return { action: 'resume', why: fails ? `retry ${fails + 1}` : 'gone', rec: { ...r, fails: fails + 1, lastTry: now } };
}

const [CLAUDE_BIN, ...CLAUDE_PRE] = JSON.parse(process.env.WAKE_CLAUDE_CMD || '["claude"]'); // 测试换成假的
const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };

// 还在跑的 job ID；读不到回 null（这一圈什么都不做，不冒险）
function aliveIds() {
  try {
    const out = execFileSync(CLAUDE_BIN, [...CLAUDE_PRE, 'agents', '--json'], { encoding: 'utf8', timeout: 60_000, windowsHide: true });
    return new Set(JSON.parse(out).map((a) => a.id));
  } catch { return null; }
}

export function once(now = Date.now()) {
  const jobs = readJson(path.join(SCHED_HOME(), 'config.json'), { jobs: {} })?.jobs || {};
  if (!Object.keys(jobs).length) return;
  let alive = aliveIds();
  if (!alive) return;
  for (const [job, c] of Object.entries(jobs)) {
    const dir = path.join(SCHED_HOME(), 'state', job);
    const recFile = path.join(dir, 'revive.json');
    const log = (line) => { fs.mkdirSync(dir, { recursive: true }); fs.appendFileSync(path.join(dir, 'revive.log'), `${new Date(now).toISOString()} ${line}\n`); };
    const rec = readJson(recFile, {});
    let st = null;
    try { st = JSON.parse(fs.readFileSync(path.join(JOBS_HOME(), job, 'state.json'), 'utf8')); } catch {}
    const paused = fs.existsSync(path.join(WAKE_HOME(), 'state', job, 'pause'));
    let d = decideRevive({ now, alive: alive.has(job), paused, todoText: read(c.todo), st, rec });
    if (d.action === 'resume') { // 动手前再查一次：这段时间有人叫回来了就不叫
      alive = aliveIds();
      if (!alive) return;
      if (alive.has(job)) d = decideRevive({ now, alive: true, rec });
    }
    if (d.why !== rec.lastWhy && d.action !== 'resume') log(`${job}: ${d.why}`);
    if (d.action === 'give-up') log(`${job}: 连着 ${d.rec.fails} 次叫不回来，停手；看到它回来才重新算（要人看 #547）`);
    if (d.action === 'resume') {
      const msg = `这个 job 被收回了，scripts/sched/revive.mjs 自动叫回来。${c.boot || `读交接档 ${c.handoff || '（没登记）'} 开机`}，接着做待办 ${c.todo}。`;
      const r = spawnSync(CLAUDE_BIN, [...CLAUDE_PRE, '--resume', st.sessionId, '--bg', msg], { cwd: st.cwd, encoding: 'utf8', timeout: 120_000, windowsHide: true });
      log(`${job}: ${d.why}; claude --resume ${st.sessionId} --bg（cwd ${st.cwd}）→ exit ${r.status} ${String(r.stdout || r.error?.message || '').trim().split('\n')[0].slice(0, 160)}`);
    }
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(recFile, JSON.stringify({ ...d.rec, lastWhy: d.why }));
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [cmd, n] = process.argv.slice(2);
  if (cmd === '--once') once();
  else if (cmd === '--every') {
    const ms = Math.max(30, Number(n) || 120) * 1000;
    const run = () => { try { once(); } catch (e) { console.error(e.message); } };
    run();
    setInterval(run, ms);
  } else { console.error('用法：node scripts/sched/revive.mjs --once | --every <秒>'); process.exit(1); }
}
