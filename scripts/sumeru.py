"""须弥山的模型（#674）：山体、阶道两旁的宝墙栏楯行树、四天王宫、山顶宫城。
  blender -b --factory-startup --python-exit-code 1 -P scripts/sumeru.py
尺寸只从 shared/sumeru.js 读（用 node 印成 JSON）；依据见 docs/sutra/places/sumeru.md。
输出 public/models/sumeru-{mountain,kit,city}.bin，格式同 landscape.js 的 unpack：
每个顶点 int16 坐标、颜色（这里存遮蔽 AO 或固定色）、一个材质号 surface。
材质号：0 固定色；5 金；10、11 = 成对的甲、乙（墙和门、栏和桄、网和铃、树和叶，画面里按每一件换七宝）；
20–27 = 指定的一宝；40 罗网。山体：颜色 R = 遮蔽，G = 杂色七宝的多少，B = 每块石的深浅。
"""
import bpy, json, struct, subprocess, sys, tempfile
import numpy as np
from math import sin, cos, pi, tau, sqrt
from pathlib import Path
from contextlib import contextmanager
from mathutils import Vector
from mathutils.bvhtree import BVHTree

root = Path(__file__).resolve().parents[1]
world = json.loads(subprocess.check_output(['node', '--input-type=module', '-e',
    "import * as s from './shared/sumeru.js'; console.log(JSON.stringify({stages:s.STAGES,palaces:s.PALACES,half:s.PALACE_HALF}))"], cwd=root))
S = {s['key']: s for s in world['stages']}
rng = np.random.default_rng(674)

# 借用 temple.py 的建模函数（只执行定义，不建那座寺）
tmp = Path(tempfile.mkdtemp()) / 'none.json'
tmp.write_text('{}')
sys.argv.append(str(tmp))
kit = {'__name__': 'kit', '__file__': str(root / 'scripts/temple.py')}
exec(compile((root / 'scripts/temple.py').read_text(encoding='utf8'), 'temple.py', 'exec'), kit)
at, sheet, box, lathe, pole, ball, rod = (kit[k] for k in ('at', 'sheet', 'box', 'lathe', 'pole', 'ball', 'rod'))
gold = kit['gold']
A, B, NET, CORE = 0xA0A0A0, 0xB0B0B0, 0xC0C0C0, 0xB0B0B1  # CORE：乙，叶心，深一点
GOLD, SILVER, CRYSTAL, LAPIS, RUBY, AGATE, SHELL, MANY = (0xD00000 + i for i in range(8))
TAGS = {gold: 5, A: 10, B: 11, CORE: 11, NET: 40, **{0xD00000 + i: 20 + i for i in range(8)}}
files = {}

def occlusion(points, normals, tree, reach, rays=40, lift=.02):
    g = np.random.default_rng(1)
    d = g.normal(size=(rays, 3)); d /= np.linalg.norm(d, axis=1)[:, None]
    out = np.ones(len(points))
    for i, (p, n) in enumerate(zip(points, normals)):
        q = d + n * 1.02
        q /= np.linalg.norm(q, axis=1)[:, None]
        o = Vector(p + n * lift)
        hit = 0
        for r in q:
            h = tree.ray_cast(o, Vector(r), reach)
            if h[0] is not None: hit += 1 - .6 * h[3] / reach
        out[i] = 1 - hit / rays
    return out

def save(file, name, v, tri, rgb, tag, unit):
    files.setdefault(file, []).append((name, np.asarray(v, float), np.asarray(tri, 'u4').reshape(-1, 3), np.asarray(rgb), np.asarray(tag), unit))
    print(file, name, len(v), 'verts', len(tri), 'tris', flush=True)
    m = bpy.data.meshes.new(name)
    m.from_pydata([(a, -c, b) for a, b, c in np.asarray(v).tolist()], [], np.asarray(tri).tolist())
    o = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(o)

