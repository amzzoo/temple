"""Three guardian kings of one family (#698): the same body, pose rules and armour layers; colours, head and what they hold differ.
Run by ../<key>/build.py, which defines K and HERE. Sources and what is our own design: docs/sutra/figures/kings-models.md

  blender -b --factory-startup -P art/figures/<key>/build.py [-- --grey --noao]   -> model.glb
"""
SKIN, HAIR = rgb(*K['skin']), rgb(*K.get('hair', (30, 24, 24)))
C1, C2, C3 = (rgb(*K[k]) for k in ('c1', 'c2', 'c3'))    # main cloth, border, sash and scarf
GOLD, GOLD_D, GOLD_H = rgb(190, 138, 58), rgb(84, 48, 20), rgb(244, 212, 134)
RED, BLUE, GREEN = rgb(158, 44, 34), rgb(34, 72, 112), rgb(40, 108, 84)
W_ = K['weight']                              # +1: he stands on his left leg, -1: on his right


# ===== paint
def dk(c, k=.45): return np.asarray(c) * k
def lt(c, k=.35): return np.asarray(c) + (1 - np.asarray(c)) * k
def cells(i, j): return (np.sin(i * 12.99 + j * 78.23) * 43758.5) % 1


def rings(c, u, v, d=2.3):                    # chain mail: white ground, black circles
    h = np.zeros(u.shape)
    for ox, oy in ((0, 0), (.5, .5)):
        x, y = ((u / d + ox) % 1 - .5) * d, ((v / d + oy) % 1 - .5) * d; h = np.maximum(h, line(np.hypot(x, y) - d * .36, d * .09, d * .07))
    return mix(mix(flat(rgb(214, 210, 200), h), rgb(170, 168, 164), .5 * np.sin(v * .35) ** 2), rgb(38, 38, 44), h * .85)


def plates(c, u, v, base, du=3.0, dv=5.0, rim=None):   # oblong lamellae with lacing holes, upper row over the lower
    j = np.floor(v / dv); i = np.floor(u / du); x, y = (u / du) % 1 - .5, (v / dv) % 1
    h = np.minimum(ss(.5, .40, np.abs(x)), ss(1, .90, y)) * (.55 + .45 * y); tone = .86 + .28 * cells(i, j)
    col = shade(mix(flat(dk(base, .25), u), base, ss(0, .6, h)), tone); col = mix(col, lt(base, .45), .45 * line(x + .25, .05, .08) * ss(.1, .5, y))
    col = mix(col, rim if rim is not None else GOLD, .8 * (1 - ss(.10, .17, np.hypot(np.abs(x) - .2, (y - .3) * dv / du))))
    return shade(col, 1 - .35 * np.exp(-y * 7))


def rounds(c, u, v, a, b, du=3.4, dv=2.7):    # round-edged scales, every third row in the second colour
    h = scales(u, v, du, dv); j = np.floor(v / dv); i = np.floor(u / du + (j % 2) * .5)
    base = np.where(((np.floor((v - dv * .5) / dv)) % 3 == 2)[..., None], b, a); col = shade(mix(flat(dk(a, .2), u), base, ss(.02, .4, h)), .84 + .3 * cells(i, j))
    return mix(col, lt(base, .5), ss(.8, 1, h) * .35)


def armour(c, u, v, part):                    # part: body, skirt, shoulder
    s = K['armour']
    if s == 'mail': return rings(c, u, v) if part == 'body' else plates(c, u, v, rgb(196, 150, 78), rim=rgb(120, 34, 26))
    if s == 'lacquer': return plates(c, u, v, rgb(126, 30, 26), 3.2, 4.6)
    y, q = rgb(206, 156, 64), rgb(158, 42, 32); return rounds(c, u, v, y, y) if part != 'skirt' else np.where((c.T > c.part.tv[2] + .01)[..., None], rounds(c, u, v, q, q), rounds(c, u, v, y, y))


def edged(c, col, base, w=3.0, per=None):     # ornamented border along the lower edge
    e = c.h - c.D; b = band(col, c, e, 0, w, base, c.U, per); m = e < w + .5; col[m] = b[m]; return col


def p_gold(c): return metal(.62 + .2 * np.sin(c.T * np.pi))


def p_torso(c):
    x, z = c.X, c.Z; a = np.abs(x); front = c.Y < 0; s = K['armour']; col = armour(c, c.U, c.D, 'body')
    r = np.hypot(a - 10.2, z - 140); th = np.arctan2(z - 140, a - 10.2)
    if s == 'mail':                           # two breast discs, a scarlet strap between
        b = band(col, c, x + 2.6, 0, 5.2, RED, z, 7); m = front & (a < 3.1); col[m] = b[m]
        b = band(col, c, z - 128.5, 0, 3.4, rgb(204, 98, 38), x, 6); m = front & (np.abs(z - 130.2) < 2.2); col[m] = b[m]
        P = disc(col, c, r, 7.6, GREEN, th); m = front & (r < 8.6); col[m] = P[m]; q = front & (np.abs(r / 7.6 - .62) < .05); col[q] = rgb(204, 98, 38)
    elif s == 'lacquer':                      # broad leather shoulder straps with gold studs, one plate on the chest
        m = (np.abs(a - 12.5) < 4.2) & (z > 131); L = shade(flat(rgb(74, 44, 30), x), .8 + .3 * np.cos((a - 12.5) * .5))
        L = mix(L, GOLD, line(np.abs(a - 12.5) - 3.7, .35, .15)); L = jewel(L, np.hypot(a - 12.5, (z % 6) - 3), .8, GOLD); col[m] = L[m]
        b = band(col, c, z - 127.6, 0, 4.2, BLUE, c.U, 7); m = np.abs(z - 129.7) < 2.6; col[m] = b[m]
        P = disc(col, c, np.hypot(x, z - 137.5), 6.2, RED, np.arctan2(z - 137.5, x)); m = front & (np.hypot(x, z - 137.5) < 7); col[m] = P[m]
    else:                                     # a strap across the chest carrying two ornamented metal discs
        b = band(col, c, z - 136.6, 0, 5.4, rgb(70, 40, 28), c.U, 8, gold=.6); m = np.abs(z - 139.3) < 3.1; col[m] = b[m]
        P = disc(col, c, r, 7.8, rgb(96, 104, 112), th); m = front & (r < 8.7); col[m] = P[m]
    b = band(col, c, z - 119.6, 0, 2.6, C2, c.U, 5); m = np.abs(z - 120.9) < 1.7; col[m] = b[m]
    return shade(col, 1 - .22 * np.exp(-((z - 130.5) / 3.5) ** 2) * front)       # shadow under the chest


def p_belt(c):
    base = rgb(40, 32, 32) if K['armour'] == 'round' else RED if K['armour'] == 'mail' else BLUE
    col = band(flat(base, c.S), c, c.D, 0, c.h, base, c.U, 7, gold=.8); x = (c.U / 7.6) % 1 - .5
    return jewel(col, np.hypot(x * 7.6, c.D - c.h / 2), 1.5, np.where((np.floor(c.U / 7.6) % 2 == 0)[..., None], GREEN, C3))


