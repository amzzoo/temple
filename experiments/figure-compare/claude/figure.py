# The figure itself: paint functions first, then the parts. Run by build.py, which defines the helpers used here.

# ===== paint: armour and cloth
def p_gold(c): return metal(.62 + .2 * np.sin(c.T * np.pi))


def p_spear(c):               # polished gold with a dark engraved line beside each edge
    f = np.abs((c.S * 4 + .5) % 1 - .5) * 2; h = .5 + .4 * f - .35 * line(f - .72, .06, .06); return metal(h, .9 + .2 * np.sin(c.T * np.pi))


def p_guard(c):
    col = scale_gold(c, c.U, c.D); return band(col, c, c.D, c.h - 3.0, c.h, RED, c.U)


def p_torso(c):
    col = scale_gold(c, c.U, c.D); front = c.Y < 0; x, z = c.X, c.Z
    # breastplate: smooth gold with two round bosses, edged in blue
    low = 127.5 - 2.2 * np.cos(np.clip(np.abs(x) - 8, -9, 9) / 9 * np.pi)
    plate = front & (z > low)
    P = disc(metal(.60 + .12 * np.cos(x / 4)), c, np.hypot(np.abs(x) - 9.0, z - 136), 6.9, BLUE, np.arctan2(z - 136, np.abs(x) - 9.0)); col[plate] = P[plate]
    b = band(col, c, x + 2.1, 0, 4.2, RED, z, 7); col[plate] = b[plate]
    b = band(col, c, z - low + 1.9, 0, 3.0, BLUE, x, 6); m = front & (np.abs(z - low) < 2.4); col[m] = b[m]
    b = band(col, c, z - 139 + 1.4, 0, 2.8, RED, c.U, 6); m = ~front & (np.abs(z - 139) < 1.8); col[m] = b[m]       # yoke edge at the back
    b = band(col, c, z - 121.5 + 1.1, 0, 2.2, BLUE, c.U, 5); m = np.abs(z - 121.5) < 1.5; col[m] = b[m]             # cord under the ribs
    return col


def p_belt(c):
    col = band(flat(RED, c.S), c, c.D, 0, c.h, RED, c.U, 7, gold=.8)
    x = (c.U / 7.3) % 1 - .5; r = np.hypot(x * 7.3, c.D - c.h / 2)
    return jewel(col, r, 1.55, np.where((np.floor(c.U / 7.3) % 2 == 0)[..., None], BLUE, GREEN))


def p_coat(c):
    tv = c.part.tv; low = c.T > (tv[2] + tv[3]) / 2; col = scale_gold(c, c.U, c.D)
    d = c.D - c.h * tv[2]; col = band(col, c, d, -3.4, 0, BLUE, c.U)
    col = shade(col, 1 - .35 * ((d > 0) * np.exp(-np.clip(d, 0, 99) / 1.8)))
    side = np.minimum(c.S, 1 - c.S) * c.w; e = np.minimum(side, c.h - c.D)          # distance from the front opening, from the hem
    b = band(col, c, e, 0, 3.6, RED, np.where(side < c.h - c.D, c.D, c.U)); m = (e < 4.2) & low; col[m] = b[m]
    return col


def p_under(c):
    col = folds(c, RED, RED_D, rgb(214, 84, 54), 9); e = c.h - c.D
    b = shade(band(col, c, e, 0, 4.6, BLUE, c.U), .76 + .24 * np.sin(c.S * np.pi * 18 + 1.2)); m = e < 5; col[m] = b[m]; return col


def p_sash(c):
    e = np.minimum(np.minimum(c.S, 1 - c.S) * c.w, c.h - c.D)
    col = mix(flat(GREEN, c.S), GOLD, vine(c.D, c.U, 9, 5.5)); return band(col, c, e, 0, 1.0, RED, c.D, 3, gold=.35)


def p_trouser(c):
    k = np.abs(np.sin(c.S * np.pi * 7 + .8 * np.sin(c.T * 4))); col = mix(flat(rgb(186, 176, 164), k), WHITE, ss(.05, .7, k))
    return shade(col, 1 - .3 * ss(.75, 1, c.T))


def p_greave(c):
    u = (c.S - .5) * c.w; h = .6 + .25 * np.exp(-u ** 2) + .1 * np.cos(u * .9)
    h = np.clip(h + vine(c.D, np.abs(u) - 4.2, 9, 5) * .35 - .1, 0, 1); col = metal(h, c.light(h, .2))
    col = band(col, c, c.D, 0, 2.6, RED, c.U); return band(col, c, c.D, c.h - 2.2, c.h, BLUE, c.U, 5)


