# 静山寺 · 南亚面孔的头（#785）：唐式比丘那个头颈单独取出来，坐到印度式比丘（bhikkhu-body）的颈子上，写成 public/models/bhikkhu-south{,-near}.bin/.webp/-folds.webp
#   python head.py <blender.exe>        不用原来的模型：直接从 bhikkhu-tang、bhikkhu-body 的档里取；中间一档（手机用的）从细的减面，颜色、法线照最近的一点搬过去。换脸在 public/scene3d/bhikkhu-face.js（south）
import json, os, subprocess, sys, tempfile
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'bhikkhu')]
import bake, squeeze
from preview import rast
from rig import BONES, smooth
ROOT = os.path.join(HERE, '../../..'); OUT = os.path.join(ROOT, 'public/models'); UNIT = 1 / 16000
MOVE = np.array([.007, .004, .028])                                    # 唐式比丘的头 → 印度式比丘的头
SLOPE, LINE = .60, 1.488                                               # 接缝：y = LINE - SLOPE·z（脑后高、喉前低），和 bhikkhu-tang.js 的 NECK 一样
JS = """import fs from 'node:fs'; const [,,root,out]=process.argv, D=await import(root+'/public/scene3d/bhikkhu-data.js'), {BONES}=await import(root+'/public/scene3d/bhikkhu-motion.js'), rd=(n)=>{ const b=fs.readFileSync(new URL(root+'/public/models/bhikkhu-'+n+'.bin')); return b.buffer.slice(b.byteOffset,b.byteOffset+b.length); }, o={tang:[],body:[]}, L=(a)=>[...a];
for(const g of [...D.readWhole(rd('tang-near')).levels,...D.readWhole(rd('tang')).levels]) o.tang.push({P:L(g.position),U:L(g.uv),F:L(g.index),S:L(g.share)});
for(const g of [...D.readBody(rd('body-near'),BONES),...D.readBody(rd('body'),BONES)]) o.body.push({P:L(g.position),N:L(g.normal),F:L(g.index),B:L(g.bone),W:L(g.weight)}); fs.writeFileSync(out,JSON.stringify(o));"""
def load():
    d = tempfile.mkdtemp(); f, o = os.path.join(d, 'f.mjs'), os.path.join(d, 'o.json'); open(f, 'w', encoding='utf8').write(JS); subprocess.run(['node', f, 'file:///' + os.path.abspath(ROOT).replace('\\', '/'), o], check=True); return json.load(open(o, encoding='utf8'))
A = lambda a, w, t=float: np.array(a, t).reshape(-1, w)
over = lambda p: (p[:, 1] - LINE + SLOPE * p[:, 2]) / np.hypot(1, SLOPE)   # 在接缝上面多高（米）
j = load(); near = j['body'][0]; BP, BN, BF, BB, BW = A(near['P'], 3), A(near['N'], 3), A(near['F'], 3, int), A(near['B'], 4, int), A(near['W'], 4)
k = (BP[BF][:, :, 1].min(1) > 1.36) & (BP[BF][:, :, 1].max(1) < 1.60) & (abs(BP[BF][:, :, 0]).max(1) < .13); NF = BF[k]                                  # 颈子一带
b = np.array([(a + .33, c + .33, 6.34 - a - c) for a in range(6) for c in range(6 - a)]); b /= b.sum(1, keepdims=True); SP = np.einsum('fkc,bk->fbc', BP[NF], b).reshape(-1, 3); SN = bake.unit(np.einsum('fkc,bk->fbc', BN[NF], b).reshape(-1, 3))
axis = lambda y: np.interp(y, [1.40, 1.46, 1.52, 1.56], [-.034, -.026, -.016, -.010])                                                         # 颈子的中线在前后哪里
def polar(p): z = axis(p[:, 1]); return np.arctan2(p[:, 0], p[:, 2] - z), np.hypot(p[:, 0], p[:, 2] - z), z
sa, sr, _ = polar(SP); keep = (SN[:, 0] * np.sin(sa) + SN[:, 2] * np.cos(sa)) > .15; ring = cKDTree(np.c_[np.sin(sa[keep]) * .07, np.cos(sa[keep]) * .07, SP[keep, 1]]); RR = sr[keep]
def seat(p, off):                                                       # 靠近接缝的地方贴着原来的颈子，往上慢慢放开
    q = p + MOVE; d = over(q); a, r, z = polar(q); g, i = ring.query(np.c_[np.sin(a) * .07, np.cos(a) * .07, q[:, 1]], k=6); w = 1 / (g + 1e-4) ** 2; want = (RR[i] * w).sum(1) / w.sum(1) + off; t = 1 - smooth(.004, .032, d); s = 1 + (want / np.maximum(r, .01) - 1) * t
    return np.c_[q[:, 0] * s, q[:, 1], z + (q[:, 2] - z) * s], d
