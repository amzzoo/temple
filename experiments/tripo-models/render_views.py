"""Render front / right side / back / left side of a textured OBJ without a browser or GPU.

Usage: python -I render_views.py <folder with one .obj and its texture> <out.png> [front-yaw-degrees]
Needs numpy and Pillow. Prints face, vertex and size figures.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image

folder, out = Path(sys.argv[1]), sys.argv[2]
yaw0 = float(sys.argv[3]) if len(sys.argv) > 3 else 0.0
obj = next(folder.rglob('*.obj'))
v, vt, tris = [], [], []
for line in obj.read_text(encoding='utf-8', errors='replace').splitlines():
    p = line.split()
    if not p: continue
    if p[0] == 'v': v.append([float(x) for x in p[1:4]])
    elif p[0] == 'vt': vt.append([float(x) for x in p[1:3]])
    elif p[0] == 'f':
        c = [[int(i) if i else 0 for i in q.split('/')] for q in p[1:]]
        for k in range(1, len(c) - 1): tris.append([c[0], c[k], c[k + 1]])
v, vt = np.array(v), np.array(vt)
vi = np.array([[c[0] - 1 for c in t] for t in tris]); ti = np.array([[c[1] - 1 for c in t] for t in tris])
images = [p for p in folder.rglob('*') if p.suffix.lower() in ('.jpg', '.jpeg', '.png', '.webp')]
base = [p for p in images if not any(k in p.name.lower() for k in ('normal', 'rough', 'metal'))]
tex = np.asarray(Image.open(max(base or images, key=lambda p: p.stat().st_size)).convert('RGB')).astype(float) / 255
print('faces', len(vi), 'vertices', len(v), 'min', v.min(0).round(3), 'max', v.max(0).round(3), 'texture', tex.shape[:2])

W, H = 620, 1000
v = v - (v.min(0) + v.max(0)) / 2
scale = min(0.92 * H / np.ptp(v[:, 1]), 0.92 * W / (2 * np.hypot(v[:, 0], v[:, 2]).max()))


def view(deg):
    a = np.radians(deg); c, s = np.cos(a), np.sin(a)
    r = v @ np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]]).T    # turn the model, camera looks along -z
    sx, sy, z = W / 2 + r[:, 0] * scale, H / 2 - r[:, 1] * scale, r[:, 2]
    img, zb = np.full((H, W, 3), 0.93), np.full((H, W), -1e9)
    for f, t in zip(vi, ti):
        x, y = sx[f], sy[f]
        area = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0])
        if abs(area) < 1e-9: continue
        x0, x1 = max(int(x.min()), 0), min(int(x.max()) + 1, W - 1); y0, y1 = max(int(y.min()), 0), min(int(y.max()) + 1, H - 1)
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5)
        w1 = ((gx - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (gy - y[0])) / area
        w2 = ((x[1] - x[0]) * (gy - y[0]) - (gx - x[0]) * (y[1] - y[0])) / area
        w0 = 1 - w1 - w2
        d = w0 * z[f[0]] + w1 * z[f[1]] + w2 * z[f[2]]
        m = (w0 >= -1e-6) & (w1 >= -1e-6) & (w2 >= -1e-6) & (d > zb[y0:y1 + 1, x0:x1 + 1])
        if not m.any(): continue
        uv = w0[m][:, None] * vt[t[0]] + w1[m][:, None] * vt[t[1]] + w2[m][:, None] * vt[t[2]]
        tx = np.clip((uv[:, 0] % 1) * tex.shape[1], 0, tex.shape[1] - 1).astype(int)
        ty = np.clip((1 - uv[:, 1] % 1) * tex.shape[0], 0, tex.shape[0] - 1).astype(int)
        n = np.cross(r[f[1]] - r[f[0]], r[f[2]] - r[f[0]]); n /= np.linalg.norm(n) + 1e-12
        n = n if n[2] >= 0 else -n
        shade = 0.72 + 0.33 * max(0, n @ np.array([.35, .6, .72]))
        img[y0:y1 + 1, x0:x1 + 1][m] = np.clip(tex[ty, tx] * shade, 0, 1)
        zb[y0:y1 + 1, x0:x1 + 1][m] = d[m]
    return img


sheet = np.concatenate([view(yaw0 + a) for a in (0, -90, 180, 90)], axis=1)
Image.fromarray((sheet * 255).astype('uint8')).save(out)
