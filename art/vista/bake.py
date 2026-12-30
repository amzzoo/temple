# 静山寺 · 远景的贴图：把高精度构件的颜色、光、接触阴影烘成一张图集（#718）。
#   blender -b --python bake.py -- <输出文件夹> [采样 96] [只做这几件,逗号分开]
# 做法：每种构件从正面平行投影拍一张，低面模型照同样的 x、z 贴回去（投影烘焙）。远景永远从里往外看，
# 所以只要正面和两侧；两侧借正面的图，明暗由网页的顶点颜色给。比逐面展开省一半以上的贴图，瓦垄、栏杆也不会对不齐。
import sys, os, math, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
bpy.ops.wm.read_factory_settings(use_empty=True)
import kit as K, stage as S
argv = sys.argv[sys.argv.index('--') + 1:]; out = argv[0]; spp = int(argv[1]) if len(argv) > 1 else 96; only = set(argv[2].split(',')) if len(argv) > 2 else None
os.makedirs(out, exist_ok=True); K.materials(); S.gpu(spp); S.sky(); scene = bpy.context.scene; T = K.tower
SKINS = [('gold2', 'silver', 'gold'), ('silver', 'gold', 'silver'), ('crystal2', 'lapis', 'silver'), ('lapis', 'crystal2', 'gold'), ('ruby', 'agate', 'gold'), ('agate', 'ruby', 'gold'), ('shell', 'teal', 'gold')]  # 金银、银金、水精琉璃、琉璃水精、赤珠马瑙、马瑙赤珠、车渠众宝
K.material('crystal2', 0xa9dbe6, rough=.16, coat=1, glow=.1, glow_hex=0xbfe9ff, vary=.2); K.material('shell', 0xf7efe4, rough=.35, sss=.2, coat=.5, vary=.12)
def one(me): return lambda c: [K.place(c, me(), 0, 0, 0)]
def wall(i): a, b, t = SKINS[i]; return lambda c: [K.place(c, K.rampart(f'wall{i}', 30, 26, a, b, t), x, 0, 0) for x in (0, -30, 30)][:1]
def door(i): a, b, t = SKINS[i]; return lambda c: [K.place(c, me, 0, y, z) for me, y, z in K.gate(f'gate{i}', 32, a, b, t, ('teal', 'lapis', 'azure')[i % 3])]
def lawn(c):
    m = K.Mesh(); m.box(-20, -20, -1, 20, 20, 0, 'grass')
    for s in (-1, 1): m.box(-20, s * 6 - 1.6, 0, 20, s * 6 + 1.6, .1, 'ivory'); m.box(s * 6 - 1.6, -20, 0, s * 6 + 1.6, 20, .12, 'ivory'); [m.box(-20, s * 6 + q - .15, 0, 20, s * 6 + q + .15, .2, 'gold') for q in (-1.7, 1.7)]
    m.box(-3.6, -3.6, 0, 3.6, 3.6, .3, 'gold'); m.box(-3.2, -3.2, 0, 3.2, 3.2, .34, 'water'); K.place(c, m.done('lawn'), 0, 0, 0); rng = np.random.default_rng(4); f = K.Mesh()
    for i in range(500): x, y = rng.uniform(-20, 20, 2); (min(abs(abs(x) - 6), abs(abs(y) - 6)) > 2.4) and max(abs(x), abs(y)) > 4.2 and f.lathe(x, y, [(.1, 0), (.45, .3), (.1, .5)], ('roseleaf', 'silverleaf', 'goldleaf', 'blueleaf', 'rubyleaf')[int(abs(x) * 1.7) % 5], 6)
    K.place(c, f.done('beds'), 0, 0, 0)
def eave(c): m = K.Mesh(); K.roof(m, 24, 24, 12, 12, 0, 6, 0, 'lapis'); m.box(-21.7, -21.7, -5, 21.7, 21.7, -.05, 'gold2'); K.place(c, m.done('soffit'), 0, 0, 0)
def span(c): K.place(c, K.bridge('span', (-20, 0, 0), (20, 0, 0), 0), 0, 0, 0)

