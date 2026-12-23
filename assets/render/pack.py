# Turns the photographed tools into the pictures of the site: python3 pack.py <folder with t-*.png> [names]   (needs Pillow, numpy)
import sys, os, numpy as np
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); src = sys.argv[1]; out = os.path.join(here, '../../site/img')
NAMES = ['shears', 'razor', 'trimmer', 'brush', 'tin', 'clippers', 'bottle', 'course']
for n in sys.argv[2:] or NAMES:
    a = Image.open(os.path.join(src, f't-{n}.png')).convert('RGBA'); g = np.asarray(a.convert('RGB')).astype(float).mean(2).round().astype('uint8'); k = np.asarray(a)[..., 3]   # greys only
    im = Image.fromarray(np.dstack([g, g, g] if n == 'course' else [g, g, g, k])); p = os.path.join(out, f'{n}.webp'); im.save(p, quality=80, alpha_quality=80, method=6); print(n, im.size, os.path.getsize(p))
