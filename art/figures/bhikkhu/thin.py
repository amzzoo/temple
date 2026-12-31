# 静山寺 · 比丘：减面、遮蔽（#785）。blender -b --factory-startup --python-exit-code 1 -P thin.py -- <进.npz> <出.npz>
#   进：names；每件 <名>_V、_F、_uv（布才有）、_keep（0..1，越大越留细节）、_aim（几档各要多少面）、_soft（光线打不到的要不要删）；cloth_V、cloth_F：挡光的布
#   出：<名>_<档>_V、_F、_uv、_ao
import bpy, sys, numpy as np
from mathutils.bvhtree import BVHTree
from mathutils import Vector
src, dst = sys.argv[sys.argv.index('--') + 1:]; d = np.load(src); names = [str(n) for n in d['names']]; out = {}
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
def thin(V, F, aim, uv=None, keep=None):
    m = bpy.data.meshes.new('m'); m.vertices.add(len(V)); m.vertices.foreach_set('co', V.astype(np.float32).ravel()); m.loops.add(F.size); m.loops.foreach_set('vertex_index', F.astype(np.int32).ravel()); m.polygons.add(len(F)); m.polygons.foreach_set('loop_start', np.arange(0, F.size, 3, dtype=np.int32)); m.update(calc_edges=True); m.validate()
    if uv is not None: l = m.uv_layers.new(name='uv'); l.data.foreach_set('uv', uv[F.ravel()].astype(np.float32).ravel())
    o = bpy.data.objects.new('o', m); bpy.context.collection.objects.link(o); k = o.modifiers.new('d', 'DECIMATE'); k.ratio = min(1., aim / len(F)); k.use_collapse_triangulate = True
    if keep is not None:
        g = o.vertex_groups.new(name='k'); q = np.round(1 - keep, 1)
        for v in np.unique(q): g.add([int(i) for i in np.nonzero(q == v)[0]], float(v), 'REPLACE')
        k.vertex_group = 'k'; k.vertex_group_factor = 3.
    for _ in range(3):
        e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); n = len(e.polygons)
        if abs(n - aim) < aim * .06 or k.ratio >= 1: break
        k.ratio = max(1e-4, min(1., k.ratio * aim / n)); o.data.update()
    P = np.empty(len(e.vertices) * 3, np.float32); e.vertices.foreach_get('co', P); T = np.empty(len(e.polygons) * 3, np.int32); e.polygons.foreach_get('vertices', T); u = None
    if uv is not None: L = np.empty(len(e.loops) * 2, np.float32); e.uv_layers[0].data.foreach_get('uv', L); u = np.zeros((len(P) // 3, 2)); u[T] = L.reshape(-1, 2)
    P = P.reshape(-1, 3).copy(); T = T.reshape(-1, 3).copy(); bpy.data.objects.remove(o); bpy.data.meshes.remove(m); return P, T, u
def tree(parts): V = np.concatenate([p[0] for p in parts]); k = np.cumsum([0] + [len(p[0]) for p in parts]); F = np.concatenate([p[1] + k[i] for i, p in enumerate(parts)]); return BVHTree.FromPolygons([Vector(p) for p in V.tolist()], F.tolist(), epsilon=0.)
def dirs(n): i = np.arange(n) + .5; f = np.arccos(1 - 2 * i / n); t = np.pi * (1 + 5 ** .5) * i; return np.stack([np.cos(t) * np.sin(f), np.cos(f), np.sin(t) * np.sin(f)], 1)
def normals(V, F):
    n = np.zeros_like(V); f = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for k in range(3): np.add.at(n, F[:, k], f)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
def light(T, V, N, count, far, both=False, off=.002):          # 回传 ao（近处挡得多就暗）、有没有光线跑得出去
    R = dirs(count); ao = np.ones(len(V)); seen = np.zeros(len(V), bool)
    for i in range(len(V)):
        n = N[i]; c = R @ n; s = t = 0.
        for q in range(count):
            if c[q] < .06 and not (both and c[q] < -.06): continue
            r = R[q]; w = abs(c[q]); o = V[i] + (n if c[q] > 0 else -n) * off + r * .001; h = T.ray_cast(Vector(o), Vector(r), far)[3]
            if h is None: seen[i] = True
            if c[q] > 0: t += w; s += w * (1. if h is None else min(1., h / .30) ** .7)
        ao[i] = s / t if t else 1.
    return ao, seen
rough = {}
for n in names: rough[n] = thin(d[n + '_V'], d[n + '_F'], 6000 if d[n + '_soft'] else 9000)
T = tree([rough[n][:2] for n in names if n + '_uv' not in d] + [(d['cloth_V'], d['cloth_F'])])
from mathutils.kdtree import KDTree
for n in names:
    V, F = d[n + '_V'], d[n + '_F']; cloth = n + '_uv' in d; uv = d[n + '_uv'] if cloth else None; keep = d[n + '_keep'] if n + '_keep' in d else None
    if n == 'skirt' and float(d['skirt_top']) < 1:   # 上衣盖着的那一截不要，免得走路时顶出来
        ok = V[:, 1] < float(d['skirt_top']); F = F[ok[F].all(1)]
    if d[n + '_soft']:           # 永远看不到的先删掉，面留给看得到的
        P, Q, _ = rough[n]; _, seen = light(T, P, normals(P, Q), 160, 3., cloth); K = KDTree(len(P))
        for i, p in enumerate(P): K.insert(p, i)
        K.balance(); good = [Vector(p) for p in P[seen]]; G = KDTree(max(1, len(good)))
        for i, p in enumerate(good): G.insert(p, i)
        G.balance(); r = .12 if n == 'robe' else .05 if cloth else .02; ok = np.array([G.find(p)[2] < r for p in V.tolist()]); F = F[ok[F].any(1)]; u, F = np.unique(F, return_inverse=True); F = F.reshape(-1, 3); V = V[u]; uv = uv[u] if cloth else None; keep = keep[u] if keep is not None else None
    for lod, aim in enumerate(d[n + '_aim']):
        P, Q, u = thin(V, F, int(aim), uv, keep); ao, _ = light(T, P, normals(P, Q), 64, .5, off=.002 if cloth or 'hand' in n else .005); out.update({f'{n}_{lod}_V': P, f'{n}_{lod}_F': Q, f'{n}_{lod}_ao': ao}); print(n, lod, len(P), len(Q), flush=True)
        if cloth: out[f'{n}_{lod}_uv'] = u
np.savez(dst, **out)
