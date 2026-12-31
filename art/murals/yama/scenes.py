"""python scenes.py <输出夹> [名字…]：五幅画样（PNG，alpha 是金）。次序和内容照《正法念处经》卷四十七，构图、颜色、衣饰是设计，见 docs/sutra/places/yama-murals.md"""
import sys, os, math
import numpy as np
from brush import Wall, W, H, spline
from forms import *

SCARF = [[(-3.4, 9.4), (-2.4, 6.4), (-2.2, 3.6), (-1.2, 1.7), (0, 1.3), (1.2, 1.7), (2.6, 3.2), (2.8, 5.6), (4.2, 8.6)]]
KNEES = [[(-3.8, 8), (-3, 5.6), (-2.2, 3.4), (-1.1, 1.7), (.8, 1.6), (.9, 3.8), (-.4, 5), (-2.4, 5.4), (-4.4, 6.6)]]
FLOWN = [[(-.5, 1), (-1.6, -1), (-4, -.6), (-6, -1.8), (-9, -.8)], [(.2, 1.7), (-1.6, 4.4), (-4.6, 4.6), (-7, 5.6), (-10, 4.8)]]
UP = [[(-1.2, 1.4), (-3, 3.6), (-2.6, 6.6), (-3.6, 9.4), (-2.2, 12.6), (-3.4, 15)], [(1.2, 1.6), (3.2, 4), (2.6, 7), (4, 9.6), (3.2, 12.5), (4.6, 15.4)]]

def wind(w, lines, c='gold', a=.7):
    for p in lines: q = spline(p); w.line(q, .6, c, a)

def hell(w):                                                          # 「首下足上，普身炎然……猶如金舒迦樹，上從天處下墮」「唯獨無伴」「見八地獄」
    w.wash([(0, 'blue'), (.25, 'night'), (.6, (30, 20, 44)), (1, (84, 26, 28))]); w.glow(546, 620, 640, 'red', .75, 300)
    for u, s, d in ((60, 34, -1), (210, 44, 1), (330, 26, 1)): cloud(w, u, 66 + s * .3, s, d)
    hall(w, 160, 72, 104, roof=('green', 'mint'))
    w.r = np.random.default_rng(4)
    ridge(w, 420, 8, 190, [((24, 26, 44), (70, 50, 74)), ((38, 26, 40), (110, 48, 52))], lines=5); ridge(w, 486, 9, 120, [((34, 22, 34), (130, 48, 40)), ((26, 26, 42), (92, 44, 58))], lines=4)
    for i in range(17): flame(w, i * 70 - 14, 520, w.u(60, 104), w.u(-.2, .2), ('rust', 'red', 'flame'))
    for i in range(8): x = 78 + i * 134; b = 548 + (i % 2) * 20; fort(w, x, b, 46)
    for i in range(30): flame(w, i * 38 - 6, 616, w.u(44, 78), w.u(-.25, .25))
    x, y, s, t = 650, 330, 23, 2.15                                   # 一个天人，独自斜着往下落；身后拖着火，是「普身炎然」
    at = lambda *p: put(p, x, y, s, t)
    for p, k in ((((-1.4, 2.2), (-2.8, 5), (-2.6, 8.4), (-4, 11.5)), 1), (((1.5, 2.4), (3, 5.2), (2.9, 8.6), (4.4, 12)), 1.05), (((-.9, 4.6), (-2.2, 8), (-1.7, 11.6), (-2.8, 15)), 1.15), (((1, 4.8), (2.2, 8.2), (2, 12), (3.2, 15.6)), 1.15), (((-.2, 6), (-.7, 9.6), (.3, 13), (-.6, 17)), 1.3), (((.6, 7), (1.2, 10.4), (.9, 13.4), (1.9, 16.4)), 1)): tongue(w, at(*p), s * .95 * k)
    being(w, FALL, x, y, s, t, scarfs=UP, d=-1, halo=None, skirt=('rust', 'rose'), eyes='shut', scarfc=('green', 'mint'), nod=.95, folds=7, sash=None)
    for p in (((-1.3, 1.6), (-2, 3.4), (-1.9, 5.2)), ((1.4, 1.8), (2, 3.6), (2, 5.6)), ((-3.6, -.5), (-3.5, 1), (-3.9, 2.6)), ((3.8, -.1), (3.8, 1.4), (4.4, 3))): tongue(w, at(*p), s * .26, ('red', 'flame', 'gold'))
    for k in range(26): a = w.u(0, 1); flower(w, 250 + a * 330 + w.u(-60, 60), 90 + a * 220 + w.u(-50, 30), w.u(2.5, 5), ('red', 'flame'))   # 花鬘散落

