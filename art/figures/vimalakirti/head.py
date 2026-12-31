# 静山寺 · 维摩诘的头（丈室）：MakeHuman 的 CC0 白模调成一位清瘦的老居士，画脸、束巾、长须。照莫高 103 窟的气质自己调，不描壁画，也不照任何真实的人。巾、须的样子都是设计
#   python art/figures/vimalakirti/head.py <白模数据的文件夹> <预览图.jpg> [--pack]    # --pack：写 public/models/figure-sage.bin、figure-sage.webp、figure-sagebump.webp
import os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'deva'))
import deva, draft  # 先设好路径和线数
import numpy as np
from math import sin, cos, pi
from PIL import Image
import white as monk
from preview import rast, light_map, noise
from person import Base, subdivide, normals
from rig import smooth
CHIN = 1.492; g = lambda t: np.exp(-t * t)
SAGE = {'age': 74, 'muscle': .40, 'weight': .16, 'race': {'caucasian': 6.6, 'african': .8, 'asian': 2.6}, 'height': 0, 'ideal': .1,
        'head/head-rectangular': .25, 'head/head-oval': .35, 'head/head-scale-horiz': -.30, 'mouth/mouth-angles': .30, 'eyes/eye-scale': .30, 'eyes/eye-corner2': .20, 'eyes/eye-bag': .35, 'ears/ear-lobe': .7, 'ears/ear-scale': .15, 'ears/ear-wing': -.3,
        'nose/nose-hump': .40, 'nose/nose-scale-horiz': -.20, 'nose/nose-scale-vert': .15, 'nose/nose-point': -.15, 'nose/nose-greek': .1, 'cheek/cheek-volume': -.60, 'cheek/cheek-bones': .50, 'chin/chin-height': .10, 'chin/chin-width': -.25, 'forehead/forehead-temple': -.35,
        'mouth/mouth-laugh-lines': -.45, 'mouth/mouth-upperlip-volume': -.30, 'mouth/mouth-scale-horiz': -.15, 'neck/neck-double': -.3, 'neck/neck-scale-horiz': -.2, 'expression/units/caucasian/mouth-compression': .25}
OPEN = .0076                                       # 有神：比低眉的比丘睁得开
def build(folder):
    b = Base(folder); G = monk.groups(b); on = np.isin(b.G, ['body', 'helper-l-eye', 'helper-r-eye']); F = b.F[on]; S, Q = subdivide(F, len(b.V)); eye = np.zeros(len(b.V)); eye[np.unique(b.F[np.isin(b.G, ['helper-l-eye', 'helper-r-eye'])])] = 1; T = draft.tri(Q); lo, hi = 0., .8
    for _ in range(9):
        c = (lo + hi) / 2; P = monk.fit(b, b.shape({**SAGE, **{k: c for k in deva.CALM}}), G); o = monk.gap(S @ P, T, S @ eye, b.joint(P, 'l-eye')); lo, hi = (c, hi) if o > OPEN else (lo, c)
    print('眼睁', round(o * 1000, 2), '毫米'); V = monk.skull(S @ P, .4); n = len(b.V)     # 细分以后，前 n 点就是原来的点：低一级的面直接用它们
    return dict(V=V, N=normals(V, Q), Q=Q, F=F, n=n, eye=S @ eye, head=np.clip(S @ G['head'], 0, 1), H=V - [0, CHIN, 0])
