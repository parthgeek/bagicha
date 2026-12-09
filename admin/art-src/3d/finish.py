import sys, os
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]
for f in sorted(os.listdir(src)):
    if not f.endswith('.png'): continue
    im = Image.open(os.path.join(src, f)).convert('RGBA')
    a = im.getchannel('A').point(lambda v: 255 if v > 6 else 0)
    im = im.crop(a.getbbox())
    s = max(im.size) + 16
    sq = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    sq.alpha_composite(im, ((s - im.width) // 2, (s - im.height) // 2))
    if s > 512: sq = sq.resize((512, 512), Image.LANCZOS)
    sq.save(os.path.join(dst, f[:-4] + '.webp'), 'WEBP', quality=92, method=6)
    print(f[:-4], sq.size, os.path.getsize(os.path.join(dst, f[:-4] + '.webp')) // 1024, 'KB')