tb = cKDTree(BP); dense = cKDTree(SP)
def weights(p): _, i = tb.query(p, k=3); W = np.zeros((len(p), len(BONES))); [np.add.at(W, (np.arange(len(p)), BB[i[:, a], c]), BW[i[:, a], c]) for a in range(3) for c in range(4)]; return W / W.sum(1, keepdims=True)
def islands(F, U):                                                      # 贴图上连在一起的一块一块
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]]]); return connected_components(coo_matrix((np.ones(len(e)), e.T), (len(U),) * 2), False)[1]
def shelf(size, W):                                                     # 高的先放，一排一排
    at = np.zeros((len(size), 2), int); x = y = h = 0
    for i in np.lexsort((-size[:, 0], -size[:, 1])):
        w, t = size[i]
        if x + w > W: x, y, h = 0, y + h, 0
        at[i] = x, y; x += w; h = max(h, t)
    return at, y + h
def one(g, tex, scale, off, lod):
    P, U, F, S = A(g['P'], 3), A(g['U'], 2), A(g['F'], 3, int), A(g['S'], 2) / 255; H0, W0, _ = tex[0].shape; Q, d = seat(P, off); T = Q[F]
    k = (P[F][:, :, 1].min(1) > 1.40) & (abs(P[F][:, :, 0]).max(1) < .13) & (d[F].max(1) > -.018) & (S[F][:, :, 0].mean(1) > .5); F = F[k]; u, F = np.unique(F, return_inverse=True); F = F.reshape(-1, 3); P, U, Q, d = P[u], U[u] * [W0, H0], Q[u], d[u]; isl = islands(F, U); n = isl.max() + 1; pad = 3 if lod < 2 else 2
    lo = np.stack([np.full(n, 1e9)] * 2, 1); hi = -lo; np.minimum.at(lo, isl, U); np.maximum.at(hi, isl, U); lo = np.floor(lo) - pad; hi = np.ceil(hi) + pad; size = np.ceil((hi - lo) * scale).astype(int) + 1
    W = min((w for w in (128, 192, 256, 320, 384, 448, 512, 576, 640, 704, 768, 832, 896, 1024) if w >= size[:, 0].max()), key=lambda w: (max(w, shelf(size, w)[1]) , w)); at, H = shelf(size, W); V = (U - lo[isl]) * scale + at[isl]; print('档', lod, len(F), '面', len(u), '点', n, '块', W, H, flush=True)
    return dict(P=P, Q=Q, d=d, F=F, U=V, W=W, H=H, lo=lo, at=at, size=size, scale=scale, tex=tex)
def cloud(o):                                                             # 细的那一档：贴图上每一格在哪里、什么颜色、法线
    C, M = np.zeros((o['H'], o['W'], 3)), np.zeros((o['H'], o['W'], 3)); on, q = paint(o, C, M, 0, 0, o['P']); return cKDTree(q), C[on], M[on] * 2 - 1
def coarse(o, aim, size, off):
    P, i = np.unique(o['P'].round(6), axis=0, return_inverse=True); F = i.ravel()[o['F']]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; d = tempfile.mkdtemp(); a, b = os.path.join(d, 'i.npz'), os.path.join(d, 'o.npz'); keep = np.clip(smooth(1.47, 1.50, P[:, 1]) * (.25 + .75 * smooth(.02, .06, P[:, 2])) * smooth(.066, .050, abs(P[:, 0] + .007)), 0, 1)
    np.savez(a, names=['head'], head_V=P, head_F=F, head_keep=keep, head_aim=(aim,) * 3, head_big=1.); subprocess.run([sys.argv[1], '-b', '--factory-startup', '--python-exit-code', '1', '-P', os.path.join(HERE, 'lods.py'), '--', a, b], check=True, stdout=subprocess.DEVNULL)
    L = np.load(b); V, T, uv = L['V1'].astype(float), L['F1'].astype(int), L['uv1'].astype(float) * size; c = np.c_[T.ravel(), np.round(uv.reshape(-1, 2) * 4).astype(int)]; u, G = np.unique(c, axis=0, return_inverse=True); P = V[u[:, 0]]; Q, d = seat(P, off); print('减到', len(T), '面', len(u), '点', flush=True)
    return dict(P=P, Q=Q, d=d, F=G.reshape(-1, 3), U=u[:, 1:] / 4., W=size, H=size, cloud=cloud(o))
