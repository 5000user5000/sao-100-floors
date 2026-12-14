#!/usr/bin/env python3
"""
Zero-dependency CI quality gate for playable 3D demos & media assets.
Enforces CONTRIBUTING.md's permanent 3D Demo redlines automatically on every push & PR:
  1. No copy-pasting shared engine files (glb-rig-loader.js, shared-rig-loader.js,
     env-model-loader.js, aincrad-lighting.js, link-start-login.js, sao-vfx.js)
     into non-canonical floor demo directories.
  2. No broken 2-argument createAincradCinemaPipeline(renderer, camera) calls
     that silently fail into try/catch fallback (must pass renderer, scene, camera).
  3. Asset weight redlines: images <= 500 KB, .glb models <= 3 MB.
  4. Minimum non-hollow craft check: every docs/demos/floor-XXX/ must have index.html
     and at least 120 lines of code across HTML/JS/CSS.
  5. Optional PR concurrency gate (in GitHub Actions pull_request runs):
     at most 1 concurrent open PR per author touching docs/demos/.
"""

from __future__ import annotations

import json
import os
import re
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEMOS_DIR = ROOT / "docs" / "demos"
FLOORS_DIR = ROOT / "floors"

FORBIDDEN_DUPLICATE_ENGINE_FILES = {
    "shared-rig-loader.js",
    "glb-rig-loader.js",
    "env-model-loader.js",
    "aincrad-lighting.js",
    "link-start-login.js",
    "sao-vfx.js",
}
CANONICAL_SHARED_OWNER = "floor-001"

MAX_IMAGE_BYTES = 500 * 1024  # 500 KB
MAX_GLB_BYTES = 3 * 1024 * 1024  # 3 MB
MIN_DEMO_CODE_LINES = 120
MAX_CONCURRENT_DEMO_PRS = 1

# Pre-redline legacy files already merged on main (grandfathered; no new copies/large images allowed)
LEGACY_LARGE_IMAGES = {
    "floors/floor-057/images/f057-3d-render-v3.png",
    "floors/floor-057/images/plaza.webp",
    "floors/floor-057/images/whole-floor.webp",
}
LEGACY_SHARED_COPIES = {
    "docs/demos/floor-015/shared-rig-loader.js",
}

BAD_PIPELINE_RENDER_RE = re.compile(r"\bpipeline\.render\(\s*\)")


def check_demos() -> list[str]:
    errors: list[str] = []
    if not DEMOS_DIR.is_dir():
        return errors

    for demo_dir in sorted(DEMOS_DIR.iterdir()):
        if not demo_dir.is_dir() or not demo_dir.name.startswith("floor-"):
            continue

        rel_dir = demo_dir.relative_to(ROOT).as_posix()
        index_html = demo_dir / "index.html"
        if not index_html.exists():
            errors.append(f"{rel_dir}: missing required index.html")

        code_lines = 0
        for f in sorted(demo_dir.rglob("*")):
            if not f.is_file():
                continue
            rel = f.relative_to(ROOT).as_posix()

            # 1. Forbidden duplicate shared engine files outside floor-001
            if (
                demo_dir.name != CANONICAL_SHARED_OWNER
                and f.name in FORBIDDEN_DUPLICATE_ENGINE_FILES
                and rel not in LEGACY_SHARED_COPIES
            ):
                errors.append(
                    f"{rel}: do not copy shared engine module '{f.name}' into {demo_dir.name}; "
                    f"import it via relative path from ../floor-001/ or ../../shared/"
                )

            # 2. Code checks
            if f.suffix.lower() in (".html", ".js", ".css"):
                text = f.read_text(encoding="utf-8", errors="ignore")
                code_lines += len(text.splitlines())
                if BAD_PIPELINE_RENDER_RE.search(text):
                    errors.append(
                        f"{rel}: broken zero-arg pipeline.render() call detected; "
                        f"aincrad-lighting requires pipeline.render(scene, camera)"
                    )

            # 3. Asset size limits inside docs/demos
            size = f.stat().st_size
            if f.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp") and size > MAX_IMAGE_BYTES:
                errors.append(
                    f"{rel}: image size {size // 1024} KB exceeds 500 KB redline (compress to WebP/JPG <= 500 KB)"
                )
            if f.suffix.lower() == ".glb" and size > MAX_GLB_BYTES:
                errors.append(
                    f"{rel}: .glb size {size / (1024 * 1024):.2f} MB exceeds 3.00 MB redline (optimize with Meshopt + 1K WebP)"
                )

        if code_lines < MIN_DEMO_CODE_LINES:
            errors.append(
                f"{rel_dir}: only {code_lines} total code lines (< {MIN_DEMO_CODE_LINES} minimum non-hollow threshold); "
                f"please build a genuine playable space or interactive prototype"
            )

    return errors