def p_boot(c):
    u = (c.S - .5) * c.w; v = vine(c.D, np.abs(u) - 3.5, 7, 4) * (np.abs(c.S - .5) < .3)
    h = np.clip(.60 + .12 * np.cos(c.S * np.pi * 6) + .3 * v, 0, 1); col = metal(h, c.light(h, .2))
    sole = c.T > .88; col[sole] = rgb(96, 44, 26); return shade(col, 1 - .4 * line(c.T - .875, .012, .01))


def p_sleeve(c): return band(folds(c, BLUE, BLUE_D, rgb(70, 128, 176), 6), c, c.D, c.h - 2.4, c.h, RED, c.U, 5)


def p_vambrace(c):
    h = np.clip(.52 + .15 * np.cos(c.S * np.pi * 8) + .35 * vine(c.D, ((c.U + 50) % 6) - 3, 6, 5), 0, 1); col = metal(h, c.light(h, .2))
    return band(band(col, c, c.D, 0, 1.9, RED, c.U, 4), c, c.D, c.h - 1.7, c.h, RED, c.U, 4)


def p_shawl(c): return band(folds(c, GREEN, GREEN_D, GREEN_H, 9, .8), c, c.D, c.h - 1.9, c.h, GOLD * .75, c.U, 5, gold=.5)


def p_ribbon(c):
    k = .5 + .5 * np.sin(c.S * 9 + c.T * 14); col = mix(mix(flat(GREEN_D * .5 + GREEN * .5, k), GREEN, ss(0, .7, k)), GREEN_H, ss(.8, 1, k) * .5)
    e = np.minimum(np.minimum(c.S, 1 - c.S) * c.w, c.h - c.D); return mix(col, GOLD, line(e - .45, .38))


def p_streamer(c): k = .5 + .5 * np.sin(c.S * 8 + c.T * 9); return mix(flat(rgb(218, 212, 204), k), rgb(255, 253, 246), ss(0, .7, k))


# ===== paint: skin, hair, face
def p_skin(c): return flat(SKIN, c.S)


def p_finger(c):
    nail = (np.abs(c.S - .5) < .085) & (c.T > .80) & (c.T < .93)
    col = shade(flat(SKIN, c.S), 1 - .16 * (line(c.T - .36, .02, .03) + line(c.T - .66, .02, .03)))
    col = mix(col, rgb(196, 124, 96), ss(.8, 1, c.T) * .4); col[nail] = rgb(240, 200, 170); return col


def p_neck(c): return shade(flat(SKIN, c.S), .92 - .2 * line(c.T - .45, .02, .05))
def p_hair(c): k = .5 + .5 * np.sin(c.S * 95 + 2 * np.sin(c.T * 3)); return mix(flat(HAIR, k), rgb(74, 58, 52), k * .5)
def p_ear(c): r = np.hypot((c.S - .5) * 2, (c.T - .38) * 2.3); return mix(flat(SKIN, r), rgb(176, 108, 82), (1 - ss(.35, .75, r)) * .75)


HK, HZ, HY = 1.12, 155.2, 0.5       # head scale, chin height, y of the ear plane


