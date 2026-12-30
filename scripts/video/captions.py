"""把字幕画成透明的 PNG：python captions.py <film.json> <输出文件夹>；封面也在这里合。
字体：Blender 4.5 自带的 Noto Sans CJK（SIL OFL 1.1，可以商用）。没有粗体，用同色描边加粗。
安全范围：上 12%、下 22%、右 12% 不放字；字放在上面的天空，不挡小和尚。放不下就报错，不会自己缩小。"""
import json, os, sys, pathlib
from PIL import Image, ImageDraw, ImageChops, ImageFont, ImageFilter
film, out = json.load(open(sys.argv[1], encoding='utf8')), pathlib.Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
BLENDER = pathlib.Path(os.environ.get('BLENDER', 'C:/temple/tools/blender-4.5.18-windows-x64/blender.exe'))
FONT = str(next(BLENDER.parent.glob('*/datafiles/fonts/Noto Sans CJK Regular.woff2')))
W, H = film['size']; TOP, BOTTOM, SIDE = H * .13, H * .78, W * .12
font = lambda n: ImageFont.truetype(FONT, n)

def draw(cap):
    big, y, rows = cap.get('big'), cap.get('y', TOP), []
    for t in cap['text']: rows.append((t, 124 if big else 92, 3 if big else 2.4, 1.28))
    if cap.get('src'): rows.append((cap['src'], 46, 1.2, 1.9))
    ink, mask = Image.new('L', (W, H)), Image.new('L', (W, H)); a, b = ImageDraw.Draw(ink), ImageDraw.Draw(mask)
    for t, size, bold, lead in rows:
        f = font(size); w = f.getlength(t)
        # 全角的标点只占半格，算置中时扣掉，不然看起来偏一边
        left = (size * .5 if t[0] in '「《' else 0); right = (size * .5 if t[-1] in '，。」、》' else 0)
        x = (W - w - left + right) / 2; y += size * lead / 2
        if x + left < SIDE or x + w - right > W - SIDE or y + size > BOTTOM: raise SystemExit(f'字幕超出安全范围：{t}')
        a.text((x, y), t, font=f, fill=255, anchor='lm', stroke_width=bold); b.text((x, y), t, font=f, fill=255, anchor='lm', stroke_width=bold + 5)
        y += size * lead / 2
    soft = mask.filter(ImageFilter.GaussianBlur(20)).point(lambda v: min(255, int(v * 1.0))); near = mask.filter(ImageFilter.GaussianBlur(4)).point(lambda v: int(v * .62))
    im = Image.new('RGBA', (W, H), (16, 24, 44, 0)); shade = Image.new('L', (W, H)); shade.paste(soft.point(lambda v: int(v * .6))); shade = Image.composite(Image.new('L', (W, H), 200), shade, near)
    if cap.get('veil'):
        ramp = Image.new('L', (1, H)); ramp.putdata([round(120 * max(0, min(1, (H * .52 - q) / (H * .2)))) for q in range(H)]); shade = ImageChops.lighter(shade, ramp.resize((W, H)))
    im.putalpha(shade); im.alpha_composite(Image.merge('RGBA', [Image.new('L', (W, H), c) for c in (255, 250, 236)] + [ink])); return im

for i, cap in enumerate(film['captions']): draw(cap).save(out / f'{i:02d}.png')
c = film['cover']; frame = pathlib.Path(film['frames']) / c['shot'] / f"{c['frame']:04d}.jpg"
if frame.exists():
    im = Image.open(frame).convert('RGBA').resize((W, H), Image.LANCZOS); im.alpha_composite(draw(c)); im = im.convert('RGB')
    for q in range(90, 40, -4):
        im.save(film['coverOut'], quality=q, optimize=True)
        if os.path.getsize(film['coverOut']) <= 400_000: break
