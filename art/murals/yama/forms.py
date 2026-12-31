"""塔壁画里的形：云、山、树、火、水、屋、人、天人、鸟兽。每一个都自己画，样子学敦煌：晕染、勾线、贴金。"""
import math
import numpy as np
from brush import C, W, H, col, mix, spline

R = lambda t: np.array([[math.cos(t), math.sin(t)], [-math.sin(t), math.cos(t)]])
def put(p, x, y, s=1., turn=0., flip=False): q = np.asarray(p, float) * [(-1 if flip else 1) * s, s]; return q @ R(turn) + [x, y]

def cloud(w, x, y, s, d=1, c=('sky', 'white'), tail=2.6, line='gold', a=1.):      # 朵云：如意头，尾巴往后飘
    for k in range(3):
        o = (k - 1) * .3; L = tail * (1 - .22 * abs(k - 1)); p = [[x - d * s * t * L, y + s * (o + .16 * math.sin(t * 5 + k * 2) - .25 * t * (k - 1))] for t in np.linspace(0, 1, 9)]; w.line(spline(p), [s * .24, s * .2, s * .12, .3], c[0], a); w.line(spline(p), [s * .13, s * .1, s * .05, .2], c[1], a * .8)
    lobes = [(-.1, .22, .34), (.42, .2, .32), (-.02, -.18, .36), (.38, -.12, .34), (.74, .06, .26)]
    for u, v, r in lobes: w.disc(x + d * u * s, y + v * s, r * s, c[0], a=a)
    for u, v, r in lobes: w.disc(x + d * u * s, y + v * s, r * s * .86, c[1], to=c[0], band=s * .22, a=a * .95)
    for u, v, r in lobes[2:]:
        t = np.linspace(.2, 5.2, 26); q = np.stack([x + d * (u * s + np.cos(t) * r * s * (.2 + .13 * t / 2)), y + v * s + np.sin(t) * r * s * (.2 + .13 * t / 2)], 1); w.line(q, .55, line, a)

def peak(w, x, y, h, b, c, lines=4, cap=None):                        # 一座山：顶上深、脚下淡，金线跟着山势
    k = w.u(-.12, .12); L = [[x - b, y], [x - b * .72, y - h * .34], [x - b * .42, y - h * .62], [x - b * .2 + k * b, y - h * .93], [x + k * b, y - h], [x + b * .2 + k * b, y - h * .9], [x + b * .46, y - h * .56], [x + b * .74, y - h * .3], [x + b, y]]; q = spline(L); w.poly(np.vstack([q, [[x + b, y + 6], [x - b, y + 6]]]), c[0], to=c[1], way='down')
    for i in range(lines):
        t = 1 - (i + 1) / (lines + 1.2); p = [[x + k * b * t + (u * b * (t * .95)), y - h * (1 - abs(u) ** 1.3) * t * .96 + 1] for u in np.linspace(-.82, .82, 13)]; w.line(spline(p), .45, 'gold' if i % 2 == 0 else c[0], .75)
    w.line(q, .9, 'gold'); 
    if cap: 
        for u in (-.24, 0, .22): tuft(w, x + (u + k) * b, y - h * (.99 - abs(u) * .5), h * .1 + 4, cap)

def tuft(w, x, y, s, c='leaf'):                                       # 山头的小树
    w.line([[x, y + 1], [x, y - s * .6]], .6, 'brown')
    for a in (-.9, -.45, 0, .45, .9): w.blob([[x, y - s * .4], [x + math.sin(a) * s * .5 - 1.5, y - s * .7 - math.cos(a) * s * .3], [x + math.sin(a) * s * .8, y - s * .5 - math.cos(a) * s * .8], [x + math.sin(a) * s * .5 + 1.5, y - s * .7 - math.cos(a) * s * .3]], c, to='mint', band=2)

def ridge(w, y, n, h, cs, x0=-40, x1=W + 40, cap=None, lines=4):
    o = list(range(n)); w.r.shuffle(o)
    for i in o: x = x0 + (x1 - x0) * (i + .5) / n + w.u(-8, 8); peak(w, x, y + w.u(0, 8), h * w.u(.62, 1.08), (x1 - x0) / n * w.u(.72, .95), cs[i % len(cs)], lines, cap if i % 2 == 0 else None)

