# 静山寺 · 唐式比丘（#785）第三步：搬颜色、法线，写成 public/models/bhikkhu-tang{,-near}.bin/.webp。python pack.py <工作文件夹>
#   档的写法和别的比丘一样（bhikkhu/squeeze.py），解开的在 public/scene3d/bhikkhu-tang.js
import os, sys, pickle
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'bhikkhu')]
from PIL import Image
from scipy.spatial import cKDTree
import bake, robe, squeeze
from preview import rast
from rig import B, BONES, JOINT, smooth
from prep import rot_z
MIRROR = [B[n[:-1] + {'L': 'R', 'R': 'L'}[n[-1]]] if n[-1] in 'LR' else i for i, n in enumerate(BONES)]
work = sys.argv[1] if len(sys.argv) == 2 else sys.argv[2]; at = lambda n: os.path.join(work, n); OUT = os.path.join(HERE, '../../../public/models'); UNIT = 1 / 16000
SKIN = np.array([.86, .60, .47])                                       # 手背的底色，照脸颊取（sRGB），见 tone()
p = pickle.load(open(at('prep.pkl'), 'rb')); d, hands = p['d'], p['hands']; J = d['J']; L = np.load(at('lods.npz')); rd = lambda n: np.asarray(Image.open(at(f'src/near-{n}.jpg')).convert('RGB')).astype(float) / 255
src = bake.source(d, p['drop'], rd('basecolor'), rd('normal')); src['C'], kind, open_ = robe.mend(src, d['V'], d['F'][~p['drop']], rast)
out = open_ > np.where(src['P'][:, 1] < .95, .32, .14); outer = {k: v[out] for k, v in src.items() if k != 'tree'}; outer['tree'] = cKDTree(outer['P'])     # 粗档的面离原来的面远一点，只许找外面看得到的
P = src['P']; cheek = (kind == 0) & (P[:, 1] > 1.50) & (P[:, 1] < 1.62) & (P[:, 2] > .02) & (abs(P[:, 0]) > .025); SKIN = np.median(src['C'][cheek], 0); print('脸颊', SKIN.round(3))
under = (kind == 2) & (P[:, 1] < .34) & (open_ > .55); SKIRT = np.median(src['C'][under], 0); print('裙', SKIRT.round(3))
def noise(q): from preview import noise as f; return f(q)
def normals(V, F): n = np.zeros_like(V); f = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); [np.add.at(n, F[:, k], f) for k in range(3)]; return bake.unit(n)
def one(lod, size, box, C, M, on):                                       # 一档画进贴图的 box（x、y、宽、高），回传写档用的几何
    V, F, uv, tag = (L[f'{n}{lod}'].astype(float if n in ('V', 'uv') else int) for n in ('V', 'F', 'uv', 'tag')); x, y, w, h = box; hand = tag == 2; first = int(F[hand].min()); N = normals(V, F); hv = V[first:]; left = np.arange(len(hv)) < len(hv) // 2; X0 = np.where(left[:, None], hv - J[B['handL']], (hv - J[B['handR']]) * [-1, 1, 1]) @ rot_z(np.pi / 2) + JOINT[B['handL']]; Hw = cKDTree(hands['X']).query(X0)[1]; N[first:] = hands['N'][Hw] @ rot_z(np.pi / 2).T * np.where(left[:, None], 1, [-1, 1, 1]); hnail = hands['nail'][Hw]; HW = hands['W'][Hw].copy(); HW[~left] = HW[~left][:, MIRROR]; face, bar = bake.raster(uv, h, w); o = face >= 0; f = face[o]; b = bar[o][:, :, None]; Q = (V[F[f]] * b).sum(1); n = bake.unit((N[F[f]] * b).sum(1)); c = np.zeros((len(f), 3)); m = n.copy(); g = ~hand[f]
    c[g], m[g], near = bake.carry(outer if lod else src, Q[g], n[g], 8 if lod < 2 else 24, (.0018, .004, .012)[lod]); back = np.einsum('ij,ij->i', m, n) < (.2, .55, .7)[lod]; m[back] = n[back]
    if lod:                                                          # 粗档的裙脚：面太大，对不准一道道褶，抄来是碎斑。换成一个颜色、顺着圆的法线
        i = np.nonzero(g & (tag[f] == 0))[0]; q = Q[i]; e = smooth(.40, .34, q[:, 1]) * np.maximum(kind[near[tag[f][g] == 0]] != 1, q[:, 1] < .30); r = bake.unit(q * [1, 0, 1] + [0, .02, .02]); c[i] += (SKIRT * (.78 + .22 * smooth(.36, .26, q[:, 1]))[:, None] - c[i]) * (.85 * e)[:, None]; m[i] = bake.unit(m[i] + (.25 * n[i] + .75 * r - m[i]) * (.9 * e)[:, None])
    if lod == 2: i = np.nonzero(g & (tag[f] == 9) & (Q[:, 1] > 1.50))[0]; q = Q[i]; r = bake.unit((q - [0, 1.60, .02]) * [1, .75, 1]); hair = smooth(1.625, 1.65, q[:, 1] + .35 * np.maximum(0, .04 - q[:, 2]))[:, None]; tone = SKIN * (1 - hair) + SKIN * [.86, .90, .98] * hair; c[i] = .75 * tone + .25 * c[i]; m[i] = bake.unit(.8 * r + .2 * n[i])     # 最远一档的脸：眉眼对不准，留一点影子就好
    X = (X0[F[f][~g] - first] * b[~g]).sum(1); nail = (hnail[F[f][~g] - first] * b[~g][:, :, 0]).sum(1); palm = smooth(-.2, .5, -n[~g][:, 1]); v = noise(X * 60) * .5 + noise(X * 170) * .5 - .5; shade = (HA[Hw][F[f][~g] - first] * b[~g][:, :, 0]).sum(1); tip = smooth(.73, .80, abs(Q[~g][:, 0])); s = SKIN * (1 + .10 * v)[:, None]; s = s * (1 - .05 * palm[:, None] * [0, 1, 1]) * (1 + (.5 * tip + nail)[:, None] * np.array([.03, -.05, -.05])); c[~g] = s * (.14 + .86 * smooth(.16, .78, shade))[:, None] ** np.array([.8, 1.05, 1.15])
    A = np.zeros((h, w, 3)); D = np.zeros((h, w, 3)); A[o] = c; D[o] = m; A, D = bake.spread(A, o), bake.spread(D, o); sl = (slice(y, y + h), slice(x, x + w)); C[sl], M[sl] = A, D; on[sl] = True
    # 点：同一个位置、同一处贴图才合并
    corner = np.c_[F.ravel(), np.round(uv.reshape(-1, 2) * [w, h] * 4).astype(int)]; u, i, inv = np.unique(corner, axis=0, return_index=True, return_inverse=True); T = inv.reshape(-1, 3); flesh = np.zeros(len(face.ravel()), bool); i = np.nonzero(o.ravel())[0]; flesh[i[g]] = (kind[out] if lod else kind)[near] == 0; much = np.bincount(face[o], flesh[i], len(F)) / np.maximum(1, np.bincount(face[o], minlength=len(F))); ok = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]); T = T[ok]; vi = u[:, 0]; W = np.zeros((len(V), len(BONES))); near_v = cKDTree(d['V'][~bad]) if True else None
    dist, I = near_v.query(V[:first], k=4); a = 1 / (dist + 1e-4) ** 2; low = F[tag == 1]; is_low = np.zeros(len(V), bool); is_low[low] = True; SW = d['W'][~bad][I]; same = d['low'][~bad][I] == is_low[:first, None]; a = a * (same + 1e-9); W[:first] = (SW * a[:, :, None]).sum(1) / a.sum(1)[:, None]; W[first:] = HW
    share = np.zeros((len(V), 2)); share[first:, 0] = 1; t = src['tree']; _, I = t.query(V[:first], k=60); share[:first, 0] = (kind[I] == 0).mean(1); share[:first, 1] = (kind[I] == 1).mean(1)
    G, order = squeeze.order(T, len(u)); vi = vi[order]; much = {tuple(sorted(t)): m for t, m in zip(T.tolist(), much[ok])}; mid = V[vi[G]]; bare = np.array([much[tuple(sorted(order[t].tolist()))] for t in G]) > .85; bare &= ((mid[:, :, 1] - .70 * np.clip(.025 - mid[:, :, 2], 0, .10)) > 1.452).all(1); bare |= (mid[:, :, 1] > 1.492).all(1); bare &= (abs(mid[:, :, 0]) < .2).all(1); runs = np.diff(np.r_[0, np.nonzero(np.diff(np.r_[False, bare, False]))[0]]).tolist(); print('头颈', bare.sum(), '面')     # bare：换脸时要拿掉的头颈，跳过几面、拿掉几面……
    bone, weight = squeeze.four(W[vi]); q = np.round((u[order][:, 1:] / 4 + [x, y]) / size * 4096).astype(int); print('档', lod, len(G), '面', len(vi), '点', flush=True)
    return {'v': len(vi), 'f': len(G), 'bare': runs}, squeeze.level(G, [(np.round(V[vi] / UNIT).astype(int), 'mid'), (q, 'mid'), (bone, 'same'), (weight, 'same'), (np.round(share[vi] * 15).astype(int), 'same')])
