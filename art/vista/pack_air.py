# 静山寺 · 云的后制（#718）：python pack_air.py <air.py 的输出文件夹> <网站根目录> <名字>
# 写出 <名字>-clouds.webp（四种云团，2×2）、<名字>-sky.webp（天边 180 度）和 <名字>-sky-half.webp。要 numpy、scipy、Pillow。
import sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
src, root, name = sys.argv[1:4]; t = f'{root}/public/textures'
def srgb(c): return np.where(c < .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - .055)
def grade(f, gain, w, h):
    p = np.load(f).astype(np.float32); a = np.clip(p[..., 3], 0, 1); c = p[..., :3] / np.maximum(a, 2e-2)[..., None] * gain; lum = (c @ np.array([.21, .72, .07]))[..., None]
    ref = np.percentile(lum[a > .5], 88); c = c / ref * .86; k = c.max(-1, keepdims=True); c *= np.where(k > .7, (.7 + .3 * (1 - np.exp(-(k - .7) / .6))) / np.maximum(k, 1e-4), 1); l = np.clip((c @ np.array([.21, .72, .07]))[..., None] / .8, 0, 1); own = c / np.maximum(c.max(-1, keepdims=True), 1e-4); own = np.maximum(own, 1e-3) / np.array([1., .93, .82])
    t = np.clip((l - .12) / .75, 0, 1); tone = np.array([.36, .52, .80]) * (1 - t) + np.array([1., .965, .9]) * t; c = tone * (.45 + .55 * own / own.max(-1, keepdims=True)); c = srgb(np.clip(c, 0, 1))  # 云头暖白、暗处天蓝：洁净，不发灰
    i = nd.distance_transform_edt(a < .25, return_distances=False, return_indices=True); c = np.where((a >= .25)[..., None], c, c[i[0], i[1]]); c = np.where((a >= .25)[..., None], c, nd.gaussian_filter(c, (6, 6, 0)))
    return Image.fromarray((np.dstack([c, a]) * 255 + .5).astype(np.uint8), 'RGBA').resize((w, h), Image.LANCZOS)
o = Image.new('RGBA', (1024, 512))
for k in range(4):
    im = np.array(grade(f'{src}/puff{k}.npy', 1, 512, 256)).astype(np.float32); y, x = np.mgrid[0:256, 0:512]; edge = np.minimum(np.minimum(x, 511 - x) / 40, np.minimum(y, 255 - y) / 20); im[..., 3] *= np.clip(edge, 0, 1); o.paste(Image.fromarray(im.astype(np.uint8), 'RGBA'), (k % 2 * 512, k // 2 * 256))
o.save(f'{t}/{name}-clouds.webp', quality=82, alpha_quality=85, method=6, exact=True)
s = grade(f'{src}/horizon.npy', 1, 4096, 683); s.save(f'{t}/{name}-sky.webp', quality=78, alpha_quality=80, method=6, exact=True); s.resize((2048, 341), Image.LANCZOS).save(f'{t}/{name}-sky-half.webp', quality=76, alpha_quality=80, method=6, exact=True)
print({f: os.path.getsize(f'{t}/{f}') for f in sorted(os.listdir(t)) if f.startswith(name)})
