"""Run with blender -b --factory-startup --python-exit-code 1 -P floors/floor-043/tools/build_elders.py -- [--draft] [--out DIR] [hazel] [alden]

第 43 層的兩位長輩：蜜餅攤主榛婆、老工匠長阿爾登。造型依 floors/floor-043/npcs/ 的人物檔案。
身體、衣服和動作沿用第 24 層的居民工具（scripts/floor_024_folk_*.py），部分零件沿用第 59 層的
floors/floor-059/tools/build_danac_npcs.py。兩者只匯入，不修改。
"""
import math
from pathlib import Path
import sys

import bpy
import numpy as np

ROOT = Path(__file__).resolve().parents[3]
sys.path[:0] = [str(ROOT / "scripts"), str(ROOT / "floors/floor-059/tools")]
import build_danac_npcs as danac  # noqa: E402
from build_danac_npcs import BRASS, X, Y, Z, bib, combed_back, draw_on_face, held, hull, laughing, metal, on, plate, rod, speaking_mouth  # noqa: E402
from build_floor_024_folk import idle, make, naked, worn  # noqa: E402
from floor_024_folk_kit import ease, mix, record, rough, unit, wave  # noqa: E402
from floor_024_folk_people import FIST, HALF, LOOSE, PEOPLE, fingers  # noqa: E402
from floor_024_folk_trades import belt, box, grip, laid_on, tube, wood  # noqa: E402
from floor_024_folk_wear import (apron, bodice, boots, bun_hair, leather, levels, moustache, puffed_sleeves, rolled_sleeves, shadow_hex, shawl, shirt,  # noqa: E402
                                 skirt, solid, trousers, waistcoat)
from floor_024_kit import rgb  # noqa: E402

OUT = ROOT / "docs/demos/floor-043/models"
circle = lambda n: np.linspace(0, 2 * np.pi, n, endpoint=False)  # noqa: E731


# ---------- 榛婆 ----------

def hairpin(f):
    """一根深色軸木髮簪，斜穿過髮髻。"""
    b = f.body
    knot = b.skull_at(180, -24, .006) + Y * .028
    way = unit(np.array([.90, .04, .42]))
    path = np.array([knot + way * k for k in (-.088, -.084, -.02, .05, .078, .086, .094)])
    rod(f, b.on_head(path), [.0012, .0028, .0036, .0040, .0044, .0082, .0030], f.rect(16, 60, wood("3E2618")), "Head", 7)


def pan(f, tag=".L"):
    """燻黑的平底銅鍋，裡面一塊剛起鍋的蜜餅。"""
    at, _ = grip(f.body, tag)
    w, a, s = "Hand" + tag, circle(26), 1 if tag == ".L" else -1
    way = unit(np.array([-s * .34, -1.0, .02]))
    c = at + way * .245 + Z * .004
    ring = lambda r, z: c + np.c_[r * np.sin(a), -r * np.cos(a), np.full(26, z)]  # noqa: E731
    copper = metal("8A4E34", lambda q: [("241A18", .82 * ease(.35, .75, rough(q.p, 22, 4))), ("C27A4E", .7 * ease(.93, .97, q.v))])
    hull(f, [ring(.002, -.020), ring(.098, -.020), ring(.108, -.014), ring(.121, .018), ring(.124, .020)], f.rect(150, 90, copper), w)
    hull(f, [ring(.124, .020), ring(.119, .018), ring(.105, -.010), ring(.098, -.014), ring(.002, -.014)], f.rect(120, 60, metal("3A2C28")), w)
    inside = f.parts[-1]
    if inside["n"][:, 2].sum() < 0:
        inside["faces"], inside["uv"], inside["n"] = inside["faces"][:, ::-1], inside["uv"].reshape(-1, 4, 2)[:, ::-1].reshape(-1, 2), -inside["n"]
    crust = lambda q: mix(mix(np.broadcast_to(rgb("D9983F"), (len(q.u), 3)), rgb("8E4E1E"), ease(.35, .8, rough(q.p, 60, 6))), rgb("F0C676"), .7 * ease(.5, .8, rough(q.p, 34, 9)))  # noqa: E731
    hull(f, [ring(.074, -.013), ring(.081, -.006), ring(.079, .002), ring(.060, .006), ring(.002, .007)], f.rect(90, 60, crust), w)
    iron = f.rect(24, 70, metal("4A3E3A"))
    rod(f, [c - way * .115 + Z * .010, c - way * .150 + Z * .012, at + way * .060, at + way * .02, at - way * .055, at - way * .062], [.006, .0072, .0072, .0082, .0090, .0045], iron, w, 8, 1.5, X)


