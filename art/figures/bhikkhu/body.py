# 静山寺 · 成年比丘的身体（#785）：用平滑相连的实体捏出来，再取成细网格。单位米，脚底 y=0，正面 +Z，左手在 +X，身高 1.72（约 7 头半）
#   python art/figures/bhikkhu/body.py <输出.npz>        要 numpy、numba、scipy
# 只做左半边的手臂、手、脚，右边照镜子。没有肉髻、白毫、长耳：这是一位平常的比丘，不是佛像，也不像哪一位真人。
import sys
import numpy as np
from math import sqrt, sin, cos, pi, exp
from numba import njit, prange

HEAD = np.array([0., 1.492, .018])      # 下巴的高度；头的原点
J = {  # 关节（左边；右边 x 取负）
    'pelvis': (0, .945, -.005), 'spine': (0, 1.07, -.012), 'chest': (0, 1.215, -.016), 'neck': (0, 1.452, -.022), 'head': (0, 1.535, .000),
    'arm': (.178, 1.392, -.016), 'fore': (.243, 1.112, -.026), 'hand': (.292, .873, -.006),
    'thigh': (.086, .905, .000), 'shin': (.090, .482, .006), 'foot': (.092, .078, -.018), 'toe': (.099, .020, .112),
}

@njit(fastmath=True)
def smin(a, b, k):
    k *= 1.7; h = max(k - abs(a - b), 0.) / k
    return min(a, b) - h * h * h * k / 6.
@njit(fastmath=True)
def smax(a, b, k): return -smin(-a, -b, k)
@njit(fastmath=True)
def ell(x, y, z, cx, cy, cz, a, b, c):
    x = x - cx; y = y - cy; z = z - cz
    k0 = sqrt((x / a) ** 2 + (y / b) ** 2 + (z / c) ** 2); k1 = sqrt((x / a / a) ** 2 + (y / b / b) ** 2 + (z / c / c) ** 2)
    return k0 * (k0 - 1.) / (k1 + 1e-9)
@njit(fastmath=True)
def cone(x, y, z, ax, ay, az, bx, by, bz, r0, r1):   # 两头粗细不同的棍
    dx = bx - ax; dy = by - ay; dz = bz - az; px = x - ax; py = y - ay; pz = z - az
    t = (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz + 1e-12); t = min(1., max(0., t))
    return sqrt((px - t * dx) ** 2 + (py - t * dy) ** 2 + (pz - t * dz) ** 2) - (r0 + (r1 - r0) * t)
@njit(fastmath=True)
def smooth(a, b, v):
    t = min(1., max(0., (v - a) / (b - a))); return t * t * (3 - 2 * t)

# ---------- 头：原点在下巴，y 0..0.228，耳孔 z≈0 ----------
@njit(fastmath=True)
def ear(x, y, z):   # x>0 这一边；耳壳往后张开一点，耳垂平常长短
    X = x - .0700; Y = y - .101; Z = z + .008
    a = .16; Y, Z = Y * cos(a) - Z * sin(a), Y * sin(a) + Z * cos(a)      # 往后仰
    b = .42; X, Z = X * cos(b) + Z * sin(b), -X * sin(b) + Z * cos(b)      # 往外张
    w = .0155 + .0035 * smooth(-.022, .012, Y); e = sqrt((Y / .0305) ** 2 + (Z / w) ** 2)
    plate = max(abs(X - .004) - .0022, (e - 1.) * .0150)
    ring = sqrt((max(abs(e - .93) - .02, 0.) * .017) ** 2 + (X - .0062) ** 2) - .0026
    ring += .012 * smooth(.004, .014, Z) * (1. - smooth(.006, .020, abs(Y)))      # 前面断开
    anti = cone(X, Y, Z, .0055, -.012, -.003, .0055, .012, -.0055, .0026, .0022)
    d = smin(plate, ring, .003); d = smin(d, anti, .004)
    d = smax(d, -ell(X, Y, Z, .0095, -.003, .0035, .0058, .0095, .0066), .003)
    d = smin(d, ell(X, Y, Z, .0045, -.0265, .001, .0042, .0075, .0072), .005)  # 耳垂
    d = smin(d, ell(X, Y, Z, .0045, -.003, .0122, .0034, .0052, .0032), .003)  # 耳屏
    return d
