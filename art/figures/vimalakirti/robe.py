# 静山寺 · 维摩诘的衣（设计）：交领大袖的素白长衣，照他坐着的身体在 Blender 里垂出来。整件是一张面，没有破口；身体在里头不会顶出来
#   blender -b -t 2 --factory-startup -P art/figures/vimalakirti/robe.py -- <工作文件夹>        先跑 pose.mjs；写 robe.npz，再由 head.py --pack 打包
# 座标：脚下原点、面朝 +z、y 朝上（Blender 里换成 z 朝上）
import bpy, sys, os, json
import numpy as np, openvdb
from mathutils import Vector
from mathutils.bvhtree import BVHTree
W = sys.argv[sys.argv.index('--') + 1]; D = json.load(open(os.path.join(W, 'sage-pose.json'), encoding='utf8')); J = {k: np.array(v) for k, v in D['bones'].items()}; H = float(os.environ.get('CELL', .0085))
up = lambda P: np.c_[P[:, 0], -P[:, 2], P[:, 1]]; back = lambda P: np.c_[P[:, 0], P[:, 2], -P[:, 1]]; ss = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
lo, hi = np.array([-.62, .14, -.68]), np.array([.62, 1.24, .42]); shape = np.ceil((hi - lo) / H).astype(int); X = np.stack(np.meshgrid(*[lo[i] + H * np.arange(shape[i]) for i in range(3)], indexing='ij'), -1).astype(np.float32)
def cap(a, b, ra, rb, flat=(1, 1, 1)):              # 两端粗细不同的一段；flat：往哪边压扁
    s = np.array(flat, np.float32); a, b = np.array(a) / s, np.array(b) / s; q = X / s - a; u = b - a; t = np.clip((q @ u) / (u @ u + 1e-9), 0, 1); return (np.linalg.norm(q - t[..., None] * u, axis=-1) - (ra + (rb - ra) * t)) * min(flat)
def join(parts, k): 
    f = parts[0]
    for g in parts[1:]: h = np.clip(.5 + .5 * (f - g) / k, 0, 1); f = f * (1 - h) + g * h - k * h * (1 - h)
    return f
mix = lambda a, b, t: np.array(a) * (1 - t) + np.array(b) * t; z = .82
trunk = join([cap((0, .62, -.385), (0, .76, -.38), .185, .158, (1, 1, z)), cap((0, .76, -.38), (0, .97, -.335), .158, .178, (1, 1, .84)), cap((-.125, 1.055, -.305), (.125, 1.06, -.305), .083, .083), cap((0, 1.05, -.30), (0, 1.15, -.27), .10, .072)], .05)
legs = []
for m, s in ((1, 'L'), (-1, 'R')):
    h, k, f = J['thigh' + s], J['shin' + s], J['foot' + s]; legs += [cap(h, k + [m * .012, .004, .01], .125, .108), cap(k + [m * .012, .004, .01], f + [m * .03, -.06, .035], .108, .135), cap(h + [0, -.02, .02], h + [m * .19, -.045, .08], .07, .035), cap(mix(h, k, .5), mix(h, k, .55) + [m * .13, -.075, 0], .09, .04)]
for t in np.linspace(.15, 1, 6): legs.append(cap(mix(J['thighL'], J['shinL'], t) + [0, .03, 0], mix(J['thighR'], J['shinR'], t) + [0, .03, 0], .062, .062))
for t in np.linspace(.12, 1.25, 7): legs.append(cap(mix(J['shinL'], J['footL'], t) + [0, 0, .045 - .02 * t], mix(J['shinR'], J['footR'], t) + [0, 0, .045 - .02 * t], .055, .055))
def sleeve(s, m, drop, end, r1):
    A, E, Wr = J['arm' + s], J['fore' + s], mix(J['wrist' + s], J['hand' + s], end); o = [cap(A, E, .082, .076), cap(E, Wr, .076, r1)]
    for t in np.linspace(0, 1, 8): p = mix(mix(A, E, .6), E, min(1, t * 2.5)) if t < .4 else mix(E, Wr, (t - .4) / .6); o.append(cap(p, p + np.array(drop) * (.30 + .70 * t), .052, .034 + .010 * t))
    return join(o, .03)
