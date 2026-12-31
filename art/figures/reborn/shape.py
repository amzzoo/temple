# 距离场：圆球、骨节、融在一起；再取表面成网（surface nets）。单位米
import numpy as np
A = np.asarray
def ball(p, c, r): r = A(r, float) * np.ones(3); return (np.linalg.norm((p - A(c)) / r, axis=-1) - 1) * r.min()
def bone(p, a, b, ra, rb=None):                                       # 两头粗细可不同
    a, b = A(a, float), A(b, float); d = b - a; t = np.clip(((p - a) @ d) / (d @ d), 0, 1); return np.linalg.norm(p - a - t[..., None] * d, axis=-1) - (ra + ((ra if rb is None else rb) - ra) * t)
def melt(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def cut(a, b, k=.004): return -melt(-a, b, k)                         # a 去掉 b
def net(f, lo, hi, h):                                                # 取 f=0 的面：四边形拆三角，朝外
    lo, hi = A(lo, float), A(hi, float); n = np.ceil((hi - lo) / h).astype(int) + 1; ax = [lo[i] + h * np.arange(n[i]) for i in range(3)]; G = np.stack(np.meshgrid(*ax, indexing='ij'), -1); D = np.concatenate([f(g) for g in np.array_split(G, max(1, G.size // 3000000))]); s = D < 0
    m = n - 1; tot = np.zeros((*m, 3)); cnt = np.zeros(m); C = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]; at = lambda M, c: M[c[0]:c[0] + m[0], c[1]:c[1] + m[1], c[2]:c[2] + m[2]]
    for a in C:
        for x in range(3):
            if a[x]: continue
            b = tuple(1 if i == x else a[i] for i in range(3)); u, v = at(D, a), at(D, b); on = (u < 0) != (v < 0); t = np.where(on, u / np.where(on, u - v, 1), 0); e = np.zeros((*m, 3)); e[...] = a; e[..., x] += t; tot += e * on[..., None]; cnt += on
    live = cnt > 0; ids = np.full(m, -1); ids[live] = np.arange(live.sum()); V = lo + h * (np.argwhere(live) + tot[live] / cnt[live][:, None]); F = []
    for x in range(3):
        y, z = (x + 1) % 3, (x + 2) % 3; sl = [slice(1, -1)] * 3; sl[x] = slice(0, -1); so = [slice(1, -1)] * 3; so[x] = slice(1, None); g = np.argwhere(s[tuple(sl)] != s[tuple(so)]) + 1; g[:, x] -= 1; ey, ez = np.eye(3, dtype=int)[y], np.eye(3, dtype=int)[z]
        q = np.stack([ids[tuple((g - o).T)] for o in (0 * ey, ey, ey + ez, ez)], 1); inner = s[tuple(g.T)]; q[~inner] = q[~inner][:, ::-1]; F.append(q)
    F = np.concatenate(F); return V, np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
def slope(f, P, e=8e-4): g = np.stack([f(P + d) - f(P - d) for d in np.eye(3) * e], -1); return g / (np.linalg.norm(g, axis=-1, keepdims=True) + 1e-12)
def spline(pts, n):                                                   # 过每一点的圆滑线
    P = A(pts, float); P = np.concatenate([2 * P[:1] - P[1:2], P, 2 * P[-1:] - P[-2:-1]]); t = np.linspace(0, len(pts) - 1 - 1e-9, n); i = t.astype(int); u = (t - i)[:, None]; a, b, c, d = P[i], P[i + 1], P[i + 2], P[i + 3]; return .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3)
def strip(n, k): q = np.arange(n * k).reshape(n, k); a, b, c, d = q[:-1, :-1].ravel(), q[:-1, 1:].ravel(), q[1:, 1:].ravel(), q[1:, :-1].ravel(); return np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])
def facing(P, F): n = np.zeros_like(P); f = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); [np.add.at(n, F[:, i], f) for i in range(3)]; return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
