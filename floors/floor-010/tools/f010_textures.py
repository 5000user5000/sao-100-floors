"""Procedural, tileable PBR texture sets for Floor 10 (和風竹林與武士之城).

Every texture is generated from numpy noise (periodic value noise -> tileable),
so the whole asset set can be regenerated deterministically. Each material set
writes BaseColor (sRGB), ORM (R=AO, G=Roughness, B=Metallic) and a tangent-space
Normal map derived from a height field. Leaf cards additionally carry alpha.
"""
import os
import numpy as np
from PIL import Image


def _rng(seed):
    return np.random.default_rng(seed)


def value_noise(n, freq, seed, fy=None):
    """Periodic value noise on an n x n grid. freq cells across the tile."""
    fy = freq if fy is None else fy
    rng = _rng(seed)
    g = rng.random((fy, freq)).astype(np.float32)
    ys = np.linspace(0, fy, n, endpoint=False)
    xs = np.linspace(0, freq, n, endpoint=False)
    y0 = np.floor(ys).astype(int); x0 = np.floor(xs).astype(int)
    ty = (ys - y0)[:, None]; tx = (xs - x0)[None, :]
    ty = ty * ty * (3 - 2 * ty); tx = tx * tx * (3 - 2 * tx)
    y1 = (y0 + 1) % fy; x1 = (x0 + 1) % freq
    a = g[y0[:, None], x0[None, :]]; b = g[y0[:, None], x1[None, :]]
    c = g[y1[:, None], x0[None, :]]; d = g[y1[:, None], x1[None, :]]
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty


def fbm(n, freq, seed, octaves=5, gain=0.5, fy=None):
    out = np.zeros((n, n), np.float32); amp = 1.0; tot = 0.0
    for o in range(octaves):
        out += amp * value_noise(n, freq * 2 ** o, seed + 17 * o, None if fy is None else fy * 2 ** o)
        tot += amp; amp *= gain
    return out / tot


def norm01(a):
    lo, hi = float(a.min()), float(a.max())
    return (a - lo) / (hi - lo + 1e-9)


def grid(n):
    t = np.linspace(0, 1, n, endpoint=False, dtype=np.float32)
    return np.meshgrid(t, t)  # u (x), v (y, row 0 = bottom in Blender)


def mix(c1, c2, t):
    c1 = np.asarray(c1, np.float32); c2 = np.asarray(c2, np.float32)
    t = np.clip(t, 0, 1)[..., None]
    return c1 * (1 - t) + c2 * t


def normal_from_height(h, strength=2.0):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5
    nx = -dx * strength * h.shape[1] / 64.0
    ny = -dy * strength * h.shape[0] / 64.0
    nz = np.ones_like(h)
    l = np.sqrt(nx * nx + ny * ny + nz * nz)
    return np.stack([nx / l, ny / l, nz / l], -1) * 0.5 + 0.5


def _save(path, arr, mode="RGB"):
    a = np.clip(arr, 0, 1)
    if a.ndim == 2:
        a = np.repeat(a[..., None], 3, -1)
    img = Image.fromarray((a * 255 + 0.5).astype(np.uint8), "RGBA" if a.shape[-1] == 4 else "RGB")
    if mode == "L":
        img = img.convert("L")
    img.save(path, optimize=True)


def write_set(outdir, name, base, rough, height, metal=None, ao=None, alpha=None, nstrength=2.0, normal=None):
    os.makedirs(outdir, exist_ok=True)
    base = np.asarray(base, np.float32)
    if alpha is not None:
        base = np.concatenate([base, np.clip(alpha, 0, 1)[..., None]], -1)
    _save(os.path.join(outdir, f"{name}_base.png"), base)
    rough = np.asarray(rough, np.float32)
    metal = np.zeros_like(rough) if metal is None else np.asarray(metal, np.float32)
    if ao is None:
        ao = np.clip(0.55 + 0.45 * norm01(height), 0, 1) if height is not None else np.ones_like(rough)
    _save(os.path.join(outdir, f"{name}_orm.png"), np.stack([ao, rough, metal], -1))
    nrm = normal if normal is not None else normal_from_height(height, nstrength)
    _save(os.path.join(outdir, f"{name}_normal.png"), nrm)


