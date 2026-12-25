"""Old-versus-new gate for a floor demo: nothing merges if it got slower, and
every visible change needs a person's approval.

  python docs/demos/floor-043/tools/ab_gate.py run --view F01
  python docs/demos/floor-043/tools/ab_gate.py judge --approvals approvals.json

See README.md beside this file.
"""
import argparse
import functools
import hashlib
import http.server
import io
import json
import math
import shutil
import statistics
import subprocess
import sys
import tarfile
import tempfile
import threading
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[3] / "scripts"))
from demo_acceptance import ROOT, QuietHandler  # noqa: E402

PASS, REVIEW, UNSURE, FAIL = "pass", "review", "unsure", "fail"
RANK = {PASS: 0, REVIEW: 1, UNSURE: 2, FAIL: 3}
EXIT = {PASS: 0, FAIL: 1, REVIEW: 3, UNSURE: 4}
SPEED_TOLERANCE = 0.05
CPU_FLOOR_MS = 1.0
HITCH_FLOOR_MS = 8.0
LOAD_TOLERANCE, LOAD_FLOOR_S = 0.25, 2.0
GROWTH_TOLERANCE = 0.05
CHANGED_PIXELS = 0.001
# Two-sided 95% Student t by degrees of freedom.
T95 = [None, 12.71, 4.30, 3.18, 2.78, 2.57, 2.45, 2.36, 2.31, 2.26, 2.23, 2.20, 2.18, 2.16, 2.14, 2.13]


def interval(old, new):
    """Ratio new/old from paired samples: (centre, low, high) at 95%. None if too few pairs."""
    logs = [math.log(b / a) for a, b in zip(old, new) if a and b and a > 0 and b > 0]
    if len(logs) < 3:
        return None
    mean = statistics.fmean(logs)
    dof = len(logs) - 1
    half = (T95[dof] if dof < len(T95) else 2.0) * statistics.stdev(logs) / math.sqrt(len(logs))
    return math.exp(mean), math.exp(mean - half), math.exp(mean + half)


def judge_speed(old, new, tolerance=SPEED_TOLERANCE, floor=0.0):
    """Pass only when the measurements rule out a slowdown beyond the tolerance."""
    r = interval(old, new)
    if r is None:
        return UNSURE, "量不到足夠樣本", None
    mid, low, high = r
    text = f"{(mid - 1) * 100:+.1f}%（{(low - 1) * 100:+.1f}～{(high - 1) * 100:+.1f}%）"
    if floor and statistics.median(new) - statistics.median(old) <= floor and high < 2:
        return PASS, text, r
    if low > 1 + tolerance or (low > 1 and mid > 1 + tolerance):
        return FAIL, text, r
    if high <= 1 + tolerance:
        return PASS, text, r
    return UNSURE, text, r


def judge_load(old, new):
    if new > old * (1 + LOAD_TOLERANCE) and new - old > LOAD_FLOOR_S:
        return FAIL
    return PASS


def judge_view(row, approvals=None):
    """All checks for one view as (name, status, detail)."""
    a, b, checks = row["old"], row["new"], []
    if b.get("errors"):
        fresh = [e for e in b["errors"] if e not in (a.get("errors") or [])]
        checks.append(("頁面錯誤", FAIL if fresh else REVIEW, (fresh or b["errors"])[0]))
    if row.get("problem"):
        checks.append(("執行", FAIL, row["problem"]))
        return checks
    for key, name, floor in (("gpu", "GPU 時間", 0), ("cpu", "CPU 時間", CPU_FLOOR_MS),
                             ("worst", "走動卡頓", HITCH_FLOOR_MS)):
        if key == "gpu" and not all(s[key] for s in a["slices"] + b["slices"]):
            key, name = "frame", "幀間隔（無 GPU 計時）"
        status, text, _ = judge_speed([s[key] for s in a["slices"]], [s[key] for s in b["slices"]], floor=floor)
        checks.append((name, status, text))
    if row["load_judged"]:
        for key, name in (("load_s", "載入"), ("longest_block_s", "最長卡死")):
            checks.append((name, judge_load(a[key], b[key]), f"{a[key]:.1f} → {b[key]:.1f} 秒"))
    approved = (approvals or {}).get(row["view"]) == b["image"]
    for key, name in (("calls", "繪製次數"), ("triangles", "三角形"), ("texture_mb", "貼圖 MB")):
        grown = b[key] > a[key] * (1 + GROWTH_TOLERANCE)
        checks.append((name, REVIEW if grown and not approved else PASS, f"{a[key]:,.0f} → {b[key]:,.0f}"))
    if b.get("blank"):
        checks.append(("畫面", FAIL, "新版畫面空白"))
    elif row["changed"] > CHANGED_PIXELS:
        note = f"{row['changed'] * 100:.2f}% 像素改變"
        checks.append(("畫面", PASS if approved else REVIEW, note + ("，已核可" if approved else "，待人核可")))
    else:
        checks.append(("畫面", PASS, "相同"))
    return checks


