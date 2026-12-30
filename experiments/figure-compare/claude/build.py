"""Vaisravana, Guardian King of the North (#698, Claude's entry). Everything is made by this script and figure.py.

  blender -b --factory-startup -P build.py                 -> model.glb
  blender -b --factory-startup -P build.py -- --views DIR  -> also re-imports the GLB, checks it, renders the views to DIR
  options: --grey clay model, --noao no occlusion bake (fast), only=front,face some views only

Working units: the whole figure is 200 high, Z up, facing -Y, his left hand at +X. Scaled to HEIGHT at the end.
Every part is a grid of points with its own rectangle in the atlas, so a paint function sees (S,T) and (X,Y,Z).
"""
import bpy, sys, os, math
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
GREY, NOAO = '--grey' in ARGS, '--noao' in ARGS
HEIGHT = 0.999511719          # same bounding box height as vaisravana-002
TEX, SS = 1024, 2             # atlas size, painting supersample
PARTS = []
V = lambda *a: np.array(a, float)
rad = math.radians


# ---------------------------------------------------------------- mesh helpers
class Part:
    """A grid of points P[row][col]. share: parts with the same share name use the same rectangle of the atlas."""
    def __init__(s, name, P, paint, dens=1.0, angle=50, out=None, share=None):
        s.name, s.P, s.paint, s.dens, s.angle, s.share = name, np.array(P, float), paint, dens, angle, share
        P = s.P
        dc = np.linalg.norm(np.diff(P, axis=1), axis=2).mean(0) + 1e-6
        dr = np.linalg.norm(np.diff(P, axis=0), axis=2).mean(1) + 1e-6
        s.su, s.tv = np.r_[0, np.cumsum(dc)] / dc.sum(), np.r_[0, np.cumsum(dr)] / dr.sum()
        s.wu = np.linalg.norm(np.diff(P, axis=1), axis=2).sum(1).max()     # widest row, units
        s.hu = dr.sum()
        # orientation: out is a direction, or None = away from each row's own centre
        n = np.cross(P[1:, :-1] - P[:-1, 1:], P[1:, 1:] - P[:-1, :-1])
        mid = (P[1:, 1:] + P[:-1, :-1] + P[1:, :-1] + P[:-1, 1:]) / 4
        if out is None:
            c = (P[1:].mean(1, keepdims=True) + P[:-1].mean(1, keepdims=True)) / 2
            sgn = (n * (mid - c)).sum()
        else:
            sgn = (n * np.array(out, float)).sum()
        s.flip = sgn < 0
        PARTS.append(s)

    def tris(s):
        P, out = s.P, []
        R, C = P.shape[:2]
        for r in range(R - 1):
            for c in range(C - 1):
                q = [(r, c), (r + 1, c), (r + 1, c + 1), (r, c + 1)]
                a, b, d, e = (P[i] for i in q)
                short = np.linalg.norm(a - d) <= np.linalg.norm(b - e) + 1e-6      # split along the shorter diagonal
                for t in ([(0, 1, 2), (0, 2, 3)] if short else [(0, 1, 3), (1, 2, 3)]):
                    k = [q[i] for i in t]
                    p = [P[i] for i in k]
                    if np.linalg.norm(np.cross(p[1] - p[0], p[2] - p[0])) < 1e-4: continue
                    out.append(k[::-1] if s.flip else k)
        return out


def ring(c, a, b, n, p=2.0, start=90.0):
    """n+1 points round c on the superellipse with half axes a, b (first = last)."""
    c, a, b = (np.array(q, float) for q in (c, a, b)); pts = []
    for i in range(n + 1):
        t = rad(start + 360 * (i % n) / n); x, y = math.cos(t), math.sin(t)
        k = (abs(x) ** p + abs(y) ** p) ** (-1 / p)
        pts.append(c + a * x * k + b * y * k)
    return pts


def hoop(z, w, d, n, y=0, p=2.0, x=0, start=90):   # horizontal ring; starts at the back, so the front is S=0.5
    return ring((x, y, z), (w, 0, 0), (0, d, 0), n, p, start)


