"""Paint for the reed shore: node materials that are baked into one atlas, and the mud, which is painted as numbers and repeats."""
import bpy
import numpy as np

from floor_024_reed_plants import encode, srgb
from floor_024_reed_props import RECTS, SIZE


class Nodes:
    """A material that can show its colour, its roughness or its relief, whichever is being baked."""

    def __init__(self, name):
        self.mat = bpy.data.materials.new(name)
        self.mat.use_nodes = True
        self.tree = self.mat.node_tree
        self.tree.nodes.clear()
        self.out = self.add("OutputMaterial")
        self.target = self.add("TexImage")

    def add(self, kind, **settings):
        n = self.tree.nodes.new("ShaderNode" + kind)
        for k, v in settings.items():
            setattr(n, k, v)
        return n

    def link(self, value, socket):
        if hasattr(value, "is_output"):
            self.tree.links.new(value, socket)
        else:
            socket.default_value = (*value, 1) if socket.type == "RGBA" else value

    def math(self, op, a, b=0.0, clamp=False):
        n = self.add("Math", operation=op, use_clamp=clamp)
        self.link(a, n.inputs[0])
        self.link(b, n.inputs[1])
        return n.outputs[0]

    def ramp(self, value, low, high, to=(0.0, 1.0)):
        n = self.add("MapRange", interpolation_type="SMOOTHSTEP")
        for socket, v in zip(("Value", "From Min", "From Max", "To Min", "To Max"), (value, low, high, *to)):
            self.link(v, n.inputs[socket])
        return n.outputs[0]

    def noise(self, at, scale, detail=4.0, stretch=(1, 1, 1), rough=.55, bend=0.0):
        place = self.add("Mapping")
        self.link(at, place.inputs["Vector"])
        place.inputs["Scale"].default_value = [scale * s for s in stretch]
        n = self.add("TexNoise")
        self.link(place.outputs[0], n.inputs["Vector"])
        for k, v in (("Scale", 1.0), ("Detail", detail), ("Roughness", rough), ("Distortion", bend)):
            n.inputs[k].default_value = v
        return n.outputs["Fac"]

    def cells(self, at, scale, feature="F1"):
        n = self.add("TexVoronoi", feature=feature)
        self.link(at, n.inputs["Vector"])
        n.inputs["Scale"].default_value = scale
        return n.outputs["Distance"]

    def mix(self, share, a, b, how="MIX"):
        n = self.add("MixRGB", blend_type=how)
        for v, socket in zip((share, a, b), n.inputs):
            self.link(v, socket)
        return n.outputs[0]

    def vector(self, name):
        return self.add("Attribute", attribute_name=name).outputs["Vector"]

    def split(self, v):
        n = self.add("SeparateXYZ")
        self.link(v, n.inputs[0])
        return n.outputs

    def finish(self, color, rough, height, strength=.6, distance=.02):
        bump, shine = self.add("Bump"), self.add("BsdfPrincipled")
        bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = strength, distance
        self.link(height, bump.inputs["Height"])
        self.link(bump.outputs[0], shine.inputs["Normal"])
        glow = [self.add("Emission") for _ in range(2)]
        self.link(color, glow[0].inputs[0])
        self.link(rough, glow[1].inputs[0])
        self.faces = {"color": glow[0].outputs[0], "rough": glow[1].outputs[0], "normal": shine.outputs[0], "ao": shine.outputs[0]}
        return self

    def show(self, what, image=None):
        self.link(self.faces[what], self.out.inputs["Surface"])
        self.target.image = image
        self.tree.nodes.active = self.target


MOSS = srgb(78, 84, 36), srgb(112, 114, 56), srgb(48, 56, 28)


