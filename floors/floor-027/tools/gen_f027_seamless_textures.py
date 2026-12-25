#!/usr/bin/env python3
"""Floor 027 round 3 - seamless tileable PBR texture sets (WebP), deterministic.

Writes to docs/demos/floor-027/textures/:
  f027_snow_cobble_{basecolor,normal,roughness}.webp   隆巴爾濕雪石磚
  f027_frost_rock_{basecolor,normal,roughness}.webp    霜雪山岩
plus masks used for verification (not written to disk).

Every field is periodic: lattice noise wraps on the tile, Voronoi / cobble cells
use wrapped neighbour lookups, so left/right and top/bottom edges match exactly.

Roughness spec for f027_snow_cobble_roughness:
  wet cobblestone faces   roughness 0.15-0.28  (pixel 38-71)
  snow-packed mortar      roughness >= 0.88    (pixel >= 224)

Usage:
  python3 gen_f027_seamless_textures.py [--out ../textures] [--size 1024] [--quality 90]
  python3 gen_f027_seamless_textures.py --verify          # only verify existing files
"""
import argparse
import os

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_OUT = os.path.normpath(os.path.join(HERE, "..", "textures"))
MAX_TEX = 500 * 1024


# ------------------------------------------------------------ periodic noise
def _hash2(ix, iy, seed):
    ix = ix.astype(np.int64).astype(object)
    iy = iy.astype(np.int64).astype(object)
    h = (ix * 374761393 + iy * 668265263 + seed * 1442695040888963407) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    h = h ^ (h >> 16)
    return h.astype(np.float64) / 0xFFFFFFFF


def pnoise(u, v, px, py, seed):
    """Periodic value noise, px/py lattice periods along u/v."""
    x = u * px
    y = v * py
    ix = np.floor(x).astype(np.int64)
    iy = np.floor(y).astype(np.int64)
    fx = x - ix
    fy = y - iy
    fx = fx * fx * (3 - 2 * fx)
    fy = fy * fy * (3 - 2 * fy)
    x0 = ix % px
    y0 = iy % py
    x1 = (ix + 1) % px
    y1 = (iy + 1) % py
    a = _hash2(x0, y0, seed)
    b = _hash2(x1, y0, seed)
    c = _hash2(x0, y1, seed)
    d = _hash2(x1, y1, seed)
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def fbm(u, v, px, py=None, seed=1, octaves=5, gain=0.5):
    py = px if py is None else py
    amp, tot, norm = 1.0, 0.0, 0.0
    for o in range(octaves):
        tot = tot + amp * pnoise(u, v, px, py, seed + o * 17)
        norm += amp
        amp *= gain
        px *= 2
        py *= 2
    return tot / norm


def grid(size):
    t = (np.arange(size) + 0.5) / size
    return np.meshgrid(t, t)  # u (x), v (y)


def periodic_cells(u, v, nx, ny, seed, jitter=0.8, aspect_metric=True):
    """Periodic Voronoi. Returns (F1, F2, cell_rand, cell_rand2) in cell units."""
    x = u * nx
    y = v * ny
    ix = np.floor(x).astype(np.int64)
    iy = np.floor(y).astype(np.int64)
    f1 = np.full(u.shape, 1e9)
    f2 = np.full(u.shape, 1e9)
    r1 = np.zeros(u.shape)
    r2 = np.zeros(u.shape)
    sx = nx / ny if aspect_metric else 1.0  # keep distances isotropic in uv
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            cx = ix + dx
            cy = iy + dy
            wx = cx % nx
            wy = cy % ny
            jx = _hash2(wx, wy, seed)
            jy = _hash2(wx, wy, seed + 101)
            px = cx + 0.5 + (jx - 0.5) * jitter
            py = cy + 0.5 + (jy - 0.5) * jitter
            d = np.sqrt(((x - px) / sx) ** 2 + (y - py) ** 2)
            closer = d < f1
            f2 = np.where(closer, f1, np.where(d < f2, d, f2))
            r2 = np.where(closer, r1, np.where(d < f2, _hash2(wx, wy, seed + 7), r2))
            r1 = np.where(closer, _hash2(wx, wy, seed + 7), r1)
            f1 = np.where(closer, d, f1)
    return f1, f2, r1, r2


