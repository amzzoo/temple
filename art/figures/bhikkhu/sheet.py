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
def robe_open(V, body, arm, n=272, m=112, hem=.235, cover=False):
    """袒右：从左胸起，经前胸、右腋下、背，搭上左肩，盖过左臂，边从左前臂垂下来。cover：前胸提高到颈根，给通肩用"""
    D = np.pi / 180; trunk = Outline(V, body, np.linspace(.17, 1.40, 26)); full = Outline(V, body | arm, np.linspace(.17, 1.40, 26)); a = np.linspace(START, 322, n) * D; S = np.empty((n, m, 3))
    # 上边：角度 → 高度、离颈多近
    ka = np.array([-98, -76, -58, -40, -10, 25, 60, 90, 125, 165, 195, 222, 245, 270, 295, 322]) * D
    ty = np.interp(a, ka, [1.215, 1.285, 1.375, 1.400, 1.365, 1.310, 1.250, 1.225, 1.245, 1.320, 1.385, 1.440, 1.476, 1.488, 1.462, 1.410])
    if cover: ty = np.where(a < 110 * D, np.interp(a, np.array([-98, -76, -58, -40, -10, 25, 48, 66, 90, 125]) * D, [1.215, 1.285, 1.375, 1.402, 1.395, 1.385, 1.330, 1.262, 1.228, 1.245]), ty)
    kx = [.08, .08, .080, .070, 0, 0, 0, 0, 0, 0, .010, .045, .072, .085, .088, .085]; kz = [.08, .08, .085, .10, .11, .1, .1, 0, -.1, -.13, -.128, -.112, -.075, -.015, .045, .088]
    if cover:                                 # 领口贴着颈根合到前面，背后也不露
        ty = np.where(a > 125 * D, np.interp(a, ka[8:], [1.245, 1.400, 1.432, 1.456, 1.476, 1.486, 1.464, 1.420]), ty); kx = [*kx[:9], -.020, .010, .040, .069, .080, .060, .014]; kz = [*kz[:9], -.122, -.118, -.106, -.075, -.015, .050, .084]
    from scipy.interpolate import PchipInterpolator as Pc
    side_x, side_z = Pc(ka, kx), Pc(ka, kz); ty = np.convolve(np.pad(ty, 6, mode='edge'), np.ones(13) / 13, 'valid')
    lift = np.interp(a, ka, [.012, .010, .010, .010, .010, .010, .010, .012, .012, .012, .014, .016, .018, .020, .022, .024])
    neck = smooth(188 * D, 228 * D, a)
    for i in range(n):
        out = smooth(205 * D, 250 * D, a[i]); Y = np.linspace(hem, 1.40, 60); shut = (26 * D * smooth(284 * D, 322 * D, a[i]) if cover else 0) * smooth(1.13, 1.30, Y); A = a[i] + shut; turn = lambda y: (lambda q: np.array([-np.sin(q), 0, np.cos(q)]))(np.interp(y, Y, A)); d = turn(1.40); RR = (1 - out) * (trunk(A, Y) + lift[i]) + out * (full(A, Y) + .030);   # shut：通肩的前襟在胸前合拢
        low = np.maximum.accumulate(RR[::-1])[::-1]; RR = np.where(Y < 1.0, np.maximum(RR, (1 - out) * RR + out * low), RR + out * (low - RR)); r = lambda y: np.interp(y, Y, RR)
        top = d * r(ty[i]) if ty[i] < 1.38 else None
        # 肩上的那一段：贴着颈根走
        side = np.array([side_x(a[i]), 0, side_z(a[i])])
        w = np.clip((ty[i] - 1.37) / .05, 0, 1) if not (cover and -45 < np.degrees(a[i]) < 60) else 0; T = d * r(min(ty[i], 1.39)) * (1 - w) + side * w; T[1] = ty[i]
        ys = np.linspace(min(ty[i] - .06, 1.36), hem, 40); P = np.array([T] + ([list(T * .45 + d * r(1.385) * .55 + np.array([0, .01, 0]))] if out > .3 else []) + [list(turn(y) * r(y) + np.array([0, y, 0])) for y in ys])
        if out > .3: P[1, 1] = 1.445
        S[i] = resample(P, m)
    def amp(u, v): q = START + (322 - START) * u; sh = smooth(200, 262, q); return .003 + .012 * smooth(.10, .6, v) * (1 - sh) + sh * (.002 + .016 * smooth(.0, .5, v))
    return corrugate(S, amp, .080, 11), a, ty

def mantle(V, body, arm, first=128, **k):
    """通肩的右半边：照袒右盖左臂的那一片，左右照镜子做，从背后左边搭过右肩、盖过右臂"""
    S, a, ty = robe_open(V * [-1, 1, 1], body, arm, **k); on = np.degrees(a) >= first; return S[on] * [-1, 1, 1], a[on], ty[on]
SASH = np.array([  # 掩腋衣绕一圈：上边、下边（左肩 → 前胸 → 右腋下 → 背 → 左肩）。下边塞在裙腰里，左腋下空着
    [(.070, 1.455, -.015), (.126, 1.448, -.015)], [(.060, 1.405, .070), (.124, 1.380, .055)], [(.030, 1.355, .100), (.133, 1.260, .085)], [(-.015, 1.315, .108), (.138, 1.130, .085)], [(-.070, 1.270, .100), (.120, 1.030, .085)], [(-.130, 1.225, .045), (.000, 1.020, .110)],
    [(-.150, 1.212, -.020), (-.115, 1.020, .060)], [(-.125, 1.235, -.080), (-.125, 1.020, -.050)], [(-.060, 1.295, -.120), (-.030, 1.025, -.100)], [(-.005, 1.350, -.125), (.100, 1.035, -.095)], [(.028, 1.400, -.118), (.135, 1.160, -.105)], [(.055, 1.445, -.075), (.128, 1.370, -.085)]])
def sash(push, n=150, m=46):               # push(P)：把点推到身体外面
    from scipy.interpolate import CubicSpline
    k = np.concatenate([SASH, SASH[:1]]); f = CubicSpline(np.arange(len(k)), k, axis=0, bc_type='periodic'); q = f(np.linspace(0, len(SASH), n, endpoint=False)); t = np.linspace(0, 1, m)[None, :, None]; S = q[:, :1] * (1 - t) + q[:, 1:] * t
    S = push(S.reshape(-1, 3)).reshape(n, m, 3); far = 1 - np.exp(-(np.minimum(np.arange(n), n - np.arange(n)) / 14.) ** 2)[:, None, None]; C = corrugate(S, lambda u, v: .001 + .0045 * smooth(.05, .5, v), .052, 5); return push((S + (C - S) * far).reshape(-1, 3)).reshape(n, m, 3)
