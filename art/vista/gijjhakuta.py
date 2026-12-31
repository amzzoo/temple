# 灵鹫山的远景（docs/sutra/places/gijjhakuta.md「远景」）：只用 numpy、scipy、Pillow，不用 Blender，约 3 分钟。
#   python art/vista/gijjhakuta.py <网站根> [land|tiles|city|all]
# 写 public/textures/gijjhakuta-{land,land-low,city,rock,earth}.webp 和 public/scene3d/gijjhakuta-far-data.js（山的高低、城里每间屋、谷里的树）。
import base64, json, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd

ROOT = Path(sys.argv[1]).resolve(); WHAT = sys.argv[2] if len(sys.argv) > 2 else 'all'
TEX = ROOT / 'public/textures'
SUN = np.array([.74, .53, .42]); SUN /= np.linalg.norm(SUN)   # 早晨：太阳在东偏南（-Z 是北）；和 gijjhakuta-light.js 同一个
R0, R1, HALF = 74., 470., 480                                  # 远山从多远到多远（米）；格子一格一米
CITY = dict(x=-151., z=28., a=.07, y=-1.)                      # 王舍城的中心、转多少、地面
rng = np.random.default_rng(730)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * t


def lattice(ix, iy, seed):  # 每一格固定的随机数
    n = (ix.astype(np.int64) * 374761393 + iy.astype(np.int64) * 668265263 + seed * 1442695041) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffffff) / 0xffffff


def noise(x, y, seed=0, wrap=None):
    i, j = np.floor(x), np.floor(y); u, v = x - i, y - j; u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10)
    w = (lambda k: np.mod(k, wrap)) if wrap else (lambda k: k)
    f = lambda a, b: lattice(w(i + a), w(j + b), seed)
    return mix(mix(f(0, 0), f(1, 0), u), mix(f(0, 1), f(1, 1), u), v)


def fbm(x, y, n=5, seed=0, wrap=None, gain=.5):
    s, a, t = 0, 1, 0
    for k in range(n):
        s = s + a * noise(x * 2 ** k, y * 2 ** k, seed + k * 17, wrap and wrap * 2 ** k); t += a; a *= gain
    return s / t


def cells(x, y, seed=0, wrap=None, jitter=.9):  # 最近的点：距离、到那点的 dx、dy、那点的随机数、第二近的距离
    i, j = np.floor(x), np.floor(y); best = np.full(x.shape, 9.); second = best.copy(); dx = np.zeros(x.shape); dy = dx.copy(); who = dx.copy()
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            ci, cj = i + a, j + b; wi, wj = (np.mod(ci, wrap), np.mod(cj, wrap)) if wrap else (ci, cj)
            px, py = ci + .5 + jitter * (lattice(wi, wj, seed) - .5), cj + .5 + jitter * (lattice(wi, wj, seed + 5) - .5)
            ex, ey = x - px, y - py; d = np.hypot(ex, ey); m = d < best
            second = np.where(m, best, np.minimum(second, d)); best = np.where(m, d, best); dx = np.where(m, ex, dx); dy = np.where(m, ey, dy); who = np.where(m, lattice(wi, wj, seed + 9), who)
    return best, dx, dy, who, second


# ---------- 山 ----------
axis = np.arange(-HALF, HALF + 1.); X, Z = np.meshgrid(axis, axis)
near_hill = lambda: np.array(json.loads(subprocess.run(['node', '--input-type=module', '-e', f"""
await import({json.dumps((ROOT / 'test/_browser-paths.js').as_uri())}); const {{ground}}=await import({json.dumps((ROOT / 'public/scene3d/gijjhakuta-ground.js').as_uri())});
const o=[];for(let z=-77;z<=77;z++)for(let x=-77;x<=77;x++)o.push(+ground(x,z).toFixed(2));console.log(JSON.stringify(o));"""], capture_output=True, text=True, check=True).stdout)).reshape(155, 155)

# 五山：灵鹫山自己，和围着城的四座（名字照巴利经注和现代地名，远近高低是设计）；再远还有一圈。每座是一条起伏的脊：两头 (x, z)、高、多宽
RIDGES = [((-335, -95), (-205, -150), 70, 62), ((-150, -165), (-35, -170), 63, 58), ((-325, 175), (-205, 205), 74, 66), ((-135, 195), (0, 185), 61, 56),
          ((150, -120), (215, 40), 58, 62), ((95, 190), (200, 130), 50, 56), ((30, -200), (120, -190), 52, 50),
          ((-470, 10), (-440, 330), 96, 90), ((-440, -330), (-200, -400), 104, 95), ((-120, -400), (240, -390), 92, 90), ((390, -300), (430, 160), 98, 90), ((-280, 410), (120, 430), 100, 95), ((200, 380), (400, 260), 90, 85)]


def gullies(h, scale, strength, seed):  # 沟谷：顺着坡往下的一条条，越细的一层顺着粗的一层走（Skovbo Johansen 的 erosion filter 的做法）
    gz, gx = np.gradient(nd.gaussian_filter(h, 2.5)); out = np.zeros_like(h)
    for k in range(4):
        g = np.hypot(gx, gz) + 1e-6; sx, sz = -gz / g, gx / g; f = 1 / scale; px, pz = X * f, Z * f; i, j = np.floor(px), np.floor(pz); c = s = w = 0
        for a in (-1, 0, 1, 2):
            for b in (-1, 0, 1, 2):
                ex, ez = px - (i + a + .8 * (lattice(i + a, j + b, seed + k) - .5)), pz - (j + b + .8 * (lattice(i + a, j + b, seed + k + 31) - .5))
                e = np.exp(-2.2 * (ex * ex + ez * ez)); ph = (ex * sx + ez * sz) * 2 * np.pi * .8; c = c + e * np.cos(ph); s = s + e * np.sin(ph); w = w + e
        m = np.hypot(c, s) + .12 * w; amount = strength * smooth(.05, .55, g); d = c / m; out += amount * (d - 1) * .5
        gx = gx - amount * (s / m) * sx * 2 * np.pi * f * .4; gz = gz - amount * (s / m) * sz * 2 * np.pi * f * .4; scale *= .52; strength *= .42
    return out


