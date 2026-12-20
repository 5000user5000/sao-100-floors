"""D and the right arrow go to the right of the screen, A and the left arrow to the left."""

# How far the walker has moved, or the view has turned, towards the right of the first picture.
WATCH = """() => {
  const m = test24.camera.matrixWorld.elements, p = test24.player;
  const right = [m[0],m[2]], from = [p.x,p.z];
  window.shift = () => {
    const e = test24.camera.matrixWorld.elements;
    return {step:(p.x-from[0])*right[0]+(p.z-from[1])*right[1], turn:-e[8]*right[0]-e[10]*right[1]};
  };
}"""


def run(session):
    with session() as page:
        for yaw in (0,1.57,-2.4):
            for key, kind, side in (("d","step",1),("a","step",-1),("ArrowRight","turn",1),("ArrowLeft","turn",-1)):
                page.evaluate("yaw => { test24.teleport(3,0); test24.face(yaw); }",yaw)
                page.wait_for_timeout(120)
                page.evaluate(WATCH)
                page.keyboard.down(key)
                page.wait_for_function(f"Math.abs(shift().{kind}) > .3",timeout=10000)
                page.keyboard.up(key)
                moved = page.evaluate("shift()")[kind]
                assert moved*side > 0, f"{key} at {yaw} went {moved:.2f} to the right"