def tube(path, radii, n, hint=(0, 0, 1), cap0=False, cap1=False, start=90, p=2.0):
    """Rings along a path. radii: r or (ra, rb); rb is measured along the hint direction."""
    path = [np.array(q, float) for q in path]; rows = []
    for i, c in enumerate(path):
        d = path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]; d /= np.linalg.norm(d)
        h = np.array(hint, float); b = h - d * (h @ d); b /= np.linalg.norm(b); a = np.cross(d, b)
        ra, rb = radii[i] if isinstance(radii[i], tuple) else (radii[i],) * 2
        if i == 0 and cap0: rows.append([c] * (n + 1))
        rows.append(ring(c, a * ra, b * rb, n, p, start))
        if i == len(path) - 1 and cap1: rows.append([c] * (n + 1))
    return rows


def mirror(P): return np.array(P, float) * V(-1, 1, 1)


def strip(path, widths, wdir, bulge=0.0, bdir=(0, -1, 0), cols=3):
    """A cloth band along a path; wdir is one direction or one per point."""
    rows = []
    for i, c in enumerate(path):
        w = np.array(wdir[i] if np.ndim(wdir) == 2 else wdir, float); w /= np.linalg.norm(w)
        fs = [2 * k / (cols - 1) - 1 for k in range(cols)]
        rows.append([np.array(c, float) + w * widths[i] / 2 * f + np.array(bdir, float) * bulge * (1 - f * f) for f in fs])
    return rows


# ---------------------------------------------------------------- paint helpers (sRGB 0..1)
def rgb(*c): return np.array(c, float) / 255
GOLD, GOLD_D, GOLD_H = rgb(208, 146, 50), rgb(92, 46, 16), rgb(255, 224, 134)
RED, RED_D, BLUE, BLUE_D = rgb(178, 42, 30), rgb(108, 20, 20), rgb(28, 78, 128), rgb(14, 38, 74)
GREEN, GREEN_D, GREEN_H = rgb(34, 122, 92), rgb(12, 66, 54), rgb(98, 178, 138)
WHITE, SKIN, HAIR = rgb(240, 233, 216), rgb(224, 172, 132), rgb(34, 27, 27)


def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, m): return a + (b - a) * np.asarray(m)[..., None]
def line(d, w, soft=.12): return 1 - ss(w - soft, w + soft, np.abs(d))
def flat(c, like): return np.broadcast_to(c, like.shape + (3,)).copy()
def shade(c, m): return np.clip(c * np.asarray(m)[..., None], 0, 1)


class Ctx:                    # what a paint function gets: S,T in 0..1, X,Y,Z in units, U (from the middle), D (from the top) in units
    def __init__(s, part, w, h):
        jj, ii = np.meshgrid(np.arange(w) + .5, np.arange(h) + .5); pad = 3 * SS
        s.S = np.clip((jj - pad) / (w - 2 * pad), 0, 1); s.T = np.clip((ii - pad) / (h - 2 * pad), 0, 1)
        s.w, s.h, s.part = part.wu, part.hu, part
        fc = np.interp(s.S[0], part.su, np.arange(len(part.su))); fr = np.interp(s.T[:, 0], part.tv, np.arange(len(part.tv)))
        c0 = np.minimum(fc.astype(int), len(part.su) - 2); r0 = np.minimum(fr.astype(int), len(part.tv) - 2)
        a, b = (fc - c0)[None, :, None], (fr - r0)[:, None, None]; P = part.P
        g = lambda i, j: P[np.ix_(r0 + i, c0 + j)]
        q = (g(0, 0) * (1 - a) + g(0, 1) * a) * (1 - b) + (g(1, 0) * (1 - a) + g(1, 1) * a) * b
        s.X, s.Y, s.Z = q[..., 0], q[..., 1], q[..., 2]
        s.U, s.D = (s.S - .5) * s.w, s.T * s.h
        s.px = s.h / (h - 2 * pad)
        eu, ev = g(0, 1) * (1 - b) + g(1, 1) * b - g(0, 0) * (1 - b) - g(1, 0) * b, g(1, 0) * (1 - a) + g(1, 1) * a - g(0, 0) * (1 - a) - g(0, 1) * a
        n = np.cross(ev, eu); s.N = n / (np.linalg.norm(n, axis=2, keepdims=True) + 1e-9) * (-1 if part.flip else 1)

    def light(s, h, k):       # emboss a height field (units), light from above and a little from the left
        gy, gx = np.gradient(h, s.px)
        return np.clip(1 + k * (gy + gx * .45), .45, 1.6)


def metal(h, light=1.0):      # height 0..1 -> gold with dark recesses and bright crests
    h = np.asarray(h, float)
    c = mix(flat(GOLD_D, h), GOLD, ss(0, .55, h)); c = mix(c, GOLD_H, ss(.75, 1.05, h) * .55)
    return shade(c, np.ones_like(h) * light)


