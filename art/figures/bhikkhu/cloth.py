# 静山寺 · 僧衣的布料模拟（#785）：一格一格的布点，距离不变（XPBD，小步），碰到身体和里面的衣就推出来，自己和自己也不穿过；垂到不动为止。
import numpy as np
from math import sqrt, floor
from numba import njit, prange
from scipy.spatial import cKDTree
STEP = .006
def solid(V, N, lo=(-.48, .10, -.42), hi=(.48, 1.56, .46)):      # 表面的点和法线 → 有正负的距离格（6 毫米）
    lo = np.array(lo); n = np.ceil((np.array(hi) - lo) / STEP).astype(int); T = cKDTree(V); out = np.empty(tuple(n), np.float32); yz = np.stack(np.meshgrid(np.arange(n[1]), np.arange(n[2]), indexing='ij'), -1).reshape(-1, 2)
    for i in range(n[0]):
        P = lo + STEP * np.c_[np.full(len(yz), i), yz]; d, k = T.query(P, k=3, distance_upper_bound=.09, workers=4); k0 = np.minimum(k[:, 0], len(V) - 1); s = ((P - V[k0]) * N[k0]).sum(1)
        out[i] = np.where(np.isfinite(d[:, 0]), np.where(s < 0, -d[:, 0], d[:, 0]), .09).reshape(n[1], n[2])
    return out, lo
@njit(fastmath=True)
def samp(D, o, x, y, z):
    x = (x - o[0]) / STEP; y = (y - o[1]) / STEP; z = (z - o[2]) / STEP; i = int(floor(x)); j = int(floor(y)); k = int(floor(z))
    if i < 0 or j < 0 or k < 0 or i >= D.shape[0] - 1 or j >= D.shape[1] - 1 or k >= D.shape[2] - 1: return .09
    x -= i; y -= j; z -= k; a = 0.
    for q in range(8):
        u = q & 1; v = q >> 1 & 1; w = q >> 2; a += D[i + u, j + v, k + w] * (x if u else 1 - x) * (y if v else 1 - y) * (z if w else 1 - z)
    return a
def links(n, m, closed):                                       # (两点, 软硬)：0 经纬，1 斜，2 隔一点（抗弯）
    out = []
    for di, dj, k in ((1, 0, 0), (0, 1, 0), (1, 1, 1), (1, -1, 1), (2, 0, 2), (0, 2, 2), (4, 0, 3), (0, 4, 3)):
        i, j = np.meshgrid(np.arange(n), np.arange(m), indexing='ij'); a = i + di; b = j + dj; ok = (b >= 0) & (b < m) & ((a < n) | closed); a %= n; out.append(np.stack([(i * m + j)[ok], (a * m + b)[ok], np.full(ok.sum(), k)], 1))
    return np.concatenate(out)
@njit(fastmath=True)
def hashed(P, cell, size, head, nxt):
    head[:] = -1
    for i in range(len(P)):
        h = (int(floor(P[i, 0] / cell)) * 73856093 ^ int(floor(P[i, 1] / cell)) * 19349663 ^ int(floor(P[i, 2] / cell)) * 83492791) & (size - 1); nxt[i] = head[h]; head[h] = i
