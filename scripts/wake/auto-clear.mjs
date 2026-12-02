// #446：安全断点自动清空上下文（不用人按 /clear）。Stop hook；登记里有 clear 才做，默认关。
// 2026-12-02 在一次性会话实测（#446 7357049893）：
//   claude stop <job>，再 claude --resume <job 原来的 session id> --bg "/clear"（字面的 /clear、不加别的参数）
//   → 同一个 job（pin、叫醒登记都还在），新开一段空对话，不调用模型；接着 SessionStart(clear) 的 boot.mjs 把它叫起来接续。
//   job 的 state.json 里的 sessionId 一直是最初那个，所以用它续（用清空后的新 session id 续会另开一个 job）。
// 什么时候清（全都满足才清，任何一条不满足就不动）：
//   - 会话闲满 clear.idleMs（默认 10 分钟：对话记录档没再动、job 状态不是在做事 / 压缩震荡）
//   - 待办档只剩「等：」（有能做的事交给 idle-rewake 叫醒，不清）
//   - 上下文 ≥ clear.minTokens（默认 15 万，和 CLAUDE.md「额度第一」的门槛同一个数，不另设门槛：最后一次请求的 input + cache 读 + cache 写）
//   - 交接档（clear.handoff）在会话最后一次动之前 30 分钟（clear.handoffSlackMs）以内更新过：状态存好了才清
//   - 30 分钟内没清过这个 job（防止来回清）
// 用法：node auto-clear.mjs（hook 用，读 stdin 的 hook 输入）；node auto-clear.mjs --watch <输入档>（hook 分离起的看门程序）
// 环境变量（测试用）：TICK_MS、WAKE_CLAUDE_CMD（换成假的 claude）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { actionable, wakeBlock } from './todo.mjs';
import { resolve, stillActive, HOME } from './resolve.mjs';

const SELF = fileURLToPath(import.meta.url);
const [CLAUDE_BIN, ...CLAUDE_PRE] = JSON.parse(process.env.WAKE_CLAUDE_CMD || '["claude"]');

export const DEFAULTS = { idleMs: 600_000, minTokens: 150_000, handoffSlackMs: 1_800_000, againMs: 1_800_000 };

// 对话记录档最后一次请求的上下文大小（token）；读不到回 0
export function contextTokens(transcript) {
  let buf;
  try {
    const fd = fs.openSync(transcript, 'r'); const size = fs.fstatSync(fd).size; const n = Math.min(size, 400_000);
    buf = Buffer.alloc(n); fs.readSync(fd, buf, 0, n, size - n); fs.closeSync(fd);
  } catch { return 0; }
  const lines = buf.toString('utf8').split('\n');
  for (let i = lines.length - 1; i >= 0; i--) {
    let j; try { j = JSON.parse(lines[i]); } catch { continue; }
    const u = j?.message?.usage;
    if (j?.type === 'assistant' && u) return (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
  }
  return 0;
}

// 现在能不能清：回传 { ok, why }（纯函数，测试直接用）
export function decide({ now, quietSince, block, todoItems, tokens, handoffMtime, transcriptMtime, lastClear, cfg }) {
  const c = { ...DEFAULTS, ...cfg };
  if (block) return { ok: false, why: `job ${block}` };
  if (now - quietSince < c.idleMs) return { ok: false, why: 'not idle long enough' };
  if (todoItems > 0) return { ok: false, why: `${todoItems} actionable item(s)` };
  if (tokens < c.minTokens) return { ok: false, why: `context ${tokens} < ${c.minTokens}`, final: true };
  if (!c.handoff) return { ok: false, why: 'no handoff file registered', final: true };
  if (!handoffMtime || handoffMtime < transcriptMtime - c.handoffSlackMs) return { ok: false, why: 'handoff not updated before going idle', final: true };
  if (lastClear && now - lastClear < c.againMs) return { ok: false, why: 'cleared recently', final: true };
  return { ok: true, why: `idle, ${tokens} tokens, handoff fresh` };
}

const mtimeOf = (f) => { try { return fs.statSync(f).mtimeMs; } catch { return 0; } };

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(SELF)) {
  const watch = process.argv[2] === '--watch';
  let input = {};
  try { input = JSON.parse(fs.readFileSync(watch ? process.argv[3] : 0, 'utf8') || '{}'); } catch {}
  const r = resolve(input);
  const cfg = r && JSON.parse(fs.readFileSync(path.join(HOME(), 'config.json'), 'utf8')).jobs?.[r.job]?.clear;
  if (!r || !cfg) process.exit(0); // 没登记、没开 clear：什么都不做
  const LOG = path.join(r.dir, 'clear.log');
  const log = (s) => fs.appendFileSync(LOG, `${new Date().toISOString()} ${s}\n`);
  if (!watch) { // hook 本身：把输入存起来，分离起看门程序，马上结束（不挡会话）
    const f = path.join(r.dir, 'clear-input.json');
    fs.writeFileSync(f, JSON.stringify(input));
    spawn(process.execPath, [SELF, '--watch', f], { detached: true, stdio: 'ignore', windowsHide: true, env: process.env }).unref();
    process.exit(0);
  }
  const LOCK = path.join(r.dir, 'clear.lock');
  const LAST = path.join(r.dir, 'last-clear');
  const me = `${process.pid}-${Date.now()}`;
  fs.writeFileSync(LOCK, me);
  log(`armed ${me} job=${r.job} session=${input.session_id || '?'}`);
  let lastM = mtimeOf(input.transcript_path), quietSince = Date.now();
  const tick = () => {
    if (fs.readFileSync(LOCK, 'utf8') !== me) { log(`superseded ${me}`); process.exit(0); }
    if (!stillActive(r)) { log(`paused/removed ${me}`); process.exit(0); }
    const st = r.jobState(); const block = wakeBlock(st); const m = mtimeOf(input.transcript_path);
    if (m !== lastM || block) { lastM = m; quietSince = Date.now(); }
    let items = 0; try { items = actionable(fs.readFileSync(r.todo, 'utf8')).length; } catch {}
    const d = decide({ now: Date.now(), quietSince, block, todoItems: items, tokens: contextTokens(input.transcript_path),
      handoffMtime: mtimeOf(cfg.handoff), transcriptMtime: m, lastClear: Number(fs.existsSync(LAST) ? fs.readFileSync(LAST, 'utf8') : 0), cfg });
    if (d.final) { log(`skip ${me}: ${d.why}`); process.exit(0); }
    if (!d.ok) return setTimeout(tick, Number(process.env.TICK_MS || 30_000));
    const sid = st?.sessionId || input.session_id;
    log(`clear ${me}: ${d.why}; claude stop ${r.job}; claude --resume ${sid} --bg /clear`);
    fs.writeFileSync(LAST, String(Date.now()));
    try { execFileSync(CLAUDE_BIN, [...CLAUDE_PRE, 'stop', r.job], { stdio: 'ignore', timeout: 60_000, windowsHide: true }); } catch (e) { log(`stop failed: ${e.message.slice(0, 120)}`); }
    const res = spawnSync(CLAUDE_BIN, [...CLAUDE_PRE, '--resume', sid, '--bg', '/clear'], { cwd: input.cwd || undefined, encoding: 'utf8', timeout: 120_000, windowsHide: true });
    log(`resumed ${me}: exit ${res.status}${res.error ? ` ${res.error.message}` : ''} ${String(res.stdout || '').split('\n').find((l) => /^note|copy/i.test(l)) || ''}`);
    process.exit(0);
  };
  setTimeout(tick, Number(process.env.TICK_MS || 30_000));
}