def scales(u, v, du, dv):     # overlapping round-ended scales; the upper row lies on the lower one
    r = du * .56; hgt = np.zeros(u.shape); done = np.zeros(u.shape, bool); base = np.floor(v / dv)
    for k in (-2, -1, 0, 1):
        j = base + k; off = np.where(j % 2 == 0, 0, .5)
        x = ((u / du + off + .5) % 1 - .5) * du; y = v - j * dv
        q = np.where(y > 0, np.hypot(x, y * r / (dv * 1.5)), np.where(y > -dv, np.abs(x), 9.)) / r
        hit = (q < 1) & ~done
        hh = np.clip(1 - q ** 5, 0, 1) * (.55 + .45 * np.clip(y / dv / 1.5, 0, 1)) + .12 * np.exp(-(x / (du * .07)) ** 2)
        hgt[hit] = hh[hit]; done |= hit
    return hgt


def scale_gold(c, u, v, du=3.1, dv=2.1):
    h = scales(u, v, du, dv); j = np.floor(v / dv); i = np.floor(u / du + (j % 2) * .5)
    tone = .92 + .16 * ((np.sin(i * 12.99 + j * 78.23) * 43758.5) % 1); return metal(h * .95, c.light(h * .55, .24) * tone)


def vine(u, v, per, h):       # running scroll in a band of height h, v from -h/2 to h/2
    y = h * .26 * np.sin(2 * np.pi * u / per); w = h * .055
    m = line(v - y, w * 1.1, h * .05); x = (u / per) % 1
    for cx, sg in ((.25, -1), (.75, 1)):
        dx, dy = (x - cx) * per, v - sg * h * .1
        r = np.hypot(dx, dy); th = np.arctan2(dy * sg, dx)
        m = np.maximum(m, line(r - h * (.10 + .10 * (th + np.pi) / (2 * np.pi)), w * .8, h * .05) * (r < h * .34))
        m = np.maximum(m, 1 - ss(h * .04, h * .09, r))
    return m


def band(col, c, d, lo, hi, base, u, per=None, gold=.45):
    """An ornamented border where lo<d<hi: coloured cloth, gold edges, gold scroll."""
    m = (d > lo) & (d < hi); H = hi - lo; v = d - (lo + hi) / 2
    pat = vine(u, v, per or H * 2.6, H * .8)
    edge = np.maximum(line(d - lo - gold * .5, gold * .55), line(d - hi + gold * .5, gold * .55))
    h = np.maximum(pat * .8, edge); b = mix(flat(base, d), metal(np.clip(h, .5, 1), c.light(h * .4, .2)), np.clip(h * 1.3, 0, 1))
    col = shade(col, 1 - .45 * np.maximum(line(d - lo + .25, .3, .3), line(d - hi - .25, .3, .3)) * ~m)
    col[m] = b[m]; return col


def disc(col, c, r, R, core, th):  # round boss: beaded rim, eight petals on a coloured ground, a small stud
    m = r < R; t = r / R; pet = .30 + .44 * np.abs(np.cos(th * 4)) ** .6
    h = np.where(t > .82, .72 + .28 * np.cos(th * 26), np.where(t < pet, .9 - .5 * ss(.6, 1, t / pet) - .25 * line(np.sin(th * 4), .08, .08), .3))
    b = metal(h, c.light(h * R * .1, .25)); g = (t > pet) & (t < .80); b[g] = core
    b = shade(b, 1 - .5 * line(t - .81, .02, .02)); b = jewel(b, r, R * .2, RED); col = shade(col, 1 - .4 * line(t - 1.03, .05, .06)); col[m] = b[m]; return col


def jewel(col, r, R, core):
    m = 1 - ss(R * .92, R * 1.06, r); t = r / R
    b = mix(flat(GOLD_H, r) * .92, core, 1 - ss(.62, .7, t)); b = mix(b, rgb(255, 255, 240), (1 - ss(.1, .3, t)) * .7)
    return mix(shade(col, 1 - .4 * (1 - ss(R, R * 1.35, r))), b, m)


def folds(c, base, dark, hi, n, amp=1.0):
    k = .5 + .5 * np.sin(c.S * np.pi * 2 * n + 1.3 * np.sin(c.T * 3 + c.S * 6.283))
    return mix(mix(flat(dark, k), base, ss(0, .6, k) * amp + (1 - amp)), hi, ss(.72, 1, k) * .4 * amp)


