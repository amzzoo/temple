"""塔壁画的笔：石青、石绿、朱、金。只有 numpy、scipy、Pillow；三倍大小画完再缩小，不用、不描任何照片。
坐标是画面的像素（1092 × 600，y 往下）。gold 是另外一张：哪里是金，网页里让它随着人走动发亮。"""
import math
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

W, H, K = 1092, 600, 3
C = dict(night=(16, 34, 66), blue=(30, 74, 134), sky=(74, 128, 176), pale=(150, 188, 208), deep=(12, 62, 62), green=(38, 118, 98), leaf=(92, 164, 130), mint=(170, 208, 178), white=(240, 232, 212), cream=(226, 206, 168),
         ochre=(190, 132, 66), earth=(126, 78, 50), brown=(66, 40, 36), ink=(24, 20, 30), red=(186, 58, 38), rust=(120, 36, 32), flame=(236, 112, 40), rose=(214, 134, 112), skin=(236, 200, 164), flesh=(196, 136, 104), gold=(226, 176, 84), ash=(92, 84, 92), iron=(46, 48, 64))
col = lambda c: np.array(C[c] if isinstance(c, str) else c, np.float32)
mix = lambda a, b, t: tuple(col(a) * (1 - t) + col(b) * t)

def spline(p, closed=False, n=10):                                   # 过每一点的圆滑线
    p = np.asarray(p, float)
    if len(p) < 3 and not closed: return p
    q = np.vstack([p[-1], p, p[:2]]) if closed else np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); t = np.linspace(0, 1, n, endpoint=False)[:, None]; out = []
    for i in range(len(q) - 3):
        a, b, c, d = q[i:i + 4]; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return np.vstack(out + ([] if closed else [p[-1:]]))

def ribbon(p, w):                                                    # 一条有粗细的线：w 是数，或者沿线的几个半宽
    p = np.asarray(p, float); d = np.gradient(p, axis=0); d /= np.linalg.norm(d, axis=1)[:, None] + 1e-6; n = np.stack([-d[:, 1], d[:, 0]], 1); s = np.linspace(0, 1, len(p)); w = np.atleast_1d(np.asarray(w, float)); w = np.interp(s, np.linspace(0, 1, len(w)), w)[:, None] if len(w) > 1 else w[0]
    return np.vstack([p + n * w, (p - n * w)[::-1]])

class Wall:
    def __init__(s, seed=1): s.rgb = np.zeros((H * K, W * K, 3), np.float32); s.gold = np.zeros((H * K, W * K), np.float32); s.r = np.random.default_rng(seed)
    def u(s, a, b): return float(s.r.uniform(a, b))
    def mask(s, polys):
        q = [np.asarray(p, float) * K for p in polys]; lo = np.floor(np.min([p.min(0) for p in q], 0)).astype(int) - 2; hi = np.ceil(np.max([p.max(0) for p in q], 0)).astype(int) + 3; lo = np.maximum(lo, 0); hi = np.minimum(hi, [W * K, H * K])
        if (hi <= lo).any(): return None, None
        im = Image.new('L', tuple(int(v) for v in hi - lo)); d = ImageDraw.Draw(im)
        for p in q: d.polygon([tuple(v) for v in (p - lo)], fill=255)
        return np.asarray(im, np.float32) / 255, (slice(lo[1], hi[1]), slice(lo[0], hi[0]))
    def lay(s, m, at, c, a=1., gold=False):                          # 上一层色；盖住的金也盖掉
        m = (m * a)[..., None]; s.rgb[at] = s.rgb[at] * (1 - m) + (c if getattr(c, 'ndim', 0) == 3 else col(c)) * m; g = s.gold[at]; s.gold[at] = np.maximum(g, m[..., 0]) if gold else g * (1 - m[..., 0])
    def poly(s, p, c, to=None, band=8., way='in', a=1., line=None, lw=.7, grad=None):
        """填一块；to：晕染，从边（way='in'）往里由 c 变到 to；way='down'/'up' 从上往下、从下往上；line：勾边"""
        polys = p if isinstance(p, list) and np.ndim(p[0]) == 2 else [p]; m, at = s.mask(polys)
        if m is None: return s
        if to is not None:
            if way == 'in': t = np.clip(ndimage.distance_transform_edt(m > .5) / (band * K), 0, 1)
            else: y = np.linspace(0, 1, m.shape[0])[:, None] * np.ones_like(m); t = y if way == 'down' else 1 - y
            t = (t * t * (3 - 2 * t))[..., None]; c = col(c) * (1 - t) + col(to) * t
        s.lay(m, at, c, a)
        if line:
            for q in polys: s.line(np.vstack([q, q[:1]]), lw, line)
        return s
    def line(s, p, w=.7, c='ink', a=1.):
        m, at = s.mask([ribbon(p, w)]); 
        if m is not None: s.lay(m, at, 'gold' if c == 'gold' else c, a, c == 'gold')
        return s
    def curve(s, p, w=.7, c='ink', a=1.): return s.line(spline(p), w, c, a)
    def blob(s, p, c, **k): return s.poly(spline(p, True), c, **k)
    def disc(s, x, y, r, c, ry=None, turn=0, **k):
        t = np.linspace(0, 2 * np.pi, 40, endpoint=False); q = np.stack([np.cos(t) * r, np.sin(t) * (ry or r)], 1); ca, sa = math.cos(turn), math.sin(turn); return s.poly(q @ np.array([[ca, sa], [-sa, ca]]) + [x, y], c, **k)
    def ring(s, x, y, r, w, c, a=1.): t = np.linspace(0, 2 * np.pi, 60); return s.line(np.stack([x + np.cos(t) * r, y + np.sin(t) * r], 1), w, c, a)
    def wash(s, stops):
        y = np.linspace(0, 1, H * K); v = np.stack([np.interp(y, [k for k, _ in stops], [col(c)[i] for _, c in stops]) for i in range(3)], 1).astype(np.float32); s.rgb[:] = v[:, None]; return s
    def glow(s, x, y, r, c, a=.6, ry=None):
        yy, xx = np.mgrid[0:H * K, 0:W * K].astype(np.float32); d = np.hypot((xx / K - x) / r, (yy / K - y) / (ry or r)); m = np.clip(1 - d, 0, 1) ** 2 * a; s.rgb = s.rgb * (1 - m[..., None]) + col(c) * m[..., None]; return s
    def done(s):                                                     # 矿物颜色的颗粒：石青、石绿最粗；墙是「清淨壁」，不做剥落
        r = np.random.default_rng(5); f = lambda z, q: ndimage.zoom(r.standard_normal((int(H * K / z) + 2, int(W * K / z) + 2)).astype(np.float32), z, order=q)[:H * K, :W * K]
        grain = f(4, 1) * .5 + f(9, 1) * .35; big = ndimage.gaussian_filter(f(60, 1), 20); cool = np.clip((s.rgb[..., 2] - s.rgb[..., 0]) / 80, 0, 1); k = 1 + grain * (.035 + .05 * cool) + big * .06; rgb = s.rgb * (k * (1 - s.gold) + s.gold * (1 + grain * .06))[..., None]
        a = np.dstack([rgb, s.gold * 255]).clip(0, 255); a = a.reshape(H, K, W, K, 4).mean((1, 3)); return Image.fromarray(a.astype('uint8'), 'RGBA')
