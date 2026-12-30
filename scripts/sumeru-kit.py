"""须弥山各个构件、宫殿的模型（#674、#710）。由 sumeru.py 载入执行（用它的 model、at、box 等），不单独跑。
六米一段的构件沿 +z；宫殿二十二米见方；宫城的城门宽 12.7、高 25.4，城墙高 30.2 米（docs/sutra/scale.md）。
"""

# ---------- 小零件 ----------
def cbox(x, y, z, w, h, d, c, r=.05):  # 上边和四条竖边倒角的盒子
    X, Y, Z = w / 2, h / 2, d / 2; r = min(r, X * .45, Y * .45, Z * .45)
    a = lambda y0, i: [(x - X + i, y + y0, z - Z + r + i), (x - X + r + i, y + y0, z - Z + i), (x + X - r - i, y + y0, z - Z + i), (x + X - i, y + y0, z - Z + r + i),
                       (x + X - i, y + y0, z + Z - r - i), (x + X - r - i, y + y0, z + Z - i), (x - X + r + i, y + y0, z + Z - i), (x - X + i, y + y0, z + Z - r - i)]
    ids = [kit['points'](p, c) for p in (a(-Y, 0), a(Y - r, 0), a(Y, r * .8))]
    for p, q in zip(ids, ids[1:]): kit['bridge'](p, q, 8)
    kit['face'](*range(ids[-1] + 7, ids[-1] - 1, -1))

def fill(ps, c): i = kit['points'](ps, c); kit['face'](*range(i, i + len(ps)))

def bud(x, y, z, r, c, n=6):  # 莲苞顶
    lathe(x, y, z, [(0, r * .55), (r * .5, r * .9), (r * 1.1, r), (r * 1.9, r * .5), (r * 2.8, .01)], c, n)

def jewel(x, y, z, w, h, d, c):  # 墙上的菱形宝石，朝 ±x
    s = 1 if d > 0 else -1
    p = [(x, y + h, z), (x, y, z + w), (x, y - h, z), (x, y, z - w)]
    for i in range(4): sheet([p[i], p[(i + 1) % 4], (x + d, y, z)][::s], c)

def jewel_z(x, y, z, w, h=None, c=None):  # 朝 +z 的宝石；不指定就是众宝
    h = h or w
    p = [(x, y + h, z), (x + w, y, z), (x, y - h, z), (x - w, y, z)]
    for i in range(4): sheet([p[i], p[(i + 1) % 4], (x, y, z + w * .5)][::-1], c or (RUBY, CRYSTAL, LAPIS, SHELL)[int(abs(x) * 7) % 4])

def dome(x, y, z, r, h, c, n=12, k=0):
    prof = [(0, .93), (.1, 1.0), (.24, 1.05), (.42, 1.0), (.58, .87), (.72, .68), (.85, .44), (.94, .22), (1, .08)] if k == 0 else [(0, .93), (.2, 1.04), (.5, .95), (.8, .52), (1, .08)]
    lathe(x, y, z, [(h * t, r * q) for t, q in prof], c, n)

def petals(x, y, z, r0, r1, h, n, c, up=1, w=1.0, fine=False):  # 一圈仰莲（up=-1 覆莲）：每瓣四个面，尖端外翻
    for j in range(n):
        with at(x, y, z, 1, tau * j / n):
            k = pi * (r0 + r1) / 2 / n * w; m, b = (r0 + r1) / 2, r1 - r0
            if not fine:
              for s in (-1, 1):
                sheet([(0, 0, r0), (s * k * .8, h * .1 * up, r0), (s * k, h * .55 * up, m + b * .1), (0, h * .55 * up, m + b * .28)][::s * up], c)
                sheet([(0, h * .55 * up, m + b * .28), (s * k, h * .55 * up, m + b * .1), (0, h * up, r1)][::s * up], c)
              continue
            rows = [(0, .72), (.3, .98), (.62, .92), (.86, .52), (1, .02)]  # 弯的瓣：中间鼓、尖往外翻
            pt = lambda t, wd, q: (q * k * wd, h * t * up, r0 + b * (t ** .6 * .55 + t ** 3 * .45) + b * .3 * (1 - q * q) * sin(pi * min(1, t * 1.1)))
            for (t0, w0), (t1, w1) in zip(rows, rows[1:]):
                for q0, q1 in ((-1, -.45), (-.45, .45), (.45, 1)): sheet([pt(t0, w0, q0), pt(t0, w0, q1), pt(t1, w1, q1), pt(t1, w1, q0)][::up], c)

def lotus_base(x, y, z, r, h, c, d, n=16, m=24):  # 莲座：覆莲、束腰、仰莲
    lathe(x, y, z, [(0, r * 1.08), (h * .1, r * 1.08), (h * .12, r * .98), (h * .36, r * .74), (h * .46, r * .7), (h * .5, r * .76), (h * .54, r * .7), (h * .66, r * .74), (h * .92, r * .96), (h, r * .97)], c, m)
    petals(x, y + h * .4, z, r * .74, r * 1.06, h * .27, n, d, -1, 1, True)
    petals(x, y + h * .6, z, r * .72, r * 1.12, h * .46, n, d, 1, 1.15, True)
    petals(x, y + h * .56, z, r * .70, r * 1.0, h * .30, n, gold, 1, .7)

