# 把五幅拼成一张图，给塔里用：python -B atlas.py <scenes.py 的输出夹> <仓库根目录>
# 两列三行：地狱、饿鬼／畜生、人／天、空格。alpha 不是透明：128 起是「哪里是金」，255 是全金（不从 0 起，免得浏览器乘透明度时丢颜色）。手机用 -half。
import os, sys
from PIL import Image
KEYS = ('hell', 'ghosts', 'beasts', 'people', 'heaven'); W, H = 1092, 600
src, root = sys.argv[1:3]; out = Image.new('RGBA', (W * 2, H * 3), (86, 30, 24, 128))
for i, k in enumerate(KEYS):
    im = Image.open(os.path.join(src, k + '.png')); r, g, b, a = im.split(); out.paste(Image.merge('RGBA', (r, g, b, a.point(lambda v: 128 + v // 2))), (i % 2 * W, i // 2 * H))
for name, size, q in (('yama-murals', (W * 2, H * 3), 80), ('yama-murals-half', (W, H * 3 // 2), 78)):
    f = os.path.join(root, 'public/textures', name + '.webp'); im = out if size == out.size else out.resize(size, Image.LANCZOS)
    im.save(f, quality=q, method=6, exact=True, alpha_quality=60); print(f, os.path.getsize(f) // 1024, 'KB')
