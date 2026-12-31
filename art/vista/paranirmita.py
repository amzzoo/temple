# 静山寺 · 他化自在天的远景构件和烘焙（#716）。零件、灯光、打包用忉利天那一套（kit.py、stage.py、pack.py，#718）。
#   blender -b --python paranirmita.py -- <输出文件夹> [采样 64] [只做这几件,逗号分开]
#   python pack.py <输出文件夹> <网站根目录> paranirmita-vista 2048x2048
# 印度佛教样式：马蹄形的支提拱一层套一层、叠涩檐、覆钵、相轮；不要尖拱、不要葱头顶。全部是设计，经文没有写宫殿的样子。
# x 向东，y 向北（离访客远），z 向上，单位米。SPEC 里 gable = [半宽, 底, 圆心最低, 拱顶, 正面往前多少, 筒拱往后多深, 横的位置]，网页的 paranirmita-far.js 自己画。
import sys, os, math, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
bpy.ops.wm.read_factory_settings(use_empty=True)
import kit as K, stage as S
argv = sys.argv[sys.argv.index('--') + 1:]; out = argv[0]; spp = int(argv[1]) if len(argv) > 1 else 64; only = set(argv[2].split(',')) if len(argv) > 2 else None
os.makedirs(out, exist_ok=True); K.materials(); S.gpu(spp); S.sky(); scene = bpy.context.scene
for e, c in zip(sorted(scene.world.node_tree.nodes['Color Ramp'].color_ramp.elements, key=lambda e: e.position), ((.62, .42, .32), (.95, .76, .56), (1., .88, .72), (.55, .58, .80), (.16, .22, .50))): e.color = (*c, 1)  # 天边暖金，往上淡紫，天顶紫绀
for n, h, kw in (('ivory', 0xf6ead4, dict(rough=.45, sss=.15, vary=.1, coat=.2)), ('indigo', 0x24336c, dict(rough=.45, coat=.15, vary=.2)), ('maga', 0xb97a5e, dict(rough=.4, coat=.4, vary=.14)), ('rose', 0xe0b09a, dict(rough=.45, coat=.2, vary=.12)), ('crimson', 0xa23a4c, dict(rough=.35, coat=.5)), ('glow', 0xffdca6, dict(rough=.5, glow=1.5, glow_hex=0xffc47c)),
                 ('green', 0x3f6b48, dict(rough=.6, vary=.4, scale=.9)), ('green2', 0x587f4a, dict(rough=.6, vary=.4, scale=.9)), ('bark', 0x7a5236, dict(rough=.8)), ('dusk', 0x6a6488, dict(rough=.6, vary=.1)), ('dusk2', 0x8d7f9a, dict(rough=.6, vary=.1)), ('dusklamp', 0xe0b090, dict(glow=.5, glow_hex=0xd09a78)),
                 ('crag', 0x9a8ca0, dict(rough=.6, vary=.3, scale=.06)), ('crag2', 0x7f93ab, dict(rough=.55, vary=.3, scale=.06)), ('crag3', 0xa98f8a, dict(rough=.55, vary=.3, scale=.06)), ('mirror', 0x86abc4, dict(rough=.36, coat=.3, vary=.3, scale=.035)), ('mirror2', 0xbf9ea6, dict(rough=.36, coat=.3, vary=.3, scale=.035))): K.material(n, h, **kw)
Mesh, SPEC, TUCK = K.Mesh, K.SPEC, .42

def arch(half, y0, y1, top, n=14, tuck=TUCK):  # 和网页的 arch() 同一条线
    c = max(y1, top - half * 1.04); ry = top - c; b = min(tuck, math.asin(min(1, max(0, (c - y0) / ry * .9))))
    L = [(-half * math.cos(b), y0)] + [(0. if i == n else -half * math.cos(-b + (math.pi / 2 + b) * i / n), c + ry * math.sin(-b + (math.pi / 2 + b) * i / n)) for i in range(n + 1)]
    return np.array(L + [(-x, y) for x, y in L[:-1][::-1]])
def strip(m, a, ya, b, yb, mat):  # 两条拱线之间的一条面
    P = np.stack([np.stack([a[:, 0], np.full(len(a), ya), a[:, 1]], -1), np.stack([b[:, 0], np.full(len(b), yb), b[:, 1]], -1)]); m.grid(P, mat, False)
def even(p, n):  # 拱上平均 n 个点和朝外的方向
    p = p[1:-1]; d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; s = (np.arange(n) + .5) / n * d[-1]; return np.stack([np.interp(s, d, p[:, 0]), np.interp(s, d, p[:, 1])], -1)
