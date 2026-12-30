"""须弥山的模型（#674、#710）：山体在这里，构件和宫殿在 sumeru-kit.py。
  blender -b --factory-startup --python-exit-code 1 -P scripts/sumeru.py -- [mountain,kit,city]
尺寸只从 shared/sumeru.js 读（用 node 印成 JSON）；依据见 docs/sutra/places/sumeru.md。
输出 public/models/sumeru-*.bin，格式见 sumeru-forms.js 的 unpackTight：
每个顶点 int16 坐标、法线（八面体两个字节）、颜色（这里存遮蔽 AO 或固定色）、一个材质号 surface。
材质号：0 固定色；5 金；10、11 = 成对的甲、乙（墙和门、栏和桄、网和铃、树和叶，画面里按每一件换七宝）；
20–27 = 指定的一宝；40 罗网；41 远处的栏楯（花纹在画面里算）；42 扇叶（G = 叶上的角度，B = 离叶心多远）；43 殿里的地和藻井。
山体：颜色 R = 遮蔽，G = 杂色七宝的多少，B = 凸出来的棱（大于一半）、凹进去的缝（小于一半）。
名字以 Far 结尾的是远处用的粗的那一版。
"""
import bpy, bmesh, gzip, json, struct, subprocess, sys, tempfile
import numpy as np
from math import sin, cos, asin, pi, tau, sqrt
from pathlib import Path
from contextlib import contextmanager
from mathutils import Vector
from mathutils.bvhtree import BVHTree

root = Path(__file__).resolve().parents[1]
want = (sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'mountain,kit,city').split(',')
world = json.loads(subprocess.check_output(['node', '--input-type=module', '-e',
    "import * as s from './shared/sumeru.js'; console.log(JSON.stringify({stages:s.STAGES,palaces:s.PALACES,palace:s.PALACE}))"], cwd=root))
S = {s['key']: s for s in world['stages']}

# 借用 temple.py 的建模函数（只执行定义，不建那座寺）
tmp = Path(tempfile.mkdtemp()) / 'none.json'
tmp.write_text('{}')
argv, sys.argv = sys.argv, [sys.argv[0], '--', str(tmp)]
kit = {'__name__': 'kit', '__file__': str(root / 'scripts/temple.py')}
exec(compile((root / 'scripts/temple.py').read_text(encoding='utf8'), 'temple.py', 'exec'), kit)
sys.argv = argv
at, sheet, box, lathe, pole, ball, rod = (kit[k] for k in ('at', 'sheet', 'box', 'lathe', 'pole', 'ball', 'rod'))
gold = kit['gold']
A, B, NET, CORE, RAIL, HALL = 0xA0A0A0, 0xB0B0B0, 0xC0C0C0, 0xB0B0B1, 0xC1C1C1, 0xC3C3C3
GOLD, SILVER, CRYSTAL, LAPIS, RUBY, AGATE, SHELL, MANY = (0xD00000 + i for i in range(8))
LEAF = 0x420000  # 加上 角度<<8 | 半径
TAGS = {gold: 5, A: 10, B: 11, CORE: 11, NET: 40, RAIL: 41, HALL: 43, **{0xD00000 + i: 20 + i for i in range(8)}}
tag_of = lambda c: 42 if c >> 16 == 0x42 else TAGS.get(c, 0)
files = {}

def rays_at(points, normals, tree, reach, rays=40, lift=.02):  # 往外看，挡住多少：1 空旷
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