def fort(w, x, y, s):                                                 # 铁城：八座一样，只有门里透火光
    iron = ((30, 28, 44), (74, 62, 84)); w.poly([[x - s, y], [x + s, y], [x + s * .94, y - s * .62], [x - s * .94, y - s * .62]], iron[0], to=iron[1], way='down', line='gold', lw=.5)
    for k in np.linspace(-.84, .84, 7): w.poly([[x + (k - .08) * s, y - s * .6], [x + (k + .08) * s, y - s * .6], [x + (k + .08) * s, y - s * .76], [x + (k - .08) * s, y - s * .76]], iron[1], line='gold', lw=.35)
    a = np.linspace(math.pi, 0, 14); w.poly(np.vstack([np.stack([x + np.cos(a) * s * .24, y - s * .26 - np.sin(a) * s * .22], 1), [[x + s * .24, y], [x - s * .24, y]]]), 'red', to='flame', way='down', line='gold', lw=.6)
    for k in (-.96, .96): w.poly([[x + (k - .16) * s, y], [x + (k + .16) * s, y], [x + (k + .13) * s, y - s * .86], [x + (k - .13) * s, y - s * .86]], iron[0], to=iron[1], way='down', line='gold', lw=.4); w.poly([[x + (k - .19) * s, y - s * .84], [x + (k + .19) * s, y - s * .84], [x + (k + .19) * s, y - s * .95], [x + (k - .19) * s, y - s * .95]], iron[1], line='gold', lw=.4)
    w.poly([[x - s * .34, y - s * .6], [x + s * .34, y - s * .6], [x + s * .3, y - s * .92], [x - s * .3, y - s * .92]], iron[0], to=iron[1], way='down', line='gold', lw=.4); w.poly(spline([[x - s * .5, y - s * .9], [x - s * .28, y - s * 1.02], [x, y - s * 1.1], [x + s * .28, y - s * 1.02], [x + s * .5, y - s * .9]]), 'rust', to='red', way='down', line='gold', lw=.5)