SKIN = (('ivory', 'petal'), ('indigo', 'bead'), ('gold', None), ('maga', 'petal'), ('ivory', 'bead'), ('gold2', None))
def gable(m, name, x, y, z0, half, y1, top, back, rings=5, depth=1., petals=True):
    """层层往里收的圆拱，外沿一圈莲瓣。y 是正面往前多少；筒拱往后到 back"""
    off = np.array([x, 0]); A = [arch(half * (1 - .15 * i), z0, y1, z0 + (top - z0) * (1 - .13 * i)) + off for i in range(rings)]; w = half * .15
    for i in range(rings - 1):
        mat, how = SKIN[i % 6]; f = -y + i * depth; strip(m, A[i], f, A[i + 1], f, mat); strip(m, A[i + 1], f, A[i + 1], f + depth, 'maga' if mat == 'indigo' else mat); m.tube([(p[0], f - .05, p[1]) for p in A[i + 1]], w * .09, 'gold', 5)
        cy = max(y1, top - half * 1.04)
        if how == 'petal':
            for p in even((A[i] + A[i + 1]) / 2, max(9, round(half * 4 / w / 1.05))): a = math.atan2(p[1] - cy, p[0] - x); u, v = np.array([math.cos(a), 0, math.sin(a)]), np.array([-math.sin(a), 0, math.cos(a)]); c = np.array([p[0], f, p[1]]) - u * w * .4; t = np.array([0, -w * .16, 0]); q = c + u * w * .45 + t; m.raw([c, c + u * w * .42 + v * w * .4, q, c + u * w * .42 - v * w * .4, c + u * w * .84], [(0, 2, 1, 1), (0, 3, 2, 2), (1, 2, 4, 4), (2, 3, 4, 4)], 'rose' if mat == 'ivory' else 'gold2')
        elif how:
            for j, p in enumerate(even((A[i] + A[i + 1]) / 2, max(9, round(half * 4 / w / 1.2)))): r = w * (.3 if j % 2 else .22); m.lathe(p[0], f, [(.01, p[1] - r), (r * .8, p[1] - r * .5), (r * .8, p[1] + r * .5), (.01, p[1] + r)], ('gold', 'crimson', 'gold', 'crystal')[j % 4], 6)
    f = -y + (rings - 1) * depth; n = len(A[-1]) // 2; L = A[-1]; m.grid(np.stack([np.stack([L[:n + 1, 0], np.full(n + 1, f), L[:n + 1, 1]], -1), np.stack([L[::-1][:n + 1, 0], np.full(n + 1, f), L[::-1][:n + 1, 1]], -1)]), 'glow', False)
    o = arch(half * 1.05, z0, y1, top + half * .06) + off; strip(m, A[0], -y - .3, o, -y - .3, 'gold'); strip(m, o, -y - .3, o, back, 'maga')
    if petals:
        k = half * .16; cy = top - half
        for p in even(o, 23): a = math.atan2(p[1] - cy, p[0] - x); u, v = np.array([math.cos(a), 0, math.sin(a)]), np.array([-math.sin(a), 0, math.cos(a)]); c = np.array([p[0], -y - .1, p[1]]); q = c + u * k * .5 - [0, k * .18, 0]; m.raw([c, c + u * k * .5 + v * k * .5, q, c + u * k * .5 - v * k * .5, c + u * k], [(0, 2, 1, 1), (0, 3, 2, 2), (1, 2, 4, 4), (2, 3, 4, 4)], 'gold2')
    spire(m, x, -y + .3, top + half * .1, half * .09, 3); SPEC.setdefault(name, []).append(['gable', half * 1.05, z0, y1, top + half * .06, y, y + back, x])
def spire(m, x, y, z, r, rings=6):  # 方台、相轮、宝珠
    m.box(x - r, y - r, z, x + r, y + r, z + r * .7, 'ivory'); m.box(x - r * 1.3, y - r * 1.3, z + r * .7, x + r * 1.3, y + r * 1.3, z + r, 'gold'); h = z + r
    for i in range(rings): q = r * (1.15 - .75 * i / rings); m.lathe(x, y, [(q * .4, h), (q, h + r * .1), (q, h + r * .24), (q * .4, h + r * .36)], 'gold', 12); h += r * .42
    m.lathe(x, y, [(.01, h - r * .1), (r * .34, h + r * .2), (r * .34, h + r * .5), (.01, h + r * .9)], 'lamp', 8); return h + r * .9
