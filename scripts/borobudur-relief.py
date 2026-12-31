# 静山寺 · 婆罗浮屠的浅浮雕（#778）：用一段段圆的形体（身、臂、腿、树、象、马、船……）叠出一张高低图，灰度就是凸出来多少。
# 构图、造型全是自己设计的，没有照照片；题材照 docs/sutra/places/borobudur.md 第十一节。人物一律没有五官；佛、菩萨不出现，用白象、空鞍的马和伞、法轮、空座代表。
# 用法：python scripts/borobudur-relief.py <输出 webp> [预览 png]   需要 Pillow、numpy、scipy。画面怎么用见 public/scene3d/borobudur-relief.js（格子的次序两边要一样）
import sys, math
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom

SS = 2                      # 先画两倍大，再缩
R = 256 * SS                # 一格的高（1 个单位）
rng = np.random.default_rng(778)


class Cell:
    """一格：x 从 0 到 w（以格高为 1），y 从 0（地）到 1"""

    def __init__(s, w):
        s.w = w; s.W = int(round(w * R)); s.h = np.zeros((R, s.W), np.float32); s.flip = False; s.ox = s.oy = 0.0; s.k = 1.0; s.stack = []; s.layer = None

    # ---- 坐标：at(x, y, 大小, 左右翻) 里面画的东西都搬到那里 ----
    def at(s, x, y, k=1.0, flip=False):
        return _At(s, x, y, k, flip)

    def P(s, x, y):
        return (s.ox + (-x if s.flip else x) * s.k, s.oy + y * s.k)

    def box(s, x0, y0, x1, y1):
        i0, i1 = max(0, int(x0 * R) - 2), min(s.W, int(x1 * R) + 3); j0, j1 = max(0, int(y0 * R) - 2), min(R, int(y1 * R) + 3)
        if i0 >= i1 or j0 >= j1: return None
        X, Y = np.meshgrid((np.arange(i0, i1) + .5) / R, (np.arange(j0, j1) + .5) / R); return (slice(j0, j1), slice(i0, i1)), X, Y

    # ---- 一件东西是一层：里面的各段先揉成一体，再盖在后面的东西上 ----
    def begin(s): s.stack.append(s.layer); s.layer = np.full(s.h.shape, -9, np.float32)

    def end(s, rim=.0):
        m = s.layer > -8; s.h = np.where(m, np.maximum(s.layer, rim), s.h); s.layer = s.stack.pop()

    def lay(s, sl, v, soft=.03):
        a = s.layer[sl]; m = v > -8
        if soft:
            d = np.clip(.5 + .5 * (v - a) / soft, 0, 1); mix = a * (1 - d) + v * d + soft * d * (1 - d); both = m & (a > -8); s.layer[sl] = np.where(both, mix, np.maximum(a, v))
        else: s.layer[sl] = np.maximum(a, v)

    # 一段：两头粗细不同的圆条，z 是底有多高，d 是鼓起多少（相对粗细）
    def cap(s, p, q, r0, r1=None, z=.18, d=1.0, soft=.02, rib=None):
        r1 = r0 if r1 is None else r1; (x0, y0), (x1, y1) = s.P(*p), s.P(*q); r0 *= s.k; r1 *= s.k; m = max(r0, r1); b = s.box(min(x0, x1) - m, min(y0, y1) - m, max(x0, x1) + m, max(y0, y1) + m)
        if not b: return
        sl, X, Y = b; dx, dy = x1 - x0, y1 - y0; l2 = dx * dx + dy * dy + 1e-9; t = np.clip(((X - x0) * dx + (Y - y0) * dy) / l2, 0, 1); r = r0 + (r1 - r0) * t; e = np.hypot(X - x0 - dx * t, Y - y0 - dy * t) / r
        v = z + d * r * np.sqrt(np.clip(1 - e * e, 0, 1))
        if rib: v = v + rib[1] * r * np.cos(rib[0] * math.pi * 2 * (((X - x0) * dy - (Y - y0) * dx) / math.sqrt(l2) / r)) * np.clip(1 - e, 0, .5)  # 顺着长的衣褶
        s.lay(sl, np.where(e < 1, v, -9), soft)

    def ell(s, c, rx, ry, a=0.0, z=.18, d=.5, soft=.02, pw=2.0):
        x0, y0 = s.P(*c); rx *= s.k; ry *= s.k; a = -a if s.flip else a; m = max(rx, ry); b = s.box(x0 - m, y0 - m, x0 + m, y0 + m)
        if not b: return
        sl, X, Y = b; ca, sa = math.cos(a), math.sin(a); u = ((X - x0) * ca + (Y - y0) * sa) / rx; v = (-(X - x0) * sa + (Y - y0) * ca) / ry; e = np.abs(u) ** pw + np.abs(v) ** pw
        s.lay(sl, np.where(e < 1, z + d * min(rx, ry) * np.sqrt(np.clip(1 - e, 0, 1)), -9), soft)

    def slab(s, x0, y0, x1, y1, z=.2, bevel=.012, soft=0):  # 平的石条、柱、台
        a, b2 = s.P(x0, y0), s.P(x1, y1); x0, x1 = sorted((a[0], b2[0])); y0, y1 = sorted((a[1], b2[1])); b = s.box(x0, y0, x1, y1)
        if not b: return
        sl, X, Y = b; e = np.minimum(np.minimum(X - x0, x1 - X), np.minimum(Y - y0, y1 - Y)); s.lay(sl, np.where(e > 0, z - bevel + np.minimum(e, bevel), -9), soft)

    def poly(s, pts, z=.2, bevel=.014, soft=0, dome=0.0):
        q = [s.P(*p) for p in pts]; xs = [p[0] for p in q]; ys = [p[1] for p in q]; b = s.box(min(xs), min(ys), max(xs), max(ys))
        if not b: return
        sl, X, Y = b; inside = np.zeros(X.shape, bool); e = np.full(X.shape, 9.0)
        for i in range(len(q)):
            (x0, y0), (x1, y1) = q[i], q[(i + 1) % len(q)]; dx, dy = x1 - x0, y1 - y0; t = np.clip(((X - x0) * dx + (Y - y0) * dy) / (dx * dx + dy * dy + 1e-12), 0, 1); e = np.minimum(e, np.hypot(X - x0 - dx * t, Y - y0 - dy * t))
            c = (y0 > Y) != (y1 > Y); inside ^= c & (X < (x1 - x0) * (Y - y0) / (y1 - y0 + 1e-12) + x0)
        s.lay(sl, np.where(inside, z - bevel + np.minimum(e, bevel) + dome * np.sqrt(np.clip(e, 0, .2)), -9), soft)

    def path(s, pts, r0, r1=None, z=.18, d=1.0, soft=.02, n=None):  # 一条弯的
        r1 = r0 if r1 is None else r1; P = curve(pts, n or 6 * len(pts)); m = len(P) - 1
        for i in range(m): s.cap(P[i], P[i + 1], r0 + (r1 - r0) * i / m, r0 + (r1 - r0) * (i + 1) / m, z, d, soft)

    # 刻的线（往里）和起的棱（往外）：直接在这一层上加
    def line(s, pts, r=.004, up=.012, n=None):
        P = curve(pts, n or 5 * len(pts)) if len(pts) > 2 else pts; r *= s.k
        for p, q in zip(P, P[1:]):
            (x0, y0), (x1, y1) = s.P(*p), s.P(*q); b = s.box(min(x0, x1) - 2 * r, min(y0, y1) - 2 * r, max(x0, x1) + 2 * r, max(y0, y1) + 2 * r)
            if not b: continue
            sl, X, Y = b; dx, dy = x1 - x0, y1 - y0; t = np.clip(((X - x0) * dx + (Y - y0) * dy) / (dx * dx + dy * dy + 1e-9), 0, 1); e = np.hypot(X - x0 - dx * t, Y - y0 - dy * t) / r; g = up * s.k * np.exp(-e * e * 1.2); a = s.layer[sl] if s.layer is not None else s.h[sl]; o = s.marks[sl]; new = np.where(np.abs(g) > np.abs(o), g, o); a[a > -8] += (new - o)[a > -8]; s.marks[sl] = new

    marks = None


class _At:
    def __init__(s, c, x, y, k, flip): s.c, s.a = c, (x, y, k, flip)

    def __enter__(s):
        c = s.c; s.old = (c.ox, c.oy, c.k, c.flip); x, y, k, f = s.a; px, py = c.P(x, y); c.ox, c.oy, c.k, c.flip = px, py, c.k * k, c.flip != f; return c

    def __exit__(s, *e): s.c.ox, s.c.oy, s.c.k, s.c.flip = s.old


def curve(pts, n):  # 圆滑地穿过各点
    P = np.array([pts[0]] + list(pts) + [pts[-1]], float); out = []; m = len(pts) - 1
    for i in range(n + 1):
        t = i / n * m; k = min(m - 1, int(t)); u = t - k; a, b, c, d = P[k], P[k + 1], P[k + 2], P[k + 3]; out.append(tuple(.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3)))
    return out


