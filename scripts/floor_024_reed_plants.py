"""Reed, grass and straw of the reed shore: real plants are built, rendered once into one atlas, and cut into cards."""
import math

import bpy
import numpy as np

tau = math.tau
SIZE = 2048
# Pixels in the atlas from the top left, and metres. `stand` cards hold whole plants, the rest are single pieces.
STANDS = [((k * 392, 0, 392, 1408), (.81, 2.91)) for k in range(5)]
STEMS = [(1964 + 28 * k, 0, 24, 1408) for k in range(3)]
HEADS = [((k * 256, 1408, 256, 512), (.24, .48)) for k in range(4)]
LEAVES = [(1028 + 40 * k, 1412, 32, 632) for k in range(8)]
TUFTS = [((1348, 1408 + 320 * k, 320, 320), (.62, .62)) for k in range(2)]
MATS = [((1668, 1408 + 320 * k, 380, 320), (1.35, 1.14)) for k in range(2)]


def srgb(*rgb):
    c = np.array(rgb, float) / 255
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


GREENS = [srgb(94, 122, 42), srgb(118, 138, 50), srgb(144, 150, 62), srgb(80, 106, 44), srgb(163, 156, 70)]
STRAW = [srgb(196, 164, 94), srgb(176, 138, 78), srgb(206, 178, 112), srgb(150, 112, 64)]
PLUME = [srgb(142, 118, 94), srgb(168, 144, 116), srgb(112, 90, 72), srgb(192, 168, 136)]


class Strips:
    """Thin ribbons with one colour per vertex."""

    def __init__(self, seed):
        self.rng = np.random.default_rng(seed)
        self.v, self.f, self.c = [], [], []

    def ribbon(self, path, widths, side, colors, fold=0.0):
        """Ribbon along `path`, its width along `side`. `fold` lifts both edges, as a leaf is folded along its rib."""
        path, side = np.asarray(path, float), np.asarray(side, float)
        if side.ndim == 1:
            side = np.tile(side, (len(path), 1))
        along = np.gradient(path, axis=0)
        up = np.cross(side, along)
        up /= np.linalg.norm(up, axis=1)[:, None] + 1e-9
        start, w = len(self.v), np.asarray(widths, float)[:, None]
        for p, s, u, c in zip(path, side * w, up * w * fold, colors):
            self.v += [p - s + u, p, p + s + u]
            self.c += [c * .93, c * 1.12, c * .93]
        for i in range(len(path) - 1):
            k = start + 3 * i
            self.f += [(k, k + 1, k + 4, k + 3), (k + 1, k + 2, k + 5, k + 4)]

    def mesh(self, name, material):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([tuple(p) for p in self.v], [], self.f)
        layer = mesh.color_attributes.new("tone", "FLOAT_COLOR", "POINT")
        c = np.ones((len(self.v), 4), np.float32)
        c[:, :3] = np.clip(self.c, 0, 1)
        layer.data.foreach_set("color", c.ravel())
        mesh.materials.append(material)
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        return obj


def unit(v):
    return np.asarray(v, float) / np.linalg.norm(v)


def leaf(s, root, heading, length, width, rise, droop, tone, dry=0.0, limit=None):
    """Grass leaf that leaves the stem at `rise` radians over the horizon and bends down by `droop`."""
    t = np.linspace(0, 1, 13)
    angle = rise - droop * t ** 1.7
    step = length / 12
    out, up = np.cumsum(np.cos(angle)) * step, np.cumsum(np.sin(angle)) * step
    d = np.array([math.cos(heading), math.sin(heading), 0])
    path = np.asarray(root) + np.outer(out, d) + np.outer(up, [0, 0, 1])
    if limit and np.abs(path[:, 0]).max() > limit:
        return False
    twist = s.rng.normal(0, .5) * t
    flat, lift = np.array([-d[1], d[0], 0]), np.array([0, 0, 1.])
    side = np.cos(twist)[:, None] * flat + np.sin(twist)[:, None] * lift
    w = width * np.minimum(1, .45 + 4 * t) * (1 - t ** 2.6) + .0006
    straw = STRAW[s.rng.integers(len(STRAW))]
    brown = np.clip(dry + (t - .62) * s.rng.uniform(0, 2.2), 0, 1)[:, None]
    s.ribbon(path, w, side, tone * (1 - brown) + straw * brown, .35)
    return True


def stem(s, base, height, lean, radius, tone):
    """Two crossed ribbons are enough for a stem a few pixels wide. Returns its points."""
    t = np.linspace(0, 1, 15)
    path = np.asarray(base) + np.outer(t * height, [0, 0, 1]) + np.outer(t ** 1.8, [*lean, 0])
    joints = 1 - .42 * (np.abs((t * 14) % 1) < .01) * (np.arange(15) % 2)
    green = np.clip((t - .25) * 1.5, 0, .8)[:, None]
    colors = (tone * (1 - green) + GREENS[s.rng.integers(3)] * green) * joints[:, None]
    for side in ([1, 0, 0], [0, 1, 0]):
        s.ribbon(path, radius * (1 - .55 * t), side, colors)
    return path


