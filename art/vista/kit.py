# 静山寺 · 远景用的高精度构件（#718）。只在 Blender 里用，不进网页。x 向东，y 向北（离访客远的方向），z 向上，单位米。
# 楼阁台观的样子是设计：经文只写「七重城上皆有樓閣臺觀周匝圍遶」（长阿含二十），没有写形制。
import bpy, math, random
import numpy as np

def srgb(h):
    c = [(h >> s & 255) / 255 for s in (16, 8, 0)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]

MATS = {}
SPEC = {}  # 每种构件的低面外形（给网页用）：[种类, 数字…]，x、z 就是立面图上的位置
def material(name, hexc, metal=0., rough=.4, glow=0., glow_hex=None, coat=0., sss=0., vary=.12, scale=.35, trans=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; N, L = nt.nodes.new, nt.links.new
    geo, noise, info = N('ShaderNodeNewGeometry'), N('ShaderNodeTexNoise'), N('ShaderNodeObjectInfo')
    noise.inputs['Scale'].default_value = scale; noise.inputs['Detail'].default_value = 4; L(geo.outputs['Position'], noise.inputs['Vector'])
    # 颜色的细微变化：大块的深浅加上每一座自己的色差
    hsv = N('ShaderNodeHueSaturation'); hsv.inputs['Color'].default_value = (*srgb(hexc), 1)
    add = N('ShaderNodeMath'); add.operation = 'MULTIPLY_ADD'; add.inputs[1].default_value = vary * 3; add.inputs[2].default_value = 1 - vary * 1.5; L(noise.outputs['Fac'], add.inputs[0])
    each = N('ShaderNodeMath'); each.operation = 'MULTIPLY_ADD'; each.inputs[1].default_value = vary; each.inputs[2].default_value = 1 - vary * .5; L(info.outputs['Random'], each.inputs[0])
    val = N('ShaderNodeMath'); val.operation = 'MULTIPLY'; L(add.outputs[0], val.inputs[0]); L(each.outputs[0], val.inputs[1]); L(val.outputs[0], hsv.inputs['Value'])
    hue = N('ShaderNodeMath'); hue.operation = 'MULTIPLY_ADD'; hue.inputs[1].default_value = .03; hue.inputs[2].default_value = .485; L(info.outputs['Random'], hue.inputs[0]); L(hue.outputs[0], hsv.inputs['Hue'])
    L(hsv.outputs[0], b.inputs['Base Color']); b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .08
    ro = N('ShaderNodeMath'); ro.operation = 'MULTIPLY_ADD'; ro.inputs[1].default_value = .25; ro.inputs[2].default_value = rough - .12; L(noise.outputs['Fac'], ro.inputs[0]); L(ro.outputs[0], b.inputs['Roughness'])
    if sss: b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = (1, .7, .5); b.inputs['Subsurface Scale'].default_value = .4
    if trans: b.inputs['Transmission Weight'].default_value = trans
    if glow: b.inputs['Emission Color'].default_value = (*srgb(glow_hex or hexc), 1); b.inputs['Emission Strength'].default_value = glow
    MATS[name] = m; return m

def materials():
    material('gold', 0xffd07a, metal=.9, rough=.32, glow=.09, glow_hex=0xffbe5c)
    material('gold2', 0xeeb060, metal=.8, rough=.42, glow=.05)
    material('silver', 0xe6edf4, metal=.8, rough=.3, glow=.05, glow_hex=0xcfe4ff)
    material('ivory', 0xf6ecd9, rough=.45, sss=.15, vary=.1, coat=.2)
    material('jade', 0xbfe3d2, rough=.3, sss=.25, coat=.4)
    material('crystal', 0xcfeef5, rough=.12, coat=1, glow=.22, glow_hex=0xbfe9ff)
    material('lapis', 0x1c4fa6, rough=.28, coat=.7, vary=.2)
    material('azure', 0x2f86c8, rough=.28, coat=.7, vary=.2)
    material('teal', 0x1f9a93, rough=.28, coat=.7, vary=.2)
    material('ruby', 0xc23a3e, rough=.32, coat=.5, vary=.16)
    material('agate', 0xc9713f, rough=.36, coat=.5, vary=.16)
    material('window', 0xffd58a, rough=.5, glow=1.25, glow_hex=0xffbe6a)
    material('lamp', 0xfff1cf, rough=.5, glow=9, glow_hex=0xffdf9e)
    material('grass', 0x4f9e86, rough=.8, vary=.3, scale=.05)
    material('water', 0x4fc3d8, rough=.05, coat=1, glow=.25, glow_hex=0x8fe6ff)
    for k, h in dict(goldleaf=0xf2be56, silverleaf=0xdbe8f2, rubyleaf=0xd8504e, roseleaf=0xf0a6b6, cyanleaf=0x6fc6d8, blueleaf=0x4d86d0, orangeleaf=0xef9550).items():
        material(k, h, metal=.25, rough=.35, coat=.3, vary=.35, scale=.9, glow=.08)

class Mesh:
    def __init__(s): s.v, s.f, s.m, s.s, s.n = [], [], [], [], 0; s.slots = []
    def slot(s, name):
        if name not in s.slots: s.slots.append(name)
        return s.slots.index(name)
    def raw(s, v, f, mat, smooth=False):
        v = np.asarray(v, float).reshape(-1, 3); f = np.asarray(f, int).reshape(-1, 4)
        s.v.append(v); s.f.append(f + s.n); s.m.append(np.full(len(f), s.slot(mat))); s.s.append(np.full(len(f), smooth)); s.n += len(v); return s
    def box(s, x0, y0, z0, x1, y1, z1, mat, c=0.):
        # c 是倒角：八角的截面，上下各收一圈
        if x0 > x1: x0, x1 = x1, x0
        if y0 > y1: y0, y1 = y1, y0
        if c <= 0:
            v = [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
            return s.raw(v, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mat)
        c = min(c, (x1 - x0) / 3, (y1 - y0) / 3, (z1 - z0) / 3)
        ring = lambda i, z: [(x0 + c + i, y0 + i, z), (x1 - c - i, y0 + i, z), (x1 - i, y0 + c + i, z), (x1 - i, y1 - c - i, z), (x1 - c - i, y1 - i, z), (x0 + c + i, y1 - i, z), (x0 + i, y1 - c - i, z), (x0 + i, y0 + c + i, z)]
        v = ring(c * .7, z0) + ring(0, z0 + c) + ring(0, z1 - c) + ring(c * .7, z1)
        f = [(j * 8 + i, j * 8 + (i + 1) % 8, j * 8 + 8 + (i + 1) % 8, j * 8 + 8 + i) for j in range(3) for i in range(8)]
        f += [(24, 25, 26, 27), (24, 27, 28, 31), (28, 29, 30, 31)]
        return s.raw(v, f, mat)
    def grid(s, P, mat, smooth=True):
        P = np.asarray(P, float); a, b = P.shape[:2]; i = np.arange(a * b).reshape(a, b)
        return s.raw(P, np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1), mat, smooth)
    def lathe(s, x, y, rows, mat, n=10, wave=0.):
        a = np.linspace(0, 2 * math.pi, n + 1); w = 1 + wave * np.cos(a * n / 2)
        return s.grid([[(x + r * math.cos(t) * k, y + r * math.sin(t) * k, z) for t, k in zip(a, w)] for r, z in rows], mat)
    def tube(s, pts, r, mat, n=6):
        P = np.asarray(pts, float); d = np.gradient(P, axis=0); d /= np.linalg.norm(d, axis=1)[:, None] + 1e-9
        r = np.broadcast_to(np.asarray(r, float), (len(P),)); up = np.array([0, 1., 0]) if np.ptp(P[:, 1]) < 1e-6 else np.array([0, 0, 1.]); out = []  # 立面上的弧用同一个参考方向，管子才不会拧
       
        for p, t, q in zip(P, d, r):
            u = np.cross(t, up); u = np.array([1., 0, 0]) if np.linalg.norm(u) < 1e-3 else u / np.linalg.norm(u); w = np.cross(u, t)
            out.append([p + q * (u * math.cos(a) + w * math.sin(a)) for a in np.linspace(0, 2 * math.pi, n + 1)])
        return s.grid(out, mat)
    def done(s, name):
        me = bpy.data.meshes.new(name); V, F = np.concatenate(s.v), np.concatenate(s.f)
        me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel().astype(np.int32))
        me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 4, dtype=np.int32))
        me.polygons.foreach_set('material_index', np.concatenate(s.m).astype(np.int32)); me.polygons.foreach_set('use_smooth', np.concatenate(s.s))
        for k in s.slots: me.materials.append(MATS[k])
        me.update(calc_edges=True); return me