@njit(fastmath=True)
def head(X, y, z, C):       # C[3:] 是脸的 12 个数，见 FACES
    x = abs(X); bone = C[3, 0]; fat = C[3, 1]; fold = C[3, 2]; jaw = C[4, 0]; nk = C[4, 1]; nose = C[4, 2]; brow = C[5, 0]; thin = C[5, 1]; bag = C[5, 2]; temple = C[6, 0]; jowl = C[6, 1]; chin = C[6, 2]
    d = ell(x, y, z, 0, .1475, -.010, .0745, .0800, .0945)
    d = smin(d, ell(x, y, z, 0, .142, .026, .0610, .0560, .0640), .03)
    d = smin(d, ell(x, y, z, 0, .080, .024, .0515 + .0015 * fat, .0640, .0570), .03)
    d = smin(d, ell(x, y, z, .0415 + .0026 * bone, .0850, .0500 + .0010 * bone, .0200, .0155 - .0012 * bone, .0240), .024 - .003 * bone)        # 颧
    d = smin(d, ell(x, y, z, .0268 + .0050 * fat, .0580, .0420, .0195 + .0040 * fat, .0290, .0250 + .0035 * fat), .024)         # 腮
    d = smin(d, cone(x, y, z, .0460 + .0036 * jaw, .0600 - .0030 * jaw, -.0040, .0365 + .0026 * jaw, .0330 - .0020 * jaw, .0190, .0125, .0115), .026 - .012 * jaw)  # 下颌角
    d = smin(d, cone(x, y, z, .0365 + .0026 * jaw, .0330 - .0020 * jaw, .0190, .0060 * chin, .0145, .0665, .0115, .0130), .022 - .008 * jaw)  # 下颌
    d = smin(d, ell(x, y, z, .0030 * chin, .0150, .0735 + .0015 * chin, .0165, .0125 + .001 * chin, .0125), .020)                 # 下巴
    d = smin(d, ell(x, y, z, 0, .0500, .0740, .0270, .0230, .0190), .020)                 # 嘴周
    d = smin(d, cone(x, y, z, .0140, .1220, .0815, .0440, .1210, .0650, .0074 + .0024 * brow, .0068 + .0018 * brow), .015)  # 眉骨
    d = smax(d, -ell(x, y, z, .0320, .1070, .0965, .0170, .0110, .0130), .014)             # 眼窝
    # 眼：眼球、上下眼皮；垂目，只开一条缝
    ex = x - .0318; ey = y - .1068; ez = z - .0710; r = sqrt(ex * ex + ey * ey + ez * ez)
    lid = r - .0148 
    d = smin(d, lid, .0050)
    s = ex / .0150; line = -.0026 + .0016 * s * s - .0004 * s                       # 眼缝：垂目，几乎合着；深浅由着色器画
    if ez > 0 and abs(s) < 1.2:
        near = max(0., 1 - abs(lid) / .006) * (1. - smooth(.85, 1.2, abs(s)))
        d += .0010 * max(0., 1. - abs(ey - line) / .0013) * near
        d += .0011 * max(0., 1. - abs(ey - (.0066 - .0032 * s * s - .0008 * s)) / .0016) * near      # 上眼皮的褶
    # 鼻
    n = cone(x, y, z, 0, .1210, .0820 + .001 * nose, 0, .0980, .0955 + .0025 * nose, .0078, .0076)
    n = smin(n, cone(x, y, z, 0, .0980, .0955 + .0025 * nose, 0, .0785 - .0020 * nose, .1035 + .001 * nose, .0076, .0090), .004)
    n = smin(n, ell(x, y, z, .0112 + .0018 * nose, .0752 - .001 * nose, .0925, .0066 + .0008 * nose, .0066, .0092), .0085)
    n = smin(n, cone(x, y, z, 0, .0730, .1010, 0, .0660, .0900, .0040, .0050), .005)
    d = smin(d, n, .0125)
    if z > .08: d += .0014 * exp(-(((x - .0062) / .0032) ** 2 + ((y - .0690) / .0040) ** 2 + ((z - .0960) / .0070) ** 2))        # 鼻孔：浅浅一窝，深色由着色器画
    # 人中、唇
    d = smax(d, -cone(x, y, z, 0, .0660, .0985, 0, .0560, .0990, .0016, .0022), .004)
    t = min(1., x / .0235)
    ly = .0475 - .0006 * t + .0008 * t * t; lz = .0945 - .0125 * t * t                   # 唇缝：平，嘴角微微收着
    uy = ly + .0042 + .0012 * (1 - abs(t - .22) / .4 if abs(t - .22) < .4 else 0.) - .0030 * t
    d = smin(d, sqrt(((y - uy) / 1.15) ** 2 + (z - lz + .0010) ** 2 + max(0., x - .0235) ** 2) - (.0052 - .0016 * thin - .0034 * t * t), .0040)
    d = smin(d, sqrt(((y - (ly - .0050 + .0030 * t * t)) / 1.15) ** 2 + (z - lz + .0014) ** 2 + max(0., x - .0215) ** 2) - (.0066 - .0020 * thin - .0040 * t * t), .0045)
    if z > .06: d += .0007 * exp(-((y - ly) / .0018) ** 2) * (1. - smooth(.016, .0255, x))      # 唇缝：一道浅浅的沟
    d = smax(d, -ell(x, y, z, 0, .0325, .0960, .0150, .0045, .0065), .008)               # 唇下
    # 年纪：法令纹、嘴角纹、眼袋、太阳穴、下颌的肉
    if z > .01:
        q = cone(x, y, z, .0175, .0745, .0905, .0275, .0600, .0830, 0, 0); q = smin(q, cone(x, y, z, .0275, .0600, .0830, .0325, .0430, .0720, 0, 0), .002); d += .0015 * fold * exp(-(q / .0050) ** 2) * smooth(.040, .052, y) - .0012 * fold * exp(-(cone(x, y, z, .0255, .0745, .0850, .0370, .0560, .0700, 0, 0) / .0085) ** 2)
        d += .0011 * jowl * exp(-(cone(x, y, z, .0275, .0400, .0760, .0290, .0270, .0650, 0, 0) / .0055) ** 2)
        q = cone(x, y, z, .0190, .0975, .0880, .0320, .0925, .0880, 0, 0); q = min(q, cone(x, y, z, .0320, .0925, .0880, .0450, .0965, .0770, 0, 0)); d += .0014 * bag * exp(-(q / .0034) ** 2) - .0010 * bag * exp(-(cone(x, y, z, .0230, .0985, .0880, .0410, .0980, .0820, 0, 0) / .0040) ** 2)
        q = cone(x, y, z, .0135, .0860, .0880, .0240, .0890, .0860, 0, 0); d += .0008 * bag * exp(-(q / .0045) ** 2)
    d += .0040 * temple * exp(-(((y - .1300) / .020) ** 2 + ((z - .0420) / .020) ** 2)) * smooth(.045, .06, x)
    d += .0034 * max(0., 1. - fat) * exp(-(((y - .0560) / .018) ** 2 + ((z - .0420) / .020) ** 2)) * smooth(.025, .045, x)
    d -= .0030 * jowl * exp(-(((y - .0280) / .012) ** 2 + ((z - .0330) / .018) ** 2 + ((x - .0400) / .02) ** 2))
    # 颈
    c = cone(x, y, z, 0, .0700, -.0220, 0, -.0850, -.0400, .0500 + .0045 * nk, .0540 + .0015 * nk)
    c = smin(c, cone(x, y, z, .0480, .0780, -.0230, .0120, -.0900, .0200, .0100, .0085), .018)  # 胸锁乳突肌
    c = smin(c, ell(x, y, z, 0, -.0230, .0125 + .0045 * nk, .0110, .0150, .0100), .013)
    d = smin(d, c, .018)
    return smin(d, ear(x, y, z), .0050)