def plume(s, base, direction, size, heading):
    """The feathery head: a bowed axis with many branches that all hang to one side."""
    n = 26
    t = np.linspace(0, 1, n)
    d = np.array([math.cos(heading), math.sin(heading), 0])
    bow = np.outer(.36 * size * t ** 2, d) + np.outer(size * (t - .34 * t ** 2.4), unit(direction))
    axis = np.asarray(base) + bow
    tone = PLUME[s.rng.integers(len(PLUME))]
    s.ribbon(axis, .0016 * (1.2 - t), [1, 0, 0], [tone * .8] * n)
    for i in range(1, n):
        for _ in range(9):
            a = s.rng.uniform(0, tau)
            reach = size * (.10 + .30 * math.sin(math.pi * min(1, t[i] * .86 + .12)) ** 1.2) * s.rng.uniform(.6, 1.15)
            spread = np.array([math.cos(a), math.sin(a), 0]) * .55 + d * .5
            k = np.linspace(0, 1, 6)
            path = axis[i] + np.outer(k * reach, spread) * .50 + np.outer(k * reach * .62 - .95 * reach * k ** 2, [0, 0, 1])
            shade = PLUME[s.rng.integers(len(PLUME))] * s.rng.uniform(.75, 1.2)
            s.ribbon(path, np.full(6, .0007), [0, 1, 0], [shade] * 6)
            # Spikelets: short bright slivers that make the outline feathery.
            for q in path[1:]:
                for _ in range(3):
                    v = unit(s.rng.normal(0, 1, 3) * [.7, .7, .45] + d * .55 + [0, 0, -.45])
                    length = s.rng.uniform(.006, .012)
                    s.ribbon([q, q + v * length * .5, q + v * length], [.0006, .0010, .0003],
                             unit(np.cross(v, [.3, 1, .2])), [shade * s.rng.uniform(.85, 1.5)] * 3)


def reed(s, base, height, limit, headed=True):
    # The outer stems of a stand lean out of it.
    lean = s.rng.normal(0, .05, 2) + [.75 * base[0], 0]
    dead = s.rng.random() < .30
    path = stem(s, base, height, lean, s.rng.uniform(.0042, .0062), STRAW[s.rng.integers(len(STRAW))])
    tone = GREENS[s.rng.integers(len(GREENS))] * s.rng.uniform(.85, 1.15)
    side = s.rng.uniform(0, tau)
    count = int(s.rng.integers(8, 12))
    for i in range(count):
        t = .16 + .80 * (i + s.rng.uniform(0, .7)) / count
        j = t * 14
        root = path[int(j)] + (path[min(14, int(j) + 1)] - path[int(j)]) * (j % 1)
        dry = 1.0 if dead or s.rng.random() < .75 * max(0, .5 - t) * 2 else s.rng.uniform(0, .18)
        for attempt in range(8):
            heading = side + i * math.pi + s.rng.normal(0, .55 + .25 * attempt)
            if leaf(s, root, heading, s.rng.uniform(.34, .62) * (1 - .25 * abs(t - .6)), s.rng.uniform(.0085, .0145),
                    s.rng.uniform(.85, 1.25), s.rng.uniform(1.0, 2.6), tone * s.rng.uniform(.85, 1.2), dry, limit):
                break
    if headed:
        # Heads near the right edge hang back into the card.
        plume(s, path[-1], path[-1] - path[-3], s.rng.uniform(.25, .33), s.rng.normal(0, .6) + (math.pi if path[-1][0] > .17 else 0))
    return path


def tuft(s, count, size):
    for _ in range(count):
        r, a = .07 * math.sqrt(s.rng.random()), s.rng.uniform(0, tau)
        dry = 1.0 if s.rng.random() < .2 else s.rng.uniform(0, .25)
        leaf(s, [r * math.cos(a), r * math.sin(a), 0], s.rng.uniform(0, tau), size * s.rng.uniform(.45, 1), s.rng.uniform(.0022, .0042),
             s.rng.uniform(1.0, 1.5), s.rng.uniform(.5, 1.9), GREENS[s.rng.integers(len(GREENS))] * s.rng.uniform(.8, 1.2), dry, .3)