def courses(m, x, y, hx, hy, z, rows):  # 叠涩：一级一级挑出来的方线脚
    for h, o, mat in rows: m.box(x - hx - o, y - hy - o, z, x + hx + o, y + hy + o, z + h, mat, min(h, .5) * .3); z += h
    return z
def eave(m, x, y, hx, hy, z, k=1., small=0):
    n = max(3, int(hx * 2 / (1.7 * k)))
    for i in range(n):
        c = x - hx + (i + .5) * 2 * hx / n
        for j in range(3): m.box(c - .28 * k, y - hy - (.35 + .35 * j) * k, z - (1.2 - .4 * j) * k, c + .28 * k, y - hy, z - (.8 - .4 * j) * k, 'gold')
    z = courses(m, x, y, hx, hy, z, [(.3 * k, .5 * k, 'gold'), (.7 * k, .9 * k, 'ivory'), (.25 * k, 1.3 * k, 'gold'), (1.1 * k, 1.6 * k, 'maga'), (.3 * k, 1.8 * k, 'gold'), (.5 * k, 1. * k, 'ivory')]); s = max(3, int(hx * 2 / (2.6 * k)))
    for i in range(s): c = x - hx + (i + .5) * 2 * hx / s; a = arch(.62 * k, z - 1.95 * k, z - 1.6 * k, z - .7 * k, 6) + [c, 0]; o = arch(.86 * k, z - 1.95 * k, z - 1.6 * k, z - .4 * k, 6) + [c, 0]; strip(m, a, y - hy - 1.95 * k, o, y - hy - 1.95 * k, 'ivory' if i % 2 else 'gold'); m.box(c - .5 * k, y - hy - 1.75 * k, z - 1.95 * k, c + .5 * k, y - hy - 1.7 * k, z - 1. * k, 'glow')
    return z
def niche(m, x, y, z, half, h, lit='glow'):  # 墙上的一座支提龛，两边小柱，里面亮
    a = arch(half, z, z + h * .35, z + h); o = arch(half * 1.2, z, z + h * .35, z + h * 1.09); o2 = arch(half * 1.42, z, z + h * .35, z + h * 1.2); off = np.array([x, 0]); strip(m, a + off, y - .3, o + off, y - .3, 'gold'); strip(m, o + off, y - .2, o2 + off, y - .2, 'maga'); strip(m, o2 + off, y - .2, o2 + off, y + .3, 'maga'); strip(m, a + off, y - .3, a + off, y + .5, 'ivory')
    n = len(a) // 2; m.grid(np.stack([np.stack([a[:n + 1, 0] + x, np.full(n + 1, y - .02), a[:n + 1, 1]], -1), np.stack([-a[:n + 1, 0] + x, np.full(n + 1, y - .02), a[:n + 1, 1]], -1)]), lit, False); lotus(m, x, y - .4, z + h * .08, half * .55)
    for s in (-1, 1): m.lathe(x + s * half * 1.75, y - .1, [(half * .2, z), (half * .13, z + h * .1), (half * .12, z + h * .8), (half * .24, z + h * .9), (half * .24, z + h)], 'gold' if half < 1 else 'ivory', 8)
def lotus(m, x, y, z, r):
    for ring, (n, k, up) in enumerate(((7, 1., .5), (5, .7, .95))):
        for i in range(n): a = math.pi * (i + .5) / n; u = np.array([math.cos(a), -.25, .35 + up * math.sin(a)]) * r * k; v = np.array([-math.sin(a), 0, math.cos(a)]) * r * .2; c = np.array([x, y, z]); m.raw([c, c + u * .55 + v, c + u, c + u * .55 - v], [(0, 3, 2, 1)], 'rose' if ring else 'crimson')
def dome(m, x, y, z, r, mat='ivory', n=40):  # 覆钵：比底略宽的半圆，一圈莲瓣、一道腰箍
    m.lathe(x, y, [(r * .95, z), (r * .95, z + r * .12), (r * 1.02, z + r * .13), (r * 1.02, z + r * .2)], 'gold', n)
    for i in range(24): a = i / 24 * 2 * math.pi; c = np.array([x + math.cos(a) * r * .98, y + math.sin(a) * r * .98, z + r * .2]); t = np.array([-math.sin(a), math.cos(a), 0]) * r * .13; u = np.array([math.cos(a) * r * .1, math.sin(a) * r * .1, r * .2]); m.raw([c - t, c + t, c + t * .7 + u, c - t * .7 + u], [(0, 1, 2, 3)], 'rose')
    m.lathe(x, y, [(r * .94, z + r * .2), (r * 1.02, z + r * .42), (r * 1.0, z + r * .66), (r * .9, z + r * .9), (r * .7, z + r * 1.12), (r * .42, z + r * 1.27), (r * .2, z + r * 1.32)], mat, n); m.lathe(x, y, [(r * 1.03, z + r * .42), (r * 1.05, z + r * .45), (r * 1.05, z + r * .52), (r * 1.02, z + r * .56)], 'gold', n)
    for i in range(16): a = i / 16 * 2 * math.pi; m.tube([(x + math.cos(a) * r * q, y + math.sin(a) * r * q, z + r * h) for q, h in ((1.01, .66), (.915, .9), (.72, 1.12), (.44, 1.27))], r * .012, 'gold', 4)
    return z + r * 1.32