SR, SL, LOW = sleeve('R', -1, (-.075, -.20, -.01), .15, .062), sleeve('L', 1, (.17, -.075, -.03), .02, .052), join([trunk, join(legs, .035)], .05); 
fold = lambda u, y: np.sin(u / .082 * 6.2832 + 2.2 * np.sin(u * 11.) + .8 * np.sin(y * 6. + u * 8.)) + .40 * np.sin(u / .047 * 6.2832 + 2.3 * np.sin(u * 13. + 1.) - .6 * np.sin(y * 9.)); FY = X[..., 1]   # 膝下的竖褶：上头贴着膝，越往下越深
LOW = LOW - (.002 + .013 * ss(.62, .26, FY)) * ss(.655, .54, FY) * fold(X[..., 0] + .35 * (X[..., 2] - .05), FY) - .004 * ss(.60, .68, FY) * ss(.80, .72, FY) * ss(-.33, -.18, X[..., 2]) * np.sin((X[..., 0] * .8 + .55 * X[..., 2] * np.sign(X[..., 0])) / .047 * 6.2832 + 1.4 * np.sin(X[..., 2] * 17.))
F = np.minimum(join([trunk, SR, SL], .022), LOW)  # 袖和膝不连
bed = np.array(D['bed']); e = bed[1] - bed[0]; n = np.array([-e[2], 0, e[0]]); n /= np.linalg.norm(n); n = -n if (bed[3] - bed[0]) @ n < 0 else n; F = np.maximum(F, np.minimum(.516 - X[..., 1], (X - bed[0]) @ n))   # 坐在床上：床里面没有衣
def surface(F, iso=0.): g = openvdb.FloatGrid(background=.1); g.copyFromArray(np.clip(F, -.1, .1).astype(np.float32)); V, T, Q = g.convertToPolygons(isovalue=iso, adaptivity=0.); return np.array(V, float) * H + lo, Q
def pick(G, V): u = (V - lo) / H; i = np.clip(np.floor(u).astype(int), 0, shape - 2); t = u - i; return sum(G[i[:, 0] + a, i[:, 1] + b, i[:, 2] + c] * np.abs(1 - a - t[:, 0]) * np.abs(1 - b - t[:, 1]) * np.abs(1 - c - t[:, 2]) for a in (0, 1) for b in (0, 1) for c in (0, 1))
V, Q = surface(F)
# 裁口：每一处是一个函数，大于零的剪掉；剪完把边上的点推到零的线上，边就是平滑的
ax = J['head'] - J['neck']; ax /= np.linalg.norm(ax); SM = lambda a, b, k=.03: (a + b + np.sqrt((a - b) ** 2 + k * k)) / 2
def g_neck(V): rel = V - (J['neck'] + [0, 0, 0]); h = rel @ ax; r = np.linalg.norm(rel - h[:, None] * ax, axis=1); behind = np.minimum(h - .022, .125 - r); vee = np.minimum((V[:, 1] - 1.005 - 1.45 * np.abs(V[:, 0])) * .55, V[:, 2] + .285); return SM(behind, vee, .02) - .004
def g_cuff(s, end):
    u = J['hand' + s] - J['fore' + s]; u = u / np.linalg.norm(u); p = mix(J['wrist' + s], J['hand' + s], end); G = SR if s == 'R' else SL; O = np.minimum(LOW, SL if s == 'R' else SR)
    return lambda V: np.where((pick(G, V) < pick(O, V)) & (np.linalg.norm(V - p, axis=1) < .36), (V - p) @ u - .022, -1.)
cuts = [g_neck, g_cuff('R', .15), g_cuff('L', .02), lambda V: .20 - V[:, 1]]; hidden = pick(F, V) > .02
gone = np.zeros(len(V), bool)
for g in cuts: gone |= g(V) > 0
Q = Q[~(gone[Q].all(1) | ((gone[Q].sum(1) > 2)))]
def rim(Q): e = np.concatenate([Q[:, [i, (i + 1) % 4]] for i in range(4)]); _, i, c = np.unique(np.sort(e, 1), axis=0, return_index=True, return_counts=True); return e[i[c == 1]]
edge = np.unique(rim(Q)); which = np.argmax(np.stack([g(V[edge]) for g in cuts]), 0)
for j, g in enumerate(cuts):
    k = edge[which == j]
    for _ in range(6):
        P0 = V[k]; v = g(P0); d = np.stack([(g(P0 + np.eye(3)[c] * .002) - g(P0 - np.eye(3)[c] * .002)) / .004 for c in range(3)], 1); d = np.where(np.abs(d) > 5, 0, d); V[k] = P0 - np.clip(v / ((d * d).sum(1) + 1e-6), -.012, .012)[:, None] * d * .7
