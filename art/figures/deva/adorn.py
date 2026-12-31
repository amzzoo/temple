# 静山寺 · 忉利天天人的髻、冠、璎珞、钏、腰带、履（#785）。经文只有名目，样子都是设计，见 docs/sutra/figures/trayastrimsa-devas.md
import numpy as np
from math import sin, cos, pi
import deva, cloth
from rig import B, smooth
from draft import tri, grid, clip, wide, blur, ringed, inside, RING, DIR
from crown import Pattern, KINDS, RIM
from attire import pusher, Parts, tube, ball, curve, frame, front, lapel, outside
SKIN, HAIR, COIL, CLOTH, GOLD, GEM, BELT, SHOE, TOP, CROWN, RIBBON, BEAD, BLOOM, SCALE = range(1, 15)
G = (.86, .62, .27); PEARL = (.90, .87, .80); LAPIS = (.03, .10, .42); CORAL = (.50, .075, .055); JADE = (.10, .42, .28); CRYSTAL = (.62, .74, .80); AMBER = (.72, .34, .06)
GRID = {}; SHEER = True                                            # 同一位的距离格只算一次；SHEER=False 不切镂空的冠（低模用不到）
LOD = None                                                         # None 是高模；0、1、2 是近、中、远：小珠变成一条带子，花变成一片，冠变成一张带镂空的片
ball_ = ball
def ball(c, r, n=10, m=7, stretch=(1, 1, 1)):
    big = np.max(np.asarray(r) * np.array(stretch))
    if LOD is None: return ball_(c, r, n, m, stretch)
    if big < (.0043, .0080, .5)[LOD]: return np.zeros((0, 3)), np.zeros((0, 3), int)
    return ball_(c, r, *(((12, 7) if big > .009 else (8, 5)) if LOD == 0 else (5, 3)), stretch)
def merge(items): n = 0; P, T = [], []; [(P.append(p), T.append(t + sum(len(q) for q in P[:-1]))) for p, t in items]; return np.concatenate(P), np.concatenate(T)
def strand(A, name, path, r=.0046, gap=2.05, cols=(PEARL,), every=9, big=CORAL, out=None, cross=False):   # 一串珠：每 every 颗换一颗大的宝石，两边夹金
    if LOD is not None: return band_of(A, name, path, r, gap, cols[0], every, big, out, cross)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]; n = max(2, int(L[-1] / (r * gap))); at = np.stack([np.interp(np.linspace(0, L[-1], n), L, path[:, k]) for k in range(3)], 1); sets = {}
    for i, c in enumerate(at): k = i % every; key = ('gem', r * 1.45) if k == every // 2 else ('gold', r * .95) if abs(k - every // 2) == 1 else ('pearl', r); sets.setdefault(key, []).append(ball(c, key[1]))
    for (k, _), v in sets.items(): A.add(name + k, *merge(v), GOLD if k == 'gold' else GEM, G if k == 'gold' else big if k == 'gem' else cols[0])
def band_of(A, name, path, r, gap, col, every, big, out, cross):      # 低模的一串珠：一条平带子，珠子在贴图里（bead）。H：第几颗、横的 -1.6..1.6 个半径、几颗一组
    if LOD == 2 and name not in ('chest', 'swag'): return
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]; count = max(2, int(L[-1] / (r * gap))); n = max((13, 7, 5)[LOD] if name in ('ringlet', 'rim') else 3, int(L[-1] / (.017, .040, .10)[LOD]) + 1); at = np.stack([np.interp(np.linspace(0, L[-1], n), L, path[:, k]) for k in range(3)], 1); Tn = np.gradient(at, axis=0); Tn /= np.linalg.norm(Tn, axis=1, keepdims=True) + 1e-12; o = at * [1, 0, 1] + [0, 0, .03] if out is None else np.broadcast_to(out, at.shape) if np.ndim(out) == 1 else np.stack([np.interp(np.linspace(0, L[-1], n), L, out[:, k]) for k in range(3)], 1); s = np.linspace(-.5, count - .5, n) if count > 2 else np.linspace(-.5, 1.5, n)
    for turn in ((0, 1) if cross and LOD == 0 else (0,)):
        side = np.cross(o, Tn); side /= np.linalg.norm(side, axis=1, keepdims=True); o2 = np.cross(Tn, side); side, o2 = (side, o2) if not turn else (o2, -side); P = np.concatenate([at - side * r * 1.6, at + side * r * 1.6]); i = np.arange(n - 1); T = np.concatenate([np.stack([i, i + n, i + 1], 1), np.stack([i + 1, i + n, i + n + 1], 1)]); H = np.c_[np.tile(s, 2), np.repeat([-1.6, 1.6], n), np.full(2 * n, every)]
        A.add(name, P, T, BEAD, col, H, E=np.full(2 * n, gap), N=np.tile(o2, (2, 1))); A.x[-1].update(G=np.tile(Tn, (2, 1)), B=np.broadcast_to(big, (2 * n, 3)))
