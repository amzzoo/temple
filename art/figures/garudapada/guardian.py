"""Shared tools for the three stair guardians (#698, #668). Used by build.py in garudapada/, maladhara/ and sadamatta/.

How a figure is made, all by script, no generative tools:
  1. fields(P) gives one signed distance per material (skin, cloth, metal ...) at the points P. Smooth unions of simple solids make the body.
  2. The union is meshed on a fine grid, then reduced to the triangle budget. The hands and the head keep more triangles.
  3. Thin things (scarves, garland, feather mantle) are grids of points added as they are.
  4. Every texel is projected back on to the fine shape: paint() gives its colour there, and shade and occlusion come from the fields.
Working units: the figure is about 1 high, Z up, facing -Y, his left hand at +X. build() scales the head-dress top to exactly 1.
"""
import bpy, sys, os, math, time
sys.dont_write_bytecode = True
import numpy as np

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
DRAFT = '--draft' in ARGS
TEX, BUDGET = 1024, 2100
F = np.float32
V = lambda *a: np.array(a, F)
rad = math.radians


# ---------------------------------------------------------------- distance functions, P is (n,3)
def norm(q): return np.sqrt((q * q).sum(-1))
def unit(v): v = np.asarray(v, F); return v / np.linalg.norm(v)
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)


class Ell:                                 # ellipsoid; R = rows are its own axes
    def __init__(s, c, r, k=.02, R=None):
        s.c, s.r, s.k, s.R = V(*c), V(*np.broadcast_to(r, 3)), k, R; m = max(s.r); s.lo, s.hi = s.c - m, s.c + m
    def f(s, P):
        q = P - s.c
        if s.R is not None: q = q @ s.R.T
        a = norm(q / s.r); return a * (a - 1) / np.maximum(norm(q / (s.r * s.r)), 1e-6)


class Cap:                                 # chain of round cones; flat = (direction, factor) squashes the section along a direction
    def __init__(s, pts, radii, k=.012, flat=None):
        s.p = [V(*p) for p in pts]; s.r = [radii] * len(pts) if np.isscalar(radii) else list(radii); s.k = k; s.flat = flat and (unit(flat[0]), flat[1])
        m = max(s.r); s.lo, s.hi = np.min(s.p, 0) - m, np.max(s.p, 0) + m
    def f(s, P):
        D = None
        for a, b, ra, rb in zip(s.p, s.p[1:], s.r, s.r[1:]):
            ab = b - a; h = np.clip(((P - a) @ ab) / max(float(ab @ ab), 1e-9), 0, 1); q = P - a - h[:, None] * ab
            if s.flat: u, f = s.flat; q = q + u * ((q @ u) * (1 / f - 1))[:, None]
            d = (norm(q) - (ra + (rb - ra) * h)) * (min(1, s.flat[1] * 1.6) if s.flat else 1); D = d if D is None else np.minimum(D, d)
        return D


class Cut:                                 # smooth subtraction of another solid
    def __init__(s, o, k): s.o, s.k, s.lo, s.hi = o, -k, o.lo, o.hi
    def f(s, P): return s.o.f(P)


FAR = .06


def solid(P, prims, d0=.25, far=FAR):      # smooth union in order, each solid only where it matters
    D = np.full(len(P), d0, F); lo, hi = P.min(0), P.max(0)
    for p in prims:
        a, b = p.lo - far, p.hi + far
        if (lo > b).any() or (hi < a).any(): continue
        m = ((P > a) & (P < b)).all(1)
        if not m.any(): continue
        d = p.f(P[m]); D[m] = smin(D[m], d, p.k) if p.k > 0 else smax(D[m], -d, -p.k)
    return D


def frame(yaw=0, pitch=0, roll=0):         # rows: his left, his back, up. yaw + = towards his left, pitch + = looking down, roll + = top towards his left
    y, p, r = rad(yaw), rad(pitch), rad(roll)
    Z = np.array([[math.cos(y), -math.sin(y), 0], [math.sin(y), math.cos(y), 0], [0, 0, 1]])
    X = np.array([[1, 0, 0], [0, math.cos(p), -math.sin(p)], [0, math.sin(p), math.cos(p)]])
    Y = np.array([[math.cos(r), 0, math.sin(r)], [0, 1, 0], [-math.sin(r), 0, math.cos(r)]])
    return (Z @ Y @ X).T.astype(F)


def curve(pts, n):                         # Catmull-Rom through the points, n samples evenly spaced along it
    p = np.array(pts, float); p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); out = []
    for i in range(1, len(p) - 2):
        for t in np.linspace(0, 1, 16, endpoint=False):
            a, b, c, d = p[i - 1:i + 3]; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out = np.array(out + [p[-2]]); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(out[:, :3], axis=0), axis=1))]
    return np.stack([np.interp(np.linspace(0, s[-1], n), s, out[:, k]) for k in range(out.shape[1])], 1)