def shrine(m, x, y, z, h):  # 檐角上的小宝殿
    q = courses(m, x, y, h * .9, h * .9, z, [(h * .25, h * .15, 'indigo'), (h * .1, h * .22, 'gold')]); m.box(x - h * .85, y - h * .85, q, x + h * .85, y + h * .85, q + h * 1.2, 'ivory'); niche(m, x, y - h * .85, q, h * .42, h * 1.0); q = courses(m, x, y, h * .85, h * .85, q + h * 1.2, [(h * .1, h * .15, 'gold'), (h * .2, h * .3, 'ivory'), (h * .1, h * .38, 'gold'), (h * .4, -h * .15, 'maga')]); spire(m, x, y, dome(m, x, y, q, h * .7, n=16) - h * .04, h * .2, 4)
def pilasters(m, hx, y, z, h, n, r):
    for i in range(n): x = -hx + i * 2 * hx / (n - 1); m.lathe(x, y - r * .4, [(r * 1.5, z), (r * 1.5, z + r), (r, z + r * 1.4), (r * .85, z + h * .5)], 'ivory', 10); m.lathe(x, y - r * .4, [(r * 1.1, z + h * .5), (r * 1.1, z + h * .54)], 'gold', 10); m.lathe(x, y - r * .4, [(r * .85, z + h * .54), (r * .8, z + h * .86), (r * 1.5, z + h * .95), (r * 1.6, z + h)], 'maga', 10)

def palace():
    m = Mesh(); SPEC['palace'] = [['box', 29, 17, 0, 4], ['top', 29, 17, 4], ['body', 26, 14, 4, 18], ['box', 27.9, 15.9, 17, 21.2], ['top', 27.9, 15.9, 21.2], ['body', 18, 10, 21, 31], ['box', 19.4, 11.4, 30, 33.4], ['top', 19.4, 11.4, 33.4], ['body', 11, 7, 33.4, 41], ['box', 12, 8, 40.4, 43.4], ['top', 12, 8, 43.4], ['turn', [[8, 43.4], [8, 45.6], [8.2, 47], [8.2, 49], [7.2, 51.6], [5.4, 53.4], [2.6, 54.8], [1.4, 55]]], ['spire', 2, 54.4, 65]]
    courses(m, 0, 0, 27.6, 15.6, 0, [(1.4, 1.4, 'indigo'), (.4, 1.6, 'gold'), (1.4, .8, 'ivory'), (.3, 1.2, 'gold'), (.5, .4, 'ivory')]); m.box(-26, -14, 4, 26, 14, 18, 'ivory'); pilasters(m, 25.4, -14, 4, 13, 9, .75)
    for x in (-22.2, -13.6, 13.6, 22.2): niche(m, x, -14, 5, 2., 9.4)
    eave(m, 0, 0, 26, 14, 18); m.box(-18, -10, 21, 18, 10, 31, 'ivory'); pilasters(m, 17.4, -10, 21, 9.4, 7, .6)
    for x in (-14.6, -10, 10, 14.6): niche(m, x, -10, 22, 1.2, 6.6)
    eave(m, 0, 0, 18, 10, 31, .8); m.box(-11, -7, 33.4, 11, 7, 41, 'ivory')
    for x in (-8.6, 8.6): niche(m, x, -7, 34.4, 1.1, 5)
    eave(m, 0, 0, 11, 7, 41, .7); m.lathe(0, 0, [(8, 43), (8, 45.4)], 'ivory', 40); spire(m, 0, 0, dome(m, 0, 0, 45, 7.8) - .3, 1.35, 7)
    for s in (-1, 1): shrine(m, s * 23.2, -11, 21, 3.); shrine(m, s * 15.6, -7.6, 33.2, 2.2); shrine(m, s * 9.4, -5.4, 43.2, 1.4)
    gable(m, 'palace', 0, 18, 4, 9.6, 11, 28.5, -10, 6, .76); gable(m, 'palace', 0, 12, 21, 7, 25, 41, -7, 5, .45); gable(m, 'palace', 0, 9, 33.4, 4.6, 36, 48.5, -5, 4, .4); return m.done('palace')