def column(x, y, z, r, h, c, d, n=10, trim=gold):  # 宝柱：覆莲础、箍、仰莲头
    lathe(x, y, z, [(0, r * 1.75), (h * .03, r * 1.75), (h * .035, r * 1.5), (h * .07, r * 1.55), (h * .1, r * 1.05), (h * .12, r), (h * .5, r * .95), (h * .82, r * .86)], c, n)
    for t in (.12, .46, .79): lathe(x, y + h * t, z, [(0, r * 1.0), (h * .008, r * 1.16), (h * .022, r * 1.16), (h * .03, r * 1.0)], trim, n)
    lathe(x, y + h * .82, z, [(0, r * .86), (h * .03, r * 1.0), (h * .09, r * 1.55), (h * .12, r * 1.6), (h * .13, r * 1.8), (h * .18, r * 1.85)], d, n)
    petals(x, y + h * .83, z, r * .95, r * 1.7, h * .085, 8, trim, 1)

def kiosk(x, y, z, r, h, c, d, n=8, posts=4, trim=gold):  # 楼阁台观：四柱圆顶小亭
    cbox(x, y + h * .03, z, r * 2.1, h * .06, r * 2.1, c, .03)
    for i in range(posts):
        a = tau * (i + .5) / posts
        pole(x + r * cos(a), y + h * .06, z + r * sin(a), r * .1, h * .4, c, 5)
    box(x, y + h * .47, z, r * 2.2, h * .03, r * 2.2, c)
    cbox(x, y + h * .5, z, r * 2.55, h * .045, r * 2.55, trim, .03)
    dome(x, y + h * .52, z, r * .95, h * .33, d, n, 1)
    lathe(x, y + h * .84, z, [(0, r * .16), (h * .05, r * .2), (h * .16, .005)], trim, 5)

# ---------- 阶道两旁的构件：六米一段，沿 +z ----------
LEN = 6
def wall_run(z0, z1, gems):
    m, l = (z0 + z1) / 2, z1 - z0
    box(0, .1, m, .74, .2, l, A); box(0, .3, m, .62, .2, l, gold)
    box(0, 1.15, m, .42, 1.5, l, A)
    box(0, 1.94, m, .56, .1, l, gold); box(0, 2.1, m, .7, .22, l, A, .86)
    for i in range(gems):
        z, g = z0 + l * (i + .5) / gems, l / gems
        for s in (-1, 1):
            x = s * .21
            for q in (-1, 1): sheet([(x, .52, z + q * g * .46), (x, 1.78, z + q * g * .46), (x + s * .05, 1.78, z + q * g * .40), (x + s * .05, .52, z + q * g * .40)][::s * q], A)  # 一格一格的框
            jewel(x, 1.15, z, .34, .46, s * .12, B)
            for q in (-1, 1): jewel(x, 1.15 + q * .5, z, .08, .08, s * .05, gold)
        bud(0, 2.2, z, .13, A, 5)

def gate(far=False):
    if far: box(0, 1.1, 3, .6, 2.2, 6, A)
    else: wall_run(0, 1.7, 1); wall_run(4.3, 6, 1)
    for z in (1.85, 4.15):
        if far: box(0, 2.1, z, .8, 4.2, .6, A); continue
        cbox(0, .25, z, 1.0, .5, .8, A); cbox(0, 2.2, z, .72, 3.5, .52, A, .06)
        for y in (.62, 2.2, 3.75): box(0, y, z, .86, .12, .66, gold)
        for s in (-1, 1): jewel(s * .36, 1.45, z, .14, .5, s * .08, B); jewel(s * .36, 3.0, z, .14, .42, s * .08, B)
    box(0, 4.35, 3, 1.0, .34, 3.4, A); box(0, 4.58, 3, 1.25, .12, 3.7, gold)
    for s in (-1, 1):  # 两扇门和门钉
        for q in (-1, 1):
            box(s * .06, 2.05, 3 + q * .52, .1, 4.1, 1.02, B)
            if not far:
                for i in range(4): jewel(s * .11, .7 + i * .95, 3 + q * .52, .13, .2, s * .06, gold)
    kiosk(0, 4.64, 3, .95, 3.7, A, B, 5 if far else 10)
    if not far:
        for z in (1.7, 4.3): kiosk(0, 4.64, z, .42, 1.9, A, B, 6)

def fan(r, hang, k):  # 一片扇叶：一瓣一瓣的褶，叶缘的裂口在画面里算
    rim = [-1 + 2 * j / k for j in range(k + 1)]
    pts = [(sin(a * 1.75) * r * .78, -hang * (abs(a) ** 1.6) * .8 - hang * .35 * cos(a * 1.5) + (.07 if j % 2 else -.05) * r, r * (.42 + .62 * cos(a * 1.45))) for j, a in enumerate(rim)]
    i = kit['points']([(0, 0, r * .06)], LEAF | 128 << 8)
    for p, a in zip(pts, rim): kit['points']([p], LEAF | int((a * .5 + .5) * 255) << 8 | 255)
    for j in range(k): kit['face'](i, i + 1 + j, i + 2 + j)

