// 量额度花在哪（#546）的共用部分：读本机的会话记录，每个请求只算一次，折算，归类。
// 只读 ~/.claude 下的记录，不调用模型、不上传；结果存在本机 ~/.claude/quota/。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const CLAUDE_DIR = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
export const DATA_DIR = process.env.QUOTA_DATA_DIR || path.join(CLAUDE_DIR, 'quota');

// 折算 token：没进缓存的输入算 1，读缓存 0.1，写缓存 5 分钟 1.25、1 小时 2，输出 5（公开价的比例）。
export const weighted = r => r.inp + r.cw5m * 1.25 + r.cw1h * 2 + r.cr * 0.1 + r.out * 5;
// 这个请求送出去的上下文有多大
export const ctxOf = r => r.inp + r.cw1h + r.cw5m + r.cr;
export const family = m => (/fable|mythos/.test(m) ? 'fable' : m.includes('opus') ? 'opus' : m.includes('haiku') ? 'haiku' : 'sonnet');

// 每 1 M 折算 token 耗周额度几个百分点。默认值是 2026-12-08 用 fit.mjs 量的（12 段，R² 0.87）；
// 本机有 fit.json 就用新量的。haiku、sonnet 没量，照 opus 按公开价的比例估，量很小。
export const DEFAULT_RATE = { opus: 0.195, fable: 0.982 };
export function loadRate(dir = DATA_DIR) {
  let r = DEFAULT_RATE, from = '2026-12-08 量的默认值';
  try {
    const f = JSON.parse(fs.readFileSync(path.join(dir, 'fit.json'), 'utf8'));
    if (f.opus > 0 && f.fable > 0) { r = f; from = `fit.json（${f.at}，${f.segments} 段，R² ${f.r2}）`; }
  } catch { /* 没量过就用默认值 */ }
  return { opus: r.opus, fable: r.fable, haiku: r.opus / 5, sonnet: r.opus * 0.6, from };
}
// 这个请求估计耗周额度几个百分点
export const points = (r, rate) => weighted(r) / 1e6 * rate[family(r.model)];

export function walk(dir, acc = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, acc);
    else if (e.name.endsWith('.jsonl')) acc.push(p);
  }
  return acc;
}

// 这一轮是什么引起的：看这一轮开头那条提示的头几个字。
// Mod、hook 的提示开头改了字，这里要跟着改（test/quota.test.js 用的是实际的句子）。
export function classify(text) {
  let s = String(text).trim();
  const mod = s.match(/^(?:The wake-sched plugin sent a message:|Prompt from the wake-sched plugin[^\n]*)\s*/);
  if (mod) s = s.slice(mod[0].length);
  if (/^(刚清空上下文|上下文清空了)/.test(s)) return 'Mod boot（清空后交待办）';
  if (/额度恢复了/.test(s.slice(0, 80))) return 'Mod resume（额度恢复）';
  if (/^待办档/.test(s)) return 'Mod 交待办';
  if (s.startsWith('【Mod 换版重开')) return 'Mod 换版重开';
  if (mod || /^【Mod|^\[Mod|Mod 调度/.test(s.slice(0, 40))) return 'Mod 其他';
  if (!s) return '空';
  if (s.startsWith('<task-notification')) return '后台命令做完的通知';
  if (s.includes('<command-name>/clear')) return '/clear';
  if (s.startsWith('<local-command') || s.startsWith('<command-')) return '斜线命令';
  if (/Stop hook feedback|stop-guard|idle-rewake/.test(s.slice(0, 200))) return 'hook 叫醒';
  if (/^<channel|channel source=/.test(s.slice(0, 80))) return 'channel 消息';
  if (/^(This session is being continued|Caveat:)/.test(s)) return '压缩续接';
  if (/\[Request interrupted/.test(s.slice(0, 60))) return '中断';
  return '人打的字 / 其他';
}

const textOf = c => (typeof c === 'string' ? c : Array.isArray(c) ? c.map(b => (b.type === 'text' ? b.text : '')).join('') : '');
const isToolResult = c => Array.isArray(c) && c.some(b => b.type === 'tool_result');

// 读 projects 文件夹下全部会话记录。同一个 message.id 会分几行写，只留输出最大的那一行；
// 子代理的记录在 <会话>/subagents/ 下，各有自己的 message.id，标 sub，不会和主会话重复算。
// 只留统计字段，不留对话内容。
export function readRequests(root, sinceMs = 0) {
  const files = walk(root);
  const reqs = new Map();
  const sessName = {};
  for (const f of files) {
    const rel = path.relative(root, f).split(path.sep);
    const proj = rel[0], inSub = rel.includes('subagents');
    let data;
    try { data = fs.readFileSync(f, 'utf8'); } catch { continue; }
    let turn = null;
    for (const line of data.split('\n')) {
      if (!line) continue;
      let o;
      try { o = JSON.parse(line); } catch { continue; }
      if (o.type === 'agent-name' && o.sessionId) sessName[o.sessionId] = o.agentName || o.name || sessName[o.sessionId];
      if (o.type === 'user' && o.message && !isToolResult(o.message.content) && !o.isMeta) {
        turn = { ts: Date.parse(o.timestamp || 0), cls: classify(textOf(o.message.content)) };
      }
      if (o.type !== 'assistant' || !o.message?.usage || !o.message.id) continue;
      const u = o.message.usage, prev = reqs.get(o.message.id);
      const cw1h = u.cache_creation?.ephemeral_1h_input_tokens ?? 0;
      const rec = {
        id: o.message.id, ts: Date.parse(o.timestamp || 0), sid: o.sessionId, proj, sub: inSub || !!o.isSidechain,
        model: o.message.model || '', effort: o.effort,
        inp: u.input_tokens || 0, cw1h,
        cw5m: u.cache_creation?.ephemeral_5m_input_tokens ?? ((u.cache_creation_input_tokens || 0) - cw1h),
        cr: u.cache_read_input_tokens || 0, out: u.output_tokens || 0,
        cls: (prev || turn)?.cls ?? null, tts: prev ? prev.tts : turn?.ts ?? null,
      };
      if (!prev || rec.out >= prev.out) reqs.set(rec.id, rec);
    }
  }
  const requests = [...reqs.values()]
    .filter(r => r.ts >= sinceMs && r.model && !r.model.startsWith('<'))
    .map(r => ({ ...r, name: sessName[r.sid] || String(r.sid).slice(0, 8) }))
    .sort((a, b) => a.ts - b.ts);
  return { requests, files: files.length };
}

// 最小二乘（正规方程，两三个未知数）：解 X·w ≈ y
export function lsq(X, y) {
  const n = X[0].length, A = Array.from({ length: n }, () => Array(n + 1).fill(0));
  for (let i = 0; i < X.length; i++) for (let j = 0; j < n; j++) {
    for (let k = 0; k < n; k++) A[j][k] += X[i][j] * X[i][k];
    A[j][n] += X[i][j] * y[i];
  }
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    [A[i], A[p]] = [A[p], A[i]];
    for (let r = 0; r < n; r++) if (r !== i) { const f = A[r][i] / A[i][i]; for (let c = i; c <= n; c++) A[r][c] -= f * A[i][c]; }
  }
  return A.map((row, i) => row[n] / row[i]);
}

export function loadDump(dir = DATA_DIR) {
  const f = path.join(dir, 'dump.json');
  if (!fs.existsSync(f)) { console.error(`没有 ${f}，先跑 node scripts/quota/dump.mjs`); process.exit(1); }
  return JSON.parse(fs.readFileSync(f, 'utf8'));
}
