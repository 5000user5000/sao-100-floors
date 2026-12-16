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

    def test_market_clearance(self):
        problems = self.page.evaluate("""() => {
          const {free} = f041, errors = []
          // Cross the hall, walk behind the bottles and approach every shop label.
          for (const z of [-3, 0.22, 3.92]) {
            for (let i = 80; i <= 260; i++)
              if (!free(i/10, z)) errors.push(['aisle', i/10, z])
          }
          for (const x of [11, 15, 19, 23]) {
            for (const u of [-1.33, -0.44, 0.45, 1.34])
              if (!free(x+u, 3.21)) errors.push(['shop', x+u])
            for (const z of [-4.77, -1.14, 1.85])
              if (free(x, z)) errors.push(['counter', x, z])
          }
          for (const x of [9, 13, 17, 21, 25])
            if (free(x, 3.26)) errors.push(['post', x])
          return errors
        }""")
        self.assertEqual(problems, [])

    def test_routes(self):
        # Flood-fill from the square, using the same collision check as the player.
        # Testing exact grid lines also catches gaps at the shared edges of platforms.
        missing = self.page.evaluate("""() => {
          const {warp, pos, passable, surfaceY, zoneAt} = f041
          const targets = [
            [0,-46],[70,30],[0,24],[46.5,6],
            // Both ends of the orchard switchback, the café junction and both piers.
            [-58,-10],[-44,-14],[-59,-18.2],[-42,-18.2],
            [-46.2,3.4],[-46,13.8],[-39.7,26.8],[-37.5,40.6],[-27.8,28.8],
          ]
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

    def test_west_shore(self):
        # Walk the route itself. Flood fill could hide an obstruction by taking a detour.
        self.page.evaluate("""() => {
          const {passable, surfaceY, zoneAt} = f041
          const junction = [-46.2, 3.4]
          const walk = points => {
            let [x,z] = points[0]
            for (const [u,v] of points.slice(1)) {
              const n = Math.ceil(Math.hypot(u-x, v-z) / 0.15)
              const dx = (u-x)/n, dz = (v-z)/n
              for (let i=0; i<n; i++) {
                if (!passable(x+dx, z+dz, surfaceY(x,z))) throw Error('Blocked at ' + [x,z])
                x += dx
                z += dz
              }
            }
          }
          walk([[-23.4,3.4], junction])
          walk([[-46.8,-10], [-46.8,-7.5], [-45.25,-4], [-46.2,0], junction,
                [-45,9], [-46,13.8], [-43.5,18.8], [-39.7,23.8], [-39.7,28.8],
                [-37.5,28.8], [-37.5,40.5]])
          walk([[-37.5,28.8], [-27.8,28.8]])
          if (zoneAt(-46.8,-10)!==3 || zoneAt(...junction)!==6 || zoneAt(-37.5,28.8)!==5)
            throw Error('Unexpected west shore district')
        }""")

    def test_forest_levels(self):
        p = self.page
        p.evaluate("f041.warp(3)")
        p.wait_for_function("f041.treeCounts()[0] > 0")
        near = p.evaluate("f041.treeCounts()")
        p.evaluate("f041.look(-15, 105, 22, 0, -1.3)")
        p.wait_for_function("f041.treeCounts()[0] === 0")
        far = p.evaluate("f041.treeCounts()")
        self.assertEqual(sum(near), sum(far))
        self.assertGreater(far[3], near[3])
        p.evaluate("f041.warp(0)")

    def test_gallery(self):
        gallery = self.page.context.browser.new_page()
        self.addCleanup(gallery.close)
        gallery.on("pageerror", lambda e: self.errors.append(str(e)))
        gallery.on("console", lambda m: self.errors.append(m.text) if m.type == "error" else None)
        gallery.goto(self.url.replace("?debug", "showcase.html"))
        gallery.wait_for_selector("#stage canvas")
        choices = gallery.locator("nav button")
        self.assertGreaterEqual(choices.count(), 8)
        for button in choices.all():
            button.click()
            gallery.wait_for_function("name => document.querySelector('h1').textContent === name",
                                      arg=button.inner_text().strip())
            self.assertGreater(int(gallery.locator("#tris").inner_text().replace(",", "")), 0)
        gallery.set_viewport_size({"width": 390, "height": 844})
        gallery.locator('nav [data-id="cat"]').click()
        self.assertEqual(gallery.locator("#resident option").count(), 16)
        gallery.locator("#resident").select_option("4")
        self.assertEqual(gallery.locator("#visit").get_attribute("href"), "./?cat=4")
        gallery.locator("#frame").press("Home")
        self.assertEqual(gallery.locator("#play").inner_text(), "播放")
        gallery.locator("#frame").press("ArrowRight")
        self.assertEqual(gallery.locator("#frameNumber").inner_text(), "2 / 120")
        gallery.locator('#actions [data-action="pounce"]').click()
        gallery.locator("#rate").select_option("0.5")
        gallery.locator("#restart").click()
        gallery.wait_for_function("Number(document.querySelector('#frame').value) > 2")
        gallery.locator("#play").click()
        frame = gallery.locator("#frame").input_value()
        gallery.locator("#wire").click()
        self.assertEqual(gallery.locator("#frame").input_value(), frame)
        gallery.locator("#wire").click()
        self.assertTrue(gallery.evaluate("document.body.scrollWidth <= innerWidth"))
        choices.first.click()
        self.assertTrue(gallery.locator("#catControls").is_hidden())
        gallery.locator("#forms button").nth(3).click()
        distance = gallery.locator("#distance")
        distance.press("End")
        self.assertIn("LOD 3", gallery.locator("#metres").inner_text())
        gallery.locator("#lod button").nth(1).click()
        self.assertIn("LOD 0", gallery.locator("#metres").inner_text())
        self.assertTrue(gallery.evaluate("document.body.scrollWidth <= innerWidth"))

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
        self.assertTrue(p.evaluate("f041.zoneAt(f041.pos.x, f041.pos.z) === 3 && f041.pos.z <= -9"))
        p.keyboard.press("c")
        p.keyboard.press("ArrowRight")
        self.assertIn("白桃", p.locator("#catLabel").text_content())
        p.locator("#catJump").click()
        p.wait_for_function("f041.cats[1].act === 'pounce'")
        p.keyboard.press("ArrowLeft")
        self.assertIn("看船椅", p.locator("#catLabel").text_content())
        p.keyboard.press("l")
        actions = p.evaluate("""() => {
          const {cats,animateCats,animateAir,free} = f041
          const actions = new Set(), start=performance.now()/1000
          const bird = animateAir.where('gull',0)
          animateAir(start+5)
          if (bird[0] === animateAir.where('gull',0)[0]) throw Error('Static bird')
          const walked = new Set(), jumped = new Set(), landed = new Set(), returned = new Set()
          for(let i=0;i<800;i++){
            animateCats(start+i/10)
            for (const cat of cats) {
              const {x,y,z}=cat.root.position
              const {bounds:[w,e,n,s],perch,name}=cat.home
              if (!Number.isFinite(x+y+z+cat.yaw)) throw Error('Invalid pose '+name)
              if (cat.jump && y>Math.max(cat.jump.from.y,cat.jump.to.y)+0.15) jumped.add(name)
              if (perch && (cat.perched || cat.jump)) {
                const [a,b]=perch.from, [u,v,h]=perch.to
                const t=((x-a)*(u-a)+(z-b)*(v-b))/((u-a)**2+(v-b)**2)
                if (t < -0.001 || t > 1.001 || Math.hypot(x-a-t*(u-a),z-b-t*(v-b))>0.001)
                  throw Error('Left jump corridor '+name)
                if (!cat.jump) {
                  if (Math.hypot(x-u,y-h,z-v)>0.001) throw Error('Missed perch '+name)
                  landed.add(name)
                }
              } else {
                if (!free(x,z) || x<w-0.001 || x>e+0.001 || z<n-0.001 || z>s+0.001)
                  throw Error('Left territory '+name)
                if (landed.has(name)) returned.add(name)
              }
              if (cat.travel>1) walked.add(name)
              actions.add(cat.act)
            }
          }
          if (walked.size!==16 || jumped.size!==16 || returned.size!==10)
            throw Error('Incomplete routes '+[walked.size,jumped.size,returned.size])
          return [...actions]
        }""")
        self.assertTrue({"walk", "trot", "jump", "pounce"}.issubset(actions))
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

    def test_view_links(self):
        p = self.page
        p.goto(self.url + "&view=market")
        p.wait_for_function("!!window.f041 && f041.cam.rotation.y < 0", timeout=90000)
        self.assertIn("市集外廊", p.locator("#survey").text_content())
        # A reversed camera here frames the harbour instead of the stalls.
        self.assertTrue(p.evaluate("f041.cam.getWorldDirection(f041.cam.position.clone()).z < -0.8"))
        for label in ["玻璃市集", "白浪瀑布", "東岸疊瀑", "燈塔公會旗"]:
            p.keyboard.press("v")
            self.assertIn(label, p.locator("#survey").text_content())
        p.keyboard.press("f")
        self.assertTrue(p.locator("#survey").is_hidden())


if __name__ == "__main__":
    unittest.main()
