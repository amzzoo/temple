# 静山寺 · 白模（art/figures/base/）→ 比丘的身体（#785）：把 MakeHuman 的 CC0 白模对到这副骨架、这个尺寸上，三个年纪同一套面。衣、动作都不用重做
#   parts, info = white.build(<白模数据的文件夹>)   parts：{部位: {V, F, N, W, eye, V35, N35, V65, N65}}，V 是 50 岁；info：{年纪: {白模关节: 位置}}
import os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'base'))
from person import Base, subdivide, normals
import body, rig
from rig import B, BONES, smooth

# 三位成年男僧，南亚面貌。都是调出来的，不照任何一个真实的人
EYES = {'expression/units/caucasian/eye-left-closure': .40, 'expression/units/caucasian/eye-right-closure': .40, 'expression/units/caucasian/mouth-compression': .50}
PEOPLE = {
    35: {'age': 35, 'muscle': .52, 'weight': .42, 'race': {'caucasian': 6, 'african': 2.6, 'asian': 1.4}, 'height': 0, 'ideal': .2, **EYES,
         'head/head-oval': .5, 'mouth/mouth-angles': .30, 'eyes/eye-scale': .15, 'ears/ear-lobe': .45, 'nose/nose-scale-horiz': .15, 'nose/nose-hump': .15, 'mouth/mouth-lowerlip-volume': .2, 'chin/chin-width': -.15, 'eyebrows/eyebrows-trans': .1},
    50: {'age': 50, 'muscle': .56, 'weight': .60, 'race': {'caucasian': 5.4, 'african': 3.4, 'asian': 1.2}, 'height': 0, 'ideal': 0, **EYES,
         'head/head-square': .2, 'head/head-round': .25, 'mouth/mouth-angles': .45, 'eyes/eye-scale': .2, 'ears/ear-lobe': .6, 'nose/nose-scale-horiz': .35, 'nose/nose-width2': .3, 'nose/nose-point': -.2, 'cheek/cheek-volume': .2, 'chin/chin-width': .35, 'mouth/mouth-scale-horiz': .2, 'neck/neck-scale-horiz': .25, 'mouth/mouth-laugh-lines': -.35, 'eyes/eye-bag': .3},
    65: {'age': 68, 'muscle': .44, 'weight': .34, 'race': {'caucasian': 7, 'african': 1.8, 'asian': 1.2}, 'height': 0, 'ideal': 0, **EYES,
         'head/head-rectangular': .35, 'mouth/mouth-angles': .45, 'eyes/eye-scale': .15, 'ears/ear-lobe': .75, 'nose/nose-hump': .45, 'nose/nose-scale-vert': .25, 'nose/nose-point': -.35, 'cheek/cheek-volume': -.55, 'cheek/cheek-bones': .4, 'chin/chin-height': .15, 'forehead/forehead-temple': -.4, 'ears/ear-scale': .3, 'mouth/mouth-laugh-lines': -.5, 'eyes/eye-bag': .55, 'mouth/mouth-upperlip-volume': -.3, 'neck/neck-double': -.2},
}
# 汉地、藏地各处用的两张脸（东亚面貌）：二十出头、七十来岁。底子（50）不动，手脚、衣、哪些面被衣盖住都不用重做，只换两张脸和底子差多少
HAN = {
    35: {'age': 27, 'muscle': .60, 'weight': .42, 'race': {'asian': 9, 'caucasian': .8, 'african': .2}, 'height': 0, 'ideal': .1, **EYES, 'expression/units/caucasian/mouth-compression': .95,
         'head/head-oval': .35, 'head/head-scale-horiz': -.45, 'head/head-scale-vert': .15, 'eyes/eye-epicanthus': -.30, 'ears/ear-lobe': .35, 'nose/nose-hump': .20, 'nose/nose-scale-vert': .15, 'nose/nose-scale-depth': .10, 'mouth/mouth-angles': .10, 'mouth/mouth-scale-horiz': .35, 'mouth/mouth-scale-depth': -.55, 'cheek/cheek-bones': .30, 'cheek/cheek-volume': -.25, 'chin/chin-width': .30, 'chin/chin-height': .20, 'chin/chin-prominent': .45, 'neck/neck-scale-horiz': .15},
    50: PEOPLE[50],
    65: {'age': 74, 'muscle': .46, 'weight': .34, 'race': {'asian': 9, 'caucasian': .8, 'african': .2}, 'height': 0, 'ideal': 0, **EYES, 'expression/units/caucasian/mouth-compression': .95,
         'head/head-rectangular': .35, 'head/head-scale-horiz': -.35, 'eyes/eye-epicanthus': -.15, 'eyes/eye-bag': .55, 'ears/ear-lobe': .85, 'ears/ear-scale': .30, 'nose/nose-width2': .25, 'nose/nose-point': -.20, 'mouth/mouth-angles': .15, 'mouth/mouth-scale-horiz': .25, 'mouth/mouth-upperlip-volume': -.35, 'mouth/mouth-laugh-lines': -.60, 'mouth/mouth-scale-depth': -.45, 'cheek/cheek-bones': .60, 'cheek/cheek-volume': -.60, 'chin/chin-width': .20, 'chin/chin-height': .15, 'chin/chin-prominent': .35, 'forehead/forehead-temple': -.35, 'neck/neck-double': -.25},
}
SETS = {'': PEOPLE, 'han': HAN}
EYE = np.array([.0318, 1.599, .100])                              # 眼珠中心对到这里
def turn(a, b):                                                    # 把 a 转到 b 的最小转动
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def along(u, k): u = u / np.linalg.norm(u); return np.eye(3) + (k - 1) * np.outer(u, u)
def maps(b, V, g):                                                # 每一段骨头：点 → 这副骨架上的点（左边；右边照过去）
    j = lambda n: b.joint(V, n) * g; J = {n: rig.JOINT[B[n]] for n in BONES}; M = {}
    def put(n, A, frm, to): M[n] = np.c_[A, to - A @ frm]
    S, E, H, L, K, T = j('l-shoulder'), j('l-elbow'), j('l-hand'), j('l-upper-leg'), j('l-knee'), j('l-ankle'); ky = (J['armL'][1] - J['thighL'][1]) / (S[1] - L[1])
    put('trunk', np.diag([J['armL'][0] / S[0], ky, 1.]), np.array([0, L[1], S[2]]), np.array([0, J['thighL'][1], J['armL'][2]])); eye = j('l-eye'); put('head', np.eye(3), np.array([0, eye[1], eye[2]]), EYE * [0, 1, 1])
    up = turn(E - S, J['foreL'] - J['armL']); fl = np.linalg.norm; put('arm', up @ along(E - S, fl(J['foreL'] - J['armL']) / fl(E - S)), S, J['armL'])
    f = turn(up @ (H - E), J['handL'] - J['foreL']) @ up; k = along(H - E, fl(J['handL'] - J['foreL']) / fl(H - E)); mid = np.mean([j(f'l-finger-{i}-1') for i in (2, 3, 4, 5)], 0); y = H - mid; size = np.clip(.090 / fl(y), .9, 1.1); y /= fl(y); z = j('l-finger-2-1') - j('l-finger-5-1'); z -= y * (z @ y); z /= fl(z)
    MCP = {i: j(f'l-finger-{i}-1') for i in (2, 3, 4, 5)}; R = body.HM.T @ np.stack([np.cross(y, z), y, z]); d = R @ f.T; u = (J['handL'] - J['foreL']) / fl(J['handL'] - J['foreL']); a = np.arctan2(np.array([d[2, 1] - d[1, 2], d[0, 2] - d[2, 0], d[1, 0] - d[0, 1]]) @ u, 1 + np.trace(d)) * 2
    put('fore', rig.rot(u, a * .25) @ f @ k, E, J['foreL']); put('wrist', rig.rot(u, a * .70) @ f @ k, E, J['foreL']); put('hand', R * size, H, J['handL'])
    for i, c in MCP.items():                                       # 白模的手指张着：四指往中间收拢，剩三成
        q = R @ (j(f'l-finger-{i}-4') - c); n = body.HM[0]; q -= n * (q @ n); a = -body.HM[1]; t = np.arctan2(np.cross(a, q) @ n, a @ q); put(f'f{i}', rig.rot(n, -.7 * t) @ R * size, c, M['hand'][:, :3] @ c + M['hand'][:, 3])
    c = j('l-finger-1-1'); q = R @ (j('l-finger-1-4') - c); to = M['hand'][:, :3] @ c + M['hand'][:, 3]; aim = body.HM.T @ np.array([-.0195, -.078, .0325]); put('f1', turn(q, q / np.linalg.norm(q) * .25 + aim / np.linalg.norm(aim) * .75) @ R * size, c, to)  # 拇指收近一点
    for n, p, q, c in (('thigh', L, K, 'shinL'), ('shin', K, T, 'footL')): put(n, turn(q - p, J[c] - J[n + 'L']) @ along(q - p, fl(J[c] - J[n + 'L']) / fl(q - p)), p, J[n + 'L'])
    toe = j('l-toe-3-1'); put('foot', np.diag([1., J['footL'][1] / T[1], (J['toeL'][2] - J['footL'][2] + .012) / (toe[2] - T[2])]), np.array([T[0], 0, T[2]]), J['footL'] * [1, 0, 1]); return M
