// #547 换版以后，把登记的 job 逐个重开、载入新版 Mod（README「换新版本」第 4–5 步写成程序；2026-12-06 Fable 换 547-bgwait 时用过，7459042726）。
// 只装用户级插件的 job 闲着也不会自己换版（#567、#610 两次实测），要 stop + 不带参数 resume；带 --plugin-dir 的会在下一次闲下来时自己换上（只是观察）。
// 会话不能停自己：要分离执行（README 有命令）。每个 job：
//   mod.log 已经有 mod=<版本> → 跳过；欠着额度接续（owed.resume 只在内存里，重开会丢）→ 跳过；
//   放暂停档 → 等它真的闲满 idleMs（state.json 的 tempo 不是 active、mod.log 最后一行 session.state 是 idle）；等满 waitIdleMs 还没闲 → 删暂停档、跳过；
//   claude stop → 等它从 claude agents --json 消失（goneMs 还在就不 resume，免得开出副本，暂停档留着要人看）→ 等 graceMs
//   → 从 state.json 的 cwd、用 state.json 的完整 sessionId、不带参数 resume → regMs 内等 mod.log 出现 mod=<版本> → 删暂停档。
//   待办档没有能做的事就连提示也不带（只载入新版、不调用模型；之后交不交由 Mod 照待办决定。维护者 2026-12-08：没事做就不要叫醒）。
//   实测（2026-12-08，一次性 haiku job）：stop 后不带提示 `--resume <sid> --bg` → 同一个 job ID、「idle — send a prompt to start」，对话记录没多一条助手消息。
// 原本就有暂停档的 job 不删它。子进程不带本会话的 CLAUDE* 变量（继承了 CLAUDE_JOB_DIR 等会被当成本会话的子会话）。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { SCHED_HOME, WAKE_HOME, JOBS_HOME, readJson } from './install.mjs';
import { actionable } from './mod/hooks/decide.mjs';

export const RELOAD = { idleMs: 30_000, waitIdleMs: 45 * 60_000, goneMs: 60_000, graceMs: 3_000, regMs: 120_000, pollMs: 5_000 };

const ts = (line) => Date.parse(line.slice(0, 24));

// mod.log 从 since 起有没有新版的登记
export const loadedIn = (lines, ver, since = 0) =>
  lines.some((l) => ts(l) >= since && (l.includes(`] registered: mod=${ver} `) || l.includes(`] session.start mod=${ver} `)));

// 从什么时候起闲着；没闲回 null。不看 claude agents 的 status：有背景程序时它一直是 busy（README）
export function idleSince(lines, tempo) {
  if (tempo === 'active') return null;
  for (let i = lines.length - 1; i >= 0; i--) {
    if (!lines[i].includes('] session.state ')) continue;
    return lines[i].trimEnd().endsWith(' idle') ? ts(lines[i]) : null;
  }
  return null;
}

export const lastTick = (lines) => lines.filter((l) => l.includes('] tick ')).at(-1) || '';

// 回 'go' 或跳过的原因
export function planJob({ lines, ver, st }) {
  if (!st?.sessionId || !st?.cwd) return 'no-state';
  if (loadedIn(lines, ver)) return 'loaded';
  if (lastTick(lines).includes('"resume"')) return 'owed-resume';
  return 'go';
}

// 待办档没有能做的事 → null：不交提示，免得叫醒模型（只为告诉它「没事就结束」也要读整段上下文）。
// 欠 boot 的（Mod 清过、开机提示还没交）把登记的开机提示放前面：owed 只在内存里，重开会丢
export function promptFor({ ver, c = {}, tick = '', todoText = '' }) {
  if (!actionable(todoText).length) return null;
  const boot = tick.includes('"boot":true') && c.boot ? `${c.boot} ` : '';
  return `${boot}【Mod 换版重开，#547】Mod 调度换成 ${ver}：这个会话刚被 stop、不带参数 resume（这次重开没清上下文，背景程序照旧）。不用回报；照常继续：待办档 ${c.todo} 有能做的事，照它做。`;
}

export const childEnv = (env) => Object.fromEntries(Object.entries(env).filter(([k]) => !k.startsWith('CLAUDE')));

const [CLAUDE_BIN, ...CLAUDE_PRE] = JSON.parse(process.env.WAKE_CLAUDE_CMD || '["claude"]'); // 测试换成假的
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lines = (job) => { try { return fs.readFileSync(path.join(SCHED_HOME(), 'state', job, 'mod.log'), 'utf8').split('\n'); } catch { return []; } };
const todoOf = (c) => { try { return c?.todo ? fs.readFileSync(c.todo, 'utf8') : ''; } catch { return ''; } };
const stateOf = (job) => readJson(path.join(JOBS_HOME(), job, 'state.json'), null);