@contextmanager
def model(file, name, unit=.001, reach=1.2, floor=True):
    kit['verts'], kit['faces'], kit['colors'], kit['paint'] = [], [], [], []
    yield
    v, faces, colors = np.array(kit['verts'], float), kit['faces'], kit['colors']
    m = bpy.data.meshes.new('tmp')
    m.from_pydata([(a, -c, b) for a, b, c in v.tolist()], [], faces)
    m.calc_loop_triangles()
    tri = np.array([t.vertices[:] for t in m.loop_triangles])
    n = np.zeros_like(v)
    fn = np.cross(v[tri[:, 1]] - v[tri[:, 0]], v[tri[:, 2]] - v[tri[:, 0]])
    for k in range(3): np.add.at(n, tri[:, k], fn)
    n /= np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]
    vs, ts = v.tolist(), tri.tolist()
    if floor:
        k = len(vs); vs += [(-99, -.01, -99), (99, -.01, -99), (99, -.01, 99), (-99, -.01, 99)]; ts += [(k, k + 2, k + 1), (k, k + 3, k + 2)]
    tree = BVHTree.FromPolygons(vs, ts)
    mid, cnt = np.zeros_like(v), np.zeros(len(v))
    for k in range(3): np.add.at(mid, tri[:, k], v[tri].mean(1)); np.add.at(cnt, tri[:, k], 1)
    p = v * .6 + mid / np.maximum(cnt, 1)[:, None] * .4  # 往面的中间挪一点也量：大片墙的角常埋在柱脚、檐口里，只量角上整片都发黑
    ao = np.max([occlusion(q, s * n, tree, reach) for q in (v, p) for s in (1, -1)], 0)  # 面片正反不一，取露在外面的一边
    ao = (.12 + .88 * ao) ** .55  # 档里存 sRGB，读的时候会变回线性
    ao *= np.array([.62 if c == CORE else 1 for c in colors])
    rgb = [[int(255 * a)] * 3 if c in TAGS else [int(((c >> s) & 255) * a) for s in (16, 8, 0)] for c, a in zip(colors, ao)]
    save(file, name, v, tri, rgb, [TAGS.get(c, 0) for c in colors], unit)

# ---------- 构件 ----------
def bud(x, y, z, r, c, n=6):  # 莲苞顶
    lathe(x, y, z, [(0, r * .55), (r * .9, r), (r * 2.6, .01)], c, n)

def jewel(x, y, z, w, h, d, c):  # 墙上的菱形宝石，朝 ±x
    s = 1 if d > 0 else -1
    p = [(x, y + h, z), (x, y, z + w), (x, y - h, z), (x, y, z - w)]
    for i in range(4): sheet([p[i], p[(i + 1) % 4], (x + d, y, z)][::s], c)

def wall_run(z0, z1, gems):
    m, l = (z0 + z1) / 2, z1 - z0
    box(0, .13, m, .46, .26, l, A)
    box(0, .76, m, .28, 1.0, l, A)
    box(0, 1.32, m, .46, .13, l, A)
    for i in range(gems):
        z = z0 + l * (i + .5) / gems
        for s in (-1, 1): jewel(s * .14, .78, z, .3, .34, s * .09, B)
        bud(0, 1.38, z, .13, A, 5)

def kiosk(x, y, z, r, h, c, d, n=8, posts=4, trim=gold):  # 楼阁台观：四柱圆顶小亭
    box(x, y + h * .03, z, r * 2, h * .06, r * 2, c)
    for i in range(posts):
        a = tau * (i + .5) / posts
        pole(x + r * .98 * cos(a), y + h * .06, z + r * .98 * sin(a), r * .1, h * .4, c, 5)
    box(x, y + h * .49, z, r * 2.3, h * .06, r * 2.3, trim)
    dome(x, y + h * .52, z, r * .92, h * .33, d, n)
    lathe(x, y + h * .84, z, [(0, r * .16), (h * .05, r * .2), (h * .16, .005)], trim, 5)

def jewel_z(x, y, z, w):  # 朝 +z 的众宝
    p = [(x, y + w, z), (x + w, y, z), (x, y - w, z), (x - w, y, z)]
    for i in range(4): sheet([p[i], p[(i + 1) % 4], (x, y, z + w * .5)], (RUBY, CRYSTAL, LAPIS, SHELL)[int(abs(x) * 7) % 4])

def dome(x, y, z, r, h, c, n=12):
    lathe(x, y, z, [(h * t, r * k) for t, k in [(0, .93), (.18, 1.04), (.42, 1.0), (.66, .77), (.85, .44), (1, .1)]], c, n)

def lotus_base(x, y, z, r, h, c, d, n=12):  # 莲座
    lathe(x, y, z, [(0, r * 1.05), (h * .2, r * 1.05), (h * .22, r * .8), (h * .5, r * .72), (h * .75, r * .95), (h, r * .98)], c, 20)
    for j in range(n):
        with at(x, y, z, 1, tau * j / n):
            w = r * tau / n * .5
            for s in (-1, 1): sheet([(0, h * .45, r * .72), (s * w, h * .72, r * .98), (0, h * 1.12, r * 1.2), (0, h * .7, r * 1.02)][::-s], d)

