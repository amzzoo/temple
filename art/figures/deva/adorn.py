# 静山寺 · 忉利天天人的髻、冠、璎珞、钏、腰带、履（#785）。经文只有名目，样子都是设计，见 docs/sutra/figures/trayastrimsa-devas.md
import numpy as np
from math import sin, cos, pi
import deva, cloth
from rig import B, smooth
from draft import tri, grid, clip, wide, blur, ringed, inside, RING, DIR
from attire import Parts, tube, ball, curve, frame, front, lapel, outside
SKIN, HAIR, COIL, CLOTH, GOLD, GEM, BELT, SHOE, TOP = 1, 2, 3, 4, 5, 6, 7, 8, 9
G = (.86, .62, .27); PEARL = (.90, .87, .80); LAPIS = (.03, .10, .42); CORAL = (.50, .075, .055); JADE = (.10, .42, .28); CRYSTAL = (.62, .74, .80); AMBER = (.72, .34, .06)
def merge(items): n = 0; P, T = [], []; [(P.append(p), T.append(t + sum(len(q) for q in P[:-1]))) for p, t in items]; return np.concatenate(P), np.concatenate(T)
def strand(A, name, path, r=.0046, gap=2.05, cols=(PEARL,), every=9, big=CORAL):   # 一串珠：每 every 颗换一颗大的宝石，两边夹金
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]; n = max(2, int(L[-1] / (r * gap))); at = np.stack([np.interp(np.linspace(0, L[-1], n), L, path[:, k]) for k in range(3)], 1); sets = {}
    for i, c in enumerate(at): k = i % every; key = ('gem', r * 1.45) if k == every // 2 else ('gold', r * .95) if abs(k - every // 2) == 1 else ('pearl', r); sets.setdefault(key, []).append(ball(c, key[1]))
    for (k, _), v in sets.items(): A.add(name + k, *merge(v), GOLD if k == 'gold' else GEM, G if k == 'gold' else big if k == 'gem' else cols[0])
def tassel(A, top, r, l, col): A.add('tassel', *ball(np.array(top), r * .9), GOLD, G); k = np.linspace(0, 1, 9); p = np.array(top) - np.outer(r * .7 + l * k, [0, 1, 0]); P, T, H = tube(p, r * (.75 + .55 * k), 12); A.add('tassel', P, T, COIL, col, H)
def hair(A, o, who, at):
    H = o['H']; F = tri(o['F']); a = o['arm']; f = np.where((H[:, 1] < -.02) | (a > .3) | (abs(H[:, 0]) > .0745) & (H[:, 1] < .122) & (H[:, 2] > -.015), -1, inside(H)); th = (.0003 + .0062 * smooth(0, .035, f) * smooth(.02, .08, H[:, 1]) * np.maximum(smooth(.118, .150, H[:, 1]), smooth(-.012, -.040, H[:, 2])))[:, None]; Z, T = clip(np.c_[o['V'] + o['N'] * th, H], F, f); A.add('hair', Z[:, :3], T, HAIR, (0, 0, 0), Z[:, 3:])
    def rope(pts, r, n=90, flat=.85): p = curve(pts, n); P, T, h = tube(p, r if np.ndim(r) == 0 else np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(r)), r), 18, flat); A.add('coil', at(P), T, COIL, (.052, .054, .066), h)
    def helix(c, turns, r0, r1, y0, y1, ph): t = np.linspace(0, 1, 60); a = ph + turns * 2 * pi * t; r = r0 + (r1 - r0) * t ** 1.3; return np.stack([c[0] + r * np.sin(a), y0 + (y1 - y0) * t, c[2] + r * np.cos(a)], 1)
    if who == 'man':                                                # 高髻：两股绕着往上收
        for ph in (0, pi): rope(helix((0, 0, -.012), 1.8, .035, .001, .226, .338, ph), [.021, .021, .019, .016, .012, .006])
        P, T = ball(np.array([0, .339, -.012]), 1, 20, 12, (.0085, .0075, .0085)); A.add('coil', at(P), T, COIL, (.052, .054, .066), np.c_[P * 60])
        P, T = ball(np.array([0, .262, -.010]), 1, 24, 14, (.026, .048, .026)); A.add('coil', at(P), T, COIL, (.04, .042, .05), np.c_[P * 60])
    else:                                                           # 高髻：底下盘一圈，上面立三鬟
        for ph in (0, pi): rope(helix((0, 0, -.022), 1.1, .044, .026, .224, .262, ph), [.019, .0195, .018, .012])
        for lean, h, z in ((-.66, .088, -.026), (.66, .088, -.026), (0, .112, -.032)):
            q = np.array([(-.009, 0), (-.026, .30), (-.028, .66), (-.013, .95), (.013, .95), (.028, .66), (.026, .30), (.009, 0)]) * [1, h]; x = q[:, 0] * cos(lean) + q[:, 1] * sin(lean); y = -q[:, 0] * sin(lean) + q[:, 1] * cos(lean); rope(np.stack([x, .240 + y, z + .010 * np.sin(np.linspace(0, pi, 8))], 1), [.016, .017, .0165, .015, .0165, .017, .016], flat=1.15)
        P, T = ball(np.array([0, .246, -.030]), 1, 24, 14, (.034, .026, .034)); A.add('coil', at(P), T, COIL, (.04, .042, .05), np.c_[P * 60])
