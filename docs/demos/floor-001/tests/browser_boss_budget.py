"""Floor 1 boss room: triangles, draws and texture memory of whole frames, every pass counted.

  python docs/demos/floor-001/tests/browser_boss_budget.py                    # working tree, fails above the limits
  python docs/demos/floor-001/tests/browser_boss_budget.py --ref HEAD~1       # the scripts of another commit
  add --parts for the heaviest frame of each screen part by part, --shots DIR for pictures

The limits are those of Floor 24 and are never raised. Each screen is measured in eight headings with the game's own camera: on the start
screen, in the middle of the hall, by the wall, in the fight in both phases with a mark on the floor and sparks in the air, while the boss
throws his axe and shield away (in the hall and by the wall), and when somebody bursts into shards. Then every effect is played, and none may cover the picture.
"""
import argparse
import base64
import functools
import json
import pathlib
import struct
import sys
import threading

from playwright.sync_api import sync_playwright

from browser_boss import ROOT, Quiet, Server, old_file

PHONE = dict(triangles=50_000, draws=120, megabytes=170)
LAPTOP = dict(triangles=120_000, draws=120, megabytes=170)
SCREENS = {
    "laptop": (dict(viewport=dict(width=1440, height=900)), LAPTOP),
    "portrait": (dict(viewport=dict(width=390, height=844), device_scale_factor=3, has_touch=True, is_mobile=True), PHONE),
    "landscape": (dict(viewport=dict(width=844, height=390), device_scale_factor=3, has_touch=True, is_mobile=True), PHONE),
}
COVER = .15  # of the picture, at an effect's largest
FILES = ("game.js", "boss-fight.js", "glb-rig-loader.js")
MODELS = ROOT / "docs/demos/floor-001/models"

# What the graphics card really gets: every storage call, by the texture it goes to. Same random numbers in every run.
WATCH = """(() => {
  let seed = 7; Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const P = WebGL2RenderingContext.prototype, bound = new Map(), size = window.gpuTextures = new Map();
  const SIZE = {0x8C41:4, 0x8C43:4, 0x8058:4, 0x881A:8, 0x8814:16, 0x8229:1, 0x822B:2, 0x81A6:4, 0x88F0:4, 0x8CAC:4, 0x81A5:2, 0x8C3A:4, 0x822D:2, 0x822F:4, 0x822E:4, 0x8230:8};
  let unit = 0; const slot = t => unit + ':' + (t > 0x8513 && t < 0x851B ? 0x8513 : t);
  const wrap = (name, f) => { const was = P[name]; P[name] = function (...a) { f.apply(this, a); return was.apply(this, a); }; };
  wrap('activeTexture', u => { unit = u; });
  wrap('bindTexture', (t, tex) => { bound.set(slot(t), tex); });
  wrap('deleteTexture', t => { size.delete(t); });
  const put = (t, levels, format, w, h, d = 1) => { let n = 0; for (let i = 0; i < levels; i++) n += Math.max(1, w >> i) * Math.max(1, h >> i) * d;
    size.set(bound.get(slot(t)), {bytes: n * (SIZE[format] || 4) * (t === 0x8513 ? 6 : 1), target: format === 0x881A || format === 0x81A6 || format === 0x88F0 || format === 0x8CAC, w, h}); };
  wrap('texStorage2D', put);
  wrap('texStorage3D', put);
  wrap('texImage2D', (...a) => { if (a.length === 9 && a[1] === 0) put(a[0], 1, a[2], a[3], a[4]); });
})()"""