# ---------------------------------------------------------------- hands
def hand(W, f, n, pose, side, shaft=.013, size=1.0, spread=1.0):
    """W wrist, f towards the fingers, n out of the palm; side: +1 when the thumb is at cross(f, n), else -1. Returns the solids and the middle of the grip."""
    W, f, n = V(*W), unit(f), V(*n); n = unit(n - f * (n @ f)); s = np.cross(f, n) * side; z = size; R = np.stack([f, s, n])
    out = [Ell(W + f * .030 * z, (.034 * z, .025 * z, .0145 * z), .012, R)]
    if pose == 'grip':
        r = shaft + .0065 * z; C = W + f * .050 * z + n * (r + .002)
        for i in range(4):
            o = s * (.0195 - .0135 * i) * z; q = .0092 * z * (1, 1.04, 1, .88)[i]
            out.append(Cap([C + o - n * r * .95 - f * r * .5, C + o + f * r * .95 - n * r * .45, C + o + f * r * .75 + n * r * .75, C + o - f * r * .45 + n * r * 1.0], [q * 1.08, q * 1.06, q, q * .86], .0035))
        out.append(Cap([W + f * .010 * z + s * .018 * z, W + f * .026 * z + s * .032 * z + n * r * .9, C + s * .020 * z + n * r * 1.45 + f * r * .15, C + s * .006 * z + n * r * 1.5 + f * r * .7], [.0115 * z, .0108 * z, .0098 * z, .008 * z], .006))
        return out, C
    C = W + f * .058 * z; c = 1 if pose == 'open' else 2.3
    for i in range(4):                     # open, slightly curled; or a hand resting on the hip
        o = s * (.0195 - .0132 * i) * z; L = (.92, 1.03, .97, .78)[i] * z; sp = s * (.0055, .0015, -.0025, -.0065)[i] * z * spread; b = C + o - n * .001
        out.append(Cap([b - f * .010 * z, b + f * .021 * L + sp + n * .001 * c, b + f * .038 * L + sp * 2 + n * .005 * c, b + f * .050 * L + sp * 2.6 + n * .011 * c], [.0094 * z, .0090 * z, .0084 * z, .0070 * z], .004))
    out.append(Cap([W + f * .010 * z + s * .016 * z, W + f * .027 * z + s * .034 * z + n * .006, W + f * .044 * z + s * .044 * z + n * .010, W + f * .058 * z + s * .046 * z + n * .011], [.0125 * z, .0112 * z, .0098 * z, .0078 * z], .007))
    return out, C


# ---------------------------------------------------------------- body: joints in, solids out
def body(J, bulk=1.0, belly=0.0, feet=True):
    b = bulk; hip, chest, neck = V(*J['hip']), V(*J['chest']), V(*J['neck']); o = []
    waist = (hip + chest) / 2 + V(0, .004, -.012); up = unit(chest - hip); right = unit(V(*J['shL']) - V(*J['shR'])); back = np.cross(up, right); back = unit(back); R = np.stack([right, back, up]); f = -back
    o += [Ell(hip, (.098 * b, .074 * b, .064), .03), Ell(waist, (.080 * b, .064 * b, .080), .04), Ell(chest + up * .006, (.116 * b, .080 * b, .092), .045, R)]
    if belly: o.append(Ell(waist + f * (.022 + .02 * belly) - V(0, 0, .010), (.074 * b, .056 + .02 * belly, .070), .04))
    for s in (-1, 1):
        o.append(Ell(chest + right * s * .050 * b + f * .056 * b + up * .024, (.056 * b, .027, .040), .022, R))                 # chest muscle
        o.append(Ell(chest + right * s * .085 * b - f * .020 - up * .002, (.040, .045, .085), .035, R))                         # side of the back
        S = V(*J['shL' if s > 0 else 'shR']); o.append(Cap([neck + V(s * .018, .014, .012), S * .5 + neck * .5 + V(0, .012, .008), S + V(0, .004, .010)], [.030, .034 * b, .036 * b], .03))
    o.append(Cap([neck - V(0, -.012, .03), J['head0']], [.043 * min(b, 1.12), .041 * min(b, 1.08)], .018))
    for s in 'LR':
        S, E, W = (V(*J[k + s]) for k in ('sh', 'el', 'wr')); m = 1 if s == 'L' else -1
        o += [Ell(S + V(m * .004, 0, -.006), (.046 * b, .045 * b, .049 * b), .025), Cap([S, S + (E - S) * .45, E], [.040 * b, .039 * b, .0300 * b], .02),
              Cap([E, E + (W - E) * .32, W], [.030 * b, .0345 * b, .0215 * b], .015)]
    return o + (legs(J, b, feet))


def legs(J, b=1.0, feet=True, grow=0.0):
    o = []
    for s in 'LR':
        H, K, A = (V(*J[k + s]) for k in ('hp', 'kn', 'an')); t = V(*J['toe' + s]); t[2] = 0; t = unit(t); g = grow
        o += [Cap([H, H + (K - H) * .4, K], [.066 * b + g, .064 * b + g, .044 * b + g], .025), Ell(K + t * .010, np.array([.040 * b, .040 * b, .040]) + g, .02),
              Cap([K, K + (A - K) * .33 - t * .008, A], [.042 * b + g, .047 * b + g, .0275 * b + g], .018)]
        if feet: o += foot(A, t, b, 1 if s == 'L' else -1)
    return o


def foot(A, t, b, m):                      # bare foot: heel, instep, five toes
    s = np.cross(t, V(0, 0, 1)) * -m; g = V(A[0], A[1], 0); o = []          # s: towards the outer side
    o += [Ell(g - t * .024 + V(0, 0, .022), (.026, .028, .024), .015), Cap([g + t * .002 + V(0, 0, .040), g + t * .042 + V(0, 0, .022), g + t * .074 + V(0, 0, .015)], [.027, .026, .020], .015),
          Cap([g - t * .018 + s * .012 + V(0, 0, .016), g + t * .062 + s * .017 + V(0, 0, .014)], [.017, .015], .012), Cap([g - t * .015 - s * .008 + V(0, 0, .018), g + t * .070 - s * .013 + V(0, 0, .015)], [.018, .016], .012)]
    for i in range(5):
        c = g + s * (-.0215 + .0112 * i + .002 * (i > 0)); L = (.106, .108, .102, .094, .084)[i]; r = (.0112, .0082, .0078, .0074, .0070)[i]
        o.append(Cap([c + t * (L - .034) + V(0, 0, .013), c + t * (L - .013) + V(0, 0, .0125), c + t * (L - .004) + V(0, 0, r * .95)], [r, r * 1.05, r * .92], .005))
    return o


