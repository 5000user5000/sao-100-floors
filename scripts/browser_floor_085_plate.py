"""第 85 層水流機關房：導板轉動時，站在旁邊的人不會被卡住。
python scripts/browser_floor_085_plate.py
從導板四周每個站得住、按得到 E 的位置各轉一次，轉完都站得住，而且能一路走到 4 公尺外；正南方那一次用真正的按鍵走完。"""
from functools import partial
from threading import Thread

from playwright.sync_api import sync_playwright

from browser_floor_085 import ROOT, Handler, Server, wait_ready

SWEEP = """(shift) => {
  const f = __f085, q = f.quest, s = f.story, own = s.onShift, [px, py] = [plate.x, plate.y];
  const turn = (on) => { q.s.sluice.plate = on; s.syncSluice(true); };
  const free = (x, y) => !f.blocked(x, y);
  // 一步 0.2 公尺往外走，看能不能離開 4 公尺
  const leaves = (x, y) => { const seen = new Set(), todo = [[0, 0]]; while (todo.length) { const [i, j] = todo.pop(), k = i + ',' + j; if (seen.has(k)) continue; seen.add(k); const nx = x + i * .2, ny = y + j * .2; if ((i || j) && !free(nx, ny)) continue; if (Math.hypot(nx - x, ny - y) > 4) return true; todo.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); } return false; };
  let tried = 0, moved = 0, far = 0; const stuck = [];
  for (let dx = -3; dx <= 3; dx += .2) for (let dy = -3; dy <= 3; dy += .2) {
    if (Math.hypot(dx, dy) > 3) continue;
    s.onShift = null; turn(false); const x = px + dx, y = py + dy;
    if (!free(x, y) || !leaves(x, y)) continue;
    f.state.x = x; f.state.y = y; s.onShift = shift ? own : null; turn(true); tried++;
    const d = Math.hypot(f.state.x - x, f.state.y - y); if (d) moved++; far = Math.max(far, d);
    if (!free(f.state.x, f.state.y) || !leaves(f.state.x, f.state.y)) stuck.push([+dx.toFixed(1), +dy.toFixed(1)]);
  }
  s.onShift = own; turn(false); return { tried, moved, far: +far.toFixed(2), stuck: stuck.length };
}"""


def main():
    srv = Server(("127.0.0.1", 0), partial(Handler, directory=str(ROOT / "docs")))
    Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-angle=default", "--ignore-gpu-blocklist"])
        page = b.new_page(viewport={"width": 960, "height": 600})
        page.goto(f"http://127.0.0.1:{srv.server_port}/demos/floor-085/?nologin&dynres=0")
        wait_ready(page)
        ev = page.evaluate
        ev("import('./quest.js').then((m) => { window.plate = m.SPOTS.plate; })")
        ev("""() => { const f = __f085, q = f.quest; for (const k of ['flag_f085_route_taken', 'flag_f085_lights_read', 'flag_f085_flow_traced']) q.set(k); q.s.step = 4; q.s.sluice.spied = true; }""")
        assert ev("__f085.quest.step.id") == "ridge", ev("__f085.quest.step.id")
        # 按鍵：從正南方直走到導板前，按 E 選旁槽，再走開
        ev("() => { const f = __f085, s = plate; f.place(s.x, s.y - 3, 0); f.state.camYaw = 0; }")
        page.keyboard.down("KeyW")
        page.wait_for_timeout(1500)
        page.keyboard.up("KeyW")
        near = ev("Math.hypot(__f085.state.x - plate.x, __f085.state.y - plate.y)")
        page.keyboard.press("KeyE")
        for _ in range(8):
            if page.locator("[data-choice='1']").count():
                break
            page.keyboard.press("KeyE")
            page.wait_for_timeout(150)
        page.locator("[data-choice='1']").click()
        assert ev("__f085.quest.s.sluice.plate"), "導板沒有轉"
        for _ in range(6):
            if not ev("__f085.story.open"):
                break
            page.keyboard.press("KeyE")
            page.wait_for_timeout(150)
        x, y = ev("[__f085.state.x, __f085.state.y]")
        page.keyboard.down("KeyS")
        page.wait_for_timeout(1500)
        page.keyboard.up("KeyS")
        gone = ev("([x, y]) => Math.hypot(__f085.state.x - x, __f085.state.y - y)", [x, y])
        old, new = ev(SWEEP, False), ev(SWEEP, True)
        print({"stop before plate": round(near, 2), "walked away": round(gone, 2), "without": old, "with": new})
        assert old["stuck"], "不讓開時應該會卡住，否則這項檢查沒有意義"
        assert gone > 2 and not new["stuck"] and new["far"] < 1.2, (gone, new)
        b.close()
    srv.shutdown()


if __name__ == "__main__":
    main()