# ---------------------------------------------------------------- materials
def kawara(n, seed=1):
    """Dark blue-grey Japanese roof tiles: rows of pans with rounded caps."""
    u, v = grid(n)
    cols, rows = 8, 6
    fu = (u * cols) % 1.0
    row = np.floor(v * rows)
    fv = (v * rows) % 1.0
    # alternating pan / cap: caps are narrow ridges between pans
    cap = np.clip((np.abs(fu - 0.5) - 0.30) / 0.12, 0, 1)
    pan_curve = 1 - ((fu - 0.5) / 0.32) ** 2
    pan_curve = np.clip(pan_curve, 0, 1)
    overlap = np.clip(1 - fv / 0.12, 0, 1)  # shadow line where upper tile overlaps
    h = 0.35 * pan_curve * (1 - cap) + 0.95 * cap + 0.25 * fv
    h -= 0.35 * overlap
    h += 0.04 * fbm(n, 32, seed)
    grime = fbm(n, 6, seed + 3)
    base = mix((0.13, 0.15, 0.18), (0.27, 0.29, 0.33), 0.5 * pan_curve + 0.4 * cap)
    base = mix(base, (0.20, 0.24, 0.22), np.clip((grime - 0.55) * 2.2, 0, 1) * 0.5)  # moss/weathering
    base *= (1 - 0.45 * overlap)[..., None]
    base *= (0.9 + 0.2 * fbm(n, 16, seed + 5))[..., None]
    rough = 0.55 + 0.25 * grime + 0.1 * overlap
    return dict(base=base, rough=rough, height=h, nstrength=2.4)


def plaster(n, seed=2):
    """White lime plaster (漆喰) with fine trowel grain and light staining."""
    g = fbm(n, 8, seed); fine = fbm(n, 48, seed + 1)
    stain = fbm(n, 3, seed + 2, fy=6)
    h = 0.5 * g + 0.5 * fine
    base = mix((0.80, 0.78, 0.72), (0.90, 0.89, 0.84), g)
    base = mix(base, (0.62, 0.60, 0.54), np.clip((stain - 0.6) * 2.0, 0, 1) * 0.45)
    rough = 0.82 + 0.12 * fine
    return dict(base=base, rough=rough, height=h, nstrength=0.9)


def timber(n, seed=3, dark=True):
    """Dark aged structural timber with vertical grain (u across, v along grain)."""
    u, v = grid(n)
    warp = fbm(n, 4, seed, fy=2) * 0.35
    grain = np.sin((u * 28 + warp * 6) * 2 * np.pi) * 0.5 + 0.5
    grain = grain ** 1.5
    fine = fbm(n, 64, seed + 1, fy=8)
    streak = fbm(n, 3, seed + 2, fy=12)
    h = 0.6 * grain + 0.4 * fine
    if dark:
        base = mix((0.12, 0.08, 0.055), (0.27, 0.19, 0.12), grain * 0.7 + streak * 0.3)
        base = mix(base, (0.20, 0.19, 0.17), np.clip((streak - 0.55) * 2, 0, 1) * 0.5)  # silvered weathering
    else:
        base = mix((0.42, 0.30, 0.18), (0.66, 0.50, 0.31), grain * 0.7 + streak * 0.3)
    rough = 0.62 + 0.25 * (1 - grain) + 0.08 * fine
    return dict(base=base, rough=rough, height=h, nstrength=1.2)


def wood_light(n, seed=4):
    return timber(n, seed, dark=False)


def ishigaki(n, seed=5):
    """Stone foundation: irregular fitted stones (worley) with mossy joints."""
    u, v = grid(n)
    cells = 5
    rng = _rng(seed)
    pts = rng.random((cells, cells, 2)).astype(np.float32)
    tone = rng.random((cells, cells)).astype(np.float32)
    px = (u * cells); py = (v * cells)
    d1 = np.full((n, n), 1e9, np.float32); d2 = np.full((n, n), 1e9, np.float32)
    tid = np.zeros((n, n), np.float32)
    for j in range(-1, cells + 1):
        for i in range(-1, cells + 1):
            ci, cj = i % cells, j % cells
            cx = i + pts[cj, ci, 0]; cy = j + pts[cj, ci, 1]
            d = np.sqrt((px - cx) ** 2 + (py - cy) ** 2)
            closer = d < d1
            d2 = np.where(closer, d1, np.minimum(d2, d))
            tid = np.where(closer, tone[cj, ci], tid)
            d1 = np.where(closer, d, d1)
    edge = d2 - d1
    joint = np.clip(edge / 0.10, 0, 1)
    rough_n = fbm(n, 24, seed + 4)
    h = joint * (0.75 + 0.25 * rough_n) 
    base = mix((0.30, 0.30, 0.29), (0.52, 0.51, 0.48), tid)
    base *= (0.85 + 0.3 * rough_n)[..., None]
    moss = fbm(n, 5, seed + 7)
    moss_m = np.clip((moss - 0.5) * 2.5, 0, 1) * (1 - 0.5 * joint) + (1 - joint) * 0.6
    base = mix(base, (0.20, 0.28, 0.12), np.clip(moss_m, 0, 1) * 0.55)
    base = mix(base, (0.16, 0.15, 0.14), 1 - joint)
    rough = 0.78 + 0.15 * rough_n - 0.05 * joint
    return dict(base=base, rough=rough, height=h, nstrength=2.6)