def mountains():
    wx, wz = X + 26 * (fbm(X / 90, Z / 90, 3, 3) - .5) * 2, Z + 26 * (fbm(X / 90, Z / 90, 3, 8) - .5) * 2; h = np.zeros_like(X)
    for n, ((ax, az), (bx, bz), top, wide) in enumerate(RIDGES):
        dx, dz = bx - ax, bz - az; t = np.clip(((wx - ax) * dx + (wz - az) * dz) / (dx * dx + dz * dz), 0, 1); d = np.hypot(wx - ax - t * dx, wz - az - t * dz)
        crest = top * (.74 + .42 * fbm(t * 4.2 + n * 7, np.full_like(t, n * 3.3), 3, 40)); one = crest * np.exp(-(d / wide) ** 1.55); h = np.log(np.exp(h / 7) + np.exp(one / 7) - 1) * 7 if n else one
    h = h + 11 * (fbm(X / 58, Z / 52, 5, 60) - .5) * smooth(3, 26, h); h = h + gullies(h, 50, 9, 90) * smooth(4, 26, h)
    floor = -1.2 + 1.6 * (fbm(X / 60, Z / 60, 3, 71) - .5); h = nd.gaussian_filter(np.maximum(h - 7, 0), 1.6) + floor
    u, v = local(X, Z); h = mix(CITY['y'], h, smooth(1, 1.45, np.hypot(u / 74, v / 48)))
    hill = near_hill(); cx, cz = np.clip(X, -77, 77), np.clip(Z, -77, 77); edge = hill[(np.round(cz) + 77).astype(int), (np.round(cx) + 77).astype(int)]
    out = np.hypot(X - cx, Z - cz); slope = mix(edge - out * .32, h, .5 + .5 * np.tanh((h - edge + out * .32) / 7)); h = mix(slope, h, smooth(4, 46, out)); h = np.where(out < 1, edge - .35, h)  # 接上近处的山坡
    return h, out


def local(x, z): ca, sa = np.cos(CITY['a']), np.sin(CITY['a']); dx, dz = x - CITY['x'], z - CITY['z']; return dx * ca + dz * sa, dz * ca - dx * sa
def world(u, v): ca, sa = np.cos(CITY['a']), np.sin(CITY['a']); return CITY['x'] + u * ca - v * sa, CITY['z'] + u * sa + v * ca


# ---------- 城：「东西长，南北狭」；四面各一门；街巷、院落、宫城的位置是设计 ----------
WALL = [(-63, -20), (-52, -33), (-20, -37), (10, -36), (44, -34), (61, -22), (64, 4), (60, 25), (40, 35), (6, 38), (-30, 36), (-56, 28), (-66, 6)]
GATES = [(64, 4, 0), (6, 38, 1), (-66, 6, 2), (10, -36, 3)]
PALACE = (18, -29, 46, -8)   # u0 v0 u1 v1：城里的宫城
bend = lambda u, v: (u + 2.4 * np.sin(v * .09 + 1) + 1.2 * np.sin(v * .23), v + 2.2 * np.sin(u * .07) + 1.1 * np.sin(u * .19 + 2))


def inside(u, v, shrink=0.):  # 到城墙的距离，城里为正
    u, v = np.asarray(u, float), np.asarray(v, float); odd = np.zeros(u.shape, bool); d = np.full(u.shape, 1e9)
    for (ax, ay), (bx, by) in zip(WALL, WALL[1:] + WALL[:1]):
        ex, ey = bx - ax, by - ay; t = np.clip(((u - ax) * ex + (v - ay) * ey) / (ex * ex + ey * ey), 0, 1); d = np.minimum(d, np.hypot(u - ax - t * ex, v - ay - t * ey))
        odd ^= ((ay > v) != (by > v)) & (u < (bx - ax) * (v - ay) / (by - ay + 1e-9) + ax)
    return np.where(odd, d, -d) - shrink


MAIN_U, MAIN_V = 8., 5.; LANES_U = [-50, -37, -23, -9, 21, 34, 48]; LANES_V = [-26, -15, -5, 15, 25]
def street(u, v):  # 离最近的街（宽）和巷（窄）多远
    a, b = bend(u, v); main = np.minimum(abs(a - MAIN_U), abs(b - MAIN_V)); lane = np.minimum.reduce([abs(a - k) for k in LANES_U] + [abs(b - k) for k in LANES_V]); return main, lane


