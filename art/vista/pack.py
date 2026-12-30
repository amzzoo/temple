# 静山寺 · 远景贴图的后制（#718）：python pack.py <bake.py 的输出文件夹> <网站根目录> <名字> [宽x高，默认 4096x2048]
# 调色、留边、拼成一张图集，写出 public/textures/<名字>.webp（4096×2048）、<名字>-half.webp（手机）和 public/scene3d/<名字>-data.js（低面外形、每件在图集的位置）。
# 要 numpy、scipy、Pillow。
import sys, json, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
src, root, name = sys.argv[1:4]; W, H = map(int, sys.argv[4].split('x')) if len(sys.argv) > 4 else (4096, 2048); PAD = 8
info = json.load(open(f'{src}/bake.json')); cells = info['cells']
def srgb(c): return np.where(c < .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - .055)
def gilt(c):  # 金映着蓝天会发绿：黄绿的地方拉回暖金，提亮一点
    r, g, b = c[..., 0], c[..., 1], c[..., 2]; m = np.clip((np.minimum(r, g) - b * 1.25) / np.maximum(r, 1e-4) * 3, 0, 1) * np.clip((g / np.maximum(r, 1e-4) - .55) * 5, 0, 1) * (r > g * .92)
    return np.stack([r * (1 + .12 * m), g + (np.minimum(g, r * .66) - g) * m, b * (1 - .1 * m)], -1)
def grade(p):
    a = np.clip(p[..., 3:], 0, 1); c = p[..., :3] / np.maximum(a, 1e-3) * GAIN; c = gilt(c); lum = c @ np.array([.21, .72, .07]); lum = lum[..., None]
    c = np.maximum(lum + (c - lum) * 1.06, 0); k = c.max(-1, keepdims=True); c *= np.where(k > .62, (.62 + .38 * (1 - np.exp(-(k - .62) / .9))) / np.maximum(k, 1e-4), 1)  # 亮处慢慢收，不发白
    s = srgb(np.clip(c, 0, 1)); return np.clip(s + .1 * (s - .5) * (1 - np.abs(2 * s - 1)), 0, 1), a[..., 0]  # 一点反差
GAIN = .92
def bleed(c, a, n=24):  # 透明的地方填上最近的颜色，缩小以后边上才不会有黑线
    i = nd.distance_transform_edt(a < .5, return_distances=False, return_indices=True) if (a >= .5).any() else None
    return c if i is None else np.where(a[..., None] >= .5, c, c[i[0], i[1]])
def pockets(a, ppm):  # 有瓦顶的才做（树叶的空隙要留）。瓦垄和檐口之间的小空隙：斜着看会露出一条天空，补实。门洞、栏杆的大空隙不动
    solid = a > .5; lab, n = nd.label(nd.binary_fill_holes(solid) & ~solid)
    if not n: return a
    small = np.append(False, nd.sum(np.ones_like(a), lab, range(1, n + 1)) < .12 * ppm * ppm)[lab]; return np.where(nd.binary_dilation(small, iterations=2), 1, a)
items = []
for n in cells:
    p = np.load(f'{src}/{n}.npy').astype(np.float32); c, a = grade(p); items.append((n, bleed(c, a), pockets(a, cells[n]['ppm']) if any(p[0] == 'roof' for p in info['spec'].get(n, [])) else a))
items.sort(key=lambda t: (-t[1].shape[0], t[0])); sheet = np.zeros((H, W, 4), np.float32); sheet[..., :3] = .6; rect = {}
free = [(0, 0, W, H)]  # 剩下的空格子，每次放进最合身的一格
for n, c, a in items:
    h, w = a.shape; best = min((f for f in free if f[2] >= w + 2 * PAD and f[3] >= h + 2 * PAD), key=lambda f: (min(f[2] - w, f[3] - h), f[1]), default=None)
    if best is None: raise SystemExit('放不下：' + n)
    x, y, _, _ = best; q = np.dstack([c, a]); q = np.pad(q, ((PAD, PAD), (PAD, PAD), (0, 0)), mode='edge'); sheet[y:y + h + 2 * PAD, x:x + w + 2 * PAD] = q; rect[n] = [x + PAD, y + PAD, w, h]
    b = (x, y, w + 2 * PAD, h + 2 * PAD); nxt = []
    for f in free:
        if b[0] >= f[0] + f[2] or b[0] + b[2] <= f[0] or b[1] >= f[1] + f[3] or b[1] + b[3] <= f[1]: nxt.append(f); continue
        if b[0] > f[0]: nxt.append((f[0], f[1], b[0] - f[0], f[3]))
        if b[0] + b[2] < f[0] + f[2]: nxt.append((b[0] + b[2], f[1], f[0] + f[2] - b[0] - b[2], f[3]))
        if b[1] > f[1]: nxt.append((f[0], f[1], f[2], b[1] - f[1]))
        if b[1] + b[3] < f[1] + f[3]: nxt.append((f[0], b[1] + b[3], f[2], f[1] + f[3] - b[1] - b[3]))
    free = [f for i, f in enumerate(nxt) if not any(j != i and g[0] <= f[0] and g[1] <= f[1] and g[0] + g[2] >= f[0] + f[2] and g[1] + g[3] >= f[1] + f[3] and (g != f or j < i) for j, g in enumerate(nxt))]
im = Image.fromarray((sheet * 255 + .5).astype(np.uint8), 'RGBA'); t = f'{root}/public/textures'
im.save(f'{t}/{name}.webp', quality=80, alpha_quality=80, method=6, exact=True); im.resize((W // 2, H // 2), Image.LANCZOS).save(f'{t}/{name}-half.webp', quality=78, alpha_quality=80, method=6, exact=True)
r3 = lambda v: [r3(x) for x in v] if isinstance(v, list) else round(v, 3) if isinstance(v, float) else v
data = {n: dict(at=rect[n], hw=cells[n]['hw'], z0=cells[n]['z0'], z1=cells[n]['z1'], parts=r3(info['spec'].get(n, []))) for n in cells}
with open(f'{root}/public/scene3d/{name}-data.js', 'w', encoding='utf8', newline='\n') as f:
    f.write(f'// art/vista/pack.py 写出来的，不要手改。每种构件：at = 图集里的位置（像素）、hw/z0/z1 = 立面图的半宽、低、高（米）、parts = 低面外形\nexport const SIZE = [{W}, {H}];\nexport const KIT = {{\n' + ''.join(f'  {k}: {json.dumps(v, separators=(",", ":"))},\n' for k, v in data.items()) + '};\n')
print({f: os.path.getsize(f'{t}/{f}') for f in (f'{name}.webp', f'{name}-half.webp')}, 'used', sum(r[2] * r[3] for r in rect.values()) / W / H)