def p_face(c):
    x, z = c.X / HK, (c.Z - HZ) / HK; a = np.abs(x); col = flat(SKIN, x)
    warm, dark = rgb(196, 112, 84), rgb(120, 66, 48)
    G = lambda cx, cz, rx, rz: np.exp(-((a - cx) / rx) ** 2 - ((z - cz) / rz) ** 2)
    col = mix(col, warm, .34 * G(4.9, 8.8, 1.9, 1.8))                                                            # cheek
    col = mix(col, rgb(246, 206, 168), .6 * G(0, 9.8, .55, 2.6) + .4 * G(0, 16.5, 3, 1.6) + .35 * G(4.2, 10.6, 1.6, .7))  # nose ridge, brow, cheekbone
    col = mix(col, dark, .55 * G(1.7, 13.1, .8, 1.1) + .28 * G(4.0, 13.6, 2.2, .5)); col = mix(col, dark, .38 * G(1.6, 9.7, .5, 1.8))       # eye socket, side of the nose
    col = mix(col, dark, .30 * line(a - (2.5 + (7.6 - z) * .5), .05, .55) * ss(4.4, 5.8, z) * ss(8.6, 7.2, z))   # fold beside the mouth
    col = mix(col, dark, .85 * G(.85, 7.28, .48, .24) + .25 * G(2.05, 7.9, .25, .7))
    col = mix(col, dark, .30 * G(0, 3.0, 1.6, .45))
    col = mix(col, rgb(140, 104, 88), .38 * ss(6.5, 3.0, z) * ss(1.2, 3.2, np.hypot(x * .7, z - 5)))             # shaven jaw
    # eye: almond between two curves, outer corner higher
    t = np.clip((a - 1.95) / 3.45, 0, 1); inn = (a > 1.95) & (a < 5.4); mid = 12.05 + .70 * t
    up = mid + 1.12 * np.sin(np.pi * t ** .9).clip(0) ** .7; lo = mid - .70 * np.sin(np.pi * t).clip(0) ** .9
    E = mix(flat(rgb(244, 238, 226), x), rgb(170, 140, 128), .75 * ss(.55, 0, up - z) + .2 * ss(.8, 1, np.abs(t - .5) * 2))
    ir = np.hypot(a - 3.62, z - 12.42); I = mix(flat(rgb(44, 24, 16), x), rgb(120, 70, 34), ss(.3, .72, ir)); I = mix(I, rgb(24, 12, 10), ss(.80, .95, ir))
    I = shade(mix(I, rgb(10, 6, 6), 1 - ss(.3, .38, ir)), 1 - .45 * ss(.7, 0, up - z)); E = mix(E, I, 1 - ss(.93, 1.01, ir))
    E = mix(E, rgb(255, 255, 255), 1 - ss(.13, .22, np.hypot(x - np.sign(x) * 3.62 + .3, z - 12.88)))
    eye = inn & (z < up) & (z > lo); col[eye] = E[eye]
    k = np.clip((a - 1.8) / 4, 0, 1); lid = np.where(a > 5.4, 12.72 + (a - 5.4) * .35, up)
    col = mix(col, rgb(28, 16, 14), line(z - lid, .13 + .15 * k, .09) * (a > 1.8) * ss(6.0, 5.6, a))
    col = mix(col, rgb(112, 58, 44), .75 * line(z - lo, .05, .1) * inn); col = mix(col, dark, .6 * line(z - up - .62, .05, .14) * inn * ss(1.9, 2.8, a))
    col = mix(col, dark, .25 * line(z - lo + .75, .05, .22) * inn)
    # eyebrow: heavy, low at the root, rising, tapering
    q = np.clip((a - 1.25) / 5.3, 0, 1); bz = 14.0 + 1.95 * np.sin(q * 1.75) - .25 * q; bw = .82 * (1 - q) ** .45 * ss(-.02, .14, q) + .02
    col = mix(col, rgb(34, 22, 20), line(z - bz, bw, .16) * (a > 1.2) * (a < 6.55) * (.85 + .15 * np.sin((a * 2.2 - z * 2.4) * 5)))
    # lips
    q = np.clip(a / 2.5, 0, 1); ml = 4.98 - .34 * q ** 2.5; ut = ml + .70 * (1 - q ** 2.2) - .20 * np.exp(-(a / .42) ** 2); lb = ml - .92 * (1 - q ** 2.4)
    L = shade(mix(flat(rgb(168, 92, 74), x), rgb(198, 124, 102), G(0, 4.35, 1.1, .3)), np.where(z > ml, .84, 1))
    lip = (a < 2.5) & (z < ut) & (z > lb); col[lip] = L[lip]
    col = mix(col, rgb(78, 28, 26), line(z - ml, .07, .11) * (a < 2.85)); col = mix(col, dark, .5 * G(2.85, 4.85, .3, .3))
    # short moustache, two strokes following the lip
    q = np.clip((a - .2) / 3.0, 0, 1); mz = 6.40 - .35 * q - 1.05 * q ** 2; mw = .43 * (1 - q) ** .5 * ss(0, .12, q) + .03
    col = mix(col, rgb(34, 22, 20), line(z - mz, mw, .14) * (a > .18) * (a < 3.2) * (.88 + .12 * np.sin(a * 14 + z * 9)))
    # hairline and sideburns
    return mix(col, HAIR, np.maximum(ss(18.6, 19.2, z - .12 * a), ss(-.3, .25, a - 6.5 - .9 * ss(13.5, 9.5, z)) * ss(8.8, 10.2, z)))


# ===== paint: crown, stupa, spear, belly mask
def p_band(c):
    col = band(flat(RED, c.S), c, c.D, 0, c.h, RED, c.U, 5, gold=.5); x = (c.U / 5.2 + .5) % 1 - .5
    return jewel(col, np.hypot(x * 5.2, c.D - c.h / 2), 1.1, BLUE)


