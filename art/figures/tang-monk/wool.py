# 静山寺 · 厚毛料的披单（#785，桑耶）：披在唐式比丘那身衣外面，从右腋下斜过前胸，搭上左肩，垂到背后。形制是【设计】，八世纪吐蕃僧衣的样子没有查到
#   python wool.py <工作文件夹> <blender>     摆姿势（pose.mjs）→ 布料模拟（../bhikkhu/cloth.py）→ 减面、遮蔽 → public/models/bhikkhu-wool{,-near}.bin、.webp。约三分钟，两条线
import os, subprocess, sys, json, time
HERE = os.path.dirname(os.path.abspath(__file__)); ART = os.path.join(HERE, '..', 'bhikkhu'); sys.path[:0] = [ART]
import two  # noqa: 先限线数
import numpy as np
from PIL import Image
from scipy.interpolate import PchipInterpolator, CubicSpline
from scipy.spatial import cKDTree
import cloth, squeeze as code
from sheet import Outline, resample, smooth
from dress import outside, pusher, skirt_weights, diffuse
from pack import grid_mesh, bil, edges, span
from rig import B, BONES
OUT = os.path.join(HERE, '../../../public/models'); UNIT, UV, TEX, HIGH = 8000, 4000, 1024, 640; N, ROWS = 330, 104; AIM = (5200, 1150, 230)
def body(work):
    f = os.path.join(work, 'pose.json'); subprocess.run(['node', os.path.join(HERE, 'pose.mjs'), f], check=True); j = json.load(open(f)); assert j['bones'] == BONES; V = np.array(j['V']).reshape(-1, 3); F = np.array(j['F']).reshape(-1, 3); b = np.array(j['bone']).reshape(-1, 4); w = np.array(j['weight']).reshape(-1, 4) / 63; W = np.zeros((len(V), len(BONES))); [np.add.at(W, (np.arange(len(V)), b[:, k]), w[:, k]) for k in range(4)]
    n = np.zeros_like(V); c = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); u, i = np.unique(np.round(V, 4), axis=0, return_inverse=True); i = i.ravel(); s = np.zeros_like(u); [np.add.at(s, i[F[:, k]], c) for k in range(3)]; n = s[i]; n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    return V, F, n, W, np.array(j['M']).reshape(-1, 3, 4)
def dense(V, F, N):                         # 面上多取点：距离格 6 毫米，原来的点太稀
    out = [(V, N)]
    for a, b in ((1/3, 1/3), (.6, .2), (.2, .6), (.2, .2)): w = np.array([1 - a - b, a, b])[None, :, None]; n = (N[F] * w).sum(1); out.append(((V[F] * w).sum(1), n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9)))
    return np.concatenate([o[0] for o in out]), np.concatenate([o[1] for o in out])
SHOULDER = [  # 左胸 → 左肩 → 背后：一行是布的一道横线，从颈边到布的下边
    [(.045, 1.430, .080), (.062, 1.33, .125), (.078, 1.20, .150), (.086, 1.060, .160), (.09, .985, .165)],
    [(.062, 1.462, .050), (.105, 1.415, .085), (.130, 1.33, .118), (.142, 1.25, .135)],
    [(.072, 1.480, .016), (.130, 1.445, .045), (.195, 1.385, .070), (.228, 1.29, .095), (.235, 1.20, .125)],
    [(.077, 1.492, -.020), (.140, 1.462, -.012), (.225, 1.395, 0), (.268, 1.29, .010), (.270, 1.16, .040), (.262, 1.04, .060)],
    [(.072, 1.497, -.056), (.130, 1.460, -.078), (.210, 1.390, -.092), (.255, 1.285, -.095), (.262, 1.12, -.075), (.258, .96, -.055), (.255, .86, -.045)],
    [(.048, 1.492, -.098), (.100, 1.450, -.142), (.165, 1.370, -.180), (.205, 1.245, -.200), (.212, 1.05, -.200), (.212, .80, -.196)],
    [(.012, 1.470, -.128), (.040, 1.410, -.172), (.085, 1.310, -.205), (.110, 1.160, -.218), (.115, .95, -.224), (.115, .70, -.228)]]
def sheet(V, W):
    arm = lambda s: W[:, [B[k + s] for k in ('arm', 'fore', 'wrist', 'hand', 'fing', 'tip', 'thumb')]].sum(1) > .5; T = Outline(V, ~arm('L') & ~arm('R'), np.linspace(.55, 1.46, 20)); keys = []
    for a, top, hem in ((218, 1.400, .70), (195, 1.395, .66), (170, 1.340, .63), (145, 1.275, .61), (118, 1.225, .60), (92, 1.195, .60), (66, 1.205, .62), (42, 1.250, .67), (20, 1.315, .745), (-2, 1.375, .85)):
        q = np.radians(a); y = np.linspace(top, hem, 40); r = T(np.full(40, q), y) + .014; r = np.maximum(r, np.maximum.accumulate(r) - .012); keys.append(np.stack([-np.sin(q) * r, y, np.cos(q) * r], 1))
    keys = np.stack([resample(np.array(k), ROWS) for k in keys + SHOULDER]); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(keys, axis=0), axis=2).mean(1))]; t = np.linspace(0, d[-1], N); S = PchipInterpolator(d, keys, axis=0)(t); print('布长', d[-1].round(2), '宽', np.linalg.norm(np.diff(S, axis=1), axis=2).sum(1)[[0, 80, 160, 220, 260, N - 1]].round(2)); return S, t / d[-1], d / d[-1]