with model('kit', 'wall'): wall_run(0, 4, 3)
with model('kit', 'gate', reach=1.6):
    wall_run(0, .95, 1); wall_run(3.05, 4, 1)
    for z in (1.1, 2.9):
        box(0, 1.2, z, .62, 2.4, .42, A); bud(0, 2.72, z, .17, gold, 6)
        for s in (-1, 1): jewel(s * .31, 1.5, z, .13, .42, s * .07, B)
    box(0, 2.56, 2, .74, .32, 2.5, A)
    for s in (-1, 1):  # 两扇门和门钉
        for q in (-1, 1):
            box(s * .06, 1.2, 2 + q * .345, .08, 2.36, .66, B)
            for i in range(3): jewel(s * .1, .55 + i * .65, 2 + q * .345, .1, .14, s * .05, gold)
    kiosk(0, 2.72, 2, .5, 1.9, A, B)
with model('kit', 'rail', reach=.7):  # 栏楯：甲做栏，乙做桄；上面张网悬铃
    for z, h in ((0, 2.62), (2, 1.02)):
        box(0, h / 2, z, .13 if h < 2 else .1, h, .13 if h < 2 else .1, A)
        bud(0, h, z, .1, A, 5)
    for y, w in ((.12, .12), (.62, .07), (.92, .13)): box(0, y, 2, w, .08, 4, A)
    for i in range(8):
        z = .25 + i * .5
        sheet([(-.03, .16, z), (.03, .16, z), (.03, .58, z), (-.03, .58, z)], B)
        sheet([(0, .16, z - .035), (0, .16, z + .035), (0, .58, z + .035), (0, .58, z - .035)], B)
        sheet([(0, .87, z), (0, .77, z + .1), (0, .67, z), (0, .77, z - .1)], B)
    for i in range(5):  # 铃挂在网的下沿（和 net 同一条垂线）
        t = (i + .5) / 5
        y = 2.55 - 1.5 * t * (1 - t) - .62
        lathe(0, y - .2, 4 * t, [(0, .1), (.17, .03)], B, 4)
with model('kit', 'net', reach=.1, floor=False):
    n = 10
    for i in range(n):
        a, b = i / n, (i + 1) / n
        f = lambda t: 2.55 - 1.5 * t * (1 - t)
        sheet([(0, f(a), 4 * a), (0, f(b), 4 * b), (0, f(b) - .62, 4 * b), (0, f(a) - .62, 4 * a)], NET)

def fan(c, reach, droop, w, n):
    for s in (-1, 1):
        rim = [(s * w * sin(pi * k / n * .5), droop * (k / n - 1) + reach * .12, reach * (.55 + .45 * cos(pi * .5 * k / n))) for k in range(n + 1)]
        rim = [(x, y + (.045 if k % 2 else -.045), z) for k, (x, y, z) in enumerate(rim)]  # 扇叶的褶
        i = kit['points']([(0, .02, .06)], CORE); kit['points'](rim, c)
        for k in range(n): kit['face'](i, i + 1 + k, i + 2 + k)

with model('kit', 'tala', reach=1.5):  # 多罗树（起世经卷一「七重多羅行樹」）：扇叶
    lathe(0, 0, 0, [(0, .2), (.25, .12), (1.3, .085), (2.45, .075)], A, 6)
    for lay, (cnt, y, tilt, r) in enumerate([(7, 2.40, -.35, 1.0), (6, 2.44, .22, .95), (4, 2.46, .8, .8)]):
        for j in range(cnt):
            with at(0, y, 0, 1, tau * (j + lay * .37) / cnt):
                k = len(kit['verts'])
                fan(B, r, .25, .46, 3)
                for q in range(k, len(kit['verts'])):  # 绕树心抬起或垂下
                    x, yy, z = kit['verts'][q]
                    h = sqrt(x * x + z * z)
                    kit['verts'][q] = (x * cos(tilt), yy + h * sin(tilt), z * cos(tilt))
    for j in range(2): lathe(.16 * cos(j * 3.1), 2.2, .16 * sin(j * 3.1), [(0, .03), (.1, .1), (.2, .02)], B, 4)

with model('kit', 'scent', reach=2):  # 山上的香树
    leaf, trunk = 0x3f8f6c, 0x6d4a35
    lathe(0, -.6, 0, [(0, .3), (1.6, .16), (2.6, .1)], trunk, 5)
    for j, (x, y, z, r) in enumerate([(0, 2.8, 0, 1.3), (.85, 2.15, .4, .9), (-.75, 2.25, -.35, .95), (-.1, 3.65, .1, .75)]):
        lathe(x, y - r * .55, z, [(0, r * .55), (r * .4, r), (r * .9, r * .75), (r * 1.2, r * .1)], kit['tint'](leaf, .85 + .1 * j), 6)
