// #444：Stop hook——待办档里还有现在就能做的事，就不让会话停下。
// 用法：node stop-guard.mjs [待办档]（不给就照 resolve.mjs：job ID → ~/.claude/wake/config.json；没列出的会话什么都不做）
// - 待办档一行一件；空行、# 开头、"等：" 开头（在等别人）的不算，见 todo.mjs
// - 有待办：stdout 回 {"decision":"block","reason":…}，Claude 把 reason 当作接着做的提示
// - 同一份待办（内容哈希不变）连续拦了 GUARD_MAX 次，说明卡住了：放行，并记进 guard.log
//   （Claude Code 自己另有上限：连续 8 次没调用工具就放行，CLAUDE_CODE_STOP_HOOK_BLOCK_CAP 可调）
// - 没有待办：什么都不回，正常停下（不额外调用模型）
// - hook 的话权重低于维护者当面的指示：维护者当面说"停下来问我"，会话照当面说的做（#444 第 1 轮实测），这是对的
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { actionable } from './todo.mjs';
import { resolve } from './resolve.mjs';

let input = {};
try { input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch {}
const r = resolve(input, process.argv[2]);
if (!r) process.exit(0);
const { todo, dir } = r;
const MAX = Number(process.env.GUARD_MAX || 6);
const STATE = path.join(dir, 'guard-state.json');
const LOG = path.join(dir, 'guard.log');
const log = (s) => fs.appendFileSync(LOG, `${new Date().toISOString()} ${s}\n`);

let items = [];
try { items = actionable(fs.readFileSync(todo, 'utf8')); } catch {}
if (!items.length) { try { fs.rmSync(STATE); } catch {} process.exit(0); }

const hash = crypto.createHash('sha1').update(items.join('\n')).digest('hex');
let st = {}; try { st = JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch {}
const n = st.hash === hash ? (st.n || 0) + 1 : 1;
fs.writeFileSync(STATE, JSON.stringify({ hash, n, at: Date.now() }));

if (n > MAX) {
  log(`allow stop: ${items.length} item(s) unchanged after ${MAX} blocks (stuck) job=${r.job || '?'} session=${input.session_id || '?'}`);
  process.exit(0);
}

log(`block #${n}: ${items.length} item(s) job=${r.job || '?'} session=${input.session_id || '?'}`);
const reason =
  `还有 ${items.length} 件现在就能做的任务（${todo}），不要停。\n` +
  `- 要维护者决定的事：照你的工作规则把问题记下来（正式窗口是 GitHub 的「待决定」），先照合理的默认做，或者先做下一件；不要等回答。\n` +
  `- 做完一件就把那一行从待办档删掉，接着做下一件。\n` +
  `- 在等别人的（审批、CI、作者修正、维护者回答）：把那一行改成 "等：…" 开头，它就不算待办。\n` +
  `- 这一件确实做不下去：在那一行前面加 "# 卡住：原因"，再做下一件。\n` +
  `待办：\n` + items.slice(0, 10).map((l) => `  ${l}`).join('\n');
process.stdout.write(JSON.stringify({ decision: 'block', reason }));
