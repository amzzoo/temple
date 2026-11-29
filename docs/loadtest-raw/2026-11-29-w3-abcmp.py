# A/B：每组服务器 CPU（/health 的 cpuPct，压测机第 0 个进程记的，只算场景中段 30 秒以后到 80% 以前）、事件循环 p99、名单重算、整机 vmstat、合掌 / 鞠躬 p99
import sys,re,glob,statistics as S
LO,HI=60,140 # 场景的第几秒到第几秒（3 分钟的场景前 144 秒有负载；开头是入寺后大家走到位置）
for b in sys.argv[1:]:
    cpu=[];p99=[];near=[]
    for l in open(b+'-s0.txt'):
        m=re.match(r'(\d+)s (?:stress|regions) 在线 \d+ \| CPU ([\d.]+)%.*事件循环 p50 [\d.]+ / p99 ([\d.]+).*名单重算 平均 ([\d.]+)',l)
        if m and LO<=int(m.group(1))<=HI: cpu.append(float(m.group(2))); p99.append(float(m.group(3))); near.append(float(m.group(4)))
    rows=[]
    for l in open(b+'-dev-vmstat.txt'):
        f=l.split()
        if len(f)>=18 and f[0].isdigit(): rows.append((int(f[12])+int(f[13]), int(f[16])))
    # 整机：入寺那一刻是整组最高的一笔（vmstat 每 10 秒），场景从它之后约 2 笔开始；取场景的第 LO–HI 秒，和进程 CPU 同一段
    # 压测程序印了「场景时间：开始 ISO」（#287 以后）就照它切；没有才照最高的一笔对齐
    import datetime as DT
    m0=re.search(r'场景时间：开始 (\S+)Z', open(b+'-s0.txt').read())
    if m0:
        st0=DT.datetime.fromisoformat(m0.group(1)); seg=[]
        for l in open(b+'-dev-vmstat.txt'):
            f=l.split()
            if len(f)>=20 and f[0].isdigit():
                t=DT.datetime.fromisoformat(f[-2]+' '+f[-1]); d=(t-st0).total_seconds() # 最后两栏是日期、时间（st 后面还有 gu，#288 Codex）
                if LO<=d<=HI: seg.append((int(f[12])+int(f[13]), int(f[16])))
    else:
        pk=max(range(len(rows)), key=lambda i: rows[i][0]) if rows else 0
        seg=rows[pk+2+LO//10:pk+2+HI//10+1]
    us=[r[0] for r in seg]; st=[r[1] for r in seg]
    g=[];bw=[]
    for f in sorted(glob.glob(b+'-s[0-3].txt')):
        s=open(f).read()
        x=re.findall(r'gassho：.*?实收延迟 p50 \d+ / p99 (\d+)',s); y=re.findall(r'bow：.*?实收延迟 p50 \d+ / p99 (\d+)',s)
        if x: g.append(int(x[-1]))
        if y: bw.append(int(y[-1]))
    med=lambda a: round(S.median(a),1) if a else None
    print(f"{b.split('/')[-1].replace('2026-11-29-w3-','')}: 服务器 CPU 中位 {med(cpu)}%（{len(cpu)} 笔） 事件循环 p99 中位 {med(p99)} ms 名单重算平均 {med(near)} ms | 整机 us+sy 中位 {med(us)}% steal 最高 {max(st) if st else None}% | 合掌 p99 {max(g) if g else None} 鞠躬 p99 {max(bw) if bw else None}")