GROUP = {'upperarm': 'arm', 'lowerarm01': 'fore', 'lowerarm02': 'wrist', 'wrist': 'hand', 'metacarpal': 'hand', 'finger1': 'f1', 'finger2': 'f2', 'finger3': 'f3', 'finger4': 'f4', 'finger5': 'f5', 'upperleg': 'thigh', 'lowerleg': 'shin', 'foot': 'foot', 'toe': 'foot', 'clavicle': 'trunk', 'shoulder': 'trunk', 'spine': 'trunk', 'pelvis': 'trunk', 'root': 'trunk', 'breast': 'trunk'}
def groups(b):                                                     # 每一点跟着哪几段（左边、右边分开），加起来 1
    G = {}; W = b.weights()
    for n, w in W.items():
        s = n[-1] if n[-2:] in ('.L', '.R') else ''; k = next((v for q, v in GROUP.items() if n.startswith(q)), None)
        if n.startswith('neck'): t = {'neck01': .15, 'neck02': .5, 'neck03': .85}[n[:6]]; G['trunk'] = G.get('trunk', 0) + w * (1 - t); G['head'] = G.get('head', 0) + w * t; continue
        k = k or 'head'; k = k if k in ('trunk', 'head') else k + s; G[k] = G.get(k, 0) + w
    t = sum(G.values()); G = {k: w / np.maximum(t, 1e-9) for k, w in G.items()}; G['head'] = G['head'] + (t < 1e-6); return G
