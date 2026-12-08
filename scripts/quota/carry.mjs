// 哪些东西进了上下文以后被反复重读：每一步加进去的 token × 之后同一段里还有多少个请求。
// 另外数每个请求带几个工具调用（互不相干的命令有没有同一步发）。
// node scripts/quota/carry.mjs [起始日期，默认 7 天前] [只看路径里含这几个字的项目]
// 近似：一步里有几个工具时，增加的 token 照各自结果的字数摊。明细只印在本机，不要贴到 GitHub。
import fs from 'node:fs';
import path from 'node:path';
import { CLAUDE_DIR, walk, loadRate, family } from './lib.mjs';

const since = process.argv[2] ? Date.parse(process.argv[2]) : Date.now() - 7 * 864e5;
const only = process.argv[3];
const rate = loadRate();
const OTHER = '（不是工具：提示、提醒、通知）';

function keyOf(name, input) {
  if (name === 'Bash' || name === 'PowerShell') {
    const c = String(input?.command || '').replace(/^\s*(cd\s+\S+\s*(&&|;)\s*)+/, '').replace(/^([A-Z_]+=\S+\s+)+/, '');
    const w = c.split(/\s+/);
    let k = w[0];
    if (/^(gh|git|npm|claude|ssh|aws|python|py)$/.test(w[0])) k = w.slice(0, w[0] === 'gh' ? 3 : 2).join(' ');
    if (w[0] === 'node') k = 'node ' + (w[1] || '').split(/[\\/]/).slice(-2).join('/').slice(0, 30);
    return `${name}: ${k.slice(0, 40)}`;
  }
  if (name === 'Read') return input?.limit ? 'Read（带 limit）' : 'Read（整档）';
  if (name === 'Agent' || name === 'Task') return 'Agent（子代理回报）';
  return name;
}

const byTool = new Map(), big = [], perRequest = {};
let readAll = 0, fromTools = 0, fromOutput = 0, waits = 0, total = 0;
const add = (key, q, tok) => { const a = byTool.get(key) || { q: 0, n: 0, tok: 0 }; a.q += q; a.n++; a.tok += tok; byTool.set(key, a); fromTools += q; };

for (const f of walk(path.join(CLAUDE_DIR, 'projects'))) {
  if (f.split(path.sep).includes('subagents') || (only && !f.includes(only))) continue;
  let data;
  try { data = fs.readFileSync(f, 'utf8'); } catch { continue; }
  const reqs = [], byId = new Map(), resultChars = new Map();
  for (const line of data.split('\n')) {
    if (!line) continue;
    let o;
    try { o = JSON.parse(line); } catch { continue; }
    if (o.isSidechain) continue;
    if (o.type === 'assistant' && o.message?.id && o.message.usage) {
      const u = o.message.usage;
      let r = byId.get(o.message.id);
      if (!r) { r = { ts: Date.parse(o.timestamp), tools: [], model: o.message.model || '', out: 0 }; byId.set(o.message.id, r); reqs.push(r); }
      r.ctx = (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0);
      r.out = Math.max(r.out, u.output_tokens || 0);
      for (const b of o.message.content || []) if (b.type === 'tool_use') r.tools.push({ id: b.id, key: keyOf(b.name, b.input), wait: /\bsleep\b|Start-Sleep|gh run watch/.test(b.input?.command || ''), detail: String(b.input?.command || b.input?.file_path || b.input?.description || '').slice(0, 110) });
    } else if (o.type === 'user' && Array.isArray(o.message?.content)) {
      for (const b of o.message.content) if (b.type === 'tool_result') resultChars.set(b.tool_use_id, JSON.stringify(b.content ?? '').length);
    }
  }
  // 一段 = 两次清空或压缩之间（上下文掉 3 万以上算断开）。segEnd[i] 是 i 所在那一段的结尾。
  const segEnd = new Array(reqs.length);
  for (let i = reqs.length - 1, end = reqs.length; i >= 0; i--) { segEnd[i] = end; if (i > 0 && reqs[i].ctx < reqs[i - 1].ctx - 30e3) end = i; }
  for (let i = 0; i < reqs.length; i++) {
    const r = reqs[i];
    if (!(r.ts >= since) || r.model.startsWith('<')) continue;
    const w = rate[family(r.model)] / 1e6;
    total++;
    const n = r.tools.length >= 4 ? '4 个以上' : `${r.tools.length} 个`;
    perRequest[n] = (perRequest[n] || 0) + 1;
    if (r.tools.some(t => t.wait)) waits++;
    readAll += r.ctx * 0.1 * w;
    if (i + 1 >= segEnd[i]) continue;
    const growth = reqs[i + 1].ctx - r.ctx;
    if (growth <= 0) continue;
    // 加进去的每个 token：写缓存一次（×2），之后这一段里每个请求读一次（×0.1）
    const carry = ((segEnd[i] - i - 1) * 0.1 + 2) * w;
    const own = Math.min(r.out, growth), rest = growth - own;
    fromOutput += own * carry;
    const chars = r.tools.map(t => resultChars.get(t.id) || 0), sum = chars.reduce((s, v) => s + v, 0);
    if (!sum) { add(OTHER, rest * carry, rest); continue; }
    r.tools.forEach((t, j) => {
      const tok = rest * chars[j] / sum;
      add(t.key, tok * carry, tok);
      if (tok > 6000) big.push({ q: tok * carry, tok, key: t.key, detail: t.detail, sid: path.basename(f).slice(0, 8) });
    });
  }
}

console.log(`${new Date(since).toISOString().slice(0, 10)} 起 ${total} 个请求（主会话）。每个请求带几个工具调用：${Object.entries(perRequest).sort().map(([k, v]) => `${k} ${v}（${(100 * v / total).toFixed(0)}%）`).join('，')}；带 sleep 或等 CI 的 ${waits} 个`);
console.log(`估的周额度点（倍数：${rate.from}）：全部请求读上下文 ${readAll.toFixed(1)}；其中工具结果带来的 ${fromTools.toFixed(1)}，模型自己的输出留在上下文里的 ${fromOutput.toFixed(1)}`);
console.log('\n   点   次数  平均token | 工具');
for (const [k, a] of [...byTool.entries()].sort((x, y) => y[1].q - x[1].q).slice(0, 24)) console.log(`${a.q.toFixed(2).padStart(5)} ${String(a.n).padStart(6)} ${(a.tok / a.n).toFixed(0).padStart(8)} | ${k}`);
console.log(`\n单次结果超过 6,000 token 的：${big.length} 次，合计 ${big.reduce((s, b) => s + b.q, 0).toFixed(2)} 点。最贵的 14 次：`);
for (const b of big.sort((x, y) => y.q - x.q).slice(0, 14)) console.log(`${b.q.toFixed(3)}  ${(b.tok / 1e3).toFixed(0)}k  ${b.sid} ${b.key} | ${b.detail.replace(/\s+/g, ' ')}`);
