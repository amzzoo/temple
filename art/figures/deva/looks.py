# 静山寺 · 五位天人的颜色、发、冠（#785）。肤色依经「身隨意色，好青則青，好黃則黃，赤、白眾色」，挑哪几种、衣色怎么配是设计
LAPIS, CORAL, JADE, AMBER, CRYSTAL, PEARL = (.03, .10, .42), (.50, .075, .055), (.10, .42, .28), (.72, .34, .06), (.62, .74, .80), (.90, .87, .80)
def person(sex, hair, crown, jewel, gem, **c): return dict(sex=sex, look=dict(hair=hair, crown=crown, jewel=jewel), palette=dict(gem=gem, **c))
WHO = {
    'man': person('man', 'twist', 'jewel', LAPIS, LAPIS, skin=(.70, .500, .372), top=(.055, .175, .30), over=(.47, .125, .060), skirt=(.70, .62, .47), shawl=(.10, .36, .31), sash=(.55, .10, .07)),                 # 青宝冠
    'man2': person('man', 'knot', 'small', JADE, AMBER, skin=(.61, .400, .285), top=(.56, .345, .085), over=(.085, .13, .32), skirt=(.63, .53, .48), shawl=(.44, .095, .085), sash=(.14, .32, .28)),
    'woman': person('woman', 'loops', 'flower', CORAL, JADE, skin=(.74, .535, .405), top=(.50, .165, .175), over=(.13, .33, .27), skirt=(.74, .67, .55), shawl=(.17, .27, .46), sash=(.20, .30, .50)),             # 七宝花冠
    'woman2': person('woman', 'rings', 'garland', AMBER, CORAL, skin=(.78, .590, .475), top=(.66, .60, .50), over=(.25, .14, .33), skirt=(.63, .42, .44), shawl=(.60, .39, .11), sash=(.50, .16, .20)),             # 花鬘
    'woman3': person('woman', 'tall', 'small', CRYSTAL, LAPIS, skin=(.72, .510, .365), top=(.075, .27, .29), over=(.54, .15, .095), skirt=(.68, .63, .46), shawl=(.58, .33, .38), sash=(.62, .48, .20))}