# ---------------------------------------------------------------- head. Own units: chin 0, hairline 18, skull 22; x to his left, y to the back
HU = .0066


def head_units(P, J): return ((P - V(*J['chin'])) @ J['R'].T).astype(F) / HU
def head_point(J, x, y, z): return V(*J['chin']) + V(x, y, z) * HU @ J['R']


def head(P, J, E):
    """Face distance in world units. E: brow (inner end down), smile, hook (nose), cheek, jaw."""
    Q = head_units(P, J); near = (np.abs(Q - V(0, 0, 11)) < 24).all(1); D = np.full(len(P), .25, F)
    if near.any(): D[near] = face(Q[near], E) * HU
    return D, Q


def face(Q, E):
    A = np.stack([np.abs(Q[:, 0]), Q[:, 1], Q[:, 2]], 1); b, sm, hook, ck, jw = (E.get(k, 0) for k in ('brow', 'smile', 'hook', 'cheek', 'jaw')); w = 1 + jw * .12
    o = [Ell((0, 1.6, 12.6), (7.7, 9.0, 9.2), 1), Ell((0, -1.6, 10.0), (6.9, 7.6, 9.0), 3), Ell((0, -2.6, 5.0), (5.3 * w, 5.9, 4.7), 2.5),
         Cap([(5.0 * w, .4, 6.6), (4.3 * w, -3.4, 3.6), (1.2, -6.6, 1.9)], [2.3, 2.0, 1.9], 2.2), Ell((0, -7.6, 1.9), (2.5, 1.8, 1.8), 1.6),            # jaw, chin
         Ell((4.7, -5.6, 9.6 + sm * .4), (2.5, 2.7 + ck, 1.9 + ck * .5), 1.8),                                                                          # cheekbone
         Ell((0, -7.0, 5.4), (3.7, 2.7, 2.7), 1.6),
         Cut(Ell((3.7, -10.2, 12.35), (2.7, 2.7, 1.75)), 1.3), Ell((3.65, -6.55, 12.35), (2.15, 1.85, 1.75), .35),                                      # socket, eyeball
         Cap([(1.0, -8.7, 14.6 - b), (3.4, -8.45, 15.2), (6.0, -6.0, 14.7 + b * .4)], [1.05, 1.1, .75], 1.1),                                           # brow ridge
         Cap([(1.75, -7.75, 12.35), (2.7, -8.3, 13.25), (3.9, -8.35, 13.4), (5.5, -6.8, 12.6)], [.32, .42, .45, .32], .5),                              # upper lid
         Cap([(1.9, -7.7, 11.9), (3.6, -8.15, 11.15), (5.3, -6.8, 12.0)], [.25, .34, .25], .6),
         Cap([(0, -8.7, 14.0), (0, -10.4 - hook, 11.3), (0, -11.3 - hook * .5, 9.0)], [.95, 1.0, 1.25], 1.0), Ell((1.45, -9.3, 8.5), (1.0, 1.35, .95), .7),
         Cap([(0, -9.95, 5.55), (.9, -9.95, 5.75), (2.75 + sm * .5, -8.3, 5.0 + sm * .75)], [.55, .6, .3], .5), Cap([(0, -9.7, 4.05), (1.0, -9.6, 4.1), (2.6 + sm * .4, -8.2, 4.7 + sm * .7)], [.75, .7, .3], .5),
         Cut(Cap([(0, -10.6, 4.9), (1.2, -10.3, 4.9), (2.9 + sm * .5, -8.6, 4.85 + sm * .75)], [.24, .24, .18]), .25),
         Ell((7.7, .9, 10.6), (.85, 2.0, 2.9), .6), Cap([(7.7, .5, 8.6), (7.9, .3, 5.2)], [.8, .75], .6)]                                             # ear, long lobe
    return solid(A, o, 30., 8.)


# ---------------------------------------------------------------- colour (sRGB 0..1)
def rgb(*c): return np.array(c, F) / 255
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, m): return a + (b - a) * np.asarray(m)[..., None]
def flat(c, n): return np.broadcast_to(np.asarray(c, F), (n, 3)).copy()
def shade(c, m): return c * np.asarray(m)[..., None]
def line(d, w, soft): return 1 - ss(w - soft, w + soft, np.abs(d))


def metal(h, base, dark, high):            # h 0..1: recess to crest
    c = mix(flat(dark, len(h)), base, ss(0, .55, h)); return mix(c, high, ss(.72, 1.05, h) * .7)


def flower(u, v, r, petals=8):             # distance from the middle (rim = 1) and height 0..1 of a round flower
    q = np.hypot(u, v) / r; t = np.arctan2(v, u); rim = .72 + .28 * np.abs(np.cos(t * petals / 2)) ** .7; return q, (q < rim) * (1 - .55 * (q / rim) ** 2) * (1 - .5 * line(np.sin(t * petals / 2), .09, .09) * (q > .3))