def town():
    homes, trees = [], []; taken = []
    u0, v0, u1, v1 = PALACE
    for u, v, w, d, h, k in [(32, -19, 7.5, 4.6, 8.6, 3), (24, -25, 3.6, 2.7, 6.2, 3), (40, -25, 3.6, 2.7, 6.2, 3), (24, -13, 3.2, 2.4, 5, 2), (40.5, -13, 3.2, 2.4, 5, 2), (32, -10.4, 2.6, 1.6, 5.4, 2)]:
        homes.append((u, v, w, d, h, 0., k)); taken.append((u, v, max(w, d)))
    for _ in range(15000):
        u, v = rng.uniform(-64, 63), rng.uniform(-37, 38)
        if inside(u, v) < 3.4 or u0 - 1 < u < u1 + 1 and v0 - 1 < v < v1 + 1: continue
        main, lane = street(u, v); big = rng.random() < (.42 if main < 7 else .14); w, d = (rng.uniform(2.3, 3.4), rng.uniform(1.7, 2.3)) if big else (rng.uniform(1.15, 2.1), rng.uniform(1.0, 1.55))
        if rng.random() < .4: w, d = d, w
        r = np.hypot(w, d) * .72
        if main < 1.7 + r * .9 or lane < .5 + r * .85 or any(abs(u - a) < (r + c) * .86 and abs(v - b) < (r + c) * .86 for a, b, c in taken): continue
        k = rng.choice([0, 1, 2, 3], p=[.05, .2, .3, .45] if big else [.34, .46, .2, 0]); h = rng.uniform(4.2, 6.4) if big else rng.uniform(2.1, 3.4)
        homes.append((u, v, w, d, h, rng.uniform(-.09, .09) + .1 * np.sin(u * .07), int(k))); taken.append((u, v, r))
    for u, v in [(MAIN_U + e * 2.6, t) for t in np.arange(-32, 35, 5.2) for e in (-1, 1)] + [(t, MAIN_V + e * 2.6) for t in np.arange(-60, 60, 5.2) for e in (-1, 1)]:  # 「羯尼迦树遍诸蹊径，花含殊馥，色烂黄金」
        a, b = bend(u, v); p, q = 2 * u - a, 2 * v - b
        if inside(p, q) > 3 and not (u0 < p < u1 and v0 < q < v1): trees.append((*world(p, q), rng.uniform(1.1, 1.7), 1))
    for _ in range(4000):
        u, v = rng.uniform(-62, 62), rng.uniform(-36, 37); m, l = street(u, v)
        if inside(u, v) < 2.5 or m < 2 or l < 1 or any(abs(u - a) < c + .7 and abs(v - b) < c + .7 for a, b, c in taken) or len(trees) > 230: continue
        trees.append((*world(u, v), rng.uniform(.9, 2), int(rng.random() < .16))); taken.append((u, v, 1.6))
    return homes, trees


# ---------- 颜色：反照率 × 早晨的光。线性，最后转 sRGB ----------
SUNLIGHT, SKYLIGHT = np.array([2.35, 1.86, 1.28]), np.array([.36, .47, .66])
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
C = lambda *v: np.array(v)[None, :]


def lay():  # 地上和高低有关的量，一米一格
    h, out = mountains(); gz, gx = np.gradient(h); tan = SUN[1] / np.hypot(SUN[0], SUN[2]); ux, uz = SUN[0] / np.hypot(SUN[0], SUN[2]), SUN[2] / np.hypot(SUN[0], SUN[2]); block = np.full_like(h, -9.); r, c = np.mgrid[0:h.shape[0], 0:h.shape[1]]
    small = h[::2, ::2]; rr, cc = np.mgrid[0:small.shape[0], 0:small.shape[1]]; lit = np.full_like(small, -9.)
    for t in np.r_[np.arange(2, 30, 2.), np.arange(30, 200, 5.)]: lit = np.maximum(lit, (nd.map_coordinates(small, [rr + uz * t / 2, cc + ux * t / 2], order=1, mode='nearest') - small - t * tan) / (1 + t * .045))
    vis = nd.zoom(1 - smooth(-.5, .8, lit), 2, order=1)[:h.shape[0], :h.shape[1]]; vis = np.pad(vis, ((0, h.shape[0] - vis.shape[0]), (0, h.shape[1] - vis.shape[1])), 'edge')
    dip = sum(k * (nd.gaussian_filter(h, s) - h) / s for s, k in ((3, .9), (9, .8), (24, .6))); return h, out, gx, gz, vis, dip


