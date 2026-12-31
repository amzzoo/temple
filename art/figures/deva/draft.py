# 静山寺 · 天人白模的本机预览（#785）：素色，CPU 画，不开浏览器。衣是占位的形状；眉、眼、唇、发丝逐像素画，和以后着色器里的写法一样
#   python art/figures/deva/draft.py <白模数据的文件夹> <出图的开头>
import sys
import deva  # 先设好路径和线数
import numpy as np
from math import sin, cos
from PIL import Image
from preview import rast, light_map, noise
from person import normals
from rig import B, smooth
RING = np.linspace(0, 2 * np.pi, 160, endpoint=False); DIR = np.c_[np.cos(RING), np.sin(RING)]
def tri(F): return np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
def grid(P): n, m, _ = P.shape; i, j = np.mgrid[0:n - 1, 0:m]; k = (j + 1) % m; return P.reshape(-1, 3), tri(np.stack([i * m + j, i * m + k, (i + 1) * m + k, (i + 1) * m + j], -1).reshape(-1, 4))
def wide(p): return (p @ DIR.T).max(0)                              # 每个方向上最远到哪里：布绷在凸出的地方，凹处不贴
def ringed(ys, R, c): return np.stack([np.c_[c[0] + DIR[:, 0] * r, np.full(len(r), y), c[1] + DIR[:, 1] * r] for y, r in zip(ys, R)])
def blur(R, n):
    for _ in range(n): q = np.pad(R, ((1, 1), (0, 0)), 'edge'); R = R * .5 + (q[:-2] + q[2:]) * .25
    return R
def skirt(V, arm):                                                  # 裙：腰到脚背，褶越往下越开
    ys = np.linspace(1.10, .050, 80); body = V[arm < .3]; R = []
    for y in ys: r = wide(body[abs(body[:, 1] - max(y, .20)) < .02][:, [0, 2]]) + .010; R.append(r if not R else np.maximum(R[-1] * 1.0004, r))
    R = blur(np.array(R), 14); k = smooth(1.02, .15, ys)[:, None]; return grid(ringed(ys, R + k * (.007 * np.cos(RING * 17 + .6 * np.sin(RING * 3)) + .004 * np.cos(RING * 29 + 1)), (0, 0)))
def clip(P, F, f):                                                  # 只留 f > 0 的一半，边切齐。P 可以带着别的数一起切
    P = list(P); f = list(f); out = []; seen = {}
    def mid(a, b):
        k = (min(a, b), max(a, b))
        if k not in seen: t = f[a] / (f[a] - f[b]); seen[k] = len(P); P.append(P[a] + (P[b] - P[a]) * t); f.append(0.)
        return seen[k]
    for q in F:
        s = [f[i] > 0 for i in q]
        if all(s): out.append(list(q)); continue
        if not any(s): continue
        r = []
        for i in range(3):
            if s[i]: r.append(q[i])
            if s[i] != s[(i + 1) % 3]: r.append(mid(q[i], q[(i + 1) % 3]))
        out += [[r[0], r[i], r[i + 1]] for i in range(1, len(r) - 1)]
    return np.array(P), np.array(out)