def litter(s, count, width, depth):
    """Broken stems and dry leaves on the ground, denser in the middle."""
    for i in range(count):
        x, y = s.rng.normal(0, .20) * width, s.rng.normal(0, .19) * depth
        a, length = s.rng.normal(.25, .75), s.rng.uniform(.08, .5) * (1 if i % 3 else .5)
        bend = s.rng.normal(0, .16)
        t = np.linspace(-.5, .5, 7)
        path = np.stack([x + length * t * math.cos(a) - bend * length * t * t * math.sin(a),
                         y + length * t * math.sin(a) + bend * length * t * t * math.cos(a), np.full(7, .002 + .05 * i / count)], 1)
        if np.abs(path[:, 0]).max() > width * .49 or np.abs(path[:, 1]).max() > depth * .49:
            continue
        tone = STRAW[s.rng.integers(len(STRAW))] * s.rng.uniform(.55, 1.15)
        wide = s.rng.uniform(.0018, .0032) if i % 3 else s.rng.uniform(.004, .009)
        s.ribbon(path, wide * np.sqrt(1.02 - (2 * t) ** 4), [-math.sin(a), math.cos(a), 0], [tone] * 7)


def material():
    """Thin leaves: half of the light comes through."""
    mat = bpy.data.materials.new("Plant")
    mat.use_nodes = True
    tree = mat.node_tree
    tree.nodes.clear()
    tone, out = tree.nodes.new("ShaderNodeVertexColor"), tree.nodes.new("ShaderNodeOutputMaterial")
    tone.layer_name = "tone"
    front, back, mix = (tree.nodes.new("ShaderNodeBsdf" + k) for k in ("Diffuse", "Translucent", "Diffuse"))
    tree.nodes.remove(mix)
    mix = tree.nodes.new("ShaderNodeMixShader")
    mix.inputs[0].default_value = .42
    for n in (front, back):
        tree.links.new(tone.outputs[0], n.inputs[0])
    tree.links.new(front.outputs[0], mix.inputs[1])
    tree.links.new(back.outputs[0], mix.inputs[2])
    tree.links.new(mix.outputs[0], out.inputs[0])
    return mat


def picture(obj, px, metres, folder, above=False):
    """Orthographic picture of one object with a clear background, lit by the sky alone. Rows from the top."""
    scene = bpy.context.scene
    for o in scene.collection.objects:
        o.hide_render = o is not obj
    cam = bpy.data.objects.get("card") or bpy.data.objects.new("card", bpy.data.cameras.new("card"))
    if cam.name not in scene.collection.objects:
        scene.collection.objects.link(cam)
    cam.hide_render = False
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = max(metres)
    cam.location, cam.rotation_euler = ((0, 0, 5), (0, 0, 0)) if above else ((0, -5, metres[1] / 2), (math.pi / 2, 0, 0))
    scene.camera = cam
    scene.render.resolution_x, scene.render.resolution_y = px
    path = str(folder / "card.png")
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    image = bpy.data.images.load(path, check_existing=False)
    out = np.empty(px[0] * px[1] * 4, np.float32)
    image.pixels.foreach_get(out)
    bpy.data.images.remove(image)
    return out.reshape(px[1], px[0], 4)[::-1]


def setup():
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 48
    scene.cycles.use_denoising = False
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "Standard"
    world = bpy.data.worlds.new("Sky")
    scene.world = world
    world.use_nodes = True
    t = world.node_tree
    # Brighter from above than from below, so the foot of a stand sinks into shade.
    place, split, ramp = (t.nodes.new(n) for n in ("ShaderNodeTexCoord", "ShaderNodeSeparateXYZ", "ShaderNodeMapRange"))
    ramp.inputs["From Min"].default_value, ramp.inputs["From Max"].default_value = -.5, .9
    ramp.inputs["To Min"].default_value, ramp.inputs["To Max"].default_value = .35, 1.75
    t.links.new(place.outputs["Generated"], split.inputs[0])
    t.links.new(split.outputs["Z"], ramp.inputs["Value"])
    t.nodes["Background"].inputs["Color"].default_value = (1, 1, 1, 1)
    t.links.new(ramp.outputs[0], t.nodes["Background"].inputs["Strength"])


def bleed(tile):
    """Fills clear pixels with the nearest colour, so smaller mip levels get no dark rims."""
    h, w = tile.shape[:2]
    yy, xx = np.indices((h, w))
    solid = tile[:, :, 3] > .35
    far = 1 << 20
    sy, sx = np.where(solid, yy, -far), np.where(solid, xx, -far)
    step = 256
    while step:
        for dy, dx in ((0, step), (0, -step), (step, 0), (-step, 0)):
            ny, nx = np.roll(sy, (dy, dx), (0, 1)), np.roll(sx, (dy, dx), (0, 1))
            closer = (ny - yy) ** 2 + (nx - xx) ** 2 < (sy - yy) ** 2 + (sx - xx) ** 2
            sy, sx = np.where(closer, ny, sy), np.where(closer, nx, sx)
        step //= 2
    known = sy >= 0
    tile[:, :, :3] = np.where((solid | ~known)[:, :, None], tile[:, :, :3], tile[sy * known, sx * known, :3])
    return tile