def ghosts(w):                                                        # 「生曠野中……頭髮覆面覆身……猶如被燒樹……少水如露渧許，亦不可得」；右上角是从前「嗅好香來」的天处
    w.wash([(0, 'night'), (.34, (66, 60, 88)), (.56, (176, 118, 78)), (1, (92, 54, 44))]); w.glow(250, 210, 300, 'flame', .45); w.disc(250, 176, 40, 'red', to='flame', band=20, line='gold'); w.ring(250, 176, 48, .5, 'gold')
    ridge(w, 330, 8, 120, [((52, 62, 96), (128, 112, 124)), ((70, 58, 74), (160, 116, 92)), ((44, 74, 92), (120, 124, 124))], lines=5)
    for k, (y, c) in enumerate(((346, (156, 100, 66)), (404, (134, 82, 56)), (470, (108, 64, 48)))):
        p = spline([[-20, y + 14], [140, y - 12], [330, y + 10], [560, y - 14], [800, y + 12], [980, y - 8], [1120, y + 10]]); w.poly(np.vstack([p, [[1120, 640], [-20, 640]]]), c, to=mix(c, 'brown', .5), way='down'); w.line(p, .8, 'gold')
        for j in (10, 20, 32): w.line(p + [0, j], .4, mix(c, 'ink', .35), .8)
    for x in range(20, 1092, 54):                                    # 裂开的地
        u, v = x + w.u(-14, 14), w.u(430, 586); w.line(spline([[u, v], [u + 12, v + 7], [u + 22, v + 3], [u + 38, v + 11]]), .7, 'brown'); w.line(spline([[u + 22, v + 3], [u + 26, v - 7]]), .5, 'brown')
    bare(w, 118, 470, 220); bare(w, 958, 452, 150, -1)
    w.disc(842, 128, 150, 'night', ry=98, to='blue', band=60, a=.86); w.disc(842, 128, 150, 'night', ry=98, a=0, line='gold', lw=.8); w.disc(842, 128, 142, 'night', ry=91, a=0, line='gold', lw=.4)     # 记得的天处
    tree(w, 928, 196, 128, ('deep', 'leaf'), ('white', 'rose')); hall(w, 760, 176, 84, roof=('green', 'mint')); being(w, STAND, 852, 98, 9, scarfs=SCARF, skirt=('red', 'rose'), halo='green', folds=3)
    for k in range(10): flower(w, 730 + w.u(0, 200), 50 + w.u(0, 130), 3.2, ('white', 'rose'))
    for k in range(4): w.line(spline([[748 + k * 9, 212 + k * 3], [728 + k * 5, 240 + k * 2], [752 + k * 3, 268], [700 + k * 4, 286 - k * 3], [668, 292]]), [1.1, .7, .3], 'gold')     # 一缕金线：想起从前
    ghost(w, 330, 312, 21, .9); ghost(w, 516, 372, 20, .1, sit=True); ghost(w, 652, 306, 22, .7, flip=True); ghost(w, 800, 396, 18, 0, True, True); w.disc(516, 474, 38, 'brown', ry=4, a=.5); w.disc(792, 486, 34, 'brown', ry=4, a=.5)
    p = [462, 262]; w.blob([[p[0], p[1] - 16], [p[0] + 6, p[1] - 3], [p[0], p[1] + 5], [p[0] - 6, p[1] - 3]], 'sky', to='white', band=4, line='gold', lw=.7); w.ring(p[0], p[1] - 3, 15, .4, 'gold'); w.ring(p[0], p[1] - 3, 20, .3, 'gold')       # 一滴水
    ember(w, [(318, 420), (356, 400), (626, 420), (664, 398), (498, 474), (560, 482), (770, 490)], 26); ember(w, [(60, 560), (230, 578), (430, 566), (700, 574), (880, 560), (1040, 578)], 40)
    for x, y, s, f, t in ((176, 246, 11, False, 0), (62, 292, 9, False, .2), (560, 246, 10, True, -.1), (1020, 280, 10, True, 0), (412, 214, 8, True, .2)): bird(w, x, y, s, ('ink', 'iron'), f, t, True)

def bare(w, x, y, h, d=1):                                           # 烧过的树
    for p, t in (([(0, 0), (.02, -.3), (-.04, -.55), (.03, -.85)], .05), ([(0, -.4), (.16, -.6), (.2, -.86)], .024), ([(0, -.32), (-.2, -.52), (-.3, -.78)], .024), ([(-.03, -.58), (-.14, -.74), (-.12, -.96)], .016), ([(.12, -.56), (.3, -.64), (.4, -.8)], .014), ([(-.2, -.52), (-.36, -.56), (-.46, -.7)], .012), ([(.02, -.7), (.1, -.86), (.08, -1.02)], .012)): q = put(p, x, y, h, 0, d < 0); w.line(spline(q), [t * h, t * h * .6, .5], (40, 28, 34)); w.line(spline(q) + [t * h * .3, 0], [.8, .5, .2], 'flame')