use = np.unique(Q); new = -np.ones(len(V), int); new[use] = np.arange(len(use)); V, Q = V[use], new[Q]; print('起始', len(V), len(Q), flush=True)
def smoothed(P, n=8):                                # 边上的点只跟边上的点取平均，边不毛
    e = rim(Q); o = P.copy(); c = np.bincount(e.ravel(), minlength=len(P)); k = c > 0
    for _ in range(n): a = np.zeros_like(P); np.add.at(a, e[:, 0], o[e[:, 1]]); np.add.at(a, e[:, 1], o[e[:, 0]]); o[k] = o[k] * .5 + a[k] / c[k, None] * .5
    return o
V = smoothed(V, 4)
def obj(name, V, F): m = bpy.data.meshes.new(name); m.from_pydata(up(V).tolist(), [], F.tolist()); o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o); return o
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
B, BF = np.array(D['P']), np.array(D['F']).reshape(-1, 3); BW = np.array(D['W']); bones = [trunk + .024]; 
for m, t in ((1, 'L'), (-1, 'R')): h, k, f = J['thigh' + t], J['shin' + t], J['foot' + t]; bones += [cap(h, k, .098, .076), cap(k, f, .072, .060), cap(J['arm' + t], J['fore' + t], .052, .044), cap(J['fore' + t], J['hand' + t], .042, .034)]
CV, CQ = surface(np.minimum.reduce(bones)); body = obj('body', CV, CQ); bx = np.concatenate([bed, bed - [0, .3, 0]]); obj_bed = obj('bed', bx, np.array([[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]))
for o, th in ((body, .008), (obj_bed, .004)): c = o.modifiers.new('c', 'COLLISION'); o.collision.thickness_outer = th; o.collision.thickness_inner = .03; o.collision.cloth_friction = 18
robe = obj('robe', V, Q); waist = np.exp(-((V[:, 1] - .755 - .10 * (V[:, 2] + .38)) / .018) ** 2) * (np.hypot(V[:, 0], V[:, 2] + .38) < .22); neck = ss(-.045, -.012, g_neck(V)); skirt = ss(.012, -.004, pick(LOW, V) - np.minimum(np.minimum(pick(SR, V), pick(SL, V)), pick(trunk, V) + .004)) * ss(.80, .74, V[:, 1]); pin = np.maximum(np.maximum(waist, neck), skirt); vg = robe.vertex_groups.new(name='pin')
for i in np.nonzero(pin > .02)[0]: vg.add([int(i)], float(pin[i]), 'REPLACE')
c = robe.modifiers.new('cloth', 'CLOTH'); s = c.settings; s.quality = 7; s.mass = .25; s.tension_stiffness = s.compression_stiffness = 12; s.shear_stiffness = 4; s.bending_stiffness = .12; s.tension_damping = s.compression_damping = 8; s.shear_damping = 5; s.air_damping = 2; s.vertex_group_mass = 'pin'; s.pin_stiffness = 6; s.shrink_min = -.07
k = c.collision_settings; k.collision_quality = 4; k.distance_min = .004; k.use_self_collision = True; k.self_distance_min = .004; k.self_friction = 5
N = int(os.environ.get('FRAMES', 46)); c.point_cache.frame_end = N; bpy.context.scene.frame_end = N
import time; T0 = time.time()
for i in range(1, N + 1): bpy.context.scene.frame_set(i); print('格', i, round(time.time() - T0), flush=True)
def world(o): e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = e.to_mesh(); P = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('co', P); return back(P.reshape(-1, 3))
P = world(robe); print('垂好', np.abs(P - V).max(), P.min(0), P.max(0))
def normals(P, F): a = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); n = np.zeros_like(P); [np.add.at(n, F[:, i], a) for i in range(3)]; return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
T3 = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]); import collections
adj = [Q[:, [i, (i + 1) % 4]] for i in range(4)]; E = np.concatenate(adj); cnt = np.bincount(E.ravel(), minlength=len(P)); 
for _ in range(5): a = np.zeros_like(P); np.add.at(a, E[:, 0], P[E[:, 1]]); np.add.at(a, E[:, 1], P[E[:, 0]]); P = P * .6 + a / cnt[:, None] * .4   # 抹掉格子的细碎
P = smoothed(P, 30)
nn = normals(P, T3); nn = nn if (nn * (P - [0, .8, -.3])).sum(1).mean() > 0 else -nn; tree = BVHTree.FromPolygons([Vector(v) for v in P.tolist()], T3.tolist()); solid = BVHTree.FromPolygons([Vector(v) for v in CV.tolist()], CQ.tolist())
# 领、腰带：贴着垂好的衣走一条带
def onto(y, a): c = Vector((0, y, np.interp(y, [.76, .97, 1.08], [-.38, -.335, -.305]))); d = Vector((np.sin(a), 0, np.cos(a))); h = tree.ray_cast(c, d); return (np.array(h[0]), np.array(d)) if h[0] is not None else (np.array(c + d * .13), np.array(d))
bands = []
def band(pts, wide, lift, kind):
    M = np.array([p for p, _ in pts]); K = np.array([q for _, q in pts]); K *= np.where((K * (M - [0, .95, -.33])).sum(1) < 0, -1, 1)[:, None]
    for _ in range(14): M[1:-1] = M[1:-1] * .5 + (M[:-2] + M[2:]) * .25; K[1:-1] = K[1:-1] * .5 + (K[:-2] + K[2:]) * .25
    t = np.gradient(M, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); K -= (K * t).sum(1)[:, None] * t; K /= np.linalg.norm(K, axis=1, keepdims=True); S = np.cross(K, t); m = len(M); rows = [(-.5, -.004), (-.5, .7), (-.25, 1), (.25, 1), (.5, .7), (.5, -.004)]; R = np.concatenate([M + S * wide * a + K * lift * b for a, b in rows]); G = np.concatenate([K * .3 - S, K * .8 - S * .5, K, K, K * .8 + S * .5, K * .3 + S]); G /= np.linalg.norm(G, axis=1, keepdims=True); i = np.arange(m - 1); L = [np.stack([o * m + i, o * m + i + 1, o * m + m + i + 1, o * m + m + i], 1) for o in range(5)]; Q4 = np.concatenate(L); bands.append((R, G, np.concatenate([Q4[:, [0, 1, 2]], Q4[:, [0, 2, 3]]]), kind))
