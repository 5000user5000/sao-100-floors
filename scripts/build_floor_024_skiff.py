"""Run with blender -b --factory-startup --python-exit-code 1 -P scripts/build_floor_024_skiff.py"""
from pathlib import Path
import sys

import bpy
import bmesh
from mathutils import Vector


if not bpy.app.background:
    raise RuntimeError("Use a separate background Blender process")

root = Path(__file__).resolve().parents[1]
out = root / "docs/demos/floor-024/skiff.glb"
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
palette = []
for name, color in [
    ("Tar", "233847"), ("Cedar", "A65334"), ("Amber", "E8AC61"),
    ("Lake blue", "127581"), ("Oak", "74402C"), ("Linen", "F9E3B0")
]:
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = [
        (v / 255) ** 2.2 for v in bytes.fromhex(color)
    ] + [1]
    shader.inputs["Roughness"].default_value = .58
    palette.append(mat)

vertices, faces, colors = [], [], []


def sweep(rings, paint):
    """Closed cross-sections along local X. Waterline is Z=0."""
    n = len(paint)
    start = len(vertices)
    for i, ring in enumerate(rings):
        assert len(ring) == n
        vertices.extend(ring)
        if i:
            base = start + (i - 1) * n
            for j, color in enumerate(paint):
                a, b = base + j, base + (j + 1) % n
                faces.append((a, b, b+n, a+n))
                colors.append(color)
    faces.extend([tuple(range(start, start+n)), tuple(range(len(vertices)-n, len(vertices)))])
    colors.extend([1, 1])


# Stem rises towards the bow. The narrow blue stripe sits under the gunwale.
stations = [(-1.9,.39,.16), (-1.5,.58,.08), (-.8,.69,.02), (0,.72,0),
            (.8,.64,.025), (1.4,.45,.11), (1.85,.19,.24), (2,.065,.34)]
rings = []
for x, w, rise in stations:
    side = [(w*.52,-.22), (w*.8,-.025), (w*.91,.18), (w,.36),
            (w,.40), (w+.022,.4), (w+.022,.46), (w-.053,.46),
            (w-.053,.38), (w*.68,.005), (w*.46,-.10)]
    rings.append([(x, y, z+rise) for y,z in side + [(-y,z) for y,z in reversed(side)]])
bands = [0,1,3,5,2,2,2,2,1,4]
sweep(rings, bands + [4] + bands[::-1] + [0])


def board(x, y, z, length, width, height, color):
    sweep([[(x+i*length/2, y+j*width/2, z+k*height/2)
            for j,k in [(-1,-1),(1,-1),(1,1),(-1,1)]] for i in [-1,1]], [color]*4)


for y in range(-2,3):
    board(0,y*.142,.035,2.5,.136,.06,1 if y%2 else 4)
for x, width in [(-1.18,1.13), (0,1.30), (1.06,.99)]:
    board(x,0,.32,.32,width,.06,2)
    for y in [-.28,.28]:
        board(x,y,.18,.16,.06,.25,4)
for x in [-.30, .30]:
    board(-.6+x*.78,0,.21,.035,.54,.29,4)
board(-.6,0,.2,.45,.50,.26,1)
for z in [.11,.28]:
    board(-.6,0,z,.52,.54,.045,2)

mesh = bpy.data.meshes.new("Dawn skiff")
mesh.from_pydata(vertices, [], faces)
for mat in palette:
    mesh.materials.append(mat)
for face, color in zip(mesh.polygons, colors, strict=True):
    face.material_index = color
bm = bmesh.new()
bm.from_mesh(mesh)
bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
assert all(e.is_manifold for e in bm.edges)
bm.to_mesh(mesh)
bm.free()
boat = bpy.data.objects.new("Dawn skiff", mesh)
scene.collection.objects.link(boat)
boat.select_set(True)
bpy.context.view_layer.objects.active = boat
bevel = boat.modifiers.new("Soft edges", "BEVEL")
bevel.width = .007
bevel.segments = 2
bevel.angle_limit = .55
if "--" in sys.argv:
    source = Path(sys.argv[sys.argv.index("--")+1]).resolve()
    if source.suffix != ".blend" or source.exists():
        raise ValueError("Provide a new .blend path")
    bpy.ops.wm.save_as_mainfile(filepath=str(source))
bpy.ops.export_scene.gltf(filepath=str(out), export_format="GLB", export_apply=True,
                          export_animations=False, use_selection=True)
assert 0 < out.stat().st_size < 3_000_000
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(out))
obj, = bpy.context.scene.objects
points = [obj.matrix_world @ Vector(p) for p in obj.bound_box]
assert abs(obj.dimensions.x - 3.9) < .02 and abs(obj.dimensions.y - 1.484) < .02
assert min(p.z for p in points) < -.2 and max(p.z for p in points) > .78
assert len(obj.data.materials) == 6
print("Skiff round trip:", out.stat().st_size, "bytes", obj.dimensions, len(obj.data.polygons), "faces")