def beasts(w):                                                        # 「生於三處——水、陸、空行……迭相食噉……百千種受」
    w.wash([(0, 'blue'), (.3, 'sky'), (.45, 'pale'), (.62, 'leaf'), (1, 'blue')]); w.glow(560, 200, 420, 'cream', .5, 170)
    for u, v, s, d in ((90, 60, 30, -1), (420, 44, 22, 1), (820, 58, 34, -1)): cloud(w, u, v, s, d)
    ridge(w, 268, 9, 128, [('blue', 'pale'), ('green', 'mint'), ('deep', 'leaf')], cap='green', lines=5)
    p = spline([[-20, 268], [200, 250], [460, 272], [720, 252], [960, 270], [1120, 256]]); w.poly(np.vstack([p, [[1120, 420], [-20, 420]]]), 'green', to='mint', way='up'); w.line(p, .8, 'gold')
    for k in range(46): tuft(w, w.u(0, 1092), w.u(290, 392), w.u(6, 10), 'deep')
    tree(w, 78, 372, 200, ('deep', 'leaf')); tree(w, 1030, 366, 190, ('green', 'mint'), lean=-.05); tree(w, 566, 330, 104, ('deep', 'leaf'))
    beast(w, 250, 330, 15, 'tiger'); beast(w, 420, 348, 13); beast(w, 520, 318, 12); beast(w, 650, 350, 13, look=2); beast(w, 800, 316, 12); beast(w, 880, 352, 11)
    bird(w, 250, 150, 17); bird(w, 350, 116, 15, turn=-.1); bird(w, 450, 156, 14); bird(w, 560, 110, 13, ('rose', 'white')); bird(w, 180, 92, 19, ('earth', 'ochre'), turn=.25, hook=True); bird(w, 760, 150, 13, ('mint', 'white'), True); bird(w, 670, 176, 11, ('white', 'pale'), True); bird(w, 960, 134, 18, ('ink', 'ash'), True, -.2, True)
    waves(w, 398, 12, 36); makara(w, 330, 512, 22)
    for u, v, s, c, t in ((536, 470, 16, ('red', 'rose'), .1), (600, 520, 18, ('ochre', 'cream'), -.12), (560, 568, 14, ('white', 'pale'), 0), (700, 484, 15, ('white', 'rose'), .06), (716, 552, 17, ('red', 'rose'), -.1), (830, 510, 15, ('ochre', 'cream'), .1)): fish(w, u, v, s, c, turn=t)
    for u, v, s in ((930, 566, 20), (1010, 540, 15), (890, 588, 13)): shell(w, u, v, s)
    lotus(w, 1010, 470, 22); lotus(w, 60, 450, 20, ('blue', 'white')); lotus(w, 924, 452, 16, ('white', 'white'))

def shell(w, x, y, s):                                                # 贝
    w.blob(put([(-1, .3), (-.9, -.5), (0, -1), (.9, -.5), (1, .3), (.4, .6), (-.4, .6)], x, y, s), 'rose', to='white', band=s * .4, line='gold', lw=.6)
    for k in np.linspace(-.8, .8, 7): w.line([[x, y + s * .5], [x + k * s, y - s * (.95 - abs(k) * .6)]], .4, 'gold')