def creased(v, tri, angle):
    """每个角的法线：同一点上、夹角小于 angle 的那些面照面积平均。大面几乎不动，倒角那一条从一面匀到另一面。"""
    p = v[tri]
    fn = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]); size = np.linalg.norm(fn, axis=1); unit = fn / np.maximum(size, 1e-12)[:, None]
    _, spot = np.unique(np.round(v * 2000).astype(np.int64), axis=0, return_inverse=True)
    spot = spot.reshape(-1).tolist(); around = {}
    for f, t in enumerate(tri.tolist()):
        for k in t: around.setdefault(spot[k], []).append(f)
    lim, n = cos(angle * pi / 180), np.zeros((len(tri), 3, 3))
    for f, t in enumerate(tri.tolist()):
        for j, k in enumerate(t):
            fs = around[spot[k]]
            if len(fs) == 1: n[f, j] = unit[f]; continue
            m = unit[fs] @ unit[f] >= lim
            s = fn[fs][m].sum(0); l = np.linalg.norm(s)
            n[f, j] = s / l if l > 1e-12 else unit[f]
    return n

def octa(n):
    n = n / np.maximum(np.abs(n).sum(-1, keepdims=True), 1e-9)
    x, y, z = n[..., 0], n[..., 1], n[..., 2]
    s = lambda a: np.where(a >= 0, 1., -1.)
    fx, fz = np.where(y >= 0, x, (1 - np.abs(z)) * s(x)), np.where(y >= 0, z, (1 - np.abs(x)) * s(z))
    return np.stack([np.round(fx * 127), np.round(fz * 127)], -1).astype(int)

