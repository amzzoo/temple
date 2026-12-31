# 静山寺 · 九色鹿本生的人（#794）：MakeHuman 的 CC0 白模（art/figures/base/，授权见 art/figures/bhikkhu/README.md）加形变，调出三个成年男子，再穿上古印度的衣：腰布、搭肩的长巾、缠头、冠、耳环、臂钏。
#   python scripts/deerking/people.py <白模文件夹> <工作文件夹>   → man-drown.json（溺人）、man-king.json（国王）、man-guard.json（随从）
# 体型、脸、衣色都是设计；不照任何真实的人。面朝 +Z，本人的左边是 +X，单位米；转成朝 +X 在 men.mjs。
import json, os, sys
import numpy as np
from scipy.spatial import ConvexHull, cKDTree
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art', 'figures', 'base'))
from person import Base, subdivide
lin = lambda h: np.array([(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255]) ** 2.2
smooth = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
EYES = {'expression/units/caucasian/mouth-compression': .4, 'eyes/eye-scale': .2}
SAD = {'mouth/mouth-angles': -.35}
MEN = {
    'drown': dict(body={'age': 34, 'muscle': .54, 'weight': .30, 'race': {'caucasian': 6, 'african': 2.6, 'asian': 1.2}, 'ideal': .2, **EYES, **SAD, 'head/head-oval': .4, 'cheek/cheek-volume': -.4, 'nose/nose-hump': .25, 'cheek/cheek-bones': .3}, tall=1.68, skin=0xb07a52),
    'king': dict(body={'age': 46, 'muscle': .60, 'weight': .62, 'race': {'caucasian': 6.5, 'african': 2, 'asian': 1.4}, 'ideal': .5, **EYES, 'head/head-square': .25, 'nose/nose-hump': .3, 'nose/nose-scale-vert': .15, 'chin/chin-width': .3, 'ears/ear-lobe': .8, 'mouth/mouth-angles': .15, 'cheek/cheek-volume': .15}, tall=1.76, skin=0xc08d64),
    'guard': dict(body={'age': 28, 'muscle': .70, 'weight': .46, 'race': {'caucasian': 5.4, 'african': 3.2, 'asian': 1.4}, 'ideal': .6, **EYES, 'head/head-rectangular': .3, 'nose/nose-scale-horiz': .25, 'chin/chin-width': .2, 'ears/ear-lobe': .6}, tall=1.72, skin=0xa06c48),
}
BONES = [('hips', None, 'pelvis'), ('spine', 'hips', 'spine-3'), ('chest', 'spine', 'spine-1'), ('neck', 'chest', 'neck'), ('head', 'neck', 'head')]
for s, S in (('l', 'L'), ('r', 'R')): BONES += [('clav' + S, 'chest', s + '-clavicle'), ('arm' + S, 'clav' + S, s + '-shoulder'), ('fore' + S, 'arm' + S, s + '-elbow'), ('hand' + S, 'fore' + S, s + '-hand'), ('fing' + S, 'hand' + S, s + '-finger-3-1'), ('tips' + S, 'fing' + S, s + '-finger-3-2'), ('thumb' + S, 'hand' + S, s + '-finger-1-2'), ('thigh' + S, 'hips', s + '-upper-leg'), ('shin' + S, 'thigh' + S, s + '-knee'), ('foot' + S, 'shin' + S, s + '-ankle')]
NAME = [b[0] for b in BONES]
def group(n):
    s = n[-1] if n[-2:] in ('.L', '.R') else ''; q = n.split('.')[0]
    for a, b in (('upperleg', 'thigh'), ('lowerleg', 'shin'), ('foot', 'foot'), ('toe', 'foot'), ('upperarm', 'arm'), ('lowerarm', 'fore'), ('wrist', 'hand'), ('metacarpal', 'hand'), ('finger1-1', 'hand'), ('finger1', 'thumb'), ('clavicle', 'clav'), ('shoulder', 'clav')):
        if q.startswith(a): return b + s
    if q.startswith('finger'): return ('fing' if q.endswith('-1') else 'tips') + s
    if q in ('spine05', 'root', 'pelvis'): return 'hips'
    if q in ('spine04', 'spine03'): return 'spine'
    if q in ('spine02', 'spine01', 'breast'): return 'chest'
    if q in ('neck01', 'neck02'): return 'neck'
    return 'head'
def vnormals(P, T):
    n = np.zeros_like(P); f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    for k in range(3): np.add.at(n, T[:, k], f)
    return unit(n)
class Man:
    def __init__(self, base, key):
        self.key, o = key, MEN[key]; b = self.b = base; V = b.shape(o['body']); ids = np.unique(b.F[b.G == 'body']); g = o['tall'] / np.ptp(V[ids, 1]); V = V * g; self.V0 = V; self.J = {n: b.joint(V, j) for n, _, j in BONES}
        W = np.zeros((len(V), len(NAME)))
        for n, w in b.weights().items(): W[:, NAME.index(group(n))] += w
        W[W.sum(1) < 1e-6, NAME.index('head')] = 1; W /= W.sum(1, keepdims=True); self.W0 = W; self.parts = []
        S, Q = subdivide(b.F[b.G == 'body'], len(V)); used, inv = np.unique(Q, return_inverse=True); Q = inv.reshape(-1, 4); self.P = (S @ V)[used]; self.W = (S @ W)[used]; self.T = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]); self.N = vnormals(self.P, self.T); self.eye = {s: V[np.unique(b.F[b.G == f'helper-{s}-eye'])] for s in 'lr'}
        w = self.W; at = NAME.index; self.trunk = w[:, [at('hips'), at('spine'), at('chest'), at('clavL'), at('clavR'), at('neck')]].sum(1) > .5; self.torso = w[:, [at('hips'), at('spine'), at('chest')]].sum(1) > .62; self.head = w[:, at('head')] > .5
        self.legs = w[:, [at(n) for n in NAME if n[:-1] in ('thigh', 'shin') or n == 'hips']].sum(1) > .55
        self.top = self.P[self.head, 1].max(); e = np.mean([v.mean(0) for v in self.eye.values()], 0); self.e = e; self.k = (self.top - self.J['head'][1]) / .155
    def add(self, name, kind, P, T, color, W=None, N=None, near=None):
        if W is None: d, i = cKDTree(self.P if near is None else self.P[near]).query(P, k=6); w = 1 / (d + .004) ** 2; src = self.W if near is None else self.W[near]; W = (src[i] * w[..., None]).sum(1) / w.sum(1, keepdims=True)
        elif isinstance(W, str): q = np.zeros((len(P), len(NAME))); q[:, NAME.index(W)] = 1; W = q
        C = np.broadcast_to(np.asarray(color, float), (len(P), 3)); self.parts.append(dict(name=name, kind=kind, p=P, n=vnormals(P, T) if N is None else N, ix=T, c=C, w=W))
    # 一个平面切过身体，外圈的凸包：腰带、项链、搭巾、缠头都沿着它走。回传等分的 n 点和朝外的方向
    def loop(self, mask, c, normal, n=64, out=.004, thick=.016, start=None):
        normal = unit(np.asarray(normal, float)); c = np.asarray(c, float); X = self.P[mask]; X = X[abs((X - c) @ normal) < thick]; u = unit(np.cross(normal, [.13, .2, 1.])); v = np.cross(normal, u); q = np.c_[(X - c) @ u, (X - c) @ v]; H = q[ConvexHull(q).vertices]; m = H.mean(0); a = np.arctan2(*(H - m).T[::-1]); o = np.argsort(a); H = H[o]; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.r_[H, H[:1]], axis=0), axis=1))]; t = np.arange(n) / n * L[-1]; R = np.r_[H, H[:1]]; q = np.c_[np.interp(t, L, R[:, 0]), np.interp(t, L, R[:, 1])]
        for _ in range(3): q = (np.roll(q, 1, 0) + 2 * q + np.roll(q, -1, 0)) / 4
        d = unit(np.roll(q, -1, 0) - np.roll(q, 1, 0)); nn = np.c_[d[:, 1], -d[:, 0]]; nn *= np.sign(((q - m) * nn).sum(1).mean()); P = c + (q + nn * out)[:, [0]] * u + (q + nn * out)[:, [1]] * v; O = nn[:, [0]] * u + nn[:, [1]] * v
        if start is not None: k = int(np.argmin(np.linalg.norm(P - start, axis=1))); P, O = np.roll(P, -k, 0), np.roll(O, -k, 0)
        return P, O
    def grid(self, rows, closed=True): # rows：几排点 → 面
        m, n = len(rows), len(rows[0]); T = [];
        for j in range(m - 1):
            for i in range(n if closed else n - 1): a, b = j * n + i, j * n + (i + 1) % n; T += [[a, b, a + n], [b, b + n, a + n]]
        P = np.concatenate(rows); T = np.array(T); return P, T
    def outward(self, P, T, O): f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); return T if (f * O[T[:, 0]]).sum() > 0 else T[:, ::-1]
    def ring(self, name, kind, L, O, r, color, seg=6, bead=0, W=None): # 沿着一圈的管子；bead：串珠，每颗的宽
        n = len(L); d = unit(np.roll(L, -1, 0) - np.roll(L, 1, 0)); B = np.cross(d, O); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]; rr = np.full(n, float(r)) if np.isscalar(r) else np.asarray(r, float); rr = rr * (.35 + .65 * abs(np.sin(s / bead * np.pi)) ** .6) if bead else rr
        rows = [L + rr[:, None] * (np.cos(a) * O + np.sin(a) * B) for a in np.arange(seg) / seg * 2 * np.pi]; P, T = self.grid(rows + [rows[0]]); Nn = np.concatenate([np.cos(a) * O + np.sin(a) * B for a in np.r_[np.arange(seg), 0] / seg * 2 * np.pi]); self.add(name, kind, P, self.outward(P, T, Nn), color, W=W, N=Nn)
    def ball(self, name, kind, c, r, color, W, n=8, stretch=(1, 1, 1)):
        th, ph = np.meshgrid(np.linspace(0, np.pi, n // 2 + 2), np.arange(n) / n * 2 * np.pi, indexing='ij'); D = np.c_[(np.sin(th) * np.cos(ph)).ravel(), np.cos(th).ravel(), (np.sin(th) * np.sin(ph)).ravel()]; rows = list((np.asarray(c) + D * r * np.asarray(stretch)).reshape(n // 2 + 2, n, 3)); P, T = self.grid(rows); self.add(name, kind, P, self.outward(P, T, D), color, W=W, N=unit(D / np.asarray(stretch)))
    # ---- 身体的颜色：唇、眉、须、胸、关节、手心 ----
    def body(self, skin, brow=0, # 眉在着色器里画（deerking-cast.js 的 BROW）：点太疏，减面后会糊成一块
              beard=.0, lash=True):
        P, N, e, k = self.P, self.N, self.e, self.k; c = np.tile(lin(skin), (len(P), 1)); x, y, z = abs(P[:, 0]), P[:, 1] - e[1], P[:, 2] - e[2]; head = self.head & (z > -.03); ex = abs(self.eye['l'].mean(0)[0]); print('眼', self.name if hasattr(self, 'name') else '', 'ex', ex, 'k', k); g = lambda cx, cy, rx, ry: np.exp(-((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2) * head
        mix = lambda col, t: c.__setitem__(slice(None), c * (1 - t[:, None]) + np.asarray(col) * t[:, None]); c *= (1 + .10 * np.sin(P[:, [1]] * 9 + P[:, [0]] * 5) * .5)
        mix(lin(0x7a4030), .60 * g(0, -.0705 * k, .024 * k, .0085 * k)); mix(lin(0xc07a5c), .30 * g(.036 * k, -.032 * k, .018 * k, .014 * k)); mix(c * [.62, .55, .52], .6 * g(ex, .0, .021 * k, .012 * k)) # 唇、颊、眼窝
        a = (x - ex) / .023 / k; mix(lin(0x1a120e), 1.1 * brow * smooth(1.35, .8, abs(a + .05)) * np.exp(-((y - (.0205 - .0045 * a * a - .001 * a) * k) / (.0042 * k)) ** 2) * head)
        if beard: j = smooth(-.030, -.050, y / k) * smooth(-.145, -.115, y / k) * smooth(-.105, -.030, z / k) * head * (1 - .9 * np.exp(-(x / .026 / k) ** 2 - ((y + .072 * k) / .011 / k) ** 2)); mix(lin(0x241a16), beard * j * smooth(-.3, .2, N[:, 2] + .3))
        t = self.torso & (N[:, 2] > .3); mix(lin(0x6d4030), .6 * np.exp(-((x - .105) ** 2 + (P[:, 1] - (self.J['chest'][1] + .005)) ** 2) / .011 ** 2) * t); self.skin = c; keep = np.ones(len(self.T), bool); self.add('body', 'skin', P, self.T[keep], c, W=self.W, N=N)
        for s in 'lr':
            Q = self.b.F[self.b.G == f'helper-{s}-eye']; ids, inv = np.unique(Q, return_inverse=True); Q = inv.reshape(-1, 4); E = self.V0[ids]; mid = E.mean(0); T = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]); d = unit(E - mid); r = np.arccos(np.clip(d @ unit(np.array([.05 if s == 'l' else -.05, -.02, 1.])), -1, 1)); self.add('eye', 'look', E, T, np.c_[np.clip(r / 1.6, 0, 1), np.zeros(len(r)), np.zeros(len(r))], W='head', N=d) # 颜色的第一格放离瞳孔多远，瞳仁在着色器里画
            Q = self.b.F[np.isin(self.b.G, [f'helper-{s}-eyelashes-1', f'helper-{s}-eyelashes-2'])]; ids, inv = np.unique(Q, return_inverse=True); Q = inv.reshape(-1, 4); E = self.V0[ids]; self.add('lash', 'hair', E, np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]), lin(0x120c0a), W='head')
    # ---- 头发：发际以内的头皮往外鼓一层，一缕缕的 ----
    def hair(self, lift=.010, color=0x17110f, low=-.055, bun=None):
        P, e, k = self.P, self.e, self.k; y, z = (P[:, 1] - e[1]) / k, (P[:, 2] - e[2]) / k; line = np.interp(z, [-.20, -.115, -.085, -.055, -.02, .02], [low, low + .010, .000, .045, .068, .082]); depth = (y - line) ; ear = np.exp(-((z + .090) / .022) ** 2 - ((y + .012) / .034) ** 2) * (abs(P[:, 0]) > .060 * k); w = smooth(-.003, .020, depth - .06 * ear) * (self.head | ((self.W[:, NAME.index('neck')] > .4) & (z < -.09))); m = w > 0; keep = m[self.T].all(1); ids, inv = np.unique(self.T[keep], return_inverse=True); q = P[ids]; a = np.arctan2(q[:, 0], q[:, 2] - e[2] + .09 * k); lift = lift * k * w[ids] * (1 + .28 * np.sin(a * 34 + q[:, 1] * 60) + .16 * np.sin(a * 77 + 2)); self.add('hair', 'hair', q + self.N[ids] * (lift + .0008)[:, None], inv.reshape(-1, 3), lin(color) * (1 + .5 * np.sin(a * 34 + q[:, 1] * 60))[:, None], W=self.W[ids])
        if bun is not None: self.ball('bun', 'hair', [0, self.top + bun[0], e[2] - .075 * k + bun[1]], bun[2], lin(color) * 1.2, 'head', 14, (1.05, .9, 1.0))
    # ---- 腰布：每一层照两条腿外面的一圈，从胯往下垂，褶越往下越深；前面叠着一把褶 ----
    def dhoti(self, top, hem, color, border, flare=.05, folds=1., rows=30, n=132, seed=1., front=1.):
        rng = np.random.default_rng(int(seed * 10)); ys = np.linspace(top, hem, rows); th = np.arange(n) / n * 2 * np.pi; D = np.c_[np.sin(th), np.zeros(n), np.cos(th)]; X = self.P[self.legs]; R = []; last = None; c = np.array([0, 0, self.J['hips'][2]])
        for y in ys:
            q = X[abs(X[:, 1] - y) < .022]; q = q - c; h = np.max((q[:, [0, 2]] @ D[:, [0, 2]].T), 0); r = h + .006
            for _ in range(5): r = (np.roll(r, 1) + 2 * r + np.roll(r, -1)) / 4
            last = r if last is None else np.maximum(r, last - .20 * (ys[0] - ys[1])); R.append(last + flare * smooth(top, hem, np.array(y)) ** 1.3)
        ph = rng.uniform(0, 6.28, 5); rowsP, cols = [], []; wob = th + .10 * np.sin(3 * th + ph[0]) + .05 * np.sin(7 * th + ph[1])
        for j, y in enumerate(ys):
            t = (top - y) / (top - hem); amp = folds * (.0025 + .0150 * smooth(0, .8, np.array(t))); f = .55 * np.sin(17 * wob + ph[2] + .9 * t) + .30 * np.sin(29 * wob + ph[3] - 1.4 * t) + .20 * np.sin(9 * wob + ph[4] + 2 * t); fr = np.exp(-(np.minimum(th, 2 * np.pi - th) / .33) ** 2) * front; f = f * (1 - .8 * fr) + fr * (1.1 * np.sin(np.where(th > np.pi, th - 2 * np.pi, th) * 42) + .9); r = R[j] + amp * f
            rowsP.append(c + D * r[:, None] + [0, y, 0] + np.c_[np.zeros(n), .010 * np.sin(5 * th + ph[1]) * t ** 3 - .03 * fr * t ** 4, np.zeros(n)]); shade = 1 + .16 * f * min(1, t * 2.5); edge = 0; cols.append((lin(color) * (1 - edge) + lin(border) * edge)[None] * shade[:, None])
        band = [r + D * .004 for r in rowsP[-4:]]; band.append(band[-1] * [.985, 1, .985] + [0, .012, 0]); rowsP, cols = rowsP[:-2], cols[:-2]; P, T = self.grid(rowsP); O = np.tile(D, (len(rowsP), 1)); y = P[:, 1]; kn = self.J['shinL'][1]; W = np.zeros((len(P), len(NAME))); side = smooth(-.07, .07, P[:, 0]); th_ = smooth(self.J['hips'][1] + .07, self.J['thighL'][1] - .10, y); sh = smooth(kn + .06, kn - .08, y); i = NAME.index
        W[:, i('hips')] = 1 - th_; W[:, i('thighL')] = th_ * side * (1 - sh); W[:, i('thighR')] = th_ * (1 - side) * (1 - sh); W[:, i('shinL')] = th_ * side * sh; W[:, i('shinR')] = th_ * (1 - side) * sh; self.add('dhoti', 'cloth', P, self.outward(P, T, O), np.concatenate(cols), W=W); Pb, Tb = self.grid(band); self.add('hem', 'cloth', Pb, self.outward(Pb, Tb, np.tile(D, (5, 1))), lin(border), W=self.near(Pb, W, P)) # 下摆的边另外一条，减面后颜色不糊
        L, O = self.loop(self.torso | self.legs, [0, top - .004, c[2]], [0, 1, .06], 72, .012); self.ring('sash', 'cloth', L, O, .015 + .003 * np.sin(np.arange(72) * .9), lin(border), 7); L2 = L - [0, .019, 0]; self.ring('sash', 'cloth', L2 + O * .003, O, .012 + .003 * np.sin(np.arange(72) * 1.3 + 2), lin(border) * .85, 6)
        for s, x, l in ((1, .05, .40), (-1, .075, .33)): # 前面垂下的两条带头
            m = 16; t = np.linspace(0, 1, m); r0 = self.J['hips'][2] + np.interp(t, [0, 1], [R[0][0] + .022, R[min(rows - 1, int(l / (top - hem) * rows))][0] + .034]); A = np.c_[x + .012 * np.sin(t * 7 + s), top - .01 - l * t, r0]; rows_ = [A + [d * (.016 + .014 * t[:, None] * 1)[:, 0].mean() * 1.0, 0, .006 * np.cos(d * 6)] for d in np.linspace(-1, 1, 7)]; P, T = self.grid(rows_, False); self.add('tail', 'cloth', P, self.outward(P, T, np.tile([0, 0, 1.], (len(P), 1))), lin(border), W=self.near(P, W, np.concatenate(rowsP)))
    def near(self, P, W, src): d, i = cKDTree(src).query(P, k=4); w = 1 / (d + .003); return (W[i] * w[..., None]).sum(1) / w.sum(1, keepdims=True)
    # 短上衣：沿着身体往外鼓一层，下摆掖进腰里，圆领，袖子到上臂；边上沉进皮肤，领口、袖口就是一条干净的线。盖住的皮肤拿掉
    def tunic(self, color, border, sleeve=.5, kind='cloth', deep=.055, out=.0125):
        J, P, N = self.J, self.P, self.N; f = np.minimum(P[:, 1] - (J['hips'][1] + .030), .5); col = np.zeros(len(P)); nk = J['neck']; r = np.hypot(P[:, 0], P[:, 2] - nk[2]); front = smooth(-.02, .05, P[:, 2] - nk[2]); line = nk[1] - .004 - deep * front * np.exp(-(P[:, 0] / .062) ** 2) - .10 * np.clip(abs(P[:, 0]) - .05, 0, 1); near = abs(P[:, 0]) < .13; f = np.where(near, np.minimum(f, line - P[:, 1]), f)
        for S in 'LR':
            A, B = J['arm' + S], J['fore' + S]; d = B - A; L = np.linalg.norm(d); w = self.W; side = w[:, [NAME.index(n + S) for n in ('arm', 'fore', 'hand', 'fing', 'tips', 'thumb')]].sum(1) > .5; f = np.where(side, np.minimum(f, sleeve * L - (P - A) @ d / L), f)
        f = np.where(self.head, -1, f); m = f > -.012; keep = m[self.T].all(1); ids, inv = np.unique(self.T[keep], return_inverse=True); q, g = P[ids], f[ids]; fold = .55 * np.sin(q[:, 1] * 95 + 9 * q[:, 0] + 3 * np.sin(q[:, 0] * 30)) + .45 * np.sin(q[:, 0] * 88 + q[:, 1] * 22); low = smooth(J['chest'][1] + .06, J['hips'][1] + .06, q[:, 1]); lift = -.004 + (out + .004 + (.0014 + .0050 * low) * fold) * smooth(-.004, .010, g); hem = np.zeros((len(q), 1))
        self.add('tunic', kind, q + self.N[ids] * lift[:, None], inv.reshape(-1, 3), (lin(color) * (1 - hem) + lin(border) * hem) * (1 + (.10 + .16 * low) * fold)[:, None], W=self.W[ids]); b = next(k for k in self.parts if k['name'] == 'body'); b['ix'] = b['ix'][~(f[b['ix']] > .035).all(1)]; self.dress = True
        for S in 'LR': A, B = J['arm' + S], J['fore' + S]; L, O = self.loop(self.W[:, [NAME.index('arm' + S), NAME.index('clav' + S)]].sum(1) > .5, A + (B - A) * (sleeve - .03), B - A, 40, out + .001, .012); self.ring('cuff', kind, L, O, .0075, lin(border), 6)
    # 璎珞：从颈后绕过来、垂在胸前的一长串，贴着衣服走；几处坠宝石，最下面一颗大的
    def garland(self, wide, deep, bead=.017, r=.0062, gem=0xc8452f, out=.020):
        nk, ch = self.J['neck'], self.J['chest']; K = np.array([[0, nk[1] + .012, nk[2] - .075], [.058, nk[1] + .006, nk[2] - .03], [wide * .92, nk[1] - .055, nk[2] + .06], [wide, nk[1] - .05 - deep * .42, ch[2] + .14], [wide * .62, nk[1] - .05 - deep * .80, ch[2] + .15], [0, nk[1] - .05 - deep, ch[2] + .15]]); K = np.concatenate([K, (K * [-1, 1, 1])[-2:0:-1]]); n = len(K); q = []
        for i in range(n):
            a, b, c, d = K[i - 1], K[i], K[(i + 1) % n], K[(i + 2) % n]
            for t in np.arange(14) / 14: q.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
        q = np.array(q); over = np.concatenate([np.zeros((0, 3)), *[k['p'] for k in self.parts if k['name'] == 'shawl']]); base = self.trunk; X, NX = self.P[base], self.N[base]; tree = cKDTree(X)
        for _ in range(4): d, i = tree.query(q, k=5); w = 1 / (d + .003); w /= w.sum(1, keepdims=True); c = (X[i] * w[..., None]).sum(1); m = unit((NX[i] * w[..., None]).sum(1)); q = c + m * out; s = cKDTree(over) if len(over) else None; e = np.zeros(len(q)) if s is None else np.array([max([0, *(((over[h] - a) @ b) + .010 for h in g)]) for a, b, g in zip(q, m, s.query_ball_point(q, .030))]); q = q + m * np.minimum(.03, (np.roll(e, 1) + e + np.roll(e, -1)) / 3)[:, None]; q = (np.roll(q, 1, 0) + 2 * q + np.roll(q, -1, 0)) / 4
        self.ring('garland', 'gold', q, m, r, lin(0xf0c050), 6, bead); k = 14 * 5
        for j, s in ((k, 1.), (k - 22, .62), (k + 22, .62), (k - 36, .5), (k + 36, .5)): p, o = q[j % len(q)], m[j % len(q)]; self.ball('pendant', 'gold', p + o * .004 - [0, .010 * s, 0], .026 * s, lin(0xe6b450), 'chest', 12, (1, 1.15, .5)); self.ball('pendant', 'gem', p + o * (.004 + .011 * s) - [0, .010 * s, 0], .0145 * s, lin(gem if s == 1 else 0x2f8f78), 'chest', 10, (1, 1.2, .7))
    def bare(self, low): b = next(k for k in self.parts if k['name'] == 'body'); y = self.P[:, 1]; hide = self.legs & (y < self.J['hips'][1] + .02) & (y > low); b['ix'] = b['ix'][~hide[b['ix']].all(1)] # 长裙里看不见的腿不画
    # 冠两边垂下的宝缯
    def ribbons(self, color, edge):
        e, k = self.e, self.k
        for s in (1, -1):
            m = 20; t = np.linspace(0, 1, m); A = np.c_[s * (.088 * k + .030 * np.sin(t * 2.4) + .012 * t), e[1] + .060 * k - .30 * t, e[2] - .100 * k - .050 * np.sin(t * 3)]; rows = [A + np.c_[np.full(m, .004 * np.sin(d * 3)), 0 * t, d * (.013 + .012 * t)] for d in np.linspace(-1, 1, 7)]; P, T = self.grid(rows, False); c = (abs(np.repeat(np.linspace(-1, 1, 7), m)) > .8)[:, None]; self.add('ribbon', 'cloth', P, self.outward(P, T, np.tile([s, 0, 0.], (len(P), 1))), lin(color) * (1 - c) + lin(edge) * c, W='head')
    # 斜搭左肩的长巾：一个斜的平面切过上身，前后各一道
    def shawl(self, color, border, wide=.15, rows=13):
        s, h = self.J['armL'], self.J['hips']; a, b = np.array([s[0] * .70, s[1] + .02, s[2]]), np.array([-.17, h[1] + .10, h[2]]); n = unit(np.cross(b - a, [0, 0, 1.])); R, C, last = [], [], None; mask = self.trunk
        for j in range(rows): t = j / (rows - 1) - .5; L, O = self.loop(mask, (a + b) / 2 + n * t * wide * (1.0), n, 110, (.023 if getattr(self, 'dress', False) else .010) + .005 * np.sin(j * 2.3) + .004 * (j % 2), .022, a + [0, .05, 0]); R.append(L); e = abs(t) > .41; C.append(np.tile(lin(border if e else color) * (1 + .16 * np.sin(j * 2.3)), (110, 1))); last = O
        P, T = self.grid(R); self.add('shawl', 'cloth', P, self.outward(P, T, np.tile(last, (rows, 1))), np.concatenate(C))
        m = 26; t = np.linspace(0, 1, m); back = a + np.array([.0, -.02, -.115]); A = back + np.c_[.02 * np.sin(t * 4), -.62 * t, -.055 * np.sin(np.clip(t * 1.4, 0, 1) * np.pi) - .02 * t]; q = [A + np.c_[np.full(m, d * .075), 0 * t, .012 * np.cos(d * 9 + t * 2)] for d in np.linspace(-1, 1, 15)]; P, T = self.grid(q, False); c = np.where((np.repeat(np.linspace(-1, 1, 15), m) ** 2 > .78) | (np.tile(t, 15) > .93), 1., 0)[:, None]; self.add('shawl', 'cloth', P, T, lin(color) * (1 - c) + lin(border) * c, W=np.eye(len(NAME))[np.full(len(P), NAME.index('chest'))]) # 搭到背后垂下的一头
    def turban(self, color, band, knot=1):
        e, k = self.e, self.k; c = np.array([0, e[1] + .050 * k, e[2] - .085 * k]); rng = np.random.default_rng(3); H = self.head
        for i in range(9): t = i / 8; tilt = [.30 * np.sin(i * 2.1), 1, -.30 + .18 * np.cos(i * 1.7)]; L, O = self.loop(H & (self.P[:, 1] > e[1] - .02), c + [0, (.004 + .062 * t) * k, 0], tilt, 56, .012 + .010 * np.sin(t * 3.1), .014); a = np.arange(56) / 56 * 2 * np.pi; self.ring('turban', 'cloth', L, O, (.0165 + .0030 * np.sin(a * 2 + i)) * k, lin(color if i % 4 else band) * (.90 + .05 * (i % 3)), 7, W='head')
        self.ball('turban', 'cloth', c + [0, .058 * k, -.004], .083 * k, lin(color) * .8, 'head', 16, (.95, .62, 1.12)); self.ball('knot', 'cloth', c + [.030 * knot, .098 * k, .070 * k], .040 * k, lin(color), 'head', 14, (1.1, .85, .9)); self.ball('gem', 'gold', c + [.030 * knot, .098 * k, .108 * k], .010 * k, lin(0xe2b04c), 'head', 8)
    def crown(self, tall=1.30): # tall：冠瓣多高
        e, k = self.e, self.k; G = lin(0xe6b450); c = np.array([0, e[1] + .062 * k, e[2] - .085 * k]); n = 96; L, O = self.loop(self.head & (self.P[:, 1] > e[1]), c, [0, 1, -.16], n, .013, .014, c + [0, 0, .2]); a = np.arange(n) / n * 2 * np.pi; a = np.where(a > np.pi, a - 2 * np.pi, a)
        h = .030 + tall * (.082 * np.exp(-(a / .40) ** 4) * (1 - .16 * np.minimum(1, abs(a / .40)) ** 2) + .058 * np.exp(-((abs(a) - .98) / .34) ** 4) * (1 - .3 * abs((abs(a) - .98) / .34)) + .036 * np.exp(-((abs(a) - 1.78) / .30) ** 4)); rows, cols = [], [] # 一圈冠箍，前面三瓣高起来
        for t in np.linspace(0, 1, 9): rows.append(L + O * (.002 + .010 * t * (h[:, None] / .09)) + np.c_[np.zeros(n), h * t * k * 1.0, np.zeros(n)]); cols.append(np.tile(G * (.75 + .35 * (t > .9)), (n, 1)))
        P, T = self.grid(rows); self.add('crown', 'gold', P, self.outward(P, T, np.tile(O, (9, 1))), np.concatenate(cols), W='head'); self.add('crown', 'gold', P - np.tile(O, (9, 1)) * .003, self.outward(P, T, np.tile(O, (9, 1)))[:, ::-1], np.concatenate(cols) * .6, W='head')
        self.ring('crown', 'gold', L, O, .0062, G, 6, .012, 'head'); self.ring('crown', 'gold', L + [0, .020 * k, 0] + O * .004, O, .0045, G, 6, W='head')
        for x, q, col in ((0, .078, 0x2a6fbe), (.95, .056, 0xc8452f), (-.95, .056, 0xc8452f), (1.65, .030, 0x4fae8b), (-1.65, .030, 0x4fae8b)): i = int(np.argmin(abs(a - x))); self.ball('gem', 'gem', L[i] + O[i] * .011 + [0, q * k, 0], .0095, lin(col), 'head', 10, (1, 1.3, .8))
    def jewels(self, rich=True):
        G = lin(0xe6b450); ch, nk = self.J['chest'], self.J['neck']; body = self.trunk & (self.W[:, NAME.index('neck')] < .75); front = lambda y, tilt, **k: self.loop(body, [0, y, ch[2] + .03], [0, 1, tilt], 90, .006, .018)
        if rich:
            near = lambda w: (self.trunk | self.head) & (abs(self.P[:, 0]) < w); L, O = self.loop(near(.088), [0, nk[1] - .016, nk[2] + .01], [0, 1, .55], 80, .009, .016); self.ring('necklace', 'gold', L, O, .0072, G, 6, .015)
            i = int(np.argmax(L[:, 2] - abs(L[:, 0]) * 3)); self.ball('pendant', 'gold', L[i] + O[i] * .005 - [0, .022, 0], .020, G, 'chest', 12, (1, 1.2, .45)); self.ball('pendant', 'gem', L[i] + O[i] * .013 - [0, .022, 0], .010, lin(0xc8452f), 'chest', 10, (1, 1.2, .6))
        for s, S in ((1, 'L'), (-1, 'R')):
            for a, b, t, m, r in (('arm', 'fore', .42, 'arm', .0085), ('fore', 'hand', .88, 'fore', .0070)) if rich else (('fore', 'hand', .88, 'fore', .0060),):
                A, B = self.J[a + S], self.J[b + S]; mask = self.W[:, NAME.index(m + S)] > .5; L, O = self.loop(mask, A + (B - A) * t, B - A, 40, .003, .012); self.ring('bangle', 'gold', L, O, r, G, 6, .010 if rich else 0)
                if rich and a == 'arm': i = int(np.argmax(O @ unit(np.array([s, .1, .8])))); self.ball('bangle', 'gem', L[i] + O[i] * .009, .010, lin(0x3f7fbd), 'arm' + S, 10, (1, 1.3, 1))
            ear = self.P[self.head & (s * self.P[:, 0] > .068 * self.k) & (self.P[:, 1] > self.e[1] - .060 * self.k) & (self.P[:, 2] < self.e[2] - .072 * self.k)]; lobe = ear[np.argmin(ear[:, 1])]; self.ball('ring', 'gold', lobe + [s * .003, -.008, .001], .013 if rich else .009, G, 'head', 10, (.55, 1.1, 1.1))
    def save(self, folder):
        out = dict(bones=[[n, p, *self.J[n].round(5).tolist()] for n, p, _ in BONES], names=NAME, eye=self.e.round(5).tolist(), parts=[])
        for q in self.parts: w = np.where(q['w'] < .02, 0, q['w']); out['parts'].append(dict(name=q['name'], kind=q['kind'], p=q['p'].round(5).ravel().tolist(), n=q['n'].round(3).ravel().tolist(), ix=np.asarray(q['ix']).ravel().tolist(), c=np.clip(q['c'], 0, 1).round(4).ravel().tolist(), bone=[[[NAME[i], round(float(r[i]), 3)] for i in np.nonzero(r)[0]] for r in w]))
        json.dump(out, open(os.path.join(folder, f'man-{self.key}.json'), 'w')); print(self.key, {n: sum(len(q['ix']) for q in self.parts if q['name'] == n) for n in dict.fromkeys(q['name'] for q in self.parts)})
