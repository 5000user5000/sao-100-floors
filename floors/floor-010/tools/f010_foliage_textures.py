"""Painted alpha-cutout foliage atlases + bark for the Floor 10 vegetation rebuild.

Outputs (into a /tmp texture dir, embedded into the GLBs later):
  momiji_spray_*   sprig of 5-7 lobed Japanese maple leaves (vermilion / crimson / amber / gold)
  bamboo_spray_*   drooping spray of narrow lanceolate bamboo leaves (green / olive / yellow tips)
  momiji_bark_*    grey-brown maple bark with fine fissures
  culm_*           bamboo culm: fresh green -> sunlit warm yellow vertical gradient + node bands
Each set: _base.png (RGBA for foliage), _orm.png (R=AO, G=roughness, B=metallic), _normal.png.
"""
import math
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SS = 3  # supersampling


def _noise(n, seed, scale=8):
    rng = np.random.default_rng(seed)
    small = rng.random((scale, scale)).astype(np.float32)
    img = Image.fromarray((small * 255).astype(np.uint8)).resize((n, n), Image.BICUBIC)
    return np.asarray(img).astype(np.float32) / 255.0


def _fbm(n, seed):
    return 0.55 * _noise(n, seed, 6) + 0.3 * _noise(n, seed + 1, 16) + 0.15 * _noise(n, seed + 2, 48)


def maple_leaf_polygon(cx, cy, size, rot, lobes=7):
    """Outline of a palmate Japanese maple leaf with pointed, serrated lobes.
    The petiole attaches at (cx, cy); the leaf extends along direction rot (0 = up)."""
    half = {5: [-140, -72, 0, 72, 140], 7: [-150, -102, -52, 0, 52, 102, 150]}[lobes]
    L = {5: [0.62, 0.86, 1.0, 0.86, 0.62], 7: [0.50, 0.70, 0.88, 1.0, 0.88, 0.70, 0.50]}[lobes]
    pts = []  # local coords, leaf axis +y, base at origin
    n = len(half)
    for i in range(n):
        a = math.radians(half[i])
        ln = L[i]
        # lobe: narrow base widening then sharp tip, with small serration teeth
        for (tt, ww) in ((0.18, 0.07), (0.42, 0.15), (0.52, 0.11), (0.64, 0.14), (0.74, 0.09), (0.86, 0.08), (1.0, 0.0)):
            for sgn in ((-1,) if tt < 1.0 else (0,)):
                if tt == 1.0:
                    pts.append((math.sin(a) * ln, math.cos(a) * ln))
                    break
                # left edge then right edge handled separately
        # build left edge (from base side) and right edge
    pts = []
    left_edges = []
    right_edges = []
    for i in range(n):
        a = math.radians(half[i])
        ln = L[i]
        prof = ((0.20, 0.06), (0.40, 0.16), (0.50, 0.12), (0.62, 0.15), (0.72, 0.10), (0.84, 0.075), (1.0, 0.0))
        left = []
        right = []
        for tt, ww in prof:
            for sgn, store in ((-1, left), (1, right)):
                rr = ln * tt
                off = ln * ww * sgn
                # perpendicular to lobe axis
                px = math.sin(a) * rr + math.cos(a) * off
                py = math.cos(a) * rr - math.sin(a) * off
                store.append((px, py))
        left_edges.append(left)
        right_edges.append(right)
    # walk lobes from left to right: left edge up, right edge down, sinus between lobes
    pts.append((0.0, 0.0))
    for i in range(n):
        pts.extend(left_edges[i])
        pts.extend(right_edges[i][::-1])
        if i < n - 1:
            a1 = math.radians(half[i]); a2 = math.radians(half[i + 1])
            am = (a1 + a2) / 2
            depth = 0.30 * min(L[i], L[i + 1])
            pts.append((math.sin(am) * depth, math.cos(am) * depth))
    pts.append((0.0, 0.0))
    out = []
    for px, py in pts:
        xr = px * math.cos(rot) + py * math.sin(rot)
        yr = -px * math.sin(rot) + py * math.cos(rot)
        out.append((cx + xr * size, cy + yr * size))
    return out


