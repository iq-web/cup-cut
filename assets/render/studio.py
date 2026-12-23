# The photo studio for the site's pictures: materials, lamps, camera, shapes and the renderer (Blender's Cycles, `pip install bpy`).
import bpy, math, os
import numpy as np
from mathutils import Vector

def start(w, h, samples=48, exposure=0.0):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles
    c.device = 'CPU'; c.samples = samples; c.use_denoising = True; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.max_bounces = 8; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 6
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100
    s.render.film_transparent = True; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.color_depth = '8'
    s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'; s.view_settings.exposure = exposure; s.render.filter_size = 1.1
    w_ = bpy.data.worlds.new('w'); s.world = w_; w_.use_nodes = True; w_.node_tree.nodes['Background'].inputs[0].default_value = (.02, .02, .02, 1); w_.node_tree.nodes['Background'].inputs[1].default_value = 1
    return s

# ---------- materials, all grey ----------
def paint(name, base, rough, metal=0., coat=0., bump=None, sheen=0., aniso=0., brushed=None, spec=.5):
    """base 0..1 (linear). bump: (size, strength) of a fine grain. brushed: (along x, y, z; strength): fine parallel lines, for ground steel."""
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; g = b.inputs
    g['Base Color'].default_value = (base, base, base, 1); g['Roughness'].default_value = rough; g['Metallic'].default_value = metal; g['Coat Weight'].default_value = coat; g['Coat Roughness'].default_value = .06; g['Sheen Weight'].default_value = sheen; g['Anisotropic'].default_value = aniso; g['Specular IOR Level'].default_value = spec
    if bump or brushed:
        n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Detail'].default_value = 4; k = t.nodes.new('ShaderNodeBump'); k.inputs['Distance'].default_value = .02
        if brushed:
            co, mp = t.nodes.new('ShaderNodeTexCoord'), t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = brushed[0]; n.inputs['Scale'].default_value = 1; k.inputs['Strength'].default_value = brushed[1]
            t.links.new(co.outputs['Object'], mp.inputs['Vector']); t.links.new(mp.outputs[0], n.inputs['Vector'])
        else: n.inputs['Scale'].default_value = bump[0]; k.inputs['Strength'].default_value = bump[1]
        t.links.new(n.outputs[0], k.inputs['Height']); t.links.new(k.outputs[0], g['Normal'])
    return m
def glass(name, ior=1.33):
    m = paint(name, 1, .0); g = m.node_tree.nodes['Principled BSDF'].inputs; g['Transmission Weight'].default_value = 1; g['IOR'].default_value = ior; return m
def painted(name, rough, **k):
    """Takes its grey from the attribute "c" of the points."""
    m = paint(name, .5, rough, **k); t = m.node_tree; a = t.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'c'; t.links.new(a.outputs['Color'], t.nodes['Principled BSDF'].inputs['Base Color']); return m

# ---------- lamps and camera ----------
def look(o, to): o.rotation_euler = (Vector(to) - o.location).to_track_quat('-Z', 'Y').to_euler()
def lamp(at, to, size, power, shape='RECTANGLE', size2=None):
    d = bpy.data.lights.new('l', 'AREA'); d.shape = shape; d.size = size; d.size_y = size2 or size; d.energy = power; o = bpy.data.objects.new('l', d); bpy.context.collection.objects.link(o); o.location = at; look(o, to); return o
def softbox(at, to, w, h, power, soft=.5):
    """A lit panel that fades towards its edges: polished steel mirrors it as a gradient, not as a white patch."""
    bpy.ops.mesh.primitive_plane_add(size=1); o = bpy.context.active_object; o.scale = (w, h, 1); o.location = at; o.rotation_euler = (Vector(to) - o.location).to_track_quat('Z', 'Y').to_euler(); o.visible_camera = False
    m = bpy.data.materials.new('box'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N, L = t.nodes.new, t.links.new
    co, sp, out, em, mul = N('ShaderNodeTexCoord'), N('ShaderNodeSeparateXYZ'), N('ShaderNodeOutputMaterial'), N('ShaderNodeEmission'), N('ShaderNodeMath'); mul.operation = 'MULTIPLY'; L(co.outputs['Generated'], sp.inputs[0]); k = []
    for a in ('X', 'Y'):
        r = N('ShaderNodeValToRGB'); e = r.color_ramp; e.interpolation = 'EASE'; e.elements[0].position = 0; e.elements[0].color = (0, 0, 0, 1); e.elements[1].position = soft / 2; e.elements[1].color = (1, 1, 1, 1); q = e.elements.new(1 - soft / 2); q.color = (1, 1, 1, 1); q = e.elements.new(1); q.color = (0, 0, 0, 1); L(sp.outputs[a], r.inputs[0]); k.append(r)
    L(k[0].outputs[0], mul.inputs[0]); L(k[1].outputs[0], mul.inputs[1]); s = N('ShaderNodeMath'); s.operation = 'MULTIPLY'; s.inputs[1].default_value = power; L(mul.outputs[0], s.inputs[0]); L(s.outputs[0], em.inputs['Strength'])
    geo, mix, dark = N('ShaderNodeNewGeometry'), N('ShaderNodeMixShader'), N('ShaderNodeEmission'); dark.inputs['Strength'].default_value = 0; L(geo.outputs['Backfacing'], mix.inputs[0]); L(em.outputs[0], mix.inputs[1]); L(dark.outputs[0], mix.inputs[2]); L(mix.outputs[0], out.inputs[0])
    o.data.materials.append(m); return o
def camera(at, to, lens=70):
    c = bpy.data.cameras.new('c'); c.lens = lens; o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); o.location = at; look(o, to); bpy.context.scene.camera = o; return o