def crown(A, o, who, at):
    H = o['H'][(o['H'][:, 1] > .14) & (o['arm'] < .1)]; c = np.array([0, 0, -.006]); y0 = lambda z: .217 - .13 * z; m = H[abs(H[:, 1] - y0(H[:, 2])) < .012]; th = np.arctan2(m[:, 0], m[:, 2] - c[2]); rr = np.hypot(m[:, 0], m[:, 2] - c[2]); g = np.linspace(-pi, pi, 73); R = np.array([rr[abs((th - a + pi) % (2 * pi) - pi) < .22].max(initial=.05) for a in g]); R[0] = R[-1] = (R[0] + R[-1]) / 2; R = np.convolve(np.r_[R[-4:-1], R, R[1:4]], np.ones(7) / 7, 'valid') + .0075; rad = lambda a: np.interp((a + pi) % (2 * pi) - pi, g, R)
    def on(a, dr, dy): r = rad(a) + dr; z = c[2] + r * np.cos(a); return np.stack([r * np.sin(a), y0(c[2] + rad(a) * np.cos(a)) + dy, z], -1)
    a = np.linspace(-pi, pi, 121); prof = [(-.002, -.008), (.002, -.0085), (.0036, -.0055), (.0020, -.003), (.0020, .005), (.0038, .0075), (.002, .0105), (-.002, .010)]; P, T = grid(np.stack([on(a[:-1], *q) for q in prof])); A.add('band', at(P), T, GOLD, G)
    items = {}
    def bead(k, a_, dr, dy, r, col, st=(1, 1, 1)): p, t = ball(np.zeros(3), r, 12, 9, st); q = np.array([[cos(a_), 0, sin(a_)], [0, 1, 0], [-sin(a_), 0, cos(a_)]]); items.setdefault((k, col), []).append((at(p @ q.T + on(np.array(a_), dr, dy)), t))
    for a_ in np.linspace(-pi, pi, 45)[:-1]: bead(GEM, a_, .0036, .0010, .0030, PEARL)
    def petal(a_, w, h, lift=0., out=.010):
        u, v = np.meshgrid(np.linspace(-1, 1, 31), np.linspace(0, 1, 26)); s = (1 - v ** 3.2) ** .62 * (.80 + .40 * np.sin(pi * np.clip(v * 1.05, 0, 1))); e = a_ + u * w * s; rim = np.exp(-((abs(u) - .84) / .10) ** 2) * .0026 + .0026 * np.exp(-((abs(u) - .40) / .12) ** 2) * (1 - v) + .0034 * np.exp(-(u / .10) ** 2); q = on(e, .003 + lift + out * v - .010 * v ** 3 + rim + .003 * (1 - u * u), .008 + h * v); n, k = u.shape; i, j = np.mgrid[0:n - 1, 0:k - 1]; T = tri(np.stack([i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j], -1).reshape(-1, 4)); A.add('petal', at(q.reshape(-1, 3)), T, GOLD, G)
    if who == 'man':                                                # 青宝冠：莲瓣托着一颗大青宝
        for s in (-1, 1): [petal(s * b, w, h, -.002) for b, w, h in ((.34, .20, .068), (.92, .20, .044), (1.45, .20, .028))]; [petal(s * b, w, h, .002) for b, w, h in ((.64, .27, .072), (1.20, .25, .046), (1.70, .22, .028))]; bead(GEM, s * .68, .0165, .028, .0072, LAPIS, (1, 1.35, .7)); bead(GEM, s * 1.30, .0145, .022, .0056, LAPIS, (1, 1.3, .7))
        petal(0, .37, .108, .004); [petal(m * b, .17, h, .0068 - .001 * b) for m in (1, -1) for b, h in ((.36, .040), (.70, .024), (1.0, .026))]; bead(GEM, 0., .0165, .034, .0125, LAPIS, (1, 1.40, .75)); [bead(GOLD, .19 * sin(b), .0125, .034 + .0205 * cos(b), .0021, G) for b in np.linspace(0, 2 * pi, 21)[:-1]]; bead(GEM, 0., .013, .066, .0042, CORAL, (1, 1.3, .8)); bead(GEM, 0., .0085, .117, .0040, PEARL)
    else:                                                           # 七宝花冠：一朵朵宝花，后面衬金叶
        for s in (-1, 1): [petal(s * b, .25, h, -.002 - .0018 * b) for b, h in ((.30, .074), (.66, .054), (1.00, .038), (1.34, .024))]
        petal(0, .27, .096, .002); [petal(m * b, .17, h, .0062 - .001 * b) for m in (1, -1) for b, h in ((.17, .040), (.50, .034), (.84, .028))]
        for a_, r, c1, c2 in ((0., .0175, PEARL, CORAL), (.47, .0145, CORAL, PEARL), (-.47, .0145, CORAL, PEARL), (.90, .0125, CRYSTAL, LAPIS), (-.90, .0125, CRYSTAL, LAPIS), (1.29, .0105, AMBER, PEARL), (-1.29, .0105, AMBER, PEARL), (1.64, .0088, JADE, PEARL), (-1.64, .0088, JADE, PEARL)):
            N = np.array([sin(a_), .25, cos(a_)]); N /= np.linalg.norm(N); e1 = np.array([cos(a_), 0, -sin(a_)]); e2 = np.cross(N, e1); o0 = on(np.array(a_), .0165, .016 + (r - .008) * 1.6)
            for ring, k, s in ((1., 8, 1.), (.58, 6, .72)):
                for b in np.arange(k) * 2 * pi / k + (.3 if ring < 1 else 0): d = cos(b) * e1 + sin(b) * e2; p, t = ball(np.zeros(3), 1, 10, 7); m = np.stack([d * r * .56 * s, np.cross(N, d) * r * .36 * s, N * r * .16], 1); lift = N * (r * .22 + (.18 * r if ring < 1 else 0)) ; items.setdefault((GEM, c1), []).append((at(p @ m.T + o0 + d * r * .72 * ring + lift), t))
            p, t = ball(o0 + N * r * .55, r * .30); items.setdefault((GOLD if c2 == G else GEM, c2), []).append((at(p), t))
    for m in (1, -1):                                               # 冠两边垂下的珠串，在耳前
        for q, l in ((1.42, .075), (1.56, .095)): p0 = on(np.array(m * q), .017, -.006); strand(A, 'pendant', at(np.stack([np.full(24, p0[0] + .003 * m), p0[1] - np.linspace(0, l, 24), np.full(24, p0[2])], 1)), .0030, big=JADE); bead(GEM, m * q, .017, -.012 - l, .0042, CORAL, (1, 1.5, 1))
    for (k, col), v in items.items(): A.add('crowngem', *merge(v), k, col)