with model('kit', 'lotus', reach=.4, floor=False):
    for lay, (n, r, y) in enumerate([(9, .62, .13), (7, .42, .32)]):
        for i in range(n):
            with at(0, 0, 0, 1, tau * (i + .5 * lay) / n):
                w = r * 2.1 / n
                for s in (-1, 1): sheet([(0, .02, .07), (s * w, y * .7, r * .62), (0, y + .1, r)][::s], A)
    lathe(0, .02, 0, [(0, .06), (.17, .12)], gold, 6)
    for q in ((.62, .5), (-.75, .3), (.1, -.85)):  # 叶
        i = kit['points']([(q[0] + .42 * cos(tau * k / 7), -.02, q[1] + .42 * sin(tau * k / 7)) for k in range(7)][::-1], 0x2f7d63)
        kit['face'](*range(i, i + 7))
with model('kit', 'podium', reach=1.2): lotus_base(0, 0, 0, 1.35, .7, A, B, 14)

H = world['half']
with model('kit', 'palace', unit=.0015, reach=2.5):  # 四天王宫：八米见方，正中留座
    for i in range(3): box(0, .15 + .3 * i, 0, 2 * H - .1 - .5 * i, .3, 2 * H - .1 - .5 * i, SHELL if i % 2 == 0 else A)
    for q in range(4):
        with at(angle=q * pi / 2):
            for i in range(3): box(0, .15 + .3 * i, H - .16 - i * .25, 2.6, .3 + .01, .3, gold if i == 1 else SHELL)
            for x in (-3.05, -1.45, 1.45):  # 十二根柱
                lathe(x, .9, 3.05, [(0, .32), (.22, .32), (.26, .2), (1.9, .18), (1.95, .24), (2.1, .24), (2.15, .17), (3.4, .15), (3.75, .34), (3.9, .36)], A, 8)
                for k in range(6):
                    with at(x, 4.35, 3.05, 1, tau * k / 6): sheet([(-.1, 0, .16), (.1, 0, .16), (0, .42, .42)], gold)
            for s in (-1, 1): # 门楣火焰券
                pts = [(1.27, 0), (1.27, .2), (1.0, .62), (.5, .95), (0, 1.35)]
                for k in range(4):
                    (a, b), (c, d) = pts[k], pts[k + 1]
                    sheet([(s * a, 3.75 + b, 3.16), (s * c, 3.75 + d, 3.16), (s * c, 5.0, 3.16), (s * a, 5.0, 3.16)][::-s], B)
            box(0, 5.02, 3.05, 6.9, .42, .62, A)
            box(0, 5.3, 3.22, 7.5, .14, 1.0, gold)
            for k in range(9):  # 檐下悬铃
                lathe(-3.2 + k * .8, 4.98, 3.66, [(0, .1), (.12, .06), (.24, .02)], B, 5)
            for k in range(8): bud(-3.15 + k * .9, 5.36, 3.45, .13, gold, 5)
            kiosk(2.85, 5.36, 2.85, .62, 2.6, A, B, 8)
            with at(0, 6.1, 1.9):  # 鼓座上的假窗
                sheet([(-.55, -.3, .16), (.55, -.3, .16), (.55, .35, .16), (0, .75, .16), (-.55, .35, .16)], gold)
                sheet([(-.4, -.3, .19), (.4, -.3, .19), (.4, .3, .19), (0, .58, .19), (-.4, .3, .19)], B)
    box(0, 5.36, 0, 6.4, .1, 6.4, A)
    lathe(0, 5.4, 0, [(0, 2.35), (.1, 2.05), (1.3, 2.0), (1.4, 2.3), (1.55, 2.3)], A, 24)
    dome(0, 6.95, 0, 2.2, 2.5, B, 24)
    for j in range(12):  # 金肋
        with at(0, 6.95, 0, 1, tau * j / 12):
            prof = [(2.5 * t, 2.2 * k + .035) for t, k in [(0, .93), (.18, 1.04), (.42, 1.0), (.66, .77), (.85, .44), (1, .1)]]
            for (y0, r0), (y1, r1) in zip(prof, prof[1:]): sheet([(-.05, y0, r0), (.05, y0, r0), (.05, y1, r1), (-.05, y1, r1)], gold)
    lathe(0, 9.4, 0, [(0, .3), (.12, .55), (.25, .3), (.4, .42), (.55, .2), (.7, .3), (.9, .12), (1.9, .01)], gold, 10)
    lotus_base(0, .9, 0, 1.45, .6, SHELL, B, 16)

