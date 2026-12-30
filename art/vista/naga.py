# 静山寺 · 龙宫城外诸海宫的烘焙（#762）。零件、打包用忉利天那一套（kit.py、stage.py、pack.py，#718）；灯光换成水里的：上面透下来的青光，四周深蓝，宫自己的窗是暖的。
#   blender -b --python naga.py -- <输出文件夹> [采样 64] [只做这几件,逗号分开]
#   python pack.py <输出文件夹> <网站根目录> naga-vista 2048x1024
# 经文只写「命諸海宮供養如來」（海龙王经卷三）：有许多海宫。样子、座数、远近全部是设计。门是圆拱。
import sys, os, math, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
bpy.ops.wm.read_factory_settings(use_empty=True)
import kit as K, stage as S
argv = sys.argv[sys.argv.index('--') + 1:]; out = argv[0]; spp = int(argv[1]) if len(argv) > 1 else 64; only = set(argv[2].split(',')) if len(argv) > 2 else None
os.makedirs(out, exist_ok=True); K.materials(); S.gpu(spp); S.sky(); scene = bpy.context.scene; T = K.tower
for e, c in zip(sorted(scene.world.node_tree.nodes['Color Ramp'].color_ramp.elements, key=lambda e: e.position), ((.05, .12, .26), (.06, .20, .38), (.09, .30, .48), (.20, .58, .74), (.42, .92, .95))): e.color = (*c, 1)
K.material('window', 0xd98a3a, rough=.5, glow=.75, glow_hex=0xffa040); K.material('navy', 0x173a86, rough=.3, coat=.6, vary=.2); K.material('sand', 0x6c8c8a, rough=.9, vary=.3, scale=.2); K.material('coral', 0xd8483c, rough=.45, coat=.3, vary=.2); K.material('shell', 0xf4ead8, rough=.35, sss=.2, coat=.5, vary=.12)
def portal(m, y, z, w, h):  # 正面一座圆拱的门：两层金边、莲瓣，里面亮
    for d, k, mat in ((0, 1., 'gold'), (.25, .86, 'shell'), (.5, .74, 'gold')):
        t = np.linspace(0, math.pi, 25); r = w * k; L = [(r, z)] + [(r * math.cos(a), z + h - w + r * math.sin(a)) for a in t] + [(-r, z)]; m.tube([(p[0], y + d, p[1]) for p in L], w * .085, mat, 8)
    r = w * .74; t = np.linspace(0, math.pi, 25); k = 13; A = np.array([(r, y + .7, z)] + [(r * math.cos(a), y + .7, z + h - w + r * math.sin(a)) for a in t[:k]]); B = A * [-1, 1, 1]; m.grid(np.stack([A, B]), 'window', False)
    for i in range(13): a = (i + .5) / 13 * math.pi; q = w * 1.2; m.lathe(q * math.cos(a), y - .05, [(.01, z + h - w + q * math.sin(a) - w * .1), (w * .09, z + h - w + q * math.sin(a)), (.01, z + h - w + q * math.sin(a) + w * .1)], 'crystal' if i % 2 else 'coral', 6)
def with_portal(make, y, z, w, h):
    def build(c): K.place(c, make(), 0, 0, 0); m = K.Mesh(); portal(m, y, z, w, h); K.place(c, m.done('portal'), 0, 0, 0)
    return build
def one(me): return lambda c: K.place(c, me(), 0, 0, 0)
def rampart(c):  # 宫外的矮墙：圆拱的龛一座接一座
    m = K.Mesh(); K.SPEC['wall'] = [['wall', 24, 8.4, 2]]; m.box(-14, 0, 0, 14, 3, 8, 'navy'); m.box(-14, -.5, 0, 14, 3.2, 1.2, 'shell'); m.box(-14, -.6, 1.2, 14, 3.2, 1.5, 'gold'); m.box(-14, -.6, 7.3, 14, 3.4, 7.7, 'gold'); m.box(-14, -.9, 7.7, 14, 3.4, 8.4, 'shell')
    for i in range(-3, 4):
        x = i * 4.; t = np.linspace(0, math.pi, 19); [m.tube([(x + r, -.15, 1.6)] + [(x + r * math.cos(a), -.15, 4.7 + r * math.sin(a)) for a in t] + [(x - r, -.15, 1.6)], .14, mat, 6) for r, mat in ((1.5, 'gold'), (1.2, 'shell'))]
        A = np.array([(x + 1.1, -.08, 1.6)] + [(x + 1.1 * math.cos(a), -.08, 4.7 + 1.1 * math.sin(a)) for a in t[:10]]); B = A.copy(); B[:, 0] = 2 * x - B[:, 0]; m.grid(np.stack([A, B]), 'window' if i % 2 else 'teal', False); K.lotus_bud(m, x + 2, 1, 8.4, .8, 'crystal')
    K.place(c, m.done('wall'), 0, 0, 0)