def people(w):                                                        # 「有貧有富」；造井施水、施病人药、俭时施食、礼拜合掌
    w.wash([(0, 'blue'), (.3, 'sky'), (.42, 'cream'), (.6, 'mint'), (1, 'leaf')])
    for u, v, s, d in ((160, 50, 26, -1), (560, 40, 30, 1), (960, 66, 24, -1)): cloud(w, u, v, s, d)
    ridge(w, 250, 10, 130, [('blue', 'pale'), ('green', 'mint'), ('sky', 'white'), ('deep', 'leaf')], cap='green', lines=5)
    for y, c in ((246, ('leaf', 'mint')), (352, ('green', 'leaf')), (470, ('deep', 'green'))): p = spline([[-20, y], [180, y - 14], [420, y + 8], [680, y - 10], [900, y + 8], [1120, y - 6]]); w.poly(np.vstack([p, [[1120, 640], [-20, 640]]]), c[1], to=c[0], way='down', line='gold', lw=.8)
    for k in range(5): p = spline([[-10, 268 + k * 14], [100, 262 + k * 14], [230 - k * 12, 268 + k * 13]]); w.line(p, 4.5, ('ochre', 'cream')[k % 2]); w.line(p + [0, 5], .5, 'gold')     # 田
    for k in range(60): tuft(w, w.u(240, 1080), w.u(362, 580) if k % 2 else w.u(270, 340), w.u(5, 9), 'deep')
    hut(w, 96, 410, 84); hut(w, 206, 392, 60); hall(w, 930, 330, 190, tiers=2, roof=('blue', 'sky')); stupa(w, 560, 318, 96)
    tree(w, 316, 350, 130, ('deep', 'leaf')); tree(w, 754, 330, 120, ('green', 'mint'), ('red', 'rose')); tree(w, 1064, 420, 150, ('deep', 'leaf'))
    f = lambda pose, x, y, s, rb, **k: being(w, pose, x, y, s, halo=None, crown=False, robe=rb, skirt=k.pop('skirt', rb), folds=4, **k); grey = (168, 164, 160); T1, T2, T3 = ('white', 'cream'), ('red', 'rose'), ('ochre', 'cream')
    pray = dict(elL=(-.2, 3.1), haL=(1.5, 2.3), elR=(1.3, 3.1), haR=(1.8, 2.2)); hang = dict(elL=(-1.6, 3.2), haL=(-1.45, 4.9)); hold = dict(elL=(-.8, 3.1), haL=(1.7, 3.1), elR=(1.5, 3.2), haR=(2.3, 3))
    pull = dict(elL=(-1.7, 2.6), haL=(1.5, 2.6), elR=(2, 2.9), haR=(2.2, 4)); head = dict(elR=(2.3, .9), haR=(.95, -1.7)); lean = dict(**hang, elR=(1.9, 3), haR=(2.6, 3.4)); drink = dict(elL=(-.9, 2.8), haL=(.8, 1.4), elR=(1.9, 2.5), haR=(1.1, 1.3)); beg = dict(elL=(-.5, 3.3), haL=(2.1, 3.5), elR=(1.5, 3.4), haR=(2.6, 3.7)); pat = dict(**hang, elR=(1.8, 3.2), haR=(2.3, 4.7)); show = dict(**hang, elR=(2.2, 2.8), haR=(3.4, 2.2)); pole = dict(elL=(-1.5, 3.1), haL=(.2, 3.6), elR=(1.9, 2.7), haR=(2.4, 1.3))
    f(KNEEL, 474, 296, 10, ('blue', 'pale')); f(KNEEL, 640, 296, 10, ('rust', 'rose'), flip=True, edit=dict(head=(.35, .3), haL=(1.9, 1.7), haR=(2, 1.5))); f(STAND, 436, 262, 9.5, ('ochre', 'cream'), edit=pray, cap=T1); f(STAND, 684, 262, 9, ('green', 'mint'), flip=True, edit=dict(elL=(-1.5, 2.5), haL=(.6, 1.1), elR=(1.9, 2.4), haR=(1.2, .9))); flower(w, 672, 264, 5)
    well(w, 196, 548, 46); f(STAND, 122, 420, 13, ('earth', 'ochre'), edit=pull, cap=T3); w.line([[141, 454], [150, 472], [172, 486], [190, 546]], .9, 'cream'); jar(w, 190, 546, 9)     # 旷野造井：拉绳、顶罐、喝水
    f(STAND, 278, 424, 13, ('red', 'rose'), flip=True, edit=head); jar(w, 277, 386, 15); f(KNEEL, 344, 470, 12, ('ash', 'pale'), flip=True, hair=grey, edit=drink); bowl(w, 331, 485, 7)
    w.poly(put([(-4, 0), (4, 0), (4.6, 1.4), (-4.6, 1.4)], 566, 540, 17), 'ochre', to='cream', way='down', line='gold'); sick(w, 566, 526, 13); f(KNEEL, 474, 452, 13, ('green', 'mint'), edit=dict(haL=(2.9, 3.2), haR=(3.1, 3), elL=(.5, 3.5), elR=(1.5, 3.4))); bowl(w, 516, 494, 8)      # 施病人药
    f(STAND, 652, 420, 13, ('blue', 'pale'), edit=pat); f(STAND, 690, 474, 7.8, ('ochre', 'cream'), flip=True, edit=pray)
    f(STAND, 906, 388, 14.5, ('red', 'flame'), flip=True, edit=hold, skirt=('rust', 'red'), cap=('blue', 'sky')); bowl(w, 875, 430, 12, True); f(KNEEL, 812, 430, 12.5, ('ash', 'cream'), edit=beg, hair=grey); f(STAND, 752, 414, 12, ('brown', 'earth'), edit=lean, cap=T3); w.line([[784, 446], [787, 536]], 1.2, 'ochre')      # 俭时施食
    w.line([[1006, 560], [1006, 356]], 1.4, 'gold'); w.poly(spline([[926, 372], [952, 346], [1006, 328], [1056, 346], [1080, 372]]), 'red', to='rose', way='up', line='gold'); [w.line([[u, 372], [u, 380]], 1, 'gold') for u in range(932, 1080, 12)]; f(STAND, 972, 392, 13.5, ('green', 'mint'), edit=pole); f(STAND, 1044, 468, 8, ('blue', 'pale'), flip=True, edit=show)
    for k in range(26): flower(w, w.u(0, 1092), w.u(566, 588), 4, [('white', 'rose'), ('red', 'rose'), ('blue', 'pale')][k % 3])

