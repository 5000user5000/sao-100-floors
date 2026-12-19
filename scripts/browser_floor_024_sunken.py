"""The sunken old town: loads on approach, carries a walker over planks, stairs and streets, and is released again."""

FIELD = "review24.scene.children.find(o => o.children[0]?.userData.shows)"
# Draws and triangles of the place alone: in the picture, then in the shadow map.
BUDGET = """async () => { const {renderer} = review24, town = %s, {parent} = town;
  const count = () => new Promise(done => { window.samples = []; setTimeout(() => { const s = samples.at(-1); window.samples = null; done(s); },400); });
  const cost = async () => { const all = await count(); parent.remove(town); const rest = await count(); parent.add(town); return [all[1]-rest[1],all[2]-rest[2]]; };
  const both = await cost();
  renderer.shadowMap.autoUpdate = false;
  const view = await cost();
  renderer.shadowMap.autoUpdate = true;
  return [...view,both[0]-view[0],both[1]-view[1]]; }""" % FIELD


def loaded(page):
    return page.evaluate("performance.getEntriesByType('resource').some(r => r.name.includes('/sunken.glb'))")


def put(page, x, y, height, yaw):
    page.evaluate("([x,y,h,yaw]) => { test24.player.set(x,h,-y); test24.face(yaw); }", [x, y, height, yaw])


def walk(page, until, key="w"):
    page.keyboard.down(key)
    try:
        page.wait_for_function(until, timeout=30000)
    finally:
        page.keyboard.up(key)


def check(session, quality, draws, triangles, **context):
    with session(**context) as page:
        assert not loaded(page), "the old town must not load in the city"
        page.goto(page.url.split("?")[0]+f"?map=review&quality={quality}")
        page.wait_for_function("window.test24 && document.querySelector('output').textContent.includes('WASD')", timeout=120000)
        # 420 metres away nothing happens yet, 390 metres away the place appears.
        put(page, 1040, 1866-420, .8, 1.57)
        page.wait_for_timeout(700)
        assert not loaded(page)
        put(page, 1040, 1866-390, .8, 1.57)
        page.wait_for_function(FIELD, timeout=60000)

        # Down the south ramp into the water, and up again backwards.
        put(page, 1042, 1856, 1.4, 1.57)
        walk(page, "test24.player.y < -.3")
        assert page.evaluate("-test24.player.z") < 1849
        page.evaluate("test24.face(-1.57)")
        walk(page, "test24.player.y > 1.39")
        # Down the stairs from the platform to the square and against the wall of the tower.
        put(page, 1048, 1857, 1.4, -1.57)
        walk(page, "test24.player.y < -.3 && -test24.player.z > 1863.5")
        page.evaluate("test24.face(0)")
        page.keyboard.down("w")
        page.wait_for_timeout(2500)
        page.keyboard.up("w")
        assert page.evaluate("test24.player.x") > 1043.9, "walked through the tower"

        worst = [0]*4
        for x, y, height, yaw in [(1061, 1868, -.35, 0), (1021, 1866, 1.4, 3.14), (1063, 1850, -.35, -.9), (1033, 1856.6, 1.4, 3.6)]:
            put(page, x, y, height, yaw)
            page.wait_for_timeout(600)
            worst = [max(a, b) for a, b in zip(worst, page.evaluate(BUDGET))]
        print(f"sunken {quality}: {worst[0]} draws and {worst[1]} triangles in view, shadows {worst[2]} and {worst[3]}", flush=True)
        assert worst[0]+worst[2] <= draws and worst[1] <= triangles, worst

        before = page.evaluate("review24.renderer.info.memory.geometries")
        put(page, 1040, 1866-470, .8, 1.57)
        page.wait_for_function(f"!({FIELD})", timeout=10000)
        page.wait_for_timeout(400)
        assert page.evaluate("review24.renderer.info.memory.geometries") <= before-8, "geometry was not released"


def run(session):
    check(session, "laptop", 25, 135000)
    check(session, "phone", 25, 65000, has_touch=True, viewport=dict(width=390, height=844))