def shade(x, z, F, town_maps, cast):
    h, out, gx, gz, vis, dip = F; at = lambda a: nd.map_coordinates(a, [z + HALF, x + HALF], order=1, mode='nearest'); H, sx, sz, V, D = at(h), at(gx), at(gz), at(vis), at(dip); steep = np.hypot(sx, sz)
    n1, n2, n3 = fbm(x / 34, z / 34, 4, 200), fbm(x / 9, z / 9, 4, 210), fbm(x / 2.2, z / 2.2, 3, 220); up = smooth(2, 14, H)
    grass = mix(C(.235, .21, .08), C(.155, .18, .055), smooth(.35, .65, n1)[:, None]); soil = mix(C(.36, .25, .145), C(.27, .19, .12), n2[:, None]); alb = mix(grass, soil, (smooth(.48, .72, n2 * .7 + n3 * .3) * .8)[:, None])
    strata = .5 + .5 * np.sin(H * 1.5 + 5 * n2 + sx * 2); rock = mix(C(.36, .28, .205), C(.22, .175, .135), (strata * .55 + n3 * .45)[:, None]) * mix(.8, 1.15, n2)[:, None]
    bare = smooth(1.02, 1.5, steep + .8 * (n2 - .5) + .3 * (strata - .5)); alb = mix(alb, rock, bare[:, None]); nx, ny, nz = -sx, np.ones_like(H), -sz; dark = np.ones_like(H)
    # 田：谷底，田埂把它分成一块一块
    fu, fv = x * .083 + .25 * np.sin(z * .05), z * .115 + .3 * np.sin(x * .043); e, _, _, who, e2 = cells(fu, fv, 300, jitter=.62); bund = smooth(.03, .09, e2 - e); crop = np.choose((who * 5).astype(int).clip(0, 4), [0, 1, 2, 3, 4])
    field = np.array([[.34, .29, .075], [.17, .24, .06], [.25, .28, .07], [.38, .27, .12], [.12, .20, .055]])[crop] * (.86 + .28 * noise(fu * 26, fv * 3, 330))[:, None]
    farm = (1 - smooth(.8, 4.5, H + 1)) * smooth(.36, .46, fbm(x / 80, z / 80, 2, 320)) * smooth(26, 40, out_of(x, z)); alb = mix(alb, mix(C(.21, .2, .07), field, bund[:, None]), farm[:, None])
    # 树：成片的林子和空着的草坡、岩坡一大块一大块分开，沟里是林、脊上空；山坡上（calm）林子连成一片，只有很淡的起伏，不一点一点；谷里才看得出一棵一棵
    calm = smooth(3, 12, H); big = .6 * fbm(x / 85, z / 85, 3, 205) + .4 * fbm(x / 30, z / 30, 3, 207); wood = smooth(.47, .56, big + .30 * D * calm + .02 * calm - .10 * bare)
    cover = np.clip(mix(.16, .98, wood) - .5 * bare, 0, 1) * mix(.30, 1, up) * (1 - farm * .93); green = mix(C(.100, .135, .045), C(.150, .175, .058), smooth(.36, .64, n1)[:, None]); alb = mix(alb, green * (.90 + .2 * n3)[:, None], (wood * mix(.45, 1, calm) * (1 - .8 * bare) * (1 - farm))[:, None])
    for size, seed, k in ((4.6, 400, 1.), (3.3, 440, .95), (2.4, 480, .8)):
        d, dx, dz, who, _ = cells(x / size, z / size, seed); has = who < cover * k; lum = .62 * (.7 + .5 * noise(who * 99, who * 57, 7)); edge = d + .22 * (noise(x * 1.6, z * 1.6, seed + 3) - .5); crown = has & (edge < lum * .72); q = np.clip(edge / (lum * .72), 0, 1); a, b = dx / (lum * .72), dz / (lum * .72)
        fall = np.hypot(dx + .34 * SUN[0], dz + .34 * SUN[2]); dark = np.where(has & ~crown, np.minimum(dark, mix(.42, .84, calm) + mix(.58, .16, calm) * smooth(lum * .5, lum * 1.1, fall)), dark)
        leaf = np.stack([np.interp(who / np.maximum(cover * k, .01), [0, .3, .6, .9, .96, 1], v) for v in ([.080, .10, .13, .16, .19, .34], [.125, .15, .170, .185, .20, .235], [.036, .04, .045, .05, .052, .05])], 1) * (.72 + .56 * noise(x * 2.3, z * 2.3, seed + 6))[:, None]
        leaf = mix(leaf, green * (.93 + .14 * who)[:, None], (.85 * calm)[:, None]); alb = np.where(crown[:, None], leaf, alb); top = np.sqrt(np.maximum(1 - q * q, .02)); nx, ny, nz = np.where(crown, a * mix(1.15, .26, calm) + nx * mix(.4, 1, calm), nx), np.where(crown, mix(top, 1, calm), ny), np.where(crown, b * mix(1.15, .26, calm) + nz * mix(.4, 1, calm), nz); dark = np.where(crown, mix(1, mix(.62, .90, calm), q ** 3), dark)
    dark = dark * nd.map_coordinates(cast, [(z + HALF) * 2, (x + HALF) * 2], order=1, mode='nearest')
    # 路：从城门出去；东门到山脚，西门到「峡径」，北门到「山门」
    for pts in ([(-87, 36), (-74, 48), (-52, 60), (-32, 54)], [(-217, 24), (-270, 22), (-330, 40), (-420, 0)], [(-139, -9), (-150, -60), (-172, -110), (-186, -200), (-170, -330)], [(-147, 66), (-150, 110), (-168, 150), (-178, 260)]):
        w = 1.5 + 1 * (n2 - .5); d = np.min([(lambda t: np.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)))(np.clip(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1)) for (ax, az), (bx, bz) in zip(pts, pts[1:])], 0); k = 1 - smooth(w, w + .8, d + 1.2 * (n3 - .5)); k = k * (1 - smooth(3, 8, H)); alb = mix(alb, C(.46, .335, .20) * (.85 + .3 * n3)[:, None], k[:, None]); dark = mix(dark, 1, k)
    # 「温泉、凉池皆悉清净」
    for px, pz, pr in ((-118, 82, 8), (-196, -26, 7), (-236, 62, 9), (-96, -26, 5)):
        d = np.hypot((x - px) / 1.5, z - pz) / pr + .3 * (n2 - .5); k = 1 - smooth(.94, 1, d); alb = mix(mix(alb, C(.16, .15, .07), (1 - smooth(1, 1.25, d))[:, None]), C(.17, .29, .33), k[:, None]); nx, ny, nz = nx * (1 - k), mix(ny, 1, k), nz * (1 - k); dark = mix(dark, 1, k)
    # 城里：街巷的土、院子、屋和墙落下的影子
    u, v = local(x, z); dw = inside(u, v); m = dw > -1; main, lane = street(u, v); dirt = mix(C(.40, .29, .185), C(.31, .23, .145), n3[:, None]); way = 1 - smooth(1.7, 2.2, main) * smooth(.55, .95, lane); pave = mix(dirt, C(.52, .39, .26) * (.9 + .2 * n3)[:, None], way[:, None])
    moat = (dw < -2.2) & (dw > -5.6); k = smooth(-1.2, -.6, dw)[:, None]; alb = mix(alb, pave, k); alb = np.where(moat[:, None], mix(C(.15, .24, .26), C(.18, .17, .08), smooth(1.1, 1.7, abs(dw + 3.9))[:, None]), alb)
    for gu, gv, side in GATES: k = (abs((v - gv) if side % 2 == 0 else (u - gu)) < 1.7) & (dw < 0) & (dw > -7) & (np.hypot(u - gu, v - gv) < 9); alb = np.where(k[:, None], C(.46, .335, .2), alb)
    sh, amb = town_maps; pick = lambda a: nd.map_coordinates(a, [(v + 46) * 4, (u + 76) * 4], order=1, mode='constant', cval=1); flat = (dw > -7)[:, None]; nx, nz = np.where(flat[:, 0], 0, nx), np.where(flat[:, 0], 0, nz); ny = np.where(flat[:, 0], 1, ny); dark = np.where(flat[:, 0], pick(amb), dark); V = V * pick(sh)
    l = np.sqrt(nx * nx + ny * ny + nz * nz); lamb = np.clip((nx * SUN[0] + ny * SUN[1] + nz * SUN[2]) / l, 0, 1) * V * np.clip(dark * 1.25 - .2, 0, 1); ao = np.clip(1 - D * .62, .35, 1.12) * mix(.55, 1, dark) * (.72 + .28 * ny / l); return alb * (lamb[:, None] * SUNLIGHT + ao[:, None] * SKYLIGHT + (.10 * ao)[:, None] * C(1.1, .8, .5))


