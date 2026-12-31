# 静山寺 · 忉利天天人的衣冠（#785）：身体摆成站姿 → 上衣、两层裙、袖、腰带、披帛用 ../bhikkhu/cloth.py 垂下来 → 冠、髻、璎珞、履。依据和哪些是设计见 docs/sutra/figures/trayastrimsa-devas.md
#   python art/figures/deva/attire.py <man|woman> <白模数据的文件夹> <工作目录>      写 <工作目录>/<谁>.npz；布一件一件存着，改了哪件删哪件
import os, sys, time, pickle
import deva, two  # noqa: two 要在 numpy 前面
import numpy as np
from math import sin, cos, pi
import rig, sheet, cloth
from rig import B, BONES, smooth, rot
from person import normals
from draft import tri, grid, clip, wide, blur, ringed, inside, landmarks, RING, DIR
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1); D = pi / 180
STAND = {'armL': rot(X, -10 * D) @ rot(Z, 1 * D), 'foreL': rot(Y, -30 * D) @ rot(X, -68 * D), 'handL': rot(X, 6 * D), 'fingL': rot(Z, -16 * D), 'tipL': rot(Z, -22 * D), 'thumbL': rot(Y, 8 * D),
         'armR': rot(X, -4 * D) @ rot(Z, -1 * D), 'foreR': rot(Y, 14 * D) @ rot(X, -34 * D), 'fingR': rot(Z, 14 * D), 'tipR': rot(Z, 20 * D)}
def weights(o):                                                     # 整个身体跟着哪几根骨头：照改比例以前的位置算
    V, a = o['V0'], o['arm']; T = rig.weights('trunk', V); W = np.zeros_like(T)
    for s, m in (('L', 1), ('R', -1)):
        on = V[:, 0] * m > 0; w = rig.weights('arm', V[on], s); h = [B[n + s] for n in ('hand', 'fing', 'tip', 'thumb')]; t = w[:, h].sum(1); w[:, h] = 0; r = 0
        for n, q in o['share'].items(): w[:, B[n + s]] = t * q[on]; r = r + q[on]
        w[:, B['hand' + s]] = t * np.clip(1 - r, 0, 1); W[on] = w
    W = T * (1 - a)[:, None] + W * a[:, None]; return W / W.sum(1, keepdims=True)
def pose(J, R): keep = rig.JOINT; rig.JOINT = J; r = rig.pose(R); rig.JOINT = keep; return r
def bodice(o):                                                      # 上衣的壳：胸前绷平，肩和胸都在里面。点和身体一一对应
    V, F, arm = o['V'], o['F'], o['arm']; P = deva.monk.even(V, F, np.ones(len(V)), 14); P = P + normals(P, F) * .010; q = V[(arm < .12) & (V[:, 1] > 1.0) & (V[:, 1] < 1.40)]; ys = np.linspace(1.04, 1.40, 40); R = []
    for y in ys[::-1]: r = wide(q[abs(q[:, 1] - y) < .012][:, [0, 2]] + [0, .02]) + .006; R.append(r if not R or y < 1.17 else np.maximum(r, R[-1] - (.0016 if y < 1.31 else 1)))
    R = blur(np.array(R[::-1]), 10); y = np.clip((P[:, 1] - ys[0]) / (ys[-1] - ys[0]), 0, 1) * 39; U = P[:, [0, 2]] + [0, .02]; r = np.linalg.norm(U, axis=1) + 1e-9; t = (np.arctan2(U[:, 1], U[:, 0]) / (2 * pi) % 1) * 160; i, j = np.minimum(y.astype(int), 38), t.astype(int) % 160; fy, ft = y - i, t - t.astype(int); k = (j + 1) % 160
    H = (R[i, j] * (1 - ft) + R[i, k] * ft) * (1 - fy) + (R[i + 1, j] * (1 - ft) + R[i + 1, k] * ft) * fy; g = 1 + smooth(1.39, 1.30, P[:, 1]) * smooth(.45, .1, arm) * (np.maximum(H / r, 1) - 1); P[:, 0] *= g; P[:, 2] = (P[:, 2] + .02) * g - .02; return deva.monk.even(P, F, np.ones(len(P)), 6)
