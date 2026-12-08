// 第二步（有 Mod 日志才能做）：量每种模型的折算用量耗多少周额度，存成 ~/.claude/quota/fit.json。
// Mod 的 tick 行里有真实的额度百分比（rl=…seven_day=N%），会话忙的时候数字才是新的。
// 找周额度涨了 4 个百分点以上的每一段，对这一段里 Opus、Fable 的折算用量做最小二乘。
// node scripts/quota/fit.mjs
import fs from 'node:fs';
import path from 'node:path';
import { CLAUDE_DIR, DATA_DIR, loadDump, weighted, family, lsq } from './lib.mjs';

const { all } = loadDump();
const stateDir = path.join(CLAUDE_DIR, 'sched', 'state');
const samples = [];
for (const job of fs.existsSync(stateDir) ? fs.readdirSync(stateDir) : []) {
  const f = path.join(stateDir, job, 'mod.log');
  if (!fs.existsSync(f)) continue;
  for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
    const m = line.match(/^(\S+Z) \[\w+\] tick \d+ status=busy .*?seven_day=(\d+)%/);
    if (m) samples.push({ ts: Date.parse(m[1]), sd: +m[2] });
  }
}
samples.sort((a, b) => a.ts - b.ts);

// 周额度的台阶：第一次见到更大的数；掉了 30 点以上是每周重置
let cur = -1;
const steps = [];
for (const s of samples) {
  if (s.sd < cur - 30) { steps.push({ ...s, reset: true }); cur = s.sd; } else if (s.sd > cur) { steps.push(s); cur = s.sd; }
}
const iso = t => new Date(t).toISOString().slice(5, 16);
console.log(`忙的时候的 tick ${samples.length} 行。周额度：` + steps.filter((_, i) => i % 4 === 0).map(s => `${iso(s.ts)}=${s.sd}%${s.reset ? '（重置）' : ''}`).join('  '));

const segs = [];
let a = steps[0];
for (const b of steps.slice(1)) {
  if (b.reset) { a = b; continue; }
  if (b.sd - a.sd < 4) continue;
  const u = { opus: 0, fable: 0, haiku: 0, sonnet: 0 };
  for (const r of all) if (r.ts > a.ts && r.ts <= b.ts) u[family(r.model)] += weighted(r) / 1e6;
  segs.push({ from: a.ts, to: b.ts, d: b.sd - a.sd, ...u });
  a = b;
}
console.log('\n起           止           涨的点  opus折算M  fable折算M');
for (const s of segs) console.log(iso(s.from), ' ', iso(s.to), String(s.d).padStart(6), s.opus.toFixed(2).padStart(10), s.fable.toFixed(2).padStart(10));
if (segs.length < 4) { console.error(`\n只有 ${segs.length} 段，太少，不拟合（dump.mjs 的起始日期要早于这些 Mod 日志）`); process.exit(1); }

const y = segs.map(s => s.d);
const [opus, fable] = lsq(segs.map(s => [s.opus, s.fable]), y);
const mean = y.reduce((s, v) => s + v, 0) / y.length;
let sse = 0, sst = 0;
segs.forEach((s, i) => { sse += (y[i] - opus * s.opus - fable * s.fable) ** 2; sst += (y[i] - mean) ** 2; });
const r2 = +(1 - sse / sst).toFixed(3);
console.log(`\n每 1 M 折算 token 耗周额度：opus ${opus.toFixed(3)} 点，fable ${fable.toFixed(3)} 点（fable 是 opus 的 ${(fable / opus).toFixed(2)} 倍）；${segs.length} 段，R² ${r2}`);
if (!(opus > 0 && fable > 0)) { console.error('拟合出负数，数据不够，不存'); process.exit(1); }
fs.writeFileSync(path.join(DATA_DIR, 'fit.json'), JSON.stringify({ opus: +opus.toFixed(4), fable: +fable.toFixed(4), r2, segments: segs.length, at: new Date().toISOString().slice(0, 10) }));