def crease(p, L):                                   # 皱纹：回传高低（米，沟是负的）
    x, y, z = p.T; a = abs(x); fr = smooth(.03, .06, z); w = .0007 * np.sin(x * 75 + 1) + .0004 * np.sin(x * 170 + 2); h = 0 * x
    for y0, k in ((.1435, .75), (.1525, 1.), (.1615, .8)): h -= .00042 * k * g((y - y0 - w - .05 * a + .9 * a * a) / .0011) * smooth(.050, .030, a) * fr
    for s, k in ((.0062, 1.), (-.0085, .7)): h -= .00045 * k * g((x - s) / .0011) * g((y - .126) / .008) * fr            # 眉间
    ex, ey = L['xs'][-1] + .003, L['ball'][1]; d = np.hypot(a - ex, y - ey); t = np.arctan2(y - ey, a - ex)
    for t0 in (-.62, -.28, .05, .40): h -= .00036 * g((t - t0 - 6 * (d - .01)) * d / .0009) * smooth(.003, .007, d) * smooth(.026, .015, d) * (a > ex)            # 鱼尾
    for dy, k in ((-.0125, .7), (-.0172, 1.)): h -= .00036 * k * g((y - ey - dy - 9 * (a - L['ball'][0] - .002) ** 2 * 3) / .0010) * smooth(.019, .012, abs(a - L['ball'][0])) * fr            # 眼袋
    n = a - (.0195 + .30 * np.maximum(0, .068 - y)); h -= .0006 * g(n / .0016) * smooth(.024, .034, y) * smooth(.072, .064, y) * fr            # 法令
    return h + .00010 * (noise(p * 520) - .5) + .00016 * (noise(p * 210) - .5)
def colour(p, h, L):                                # 每一点的颜色（线性）、粗糙
    x, y, z = p.T; a = abs(x); fr = smooth(.035, .055, z); c = np.tile(np.array([.43, .272, .180]), (len(p), 1)); c *= (1 + .10 * (noise(p * 55) - .5) + .12 * (noise(p * 150) - .5) + .10 * (noise(p * 480) - .5))[:, None]
    red = .55 * g((a - .040) / .016) * g((y - .073) / .016) * fr + .55 * g(a / .013) * g((y - .067) / .013) * smooth(.08, .10, z) + .5 * smooth(.074, .080, a); c *= 1 + red[:, None] * np.array([.10, -.10, -.13])
    spot = smooth(.72, .82, noise(p * 170 + 7)) * smooth(.045, .06, a + .4 * np.maximum(0, y - .13)) ; c *= 1 - .10 * spot[:, None] * np.array([.7, 1, 1.1])
    c *= (1 + np.clip(h, -.0006, 0) * 620)[:, None] * np.array([1, 1, 1]); bx, by = L['ball'][:2]; c *= 1 - .20 * (g((a - bx) / .017) * g((y - by) / .013) * fr)[:, None] * np.array([.8, 1, 1])     # 眼窝暗一点
    up, dn = np.interp(a, L['xs'], L['up']), np.interp(a, L['xs'], L['dn']); x0, x1 = L['xs'][0], L['xs'][-1]
    lash = g((y - up - .0002) / .0008) * smooth(x0 - .001, x0 + .003, a) * smooth(x1 + .003, x1, a) * fr; low = g((y - dn + .0004) / .0007) * smooth(x0, x0 + .008, a) * smooth(x1 + .002, x1 - .002, a) * fr; c *= 1 - (.80 * lash + .32 * low)[:, None]
    fold = g((y - up - .0042) / .0007) * smooth(x0, x0 + .006, a) * smooth(x1 + .004, x1 - .003, a) * fr; c *= 1 - .30 * fold[:, None]
    t = np.clip((a - .0125) / .040, 0, 1); yb = by + .0165 + .0075 * np.sin(pi * (.12 + .70 * t)) - .0035 * t; hair = noise(np.c_[x * 420 + y * 900, y * 210 - a * 130, z * 0]); brow = smooth(.0056 - .0022 * t, .0016, abs(y - yb) + .0016 * (hair - .5)) * smooth(.0100, .0155, a) * smooth(.056, .049, a) * fr; c = c * (1 - .92 * brow[:, None]) + .92 * brow[:, None] * np.array([.42, .40, .37]) * (.45 + 1.0 * hair)[:, None]     # 白长眉
    m = L['m']; q = np.minimum(a / m, 1); mid = np.polyval(L['bend'], np.minimum(a, m)); lip = smooth(-.0006, .0010, mid + .0042 * (1 - q ** 1.7) - y) * smooth(-.0008, .0012, y - mid + .0060 * (1 - q ** 2)) * (a < m) * (z > .05); c *= 1 - lip[:, None] * np.array([.12, .36, .30]); seam = g((y - mid) / .0008) * (a < m + .002) * (z > .05); c *= 1 - .65 * seam[:, None]
    f = draft.inside(p); hh = noise(np.c_[np.arctan2(x, z) * 95, y * 26, 0 * x]); gr = smooth(-.010, .006, f + .008 * (hh - .5)); c = c * (1 - gr[:, None]) + gr[:, None] * np.array([.30, .285, .265]) * (.45 + .95 * hh)[:, None]          # 鬓发花白
    side = smooth(.060, .030, y - .35 * np.maximum(0, a - .045)) * smooth(-.030, -.004, y) * smooth(.028, .040, a) * smooth(-.012, .010, z); root = np.maximum(np.maximum(g((y - .052) / .0055) * smooth(.034, .016, a) * smooth(.05, .07, z), smooth(.030, .012, y) * smooth(-.012, .0, y) * smooth(.045, .02, a) * (z > .04)), .85 * side * (.55 + .7 * noise(np.c_[x * 700, y * 130, z * 700]))); c = c * (1 - .45 * root[:, None]) + .45 * root[:, None] * np.array([.42, .40, .37]); return np.clip(c, 0, 1)