def chapel():
    m = Mesh(); SPEC['chapel'] = [['box', 12, 12.5, 0, 3], ['top', 12, 12.5, 3], ['body', 10, 9, 3, 12]]; courses(m, 0, 0, 11, 11.5, 0, [(1.1, 1, 'indigo'), (.3, 1.2, 'gold'), (1.2, .5, 'ivory'), (.3, .9, 'gold')]); m.box(-10, -9, 3, 10, 9, 13, 'ivory'); gable(m, 'chapel', 0, 11.5, 3, 9.4, 10, 26, 9, 6, .46)
    for s in (-1, 1): m.lathe(s * 10.6, -11.4, [(1, 3), (1, 3.6), (.6, 4.2), (.55, 13), (1.2, 14.4), (1.2, 15)], 'ivory', 12); lotus(m, s * 10.6, -11.8, 15, 1.5); shrine(m, s * 10.4, -8, 13, 1.3)
    return m.done('chapel')
def stupa():
    m = Mesh(); SPEC['stupa'] = [['turn', [[19.4, 0], [19.4, 4.6], [16.4, 4.8], [16.4, 10], [17.6, 11], [17.6, 12.4], [13.4, 12.8], [13.4, 15], [14.2, 18.5], [14, 23], [12.2, 27], [9, 30.4], [4, 32.8], [2.6, 33]]], ['spire', 3.4, 32, 46.5]]
    m.lathe(0, 0, [(19, 0), (19, 1.4)], 'indigo', 64); m.lathe(0, 0, [(19.4, 1.4), (19.4, 1.9)], 'gold', 64); m.lathe(0, 0, [(18.4, 1.9), (18.4, 4)], 'ivory', 64); m.lathe(0, 0, [(19.2, 4), (19.4, 4.6), (16, 4.7)], 'gold', 64); m.lathe(0, 0, [(16, 4.6), (16, 10)], 'ivory', 64); m.lathe(0, 0, [(16.4, 10), (16.8, 10.4)], 'gold', 64); m.lathe(0, 0, [(17.2, 10.5), (17.6, 11.4)], 'maga', 64); m.lathe(0, 0, [(17.7, 11.4), (17.7, 12), (13, 12.6)], 'gold', 64); m.lathe(0, 0, [(13.3, 12.6), (13.3, 14.6)], 'ivory', 64)
    for i in range(24):  # 一圈龛：一座一座照着圆转过去
        a = (i + .5) / 24 * 2 * math.pi; g = Mesh(); niche(g, 0, -16, 5, 1.25, 4.2)
        c, s, at = math.cos(a), math.sin(a), 0
        for v, f, mm, ss in zip(g.v, g.f, g.m, g.s): m.raw(np.stack([v[:, 0] * c - v[:, 1] * s, v[:, 0] * s + v[:, 1] * c, v[:, 2]], -1), f - at, g.slots[mm[0]], bool(ss[0])); at += len(v)
    spire(m, 0, 0, dome(m, 0, 0, 14.4, 13.8) + .1, 2.2, 8); m.box(-2.6, -2.6, 32.4, 2.6, 2.6, 34, 'ivory'); gable(m, 'stupa', 0, 19.8, 0, 5, 5, 15.4, -13, 5, .6); return m.done('stupa')
