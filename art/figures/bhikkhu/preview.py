# 静山寺 · 比丘的本机预览（#785）：读网站用的那几个档，照网站着色器（public/scene3d/bhikkhu.js）同样的算法用 CPU 画，不开浏览器
import two  # noqa: 先限线数
import json, os, subprocess, sys, tempfile
import numpy as np
from math import sin, cos
from numba import njit
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../../../public/models')
TYPES = {'Float32Array': np.float32, 'Uint8Array': np.uint8, 'Int8Array': np.int8, 'Int16Array': np.int16, 'Uint16Array': np.uint16}
def load(kind, lod, face):                        # face：35、50、65
    f = os.path.join(tempfile.gettempdir(), f'bhikkhu-{kind}-{lod}-{os.getpid()}.bin'); subprocess.run(['node', os.path.join(HERE, 'unpack.mjs'), kind, str(lod), f], check=True); b = open(f, 'rb').read(); os.remove(f); n = int.from_bytes(b[:4], 'little'); h = json.loads(b[4:4 + n]); at = 4 + n; g = {}
    for k, t, c in h['arrays']: t = TYPES[t]; g[k] = np.frombuffer(b, t, c, at); at += c * np.dtype(t).itemsize
    V = len(g['position']) // 3; g = {k: v.reshape(-1, 3) if k == 'index' else v.reshape(V, -1) for k, v in g.items()}; o = {'F': g['index'].astype(int), 'P': g['position'].astype(float), 'X': g['rest'].astype(float), 'N': g['normal'][:, :3] / 127., 'U': g['uv'].astype(float), 'A': np.c_[g['mark'][:, 0] / 255., g['mark'][:, 1], g['mark'][:, 2] / 255.], 'B': g['bone'].astype(int), 'W': g['weight'] / 63.}
    m = {35: 'young', 65: 'old'}.get(face)
    if m: o['P'] = o['P'] + g[m][:, :3] / 8000.; o['N'] = o['N'] + g[m + 'N'][:, :3] / 63.
    return h, o
@njit(fastmath=True)
def rast(P, F, zb, ob, bar):
    H, W = zb.shape
    for f in range(len(F)):
        a, b, c = P[F[f, 0]], P[F[f, 1]], P[F[f, 2]]; ar = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if abs(ar) < 1e-9: continue
        for y in range(max(0, int(min(a[1], b[1], c[1]))), min(H - 1, int(max(a[1], b[1], c[1])) + 1) + 1):
            for x in range(max(0, int(min(a[0], b[0], c[0]))), min(W - 1, int(max(a[0], b[0], c[0])) + 1) + 1):
                px = x + .5; py = y + .5; w0 = ((b[0] - px) * (c[1] - py) - (b[1] - py) * (c[0] - px)) / ar; w1 = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) / ar; w2 = 1 - w0 - w1
                if w0 < -1e-6 or w1 < -1e-6 or w2 < -1e-6: continue
                z = w0 * a[2] + w1 * b[2] + w2 * c[2]
                if z > zb[y, x]: zb[y, x] = z; ob[y, x] = f; bar[y, x, 0] = w0; bar[y, x, 1] = w1; bar[y, x, 2] = w2
def ss(a, b, v): t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def noise(p):                                     # 和着色器里同一个格子噪声
    i = np.floor(p); f = p - i; f = f * f * (3 - 2 * f); h = lambda q: (lambda s: s - np.floor(s))(np.sin(q @ np.array([127.1, 311.7, 74.7])) * 43758.5453); o = 0
    for k in range(8): e = np.array([k & 1, k >> 1 & 1, k >> 2]); o = o + h(i + e) * np.prod(np.where(e, f, 1 - f), 1)
    return o
def skin(M, g):
    Q = np.einsum('vk,vkij->vij', g['W'], M[g['B']]); return np.einsum('vij,vj->vi', Q[:, :, :3], g['P']) + Q[:, :, 3], Q[:, :, :3]
