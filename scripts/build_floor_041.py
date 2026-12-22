"""Build Floor 041 terrain and building plans or benchmark both startup paths.

Requires Python Playwright and its bundled headless Chromium shell.
The PBR and lighting texture builds also use Pillow for lossless WebP encoding.
Run python scripts/build_floor_041.py to refresh the layout.
Use --pbr to build surface maps and a daylight reflection probe.
Use --quay to bake the high-resolution quay probes or --city to bake the district probes. Use --compare to benchmark.
"""
import argparse
from array import array
import base64
from functools import partial
import gzip
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
import json
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1] / "docs"
FLOOR = "demos/floor-041"


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def offline_scene(page, url, pbr=False):
    # Only the build process supplies this entry point. No WebGL or animation loop.
    page.route("**/offline.html", lambda route: route.fulfill(
        content_type="text/html", body="<!doctype html><body></body>"))
    page.goto(url.split("?")[0] + "offline.html")
    page.evaluate("""async pbr => {
      const T = await import('./three.module.min.js')
      const {createTown} = await import('./town-scene.js')
      const {daylight,createCityLight} = await import('./lighting.js')
      const scene = new T.Scene()
      const town = createTown(scene, new T.PerspectiveCamera(), undefined, pbr ? createCityLight() : undefined)
      const capture = {}
      const extension = await town.populate({capture})
      window.build = {T, scene, town, daylight, capture, extension}
    }""", pbr)


def bake_pbr(page):
    source = Path(__file__).with_name("bake_floor_041_pbr.js")
    page.route("**/bake-pbr.js", lambda route: route.fulfill(
        content_type="text/javascript", path=source))
    page.wait_for_load_state("networkidle")
    maps = page.evaluate("""async () => {
      const {bakePBR} = await import('./bake-pbr.js')
      return bakePBR(window.build)
    }""")
    for name, image in maps.items():
        data = base64.b64decode(image)
        if "-nr." in name:
            data = compact_webp(data)
        (ROOT / FLOOR / "assets/materials" / name).write_bytes(data)
        print(name, len(data), "bytes")


def compact_webp(data):
    """Lossless WebP. Keep the colour of transparent texels: the quay probes store data there."""
    from PIL import Image

    with Image.open(BytesIO(data)) as source:
        pixels = source.convert("RGBA")
    output = BytesIO()
    pixels.save(output, format="WEBP", lossless=True, quality=100, method=6, exact=True)
    with Image.open(output) as check:
        if check.convert("RGBA").tobytes() != pixels.tobytes():
            raise ValueError("Changed probe or material data during compression")
    return output.getvalue()


def pack_layout(floats, plan):
    """Quantize to about 1 mm and store zigzag deltas as three byte planes.

    startup.js decodes this. Columns compress far better than raw float32 vertices.
    """
    values = []

    def column(first, step, count, scale):
        last = 0
        for i in range(first, first + step * count, step):
            value = round(floats[i] * scale)
            delta = value - last
            values.append(delta * 2 if delta >= 0 else -delta * 2 - 1)
            last = value

    column(0, 1, 481 * 481, 1024)
    offset = 481 * 481
    for count in json.loads(plan)["blocks"]:
        for width, scale in ((3, 1024), (3, 65536), (2, 65536), (3, 127)):
            for axis in range(width):
                column(offset + axis, width, count, scale)
            offset += width * count
    assert offset == len(floats) and max(values) < 1 << 24
    planes = b"".join(bytes(v >> shift & 255 for v in values) for shift in (0, 8, 16))
    plan = plan.encode()
    return gzip.compress(planes + plan + len(plan).to_bytes(4, "little"), mtime=0)


def bake_quay(page):
    source = Path(__file__).with_name("bake_floor_041_quay.js")
    page.route("**/bake-quay.js", lambda route: route.fulfill(
        content_type="text/javascript", path=source))
    image = page.evaluate("""async () => {
      const {T, town, daylight} = window.build
      const {bakeQuay} = await import('./bake-quay.js')
      const sun = new T.DirectionalLight(daylight.sun, daylight.direct)
      sun.position.copy(daylight.offset)
      return bakeQuay(T,town.cube,town.batches.get(town.cube),sun).toDataURL().split(',')[1]
    }""")
    (ROOT / FLOOR / "assets/quay-gi.webp").write_bytes(compact_webp(base64.b64decode(image)))