# ---------- 躯干 ----------
@njit(fastmath=True)
def torso(X, y, z):
    x = abs(X)
    d = ell(x, y, z, 0, 1.262, -.010, .150, .190, .104)                                 # 胸廓
    d = smin(d, ell(x, y, z, 0, 1.075, .000, .128, .140, .092), .06)                    # 腰腹
    d = smin(d, ell(x, y, z, 0, .930, -.008, .150, .125, .100), .07)                    # 骨盆
    d = smin(d, ell(x, y, z, .070, .895, -.052, .080, .085, .066), .04)                 # 臀
    d = smin(d, ell(x, y, z, .068, 1.285, .062, .072, .052, .030), .035)                # 胸肌
    d = smin(d, ell(x, y, z, .078, 1.300, -.072, .070, .090, .034), .05)                # 肩胛
    d = smin(d, cone(x, y, z, .020, 1.462, -.044, .150, 1.405, -.034, .032, .024), .035)  # 斜方肌
    d = smin(d, cone(x, y, z, .022, 1.402, .036, .155, 1.418, -.002, .0080, .0085), .012) # 锁骨
    d = smin(d, cone(x, y, z, .010, 1.44, -.022, 0, 1.36, -.02, .054, .060), .03)
    d = smin(d, ell(x, y, z, .168, 1.380, -.016, .046, .060, .050), .045)               # 三角肌
    d = smin(d, cone(x, y, z, .100, 1.300, .045, .165, 1.365, .010, .030, .026), .03)   # 胸肌往上臂走
    d = smin(d, cone(x, y, z, .110, 1.240, -.060, .165, 1.350, -.030, .030, .028), .03)
    # 腿
    d = smin(d, cone(x, y, z, .088, .900, .002, .090, .500, .010, .082, .052), .035)
    d = smin(d, ell(x, y, z, .090, .485, .014, .048, .052, .046), .03)
    d = smin(d, cone(x, y, z, .090, .470, .002, .092, .120, -.016, .050, .033), .03)
    d = smin(d, ell(x, y, z, .094, .360, -.030, .046, .110, .042), .03)                 # 小腿肚
    return d