def tunic(o):                                                       # 上衣连袖：颈根到腰、到肘上，肩和胸都盖住，松的
    V, F, arm, W = o['V'], o['F'], o['arm'], o['V0']; P = deva.monk.even(V, F, np.ones(len(V)), 14); P = P + normals(P, F) * (.012 - .005 * smooth(.3, .8, arm))[:, None]; q = V[(arm < .12) & (V[:, 1] > 1.0) & (V[:, 1] < 1.40)]; ys = np.linspace(1.04, 1.40, 40); R = []
    for y in ys[::-1]: r = wide(q[abs(q[:, 1] - y) < .012][:, [0, 2]] + [0, .02]) + .007; R.append(r if not R or y < 1.17 else np.maximum(r, R[-1] - (.0016 if y < 1.31 else 1)))
    R = blur(np.array(R[::-1]), 10); y = np.clip((P[:, 1] - ys[0]) / (ys[-1] - ys[0]), 0, 1) * 39; X = P[:, [0, 2]] + [0, .02]; r = np.linalg.norm(X, axis=1) + 1e-9; t = (np.arctan2(X[:, 1], X[:, 0]) / (2 * np.pi) % 1) * 160; i, j = np.minimum(y.astype(int), 38), t.astype(int) % 160; fy, ft = y - i, t - t.astype(int); k = (j + 1) % 160
    H = (R[i, j] * (1 - ft) + R[i, k] * ft) * (1 - fy) + (R[i + 1, j] * (1 - ft) + R[i + 1, k] * ft) * fy; w = smooth(1.39, 1.30, P[:, 1]) * smooth(.45, .1, arm); g = 1 + w * (np.maximum(H / r, 1) - 1); P[:, 0] *= g; P[:, 2] = (P[:, 2] + .02) * g - .02
    A, E = o['J'][B['armL']], o['J'][B['foreL']]; u = E - A; L = np.linalg.norm(u); u /= L; f = np.full(len(V), 1.)
    for m in (1, -1): D = V * [m, 1, 1] - A; z = D @ u; on = (arm > .5) & (V[:, 0] * m > 0); f = np.where(on, L * .86 - z, f); d = D - z[:, None] * u; P += on[:, None] * d * [m, 1, 1] * (.05 * smooth(.04, L * .86, z))[:, None]
    P = deva.monk.even(P, F, np.ones(len(P)), 6); front = smooth(-.03, .02, W[:, 2]); neck = (np.hypot(W[:, 0] / .086, (W[:, 1] - 1.468) / (.040 + .034 * front)) - 1) * .06
    f = np.minimum(f, np.where(W[:, 1] > 1.34, neck, 1)); f = np.minimum(f, np.where(arm < .5, V[:, 1] - 1.09, 1)); f = np.where((W[:, 1] > 1.49) | (o['hand'] > .3), -1, f); o['worn'] = f; return clip(P, tri(F), f)
LINE = [(-.12, .010), (-.050, .016), (-.022, .034), (-.006, .062), (-.002, .098), (.008, .118), (.026, .121), (.034, .110), (.037, .086), (.043, .086), (.050, .110), (.060, .134), (.074, .152), (.088, .168), (.135, .176)]   # 发际（侧面看的 z、y）：后颈、耳后、耳上、鬓角、太阳穴、额
for _ in range(3): LINE = [LINE[0]] + [tuple(np.array(a) * (1 - t) + np.array(b) * t) for a, b in zip(LINE[:-1], LINE[1:]) for t in (.25, .75)] + [LINE[-1]]   # 折角磨圆
def inside(H):                                                      # 离发际多远，发里是正的
    q = H[:, [2, 1]] - np.c_[np.zeros(len(H)), .004 * smooth(.004, .030, abs(H[:, 0])) * (H[:, 2] > .05)]; L = np.array(LINE); d = np.full(len(q), 9.)
    for a, b in zip(L[:-1], L[1:]): u = b - a; t = np.clip((q - a) @ u / (u @ u), 0, 1); d = np.minimum(d, np.linalg.norm(q - a - t[:, None] * u, axis=1))
    return np.where(q[:, 1] > np.interp(q[:, 0], L[:, 0], L[:, 1]), d, -d)
KNOT = {'man': ((0, .254, -.004), .028, .036), 'woman': ((0, .240, -.032), .034, .030)}   # 髻都在顶上（白模时的占位；正式的在 adorn.py）；中心、半径、半高
def comb(H, who):                                                   # 发丝：从发际往髻收
    c = np.array(KNOT[who][0]); D = H - c; return np.arctan2(D[:, 0], D[:, 2])
