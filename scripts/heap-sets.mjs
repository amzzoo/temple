// 用法：node scripts/heap-sets.mjs <x.heapsnapshot>（#72 第二十次）
// heap snapshot：每个 Set（含它的内部表）往上找持有链（经过 Map 的内部表、找到有名字的属性为止），按链合计（不印字串内容，只印属性名）
import fs from 'node:fs';
const s = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const m = s.snapshot.meta, nf = m.node_fields.length, ef = m.edge_fields.length, T = m.node_types[0], ET = m.edge_types[0];
const iT = m.node_fields.indexOf('type'), iN = m.node_fields.indexOf('name'), iS = m.node_fields.indexOf('self_size'), iE = m.node_fields.indexOf('edge_count');
const eT = m.edge_fields.indexOf('type'), eN = m.edge_fields.indexOf('name_or_index'), eTo = m.edge_fields.indexOf('to_node');
const N = s.nodes.length / nf, owner = new Int32Array(N).fill(-1), oedge = new Int32Array(N).fill(-1), first = new Int32Array(N);
for (let i = 0, e = 0; i < N; i++) {
  first[i] = e; const c = s.nodes[i * nf + iE];
  for (let k = 0; k < c; k++, e += ef) { const to = s.edges[e + eTo] / nf, t = ET[s.edges[e + eT]]; if (t !== 'weak' && owner[to] === -1) { owner[to] = i; oedge[to] = e; } }
}
const nm = (i) => `${T[s.nodes[i * nf + iT]]}:${String(s.strings[s.nodes[i * nf + iN]]).slice(0, 30)}`;
const en = (e) => { const t = ET[s.edges[e + eT]], v = s.edges[e + eN]; return t === 'element' || t === 'hidden' ? `[${t}]` : `.${String(s.strings[v]).slice(0, 30)}`.replace(/^\.\d+$/, '.#'); };
const by = new Map(), cnt = new Map();
for (let i = 0; i < N; i++) {
  if (nm(i) !== 'object:Set') continue;
  let size = s.nodes[i * nf + iS];
  const c = s.nodes[i * nf + iE];
  for (let k = 0, e = first[i]; k < c; k++, e += ef) { const to = s.edges[e + eTo] / nf; if (T[s.nodes[to * nf + iT]] === 'array' && owner[to] === i) size += s.nodes[to * nf + iS]; }
  const chain = []; let x = i;
  for (let d = 0; d < 10 && owner[x] >= 0; d++) { chain.push(en(oedge[x])); x = owner[x]; const n = nm(x); if (!n.startsWith('array:')) { chain.push(n); if (!/^object:(Map|Set|Array)$/.test(n)) break; } }
  const k = chain.reverse().join(' ');
  by.set(k, (by.get(k) || 0) + size); cnt.set(k, (cnt.get(k) || 0) + 1);
}
for (const [k, v] of [...by].sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(`${(v / 1048576).toFixed(2).padStart(7)} MB  ${String(cnt.get(k)).padStart(6)} 个 Set  ${k}`);
