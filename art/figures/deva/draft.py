# 静山寺 · 天人白模的本机预览（#785）：素色，CPU 画，不开浏览器。衣、髻是占位的形状，只看比例；身体穿着占位的衣画
#   python art/figures/deva/draft.py <白模数据的文件夹> <出图.png>
import sys, os
import deva  # 先设好路径和线数

import numpy as np
from math import sin, cos
from PIL import Image
from preview import rast, light_map
from person import normals
from rig import smooth
def tri(F): return np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
def grid(P):                                                        # 一圈一圈的点（圈数, 每圈点数, 3）→ 面
    n, m, _ = P.shape; i, j = np.mgrid[0:n - 1, 0:m]; k = (j + 1) % m; return P.reshape(-1, 3), np.stack([i * m + j, i * m + k, (i + 1) * m + k, (i + 1) * m + j], -1).reshape(-1, 4)
RING = np.linspace(0, 2 * np.pi, 160, endpoint=False); DIR = np.c_[np.cos(RING), np.sin(RING)]
def wide(p): return (p @ DIR.T).max(0)                              # 每个方向上最远到哪里：布绷在凸出的地方，凹处不贴
def ringed(ys, R, c):                                               # 一圈圈 → 点
    return np.stack([np.c_[c[0] + DIR[:, 0] * r, np.full(len(r), y), c[1] + DIR[:, 1] * r] for y, r in zip(ys, R)])
def blur(R, n):
    for _ in range(n): R = R * .5 + (np.pad(R, ((1, 1), (0, 0)), 'edge')[:-2] + np.pad(R, ((1, 1), (0, 0)), 'edge')[2:]) * .25
    return R
def skirt(V, arm):                                                  # 裙：腰到脚背，往下只放不收，褶越往下越开
    ys = np.linspace(1.10, .050, 80); body = V[arm < .3]; R = []
    for y in ys: q = body[(abs(body[:, 1] - max(y, .20)) < .02)][:, [0, 2]]; r = wide(q) + .012; R.append(r if not R else np.maximum(R[-1] * 1.0012, r))
    R = blur(np.array(R), 14); k = smooth(1.02, .15, ys)[:, None]; R = R + k * (.007 * np.cos(RING * 17 + .6 * np.sin(RING * 3)) + .004 * np.cos(RING * 29 + 1)); return grid(ringed(ys, R, (0, 0)))
def tunic(o):                                                       # 上衣连袖：颈根到腰、到肘上，肩和胸都盖住，松的
    from rig import B
    V, F, arm = o['V'], o['F'], o['arm']; P = deva.monk.even(V, F, np.ones(len(V)), 60); P = P + normals(P, F) * .013; q = V[(arm < .5) & (V[:, 1] > 1.0) & (V[:, 1] < 1.40)]; ys = np.linspace(1.04, 1.40, 40); R = []
    for y in ys[::-1]: r = wide(q[abs(q[:, 1] - y) < .012][:, [0, 2]] + [0, .02]) + .016; R.append(r if not R or y < 1.17 else np.maximum(r, R[-1] - .0006))
    R = blur(np.array(R[::-1]), 10); y = np.clip((P[:, 1] - ys[0]) / (ys[-1] - ys[0]), 0, 1) * 39; X = P[:, [0, 2]] + [0, .02]; r = np.linalg.norm(X, axis=1) + 1e-9; t = (np.arctan2(X[:, 1], X[:, 0]) / (2 * np.pi) % 1) * 160; i, j = np.minimum(y.astype(int), 38), t.astype(int) % 160; fy, ft = y - i, t - t.astype(int); k = (j + 1) % 160
    H = (R[i, j] * (1 - ft) + R[i, k] * ft) * (1 - fy) + (R[i + 1, j] * (1 - ft) + R[i + 1, k] * ft) * fy; w = smooth(1.40, 1.32, P[:, 1]) * smooth(.45, .1, arm); g = 1 + w * (np.maximum(H / r, 1) - 1); P[:, 0] *= g; P[:, 2] = (P[:, 2] + .02) * g - .02
    A, E = o['J'][B['armL']], o['J'][B['foreL']]; u = E - A; L = np.linalg.norm(u); u /= L; f = np.full(len(V), 1.)
    for m in (1, -1): D = V * [m, 1, 1] - A; z = D @ u; on = (arm > .5) & (V[:, 0] * m > 0); f = np.where(on, L * .86 - z, f); d = D - z[:, None] * u; P += on[:, None] * d * [m, 1, 1] * (.30 * smooth(.04, L * .86, z))[:, None]
    P = deva.monk.even(P, F, np.ones(len(P)), 12); neck = np.hypot(V[:, 0], (V[:, 2] + .012) * .95) - .108 * smooth(1.360, 1.415, V[:, 1]) + .002; f = np.minimum(f, np.where(V[:, 1] > 1.34, neck, 1)); f = np.minimum(f, np.where(arm < .5, V[:, 1] - 1.09, 1)); f = np.where((V[:, 1] > 1.50) | (V[:, 1] > 1.455) & (V[:, 2] > .02) | (o['hand'] > .3), -1, f); o['worn'] = f; return clip(P, tri(F), f)
