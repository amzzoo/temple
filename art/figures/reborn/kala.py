# 静山寺 · 极乐世界的迦陵频伽（#794）：上身借忉利天天人（#785，node pose.mjs 摆成合掌），腰以下是鸟：羽裙、鸟身、细腿三趾；背上三层羽的翅，尾是一卷一卷的云纹。
#   python kala.py <deva.json> <deva-low.json> <出的.pkl>    人首、人臂、合掌、三层翅、卷尾照榆林窟25窟南壁（中唐）和西夏3号陵的像；经文没说鸟的样子。依据见 docs/sutra/places/sukhavati.md
import sys, json, pickle
import numpy as np
from shape import *
from child import smooth, unit, rgb, HAIR
MINT, TEAL, WINE, PALE, ROSE, GOLD, LEG = rgb(0x9fdcc4), rgb(0x3f9f94), rgb(0x9a4038), rgb(0xfbf6ea), rgb(0xf3b8a0), rgb(0xe3ac42), rgb(0xc86a50)
def uv(h): return np.stack([.5 + h[..., 0] / .20, np.clip(.94 - h[..., 1] / .20, 0, 1)], -1)           # 脸从正面平着贴；别处的皮肤用贴图的一个角
def face(marks, skin, size=512):                                       # 眉、眼、唇：眼睛的位置、上下睑的线用天人档里量好的（deva.js 的 skin）
    x = (np.arange(size) + .5) / size; X, Y = np.meshgrid((x - .5) * .20, (.94 - x) * .20); a = np.abs(X); m = marks; x0, x1 = m['x']; bx, by, *_ = m['ball']; t = np.clip((a - x0) / (x1 - x0), 0, 1); q = np.linspace(0, 1, 8); U, D = np.interp(t, q, m['up']), np.interp(t, q, m['dn']); c = np.tile(skin, (size, size, 1)); s = .0004
    def mix(c, h, k): return c + (np.asarray(h) - c) * np.clip(k, 0, 1)[..., None]
    line = lambda d, w: smooth(w + s * 2, max(w - s, 0), np.abs(d)); within = lambda lo, hi: smooth(lo - s, lo + s * 2, a) * smooth(hi + s, hi - s * 2, a)
    c = mix(c, rgb(0xee8a72), .30 * np.exp(-((a - .043) / .018) ** 2 - ((Y - .068) / .018) ** 2)); inside = smooth(-s, s, U - Y) * smooth(-s, s, Y - D) * within(x0, x1); w = np.hypot(a - bx + .0004, Y - (by if by < .2 else U.mean() - .003)); e = np.tile(rgb(0xf8f3ea), (size, size, 1)); e = mix(e, rgb(0x33201c), smooth(.0062, .0054, w)); e = mix(e, rgb(0x0c0808), smooth(.0032, .0026, w)); e = mix(e, [1, 1, 1], smooth(.0016, .0009, np.hypot(X - np.sign(X) * bx + .0020, Y - U + .0030))); c = c + (e - c) * inside[..., None]
    c = mix(c, rgb(0x2a1a1c), .95 * line(Y - U - .0003, .0010) * within(x0 - .001, x1 + .003)); c = mix(c, rgb(0x6a4038), .45 * line(Y - D, .0004) * within(x0 + .003, x1)); c = mix(c, rgb(0x8a5a48), .5 * line(Y - U - .0036, .0004) * within(x0 + .002, x1 - .002))
    b = np.clip((a - x0 + .001) / (x1 - x0 + .012), 0, 1); c = mix(c, rgb(0x33262a), .85 * line(Y - by - .0170 - .0070 * np.sin(np.pi * (.17 + .68 * b)), .0017) * within(x0 - .003, x1 + .010) * (1 - .6 * b ** 2))
    k = m['m']; mid = m['bend'][2] + .0012 * np.cos(a / k * 3); up = np.sqrt(np.clip(1 - (a / k) ** 2, 0, 1)); lip = smooth(-s, s, mid + .0052 * up * (1 - .25 * np.exp(-(a / .003) ** 2)) - Y) * smooth(-s, s, Y - mid + .0062 * up); c = mix(c, rgb(0xc8484a), .85 * lip); c = mix(c, rgb(0x7a2828), .7 * line(Y - mid, .0005) * (a < k * .95))
    r = np.hypot(X, Y - .142); c = mix(c, rgb(0xd8402f), smooth(.0042, .0034, r)); c[:6, :6] = 1; return c   # 额间一点（榆林25窟）
