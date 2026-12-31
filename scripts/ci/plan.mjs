// 读清单，排成 GitHub 的 matrix（一处一台机器）
import fs from 'node:fs';
const list = JSON.parse(fs.readFileSync(new URL('./list.json', import.meta.url), 'utf8')), ok = (v, re, what) => { if (v !== undefined && !re.test(v)) throw new Error(`${what} 不对：${v}`); return v; };
const shots = (list.shots || []).map((s) => { const { ref, ...job } = { gl: list.gl, ref: list.ref, ...s }; ok(job.map, /^[a-z]+$/, 'map'); job.name = ok(job.name || job.map, /^[\w-]+$/, 'name'); return { name: job.name, ref: ok(ref || process.env.GITHUB_SHA, /^[\w./-]+$/, 'ref'), gl: ok(job.gl || 'swiftshader', /^(swiftshader|llvmpipe|lavapipe)$/, 'gl'), job: JSON.stringify(job) }; });
if (new Set(shots.map((s) => s.name)).size < shots.length) throw new Error('清单里有两条同名，加 name 分开');
fs.appendFileSync(process.env.GITHUB_OUTPUT || '/dev/stdout', `shots=${JSON.stringify(shots)}\n`);