def jar(w, x, y, s): w.blob(put([(-.4, -1), (-.3, -.7), (-.8, 0), (-.5, .8), (.5, .8), (.8, 0), (.3, -.7), (.4, -1)], x, y, s), 'rust', to='flame', band=s * .4, line='gold', lw=.5)
def hut(w, x, y, s): 
    w.poly([[x - s * .42, y], [x + s * .42, y], [x + s * .4, y - s * .42], [x - s * .4, y - s * .42]], 'ochre', to='cream', way='up', line='brown'); w.poly([[x - s * .1, y], [x + s * .12, y], [x + s * .12, y - s * .3], [x - s * .1, y - s * .3]], 'brown'); w.poly(spline([[x - s * .62, y - s * .32], [x - s * .3, y - s * .66], [x, y - s * .82], [x + s * .3, y - s * .66], [x + s * .62, y - s * .32]]), 'earth', to='ochre', way='up', line='brown')
    for k in np.linspace(-.5, .5, 11): w.line([[x + k * s * .3, y - s * .78 + abs(k) * s * .2], [x + k * s * 1.14, y - s * .34]], .5, 'brown')
def stupa(w, x, y, s):                                                # 小塔：印度式的覆钵
    for k, h in ((.62, 0), (.54, .1), (.46, .2)): w.poly([[x - s * k, y - h * s], [x + s * k, y - h * s], [x + s * k, y - (h + .1) * s], [x - s * k, y - (h + .1) * s]], 'white', to='cream', way='down', line='gold')
    a = np.linspace(math.pi, 0, 24); w.poly(np.stack([x + np.cos(a) * s * .4, y - s * .3 - np.sin(a) * s * .42], 1), 'white', to='cream', band=12, line='gold', lw=.9); w.line(spline([[x - s * .39, y - s * .4], [x, y - s * .34], [x + s * .39, y - s * .4]]), 1.6, 'red'); w.poly([[x - s * .1, y - s * .7], [x + s * .1, y - s * .7], [x + s * .13, y - s * .84], [x - s * .13, y - s * .84]], 'gold'); w.line([[x, y - s * .8], [x, y - s * 1.24]], 1.2, 'gold')
    for k in range(4): w.disc(x, y - s * (.9 + k * .09), s * (.15 - k * .03), 'red', ry=s * .022, line='gold', lw=.5)