def tower():
    m = Mesh(); SPEC['tower'] = [['box', 12.4, 12.4, 0, 3.6], ['top', 12.4, 12.4, 3.6], ['body', 10.6, 10.6, 3.6, 14], ['box', 11.9, 11.9, 13.4, 16.6], ['top', 11.9, 11.9, 16.6]]; courses(m, 0, 0, 11.4, 11.4, 0, [(1.4, 1, 'indigo'), (.4, 1.2, 'gold'), (1.4, .5, 'ivory'), (.4, .9, 'gold')]); m.box(-10.6, -10.6, 3.6, 10.6, 10.6, 14, 'ivory'); pilasters(m, 10, -10.6, 3.6, 10, 5, .6)
    for x in (-7.4, 7.4): niche(m, x, -10.6, 4.4, 1.3, 7)
    eave(m, 0, 0, 10.6, 10.6, 14, .85); z, hx = 16.5, 8.8
    for i in range(9):  # 一层一层往上收的方塔，每层一排支提窗
        h = 4.9 - i * .16; m.box(-hx, -hx, z, hx, hx, z + h * .74, 'ivory'); k = [5, 5, 5, 3, 3, 3, 3, 1, 1][i]
        for j in range(k): c = (j - (k - 1) / 2) * 2 * hx / k; niche(m, c, -hx, z + .2, min(.95, hx / k * .5) * (1.25 if j == (k - 1) / 2 else 1), h * .56)
        courses(m, 0, 0, hx, hx, z + h * .74, [(h * .06, .25, 'gold'), (h * .12, .6, 'maga'), (h * .08, .75, 'gold')]); SPEC['tower'].append(['body', hx + .35, hx + .35, z, z + h])
        for s in (-1, 1): m.lathe(s * hx * .93, -hx * .93, [(.5, z + h * .8), (.85, z + h * .92), (.5, z + h * 1.08), (.2, z + h * 1.2)], 'gold', 10)
        z += h; hx -= .66
    m.lathe(0, 0, [(2.6, z), (3.6, z + .5), (3.9, z + 1.2), (3.6, z + 1.9), (2.4, z + 2.4)], 'gold', 32, .05); q = dome(m, 0, 0, z + 2.2, 2.7, n=24); spire(m, 0, 0, q - .1, 1.05, 7); SPEC['tower'] += [['turn', [[3, z], [3.9, z + 1.2], [2.7, z + 2.6], [2.7, z + 4], [1.2, z + 5.6]]], ['spire', 1.5, z + 5, z + 13]]
    for s in (-1, 1): shrine(m, s * 9.6, -9.6, 16.4, 1.7)
    gable(m, 'tower', 0, 13, 3.6, 5.2, 8, 17.5, -10, 5, .6); gable(m, 'tower', 0, 10, 16.5, 3.8, 19, 27, -7, 4, .35); return m.done('tower')
def arcade():
    m = Mesh(); SPEC['arcade'] = [['wall', 30, 23.2, 10]]; m.box(-15, 0, 0, 15, 6, 23, 'ivory'); m.box(-15, -1.6, 0, 15, 0, 2, 'indigo'); m.box(-15, -1.8, 2, 15, 0, 2.5, 'gold')
    for x in (-10, 0, 10):
        off = np.array([x, 0]); A = [arch(4. * (1 - .16 * i), 2.5, 9, 18 * (1 - .1 * i) + .3 * i) + off for i in range(5)]
        for i, mat in enumerate(('gold', 'maga', 'ivory', 'gold2')): f = -1.2 + i * .35; strip(m, A[i], f, A[i + 1], f, mat); strip(m, A[i + 1], f, A[i + 1], f + .35, mat)
        for j, p in enumerate(even((A[1] + A[2]) / 2, 17)): m.lathe(p[0], -.9, [(.01, p[1] - .22), (.2, p[1]), (.01, p[1] + .22)], 'crystal' if j % 2 else 'crimson', 6)
        L = A[-1]; n = len(L) // 2; m.grid(np.stack([np.stack([L[:n + 1, 0], np.full(n + 1, -.06), L[:n + 1, 1]], -1), np.stack([L[::-1][:n + 1, 0], np.full(n + 1, -.06), L[::-1][:n + 1, 1]], -1)]), 'glow', False); m.lathe(x, -.8, [(.7, 2.5), (.4, 3), (1.1, 4.6), (.4, 6), (.6, 6.4)], 'gold', 12); lotus(m, x, -1, 6.4, 1.9)
    for x in (-15, -5, 5, 15): m.lathe(x, -1, [(1., 2.5), (1., 3.2), (.62, 3.8), (.58, 10)], 'ivory', 12); m.lathe(x, -1, [(.8, 10), (.8, 10.6)], 'gold', 12); m.lathe(x, -1, [(.56, 10.6), (.54, 15.4), (1.2, 17), (1.3, 17.6)], 'maga', 12)
    eave(m, 0, 0, 15, 0, 18.8)
    for i in range(9): x = -13.3 + i * 3.33; m.lathe(x, .6, [(1.15, 23), (1.25, 23.4), (1.2, 24.4), (.8, 25.4), (.25, 25.9)], 'ivory' if i % 2 else 'rose', 14); spire(m, x, .6, 25.8, .26, 3)
    return m.done('arcade')