def landmarks(o):                                                   # 眼缝上下边、嘴缝、眼珠中心：从正面量出来
    H, F = o['H'], tri(o['F']); k = .00015; W, h = 420, 340; p = np.stack([H[:, 0] / k, (.128 - H[:, 1]) / k, H[:, 2]], 1); T = F[(H[F][:, :, 1] > .06).all(1) & (H[F][:, :, 1] < .15).all(1) & (H[F][:, :, 2] > .03).all(1) & (H[F][:, :, 0] > -.002).all(1)]; zb = np.full((h, W), -9.); ob = -np.ones((h, W), int); rast(p, T, zb, ob, np.zeros((h, W, 3))); E = (ob >= 0) & (o['eye'][T[ob]].min(2) > .5); cols = np.where(E.sum(0) > 2)[0]; ys = .128 - (np.arange(h) + .5) * k; up = np.array([ys[E[:, c]].max() for c in cols]); dn = np.array([ys[E[:, c]].min() for c in cols]); xs = (cols + .5) * k
    e = H[(o['eye'] > .5) & (H[:, 0] > 0)]; ball = (e.min(0) + e.max(0)) / 2; m = H[(abs(H[:, 0]) < .002) & (H[:, 2] > .05) & (o['eye'] < .5)]; yy = np.arange(.012, .060, .0004); pz = np.array([m[abs(m[:, 1] - y) < .0009][:, 2].max(initial=0) for y in yy]); good = [i for i in range(6, len(yy) - 6) if .022 < yy[i] < .050 and pz[i] > 0 and pz[i] <= pz[i - 6:i + 7].min() + 1e-9]
    lip = yy[min(good, key=lambda i: abs(yy[i] - .037))] if good else .037; print('眼', np.round(xs[[0, -1]], 4), '珠', np.round(ball, 4), '缝高', np.round((up - dn).max(), 4), '嘴缝', round(lip, 4)); p = np.stack([H[:, 0] / k, (.060 - H[:, 1]) / k, H[:, 2]], 1); T = F[(H[F][:, :, 1] > .008).all(1) & (H[F][:, :, 1] < .07).all(1) & (H[F][:, :, 2] > .02).all(1) & (H[F][:, :, 0] > -.002).all(1) & (H[F][:, :, 0] < .05).all(1)]; zb = np.full((300, 220), -9.); rast(p, T, zb, -np.ones((300, 220), int), np.zeros((300, 220, 3))); row = .060 - (np.arange(300) + .5) * k; got = []
    for c in range(2, 200, 4):                                      # 每一列找唇缝：比上下 3 毫米都深的地方；找不到了就是嘴角
        z = zb[:, c]; hole = np.minimum(z[40:260], 9) - np.minimum(z[20:240], z[60:280]); hole[abs(row[40:260] - (got[-1][1] if got else lip)) > (.0022 if got else .004)] = 9; i = hole.argmin()
        if hole[i] > -.0003: break
        got.append(((c + .5) * k, row[40 + i]))
    got = np.array(got); bend = np.polyfit(np.r_[-got[:, 0], got[:, 0]], np.r_[got[:, 1], got[:, 1]], 2); wide_ = got[-1, 0]; print('嘴缝', np.round(got[::3], 4).tolist()); return dict(m=wide_, bend=bend, xs=xs, up=up, dn=dn, ball=ball, lip=lip)