def _leaf_layer(size_px, draw_fn):
    img = Image.new("RGBA", (size_px, size_px), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    draw_fn(d)
    return img


def paint_momiji(n=512, seed=7):
    N = n * SS
    rng = np.random.default_rng(seed)
    albedo = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    height = Image.new("L", (N, N), 0)
    # sprig layout: central twig from bottom centre, leaves on short petioles
    base = (0.5 * N, 0.97 * N)
    d = ImageDraw.Draw(albedo)
    hd = ImageDraw.Draw(height)
    twig_top = (0.5 * N, 0.55 * N)
    d.line([base, twig_top], fill=(92, 58, 34, 255), width=int(N * 0.012))
    palette = [
        (196, 38, 22), (168, 22, 20), (214, 62, 24), (226, 104, 28),
        (232, 150, 40), (180, 30, 28), (206, 80, 26), (150, 26, 30),
    ]
    leaves = []
    # (attach point along twig, angle deg from vertical, size)
    spec = [
        (0.98, -150, 0.20), (0.98, 150, 0.20),
        (0.80, -110, 0.24), (0.80, 110, 0.24),
        (0.62, -70, 0.25), (0.62, 70, 0.25),
        (0.45, -30, 0.25), (0.45, 30, 0.25),
        (0.40, 0, 0.27),
    ]
    for k, (t, ang, s) in enumerate(spec):
        ax = base[0] + (twig_top[0] - base[0]) * (1 - t) * 0 + (0.5 * N - base[0])
        ay = base[1] + (twig_top[1] - base[1]) * (1 - t)
        a = math.radians(ang + rng.uniform(-8, 8))
        pet = s * 0.45 * N
        lx = ax + math.sin(a) * pet
        ly = ay - math.cos(a) * pet
        d.line([(ax, ay), (lx, ly)], fill=(120, 50, 30, 255), width=int(N * 0.006))
        leaves.append((lx, ly, s * N * rng.uniform(0.92, 1.08), a, palette[k % len(palette)], 7 if k % 3 else 5))
    # draw back leaves first
    for (lx, ly, size, a, col, lobes) in leaves:
        poly = maple_leaf_polygon(lx, ly, size, a, lobes)
        shade = rng.uniform(0.85, 1.1)
        c = tuple(int(min(255, ch * shade)) for ch in col) + (255,)
        d.polygon(poly, fill=c)
        hd.polygon(poly, fill=150)
        # darker rim
        d.line(poly + [poly[0]], fill=tuple(int(ch * 0.62) for ch in col) + (255,), width=int(N * 0.004))
        # veins from leaf base toward lobe tips
        cx = lx + math.sin(a) * size * 0.30
        cy = ly + math.cos(a) * size * 0.30
        for li in range(lobes):
            va = a + math.radians(-80 + 160 * li / (lobes - 1))
            vx = lx + math.sin(va) * size * 0.86
            vy = ly + math.cos(va) * size * 0.86
            d.line([(cx, cy), (vx, vy)], fill=tuple(int(min(255, ch * 1.25 + 18)) for ch in col) + (255,), width=int(N * 0.0035))
            hd.line([(cx, cy), (vx, vy)], fill=210, width=int(N * 0.004))
        # subtle highlight blotch
    albedo = albedo.resize((n, n), Image.LANCZOS)
    height = height.resize((n, n), Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.0))
    arr = np.asarray(albedo).astype(np.float32) / 255.0
    alpha = arr[..., 3]
    # colour variation noise
    var = _fbm(n, seed + 5)
    rgb = arr[..., :3] * (0.88 + 0.24 * var)[..., None]
    # bleed colour into transparent texels to avoid dark fringes with mipmaps
    rgb = _dilate_color(rgb, alpha)
    h = np.asarray(height).astype(np.float32) / 255.0
    h = h * 0.6 + 0.15 * var * (alpha > 0.5)
    rough = np.where(alpha > 0.5, 0.48 + 0.18 * var, 0.8)
    return rgb, alpha, h, rough


def _dilate_color(rgb, alpha, iters=12):
    rgb = rgb.copy()
    filled = alpha > 0.5
    for _ in range(iters):
        if filled.all():
            break
        acc = np.zeros_like(rgb)
        cnt = np.zeros(filled.shape, np.float32)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            sh = np.roll(np.roll(filled, dy, 0), dx, 1)
            sc = np.roll(np.roll(rgb, dy, 0), dx, 1)
            acc += sc * sh[..., None]
            cnt += sh
        grow = (~filled) & (cnt > 0)
        rgb[grow] = acc[grow] / cnt[grow][..., None]
        filled = filled | grow
    return rgb


