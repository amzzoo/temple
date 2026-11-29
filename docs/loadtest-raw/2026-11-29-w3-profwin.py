# CPU profile 摘要：只算 [a, b] 秒（从 profile 开始算），自身时间前几名、按文件、几个含呼叫的大块
import sys,json,collections
a,b=float(sys.argv[1]),float(sys.argv[2])
for f in sys.argv[3:]:
    d=json.load(open(f)); nodes={n['id']:n for n in d['nodes']}
    parent={}
    for n in d['nodes']:
        for c in n.get('children',[]): parent[c]=n['id']
    t=0; dt=collections.Counter()
    for s,x in zip(d['samples'],d['timeDeltas']):
        t+=x
        if a*1e6<=t<=b*1e6: dt[s]+=x
    total=sum(dt.values())
    name=lambda i: (lambda cf: f"{cf['functionName'] or '(anon)'} {cf['url'].split('/')[-1] or '(native)'}:{cf['lineNumber']+1}")(nodes[i]['callFrame'])
    self_=collections.Counter(); incl=collections.Counter()
    for i,x in dt.items():
        self_[name(i)]+=x; seen=set(); j=i
        while j is not None:
            nm=name(j)
            if nm not in seen: incl[nm]+=x; seen.add(nm)
            j=parent.get(j)
    print(f"== {f.split('/')[-1]}（{a:.0f}–{b:.0f} 秒，{total/1e6:.1f} 秒取样）")
    for k,v in self_.most_common(16): print(f"  自身 {v/total*100:5.1f}%  {k}")
    byf=collections.Counter()
    for k,v in self_.items(): byf[k.split(' ')[-1].split(':')[0]]+=v
    print("  按文件:", ", ".join(f"{k} {v/total*100:.1f}%" for k,v in byf.most_common(10)))
    for k,v in incl.most_common(40):
        if any(s in k for s in ('flushTick','onMessage','socketOnData','handle ','tick ','sendFrame','applyDiff','near ','_outer','crowd','sendDiffs','processTicksAndRejections','listOnTimeout')): print(f"  含呼叫 {v/total*100:5.1f}%  {k}")