def granite(n, seed=6):
    """Weathered granite for lanterns, with moss patches."""
    speck = fbm(n, 96, seed, octaves=2)
    blot = fbm(n, 6, seed + 1)
    moss = fbm(n, 4, seed + 2)
    h = 0.5 * speck + 0.5 * blot
    base = mix((0.40, 0.40, 0.38), (0.62, 0.61, 0.58), blot)
    base *= (0.82 + 0.32 * speck)[..., None]
    m = np.clip((moss - 0.52) * 3.0, 0, 1)
    base = mix(base, (0.18, 0.27, 0.10), m * 0.7)
    rough = 0.72 + 0.2 * speck - 0.05 * m
    return dict(base=base, rough=rough, height=h + 0.2 * m, nstrength=1.4)


def vermilion(n, seed=7):
    """Vermilion lacquer (朱漆) with subtle brush texture and worn edges."""
    u, v = grid(n)
    brush = fbm(n, 48, seed, fy=6)
    wear = fbm(n, 5, seed + 1)
    h = brush
    base = mix((0.62, 0.10, 0.05), (0.80, 0.18, 0.08), brush)
    base = mix(base, (0.45, 0.12, 0.07), np.clip((wear - 0.62) * 2.5, 0, 1) * 0.5)
    rough = 0.32 + 0.25 * wear
    return dict(base=base, rough=rough, height=h, nstrength=0.5)


def bamboo(n, seed=8):
    """Green bamboo culm: vertical fibres, faint mottling, pale node line at v=0."""
    u, v = grid(n)
    fib = fbm(n, 64, seed, fy=3, octaves=3)
    mot = fbm(n, 5, seed + 1)
    node = np.clip(1 - np.minimum(v, 1 - v) / 0.05, 0, 1)
    h = fib * 0.6 + node * 0.8
    base = mix((0.30, 0.45, 0.14), (0.50, 0.62, 0.22), mot)
    base *= (0.9 + 0.18 * fib)[..., None]
    base = mix(base, (0.62, 0.64, 0.40), node * 0.6)
    base = mix(base, (0.55, 0.50, 0.25), np.clip((mot - 0.7) * 3, 0, 1) * 0.4)  # yellowing
    rough = 0.38 + 0.2 * fib + 0.2 * node
    return dict(base=base, rough=rough, height=h, nstrength=0.8)


def bamboo_leaf(n, seed=9):
    """Leaf card atlas: a fan of lanceolate bamboo leaves with alpha."""
    u, v = grid(n)
    alpha = np.zeros((n, n), np.float32)
    tone = np.zeros((n, n), np.float32)
    vein = np.zeros((n, n), np.float32)
    rng = _rng(seed)
    # leaves radiate from bottom centre
    for k in range(11):
        ang = np.deg2rad(-80 + 160 * k / 10 + rng.uniform(-4, 4))
        L = rng.uniform(0.62, 0.95)
        w = rng.uniform(0.045, 0.07)
        ox, oy = 0.5, 0.02
        dx = u - ox; dy = v - oy
        ca, sa = np.cos(ang), np.sin(ang)
        # rotate so leaf axis points up at ang from vertical
        t = dx * sa + dy * ca
        s = dx * ca - dy * sa
        tt = t / L
        width = w * np.sin(np.clip(tt, 0, 1) * np.pi) ** 0.7 * (1.0 - 0.3 * tt)
        inside = (tt > 0) & (tt < 1) & (np.abs(s) < width)
        alpha = np.maximum(alpha, inside.astype(np.float32))
        tone = np.where(inside, 0.35 + 0.5 * tt + rng.uniform(-0.08, 0.08), tone)
        vein = np.where(inside, np.clip(1 - np.abs(s) / (width + 1e-4) * 0.0, 0, 1) * (0.5 + 0.5 * np.cos(s / (w + 1e-4) * 18)), vein)
    fine = fbm(n, 32, seed + 2)
    base = mix((0.16, 0.32, 0.08), (0.42, 0.58, 0.16), tone)
    base *= (0.88 + 0.2 * fine)[..., None]
    base = mix(base, (0.55, 0.66, 0.25), vein * 0.25)
    rough = 0.45 + 0.2 * fine
    h = vein * 0.3 + fine * 0.2
    return dict(base=base, rough=rough, height=h, alpha=alpha, nstrength=0.8)


