"""python sheet.py DIR -> views.png, from the pictures that build.py --views DIR rendered (needs Pillow)."""
import sys
from pathlib import Path
from PIL import Image

ims = [Image.open(Path(sys.argv[1]) / (n + '.png')).convert('RGB') for n in ('front', 'side', 'back', 'right34', 'face')]
ims = [i.crop((60, 0, 490, 800)) if i.width == 520 else i for i in ims]
out = Image.new('RGB', (sum(i.width for i in ims), 800)); x = 0
for i in ims: out.paste(i, (x, 0)); x += i.width
out = out.resize((out.width * 64 // 100, 512), Image.LANCZOS); out.save(Path(__file__).with_name('views.png'), optimize=True)