def quill(a, d, n, L, w, lo, hi, rim, curl=.10, ns=6, nu=5):           # 一片羽：a 根，d 往哪长，n 哪面朝外；中间一道梗，边上一道色
    d, n = unit(d), A(n, float); n = unit(n - d * (n @ d)); s_ = np.cross(d, n); s = np.linspace(0, 1, ns); u = np.linspace(-1, 1, nu); W = w * np.interp(s, [0, .15, .55, .86, 1], [.35, .72, 1, .78, .10]); V = A(a) + d * (s * L)[:, None, None] + s_ * (W[:, None] * u)[..., None] + n * (.22 * w * (1 - np.abs(u))[None] - curl * L * (s ** 2)[:, None])[..., None]
    C = lo + (hi - lo) * s[:, None, None] + 0 * V; e = np.clip(np.abs(u)[None] * .9 + (s[:, None] > .97), 0, 1) ** 3; C = C + (rim - C) * (.75 * e)[..., None]; C = C * (1 + .10 * (np.abs(u) < .1))[None, :, None]; return V.reshape(-1, 3), strip(ns, nu), C.reshape(-1, 3)
def scroll(P, w, side, lo, hi, rim, n=40):                             # 一卷云纹尾：平躺在自己那一面里，两面鼓
    C = spline(P, n); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); B = np.cross(T, side); B /= np.linalg.norm(B, axis=1, keepdims=True); s = np.linspace(0, 1, n); W = w * np.interp(s, [0, .12, .45, .8, 1], [.35, .85, 1., .62, .22]); a = np.linspace(0, 2 * np.pi, 9); V = C[:, None] + B[:, None] * (W[:, None] * np.cos(a))[..., None] + A(side) * (W[:, None] * .22 * np.sin(a))[..., None]; k = .5 + .5 * np.cos(a); K = np.stack([np.interp(k, [0, .22, .30, .62, .72, 1], [c0, c0, c1, c1, c2, c2]) for c0, c1, c2 in zip(rim, lo, hi)], 1); return V.reshape(-1, 3), strip(n, 9), np.tile(K, (n, 1))
def curl(o, up, back, h, r, turns=1.35, flip=1):                       # 从 o 起，先往后往上，末了卷回来
    b = unit(back); P = [o, o + b * h * .22 + [0, h * .10, 0], o + b * h * .42 + [0, h * .42, 0], o + b * h * .34 + [0, h * .78, 0]]; e = P[-1]; c = e + b * (-r if flip < 0 else r) * 1.0 + [0, .02, 0]; a0 = np.pi if flip > 0 else 0
    for i in range(1, 8): a = a0 - flip * i / 7 * turns * 2 * np.pi; k = r * (1 - .72 * i / 7); P.append(c + b * np.cos(a) * k + A([0, 1, 0]) * (np.sin(a) * k + .10 * r))
    return P
