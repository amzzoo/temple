# 静山寺 · 唐式比丘（#785）：减面、摊开贴图。blender -b --factory-startup --python-exit-code 1 -P lods.py -- <进.npz> <出.npz>
#   进：names 每一块；<名>_V、_F、_keep；<名>_aim 三档各要多少面；<名>_big 贴图上放大几倍
import bpy, bmesh, sys, numpy as np
src, dst = sys.argv[sys.argv.index('--') + 1:]; d = np.load(src); names = [str(n) for n in d['names']]; out = {}
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
def mesh(V, F):
    m = bpy.data.meshes.new('m'); m.vertices.add(len(V)); m.vertices.foreach_set('co', V.astype(np.float32).ravel()); m.loops.add(F.size); m.loops.foreach_set('vertex_index', F.astype(np.int32).ravel()); m.polygons.add(len(F)); m.polygons.foreach_set('loop_start', np.arange(0, F.size, 3, dtype=np.int32)); m.update(calc_edges=True); return m
def thin(V, F, aim, keep):
    m = mesh(V, F); o = bpy.data.objects.new('o', m); bpy.context.collection.objects.link(o); k = o.modifiers.new('d', 'DECIMATE'); k.ratio = min(1., aim / len(F)); k.use_collapse_triangulate = True; g = o.vertex_groups.new(name='k'); q = np.round(1 - keep, 1)
    for v in np.unique(q): g.add([int(i) for i in np.nonzero(q == v)[0]], float(v), 'REPLACE')
    k.vertex_group = 'k'; k.vertex_group_factor = 3.
    for _ in range(4):
        e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); n = len(e.polygons)
        if abs(n - aim) < aim * .02 or k.ratio >= 1: break
        k.ratio = max(1e-4, min(1., k.ratio * aim / n)); o.data.update()
    P = np.empty(len(e.vertices) * 3, np.float32); e.vertices.foreach_get('co', P); T = np.empty(len(e.polygons) * 3, np.int32); e.polygons.foreach_get('vertices', T); P = P.reshape(-1, 3).copy(); T = T.reshape(-1, 3).copy(); bpy.data.objects.remove(o); return P, T
for lod in range(3):
    P, T, tag, k = [], [], [], 0
    for i, n in enumerate(names):
        aim = int(d[n + '_aim'][lod]); a, b = (n + '2_V', n + '2_F') if lod == 2 and n + '2_V' in d else (n + '_V', n + '_F'); keep = d[n + '_keep'] if lod < 2 else np.zeros(len(d[a])) if a != n + '_V' else (d[n + '_keep'] > .05) * .92; v, f = thin(d[a], d[b], aim, keep); v, f = (np.concatenate([v, v * [-1, 1, 1] + [float(d['mirror']), 0, 0]]), np.concatenate([f, f[:, ::-1] + len(v)])) if n == 'hand' else (v, f); P.append(v); T.append(f + k); tag.append(np.full(len(f), i)); k += len(v); print(lod, n, len(f), flush=True)
    P, T, tag = np.concatenate(P), np.concatenate(T), np.concatenate(tag); m = mesh(P, T); o = bpy.data.objects.new('o', m); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o; o.select_set(True); m.uv_layers.new(name='uv')
    head = (P[T][:, :, 1].min(1) > 1.40) & (abs(P[T][:, :, 0]).max(1) < .13); tag[head & (tag == 0)] = 9                                                     # 头另外摊，放大
    for g in np.unique(tag):
        m.polygons.foreach_set('select', tag == g); m.update(); bpy.ops.object.mode_set(mode='EDIT'); bpy.context.tool_settings.mesh_select_mode = (False, False, True); bpy.ops.uv.smart_project(angle_limit=np.radians(72 if g != 9 else 80), island_margin=.0, area_weight=.6, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    uv = np.empty(T.size * 2, np.float32); m.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 3, 2); big = np.array([float(d['head_big'] if g == 9 else d[names[g] + '_big']) for g in tag]); uv *= big[:, None, None]; m.uv_layers[0].data.foreach_set('uv', uv.ravel().astype(np.float32)); m.update()
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=(.004, .006, .012)[lod], shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT'); m.uv_layers[0].data.foreach_get('uv', uv.ravel() if False else (u := np.empty(T.size * 2, np.float32)))
    out.update({f'V{lod}': P, f'F{lod}': T, f'uv{lod}': u.reshape(-1, 3, 2), f'tag{lod}': tag}); bpy.data.objects.remove(o); print('档', lod, len(T), flush=True)
np.savez(dst, **out)