def thing(f):  # 一件东西一层
    def g(c, *a, **k):
        c.begin(); old, c.marks = c.marks, np.zeros(c.h.shape, np.float32); f(c, *a, **k); c.marks = old; c.end()
    return g


# ---------- 人：没有五官 ----------
def elbow(s, h, a, b, side):
    dx, dy = h[0] - s[0], h[1] - s[1]; d = max(1e-4, min(math.hypot(dx, dy), (a + b) * .999)); q = (a * a - b * b + d * d) / (2 * d); k = math.sqrt(max(0, a * a - q * q)); ux, uy = dx / math.hypot(dx, dy), dy / math.hypot(dx, dy); return (s[0] + ux * q - uy * k * side, s[1] + uy * q + ux * k * side)


def head(c, x, y, tilt=0.0, hair='crown', z=.27, k=1.0):
    r = .060 * k; c.ell((x, y), r * .88, r * 1.10, tilt, z, .95, 0); up = (-math.sin(tilt), math.cos(tilt)); U = lambda t, o=0: (x + up[0] * t * k * 1.12 + up[1] * o * k * 1.12, y + up[1] * t * k * 1.12 - up[0] * o * k * 1.12)
    for s in (-1, 1): c.ell(U(-.018, .05 * s), .011 * k, .026 * k, tilt, z + .01, 1.2, 0)  # 长耳、耳环
    if hair == 'crown':  # 一层层收尖的高冠
        c.cap(U(.036, -.034), U(.036, .034), .016 * k, z=z + .012, soft=.0)
        for i, (t, w) in enumerate(((.060, .036), (.082, .028), (.103, .020), (.122, .012))): c.ell(U(t), w * k, .016 * k, tilt, z + .008, 1.1, .004)
        for o in (-.026, 0, .026): c.ell(U(.055, o), .010 * k, .018 * k, tilt, z + .024, 1, .004)
    elif hair == 'bun': c.ell(U(.030), .050 * k, .034 * k, tilt, z + .004, .9, .01); c.ell(U(.066, .030), .030 * k, .024 * k, tilt, z + .006, 1, .01); c.ell(U(.034, .0), .046 * k, .009 * k, tilt, z + .03, 1, 0)
    elif hair == 'jata':  # 修行人盘起的发
        for i, (t, w) in enumerate(((.040, .046), (.064, .036), (.084, .024))): c.ell(U(t), w * k, .015 * k, tilt, z + .006, 1.2, 0)
    elif hair == 'boy':  # 善财：三个小髻
        c.ell(U(.026), .050 * k, .032 * k, tilt, z + .002, .9, .01)
        for o in (-.034, 0, .034): c.ell(U(.062 - abs(o) * .5, o), .016 * k, .018 * k, tilt, z + .01, 1.1, 0)
    elif hair == 'turban': c.ell(U(.034), .056 * k, .036 * k, tilt, z + .004, 1, .01); c.line([U(.018, -.05), U(.045, 0), U(.030, .05)], .004, .012); c.line([U(.036, -.045), U(.06, 0), U(.05, .04)], .004, .010)


def arms(c, sh, hands, bend, z, r=.027, k=1.0):
    for i, s in enumerate((-1, 1)):
        h = hands[i]
        if h is None: continue
        S = (sh[0] + s * .086 * k, sh[1] - .004 * k); near = [elbow(S, h, .150 * k, .140 * k, q) for q in (1, -1)]; E = min(near, key=lambda e: e[1] - .37 * (e[0] - sh[0]) * s) if h[1] < sh[1] + .06 * k else max(near, key=lambda e: (e[0] - sh[0]) * s)  # 手肘自然垂着、往外；举手的时候往外撑开
        c.cap(S, E, r * 1.12 * k, r * .92 * k, z, 1.05, .012); c.cap(E, h, r * .92 * k, r * .66 * k, z + .012, 1.05, .012); c.ell(h, .023 * k, .022 * k, 0, z + .02, 1.1, .01)
        m = (S[0] * .45 + E[0] * .55, S[1] * .45 + E[1] * .55); d = (E[1] - S[1], -(E[0] - S[0])); l = math.hypot(*d) or 1; c.line([(m[0] - d[0] / l * .026 * k, m[1] - d[1] / l * .026 * k), (m[0] + d[0] / l * .026 * k, m[1] + d[1] / l * .026 * k)], .005, .012)  # 臂钏
        m = (E[0] * .25 + h[0] * .75, E[1] * .25 + h[1] * .75); d = (h[1] - E[1], -(h[0] - E[0])); l = math.hypot(*d) or 1; c.line([(m[0] - d[0] / l * .02 * k, m[1] - d[1] / l * .02 * k), (m[0] + d[0] / l * .02 * k, m[1] + d[1] / l * .02 * k)], .005, .010)


def torso(c, hip, sh, z, k=1.0, woman=False):
    mx, my = hip[0] * .55 + sh[0] * .45, hip[1] * .55 + sh[1] * .45; c.cap((sh[0], sh[1] - .035 * k), (mx, my), .084 * k, .055 * k, z, .75, .03); c.cap((mx, my), hip, .055 * k, .074 * k, z, .8, .03)
    for s in (-1, 1): c.ell((sh[0] + s * .073 * k, sh[1] - .006 * k), .040 * k, .035 * k, 0, z + .008, .9, .02)
    if woman:
        for s in (-1, 1): c.ell((sh[0] + s * .034 * k, sh[1] - .058 * k), .028 * k, .027 * k, 0, z + .042, .9, .012)
    c.cap(sh, (sh[0], sh[1] + .045 * k), .024 * k, z=z, soft=.02)
    c.line([(sh[0] - .045 * k, sh[1] + .012 * k), (sh[0], sh[1] - .030 * k), (sh[0] + .045 * k, sh[1] + .012 * k)], .006, .014); c.line([(sh[0] - .062 * k, sh[1] + .006 * k), (sh[0], sh[1] - .062 * k), (sh[0] + .062 * k, sh[1] + .006 * k)], .004, .008)


def skirt(c, a, b, r0, r1, z, folds=2.0): c.cap(a, b, r0, r1, z, .72, .025, rib=(folds, .10))


@thing
def stand(c, hands=((-.13, .5), (.13, .5)), hair='crown', sway=.02, lean=0.0, woman=False, bend=(1, -1), z=.10, sash=True, turn=0.0):
    hip, sh = (sway, .485), (lean, .765); f = .05
    skirt(c, (sway * .8 - .018, .46), (-.036, .055), .068, .046, z, 1.6); skirt(c, (sway * .8 + .018, .46), (.038, .055), .068, .046, z + .012, 1.6)
    for s in (-1, 1): c.ell((s * f + turn * .02, .016), .034, .017, 0, z + .01, 1.2, .01)
    torso(c, hip, sh, z + .012, 1, woman); c.line([(sway - .07, .50), (sway, .475), (sway + .07, .50)], .009, .018); c.line([(sway - .066, .47), (sway, .44), (sway + .066, .47)], .005, .010)
    if sash: c.path([(sway + .05, .47), (sway + .10, .36), (sway + .085, .24)], .014, .02, z, .8); c.line([(sway, .46), (sway + .004, .28), (sway - .004, .12)], .010, .016)
    head(c, lean + turn * .01, .868, 0, hair, z + .07); arms(c, sh, hands, bend, z + .05)


@thing
def kneel(c, hands=((.17, .47), (.185, .475)), hair='crown', z=.10, woman=False):  # 侧着跪，脸朝 +x
    hip, sh = (-.02, .235), (.005, .505); skirt(c, hip, (.155, .070), .076, .056, z + .01, 1.4); skirt(c, (.150, .055), (-.09, .042), .048, .034, z, 1.4); c.ell((-.12, .035), .038, .020, .5, z, 1, .01)
    torso(c, hip, sh, z + .012, .97, woman); c.line([(-.082, .25), (-.02, .222), (.045, .245)], .009, .018); head(c, .022, .607, -.08, hair, z + .07); arms(c, sh, hands, (1, 1), z + .055)


@thing
def sit(c, hands=((-.12, .20), (.12, .20)), hair='crown', ease=False, z=.12, woman=False, bend=(1, -1)):  # 盘腿；ease：一膝竖起
    hip, sh = (0, .10), (0, .385); skirt(c, (-.03, .085), (-.175, .060), .066, .048, z, 1.3)
    if ease: skirt(c, (.03, .095), (.125, .225), .056, .042, z + .02, 1.3); skirt(c, (.125, .225), (.105, .035), .040, .026, z + .015, 1.3); c.ell((.125, .018), .036, .017, 0, z + .02, 1.1, .01)
    else: skirt(c, (.03, .085), (.175, .060), .066, .048, z, 1.3)
    skirt(c, (-.165, .050), (.05, .034), .034, .026, z + .025, 1.2)
    if not ease: skirt(c, (.165, .050), (-.05, .030), .034, .024, z + .038, 1.2)
    torso(c, hip, sh, z + .012, 1, woman); c.line([(-.07, .135), (0, .112), (.07, .135)], .009, .016); head(c, 0, .488, 0, hair, z + .07); arms(c, sh, hands, bend, z + .06)