def lapel(W):                                                       # 交领：左襟在上。回传 离领边多远（负的是领口里，露颈）、哪一襟
    x, y, z = W.T; line = lambda s: ((1.476 - y) * .078 + (x * s - .078) * .098) / np.hypot(.078, .098); l, r = line(1), line(-1); back = (np.hypot(x / .080, (y - 1.482) / .050) - 1) * .06; k = smooth(-.015, .015, z)
    f = lambda d: d * k + back * (1 - k); return np.where(l > 0, f(l), f(r)), l > 0, np.maximum(f(l), f(r))
def field(o, P, W3, J):                                             # 上衣留哪一部分：领口、腰、袖笼
    f = np.minimum(lapel(o['V0'])[2], P[:, 1] - 1.085); f = np.where((o['V0'][:, 1] > 1.50) | (o['V0'][:, 1] > 1.47) & (o['V0'][:, 2] > .02), -1, f); A, E = J[B['armL']], J[B['foreL']]; u = (E - A) / np.linalg.norm(E - A)
    t = (o['V'] * np.c_[np.sign(o['V'][:, 0]), np.ones((len(P), 2))] - A) @ u; return np.where(o['arm'] > .5, np.minimum(f, .12 - t), f)
def frame(path):                                                    # 一条曲线：切线和两条横的，不乱转
    T = np.gradient(path, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9; a = np.cross(T[0], [.3, .2, 1.]); a /= np.linalg.norm(a); A = [a]
    for t in T[1:]: a = A[-1] - t * (A[-1] @ t); A.append(a / np.linalg.norm(a))
    A = np.array(A); return T, A, np.cross(T, A)
def curve(pts, n):                                                  # 过这些点的顺的曲线，等距取 n 点
    from scipy.interpolate import CubicSpline
    p = np.array(pts, float); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1) ** .5)]; return sheet.resample(CubicSpline(t, p)(np.linspace(0, t[-1], 400)), n)
def tube(path, r, n=14, flat=1.):                                   # 粗细 r（可以每点不同）的一条；H：绕一圈的角、沿着走多远
    T, A, C = frame(path); r = np.broadcast_to(r, len(path)); b = np.linspace(0, 2 * pi, n, endpoint=False); P = path[:, None] + r[:, None, None] * (np.cos(b)[None, :, None] * A[:, None] + flat * np.sin(b)[None, :, None] * C[:, None]); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
    H = np.stack([np.broadcast_to(b, P.shape[:2]), np.repeat(s[:, None], n, 1), np.zeros(P.shape[:2])], -1); p, f = grid(P); return p, f, H.reshape(-1, 3)
def ball(c, r, n=10, m=7, stretch=(1, 1, 1)): a = np.linspace(.02, pi - .02, m); b = np.linspace(0, 2 * pi, n, endpoint=False); P = np.stack([np.sin(a)[:, None] * np.cos(b), np.cos(a)[:, None] * np.ones(n), np.sin(a)[:, None] * np.sin(b)], -1) * r * np.array(stretch); p, f = grid(P); return p + c, f[:, ::-1]
def sheet_tri(n, m, closed): i, j = np.mgrid[0:n if closed else n - 1, 0:m - 1]; k = (i + 1) % n; return tri(np.stack([i * m + j, i * m + j + 1, k * m + j + 1, k * m + j], -1).reshape(-1, 4))
class Parts:
    def __init__(s): s.x = []
    def add(s, name, P, T, kind, col=(1, 1, 1), H=None, E=None, N=None): len(P) and s.x.append(dict(name=name, P=P, T=T, kind=kind, col=np.broadcast_to(col, (len(P), 3)).astype(float), H=np.zeros((len(P), 3)) if H is None else H, E=np.zeros(len(P)) if E is None else E, N=N))
    def cloth(s, name, S, kind, col, closed): n, m, _ = S.shape; s.raw = getattr(s, 'raw', []) + [(name, S, closed)]; v = np.r_[0, np.cumsum(np.linalg.norm(np.diff(S, axis=1), axis=2).mean(0))]; u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(S, axis=0), axis=2).mean(1))]; H = np.stack([np.repeat(u[:, None], m, 1), np.repeat(v[None], n, 0), np.repeat((v[-1] - v)[None], n, 0)], -1); s.add(name, S.reshape(-1, 3), sheet_tri(n, m, closed), kind, col, H.reshape(-1, 3), E=np.full(n * m, u[-1]))