def light_map(P, F, L, n=1100):
    z = L; x = np.cross([0, 1, 0], z); x /= np.linalg.norm(x); y = np.cross(z, x); R = np.stack([x, y, z]); q = P @ R.T; lo = q.min(0) - .03; s = n / max((q.max(0) - lo)[:2] + .03); p = np.stack([(q[:, 0] - lo[0]) * s, (q[:, 1] - lo[1]) * s, q[:, 2]], 1); zb = np.full((n, n), -1e9); rast(p, F, zb, -np.ones((n, n), int), np.zeros((n, n, 3)))
    def sh(X, bias=.006):
        q = X @ R.T; a = 0
        for dx in (-2.2, -.7, .7, 2.2):
            for dy in (-2.2, -.7, .7, 2.2): u = np.clip(((q[:, 0] - lo[0]) * s + dx).astype(int), 0, n - 1); v = np.clip(((q[:, 1] - lo[1]) * s + dy).astype(int), 0, n - 1); a = a + (zb[v, u] < q[:, 2] + bias)
        return a / 16
    return sh
def shade(h, g, tex, i, w, T, robe, skirt, tone, px, age):    # 每个像素：站直时的位置 p、法线 n（世界）、颜色
    F = g['F'][i]; at = lambda a: (a[F] * w[:, :, None]).sum(1); p = at(g['X']); A = at(g['A']); U = at(g['U']); R = (T[F] * w[:, :, None, None]).sum(1); n = at(g['N']); kind = np.round(g['A'][F[:, 0], 1]).astype(int); cloth = kind > 0; no = np.maximum(kind - 1, 0) >> 1; edge = cloth & ((kind - 1) & 1 > 0); no = np.minimum(no, 2)
    H, W, _ = tex.shape; x = np.clip(U[:, 0] * W - .5, 0, W - 1.001); y = np.clip(U[:, 1] * H - .5, 0, H - 1.001); a, b = x.astype(int), y.astype(int); fx = (x - a)[:, None]; fy = (y - b)[:, None]
    t = (tex[b, a] * (1 - fx) + tex[b, a + 1] * fx) * (1 - fy) + (tex[b + 1, a] * (1 - fx) + tex[b + 1, a + 1] * fx) * fy; n = np.where((cloth & ~edge)[:, None], t * 2 - 1, n); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    C = np.array([c or [0] * 6 for c in h['cloth']])[no]; q = (U - C[:, :2]) * C[:, 2:4]; under = no == 1      # 布上的米
    # 布：经纬、染得不匀、边上缝的一道
    k = 2 * np.pi / .0024; fade = np.clip(1.5 - px / .0006, 0, 1); wv = np.sin(q[:, 0] * k) * np.sin(q[:, 1] * k); slub = noise(np.c_[q[:, 0] * 900, q[:, 1] * 24, 0 * p[:, 0]]) + noise(np.c_[q[:, 0] * 24, q[:, 1] * 900, 0 * p[:, 0] + 7]) - 1
    dye = noise(p * 9) * .6 + noise(p * 31) * .4 - .5; base = np.where(under[:, None], skirt, robe) * (1 + .22 * dye + .10 * slub + .16 * wv * fade)[:, None]
    d = np.minimum(q[:, 1] + 9 * (1 - C[:, 5]), C[:, 4] - q[:, 1]); base = base * (1 - .30 * np.exp(-((d - .030) / .0016) ** 2) - .10 * (d < .030))[:, None]
    # 皮肤
    old = {35: 0., 50: .55, 65: 1.}[age]; X = p[:, 0]; ax = abs(X); y = p[:, 1] - 1.492; z = p[:, 2] - .018; hd = (p[:, 1] > 1.40) & (ax < .08); up = p[:, 1] > 1.47; var = noise(p * 60) * .5 + noise(p * 170) * .5 - .5; mot = noise(p * 420) - .5; sk = np.array(tone) * (1 + .16 * var + (.05 + .07 * old) * mot)[:, None]
    red = up * (np.exp(-((ax - .036) / .020) ** 2 - ((y - .078) / .020) ** 2) * (z > .02) * .4 + np.exp(-(ax / .014) ** 2 - ((y - .080) / .012) ** 2) * (z > .08) * .5 + ss(.068, .076, ax) * .5 * (y > .06) * (y < .14)) + A[:, 2] * .3; sk = sk * (1 + red[:, None] * np.array([.22, .02, -.03]))
    line = .150 + .010 * old * ss(.052, .030, abs(ax - .040) + .010) + .004 * (noise(p * 260) - .5)                 # 鬓线：额角往上退，太阳穴往下
    scalp = up * ss(line - .010, line + .022, y + .45 * np.maximum(0, -z) - .035 * ss(.05, .068, ax) * (z > 0) + .10 * ss(.045, .07, ax)); scalp = np.maximum(scalp, up * ss(.0, -.02, z) * ss(.055, .085, y) * (ax < .074)); scalp = np.maximum(scalp, up * ss(.0535, .058, ax) * ss(.020, .010, z) * ss(.072, .092, y) * (ax < .072))
    scalp = scalp * (1 - ss(.0700, .0745, ax) * ss(.050, .060, y) * ss(.146, .128, y)) * (.86 + .28 * noise(p * 45)); beard = up * ss(.070, .052, y) * ss(-.008, .015, y) * ss(-.01, .03, z) * np.clip(1 - ss(.018, .010, ax) * ss(.060, .064, y), 0, 1); beard = np.maximum(beard, up * ss(.027, .020, ax) * ss(.0545, .058, y) * ss(.072, .066, y) * (z > .06) * .9)
    grain = noise(p * 1100) * np.clip(1.8 - px / .0008, 0, 1); hair = np.array([.62, .66, .74]) * (1 - .0 * old); amt = (scalp * (.36 + .26 * grain) + beard * (.15 + .20 * grain))[:, None]; sk = sk * (1 - amt * (1 - hair * .45)) + amt * np.array([.030, .034, .040]) * (.4 + 1.1 * old ** 2)
    s = ax - .0318; e = s / .0150; ln = .1068 - .0026 + .0016 * e * e - .0004 * e; fr = z > .05
    bw = 1 + .35 * (age == 50) + .15 * old; bend = {35: .0030, 50: .0012, 65: .0022}[age]; by = .1262 + bend * (1 - ((s - .004) / .019) ** 2) - .0008 * old
    brow = fr * up * ss(.0034 * bw, .0006, abs(y - by)) * ss(.0235, .012, abs(s - .001)) * (.45 + .55 * noise(np.c_[X * 1500 + y * 1000, y * 260, 0 * X])); eye = fr * up * ss(.92, .62, abs(e)) * ss(-.0002, .0003, ln - y) * ss(.0024, .0018, ln - y + .0012 * e * e); iris = ss(.0060, .0050, abs(s + .0004)); ball = np.array([.10, .082, .068]) * (1 - iris[:, None]) + np.array([.030, .017, .011]) * iris[:, None]
    lash = fr * up * ss(.0011, .0000, abs(y - ln)) * ss(1.10, .80, abs(e)); lid = fr * up * np.exp(-((y - .1068) / .0075) ** 2 - (e / 1.1) ** 2); bag = fr * up * np.exp(-((y - .0955) / .0050) ** 2 - ((s + .001) / .015) ** 2) * (.4 + .6 * old)
    sk = sk * (1 - .14 * lid - .16 * bag)[:, None]; sk = sk * (1 - eye[:, None] * .8) + ball * .8 * eye[:, None] * .8; hb = np.array([.016, .013, .012]) + np.array([.17, .165, .16]) * max(0, old - .55) * 1.1; sk = sk * (1 - brow * .72)[:, None] + hb * (brow * .72)[:, None]; sk = sk * (1 - lash * .42)[:, None]
    tt = np.minimum(1, ax / .0245); ly = .0475 - .0004 * tt + .0002 * tt * tt; hi = ly + .0078 - .0062 * tt ** 1.5 - .0010 * np.exp(-(ax / .0035) ** 2); lo = ly - .0088 + .0078 * tt ** 2; lip = fr * up * ss(-.0016, .0022, hi - y) * ss(-.0020, .0026, y - lo) * ss(.0255, .018, ax); sk = sk * (1 - lip[:, None] * np.array([.10, .27, .24])); seam = fr * up * np.exp(-((y - ly) / .0011) ** 2) * ss(.0270, .017, ax); sk = sk * (1 - .55 * seam)[:, None]
    nos = up * (z > .075) * np.exp(-(((ax - .0064) / .0034) ** 2 + ((y - .0688) / .0028) ** 2) ** 1.5); sk = sk * (1 - .72 * nos)[:, None]
    # 细纹：额头三道、眼角三道、眉间、颈上两圈
    wr = np.zeros(len(p)); gy = np.zeros(len(p)); gx = np.zeros(len(p)); wav = noise(np.c_[X * 70, 0 * X, 0 * X + 3]) - .5
    for y0, wd, reach, k in ((.1420, .0011, .034, .8), (.1505, .0012, .040, 1.), (.1590, .0012, .032, .7)): t = (y - y0 - .0045 * wav - .0015 * noise(np.c_[X * 160, 0 * X + y0 * 500, 0 * X]) - 1.2 * X * X) / wd; m = k * np.exp(-t * t) * ss(reach, reach * .35, ax + .012 * (noise(np.c_[X * 38, 0 * X + y0 * 900, 0 * X]) - .3)) * (.45 + .55 * noise(np.c_[X * 110, 0 * X + y0 * 700, 0 * X])) * fr * up; wr += m; gy += t * m
    for th, k in ((-.42, .8), (.02, 1.), (.40, .7)): cx = ax - .0475; cy = y - .1035; u = cx * cos(th) + cy * sin(th); t = (-cx * sin(th) + cy * cos(th)) / .0009; m = k * np.exp(-t * t) * ss(.001, .005, u) * ss(.017, .008, u) * up * (z > .02); wr += m; gy += t * m * cos(th); gx -= t * m * sin(th) * np.sign(X)
    t = (ax - .0048 - .06 * (y - .121)) / .0009; m = .6 * np.exp(-t * t) * ss(.114, .118, y) * ss(.134, .126, y) * fr; wr += m; gx += t * m * np.sign(X)
    for y0 in (-.040, -.062): t = (y - y0 - 2.2 * X * X - .002 * wav) / .0014; m = .7 * np.exp(-t * t) * (z > -.01) * ss(.055, .03, ax); wr += m; gy += t * m
    on = ~cloth & hd; dep = (.10 + .45 * old) * on; n = n.copy(); n[:, 1] -= gy * dep; n[:, 0] -= gx * dep; n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; sk = sk * (1 - .30 * np.clip(wr, 0, 1) * dep)[:, None]
    sk = sk * (1 + A[:, 2:3] * np.array([.35, .42, .45])); col = np.where(cloth[:, None], base, sk); return p, np.einsum('vij,vj->vi', R, n), col, A[:, 0], cloth, scalp + eye * 2