def thatch(n, seed=10):
    """Layered straw thatch / cedar shingle courses."""
    u, v = grid(n)
    rows = 5
    fv = (v * rows) % 1.0
    straw = fbm(n, 96, seed, fy=6, octaves=3)
    course = np.clip(1 - fv / 0.10, 0, 1)
    h = straw * 0.6 + fv * 0.4 - course * 0.5
    base = mix((0.30, 0.23, 0.12), (0.55, 0.45, 0.26), straw)
    base *= (0.75 + 0.35 * fv)[..., None]
    base *= (1 - 0.5 * course)[..., None]
    moss = fbm(n, 4, seed + 3)
    base = mix(base, (0.22, 0.30, 0.12), np.clip((moss - 0.6) * 3, 0, 1) * 0.45)
    rough = 0.85 + 0.1 * straw
    return dict(base=base, rough=rough, height=h, nstrength=2.0)


def washi(n, seed=11):
    """Warm paper for lantern / shoji, used as emissive too."""
    fib = fbm(n, 40, seed, octaves=3)
    u, v = grid(n)
    base = mix((0.92, 0.84, 0.66), (0.98, 0.93, 0.80), fib)
    rough = 0.7 + 0.1 * fib
    return dict(base=base, rough=rough, height=fib, nstrength=0.4)


def bronze(n, seed=12):
    pat = fbm(n, 8, seed)
    fine = fbm(n, 48, seed + 1)
    base = mix((0.45, 0.32, 0.14), (0.66, 0.50, 0.22), pat)
    verd = np.clip((pat - 0.62) * 3, 0, 1)
    base = mix(base, (0.25, 0.42, 0.34), verd * 0.6)
    rough = 0.35 + 0.3 * pat
    metal = 1.0 - 0.6 * verd
    return dict(base=base, rough=rough, height=fine, metal=metal, nstrength=0.6)


def steel(n, seed=13):
    """Riveted dark steel plate for the torii iron bases."""
    u, v = grid(n)
    fine = fbm(n, 40, seed)
    rust = fbm(n, 6, seed + 1)
    # rivet grid
    ru = (u * 6) % 1.0 - 0.5; rv = (v * 6) % 1.0 - 0.5
    rd = np.sqrt(ru * ru + rv * rv)
    rivet = np.clip(1 - rd / 0.13, 0, 1) ** 0.5
    h = fine * 0.3 + rivet
    base = mix((0.20, 0.21, 0.23), (0.34, 0.35, 0.37), fine)
    base = mix(base, (0.36, 0.20, 0.10), np.clip((rust - 0.58) * 2.5, 0, 1) * 0.6)
    base = mix(base, (0.40, 0.40, 0.42), rivet * 0.5)
    rough = 0.45 + 0.3 * rust
    metal = 0.9 - 0.5 * np.clip((rust - 0.58) * 2.5, 0, 1)
    return dict(base=base, rough=rough, height=h, metal=metal, nstrength=2.0)


def sand(n, seed=14):
    """Raked white sand (白砂) of the training ground."""
    u, v = grid(n)
    fine = fbm(n, 128, seed, octaves=2)
    rake = np.sin((v * 18 + 0.3 * np.sin(u * 2 * np.pi)) * 2 * np.pi) * 0.5 + 0.5
    h = fine * 0.3 + rake * 0.7
    base = mix((0.74, 0.72, 0.66), (0.88, 0.86, 0.80), fine * 0.5 + rake * 0.5)
    rough = 0.9 + 0.08 * fine
    return dict(base=base, rough=rough, height=h, nstrength=1.0)


