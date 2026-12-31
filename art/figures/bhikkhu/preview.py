# 静山寺 · 比丘的本机预览（#785）：读网站用的那几个档，照网站着色器（public/scene3d/bhikkhu.js）同样的算法用 CPU 画，不开浏览器
import json, os, sys
import numpy as np
from math import sin, cos
from numba import njit
from PIL import Image
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../public/models')
def load(file, lod):
    b = open(file, 'rb').read(); n = int.from_bytes(b[:4], 'little'); h = json.loads(b[4:4 + n]); at = 4 + n
    for i, L in enumerate(h['levels']):
        g = {}
        for k, t, w, c in (('F', np.uint16, 3, L['i'] // 3), ('P', np.int16, 3, L['v']), ('N', np.int8, 3, L['v']), ('A', np.uint8, 4, L['v']), ('U', np.uint16, 2, L['v']), ('B', np.uint8, 4, L['v']), ('W', np.uint8, 4, L['v'])):
            s = np.dtype(t).itemsize * w * c; g[k] = np.frombuffer(b, t, w * c, at).reshape(-1, w).astype(float if k not in 'FB' else int); at += s + (-s % 4)
        if i == lod: g['P'] = g['P'] * h['unit']; g['N'] /= 127; g['A'] /= 255; g['U'] /= 65535; g['W'] /= 255; return h, g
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
def shade(h, g, tex, i, w, T, robe, skirt, tone, px):    # 每个像素：站姿里的位置 p、法线 n（世界）、颜色
    F = g['F'][i]; at = lambda a: (a[F] * w[:, :, None]).sum(1); p = at(g['P']); A = at(g['A']); U = at(g['U']); R = (T[F] * w[:, :, None, None]).sum(1); n = at(g['N']); cloth = A[:, 1] > .2; second = A[:, 1] > .6; edge = A[:, 2]
    H, W, _ = tex.shape; x = np.clip(U[:, 0] * W - .5, 0, W - 1.001); y = np.clip(U[:, 1] * H - .5, 0, H - 1.001); a, b = x.astype(int), y.astype(int); fx = (x - a)[:, None]; fy = (y - b)[:, None]
    t = (tex[b, a] * (1 - fx) + tex[b, a + 1] * fx) * (1 - fy) + (tex[b + 1, a] * (1 - fx) + tex[b + 1, a + 1] * fx) * fy; n = np.where((cloth & (edge < .5))[:, None], t * 2 - 1, n); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    size = np.where(second[:, None], np.array(h['size']['skirt']) / [1, .422], np.array(h['size']['robe']) / [1, .566]); q = U * size                       # 布上的米
    # 布：经纬、染得不匀、边上缝的一道
    k = 2 * np.pi / .0024; fade = np.clip(1.5 - px / .0006, 0, 1); wv = np.sin(q[:, 0] * k) * np.sin(q[:, 1] * k); slub = noise(np.c_[q[:, 0] * 900, q[:, 1] * 24, 0 * p[:, 0]]) + noise(np.c_[q[:, 0] * 24, q[:, 1] * 900, 0 * p[:, 0] + 7]) - 1
    dye = noise(p * 9) * .6 + noise(p * 31) * .4 - .5; base = np.where(second[:, None], skirt, robe) * (1 + .22 * dye + .10 * slub + .16 * wv * fade)[:, None]
    vv = np.where(second, (U[:, 1] - .578) / .422, U[:, 1] / .566) * size[:, 1] * np.where(second, .422, .566); full = np.where(second, h['size']['skirt'][1], h['size']['robe'][1]); d = np.minimum(vv + np.where(second, 9, 0), full - vv); base = base * (1 - .30 * np.exp(-((d - .030) / .0016) ** 2) - .10 * (d < .030))[:, None]
    # 皮肤
    X = p[:, 0]; ax = abs(X); y = p[:, 1] - 1.492; z = p[:, 2] - .018; hd = p[:, 1] > 1.47; var = noise(p * 60) * .5 + noise(p * 170) * .5 - .5; sk = np.array(tone) * (1 + .16 * var)[:, None]
    red = hd * (np.exp(-((ax - .036) / .020) ** 2 - ((y - .078) / .020) ** 2) * (z > .02) * .5 + np.exp(-(ax / .014) ** 2 - ((y - .080) / .012) ** 2) * (z > .08) * .7 + ss(.068, .076, ax) * .6 * (y > .06) * (y < .14)) + A[:, 3] * .3; sk = sk * (1 + red[:, None] * np.array([.22, .02, -.03]))
    scalp = hd * ss(.150, .172, y + .45 * np.maximum(0, -z) * (z < 0) + .10 * ss(.045, .07, ax) - .035 * ss(.05, .068, ax) * (z > 0)); scalp = np.maximum(scalp, hd * ss(.0, -.02, z) * ss(.055, .085, y) * (ax < .074)); beard = hd * ss(.066, .050, y) * ss(-.005, .02, y) * ss(-.01, .03, z) * (1 - .0 * y)
    grain = noise(p * 900) * np.clip(1.8 - px / .0008, 0, 1); sk = sk * (1 - (scalp * (.24 + .16 * grain) + beard * (.09 + .06 * grain))[:, None] * np.array([1, .86, .72]))
    s = ax - .0318; e = s / .0150; ln = .1068 - .0026 + .0016 * e * e - .0004 * e; fr = z > .05
    brow = fr * hd * ss(.0036, .0012, abs(y - (.1262 + .0022 * (1 - ((s - .002) / .020) ** 2)))) * ss(.0225, .015, abs(s - .001)) * (.72 + .28 * noise(np.c_[X * 1400 + y * 900, y * 200, 0 * X])); eye = fr * hd * ss(1.0, .80, abs(e)) * ss(-.0002, .0003, ln - y) * ss(.0024, .0018, ln - y + .0012 * e * e); iris = ss(.0060, .0050, abs(s + .0004)); ball = np.array([.30, .27, .24]) * (1 - iris[:, None]) + np.array([.022, .012, .008]) * iris[:, None]
    lash = fr * hd * ss(.0012, .0004, abs(y - ln)) * ss(1.12, .92, abs(e)); lid = fr * hd * np.exp(-((y - .1068) / .0075) ** 2 - (e / 1.1) ** 2)
    sk = sk * (1 - .16 * lid)[:, None]; sk = sk * (1 - eye[:, None]) + ball * .8 * eye[:, None]; sk = sk * (1 - brow * .80)[:, None] + np.array([.012, .009, .008]) * (brow * .80)[:, None]; sk = sk * (1 - lash * .88)[:, None] + np.array([.010, .007, .006]) * (lash * .88)[:, None]
    tt = np.minimum(1, ax / .0235); ly = .0475 - .0006 * tt + .0008 * tt * tt; up = ly + .0088 - .0062 * tt ** 1.5 - .0014 * np.exp(-(ax / .0035) ** 2); lo = ly - .0098 + .0085 * tt ** 2; lip = fr * hd * ss(-.0008, .0012, up - y) * ss(-.0010, .0016, y - lo) * ss(.0245, .021, ax); sk = sk * (1 - lip[:, None] * np.array([.12, .34, .30])); seam = fr * hd * ss(.0011, .0002, abs(y - ly)) * ss(.0245, .022, ax); sk = sk * (1 - .62 * seam)[:, None]
    sk = sk * (1 + A[:, 3:4] * np.array([.35, .42, .45])); col = np.where(cloth[:, None], base, sk); return p, np.einsum('vij,vj->vi', R, n), col, A[:, 0], cloth, red
def render(kind, lod, M, view, robe=(.180, .064, .030), skirt=(.120, .042, .022), tone=(.275, .135, .072), W=560, H=820, k=2, sun=(.55, .72, .52)):
    f = os.path.join(OUT, f'bhikkhu-{kind}' + ('-near.bin' if lod == 0 else '.bin')); h, g = load(f, max(0, lod - 1)); tex = np.asarray(Image.open(os.path.join(OUT, f'bhikkhu-{kind}.webp')).convert('RGB')) / 255.; V, T = skin(M, g); yaw, pitch, cx, cy, cz, half = view; W *= k; H *= k
    R = np.array([[cos(yaw), 0, -sin(yaw)], [-sin(yaw) * sin(pitch), cos(pitch), -cos(yaw) * sin(pitch)], [sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)]]); fl = np.array([[-3, 0, -3], [3, 0, -3], [3, 0, 3], [-3, 0, 3.]]); s = H / 2 / half
    def raster(P, F): q = (P - [cx, cy, cz]) @ R.T; p = np.stack([W / 2 + q[:, 0] * s, H / 2 - q[:, 1] * s, q[:, 2]], 1); zb = np.full((H, W), -1e9); ob = -np.ones((H, W), int); bar = np.zeros((H, W, 3)); rast(p, F, zb, ob, bar); return zb, ob, bar
    zb, ob, bar = raster(V, g['F']); L = np.array(sun); L = L / np.linalg.norm(L); sh = light_map(V, g['F'], L); sk = np.array([.42, .52, .68]); gr = np.array([.30, .24, .17]); sc = np.array([1., .90, .74]) * 2.5
    img = np.ones((H, W, 3)) * np.array([.55, .60, .62]); ys, xs = np.mgrid[0:H, 0:W]
    if pitch > -.2:                                            # 地
        oo = np.array([cx, cy, cz]); a = (xs - W / 2) / s; b = (H / 2 - ys) / s; base = oo + a[..., None] * R[0] + b[..., None] * R[1]; t = np.where(abs(R[2, 1]) > 1e-3, -base[..., 1] / (R[2, 1] if abs(R[2, 1]) > 1e-3 else 1), 9e9); X = base + t[..., None] * R[2]; on = (abs(R[2, 1]) > 1e-3) & (t < 60) & (t > -60) & (t > zb if False else True); q = X[on]; v = sh(q * [1, 0, 1], .003); d = np.linalg.norm(q[:, [0, 2]], axis=1); img[on] = np.array([.36, .30, .22]) * (v[:, None] * sc * L[1] * .55 + sk * .7 * (1 - .45 * np.exp(-(d / .22) ** 2))[:, None])
    m = ob >= 0; p, n, col, ao, cloth, red = shade(h, g, tex, ob[m], bar[m], T, np.array(robe), np.array(skirt), tone, 1 / s * k * .5); X = (V[g['F'][ob[m]]] * bar[m][:, :, None]).sum(1); E = R[2]; back = (n @ E) < 0; n = np.where(back[:, None] & cloth[:, None], -n, n); nl = n @ L; v = sh(X + n * .004); hv = (L + E) / np.linalg.norm(L + E)
    dif = np.clip(nl, 0, 1)[:, None]; wrap = np.clip((nl[:, None] + np.array([.42, .20, .12])) / (1 + np.array([.42, .20, .12])), 0, 1) ** 1.4; dif = np.where(cloth[:, None], dif, dif * .55 + wrap * .45); hemi = sk + (gr - sk) * (.5 - .5 * n[:, 1:2]); lit = col * (dif * (v * (.35 + .65 * ao))[:, None] * sc + hemi * (ao ** 1.3)[:, None] * 1.05)
    nh = np.clip(n @ hv, 0, 1); fr = .04 + .96 * (1 - np.clip(n @ E, 0, 1)) ** 5; spec = np.where(cloth, 0, (nh ** 38 * .30 + nh ** 9 * .035) * v * np.clip(nl, 0, 1) + fr * .10 * ao); fuzz = np.where(cloth, (1 - np.clip(n @ E, 0, 1)) ** 3 * .30 * ao, 0); lit += spec[:, None] * sc * .5 + fuzz[:, None] * col * (sk + sc * .3 * v[:, None]); img[m] = lit
    x = img * .92; img = np.clip((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0, 1) ** (1 / 2.2); return Image.fromarray((img * 255).astype(np.uint8)).resize((W // k, H // k), Image.LANCZOS)
def bones(file): return [np.array(a).reshape(-1, 3, 4) for a in json.load(open(file))]
def sheet(ims, file, cols=None, q=88):
    cols = cols or len(ims); w, h = ims[0].size; S = Image.new('RGB', (w * cols, h * -(-len(ims) // cols)))
    for i, im in enumerate(ims): S.paste(im, (i % cols * w, i // cols * h))
    S.save(file, quality=q)
