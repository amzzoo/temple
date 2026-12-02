// #444：装 / 撤 / 登记 / 看状态（用户级，不改仓库的设定）。
//   node scripts/wake/install.mjs              装：脚本复制到 ~/.claude/wake/bin/，~/.claude/settings.json 加两个 hook（先备份）
//   node scripts/wake/install.mjs --uninstall  撤：从 settings.json 拿掉这两个 hook（别的设定不动）；bin、config 留着
//   node scripts/wake/install.mjs --add <job ID> <待办档> [闲多久叫，分钟]   登记一个窗口（job ID 是 CLAUDE_JOB_DIR 的最后一段）
//   node scripts/wake/install.mjs --remove <job ID>                         取消登记
//   node scripts/wake/install.mjs --status     看装了没有、登记了哪些、每个窗口的待办件数和最近的记录
// 没登记的会话 hook 什么都不做；要某个窗口暂停：在 ~/.claude/wake/state/<job>/ 放一个 pause 档。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { actionable } from './todo.mjs';

const SRC = path.dirname(fileURLToPath(import.meta.url));
const CLAUDE = process.env.WAKE_CLAUDE_DIR || path.join(os.homedir(), '.claude');
const HOME = process.env.WAKE_HOME || path.join(CLAUDE, 'wake');
const BIN = path.join(HOME, 'bin');
const SETTINGS = path.join(CLAUDE, 'settings.json');
const CONFIG = path.join(HOME, 'config.json');
const FILES = ['todo.mjs', 'resolve.mjs', 'stop-guard.mjs', 'idle-rewake.mjs'];
const MARK = '/.claude/wake/bin/';

const fwd = (p) => p.replace(/\\/g, '/');
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return d; throw new Error(`${f} 不是合法的 JSON，没有改动：${e.message}`); } };
// 内容没变就不写（重装只为复制新的 bin 时，settings.json 不用动）。Windows 上 settings.json 被正在跑的 Claude Code 占着时
// rename 会 EPERM（2026-12-02 重装 #527 时遇到）：改成直接覆写，再删掉 .tmp
function writeJson(f, o) {
  const text = JSON.stringify(o, null, 2) + '\n';
  try { if (fs.readFileSync(f, 'utf8') === text) return; } catch {}
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f + '.tmp', text);
  try { fs.renameSync(f + '.tmp', f); } catch (e) {
    if (e.code !== 'EPERM' && e.code !== 'EBUSY' && e.code !== 'EACCES') throw e;
    fs.writeFileSync(f, text); fs.rmSync(f + '.tmp', { force: true });
  }
}
const ours = (h) => typeof h?.command === 'string' && fwd(h.command).includes(MARK);

export function hookEntries(bin = BIN) {
  const b = fwd(bin);
  return {
    Stop: [
      { type: 'command', command: `node "${b}/stop-guard.mjs"` },
      { type: 'command', command: `node "${b}/idle-rewake.mjs"`, asyncRewake: true, timeout: 86400 },
    ],
    StopFailure: [{ type: 'command', command: `node "${b}/idle-rewake.mjs"`, asyncRewake: true, timeout: 86400 }],
  };
}

// 从 settings 拿掉我们的 hook（别人的不动）；空了的组、事件也拿掉
export function strip(settings) {
  const s = structuredClone(settings);
  for (const ev of Object.keys(s.hooks || {})) {
    s.hooks[ev] = (s.hooks[ev] || []).map((g) => ({ ...g, hooks: (g.hooks || []).filter((h) => !ours(h)) })).filter((g) => g.hooks.length);
    if (!s.hooks[ev].length) delete s.hooks[ev];
  }
  if (s.hooks && !Object.keys(s.hooks).length) delete s.hooks;
  return s;
}

export function merge(settings, bin = BIN) {
  const s = strip(settings);
  s.hooks ||= {};
  for (const [ev, hooks] of Object.entries(hookEntries(bin))) (s.hooks[ev] ||= []).push({ hooks });
  return s;
}