def crown(layers, k, y0):
    for lay, (cnt, y, tilt, stalk, r) in enumerate(layers):
        for j in range(cnt):
            a = tau * (j + lay * .37) / cnt; t = tilt + .16 * sin(j * 5.1 + lay); i = len(kit['verts'])
            with at(0, 0, 0, 1, a):
                dx, _, dz = kit['xyz'](0, 0, 1)  # 这片叶子朝哪里
                sheet([(-.045, 0, .12), (.045, 0, .12), (.03, .05, stalk), (-.03, .05, stalk)], CORE)
                with at(0, .03, stalk): fan(r, .75 - tilt * .2, k)
            c, s = cos(t), sin(t)
            for q in range(i, len(kit['verts'])):  # 绕树心抬起或垂下
                x, yy, z = kit['verts'][q]; h = x * dx + z * dz; m = h * c - yy * s - h
                kit['verts'][q] = (x + dx * m, y0 + y + h * s + yy * c, z + dz * m)

def kit_parts():
    with model('kit', 'wall'): wall_run(0, LEN, 4)
    with model('kit', 'gate', reach=1.6): gate()
    with model('kit', 'gateFar', reach=1.6): gate(True)
    with model('kit', 'rail', reach=.7):  # 栏楯：甲做柱和顶上的横杆，乙做「桄」；柱身有莲花圆纹（样式照古印度石栏，设计）
        lathe(0, 0, 0, [(0, .17), (.12, .17), (.16, .1), (4.15, .075), (4.2, .13), (4.3, .13)], A, 7); bud(0, 4.3, 0, .15, gold, 6)
        for i in range(4):
            z = i * 1.5
            if i: cbox(0, .7, z, .2, 1.4, .24, A, .04)
            for s in (-1, 1):  # 圆纹
                p = [(s * .105, .82 + .19 * cos(tau * k / 8), z + .19 * sin(tau * k / 8)) for k in range(8)]
                for k in range(8): sheet([p[k], p[(k + 1) % 8], (s * .17, .82, z)][::s], B if i % 2 else gold)
            if i: bud(0, 1.4, z, .08, gold, 5)
        h = .13
        for y in (.34, .68, 1.02):  # 扁圆的横桄
            for (y0, x0), (y1, x1) in (((-h, .02), (0, .075)), ((0, .075), (h, .02))):
                for s in (-1, 1): sheet([(s * x0, y + y0, 0), (s * x0, y + y0, LEN), (s * x1, y + y1, LEN), (s * x1, y + y1, 0)][::-s], B)
        box(0, .09, 3, .3, .18, LEN, A); box(0, 1.3, 3, .26, .17, LEN, A, .8)
    droop = lambda t: 4.1 - 2.6 * t * (1 - t)
    with model('kit', 'net', reach=.1, floor=False):  # 罗网和铃
        n = 12; low = lambda t: droop(t) - 1.05 - .22 * abs(sin(t * pi * 4))
        for i in range(n):
            a, b = i / n, (i + 1) / n
            sheet([(0, droop(a), LEN * a), (0, droop(b), LEN * b), (.05 * sin(b * 25), low(b), LEN * b), (.05 * sin(a * 25), low(a), LEN * a)], NET)
        for i in range(8):
            t = (i + .5) / 8
            lathe(0, low(t) - .26, LEN * t, [(0, .1), (.05, .085), (.16, .05), (.24, .015)], B, 5)
    with model('kit', 'strip', reach=.6, crease=10):  # 远处的一段：墙、栏、网三片
        for s in (-1, 1): sheet([(1.8 + s * .3, 0, 0), (1.8 + s * .3, 0, LEN), (1.8 + s * .26, 2.2, LEN), (1.8 + s * .26, 2.2, 0)][::-s], A)
        sheet([(1.54, 2.2, 0), (1.54, 2.2, LEN), (2.06, 2.2, LEN), (2.06, 2.2, 0)], gold)
        sheet([(0, 0, 0), (0, 0, LEN), (0, 1.4, LEN), (0, 1.4, 0)], RAIL)
        for i in range(4):
            a, b = i / 4, (i + 1) / 4
            sheet([(0, droop(a), LEN * a), (0, droop(b), LEN * b), (0, droop(b) - 1.1, LEN * b), (0, droop(a) - 1.1, LEN * a)], NET)
        box(0, 2.15, 0, .16, 4.3, .16, A)
    with model('kit', 'tala', reach=2.5, crease=60, shade=.8):  # 多罗树（起世经卷一「七重多羅行樹」）：扇叶、树身一环一环
        prof = [(0, .34), (.3, .26)]
        for i in range(9): prof += [(.5 + i * .62, .205 - i * .007), (.56 + i * .62, .235 - i * .007), (1.06 + i * .62, .185 - i * .007)]
        lathe(0, 0, 0, prof + [(6.3, .15)], A, 7)
        crown([(8, 0, -.55, 1.0, 1.35), (8, .12, -.12, 1.15, 1.45), (7, .2, .35, 1.0, 1.35), (5, .25, .85, .8, 1.2)], 6, 6.1)
        for j in range(5):  # 华实
            a = j * tau / 5 + .3; ball(.42 * cos(a), 5.72 - .1 * (j % 2), .42 * sin(a), .17, .21, .17, B, 6)
    with model('kit', 'talaFar', reach=2.5, crease=60, shade=.8):
        lathe(0, 0, 0, [(0, .32), (6.2, .17)], A, 4)
        crown([(5, .05, -.4, .5, 1.95), (5, .25, .3, .4, 1.9), (2, .3, .95, .3, 1.5)], 3, 6.0)
    with model('kit', 'scent', reach=3, crease=80, unit=.002):  # 山上的香树
        rng = np.random.default_rng(5)
        lathe(0, -1, 0, [(0, .42), (2.4, .24), (4.2, .13)], 0x6d4a35, 5)
        for j, (x, y, z, r) in enumerate([(0, 5.0, 0, 1.7), (1.35, 3.9, .5, 1.25), (-1.15, 4.1, -.6, 1.3), (-.35, 6.4, .3, 1.05), (.3, 3.7, -1.3, 1.0)]):
            i = len(kit['verts']); lathe(x, y - r * .62, z, [(0, r * .35), (r * .28, r * .92), (r * .72, r), (r * 1.1, r * .72), (r * 1.35, r * .12)], kit['tint'](0x2f6e4a, .8 + .13 * j), 8)
            for q in range(i, len(kit['verts'])):
                p = np.array(kit['verts'][q]) - (x, y, z); kit['verts'][q] = tuple(np.array((x, y, z)) + p * (1 + rng.uniform(-.2, .2)))
    with model('kit', 'scentFar', reach=3, crease=80, unit=.002):
        lathe(0, -1, 0, [(0, .4), (4.6, .13)], 0x6d4a35, 3)
        for j, (x, y, z, r) in enumerate([(0, 4.9, 0, 1.9), (1.2, 3.9, .3, 1.35), (-1.1, 4.2, -.5, 1.5), (-.3, 6.3, .3, 1.15)]): lathe(x, y - r * .62, z, [(0, r * .4), (r * .35, r * .95), (r * .85, r * .9), (r * 1.3, .1)], kit['tint'](0x2f6e4a, .8 + .13 * j), 6)
    with model('kit', 'lotus', reach=.6, floor=False, crease=50):  # 车轮大的莲花
        for n, r, y, w in [(10, 1.0, .3, 1.1), (8, .82, .58, 1.1), (7, .55, .74, 1.1)]: petals(0, .02, 0, r * .2, r, y, n, A, 1, w)
        lathe(0, .05, 0, [(0, .1), (.22, .2), (.3, .17)], gold, 8)
        for x, z, r in [(1.15, .8, .62), (-1.2, .5, .7), (.15, -1.35, .55)]: fill([(x + r * cos(tau * k / 10), .012 + .01 * (k % 2), z + r * sin(tau * k / 10)) for k in range(10)][::-1], 0x2f7d63)
    with model('kit', 'podium', reach=1.6):  # 守护神的座
        cbox(0, .14, 0, 3.7, .28, 3.7, SHELL, .05); cbox(0, .36, 0, 3.3, .18, 3.3, gold, .04)
        lotus_base(0, .45, 0, 1.45, 1.05, A, B, 16, 24)
        for q in range(4):
            with at(angle=q * pi / 2):
                for k in range(5): jewel_z((k - 2) * .68, .14, 1.85, .11)
    with model('kit', 'banner', reach=1.4):  # 宝幢（设计）：须弥座、宝柱、三重华盖垂珠幡、摩尼顶
        cbox(0, .2, 0, 1.8, .4, 1.8, SHELL, .06); cbox(0, .5, 0, 1.45, .22, 1.45, gold, .04)
        petals(0, .6, 0, .5, .82, .34, 12, B, 1); lathe(0, .6, 0, [(0, .62), (.3, .6), (.34, .34), (.5, .3)], A, 10)
        lathe(0, 1.0, 0, [(0, .24), (2.9, .2), (2.92, .3), (3.1, .3), (3.12, .19), (8.4, .15)], A, 9)
        for y, r, h in ((8.9, .62, 1.0), (7.35, .86, 1.15), (5.6, 1.1, 1.3)):
            lathe(0, y - .1, 0, [(0, r * 1.02), (.1, r * 1.12), (.2, r * 1.0), (.55, r * .35), (.62, .16)], gold, 16)
            for k in range(8):  # 垂幡：一片一片，尖端缀珠
                with at(0, y, 0, 1, tau * k / 8):
                    w = r * .36
                    sheet([(-w, -.02, r * .96), (w, -.02, r * .96), (w, -h * .7, r * 1.0), (0, -h, r * 1.03), (-w, -h * .7, r * 1.0)][::-1], A if k % 2 else B)
                    ball(0, -h - .07, r * 1.03, .06, .08, .06, gold, 5)
        lathe(0, 9.45, 0, [(0, .16), (.15, .4), (.3, .2), (.42, .3), (.5, .12)], gold, 10); petals(0, 9.95, 0, .12, .42, .26, 8, gold, 1)
        ball(0, 10.4, 0, .3, .34, .3, CRYSTAL, 10); lathe(0, 10.7, 0, [(0, .06), (.4, .005)], gold, 5)

    with model('kit', 'bannerFar', reach=1.4):
        box(0, .3, 0, 1.6, .6, 1.6, SHELL); lathe(0, .6, 0, [(0, .5), (.4, .22), (8.4, .15)], A, 5)
        for y, r, h in ((8.9, .62, 1.0), (7.35, .86, 1.15), (5.6, 1.1, 1.3)):
            lathe(0, y - .1, 0, [(0, r * 1.1), (.6, .16)], gold, 6); lathe(0, y - h * .8, 0, [(0, r * .98), (h * .8, r * .95)], B, 6)
        lathe(0, 9.45, 0, [(0, .16), (.3, .4), (.6, .3), (1.0, .32), (1.6, .01)], gold, 5)