def mossy(m, color, rough, height, weight, at):
    """Moss sits on faces that look up and grows in from damp places. `weight` 0 to 1."""
    up = m.split(m.add("NewGeometry").outputs["Normal"])[2]
    patch = m.math("ADD", m.noise(at, 5.5, 5), m.math("MULTIPLY", m.noise(at, 26, 3), .35))
    lean = m.math("ADD", m.math("MULTIPLY", up, .16), patch)
    edge = m.math("SUBTRACT", 1.22, m.math("MULTIPLY", weight, .62))
    share = m.ramp(lean, edge, m.math("ADD", edge, .10))
    fuzz = m.noise(at, 90, 3)
    tone = m.mix(m.ramp(m.noise(at, 14, 3), .35, .65), MOSS[0], MOSS[1])
    tone = m.mix(m.ramp(fuzz, .55, .35, (0, .75)), tone, MOSS[2])
    return m.mix(share, color, tone), m.mix(share, rough, (.95, .95, .95)), m.math("ADD", height, m.math("MULTIPLY", share, m.math("ADD", m.math("MULTIPLY", fuzz, .5), .25)))


def wood(name, light, mid, dark, worn=.5, moss=1.0, barnacles=False, crack=.5):
    m = Nodes(name)
    grain, care = m.vector("grain"), m.split(m.vector("care"))
    at = m.add("TexCoord").outputs["Object"]
    wide = m.noise(grain, 1, 4, (.9, 16, 16), .6, .5)
    fine = m.noise(grain, 1, 3, (2.2, 95, 95), .6)
    tone = m.mix(m.ramp(wide, .30, .70), dark, mid)
    tone = m.mix(m.math("MULTIPLY", m.ramp(m.noise(grain, 1, 4, (.8, 5, 5)), .40, .72), worn * 1.5, True), tone, light)
    tone = m.mix(m.ramp(fine, .30, .62, (.55, 0)), tone, dark)
    # Splits run along the fibre.
    gap = m.noise(grain, 1, 2, (.55, 24, 24), .45, .3)
    split = m.ramp(m.math("ABSOLUTE", m.math("SUBTRACT", gap, .5)), .004, .026, (crack, 0))
    tone = m.mix(split, tone, dark * .28)
    # Wood takes water at the foot and where feet do not go.
    damp = m.math("MULTIPLY", care[1], m.ramp(m.noise(at, 2.2, 4), .38, .62), True)
    tone = m.mix(m.math("MULTIPLY", damp, .62), tone, dark * .6)
    rough = m.mix(damp, (.82, .82, .82), (.46, .46, .46))
    height = m.math("SUBTRACT", m.math("ADD", m.math("MULTIPLY", wide, .55), m.math("MULTIPLY", fine, .35)), m.math("MULTIPLY", split, .8))
    if barnacles:
        ball = m.cells(at, 34)
        crust = m.math("MULTIPLY", care[2], m.ramp(ball, .52, .30), True)
        tone = m.mix(crust, tone, m.mix(m.ramp(ball, .05, .28), srgb(70, 62, 50), srgb(168, 158, 136)))
        height = m.math("ADD", height, m.math("MULTIPLY", crust, 1.6))
    tone, rough, height = mossy(m, tone, rough, height, m.math("MULTIPLY", care[0], moss), at)
    return m.finish(tone, rough, height, .75, .012)