def mara():  # 魔天宫：很高很远的一个影子，七重墙一重比一重高（长阿含十八「宮牆七重」）。只有墙和楼的轮廓，没有人物
    m = Mesh(); SPEC['mara'] = [['wall', 60, 0, 1]]
    for i in range(7):
        hx = 29 - i * 3.4; z1 = 6 + i * 2.6; m.box(-hx, i * 4, -2, hx, i * 4 + 2, z1, 'dusk2' if i % 2 else 'dusk')
        for k in range(int(hx * 2 / 2.2)): x = -hx + 1.1 + k * 2.2; m.box(x - .6, i * 4, z1, x + .6, i * 4 + 1, z1 + .8, 'dusk2')
        for s in (-1, 1): m.box(s * hx - 1.4, i * 4 - .6, -2, s * hx + 1.4, i * 4 + 2, z1 + 2, 'dusk'); m.lathe(s * hx, i * 4 + .7, [(1.6, z1 + 2), (1.5, z1 + 3), (.8, z1 + 4), (.1, z1 + 5.4)], 'dusk2', 12)
        a = arch(1.5, -2, 1, z1 - 1.6, 8); n = len(a) // 2; m.grid(np.stack([np.stack([a[:n + 1, 0], np.full(n + 1, i * 4 - .1), a[:n + 1, 1]], -1), np.stack([-a[:n + 1, 0], np.full(n + 1, i * 4 - .1), a[:n + 1, 1]], -1)]), 'dusklamp', False)
    dome(m, 0, 30, 22, 5, 'dusk2', 24); m.lathe(0, 30, [(1, 28), (.6, 30), (.05, 34)], 'dusk', 8); return m.done('mara')
def prism(m, x, y, r, z0, z1, mat, rng, n=6, long=1.):  # 一根多面的石柱，顶上斜切：阿旃陀壁画里的山就是这样一块块方棱的石头叠起来
    a = np.arange(n) / n * 2 * math.pi + rng.uniform(0, 1); q = rng.uniform(.88, 1.1, n); X, Y = np.cos(a) * r * q * long, np.sin(a) * r * q; t = rng.uniform(-.6, .6); c = r * rng.uniform(.5, 1.5)
    rows = [np.stack([x + X * k, y + Y * k, np.full(n, z0) if h is None else z1 + X * t - h], -1) for k, h in ((1.1, None), (.96, c * 1.5), (.5, 0.))]; v = np.concatenate(rows + [[[x, y, z1 + c * .2]]])
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(2) for i in range(n)] + [(2 * n + i, 2 * n + (i + 1) % n, 3 * n, 3 * n) for i in range(n)]; m.raw(v, f, mat)
def peak(name, seed, tops, wall, face):
    """宝壁山峰：正法念处经卷四十六「寶壁山峯皆在中現」。经文没有写样子，山形、宝壁的大小都是设计。
    tops：一座座峰 [横的位置, 高, 半宽]；wall：朝里切平磨亮的一面 [左, 右, 顶]"""
    m = Mesh(); rng = np.random.default_rng(seed); SPEC[name] = [['relief', wall[0], wall[1], wall[2]]]; high = lambda x: max(h * max(0, 1 - (abs(x - c) / w) ** 1.5) for c, h, w in tops)
    for y in np.arange(62, 4, -5):  # 一排排往后退、往上高
        k = min(1, .30 + .7 * (y / 50) ** .8)
        for x in np.arange(-100, 100, 5.):
            x, d, r = x + rng.uniform(-3, 3), y + rng.uniform(-3, 3), rng.uniform(2.6, 7); h = high(x) * k * rng.uniform(.7, 1.08)
            if h > 5 and abs(x) + r < 98 and not (d < 14 and wall[0] - 3 < x < wall[1] + 3): prism(m, x, d, r, -4, h, ('crag', 'crag', 'crag2', 'crag3')[rng.integers(4)], rng, int(rng.integers(5, 8)), rng.uniform(.9, 1.5))
    x0, x1, z1 = wall; n = 9; xs = np.linspace(x0, x1, n); u = (xs - x0) / (x1 - x0); top = z1 * np.interp(u, [0, .16, .55, .74, 1], [.70, .90, 1, .86, .80]); zs = np.linspace(0, 1, 15)  # 宝壁：极浅的弧，天光在上面慢慢变
    P = np.stack([np.stack([xs, -1.2 + 2.6 * (2 * u - 1) ** 2 + 2. * z ** 2, -4 + (top + 4) * z], -1) for z in zs]); m.grid(P, face, True); back = P[-1] + [0, 14, -1]; m.grid(np.stack([P[-1], back]), 'crag3', False)
    for i in range(n - 1): m.tube([tuple(P[-1][i]), tuple(P[-1][i + 1])], .5, 'gold', 5)
    for e, s in ((0, -1), (-1, 1)): prism(m, xs[e] + s * 4.5, 5, 6.5, -4, top[e] * .82, 'crag3', rng, 6); prism(m, xs[e] + s * 12, 6, 6, -4, top[e] * .5, 'crag', rng, 6)
    for _ in range(34):  # 山脚的小树
        x, d = rng.uniform(-88, 88), rng.uniform(-6, 2); s = rng.uniform(1.4, 3.6)
        if high(x) > 14: m.lathe(x, d, [(.2, -3), (s, s * .5), (s * 1.05, s * 1.2), (s * .6, s * 1.9), (.1, s * 2.3)], 'green' if rng.random() < .5 else 'green2', 9)
    return m.done(name)
