# 静山寺 · 手机用的小贴图（#718）：python pack_low.py <网站根目录>。没有压缩格式可用的机器也用它，四张合计不到 12 MB 显存。要 Pillow。
import sys, os
from PIL import Image
t = sys.argv[1] + '/public/textures/'
for n, size, q in (('traya-vista', (1536, 768), 80), ('traya-gate', (704, 704), 80), ('traya-vista-sky', (1024, 170), 78), ('traya-vista-clouds', (512, 256), 80)):
    im = Image.open(f'{t}{n}.webp').convert('RGBA'); a = im.getchannel('A').resize(size, Image.LANCZOS); im = im.convert('RGB').resize(size, Image.LANCZOS); im.putalpha(a)  # 颜色和透明度分开缩，透明的地方才不会变黑
    im.save(f'{t}{n}-half.webp', quality=q, alpha_quality=80, method=6, exact=True); print(n, size, os.path.getsize(f'{t}{n}-half.webp'))