def stone(name, light, dark, moss, grain=1.0, worn=False):
    m = Nodes(name)
    at = m.add("TexCoord").outputs["Object"]
    if worn:  # feet keep the middle of the steps clean
        edge = m.ramp(m.math("ABSOLUTE", m.split(at)[1]), .65, 1.5, (moss * .30, moss * 1.35))
        corner = m.ramp(m.math("FRACT", m.math("DIVIDE", m.split(at)[0], .42)), .0, .24, (moss * .9, 0))
        moss = m.math("ADD", edge, corner)
    big, mid, fine = m.noise(at, 2.4 * grain, 5, rough=.6), m.noise(at, 11 * grain, 5, rough=.65), m.noise(at, 70 * grain, 3)
    tone = m.mix(m.ramp(big, .34, .66), dark, light)
    tone = m.mix(m.ramp(mid, .55, .30, (0, .7)), tone, dark * .55)
    tone = m.mix(m.ramp(fine, .60, .72, (0, .5)), tone, light * 1.35)
    pit = m.ramp(m.cells(at, 26 * grain), .02, .20)
    seam = m.ramp(m.math("ABSOLUTE", m.math("SUBTRACT", m.noise(at, 3.1 * grain, 4, bend=.8), .5)), .0, .022)
    tone = m.mix(m.math("MULTIPLY", m.math("SUBTRACT", 1, seam), .75), tone, dark * .3)
    height = m.math("ADD", m.math("ADD", m.math("MULTIPLY", mid, 1.2), m.math("MULTIPLY", fine, .25)), m.math("ADD", m.math("MULTIPLY", pit, .18), m.math("MULTIPLY", seam, .35)))
    wet = m.ramp(m.noise(at, 1.7, 3), .45, .65)
    tone = m.mix(m.math("MULTIPLY", wet, .42), tone, dark * .5)
    tone, rough, height = mossy(m, tone, m.mix(wet, (.80, .80, .80), (.38, .38, .38)), height, moss, at)
    return m.finish(tone, rough, height, .8, .02)


def straw_heap():
    m = Nodes("heap")
    tone, at = m.split(m.vector("tone")), m.add("TexCoord").outputs["Object"]
    a = m.mix(tone[0], srgb(124, 100, 66), srgb(192, 168, 122))
    a = m.mix(m.ramp(tone[1], .80, .95), a, srgb(96, 74, 46))
    a = m.mix(m.ramp(tone[2], .90, .97), a, srgb(120, 124, 60))
    earth = m.mix(m.noise(at, 18, 4), srgb(44, 32, 22), srgb(84, 64, 44))
    buried = m.ramp(tone[0], -.5, -.1, (1, 0))
    inside = m.ramp(m.split(at)[1], -.50, -.36)
    earth = m.mix(m.math("MULTIPLY", inside, buried), earth, srgb(14, 9, 6))
    return m.finish(m.mix(buried, a, earth), (.88, .88, .88), m.noise(at, 40, 3), .3, .01)


def shell_paint():
    """Four pictures side by side: pale, ringed, blue-grey, and the pink snail."""
    m = Nodes("shell")
    uv = m.add("UVMap").outputs[0]
    n = m.split(uv)
    at = m.add("TexCoord").outputs["Object"]
    k = (RECTS["Shells"][0] + np.array([1, 2, 3]) / 4 * RECTS["Shells"][2]) / SIZE
    part = [m.math("GREATER_THAN", n[0], float(v)) for v in k]
    tone = m.mix(part[0], srgb(236, 230, 216), srgb(214, 200, 176))
    tone = m.mix(part[1], tone, srgb(178, 180, 178))
    tone = m.mix(part[2], tone, srgb(190, 138, 120))
    rings = m.noise(at, 60, 3, (1, 1, 1.5))
    tone = m.mix(m.ramp(rings, .42, .60, (.35, 0)), tone, srgb(140, 120, 98))
    return m.finish(tone, (.34, .34, .34), rings, .4, .004)