def p_leaf(c):                # palmette: raised rim, red ground, gold scrolls, a jewel low in the middle
    rows = np.interp(c.T, c.part.tv, [p[-1][0] for p in c.part.half]); x = (c.S - .5) * 2 * np.maximum(rows, .01); a = np.abs(x)
    v = (1 - c.T) * c.h; e = rows - a; col = flat(RED, x); h = np.zeros(x.shape)
    for cx, cy, r0, r1 in ((2.6, 9.5, .5, 2.0), (2.1, 5.2, .4, 1.5), (1.5, 13.6, .3, 1.2)):
        r = np.hypot(a - cx, v - cy); th = (np.arctan2(v - cy, a - cx) + 2.2) % (2 * np.pi)
        h = np.maximum(h, line(r - r0 - (r1 - r0) * th / (2 * np.pi), .42, .16))
    for k in (.0, 1.35): h = np.maximum(h, line(a - k * (1 - ((v - 12.5) / 6.5) ** 2).clip(0) ** .5, .34, .14) * (v > 6) * (v < 18.5))
    h = np.maximum(h, 1 - ss(1.05, 1.3, e)); col = mix(col, metal(np.clip(h, .45, 1), c.light(h * .5, .2)), h)
    col = shade(col, 1 - .45 * line(e - 1.35, .1, .18)); return jewel(col, np.hypot(x, v - 5.6), 1.75, rgb(16, 104, 92))


def p_cap(c): col = folds(c, RED, RED_D, rgb(214, 84, 54), 8, .6); col[np.abs(((c.S * 8) % 1) - .5) < .06] = GOLD; return col


def p_stupa(c):
    r = np.interp(c.T, c.part.tv, np.arange(len(c.part.tv))); k = np.floor(r).astype(int); f = r - k; u = (c.S * 6) % 1; s6 = np.abs(u - .5) * 2
    col = metal(.62 + .2 * np.cos(u * np.pi * 8))
    for w in WALLS:                                        # a doorway on each wall
        m = k == w; col[m] = metal(np.full(k.shape, .62))[m]
        niche = m & (s6 < .42) & (f > .22 + .3 * (s6 / .42) ** 2); rim = m & ~niche & (s6 < .56) & (f > .12 + .3 * (s6 / .56) ** 2)
        col[niche] = rgb(120, 34, 24); col[rim] = GOLD_H; col = shade(col, 1 - .4 * (m * line(s6 - 1, .05, .06)))
    m = k == LOTUS; q = .55 + .45 * np.cos((c.S * 12 % 1 - .5) * np.pi); col[m] = metal(.35 + .6 * ss(.35, 1, q))[m]
    return col


def p_shaft(c):
    col = shade(flat(rgb(112, 34, 26), c.S), .85 + .25 * np.sin(c.S * np.pi * 2))
    for z0 in (.0, .36, .72): col[np.abs(c.T - z0 - .012) < .012] = GOLD
    return col


def p_mask(c):                # hawk / eagle face on the belly
    x, z = np.abs(c.X) / 1.2, (c.Z - 108.0) / 1.2; r = np.hypot(x * .95, z); a = np.arctan2(z, x)
    h = scales(r * 0 + a * 5.2, 9 - r, 1.36, 1.0); col = metal(.25 + .7 * h, c.light(h * .4, .22))       # rings of small feathers
    col = mix(col, GOLD_H, line(z - 1.55 - (x - 1.2) * .55, .62 * np.clip((5.6 - x) / 3, .1, 1), .15) * (x > .9) * (x < 5.2))
    col = shade(col, 1 - .6 * line(z - .85 - (x - 1.2) * .5, .25, .25) * (x > .9) * (x < 5))
    e = np.hypot((x - 2.7) / 1.25, (z - .75 - (x - 2.7) * .3) / .72); col = mix(col, rgb(250, 240, 210), 1 - ss(.85, 1.05, e))
    p = np.hypot(x - 2.6, z - .85); col = mix(col, rgb(150, 26, 18), 1 - ss(.55, .68, p)); col = mix(col, rgb(16, 8, 8), 1 - ss(.26, .36, p))
    bw = 1.25 * np.clip((z + 5.0) / 5.0, 0, 1); beak = (x < bw) & (z < 1.6); col[beak] = metal(np.clip(.95 - x * .28, 0, 1))[beak]
    col = mix(col, rgb(70, 24, 16), line(x - bw * 1.05, .14, .14) * (z < 1.4) * (z > -4.8))
    edge = np.minimum(np.minimum(c.S, 1 - c.S) * c.w, np.minimum(c.D, c.h - c.D)); return mix(col, RED, line(edge - .35, .35, .15))


# ===== body
Part('torso', [hoop(150, 13.5, 8.6, 12, 1, 2.1), hoop(145.5, 20.5, 11.2, 12, .5, 2.3), hoop(136, 21.6, 13.8, 12, -.6, 2.4),
               hoop(127, 19.3, 13.6, 12, -.9, 2.3), hoop(118, 16.4, 11.8, 12, -.4, 2.2), hoop(110, 16, 11.4, 12, 0, 2.2)], p_torso, 1.1)