def fit(b, V, G):
    ids = np.unique(b.F[b.G == 'body']); g = 1.72 / np.ptp(V[ids, 1]); M = maps(b, V, g); X = np.c_[V * g, np.ones(len(V))]; P = 0; F = np.diag([-1., 1, 1])
    for k, w in G.items():
        m = M[k[:-1] if k[-1] in 'LR' else k]
        if k[-1] == 'R': m = np.c_[F @ m[:, :3] @ F, F @ m[:, 3]]
        P = P + (X @ m.T) * w[:, None]
    return P

def inside(P, slack=.0015, keep=None):                             # 衣是照原来那个身体垂的：衣盖着的地方，新的身体不能比它胖
    Q = P.copy(); C = body.ctl(); side = np.where(Q[:, 0] < 0, -1., 1.); Q[:, 0] *= side
    for _ in range(4):
        D = np.stack([body.near(k, np.ascontiguousarray(Q), C) for k in (0, 1, 2)], 1); i = D.argmin(1); d = np.clip(D.min(1) - slack, 0, .02) * (1 if keep is None else keep)
        for k in range(3): m = (i == k) & (d > 0); Q[m] -= body.normals(k, np.ascontiguousarray(Q[m]), C) * d[m, None]
    Q[:, 0] *= side; return Q
def even(P, F, k, n):                                              # 在 k 的地方抹匀
    import scipy.sparse as sp
    E = np.concatenate([F[:, [i, (i + 1) % 4]] for i in range(4)]); A = sp.csr_matrix((np.ones(len(E) * 2), (E.T.ravel(), E[:, ::-1].T.ravel())), (len(P), len(P))); A = sp.diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A
    for _ in range(n): P = P + (A @ P - P) * k[:, None] * .5
    return P
def skull(P, k=.70):                                               # 圆颅：发际以上往一个椭球靠，头顶不平、后脑没有棱；耳朵、脸不动
    c = np.array([0, 1.492 + .126, .0]); h = P[:, 1] > 1.492 + .02; side = h & (abs(P[:, 1] - 1.492 - .150) < .008) & (abs(P[:, 2] - c[2]) < .06); top = P[h, 1].max(); mid = h & (abs(P[:, 0]) < .012)
    back = P[mid, 2].min(); brow = P[mid & (abs(P[:, 1] - 1.492 - .150) < .008), 2].max(); c[2] = (back + brow) / 2; R = np.array([np.quantile(abs(P[side, 0]), .97) + .001, top - c[1] + .003, (brow - back) / 2])
    D = P - c; r = np.linalg.norm(D, axis=1) + 1e-9; e = 1 / np.linalg.norm(D / r[:, None] / R, axis=1); y = P[:, 1] - 1.492; z = P[:, 2] - c[2]
    w = k * smooth(-.030, .040, y - np.interp(z, [-.06, .02, .085], [.080, .150, .168])) * (r < .16); return c + D * (1 + w * (e / r - 1))[:, None]