def palette():
    deck = [(srgb(158, 144, 122), srgb(108, 94, 78), srgb(56, 45, 36)), (srgb(146, 130, 108), srgb(98, 82, 66), srgb(50, 39, 31)),
            (srgb(170, 158, 138), srgb(120, 106, 88), srgb(62, 51, 42)), (srgb(138, 124, 106), srgb(92, 80, 68), srgb(48, 40, 34)),
            (srgb(154, 132, 104), srgb(110, 88, 66), srgb(56, 42, 31)), (srgb(150, 142, 126), srgb(104, 96, 82), srgb(52, 46, 38))]
    out = {f"Board_{'ABCDEF'[k]}": wood(f"board{k}", *c, worn=.55) for k, c in enumerate(deck)}
    out["Beam"] = wood("beam", srgb(132, 112, 88), srgb(92, 74, 56), srgb(44, 34, 26), .4)
    out["Post"] = wood("post", srgb(160, 138, 108), srgb(112, 92, 70), srgb(50, 39, 30), .5, barnacles=True, crack=.8)
    out["Boat"] = wood("boat", srgb(186, 164, 132), srgb(144, 121, 94), srgb(74, 58, 43), .6, 1.7, crack=.65)
    out["Driftwood"] = wood("drift", srgb(222, 210, 188), srgb(182, 166, 142), srgb(98, 80, 62), .8, .9, crack=.8)
    out["Steps"] = stone("steps", srgb(178, 168, 150), srgb(112, 103, 90), .85, worn=True)
    out["Rubble"] = stone("rubble", srgb(146, 138, 120), srgb(86, 80, 70), .72)
    out["Rock_A"] = stone("rocka", srgb(126, 124, 114), srgb(70, 69, 64), .66, .8)
    out["Rock_B"] = stone("rockb", srgb(158, 152, 136), srgb(98, 92, 80), .30)
    out["Nest"], out["Shells"] = straw_heap(), shell_paint()
    return out


def place(obj, rect):
    """Moves the UV map of an object from 0..1 into its rectangle of the atlas."""
    x, y, w, h = rect
    layer = obj.data.uv_layers.active.data
    uv = np.empty(len(layer) * 2, np.float32)
    layer.foreach_get("uv", uv)
    uv = np.clip(uv.reshape(-1, 2), 0, 1)
    uv = (np.array([x, SIZE - y - h]) + 2 + uv * [w - 4, h - 4]) / SIZE
    layer.foreach_set("uv", uv.astype(np.float32).ravel())


def bake(models, rough_of):
    """`models` by name, `rough_of` maps some of them to the rich mesh they are baked from. Returns pictures, rows from the top."""
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.render.bake.margin = 5
    scene.render.bake.use_clear = False
    paints = palette()
    everything = list(bpy.context.scene.objects)
    floor = None
    for name, obj in models.items():
        source = rough_of.get(name, obj)
        for o in {obj, source}:
            o.data.materials.clear()
            o.data.materials.append(paints[name].mat)
    if bpy.data.worlds.get("Bake") is None:
        scene.world = bpy.data.worlds.new("Bake")
    bpy.ops.mesh.primitive_plane_add(size=12)
    floor = bpy.context.object
    out = {}
    for what, kind, samples in (("color", "EMIT", 4), ("rough", "EMIT", 2), ("normal", "NORMAL", 4), ("ao", "AO", 48)):
        image = bpy.data.images.new("bake_" + what, SIZE, SIZE, float_buffer=True)
        image.colorspace_settings.name = "Non-Color"
        image.generated_color = (.5, .5, 1, 1) if what == "normal" else (1, 1, 1, 1) if what == "ao" else (.2, .2, .2, 1)
        scene.cycles.samples = samples
        for name, obj in models.items():
            source = rough_of.get(name)
            # Only the thing itself and the ground under it, so nothing else throws shade.
            for o in everything:
                o.hide_render = o not in (obj, source)
            floor.hide_render = what != "ao" or name not in GROUND
            floor.location.z = GROUND.get(name, 0)
            paints[name].show(what, image)
            bpy.ops.object.select_all(action="DESELECT")
            obj.select_set(True)
            if source:
                source.select_set(True)
            bpy.context.view_layer.objects.active = obj
            bpy.ops.object.bake(type=kind, use_selected_to_active=bool(source), cage_extrusion=.06 if source else 0,
                                max_ray_distance=.16 if source else 0, margin=5, use_clear=False)
        px = np.empty(SIZE * SIZE * 4, np.float32)
        image.pixels.foreach_get(px)
        out[what] = px.reshape(SIZE, SIZE, 4)[::-1, :, :3].copy()
        bpy.data.images.remove(image)
    bpy.data.objects.remove(floor)
    return out