WARP = .72                                           # 贴图横向：正面占得多
def uvof(p): t = np.arctan2(p[:, 0], p[:, 2] + .01) / pi; return np.c_[.5 + .5 * np.sign(t) * abs(t) ** WARP, np.clip((p[:, 1] + .085) / .345, 0, 1)]
def cap(o):                                          # 巾【设计】：额上一道箍，上面软布束着髻往后收，有褶；脑后两条带子
    H = o['H']; H = H[(H[:, 1] > .06) & (o['eye'] < .5) & ~((abs(H[:, 0]) > .071) & (H[:, 1] < .125))]; c = np.array([0, .118, -.004]); D = H - c; r = np.linalg.norm(D, axis=1); D /= r[:, None]; from_ = __import__('scipy.spatial', fromlist=['cKDTree']).cKDTree(D); n, m = 96, 30; P = np.zeros((m, n, 3)); K = np.zeros((m, n))
    A = np.linspace(0, 2 * pi, n, endpoint=False)
    for i, v in enumerate(np.linspace(0, 1, m)):
        fw = np.cos(A); y0 = .158 - .046 * (.5 - .5 * fw) ** .8 - .012 * np.sin(A) ** 2; low = np.arcsin(np.clip((y0 - c[1]) / .095, -1, .9)); e = low + (pi / 2 - low) * v ** .92; d = np.c_[np.cos(e) * np.sin(A), np.sin(e) * np.ones(n), np.cos(e) * np.cos(A)]; k = from_.query(d, 60)[1]; R = r[k].mean(1); R = sum(np.roll(R, j) for j in range(-4, 5)) / 9; band = smooth(.25, .19, v)
        puff = smooth(.20, .34, v) * .009 + .020 * smooth(.35, .72, v) * smooth(1.05, .80, v); f = (.0030 * np.sin(A * 5 + 5 * v + 1.6 * np.sin(A * 2)) + .0012 * np.sin(A * 13 - 7 * v + np.sin(A * 3))) * smooth(.2, .32, v) * smooth(1.02, .6, v); P[i] = c + d * (R + .0042 + .0030 * band + puff + f)[:, None]
        P[i] += np.array([0, .034, -.026]) * smooth(.25, .75, v); P[i, :, 0] *= 1 - .06 * smooth(.4, 1, v); K[i] = band
    V, F = draft.grid(P); return V, F, np.where(K.ravel() > .5, 1., 0.)
def ribbon(path, wide, across):                      # 一条扁带：路径上每点一对边
    path = np.array(path); n = len(path); V = np.concatenate([path - across * wide[:, None], path + across * wide[:, None]]); i = np.arange(n - 1); return V, np.concatenate([np.c_[i, i + n, i + 1], np.c_[i + 1, i + n, i + n + 1]])