@njit(fastmath=True)
def pairs(P, cell, head, nxt, size, m, n, closed, out):
    c = 0
    for i in range(len(P)):
        a = int(floor(P[i, 0] / cell)); b = int(floor(P[i, 1] / cell)); e = int(floor(P[i, 2] / cell))
        for x in range(-1, 2):
            for y in range(-1, 2):
                for z in range(-1, 2):
                    k = head[((a + x) * 73856093 ^ (b + y) * 19349663 ^ (e + z) * 83492791) & (size - 1)]
                    while k >= 0:
                        if k < i:
                            di = abs(i // m - k // m); dj = abs(i % m - k % m)
                            if closed: di = min(di, n - di)
                            if di + dj > 3 and (P[i, 0] - P[k, 0]) ** 2 + (P[i, 1] - P[k, 1]) ** 2 + (P[i, 2] - P[k, 2]) ** 2 < cell * cell and c < len(out): out[c, 0] = i; out[c, 1] = k; c += 1
                        k = nxt[k]
    return c
@njit(fastmath=True)
def run(P, w, L, R, comp, D, o, gap, thick, steps, dt, damp, fric, n, m, closed, V, iters):
    N = len(P); size = 1 << 16; head = np.empty(size, np.int64); nxt = np.empty(N, np.int64); out = np.empty((N * 24, 2), np.int64); c = 0; Q = P.copy()
    for s in range(steps):
        for i in range(N):
            if w[i] == 0: continue
            V[i, 1] -= 9.8 * dt
            for a in range(3): V[i, a] *= damp; Q[i, a] = P[i, a]; P[i, a] += V[i, a] * dt
        if s % 6 == 0: hashed(P, thick * 1.7, size, head, nxt); c = pairs(P, thick * 1.7, head, nxt, size, m, n, closed, out)
        for tt in range(len(L) * iters):
            r = tt // len(L) & 1; t = tt % len(L); t = len(L) - 1 - t if r else t; i = L[t, 0]; j = L[t, 1]; k = L[t, 2]; ws = w[i] + w[j]
            if ws == 0: continue
            dx = P[i, 0] - P[j, 0]; dy = P[i, 1] - P[j, 1]; dz = P[i, 2] - P[j, 2]; d = sqrt(dx * dx + dy * dy + dz * dz) + 1e-9; g = (d - R[t]) / (ws + comp[k] / (dt * dt)) / d
            P[i, 0] -= dx * g * w[i]; P[i, 1] -= dy * g * w[i]; P[i, 2] -= dz * g * w[i]; P[j, 0] += dx * g * w[j]; P[j, 1] += dy * g * w[j]; P[j, 2] += dz * g * w[j]
        for t in range(c):
            i = out[t, 0]; j = out[t, 1]; ws = w[i] + w[j]
            if ws == 0: continue
            dx = P[i, 0] - P[j, 0]; dy = P[i, 1] - P[j, 1]; dz = P[i, 2] - P[j, 2]; d = sqrt(dx * dx + dy * dy + dz * dz) + 1e-9
            if d < thick:
                g = .5 * (d - thick) / ws / d; P[i, 0] -= dx * g * w[i]; P[i, 1] -= dy * g * w[i]; P[i, 2] -= dz * g * w[i]; P[j, 0] += dx * g * w[j]; P[j, 1] += dy * g * w[j]; P[j, 2] += dz * g * w[j]
        e = .004
        for i in range(N):
            if w[i] == 0: continue
            d = samp(D, o, P[i, 0], P[i, 1], P[i, 2])
            if d < gap:
                gx = samp(D, o, P[i, 0] + e, P[i, 1], P[i, 2]) - samp(D, o, P[i, 0] - e, P[i, 1], P[i, 2]); gy = samp(D, o, P[i, 0], P[i, 1] + e, P[i, 2]) - samp(D, o, P[i, 0], P[i, 1] - e, P[i, 2]); gz = samp(D, o, P[i, 0], P[i, 1], P[i, 2] + e) - samp(D, o, P[i, 0], P[i, 1], P[i, 2] - e)
                l = sqrt(gx * gx + gy * gy + gz * gz) + 1e-9; q = min(gap - d, .003) / l; P[i, 0] += gx * q; P[i, 1] += gy * q; P[i, 2] += gz * q
                mx = P[i, 0] - Q[i, 0]; my = P[i, 1] - Q[i, 1]; mz = P[i, 2] - Q[i, 2]; k = (mx * gx + my * gy + mz * gz) / (l * l); mx -= k * gx; my -= k * gy; mz -= k * gz
                f = min(1., fric * (gap - d) / (sqrt(mx * mx + my * my + mz * mz) + 1e-9)); P[i, 0] -= mx * f; P[i, 1] -= my * f; P[i, 2] -= mz * f
        for i in range(N):
            v = 0.
            for a in range(3): V[i, a] = (P[i, a] - Q[i, a]) / dt; v += V[i, a] ** 2
            if v > 4.: 
                v = 2. / sqrt(v)
                for a in range(3): V[i, a] *= v
import sys
if hasattr(sys.stdout, "reconfigure"): sys.stdout.reconfigure(encoding="utf8")
def drape(S, pin, D, o, closed=False, steps=1600, dt=.0014, iters=6, damp=.994, gap=.005, thick=.0075, fric=.8, soft=(0., 2e-5, 2e-4, 6e-4), rest=1., log=True):
    """S [列, 行, 3]；pin 1 = 钉住；soft：经纬、斜、弯（小）、弯（大）的柔度。rest：每段的长度乘多少（可以每点不一样）"""
    n, m, _ = S.shape; P = S.reshape(-1, 3).copy(); L = links(n, m, closed); R = np.linalg.norm(P[L[:, 0]] - P[L[:, 1]], axis=1)
    # 抗弯的两点想要拉直：长度 = 中间那几段加起来
    k = L[:, 2]; one = {}
    for t in (2, 3):
        q = k == t; R[q] = np.linalg.norm(P[L[q, 0]] - P[L[q, 1]], axis=1) * .35 + .65 * straight(P, L[q], n, m, closed)
    if np.ndim(rest): R *= .5 * (rest.reshape(-1)[L[:, 0]] + rest.reshape(-1)[L[:, 1]])
    w = np.where(pin.reshape(-1) >= 1, 0., 1.); V = np.zeros_like(P); area = 1.
    for q in range(8):
        run(P, w, L, R, np.array(soft), D, o, gap, thick, steps // 8, dt, damp, fric, n, m, closed, V, iters)
        if log: print('布', q, '最快', round(float(np.abs(V).max()), 3), '均', round(float(np.linalg.norm(V, axis=1).mean()), 4), flush=True)
    return P.reshape(n, m, 3)
def straight(P, L, n, m, closed):
    a, b = L[:, 0], L[:, 1]; ia, ja, ib, jb = a // m, a % m, b // m, b % m; di = (ib - ia) % n if closed else ib - ia; dj = jb - ja; c = np.maximum(np.abs(di), np.abs(dj)); out = np.zeros(len(L)); q = P[a]
    for s in range(1, 5):
        on = s <= c; p = P[((ia + np.sign(di) * s) % n) * m + np.clip(ja + np.sign(dj) * s, 0, m - 1)]; out += np.where(on, np.linalg.norm(p - q, axis=1), 0); q = p
    return out
