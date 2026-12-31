# 静山寺 · 取 MakeHuman 的人体白模数据（#785）：只下载数据（顶点、形变、权重），不下载、不安装、不运行它的程序。每个档都要写明 CC0，没有就停。
#   python -I art/figures/base/fetch.py <一个新的空文件夹>
import concurrent.futures as cf, hashlib, json, os, re, sys, time, urllib.request

COMMIT = 'a8bc2d54ff0ac92e78ff71431b1023eda42bf482'; REPO = 'makehumancommunity/makehuman'   # 2024-06-26；换版本要重看授权
RAW = f'https://raw.githubusercontent.com/{REPO}/{COMMIT}/'; TREE = f'https://api.github.com/repos/{REPO}/git/trees/{COMMIT}?recursive=1'
WANT = re.compile(r'^makehuman/data/(3dobjs/base\.obj|rigs/default_weights\.mhw|targets/(macrodetails/(?!.*(female|baby|child))|(head|eyes|nose|mouth|cheek|chin|neck|forehead|eyebrows|ears)/|expression/units/caucasian/(eye|mouth-compression)).*\.target)$')
def get(url):
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'curl/8'}), timeout=60) as r: return r.read()
        except OSError:
            if i == 3: raise
            time.sleep(2 + 3 * i)
def main(to):
    to = os.path.abspath(to); os.makedirs(to, exist_ok=True); names = [f['path'] for f in json.loads(get(TREE))['tree'] if f['type'] == 'blob' and WANT.match(f['path'])]
    for f in ('LICENSE.md', 'LICENSE.ASSETS.md'): open(os.path.join(to, f), 'wb').write(get(RAW + f))
    assert b'CC0 1.0 Universal' in open(os.path.join(to, 'LICENSE.md'), 'rb').read(), '授权变了，先停'
    def one(p):
        f = os.path.join(to, *p.split('/')[2:]); assert os.path.commonpath([to, os.path.abspath(f)]) == to
        if not os.path.exists(f): b = get(RAW + p); os.makedirs(os.path.dirname(f), exist_ok=True); open(f, 'wb').write(b)
        b = open(f, 'rb').read(); return p, b'CC0' in b[:1500], len(b), hashlib.sha256(b).hexdigest()
    with cf.ThreadPoolExecutor(6) as ex: got = list(ex.map(one, names))
    bad = [p for p, ok, *_ in got if not ok]; print(len(got), '个档', round(sum(g[2] for g in got) / 1e6, 1), 'MB；没有写 CC0 的：', bad or '没有'); json.dump({p: h for p, _, _, h in got}, open(os.path.join(to, 'sha256.json'), 'w'), indent=0)
    if bad: sys.exit(1)
if __name__ == '__main__':
    if hasattr(sys.stdout, 'reconfigure'): sys.stdout.reconfigure(encoding='utf8')
    main(sys.argv[1])