def spatula(f, tag=".R"):
    """木柄鍋鏟，鏟面朝前。"""
    at, _ = grip(f.body, tag)
    w, way = "Hand" + tag, unit(np.array([.10, -.86, .50]))
    side = unit(np.cross(way, Z))
    rod(f, [at - way * .070, at - way * .064, at, at + way * .085, at + way * .090], [.006, .0098, .0086, .0080, .0055], f.rect(24, 90, wood("9A6A40")), w, 8)
    steel = f.rect(60, 80, metal("A7ADB2"))
    rod(f, [at + way * .085, at + way * .165], [.0034, .0034], steel, w, 6)
    plate(f, [(-.020, 0), (.020, 0), (.037, .030), (.035, .098), (-.035, .098), (-.037, .030)], at + way * .160, side, way, .0016, steel, w)


def dress_hazel(f, look):
    draw_on_face(f, laughing)
    bun_hair(f, look, part=-8)
    hairpin(f)
    blouse = shirt(f, "EFE6D2", look["bare"]["neck"], collar=False)
    top = bodice(f, "5E6650", lace="E3D3AE", deep=.045, wide=.090, straps=True)
    arms = puffed_sleeves(f, "EFE6D2", solid(top, blouse), end=2.34)
    body = naked(f)
    long, sway = skirt(f, (body,), "4E5668", .985, .075, width=.30, trim="B9A070")
    # 暖赭色圍裙，stain 是沾上的麵粉。
    apron(f, (long,), "A0683C", .985, .26, 74, folds=.007, waves=4, corner=.07, band=.032, stain="EBD9BC", rect=(240, 240), skirt=(long[0], sway))
    boots(f, "4E382A", .20, wide=.95, toe=.9)
    shawl(f, [top, body, blouse, *worn(f, arms)], "6E4048", "C2A062")
    pan(f)
    spatula(f)


# ---------- 阿爾登 ----------

def loupe(f, side=1):
    """皮帶繞頭，黃銅轉軸掛著兩片放大鏡：一片罩著左眼，一片翻在眉上。"""
    b, m = f.body, f.body.mark
    a = np.linspace(-180, 180, 40, endpoint=False)
    line = np.array([b.skull_at(t, 36 - 9 * (1 - math.cos(math.radians(t))), 0) for t in a])
    out = unit((line - line.mean(0)) * [1, 1, 0])
    line = line + out * .020
    for _ in range(3):
        line = line * .5 + (np.roll(line, 1, 0) + np.roll(line, -1, 0)) * .25
    g = np.array([line + Z * h + out * o for h, o in ((-.0085, -.006), (-.0075, .001), (.0075, .001), (.0085, -.006))])
    hull(f, b.on_head(g.reshape(-1, 3)).reshape(g.shape), f.rect(200, 14, leather("4A3020")), "Head", q=g)
    brass = f.rect(24, 40, metal(BRASS))
    eye = np.array([side * abs(m["eye"][0]), b.eye_q[:, 1].min() - .016, m["eye"][2]])
    hinge = eye + [side * .006, .002, .040]
    tint = lambda s: mix(mix(np.broadcast_to(rgb("CFE3E0"), (len(s.u), 3)), rgb("93B4B4"), ease(.7, .2, s.v)), np.ones(3), .9 * ease(.06, .04, np.abs(s.u - s.v * .5 - .15)))  # noqa: E731
    t = circle(18)

    def glass(c, n, r, solid_pane):
        n = unit(n)
        u = unit(np.cross(Z if abs(n[2]) < .8 else Y, n))
        v = np.cross(n, u)
        loop = lambda k, h=0: c + n * h + k * (np.cos(t)[:, None] * u + np.sin(t)[:, None] * v)  # noqa: E731
        rows = np.array([loop(r - .0008, .003), loop(r + .0030, .003), loop(r + .0036, -.002), loop(r + .0016, -.006), loop(r - .0012, -.005), loop(r - .0008, .003)])
        hull(f, b.on_head(rows.reshape(-1, 3)).reshape(rows.shape), brass, "Head", q=rows)
        if solid_pane:
            pane = np.array([loop(r - .0004, .001), loop(r * .5, .002), loop(.0003, .0024)])
            hull(f, b.on_head(pane.reshape(-1, 3)).reshape(pane.shape), f.rect(40, 40, tint), "Head", q=pane)
            part = f.parts[-1]
            d = (part["q"] - c) / (2 * r)
            part["uv"] = np.c_[d @ u + .5, d @ v + .5][part["faces"]].reshape(-1, 2)
            if part["n"].mean(0) @ (b.on_head((c + n)[None]) - b.on_head(c[None]))[0] < 0:
                part["faces"], part["uv"], part["n"] = part["faces"][:, ::-1], part["uv"].reshape(-1, 4, 2)[:, ::-1].reshape(-1, 2), -part["n"]
    # 罩著眼睛的那片只留鏡框，看得見眼睛。翻起的那片有鏡面。
    glass(eye, -Y, .0185, False)
    glass(hinge + [0, -.010, .020], np.array([0, -.80, .60]), .0160, True)
    tube(f, b.on_head(np.array([eye + Z * .0205, hinge, hinge + [0, -.004, .006]])), .0028, brass, "Head", 6, caps=True)
    strap = b.skull_at(side * 24, 34, .022)
    tube(f, b.on_head(np.array([hinge, (hinge + strap) / 2 + [0, -.004, .002], strap])), .0032, brass, "Head", 6, caps=True)
    tube(f, b.on_head(np.array([hinge - X * .010, hinge + X * .010])), .0050, brass, "Head", 8, caps=True)


