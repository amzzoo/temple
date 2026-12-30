# 不开浏览器看远景：blender -b --python preview.py -- <export.mjs 写的 .bin> <网站根目录> <输出文件夹> 名字:x,z,yaw,pitch,dist …
# 镜头和 realm.js 一样（55 度，看着访客头上 2.12 米）。雾照 backdrop.js 的式子；天是近似的，只看楼台和云的样子、大小。
import bpy, sys, math, numpy as np
from mathutils import Matrix, Vector
f, root, out, *views = sys.argv[sys.argv.index('--') + 1:]; bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene
def read(f): raw = np.fromfile(f, np.float32); o = np.cumsum([5, *raw[:5].astype(int)]); return [raw[a:b] for a, b in zip(o[:-1], o[1:])]
P, UV, C, I, Q = read(f); web = lambda v: np.stack([v[..., 0], -v[..., 2], v[..., 1]], -1)
def mesh(name, V, F, uv, col, mat):
    m = bpy.data.meshes.new(name); m.from_pydata(V.tolist(), [], F.tolist()); u = m.uv_layers.new(); u.data.foreach_set('uv', np.stack([uv[F.ravel(), 0], 1 - uv[F.ravel(), 1]], -1).ravel()); c = m.color_attributes.new('tint', 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', col.ravel()); m.materials.append(mat); s.collection.objects.link(bpy.data.objects.new(name, m))
def paint(name, img, mist, reach=2300.):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N, L = nt.nodes.new, nt.links.new
    t, a, mul, cam, geo, sep = N('ShaderNodeTexImage'), N('ShaderNodeVertexColor'), N('ShaderNodeMix'), N('ShaderNodeCameraData'), N('ShaderNodeNewGeometry'), N('ShaderNodeSeparateXYZ'); t.image = bpy.data.images.load(f'{root}/public/textures/{img}'); t.image.alpha_mode = 'CHANNEL_PACKED'; a.layer_name = 'tint'; mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs[0].default_value = 1; L(t.outputs[0], mul.inputs[6]); L(a.outputs[0], mul.inputs[7]); L(geo.outputs['Position'], sep.inputs[0])
    def op(k, x, y=None):
        q = N('ShaderNodeMath'); q.operation = k
        for i, v in enumerate((x, y)):
            if v is None: continue
            if isinstance(v, (int, float)): q.inputs[i].default_value = v
            else: L(v, q.inputs[i])
        return q.outputs[0]
    d = cam.outputs['View Distance']; far = op('POWER', op('DIVIDE', d, reach), 1.4); low = op('MULTIPLY', op('EXPONENT', op('DIVIDE', op('MAXIMUM', op('ADD', sep.outputs[2], 10.), 0.), -30.)), mist); h = op('SUBTRACT', 1., op('EXPONENT', op('MULTIPLY', op('ADD', far, low), -1.)))
    mix, e, tr, sh, out_ = N('ShaderNodeMix'), N('ShaderNodeEmission'), N('ShaderNodeBsdfTransparent'), N('ShaderNodeMixShader'), N('ShaderNodeOutputMaterial'); mix.data_type = 'RGBA'; L(h, mix.inputs[0]); L(mul.outputs[2], mix.inputs[6]); mix.inputs[7].default_value = (.87, .82, .72, 1); L(mix.outputs[2], e.inputs[0]); bf = N('ShaderNodeNewGeometry'); L(op('MULTIPLY', t.outputs[1], op('SUBTRACT', 1., bf.outputs['Backfacing']) if name != 'clouds' else 1.), sh.inputs[0]); L(tr.outputs[0], sh.inputs[1]); L(e.outputs[0], sh.inputs[2]); L(sh.outputs[0], out_.inputs[0]); return m
mesh('city', web(P.reshape(-1, 3)), I.astype(int).reshape(-1, 3), UV.reshape(-1, 2), C.reshape(-1, 4), paint('city', 'traya-vista.webp', 1.1))
p2, u2, c2, i2, _ = read(f + '.gate'); mesh('gate', web(p2.reshape(-1, 3)), i2.astype(int).reshape(-1, 3), u2.reshape(-1, 2), c2.reshape(-1, 4), paint('gate', 'traya-gate.webp', 0, 1e9))
V, F, U, T = [], [], [], []
for i, (x, y, z, w, k, warm) in enumerate(Q.reshape(-1, 6)):
    a = math.atan2(z, x); sx, sz = -math.sin(a), math.cos(a); e = 1 if x * .137 % 1 > .5 else -1; F.append([i * 4 + j for j in range(4)])
    for px, py in ((-1, -1), (1, -1), (1, 1), (-1, 1)): V.append((x + sx * px * w, y + py * w / 2, z + sz * px * w)); U.append(((k % 2 + .5 + px * .5 * e) * .5, (k // 2 + .5 - py * .5) * .5)); T.append((*(np.array([.9, .98, 1.1]) * (1 - warm) + np.array([1.08, .98, .84]) * warm), 1))
mesh('clouds', web(np.array(V)), np.array(F), np.array(U), np.array(T), paint('clouds', 'traya-vista-clouds.webp', .8))
w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; nt = w.node_tree; N, L = nt.nodes.new, nt.links.new; tc, sep, r = N('ShaderNodeTexCoord'), N('ShaderNodeSeparateXYZ'), N('ShaderNodeValToRGB'); L(tc.outputs['Generated'], sep.inputs[0]); L(sep.outputs[2], r.inputs[0]); L(r.outputs[0], nt.nodes['Background'].inputs[0]); e = r.color_ramp.elements; e[0].color = (.87, .82, .72, 1); e[1].color = (.05, .16, .46, 1); q = e.new(.24); q.color = (.46, .65, .79, 1); q = e.new(.6); q.color = (.11, .32, .63, 1)
s.render.engine = 'CYCLES'; s.cycles.samples = 12; s.cycles.use_denoising = False; s.cycles.transparent_max_bounces = 40; s.cycles.max_bounces = 0; s.view_settings.view_transform = 'Standard'; s.render.resolution_x, s.render.resolution_y = 1280, 720; p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices(); s.cycles.device = 'GPU'
c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(c); s.camera = c; c.data.sensor_fit = 'VERTICAL'; c.data.angle = math.radians(55); c.data.clip_end = 20000
for v in views:
    name, a = v.split(':'); x, z, yaw, pitch, dist, *up = map(float, a.split(',')); h = 2.12 + max(0, dist - 6.6) * .29 + (up[0] if up else 0); foc = Vector((x, -z, h)); c.location = foc + Vector((math.sin(yaw) * math.cos(pitch), -math.cos(yaw) * math.cos(pitch), math.sin(pitch))) * dist; c.rotation_euler = (foc - c.location).to_track_quat('-Z', 'Y').to_euler(); s.render.filepath = f'{out}/{name}.png'; bpy.ops.render.render(write_still=True)