def p_boss(c):                                # the round belly plate: a beast's face with eyes and fangs
    ang, r = c.S * 2 * np.pi, c.T; x, z = np.sin(ang) * r, -np.cos(ang) * r; a = np.abs(x)
    col = metal(.5 + .25 * np.cos(ang * 14) * ss(.62, .75, r)); m = r < .62; col[m] = metal(.55 + .25 * np.cos(a * 9) * np.cos(z * 7))[m]; col = shade(col, 1 - .55 * line(r - .64, .03, .04))
    e = np.hypot((a - .24) / 1.25, z - .10 - (a - .24) * .35); col = mix(col, GOLD_D, 1 - ss(.12, .17, e)); col = mix(col, rgb(196, 120, 40), 1 - ss(.07, .1, e))
    col = mix(col, rgb(20, 10, 10), 1 - ss(.04, .055, np.hypot(a - .23, z - .11))); col = mix(col, GOLD_H, line(z - .24 - a * .35, .05, .03) * (a > .06) * (a < .48))
    col = mix(col, GOLD_D * .7, line(z + .28 + a * .15, .08, .03) * (a < .36)); return mix(col, rgb(232, 206, 150), line(a - .2, .035, .02) * line(z + .30, .08, .02))


def p_coat(c):
    tv = c.part.tv; low = c.T > (tv[2] + tv[3]) / 2; col = armour(c, c.U, c.D, 'skirt'); d = c.D - c.h * tv[2]
    b = band(col, c, d, -3.2, 0, C2, c.U); m = (d > -3.7) & (d < .2); col[m] = b[m]
    col = shade(col, 1 - .45 * ((d > 0) * np.exp(-np.clip(d, 0, 99) / 2.2)))
    side = np.minimum(c.S, 1 - c.S) * c.w; e = np.minimum(side, c.h - c.D)
    b = band(col, c, e, 0, 3.8, C1, np.where(side < c.h - c.D, c.D, c.U)); m = (e < 4.4) & low; col[m] = b[m]
    return shade(col, .90 + .16 * np.cos(c.S * np.pi * 12) * ss(.45, 1, c.T))


def p_under(c): return edged(c, folds(c, C1, dk(C1), lt(C1, .2), 11), C2, 4.2)


def p_flap(c):                                # hip flaps
    base = rgb(*K['flap']); col = shade(flat(base, c.S), .85 + .2 * np.cos((c.S - .5) * 5)); e = np.minimum(np.minimum(c.S, 1 - c.S) * c.w, c.h - c.D)
    col = mix(col, GOLD, .8 * vine(c.D - c.h * .5, c.U, 9, 6) * (np.abs(c.U) < 4)); return band(col, c, e, 0, 1.7, C2, c.D, 4, gold=.45)


def p_sash(c):
    e = np.minimum(np.minimum(c.S, 1 - c.S) * c.w, c.h - c.D); k = .5 + .5 * np.sin(c.S * 14)
    col = mix(flat(C3, k), dk(C3, .55), k * .6); col = mix(col, GOLD, .7 * vine(c.D, c.U, 9, 5)); return band(col, c, e, 0, 1.0, C3, c.D, 3, gold=.4)


def p_trouser(c):
    k = np.abs(np.sin(c.S * np.pi * 6 + .9 * np.sin(c.T * 4))); col = mix(flat(rgb(168, 160, 150), k), rgb(230, 224, 208), ss(.05, .7, k)); return shade(col, 1 - .3 * ss(.72, 1, c.T))


def plate(c, h): return metal(h, c.light(h, .2)) if K['armour'] != 'lacquer' else shade(mix(flat(rgb(36, 30, 32), h), rgb(120, 104, 92), ss(.55, 1.1, h)), c.light(h, .25))


def p_greave(c):
    u = (c.S - .5) * c.w; h = .56 + .30 * np.exp(-(u / 1.2) ** 2) + .1 * np.cos(u * .9); h = np.clip(h + vine(c.D, np.abs(u) - 4.2, 9, 5) * .35 - .1, 0, 1); col = plate(c, h)
    return band(band(col, c, c.D, 0, 2.8, C1, c.U), c, c.D, c.h - 2.2, c.h, C2, c.U, 5)


def p_boot(c):
    u = (c.S - .5) * c.w; v = vine(c.D, np.abs(u) - 3.5, 7, 4) * (np.abs(c.S - .5) < .3); h = np.clip(.60 + .12 * np.cos(c.S * np.pi * 6) + .3 * v, 0, 1); col = plate(c, h)
    col[c.T > .88] = rgb(70, 38, 26); return shade(col, 1 - .4 * line(c.T - .875, .012, .01))


def p_sleeve(c): return edged(c, folds(c, C1, dk(C1), lt(C1, .2), 6), C2, 2.2, per=5)


def p_vambrace(c):
    h = np.clip(.52 + .15 * np.cos(c.S * np.pi * 8) + .35 * vine(c.D, ((c.U + 50) % 6) - 3, 6, 5), 0, 1); col = plate(c, h)
    return band(band(col, c, c.D, 0, 2.0, C1, c.U, 4), c, c.D, c.h - 1.7, c.h, C1, c.U, 4)


def p_pauldron(c):                            # layered shoulder guard, a gold ridge at each layer
    col = armour(c, c.U, c.D, 'shoulder'); q = (c.T * 3) % 1; col = shade(col, .72 + .4 * q)
    for t in (.36, .68): col = mix(col, GOLD_H * .9, line(c.T - t, .018, .012)); col = shade(col, 1 - .4 * line(c.T - t - .04, .02, .02))
    m = c.T < .14; col[m] = metal(.6 + .3 * np.cos(c.S * np.pi * 16))[m]; return edged(c, col, C2, 2.6)


def p_collar(c):
    kind = K['collar']; base = {'jewel': BLUE, 'strap': RED, 'mail': rgb(120, 112, 100)}[kind]
    col = band(flat(base, c.S), c, c.D, 0, c.h, base, c.U, 8, gold=.7); x = (c.U / 6.4) % 1 - .5
    if kind == 'jewel': col = jewel(col, np.hypot(x * 6.4, c.D - c.h * .52), 1.6, np.where((np.floor(c.U / 6.4) % 2 == 0)[..., None], rgb(204, 98, 38), GREEN))
    return shade(col, 1 - .4 * ss(.25, 0, c.T))


def p_ribbon(c):
    k = .5 + .5 * np.sin(c.S * 8 + c.T * 11 + 1.5 * np.sin(c.T * 7)); col = mix(mix(flat(dk(C3, .5), k), C3, ss(0, .7, k)), lt(C3, .3), ss(.8, 1, k) * .5)
    e = np.minimum(np.minimum(c.S, 1 - c.S) * c.w, c.h - c.D); return mix(col, GOLD, line(e - .5, .4))


def p_streamer(c): k = .5 + .5 * np.sin(c.S * 8 + c.T * 9); return mix(flat(rgb(200, 194, 186), k), rgb(244, 240, 230), ss(0, .7, k))
def p_skin(c): return shade(flat(SKIN, c.S), .92 + .1 * np.cos(c.S * 6.283))


