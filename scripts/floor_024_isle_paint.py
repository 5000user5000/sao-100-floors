"""Paint for the duel island: meadow plants rendered once into cards, and node materials baked into one atlas for stone, turf and wood."""
import math

import bpy
import numpy as np

from floor_024_reed_paint import Nodes, mossy, wood
from floor_024_reed_plants import Strips, bleed, encode, leaf, picture, setup, srgb

tau = math.tau
SIZE = 2048
# Plant cards, pixels from the top left, and metres. Side views stand, `SPRAY` is seen from above.
MEADOW = [((k * 512, 0, 512, 384), (.64, .48)) for k in range(4)]  # white, pink, yellow, mixed
TUFT = ((0, 384, 512, 384), (.64, .48))
FERN = ((512, 384, 512, 384), (.96, .72))
FRINGE = ((1024, 384, 1024, 256), (1.28, .32))
SPRAY = [((k * 512, 768, 512, 512), (.72, .72)) for k in range(3)]  # white blossom, pink blossom, plain leaves
# Baked solids.
RECTS = {"Ledge_A": (0, 0, 1024, 640), "Ledge_B": (1024, 0, 1024, 640), "Ledge_End": (0, 640, 1024, 640),
         "Boulder_A": (1024, 640, 512, 512), "Boulder_B": (1536, 640, 512, 512), "Boulder_C": (1024, 1152, 384, 384),
         "Branch": (0, 1280, 1024, 256)}

LEAF = [srgb(104, 124, 40), srgb(128, 146, 52), srgb(150, 158, 62), srgb(86, 108, 36), srgb(166, 162, 70)]
GRASS = [srgb(88, 118, 38), srgb(112, 136, 46), srgb(136, 148, 58), srgb(74, 100, 34), srgb(150, 150, 66)]
WHITE, PINK, YELLOW = srgb(242, 238, 224), srgb(232, 168, 188), srgb(240, 196, 46)


def unit(v):
    v = np.asarray(v, float)
    return v / (np.linalg.norm(v) + 1e-9)


# ---------- flowers and leaves as ribbons ----------

def stem(s, base, top, tone):
    t = np.linspace(0, 1, 6)[:, None]
    path = np.asarray(base) + (np.asarray(top) - base) * t + np.array([0, 0, .012]) * np.sin(math.pi * t)
    s.ribbon(path, np.full(6, .0016), unit(np.cross(np.asarray(top) - base, [0, 0, 1]) + [1e-3, 0, 0]), [tone * .8] * 6)


def blossom(s, at, size, color, kind, face):
    """`kind` 0 daisy, 1 clover ball, 2 buttercup. `face` is where the flower looks."""
    face = unit(face)
    a = unit(np.cross(face, [0.3, 0.2, 1.0]))
    b = np.cross(face, a)
    if kind == 1:
        for _ in range(26):
            d = unit(s.rng.normal(0, 1, 3) + face * .6)
            tip = at + d * size
            tone = color * s.rng.uniform(.78, 1.08)
            s.ribbon([at, at + d * size * .5, tip], [size * .18, size * .16, size * .05], unit(np.cross(d, face + [0, .01, 0])), [tone * .7, tone, tone * 1.05])
        return
    petals = 5 if kind == 2 else int(s.rng.integers(9, 13))
    for j in range(petals):
        ang = tau * j / petals + s.rng.normal(0, .08)
        d = math.cos(ang) * a + math.sin(ang) * b
        cup = face * (.35 if kind == 2 else .08)
        path = [at, at + (d + cup) * size * .55, at + (d + cup * 1.4) * size]
        wide = size * (.34 if kind == 2 else .17)
        tone = color * s.rng.uniform(.88, 1.06)
        s.ribbon(path, [wide * .5, wide, wide * .6], unit(np.cross(d, face)), [tone * .85, tone, tone], .1 if kind == 2 else 0)
    eye = srgb(226, 168, 40) if kind == 0 else srgb(196, 150, 30)
    for d in (a, b):
        s.ribbon([at - d * size * .2 + face * .002, at + d * size * .2 + face * .002], [size * .2, size * .2], unit(np.cross(d, face)), [eye, eye])