Part('belt', [hoop(112.4, 16.8, 12.2, 12, 0, 2.2), hoop(108.4, 18.9, 14.2, 12, 0, 2.2), hoop(103.2, 18.4, 13.8, 12, 0, 2.2)], p_belt, 1, 40)


def coat():                   # open in front, the gap widens towards the hem
    rows = []; n = 14
    for z, w, d, gap, wave in ((106, 17, 12.4, 0, 0), (97, 20.4, 15.4, 0, .1), (88, 23, 17.8, 1, .5), (87.6, 21.8, 16.6, 1.5, .4), (72, 24.4, 19.4, 7, .7), (56.5, 27.4, 22.4, 15, 1.2)):
        row = []
        for i in range(n + 1):
            f = i / n; t = rad(-90 + gap + (360 - 2 * gap) * f); k = 1 + wave * .035 * math.cos(i * math.pi)
            zz = z + (3.5 * (i in (0, n)) - 1.2 * math.sin(f * math.pi)) * (z == 56.5)      # rounded corners at the opening
            row.append((math.cos(t) * w * k, math.sin(t) * d * k, zz))
        rows.append(row)
    return rows


def under(z, w, d, a):        # pleated skirt
    return [(math.cos(rad(90 + 360 * i / 18)) * w * (1 + a * (-1) ** i), math.sin(rad(90 + 360 * i / 18)) * d * (1 + a * (-1) ** i), z + (-1) ** i * a * 14) for i in range(19)]


Part('coat', coat(), p_coat, 1.05, 60)
Part('under', [under(86, 20, 15, 0), under(48.5, 26, 21, .045)], p_under, .8, 25)
Part('sash', strip([(0, -13.6, 104), (0, -18.6, 88), (0, -22.6, 64), (0, -23.4, 45)], [6, 7, 8.2, 7], (1, 0, 0), .8), p_sash, 1, 60, out=(0, -1, 0))
Part('mask', [[(f * w, -13.0 - (1.6 + b) * (1 - abs(f) ** 1.7) + f * f * .8 - (1.5 if f == 0 and 104 < z < 109 else 0), z) for f in (-1, -.45, 0, .45, 1)]
              for z, w, b in ((115.0, 3.8, .3), (111.6, 7.8, 1.5), (108.3, 8.2, 1.9), (104.2, 6.0, 1.5), (99.6, 1.0, .9))], p_mask, 2.2, 50, out=(0, -1, 0))

# ===== legs, mirrored, one rectangle for both
turn = rad(14); fwd, sid = V(math.sin(turn), -math.cos(turn), 0), V(math.cos(turn), math.sin(turn), 0)


def leg(rows, n=8):           # z, half width, half depth, forward shift; the front of the leg is S=0.5
    return [ring(V(12.8, 1.5, z) + fwd * s, sid * w, -fwd * d, n) for z, w, d, s in rows]


def foot():
    out = []
    for z, w, back, front, lift in ((12, 4.7, 4.9, 5.4, 0), (6.6, 5.0, 5.5, 11, .5), (2.4, 5.5, 6.0, 19, 3.2), (0, 5.1, 5.6, 15, 0)):
        row = []
        for i in range(9):
            t = 2 * math.pi * (i % 8) / 8; f = -math.cos(t); s = math.sin(t)        # i=0 heel, i=4 toe
            x = -math.copysign(w * abs(s) ** .8, s) if abs(s) > 1e-6 else 0
            row.append(V(12.8, 1.5, z + lift * max(0, f) ** 6) + fwd * f * (front if f > 0 else back) + sid * x)
        out.append(row)
    return out


for side, m in (('L', np.array), ('R', mirror)):
    Part('trouser' + side, m(leg([(56, 9, 9, .2), (45, 9.6, 9.6, .3), (37, 5.8, 6, 0)])), p_trouser, .8, share='trouser')
    Part('greave' + side, m(leg([(40.5, 7.0, 7.4, .3), (31, 6.4, 7.0, -.4), (19, 4.7, 5.0, 0), (10.5, 5.9, 6.5, .4)])), p_greave, 1.05, 60, share='greave')
    Part('boot' + side, m(foot()), p_boot, 1, 55, share='boot')