def clip(P, F, f):                                                  # 只留 f > 0 的一半，边切齐
    P = list(P); f = list(f); out = []; seen = {}
    def mid(a, b):
        k = (min(a, b), max(a, b))
        if k not in seen: t = f[a] / (f[a] - f[b]); seen[k] = len(P); P.append(P[a] + (P[b] - P[a]) * t); f.append(0.)
        return seen[k]
    for q in F:
        s = [f[i] > 0 for i in q]
        if all(s): out.append(list(q)); continue
        if not any(s): continue
        r = []
        for i in range(3):
            a, b = q[i], q[(i + 1) % 3]
            if s[i]: r.append(a)
            if s[i] != s[(i + 1) % 3]: r.append(mid(a, b))
        out += [[r[0], r[i], r[i + 1]] for i in range(1, len(r) - 1)]
    return np.array(P), np.array(out)
def hair(o, who):                                                   # 髻：发际以内一层，边上薄；顶上束起一个（占位）
    V, F, N = o['V'], tri(o['F']), o['N']; y = V[:, 1] - deva.CHIN; z = V[:, 2]; ax = abs(V[:, 0]); peak = .172 if who == 'man' else .166
    line = np.interp(z, [-.09, -.045, -.022, -.010, .030, .060, .085, .115], [.020, .040, .078, .128, .118, .142, peak - .006, peak]); f = y - line - .0015 * np.cos(ax * 260); f = np.where((V[:, 1] < 1.47) | (ax > .086), -1, f); P = V + N * (.0010 + .0150 * smooth(0, .035, f) * smooth(.0, .02, y))[:, None]
    m = (y[F] > -.03).all(1) & (o['arm'][F] < .5).all(1); P, K = clip(P, F[m], f); a = np.linspace(.02, np.pi - .02, 28); w = np.sin(a) ** .75; r, h, c = ((.036, .046, (0, .262, -.012)) if who == 'man' else (.043, .042, (0, .246, -.050))); R = r * w[:, None] * (1 + .035 * np.cos(RING * 7 + a[:, None] * 5)); q, g = grid(ringed(deva.CHIN + c[1] + h * np.cos(a), R, (0, c[2])))
    b = np.linspace(0, 2 * np.pi, 20, endpoint=False); T = np.stack([np.c_[(r * .62 + .006 * np.cos(b)) * np.cos(t), deva.CHIN + c[1] - h * .84 + .006 * np.sin(b), c[2] + (r * .62 + .006 * np.cos(b)) * np.sin(t)] for t in RING]); T = np.concatenate([T, T[:1]]); t, tf = grid(T); return [(P, K, (.11, .10, .11)), (q, tri(g), (.11, .10, .11)), (t, tri(tf), (.60, .50, .28))]
def smoothN(P, T):
    n = np.zeros_like(P); f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); [np.add.at(n, T[:, k], f) for k in range(3)]; return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
