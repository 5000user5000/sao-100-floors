"""Alpha-cutout PBR pine textures for the Floor 27 conifer rebuild (512x512 PNG).

Outputs into a texture dir (embedded into the GLBs later):
  pine_bough_rgba_{base,orm,normal}.png  needle fans radiating from woody twigs,
                                        serrated silhouette, transparent background
  pine_snow_rgba_{base,orm,normal}.png  snow-clump pillows on the upper bough tips,
                                        transparent elsewhere (hidden when snow is off)
  pine_bark_{base,orm,normal}.png       furrowed dark reddish-brown conifer bark (tileable)

Bough atlas layout (image space, y down): the main twig runs from the bottom
centre (u=0.5, v=1) to the top (u=0.5, v=0); side twigs branch off left/right.
Card UVs map v=0 at the branch tip and v=1 at the branch base.

Usage: python3 f027_pine_textures.py <outdir> [size]
"""
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SS = 3


def _noise(n, seed, scale=8):
    rng = np.random.default_rng(seed)
    small = rng.random((scale + 1, scale + 1)).astype(np.float32)
    small[-1, :] = small[0, :]
    small[:, -1] = small[:, 0]
    img = Image.fromarray((small * 255).astype(np.uint8)).resize((n + n // scale, n + n // scale), Image.BICUBIC)
    return np.asarray(img).astype(np.float32)[:n, :n] / 255.0


def _fbm(n, seed):
    return 0.5 * _noise(n, seed, 4) + 0.3 * _noise(n, seed + 1, 12) + 0.2 * _noise(n, seed + 2, 36)


def normal_from_height(h, strength=2.0):
    dx = (np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)) * strength
    dy = (np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)) * strength
    nz = np.ones_like(h)
    ln = np.sqrt(dx * dx + dy * dy + nz * nz)
    # image y goes down; OpenGL normal map +Y up
    n = np.stack([-dx / ln, dy / ln, nz / ln], -1)
    return ((n * 0.5 + 0.5) * 255).astype(np.uint8)


def _save_set(outdir, name, rgb, alpha, height, rough, ao, nstrength):
    os.makedirs(outdir, exist_ok=True)
    n = rgb.shape[0]
    if alpha is None:
        base = Image.fromarray(np.clip(rgb * 255, 0, 255).astype(np.uint8), "RGB")
    else:
        rgba = np.dstack([np.clip(rgb * 255, 0, 255), np.clip(alpha * 255, 0, 255)]).astype(np.uint8)
        base = Image.fromarray(rgba, "RGBA")
    base.save(os.path.join(outdir, name + "_base.png"))
    orm = np.dstack([ao, rough, np.zeros_like(ao)])
    Image.fromarray(np.clip(orm * 255, 0, 255).astype(np.uint8), "RGB").save(os.path.join(outdir, name + "_orm.png"))
    Image.fromarray(normal_from_height(height, nstrength), "RGB").save(os.path.join(outdir, name + "_normal.png"))
    return n


def _downsample_rgba(img, n):
    """Premultiplied downsample so transparent texels do not bleed dark halos."""
    a = np.asarray(img).astype(np.float32) / 255.0
    al = a[..., 3:4]
    pm = np.dstack([a[..., :3] * al, al])
    small = Image.fromarray((pm * 255).astype(np.uint8), "RGBA").resize((n, n), Image.LANCZOS)
    s = np.asarray(small).astype(np.float32) / 255.0
    sa = s[..., 3:4]
    rgb = np.where(sa > 1e-3, s[..., :3] / np.maximum(sa, 1e-3), 0.0)
    return np.clip(rgb, 0, 1), s[..., 3]


def _twig_points(p0, p1, bend, steps=24):
    p0 = np.array(p0, float)
    p1 = np.array(p1, float)
    d = p1 - p0
    nrm = np.array([-d[1], d[0]]) / (np.linalg.norm(d) + 1e-6)
    pts = []
    for i in range(steps + 1):
        t = i / steps
        pts.append(p0 + d * t + nrm * bend * math.sin(t * math.pi))
    return pts