# ---------- 手臂和手（左）：手的原点在腕，往下 -y，掌心朝 -x，拇指 +z ----------
FA = np.array([  # 食指、中指、无名指、小指：掌指关节 (x, y, z)、三节长、根和尖的半径、张开、弯
    [.0015, -.0900, .0290, .0400, .0245, .0205, .0092, .0072, .055, .26],
    [.0040, -.0935, .0090, .0445, .0280, .0215, .0095, .0074, .005, .30],
    [.0030, -.0890, -.0110, .0410, .0265, .0210, .0089, .0070, -.050, .36],
    [-.0010, -.0800, -.0295, .0320, .0190, .0185, .0078, .0061, -.115, .44]])
@njit(fastmath=True)
def finger(x, y, z, p):
    ax, ay, az = p[0], p[1], p[2]; d = 1e9; bend = p[9] * .55; f = p[8]
    for i in range(3):
        L = p[3 + i]; dx = -sin(bend); dy = -cos(bend); bx = ax + dx * L; by = ay + dy * L * cos(f); bz = az - dy * L * sin(f)
        r0 = p[6] + (p[7] - p[6]) * i / 3.; r1 = p[6] + (p[7] - p[6]) * (i + 1) / 3.
        d = smin(d, cone(x, y, z, ax, ay, az, bx, by, bz, r0, r1), .0014)
        if i == 2:  # 指甲：背面嵌一小片
            nx = bx + cos(bend) * r1 * .55; ny = by - sin(bend) * r1 * .55 + .0015; d = smin(d, ell(x, y, z, nx, ny, bz, .0030, .0068, r1 * .66), .0012)
        ax, ay, az = bx, by, bz; bend += p[9] * (1. if i == 0 else .7)
    return d
