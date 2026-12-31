# 样张（CPU）：python sheet.py <kids.pkl> <出.jpg> [lod]
import sys, pickle
import numpy as np
import preview_tools  # noqa
from view import draw
from PIL import Image
d = pickle.load(open(sys.argv[1], 'rb')); lod = int(sys.argv[3]) if len(sys.argv) > 3 else 0; T = d['tex']; n = len(T); rows = []
def sample(U): x, y = np.clip(U[:, 0] * n - .5, 0, n - 1.001), np.clip(U[:, 1] * n - .5, 0, n - 1.001); i, j = x.astype(int), y.astype(int); a, b = (x - i)[:, None], (y - j)[:, None]; return (T[j, i] * (1 - a) + T[j, i + 1] * a) * (1 - b) + (T[j + 1, i] * (1 - a) + T[j + 1, i + 1] * a) * b
for k, lods in d['kids'].items():
    m = lods[lod]; big = np.concatenate([m['C'], m['U']], 1); c = m['P'][(m['U'][:, 0] < .99) & (m['U'][:, 0] > .01)].mean(0); row = []
    for t, near in ((0, 0), (-.75, 0), (-.15, 1)):
        x = c[0] * np.cos(t) - c[2] * np.sin(t); box = ((x - .16, c[1] - .15, -1), (x + .16, c[1] + .17, 1)) if near else None
        row.append(draw(m['P'], m['F'], m['N'], big, t, 760, box, .12, lambda p, col, f: col[:, :3] * sample(col[:, 3:])))
    rows.append(np.concatenate(row, 1))
Image.fromarray(np.concatenate(rows)).save(sys.argv[2], quality=90)
