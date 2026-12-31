# 静山寺 · 极乐世界莲花里化生的童子（#794）：坐在莲花里，三个样子——合掌、嬉水、看花。全程穿着衣：交领上衣、裙裤、腰带、披帛、项圈，头上两个髻。
#   python child.py <head.pkl> <blender.exe> <出的文件夹> [样子…]    头见 head.py；身体、衣、手都是距离场（shape.py）做的。肤色照「悉真金色」（佛说无量寿经卷上）。经文、馆藏图、哪些是设计见 docs/sutra/places/sukhavati.md
import sys, os, pickle, subprocess
import numpy as np
from shape import *
from preview_tools import tri, rast
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)); smooth = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1)); unit = lambda v: A(v, float) / np.linalg.norm(v)
rgb = lambda h: (lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4))(A([h >> 16 & 255, h >> 8 & 255, h & 255]) / 255)
SKIN, HAIR, GOLD = rgb(0xf8cf94), rgb(0x2a2530), rgb(0xe9b445); CHIN = A([0, .388, .004])
# hands：[腕的位置, 手指朝哪, 手心朝哪, 手指弯多少]，次序 本人左（+x）、本人右；look：头 [左右转, 低头, 侧头]；cloth：上衣、裙裤、腰带、披帛、领缘
POSES = {
    'palms': dict(hands=[[[.020, .235, .150], [0, .93, .37], [-1, 0, 0], .06], [[-.020, .235, .150], [0, .93, .37], [1, 0, 0], .06]], elbow=[[.7, -.6, -.1], [-.7, -.6, -.1]], look=[0, .10, 0], cloth=[0xf4e6cf, 0xe2694f, 0x2f9a8c, 0x49a7a0, 0xe9b445]),
    'water': dict(hands=[[[.118, .130, .150], [-.45, -.25, .86], [0, -1, .1], .5], [[-.245, .150, .155], [-.40, -.86, .32], [.55, -.45, -.6], .35]], elbow=[[.9, -.2, -.4], [-.8, .1, -.6]], look=[-.42, .34, .10], cloth=[0x8fcfb4, 0xf2e2c4, 0xd9573f, 0xf0a63c, 0xfff2d8]),
    'bloom': dict(hands=[[[.150, .265, .140], [-.35, .70, .60], [-.90, -.25, -.30], 1.45], [[-.060, .190, .165], [.80, .30, .50], [-.2, .9, -.3], .7]], elbow=[[.8, -.6, -.2], [-.8, -.6, -.1]], look=[.40, .04, -.08], cloth=[0xf5b9a8, 0x3f86b8, 0xf0c04a, 0xd8566a, 0xfff2d8])}
def joint(a, c, pole, la, lb):                                        # 肩、腕定了，肘往 pole 那边弯
    d = c - a; L = min(np.linalg.norm(d), (la + lb) * .998); d = unit(d); x = (la * la - lb * lb + L * L) / (2 * L); p = A(pole, float); p = unit(p - d * (p @ d)); return a + d * x + p * np.sqrt(max(la * la - x * x, 0))
def hand(p, at, to, palm, bend, side):
    Y = unit(to); Z = A(palm, float); Z = unit(Z - Y * (Z @ Y)); X = np.cross(Y, Z) * side; q = (p - at) @ np.stack([X, Y, Z], 1)        # X：大拇指那边
    d = melt(ball(q, [0, .026, 0], [.0235, .029, .0125]), bone(q, [0, -.03, 0], [0, .006, 0], .0165, .0165), .012)
    for i in range(4):
        x = (i - 1.5) * -.0112; L = [.031, .036, .034, .027][i]; b0, b1 = bend * .75, bend * 1.75; a = A([x, .046 - .003 * abs(i - 1.3), 0]); m = a + A([x * .10, np.cos(b0), np.sin(b0)]) * L * .52; e = m + A([0, np.cos(b1), np.sin(b1)]) * L * .50; d = melt(d, melt(bone(q, a, m, .0072, .0066), bone(q, m, e, .0066, .0056), .002), .0035)
    k = min(bend, 1.); t = A([.017, .012, .004]); m = t + A([.014 - .006 * k, .016, .006 + .010 * k]); e = m + A([.003 - .010 * k, .016, .003 + .008 * k]); return melt(d, melt(bone(q, t, m, .0088, .0076), bone(q, m, e, .0076, .0062), .003), .006)
