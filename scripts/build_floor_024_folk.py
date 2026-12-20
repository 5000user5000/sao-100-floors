"""Run with blender -b --factory-startup --python-exit-code 1 -P scripts/build_floor_024_folk.py [-- name ...]

Townspeople of the main city on CC0 base bodies (see scripts/data/README.md). A further person is an entry in PEOPLE:
base, build, pose, face, colours, and the garments to put on. Every garment fits itself to the body it gets.
"""
import math
from pathlib import Path
import sys

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from floor_024_kit import export  # noqa: E402
from floor_024_folk_kit import BONES, FPS, Body, Figure, Walk, ease, record, wave  # noqa: E402
from floor_024_folk_people import PEOPLE  # noqa: E402
from floor_024_folk_trades import *  # noqa: E402,F403
from floor_024_folk_wear import *  # noqa: E402,F403

root = Path(__file__).resolve().parents[1]
def worn(f, rect):
    """Everything that is painted on one rectangle, as cloth for what goes over it."""
    return [(p["p"], p["faces"]) for p in f.parts if p["rect"] == rect]


def naked(f):
    """The body below the clothes, as the thing a skirt hangs from."""
    return f.body.p, f.body.faces[f.body.labels == "body"]


def dress_fisher(f, look):
    short_hair(f, look)
    moustache(f, look)
    flat_cap(f)
    shirt(f, "E9DFC8", look["bare"]["neck"])
    legs = trousers(f, "6A6154", .30)
    vest = waistcoat(f, "46505F")
    rolled_sleeves(f, "E9DFC8", solid(vest))
    boots(f, "5C3E2C", .37)
    apron(f, (legs, vest), "6E5038", .985, .50, 74)
    rope_belt(f, (legs, vest), 1.0)


def dress_flower(f, look):
    bun_hair(f, look)
    blouse = shirt(f, "F1E8D6", look["bare"]["neck"], collar=False)
    arms = puffed_sleeves(f, "F1E8D6")
    top = bodice(f, "7C9177")
    body = naked(f)
    long, sway = skirt(f, (body,), "9E6A55", .985, .085, trim="E6D3AE")
    apron(f, (long,), "EFE3CB", .985, .36, 62, folds=.006, waves=4, corner=.10, rect=(210, 230), skirt=(long[0], sway))
    boots(f, "6B4430", .21, wide=.88, toe=.88)
    shawl(f, [top, body, blouse, *worn(f, arms)], "CDBB98", "8E5A4C")
    basket(f)


def waist(vest):
    return vest[0][:, 2].min() + .030


def skirts(f, vest, color, hem, width, trim=None, folds=.014, count=7):
    """The lower half of a tunic or a coat, from just above the edge of the upper half."""
    b = f.body
    arms = b.w[:, [i for i, n in enumerate(BONES) if "Arm" in n or "Hand" in n]].sum(1) > .2
    trunk = b.p, b.faces[(b.labels == "body") & ~arms[b.faces].any(1)]
    return skirt(f, (trunk, vest), color, waist(vest), hem, width, folds, count, trim, rows=8, cols=46)


def dress_baker(f, look):
    start = len(f.parts)
    bun_hair(f, look, bun=False)
    coif(f, f.parts[start:])
    blouse = shirt(f, "EFE6D4", look["bare"]["neck"], collar=False)
    top = bodice(f, "8A6660", deep=.045, wide=.085, straps=True)
    puffed_sleeves(f, "EFE6D4", solid(top, blouse))
    body = naked(f)
    long, sway = skirt(f, (body,), "6C7684", .985, .085, width=.33, trim=None)
    apron(f, (long,), "F3ECDD", .985, .22, 74, folds=.007, waves=4, corner=.06, band=.030, stain="FFFDF6", rect=(230, 230), skirt=(long[0], sway))
    boots(f, "4E3A2E", .21, wide=.95, toe=.9)
    left, right = grip(f.body, ".L")[0], grip(f.body, ".R")[0]
    bowl(f, np.array([left[0] - .085, left[1] - .02, min(left[2], right[2]) - .035]), "LowerArm.L")


def dress_mender(f, look):
    short_hair(f, look)
    moustache(f, look)
    long_beard(f, look)
    knit_cap(f, "86564A", "B7A382")
    shirt(f, "D9CFB9", look["bare"]["neck"])
    legs = trousers(f, "5E5A55", .28)
    vest = waistcoat(f, "6E6B56", deep=.11, count=5, button="6B4A30")
    rolled_sleeves(f, "D9CFB9", solid(vest), end=2.45)
    boots(f, "4C3A2F", .34)
    belt(f, (legs, vest), .985, "4A3222")
    needle(f)
    crate_and_net(f, .45)