# ===== arms: shoulder, elbow, wrist
sx, sy = 38.5, -21.0          # the spear shaft
for side, o, S, E, W in (('L', 1, V(21.5, .5, 145), V(36.5, 4, 120), V(39.6, -13.2, 130.6)), ('R', -1, V(-21.5, .5, 145), V(-34, 4, 118.5), V(-36, -17.6, 125.4))):
    u = lambda f: S + (E - S) * f
    g = lambda f: E + (W - E) * f
    Part('guard' + side, tube([u(-.10) + V(0, 0, -2), u(.20) + V(o * .2, 0, -.6), u(.80)], [3.6, (5.7, 6.0), (8.4, 9.0)], 8, (0, 1, 0)), p_guard, 1, 60)
    Part('sleeve' + side, tube([u(.66), E + V(o * .4, .8, -.8), g(.42)], [6.4, (6.8, 7.2), (7.0, 7.6)], 8, (0, .6, 1)), p_sleeve, .9, 60)
    Part('vambrace' + side, tube([g(.26), g(1.0)], [4.9, (3.1, 3.5)], 8, (0, .6, 1)), p_vambrace, 1.1, 60)


# ===== hands
def finger(name, pts, r, taper=.72):
    k = len(pts); rr = [r * (1 - (1 - taper) * i / (k - 1)) for i in range(k - 1)] + [r * taper * .72]
    Part(name, tube(pts, rr, 4, (0, 0, 1), cap1=True, start=45), p_finger, 1.6, 180, share=name[:2])


hz = 132.4                    # left hand closed round the shaft, knuckles outwards
Part('palmL', tube([(39.4, -11.8, 130.0), (40.6, -16.2, 131.4), (41.3, -20.0, 132.4), (40.6, -21.6, 132.4)], [(2.1, 2.7), (1.9, 4.2), (1.5, 4.3), (.9, 3.9)], 6, (0, -.2, 1), p=2.5), p_skin, 1.5, 70)
for i in range(4):
    z = hz + 2.3 - 2.05 * i; r = (1.12, 1.16, 1.12, 1.0)[i]; q = (0, .25, .1, -.35)[i]
    finger('fL%d' % i, [(sx + 2.6, sy + 1.2, z), (sx + 2.2, sy - 2.2 - q, z - .1), (sx - 1.3, sy - 2.5 - q, z - .25), (sx - 2.4, sy + .3, z - .35)], r)
finger('tL', [(sx + 1.9, sy + 4.6, hz + 1.6), (sx - 1.6, sy + 3.2, hz + 3.2), (sx - 2.7, sy - 1.0, hz + 3.7)], 1.25, .7)

# right hand open, palm up under the stupa, finger tips curling up
Part('palmR', tube([(-36.1, -16.2, 125.2), (-36.6, -20.5, 125.8), (-37.3, -26.0, 126.5), (-37.5, -28.6, 126.9)], [(2.7, 2.1), (4.0, 1.9), (4.4, 1.5), (4.1, 1.1)], 6, (0, .1, 1), p=2.5), p_skin, 1.5, 70)
for i in range(4):
    f = (-.10, -.02, .05, .13)[i]; L = (.93, 1.0, .95, .8)[i]; b = V(-40.6 + 2.1 * i, -28.0, 126.9)
    finger('fR%d' % i, [b, b + V(f * 3.3, -3.4, .1) * L, b + V(f * 6, -6.0, 1.3) * L, b + V(f * 7, -7.6, 3.2) * L], 1.1)
finger('tR', [(-39.6, -20.6, 126.4), (-43.0, -23.6, 127.6), (-43.6, -27.0, 129.6)], 1.35, .75)

# ===== stupa on the palm: six sides, three storeys on a lotus (listed from the top down)
prof = [(0, 28.5), (1.0, 22.0), (3.0, 19.5), (1.8, 19.0), (2.0, 16.4), (4.0, 14.4), (2.5, 13.8), (2.7, 10.6), (5.1, 8.2), (3.3, 7.6), (3.6, 3.2), (5.2, 2.6), (3.4, 0)]
WALLS, LOTUS = (3, 6, 9), 11
Part('stupa', [hoop(127.9 + z, r, r, 6, -25.6, x=-37.2, start=120) for r, z in prof], p_stupa, 1.5, 25)

# ===== spear with three points
Part('shaft', [hoop(z, 1.25, 1.25, 6, sy, x=sx) for z in (168, 3)], p_shaft, .8, 80)
Part('butt', [hoop(z, r, r, 6, sy, x=sx) for z, r in ((9, 1.3), (7, 2.1), (0, .8))], p_gold, 1, 40)
Part('socket', [hoop(z, r, r, 6, sy, x=sx) for z, r in ((176, 1.3), (172, 2.7), (161, 1.9))], p_gold, 1, 40)
Part('blade', [ring((sx, sy, z), (w, 0, 0), (0, d, 0), 4) for z, w, d in ((197.5, 0, 0), (186, 2.7, 1.0), (180, 1.2, .9), (173, 1.3, 1.0))], p_spear, 1, 20)
for o in (1, -1):
    pts = [(sx, sy, 173.2), (sx + o * 6.2, sy, 175.0), (sx + o * 6.9, sy, 184), (sx + o * 8.2, sy, 192)]
    Part('prong%d' % o, tube(pts, [(1.1, 1.0), (1.3, 1.0), (1.4, .8), (.05, .05)], 4, (0, 1, 0)), p_spear, 1, 40, share='prong')


