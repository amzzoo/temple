"""Garudapada, guardian of the lower stair (#698). Shape, colours and mace are design; see docs/sutra/figures/stair-guardians.md.

  blender -b --factory-startup -P build.py              -> model.glb   (-- --draft: quick texture)
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from guardian import *

B = 1.10
J = dict(hip=(-.020, .004, .505), chest=(-.004, -.008, .690), neck=(.002, .008, .782), head0=(.004, .000, .842), chin=(.006, -.010, .812), R=frame(10, 9, -4),
         shR=(-.150, .006, .738), elR=(-.236, .020, .612), wrR=(-.216, -.092, .655), shL=(.152, .008, .757), elL=(.268, .040, .628), wrL=(.158, -.040, .560),
         hpR=(-.074, .004, .505), knR=(-.106, -.016, .278), anR=(-.112, .014, .062), toeR=(-.38, -1, 0), hpL=(.050, .004, .492), knL=(.138, -.050, .282), anL=(.178, .004, .062), toeL=(.72, -1, 0))
E = dict(brow=1.5, hook=.9, browW=1.0, tache=1.0, curl=.25, beard=1, jaw=1, cheek=.3)
BODY = body(J, B, feet=False)
hR, GR = hand(J['wrR'], (-.05, -1, .12), (1, -.05, 0), 'grip', 1, .0135, 1.12)
hL, _ = hand(J['wrL'], (-.42, -.80, -.38), (-.78, .40, .1), 'rest', -1, size=1.12)
LEGS = legs(J, B, feet=False)
UP = unit((-.10, -.02, 1)); mace = lambda h: GR + UP * h
SHAFT = [Cap([mace(-.30), mace(.20)], .0135)]
HEAD = [Ell(mace(.272), (.052, .052, .075), .01), Cap([mace(.175), mace(.198)], [.022, .030], .008), Cap([mace(.345), mace(.375)], [.018, .006], .012), Ell(mace(-.305), (.022, .022, .018), .01)]


def claws():                               # three talons in front and a spur behind, on each foot
    o, horn = [], []
    for s, m in (('L', 1), ('R', -1)):
        A = V(*J['an' + s]); t = unit((J['toe' + s][0], -1, 0)); n = np.cross(t, V(0, 0, 1)) * -m; g = V(A[0], A[1], 0); o.append(Ell(g + t * .006 + V(0, 0, .034), (.040, .044, .036), .02))
        for k, L in ((-.62, .096), (0, .112), (.62, .096)):
            d = unit(t + n * k * .75); a = g + d * .018 + V(0, 0, .040); b = g + d * L * .55 + V(0, 0, .034); c = g + d * L + V(0, 0, .024)
            o.append(Cap([a, b, c], [.026, .0195, .0165], .008)); horn.append(Cap([c - d * .004 + V(0, 0, .003), c + d * .022 + V(0, 0, .002), c + d * .036 - V(0, 0, .016)], [.0125, .0095, .0035], .004))
        a = g - t * .030; o.append(Cap([a + V(0, 0, .030), a - t * .022 + V(0, 0, .024)], [.022, .015], .012)); horn.append(Cap([a - t * .024 + V(0, 0, .024), a - t * .048 + V(0, 0, .010)], [.011, .003], .004))
    return o, horn


FOOT, HORN = claws()
BALL = lambda x, y, z: head_point(J, x, y, z)


def fields(P):
    x, y, z = P.T; D = {}; raw = solid(P, BODY); H, Q = head(P, J, E); D['skin'] = np.min([raw, H, solid(P, hR), solid(P, hL)], 0); lg = solid(P, LEGS); D['_h'] = None; del D['_h']
    c = V(*J['chest']); neck = norm((P - V(*J['neck'])) * V(1, 1, 1.15))
    arm = np.abs(x - c[0]) - .118 - .35 * np.clip(.70 - z, 0, .1) - .02 * ss(.72, .78, z); D['cuirass'] = slab(raw, .008, .560 - z, z - .80, .066 - neck, arm)
    D['collar'] = slab(raw, .015, .058 - neck, neck - .098, .70 - z)
    hem = lambda p: .318 + .030 * np.cos((p[:, 0] - J['hip'][0]) * 22) * (p[:, 1] < 0) + .010 * np.abs(np.sin(np.arctan2(p[:, 1], p[:, 0]) * 9)); D['kilt'], fields.w = dhoti(P, J, B, hem, .017, .0024, .024, 1.2)
    hip = V(*J['hip']); wa = Ell(hip + V(0, 0, .030), (.121, .098, .10)).f(P); tilt = z - .546 - .05 * (x - hip[0]); D['belt'] = smax(wa - .006, np.abs(tilt) - .0225, .005)
    f = hip[0] + .004; D['sash'], fields.s = fan(P, [(f, -.106, .535), (f - .002, -.124, .44), (f + .004, -.126, .34), (f + .010, -.118, .235)], [.024, .031, .038, .044], 7, .30)
    D['boss'] = solid(P, [Ell((f, -.112, .546), (.032, .016, .032), .005), Cap([(f, -.124, .552), (f, -.136, .546), (f, -.132, .528)], [.010, .009, .003], .004)])
    g = [ring(P, J['sh' + s], J['el' + s], .50, .0445, .015, .0055) for s in 'LR'] + [ring(P, J['el' + s], J['wr' + s], .74, .034, .026, .0045) for s in 'LR']; D['bands'] = np.min(g, 0)
    kn = np.min([norm(P - (V(*J['kn' + s]) + V(0, -.012, .012))) for s in 'LR'], 0); D['greave'] = np.minimum(slab(lg, .0095, .075 - z, z - .262), smax(kn - .056, .055 - np.abs(z - .29) - .02, .01)); D['foot'] = solid(P, FOOT); D['horn'] = solid(P, HORN)
    t = solid(Q, [Ell((0, 1.4, 17.6), (8.7, 10.1, 7.2), 1), Ell((0, 1.8, 15.9), (9.0, 10.3, 2.6), 1.2)], 30, 8); s = np.sin(Q[:, 2] * 2.3 + np.abs(Q[:, 0]) * .9 - Q[:, 1] * .35); t = t - .18 * s; fields.t = s
    D['turban'] = np.maximum(t, 14.9 - .10 * Q[:, 1] - Q[:, 2] - .0) * HU
    D['knot'] = solid(Q, [Ell((0, -5.2, 24.2), (4.6, 4.0, 4.4), .8), Cap([(0, -6.8, 19.5), (0, -7.4, 22)], [2.0, 2.6], 1)], 30, 8) * HU
    k = angle(P, mace(0), mace(1)); D['mace'] = solid(P, HEAD) - .0045 * np.abs(np.cos(k * 4)) * ((P - GR) @ UP > .2); D['shaft'] = solid(P, SHAFT)
    crest = solid(Q, [Cap([(0, -4.5, 27.3), (0, -2.0, 31.5), (0, 2.5, 34.5)], [1.5, 1.8, .5], .5, ((0, 1, 0), .6)), *[Cap([(m * 1.6, -4.0, 26.8), (m * 4.2, -1.2, 30), (m * 6.6, 3.0, 32)], [1.3, 1.6, .45], .5) for m in (1, -1)]], 30, 8) * HU; D['crest'] = crest
    return D


SKIN, HAIR = rgb(176, 112, 74), rgb(30, 22, 20)
TEAL, TEAL_D, TEAL_H = rgb(20, 104, 122), rgb(8, 40, 62), rgb(84, 186, 178); RED, RED_D, RED_H = rgb(158, 34, 26), rgb(86, 14, 16), rgb(214, 86, 50)
BRZ, BRZ_D, BRZ_H = rgb(196, 128, 54), rgb(84, 42, 18), rgb(250, 206, 122); CREAM = rgb(236, 214, 170)
met = lambda h: metal(h, BRZ, BRZ_D, BRZ_H)


def plume(u, v, du, dv, a=TEAL, d=TEAL_D, h=TEAL_H, edge=BRZ_H):
    H, A, C, G = feathers(u, v, du, dv); c = mix(mix(flat(d, len(u)), a, ss(0, .7, A)), h, ss(.35, .75, A) * .55 * (.6 + .5 * G)); c = mix(c, d, line(C, .035, .03) * .7); c = mix(c, d, (np.sin((A * 9 - np.abs(C) * 7) * 3.1) > .55) * .18)
    return mix(c, edge, ss(.80, .93, A) * .85) * (.72 + .35 * H)[:, None]


def paint(n, P, N, D):
    x, y, z = P.T
    if n == 'skin':
        Q = head_units(P, J); c = flat(SKIN, len(P)); m = (D['skin'] > -1) & (Q[:, 2] > -1.2) & (np.abs(Q[:, 0]) < 9.5) & (np.abs(Q[:, 1]) < 14); c[m] = paint_face(Q[m], E, SKIN, HAIR)[:, :]; return c
    if n == 'cuirass': u = np.arctan2(x - J['chest'][0], -(y - .01)) * .115; return plume(u, .80 - z + .06 * np.abs(x), .026, .021)
    if n == 'collar': q = norm((P - V(*J['neck'])) * V(1, 1, 1.15)); a = np.arctan2(x, -y + .008); h = .55 + .4 * np.cos(a * 26) * (q > .074) * (q < .092) - .5 * line(q - .073, .001, .001); c = met(h); j = np.hypot(((a * 8 / np.pi) % 1 - .5) * .030, q - .066); return mix(c, RED, 1 - ss(.0035, .0045, j))
    if n == 'kilt': d, w = dhoti(P, J, B, .3, .017, .0024, .024, 1.2); c = mix(mix(flat(RED_D, len(P)), RED, ss(-.9, .2, w)), RED_H, ss(.5, 1, w) * .45); e = z - (.318 + .030 * np.cos((x - J['hip'][0]) * 22) * (y < 0)); return mix(mix(c, TEAL_D, (e < .030) * .9), BRZ_H, np.maximum(line(e - .030, .0022, .001), line(e - .012, .003, .001)))
    if n == 'belt': a = np.arctan2(x - J['hip'][0], -y); v = z - .546 - .05 * (x - J['hip'][0]); q, h = flower(((a * 9 / np.pi) % 1 - .5) * .040, v, .015); c = met(np.maximum(.42 + .5 * h, .95 * line(np.abs(v) - .018, .003, .001))); return mix(c, TEAL, 1 - ss(.22, .3, q))
    if n == 'sash': _, w = fan(P, [(J['hip'][0] + .004, -.106, .535), (J['hip'][0] + .002, -.124, .44), (J['hip'][0] + .008, -.126, .34), (J['hip'][0] + .014, -.118, .235)], [.024, .031, .038, .044], 7); c = mix(flat(CREAM * .62, len(P)), CREAM, ss(-.8, .5, w)); return mix(mix(c, RED, line(z - .272, .010, .001) + line(z - .30, .003, .001)), TEAL, (z < .254) * 1.0)
    if n in ('bands', 'boss', 'mace'):
        if n == 'mace': k = angle(P, mace(0), mace(1)); return met(.35 + .6 * np.abs(np.cos(k * 4)))
        return met(.55 + .4 * np.sin(z * 900) * (n == 'bands') + .3 * N[:, 2])
    if n == 'greave': i = (np.abs(x - J['knL'][0]) < np.abs(x - J['knR'][0])); a = np.where(i, angle(P, J['knL'], J['anL'], J['toeL']), angle(P, J['knR'], J['anR'], J['toeR'])); return mix(plume(a * .048, .30 - z, .024, .024, RED, RED_D, RED_H), met(.6 + .3 * N[:, 2]), np.maximum(ss(.262, .266, z), ss(.088, .084, z)))
    if n == 'foot': h = .5 + .45 * np.sin(norm(P[:, :2] - np.where((x > .03)[:, None], V(J['anL'][0], J['anL'][1]), V(J['anR'][0], J['anR'][1]))) * 620); return metal(h, rgb(206, 150, 60), rgb(110, 58, 22), rgb(246, 208, 120))
    if n == 'horn': return flat(rgb(44, 34, 34), len(P)) + (N[:, 2:] * .10).clip(0)
    if n == 'turban': Q = head_units(P, J); s = np.sin(Q[:, 2] * 2.3 + np.abs(Q[:, 0]) * .9 - Q[:, 1] * .35); return mix(mix(mix(flat(RED_D, len(P)), RED, ss(-.9, 0, s)), RED_H, ss(.4, 1, s) * .5), BRZ_H, line(Q[:, 2] - 15.6 + .1 * Q[:, 1], .45, .15))
    if n == 'knot': Q = head_units(P, J); r = np.hypot(Q[:, 0], Q[:, 2] - 24.2); q, h = flower(Q[:, 0], Q[:, 2] - 24.2, 3.1); return np.where((h > .05)[:, None] & (Q[:, 1:2] < -5), met(.45 + .55 * h), mix(flat(RED, len(P)), RED_D, .5 + .5 * np.sin(r * 5)))
    if n == 'crest': Q = head_units(P, J); return mix(mix(flat(TEAL_D, len(P)), TEAL_H, ss(26, 32, Q[:, 2])), BRZ_H, ss(32.5, 34, Q[:, 2]))
    if n == 'shaft': return flat(rgb(86, 40, 26), len(P)) * (.9 + .15 * np.sin((P - GR) @ UP * 160))[:, None]
    return flat((.5, .5, .5), len(P))


def wing(m):                               # feather mantle hanging from the shoulders like folded wings
    rows = [[(.012, .092, .800), (.075, .098, .822), (.140, .090, .842), (.196, .070, .830), (.226, .040, .782)],
            [(.010, .112, .720), (.080, .128, .728), (.160, .124, .735), (.226, .100, .715), (.262, .062, .672)],
            [(.008, .122, .600), (.080, .148, .590), (.166, .150, .585), (.240, .128, .560), (.284, .088, .530)],
            [(.006, .124, .460), (.076, .160, .440), (.160, .168, .425), (.236, .148, .410), (.286, .108, .400)],
            [(.006, .128, .330), (.070, .172, .290), (.146, .184, .262), (.222, .166, .262), (.278, .126, .285)]]
    return np.array(rows) * [m, 1, 1]


def wing_paint(s, t, P):
    v = t * .56; big = ss(.42, .50, t); a = plume(s * .30, v, .034, .034); b = plume(s * .30, np.maximum(v - .235, 0) * .5, .043, .075, rgb(30, 74, 110), rgb(10, 26, 52), rgb(120, 180, 190), RED_H); c = mix(a, b, big); return mix(c, met(np.full(len(s), .8)), ss(.035, .025, t))


SHEETS = [(wing(1), wing_paint, .8), (wing(-1), wing_paint, .8)]


def keep(P): Q = head_units(P, J); h = (np.abs(Q - V(0, -5, 9)) < V(8.5, 9, 10)).all(1); a = np.minimum(norm(P - GR), norm(P - V(*J['wrL']) - V(-.02, -.04, -.02))) < .062; return .15 + .85 * h * (Q[:, 1] < 0) + .45 * a
def dens(P): Q = head_units(P, J); return 1 + 1.5 * ((np.abs(Q - V(0, -6, 9)) < V(8.5, 7.5, 11)).all(1)) + .2 * (norm(P - GR) < .06)


if __name__ == '__main__': build('garudapada', HERE, fields, paint, SHEETS, keep, dens, ('turban', 'knot', 'crest'))
