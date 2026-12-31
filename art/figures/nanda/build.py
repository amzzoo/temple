# 静山寺 · 贫女难陀（祇园夜里「一盏灯」，docs/sutra/places/jeta.md）：成年女子跪坐合掌，旧棉布衣，打补丁，头肩披一幅旧布。
#   python art/figures/base/fetch.py <新的空文件夹>; python art/figures/deva/fetch_female.py <同一个文件夹>   # 只下数据（CC0）
#   python -B art/figures/nanda/build.py <那个文件夹> <工作目录>                                          # 写 public/models/figure-nanda.bin，几分钟
# 身体、脸、手：和天人同一套（../deva/deva.py，MakeHuman CC0），参数另调，瘦、有眼袋；眉眼唇照天人的画法写成顶点色。
# 裙和披布用比丘僧衣的布料模拟（../bhikkhu/cloth.py）垂在跪着的身上。长相、衣样、补丁都是设计；经文只说「貧窮孤獨」。
import json, os, struct, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
sys.path[:0] = [os.path.join(HERE, '..', d) for d in ('deva', 'bhikkhu', 'base')]
import deva, attire, draft, cloth, rig, sheet
from person import normals
from rig import B, BONES, smooth

folder, work = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2]); os.makedirs(work, exist_ok=True)
deva.PEOPLE['nanda'] = {**deva.PEOPLE['woman'], 'age': 37, 'muscle': .36, 'weight': .27, 'race': {'caucasian': 5.4, 'african': 2.6, 'asian': 1.4}, 'ideal': 0,
    'eyes/eye-bag': .40, 'cheek/cheek-volume': -.40, 'cheek/cheek-bones': .30, 'mouth/mouth-angles': -.02, 'nose/nose-scale-horiz': .12, 'nose/nose-hump': .12, 'nose/nose-greek': 0,
    'mouth/mouth-lowerlip-volume': .12, 'mouth/mouth-upperlip-volume': .08, 'mouth/mouth-scale-horiz': -.12, 'eyes/eye-scale': .95}
deva.KIN['nanda'] = 'woman'
o = deva.build(folder, 0., 'nanda')['nanda']; b = deva.Both(folder); n0 = len(b.V)
on = np.isin(b.G, ['body', 'helper-l-eye', 'helper-r-eye']); F0 = b.F[on]; J = o['J']; W = attire.weights(o)
# 天人的份量没有腿（裙是另做的）；跪下要用腿：腰以下换成比丘那套腿和脚的份量
Vr = o['V0']; low_ = smooth(1.02, .90, Vr[:, 1])[:, None] * (o['arm'] < .3)[:, None]; WL = rig.weights('legs', Vr)
for s_, m_ in (('L', 1), ('R', -1)):
    ft = (Vr[:, 1] < .12) & (Vr[:, 0] * m_ > 0); WL[ft] = rig.weights('foot', Vr[ft] * [m_, 1, 1], s_)
W = W * (1 - low_) + WL * low_

def unit(v): return v / (np.linalg.norm(v) + 1e-12)
def rot(axis, a): return rig.rot(axis, a)
def between(a, c): a, c = unit(a), unit(c); v = np.cross(a, c); d = a @ c; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + d)
def frame(a, n): a = unit(a); n = unit(n - a * (n @ a)); return np.array([a, n, np.cross(a, n)]).T
X = (1, 0, 0)

# ---- 跪坐、合掌、低头看灯（+x 是她的左手，+z 朝前）----
R = [np.eye(3) for _ in BONES]; P = np.array(J, float)
def child(n, parent, r): i, p = B[n], B[parent]; P[i] = P[p] + R[p] @ (J[i] - J[p]); R[i] = r
thigh = {}
for s, m in (('L', 1), ('R', -1)):
    hip, knee, ankle = J[B['thigh' + s]], J[B['shin' + s]], J[B['foot' + s]]; L1, L2 = np.linalg.norm(knee - hip), np.linalg.norm(ankle - knee)
    nk = np.array([m * .095, .070, .0]); nh = nk + np.array([-m * .01, .15, -np.sqrt(L1 ** 2 - .15 ** 2 - .0001)]); na = np.array([m * .085, .060, -np.sqrt(L2 ** 2 - .012)])
    thigh[s] = (nh, nk, na)