def lobe(P, N):                                                    # 耳垂厚一点
    y = P[:, 1] - 1.492; return P + N * (.0011 * smooth(.074, .080, abs(P[:, 0])) * smooth(.052, .060, y) * smooth(.086, .074, y))[:, None]
def gap(P, T, eye, at):                                            # 眼睛睁开多少：眼珠正前方，上下眼皮之间露出多高（米）
    x = at[0]; Q = P[T]; m = (Q[:, :, 0].min(1) < x) & (Q[:, :, 0].max(1) > x) & (Q[:, :, 2].max(1) > at[2] - .002) & (abs(Q[:, :, 1] - at[1]) < .02).all(1); y = np.linspace(at[1] - .012, at[1] + .010, 441); top = {0: np.full(441, -9.), 1: np.full(441, -9.)}
    for q, e in zip(Q[m], eye[T[m]].min(1) > .5):
        s = [q[i] + (q[j] - q[i]) * (x - q[i, 0]) / (q[j, 0] - q[i, 0]) for i, j in ((0, 1), (1, 2), (2, 0)) if (q[i, 0] - x) * (q[j, 0] - x) < 0]
        if len(s) == 2: a, b = sorted(s, key=lambda p: p[1]); i = (y >= a[1]) & (y <= b[1]); top[int(e)][i] = np.maximum(top[int(e)][i], a[2] + (b[2] - a[2]) * (y[i] - a[1]) / max(b[1] - a[1], 1e-9))
    return (top[1] > top[0]).sum() * (y[1] - y[0])
