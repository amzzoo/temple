# 西方毗楼婆叉（#698）。跑法、考据见 docs/sutra/figures/kings-models.md
import os
HERE = os.path.dirname(os.path.abspath(__file__))
K = dict(key='virupaksha', weight=-1, skin=(202, 150, 114), hair=(32, 26, 26), armour='round', collar='mail', crown='helmet', beard='thin', slant=1.25, brow=.7, frown=.2,
         c1=(150, 42, 34), c2=(58, 40, 34), c3=(178, 60, 40), flap=(42, 104, 76), trefoil=True, leaf=(124, 28, 26), gem=(40, 116, 96),
         hold={1: ('spear', (40, -17, 128)), -1: ('rope', (-29, -23, 116))}, butt=(39, -13, 0), top=222)
for f in ('tools.py', 'king.py'): exec(compile(open(os.path.join(HERE, '../kings', f), encoding='utf-8').read(), f, 'exec'))