loop_ = rim(Q); near_ = (np.linalg.norm(P[loop_].mean(1) - J['neck'], axis=1) < .24); loop_ = loop_[near_]; nxt = {int(a): int(b) for a, b in loop_}; st = int(min(nxt, key=lambda i: P[i][1] + 9 * (P[i][2] < -.27))); ring = [st]
while nxt[ring[-1]] != st and len(ring) < 999: ring.append(nxt[ring[-1]])
R0 = P[ring]; R0 = R0 if R0[len(R0) // 4][0] > 0 else R0[::-1]; print('领口', len(ring), len(loop_), R0[0])   # 从前面的尖开始，先绕过左肩
def even(M, n): d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(M, axis=0), axis=1))]; t = np.linspace(0, d[-1], n); return np.stack([np.interp(t, d, M[:, i]) for i in range(3)], 1)
def facing(M): return np.array([nn[((P - p) ** 2).sum(1).argmin()] for p in M])
tipL, tipR = R0[0], R0[0]; back_ = int(R0[:, 2].argmin()); full = np.concatenate([R0, R0[:1]])
def down(a0, to, n=16): o = [onto(R0[0][1] + (to[1] - R0[0][1]) * u, a0 + (to[0] - a0) * u ** .9) for u in np.linspace(.12, 1, n)]; return np.array([p for p, _ in o])
under_ = even(np.concatenate([full[back_:], down(0, (.55, .80))]), 60); over_ = even(np.concatenate([full[:back_ + 1][::-1], down(0, (-.60, .775))]), 60)
band(list(zip(under_, facing(under_))), .040, .0080, 0); band(list(zip(over_, facing(over_))), .042, .0125, 0)
band([onto(.752 + .012 * np.cos(a), a) for a in np.linspace(0, 2 * np.pi, 49)], .060, .023, 1)
# 中衣：领口里再一层，贴着身子
CT = np.concatenate([CQ[:, [0, 1, 2]], CQ[:, [0, 2, 3]]]); m_ = CV[CT].mean(1); CT = CT[(np.abs(m_[:, 0]) < .13) & (m_[:, 1] > .94) & (m_[:, 1] < 1.135) & (m_[:, 2] > -.34)]; mi = obj('mi', CV, CT); q = mi.modifiers.new('d', 'DECIMATE'); q.ratio = .28; e = mi.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); CV = np.empty(len(e.vertices) * 3); e.vertices.foreach_get('co', CV); CV = back(CV.reshape(-1, 3)); e.calc_loop_triangles(); CT = np.array([t.vertices[:] for t in e.loop_triangles]); cn = normals(CV, CT); cn = cn if (cn[CT] * (CV[CT] - [0, 1.0, -.33])).sum() > 0 else -cn; u_, CT = np.unique(CT, return_inverse=True); bands.append((CV[u_] + cn[u_] * .008, cn[u_], CT.reshape(-1, 3), 0))
np.savez(os.path.join(W, 'robe-fine.npz'), P=P, N=nn, T=T3)
# 减面、遮蔽、折边
def ao(P, N, n=40):
    i = np.arange(n) + .5; f = np.arccos(1 - 2 * i / n); a = np.pi * (1 + 5 ** .5) * i; d = np.stack([np.cos(a) * np.sin(f), np.cos(f), np.sin(a) * np.sin(f)], 1); o = np.zeros(len(P))
    for k in range(len(P)):
        g = d * np.where(d @ N[k] < 0, -1, 1)[:, None]; w = g @ N[k]; p = Vector(P[k] + N[k] * .004); hit = np.array([tree.ray_cast(p, Vector(v), .22)[0] is not None or solid.ray_cast(p, Vector(v), .22)[0] is not None for v in g]); o[k] = (w * ~hit).sum() / w.sum()
    return o
