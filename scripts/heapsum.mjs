// 摘要（#72 第二十次）：
//   node heapsum.mjs prof <x.heapprofile> [top]      取样 heap profile（含被 GC 收掉的 = 分配量）：按函数（自身）、按函数含呼叫、按文件
//   node heapsum.mjs snap <x.heapsnapshot> [top]     完整 heap snapshot：按类型 / 建构函数的自身大小和个数（实际保留的物件）
// 只印函数名、文件和数字，不印字串内容（snapshot 里有访客 token）。
import fs from 'node:fs';
const [, , mode, file, topArg = '25'] = process.argv;
const top = +topArg;
const short = (u) => (u || '').replace(/^file:\/\/.*?\/(w3lt\/[^/]+|projects\/temple)\//, '').replace(/^node:/, 'node:');
const MB = (x) => (x / 1048576).toFixed(2).padStart(8) + ' MB';
const show = (title, m, total, n = top) => {
  console.log(`\n${title}`);
  for (const [k, v] of [...m].sort((a, b) => b[1] - a[1]).slice(0, n)) console.log(`${(100 * v / total).toFixed(1).padStart(5)}% ${MB(v)}  ${k}`);
};
if (mode === 'prof') {
  const p = JSON.parse(fs.readFileSync(file, 'utf8'));
  const self = new Map(), incl = new Map(), files = new Map();
  let total = 0;
  const walk = (n, stack) => {
    const cf = n.callFrame, k = `${cf.functionName || '(anonymous)'}  ${short(cf.url)}${cf.url ? ':' + (cf.lineNumber + 1) : ''}`;
    const s = n.selfSize;
    total += s;
    self.set(k, (self.get(k) || 0) + s);
    const st = [...stack, [k, short(cf.url) || cf.functionName]];
    if (s) {
      const seen = new Set(), seenF = new Set();
      for (const [kk, f] of st) {
        if (!seen.has(kk)) { seen.add(kk); incl.set(kk, (incl.get(kk) || 0) + s); }
        if (!seenF.has(f)) { seenF.add(f); files.set(f, (files.get(f) || 0) + s); }
      }
    }
    for (const c of n.children || []) walk(c, st);
  };
  walk(p.head, []);
  console.log(`${file}\n取样到的分配共 ${MB(total)}（取样估计，含已被 GC 收掉的）`);
  show('自身（在这个函数里分配）', self, total);
  show('含呼叫（只列专案的文件和 ws）', new Map([...incl].filter(([k]) => /server\/|shared\/|node_modules\/ws/.test(k))), total);
  show('按文件（含呼叫）', new Map([...files].filter(([k]) => /\//.test(k))), total, 15);
} else if (mode === 'snap') {
  const s = JSON.parse(fs.readFileSync(file, 'utf8'));
  const f = s.snapshot.meta.node_fields, nf = f.length, types = s.snapshot.meta.node_types[0];
  const iT = f.indexOf('type'), iN = f.indexOf('name'), iS = f.indexOf('self_size');
  const by = new Map(), cnt = new Map(), byT = new Map();
  let total = 0;
  for (let i = 0; i < s.nodes.length; i += nf) {
    const t = types[s.nodes[i + iT]], sz = s.nodes[i + iS];
    // 字串、数字、阵列按类型合并；物件、闭包按建构函数名（字串内容不印）
    const name = (t === 'object' || t === 'closure' || t === 'native') ? `${t}:${String(s.strings[s.nodes[i + iN]]).slice(0, 60)}` : t;
    total += sz;
    by.set(name, (by.get(name) || 0) + sz); cnt.set(name, (cnt.get(name) || 0) + 1);
    byT.set(t, (byT.get(t) || 0) + sz);
  }
  console.log(`${file}\n物件 ${(s.nodes.length / nf).toLocaleString()} 个，自身大小合计 ${MB(total)}`);
  show('按类型', byT, total, 20);
  console.log(`\n按建构函数 / 类型（前 ${top}；括号是个数）`);
  for (const [k, v] of [...by].sort((a, b) => b[1] - a[1]).slice(0, top)) console.log(`${(100 * v / total).toFixed(1).padStart(5)}% ${MB(v)}  ${k}  (${cnt.get(k).toLocaleString()})`);
}