def beard(o, seed=5):                                # 须：一绺一绺从皮肤上长出来，先顺着皮肤往外、再垂下来，梢细。人中两撇、颏下一把、两鬓稀
    H, N = o['H'], o['N']; ok = (o['eye'] < .5) & (H[:, 2] > -.0); H, N = H[ok], N[ok]; rng = np.random.default_rng(seed); X = []
    def pick(w, n): w = np.maximum(w, 0); return rng.choice(len(H), n, p=w / w.sum())
    x, y, z = H.T; a = abs(x); chin = smooth(.036, .012, a) * smooth(.029, .016, y) * smooth(-.016, -.004, y) * smooth(.05, .075, z); lip = g((y - .0505) / .0030) * smooth(.031, .024, a) * smooth(.003, .007, a) * (z > .07); jaw = g((y - .012 - .55 * np.maximum(0, a - .035)) / .010) * smooth(.030, .040, a) * smooth(.070, .058, a) * (z > .005)
    for kind, w, n, L, wd in (('chin', chin, 230, (.10, .215), .0022), ('lip', lip, 84, (.040, .078), .0013), ('jaw', jaw, 190, (.028, .066), .0013)):
        for i in pick(w, n):
            p, nn = H[i].copy(), N[i]; l = rng.uniform(*L); s = np.sign(p[0]) or 1.; mid = 1 - min(1, abs(p[0]) / .036); l *= (.72 + .28 * mid) if kind == 'chin' else 1; m = 7; d = nn * .75 + np.array([0, -.8, .0]) + (np.array([s * .8, -.45, .10]) if kind == 'lip' else np.array([0, 0, .15]) if kind == 'chin' else -.45 * nn); d /= np.linalg.norm(d); q = p - nn * .0015; path = [q]; ph = rng.uniform(0, 6.3); down = np.array([-.16 * p[0] / .03 if kind == 'chin' else s * .10, -1, .10 if kind != 'jaw' else .02])
            for j in range(1, m): t = j / (m - 1); d = d + (down - d) * (.42 if kind != 'lip' else .30); u = d / np.linalg.norm(d); q = q + u * l / (m - 1); path.append(q + np.array([.0035 * sin(ph + t * 4.5) * t, 0, .0030 * cos(ph + t * 3.7) * t]))
            t = np.linspace(0, 1, m); ax = np.cross(nn, [0, 1, .0]); ax /= np.linalg.norm(ax) + 1e-9; ax = ax * cos(ph * .35) + nn * sin(ph * .35) * .6; ax /= np.linalg.norm(ax) + 1e-9; V, F = ribbon(path, wd * (1 - t) ** .7 * (.35 + .65 * smooth(0, .25, t)) + .00012, ax); X.append((V, F, np.full(len(V), rng.uniform(.42, 1.)) * np.tile(.80 + .20 * smooth(0, .35, t), 2)))
    return X
def assemble(o):
    parts = []; H, n = o['H'], o['n']; F = o['F']; keep = (H[F][:, :, 1] > -.070).all(1) & (o['head'][F] > .22).all(1); E = (o['eye'][F] > .5).all(1)
    for kind, m in ((0, keep & ~E), (1, keep & E)):
        f = draft.tri(F[m]); u, f = np.unique(f, return_inverse=True); f = f.reshape(-1, 3); P, N, W = H[u], o['N'][u], o['head'][u]; uv = uvof(P)
        if kind == 0:                                 # 背后的接缝：跨缝的面用另一份点
            t = uv[f][:, :, 0]; bad = (t.max(1) - t.min(1)) > .5; ids = np.unique(f[bad][t[bad] < .5]); new = np.full(len(P), -1); new[ids] = len(P) + np.arange(len(ids)); q = f[bad]; q = np.where(t[bad] < .5, new[q], q); f[bad] = q; P, N, W = (np.concatenate([v, v[ids]]) for v in (P, N, W)); uv = np.concatenate([uv, uv[ids] + [1, 0]])
        else: s = np.sign(P[:, 0]); uv = np.c_[(P[:, 0] - s * o['L']['ball'][0]) / .03 + .5, (P[:, 1] - o['L']['ball'][1]) / .03 + .5]
        parts.append((kind, P, N, uv, W, np.ones(len(P)), f))
    V, F, band = cap(o); q = draft.smoothN(V, F); out = np.sign(((V - [0, .12, 0]) * q).sum()); F = F if out > 0 else F[:, ::-1]; parts.append((2, V, q * out, np.c_[np.arctan2(V[:, 0], V[:, 2]) * .09 / .04, V[:, 1] / .04], np.ones(len(V)), .78 + .22 * (1 - band), F))
    for s in (1, -1):
        t = np.linspace(0, 1, 9); path = np.c_[s * (.012 + .016 * t), .112 - .22 * t, -.098 - .014 * np.sin(t * 2.2) + .006 * np.sin(5 * t + s)]; v, f = ribbon(path, .011 + .004 * t, np.array([1., 0, .15 * s])); parts.append((2, v, np.tile([0, .1, -1.], (len(v), 1)), v[:, :2] / .04, np.ones(len(v)), np.full(len(v), .9), f))
    for v, f, c in beard(o): nn = v - [0, .0, .02]; nn[:, 1] *= .2; nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9; parts.append((3, v, nn, v[:, :2], np.ones(len(v)), c, f))
    out = {}
    for k in range(4):
        q = [p for p in parts if p[0] == k]; b = np.cumsum([0] + [len(p[1]) for p in q]); out[k] = [np.concatenate([p[i] for p in q]) for i in range(1, 6)] + [np.concatenate([p[6] + b[i] for i, p in enumerate(q)])]
    print('面', {k: len(v[5]) for k, v in out.items()}); return out