def p_finger(c):
    col = shade(flat(SKIN, c.S), 1 - .22 * (line(c.T - .34, .02, .03) + line(c.T - .64, .02, .03))); col = mix(col, SKIN * rgb(255, 190, 170), ss(.8, 1, c.T) * .5)
    m = (np.abs(c.S - .5) < .085) & (c.T > .80) & (c.T < .93); col[m] = lt(SKIN, .25); return col


def p_neck(c): return shade(flat(SKIN, c.S), .80 + .12 * np.cos((c.S - .5) * 6.283) - .12 * line(c.T - .45, .02, .06))
def p_hair(c): k = .5 + .5 * np.sin(c.S * 95 + 2 * np.sin(c.T * 3)); return mix(flat(HAIR, k), HAIR + .14, k * .5)
def p_ear(c): r = np.hypot((c.S - .5) * 2, (c.T - .38) * 2.3); return mix(flat(SKIN, r), dk(SKIN, .62), (1 - ss(.35, .75, r)) * .75)


HK, HZ, HY = 1.12, 155.2, 0.5                 # the head is drawn in its own larger units, see head()


def p_face(c):
    x, z = c.X / HK, (c.Z - HZ) / HK; a = np.abs(x); col = flat(SKIN, x); warm, dark, hi = SKIN * rgb(255, 178, 158), SKIN * rgb(132, 96, 88), np.clip(SKIN * 1.14, 0, 1)
    G = lambda cx, cz, rx, rz: np.exp(-((a - cx) / rx) ** 2 - ((z - cz) / rz) ** 2)
    put = lambda colour, m: mix(col, colour, np.clip(m, 0, 1))
    col = put(warm, .45 * G(4.6, 8.4, 2.0, 1.8) + .35 * G(0, 8.4, 1.0, 1.0))
    col = put(dark, .30 * ss(4.4, 7.4, a) + .35 * G(5.9, 13.6, 1.6, 2.2) + .30 * ss(8.0, 3.0, z) * ss(3.2, 6.0, a))        # the face turns away, temples, under the cheekbone
    col = put(hi, .75 * G(0, 10.2, .6, 2.6) + .45 * G(0, 16.6, 3.4, 1.4) + .6 * G(4.5, 10.3, 1.5, .8) + .4 * G(0, 2.3, 1.3, .8) + .5 * G(3.6, 15.4, 1.8, .5))
    col = put(dark, .62 * G(1.75, 12.9, .9, 1.2) + .40 * G(3.8, 13.5, 2.3, .55) + .50 * G(1.75, 9.6, .5, 1.9))                 # eye socket, side of the nose
    col = put(dark, .55 * K.get('frown', 1) * line(a - .62, .10, .28) * ss(13.4, 14.2, z) * ss(16.0, 14.8, z))                                    # the frown between the brows
    col = put(dark, .46 * line(a - (2.45 + (7.6 - z) * .55), .06, .5) * ss(4.0, 5.6, z) * ss(8.7, 7.4, z))
    col = put(dark, .85 * G(.85, 7.28, .48, .24) + .40 * G(2.1, 7.9, .28, .75) + .42 * G(0, 3.15, 1.8, .42))
    if K['beard'] == 'none': col = put(rgb(120, 100, 90), .26 * ss(6.5, 3.0, z) * ss(1.2, 3.2, np.hypot(x * .7, z - 5)))
    # eyes: long, half closed under a heavy lid, outer corner higher
    sl = K.get('slant', .8); t = np.clip((a - 1.85) / 3.75, 0, 1); inn = (a > 1.85) & (a < 5.6); mid = 11.95 + sl * t
    up = mid + .92 * np.sin(np.pi * t ** .85).clip(0) ** .75; lo = mid - .60 * np.sin(np.pi * t).clip(0) ** .9
    E = mix(flat(rgb(226, 216, 200), x), rgb(150, 116, 104), np.clip(.8 * ss(.6, 0, up - z) + .35 * ss(.7, 1, np.abs(t - .5) * 2), 0, 1))
    ir = np.hypot(a - 3.62, z - 12.30); I = mix(flat(rgb(36, 20, 14), x), rgb(98, 58, 30), ss(.3, .72, ir)); I = shade(mix(I, rgb(8, 5, 5), 1 - ss(.32, .42, ir)), 1 - .5 * ss(.7, 0, up - z)); E = mix(E, I, 1 - ss(.90, 1.0, ir))
    E = mix(E, rgb(255, 255, 255), .9 * (1 - ss(.10, .2, np.hypot(x - np.sign(x) * 3.62 + .3, z - 12.62)))); eye = inn & (z < up) & (z > lo); col[eye] = E[eye]
    k = np.clip((a - 1.8) / 4, 0, 1); lid = np.where(a > 5.6, 11.95 + sl + (a - 5.6) * .3, up)
    col = put(rgb(24, 14, 12), line(z - lid, .15 + .16 * k, .10) * (a > 1.7) * ss(6.3, 5.8, a)); col = put(dk(dark, .7), .75 * line(z - lo, .05, .1) * inn)
    col = put(dark, .75 * line(z - up - .60, .06, .16) * inn * ss(1.9, 2.8, a)); col = put(dark, .42 * line(z - lo + .85, .05, .28) * inn)
    # brows: heavy and low at the root, rising outwards
    q = np.clip((a - .95) / 5.8, 0, 1); bz = 13.45 + .5 * (1 - K.get('frown', 1)) + 2.35 * np.sin(q * 1.75) - .45 * q ** 3; bw = K.get('brow', .82) * (1 - q) ** .42 * ss(-.03, .16, q) + .02
    col = put(HAIR, line(z - bz, bw, .3) * (a > .9) * (a < 6.8) * (.86 + .14 * np.sin((a * 2.2 - z * 2.4) * 5)))
    # lips, corners down
    q = np.clip(a / 2.6, 0, 1); ml = 4.98 - .55 * q ** 2.2; ut = ml + .62 * (1 - q ** 2.2) - .20 * np.exp(-(a / .42) ** 2); lb = ml - .85 * (1 - q ** 2.4)
    L = shade(mix(flat(SKIN * rgb(222, 150, 138), x), SKIN * rgb(255, 188, 172), G(0, 4.3, 1.1, .3)), np.where(z > ml, .78, 1)); lip = (a < 2.6) & (z < ut) & (z > lb); col[lip] = L[lip]
    col = put(dk(dark, .5), line(z - ml, .08, .11) * (a < 2.9)); col = put(dark, .6 * G(2.95, 4.4, .35, .4))
    hairy = .86 + .14 * np.sin(a * 13 + z * 6 + np.sin(z * 3))
    if K['beard'] != 'none':
        full = K['beard'] == 'full'; q = np.clip((a - .15) / (3.9 if full else 3.4), 0, 1); mz = 6.45 - .3 * q - (2.2 if full else 1.2) * q ** 2; mw = (.72 if full else .40) * (1 - q) ** .5 * ss(0, .1, q) + .03
        col = put(HAIR, line(z - mz, mw, .18) * (a > .12) * (a < (4.0 if full else 3.5)) * hairy)
        if full: col = put(HAIR, np.maximum(ss(.35, .9, lb - z) * ss(4.6, 3.6, z), ss(4.4, 5.6, a + .35 * (5.5 - z).clip(0)) * ss(9.4, 7.6, z)) * hairy)
        else: col = put(HAIR, .85 * G(0, 2.9, .55, .8) * hairy)
    return mix(col, HAIR, np.maximum(ss(18.4, 19.0, z - .12 * a), ss(-.3, .25, a - 6.4 - .9 * ss(13.5, 9.5, z)) * ss(8.8, 10.2, z)))