# ---------- 四天王宫：二十二米见方，四面开门，正中留座 ----------
P = world['palace']
H, W, FLOOR = P['half'], P['aisle'], P['floor']
def palace(far):
    n8, n24 = (5, 14) if far else (8, 24)
    C, D = (H + W) / 2, H - W  # 四角实心的一块：中心、边长
    steps = 3 if far else 8
    for q in range(4):
        with at(angle=q * pi / 2):
            # 须弥座：四角各一块
            for y0, y1, o, c in ((0, .22, 0, SHELL), (.22, .34, -.12, gold), (.34, .82, -.28, A), (.82, .94, -.12, gold), (.94, 1.2, 0, SHELL)):
                (box if far else cbox)(C, (y0 + y1) / 2, C, D + 2 * o, y1 - y0, D + 2 * o, c)
            if not far:
                for k in range(7):
                    jewel_z(C - 2.4 + k * .8, .58, H - .28, .2, .17, B); jewel_z(-C - 2.4 + k * .8, .58, H - .28, .2, .17, B)
            for i in range(steps):  # 门口的踏步
                d = P['ramp'] / steps; y = FLOOR * (i + .5) / steps; low = y - FLOOR / steps if i else 0
                z = H - d * i
                sheet([(-W, low, z), (W, low, z), (W, y, z), (-W, y, z)], SHELL); sheet([(-W, y, z), (W, y, z), (W, y, z - d), (-W, y, z - d)], SHELL)
                if not far: sheet([(-W, y - .035, z + .012), (W, y - .035, z + .012), (W, y - .005, z + .012), (-W, y - .005, z + .012)], gold)
            sheet([(-W, FLOOR, H - P['ramp']), (W, FLOOR, H - P['ramp']), (W, FLOOR, W), (-W, FLOOR, W)], HALL)
            sheet([(-W, 10, H - .4), (-W, 10, W), (W, 10, W), (W, 10, H - .4)], HALL)
            # 角上的楼：壁、壁柱、窗、门边的宝柱
            m, o = C + .05, D / 2 - .75   # 墙离座边七十五公分
            box(m, 5.6, m, 2 * o, 8.8, 2 * o, A)
            for a in (0, -pi / 2):  # 朝外的两面
                with at(m, 0, m, 1, a):
                    face = o
                    for x in (-o + .28, o - .28): (box if far else cbox)(x, 5.6, face + .06, .5, 8.8, .3, A)
                    for y, h, d_ in ((1.45, .5, .32), (5.5, .3, .26), (9.45, .3, .3)): box(0, y, face, 2 * o + .3, h, d_ * 2, gold if h < .4 else SHELL)
                    for y, hh in ((2.2, 2.5), (6.1, 2.7)):  # 尖拱窗：深色的宝、金框、窗棂
                        wd = 1.08
                        arch = [(-wd, 0), (-wd, hh * .55), (-wd * .8, hh * .74), (-wd * .4, hh * .88), (0, hh), (wd * .4, hh * .88), (wd * .8, hh * .74), (wd, hh * .55), (wd, 0)]
                        fill([(x, y + yy, face + .03) for x, yy in arch][::-1], B)
                        if not far:
                            for (x0, y0), (x1, y1) in zip(arch, arch[1:]): rod((x0, y + y0, face + .06), (x1, y + y1, face + .06), .09, gold, n=4)
                            box(0, y - .02, face + .1, 2.5, .16, .36, gold)
                            for k in (-.5, 0, .5): rod((k * 1.05, y, face + .06), (k * 1.05, y + hh * (.95 if k == 0 else .85), face + .06), .04, gold, n=3)
                            for yy in (.7, 1.4): rod((-wd, y + yy, face + .06), (wd, y + yy, face + .06), .04, gold, n=3)
                    if not far:
                        for k in range(8): jewel_z(-1.55 + k * .443, 5.5, face + .27, .12, .1)
            for x, z in ((W + .05, H - 1.0), (H - 1.0, W + .05)): pole(x, FLOOR, z, .5, 8.9, SHELL, 5) if far else column(x, FLOOR, z, .42, 8.9, SHELL, B, n8)
            pole(W + .15, FLOOR, W + .15, .5, 8.9, A, 4) if far else column(W + .15, FLOOR, W + .15, .5, 8.9, A, B, n8)
            # 门楣：火焰形的拱，挂铃
            arch = [(W, 6.6), (W * .93, 7.5), (W * .74, 8.3), (W * .46, 8.85), (W * .18, 9.2), (0, 9.75)]
            for s in (-1, 1):
                for (a, b), (c, d) in zip(arch, arch[1:]):
                    for z, t in ((H - .72, 1), (H - 1.15, -1)): sheet([(s * a, b, z), (s * c, d, z), (s * c, 10.1, z), (s * a, 10.1, z)][::-s * t], B)
                    sheet([(s * a, b, H - .72), (s * a, b, H - 1.15), (s * c, d, H - 1.15), (s * c, d, H - .72)][::s], gold)
                    if not far: rod((s * a, b, H - .68), (s * c, d, H - .68), .13, gold, n=6)
                if not far:
                    for k in range(5):
                        x = W * (.12 + .19 * k); y = float(np.interp(x, [p[0] for p in arch][::-1], [p[1] for p in arch][::-1]))
                        jewel_z(s * x, y + .55, H - .7, .17); lathe(s * x, y - .42, H - .8, [(0, .13), (.07, .11), (.22, .06), (.42, .012)], gold, 6)
            # 屋檐两重、女墙莲苞
            box(0, 10.3, H - 1.1, 2 * H - 1.2, .5, 1.4, A)
            box(0, 10.62, H - .75, 2 * H + .3, .16, 1.9, gold); box(0, 10.86, H - .85, 2 * H, .34, 1.7, A, .985)
            box(0, 11.35, H - 1.2, 2 * H - 1.7, .7, .3, B)
            if not far:
                for k in range(26): lathe(-10.4 + k * .832, 10.24, H + .06, [(0, .1), (.18, .06), (.32, .012)], gold, 4)
                for k in range(15): bud(-9.1 + k * 1.3, 11.7, H - 1.2, .17, gold, 6)
                for k in range(14): jewel_z(-8.45 + k * 1.3, 11.35, H - 1.05, .2, .2, A)
                for k in range(25):  # 檐口一排覆莲瓣
                    x = -9.6 + k * .8
                    for s in (-1, 1): sheet([(x, 10.96, H + .02), (x + s * .38, 10.96, H), (x + s * .3, 10.72, H + .12), (x, 10.6, H + .2)][::s], SHELL)
            kiosk(H - 2.6, 11.0, H - 2.6, 1.75, 6.6, A, B, 6 if far else 12, 4 if far else 6)
            if not far: kiosk(0, 11.0, H - 2.3, 1.0, 4.2, A, B, 10)
    # 殿里：地、藻井、莲座
    sheet([(-W, FLOOR, -W), (-W, FLOOR, W), (W, FLOOR, W), (W, FLOOR, -W)], HALL)
    lathe(0, FLOOR, 0, [(0, P['dais'] - .05), (.12, P['dais'] - .05), (.14, P['dais'] - .3)], gold, n24)
    if far: lathe(0, FLOOR, 0, [(0, 2.3), (1.5, 2.2)], SHELL, 10)
    else:
        lotus_base(0, FLOOR + .12, 0, 2.1, 1.38, SHELL, B, 16, 24)
        for j in range(24):  # 藻井：倒垂的莲花
            with at(0, 10.05, 0, 1, tau * j / 24): sheet([(-.2, 0, .5), (.2, 0, .5), (.5, -.12, 3.4), (0, -.4, 4.4), (-.5, -.12, 3.4)], gold if j % 2 else B)
        lathe(0, 9.0, 0, [(0, .02), (.3, .5), (.6, .62), (.9, .8), (1.05, .8)], gold, 16)
    sheet([(-W, 10.06, -W), (W, 10.06, -W), (W, 10.06, W), (-W, 10.06, W)], HALL)
    box(0, 11.0, 0, 2 * H - 3, .3, 2 * H - 3, SHELL)
    # 鼓座和大圆顶
    lathe(0, 11.1, 0, [(0, 6.9), (.4, 6.9), (.5, 6.4), (2.9, 6.3), (3.0, 6.75), (3.3, 6.8), (3.4, 6.5)], A, n24)
    if not far:
        for j in range(16):
            with at(0, 11.7, 0, 1, tau * j / 16):
                fill([(-.72, 0, 6.42), (-.72, 1.1, 6.40), (-.4, 1.6, 6.39), (0, 1.95, 6.38), (.4, 1.6, 6.39), (.72, 1.1, 6.40), (.72, 0, 6.42)][::-1], B)
                for s in (-1, 1): rod((s * .8, 0, 6.42), (s * .8, 1.15, 6.4), .1, gold, n=4); rod((s * .8, 1.15, 6.4), (0, 2.1, 6.38), .1, gold, n=4)
        petals(0, 14.3, 0, 6.2, 6.95, .85, 24, gold, 1)
    dome(0, 14.4, 0, 6.35, 7.6, B, n24)
    prof = [(7.6 * t, 6.35 * k + .07) for t, k in [(0, .93), (.1, 1.0), (.24, 1.05), (.42, 1.0), (.58, .87), (.72, .68), (.85, .44), (.94, .22)]]
    ribs = 8 if far else 16
    for j in range(ribs):
        with at(0, 14.4, 0, 1, tau * j / ribs):
            for (y0, r0), (y1, r1) in zip(prof, prof[1:]):
                a, b = (.14, .14) if far else (.12 * r0 / 6 + .04, .12 * r1 / 6 + .04); sheet([(-a, y0, r0), (a, y0, r0), (b, y1, r1), (-b, y1, r1)][::-1], gold)
    lathe(0, 21.8, 0, [(0, .9), (.25, 1.5), (.55, .8), (.9, 1.15), (1.25, .55), (1.6, .8), (2.0, .3), (4.6, .02)], gold, 6 if far else 16)
    if not far: petals(0, 21.7, 0, .7, 1.7, .5, 14, SHELL, 1)