def lotus_bud(m, x, y, z, r, jewel='crystal', stem='gold'):
    m.lathe(x, y, [(r * .5, z), (r * .75, z + r * .15), (r * .45, z + r * .45), (r * .3, z + r * .7)], stem, 8)
    m.lathe(x, y, [(r * .3, z + r * .7), (r * .85, z + r * 1.2), (r * .9, z + r * 1.6), (r * .55, z + r * 2.3), (r * .12, z + r * 3), (.001, z + r * 3.4)], jewel, 10)

def spire(m, z, r, h, rings=7):  # 塔刹：相轮、宝珠
    m.lathe(0, 0, [(r * 1.5, z), (r * 1.6, z + h * .03), (r * 1.1, z + h * .08), (r * 1.25, z + h * .12), (r * .4, z + h * .16)], 'gold', 12)
    m.lathe(0, 0, [(r * .16, z + h * .1), (r * .1, z + h * .8)], 'gold', 8)
    for i in range(rings):
        t = i / rings; q = r * (1.05 - .7 * t); y = z + h * (.2 + .5 * t); m.lathe(0, 0, [(q * .5, y), (q, y + h * .012), (q, y + h * .03), (q * .5, y + h * .04)], 'gold', 14)
    lotus_bud(m, 0, 0, z + h * .72, r * .5, 'lamp')