def bake(o, size=1024):                               # 摊开的脸：每一格找最外面的那一点
    S = size; H = o['H']; T = draft.tri(o['Q']); m = (H[T][:, :, 1] > -.084).all(1) & (o['eye'][T] < .5).all(1); T = T[m]; uv = uvof(H); t = uv[T][:, :, 0]; T = T[(t.max(1) - t.min(1)) < .5]; r = np.hypot(H[:, 0], H[:, 2] + .01); p = np.stack([uv[:, 0] * S, (1 - uv[:, 1]) * S, r], 1); zb = np.full((S, S), -1e9); ob = -np.ones((S, S), int); bar = np.zeros((S, S, 3)); rast(p, T, zb, ob, bar); from scipy.ndimage import distance_transform_edt as edt
    i, j = edt(ob < 0, return_distances=False, return_indices=True); ob, bar = ob[i, j], bar[i, j]; X = (H[T[ob]] * bar[..., None]).sum(2).reshape(-1, 3); h = crease(X, o['L']); c = colour(X, h, o['L']).reshape(S, S, 3); srgb = lambda v: np.where(v < .0031308, v * 12.92, 1.055 * np.maximum(v, 1e-6) ** (1 / 2.4) - .055)
    return Image.fromarray((srgb(c) * 255 + .5).astype(np.uint8)), Image.fromarray(np.clip((h.reshape(S, S) / .0010 + .75) * 255, 0, 255).astype(np.uint8))
def eyeball(uv):
    x, y = (uv - .5).T * .03; r = np.hypot(x, y + .0004); c = np.where((r < .0064)[:, None], np.array([.085, .045, .024]) * (1.25 - .9 * smooth(.0045, .0064, r))[:, None], np.array([.60, .56, .50])); return np.where((r < .0027)[:, None], .006, c)
