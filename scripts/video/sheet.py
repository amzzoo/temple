"""拼联系表：python sheet.py <图的文件夹> <输出.jpg> [--film film.json --caps 字幕文件夹]；给了字幕就叠上去（看小样用）。存成 300 KB 以内。"""
import argparse, json, os, pathlib
from PIL import Image, ImageDraw
p = argparse.ArgumentParser(); p.add_argument('src'); p.add_argument('out'); p.add_argument('--film'); p.add_argument('--caps'); p.add_argument('--cols', type=int); p.add_argument('--wide', type=int, default=256); a = p.parse_args()
files = sorted(pathlib.Path(a.src).rglob('*.jpg')); caps = {}
if a.film:
    film = json.load(open(a.film, encoding='utf8')); names = [s['name'] for s in film['shots']]; files = [f for f in files if f.parent.name in names]
    for i, c in enumerate(film['captions']):
        for n in names[names.index(c['from']):names.index(c.get('to', c['from'])) + 1]: caps[n] = pathlib.Path(a.caps) / f'{i:02d}.png'
cols = a.cols or (6 if a.film or len(files) > 10 else 5); w = a.wide; first = Image.open(files[0]); h = round(w * first.height / first.width); sheet = Image.new('RGB', (cols * w, -(-len(files) // cols) * h))
for i, f in enumerate(files):
    im = Image.open(f).convert('RGBA').resize((w, h), Image.LANCZOS)
    if f.parent.name in caps: im.alpha_composite(Image.open(caps[f.parent.name]).resize((w, h), Image.LANCZOS))
    ImageDraw.Draw(im).text((6, 4), f'{f.parent.name} {f.stem}' if a.film or a.cols else f.stem, fill='white', stroke_width=2, stroke_fill='black'); sheet.paste(im.convert('RGB'), (i % cols * w, i // cols * h))
for q in range(86, 30, -4):
    sheet.save(a.out, quality=q, optimize=True)
    if a.film or a.cols or os.path.getsize(a.out) <= 300_000: break
print(a.out, sheet.size, len(files), '张')