def rope(n, seed=15):
    """Twisted straw rope (注連縄 / 竹繩)."""
    u, v = grid(n)
    twist = np.sin((u * 3 + v * 10) * 2 * np.pi) * 0.5 + 0.5
    fib = fbm(n, 64, seed, fy=16, octaves=2)
    h = twist * 0.8 + fib * 0.2
    base = mix((0.55, 0.45, 0.24), (0.80, 0.70, 0.42), twist * 0.7 + fib * 0.3)
    rough = 0.85 + 0.1 * fib
    return dict(base=base, rough=rough, height=h, nstrength=2.2)


def cloth(n, seed=16, col=(0.12, 0.16, 0.30), col2=(0.85, 0.83, 0.76)):
    """Woven banner cloth with a pale band."""
    u, v = grid(n)
    weave = (np.sin(u * 180 * 2 * np.pi) * np.sin(v * 180 * 2 * np.pi)) * 0.5 + 0.5
    fade = fbm(n, 5, seed)
    band = ((v > 0.62) & (v < 0.78)).astype(np.float32)
    base = mix(col, tuple(min(1, c * 1.25) for c in col), fade)
    base = mix(base, col2, band * 0.9)
    base *= (0.92 + 0.12 * weave)[..., None]
    rough = 0.8 + 0.1 * weave
    return dict(base=base, rough=rough, height=weave, nstrength=0.6)


def cloth_red(n, seed=17):
    return cloth(n, seed, col=(0.55, 0.08, 0.06), col2=(0.92, 0.88, 0.80))


def fur_hare(n, seed=18):
    fib = fbm(n, 80, seed, fy=20, octaves=3)
    blot = fbm(n, 5, seed + 1)
    base = mix((0.40, 0.33, 0.22), (0.66, 0.58, 0.42), fib * 0.6 + blot * 0.4)
    return dict(base=base, rough=0.85 + 0.1 * fib, height=fib, nstrength=1.0)


def snake_skin(n, seed=19):
    u, v = grid(n)
    su = (u * 24) % 1.0; sv = (v * 48 + np.floor(u * 24) % 2 * 0.5) % 1.0
    d = np.sqrt(((su - 0.5) * 1.0) ** 2 + ((sv - 0.5) * 0.6) ** 2)
    scale = np.clip(1 - d / 0.5, 0, 1)
    stripe = np.sin(u * 4 * 2 * np.pi) * 0.5 + 0.5
    base = mix((0.22, 0.42, 0.12), (0.45, 0.62, 0.20), scale * 0.6 + stripe * 0.2)
    belly = np.clip((v - 0.0) * 0 + 1, 0, 1)
    rough = 0.35 + 0.2 * (1 - scale)
    return dict(base=base, rough=rough, height=scale, nstrength=1.6)


def fur_monkey(n, seed=20):
    fib = fbm(n, 70, seed, fy=18, octaves=3)
    base = mix((0.26, 0.20, 0.13), (0.50, 0.40, 0.26), fib)
    return dict(base=base, rough=0.88 + 0.08 * fib, height=fib, nstrength=1.0)


def mist_cloth(n, seed=21):
    f = fbm(n, 6, seed)
    fib = fbm(n, 60, seed + 1, fy=10)
    base = mix((0.30, 0.34, 0.36), (0.58, 0.62, 0.62), f)
    base *= (0.92 + 0.12 * fib)[..., None]
    return dict(base=base, rough=0.9 + 0.05 * fib, height=fib, nstrength=0.6)


def bamboo_armor(n, seed=22):
    """Lacquered bamboo plate armour: vertical slats bound by cords."""
    u, v = grid(n)
    slat = (u * 10) % 1.0
    gap = np.clip((np.abs(slat - 0.5) - 0.40) / 0.06, 0, 1)
    cord = ((v * 4) % 1.0 < 0.08).astype(np.float32)
    fib = fbm(n, 48, seed, fy=4)
    h = (1 - gap) * 0.8 + fib * 0.2 - cord * 0.2
    base = mix((0.36, 0.30, 0.12), (0.55, 0.46, 0.18), fib)
    base = mix(base, (0.10, 0.08, 0.06), gap)
    base = mix(base, (0.45, 0.10, 0.06), cord * 0.8)
    rough = 0.4 + 0.2 * fib + 0.3 * gap
    return dict(base=base, rough=rough, height=h, nstrength=1.8)