# 名字：[怎么建, 半宽, 低, 高, 每米几个像素]；视角默认正面，u 从上往下看，d 从下往上看
JOBS = dict(
    great=[one(lambda: T('great', 5, 15, 13, 4.6, .8, 'gold', 'ivory', 'lapis', 'azure', 4, eave=3.2, sp=1.7)), 20.5, -.5, 54, 22],
    pagoda=[one(lambda: T('pagoda', 7, 9, 9, 4.2, .885, 'gold', 'ivory', 'lapis', None, 3, eave=2.6, sp=1.5)), 13.6, -.5, 62, 19],
    pagoda2=[one(lambda: T('pagoda2', 6, 9, 9, 4.2, .87, 'silver', 'jade', 'teal', None, 3, eave=2.6, sp=1.4)), 13.6, -.5, 53, 17],
    hall=[one(lambda: T('hall', 2, 16, 8, 4.8, .8, 'gold', 'ivory', 'azure', 'lapis', 2.6, eave=3)), 21, -.5, 29, 16],
    hall2=[one(lambda: T('hall2', 2, 13, 7, 4.6, .78, 'silver', 'agate', 'teal', None, 2.4, eave=2.8)), 17.6, -.5, 27, 16],
    hall3=[one(lambda: T('hall3', 3, 11, 7, 4.2, .8, 'gold', 'ruby', 'teal', 'lapis', 2.4, eave=2.6)), 15.4, -.5, 31, 16],
    kiosk=[one(lambda: T('kiosk', 1, 5, 5, 4, .8, 'gold', 'ivory', 'teal', None, 2, eave=2.2)), 9, -.5, 22, 15],
    rotunda=[one(lambda: K.rotunda('rotunda', 5, 'azure', 'gold', 2)), 8.2, -.5, 26, 14], rotunda2=[one(lambda: K.rotunda('rotunda2', 6, 'teal', 'silver', 3)), 9.8, -.5, 34, 15], dome=[one(lambda: K.rotunda('dome', 5, 'ruby', 'gold', 1)), 8.2, -.5, 21, 13],
    lawn=[lawn, 20, 0, 40, 9, 'u'], soffit=[eave, 11, 0, 2.6, 24, 'd'], span=[span, 14, -4.4, 6, 14],
    **{f'wall{i}': [wall(i), 15, 0, 29.2, 15] for i in range(7)}, **{f'gate{i}': [door(i), 18, 0, 56, 9.5] for i in range(7)},
    **{f'tree{i}': [one(lambda i=i, a=a, b=b: K.tree(f'tree{i}', a, b, i, 5200, .26)), 4.7, 0, 9, 26] for i, (a, b) in enumerate((('silverleaf', 'gold'), ('goldleaf', 'silver'), ('cyanleaf', 'crystal'), ('rubyleaf', 'agate'), ('roseleaf', 'silver')))})
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; cam.data.clip_end = 2000; scene.collection.objects.link(cam); scene.camera = cam
floor = K.Mesh(); floor.box(-400, -400, -2, 400, 400, -.02, 'grass'); floor = K.place(scene.collection, floor.done('floor'), 0, 0, 0); floor.visible_camera = False
back = K.Mesh(); back.box(-400, 60, -20, 400, 64, 160, 'ivory')  # 后面不留空：楼的背后是更高的一重城
S.light('AREA', (-60, -90, 90), 9e4, (1, .93, .8), 40, (0, 0, 14))
scene.render.image_settings.file_format = 'OPEN_EXR'; scene.render.image_settings.color_mode = 'RGBA'; scene.render.image_settings.color_depth = '16'
info = {}
for name, (make, hw, z0, z1, ppm, *view) in JOBS.items():
    col = bpy.data.collections.new(name); scene.collection.children.link(col); 
    if not only or name in only or name in ('eave',): pass
    else:
        if os.path.exists(f'{out}/{name}.exr'): make(col); [bpy.data.objects.remove(o) for o in list(col.objects)]; info[name] = dict(hw=hw, z0=z0, z1=z1, ppm=ppm)
        continue
    make(col); w, h = 2 * hw, z1 - z0; scene.render.resolution_x = round(w * ppm); scene.render.resolution_y = round(h * ppm); cam.data.ortho_scale = max(w, h); floor.hide_render = bool(view)
    if view == ['u']: cam.location = (0, 0, 300); cam.rotation_euler = (0, 0, 0)
    elif view == ['d']: cam.location = (0, -24.1 + h / 2, -300); cam.rotation_euler = (math.pi, 0, 0)
    else: cam.location = (0, -400, (z0 + z1) / 2); cam.rotation_euler = (math.pi / 2, 0, 0)
    scene.render.filepath = f'{out}/{name}.exr'; bpy.ops.render.render(write_still=True); info[name] = dict(hw=hw, z0=z0, z1=z1, ppm=ppm); [bpy.data.objects.remove(o) for o in list(col.objects)]; print('baked', name, flush=True)
import OpenImageIO as oiio
for n in info: b = oiio.ImageBuf(f'{out}/{n}.exr'); np.save(f'{out}/{n}.npy', b.get_pixels(oiio.HALF))
json.dump(dict(cells=info, spec=K.SPEC), open(f'{out}/bake.json', 'w'))