@thing
def fly(c, hands=((.18, .30), (.10, .36)), hair='crown', z=.08):  # 飞着的天人：身子斜，两腿曲在后面，披帛飘起
    hip, sh = (-.055, .17), (.055, .30); c.path([(-.05, .33), (-.10, .45), (.03, .50), (.14, .44)], .012, .008, z - .02, .8); c.path([(.10, .22), (.02, .06), (-.10, .02), (-.17, .06)], .012, .008, z - .02, .8)
    skirt(c, hip, (-.19, .145), .056, .040, z + .01, 1.3); skirt(c, (-.19, .145), (-.275, .245), .038, .024, z, 1.3); skirt(c, (-.05, .15), (-.155, .085), .050, .038, z + .02, 1.3); skirt(c, (-.155, .085), (-.27, .125), .036, .022, z + .012, 1.3)
    torso(c, hip, sh, z + .012, .9); head(c, .094, .385, -.35, hair, z + .06, .95); arms(c, sh, hands, (-1, -1), z + .05, k=.95)


# ---------- 草木 ----------
@thing
def tree(c, h=.86, w=.20, kind=0, z=.06, seed=0):
    g = np.random.default_rng(seed + 5); c.path([(0, -.01), (.012, h * .25), (-.008, h * .52)], .022, .015, z + .01, 1); [c.path([(0, h * .42), (s * w * .4, h * .56), (s * w * .62, h * .68)], .010, .006, z + .01, 1) for s in (-1, 1)]
    if kind == 0:  # 一团团的叶，每团是一朵放开的叶子
        for i in range(19):
            a = i * 2.39996 + seed; r = math.sqrt((i + .3) / 19); x, y = math.cos(a) * r * w * .86, h * .74 + math.sin(a) * r * h * .23; q = .040 + .010 * g.random()
            for j in range(7): b = j / 7 * 6.283 + i; c.ell((x + math.cos(b) * q * .56, y + math.sin(b) * q * .56), q * .52, q * .24, b, z + .03 * (1 - r), 1, 0)
            c.ell((x, y), q * .22, q * .22, 0, z + .045 * (1 - r) + .01, 1, 0)
    elif kind == 1:  # 菩提：一片片垂着的心形叶
        for i in range(46):
            a = i * 2.39996 + seed; r = math.sqrt((i + .3) / 46); x, y = math.cos(a) * r * w, h * .74 + math.sin(a) * r * h * .24; b = -1.57 + (g.random() - .5) * 1.4; c.ell((x, y), .026, .016, b, z + .05 * (1 - r), 1.1, 0); c.line([(x - math.cos(b) * .02, y - math.sin(b) * .02), (x + math.cos(b) * .034, y + math.sin(b) * .034)], .0025, .007)
    else:  # 如意树：花串、一层层
        for i in range(6):
            y = h * (.52 + .085 * i); q = w * (1 - .14 * i)
            for s in np.linspace(-1, 1, 7 - i): c.ell((s * q, y + .03 * (1 - s * s)), .030, .026, 0, z + .03, 1, 0); c.ell((s * q, y + .03 * (1 - s * s)), .012, .012, 0, z + .055, 1, 0)


@thing
def palm(c, h=.84, z=.06, lean=.03):
    c.path([(0, -.01), (lean * .4, h * .4), (lean, h * .74)], .019, .013, z, 1.1)
    for i in range(12): t = i / 12 * .74; c.line([(lean * t / .74 - .018, h * t), (lean * t / .74 + .018, h * t + .006)], .004, .009)
    for i in range(11):
        a = -.55 + i / 10 * (math.pi + 1.1); L = .15 + .03 * (i % 2); P = curve([(lean, h * .74), (lean + math.cos(a) * L * .6, h * .74 + math.sin(a) * L * .62 + .03), (lean + math.cos(a) * L * 1.15, h * .74 + math.sin(a) * L * .72 - .02)], 9)
        for k in range(len(P) - 1):
            c.cap(P[k], P[k + 1], .006, z=z + .03, soft=0); dx, dy = P[k + 1][0] - P[k][0], P[k + 1][1] - P[k][1]; l = math.hypot(dx, dy)
            for s in (-1, 1): c.cap(P[k], (P[k][0] + (dx - s * dy * 1.3) / l * .034, P[k][1] + (dy + s * dx * 1.3) / l * .034), .006, .002, z + .012, 1, 0)
    for s in (-.02, .015, .03): c.ell((lean + s, h * .72), .015, .017, 0, z + .04, 1, 0)


@thing
def banana(c, h=.5, z=.06):
    c.cap((0, 0), (.01, h * .45), .026, .020, z, 1)
    for i, a in enumerate((2.5, 2.05, 1.6, 1.15, .7, .3)):
        P = curve([(.01, h * .44), (.01 + math.cos(a) * h * .3, h * .44 + math.sin(a) * h * .42), (.01 + math.cos(a) * h * .56, h * .44 + math.sin(a) * h * .40)], 7)
        for k in range(7): c.cap(P[k], P[k + 1], .034 * math.sin(math.pi * (k + .6) / 8), .034 * math.sin(math.pi * (k + 1.6) / 8.2) + .003, z + .01 * (i % 2), .5, .004)
        c.line(P, .003, .010)


@thing
def lotus(c, r=.09, z=.1, side=False, n=8):  # 莲花：正面放开，或侧面的莲座
    if side:
        for j, (q, y) in enumerate(((1, 0), (.86, .24))):
            for i in range(7): t = (i - 3) / 3; c.ell((t * r * q, r * (.36 + y - .10 * t * t)), r * .17, r * .36, -t * .5, z + .01 * j - .01 * abs(t), 1, 0)
    else:
        for j, (q, l) in enumerate(((.62, .38), (.36, .30))):
            for i in range(n): a = (i + .5 * j) / n * 6.283; c.ell((math.cos(a) * r * q, math.sin(a) * r * q), r * l, r * .20, a, z + .02 * j, 1, 0)
        c.ell((0, 0), r * .20, r * .20, 0, z + .05, .8, 0)


# ---------- 房舍、座、伞 ----------
@thing
def pavilion(c, w=.34, h=.86, z=.07, tiers=3, base=.10):
    for i, (q, y0, y1) in enumerate(((1.12, 0, base * .3), (1.02, base * .3, base * .72), (1.10, base * .72, base))): c.slab(-w * q, y0, w * q, y1, z + .03 + .012 * (i != 1))
    top = h * .66
    for x in ((-.9, -.62, .62, .9) if w > .25 else (-.86, .86)):
        c.cap((x * w, base), (x * w, top), .017, .014, z + .015, 1.1, 0)
        for y in (base + .02, top - .03, (base + top) / 2): c.ell((x * w, y), .025, .012, 0, z + .03, 1, 0)
    y, q = top, w * 1.16; H = (h - top) / tiers
    for i in range(tiers):
        c.slab(-q, y, q, y + H * .34, z + .06, .012); c.slab(-q * .82, y + H * .34, q * .82, y + H, z + .035, .010); m = max(3, int(q / .055))
        for k in range(-m, m + 1): c.ell((k / m * q * .94, y + H * .42), .016, .026, 0, z + .05, 1, 0)  # 檐上的小饰
        y += H; q *= .64
    c.ell((0, y + .02), .030, .034, 0, z + .04, 1, 0); c.cap((0, y + .04), (0, y + .10), .012, .003, z + .04, 1, 0)


@thing
def throne(c, w=.17, h=.11, back=True, z=.09, seat=True):
    if back: c.poly([(-w * .84, h), (-w * .84, h + .20), (-w * .45, h + .33), (0, h + .38), (w * .45, h + .33), (w * .84, h + .20), (w * .84, h)], z - .03, .012); [c.path([(s * w * .84, h + .02), (s * w * 1.0, h + .10), (s * w * .84, h + .20), (s * w * .5, h + .30), (0, h + .36)], .012, .010, z - .012, 1, 0) for s in (-1, 1)]
    for i, (q, a, b) in enumerate(((1.08, 0, .24), (.94, .24, .76), (1.10, .76, 1))): c.slab(-w * q, h * a, w * q, h * b, z + .02 + .015 * (i != 1))
    for k in (-.62, 0, .62): c.ell((k * w, h * .5), .024, h * .20, 0, z + .025, .8, 0)
    if seat: c.ell((0, h + .022), w * .78, .024, 0, z + .03, 1, 0, 3)