def save(file, name, v, tri, n, rgb, tag, unit):
    """v 顶点；tri 三角形；n 每个角的法线 (T,3,3)；rgb、tag 每个顶点。位置、法线、颜色都一样的角并成一个顶点，照用到的先后排。"""
    q = np.round(np.asarray(v) / unit).astype(int)
    assert np.abs(q).max(initial=0) < 32767, name
    c = tri.reshape(-1)
    row = np.concatenate([q[c], octa(n.reshape(-1, 3)), np.asarray(rgb).astype(int)[c], np.asarray(tag)[c][:, None]], 1)
    a = q[tri]
    keep = np.abs(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0])).sum(1) > 0
    row = row[np.repeat(keep, 3)]
    _, first, inv = np.unique(row, axis=0, return_index=True, return_inverse=True)
    inv = inv.reshape(-1); rank = np.empty(len(first), int); order = np.argsort(first); rank[order] = np.arange(len(first))
    files.setdefault(file, []).append((name, row[first[order]], rank[inv], unit))
    print(file, name, len(first), 'verts', len(inv) // 3, 'tris', flush=True)

def write(file):
    head, body = [], bytearray()
    split = lambda a, k: b''.join(((a >> (8 * i)) & 255).astype('u1').tobytes() for i in range(k))
    zig = lambda a: np.where(a >= 0, a * 2, -a * 2 - 1)
    for name, row, idx, unit in files[file]:
        head.append([name, unit, len(row), len(idx)])
        d = np.diff(row, axis=0, prepend=np.zeros((1, row.shape[1]), int))
        for k in range(3): body += split(zig(d[:, k]), 3)
        for k in range(3, 8): body += split(d[:, k] & 255, 1)
        body += split(row[:, 8], 1)
        if len(idx):
            top = np.maximum.accumulate(np.concatenate([[-1], idx[:-1]])) + 1  # 到这里为止用过几个顶点
            body += split(top - idx, 3)
    h = json.dumps(head, separators=(',', ':')).encode()
    out = root / f'public/models/sumeru-{file}.bin'
    out.write_bytes(struct.pack('<I', len(h)) + h + body)
    print(out.name, out.stat().st_size, 'bytes', len(gzip.compress(out.read_bytes(), 9)), 'gzip', sum(len(p[2]) // 3 for p in files[file]), 'tris', flush=True)

@contextmanager
def model(file, name, unit=.001, reach=1.2, floor=True, crease=38, shade=1):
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
    rays = 24 if len(v) > 9000 else 40
    ao = np.max([rays_at(q, s * n, tree, reach, rays) for q in (v, p) for s in (1, -1)], 0)  # 面片正反不一，取露在外面的一边
    ao = (.12 + .88 * ao) ** (.55 * shade)  # 档里存 sRGB，读的时候会变回线性
    ao *= np.array([.62 if c == CORE else 1 for c in colors])
    rgb = [[int(255 * a), (c >> 8) & 255, c & 255] if c >> 16 == 0x42 else [int(255 * a)] * 3 if c in TAGS else [int(((c >> s) & 255) * a) for s in (16, 8, 0)] for c, a in zip(colors, ao)]
    save(file, name, v, tri, creased(v, tri, crease), np.array(rgb), np.array([tag_of(c) for c in colors]), unit)

exec(compile((root / 'scripts/sumeru-kit.py').read_text(encoding='utf8'), 'sumeru-kit.py', 'exec'))

# ---------- 山体 ----------
def worley(x, z, cells, size, x0=-260, z0=-740):  # 最近的石柱：回传柱心坐标和随机数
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
    g = np.random.default_rng(seed).random((97, 97))
    u, v = x / size + 311.7, z / size + 747.3
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    f, h = u - i, v - j
    f, h = f * f * (3 - 2 * f), h * h * (3 - 2 * h)
    q = lambda a, b: g[a % 97, b % 97]
    return (q(i, j) * (1 - f) + q(i + 1, j) * f) * (1 - h) + (q(i, j + 1) * (1 - f) + q(i + 1, j + 1) * f) * h

ss = lambda a, b, t: np.clip((t - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((t - a) / (b - a), 0, 1))
GARDEN, INNER = 21, 9        # 阶道两旁七重、山顶阶道两旁三重占的宽度；和 sumeru-forms.js 的 ROWS * ROW 一致（测试会查）
TOP, END = S['summit']['y1'], S['summit']['z1']
PEAK, SPAN = 62, 40          # 四峰高出山顶多少、底半径
PEAKS = [(sx * 86, z, sx, sz) for sx in (-1, 1) for z, sz in ((-343, 1), (-612, -1))]
NOTCH = (S['clouds']['z0'] + 15, S['clouds']['z1'] - 15)  # 云海平台左右各开一道口，看得出去
floor_at = lambda z: np.interp(-z, *zip(*sorted({(-s[a], s[b]) for s in world['stages'] for a, b in (('z0', 'y0'), ('z1', 'y1'))})))

def gully(z):  # 阶道和花园占的半宽
    g = np.full(z.shape, 71.)
    for k in ('lower', 'rest1', 'middle', 'rest2', 'upper'):
        s = S[k]; g = np.where((z <= s['z0']) & (z > s['z1']), s['half'] + GARDEN + .5, g)
    g = np.where(z > 0, 200, g)
    g = np.where(z <= S['crest']['z0'] - 6, S['crest']['half'] + INNER + .5, g)  # 广场北边留六米，墙和树站在山壁前面
    g = np.where((z <= S['clouds']['z0']) & (z > S['clouds']['z1']), S['clouds']['half'] + 2.6, g)
    return np.where(z <= S['summit']['z0'], S['summit']['half'] + 5, g)

def height(x, z):
    wx, wz = x + 9 * (noise(x, z, 30, 1) - .5), z + 9 * (noise(x, z, 30, 2) - .5)
    cx, cz, r = worley(wx, wz, big, 15)
    sx, sz, q = worley(wx, wz, small, 5.2)
    mx, mz = cx * .6 + sx * .4, cz * .6 + sz * .4
    ax = np.abs(mx)
    # 四层级，由水际到山腰等高；往外伸出的宽度由下往上减半（俱舍论卷十一），再往上是直立的一整块
    lev = np.full(x.shape, -4.0)
    back = -676.
    for y, front, out in ((14, -5, 200), (30, -64, 152), (45, -118, 127), (60, -192, 114)):
        lev = np.where((mz < front) & (ax < out) & (mz > back + (200 - out) * .8), y, lev)
    base = floor_at(mz)
    # 夹着阶道的峭壁：往上越高，两旁让出一个 V 字，露出山顶的金城
    d = ax - gully(mz)
    amp = np.interp(-mz, [-4, 4, 26, 60, 110, 160, 196, 215, 300, 306], [6, 20, 30, 34, 38, 40, 30, 22, 24, 0])
    near = ss(-1, 5, d) * (1 - ss(20, 66, d))
    crag = np.maximum(lev, base) + amp * near * (.2 + 1.1 * r)
    lev = np.where((lev > -1) & (mz > -312), np.maximum(lev, crag * near + lev * (1 - near)), lev)
    side = (lev > 50) & (mz > -312) & (ax > 71)
    lev = np.where(side, lev + 26 * r * ss(74, 96, ax) * ss(196, 226, -mz), lev)
    # 上半截：直立的山壁，正中一道裂口走阶道
    wall = (mz < S['crest']['z0'] - 7) & (ax < 106) & (mz > back + 92)
    v = np.clip(base + 9 + 20 * r + 70 * ss(24, 66, ax), 0, TOP + 3 * r)
    lev = np.where(wall, np.where(mz > END + 2, v, TOP - 2 + 4 * r), lev)
    lev = np.where(lev > -1, lev + (q - .5) * 3.2, lev)
    # 山顶四角四峰（俱舍论卷十一；起世经卷一「四面挺出，曲臨海上」）
    for px, pz, _, _ in PEAKS:
        t = np.hypot(mx - px, mz - pz) / SPAN
        lev = np.where(t < 1, np.maximum(lev, TOP + PEAK * np.clip(1 - t, 0, 1) ** 1.15 * (.72 + .4 * r) - 1), lev)
    lev = np.where((np.abs(mz - (NOTCH[0] + NOTCH[1]) / 2) < (NOTCH[0] - NOTCH[1]) / 2) & (ax > 10) & (lev > 78), 74 + 6 * r, lev)
    lev = np.where((ax > 204) | (mz > 0) | (mz < back), -4, lev)
    # 顶面不是平的：缓坡和一点起伏
    lev += 1.1 * (noise(x, z, 6, 5) - .5) + .16 * ((x - sx) * (q - .5) * 2 + (z - sz) * (r - .5) * 2)
    ax = np.abs(x); g = gully(z)
    # 走得到的地方和花园下面压低，由程序的地面盖住
    inside = (ax < g) & (z < 24) & (z > END - 4)
    lev = np.where(inside, np.minimum(lev, np.where(z > 0, -3, floor_at(z) - 1.6)), lev)
    return np.where((z <= END - 4) & (z > -590) & (ax < 84), TOP - .15, lev)

def rock(step, x1, z0, z1, target):
    """一块山：高度场切细、刻岩层、弯出峰顶，再减到 target 个三角面。回传顶点、三角面和格子"""
    xs, zs = np.arange(-x1, x1 + .01, step), np.arange(z0, z1, step)
    X, Z = np.meshgrid(xs, zs, indexing='ij')
    Y = height(X, Z)
    for f in (np.minimum, np.maximum):  # 磨掉只有一两格宽的尖针
        P = np.pad(Y, 1, mode='edge'); Y = f.reduce([P[1 + a:P.shape[0] - 1 + a, 1 + b:P.shape[1] - 1 + b] for a in (-1, 0, 1) for b in (-1, 0, 1)])
    Y = np.where((np.abs(X) < gully(Z)) & (Z < 24) & (Z > END - 4), np.minimum(Y, height(X, Z)), Y)
    nx, nz = X.shape
    idx = np.arange(nx * nz).reshape(nx, nz)
    quad = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], -1).reshape(-1, 4)
    V = np.stack([X, Y, Z], -1).reshape(-1, 3)
    g = gully(V[:, 2])
    hidden = ((np.abs(V[:, 0]) < g - 2) & (V[:, 2] > END - 5)) | (V[:, 1] < -3.4) | ((np.abs(V[:, 0]) < 70) & (V[:, 2] < END - 10) & (V[:, 2] > -580))
    quad = quad[~hidden[quad].all(1)]
    mesh = bpy.data.meshes.new('raw')
    mesh.from_pydata([(a, -c, b) for a, b, c in V.tolist()], [], quad.tolist())
    bm = bmesh.new(); bm.from_mesh(mesh)
    bmesh.ops.delete(bm, geom=[k for k in bm.verts if not k.link_faces], context='VERTS')
    for lim in (48, 24, 12, 6):  # 直立的崖面切成一段一段，才刻得出岩层
        tall = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > lim * step / 1.5]
        bmesh.ops.subdivide_edges(bm, edges=tall, cuts=1, use_grid_fill=True)
    bm.normal_update()
    v = np.array([(k.co.x, k.co.z, -k.co.y) for k in bm.verts]); n = np.array([(k.normal.x, k.normal.z, -k.normal.y) for k in bm.verts])
    # 岩层：一层进一层出，层面不水平、宽窄不一；再错动一点
    a = noise(v[:, 0], v[:, 2], 60, 31)
    y = v[:, 1] + 9 * a + 5 * noise(v[:, 0], v[:, 2], 22, 32)
    bed = np.sin(y / 3.1 + 2.2 * np.sin(y / 11.3)) + .55 * np.sin(y / 1.37 + 9 * a)
    steep = 1 - ss(.35, .8, np.abs(n[:, 1]))
    free = ss(0, 4, np.abs(v[:, 0]) - gully(v[:, 2]) - 1) * (v[:, 1] > 1)
    push = (np.sign(bed) * np.abs(bed) ** .6 * 1.15 + 2.2 * (noise(v[:, 0] + v[:, 2], v[:, 1] * 1.4, 7, 33) - .5)) * steep * free
    flat = np.hypot(n[:, 0], n[:, 2]) + 1e-6
    v[:, 0] += n[:, 0] / flat * push; v[:, 2] += n[:, 2] / flat * push
    for px, pz, sx, sz in PEAKS:  # 峰顶往外、往海的方向弯出去
        near = np.hypot(v[:, 0] - px, v[:, 2] - pz) < SPAN + 6
        t = np.where(near, np.clip((v[:, 1] - TOP) / PEAK, 0, 1.3), 0) ** 1.7
        v[:, 0] += sx * 20 * t; v[:, 2] += sz * 16 * t
    for k, p in zip(bm.verts, v): k.co = (p[0], -p[2], p[1])
    bm.to_mesh(mesh); bm.free()
    obj = bpy.data.objects.new('raw', mesh); bpy.context.scene.collection.objects.link(obj)
    dec = obj.modifiers.new('d', 'DECIMATE'); dec.ratio = target / sum(len(p.vertices) - 2 for p in mesh.polygons)
    done = obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); done.calc_loop_triangles()
    v = np.array([(p.co.x, p.co.z, -p.co.y) for p in done.vertices]); tri = np.array([t.vertices[:] for t in done.loop_triangles])
    print('raw', len(mesh.polygons), '->', len(tri), flush=True)
    bpy.data.objects.remove(obj)
    return v, tri, (X, Y, Z)