def folds(S, u, k):                         # 褶顺着布走：从右腰斜着收到左肩，越近肩越密越深
    n = outside(S); v = np.linspace(0, 1, ROWS)[None]; rng = np.random.default_rng(4); up = lambda *p: np.interp(u, [k[0], k[5], k[7], k[9], k[11], k[13], 1], p)[:, None]; drift = CubicSpline(np.linspace(0, 1, 9), rng.uniform(-.5, .5, 9))(u)[:, None]; bend = CubicSpline(np.linspace(0, 1, 7), rng.uniform(-.35, .35, 7))(v); wave = 8.2 * (v + .06 * np.sin(5 * v + 1)) + drift + bend * 1.2
    amp = up(.003, .006, .012, .017, .017, .016, .012) * smooth(.0, .10, v) * (.55 + .45 * np.sin(2 * np.pi * (v * 2.3 + .2 + .3 * u[:, None])) ** 2); return S + n * (amp * (1 + np.sin(2 * np.pi * wave)))[:, :, None]
def calm(S, times=7):                       # 毛料厚：细碎的皱抹平，只留大的褶
    for _ in range(times):
        q = np.concatenate([S[:1], S, S[-1:]]); q = np.concatenate([q[:, :1], q, q[:, -1:]], 1); m = (q[:-2, 1:-1] + q[2:, 1:-1] + q[1:-1, :-2] + q[1:-1, 2:]) / 4; S = S + (m - S) * .5
    return S
