# 静山寺 · 极乐世界的化生童子、迦陵频伽：在 Blender 里减面（#794）。和 art/figures/deva/thin_deva.py（#785）同一份做法。blender -b -t 2 --factory-startup --python-exit-code 1 -P thin.py -- <进.npz> <出.npz>
#   进：names；每件 <名>_V、_F、_aim（几档各要多少面，0 是不要）、可有 _uv、_keep（0..1 越大越留）、_even（左右一样）。出：<名>_<档>_V、_F、_uv
import bpy, sys, numpy as np
src, dst = sys.argv[sys.argv.index('--') + 1:]; d = np.load(src); out = {}
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
def thin(V, F, aim, uv, keep, even):
    m = bpy.data.meshes.new('m'); m.vertices.add(len(V)); m.vertices.foreach_set('co', V.astype(np.float32).ravel()); m.loops.add(F.size); m.loops.foreach_set('vertex_index', F.astype(np.int32).ravel()); m.polygons.add(len(F)); m.polygons.foreach_set('loop_start', np.arange(0, F.size, 3, dtype=np.int32)); m.update(calc_edges=True)
    if uv is not None: l = m.uv_layers.new(name='uv'); l.data.foreach_set('uv', uv[F.ravel()].astype(np.float32).ravel())
    o = bpy.data.objects.new('o', m); bpy.context.collection.objects.link(o); k = o.modifiers.new('d', 'DECIMATE'); k.ratio = min(1., aim / len(F)); k.use_collapse_triangulate = True; k.use_symmetry = even; k.symmetry_axis = 'X'
    if keep is not None:
        g = o.vertex_groups.new(name='k'); q = np.round(1 - keep, 1)
        for v in np.unique(q): g.add([int(i) for i in np.nonzero(q == v)[0]], float(v), 'REPLACE')
        k.vertex_group = 'k'; k.vertex_group_factor = 3.
    for _ in range(4):
        e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); n = len(e.polygons)
        if abs(n - aim) <= max(2, aim * .05) or k.ratio >= 1: break
        k.ratio = max(1e-4, min(1., k.ratio * aim / n)); o.data.update()
    P = np.empty(len(e.vertices) * 3, np.float32); e.vertices.foreach_get('co', P); T = np.empty(len(e.polygons) * 3, np.int32); e.polygons.foreach_get('vertices', T); u = None
    if uv is not None: L = np.empty(len(e.loops) * 2, np.float32); e.uv_layers[0].data.foreach_get('uv', L); u = np.zeros((len(P) // 3, 2)); u[T] = L.reshape(-1, 2)
    P = P.reshape(-1, 3).copy(); T = T.reshape(-1, 3).copy(); bpy.data.objects.remove(o); bpy.data.meshes.remove(m); return P, T, u
for n in map(str, d['names']):
    V, F = d[n + '_V'], d[n + '_F']; u, F = np.unique(F, return_inverse=True); F = F.reshape(-1, 3); V = V[u]; uv = d[n + '_uv'][u] if n + '_uv' in d else None; keep = d[n + '_keep'][u] if n + '_keep' in d else None
    for lod, aim in enumerate(d[n + '_aim']):
        if not aim: continue
        P, T, w = thin(V, F, int(aim), uv, keep if keep is None or lod < 2 else np.minimum(keep, .7), n + '_even' in d); out.update({f'{n}_{lod}_V': P, f'{n}_{lod}_F': T}); print(n, lod, len(F), '->', len(T), flush=True)
        if uv is not None: out[f'{n}_{lod}_uv'] = w
np.savez(dst, **out)
