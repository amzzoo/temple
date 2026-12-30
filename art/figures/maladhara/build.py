"""Maladhara ("garland holder"), guardian of the middle stair (#698). The garland is taken from his name; the rest is design, see docs/sutra/figures/stair-guardians.md.

  blender -b --factory-startup -P build.py              -> model.glb   (-- --draft: quick texture). Needs ../garudapada/guardian.py
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'garudapada'))
from guardian import *

B = .99
J = dict(hip=(.022, .004, .512), chest=(.004, -.006, .692), neck=(-.002, .010, .786), head0=(-.004, .002, .840), chin=(-.006, -.008, .815), R=frame(-9, 10, 4),
         shR=(-.140, .006, .759), elR=(-.212, .004, .630), wrR=(-.206, -.118, .682), shL=(.136, .006, .741), elL=(.196, .024, .606), wrL=(.206, -.108, .600),
         hpL=(.074, .004, .512), knL=(.088, -.014, .280), anL=(.082, .016, .062), toeL=(.30, -1, 0), hpR=(-.046, .004, .499), knR=(-.098, -.052, .284), anR=(-.124, -.004, .062), toeR=(-.55, -1, 0))
E = dict(brow=.55, hook=.2, browW=.72, tache=.35, smile=.12)
BODY = body(J, B); HOLD = .017
hR, GR = hand(J['wrR'], (.02, -1, .30), (0, .28, 1), 'grip', 1, HOLD, 1.08)
hL, GL = hand(J['wrL'], (-.02, -1, .22), (0, .20, 1), 'grip', -1, HOLD, 1.08)
hip = V(*J['hip']); fx = hip[0] - .012
FAN = ([(fx, -.092, .540), (fx - .004, -.118, .44), (fx - .006, -.122, .30), (fx - .008, -.104, .16), (fx - .010, -.090, .085)], [.026, .034, .042, .050, .058])
SASH = ([(fx + .040, -.094, .535), (fx + .052, -.116, .45), (fx + .060, -.118, .36), (fx + .062, -.108, .285)], [.012, .015, .017, .020])


def hemline(p): return .150 + .020 * np.cos((p[:, 0] - hip[0]) * 18) * (p[:, 1] < 0) + .006 * np.sin(np.arctan2(p[:, 1], p[:, 0] - hip[0]) * 14)


def fields(P):
    x, y, z = P.T; D = {}; raw = solid(P, BODY); H, Q = head(P, J, E); D['skin'] = np.min([raw, H, solid(P, hR), solid(P, hL)], 0)
    q = P - V(*J['chest']); neck = norm((P - V(*J['neck'])) * V(1, 1, 1.15)); arm = np.abs(q[:, 0]) - .112 - .3 * np.clip(.70 - z, 0, .1)
    dia = q[:, 2] - .035 - q[:, 0] * 1.05; w = np.sin((dia * .75 + q[:, 0] * .25) * 330 + np.sin(q[:, 0] * 30)); D['wrap'] = slab(raw, .0085 + .0016 * w, .545 - z, dia * .7, np.where(q[:, 0] > 0, -1, arm), q[:, 0] - .170)
    D['collar'] = slab(raw, .0145, .056 - neck, neck - .104 - .004 * np.abs(np.cos(np.arctan2(x, -y + .008) * 12)), .68 - z)
    D['dhoti'], _ = dhoti(P, J, B, hemline, .013, .0020, .026, 1.05)
    wa = Ell(hip + V(0, 0, .026), (.110, .088, .10)).f(P); tilt = z - .545 + .06 * (x - hip[0]); D['belt'] = smax(wa - .005, np.abs(tilt) - .019, .005)
    D['fan'], _ = fan(P, *FAN, 7, .26); D['sash'], _ = fan(P, *SASH, 3, .45, .002); D['knot'] = solid(P, [Ell((fx + .040, -.106, .540), (.022, .015, .018), .006), Ell((fx + .058, -.100, .546), (.017, .011, .012), .006)])
    g = [ring(P, J['sh' + s], J['el' + s], .50, .040, .0125, .0055) for s in 'LR'] + [ring(P, J['el' + s], J['wr' + s], .80, .0265, .0185, .0055) for s in 'LR'] + [ring(P, V(*J['an' + s]) + V(0, 0, .03), V(*J['an' + s]) - V(0, 0, .01), .45, .029, .009, .007) for s in 'LR']; D['bands'] = np.min(g, 0)
    D['ear'] = solid(Q, [Ell((m * 8.3, .2, 4.6), (1.5, 1.7, 1.9), .4) for m in (1, -1)], 30, 8) * HU
    st = np.sin(np.arctan2(Q[:, 0], -Q[:, 1]) * 26 + Q[:, 2] * .4); D['hair'] = np.maximum(solid(Q, [Ell((0, 1.8, 14.2), (8.5, 9.9, 9.4), 1), Ell((0, 4.5, 8.0), (6.4, 6.5, 6.5), 2), Ell((0, 2.0, 25.6), (4.4, 4.6, 5.0), 1.4)], 30, 8) - .10 * st, np.where(Q[:, 1] < 1.2, 16.6 - Q[:, 2], -9)) * HU
    a = np.arctan2(Q[:, 0], -(Q[:, 1] - 1.4)); r = np.hypot(Q[:, 0] / 8.9, (Q[:, 1] - 1.4) / 10.2); zz = Q[:, 2] - 18.2 - .9 * np.cos(a); D['wreath'] = (np.hypot((r - 1) * 9.3, zz * .9) - 1.75 - .28 * np.cos(a * 14)) * HU
    a2 = np.arctan2(Q[:, 0], -(Q[:, 1] - 2.0)); D['wreath2'] = (np.hypot(np.hypot(Q[:, 0], Q[:, 1] - 2.0) - 4.1, (Q[:, 2] - 23.4)) - 1.15 - .2 * np.cos(a2 * 9)) * HU
    return D


SKIN, HAIR = rgb(206, 148, 106), rgb(28, 22, 24)
IVORY, IVORY_D, IVORY_H = rgb(236, 226, 204), rgb(158, 140, 124), rgb(255, 252, 240); JADE, JADE_D, JADE_H = rgb(48, 140, 104), rgb(16, 70, 60), rgb(136, 206, 158)
ROSE, MARI, WHITE, LEAF = rgb(226, 84, 112), rgb(246, 160, 34), rgb(255, 246, 232), rgb(44, 112, 54)
GOLD = lambda h: metal(h, rgb(222, 170, 72), rgb(110, 64, 24), rgb(255, 232, 160))


def blooms(i, u, v, r):                    # one round flower on leaves; i picks its colour
    q, h = flower(u, v, r, 10); k = (np.floor(i) % 3).astype(int); c = np.stack([ROSE, WHITE, MARI])[k]; h2 = flower(u, v, r * .58, 8)[1]; c = c * (.52 + .5 * np.maximum(h, h2))[:, None]; c = np.where((h > .02)[:, None], c, LEAF * (.7 + .3 * np.sin(u * 900))[:, None])
    return mix(c, np.stack([rgb(255, 214, 90), rgb(250, 190, 60), rgb(196, 70, 24)])[k], 1 - ss(.16, .24, q))


def paint(n, P, N, D):
    x, y, z = P.T; k = len(P)
    if n == 'skin': Q = head_units(P, J); c = flat(SKIN, k); m = (Q[:, 2] > -1.2) & (np.abs(Q[:, 0]) < 9.5) & (np.abs(Q[:, 1]) < 14); c[m] = paint_face(Q[m], E, SKIN, HAIR); return c
    q = P - V(*J['chest'])
    if n == 'wrap': dia = q[:, 2] - .035 - q[:, 0] * 1.05; w = np.sin((dia * .75 + q[:, 0] * .25) * 330 + np.sin(q[:, 0] * 30)); e = -dia * .7; return mix(mix(cloth(w, JADE, JADE_D, JADE_H, .8), JADE_D, (e < .017) * .8), GOLD(np.full(k, .8)), np.maximum(line(e - .017, .0022, .001), line(e - .004, .002, .001)))
    if n == 'collar':
        r = norm((P - V(*J['neck'])) * V(1, 1, 1.15)); a = np.arctan2(x, -y + .008); c = GOLD(.5 + .45 * np.cos(a * 48)); i = a * 12 / np.pi; f = blooms(i, ((i % 1) - .5) * .026, r - .090, .0125); return np.where((r > .078)[:, None], f, mix(c, JADE_D, line(r - .068, .0035, .001) * .8))
    if n == 'dhoti': _, w = dhoti(P, J, B, .1, .013, .0020, .026, 1.05); e = z - hemline(P); c = cloth(w, IVORY, IVORY_D, IVORY_H, .75); return mix(mix(c, JADE, (e < .030) * .95), GOLD(np.full(k, .75)), np.maximum(line(e - .030, .0022, .001), line(e - .007, .0025, .001)))
    if n == 'fan': _, w = fan(P, *FAN, 7, .26); e = z - .085; c = cloth(w, IVORY, IVORY_D, IVORY_H); return mix(mix(c, JADE, (e < .036) * .95), GOLD(.6 + .3 * w), np.maximum(line(e - .036, .0022, .001), line(e - .008, .003, .001)))
    if n in ('sash', 'knot'): w = np.sin(x * 700); c = cloth(w, ROSE * .86, ROSE * .45, ROSE * 1.1); return mix(c, GOLD(.6 + .3 * w), np.maximum(line(z - .308, .004, .001), (z < .297) * 1.0)) if n == 'sash' else c
    if n == 'belt': a = np.arctan2(x - hip[0], -y); v = z - .545 + .06 * (x - hip[0]); h = .45 + .4 * np.cos(a * 40) * (np.abs(v) < .010) + .45 * line(np.abs(v) - .0145, .003, .001); return mix(GOLD(h), JADE_D, (np.abs(v) < .010) * (np.cos(a * 40) < -.2) * .9)
    if n == 'bands': return GOLD(.55 + .4 * np.sin(z * 950) + .2 * N[:, 2])
    if n == 'ear': return GOLD(.6 + .3 * N[:, 2])
    Q = head_units(P, J)
    if n == 'hair': st = np.sin(np.arctan2(Q[:, 0], -Q[:, 1]) * 26 + Q[:, 2] * .4); return mix(flat(HAIR, k), rgb(92, 70, 62), ss(.2, 1, st) * .6)
    if n == 'wreath': a = np.arctan2(Q[:, 0], -(Q[:, 1] - 1.4)); i = a * 7 / np.pi + .5; return blooms(i, ((i % 1) - .5) * 4.1, Q[:, 2] - 18.2 - .9 * np.cos(a), 2.05)
    a = np.arctan2(Q[:, 0], -(Q[:, 1] - 2.0)); i = a * 4.5 / np.pi + .5; return blooms(i + 1, ((i % 1) - .5) * 3.3, Q[:, 2] - 23.4, 1.6)


def garland(path, n):
    G = rope(path, 5, n, .13); L = np.linalg.norm(np.diff(curve(path, 40)[:, :3], axis=0), axis=1).sum()
    def col(s, t, P):                      # rings of flowers, each ring one kind
        i = t * L / .030; u = ((s * 5 + .5 * (np.floor(i) % 2)) % 1 - .5) * .030; return blooms(i, u, ((i % 1) - .5) * .030, .0162)
    return G, col, 1.25


r, A, C = .0205, GR + V(0, 0, .002), GL + V(0, 0, .002)
at = lambda p, dx, dy, dz, r: (p[0] + dx, p[1] + dy, p[2] + dz, r)
SWAG = garland([at(A, -.052, .004, -.115, .013), at(A, -.050, .002, -.060, r), at(A, -.030, 0, -.006, r * .95), at(A, 0, 0, 0, r * .9), at(A, .034, -.002, -.014, r), (A[0] + .078, -.186, .540, r), (-.052, -.196, .420, r * 1.05), (.018, -.200, .372, r * 1.15), (.086, -.196, .410, r * 1.05), (C[0] - .050, -.182, .520, r),
                at(C, -.026, -.002, -.016, r), at(C, 0, 0, 0, r * .9), at(C, .028, 0, -.008, r * .95), at(C, .046, .002, -.060, r), at(C, .050, .004, -.125, .013)], 36)


def shawl(s, t, P): w = np.sin(s * 14 + t * 5); e = np.minimum(s, 1 - s); return mix(cloth(w, JADE, JADE_D, JADE_H), GOLD(np.full(len(s), .8)), np.maximum(line(e - .06, .035, .02), ss(.96, .97, t)))


SHEETS = [SWAG, (band([(.085, -.030, .806, .05), (.115, .060, .790, .08), (.098, .108, .700, .10), (.090, .122, .560, .11), (.100, .132, .400, .12), (.108, .128, .260, .13)], [(.2, 1, .2), (1, .3, 0), (1, .1, 0), (1, 0, 0), (1, -.1, 0), (1, -.2, 0)], 3, .10, 9), shawl, .8)]


def keep(P): Q = head_units(P, J); h = (np.abs(Q - V(0, -4, 11)) < V(10, 10, 12)).all(1); a = np.minimum(norm(P - GR), norm(P - GL)) < .058; return .15 + .55 * h * (Q[:, 1] < 0) + .3 * h + .45 * a
def dens(P): Q = head_units(P, J); return 1 + 1.5 * ((np.abs(Q - V(0, -6, 9)) < V(8.5, 7.5, 11)).all(1)) + .2 * (np.minimum(norm(P - GR), norm(P - GL)) < .06)


if __name__ == '__main__': build('maladhara', HERE, fields, paint, SHEETS, keep, dens, ('hair', 'wreath2'))
