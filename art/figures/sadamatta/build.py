"""Sadamatta, guardian of the upper stair (#698): his joy is taken from the name; the rest is design, see docs/sutra/figures/stair-guardians.md.

  blender -b --factory-startup -P build.py              -> model.glb   (-- --draft: quick texture). Needs ../garudapada/guardian.py
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'garudapada'))
from guardian import *

B = 1.05
J = dict(hip=(-.030, .004, .508), chest=(-.002, -.004, .690), neck=(.006, .010, .784), head0=(.004, .002, .838), chin=(.004, -.008, .812), R=frame(-8, 2, -9),
         shR=(-.146, .006, .754), elR=(-.262, .002, .700), wrR=(-.256, -.058, .822), shL=(.146, .008, .744), elL=(.262, .040, .618), wrL=(.166, -.030, .556),
         hpR=(-.082, .004, .508), knR=(-.098, -.012, .280), anR=(-.086, .014, .062), toeR=(-.32, -1, 0), hpL=(.040, .004, .494), knL=(.124, -.062, .288), anL=(.176, -.030, .062), toeL=(.62, -1, 0))
E = dict(brow=-.35, hook=.0, browW=.8, tache=.75, curl=1, smile=1, cheek=.7)
BODY = body(J, B, belly=1.0)
hR, GR = hand(J['wrR'], (-.10, -.12, 1), (.10, -1, -.1), 'open', 1, size=1.12)
hL, _ = hand(J['wrL'], (-.50, -.74, -.40), (-.78, .42, .1), 'rest', -1, size=1.08)
hip = V(*J['hip']); fx = hip[0] + .004
FAN = ([(fx, -.112, .520), (fx + .002, -.132, .44), (fx + .006, -.128, .33), (fx + .010, -.108, .20), (fx + .014, -.098, .150)], [.026, .034, .042, .050, .056])


def hemline(p): return .215 + .026 * np.cos((p[:, 0] - hip[0]) * 19) * (p[:, 1] < 0) + .006 * np.sin(np.arctan2(p[:, 1], p[:, 0] - hip[0]) * 14)


def fields(P):
    x, y, z = P.T; D = {}; raw = solid(P, BODY); H, Q = head(P, J, E); D['skin'] = np.min([raw, H, solid(P, hR), solid(P, hL)], 0)
    q = P - V(*J['chest']); neck = norm((P - V(*J['neck'])) * V(1, 1, 1.15)); arm = np.abs(q[:, 0]) - .116 - .3 * np.clip(.70 - z, 0, .1) - .035 * ss(.71, .78, z)
    D['vest'] = slab(raw, .008, .540 - z, z - .80, .060 - neck, arm); D['collar'] = slab(raw, .015, .056 - neck, neck - .096 - .005 * np.abs(np.cos(np.arctan2(x, -y + .008) * 10)), .68 - z)
    D['dhoti'], _ = dhoti(P, J, B, hemline, .013, .0021, .025, 1.1)
    wa = Ell(hip + V(0, -.006, .016), (.118, .102, .10)).f(P); tilt = z - .530 - .07 * (x - hip[0]) + .10 * np.clip(-y, 0, 1); D['belt'] = smax(wa - .006, np.abs(tilt) - .021, .005); D['fan'], _ = fan(P, *FAN, 7, .28)
    D['boss'] = Ell((fx, -.121, .518), (.024, .013, .024)).f(P)
    g = [ring(P, J['sh' + s], J['el' + s], .52, .0415, .013, .0055) for s in 'LR'] + [ring(P, J['el' + s], J['wr' + s], .78, .0285, .023, .0055) for s in 'LR'] + [ring(P, V(*J['an' + s]) + V(0, 0, .035), V(*J['an' + s]) - V(0, 0, .01), .45, .031, .013, .007) for s in 'LR']; D['bands'] = np.min(g, 0)
    D['ear'] = solid(Q, [Ell((m * 8.4, .2, 4.4), (1.6, 2.0, 2.2), .4) for m in (1, -1)], 30, 8) * HU
    s = wound(Q); t = solid(Q, [Ell((0, 1.6, 18.2), (9.6, 10.8, 7.4), 1), Ell((0, 1.8, 17.2), (10.0, 11.2, 3.4), 1.5)], 30, 8) - .22 * s; D['turban'] = np.maximum(t, 15.2 - .12 * Q[:, 1] - Q[:, 2]) * HU
    D['ball'] = (solid(Q, [Ell((5.4, -5.2, 25.0), (5.0, 4.7, 4.9), .8), Cap([(1.0, -6.5, 20.0), (4.0, -6.0, 22.5)], [2.2, 3.0], 1)], 30, 8) - .16 * np.sin(np.arctan2(Q[:, 0] - 5.4, Q[:, 2] - 25) * 9)) * HU
    return D


SKIN, HAIR = rgb(220, 158, 112), rgb(40, 26, 24)
SAFF, SAFF_D, SAFF_H = rgb(240, 152, 32), rgb(168, 70, 18), rgb(255, 214, 110); RUBY, RUBY_D, RUBY_H = rgb(168, 22, 62), rgb(88, 8, 38), rgb(232, 92, 116); PLUM = rgb(86, 26, 88)
GOLD = lambda h: metal(h, rgb(230, 176, 74), rgb(120, 62, 24), rgb(255, 238, 168))


def paint(n, P, N, D):
    x, y, z = P.T; k = len(P)
    if n == 'skin': Q = head_units(P, J); c = flat(SKIN, k); m = (Q[:, 2] > -1.2) & (np.abs(Q[:, 0]) < 9.5) & (np.abs(Q[:, 1]) < 14); c[m] = paint_face(Q[m], E, SKIN, HAIR); return c
    if n == 'vest':                        # brocade: gold flowers on ruby
        u = np.arctan2(x - J['chest'][0], -(y - .01)) * .115; v = .80 - z; j = np.floor(v / .034); uu = ((u / .040 + .5 * (j % 2)) % 1 - .5) * .040; q, h = flower(uu, (v / .034 % 1 - .5) * .034, .0115)
        return mix(flat(RUBY, k) * (.9 + .1 * np.sin(u * 240) ** 2)[:, None], GOLD(.35 + .6 * h), (h > .03) * .95)
    if n == 'collar': r = norm((P - V(*J['neck'])) * V(1, 1, 1.15)); a = np.arctan2(x, -y + .008); h = .55 + .4 * np.cos(a * 20 * (1 + (r > .078))) - .6 * line(r - .076, .0012, .0008); c = GOLD(h); i = a * 10 / np.pi; return mix(c, PLUM, 1 - ss(.0045, .0058, np.hypot(((i % 1) - .5) * .028, r - .088)))
    if n == 'dhoti': _, w = dhoti(P, J, B, .1, .013, .0021, .025, 1.1); e = z - hemline(P); c = cloth(w, SAFF, SAFF_D, SAFF_H, .7); return mix(mix(c, RUBY, (e < .034) * .95), GOLD(np.full(k, .8)), np.maximum(line(e - .034, .0024, .001), line(e - .008, .003, .001)))
    if n == 'fan': _, w = fan(P, *FAN, 7, .28); e = z - .150; c = cloth(w, SAFF, SAFF_D, SAFF_H); return mix(mix(c, RUBY, (e < .040) * .95), GOLD(.6 + .3 * w), np.maximum(line(e - .040, .0024, .001), line(e - .009, .0035, .001)))
    if n == 'belt': a = np.arctan2(x - hip[0], -y); v = z - .530 - .07 * (x - hip[0]) + .10 * np.clip(-y, 0, 1); return mix(GOLD(.5 + .45 * np.cos(v * 700)), PLUM, (np.abs(v) < .006) * (np.cos(a * 30) > .2) * .9)
    if n == 'boss': q, h = flower(x - fx, z - .518, .022); return mix(GOLD(.4 + .6 * h), RUBY, 1 - ss(.25, .32, q))
    if n in ('bands', 'ear'): return GOLD(.55 + .4 * np.sin(z * 950) * (n == 'bands') + .25 * N[:, 2])
    Q = head_units(P, J)
    if n == 'turban': s = wound(Q); c = cloth(s, RUBY, RUBY_D, RUBY_H); return mix(c, SAFF, ss(.80, .95, np.sin(Q[:, 2] * 1.15 + np.abs(Q[:, 0]) * .45 - Q[:, 1] * .17)) * .9)
    s = np.sin(np.arctan2(Q[:, 0] - 5.4, Q[:, 2] - 25) * 9); c = cloth(s, RUBY, RUBY_D, RUBY_H); q, h = flower(Q[:, 0] - 5.4, Q[:, 2] - 25, 2.5); return np.where(((h > .03) & (Q[:, 1] < -6))[:, None], GOLD(.4 + .6 * h), c)


def scarf(s, t, P): w = np.sin(s * 11 + t * 16); e = np.minimum(s, 1 - s); return mix(cloth(w, RUBY, RUBY_D, RUBY_H, .8), GOLD(np.full(len(s), .85)), np.maximum(line(e - .05, .045, .02), np.maximum(ss(.985, .99, t), ss(.015, .01, t))))


SHEETS = [(band([(.345, .030, .330, .030), (.300, .020, .420, .070), (.330, .030, .520, .075), (.285, .055, .600, .070), (.305, .100, .720, .085), (.250, .125, .900, .100), (.130, .135, 1.040, .105), (-.020, .135, 1.085, .105), (-.170, .125, 1.030, .100), (-.270, .095, .900, .085), (-.300, .040, .760, .070), (-.262, .030, .690, .065), (-.318, .040, .600, .075), (-.300, .035, .500, .070), (-.350, .030, .415, .025)],
                      [(1, .3, .2), (1, .5, 0), (1, .2, 0), (.7, 1, 0), (.3, 1, .1), (.1, 1, .3), (0, 1, .4), (0, 1, .4), (0, 1, .4), (-.3, 1, .2), (-.8, 1, 0), (-1, .6, 0), (-1, .3, 0), (-1, .5, 0), (-1, .3, .2)], 3, .12, 34), scarf, .85)]


def keep(P): Q = head_units(P, J); h = (np.abs(Q - V(0, -4, 11)) < V(10, 10, 12)).all(1); a = np.minimum(norm(P - GR), norm(P - V(*J['wrL']) - V(-.02, -.04, -.02))) < .066; return .15 + .55 * h * (Q[:, 1] < 0) + .3 * h + .5 * a
def dens(P): Q = head_units(P, J); return 1 + 1.5 * ((np.abs(Q - V(0, -6, 9)) < V(8.5, 7.5, 11)).all(1)) + .2 * (norm(P - GR) < .06)


if __name__ == '__main__': build('sadamatta', HERE, fields, paint, SHEETS, keep, dens, ('turban', 'ball'))