def mountain():
    global big, small
    big, small = np.random.default_rng(11).random((60, 60, 3)), np.random.default_rng(12).random((170, 170, 3))
    X, Y, Z = stone('rock', 1.5, 44000, 4500)
    stone('rockFar', 3, 15000, 2500)  # 手机用的
    # 香树的位置：平一点的石顶，离阶道远一点。unpackTight 读成没有三角面的点；颜色 R 是大小
    rng = np.random.default_rng(674); spots = []
    gx, gz = np.gradient(Y, 1.5)
    ok = np.argwhere((np.hypot(gx, gz) < .5) & (Y > 3) & (Y < TOP + 2) & (np.abs(X) > gully(Z) + 2) & (np.abs(X) < 190) & (Z > -480))
    rng.shuffle(ok)
    for i, j in ok:
        p = np.array([X[i, j], Y[i, j], Z[i, j]])
        if noise(p[0], p[2], 26, 9) < .42: continue
        if all((p[0] - o[0]) ** 2 + (p[2] - o[2]) ** 2 > 4.4 ** 2 for o in spots): spots.append(p)
        if len(spots) >= 230: break
    spots = np.array(sorted(spots, key=lambda p: p[2])); size = (rng.random(len(spots)) * 255).astype(int)
    q = np.round(spots / .025).astype(int); z = np.zeros((len(q), 1), int)
    files['mountain'].append(('trees', np.concatenate([q, z, z, np.repeat(size[:, None], 3, 1), z], 1), np.zeros(0, int), .025))