def tassel(A, top, r, l, col): A.add('tassel', *ball(np.array(top), r * .9), GOLD, G); k = np.linspace(0, 1, 9); p = np.array(top) - np.outer(r * .7 + l * k, [0, 1, 0]); P, T, H = tube(p, r * (.75 + .55 * k), 12); A.add('tassel', P, T, COIL, col, H)
def hair(A, o, who, at, look):
    H = o['H']; F = tri(o['F']); a = o['arm']; f = np.where((H[:, 1] < -.02) | (a > .3) | (abs(H[:, 0]) > .0745) & (H[:, 1] < .122) & (H[:, 2] > -.015), -1, inside(H)); th = (.0003 + .0062 * smooth(0, .035, f) * smooth(.02, .08, H[:, 1]) * np.maximum(smooth(.118, .150, H[:, 1]), smooth(-.012, -.040, H[:, 2])))[:, None]; Z, T = clip(np.c_[o['V'] + o['N'] * th, H], F, f); A.add('hair', Z[:, :3], T, HAIR, (0, 0, 0), Z[:, 3:])
    def rope(pts, r, n=90, flat=.85): p = curve(pts, n); P, T, h = tube(p, r if np.ndim(r) == 0 else np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(r)), r), 18, flat); A.add('coil', at(P), T, COIL, (.052, .054, .066), h)
    def helix(c, turns, r0, r1, y0, y1, ph): t = np.linspace(0, 1, 60); a = ph + turns * 2 * pi * t; r = r0 + (r1 - r0) * t ** 1.3; return np.stack([c[0] + r * np.sin(a), y0 + (y1 - y0) * t, c[2] + r * np.cos(a)], 1)
    if look['hair'] == 'twist':                                     # 高髻：两股绕着往上收
        for ph in (0, pi): rope(helix((0, 0, -.012), 1.8, .035, .001, .226, .338, ph), [.021, .021, .019, .016, .012, .006])
        P, T = ball(np.array([0, .339, -.012]), 1, 20, 12, (.0085, .0075, .0085)); A.add('coil', at(P), T, COIL, (.052, .054, .066), np.c_[P * 60])
        P, T = ball(np.array([0, .262, -.010]), 1, 24, 14, (.026, .048, .026)); A.add('coil', at(P), T, COIL, (.04, .042, .05), np.c_[P * 60])
    elif look['hair'] == 'loops':                                   # 高髻：底下盘一圈，上面立三鬟
        for ph in (0, pi): rope(helix((0, 0, -.022), 1.1, .044, .026, .224, .262, ph), [.019, .0195, .018, .012])
        for lean, h, z in ((-.66, .088, -.026), (.66, .088, -.026), (0, .112, -.032)):
            q = np.array([(-.009, 0), (-.026, .30), (-.028, .66), (-.013, .95), (.013, .95), (.028, .66), (.026, .30), (.009, 0)]) * [1, h]; x = q[:, 0] * cos(lean) + q[:, 1] * sin(lean); y = -q[:, 0] * sin(lean) + q[:, 1] * cos(lean); rope(np.stack([x, .240 + y, z + .010 * np.sin(np.linspace(0, pi, 8))], 1), [.016, .017, .0165, .015, .0165, .017, .016], flat=1.15)
        P, T = ball(np.array([0, .246, -.030]), 1, 24, 14, (.034, .026, .034)); A.add('coil', at(P), T, COIL, (.04, .042, .05), np.c_[P * 60])
    elif look['hair'] == 'knot':                                    # 高髻：三圈叠着往上收
        for y, r, w, ph in ((.236, .036, .019, 0.), (.262, .026, .017, 2.), (.285, .013, .015, 4.)): b = np.linspace(0, 2 * pi, 26) + ph; rope(np.stack([r * np.sin(b), y + .006 * np.sin(b + 1.), -.014 + r * np.cos(b)], 1), [w * .75, w, w, w * .75])
        P, T = ball(np.array([0, .272, -.014]), 1, 24, 14, (.022, .036, .022)); A.add('coil', at(P), T, COIL, (.04, .042, .05), np.c_[P * 60])
    elif look['hair'] == 'rings':                                   # 双鬟：左右各立一个大圈，中间一股横压
        for m in (1, -1): b = np.linspace(0, 2 * pi, 22); r = .036; rope(np.stack([m * (.040 + r * .75 * np.sin(b)), .284 - r * np.cos(b) * 1.15, -.028 + 0 * b], 1), [.012, .0135, .014, .0135, .012])
        rope([(-.050, .236, -.026), (-.022, .250, -.004), (0, .254, .002), (.022, .250, -.004), (.050, .236, -.026)], [.010, .017, .018, .017, .010]); P, T = ball(np.array([0, .240, -.030]), 1, 24, 14, (.046, .024, .034)); A.add('coil', at(P), T, COIL, (.04, .042, .05), np.c_[P * 60])
    elif look['hair'] == 'tall':                                    # 单高髻：几股并着往上梳，顶上回卷
        for x in (-.022, 0, .022): rope([(x * 1.5, .222, -.004), (x * 1.25, .262, -.006), (x, .300, -.014), (x * .8, .326, -.034), (x * .7, .322, -.058), (x * .8, .298, -.064), (x, .262, -.052), (x * 1.3, .228, -.050)], [.014, .017, .0175, .017, .016, .015, .015, .014], flat=1.)
        b = np.linspace(0, 2 * pi, 26); rope(np.stack([.038 * np.sin(b), .236 + 0 * b, -.026 + .034 * np.cos(b)], 1), [.011, .012, .012, .011])
    elif look['hair'] == 'lobes':                                   # 天子的髻：根上束一道，往上分成一瓣一瓣，像扇子（照奈良朝帝释天像的髻）
        for x, h, z in ((-.030, .296, -.016), (.030, .296, -.016), (-.016, .322, -.006), (.016, .322, -.006), (0, .332, -.018), (-.016, .316, -.034), (.016, .316, -.034)): rope([(x * .35, .222, -.014 + z * .2), (x * .55, .248, -.012 + z * .3), (x * 1.0, (.248 + h) / 2 + .008, z), (x * .95, h, z), (x * .5, h + .004, z - .006)], [.013, .013, .0165, .0135, .004], flat=1.)
        P, T = ball(np.array([0, .250, -.018]), 1, 24, 14, (.030, .040, .028)); A.add('coil', at(P), T, COIL, (.04, .042, .05), np.c_[P * 60])