# ---------- 山顶宫城（远景）：城门、城墙、七重层台、殊胜殿 ----------
def tier(y, half, h, c, trim, n):  # 一层台：墙、拱窗、檐
    box(0, y + h / 2, 0, half * 2, h, half * 2, c, .97)
    box(0, y + h, 0, half * 2.04, h * .1, half * 2.04, trim)
    for q in range(4):
        with at(angle=q * pi / 2):
            for i in range(n):
                x = half * 1.86 * ((i + .5) / n - .5)
                w = half * .55 / n
                z0, z1 = half * 1.004, half * .985
                sheet([(x - w, y + h * .1, z0), (x + w, y + h * .1, z0), (x + w, y + h * .55, z1), (x, y + h * .82, z1), (x - w, y + h * .55, z1)], LAPIS)

def tower(x, y, z, r, h, c, d, n=10):
    # 一层层收上去的塔身，每层一道檐；不做圆筒加尖顶
    y0, k = 0, 1
    for i, t in enumerate((.34, .2, .15, .11)):
        lathe(x, y + h * y0, z, [(0, r * k * 1.04), (h * t * .86, r * k * .92)], c, n)
        lathe(x, y + h * (y0 + t * .86), z, [(0, r * k * .95), (h * t * .06, r * k * 1.2), (h * t * .14, r * k * .85)], d, n)
        y0 += t; k *= .77
    dome(x, y + h * y0, z, r * k * 1.1, h * .09, GOLD, n)
    lathe(x, y + h * (y0 + .085), z, [(0, r * .1), (h * .02, r * .17), (h * .13, .01)], GOLD, 5)

TOP = S['summit']['y1']
END = S['summit']['z1']
with model('city', 'gatehouse', unit=.005, reach=6):  # 城门，门洞和山顶平台同宽
    w = S['summit']['half']
    for s in (-1, 1):
        box(s * (w + 3.2), 5.5, 0, 6.4, 11, 6, GOLD, .96)
        for y in (1, 5.4, 10.6): box(s * (w + 3.2), y, 0, 6.8, .5, 6.4, AGATE if y > 2 else SHELL)
        for y in (2.1, 6.6):
            for x in (-1.6, 1.6):
                k = s * (w + 3.2) + x
                sheet([(k - .9, y, 3.03), (k + .9, y, 3.03), (k + .9, y + 1.7, 2.98), (k, y + 2.8, 2.96), (k - .9, y + 1.7, 2.98)], LAPIS)
        for x in (-3.2, 0, 3.2):  # 壁柱
            lathe(s * (w + 3.2) + x, 1.2, 3.0, [(0, .5), (.5, .5), (.6, .3), (8.2, .26), (8.5, .5), (9.1, .55)], SHELL, 8)
        for y in (2.1, 6.6):
            for x in (-1.6, 1.6):  # 窗套
                k = s * (w + 3.2) + x
                pts = [(-1.02, -.15), (-1.02, 1.75), (0, 3.05), (1.02, 1.75), (1.02, -.15)]
                for (a, b), (c, d) in zip(pts, pts[1:]): rod((k + a, y + b, 3.06), (k + c, y + d, 3.03), .11, AGATE, n=4)
        for k in range(9): jewel_z(s * (w + 3.2) + (k - 4) * .7, 5.4, 3.3, .22)
        tower(s * (w + 3.2), 11, 0, 2.6, 12, SHELL, GOLD, 12)
        kiosk(s * 4.2, 11.9, 0, 1.2, 4.6, SHELL, GOLD, 8)
        pts = [(w, 0), (w, 5.2), (w * .82, 7.3), (w * .45, 8.8), (0, 10.4)]
        for k in range(1, 4):  # 火焰形的门洞
            (a, b), (c, d) = pts[k], pts[k + 1]
            for z in (2.2, -2.2): sheet([(s * a, b, z), (s * c, d, z), (s * c, 11.4, z), (s * a, 11.4, z)][::-s if z > 0 else s], GOLD)
            sheet([(s * a, b, 2.2), (s * a, b, -2.2), (s * c, d, -2.2), (s * c, d, 2.2)][::s], LAPIS)
            rod((s * a, b, 2.3), (s * c, d, 2.3), .26, SHELL, n=6); rod((s * a * 1.04, b + .62, 2.25), (s * c * 1.04, d + .62, 2.25), .16, RUBY, n=5)
            for t in (.2, .5, .8): jewel_z(s * (a + (c - a) * t) * 1.1, b + (d - b) * t + 1.15, 2.2, .24)
    box(0, 11.65, 0, 2 * w + .6, .6, 5, SHELL)
    tower(0, 11.9, 0, 2.9, 14, GOLD, AGATE, 14)