def meadow(s, kind):
    """A clump of grass with flowers 0.1 to 0.25 m high. `kind` picks the flowers: white, pink, yellow or mixed."""
    for _ in range(58):
        r, a = .2 * math.sqrt(s.rng.random()), s.rng.uniform(0, tau)
        leaf(s, [r * math.cos(a) * 1.25, r * math.sin(a) * .7, 0], s.rng.uniform(0, tau), s.rng.uniform(.10, .28), s.rng.uniform(.0025, .0045),
             s.rng.uniform(.95, 1.45), s.rng.uniform(.4, 1.6), GRASS[s.rng.integers(len(GRASS))] * s.rng.uniform(.8, 1.15), .9 if s.rng.random() < .08 else 0, .31)
    sets = [[(WHITE, 0), (WHITE, 1)], [(PINK, 1), (WHITE, 1), (srgb(214, 150, 184), 0)], [(YELLOW, 2), (WHITE, 0)],
            [(WHITE, 0), (PINK, 1), (YELLOW, 2), (WHITE, 1)]][kind]
    for i in range(22):
        color, form = sets[0 if i % 3 else int(s.rng.integers(len(sets)))]
        r, a = .23 * math.sqrt(s.rng.random()), s.rng.uniform(0, tau)
        base = np.array([r * math.cos(a) * 1.2, r * math.sin(a) * .6, 0])
        top = base + [s.rng.normal(0, .02), s.rng.normal(0, .02), s.rng.uniform(.08, .24)]
        stem(s, base, top, GRASS[1])
        blossom(s, top, s.rng.uniform(.011, .019) * (1.25 if form == 1 else 1), color * s.rng.uniform(.9, 1.05), form,
                [s.rng.normal(0, .3), -.55 + s.rng.normal(0, .2), .85])


def tuft(s):
    for _ in range(80):
        r, a = .12 * math.sqrt(s.rng.random()), s.rng.uniform(0, tau)
        leaf(s, [r * math.cos(a), r * math.sin(a), 0], s.rng.uniform(0, tau), s.rng.uniform(.14, .40), s.rng.uniform(.0028, .005),
             s.rng.uniform(1.0, 1.45), s.rng.uniform(.5, 1.8), GRASS[s.rng.integers(len(GRASS))] * s.rng.uniform(.8, 1.15), .9 if s.rng.random() < .15 else s.rng.uniform(0, .3), .31)
    for _ in range(5):  # a few seed stalks
        a = s.rng.uniform(0, tau)
        base = np.array([.05 * math.cos(a), .05 * math.sin(a), 0])
        top = base + [s.rng.normal(0, .05), 0, s.rng.uniform(.3, .44)]
        stem(s, base, top, srgb(170, 156, 96))
        for k in range(7):
            p = base + (top - base) * (.8 + k * .03)
            s.ribbon([p, p + [s.rng.normal(0, .01), 0, .02]], [.003, .001], [1, 0, 0], [srgb(186, 168, 112)] * 2)


def frond(s, base, heading, length, lift):
    """A fern leaf: an arching rib with paired leaflets that shrink towards the tip."""
    t = np.linspace(0, 1, 16)
    d = np.array([math.cos(heading), math.sin(heading), 0])
    angle = lift - 1.9 * t ** 1.4
    path = np.asarray(base) + np.outer(np.cumsum(np.cos(angle)) * length / 15, d) + np.outer(np.cumsum(np.sin(angle)) * length / 15, [0, 0, 1])
    tone = srgb(92, 134, 44) * s.rng.uniform(.85, 1.15)
    s.ribbon(path, np.full(16, .0022), unit(np.cross(d, [0, 0, 1])), [tone * .7] * 16)
    side = unit(np.cross(d, [0, 0, 1]))
    for i in range(2, 15):
        size = length * .24 * (1 - t[i]) ** .7 + .01
        along = unit(path[min(15, i + 1)] - path[i - 1])
        for sign in (-1, 1):
            out = unit(side * sign + along * .45 + [0, 0, -.12])
            q = np.linspace(0, 1, 5)[:, None]
            leaflet = path[i] + out * size * q + np.array([0, 0, .015]) * np.sin(math.pi * q)
            w = size * .22 * np.sin(math.pi * np.clip(q[:, 0] * .9 + .1, 0, 1)) + .001
            s.ribbon(leaflet, w, unit(np.cross(out, [0, 0, 1])), [tone * s.rng.uniform(.9, 1.15)] * 5, .25)


