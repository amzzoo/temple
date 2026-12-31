# 静山寺 · 补取 MakeHuman 的女性形变（#785）：和 ../base/fetch.py 同一来源、同一版本，逐档核对 CC0，少一个就停；只取数据，不取程序
#   先跑 ../base/fetch.py <文件夹>，再 python art/figures/deva/fetch_female.py <同一个文件夹>
import concurrent.futures as cf, hashlib, json, os, re, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'base'))
from fetch import RAW, TREE, get
WANT = re.compile(r'^makehuman/data/targets/macrodetails/(\w+-female-(young|old)|(universal-|height/|proportions/)female-(young|old)-[\w-]+)\.target$')
def main(to):
    to = os.path.abspath(to); names = [f['path'] for f in json.loads(get(TREE))['tree'] if f['type'] == 'blob' and WANT.match(f['path'])]; assert b'CC0 1.0 Universal' in get(RAW + 'LICENSE.md'), '授权变了，先停'
    with cf.ThreadPoolExecutor(6) as ex: data = list(ex.map(lambda p: get(RAW + p), names))
    bad = [p for p, b in zip(names, data) if b'CC0' not in b[:1500]]; print(len(names), '个档', round(sum(map(len, data)) / 1e6, 1), 'MB；没有写 CC0 的：', bad or '没有')
    if bad or not names: sys.exit(1)
    for p, b in zip(names, data): f = os.path.join(to, *p.split('/')[2:]); assert os.path.commonpath([to, os.path.abspath(f)]) == to; os.makedirs(os.path.dirname(f), exist_ok=True); open(f, 'wb').write(b)
    json.dump({p: hashlib.sha256(b).hexdigest() for p, b in zip(names, data)}, open(os.path.join(to, 'sha256-female.json'), 'w'), indent=0)
if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8'); main(sys.argv[1])