# ---------- 布 ----------
def two_skirts(V, body, hem, top, n, m, amp, wave, seed, flare, out):   # 裙的起始形状：hem 可以前后不一样高
    O = sheet.Outline(V, body, np.linspace(.12, 1.10, 18)); a = np.linspace(-pi, pi, n, endpoint=False); lo = hem(a); S = np.empty((n, m, 3)); r0 = O(a, np.full(n, .92)) + .010 + out
    for j in range(m): y = top + (lo - top) * j / (m - 1); r = np.where(y > .92, O(a, y) + .007 + out, r0 + flare * (.92 - y)); S[:, j] = np.stack([-np.sin(a) * r, y, np.cos(a) * r], 1)
    return sheet.corrugate(S, lambda u, v: .003 + amp * smooth(.03, .5, v), wave, seed)
def strip(path, side, half, n, m, amp, waves):                      # 一条长带：沿 path，横的方向 side，半宽 half，打褶
    k = np.linspace(0, 1, len(path)); t = np.linspace(0, 1, n); p = sheet.resample(path, n); s = np.stack([np.interp(t, np.linspace(0, 1, len(side)), side[:, i]) for i in range(3)], 1); T = np.gradient(p, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); s -= T * (s * T).sum(1, keepdims=True); s /= np.linalg.norm(s, axis=1, keepdims=True); q = np.cross(T, s); h = np.interp(t, np.linspace(0, 1, len(half)), half); w = np.linspace(-1, 1, m)
    return p[:, None] + s[:, None] * (h[:, None] * w)[:, :, None] + q[:, None] * (amp * np.sin(w * pi * waves + .8 * np.sin(t * 9)[:, None]))[:, :, None]