def body(P):
    c, s = P['hands'], (1, -1); parts = {}; S = [A([x * .098, .345, -.005]) for x in s]; W = [A(h[0]) for h in c]; E = [joint(S[i], W[i], P['elbow'][i], .150, .135) for i in (0, 1)]; P['E'], P['W'] = E, W
    def torso(p, g=0.):
        d = ball(p, [0, .285, -.004], [.112 + g, .105 + g, .080 + g]); d = melt(d, ball(p, [0, .165, .008], [.118 + g, .110 + g, .098 + g]), .05); return melt(d, bone(p, S[0], S[1], .042 + g), .035)
    def robe(p):
        d = torso(p, .004)
        for i in (0, 1):
            u = unit(W[i] - E[i]); f = smooth(-.02, .10, (p - E[i]) @ u); m = W[i] - u * .012; arm = melt(bone(p, S[i], E[i], .045, .043), bone(p, E[i], m, .041, .050), .012); arm = melt(arm, bone(p, m - [0, .012, 0], m - u * .055 - [0, .046, 0], .030, .024), .03)
            arm = arm + .0016 * np.sin(((p - E[i]) @ u) / .0085 + 2 * np.sin(p[..., 1] * 60)) * f; d = melt(d, cut(arm, bone(p, m + u * .012, m + u * .06, .034, .050), .006), .022)
        an = np.arctan2(p[..., 0], p[..., 2]); d = d + .0020 * np.sin(an * 11 + p[..., 1] * 40) * smooth(.30, .18, p[..., 1]); d = cut(d, ball(p, [0, .425, .030], [.060, .062, .075]), .008); return np.maximum(d, .098 - p[..., 1])
    KN = [A([x * .185, .062, .110]) for x in s]; FT = [A([-.045, .040, .185]), A([.050, .030, .165])]
    def skirt(p):
        d = ball(p, [0, .080, .0], [.140, .085, .120])
        for i in (0, 1):
            leg = melt(bone(p, [s[i] * .065, .075, .0], KN[i], .068, .058), bone(p, KN[i], FT[i], .054, .046), .02); t = np.linalg.norm(p - KN[i], axis=-1); leg = leg + .0030 * np.sin(t / .0100 + 1.6 * np.sin(p[..., 1] * 45 + i)) * smooth(.03, .08, t); d = melt(d, leg, .030)
        an = np.arctan2(p[..., 0], p[..., 2]); hem = ball(p, [0, .015, .035], [.235, .038, .195]) + .004 * np.sin(an * 15); return np.maximum(melt(d, hem, .03), .002 - p[..., 1])
    def sash(p): d = np.abs(torso(p, .013)) - .006; d = np.maximum(d, np.abs(p[..., 1] - .190 - .01 * p[..., 2]) - .017) + .0012 * np.sin(p[..., 1] / .0030); knot = melt(ball(p, [.030, .186, .118], [.018, .014, .012]), melt(bone(p, [.030, .180, .122], [.020, .105, .150], .009, .013), bone(p, [.032, .180, .122], [.058, .112, .146], .009, .012), .004), .006); return melt(d, knot, .004)
    def ring(p): q = p - A([0, .356, .022]); y = q[..., 1] * np.cos(.50) + q[..., 2] * np.sin(.50); z = -q[..., 1] * np.sin(.50) + q[..., 2] * np.cos(.50); an = np.arctan2(q[..., 0], z); return np.hypot(np.hypot(q[..., 0] / 1.12, z) - .074, y) - (.0050 + .0045 * np.exp(-(an / .25) ** 2)) + .0010 * np.cos(an * 26)
    def collar(p):                                                    # 交领：本人左襟压右襟，一道宽边
        x, y = p[..., 0], p[..., 1]; d = np.abs(torso(p, .010)) - .005; r = np.maximum(np.abs(x * .80 + (y - .285) * .60) - .012, -x - .075); l = np.maximum(np.abs(-x * .80 + (y - .285) * .60) - .012, -x + .004); return np.maximum(np.maximum(np.maximum(d, np.minimum(r, l)), -p[..., 2] + .01), np.maximum(.205 - y, y - .352))
    P['wear'] = [robe, skirt, sash]; lo, hi = [-.34, -.01, -.16], [.34, .43, .29]; parts['robe'] = (robe, lo, hi, .0036, 1800, 0); parts['skirt'] = (skirt, lo, [.34, .20, .29], .0040, 1300, 1); parts['sash'] = (sash, [-.17, .08, -.15], [.17, .23, .19], .0026, 520, 2); parts['collar'] = (collar, [-.15, .18, 0], [.15, .37, .14], .0022, 420, 4); parts['ring'] = (ring, [-.10, .29, -.08], [.10, .40, .12], .0020, 380, GOLD)
    for i in (0, 1): f = (lambda i: lambda p: hand(p, W[i], *c[i][1:], s[i]))(i); parts['hand%d' % i] = (f, W[i] - .10, W[i] + .10, .0017, 720, SKIN)
    return parts
