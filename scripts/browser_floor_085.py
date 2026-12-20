"""第 85 層試玩 Playwright 煙霧測試與截圖。
python scripts/browser_floor_085.py [--shots DIR]
檢查：零 console error、零 404、LINK START 可 SKIP、各區可傳送、地圖與觸控搖桿可用。"""
import argparse
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


class Server(ThreadingHTTPServer):
    request_queue_size = 128


# name, JS 擺位（__f085 為 f）, camYaw 偏移, pitch, dist, night
FOE = "(() => {{ const o = f.foes.list.filter((q) => q.kind === '{0}')[{1}]; f.place(o.x, o.y - 9, 0); }})()"
SHOTS = [
    ("01-plaza", "f.travel('nidrat')", 0.0, 0.28, 22, False),
    ("02-town-street", "f.place(-24, 26, -0.74)", 0.0, 0.3, 16, False),
    ("03-shop", "f.place(-17, 14, -Math.PI / 2)", 0.4, 0.22, 10, False),
    ("04-inn", "f.place(18, 18, Math.PI / 2)", -0.4, 0.22, 12, False),
    ("05-shroud-treefolk", FOE.format("treefolk", 0), 0.3, 0.2, 9, False),
    ("06-bounty-mushroom", FOE.format("mushroom", 1), 0.3, 0.25, 8, False),
    ("07-maze-treefolk", FOE.format("treefolk", 6), 0.3, 0.25, 10, False),
    ("08-lake-crab", FOE.format("crab", 0), 0.3, 0.3, 8, False),
    ("09-lake-night", "f.place(140, 790, 0.15)", 0.0, 0.1, 8, True),
    ("10-passage-bridges", "f.place(100, 1035, 0)", 0.0, 0.3, 12, False),
    ("11-passage-crab", FOE.format("crab", 7), 0.3, 0.35, 9, False),
    ("12-grotto-gate", "f.place(13, 1249, -0.59)", -0.25, 0.25, 11, False),
    ("13-sluice", "f.travel('sluice')", 0.0, 0.6, 26, False),
    ("14-hall-boss", "f.place(-160 + 22 * 0.486, 1440 - 22 * 0.874, -0.507)", 0.35, 0.18, 12, False),
]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--shots")
    args = ap.parse_args()
    srv = Server(("127.0.0.1", 0), partial(Handler, directory=str(ROOT / "docs")))
    Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_port}/demos/floor-085/"
    errors, perf = [], {}
    out = Path(args.shots) if args.shots else None
    if out:
        out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch(channel="msedge", args=["--use-angle=d3d11", "--enable-gpu"])
        page = b.new_page(viewport={"width": 1280, "height": 720})
        page.on("console", lambda m: m.type == "error" and errors.append(m.text))
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("response", lambda r: r.status >= 400 and errors.append(f"{r.status} {r.url}"))
        # LINK START + SKIP
        page.goto(base)
        page.locator(".sao-ls-skip").click(timeout=15000)
        page.wait_for_function("window.__f085 && window.__f085.ready", timeout=60000)
        page.keyboard.down("KeyW"); page.wait_for_timeout(800); page.keyboard.up("KeyW")
        moved = page.evaluate("Math.hypot(__f085.state.x, __f085.state.y - 14)")
        assert moved > 2, f"W did not move player ({moved})"
        page.goto(base + "?nologin&all=1")
        page.wait_for_function("window.__f085 && window.__f085.ready", timeout=60000)
        for name, node, yaw, pitch, dist, night in SHOTS:
            page.evaluate(f"""(() => {{ const f = __f085; {node}; f.setNight({str(night).lower()});
              f.state.camYaw += {yaw}; f.state.pitch = {pitch}; f.state.dist = {dist}; }})()""")
            page.wait_for_timeout(1600)
            perf[name] = page.evaluate("__f085.perf()")
            if out:
                page.screenshot(path=str(out / f"{name}.png"))
        # Boss：接近時咆哮、H 鍵隱藏右頭
        assert page.evaluate("__f085.boss.roars") >= 1, "boss did not roar on approach"
        page.keyboard.press("KeyH")
        page.wait_for_timeout(500)
        assert page.evaluate("__f085.boss.headR.visible") is False
        if out:
            page.screenshot(path=str(out / "15-hall-boss-righthead-off.png"))
        page.keyboard.press("KeyH")
        page.wait_for_timeout(1500)
        assert page.evaluate("__f085.boss.headR.visible") is True
        # 碰撞：建築牆與柱擋住玩家，門口與主線不擋
        page.evaluate("__f085.place(2.4, 12, Math.PI)")
        page.keyboard.down("KeyW"); page.wait_for_timeout(2500); page.keyboard.up("KeyW")
        gy = page.evaluate("__f085.state.y")
        assert gy > 0.8, f"walked through the gate pillar (y={gy})"
        tags = page.evaluate("(() => { const s = new Set(); for (const l of __f085.collider.grid.values()) for (const o of l) s.add(o.tag); return [...s]; })()")
        for t in ("gate", "shop", "inn", "house-a", "grotto", "bridge", "tree", "pillar", "boss"):
            assert t in tags, f"no colliders tagged {t}"
        anims = page.evaluate("__f085.foes.list.filter((q) => q.cur && q.cur.isRunning()).length")
        assert anims >= 3, f"foe animations not running ({anims})"
        page.evaluate("__f085.setNight(false); __f085.travel('maze')")
        page.wait_for_timeout(400)
        if out:
            page.screenshot(path=str(out / "16-minimap-hud.png"))
        page.keyboard.press("KeyM")
        page.wait_for_timeout(300)
        assert page.locator("#mapview.on").count() == 1
        if out:
            page.screenshot(path=str(out / "17-fullmap.png"))
        page.locator('#travel button[data-node="passage"]').click()
        page.wait_for_timeout(300)
        near = page.evaluate("Math.hypot(__f085.state.x-100, __f085.state.y-1120)")
        assert near < 20, f"fast travel failed {near}"
        # 手機：觸控搖桿
        ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
        m = ctx.new_page()
        m.on("pageerror", lambda e: errors.append("mobile " + str(e)))
        m.on("console", lambda x: x.type == "error" and errors.append("mobile " + x.text))
        m.goto(base + "?nologin")
        m.wait_for_function("window.__f085 && window.__f085.ready", timeout=60000)
        box = m.locator("#joy").bounding_box()
        cx, cy = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
        m.mouse.move(cx, cy); m.mouse.down(); m.mouse.move(cx, cy - 50); m.wait_for_timeout(900); m.mouse.up()
        mv = m.evaluate("Math.hypot(__f085.state.x, __f085.state.y - 14)")
        assert mv > 2, f"joystick did not move ({mv})"
        perf["mobile-plaza"] = m.evaluate("__f085.perf()")
        if out:
            m.screenshot(path=str(out / "18-mobile-plaza.png"))
        for nd in ("shroud", "bounty", "maze", "lake", "passage", "grotto", "sluice", "hall"):
            m.evaluate(f"__f085.travel('{nd}')")
            m.wait_for_timeout(700)
            perf[f"mobile-{nd}"] = m.evaluate("__f085.perf()")
            if out and nd in ("shroud", "hall"):
                m.screenshot(path=str(out / f"19-mobile-{nd}.png"))
        over = {k: v["triangles"] for k, v in perf.items() if k.startswith("mobile") and v["triangles"] > 50000}
        assert not over, f"phone views over 50k triangles: {over}"
        b.close()
    srv.shutdown()
    print(json.dumps(perf, ensure_ascii=False, indent=1))
    if errors:
        print("ERRORS:", *errors, sep="\n  ")
        raise SystemExit(1)
    print("browser_floor_085: OK")


if __name__ == "__main__":
    main()