GROUND = {"Steps": 0.0, "Rubble": 0.0, "Nest": .0, "Driftwood": .0, "Rock_A": -.05, "Rock_B": -.04, "Shells": -.002}


def strips(pictures):
    """Rope and single sticks are painted straight into their strips."""
    rng = np.random.default_rng(8)

    def put(name, color, height, rough):
        x, y, w, h = RECTS[name]
        s = np.s_[y:y + h, x:x + w]
        gy, gx = np.gradient(height)
        n = np.dstack([-gx, gy, np.ones_like(gx)])
        pictures["color"][s], pictures["rough"][s], pictures["ao"][s] = color, rough, 1
        pictures["normal"][s] = n / np.linalg.norm(n, axis=2)[:, :, None] * .5 + .5

    _, _, w, h = RECTS["Rope"]
    y, x = np.mgrid[:h, :w]
    twist = (x / w * 34 + y / h * 1.0) % 1
    body = np.sin(twist * np.pi)
    fibre = np.sin(x * .9 + y * 1.7 + 3 * np.sin(y * .4)) * .12 + rng.normal(0, .06, (h, w))
    put("Rope", srgb(188, 156, 108) * np.clip(.30 + .75 * body ** .6 + fibre, .12, 1.2)[..., None], body ** .7 * 4, .9)
    _, _, w, h = RECTS["Sticks"]
    y, x = np.mgrid[:h, :w]
    lane = np.minimum(y * 8 // h, 7)
    tones = np.array([srgb(*c) for c in [(184, 160, 116), (160, 132, 92), (204, 182, 138), (132, 106, 74), (172, 148, 106), (126, 116, 76), (192, 166, 120), (106, 86, 64)]])
    grain = 1 + .10 * np.sin(x * .05 + lane * 9) + np.repeat(rng.normal(0, .08, (h, w // 12 + 1)), 12, 1)[:, :w]
    joint = 1 - .45 * ((x + lane * 37) % 118 < 3)
    put("Sticks", tones[lane] * (grain * joint)[..., None], np.zeros((h, w)), .8)
    for name, tone, rough in (("Bilge", srgb(62, 52, 40), .05), ("Iron", srgb(74, 66, 60), .55), ("Flame", srgb(255, 214, 150), .3)):
        _, _, w, h = RECTS[name]
        put(name, np.broadcast_to(tone, (h, w, 3)), np.zeros((h, w)), rough)


def solid_maps(pictures):
    """Colour with shade worked in, and one picture with the relief in red and green and the roughness in blue."""
    strips(pictures)
    shade = np.clip(pictures["ao"], 0, 1) ** 1.25
    color = encode(pictures["color"] * (.30 + .70 * shade))
    return color, np.dstack([pictures["normal"][:, :, :2], pictures["rough"][:, :, :1]])


# ---------- mud ----------

def waves(n, cells, rng, octaves=1, gain=.5):
    """Smooth random field that repeats."""
    out, total = np.zeros((n, n)), 0
    for k in range(octaves):
        c = cells * 2 ** k
        grid = rng.normal(0, 1, (c, c))
        t = (np.arange(n) + .5) / n * c
        i = t.astype(int)
        f = t - i
        f = f * f * f * (f * (f * 6 - 15) + 10)
        a, b = grid[:, i % c], grid[:, (i + 1) % c]
        row = a * (1 - f) + b * f
        out += gain ** k * (row[i % c] * (1 - f)[:, None] + row[(i + 1) % c] * f[:, None])
        total += gain ** k
    return out / total


def spots(n, cells, rng):
    """Distances to the nearest and second nearest of scattered points, in cells, and a tone for each point. Repeats."""
    at, tone = rng.random((cells, cells, 2)), rng.random((cells, cells))
    t = (np.arange(n) + .5) / n * cells
    y, x = np.meshgrid(t, t, indexing="ij")
    cy, cx = y.astype(int), x.astype(int)
    best, second, kind = np.full((n, n), 9.), np.full((n, n), 9.), np.zeros((n, n))
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            p = at[(cy + dy) % cells, (cx + dx) % cells]
            d = np.hypot(cx + dx + p[..., 0] - x, cy + dy + p[..., 1] - y)
            near = d < best
            second = np.where(near, best, np.minimum(second, d))
            kind = np.where(near, tone[(cy + dy) % cells, (cx + dx) % cells], kind)
            best = np.minimum(best, d)
    return best, second, kind


def mud(n=1024, metres=3.2):
    """Trodden mud with prints, cracks, crumbs, small stones and straw. Returns colour, and relief in red and green with the height in blue."""
    rng = np.random.default_rng(240)
    px = n / metres
    y, x = np.mgrid[:n, :n]

    def bend(field, amount, cells):
        """Pulls a field about, so that nothing in it stays round or straight."""
        dy, dx = (waves(n, cells, rng, 3) * amount * px for _ in range(2))
        return field[(y + dy).astype(int) % n, (x + dx).astype(int) % n]

    def step(v, low, high):
        t = np.clip((v - low) / (high - low), 0, 1)
        return t * t * (3 - 2 * t)

    soft = waves(n, 4, rng, 6, .56)
    fold = (1 - np.abs(waves(n, 7, rng, 1)) * 1.7) + .55 * (1 - np.abs(waves(n, 17, rng, 1)) * 1.7) + .35 * (1 - np.abs(waves(n, 41, rng, 1)) * 1.7)
    h = .0150 * soft + .0075 * bend(fold, .035, 11)
    # Crumbs of three sizes: broken pieces with gaps between them, lying in drifts.
    churned = step(waves(n, 6, rng, 3), -.35, .5)
    for cells, high, share in ((26, .011, .52), (58, .0070, .45), (120, .0038, .40)):
        best, second, kind = spots(n, cells, rng)
        piece = step(second - best, .03, .34) * step(kind, share, share + .12) * (.5 + .7 * kind)
        h += high * bend(piece, .010, 40) * (.25 + .75 * churned)
    best, second, _ = spots(n, 22, rng)
    dry = step(waves(n, 3, rng, 2), .15, .6)
    crack = bend(step(second - best, .040, .006), .012, 40) * dry
    h -= .006 * crack
    trod = np.zeros((n, n))

    def wrapped(cx, cy, turn):
        dx, dy = (x - cx + n / 2) % n - n / 2, (y - cy + n / 2) % n - n / 2
        return (dx * np.cos(turn) + dy * np.sin(turn)) / px, (-dx * np.sin(turn) + dy * np.cos(turn)) / px

    ragged = waves(n, 34, rng, 4) * .16

    def stamp(cx, cy, turn, parts, deep, tread=0.0):
        nonlocal h, trod
        u, v = wrapped(cx, cy, turn)
        # Ellipses that melt into one sole.
        gap = -np.log(sum(np.exp(-5 * np.hypot((u - a) / ra, (v - b) / rb)) for a, b, ra, rb in parts)) / 5 + ragged
        floor, rim = step(gap, 1.08, .78), np.exp(-((gap - 1.22) / .17) ** 2)
        groove = tread * floor * (np.sin(u * 340) > .25) * (np.abs(v) < .030)
        h = h * (1 - .62 * floor) - deep * floor + deep * .30 * rim * (1 + ragged * 3) + groove * .004
        trod = np.maximum(trod, floor)

    boot = [(-.095, 0, .046, .036), (-.03, .004, .06, .026), (.045, 0, .072, .044), (.085, -.004, .05, .038)]
    for k in range(13):
        stamp(*rng.uniform(0, n, 2), rng.uniform(0, 6.3), boot, rng.uniform(.004, .010), .5 * float(k % 3 > 0))
    paw = [(0, 0, .030, .034), (.048, -.032, .015, .011), (.060, -.011, .016, .011), (.060, .013, .016, .011), (.046, .034, .015, .011)]
    for k in range(9):
        stamp(*rng.uniform(0, n, 2), rng.uniform(0, 6.3), paw, .008)
    for _ in range(4):  # crab tracks: two rows of pricks
        cx, cy, a = *rng.uniform(0, n, 2), rng.uniform(0, 6.3)
        for j in range(8):
            for side in (-1, 1):
                off = side * .09 + rng.normal(0, .008)
                stamp(cx + (j * .055 * np.cos(a) - off * np.sin(a)) * px, cy + (j * .055 * np.sin(a) + off * np.cos(a)) * px,
                      a + .5 * side, [(0, 0, .015, .006)], .005)
    h += .0011 * waves(n, 128, rng, 3, .7)
    level = (h - h.mean()) / h.std()
    tone = step(level, -2.0, 2.2)[..., None]
    color = srgb(76, 66, 56) * (1 - tone) + srgb(126, 113, 98) * tone
    color *= (1 + .18 * waves(n, 4, rng, 4) + .13 * waves(n, 150, rng, 2, .7))[..., None]
    grey = step(waves(n, 5, rng, 4), .05, .8)[..., None] * .55
    color = color * (1 - grey) + srgb(112, 104, 94) * (.65 + .45 * tone) * grey
    color *= (1 - .45 * crack - .10 * trod)[..., None]
    best, _, kind = spots(n, 34, rng)
    stone = step(best + bend(waves(n, 70, rng, 2), .004, 60) * .05, .06 + .20 * (kind - .90) * 10, .02) * (kind > .91)
    h += .006 * np.sqrt(stone)
    color = color * (1 - stone[..., None] * .85) + srgb(112, 103, 90) * (.6 + 4 * (kind[..., None] - .9)) * stone[..., None] * .85
    for k in range(330):  # straw trodden into the mud
        cx, cy, a, length = *rng.uniform(0, n, 2), rng.normal(.4, .9), rng.uniform(.02, .13) * (1 if k % 5 else 2.4)
        wide = rng.uniform(.0011, .0030)
        u, v = wrapped(cx, cy, a)
        v = v + rng.normal(0, .9) * u * u
        buried = step(level * .5 + rng.uniform(-.6, 1.4), -.2, .5)
        body = np.clip((wide - np.abs(v)) * px + .5, 0, 1) * (np.abs(u) < length / 2) * buried
        straw = [srgb(168, 136, 86), srgb(138, 106, 64), srgb(188, 160, 110), srgb(98, 76, 48)][k % 4] * rng.uniform(.6, 1.0)
        color = color * (1 - body[..., None]) + straw * (1.1 - .4 * np.clip(np.abs(v) / wide, 0, 1))[..., None] * body[..., None]
        h = h + body * .0030
    metre = h * px
    gx, gy = (np.roll(metre, -1, 1) - np.roll(metre, 1, 1)) / 2, (np.roll(metre, -1, 0) - np.roll(metre, 1, 0)) / 2
    normal = np.dstack([-gx, gy, np.ones_like(gx)])
    normal /= np.linalg.norm(normal, axis=2)[:, :, None]
    # Hollows keep less light, at two sizes.
    for reach, strength in ((4, 60), (13, 30)):
        around = sum(np.roll(h, (dy, dx), (0, 1)) for dy in (-reach, 0, reach) for dx in (-reach, 0, reach)) / 9
        color *= np.clip(1 - (around - h) * strength, .45, 1.25)[..., None]
    low, high = np.percentile(h, [.5, 99.5])
    return encode(color), np.dstack([normal[:, :, :2] * .5 + .5, np.clip((h - low) / (high - low), 0, 1)])
