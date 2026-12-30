# 东方提头赖吒（#698）。跑法、考据见 docs/sutra/figures/kings-models.md
import os
HERE = os.path.dirname(os.path.abspath(__file__))
K = dict(key='dhrtarastra', weight=-1, skin=(168, 112, 76), hair=(26, 22, 22), armour='mail', collar='jewel', crown='leaves', beard='full',
         c1=(156, 40, 32), c2=(34, 74, 124), c3=(44, 116, 92), flap=(196, 92, 38), trefoil=False, leaf=(30, 66, 112), gem=(176, 40, 32),
         hold={1: ('sword', (34, -8, 95)), -1: ('jewel', (-31, -31, 129))}, blade=(.34, -.42, -.84))
for f in ('tools.py', 'king.py'): exec(compile(open(os.path.join(HERE, '../kings', f), encoding='utf-8').read(), f, 'exec'))