# ---------- 山顶宫城（远景）：城门、城墙、七重层台、殊胜殿 ----------
def tier(y, half, h, c, trim, n):  # 一层台：墙、拱窗、檐
    box(0, y + h * .5, 0, half * 2, h, half * 2, c, .97)
    box(0, y + h * .05, 0, half * 2.05, h * .1, half * 2.05, trim); box(0, y + h, 0, half * 2.06, h * .1, half * 2.06, trim); box(0, y + h * 1.07, 0, half * 2.0, h * .08, half * 2.0, c)
    for q in range(4):
        with at(angle=q * pi / 2):
            for i in range(n):
                x = half * 1.86 * ((i + .5) / n - .5); w = half * .5 / n; z0, z1 = half * 1.004, half * .985
                fill([(x + w, y + h * .14, z0), (x + w, y + h * .58, z1), (x, y + h * .85, z1), (x - w, y + h * .58, z1), (x - w, y + h * .14, z0)], LAPIS if i % 2 else CRYSTAL)
                pole(x + half * .93 / n, y + h * .1, half * 1.01, half * .028, h * .85, trim, 3)

def tower(x, y, z, r, h, c, d, n=10):  # 一层层收上去的塔身，每层一道檐
    y0, k = 0, 1
    for i, t in enumerate((.34, .2, .15, .11)):
        lathe(x, y + h * y0, z, [(0, r * k * 1.04), (h * t * .86, r * k * .92)], c, n)
        lathe(x, y + h * (y0 + t * .86), z, [(0, r * k * .95), (h * t * .06, r * k * 1.25), (h * t * .14, r * k * .85)], d, n)
        y0 += t; k *= .77
    dome(x, y + h * y0, z, r * k * 1.1, h * .09, GOLD, n, 1)
    lathe(x, y + h * (y0 + .085), z, [(0, r * .1), (h * .02, r * .17), (h * .13, .01)], GOLD, 5)