def draw(o, parts, yaw, pitch, cy, half, W, H, k=2):   # 预览：和网页里同样的颜色、皱纹，本机 CPU 画
    W *= k; H *= k; R = np.array([[cos(yaw), 0, -sin(yaw)], [-sin(yaw) * sin(pitch), cos(pitch), -cos(yaw) * sin(pitch)], [sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)]]); b = np.cumsum([0] + [len(parts[i][0]) for i in range(4)]); P, N, UV, _, C = (np.concatenate([parts[i][j] for i in range(4)]) for j in range(5)); F = np.concatenate([parts[i][5] + b[i] for i in range(4)]); K = np.concatenate([np.full(len(parts[i][5]), i) for i in range(4)]); s = H / 2 / half; q = (P - [0, cy, 0]) @ R.T; p = np.stack([W / 2 + q[:, 0] * s, H / 2 - q[:, 1] * s, q[:, 2]], 1)
    zb = np.full((H, W), -1e9); ob = -np.ones((H, W), int); bar = np.zeros((H, W, 3)); rast(p, F, zb, ob, bar); L = R.T @ np.array([-.45, .50, .74]); L /= np.linalg.norm(L); sh = light_map(P, F, L); img = np.ones((H, W, 3)) * np.array([.17, .12, .08]); m = ob >= 0; f = F[ob[m]]; w = bar[m][:, :, None]; X, n, uv = ((v[f] * w).sum(1) for v in (P, N, UV)); c1 = (C[f] * bar[m]).sum(1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; kk = K[ob[m]]; n = np.where(((n @ R[2] < 0) & (kk > 1))[:, None], -n, n); c = np.zeros_like(X); i = kk == 0; e = .0004; h = crease(X[i], o['L']); c[i] = colour(X[i], h, o['L']); G = np.stack([(crease(X[i] + e * np.eye(3)[a], o['L']) - h) / e for a in range(3)], 1); n[i] -= G - (G * n[i]).sum(1)[:, None] * n[i]; i = kk == 1; c[i] = eyeball(uv[i]); i = kk == 2; c[i] = np.array([.045, .042, .048]) * c1[i][:, None]; i = kk == 3; c[i] = np.array([.56, .53, .48]) * c1[i][:, None]; n /= np.linalg.norm(n, axis=1, keepdims=True)
    v = sh(X + n * .003)[:, None]; d = np.clip((n @ L + .15) / 1.15, 0, 1)[:, None] * (.1 + .9 * v); hv = L + R[2]; hv /= np.linalg.norm(hv); sp = np.clip(n @ hv, 0, 1); spec = np.where(kk == 1, sp ** 220 * 1.6, np.where(kk == 0, sp ** 18 * .05, 0)); img[m] = c * (d * 2.0 * np.array([1, .90, .74]) + (.34 + .14 * n[:, 1:2]) * np.array([1, .95, .92])) + spec[:, None] * v; x = img * .9; img = np.clip((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0, 1) ** (1 / 2.2); return Image.fromarray((img * 255).astype(np.uint8)).resize((W // k, H // k), Image.LANCZOS)
def pack(parts, L, base):                             # 小端：表头长度、表头 JSON，后面依次 位置 int16、法线 int8、贴图座标 int16、明暗/头的份量 uint8、三角 uint16（都按 4 对齐）
    head, body = {'eye': [round(float(v), 5) for v in L['ball']], 'parts': []}, b''
    def put(a, t): nonlocal body; q = np.asarray(np.round(a)).astype(t).tobytes(); at = len(body); body += q + b'\0' * (-len(q) % 4); return at
    for k in range(4):
        P, N, uv, w, c, f = parts[k]; U = max(1., abs(uv).max()); f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]; head['parts'].append({'kind': ['skin', 'eye', 'cap', 'beard'][k], 'v': len(P), 'f': len(f), 'uv': float(U), 'at': [put(P * 100000 * .8, '<i2'), put(N * 127, 'i1'), put(uv / U * 32767, '<i2'), put(np.c_[w, c].clip(0, 1) * 255, 'u1'), put(f, '<u2')]})
    j = json.dumps(head).encode(); j += b' ' * (-(len(j) + 4) % 4); open(base + '.bin', 'wb').write(np.array([len(j)], '<u4').tobytes() + j + body)
if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8'); o = build(sys.argv[1]); o['F4'] = o['F']; o['L'] = draft.landmarks({**o, 'F': o['Q']}); parts = assemble(o)
    ims = [draw(o, parts, a, p, .03, .20, 620, 760) for a, p in ((0, .0), (.65, .03), (1.5, .02))]; S = Image.new('RGB', (1860, 760)); [S.paste(im, (i * 620, 0)) for i, im in enumerate(ims)]; S.save(sys.argv[2], quality=90)
    if '--pack' in sys.argv:
        base = os.path.join(HERE, '..', '..', '..', 'public', 'models', 'figure-sage'); pack(parts, o['L'], base); a, b = bake(o); a.save(base + '.webp', quality=82, method=6); b.save(base + 'bump.webp', quality=70, method=6); print([(f, os.path.getsize(base + f)) for f in ('.bin', '.webp', 'bump.webp')])