@njit(fastmath=True)
def hand(x, y, z):
    d = cone(x, y, z, .0, .010, .0, .0, -.020, .002, .0205, .0190); 
    d = smin(d, ell(x, y, z, .0005, -.008, 0, .0185, .030, .0265), .012)
    palm = 1e9
    for i in range(4):
        p = FA[i]; palm = smin(palm, cone(x, y, z, .000, -.020, p[2] * .55, p[0] - .001, p[1] + .004, p[2], .0135, .0110), .016)
    d = smin(d, palm, .016)
    d = smin(d, ell(x, y, z, -.0100, -.045, .0230, .0130, .0300, .0155), .012)           # 大鱼际
    d = smin(d, ell(x, y, z, -.0090, -.052, -.0220, .0110, .0300, .0120), .012)
    d = smax(d, -ell(x, y, z, -.0290, -.062, .0000, .0150, .0220, .0130), .012)            # 掌心
    f = 1e9
    for i in range(4):
        q = finger(x, y, z, FA[i]); f = min(f, q)
        kn = ell(x, y, z, FA[i, 0] + .0050, FA[i, 1], FA[i, 2], .0050, .0085, .0066); d = smin(d, kn, .007)
    d = smin(d, f, .0050)
    t = cone(x, y, z, -.0070, -.024, .0210, -.0170, -.0560, .0440, .0135, .0112)
    t = smin(t, cone(x, y, z, -.0170, -.0560, .0440, -.0225, -.0850, .0540, .0108, .0094), .004)
    t = smin(t, cone(x, y, z, -.0225, -.0850, .0540, -.0265, -.1080, .0565, .0096, .0076), .004)
    t = smin(t, ell(x, y, z, -.0215, -.1050, .0630, .0062, .0075, .0026), .0012)
    return smin(d, t, .0090)
AX, AY, AZ = .178, 1.392, -.016; EX, EY, EZ = .243, 1.112, -.026; WX, WY, WZ = .292, .873, -.006
_u = np.array([EX - WX, EY - WY, EZ - WZ]); _u /= np.linalg.norm(_u)             # 手的 +y：沿前臂往上
_z = np.array([-.18, 0, 1.]); _z -= _u * (_z @ _u); _z /= np.linalg.norm(_z); _x = np.cross(_u, _z)
HM = np.stack([_x, _u, _z])                                                 # 世界 → 手
@njit(fastmath=True)
def arm(x, y, z, HM):
    d = cone(x, y, z, AX, AY, AZ, EX, EY, EZ, .044, .034)
    d = smin(d, ell(x, y, z, .168, 1.380, -.016, .046, .060, .050), .03)
    d = smin(d, cone(x, y, z, .200, 1.300, .004, .226, 1.185, -.004, .026, .024), .03)     # 二头
    d = smin(d, cone(x, y, z, .206, 1.300, -.040, .232, 1.170, -.040, .024, .022), .03)
    d = smin(d, cone(x, y, z, EX, EY, EZ, .270, .990, -.016, .034, .031), .010)
    d = smin(d, ell(x, y, z, .256, 1.060, -.012, .034, .062, .033), .02)
    d = smin(d, cone(x, y, z, .270, .990, -.016, WX, WY, WZ, .031, .0205), .010)
    d = smin(d, ell(x, y, z, .250, 1.112, -.054, .014, .018, .012), .02)                  # 肘尖
    px = x - WX; py = y - WY; pz = z - WZ
    hx = HM[0, 0] * px + HM[0, 1] * py + HM[0, 2] * pz; hy = HM[1, 0] * px + HM[1, 1] * py + HM[1, 2] * pz; hz = HM[2, 0] * px + HM[2, 1] * py + HM[2, 2] * pz
    d = smin(d, ell(hx, hy, hz, .010, .012, -.0155, .008, .009, .007), .010)               # 尺骨头
    return smin(d, hand(hx, hy, hz), .012)

# ---------- 小腿和脚（左）：大趾在内侧 ----------
TOE = np.array([[-.0290, .0165, .134, -.0275, .0118, .180, .0145, .0118], [-.0080, .0150, .140, -.0070, .0092, .183, .0098, .0082],
                [.0075, .0140, .134, .0095, .0086, .172, .0092, .0076], [.0215, .0130, .124, .0245, .0080, .157, .0087, .0072], [.0345, .0120, .110, .0375, .0076, .140, .0084, .0070]])