def serpent(A, at, look):                                           # 头后立着的蛇：颈皮张开在冠后，蛇头探到顶上【经：「其頂上有龍蛇頭」；样子照阿旃陀第 19 窟龙后，设计】
    k = look['serpent']; n, m = {None: (70, 40), 0: (31, 18), 1: (15, 10), 2: (6, 5)}[LOD]; p = curve([(0, -.105, -.112), (0, .02, -.128), (0, .14, -.138), (0, .255, -.128), (0, .345, -.100), (0, .388 + .016 * k, -.060), (0, .394 + .016 * k, -.005), (0, .360 + .016 * k, .042)], 200); t = np.linspace(0, 1, 200); g = np.array([0, .12, .26, .42, .58, .70, .79, .86, .92, .97, 1.])
    w = np.interp(t, g, [.016, .022, .060 * k ** .5 + .004, .112 * k, .116 * k, .076 * k, .030, .0275, .0350, .027, .008]); h = np.interp(t, g, [.015, .014, .011, .009, .009, .011, .015, .0165, .0175, .012, .004]); w, h = (np.convolve(np.pad(v, 8, 'edge'), np.ones(17) / 17, 'valid') for v in (w, h)); w[-6:] *= np.linspace(1, .3, 6); h[-6:] *= np.linspace(1, .3, 6)
    i = np.unique(np.round(np.interp(np.linspace(0, 1, n), [0, .55, 1], [0, .68, 1]) * 199).astype(int)); n = len(i); Tn = np.gradient(p, axis=0); Tn /= np.linalg.norm(Tn, axis=1, keepdims=True); N = np.cross([1., 0, 0], Tn); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; a = np.linspace(0, 2 * pi, m, endpoint=False); c = np.sign(np.cos(a)) * abs(np.cos(a)) ** .85
    P = p[i][:, None] + (w[i][:, None] * c)[:, :, None] * np.array([1., 0, 0]) + ((h[i][:, None] * np.sin(a)) + .30 * w[i][:, None] * smooth(.03, .08, w[i])[:, None] * c ** 2)[:, :, None] * N[i][:, None]; H = np.stack([w[i][:, None] * c, np.repeat(s[i][:, None], m, 1), np.repeat(np.sin(a)[None], n, 0) - 2. * (abs(c) > .62) * (w[i][:, None] > .035)], -1); q, T = grid(P); q = at(q)
    if (np.cross(q[T[:, 1]] - q[T[:, 0]], q[T[:, 2]] - q[T[:, 0]]) * (q[T].mean(1) - at(p[i]).repeat(m, 0)[T[:, 0]])).sum() < 0: T = T[:, ::-1]
    A.add('serpent', q, T, SCALE, look['scale'], H.reshape(-1, 3)); A.x[-1].update(B=np.broadcast_to(look['belly'], (len(q), 3)))
    j = np.searchsorted(g[8:9], .0); j = int(.915 * 199); e = p[j]
    for x in (1, -1): b = ball(e + [x * w[j] * .74, h[j] * .62, .004], .0062); A.add('serpenteye', at(b[0]), b[1], GEM, AMBER)
    b = ball(p[int(.875 * 199)] + [0, h[j] * 1.0, 0], .0088, 14, 10); A.add('serpenteye', at(b[0]), b[1], GEM, look['jewel'])
class Fit:                                                          # 冠怎样贴在头上：摊平的 (弧长, 高) → 头的坐标。前沿压着发际，往后斜上去
    def __init__(s, o, grow=.0030):
        H = o['H'][(o['H'][:, 1] > .12) & (o['arm'] < .1)]; s.c = np.array([0, 0, -.006]); m = H[abs(H[:, 1] - s.y0(H[:, 2])) < .012]; th = np.arctan2(m[:, 0], m[:, 2] - s.c[2]); rr = np.hypot(m[:, 0], m[:, 2] - s.c[2]); s.g = np.linspace(-pi, pi, 181); R = np.array([rr[abs((th - a + pi) % (2 * pi) - pi) < .16].max(initial=.05) for a in s.g]); R[0] = R[-1] = (R[0] + R[-1]) / 2
        for _ in range(3): R = np.convolve(np.r_[R[-7:-1], R, R[1:7]], np.ones(13) / 13, 'valid')
        s.R = R + .0062 + grow; P = np.stack([s.R * np.sin(s.g), s.R * np.cos(s.g)], 1); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; s.l = l - np.interp(0, s.g, l); s.half = s.l[-1]
    def y0(s, z): return .191 - .10 * z
    def __call__(s, u, h, dr=0.):
        a = np.interp(u, s.l, s.g); r0 = np.interp(a, s.g, s.R); r = r0 + dr + .06 * h - .9 * h * h; return np.stack([r * np.sin(a), s.y0(s.c[2] + r0 * np.cos(a)) + h, s.c[2] + r * np.cos(a)], -1)
