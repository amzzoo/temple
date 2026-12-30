# 「看到地面 → 眼前的建筑出来」要几秒（#758）：看 first-visit.mjs film 存下的每一格，和最后一格比
#   python scripts/arrive.py <out 前缀> …      # 每个前缀印一行，并写 <前缀>-sheet.jpg（看到地面起，每 0.5 秒一格）
# 量法：画面缩到 96×60，去掉上下的字和按钮。和最后一格差多少（每点差 14 以上才算，云、水、人走动不算）记成 0–1；
# 地面 = 场景自己记的 times.ground（realm.js）；建筑出来 = 从那以后「还没到的」一直少于 12% 的画面；后面只剩远处慢慢清楚。
import glob, json, re, sys
import numpy as np
from PIL import Image, ImageDraw

def small(f):
    a = np.asarray(Image.open(f).convert('RGB').resize((96, 60), Image.BILINEAR), dtype=np.int16)
    return a[8:50]

for out in sys.argv[1:]:
    files = sorted(glob.glob(out + '-f??????.jpg')); at = [int(re.search(r'-f(\d+)\.jpg$', f)[1]) for f in files]
    if not files: print(out, '没有画面'); continue
    pic = [small(f) for f in files]; last = pic[-1]
    left = [float((np.abs(p - last).max(axis=2) > 14).mean()) for p in pic]
    ms = next(t[2]['ground'] for t in reversed(json.load(open(out + '.json', encoding='utf8'))['log']) if 'ground' in t[2])
    ground = min((i for i, t in enumerate(at) if t >= ms), default=len(at) - 1)
    done = max((i for i, v in enumerate(left) if v >= .12), default=-1) + 1; done = max(done, ground)
    half = max((i for i, v in enumerate(left) if v >= .3), default=-1) + 1; half = max(half, ground)
    print(f'{out.split("/")[-1]:16} 地面 {ms/1000:5.1f}  七成 {at[half]/1000:5.1f}  建筑 {at[done]/1000:5.1f}  相差 {(at[done]-ms)/1000:4.1f} 秒  最后 {at[-1]/1000:.1f}')
    print('   ', ' '.join(f'{at[i]/1000:.1f}:{left[i]:.2f}' for i in range(max(0, ground - 1), len(files)) if i == ground or abs(left[i] - left[i - 1]) > .02))
    want, pick = at[ground] - 200, []
    for i, t in enumerate(at):
        if t >= want and len(pick) < 24: pick.append(i); want = t + 480
    w, h = 320, 200; sheet = Image.new('RGB', (w * 6, h * -(-len(pick) // 6)))
    for n, i in enumerate(pick):
        im = Image.open(files[i]).convert('RGB').resize((w, h)); ImageDraw.Draw(im).text((4, 4), f'{at[i]/1000:.1f}s {left[i]:.2f}', fill=(255, 0, 0)); sheet.paste(im, (n % 6 * w, n // 6 * h))
    sheet.save(out + '-sheet.jpg', quality=80)