if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8'); base = Base(sys.argv[1])
    m = Man(base, 'drown'); m.body(MEN['drown']['skin'], beard=.55); m.hair(.013, bun=(-.030, .0, .036), low=-.085); m.dhoti(m.J['hips'][1] + .055, m.J['shinL'][1] + .015, 0xcdbb98, 0x9a6a48, .015, .7, seed=1, front=.6); m.save(sys.argv[2])
    m = Man(base, 'king'); m.body(MEN['king']['skin'], beard=0.); m.hair(.010, bun=(.014, .040, .043)); m.tunic(0xa62a1e, 0xe0ac44, .34); m.dhoti(m.J['hips'][1] + .06, m.J['footL'][1] + .10, 0x2f62a0, 0xe0ac44, .075, 1.15, seed=2); m.shawl(0x2f8f78, 0xe8c060, .11); m.bare(m.J['footL'][1] + .22); m.crown(); m.ribbons(0xf0e4c8, 0xc8452f); m.jewels(); m.garland(.088, .20); m.save(sys.argv[2])
    m = Man(base, 'guard'); m.body(MEN['guard']['skin'], beard=.35); m.tunic(0xd8d8d8, 0xffffff, .60, 'dyed', .035, .0115); m.dhoti(m.J['hips'][1] + .055, m.J['shinL'][1] - .16, 0xdcccae, 0x3f8a70, .055, 1., seed=3); m.turban(0xe4d6bc, 0xb0563a); m.jewels(False); m.save(sys.argv[2])