with model('city', 'wall', unit=.005, reach=5):  # 十二米一段的城墙，画面里排成一圈
    box(0, 3.4, 0, 12, 6.8, 2.2, GOLD, .97)
    for y, c in ((.4, SHELL), (6.7, AGATE)): box(0, y, 0, 12, .6, 2.6, c)
    for i in range(4):
        x = -4.5 + 3 * i
        for s in (-1, 1): sheet([(x - .8, 1.6, s * 1.09), (x + .8, 1.6, s * 1.09), (x + .8, 3.9, s * 1.07), (x, 5.2, s * 1.06), (x - .8, 3.9, s * 1.07)][::s], CRYSTAL)
        bud(x, 6.95, 0, .55, GOLD, 5)
    tower(-6, 0, 0, 1.9, 14, SHELL, GOLD, 8)
with model('city', 'palace', unit=.005, reach=9):  # 殊胜殿：层台七重，越高越窄
    y, half = 0, 25
    cols = [SHELL, GOLD, CRYSTAL, GOLD, SHELL, GOLD, SHELL]
    for i in range(7):
        h = [4.2, 4.6, 5, 5, 4.6, 4.2, 4][i]
        tier(y, half, h, cols[i], AGATE if i % 2 else GOLD, max(3, 9 - i))
        if i < 6:
            for a in range(4):
                b = a * pi / 2 + pi / 4
                r = (half - 1.4) * sqrt(2)
                tower(r * cos(b), y + h, r * sin(b), 1.9 + .15 * (6 - i), 9 + (6 - i) * .9, SHELL if i % 2 else GOLD, AGATE if i % 2 else GOLD, 8)
            for q in range(4):
                with at(angle=q * pi / 2): kiosk(0, y + h, half - 1.6, 1.3, 5, SHELL, GOLD, 8)
        y += h
        half -= 3.35
    lathe(0, y, 0, [(0, 4.4), (.6, 3.9), (4, 3.8), (4.4, 4.5), (4.9, 4.5)], SHELL, 20)
    dome(0, y + 4.9, 0, 4.3, 6, GOLD, 20)
    lathe(0, y + 10.8, 0, [(0, .6), (.4, 1.2), (.9, .6), (1.5, .95), (2.1, .45), (2.7, .65), (3.4, .25), (7.5, .01)], GOLD, 10)

# ---------- 山体 ----------
def layer_grid(size, seed, shape):
    g = np.random.default_rng(seed)
    return g.random((*shape, 3)), size

def worley(x, z, cells, size, x0=-140, z0=-270):  # 最近的石柱：回传柱心坐标和随机数
    u, v = (x - x0) / size, (z - z0) / size
    iu, iv = np.floor(u).astype(int), np.floor(v).astype(int)
    best = np.full(x.shape, 1e9); cx = np.zeros_like(x); cz = np.zeros_like(x); r = np.zeros_like(x)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            i, j = np.clip(iu + a, 0, cells.shape[0] - 1), np.clip(iv + b, 0, cells.shape[1] - 1)
            px, pz = i + .1 + .8 * cells[i, j, 0], j + .1 + .8 * cells[i, j, 1]
            d = (px - u) ** 2 + (pz - v) ** 2
            m = d < best
            best = np.where(m, d, best); cx = np.where(m, px * size + x0, cx); cz = np.where(m, pz * size + z0, cz); r = np.where(m, cells[i, j, 2], r)
    return cx, cz, r

def noise(x, z, size, seed):
    g = np.random.default_rng(seed).random((90, 90))
    u, v = x / size + 31.7, z / size + 47.3
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    f, h = u - i, v - j
    f, h = f * f * (3 - 2 * f), h * h * (3 - 2 * h)
    q = lambda a, b: g[a % 90, b % 90]
    return (q(i, j) * (1 - f) + q(i + 1, j) * f) * (1 - h) + (q(i, j + 1) * (1 - f) + q(i + 1, j + 1) * f) * h