def figure(o, who):
    shirt = tunic(o)
    V, F = o['V'], tri(o['F']); y = V[:, 1]; f = np.where(o['arm'] > .5, 1.20 - y, np.where(y > .5, y - 1.385, .12 - y)); P, T = clip(V, F, np.minimum(f, np.where(y > .5, .022 - o['worn'], 1))); sk = np.tile((.56, .46, .385), (len(P), 1)); e = np.r_[o['eye'], np.zeros(len(P) - len(V))]; ix, iy = o['iris']; ax = abs(P[:, 0]); g = np.hypot(ax - ix, P[:, 1] - iy); eye = np.where((g < .0058)[:, None], (.09, .06, .05), (.74, .73, .71)); n0 = np.r_[o['N'], np.zeros((len(P) - len(V), 3))]
    s = ax - ix; by = iy + .0200 + .07 * s + (.0032 if who == 'woman' else .0016) * (1 - ((s - .006) / .018) ** 2); brow = smooth(.0034 if who == 'woman' else .0044, .0012, abs(P[:, 1] - by)) * smooth(.024, .014, abs(s - .002)) * (P[:, 2] > .05); sk = sk * (1 - .72 * brow[:, None]); my = deva.CHIN + .0375; lip = (P[:, 2] > .07) * smooth(.0085, .0060, abs(P[:, 1] - my) + 8 * ax ** 2) * smooth(.026, .021, ax); sk = sk * (1 - lip[:, None] * np.array([.10, .28, .24])); sk = np.where(e[:, None] > .5, eye, sk); parts = [(P, T, sk)]
    band = np.linspace(0, 1, 9)
    q = skirt(V, o['arm']); parts.append((q[0], tri(q[1]), np.tile((.47, .51, .55), (len(q[0]), 1)))); q = shirt; parts.append((*q, np.tile((.60, .59, .55), (len(q[0]), 1))))
    b = V[(o['arm'] < .3) & (abs(y - 1.09) < .03)][:, [0, 2]]; r = wide(b) + .020; q, g = grid(ringed(1.125 - .065 * band, [r + .004 * np.sin(np.pi * t) for t in band], (0, 0))); parts.append((q, tri(g), np.tile((.58, .49, .30), (len(q), 1)))); parts += [(p, f, np.tile(c, (len(p), 1))) for p, f, c in hair(o, who)]
    X, N, C, Fs, n = [], [], [], [], 0
    for p, f, c in parts: X.append(p); N.append(smoothN(p, f)); C.append(c); Fs.append(f + n); n += len(p)
    return {'P': np.concatenate(X), 'N': np.concatenate(N), 'C': np.concatenate(C).astype(float), 'F': np.concatenate(Fs)}
def draw(g, yaw, pitch, cx, cy, half, W, H, k=2):
    W *= k; H *= k; R = np.array([[cos(yaw), 0, -sin(yaw)], [-sin(yaw) * sin(pitch), cos(pitch), -cos(yaw) * sin(pitch)], [sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)]]); s = H / 2 / half; P, F = g['P'], g['F']; q = (P - [cx, cy, 0]) @ R.T; p = np.stack([W / 2 + q[:, 0] * s, H / 2 - q[:, 1] * s, q[:, 2]], 1)
    zb = np.full((H, W), -1e9); ob = -np.ones((H, W), int); bar = np.zeros((H, W, 3)); rast(p, F, zb, ob, bar); L = R.T @ np.array([-.45, .62, .64]); L /= np.linalg.norm(L); sh = light_map(P, F, L); img = np.ones((H, W, 3)) * np.array([.60, .63, .65]); m = ob >= 0; f = F[ob[m]]; w = bar[m][:, :, None]; X, n, c = ((g[a][f] * w).sum(1) for a in 'PNC'); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; n = np.where((n @ R[2] < 0)[:, None], -n, n)
    d = np.clip((n @ L + .15) / 1.15, 0, 1)[:, None] * sh(X + n * .004)[:, None]; img[m] = c * (d * 1.55 * np.array([1, .97, .92]) + (.42 + .22 * n[:, 1:2]) * np.array([.92, .97, 1.05])); x = img * .8; img = np.clip((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0, 1) ** (1 / 2.2); return Image.fromarray((img * 255).astype(np.uint8)).resize((W // k, H // k), Image.LANCZOS)
def main(folder, out):
    who = deva.build(folder); rows = []
    for k, o in who.items():
        e = o['eye'] > .5; E = o['V'][e & (o['V'][:, 0] > 0)]; o['iris'] = [E[:, 0].mean() + .0008, E[:, 1].mean()]; g = figure(o, k); full = [draw(g, a, 0, 0, .93, .98, 420, 840) for a in (0, np.pi / 2, np.pi)]; face = [draw(g, a, .02, 0, 1.625, .19, 560, 560) for a in (0, .65, np.pi / 2)]
        for t, ims in (('全身', full), ('脸', face)): w = sum(i.width for i in ims); S = Image.new('RGB', (w, ims[0].height)); x = 0; [S.paste(i, (sum(j.width for j in ims[:n]), 0)) for n, i in enumerate(ims)]; f = f'{out[:-4]}-{k}-{"full" if t == "全身" else "face"}.png'; S.save(f); print(f, flush=True)
if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8'); main(*sys.argv[1:3])
