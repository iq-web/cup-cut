# The barber's tools, built to real size in centimetres and photographed in a dark studio: shears, clippers, razor, comb, brush, bottle, and all of them on the leather mat of the course.
# python tools.py <out folder> [quick] [names]     needs bpy, numpy, scipy, scikit-image, and fontTools for the logo on the steel
import sys, os, math, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import studio as S, bpy

QUICK = 'quick' in sys.argv; OUT = sys.argv[1]
def mats():
    return dict(
        mirror=S.paint('mirror', .78, .13, metal=1.), steel=S.paint('steel', .62, .24, metal=1.), ground=S.paint('ground', .56, .27, metal=1., brushed=((60, 60, 1.2), .10)), across=S.paint('across', .56, .27, metal=1., brushed=((1.2, 60, 60), .10)),
        black=S.paint('black', .0065, .36, coat=.25), gloss=S.paint('gloss', .0045, .12, coat=.8), rubber=S.paint('rubber', .010, .55), white=S.paint('white', .75, .4),
        dark=S.paint('dark', .02, .34, metal=1.), leather=S.paint('leather', .020, .42, bump=(5.5, 1.), spec=.55), strap=S.paint('strap', .015, .38, bump=(6.5, .7), spec=.6), thread=S.paint('thread', .45, .6), hair=S.painted('hair', .60, sheen=.35), glass=S.glass('drop'))

# ---------- the logo's outlines, for the steel ----------
def logo(width, only_c=False):
    from fontTools.svgLib.path import parse_path
    from fontTools.pens.recordingPen import DecomposingRecordingPen as Pen
    import re
    d = re.search(r' d="([^"]+)"', open(HERE + '/../../site/img/logo.svg').read()).group(1); pen = Pen(None); parse_path(d, pen); out = []
    for op, a in pen.value:
        if op == 'moveTo': out.append([a[0]])
        elif op == 'lineTo': out[-1].append(a[0])
    k = width / 1610; return [[((x - 895) * k, -y * k) for x, y in c] for c in out if len(c) > 3]
area = lambda c: abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(c, c[1:] + c[:1]))) / 2
def stamp(width, depth, mat): # the word CUP CUT as a thin plate
    cs = logo(width); return S.slab(max(cs, key=area), depth, depth * .2, mat, [c for c in cs if c is not max(cs, key=area)])