def lawn(c):  # 花地：和近处一样的颜色，从上往下看
    m = Mesh(); m.box(-20, -20, -1, 20, 20, 0, 'green'); rng = np.random.default_rng(4); K.place(c, m.done('lawn'), 0, 0, 0); f = Mesh(); cols = ('ivory', 'crimson', 'gold2', 'rose', 'indigo')
    for i in range(5200): x, y = rng.uniform(-20, 20, 2); s = rng.uniform(.18, .42); f.lathe(x, y, [(.02, 0), (s, .22), (s * .3, .34)], cols[int((y + 20 + 1.6 * abs(math.cos(x * .32))) / 4) % 5 if rng.random() < .75 else int(rng.integers(0, 5))], 6)
    K.place(c, f.done('beds'), 0, 0, 0)
one = lambda me: lambda c: K.place(c, me(), 0, 0, 0)
JOBS = dict(palace=[one(palace), 30, -.5, 66, 16], chapel=[one(chapel), 13.5, -.5, 31, 19], stupa=[one(stupa), 20.6, -.5, 47, 16], tower=[one(tower), 13.6, -.5, 73, 15], arcade=[one(arcade), 15, 0, 28, 20], mara=[one(mara), 31, 0, 35, 7], lawn=[lawn, 20, 0, 40, 9, 'u'],
            peak0=[one(lambda: peak('peak0', 11, [(-8, 121, 46), (44, 84, 40), (-58, 70, 36)], (-30, 22, 88), 'mirror')), 100, 0, 126, 3.1], peak1=[one(lambda: peak('peak1', 23, [(26, 112, 42), (-34, 96, 40), (74, 52, 24)], (2, 48, 84), 'mirror2')), 100, 0, 126, 3.1],
            tree0=[one(lambda: K.tree('tree0', 'green', 'bark', 3, 5200, .3)), 4.7, 0, 9, 24], tree1=[one(lambda: K.tree('tree1', 'green2', 'bark', 5, 5200, .3)), 4.7, 0, 9, 24])
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; cam.data.clip_end = 2000; scene.collection.objects.link(cam); scene.camera = cam
floor = Mesh(); floor.box(-400, -400, -2, 400, 400, -.02, 'rose'); floor = K.place(scene.collection, floor.done('floor'), 0, 0, 0); floor.visible_camera = False
S.light('AREA', (-70, -80, 100), 1.5e5, (1, .93, .82), 24, (0, 0, 14)); S.light('AREA', (30, -160, 10), 2.2e4, (1, .8, .55), 40, (0, 0, 20))  # 第二盏：从大殿那边来的暖光
scene.render.image_settings.file_format = 'OPEN_EXR'; scene.render.image_settings.color_mode = 'RGBA'; scene.render.image_settings.color_depth = '16'; info = {}
for name, (make, hw, z0, z1, ppm, *view) in JOBS.items():
    col = bpy.data.collections.new(name); scene.collection.children.link(col); make(col); info[name] = dict(hw=hw, z0=z0, z1=z1, ppm=ppm)
    if not only or name in only:
        w, h = 2 * hw, z1 - z0; scene.render.resolution_x = round(w * ppm); scene.render.resolution_y = round(h * ppm); cam.data.ortho_scale = max(w, h); floor.hide_render = bool(view)
        cam.location, cam.rotation_euler = ((0, 0, 300), (0, 0, 0)) if view else ((0, -400, (z0 + z1) / 2), (math.pi / 2, 0, 0))
        scene.render.filepath = f'{out}/{name}.exr'; bpy.ops.render.render(write_still=True); print('baked', name, flush=True)
    for o in list(col.objects): bpy.data.objects.remove(o)
import OpenImageIO as oiio
for n in info:
    if os.path.exists(f'{out}/{n}.exr'): np.save(f'{out}/{n}.npy', oiio.ImageBuf(f'{out}/{n}.exr').get_pixels(oiio.HALF))
json.dump(dict(cells=info, spec=SPEC), open(f'{out}/bake.json', 'w'))
