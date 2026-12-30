# 静山寺 · 忉利天南门（#718）：blender -b --python porch.py -- <输出文件夹> [采样 64]
# 比例照长阿含二十：城高百由旬、上广六十（城墙的厚）、门高六十、门广三十 → 高 20、厚 12、门 6×12 米。起世六「其門兩邊並有樓櫓却敵臺閣」。
# 门洞里比外面暗、灯在龛里，是设计（先收后放）；经文没有写门里面的样子。灯光一起烘进图里。
import sys, os, math, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
bpy.ops.wm.read_factory_settings(use_empty=True)
import kit as K, stage as S
argv = sys.argv[sys.argv.index('--') + 1:]; out = argv[0]; spp = int(argv[1]) if len(argv) > 1 else 64
os.makedirs(out, exist_ok=True); K.materials(); S.gpu(spp); S.sky(); scene = bpy.context.scene; bg = scene.world.node_tree.nodes['Background'].inputs[1]; col = scene.collection
put = lambda m, n: K.place(col, m.done(n), 0, 0, 0)

def lotus(m, x, z, r, y, a, b, n=8):  # 墙上浮雕的莲花
    for k, (q, mm, d) in enumerate(((1, a, .05), (.68, b, .1))):
        for i in range(n):
            t = (i + k / 2) / n * 2 * math.pi; P = lambda e, f, h: (x + math.cos(t + f) * r * e * q, y - h, z + math.sin(t + f) * r * e * q); w = math.pi / n * 1.25; E = [(.16, 0), (.4, -.8), (.66, -.95), (.86, -.55), (1, 0), (.86, .55), (.66, .95), (.4, .8)]; v = [P(e, f * w, d) for e, f in E] + [P(.58, 0, d + r * .14)]; m.raw(v, [(j, (j + 1) % 8, 8, 8) for j in range(8)], mm, True)
    m.lathe(x, y - .1, [(.001, z - r * .16), (r * .17, z), (.001, z + r * .16)], 'lamp', 10)

def side():  # 一间：宽 4、高 8.4。下面龛里供灯，上面楼阁形的窗，罗网垂铃
    m = K.Mesh(); m.box(-2, 0, 0, 2, .4, 8.6, 'lapis')
    for z0, z1, o, mm in ((0, .42, .34, 'ivory'), (.42, .54, .26, 'gold'), (.54, .86, .16, 'agate'), (.86, .96, .24, 'gold'), (5.0, 5.12, .2, 'gold'), (5.12, 5.42, .12, 'teal'), (5.42, 5.56, .28, 'gold'), (7.9, 8.05, .2, 'gold'), (8.05, 8.3, .3, 'ruby'), (8.3, 8.6, .4, 'gold')): m.box(-2, -o, z0, 2, 0, z1, mm, .02)
    for i in range(12): lotus(m, -2 + (i + .5) / 3, .7, .13, -.17, 'gold', 'ivory', 6)
    A = K.arch(0, 1.1, 2.1, 3.6, 24)  # 灯龛
    for k, r, y, mm in ((1.12, .09, -.16, 'gold'), (1.0, .05, -.2, 'silver'), (1.26, .05, -.08, 'gold2')): m.tube([(p[0] * k, y, 1.1 + (p[1] - 1.1) * (1 + (k - 1) * .6)) for p in A], r, mm, 8)
    K.panel(m, A, -.02, 'gold2'); [m.lathe(1.18 * math.cos(t), -.16, [(.01, 3.45 + 1.36 * math.sin(t) - .07), (.07, 3.45 + 1.36 * math.sin(t)), (.01, 3.45 + 1.36 * math.sin(t) + .07)], 'crystal' if i % 2 else 'lamp', 8) for i, t in enumerate(np.linspace(.1, 3.04, 15))]
    for i in range(24): t = i / 24 * 2 * math.pi; m.tube([(.5 * math.cos(t), -.06, 3.2 + .5 * math.sin(t)), (.95 * math.cos(t), -.05, 3.2 + .95 * math.sin(t) * 1.1)], [.03, .008], 'gold', 5)  # 灯后的光芒
    m.lathe(0, -.3, [(.34, 1.1), (.36, 1.2), (.16, 1.34), (.1, 1.8), (.2, 1.9), (.36, 2.06), (.52, 2.2), (.58, 2.36), (.5, 2.4), (.01, 2.38)], 'gold', 24); m.lathe(0, -.3, [(.36 * math.sin(math.pi * t ** .8) ** .9 * (1 - .35 * t) + .002, 2.36 + 1.15 * t) for t in np.linspace(0, 1, 24)], 'lamp', 24)
    for x in (-1.62, 1.62): lotus(m, x, 4.62, .26, -.02, 'gold', 'silver'); lotus(m, x, 1.4, .26, -.02, 'gold', 'silver'); m.box(x - .05, -.05, 1.8, x + .05, 0, 4.2, 'gold', .01); [m.box(x - .15, -.06, 2 + i * .42, x + .15, 0, 2.22 + i * .42, ('teal', 'crystal')[i % 2], .03) for i in range(6)]
    for x in (-1.3, 0, 1.3):  # 上层三扇槛窗
        B = K.arch(x, 5.75, .95, 1.9, 14); K.panel(m, B, -.03, 'window'); m.tube([(p[0], -.08, p[1]) for p in B], .06, 'gold', 6)
        for q in (-.24, 0, .24): m.box(x + q - .018, -.08, 5.75, x + q + .018, -.03, 7.56 - abs(q), 'gold')
        for q in np.arange(5.95, 7.1, .24): m.box(x - .46, -.07, q - .015, x + .46, -.03, q + .015, 'gold')
    for c in (-1.33, 0, 1.33):  # 罗网、铃
        for d in (0, .2): m.tube([(c + (t - .5) * 1.33, -.34, 5.42 - d - (.36 + d * .4) * (1 - (2 * t - 1) ** 2)) for t in np.linspace(0, 1, 11)], .02, 'gold', 5)
        m.lathe(c, -.34, [(.01, 4.88), (.04, 4.84), (.09, 4.66), (.11, 4.6), (.01, 4.6)], 'silver', 10)
    for s in (-1, 1):
        x = s * 2; m.lathe(x, -.02, [(.36, .96), (.38, 1.08), (.24, 1.2), (.22, 4.5), (.3, 4.6), (.36, 4.86), (.3, 5)], 'gold', 24); m.lathe(x, -.02, [(.235, 1.9), (.25, 1.95), (.25, 2.1), (.235, 2.15)], 'ruby', 24); m.lathe(x, -.02, [(.235, 3.4), (.25, 3.45), (.25, 3.6), (.235, 3.65)], 'teal', 24)
        for i in range(10): t = (i / 9 - .5) * math.pi; m.tube([(x + .235 * math.sin(t), -.02 - .235 * math.cos(t), 2.2), (x + .235 * math.sin(t), -.02 - .235 * math.cos(t), 3.35)], .016, 'gold2', 4)
    return put(m, 'side')
