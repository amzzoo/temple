# 静山寺 · 远景的云（#718）：体积云离线渲染成图。
#   blender -b --python air.py -- <输出文件夹> <horizon|puffs> [百分比 100] [采样 64]
# horizon：天边的云山，正前方 180 度、-4 到 26 度，两端镜像接得起来；puffs：四种云团，摆在城脚和城与城之间。
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
bpy.ops.wm.read_factory_settings(use_empty=True)
import stage as S
argv = sys.argv[sys.argv.index('--') + 1:]; out, part = argv[:2]; pct = int(argv[2]) if len(argv) > 2 else 100; spp = int(argv[3]) if len(argv) > 3 else 64
os.makedirs(out, exist_ok=True); S.gpu(spp); S.sky(); scene = bpy.context.scene; rng = random.Random(11); scene.cycles.volume_bounces = 5; scene.cycles.max_bounces = 8
scene.render.image_settings.file_format = 'OPEN_EXR'; scene.render.image_settings.color_mode = 'RGBA'; scene.render.image_settings.color_depth = '16'; scene.render.resolution_percentage = pct
def shoot(name):
    import OpenImageIO as oiio
    scene.render.filepath = f'{out}/{name}.exr'; bpy.ops.render.render(write_still=True); np.save(f'{out}/{name}.npy', oiio.ImageBuf(f'{out}/{name}.exr').get_pixels(oiio.HALF)); print('baked', name, flush=True)
def heap(x, y, r, n, tall, base, wide=1.5):  # 一座云山：下面宽，上面一团团堆起来
    p = []
    for i in range(n):
        t = rng.random() ** 1.3; a = rng.uniform(0, 6.283); q = r * (1.15 - t) * rng.uniform(.1, 1); c = (x + q * math.cos(a) * wide, y + q * math.sin(a), base + tall * t, r * rng.uniform(.26, .46) * (1.15 - .5 * t), rng.uniform(.75, .95)); p.append(c)
        if i % 2: p.append((c[0] + rng.uniform(-1, 1) * c[3], c[1] - c[3] * .5, c[2] + rng.uniform(-.2, .8) * c[3], c[3] * rng.uniform(.3, .55), .95))  # 大团外面再长小团
    return p
if part == 'horizon':
    D = 4200; puffs = []
    for az, e, r in ((-88, 7, 420), (-72, 11, 520), (-57, 6, 420), (-41, 14.5, 640), (-26, 8, 460), (-12, 5, 380), (6, 5.5, 380), (20, 9, 460), (36, 16, 680), (52, 8, 460), (68, 12, 560), (86, 8, 460)): x, y = D * math.sin(math.radians(az)), D * math.cos(math.radians(az)); puffs += heap(x, y, r, 60, D * math.tan(math.radians(e)), -160)
    for i in range(90): az = math.radians(rng.uniform(-92, 92)); puffs.append((D * math.sin(az), D * math.cos(az), rng.uniform(-200, 60), rng.uniform(160, 300), .5))
    S.cloud('horizon', puffs, 17, .022, 9, path=f'{out}/horizon.vdb', cell=210, erode=1.05, gain=.62)
    S.light('AREA', (2600, 2400, -900), 2.4e8, (1, .66, .36), 2400, (2700, 4200, 500)); S.light('AREA', (-2800, 2400, -900), 1.6e8, (.66, .79, 1), 2400, (-2800, 4200, 500)); S.light('AREA', (0, 7600, 2600), 8e8, (1, .86, .62), 3000, (0, 4000, 300))
    for az in (-80, -40, 0, 40, 80): a = math.radians(az - 14); b = math.radians(az); S.light('AREA', (2300 * math.sin(a), 2300 * math.cos(a), 3400), 5e8, (1, .97, .92), 1100, (D * math.sin(b), D * math.cos(b), 400))  # 上面照下来的柔光：云头亮、云腹淡蓝
    S.panorama((-90, 90), (-4, 26), 4096); shoot('horizon')
else:
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; cam.data.clip_end = 2000; cam.data.ortho_scale = 200; cam.location = (0, -400, 0); cam.rotation_euler = (math.pi / 2, 0, 0); scene.collection.objects.link(cam); scene.camera = cam; scene.render.resolution_x = 1024; scene.render.resolution_y = 512
    S.light('AREA', (60, -60, -150), .8e6, (1, .76, .5), 160, (0, 0, 0)); S.light('AREA', (-50, -120, 160), 2.6e6, (1, .97, .92), 120, (0, 0, 0))
    for k, (n, wide, tall) in enumerate(((46, 1.5, 44), (44, 1.7, 22), (52, 1.2, 58), (40, 1.9, 13))):
        puffs = heap(0, 0, 42, n, tall, -26, wide); v = S.cloud(f'puff{k}', puffs, .9, .3, 31 + k, path=f'{out}/puff{k}.vdb', cell=24, erode=1.1, gain=.6); shoot(f'puff{k}'); bpy.data.objects.remove(v)
