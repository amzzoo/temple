// 静山寺 · 九色鹿打包：node scripts/deerking/pack-deer.mjs <工作文件夹> → public/models/deerking-deer.bin（中、远、柔光的壳三档，近的在 deer-near；手机不载近的，见 deerking-deer-lite.bin）
import fs from 'node:fs';
import path from 'node:path';
import { FIX, LODS } from './build.mjs';
import { pack } from './pack.mjs';
import { POSES, TREE } from './deer.mjs';
import { LOOKUP, UP, pose, rise, stroll, wade } from './clips.mjs';
const src = JSON.parse(fs.readFileSync(path.join(process.argv[2], 'deer.json'))), out = (n) => new URL(`../../public/models/${n}`, import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
const r = (a, k = 1e4) => a.map((v) => Math.round(v * k) / k), slim = (p) => ({ t: r(p.t), q: r(p.q) }), clip = (list) => { const keys = Object.keys(list[0].fix), n = list[0].q.length, q = list.map((f, i) => f.q.slice()); for (let i = 1; i < q.length; i++) for (let k = 0; k < n; k += 4) if (q[i][k] * q[i - 1][k] + q[i][k + 1] * q[i - 1][k + 1] + q[i][k + 2] * q[i - 1][k + 2] + q[i][k + 3] * q[i - 1][k + 3] < 0) for (let e = 0; e < 4; e++) q[i][k + e] *= -1; return { n: list.length, t: list.flatMap((f) => r(f.t)), q: q.flatMap((f) => r(f, 1e3)), fix: Object.fromEntries(keys.map((k) => [k, r(list.map((f) => f.fix[k]), 1e3)])), ...(list[0].m ? { m: list.flatMap((f) => r(f.m)) } : {}) }; };
const poses = Object.fromEntries(Object.entries({ ...POSES, look: LOOKUP, up: UP }).map(([k, p]) => [k, slim(pose(p))])), clips = { rise: clip(rise()), wade: clip(wade()), stroll: clip(stroll()) };
const bones = TREE.map(([n, up]) => [n, up ? TREE.findIndex((b) => b[0] === up) : -1, ...r(src.J[n], 1e5)]), parts = (lod) => Object.entries(src.lods[lod]).filter(([, m]) => m.ix.length).map(([kind, m]) => ({ ...m, kind, c: [1, 1, 1] }));
pack(out('deerking-deer.bin'), { bones, fix: FIX, extra: { poses, clips } }, [...LODS.slice(1), 'halo'].map(parts)); pack(out('deerking-deer-near.bin'), { bones, fix: FIX }, [parts('near')]); // 近的另外一档，电脑才载