GEMS7 = ((PEARL, CORAL), (CORAL, PEARL), (CRYSTAL, LAPIS), (AMBER, PEARL), (JADE, PEARL))
def flower(at, fit, u, h, r, c1, c2, items):
    o0 = fit(np.array(u), h, .0035); e = fit(np.array(u + .002), h, .0035) - o0; e1 = e / np.linalg.norm(e); e2 = fit(np.array(u), h + .002, .0035) - o0; e2 /= np.linalg.norm(e2); N = np.cross(e1, e2)
    if LOD is not None:                                             # 一片微鼓的圆，花瓣在贴图里（bloom）
        if LOD == 2: return
        k = 8 if LOD == 0 else 5; b = np.arange(k) * 2 * pi / k; R = r * 1.12 / cos(pi / k); q = np.concatenate([[o0 + N * r * .42], o0 + N * r * .06 + R * (np.cos(b)[:, None] * e1 + np.sin(b)[:, None] * e2)]); T = np.stack([np.zeros(k, int), 1 + np.arange(k), 1 + (np.arange(k) + 1) % k], 1); H = np.concatenate([[[0, 0, 0]], np.c_[np.cos(b), np.sin(b), 0 * b] / cos(pi / k) * 1.12]); items.setdefault('bloom', []).append((at(q), T, H, np.tile(N, (k + 1, 1)), np.tile(e1, (k + 1, 1)), c1, c2)); return
    for ring, k, s in ((1., 8, 1.), (.55, 6, .72)):
        for b in np.arange(k) * 2 * pi / k + (.3 if ring < 1 else 0): d = cos(b) * e1 + sin(b) * e2; p, t = ball(np.zeros(3), 1, 10, 7); m = np.stack([d * r * .50 * s, np.cross(N, d) * r * .34 * s, N * r * .14], 1); items.setdefault((GEM, c1), []).append((at(p @ m.T + o0 + d * r * .60 * ring + N * r * (.10 if ring == 1 else .26)), t))
    p, t = ball(o0 + N * r * .42, r * .27); items.setdefault((GEM, c2), []).append((at(p), t))
def solid_crown(A, at, fit, pat, top):                              # 高模：照花样切出真的镂空，有厚度
    n = 1500; m = int(n * (top + .002) / (2 * fit.half)); u, h = np.meshgrid(np.linspace(-fit.half, fit.half, n), np.linspace(-.001, top, m), indexing='ij'); u, h = u.ravel(), h.ravel(); f, z, t = pat(u, h); f = np.maximum(f, -.004)
    i, j = np.mgrid[0:n - 1, 0:m - 1]; T = tri(np.stack([i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1], -1).reshape(-1, 4)); T = T[(f[T] > 0).any(1)]; k, T = np.unique(T, return_inverse=True); T = T.reshape(-1, 3); Q = np.c_[u, h, z, t][k]; Z, T = clip(Q, T, f[k]); H = np.c_[Z[:, 3], Z[:, 1], Z[:, 0]]; m = len(Z)
    front_ = at(fit(Z[:, 0], Z[:, 1], Z[:, 2])); back = at(fit(Z[:, 0], Z[:, 1], -.0008)); A.add('crown', front_, T, CROWN, G, H); A.add('crownback', back, T[:, ::-1], CROWN, np.array(G) * .8, H)