SETUP = """() => {
  const G = window.game001; G._loop = () => {}; G.budget.sample = () => {}; G.state = 'playing'; G.still = true;
  const info = G.renderer.info; info.autoReset = false;
  const inside = (o, root) => { for (; o; o = o.parent) if (o === root) return true; return false; };
  const name = o => {
    if (!inside(o, G.scene)) return 'other passes';
    const pose = G.bossRig;
    if (inside(o, pose.axeGroup) || inside(o, pose.nodachiGroup) || inside(o, pose.shield)) return 'boss weapons';
    if (inside(o, pose.root)) return 'boss';
    if (inside(o, G.playerRig.root)) return 'hero';
    if (inside(o, G.allyRig.root)) return 'ally';
    for (let p = o; p; p = p.parent) { const tag = p.userData.part; if (tag) return tag;
      if (p.parent === G.scene && Math.abs(Math.abs(p.position.x) - 6.8) < .01 && Math.abs(p.position.z + 13) < .01) return 'minions';
      if (p.parent === G.scene && Math.abs(Math.hypot(p.position.x, p.position.z) - 16.8) < .02 && !p.position.y) return 'columns'; }
    if (o === G.arenaEmbers || o === G.telegraph || o.parent === G.telegraph || o === G.trailMesh || o === G.healAura || o === G.parryGlint || inside(o, G.portalGroup) ||
        G.sparks.some(s => s.mesh && s.mesh === o) || G.shatterShards.some(s => s.mesh && s.mesh === o) || G.thrownProps.some(s => inside(o, s.mesh)) || G.shockwaves.some(s => s.mesh === o) || o.renderOrder >= 30) return 'effects';
    return 'hall and props';
  };
  let parts = null; const draw = G.renderer.renderBufferDirect;
  G.renderer.renderBufferDirect = (camera, scene, geometry, material, object, group) => {
    const t = info.render.triangles, c = info.render.calls;
    draw(camera, scene, geometry, material, object, group);
    if (parts) { const key = scene === null ? 'shadow: ' + name(object) : name(object), row = parts[key] ||= [0, 0]; row[0] += info.render.triangles - t; row[1] += info.render.calls - c; } };
  window.frame = () => { parts = {}; info.reset(); G.composer.render(); const out = {triangles:info.render.triangles, draws:info.render.calls, parts}; parts = null; return out; };
  const go = (n, dt = 1/60) => { for (let i = 0; i < n; i++) { G.elapsedFight += dt; G.hitstopTimer = 0;
    G._updatePlayer(dt); G._updateAlly(dt); G._updateBoss(dt); G.lightTrace.update(dt, G.player); G._updateVfx(dt, G.elapsedFight); G._updateCamera(dt, G.elapsedFight); } };
  window.VIEWS = ['start', 'centre', 'wall', 'fight 1', 'fight 2', 'phase change', 'phase change by the wall', 'shards'];
  window.view = (where, i) => {
    const a = i * Math.PI / 4, s = Math.sin(a), c = Math.cos(a), P = G.player, B = G.boss;
    G.sparks.forEach(o => { o.life = 0; }); if (G.trailPoints) { G.trailPoints.length = 0; G._updateTrailMesh(); } G._updateVfx(0, 0); G.elapsedFight = 1; G.lightTrace.clear(); G.trail?.clear();
    if (where === 'start') {
      Object.assign(P, {x:0, z:7.4, yaw:Math.PI}); Object.assign(B, {x:0, z:-5.4, yaw:0}); G._hideTelegraph();
      for (const [r, e] of [[G.playerRig, P], [G.bossRig, B]]) { r.root.position.set(e.x, 0, e.z); r.root.rotation.y = e.yaw; }
      G.state = 'menu'; G.still = false; G._updateCamera(0, a / .14); G.still = true; G.state = 'playing'; return; }
    const phase = where === 'fight 2' || where === 'shards' ? 2 : 1, far = where.endsWith('wall') ? 19 : where === 'centre' ? 0 : 9, apart = where === 'centre' ? 7 : 4;
    G.bossRig.axeGroup.visible = G.bossRig.shield.visible = phase === 1; G.bossRig.nodachiGroup.visible = phase === 2;
    // The hero stands at the spot and looks along the heading, the boss in front of him.
    Object.assign(P, {x:-s * far, z:-c * far, yaw:a, action:'idle', invuln:99, hp:1000, timer:0});
    Object.assign(B, {x:-s * (far - apart), z:-c * (far - apart), yaw:a + Math.PI, phase, hp:phase === 2 ? 900 : 4000, state:'stalk', rest:1e9, timer:1e9, target:'player'});
    Object.assign(G.ally, {x:P.x + c * 2.6, z:P.z - s * 2.6, aggroTimer:0, attackCd:1e9});
    G.thrownProps.forEach(o => { o.life = 0; }); G.shatterShards.forEach(o => { o.life = 0; }); G.portalGroup.visible = where === 'shards';
    G.duelCam.reset(); go(45);
    if (where.startsWith('phase change')) { G._triggerPhase2(); go(6); }
    if (where === 'shards') { G._spawnPolygonShatter(P.x, P.z); go(6); }
    if (where.startsWith('fight')) { Object.assign(B, {state:'windup', attackType:phase === 2 ? 'slam' : 'cleave', timer:.6, hitApplied:false});
      Object.assign(P, {action:'attack', timer:.34, hitApplied:true}); go(9);
      G._spawnSparks(B.x, 1.6, B.z, 0xffd57a, 38, 7.8); G._spawnSparks(P.x, 1.35, P.z, 0xfff5cc, 105, 12); go(5); } };
  // One pixel that is not a number spreads through the glow and blacks out the picture.
  const {width:w, height:h} = G.composer.renderTarget1, clean = G.composer.renderTarget1.clone();
  window.broken = () => { G.renderer.setRenderTarget(clean); G.renderer.render(G.scene, G.camera); const p = new Uint16Array(w * h * 4);
    G.renderer.readRenderTargetPixels(clean, 0, 0, w, h, p); G.renderer.setRenderTarget(null); let n = 0; for (let i = 0; i < p.length; i++) if ((p[i] & 0x7C00) === 0x7C00) n++; return n; };
  // How much of the picture an effect changes at its largest, over the time it runs.
  const {width:cw, height:ch} = G.canvas, gl = G.renderer.getContext();
  const pixels = () => { const p = new Uint8Array(cw * ch * 4); G.composer.render(); gl.readPixels(0, 0, cw, ch, gl.RGBA, gl.UNSIGNED_BYTE, p); return p; };
  window.EFFECTS = { parry: () => { G.player.parryWindow = 1; G.player.invuln = 0; G._damagePlayer(1); }, hit: () => G._damageBoss(1, true), hurt: () => { G.player.invuln = 0; G._damagePlayer(1); },
    heal: () => { G.player.hp = 500; G._triggerHeal(); }, dodge: () => G._startPlayerAction('dodge'), attack: () => G._startPlayerAction('attack'), skill: () => G._startPlayerAction('skill', null),
    horizontal: () => G._startPlayerAction('skill', 0), slant: () => G._startPlayerAction('skill', 1), vertical: () => G._startPlayerAction('skill', 2) };
  window.effect = async (name, keep) => { G.arenaEmbers.visible = false; let most = 0, best = null, at = 0;
    const lit = () => [G.trailMesh, G.healAura, G.sparkBits?.mesh, G.shardBits?.mesh, ...G.sparks.map(s => s.mesh), ...G.scene.children.filter(o => (o.renderOrder >= 30 || o.isGroup && o.children[0]?.renderOrder >= 30) || o.geometry?.attributes.shade || o.geometry?.attributes.info)].filter(o => o?.visible);
    view('centre', 0); G.player.crystals = 3; G.boss.hp = 4000; EFFECTS[name]();
    for (let f = 0; f < 30; f++) { go(1); if (f % 3) continue; const on = pixels(), shown = lit(); shown.forEach(o => { o.visible = false; }); const off = pixels(); shown.forEach(o => { o.visible = true; });
      let n = 0; for (let i = 0; i < on.length; i += 4) if (Math.abs(on[i] - off[i]) + Math.abs(on[i + 1] - off[i + 1]) + Math.abs(on[i + 2] - off[i + 2]) > 90) n++;
      if (n >= most) { most = n; at = f; if (keep) { G.composer.render(); best = G.canvas.toDataURL('image/jpeg', .9); } } }
    Object.assign(G.player, {action:'idle', timer:0}); G.arenaEmbers.visible = true; return [most / cw / ch, at, best]; };
  window.memory = () => { let pictures = 0, targets = 0; for (const t of gpuTextures.values()) t.target ? targets += t.bytes : pictures += t.bytes; return [pictures / 1048576, targets / 1048576]; };
  // The game's own loop has one more frame waiting. Let it pass, or it would move the camera of the first view.
  return new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done())));
}"""