def tree(w, x, y, h, c=('deep', 'leaf'), blossom=None, lean=0., n=11, spread=.42):    # 大树：一团一团的叶，每团一把扇
    top = [x + lean * h, y - h * .62]; T = [[x, y], [x - h * .02, y - h * .2], [x + lean * h * .5 + h * .02, y - h * .4], top]; w.line(spline(T), [h * .045, h * .028, h * .022, h * .012], 'brown'); w.line(spline(T) + [h * .008, 0], [h * .018, h * .01, h * .006, .3], 'earth'); spots = []
    for i in range(n): a = i * 2.4; r = math.sqrt((i + .4) / n) * spread * h; spots.append((top[0] + math.cos(a) * r * 1.08, top[1] - h * .08 + math.sin(a) * r * .62))
    for u, v in spots[::2]: w.line(spline([T[2], [(T[2][0] + u) / 2, (T[2][1] + v) / 2 + h * .02], [u, v]]), [h * .012, h * .006, .5], 'brown')
    for u, v in sorted(spots, key=lambda k: k[1]):
        s = h * .135 * w.u(.9, 1.15); w.disc(u, v, s, c[0], ry=s * .72)
        for k in range(9): a = -math.pi * (k + .5) / 9 + (0 if k % 2 else .06); leaf(w, u, v + s * .28, s * (1.02 if k % 2 else .9), a, c)
        if blossom: 
            for k in range(3): flower(w, u + w.u(-.6, .6) * s, v + w.u(-.5, .3) * s, s * .24, blossom)

def leaf(w, x, y, s, a, c, line='gold'): p = put([[0, 0], [s * .4, -s * .16], [s * .78, -s * .12], [s, 0], [s * .78, s * .12], [s * .4, s * .16]], x, y, 1, a); w.blob(p, c[0], to=c[1], band=s * .13); w.line([[x, y], [x + math.cos(a) * s * .9, y + math.sin(a) * s * .9]], .35, line, .8)
def flower(w, x, y, r, c=('red', 'rose')): 
    for k in range(5): a = k * 1.2566 - 1.57; w.disc(x + math.cos(a) * r * .55, y + math.sin(a) * r * .55, r * .5, c[0], to=c[1], band=r * .4)
    w.disc(x, y, r * .28, 'gold')
def lotus(w, x, y, r, c=('red', 'white')):
    for a in (-1.25, 1.25, -.85, .85, -.42, .42, 0): p = put([[0, 0], [-r * .26, -r * .5], [0, -r], [r * .26, -r * .5]], x, y, 1, a); w.blob(p, c[0], to=c[1], band=r * .16, line='gold', lw=.35)

def flame(w, x, y, h, lean=0., c=('rust', 'red', 'flame', 'gold')):   # 火：一层套一层的火舌
    for k, cc in enumerate(c):
        q = 1 - k * .23; a = h * q; b = a * .27; p = [[x, y], [x - b, y - a * .16], [x - b * .92 + lean * a * .2, y - a * .42], [x - b * .2 + lean * a * .5, y - a * .62], [x - b * .35 + lean * a * .8, y - a * .82], [x + lean * a, y - a], [x + b * .3 + lean * a * .75, y - a * .72], [x + b * .95 + lean * a * .4, y - a * .5], [x + b * 1.02, y - a * .2]]; w.blob(p, cc)
    b = h * .27; w.line(spline([[x - b, y - h * .16], [x - b * .92 + lean * h * .2, y - h * .42], [x - b * .2 + lean * h * .5, y - h * .62], [x - b * .35 + lean * h * .8, y - h * .82], [x + lean * h, y - h]]), .6, 'gold')

def hall(w, x, y, s, wall='white', roof=('blue', 'sky'), n=4, tiers=1):    # 殿：台基、红柱、圆拱的顶、金刹
    for t in range(tiers):
        q = s * (1 - .34 * t); b = y - t * s * .5; w.poly([[x - q * .56, b], [x + q * .56, b], [x + q * .52, b - s * .06], [x - q * .52, b - s * .06]], 'cream', line='gold'); w.poly([[x - q * .46, b - s * .06], [x + q * .46, b - s * .06], [x + q * .46, b - s * .32], [x - q * .46, b - s * .32]], wall, to='cream', way='down')
        for i in range(n):
            u = x - q * .46 + q * .92 * (i + .5) / n; r = q * .92 / n * .3; a = np.linspace(math.pi, 0, 12); arch = np.stack([u + np.cos(a) * r, b - s * .2 - np.sin(a) * r], 1); w.poly(np.vstack([arch, [[u + r, b - s * .06], [u - r, b - s * .06]]]), 'night', line='gold', lw=.5)
        for i in range(n + 1): u = x - q * .46 + q * .92 * i / n; w.line([[u, b - s * .06], [u, b - s * .32]], s * .013, 'red')
        top = b - s * .32; w.poly(spline([[x - q * .6, top], [x - q * .5, top - s * .05], [x - q * .36, top - s * .15], [x, top - s * .19], [x + q * .36, top - s * .15], [x + q * .5, top - s * .05], [x + q * .6, top]]), roof[1], to=roof[0], way='down', line='gold', lw=.8)
        for u in np.linspace(-.42, .42, 9): w.line(spline([[x + u * q * .6, top - s * .17 + abs(u) * s * .08], [x + u * q * 1.25, top - 1]]), .35, 'gold')
    top -= s * .19; w.line([[x, top + 2], [x, top - s * .14]], .9, 'gold'); w.disc(x, top - s * .05, s * .026, 'gold'); w.disc(x, top - s * .15, s * .016, 'gold')

