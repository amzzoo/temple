"""吉祥天的脸和璎珞，只改贴图和面的朝向（statue.py 转 kisshoten 时会叫 fix）：
脸的正面另外放一块细一点的贴图（原来一点有一毫米宽，画不出细眉），眉放平放柔、眼尾少翘一点、去掉眉间那条黑线、嘴角略提、唇色淡一点；
烘焙漏掉的黑三角照旁边的颜色补上；朝里的三角翻过来（turned.json，turned.py 找出来的）。
坐标：千分之一，h 左右（像的左手边是正）、y 上、z 前。脸的正中在 h = -10。"""
import json, os
import numpy as np
from PIL import Image
from scipy import ndimage

WHITE, IRIS, PUPIL = np.array([244, 238, 228.]), np.array([84, 56, 42.]), np.array([22, 18, 20.]); LID, BROW = np.array([48, 38, 40.]), np.array([66, 54, 56.]); LIP, LINE = np.array([204, 104, 94.]), np.array([142, 62, 60.])
C, Y, R = -10., 940., 768; WIDE = dict(near=112., mid=118., far=150.)      # 脸那块贴图：以 (C, Y) 为中心、WIDE 见方，先画成 R 点再缩小；远档三角大，框也大
soft = lambda q, w=.5: np.clip(.5 + q / w, 0, 1)

def cover(p):                                                        # 三角盖到的格点和重心坐标
    lo = np.floor(p.min(0) - 1).astype(int); hi = np.ceil(p.max(0) + 1).astype(int); x, y = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1)); q = np.stack([x.ravel(), y.ravel()], 1)
    a, b, d = p[1] - p[0], p[2] - p[0], q - p[0]; k = a[0] * b[1] - a[1] * b[0]
    if abs(k) < 1e-6: return q, np.full((len(q), 3), 1 / 3), np.ones(len(q), bool)
    u = (d[:, 0] * b[1] - d[:, 1] * b[0]) / k; v = (a[0] * d[:, 1] - a[1] * d[:, 0]) / k; w = np.stack([1 - u - v, u, v], 1); return q, w, w.min(1)

def sample(im, uv):                                                  # 双线性
    A = np.asarray(im).astype(float); r = A.shape[0]; return np.stack([ndimage.map_coordinates(A[..., k], [uv[:, 1] * r - .5, uv[:, 0] * r - .5], order=1, mode='nearest') for k in range(3)], 1)

def paint(col, h, y):
    a = abs(h)
    def put(m, q): m = np.clip(m, 0, 1)[:, None]; col[:] = col * (1 - m) + q * m
    lum = col.mean(1); clean = (lum > 165) & (a < 44) & (y > 892) & (y < 986) & ~((a < 15) & (abs(y - 913) < 10)) & ~((a < 41) & (y > 943) & (y < 980)); X = lambda h, y: np.stack([np.ones_like(h), h / 40, (y - 940) / 50, (h / 40) ** 2, ((y - 940) / 50) ** 2, h * (y - 940) / 2000], 1)
    dark = ndimage.label((lum < 150).reshape(R, R))[0]; rim = np.unique(np.concatenate([dark[0], dark[-1], dark[:, 0], dark[:, -1]])); hair = np.isin(dark, rim[rim > 0]); skinny = 1 - np.clip(ndimage.gaussian_filter(ndimage.binary_dilation(hair, iterations=5).astype(float), 3), 0, 1).ravel()     # 头发：连到边上的深色
    skin = np.clip(X(h, y) @ np.linalg.lstsq(X(h[clean], y[clean]), col[clean], rcond=None)[0], 0, 250)
    eyes = soft(y - 944.5, 4.) * soft(982 - y, 3.) * soft(46 - a, 3.); between = soft(10 - a, 2.) * soft(y - 941, 4.) * soft(982 - y, 3.); mouth = soft(17 - a, 3.) * soft(9.5 - abs(y - 913.5), 3.); put(np.maximum(np.maximum(eyes, between), mouth) * skinny, skin)
    # 眼：半垂，上眼线几乎平，眼尾只略提
    u = np.clip((a - 9.5) / 26, 0, 1); on = (a > 9.5) & (a < 35.5); arc = np.clip(np.sin(np.pi * u ** .9), 0, 1) ** .7; lid = 951.2 + 1.5 * arc + 2.6 * u ** 2.4; low = lid - 3.6 * arc; hole = soft(np.minimum(lid - y, y - low)) * on
    put(hole, WHITE); d = np.hypot(a - 22, y - 950.6); put(hole * soft(3.1 - d), IRIS * .7); put(hole * soft(2.6 - d), IRIS); put(hole * soft(1.4 - d), PUPIL); put(hole * np.clip((y - lid + 1.6) / 1.6, 0, 1) * .4, LID)
    put(soft(.62 * (.35 + .65 * arc) - abs(y - lid), .6) * on, LID); put(soft(.25 - abs(y - low), .6) * on * .45, LINE); put(soft(.3 - abs(y - lid - 2.9 * arc ** .6), .9) * on * arc * .3, LINE)
    # 眉：细长，几乎平的弯月
    u = np.clip((a - 8.5) / 31, 0, 1); line = 968.2 + 3.4 * np.sin(np.pi * u * .82) - 1.8 * u ** 2; thick = np.interp(u, [0, .15, .5, 1], [.35, .95, 1.05, .15]); put(soft(thick - abs(y - line), 1.1) * soft(a - 8, 1.5) * soft(40 - a, 1.5) * .78 * skinny, BROW)
    # 嘴：嘴角比中间高两毫米多
    m = h / 12; k = np.sqrt(np.clip(1 - m * m, 0, 1)); part = 912.6 + 2.6 * abs(m) ** 2; top = part + 3.2 * k - .8 * np.exp(-(m / .16) ** 2); low = part - 4. * np.sqrt(np.clip(1 - (m * 1.12) ** 2, 0, 1)); put(soft(np.minimum(top - y, y - low), .9) * (abs(m) < 1) * .92, LIP); put(soft(.38 - abs(y - part), .8) * soft(13 - a, 1.) * .8, LINE)

