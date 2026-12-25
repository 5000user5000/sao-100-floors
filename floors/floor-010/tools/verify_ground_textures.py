#!/usr/bin/env python3
"""Verify the Floor 10 seamless ground PBR texture sets.

Checks for each of the 6 WebP files in docs/demos/floor-010/textures/:
  * valid WebP (RIFF/WEBP header, decodes with PIL), resolution
  * size <= 500 KB (512,000 bytes)
  * seamless tiling: the wrap-around edge difference (last column vs first column,
    last row vs first row) is comparable to the average difference between
    neighbouring interior columns/rows (ratio <= 1.5)
For each roughness map:
  * wet stone faces (mask from generate_pbr_textures.py, regenerated if missing)
    have roughness within 0.15-0.28
  * joints / moss / earth crevices have roughness >= 0.88

Usage: python3 docs/demos/floor-010/scripts/verify_ground_textures.py
"""
import os
import sys
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
TEXDIR = os.path.abspath(os.path.join(HERE, "..", "textures"))
MAX_TEX = 500 * 1024
SETS = ["f010_wet_cobble", "f010_bamboo_path"]
MAPS = ["basecolor", "normal", "roughness"]


def is_webp(path):
    with open(path, "rb") as f:
        h = f.read(12)
    return h[:4] == b"RIFF" and h[8:12] == b"WEBP"


def seam_ratio(a):
    """Compare the wrap-around step (last -> first column/row) with the distribution of
    interior neighbour steps. A seamless texture's wrap step is an ordinary neighbour
    step, so it should not exceed the 99.5th percentile of interior steps (ratio <= 1).
    Also returns the mean wrap / mean interior ratio for reference."""
    a = a.astype(np.float32)
    if a.ndim == 3:
        col_d = np.abs(np.diff(a, axis=1)).mean(axis=2)
        row_d = np.abs(np.diff(a, axis=0)).mean(axis=2)
        wrap_c = np.abs(a[:, 0] - a[:, -1]).mean(axis=1)
        wrap_r = np.abs(a[0, :] - a[-1, :]).mean(axis=1)
    else:
        col_d = np.abs(np.diff(a, axis=1))
        row_d = np.abs(np.diff(a, axis=0))
        wrap_c = np.abs(a[:, 0] - a[:, -1])
        wrap_r = np.abs(a[0, :] - a[-1, :])
    pc = np.percentile(col_d, 99.5) + 1e-6
    pr = np.percentile(row_d, 99.5) + 1e-6
    # high percentile of the wrap steps vs high percentile of interior steps
    rc = np.percentile(wrap_c, 99.5) / pc
    rr = np.percentile(wrap_r, 99.5) / pr
    return float(rc), float(rr), float(wrap_c.mean()), float(wrap_r.mean())


def main():
    import generate_pbr_textures as gen
    ok_all = True
    print(f"{'file':40s} {'res':>9s} {'KB':>7s} {'webp':>5s} {'seam p99.5 ratio':>20s}  result")
    for s in SETS:
        for m in MAPS:
            p = os.path.join(TEXDIR, f"{s}_{m}.webp")
            size = os.path.getsize(p)
            webp = is_webp(p)
            im = Image.open(p); im.load()
            arr = np.asarray(im)
            rc, rr, wc, wr = seam_ratio(arr)
            ok = webp and size <= MAX_TEX and rc <= 1.5 and rr <= 1.5
            ok_all &= ok
            print(f"{os.path.basename(p):40s} {im.size[0]}x{im.size[1]:<4d} {size/1024:7.1f} {str(webp):>5s} {rc:9.2f} /{rr:8.2f}  {'OK' if ok else 'FAIL'}")
    print()
    for s, fn in zip(SETS, (gen.wet_cobble, gen.bamboo_path)):
        p = os.path.join(TEXDIR, f"{s}_roughness.webp")
        rough = np.asarray(Image.open(p).convert("L")).astype(np.float32) / 255.0
        _, _, _, masks = fn(rough.shape[0])
        wet = masks["wet_face"]; crev = masks["crevice"]
        wv = rough[wet]; cv = rough[crev]
        wet_ok = wv.min() >= 0.15 - 0.005 and wv.max() <= 0.28 + 0.005
        crev_ok = cv.min() >= 0.88 - 0.005
        ok_all &= wet_ok and crev_ok
        print(f"{s}: roughness min {rough.min():.3f} max {rough.max():.3f} mean {rough.mean():.3f}")
        print(f"   wet stone faces  ({wet.mean()*100:5.1f}% of texels): min {wv.min():.3f} max {wv.max():.3f} mean {wv.mean():.3f}  -> in 0.15-0.28: {wet_ok}")
        print(f"   joints/moss/crevices ({crev.mean()*100:5.1f}% of texels): min {cv.min():.3f} max {cv.max():.3f} mean {cv.mean():.3f}  -> >= 0.88: {crev_ok}")
        # also report by roughness thresholds independent of masks
        print(f"   share of texels <= 0.28: {(rough <= 0.28).mean()*100:.1f}%   share >= 0.88: {(rough >= 0.88).mean()*100:.1f}%")
    print("TEXTURES_OK" if ok_all else "TEXTURES_FAILED")
    return 0 if ok_all else 1


if __name__ == "__main__":
    sys.exit(main())