# ===== green shawl and hanging ends
def shawl(k, n=14):
    row = []
    for i in range(n + 1):
        t = rad(90 + 360 * (i % n) / n); cx, cy = math.cos(t), math.sin(t); fr, bk = max(0, -cy) ** 3, max(0, cy)
        w, d, z = ((7.6, 7.2, 155.4 - 3.4 * fr), (20.5, 11.8, 151.4 - 3.0 * fr - .4 * bk), (33.0, 15.6 - 1.8 * fr, 140.5 + 4.8 * fr - 5 * bk))[k]
        row.append((cx * w, cy * d + .8, z))
    return row


Part('shawl', [shawl(k) for k in range(3)], p_shawl, .95, 60, out=(0, 0, 1))
for o in (1, -1):
    pts = [(o * 21, 9, 145), (o * 32, 11.5, 138), (o * 36.5, 13.5, 124), (o * 37, 15, 108), (o * 34.5, 14, 92), (o * 33.5, 12.5, 77), (o * 36.5, 11, 62), (o * 42, 9, 50), (o * 46, 6, 41)]
    wd = [(1, .1, .6), (.9, -.3, .6), (1, -.4, .2), (1, -.1, 0), (1, .4, -.1), (1, .5, 0), (1, .1, .2), (1, -.3, .3), (1, -.3, .1)]
    Part('scarf%d' % o, strip(pts, [8, 9, 8.5, 8, 8, 8.5, 9, 8.5, 4], [(o * a, b, e) for a, b, e in wd], .6), p_ribbon, .8, 90, out=(0, -1, 0), share='scarf')

# ===== head. Half face, middle to ear: (x, forward, up from the chin), rows from the hairline down to the throat
FACE = [
 [(0, 8.7, 18.3), (1.5, 8.6, 18.3), (3.1, 8.1, 18.3), (4.6, 7.1, 18.3), (6.0, 5.4, 18.3), (7.1, 3.0, 18.3), (7.5, 0, 18.3)],
 [(0, 9.4, 14.3), (1.0, 9.5, 14.2), (2.2, 9.4, 14.2), (3.9, 9.0, 14.8), (5.8, 7.0, 15.0), (7.15, 3.5, 14.6), (7.6, 0, 14.5)],
 [(0, 9.2, 12.9), (.8, 8.9, 12.9), (1.9, 7.9, 12.5), (3.7, 8.35, 13.35), (5.5, 6.6, 12.95), (7.2, 3.6, 12.8), (7.6, 0, 12.5)],
 [(0, 9.9, 11.4), (.9, 9.2, 11.3), (1.95, 7.85, 12.0), (3.7, 8.1, 11.5), (5.45, 6.55, 12.6), (7.3, 3.7, 11.2), (7.6, 0, 11)],
 [(0, 10.9, 9.8), (1.1, 9.7, 9.6), (2.3, 8.5, 9.9), (3.9, 8.55, 10.0), (5.9, 6.8, 10.3), (7.25, 3.7, 9.5), (7.5, 0, 9.5)],
 [(0, 12.0, 8.3), (1.6, 10.0, 8.1), (2.4, 8.7, 8.3), (4.0, 8.2, 8.2), (5.9, 6.4, 8.4), (7.1, 3.5, 8), (7.4, 0, 8.2)],
 [(0, 10.4, 7.0), (1.35, 9.4, 7.0), (2.4, 8.7, 7.1), (4.0, 7.9, 6.9), (5.8, 6.0, 6.9), (6.95, 3.2, 6.6), (7.3, 0, 7)],
 [(0, 10.4, 5.75), (1.1, 10.15, 5.85), (2.6, 9.0, 5.3), (4.1, 7.6, 5.4), (5.7, 5.5, 5.5), (6.8, 3.0, 5.7), (7.15, 0, 6.3)],
 [(0, 9.9, 5.0), (1.2, 9.65, 4.95), (2.75, 8.55, 4.85), (4.1, 7.6, 5.4), (5.7, 5.5, 5.5), (6.8, 3.0, 5.7), (7.15, 0, 6.3)],
 [(0, 10.25, 4.25), (1.2, 9.9, 4.25), (2.7, 8.65, 4.4), (4.1, 7.6, 5.4), (5.7, 5.5, 5.5), (6.8, 3.0, 5.7), (7.15, 0, 6.3)],
 [(0, 9.3, 3.15), (1.2, 9.15, 3.15), (2.8, 8.2, 3.2), (4.2, 7.0, 3.6), (5.6, 5.1, 4.3), (6.6, 2.8, 4.9), (7.0, 0, 5.5)],
 [(0, 9.8, 1.5), (1.4, 9.5, 1.5), (2.8, 8.4, 1.7), (4.1, 6.8, 2.2), (5.4, 4.7, 3.2), (6.4, 2.4, 4.0), (6.8, 0, 4.6)],
 [(0, 8.4, 0.0), (1.3, 8.1, .05), (2.6, 7.0, .4), (3.8, 5.5, 1.1), (5, 3.6, 2.2), (6.0, 1.6, 3.2), (6.4, 0, 3.9)],
 [(0, 2.8, .9), (1.2, 2.8, 1.0), (2.3, 2.4, 1.2), (3.4, 1.7, 1.8), (4.4, .8, 2.6), (5.2, 0, 3.3), (5.6, -1, 4)]]
