"""Floor 1 boss room: the camera when the hero stands at the wall, beside a column, at the gate or by the throne.

  python docs/demos/floor-001/tests/browser_boss_wall.py                 # working tree
  python docs/demos/floor-001/tests/browser_boss_wall.py --ref HEAD~1    # the scripts of another commit
  add --shots DIR for pictures

Eight places, the boss in eight directions, three screens, with and without lock-on. In every one the hero must really be seen (counted in
pixels, so a column in front of him counts against it), the camera may not look steeply down, and with lock-on the boss is in the picture.
"""
import argparse
import base64
import functools
import pathlib
import threading

from playwright.sync_api import sync_playwright

from browser_boss import ROOT, STEP, Quiet, Server, old_file

FILES = ("game.js", "boss-fight.js", "boss-light.js")
SCREENS = {
    "laptop": dict(viewport=dict(width=1440, height=900)),
    "portrait": dict(viewport=dict(width=390, height=844), has_touch=True, is_mobile=True),
    "landscape": dict(viewport=dict(width=844, height=390), has_touch=True, is_mobile=True),
}
SETUP = """() => {
  const G = window.game001, P = G.player, B = G.boss, deg = Math.PI / 180; G.budget.sample = () => {}; G.state = 'playing';
  // [angle from the gate, distance from the middle]: the gate, between two columns, behind one, the narrow gap beside one, and both sides of the throne.
  window.PLACES = {gate:[0, 20.4], open:[30, 20.4], column:[45, 20.4], beside:[82, 17.2], corner:[105, 19.2], guard:[140, 19.4], throne:[164, 19.6], banner:[196, 18.6]};
  const target = G.composer.renderTarget1.clone(); target.setSize(Math.round(innerWidth / 2), Math.round(innerHeight / 2));
  const {width:w, height:h} = target, buffer = new Uint16Array(w * h * 4);
  const shot = () => { G.renderer.setRenderTarget(target); G.renderer.render(G.scene, G.camera); G.renderer.readRenderTargetPixels(target, 0, 0, w, h, buffer); G.renderer.setRenderTarget(null); return buffer.slice(); };
  // How much of one figure is seen: lit up bright red, with everything else there, against the same figure on its own.
  const seen = root => {
    const skin = new Set(); root.traverse(o => { if (o.isMesh && o.material.emissive) skin.add(o.material); });
    const old = [...skin].map(m => [m.emissive.getHex(), m.emissiveIntensity]); skin.forEach(m => { m.emissive.setHex(0xff0000); m.emissiveIntensity = 30; });
    const bright = a => { const l = []; for (let i = 0; i < a.length; i += 4) l.push(a[i] > 0x4800 && a[i] < 0x7C00); return l; };   // half floats: 0x4800 is 8
    const on = bright(shot()), hid = G.scene.children.filter(o => o.visible && o !== root && !o.isLight); hid.forEach(o => { o.visible = false; });
    const alone = bright(shot()); hid.forEach(o => { o.visible = true; }); [...skin].forEach((m, k) => { m.emissive.setHex(old[k][0]); m.emissiveIntensity = old[k][1]; });
    let all = 0, n = 0; alone.forEach((x, i) => { if (x) { all++; if (on[i]) n++; } }); return [n / Math.max(1, all), all / w / h]; };
  window.stand = (place, i, locked, far) => {
    const [a, r] = PLACES[place], b = a * deg + Math.PI + i * Math.PI / 4;
    Object.assign(P, {x:Math.sin(a * deg) * r, z:Math.cos(a * deg) * r, action:'idle', invuln:99, hp:1000, timer:0});
    G._constrainToBodies(P, .45);
    Object.assign(B, {x:P.x + Math.sin(b) * far, z:P.z + Math.cos(b) * far, phase:1, hp:4000, state:'stalk', rest:1e9, timer:1e9, target:'player'});
    G._constrainToBodies(B, 1.35); B.yaw = Math.atan2(P.x - B.x, P.z - B.z); P.yaw = B.yaw + Math.PI;
    Object.assign(G.ally, {x:P.x + Math.cos(b) * 2.2, z:P.z - Math.sin(b) * 2.2, aggroTimer:0, attackCd:1e9}); G._constrainToBodies(G.ally, .4);
    G.lockOn = locked; const {x, z} = P, bx = B.x, bz = B.z;
    // Locked: a new view. Free: the camera comes over from the last one and may stop earlier.
    if (locked) G.duelCam.reset();
    steps(locked ? 1 : 100, () => { Object.assign(P, {x, z}); Object.assign(B, {x:bx, z:bz}); }); G.camera.updateMatrixWorld();
    G.allyRig.root.visible = false; const [mine, size] = seen(G.playerRig.root), [his] = seen(G.bossRig.root); G.allyRig.root.visible = true;
    const v = G._projVec, at = (x, y, z) => { v.set(x, y, z).project(G.camera); return v.z < 1 && Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1; };
    const boss = at(B.x, 2, B.z) && at(B.x, 3.4, B.z), hero = at(P.x, 1.75, P.z) && at(P.x, 1.1, P.z);
    G.camera.getWorldDirection(v); const down = -Math.asin(v.y) / deg;
    return {hero, boss, down, seen:mine, size, bossSeen:his, apart:Math.hypot(B.x - P.x, B.z - P.z), fov:G.camera.fov, eye:Math.hypot(G.camera.position.x, G.camera.position.z)};
  };
  window.picture = () => { G.composer.render(); return G.canvas.toDataURL('image/jpeg', .9); };
  return new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done())));
}"""


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--ref")
    parser.add_argument("--shots")
    parser.add_argument("--list", action="store_true", help="every view that misses something")
    args = parser.parse_args()
    if args.shots:
        pathlib.Path(args.shots).mkdir(parents=True, exist_ok=True)
    failures = []
    server = Server(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT / "docs")))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio"])
        for name, screen in SCREENS.items():
            page = browser.new_context(**screen).new_page()
            html = (ROOT / "docs/demos/floor-001/boss.html").read_text(encoding="utf-8")
            page.route("**/floor-001/boss.html*", lambda r: r.fulfill(
                body=html.replace("const game = new", "const game = window.game001 = new"), content_type="text/html; charset=utf-8"))
            if args.ref:
                for file in FILES:
                    page.route(f"**/floor-001/{file}*", functools.partial(
                        lambda body, route: route.fulfill(body=body, content_type="text/javascript"), old_file(args.ref, file)))
            page.goto(f"http://127.0.0.1:{server.server_port}/demos/floor-001/boss.html", wait_until="domcontentloaded", timeout=120000)
            page.wait_for_function("window.game001 && game001._sentinelsLoaded && game001.allyGlbRig && !game001.loading", timeout=180000)
            page.wait_for_timeout(1500)
            page.locator("#btn-start").click()
            page.evaluate(STEP)
            page.evaluate(SETUP)
            for locked in (True, False):
                rows = []
                for place in page.evaluate("Object.keys(PLACES)"):
                    for i in range(8):
                        row = page.evaluate("([p, i, l]) => stand(p, i, l, i % 2 ? 4 : 8)", [place, i, locked])
                        rows.append((place, i, row))
                        if args.shots and locked and i in (0, 3):
                            data = page.evaluate("picture()")
                            (pathlib.Path(args.shots) / f"{name}_{place}_{i}.jpg").write_bytes(base64.b64decode(data.split(",")[1]))
                bad = [r for r in rows if not r[2]["hero"] or r[2]["seen"] < 0.5 or r[2]["down"] > 40 or r[2]["size"] < 0.001 or locked and (not r[2]["boss"] or r[2]["bossSeen"] < 0.3)]
                if args.list:
                    for place, i, r in bad:
                        print("    ", place, i, {k: round(v, 3) if isinstance(v, float) else v for k, v in r.items()})
                text = (f"{name}, {'locked' if locked else 'free'}: {len(rows) - len(bad)} of {len(rows)} views good, hero out {sum(not r['hero'] for *_, r in rows)}, "
                        f"boss out {sum(not r['boss'] for *_, r in rows)}, hero seen {min(r['seen'] for *_, r in rows):.0%} at least, boss {min(r['bossSeen'] for *_, r in rows):.0%}, "
                        f"looks down {max(r['down'] for *_, r in rows):.0f} degrees at most")
                print("FAIL" if bad else "ok  ", text, flush=True)
                failures += [text] if bad else []
            page.context.close()
        browser.close()
    print(f"{len(failures)} failed")
    raise SystemExit(bool(failures))


if __name__ == "__main__":
    main()