exec(compile(open(os.path.join(HERE, 'figure.py'), encoding='utf-8').read(), 'figure.py', 'exec'))      # the parts


# ---------------------------------------------------------------- atlas
def pack(parts):
    uniq = {}
    for p in parts: uniq.setdefault(p.share or p.name, p)
    def attempt(k):
        sky = np.zeros(TEX, int); pos = {}
        size = {n: tuple(max(12, int(e * p.dens * k) + 6) for e in (p.wu, p.hu)) for n, p in uniq.items()}
        for n in sorted(uniq, key=lambda n: (-min(size[n]), -max(size[n]))):
            w, h = size[n]; rot = h > w                                             # lay tall ones down
            if rot: w, h = h, w
            if w > TEX: return None
            win = np.lib.stride_tricks.sliding_window_view(sky, w).max(1); x = int(win.argmin()); y = int(win[x])
            if y + h > TEX: return None
            pos[n] = (x, y, w, h, rot); sky[x:x + w] = y + h
        return pos
    lo, hi = 1.0, 20.0
    for _ in range(24):
        m = (lo + hi) / 2
        if attempt(m): lo = m
        else: hi = m
    print('atlas density px/unit', round(lo, 2)); return attempt(lo), uniq


def uv_of(rect, s, t):
    x, y, w, h, rot = rect
    if rot: s, t = t, 1 - s               # a quarter turn
    return (x + 3 + s * (w - 6)) / TEX, 1 - (y + 3 + t * (h - 6)) / TEX


def paint_atlas(pos, uniq):
    img = np.zeros((TEX * SS, TEX * SS, 3)) + .4
    for n, (x, y, w, h, rot) in pos.items():
        W, H = (h, w) if rot else (w, h)
        c = Ctx(uniq[n], W * SS, H * SS)
        col = flat(rgb(200, 200, 200), c.S) if GREY else np.clip(shade(uniq[n].paint(c), .93 + .15 * c.N[..., 2] - .07 * c.N[..., 1]), 0, 1)   # a little light from above and in front
        img[y * SS:(y + h) * SS, x * SS:(x + w) * SS] = np.rot90(col, 1) if rot else col
    return img.reshape(TEX, SS, TEX, SS, 3).mean((1, 3))


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    pos, uniq = pack(PARTS); seen = {}
    k = HEIGHT / max(p.P[..., 2].max() for p in PARTS)
    mat = bpy.data.materials.new('vaisravana'); mat.use_nodes = True; nt = mat.node_tree
    bsdf = nt.nodes['Principled BSDF']; bsdf.inputs['Roughness'].default_value = .72; bsdf.inputs['Metallic'].default_value = 0
    tex = nt.nodes.new('ShaderNodeTexImage')
    objs, count = [], {}
    for p in PARTS:
        key = p.share or p.name; off = seen.get(key, 0); seen[key] = off + 1
        idx, verts, faces, uvs = {}, [], [], []
        for t in p.tris():
            f = []
            for r, c in t:
                q = tuple(np.round(p.P[r, c], 3) + 0.0)
                if q not in idx: idx[q] = len(verts); verts.append([v * k for v in q])
                f.append(idx[q])
            if len(set(f)) < 3: continue
            faces.append(f)
            for r, c in t:
                u, v = uv_of(pos[key], p.su[c], p.tv[r]); uvs.append((u + off, v))   # copies sit one tile over, out of the bake
        me = bpy.data.meshes.new(p.name); me.from_pydata(verts, [], faces)
        me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array(uvs, 'f4').ravel())
        me.shade_smooth(); me.set_sharp_from_angle(angle=rad(p.angle)); me.materials.append(mat)
        ob = bpy.data.objects.new(p.name, me); bpy.context.collection.objects.link(ob); objs.append(ob); count[p.name] = len(faces)
    print('TRIS', sum(count.values()), count)
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); ob = objs[0]; ob.name = ob.data.name = 'vaisravana'
    col = paint_atlas(pos, uniq)
    if not NOAO:                          # occlusion from the model itself, baked into the colour
        sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = False
        w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = .16
        im = bpy.data.images.new('ao', TEX, TEX, alpha=False, float_buffer=True); im.colorspace_settings.name = 'Non-Color'
        im.generated_color = (1, 1, 1, 1); tex.image = im; nt.nodes.active = tex
        bpy.ops.object.bake(type='AO', margin=4, use_clear=False)
        a = np.empty(TEX * TEX * 4, 'f4'); im.pixels.foreach_get(a); a = a.reshape(TEX, TEX, 4)[::-1, :, 0]
        for _ in range(2):                # light blur, the bake is noisy
            b = np.pad(a, 1, 'edge'); a = (b[1:-1, 1:-1] * 2 + b[:-2, 1:-1] + b[2:, 1:-1] + b[1:-1, :-2] + b[1:-1, 2:]) / 6
        f = np.clip(a, 0, 1)[..., None] ** 1.0
        col = col * (np.array([.36, .27, .27]) * (1 - f) + f)
    img = bpy.data.images.new('vaisravana', TEX, TEX, alpha=False); px = np.ones((TEX, TEX, 4), 'f4'); px[..., :3] = np.clip(col, 0, 1)[::-1]
    img.pixels.foreach_set(px.ravel()); img.update(); img.pack(); tex.image = img
    nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    out = os.path.join(HERE, 'model.glb')
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_image_format='JPEG', export_image_quality=88, export_yup=True, export_animations=False)
    print('GLB', os.path.getsize(out), 'bytes')