def shoes(A, o):                                                    # 履：每一层取脚的外轮廓，脚趾不露；头上微翘
    V = o['V'][(o['arm'] < .1) & (o['V'][:, 1] < .16)]
    for m in (1, -1):
        q = V[V[:, 0] * m > 0]; ys = np.linspace(.004, .100, 26); R = []
        for y in ys: p = q[abs(q[:, 1] - max(y, .010)) < .009][:, [0, 2]]; r = p[(p @ DIR.T).argmax(0)] + DIR * .007; [r := (np.roll(r, 1, 0) + 2 * r + np.roll(r, -1, 0)) / 4 for _ in range(10)]; R.append(np.c_[r[:, 0], np.full(160, y), r[:, 1]])
        R = np.array(R); [R.__setitem__(slice(1, -1), (R[:-2] + 2 * R[1:-1] + R[2:]) / 4) for _ in range(4)]; bot = R[0] * [.0, 1, .0] + R[0].mean(0) * [1, 0, 1]; R = np.concatenate([bot[None], (R[0] * .97 + bot * .03 - [0, .004, 0])[None], R]); z = R[:, :, 2]; R[:, :, 1] += .16 * np.maximum(z - .105, 0) * smooth(.105, .19, z) + 0; P, T = grid(R); A.add('shoe', P, T, SHOE, H=np.c_[P[:, 0], P[:, 1] - .16 * np.maximum(P[:, 2] - .105, 0) * smooth(.105, .19, P[:, 2]), P[:, 2]], E=np.repeat(.100 - np.r_[0, 0, ys], 160))