def _lance_leaf(d, hd, base, ang, length, width, col, tip_col):
    """Narrow lanceolate leaf drawn as a tapered curved polygon."""
    bx, by = base
    pts_l = []
    pts_r = []
    steps = 18
    bend = 0.18
    for i in range(steps + 1):
        t = i / steps
        # width profile: narrow at base, widest at ~35%, pointed tip
        w = width * (math.sin(math.pi * min(1.0, t * 1.05)) ** 0.7) * (1 - 0.55 * t) + width * 0.08 * (1 - t)
        if t < 0.08:
            w = width * 0.25
        cx = bx + math.sin(ang) * length * t + math.cos(ang) * bend * length * t * t
        cy = by - math.cos(ang) * length * t + math.sin(ang) * bend * length * t * t
        nx, ny = math.cos(ang), math.sin(ang)
        pts_l.append((cx + nx * w, cy + ny * w))
        pts_r.append((cx - nx * w, cy - ny * w))
    poly = pts_l + pts_r[::-1]
    d.polygon(poly, fill=col + (255,))
    hd.polygon(poly, fill=140)
    # tip colouring
    tip_pts = poly[int(steps * 0.72): steps + 1] + poly[-(int(steps * 0.28) + 1):]
    # midrib
    mid = []
    for i in range(steps + 1):
        t = i / steps
        cx = bx + math.sin(ang) * length * t + math.cos(ang) * bend * length * t * t
        cy = by - math.cos(ang) * length * t + math.sin(ang) * bend * length * t * t
        mid.append((cx, cy))
    d.line(mid, fill=tuple(min(255, int(c * 1.3 + 20)) for c in col) + (255,), width=2 * SS // 2 + 1)
    hd.line(mid, fill=220, width=SS + 1)
    # tip tint
    k0 = int(len(mid) * 0.8)
    d.line(mid[k0:], fill=tip_col + (255,), width=int(width * 0.9))


def paint_bamboo_spray(n=512, seed=11):
    N = n * SS
    rng = np.random.default_rng(seed)
    albedo = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    height = Image.new("L", (N, N), 0)
    d = ImageDraw.Draw(albedo)
    hd = ImageDraw.Draw(height)
    greens = [(58, 104, 34), (74, 122, 38), (92, 134, 42), (50, 92, 36), (108, 138, 48), (66, 112, 30)]
    tip = (176, 170, 72)
    # main twig from bottom centre curving slightly, leaves alternate along it, drooping outward
    pts = []
    for i in range(21):
        t = i / 20
        pts.append((N * (0.5 + 0.05 * math.sin(t * 3.0)), N * (0.98 - 0.62 * t)))
    d.line(pts, fill=(104, 122, 52, 255), width=int(N * 0.009))
    hd.line(pts, fill=200, width=int(N * 0.009))
    for k in range(9):
        t = 0.18 + 0.8 * k / 8
        i = int(t * 20)
        bx, by = pts[i]
        side = -1 if k % 2 == 0 else 1
        ang = side * math.radians(rng.uniform(38, 78)) + math.radians(rng.uniform(-6, 6))
        # upper leaves more upright
        if t > 0.85:
            ang *= 0.45
        L = N * rng.uniform(0.26, 0.36) * (1.0 - 0.25 * t)
        W = L * rng.uniform(0.085, 0.11)
        col = greens[k % len(greens)]
        _lance_leaf(d, hd, (bx, by), ang, L, W, col, tip)
    # a couple of small side shoots
    for (t, side) in ((0.45, -1), (0.62, 1)):
        i = int(t * 20)
        bx, by = pts[i]
        ang = side * math.radians(30)
        d.line([(bx, by), (bx + math.sin(ang) * N * 0.12, by - math.cos(ang) * N * 0.12)], fill=(104, 122, 52, 255), width=int(N * 0.005))
    albedo = albedo.resize((n, n), Image.LANCZOS)
    height = height.resize((n, n), Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.8))
    arr = np.asarray(albedo).astype(np.float32) / 255.0
    alpha = arr[..., 3]
    var = _fbm(n, seed + 3)
    rgb = arr[..., :3] * (0.9 + 0.2 * var)[..., None]
    rgb = _dilate_color(rgb, alpha)
    h = np.asarray(height).astype(np.float32) / 255.0
    rough = np.where(alpha > 0.5, 0.42 + 0.16 * var, 0.8)
    return rgb, alpha, h, rough


