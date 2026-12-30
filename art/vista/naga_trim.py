# 静山寺 · 龙宫近处的浮雕贴图（#762）：莲瓣、嵌宝、水纹、龙、卷草、瓦、四块龛板，在 Blender 里真的做出来，正面平行投影烘成一张。
#   blender -b --python naga_trim.py -- <输出文件夹> [采样 48]      写出 trim.npy（高 × 宽 × 4：法线 x、法线 y、凹处的明暗、哪里包金）
#   python pack_trim.py <输出文件夹> <网站根目录>
# 花样是设计；经文只写「以紺琉璃、紫磨黃金而雜挍成」「七寶為欄楯」（海龙王经卷三）。没有文字、没有人物。
# 8 × 8 米的一片，1024 像素；左右接得上。各条从上往下的位置（像素）和 public/scene3d/naga-forms.js 的 BANDS 一样。
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
bpy.ops.wm.read_factory_settings(use_empty=True)
import kit as K, stage as S
argv = sys.argv[sys.argv.index('--') + 1:]; out = argv[0]; spp = int(argv[1]) if len(argv) > 1 else 48
os.makedirs(out, exist_ok=True); S.gpu(spp); sc = bpy.context.scene
BANDS = dict(petal=(8, 96), gems=(112, 64), wave=(184, 112), dragon=(304, 160), scroll=(472, 96), tile=(576, 160), panels=(744, 256)); PX = 128.
for n, v in (('base', 0.), ('gold', 1.)):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (v, v, v, 1); b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0; K.MATS[n] = m
def span(name): y, h = BANDS[name]; return 8 - (y + h) / PX, h / PX  # 底边、高
V = lambda *a: np.array(a, float)
def put(m, fn):  # 左右各多做一份，边上才接得上
    for dx in (-8, 0, 8): fn(m, dx)