def p_beard(c): k = .5 + .5 * np.sin(c.S * 60 + 3 * np.sin(c.T * 4 + c.S * 9)); return shade(mix(flat(HAIR, k), HAIR + .16, k * .6), 1.1 - .35 * c.T)
def p_band(c): col = band(flat(C2, c.S), c, c.D, 0, c.h, C2, c.U, 5, gold=.5); x = (c.U / 5.2 + .5) % 1 - .5; return jewel(col, np.hypot(x * 5.2, c.D - c.h / 2), 1.1, C3)


def p_leaf(c):                                # palmette: raised rim, coloured ground, gold scrolls, a jewel low in the middle
    rows = np.interp(c.T, c.part.tv, [p[-1][0] for p in c.part.half]); x = (c.S - .5) * 2 * np.maximum(rows, .01); a = np.abs(x)
    v = (1 - c.T) * c.h; e = rows - a; col = flat(rgb(*K['leaf']), x); h = np.zeros(x.shape)
    for cx, cy, r0, r1 in ((2.6, 9.5, .5, 2.0), (2.1, 5.2, .4, 1.5), (1.5, 13.6, .3, 1.2)):
        r = np.hypot(a - cx, v - cy); th = (np.arctan2(v - cy, a - cx) + 2.2) % (2 * np.pi); h = np.maximum(h, line(r - r0 - (r1 - r0) * th / (2 * np.pi), .5, .2))
    h = np.maximum(h, 1 - ss(1.15, 1.45, e)); col = mix(col, metal(np.clip(h, .45, 1), c.light(h * .5, .2)), h)
    return jewel(shade(col, 1 - .45 * line(e - 1.5, .1, .2)), np.hypot(x, v - 5.6), 1.8, rgb(*K['gem']))


def p_cap(c): return shade(flat(HAIR + .03, c.S), .8 + .5 * np.abs(np.sin(c.S * 40)))


def p_helm(c):                                # small scales between leather bands
    col = rounds(c, c.U * (1.2 - .4 * c.T), c.D, rgb(196, 146, 60), rgb(150, 100, 44), 2.7, 2.2); u = (c.S * 6) % 1; m = np.abs(u - .5) < .07; col[m] = rgb(92, 34, 26)
    return mix(col, GOLD_H, .8 * line(np.abs(u - .5) - .08, .012, .012))


def p_brim(c): return band(metal(.6 + .2 * np.cos(c.S * 40)), c, c.D, c.h * .3, c.h, rgb(120, 34, 28), c.U, 6, gold=.5)
def p_neckguard(c): return edged(c, rounds(c, c.U, c.D, rgb(196, 146, 60), rgb(164, 44, 32), 3.0, 2.5), rgb(70, 40, 28), 2.2)
def p_plume(c): k = .5 + .5 * np.sin(c.S * 22 + c.T * 5); return mix(flat(rgb(120, 22, 20), k), rgb(206, 62, 44), k)
def p_rope(c): k = .5 + .5 * np.sin((c.S + c.T * 26) * 6.283); return mix(flat(rgb(96, 14, 14), k), rgb(206, 46, 34), k)


def p_shaft(c):
    col = shade(flat(rgb(84, 36, 28), c.S), .85 + .25 * np.sin(c.S * np.pi * 2))
    for z0 in (.0, .34, .70): col[np.abs(c.T - z0 - .012) < .012] = GOLD
    return col


def p_jewel(c):                               # bright at the heart, warm rays at the point
    k = .5 + .5 * np.cos(c.S * 6.283 * 6); return mix(mix(flat(rgb(255, 214, 120), k), rgb(255, 250, 226), ss(.15, .5, c.T)), rgb(250, 170, 96), .5 * k * ss(.45, .0, c.T))


def p_grip(c): return shade(flat(rgb(70, 30, 26), c.S), .7 + .5 * np.abs(np.sin((c.T * 9 + c.S) * np.pi)))
def p_blade(c): e = np.abs((c.S * 4 + .5) % 1 - .5) * 2; col = shade(flat(rgb(188, 194, 200), e), .70 + .42 * e); return mix(col, rgb(96, 104, 112), .5 * line(e - .45, .05, .05))


# ===== pose. The body is drawn upright and then moved: hips over the standing leg and tilted, chest tilted the other way, head bowed a little
KEYS = np.array([48., 100, 118, 146, 163, 205])
SHIFT_X = np.array([.5, 5.5, 4.2, .8, 1.2, 1.2]) * W_
SHIFT_Y = np.array([0, 1.0, -1.2, -.6, -1.4, -1.4])
ROLL = np.array([1.0, 5.5, 2.0, -5.5, -3.0, -3.0]) * W_          # degrees; the standing side of the hips is high
YAW = np.array([2., 6, 1, -7, -4, -4]) * W_


def at(z, a):
    i = int(np.clip(np.searchsorted(KEYS, z) - 1, 0, len(KEYS) - 2)); t = np.clip((z - KEYS[i]) / (KEYS[i + 1] - KEYS[i]), 0, 1); t = t * t * (3 - 2 * t); return a[i] + (a[i + 1] - a[i]) * t


def bend(p):
    x, y, z = p; r, w = rad(at(z, ROLL)), rad(at(z, YAW)); x, y = x * math.cos(w) - y * math.sin(w), x * math.sin(w) + y * math.cos(w)
    return V(x * math.cos(r) + at(z, SHIFT_X), y + at(z, SHIFT_Y), z + x * math.sin(r))


def rot(p, ax, d):
    c, s = math.cos(rad(d)), math.sin(rad(d)); x, y, z = p; return V(*((x, y * c - z * s, y * s + z * c) if ax == 0 else (x * c + z * s, y, -x * s + z * c) if ax == 1 else (x * c - y * s, x * s + y * c, z)))


FIT = .83                                     # head units to body units
NECK = bend((0, 1.0, 163)) - V(0, 0, 3.0)


def head(p):                                  # bowed 6 degrees, turned to the free side
    q = (np.array(p, float) - V(0, 2.0, 157)) * V(FIT * 1.03, FIT, FIT); q = rot(rot(rot(q, 0, 6), 1, 2.5 * W_), 2, 9 * W_); return q + NECK + V(0, .6, 1.6)


def reach(S, W, l1, l2, pole):                # middle joint of a two-bone limb
    d = W - S; L = min(np.linalg.norm(d), (l1 + l2) * .995); d = d / np.linalg.norm(d); a = (l1 * l1 - l2 * l2 + L * L) / (2 * L); h = math.sqrt(max(0, l1 * l1 - a * a))
    n = np.array(pole, float); n = n - d * (n @ d); n /= np.linalg.norm(n); return S + d * a + n * h, S + d * L