def main(work, blender):
    t0 = time.time(); V, F, Nn, W, M = body(work); f = os.path.join(work, 'wool.npz')
    if not os.environ.get('SKIP'):
        D, o = cloth.solid(*dense(V, F, Nn)); S, u, k = sheet(V, W); push = pusher(D, o, .010); S = push(S.reshape(-1, 3)).reshape(S.shape); S = folds(S, u, k); pin = np.zeros(S.shape[:2]); pin[:, 0] = 1; pin[u > k[10], 1] = 1; pin[:6] = 1
        S = cloth.drape(S, pin, D, o, False, int(os.environ.get('STEPS', '480')), gap=.007, thick=.0085, fric=.9, soft=(0., 3e-5, 8e-5, 2e-4), log=False); S = calm(S, 5); S = calm(push(S.reshape(-1, 3)).reshape(S.shape), 5); q = S.reshape(-1, 3); g = lambda n: W[:, [B[b] for b in n]].sum(1)
        far = g(['foreL', 'wristL', 'handL', 'fingL', 'tipL', 'thumbL', 'foreR', 'wristR', 'handR', 'fingR', 'tipR', 'thumbR']) > .25; core = ~far & (g(['armL', 'armR']) < .35); near = lambda m: W[m][cKDTree(V[m]).query(q, workers=2)[1]]; s = np.repeat(smooth(k[10], k[11], u) * smooth(1.02, .96, u), ROWS)[:, None]; w = near(core) * (1 - s) + near(~far) * s
        w[:, B['armL']] += w[:, B['foreL']]; w[:, B['foreL']] = 0; low = smooth(1.06, .92, q[:, 1])[:, None]; w = w * (1 - low) + skirt_weights(q) * low; w = diffuse(w, N, ROWS, False, 40); w /= w.sum(1, keepdims=True); np.savez(f, S=S, N=outside(S), W=w); print('垂好', round(time.time() - t0), 's', flush=True)
    if os.environ.get('ONLY'): return
    d = np.load(f); S, Nc, Wc = d['S'], d['N'], d['W']; P, G, uv = grid_mesh(S, False); a, b = os.path.join(work, 'thin-in.npz'), os.path.join(work, 'thin.npz')
    if not os.environ.get('KEEP'): np.savez(a, names=['wool'], skirt_top=9, low0_V=V, low0_F=F, low0_N=Nn, cloth_V=P, cloth_F=G, wool_V=P, wool_F=G, wool_uv=uv, wool_aim=AIM, wool_soft=.10); subprocess.run([blender, '-b', '-t', '2', '--factory-startup', '--python-exit-code', '1', '-P', os.path.join(ART, 'thin.py'), '--', a, b], check=True)
    t = np.load(b); levels = []
    for lod in range(3):
        P, F_, ao, uv = t[f'wool_{lod}_V'].astype(float), t[f'wool_{lod}_F'], np.maximum(t[f'wool_{lod}_ao'], .30), t[f'wool_{lod}_uv']; no = bil(Nc, uv, False); no /= np.linalg.norm(no, axis=1, keepdims=True); w = bil(Wc.reshape(N, ROWS, -1), uv, False)
        if (np.cross(P[F_[:, 1]] - P[F_[:, 0]], P[F_[:, 2]] - P[F_[:, 0]]) * no[F_].mean(1)).sum(1).mean() < 0: F_ = F_[:, ::-1]
        U = np.stack([(1 + uv[:, 0] / (N - 1) * (TEX - 2)) / TEX, (1 + uv[:, 1] / (ROWS - 1) * (HIGH - 2)) / HIGH], 1); K = np.zeros(len(P)); flat = np.zeros((len(P), 3))
        if lod < 2:                         # 布边折进去：毛料厚，折得宽
            e = edges(F_); i0, i = np.unique(e, return_inverse=True); i = i.reshape(-1, 2); c = np.zeros((len(P), 3)); mid = P[F_].mean(1); [np.add.at(c, F_[:, j], mid) for j in range(3)]; inw = c[i0] / np.bincount(F_.ravel(), minlength=len(P))[i0, None] - P[i0]; inw -= (inw * no[i0]).sum(1, keepdims=True) * no[i0]; inw /= np.linalg.norm(inw, axis=1, keepdims=True) + 1e-9; n0 = len(P); m = len(i0)
            P = np.concatenate([P, P[i0] - inw * .002 - no[i0] * .004, P[i0] - no[i0] * .009 + inw * .003]); flat = np.concatenate([flat, -inw + no[i0] * .2, -inw * .6 - no[i0] * .8]); w = np.concatenate([w, w[i0], w[i0]]); U = np.concatenate([U, U[i0], U[i0]]); K = np.concatenate([K, np.ones(2 * m)]); ao = np.concatenate([ao, ao[i0] * .9, ao[i0] * .8]); F_ = np.concatenate([F_, *[np.stack(q, 1) for q in ((e[:, 1], e[:, 0], n0 + i[:, 0]), (e[:, 1], n0 + i[:, 0], n0 + i[:, 1]), (n0 + i[:, 1], n0 + i[:, 0], n0 + m + i[:, 0]), (n0 + i[:, 1], n0 + m + i[:, 0], n0 + m + i[:, 1]))]])
        flat /= np.linalg.norm(flat, axis=1, keepdims=True) + 1e-9; F_, o = code.order(F_, len(P)); ids, w = code.four(w[o]); print('第', lod, '档', len(F_), '面', flush=True)
        levels.append(({'v': len(o), 'f': len(F_), 'bv': 0, 'bf': 0}, code.level(F_, [(np.round(P[o] * UNIT), 'mid'), (np.round(flat[o] * 127), 'same'), (np.round(U[o] * UV), 'mid'), (np.round(ao[o] * 63), 'mid'), (K[o], 'same'), (ids, 'same'), (w, 'same')])))
    back = np.array([np.linalg.inv(np.r_[m, [[0, 0, 0, 1]]])[:3] for m in M]); size = span(S); head = {'unit': 1 / UNIT, 'uv': 1 / UV, 'bones': BONES, 'back': np.round(back, 5).ravel().tolist(), 'bind': np.tile(np.eye(3, 4).ravel(), len(BONES)).tolist(), 'cloth': [[1 / TEX, 1 / HIGH, round(size[0], 4), round(size[1], 4), size[1], 1], None, None]}     # back：摆好的样子 → 唐式比丘站直的样子
    for n, ls in (('bhikkhu-wool-near.bin', levels[:1]), ('bhikkhu-wool.bin', levels[1:])): code.save(os.path.join(OUT, n), {**head, 'levels': [h for h, _ in ls]}, b''.join(b for _, b in ls))
    i, j = np.meshgrid(np.clip((np.arange(TEX) - .5) / (TEX - 2), 0, 1) * (N - 1), np.clip((np.arange(HIGH) - .5) / (HIGH - 2), 0, 1) * (ROWS - 1), indexing='ij'); q = bil(Nc, np.stack([i.ravel(), j.ravel()], 1), False); q /= np.linalg.norm(q, axis=1, keepdims=True); f = os.path.join(OUT, 'bhikkhu-wool.webp'); Image.fromarray(np.round(q.reshape(TEX, HIGH, 3).transpose(1, 0, 2) * 127.5 + 127.5).astype(np.uint8)).save(f, quality=70, method=6); print('贴图', round(os.path.getsize(f) / 1024, 1), 'KB', round(time.time() - t0), 's')
if __name__ == '__main__':
    if hasattr(sys.stdout, 'reconfigure'): sys.stdout.reconfigure(encoding='utf8')
    main(*sys.argv[1:3])
