"""Blender helpers for the floor 24 models: lofted surfaces, one painted atlas per GLB, baked AO."""
import math

import bpy
import bmesh
import numpy as np

rng = np.random.default_rng(24)


# ---------- geometry ----------

def spline(keys, count):
    """Smooth rows of control values. The first column is the curve parameter."""
    k = np.asarray(keys, float)
    t, p = k[:, 0], k[:, 1:]
    slope = np.gradient(p, t, axis=0) if len(t) > 2 else np.repeat((p[1:] - p[:-1]) / (t[1] - t[0]), 2, 0)
    q = np.linspace(t[0], t[-1], count)
    i = np.clip(np.searchsorted(t, q, "right") - 1, 0, len(t) - 2)
    h = (t[i + 1] - t[i])[:, None]
    s = (q[:, None] - t[i][:, None]) / h
    return ((1 + 2 * s) * (1 - s) ** 2 * p[i] + s * (1 - s) ** 2 * h * slope[i]
            + s * s * (3 - 2 * s) * p[i + 1] + s * s * (s - 1) * h * slope[i + 1])


def rings(keys, rows, cols, power=2.0, start=0.0, sweep=1.0):
    """Horizontal sections from (z, cx, cy, half width, front depth, back depth). Seam faces back (+Y)."""
    out = np.zeros((rows, cols, 3))
    zs = np.linspace(keys[0][0], keys[-1][0], rows)
    if keys[0][0] > keys[-1][0]:
        keys = keys[::-1]
        zs = zs[::-1]
        data = spline(keys, rows)[::-1]
        zs = np.linspace(keys[-1][0], keys[0][0], rows)
    else:
        data = spline(keys, rows)
    steps = cols if sweep == 1.0 else cols - 1
    a = math.pi / 2 + 2 * math.pi * (start + sweep * np.arange(cols) / steps)
    ca, sa = np.cos(a), np.sin(a)
    cx = np.sign(ca) * np.abs(ca) ** (2 / power)
    sy = np.sign(sa) * np.abs(sa) ** (2 / power)
    for r, (z, d) in enumerate(zip(zs, data)):
        out[r, :, 0] = d[0] + cx * d[2]
        out[r, :, 1] = d[1] + np.where(sy < 0, sy * d[3], sy * d[4])
        out[r, :, 2] = z
    return out


def tube(keys, rows, cols, flat=(1, 0, 0)):
    """Sections along a path of (t, x, y, z, radius A, radius B). Radius A follows `flat`."""
    data = spline(keys, rows)
    path, rad = data[:, :3], data[:, 3:]
    tangent = np.gradient(path, axis=0)
    tangent /= np.linalg.norm(tangent, axis=1)[:, None]
    a = 2 * math.pi * np.arange(cols) / cols
    out = np.zeros((rows, cols, 3))
    side = np.asarray(flat, float)
    for r in range(rows):
        side = side - tangent[r] * side.dot(tangent[r])
        side /= np.linalg.norm(side)
        up = np.cross(tangent[r], side)
        out[r] = path[r] + np.outer(np.cos(a) * rad[r, 0], side) + np.outer(np.sin(a) * rad[r, 1], up)
    return out


def normals(grid, closed):
    du = np.roll(grid, -1, 1) - np.roll(grid, 1, 1) if closed else np.gradient(grid, axis=1)
    n = np.cross(du, np.gradient(grid, axis=0))
    return n / np.maximum(np.linalg.norm(n, axis=2), 1e-9)[:, :, None]