def crown(A, o, who, at, look):
    fit = Fit(o); pat = Pattern(look['crown'], fit.half); A.pat, A.fit = pat, fit; top = max((h for _, _, h, _ in KINDS[look['crown']]), default=.016) * 1.1 + .004
    if LOD is None and not SHEER: pass
    elif LOD is None: solid_crown(A, at, fit, pat, top)
    else:                                                           # 一张片：下边是冠沿，上边跟着瓣的高低，花样在贴图里
        n = (72, 28, 12)[LOD]; u = np.linspace(-fit.half, fit.half, n + 1); env = np.full(n + 1, .020)
        for c, w, h, _ in KINDS[look['crown']]:
            for m in (1, -1): d = abs(u - c * m) - fit.half / n * 1.05; env = np.maximum(env, np.interp(d, [w * .55, w * 1.05, w * 1.25], [h * 1.09 + .001, h * .72, 0]))
        rows = [-.001 + 0 * u, RIM + 0 * u, env] if LOD == 0 else [-.001 + 0 * u, env]; P = np.stack([fit(u, r_, .0008) for r_ in rows]); H = np.stack([np.c_[0 * u, r_, u] for r_ in rows]); k = n + 1; i, j = np.mgrid[0:len(rows) - 1, 0:n]; T = tri(np.stack([i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j], -1).reshape(-1, 4)); P = at(P.reshape(-1, 3)); N = P - at(np.array([0, 0, -.006])); N[:, 1] = 0; N /= np.linalg.norm(N, axis=1, keepdims=True); A.add('crown', P, T, CROWN, G, H.reshape(-1, 3), N=N); A.x[-1].update(G=np.cross([0, 1., 0], N))
    items = {}
    def gem(u, h, r, col, st=(1, 1, 1), dr=.004, k=GEM): p, t = ball(np.zeros(3), r, 18, 12, st); a = np.interp(u, fit.l, fit.g); q = np.array([[cos(a), 0, sin(a)], [0, 1, 0], [-sin(a), 0, cos(a)]]); items.setdefault((k, col), []).append((at(p @ q.T + fit(np.array(u), h, dr)), t))
    if LOD is None: [gem(x, RIM * .5, .0021, PEARL, dr=.0022) for x in np.linspace(-fit.half, fit.half, 57)[:-1]]
    else: q = at(fit(np.linspace(-fit.half, fit.half, 200), RIM * .5, .0034)); strand(A, 'rim', q, .0021, 2 * fit.half / 56 / .0021, every=999, out=(q - at(np.array([0, 0, -.006]))) * [1, 0, 1])
    main = look['jewel']; seven = 0
    for c, h, what in pat.gems:
        if what == 'main': gem(c, h, .0098, main, (1, 1.22, .75), .0045)
        elif what == 'side': gem(c, h, .0044, main, (1, 1.25, .8), .0035)
        else: k = [abs(c - x) < .002 or abs(c + x) < .002 for x, _, _, _ in KINDS[look['crown']]].index(True); flower(at, fit, c, h, .0125 - .0014 * k, *GEMS7[k], items)
    if look['crown'] == 'garland':                                  # 花鬘：一圈一圈挨着的花，没有高冠【经：花鬘；怎么排是设计】
        for i, x in enumerate(np.linspace(0, .215, 12)):
            for m in ((1,) if i == 0 else (1, -1)): flower(at, fit, x * m, .0125 + .0035 * (i % 2) + (.006 if i == 0 else 0), .0175 if i == 0 else .0125 - .0002 * i, *GEMS7[i % 5], items)
    for m in (1, -1):                                               # 垂珠：冠沿两边、耳前【设计】
        for x, l in ((.118, .070), (.128, .086)): p0 = fit(np.array(m * x), .001, .006); strand(A, 'pendant', at(np.stack([np.full(24, p0[0] + .002 * m), p0[1] - np.linspace(0, l, 24), np.full(24, p0[2])], 1)), .0026, big=main, cross=True); q = p0 + [.002 * m, -l - .005, 0]; items.setdefault((GEM, CORAL), []).append((at(ball(q, .0036, stretch=(1, 1.5, 1))[0]), ball(q, .0036)[1]))
    for P, T, H, N, e1, c1, c2 in items.pop('bloom', []): A.add('bloom', P, T, BLOOM, c1, H, N=N); A.x[-1].update(G=e1, B=np.broadcast_to(c2, (len(P), 3)))
    for (k, col), v in items.items(): A.add('crowngem', *merge(v), k, col)
def ribbons(A, d, o, at, col):                                      # 冠缯：冠两边的窄绸带，从耳后垂到肩【设计】
    V = np.concatenate([d['shawl'].reshape(-1, 3) + outside(d['shawl'], False).reshape(-1, 3) * 0, d['C'][o['arm'] < .9]]); N = np.concatenate([outside(d['shawl'], False).reshape(-1, 3), d['CN'][o['arm'] < .9]]); D3, o3 = GRID[-id(d)] if -id(d) in GRID else GRID.setdefault(-id(d), cloth.solid(V, N, lo=(-.40, 1.15, -.30), hi=(.40, 1.75, .30))); push = pusher(D3, o3, .015)
    for m in (1, -1):
        p0 = at(A.fit(np.array(m * .150), .005, .004)); sh = d['K'][B['armL' if m > 0 else 'armR']]
        for k, (x, z, l, w) in enumerate(((.006, .000, .0, .0085), (.016, -.012, .045, .0075))):
            q = curve([p0, p0 + [m * .010, -.030, -.004 + z * .3], p0 + [m * (.010 + x), -.110, .002 + z], [sh[0] * .74 + m * x, sh[1] + .085, .010 + z], [sh[0] * .80 + m * x, sh[1] + .058, .050 + z], [sh[0] * .80 + m * x, sh[1] - .060 - l, .112 + z]], 90); q = push(q); 
            for _ in range(10):
                for _ in range(16): q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
                q = push(q)
            for _ in range(10): q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
            Tn = np.gradient(q, axis=0); Tn /= np.linalg.norm(Tn, axis=1, keepdims=True); side = np.cross(Tn, np.array([m * .75, .2, .75])); side /= np.linalg.norm(side, axis=1, keepdims=True); v = np.linspace(-1, 1, 7); s = np.linspace(0, 1, 90); ww = w * (.55 + .45 * smooth(0, .2, s)); nn = np.cross(side, Tn); P = q[:, None] + side[:, None] * (v[None, :, None] * ww[:, None, None]) + nn[:, None] * (.0012 * np.cos(v * pi)[None, :, None]); i, j = np.mgrid[0:89, 0:6]; T = tri(np.stack([i * 7 + j, i * 7 + j + 1, (i + 1) * 7 + j + 1, (i + 1) * 7 + j], -1).reshape(-1, 4)); A.add('ribbon', P.reshape(-1, 3), T, RIBBON, col, np.c_[np.repeat(s, 7), np.tile(v, 90), np.zeros(630)])
        if A.locks:                                                 # 天子：耳后各两绺长发，搭在肩前（阿旃陀、榆林窟图像都有垂肩的发）
            for x, l, r in ((.0, .0, .0088), (.020, -.045, .0070)):
                q = curve([at((m * .064, .112, -.040)), at((m * .079, .045, -.036)), at((m * .082, .0, -.032)), [m * (.092 + x * .4), 1.500, -.020], [m * (.108 + x), 1.482, .030], [m * (.122 + x), 1.430, .090], [m * (.124 + x), 1.345 - l, .125]], 90); q = push(q)
                for _ in range(6):
                    for _ in range(10): q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
                    q = push(q)
                for _ in range(8): q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
                P, T, H = tube(q, r * np.interp(np.linspace(0, 1, 90), [0, .15, .75, 1], [.4, 1., .85, .12]), 12, .8); A.add('coil', P, T, COIL, (.052, .054, .066), H)
        A.add('knot', *ball(p0 + [m * .003, -.002, 0], .0055, stretch=(.7, 1, 1)), GOLD, G)