def normal_from_height(h, strength):
    """Periodic central differences -> tangent-space normal (glTF, +Y up)."""
    dx = (np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)) * 0.5
    dy = (np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)) * 0.5
    nx = -dx * strength
    ny = dy * strength  # image row grows downward = -V, so flip for +Y
    nz = np.ones_like(h)
    l = np.sqrt(nx * nx + ny * ny + nz * nz)
    out = np.stack([nx / l, ny / l, nz / l], -1) * 0.5 + 0.5
    return np.clip(out * 255 + 0.5, 0, 255).astype(np.uint8)


def to_u8(a):
    return np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8)


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------ snow cobble
def snow_cobble(size):
    u, v = grid(size)
    # rounded cobbles on a staggered running-bond lattice (periodic)
    cols, rows = 7, 9
    fy = v * rows
    r = np.floor(fy)
    ly = fy - r
    off = np.where(r.astype(np.int64) % 2 == 1, 0.5, 0.0)
    fx = u * cols + off
    c = np.floor(fx)
    lx = fx - c
    cid_x = (c.astype(np.int64)) % cols
    cid_y = r.astype(np.int64) % rows
    crand = _hash2(cid_x, cid_y, 11)
    crand2 = _hash2(cid_x, cid_y, 12)
    # jitter stone centre and size per cell
    jx = (_hash2(cid_x, cid_y, 13) - 0.5) * 0.12
    jy = (_hash2(cid_x, cid_y, 14) - 0.5) * 0.12
    dx = (lx - 0.5 - jx) * 1.0
    dy = (ly - 0.5 - jy) * (cols / rows) * 1.25
    ang = np.arctan2(dy, dx)
    wob = 1 + 0.08 * np.sin(ang * 3 + crand * 6.28) + 0.05 * np.sin(ang * 5 + crand2 * 6.28)
    rad = np.sqrt(dx * dx + dy * dy) / wob
    stone_r = 0.40 + crand * 0.04
    mortar_w = 0.07
    face = 1 - smoothstep(stone_r - 0.05, stone_r + mortar_w, rad)
    # dome profile of each cobble
    dome = np.clip(1 - (rad / (stone_r + mortar_w)) ** 2, 0, 1) ** 0.6
    n_fine = fbm(u, v, 48, seed=21, octaves=3)
    n_mid = fbm(u, v, 12, seed=22, octaves=4)
    n_big = fbm(u, v, 3, seed=23, octaves=3)
    h = 0.25 + dome * 0.55 * face + dome * 0.15 + (n_fine - 0.5) * 0.05 + (n_mid - 0.5) * 0.06
    # snow packed in mortar, slightly raised lumpy
    snow_h = 0.30 + (n_mid - 0.5) * 0.08 + (n_fine - 0.5) * 0.05
    h = h * face + snow_h * (1 - face) + 0.0
    # melt-water film: subtle
    # basecolor
    stone_col = np.stack([
        70 + crand * 30 + (n_mid - 0.5) * 22,
        80 + crand * 28 + (n_mid - 0.5) * 22,
        84 + crand2 * 26 + (n_mid - 0.5) * 20], -1)
    wet = 0.78 + 0.12 * n_big  # wet darkening
    stone_col = stone_col * wet[..., None]
    snow_col = np.stack([214 + (n_fine - 0.5) * 20, 224 + (n_fine - 0.5) * 18, 234 + (n_fine - 0.5) * 14], -1)
    snow_col = snow_col * (0.94 + 0.06 * n_big)[..., None]
    bc = stone_col * face[..., None] + snow_col * (1 - face)[..., None]
    # roughness (0..1)
    rough_face = 0.17 + 0.09 * n_fine + 0.02 * (crand - 0.5)   # ~0.16..0.27
    rough_face = np.clip(rough_face, 0.155, 0.275)
    rough_snow = 0.90 + 0.07 * n_mid                           # >= 0.90
    rough_snow = np.clip(rough_snow, 0.885, 0.985)
    # transition band belongs to whichever dominates; use face>0.5 as stone
    stone_mask = face > 0.5
    rough = np.where(stone_mask, rough_face, rough_snow)
    nrm = normal_from_height(h, strength=size / 90)
    return {"basecolor": to_u8(bc / 255), "normal": nrm, "roughness": to_u8(rough)}, stone_mask