out_of = lambda x, z: np.hypot(x - np.clip(x, -77, 77), z - np.clip(z, -77, 77))


def town_maps(homes, trees):  # 城里 25 厘米一格的高低，照太阳方向走一遍得影子，糊一糊得屋脚的暗
    vv, uu = np.mgrid[-46:46:.25, -76:76:.25]; top = np.zeros_like(uu)
    for u, v, w, d, h, a, k in homes:
        ca, sa = np.cos(a), np.sin(a); p, q = (uu - u) * ca + (vv - v) * sa, (vv - v) * ca - (uu - u) * sa; top = np.where((abs(p) < w) & (abs(q) < d), np.maximum(top, h), top)
    dw = inside(uu, vv); top = np.where(abs(dw) < .8, np.maximum(top, 4.2), top); u0, v0, u1, v1 = PALACE; e = np.minimum(np.minimum(uu - u0, u1 - uu), np.minimum(vv - v0, v1 - vv)); top = np.where(abs(e) < .35, np.maximum(top, 2.6), top)
    for x, z, s, _ in trees: u, v = local(x, z); top = np.where(np.hypot(uu - u, vv - v) < s * .9, np.maximum(top, s * 1.6), top)
    ca, sa = np.cos(CITY['a']), np.sin(CITY['a']); su, sv = SUN[0] * ca + SUN[2] * sa, SUN[2] * ca - SUN[0] * sa; f = np.hypot(su, sv); r, c = np.mgrid[0:top.shape[0], 0:top.shape[1]]; over = np.full(top.shape, -9.)
    for t in np.arange(.25, 16, .25): over = np.maximum(over, nd.map_coordinates(top, [r + sv / f * t * 4, c + su / f * t * 4], order=1, mode='constant') - t * SUN[1] / f)
    return nd.gaussian_filter(1 - smooth(-.1, .25, over), .8), np.clip(1.06 - .30 * nd.gaussian_filter(np.minimum(top, 4), 3.2), .3, 1)


NA, NR = 360, 36
def skin(h):  # 网页上那张低模：每个角的高，和照它内插的高（树要站在低模上）
    r = R0 * (R1 / R0) ** (np.arange(NR + 1) / NR); b = np.arange(NA) / NA * 2 * np.pi; h = nd.map_coordinates(nd.gaussian_filter(h, 1.2), [np.outer(r, np.cos(b)) + HALF, np.outer(r, np.sin(b)) + HALF], order=1, mode='nearest'); w = np.pad(h, ((0, 0), (0, 1)), 'wrap')
    return h, lambda x, z: float(nd.map_coordinates(w, [[np.log(np.hypot(x, z) / R0) / np.log(R1 / R0) * NR], [np.arctan2(x, z) % (2 * np.pi) / (2 * np.pi) * NA]], order=1)[0])


def woods(F, grid):  # 谷里和近坡上的树：真的有形体，衬出城和田的大小
    grove = []
    for _ in range(9000):
        t, d = rng.uniform(0, 2 * np.pi), R0 * (R1 / R0) ** rng.uniform(.03, .75); x, z = d * np.sin(t), d * np.cos(t); u, v = local(x, z); i, j = int(round(z)) + HALF, int(round(x)) + HALF; y = grid(x, z)
        near_city = np.hypot(u / 90, v / 62); want = (.5 if y > 3 else .16 + .5 * (fbm(np.array([x / 17]), np.array([z / 17]), 2, 77)[0] > .56)) * (1.5 if near_city < 1.5 else .7)
        if inside(u, v) > -7.5 or out_of(x, z) < 1.5 or rng.random() > want or abs(F[2][i, j]) + abs(F[3][i, j]) > 1.2 or any(np.hypot(x - g[0], z - g[2]) < 2.3 for g in grove[-260:]) or len(grove) >= 760: continue
        grove.append((x, y, z, rng.uniform(1.5, 2.9), int(rng.random() < .07)))
    return grove


