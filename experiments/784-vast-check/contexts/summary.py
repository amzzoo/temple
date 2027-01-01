from pathlib import Path
from statistics import mean,median
import re,csv,sys
def read(p):
    return [list(map(float,r)) for r in csv.reader(p.open()) if r]
for n in ['b5','b1','b20','plain']:
    root=Path(n)
    if not (root/'sample.csv').exists():continue
    s=read(root/'sample.csv')
    g=read(root/'gpu.csv')
    logs={p.stem:p.read_text() for p in root.glob('*.log')}
    opens=[];ends=[];unique=set();ms=[];load=[]
    for name,log in logs.items():
        for t,k in re.findall('OPEN (\\d+) (\\w+)',log):
            opens.append(int(t));unique.add(k)
        ends.extend(map(int,re.findall('ISOLATED (\\d+)',log)))
        ms.extend(map(int,re.findall('每格 (\\d+)',log)))
        load.extend(map(int,re.findall('准备好 (\\d+)',log)))
    print(n, 'unique / isolated / pass',len(unique),len(ends),sum('异常：没有' in l for l in logs.values()),
          'simultaneous s', round((min(ends)-max(opens))/1000,1) if ends else '-')
    print('elapsed,PID,RAM GiB,VRAM MiB,GPU mean/max,median ms/frame,median load ms', s[-1][0],int(max(r[1] for r in s)),round(max(r[2] for r in s)/2**30,2),int(max(r[0] for r in g)),round(mean(r[1] for r in g)),int(max(r[1] for r in g)),median(ms or [0]),median(load or [0]))
    delta=Path(n+'.txt').read_text().splitlines()[-1]
    usage=re.search(r"'usage_usec': (\d+)",delta)
    if usage and s[-1][0]:
        seconds=int(usage.group(1))/1e6
        print('CPU avg, cpu core sec',round(seconds/s[-1][0],1),round(seconds,1),delta)
    else:
        print('Missing full-run CPU delta')