def roof(m, ex, ey, tx, ty, z0, rise, lift, tile, pitch=.7, trim='gold', wallx=None, wally=None):
    """四面坡：坡面内凹，檐角起翘，筒瓦成垄，檐下有椽"""
    nv = 7; V = np.linspace(0, 1, nv + 1)
    def at(sd, u, v, up=0.):
        c = np.abs(u) ** 4 * (1 - v) ** 2; k = 1 + .07 * c
        hx, hy = (ex + (tx - ex) * v) * k, (ey + (ty - ey) * v) * k; z = z0 + rise * v ** 1.55 + lift * c + up
        x, y = [(u * hx, -hy), (hx, u * hy), (-u * hx, hy), (-hx, -u * hy)][sd]
        return np.stack(np.broadcast_arrays(x, y, z), -1)
    for sd in range(4):
        L = ex if sd % 2 == 0 else ey; ribs = max(6, int(2 * L / pitch)); nu = ribs * 4
        u = np.linspace(-1, 1, nu + 1)[None, :]; v = V[:, None]; bump = np.array([0, .75, 1, .75])[np.arange(nu + 1) % 4] * pitch * .26
        m.grid(at(sd, u, v, bump[None, :]), tile)
        th = .22 * pitch / .7 + .12
        u2 = np.linspace(-1, 1, 25)[None, :]
        m.grid(np.concatenate([at(sd, u2, np.zeros((1, 1)), -th * 1.6), at(sd, u2, np.zeros((1, 1)), pitch * .1)]), trim)  # 檐口
        inner = at(sd, u2 * .96, np.full((1, 1), .42), 0.); inner[..., 2] = z0 - th * 1.2
        m.grid(np.concatenate([inner, at(sd, u2, np.zeros((1, 1)), -th * 1.6)]), 'gold2')
        n = ribs // 2  # 椽头
        for i in range(n):
            t = (i + .5) / n * 2 - 1; p = at(sd, np.array(t), np.array(0.), -th * 1.9); q = at(sd, np.array(t), np.array(.3), 0.); q[2] = z0 - th * 1.5
            m.tube([p * .995, q], pitch * .13, 'ruby' if i % 2 else 'gold', 4)
        rid = np.array([at(sd, np.array(1.), np.array(t), pitch * .3) for t in np.linspace(0, 1, 9)]); tip = rid[0] + (rid[0] - rid[1]) * .35 + np.array([0, 0, lift * .32])
        m.tube(np.vstack([tip, rid]), np.array([.06, .16, .2, .2, .19, .18, .17, .16, .15, .14]) * pitch / .55, trim, 6)
        lotus_bud(m, *(tip - [0, 0, .1]), pitch * .28)
        b = at(sd, np.array(1.), np.array(0.), -th * 1.6); m.lathe(b[0] * .985, b[1] * .985, [(.02, b[2]), (.03, b[2] - pitch * .5), (pitch * .3, b[2] - pitch * .7), (pitch * .42, b[2] - pitch * 1.4), (.01, b[2] - pitch * 1.4)], trim, 8)  # 角铃
    top = [at(k, np.array(1.), np.array(1.), pitch * .3) for k in range(4)]
    if max(tx, ty) > .8:
        for i in range(4): m.tube([top[i - 1], top[i]], pitch * .3, trim, 6)
        m.box(-tx, -ty, z0 + rise - .1, tx, ty, z0 + rise + pitch * .3, trim)

def balustrade(m, hx, hy, z, h=1., mat='gold', step=2.2, panel='jade'):
    for sd in range(4):
        L, D = (hx, hy) if sd % 2 == 0 else (hy, hx); n = max(2, round(2 * L / step))
        def put(a, b, z0, z1, t, mm):
            p = [(a, -D - t, b, -D + t), (D - t, a, D + t, b), (a, D - t, b, D + t), (-D - t, a, -D + t, b)][sd]; m.box(p[0], p[1], z0, p[2], p[3], z1, mm)
        put(-L, L, z + h * .86, z + h, .09, mat); put(-L, L, z + h * .5, z + h * .58, .05, mat); put(-L, L, z + .08, z + h * .5, .025, panel)
        for i in range(n + 1): t = -L + 2 * L * i / n; put(t - .1, t + .1, z, z + h * 1.22, .1, mat)