SHOTS = {   # name: yaw, pitch, centre, ortho width of the longer side, pixels
    'front': (0, 4, (0, 0, .5), 1.06, 520, 800), 'side': (90, 4, (0, 0, .5), 1.06, 520, 800), 'back': (180, 4, (0, 0, .5), 1.06, 520, 800),
    'left34': (38, 6, (0, 0, .5), 1.06, 520, 800), 'right34': (-35, 6, (0, 0, .5), 1.06, 520, 800), 'back34': (215, 8, (0, 0, .5), 1.06, 520, 800),
    'face': (12, 1, (0, 0, .885), .27, 640, 800), 'face34': (35, 2, (0, 0, .885), .25, 520, 520), 'facep': (90, 0, (0, 0, .885), .25, 520, 520),
    'handL': (20, 5, (.18, -.1, .66), .2, 400, 400), 'handL2': (-60, 5, (.18, -.1, .66), .2, 400, 400), 'handR': (-25, 12, (-.18, -.13, .66), .2, 400, 400),
    'waist': (0, 0, (0, 0, .62), .36, 600, 600), 'feet': (25, 10, (0, 0, .13), .36, 520, 520)}


def views(folder):
    """Look at the exported file, not at the scene it came from."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(HERE, 'model.glb'))
    ob = next(o for o in bpy.data.objects if o.type == 'MESH'); me = ob.data; me.calc_loop_triangles()
    co = np.array([ob.matrix_world @ v.co for v in me.vertices]) * [1, -1, 1]
    print('CHECK tris', len(me.loop_triangles), 'verts', len(co), 'glTF x z y min', co.min(0).round(4), 'max', co.max(0).round(4))
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_EEVEE_NEXT'; sc.eevee.taa_render_samples = 16; sc.view_settings.view_transform = 'Standard'; sc.render.dither_intensity = 0
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background'].inputs
    bg[0].default_value = (.80, .84, .90, 1); bg[1].default_value = .75
    for e, col, rot in ((2.6, (1, .95, .86), (50, 0, 32)), (.9, (.8, .88, 1), (60, 0, -60)), (1.2, (1, .95, .9), (60, 0, 190))):
        l = bpy.data.lights.new('s', 'SUN'); l.energy, l.color, l.angle = e, col, .1; o = bpy.data.objects.new('s', l)
        o.rotation_euler = [rad(a) for a in rot]; sc.collection.objects.link(o)
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; eye = bpy.data.objects.new('c', cam); sc.collection.objects.link(eye); sc.camera = eye
    want = [a[5:].split(',') for a in ARGS if a.startswith('only=')]
    for n, (yaw, pitch, at, size, W, H) in SHOTS.items():
        if want and n not in want[0]: continue
        a, b = rad(yaw), rad(pitch); d = Vector((math.sin(a) * math.cos(b), -math.cos(a) * math.cos(b), math.sin(b)))
        eye.location = Vector(at) + d * 3; eye.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); cam.ortho_scale = size
        sc.render.resolution_x, sc.render.resolution_y = W, H; sc.render.filepath = os.path.join(folder, n + '.png'); bpy.ops.render.render(write_still=True)


build()
if '--views' in ARGS: views(ARGS[ARGS.index('--views') + 1])