def smooth(pts, n):                           # Catmull-Rom through the points, n+1 rows
    P = np.array(pts, float); P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); out = []
    for t in np.linspace(0, len(pts) - 1, n + 1):
        i = min(int(t), len(pts) - 2); f = t - i; a, b, c, d = P[i:i + 4]; out.append(.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3))
    return out


def shell(z, w, df, db, p=2.2, n=12, chest=0, y=0):    # a body section: front and back depth differ, chest adds two breast muscles
    out = []
    for i in range(n + 1):
        t = rad(90 + 360 * (i % n) / n); cx, cy = math.cos(t), math.sin(t); k = (abs(cx) ** p + abs(cy) ** p) ** (-1 / p); f = abs(math.degrees(math.atan2(cx, -cy)))
        out.append((cx * k * w, y + cy * k * (df if cy < 0 else db) * (1 + chest * math.exp(-((f - 32) / 17) ** 2) - chest * .4 * math.exp(-(f / 12) ** 2)), z))
    return out


# ===== trunk
Part('torso', [shell(156, 12, 7, 9, 2.1, y=1), shell(152, 20.5, 10, 11, 2.3, y=.6), shell(143, 25.0, 15.0, 13, 2.5, chest=.06), shell(133, 23.8, 14.6, 12.4, 2.4, chest=.05), shell(122, 20.2, 12.6, 11.4), shell(112, 18.4, 12.6, 11.4)], p_torso, 1.15, move=bend)
Part('belt', [hoop(114.6, 18.6, 12.8, 10, 0, 2.3), hoop(110.6, 20.6, 14.8, 10, 0, 2.3), hoop(105.4, 20.0, 14.4, 10, 0, 2.3)], p_belt, 1, 40, move=bend)
Part('boss', [[(math.sin(rad(45 * i)) * r, -y, 114.5 - math.cos(rad(45 * i)) * r) for i in range(9)] for r, y in ((0, 17.4), (4.8, 16.4), (7.4, 13.0))], p_boss, 1.7, 40, out=(0, -1, 0), move=bend)


def coat():                                   # open in front, the gap widens towards the hem
    rows = []; n = 14
    for z, w, d, gap, wave in ((108, 18.6, 13.4, 0, 0), (99, 22.4, 16.6, 0, .1), (89, 25.2, 19, 2, .6), (88.6, 23.6, 17.4, 2.5, .5), (74, 27.0, 20.4, 8, .8), (60, 30.4, 23.6, 15, 1.3)):
        row = []
        for i in range(n + 1):
            f = i / n; t = rad(-90 + gap + (360 - 2 * gap) * f); k = 1 + wave * .032 * math.cos(i * math.pi); hem = z == 60
            row.append((math.cos(t) * w * k, math.sin(t) * d * k, z + (4 * (i in (0, n)) - 2.0 * math.sin(f * math.pi)) * hem + (1.4 * math.cos(i * math.pi) if hem else 0)))
        rows.append(row)
    return rows


def pleats(z, w, d, a, n=18): return [(math.cos(rad(90 + 360 * i / n)) * w * (1 + a * (-1) ** i), math.sin(rad(90 + 360 * i / n)) * d * (1 + a * (-1) ** i), z + (-1) ** i * a * 16) for i in range(n + 1)]


def skirt(p):
    t = math.degrees(math.atan2(-W_ * p[0], -p[1])); f = 4.2 * math.exp(-((t - 42) / 34) ** 2) * ss(92, 52, p[2]); q = bend(p); r = math.hypot(p[0], p[1]); return q + V(p[0] / r * f, p[1] / r * f, 0)


Part('coat', coat(), p_coat, 1.05, 60, move=skirt)
Part('under', [pleats(70, 24.6, 18.4, 0), pleats(50, 29.6, 23.8, .05)], p_under, .8, 25, move=skirt)
Part('sash', strip(smooth([(0, -14.6, 107), (0, -20.6, 88), (1.2 * W_, -25, 66), (-.5 * W_, -25.8, 46)], 5), [7, 7.6, 8.4, 9, 9.4, 8], (1, 0, 0), 1.0), p_sash, 1, 60, out=(0, -1, 0), move=bend)
for o in (1, -1):                             # hip flaps over the skirt, three-lobed when K says so
    n, rows = 6, []
    for z, w, d in ((106.5, 20.4, 15.2), (93, 26.2, 20.0), (78, 28.6, 22.0)):
        rows.append([(o * math.sin(rad(38 + 74 * i / n)) * w, -math.cos(rad(38 + 74 * i / n)) * d, z - (0 if z > 80 else (3.4 * abs(math.sin(i / n * 3 * math.pi)) if K['trefoil'] else 5 * math.sin(i / n * math.pi)))) for i in range(n + 1)])
    Part('flap%d' % o, rows, p_flap, 1.1, 60, share='flap', out=(o, -.6, 0), move=skirt)

# ===== legs: the standing leg straight, the free one set out and forward with the knee bent
for o in (1, -1):
    stand = o == W_; A = V(o * (13.5 if stand else 25), 1.5 if stand else -7.5, 10); toe = rad(16 if stand else 34); H = bend((o * 9, 0, 97)); Kn, _ = reach(H, A, 45, 44, (o * (.3 if stand else 1.1), -1, 0))
    fwd, sid = V(o * math.sin(toe), -math.cos(toe), 0), V(math.cos(toe), o * math.sin(toe), 0); th, sh = lambda f: H + (Kn - H) * f, lambda f: Kn + (A - Kn) * f; back = -fwd
    m = np.array if o > 0 else (lambda P: [r[::-1] for r in P])       # so that both legs can share one rectangle
    Part('trouser%d' % o, m(tube([th(.72), sh(.06), sh(.28)], [8.4, (9.6, 9.8), (5.8, 6.2)], 8, back)), p_trouser, .8, share='trouser')
    Part('greave%d' % o, m(tube([sh(.20), sh(.42), sh(.74), sh(1.02)], [(7.2, 7.8), (7.0, 8.0), (5.3, 5.7), (6.2, 6.7)], 8, back)), p_greave, 1.05, 60, share='greave')
    rows = []
    for z, w, bk, fr, lift in ((13, 5.2, 5.4, 5.9, 0), (7.6, 6.0, 6.2, 12, .5), (2.8, 6.8, 6.8, 20.0, 2.8), (0, 6.2, 6.4, 17.0, 0)):
        row = []
        for i in range(9):
            t = 2 * math.pi * (i % 8) / 8; f, s = -math.cos(t), math.sin(t); row.append(V(A[0], A[1], z + lift * max(0, f) ** 6) + fwd * f * (fr if f > 0 else bk) - sid * (math.copysign(w * abs(s) ** .75, s) if abs(s) > 1e-6 else 0))
        rows.append(row)
    Part('boot%d' % o, m(rows), p_boot, 1, 55, share='boot')

# ===== arms and hands. Hands are drawn in their own axes: x outwards, y back to the wrist, z to the thumb
SIZE = .95


def place(G, d, back):                        # the frame of a hand whose fist holds a shaft along d
    d = np.array(d, float); d /= np.linalg.norm(d); y = np.array(back, float); y = y - d * (y @ d); y /= np.linalg.norm(y); F = np.array([np.cross(y, d), y, d]).T; return lambda p: np.array(G, float) + F @ (np.array(p, float) * SIZE)