def vault():  # 藻井：四格，各一朵莲；x 是进深 4，z 是弧长 5.2
    m = K.Mesh(); m.box(-2, 0, 0, 2, .3, 5.2, 'azure')
    for i in range(3):
        for j in range(4):
            x, z = -1.333 + i * 1.333, .65 + j * 1.3; m.box(x - .62, -.02, z - .6, x + .62, .1, z + .6, ('lapis', 'teal')[(i + j) % 2]); lotus(m, x, z, .46, -.03, 'ivory' if (i + j) % 2 else 'gold', 'roseleaf' if (i + j) % 2 else 'crystal')
    for i in range(4): m.box(-2 + i * 1.333 - .06, -.16, 0, -2 + i * 1.333 + .06, 0, 5.2, 'gold', .02)
    for j in range(5): m.box(-2, -.16, j * 1.3 - .06, 2, 0, j * 1.3 + .06, 'gold', .02)
    return put(m, 'vault')
def rib():  # 券：宽 .6、长 4，沿着门洞一圈一圈贴
    m = K.Mesh(); m.box(-.3, 0, 0, .3, .2, 4, 'gold')
    for s in (-1, 1): m.tube([(s * .24, -.02, 0), (s * .24, -.02, 4)], .06, 'gold', 8)
    for i in range(5): z = .4 + i * .8; m.box(-.17, -.05, z - .32, .17, 0, z + .32, ('lapis', 'ruby', 'teal', 'lapis', 'ruby')[i], .03); lotus(m, 0, z, .15, -.05, 'silver', 'gold', 6)
    for i in range(20): m.lathe(.0 if False else (.2 if i % 2 else -.2), -.05, [(.001, .1 + i * .2 - .03), (.032, .1 + i * .2), (.001, .1 + i * .2 + .03)], 'lamp' if i % 4 < 2 else 'crystal', 6)
    return put(m, 'rib')