def feathers(u, v, du, dv):                # overlapping feathers hanging down, v grows towards the tips. Returns height 0..1, place along, place across, a random number
    base = np.floor(v / dv); H, A, C, G = (np.zeros(u.shape, F) for _ in range(4)); done = np.zeros(u.shape, bool)
    for k in (-1, 0, 1):
        j = base + k; off = np.where(j % 2 == 0, 0, .5); i = np.floor(u / du + off); x = (u / du + off) % 1 - .5; y = (v - j * dv) / dv
        w = .53 * np.sqrt(np.clip(1 - np.clip(y - .55, 0, 2) ** 2 / .8, 0, 1)); hit = (np.abs(x) < w) & (y > -.6) & ~done
        H[hit] = (.35 + .5 * np.clip(y, 0, 1.4) / 1.4 + .15 * (1 - np.abs(x) / .53))[hit]; A[hit] = np.clip((y + .1) / 1.55, 0, 1)[hit]; C[hit] = x[hit]; G[hit] = ((np.sin(i * 12.99 + j * 78.23) * 43758.5) % 1)[hit]; done |= hit
    return H, A, C, G


def paint_face(Q, E, skin, hair):
    """Colour of the head in head units: brows, eyes, lips, moustache, hair."""
    x, z, y = Q[:, 0], Q[:, 2], Q[:, 1]; a = np.abs(x); n = len(x); front = ss(2, -2, y); col = flat(skin, n); b, sm = E.get('brow', 0), E.get('smile', 0)
    dark, warm, hi = skin * V(.55, .42, .38), skin * V(.92, .62, .52), np.minimum(skin * 1.18, 1)
    G = lambda cx, cz, rx, rz: np.exp(-((a - cx) / rx) ** 2 - ((z - cz) / rz) ** 2) * front
    col = mix(col, warm, .45 * G(4.9, 8.8 + sm * .5, 2.0, 1.9)); col = mix(col, hi, .5 * G(0, 9.8, .6, 2.6) + .35 * G(0, 16.6, 3, 1.5) + .4 * G(4.4, 10.5, 1.5, .7))
    col = mix(col, dark, .42 * G(3.4, 13.9, 2.3, .55) + .45 * G(1.7, 12.9, .7, 1.0) + .3 * G(1.9, 9.6, .5, 1.5) + .3 * G(0, 3.0, 1.7, .45))
    col = mix(col, dark, .40 * line(a - (2.6 + (8.0 - z) * (.42 + sm * .1)), .05, .5) * ss(4.6, 5.8, z) * ss(8.8, 7.4, z) * front)
    col = mix(col, dark * .6, .85 * np.exp(-((a - .85) / .5) ** 2 - ((z - 7.55) / .28) ** 2) * (y < -8))
    t = np.clip((a - 1.9) / 3.5, 0, 1); inn = (a > 1.9) & (a < 5.4) & (y < 0); mid = 12.05 + .55 * t; sq = 1 - .28 * sm
    up = mid + 1.10 * sq * np.sin(np.pi * t ** .9).clip(0) ** .7; lo = mid - .72 * np.sin(np.pi * t).clip(0) ** .9 * (1 - .5 * sm)
    W = mix(flat(rgb(246, 240, 228), n), rgb(150, 116, 104), .7 * ss(.55, 0, up - z)); ir = np.hypot(a - 3.6, z - 12.4); I = mix(flat(rgb(40, 22, 14), n), rgb(122, 72, 34), ss(.35, .75, ir)); I = mix(I, rgb(18, 10, 8), ss(.80, .98, ir))
    I = mix(I, rgb(8, 5, 5), 1 - ss(.32, .42, ir)); W = mix(W, I, 1 - ss(.96, 1.06, ir)); W = mix(W, V(1, 1, 1), 1 - ss(.15, .26, np.hypot(a - 3.6 + .32 * np.sign(x), z - 12.85))); m = inn & (z < up) & (z > lo); col[m] = W[m]
    lid = np.where(a > 5.4, 12.6 + (a - 5.4) * .4, up); col = mix(col, rgb(24, 14, 12), line(z - lid, .17 + .16 * t, .11) * (a > 1.8) * ss(6.2, 5.6, a) * (y < 0)); col = mix(col, dark, .8 * line(z - lo, .06, .12) * inn)
    q = np.clip((a - 1.1) / 5.4, 0, 1); bz = 14.35 - b * (1 - q) * .9 + (1.75 + .9 * min(b, 0)) * np.sin(q * (1.9 - .5 * min(b, 0))) - .2 * q; bw = E.get('browW', .75) * (1 - q) ** .45 * ss(-.03, .15, q) + .03
    col = mix(col, hair, line(z - bz, bw, .18) * (a > 1.05) * (a < 6.5) * (y < 0) * (.86 + .14 * np.sin((a * 2.2 - z * 2.4) * 4)))
    q = np.clip(a / (2.7 + sm * .5), 0, 1); ml = 4.9 + sm * .8 * q ** 2 - .15 * q ** 2; ut = ml + .85 * (1 - q ** 2.2) - .2 * np.exp(-(a / .42) ** 2); lb = ml - 1.15 * (1 - q ** 2.3)
    lip = (a < 2.7 + sm * .5) & (z < ut) & (z > lb) & (y < 0); L = shade(flat(skin * V(.80, .50, .46), n), np.where(z > ml, .86, 1.08)); col[lip] = L[lip]; col = mix(col, rgb(70, 24, 22), line(z - ml, .10, .14) * (a < 2.95 + sm * .5) * front)
    if E.get('tache'):                     # moustache; curl lifts the ends
        s = E['tache']; c = E.get('curl', 0); R = 2.6 + s * 1.6; q = np.clip((a - .15) / R, 0, 1); mz = 6.65 - .3 * q - 1.2 * q ** 1.6 * (1 - .4 * c) + c * 3.9 * np.clip(q - .5, 0, 1) ** 1.3
        mw = (.42 + .22 * s) * (1 - q) ** .55 * ss(0, .1, q) + .04; col = mix(col, hair, line(z - mz, mw, .17) * (a > .12) * (a < R + .15) * (y < -3) * (.88 + .12 * np.sin(a * 9 + z * 6)))
    if E.get('beard'):                     # short beard along the jaw
        k = ss(3.9, 2.9, z - .55 * np.clip(a - 2.4, 0, 9) ** 1.05) * ss(3.5, 1.0, y) * ss(-1.6, -.3, z + y * .22 + 1.4); col = mix(col, hair, np.clip(k * E['beard'] * (.88 + .12 * np.sin(x * 7 + z * 2)), 0, 1))
    col = mix(col, hair, np.maximum(ss(17.3, 18.1, z), ss(6.3, 6.9, a) * ss(9.0, 10.2, z) * (y < 1.0) * (y > -6)) * (a < 7.6)); return mix(col, hair, ss(1.6, 2.6, y) * ss(3, 5, z) * (a < 7.8))