def bench_tools(f, tree, z):
    """圍裙口袋裡的游標卡尺、銅簧音準規和短木鑿。"""
    hide = "4A3020"
    laid_on(f, tree, (.0, z), (.098, .058), f.rect(120, 80, leather(hide, lambda s: [("C79A66", .7 * ease(.055, .035, np.abs(np.minimum(np.minimum(s.u, 1 - s.u), 1 - s.v) - .06)) * ease(-.2, .2, np.sin((s.u + s.v) * 150)))])),
            "Hips", lift=.022, cols=7, rows=4)
    steel, brass = f.rect(40, 90, metal("A9B1B6")), f.rect(30, 60, metal(BRASS))
    # 卡尺
    c = on(tree, -.062, z + .058, lift=.016)
    box(f, c + Z * .036, (.0065, .0022, .062), steel, "Hips")
    plate(f, [(-.030, 0), (.012, 0), (.012, .012), (-.012, .012), (-.026, .030)], c + Z * .088, X, Z, .0024, steel, "Hips")
    plate(f, [(-.026, 0), (.010, 0), (.010, .018), (-.010, .018)], c + Z * .052, X, Z, .0034, brass, "Hips")
    # 音準規：一片細銅簧和它的座
    c = on(tree, .004, z + .058, lift=.016)
    box(f, c + Z * .020, (.0105, .0050, .030), brass, "Hips")
    for k in (-1, 0, 1):
        box(f, c + X * k * .0065 + Z * (.066 - .006 * abs(k)), (.0018, .0012, .022), brass, "Hips")
    # 短木鑿
    c = on(tree, .064, z + .058, lift=.018)
    rod(f, [c + Z * k for k in (-.01, .018, .024, .060, .078, .084)], [.0070, .0085, .0105, .0118, .0105, .0040], f.rect(24, 60, wood("A6713C")), "Hips", 9)
    tube(f, [c + Z * .016, c + Z * .026], .0112, brass, "Hips", 9, caps=True)


def dress_alden(f, look):
    draw_on_face(f, laughing)
    combed_back(f, look)
    moustache(f, look, 1.05)
    loupe(f)
    shirt(f, "D8CCB2", look["bare"]["neck"])
    legs = trousers(f, "4C4A46", .30, .75)
    vest = waistcoat(f, "66705C", deep=.05, hem=.085, count=0, sign=lambda s: [])
    rolled_sleeves(f, "D8CCB2", solid(vest), end=2.20, full=.75)
    boots(f, "46342A", .36, wide=1.05)
    # 深褐色厚帆布圍裙。stain 是木屑。
    chest = bib(f, (vest,), "5C3F2A", "3C281C")
    top = f.body.follow([[0, -.1, levels(f.body)["waist"] - .085]])[0][0, 2]
    first = len(f.parts)
    apron(f, (legs, vest, chest), "5C3F2A", top, .44, 82, folds=.009, waves=4, corner=.03, band=.032, stain="B08A5C", rect=(250, 240), pocket=False)
    front = f.parts[first]
    belt(f, (vest, chest), top + .012, "33231A", BRASS, tall=.038)
    bench_tools(f, solid((front["p"], front["faces"])), top - .130)


# ---------- 習慣動作 ----------

def flip_a_cake(p):
    """掂鍋，再抬頭看看你。"""
    k, toss = held(p, .18, .80), ease(.30, .42, p) * (1 - ease(.46, .60, p))
    return {"UpperArm.L": (-8 * k - 7 * toss, 0, 0), "LowerArm.L": (6 * k - 13 * toss, 0, 0), "Hand.L": (-8 * toss, 0, 0), "UpperArm.R": (-10 * k, 0, 0),
            "LowerArm.R": (-16 * k, 0, 8 * k), "Head": (10 * k - 14 * k * ease(.55, .70, p), 0, 0), "Neck": (3 * k, 0, 0)}