def finger(name, pts, r, taper, mv, o, n=3):
    k = len(pts); rr = [r * (1 - (1 - taper) * i / (k - 1)) * (1.06 if i in (1, 2) else 1) for i in range(k - 1)] + [r * taper * .72]
    P = np.array(tube(pts, rr, n, (0, 0, 1), cap1=True, start=30)); Part(name, P * V(o, 1, 1), p_finger, 1.6, 180, share=name[0] + str(o), move=mv)


def fist(o, G, d, back):                      # returns the wrist
    mv = place(G, d, back); P = np.array(tube([(.9, 9.2, -2.0), (2.1, 4.8, -.8), (2.9, 1.0, 0), (2.1, -.8, 0)], [(2.2, 2.8), (2.0, 4.3), (1.7, 4.4), (1.0, 4.0)], 6, (0, -.2, 1), p=2.5)); Part('palm%d' % o, P * V(o, 1, 1), p_skin, 1.5, 70, move=mv)
    for i in range(4):
        z, q = 2.4 - 2.1 * i, (0, .25, .1, -.35)[i]; finger('f%d%d' % (i, o), [(2.7, 1.2, z), (2.3, -2.3 - q, z - .1), (-1.3, -2.6 - q, z - .25), (-2.5, .3, z - .35)], (1.18, 1.22, 1.18, 1.05)[i], .76, mv, o)
    finger('t%d' % o, [(1.9, 4.6, 1.6), (-1.6, 3.2, 3.2), (-2.7, -1.0, 3.7)], 1.35, .72, mv, o); return mv((o * .9, 9.2, -2.0))


def palm(o, G, fwd):                          # open, palm up, G is under the middle of the palm; finger tips curl
    f = np.array(fwd, float); f /= np.linalg.norm(f); F = np.array([np.cross(-f, (0, 0, 1)), -f, (0, 0, 1)]).T; mv = lambda p: np.array(G, float) + F @ ((np.array(p, float) - V(o * 1.1, -9.4, 2.7)) * SIZE)
    P = np.array(tube([(0, 0, 0), (.5, -4.3, .6), (1.2, -9.8, 1.1), (1.4, -12.4, 1.7)], [(2.7, 2.1), (4.0, 1.9), (4.4, 1.5), (4.1, 1.1)], 6, (0, .1, 1), p=2.5)); Part('palm%d' % o, P * V(o, 1, 1), p_skin, 1.5, 70, move=mv)
    for i in range(4):
        g, L, b = (.10, .02, -.05, -.13)[i], (.93, 1.0, .95, .8)[i], V(4.5 - 2.1 * i, -11.8, 1.7); finger('f%d%d' % (i, o), [b, b + V(g * 3.3, -3.4, .5) * L, b + V(g * 6, -5.8, 2.4) * L, b + V(g * 7, -6.8, 5.0) * L], 1.15, .76, mv, o)
    finger('t%d' % o, [(3.5, -4.4, 1.2), (6.7, -7.0, 2.8), (6.4, -9.6, 5.6)], 1.4, .74, mv, o); return mv((0, 0, 0))


def held(name, *a, **k): HELD.add(name); Part(name, *a, **k)


def along(G, d, prof, n):                     # a solid of revolution on the line G + t d: (t, radius)
    d = np.array(d, float); d /= np.linalg.norm(d); h = (0, 1, 0) if abs(d[2]) > .3 else (0, 0, 1); a = np.cross(d, h); a /= np.linalg.norm(a); b = np.cross(d, a); return [ring(np.array(G, float) + d * t, a * r, b * r, n) for t, r in prof]


def spear(foot, G, top):
    a = np.array(foot, float); d = np.array(G, float) - a; d /= np.linalg.norm(d)
    held('shaft', along(a, d, ((top - 32, 1.25), (4, 1.25)), 6), p_shaft, .8, 80); held('butt', along(a, d, ((10, 1.35), (7.5, 2.2), (0, .8)), 6), p_gold, 1, 40)
    held('socket', along(a, d, ((top - 25, 1.2), (top - 28, 2.6), (top - 38, 1.7)), 6), p_gold, 1, 40)
    held('blade', [ring(a + d * t, V(w, 0, 0), V(0, q, 0), 4) for t, w, q in ((top, 0, 0), (top - 9, 2.6, .9), (top - 19, 3.7, 1.1), (top - 26, 1.1, 1.0))], p_blade, 1, 20)
    held('tassel', [ring(a + d * t, V(w, 0, 0), V(0, w, 0), 6) for t, w in ((top - 33, 1.4), (top - 37, 3.4), (top - 45, 3.9))], p_plume, .8, 60); return d


def sword(G, d):                              # single edge, broad towards the point
    d = np.array(d, float); d /= np.linalg.norm(d); G = np.array(G, float); edge = V(0, -1, 0) - d * (V(0, -1, 0) @ d); edge /= np.linalg.norm(edge); side = np.cross(d, edge)
    held('grip', along(G, d, ((6, 1.2), (-7.5, 1.2)), 6), p_grip, 1, 80); held('guard', along(G, d, ((8.2, 1.6), (6.8, 4.2), (5.6, 1.4)), 6), p_gold, 1, 30); held('pommel', along(G, d, ((-6.8, 1.2), (-9, 2.5), (-11.4, 0)), 6), p_gold, 1, 40)
    held('sabre', [ring(G + d * t - edge * off, edge * w, side * min(.75, w), 4) for t, w, off in ((8, 2.1, 0), (30, 2.4, .5), (50, 3.0, 2.0), (63, 3.1, 4.0), (76, .1, 8.6))], p_blade, .9, 20)


def jewel_on(G):
    held('jewel', [hoop(G[2] + z, r, r, 8, G[1], x=G[0]) for z, r in ((17.5, 0), (13.2, 2.0), (9.2, 4.6), (5.2, 5.3), (1.6, 3.2))], p_jewel, 1.1, 180)
    held('stand', [hoop(G[2] + z, r, r, 6, G[1], x=G[0]) for z, r in ((3.2, 5.4), (1.6, 3.3), (-.2, 3.6))], p_gold, 1, 30)


def rope(G, d):                               # two loops of red cord through the fist and a hanging end
    d = np.array(d, float); d /= np.linalg.norm(d); G = np.array(G, float)
    for j, (r, h, turn) in enumerate(((9.0, 13.5, -14), (7.6, 11.5, 16))):
        ax = rot(d, 2, turn); held('rope%d' % j, tube([G + ax * (math.sin(rad(36 * i)) * r) + V(0, 0, (math.cos(rad(36 * i)) - 1) * h) for i in range(11)], [1.35] * 11, 3, np.cross(ax, (0, 0, 1))), p_rope, .8, 180, share='rope')
    held('ropeend', tube(smooth([G + d * 1.5, G + d * 5 + V(0, 0, -8), G + d * 3 + V(0, 0, -22), G + d * 6 + V(0, 0, -33)], 5), [1.3] * 5 + [2.0], 3, (0, 1, 0), cap1=True), p_rope, .8, 180)


