"""Run in a private copy of the video workspace on Linux."""
import os,subprocess as sp,time,sys,pathlib,json,signal
P=pathlib.Path
cg=P('/sys/fs/cgroup')
def metric(path):
    return int((cg/path).read_text())
def kv(path):
    return {k:int(v) for k,v in (l.split() for l in (cg/path).read_text().splitlines())}
def count():
    total=0
    for proc in P('/proc').glob('[0-9]*'):
        try:
            c=(proc/'cmdline').read_bytes()
            if b'--headless=new' in c and bytes(str(out.resolve())+'/work/','utf8') in c and b'--type=' not in c:
                total+=1
        except OSError:pass
    return total
names='sumeru trayastrimsa yama tushita nirmanarati paranirmita naga vaidurya foguang samye jeta gijjhakuta borobudur jingshansong sanchi ajanta thaiforest songyue toshodaiji mogao'.split()
n=int(sys.argv[1])
out=P(sys.argv[2])
out.mkdir()
os.environ['FILM_LIMIT']=str(n)
file=P('scripts/video/film.mjs')
s=file.read_text().replace('const repo = path.resolve(', 'shots.splice(1);\nconst repo = path.resolve(')
assert 'shots.splice(1)' in s
file=file.with_name('stress.mjs')
file.write_text(s)
stage=file.with_name('stage.mjs')
src=stage.read_text().replace('let i = 0; others();','let i = 0; others() >= Number(process.env.FILM_LIMIT || 1);')
assert 'FILM_LIMIT' in src
stage.write_text(src)
jobs={}
t=time.monotonic()
before=kv('cpu.stat')
pmax=metric('pids.max')
hits=kv('pids.events')['max']
print('limit',pmax,'base',metric('pids.current'),'cpu', (cg/'cpu.max').read_text().strip(),flush=True)
sampler=sp.Popen(['nvidia-smi','--query-gpu=memory.used,utilization.gpu','--format=csv,noheader,nounits','-l','1'],stdout=(out/'gpu.csv').open('w'))
try:
    for name in names[:n]:
        with (out/(name+'.log')).open('w') as log:
            cpus=sorted(os.sched_getaffinity(0))
            start=(names.index(name)*2)%len(cpus)
            mask=','.join(str(cpus[(start+j)%len(cpus)]) for j in range(4))
            if names.index(name):time.sleep(0.65)
            jobs[name]=sp.Popen(['taskset','-c',mask,'node','--v8-pool-size=2',str(file),name,'--out',str(out)],start_new_session=True,stdout=log,stderr=sp.STDOUT)
    with (out/'sample.csv').open('w') as log:
        while jobs:
            sec=round(time.monotonic()-t,2)
            p=metric('pids.current')
            m=metric('memory.current')
            cpu=kv('cpu.stat')
            print(sec,p,m,cpu['usage_usec'],cpu['throttled_usec'],count(),sep=',',file=log,flush=True)
            if p>=pmax-80 or m>metric('memory.max')*.88 or sec>250:
                print('guard',sec,p,m,flush=True)
                break
            for name,j in list(jobs.items()):
                code=j.poll()
                if code is not None:
                    print('done',name,code,sec,flush=True)
                    del jobs[name]
            time.sleep(.3)
finally:
    for j in jobs.values():
        try:os.killpg(j.pid,signal.SIGTERM)
        except ProcessLookupError:pass
    sampler.terminate()
    print('delta',kv('pids.events')['max']-hits,{k:v-before[k] for k,v in kv('cpu.stat').items() if k in ('usage_usec','nr_throttled','throttled_usec')},flush=True)