def _normal(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5
    k = strength
    nx, ny, nz = -dx * k, dy * k, np.ones_like(h)
    l = np.sqrt(nx * nx + ny * ny + nz * nz)
    return np.stack([nx / l, ny / l, nz / l], -1) * 0.5 + 0.5


def _write(outdir, name, rgb, alpha, h, rough, nstrength, ao=None):
    os.makedirs(outdir, exist_ok=True)
    if alpha is not None:
        base = np.concatenate([np.clip(rgb, 0, 1), np.clip(alpha, 0, 1)[..., None]], -1)
        Image.fromarray((base * 255 + 0.5).astype(np.uint8), "RGBA").save(os.path.join(outdir, f"{name}_base.png"))
    else:
        Image.fromarray((np.clip(rgb, 0, 1) * 255 + 0.5).astype(np.uint8), "RGB").save(os.path.join(outdir, f"{name}_base.png"))
    ao = np.clip(0.7 + 0.3 * h / (h.max() + 1e-6), 0, 1) if ao is None else ao
    orm = np.stack([ao, np.clip(rough, 0, 1), np.zeros_like(rough)], -1)
    Image.fromarray((orm * 255 + 0.5).astype(np.uint8), "RGB").save(os.path.join(outdir, f"{name}_orm.png"))
    Image.fromarray((_normal(h, nstrength) * 255 + 0.5).astype(np.uint8), "RGB").save(os.path.join(outdir, f"{name}_normal.png"))


def paint_momiji_bark(n=512, seed=21):
    rng = np.random.default_rng(seed)
    y = np.linspace(0, 1, n, endpoint=False)[:, None]
    x = np.linspace(0, 1, n, endpoint=False)[None, :]
    fib = _fbm(n, seed)
    fiss = np.abs(np.sin((x * 14 + 0.35 * _fbm(n, seed + 4) * 3 + 0.1 * np.sin(y * 6.28 * 2)) * math.pi))
    fiss = np.clip(fiss * 1.4, 0, 1) ** 0.6
    h = 0.55 * fiss + 0.45 * fib
    base = np.stack([0.30 + 0.16 * fiss, 0.25 + 0.14 * fiss, 0.20 + 0.11 * fiss], -1)
    base *= (0.85 + 0.3 * fib)[..., None]
    moss = np.clip((_fbm(n, seed + 8) - 0.6) * 3, 0, 1) * np.clip(1 - y * 1.6, 0, 1)
    base = base * (1 - moss[..., None] * 0.6) + np.array([0.20, 0.28, 0.11]) * moss[..., None] * 0.6
    rough = 0.78 + 0.15 * fib
    return base, None, h, rough


def paint_culm(n=512, seed=31):
    y = np.linspace(0, 1, n, endpoint=False)[:, None] * np.ones((1, n))
    x = np.linspace(0, 1, n, endpoint=False)[None, :] * np.ones((n, 1))
    fib = _fbm(n, seed)
    streak = 0.5 + 0.5 * np.sin(x * 2 * math.pi * 40 + fib * 4)
    # vertical gradient: v=0 bottom deep green, v=1 top sunlit yellow-green
    g0 = np.array([0.22, 0.40, 0.13]); g1 = np.array([0.62, 0.66, 0.24])
    base = g0 * (1 - y[..., None]) + g1 * y[..., None]
    base *= (0.9 + 0.12 * streak + 0.08 * fib)[..., None]
    # node band near v = 0 (tile repeats per segment) : pale ring + darker line
    dv = np.minimum(y, 1 - y)
    ring = np.clip(1 - dv / 0.06, 0, 1)
    line = np.clip(1 - np.abs(dv - 0.0) / 0.012, 0, 1)
    base = base * (1 - 0.45 * ring[..., None]) + np.array([0.70, 0.70, 0.46]) * 0.45 * ring[..., None]
    base *= (1 - 0.25 * line)[..., None]
    h = 0.3 * fib + 0.15 * streak + 0.9 * ring
    rough = 0.36 + 0.12 * fib + 0.25 * ring
    return base, None, h, rough


def generate(outdir, n=512):
    rgb, a, h, r = paint_momiji(n)
    _write(outdir, "momiji_spray", rgb, a, h, r, 6.0)
    rgb, a, h, r = paint_bamboo_spray(n)
    _write(outdir, "bamboo_spray", rgb, a, h, r, 6.0)
    rgb, a, h, r = paint_momiji_bark(n)
    _write(outdir, "momiji_bark", rgb, a, h, r, 10.0)
    rgb, a, h, r = paint_culm(n)
    _write(outdir, "culm", rgb, a, h, r, 8.0)


if __name__ == "__main__":
    import sys
    generate(sys.argv[1] if len(sys.argv) > 1 else "/tmp/f010t/tex")
    print("ok")