def well(w, x, y, s): w.disc(x, y + s * .16, s * .92, 'cream', ry=s * .42, to='ochre', band=8, line='gold'); w.disc(x, y, s * .92, 'white', ry=s * .4, line='gold'); w.disc(x, y, s * .7, 'night', ry=s * .29, to='sky', band=8, line='gold')
def bowl(w, x, y, s, food=False): 
    if food: w.disc(x, y - s * .2, s * .75, 'white', ry=s * .55, line='gold', lw=.4)
    w.blob(put([(-1, -.2), (1, -.2), (.7, .5), (0, .75), (-.7, .5)], x, y, s), 'blue', to='sky', band=3, line='gold', lw=.6)
def sick(w, x, y, s):                                                 # 卧着的病人：盖着被
    face(w, x - s * 3.6, y - s * .5, s * .95, -1.1, 0, ('skin', 'flesh'), 'shut'); w.blob(put([(-2.7, .4), (-2.4, -1.1), (0, -1.5), (2.6, -1.2), (4, -.6), (4.2, .5)], x, y, s), 'rust', to='rose', band=s * .6, line='gold')
    for k in (-1.4, -.2, 1, 2.2): w.line(spline(put([(k, -1.3), (k + .4, -.4), (k + .2, .4)], x, y, s)), .5, 'gold')

def heaven(w):                                                        # 「見彼天處、帝釋王處，有佛世尊釋迦牟尼說法勢力，令彼帝釋閉塞惡道」；照全站的规矩不画佛：座、背光、光轮空着。左边善业将尽、花鬘萎了的天人；上面「種種業網」
    w.wash([(0, 'night'), (.35, 'blue'), (.62, 'sky'), (1, 'green')]); w.glow(560, 250, 430, 'cream', .55, 260)
    for a in np.linspace(-1.5, 1.5, 25): w.line([[560 + math.sin(a) * 120, 262 - math.cos(a) * 130], [560 + math.sin(a) * 250, 262 - math.cos(a) * 215]], [.9, .2], 'gold', .8)        # 光
    net(w); 
    for u, v, s, d in ((70, 250, 30, -1), (1010, 246, 32, 1), (300, 196, 22, -1), (830, 190, 22, 1)): cloud(w, u, v, s, d)
    ridge(w, 318, 10, 84, [('green', 'mint'), ('blue', 'pale'), ('deep', 'leaf')], cap='green')
    p = spline([[-20, 322], [240, 306], [560, 318], [860, 306], [1120, 322]]); w.poly(np.vstack([p, [[1120, 640], [-20, 640]]]), 'green', to='mint', way='up', line='gold', lw=.9)
    hall(w, 880, 350, 210, roof=('blue', 'sky'), tiers=2, n=5); tree(w, 232, 372, 236, ('deep', 'leaf'), ('red', 'rose')); tree(w, 1040, 400, 180, ('green', 'mint'), ('white', 'rose')); tree(w, 452, 334, 150, ('deep', 'leaf')); tree(w, 664, 334, 150, ('deep', 'leaf'))
    waves(w, 540, 4, 30, ('blue', 'sky'))
    seat(w, 560, 246, 25)
    x, y = 384, 336; being(w, KNEEL, x, y, 17.5, scarfs=KNEES, crown=False, halo='green', skirt=('red', 'rose')); w.disc(446, 480, 20, 'cream', ry=6, line='gold')                               # 帝释：「整服一廂，去頭天冠，頂禮佛足」
    for u, h in ((-11, 15), (0, 21), (11, 15)): w.blob([[446 + u - 6, 478], [446 + u, 478 - h], [446 + u + 6, 478]], 'gold'); w.disc(446 + u, 475 - h * .4, 2.6, 'red' if u else 'blue')
    being(w, KNEEL, 744, 344, 15.5, scarfs=KNEES, flip=True, skirt=('blue', 'pale'), halo='blue', scarfc=('red', 'rose')); being(w, STAND, 826, 330, 14.5, scarfs=SCARF, flip=True, skirt=('green', 'mint'), halo='green', scarfc=('ochre', 'cream'), edit=dict(elL=(-.2, 3.1), haL=(1.5, 2.3), elR=(1.3, 3.1), haR=(1.8, 2.2)))
    being(w, FLY, 346, 104, 12, scarfs=FLOWN, skirt=('red', 'rose')); being(w, FLY, 780, 104, 12, scarfs=FLOWN, flip=True, skirt=('ochre', 'cream'), scarfc=('blue', 'pale'))
    fade(w, 116, 398, 15)
    for u, v, r, c in ((60, 556, 24, ('red', 'white')), (200, 574, 20, ('blue', 'white')), (330, 560, 22, ('white', 'white')), (470, 580, 18, ('red', 'white')), (700, 572, 20, ('blue', 'white')), (820, 556, 24, ('red', 'white')), (950, 578, 20, ('ochre', 'white')), (1050, 556, 22, ('white', 'white'))): lotus(w, u, v, r, c)
    for k in range(34): flower(w, w.u(260, 860), w.u(40, 330), w.u(2.4, 4.4), [('white', 'rose'), ('red', 'rose')][k % 2])