P[0] = (thigh['L'][0] + thigh['R'][0]) / 2 - ((J[B['thighL']] + J[B['thighR']]) / 2 - J[0]); R[0] = rot(X, .04)
child('spine', 'pelvis', rot(X, .09)); child('chest', 'spine', rot(X, .13)); child('neck', 'chest', rot(X, .30)); child('head', 'neck', rot(X, .40))
for s, m in (('L', 1), ('R', -1)):
    nh, nk, na = thigh[s]; hip, knee, ankle = J[B['thigh' + s]], J[B['shin' + s]], J[B['foot' + s]]
    P[B['thigh' + s]] = nh; R[B['thigh' + s]] = between(knee - hip, nk - nh); P[B['shin' + s]] = nk; R[B['shin' + s]] = between(ankle - knee, na - nk)
    child('foot' + s, 'shin' + s, rot(X, 1.45)); child('toe' + s, 'foot' + s, rot(X, 1.45))
    child('skirtU' + s, 'pelvis', R[B['thigh' + s]]); child('skirtL' + s, 'skirtU' + s, R[B['shin' + s]])
    a, e, h = J[B['arm' + s]], J[B['fore' + s]], J[B['hand' + s]]; L1, L2 = np.linalg.norm(e - a), np.linalg.norm(h - e)
    child('arm' + s, 'chest', np.eye(3)); S = P[B['arm' + s]]; goal = np.array([m * .020, S[1] - .175, S[2] + .235])
    d = goal - S; D = min(np.linalg.norm(d), (L1 + L2) * .99); d = unit(d); x = (L1 ** 2 - L2 ** 2 + D * D) / (2 * D); hh = np.sqrt(max(L1 ** 2 - x * x, 0)); pole = np.array([m * .55, -.8, -.1]); pole = unit(pole - d * (pole @ d))
    E = S + d * x + pole * hh; G = S + d * D
    R[B['arm' + s]] = between(e - a, E - S); child('fore' + s, 'arm' + s, between(h - e, G - E))
    # 手：指头朝上偏前，两掌相对
    finger = unit(J[B['fing' + s]] - h); thumb = J[B['thumb' + s]] - h; palm = unit(np.cross(finger, thumb)); palm *= -np.sign(palm[0] * m) or 1
    Rh = frame(np.array([0, .86, .50]), np.array([-m, 0, 0.])) @ frame(finger, palm).T
    child('hand' + s, 'fore' + s, Rh); P[B['hand' + s]] = G
    Rf = R[B['fore' + s]]; child('wrist' + s, 'fore' + s, Rf @ between(finger, finger)); 
    for n in ('fing', 'tip', 'thumb'): child(n + s, 'hand' + s if n != 'tip' else 'fing' + s, Rh)
    child('drape' + s, 'fore' + s, Rf)
M = np.stack([np.c_[R[i], P[i] - R[i] @ J[i]] for i in range(len(BONES))])
Vp, Np = rig.skin(M, W, o['V'], o['N'])
low = Vp[:n0][np.unique(F0), 1].min(); Vp[:, 1] = np.maximum(Vp[:, 1] + (.006 - max(low, -.05)), .006); lift = .006 - max(low, -.05)

# ---- 分部位 ----
V0 = o['V0']; used = np.unique(F0)
wsum = lambda *n: sum(W[:, B[k + s]] for k in n for s in 'LR')
head = W[:, B['head']] + W[:, B['neck']]; hand = wsum('hand', 'fing', 'tip', 'thumb'); legs = wsum('thigh', 'shin', 'foot', 'toe'); eye = o['eye'] > .5
along = np.zeros(len(V0))
for s, m in (('L', 1), ('R', -1)):
    e, h = J[B['fore' + s]], J[B['hand' + s]]; t = ((o['V'] - e) @ (h - e)) / ((h - e) @ (h - e)); along = np.maximum(along, np.where(wsum('fore', 'wrist') > .4, t * (o['V'][:, 0] * m > 0), 0))
skin = (head > .45) | (hand > .45) | (along > .55) | eye
def tris(F): return np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
SF = F0[skin[F0].all(1) & ~((head[F0] > .9) & (o['H'][F0][:, :, 2] < -.015) & (o['H'][F0][:, :, 1] > -.01)).all(1)]   # 后脑在披布里，不存
BF = F0[~skin[F0].all(1) & (legs[F0] < .5).all(1)]

def lin(h): c = np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)]) / 255; return ((c + .055) / 1.055) ** 2.4
rng = np.random.default_rng(7)
def noise3(p, f): q = np.floor(p * f).astype(np.int64); h = (q[:, 0] * 73856093 ^ q[:, 1] * 19349663 ^ q[:, 2] * 83492791) & 1023; return h / 1023 - .5

