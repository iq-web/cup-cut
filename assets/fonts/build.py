# Makes the web fonts of the site from El Messiri (OFL, see OFL.txt): python3 build.py <output folder>
# The original has no letters for Kurdish: ڕ ڵ ۆ ێ ە. They are added here from its own shapes and one small "v",
# so the three languages look the same. Needs fontTools and brotli.
import sys, copy
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib.tables import otTables as ot
from fontTools import subset

OUT = sys.argv[1]
KEEP = ''.join(map(chr, range(0x20, 0x7F))) + ' «»·–—‘’“”…×،؛؟ءآأؤإئابةتثجحخدذرزسشصضطظعغـفقكلمنهوىيًٌٍَُِّْٰپچژڤکگھیەۆێڕڵ٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹٪' + 'أإآ' + '\u200c\u200d\u200e\u200f\u2066\u2067\u2068\u2069'

def build(weight):
    f = instancer.instantiateVariableFont(TTFont('ElMessiri.ttf'), {'wght': weight})
    gs, glyf, hmtx, cmap = f.getGlyphSet(), f['glyf'], f['hmtx'], f.getBestCmap()
    order = f.getGlyphOrder()
    gsub, gdef = f['GSUB'].table, f['GDEF'].table.GlyphClassDef.classDefs
    look = lambda i: [getattr(s, 'ExtSubTable', s) for s in gsub.LookupList.Lookup[i].SubTable][0]
    feat = {r.FeatureTag: r.Feature.LookupListIndex[0] for r in gsub.FeatureList.FeatureRecord}
    init, medi, fina, rlig = (look(feat[t]) for t in ('init', 'medi', 'fina', 'rlig'))
    def box(n):
        b = BoundsPen(gs); gs[n].draw(b); return b.bounds
    t = (weight - 400) / 300  # 0 regular .. 1 bold
    W, H, s, k = 104 + 18 * t, 122 + 14 * t, 60 + 20 * t, 24 + 6 * t

    def add(name, base, mark=None, cls=1):
        """A copy of `base`; mark = (centre x, lowest y) of a small v."""
        rec, pen = DecomposingRecordingPen(gs), TTGlyphPen(None)
        gs[base].draw(rec); rec.replay(pen)
        if mark:
            x, y = mark
            inner = H - (W - s) * H / (W - k) # its two arms are equally thick
            pts = [(-W, H), (-W + s, H), (0, inner), (W - s, H), (W, H), (k, 0), (-k, 0)]
            p = TransformPen(pen, (1, 0, 0, 1, x, y))
            p.moveTo(pts[0]); [p.lineTo(q) for q in pts[1:]]; p.closePath()
        order.append(name); glyf[name] = pen.glyph(); glyf[name].recalcBounds(glyf)
        hmtx[name] = (hmtx[base][0], glyf[name].xMin); gdef[name] = cls
        return name

    above = lambda base, like, gap=62: ((box(like)[0] + box(like)[2]) / 2 if like else 0, box(base)[3] + gap)
    def over(base, hamza):
        """Centre of the hamza the font puts on this letter: that is where a mark belongs."""
        g = glyf[hamza]
        if g.isComposite():
            c = [q for q in g.components if q.glyphName != g.components[0].glyphName][-1]
            b = box(c.glyphName); return (b[0] + b[2]) / 2 + c.x
        b = box(base); return (b[0] + b[2]) / 2
    n = {}
    # ە is the letter heh that never joins to the left
    n['ae'] = add('ae-ku', 'uni0647'); fina.mapping['ae-ku'] = add('ae-ku.fina', 'uniFEEA')
    # ۆ
    for name, base, hz in (('oe-ku', 'uni0648', 'uni0624'), ('oe-ku.fina', 'uniFEEE', 'uniFE86')): add(name, base, (over(base, hz), box(base)[3] + 62))
    fina.mapping['oe-ku'] = 'oe-ku.fina'
    # ڕ
    for name, base in (('rr-ku', 'uni0631'), ('rr-ku.fina', 'uniFEAE')): b = box(base); add(name, base, (b[0] + (b[2] - b[0]) * .52, b[1] - 58 - H))
    fina.mapping['rr-ku'] = 'rr-ku.fina'
    # ێ
    for name, base, hz in (('ee-ku', 'uni06CC', 'uni0626'), ('ee-ku.init', 'uniFBFE', 'uniFE8B'), ('ee-ku.medi', 'uniFBFF', 'uniFE8C'), ('ee-ku.fina', 'uniFBFD', 'uniFE8A')): add(name, base, (over(base, hz), box(base)[3] + 62))
    init.mapping['ee-ku'], medi.mapping['ee-ku'], fina.mapping['ee-ku'] = 'ee-ku.init', 'ee-ku.medi', 'ee-ku.fina'
    # ڵ: the v stands over the stem, a little to the left; and ڵا
    alef = box('uni0627')
    def stem(base):
        """x of the middle of the tall stem of lam: where the outline is highest."""
        rec = DecomposingRecordingPen(gs); gs[base].draw(rec); top = box(base)[3]
        xs = [p[0] for op, a in rec.value for p in a if p and p[1] > top - 40]
        return (min(xs) + max(xs)) / 2
    for name, base in (('ll-ku', 'uni0644'), ('ll-ku.init', 'uniFEDF'), ('ll-ku.medi', 'uniFEE0'), ('ll-ku.fina', 'uniFEDE')): add(name, base, (stem(base) - 26, box(base)[3] + 58))
    init.mapping['ll-ku'], medi.mapping['ll-ku'], fina.mapping['ll-ku'] = 'll-ku.init', 'll-ku.medi', 'll-ku.fina'
    for name, base, first in (('lla-ku', 'uniFEFB', 'll-ku.init'), ('lla-ku.fina', 'uniFEFC', 'll-ku.medi')):
        b = box(base); add(name, base, (stem(base) - 20, b[3] + 58))
        lig = ot.Ligature(); lig.Component, lig.CompCount, lig.LigGlyph = ['uniFE8E'], 2, name
        rlig.ligatures[first] = [lig]
    f.setGlyphOrder(order); f['maxp'].numGlyphs = len(order)
    for t_ in f['cmap'].tables:
        if t_.isUnicode(): t_.cmap.update({0x6D5: 'ae-ku', 0x6C6: 'oe-ku', 0x695: 'rr-ku', 0x6CE: 'ee-ku', 0x6B5: 'll-ku'})
    for rec in f['name'].names:
        if rec.nameID in (1, 4, 16): rec.string = 'Messiri Kurdish'
        if rec.nameID == 6: rec.string = 'MessiriKurdish-%d' % weight
    f['OS/2'].usWeightClass = weight
    tmp = '%s/_%d.ttf' % (OUT, weight); f.save(tmp)
    o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['init', 'medi', 'fina', 'rlig', 'ccmp', 'locl', 'mark', 'mkmk', 'kern', 'calt', 'liga']; o.hinting = False; o.name_IDs = [1, 2, 4, 6, 0, 13, 14]; o.notdef_outline = True
    g = subset.load_font(tmp, o); u = subset.Subsetter(o); u.populate(text=KEEP); u.subset(g)
    subset.save_font(g, '%s/messiri-%d.woff2' % (OUT, weight), o)
    import os; os.remove(tmp)

for w in (400, 600, 700): build(w)
