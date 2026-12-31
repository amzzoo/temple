# 静山寺 · 比丘的骨架（#785）：关节、蒙皮权重、摆姿势。body.py 的细网格 → 权重 → 摆成某一套衣的站姿。画面里的动作在 public/scene3d/bhikkhu-motion.js，骨头的次序两边一样
import numpy as np
from body import J, HM, FA, near

BONES = ['pelvis', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'wristL', 'handL', 'fingL', 'tipL', 'thumbL', 'armR', 'foreR', 'wristR', 'handR', 'fingR', 'tipR', 'thumbR',
         'thighL', 'shinL', 'footL', 'toeL', 'thighR', 'shinR', 'footR', 'toeR', 'skirtUL', 'skirtLL', 'skirtUR', 'skirtLR', 'drapeL', 'drapeR']
B = {n: i for i, n in enumerate(BONES)}
PARENT = {'spine': 'pelvis', 'chest': 'spine', 'neck': 'chest', 'head': 'neck'}
for s in 'LR':
    PARENT.update({f'arm{s}': 'chest', f'fore{s}': f'arm{s}', f'wrist{s}': f'fore{s}', f'hand{s}': f'fore{s}', f'fing{s}': f'hand{s}', f'tip{s}': f'fing{s}', f'thumb{s}': f'hand{s}',
                   f'thigh{s}': 'pelvis', f'shin{s}': f'thigh{s}', f'foot{s}': f'shin{s}', f'toe{s}': f'foot{s}', f'skirtU{s}': 'pelvis', f'skirtL{s}': f'skirtU{s}'})
PARENT['drapeL'] = 'foreL'; PARENT['drapeR'] = 'foreR'
def joints():
    P = {k: np.array(J[k], float) for k in ('pelvis', 'spine', 'chest', 'neck', 'head')}; W = np.array(J['hand'])
    h = lambda p: W + HM.T @ np.array(p)
    L = {'arm': J['arm'], 'fore': J['fore'], 'wrist': (np.array(J['fore']) + J['hand']) / 2, 'hand': J['hand'], 'fing': h((.002, -.090, 0)), 'tip': h((-.009, -.119, .001)), 'thumb': h((-.003, -.033, .026)),
         'thigh': J['thigh'], 'shin': J['shin'], 'foot': J['foot'], 'toe': J['toe'], 'skirtU': J['thigh'], 'skirtL': J['shin']}
    for k, p in L.items(): P[k + 'L'] = np.array(p, float); P[k + 'R'] = np.array(p, float) * [-1, 1, 1]
    P['drapeL'] = P['handL'].copy(); P['drapeR'] = P['handR'].copy(); return np.array([P[n] for n in BONES])
JOINT = joints()
def smooth(a, b, v): t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def chain(names, ts):       # 一串骨头，每一段过渡的 0..1
    w = np.zeros((len(ts[0]), len(BONES))); left = np.ones(len(ts[0]))
    for i, n in enumerate(names):
        t = ts[i] if i < len(ts) else 0.; w[:, B[n]] += left * (1 - t); left = left * t
    return w
def by_arm(V): return smooth(.035, .010, near(4, np.ascontiguousarray(V), HM))
def down(V): A, E = np.array(J['arm']), np.array(J['fore']); u = (E - A) / np.linalg.norm(E - A); a = (V - A) @ u; d = (V - A) - a[:, None] * u; return a + 1.1 * d[:, 0]     # 顺着上臂往下多远
def shoulder(V): return smooth(-.055, .045, down(V))
def trunk_weights(V):       # 躯干、颈、头；肩上和手臂那一件算法一样，接得上
    x, y, z = V.T; s = y + .75 * np.maximum(0, z - .03) * smooth(1.44, 1.50, y) + .25 * np.minimum(0, z + .02); return chain(['pelvis', 'spine', 'chest', 'neck', 'head'], [smooth(.99, 1.10, y), smooth(1.12, 1.27, y), smooth(1.40, 1.485, s), smooth(1.495, 1.565, s)])