ss = lambda a, b, t: np.clip((t - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((t - a) / (b - a), 0, 1))
GARDEN = 14  # 七重墙、栏、网、树占的宽度；和 sumeru-scene.js 的 ROWS * ROW 一致（测试会查）
PEAK, SPAN = 78, 25  # 四峰的高、底半径
PEAKS = [(sx * 49, z, sx, sz) for sx in (-1, 1) for z, sz in ((-136, 1), (-214, -1))]
LEVEL = [S[k]['y1'] for k in ('lower', 'middle', 'upper', 'crest')]

def gully(z):  # 阶道和花园占的半宽
    g = np.full(z.shape, 34.5)
    for k in ('lower', 'rest1', 'middle', 'rest2', 'upper'):
        s = S[k]
        g = np.where((z <= s['z0']) & (z > s['z1']), s['half'] + GARDEN + .3, g)
    g = np.where(z > S['lower']['z0'], S['lower']['half'] + GARDEN + 3, g)
    s = S['crest']
    g = np.where(z <= s['z0'], s['half'] + 6.2, g)
    return g

def height(x, z):
    wx, wz = x + 5 * (noise(x, z, 17, 1) - .5), z + 5 * (noise(x, z, 17, 2) - .5)
    cx, cz, r = worley(wx, wz, big, 6.5)
    sx, sz, q = worley(wx, wz, small, 2.4)
    mx, mz = cx * .55 + sx * .45, cz * .55 + sz * .45
    ax = np.abs(mx)
    # 四层级，由水际到山顶等高；往外伸出的宽度由下往上减半（俱舍论卷十一）
    fronts = [S['lower']['z1'] + 6, S['middle']['z1'] + 4, S['upper']['z1'] - 1, S['crest']['z0'] - 1.5]
    outs = [80, 64, 56, 52]
    lev = np.full(x.shape, -3.0)
    lev = np.where((mz < 11) & (ax < 88) & (mz > -262), 1.0, lev)
    for y, f, o in zip(LEVEL, fronts, outs):
        lev = np.where((mz < f) & (ax < o) & (mz > -262 + (80 - o) * .8), y, lev)
    # 夹着阶道的峭壁
    d = ax - gully(mz)
    amp = np.interp(-mz, [-12, -4, 10, 30, 46, 58, 64, 104, 112], [6, 21, 23, 18, 11, 4, 0, 0, 0])
    near = ss(0, 5, d) * (1 - ss(16, 44, d))
    lev += np.where(lev > -1, amp * near * (.25 + 1.05 * r), 0)
    lev += np.where(lev > -1, (q - .5) * 1.5 + (r > .72) * (lev < 20) * 5 * q * ss(20, 44, d), 0)
    # 山顶四角四峰（俱舍论卷十一；起世经卷一「四面挺出，曲臨海上」）
    for px, pz, _, _ in PEAKS:
        t = np.hypot(mx - px, mz - pz) / SPAN
        lev = np.maximum(lev, np.where(t < 1, TOP + PEAK * np.clip(1 - t, 0, 1) ** 1.25 * (.74 + .36 * r) - 1, -9))
    lev = np.where(ax > 88, -3, lev)
    # 顶面不是平的：一点起伏和缓坡
    lev += .5 * (noise(x, z, 3.1, 5) - .5) + .12 * ((x - sx) * (q - .5) * 2 + (z - sz) * (r - .5) * 2)
    ax = np.abs(x)
    g = gully(z)
    # 走得到的地方和花园下面压低，由程序的地面盖住
    floor = np.interp(-z, *zip(*sorted((-s[a], s[b]) for s in world['stages'] for a, b in (('z0', 'y0'), ('z1', 'y1')))))
    inside = (ax < g) & (z < 16) & (z > END - 4)
    lev = np.where(inside, np.minimum(lev, floor - 1.2), lev)
    plateau = (z <= END - 4) & (z > -206) & (ax < 31)
    lev = np.where(plateau, TOP - .15, lev)
    lev = np.where((z > 11) & (ax < 60), np.minimum(lev, -1.4), lev)
    kings = (z <= S['kings']['z0']) & (z > S['kings']['z1']) & (ax < 36)
    return np.where(kings, np.minimum(lev, S['kings']['y0'] - 1.2), lev), r, q

big, small = np.random.default_rng(11).random((60, 60, 3)), np.random.default_rng(12).random((130, 130, 3))
step = .72
xs, zs = np.arange(-106, 106.01, step), np.arange(-268, 17, step)
X, Z = np.meshgrid(xs, zs, indexing='ij')
Y, R, Q = height(X, Z)
nx, nz = X.shape
idx = np.arange(nx * nz).reshape(nx, nz)
quad = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], -1).reshape(-1, 4)
V = np.stack([X, Y, Z], -1).reshape(-1, 3)
hidden = ((np.abs(V[:, 0]) < gully(V[:, 2]) - 1.5) & (V[:, 2] > END - 3)) | (V[:, 1] < -2.2)
quad = quad[~hidden[quad].all(1)]
# 峰顶往外、往海的方向弯出去；崖面横向错动，不是一刀切
lean = np.zeros((len(V), 2))
for px, pz, sx, sz in PEAKS:
    near = np.hypot(V[:, 0] - px, V[:, 2] - pz) < SPAN + 2
    t = np.where(near, np.clip((V[:, 1] - TOP) / PEAK, 0, 1.2), 0) ** 1.6
    lean += np.stack([sx * 21 * t, sz * 13 * t], -1)
