"""须弥山石壁的贴图（#710）：直立的晶柱、断面、岩层，四边接得上。Python + numpy + Pillow：python scripts/sumeru-rock.py
输出 public/textures/sumeru-rock.webp：R、G = 法线往右、往上偏多少（.5 是平），B = 凹进去的暗、凸出来的亮（.5 是平）。
近处一张大约盖 13 米，远处再用一次盖 58 米（sumeru-look.js 的 rock）。"""
import numpy as np
from pathlib import Path
from PIL import Image
N = 1024
rng = np.random.default_rng(710)
v, u = np.mgrid[0:N, 0:N] / N

def worley(nu, nv, seed, bend=0):  # 回传：离最近两个心多远、最近那一格的随机数、离心的位置
    g = np.random.default_rng(seed); cu, cv, r = g.random((nv, nu)), g.random((nv, nu)), g.random((nv, nu, 3))
    x, y = (u + bend * (warp - .5)) * nu, v * nv
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    f1 = np.full(u.shape, 9.); f2 = f1.copy(); pick = np.zeros(u.shape + (3,)); dx = np.zeros_like(u); dy = np.zeros_like(u)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            p, q = (i + a) % nu, (j + b) % nv
            ex, ey = x - (i + a + .15 + .7 * cu[q, p]), y - (j + b + .15 + .7 * cv[q, p]); d = np.abs(ex) * .9 + np.abs(ey) * .55 + .25 * np.hypot(ex, ey)
            m = d < f1
            f2 = np.where(m, f1, np.minimum(f2, d)); f1 = np.where(m, d, f1); pick = np.where(m[..., None], r[q, p], pick); dx = np.where(m, ex, dx); dy = np.where(m, ey, dy)
    return f2 - f1, pick, dx, dy

def fbm(nu, nv, octaves, seed, keep=.55):
    g = np.random.default_rng(seed); out = np.zeros_like(u); amp = 1; total = 0
    for _ in range(octaves):
        k = g.random((nv, nu)); x, y = u * nu, v * nv; i, j = np.floor(x).astype(int), np.floor(y).astype(int); s, t = x - i, y - j; s, t = s * s * (3 - 2 * s), t * t * (3 - 2 * t)
        q = lambda a, b: k[(j + b) % nv, (i + a) % nu]
        out += amp * ((q(0, 0) * (1 - s) + q(1, 0) * s) * (1 - t) + (q(0, 1) * (1 - s) + q(1, 1) * s) * t); total += amp; amp *= keep; nu *= 2; nv *= 2
    return out / total

def blur(a, s):
    f = np.fft.fftfreq(N) * N; k = np.exp(-2 * (np.pi * s / N) ** 2 * (f[:, None] ** 2 + f[None] ** 2)); return np.fft.ifft2(np.fft.fft2(a) * k).real

warp = fbm(5, 4, 3, 1)
h = np.zeros_like(u); crack = np.ones_like(u)
for nu, nv, amp, seed in ((9, 3, 1.0, 2), (23, 8, .42, 3), (61, 26, .13, 4)):  # 大柱、小柱、碎的断面：每一面各自倾斜，像劈开的宝石
    gap, r, dx, dy = worley(nu, nv, seed, .05)
    h += amp * (.55 * r[..., 0] + (r[..., 1] - .5) * dx * 1.5 + (r[..., 2] - .5) * dy * 1.1)
    c = np.clip(gap / .11, 0, 1); crack *= 1 - (1 - c) * min(1, .35 + .5 * amp); h -= amp * .22 * (1 - c) ** 2
bed = v * 7 + 1.1 * (warp - .5) * 2 + .25 * fbm(9, 3, 2, 8)  # 岩层：横的，不水平
h += .07 * np.abs(np.sin(np.pi * bed)) ** .35 + .014 * np.sin(2 * np.pi * v * 23 + 9 * warp)
h += .10 * (fbm(24, 10, 5, 5, .6) - .5)
k = 17
nx, ny = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
l = np.sqrt(nx ** 2 + ny ** 2 + 1); nx, ny = -nx / l, ny / l  # 图的第 0 行在上：往上是 -v
rel = 1.3 * (h - blur(h, 22)) + .5 * (h - blur(h, 6)) + .35 * (h - blur(h, 70))
cav = np.clip(.5 + .62 * rel, 0, 1) * (.35 + .65 * crack) + .12 * (fbm(48, 48, 4, 6) - .5)
img = np.stack([nx * .5 + .5, ny * .5 + .5, cav], -1).clip(0, 1)
out = Path(__file__).resolve().parents[1] / 'public/textures/sumeru-rock.webp'
Image.fromarray((img * 255).round().astype('u1')).save(out, quality=72, method=6)
print(out, out.stat().st_size, 'cav', cav.mean().round(3), cav.std().round(3), 'n', nx.std().round(3), ny.std().round(3))
