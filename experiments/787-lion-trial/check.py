"""Check positions, UVs, triangle budget and four paw contacts in lion.bin."""
import math, struct
from pathlib import Path
data=(Path(__file__).parent/'lion.bin').read_bytes()
assert len(data)%96==0 and 0<len(data)//96<=2488
verts=list(struct.iter_unpack('<8f',data))
assert all(all(map(math.isfinite,v)) and 0<=v[6]<=1 and 0<=v[7]<=1 for v in verts)
assert max(v[6] for v in verts)-min(v[6] for v in verts)>.5
floor=min(v[1] for v in verts)
for side in (-1,1):
    for end in (-1,1):
        contact={(x,z) for x,y,z,*_ in verts if side*x>.08 and end*z>.10 and y-floor<.001}
        print(side,end,len(contact))
        assert len(contact)>=3
print('triangles including base',len(data)//96+12)