def save(img, name, q): p = TEX / name; img.save(p, quality=q, method=6); print(name, img.size, round(p.stat().st_size / 1024), 'KB')


def land():
    F = lay(); h, grid = skin(F[0]); grove = woods(F, grid); cast = np.ones((HALF * 4, HALF * 4), np.float32)
    for x, y, z, s, _ in grove:  # 谷里每棵树在地上的影子
        i, j = int((z + HALF) * 2), int((x + HALF) * 2); b, a = np.mgrid[i - 16:i + 17, j - 16:j + 17]; p, q = a / 2 - HALF - x, b / 2 - HALF - z; f = 1.3 * s / SUN[1]; k = np.min([np.hypot(p + SUN[0] * f * t, q + SUN[2] * f * t) for t in (.35, .7, 1)], 0); cast[b, a] = np.minimum(cast[b, a], .22 + .78 * smooth(s * .7, s * 1.15, k))
    homes, trees = town(); maps = town_maps(homes, trees); W, H, S = 3072, 864, 2; a = (np.arange(W * S) + .5) / (W * S) * 2 * np.pi; rows = []
    for j in range(H):
        r = R0 * (R1 / R0) ** ((np.arange(S) + .5 + j * S) / (H * S)); x, z = np.outer(r, np.sin(a)).ravel(), np.outer(r, np.cos(a)).ravel(); rows.append(shade(x, z, F, maps, cast).reshape(S, W, S, 3).mean((0, 2)))
        if j % 200 == 0: print('land', j, flush=True)
    a = srgb(np.clip(np.stack(rows), 0, 1)); far = smooth(.55, 1, np.arange(H) / H)[:, None, None]; a = mix(a, nd.gaussian_filter(a, (1.1, 1.1, 0), mode=('nearest', 'wrap', 'nearest')), far)  # 远的在雾里，细碎的不用存
    img = Image.fromarray((a * 255 + .5).astype(np.uint8)); img.save(ROOT / 'land-raw.png') if '--raw' in sys.argv else None
    save(img, 'gijjhakuta-land.webp', 54); save(img.resize((1536, 432), Image.LANCZOS), 'gijjhakuta-land-low.webp', 50)
    pack = lambda a, k: base64.b64encode(np.round(np.array(a, float) * k).astype('<i2').tobytes()).decode()
    data = dict(rings=[R0, R1, NA, NR], land=pack(h.ravel(), 100), city=CITY, wall=WALL, gates=GATES, palace=PALACE, homes=pack(homes, 100), trees=pack([(x, CITY['y'], z, s, k) for x, z, s, k in trees] + grove, 50))
    (ROOT / 'public/scene3d/gijjhakuta-far-data.js').write_text('// art/vista/gijjhakuta.py 写的，不要手改：远山的高低、王舍城每间屋、谷里的树（docs/sutra/places/gijjhakuta.md）\nexport default ' + json.dumps(data, separators=(',', ':')) + ';\n', encoding='utf8', newline='\n')
    print('屋', len(homes), '树', len(trees), len(grove), '高', h.max())


# ---------- 石、土的细纹（重复铺）。石：红 = 高低（裂纹最低），绿 = 很淡的细粒，蓝 = 大块的起伏；没有斑点，重复铺也认不出来。土：红 = 高低，绿 = 深浅，蓝 = 落叶 ----------
def cracks(n, seed):  # 少数几条裂纹：弯弯曲曲、时粗时细、会断，四边接得上
    k = 4; im = Image.new('L', (n * k, n * k), 0); d = ImageDraw.Draw(im); r = np.random.default_rng(seed)
    for a0, steps, w0 in ((.35, 74, 2.3), (2.0, 46, 1.7), (1.1, 26, 1.2), (2.7, 22, 1.1), (.1, 16, 1.)):
        x, y = r.uniform(0, n, 2); a = a0; w = w0; kids = []
        for q in range(steps):
            a += r.normal(0, .30) + .12 * (a0 - a); l = r.uniform(4, 11); u, v = x + l * np.cos(a), y + l * np.sin(a); t = w * min(1, q / 6 + .25, (steps - q) / 9) * r.uniform(.6, 1.25)
            if r.random() > .06:
                for ox in (-n, 0, n):
                    for oy in (-n, 0, n): d.line([(x + ox) * k, (y + oy) * k, (u + ox) * k, (v + oy) * k], fill=255, width=max(1, round(t * k)))
            x, y = u % n, v % n
    return np.asarray(im.resize((n, n), Image.LANCZOS), float) / 255