class Model:
    """Collects surfaces into named objects that share one atlas and one material."""

    def __init__(self, name, size=2048, *, halve_color=False):
        self.halve_color = halve_color
        self.name, self.size, self.parts, self.rects = name, size, [], []
        self.at = np.zeros(3)

    def surface(self, grid, paint, px, node="Body", closed=True, caps=(True, True), thick=0.0,
                weight=None, facing=(0, -1, 0), keys=None):
        """paint(height, width) -> (rgb, bump, roughness, metal). Open sheets look towards `facing`.
        keys: {shape key name: moved grid}."""
        grid = np.asarray(grid, float) + self.at
        rows, cols, _ = grid.shape
        layers = [grid]
        if thick:
            layers.append(grid + normals(grid, closed) * thick)
        self.parts.append(dict(layers=layers, rows=rows, cols=cols, closed=closed, caps=caps, node=node,
                               weight=weight, facing=facing, keys=keys or {}, rect=len(self.rects)))
        self.rects.append(dict(paint=paint, w=int(px[0]), h=int(px[1])))

    def box(self, size, center, paint, px, node, bevel=.008, rot=None, weight=None):
        """A bevelled board. Long axis follows the paint's V direction."""
        s = np.asarray(size, float)
        axis = int(np.argmax(s))
        a, b = [i for i in range(3) if i != axis]
        ha, hb, hl = s[a] / 2, s[b] / 2, s[axis] / 2
        c = min(bevel, ha * .45, hb * .45)
        profile = [(-ha, -hb + c), (-ha + c, -hb), (ha - c, -hb), (ha, -hb + c),
                   (ha, hb - c), (ha - c, hb), (-ha + c, hb), (-ha, hb - c)]
        grid = np.zeros((4, 8, 3))
        for r, (l, inset) in enumerate([(-hl, c), (-hl + c, 0), (hl - c, 0), (hl, c)]):
            for j, (u, v) in enumerate(profile):
                grid[r, j, a] = u - math.copysign(min(inset, abs(u)), u)
                grid[r, j, b] = v - math.copysign(min(inset, abs(v)), v)
                grid[r, j, axis] = l
        if rot is not None:
            grid = grid @ np.asarray(rot, float).T
        self.surface(grid + np.asarray(center, float), paint, px, node, weight=weight)
        self.parts[-1]["flat"] = True

    def plate(self, outline, depth, center, paint, px, node, axis="x"):
        """Extrude an outline of (across, up) points. `axis` is the extrusion direction."""
        o = np.asarray(outline, float)
        mid = o.mean(0)
        grid = np.zeros((4, len(o), 3))
        for r, (d, k) in enumerate([(-depth / 2, .975), (-depth / 2 + .006, 1), (depth / 2 - .006, 1), (depth / 2, .975)]):
            p = mid + (o - mid) * k
            if axis == "x":
                grid[r] = np.stack([np.full(len(o), d), p[:, 0], p[:, 1]], 1)
            elif axis == "y":
                grid[r] = np.stack([p[:, 0], np.full(len(o), d), p[:, 1]], 1)
            else:
                grid[r] = np.stack([p[:, 0], p[:, 1], np.full(len(o), d)], 1)
        self.surface(grid + np.asarray(center, float), paint, px, node)
        self.parts[-1].update(flat=True, planar=axis)

    # ---------- atlas ----------

    def pack(self):
        pad, x, y, shelf = 6, 0, 0, 0
        for r in sorted(self.rects, key=lambda r: -r["h"]):
            if x + r["w"] + 2 * pad > self.size:
                x, y, shelf = 0, y + shelf, 0
            r["x"], r["y"] = x + pad, y + pad
            x += r["w"] + 2 * pad
            shelf = max(shelf, r["h"] + 2 * pad)
        if y + shelf > self.size:
            raise ValueError(f"{self.name}: atlas needs {y + shelf}px of {self.size}px")
        print(self.name, "atlas fill", round((y + shelf) / self.size, 2))
        color = np.ones((self.size, self.size, 4), np.float32)
        bump = np.zeros((self.size, self.size, 4), np.float32)
        orm = np.ones((self.size, self.size, 4), np.float32)
        color[:, :, :3] = .4
        bump[:, :] = (.5, .5, 1, 1)
        orm[:, :] = (1, .8, 0, 1)
        for r in self.rects:
            rgb, height, rough, metal = r["paint"](r["h"], r["w"])
            gy, gx = np.gradient(height)
            n = np.stack([-gx, -gy, np.ones_like(gx)], 2)
            n = n / np.linalg.norm(n, axis=2)[:, :, None] * .5 + .5
            wide = ((pad, pad), (pad, pad))
            where = (slice(r["y"] - pad, r["y"] + r["h"] + pad), slice(r["x"] - pad, r["x"] + r["w"] + pad))
            color[where][:, :, :3] = np.pad(np.clip(rgb, 0, 1), wide + ((0, 0),), "edge")
            bump[where][:, :, :3] = np.pad(n, wide + ((0, 0),), "edge")
            orm[where][:, :, 1] = np.pad(np.broadcast_to(rough, height.shape), wide, "edge")
            orm[where][:, :, 2] = np.pad(np.broadcast_to(metal, height.shape), wide, "edge")
        self.color, self.bump, self.orm = color, bump, orm

    # ---------- Blender objects ----------

    def build(self, origins=None, ao=.75, samples=48):
        self.pack()
        origins = origins or {}
        self.parked = []
        self.material = bpy.data.materials.new(self.name)
        self.material.use_nodes = True
        objects = {}
        for node in dict.fromkeys(p["node"] for p in self.parts):
            objects[node] = self._object(node, [p for p in self.parts if p["node"] == node],
                                         np.asarray(origins.get(node, (0, 0, 0)), float))
        shade = self._bake(list(objects.values()), samples)
        for mesh, face in self.parked:
            for loop in mesh.polygons[face].loop_indices:
                mesh.uv_layers[0].data[loop].uv.x -= 2
        self.color[:, :, :3] *= (1 - ao + ao * shade)[:, :, None]
        self._wire()
        return objects

    def _object(self, name, parts, origin):
        verts, faces, uvs, weights, smooth = [], [], [], [], []
        sheets = []
        shapes = {}
        self._origin = origin
        for p in parts:
            r, rows, cols = self.rects[p["rect"]], p["rows"], p["cols"]
            base = len(verts)
            faces_start = len(faces)
            span = cols if p["closed"] else cols - 1

            def uv(j, i):
                return ((r["x"] + r["w"] * j / span) / self.size, (r["y"] + r["h"] * i / (rows - 1)) / self.size)

            for layer in p["layers"]:
                verts.extend(layer.reshape(-1, 3))
            for key, moved in p["keys"].items():
                shapes.setdefault(key, []).append((base, np.asarray(moved).reshape(-1, 3)))
            if p["weight"]:
                for layer in p["layers"]:
                    weights.extend(p["weight"](v) for v in layer.reshape(-1, 3))
            else:
                weights.extend([None] * (len(verts) - base))
            count = rows * cols
            for k in range(len(p["layers"])):
                o = base + k * count
                first = len(faces)
                for i in range(rows - 1):
                    for j in range(span):
                        n = (j + 1) % cols
                        q = [o + i * cols + j, o + i * cols + n, o + (i + 1) * cols + n, o + (i + 1) * cols + j]
                        t = [uv(j, i), uv(j + 1, i), uv(j + 1, i + 1), uv(j, i + 1)]
                        faces.append(q[::-1] if k else q)
                        uvs.append(t[::-1] if k else t)
                if len(p["layers"]) == 2:
                    sheets.append((p, k, first, len(faces)))
            if len(p["layers"]) == 2:
                border = [((i, j), (i, j + 1)) for i in (0, rows - 1) for j in range(span)]
                if not p["closed"]:
                    border += [((i, j), (i + 1, j)) for j in (0, cols - 1) for i in range(rows - 1)]
                for (i, j), (i2, j2) in border:
                    a, b = base + i * cols + j % cols, base + i2 * cols + j2 % cols
                    faces.append([a, b, b + count, a + count])
                    uvs.append([uv(j, i), uv(j2, i2), uv(j2, i2), uv(j, i)])
            elif p["closed"]:
                for end, i in enumerate((0, rows - 1)):
                    if not p["caps"][end]:
                        continue
                    ring = [base + i * cols + j for j in range(cols)]
                    if p.get("planar"):
                        flat = p["layers"][0][i]
                        ax = {"x": (1, 2), "y": (0, 2), "z": (0, 1)}[p["planar"]]
                        f = (flat - flat.min(0)) / np.maximum(np.ptp(flat, 0), 1e-6)
                        faces.append(ring)
                        uvs.append([((r["x"] + r["w"] * q[ax[0]]) / self.size, (r["y"] + r["h"] * q[ax[1]]) / self.size) for q in f])
                        continue
                    c = len(verts)
                    verts.append(np.mean([verts[v] for v in ring], 0))
                    weights.append(p["weight"](verts[-1]) if p["weight"] else None)
                    for j in range(cols):
                        faces.append([ring[j], ring[(j + 1) % cols], c])
                        uvs.append([uv(j, i), uv(j + 1, i), uv(j + .5, i)])
            smooth += [not p.get("flat")] * (len(faces) - faces_start)
            if not p["closed"] and len(p["layers"]) == 1:
                a, b, c = (np.asarray(verts[v]) for v in faces[faces_start][:3])
                if np.cross(b - a, c - a).dot(p["facing"]) < 0:
                    for f in range(faces_start, len(faces)):
                        faces[f], uvs[f] = faces[f][::-1], uvs[f][::-1]

        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([tuple(v - origin) for v in verts], [], faces)
        layer = mesh.uv_layers.new(name="UVMap")
        layer.data.foreach_set("uv", np.array([c for f in uvs for c in f], float).ravel())
        mesh.polygons.foreach_set("use_smooth", smooth)
        mesh.materials.append(self.material)
        bm = bmesh.new()
        bm.from_mesh(mesh)
        seen, closed_faces = set(), []
        for f in bm.faces:
            if f.index in seen:
                continue
            stack, island = [f], []
            seen.add(f.index)
            while stack:
                g = stack.pop()
                island.append(g)
                for e in g.edges:
                    for h in e.link_faces:
                        if h.index not in seen:
                            seen.add(h.index)
                            stack.append(h)
            if all(e.is_manifold for g in island for e in g.edges):
                closed_faces += island
        bmesh.ops.recalc_face_normals(bm, faces=closed_faces)
        bm.to_mesh(mesh)
        bm.free()
        self._park_linings(mesh, sheets)
        obj = bpy.data.objects.new(name, mesh)
        obj.location = origin
        bpy.context.scene.collection.objects.link(obj)
        if any(weights):
            groups = {}
            for i, w in enumerate(weights):
                total = sum((w or {}).values())
                for bone, value in (w or {}).items():
                    if value > 1e-3:
                        g = groups.get(bone) or groups.setdefault(bone, obj.vertex_groups.new(name=bone))
                        g.add([i], value / total, "REPLACE")
        if shapes:
            obj.shape_key_add(name="Basis")
            for key, moves in shapes.items():
                block = obj.shape_key_add(name=key)
                for start, moved in moves:
                    for i, co in enumerate(moved):
                        block.data[start + i].co = co - origin
        return obj

    def _park_linings(self, mesh, sheets):
        """Both sides of thick cloth share texels. Move the lining off the image so only the visible side is baked."""
        facing = {}
        for p, k, first, last in sheets:
            middle = p["layers"][0].mean((0, 1))
            score = 0.0
            for face in mesh.polygons[first:last]:
                away = np.array(p["facing"]) if not p["closed"] else np.array(face.center) + self._origin - middle
                score += float(np.dot(face.normal, away)) * face.area
            facing.setdefault(id(p), []).append((score, first, last))
        for sides in facing.values():
            _, first, last = min(sides)
            for face in mesh.polygons[first:last]:
                for loop in face.loop_indices:
                    mesh.uv_layers[0].data[loop].uv.x += 2
                self.parked.append((mesh, face.index))

    def _image(self, name, pixels, data):
        image = bpy.data.images.new(name, self.size, self.size, alpha=False)
        if data:
            image.colorspace_settings.name = "Non-Color"
        image.pixels.foreach_set(pixels.astype(np.float32).ravel())
        image.update()
        if data or self.halve_color:
            image.scale(self.size // 2, self.size // 2)
        image.pack()
        return image

    def _bake(self, objects, samples):
        scene = bpy.context.scene
        scene.render.engine = "CYCLES"
        scene.cycles.device = "CPU"
        scene.cycles.samples = samples
        scene.world = scene.world or bpy.data.worlds.new("World")
        scene.world.light_settings.distance = .35
        image = bpy.data.images.new(self.name + " AO", self.size, self.size, alpha=False)
        image.colorspace_settings.name = "Non-Color"
        tree = self.material.node_tree
        node = tree.nodes.new("ShaderNodeTexImage")
        node.image = image
        tree.nodes.active = node
        bpy.ops.object.select_all(action="DESELECT")
        for o in objects:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objects[0]
        bpy.ops.object.bake(type="AO", margin=6, use_clear=True)
        out = np.empty(self.size * self.size * 4, np.float32)
        image.pixels.foreach_get(out)
        tree.nodes.remove(node)
        shade = out.reshape(self.size, self.size, 4)[:, :, 0]
        return np.clip(shade * 1.15, .15, 1)

    def _wire(self):
        tree = self.material.node_tree
        shader = tree.nodes["Principled BSDF"]

        def texture(name, pixels, data):
            node = tree.nodes.new("ShaderNodeTexImage")
            node.image = self._image(self.name + " " + name, pixels, data)
            return node

        tree.links.new(texture("color", self.color, False).outputs[0], shader.inputs["Base Color"])
        split = tree.nodes.new("ShaderNodeSeparateColor")
        tree.links.new(texture("surface", self.orm, True).outputs[0], split.inputs[0])
        tree.links.new(split.outputs["Green"], shader.inputs["Roughness"])
        tree.links.new(split.outputs["Blue"], shader.inputs["Metallic"])
        bump = tree.nodes.new("ShaderNodeNormalMap")
        tree.links.new(texture("normal", self.bump, True).outputs[0], bump.inputs["Color"])
        tree.links.new(bump.outputs[0], shader.inputs["Normal"])


# ---------- paint ----------

def rgb(code):
    return np.array([v / 255 for v in bytes.fromhex(code)])


def noise(h, w, fx, fy, octaves=4):
    out, amp, total = np.zeros((h, w)), 1.0, 0.0
    for _ in range(octaves):
        gx, gy = max(1, int(fx)), max(1, int(fy))
        g = rng.random((gy + 1, gx + 1))
        g[:, -1] = g[:, 0]
        y, x = np.linspace(0, gy, h, endpoint=False), np.linspace(0, gx, w, endpoint=False)
        yi, xi = y.astype(int), x.astype(int)
        ty, tx = (y - yi)[:, None], (x - xi)[None]
        ty, tx = ty * ty * (3 - 2 * ty), tx * tx * (3 - 2 * tx)
        out += amp * ((g[yi][:, xi] * (1 - tx) + g[yi][:, xi + 1] * tx) * (1 - ty)
                      + (g[yi + 1][:, xi] * (1 - tx) + g[yi + 1][:, xi + 1] * tx) * ty)
        total += amp
        amp *= .5
        fx, fy = min(fx * 2, w / 2), min(fy * 2, h / 2)
    return out / total


def tint(color, shade):
    return np.clip(color * shade[:, :, None], 0, 1)


def weave(h, w):
    y, x = np.mgrid[:h, :w]
    return (np.sin(x * math.pi / 2) * np.sin(y * math.pi / 2)) * .12


def cloth(color, wear=.16, rough=.9, hem=None, dots=None):
    def paint(h, w):
        n = noise(h, w, 6, 6)
        out = tint(rgb(color), .93 + wear * (n * 2 - 1)) * np.ones((h, w, 1))
        if dots:
            y, x = np.mgrid[:h, :w]
            s = dots[1]
            row = (y // s) % 2
            d = np.hypot((x + row * s / 2) % s - s / 2, y % s - s / 2)
            out = np.where((d < s * .2)[:, :, None], tint(rgb(dots[0]), .9 + .2 * n), out)
        if hem:
            edge = np.arange(h) < max(3, h * hem[1])
            out[edge] = tint(rgb(hem[0]), .9 + .2 * n)[edge]
        return out, weave(h, w) + n * 1.2, rough, 0
    return paint


def stripes(a, b, count, slant=0.0, duty=.5):
    def paint(h, w):
        y, x = np.mgrid[:h, :w]
        f = (x / w * count + y / h * slant) % 1
        edge = np.clip(np.minimum(np.abs(f - 0), np.minimum(np.abs(f - duty), np.abs(f - 1))) * w / count, 0, 1)
        mix = np.where(f < duty, .5 + edge / 2, .5 - edge / 2)[:, :, None]
        n = noise(h, w, 8, 8)
        out = tint(rgb(a), .88 + .2 * n) * mix + tint(rgb(b), .9 + .18 * n) * (1 - mix)
        return out, weave(h, w) + n, .92, 0
    return paint


def plain(color, rough=.55, metal=0.0, grain=.06, bump=.2):
    def paint(h, w):
        n = noise(h, w, 5, 5)
        return tint(rgb(color), 1 + grain * (n * 2 - 1)) * np.ones((h, w, 1)), n * bump, rough, metal
    return paint


def leather(color):
    def paint(h, w):
        n, fine = noise(h, w, 4, 4), noise(h, w, w / 6, h / 6, 2)
        return tint(rgb(color), .78 + .42 * n) * np.ones((h, w, 1)), fine * 1.4, .5 + .25 * n, 0
    return paint


def hair(color, light):
    def paint(h, w):
        strand = noise(h, w, w / 5, 2, 3)
        shine = np.exp(-((np.linspace(0, 1, h) - .62) / .12) ** 2)[:, None] * .35
        mix = np.clip((strand - .35) * 1.1 + shine, 0, 1)[:, :, None]
        return rgb(color) * (1 - mix) + rgb(light) * mix, strand * 2.2, .5, 0
    return paint


def wood(color, dark, planks=1, age=.3):
    """Grain runs along V. `planks` adds seams along the grain."""
    def paint(h, w):
        wave = noise(h, w, 3, 2, 3)
        x = np.linspace(0, 1, w)[None]
        ring = .5 + .5 * np.sin((x * 5 * max(1, planks) + wave * 3.2) * 2 * math.pi)
        fiber = noise(h, w, w / 3, 3, 2)
        mix = np.clip(.18 + .38 * ring * fiber + .5 * (fiber - .45), 0, 1)[:, :, None]
        out = rgb(color) * (1 - mix) + rgb(dark) * mix
        height = fiber * 1.8
        if planks > 1:
            f = (x * planks) % 1
            tone = .88 + .24 * rng.random(planks)[(x * planks).astype(int) % planks]
            seam = np.minimum(f, 1 - f) * w / planks < 1.8
            out = out * np.where(seam, .3, tone)[:, :, None]
            height = height - 3 * seam
        grey = noise(h, w, 4, 3)[:, :, None] * age
        return out * (1 - grey) + grey * np.array([.46, .45, .42]), height, .82, 0
    return paint


def turn(paint):
    """Run the grain along U."""
    def turned(h, w):
        color, height, rough, met = paint(w, h)
        return color.transpose(1, 0, 2), height.T, rough.T if np.ndim(rough) else rough, met
    return turned


def metal(color, patina, amount=.35, rough=.42):
    def paint(h, w):
        n = noise(h, w, 6, 6, 5)
        m = np.clip((n - .5) * 4 + amount, 0, 1)
        out = rgb(color) * (1 - m[:, :, None]) + rgb(patina) * m[:, :, None]
        return out * np.ones((h, w, 1)), n * 1.5, rough + .4 * m, 1 - .7 * m
    return paint


def rope(color="C9A873"):
    def paint(h, w):
        y, x = np.mgrid[:h, :w]
        twist = np.sin((x / w * 2 + y / w * 1.1) * 2 * math.pi)
        n = noise(h, w, w / 3, h / 6, 2)
        return tint(rgb(color), .72 + .18 * twist + .2 * n), twist * 2.4, .95, 0
    return paint


def export(path, animations=False, extras=False):
    """extras: write custom properties as glTF extras."""
    bpy.ops.export_scene.gltf(filepath=str(path), export_format="GLB", export_apply=not animations, export_extras=extras,
                              export_animations=animations, export_animation_mode="ACTIONS",
                              export_image_format="WEBP", export_image_quality=82, export_skins=True,
                              export_morph=True, export_morph_normal=False, export_tangents=False,
                              export_yup=True)