def painted_leaf(k, w, h, rng):
    """A leaf laid flat, its foot at the bottom: rib, fine veins and a dry tip."""
    y, x = (np.arange(h)[::-1, None] + .5) / h, np.abs((np.arange(w)[None] + .5) / w * 2 - 1)
    edge = np.minimum(1, .5 + 5 * y) * (1 - y ** 2.6) * .96
    tone = [*GREENS, STRAW[0], STRAW[1], GREENS[2]][k]
    dry = np.clip((y - rng.uniform(.5, .75)) * rng.uniform(1, 3), 0, 1) if k < 5 or k == 7 else np.zeros_like(y)
    veins = 1 + .10 * np.sin(x * 34) + .30 * np.exp(-(x / .10) ** 2) - .16 * x
    spots = np.repeat(rng.normal(1, .07, (h // 8 + 1, 1)), 8, 0)[:h]
    color = (tone * (1 - dry[..., None]) + STRAW[2] * dry[..., None]) * (veins * spots)[..., None]
    out = np.ones((h, w, 4))
    out[:, :, :3] = encode(color)
    out[:, :, 3] = np.clip((edge - x) * w / 2 + .5, 0, 1)
    return out


def painted_stem(k, w, h, rng):
    y, x = (np.arange(h)[::-1, None] + .5) / h, (np.arange(w)[None] + .5) / w * 2 - 1
    tone = STRAW[k] * (1 - .55 * y[..., None]) + GREENS[k] * .55 * y[..., None]
    nodes = np.zeros_like(y)
    for c in np.linspace(.04, .96, 11) + rng.normal(0, .008, 11):
        nodes += np.exp(-((y - c) / .0028) ** 2)
    light = (1.08 - .45 * x ** 2) * (1 - .45 * np.clip(nodes, 0, 1)) * (1 + .05 * np.sin(x * 21))
    out = np.ones((h, w, 4))
    out[:, :, :3] = encode(tone * light[..., None])
    return out


def encode(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)


def paint(folder):
    """Returns the atlas, rows from the top."""
    setup()
    mat = material()
    atlas = np.zeros((SIZE, SIZE, 4), np.float32)

    def put(rect, tile):
        x, y, w, h = rect
        atlas[y:y + h, x:x + w] = bleed(tile.astype(np.float32))

    for k, (rect, size) in enumerate(STANDS):
        s, half = Strips(100 + k), size[0] / 2 - .012
        # Stems of very different height with air between them, so that no stand has a flat top or straight sides.
        for i, part in enumerate(s.rng.permutation(10)):
            x = (part / 9 - .5) * .46 + s.rng.normal(0, .015)
            tall = [2.62, 2.35, 2.68, 2.2, 2.5][k] * [1, .88, .97, .80, .70, .92, .60, .76, .54, .64][i] * (1 - .55 * abs(x))
            reed(s, [x, s.rng.uniform(-.22, .22), 0], tall, half, headed=i in (0, 1, 2, 5))
        for i in range(20):  # young shoots and dead blades that close the foot
            leaf(s, [s.rng.uniform(-.27, .27), s.rng.uniform(-.2, .2), 0], s.rng.uniform(0, tau), s.rng.uniform(.4, .95), s.rng.uniform(.005, .010),
                 s.rng.uniform(1.15, 1.5), s.rng.uniform(.4, 1.8), GREENS[i % 5], float(i % 2), half)
        put(rect, picture(s.mesh(f"stand{k}", mat), rect[2:], size, folder))
    for k, (rect, size) in enumerate(HEADS):
        s = Strips(200 + k)
        plume(s, [-.08, 0, .06], [.05, 0, 1], .42, [0, .35, -.3, .6][k])
        put(rect, picture(s.mesh(f"head{k}", mat), rect[2:], size, folder))
    for k, (rect, size) in enumerate(TUFTS):
        s = Strips(300 + k)
        tuft(s, [70, 44][k], [.50, .60][k])
        put(rect, picture(s.mesh(f"tuft{k}", mat), rect[2:], size, folder))
    for k, (rect, size) in enumerate(MATS):
        s = Strips(400 + k)
        litter(s, [190, 120][k], *size)
        put(rect, picture(s.mesh(f"mat{k}", mat), rect[2:], size, folder, above=True))
    rng = np.random.default_rng(24)
    for k, rect in enumerate(LEAVES):
        put(rect, painted_leaf(k, *rect[2:], rng))
    for k, rect in enumerate(STEMS):
        put(rect, painted_stem(k, *rect[2:], rng))
    for o in [o for o in bpy.context.scene.collection.objects]:
        bpy.data.objects.remove(o)
    # Five steps of cover are enough for the cut edges and halve the file.
    atlas[:, :, 3] = np.round(atlas[:, :, 3] * 4) / 4
    return atlas