# ---------- shears ----------
def shears(M, spread=13):
    def half(s): # s = 1: in front, blade to the left, ring to the right
        y0 = -.19 * s; e = lambda x: x * s; zr = -6.55 if s > 0 else -7.2
        # handle: a shank that runs into its ring, melted together
        way = S.curve([(0, .9, y0, .50), (-.02, -.5, y0, .52), (.04, -2.4, y0 * .7, .37), (.22, -4.4, y0 * .2, .30), (.44, zr + .75, 0, .29)], 26)
        rest = S.curve([(2.35, zr - 1.25, 0, .24), (2.75, zr - 1.95, 0, .20), (3.35, zr - 2.45, 0, .165), (4.05, zr - 2.5, 0, .15)], 14)
        def field(X, Y, Z):
            def line(p, flat):
                best = np.full(X.shape, 9., np.float32)
                for a, b in zip(p[:-1], p[1:]):
                    d = b - a; t = np.clip(((X - a[0]) * d[0] + (Z - a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2), 0, 1); r = a[3] + d[3] * t
                    best = np.minimum(best, np.sqrt((X - a[0] - d[0] * t) ** 2 + (Z - a[1] - d[1] * t) ** 2 + ((Y - a[2] - d[2] * t) / flat) ** 2) - r)
                return best
            q = np.sqrt(((X - 1.62) / 1.24) ** 2 + ((Z - zr) / 1.46) ** 2); ring = np.sqrt(((q - 1) * 1.34) ** 2 * 1.35 + (Y / .92) ** 2) - .275
            f = S.join(line(way, .62), ring, .34)
            if s < 0: f = S.join(f, line(rest, .8), .28)
            return f
        o = S.blob(field, (-.8, -.62, zr - 2.9), (4.4 if s < 0 else 3.4, .62, 1.3), .055 if QUICK else .032, M['mirror'])
        # blade: hollow ground inside, ridge outside, the cutting edge towards the other blade
        rings = []
        for z in np.linspace(-.35, 9.3, 90):
            u = np.clip(z / 9.3, 0, 1); w = 1.02 * (1 - u ** 2.1) ** .82 + .045; t = .25 * (1 - .62 * u) * (1 if z > .6 else 1); x1 = .13 - .05 * u; x0 = x1 - w; m = x0 + w * .46
            rings.append([(x1, 0, z), (x1 - .05 * w, -.012 - .10 * t, z), (m + .06 * w, -t * .985, z), (m, -t, z), (x0 + .10 * w, -.80 * t, z), (x0 + .015 * w, -.52 * t, z), (x0, -.25 * t, z), (x0, 0, z)] + [(x0 + w * q, -.03 * w * max(0., math.sin(math.pi * (q - .09) / .82)) ** .8, z) for q in np.linspace(.09, .91, 11)])
        b = S.loft(rings, M['ground'], sharp=14, name='blade')
        if s < 0: b.rotation_euler = (0, 0, math.radians(180)) # the same blade turned round
        if s < 0: o.scale = (-1, 1, 1)
    for s in (1, -1): S.group(lambda: half(s), (0, 0, 0), (0, -s * spread, 0))
    n = 40; knurl = [((.50 + (.022 if i % 2 else 0)) * math.cos(i * math.pi / n), (.50 + (.022 if i % 2 else 0)) * math.sin(i * math.pi / n)) for i in range(2 * n)]
    S.slab(knurl, .17, .03, M['steel']).location = (0, -.50, 0); S.slab([(.36 * math.cos(a), .36 * math.sin(a)) for a in np.linspace(0, 6.2832, 80, endpoint=False)], .10, .035, M['gloss']).location = (0, -.575, 0); S.box((.46, .05, .07), M['steel'], .01, (0, -.62, 0), (0, 35, 0))

# ---------- clippers ----------
def clippers(M, slim=False): # slim: the trimmer for the outlines, all steel, with its wide T blade
    z0, z1 = -7.4, 5.35; from scipy.interpolate import PchipInterpolator as P
    W, D = P([-7.4, -5.5, -2, 1.5, 4, 5.35], [1.30, 1.44, 1.34, 1.40, 1.50, 1.42] if slim else [2.0, 2.10, 1.98, 2.02, 2.26, 2.34]), P([-7.4, -5.5, -2, 1.5, 4, 5.35], [1.0, 1.22, 1.32, 1.26, 1.06, .84] if slim else [1.45, 1.70, 1.82, 1.74, 1.46, 1.16]); n = 2.7 if slim else 3.3; skin, sheet = (M['ground'], M['gloss']) if slim else (M['black'], M['ground'])
    end = lambda z: np.sqrt(np.clip(1 - np.clip((z0 + 1.25 - z) / 1.25, 0, 1) ** 2.4, 1e-4, 1)) # the round foot
    a = np.linspace(0, 2 * math.pi, 220, endpoint=False); c, s = np.cos(a), np.sin(a); cx, sy = np.sign(c) * np.abs(c) ** (2 / n), np.sign(s) * np.abs(s) ** (2 / n)
    zs = np.r_[z0 + 1.25 * (1 - np.cos(np.linspace(0, math.pi / 2, 24))), np.linspace(z0 + 1.3, z1, 420)]
    groove = lambda z: sum(np.exp(-((z - g) / .045) ** 2) for g in np.arange(-3.7, 2.3, .34)) * .045
    S.loft([np.c_[cx * (W(z) * (.55 + .45 * end(z)) - groove(z)) , sy * D(z) * end(z), np.full(220, z)] for z in zs], skin, sharp=60, name='body')
    front = lambda x, z: -D(z) * end(z) * (1 - np.clip(np.abs(x) / (W(z) * (.55 + .45 * end(z))), 0, .9999) ** n) ** (1 / n)
    def plate(zc, hz, wx, r, thick, mat, up=0.): # a sheet of steel that follows the body
        rows = []
        for t in np.linspace(-1, 1, 150):
            z = zc + hz * np.sin(t * math.pi / 2); d = max(0., r - (hz - abs(z - zc))); w = wx - r + math.sqrt(max(0., r * r - d * d)); q = np.linspace(-1, 1, 91); x = w * np.sin(q * math.pi / 2)
            e = np.minimum(np.minimum(w - np.abs(x), hz - abs(z - zc)) / .07, 1); rows.append(np.c_[x, front(x, z) - up - thick * np.sqrt(np.clip(1 - (1 - e) ** 2, 0, 1)) + .02, np.full(91, z)])
        R = np.array(rows); k, m, _ = R.shape; S.upright(S.solid('plate', R.reshape(-1, 3), [(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(k - 1) for j in range(m - 1)], mat, sharp=50))
    k = .66 if slim else 1; plate(-1.35, 4.55, 1.50 * k, .55 * k, .13, sheet); plate(-1.35, 4.63, 1.50 * k + .08, .55 * k + .05, .035, M['mirror' if slim else 'gloss'])
    w = stamp(2.3, .06, M['steel' if slim else 'gloss']); w.location = (0, front(0, -1.2) - .135, -1.2); w.scale = (.72, .72, 1) if slim else (1, 1, 1)
    b = S.slab([(.20 * math.cos(q), .20 * math.sin(q)) for q in np.linspace(0, 6.2832, 60, endpoint=False)], .08, .02, M['steel' if slim else 'gloss']); b.location = (0, front(0, -4.7) - .13, -4.7)
    def head(): # the two blades with their teeth
        if not slim: S.box((4.62, .34, 1.62), M['across'], .06, (0, 0, .55)); S.box((4.2, .5, 1.0), M['black'], .08, (0, .36, .35))
        def comb(n, pitch, z, h, w, d, y, mat):
            v, f = [], []
            for i in range(n):
                x = (i - (n - 1) / 2) * pitch; k = len(v)
                for t in (0, .55, .86, 1): q = w / 2 * (1 - .42 * t ** 2 - (.3 if t == 1 else 0)); g = d * (1 - .70 * t); v += [(x - q, y - g / 2, z + h * t), (x + q, y - g / 2, z + h * t), (x + q, y + g / 2, z + h * t), (x - q, y + g / 2, z + h * t)]
                f += [(k + 4 * a + j, k + 4 * a + (j + 1) % 4, k + 4 * a + 4 + (j + 1) % 4, k + 4 * a + 4 + j) for a in range(3) for j in range(4)] + [(k + 12, k + 13, k + 14, k + 15)]
            S.upright(S.solid('teeth', v, f, mat, sharp=30))
        if slim: # a narrow neck that widens into the T
            S.slab([(-.95, -.35), (.95, -.35), (1.0, .55), (1.12, .74), (2.02, .86), (2.05, .95), (2.05, 1.38), (-2.05, 1.38), (-2.05, .95), (-2.02, .86), (-1.12, .74), (-1.0, .55)], .26, .05, M['across']); comb(37, .110, 1.34, .46, .070, .22, 0, M['steel']); S.box((2.7, .16, .62), M['mirror'], .04, (0, -.20, .98)); comb(23, .110, 1.27, .36, .070, .13, -.20, M['mirror'])
            for x in (-.5, .5): S.slab([(.20 * math.cos(q), .20 * math.sin(q)) for q in np.linspace(0, 6.2832, 60, endpoint=False)], .12, .035, M['mirror']).location = (x, -.17, .20); S.box((.27, .04, .05), M['gloss'], .008, (x, -.225, .20), (0, 24 if x < 0 else -50, 0))
            return
        comb(31, .147, 1.33, .74, .098, .30, .0, M['steel']); S.box((3.7, .20, 1.02), M['ground'], .04, (0, -.25, .62)); comb(25, .147, 1.10, .60, .098, .18, -.25, M['mirror'])
        for x in (-1.25, 1.25): S.slab([(.25 * math.cos(q), .25 * math.sin(q)) for q in np.linspace(0, 6.2832, 60, endpoint=False)], .12, .035, M['mirror']).location = (x, -.38, .46); S.box((.34, .04, .06), M['gloss'], .008, (x, -.435, .46), (0, 28 if x < 0 else -40, 0))
    S.group(head, (0, -.40 if slim else -.52, 5.25), (-13, 0, 0))
    if slim: return
    # the lever at its side
    p = S.curve([(2.42, 4.35, -.3, .20), (2.60, 3.5, -.36, .17), (2.70, 2.5, -.42, .16), (2.62, 1.75, -.46, .19)], 40); rows = []
    for x, z, y, r in p: rows.append([(x + r * .62 * math.cos(q), y + r * 1.5 * math.sin(q), z) for q in np.linspace(0, 6.2832, 32, endpoint=False)])
    S.loft(rows, M['mirror'], sharp=50); d = S.lathe([(1e-3, .16), (.40, .16), (.46, .10), (.46, -.2)], M['steel'], 64); d.rotation_euler = (0, math.radians(90), 0); d.location = (2.36, -.3, 4.35)

# ---------- straight razor ----------
def razor(M, angle=118):
    def blade(): # x: along the blade, z: up to the spine
        rings = []; L = 7.6
        for x in np.r_[np.linspace(-4.0, -1.2, 14), np.linspace(-1.1, .5, 40), np.linspace(.6, L - .4, 30), np.linspace(L - .35, L, 12)]:
            k = float(S.smooth(x, -1.05, .10)); top = .95 - .03 * (1 - k); low = -.95 * k + (.12 - .10 * float(S.smooth(-x, 1.0, 4.0))) * (1 - k); nose = math.sqrt(max(0, 1 - max(0, (x - L + .35) / .35) ** 2)); top -= .45 * (1 - nose); low += .10 * (1 - nose)
            u = np.linspace(0, 1, 34); hollow = .008 + .215 * u ** 2.3; full = .19 * np.sqrt(np.clip(1 - np.abs(2 * u - 1) ** 5, 0, 1)); h = hollow * k + full * (1 - k); h *= np.where(u > .93, np.sqrt(np.clip(1 - ((u - .93) / .07) ** 2, 0, 1)) * .9 + .1, 1)
            z = low + (top - low) * u; rings.append(np.r_[np.c_[np.full(34, x), -h, z], np.c_[np.full(34, x), h, z][::-1]])
        S.loft(rings, M['mirror'], sharp=24, name='razor')
        tail = S.curve([(-3.9, .50, 0, .26), (-4.8, .56, 0, .24), (-5.7, .86, 0, .20), (-6.4, 1.42, 0, .15), (-6.6, 1.85, 0, .10)], 40); rows = []
        for i, (x, z, _, r) in enumerate(tail): g = tail[min(i + 1, 39)] - tail[max(i - 1, 0)]; g = g[:2] / np.linalg.norm(g[:2]); rows.append([(x - g[1] * r * 1.35 * math.cos(q), .19 * r / .26 * math.sin(q), z + g[0] * r * 1.35 * math.cos(q)) for q in np.linspace(0, 6.2832, 36, endpoint=False)])
        S.loft(rows, M['mirror'], sharp=60)
        w = stamp(2.6, .012, M['dark']); w.location = (3.6, -.135, .28); w.rotation_euler = (math.radians(90 - 8), math.radians(180), 0)
    def scales(): # two black leaves around the blade, three pins
        for s in (-1, 1):
            rows = []; q = np.linspace(0, math.pi, 30)
            for t in np.linspace(0, 1, 120):
                x = -.95 + 15.2 * t; b = .20 + .60 * math.sqrt(max(1e-4, 1 - abs(2 * t - 1) ** 5)) * (1 + .16 * S.smooth(t, .45, .92)) * (.86 + .14 * S.smooth(t, 0, .2)); b *= math.sqrt(max(1e-3, 1 - max(0, 1 - t / .035) ** 2)) * math.sqrt(max(1e-3, 1 - max(0, 1 - (1 - t) / .035) ** 2)); zc = -.55 * math.sin(math.pi * t) + .1 * t
                rows.append(np.r_[np.c_[np.full(30, x), s * (.30 + .24 * np.sin(q) ** .55), zc + b * np.cos(q)], np.c_[np.full(8, x), np.full(8, s * .30), zc + b * np.linspace(-.98, .98, 8)]])
            S.loft(rows, M['gloss'], sharp=50, name='scale')
        for t, z in ((.0625, -.08), (.50, -.50), (.955, .02)):
            for s in (-1, 1): d = S.lathe([(1e-3, .13), (.06, .125), (.115, .08), (.125, .03), (.23, .03), (.24, -.05)], M['mirror'], 48); d.rotation_euler = (math.radians(90 if s < 0 else -90), 0, 0); d.location = (-.95 + 15.2 * t, s * .52, z)
    S.group(scales); S.group(lambda: S.group(blade, (3.55, 0, -.55)), (0, 0, 0), (0, -angle, 0))

# ---------- comb ----------
def comb(M, L=18.):
    v, f = [], []
    def tooth(x, w, h):
        k = len(v)
        for t in (0, .5, .9, 1): q, g = w / 2 * (1 - .30 * t - (.35 if t == 1 else 0)), .30 * (1 - .55 * t); v.extend([(x - q, -g / 2, -h * t), (x + q, -g / 2, -h * t), (x + q, g / 2, -h * t), (x - q, g / 2, -h * t)])
        f.extend([(k + 4 * a + j, k + 4 * a + 4 + j, k + 4 * a + 4 + (j + 1) % 4, k + 4 * a + (j + 1) % 4) for a in range(3) for j in range(4)] + [(k + 12, k + 13, k + 14, k + 15)])
    x = -L / 2 + .55
    while x < 0: tooth(x, .125, 1.75); x += .235
    while x < L / 2 - .5: tooth(x, .075, 1.75); x += .135
    S.upright(S.solid('teeth', v, f, M['black'], sharp=30)); S.box((L, .36, 1.05), M['black'], .14, (0, 0, .48)); [S.box((.42, .32, 1.95), M['black'], .10, (q * (L / 2 - .21), 0, -.80)) for q in (-1, 1)]
    w = stamp(2.3, .03, M['steel']); w.location = (-L / 2 + 2.4, -.185, .50)

# ---------- shaving brush ----------
def brush(M):
    pr = S.curve([(1.62, -5.6, 0), (1.72, -5.35, 0), (1.70, -5.0, 0), (1.30, -4.3, 0), (1.12, -3.5, 0), (1.42, -2.6, 0), (1.72, -1.8, 0), (1.70, -1.1, 0), (1.42, -.62, 0)], 90)
    S.lathe([(1e-3, -5.72), (1.45, -5.72)] + [(r, z) for r, z, _ in pr], M['gloss'], sharp=50); S.lathe([(1.40, -.66), (1.50, -.62), (1.52, -.5), (1.52, -.02), (1.50, .08), (1.38, .12), (1e-3, .12)], M['ground'], sharp=40); S.lathe([(1.735, -5.42), (1.76, -5.38), (1.76, -5.16), (1.735, -5.12)], M['mirror'], sharp=40)
    rng = np.random.default_rng(4); N = 2600 if QUICK else 9000; r = np.sqrt(rng.random(N)); a = rng.random(N) * 6.2832; T = 9; v, f, g = [], [], []
    for i in range(N):
        q = r[i]; H = 5.1 * math.sqrt(1 - .42 * q ** 2.2) + rng.normal(0, .035); out = (1.28 * q, 2.35 * q ** 1.06, 1.94 * q); d = np.array([math.cos(a[i]), math.sin(a[i])]); side = np.array([-d[1], d[0]]); k = len(v); tw = rng.normal(0, .05); w = .017 * (1.6 if QUICK else 1)
        for j in range(T):
            t = j / (T - 1); R = (1 - t) ** 2 * out[0] + 2 * t * (1 - t) * out[1] + t * t * out[2] + tw * t * t; z = .1 + (H - .1) * t; p = d * R; e = w * (1 - .75 * t ** 3)
            for u, y in ((-1, 0), (1, 0), (0, 1.2)): b = p + side * u * e + d * y * e; v.append((b[0], b[1], z)); g.append(.20 * (1 - S.smooth(t, .12, .36)) + .006 + .92 * S.smooth(t + rng.normal(0, .004), .62, .76))
        f += [(k + 3 * j + m, k + 3 * j + (m + 1) % 3, k + 3 * j + 3 + (m + 1) % 3, k + 3 * j + 3 + m) for j in range(T - 1) for m in range(3)]
    S.solid('hair', v, f, M['hair'], grey=np.array(g, float))

# ---------- the bottle of the skin care (wet: with drops on it, for close-ups) ----------
def bottle(M, wet=False):
    R, H = 2.35, 8.6; n = 26; arc = [(R - .7 + .7 * math.sin(t), H - .7 + .7 * math.cos(t)) for t in np.linspace(0, math.pi / 2, n)][::-1]
    body = [(1e-3, 0), (R - .25, 0)] + [(R - .25 + .25 * math.sin(t), .25 - .25 * math.cos(t)) for t in np.linspace(0, math.pi / 2, 12)] + arc + [(1.12, H + .02), (1.04, H + .12), (1.04, H + .3)]
    S.lathe(body, M['black'], sharp=50); S.lathe([(1.18, H + .16), (1.24, H + .22), (1.24, H + 1.25), (1.18, H + 1.33), (.46, H + 1.36), (.42, H + 1.42), (.42, H + 2.0)], M['ground'], sharp=40)
    S.lathe([(.30, H + 1.4), (.30, H + 2.2)], M['mirror']); S.lathe([(.78, H + 2.02), (.86, H + 2.10), (.86, H + 2.52), (.78, H + 2.62), (1e-3, H + 2.66)], M['ground'], sharp=40)
    p = S.curve([(0, H + 2.33, 0, .30), (1.2, H + 2.33, 0, .27), (2.2, H + 2.22, 0, .22), (2.55, H + 1.98, 0, .19)], 40); rows = []
    for i, (x, z, _, r) in enumerate(p): g = p[min(i + 1, 39)] - p[max(i - 1, 0)]; g = g[:2] / np.linalg.norm(g[:2]); rows.append([(x - g[1] * r * math.cos(q), r * .95 * math.sin(q), z + g[0] * r * math.cos(q)) for q in np.linspace(0, 6.2832, 36, endpoint=False)])
    S.loft(rows, M['ground'], sharp=60)
    def on(o): # laid around the bottle
        bpy.context.view_layer.objects.active = o; [k.select_set(k is o) for k in bpy.context.scene.objects]; bpy.ops.object.convert(target='MESH'); me = o.data; o.rotation_euler = (0, 0, 0)
        for q in me.vertices: x, y, z = q.co.x, -q.co.z, q.co.y; a = x / R; rr = R + .005 - y; q.co = (rr * math.sin(a), -rr * math.cos(a), z)
        return o
    w = on(stamp(2.9, .03, M['steel'])); w.location = (0, 0, 4.7)
    for z, h in ((3.62, .035), (5.78, .035)): S.lathe([(R + .002, z), (R + .012, z + .004), (R + .012, z + h), (R + .002, z + h)], M['steel'], sharp=40)
    if not wet: return
    rng = np.random.default_rng(11); put = []; v, f = [], []
    for i in range(6000):
        a, z = rng.uniform(-1.75, 1.75), rng.uniform(.5, H - .9); r = .055 + .20 * rng.random() ** 4
        if all((q[0] - a) ** 2 * R * R + (q[1] - z) ** 2 > (q[2] + r + .035) ** 2 for q in put): put.append((a, z, r))
        if len(put) > (260 if QUICK else 360): break
    for a, z, r in put:
        k = len(v); nu, nv = 18, 7; st = 1 + .35 * rng.random() * (r > .1)
        for j in range(nv):
            t = j / (nv - 1) * math.pi / 2
            for i in range(nu): p = i / nu * 2 * math.pi; x, y, h = r * math.cos(t) * math.cos(p), r * math.cos(t) * math.sin(p) * st, r * .55 * math.sin(t); b = a + x / R; q = R - .004 + h; v.append((q * math.sin(b), -q * math.cos(b), z + y))
        f += [(k + j * nu + i, k + j * nu + (i + 1) % nu, k + (j + 1) * nu + (i + 1) % nu, k + (j + 1) * nu + i) for j in range(nv - 1) for i in range(nu)] + [tuple(k + i for i in range(nu))[::-1]]
    S.upright(S.solid('drops', v, f, M['glass']))

# ---------- a tin with the C of the logo on its lid ----------
def tin(M):
    S.lathe([(1e-3, -1.55), (3.30, -1.55), (3.45, -1.40), (3.45, .10)], M['black'], sharp=50)
    n = 120; rows = [[((r + (.05 if i % 2 and 0 < j < 5 else 0)) * math.cos(i * math.pi / n), (r + (.05 if i % 2 and 0 < j < 5 else 0)) * math.sin(i * math.pi / n), z) for i in range(2 * n)] for j, (r, z) in enumerate([(3.42, .02), (3.56, .06), (3.58, .14), (3.58, 1.02), (3.56, 1.10), (3.46, 1.22)])]
    S.loft(rows, M['steel'], sharp=30); S.lathe([(3.46, 1.20), (3.40, 1.30), (3.28, 1.32), (3.20, 1.26), (3.12, 1.24), (1e-3, 1.24)], M['ground'], sharp=40)
    cs = logo(30); left = min(x for c in cs for x, _ in c); C = [c for c in cs if max(x for x, _ in c) < left + 5.2]; mid = left + max(x - left for c in C for x, _ in c) / 2; put = lambda c: [((x - mid) * .70, y * .70) for x, y in c]
    for c in sorted(C, key=area)[-2:]: o = S.slab(put(c), .12, .03, M['gloss'], [put(q) for q in C if area(q) < 1 and min(y for _, y in c) < sum(y for _, y in q) / len(q) < max(y for _, y in c)]); o.rotation_euler = (0, 0, 0); o.location = (0, 0, 1.27)

# ---------- what one learns to use: the tools in their leather roll ----------
def mat(M):
    lay = lambda build, x, y, z, turn: S.group(lambda: S.group(build, (0, 0, 0), (-90, 0, 0)), (x, y, z), (0, 0, turn))
    def sheet(): # the leather, a little uneven
        n = 90; g = np.linspace(-1, 1, n); X, Y = np.meshgrid(g * 21, g * 17, indexing='ij'); Z = .10 * np.sin(X * .31 + 1) * np.cos(Y * .27) - .05; S.solid('mat', np.c_[X.ravel(), Y.ravel(), Z.ravel()], [(i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1) for i in range(n - 1) for j in range(n - 1)], M['leather'])
    sheet(); T = [(-8.6, .30, 1.7), (-3.2, .75, 2.3), (4.1, 3.55, 2.2), (9.4, 1.15, 1.2)] # where each tool lies, how thick it is, half its width under the strap
    lay(lambda: comb_up(M), -8.6, .6, .24, 0); lay(lambda: shears(M, 5.5), -3.2, 2.4, .62, 0); lay(lambda: clippers(M), 4.1, .4, 1.86, 0); lay(lambda: razor_shut(M), 9.4, -.2, .60, 0)
    # the strap that holds them: it runs over every tool and is sewn down between them
    x = np.linspace(-12.6, 12.4, 520); h = np.full(520, .10)
    for c, t, w in T: d = np.clip((np.abs(x - c) - w * .78) / (w * .55), 0, 1); h = np.maximum(h, .10 + (t + .02) * (1 - d * d * (3 - 2 * d)))
    v, f = [], []; ys = [(-3.05, 0), (-3.0, .12), (-2.9, .16), (-1.1, .16), (-1.0, .12), (-.95, 0)]
    for a, b in zip(x, h): v += [(a, y - 1.2, b + z) for y, z in ys]
    S.upright(S.solid('strap', v, [(i * 6 + j, (i + 1) * 6 + j, (i + 1) * 6 + j + 1, i * 6 + j + 1) for i in range(519) for j in range(5)], M['strap'], sharp=50))
    def stitch(pts, every=.44, long=.27): # thread: little pills along a line
        d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
        for q in np.arange(.1, d[-1] - long, every):
            a, b = [np.array([np.interp(t, d, pts[:, k]) for k in range(3)]) for t in (q, q + long)]; rows = []; u = (b - a) / np.linalg.norm(b - a); side = np.cross(u, [0, 0, 1.]); side /= np.linalg.norm(side) + 1e-9; up = np.cross(side, u)
            for t, r in ((0, .012), (.12, .045), (.5, .055), (.88, .045), (1, .012)): c = a + (b - a) * t; rows.append([c + side * r * math.cos(w) + up * r * math.sin(w) for w in np.linspace(0, 6.2832, 8, endpoint=False)])
            S.loft(rows, M['thread'], sharp=80, name='thread')
    for y in (-4.0, -2.4): stitch(np.c_[x, np.full(520, y), h + .165])
    for a in (-11.7, -5.95, .35, 7.45, 11.6): stitch(np.c_[np.full(40, a), np.linspace(-3.9, -2.5, 40), np.full(40, .275)])
    for y in (-12.0, 12.6): stitch(np.c_[np.linspace(-20, 20, 60), np.full(60, y), np.full(60, .06)], .5, .32)
def comb_up(M): S.group(lambda: comb(M), (0, 0, 0), (0, 90, 0))
def razor_shut(M): S.group(lambda: razor(M, 9), (0, 0, -7), (0, -90, 0))

# ---------- the pictures ----------
def wall(y): # takes only the shadow
    bpy.ops.mesh.primitive_plane_add(size=120); o = bpy.context.active_object; o.rotation_euler = (math.radians(90), 0, 0); o.location = (0, y, 0); o.is_shadow_catcher = True; return o
def light(k=1.): # a tall window at the left, an edge from the right, a long strip above and behind
    S.softbox((-13, -15, 9), (0, 0, 0), 11, 20, 6 * k, .7); S.softbox((17, -4, 1), (0, 0, 0), 3.2, 26, 11 * k, .6); S.softbox((-6, 5, 17), (0, 0, 2), 22, 4, 9 * k, .6)
    S.softbox((26, -46, 16), (0, 0, 0), 24, 30, 1.9 * k, 1.); S.softbox((-30, -46, -8), (0, 0, 0), 20, 40, 1.1 * k, 1.) # two large pale screens beside the camera: what flat steel mirrors
    bpy.context.scene.world.node_tree.nodes['Background'].inputs[0].default_value = (.018, .018, .018, 1)

# name: (width, height, camera distance, what is seen)
def blades(): S.softbox((11, -50, -7), (0, 0, 3), 34, 40, 2.4, 1.); S.softbox((36, -28, 4), (0, 0, 2), 24, 46, 3.2, 1.) # what the two blades of the shears mirror
def tips(): S.softbox((-10, -26, 24), (0, 0, 6), 16, 12, 7, 1.) # soft light into the hair from above
def one(build, at, rot, k=1., more=None):
    def f(M):
        S.group(lambda: build(M), at, rot, k); wall(4.2); light()
        if more: more()
    return f
ALL = {
    'shears': (900, 1200, one(shears, (.55, 0, 1.75), (5, 20, 9), .93, blades)),
    'clippers': (900, 1200, one(clippers, (.2, 0, 1.9), (0, -20, 13), 1.14)),
    'razor': (900, 1200, one(lambda M: razor(M, 68), (-.45, 0, -3.5), (4, -58, 8), 1.03)),
    'brush': (900, 1200, one(brush, (.4, 0, 2.3), (-16, 22, 0), 1.40, tips)),
    'trimmer': (900, 1200, one(lambda M: clippers(M, True), (.1, 0, 1.8), (0, 17, -14), 1.20)),
    'tin': (900, 1200, one(tin, (0, 0, 2.6), (52, 0, -20), 1.42)),
    'bottle': (900, 1200, one(lambda M: bottle(M), (1.9, 0, -4.4), (5, -15, 8), 1.16)),
}
def table(M): # the roll lies open, seen from above, light grazing over it
    S.group(lambda: mat(M), (0, 0, 0), (0, 0, -11)); S.softbox((-26, 20, 18), (0, 0, 0), 26, 16, 11, .7); S.softbox((4, 26, 40), (0, 0, 0), 40, 18, 4.6, 1.); S.softbox((34, 6, 14), (0, 0, 0), 8, 34, 9, .7); S.softbox((0, -30, 40), (0, 0, 0), 40, 20, .8, 1.)
    bpy.context.scene.world.node_tree.nodes['Background'].inputs[0].default_value = (.012, .012, .012, 1)
ALL['course'] = (1290, 1140, table)
names = [a for a in sys.argv[2:] if a in ALL] or [a for a in ALL]
for n in names:
    w, h, build = ALL[n]; q = .36 if QUICK else 1; S.start(int(w * q), int(h * q), 40 if QUICK else 96); build(mats())
    if n == 'course': S.camera((0, -28, 52), (0, .2, 0), 88)
    else: S.camera((0, -62, 0), (0, 0, 0), 100)
    S.shoot(os.path.join(OUT, f't-{n}.png'))
