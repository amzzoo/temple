"""Touch up the Vaisravana texture without regenerating the model (#678).

1. Remove the letter-like gold marks on the crown front and on the back of the scarf.
2. Give the scarf a clear hem on the back, where it faded into the gilded armour.

Usage: python -I fix_vaisravana_texture.py <OBJ folder> <in.glb> <out.jpg> <out.glb>
The model faces +x, y is up, its right hand is at -z or +z depending on the side; only |z| is used.
"""
import json, struct, sys
from io import BytesIO
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

folder, glb_in, jpg_out, glb_out = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3]), Path(sys.argv[4])
v, vt, tris = [], [], []
for line in next(folder.rglob('*.obj')).read_text(encoding='utf-8').splitlines():
    p = line.split()
    if not p: continue
    if p[0] == 'v': v.append([float(x) for x in p[1:4]])
    elif p[0] == 'vt': vt.append([float(x) for x in p[1:3]])
    elif p[0] == 'f':
        c = [[int(i) if i else 0 for i in q.split('/')] for q in p[1:]]
        for k in range(1, len(c) - 1): tris.append([c[0], c[k], c[k + 1]])
v, vt = np.array(v), np.array(vt)
img = Image.open(next(folder.rglob('*basecolor.jpg'))).convert('RGB')
tex = np.asarray(img).astype(float); N = tex.shape[0]

# Position and face normal of every texel, with a small margin so seams are covered too
pos, nrm, hit = np.zeros((N, N, 3)), np.zeros((N, N, 3)), np.full((N, N), -1e9)
for t in tris:
    P = v[[c[0] - 1 for c in t]]; U = vt[[c[1] - 1 for c in t]] * N; U[:, 1] = N - U[:, 1]
    area = (U[1, 0] - U[0, 0]) * (U[2, 1] - U[0, 1]) - (U[2, 0] - U[0, 0]) * (U[1, 1] - U[0, 1])
    if abs(area) < 1e-9: continue
    lo, hi = np.floor(U.min(0)).astype(int) - 3, np.ceil(U.max(0)).astype(int) + 3
    x0, y0 = np.maximum(lo, 0); x1, y1 = np.minimum(hi, N - 1)
    gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5)
    w1 = ((gx - U[0, 0]) * (U[2, 1] - U[0, 1]) - (U[2, 0] - U[0, 0]) * (gy - U[0, 1])) / area
    w2 = ((U[1, 0] - U[0, 0]) * (gy - U[0, 1]) - (gx - U[0, 0]) * (U[1, 1] - U[0, 1])) / area
    w = np.stack([1 - w1 - w2, w1, w2], -1)
    longest = max(np.linalg.norm(U[i] - U[j]) for i, j in ((0, 1), (1, 2), (2, 0)))
    inside = w.min(-1) * abs(area) / longest                 # signed distance to the nearest edge, in texels
    s = (slice(y0, y1 + 1), slice(x0, x1 + 1))
    m = (inside > -2) & (np.minimum(inside, 0) > hit[s])
    n = np.cross(P[1] - P[0], P[2] - P[0]); n /= np.linalg.norm(n) + 1e-12
    pos[s][m] = (w @ P)[m]; nrm[s][m] = n; hit[s][m] = np.minimum(inside, 0)[m]
x, y, z = pos[..., 0], pos[..., 1], pos[..., 2]; known = hit > -1e8
out = tex.copy()
r, g, b = tex[..., 0], tex[..., 1], tex[..., 2]

# 1a. Crown front: repaint the mark with the crown's own red
panel = known & (nrm[..., 0] > .3) & (y > .936) & (y < .975) & (abs(z) < .0125)
red = panel & (r > 110) & (g < 75) & (b < 60)
out[panel] = np.median(tex[red], 0) + (tex[panel].mean(1, keepdims=True) * 0)
# 1b + 2. Back of the scarf: plain green down to a curved hem, then a gold and a red line
torso = known & (nrm[..., 0] < -.25) & (abs(z) < .118)
hem = .728 + .030 * np.clip(abs(z) / .118, 0, 1) ** 2
scarf = torso & (y >= hem) & (y < .815)
isgreen = scarf & (g > r * 1.15) & (g > b)
green = np.median(tex[isgreen], 0)
dirty = scarf & ~(tex.min(-1) > 150)                      # everything but the white cloth
soft = np.asarray(img.filter(ImageFilter.GaussianBlur(10))).astype(float)
out[dirty] = green + np.clip(soft[dirty].mean(1, keepdims=True) - green.mean(), -10, 10) * .3
# Armour below the hem: take the green tint out by matching the clean armour lower down
back = torso & (abs(z) < .095)
clean = tex[known & (nrm[..., 0] < -.25) & (abs(z) < .09) & (y > .38) & (y < .48)].mean(0)
for a in np.arange(.655, .77, .005):                    # .655 is just above the belt
    band = back & (y >= a) & (y < a + .005)
    strip = back & (y >= a) & (y < a + .005) & (y < hem) & (r > b * 1.15)   # gold only, not the blue sleeves
    if band.sum() > 20: out[strip] = tex[strip] * np.clip(clean / tex[band].mean(0), .8, 1.6)
d = hem - y
out[torso & (d > 0) & (d < .0065)] = (214, 168, 74)
out[torso & (d >= .0065) & (d < .010)] = (120, 34, 24)
print('texels: crown', int(panel.sum()), 'scarf', int(dirty.sum()), 'hem', int((torso & (d > 0) & (d < .010)).sum()))

new = Image.fromarray(np.clip(out, 0, 255).astype('uint8')); buf = BytesIO()
new.save(buf, 'JPEG', quality=92, subsampling=0); new_jpg = buf.getvalue(); jpg_out.write_bytes(new_jpg)

# Swap the picture inside the GLB; the geometry bytes stay as Tripo exported them
raw = glb_in.read_bytes(); n = struct.unpack_from('<I', raw, 12)[0]
j = json.loads(raw[20:20 + n]); body = raw[28 + n:]
bv = j['bufferViews'][j['images'][0]['bufferView']]; off, old = bv.get('byteOffset', 0), bv['byteLength']
refs = [q for q in j['bufferViews']] + [q['extensions']['EXT_meshopt_compression'] for q in j['bufferViews'] if 'EXT_meshopt_compression' in q.get('extensions', {})]
starts = sorted({q.get('byteOffset', 0) for q in refs if q.get('buffer', 0) == 0} | {j['buffers'][0]['byteLength']})
end = next(s for s in starts if s > off)                 # where the next block begins
block = new_jpg + b'\0' * (-len(new_jpg) % 16); shift = len(block) - (end - off)
for q in refs:
    if q.get('buffer', 0) == 0 and q.get('byteOffset', 0) > off: q['byteOffset'] += shift
bv['byteLength'] = len(new_jpg)
body = body[:off] + block + body[end:j['buffers'][0]['byteLength']]; body += b'\0' * (-len(body) % 4)
j['buffers'][0]['byteLength'] = len(body)
head = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode(); head += b' ' * (-len(head) % 4)
total = 28 + len(head) + len(body)
glb_out.write_bytes(struct.pack('<4sII', b'glTF', 2, total) + struct.pack('<I4s', len(head), b'JSON') + head + struct.pack('<I4s', len(body), b'BIN\0') + body)
print('jpg', old, '->', len(new_jpg), 'glb', len(raw), '->', total)
