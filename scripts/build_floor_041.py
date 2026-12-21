"""Build Floor 041 terrain and building plans or benchmark both startup paths.

Requires Python Playwright and its bundled headless Chromium shell.
Run python scripts/build_floor_041.py, then repeat with --compare.
"""
import argparse
import base64
from functools import partial
import gzip
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1] / "docs"
FLOOR = "demos/floor-041"


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def build(page, url):
    page.goto(url + "&buildLayout")
    page.wait_for_function("!!window.f041Layout", timeout=90000)
    encoded, plan = page.evaluate("""() => {
      const {heights,blocks,...plan} = f041Layout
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
    data = gzip.compress(base64.b64decode(encoded) + plan.encode() + len(plan.encode()).to_bytes(4, "little"), mtime=0)
    (ROOT / FLOOR / "layout-v1.bin.gz").write_bytes(data)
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
        print([r for r in timing["resources"] if r["file"] in ("layout-v1.bin.gz","blockout.json")], flush=True)
        assert not errors, errors
        assert timing["prebuilt"] == (mode != "classic")
        assert timing["progressive"] == (mode == "progressive")
        if reference is None:
            reference = snapshot
        assert reference == snapshot, (reference, snapshot)
        page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--compare", action="store_true")
    args = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(ROOT))) as server, sync_playwright() as driver:
        Thread(target=server.serve_forever, daemon=True).start()
        link = f"http://127.0.0.1:{server.server_port}/{FLOOR}/?p0=1&debug&timing"
        browser = driver.chromium.launch(headless=True, args=["--enable-unsafe-swiftshader"])
        if args.compare:
            compare(browser, link)
        else:
            page = browser.new_page()
            page.on("pageerror", lambda error: print(error, flush=True))
            build(page, link)
        browser.close()
        server.shutdown()