def storey(m, hx, hy, z, h, cols, wall, lit='window', bay=2.6):
    """一层：柱、槛窗、额枋、斗栱"""
    m.box(-hx + .9, -hy + .9, z, hx - .9, hy - .9, z + h, wall)
    for sd in range(4):
        L, D = (hx, hy) if sd % 2 == 0 else (hy, hx); n = max(3, round(2 * L / bay)) | 1; w = 2 * L / n
        def put(a, b, d0, d1, z0, z1, mm, c=0.):  # d 从檐柱线往里
            p = [(a, -D + d0, b, -D + d1), (D - d1, a, D - d0, b), (a, D - d1, b, D - d0), (-D + d0, a, -D + d1, b)][sd]; m.box(p[0], p[1], z0, p[2], p[3], z1, mm, c)
        for i in range(n + 1):
            t = -L + i * w; x, y = [(t, -D), (D, t), (t, D), (-D, t)][sd]
            m.lathe(x, y, [(.34, z), (.36, z + .16), (.22, z + .3), (.2, z + h * .82), (.3, z + h * .86)], cols, 8)
            for k, (r, zz) in enumerate(((.32, .84), (.55, .91), (.82, .97))): put(t - r * .8, t + r * .8, -r, r * .6, z + h * zz, z + h * (zz + .06), ('gold', 'lapis', 'gold')[k])
        for i in range(n):
            a, b = -L + i * w + w * .16, -L + (i + 1) * w - w * .16; door = i == n // 2
            z0, z1 = z + (.1 if door else h * .22), z + h * .74
            put(a, b, .82, .9, z0, z1, lit)
            for t in np.linspace(a, b, 5): put(t - .035, t + .035, .7, .84, z0, z1, 'gold')
            for zz in np.linspace(z0, z1, 5): put(a, b, .7, .84, zz - .035, zz + .035, 'gold')
            put(a - .1, b + .1, .6, .9, z, z0, 'jade' if not door else 'gold'); put(a, b, .74, .9, z1, z1 + h * .05, 'ruby')
            c = (a + b) / 2; put(c - .28, c + .28, -.35, .3, z + h * .9, z + h * .97, 'azure')
        put(-L, L, -.16, .16, z + h * .76, z + h * .85, 'gold'); put(-L, L, -.1, .1, z + h * .7, z + h * .755, 'teal'); put(-L - .3, L + .3, -.5, .5, z + h * 1.0, z + h * 1.05, 'gold')

def podium(m, hx, hy, z, h, mat='ivory', steps=True):
    """须弥座：上下叠涩、束腰、莲瓣"""
    for a, b, o, mm in ((0, .14, .5, mat), (.14, .22, .3, 'gold'), (.22, .74, 0, mat), (.74, .84, .3, 'gold'), (.84, 1, .55, mat)): m.box(-hx - o, -hy - o, z + h * a, hx + o, hy + o, z + h * b, mm, .08)
    for sd in range(4):
        L, D = (hx, hy) if sd % 2 == 0 else (hy, hx); n = max(3, int(2 * L / 1.9))
        for i in range(n):
            t = -L + (i + .5) * 2 * L / n; q = .55
            p = [(t - q, -D - .12, t + q, -D + .1), (D - .1, t - q, D + .12, t + q), (t - q, D - .1, t + q, D + .12), (-D - .12, t - q, -D + .1, t + q)][sd]; m.box(p[0], p[1], z + h * .3, p[2], p[3], z + h * .66, ('lapis', 'ruby', 'teal')[i % 3], .1)
    if steps:
        w = max(1.6, hx * .28)
        for i in range(8): t = i / 8; m.box(-w, -hy - .5 - h * 1.5 * (1 - t), z, w, -hy, z + h * (t + .125), 'gold' if i % 2 else 'ivory')
        for k in (-1, 1): m.tube([(k * w, -hy - .5 - h * 1.5, z + .5), (k * w, -hy, z + h + .5)], .22, 'gold', 6)

def tower(name, floors, hx, hy, h=4., shrink=.82, cols='gold', wall='ivory', tile='lapis', tile2=None, base=2.4, bay=2.6, top='pyramid', eave=2.3, sp=1.):
    """楼阁：每层收一点，层层有檐有平座"""
    m = Mesh(); podium(m, hx + 2.6, hy + 2.6, 0, base); balustrade(m, hx + 2.9, hy + 2.9, base); z = base; spec = SPEC[name] = [['box', hx + 3, hy + 3, 0, base + 1], ['top', hx + 3, hy + 3, base]]
    for i in range(floors):
        storey(m, hx, hy, z, h, cols, wall, bay=bay); spec.append(['body', hx, hy, z, z + h * 1.05]); z += h * 1.05; spec.append(['soffit', hx + eave, hy + eave, hx, hy, z]); last = i == floors - 1; nx, ny = hx * shrink, hy * shrink; t = tile if i % 2 == 0 or not tile2 else tile2
        if last:
            k = min(hx, hy); ridge = max(0, hx - hy)
            roof(m, hx + eave, hy + eave, max(.5, ridge + .4), max(.5, hy - hx + .4) if hy > hx else .5, z, k * .85 + 1.6, .9 + eave * .3, t); spec.append(['roof', hx + eave, hy + eave, max(.5, ridge + .4), .5, z, k * .85 + 1.6, .9 + eave * .3])
            zt = z + k * .85 + 1.6
            if ridge > 1:
                for q in (-1, 1): lotus_bud(m, q * (ridge + .3), 0, zt + .1, .7)
                lotus_bud(m, 0, 0, zt + .1, 1., 'lamp')
            else: spire(m, zt, .9 * sp, 6.5 * sp); zt += 6.5 * sp
            spec.append(['spire', (ridge + 1.6) if ridge > 1 else 1.7 * sp, z + k * .85 + .6, zt + 2.6]); z = zt
        else:
            rise = eave * .75; roof(m, hx + eave, hy + eave, nx + .5, ny + .5, z, rise, .5 + eave * .25, t); spec.append(['roof', hx + eave, hy + eave, nx + .5, ny + .5, z, rise, .5 + eave * .25]); z += rise
            m.box(-nx - .9, -ny - .9, z - .2, nx + .9, ny + .9, z + .35, 'gold', .08); m.box(-nx - .7, -ny - .7, z - .7, nx + .7, ny + .7, z - .2, 'teal'); z += .35; balustrade(m, nx + .75, ny + .75, z, .9, step=1.8); spec.append(['box', nx + .85, ny + .85, z - .75, z + .85]); hx, hy = nx, ny; h *= .94
    me = m.done(name); me['h'] = z; return me

