import os,subprocess as sp,time,sys,pathlib,json,signal,shutil
P=pathlib.Path
cg=P('/sys/fs/cgroup')
def metric(path):
    return int((cg/path).read_text())
def kv(path):
    return {k:int(v) for k,v in (l.split() for l in (cg/path).read_text().splitlines())}
names='sumeru trayastrimsa yama tushita nirmanarati paranirmita naga vaidurya foguang samye jeta gijjhakuta borobudur jingshansong sanchi ajanta thaiforest songyue toshodaiji mogao'.split()
n=int(sys.argv[1])
out=P(sys.argv[2])
out.mkdir()
jobs={}; browsers={}
t=time.monotonic()
before=kv('cpu.stat')
pmax=metric('pids.max')
hits=kv('pids.events')['max']
print('limit',pmax,'base',metric('pids.current'),'cpu', (cg/'cpu.max').read_text().strip(),flush=True)
sampler=sp.Popen(['nvidia-smi','--query-gpu=memory.used,utilization.gpu','--format=csv,noheader,nounits','-l','1'],stdout=(out/'gpu.csv').open('w'))
try:
    with (out/'sample.csv').open('w') as log:
        i=0
        while jobs or i<len(names):
            sec=round(time.monotonic()-t,2)
            p=metric('pids.current')
            m=metric('memory.current')
            cpu=kv('cpu.stat')
            print(sec,p,m,cpu['usage_usec'],cpu['throttled_usec'],len(jobs),sep=',',file=log,flush=True)
            if p>=pmax-80 or m>metric('memory.max')*.88 or sec>210:
                print('guard',sec,p,m,flush=True)
                break
            if i<len(names) and sec>=i*1.05:
                name=names[i]
                k=i%n
                profile=(out/('p'+str(k))).resolve()
                if k not in browsers:
                    browsers[k]=sp.Popen([os.environ['CHROME'],'--headless=new',*os.environ['CHROME_ARGS'].split(),'--disable-background-networking','--disable-extensions','--num-raster-threads=2','--no-first-run','--window-size=960,960','--remote-debugging-port=0','--user-data-dir='+str(profile),'about:blank'],start_new_session=True,stdout=sp.DEVNULL,stderr=(out/(str(k)+'.err')).open('w'))
                with (out/(name+'.log')).open('w') as f:
                    jobs[name]=sp.Popen(['node','--v8-pool-size=2','scripts/video/ctx-film.mjs',name,'--out',str(out)],start_new_session=True,stdout=f,stderr=sp.STDOUT,env=dict(os.environ,PROFILE=str(profile),UV_THREADPOOL_SIZE='1'))
                i+=1
            for name,j in list(jobs.items()):
                rc=j.poll()
                if rc is not None:
                    print('done',name,rc,sec,flush=True)
                    del jobs[name]
                    if i<=3 and rc:sys.exit(2)
            time.sleep(.15)
finally:
    for j in [*jobs.values(),*browsers.values()]:
        try:os.killpg(j.pid,signal.SIGTERM)
        except ProcessLookupError:pass
    sampler.terminate()
    print('delta',kv('pids.events')['max']-hits,{k:v-before[k] for k,v in kv('cpu.stat').items() if k in ('usage_usec','nr_periods','nr_throttled','throttled_usec')},flush=True)
