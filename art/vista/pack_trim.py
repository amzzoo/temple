# 静山寺 · 龙宫浮雕贴图的后制（#762）：python pack_trim.py <naga_trim.py 的输出文件夹> <网站根目录>。要 numpy、scipy、Pillow。
# 四层（法线 x、法线 y、明暗、包金）上下叠成一张灰阶图：webp 的颜色只存一半的格数，法线放在颜色里会糊。网页载入后再合成一张 RGBA（naga-forms.js）。
import sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
src, root = sys.argv[1:3]; p = np.load(f'{src}/trim.npy'); nx, ny, ao, gold = [p[..., i] for i in range(4)]
ao = nd.gaussian_filter(ao, .7, mode='wrap'); tone = np.clip((ao / .92) ** 1.25, 0, 1)
planes = [nx * .5 + .5, ny * .5 + .5, tone, np.clip(gold, 0, 1)]
for size, tail, q in ((1024, '', 74), (512, '-half', 72)):
    im = np.vstack([np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).resize((size, size), Image.LANCZOS)) for a in planes]); f = f'{root}/public/textures/naga-trim{tail}.webp'
    Image.fromarray(im).convert('RGB').save(f, quality=q, method=6); print(f, os.path.getsize(f))
if len(sys.argv) > 3:  # 看样子：斜着打一盏灯
    nz = np.sqrt(np.clip(1 - nx ** 2 - ny ** 2, 0, 1)); l = np.array([-.5, .6, .62]); d = np.clip(nx * l[0] + ny * l[1] + nz * l[2], 0, 1) * .9 + .25; c = np.array([.09, .22, .62]) * (1 - gold[..., None]) + np.array([.95, .66, .22]) * gold[..., None]
    Image.fromarray((np.clip(c * (d * tone)[..., None], 0, 1) ** (1 / 1.8) * 255).astype(np.uint8)).save(sys.argv[3])