def paint(H, n, eye, col, L, who, px):                              # 皮肤上的眉、眼线、唇、发际
    x, y, z = H.T; a = abs(x); s = a - L['ball'][0]; fr = z > .045; up = np.interp(a, L['xs'], L['up']); dn = np.interp(a, L['xs'], L['dn']); x0, x1 = L['xs'][0], L['xs'][-1]; w = 'woman' == who; soft = px * .7
    line = lambda d, h: smooth(h + soft, np.maximum(h - soft, 0), abs(d))
    t = np.clip((a - (x0 - .001)) / (x1 + .010 - x0), 0, 1); by = L['ball'][1] + (.0182 if w else .0168) + (.0062 if w else .0050) * np.sin(np.pi * (.17 + .68 * t)) * 1.25 + .0008 * t - .0040; th = (.0015 if w else .0030) * (1 - .75 * t ** 1.6) * smooth(-.02, .20, t); brow_in = smooth(.0, .07, t); brow = line(y - by, th) * (a > x0 - .003) * smooth(x1 + .011, x1 + .007, a) * fr; col = col * (1 - .74 * (brow * brow_in)[:, None])
    tw = np.clip((a - x0) / (x1 - x0), 0, 1.15); lash = line(y - up - .0003 + .0006 * np.maximum(0, tw - .9) * 6, .0006 + .0008 * smooth(0, .6, tw)) * smooth(x0 - .0004, x0 + .0016, a) * smooth(x1 + .0026, x1 + .0010, a) * fr; low = line(y - dn + .0002, .0004) * smooth(x0 + .003, x0 + .008, a) * (a < x1) * fr; fold = line(y - up - .0034 - .0008 * np.sin(np.pi * np.clip(tw, 0, 1)), .0004) * smooth(x0 + .001, x0 + .005, a) * smooth(x1 + .001, x1 - .003, a) * fr
    r = np.hypot(s, y - (L['ball'][1] - .0012)); ball = np.where((r < .0060)[:, None], np.where((r < .0025)[:, None], .03, np.array([.115, .066, .040])), np.array([.70, .68, .64]) * (1 - .35 * smooth(.003, .0, up - y))[:, None]); ball = np.where((np.hypot(x - np.sign(x) * L['ball'][0] + .0016, y - L['ball'][1] - .0004) < .0008)[:, None], 1.1, ball); col = np.where(eye[:, None] > .5, ball, col); col = col * (1 - .90 * lash - .30 * low - .34 * fold)[:, None]
    m = L['m'] + .0006; q = np.minimum(a / m, 1); c = np.polyval(L['bend'], np.minimum(a, m)); top = c + (.0062 if w else .0052) * (1 - q ** 1.7) - .0010 * np.exp(-(a / .003) ** 2); bot = c - (.0074 if w else .0066) * (1 - q ** 2.0); lip = smooth(-.0003, .0004, top - y) * smooth(-.0004, .0005, y - bot) * (a < m) * (z > .05); col = col * (1 - lip[:, None] * np.array([.16, .52, .44])); seam = line(y - c, .0007) * (a < m) * (z > .05); col = col * (1 - .62 * seam)[:, None]
    if who == 'lord': col = bearded(a, y, z, c, m, L, col, px)
    blush = np.exp(-((a - .040) / .016) ** 2 - ((y - .072) / .015) ** 2) * fr * .10; col = col * (1 - blush[:, None] * np.array([0, .5, .5])); return col
def bearded(a, y, z, c, m, L, col, px):                             # 「髭鬚短細」（法苑珠林2）：唇上两撇细的，颏下短短一点。和 deva.js 的 skin 同一条
    e = np.clip(a / (m + .007), 0, 1); mid = c + .0084 - .0046 * e ** 1.6; th = .0021 * smooth(.0, .20, e) * (1 - .85 * e ** 2.4); q = smooth(th + .0006 + px * .7, np.maximum(th - .0005 - px * .7, 0), abs(y - mid)) * (a < m + .007); t = np.hypot(a / (.0050 + .25 * np.maximum(0, L['lip'] - .0145 - y)), (y - (L['lip'] - .0205)) / .0080); tuft = smooth(1.15, .35, t) * (.72 + .28 * np.sin(a * 5200 + y * 900)); return col * (1 - (L.get('beard', 1.) * np.maximum(q * .80, tuft * .62) * (z > .045))[:, None] * np.array([.94, .92, .88]))
