# Prepares flat outlines for cutting them out of steel: a flat face, a bevel along every edge, straight sides (the page builds the rest, js/3d/shapes.js).
import numpy as np, base64
from scipy.spatial import cKDTree
from shapely.geometry import Polygon, Point

BEVEL = 10.5 # how far the bevel reaches into a letter, in pixels of the drawing (100 = 1 scene unit)

def dens(c, step):
    c = np.array(c); c = c if np.allclose(c[0], c[-1]) else np.r_[c, c[:1]]; d = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]; m = max(10, int(d[-1] / step)); t = np.linspace(0, d[-1], m, endpoint=False)
    return np.c_[np.interp(t, d, c[:, 0]), np.interp(t, d, c[:, 1])]

def straight(q, tol=.55, least=56, snap=.6):
    """Traced edges tremble by half a pixel, which polished steel shows at once: long straight runs become exact lines, corners stay as traced."""
    n = len(q); v = np.roll(q, -2, 0) - q; w = q - np.roll(q, 2, 0); i = s0 = int(np.abs(np.arctan2(v[:, 0] * w[:, 1] - v[:, 1] * w[:, 0], (v * w).sum(1))).argmax()); qq = np.r_[q, q, q]; out = q.copy()
    while i < s0 + n:
        j = i + 5; best = None
        while j <= s0 + n:
            p = qq[i:j + 1]; c = p.mean(0); d = np.linalg.svd(p - c)[2][0]; m = np.array([-d[1], d[0]])
            if np.abs((p - c) @ m).max() > tol: break
            best = (j, c, d); j += 1
        if best and np.hypot(*(qq[best[0]] - qq[i])) > least:
            j, c, d = best; a = np.degrees(np.arctan2(d[1], d[0])) % 180
            for e in (0, 90, 180):
                if abs(a - e) < snap: d = np.array([np.cos(np.radians(e)), np.sin(np.radians(e))])
            for k in range(i, j + 1): t = min(1, min(k - i, j - k) / 4.); out[k % n] = qq[k] * (1 - t) + (c + d * ((qq[k] - c) @ d)) * t
            i = j
        else: i += 1
    return out

def rim(ring, poly, tree, longest=24., turn=6.):
    """Points along one outline: x, y, the way into the steel (degrees), and how wide the bevel is there; a pointed end leaves it less room."""
    q = dens(ring, 1.); n = len(q); t = np.roll(q, -3, 0) - np.roll(q, 3, 0); a = np.unwrap(np.arctan2(t[:, 0], -t[:, 1])); mid = q + 1.5 * np.c_[np.cos(a), np.sin(a)]
    if np.mean([poly.contains(Point(p)) for p in mid[::9]]) < .5: a += np.pi
    nrm = np.c_[np.cos(a), np.sin(a)]; room = np.zeros(n)
    for d in np.arange(.5, BEVEL + .01, .5): ok = tree.query(q + nrm * d)[0] > d - .45; room = np.where(ok & (room > d - .75), d, room)
    keep = [0]; last = 0
    for i in range(1, n):
        if np.hypot(*(q[i] - q[last])) >= longest or abs(np.degrees(a[i] - a[last])) >= turn or abs(room[i] - room[last]) >= 1.5: keep.append(i); last = i
    return np.c_[q[keep], np.degrees(a[keep]), room[keep]]

def cut(poly, strokes):
    rings = [poly.exterior.coords, *[h.coords for h in poly.interiors]]; tree = cKDTree(np.concatenate([dens(r, .5) for r in rings])); rims = [rim(r, poly, tree) for r in rings]; marks = []
    for one in strokes: # the white strokes: points on their outline, denser where they bend
        q = dens(one.exterior.coords, .5); t = np.roll(q, -4, 0) - np.roll(q, 4, 0); a = np.unwrap(np.arctan2(t[:, 1], t[:, 0])); keep = [0]
        for i in range(1, len(q)):
            if np.hypot(*(q[i] - q[keep[-1]])) >= 7 or abs(np.degrees(a[i] - a[keep[-1]])) >= 13: keep.append(i)
        marks.append(q[keep])
    return rims, marks

def pack(cols, scale=10): # columns -> deltas -> zigzag varints -> base64
    out = bytearray()
    for c in cols:
        q = np.round(np.asarray(c) * scale).astype(int); d = np.diff(np.r_[0, q])
        for k in d:
            k = int(k); k = k * 2 if k >= 0 else -k * 2 - 1
            while k > 127: out.append(k & 127 | 128); k >>= 7
            out.append(k)
    return base64.b64encode(bytes(out)).decode()
def packed(rims, marks, **extra):
    v = np.concatenate(rims); return dict(**extra, r=[len(r) for r in rims], n=len(v), p=pack(v.T), h=[dict(n=len(m), p=pack(m.T)) for m in marks])