def bird(low):
    out = []; add = lambda q: out.append(q); K = (lambda n: max(3, round(n * .55))) if low else (lambda n: n)
    def trunk(p): d = melt(ball(p, [0, 1.045, -.008], [.128, .12, .098]), ball(p, [0, .90, -.075], [.150, .165, .185]), .09); d = melt(d, bone(p, [0, .90, -.12], [0, .985, -.36], .12, .035), .06); return melt(d, melt(bone(p, [.080, .82, -.06], [.088, .60, .005], .082, .026), bone(p, [-.080, .82, -.06], [-.088, .60, .005], .082, .026), .01), .04)
    h = .040 if low else .030; V, F = net(trunk, [-.26, .52, -.46], [.26, 1.13, .19], h); add((V, F, PALE + (MINT - PALE) * smooth(1.05, .70, V[:, 1])[:, None] * .5))
    for i, y in enumerate(np.linspace(1.105, .665, K(11))):                                              # 身上的羽：一圈一圈压着，尖朝下朝后
        n = K(20 if y > .80 else 14)
        for j in range(n):
            t = (j + .5 * (i % 2)) / n * 2 * np.pi; d = A([np.sin(t), 0, np.cos(t)]); c = A([0, y, -.008 - .070 * smooth(1.08, .92, y)]) if y > .80 else A([.084 * (1 if np.sin(t * 1) >= 0 else -1), y, -.030 * smooth(.62, .82, y)])
            if y <= .80: d = A([np.sin(2 * t), 0, np.cos(2 * t)])
            r = np.linspace(0, .42, 85); q = trunk(c + d * r[:, None]); o = c + d * r[np.argmax(q > 0)]; g = slope(trunk, o[None])[0]; w = A([0, -1, -.55 * smooth(1.08, .9, y)]); L = .105 if y > .80 else .075
            k = i % 3; add(quill(o + g * .004, w, g, L, .026 if n > 10 else .034, PALE, [PALE, MINT, ROSE][k] if y > .72 else PALE, [TEAL, PALE, PALE][k], -.02, 4, 3))
    for i, y in enumerate((1.115,)):                                                                  # 腰上一圈金边莲瓣，盖住上衣的下摆
        n = K(18)
        for j in range(n): t = j / n * 2 * np.pi; d = A([np.sin(t) * .150, 0, np.cos(t) * .118]); add(quill(A([0, y, -.006]) + d * .93, [d[0] * 1.3, -.115, d[2] * 1.3], [d[0], .06, d[2]], .105, .030, ROSE, PALE, GOLD, .10, 5, 5))
    for s in (1, -1):                                                                                 # 腿：细，带一节弯；前三趾、后一趾
        H = A([s * .088, .615, .003]); N = A([s * .092, .37, -.055]); G = A([s * .096, .035, .010]); f = lambda p: melt(melt(bone(p, H, N, .026, .018), bone(p, N, G, .0200, .0165), .010), ball(p, G, [.022, .020, .026]), .012)
        toes = [G + A([np.sin(a) * L, -.018, np.cos(a) * L]) for a, L in ((-.55, .115), (0, .135), (.55, .115), (np.pi, .070))]
        def leg(p):
            d = f(p)
            for e in toes: m = (G + e) / 2 + [0, .012, 0]; d = melt(d, melt(bone(p, G, m, .0125, .0115), bone(p, m, e, .0115, .0045), .004), .008)
            return d + .0009 * np.sin(p[..., 1] / .0045) * (p[..., 1] > .08)
        V, F = net(leg, [min(H[0], G[0]) - .10, .0, -.12], [max(H[0], G[0]) + .10, .66, .18], .014 if low else .010); add((V, F, np.tile(LEG, (len(V), 1))))
        # 翅：骨从肩胛往外，先扬起再落下；三层羽——上面短的石绿、粉，中间赭红，下面长的白
        R = spline([[s * .055, 1.335, -.105], [s * .20, 1.47, -.150], [s * .42, 1.545, -.185], [s * .66, 1.50, -.215], [s * .86, 1.36, -.245]], 60); back = A([s * .22, .10, -1.])
        def hang(t): a = -.10 + 1.02 * t ** 1.25; return A([s * np.sin(a), -np.cos(a), -.10])
        for (n, L0, L1, w, lo, hi, rim, lift, t0) in ((K(17), .40, .66, .047, PALE, PALE, rgb(0x5d6a78), .0, .02), (K(15), .25, .36, .044, WINE, rgb(0xb9584a), PALE, .014, .02), (K(14), .15, .20, .040, MINT, TEAL, PALE, .027, .0), (K(12), .075, .10, .034, ROSE, PALE, GOLD, .038, .0)):
            for j in range(n):
                t = t0 + (1 - t0) * j / (n - 1); o = R[min(59, int(t * 59))]
                for face_ in ((1,) if low else (1, -1)): add(quill(o - unit(back) * (lift * face_ + .003 * (j % 2)) , hang(t), -back * face_, L0 + (L1 - L0) * np.sin(np.pi * min(1, .15 + t * .75)) , w * (1.35 if low else 1), lo, hi, rim, .06 * face_, 4 if low else 5, 3))
        b = lambda p: np.min(np.stack([bone(p, R[i], R[i + 10], .034 - .0045 * i / 10, .0295 - .0045 * i / 10) for i in range(0, 50, 10)]), 0); V, F = net(b, R.min(0) - .05, R.max(0) + .05, .028 if low else .020); add((V, F, np.tile(ROSE * .6 + PALE * .4, (len(V), 1))))
    o = A([0, .965, -.33]); W_ = lambda a: A([np.sin(a), 0, -np.cos(a)])                                   # 尾：几卷云纹，中间最高
    for a, h, r, w, f, c in ((0, .86, .125, .070, 1, (MINT, TEAL, PALE)), (.30, .66, .105, .060, -1, (WINE, rgb(0xc87a62), PALE)), (-.30, .66, .105, .060, -1, (WINE, rgb(0xc87a62), PALE)), (.62, .52, .085, .052, 1, (MINT, TEAL, PALE)), (-.62, .52, .085, .052, 1, (MINT, TEAL, PALE)), (.16, .42, .070, .046, 1, (ROSE, WINE, PALE)), (-.16, .42, .070, .046, 1, (ROSE, WINE, PALE))):
        b = W_(a); add(scroll(curl(o + A([np.sin(a) * .05, 0, 0]), 0, b, h, r, 1.3, f), w, unit(np.cross(b, [0, 1, 0])), *c, 16 if low else 32))
    P, F, C = [], [], []; n = 0
    for v, f, c in out: P.append(v); F.append(f + n); C.append(c); n += len(v)
    P, F, C = np.concatenate(P), np.concatenate(F), np.concatenate(C); return dict(P=P, F=F, C=C, N=facing(P, F), U=np.full((len(P), 2), .003))