@thing
def umbrella(c, h=.5, r=.13, z=.10, tilt=0.0, tiers=1):
    x = -math.sin(tilt) * h; y = math.cos(tilt) * h; c.cap((0, 0), (x, y), .006, z=z, soft=0)
    for i in range(tiers):
        q = r * (1 - .28 * i); a = y + i * .055; c.poly([(x - q, a), (x - q * .86, a + q * .34), (x - q * .45, a + q * .60), (x, a + q * .68), (x + q * .45, a + q * .60), (x + q * .86, a + q * .34), (x + q, a)], z + .02, .03, dome=.05)
        for k in range(9): c.ell((x + (k / 4 - 1) * q * .94, a - .008), .009, .016, 0, z + .02, 1, 0)
        for k in (-.6, -.2, .2, .6): c.line([(x + k * q, a + .012), (x + k * q * .5, a + q * .58)], .003, .008)
    c.cap((x, y + r * .66 + (tiers - 1) * .055), (x, y + r * .66 + .05 + (tiers - 1) * .055), .010, .003, z + .03, 1, 0)


@thing
def banner(c, h=.8, z=.08, w=.05):
    c.cap((0, 0), (0, h), .006, z=z, soft=0); c.ell((0, h + .012), .014, .02, 0, z, 1, 0); P = curve([(0, h - .03), (.05, h - .10), (.035, h - .22), (.07, h - .36)], 12)
    for i in range(12): c.cap((P[i][0] + .012, P[i][1]), (P[i + 1][0] + .012, P[i + 1][1]), w * (.55 + .2 * math.sin(i * .9)), z=z - .01, d=.4, soft=.01)


@thing
def shrine(c, h=.6, z=.08):  # 一座小塔：座、钟身、收尖的刹；没有伞
    for q, a, b in ((.36, 0, .07), (.31, .07, .12), (.34, .12, .17)): c.slab(-h * q, h * a, h * q, h * b, z + .03)
    c.poly([(-h * .27, h * .17), (-h * .275, h * .34), (-h * .22, h * .50), (-h * .10, h * .58), (h * .10, h * .58), (h * .22, h * .50), (h * .275, h * .34), (h * .27, h * .17)], z + .02, .03, dome=.22); c.line([(-h * .26, h * .30), (0, h * .28), (h * .26, h * .30)], .006, .012); c.slab(-h * .09, h * .58, h * .09, h * .67, z + .06); c.cap((0, h * .67), (0, h), .030 * h / .5, .004, z + .04, 1, 0)
    for i in range(9): x = (i / 4 - 1) * h * .30; c.ell((x, h * .185), .020 * h / .6, .026 * h / .6, 0, z + .06, 1, 0)


@thing
def wall(c, w=.5, h=.5, z=.05, gate=True):  # 城：雉堞、门
    c.slab(-w, 0, w, h, z + .01)
    for i in range(int(w / .035)): x = -w + .03 + i * .07; c.slab(x - .022, h, x + .022, h + .05, z + .01) if x < w - .02 else None
    for j in range(1, int(h / .06)): c.line([(-w, j * .06), (w, j * .06)], .004, -.010); [c.line([(-w + .06 + i * .12 + (j % 2) * .06, (j - 1) * .06), (-w + .06 + i * .12 + (j % 2) * .06, j * .06)], .004, -.010) for i in range(int(w * 2 / .12))]
    if gate: c.slab(-.115, 0, .115, h + .13, z + .05); c.poly([(-.15, h + .13), (-.10, h + .22), (0, h + .30), (.10, h + .22), (.15, h + .13)], z + .06, .02); c.slab(-.085, 0, -.060, h * .74, z + .085); c.slab(.060, 0, .085, h * .74, z + .085); c.slab(-.10, h * .74, .10, h * .80, z + .10); [c.ell((x, h * .87), .020, .030, 0, z + .06, 1, 0) for x in (-.07, 0, .07)]; [c.line([(x, .02), (x, h * .72)], .004, -.012) for x in (-.03, 0, .03)]


# ---------- 走兽 ----------
@thing
def elephant(c, z=.10, trunk='down', walk=.03, cloth=True):  # 朝 +x，身高约 .5
    for x, s, q in ((-.17, 0, 0), (.12, 0, 0), (-.215, walk, .03), (.075, -walk, .03)): c.cap((x, .22), (x + s, .035), .050, .040, z + q - .01, .8, .03); c.ell((x + s + .005, .022), .046, .022, 0, z + q, 1, .01); [c.ell((x + s + .02 + i * .013, .014), .008, .010, 0, z + q + .035, 1, 0) for i in (0, 1)]
    c.ell((-.05, .30), .215, .145, .03, z + .03, .75, .04); c.ell((-.17, .285), .10, .125, 0, z + .035, .7, .04); c.ell((.165, .385), .098, .105, -.1, z + .06, .95, .04); c.ell((.150, .465), .040, .034, 0, z + .08, .9, .03); c.ell((.205, .455), .040, .036, 0, z + .08, .9, .03)
    P = {'down': [(.235, .36), (.285, .26), (.280, .13), (.305, .06), (.345, .07)], 'up': [(.235, .36), (.31, .30), (.37, .36), (.36, .47), (.31, .53)], 'offer': [(.235, .36), (.30, .27), (.37, .25), (.42, .31), (.41, .37)]}[trunk]; c.path(P, .046, .017, z + .06, 1, .02); [c.line([(x - .02, y - .012), (x + .025, y - .004)], .003, -.008) for x, y in curve(P, 9)[2:8]]
    for q in (0, .017): c.path([(.225, .325 - q), (.265, .285 - q), (.315, .285 - q)], .013, .005, z + .10 + q, 1, 0)
    c.ell((.085, .375), .072, .095, .25, z + .085, .5, .0); c.line([(.045, .43), (.10, .33), (.125, .42)], .004, .010); c.path([(-.262, .35), (-.29, .24), (-.28, .13)], .011, .008, z + .02, 1); c.ell((.182, .395), .010, .008, 0, z + .165, 1, 0)
    if cloth: c.poly([(-.145, .44), (-.15, .20), (.0, .19), (.015, .43)], z + .115, .008, dome=.02); c.line([(-.135, .22), (-.005, .21)], .005, .012); [c.ell((-.135 + i * .026, .192), .008, .012, 0, z + .11, 1, 0) for i in range(6)]


@thing
def horse(c, z=.10, gallop=True, saddle=True):  # 朝 +x，身长约 .55
    L = (((.13, .27), (.215, .215), (.205, .115)), ((.10, .26), (.145, .16), (.115, .075)), ((-.17, .28), (-.215, .185), (-.27, .105)), ((-.14, .27), (-.135, .17), (-.185, .085))) if gallop else (((.13, .27), (.135, .15), (.13, .03)), ((.10, .27), (.10, .15), (.09, .03)), ((-.17, .28), (-.185, .16), (-.17, .03)), ((-.14, .27), (-.145, .16), (-.13, .03)))
    for i, (a, b, d) in enumerate(L): q = z + (.03 if i % 2 else 0); c.cap(a, b, .040 if i > 1 else .032, .020, q, 1, .02); c.cap(b, d, .018, .013, q, 1.1, .01); c.ell((d[0] + .008, d[1] - .008), .020, .013, 0, q, 1.2, .006)
    c.cap((.10, .315), (-.13, .325), .078, .074, z + .025, .85, .04); c.ell((-.155, .325), .078, .080, 0, z + .03, .9, .03); c.cap((.125, .34), (.225, .515), .062, .040, z + .03, 1, .03); c.cap((.228, .535), (.305, .470), .034, .020, z + .045, 1.1, .02); c.ell((.215, .585), .010, .024, .15, z + .05, 1, 0); c.ell((.236, .582), .010, .024, .1, z + .06, 1, 0)
    for i in range(8): t = i / 7; c.ell((.105 + .098 * t, .40 + .17 * t), .024, .015, .6, z + .055, 1.1, 0)
    c.path([(-.225, .36), (-.285, .33), (-.305, .22), (-.33, .16)], .020, .012, z + .01, 1); c.line([(.235, .50), (.275, .52)], .004, .012); c.line([(.262, .475), (.275, .515)], .004, .010); c.line([(.25, .49), (.13, .40), (.05, .40)], .003, .009)
    if saddle: c.poly([(-.085, .405), (-.09, .255), (.055, .255), (.05, .405)], z + .10, .008, dome=.02); c.ell((-.02, .405), .070, .020, 0, z + .10, 1, 0); c.line([(-.08, .272), (.046, .272)], .005, .012)


@thing
def deer(c, z=.10, horns=False, look=0):  # 跪卧，朝 +x
    c.ell((-.03, .085), .135, .070, .06, z + .02, .95, .03); c.ell((-.115, .085), .062, .066, 0, z + .03, .9, .03); c.path([(-.10, .035), (-.02, .022), (.02, .03)], .020, .012, z + .06, 1); c.path([(.07, .06), (.135, .045), (.075, .022)], .018, .011, z + .05, 1); c.cap((.075, .12), (.125, .235), .046, .026, z + .02, 1, .03)
    X = 1 if not look else -1; c.cap((.128, .255), (.128 + X * .062, .235), .025, .013, z + .05, 1.1, .01); c.ell((.118 - X * .02, .283), .026, .010, 2.4 if X > 0 else .7, z + .05, 1.2, 0); c.ell((.125 + X * .003, .287), .022, .009, 1.7, z + .06, 1.2, 0)
    if horns: c.path([(.125, .285), (.105, .35), (.135, .41)], .007, .004, z + .04, 1); c.path([(.112, .335), (.075, .365)], .005, .003, z + .04, 1); c.path([(.118, .37), (.155, .385)], .005, .003, z + .04, 1)
    for i in range(9): c.ell((-.12 + .022 * i, .10 + .018 * math.sin(i * 2.3)), .006, .005, 0, z + .085, 1, 0)