def reef(c):  # 一丛珊瑚礁：远处的海底不是空的
    m = K.Mesh(); K.SPEC['reef'] = []; rng = np.random.default_rng(3)
    def grow(p, d, L, r, k, mat):
        q = p + d * L; m.tube([p, (p + q) / 2 + rng.normal(0, .05, 3) * L, q], [r, r * .85, r * .66], mat, 6)
        if k:
            for _ in range(3): e = d + rng.normal(0, .55, 3) + np.array([0, 0, .25]); grow(q, e / np.linalg.norm(e), L * rng.uniform(.6, .85), r * .64, k - 1, mat)
    for i in range(17): x = (i - 8) * .85 + rng.uniform(-.4, .4); grow(np.array([x, rng.uniform(-1, 1), -.2]), np.array([rng.uniform(-.2, .2), 0, 1.]), rng.uniform(1., 2.3) * (1.15 - abs(x) / 11), .2, 3, ('coral', 'agate', 'shell', 'ruby', 'teal')[i % 5])
    K.place(c, m.done('reef'), 0, 0, 0)
def lawn(c): m = K.Mesh(); m.box(-20, -20, -1, 20, 20, 0, 'sand'); K.place(c, m.done('lawn'), 0, 0, 0)
def eave(c): m = K.Mesh(); K.roof(m, 24, 24, 12, 12, 0, 6, 0, 'lapis'); m.box(-21.7, -21.7, -5, 21.7, 21.7, -.05, 'gold2'); K.place(c, m.done('soffit'), 0, 0, 0)
# 名字：[怎么建, 半宽, 低, 高, 每米几个像素]
JOBS = dict(
    palace=[with_portal(lambda: T('palace', 3, 16, 10, 5., .78, 'gold', 'shell', 'navy', 'lapis', 3.4, eave=3.2, sp=1.5), -11.6, 3.2, 2.5, 4.5), 21.4, -.5, 39, 15],
    manor=[with_portal(lambda: T('manor', 2, 12, 8, 4.8, .78, 'gold', 'shell', 'teal', 'azure', 2.6, eave=2.8), -9.5, 2.6, 2.1, 4.2), 17, -.5, 28, 14],
    pagoda=[with_portal(lambda: T('pagoda', 5, 8, 8, 4.4, .86, 'gold', 'shell', 'navy', 'teal', 3, eave=2.6, sp=1.5), -9.5, 3, 1.7, 3.7), 12.4, -.5, 50, 14],
    round=[one(lambda: K.rotunda('round', 6, 'azure', 'gold', 2)), 9.8, -.5, 31, 14], dome=[one(lambda: K.rotunda('dome', 6, 'coral', 'gold', 1)), 9.8, -.5, 24, 13],
    wall=[rampart, 12, 0, 11.4, 15], reef=[reef, 8.4, 0, 8.4, 20], lawn=[lawn, 20, 0, 40, 5, 'u'], soffit=[eave, 11, 0, 2.6, 24, 'd'])
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; cam.data.clip_end = 2000; scene.collection.objects.link(cam); scene.camera = cam
floor = K.Mesh(); floor.box(-400, -400, -2, 400, 400, -.02, 'sand'); floor = K.place(scene.collection, floor.done('floor'), 0, 0, 0); floor.visible_camera = False
S.light('AREA', (-50, -70, 100), 7e4, (.55, .95, 1.), 50, (0, 0, 14)); S.light('AREA', (20, -150, 6), 2.6e4, (1, .66, .34), 40, (0, 0, 12))  # 水面透下来的光；城里大殿那边来的暖光
scene.render.image_settings.file_format = 'OPEN_EXR'; scene.render.image_settings.color_mode = 'RGBA'; scene.render.image_settings.color_depth = '16'; info = {}
for name, (make, hw, z0, z1, ppm, *view) in JOBS.items():
    col = bpy.data.collections.new(name); scene.collection.children.link(col); make(col); info[name] = dict(hw=hw, z0=z0, z1=z1, ppm=ppm)
    if not only or name in only:
        w, h = 2 * hw, z1 - z0; scene.render.resolution_x = round(w * ppm); scene.render.resolution_y = round(h * ppm); cam.data.ortho_scale = max(w, h); floor.hide_render = bool(view)
        cam.location, cam.rotation_euler = {'u': ((0, 0, 300), (0, 0, 0)), 'd': ((0, -24.1 + h / 2, -300), (math.pi, 0, 0))}[view[0]] if view else ((0, -400, (z0 + z1) / 2), (math.pi / 2, 0, 0))
        scene.render.filepath = f'{out}/{name}.exr'; bpy.ops.render.render(write_still=True); print('baked', name, flush=True)
    for o in list(col.objects): bpy.data.objects.remove(o)
import OpenImageIO as oiio
for n in info:
    if os.path.exists(f'{out}/{n}.exr'): np.save(f'{out}/{n}.npy', oiio.ImageBuf(f'{out}/{n}.exr').get_pixels(oiio.HALF))
json.dump(dict(cells=info, spec=K.SPEC), open(f'{out}/bake.json', 'w'))