# ---------------------------------------------------------------- mesh
def polygons(fields, lo, hi, h):
    import openvdb as vdb
    n = [int(math.ceil((b - a) / h)) + 1 for a, b in zip(lo, hi)]; ax = [np.arange(k, dtype=F) * h + a for k, a in zip(n, lo)]; D = np.full(n, .05, F); B = 24
    for i in range(0, n[0], B):
        for j in range(0, n[1], B):
            for k in range(0, n[2], B):
                g = [a[s:s + B] for a, s in zip(ax, (i, j, k))]; P = np.stack(np.meshgrid(*g, indexing='ij'), -1).reshape(-1, 3)
                D[i:i + B, j:j + B, k:k + B] = np.min(list(fields(P).values()), 0).reshape([len(q) for q in g])
    D[:, :, ax[2] < 0] = .05; g = vdb.FloatGrid(.05); g.copyFromArray(np.clip(D, -.05, .05)); p, t, q = g.convertToPolygons(0.0, 0.0); p = p * h + np.array(lo)
    f = np.vstack([t.reshape(-1, 3), q[:, [0, 1, 2]], q[:, [0, 2, 3]]]).astype(int); a, b, c = (p[f[:, i]] for i in range(3))
    if (np.cross(a, b) * c).sum() < 0: f = f[:, ::-1]                       # outside out: the volume must be positive
    return p, f.tolist()


def gradient(fun, P, e):
    o = np.eye(3, dtype=F) * e; return np.stack([fun(P + o[i]) - fun(P - o[i]) for i in range(3)], 1)


def add_mesh(name, v, f, mat):
    me = bpy.data.meshes.new(name); me.from_pydata(np.asarray(v, float).tolist(), [], f); me.validate(); me.materials.append(mat); ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob); return ob


def only(ob): bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob


def coords(ob): co = np.empty(len(ob.data.vertices) * 3, F); ob.data.vertices.foreach_get('co', co); return co.reshape(-1, 3)