def rotunda(name, r=5., tile='azure', cols='gold', floors=1):
    """圆亭：莲瓣圆顶、相轮"""
    m = Mesh(); m.lathe(0, 0, [(r * 1.35, 0), (r * 1.4, .4), (r * 1.2, .6), (r * 1.2, 1.5), (r * 1.42, 1.8), (r * 1.42, 2.2), (.01, 2.2)], 'ivory', 32); z = 2.2; rows = [(r * 1.38, 0), (r * 1.42, 2.2)]; r0 = r
    for f in range(floors):
        n = 12
        for i in range(n):
            a = i / n * 2 * math.pi; x, y = r * math.cos(a), r * math.sin(a); m.lathe(x, y, [(.3, z), (.32, z + .2), (.18, z + .35), (.17, z + 3.6), (.34, z + 4)], cols, 8)
            m.tube([(1.25 * r * math.cos(a + k / 4 * 2 * math.pi / n), 1.25 * r * math.sin(a + k / 4 * 2 * math.pi / n), z + 1) for k in range(5)], .09, 'gold', 4)
        m.lathe(0, 0, [(r * .62, z), (r * .62, z + 4)], 'window', 24)
        for i in range(24): a = i / 24 * 2 * math.pi; m.lathe(r * .64 * math.cos(a), r * .64 * math.sin(a), [(.09, z), (.09, z + 4)], 'gold', 4)
        m.lathe(0, 0, [(r * .6, z + 4), (r * 1.1, z + 4), (r * 1.12, z + 4.5), (r * 1.45, z + 4.7), (r * 1.5, z + 5)], 'gold', 32); rows += [(r * 1.27, z + .1), (r * 1.02, z + 1.3), (r * 1.02, z + 4), (r * 1.5, z + 4.8)]
        if f < floors - 1: m.lathe(0, 0, [(r * 1.5, z + 5), (r * 1.1, z + 5.6), (r * .8, z + 6.4)], tile, 48, .015); z += 6.2; r *= .76; m.lathe(0, 0, [(r * 1.4, z), (r * 1.4, z + .3), (.01, z + .3)], 'gold', 32); z += .3; rows += [(r * 1.42, z)]
    prof = [(1.5, 0), (1.32, .12), (1.12, .3), (1.1, .5), (1.13, .75), (1.05, 1.05), (.85, 1.38), (.55, 1.65), (.28, 1.82), (.16, 2)]
    m.lathe(0, 0, [(r * a, z + 5 + r * b * .62) for a, b in prof], tile, 48, .02)
    for i in range(16): a = i / 16 * 2 * math.pi; m.tube([(r * p * 1.01 * math.cos(a), r * p * 1.01 * math.sin(a), z + 5 + r * b * .62) for p, b in prof], .09, 'gold', 4)
    spire(m, z + 5 + r * 1.22, r * .16, r * 1.1); rows += [(r * 1.12, z + 5 + r * .22), (r * 1.1, z + 5 + r * .6), (r * .55, z + 5 + r * 1.02), (r * .16, z + 5 + r * 1.24)]
    SPEC[name] = [['turn', rows], ['spire', r * .3, z + 5 + r * 1.2, z + 5 + r * 2.4]]; return m.done(name)

def arch(cx, z, w, h, n=12):  # 尖拱的轮廓（x, z）
    r = w / 2; b = z + h - r * 1.25; pts = [(cx + r, z)]
    for i in range(n + 1): t = i / n * math.pi; pts.append((cx + r * math.cos(t), b + r * math.sin(t) * (1 + .25 * math.sin(t) ** 6)))
    return pts + [(cx - r, z)]

