"""第 85 層：站在九個區域與城裡兩處，鏡頭轉八個方向，每個方向的整幀繪製量都要在上限內。

python scripts/browser_floor_085_sweep.py --view desktop|portrait|landscape|message [--part 1|2] [--hero kirito|asuna|yuuki] [--shots DIR]
一次只跑一種畫面與一位主角；desktop 與 message 較久，加 --part 1、--part 2 分兩次跑，每次約一分鐘。上限和 browser_floor_085.py 相同：桌機 110 次繪製、手機 50,000 三角面（陰影、場景、後製都算）。
message：手機的提示訊息不可壓到小地圖、任務面板、Boss 血條等介面（直式與橫式、兩種介面外框）。
"""
import argparse
from functools import partial
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

from browser_floor_085 import ROOT, Handler, Server, wait_ready

VIEWS = {"desktop": (1280, 720, "calls", 110), "portrait": (390, 844, "triangles", 50000), "landscape": (844, 390, "triangles", 50000)}
AREAS = ("nidrat", "shroud", "bounty", "maze", "lake", "passage", "grotto", "sluice", "hall", "town-east", "town-west")
SPOTS = {"town-east": "place(22, 0, 0)", "town-west": "place(-60, 60, 0)"}  # 城裡看得到最多房舍與道具的兩個站位
SIZES = ((390, 844), (360, 640), (844, 390), (667, 375))
# 轉到一個方向後畫 12 幀（樹木逐幀分種重排），取最後 4 幀的最大值
MEASURE = """(yaw) => new Promise((done) => { const f = __f085; f.state.camYaw = yaw; let n = 0, best = { calls: 0, triangles: 0 };
  requestAnimationFrame(function step() { if (++n > 8) { const p = f.perf(); best = { calls: Math.max(best.calls, p.calls), triangles: Math.max(best.triangles, Math.round(p.triangles)) }; }
    n < 12 ? requestAnimationFrame(step) : done(best); }); })"""
# 訊息與上方介面的重疊（各取可見的外框）
OVERLAP = """() => { const box = (e) => e.getBoundingClientRect(), t = box(document.getElementById('toast')), out = [];
  if (!document.querySelector('#toast.on') || !t.width) return ['message not shown'];
  if (t.left < 0 || t.top < 0 || t.right > innerWidth || t.bottom > innerHeight) out.push('off screen');
  for (const s of ['#minimap', 'aside.hf', '#bossbar', 'header.hf', 'nav.hf>*', '#subtitle.on', '#stick', '#combat button', '.th-minimap', '.th-hp']) for (const e of document.querySelectorAll(s)) {
    const r = box(e), v = getComputedStyle(e); if (!r.width || !r.height || v.visibility === 'hidden') continue;
    if (r.left < t.right && r.right > t.left && r.top < t.bottom && r.bottom > t.top) out.push(s); }
  return out; }"""


def sweep(b, url, view, shots, areas):
    w, h, unit, limit = VIEWS[view]
    phone = view != "desktop"
    page = b.new_context(viewport={"width": w, "height": h}, is_mobile=phone, has_touch=phone).new_page()
    page.goto(url)
    wait_ready(page)
    low = page.evaluate("globalThis.__f085LowSpec")
    assert low == phone, f"wrong quality level for {view}"
    page.wait_for_timeout(1500)
    over, seen = {}, {}
    for area in areas:
        page.evaluate("__f085." + SPOTS.get(area, f"travel('{area}')"))
        page.wait_for_timeout(700)
        yaw0 = page.evaluate("__f085.state.camYaw")
        rows = []
        for k in range(8):
            rows.append(page.evaluate(MEASURE, yaw0 + k * 0.7853981634)[unit])
            if shots:
                page.screenshot(path=str(shots / f"{view}-{area}-{k}.png"))
        seen[area] = rows
        over.update({f"{area}@{k * 45}": n for k, n in enumerate(rows) if n > limit})
        print(f"{view:9} {area:8} max {max(rows):6}  {rows}", flush=True)
    top = max(seen, key=lambda a: max(seen[a]))
    print(f"{view}: highest {max(seen[top])} {unit} at {top} (limit {limit})")
    assert not over, f"{view} over {limit} {unit} (whole frame): {over}"


def message(b, url, sizes):
    bad = {}
    for w, h in sizes:
        for hud in ("", "&hud=shared"):
            ctx = b.new_context(viewport={"width": w, "height": h}, is_mobile=True, has_touch=True)
            page = ctx.new_page()
            page.goto(url + hud)
            wait_ready(page)
            for area in ("lake", "hall"):  # 石廳會出現 Boss 血條與開場字幕
                page.evaluate(f"__f085.travel('{area}')")
                if area == "hall":
                    page.wait_for_selector("#bossbar.on", timeout=60000)
                for text in ("", "材料不足：烤蕈菇串 要 蕈菇、香草、湖鹽、木籤"):  # 傳送訊息與最長的一類
                    page.evaluate("(t) => __f085.hud.flash(t || document.getElementById('toast').textContent)", text)
                    page.wait_for_timeout(500)
                    hit = page.evaluate(OVERLAP)
                    if hit:
                        bad[f"{w}x{h}{hud} {area} {'long' if text else 'travel'}"] = hit
            ctx.close()
    assert not bad, f"message covers the interface: {bad}"


def half(items, part):
    mid = len(items) // 2
    return items if not part else items[:mid] if part == 1 else items[mid:]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--view", required=True, choices=[*VIEWS, "message"])
    ap.add_argument("--hero", default="kirito", choices=["kirito", "asuna", "yuuki"])
    ap.add_argument("--part", type=int, choices=[1, 2], help="只跑前半或後半（message：1 直式、2 橫式）")
    ap.add_argument("--shots")
    args = ap.parse_args()
    shots = Path(args.shots) if args.shots else None
    if shots:
        shots.mkdir(parents=True, exist_ok=True)
    srv = Server(("127.0.0.1", 0), partial(Handler, directory=str(ROOT / "docs")))
    Thread(target=srv.serve_forever, daemon=True).start()
    pick = "" if args.hero == "kirito" else f"hero={args.hero}&"
    url = f"http://127.0.0.1:{srv.server_port}/demos/floor-085/index.html?{pick}nologin&all=1"
    with sync_playwright() as p:
        b = p.chromium.launch(channel="msedge", args=["--use-angle=d3d11", "--enable-gpu"])
        if args.view == "message":
            message(b, url, half(SIZES, args.part))
        else:
            sweep(b, url, args.view, shots, half(AREAS, args.part))
        b.close()
    print(f"browser_floor_085_sweep {args.view} {args.hero}: OK")


if __name__ == "__main__":
    main()