def build(name, here, fields, paint, sheets, keep, dens, top, box=((-.40, -.30, -.012), (.40, .26, 1.05)), step=.0036):
    """fields(P) -> {material: distance}; paint(name, P, N, D) -> colour; sheets: [(points[r][c], colour(s, t, P), texture density)];
    keep(P) 0..1 where triangles matter; dens(P) texture density factor; top: names of the materials that count for the height."""
    t0 = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); mat = bpy.data.materials.new(name); mat.use_nodes = True
    solidf = lambda P: np.min(list(fields(P).values()), 0)
    v, f = polygons(fields, *box, step); ob = add_mesh(name, v, f, mat); extra = sum(2 * (len(s[0]) - 1) * (len(s[0][0]) - 1) for s in sheets); want = BUDGET - extra - 4
    only(ob); lumps(ob); n0 = len(ob.data.polygons)
    for goal, weighted in ((want * 6, 0), (want, 1)):
        for _ in range(4):
            now = len(ob.data.polygons)
            if now <= goal: break
            m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = (goal - .5) / now; m.use_collapse_triangulate = True
            if weighted:
                ob.vertex_groups.clear(); vg = ob.vertex_groups.new(name='k'); w = 1 - np.round(np.clip(keep(coords(ob)), 0, 1) * 10) / 10
                for q in np.unique(w): vg.add(np.nonzero(w == q)[0].tolist(), float(q), 'REPLACE')
                m.vertex_group = 'k'; m.vertex_group_factor = 1.0
            bpy.ops.object.modifier_apply(modifier='d')
    print('MESH', n0, '->', len(ob.data.polygons), '+ sheets', extra, round(time.time() - t0), 's'); co = coords(ob).copy()
    for _ in range(2):                     # pull the corners back on to the fine shape
        g = gradient(solidf, co, .002); g /= norm(g)[:, None] + 1e-9; co -= g * np.clip(solidf(co), -.004, .004)[:, None]
    T = np.array([tuple(p.vertices) for p in ob.data.polygons]); ed = np.array([tuple(e.vertices) for e in ob.data.edges])
    for turn in range(40):                 # small folds left in the face by the reduction: relax the corners until every triangle looks outwards
        q = co[T]; m = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); g = gradient(solidf, q.mean(1), .003); bad = ((m * g).sum(1) < .12 * norm(m) * norm(g)) & (dens(q.mean(1)) > 2)
        if turn == 0: first = int(bad.sum())
        if not bad.any(): break
        i = np.unique(T[bad]); s = np.zeros_like(co); c = np.zeros(len(co), F)
        for a, b in ((0, 1), (1, 0)): np.add.at(s, ed[:, a], co[ed[:, b]]); np.add.at(c, ed[:, a], 1)
        co[i] = co[i] * .5 + s[i] / np.maximum(c[i], 1)[:, None] * .5
    print('FOLDS', first, '->', int(bad.sum())); co[:, 2] = np.maximum(co[:, 2], 0); ob.data.vertices.foreach_set('co', co.ravel()); only(ob)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=rad(72), island_margin=.002, area_weight=.4); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    me = ob.data; verts = [tuple(q) for q in co]; tri = [tuple(p.vertices) for p in me.polygons]; uv = np.empty(len(me.loops) * 2, F); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 3, 2).copy()
    one = {}; [one.setdefault(tuple(sorted(t)), i) for i, t in enumerate(tri)]; one = sorted(one.values()); tri = [tri[i] for i in one]; uv = uv[one]          # reducing can leave two faces on the same corners
    P3 = co[np.array(tri)]; ar3 = norm(np.cross(P3[:, 1] - P3[:, 0], P3[:, 2] - P3[:, 0])); e = uv[:, 1:] - uv[:, :1]; ar2 = np.abs(e[:, 0, 0] * e[:, 1, 1] - e[:, 0, 1] * e[:, 1, 0]); uv *= math.sqrt(ar3.sum() / max(ar2.sum(), 1e-9))
    boxes, st, par, seen, groups = [], [None] * len(tri), list(range(len(tri))), {}, {}                  # islands, each with its own scale
    def root(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    for i, t in enumerate(tri):
        for k in range(3): par[root(i)] = root(seen.setdefault((t[k], round(float(uv[i, k, 0]), 4), round(float(uv[i, k, 1]), 4)), i))
    for i in range(len(tri)): groups.setdefault(root(i), []).append(i)
    de = dens(P3.mean(1))
    for ids in groups.values(): ids = np.array(ids); boxes.append((ids, *tight(uv[ids] * float(np.average(de[ids], weights=ar3[ids] + 1e-9)))))
    sid = [-1] * len(tri)
    for k, (G, _, scale) in enumerate(sheets):
        G = np.array(G, F); R, C = G.shape[:2]; o = len(verts); verts += [tuple(q) for q in G.reshape(-1, 3)]; ids, q = [], []
        su = np.r_[0, np.cumsum(np.linalg.norm(np.diff(G, axis=1), axis=2).mean(0))]; tv = np.r_[0, np.cumsum(np.linalg.norm(np.diff(G, axis=0), axis=2).mean(1))]
        for r in range(R - 1):
            for c in range(C - 1):
                for tr in (((r, c), (r + 1, c), (r + 1, c + 1)), ((r, c), (r + 1, c + 1), (r, c + 1))):
                    a = [o + i * C + j for i, j in tr]; p = [np.array(verts[i]) for i in a]
                    if np.linalg.norm(np.cross(p[1] - p[0], p[2] - p[0])) < 1e-8: continue
                    ids.append(len(tri)); tri.append(tuple(a)); q.append([(su[j] * scale, tv[i] * scale) for i, j in tr]); st.append([(su[j] / su[-1], tv[i] / tv[-1]) for i, j in tr]); sid.append(k)
        boxes.append((np.array(ids), *tight(np.array(q, F))))
    UV, ppu = pack(boxes, len(tri)); print('TRIS', len(tri), 'islands', len(boxes), 'px per unit', round(ppu)); verts = np.array(verts, F); tri = np.array(tri); sid = np.array(sid)
    col = texels(fields, solidf, paint, sheets, verts, tri, UV, sid, st)
    D = fields(co); own = np.array(list(D))[np.argmin(list(D.values()), 0)]; k = 1 / co[np.isin(own, top), 2].max(); print('SCALE', round(float(k), 4))
    N = np.zeros_like(verts); fn = np.cross(verts[tri[:, 1]] - verts[tri[:, 0]], verts[tri[:, 2]] - verts[tri[:, 0]])
    for c in range(3): np.add.at(N, tri[:, c], fn)
    N /= norm(N)[:, None] + 1e-12; nb = len(co); g = gradient(solidf, co, .005); g /= norm(g)[:, None] + 1e-9; ok = np.nonzero((g * N[:nb]).sum(1) > .3)[0]; N[ok] = g[ok] * .7 + N[ok] * .3; N /= norm(N)[:, None] + 1e-12
    bpy.data.objects.remove(ob); ob = add_mesh(name, verts * k, tri.tolist(), mat); me = ob.data
    if len(me.polygons) != len(tri): raise SystemExit('triangles lost in validate')
    me.uv_layers.new(name='UVMap').data.foreach_set('uv', UV.astype('f4').ravel()); me.shade_smooth(); me.normals_split_custom_set_from_vertices(N.astype(float).tolist())
    img = bpy.data.images.new(name, TEX, TEX, alpha=False); px = np.ones((TEX, TEX, 4), 'f4'); px[..., :3] = np.clip(col, 0, 1); img.pixels.foreach_set(px.ravel()); img.update(); img.pack()
    nt = mat.node_tree; tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = img; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .75; b.inputs['Metallic'].default_value = 0; nt.links.new(tex.outputs['Color'], b.inputs['Base Color'])
    only(ob); out = os.path.join(here, 'model.glb'); bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_image_format='JPEG', export_image_quality=88, export_yup=True, export_animations=False)
    print('GLB', os.path.getsize(out), 'bytes', round(time.time() - t0), 's')


