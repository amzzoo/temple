# 静山寺 · 贫女难陀（祇园夜里「一盏灯」，docs/sutra/places/jeta.md）：MakeHuman 的 CC0 白模调成一个成年女子，摆成跪坐合掌，外面照跪着的身形垂下旧布，打补丁。
#   python -I art/figures/nanda/build.py <新的空文件夹>      # 下载白模数据（只下数据，逐档查 CC0），写 public/models/figure-nanda.bin
# 原点在两膝之间的地面，面朝 +Z。长相、衣样、补丁都是设计；经文只说「貧窮孤獨」。
import json, os, re, struct, sys
import numpy as np
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'art', 'figures', 'base'))
import fetch
from person import Base
fetch.WANT = re.compile(r'^makehuman/data/(3dobjs/base\.obj|rigs/default_weights\.mhw|targets/macrodetails/(universal-female-young-averagemuscle-(average|min)weight|(asian|caucasian)-female-young)\.target)$')
data = os.path.abspath(sys.argv[1])
if not os.path.exists(os.path.join(data, '3dobjs', 'base.obj')): fetch.main(data)
assert b'CC0 1.0 Universal' in open(os.path.join(data, 'LICENSE.md'), 'rb').read()
b = Base(data); V = b.V.copy()
for name, k in (('asian-female-young', .6), ('caucasian-female-young', .4), ('universal-female-young-averagemuscle-averageweight', .45), ('universal-female-young-averagemuscle-minweight', .55)):
    i, d = b.target('macrodetails/' + name); V[i] += d * k
V *= .1; V[:, 1] -= V[np.unique(b.F[b.G == 'body']), 1].min(); V *= 1.56 / V[np.unique(b.F[b.G == 'body']), 1].max()
n = len(V); J = lambda name: b.joint(V, name); W = b.weights()

def unit(v): return v / (np.linalg.norm(v) + 1e-12)
def rx(a): c, s = np.cos(a), np.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def between(a, c):                         # 把方向 a 转到 c 的最小转动
    a, c = unit(a), unit(c); v = np.cross(a, c); d = a @ c; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + d)
def frame(a, up): a = unit(a); u = unit(up - a * (up @ a)); return np.array([a, u, np.cross(a, u)]).T

# ---- 分段的份量 ----
seg = {k: np.zeros(n) for k in ['trunk', 'head'] + [p + s for p in ('thigh', 'shin', 'foot', 'uarm', 'farm', 'hand') for s in 'LR']}
for bone, w in W.items():
    m = re.match(r'(.*?)(?:\.(L|R))?$', bone); nm, s = m.group(1), m.group(2)
    part = 'thigh' if nm.startswith('upperleg') else 'shin' if nm.startswith('lowerleg') else 'foot' if nm.startswith(('foot', 'toe')) else 'uarm' if nm.startswith('upperarm') else 'farm' if nm.startswith('lowerarm') else 'hand' if nm.startswith(('wrist', 'finger', 'metacarpal')) else None
    if part and s: seg[part + s] += w
    elif nm in ('head', 'jaw', 'neck03') or nm.startswith(('eye', 'orbicularis', 'oris', 'levator', 'tongue', 'temporalis', 'risorius', 'special')): seg['head'] += w
    else: seg['trunk'] += w
total = sum(seg.values()); seg['trunk'] += np.where(total < 1e-6, 1, 0); total = sum(seg.values()); seg = {k: v / total for k, v in seg.items()}

# ---- 跪坐、合掌 ----
T = {}                                      # 段名 → (3×3, 平移)
def about(R, pivot, to): return (R, to - R @ pivot)
pelvis = (J('l-upper-leg') + J('r-upper-leg')) / 2
ankle_y = .055
thighs = {}
for s, side in (('L', 'l'), ('R', 'r')):
    hip, knee, ankle = J(side + '-upper-leg'), J(side + '-knee'), J(side + '-ankle'); m = 1 if s == 'L' else -1
    L1, L2 = np.linalg.norm(knee - hip), np.linalg.norm(ankle - knee)
    nk = np.array([m * .085, .065, .0]); nh = nk + np.array([-m * .005, .13, -np.sqrt(L1 ** 2 - .13 ** 2)])  # 膝在原点附近，胯坐回脚跟上
    na = np.array([m * .075, ankle_y, -np.sqrt(L2 ** 2 - .01)])
    thighs[s] = nh
    T['thigh' + s] = about(between(knee - hip, nk - nh), hip, nh); T['shin' + s] = about(between(ankle - knee, na - nk), knee, nk)
    T['foot' + s] = about(rx(1.45), ankle, na)
