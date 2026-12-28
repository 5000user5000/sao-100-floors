#!/usr/bin/env python3
"""Master runner: regenerate every Floor 10 PBR model.

Usage (from the repository root):
  blender -b --factory-startup --python docs/demos/floor-010/scripts/build_all.py -- [--only id1,id2] [--no-compress]

Steps per model:
  1. generate procedural PBR texture sets (numpy/PIL) into /tmp/f010/tex
  2. build geometry in Blender, ground it (lowest point Z=0, centred XY, origin 0)
  3. export raw GLB to /tmp/f010/raw
  4. gltf-transform: resize textures -> WebP -> Meshopt  =>  models/<file>.glb
  5. mobile low-poly: scripts/reduce_glb/reduce_glb.py --low, then resize 256 + WebP + Meshopt
     => models/<file>_low.glb
  6. verify every GLB and write models/MANIFEST.json
"""
import json
import os
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.abspath(os.path.join(HERE, "..", "..", "..", ".."))
MODELS_DIR = os.path.abspath(os.path.join(HERE, "..", "models"))
TMP = "/tmp/f010"
TEX = os.path.join(TMP, "tex")
RAW = os.path.join(TMP, "raw")
LOWRAW = os.path.join(TMP, "lowraw")

# id, file stem, builder, zone, name_zh, low ratio, replaces, notes
CATALOG = [
    ("samurai_castle", "f010_samurai_castle", "build_samurai_castle", "武士之城", "武士之城・天守", 0.45, None, "三層天守：石垣基座、白漆喰牆、黑木框架、反り瓦屋根、鯱風棟飾"),
    ("torii_gate", "f010_torii_gate", "build_torii", "千本鳥居參道", "千本鳥居・朱紅鳥居（鋼鐵鉚接基座）", 0.45, None, "曲線笠木、島木、貫、額束；基座為鋼鐵鉚接（本層鋼鐵錨點）"),
    ("dojo_arena", "f010_dojo_arena", "build_dojo_arena", "演武場", "神無月道場・演武場", 0.4, None, "白砂演武場、木造道場平台、瓦屋根、木刀架、卷藁、太鼓"),
    ("takenoko_minka", "f010_takenoko_minka", "build_takenoko_minka", "筍芽村", "筍芽村・茅葺民家", 0.4, None, "茅葺屋根、緣側、障子、竹簍與筍、堆放竹材"),
    ("village_well", "f010_village_well", "build_village_well", "筍芽村", "筍芽村・石井與井屋", 0.45, None, "石井、木柱、小瓦屋根、釣瓶"),
    ("wind_cliff", "f010_wind_cliff", "build_wind_cliff", "聽風崖", "聽風崖・無名劍塚與風鈴祠", 0.4, None, "斷崖岩盤、無名劍塚立刀、注連繩石碑、風鈴小祠"),
    ("stone_lantern", "f010_stone_lantern", "build_stone_lantern", "通用裝飾", "石燈籠（六角・青苔花崗）", 0.45, None, "火袋為暖色發光和紙（emissive）"),
    ("bamboo_grove", "f010_bamboo_grove", "build_bamboo_grove", "和風竹林", "竹林叢（多稈・竹葉冠）", 0.35, None, "8 稈帶竹節，枝葉卡片含 alpha，根部土丘、筍與苔石"),
    ("bamboo_shoots", "f010_bamboo_shoots", "build_bamboo_shoots", "筍芽村", "筍叢", 0.4, None, "採集點裝飾"),
    ("nobori_banner", "f010_nobori_banner", "build_nobori_banner", "武士之城", "武士幟旗（幟）", 0.45, None, "石座、旗竿、波動布面"),
    ("takegaki_fence", "f010_takegaki_fence", "build_takegaki_fence", "通用裝飾", "竹籬（建仁寺垣）", 0.45, None, "直立竹、橫押竹、繩結"),
    ("taiko_bridge", "f010_taiko_bridge", "build_taiko_bridge", "竹取町", "太鼓橋（朱塗木拱橋）", 0.4, None, "跨越參道水道"),
    ("katana_rack", "f010_katana_rack", "build_katana_rack", "演武場", "刀架", 0.5, None, "三把入鞘刀"),
    ("notice_board", "f010_notice_board", "build_notice_board", "竹取町", "入林三則木牌／公告板", 0.5, "prop_guild_quest_board.glb（共用庫，町口）", "本層原創公告板，可取代共用公會佈告欄"),
    ("bamboo_planter", "f010_bamboo_planter", "build_bamboo_planter", "竹取町", "竹筒盆栽（幼竹）", 0.4, "f090_barrel_planter_b.glb（冬季包木桶盆栽）", "取代冬季包借用資產"),
    ("bamboo_bush", "f010_bamboo_bush", "build_bamboo_bush", "和風竹林", "熊笹草叢", 0.4, "f090_snow_bush_c.glb（冬季包雪灌木）", "取代冬季包借用資產"),
    ("maple_accent", "f010_maple_accent", "build_maple_accent", "通用裝飾", "紅楓點景樹", 0.35, None, "秋季點景"),
    ("bamboo_hare", "f010_bamboo_hare", "build_bamboo_hare", "和風竹林", "竹林野兔 Lv.17（裝飾）", 0.4, "monster_reedshade_wolf_low.glb（蘆影狼，竹海迷宮裝飾）", "本層生態鏈物種，取代外層借用裝飾怪"),
    ("aotake_snake", "f010_aotake_snake", "build_aotake_snake", "和風竹林", "青竹蛇 Lv.18（裝飾）", 0.4, "原第24層外借裝飾怪（池畔澤蟹裝飾）", "本層生態鏈物種，取代外層借用裝飾怪"),
    ("bamboo_monkey", "f010_bamboo_monkey", "build_bamboo_monkey", "和風竹林", "竹節猿 Lv.18（裝飾）", 0.4, "原第24層外借裝飾怪（地精掠奪者裝飾）", "本層生態鏈物種，取代外層借用裝飾怪"),
    ("mist_walker", "f010_mist_walker", "build_mist_walker", "和風竹林", "霧行者 Lv.19（裝飾）", 0.4, "monster_maneater_flytrap.glb（食人花，竹海迷宮三株）", "本層生態鏈物種，取代外層借用裝飾怪"),
    ("bamboo_armor_warrior", "f010_bamboo_armor_warrior", "build_bamboo_armor_warrior", "和風竹林", "竹甲武者 Lv.20（裝飾）", 0.4, "原第24層外借裝飾怪（裂帆鱸躍水裝飾）", "本層生態鏈菁英，取代外層借用裝飾怪"),
    ("bamboo_puppet", "f010_bamboo_puppet", "build_bamboo_puppet", "演武場", "迷宮守衛・竹偶 Lv.21（裝飾）", 0.45, None, "水道機關層機關造物"),
]