def tiles():
    n = 512; y, x = np.mgrid[0:n, 0:n] / n; w = .5 * (fbm(x * 4, y * 4, 4, 500, 4) - .5); level = lambda a, k=.17: np.clip(.5 + (a - a.mean()) / a.std() * k, 0, 1)
    def tile_cells(sx, sy, seed, warp=1.):  # 两个方向格数不同也接得上
        px, py = x * sx + w * warp, y * sy + w * warp; i, j = np.floor(px), np.floor(py); b = np.full(x.shape, 9.); s = b.copy(); who = np.zeros(x.shape)
        for a in (-1, 0, 1):
            for c in (-1, 0, 1):
                ci, cj = i + a, j + c; d = np.hypot(px - ci - .5 - .8 * (lattice(ci % sx, cj % sy, seed) - .5), py - cj - .5 - .8 * (lattice(ci % sx, cj % sy, seed + 5) - .5)); m = d < b; s = np.where(m, b, np.minimum(s, d)); b = np.where(m, d, b); who = np.where(m, lattice(ci % sx, cj % sy, seed + 9), who)
        return b, s - b, who
    def chips(k, seed, bend):  # 敲过、裂过的面：一片一片小平面，各朝各的方向，交界处是棱
        _, dx, dy, who, _ = cells(x * k + w * bend + .10 * fbm(x * 12, y * 12, 3, seed + 3, 12), y * k - w * bend, seed, k); return dx * np.cos(who * 6.283) + dy * np.sin(who * 6.283)
    facet = nd.gaussian_filter(.62 * chips(3, 810, 1.6) + .30 * chips(7, 820, 2.2), 1.3, mode='wrap'); body = fbm(x * 3 + w * 1.2, y * 3 - w * 1.2, 5, 570, 3, .40); chipped = fbm(x * 5 + 2 * w, y * 5 + 2 * w, 3, 575, 5, .42); ledge = abs(chipped - .5) * 2; grain = fbm(x * 64, y * 64, 3, 560, 64); crack = np.clip(cracks(n, 11) * 1.15, 0, 1); crack = np.maximum(crack, .32 * nd.gaussian_filter(crack, 2.2, mode='wrap'))
    high = level(body + .40 * ledge + .42 * facet + .010 * grain, .17); sand = nd.gaussian_filter(np.random.default_rng(77).normal(size=(n, n)), .75, mode='wrap'); high = (nd.gaussian_filter(high, .9, mode='wrap') + .016 * sand / sand.std()) * (1 - crack); high = np.clip(high, .20 * (1 - crack), 1); tone = level(fbm(x * 40, y * 40, 4, 590, 40, .7), .16); slow = level(fbm(x * 3, y * 3, 6, 600, 3, .5), .19)
    save(Image.fromarray((np.stack([high, tone, slow], -1) * 255).astype(np.uint8)), 'gijjhakuta-rock.webp', 88)
    clod = fbm(x * 9, y * 9, 6, 700, 9, .6); peb, pg, pw = tile_cells(22, 22, 710, 1.); stone = (pw > .72) * smooth(.42, .1, peb); high = .45 * clod + .5 * stone; tone = fbm(x * 5, y * 5, 5, 720, 5); im = Image.new('L', (n, n), 0); blades = Image.new('L', (n, n), 60); rr = np.random.default_rng(9); dr, db = ImageDraw.Draw(im), ImageDraw.Draw(blades)
    for _ in range(5200):  # 草叶，四边接得上
        a, b, t, l, k = rr.uniform(0, n), rr.uniform(0, n), rr.uniform(0, 6.3), rr.uniform(7, 19), int(rr.uniform(70, 235))
        for ox in (-n, 0, n):
            for oy in (-n, 0, n): db.line([a + ox, b + oy, a + ox + l * np.cos(t), b + oy + l * np.sin(t)], fill=k, width=2)
    for _ in range(330):  # 落叶
        a, b, t, l = rr.uniform(0, n), rr.uniform(0, n), rr.uniform(0, 6.3), rr.uniform(4, 8); p = [(l * c, l * s * .42) for c, s in ((-1, 0), (-.3, .9), (.5, .7), (1.15, 0), (.5, -.7), (-.3, -.9))]
        for ox in (-n, 0, n):
            for oy in (-n, 0, n): dr.polygon([(a + ox + u * np.cos(t) - v * np.sin(t), b + oy + u * np.sin(t) + v * np.cos(t)) for u, v in p], fill=int(rr.uniform(130, 255)))
    grass = np.asarray(blades.filter(ImageFilter.GaussianBlur(.6)), float) / 255; img = np.stack([level(high), level(.45 * tone + .55 * grass), np.asarray(im.filter(ImageFilter.GaussianBlur(.5)), float) / 255], -1); save(Image.fromarray((img * 255).astype(np.uint8)), 'gijjhakuta-earth.webp', 66)