bad = np.zeros(len(d['V']), bool); bad[np.unique(d['F'][p['drop']])] = True
H = hands['X']; F0 = hands['F']; HN = normals(H, F0); HN *= np.sign((HN * hands['N']).sum(1).mean()); HA = robe.sky(H, HN, H, F0, rast, 96, 500, .0012); print('手的遮蔽', np.percentile(HA, [2, 20, 50, 90]).round(2))     # 指缝里看不到天：压暗，不然太阳一照是亮斑
near_h = cKDTree(H).query_ball_point(H, .012); wide = bake.unit(np.array([hands['N'][i].mean(0) for i in near_h])); k = smooth(.25, .65, HA)[:, None]; hands['N'] = bake.unit(hands['N'] * k + wide * (1 - k))     # 指缝的壁正对着太阳：法线也换成整只手背的
bind = np.tile(np.eye(3, 4).ravel(), (len(BONES), 1))
for s, k in (('L', 1), ('R', -1)):
    for n in ('hand', 'fing', 'tip', 'thumb'): R = np.array([[0, -k, 0], [k, 0, 0], [0, 0, 1.]]); bind[B[n + s]] = np.c_[R, np.zeros(3)].ravel()
def write(name, lods, size, boxes, q):
    W, H = size; C, M, on = np.zeros((H, W, 3)), np.zeros((H, W, 3)), np.zeros((H, W), bool); C[:] = .25; M[:] = [0, 0, 1]; heads, body = [], b''
    for l, b in zip(lods, boxes): h, x = one(l, size, b, C, M, on); heads.append(h); body += x
    squeeze.save(os.path.join(OUT, f'bhikkhu-tang{name}.bin'), {'bones': BONES, 'unit': UNIT, 'uv': 1 / 4096, 'joints': J.round(5).tolist(), 'bind': bind.ravel().round(5).tolist(), 'skirt': [.42, .60], 'skin': (SKIN ** 2.2).round(3).tolist(), 'levels': heads}, body)
    for n, a, k in (('', C, q), ('-folds', M * .5 + .5, q - 8)): f = os.path.join(OUT, f'bhikkhu-tang{name}{n}.webp'); Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f, quality=k, method=6); print(os.path.basename(f), os.path.getsize(f) // 1024, 'KB', flush=True)
write('', (1, 2), (1024, 768), ((0, 0, 768, 768), (768, 0, 256, 256)), 80)
write('-near', (0,), (1536, 1536), ((0, 0, 1536, 1536),), 80)
