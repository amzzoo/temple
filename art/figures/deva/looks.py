# 静山寺 · 五位天人的颜色、发、冠（#785）。肤色依经「身隨意色，好青則青，好黃則黃，赤、白眾色」，挑哪几种、衣色怎么配是设计
LAPIS, CORAL, JADE, AMBER, CRYSTAL, PEARL = (.03, .10, .42), (.50, .075, .055), (.10, .42, .28), (.72, .34, .06), (.62, .74, .80), (.90, .87, .80)
def person(sex, hair, crown, jewel, gem, beard=0., serpent=0., **c): return dict(sex=sex, look=dict(hair=hair, crown=crown, jewel=jewel, beard=beard, serpent=serpent), palette=dict(gem=gem, **c))   # beard 髭须多浓；serpent 头后的蛇多大，0 没有
WHO = {
    'man': person('man', 'twist', 'jewel', LAPIS, LAPIS, skin=(.70, .500, .372), top=(.055, .175, .30), over=(.47, .125, .060), skirt=(.70, .62, .47), shawl=(.10, .36, .31), sash=(.55, .10, .07)),                 # 青宝冠
    'man2': person('man', 'knot', 'small', JADE, AMBER, skin=(.61, .400, .285), top=(.56, .345, .085), over=(.085, .13, .32), skirt=(.63, .53, .48), shawl=(.44, .095, .085), sash=(.14, .32, .28)),
    'woman': person('woman', 'loops', 'flower', CORAL, JADE, skin=(.74, .535, .405), top=(.50, .165, .175), over=(.13, .33, .27), skirt=(.74, .67, .55), shawl=(.17, .27, .46), sash=(.20, .30, .50)),             # 七宝花冠
    'woman2': person('woman', 'rings', 'garland', AMBER, CORAL, skin=(.78, .590, .475), top=(.66, .60, .50), over=(.25, .14, .33), skirt=(.63, .42, .44), shawl=(.60, .39, .11), sash=(.50, .16, .20)),             # 花鬘
    'woman3': person('woman', 'tall', 'small', CRYSTAL, LAPIS, skin=(.72, .510, .365), top=(.075, .27, .29), over=(.54, .15, .095), skirt=(.68, .63, .46), shawl=(.58, .33, .38), sash=(.62, .48, .20)),
    # 天子：「臂如金色」「髭鬚短細」（法苑珠林2）；top 是斜披的络腋
    'lord': person('lord', 'lobes', 'high', LAPIS, LAPIS, beard=1., skin=(.73, .515, .315), top=(.50, .115, .055), over=(.075, .20, .34), skirt=(.72, .60, .36), shawl=(.13, .34, .25), sash=(.52, .12, .07)),
    'lord2': person('lord', 'twist', 'three', CORAL, JADE, beard=.55, skin=(.67, .440, .290), top=(.13, .30, .29), over=(.44, .10, .075), skirt=(.60, .57, .50), shawl=(.50, .33, .085), sash=(.12, .22, .40)),
    # 龙女、侍者：「其頂上有龍蛇頭」（正法念处经18）；scale、belly 是蛇的背和腹
    'naga': person('woman', 'knot', 'flower', CRYSTAL, CORAL, serpent=1., scale=(.030, .20, .19), belly=(.62, .58, .40), skin=(.70, .520, .410), top=(.040, .215, .25), over=(.055, .30, .27), skirt=(.60, .66, .60), shawl=(.52, .60, .62), sash=(.47, .10, .075)),
    'naga2': person('woman', 'rings', 'small', CORAL, CRYSTAL, serpent=.66, scale=(.11, .13, .30), belly=(.58, .52, .44), skin=(.74, .560, .440), top=(.30, .32, .46), over=(.12, .16, .36), skirt=(.56, .60, .64), shawl=(.44, .15, .13), sash=(.10, .34, .32))}
