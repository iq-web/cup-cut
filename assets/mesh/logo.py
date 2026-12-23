# Traces the CUP CUT logo picture and prepares its letters to be cut out of steel. Output: site/js/3d/logo.js, site/js/logo-svg.js, site/img/logo.svg  (run: python3 logo.py)
import numpy as np, json, os
from PIL import Image
from scipy import ndimage as nd
from skimage import measure
from shapely.geometry import Polygon
from cut import cut, packed, straight, BEVEL
here = os.path.dirname(os.path.abspath(__file__)); CY = 440.
im = np.asarray(Image.open(here + '/../logo/logo-horizontal.png').convert('L')).astype(float); g = nd.gaussian_filter(im, 2.0); lab, n = nd.label(g < 140); objs = nd.find_objects(lab)
keep = [(i + 1, o) for i, o in enumerate(objs) if (lab[o] == i + 1).sum() > 3000]; keep.sort(key=lambda k: (k[1][1].start // 30 * 30, k[1][0].start))
def smooth(c, s=5.0, step=4):
    c = c[:-1]; c = np.stack([nd.gaussian_filter1d(c[:, k], s, mode='wrap') for k in (0, 1)], 1); d = np.r_[0, np.cumsum(np.hypot(*np.diff(np.r_[c, c[:1]], axis=0).T))]
    m = max(12, int(d[-1] / step)); t = np.linspace(0, d[-1], m, endpoint=False); cc = np.r_[c, c[:1]]; return np.stack([np.interp(t, d, cc[:, 1]), np.interp(t, d, cc[:, 0])], 1)
area = lambda c: .5 * np.sum(c[:, 0] * np.roll(c[:, 1], -1) - np.roll(c[:, 0], -1) * c[:, 1]); up = lambda p: (p - [0, CY]) * [1, -1]
out = []; tot = 0
for (k, o), name in zip(keep, ['Ct', 'Cb', 'U', 'P', 'Ct2', 'Cb2', 'U2', 'T']):
    f = np.where(nd.binary_dilation(lab == k, iterations=3), g, 240.); cs = [c for c in measure.find_contours(f, 140) if len(c) > 12]
    polys = sorted([smooth(c) for c in cs], key=lambda c: -abs(area(c))); body = straight(polys[0])
    holes = [h for h in polys[1:] if min(np.ptp(h[:, 0]), np.ptp(h[:, 1])) > 30 and abs(area(h)) / (np.ptp(h[:, 0]) * np.ptp(h[:, 1])) > .65] # the counter of the P; everything else inside is a white stroke
    hl = [q for q in (smooth(c, 2.2, 2) for c in cs) if abs(area(q)) > 12 and not any(abs(abs(area(q)) - abs(area(h))) < abs(area(h)) * .08 + 3 for h in [body] + holes)]
    rims, marks = cut(Polygon(up(body), [up(h) for h in holes]), [Polygon(up(h)) for h in hl]); tot += sum(map(len, rims + marks)); out.append(packed(rims, marks, id=name)); print(name, 'points', [len(r) for r in rims], 'strokes', [len(m) for m in marks], 'narrowest bevel', min(r[:, 3].min() for r in rims))
p = here + '/../../site/js/3d/logo.js'; os.makedirs(os.path.dirname(p), exist_ok=True)
open(p, 'w').write('// The outlines of the CUP CUT logo, ready to be cut out of steel. Made by assets/mesh/logo.py, read by shapes.js.\nexport const BEVEL = %g;\nexport default ' % BEVEL + json.dumps(out, separators=(',', ':')) + ';\n'); print('logo: points', tot, 'KB', os.path.getsize(p) // 1024)

# ---------- flat logo for the page: site/img/logo.svg, and site/js/logo-svg.js with the two jaws of the C kept apart so they can snip ----------
def path(poly, tol=.28):
    from shapely.geometry import Polygon as P
    q = np.round(np.array(P(poly).simplify(tol).exterior.coords)[:-1] * 10).astype(int); f = lambda v: ('%g' % (v / 10)).replace('0.', '.', 1) if abs(v) < 10 else '%g' % (v / 10)
    s = f'M{f(q[0][0])} {f(q[0][1])}l'; d = np.diff(q, axis=0); return s + ' '.join(f(a) + ('' if b < 0 else ' ') + f(b) for a, b in d) + 'z'
flat = {}
for (k, o), name in zip(keep, ['Ct', 'Cb', 'U', 'P', 'Ct2', 'Cb2', 'U2', 'T']):
    f = np.where(nd.binary_dilation(lab == k, iterations=3), g, 240.); cs = [c for c in measure.find_contours(f, 140) if len(c) > 12]
    ps = sorted([smooth(c, 2.2 if len(c) < 260 else 5., 2) for c in cs], key=lambda c: -abs(area(c)))
    flat[name] = ''.join(path(p - [0, CY]) for p in ps if abs(area(p)) > 12)
VB = '90 -165 1610 330'
open(here + '/../../site/img/logo.svg', 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{VB}"><path fill="#0B0B0B" fill-rule="evenodd" d="{"".join(flat.values())}"/></svg>')
rest = ''.join(v for k_, v in flat.items() if k_[0] != 'C')
open(here + '/../../site/js/logo-svg.js', 'w').write('// The flat logo (made by assets/mesh/logo.py). Jaws of each C are separate paths so CSS can make them snip.\nexport const LOGO_BOX = %r;\nexport const LOGO = %s;\n' % (VB, json.dumps({'up1': flat['Ct'], 'low1': flat['Cb'], 'up2': flat['Ct2'], 'low2': flat['Cb2'], 'rest': rest})))
print('logo.svg', os.path.getsize(here + '/../../site/img/logo.svg'), 'bytes')
# the C alone, for the icon and the seal
from shapely.geometry import Polygon as P
b = np.concatenate([np.array(P(up(smooth(max([c for c in measure.find_contours(np.where(nd.binary_dilation(lab == k, iterations=3), g, 240.), 140)], key=len)))).bounds).reshape(2, 2) for k, o in keep[:2]])
print('C bounds', b.min(0), b.max(0))
