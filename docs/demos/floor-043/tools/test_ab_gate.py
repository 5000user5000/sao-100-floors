import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ab_gate import FAIL, PASS, REVIEW, UNSURE, balance, compare_images, confirm_load, interval, judge, judge_load, judge_speed


def side(ms=40.0, image="same", **extra):
    slices = [{"gpu": ms + d, "cpu": 4.0, "frame": ms, "worst": 9.0} for d in (0, .3, -.2, .1, -.3, .2)]
    return {"slices": slices, "image": image, "errors": [], "load_s": 30.0, "longest_block_s": 8.0,
            "calls": 27, "triangles": 1600000, "texture_mb": 200, "blank": False, **extra}


def verdict(new, changed=0.0, approvals=None, **row):
    view = {"view": "F01", "load_judged": True, "changed": changed, "old": side(), "new": new, **row}
    return judge({"views": [view]}, approvals)["status"]


class SpeedTest(unittest.TestCase):
    def test_drift_shared_by_both_sides_is_not_a_change(self):
        # The laptop heats up: both sides drift from 44 to 63 ms.
        old = [44, 47, 51, 55, 59, 63]
        new = [44.4, 46.8, 51.3, 54.9, 59.2, 62.7]
        self.assertEqual(judge_speed(old, new)[0], PASS)

    def test_slowdown_and_speedup(self):
        old = [50, 52, 51, 53, 50, 52]
        self.assertEqual(judge_speed(old, [v * 1.15 for v in old])[0], FAIL)
        self.assertEqual(judge_speed(old, [v * .7 for v in old])[0], PASS)

    def test_noise_is_never_a_pass(self):
        self.assertEqual(judge_speed([40, 60, 45, 70, 42, 66], [66, 41, 71, 46, 60, 40])[0], UNSURE)

    def test_missing_samples_are_never_a_pass(self):
        self.assertIsNone(interval([None] * 6, [40] * 6))
        self.assertEqual(judge_speed([40, 41], [20, 20])[0], UNSURE)

    def test_tiny_cpu_difference_is_ignored(self):
        self.assertEqual(judge_speed([1.0] * 6, [1.4] * 6, floor=1.0)[0], PASS)
        self.assertEqual(judge_speed([4.0] * 6, [6.0] * 6, floor=1.0)[0], FAIL)


class LaunchOrderTest(unittest.TestCase):
    @staticmethod
    def rounds(change):
        noise = [1, 1.04, 0.97, 1.02, 0.98, 1.01]
        make = lambda k: [{"gpu": 20 * n * k, "cpu": 20 * n * k, "frame": 20, "worst": 30, "calls": 1, "triangles": 1}
                          for n in noise]
        # The version launched second runs 15% slower.
        old = balance(make(1), make(1.15))
        new = balance(make(1.15 * change), make(change))
        return judge_speed([x["cpu"] for x in old], [x["cpu"] for x in new])[0]

    def test_launch_order_bias_cancels(self):
        self.assertEqual(self.rounds(1), PASS)

    def test_real_slowdown_survives(self):
        self.assertEqual(self.rounds(1.12), FAIL)


class VerdictTest(unittest.TestCase):
    def test_identical_passes(self):
        self.assertEqual(verdict(side()), PASS)

    def test_visible_change_needs_approval_of_that_exact_image(self):
        new = side(image="abc")
        self.assertEqual(verdict(new, changed=.2), REVIEW)
        self.assertEqual(verdict(new, changed=.2, approvals={"F01": "abc"}), PASS)
        self.assertEqual(verdict(new, changed=.2, approvals={"F01": "older"}), REVIEW)

    def test_approval_never_excuses_a_slowdown(self):
        self.assertEqual(verdict(side(ms=50, image="abc"), changed=.2, approvals={"F01": "abc"}), FAIL)

    def test_new_errors_blank_and_crashes_fail(self):
        self.assertEqual(verdict(side(errors=["TypeError"])), FAIL)
        self.assertEqual(verdict(side(blank=True)), FAIL)
        self.assertEqual(verdict({"errors": []}, problem="TimeoutError"), FAIL)

    def test_load(self):
        self.assertEqual(judge_load(36, 38), PASS)
        self.assertEqual(judge_load(36, 50), FAIL)
        self.assertEqual(judge_load(1, 2), PASS)
        self.assertEqual(verdict(side(load_s=60.0)), FAIL)

    def test_slow_load_must_repeat(self):
        row = lambda: {"old": side(load_s=53.0), "new": side(load_s=130.0)}
        same, slow, calls = row(), row(), []
        confirm_load(same, lambda tag: calls.append(tag) or {"load_s": 54.0, "longest_block_s": 8.0})
        self.assertEqual((judge_load(same["old"]["load_s"], same["new"]["load_s"]), calls), (PASS, ["new", "old"]))
        confirm_load(slow, lambda tag: {"load_s": 90.0 if tag == "new" else 53.0, "longest_block_s": 8.0})
        self.assertEqual(judge_load(slow["old"]["load_s"], slow["new"]["load_s"]), FAIL)

    def test_growth_needs_review(self):
        self.assertEqual(verdict(side(texture_mb=300)), REVIEW)


class ImageTest(unittest.TestCase):
    def test_changed_share_and_blank(self):
        from PIL import Image
        with tempfile.TemporaryDirectory() as d:
            d = Path(d)
            a = Image.effect_noise((40, 40), 60).convert("RGB")
            a.save(d / "a.png")
            b = a.copy()
            b.paste((255, 0, 0), (0, 0, 20, 20))
            b.save(d / "b.png")
            Image.new("RGB", (40, 40)).save(d / "c.png")
            self.assertEqual(compare_images(d / "a.png", d / "a.png", d / "x.png"), (0, False))
            changed, blank = compare_images(d / "a.png", d / "b.png", d / "x.png")
            self.assertAlmostEqual(changed, .25, delta=.01)
            self.assertFalse(blank)
            self.assertTrue(compare_images(d / "a.png", d / "c.png", d / "x.png")[1])


if __name__ == "__main__":
    unittest.main()
