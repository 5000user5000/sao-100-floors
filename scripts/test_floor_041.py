"""Run with python scripts/test_floor_041.py using Playwright and local Chrome or Edge."""

from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread
import unittest

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    sync_playwright = None


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


@unittest.skipUnless(sync_playwright, "Requires Python Playwright")
class WhitecatCoast(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        docs = Path(__file__).resolve().parents[1] / "docs"
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(docs)))
        Thread(target=server.serve_forever, daemon=True).start()
        cls.addClassCleanup(server.server_close)
        cls.addClassCleanup(server.shutdown)
        driver = sync_playwright().start()
        cls.addClassCleanup(driver.stop)
        browser = driver.chromium.launch(
            channel=os.getenv("F041_BROWSER", "chrome"), args=["--enable-unsafe-swiftshader"]
        )
        cls.addClassCleanup(browser.close)
        cls.page = browser.new_page(viewport={"width": 800, "height": 500})
        cls.errors = []
        cls.page.on("pageerror", lambda exc: cls.errors.append(str(exc)))
        cls.page.on("console", lambda msg: cls.errors.append(msg.text) if msg.type == "error" else None)
        cls.url = f"http://127.0.0.1:{server.server_port}/demos/floor-041/?debug"
        cls.page.goto(cls.url)
        cls.page.wait_for_function("!!window.f041", timeout=90000)

    def tearDown(self):
        self.assertEqual(self.errors, [])

    def test_routes(self):
        # Flood-fill from the square, using the same collision check as the player.
        # Testing exact grid lines also catches gaps at the shared edges of platforms.
        missing = self.page.evaluate("""() => {
          const {warp, pos, passable, surfaceY, zoneAt} = f041
          const targets = [[0,-46],[-64,-10],[-59,11],[70,30],[0,24],[46.5,6],[-73,-7.5]]
          for (let i=0; i<8; i++) {
            warp(i)
            if (zoneAt(pos.x,pos.z) !== i) throw Error('Wrong zone ' + i)
            targets.push([pos.x,pos.z])
          }
          const visited = new Set(), queue = [[0,0]]
          for (const [x,z] of queue) {
            const y = surfaceY(x/5,z/5)
            for (const [u,v] of [[x+1,z],[x-1,z],[x,z+1],[x,z-1]]) {
              const key = u*1000+v
              if (visited.has(key) || !passable(u/5,v/5,y)) continue
              queue.push([u,v])
              visited.add(key)
            }
          }
          return targets.filter(([x,z]) => !visited.has(Math.round(x*5)*1000+Math.round(z*5)))
        }""")
        self.assertEqual(missing, [])

    def test_ferry(self):
        p = self.page
        p.keyboard.press("1")
        p.keyboard.down("s")
        p.wait_for_function("f041.pos.z > 22")
        p.keyboard.up("s")
        p.locator("#ferry").click()
        p.keyboard.down("w")
        p.wait_for_function("f041.pos.z > 91.5")
        p.keyboard.up("w")
        self.assertTrue(p.evaluate("""() => {
          for (let x=-30.5; x<48; x+=0.1)
            if (!f041.passable(x,92.5,f041.surfaceY(x-0.1,92.5))) return false
          return true
        }"""))
        p.keyboard.down("s")
        p.wait_for_function("f041.pos.z < 72")
        p.keyboard.up("s")
        p.locator("#ferry").click()
        self.assertLess(p.evaluate("f041.pos.z"), 27)

    def test_map_and_wildlife(self):
        p = self.page
        p.keyboard.press("1")
        p.keyboard.press("m")
        for width, height in [(390, 844), (1366, 768), (800, 500)]:
            p.set_viewport_size({"width": width, "height": height})
            p.wait_for_function("""() => [...document.querySelectorAll('#pins button')].every(b => {
              const r=b.getBoundingClientRect()
              return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2) === b
            })""")
        pins = p.locator("#pins button")
        self.assertEqual(pins.count(), 8)
        pins.nth(3).click()
        self.assertTrue(p.evaluate("f041.pos.x < -70"))
        p.keyboard.press("c")
        p.keyboard.press("l")
        actions = p.evaluate("""() => {
          const {cats,animateCats,animateAir,free} = f041
          const actions = new Set(), start=performance.now()/1000
          const bird = animateAir.where('gull',0)
          animateAir(start+5)
          if (bird[0] === animateAir.where('gull',0)[0]) throw Error('Static bird')
          for(let i=0;i<800;i++){
            animateCats(start+i/10,0,0.78)
            for (const cat of cats) {
              const {x,y,z}=cat.root.position
              if (!Number.isFinite(x+y+z) || !free(x,z)) throw Error('Cat off path')
              actions.add(cat.act)
            }
          }
          return [...actions]
        }""")
        self.assertIn("walk", actions)
        self.assertTrue({"sit", "loaf"}.intersection(actions))
        p.keyboard.press("c")
        p.keyboard.press("l")

    def test_trial(self):
        p = self.page
        p.keyboard.press("8")
        p.locator("#enterTower").click()
        choices = p.locator("#choices button")
        for _ in range(2):
            choices.first.click()
        self.assertIn("→", p.locator("#trial p").inner_text())
        p.locator("#rings button").nth(2).click()
        choices.nth(3).click()
        p.goto(self.url + "&lang=en")
        p.wait_for_function("!!window.f041", timeout=90000)
        p.keyboard.press("8")
        p.locator("#enterTower").click()
        self.assertTrue(p.locator("#rings button").nth(2).is_disabled())
        for i in [1, 0, 2, 0, 1]:
            choices.nth(i).click()
        self.assertIn("Mio wakes", p.locator("#trial p").inner_text())
        choices.first.click()
        self.assertEqual(p.locator("#rings button:enabled").count(), 3)
        p.keyboard.press("Escape")
        self.assertTrue(p.locator("#trial").is_hidden())


if __name__ == "__main__":
    unittest.main()