newpel = (thighs['L'] + thighs['R']) / 2
lean = rx(.10); T['trunk'] = about(lean, pelvis, newpel)
def trunk(p): return lean @ (p - pelvis) + newpel
neck = J('neck'); T['head'] = about(lean @ rx(.20), neck, trunk(neck))
for s, side in (('L', 'l'), ('R', 'r')):
    m = 1 if s == 'L' else -1; sh, el, wr = J(side + '-shoulder'), J(side + '-elbow'), J(side + '-hand'); tip = J(side + '-finger-3-4'); thumb = J(side + '-finger-1-4'); little = J(side + '-finger-5-2')
    L1, L2 = np.linalg.norm(el - sh), np.linalg.norm(wr - el); S = trunk(sh)
    goal = np.array([m * .022, S[1] - .17, S[2] + .24])
    d = goal - S; D = min(np.linalg.norm(d), (L1 + L2) * .99); d = unit(d); x = (L1 ** 2 - L2 ** 2 + D * D) / (2 * D); h = np.sqrt(max(L1 ** 2 - x * x, 0)); pole = np.array([m * .7, -.7, -.1]); pole = unit(pole - d * (pole @ d))
    E = S + d * x + pole * h; G = S + d * D
    T['uarm' + s] = about(between(el - sh, E - S), sh, S); T['farm' + s] = about(between(wr - el, G - E), el, E)
    fingers = tip - wr; palm = np.cross(fingers, thumb - little) * m  # 掌心朝哪边
    if palm[1] > 0: palm = -palm
    Rh = frame(np.array([0, .90, .42]), np.array([-m, 0, 0.])) @ frame(fingers, palm).T; T['hand' + s] = about(Rh, wr, G)
P = np.zeros_like(V)
for k, w in seg.items():
    R, t = T[k]; P += w[:, None] * (V @ R.T + t)
low = P[np.unique(b.F[b.G == 'body']), 1].min(); P[:, 1] += .004 - max(low, -.03); P[:, 1] = np.maximum(P[:, 1], .004)

# ---- 露出来的：头脸、颈、手、前臂下半 ----
def tris(F): return np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
body = b.F[b.G == 'body']
farm_t = np.zeros(n)
for s, side in (('L', 'l'), ('R', 'r')):
    el, wr = J(side + '-elbow'), J(side + '-hand'); t = ((V - el) @ (wr - el)) / ((wr - el) @ (wr - el)); farm_t = np.maximum(farm_t, np.where(seg['farm' + s] > .4, t, 0))
skin = (seg['head'] > .35) | (seg['handL'] + seg['handR'] > .25) | (farm_t > .62)
SF = body[skin[body].all(1)]
eyes = b.F[(b.G == 'helper-l-eye') | (b.G == 'helper-r-eye')]

def vnormals(P, F):
    N = np.zeros_like(P); f = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    for k in range(3): np.add.at(N, F[:, k], f)
    return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)
def lin(h): c = np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)]) / 255; return ((c + .055) / 1.055) ** 2.4
rng = np.random.default_rng(7)
def noise3(p, f): q = np.floor(p * f).astype(np.int64); h = (q[:, 0] * 73856093 ^ q[:, 1] * 19349663 ^ q[:, 2] * 83492791) & 1023; return h / 1023 - .5

parts = []                                   # (位置, 法线, 颜色, 三角形)
def add(p, f, col, nrm=None):
    used, inv = np.unique(f, return_inverse=True); f2 = inv.reshape(f.shape); p2 = p[used]; c2 = col[used] if col.ndim == 2 else np.tile(col, (len(used), 1))
    parts.append((p2, vnormals(p2, f2) if nrm is None else nrm, c2, f2))
# 肤色、眉、唇
col = np.tile(lin('a26a46'), (n, 1)) * (1 + .10 * noise3(V, 90)[:, None])
mouth = J('mouth'); d = np.linalg.norm((V - mouth - [0, 0, .012]) * [1, 2.6, 1], axis=1); col = np.where((d < .024)[:, None] & (seg['head'] > .5)[:, None], lin('7a4038'), col)
for side in 'lr':
    e = J(side + '-eye'); brow = (np.abs(V[:, 0] - e[0]) < .024) & (np.abs(V[:, 1] - (e[1] + .021)) < .0028) & (V[:, 2] > e[2]); col[brow] = col[brow] * .72 + lin('1c120d') * .28