def lumps(ob):                             # drop loose crumbs
    import bmesh
    bm = bmesh.new(); bm.from_mesh(ob.data); left = set(bm.verts); drop = []
    while left:
        s = [left.pop()]; part = list(s)
        while s:
            for e in s.pop().link_edges:
                for q in e.verts:
                    if q in left: left.discard(q); s.append(q); part.append(q)
        if len(part) < 300: drop += part
    bmesh.ops.delete(bm, geom=drop, context='VERTS'); bm.to_mesh(ob.data); bm.free()


def tight(q):                              # turn an island to its smallest box, lying down; returns the corners and the size
    p = q.reshape(-1, 2); best = None
    for a in np.linspace(0, math.pi / 2, 24, endpoint=False):
        r = p @ np.array([[math.cos(a), -math.sin(a)], [math.sin(a), math.cos(a)]], F); s = np.ptp(r, 0)
        if best is None or s[0] * s[1] < best[0]: best = (s[0] * s[1], r - r.min(0), s)
    r, s = best[1], best[2]
    if s[1] > s[0]: r = np.stack([r[:, 1], s[0] - r[:, 0]], 1); s = s[::-1]
    return r.reshape(q.shape), s


def pack(boxes, n):                        # skyline packing at the largest scale that fits
    pad = 2; order = sorted(range(len(boxes)), key=lambda i: (-boxes[i][2][1], -boxes[i][2][0]))
    def attempt(k):
        sky = np.zeros(TEX, int); pos = {}
        for i in order:
            w, h = (int(math.ceil(e * k)) + 1 + 2 * pad for e in boxes[i][2])
            if w > TEX: return None
            win = np.lib.stride_tricks.sliding_window_view(sky, w).max(1); x = int(win.argmin()); y = int(win[x])
            if y + h > TEX: return None
            pos[i] = (x, y); sky[x:x + w] = y + h
        return pos
    lo, hi = 50., 4000.
    for _ in range(18):
        m = (lo + hi) / 2
        if attempt(m): lo = m
        else: hi = m
    pos = attempt(lo); UV = np.zeros((n, 3, 2), F)
    for i, (ids, q, s) in enumerate(boxes): UV[ids] = (q * lo + pad + .5 + np.array(pos[i])) / TEX
    return UV, lo


# ---------------------------------------------------------------- texture
def texels(fields, solidf, paint, sheets, verts, tri, UV, sid, st):
    SS = 1 if DRAFT else 2; N = TEX * SS; own = np.full((N, N), -1, int); out = np.full((N, N), 1e9, F); bar = np.zeros((N, N, 3), F); p2 = UV * N - .5; reach = 2.5 * SS
    for i in range(len(tri)):
        a, b, c = p2[i]; x0, y0 = np.maximum(np.floor(p2[i].min(0) - reach), 0).astype(int); x1, y1 = np.minimum(np.ceil(p2[i].max(0) + reach) + 1, N).astype(int); X, Y = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1))
        det = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(det) < 1e-9: continue
        w1 = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / det; w2 = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / det
        q = np.clip(np.stack([1 - w1 - w2, w1, w2], -1), 0, 1); q /= q.sum(-1, keepdims=True); d = np.hypot(q @ p2[i][:, 0] - X, q @ p2[i][:, 1] - Y); s = (slice(y0, y1), slice(x0, x1)); m = (d < out[s]) & (d < reach); out[s][m] = d[m]; own[s][m] = i; bar[s][m] = q[m]
    yy, xx = np.nonzero(own >= 0); T = own[yy, xx]; B = bar[yy, xx]; P = np.einsum('ij,ijk->ik', B, verts[tri[T]]).astype(F); C = np.zeros((len(T), 3), F); body = np.nonzero(sid[T] < 0)[0]; body = body[np.lexsort((P[body, 0], np.floor(P[body, 2] * 40)))]
    for s in range(0, len(body), 9000):
        i = body[s:s + 9000]; p = P[i].copy()
        for e in (.002, .0012): g = gradient(solidf, p, e); g /= norm(g)[:, None] + 1e-9; p -= g * np.clip(solidf(p), -.01, .01)[:, None]
        g = gradient(solidf, p, .0011); g /= norm(g)[:, None] + 1e-9; D = fields(p); names = list(D); A = np.stack(list(D.values())); idx = A.argmin(0); c = np.zeros((len(i), 3), F)
        for k, nm in enumerate(names):
            m = idx == k
            if m.any(): c[m] = paint(nm, p[m], g[m], {q: a[m] for q, a in D.items()})
        so = np.sort(A, 0); seam = np.exp(-np.maximum(so[1] - so[0], 0) / .0011) * .38
        C[i] = light(c, g, occlusion(solidf, p, g)) * (1 - seam)[:, None]
    for k, sh in enumerate(sheets):
        i = np.nonzero(sid[T] == k)[0]
        if not len(i): continue
        uvs = np.einsum('ij,ijk->ik', B[i], np.array([st[t] for t in T[i]], F)); t = tri[T[i]]; g = np.cross(verts[t[:, 1]] - verts[t[:, 0]], verts[t[:, 2]] - verts[t[:, 0]]); g /= norm(g)[:, None] + 1e-9
        C[i] = light(sh[1](uvs[:, 0], uvs[:, 1], P[i]), g * .3, np.maximum(occlusion(solidf, P[i], g), occlusion(solidf, P[i], -g)))
    img = np.zeros((N, N, 3), F); img[yy, xx] = C; hit = (own >= 0).reshape(TEX, SS, TEX, SS).sum((1, 3)); im = img.reshape(TEX, SS, TEX, SS, 3).sum((1, 3)) / np.maximum(hit, 1)[..., None]; im[hit == 0] = im[hit > 0].mean(0); return im