@njit(fastmath=True)
def foot(x, y, z):
    x = x - .094
    d = cone(x, y, z, -.004, .470, .002, -.002, .120, -.016, .050, .0335)
    d = smin(d, ell(x, y, z, 0, .360, -.030, .046, .110, .042), .03)
    d = smin(d, cone(x, y, z, -.002, .120, -.016, 0, .070, -.018, .0335, .0320), .008)
    d = smin(d, ell(x, y, z, -.029, .083, -.012, .012, .014, .014), .014); d = smin(d, ell(x, y, z, .029, .074, -.022, .010, .015, .013), .014)  # 踝
    d = smin(d, ell(x, y, z, .001, .030, -.047, .0310, .0330, .0330), .025)               # 跟
    d = smin(d, cone(x, y, z, 0, .095, -.050, 0, .040, -.062, .012, .014), .02)
    d = smin(d, cone(x, y, z, -.004, .066, .010, -.010, .030, .108, .0330, .0170), .03)     # 脚背
    d = smin(d, cone(x, y, z, .016, .026, -.020, .030, .018, .100, .0200, .0150), .02)      # 外缘
    d = smin(d, cone(x, y, z, -.024, .0180, .112, .030, .0150, .098, .0165, .0135), .02)    # 前掌
    t = 1e9
    for i in range(5):
        p = TOE[i]; q = cone(x, y, z, p[0], p[1], p[2] - .012, p[3], p[4], p[5], p[6], p[7])
        q = smin(q, ell(x, y, z, p[3], p[4] + p[7] * .62, p[5] + .001, p[7] * .62, .0026, .0062), .0012); t = min(t, q)
    d = smin(d, t, .0060)
    d = smax(d, -ell(x, y, z, -.040, .000, .040, .026, .016, .052), .02)                   # 足弓
    return smax(d, .0008 - y, .004)

@njit(fastmath=True)
def field(k, x, y, z, HM):
    if k == 0 or k == 1: return smin(smin(head(x, y - 1.492, z - .018, HM), torso(x, y, z), .022), arm(abs(x), y, z, HM) if y > 1.1 and abs(x) > .06 else 1., .030)
    if k == 4: return arm(x, y, z, HM)
    if k == 2: return smin(arm(x, y, z, HM), torso(x, y, z), .030)
    return foot(x, y, z)
@njit(parallel=True, fastmath=True)
def grid(k, o, n, h, HM):
    out = np.empty((n[0], n[1], n[2]), np.float32)
    for i in prange(n[0]):
        for j in range(n[1]):
            for l in range(n[2]): out[i, j, l] = field(k, o[0] + i * h, o[1] + j * h, o[2] + l * h, HM)
    return out
@njit
def nets(D, o, h):
    a, b, c = D.shape; idx = -np.ones((a, b, c), np.int32); V = []; F = []
    for i in range(a - 1):
        for j in range(b - 1):
            for l in range(c - 1):
                n = 0; sx = sy = sz = 0.; m = 0
                for q in range(8):
                    if D[i + (q & 1), j + (q >> 1 & 1), l + (q >> 2)] < 0: m += 1
                if m == 0 or m == 8: continue
                for e in range(12):
                    ax = e >> 2; u = e & 1; v = e >> 1 & 1
                    p = (0, u, v) if ax == 0 else (u, 0, v) if ax == 1 else (u, v, 0)
                    r = (1, u, v) if ax == 0 else (u, 1, v) if ax == 1 else (u, v, 1)
                    d0 = D[i + p[0], j + p[1], l + p[2]]; d1 = D[i + r[0], j + r[1], l + r[2]]
                    if (d0 < 0) != (d1 < 0):
                        t = d0 / (d0 - d1); n += 1; sx += p[0] + (t if ax == 0 else 0); sy += p[1] + (t if ax == 1 else 0); sz += p[2] + (t if ax == 2 else 0)
                idx[i, j, l] = len(V); V.append((o[0] + (i + sx / n) * h, o[1] + (j + sy / n) * h, o[2] + (l + sz / n) * h))
    for i in range(1, a - 1):
        for j in range(1, b - 1):
            for l in range(1, c - 1):
                s = D[i, j, l] < 0
                for ax in range(3):
                    t = D[i + (ax == 0), j + (ax == 1), l + (ax == 2)] < 0
                    if s == t: continue
                    if ax == 0: q = (idx[i, j - 1, l - 1], idx[i, j, l - 1], idx[i, j, l], idx[i, j - 1, l])
                    elif ax == 1: q = (idx[i - 1, j, l - 1], idx[i - 1, j, l], idx[i, j, l], idx[i, j, l - 1])
                    else: q = (idx[i - 1, j - 1, l], idx[i, j - 1, l], idx[i, j, l], idx[i - 1, j, l])
                    if min(q[0], q[1], q[2], q[3]) < 0: continue
                    F.append(q if s else (q[3], q[2], q[1], q[0]))
    return np.array(V), np.array(F)
