"""Blender-side material setup, grounding and glTF export for Floor 10 models."""
import os
import math
import bpy
from mathutils import Vector

ALPHA = {"bamboo_leaf", "maple"}
DOUBLE_SIDED = {"cloth", "cloth_red", "thatch"}
EMISSIVE = {"washi": ((1.0, 0.72, 0.38), 2.5), "chochin": ((1.0, 0.62, 0.30), 3.0)}


def _img(path, noncolor=False):
    img = bpy.data.images.load(path, check_existing=True)
    if noncolor:
        img.colorspace_settings.name = "Non-Color"
    return img


def make_material_factory(texdir):
    cache = {}

    def factory(name):
        if name in cache:
            return cache[name]
        mat = bpy.data.materials.new("f010_" + name)
        mat.use_nodes = True
        nt = mat.node_tree
        bsdf = nt.nodes.get("Principled BSDF")
        base = nt.nodes.new("ShaderNodeTexImage")
        base.image = _img(os.path.join(texdir, f"{name}_base.png"))
        base.location = (-700, 300)
        nt.links.new(base.outputs["Color"], bsdf.inputs["Base Color"])
        orm = nt.nodes.new("ShaderNodeTexImage")
        orm.image = _img(os.path.join(texdir, f"{name}_orm.png"), True)
        orm.location = (-700, 0)
        sep = nt.nodes.new("ShaderNodeSeparateColor")
        sep.location = (-420, 0)
        nt.links.new(orm.outputs["Color"], sep.inputs["Color"])
        nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
        nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])
        nimg = nt.nodes.new("ShaderNodeTexImage")
        nimg.image = _img(os.path.join(texdir, f"{name}_normal.png"), True)
        nimg.location = (-700, -320)
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nmap.location = (-420, -320)
        nmap.inputs["Strength"].default_value = 1.0
        nt.links.new(nimg.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
        if name in ALPHA:
            nt.links.new(base.outputs["Alpha"], bsdf.inputs["Alpha"])
            try:
                mat.surface_render_method = 'DITHERED'
            except Exception:
                pass
            mat.use_backface_culling = False
        if name in EMISSIVE:
            col, strength = EMISSIVE[name]
            nt.links.new(base.outputs["Color"], bsdf.inputs["Emission Color"])
            bsdf.inputs["Emission Strength"].default_value = strength
        if name not in ALPHA and name not in DOUBLE_SIDED:
            mat.use_backface_culling = True
        if name in DOUBLE_SIDED:
            mat.use_backface_culling = False
        cache[name] = mat
        return mat

    return factory


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def ground_and_center(obj):
    """Apply transforms, move origin to (0,0,0) with the lowest vertex at Z=0 and XY centred."""
    bpy.context.view_layer.update()
    me = obj.data
    mw = obj.matrix_world.copy()
    for v in me.vertices:
        v.co = mw @ v.co
    obj.matrix_world.identity()
    xs = [v.co.x for v in me.vertices]; ys = [v.co.y for v in me.vertices]; zs = [v.co.z for v in me.vertices]
    cx = (min(xs) + max(xs)) / 2; cy = (min(ys) + max(ys)) / 2; z0 = min(zs)
    for v in me.vertices:
        v.co.x -= cx; v.co.y -= cy; v.co.z -= z0
    obj.location = (0, 0, 0)
    me.update()


def export_glb(obj, path):
    for o in bpy.context.scene.objects:
        o.select_set(o == obj)
    bpy.context.view_layer.objects.active = obj
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bm.to_mesh(obj.data)
    bm.free()
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=True, export_yup=True,
        export_apply=True, export_materials='EXPORT', export_image_format='AUTO',
        export_normals=True, export_tangents=True, export_texcoords=True,
        export_animations=False, export_skins=False,
    )