def paint(o, C, M, x0, y0, back=None):
    W, H = o['W'], o['H']; c = np.zeros((H, W, 3)); m = np.zeros((H, W, 3)); on = np.zeros((H, W), bool)
    for lo, at, size in zip(o.get('lo', ()), o.get('at', ()), o.get('size', ())):
        yy, xx = np.mgrid[:size[1], :size[0]]; sx, sy = (xx + .5) / o['scale'] + lo[0], (yy + .5) / o['scale'] + lo[1]; sl = (slice(at[1], at[1] + size[1]), slice(at[0], at[0] + size[0]))
        for t, a in zip(o['tex'], (c, m)): h, w, _ = t.shape; X, Y = np.clip(sx - .5, 0, w - 1.001), np.clip(sy - .5, 0, h - 1.001); i, j_ = X.astype(int), Y.astype(int); fx, fy = (X - i)[..., None], (Y - j_)[..., None]; a[sl] = (t[j_, i] * (1 - fx) + t[j_, i + 1] * fx) * (1 - fy) + (t[j_ + 1, i] * (1 - fx) + t[j_ + 1, i + 1] * fx) * fy
    p = np.c_[o['U'], np.zeros(len(o['U']))]; zb = np.full((H, W), -1e9); ob = -np.ones((H, W), int); bar = np.zeros((H, W, 3)); F = o['F']; f_ = F.copy(); r = p[F]; flip = np.cross(r[:, 1] - r[:, 0], r[:, 2] - r[:, 0])[:, 2] > 0; f_[flip] = f_[flip][:, ::-1]; rast(p, f_, zb, ob, bar)
    g = ob >= 0; b = bar[g][:, :, None]; q = (o['Q'][f_[ob[g]]] * b).sum(1)
    if 'cloud' in o: t, cc, nn = o['cloud']; e, i = t.query((o['P'][f_[ob[g]]] * b).sum(1), k=4); w = 1 / (e + 2e-4)[..., None]; c[g] = (cc[i] * w).sum(1) / w.sum(1); m[g] = bake.unit((nn[i] * w).sum(1)) * .5 + .5; c = bake.spread(c, g)
    d = over(q); e, i = dense.query(q, k=12); near_n = bake.unit((SN[i] / (e + 1e-3)[..., None] ** 2).sum(1)); s = smooth(.026, .004, d)[:, None]; n = m[g] * 2 - 1; m[g] = bake.unit(n * (1 - s) + near_n * s) * .5 + .5          # 接缝一带的法线照原来的颈子
    m[~g] = bake.spread(m, g)[~g]; C[y0:y0 + H, x0:x0 + W] = c; M[y0:y0 + H, x0:x0 + W] = m
    return g, (o['P'][f_[ob[g]]] * b).sum(1) if back is not None else None
def pack(o, size, x0, y0):
    V = np.round((o['U'] + [x0, y0]) / size * 4096).astype(int); G, order = squeeze.order(o['F'], len(V)); P, Q = o['P'][order], o['Q'][order]; bone, weight = squeeze.four(weights(Q)); r = lambda a: np.round(a / UNIT).astype(int)
    return {'v': len(V), 'f': len(G)}, squeeze.level(G, [(r(P), 'mid'), (V[order], 'mid'), (bone, 'same'), (weight, 'same'), (r(Q - P), 'mid')])
def write(name, list_):
    W, H = sum(o['W'] for o in list_), max(o['H'] for o in list_); H = (H + 3) // 4 * 4; C, M = np.full((H, W, 3), .5), np.full((H, W, 3), .5); heads, body, x = [], b'', 0
    for o in list_: paint(o, C, M, x, 0); h, d = pack(o, [W, H], x, 0); heads.append(h); body += d; x += o['W']
    squeeze.save(os.path.join(OUT, f'bhikkhu-south{name}.bin'), {'unit': UNIT, 'uv': 1 / 4096, 'levels': heads}, body)
    for n, a, q in (('', C, 90), ('-folds', M, 86)): f = os.path.join(OUT, f'bhikkhu-south{name}{n}.webp'); Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f, quality=q, method=6); print(os.path.basename(f), (W, H), os.path.getsize(f) // 1024, 'KB')
rd = lambda n: [np.asarray(Image.open(os.path.join(OUT, f'bhikkhu-tang{n}{k}.webp')).convert('RGB')) / 255. for k in ('', '-folds')]
if __name__ == '__main__':
    N, S = rd('-near'), rd(''); t = j['tang']; a = one(t[0], N, 1., .0012, 0)
    f = a['F']; q = a['P'][f].mean(1); skin = (abs(q[:, 0] + .007) > .02) & (abs(q[:, 0] + .007) < .055) & (q[:, 1] > 1.54) & (q[:, 1] < 1.58) & (q[:, 2] > .03); u = A(t[0]['U'], 2); m = N[0][np.clip(a['U'][f][skin].mean(1)[:, 1].astype(int), 0, 9999) * 0, 0] if False else None
    write('-near', [a]); write('', [coarse(a, 1190, 448, .0016), one(t[2], S, 1., .004, 2)])
    im = (np.asarray(Image.open(os.path.join(OUT, 'bhikkhu-south-near.webp')).convert('RGB')) / 255.) ** 2.2; c = a['U'][f][skin].mean(1).astype(int); print('脸颊的底色（线性）', np.median(im[c[:, 1], c[:, 0]], 0).round(3))