# ---- 脸和手的颜色：天人那一套画法（眉、眼线、眼白、唇、发际），肤色换成南亚的棕色 ----
H = o['H'][:n0]; col = np.tile(lin('a56a4a'), (n0, 1)); px = .0008
L = draft.landmarks(o); hi = np.where(head[:n0] > .5)[0]
col[hi] = draft.paint(H[hi], o['N'][:n0][hi], o['eye'][:n0][hi], col[hi], L, 'woman', px)
_, _, hair = draft.hairy(H[hi], o['N'][:n0][hi], col[hi], 'woman', px, False); hair = np.nan_to_num(hair)[:, None]; col[hi] = col[hi] * (1 - hair) + lin('1d1411') * hair
col *= (1 + .07 * noise3(o['V'][:n0], 260))[:, None]
under = np.zeros(n0); ey = L['ball'][1]; q = hi[~eye[:n0][hi]]                  # 眼下一点暗，憔悴
under[q] = np.exp(-((np.abs(H[q, 0]) - L['ball'][0]) / .016) ** 2 - ((H[q, 1] - (ey - .014)) / .006) ** 2) * (H[q, 2] > .05)
col *= (1 - .22 * under)[:, None]

parts = []
def add(p, f, c, nrm=None):
    u, inv = np.unique(f, return_inverse=True); f2 = inv.reshape(f.shape); p2 = p[u]; c2 = c[u] if np.ndim(c) == 2 else np.tile(c, (len(u), 1))
    if nrm is None:
        n = np.zeros_like(p2); fn = np.cross(p2[f2[:, 1]] - p2[f2[:, 0]], p2[f2[:, 2]] - p2[f2[:, 0]])
        for k in range(3): np.add.at(n, f2[:, k], fn)
        n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    else: n = nrm[u]
    parts.append((p2, n, c2, f2))
add(Vp[:n0], tris(SF), col, Np[:n0])

# ---- 上衣：贴着身子的旧布（从身体的面往外推一点）----
TOP = Vp[:n0] + Np[:n0] * .010
tc = np.tile(lin('7d6a55'), (n0, 1)) * (1 + .20 * noise3(o['V'][:n0], 55) + .16 * noise3(o['V'][:n0], 11))[:, None]
tc[(along[:n0] > .46) & (along[:n0] <= .55)] *= .6; tc[(np.abs(V0[:n0, 1] - 1.40) < .012) & (head[:n0] > .05)] *= .65  # 袖口、领边
add(TOP, tris(BF), tc, Np[:n0])

# ---- 布料模拟：裙，然后披布 ----
body = np.zeros(n0, bool); body[used] = True; body &= ~eye[:n0]
nn = 110; ang = np.arange(nn) / nn * 2 * np.pi; D2 = np.stack([np.sin(ang), np.cos(ang)], 1)
def hull(pts, c): q = pts[:, [0, 2]] - c; return np.maximum((q @ D2.T).max(0), .02)
floor = np.stack(np.meshgrid(np.arange(-.62, .62, .008), np.arange(-.80, .46, .008)), -1).reshape(-1, 2); FP = np.c_[floor[:, 0], np.zeros(len(floor)), floor[:, 1]]; FN = np.tile([0., 1., 0.], (len(FP), 1))
lo, hi_ = (-.62, -.05, -.80), (.62, 1.45, .46)
def solid(extra=()):
    Vs = [Vp[:n0][body], TOP[np.unique(BF)], FP] + [e[0] for e in extra]; Ns = [Np[:n0][body], Np[:n0][np.unique(BF)], FN] + [e[1] for e in extra]
    return cloth.solid(np.concatenate(Vs), np.concatenate(Ns), lo=lo, hi=hi_)
def cached(name, make):
    f = os.path.join(work, name + '.npy')
    if not os.path.exists(f): np.save(f, make()); print(name, '好', flush=True)
    return np.load(f)
