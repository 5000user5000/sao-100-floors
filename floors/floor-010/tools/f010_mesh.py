"""Mesh-building helpers for the Floor 10 Blender models (Blender 4.3, Z-up).

All builders append geometry into one bmesh per model, tagging faces with a
material slot and writing UVs (box projection by default, cylindrical for
culms / lathes). Coordinates are metres, Z up; the exporter converts to glTF Y-up.
"""
import math
import bmesh
from mathutils import Vector, Matrix


class MB:
    def __init__(self):
        self.bm = bmesh.new()
        self.uv = self.bm.loops.layers.uv.new("UVMap")
        self.slots = []

    # ------------------------------------------------------------ materials
    def mi(self, mat):
        if mat not in self.slots:
            self.slots.append(mat)
        return self.slots.index(mat)

    def _tag(self, faces, mat, uvmode="box", scale=1.0, axis=None, uoff=0.0):
        idx = self.mi(mat)
        for f in faces:
            f.material_index = idx
            f.smooth = True
        if uvmode == "box":
            self.uv_box(faces, scale, uoff)
        elif uvmode == "cyl":
            self.uv_cyl(faces, scale, axis)
        elif uvmode == "none":
            pass

    # ------------------------------------------------------------ UV
    def uv_box(self, faces, scale=1.0, uoff=0.0):
        for f in faces:
            n = f.normal
            ax = max(range(3), key=lambda i: abs(n[i]))
            for lp in f.loops:
                co = lp.vert.co
                if ax == 2:
                    u, v = co.x, co.y
                elif ax == 0:
                    u, v = co.y, co.z
                else:
                    u, v = co.x, co.z
                lp[self.uv].uv = (u / scale + uoff, v / scale)

    def uv_cyl(self, faces, scale=1.0, axis=None):
        """Cylindrical projection around a vertical axis (axis = (cx, cy))."""
        cx, cy = axis if axis else (0.0, 0.0)
        for f in faces:
            angs = []
            for lp in f.loops:
                co = lp.vert.co
                angs.append(math.atan2(co.y - cy, co.x - cx))
            # unwrap seam
            if angs and max(angs) - min(angs) > math.pi:
                angs = [a + 2 * math.pi if a < 0 else a for a in angs]
            cap = abs(f.normal.z) > 0.7
            for lp, a in zip(f.loops, angs):
                co = lp.vert.co
                if cap:
                    lp[self.uv].uv = (co.x / scale, co.y / scale)
                else:
                    r = math.hypot(co.x - cx, co.y - cy)
                    lp[self.uv].uv = (a * max(r, 0.05) / scale * 2.0, co.z / scale)

    def uv_planar_faces(self, faces, scale=1.0):
        """Per-face planar projection using the face's own tangent frame."""
        for f in faces:
            n = f.normal.normalized()
            t = f.loops[0].vert.co - f.loops[-1].vert.co
            if t.length < 1e-6:
                t = Vector((1, 0, 0))
            t = (t - n * t.dot(n))
            if t.length < 1e-6:
                t = n.orthogonal()
            t.normalize()
            b = n.cross(t)
            o = f.loops[0].vert.co
            for lp in f.loops:
                d = lp.vert.co - o
                lp[self.uv].uv = (d.dot(t) / scale, d.dot(b) / scale)

    # ------------------------------------------------------------ transforms
    @staticmethod
    def _mat(loc=(0, 0, 0), rot=(0, 0, 0), scale=None):
        m = Matrix.Translation(Vector(loc))
        for ang, ax in zip(rot, "XYZ"):
            if ang:
                m = m @ Matrix.Rotation(ang, 4, ax)
        if scale is not None:
            m = m @ Matrix.Diagonal(Vector((*scale, 1.0)))
        return m

    def _new_faces_from(self, before_faces):
        self.bm.faces.ensure_lookup_table()
        return [f for f in self.bm.faces if f not in before_faces]

    # ------------------------------------------------------------ primitives
    def box(self, center, size, mat, rot=(0, 0, 0), uv=1.0, bevel=0.0):
        before = set(self.bm.faces)
        res = bmesh.ops.create_cube(self.bm, size=1.0)
        verts = res["verts"]
        m = self._mat(center, rot, size)
        bmesh.ops.transform(self.bm, matrix=m, verts=verts)
        if bevel > 0:
            edges = list({e for v in verts for e in v.link_edges})
            bmesh.ops.bevel(self.bm, geom=verts + edges, offset=bevel, segments=2, affect='EDGES', profile=0.7)
        faces = self._new_faces_from(before)
        self._tag(faces, mat, "box", uv)
        return faces

    def cylinder(self, p0, p1, r0, r1, mat, segs=16, caps=True, uv=1.0, smooth=True):
        p0 = Vector(p0); p1 = Vector(p1)
        d = p1 - p0
        L = d.length
        before = set(self.bm.faces)
        res = bmesh.ops.create_cone(self.bm, cap_ends=caps, cap_tris=False, segments=segs,
                                    radius1=r0, radius2=r1, depth=L)
        verts = res["verts"]
        z = d.normalized()
        rot = Vector((0, 0, 1)).rotation_difference(z).to_matrix().to_4x4()
        m = Matrix.Translation((p0 + p1) / 2) @ rot
        bmesh.ops.transform(self.bm, matrix=m, verts=verts)
        faces = self._new_faces_from(before)
        self._tag(faces, mat, "none")
        self.uv_cyl_axis(faces, p0, z, uv)
        if not smooth:
            for f in faces:
                f.smooth = False
        return faces

    def uv_cyl_axis(self, faces, origin, axis, scale):
        axis = axis.normalized()
        ref = axis.orthogonal().normalized()
        ref2 = axis.cross(ref)
        for f in faces:
            angs = []; hs = []
            for lp in f.loops:
                d = lp.vert.co - origin
                h = d.dot(axis)
                rad = d - axis * h
                angs.append(math.atan2(rad.dot(ref2), rad.dot(ref)))
                hs.append(h)
            if angs and max(angs) - min(angs) > math.pi:
                angs = [a + 2 * math.pi if a < 0 else a for a in angs]
            cap = abs(f.normal.dot(axis)) > 0.7
            for lp, a, h in zip(f.loops, angs, hs):
                if cap:
                    d = lp.vert.co - origin
                    lp[self.uv].uv = (d.dot(ref) / scale, d.dot(ref2) / scale)
                else:
                    lp[self.uv].uv = (a * 0.3 / scale * 2.0, h / scale)

    def sphere(self, center, radius, mat, seg=16, rings=10, scale=(1, 1, 1), rot=(0, 0, 0), uv=1.0):
        before = set(self.bm.faces)
        res = bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=rings, radius=radius)
        verts = res["verts"]
        bmesh.ops.transform(self.bm, matrix=self._mat(center, rot, scale), verts=verts)
        faces = self._new_faces_from(before)
        self._tag(faces, mat, "box", uv)
        return faces

    def lathe(self, profile, mat, center=(0, 0, 0), segs=24, uv=1.0, rot_z=0.0):
        """Revolve a (radius, z) profile around Z. Open profile -> surface of revolution (closed solid if ends on axis)."""
        cx, cy, cz = center
        rings = []
        for r, z in profile:
            ring = []
            if r < 1e-5:
                ring = [self.bm.verts.new((cx, cy, cz + z))]
            else:
                for i in range(segs):
                    a = 2 * math.pi * i / segs + rot_z
                    ring.append(self.bm.verts.new((cx + r * math.cos(a), cy + r * math.sin(a), cz + z)))
            rings.append(ring)
        faces = []
        for k in range(len(rings) - 1):
            a, b = rings[k], rings[k + 1]
            for i in range(segs):
                j = (i + 1) % segs
                try:
                    if len(a) == 1 and len(b) > 1:
                        faces.append(self.bm.faces.new((a[0], b[j], b[i])))
                    elif len(b) == 1 and len(a) > 1:
                        faces.append(self.bm.faces.new((a[i], a[j], b[0])))
                    elif len(a) > 1 and len(b) > 1:
                        faces.append(self.bm.faces.new((a[i], a[j], b[j], b[i])))
                except ValueError:
                    pass
        bmesh.ops.recalc_face_normals(self.bm, faces=faces)
        self._tag(faces, mat, "none")
        self.uv_cyl(faces, uv, (cx, cy))
        return faces

    def tube(self, points, radii, mat, segs=8, uv=1.0, cap=True, up=Vector((0, 0, 1))):
        """Sweep a circle along a polyline (list of Vector). radii per point."""
        pts = [Vector(p) for p in points]
        rings = []
        prev_n = None
        for k, p in enumerate(pts):
            if k == 0:
                t = pts[1] - pts[0]
            elif k == len(pts) - 1:
                t = pts[-1] - pts[-2]
            else:
                t = pts[k + 1] - pts[k - 1]
            t.normalize()
            if prev_n is None:
                n = t.orthogonal().normalized()
            else:
                n = prev_n - t * prev_n.dot(t)
                if n.length < 1e-6:
                    n = t.orthogonal()
                n.normalize()
            prev_n = n
            b = t.cross(n)
            r = radii[k]
            ring = []
            for i in range(segs):
                a = 2 * math.pi * i / segs
                ring.append(self.bm.verts.new(p + n * (math.cos(a) * r) + b * (math.sin(a) * r)))
            rings.append(ring)
        faces = []
        dist = [0.0]
        for k in range(1, len(pts)):
            dist.append(dist[-1] + (pts[k] - pts[k - 1]).length)
        uvs = {}
        for k in range(len(rings) - 1):
            for i in range(segs):
                j = (i + 1) % segs
                f = self.bm.faces.new((rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]))
                faces.append(f)
                uvs[f] = (k, i)
        if cap:
            try:
                faces.append(self.bm.faces.new(list(reversed(rings[0]))))
                faces.append(self.bm.faces.new(rings[-1]))
            except ValueError:
                pass
        bmesh.ops.recalc_face_normals(self.bm, faces=faces)
        idx = self.mi(mat)
        for f in faces:
            f.material_index = idx
            f.smooth = True
            if f in uvs:
                k, i = uvs[f]
                coords = [(i / segs, dist[k]), ((i + 1) / segs, dist[k]), ((i + 1) / segs, dist[k + 1]), (i / segs, dist[k + 1])]
                for lp, (uu, vv) in zip(f.loops, coords):
                    lp[self.uv].uv = (uu * 0.5 / uv, vv / uv)
            else:
                for lp in f.loops:
                    lp[self.uv].uv = (lp.vert.co.x / uv, lp.vert.co.y / uv)
        return faces

    def prism(self, poly_xz, y0, y1, mat, uv=1.0, offset=(0, 0, 0)):
        """Extrude a polygon given in XZ along Y from y0 to y1 (for gables, brackets)."""
        ox, oy, oz = offset
        a = [self.bm.verts.new((ox + x, oy + y0, oz + z)) for x, z in poly_xz]
        b = [self.bm.verts.new((ox + x, oy + y1, oz + z)) for x, z in poly_xz]
        faces = [self.bm.faces.new(list(reversed(a))), self.bm.faces.new(b)]
        n = len(poly_xz)
        for i in range(n):
            j = (i + 1) % n
            faces.append(self.bm.faces.new((a[i], a[j], b[j], b[i])))
        bmesh.ops.recalc_face_normals(self.bm, faces=faces)
        self._tag(faces, mat, "box", uv)
        return faces

    def grid_surface(self, fn, nu, nv, mat, thickness=0.0, uv=1.0, flip=False):
        """Surface from fn(i,j)->Vector, i in 0..nu, j in 0..nv. Optional solidify downward."""
        top = [[self.bm.verts.new(fn(i, j)) for j in range(nv + 1)] for i in range(nu + 1)]
        faces = []
        for i in range(nu):
            for j in range(nv):
                vs = (top[i][j], top[i + 1][j], top[i + 1][j + 1], top[i][j + 1])
                faces.append(self.bm.faces.new(tuple(reversed(vs)) if flip else vs))
        if thickness > 0:
            bot = [[self.bm.verts.new(fn(i, j) - Vector((0, 0, thickness))) for j in range(nv + 1)] for i in range(nu + 1)]
            for i in range(nu):
                for j in range(nv):
                    vs = (bot[i][j], bot[i + 1][j], bot[i + 1][j + 1], bot[i][j + 1])
                    faces.append(self.bm.faces.new(vs if flip else tuple(reversed(vs))))
            # rim
            border = []
            for i in range(nu):
                border.append(((i, 0), (i + 1, 0)))
                border.append(((i, nv), (i + 1, nv)))
            for j in range(nv):
                border.append(((0, j), (0, j + 1)))
                border.append(((nu, j), (nu, j + 1)))
            for (i0, j0), (i1, j1) in border:
                try:
                    faces.append(self.bm.faces.new((top[i0][j0], top[i1][j1], bot[i1][j1], bot[i0][j0])))
                except ValueError:
                    pass
        bmesh.ops.recalc_face_normals(self.bm, faces=faces)
        self._tag(faces, mat, "box", uv)
        return faces

    def leaf_card(self, base, direction, width, length, mat, roll=0.0, bend=0.25):
        """A curved textured card (2x3 quads) whose UV covers the whole leaf texture."""
        base = Vector(base)
        d = Vector(direction).normalized()
        side = d.cross(Vector((0, 0, 1)))
        if side.length < 1e-4:
            side = Vector((1, 0, 0))
        side.normalize()
        side = Matrix.Rotation(roll, 3, d) @ side
        nrm = side.cross(d).normalized()
        nu, nv = 2, 3
        verts = [[None] * (nv + 1) for _ in range(nu + 1)]
        for i in range(nu + 1):
            for j in range(nv + 1):
                s = (i / nu - 0.5) * width
                t = j / nv
                p = base + d * (t * length) + side * s - nrm * (bend * length * t * t) * 0.5
                # narrow the card toward the tip slightly
                verts[i][j] = self.bm.verts.new(p)
        faces = []
        uvc = {}
        for i in range(nu):
            for j in range(nv):
                f = self.bm.faces.new((verts[i][j], verts[i + 1][j], verts[i + 1][j + 1], verts[i][j + 1]))
                faces.append(f)
                uvc[f] = [(i / nu, j / nv), ((i + 1) / nu, j / nv), ((i + 1) / nu, (j + 1) / nv), (i / nu, (j + 1) / nv)]
        idx = self.mi(mat)
        for f in faces:
            f.material_index = idx
            f.smooth = True
            for lp, c in zip(f.loops, uvc[f]):
                lp[self.uv].uv = c
        return faces

    # ------------------------------------------------------------ roofs
    def hip_roof(self, cx, cy, z0, w, d, h, mat, ridge_ratio=0.45, flare=0.35, nu=14, nv=10,
                 thickness=0.12, uv=1.6, ridge_axis="x"):
        """Curved hip roof (寄棟) with upswept eaves. w along X, d along Y."""
        if ridge_axis == "y":
            w, d = d, w

        def surf(s, t, side):
            # s in [-1,1] along ridge axis, t in [0,1] ridge->eave
            half_r = ridge_ratio
            xs = s * (half_r + (1 - half_r) * t) * (w / 2)
            ye = t * (d / 2)
            prof = (1 - t) ** 1.55
            z = z0 + h * prof + flare * h * 0.22 * (t ** 6)
            # corner lift
            corner = (abs(s) ** 6) * (t ** 4)
            z += flare * h * 0.35 * corner
            return xs, side * ye, z

        def make(side):
            def fn(i, j):
                s = -1 + 2 * i / nu
                t = j / nv
                x, y, z = surf(s, t, side)
                if ridge_axis == "y":
                    x, y = y, x
                return Vector((cx + x, cy + y, z))
            self.grid_surface(fn, nu, nv, mat, thickness, uv, flip=(side < 0))

        make(1)
        make(-1)
        # hip ends (the triangular slopes at both ends of the ridge)
        for end in (-1, 1):
            def fn(i, j, end=end):
                s = -1 + 2 * i / nu
                t = j / nv
                half_r = ridge_ratio
                xe = end * (half_r + (1 - half_r) * t) * (w / 2) + end * 0.0
                # x from ridge end outward
                xr = end * half_r * (w / 2)
                x = xr + (end * (w / 2) - xr) * t
                y = s * t * (d / 2)
                prof = (1 - t) ** 1.55
                z = z0 + h * prof + flare * h * 0.22 * (t ** 6)
                corner = (abs(s) ** 6) * (t ** 4)
                z += flare * h * 0.35 * corner
                if ridge_axis == "y":
                    x, y = y, x
                return Vector((cx + x, cy + y, z))
            self.grid_surface(fn, nu, nv, mat, thickness, uv, flip=(end > 0) if ridge_axis == "x" else (end < 0))

    def gable_roof(self, cx, cy, z0, w, d, h, mat, flare=0.35, nu=12, nv=8, thickness=0.12, uv=1.6,
                   overhang_gable=0.0):
        """Curved gable roof (切妻): ridge along X, slopes toward +-Y."""
        for side in (-1, 1):
            def fn(i, j, side=side):
                x = (-0.5 + i / nu) * w
                t = j / nv
                y = side * t * (d / 2)
                z = z0 + h * (1 - t) ** 1.5 + flare * h * 0.2 * t ** 6
                return Vector((cx + x, cy + y, z))
            self.grid_surface(fn, nu, nv, mat, thickness, uv, flip=(side < 0))

    def ridge_cap(self, cx, cy, z, length, mat, width=0.35, height=0.28, axis="x"):
        if axis == "x":
            self.box((cx, cy, z + height / 2), (length, width, height), mat, uv=1.0, bevel=0.03)
        else:
            self.box((cx, cy, z + height / 2), (width, length, height), mat, uv=1.0, bevel=0.03)

    # ------------------------------------------------------------ finish
    def to_object(self, name, materials_factory, sharp_angle=40.0):
        import bpy
        bm = self.bm
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bm.normal_update()
        lim = math.radians(sharp_angle)
        for e in bm.edges:
            if len(e.link_faces) == 2:
                try:
                    if e.calc_face_angle() > lim:
                        e.smooth = False
                except ValueError:
                    pass
            else:
                e.smooth = False
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        for m in self.slots:
            me.materials.append(materials_factory(m))
        obj = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(obj)
        for p in me.polygons:
            p.use_smooth = True
        return obj