def chaitya(cx, z, w, h, n=16, d=0.):
    """佛教的圆拱（支提窗）：直边上接大半个圆，圆比门洞宽一点点，正顶是圆的。d：整圈往外放多少"""
    a = w / 2; e = 1.2 * a; R = (e * e + a * a) / (2 * e); cy = z + h - R; t0 = -math.acos(a / R); x = [(cx + a + d, z)]
    x += [(cx + (R + d) * math.cos(t), cy + (R + d) * math.sin(t)) for t in np.linspace(t0, math.pi - t0, n + 1)]
    return x + [(cx - a - d, z)]

def panel(m, pts, y, mat):  # 拱形的平片
    c = (np.mean([p[0] for p in pts]), np.mean([p[1] for p in pts])); n = len(pts); v = [(c[0], y, c[1])] + [(x, y, z) for x, z in pts]
    m.raw(v, [(0, i, i % n + 1, i % n + 1) for i in range(1, n + 1)][:-1] + [(0, n, 1, 1)], mat)

def lotus(m, x, z, r, y, a, b, n=8):  # 墙上浮雕的莲花
    for k, (q, mm, d) in enumerate(((1, a, .05), (.68, b, .1))):
        for i in range(n):
            t = (i + k / 2) / n * 2 * math.pi; P = lambda e, f, h: (x + math.cos(t + f) * r * e * q, y - h, z + math.sin(t + f) * r * e * q); w = math.pi / n * 1.25; E = [(.16, 0), (.4, -.8), (.66, -.95), (.86, -.55), (1, 0), (.86, .55), (.66, .95), (.4, .8)]; v = [P(e, f * w, d) for e, f in E] + [P(.58, 0, d + r * .14)]; m.raw(v, [(j, (j + 1) % 8, 8, 8) for j in range(8)], mm, True)
    m.lathe(x, y - .1, [(.001, z - r * .16), (r * .17, z), (.001, z + r * .16)], 'lamp', 10)

def rampart(name, L, H, a='gold2', b='silver', trim='gold', jewel='crystal'):
    """一段城墙（朝 -y）：基座、拱龛、罗网、垛口上的宝珠。a 是城的宝，b 是配对的宝"""
    m = Mesh(); h = L / 2; m.box(-h, 0, 0, h, 3, H, a); SPEC[name] = [['wall', L, H, 2.4]]
    for z0, z1, o, mm in ((0, .08, .9, 'ivory'), (.08, .11, .6, trim), (.8, .84, .5, trim), (.84, .9, .75, b), (.9, .95, 1.15, trim), (.95, 1., .9, a)): m.box(-h, -o, z0 * H, h, 0, z1 * H, mm)
    n = max(1, round(L / 6)); w = L / n
    for i in range(n):
        x = -h + (i + .5) * w; A = arch(x, H * .14, w * .64, H * .6); panel(m, A, -.12, 'window' if i % 2 == 0 else b)
        m.tube([(p[0], -.2, p[1]) for p in A], .24, trim, 6); B = arch(x, H * .14, w * .48, H * .5); m.tube([(p[0], -.25, p[1]) for p in B], .1, b, 4)
        if i % 2 == 0:
            for q in (-.2, 0, .2): m.box(x + q * w - .07, -.3, H * .15, x + q * w + .07, -.12, H * .6, trim)
            for q in (.24, .36, .48, .6): m.box(x - w * .3, -.28, H * q - .07, x + w * .3, -.12, H * q + .07, trim)
        for k in range(8): t = k / 8 * 2 * math.pi; m.lathe(x + .6 * math.cos(t), -.2, [(.16, H * .42 + .6 * math.sin(t) - .2), (.26, H * .42 + .6 * math.sin(t)), (.02, H * .42 + .6 * math.sin(t) + .3)], jewel, 5)
        m.box(x + w / 2 - .4, -.6, .1 * H, x + w / 2 + .4, 0, .84 * H, trim, .08); m.box(x + w / 2 - .2, -.72, .2 * H, x + w / 2 + .2, 0, .72 * H, b, .06)
        for k in range(2):  # 罗网垂下来，下面有铃
            c = x + (k - .5) * w / 2; m.tube([(c + (t - .5) * w / 2, -.95, H * .9 - 1.6 * (1 - (2 * t - 1) ** 2)) for t in np.linspace(0, 1, 7)], .08, trim, 4); m.lathe(c, -.95, [(.05, H * .9 - 1.6), (.28, H * .9 - 2.2), (.01, H * .9 - 2.2)], b, 6)
    k = round(L / 2.5)
    for i in range(k): x = -h + (i + .5) * L / k; m.box(x - .7, -1., H, x + .7, -.3, H + 1.3, trim if i % 2 else b, .08); lotus_bud(m, x, -.65, H + 1.3, .32, jewel)
    return m.done(name)

