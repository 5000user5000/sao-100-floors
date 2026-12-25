#!/usr/bin/env python3
"""Report the size of docs/ and of every docs/demos/floor-NNN/ (RFC #684). Never blocks.

A floor over the budget is warned about only when this change makes it larger, or
takes it over the budget. Floors that were already over and did not grow are listed
as exempt; growth up to SLACK (small code edits) does not count. Sizes come from the git tree, so sparse checkouts report correctly.

  python scripts/demo_size_budget.py                 # list only, no comparison
  python scripts/demo_size_budget.py --base HEAD^1   # also warn about growth
"""
import argparse
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MIB = 1024 * 1024
FLOOR_BUDGET = 15 * MIB
PAGES_LIMIT = 1024 * MIB
PAGES_WARN = 0.8
SLACK = MIB // 10
EXEMPT, GREW, CROSSED = "既有超額，本次未明顯增加（豁免）", "既有超額，本次又增加", "本次超過預算"


def tree_sizes(ref, root=ROOT):
    """Return (bytes under docs/, {floor: bytes}) for a commit."""
    out = subprocess.run(["git", "-C", str(root), "ls-tree", "-r", "-l", "-z", ref, "--", "docs/"],
                         check=True, capture_output=True).stdout.decode("utf-8")
    total, floors = 0, {}
    for row in filter(None, out.split("\0")):
        meta, path = row.split("\t", 1)
        size = meta.split()[3]
        if size == "-":  # submodule
            continue
        total += int(size)
        match = re.match(r"docs/demos/(floor-\d{3})/", path)
        if match:
            floors[match[1]] = floors.get(match[1], 0) + int(size)
    return total, floors


def review(floors, base=None):
    """Return [(floor, size, growth or None, state)] for floors over budget, largest first."""
    rows = []
    for floor, size in sorted(floors.items(), key=lambda item: -item[1]):
        if size <= FLOOR_BUDGET:
            continue
        before = None if base is None else base.get(floor, 0)
        if before is None:
            state = "超額"
        elif before > FLOOR_BUDGET:
            state = GREW if size - before > SLACK else EXEMPT
        else:
            state = CROSSED
        rows.append((floor, size, None if before is None else size - before, state))
    return rows


def mib(value, sign=False):
    return f"{value / MIB:{'+' if sign else ''}.2f} MiB"


def report(total, floors, base=None):
    """Return (markdown lines, warning lines)."""
    base_total, base_floors = base or (None, None)
    change = "" if base_total is None else f"，本次 {mib(total - base_total, True)}"
    lines = ["### 樓層體積（提醒，不阻擋合併）", "",
             f"`docs/` 共 {mib(total)}，為 GitHub Pages 1 GiB 上限的 {total / PAGES_LIMIT:.1%}{change}。",
             f"單層預算 {mib(FLOOR_BUDGET)}，{len(floors)} 層中有 {sum(s > FLOOR_BUDGET for s in floors.values())} 層超過。", ""]
    warnings = []
    rows = review(floors, base_floors)
    if rows:
        lines += ["|樓層|大小|本次變化|狀態|", "|---|--:|--:|---|"]
    for floor, size, growth, state in rows:
        lines.append(f"|{floor}|{mib(size)}|{'—' if growth is None else mib(growth, True)}|{state}|")
        if state in (GREW, CROSSED):
            warnings.append(f"::warning title=單層體積預算::{floor} {mib(size)}（{mib(growth, True)}），{state}。"
                            "請縮減、改用外置資產（docs/shared/assets/README.md），或在 PR 說明原因。")
    if total >= PAGES_LIMIT * PAGES_WARN:
        warnings.append(f"::warning title=GitHub Pages 容量::docs/ 已達 {mib(total)}，"
                        f"為 1 GiB 上限的 {total / PAGES_LIMIT:.1%}")
    return lines, warnings


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--ref", default="HEAD")
    parser.add_argument("--base", help="commit to compare with")
    args = parser.parse_args()
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8")
    total, floors = tree_sizes(args.ref)
    lines, warnings = report(total, floors, tree_sizes(args.base) if args.base else None)
    print("\n".join(lines))
    # Annotations go to stderr so stdout can be appended to the job summary.
    for warning in warnings:
        print(warning, file=sys.stderr)


if __name__ == "__main__":
    main()