# ------------------------------------------------------------ frost rock
def frost_rock(size):
    u, v = grid(size)
    # stratified layers: bands along v warped by periodic noise
    warp = (fbm(u, v, 3, seed=41, octaves=4) - 0.5) * 0.12
    strata = v * 9 + warp * 9
    band = strata - np.floor(strata)
    layer_id = np.floor(strata).astype(np.int64) % 9
    lrand = _hash2(layer_id, np.zeros_like(layer_id), 42)
    seam = smoothstep(0.0, 0.08, band) * smoothstep(1.0, 0.92, band)
    # fractured blocks
    f1, f2, cr, cr2 = periodic_cells(u, v, 6, 6, seed=45, jitter=0.9)
    crack = 1 - smoothstep(0.02, 0.09, f2 - f1)
    n_fine = fbm(u, v, 64, seed=46, octaves=3)
    n_mid = fbm(u, v, 14, seed=47, octaves=4)
    n_big = fbm(u, v, 4, seed=48, octaves=4)
    ridge = 1 - np.abs(fbm(u, v, 6, seed=49, octaves=4) * 2 - 1)
    h = (0.35 + 0.25 * seam + (lrand - 0.5) * 0.12 + (n_mid - 0.5) * 0.18 + (n_big - 0.5) * 0.2
         + (ridge - 0.5) * 0.08 + (cr - 0.5) * 0.08 - crack * 0.25 + (n_fine - 0.5) * 0.05)
    # frost / rime: collects in crevices and low areas, plus patches
    frost_n = fbm(u, v, 5, seed=51, octaves=4)
    low = 1 - smoothstep(0.25, 0.6, h)
    frost = np.clip(smoothstep(0.52, 0.66, frost_n) * 0.8 + crack * 0.6 + low * 0.35, 0, 1)
    frost = smoothstep(0.35, 0.7, frost)
    h = h + frost * 0.05
    base = np.stack([52 + lrand * 22, 56 + lrand * 22, 62 + lrand * 22], -1)
    base = base * (0.8 + 0.4 * n_mid + (cr - 0.5) * 0.2)[..., None]
    base = base * (1 - crack * 0.45)[..., None]
    base = base * (0.75 + 0.25 * seam)[..., None]
    frost_col = np.stack([196 + n_fine * 30, 212 + n_fine * 26, 226 + n_fine * 22], -1)
    bc = base * (1 - frost)[..., None] + frost_col * frost[..., None]
    # roughness: wet/icy rock glossy-ish, frost rime mid, dry snow matte
    rock_r = 0.55 + (n_mid - 0.5) * 0.25 + crack * 0.1
    frost_r = 0.30 + (n_fine - 0.5) * 0.12
    rough = rock_r * (1 - frost) + frost_r * frost
    # dry snow dust on exposed high faces
    dry = smoothstep(0.62, 0.8, fbm(u, v, 7, seed=55, octaves=3)) * (1 - frost) * smoothstep(0.55, 0.75, h)
    rough = rough * (1 - dry) + 0.92 * dry
    bc = bc * (1 - dry[..., None] * 0.6) + np.array([225, 232, 240]) * (dry[..., None] * 0.6)
    rough = np.clip(rough, 0.05, 0.98)
    nrm = normal_from_height(h, strength=size / 70)
    return {"basecolor": to_u8(bc / 255), "normal": nrm, "roughness": to_u8(rough)}, frost


def save_webp(arr, path, quality):
    if arr.ndim == 2:
        arr = np.stack([arr] * 3, -1)
    im = Image.fromarray(arr, "RGB")
    q = quality
    while True:
        im.save(path, "WEBP", quality=q, method=6)
        if os.path.getsize(path) <= MAX_TEX or q <= 60:
            break
        q -= 4
    return os.path.getsize(path), q


