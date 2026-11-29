# listen 队列超过 1,000 的时间：照记下的时间戳算（每一笔算到下一笔为止），只算突发那一段（第一次超过 100 起 WIN 秒内）
import sys
f, win = sys.argv[1], float(sys.argv[2])
q=[(int(l.split()[0]), int(l.split()[1])) for l in open(f) if len(l.split())>=2]
st=next((t for t,v in q if v>100), None)
if st is None: print('0'); sys.exit()
end=st+win*1000; dur=0; mx=0; old=0
for (t,v),(t2,_) in zip(q,q[1:]):
    if st<=t<end:
        mx=max(mx,v)
        if v>1000: dur+=t2-t; old+=200
print(f"{mx} {dur/1000:.1f} {old/1000:.1f}")