def gate(name, H, a, b, trim='gold', tile='teal', hole=False):
    """城门：城高一百、门高六十、门广三十（长阿含二十），所以门洞是 2 : 1；门用配对的宝；两边有楼橹（起世六）"""
    m = Mesh(); dh, g = H * .6, H * .15; W = H * .92; w2 = W / 2; T = W * .2
    for s in (-1, 1):
        m.box(s * g, 0, 0, s * w2, 9, H, a); m.box(s * (w2 - T), -2.2, 0, s * w2, 9, H * 1.06, a, .3)
        for z0, z1, o, mm in ((0, .07, .7, 'ivory'), (.07, .1, .4, trim), (.86, .9, .4, trim), (.98, 1.03, .7, b), (1.03, 1.07, 1.1, trim)): m.box(s * (w2 - T) - s * o, -2.2 - o, z0 * H, s * w2 + s * o, 9, z1 * H, mm, .1)
        for z in (.16, .5): A = (chaitya if hole else arch)(s * (w2 - T / 2), z * H, T * .56, H * .28); panel(m, A, -2.3, 'window' if z > .3 else b); m.tube([(p[0], -2.4, p[1]) for p in A], .22, trim, 6)
        q = s * (g + (w2 - T - g) / 2); m.box(q - .35, -.6, .1 * H, q + .35, 0, .84 * H, b, .1)
    A = (chaitya if hole else arch)(0, 0, g * 2, dh, 28 if hole else 20); m.box(-w2 + T, 0, dh * 1.0, w2 - T, 9, H, a)
    if hole:  # 走得过去的门：不放门扇，拱肩补满；离得近，浮雕多一些
        for s in (-1, 1):
            c = s * (w2 - T / 2); lotus(m, s * g * 1.42, dh * .985, H * .05, -.02, trim, 'crystal', 10); [m.box(s * (w2 - T) + s * o - .16, -2.42, H * .1, s * (w2 - T) + s * o + .16, -2.1, H * .86, trim, .05) for o in (.2, T - .2)]
            for z in (.135, .465, .815): lotus(m, c, z * H, H * .026, -2.22, 'ivory', trim, 8)
            for i in range(7): lotus(m, s * (g * 1.12 + .22), H * (.1 + i * .075), .17, -.05, b, trim, 6)
        px = w2 - T - .7; m.box(-px, -.22, H * .7, px, 0, H * .82, trim, .06); m.box(-px + .25, -.3, H * .712, px - .25, 0, H * .808, 'lapis', .04)
        for i in range(5): lotus(m, (i - 2) * px * .4, H * .76, H * (.044 if i == 2 else .032), -.3, trim, ('crystal', 'roseleaf')[i % 2], 10)
        for i in range(24): x = (i / 23 - .5) * 2 * (w2 - T); m.lathe(x, -.95, [(.01, H * .9 - .1), (.1, H * .9 - .3), (.16, H * .9 - .55), (.01, H * .9 - .55)], 'crystal' if i % 2 else trim, 8)
        for i in range(1, len(A) - 2): (x0, z0), (x1, z1) = A[i], A[i + 1]; m.raw([(x1, 0, z1), (x0, 0, z0), (x0, 0, dh * 1.02), (x1, 0, dh * 1.02)], [(0, 1, 2, 3)], a)
    else: panel(m, arch(0, 0, g * 2.06, dh * 1.01, 20), 1.2, 'window')
    for s in () if hole else (-1, 1): m.box(s * g * .98, .3, 0, s * g * .52, .8, dh * .78, b, .1); [m.box(s * g * .94, .15, z * dh, s * g * .56, .4, (z + .03) * dh, trim) for z in (.05, .28, .5, .73)]  # 开着的门扇
    for r, y, k, mm in ((.7, -.4, 1.06, trim), (.45, -.9, 1.16, b), (.3, -.5, 1.26, trim)): m.tube([(x, y, z) for x, z in chaitya(0, 0, g * 2, dh, 40, g * (k - 1))] if hole else [(p[0] * k, y, p[1] * (1 + (k - 1) * .6)) for p in A], r, mm, 8)
    if hole:  # 外框正顶一瓣小小的莲尖，门洞本身是圆的
        t = dh + g * .26; m.lathe(0, -.75, [(.02, t - .34), (.62, t - .16), (.7, t + .1), (.44, t + .42), (.16, t + .72), (.01, t + 1.02)], trim, 20); m.lathe(0, -1.3, [(.01, t - .06), (.2, t + .14), (.01, t + .46)], 'crystal', 10)
    for i in range(15): t = i / 14 * math.pi; c = dh - g * 1.0167 + g * 1.4 * math.sin(t) if hole else dh - g * 1.25 + g * 1.5 * math.sin(t); m.lathe(g * (1.4 if hole else 1.36) * math.cos(t), -.5, [(.1, c - .4), (.42, c), (.1, c + .4)] if not hole or i != 7 else [(.01, c), (.02, c + .01)], 'lamp' if i % 2 else 'crystal', 8)
    for z0, z1, o, mm in ((.86, .9, .5, trim), (.9, .96, .8, b), (.96, 1., 1.2, trim)): m.box(-w2 + T, -o, z0 * H, w2 - T, 9 + o, z1 * H, mm)
    up = tower(name + 'top', 2, W * .3, 3.4, 4.4, .84, tile=tile, base=.8, eave=2.6); sp = SPEC.pop(name + 'top'); dz = H; lift = lambda p: [p[0]] + [v + dz if i in {'box': (2, 3), 'top': (2,), 'body': (2, 3), 'soffit': (4,), 'roof': (4,), 'spire': (1, 2)}[p[0]] else v for i, v in enumerate(p[1:])]
    SPEC[name] = [['gate', w2, H, T, 2.2]] + [['at', 0, 4.5] ] + [lift(p) for p in sp]; return [(m.done(name), 0, 0), (up, 4.5, dz)]