def dress_ferry(f, look):
    loose_hair(f, look, side=(-30, -42), ends=.010, wild=.35, count=9, part=-16, fringe=((40, 8), (29, 13), (14, 16), (-1, 16), (-17, 15), (-38, 8)))
    shirt(f, "DCE0DC", look["bare"]["neck"])
    trousers(f, "4F5862", .28, .86)
    vest = waistcoat(f, "9C8763", deep=.13, hem=.085, button="5C4630", bound="84704F")
    long, sway = skirts(f, vest, "9C8763", .80, .185, folds=.008, count=5)
    rolled_sleeves(f, "DCE0DC", solid(vest), end=1.75, full=.45)
    boots(f, "5B4638", .36, wide=.92, toe=.9)
    belt(f, (long, vest), waist(vest), "5A3C28")
    rope_coil(f, (vest, long), turns=3)


def dress_guard(f, look):
    short_hair(f, look)
    moustache(f, look, 1.7)
    kettle_hat(f)
    teal, cream = "4C7A7C", "DFD6C0"
    trousers(f, "55524E", .30, .70)
    v = levels(f.body)
    vest = waistcoat(f, teal, deep=.03, hem=.085, count=0, sign=lambda s: [sash_mark(s, cream, (0, v["neck"] - .285), .070)])
    long_sleeves(f, "A99F8C", "6E4D36", solid(vest))
    long, sway = skirts(f, vest, teal, .60, .215, cream, folds=.016, count=6)
    boots(f, "3E332D", .40)
    belt(f, (vest, long), waist(vest), "4A3222")
    body = naked(f)
    shawl(f, [vest, body], "8A939A", "B9A162", tied=False, paint=mail("8A939A", "B9A162"))
    halberd(f)


def dress_child(f, look):
    loose_hair(f, look, side=(-14, -34), wild=1.0, count=10, part=14, fringe=((42, 12), (28, 12), (12, 15), (-4, 11), (-20, 14), (-36, 9)))
    shirt(f, "E8DCC2", look["bare"]["neck"], collar=False, room=.004)
    trousers(f, "6B5B4A", .195, .68)
    tunic = waistcoat(f, "77846A", deep=.03, hem=.085, count=0, sign=lambda s: [], bound="66735A", room=.75)
    long_sleeves(f, "E8DCC2", "D3BF98", None, start=.40, room=(.008, .011, .013, .015, .011))
    long, sway = skirts(f, tunic, "77846A", .435, .165, "CDB27A", folds=.012, count=7)
    boots(f, "6A4630", .205, wide=.88, toe=.80, short=True)
    belt(f, (tunic, long), waist(tunic), "5A3C28", tall=.026)
    scarf(f, (tunic, long), "A3584A", "EAD9B6", thick=.022, tail=.20)
    toy_boat(f)


def dress_merchant(f, look):
    short_hair(f, look)
    moustache(f, look)
    wide_hat(f, "5E4836", "A98450", "5A8A86")
    coat = "6A4A55"
    shirt(f, "E2D2AE", look["bare"]["neck"])
    trousers(f, "4A4038", .30, .55)
    vest = waistcoat(f, coat, deep=.12, hem=.085, button="C9A45C", count=3, bound=coat)
    long_sleeves(f, coat, "A8844F", solid(vest))
    long, sway = skirts(f, vest, coat, .40, .245, "A8844F", folds=.018, count=6)
    boots(f, "54382A", .38)
    belt(f, (vest, long), waist(vest), "A98450", tall=.048)
    outer = solid(vest, long)
    flap = f.rect(44, 50, cloth(coat, None, lambda s: [(shadow(rgb(coat), .5), np.maximum(ease(.06, .03, np.abs(s.v - .34)), ease(.07, .03, np.minimum(np.minimum(s.u, 1 - s.u), 1 - s.v)))),
                                                       ("C9A45C", ease(.085, .065, np.hypot(s.u - .5, s.v - .26)))]))
    for x, z, w, h in ((.118, .83, .050, .060), (-.118, .83, .050, .060), (.128, .66, .054, .062), (-.128, .66, .054, .062), (.082, 1.225, .034, .036), (-.082, 1.225, .034, .036)):
        laid_on(f, outer, (x, z), (w, h), flap, (lambda g: moves_with(g, long[0], sway)) if z < 1 else lambda g: f.body.weights_near(g.reshape(-1, 3), only=["Chest", "Spine"]), lift=.012)
    pack(f, (vest, long), "7C5A3C", "96704A", "4E3424")