def sim_skirt():
    wy = (Vp[:n0][body & (np.abs(V0[:n0, 1] - 1.06) < .02) & (o['arm'][:n0] < .1)]); c0 = (wy[:, [0, 2]].max(0) + wy[:, [0, 2]].min(0)) / 2; y0 = wy[:, 1].mean(); r0 = hull(wy, c0) + .016
    lg = Vp[:n0][body & (o['arm'][:n0] < .1) & (V0[:n0, 1] < 1.06)]; c1 = (lg[:, [0, 2]].max(0) + lg[:, [0, 2]].min(0)) / 2; r1 = hull(lg, c1) + .050
    m = 48; S = np.empty((nn, m, 3))
    for j in range(m):
        t = j / (m - 1); k = smooth(0, .55, t); c = c0 + (c1 - c0) * k; r = r0 + (r1 - r0) * np.sqrt(np.clip(t * 1.4, 0, 1)) + .03 * smooth(.6, 1, t)
        r = r * (1 + smooth(.08, .5, t) * (.055 * np.sin(ang * 11 + 1.2) + .03 * np.sin(ang * 23 + 4 * t)))   # 多出来的布，垂下去就是褶
        S[:, j] = np.stack([c[0] + D2[:, 0] * r, np.full(nn, y0 + (.07 - y0) * t), c[1] + D2[:, 1] * r], 1)
    pin = np.zeros((nn, m)); pin[:, :2] = 1; Dg, og = solid()
    return cloth.drape(S, pin, Dg, og, True, 1300, log=False)
skirt = cached('skirt', sim_skirt)

def outward(S, c):                            # 法线朝外
    d = np.gradient(S, axis=0); e = np.gradient(S, axis=1); q = np.cross(e, d); q /= np.linalg.norm(q, axis=2, keepdims=True) + 1e-9
    r = S - c; r[:, :, 1] *= .2; return q if (q * r).sum() > 0 else -q

def sim_veil():
    pts = np.concatenate([Vp[:n0][body], TOP[np.unique(BF)], skirt.reshape(-1, 3)])
    hd = Vp[:n0][body & (head[:n0] > .9)]; top = hd[:, 1].max(); hc = (hd[:, [0, 2]].max(0) + hd[:, [0, 2]].min(0)) / 2; chin = top - .22
    m = 84; ys = np.r_[np.linspace(top + .012, top - .06, 14), np.linspace(top - .066, chin - .08, 30), np.linspace(chin - .09, .28, m - 44)]
    S = np.empty((nn, m, 3)); prev = None
    for j, y in enumerate(ys):
        q = pts[np.abs(pts[:, 1] - y) < .022]
        if y > chin: q = hd[np.abs(hd[:, 1] - y) < .022]
        if len(q) < 8: q = hd[hd[:, 1] > top - .03]
        c = (q[:, [0, 2]].max(0) + q[:, [0, 2]].min(0)) / 2 if y < chin - .08 else hc
        a0 = np.interp(y, [.28, chin - .2, chin - .05, chin + .05, top - .09, top - .035, top], [1.15, .80, .85, .90, .95, .45, .0])  # 前面开多大
        th = np.linspace(a0, 2 * np.pi - a0, nn); d = np.stack([np.sin(th), np.cos(th)], 1)
        r = np.maximum(((q[:, [0, 2]] - c) @ d.T).max(0), .01) + .016
        if j < 3: r = r * (.25 + .28 * j)
        r = r + smooth(chin, chin - .25, y) * (.014 * np.sin(th * 14) + .008 * np.sin(th * 31 + y * 9))
        if prev is not None and y < chin - .02: pr = ((prev - c) * d).sum(1); r = np.maximum(r, pr * .96)
        S[:, j] = np.stack([c[0] + d[:, 0] * r, np.full(nn, y), c[1] + d[:, 1] * r], 1); prev = c + d * r[:, None]
    pin = np.zeros((nn, m)); pin[:, :9] = 1; pin[:4, :40] = 1; pin[-4:, :40] = 1          # 头顶、前缘贴着额鬓
    Dg, og = solid([(skirt.reshape(-1, 3), outward(skirt, skirt.mean((0, 1))).reshape(-1, 3))])
    return cloth.drape(S, pin, Dg, og, False, 1000, log=False)
veil = cached('veil', sim_veil)

def grid_tris(n, m, closed):
    i, j = np.meshgrid(np.arange(n if closed else n - 1), np.arange(m - 1), indexing='ij'); k = (i + 1) % n
    a, b_, c, d = i * m + j, k * m + j, k * m + j + 1, i * m + j + 1
    return np.concatenate([np.stack([a, d, c], -1).reshape(-1, 3), np.stack([a, c, b_], -1).reshape(-1, 3)])