@thing
def ox(c, z=.10, step=.02):  # 朝 +x
    for x, s, q in ((-.17, 0, 0), (.10, 0, 0), (-.13, step, .03), (.065, -step, .03)): c.cap((x, .17), (x + s, .025), .032, .020, z + q, .9, .02); c.ell((x + s + .004, .014), .024, .014, 0, z + q, 1.2, .005)
    c.cap((.09, .225), (-.15, .215), .082, .075, z + .03, .85, .04); c.ell((.075, .305), .050, .034, .1, z + .035, 1, .03); c.cap((.12, .24), (.205, .285), .056, .040, z + .04, 1, .03); c.cap((.215, .295), (.275, .240), .034, .022, z + .06, 1.1, .02); c.path([(.215, .32), (.235, .375), (.275, .395)], .011, .004, z + .06, 1); c.ell((.185, .315), .028, .011, .4, z + .08, 1, 0); c.path([(-.225, .25), (-.25, .16), (-.245, .08)], .009, .012, z, 1); c.line([(.13, .19), (.16, .15), (.185, .235)], .005, .010)


@thing
def goose(c, z=.10):
    c.ell((0, .05), .062, .036, .12, z, 1, .02); c.path([(.045, .065), (.085, .11), (.070, .155), (.090, .170)], .014, .010, z + .01, 1); c.cap((.09, .17), (.118, .162), .008, .003, z + .015, 1); c.path([(-.05, .06), (-.09, .09), (-.075, .125)], .018, .006, z, 1); [c.line([(-.04 + .02 * i, .065), (-.055 + .02 * i, .035)], .003, .009) for i in range(4)]


@thing
def wheel(c, r=.17, z=.10):  # 法轮在座上
    for q, a, b in ((.9, 0, .05), (.62, .05, .16), (.85, .16, .20)): c.slab(-r * q, a, r * q, b, z + .02 + .015 * (q > .7))
    y = .21 + r; n = 40; [c.cap((math.cos(i / n * 6.2832) * r * .9, y + math.sin(i / n * 6.2832) * r * .9), (math.cos((i + 1) / n * 6.2832) * r * .9, y + math.sin((i + 1) / n * 6.2832) * r * .9), .024, z=z + .02, soft=0) for i in range(n)]
    for i in range(8): a = i / 8 * 6.2832; c.cap((math.cos(a) * r * .2, y + math.sin(a) * r * .2), (math.cos(a) * r * .84, y + math.sin(a) * r * .84), .012, .015, z + .01, 1.1, 0); c.ell((math.cos(a + .39) * r * .9, y + math.sin(a + .39) * r * .9), .012, .012, 0, z + .042, 1, 0)
    c.ell((0, y), r * .24, r * .24, 0, z + .03, .9, 0); c.ell((0, y), r * .09, r * .09, 0, z + .06, 1, 0)


@thing
def ship(c, z=.08):  # 船：弯的船身、两张斜帆、舷外的浮木，在浪上
    c.poly([(-.52, .24), (-.40, .13), (-.20, .08), (.20, .08), (.42, .14), (.58, .30), (.50, .31), (.36, .22), (-.34, .22), (-.46, .27)], z + .05, .03, dome=.12); [c.line([(-.44, .20 - .03 * i), (-.2, .165 - .03 * i), (.2, .165 - .03 * i), (.47, .235 - .03 * i)], .004, .010) for i in range(3)]
    for x, h in ((-.12, .68), (.20, .60)): c.cap((x, .2), (x + .01, .2 + h), .011, .008, z + .02, 1, 0); c.poly([(x - .17, .36), (x - .10, .30 + h * .88), (x + .15, .22 + h * .98), (x + .13, .34)], z + .03, .012, dome=.06); [c.line([(x - .16 + .012 * i, .36 + .11 * i), (x + .13, .35 + .12 * i)], .003, .009) for i in range(5)]
    c.path([(-.34, .055), (0, .035), (.34, .06)], .015, z=z + .09, soft=0); [c.path([(x, .16), (x + .02, .12), (x + .02, .05)], .008, z=z + .09, soft=0) for x in (-.24, -.02, .2)]
    c.path([(-.50, .25), (-.60, .33), (-.55, .40)], .014, .006, z + .04, 1)


@thing
def waves(c, w=1.0, h=.11, z=.05, rows=3):
    for j in range(rows):
        for i in range(int(w / .09) + 1): x = i * .09 + (j % 2) * .045; [c.path([(x - .045 + .004 * k, h * (1 - j / rows) - .03 + .001 * k), (x - .02, h * (1 - j / rows) + .012 - .014 * k), (x + .02, h * (1 - j / rows) + .012 - .014 * k), (x + .045 - .004 * k, h * (1 - j / rows) - .03 + .001 * k)], .007, z=z + .012 * j + .004 * k, d=1, soft=0) for k in (0, 1)]


@thing
def cloud(c, w=.2, z=.03):  # 一朵朵卷着的云头
    for i, (x, y, r) in enumerate(((-.8, .0, .05), (-.35, .035, .066), (.12, .015, .058), (.52, .04, .048), (.88, .0, .036))):
        x *= w; c.ell((x, y), r * 1.25, r, 0, z + .012 * (i % 2), .7, .01); c.line([(x + r * .75, y - r * .1), (x + r * .2, y + r * .62), (x - r * .55, y + r * .25), (x - r * .25, y - r * .38), (x + r * .20, y - r * .06)], .005, .014, 14)
    c.path([(-1.3 * w, -.012), (0, -.028), (1.3 * w, -.012)], .012, .006, z, .8, .01)


@thing
def flower(c, r=.035, z=.05, n=6):
    for i in range(n): a = i / n * 6.2832 + .3; c.ell((math.cos(a) * r * .6, math.sin(a) * r * .6), r * .44, r * .27, a, z, 1, 0)
    c.ell((0, 0), r * .24, r * .24, 0, z + .03, 1, 0)


@thing
def sprig(c, h=.14, z=.04, lean=.02):  # 地上长的花草
    for s in (-1, -.4, .3, 1):
        P = curve([(0, 0), (s * h * .20 + lean * .5, h * .55), (s * h * .48 + lean, h * (1 - .22 * abs(s)))], 5); [c.cap(P[k], P[k + 1], .013 * math.sin(math.pi * (k + 1) / 7) + .003, z=z, d=.7, soft=.004) for k in range(5)]
    for i in range(5): a = i / 5 * 6.283; c.ell((lean + math.cos(a) * h * .13, h * 1.02 + math.sin(a) * h * .13), h * .13, h * .08, a, z + .02, 1, 0)


def fill(c, seed=0, rain=True):  # 空着的地方不留白：天上飘着花（经里常说雨众天华）、云，地上长着花草
    g = np.random.default_rng(seed); room = lambda x, y, r: x - r > .03 and x + r < c.w - .03 and y + r < .97 and not (c.h[int((y - r) * R):int((y + r) * R), int((x - r) * R):int((x + r) * R)] > .001).any()
    for i in range(400):
        x, y = g.uniform(.1, c.w - .1), g.uniform(.80, .90)
        if room(x, y, .11) and room(x - .1, y, .08) and room(x + .1, y, .08): A(c, cloud, x, y, g.uniform(.85, 1.15), w=.13)
    for i in range(300):
        x, h = g.uniform(.06, c.w - .06), g.uniform(.13, .24)
        if room(x, .07 + h * .5, h * .46): A(c, sprig, x, .05, 1, g.random() < .5, h=h, lean=g.uniform(-.02, .03))
    for r, k in ((.048, 1.9), (.036, 3.1), (.026, 4.6)):  # 稀稀落落，越往下越少
        for i in range(260 if rain else 0):
            x, y = g.uniform(.05, c.w - .05), 1 - .60 * g.random() ** 1.3
            if room(x, y, r * k * .72) and room(x, y, r * 1.6): A(c, flower, x, y, r=r, n=int(g.integers(5, 8)))


@thing
def barn(c, w=.22, h=.62, z=.07):  # 稻仓：高脚，两头翘的屋顶
    for x in (-.8, -.27, .27, .8): c.cap((x * w, 0), (x * w, h * .34), .016, z=z, soft=0); c.ell((x * w, h * .30), .030, .012, 0, z + .02, 1, 0)
    c.slab(-w * 1.02, h * .34, w * 1.02, h * .39, z + .05); c.poly([(-w * .86, h * .39), (-w * 1.0, h * .62), (w * 1.0, h * .62), (w * .86, h * .39)], z + .03, .01); [c.line([(x * w, h * .40), (x * w * 1.14, h * .61)], .003, .009) for x in np.linspace(-.8, .8, 9)]
    c.poly([(-w * 1.18, h * .60), (-w * 1.36, h * 1.0), (-w * .6, h * .92), (w * .6, h * .92), (w * 1.36, h * 1.0), (w * 1.18, h * .60)], z + .06, .02); [c.line([(-w * 1.2, h * y), (0, h * (y - .02)), (w * 1.2, h * y)], .003, .010) for y in np.linspace(.66, .88, 6)]