def weights(part, V, side='L'):
    m = 1 if side == 'L' else -1; V = V * [m, 1, 1]; x, y, z = V.T
    if part in ('head', 'trunk'):
        w = trunk_weights(V)
        for s, k in (('L', 1), ('R', -1)): Q = V * [k, 1, 1]; f = shoulder(Q) * by_arm(Q) * (V[:, 0] * k > .05) * (y > 1.2); w *= (1 - f)[:, None]; w[:, B['arm' + s]] += f
        return w
    if part == 'legs':
        w = trunk_weights(V); t = smooth(.96, .80, y)[:, None]; k = smooth(.56, .42, y); l = smooth(-.035, .035, x)
        q = np.zeros_like(w)
        for s, a in (('L', l), ('R', 1 - l)): q[:, B['thigh' + s]] = a * (1 - k); q[:, B['shin' + s]] = a * k
        return w * (1 - t) + q * t
    if part == 'foot':
        f = np.clip(smooth(.115, .055, y - .35 * np.maximum(0, z - .01)) + smooth(.03, .06, z), 0, 1); return chain(['shin' + side, 'foot' + side, 'toe' + side], [f, smooth(.095, .130, z)])
    A, E, W = (np.array(J[k]) for k in ('arm', 'fore', 'hand')); u = (E - A) / np.linalg.norm(E - A); a = (V - A) @ u; d = (V - A) - a[:, None] * u
    sh = shoulder(V); q = (V - W) @ HM.T; f = W - E; L = np.linalg.norm(f); t = (V - E) @ f / L
    w = chain([n + side for n in ('arm', 'fore', 'wrist', 'hand')], [smooth(-.035, .035, t), smooth(.06, .20, t), smooth(.012, -.014, q[:, 1])])
    w = trunk_weights(V * [m, 1, 1]) * (1 - sh * by_arm(V))[:, None] + w * (sh * by_arm(V))[:, None]
    # 手指：弯的地方是一条横线；拇指另算
    seg = lambda P, a, b: np.linalg.norm(P - a - np.clip(((P - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)[:, None] * (b - a), axis=1)
    pts = [np.array(p) for p in ((-.007, -.030, .024), (-.017, -.056, .044), (-.0225, -.085, .054), (-.0265, -.108, .0565))]
    dt = np.min([seg(q, pts[i], pts[i + 1]) - r for i, r in enumerate((.012, .0102, .0086))], axis=0); di = np.minimum(seg(q, np.array([0, -.03, .012]), np.array([.0015, -.09, .029])) - .011, seg(q, np.array([.0015, -.09, .029]), np.array([-.02, -.17, .033])) - .0085)
    thumb = smooth(-.004, .005, di - dt) * smooth(-.034, -.052, q[:, 1]); hx = B['hand' + side]
    line = np.interp(q[:, 2], [-.0295, -.011, .009, .029], [-.0800, -.0890, -.0935, -.0900]); pip = np.interp(q[:, 2], [-.033, -.013, .009, .031], [-.111, -.129, -.137, -.129])
    fa = smooth(.007, -.007, q[:, 1] - line) * (1 - thumb); fb = smooth(.006, -.006, q[:, 1] - pip) * (1 - thumb); h = w[:, hx].copy()
    w[:, B['fing' + side]] = h * fa * (1 - fb); w[:, B['tip' + side]] = h * fa * fb; w[:, B['thumb' + side]] = h * thumb; w[:, hx] = h * (1 - fa - thumb)
    return w

def rot(axis, a):
    x, y, z = np.array(axis, float) / np.linalg.norm(axis); c, s = np.cos(a), np.sin(a); C = 1 - c
    return np.array([[c + x * x * C, x * y * C - z * s, x * z * C + y * s], [y * x * C + z * s, c + y * y * C, y * z * C - x * s], [z * x * C - y * s, z * y * C + x * s, c + z * z * C]])
def pose(R):                # R：骨头名 → 相对父骨的转动（在细网格的站姿里看）。回传每根骨的 3×4（点 → 点）和新的关节
    M = np.zeros((len(BONES), 3, 4))
    for i, n in enumerate(BONES):
        r = R.get(n, np.eye(3)); t = JOINT[i] - r @ JOINT[i]; p = PARENT.get(n)
        if p is None: M[i] = np.c_[r, t]
        else: Q = M[B[p]]; M[i] = np.c_[Q[:, :3] @ r, Q[:, :3] @ t + Q[:, 3]]
    return M, np.einsum('bij,bj->bi', M[:, :, :3], JOINT) + M[:, :, 3]
def skin(M, W, V, N=None):
    Q = np.einsum('vb,bij->vij', W, M); P = np.einsum('vij,vj->vi', Q[:, :, :3], V) + Q[:, :, 3]
    if N is None: return P
    n = np.einsum('vij,vj->vi', Q[:, :, :3], N); return P, n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9)
def sides(parts):           # 左边的手脚照到右边；回传 [(名字, 哪边, V, F, N, W)]
    out = []
    for k, (V, F, N) in parts.items():
        out.append((k, 'L', V, F, N, weights(k, V)))
        if k in ('arm', 'foot'): out.append((k, 'R', V * [-1, 1, 1], F[:, ::-1], N * [-1, 1, 1], weights(k, V * [-1, 1, 1], 'R')))
    return out

X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1); D = np.pi / 180
POSES = {  # 每一套衣的站姿：布在这个姿势上垂下来，也在这个姿势上绑骨头
    'work': {'armR': rot(Z, 3 * D), 'armL': rot(Z, -3 * D)},
    'cover': {'armL': rot(X, -16 * D) @ rot(Z, -5 * D), 'foreL': rot(Y, -30 * D) @ rot(X, -74 * D), 'handL': rot(X, 6 * D), 'fingL': rot(Z, -14 * D), 'tipL': rot(Z, -18 * D),
              'armR': rot(X, -16 * D) @ rot(Z, 5 * D), 'foreR': rot(Y, 30 * D) @ rot(X, -74 * D), 'handR': rot(X, 6 * D), 'fingR': rot(Z, 14 * D), 'tipR': rot(Z, 18 * D)},
    'open': {'armL': rot(X, -14 * D) @ rot(Z, -7 * D), 'foreL': rot(Y, -14 * D) @ rot(X, -78 * D), 'handL': rot(X, 8 * D), 'fingL': rot(Z, -38 * D), 'tipL': rot(Z, -50 * D), 'thumbL': rot(Y, 12 * D), 'armR': rot(Z, 2 * D)},
}