def garment(S, closed, base, patches, step=(2, 2), edge=None):
    n, m, _ = S.shape; Nn = outward(S, S.mean((0, 1)))
    ii = np.arange(0, n, step[0]) if closed else np.unique(np.r_[np.arange(0, n, step[0]), n - 1]); jj = np.unique(np.r_[np.arange(0, m, step[1]), m - 1])
    Q = S[np.ix_(ii, jj)]; p = Q.reshape(-1, 3); c = np.tile(lin(base), (len(p), 1)) * (1 + .20 * noise3(p, 55) + .18 * noise3(p, 12) + .10 * noise3(p, 4))[:, None]
    c *= (.72 + .28 * np.clip(p[:, 1] / .35, 0, 1))[:, None]                     # 下摆沾了土
    if edge: c = c.reshape(len(ii), len(jj), 3); c[:, -2:] = lin(edge); c[:2] = lin(edge); c[-2:] = lin(edge); c = c.reshape(-1, 3)
    add(p, grid_tris(len(ii), len(jj), closed), c, outward(Q, S.mean((0, 1))).reshape(-1, 3))
    for i0, j0, w, h, colr in patches:                                          # 补丁：照那一块布的形状盖上一层，四边一圈针脚
        I = (np.arange(i0 - 1, i0 + w + 2)) % n; K = np.clip(np.arange(j0 - 1, j0 + h + 2), 0, m - 1); Q = S[np.ix_(I, K)] + Nn[np.ix_(I, K)] * .0045
        pc = np.tile(lin(colr), (len(I) * len(K), 1)).reshape(len(I), len(K), 3) * (1 + .18 * noise3(Q.reshape(-1, 3), 90)).reshape(len(I), len(K), 1)
        for rr in (pc[0], pc[-1], pc[:, 0], pc[:, -1]): rr[:] = lin('3e3128')
        pc[::2, 0] = lin('b7a68a'); pc[::2, -1] = lin('b7a68a'); pc[0, ::2] = lin('b7a68a'); pc[-1, ::2] = lin('b7a68a')
        add(Q.reshape(-1, 3), grid_tris(len(I), len(K), False), pc.reshape(-1, 3), Nn[np.ix_(I, K)].reshape(-1, 3))
garment(skirt, True, '86735c', [(6, 22, 9, 8, '6e4a34'), (95, 30, 8, 9, '57564a'), (30, 14, 7, 7, '8d6a42'), (72, 34, 10, 7, '5d4234')], (2, 2))
garment(veil, False, '6d5a4a', [(34, 52, 8, 9, '8a7356'), (72, 62, 9, 8, '524a3c')], (2, 2), edge='4a3a30')

# ---- 缩到 1.56 米的人、写盘 ----
k = 1.56 / o['V'][used, 1].max()
off = 0; F = []
for p, nr, c, f in parts: F.append(f + off); off += len(p)
p = np.concatenate([x[0] for x in parts]) * k; nr = np.concatenate([x[1] for x in parts]); c = np.concatenate([x[2] for x in parts]); F = np.concatenate(F)
assert off < 65536 and np.abs(p).max() < 3.2
glints = []
for m in (1, -1):
    q = np.where(eye[:n0] & (o['V'][:n0, 0] * m > 0))[0]; q = q[np.isin(q, used)]; ctr = (Vp[q].min(0) + Vp[q].max(0)) / 2; r = (Vp[q, 0].max() - Vp[q, 0].min()) / 2
    lamp = np.array([0, .30 / k, .45 / k]); glints.append(((ctr + unit(unit(lamp - ctr) + [0, .25, .7]) * (r + .0012)) * k).round(4).tolist())
face = ((P[B['head']] + [0, lift + .06, .05]) * k).round(3).tolist()
head_ = json.dumps({'verts': off, 'tris': len(F), 'glints': glints, 'face': face}).encode(); head_ += b' ' * (-(4 + len(head_)) % 4)
q = np.round(p * 10000).astype('<i2').tobytes(); q += b'\0' * (-len(q) % 4)
four = lambda a, t: np.concatenate([a, np.zeros((off, 1))], 1).astype(t).tobytes()
out = struct.pack('<I', len(head_)) + head_ + q + four(np.round(nr * 127), 'i1') + four(np.round(np.sqrt(np.clip(c, 0, 1)) * 255), 'u1') + F.astype('<u2').tobytes()
open(os.path.join(ROOT, 'public', 'models', 'figure-nanda.bin'), 'wb').write(out)
print('verts', off, 'tris', len(F), [len(x[3]) for x in parts], 'bytes', len(out), 'box', p.min(0).round(3), p.max(0).round(3), 'face', face, 'glints', glints)
