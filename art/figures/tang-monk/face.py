# 静山寺 · 唐式比丘换脸的本机预览（#785）：不开浏览器，照网站着色器（public/scene3d/bhikkhu-face.js）同样的式子用 CPU 画头，正面、斜面、侧面。
#   python face.py <出图.jpg> '{"old":1}' '{"young":1}' …     皱纹直接拿网站的式子跑；aged() 和 AGE 要一起改
import json, os, subprocess, sys, tempfile
import numpy as np
from math import sin, cos
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(HERE, '..', 'bhikkhu')]; ROOT = os.path.join(HERE, '../../..')
from preview import rast, noise, light_map, ss, sheet, Image, OUT
JS = """import fs from 'node:fs'; const [,,root,out,...faces]=process.argv, D=await import(root+'/public/scene3d/bhikkhu-data.js'), F=await import(root+'/public/scene3d/bhikkhu-face.js'), b=fs.readFileSync(new URL(root+'/public/models/bhikkhu-tang-near.bin')), {levels:[g]}=D.readWhole(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)), n=g.position.length/3, at=(i)=>[...g.position.subarray(i*3,i*3+3)], e=.002;
const all=faces.map((f)=>{ f=JSON.parse(f); const V=[],J=[]; for(let i=0;i<n;i++){ const p=at(i), q=F.bend(p,f); V.push(...q); const c=[0,1,2].map((k)=>{ const r=[...p]; r[k]+=e; return F.bend(r,f).map((v,j)=>(v-q[j])/e); }); if(p[1]>1.44&&Math.abs(p[0])<.13) for(let r=0;r<3;r++) for(let k=0;k<3;k++) J.push(c[k][r]); else J.push(1,0,0,0,1,0,0,0,1); } return {V,J}; });
fs.writeFileSync(out,JSON.stringify({X:[...g.position],U:[...g.uv],S:[...g.share],F:[...g.index],all,W:F.WRINKLES,K:F.KIN}));"""
def load(faces):
    d = tempfile.mkdtemp(); f, o = os.path.join(d, 'f.mjs'), os.path.join(d, 'o.json'); open(f, 'w', encoding='utf8').write(JS); subprocess.run(['node', f, 'file:///' + os.path.abspath(ROOT).replace('\\', '/'), o, *faces], check=True); return json.load(open(o, encoding='utf8'))
gauss = lambda t: np.exp(-t * t)
def aged(c, p, f, px, lines, tone=1.):                  # 和 bhikkhu-face.js 的 AGE 一样
    y, old, young = p[:, 1], f.get('old', 0), f.get('young', 0); ax = abs(p[:, 0] + .007); front = ss(.030, .055, p[:, 2]); v3 = lambda a: np.array(a); bump = np.zeros_like(p); c = c.copy(); on = (y > 1.44) & (abs(p[:, 0]) < .14); o0 = c.copy()
    so = f.get('south', 0); tone = 1 + (np.array(tone) * np.ones(3) - 1) * min(1, so * 4); less = 1 - min(1, so * 2)
    if young: c *= 1 + (v3([1.05, .985, .97]) - 1) * (young * front * gauss((ax - .040) / .022) * gauss((y - 1.556) / .020) * 1.6)[:, None]
    if old:
        grain = noise(p * 1150) if px < .0016 else np.full(len(p), .5); wob = noise(np.c_[p[:, 0] * 90, y * 40, 0 * y + 3]) - .5; lum = (c / tone).mean(1); hair = ss(.40, .54, c[:, 2] / np.maximum(c[:, 0], .001) * tone[0] / tone[2] * (1.12 - .12 * less)) * np.maximum(ss(1.60, 1.64, y), ss(.055, .030, p[:, 2])) * ss(1.50, 1.53, y)
        mix = lambda c, t, k: c + (t - c) * k[:, None]; c = mix(c, v3([.34, .325, .30]) * (.55 + .9 * grain)[:, None], hair * .60 * old); brow = ss(.13, .04, lum) * gauss((y - 1.614) / .011) * ss(.068, .056, ax) * front; c = mix(c, v3([.27, .255, .235]), brow * .62 * old * less)
        lip = gauss((y - 1.5235) / .008) * ss(.032, .024, ax); beard = ss(1.556, 1.542, y) * ss(1.476, 1.490, y) * ss(.052, .036, ax) * front * (1 - lip); c = mix(c, v3([.44, .42, .39]) * (.62 + .38 * less), beard * old * (.03 + .26 * ss(.45, .85, grain))); c *= (1 + old * (1 - hair) * (.16 * (noise(p * 48) - .5) + .10 * (noise(p * 150) - .5)))[:, None]
        e = {'ax': ax, 'y': y, 'wob': wob, 'vary': .35 + 1.1 * noise(np.c_[p[:, 0] * 42, y * 160, 0 * y + 1]), 'gauss': gauss, 'ss': ss}; exec('\n'.join(q.replace('float ', '').strip() for q in lines.replace('\n', ';').split(';')), e); dep = old * front * np.clip(1.9 - px / .0012, 0, 1); c *= 1 - (np.minimum(e['wr'], 1) * old * front)[:, None] * v3([.26, .32, .34]); bump = -np.c_[np.where(p[:, 0] < -.007, -e['gx'], e['gx']), e['gy'], 0 * y] * (dep * .62)[:, None]
    return np.where(on[:, None], c, o0), bump * on[:, None]