out = {}
for name, aim in (('near', 9000), ('low', 2800)):
    m = obj('t', P, T3); q = m.modifiers.new('d', 'DECIMATE'); q.ratio = aim / len(T3); e = m.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); A = np.empty(len(e.vertices) * 3); e.vertices.foreach_get('co', A); A = back(A.reshape(-1, 3)); e.calc_loop_triangles(); Fa = np.array([t.vertices[:] for t in e.loop_triangles]); Na = np.zeros_like(A)
    for i, p in enumerate(A): h = tree.find_nearest(Vector(p)); j = T3[h[2]]; w = 1 / (np.linalg.norm(P[j] - p, axis=1) + 1e-4); v = (nn[j] * w[:, None]).sum(0); Na[i] = v / np.linalg.norm(v)
    if (np.cross(A[Fa[:, 1]] - A[Fa[:, 0]], A[Fa[:, 2]] - A[Fa[:, 0]]) * Na[Fa[:, 0]]).sum() < 0: Fa = Fa[:, ::-1]
    s = np.concatenate([Fa[:, [0, 1]], Fa[:, [1, 2]], Fa[:, [2, 0]]]); _, i, c_ = np.unique(np.sort(s, 1), axis=0, return_index=True, return_counts=True); r = s[i[c_ == 1]]; u, j = np.unique(r, return_inverse=True); j = j.reshape(-1, 2); b = len(A); k = len(u); A2 = np.concatenate([A, A[u] - Na[u] * .007]); N2 = np.concatenate([Na, -Na[u] * .5 + [0, -.5, 0]]); F2 = np.concatenate([Fa, np.stack([r[:, 1], r[:, 0], b + j[:, 0]], 1), np.stack([r[:, 1], b + j[:, 0], b + j[:, 1]], 1)]); O = ao(A2, np.concatenate([Na, Na[u]])); C = np.zeros(len(A2)); at = len(A2); PP, NN, FF, OO, CC = [A2], [N2], [F2], [O], [C]
    for R, G, L, kind in bands: PP.append(R); NN.append(G); FF.append(L + at); OO.append(ao(R, G, 24)); CC.append(np.full(len(R), 1. + kind)); at += len(R)
    for a, v in zip(('P', 'N', 'F', 'O', 'C'), (PP, NN, FF, OO, CC)): out[f'{name}_{a}'] = np.concatenate(v)
    print(name, len(out[name + '_F']))
np.savez(os.path.join(W, 'robe.npz'), **out)
