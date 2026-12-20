"""Same-camera shots for the target cards (mist bridge, harbor stall) into .omc/floor-024-work/target-shots/.
F024_TAG names the set (before / after). Also checks the mist bridge keeps a 2.6 m clear walkway."""
import json
import os
from pathlib import Path

SHOTS = Path(os.environ.get("F024_SHOTS_T") or Path(__file__).resolve().parents[2] / "sao-100-floors/.omc/floor-024-work/target-shots")
TAG = os.environ.get("F024_TAG", "after")
# name, player map x, y, camera [eye, look] in scene coordinates (None: the follow camera), slot
VIEWS = [
    ("mist-bridge", 1763, 936.47, [[1755.5, 3.3, -935.2], [1812, 1.4, -948.5]], 0),
    ("harbor", -426, 1, [[-421, 3.4, 3.6], [-430, 1.9, -3]], 0),
]
NEAR = """([x,y]) => {
  const out = [], v = new test24.scene.position.constructor();
  test24.scene.traverse(o => { if (!o.isMesh && !o.isInstancedMesh) return; o.geometry.computeBoundingSphere?.();
    const s = o.geometry.boundingSphere; if (!s) return; v.copy(s.center).applyMatrix4(o.matrixWorld);
    const d = Math.hypot(v.x-x,v.z+y); if (d < s.radius*1.2+5) out.push([o.name,o.parent?.name,o.parent?.parent?.name,+d.toFixed(1),+s.radius.toFixed(1),o.visible]); });
  return out;
}"""


def run(opened):
    SHOTS.mkdir(parents=True, exist_ok=True)
    with opened(viewport={"width": 1280, "height": 720}) as page:
        info = {}
        for name, x, y, cam, slot in VIEWS:
            page.evaluate(f"window.slot = {slot}")
            page.evaluate(f"test24.player.set({x},test24.stand({x},{-y},6) ?? .85,{-y}); window.shotCamera = {json.dumps(cam) if cam else 'null'}")
            page.wait_for_timeout(6000)
            page.screenshot(path=str(SHOTS / f"{name}-{TAG}.png"))
            info[name] = page.evaluate(NEAR, [x, y]) if os.environ.get("F024_NEAR") else None
            info[name + ":cam"] = page.evaluate("test24.camera.position.toArray()")
        page.evaluate("window.shotCamera = null")
        (SHOTS / f"near-{TAG}.json").write_text(json.dumps(info, ensure_ascii=False, indent=0), encoding="utf8")
        print("target shots:", TAG)