def run(cmd, **kw):
    r = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, **kw)
    if r.returncode != 0:
        print(r.stdout[-3000:])
        raise SystemExit(f"command failed: {' '.join(cmd)}")
    return r.stdout


def compress(src, dst, tex_size, quality=88):
    a = os.path.join(TMP, "c1.glb"); b = os.path.join(TMP, "c2.glb")
    run(["gltf-transform", "resize", src, a, "--width", str(tex_size), "--height", str(tex_size)])
    run(["gltf-transform", "webp", a, b, "--quality", str(quality), "--effort", "90"])
    run(["gltf-transform", "meshopt", b, dst])


def build_raw(only):
    import bpy
    import f010_textures
    import f010_models
    from f010_common import make_material_factory, clear_scene, ground_and_center, export_glb
    f010_textures.generate_all(TEX, 512)
    for mid, stem, builder, *_ in CATALOG:
        if only and mid not in only:
            continue
        clear_scene()
        factory = make_material_factory(TEX)
        mb = getattr(f010_models, builder)()
        obj = mb.to_object(stem, factory)
        ground_and_center(obj)
        export_glb(obj, os.path.join(RAW, stem + ".glb"))
        print("BUILT", stem, "tris", sum(len(p.vertices) - 2 for p in obj.data.polygons))


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    only = None
    if "--only" in argv:
        only = set(argv[argv.index("--only") + 1].split(","))
    for d in (TEX, RAW, LOWRAW):
        os.makedirs(d, exist_ok=True)
    os.makedirs(MODELS_DIR, exist_ok=True)
    build_raw(only)
    for mid, stem, builder, zone, name, ratio, *_ in CATALOG:
        if only and mid not in only:
            continue
        raw = os.path.join(RAW, stem + ".glb")
        full = os.path.join(MODELS_DIR, stem + ".glb")
        compress(raw, full, 512)
        # shrink texture if any embedded image exceeds the 500 KB budget
        # low-poly
        low_tmp = os.path.join(LOWRAW, stem + "_low.glb")
        out = run(["blender", "-b", "--factory-startup", "-P", os.path.join(ROOT, "scripts/reduce_glb/reduce_glb.py"),
                   "--", raw, "--ratio", str(ratio), "--no-seam-lock", "--out", low_tmp])
        compress(low_tmp, os.path.join(MODELS_DIR, stem + "_low.glb"), 256, quality=82)
        print("DONE", stem, os.path.getsize(full))
    if "--no-verify" not in argv:
        run([sys.executable if not sys.executable.endswith("blender") else "python3", os.path.join(HERE, "verify_manifest.py")])


if __name__ == "__main__":
    main()