def tree(name, leaf, wood, seed, n=2600, size=.34):
    """宝树：根枝一色、叶花另一色（长阿含十八）"""
    rng = np.random.default_rng(seed); m = Mesh(); H = 7.; m.tube([(0, 0, 0), (.15, .1, 1.5), (-.1, .1, 3), (0, 0, 4.4)], [.5, .3, .26, .18], wood, 8); blobs = []
    for i in range(19):
        a, r, z = rng.uniform(0, 6.28), rng.uniform(.6, 2.9), rng.uniform(2.9, H); r *= 1.2 - (z - 2.9) / 6; c = np.array([r * math.cos(a), r * math.sin(a), z]); blobs.append((c, rng.uniform(1.1, 1.75)))
        m.tube([(0, 0, 2.6 + z * .15), c * [.5, .5, .72], c], [.16, .1, .04], wood, 5)
    q = rng.integers(0, len(blobs), n); d = rng.normal(size=(n, 3)); d /= np.linalg.norm(d, axis=1)[:, None]; d[:, 2] = np.abs(d[:, 2]) * .9 - .2
    c = np.array([blobs[i][0] for i in q]) + d * np.array([blobs[i][1] for i in q])[:, None] * rng.uniform(.75, 1.05, n)[:, None]
    nrm = d + rng.normal(size=(n, 3)) * .5; nrm /= np.linalg.norm(nrm, axis=1)[:, None]; u = np.cross(nrm, rng.normal(size=(n, 3))); u /= np.linalg.norm(u, axis=1)[:, None]; w = np.cross(nrm, u); s = size * rng.uniform(.7, 1.3, n)[:, None]
    m.raw(np.stack([c - u * s, c + w * s * .6 + nrm * s * .2, c + u * s, c - w * s * .6 + nrm * s * .2], 1), np.arange(n * 4).reshape(-1, 4), leaf)
    for i in range(26): p = blobs[i % 19][0] + rng.normal(size=3) * .9; m.lathe(p[0], p[1], [(.02, p[2] - .2), (.16, p[2]), (.02, p[2] + .2)], 'lamp', 6)  # 果：发光
    return m.done(name)

def place(col, me, x, y, z, s=1., r=0., sz=None):
    o = bpy.data.objects.new(me.name, me); o.location = (x, y, z); o.scale = (s, s, sz or s); o.rotation_euler = (0, 0, r); col.objects.link(o); return o

def bridge(name, p0, p1, bow, w=5., piers=True):
    """飞桥（阶道）：拱起的廊桥，两边有栏楯"""
    m = Mesh(); p0, p1 = np.array(p0, float), np.array(p1, float); n = 40; t = np.linspace(0, 1, n + 1); P = p0 + (p1 - p0) * t[:, None]; P[:, 2] += bow * 4 * t * (1 - t)
    d = p1 - p0; s = np.array([-d[1], d[0], 0]) / np.hypot(d[0], d[1]); L = np.linalg.norm(d)
    for a, b, z0, z1, mm in ((-w, w, -1.2, 0, 'ivory'), (-w - .5, w + .5, -.5, -.1, 'gold')):
        q = [P + s * a + [0, 0, z0], P + s * b + [0, 0, z0], P + s * b + [0, 0, z1], P + s * a + [0, 0, z1], P + s * a + [0, 0, z0]]; m.grid(np.stack(q, 1), mm, False)
    k = int(L / 7)
    for e in (-w, w):
        for h, r in ((1.3, .3), (3, .4)): m.tube(P + s * e + [0, 0, h], r, 'gold', 6)
        for i in range(k + 1): j = i / k * n; c = P[int(j)] + (P[min(n, int(j) + 1)] - P[int(j)]) * (j % 1) + s * e; m.lathe(c[0], c[1], [(.4, c[2]), (.4, c[2] + 3.4), (.9, c[2] + 4), (.01, c[2] + 5.4)], 'gold' if i % 4 else 'crystal', 6)
    m.tube(P + [0, 0, -2.2], 1.1, 'azure', 8); return m.done(name)