@njit(parallel=True)
def normals(k, V, HM):
    N = np.empty_like(V); e = 4e-4
    for i in prange(len(V)):
        x, y, z = V[i]; g0 = field(k, x + e, y, z, HM) - field(k, x - e, y, z, HM); g1 = field(k, x, y + e, z, HM) - field(k, x, y - e, z, HM); g2 = field(k, x, y, z + e, HM) - field(k, x, y, z - e, HM)
        n = sqrt(g0 * g0 + g1 * g1 + g2 * g2) + 1e-12; N[i, 0] = g0 / n; N[i, 1] = g1 / n; N[i, 2] = g2 / n
    return N

@njit(parallel=True)
def near(k, V, HM):
    out = np.empty(len(V))
    for i in prange(len(V)): out[i] = field(k, V[i, 0], V[i, 1], V[i, 2], HM)
    return out
# 三张脸：颧骨、腮、法令纹 / 下颌、颈、鼻 / 眉骨、唇薄、眼袋 / 太阳穴、下颌肉、下巴。中间那张是网格的底，另两张由它变形（body_pack.py）
FACES = {35: (.55, .55, .35, .70, .75, .15, .45, .20, .15, .15, .0, .45), 50: (.75, 1.05, .85, 1.0, 1.15, .60, .85, .40, .60, .40, .55, .70), 65: (1.05, .20, 1.10, .30, .50, 1.0, 1.0, .85, 1.0, 1.0, .85, .55)}
def ctl(age=50): return np.concatenate([HM, np.array(FACES[age], float).reshape(4, 3)])
PARTS = {  # 名字: (哪一段, 盒子, 格子)
    'head': (0, (-.105, 1.36, -.125), (.105, 1.735, .145), .00125),
    'trunk': (1, (-.20, .82, -.17), (.20, 1.505, .15), .0045),
    'arm': (2, (.13, .665, -.09), (.36, 1.47, .10), .0014),
    'foot': (3, (.035, -.004, -.10), (.155, .40, .215), .0013),
    'legs': (1, (-.20, .40, -.17), (.20, .90, .15), .005)}
def build(names=PARTS, age=50):
    HM = ctl(age)
    out = {}
    for name in names:
        k, lo, hi, h = PARTS[name]; o = np.array(lo, float); n = np.ceil((np.array(hi) - o) / h).astype(int) + 1
        V, F = nets(grid(k, o, n, h, HM), o, h)
        if name == 'arm':   # 只留手臂；带到的腰侧、大腿去掉
            on = near(4, V, HM) < .012; F = F[on[F].all(1)]; keep, F = np.unique(F, return_inverse=True); V = V[keep]; F = F.reshape(-1, 4)
        if name == 'trunk':  # 头颈、手臂那两件已经有的去掉，只留一圈叠着
            Q = V * [1, 1, 1]; Q[:, 0] = abs(Q[:, 0]); cut = ((V[:, 1] > 1.374) & (Q[:, 0] < .092)) | ((near(4, Q, HM) < .003) & (V[:, 1] > 1.15)); F = F[~cut[F].all(1)]; keep, F = np.unique(F, return_inverse=True); V = V[keep]; F = F.reshape(-1, 4)
        out[name] = (V, F, normals(k, V, HM))
    return out
if __name__ == '__main__':
    parts = build(); print({k: (len(v[0]), len(v[1])) for k, v in parts.items()})
    np.savez(sys.argv[1], **{f'{k}_{c}': a for k, v in parts.items() for c, a in zip('VFN', v)})