def occlusion(f, p, n):
    a = 0
    for h, w in ((.006, .9), (.015, .75), (.035, .55)): a = a + w * np.clip((h - f(p + n * h)) / h, 0, 1)
    return np.clip(1 - .62 * a, 0, 1)


def light(c, n, ao):                       # soft light from above and in front, warm shadows
    k = .90 + .13 * n[:, 2] - .09 * n[:, 1]; return c * (V(.42, .33, .33) * (1 - ao)[:, None] + ao[:, None]) * k[:, None]


# ---------------------------------------------------------------- grids for thin things
def band(path, wdir, cols=3, bulge=0.0, n=14):
    """Cloth band. path rows: x, y, z, width; wdir rows: direction of the width along the way."""
    c = curve(path, n); w = curve([list(q) for q in wdir], n) if len(wdir) > 1 else np.repeat(np.array(wdir, float), n, 0); d = np.gradient(c[:, :3], axis=0); G = []
    for i in range(n):
        t = d[i] / np.linalg.norm(d[i]); a = w[i] - t * (w[i] @ t); a /= np.linalg.norm(a); b = np.cross(t, a); G.append([c[i, :3] + a * c[i, 3] / 2 * f + b * bulge * c[i, 3] * (1 - f * f) for f in np.linspace(-1, 1, cols)])
    return np.array(G)


def rope(path, sides=5, n=20, bump=0.0):   # path rows: x, y, z, radius
    c = curve(path, n); d = np.gradient(c[:, :3], axis=0); G = []; h = np.array([0, 1, .15])
    for i in range(n):
        t = d[i] / np.linalg.norm(d[i]); a = np.cross(t, h); a /= np.linalg.norm(a); b = np.cross(t, a); r = c[i, 3] * (1 + bump * (-1) ** i); G.append([c[i, :3] + r * (a * math.cos(q) + b * math.sin(q)) for q in np.linspace(0, 2 * math.pi, sides + 1)])
    return np.array(G)


# ---------------------------------------------------------------- dress shared by the three (each gives its own sizes and colours)
def dhoti(P, J, b, hem, grow=.012, fold=.0022, rays=20, low=1.0, fill=.045):
    """Cloth round both legs, folds sweeping down from the knot in front (and behind). hem: height, or a function of P. Returns distance and fold wave."""
    hip = V(*J['hip']); o = [Ell(hip, (.100 * b + grow, .076 * b + grow, .074), .05)]
    for s in 'LR':
        H, K, A = (V(*J[k + s]) for k in ('hp', 'kn', 'an')); M = K + (A - K) * .75
        o.append(Cap([H, (H + K) / 2, K, M], [.068 * b + grow, .066 * b + grow, .055 * b + grow, (.054 * b + grow) * low], .05))
    K = (V(*J['knL']) + V(*J['knR'])) / 2
    if fill: o.append(Cap([hip - V(0, 0, .03), K, K - V(0, 0, .12)], [fill, fill, fill * 1.1], .05))
    d = solid(P, o); q = P - hip - V(0, 0, .035); u = np.abs(q[:, 0]); r = np.hypot(u, q[:, 2]); a = np.arctan2(u, -q[:, 2] + .012)
    w = np.sin(a * rays + r * 16 + 1.1 * np.sin(a * 7 + r * 9 + np.where(q[:, 0] > 0, 1.7, 0))); d = d - fold * w * ss(.02, .09, r)
    return np.maximum(d, (hem(P) if callable(hem) else hem) - P[:, 2]), w * ss(.02, .09, r)


def panel(x, pts, cols=5):                 # pleated cloth hanging in front of the belt. pts: x offset, y, z, width
    G = band([(x + a, b, c, w) for a, b, c, w in pts], [(1, 0, 0)], cols, 0, len(pts)); G[:, 1::2, 1] += .006; G[-1, 1::2, 2] += .010; G[:, [0, -1], 1] += .004; return G


def pleats(base, dark, high, trim, gold, n=7, hem=.12):            # colour of such a panel
    def col(s, t, P): w = np.cos((s - .5) * np.pi * 2 * n / 2 * 1.0); c = cloth(w, base, dark, high); c = mix(c, trim, (t > 1 - hem) * .95); return mix(c, gold(.6 + .3 * w), np.maximum(line(t - 1 + hem, .010, .004), line(t - .975, .012, .004)))
    return col


def slab(base, t, *lim): return np.max([base - t, *lim], 0)      # a layer of thickness t on another shape, within the limits (inside is negative)


def ring(P, a, b, f, r, w, t):             # band round a limb: at fraction f from a to b, limb radius r, half width w, thickness t
    a, b = V(*a), V(*b); c = a + (b - a) * f; n = unit(b - a); q = P - c; h = q @ n; e = norm(q - h[:, None] * n)
    return smax(e - r - t, np.abs(h) - w, .003)


def angle(P, a, b, ref=(0, -1, 0)):        # angle round the axis a-b, 0 at the front
    a, b = V(*a), V(*b); n = unit(b - a); q = P - a; u = V(*ref); u = unit(u - n * (u @ n)); v = np.cross(n, u); return np.arctan2(q @ v, q @ u)


def cloth(w, base, dark, high, k=1.0):     # colour of folded cloth from the fold wave -1..1
    return mix(mix(flat(base * (1 - k) + dark * k, len(w)), base, ss(-1, .1, w)), high, ss(.5, 1, w) * .4 * k)


def wound(Q, lift=0.0, pitch=2.3): return np.sin(Q[:, 2] * pitch + np.abs(Q[:, 0]) * (.9 + lift) - Q[:, 1] * .35)     # windings of a turban, head units
