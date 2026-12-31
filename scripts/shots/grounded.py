# 落地检查的量法（#787）：python scripts/shots/grounded.py <前缀>。读 grounded.mjs 的图和 <前缀>-log.json。
# 亮度是线性的（sRGB 解码）；foot：墙脚往外 .15/.4/.8/1.5/3 米的地面亮度除以 3 米处的；暗=脚边 .15 米比 3 米处暗多少
import json, sys
import numpy as np
from PIL import Image
pre = sys.argv[1]; log = json.load(open(pre + '-log.json', encoding='utf8'))
def lum(im):
    a = np.asarray(im.convert('RGB'), float) / 255; a = np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4); return a @ [.2126, .7152, .0722]
base = {}
for k, v in log.items():
    L = lum(Image.open(f'{pre}-{k}.png')); h, w = L.shape; q = np.percentile(L, [1, 5, 50, 95]); G = L[h * 11 // 20:]
    B = G[:G.shape[0] // 24 * 24, :w // 24 * 24].reshape(-1, 24, w // 24, 24).transpose(0, 2, 1, 3).reshape(-1, 576); rough = np.median(B.std(1) / (B.mean(1) + 1e-4))
    line = f'{k:34s} {v["ms"]:5.2f}ms p1 {q[0]:.3f} p5 {q[1]:.3f} p50 {q[2]:.3f} p95 {q[3]:.3f} 对比 {q[3] / max(q[1], .002):5.1f} 地面细节 {rough:.3f}'
    if v['foot']:
        x, y, z, nx, nz, far = v['foot']; P = np.array(v['vp'][:16]).reshape(4, 4).T @ np.array(v['vp'][16:]).reshape(4, 4).T; got = []
        for d in (.15, .4, .8, 1.5, 3):
            s = []
            for t in np.linspace(-far / 2, far / 2, 41):
                c = P @ [x + nx * d - nz * t, y + .01, z + nz * d + nx * t, 1]
                if c[3] > 0:
                    i, j = int((c[0] / c[3] * .5 + .5) * w), int((.5 - c[1] / c[3] * .5) * h)
                    if 1 < i < w - 2 and 1 < j < h - 2: s.append(L[j - 1:j + 2, i - 1:i + 2].mean())
            got.append(np.median(s) if s else np.nan)
        line += ' 脚边 ' + '/'.join(f'{g / got[-1]:.2f}' for g in got)
    key = k.rsplit('-', 1)[0]
    if k.endswith('-base'): base[key] = L
    elif key in base: line += f' 比原来暗 15% 以上的地面 {100 * np.mean(G < .85 * base[key][h * 11 // 20:]):.0f}%'
    print(line)