def dress(who, folder, work):
    t0 = time.time(); say = lambda *a: print(*a, round(time.time() - t0), 's', flush=True); o = deva.build(folder, 0., who)[who]; J = o['J']; W = weights(o); M, K = pose(J, STAND); V, N = rig.skin(M, W, o['V'], o['N']); F = o['F']; bare = who == 'lord'; C = o['V'] if bare else bodice(o); f = C[:, 1] - 1.0 + 9. * (o['arm'] > .5) if bare else field(o, C, W, J); cn = normals(C, F); C2, CN = rig.skin(M, W, C, cn); say('身体')
    used = np.unique(F); up = V[:, 1] > 1.0; torso = o['arm'] < .3; on = f > 0; SV = [V[used][::3], (C2 + CN * (.0015 if bare else .0080))[on][::2]]; SN = [N[used][::3], CN[on][::2]]; lo = (-.48, .0, -.42)
    def solid(): return cloth.solid(np.concatenate(SV), np.concatenate(SN), lo=lo)
    def got(name, make):
        g = os.path.join(work, f'{who}-{name}.npy')
        if not os.path.exists(g): np.save(g, make()); say(name)
        return np.load(g)
    def lay(S, closed, gap=.002): n = outside(S, closed); SV.append(S.reshape(-1, 3) + n.reshape(-1, 3) * gap); SN.append(n.reshape(-1, 3))
    body = torso & np.isin(np.arange(len(V)), used); VB = np.where(up[:, None], C2, V); pin = lambda S, k: np.pad(np.ones((S.shape[0], k)), ((0, 0), (0, S.shape[1] - k)))
    def skirt(): S = two_skirts(VB, body, lambda a: .022 + .016 * np.cos(a), 1.10, 300, 90, .017, .040, 3, .085, 0.); q = two_skirts(VB, body, lambda a: 0 * a + .0, 1.10, 120, 90, 0., .1, 0, .030, -.012); ql = q.reshape(-1, 3); qn = outside(q, True).reshape(-1, 3); low = (ql[:, 1] < .92) & (ql[:, 1] > .10); keep = ~((SV[0][:, 1] < .92) & (SV[0][:, 1] > .10) & (abs(SV[0][:, 0]) < .19)); Dg, og = cloth.solid(np.concatenate([SV[0][keep], SV[1], ql[low]]), np.concatenate([SN[0][keep], SN[1], qn[low]]), lo=lo); return cloth.drape(S, pin(S, 3), Dg, og, True, 1000, log=False, soft=(0., 2e-5, 1e-4, 3e-4))
    A = got('skirt', skirt); hull = np.array([np.c_[(DIR * wide(A[:, j][:, [0, 2]])[:, None])[:, 0], np.full(160, A[:, j, 1].mean()), (DIR * wide(A[:, j][:, [0, 2]])[:, None])[:, 1]] for j in range(A.shape[1])]); lay(hull.transpose(1, 0, 2), True, .003)   # 外裙垂在里裙的外轮廓上，不掉进褶里
    def over(): S = two_skirts(VB, body, lambda a: .37 + .06 * np.cos(a) - .05 * np.cos(2 * a), 1.105, 180, 72, .016, .066, 8, .13, .014); Dg, og = solid(); S[:, 3:] = settle(S, pusher(Dg, og, .010))[:, 3:]; return cloth.drape(S, pin(S, 3), Dg, og, True, 1000, log=False)
    O = got('over', over); lay(O, True)
    sash = []
    def swathe():                                                   # 天子的络腋：一幅窄的天衣，从右腰斜着上左肩，绕到背后回右腰；右胸、两臂袒着【设计】
        Dg, og = solid(); p = curve([(-.095, 1.075, .085), (-.070, 1.165, .130), (-.005, 1.290, .150), (.075, 1.400, .120), (.118, 1.468, .035), (.122, 1.462, -.050), (.075, 1.380, -.120), (-.010, 1.270, -.130), (-.070, 1.160, -.110), (-.095, 1.075, -.080)], 200)
        sd = np.array([(.80, -.60, 0), (.76, -.65, 0), (.72, -.69, 0), (.80, -.60, .1), (.98, -.20, 0), (.98, -.20, 0), (.80, -.60, 0), (.74, -.67, 0), (.76, -.65, 0), (.80, -.60, 0)]); t = np.linspace(0, 1, 200); k = np.linspace(0, 1, 10); S3 = np.stack([np.interp(t, k, sd[:, c]) for c in range(3)], 1)
        S = strip(p, S3, np.interp(t, [0, .2, .45, .55, .8, 1], [.050, .066, .044, .044, .066, .050]), 170, 24, .007, 3.); S = settle(S, pusher(Dg, og, .006)); w = np.zeros(S.shape[:2]); w[:3] = w[-3:] = 1; g = np.linspace(0, 1, 170); w[abs(g - .49) < .02, 8:16] = 1; return cloth.drape(S, w, Dg, og, False, 700, log=False, gap=.004, thick=.005, rest=.98)
    if bare: sash = [got('swathe', swathe)]; lay(sash[0], False)
    sl = []
    for s, m in () if bare else (('L', 1), ('R', -1)):
        def sleeve():                                               # 宽袖：臂钏以下放开，垂到肘下
            a, e, h = (K[B[n + s]] for n in ('arm', 'fore', 'hand')); u = e - a; L = np.linalg.norm(u); path = curve([a + u * .22, a + u * .55, a + u * .88, e + (h - e) * .10 + [0, .004, 0], e + (h - e) * .34], 40); T, _, _ = frame(path); r = np.interp(np.linspace(0, 1, 40), [0, .30, .40, .7, 1], [.045, .052, .056, .080, .108]); x = np.array([1., 0, 0]); S = np.empty((72, 40, 3)); b = np.linspace(0, 2 * pi, 72, endpoint=False)
            for j in range(40): p = np.cross(T[j], [1., 0, 0]); p /= np.linalg.norm(p); q = np.cross(T[j], p); S[:, j] = path[j] + r[j] * (1 + .10 * np.sin(b * 9) * smooth(12, 24, j))[:, None] * (np.cos(b)[:, None] * p + np.sin(b)[:, None] * q)
            Dg, og = solid(); w = np.zeros((72, 40)); w[:, :14] = 1; return cloth.drape(S, w, Dg, og, True, 800, log=False)
        sl.append(got('sleeve' + s, sleeve))
    for S in sl: lay(S, True)
    tails = []
    for i, (x, l, sd) in enumerate(((-.020, .74, 1), (.026, .62, 2))):   # 腰带垂下的两条
        def tail():
            Dg, og = solid(); ys = np.linspace(1.085, 1.085 - l, 60); z = np.array([front(Dg, og, x, y, .010) for y in ys]); z = np.maximum.accumulate(z); p = np.stack([x + .018 * (i * 2 - 1) * np.linspace(0, 1, 60), ys, z + .004], 1); S = strip(p, np.repeat([[1., 0, 0]], 60, 0), np.interp(np.linspace(0, 1, 30), [0, .12, 1], [.013, .026, .032]), 70, 12, .004, 1.5); w = np.zeros(S.shape[:2]); w[:2] = 1; return cloth.drape(S, w, Dg, og, False, 600, log=False)
        tails.append(got(f'tail{i}', tail)); lay(tails[-1], False)
    def shawl():                                                    # 披帛：背后绕过两肩，搭在两前臂上，两头垂到膝下
        half = lambda s, m: (lambda a, e, h: [a * [.0, 0, 0] + [0, a[1] - .085, -.150], [.090 * m, a[1] - .010, -.130], [a[0] * .90, a[1] + .060, -.030], [a[0] * 1.02, a[1] + .012, .058], (a + e) / 2 + [.004 * m, .0, .072], e + (h - e) * .30 + [-.030 * m, .075, .020], e + (h - e) * .36 + [.050 * m, .050, .020], e + (h - e) * .36 + [.095 * m, -.09, .015], [e[0] + .085 * m, .72, .06], [e[0] + .070 * m, .30, .04]])(*[K[B[n + s]] for n in ('arm', 'fore', 'hand')])
        L, R = half('L', 1), half('R', -1); p = curve(R[::-1] + L[1:], 300); side_half = [[0, 1, .1], [.45, .85, .1], [.92, -.38, 0], [.95, -.28, -.15], [.9, -.05, -.42], [.3, 0, 1], [.2, .1, 1], [.1, .1, 1], [0, 0, 1], [0, 0, 1]]; sd = np.array([[-x, y, z] for x, y, z in side_half[::-1]] + side_half[1:], float); k = np.array([np.linalg.norm(p - q, axis=1).argmin() for q in R[::-1] + L[1:]]) / 299.; sd[:len(R) - 1] *= 1; t = np.linspace(0, 1, 300)
        for i in range(1, len(sd)): sd[i] *= np.sign(sd[i] @ sd[i - 1]) or 1
        S3 = np.stack([np.interp(t, k, sd[:, c]) for c in range(3)], 1); hw = np.interp(t, k, [.095, .090, .066, .046, .046, .046, .046, .050, .062, .070, .062, .050, .046, .046, .046, .046, .066, .090, .095]); S = strip(p, S3, hw, 250, 26, .012, 3.5); Dg, og = solid(); S = settle(S, pusher(Dg, og, .012)); w = np.zeros(S.shape[:2]); g = np.linspace(0, 1, 250)
        for q in (k[len(R) - 4 + 1], k[len(R) + 1], k[len(R) - 1]): w[abs(g - q) < .008, 10:16] = 1          # 肩上、背后别住
        for q in (k[3], k[4], k[-4], k[-5]): w[abs(g - q) < .005, 8:18] = 1                                # 搭在前臂上的地方
        return cloth.drape(S, w, Dg, og, False, 900, log=False, gap=.007, soft=(0., 6e-5, 9e-4, 2e-3), rest=.955)
    H = got('shawl', shawl); H = snug(snug(H, *(q := (np.concatenate([C2[on]] + [S.reshape(-1, 3) for S in sl + sash]), np.concatenate([CN[on]] + [outside(S, not bare).reshape(-1, 3) for S in sl + sash])))), *q); lay(H, False); say('布都好了')
    out = dict(o=o, W=W, M=M, K=K, V=V, N=N, C=C2, CN=CN, f=f, skirt=A, over=O, sleeves=sl, swathe=sash, tails=tails, shawl=H); g = os.path.join(work, who + '-solid.npz'); Dg, og = solid(); np.savez(g, D=Dg, o=og); pickle.dump(out, open(os.path.join(work, who + '.pkl'), 'wb')); say('好')