function install() {
  fs.mkdirSync(BIN, { recursive: true });
  for (const f of FILES) fs.copyFileSync(path.join(SRC, f), path.join(BIN, f));
  const before = readJson(SETTINGS, {});
  if (fs.existsSync(SETTINGS)) fs.copyFileSync(SETTINGS, `${SETTINGS}.bak-wake-${Date.now()}`);
  writeJson(SETTINGS, merge(before));
  if (!fs.existsSync(CONFIG)) writeJson(CONFIG, { jobs: {} });
  console.log(`装好了：脚本在 ${BIN}，hook 写进 ${SETTINGS}（原来的备份在旁边 .bak-wake-*）。`);
  console.log('还没有登记任何窗口时，hook 什么都不做。登记：node scripts/wake/install.mjs --add <job ID> <待办档>');
  console.log('撤销：node scripts/wake/install.mjs --uninstall');
}

function uninstall() {
  const before = readJson(SETTINGS, null);
  if (!before) return console.log('settings.json 不存在，没有可撤的。');
  fs.copyFileSync(SETTINGS, `${SETTINGS}.bak-wake-${Date.now()}`);
  writeJson(SETTINGS, strip(before));
  console.log(`已从 ${SETTINGS} 拿掉 #444 的 hook；${HOME} 里的脚本和登记留着，要彻底删就删那个文件夹。`);
}

function add(job, todo, mins) {
  if (!/^[0-9a-f]{8}$/.test(job || '')) throw new Error('job ID 是 8 位十六进制，例如 c57b1269（CLAUDE_JOB_DIR 的最后一段）');
  if (!todo) throw new Error('要给待办档的路径');
  const cfg = readJson(CONFIG, { jobs: {} });
  cfg.jobs ||= {};
  cfg.jobs[job] = { todo: fwd(path.resolve(todo)), ...(mins ? { idleMs: Math.round(Number(mins) * 60_000) } : {}) };
  writeJson(CONFIG, cfg);
  console.log(`登记了 ${job} → ${cfg.jobs[job].todo}${mins ? `，闲 ${mins} 分钟叫` : '，闲 5 分钟叫'}`);
}

function remove(job) {
  const cfg = readJson(CONFIG, { jobs: {} });
  delete cfg.jobs?.[job];
  writeJson(CONFIG, cfg);
  console.log(`取消登记 ${job}`);
}

function status() {
  const s = readJson(SETTINGS, {});
  const installed = JSON.stringify(s.hooks || {}).includes('wake/bin/');
  console.log(`hook：${installed ? '已装' : '没装'}（${SETTINGS}）`);
  const cfg = readJson(CONFIG, { jobs: {} });
  for (const [job, c] of Object.entries(cfg.jobs || {})) {
    let n = '?'; try { n = actionable(fs.readFileSync(c.todo, 'utf8')).length; } catch { n = '读不到'; }
    const dir = path.join(HOME, 'state', job);
    const tail = (f) => { try { return fs.readFileSync(path.join(dir, f), 'utf8').trim().split('\n').pop().slice(0, 140); } catch { return '-'; } };
    console.log(`${job}  待办 ${n} 件  ${c.todo}${fs.existsSync(path.join(dir, 'pause')) ? '  [暂停]' : ''}\n  guard:  ${tail('guard.log')}\n  rewake: ${tail('rewake.log')}`);
  }
  if (!Object.keys(cfg.jobs || {}).length) console.log('还没有登记任何窗口。');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [cmd, a, b, c] = process.argv.slice(2);
  try {
    if (!cmd) install();
    else if (cmd === '--uninstall') uninstall();
    else if (cmd === '--add') add(a, b, c);
    else if (cmd === '--remove') remove(a);
    else if (cmd === '--status') status();
    else throw new Error(`不认识的参数 ${cmd}`);
  } catch (e) { console.error(e.message); process.exit(1); }
}