def upper(src):
    d = json.load(open(src)); P, N, rest = (A(d[k], float).reshape(-1, 3) for k in ('P', 'N', 'rest')); F = A(d['F']).reshape(-1, 3); part = A(d['part']); parts = d['parts']; k = {v: n for n, v in d['KIND'].items()}; C = np.zeros((len(P), 3)); U = np.full((len(P), 2), .003); keep = np.zeros(len(F), bool); skin = A([.80, .575, .40]); still = A(d['still']).reshape(-1, 3)
    fine = {'top': rgb(0xf6ead6), 'sash': rgb(0xd9573f)}
    for i, p in enumerate(parts):
        s = part == i; kind = k.get(p['kind'], '?'); f = part[F[:, 0]] == i; y = still[:, 1]; use = kind in ('skin', 'top', 'crown', 'hair', 'coil', 'ribbon', 'bead', 'gem', 'gold', 'bloom') or (kind == 'cloth' and p['name'] == 'top')
        if not use: continue
        lim = 1.11 if kind in ('bead', 'gem') else 1.0; keep |= f & (y[F] > lim).all(1); c = {'gold': GOLD, 'crown': GOLD, 'hair': HAIR * 1.3, 'coil': HAIR * 1.3, 'skin': skin, 'bead': PALE}.get(kind, fine.get(p['name'], A(p['a'], float))); C[s] = c
        if kind == 'skin': h = rest; on = s & (h[:, 2] > .035) & (np.abs(h[:, 0]) < .075) & (h[:, 1] > -.004) & (h[:, 1] < .160) & (y > 1.45); U[on] = uv(h[on]); C[on] = 1; dark = s & (y > 1.5) & (((h[:, 1] > .150) | ((h[:, 2] < .0) & (h[:, 1] > .06)))) & ~on; C[dark] = HAIR * 1.3
        if kind == 'hair': P[s] += N[s] * .0065
        if kind == 'skin':                                            # 脸丰一点（唐人的样子），法线抹匀
            R = A(d['headBone']).reshape(3, 4)[:, :3]; a = np.abs(h[:, 0]); z = smooth(.0, .04, h[:, 2]); g = np.exp(-((h[:, 1] - .040) / .030) ** 2) * smooth(.012, .034, a) * z * s; o = np.stack([np.sign(h[:, 0]) * .0085 * g, 0 * g, .0050 * g], 1); P += o @ R.T
            w = s & (h[:, 1] > -.05) & (h[:, 1] < .16) & (y > 1.45); near_eye = np.exp(-((a - .028) / .014) ** 2 - ((h[:, 1] - .104) / .008) ** 2) + np.exp(-(a / .020) ** 2 - ((h[:, 1] - .058) / .024) ** 2); G = F[w[F].all(1)]; M = facing(P, G)
            for _ in range(14): t = M[G].sum(1); M2 = np.zeros_like(M); [np.add.at(M2, G[:, i], t) for i in range(3)]; M = M2 / (np.linalg.norm(M2, axis=1, keepdims=True) + 1e-9)
            k_ = (np.clip(1 - near_eye, .25, 1) * w)[:, None]; N = np.where(w[:, None], N * (1 - k_) + M * k_, N)
    F = F[keep]
    # 脸和别处的皮肤分开贴图：跨着边的三角形把脸那边的点另抄一份，用原来的皮肤色
    on = U[:, 0] > .01; e = on[F].any(1) & ~on[F].all(1); m = np.unique(F[e]); m = m[on[m]]; to = np.arange(len(P)); to[m] = len(P) + np.arange(len(m)); F[e] = to[F[e]]; P, N, C, U = np.concatenate([P, P[m]]), np.concatenate([N, N[m]]), np.concatenate([C, np.tile(skin, (len(m), 1))]), np.concatenate([U, np.full((len(m), 2), .003)])
    bad = np.linalg.norm(N, axis=1) < .1; N[bad] = facing(P, F)[bad]; u, f = np.unique(F, return_inverse=True); return dict(P=P[u], F=f.reshape(-1, 3), N=N[u] / (np.linalg.norm(N[u], axis=1, keepdims=True) + 1e-9), C=C[u], U=U[u]), d['head']['marks'], skin
def join(a, b): return {k: np.concatenate([a[k], b[k] + (len(a['P']) if k == 'F' else 0)]) for k in 'PFNCU'}
if __name__ == '__main__':
    near, far, out = sys.argv[1:]; a, marks, skin = upper(near); b, _, _ = upper(far); m = marks['woman3']; print(m); tex = face(m, skin); lods = [join(a, bird(False)), join(b, bird(True))]; print([(len(l['P']), len(l['F'])) for l in lods]); pickle.dump({'tex': tex, 'kids': {'kala': lods}}, open(out, 'wb'))
