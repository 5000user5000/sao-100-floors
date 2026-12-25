"""Tests for demo_size_budget.py. Run: python scripts/test_demo_size_budget.py"""
import subprocess
import tempfile
import unittest
from pathlib import Path

from demo_size_budget import CROSSED, EXEMPT, FLOOR_BUDGET, GREW, MIB, PAGES_LIMIT, SLACK, report, review, tree_sizes


class Budget(unittest.TestCase):
    def test_states(self):
        over = FLOOR_BUDGET + MIB
        now = {"floor-001": over, "floor-002": over, "floor-003": over, "floor-004": over, "floor-005": FLOOR_BUDGET}
        base = {"floor-001": over - SLACK, "floor-002": over - SLACK - 1, "floor-003": MIB}
        states = {row[0]: row[3] for row in review(now, base)}
        self.assertEqual(states, {
            "floor-001": EXEMPT, "floor-002": GREW, "floor-003": CROSSED, "floor-004": CROSSED})
        warnings = report(sum(now.values()), now, (0, base))[1]
        self.assertEqual([w.split("::")[2][:9] for w in warnings], ["floor-002", "floor-003", "floor-004"])

    def test_shrinking_an_over_budget_floor_is_quiet(self):
        self.assertEqual(report(1, {"floor-001": FLOOR_BUDGET + 1}, (2, {"floor-001": FLOOR_BUDGET * 2}))[1], [])

    def test_without_base_only_lists(self):
        lines, warnings = report(1, {"floor-001": FLOOR_BUDGET + 1})
        self.assertIn("floor-001", "\n".join(lines))
        self.assertEqual(warnings, [])

    def test_pages_limit_warning(self):
        self.assertEqual(report(int(PAGES_LIMIT * .79), {})[1], [])
        self.assertEqual(len(report(int(PAGES_LIMIT * .81), {})[1]), 1)

    def test_tree_sizes_read_the_commit_not_the_disk(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            git = lambda *a: subprocess.run(["git", "-C", folder, "-c", "user.name=t", "-c", "user.email=t@t.invalid", *a],
                                            check=True, capture_output=True)
            git("init", "-q")
            for name, size in {"docs/demos/floor-001/塔 a.glb": 7, "docs/demos/index.html": 3, "floors/floor-001/x": 50}.items():
                path = root / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(b"x" * size)
            git("add", "-A")
            git("commit", "-qm", "x")
            (root / "docs/demos/index.html").unlink()
            self.assertEqual(tree_sizes("HEAD", root), (10, {"floor-001": 7}))


if __name__ == "__main__":
    unittest.main()