def fade(w, x, y, s):                                                 # 快要退的天人：低着头，衣色淡了，花鬘落在地上
    being(w, KNEEL, x, y, s, turn=.0, scarfs=[], halo=None, skirt=('ash', 'cream'), skin=((214, 190, 168), (160, 122, 108)), eyes='shut', sash='ash', edit=dict(head=(.5, .35), haL=(1.5, 4.8), haR=(1.9, 5), elL=(-.2, 3.4), elR=(1.3, 3.5)))
    for k in range(9): a = k / 9 * 6.28; flower(w, x + s * 4.6 + math.cos(a) * 15, y + s * 6.9 + math.sin(a) * 6, 4, ('ochre', 'cream'))
def net(w):                                                           # 业网：一张金线的网罩在天上
    f = lambda i, j: (i * 42 + (j % 2) * 21, 8 + j * 17 + 15 * math.sin((i * 42 + (j % 2) * 21) / 1092 * 9.42) ** 2 * (j / 5))
    for j in range(5):
        for i in range(-1, 27):
            for k in ((0, 1) if j % 2 else (-1, 0)): a, b = f(i, j), f(i + k, j + 1); w.line([a, b], .5, 'gold', .8)
            if j: w.disc(*f(i, j), 1.6, 'gold')
    for i in range(-1, 27): u, v = f(i, 5); w.disc(u, v + 3, 3, 'red' if i % 2 else 'mint', line='gold', lw=.5)

def border(w):                                                        # 四边：朱底、连珠、金线
    for a, b, c, d in ((0, 0, W, 12), (0, H - 12, W, H), (0, 0, 12, H), (W - 12, 0, W, H)): w.poly([[a, b], [c, b], [c, d], [a, d]], 'rust')
    for i in range(1, 78): 
        for y in (6, H - 6): w.disc(i * 14, y, 3.1, 'gold' if i % 4 == 0 else 'mint')
    for i in range(1, 43):
        for x in (6, W - 6): w.disc(x, i * 14 + .5, 3.1, 'gold' if i % 4 == 0 else 'mint')
    for m in (1, 12): w.line([[m, m], [W - m, m], [W - m, H - m], [m, H - m], [m, m]], .8, 'gold')

SCENES = dict(hell=hell, ghosts=ghosts, beasts=beasts, people=people, heaven=heaven)
if __name__ == '__main__':
    os.makedirs(sys.argv[1], exist_ok=True)
    for i, (k, f) in enumerate(SCENES.items()):
        if len(sys.argv) > 2 and k not in sys.argv[2:]: continue
        w = Wall(11 + i); f(w); border(w); w.done().save(os.path.join(sys.argv[1], k + '.png')); print(k, flush=True)