def hairy(H, n, col, who, px, shell):                               # 发：皮肤上从发际外一点点开始长出来；壳上刻浅沟
    f = inside(H); a = comb(H, who); k = noise(np.c_[a * 90, H[:, 1] * 40, 0 * a]); amt = np.ones(len(H)) if shell else smooth(-.0060, .0035, f + .0045 * smooth(.125, .145, H[:, 1]) * (k - .5)) * (H[:, 1] > -.02); g = .5 * np.sin(a * 130 + 3 * noise(H * 30)) + .5 * np.sin(a * 61 + 2); fade = np.clip(1.6 - px / .0012, .25, 1); c = np.array([.052, .054, .066]) * (1 + .34 * g * fade)[:, None]; n = n.copy(); n[:, 0] += .16 * np.cos(a * 61 + 2) * fade * amt; n /= np.linalg.norm(n, axis=1, keepdims=True); return n, col * (1 - amt[:, None]) + c * amt[:, None], amt
def smoothN(P, T):
    n = np.zeros_like(P); f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); [np.add.at(n, T[:, k], f) for k in range(3)]; return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
def out_of(o, who, h): s = deva.SHAPE[who]; return (h * s['head']) + [0, deva.CHIN + s['lift'], -s['back']]   # 头的坐标 → 身上的位置
def figure(o, who):
    shirt = tunic(o); V, F, H = o['V'], tri(o['F']), o['H']; y = V[:, 1]; X = []; a, g = o['arm'], o['worn']; cut = np.where(a > .5, 1.22 - y, np.where(y > .5, y - 1.36, .12 - y)); cut = np.minimum(cut, np.where(y > .5, .036 - g, 1)); cut = np.where((y > 1.22) & (a <= .5) & (y > .5), .036 - g, cut)
    Z, T = clip(np.c_[V - o['N'] * (.007 * smooth(0, .012, g) * (y > .5))[:, None], o['N'], H, o['eye']], F, cut); X.append((Z[:, :3], T, (.60, .49, .41), 1, Z[:, 6:9], Z[:, 9], Z[:, 3:6]))
    add = lambda P, T, c, kind=0, h=None: X.append((P, T, c, kind, np.zeros((len(P), 3)) if h is None else h, np.zeros(len(P)), smoothN(P, T)))
    add(*skirt(V, a), (.47, .51, .55)); add(*shirt, (.60, .59, .55)); r = wide(V[(a < .3) & (abs(y - 1.09) < .03)][:, [0, 2]]) + .014; band = np.linspace(0, 1, 9); add(*grid(ringed(1.120 - .055 * band, [r + .004 * np.sin(np.pi * t) for t in band], (0, 0))), (.58, .49, .30))
    f = np.where((H[:, 1] < -.02) | (a > .3) | (abs(H[:, 0]) > .0745) & (H[:, 1] < .122) & (H[:, 2] > -.015), -1, inside(H)); D = V + o['N'] * (.0003 + .0052 * smooth(0, .035, f) * smooth(.02, .08, H[:, 1]) * np.maximum(smooth(.118, .150, H[:, 1]), smooth(-.012, -.040, H[:, 2])))[:, None]; Z, T = clip(np.c_[D, H], F, f); add(Z[:, :3], T, (0, 0, 0), 2, Z[:, 3:])
    c, rr, hh = KNOT[who]; t = np.linspace(.02, np.pi - .02, 30); R = rr * np.sin(t)[:, None] ** .8 * (1 + .03 * np.cos(RING * 5 + t[:, None] * 4)); P, T = grid(ringed(hh * np.cos(t), R, (0, 0))); tilt = 0; Rm = np.array([[1, 0, 0], [0, cos(tilt), -sin(tilt)], [0, sin(tilt), cos(tilt)]]); P = P @ Rm.T + c; add(out_of(o, who, P), T, (0, 0, 0), 2, P)
    if who == 'man': t = RING; b = np.linspace(0, 2 * np.pi, 20, endpoint=False); q = np.stack([np.c_[(.021 + .0045 * np.cos(b)) * np.cos(k), c[1] - hh * .80 + .0055 * np.sin(b), c[2] + (.021 + .0045 * np.cos(b)) * np.sin(k)] for k in np.r_[t, t[:1]]]); P, T = grid(q); add(out_of(o, who, P), T, (.60, .50, .28))
    n = 0; g = {k: [] for k in 'PNCKHEF'}
    for P, T, c, kind, h, e, N in X: [g[k].append(v) for k, v in zip('PNCKHEF', (P, N, np.tile(c, (len(P), 1)).astype(float), np.full(len(P), kind), h, e, T + n))]; n += len(P)
    g = {k: np.concatenate(v) for k, v in g.items()}; g['L'] = landmarks(o); g['who'] = who; return g