def worst(statuses):
    return max(statuses, key=RANK.get, default=FAIL)


def judge(report, approvals=None):
    for row in report["views"]:
        row["checks"] = [list(c) for c in judge_view(row, approvals)]
        row["status"] = worst([c[1] for c in row["checks"]])
    report["status"] = worst([r["status"] for r in report["views"]])
    return report


def compare_images(old, new, out):
    """Share of pixels a person could notice, plus a heat map. Also flags a blank new image."""
    from PIL import Image, ImageChops
    a, b = Image.open(old).convert("RGB"), Image.open(new).convert("RGB")
    if a.size != b.size:
        b = b.resize(a.size)
    bands = ImageChops.difference(a, b).split()
    diff = ImageChops.lighter(ImageChops.lighter(bands[0], bands[1]), bands[2])
    hist = diff.histogram()
    diff.point(lambda v: min(255, v * 4)).save(out)
    low, high = b.convert("L").getextrema()
    return sum(hist[9:]) / (a.width * a.height), high - low < 8


class Server(http.server.ThreadingHTTPServer):
    # A floor asks for dozens of modules at once. The default queue of 5 refuses some.
    request_queue_size = 128
    daemon_threads = True


def serve(root):
    server = Server(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(root)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def export(ref, paths, dest):
    data = subprocess.run(["git", "-C", str(ROOT), "archive", "--format=tar", ref, "--", *paths],
                          capture_output=True, check=True).stdout
    with tarfile.open(fileobj=io.BytesIO(data)) as tar:
        tar.extractall(dest, filter="data")


class Side:
    """One version of the floor in its own browser, so neither warms the other's caches."""

    def __init__(self, pw, root, cfg, view, args):
        self.errors, self.slices, self.cfg, self.view = [], [], cfg, view
        self.server = serve(root)
        self.browser = pw.chromium.launch(channel=args.channel, headless=True,
                                          args=["--use-angle=default", "--ignore-gpu-blocklist"])
        self.page = self.browser.new_page(viewport={"width": args.width, "height": args.height})
        self.page.set_default_timeout(args.timeout * 1000)
        self.page.on("pageerror", lambda e: self.errors.append(str(e)[:300]))
        self.page.on("console", lambda m: self.errors.append(m.text[:300]) if m.type == "error"
                     and "favicon" not in (m.location or {}).get("url", "") else None)
        self.page.add_init_script(path=str(HERE / "ab-probe.js"))
        if view.get("wait_event"):
            self.page.add_init_script(f"window.__ab.listen({json.dumps(view['wait_event'])})")
        self.url = (f"http://127.0.0.1:{self.server.server_address[1]}/{cfg['demo']}"
                    f"?{view.get('query', cfg.get('query', ''))}#{view.get('hash', view['name'])}")

    def start(self):
        self.began = time.monotonic()
        self.page.goto(self.url, wait_until="commit")

    def ready(self):
        # Interval polling: the probe may be holding animation frames.
        cond = f"() => ({self.cfg.get('ready', 'true')}) && window.__ab.frames > 2"
        self.page.wait_for_function(cond, polling=50)
        self.load_s = time.monotonic() - self.began
        if self.view.get("wait_event"):
            self.page.wait_for_function("([n, c]) => window.__ab.heard(n) >= c", polling=100,
                                        arg=[self.view["wait_event"], self.view.get("wait_count", 1)])
        self.page.wait_for_timeout(400)
        self.page.evaluate("() => window.__ab.hold()")
        self.block = self.page.evaluate("() => window.__ab.status()")

    def shot(self, path):
        self.page.evaluate("n => window.__ab.step(n)", 12)
        self.page.screenshot(path=str(path), style=self.cfg.get("shot_css", ""))
        self.image = hashlib.sha256(path.read_bytes()).hexdigest()[:16]

    def slice(self, frames, key):
        if key:
            self.page.evaluate("k => window.__ab.key('keydown', k)", key)
        r = self.page.evaluate("n => window.__ab.slice(n)", frames)
        if key:
            self.page.evaluate("k => window.__ab.key('keyup', k)", key)
        return r

    def result(self):
        s = self.page.evaluate("() => window.__ab.status()")
        return {"load_s": self.load_s, "longest_block_s": self.block["longest_block_s"], "gpu": s["gpu"],
                "texture_mb": s["texture_mb"], "image": self.image, "errors": self.errors, **summary(self.slices)}

    def close(self):
        self.browser.close()
        self.server.shutdown()


LOAD_KEYS = ("load_s", "longest_block_s")


def load_alone(pw, root, cfg, view, args):
    side = Side(pw, root, cfg, view, args)
    try:
        side.start()
        side.ready()
        return {"load_s": side.load_s, "longest_block_s": side.block["longest_block_s"]}
    finally:
        side.close()


def confirm_load(row, again, rounds=2):
    """One slow load proves little: the other browser was still resident. Repeat each
    version alone, new first, and keep the best. Only a repeatable slowdown remains."""
    for _ in range(rounds):
        if all(judge_load(row["old"][k], row["new"][k]) == PASS for k in LOAD_KEYS):
            return
        for tag in ("new", "old"):
            fresh = again(tag)
            for k in LOAD_KEYS:
                row[tag][k] = min(row[tag][k], fresh[k])
        row["load_repeats"] = row.get("load_repeats", 0) + 1


def speed_states(old, new):
    """Verdicts for GPU, CPU and hitches from two lists of slices."""
    return [judge_speed([x["gpu"] or x["frame"] for x in old], [x["gpu"] or x["frame"] for x in new])[0],
            judge_speed([x["cpu"] for x in old], [x["cpu"] for x in new], floor=CPU_FLOOR_MS)[0],
            judge_speed([x["worst"] for x in old], [x["worst"] for x in new], floor=HITCH_FLOOR_MS)[0]]


def balance(first, second):
    """Merge two rounds of one version. The browser launched second runs measurably slower
    (up to 15% with identical code), so round two swaps the launch order. The geometric
    mean of matching slices cancels that bias; a real slowdown survives in both rounds."""
    merged = []
    for a, b in zip(first, second):
        s = {"calls": max(a["calls"], b["calls"]), "triangles": max(a["triangles"], b["triangles"])}
        for k in ("gpu", "cpu", "frame", "worst"):
            s[k] = math.sqrt(a[k] * b[k]) if a[k] and b[k] else None
        merged.append(s)
    return merged


def summary(slices):
    mid = lambda k: statistics.median([x[k] for x in slices if x[k] is not None] or [0])
    return {"slices": slices, "calls": max(x["calls"] for x in slices),
            "triangles": max(x["triangles"] for x in slices),
            "gpu_ms": mid("gpu"), "cpu_ms": mid("cpu"), "frame_ms": mid("frame")}


def measure(old, new, frames, move, seconds, pairs=None):
    """Alternate the two versions over the same frames. With pairs, run exactly that many."""
    deadline = time.monotonic() + seconds
    pair = 0
    while pair < (pairs or 16):
        key = move if pair % 2 == 0 else OPPOSITE.get(move, move)
        for s in ((old, new) if pair % 4 in (0, 3) else (new, old)):
            s.slices.append(s.slice(frames, key))
        pair += 1
        if not pairs and pair >= 6 and pair % 2 == 0:
            if UNSURE not in speed_states(old.slices, new.slices) or time.monotonic() > deadline:
                break
    return pair


OPPOSITE = {"d": "a", "a": "d", "w": "s", "s": "w"}


def run_view(pw, roots, cfg, view, args, out):
    name = view["name"]
    row = {"view": name, "title": view.get("title", name), "load_judged": not args.quick, "old": {}, "new": {}}
    sides = []
    try:
        for root in roots:
            sides.append(Side(pw, root, cfg, view, args))
        old, new = sides
        if args.quick:
            for s in sides:
                s.start()
            for s in sides:
                s.ready()
        else:
            for s in sides:
                s.start()
                s.ready()
        for s, tag in ((old, "old"), (new, "new")):
            s.shot(out / f"{name}-{tag}.png")
        row["changed"], blank = compare_images(out / f"{name}-old.png", out / f"{name}-new.png",
                                               out / f"{name}-diff.png")
        # Same frame count on both sides, sized from the old version's cost.
        move = view.get("move")
        probe = old.slice(6, None)
        new.slice(6, None)
        cost = max(probe["frame"] or 16, probe["gpu"] or 0, 1)
        frames = 4 if cost > 250 else max(10, min(40, round(700 / cost)))
        pairs = measure(old, new, frames, move, args.seconds)
        row["old"], row["new"] = old.result(), {**new.result(), "blank": blank}
        row["frames"] = frames * pairs
        while sides:
            sides.pop().close()
        if set(speed_states(row["old"]["slices"], row["new"]["slices"])) != {PASS}:
            for root in reversed(roots):
                sides.insert(0, Side(pw, root, cfg, view, args))
                sides[0].start()
                sides[0].ready()
            for s in sides:
                s.slice(max(20, frames), None)
            measure(*sides, frames, move, args.seconds, pairs)
            for tag, s in zip(("old", "new"), sides):
                row[tag].update(summary(balance(row[tag]["slices"], s.slices)))
                row[tag]["errors"] = row[tag]["errors"] + s.errors
            row["order_swapped"] = True
        if row["load_judged"]:
            while sides:
                sides.pop().close()
            confirm_load(row, lambda tag: load_alone(pw, roots[tag == "new"], cfg, view, args))
    except Exception as exc:  # Any failure to measure must fail the gate, never pass it.
        row["problem"] = f"{type(exc).__name__}: {str(exc).splitlines()[0]}"
        for key, i in (("old", 0), ("new", 1)):
            row[key] = {"errors": sides[i].errors if len(sides) > i else []}
    finally:
        for s in sides:
            s.close()
    return row


LABEL = {PASS: "通過", REVIEW: "待核可", UNSURE: "測不準", FAIL: "擋下"}


def write_reports(report, out):
    (out / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    page = (HERE / "ab-compare.html").read_text(encoding="utf-8")
    data = json.dumps(report, ensure_ascii=False).replace("<", "\\u003c")
    (out / "compare.html").write_text(page.replace("/*REPORT*/null", data), encoding="utf-8")


def show(report):
    for row in report["views"]:
        print(f"\n[{LABEL[row['status']]}] {row['view']} {row['title']}")
        for name, status, detail in row["checks"]:
            print(f"  {LABEL[status]}  {name}  {detail}")
    print(f"\n結果：{LABEL[report['status']]}")


def main(argv=None):
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8", errors="replace")
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="command", required=True)
    r = sub.add_parser("run", help="measure the old and new version")
    r.add_argument("config", type=Path, nargs="?", default=HERE / "quality-gate.json")
    r.add_argument("--base", default="origin/main", help="git ref of the old version (default: origin/main)")
    r.add_argument("--new-root", type=Path, default=ROOT,
                   help="folder holding the new version (default: this checkout)")
    r.add_argument("--view", action="append", help="only these views")
    r.add_argument("--quick", action="store_true", help="load both at once; load time is not judged")
    r.add_argument("--out", type=Path, default=HERE / "out")
    r.add_argument("--channel", default="msedge")
    r.add_argument("--width", type=int, default=1280)
    r.add_argument("--height", type=int, default=720)
    r.add_argument("--seconds", type=float, default=45, help="speed sampling limit per view")
    r.add_argument("--timeout", type=float, default=240, help="load limit per view")
    j = sub.add_parser("judge", help="re-check a finished run with your approvals")
    j.add_argument("out", type=Path, nargs="?", default=HERE / "out")
    j.add_argument("--approvals", type=Path, required=True)
    args = p.parse_args(argv)
    if args.command == "judge":
        report = json.loads((args.out / "report.json").read_text(encoding="utf-8"))
        judge(report, json.loads(args.approvals.read_text(encoding="utf-8")))
    else:
        cfg = json.loads(args.config.read_text(encoding="utf-8"))
        views = [v for v in cfg["views"] if not args.view or v["name"] in args.view]
        missing = set(args.view or []) - {v["name"] for v in views}
        if missing or not views:
            print(f"沒有這個機位：{', '.join(sorted(missing))}", file=sys.stderr)
            return 2
        from playwright.sync_api import sync_playwright
        args.out.mkdir(parents=True, exist_ok=True)
        temp = Path(tempfile.mkdtemp(prefix="ab-"))
        try:
            export(args.base, cfg["paths"], temp)
            commit = subprocess.run(["git", "-C", str(ROOT), "rev-parse", "--short", args.base],
                                    capture_output=True, text=True, check=True).stdout.strip()
            report = {"demo": cfg["demo"], "base": f"{args.base} ({commit})", "goals": cfg.get("goals", {}),
                      "size": f"{args.width}×{args.height}", "views": []}
            with sync_playwright() as pw:
                for view in views:
                    print(f"測量 {view['name']} …", flush=True)
                    report["views"].append(run_view(pw, (temp, args.new_root), cfg, view, args, args.out))
                    judge(report)
                    write_reports(report, args.out)
        finally:
            shutil.rmtree(temp, ignore_errors=True)
    write_reports(judge(report) if args.command == "run" else report, args.out)
    show(report)
    print(f"對比頁：{args.out / 'compare.html'}")
    return EXIT[report["status"]]


if __name__ == "__main__":
    sys.exit(main())