def generate(out, size, quality):
    os.makedirs(out, exist_ok=True)
    report = []
    for name, fn in (("f027_snow_cobble", snow_cobble), ("f027_frost_rock", frost_rock)):
        maps, _ = fn(size)
        for k, arr in maps.items():
            p = os.path.join(out, f"{name}_{k}.webp")
            b, q = save_webp(arr, p, quality)
            report.append((os.path.basename(p), size, b, q))
    for r in report:
        print(f"{r[0]:36s} {r[1]}x{r[1]} {r[2]:7d} B  q={r[3]}")
    return report


def seam_score(arr):
    """Edge continuity: compare wrap-around difference with average neighbour difference."""
    a = arr.astype(np.float32)
    lr_edge = np.abs(a[:, 0] - a[:, -1]).mean()
    lr_inner = np.abs(a[:, 1:] - a[:, :-1]).mean()
    tb_edge = np.abs(a[0, :] - a[-1, :]).mean()
    tb_inner = np.abs(a[1:, :] - a[:-1, :]).mean()
    return lr_edge, lr_inner, tb_edge, tb_inner


def verify(out):
    ok = True
    size = None
    print("file                                  dims       bytes    seam L/R edge/inner  T/B edge/inner")
    for name in ("f027_snow_cobble", "f027_frost_rock"):
        for k in ("basecolor", "normal", "roughness"):
            p = os.path.join(out, f"{name}_{k}.webp")
            im = Image.open(p).convert("RGB")
            arr = np.asarray(im)
            b = os.path.getsize(p)
            s = seam_score(arr)
            seamless = s[0] <= s[1] * 1.6 + 1.0 and s[2] <= s[3] * 1.6 + 1.0
            ok &= seamless and b <= MAX_TEX
            print(f"{os.path.basename(p):36s} {im.size[0]}x{im.size[1]} {b:8d}   {s[0]:6.2f}/{s[1]:6.2f}        {s[2]:6.2f}/{s[3]:6.2f}   {'seamless' if seamless else 'SEAM?'}")
    # roughness spec for snow cobble, using regenerated classification masks at the file resolution
    p = os.path.join(out, "f027_snow_cobble_roughness.webp")
    im = Image.open(p).convert("RGB")
    size = im.size[0]
    rough = np.asarray(im).astype(np.float32)[..., 1] / 255
    _, stone_mask = snow_cobble(size)
    # erode masks by 2px to avoid lossy edge bleed between classes
    def erode(m, r=3):
        e = m.copy()
        for dy in range(-r, r + 1):
            for dx in range(-r, r + 1):
                e &= np.roll(np.roll(m, dy, 0), dx, 1)
        return e
    stone = erode(stone_mask)
    mortar = erode(~stone_mask)
    sf = rough[stone]
    mf = rough[mortar]
    sf_ok = (sf >= 0.15 - 0.004) & (sf <= 0.28 + 0.004)
    mf_ok = mf >= 0.88 - 0.004
    print(f"snow_cobble stone faces : {stone.sum()} px  roughness min {sf.min():.3f} max {sf.max():.3f} mean {sf.mean():.3f}  in 0.15-0.28: {sf_ok.mean()*100:.2f}%")
    print(f"snow_cobble snow mortar : {mortar.sum()} px  roughness min {mf.min():.3f} max {mf.max():.3f} mean {mf.mean():.3f}  >= 0.88: {mf_ok.mean()*100:.2f}%")
    ok &= sf_ok.mean() > 0.995 and mf_ok.mean() > 0.995
    fr = np.asarray(Image.open(os.path.join(out, "f027_frost_rock_roughness.webp")).convert("RGB")).astype(np.float32)[..., 1] / 255
    print(f"frost_rock roughness    : min {fr.min():.3f} p10 {np.percentile(fr,10):.3f} median {np.median(fr):.3f} p90 {np.percentile(fr,90):.3f} max {fr.max():.3f}")
    print("TEXTURE VERIFY:", "PASS" if ok else "FAIL")
    return ok


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=DEFAULT_OUT)
    ap.add_argument("--size", type=int, default=1024)
    ap.add_argument("--quality", type=int, default=90)
    ap.add_argument("--verify", action="store_true")
    a = ap.parse_args()
    if not a.verify:
        generate(a.out, a.size, a.quality)
    raise SystemExit(0 if verify(a.out) else 1)


if __name__ == "__main__":
    main()