hair = (seg['head'] > .6) & ((V[:, 1] > J('l-eye')[1] + .068) | ((V[:, 2] < J('l-eye')[2] - .055) & (V[:, 1] > J('mouth')[1])))
col[hair] = lin('17110e')
add(P, tris(SF), col)
ec = np.tile(lin('2a1a12'), (n, 1)); add(P, tris(eyes), ec)

# ---- 衣：照跪着的身子一圈一圈往下垂 ----
COLS = 56; ang = np.arange(COLS) / COLS * 2 * np.pi; dirs = np.stack([np.sin(ang), np.cos(ang)], 1)
bw = np.unique(body); cover = np.zeros(n, bool); cover[bw] = True
cover &= (seg['head'] < .2) & (seg['handL'] + seg['handR'] < .2) & (farm_t < .15) & (seg['farmL'] + seg['farmR'] < .3) & (seg['uarmL'] + seg['uarmR'] < .55)
pts = P[cover]; neck_y = trunk(neck)[1]
def ring(y0, y1, centre):
    q = pts[(pts[:, 1] >= y0) & (pts[:, 1] < y1)][:, [0, 2]] - centre
    if not len(q): return np.zeros(COLS)
    return np.maximum((q @ dirs.T).max(0), 0)  # 支撑函数：像布绷在外面
levels = np.linspace(neck_y + .015, .012, 46); rows = []; cen = None; prev = None
for i, y in enumerate(levels):
    q = pts[np.abs(pts[:, 1] - y) < .03]
    c = (q[:, [0, 2]].max(0) + q[:, [0, 2]].min(0)) / 2 if len(q) else cen
    cen = c if cen is None else cen * .7 + c * .3
    r = ring(y - .025, y + .025, cen) + .016
    world = cen + dirs * r[:, None]
    if prev is not None:                    # 布往下垂：下面一圈不比上面收得快
        pr = ((prev - cen) * dirs).sum(1); r = np.maximum(r, pr * .985); 
    r = (r + np.roll(r, 1) + np.roll(r, -1)) / 3 if i else r
    k = i / (len(levels) - 1)
    fold = (np.sin(ang * 13 + 2.5 * np.sin(y * 7)) * .006 + np.sin(ang * 7 + y * 19) * .004) * min(1, k * 1.6)
    hem = .035 * max(0, (k - .82) / .18)    # 下摆在地上摊开一点
    world = cen + dirs * (r + fold + hem)[:, None]; prev = cen + dirs * r[:, None]
    rows.append(np.stack([world[:, 0], np.full(COLS, y), world[:, 1]], 1))
rows.insert(0, np.stack([trunk(neck)[0] + dirs[:, 0] * .05, np.full(COLS, neck_y + .045), trunk(neck)[2] + dirs[:, 1] * .05], 1))
def loft(rows, closed=True, keep=None):
    R, C = len(rows), len(rows[0]); p = np.concatenate(rows); f = []
    for i in range(R - 1):
        for j in range(C if closed else C - 1):
            a, b_, c, d = i * C + j, i * C + (j + 1) % C, (i + 1) * C + (j + 1) % C, (i + 1) * C + j
            f += [[a, d, c], [a, c, b_]]
    return p, np.array(f)
def cloth(p, base, patches):                 # patches：(角度中心, 高度, 半宽角, 半高, 颜色)
    a = np.arctan2(p[:, 0], p[:, 2]); col = np.tile(lin(base), (len(p), 1)) * (1 + .22 * noise3(p, 45)[:, None] + .18 * noise3(p, 8)[:, None])
    col *= (.78 + .22 * np.clip(p[:, 1] / .5, 0, 1))[:, None]  # 下摆沾了土
    for ac, y, wa, hy, c in patches:
        du = np.abs(np.angle(np.exp(1j * (a - ac)))) / wa; dv = np.abs(p[:, 1] - y) / hy; m = np.maximum(du, dv)
        col[m < 1] = lin(c) * (1 + .12 * noise3(p[m < 1], 60)[:, None]); col[(m >= 1) & (m < 1.3)] *= .55  # 针脚
    return col
