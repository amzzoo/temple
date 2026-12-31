// 读清单 list.json，排成 GitHub 的 matrix：拍图一处一台机器；短片一个镜头切成几段，一段一台；looks 是短片的走位小图
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { execFileSync } from 'node:child_process';
const root = path.resolve(import.meta.dirname, '../..'), list = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'list.json'), 'utf8')), ok = (v, re, what) => { if (!re.test(v)) throw new Error(`${what} 不对：${v}`); return v; };
// 分支名在这里就换成提交号：拍到一半分支更新了，后开的机器也还是拍同一版
const pins = new Map(), pin = (ref) => { if (/^[0-9a-f]{7,40}$/.test(ref)) return ref; if (!pins.has(ref)) { let sha; try { sha = execFileSync('git', ['ls-remote', 'origin', `refs/heads/${ref}`], { cwd: root }).toString().slice(0, 40); } catch { console.log('查不到提交号，照分支名拍：' + ref); return ref; } /* 仓库改回私有以后这里没有钥匙 */ if (!sha) throw new Error('GitHub 上没有这个分支：' + ref); pins.set(ref, sha); console.log(ref, '=', sha); } return pins.get(ref); };
const common = (s, soft = 'lavapipe') => ({ ref: pin(ok(s.ref || list.ref || process.env.GITHUB_SHA, /^\w[\w./-]*$/, 'ref')), gl: ok(s.gl || list.gl || soft, /^(swiftshader|llvmpipe|lavapipe)$/, 'gl') });
const shots = (list.shots || []).map((s) => { const { ref, gl } = common(s, 'swiftshader'), name = ok(s.name || ok(s.map, /^[a-z]+$/, 'map'), /^[\w-]+$/, 'name'), { ref: _, ...job } = s; return { name, ref, gl, job: JSON.stringify({ ...job, name, gl }) }; });
const parts = [], films = [], looks = (list.looks || []).map((f) => ({ name: ok(f.scene, /^[a-z]+$/, 'scene'), ...common(f) }));
for (const f of list.films || []) {
  const { ref, gl } = common(f, 'swiftshader'), file = ok(f.film, /^scripts\/(ci\/films|video\/scenes)\/[\w-]+\.mjs$/, 'film'), film = (await import(pathToFileURL(path.join(root, file)))).default, name = ok(f.name || path.basename(file, '.mjs'), /^[\w-]+$/, 'name'), chunk = f.chunk || 30;
  film.shots.forEach((s, shot) => { const n = Math.round(s.secs * 30), k = Math.ceil(n / chunk); for (let i = 0; i < k; i++) { const from = Math.round(n * i / k), to = Math.round(n * (i + 1) / k); parts.push({ name: `${name}-${String(shot).padStart(2, '0')}-${String(from).padStart(4, '0')}`, ref, gl, job: JSON.stringify({ film: file, shot, from, to, gl, scale: f.scale }) }); } });
  films.push({ name, film: file });
}
for (const l of [shots, parts, films, looks]) if (new Set(l.map((s) => s.name)).size < l.length) throw new Error('清单里有两条同名，加 name 分开');
if (parts.length > 256) throw new Error('段数超过 256，chunk 加大');
const out = Object.entries({ shots, parts, films, looks }).map(([k, v]) => `${k}=${JSON.stringify(v)}\n`).join(''); if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, out); else console.log(out);