def fern(s):
    for i in range(9):
        frond(s, [s.rng.normal(0, .03), s.rng.normal(0, .03), 0], i * tau / 9 + s.rng.normal(0, .25), s.rng.uniform(.38, .52), s.rng.uniform(1.0, 1.35))
    for _ in range(20):
        leaf(s, [s.rng.normal(0, .08), s.rng.normal(0, .05), 0], s.rng.uniform(0, tau), s.rng.uniform(.12, .26), .004, 1.2, 1.0, GRASS[0], 0, .46)


def fringe(s):
    """Grass and small flowers that grow along the top edge of the bank and hang over it. The edge runs along x at z = 0.22."""
    for _ in range(170):
        x = s.rng.uniform(-.6, .6)
        heading = math.pi / 2 * (1 if s.rng.random() < .25 else -1) + s.rng.normal(0, .5)
        leaf(s, [x, s.rng.uniform(-.02, .05), .22], heading, s.rng.uniform(.08, .26), s.rng.uniform(.0025, .0045), s.rng.uniform(.6, 1.3),
             s.rng.uniform(1.6, 3.4), GRASS[s.rng.integers(len(GRASS))] * s.rng.uniform(.8, 1.15), .9 if s.rng.random() < .1 else 0, .63)
    for i in range(26):
        top = np.array([s.rng.uniform(-.58, .58), -.03, .22 + s.rng.uniform(-.04, .07)])
        color, form = [(WHITE, 0), (WHITE, 1), (PINK, 1), (YELLOW, 2)][i % 4]
        blossom(s, top, s.rng.uniform(.010, .016), color, form, [0, -.8, .5])


def spray(s, kind):
    """A twig with leaves, seen from above. Lobed leaves like the oak's, and blossoms on the first two kinds."""
    twig = np.stack([np.linspace(0, .04, 9), np.linspace(-.34, .26, 9), np.zeros(9)], 1) + np.stack([.03 * np.sin(np.linspace(0, 3, 9)), np.zeros(9), np.zeros(9)], 1)
    s.ribbon(twig, np.linspace(.007, .002, 9), [1, 0, 0], [srgb(92, 74, 52)] * 9)
    count = 26 if kind < 2 else 22
    for i in range(count):
        t = .1 + .85 * i / count
        root = twig[int(t * 8)] + [0, 0, .004 * i]
        side = 1 if i % 2 else -1
        heading = math.pi / 2 + side * s.rng.uniform(.35, 1.1) * (1 - .5 * t)
        d = np.array([math.cos(heading), math.sin(heading), 0])
        length = s.rng.uniform(.10, .15) * (1.15 if kind == 2 else 1) * (1 - .35 * t)
        q = np.linspace(0, 1, 11)
        path = root + np.outer(q * length, d) + np.outer(q * q * .02, [0, 0, -1])
        lobes = 1 + .32 * np.abs(np.sin(q * math.pi * 3.5))
        w = length * .30 * np.sin(math.pi * np.clip(q * .92 + .06, 0, 1)) ** .8 * lobes
        tone = LEAF[s.rng.integers(len(LEAF))] * s.rng.uniform(.85, 1.15)
        s.ribbon(path, w, unit(np.cross(d, [0, 0, 1])), [tone * .8] + [tone] * 9 + [tone * 1.1], .18)
    if kind < 2:
        color = WHITE if kind == 0 else PINK
        for _ in range(18):
            at = twig[int(s.rng.integers(2, 9))] + [s.rng.normal(0, .09), s.rng.normal(0, .06), .03]
            blossom(s, at, s.rng.uniform(.012, .018), color * s.rng.uniform(.9, 1.05), 0 if kind == 0 else 2, [0, 0, 1])