# ---------- 人 ----------
def face(w, x, y, r, turn, d, c, eyes='open'):                       # 头：r 是半个头高；d 脸朝哪边（-1 左、1 右、0 正面）
    q = lambda p: put(np.asarray(p, float) * r, x, y, 1, turn); w.blob(q([[0, -1], [.62, -.72], [.74, -.1], [.52, .58], [.06, 1], [-.46, .6], [-.74, -.08], [-.62, -.72]]), c[1], to=c[0], band=r * .4); e = .2 * d
    for s in (-1, 1): 
        u = e + s * .32; k = 1 - .3 * (s * d > 0) * abs(d); w.line(spline(q([[u - .21 * k, -.17], [u, -.27], [u + .21 * k, -.19]])), r * .032, 'ink')
        if eyes == 'open': w.line(spline(q([[u - .2 * k, .05], [u, -.03], [u + .2 * k, .04]])), r * .045, 'ink'); w.disc(*q([[u + .04 * d, .05]])[0], r * .065, 'ink')
        else: w.line(spline(q([[u - .19 * k, .0], [u, .07], [u + .19 * k, .0]])), r * .05, 'ink')
    w.line(spline(q([[e * 1.2 - .02, -.1], [e * 1.5 + .06 * (d or .6), .28], [e * 1.2 - .06, .33]])), r * .03, 'flesh'); w.line(spline(q([[e * 1.1 - .17, .56], [e * 1.1, .53], [e * 1.1 + .17, .56]])), r * .045, 'red')

def arm(w, a, b, c, t, skin, band=True):                              # 肩、肘、手；t 肩头粗细
    w.line(spline([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b, [(c[0] + b[0]) / 2, (c[1] + b[1]) / 2], c]), [t, t * .92, t * .74, t * .66, t * .5], skin[1]); w.line(spline([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b, [(c[0] + b[0]) / 2, (c[1] + b[1]) / 2], c]), [t * .7, t * .62, t * .48, t * .42, t * .3], skin[0])
    v = np.subtract(c, b); v = v / (np.hypot(*v) + 1e-6); n = np.array([-v[1], v[0]]); h = np.add(c, v * t * .7); w.blob([np.subtract(c, n * t * .5), np.add(h, v * t * .9 - n * t * .35), np.add(h, v * t * 1.3), np.add(h, v * t * .7 + n * t * .45), np.add(c, n * t * .5)], skin[0], line='flesh', lw=.3)
    if band: 
        for p, k in ((np.add(a, np.subtract(b, a) * .45), .95), (np.add(b, np.subtract(c, b) * .86), .66)): m = np.array([-(b[1] - a[1]), b[0] - a[0]] if k > .8 else [-v[1], v[0]], float); m /= np.hypot(*m) + 1e-6; w.line([p - m * t * k, p + m * t * k], t * .16, 'gold')

def scarf(w, p, t, c=('green', 'mint')):                              # 飘带：面和背两个颜色
    q = spline(p, n=14); w.line(q, [t * .7, t * 1.3, t, t * 1.35, t * .8, t * .15], c[0]); w.line(q + [t * .2, t * .15], [t * .3, t * .65, t * .4, t * .7, t * .3, .1], c[1]); w.line(q, .35, 'gold')