def run(lines, e): exec('\n'.join(q.replace('float ', '').strip() for q in lines.replace('\n', ';').split(';')), e); return e
def kin(c, p, south, tone, lines, old=0):            # 和 bhikkhu-face.js 的 TINT 一样
    if not south: return c
    y = p[:, 1]; on = (y > 1.44) & (abs(p[:, 0]) < .14); f = south * ss(.030, .055, p[:, 2]); v = lambda *a: np.array(a); x = lambda a: a[:, None]
    e = run(lines, {'ax': abs(p[:, 0] + .007), 'y': y, 'nb': noise(p * 90) - .5, 'nh': noise(p * [900, 420, 200]), 'gauss': gauss, 'ss': ss, 'abs': abs, 'max': np.maximum, 'mix': lambda a, b, t: a + (b - a) * t}); o = c; bare = c / np.maximum(tone, .05); white = ss(.10, .30, bare.mean(1)) * e['ey'] * f
    c = c * (1 - x(f * e['so'] * (1 - e['ey'])) * v(.24, .30, .30)); c = c + (bare * v(.66, .60, .55) - c) * x(white * .85); c = c * (1 - x(f * (.55 * e['cr'] * (1 - e['ey']) + .75 * e['la'])) * v(.85, .95, 1.)); c = c * (1 + (v(.74, .62, .66) - 1) * x(e['li'] * f)); dark = v(.016, .012, .010); dark = dark + (v(.17, .155, .14) - dark) * x(old * (.35 + .65 * e['nh'])); c = c + (dark - c) * x(np.minimum(1, e['br']) * f * (.86 - .22 * old))
    return np.where(on[:, None], c * (1 - x(f * e['bd'] * (.16 + .16 * (noise(p * 420) - .5))) * v(1.1, .95, .8)), o)
def draw(j, k, face, yaw, tone=(1, 1, 1), size=620, half=.150, cy=1.575, pitch=0.):
    A = lambda a, w: np.array(a, float).reshape(-1, w); X, U, S, F, V, J = A(j['X'], 3), A(j['U'], 2), A(j['S'], 2) / 255, A(j['F'], 3).astype(int), A(j['all'][k]['V'], 3), A(j['all'][k]['J'], 9).reshape(-1, 3, 3); F = F[(X[F][:, :, 1].min(1) > 1.30) & (abs(X[F][:, :, 0]).max(1) < .24)]
    tex = [np.asarray(Image.open(os.path.join(OUT, f'bhikkhu-tang-near{n}.webp')).convert('RGB')) / 255. for n in ('', '-folds')]; C = np.stack([np.cross(J[:, :, 1], J[:, :, 2]), np.cross(J[:, :, 2], J[:, :, 0]), np.cross(J[:, :, 0], J[:, :, 1])], 2)
    N = size * 2; s = N / 2 / half; R = np.array([[cos(yaw), 0, -sin(yaw)], [-sin(yaw) * sin(pitch), cos(pitch), -cos(yaw) * sin(pitch)], [sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)]]); q = (V - [-.007, cy, 0]) @ R.T; p = np.stack([N / 2 + q[:, 0] * s, N / 2 - q[:, 1] * s, q[:, 2]], 1); zb = np.full((N, N), -1e9); ob = -np.ones((N, N), int); bar = np.zeros((N, N, 3)); rast(p, F, zb, ob, bar)
    m = ob >= 0; f = F[ob[m]]; w = bar[m][:, :, None]; at = lambda a: (a[f] * w).sum(1); u = at(U); H, W, _ = tex[0].shape; x = np.clip(u[:, 0] * W - .5, 0, W - 1.001); y = np.clip(u[:, 1] * H - .5, 0, H - 1.001); a, b = x.astype(int), y.astype(int); fx, fy = (x - a)[:, None], (y - b)[:, None]; c, n = ((t[b, a] * (1 - fx) + t[b, a + 1] * fx) * (1 - fy) + (t[b + 1, a] * (1 - fx) + t[b + 1, a + 1] * fx) * fy for t in tex)
    skin = np.clip(at(S)[:, :1] * 1.3 - .15, 0, 1); c = c ** 2.2; c = c * (1 + (np.array(tone) - 1) * skin); P = at(X); g, bump = aged(c, P, face, 1 / s * 2, j['W'], tone); g = kin(g, P, face.get('south', 0), np.array(tone), j['K'], face.get('old', 0)); c = c + (g - c) * skin; n = n * 2 - 1 + bump * skin; n = np.einsum('vij,vj->vi', (C[f] * w[..., None]).sum(1), n); n /= np.linalg.norm(n, axis=1, keepdims=True); L = np.array([.42, .62, .66]); L /= np.linalg.norm(L); v = light_map(V, F, L, 1500)(at(V) + n * .004)
    img = np.ones((N, N, 3)) * [.55, .60, .62]; sk, gr = np.array([.42, .52, .68]), np.array([.30, .24, .17]); img[m] = c * (np.clip(n @ L, 0, 1)[:, None] * v[:, None] * np.array([1., .90, .74]) * 2.3 + (sk + (gr - sk) * (.5 - .5 * n[:, 1:2])) * 1.35); x = img * .92; img = np.clip((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0, 1) ** (1 / 2.2); return Image.fromarray((img * 255).astype(np.uint8)).resize((size, size), Image.LANCZOS)
if __name__ == '__main__':
    faces = sys.argv[2:]; j = load(faces); sheet([draw(j, k, json.loads(f), y, json.loads(f).get('tone', (1, 1, 1))) for k, f in enumerate(faces) for y in (0., .7, 1.45)], sys.argv[1], 3)