def take_the_measure(p):
    """抬手扶一下放大鏡，湊近看。"""
    k = held(p, .28, .74)
    return {"UpperArm.L": (-38 * k, 10 * k, 0), "LowerArm.L": (-104 * k, 0, -22 * k), "Hand.L": (4 * k, 0, 0), "Head": (9 * k, 0, -4 * k + 3 * k * wave(p * 2)), "Neck": (5 * k, 0, 0), "Spine": (4 * k, 0, 0), "Chest": (3 * k, 0, 0)}


SILVER_HAIR = dict(dark="8E8B86", mid="C4C1BA", light="F0EEE8")
ELDERS = {
    "hazel": ("npc-hazel-honeycake", dress_hazel, flip_a_cake, PEOPLE["elder_woman"] | dict(
        carries=".L.R", hold=3, glance=-1,
        stance={"Spine": (6, 0, 0), "Chest": (4, 0, 0), "Neck": (-4, 0, 0), "Head": (-3, 0, 2)},
        build=PEOPLE["elder_woman"]["build"] | dict(all=(.93, .93, .93)),
        pose=dict(leftUpperArm=(-4, 62, 0), leftLowerArm=(-72, 0, -12), leftHand=(0, 0, 0), rightUpperArm=(-2, -64, 0), rightLowerArm=(-56, 0, 14), rightHand=(0, 0, 0), leftUpperLeg=(0, -3, 0))
        | fingers("left", FIST) | fingers("right", FIST),
        look=PEOPLE["elder_woman"]["look"] | dict(hair=SILVER_HAIR, smile=1.6, rosy=.55, wrinkles=1.3))),
    "alden": ("npc-alden-wheelwright", dress_alden, take_the_measure, PEOPLE["elder_man"] | dict(
        carries="", swing=9, wave_side=".R", glance=1,
        stance={"Spine": (4, 0, 0), "Chest": (3, 0, 0), "Neck": (-2, 0, 0), "Head": (-2, 0, -2)},
        build=dict(all=(.99, .99, .99), hips=(1.10, 1.14, 1), spine=(1.14, 1.24, 1), chest=(1.12, 1.16, 1), upperChest=(1.14, 1.12, 1), neck=(1.16, 1.12, .86), head=(1, 1, 1),
                   leftShoulder=(1.12, 1.06, 1.06), leftUpperArm=(1, 1.24, 1.24), leftLowerArm=(1, 1.24, 1.24), leftHand=(1.08, 1.18, 1.22), leftUpperLeg=(1.12, 1.12, 1), leftLowerLeg=(1.10, 1.10, 1)),
        pose=dict(leftUpperArm=(0, 69, 0), leftLowerArm=(-18, -3, 0), leftHand=(8, 8, 8), rightUpperArm=(0, -69, 0), rightLowerArm=(-20, 3, 0), rightHand=(8, -8, -8), leftUpperLeg=(0, -6, 0), leftLowerLeg=(0, 4, 0))
        | fingers("left", LOOSE) | fingers("right", HALF),
        face=PEOPLE["elder_man"]["face"] | dict(width=1.0, jaw=1.06, beard=dict(full=.0065)),
        look=PEOPLE["elder_man"]["look"] | dict(hair=dict(dark="77746F", mid="A9A6A0", light="DAD7D0"), wrinkles=1.0, smile=.6,
                                                beard=dict(full=.0065, color="A8A49C", light="D6D2CA"), bare=dict(neck=(.050, .032, .054, .02), arm=.42)))),
}


def build(name, out):
    file, dress, gesture, person = ELDERS[name]

    def dressed(f, look):
        speaking_mouth(f, look)
        dress(f, look)

    def finish(objects, rig):
        # Blender 5 起新的表情鍵預設為 1，匯出前歸零，否則一直閉眼張嘴。
        for o in objects.values():
            for key in (o.data.shape_keys.key_blocks if o.data.shape_keys else ()):
                key.value = 0

        def clip(p):
            pose = idle(p * .75, person, {})
            for bone, turned in gesture(p).items():
                pose[bone] = tuple(np.add(pose.get(bone, (0, 0, 0)), turned))
            return pose
        record(rig, "Gesture", 72, clip, 3)
    make(name, person, dressed, out=out / f"{file}.glb", clips=("Idle", "Talk"), finish=finish)


if __name__ == "__main__":
    words = [w for w in (sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []) if w != "--draft"]
    out = OUT
    if "--out" in words:
        k = words.index("--out")
        out = Path(words[k + 1])
        del words[k:k + 2]
    out.mkdir(parents=True, exist_ok=True)
    for name in words or ELDERS:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        build(name, out)
