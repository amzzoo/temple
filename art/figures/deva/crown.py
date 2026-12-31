# 静山寺 · 天人的冠（#785）：摊平的花样 → 镂空的金片。经文只有「大青寶王以為寶冠」「自然七寶以為花冠」，样子都是设计
# 花样是一堆粗细会变的线（缠枝、卷草、火焰、莲瓣的框）。高模照它切出真的镂空，低模用同一张算透明和法线，两边对得上
import numpy as np
from math import sin, cos, pi
from scipy.spatial import cKDTree
from rig import smooth
RIM = .0105                                                         # 冠沿多高（实心的）
KINDS = {  # 每一瓣：(中心, 半宽, 高, 里面是什么)。单位米，0 是正前方；只写一边，另一边照镜子
    'jewel': [(0, .037, .112, 'flame'), (.060, .027, .074, 'scroll'), (.108, .023, .050, 'scroll'), (.149, .020, .033, 'scroll'), (.184, .017, .021, 'bud')],
    'flower': [(0, .032, .088, 'flame'), (.052, .024, .060, 'bloom'), (.095, .021, .046, 'bloom'), (.133, .019, .034, 'bloom'), (.168, .017, .024, 'bud')],
    'small': [(0, .027, .066, 'flame'), (.043, .019, .040, 'scroll'), (.076, .016, .025, 'bud')],
    'high': [(0, .040, .140, 'flame'), (.066, .030, .104, 'scroll'), (.118, .025, .066, 'scroll'), (.160, .019, .036, 'bud')],
    'three': [(0, .036, .102, 'flame'), (.056, .019, .034, 'bud'), (.110, .035, .100, 'bloom'), (.164, .018, .030, 'bud')],   # 正面和两边各一峰，一样高
    'garland': []}
class Pattern:
    def __init__(s, kind, half):
        s.kind, s.half = kind, half; s.P, s.R, s.T, s.k = [], [], [], 0; s.gems = []
        for c, w, h, what in KINDS[kind]:
            for m in ((1,) if c == 0 else (1, -1)): s.leaf(c * m, w, h, what, m)
        top = max((c + w * .8 for c, w, _, _ in KINDS[kind]), default=.05)
        for m in (1, -1):                                           # 后面只剩一条矮矮的卷草
            for x in np.arange(top, half - .008, .017): s.line([(m * x, .008), (m * (x + .006), .0165), (m * (x + .013), .0155), (m * (x + .0125), .0115), (m * (x + .009), .0125)], [.0017, .0015, .0013, .0011, .0014])
        s.P, s.R, s.T = (np.concatenate(v) if v else np.zeros((1, 2)) for v in (s.P, s.R, s.T)); s.tree = cKDTree(s.P)
    def line(s, pts, r, n=90):
        from scipy.interpolate import CubicSpline
        p = np.array(pts, float); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1) + 1e-6)]; q = np.linspace(0, t[-1], n); s.P.append(CubicSpline(t, p)(q) if len(p) > 2 else np.stack([np.interp(q, t, p[:, k]) for k in (0, 1)], 1)); s.R.append(np.interp(q, np.linspace(0, t[-1], len(r)), r)); s.T.append(q + s.k); s.k += 7.
    def curl(s, c, r, a0, turns, w0, w1): t = np.linspace(0, 1, 40); a = a0 + turns * 2 * pi * t; q = r * (1 - .80 * t); s.line(np.stack([c[0] + q * np.cos(a), c[1] + q * np.sin(a)], 1), [w0, w1, w1 * 1.7])
    def leaf(s, c, w, h, what, m):
        b = RIM * .7; v = np.linspace(0, 1, 40); g = (1 - v ** 2.3) ** .85 * (.74 + .42 * np.sin(pi * np.clip(v * 1.08, 0, 1))); y = b + (h - b) * v; at = lambda x, q: (c + x * w, b + (h - b) * q)
        for k in (1, -1): s.line(np.stack([c + k * w * g, y], 1), [.0019, .0021, .0017], 160); s.line(np.stack([c + k * w * g * .80, b + (h - b) * v * .90], 1), [.0007, .0008, .0006], 160)
        s.line([at(0, .97), at(0, 1.06)], [.0021, .0007], 20)
        for q in (.30, .48, .66, .82):                              # 外沿一枚一枚的小卷叶
            for k in (1, -1): e = np.interp(q, v, g); s.line([at(k * e, q), at(k * (e + .10), q + .05), at(k * (e + .10), q + .13)], [.0016, .0013, .0004], 24)
        if what == 'flame':                                         # 正中：莲台托一颗宝珠，四面火焰。这里原是化佛的位置，留给宝珠
            s.gems.append((c, b + (h - b) * .36, 'main'))
            for k in (1, -1):
                for x0, x1, x2, q0, q1, q2, r in ((.26, .60, .12, .22, .50, .90, .0019), (.36, .44, .30, .20, .36, .66, .0015), (.14, .30, .03, .55, .66, .80, .0015)): s.line([at(k * x0, q0), at(k * x1, q1 - .06), at(k * (x1 * .72 + x2 * .28), q1 + (q2 - q1) * .45), at(k * x2, q2)], [r * .8, r * 1.2, r * .9, .0004])
                for x, q, l in ((.0, .19, .0), (.26, .18, .22), (.50, .14, .40)): s.line([at(k * x * .5, .02), at(k * (x + .06), q * .6), at(k * (x + l * .3), q + .02)], [.0024, .0028, .0008], 40)
                s.curl(at(k * .55, .15), w * .20, -pi / 2 if k > 0 else -pi / 2, k * 1.3, .0014, .0010)
        else:
            if what == 'bloom': s.gems.append((c, b + (h - b) * .42, 'flower'))
            elif what == 'scroll': s.gems.append((c, b + (h - b) * .40, 'side'))
            s.line([at(0, .0), at(0, .92)], [.0013, .0011, .0008])
            for k in (1, -1):
                s.line([at(0, .05), at(k * .30, .12), at(k * .60, .24)], [.0016, .0014, .0011]); s.curl(at(k * .36, .28), w * .27, 0 if k > 0 else pi, k * 1.45, .0013, .0010); s.line([at(0, .46), at(k * .34, .52), at(k * .52, .64)], [.0014, .0012, .0008]); s.curl(at(k * .28, .66), w * .20, 0 if k > 0 else pi, k * 1.35, .0011, .0009); s.line([at(0, .72), at(k * .20, .78), at(k * .16, .90)], [.0011, .0012, .0004], 40)
    def __call__(s, u, h):                                          # 回传 f（正的是金）、浮起多高、沿着线走多远（錾纹用）
        q = np.stack([u, h], 1); d, i = s.tree.query(q, k=10); e = s.R[i] - d; j = e.argmax(1); a = np.arange(len(q)); f = e[a, j]; r = s.R[i[a, j]]; t = s.T[i[a, j]]; z = .0016 * np.sqrt(np.clip(f / r, 0, 1)) * np.clip(r / .0016, .5, 1.4)
        rim = np.minimum(h + .001, RIM - h); zr = .0016 + .0012 * np.exp(-((h - .0015) / .0012) ** 2) + .0012 * np.exp(-((h - RIM + .0015) / .0012) ** 2); on = rim > 0; return np.maximum(f, rim), np.where(on, np.maximum(z, zr), z), np.where(on, u, t)
def chase(t, h):                                                    # 细錾纹：顺着线一道道的短划
    return np.sin(t * 2 * pi / .0011)