def turn(look): y, x, z = look; cy, sy, cx, sx, cz, sz = np.cos(y), np.sin(y), np.cos(x), np.sin(x), np.cos(z), np.sin(z); return A([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ A([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ A([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
def hairline(P):                                                      # >0 是头发：额前一道圆弧，两鬓到耳前，后面到颈
    a = np.abs(P[..., 0]); y, z = P[..., 1], P[..., 2]; front = y - (.178 - 6. * np.maximum(a - .012, 0) ** 1.8 + .008 * np.exp(-(a / .010) ** 2)); back = y - .030; k = smooth(-.015, .040, z); ear = ((a > .066) & (y > .030) & (y < .118) & (z > -.034)) | ((a < .050) & (y < .105) & (z > -.060)); return np.where(ear, -.01, back * (1 - k) + np.minimum(front, y - .085) * k)
def buns(p):                                                          # 双髻：左右各一团，绕一道带
    a = np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1); d = ball(a, [.060, .252, -.010], [.037, .036, .037]); an = np.arctan2(a[..., 2] + .006, a[..., 0] - .058); return melt(d + .0014 * np.sin(an * 9 + a[..., 1] * 90) * smooth(.004, .022, np.hypot(a[..., 0] - .060, a[..., 2] + .010)), bone(a, [.048, .225, -.006], [.056, .250, -.006], .026, .022), .008)
def ties(p): a = np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1); q = a - A([.052, .236, -.006]); u = unit([.30, .95, 0]); t = q @ u; r = np.linalg.norm(q - t[..., None] * u, axis=-1); d = np.hypot(r - .0265, t) - .0058; return melt(d, melt(bone(a, [.078, .232, .0], [.104, .198, -.012], .0050, .0065), bone(a, [.078, .232, -.004], [.098, .186, -.026], .0050, .0065), .003), .005)
def scarf(P):                                                         # 披帛：从背后绕过两臂，垂下来
    E, W = P['E'], P['W']; w = [e * .45 + a * .55 for e, a in zip(E, W)]; l = [spline([[0, .300, -.112], [s * .085, .318, -.080], E[i] + [s * .040, .035, -.030], w[i] + [s * .034, .050, .006], w[i] + [s * -.004, .040, .056], w[i] + [s * .030, -.045, .060], [s * .235, .070, .150], [s * .285, .020, .110], [s * .330, .030, .030]], 40) for i, s in enumerate((1, -1))]
    C = np.concatenate([l[1][::-1], l[0][1:]]); n = len(C); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); O = C - A([0, .20, .02]); O -= T * (O * T).sum(1, keepdims=True); O /= np.linalg.norm(O, axis=1, keepdims=True); B = np.cross(T, O); u = np.linspace(-1, 1, 7); w = .026 + .010 * np.abs(np.linspace(-1, 1, n)) ** 2; V = C[:, None] + B[:, None] * (u[None, :, None] * w[:, None, None]) + O[:, None] * (.0045 * np.cos(u * 7)[None, :, None]) + O[:, None] * .004 * np.sin(np.arange(n) * .33)[:, None, None]; V = V.reshape(-1, 3)
    for i in range(9):                                                # 压进衣里的地方推出来，再顺一顺
        for f in P['wear']: V = V + slope(f, V) * np.clip(.0085 - f(V), 0, .012)[:, None]
        if i < 7: q = V.reshape(n, 7, 3); q[1:-1] = q[1:-1] * .4 + (q[2:] + q[:-2]) * .3; V = q.reshape(-1, 3)
    return V, strip(n, 7)
def bud(P):                                                           # 看花的那一枝：茎从手里往上，一朵半开的莲
    w = P['W'][0]; h = P['hands'][0]; o = w + unit(h[1]) * .045 + unit(h[2]) * .020; top = o + A([.030, .135, .020]); V, F, C = [], [], []
    def add(v, f, c): F.append(A(f) + sum(map(len, V))); V.append(A(v)); C.append(A(c))
    L = spline([o + [.012, -.120, -.018], o, o + [-.012, .070, .010], top], 24); T = np.gradient(L, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); X = np.cross(T, [0, 0, 1.]); X /= np.linalg.norm(X, axis=1, keepdims=True); Y = np.cross(T, X); a = np.arange(7) / 6 * 2 * np.pi; add((L[:, None] + .0036 * (X[:, None] * np.cos(a)[None, :, None] + Y[:, None] * np.sin(a)[None, :, None])).reshape(-1, 3), strip(24, 7), np.tile(rgb(0x5a9a5c), (24 * 7, 1)))
    U = unit(T[-1]); X = unit(np.cross(U, [0, 0, 1.])); Y = np.cross(U, X)
    for ring, (n, out, up, wide) in enumerate([(5, .30, .070, .019), (6, .62, .064, .021), (7, 1.0, .050, .021)]):
        for j in range(n):
            t = (j + ring * .5) / n * 2 * np.pi; R = X * np.cos(t) + Y * np.sin(t); S = np.cross(U, R); s = np.linspace(0, 1, 7); q = np.linspace(-1, 1, 5); wd = wide * np.sin(np.pi * np.clip(s * .92 + .08, 0, 1)) ** .75; r = .006 + .034 * out * np.sin(s * 1.9); v = top + U * (up * s)[:, None, None] + R * (r[:, None] - .45 * wd[:, None] * q[None] ** 2)[..., None] + S * (wd[:, None] * q[None])[..., None]
            add(v.reshape(-1, 3), strip(7, 5), np.repeat(rgb(0xfff0e6) + (rgb(0xec7f9b) - rgb(0xfff0e6)) * (s ** 1.6)[:, None], 5, 0))
    return np.concatenate(V), np.concatenate(F), np.concatenate(C)
# ---- 脸：贴图按头的坐标画。u 绕头一圈，正面占得多
def uv(P): a = np.arctan2(P[..., 0], P[..., 2] + 1e-9) / np.pi; return np.stack([.5 + .5 * a * (1.7 - .7 * np.abs(a)), np.clip((.262 - P[..., 1]) / .345, 0, 1)], -1)
P0 = {}
def measure(H):                                                       # 从网上量眼睛在哪
    P, E = H['P'], H['eye'] > .5; c = P[E & (P[:, 0] > 0)]; ex, ey = c[:, 0].mean(), c[:, 1].mean(); T = cKDTree(P[E]); P0.update(front=P[(np.abs(P[:, 0]) < .004) & (np.abs(P[:, 1] - .0375) < .008)][:, 2].max(), eye=(ex - .0008, ey + .0005), brow=ey + .0205, mouth=.0375)
    def lid(p): d, i = T.query(p.reshape(-1, 3)); d = d.reshape(p.shape[:-1]); return np.exp(-(d / .0016) ** 2) * (.25 + .75 * smooth(-.001, .003, p[..., 1] - ey - .002)) * .95
    P0['lid'] = lid; print('眼', ex, ey)
def paint(P, eyes):                                                   # P：头的坐标；eyes：0..1 是不是眼珠
    x, y, z = P[..., 0], P[..., 1], P[..., 2]; a = np.abs(x); f = smooth(.0, .04, z)[..., None]; g = lambda cx, cy, rx, ry: np.exp(-((a - cx) / rx) ** 2 - ((y - cy) / ry) ** 2)[..., None] * f; c = np.tile(SKIN, (*x.shape, 1)); mix = lambda c, h, k: c + (rgb(h) - c) * k
    c = mix(c, 0xf08a78, .42 * g(.050, .052, .022, .017)); c = mix(c, 0xf0a088, .30 * g(0, .066, .013, .010))
    ex, ey = P0['eye']; w = np.hypot(a - ex, y - ey); b = mix(np.tile(rgb(0xfbf6ee), (*x.shape, 1)), 0x4a2c20, smooth(.0100, .0092, w)[..., None]); b = mix(b, 0x140d10, smooth(.0052, .0044, w)[..., None]); hl = np.hypot(x - np.sign(x) * ex + .0032, y - ey - .0036); b = mix(b, 0xffffff, smooth(.0025, .0017, hl)[..., None]); c = c + (b - c) * eyes[..., None]
    c = mix(c, 0x3a2326, (P0['lid'](P) * (1 - eyes))[..., None] * f); t = np.clip((a - .014) / .034, 0, 1); by = P0['brow'] + .0045 + .0045 * np.sin(np.pi * t) - .004 * t; br = np.exp(-((y - by) / (.0032 * (1 - .55 * t))) ** 2) * smooth(.012, .018, a) * smooth(.050, .042, a); c = mix(c, 0x4a3434, .85 * br[..., None] * f)
    my = P0['mouth']; lips = smooth(1.12, .88, np.hypot(x / .0205, (y - my - 1.6 * np.minimum(x * x, .0005) * 4) / np.where(y > my, .0072 - .0016 * np.exp(-(x / .004) ** 2), .0085))); c = mix(c, 0xd8606a, .80 * lips[..., None] * f); c = mix(c, 0xb84a52, ((np.hypot(a / .021, (y - .0385) / .0075) < 1) & (z < P0['front'] - .009))[..., None])
    strand = .85 + .22 * np.sin(np.arctan2(x, z + .02) * 70 + 6 * np.sin(y * 40)) * smooth(.0, .02, a); return c + (HAIR * strand[..., None] * 1.5 - c) * smooth(-.0022, .0022, hairline(P))[..., None]
def pose_head(P, look): R = turn(look); piv = A([0, -.030, -.012]); return (P - piv) @ R.T + piv + CHIN, R
def build(name, H, tool, out, low):
    P = POSES[name]; parts = body(P); job = {'names': []}; info = {}
    def put(k, V, F, N, C, aim, keep=None, sym=False):
        job['names'].append(k); job[k + '_V'], job[k + '_F'], job[k + '_aim'] = V, F, [aim, int(aim * low)]; info[k] = (V, N, C)
        if keep is not None: job[k + '_keep'] = keep
        if sym: job[k + '_even'] = 1
    pal = [rgb(h) for h in P['cloth']]
    for k, (f, lo, hi, h, aim, c) in parts.items(): V, F = net(f, lo, hi, h); put(k, V, F, slope(f, V), np.tile(pal[c] if isinstance(c, int) else c, (len(V), 1)), aim)
    for k, f, h, aim, c in (('buns', buns, .0024, 460, HAIR * 1.25), ('ties', ties, .0020, 340, rgb(0xd9573f))): V, F = net(f, [-.125, .17, -.06], [.125, .312, .05], h); put(k, V, F, slope(f, V), np.tile(c, (len(V), 1)), aim)
    hp = H['P']; keep = np.clip(.30 + .35 * smooth(.02, .07, hp[:, 2]) * smooth(.14, .11, hp[:, 1]) * smooth(-.005, .01, hp[:, 1]) + .30 * np.exp(-(hp[:, 0] / .024) ** 2 - ((hp[:, 1] - .038) / .012) ** 2) * (hp[:, 2] > .06), 0, 1); hq = hp + H['N'] * (.0045 * smooth(-.001, .006, hairline(hp)) * (1 + .22 * np.sin(np.arctan2(hp[:, 0], hp[:, 2] + .02) * 70)))[:, None]; F = tri(H['F']); neck = (hp[F][:, :, 1] > -.060).all(1) & (np.abs(hp[F][:, :, 0]) < .090).all(1); put('head', hq, F[neck], H['N'], np.ones((len(hq), 3)), 5200, keep, True)
    src, dst = f'{out}/{name}.in.npz', f'{out}/{name}.out.npz'; np.savez(src, **job); r = subprocess.run([tool, '-b', '-t', '2', '--factory-startup', '--python-exit-code', '1', '-P', HERE + '/thin.py', '--', src, dst], capture_output=True, text=True, encoding='utf8', errors='replace'); assert r.returncode == 0, r.stdout[-1500:] + r.stderr[-1500:]
    d = np.load(dst); res = []; plain = lambda V: np.full((len(V), 2), .998)
    for lod in (0, 1):
        L = [[], [], [], [], []]; n = 0
        def add(V, F, N, C, U):
            nonlocal n
            for l, v in zip(L, (V, F + n, N, C, U)): l.append(v)
            n += len(V)
        for k in job['names']:
            V, F = d[f'{k}_{lod}_V'].astype(float), d[f'{k}_{lod}_F']; V0, N0, C0 = info[k]; dist, i = cKDTree(V0).query(V, k=4); w = 1 / (dist + 1e-5); N = (N0[i] * w[..., None]).sum(1); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9; C = C0[i[:, 0]]; U = plain(V)
            if k == 'head':                                           # 贴图绕一圈接缝的地方：右边那排点另抄一份
                U = uv(V); a = np.arctan2(V[:, 0], V[:, 2]); bad = np.ptp(a[F], axis=1) > np.pi; m = np.unique(F[bad]); m = m[a[m] < 0]; to = np.arange(len(V)); to[m] = len(V) + np.arange(len(m)); F = F.copy(); F[bad] = to[F[bad]]; u2 = U[m].copy(); u2[:, 0] = 1.; V, N, C, U = np.concatenate([V, V[m]]), np.concatenate([N, N[m]]), np.concatenate([C, C[m]]), np.concatenate([U, u2])
            if k in ('head', 'buns', 'ties'): V, R = pose_head(V, P['look']); N = N @ R.T
            add(V, F, N, C, U)
        V, F = scarf(P); add(V, F, facing(V, F), np.tile(pal[3], (len(V), 1)), plain(V))
        if name == 'bloom': V, F, C = bud(P); add(V, F, facing(V, F), C, plain(V))
        res.append(dict(zip('PFNCU', map(np.concatenate, L))))
    print(name, [(len(r['P']), len(r['F'])) for r in res], flush=True); return res
def bake(H, size=1024):                                               # 脸的贴图：在展开面上逐像素取头的坐标再画
    from scipy.ndimage import distance_transform_edt
    P = H['P']; F = tri(H['F']); U = uv(P); a = np.arctan2(P[:, 0], P[:, 2])[F]; F = F[np.ptp(a, axis=1) < np.pi]; S = np.stack([U[:, 0] * size, U[:, 1] * size, np.linalg.norm(P[:, [0, 2]], axis=1) * 1e3], 1); zb = np.full((size, size), -1e9); ob = np.full((size, size), -1); bar = np.zeros((size, size, 3)); rast(S, F, zb, ob, bar); on = ob >= 0; f = F[ob[on]]; w = bar[on][:, :, None]; img = np.tile(HAIR, (size, size, 1)); img[on] = paint((P[f] * w).sum(1), smooth(.35, .65, (H['eye'][f][:, :, None] * w).sum(1)[:, 0])); j = distance_transform_edt(~on, return_distances=False, return_indices=True); img = img[tuple(j)]; img[-8:, -8:] = 1; return img
if __name__ == '__main__':
    src, tool, out, *names = sys.argv[1:]; H = pickle.load(open(src, 'rb')); measure(H); tex = bake(H); pickle.dump({'tex': tex, 'kids': {k: build(k, H, tool, out, .28) for k in names or POSES}}, open(out + '/kids.pkl', 'wb'))