V[:, 0] += lean[:, 0]; V[:, 2] += lean[:, 1]
free = np.abs(V[:, 0]) > 36
for k in (0, 2): V[:, k] += np.where(free, .9 * (noise(V[:, 0] + V[:, 1] * 1.7, V[:, 2] - V[:, 1] * 1.3, 2.6, 20 + k) - .5), 0)

mesh = bpy.data.meshes.new('raw')
mesh.from_pydata([(a, -c, b) for a, b, c in V.tolist()], [], quad.tolist())
obj = bpy.data.objects.new('raw', mesh)
bpy.context.scene.collection.objects.link(obj)
dec = obj.modifiers.new('d', 'DECIMATE')
dec.ratio = 27000 / (len(quad) * 2)
done = obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
done.calc_loop_triangles()
v = np.array([(p.co.x, p.co.z, -p.co.y) for p in done.vertices])
tri = np.array([t.vertices[:] for t in done.loop_triangles])
bpy.data.objects.remove(obj)
fn = np.cross(v[tri[:, 1]] - v[tri[:, 0]], v[tri[:, 2]] - v[tri[:, 0]])
keep = np.linalg.norm(fn, axis=1) > 1e-6
tri, fn = tri[keep], fn[keep]
used, inv = np.unique(tri, return_inverse=True)
v, tri = v[used], inv.reshape(-1, 3)
if fn[:, 1].sum() < 0: tri, fn = tri[:, ::-1], -fn
n = np.zeros_like(v)
for k in range(3): np.add.at(n, tri[:, k], fn)
n /= np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]
ao = occlusion(v, n, BVHTree.FromPolygons(v.tolist(), tri.tolist()), 16, 48, .15)
peak = np.zeros(len(v))
for px, pz, sx, sz in PEAKS: peak = np.maximum(peak, (np.hypot(v[:, 0] - px - sx * 5, v[:, 2] - pz - sz * 3) < 38) * ss(TOP + 4, TOP + 24, v[:, 1]))
_, _, rr = worley(v[:, 0], v[:, 2], small, 2.4)
rgb = np.stack([ao, peak, rr], -1).clip(0, 1) * 255
save('mountain', 'mountain', v, tri, rgb.astype(int), np.zeros(len(v), int), .01)

# 香树的位置：平一点的石顶，离阶道远一点。unpack 读成没有三角面的点；颜色 R 是大小
flat = []
gx, gz = np.gradient(Y, step)
ok = np.argwhere((np.hypot(gx, gz) < .45) & (Y > 1) & (Y < TOP + 2) & (np.abs(X) > gully(Z) + 1.2) & ~((np.abs(X) < 34) & (Z < END)))
rng.shuffle(ok)
for i, j in ok:
    p = np.array([X[i, j], Y[i, j], Z[i, j]])
    if noise(p[0], p[2], 14, 9) < .45: continue
    if all((p[0] - o[0]) ** 2 + (p[2] - o[2]) ** 2 > 2.6 ** 2 for o in flat): flat.append(p)
    if len(flat) >= 160: break
save('mountain', 'trees', flat, np.zeros((0, 3), int), (np.repeat(rng.random((len(flat), 1)), 3, 1) * 255).astype(int), np.zeros(len(flat), int), .01)

for file, parts in files.items():
    head, body = [], bytearray()
    for name, v, tri, rgb, tag, unit in parts:
        head.append([name, 0, 0, 0, unit, len(v), tri.size])
        p = np.round(v / unit)
        assert np.abs(p).max(initial=0) < 32767, name
        row = np.zeros(len(v), dtype=[('p', '<i2', 3), ('c', 'u1', 3), ('s', 'u1')])
        row['p'], row['c'], row['s'] = p, np.clip(rgb, 0, 255), tag
        body += row.tobytes() + tri.astype('<u4').tobytes()
    h = json.dumps(head, separators=(',', ':')).encode()
    out = root / f'public/models/sumeru-{file}.bin'
    out.write_bytes(struct.pack('<I', len(h)) + h + body)
    print(out.name, out.stat().st_size, 'bytes', sum(p[2].size // 3 for p in parts), 'tris', flush=True)