def shoes(A, o):                                                    # 履：每一层取脚的外轮廓，脚趾不露；头上微翘
    V = o['V'][(o['arm'] < .1) & (o['V'][:, 1] < .16)]
    for m in (1, -1):
        q = V[V[:, 0] * m > 0]; ys = np.linspace(.004, .100, 26); R = []
        for y in ys: p = q[abs(q[:, 1] - max(y, .010)) < .009][:, [0, 2]]; r = p[(p @ DIR.T).argmax(0)] + DIR * .007; [r := (np.roll(r, 1, 0) + 2 * r + np.roll(r, -1, 0)) / 4 for _ in range(10)]; R.append(np.c_[r[:, 0], np.full(160, y), r[:, 1]])
        R = np.array(R); [R.__setitem__(slice(1, -1), (R[:-2] + 2 * R[1:-1] + R[2:]) / 4) for _ in range(4)]; bot = R[0] * [.0, 1, .0] + R[0].mean(0) * [1, 0, 1]; R = np.concatenate([bot[None], (R[0] * .97 + bot * .03 - [0, .004, 0])[None], R]); z = R[:, :, 2]; R[:, :, 1] += .16 * np.maximum(z - .105, 0) * smooth(.105, .19, z) + 0; P, T = grid(R); A.add('shoe', P, T, SHOE, H=np.c_[P[:, 0], P[:, 1] - .16 * np.maximum(P[:, 2] - .105, 0) * smooth(.105, .19, P[:, 2]), P[:, 2]], E=np.repeat(.100 - np.r_[0, 0, ys], 160))
def ring_at(A, V, a, b, t, col=G, wide_=.006, grow=.002, far=.13):           # 套在手腕、上臂外面的一圈
    c = a + (b - a) * t; u = (b - a) / np.linalg.norm(b - a); e = np.cross(u, [0, 0, 1.]); e /= np.linalg.norm(e); g = np.cross(u, e); d = V - c; k = (abs(d @ u) < .010) & (np.linalg.norm(d, axis=1) < far); r = wide(np.c_[d[k] @ e, d[k] @ g]) + grow; pr = [(-wide_, 0), (-wide_ * .8, .0028), (0, .0036), (wide_ * .8, .0028), (wide_, 0)]; P, T = grid(np.stack([c + u * h + (DIR[:, :1] * (r + q)[:, None]) * e + (DIR[:, 1:] * (r + q)[:, None]) * g for h, q in pr])); A.add('ring', P, T, GOLD, col); return c, u, e, g, r