def plants(folder):
    """The card atlas, rows from the top."""
    setup()
    from floor_024_reed_plants import material
    mat = material()
    atlas = np.zeros((SIZE, SIZE, 4), np.float32)

    def put(rect, tile):
        x, y, w, h = rect
        atlas[y:y + h, x:x + w] = bleed(tile.astype(np.float32))

    def shoot(name, seed, draw, rect, size, above=False):
        s = Strips(seed)
        draw(s)
        put(rect, picture(s.mesh(name, mat), rect[2:], size, folder, above))

    for k, (rect, size) in enumerate(MEADOW):
        shoot(f"meadow{k}", 500 + k, lambda s, k=k: meadow(s, k), rect, size)
    shoot("tuft", 520, tuft, *TUFT)
    shoot("fern", 530, fern, *FERN)
    shoot("fringe", 540, fringe, *FRINGE)
    for k, (rect, size) in enumerate(SPRAY):
        shoot(f"spray{k}", 550 + k, lambda s, k=k: spray(s, k), rect, size, True)
    for o in list(bpy.context.scene.collection.objects):
        bpy.data.objects.remove(o)
    atlas[:, :, 3] = np.round(atlas[:, :, 3] * 4) / 4
    return atlas


# ---------- solids ----------

def rock(name, light, dark, moss):
    """Split stone: warm grey with rust streaks, pale lichen, moss on what faces up. The `care` attribute adds moss (x) and turns faces into turf (y)."""
    m = Nodes(name)
    at = m.add("TexCoord").outputs["Object"]
    care = m.split(m.vector("care"))
    big, mid, fine = m.noise(at, 1.7, 5, rough=.6), m.noise(at, 8, 5, rough=.65), m.noise(at, 55, 3)
    tone = m.mix(m.ramp(big, .32, .68), dark, light)
    tone = m.mix(m.ramp(mid, .58, .30, (0, .6)), tone, dark * .6)
    tone = m.mix(m.ramp(fine, .62, .74, (0, .45)), tone, light * 1.3)
    streak = m.noise(at, 1, 4, (2.6, 2.6, .5), .55, .4)
    tone = m.mix(m.ramp(streak, .56, .74, (0, .38)), tone, srgb(146, 108, 70))
    lichen = m.math("MULTIPLY", m.ramp(m.noise(at, 3.5, 3), .48, .62), m.ramp(m.cells(at, 22), .30, .08))
    tone = m.mix(m.math("MULTIPLY", lichen, .75), tone, srgb(200, 194, 162))
    seam = m.ramp(m.math("ABSOLUTE", m.math("SUBTRACT", m.noise(at, 2.6, 4, bend=.9), .5)), .0, .018)
    tone = m.mix(m.math("MULTIPLY", m.math("SUBTRACT", 1, seam), .7), tone, dark * .3)
    height = m.math("ADD", m.math("ADD", m.math("MULTIPLY", mid, 1.1), m.math("MULTIPLY", fine, .3)), m.math("MULTIPLY", seam, .3))
    rough = m.mix(m.ramp(fine, .3, .7), (.86, .86, .86), (.74, .74, .74))
    tone, rough, height = mossy(m, tone, rough, height, m.math("ADD", moss, care[0]), at)
    # Turf: green with dry patches, blades and tiny flowers.
    blades = m.noise(at, 1, 3, (90, 90, 14))
    grass = m.mix(m.ramp(m.noise(at, 3, 4), .35, .65), srgb(70, 92, 30), srgb(118, 134, 46))
    grass = m.mix(m.ramp(m.noise(at, 1.2, 3), .58, .72, (0, .55)), grass, srgb(158, 150, 74))
    grass = m.mix(m.ramp(blades, .45, .70, (0, .55)), grass, srgb(46, 64, 22))
    bloom = m.ramp(m.cells(at, 70), .10, .04)
    kind = m.noise(at, 40, 1)
    grass = m.mix(m.math("MULTIPLY", bloom, m.ramp(m.noise(at, 2, 2), .4, .6)), grass, m.mix(m.ramp(kind, .45, .55), WHITE, PINK))
    turf = m.ramp(care[1], .2, .8)
    tone = m.mix(turf, tone, grass)
    rough = m.mix(turf, rough, (.95, .95, .95))
    height = m.mix(turf, height, m.math("MULTIPLY", blades, .6))
    return m.finish(tone, rough, height, .85, .02)