def stone(name, step, front, behind):
    v, tri, grid = rock(step, 216, -500, 14, front)
    v2, tri2, _ = rock(4, 216, -696, -492, behind)  # 背面只有飞的时候看得到一角
    tri = np.concatenate([tri, tri2 + len(v)]); v = np.concatenate([v, v2])
    fn = np.cross(v[tri[:, 1]] - v[tri[:, 0]], v[tri[:, 2]] - v[tri[:, 0]])
    keep = np.linalg.norm(fn, axis=1) > 1e-6
    tri, fn = tri[keep], fn[keep]
    if fn[:, 1].sum() < 0: tri, fn = tri[:, ::-1], -fn
    n = np.zeros_like(v)
    for k in range(3): np.add.at(n, tri[:, k], fn)
    n /= np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]
    ao = np.minimum(rays_at(v, n, BVHTree.FromPolygons(v.tolist(), tri.tolist()), 34, 40, .3), 1)
    # 凸出来的棱亮、凹进去的缝暗：邻点在切面的哪一边
    s, c = np.zeros(len(v)), np.zeros(len(v))
    for a, b in ((0, 1), (1, 2), (2, 0), (1, 0), (2, 1), (0, 2)):
        d = v[tri[:, b]] - v[tri[:, a]]; np.add.at(s, tri[:, a], (d * n[tri[:, a]]).sum(1) / np.maximum(np.linalg.norm(d, axis=1), 1e-6)); np.add.at(c, tri[:, a], 1)
    edge = np.clip(.5 - s / np.maximum(c, 1) * 1.1, 0, 1)
    peak = np.zeros(len(v))
    for px, pz, sx, sz in PEAKS: peak = np.maximum(peak, (np.hypot(v[:, 0] - px - sx * 6, v[:, 2] - pz - sz * 4) < 62) * ss(TOP - 14, TOP + 16, v[:, 1]))
    rgb = (np.stack([ao, peak, edge], -1).clip(0, 1) * 255).astype(int)
    # 分成八块，各自看不到就不画；顶点共用（法线载入时算，一整块一起算，接缝看不出）。号码放在 tri 的先后里，rock 的 unit 后面跟着每块几个
    mid = v[tri].mean(1)
    zone = np.digitize(-mid[:, 2], [205, 325, 500]) * 2 + (mid[:, 0] > 0)
    order = np.lexsort((np.round(mid[:, 1] / 12), np.round(mid[:, 2] / 9), zone)); tri = tri[order]
    save('mountain', name, v, tri, np.tile(np.array([0., 1., 0.]), (len(tri), 3, 1)), rgb, zone_tag(v, tri, zone[order]), .025)
    return grid

def zone_tag(v, tri, zone):  # 每个顶点记它在第几块；跨块的三角面照第一个顶点算，多画几个没关系
    tag = np.zeros(len(v), int); tag[tri[:, 0]] = zone; return tag

if 'mountain' in want: mountain()
if 'kit' in want: kit_parts()
if 'city' in want:
    with model('city', 'royal', unit=.002, reach=3.2): palace(False)
    with model('city', 'royalFar', unit=.002, reach=3.2): palace(True)
    city()
for f in files: write(f)