def soil(n, seed=23):
    f = fbm(n, 10, seed); fine = fbm(n, 64, seed + 1)
    moss = fbm(n, 4, seed + 2)
    base = mix((0.16, 0.12, 0.08), (0.30, 0.24, 0.15), f)
    base *= (0.85 + 0.3 * fine)[..., None]
    base = mix(base, (0.20, 0.30, 0.11), np.clip((moss - 0.5) * 2.5, 0, 1) * 0.6)
    return dict(base=base, rough=0.92 + 0.05 * fine, height=fine * 0.5 + f * 0.5, nstrength=1.6)


def bark(n, seed=24):
    fib = fbm(n, 40, seed, fy=4, octaves=4)
    base = mix((0.18, 0.13, 0.09), (0.38, 0.30, 0.21), fib)
    return dict(base=base, rough=0.9 + 0.05 * fib, height=fib, nstrength=2.2)


def maple(n, seed=25):
    """Red maple leaf card cluster with alpha."""
    u, v = grid(n)
    alpha = np.zeros((n, n), np.float32); tone = np.zeros((n, n), np.float32)
    rng = _rng(seed)
    for k in range(26):
        cx, cy = rng.uniform(0.12, 0.88), rng.uniform(0.12, 0.9)
        r = rng.uniform(0.07, 0.11)
        rot = rng.uniform(0, 2 * np.pi)
        dx = u - cx; dy = v - cy
        x = dx * np.cos(rot) + dy * np.sin(rot); y = -dx * np.sin(rot) + dy * np.cos(rot)
        a = np.arctan2(y, x); rr = np.sqrt(x * x + y * y)
        lobes = r * (0.62 + 0.38 * np.cos(5 * a)) 
        inside = (rr < lobes) & (cy + y > 0.0)
        alpha = np.maximum(alpha, inside.astype(np.float32))
        tone = np.where(inside, rng.uniform(0.2, 0.9), tone)
    fine = fbm(n, 32, seed)
    base = mix((0.55, 0.08, 0.04), (0.88, 0.36, 0.08), tone)
    base *= (0.9 + 0.2 * fine)[..., None]
    return dict(base=base, rough=0.55 + 0.1 * fine, height=fine, alpha=alpha, nstrength=0.6)


def tatami(n, seed=26):
    u, v = grid(n)
    weave = np.sin(v * 220 * 2 * np.pi) * 0.5 + 0.5
    f = fbm(n, 6, seed)
    base = mix((0.52, 0.52, 0.30), (0.68, 0.66, 0.40), weave * 0.5 + f * 0.5)
    return dict(base=base, rough=0.85 + 0.1 * weave, height=weave, nstrength=0.8)



def vermilion_moss(n, seed=27):
    """Weathered vermilion lacquer near pillar feet: peeling patches, exposed grain, damp moss gradient at the bottom."""
    u, v = grid(n)
    brush = fbm(n, 48, seed, fy=6)
    peel = fbm(n, 7, seed + 1)
    grain = fbm(n, 40, seed + 2, fy=3)
    base = mix((0.60, 0.10, 0.05), (0.78, 0.17, 0.08), brush)
    worn = smoothstep(0.58, 0.72, peel)
    base = mix(base, mix((0.36, 0.24, 0.16), (0.50, 0.36, 0.24), grain), worn * 0.8)
    # v=0 bottom: mossy damp band
    damp = np.clip(1 - v / 0.45, 0, 1) ** 1.3
    moss = damp * (0.55 + 0.45 * fbm(n, 9, seed + 3))
    base = mix(base, (0.17, 0.25, 0.10), np.clip(moss, 0, 1) * 0.75)
    base *= (1 - 0.25 * damp)[..., None]
    rough = 0.34 + 0.25 * worn + 0.35 * damp
    h = brush * 0.5 + worn * 0.4 + moss * 0.3
    return dict(base=base, rough=rough, height=h, nstrength=1.0)


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def copper(n, seed=28):
    """Dark aged copper / iron trim with verdigris streaks."""
    f = fbm(n, 6, seed)
    fine = fbm(n, 60, seed + 1)
    base = mix((0.16, 0.20, 0.19), (0.30, 0.26, 0.20), f)
    verd = np.clip((fbm(n, 4, seed + 2) - 0.55) * 3, 0, 1)
    base = mix(base, (0.22, 0.40, 0.33), verd * 0.6)
    rough = 0.42 + 0.25 * f
    metal = 0.85 - 0.4 * verd
    return dict(base=base, rough=rough, height=fine, metal=metal, nstrength=0.6)


