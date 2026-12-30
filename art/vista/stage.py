# 静山寺 · 远景的灯光、云、镜头（#718）。光照 docs/sutra/light.md：没有日月盘；光来自宝、宫殿；日月的光从下面透上来。
import bpy, math, os
import numpy as np
from kit import srgb

def gpu(samples):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; p = bpy.context.preferences.addons['cycles'].preferences
    p.compute_device_type = 'OPTIX'; p.get_devices()
    for d in p.devices: d.use = d.type == 'OPTIX'
    if os.environ.get('VISTA_CPU'): c.device = 'CPU'; s.render.threads_mode = 'FIXED'; s.render.threads = 4
    else: c.device = 'GPU'
    c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'
    c.max_bounces = 6; c.diffuse_bounces = 3; c.glossy_bounces = 3; c.transmission_bounces = 3; c.volume_bounces = 2; c.transparent_max_bounces = 8
    c.volume_step_rate = 2.; c.volume_max_steps = 256; c.sample_clamp_indirect = 6; c.use_auto_tile = True; c.tile_size = 1024; s.render.film_transparent = True

def sky():
    """只管照明和反射，不出现在图里：上面琉璃蓝，天边暖，前上方一大片柔光"""
    w = bpy.data.worlds.new('sky'); bpy.context.scene.world = w; w.use_nodes = True; nt = w.node_tree; N, L = nt.nodes.new, nt.links.new; bg = nt.nodes['Background']
    tc, sep = N('ShaderNodeTexCoord'), N('ShaderNodeSeparateXYZ'); L(tc.outputs['Generated'], sep.inputs[0]); r = N('ShaderNodeValToRGB'); mr = N('ShaderNodeMapRange'); mr.inputs[1].default_value = -.4; mr.inputs[2].default_value = 1; L(sep.outputs[2], mr.inputs[0]); L(mr.outputs[0], r.inputs[0])
    e = r.color_ramp.elements; e[0].position = 0; e[0].color = (.95, .62, .34, 1); e[1].position = 1; e[1].color = (.10, .26, .62, 1)
    for p, c in ((.24, (1., .74, .45, 1)), (.31, (.98, .88, .72, 1)), (.5, (.42, .64, .86, 1))): x = e.new(p); x.color = c
    dot = N('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'; v = np.array([-.62, -.55, .62]); dot.inputs[1].default_value = v / np.linalg.norm(v); L(tc.outputs['Generated'], dot.inputs[0])
    pw = N('ShaderNodeMath'); pw.operation = 'SMOOTH_MAX' if False else 'POWER'; mx = N('ShaderNodeMath'); mx.operation = 'MAXIMUM'; mx.inputs[1].default_value = 0; L(dot.outputs['Value'], mx.inputs[0]); L(mx.outputs[0], pw.inputs[0]); pw.inputs[1].default_value = 14
    mul = N('ShaderNodeVectorMath'); mul.operation = 'SCALE'; mul.inputs[0].default_value = (1., .9, .74); sc = N('ShaderNodeMath'); sc.operation = 'MULTIPLY'; sc.inputs[1].default_value = 13; L(pw.outputs[0], sc.inputs[0]); L(sc.outputs[0], mul.inputs['Scale'])
    ad = N('ShaderNodeVectorMath'); L(r.outputs[0], ad.inputs[0]); L(mul.outputs[0], ad.inputs[1]); L(ad.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = .62

def light(kind, loc, energy, color, size=50, aim=None):
    d = bpy.data.lights.new('l', kind); d.energy = energy; d.color = color
    if kind == 'AREA': d.size = size
    elif kind == 'POINT': d.shadow_soft_size = size
    o = bpy.data.objects.new('l', d); o.location = loc; bpy.context.scene.collection.objects.link(o); o.visible_camera = False
    if aim is not None:
        from mathutils import Vector
        o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return o

# ---------- 云：先算密度，再存成 VDB ----------
def zoom(g, shape):  # 三线性放大
    for ax, n in enumerate(shape):
        x = np.linspace(0, g.shape[ax] - 1.001, n); i = x.astype(int); f = x - i; f = f * f * (3 - 2 * f); sh = [1, 1, 1]; sh[ax] = n; f = f.reshape(sh); g = np.take(g, i, ax) * (1 - f) + np.take(g, i + 1, ax) * f
    return g
def billow(shape, cell, rng, octaves=4, gain=.52):
    out = np.zeros(shape, np.float32); amp, tot = 1., 0.
    for _ in range(octaves):
        dims = [max(2, int(s / cell) + 2) for s in shape]; n = zoom(rng.random(dims).astype(np.float32), shape); out += amp * np.abs(2 * n - 1); tot += amp; amp *= gain; cell /= 2.1
        if cell < 1.6: break
    return out / tot
def cloud(name, puffs, voxel, density=.05, seed=1, warm=(1, .97, .93), path=None, erode=.62, cell=70., aniso=.35, gain=.52):
    """puffs：[x, y, z, 半径, 压扁]；云团是一堆圆球，表面再用噪声咬出花椰菜的边"""
    import openvdb as vdb
    rng = np.random.default_rng(seed); P = np.array(puffs, float); lo = (P[:, :3] - P[:, 3:4] * 1.15).min(0); hi = (P[:, :3] + P[:, 3:4] * 1.15).max(0); shape = np.ceil((hi - lo) / voxel).astype(int); print('cloud', name, shape, len(P), flush=True)
    F = np.full(shape, -1., np.float32); ax = [lo[i] + (np.arange(shape[i]) + .5) * voxel for i in range(3)]
    for x, y, z, r, q in P:
        i0 = [max(0, int((c - r * k * 1.15 - l) / voxel)) for c, l, k in zip((x, y, z), lo, (1, 1, q))]; i1 = [min(n, int((c + r * k * 1.15 - l) / voxel) + 1) for c, l, k, n in zip((x, y, z), lo, (1, 1, q), shape)]
        sl = tuple(slice(a, b) for a, b in zip(i0, i1)); X, Y, Z = np.meshgrid(*[a[s] for a, s in zip(ax, sl)], indexing='ij', sparse=True)
        d = 1 - np.sqrt((X - x) ** 2 + (Y - y) ** 2 + ((Z - z) / q) ** 2) / r; F[sl] = np.maximum(F[sl], d.astype(np.float32))
    F -= erode * (billow(shape, cell / voxel, rng, 6, gain) - .12); D = np.clip(F * 5., 0, 1); D[[0, -1]] = 0; D[:, [0, -1]] = 0; D[:, :, [0, -1]] = 0
    g = vdb.FloatGrid(); g.copyFromArray(D.astype(np.float32), tolerance=.004); g.name = 'density'; g.gridClass = vdb.GridClass.FOG_VOLUME; g.transform = vdb.createLinearTransform(voxel); g.transform.postTranslate(tuple(lo + voxel * .5)); vdb.write(path, grids=[g])
    v = bpy.data.volumes.new(name); v.filepath = path; o = bpy.data.objects.new(name, v); bpy.context.scene.collection.objects.link(o)
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N = nt.nodes.new; pv, out = N('ShaderNodeVolumePrincipled'), N('ShaderNodeOutputMaterial'); nt.links.new(pv.outputs[0], out.inputs['Volume'])
    pv.inputs['Color'].default_value = (*warm, 1); pv.inputs['Density'].default_value = density; pv.inputs['Anisotropy'].default_value = aniso; v.materials.append(m); return o

def panorama(lon, lat, width, eye=(0, 0, 0)):
    """等距圆柱：lon、lat 是度，正北是 0，向东为正"""
    s = bpy.context.scene; c = bpy.data.cameras.new('pano'); c.type = 'PANO'; c.panorama_type = 'EQUIRECTANGULAR'; c.clip_end = 20000
    c.longitude_min, c.longitude_max = [math.radians(v) for v in lon]; c.latitude_min, c.latitude_max = [math.radians(v) for v in lat]
    o = bpy.data.objects.new('pano', c); o.location = eye; o.rotation_euler = (math.pi / 2, 0, 0); s.collection.objects.link(o); s.camera = o
    s.render.resolution_x = width; s.render.resolution_y = round(width * (lat[1] - lat[0]) / (lon[1] - lon[0])); s.render.resolution_percentage = 100
