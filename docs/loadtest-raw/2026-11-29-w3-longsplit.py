import sys,re,glob
# 用法：longsplit.py 前缀 分界秒（压测程序的经过秒数；分界前后各去掉 30 秒）
b, cut = sys.argv[1], float(sys.argv[2])
pre=[];post=[]
for f in sorted(glob.glob(b+'-s[0-3].txt')):
    for l in open(f):
        m=re.match(r'(\d+)s (?:stress|regions) 在线 \d+ \| .*事件循环 p50 ([\d.]+) / p99 ([\d.]+)',l)
        if not m: continue
        t,p50,p99=float(m.group(1)),float(m.group(2)),float(m.group(3))
        if t<cut-30: pre.append((p50,p99))
        elif t>cut+30: post.append((p50,p99))
med=lambda a: sorted(a)[len(a)//2] if a else None
for k,a in (('额度在',pre),('用完后',post)):
    print(f"  {k}: 事件循环 p50 中位 {med([x[0] for x in a])} / p99 中位 {med([x[1] for x in a])} / p99 最高 {max((x[1] for x in a), default=None)}（{len(a)} 笔，四个进程合起来）")
g=[];bw=[]
for f in sorted(glob.glob(b+'-s[0-3].txt')):
    s=open(f).read()
    gs=re.findall(r'gassho：.*?实收延迟 p50 (\d+) / p99 (\d+)',s); bs=re.findall(r'bow：.*?实收延迟 p50 (\d+) / p99 (\d+)',s)
    if gs: g.append(gs[-1])
    if bs: bw.append(bs[-1])
print('  全程：合掌 p50/p99', g, ' 鞠躬 p50/p99', bw)
