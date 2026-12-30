# 南方毗楼勒（#698）。跑法、考据见 docs/sutra/figures/kings-models.md
import os
HERE = os.path.dirname(os.path.abspath(__file__))
K = dict(key='virudhaka', weight=1, skin=(206, 154, 116), hair=(30, 24, 24), armour='lacquer', collar='strap', crown='leaves', beard='none',
         c1=(36, 78, 122), c2=(150, 110, 52), c3=(186, 128, 52), flap=(86, 52, 34), trefoil=False, leaf=(124, 28, 26), gem=(40, 116, 96), brow=.95,
         hold={1: ('sword', (37, -8, 93)), -1: ('spear', (-40, -17, 137))}, blade=(.34, -.42, -.84), butt=(-38, -13, 0), top=222)
for f in ('tools.py', 'king.py'): exec(compile(open(os.path.join(HERE, '../kings', f), encoding='utf-8').read(), f, 'exec'))