def tube(m, pts, r, mat, n=8): m.tube(pts, r, mat, n)
def blob(m, x, y, z, rx, ry, rz, mat, n=14, turn=0.):
    a = np.linspace(-math.pi / 2, math.pi / 2, n // 2 + 1)[:, None]; b = np.linspace(0, 2 * math.pi, n + 1)[None, :]; X = np.cos(a) * np.cos(b) * rx; Y = np.cos(a) * np.sin(b) * ry; Z = np.sin(a) * np.ones_like(b) * rz
    c, s = math.cos(turn), math.sin(turn); m.grid(np.stack([x + X * c - Y * s, y + X * s + Y * c, z + Z], -1), mat)
def leaf(m, x, y, z, L, w, ang, mat, lift=.1, rim=None, bulge=.08):  # 一片尖头的瓣：从 (x, y) 往 ang 方向伸
    t = np.linspace(0, 1, 11)[:, None]; s = np.linspace(-1, 1, 9)[None, :]; W = w * np.sin(np.pi * np.clip(t, 0, 1) ** .72) ** .8; u = t * L; v = s * W; h = z + lift * t + bulge * (1 - s ** 2) * np.sin(np.pi * t) ** .5
    d, e = V(math.cos(ang), math.sin(ang)), V(-math.sin(ang), math.cos(ang)); P = np.stack(np.broadcast_arrays(x + d[0] * u + e[0] * v, y + d[1] * u + e[1] * v, h), -1); m.grid(P, mat)
    if rim: tube(m, np.vstack([P[:, 0], P[::-1, -1]]) + [0, 0, .01], rim, 'gold', 6)
def curl(m, x, y, r, a0, turns, way, w, mat, z=.05):  # 卷：往里绕的一条
    t = np.linspace(0, 1, 40); a = a0 + way * t * turns * 2 * math.pi; q = r * (1 - .86 * t); tube(m, np.stack([x + np.cos(a) * q, y + np.sin(a) * q, z + .06 * t], -1), w * (1 - .45 * t), mat)
def ring(m, x, y, z, r, w, mat, n=48): t = np.linspace(0, 2 * math.pi, n + 1); tube(m, np.stack([x + np.cos(t) * r, y + np.sin(t) * r, np.full(n + 1, z)], -1), w, mat)
def bar(m, y, w, z, mat='gold'): tube(m, [(-9, y, z), (17, y, z)], w, mat, 8)
def slab(m, name, z=0., mat='base'): y, h = span(name); m.box(-9, y - .07, z - .3, 17, y + h + .07, z, mat)

def petal(m):
    y, h = span('petal'); slab(m, 'petal')
    for row, (dy, L, off) in enumerate(((.1, .60, .25), (.02, .56, 0.))):
        for i in range(-2, 19): leaf(m, i * .5 + off, y + dy, .02 + row * .07, L, .235, math.pi / 2, 'base', .10, .018, .07)
    bar(m, y + .03, .045, .1); bar(m, y + h - .04, .035, .04)
def gems(m):
    y, h = span('gems'); slab(m, 'gems', 0., 'gold'); c = y + h / 2; t = np.linspace(0, 2 * math.pi, 33)
    for i in range(-1, 17):
        x = i * .5 + .25
        if i % 2: blob(m, x, c, .02, .15, .105, .09, 'base'); tube(m, np.stack([x + np.cos(t) * .175, c + np.sin(t) * .13, np.full(33, .03)], -1), .022, 'gold')
        else:
            for k in range(6): a = k / 6 * 2 * math.pi; blob(m, x + math.cos(a) * .085, c + math.sin(a) * .085, .03, .043, .043, .05, 'base', 8)
            blob(m, x, c, .05, .05, .05, .06, 'gold', 8)
    for e in (-1, 1):
        for i in range(-4, 68): blob(m, i * .125 + .06, c + e * .205, .02, .042, .036, .045, 'gold', 8)
def wave(m):
    y, h = span('wave'); slab(m, 'wave'); R = .5; t = np.linspace(0, math.pi, 25)
    for row in range(5):
        cy = y + h - .12 - row * .245; z = row * .05; at = lambda x, q, f: np.stack([x + np.cos(t) * q, np.maximum(cy - .4 + np.sin(t) * q, y - .05), np.full(25, z + f)], -1)
        for i in range(-1, 10):
            x = i * 1. + (row % 2) * .5; m.grid(np.stack([at(x, q, f) for q, f in ((R, 0), (R - .02, .05), (0, .05))]), 'base')
            for k, q in enumerate((.455, .33, .205, .09)): tube(m, at(x, q, .05), .035 if k % 2 == 0 else .028, 'gold' if k == 0 else 'base', 6)
    bar(m, y + h - .02, .03, .2); bar(m, y + .02, .03, .3)
def dragon(m):
    y, h = span('dragon'); slab(m, 'dragon'); c = y + h / 2; bar(m, y + .05, .04, .06); bar(m, y + h - .05, .04, .06); rng = np.random.default_rng(5)
    for i in range(26):  # 云、浪花的卷
        x, w = i / 26 * 8, 1 if i % 2 else -1; yy = c + w * rng.uniform(.28, .42); r = rng.uniform(.10, .16)
        for d in (-8, 0, 8): curl(m, x + d, yy, r, i, 1.4, w, .03, 'base', .02); blob(m, x + d + r * .6, yy - w * r * .5, .02, .09, .05, .04, 'base', 8)
    t = np.linspace(0, 1, 150); X = .7 + 6.3 * t; Y = c + .29 * np.sin(X / 8 * 2 * math.pi * 4 + .6) * np.clip(t * 6, .3, 1); Z = .15 + .05 * np.cos(X * 6); Rr = .035 + .105 * np.clip(t * 3.2, 0, 1) ** .7; body = np.stack([X, Y, Z], -1)
    def one(m, d):
        P = body + [d, 0, 0]; tube(m, P, Rr, 'gold', 12); D = np.gradient(P, axis=0); D /= np.linalg.norm(D, axis=1)[:, None]
        for i in range(8, 146, 3):
            n = V(-D[i][1], D[i][0], 0); a = math.atan2(D[i][1], D[i][0])
            for q in (-.5, 0., .5): blob(m, *(P[i] + n * Rr[i] * q * 1.3 + [0, 0, Rr[i] * (1 - q * q) ** .5 * .93]), .05, .035, .02, 'gold', 8, a)  # 鳞
            leaf(m, *(P[i] + n * Rr[i] * .8)[:2], .16, .14, .035, a + math.pi / 2 + .6, 'gold', .02, None, .02)  # 背鳍
        for i, w in ((38, -1), (58, 1), (92, -1), (112, 1)):  # 足
            n = V(-D[i][1], D[i][0], 0) * w; k = P[i] + n * .22 + D[i] * .08; f = k + n * .10 - D[i] * .14; tube(m, [P[i], k, f], [.07, .055, .04], 'gold', 8)
            for e in (-.7, 0, .7): tube(m, [f, f + n * .1 + D[i] * e * .12], [.024, .006], 'gold', 6)
        hd = P[-1]; blob(m, hd[0] + .12, hd[1], .2, .21, .13, .12, 'gold', 16); blob(m, hd[0] + .34, hd[1] - .02, .2, .15, .085, .09, 'gold', 14); blob(m, hd[0] + .30, hd[1] - .13, .16, .14, .035, .05, 'gold', 10); blob(m, hd[0] + .17, hd[1] + .05, .31, .035, .03, .03, 'base', 8)
        tube(m, [hd + [.02, .08, .1], hd + [-.16, .22, .1], hd + [-.34, .26, .08]], [.035, .028, .006], 'gold', 6); tube(m, [hd + [.44, 0, .06], hd + [.56, .14, .04], hd + [.48, .28, .02]], [.018, .014, .004], 'gold', 6)
        for k in range(5): leaf(m, hd[0] - .04, hd[1] - .02, .17, .24, .035, math.pi - .5 + k * .3, 'gold', .0, None, .02)
        blob(m, .32 + d, c + .02, .1, .13, .13, .13, 'base', 16); ring(m, .32 + d, c + .02, .08, .18, .02, 'gold')
        for k in range(5): a = k * 1.257 + .3; leaf(m, .32 + d + math.cos(a) * .17, c + .02 + math.sin(a) * .17, .06, .14, .04, a + .5, 'gold', .0, None, .02)  # 火焰宝珠
    put(m, one)
def scroll(m):
    y, h = span('scroll'); slab(m, 'scroll'); c = y + h / 2; bar(m, y + .04, .03, .05); bar(m, y + h - .04, .03, .05); x = np.linspace(-1, 9, 300); tube(m, np.stack([x, c + .15 * np.sin(x * math.pi), np.full(300, .06)], -1), .035, 'gold')
    for i in range(-1, 9):
        w = 1 if i % 2 == 0 else -1; X = i + .5; q = c - w * .03; curl(m, X, q, .19, -w * math.pi / 2, 1.3, w, .032, 'gold'); blob(m, X, q, .1, .05, .05, .06, 'base', 10)
        for k in range(5): a = k * 1.257; leaf(m, X + math.cos(a) * .035, q + math.sin(a) * .035, .09, .075, .026, a, 'base', .0, None, .02)
        for e, L in ((.5, .2), (-.5, .16)): leaf(m, X + e * .62, c + w * (.02 if e > 0 else .1), .05, L, .05, w * (1.1 if e > 0 else 2.2), 'gold', .02, None, .03)
def tile(m):
    y, h = span('tile'); n = 3; r = h / n; a = np.linspace(0, math.pi, 13); g = np.array([0., 1.])[:, None]; s = np.linspace(-1, 1, 9)[None, :]
    for k in range(n):
        y0, y1 = y + k * r, y + (k + 1) * r + .05
        for i in range(-1, 18):
            x = i * .5; m.grid(np.stack(np.broadcast_arrays(x + np.cos(a[None]) * .115, y0 + g * (y1 - y0), .02 + np.sin(a[None]) * .13 + .06 * (1 - g)), -1), 'base')
            m.grid(np.stack([np.stack([x + np.cos(a) * q, np.full(13, y0), .02 + np.sin(a) * q * 1.13 + .06], -1) for q in (.115, .0)]), 'base')
            m.grid(np.stack(np.broadcast_arrays(x + .25 + s * .16, y0 + g * (y1 - y0), -.05 + .07 * s ** 2 + .05 * (1 - g)), -1), 'base')
def panels(m):
    y, h = span('panels'); slab(m, 'panels'); c = y + h / 2
    def frame(m, x):
        for w, z, e in ((.05, .06, .06), (.022, .05, .15)):
            q = [(x + e, y + e), (x + 2 - e, y + e), (x + 2 - e, y + h - e), (x + e, y + h - e)]
            for i in range(4): tube(m, [(*q[i], z), (*q[(i + 1) % 4], z)], w, 'gold', 8)
    def archline(cx, r, y0, yc, n=28): t = np.linspace(0, math.pi, n + 1); return np.vstack([[cx + r, y0], np.stack([cx + np.cos(t) * r, yc + np.sin(t) * r], -1), [cx - r, y0]])
    def rosette(m, x, yy, r, z=.05):
        for n, q, off, w, mat in ((12, 1., 0, .2, 'gold'), (12, .74, .5, .17, 'base'), (8, .46, 0, .15, 'gold')):
            for i in range(n): a = (i + off) / n * 2 * math.pi; leaf(m, x + math.cos(a) * r * .1, yy + math.sin(a) * r * .1, z + (1 - q) * .1, r * q * .9, r * w, a, mat, .03, .012 if mat == 'base' else None, .05)
        blob(m, x, yy, z + .12, r * .15, r * .15, .1, 'base'); ring(m, x, yy, z + .1, r * .17, .02, 'gold')
    def grow(p, a, L, r, k):
        q = p + V(math.cos(a) * L, math.sin(a) * L, .0); mid = (p + q) / 2 + V(-math.sin(a), math.cos(a), 0) * L * .1 * (1 if k % 2 else -1); tube(m, [p, mid, q], [r, r * .85, r * .7], 'gold', 8)
        if not k: blob(m, q[0], q[1], .1, .045, .045, .05, 'base', 10); return
        for e in (-1, 1): grow(q, a + e * (.36 + .1 * k), L * .74, r * .7, k - 1)
    for i in range(4): frame(m, i * 2)
    x = 1  # 一：圆拱里的一朵莲花
    for r, w, z in ((.78, .05, .07), (.68, .025, .06)): L = archline(x, r, y + .18, c + .02); tube(m, np.c_[L, np.full(len(L), z)], w, 'gold', 8)
    for k in range(15): a = (k + .5) / 15 * math.pi; blob(m, x + math.cos(a) * .73, c + .02 + math.sin(a) * .73, .05, .03, .03, .04, 'base', 8)
    rosette(m, x, c, .56)
    for e in (-1, 1): curl(m, x + e * .3, y + .33, .14, math.pi / 2, 1.3, e, .03, 'gold')
    x = 3  # 二：珊瑚树，枝上结宝珠
    grow(V(x, y + .3, .06), math.pi / 2, .42, .06, 4)
    for k in range(7): u = -.6 + k * .2; leaf(m, x + u * .5, y + .2, .04, .22, .06, math.pi / 2 - u * 1.2, 'base', .05, .01)
    x = 5  # 三：绕着宝珠的双鱼
    blob(m, x, c, .06, .17, .17, .15, 'base', 20); ring(m, x, c, .07, .23, .025, 'gold')
    for e in (0, math.pi):
        t = np.linspace(0, 1, 22); a = e + .5 + t * 2.2; P = np.stack([x + np.cos(a) * .53, c + np.sin(a) * .53, np.full(22, .08)], -1); tube(m, P, .02 + .12 * np.sin(np.pi * np.clip(t * .9 + .08, 0, 1)) ** .8, 'gold', 12)
        for j in range(4, 19, 2): blob(m, P[j][0], P[j][1], .19, .05, .06, .02, 'gold', 8, a[j])
        for s in (-.45, .0, .45): leaf(m, P[0][0], P[0][1], .08, .26, .05, a[0] - math.pi / 2 + s, 'gold', .03, None, .03)
        blob(m, P[-3][0], P[-3][1], .19, .025, .025, .03, 'base', 8); leaf(m, P[12][0], P[12][1], .1, .2, .06, a[12] + .5, 'gold', .03)
    for k in range(4): curl(m, x + (-.68 if k % 2 else .68), c + (-.68 if k < 2 else .68), .13, k * 1.57, 1.3, 1 if k % 3 else -1, .028, 'base')
    x = 7  # 四：圆拱的槛窗，格子包金
    L = archline(x, .74, y + .18, c + .04); tube(m, np.c_[L, np.full(len(L), .08)], .055, 'gold', 8); tube(m, [(x - .74, y + .18, .08), (x + .74, y + .18, .08)], .055, 'gold', 8)
    for k in range(-3, 4): u = k * .2; tube(m, [(x + u, y + .18, .05), (x + u, c + .04 + math.sqrt(max(0, .74 ** 2 - u * u)), .05)], .02, 'gold', 6)
    for k in range(1, 8): v = y + .18 + k * .2; hw = .74 if v < c + .04 else math.sqrt(max(0, .74 ** 2 - (v - c - .04) ** 2)); tube(m, [(x - hw, v, .05), (x + hw, v, .05)], .016, 'gold', 6)
    rosette(m, x, c + .06, .2, .07)
m = K.Mesh(); m.box(-9, -1, -1, 17, 9, -.3, 'base')
for f in (petal, gems, wave, dragon, scroll, tile, panels): f(m)
K.place(sc.collection, m.done('trim'), 0, 0, 0)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 8; cam.location = (4, 4, 20); sc.collection.objects.link(cam); sc.camera = cam
w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = .5; vl = bpy.context.view_layer; vl.use_pass_normal = vl.use_pass_ambient_occlusion = vl.use_pass_diffuse_color = True
sc.render.film_transparent = False; sc.cycles.use_denoising = False; sc.cycles.use_adaptive_sampling = False; sc.render.resolution_x = sc.render.resolution_y = 1024; sc.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; sc.render.filepath = f'{out}/trim.exr'; bpy.ops.render.render(write_still=True)
import OpenImageIO as oiio
b = oiio.ImageBuf(f'{out}/trim.exr'); names = list(b.spec().channelnames); p = b.get_pixels(oiio.FLOAT); print(names)
ch = lambda k: p[..., next(i for i, n in enumerate(names) if n.endswith(k))]
np.save(f'{out}/trim.npy', np.stack([ch('Normal.X'), ch('Normal.Y'), ch('AO.R'), ch('DiffCol.R')], -1).astype(np.float32)); print('trim', p.shape)