def files_within_limits(check):
    """The size limits of the models this room loads: 3 MB a file, 500 KB a picture."""
    text = (ROOT / "docs/demos/floor-001/game.js").read_text(encoding="utf-8")
    for path in sorted(MODELS.glob("*.glb")):
        if path.stem.removesuffix("_phone").removesuffix("_lite") not in text:
            continue
        data = path.read_bytes()
        n = struct.unpack("<I", data[12:16])[0]
        head = json.loads(data[20:20 + n])
        pictures = [head["bufferViews"][i["bufferView"]]["byteLength"] for i in head.get("images", [])]
        check(len(data) <= 3 * 1024 * 1024 and max(pictures, default=0) <= 500 * 1024,
              f"{path.name}: {len(data) / 1024:.0f} KB, largest picture {max(pictures, default=0) / 1024:.0f} KB")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--ref")
    parser.add_argument("--parts", action="store_true")
    parser.add_argument("--shots")
    parser.add_argument("--screen", choices=SCREENS)
    args = parser.parse_args()
    if args.shots:
        pathlib.Path(args.shots).mkdir(parents=True, exist_ok=True)
    failures = []

    def check(ok, label):
        print("ok  " if ok else "FAIL", label, flush=True)
        if not ok:
            failures.append(label)

    files_within_limits(check)
    server = Server(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT / "docs")))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio"])
        for name, (screen, limit) in SCREENS.items():
            if args.screen and name != args.screen:
                continue
            context = browser.new_context(**screen)
            page = context.new_page()
            page.add_init_script(WATCH)
            html = (ROOT / "docs/demos/floor-001/boss.html").read_text(encoding="utf-8")
            page.route("**/floor-001/boss.html*", lambda r: r.fulfill(
                body=html.replace("const game = new", "const game = window.game001 = new"), content_type="text/html; charset=utf-8"))
            if args.ref:
                for file in FILES:
                    page.route(f"**/floor-001/{file}*", functools.partial(
                        lambda body, route: route.fulfill(body=body, content_type="text/javascript"), old_file(args.ref, file)))
            page.goto(f"http://127.0.0.1:{server.server_port}/demos/floor-001/boss.html", wait_until="domcontentloaded", timeout=120000)
            page.wait_for_function("window.game001 && game001._sentinelsLoaded && game001.allyGlbRig && !game001.loading", timeout=180000)
            page.wait_for_timeout(2500)
            page.locator("#btn-start").click()
            page.evaluate(SETUP)
            worst = None
            for where in page.evaluate("VIEWS"):
                rows, broken = [], 0
                for i in range(8):
                    page.evaluate("([w, i]) => view(w, i)", [where, i])
                    rows.append(page.evaluate("frame()"))
                    broken += page.evaluate("broken()")
                    if args.shots and i in (0, 3):
                        data = page.evaluate("(game001.composer.render(), game001.canvas.toDataURL('image/jpeg', .92))")
                        (pathlib.Path(args.shots) / f"{name}_{where.replace(' ', '')}_{i}.jpg").write_bytes(base64.b64decode(data.split(",")[1]))
                heavy, busy = max(r["triangles"] for r in rows), max(r["draws"] for r in rows)
                check(heavy <= limit["triangles"] and busy <= limit["draws"],
                      f"{name} {where}: {min(r['triangles'] for r in rows):,} to {heavy:,} triangles, {min(r['draws'] for r in rows)} to {busy} draws")
                if broken:
                    check(False, f"{name} {where}: {broken} colour values are not numbers")
                for r in rows:
                    if worst is None or r["triangles"] > worst["triangles"]:
                        worst = r | {"where": where}
            cover = {}
            for effect in page.evaluate("Object.keys(EFFECTS)"):
                share, _, data = page.evaluate("([e, keep]) => effect(e, keep)", [effect, bool(args.shots)])
                cover[effect] = share
                if data:
                    (pathlib.Path(args.shots) / f"{name}_effect_{effect}.jpg").write_bytes(base64.b64decode(data.split(",")[1]))
            check(max(cover.values()) <= COVER, f"{name}: share of the picture an effect covers " + ", ".join(f"{k} {v:.1%}" for k, v in cover.items()))
            pictures, targets = page.evaluate("memory()")
            check(pictures + targets <= limit["megabytes"], f"{name}: {pictures:.0f} MB of pictures and {targets:.0f} MB of render targets")
            if name == "laptop":
                # Changing weapons, even while the last one is loading, leaves one hero and no pictures behind.
                for order in (["rapier", "curved", "sword"], ["curved", "sword"]):
                    page.evaluate("o => o.forEach(w => game001.setWeapon(w))", order)
                    page.wait_for_function("game001.playerGlbRig && game001.playerRig.bladeMat.map", timeout=60000)
                    page.wait_for_timeout(1500)
                heroes = page.evaluate("(() => { let n = 0; game001.playerRig.root.traverse(o => { if (o.isSkinnedMesh) n++; }); view('centre', 0); frame(); return n; })()")
                after = page.evaluate("memory()")[0]
                check(heroes == 1 and after <= pictures + 1, f"{name}: after five weapon changes there is {heroes} hero and {after:.0f} MB of pictures")
            if args.parts:
                print(f"     heaviest frame, {worst['where']}:")
                for part, (triangles, draws) in sorted(worst["parts"].items(), key=lambda row: -row[1][0]):
                    print(f"     {part:28}{triangles:>10,}{draws:>6}")
            context.close()
        browser.close()
    server.shutdown()
    print(f"{len(failures)} failed")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