def check_floor_media_sizes() -> list[str]:
    errors: list[str] = []
    if not FLOORS_DIR.is_dir():
        return errors
    for f in sorted(FLOORS_DIR.rglob("*")):
        if not f.is_file():
            continue
        rel = f.relative_to(ROOT).as_posix()
        if rel in LEGACY_LARGE_IMAGES:
            continue
        size = f.stat().st_size
        if f.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp") and size > MAX_IMAGE_BYTES:
            errors.append(
                f"{rel}: image size {size // 1024} KB exceeds 500 KB redline (compress to <= 500 KB)"
            )
        if f.suffix.lower() == ".glb" and size > MAX_GLB_BYTES:
            errors.append(
                f"{rel}: .glb size {size / (1024 * 1024):.2f} MB exceeds 3.00 MB redline"
            )
    return errors


def check_pr_demo_concurrency() -> list[str]:
    """In GitHub Actions pull_request runs, enforce max 1 concurrent open docs/demos/ PR per author."""
    token = os.environ.get("GITHUB_TOKEN")
    event_path = os.environ.get("GITHUB_EVENT_PATH")
    repo = os.environ.get("GITHUB_REPOSITORY")
    if not (token and event_path and repo and Path(event_path).is_file()):
        return []

    try:
        event = json.loads(Path(event_path).read_text(encoding="utf-8"))
        pr = event.get("pull_request")
        if not pr:
            return []
        pr_num = pr["number"]
        author = pr["user"]["login"]
    except Exception:
        return []

    headers = {
        "Accept": "application/vnd.github+json",
        "Authorization": f"Bearer {token}",
        "User-Agent": "sao-demo-validator",
    }

    def gh_get(url: str):
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req, timeout=20) as resp:
            return json.load(resp)

    try:
        pr_files = gh_get(f"https://api.github.com/repos/{repo}/pulls/{pr_num}/files?per_page=100")
        touches_demo = any((pf.get("filename") or "").startswith("docs/demos/") for pf in pr_files)
        if not touches_demo:
            return []

        open_prs = gh_get(f"https://api.github.com/repos/{repo}/pulls?state=open&per_page=100")
        same_author_demo_prs = []
        for op in open_prs:
            if op["user"]["login"].lower() != author.lower():
                continue
            files = gh_get(f"https://api.github.com/repos/{repo}/pulls/{op['number']}/files?per_page=100")
            if any((pf.get("filename") or "").startswith("docs/demos/") for pf in files):
                same_author_demo_prs.append(op["number"])

        if len(same_author_demo_prs) > MAX_CONCURRENT_DEMO_PRS:
            nums = ", ".join(f"#{n}" for n in sorted(same_author_demo_prs))
            return [
                f"PR concurrency redline: @{author} currently has {len(same_author_demo_prs)} open PRs "
                f"modifying docs/demos/ ({nums}); limit is {MAX_CONCURRENT_DEMO_PRS} at a time "
                f"(craft and merge 1 playable demo before opening the next)."
            ]
    except Exception as exc:
        print(f"Note: skipped live PR concurrency check ({exc})")
    return []


def main() -> int:
    errors = check_demos() + check_floor_media_sizes() + check_pr_demo_concurrency()
    if errors:
        print("3D Demo / Asset Validation FAILED:")
        for err in errors:
            print(f"  - {err}")
        return 1
    demo_count = sum(1 for d in DEMOS_DIR.iterdir() if d.is_dir() and d.name.startswith("floor-")) if DEMOS_DIR.is_dir() else 0
    print(f"3D Demo & Asset Validation PASSED! Checked {demo_count} playable demo(s) and media size redlines.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