OPEN = .0044                                                       # 三位的眼都睁这么高：自然低垂
def build(folder, people=PEOPLE):
    b = Base(folder); G = groups(b); on = np.isin(b.G, ['body', 'helper-l-eye', 'helper-r-eye']); S, Q = subdivide(b.F[on], len(b.V)); eye = np.zeros(len(b.V)); eye[np.unique(b.F[np.isin(b.G, ['helper-l-eye', 'helper-r-eye'])])] = 1; X, N, base = {}, {}, None
    fine = {k: np.clip(S @ w, 0, 1) for k, w in G.items()}; hand = sum(fine[k] for k in fine if k[:-1] in ('hand', 'f1', 'f2', 'f3', 'f4', 'f5')); arm = {s: sum(fine[k + s] for k in ('arm', 'fore', 'wrist', 'hand', 'f1', 'f2', 'f3', 'f4', 'f5')) for s in 'LR'}; info = {}
    t3 = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]); ec = S @ eye
    for age, p in people.items():
        lo, hi = 0., .8                                            # 闭多少：两只眼一样，量出来都是 OPEN
        for _ in range(9):
            c = (lo + hi) / 2; P = fit(b, b.shape({**p, **{k: c for k in EYES if 'closure' in k}}), G); o = gap(S @ P, t3, ec, b.joint(P, 'l-eye')); lo, hi = (c, hi) if o > OPEN else (lo, c)
        info[age] = {n: b.joint(P, n) for n in b.at}; Y = S @ P; X[age] = lobe(skull(Y), normals(Y, Q)); print(age, '岁：眼闭', round(c, 3), '睁', round(o * 1000, 2), '毫米', flush=True)
    P = X[50]; keep = (1 - smooth(0, .05, hand)) * smooth(1.50, 1.40, P[:, 1] - .5 * np.maximum(0, abs(P[:, 0]) - .06)) * (P[:, 1] > .40); P = P + even(inside(P, 0., keep) - P, Q, (P[:, 1] > .42) * smooth(.05, .0, hand), 24)  # 往里收多少，收得均匀，表面的起伏还是白模的
    x, h, z = P.T; P = P - normals(P, Q) * (.009 * smooth(.084, .102, x) * smooth(.156, .130, x) * smooth(1.33, 1.37, h) * smooth(1.52, 1.48, h) * smooth(-.09, -.04, z))[:, None]  # 左肩前面凹一点：掩腋衣从这里过，抬手时肩不会把它顶穿；另两套的左肩都在衣里
    x, h, z = P.T; P = P - normals(P, Q) * (.028 * smooth(-.135, -.090, x) * smooth(.105, .060, x) * smooth(1.31, 1.20, h) * smooth(.94, .98, h) * smooth(.0, .05, z))[:, None]  # 肚子哪一套都盖着，收进去一点：弯腰时前面往里凹，减过的大面会顶到布外
    fade = (smooth(1.442, 1.475, P[:, 1]) * (1 - smooth(.066, .086, abs(P[:, 0])) * smooth(1.53, 1.49, P[:, 1])))[:, None]  # 颈根以下三个年纪一样
    X = {a: P + (X[a] - P) * fade if a != 50 else P for a in X}; N = {a: normals(X[a], Q) for a in X}; y = P[:, 1]; ax = abs(P[:, 0]); W = b.weights(); f = lambda *n: S @ sum(w for k, w in W.items() if k.endswith('.L') and any(k.startswith(q) for q in n))
    share = {'fingL': f('finger2-1', 'finger3-1', 'finger4-1', 'finger5-1'), 'tipL': f(*[f'finger{i}-{j}' for i in (2, 3, 4, 5) for j in (2, 3)]), 'thumbL': f('finger1')}; e = S @ eye > .5
    tri = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]); has = lambda v, how=np.all: how(v[tri], 1)
    far = np.maximum(np.where(P[:, 0] > 0, rig.down(P), -1), np.where(P[:, 0] < 0, rig.down(P * [-1, 1, 1]), -1)); armed = arm['L'] + arm['R'] > .5   # 躯干和手臂在上臂接：那里两边都整个跟着手臂走，怎么弯都对得上
    # head 是头、颈和躯干连成一块：分开减面的话，颈根会有一圈看得见的接缝
    cut = {'head': has(y > .99) & ~has(armed & (far > .078)), 'arm': has(armed & (far > .050) & (P[:, 0] > 0)), 'foot': has((y < .40) & (P[:, 0] > 0))}; out = {}
    for k, m in cut.items():
        T = tri[m]; u, T = np.unique(T, return_inverse=True); T = T.reshape(-1, 3); w = rig.weights(k, X[50][u])
        if k == 'arm':
            h = [B[n] for n in ('handL', 'fingL', 'tipL', 'thumbL')]; t = w[:, h].sum(1); w[:, h] = 0; r = 0
            for n, q in share.items(): w[:, B[n]] = t * q[u]; r = r + q[u]
            w[:, B['handL']] = t * np.clip(1 - r, 0, 1); w /= w.sum(1, keepdims=True)
        out[k] = {'V': X[50][u], 'F': T, 'N': N[50][u], 'W': w, 'eye': e[u].astype(float), **{f'{c}{a}': q[a][u] for a in (35, 65) for c, q in (('V', X), ('N', N))}}
    q = b.F[on]; T = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]); T = T[(y[T] > .99).all(1) & ~(armed & (far > .078))[T].all(1)]; u, T = np.unique(T, return_inverse=True); out['head'].update(rawV=X[50][u], rawF=T.reshape(-1, 3), trim=(ax[u] < .055) & (y[u] > 1.492))  # 白模原来的格子：嘴、眼一圈一圈排得好，减面从这里开始
    return out, info
class On:                                                          # 减了面以后的点，落在细网格的哪一片上：拿那里的法线、权重、另外两张脸
    def __init__(self, part): from scipy.spatial import cKDTree; self.p = part; self.t = part['V'][part['F']]; self.k = cKDTree(self.t.mean(1))
    def __call__(self, P):
        _, i = self.k.query(P, 24, workers=2); a, b, c = np.moveaxis(self.t[i], 2, 0); e, f, d = b - a, c - a, P[:, None] - a; dot = lambda u, v: (u * v).sum(-1); ee, ef, ff, de, df = dot(e, e), dot(e, f), dot(f, f), dot(d, e), dot(d, f); q = ee * ff - ef * ef + 1e-18; v = (ff * de - ef * df) / q; w = (ee * df - ef * de) / q; B3 = np.clip(np.stack([1 - v - w, v, w], -1), 0, None); B3 /= B3.sum(-1, keepdims=True)
        H = (B3[..., None] * self.t[i]).sum(2); j = np.linalg.norm(H - P[:, None], axis=2).argmin(1); r = np.arange(len(P)); T = self.p['F'][i[r, j]]; b3 = B3[r, j]; return lambda k: np.einsum('vk,vk...->v...', b3, self.p[k][T])
