# 静山寺 · 僧衣的起始形状（#785）：照身体外面的轮廓围一张布，再由 cloth.py（Blender 的布料模拟）让它自己垂下来、起褶
import numpy as np
from scipy.spatial import ConvexHull
def smooth(a, b, v): t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def hull(V, y, keep=None, thick=.03):          # 这个高度附近的外轮廓：回传 角度 → 半径（角度从正前往左手 +X 为负、往右手为正，和裹衣的方向一致）
    m = np.abs(V[:, 1] - y) < thick; m = m & keep if keep is not None else m; P = V[m][:, [0, 2]]; P = P[ConvexHull(P).vertices]; return P
def ray(P, a, c=(0, 0)):                      # 从中心往角度 a 走，碰到凸包的距离
    d = np.array([-np.sin(a), np.cos(a)]); best = 0; c = np.array(c)
    for i in range(len(P)):
        p, q = P[i] - c, P[(i + 1) % len(P)] - c; e = q - p; det = d[0] * -e[1] + e[0] * d[1]
        if abs(det) < 1e-12: continue
        t = (p[0] * -e[1] + e[0] * p[1]) / det; u = (d[0] * p[1] - d[1] * p[0]) / det
        if t > 0 and -1e-6 <= u <= 1 + 1e-6: best = max(best, t)
    return best
class Outline:                                # 几个高度的轮廓先算好，中间内插
    def __init__(s, V, keep, ys, n=180):
        s.ys = ys; s.a = np.linspace(-np.pi, np.pi, n + 1); s.r = np.array([[ray(hull(V, y, keep), a) for a in s.a] for y in ys])
    def __call__(s, a, y):
        a = (np.asarray(a) + np.pi) % (2 * np.pi) - np.pi; y = np.clip(y, s.ys[0], s.ys[-1]); fa = (a + np.pi) / (2 * np.pi) * (len(s.a) - 1); i = np.clip(fa.astype(int), 0, len(s.a) - 2); u = fa - i
        fy = np.interp(y, s.ys, np.arange(len(s.ys))); j = np.clip(fy.astype(int), 0, len(s.ys) - 2); v = fy - j
        g = lambda jj: s.r[jj, i] * (1 - u) + s.r[jj, i + 1] * u
        return g(j) * (1 - v) + g(j + 1) * v
def resample(P, n):                           # 一条折线照长度平均取 n 点
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; t = np.linspace(0, d[-1], n); return np.stack([np.interp(t, d, P[:, k]) for k in range(3)], 1)
def corrugate(S, amp, wave, seed=0):          # 沿横向一凹一凸，多出来的布就是褶。S[列, 行, 3]；amp(列 0..1, 行 0..1) 米；wave 米
    rng = np.random.default_rng(seed); n, m, _ = S.shape; d = np.gradient(S, axis=0); e = np.gradient(S, axis=1); N = np.cross(e, d); N /= np.linalg.norm(N, axis=2, keepdims=True) + 1e-9
    C = S.mean((0, 1)); out = S - [C[0], 0, C[2]]; out[:, :, 1] = 0; N *= np.sign((N * out).sum(2, keepdims=True) + 1e-9)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(S[:, m * 2 // 3], axis=0), axis=1))]; k = np.arange(0, L[-1] + 1, .01); f = np.cumsum(.01 * (1 + .45 * np.interp(k, np.linspace(0, L[-1] + 1, 26), rng.uniform(-1, 1, 26))) / wave)
    p = 2 * np.pi * np.interp(L, k, f)[:, None] + .5 * np.sin(np.linspace(0, 5, m))[None]; u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, m), indexing='ij')
    return S + N * (amp(u, v) * (1 + np.sin(p)))[:, :, None]

def skirt(V, body, top=1.045, hem=.150, n=170, m=84):   # 裙：腰上收紧，往下放开；一圈接起来
    O = Outline(V, body, np.linspace(.12, 1.10, 18)); a = np.linspace(-np.pi, np.pi, n, endpoint=False); y = np.linspace(top, hem, m); S = np.empty((n, m, 3))
    r0 = O(a, np.full(n, .92)) + .012
    for j, yy in enumerate(y):
        r = O(a, np.full(n, yy)) + .008 if yy > .92 else r0 + .10 * (.92 - yy) * .35; S[:, j] = np.stack([-np.sin(a) * r, np.full(n, yy), np.cos(a) * r], 1)
    return corrugate(S, lambda u, v: .004 + .018 * smooth(.05, .5, v), .090, 3)

START = -98                                   # 起头藏在左臂里面
def robe_open(V, body, arm, hand, n=272, m=112, hem=.235):
    """袒右：从左胸起，经前胸、右腋下、背，搭上左肩，盖过左臂，边从左前臂垂下来。hand：左腕的位置"""
    D = np.pi / 180; trunk = Outline(V, body, np.linspace(.17, 1.40, 26)); full = Outline(V, body | arm, np.linspace(.17, 1.40, 26)); a = np.linspace(START, 322, n) * D; S = np.empty((n, m, 3))
    # 上边：角度 → 高度、离颈多近
    ka = np.array([-98, -76, -58, -40, -10, 25, 60, 90, 125, 165, 195, 222, 245, 270, 295, 322]) * D
    ty = np.interp(a, ka, [1.215, 1.285, 1.375, 1.400, 1.365, 1.310, 1.250, 1.225, 1.245, 1.320, 1.385, 1.440, 1.476, 1.488, 1.462, 1.410])
    lift = np.interp(a, ka, [.012, .010, .010, .010, .010, .010, .010, .012, .012, .012, .014, .016, .018, .020, .022, .024])
    neck = smooth(188 * D, 228 * D, a)
    for i in range(n):
        out = smooth(205 * D, 250 * D, a[i]); d = np.array([-np.sin(a[i]), 0, np.cos(a[i])]); Y = np.linspace(hem, 1.40, 60); RR = (1 - out) * (trunk(np.full(60, a[i]), Y) + lift[i]) + out * (full(np.full(60, a[i]), Y) + .030); low = np.maximum.accumulate(RR[::-1])[::-1]; RR = np.where(Y < 1.0, np.maximum(RR, (1 - out) * RR + out * low), RR + out * (low - RR)); r = lambda y: np.interp(y, Y, RR)
        top = d * r(ty[i]) if ty[i] < 1.38 else None
        # 肩上的那一段：贴着颈根走
        side = np.array([np.interp(a[i], ka, [.08, .08, .080, .070, 0, 0, 0, 0, 0, 0, .010, .045, .072, .085, .088, .085]), 0, np.interp(a[i], ka, [.08, .08, .085, .10, .11, .1, .1, 0, -.1, -.13, -.128, -.112, -.075, -.015, .045, .088])])
        w = np.clip((ty[i] - 1.37) / .05, 0, 1); T = d * r(min(ty[i], 1.39)) * (1 - w) + side * w; T[1] = ty[i]
        ys = np.linspace(min(ty[i] - .06, 1.36), hem, 40); P = np.array([T] + ([list(T * .45 + d * r(1.385) * .55 + np.array([0, .01, 0]))] if out > .3 else []) + [list(d * r(y) + np.array([0, y, 0])) for y in ys])
        if out > .3: P[1, 1] = 1.445
        S[i] = resample(P, m)
    def amp(u, v): q = START + (322 - START) * u; sh = smooth(200, 262, q); return .003 + .012 * smooth(.10, .6, v) * (1 - sh) + sh * (.002 + .016 * smooth(.0, .5, v))
    return corrugate(S, amp, .080, 11), a, ty