def paints():
    return {"Ledge_A": rock("ledgea", srgb(156, 144, 124), srgb(92, 84, 72), .25), "Ledge_B": rock("ledgeb", srgb(150, 140, 122), srgb(88, 80, 70), .25),
            "Ledge_End": rock("ledgee", srgb(154, 142, 122), srgb(90, 82, 70), .3),
            "Boulder_A": rock("bouldera", srgb(162, 156, 140), srgb(96, 92, 82), .55), "Boulder_B": rock("boulderb", srgb(150, 142, 126), srgb(90, 84, 74), .65),
            "Boulder_C": rock("boulderc", srgb(158, 150, 132), srgb(94, 88, 78), .45),
            "Branch": wood("branch", srgb(150, 124, 94), srgb(104, 84, 62), srgb(50, 39, 30), .35, 1.3, crack=.35)}


def bake(models, rough_of, ground):
    """`models` by name, `rough_of` maps some to the detailed mesh they are baked from, `ground` the height of the floor that darkens their foot.
    Returns all four pictures, rows from the top."""
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.render.bake.margin = 5
    paint = paints()
    everything = list(scene.objects)
    for name, obj in models.items():
        for o in {obj, rough_of.get(name, obj)}:
            o.data.materials.clear()
            o.data.materials.append(paint[name].mat)
    if scene.world is None:
        scene.world = bpy.data.worlds.new("Bake")
    bpy.ops.mesh.primitive_plane_add(size=14)
    floor = bpy.context.object
    out = {}
    for what, kind, samples in (("color", "EMIT", 4), ("rough", "EMIT", 2), ("normal", "NORMAL", 4), ("ao", "AO", 48)):
        image = bpy.data.images.new("bake_" + what, SIZE, SIZE, float_buffer=True)
        image.colorspace_settings.name = "Non-Color"
        image.generated_color = (.5, .5, 1, 1) if what == "normal" else (1, 1, 1, 1) if what == "ao" else (.2, .2, .2, 1)
        scene.cycles.samples = samples
        for name, obj in models.items():
            source = rough_of.get(name)
            for o in everything:
                o.hide_render = o not in (obj, source)
            floor.hide_render = what != "ao" or name not in ground
            floor.location.z = ground.get(name, 0)
            paint[name].show(what, image)
            bpy.ops.object.select_all(action="DESELECT")
            obj.select_set(True)
            if source:
                source.select_set(True)
            bpy.context.view_layer.objects.active = obj
            bpy.ops.object.bake(type=kind, use_selected_to_active=bool(source), cage_extrusion=.05 if source else 0,
                                max_ray_distance=.12 if source else 0, margin=5, use_clear=False)
        px = np.empty(SIZE * SIZE * 4, np.float32)
        image.pixels.foreach_get(px)
        out[what] = px.reshape(SIZE, SIZE, 4)[::-1, :, :3].copy()
        bpy.data.images.remove(image)
    bpy.data.objects.remove(floor)
    return out


def solid_maps(out):
    """Colour with the shade worked in, and at half size the relief in red and green with the roughness in blue."""
    shade = np.clip(out["ao"], 0, 1) ** 1.2
    color = encode(out["color"] * (.32 + .68 * shade))
    relief = np.dstack([out["normal"][:, :, :2], out["rough"][:, :, :1]])
    return color, relief.reshape(SIZE // 2, 2, SIZE // 2, 2, 3).mean((1, 3))