def paint_bough(n=512, seed=27):
    N = n * SS
    rng = np.random.default_rng(seed)
    alb = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    hgt = Image.new("L", (N, N), 0)
    d = ImageDraw.Draw(alb)
    dh = ImageDraw.Draw(hgt)

    twigs = []  # (points, width_base, needle_len_scale)
    main = _twig_points((0.5 * N, 1.0 * N), (0.5 * N + 0.01 * N, 0.03 * N), 0.012 * N)
    twigs.append((main, 0.012 * N, 1.0))
    # side twigs: pairs alternating left/right, longer toward the base
    levels = [0.12, 0.22, 0.32, 0.42, 0.52, 0.62, 0.72, 0.82, 0.91]
    for li, t in enumerate(levels):
        idx = int(t * (len(main) - 1))
        origin = main[idx]
        for side in (-1, 1):
            spread = math.radians(rng.uniform(48, 72))
            length = (0.16 + 0.30 * t) * N * rng.uniform(0.88, 1.1)
            # direction: upward-outward
            ang = -math.pi / 2 + side * spread
            end = (origin[0] + math.cos(ang) * length, origin[1] + math.sin(ang) * length + 0.05 * length)
            pts = _twig_points(origin, end, side * 0.02 * N * rng.uniform(-1, 1))
            twigs.append((pts, 0.006 * N, 0.78 + 0.1 * rng.random()))
            # secondary branchlets on longer side twigs
            if t > 0.4:
                mid = pts[len(pts) // 2]
                for s2 in (-1, 1):
                    a2 = ang + s2 * math.radians(38)
                    l2 = length * 0.45
                    e2 = (mid[0] + math.cos(a2) * l2, mid[1] + math.sin(a2) * l2)
                    twigs.append((_twig_points(mid, e2, 0.0), 0.004 * N, 0.6))

    # needles first (under twigs)
    needle_records = []
    for ti, (pts, w, ls) in enumerate(twigs):
        seg = len(pts) - 1
        count = int(seg * (3.2 if ti == 0 else 2.6))
        for k in range(count):
            f = k / max(1, count - 1)
            pi = min(seg - 1, int(f * seg))
            p = pts[pi]
            tang = np.array(pts[min(seg, pi + 1)]) - np.array(pts[max(0, pi - 1)])
            tang = tang / (np.linalg.norm(tang) + 1e-6)
            side_n = np.array([-tang[1], tang[0]])
            for s in (-1, 1):
                if rng.random() < 0.08:
                    continue
                # needles angle forward (toward tip) 35-70 deg from twig
                fwd = math.radians(rng.uniform(32, 68))
                dirv = tang * math.cos(fwd) + side_n * s * math.sin(fwd)
                # slight droop downward in image (+y)
                dirv = dirv + np.array([0, 0.12])
                dirv = dirv / np.linalg.norm(dirv)
                L = (0.05 + 0.035 * (1 - f)) * N * ls * rng.uniform(0.8, 1.15)
                if ti == 0:
                    L *= 0.9
                needle_records.append((p, dirv, L, f))
    # tip tuft on main twig
    tip = main[-1]
    for k in range(26):
        a = -math.pi / 2 + rng.uniform(-1.1, 1.1)
        dirv = np.array([math.cos(a), math.sin(a)])
        needle_records.append((tip, dirv, 0.06 * N * rng.uniform(0.7, 1.2), 0.0))

    for p, dirv, L, f in needle_records:
        perp = np.array([-dirv[1], dirv[0]])
        wdt = 0.0042 * N * rng.uniform(0.85, 1.2)
        end = np.array(p) + dirv * L
        shade = rng.random()
        # dark blue-green base -> mid olive / frost-blue tips
        if shade < 0.55:
            col = (26 + 18 * shade, 58 + 30 * shade, 40 + 22 * shade)
        elif shade < 0.85:
            col = (44 + 30 * shade, 84 + 30 * shade, 50 + 20 * shade)
        else:
            col = (78, 112, 104)  # frosty blue-green
        col = tuple(int(c) for c in col)
        poly = [tuple(np.array(p) + perp * wdt * 0.6), tuple(end + perp * wdt * 0.25),
                tuple(end + dirv * wdt * 1.2), tuple(end - perp * wdt * 0.25), tuple(np.array(p) - perp * wdt * 0.6)]
        d.polygon(poly, fill=col + (255,))
        dh.polygon(poly, fill=int(120 + 100 * shade))

    # woody twigs on top
    for ti, (pts, w, ls) in enumerate(twigs):
        line = [tuple(p) for p in pts]
        d.line(line, fill=(92, 60, 38, 255), width=max(1, int(w * 2)))
        dh.line(line, fill=210, width=max(1, int(w * 2)))

    rgb, alpha = _downsample_rgba(alb, n)
    hsmall = np.asarray(hgt.resize((n, n), Image.LANCZOS)).astype(np.float32) / 255.0
    # dilate colour into transparent area a little to avoid dark mip edges
    rgb = _dilate_rgb(rgb, alpha)
    lum = rgb.mean(-1)
    height = 0.35 * (alpha > 0.3) + 0.65 * hsmall
    rough = 0.62 + 0.2 * (1 - hsmall)
    ao = np.clip(0.55 + 0.45 * lum / max(1e-3, lum.max()), 0, 1) * 0.9 + 0.05
    alpha = np.clip(alpha, 0, 1)
    _save_set(None or "/dev/null" and OUTDIR, "pine_bough_rgba", rgb, alpha, height, rough, ao, 2.2)
    return rgb, alpha


def _dilate_rgb(rgb, alpha, iters=6):
    rgb = rgb.copy()
    known = alpha > 0.05
    for _ in range(iters):
        acc = np.zeros_like(rgb)
        cnt = np.zeros(alpha.shape, np.float32)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            k = np.roll(np.roll(known, dy, 0), dx, 1)
            c = np.roll(np.roll(rgb, dy, 0), dx, 1)
            acc += c * k[..., None]
            cnt += k
        fill = (~known) & (cnt > 0)
        rgb[fill] = acc[fill] / cnt[fill][..., None]
        known = known | fill
    return rgb


def paint_snow(n=512, seed=5, bough=None):
    """Snow pillows that sit on the upper faces of the bough; alpha is a subset of the bough silhouette."""
    rgb_b, alpha_b = bough
    N = n * SS
    rng = np.random.default_rng(seed)
    mask = Image.new("L", (N, N), 0)
    d = ImageDraw.Draw(mask)
    # clumps along the main twig and side branches, biased to the upper half of each fan
    centres = []
    for t in np.linspace(0.06, 0.95, 16):
        centres.append((0.5 + rng.uniform(-0.02, 0.02), t, 0.05 + 0.05 * t))
    for t in [0.18, 0.3, 0.42, 0.54, 0.66, 0.78, 0.88]:
        for side in (-1, 1):
            spread = math.radians(60)
            for f in (0.35, 0.7):
                length = (0.16 + 0.30 * t) * f
                x = 0.5 + side * math.sin(spread) * length
                y = t - math.cos(spread) * length
                centres.append((x, y, 0.035 + 0.035 * t))
    for cx, cy, r in centres:
        # irregular pillow: union of a few overlapping ellipses
        for k in range(4):
            ox = rng.uniform(-0.5, 0.5) * r
            oy = rng.uniform(-0.4, 0.4) * r
            rx = r * rng.uniform(0.7, 1.25) * N
            ry = r * rng.uniform(0.45, 0.8) * N
            x = (cx + ox) * N
            y = (cy + oy) * N
            d.ellipse([x - rx, y - ry, x + rx, y + ry], fill=255)
    m = np.asarray(mask.resize((n, n), Image.LANCZOS)).astype(np.float32) / 255.0
    # keep snow inside the needle silhouette (slightly eroded so no white fringe past needles)
    ab = Image.fromarray((alpha_b * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3))
    ab = np.asarray(ab).astype(np.float32) / 255.0
    alpha = np.clip(m * 1.3 - 0.15, 0, 1) * np.clip(ab * 1.2, 0, 1)
    yy = np.linspace(0, 1, n)[:, None] * np.ones((1, n))
    nz = _fbm(n, seed + 3)
    base = np.stack([0.86 + 0.08 * nz, 0.90 + 0.06 * nz, 0.95 + 0.04 * nz], -1)
    # subtle blue shadow toward the lower edge of each clump
    shadow = np.clip(1 - m, 0, 1)
    base = base * (1 - 0.18 * shadow[..., None]) + np.array([0.62, 0.70, 0.82]) * 0.18 * shadow[..., None]
    height = m * (0.6 + 0.4 * nz)
    rough = 0.55 + 0.2 * nz
    ao = 0.85 + 0.15 * m
    _save_set(OUTDIR, "pine_snow_rgba", base, alpha, height, rough, ao, 1.6)
    return alpha


def paint_bark(n=512, seed=9):
    y = np.linspace(0, 1, n, endpoint=False)[:, None] * np.ones((1, n))
    x = np.linspace(0, 1, n, endpoint=False)[None, :] * np.ones((n, 1))
    warp = _fbm(n, seed)
    # vertical furrows
    fur = 0.5 + 0.5 * np.sin((x * 14 + warp * 1.6) * 2 * math.pi)
    fur = fur ** 1.6
    plates = 0.5 + 0.5 * np.sin((y * 6 + _fbm(n, seed + 4) * 2.2) * 2 * math.pi)
    fine = _noise(n, seed + 7, 64)
    h = np.clip(0.55 * fur + 0.25 * plates + 0.2 * fine, 0, 1)
    dark = np.array([0.20, 0.11, 0.07])
    light = np.array([0.46, 0.27, 0.17])
    rgb = dark * (1 - h[..., None]) + light * h[..., None]
    rgb *= (0.9 + 0.2 * fine)[..., None]
    rough = 0.82 + 0.12 * (1 - h)
    ao = 0.55 + 0.45 * h
    _save_set(OUTDIR, "pine_bark", rgb, None, h, rough, ao, 3.0)


OUTDIR = "/tmp/f27pines/tex"


def generate(outdir, n=512):
    global OUTDIR
    OUTDIR = outdir
    bough = paint_bough(n)
    snow = paint_snow(n, bough=bough)
    paint_bark(n)
    # preview sheet
    sheet = Image.new("RGB", (n * 3, n), (120, 140, 160))
    for i, nm in enumerate(["pine_bough_rgba", "pine_snow_rgba", "pine_bark"]):
        im = Image.open(os.path.join(outdir, nm + "_base.png")).convert("RGBA")
        bg = Image.new("RGBA", im.size, (120, 140, 160, 255))
        sheet.paste(Image.alpha_composite(bg, im).convert("RGB"), (i * n, 0))
    sheet.save(os.path.join(outdir, "_textures_preview.png"))


if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else OUTDIR
    size = int(sys.argv[2]) if len(sys.argv) > 2 else 512
    generate(out, size)
    print("ok", out)