def adorn(d, who, palette, look):
    A = Parts(); o = d['o']; s = deva.SHAPE[who]; at = lambda h: np.asarray(h) * s['head'] + [0, deva.CHIN + s['lift'], -s['back']]; V, C, f = d['V'], d['C'], d['f']; F = tri(o['F']); y = o['V'][:, 1]; a = o['arm']; bare = who == 'lord'; A.locks = bare
    J = o['J']; arm_, fore = J[B['armL']], J[B['foreL']]; u = (fore - arm_) / np.linalg.norm(fore - arm_); t = (o['V'] * np.c_[np.sign(o['V'][:, 0]), np.ones((len(V), 2))] - arm_) @ u; cut = np.where(a > .5, t - .22, -1.); cut = np.where((y > 1.0) & (a <= .5), .022 - f, cut)
    if bare: cut = np.where(a > .5, 1., y - 1.05)
    Z, T = clip(np.c_[V - d['N'] * ((not bare) * .006 * smooth(0, .010, f) * (a < .5) * (y > 1.0))[:, None], d['N'], o['H'], o['eye']], F, cut); A.add('skin', Z[:, :3], T, SKIN, palette['skin'], Z[:, 6:9], Z[:, 9], Z[:, 3:6])
    if bare: S = d['swathe'][0].copy(); S[:, :, [0, 2]] *= 1 - .15 * smooth(1.140, 1.115, S[:, :, 1:2]); A.cloth('swathe', S, CLOTH, palette['top'], False)
    l, _, _ = lapel(o['V0']); lift = .0030 * smooth(.046, .042, l) + .0022 * smooth(.030, .027, l) + .0022 * smooth(.014, .011, l); Z, T = ([], []) if bare else clip(np.c_[C + d['CN'] * lift[:, None], o['V0']], F, f); bare or A.add('top', Z[:, :3], T, TOP, palette['top'], Z[:, 3:])
    inner = d['skirt'] - outside(d['skirt'], True) * (.014 * smooth(.40, .47, d['skirt'][:, :, 1:2])); A.cloth('skirt', inner, CLOTH, palette['skirt'], True); A.cloth('over', d['over'], CLOTH, palette['over'], True); [A.cloth('sleeve', S, CLOTH, palette['top'], True) for S in d['sleeves']]; A.cloth('shawl', d['shawl'], CLOTH, palette['shawl'], False)
    if look.get('serpent'): serpent(A, at, {**look, **palette})
    hair(A, o, who, at, look); crown(A, o, who, at, look); ribbons(A, d, o, at, palette['sash']); shoes(A, o); tors = a < .3
    wraps = [(S, 0) for S in d.get('swathe', [])]; SV = [C[(f > 0) & tors], *[S.reshape(-1, 3) + outside(S, c).reshape(-1, 3) * .002 for S, c in (*wraps, (d['skirt'], 1), (d['over'], 1), (d['tails'][0], 0), (d['tails'][1], 0))]]; SN = [d['CN'][(f > 0) & tors], *[outside(S, c).reshape(-1, 3) for S, c in (*wraps, (d['skirt'], 1), (d['over'], 1), (d['tails'][0], 0), (d['tails'][1], 0))]]; D3, o3 = GRID[id(d)] if id(d) in GRID else GRID.setdefault(id(d), cloth.solid(np.concatenate(SV), np.concatenate(SN), lo=(-.30, .40, -.20), hi=(.30, 1.56, .40)))
    ribs = np.concatenate([d['over'][:, :6].reshape(-1, 3), C[(f > 0) & tors & (C[:, 1] < 1.14)], *[S.reshape(-1, 3)[S.reshape(-1, 3)[:, 1] < 1.14] for S, _ in wraps]]); r = wide(ribs[:, [0, 2]]) + .004; pr = np.linspace(0, 1, 13); high = np.minimum(r, wide(np.concatenate([C[(f > 0) & tors & (abs(C[:, 1] - 1.132) < .012)], *[q[abs(q[:, 1] - 1.132) < .012] for q in (S.reshape(-1, 3) for S, _ in wraps)]])[:, [0, 2]]) + .007) if bare else r; P, T = grid(ringed(1.128 - .062 * pr, [high + (r - high) * p + .0055 * np.sin(pi * p) ** .5 for p in pr], (0, 0))); A.add('belt', P, T, BELT, (1, 1, 1), np.c_[np.repeat(RING[None], 13, 0).ravel(), np.repeat(pr, 160), 0 * np.repeat(pr, 160)])
    zf = r[40]; P, T = ball(np.zeros(3), 1, 28, 12, (.030, .026, .008)); A.add('buckle', P + [0, 1.097, zf + .006], T, GOLD, G); P, T = ball(np.zeros(3), 1, 20, 10, (.015, .013, .008)); A.add('buckle', P + [0, 1.097, zf + .0115], T, GEM, palette['gem'])
    ring_ = lambda c, r1, r2, r, n: strand(A, 'ringlet', np.stack([c[0] + r1 * np.cos(np.linspace(0, 2 * pi, 60)), c[1] + r2 * np.sin(np.linspace(0, 2 * pi, 60)), np.full(60, c[2] + r * .8)], 1), r, pi * (r1 + r2) / n / r, every=999, out=np.array([0, 0, 1.]))
    if LOD is not None: ring_((0, 1.097, zf + .0115), .0225, .0195, .0026, 14)
    [A.add('buckle', *ball(np.array([.0225 * cos(b), 1.097 + .0195 * sin(b), zf + .0115]), .0026), GEM, PEARL) for b in np.linspace(0, 2 * pi, 15)[:-1]]
    for S in d['tails']: n, m, _ = S.shape; q = np.linspace(0, 1, m); A.add('tail', S.reshape(-1, 3), tri(np.stack([(np.mgrid[0:n - 1, 0:m - 1][0] * m + np.mgrid[0:n - 1, 0:m - 1][1] + k).ravel() for k in (0, 1, m + 1, m)], -1)), BELT, (1, 1, 1), np.c_[np.repeat(np.arange(n) / (n - 1), m), np.tile(q, n), 0 * np.tile(q, n) + 1]); [tassel(A, S[-1, k] - [0, .006, 0], .0075, .070, c) for k, c in ((1, CORAL), (m // 2, AMBER), (m - 2, JADE))]
    fr = lambda x, y, g: front(D3, o3, float(x), float(y), g)
    # 璎珞：领圈一片，胸前两串到圆牌，腰下两重垂到裙上
    ps = np.linspace(-1.30, 1.30, 61); rows = np.linspace(0, 1, 9); P = np.array([[[(.084 + .050 * k) * sin(p), 1.466 - (.086 + .052 * k) * cos(p), 0] for p in ps] for k in rows]); zz = np.array([[fr(x, yy, .004) for x, yy, _ in q] for q in P]); zz = np.maximum(zz, blur(blur(zz, 4).T, 6).T) if not bare else blur(blur(np.maximum(zz, blur(blur(zz, 8).T, 14).T), 5).T, 12).T; P[:, :, 2] = zz + .0075 + .0030 * (np.exp(-((rows - .06) / .10) ** 2) + np.exp(-((rows - .94) / .10) ** 2) + .8 * np.exp(-((rows - .5) / .07) ** 2))[:, None]; i, j = np.mgrid[0:8, 0:60]; A.add('collar', P.reshape(-1, 3), tri(np.stack([i * 61 + j, (i + 1) * 61 + j, (i + 1) * 61 + j + 1, i * 61 + j + 1], -1).reshape(-1, 4)), GOLD, G)
    for n_, k in enumerate(range(3, 60, 6)): c = (P[3, k] + P[2, k]) / 2; A.add('gem', *ball(c + [0, 0, .003], .0062, stretch=(1, 1, .7)), GEM, (palette['gem'], CORAL, JADE)[abs(n_ - 5 + (n_ > 4)) % 3]); c = P[6, k]; LOD is None and A.add('gem', *ball(c + [0, 0, .002], .0042), GEM, PEARL)
    if LOD is not None: q = P[6, 3:58] + [0, 0, .0045]; strand(A, 'fringe', q, .0042, np.linalg.norm(np.diff(q, axis=0), axis=1).sum() / 10 / .0042, every=999)
    if LOD is not None: q = P[-1, 1:59] + [0, -.0055, .0015]; strand(A, 'fringe', q, .0040, np.linalg.norm(np.diff(q, axis=0), axis=1).sum() / 20 / .0040, every=999)
    for k in range(1, 60, 3) if LOD is None else (): e = P[-1, k]; A.add('drop', *ball(e + [0, -.0055, .001], .0036, stretch=(1, 1.5, 1)), GEM, PEARL)
    slim = .80 if bare else 1.
    def run(pts, g=.0065, n=120): q = curve(np.c_[np.array(pts, float) * [slim if pts[0][1] < 1.2 else 1, 1], np.zeros(len(pts))], n); z = np.array([fr(x, yy, g) for x, yy, _ in q]); z = np.array([z[max(0, i - 3):i + 4].max() for i in range(n)]); z = np.convolve(np.pad(z, 6, 'edge'), np.ones(13) / 13, 'valid'); q[:, 2] = z; return q
    for m in (1, -1): strand(A, 'chest', run([(.105 * m, 1.372), (.082 * m, 1.300), (.040 * m, 1.236), (.012 * m, 1.216)]), .0048, big=palette['gem']); strand(A, 'waist', run([(.016 * m, 1.196), (.060 * m, 1.165), (.112 * m, 1.135)]), .0042, big=CORAL)
    c = np.array([0, 1.206, fr(0, 1.206, .006)]); P, T = ball(np.zeros(3), 1, 28, 12, (.021, .021, .006)); A.add('medal', P + c, T, GOLD, G); A.add('medal', *ball(c + [0, 0, .005], .0095, 16, 10, (1, 1, .7)), GEM, palette['gem']); LOD is not None and ring_(c + [0, 0, .0045], .0158, .0158, .0025, 12); [A.add('medal', *ball(c + [.0158 * cos(b), .0158 * sin(b), .0045], .0025), GEM, PEARL) for b in np.linspace(0, 2 * pi, 13)[:-1]]
    for x in (-.004, .004): q = run([(x, 1.186), (x * .7, 1.160), (x, 1.132)], .004, 24); P, T, H = tube(q, .0020, 8); A.add('cord', P, T, GOLD, G)      # 金刚綖：胸前垂下的金带
    for x0, y1, y2, big in ((.104, .90, .835, JADE), (.132, .74, .640, palette['gem'])):
        q = run([(-x0, 1.062), (-x0 * .86, (1.062 + y1) / 2 - .03), (-x0 * .45, y1 - .015), (0, y2), (x0 * .45, y1 - .015), (x0 * .86, (1.062 + y1) / 2 - .03), (x0, 1.062)], .006, 200); strand(A, 'swag', q, .0046, big=big); c = q[100]; A.add('drop', *ball(c + [0, -.012, .003], .0092, 16, 10, (1, 1.2, .7)), GEM, big); tassel(A, c + [0, -.028, .002], .0060, .050, AMBER)
    K = d['K']
    for n in 'LR': ar, e, h = (K[B[k + n]] for k in ('arm', 'fore', 'hand')); ring_at(A, V[a > .5], e, h, .90); ring_at(A, V[a > .5], e, h, .955, wide_=.003); ring_at(A, V[a > .5] if bare else d['sleeves']['LR'.index(n)].reshape(-1, 3), ar, e, .46 if bare else .52, wide_=.012 if bare else .010, far=.066 if bare else .13)
    return A