ELBOW = {}
for o in (1, -1):
    kind, G = K['hold'][o]; G = V(*G); S = bend((o * 24, .5, 148.5)); pole = K.get('pole', {}).get(o, (o * .8, .9, -.35))
    if kind == 'spear': d = spear(K['butt'], G, K['top']); Wr = fist(o, G, d, (o * -.25, 1, -.35))
    elif kind == 'sword': d = K['blade']; sword(G, d); Wr = fist(o, G, d, (0, .25, 1))
    elif kind == 'rope': d = V(o * -.35, -1, .15); rope(G, d); Wr = fist(o, G, d, (o * .3, .6, 1))
    else: Wr = palm(o, G, (o * .25, -1, 0)); jewel_on(G)
    El, Wr2 = reach(S, Wr, 29, 26, pole); print('ARM', o, kind, 'shoulder', S.round(1), 'elbow', El.round(1), 'wrist', Wr.round(1), 'miss', round(float(np.linalg.norm(Wr - Wr2)), 2)); ELBOW[o] = El
    u, g = lambda f: S + (El - S) * f, lambda f: El + (Wr - El) * f; hint = (0, 1, 0)
    Part('pauldron%d' % o, tube([u(-.30) + V(-o * 1.0, 0, 0), u(-.06) + V(0, 0, 1.8), u(.26) + V(o * .8, 0, 1.0), u(.72)], [(2.6, 3.4), (6.8, 7.8), (8.2, 9.4), (9.2, 10.6)], 8, hint), p_pauldron, 1.05, 50, share='pauldron')
    Part('sleeve%d' % o, tube([u(.60), El, g(.36)], [6.6, (6.8, 7.2), (6.6, 7.2)], 8, (0, .8, 1)), p_sleeve, .9, 60, share='sleeve')
    Part('vambrace%d' % o, tube([g(.22), g(.5), g(1.0)], [5.4, (4.9, 5.2), (3.3, 3.7)], 8, (0, .8, 1)), p_vambrace, 1.1, 60, share='vambrace')


# ===== collar and scarf
def collar(k, n=12):
    row = []
    for i in range(n + 1):
        t = rad(90 + 360 * (i % n) / n); cx, cy = math.cos(t), math.sin(t); fr = max(0, -cy) ** 2; w, d, z = ((8.2, 7.8, 160 - 3 * fr), (13.0, 11.0, 156.6 - 5 * fr), (19.5, 14.6, 152.0 - 8.5 * fr))[k]; row.append((cx * w, cy * d + .8, z))
    return row


Part('collar', [collar(k) for k in range(3)], p_collar, 1.1, 60, out=(0, 0, 1), move=bend)
for s in (1, -1):
    E_, S = ELBOW[s], bend((s * 17, 11, 152)); z0 = E_[2]
    pts = [S, (S + E_) / 2 + V(s * 5, 10, 2), E_ + V(s * 10, 9, -4), E_ + V(s * 9, 12, -25), E_ + V(s * 4, 13, -43), E_ + V(s * 8, 11, -60), V(E_[0] + s * 19, E_[1] + 5, max(27, z0 - 78)), V(E_[0] + s * 26, E_[1] - 2, max(22, z0 - 84))]
    P = smooth(pts, 12); T_ = np.gradient(np.array(P), axis=0); wd = []
    for i, tn in enumerate(T_):               # the band turns slowly along its length
        a = rad(20 + 55 * math.sin(i * .69)); side = np.cross(tn, (0, 1, 0)); side /= np.linalg.norm(side); wd.append((side * math.cos(a) + V(0, 1, 0) * math.sin(a)) * s)
    Part('scarf%d' % s, strip(P, [8 + 1.6 * math.sin(i * 1.1) for i in range(12)] + [3], np.array(wd), .8), p_ribbon, .75, 90, out=(0, -1, 0), share='scarf')

# ===== head. Half face, middle to ear: (x, forward, up from the chin), rows from the hairline down to the throat
F_ = lambda x, d, z: (x * HK, HY - d * HK, HZ + z * HK)
FACE = [
 [(0, 8.7, 18.3), (1.5, 8.6, 18.3), (3.1, 8.1, 18.3), (4.6, 7.1, 18.3), (6.0, 5.4, 18.3), (7.1, 3.0, 18.3), (7.5, 0, 18.3)],
 [(0, 9.6, 14.4), (1.0, 9.9, 14.2), (2.2, 9.9, 14.1), (3.9, 9.5, 14.8), (5.8, 7.4, 15.1), (7.15, 3.5, 14.6), (7.6, 0, 14.5)],
 [(0, 9.2, 12.9), (.9, 8.9, 12.9), (1.9, 7.7, 12.5), (3.7, 8.2, 13.2), (5.5, 6.7, 12.95), (7.2, 3.6, 12.8), (7.6, 0, 12.5)],
 [(0, 10.0, 11.4), (.95, 9.2, 11.3), (1.95, 7.7, 11.9), (3.7, 7.95, 11.3), (5.45, 6.6, 12.4), (7.3, 3.7, 11.2), (7.6, 0, 11)],
 [(0, 10.9, 9.8), (1.15, 9.7, 9.6), (2.3, 8.4, 9.9), (4.2, 8.8, 10.0), (6.0, 7.1, 10.3), (7.3, 3.7, 9.5), (7.5, 0, 9.5)],
 [(0, 11.7, 8.2), (1.75, 9.9, 8.1), (2.5, 8.6, 8.3), (4.1, 8.3, 8.3), (6.0, 6.5, 8.4), (7.2, 3.5, 8), (7.4, 0, 8.2)],
 [(0, 10.2, 7.0), (1.45, 9.3, 7.0), (2.5, 8.7, 7.1), (4.0, 7.7, 6.9), (5.8, 5.9, 6.9), (7.0, 3.2, 6.6), (7.3, 0, 7)],
 [(0, 10.4, 5.7), (1.1, 10.1, 5.8), (2.7, 8.8, 5.1), (4.2, 7.5, 5.3), (5.8, 5.6, 5.5), (6.95, 3.0, 5.7), (7.2, 0, 6.3)],
 [(0, 9.9, 5.0), (1.2, 9.6, 4.9), (2.85, 8.5, 4.5), (4.2, 7.5, 5.3), (5.8, 5.6, 5.5), (6.95, 3.0, 5.7), (7.2, 0, 6.3)],
 [(0, 10.3, 4.2), (1.2, 9.9, 4.2), (2.75, 8.6, 4.2), (4.2, 7.5, 5.3), (5.8, 5.6, 5.5), (6.95, 3.0, 5.7), (7.2, 0, 6.3)],
 [(0, 9.3, 3.15), (1.3, 9.1, 3.15), (2.9, 8.2, 3.2), (4.4, 7.0, 3.5), (5.9, 5.2, 4.1), (6.85, 2.8, 4.6), (7.1, 0, 5.3)],
 [(0, 10.0, 1.4), (1.5, 9.7, 1.4), (3.0, 8.5, 1.5), (4.4, 6.9, 1.9), (5.8, 4.8, 2.8), (6.65, 2.4, 3.7), (6.9, 0, 4.4)],
 [(0, 8.4, -.2), (1.4, 8.1, -.15), (2.8, 7.0, .1), (4.1, 5.5, .7), (5.4, 3.6, 1.8), (6.2, 1.6, 2.9), (6.5, 0, 3.7)],
 [(0, 2.8, .9), (1.2, 2.8, 1.0), (2.3, 2.4, 1.2), (3.4, 1.7, 1.8), (4.4, .8, 2.6), (5.2, 0, 3.3), (5.6, -1, 4)]]