# ---------- 城的屋墙、屋顶：1024×512，八列两行 ----------
def city():
    K = 4; im = Image.new('RGB', (1024 * K, 512 * K)); g = ImageDraw.Draw(im); rr = np.random.default_rng(3); jit = lambda c, a=.08: (lambda k: tuple(int(np.clip(v * k, 0, 255)) for v in c))(1 + rr.uniform(-a, a)); box = lambda x0, y0, x1, y1, c: x1 > x0 and y1 > y0 and g.rectangle([x0 * K, y0 * K, x1 * K, y1 * K], fill=c)
    plaster = [(222, 194, 152), (206, 160, 112), (232, 214, 182), (190, 138, 96), (214, 176, 128), (226, 186, 134), (198, 150, 108), (236, 222, 196)]; wood = (92, 58, 36)
    for c in range(8):  # 上排：一间屋的一面，两层
        X0 = c * 128; box(X0, 0, X0 + 128, 256, plaster[c]); brick = c in (3, 6)
        if brick:
            for r in range(0, 256, 7):
                for q in range(-1, 10): box(X0 + max(0, q * 15 + (r // 7 % 2) * 7), r, X0 + min(127, q * 15 + (r // 7 % 2) * 7 + 13.6), r + 5.8, jit((186, 122, 82), .1))
        for f in (0, 1):  # f = 0 楼上
            y = 14 + f * 126; box(X0, y + 112, X0 + 128, y + 119, wood); box(X0, y + 119, X0 + 128, y + 122, (60, 40, 28))
            for q in range(4 if c % 2 else 3):
                w = 128 / (4 if c % 2 else 3); a = X0 + q * w + w * .27; b = X0 + (q + 1) * w - w * .27; door = f == 1 and q == (c * 5) % 3; t = y + (34 if not door else 30); s = y + (84 if not door else 111); box(a - 3, t - 3, b + 3, s + 3, wood); g.pieslice([(a - 3) * K, (t - 14) * K, (b + 3) * K, (t + 14) * K], 180, 360, fill=wood); box(a, t, b, s, (42, 28, 24)); g.pieslice([a * K, (t - 10) * K, b * K, (t + 10) * K], 180, 360, fill=(42, 28, 24))
                if not door:
                    for m in np.arange(a + 3, b, 4.6): box(m, t - 4, m + 1.4, s, (138, 94, 60))
            if f == 0 and c % 3 != 1:
                for m in range(0, 128, 6): box(X0 + m, y + 92, X0 + m + 2, y + 112, (128, 84, 52))
                box(X0, y + 90, X0 + 128, y + 93.5, (146, 98, 62))
    for c in range(8):  # 下排：瓦、草、平顶、瓦、城墙、城门、叶、木
        X0 = c * 128; Y0 = 256
        if c in (0, 3):
            for r in range(0, 256, 13):
                for q in range(0, 128, 8): col = jit((166, 108, 76) if c == 0 else (148, 106, 78), .16); box(X0 + q, Y0 + r, X0 + q + 6.4, Y0 + r + 11, col); box(X0 + q + 6.4, Y0 + r, X0 + q + 8, Y0 + r + 13, (92, 50, 36)); box(X0 + q, Y0 + r + 11, X0 + q + 8, Y0 + r + 13, (104, 56, 38))
        elif c == 1:
            box(X0, Y0, X0 + 128, 512, (158, 126, 78))
            for _ in range(5200): a, b, l = rr.uniform(0, 128), rr.uniform(0, 256), rr.uniform(8, 26); g.line([(X0 + a) * K, (Y0 + b) * K, (X0 + min(127.9, max(0, a + rr.uniform(-2, 2)))) * K, min(511.9, Y0 + b + l) * K], fill=jit((172, 138, 84), .3), width=K)
            for r in range(30, 256, 52): box(X0, Y0 + r, X0 + 128, Y0 + r + 3, (98, 72, 44))
        elif c == 2:
            box(X0, Y0, X0 + 128, 512, (206, 184, 150)); box(X0 + 9, Y0 + 14, X0 + 119, 498, (150, 122, 92)); box(X0 + 15, Y0 + 34, X0 + 119, 498, (212, 184, 144)); box(X0 + 70, Y0 + 90, X0 + 104, Y0 + 140, (120, 86, 60))
        elif c == 4:
            box(X0, Y0, X0 + 128, 512, (112, 92, 72))  # 大小不一的石块垒的
            for r in range(0, 256, 6):
                q = -rr.uniform(0, 9)
                while q < 128: w = rr.uniform(5, 14); box(X0 + max(0, q), Y0 + r, X0 + min(127.9, q + w - .9), Y0 + r + 5.2, jit((182, 156, 124), .17)); q += w
        elif c == 5:
            box(X0, Y0, X0 + 128, 512, (196, 144, 100)); box(X0 + 26, Y0 + 60, X0 + 102, 512, wood); g.pieslice([(X0 + 26) * K, (Y0 + 22) * K, (X0 + 102) * K, (Y0 + 98) * K], 180, 360, fill=wood); box(X0 + 34, Y0 + 60, X0 + 94, 512, (30, 21, 19)); g.pieslice([(X0 + 34) * K, (Y0 + 30) * K, (X0 + 94) * K, (Y0 + 90) * K], 180, 360, fill=(30, 21, 19))
        elif c == 6:
            box(X0, Y0, X0 + 128, 512, (60, 82, 30))
            for _ in range(2600): a, b, s = rr.uniform(0, 128), rr.uniform(0, 256), rr.uniform(3, 7); k = rr.uniform(.7, 1.75); g.ellipse([max(X0, X0 + a - s) * K, max(Y0, Y0 + b - s * .6) * K, min(X0 + 127.9, X0 + a + s) * K, min(511.9, Y0 + b + s * .6) * K], fill=tuple(int(v * k) for v in (76, 98, 38)))
        else:
            for q in range(0, 128, 9): box(X0 + q, Y0, X0 + q + 8, 512, jit((124, 82, 52), .15)); box(X0 + q + 8, Y0, X0 + q + 9, 512, (62, 40, 28))
    a = np.asarray(im.resize((1024, 512), Image.LANCZOS), float); yy, xx = np.mgrid[0:512, 0:1024]; dirt = fbm(xx / 30., yy / 30., 5, 800); streak = fbm(xx / 5., yy / 70., 3, 810); a *= (.80 + .28 * dirt + .14 * streak)[..., None]; v = yy / 256.; face = v < 1; a *= np.where(face, mix(.74, 1, smooth(0, .1, v)) * mix(.76, 1, smooth(1, .86, v)), 1)[..., None]
    save(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), 'gijjhakuta-city.webp', 72)


if __name__ == '__main__':
    for k, f in (('tiles', tiles), ('city', city), ('land', land)):
        if WHAT in ('all', k): f()