def draw(g, yaw, pitch, cx, cy, half, W, H, k=2):
    W *= k; H *= k; R = np.array([[cos(yaw), 0, -sin(yaw)], [-sin(yaw) * sin(pitch), cos(pitch), -cos(yaw) * sin(pitch)], [sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)]]); s = H / 2 / half; P, F = g['P'], g['F']; q = (P - [cx, cy, 0]) @ R.T; p = np.stack([W / 2 + q[:, 0] * s, H / 2 - q[:, 1] * s, q[:, 2]], 1)
    zb = np.full((H, W), -1e9); ob = -np.ones((H, W), int); bar = np.zeros((H, W, 3)); rast(p, F, zb, ob, bar); L = R.T @ np.array([-.22, .50, .84]); L /= np.linalg.norm(L); sh = light_map(P, F, L); img = np.ones((H, W, 3)) * np.array([.60, .63, .65]); m = ob >= 0; f = F[ob[m]]; w = bar[m][:, :, None]; X, n, c, h = ((g[a][f] * w).sum(1) for a in 'PNCH'); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; n = np.where((n @ R[2] < 0)[:, None], -n, n); K = g['K'][f[:, 0]]; e = (g['E'][f] * bar[m]).sum(1); px = 1 / s; gl = np.zeros(len(X))
    i = (K == 1) & (h[:, 1] > -.03); c[i] = paint(h[i], n[i], e[i], c[i], g['L'], g['who'], px); n[i], c[i], gl[i] = hairy(h[i], n[i], c[i], g['who'], px, False); i = K == 2; n[i], c[i], gl[i] = hairy(h[i], n[i], c[i], g['who'], px, True)
    v = sh(X + n * .004)[:, None]; d = np.clip((n @ L + .25) / 1.25, 0, 1)[:, None] * (.15 + .85 * v); hv = L + R[2]; hv /= np.linalg.norm(hv); sp = np.clip(n @ hv, 0, 1) ** 26 * gl * .16; img[m] = c * (d * 1.45 * np.array([1, .97, .92]) + (.46 + .20 * n[:, 1:2]) * np.array([.94, .98, 1.04])) + sp[:, None] * v
    x = img * .8; img = np.clip((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0, 1) ** (1 / 2.2); return Image.fromarray((img * 255).astype(np.uint8)).resize((W // k, H // k), Image.LANCZOS)
def main(folder, out):
    who = deva.build(folder, .10); G = {k: figure(o, k) for k, o in who.items()}; put = lambda ims, f: (lambda S: ([S.paste(im, (sum(j.width for j in ims[:i]), 0)) for i, im in enumerate(ims)], S.save(f, quality=92), print(f, flush=True)))(Image.new('RGB', (sum(i.width for i in ims), ims[0].height)))
    put([draw(g, a, 0, 0, .90, .95, 400, 900) for a in (0, np.pi / 2) for g in G.values()], out + 'full.jpg')
    for k, g in G.items(): put([draw(g, a, .02, 0, 1.635, .175, 600, 640) for a in (0, .70, np.pi / 2)], out + f'face-{k}.jpg')
if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8'); main(*sys.argv[1:3])