def settle(S, push):                                                # 推出体外时会揉皱，而布照起始的样子记原长：推一次、抹平一次，来回做
    for k in range(30):
        S = push(S.reshape(-1, 3)).reshape(S.shape); Q = np.pad(S, ((1, 1), (1, 1), (0, 0)), 'reflect', reflect_type='odd')
        if k < 29: S = S * .3 + .175 * (Q[2:, 1:-1] + Q[:-2, 1:-1] + Q[1:-1, 2:] + Q[1:-1, :-2])
    return S
def snug(S, V, N, gap=.007):                                       # 披帛在肩和上臂上贴下来，外缘不翘、不露缝。V、N 是底下的衣面
    from scipy.spatial import cKDTree
    P = S.reshape(-1, 3).copy(); d, i = cKDTree(V).query(P, 12, workers=2); w = 1 / (d ** 2 + 1e-5); w /= w.sum(1, keepdims=True); n = (N[i] * w[:, :, None]).sum(1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; h = ((P[:, None] - V[i]) * N[i]).sum(2); h = (h * w).sum(1); k = smooth(1.14, 1.26, P[:, 1]); P -= n * (np.maximum(h - gap, 0) * k)[:, None]; P += n * (np.maximum(gap * .6 - h, 0) * k)[:, None]; return P.reshape(S.shape)
def outside(S, closed): d = np.roll(S, -1, 0) - np.roll(S, 1, 0) if closed else np.gradient(S, axis=0); q = np.cross(d, np.gradient(S, axis=1)); q /= np.linalg.norm(q, axis=2, keepdims=True) + 1e-9; c = S.mean((0, 1)) if closed else np.array([0, 0, 0.]); r = S - S.mean(0, keepdims=True) if closed else S * [1, 0, 1]; return q if (q * r).sum() > 0 else -q
def front(D3, o3, x, y, gap):                                       # 从正前方往里走，碰到东西停下：前面的 z
    z = .40
    for _ in range(200):
        d = cloth.samp(D3, o3, x, y, z)
        if d <= gap: break
        z -= max(.001, min(.03, (d - gap) * .8))
    return z
def pusher(D3, o3, gap):
    @cloth.njit
    def go(P, D3, o3, gap):
        for i in range(len(P)):
            for _ in range(60):
                x, y, z = P[i]; d = cloth.samp(D3, o3, x, y, z)
                if d >= gap: break
                e = .004; g = [cloth.samp(D3, o3, x + e, y, z) - cloth.samp(D3, o3, x - e, y, z), cloth.samp(D3, o3, x, y + e, z) - cloth.samp(D3, o3, x, y - e, z), cloth.samp(D3, o3, x, y, z + e) - cloth.samp(D3, o3, x, y, z - e)]; l = (g[0] ** 2 + g[1] ** 2 + g[2] ** 2) ** .5 + 1e-9
                for k in range(3): P[i, k] += g[k] / l * min(gap - d + .0005, .008)
        return P
    return lambda P: go(P.copy(), D3, o3, gap)
if __name__ == '__main__': sys.stdout.reconfigure(encoding='utf8'); os.makedirs(sys.argv[3], exist_ok=True); dress(*sys.argv[1:4])