def ring_at(A, V, a, b, t, col=G, wide_=.006, grow=.002):           # 套在手腕、上臂外面的一圈
    c = a + (b - a) * t; u = (b - a) / np.linalg.norm(b - a); e = np.cross(u, [0, 0, 1.]); e /= np.linalg.norm(e); g = np.cross(u, e); d = V - c; k = (abs(d @ u) < .010) & (np.linalg.norm(d, axis=1) < .13); r = wide(np.c_[d[k] @ e, d[k] @ g]) + grow; pr = [(-wide_, 0), (-wide_ * .8, .0028), (0, .0036), (wide_ * .8, .0028), (wide_, 0)]; P, T = grid(np.stack([c + u * h + (DIR[:, :1] * (r + q)[:, None]) * e + (DIR[:, 1:] * (r + q)[:, None]) * g for h, q in pr])); A.add('ring', P, T, GOLD, col); return c, u, e, g, r
def adorn(d, who, palette):
    A = Parts(); o = d['o']; s = deva.SHAPE[who]; at = lambda h: np.asarray(h) * s['head'] + [0, deva.CHIN + s['lift'], -s['back']]; V, C, f = d['V'], d['C'], d['f']; F = tri(o['F']); y = o['V'][:, 1]; a = o['arm']; t0 = np.where(a > .5, 1., 0)
    J = o['J']; arm_, fore = J[B['armL']], J[B['foreL']]; u = (fore - arm_) / np.linalg.norm(fore - arm_); t = (o['V'] * np.c_[np.sign(o['V'][:, 0]), np.ones((len(V), 2))] - arm_) @ u; cut = np.where(a > .5, t - .22, -1.); cut = np.where((y > 1.0) & (a <= .5), .022 - f, cut)
    Z, T = clip(np.c_[V - d['N'] * (.006 * smooth(0, .010, f) * (a < .5) * (y > 1.0))[:, None], d['N'], o['H'], o['eye']], F, cut); A.add('skin', Z[:, :3], T, SKIN, palette['skin'], Z[:, 6:9], Z[:, 9], Z[:, 3:6])
    l, _, _ = lapel(o['V0']); lift = .0030 * smooth(.046, .042, l) + .0022 * smooth(.030, .027, l) + .0022 * smooth(.014, .011, l); Z, T = clip(np.c_[C + d['CN'] * lift[:, None], o['V0']], F, f); A.add('top', Z[:, :3], T, TOP, palette['top'], Z[:, 3:])
    inner = d['skirt'] - outside(d['skirt'], True) * (.012 * smooth(.52, .60, d['skirt'][:, :, 1:2])); A.cloth('skirt', inner, CLOTH, palette['skirt'], True); A.cloth('over', d['over'], CLOTH, palette['over'], True); [A.cloth('sleeve', S, CLOTH, palette['top'], True) for S in d['sleeves']]; A.cloth('shawl', d['shawl'], CLOTH, palette['shawl'], False)
    hair(A, o, who, at); crown(A, o, who, at); shoes(A, o); tors = a < .3
    SV = [C[(f > 0) & tors], *[S.reshape(-1, 3) + outside(S, c).reshape(-1, 3) * .002 for S, c in ((d['skirt'], 1), (d['over'], 1), (d['tails'][0], 0), (d['tails'][1], 0))]]; SN = [d['CN'][(f > 0) & tors], *[outside(S, c).reshape(-1, 3) for S, c in ((d['skirt'], 1), (d['over'], 1), (d['tails'][0], 0), (d['tails'][1], 0))]]; D3, o3 = cloth.solid(np.concatenate(SV), np.concatenate(SN), lo=(-.30, .40, -.20), hi=(.30, 1.56, .40))
    ribs = np.concatenate([d['over'][:, :6].reshape(-1, 3), C[(f > 0) & tors & (C[:, 1] < 1.14)]]); r = wide(ribs[:, [0, 2]]) + .004; pr = np.linspace(0, 1, 13); P, T = grid(ringed(1.128 - .062 * pr, [r + .0055 * np.sin(pi * p) ** .5 for p in pr], (0, 0))); A.add('belt', P, T, BELT, (1, 1, 1), np.c_[np.repeat(RING[None], 13, 0).ravel(), np.repeat(pr, 160), 0 * np.repeat(pr, 160)])
    zf = r[40]; P, T = ball(np.zeros(3), 1, 28, 12, (.030, .026, .008)); A.add('buckle', P + [0, 1.097, zf + .006], T, GOLD, G); P, T = ball(np.zeros(3), 1, 20, 10, (.015, .013, .008)); A.add('buckle', P + [0, 1.097, zf + .0115], T, GEM, palette['gem'])
    [A.add('buckle', *ball(np.array([.0225 * cos(b), 1.097 + .0195 * sin(b), zf + .0115]), .0026), GEM, PEARL) for b in np.linspace(0, 2 * pi, 15)[:-1]]
    for S in d['tails']: n, m, _ = S.shape; q = np.linspace(0, 1, m); A.add('tail', S.reshape(-1, 3), tri(np.stack([(np.mgrid[0:n - 1, 0:m - 1][0] * m + np.mgrid[0:n - 1, 0:m - 1][1] + k).ravel() for k in (0, 1, m + 1, m)], -1)), BELT, (1, 1, 1), np.c_[np.repeat(np.arange(n) / (n - 1), m), np.tile(q, n), 0 * np.tile(q, n) + 1]); [tassel(A, S[-1, k] - [0, .006, 0], .0075, .070, c) for k, c in ((1, CORAL), (m // 2, AMBER), (m - 2, JADE))]
    fr = lambda x, y, g: front(D3, o3, float(x), float(y), g)
    # 璎珞：领圈一片，胸前两串到圆牌，腰下两重垂到裙上
    ps = np.linspace(-1.30, 1.30, 61); rows = np.linspace(0, 1, 9); P = np.array([[[(.084 + .050 * k) * sin(p), 1.466 - (.086 + .052 * k) * cos(p), 0] for p in ps] for k in rows]); zz = np.array([[fr(x, yy, .004) for x, yy, _ in q] for q in P]); zz = np.maximum(zz, blur(blur(zz, 4).T, 6).T); P[:, :, 2] = zz + .0075 + .0030 * (np.exp(-((rows - .06) / .10) ** 2) + np.exp(-((rows - .94) / .10) ** 2) + .8 * np.exp(-((rows - .5) / .07) ** 2))[:, None]; i, j = np.mgrid[0:8, 0:60]; A.add('collar', P.reshape(-1, 3), tri(np.stack([i * 61 + j, (i + 1) * 61 + j, (i + 1) * 61 + j + 1, i * 61 + j + 1], -1).reshape(-1, 4)), GOLD, G)
    for n_, k in enumerate(range(3, 60, 6)): c = (P[3, k] + P[2, k]) / 2; A.add('gem', *ball(c + [0, 0, .003], .0062, stretch=(1, 1, .7)), GEM, (palette['gem'], CORAL, JADE)[abs(n_ - 5 + (n_ > 4)) % 3]); c = P[6, k]; A.add('gem', *ball(c + [0, 0, .002], .0042), GEM, PEARL)
    for k in range(1, 60, 3): e = P[-1, k]; A.add('drop', *ball(e + [0, -.0055, .001], .0036, stretch=(1, 1.5, 1)), GEM, PEARL)
    def run(pts, g=.0065, n=120): q = curve(np.c_[np.array(pts, float), np.zeros(len(pts))], n); z = np.array([fr(x, yy, g) for x, yy, _ in q]); z = np.array([z[max(0, i - 3):i + 4].max() for i in range(n)]); z = np.convolve(np.pad(z, 6, 'edge'), np.ones(13) / 13, 'valid'); q[:, 2] = z; return q
    for m in (1, -1): strand(A, 'chest', run([(.105 * m, 1.372), (.082 * m, 1.300), (.040 * m, 1.236), (.012 * m, 1.216)]), .0048, big=palette['gem']); strand(A, 'waist', run([(.016 * m, 1.196), (.060 * m, 1.165), (.112 * m, 1.135)]), .0042, big=CORAL)
    c = np.array([0, 1.206, fr(0, 1.206, .006)]); P, T = ball(np.zeros(3), 1, 28, 12, (.021, .021, .006)); A.add('medal', P + c, T, GOLD, G); A.add('medal', *ball(c + [0, 0, .005], .0095, 16, 10, (1, 1, .7)), GEM, palette['gem']); [A.add('medal', *ball(c + [.0158 * cos(b), .0158 * sin(b), .0045], .0025), GEM, PEARL) for b in np.linspace(0, 2 * pi, 13)[:-1]]
    for x in (-.004, .004): q = run([(x, 1.186), (x * .7, 1.160), (x, 1.132)], .004, 24); P, T, H = tube(q, .0020, 8); A.add('cord', P, T, GOLD, G)      # 金刚綖：胸前垂下的金带
    for x0, y1, y2, big in ((.104, .90, .835, JADE), (.132, .74, .640, palette['gem'])):
        q = run([(-x0, 1.062), (-x0 * .86, (1.062 + y1) / 2 - .03), (-x0 * .45, y1 - .015), (0, y2), (x0 * .45, y1 - .015), (x0 * .86, (1.062 + y1) / 2 - .03), (x0, 1.062)], .006, 200); strand(A, 'swag', q, .0046, big=big); c = q[100]; A.add('drop', *ball(c + [0, -.012, .003], .0092, 16, 10, (1, 1.2, .7)), GEM, big); tassel(A, c + [0, -.028, .002], .0060, .050, AMBER)
    K = d['K']
    for n in 'LR': ar, e, h = (K[B[k + n]] for k in ('arm', 'fore', 'hand')); ring_at(A, V[a > .5], e, h, .90); ring_at(A, V[a > .5], e, h, .955, wide_=.003); ring_at(A, d['sleeves']['LR'.index(n)].reshape(-1, 3), ar, e, .52, wide_=.010)
    return A