if K['beard'] == 'full': FACE = FACE[:-1]     # the beard hides the throat
Part('face', [[F_(-x, d, z) for x, d, z in r[:0:-1]] + [F_(*q) for q in r] for r in FACE], p_face, 2.5, 75, out=(0, -1, 0), move=head)
nape = lambda z, w, d, dz: [F_(math.cos(rad(30 * i)) * w, .4 - math.sin(rad(30 * i)) * d, z + dz * abs(math.cos(rad(30 * i)))) for i in range(7)]
if K['crown'] == 'leaves': Part('hair', [nape(18.5, 7.6, 9.6, 0), nape(8, 7.9, 9.8, 1), nape(1.0, 6.4, 7.4, 3)], p_hair, .9, 80, out=(0, 1, 0), move=head)
for o in (1, -1):
    Part('ear%d' % o, [[F_(o * (7.4 + a), d, z) for a, d in ((0, f), (1.0 + b, (f + g) / 2 - .5), (.5 + b, g))] for z, f, g, b in ((14.0, .4, -.6, -.4), (12.6, .9, -2.0, .3), (9.6, .8, -1.5, 0), (6.0, .5, -.7, -.3))], p_ear, 1.5, 90, out=(o, -.3, 0), share='ear', move=head)
Part('neck', [hoop(165, 6.8, 6.8, 8, 1.2), hoop(153, 8.6, 8.0, 8, 1.2)], p_neck, 1, 80, move=bend)
if K['beard'] == 'full':                      # sweeping, from ear to ear, a wave towards the point
    rows = []
    for t in (0, .33, .68, 1):
        row = []
        for i in range(9):
            a = rad(-78 + 156 * i / 8); f = math.cos(a) ** .8; w = 7.0 * (1 - .62 * t); d = 9.6 + 1.6 * math.sin(t * 3.1) - .6 * t; z = 5.4 - 4.1 * f - t * (2.6 + 14.5 * f ** 1.5)
            row.append(F_(math.sin(a) * w + 1.2 * t * t * W_, 1.2 if i in (0, 8) else max(.6, f) * d - (1 - max(.6, f)) * 3, z))
        rows.append(row)
    Part('beard', rows, p_beard, 1.1, 120, out=(0, -1, 0), move=head)

CY = HY + .4
if K['crown'] == 'leaves':
    Part('band', [hoop(z, w, d, 12, CY) for z, w, d in ((174.0, 9.7, 11.2), (179.6, 10.6, 12.1), (180.0, 8.8, 10.2))], p_band, 1.4, 40, move=head)
    Part('cap', [hoop(z, w, d, 6, CY) for z, w, d in ((190, 2.4, 2.6), (186.5, 6.6, 7.4), (179, 8.8, 10.1))], p_cap, .7, 60, move=head)
    Part('finial', [hoop(z, r, r, 6, CY) for z, r in ((196.6, 0), (192.6, 2.2), (189.0, 2.6))], p_gold, 1, 60, move=head)
    for i, (yaw, h, base) in enumerate(((0, 21.5, 11.0), (70, 17.5, 9.4), (-70, 17.5, 9.4))):
        fw, sd = V(math.sin(rad(yaw)), -math.cos(rad(yaw)), 0), V(math.cos(rad(yaw)), math.sin(rad(yaw)), 0); F, B = [], []
        for t, w, lean in (LEAF := ((1, 0, 3.0), (.84, 2.2, 2.2), (.64, 5.4, 1.3), (.42, 6.9, .8), (.18, 5.0, .3), (0, 5.6, 0))):
            c = V(0, CY, 178.4 + h * t) + fw * (base + lean * 1.4); l, r = c - sd * w - fw * .28 * w, c + sd * w - fw * .28 * w; F.append([l, c + fw * .9 * (w > 0), r]); B.append([l, r])
        half = [[(w, 0)] for t, w, lean in LEAF]
        Part('leaf%d' % i, F, p_leaf, 1.8, 60, out=fw, share='leaf', move=head).half = half; Part('leafb%d' % i, B, p_gold, .5, 60, out=-fw, share='leafb', move=head)
    for o in (1, -1):                         # white streamers from behind the ears
        P = smooth([(o * 9.6, 5.0, 178), (o * 12.8, 7.5, 171), (o * 11.6, 10.5, 161), (o * 14.5, 13.5, 151), (o * 20.5, 13.5, 143)], 6)
        Part('streamer%d' % o, strip(P, [2.4, 4.8, 4.8, 4.8, 5.4, 5.2, 3.5], np.array([(o, .3 * math.sin(i), o * .4 * math.cos(i * .8)) for i in range(7)]), .6), p_streamer, .7, 90, out=(0, -1, 0), share='streamer', move=head)
else:                                         # scale helmet: dome, brim curling up at the ears, lotus spike and plume, neck guard
    Part('dome', [hoop(z, w, d, 10, CY) for z, w, d in ((193.5, 2.4, 2.6), (190, 6.6, 7.4), (183.5, 9.8, 11.2), (175, 10.8, 12.4))], p_helm, 1.4, 60, move=head)

    def brim(k):
        row = []
        for i in range(13):
            t = rad(90 + 30 * (i % 12)); cx, cy = math.cos(t), math.sin(t); s = abs(cx) ** 3; w, d, z = ((10.4, 12.0, 176.4), (13.2 + 2.2 * s, 14.8, 174.6 + 3.2 * s), (13.8 + 4.0 * s, 16.0, 175.0 + 9.0 * s))[k]; row.append((cx * w, CY + cy * d, z))
        return row

    Part('brim', [brim(k) for k in range(3)], p_brim, 1.1, 60, out=(0, 0, 1), move=head)
    Part('spike', [hoop(z, r, r, 5, CY) for z, r in ((206, 0), (200, 1.3), (197.6, 3.2), (195, 1.6), (192.6, 3.4))], p_gold, 1.2, 50, move=head)
    Part('plume', strip(smooth([(0, 2, 199), (0, 6.5, 205), (0, 13, 203), (0, 17.5, 195)], 4), [2, 5.2, 5.4, 4, 1.4], (1, 0, 0), 1.0), p_plume, .8, 180, out=(0, 0, 1), move=head)
    guard = lambda z, w, d, a0: [(math.sin(rad(a0 + (360 - 2 * a0) * i / 8)) * w, CY - math.cos(rad(a0 + (360 - 2 * a0) * i / 8)) * d, z) for i in range(9)]
    Part('neckguard', [guard(176, 10.4, 12, 74), guard(165, 11.4, 12.6, 72), guard(152, 17.5, 16.5, 62)], p_neckguard, 1.0, 70, move=head)
for p in PARTS: p.M = p.M + V(5.75 * W_, 4, 0)      # the middle of the two feet on the origin
build(K['key'], HERE)