def bake_city(page):
    source = Path(__file__).with_name("bake_floor_041_city.js")
    page.route("**/bake-city.js", lambda route: route.fulfill(
        content_type="text/javascript", path=source))
    image = page.evaluate("""async () => {
      const {bakeCity} = await import('./bake-city.js')
      return bakeCity(window.build).toDataURL().split(',')[1]
    }""")
    data = compact_webp(base64.b64decode(image))
    (ROOT / FLOOR / "assets/city-gi.webp").write_bytes(data)
    print(len(data), "bytes, 240 x 240 x 3 city probes")


def build_layout(page):
    encoded, plan = page.evaluate("""() => {
      const {heights,blocks,...plan} = window.build.capture
      plan.blocks = blocks.map(b=>b.position.count)
      const floats = new Float32Array(heights.length+plan.blocks.reduce((s,n)=>s+11*n,0))
      floats.set(heights)
      let offset = heights.length
      for (const block of blocks) {
        for (const name of ['position','color','uv','normal']) {
          floats.set(block[name].array,offset)
          offset += block[name].array.length
        }
      }
      const bytes = new Uint8Array(floats.buffer)
      let binary = ''
      for (let i=0;i<bytes.length;i+=8192)
        binary += String.fromCharCode(...bytes.subarray(i,i+8192))
      return [btoa(binary),JSON.stringify(plan)]
    }""")
    data = pack_layout(array("f", base64.b64decode(encoded)), plan)
    (ROOT / FLOOR / "layout-v2.bin.gz").write_bytes(data)
    print(len(data), "bytes,", len(json.loads(plan)["parcels"]), "buildings")


def compare(browser, url):
    reference = None
    for mode in ["classic", "prebuilt", "progressive"]:
        page = browser.new_page(viewport={"width": 800, "height": 500})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        suffix = {"classic": "&startup=classic", "prebuilt": "&startup=prebuilt", "progressive": ""}[mode]
        page.goto(url + suffix, wait_until="commit")
        page.wait_for_function("!!window.f041", timeout=90000)
        timing, snapshot = page.evaluate("""() => [f041Loading, [
          f041.districtStats, f041.treeCounts().reduce((a,b)=>a+b,0),
          f041.stops.map(([,x,z])=>[x,z,f041.free(x,z),f041.surfaceY(x,z)])
        ]]""")
        print(mode, timing["playable"], timing["complete"], flush=True)
        print([(s["name"],s["ms"]) for s in timing["stages"]], flush=True)
        print([r for r in timing["resources"] if r["file"] in ("layout-v2.bin.gz","blockout.json")], flush=True)
        assert not errors, errors
        assert timing["prebuilt"] == (mode != "classic")
        assert timing["progressive"] == (mode == "progressive")
        if reference is None:
            reference = snapshot
        assert reference == snapshot, (reference, snapshot)
        page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--compare", action="store_true")
    mode.add_argument("--city", action="store_true")
    mode.add_argument("--quay", action="store_true")
    mode.add_argument("--pbr", action="store_true")
    args = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(ROOT))) as server, sync_playwright() as driver:
        Thread(target=server.serve_forever, daemon=True).start()
        link = f"http://127.0.0.1:{server.server_port}/{FLOOR}/?debug"
        browser = driver.chromium.launch(headless=True, args=["--enable-unsafe-swiftshader"])
        if args.compare:
            compare(browser, link)
        else:
            page = browser.new_page()
            page.on("pageerror", lambda error: print(error, flush=True))
            offline_scene(page, link, args.pbr)
            if args.pbr:
                bake_pbr(page)
            elif args.quay:
                bake_quay(page)
            elif args.city:
                bake_city(page)
            else:
                build_layout(page)
        browser.close()
        server.shutdown()
