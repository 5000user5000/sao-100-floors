#!/usr/bin/env python3
"""Regression screenshots of the shared sky (docs/shared/sky/regress/).

Renders every scene of docs/shared/sky/regress/scenes.json in sky-lab with headless Chrome
(SwiftShader: CPU rendering, so every machine gets the same pixels) and compares each with
docs/shared/sky/regress/baseline/<id>.png.

    python scripts/sky_regress.py                 # compare; exit 1 if any scene differs
    python scripts/sky_regress.py --update        # write new baselines (after an intended change)
    python scripts/sky_regress.py --only day-f022-rim,inside-f060

Needs Chrome or Edge (or --browser PATH / env SKY_REGRESS_BROWSER) and network access for
three.js from the CDN, like sky-lab itself. Standard library only. The report (current
pictures, differences, report.html) goes to a temporary folder printed at the end, or --out.
"""
from __future__ import annotations

import argparse
import base64
import functools
import http.server
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
REGRESS = DOCS / "shared" / "sky" / "regress"
BASELINE = REGRESS / "baseline"
MAX_BODY = 64 * 1024 * 1024

BROWSERS = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge",
]


def find_browser(explicit: str | None) -> str:
    for cand in [explicit, os.environ.get("SKY_REGRESS_BROWSER"), *BROWSERS]:
        if not cand:
            continue
        if os.path.isfile(cand):
            return cand
        found = shutil.which(cand)
        if found:
            return found
    sys.exit("No Chrome or Edge found: pass --browser PATH or set SKY_REGRESS_BROWSER.")


class Handler(http.server.SimpleHTTPRequestHandler):
    report: dict | None = None
    done = threading.Event()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *args):
        pass

    def do_POST(self):
        if self.path != "/__regress/report":
            self.send_error(404)
            return
        n = int(self.headers.get("Content-Length") or 0)
        if n <= 0 or n > MAX_BODY:
            self.send_error(413)
            return
        Handler.report = json.loads(self.rfile.read(n).decode("utf-8"))
        self.send_response(204)
        self.end_headers()
        Handler.done.set()


def data_url_bytes(url: str) -> bytes:
    head, _, data = url.partition(",")
    if not head.startswith("data:image/png;base64"):
        raise ValueError("expected a PNG data URL")
    return base64.b64decode(data)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--update", action="store_true", help="write the rendered pictures as the new baselines")
    ap.add_argument("--only", default="", help="comma-separated scene ids")
    ap.add_argument("--browser", help="path to Chrome / Edge")
    ap.add_argument("--gpu", action="store_true", help="render on the GPU instead of SwiftShader (pixels then differ from the baselines)")
    ap.add_argument("--out", help="folder for the report (default: a new temporary folder)")
    ap.add_argument("--timeout", type=float, default=900, help="seconds to wait for the whole run")
    ap.add_argument("--show", action="store_true", help="open a visible browser window instead of headless")
    args = ap.parse_args()

    browser = find_browser(args.browser)
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=str(DOCS)))
    port = server.server_address[1]
    threading.Thread(target=server.serve_forever, daemon=True).start()

    query = f"mode={'update' if args.update else 'compare'}&report=/__regress/report"
    if args.only:
        query += f"&only={args.only}"
    url = f"http://127.0.0.1:{port}/shared/sky/regress/index.html?{query}"
    profile = tempfile.mkdtemp(prefix="sky-regress-profile-")
    cmd = [browser, f"--user-data-dir={profile}", "--no-first-run", "--no-default-browser-check",
           "--force-device-scale-factor=1", "--window-size=1200,900", "--disable-background-timer-throttling",
           "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows"]
    if not args.show:
        cmd.append("--headless=new")
    if not args.gpu:
        cmd += ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
    cmd.append(url)
    print(f"browser: {browser}\nrender: {'GPU' if args.gpu else 'SwiftShader (CPU)'}\nurl: {url}", flush=True)
    t0 = time.time()
    proc = subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        if not Handler.done.wait(args.timeout):
            print(f"timed out after {args.timeout:.0f} s", file=sys.stderr)
            return 2
    finally:
        proc.terminate()
        try:
            proc.wait(10)
        except subprocess.TimeoutExpired:
            proc.kill()
        server.shutdown()
        shutil.rmtree(profile, ignore_errors=True)

    rep = Handler.report or {}
    results = rep.get("results", [])
    out = Path(args.out) if args.out else Path(tempfile.mkdtemp(prefix="sky-regress-"))
    out.mkdir(parents=True, exist_ok=True)
    failed = 0
    rows = []
    for r in results:
        sid = r["id"]
        if r.get("current"):
            (out / f"{sid}.png").write_bytes(data_url_bytes(r["current"]))
        if r.get("diff"):
            (out / f"{sid}.diff.png").write_bytes(data_url_bytes(r["diff"]))
        if args.update and r.get("current"):
            BASELINE.mkdir(parents=True, exist_ok=True)
            (BASELINE / f"{sid}.png").write_bytes(data_url_bytes(r["current"]))
        status = r.get("status")
        if status in ("fail", "error") or (status == "new" and not args.update):
            failed += 1
        detail = r.get("error") or (f"meanAbs {r['meanAbs']:.3f}  over {r['overPct']:.3f}%" if r.get("meanAbs") is not None else "")
        rows.append((sid, "updated" if args.update and r.get("current") else status, detail))
        r.pop("current", None)
        r.pop("diff", None)
    (out / "report.json").write_text(json.dumps(rep, ensure_ascii=False, indent=2), encoding="utf-8")
    html = ["<!DOCTYPE html><meta charset='utf-8'><title>sky regress</title><style>body{background:#0b1018;color:#e8f1ff;font:13px system-ui}"
            "img{width:320px}td{padding:4px;vertical-align:top}</style><table>"]
    for sid, status, detail in rows:
        base = (BASELINE / f"{sid}.png").as_uri()
        html.append(f"<tr><td>{sid}<br>{status}<br>{detail}</td><td><img src='{base}'></td><td><img src='{sid}.png'></td>"
                    f"<td>{f'<img src={sid}.diff.png>' if (out / f'{sid}.diff.png').exists() else ''}</td></tr>")
    (out / "report.html").write_text("".join(html) + "</table>", encoding="utf-8")

    width = max([len(s) for s, _, _ in rows] + [5])
    for sid, status, detail in rows:
        print(f"  {sid:<{width}}  {status:<8} {detail}")
    print(f"{len(rows)} scenes in {time.time() - t0:.0f} s - report: {out / 'report.html'}")
    if not rows:
        print("no results (did the page load? try --show)", file=sys.stderr)
        return 2
    if args.update:
        print(f"baselines written to {BASELINE.relative_to(ROOT)}")
        return 0 if not any(s == "error" for _, s, _ in rows) else 1
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