def shoot(path):
    bpy.context.scene.render.filepath = path; bpy.ops.render.render(write_still=True)

# ---------- shapes ----------
def solid(name, v, f, mat, smooth=True, sharp=None, normals=None, grey=None):
    m = bpy.data.meshes.new(name); m.from_pydata(np.asarray(v, float).tolist(), [], [list(map(int, q)) for q in f]); m.update()
    if smooth: m.polygons.foreach_set('use_smooth', [True] * len(m.polygons))
    if sharp: m.set_sharp_from_angle(angle=math.radians(sharp))
    if normals is not None: m.normals_split_custom_set_from_vertices(np.asarray(normals, float).tolist())
    if grey is not None: a = m.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[grey, grey, grey, np.ones(len(grey))].ravel())
    o = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(o); m.materials.append(mat); return o
def loft(rings, mat, caps=True, sharp=40, name='loft', smooth=True):
    """Skins closed rings, all with the same number of points: array of rings x points x 3."""
    P = np.asarray(rings, float); k, n, _ = P.shape; f = [(a * n + i, a * n + (i + 1) % n, (a + 1) * n + (i + 1) % n, (a + 1) * n + i) for a in range(k - 1) for i in range(n)]
    if caps: f += [tuple(range(n))[::-1], tuple(range((k - 1) * n, k * n))]
    return upright(solid(name, P.reshape(-1, 3), f, mat, smooth, sharp))
def upright(o): # every face looks outwards
    import bmesh
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free(); return o
def lathe(profile, mat, n=192, sharp=40):
    a = np.linspace(0, 2 * math.pi, n, endpoint=False); return loft([[(r * math.cos(q), r * math.sin(q), z) for q in a] for r, z in profile], mat, True, sharp, 'lathe')
def slab(poly, depth, bevel, mat, holes=()):
    """An outline in x, z, `depth` thick along y, with round edges."""
    c = bpy.data.curves.new('s', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = max(depth / 2 - bevel, 0); c.bevel_depth = bevel; c.bevel_resolution = 5; c.offset = -bevel
    for one in (poly, *holes):
        s = c.splines.new('POLY'); s.points.add(len(one) - 1); s.use_cyclic_u = True
        for p, (x, y) in zip(s.points, one): p.co = (x, y, 0, 1)
    o = bpy.data.objects.new('s', c); bpy.context.collection.objects.link(o); c.materials.append(mat); o.rotation_euler = (math.radians(90), 0, 0); return o
def box(size, mat, bevel=.03, at=(0, 0, 0), rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.active_object; o.scale = size; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    b = o.modifiers.new('b', 'BEVEL'); b.width = min(bevel, min(size) / 2 - 1e-3); b.segments = 4; b.limit_method = 'NONE'; o.data.materials.append(mat); o.location = at; o.rotation_euler = [math.radians(a) for a in rot]
    o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); w = o.modifiers.new('w', 'WEIGHTED_NORMAL'); w.keep_sharp = False; return o
def blob(field, lo, hi, step, mat, name='blob'):
    """The skin of a field f(X, Y, Z) < 0, with normals read from the field itself, so that polish stays smooth."""
    from skimage import measure
    G = np.meshgrid(*[np.arange(a, b + step, step, dtype=np.float32) for a, b in zip(lo, hi)], indexing='ij'); d = field(*G); v, t, n, _ = measure.marching_cubes(d, 0, spacing=(step,) * 3, gradient_direction='ascent'); return solid(name, v + np.array(lo), t[:, ::-1] if inward(v, t, n) else t, mat, normals=n)
def inward(v, t, n): a = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); return (a * n[t[:, 0]]).sum() < 0
def join(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h) # two fields melted together
def smooth(x, a, b): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def curve(points, n): # a smooth line through the points, any number of columns
    from scipy.interpolate import PchipInterpolator
    p = np.array(points, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p[:, :2], axis=0), axis=1))]; return PchipInterpolator(d / d[-1], p)(np.linspace(0, 1, n))
def group(build, at=(0, 0, 0), rot=(0, 0, 0), k=1.): # puts what `build` makes in its own place, turned and sized as one thing
    c = bpy.context.collection; had = set(c.objects); build(); g = bpy.data.objects.new('g', None); new = [o for o in c.objects if o not in had]; c.objects.link(g)
    for o in new:
        if o.parent is None: o.parent = g
    g.location = at; g.rotation_mode = 'YXZ'; g.rotation_euler = [math.radians(a) for a in rot]; g.scale = (k, k, k); return g