GW, GH, WH = 6.35, 25.4, 30.2  # 门高 : 门广 = 2 : 1；城墙高 : 门高 = 100 : 60，压缩后
def city():
    with model('city', 'gatehouse', unit=.005, reach=9):
        for s in (-1, 1):
            x = s * (GW + 6)
            box(x, WH / 2, 0, 12, WH, 13, GOLD, .97)
            for y, h, c in ((.8, 1.6, SHELL), (2.0, .5, AGATE), (10.2, .7, SHELL), (19.6, .7, SHELL), (WH - .6, 1.2, SHELL), (WH - 1.6, .5, AGATE)): box(x, y, 0, 12.7, h, 13.7, c)
            for y, hh in ((3.4, 6), (11.6, 7), (20.8, 7)):
                for k in (-3, 0, 3):
                    X = x + k; w = 1.05; z = 6.62 - y * .006
                    arch = [(-w, 0), (-w, hh * .6), (-w * .62, hh * .8), (0, hh), (w * .62, hh * .8), (w, hh * .6), (w, 0)]
                    fill([(X + a, y + b, z) for a, b in arch][::-1], LAPIS if k else CRYSTAL)
                    for (a, b), (c, d) in zip(arch, arch[1:]): rod((X + a, y + b, z + .05), (X + c, y + d, z + .05), .15, SHELL, n=5)
                    box(X, y - .1, z + .1, 2.7, .3, .7, SHELL)
            for k in (-4.6, -1.5, 1.5, 4.6): lathe(x + k, 2.2, 6.75, [(0, .75), (.7, .75), (.9, .42), (25.4, .34), (25.8, .7), (26.6, .75)], SHELL, 8)
            for k in range(11): jewel_z(x + (k - 5) * 1.05, 10.2, 6.9, .34); jewel_z(x + (k - 5) * 1.05, 19.6, 6.9, .34)
            tower(x, WH, 0, 5.2, 24, SHELL, GOLD, 16)
            for a in (-1, 1): kiosk(x + a * 4.6, WH + .1, 4.6, 1.5, 6.5, SHELL, GOLD, 10)
            pts = [(GW, 0), (GW, GH * .62), (GW * .86, GH * .76), (GW * .5, GH * .88), (0, GH)]  # 火焰形的门洞
            for (a, b), (c, d) in zip(pts, pts[1:]):
                if b != 0:
                    for z in (6.2, -6.2): sheet([(s * a, b, z), (s * c, d, z), (s * c, WH, z), (s * a, WH, z)][::-s if z > 0 else s], GOLD)
                sheet([(s * a, b, 6.2), (s * a, b, -6.2), (s * c, d, -6.2), (s * c, d, 6.2)][::s], LAPIS)
                rod((s * a, b, 6.45), (s * c, d, 6.45), .62, SHELL, n=8); rod((s * (a + .9), b + (0 if b == 0 else .7), 6.35), (s * (c + .9), d + .9, 6.35), .34, RUBY, n=6)
                for t in (.1, .3, .5, .7, .9): jewel_z(s * (a + (c - a) * t + (1.9 if b < GH * .7 else .5)), b + (d - b) * t + (0 if b < 1 else 1.7), 6.5, .42)
            cbox(s * GW * 1.02, 1.4, 6.6, 1.9, 2.8, 1.9, SHELL, .12)
        box(0, WH + .7, 0, 2 * GW + 1.4, 1.4, 11, SHELL); box(0, WH + 1.6, 0, 2 * GW + 3, .4, 12.4, AGATE)
        for k in range(3): kiosk((k - 1) * 4.6, WH + 1.8, 3.2, 1.7, 7.5, SHELL, GOLD, 12)
        tower(0, WH + 1.8, -1.5, 5.4, 31, GOLD, AGATE, 18)
    with model('city', 'wall', unit=.005, reach=8):  # 二十四米一段的城墙
        box(0, WH / 2 - 2, 0, 24, WH - 4, 5, GOLD, .98)
        for y, h, c in ((.8, 1.6, SHELL), (2.0, .5, AGATE), (13.2, .8, SHELL), (WH - 4.4, .9, AGATE), (WH - 3.5, 1.2, SHELL)): box(0, y, 0, 24, h, 5.9, c)
        for i in range(6):
            x = -10 + 4 * i
            for s in (-1, 1):
                with at(0, 0, 0, 1, 0 if s > 0 else pi):
                    for y, hh, c in ((3.6, 8, CRYSTAL), (14.8, 8.6, LAPIS)):
                        w = 1.15; arch = [(-w, 0), (-w, hh * .62), (-w * .62, hh * .8), (0, hh), (w * .62, hh * .8), (w, hh * .62), (w, 0)]
                        fill([(x + a, y + b, 2.53) for a, b in arch][::-1], c)
                        for (a, b), (e, d) in zip(arch, arch[1:]): sheet([(x + a, y + b, 2.62), (x + e, y + d, 2.62), (x + e * 1.2, y + d + .3, 2.55), (x + a * 1.2, y + b + (.3 if b else 0), 2.55)][::-1], SHELL)
                    pole(x + 2, 2.2, 2.6, .34, WH - 7, SHELL, 6)
            for k in (0, 1): bud(x + k * 2, WH - 2.9, 1.6, .62, GOLD, 6)
        tower(-12, 0, 0, 3.7, WH + 14, SHELL, GOLD, 12)
    with model('city', 'palace', unit=.01, reach=14):  # 殊胜殿：层台七重，越高越窄
        y, half = 0, 36
        cols = [SHELL, GOLD, CRYSTAL, GOLD, SHELL, GOLD, SHELL]
        for i in range(7):
            h = [8, 7.6, 7.4, 7, 6.4, 5.8, 5.2][i]
            tier(y, half, h, cols[i], AGATE if i % 2 else GOLD, max(3, 9 - i))
            if i < 6:
                for a in range(4):
                    b = a * pi / 2 + pi / 4; r = (half - 2) * sqrt(2)
                    tower(r * cos(b), y + h, r * sin(b), 2.5 + .22 * (6 - i), 15 + (6 - i) * 1.3, SHELL if i % 2 else GOLD, AGATE if i % 2 else GOLD, 6)
                for q in range(4):
                    with at(angle=q * pi / 2):
                        for k in ((0,) if i > 3 else (-.5, 0, .5)): dome(k * half, y + h * 1.1 + 2.6, half - 2.4, 1.9, 2.8, GOLD, 7, 1); box(k * half, y + h * 1.1 + 1.3, half - 2.4, 2.8, 2.6, 2.8, SHELL); lathe(k * half, y + h * 1.1 + 5.2, half - 2.4, [(0, .3), (1.6, .02)], GOLD, 4)
            y += h; half -= 4.8
        lathe(0, y, 0, [(0, 6.6), (.9, 5.9), (5, 5.7), (5.6, 6.8), (6.2, 6.8)], SHELL, 24)
        dome(0, y + 6.2, 0, 6.5, 9, GOLD, 24)
        lathe(0, y + 15, 0, [(0, .9), (.6, 1.8), (1.3, .9), (2.1, 1.4), (3, .7), (3.9, 1), (5, .4), (11, .02)], GOLD, 12)
