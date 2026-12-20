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


SHOTS = [
    # name, node, camYaw offset, pitch, dist, night
    ("01-plaza", "nidrat", 0.0, 0.28, 22, False),
    ("02-shroud", "shroud", 0.0, 0.18, 10, False),
    ("03-bounty", "bounty", 0.5, 0.22, 14, False),
    ("04-maze", "maze", 0.3, 0.35, 22, False),
    ("05-lake-day", "@140,790,0.25", 0.9, 0.22, 14, False),
    ("06-lake-night", "@140,790,0.15", 0.0, 0.1, 8, True),
    ("07-passage", "passage", 0.0, 0.35, 16, False),
    ("08-grotto", "grotto", 0.0, 0.25, 14, False),
    ("09-sluice", "sluice", 0.0, 0.6, 26, False),
    ("10-hall", "hall", 0.0, 0.55, 38, False),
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
            page.evaluate(f"""(() => {{ const f = __f085; {'f.place(' + node[1:] + ')' if node.startswith('@') else "f.travel('" + node + "')"}; f.setNight({str(night).lower()});
              f.state.camYaw += {yaw}; f.state.pitch = {pitch}; f.state.dist = {dist}; }})()""")
            page.wait_for_timeout(1300)
            perf[name] = page.evaluate("__f085.perf()")
            if out:
                page.screenshot(path=str(out / f"{name}.png"))
        page.evaluate("__f085.setNight(false); __f085.travel('maze')")
        page.wait_for_timeout(400)
        if out:
            page.screenshot(path=str(out / "11-minimap-hud.png"))
        page.keyboard.press("KeyM")
        page.wait_for_timeout(300)
        assert page.locator("#mapview.on").count() == 1
        if out:
            page.screenshot(path=str(out / "12-fullmap.png"))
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
            m.screenshot(path=str(out / "13-mobile.png"))
        for nd in ("shroud", "bounty", "maze", "lake", "passage"):
            m.evaluate(f"__f085.travel('{nd}')")
            m.wait_for_timeout(600)
            perf[f"mobile-{nd}"] = m.evaluate("__f085.perf()")
        b.close()
    srv.shutdown()
    print(json.dumps(perf, ensure_ascii=False, indent=1))
    if errors:
        print("ERRORS:", *errors, sep="\n  ")
        raise SystemExit(1)
    print("browser_floor_085: OK")


if __name__ == "__main__":
    main()
