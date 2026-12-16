#!/usr/bin/env python3
"""Copy The Seed SDK into systems/cardinal/seed/ at one pinned commit, or check that the copy is unchanged.

    python systems/cardinal/sync_seed.py --from /path/to/the-seed --commit SHA   # refresh the copy
    python systems/cardinal/sync_seed.py --check                                 # CI: copy == what UPSTREAM pins

The Seed (https://github.com/waterdolphinkiller/the-seed) is the engine; this folder holds a read-only copy of its
Python SDK so floors can be converted and checked here. Do not edit systems/cardinal/seed/ by hand: change The Seed,
then sync again. UPSTREAM records the repository and commit the copy was taken from, and a SHA-256 of every copied
file, so --check needs no network.

Copied: sdk/python/ (every package's pyproject.toml and src/, README.md, INVARIANTS.md, dev-install scripts), the
kernel skill (kernel/skills/the-seed-kernel/) and LICENSE. Not copied: tests, server/, the rest of the repository.
Standard library only.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEST = HERE / "seed"
UPSTREAM = HERE / "UPSTREAM.json"
REPO_URL = "https://github.com/waterdolphinkiller/the-seed"
INCLUDE = ("sdk/python", "kernel/skills/the-seed-kernel", "LICENSE")
SKIP_PARTS = {"tests", "__pycache__", "build", "dist"}


def tracked_files(source: Path, commit: str) -> list[str]:
    out = subprocess.run(["git", "-C", str(source), "ls-tree", "-r", "--name-only", commit, "--", *INCLUDE],
                         check=True, capture_output=True, text=True).stdout.splitlines()
    keep = []
    for name in out:
        parts = name.split("/")
        if any(p in SKIP_PARTS or p.endswith(".egg-info") for p in parts):
            continue
        keep.append(name)
    return sorted(keep)


def blob(source: Path, commit: str, name: str) -> bytes:
    return subprocess.run(["git", "-C", str(source), "show", f"{commit}:{name}"], check=True,
                          capture_output=True).stdout


def digest(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sync(source: Path, commit: str, repo: str) -> int:
    full = subprocess.run(["git", "-C", str(source), "rev-parse", "--verify", f"{commit}^{{commit}}"], check=True,
                          capture_output=True, text=True).stdout.strip()
    names = tracked_files(source, full)
    if not names:
        print(f"sync_seed: nothing to copy from {full}", file=sys.stderr)
        return 1
    if DEST.exists():
        shutil.rmtree(DEST)
    files = {}
    for name in names:
        data = blob(source, full, name)
        target = DEST / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        files[name] = digest(data)
    UPSTREAM.write_text(json.dumps({"repository": repo, "commit": full, "files": files}, indent=1,
                                   ensure_ascii=False, sort_keys=True) + "\n", encoding="utf-8")
    print(f"sync_seed: copied {len(files)} files of {repo} at {full}")
    return 0


def check() -> int:
    if not UPSTREAM.is_file():
        print("sync_seed: UPSTREAM.json is missing", file=sys.stderr)
        return 1
    pinned = json.loads(UPSTREAM.read_text(encoding="utf-8"))["files"]
    present = {p.relative_to(DEST).as_posix() for p in DEST.rglob("*")
               if p.is_file() and "__pycache__" not in p.relative_to(DEST).parts} if DEST.is_dir() else set()
    problems = [f"missing: {n}" for n in sorted(set(pinned) - present)]
    problems += [f"not in the pinned copy: {n}" for n in sorted(present - set(pinned))]
    problems += [f"changed: {n}" for n in sorted(set(pinned) & present)
                 if digest((DEST / n).read_bytes()) != pinned[n]]
    if problems:
        print("sync_seed: systems/cardinal/seed/ differs from the copy UPSTREAM.json pins "
              "(change The Seed, then sync again):", file=sys.stderr)
        for p in problems[:50]:
            print("  " + p, file=sys.stderr)
        return 1
    print(f"sync_seed: the copy matches UPSTREAM.json ({len(pinned)} files)")
    return 0


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--from", dest="source", type=Path, help="a checkout of The Seed")
    ap.add_argument("--commit", help="the commit of The Seed to copy")
    ap.add_argument("--repository", default=REPO_URL, help="where the pinned commit can be fetched (default: The Seed)")
    ap.add_argument("--check", action="store_true", help="check the copy against UPSTREAM.json")
    a = ap.parse_args(argv)
    if a.check:
        return check()
    if not (a.source and a.commit):
        ap.error("give --from and --commit, or --check")
    return sync(a.source, a.commit, a.repository)


if __name__ == "__main__":
    sys.exit(main())