export async function run({ ver, jobs, cfg = {}, log = console.log, dry = false }) {
  const c = { ...RELOAD, ...cfg };
  const env = childEnv(process.env);
  const claude = (args, opts = {}) => spawnSync(CLAUDE_BIN, [...CLAUDE_PRE, ...args], { encoding: 'utf8', timeout: 120_000, windowsHide: true, env, ...opts });
  const first = (r) => String(r.stdout || r.stderr || r.error?.message || '').trim().split('\n')[0].slice(0, 200);
  const listed = (job) => { try { return JSON.parse(claude(['agents', '--json']).stdout).some((a) => a.id === job); } catch { return null; } };
  const conf = readJson(path.join(SCHED_HOME(), 'config.json'), { jobs: {} })?.jobs || {};
  const out = {};
  log(`开始：${ver}，${jobs.join(' ')}${dry ? '（只读试跑）' : ''}`);
  for (const job of jobs) {
    const st = stateOf(job), plan = planJob({ lines: lines(job), ver, st });
    const since = idleSince(lines(job), st?.tempo);
    if (dry) { log(`${job}: ${plan}，闲 ${since ? Math.round((Date.now() - since) / 1000) + ' 秒' : '否'}，tempo=${st?.tempo}，在列表=${listed(job)}`); out[job] = plan; continue; }
    if (plan !== 'go') { log(`${job}: 跳过（${plan}）`); out[job] = plan; continue; }
    const pf = path.join(WAKE_HOME(), 'state', job, 'pause');
    fs.mkdirSync(path.dirname(pf), { recursive: true });
    const hadPause = fs.existsSync(pf);
    if (!hadPause) fs.writeFileSync(pf, `reload ${ver} ${new Date().toISOString()}\n`);
    const unpause = () => { if (!hadPause) fs.rmSync(pf, { force: true }); };
    const t0 = Date.now();
    let idle = false;
    while (Date.now() - t0 < c.waitIdleMs) {
      const s = idleSince(lines(job), stateOf(job)?.tempo);
      if (s && Date.now() - s >= c.idleMs) { idle = true; break; }
      await sleep(c.pollMs);
    }
    if (!idle) { unpause(); log(`${job}: 等了 ${Math.round(c.waitIdleMs / 60_000)} 分钟没闲下来，跳过（暂停档已删）`); out[job] = 'busy'; continue; }
    const r1 = claude(['stop', job], { timeout: 60_000 });
    log(`${job}: claude stop → ${r1.status} ${first(r1)}`);
    const tStop = Date.now();
    while (Date.now() - tStop < c.goneMs && listed(job) !== false) await sleep(Math.min(c.pollMs, 2000));
    if (listed(job) !== false) { log(`${job}: stop 以后还在 claude agents 里，不 resume（免得开出副本）；暂停档留着，要人看`); out[job] = 'still-listed'; continue; }
    await sleep(c.graceMs); // 刚 stop 就 resume 可能回「还在跑」开出副本（revive.mjs 的 graceMs）
    const tRes = Date.now();
    const p = promptFor({ ver, c: conf[job], tick: lastTick(lines(job)), todoText: todoOf(conf[job]) });
    const r2 = claude(['--resume', st.sessionId, '--bg', ...(p ? [p] : [])], { cwd: st.cwd });
    log(`${job}: claude --resume ${st.sessionId} --bg ${p ? '带提示' : '不带提示（待办没有能做的事）'}（cwd ${st.cwd}）→ ${r2.status} ${first(r2)}`);
    while (Date.now() - tRes < c.regMs && !loadedIn(lines(job), ver, tRes - 1000)) await sleep(Math.min(c.pollMs, 2000));
    unpause();
    const ok = loadedIn(lines(job), ver, tRes - 1000);
    log(ok ? `${job}: OK，mod.log 有 mod=${ver}，暂停档已删` : `${job}: FAIL，没看到 mod=${ver}（暂停档已删）：照 README「换新版本」第 6 步退回`);
    out[job] = ok ? 'ok' : 'fail';
  }
  log('结束');
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const a = process.argv.slice(2);
  const opt = (k) => { const i = a.indexOf(k); return i < 0 ? null : a.splice(i, 2)[1]; };
  const dry = a.includes('--dry'); if (dry) a.splice(a.indexOf('--dry'), 1);
  const inbox = opt('--inbox'), cfg = JSON.parse(process.env.RELOAD_CFG || '{}'); // RELOAD_CFG 只给测试缩短时间
  const [ver, ...jobs] = a;
  if (!ver || !jobs.length) { console.error('用法：node scripts/sched/reload.mjs <MOD_VERSION> <job>… [--dry] [--inbox <待办档>]'); process.exit(1); }
  const logFile = path.join(SCHED_HOME(), `reload-${ver}.log`);
  fs.mkdirSync(SCHED_HOME(), { recursive: true });
  const log = (s) => { const line = `${new Date().toISOString()} ${s}`; console.log(line); if (!dry) fs.appendFileSync(logFile, line + '\n'); };
  const out = await run({ ver, jobs, cfg, log, dry });
  if (inbox && !dry) fs.appendFileSync(inbox, `换版重开结束（${ver}）：${Object.entries(out).map(([j, r]) => `${j} ${r}`).join('，')}；记录 ${logFile.replace(/\\/g, '/')}，结果贴 #547\n`);
  process.exit(Object.values(out).some((r) => r === 'fail' || r === 'still-listed') ? 2 : 0);
}