H = lambda x, d, z: (x * HK, HY - d * HK, HZ + z * HK)
Part('face', [[H(-x, d, z) for x, d, z in r[:0:-1]] + [H(*q) for q in r] for r in FACE], p_face, 2.7, 75, out=(0, -1, 0))


def nape(z, w, d, dz):
    a = [rad(30 * i) for i in range(7)]; return [H(math.cos(t) * w, .4 - math.sin(t) * d, z + dz * abs(math.cos(t))) for t in a]


Part('hair', [nape(18.5, 7.6, 9.6, 0), nape(8, 7.6, 9.4, 1), nape(1.5, 6.0, 6.6, 3)], p_hair, .9, 80, out=(0, 1, 0))
for o in (1, -1):
    Part('ear%d' % o, [[H(o * (7.4 + a), d, z) for a, d in ((0, f), (1.0 + b, (f + g) / 2 - .5), (.5 + b, g))]
                       for z, f, g, b in ((14.2, .4, -.6, -.4), (12.8, .9, -2.0, .3), (9.6, .8, -1.5, 0), (6.4, .5, -.7, -.3))], p_ear, 1.8, 90, out=(o, -.3, 0), share='ear')
Part('neck', [hoop(161, 6.1, 6.4, 8, 1.6), hoop(151, 7.0, 6.8, 8, 1.6)], p_neck, 1, 80)

# ===== crown of three leaves
CY = HY + .4
Part('band', [hoop(z, w, d, 12, CY) for z, w, d in ((174.3, 9.7, 11.2), (179.6, 10.4, 11.9), (180.0, 8.8, 10.2))], p_band, 1.5, 40)
Part('cap', [hoop(z, w, d, 8, CY) for z, w, d in ((193, .8, .9), (190, 5.0, 5.6), (179, 8.8, 10.1))], p_cap, .9, 60)
Part('finial', [hoop(z, r, r, 6, CY) for z, r in ((198.2, 0), (194.8, 1.7), (192, .8))], p_gold, 1, 60)
for i, (yaw, h, base) in enumerate(((0, 21.2, 10.9), (72, 18.5, 9.2), (-72, 18.5, 9.2))):
    fw, sd = V(math.sin(rad(yaw)), -math.cos(rad(yaw)), 0), V(math.cos(rad(yaw)), math.sin(rad(yaw)), 0); F, B = [], []
    for t, w, lean in (LEAF := ((1, 0, 2.2), (.86, 1.9, 1.7), (.66, 5.2, 1.1), (.45, 6.6, .7), (.20, 4.9, .3), (0, 5.4, 0))):
        c = V(0, CY, 178.8 + h * t) + fw * (base + lean * 1.3); l, r = c - sd * w - fw * .28 * w, c + sd * w - fw * .28 * w
        F.append([l, c + fw * .7 * (w > 0), r]); B.append([l, r])
    half = [[(w, 0)] for t, w, lean in LEAF]
    Part('leaf%d' % i, F, p_leaf, 1.9, 60, out=fw, share='leaf').half = half; Part('leafb%d' % i, B, p_leaf, .8, 60, out=-fw, share='leafb').half = half
# white streamers from behind each side leaf
for o in (1, -1):
    pts = [(o * 8.8, 6.0, 178), (o * 12.6, 8.0, 175), (o * 14.4, 10.5, 167.5), (o * 14.6, 13, 159), (o * 16.6, 15.5, 151), (o * 21.5, 17, 144)]
    Part('streamer%d' % o, strip(pts, [2.2, 4.6, 4.4, 5.0, 4.8, 4.0], [(o, .2, o * .7), (o, .3, o * .3), (o, -.3, 0), (o, .4, o * .1), (o, -.2, 0), (o, .2, -o * .4)], .5), p_streamer, .8, 90, out=(0, -1, 0), share='streamer')