@thing
def rice(c, w=.3, z=.05):
    for i in range(int(w / .035)):
        x = i * .035 - w / 2; h = .10 + .03 * math.sin(i * 2.1)
        for s in (-1, 0, 1): c.path([(x, 0), (x + s * .012, h * .6), (x + s * .032, h * (1 - .2 * abs(s)))], .005, .003, z, 1, 0)
        for k in range(3): c.ell((x + .03 + k * .006, h - .012 * k), .007, .005, .8, z + .02, 1, 0)


@thing
def tray(c, z=.16, what='lotus'):
    c.ell((0, 0), .045, .012, 0, z, 1, 0); [c.ell((x, .018 + .008 * (abs(x) < .01)), .013, .016, 0, z + .01, 1, 0) for x in (-.026, 0, .026)]


@thing
def stem(c, pts, bloom=.03, z=.18):
    c.path(pts, .006, .005, z, 1, 0); x, y = pts[-1]; [c.ell((x + math.cos(a) * bloom * .5, y + bloom * .3 + math.sin(a) * bloom * .4), bloom * .55, bloom * .26, a, z + .012, 1, 0) for a in np.linspace(.35, 2.79, 5)]


@thing
def hut(c, h=.52, z=.07):  # 林中修行人的草庵
    c.poly([(-.17, 0), (-.17, h * .42), (.17, h * .42), (.17, 0)], z, .01); c.poly([(-.23, h * .38), (-.12, h * .82), (0, h), (.12, h * .82), (.23, h * .38)], z + .05, .03, dome=.06); [c.line([(x, h * .40), (x * .35, h * .92)], .003, .010) for x in np.linspace(-.2, .2, 11)]; c.slab(-.075, 0, .075, h * .36, z + .02, 0)


@thing
def rocks(c, w=.3, h=.2, z=.05, seed=1):  # 山石：一格格凹凸的方块
    g = np.random.default_rng(seed); n = int(w / .06)
    for i in range(n):
        x = (i / (n - 1) - .5) * w; top = h * (1 - .8 * abs(i / (n - 1) - .5) * 2) * (.7 + .5 * g.random()) + .03; y = 0
        while y < top: k = .035 + .025 * g.random(); c.slab(x - .034, y, x + .034, y + k, z + .03 * g.random(), .012); y += k * .9


# ---------- 一格一格的构图 ----------
def ground(c, h=.055):  # 脚下一条石边
    c.begin(); c.marks = np.zeros(c.h.shape, np.float32); c.slab(0, 0, c.w, h, .13, .014); c.end()


def A(c, f, x, y=.055, k=1.0, flip=False, *a, **o):
    with c.at(x, y, k, flip): f(c, *a, **o)


JOIN = ((.165, .475), (.18, .48))  # 合掌


def conception(c):  # 入胎：宫里卧着的夫人，白象从云里下来（《普曜经》卷一）
    A(c, tree, 3.78, kind=2, h=.86, w=.17, seed=3); A(c, pavilion, 2.72, w=.62, h=.88, tiers=2); A(c, cloud, 1.0, .60, 1.1); A(c, cloud, .72, .80, .8); A(c, cloud, 1.5, .84, .7)
    A(c, elephant, 1.12, .60, .74, trunk='offer', cloth=False, walk=.05); A(c, umbrella, .98, .78, .7, h=.10, r=.17); A(c, fly, .42, .56, .82); A(c, fly, .62, .22, .74, hands=((.18, .28), (.20, .32)))
    c.begin(); c.marks = np.zeros(c.h.shape, np.float32); c.slab(2.24, .155, 3.20, .26, .15); c.ell((2.74, .275), .47, .035, 0, .17, 1, 0, 4); [c.ell((x, .205), .024, .032, 0, .16, 1, 0) for x in np.linspace(2.3, 3.14, 8)]
    skirt(c, (2.75, .345), (3.12, .325), .062, .036, .19, 1.4); skirt(c, (2.72, .335), (2.98, .350), .060, .040, .20, 1.4); torso_side(c); c.end()
    for x, f in ((2.03, False), (1.80, False)): A(c, stand, x, k=.80, flip=f, hands=((-.06, .52), (.14, .60)), hair='bun', woman=True)
    A(c, stand, 3.46, k=.80, flip=True, hands=((-.05, .50), (.15, .70)), hair='bun', woman=True); A(c, stem, 3.46 - .15 * .8, .055 + .58 * .8, .8, False, [(0, 0), (-.01, .16), (.0, .26)]); A(c, sit, 1.52, .055, .82, hair='bun', woman=True, hands=((-.12, .20), (.06, .30)))
    A(c, stand, .16, k=.82, hair='crown', hands=JOIN2)


JOIN2 = ((.02, .66), (.035, .665))


def torso_side(c):  # 侧卧的上身：头枕在左边
    c.cap((2.70, .345), (2.55, .365), .050, .060, .20, .9, .03); c.cap((2.55, .365), (2.50, .375), .030, z=.20); c.ell((2.435, .395), .058, .046, .2, .22, 1, .01); c.ell((2.395, .405), .036, .044, 0, .21, 1, .01); c.ell((2.40, .345), .085, .032, 0, .185, 1, 0, 3); c.cap((2.57, .39), (2.72, .40), .020, .016, .235, 1, .01); c.cap((2.55, .345), (2.45, .335), .020, .016, .215, 1, .01); c.line([(2.52, .34), (2.50, .375), (2.52, .41)], .006, .012)


def departure(c):  # 出家：天人托着马蹄，鞍是空的，上面张着伞（《普曜经》）
    A(c, wall, .36, w=.36, h=.52); A(c, stand, .84, k=.82, hands=((.10, .62), (.17, .60)), hair='turban', sway=.03); A(c, umbrella, 1.93, .55, 1, h=.10, r=.20, tiers=2)
    A(c, horse, 1.95, .27, 1.02); [A(c, fly, x, .055, .72, f, hands=((.10, .40), (.19, .38))) for x, f in ((1.66, False), (2.36, True))]; A(c, sit, 1.98, .02, .78, hands=((-.13, .42), (.14, .42)), z=.09)
    A(c, stand, 1.30, k=.84, hands=((.02, .56), (.20, .64)), hair='bun'); A(c, fly, 1.20, .56, .74); A(c, fly, 2.74, .54, .74, True, hands=((.18, .28), (.20, .32))); A(c, cloud, .98, .90, .7); A(c, cloud, 2.6, .93, .7)
    A(c, banner, 2.86, h=.50); A(c, stand, 3.02, k=.84, flip=True, hands=((-.12, .50), (.13, .60))); A(c, stand, 3.30, k=.80, flip=True, hands=JOIN2); A(c, tree, 3.74, h=.88, w=.21, seed=8)


def turning(c):  # 转法轮：座上只有轮，两只鹿，五个人合掌（《普曜经》卷八）
    A(c, tree, .30, h=.9, w=.22, kind=1, seed=1); A(c, tree, 3.72, h=.9, w=.22, kind=1, seed=4); A(c, throne, 2.0, w=.30, h=.14, seat=False); A(c, umbrella, 2.0, .055, 1, h=.72, r=.22, tiers=2); A(c, wheel, 2.0, .13, 1.0, r=.165)
    A(c, deer, 1.52, k=.98); A(c, deer, 2.48, k=.98, flip=True, horns=True); [A(c, kneel, x, k=.92, hair='jata') for x in (1.18, .86, .56)]; [A(c, kneel, x, k=.92, flip=True, hair='jata') for x in (2.86, 3.20)]; A(c, fly, 1.42, .52, .84); A(c, fly, 2.58, .52, .84, True); A(c, cloud, .98, .82, .8); A(c, cloud, 3.05, .82, .8); A(c, sit, 3.48, k=.8, hands=JOIN3)


JOIN3 = ((-.012, .30), (.012, .30))


def visit(c):  # 善财参访：善知识坐在楼阁里的座上，善财合掌跪着，后面跟着的人（《入法界品》）
    A(c, pavilion, 2.78, w=.42, h=.94, tiers=3, base=.12); A(c, throne, 2.78, .17, .9, w=.20, h=.10); A(c, sit, 2.78, .265, .92, ease=True, hands=((-.15, .16), (.13, .34)))
    A(c, kneel, 2.08, k=.98, hair='boy'); A(c, stand, 1.66, k=.84, hands=((.02, .54), (.14, .66)), hair='crown'); A(c, umbrella, 1.80, .055 + .55, .9, h=.22, r=.15); A(c, stand, 1.32, k=.82, hands=((-.13, .50), (.12, .56)), hair='bun', woman=True); A(c, tray, 1.32 + .12 * .82, .055 + .58 * .82, .9)
    A(c, tree, .92, h=.88, w=.20, seed=11); A(c, sit, .50, k=.84, hands=JOIN3, hair='turban'); A(c, stand, .18, k=.80, hands=((-.12, .50), (.10, .62))); A(c, stand, 3.40, k=.84, flip=True, hands=((.04, .52), (.14, .62)), hair='crown'); A(c, stem, 3.40 - .14 * .84, .055 + .52, .8, False, [(0, 0), (-.012, .18), (0, .28)]); A(c, tree, 3.76, h=.86, w=.18, kind=2, seed=2)