def deva(w, J, s, skin=('skin', 'flesh'), skirt=('red', 'rose'), scarfs=(), scarfc=('green', 'mint'), d=1, turn=0., halo='green', crown=True, eyes='open', hem=None, folds=5, hair='ink', back=True, toes=True, robe=None, sash='blue', cap=None):
    """天人。J：head neck chest waist hip、肩 肘 手 各两个（L 在左）、膝 脚 各两个；s：头的半高"""
    P = {k: np.asarray(v, float) for k, v in J.items()}
    if halo: w.disc(*P['head'], s * 2.05, halo, to='mint', band=s * .9, line='gold', lw=.9); w.ring(*P['head'], s * 1.72, .4, 'gold')
    if back: 
        for p in scarfs: scarf(w, p, s * .36, scarfc)
    legs = [[P['hip'], P['kneeL'], P['footL']], [P['hip'], P['kneeR'], P['footR']]]; ax = P['neck'] - P['hip']; ax /= np.hypot(*ax) + 1e-6; n = np.array([-ax[1], ax[0]]); n = n * (1 if (P['shR'] - P['shL']) @ n > 0 else -1)
    for l in legs: v = l[2] - l[1]; v /= np.hypot(*v) + 1e-6; w.line(spline([l[2] - v * s * .4, l[2] + v * s * .2, l[2] + v * s * .62 + (n * s * .3 * d if toes else 0)]), [s * .24, s * .24, s * .12], skin[0])
    side = lambda l, e: spline([l[0] + n * e * s * .74 + ax * s * .1, (l[0] + l[1]) / 2 + n * e * s * .95, l[1] + n * e * s * .62, (l[1] + l[2]) / 2 + n * e * s * .55, l[2] + n * e * s * .72 - ax * s * .1])      # 裙：一整片，褶子顺着两腿
    A, B = side(legs[0], -1), side(legs[1], 1); m = np.linspace(0, 1, 13)[:, None]; hemline = A[-1] * (1 - m) + B[-1] * m + np.sin(m * 18.8) * s * .16 * ax; w.poly(np.vstack([A, hemline, B[::-1]]), skirt[0], to=skirt[1], band=s * .75, line=skirt[0], lw=.6); w.line(spline(hemline), s * .09, 'gold')
    for k in np.linspace(.12, .88, folds): q = A * (1 - k) + B * k; w.line(q[len(q) // 9:], .4, 'gold'); w.line(q[len(q) // 9:] + n * s * .1, s * .05, skirt[0], .6)
    if hem is not None: 
        for h in hem: w.blob(h, skirt[0], to=skirt[1], band=s * .4, line='gold', lw=.4)
    wd = np.hypot(*(P['shR'] - P['shL'])) / 2
    far, near = ('L', 'R') if d >= 0 else ('R', 'L'); limb = (lambda t: (arm(w, P['sh' + t], P['el' + t], P['ha' + t], s * .3, skin, False), w.line(spline([P['sh' + t], P['el' + t], P['el' + t] * .35 + P['ha' + t] * .65]), [s * .44, s * .46, s * .62], robe[0]), w.line(spline([P['sh' + t], P['el' + t], P['el' + t] * .4 + P['ha' + t] * .6]), [s * .26, s * .26, s * .36], robe[1]))) if robe else (lambda t: arm(w, P['sh' + t], P['el' + t], P['ha' + t], s * .37, skin)); limb(far)
    body = [P['neck'] - n * s * .3, P['shL'], P['chest'] - n * wd * .82, P['waist'] - n * s * (.86 if robe else .62), P['hip'] - n * s * .8, P['hip'] + n * s * .8, P['waist'] + n * s * (.86 if robe else .62), P['chest'] + n * wd * .82, P['shR'], P['neck'] + n * s * .3]; w.blob(body, (robe or skin[::-1])[0], to=(robe or skin[::-1])[1], band=s * .55, line=None if robe else 'flesh', lw=.4)
    if robe: w.line(spline([P['neck'] - n * s * .42, P['chest'] - ax * s * .2, P['waist'] + n * s * .3]), s * .12, 'white')
    elif sash: w.line(spline([P['shL'] + ax * s * .1, P['chest'] - n * s * .2, P['waist'] + n * s * .62 - ax * s * .4]), [s * .2, s * .34, s * .3], sash); w.line(spline([P['shL'] + ax * s * .1, P['chest'] - n * s * .2, P['waist'] + n * s * .62 - ax * s * .4]), .4, 'gold')
    w.line(spline([P['hip'] - n * s * .8 + ax * s * .22, P['hip'] + ax * s * .02, P['hip'] + n * s * .8 + ax * s * .22]), s * .17, 'green'); w.line(spline([P['hip'] - n * s * .8 + ax * s * .22, P['hip'] + ax * s * .02, P['hip'] + n * s * .8 + ax * s * .22]), s * .07, 'gold')
    for r, t in () if robe else ((.95, .1), (1.45, .06)): w.line(spline([P['neck'] - n * s * .62 * r - ax * s * .3, P['neck'] - ax * s * (.62 * r + .3), P['neck'] + n * s * .62 * r - ax * s * .3]), s * t, 'gold')
    w.line([P['neck'] - ax * s * .3, P['neck'] + ax * s * .5], s * .3, skin[1]); limb(near)
    hx, hy = P['head']; q = lambda p: put(np.asarray(p, float) * s, hx, hy, 1, turn); w.blob(q([[-.86, .5], [-.95, -.3], [-.62, -1.05], [0, -1.28], [.62, -1.05], [.95, -.3], [.86, .5], [0, .3]]), hair); face(w, hx, hy, s, turn, d, skin, eyes)
    w.blob(q([[-.72, -.42], [-.6, -.98], [0, -1.22], [.6, -.98], [.72, -.42], [.3, -.72], [-.3, -.72]]), hair)
    if cap:                                                          # 缠头
        w.blob(q([[-.95, -.5], [-1, -1.15], [-.3, -1.6], [.5, -1.55], [1, -1.1], [.9, -.5], [0, -.72]]), cap[0], to=cap[1], band=s * .4, line='gold', lw=.4)
        for k in (-.5, .1, .6): w.line(spline(q([[k - .5, -.62], [k, -1.1], [k + .2, -1.52]])), .4, cap[0])
    else: w.blob(q([[-.34, -1.1], [-.4, -1.55], [0, -1.86], [.4, -1.55], [.34, -1.1]]), hair)
    if crown:
        w.line(spline(q([[-.74, -.66], [0, -.92], [.74, -.66]])), s * .08, 'gold')
        for u, v, r in ((-.5, -.98, .2), (0, -1.2, .27), (.5, -.98, .2)): w.disc(*q([[u, v]])[0], s * r, 'gold'); w.disc(*q([[u, v]])[0], s * r * .5, 'red' if u else 'blue')

# 姿势：以头的半高为 1，头在 (0, 0)，y 往下。place 转到画面上
STAND = dict(head=(0, 0), neck=(.05, 1.15), shL=(-1.15, 1.6), shR=(1.2, 1.6), chest=(.1, 2.6), waist=(.25, 3.7), hip=(.15, 4.7), elL=(-1.75, 3.1), haL=(-.7, 3.9), elR=(2.1, 2.9), haR=(2.5, 1.5), kneeL=(-.35, 7.2), footL=(-.75, 9.8), kneeR=(.7, 7.2), footR=(.75, 9.9))
FALL = dict(head=(0, 0), neck=(.1, 1.1), shL=(-1.2, 1.45), shR=(1.25, 1.6), chest=(.05, 2.6), waist=(-.2, 3.7), hip=(-.1, 4.7), elL=(-2.6, .7), haL=(-3.7, -.7), elR=(2.7, 1.1), haR=(3.9, -.2), kneeL=(-1.5, 6.6), footL=(-.4, 8.9), kneeR=(1., 7.1), footR=(2.1, 9.3))
KNEEL = dict(head=(0, 0), neck=(-.15, 1.1), shL=(-1.05, 1.6), shR=(.85, 1.6), chest=(-.3, 2.6), waist=(-.55, 3.6), hip=(-.7, 4.6), elL=(-.2, 3.1), haL=(1.45, 2.25), elR=(1.1, 3.1), haR=(1.6, 2.2), kneeL=(1.2, 6.9), footL=(-2.2, 7.3), kneeR=(2.1, 5.6), footR=(-1.4, 6.7))
FLY = dict(head=(0, 0), neck=(-.5, .95), shL=(-1.5, .9), shR=(.2, 1.7), chest=(-1.2, 1.9), waist=(-2.1, 2.6), hip=(-3., 2.9), elL=(-.3, -.3), haL=(1.2, -.9), elR=(1.4, 2.4), haR=(2.7, 1.9), kneeL=(-5., 2.2), footL=(-7.4, 2.), kneeR=(-5., 3.4), footR=(-7.2, 3.3))
def place(P, x, y, s, turn=0., flip=False, **edit): return {k: put([v], x, y, s, turn, flip)[0] for k, v in {**P, **edit}.items()}
def swap(J): return {({'L': 'R', 'R': 'L'}.get(k[-1]) and k[:-1] + {'L': 'R', 'R': 'L'}[k[-1]]) if k[-1] in 'LR' and k[:2] in ('sh', 'el', 'ha', 'kn', 'fo') else k: v for k, v in J.items()}
def being(w, pose, x, y, s, turn=0., flip=False, scarfs=(), d=1, edit={}, **k):
    J = place(pose, x, y, s, turn, flip, **edit); J = swap(J) if flip else J; deva(w, J, s, d=-d if flip else d, turn=turn, scarfs=[put(q, x, y, s, turn, flip) for q in scarfs], **k)

def ghost(w, x, y, s, reach=0., flip=False, sit=False):               # 饿鬼：「身猶如被燒樹」「頭髮覆面覆身」，只画影子似的瘦身，不画伤
    c, l = (58, 42, 46), (120, 72, 54); q = lambda *p: put(p, x, y, s, 0, flip); L = lambda p, t, k=c: w.line(spline(p), [v * s for v in t], k)
    if sit: legs = [q((-.3, 4.7), (1.9, 2.9), (1.8, 5.2)), q((-.5, 4.8), (1.1, 3.2), (1, 5.3))]
    else: legs = [q((-.4, 4.4), (.5, 6.2), (-.5, 8.4)), q((-.2, 4.4), (1.2, 6), (1.3, 8.4))]
    arms = [q((-.7, 1.5), (-1.1, 3), (.3 + reach, 3.6 - reach * .6)), q((.6, 1.5), (1.5 + reach * .5, 2.6 - reach * .3), (2.4 + reach, 1.6 - reach * .9))]
    for g in legs: L(g, [.3, .2, .24, .14, .12]); L(g, [.12, .07, .1, .05, .04], l); w.line([g[2], g[2] + [(-1 if flip else 1) * s * .7, 0]], s * .13, c)
    L(q((.1, .8), (-.35, 2), (-.55, 3.2), (-.35, 4.5)), [.3, .62, .5, .42]); w.disc(*q((-.2, 3.6))[0], s * .72, c, ry=s * .62)
    for k in range(4): L(q((-.62, 1.7 + k * .36), (0, 1.85 + k * .36), (.36, 1.6 + k * .36)), [.05, .04], l)
    for g in arms: L(g, [.22, .13, .15, .09]); L(g, [.08, .05, .05, .03], l); [w.line([g[2], g[2] + [(-1 if flip else 1) * s * (.34 - .1 * abs(k)), s * k * .22]], s * .05, c) for k in (-1, 0, 1)]
    w.disc(*q((.15, 0))[0], s * .72, c, ry=s * .85)
    for k in range(17): u = -.85 + k * .1; L(q((u * .5, -.8), (u * 1.15 - .1, .4), (u * 1.3 - .3 + w.u(-.15, .15), 1.7 + w.u(0, 1.7) * (1 - abs(u) * .4))), [.1, .1, .03], 'ink' if k % 3 else (74, 34, 30))
def ember(w, p, s):                                                   # 身上的火：细细几点金红
    for x, y in p: flame(w, x, y, s * w.u(.7, 1.3), w.u(-.2, .2), ('red', 'flame', 'gold'))

def buddha(w, x, y, s):                                               # 坐像：佛头的中心在 (x, y)
    t = np.linspace(0, 2 * np.pi, 60)
    for k, c in ((1, 'green'), (.88, 'night'), (.8, 'red'), (.68, 'blue'), (.6, 'deep')): w.blob(np.stack([x + np.sin(t[:-1]) * s * 4.6 * k, y + s * 2.6 - np.cos(t[:-1]) * s * 5.2 * k - s * .9 * k * np.clip(np.cos(t[:-1]), 0, 1) ** 24], 1), c, line='gold', lw=.7)
    for k in range(40): a = k / 40 * 6.2832; w.line([[x + math.sin(a) * s * 3.7, y + s * 2.6 - math.cos(a) * s * 4.25], [x + math.sin(a) * s * 4.02, y + s * 2.6 - math.cos(a) * s * 4.6]], .45, 'gold')
    for k, c in ((2.3, 'gold'), (2.2, 'mint'), (1.85, 'green')): w.disc(x, y, s * k, c)
    b = y + s * 6.9
    for r, c, h in ((3.9, ('blue', 'pale'), 1.25), (3.6, ('red', 'white'), 1.05)):
        for k in np.linspace(-1, 1, 11): v = x + k * s * r; w.blob([[v - s * .52, b - s * .1], [v - s * .5 + k * s * .1, b + s * h * .55], [v + k * s * .25, b + s * h], [v + s * .5 + k * s * .1, b + s * h * .55], [v + s * .52, b - s * .1]], c[0], to=c[1], band=s * .3, line='gold', lw=.4)
    w.disc(x, b, s * 4.2, 'green', ry=s * .5, to='mint', band=s * .4, line='gold')
    q = lambda *p: put(p, x, y, s); w.blob(q((-1.6, 5.2), (-3.9, 5.9), (-4, 6.7), (-2, 7.05), (0, 6.9), (2, 7.05), (4, 6.7), (3.9, 5.9), (1.6, 5.2)), 'rust', to='red', band=s * .7, line='gold', lw=.6)
    for k in (-1, 1): 
        for j in range(4): w.line(spline(q((k * (.5 + j * .3), 5.5 + j * .1), (k * (2 + j * .25), 5.8 + j * .22), (k * (3.6 - j * .3), 6.45 + j * .1))), .4, 'gold')
    w.blob(q((-.55, 1.2), (-1.7, 1.7), (-2.25, 3.2), (-2.3, 4.7), (-1.5, 5.6), (1.5, 5.6), (2.3, 4.7), (2.25, 3.2), (1.7, 1.7), (.55, 1.2)), 'rust', to='red', band=s * .8, line='gold', lw=.6)
    w.blob(q((-.5, 1.2), (.5, 1.2), (.95, 1.9), (.5, 2.8), (-.35, 3.4), (-.9, 2.2)), 'flesh', to='skin', band=s * .4)
    for j in range(6): w.line(spline(q((1.5 - j * .1, 1.6 + j * .28), (.5 - j * .25, 3 + j * .38), (-1.4 + j * .06, 2.7 + j * .5))), .45, 'gold')
    for g in (q((-1.8, 2.3), (-2.1, 3.7), (-1.1, 3.1)), q((1.8, 2.3), (2.2, 4.1), (.6, 5.1))): w.line(spline(g), [s * .5, s * .55, s * .4], 'red'); w.line(spline(g), .4, 'gold')
    w.blob(q((-1.28, 3.25), (-1.42, 2.5), (-1.3, 1.62), (-1.05, 1.42), (-.8, 1.62), (-.72, 2.4), (-.48, 2.2), (-.44, 2.45), (-.7, 3.1)), 'skin', line='flesh', lw=.45); [w.line(q((-1.2 + k * .15, 2.3), (-1.18 + k * .14, 1.62)), .4, 'flesh') for k in range(1, 4)]; w.blob(q((-.9, 5.1), (0, 4.8), (.9, 5), (.7, 5.45), (-.6, 5.5)), 'skin', line='flesh', lw=.35)
    w.line(q((0, .7), (0, 1.5)), s * .36, 'flesh')
    for k in (-1, 1): w.disc(*q((k * .84, .2))[0], s * .15, 'skin', ry=s * .46)
    w.blob(q((-.84, .1), (-.9, -.5), (-.5, -1.05), (-.36, -1.45), (0, -1.6), (.36, -1.45), (.5, -1.05), (.9, -.5), (.84, .1)), (28, 44, 78)); face(w, x, y, s, 0, 0, ('skin', 'flesh'), 'shut'); w.disc(*q((0, -.42))[0], s * .07, 'white')

# ---------- 鸟兽、鱼 ----------
def beast(w, x, y, s, kind='deer', flip=False, look=0.):              # 朝右跑：身长约 5 s
    q = lambda *p: put(p, x, y, s, 0, flip); A, B = dict(deer=((186, 110, 62), (240, 204, 150)), tiger=((206, 124, 48), (246, 214, 150)), ox=((96, 80, 84), (178, 168, 168)))[kind]; T = 1.5 if kind != 'deer' else 1
    for g, c in ((q((-1.7, .2), (-2.7, 1.1), (-3.6, 1.9)), 0), (q((1.6, .3), (2.7, .8), (3.7, 1.1)), 0), (q((-1.6, .2), (-1.9, 1.5), (-2.8, 2.5)), 1), (q((1.5, .4), (2.1, 1.5), (3.2, 2)), 1)): w.line(spline(g), [s * .42 * T, s * .24 * T, s * .15 * T, s * .12 * T], A if c else mix(A, 'ink', .3)); w.disc(*g[2], s * .14 * T, 'ink')
    w.blob(q((-2.2, -.2), (-1.6, -.75), (0, -.62), (1.5, -.85), (2.1, -.2), (1.5, .65), (0, .5), (-1.5, .7)), A, to=B, band=s * .5, line='ink', lw=.35)
    if kind == 'deer':
        w.line(spline(q((1.6, -.3), (2.3, -1.2), (2.6 - look, -2.2))), [s * .5, s * .3, s * .22], A); hd = q((2.6 - look, -2.2))[0]; f = (-1 if flip else 1) * (-1 if look > 1 else 1)
        w.blob(put([[-.3, -.25], [.3, -.35], [1.15, .15], [1.05, .4], [.2, .35], [-.3, .2]], *hd, s, 0, f < 0), A, to=B, band=s * .2, line='ink', lw=.3); w.disc(hd[0] + f * s * .35, hd[1] - s * .02, s * .08, 'ink'); w.blob(put([[-.2, -.2], [-.8, -.5], [-.35, 0]], *hd, s, 0, f < 0), A)
        for k in (0, .3): w.line(spline(put([[k, -.3], [-.3 + k, -1.1], [-.1 + k, -1.8]], *hd, s, 0, f < 0)), [s * .09, s * .06, s * .03], 'brown'); w.line(put([[-.28 + k, -1], [.25 + k, -1.4]], *hd, s, 0, f < 0), s * .045, 'brown')
        for u, v in ((-1.3, -.3), (-.7, -.1), (-.1, -.35), (.5, -.1), (1, -.4), (-1, .15)): w.disc(*q((u, v))[0], s * .1, 'white')
        w.line(spline(q((-2.1, -.3), (-2.5, -.6))), s * .14, 'white')
    else:
        w.line(spline(q((1.4, -.3), (2.2, -.8), (2.7, -.9))), [s * .8, s * .62, s * .5], A); w.disc(*q((2.9, -1))[0], s * .86, A, to=B, band=s * .3, line='ink', lw=.4); w.disc(*q((3.4, -.7))[0], s * .4, B, line='ink', lw=.3); [w.line(spline(q((2.45 + k * .25, -1.75), (2.6 + k * .2, -1.45))), s * .06, 'ink') for k in range(3)]
        for u in (2.5, 3.1): w.disc(*q((u, -1.75))[0], s * .24, A, line='ink', lw=.3)
        for u in (2.9, 3.35): w.disc(*q((u, -1.12))[0], s * .09, 'gold'); w.disc(*q((u, -1.12))[0], s * .045, 'ink')
        w.line(spline(q((3.2, -.5), (3.5, -.38), (3.75, -.55))), s * .05, 'red')
        for k in np.arange(-1.9, 2.3, .42): w.line(spline(q((k, -.75), (k + .12, -.3), (k - .05, .1))), [s * .02, s * .09, s * .02], 'ink')
        w.line(spline(q((-2, -.3), (-3, -.4), (-3.4, -1.2), (-4.1, -1.3))), [s * .16, s * .14, s * .1], A)
def bird(w, x, y, s, c=('white', 'pale'), flip=False, turn=0., hook=False):
    q = lambda *p: put(p, x, y, s, turn, flip)
    for g in (((.2, 0), (-.5, -1.4), (-1.9, -2.3), (-1.4, -1.1), (-.6, .1)), ((.4, 0), (.9, -1.5), (.5, -2.9), (-.2, -1.6), (-.3, 0))): w.blob(q(*g), c[0], to=c[1], band=s * .3, line='gold', lw=.4)
    for k in range(4): w.line(q((-.1 - k * .1, -.3), (-.9 - k * .25, -1.5 - k * .1)), .3, 'ink', .7)
    w.blob(q((-1.7, .35), (-.6, -.25), (.6, -.3), (1.1, -.1), (.5, .35), (-.5, .45)), c[0], to='white', band=s * .3); w.line(spline(q((.7, -.1), (1.3, -.25), (1.9, -.5) if not hook else (1.45, -.2))), [s * .2, s * .12, s * .12], c[0]); e = (1.95, -.52) if not hook else (1.4, -.25); w.disc(*q(e)[0], s * (.2 if not hook else .28), 'red' if not hook else c[0]); w.blob(q((e[0] + .1, e[1] - .12), (e[0] + (.8 if not hook else .5), e[1] + (.05 if not hook else .2)), (e[0] + .1, e[1] + .14)), 'ochre'); w.disc(*q((e[0] + .06, e[1] - .06))[0], s * .05, 'ink')
    w.blob(q((-1.5, .25), (-2.5, .1), (-2.4, .5), (-1.4, .45)), c[0])
def fish(w, x, y, s, c=('red', 'rose'), flip=False, turn=0.):
    q = lambda *p: put(p, x, y, s, turn, flip); w.blob(q((-1.4, 0), (-2.3, -.7), (-2, 0), (-2.3, .7)), c[0], to=c[1], band=s * .3, line='gold', lw=.4); w.blob(q((-.2, -.5), (-.5, -1), (.4, -.6)), c[0]); w.blob(q((1.4, 0), (.7, -.52), (-.4, -.5), (-1.5, 0), (-.4, .5), (.7, .5)), c[0], to=c[1], band=s * .35, line='gold', lw=.5)
    for k in range(4): w.line(spline(q((.4 - k * .4, -.4 + k * .06), (.58 - k * .4, 0), (.4 - k * .4, .4 - k * .06))), .4, 'gold')
    w.disc(*q((.95, -.12))[0], s * .1, 'white'); w.disc(*q((.97, -.12))[0], s * .05, 'ink')
def makara(w, x, y, s, flip=False):                                   # 摩伽罗鱼：象鼻似的长吻，张着口
    q = lambda *p: put(p, x, y, s, 0, flip); w.blob(q((-7.4, -2.6), (-8.6, -3.8), (-8.2, -2.2), (-9.2, -1.4), (-7.4, -1.4)), 'green', to='mint', band=s * .4, line='gold')
    b = spline(q((-7.6, -2), (-5.6, -.3), (-3, .4), (-.4, -.1), (1.4, -.6))); w.line(b, [s * .3, s * .9, s * 1.35, s * 1.4, s * 1.25], 'deep'); w.line(b + [0, s * .3], [s * .1, s * .5, s * .8, s * .8, s * .7], 'mint')
    for i in range(4, len(b) - 3, 3): w.line(spline([b[i] + [-s * .2, -s * 1.0], b[i] + [s * .35, 0], b[i] + [-s * .2, s * .9]]), .5, 'gold')
    for u in range(7): v = b[4 + u * 5]; w.blob([v + [-s * .4, -s * .8], v + [-s * .1, -s * 1.75], v + [s * .4, -s * .9]], 'red', to='rose', band=s * .2, line='gold', lw=.4)
    w.blob(q((.6, -1.9), (2, -2.2), (3.2, -1.6), (4.6, -1.9), (5.4, -3), (5.9, -2.7), (5.2, -1.2), (3.6, -.7), (2.2, -.6), (1, -.2)), 'green', to='leaf', band=s * .4, line='gold'); w.blob(q((.8, 0), (2.2, .1), (3.6, .6), (4.5, .5), (3.6, 1.2), (1.8, 1.2), (.4, .8)), 'green', to='leaf', band=s * .3, line='gold'); w.blob(q((1.1, -.3), (2.4, -.5), (3.7, -.3), (3.4, .3), (2.1, .1)), 'red')
    for u in (1.9, 2.5, 3.1, 3.7): w.poly(q((u - .16, -.62), (u + .16, -.66), (u, -.15)), 'white'); w.poly(q((u - .14, .32), (u + .14, .36), (u + .02, -.05)), 'white')
    w.disc(*q((1.75, -1.45))[0], s * .3, 'white', line='gold'); w.disc(*q((1.85, -1.42))[0], s * .14, 'ink'); w.line(spline(q((1.2, -1.9), (1.8, -2.1), (2.4, -1.75))), s * .1, 'gold')
def waves(w, y, rows=6, step=30, c=('blue', 'sky'), h=None):          # 水：一排一排的鳞波，浪头卷一卷
    for j in range(rows):
        v = y + j * step * .62; r = step
        for i in range(-1, int(W / r) + 2):
            u = i * r + (j % 2) * r / 2
            for k, cc in ((1, c[0]), (.78, c[1]), (.56, c[0]), (.34, 'pale')): t = np.linspace(math.pi, 0, 14); w.poly(np.stack([u + np.cos(t) * r * .5 * k, v + r * .5 - np.sin(t) * r * .5 * k], 1), cc, a=.9)
            t = np.linspace(math.pi, 0, 14); w.line(np.stack([u + np.cos(t) * r * .5, v + r * .5 - np.sin(t) * r * .5], 1), .5, 'gold', .8)
        