p, f = loft(rows); add(p, f, cloth(p, '8a7a62', [(.9, .26, .26, .055, '6d5137'), (-1.9, .42, .30, .06, '5c5a4e'), (2.7, .20, .34, .07, '93683f'), (-.55, .13, .22, .045, '57473a'), (3.5, .60, .2, .05, '6d5137')]))
# 袖：肩到腕上
for s, side in (('L', 'l'), ('R', 'r')):
    pt = lambda name, k: T[k][0] @ J(side + '-' + name) + T[k][1]
    S, E, G = pt('shoulder', 'uarm' + s), pt('elbow', 'farm' + s), pt('hand', 'farm' + s); path = [(S, .066), ((S + E) / 2, .060), (E, .056), (E + (G - E) * .35, .048), (E + (G - E) * .70, .034)]
    rs = []
    for i, (c, r) in enumerate(path):
        t = unit(path[min(i + 1, len(path) - 1)][0] - path[max(i - 1, 0)][0]); u = unit(np.cross(t, [0, 1, .1])); v = np.cross(t, u); th = np.arange(16) / 16 * 2 * np.pi
        rs.append(c + (np.outer(np.cos(th), u) + np.outer(np.sin(th), v)) * r + np.outer(np.cos(th) < -.3, [0, -.012 * (i > 0), 0]))
    p, f = loft(rs); add(p, f, cloth(p, '8a7a62', []))
# 头巾：从头顶盖到肩背，脸露着
hp = P[(seg['head'] > .6) & cover.__invert__()]; hp = P[np.intersect1d(np.where(seg['head'] > .6)[0], bw)]
top = hp[:, 1].max(); ey = (T['head'][0] @ J('l-eye') + T['head'][1])[1]; hc = (hp[hp[:, 1] > ey].max(0) + hp[hp[:, 1] > ey].min(0)) / 2
M = 36; rs = []
ys = [top + .014, top + .004, top - .016, top - .04, ey + .045, ey + .015, ey - .025, ey - .065, neck_y + .02, neck_y - .045, neck_y - .11]
for i, y in enumerate(ys):
    k = max(0, i - 3) / (len(ys) - 4)
    open_ = [0, 0, 0, .45, .88, 1.05, 1.12, 1.05, .95, 1.25, 1.75][i]   # 前面开多大（弧度，半边）
    th = np.linspace(open_, 2 * np.pi - open_, M); d = np.stack([np.sin(th), np.cos(th)], 1)
    q = hp[(hp[:, 1] > y - .02) & (hp[:, 1] < y + .02)]
    if y < ey - .05: q = np.concatenate([q, pts[(np.abs(pts[:, 1] - y) < .025)]])
    if len(q) < 3: q = hp[hp[:, 1] > top - .03]
    r = np.maximum(((q[:, [0, 2]] - hc[[0, 2]]) @ d.T).max(0), .01) + .014 + .008 * k + .006 * np.sin(th * 9) * k
    if i == 0: r *= .35
    rs.append(np.stack([hc[0] + d[:, 0] * r, np.full(M, y), hc[2] + d[:, 1] * r], 1))
rs.insert(0, np.tile([hc[0], top + .018, hc[2]], (M, 1)))
p, f = loft(rs, closed=False); add(p, f, cloth(p, '6f5a48', [(2.6, ey - .02, .5, .035, '877254')]))

# ---- 写盘：头 JSON + 位置 int16（0.1 mm）+ 法线 int8×4 + 颜色 uint8×4（线性开方）+ uint16 三角形 ----
off = 0; F = []
for p, nr, c, f in parts: F.append(f + off); off += len(p)
p = np.concatenate([x[0] for x in parts]); nr = np.concatenate([x[1] for x in parts]); c = np.concatenate([x[2] for x in parts]); F = np.concatenate(F)
assert off < 65536 and np.abs(p).max() < 3.2
head = json.dumps({'verts': off, 'tris': len(F)}).encode(); head += b' ' * (-(4 + len(head)) % 4)
q = np.round(p * 10000).astype('<i2').tobytes(); q += b'\0' * (-len(q) % 4)
four = lambda a, t: np.concatenate([a, np.zeros((off, 1))], 1).astype(t).tobytes()
out = struct.pack('<I', len(head)) + head + q + four(np.round(nr * 127), 'i1') + four(np.round(np.sqrt(np.clip(c, 0, 1)) * 255), 'u1') + F.astype('<u2').tobytes()
open(os.path.join(ROOT, 'public', 'models', 'figure-nanda.bin'), 'wb').write(out)
print('verts', off, 'tris', len(F), 'bytes', len(out), 'box', p.min(0).round(3), p.max(0).round(3), 'face', (T['head'][0] @ J('l-eye') + T['head'][1]).round(3))