def tower(c):  # 弥勒楼阁：弹指门开，善财在门前合掌（《入法界品》）；楼阁一重重，里面没有人
    for x, w, h, t in ((1.52, .23, .72, 3), (2.48, .23, .72, 3), (2.0, .32, .90, 4)): A(c, pavilion, x, w=w, h=h, tiers=t, base=.12)
    A(c, lotus, 2.0, .20, 1, r=.15, side=True); A(c, umbrella, 2.0, .20, 1, h=.26, r=.13); A(c, kneel, 1.06, k=1.0, hair='boy'); A(c, tree, .74, h=.88, w=.18, kind=2, seed=6); [A(c, stand, x, k=.82, hands=JOIN2) for x in (.44, .18)]; A(c, fly, 1.12, .60, .74); A(c, fly, 2.90, .60, .74, True)
    A(c, banner, 2.86, h=.62); A(c, stand, 3.04, k=.84, flip=True, hands=((-.12, .50), (.12, .64))); A(c, kneel, 3.38, k=.92, flip=True); A(c, tree, 3.76, h=.9, w=.2, seed=14)


# 半格：2.1 米左右的小景，两幅拼成一块
def h_teacher(c): A(c, throne, 1.30, k=1.15, w=.20, h=.13); A(c, umbrella, 1.30, .05, 1, h=.76, r=.20); A(c, sit, 1.30, .205, .98, ease=True, hands=((-.14, .17), (.12, .33))); A(c, kneel, .70, k=1.0, hair='boy'); A(c, stand, .30, k=.86, hands=JOIN2); A(c, stand, 1.78, k=.84, flip=True, hands=((.03, .54), (.13, .66)), hair='bun', woman=True)
def h_devas(c): [A(c, stand, x, k=.94, flip=f, sway=s, hands=((-.03, .60), (.14, .66)), hair='crown') or A(c, stem, x + (-.13 if f else .13), .055 + .60, .8, f, [(0, 0), (.03, .14), (.0, .25)]) for x, f, s in ((.28, False, .03), (.76, False, -.03), (1.24, True, .03), (1.72, True, -.02))]
def h_elephants(c): A(c, tree, 1.02, h=.9, w=.2, seed=21); A(c, elephant, .50, k=1.12, trunk='up', cloth=False); A(c, elephant, 1.54, k=1.0, flip=True, trunk='down', cloth=False, walk=-.03)
def h_deer(c): A(c, tree, .30, h=.9, w=.21, seed=31); A(c, tree, 1.58, h=.86, w=.20, kind=1, seed=33); A(c, rocks, 1.0, w=.5, h=.24); A(c, deer, .72, k=1.2, horns=True); A(c, deer, 1.28, k=1.1, flip=True); A(c, deer, 1.02, .27, .9, look=1)
def h_plough(c): A(c, palm, .20, h=.88); A(c, tree, 1.88, h=.8, w=.14, seed=41); A(c, ox, 1.36, k=1.12); A(c, ox, 1.24, .075, 1.12, step=-.02); c.begin(); c.marks = np.zeros(c.h.shape, np.float32); c.path([(1.42, .37), (1.05, .28), (.80, .12)], .012, z=.24, soft=0); c.path([(.80, .12), (.70, .06), (.62, .05)], .02, .008, .22, 1, 0); c.path([(.80, .12), (.70, .28), (.68, .42)], .012, z=.22, soft=0); c.end(); A(c, stand, .52, k=.86, hands=((.10, .52), (.19, .47)), hair='turban', lean=.03, sash=False)
def h_barn(c): A(c, barn, .52, k=1.2); A(c, banana, 1.06, k=1.1); A(c, palm, 1.78, h=.9, lean=-.03); A(c, stand, 1.42, k=.84, flip=True, hands=((-.05, .60), (.12, .60)), hair='bun', woman=True); A(c, tray, 1.42 - .10, .055 + .54, 1.1); A(c, rice, 1.2, w=.3)
def h_women(c): [A(c, stand, x, k=.92, flip=f, sway=s, hands=((-.13, .49), (.10, .64)), hair='bun', woman=True) or A(c, tray, x + (-.10 if f else .10), .055 + .62, .95) for x, f, s in ((.26, False, .03), (.66, False, .02))]; A(c, throne, 1.24, w=.19, h=.12); A(c, sit, 1.24, .18, .95, ease=True, hair='bun', woman=True); A(c, stand, 1.74, k=.9, flip=True, hands=((.02, .52), (.14, .60)), hair='bun', woman=True)
def h_ship(c): A(c, ship, 1.0, .10, 1.08); [A(c, sit, x, .30, .46, hands=((-.10, .24), (.12, .24)), hair=h) for x, h in ((.72, 'turban'), (.98, 'boy'), (1.22, 'turban'))]; A(c, waves, -.02, .035, 1, w=2.05); A(c, cloud, 1.74, .84, .8); A(c, cloud, .16, .80, .8)
def h_city(c): A(c, wall, 1.36, w=.62, h=.50); A(c, pavilion, .98, .55, .42, w=.30, h=.86, tiers=2); A(c, pavilion, 1.76, .55, .42, w=.30, h=.86, tiers=2); A(c, stand, .62, k=.86, hands=JOIN2, hair='boy'); A(c, stand, .26, k=.88, hands=((-.13, .50), (.12, .66)))
def h_procession(c): A(c, elephant, 1.18, k=1.06, trunk='down'); A(c, umbrella, 1.10, .52, 1, h=.16, r=.18); A(c, banner, .56, h=.86); A(c, stand, .42, k=.86, hands=((.03, .56), (.16, .60)), hair='turban'); A(c, banner, .16, h=.80); A(c, stand, 1.78, k=.86, hands=((-.13, .50), (.12, .62)))
def h_pond(c): A(c, waves, -.02, .04, 1, w=2.05, h=.16, rows=3); [A(c, stem, x, .12, 1, False, [(0, 0), (s * .03, h * .5), (s * .01, h)], b) for x, h, b, s in ((.24, .46, .062, 1), (.48, .30, .05, -1), (.80, .52, .07, 1), (1.24, .34, .055, -1), (1.50, .50, .066, 1), (1.80, .30, .05, 1))]; [A(c, goose, x, .15, 1.25, f) for x, f in ((.62, False), (1.06, True), (1.66, True))]; A(c, cloud, .5, .88, .9); A(c, cloud, 1.5, .88, .9)
def h_wishing(c): A(c, tree, 1.0, h=.92, w=.26, kind=2, seed=51); [A(c, lotus, x, .12, 1, r=.085, z=.13) for x in (.84, 1.16)]; [A(c, kneel, x, k=.94, flip=f, hands=((.13, .43), (.18, .50))) for x, f in ((.42, False), (1.58, True))]; [A(c, fly, x, .56, .76, f) for x, f in ((.36, False), (1.64, True))]; [A(c, goose, x, .055, .8, f) for x, f in ((.12, False), (1.88, True))]
def h_shrine(c): A(c, shrine, 1.0, k=1.0, h=.82); [A(c, kneel, x, k=.96, flip=f, hair=h) for x, f, h in ((.42, False, 'boy'), (1.58, True, 'crown'))]; [A(c, fly, x, .52, .80, f, hands=((.18, .28), (.20, .32))) for x, f in ((.40, False), (1.60, True))]; [A(c, stand, x, k=.72, flip=f, hands=JOIN2) for x, f in ((.10, False), (1.90, True))]
def h_throne(c): A(c, tree, 1.0, h=.94, w=.32, kind=1, seed=61); A(c, throne, 1.0, k=1.1, w=.26, h=.14); A(c, lotus, 1.0, .20, 1, r=.15, side=True, z=.13); [A(c, stand, x, k=.90, flip=f, hands=((-.02, .55), (.14, .62))) for x, f in ((.50, False), (1.50, True))]; [A(c, kneel, x, k=.88, flip=f) for x, f in ((.18, False), (1.82, True))]
def h_hermit(c): A(c, hut, .52, k=1.25); A(c, tree, .98, h=.9, w=.19, seed=71); A(c, rocks, 1.40, w=.44, h=.14); A(c, sit, 1.40, .15, .92, hair='jata', ease=True, hands=((-.13, .16), (.12, .28))); A(c, deer, 1.80, k=.95, flip=True); A(c, kneel, 1.02, k=.0001)
def h_animals(c): A(c, rocks, .34, w=.62, h=.46, seed=4); A(c, rocks, 1.70, w=.56, h=.36, seed=9); A(c, tree, 1.02, h=.9, w=.22, seed=81); A(c, deer, .34, .36, .8); A(c, elephant, 1.42, k=.82, flip=True, cloth=False, trunk='down'); A(c, goose, .74, .055, 1.1); A(c, deer, 1.76, .34, .75, True, horns=True)
def h_music(c): A(c, sit, .34, k=.98, hands=((-.13, .22), (.12, .30)), ease=True); [A(c, stand, x, k=.94, flip=f, sway=.05, hands=h, bend=b) for x, f, h, b in ((.86, False, ((-.19, .74), (.18, .56)), (-1, -1)), (1.32, True, ((-.17, .52), (.19, .78)), (1, 1)))]; A(c, sit, 1.76, k=.96, flip=True, hands=JOIN3); A(c, lotus, 1.09, .80, 1, r=.09)