def fix(level, maps, V, N, U, I, strips):
    W = WIDE[level]; H0, Y0 = C - W / 2, Y - W / 2
    base = np.asarray(maps['base']).astype(float).copy(); r = base.shape[0]; T = I.reshape(-1, 3).copy(); P = V * 1000.; c = P[T].mean(1); fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); fn /= np.linalg.norm(fn, axis=1)[:, None] + 1e-9
    at = np.clip((U[T].mean(1) * r).astype(int), 0, r - 1); mid = base[at[:, 1], at[:, 0]]; black = mid.max(1) < 10; good = np.nonzero(~black)[0]     # 漏烘的：三角中间是纯黑
    for t in np.nonzero(black)[0]:
        k = good[np.argsort(((c[good] - c[t]) ** 2).sum(1))[:6]]; q, w, near = cover(U[T[t]] * r - .5); ok = (near > -1.5) & (q >= 0).all(1) & (q < r).all(1); q = q[ok]; base[q[:, 1], q[:, 0]] = np.median(mid[k], 0)
    chest = np.nonzero((c[:, 1] > 560) & (c[:, 1] < 842) & (abs(c[:, 0]) < 78) & (c[:, 2] > 20))[0]; hit = np.zeros((r, r), bool)                          # 璎珞背后烘进贴图的黑影：补成红衣的颜色
    for t in chest: q, w, near = cover(U[T[t]] * r - .5); ok = (near > -1e-6) & (q >= 0).all(1) & (q < r).all(1); hit[q[ok, 1], q[ok, 0]] = True
    k = np.clip((74 - base.max(2)) / 26, 0, 1) * hit; k = np.maximum(k, ndimage.gaussian_filter(k, 1) * hit)[..., None]; base = base * (1 - k) + np.array([112, 36, 34.]) * k
    maps['base'] = Image.fromarray(base.clip(0, 255).astype('uint8'))
    # 脸的正面：从正前方投影到自己的一块贴图；被挡住的三角（头发后面）留在原来的贴图
    G = np.stack([(P[:, 0] - H0) / W * R - .5, (1 - (P[:, 1] - Y0) / W) * R - .5], 1); cand = np.nonzero((c[:, 2] > 25) & (fn[:, 2] > .12) & (G[T] > 1).all((1, 2)) & (G[T] < R - 2).all((1, 2)))[0]
    Z = np.full((R, R), -1e9); who = np.full((R, R), -1); uv = np.zeros((R, R, 2)); area = {}
    for t in cand:
        q, w, near = cover(G[T[t]]); ok = near > -1e-6; q, w = q[ok], w[ok]; area[t] = len(q); z = w @ P[T[t], 2]; win = z > Z[q[:, 1], q[:, 0]]; q, w, z = q[win], w[win], z[win]; Z[q[:, 1], q[:, 0]] = z; who[q[:, 1], q[:, 0]] = t; uv[q[:, 1], q[:, 0]] = w @ U[T[t]]
    seen = np.bincount(who[who >= 0], minlength=len(T)); take = np.array([t for t in cand if seen[t] > .55 * area[t] - 3]); ok = np.isin(who, take); fill = ndimage.distance_transform_edt(~ok, return_distances=False, return_indices=True); uv = uv[fill[0], fill[1]].reshape(-1, 2)
    yy, xx = np.mgrid[0:R, 0:R]; h = (H0 + (xx.ravel() + .5) / R * W) - C; y = Y0 + (1 - (yy.ravel() + .5) / R) * W; col = sample(maps['base'], uv); paint(col, h, y); img = lambda a: Image.fromarray(a.reshape(R, R, 3).clip(0, 255).astype('uint8'))
    patch = dict(base=img(col), nor=Image.new('RGB', (R, R), (128, 128, 255)))
    if 'mr' in maps: patch['mr'] = img(sample(maps['mr'], uv))
    # 朝里的三角翻过来；翻的、换到脸那块的，各自一份顶点
    turned = np.array(json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'turned.json')))[level], float).reshape(-1, 3); d = ((c[:, None] - turned[None]) ** 2).sum(2); bad = np.setdiff1d(d.argmin(0)[d.min(0) < 2], take)
    old = T[bad][:, ::-1]; n = len(V); T[bad] = np.arange(n, n + 3 * len(bad)).reshape(-1, 3); V = np.concatenate([V, V[old].reshape(-1, 3)]); U = np.concatenate([U, U[old].reshape(-1, 2)]); N = np.concatenate([N, np.repeat(-fn[bad], 3, 0)])
    ids, inv = np.unique(T[take], return_inverse=True); n = len(V); T[take] = n + inv.reshape(-1, 3); q = (G[ids] + .5) / R; V = np.concatenate([V, V[ids]]); N = np.concatenate([N, N[ids]]); U = np.concatenate([U, np.stack([(q[:, 0] + strips - 1) / strips, 1 + q[:, 1] / (strips - 1)], 1)])     # 最下面一条的右端，一块正方
    print('   补黑', int(black.sum()), '翻面', len(bad), '脸', len(take), '面'); return V, N, U, T.ravel(), patch