def idle(p, person, seated):
    """Four seconds of breathing with one small glance to the side, on top of the stance and the work of the person."""
    breath, look = wave(p * 2), ease(.30, .42, p) * (1 - ease(.64, .80, p))
    side = person.get("glance", 1)
    pose = dict(Spine=(.5 * breath, 0, .5 * wave(p)), Chest=(-.7 * breath, 0, 0), Neck=(.2 * breath, 0, 4 * side * look),
                Head=(.4 * breath + 1.5 * look, 1.5 * side * look, 11 * side * look + .8 * wave(p, 1, .1)))
    for tag, s in ((".L", 1), (".R", -1)):
        pose["UpperArm" + tag], pose["LowerArm" + tag] = (.5 * breath, -.5 * s * breath, 0), (-.8 * breath, 0, 0)
    for extra in (person.get("stance", {}), person["work"](p) if "work" in person else {}, seated):
        for bone, turn_ in extra.items():
            pose[bone] = tuple(np.add(pose.get(bone, (0, 0, 0)), turn_))
    return pose


def stroll(p, person):
    """What the upper body does while walking. An arm that carries something hardly swings."""
    step, carries = math.cos(2 * math.pi * p), person.get("carries", "")
    pose = dict(Spine=(1.5, 0, 2 * step), Chest=(1, 0, 3.5 * step), Neck=(-1, 0, -2 * step), Head=(-1.2 + .6 * wave(p * 2, 1, .2), 0, -3.2 * step))
    for tag, s in ((".L", 1), (".R", -1)):
        swing = person.get("swing", 16) * s * step
        pose["UpperArm" + tag], pose["LowerArm" + tag] = ((2.5 * s * step, 0, 0), (0, 0, 0)) if tag in carries else ((swing, 0, 0), (-9 + .45 * swing, 0, 0))
    for bone, turn_ in person.get("stroll", {}).items():
        pose[bone] = tuple(np.add(pose.get(bone, (0, 0, 0)), turn_))
    return pose


def stowed(f, node):
    """A shape that folds every point of `node` into the middle of the hips, where the body hides it."""
    hips = np.array([0, 0, levels(f.body)["hips"]])
    for part in f.parts:
        if part["node"] == node:
            part["shapes"]["Stow"] = np.broadcast_to(hips, part["p"].shape).copy()


def stow_while_walking(objects, frames):
    """Keys Stow at 1 through the Walk clip, in a slot of the same action, so the file still has just Idle and Walk."""
    walk = bpy.data.actions["Walk"]
    for obj in objects.values():
        keys = obj.data.shape_keys
        if not keys or "Stow" not in keys.key_blocks:
            continue
        slot = walk.slots.new(id_type="KEY", name=obj.name)
        keys.animation_data_create()
        keys.animation_data.action = walk
        keys.animation_data.action_slot = slot
        block = keys.key_blocks["Stow"]
        block.value = 1
        for frame in (0, frames):
            block.keyframe_insert("value", frame=frame)
        block.value = 0
        track = keys.animation_data.nla_tracks.new()
        track.name = "Walk"
        strip = track.strips.new("Walk", 0, walk)
        strip.action_slot = slot
        track.mute = True
        keys.animation_data.action = None


def make(name):
    person = PEOPLE[name]
    body = Body(root / f"scripts/data/floor_024_folk_{person['base']}.npz", person["build"], person["pose"], person["face"])
    f = Figure("Folk " + name, body)
    skin(f, person["look"])
    eyes(f, person["look"])
    globals()["dress_" + name](f, person["look"])
    if "stow" in person:
        stowed(f, person["stow"])
    tip = min(p["p"][p["p"][:, 2] < .03, 1].min(initial=0) for p in f.parts if p["node"] == "Body")
    objects = f.build(tint=person.get("tint", (.55, .61, .58)))
    rig = f.skeleton()
    for o in objects.values():
        o.parent = rig
        o.modifiers.new("Armature", "ARMATURE").object = rig
    bpy.context.scene.render.fps = FPS
    walk = Walk(body, tip, seconds=24 / FPS)
    seated = walk.sit(person["seat"] + .085) if "seat" in person else {}
    record(rig, "Idle", 96, lambda p: idle(p, person, seated), 4)
    record(rig, "Walk", 24, walk.clip(lambda p: stroll(p, person)), 1)
    if "stow" in person:
        stow_while_walking(objects, 24)
    out = root / "docs/demos/floor-024" / f"folk_{name}.glb"
    export(out, animations=True)
    count = {n: sum(len(p.vertices) - 2 for p in o.data.polygons) for n, o in objects.items()}
    high = [v.co.z for v in objects["Body"].data.vertices]
    print("FOLK", out.name, out.stat().st_size, "bytes", count, "triangles", round(min(high), 3), round(max(high), 3), "m")


for name in sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else PEOPLE:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    make(name)