def kala(c):  # 门楣上的 Kala：怒眼、阔鼻、上牙，两边翻卷的鬃；没有下巴。守门的兽面，不是人
    c.begin(); c.marks = np.zeros(c.h.shape, np.float32); z = .10
    for s in (-1, 1):
        for i in range(9): a = .10 + i * .30; x, y = 1 + s * math.cos(a) * .62, .36 + math.sin(a) * .44; c.path([(1 + s * math.cos(a) * .40, .36 + math.sin(a) * .30), (x, y), (x + s * .06 * math.cos(a + 1.2), y + .08)], .052, .014, z, .8, .01)
        c.path([(1 + s * .45, .20), (1 + s * .70, .12), (1 + s * .88, .24), (1 + s * .78, .36), (1 + s * .68, .28)], .050, .018, z, .9, .01)
    c.ell((1, .42), .46, .34, 0, z + .06, .5, .04); [c.ell((1 + s * .20, .50), .125, .105, 0, z + .18, 1, .02) for s in (-1, 1)]; [c.ell((1 + s * .20, .485), .055, .055, 0, z + .28, 1, 0) for s in (-1, 1)]; [c.path([(1 + s * .06, .60), (1 + s * .20, .69), (1 + s * .38, .60)], .034, .02, z + .22, 1, .01) for s in (-1, 1)]
    c.ell((1, .37), .13, .10, 0, z + .24, 1, .02); [c.ell((1 + s * .10, .33), .062, .052, 0, z + .26, 1, .01) for s in (-1, 1)]; c.path([(.60, .24), (.80, .22), (1, .25), (1.2, .22), (1.4, .24)], .050, z=z + .18, d=1, soft=.02); [c.poly([(x - .036, .20), (x + .036, .20), (x, .10)], z + .26, .02) for x in np.linspace(.70, 1.30, 7)]; [c.path([(1 + s * .36, .22), (1 + s * .42, .10), (1 + s * .37, .03)], .034, .006, z + .22, 1, 0) for s in (-1, 1)]
    c.ell((1, .74), .07, .09, 0, z + .16, 1, .02); [c.ell((1 + s * .42, .46), .06, .09, .4 * s, z + .10, 1, .02) for s in (-1, 1)]; c.end()


WIDE = [conception, departure, turning, visit, tower]
HALF = [h_teacher, h_devas, h_elephants, h_deer, h_plough, h_barn, h_women, h_ship, h_city, h_procession, h_pond, h_wishing, h_shrine, h_throne, h_hermit, h_animals, h_music]


def bands():  # 三条花边：卷草、莲瓣、花串。一单位是这一条的高，整张宽都接得上
    out = []; w = 2048 / 96; c = Cell(w); n = 18; L = w / n
    for i in range(-1, n + 1):  # 卷草：一根藤上下弯，每一弯里卷着叶和花
        x = (i + .5) * L; s = 1 if i % 2 else -1; c.begin(); c.marks = np.zeros(c.h.shape, np.float32); c.path([(x - L / 2, .5), (x - L * .25, .5 + s * .36), (x + L * .25, .5 + s * .36), (x + L / 2, .5)], .045, z=.08, soft=0); c.path([(x - L * .30, .5 + s * .30), (x - L * .36, .5 - s * .10), (x - L * .06, .5 - s * .36), (x + L * .28, .5 - s * .14), (x + L * .16, .5 + s * .14)], .040, .022, .09, 1, 0)
        for px, py, a in ((-.42, -.24, 2.6), (-.20, -.42, 3.3), (.24, -.40, .2), (.40, -.10, 1.3), (.02, .24, .4)): c.ell((x + L * px, .5 + s * py), .11, .050, a * s, .09, 1, 0)
        c.end(); A(c, flower, x + L * .02, .5 - s * .06, r=.24, z=.12, n=8)
    out.append((c.h, 96)); w = 32; c = Cell(w); n = 36; L = w / n
    for j in (0, 1):  # 莲瓣：后面一层露出尖，前面一层压着
        for i in range(-1, n + 1): x = (i + .5 * j) * L; c.begin(); c.marks = np.zeros(c.h.shape, np.float32); c.poly([(x + L * a, b) for a, b in ((-.40, .02), (-.47, .40), (-.38, .70), (-.16, .90), (0, .98), (.16, .90), (.38, .70), (.47, .40), (.40, .02))], .05 + .07 * j, .05, dome=.16); c.line([(x - L * .30, .10), (x - L * .30, .55), (x, .84), (x + L * .30, .55), (x + L * .30, .10)], .035, .03); c.end()
    out.append((c.h, 64)); w = 2048 / 96; c = Cell(w); n = 12; L = w / n
    for i in range(-1, n + 1):  # 花串：一段段垂下来，中间挂铃，两端一朵花
        x = i * L; c.begin(); c.marks = np.zeros(c.h.shape, np.float32)
        for j in range(25): t = j / 24; c.ell((x + L * t, .80 - 1.75 * t * (1 - t)), .052, .046, 0, .08, 1, 0)
        c.ell((x + L / 2, .24), .075, .11, 0, .09, 1, 0); c.ell((x + L / 2, .10), .045, .045, 0, .10, 1, 0); c.path([(x - .06, .72), (x - .10, .40), (x - .05, .08)], .05, .06, .08, .8, 0); c.path([(x + .06, .72), (x + .10, .40), (x + .05, .08)], .05, .06, .09, .8, 0); c.end(); A(c, flower, x, .78, r=.20, z=.14, n=8); A(c, flower, x + L / 2, .72, r=.13, z=.07)
    out.append((c.h, 96)); return out


def main():
    S = 2048 * SS; full = np.zeros((S, S), np.float32); cells = []  # 行从上往下；一行 8 个单位宽，一幅大景占 4 个单位（1024），小景 2 个（512）
    for i, f in enumerate(WIDE): c = Cell(4); f(c); ground(c); fill(c, i + 1); cells.append(c)
    for i, f in enumerate(HALF + [kala]):
        c = Cell(2); f(c)
        if f is not kala: ground(c); fill(c, i + 20, f not in (h_elephants, h_deer, h_plough, h_barn, h_ship, h_city, h_hermit, h_animals, h_pond))
        cells.append(c)
    x = y = 0
    for c in cells:
        if x + c.W > S: x = 0; y += R
        h = c.h
        if c.w and cells.index(c) != len(cells) - 1:  # 四边一道窄的石框，留 3 个点，缩小以后不会渗到隔壁
            X, Y = np.meshgrid((np.arange(c.W) + .5) / R, (np.arange(R) + .5) / R); e = np.minimum(np.minimum(X, c.w - X), np.minimum(Y, 1 - Y)); h = np.where(e < .020, .16, np.where(e < .032, .16 - (e - .020) / .012 * .16, h))
        full[y:y + R, x:x + c.W] = h[::-1]; x += c.W
    y = 7 * R; x0 = 0
    for h, px in bands(): k = px * SS; full[y:y + k] = np.asarray(Image.fromarray(h[::-1]).resize((S, k), Image.LANCZOS)); y += k
    full = full.reshape(2048, SS, 2048, SS).mean((1, 3)); print('height', full.min(), full.max()); full = np.clip(full / .46, 0, 1); full = full ** .82
    im = Image.fromarray((full * 255 + .5).astype(np.uint8), 'L'); im.convert('RGB').save(sys.argv[1], quality=int(sys.argv[3]) if len(sys.argv) > 3 else 78, method=6)
    if len(sys.argv) > 2:  # 预览：斜光打在石面上
        a = (np.asarray(Image.open(sys.argv[1]).convert('L')) / 255.0) ** (1 / .82) * .46; a = gaussian_filter(a, 1.4); gy, gx = np.gradient(a * 256); n = np.stack([-gx, gy, np.ones_like(a)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); L = np.array([-.62, .38, .55]); L = L / np.linalg.norm(L); ao = 1 - np.clip((gaussian_filter(a, 9) - a) * 5, 0, .5) - np.clip((gaussian_filter(a, 3) - a) * 6, 0, .4); s = (np.clip(n @ L, 0, 1) * 1.15 + .22) * ao * 168; Image.fromarray(np.clip(s, 0, 255).astype(np.uint8)).save(sys.argv[2])


main()