def render(kind, lod, M, view, robe=(.180, .064, .030), skirt=(.120, .042, .022), tone=(.275, .135, .072), W=560, H=820, k=2, sun=(.55, .72, .52), face=50, extra=None):
    h, g = load(kind, lod, face); tex = np.asarray(Image.open(os.path.join(OUT, f'bhikkhu-{kind}.webp')).convert('RGB')) / 255.; V, T = skin(M, g); lie = np.where(g['A'][:, 1] > .5, .035 - V[:, 1], 0); V[:, 1] += np.where(lie > 0, lie - .035 + .035 * np.exp(-6 * np.maximum(lie, 0)), 0); body = len(g['F']); al = g['F'] if extra is None else np.concatenate([g['F'], extra['F'] + len(V)]); V = V if extra is None else np.concatenate([V, extra['P']]); yaw, pitch, cx, cy, cz, half = view; W *= k; H *= k
    R = np.array([[cos(yaw), 0, -sin(yaw)], [-sin(yaw) * sin(pitch), cos(pitch), -cos(yaw) * sin(pitch)], [sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)]]); fl = np.array([[-3, 0, -3], [3, 0, -3], [3, 0, 3], [-3, 0, 3.]]); s = H / 2 / half
    def raster(P, F): q = (P - [cx, cy, cz]) @ R.T; p = np.stack([W / 2 + q[:, 0] * s, H / 2 - q[:, 1] * s, q[:, 2]], 1); zb = np.full((H, W), -1e9); ob = -np.ones((H, W), int); bar = np.zeros((H, W, 3)); rast(p, F, zb, ob, bar); return zb, ob, bar
    zb, ob, bar = raster(V, al); L = np.array(sun); L = L / np.linalg.norm(L); sh = light_map(V, al, L); sk = np.array([.42, .52, .68]); gr = np.array([.30, .24, .17]); sc = np.array([1., .90, .74]) * 2.5
    img = np.ones((H, W, 3)) * np.array([.55, .60, .62]); ys, xs = np.mgrid[0:H, 0:W]
    if pitch > -.2:                                            # 地
        oo = np.array([cx, cy, cz]); a = (xs - W / 2) / s; b = (H / 2 - ys) / s; base = oo + a[..., None] * R[0] + b[..., None] * R[1]; t = np.where(abs(R[2, 1]) > 1e-3, -base[..., 1] / (R[2, 1] if abs(R[2, 1]) > 1e-3 else 1), 9e9); X = base + t[..., None] * R[2]; on = (abs(R[2, 1]) > 1e-3) & (t < 60) & (t > -60) & (t > zb if False else True); q = X[on]; v = sh(q * [1, 0, 1], .003); d = np.linalg.norm(q[:, [0, 2]], axis=1); img[on] = np.array([.36, .30, .22]) * (v[:, None] * sc * L[1] * .55 + sk * .7 * (1 - .45 * np.exp(-(d / .22) ** 2))[:, None])
    e = ob >= body
    if e.any():                                                # 手里、身边的器物
        F = extra['F'][ob[e] - body]; w = bar[e][:, :, None]; X, n, c = ((extra[k][F] * w).sum(1) for k in 'PNC'); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; n = np.where((n @ R[2] < 0)[:, None], -n, n); img[e] = c * (np.clip(n @ L, 0, 1)[:, None] * sh(X + n * .004)[:, None] * sc + (sk + (gr - sk) * (.5 - .5 * n[:, 1:2])) * .9)
    m = (ob >= 0) & ~e; p, n, col, ao, cloth, dull = shade(h, g, tex, ob[m], bar[m], T, np.array(robe), np.array(skirt), tone, 1 / s * k * .5, face); X = (V[g['F'][ob[m]]] * bar[m][:, :, None]).sum(1); E = R[2]; back = (n @ E) < 0; n = np.where(back[:, None] & cloth[:, None], -n, n); nl = n @ L; v = sh(X + n * .004); hv = (L + E) / np.linalg.norm(L + E)
    dif = np.clip(nl, 0, 1)[:, None]; wrap = np.clip((nl[:, None] + np.array([.42, .20, .12])) / (1 + np.array([.42, .20, .12])), 0, 1) ** 1.4; dif = np.where(cloth[:, None], dif, dif * .55 + wrap * .45); hemi = sk + (gr - sk) * (.5 - .5 * n[:, 1:2]); lit = col * (dif * (v * (.35 + .65 * ao))[:, None] * sc + hemi * (ao ** 1.3)[:, None] * 1.05)
    nh = np.clip(n @ hv, 0, 1); fr = .04 + .96 * (1 - np.clip(n @ E, 0, 1)) ** 5; spec = np.where(cloth, 0, nh ** 11 * .034 * (1 - .55 * np.minimum(dull, 1)) * v * np.clip(nl, 0, 1) + fr * .045 * ao + (dull > 1.5) * nh ** 60 * .25); fuzz = np.where(cloth, (1 - np.clip(n @ E, 0, 1)) ** 3 * .30 * ao, 0); lit += spec[:, None] * sc * .5 + fuzz[:, None] * col * (sk + sc * .3 * v[:, None]); img[m] = lit
    x = img * .92; img = np.clip((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0, 1) ** (1 / 2.2); return Image.fromarray((img * 255).astype(np.uint8)).resize((W // k, H // k), Image.LANCZOS)
def bones(file): return [np.array(a).reshape(-1, 3, 4) for a in json.load(open(file))]
def sheet(ims, file, cols=None, q=88):
    cols = cols or len(ims); w, h = ims[0].size; S = Image.new('RGB', (w * cols, h * -(-len(ims) // cols)))
    for i, im in enumerate(ims): S.paste(im, (i % cols * w, i // cols * h))
    S.save(file, quality=q)