def floor():  # 铺地：宽 6.8、长 4；磨亮的宝石映着灯
    m = K.Mesh(); m.box(-3.4, -.2, 0, 3.4, .2, 4, 'gloss')
    for x in (-2.7, 2.7): m.box(x - .1, -.215, 0, x + .1, 0, 4, 'gold')
    lotus(m, 0, 2, 1.3, -.2, 'gold', 'crystal', 12); [m.box(s * 1.75 - .03, -.21, 0, s * 1.75 + .03, 0, 4, 'gold') for s in (-1, 1)]
    for s in (-1, 1): [lotus(m, s * 2.22, .5 + i, .22, -.2, 'silver', 'gold', 8) for i in range(4)]
    return put(m, 'floor')
def lamp():  # 悬着的莲灯
    m = K.Mesh(); m.tube([(0, 0, 1.6), (0, 0, 3.4)], .02, 'gold', 5); m.lathe(0, 0, [(.02, 1.62), (.3, 1.5), (.62, 1.36), (.66, 1.3), (.1, 1.28)], 'gold', 24); m.lathe(0, 0, [(.1, .62), (.34, .7), (.42, .95), (.3, 1.25), (.1, 1.3)], 'lamp', 24)
    for i in range(12): t = i / 12 * 2 * math.pi; c, s = math.cos(t), math.sin(t); m.tube([(.44 * c, .44 * s, .62), (.52 * c, .52 * s, .95), (.4 * c, .4 * s, 1.3)], .025, 'gold', 5); m.lathe(.6 * c, .6 * s, [(.01, 1.28), (.012, 1.0), (.04, .94), (.055, .84), (.01, .84)], 'crystal', 8)
    m.lathe(0, 0, [(.02, .2), (.1, .3), (.02, .42), (.3, .56), (.45, .62), (.02, .64)], 'gold', 24); return put(m, 'lamp')
def outside(): return [K.place(col, me, 0, y, z) for me, y, z in K.gate('south', 20, 'gold2', 'silver', 'gold', 'teal', hole=True)]
K.material('gloss', 0x17325e, rough=.16, coat=1, vary=.25)
dim = lambda: [S.light('AREA', (0, -3, 7), 34, (1, .86, .68), 3, (0, 0, 2)), S.light('POINT', (0, -.75, 2.9), 46, (1, .68, .34), .2), S.light('POINT', (-2, -1.4, .4), 5, (1, .7, .4), .3), S.light('POINT', (2, -1.4, .4), 5, (1, .7, .4), .3)]
JOBS = dict(side=[side, 2, 0, 8.4, 150, .10, dim], vault=[vault, 2, 0, 5.2, 110, .16, lambda: [S.light('AREA', (0, -4, .2), 60, (1, .74, .46), 3, (0, 0, 2))]], rib=[rib, .3, 0, 4, 180, .22, lambda: [S.light('AREA', (0, -3, 1), 60, (1, .8, .55), 2, (0, 0, 2))]],
            floor=[floor, 3.4, 0, 4, 110, .3, lambda: [S.light('AREA', (s * 3.6, -1.6, 2), 40, (1, .7, .36), 5, (s * 2, 0, 2)) for s in (-1, 1)]], lamp=[lamp, .8, 0, 3.4, 130, .4, lambda: []], south=[outside, 11, 0, 41, 40, .62, lambda: [S.light('AREA', (-30, -60, 60), 3.4e4, (1, .93, .8), 25, (0, 0, 12))]])
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; col.objects.link(cam); scene.camera = cam; cam.rotation_euler = (math.pi / 2, 0, 0); info = {}; f = scene.render.image_settings; f.file_format = 'OPEN_EXR'; f.color_mode = 'RGBA'; f.color_depth = '16'
import OpenImageIO as oiio
for name, (make, hw, z0, z1, ppm, sky, lamps) in JOBS.items():
    before = set(bpy.data.objects); make(); lamps(); bg.default_value = sky; scene.render.resolution_x = round(2 * hw * ppm); scene.render.resolution_y = round((z1 - z0) * ppm); cam.data.ortho_scale = max(2 * hw, z1 - z0); cam.location = (0, -100, (z0 + z1) / 2)
    scene.render.filepath = f'{out}/{name}.exr'; bpy.ops.render.render(write_still=True); np.save(f'{out}/{name}.npy', oiio.ImageBuf(f'{out}/{name}.exr').get_pixels(oiio.HALF)); info[name] = dict(hw=hw, z0=z0, z1=z1, ppm=ppm); [bpy.data.objects.remove(o) for o in set(bpy.data.objects) - before]; print('baked', name, flush=True)
json.dump(dict(cells=info, spec=K.SPEC), open(f'{out}/bake.json', 'w'))