def chochin(n, seed=29):
    """Paper lantern: warm paper with horizontal ribs and a red band."""
    u, v = grid(n)
    rib = np.sin(v * 14 * 2 * np.pi) * 0.5 + 0.5
    fib = fbm(n, 30, seed)
    base = mix((0.95, 0.80, 0.55), (1.0, 0.92, 0.74), fib)
    base *= (0.82 + 0.18 * rib)[..., None]
    band = ((v > 0.40) & (v < 0.60)).astype(np.float32)
    base = mix(base, (0.70, 0.12, 0.08), band * 0.85)
    return dict(base=base, rough=0.6 + 0.1 * rib, height=rib, nstrength=1.2)


def _plaque(n, text, vertical=False, seed=30):
    from PIL import Image, ImageDraw, ImageFont
    fib = fbm(n, 24, seed, fy=4)
    base = mix((0.62, 0.46, 0.26), (0.78, 0.62, 0.38), fib)
    img = Image.fromarray((np.clip(base, 0, 1) * 255).astype(np.uint8), "RGB")
    dr = ImageDraw.Draw(img)
    font_path = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"
    if vertical:
        chars = list(text)
        size = int(n * 0.8 / len(chars))
        font = ImageFont.truetype(font_path, size)
        for i, ch in enumerate(chars):
            bb = dr.textbbox((0, 0), ch, font=font)
            w = bb[2] - bb[0]; h = bb[3] - bb[1]
            y = n * 0.1 + i * (n * 0.8 / len(chars))
            dr.text(((n - w) / 2 - bb[0], y - bb[1] + (n * 0.8 / len(chars) - h) / 2), ch, font=font, fill=(18, 12, 8))
    else:
        size = int(n * 0.82 / len(text))
        font = ImageFont.truetype(font_path, size)
        bb = dr.textbbox((0, 0), text, font=font)
        w = bb[2] - bb[0]; h = bb[3] - bb[1]
        dr.text(((n - w) / 2 - bb[0], (n - h) / 2 - bb[1]), text, font=font, fill=(18, 12, 8))
    # dark lacquer frame border
    b = int(n * 0.05)
    dr.rectangle([0, 0, n - 1, n - 1], outline=(60, 22, 14), width=b)
    arr = np.asarray(img).astype(np.float32) / 255.0
    return dict(base=arr, rough=0.45 + 0.1 * fib, height=fib, nstrength=0.4)


def plaque_dojo(n, seed=30):
    return _plaque(n, "神無月道場", vertical=False, seed=seed)


def plaque_torii(n, seed=31):
    return _plaque(n, "千本鳥居", vertical=True, seed=seed)


GENERATORS = {
    "kawara": kawara, "plaster": plaster, "timber": timber, "wood_light": wood_light,
    "ishigaki": ishigaki, "granite": granite, "vermilion": vermilion, "bamboo": bamboo,
    "bamboo_leaf": bamboo_leaf, "thatch": thatch, "washi": washi, "bronze": bronze,
    "steel": steel, "sand": sand, "rope": rope, "cloth": cloth, "cloth_red": cloth_red,
    "fur_hare": fur_hare, "snake_skin": snake_skin, "fur_monkey": fur_monkey,
    "mist_cloth": mist_cloth, "bamboo_armor": bamboo_armor, "soil": soil, "bark": bark,
    "maple": maple, "tatami": tatami,
    "vermilion_moss": vermilion_moss, "copper": copper, "chochin": chochin,
    "plaque_dojo": plaque_dojo, "plaque_torii": plaque_torii,
}
ALPHA_MATERIALS = {"bamboo_leaf", "maple"}


def generate_all(outdir, size=512):
    for name, fn in GENERATORS.items():
        d = fn(size)
        write_set(outdir, name, d["base"], d["rough"], d.get("height"), d.get("metal"),
                  alpha=d.get("alpha"), nstrength=d.get("nstrength", 2.0))
    return sorted(GENERATORS)


if __name__ == "__main__":
    import sys
    out = sys.argv[1] if len(sys.argv) > 1 else "/tmp/f010/tex"
    print(generate_all(out))
