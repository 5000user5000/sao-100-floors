"""Floor 027 《龍眠溪谷與隆貝爾》 — procedural PBR textures (PIL only, deterministic).

Each material family gets a tileable set:
  basecolor (sRGB), normal (tangent space, +Y = glTF), orm (R=AO, G=roughness, B=metallic)
plus optional emissive. Height fields drive the normal maps (Sobel), so the
stonework, planks, roof tiles and snow crust read with real depth in Three.js
MeshStandardMaterial.

Run standalone to dump the texture library:
  python3 f027_textures.py /tmp/f27tex [size]
"""
import math
import os
import random

from PIL import Image, ImageDraw, ImageFilter

TAU = math.tau


# ---------------------------------------------------------------- noise ----
def _hash(ix, iy, seed):
    h = (ix * 374761393 + iy * 668265263 + seed * 1442695040888963407) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    h ^= h >> 16
    return h / 0xFFFFFFFF


def _smooth(t):
    return t * t * (3 - 2 * t)


def value_noise(u, v, period, seed):
    """Tileable value noise; u,v in [0,1); lattice period cells."""
    x = u * period
    y = v * period
    ix = int(math.floor(x))
    iy = int(math.floor(y))
    fx = _smooth(x - ix)
    fy = _smooth(y - iy)
    x0 = ix % period
    y0 = iy % period
    x1 = (ix + 1) % period
    y1 = (iy + 1) % period
    a = _hash(x0, y0, seed)
    b = _hash(x1, y0, seed)
    c = _hash(x0, y1, seed)
    d = _hash(x1, y1, seed)
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def fbm(u, v, period, seed, octaves=4, gain=0.5):
    amp = 1.0
    tot = 0.0
    norm = 0.0
    p = period
    for o in range(octaves):
        tot += amp * value_noise(u, v, p, seed + o * 17)
        norm += amp
        amp *= gain
        p *= 2
    return tot / norm


def clamp(x, a=0.0, b=1.0):
    return a if x < a else b if x > b else x


def lerp(a, b, t):
    return a + (b - a) * t


def mix(c1, c2, t):
    return tuple(lerp(c1[i], c2[i], t) for i in range(3))


def shade(c, k):
    return tuple(clamp(v * k, 0, 255) for v in c)


# --------------------------------------------------------- height -> maps ----
def normal_from_height(h, size, strength=2.0):
    """h: list of rows (0..1). Returns RGB normal image, glTF convention."""
    img = Image.new("RGB", (size, size))
    px = img.load()
    for y in range(size):
        ym = (y - 1) % size
        yp = (y + 1) % size
        row_m = h[ym]
        row = h[y]
        row_p = h[yp]
        for x in range(size):
            xm = (x - 1) % size
            xp = (x + 1) % size
            dx = (row_m[xp] + 2 * row[xp] + row_p[xp]) - (row_m[xm] + 2 * row[xm] + row_p[xm])
            dy = (row_p[xm] + 2 * row_p[x] + row_p[xp]) - (row_m[xm] + 2 * row_m[x] + row_m[xp])
            nx = -dx * strength
            # image row y grows downward == -V in glTF tangent space; +Y green points up (+V)
            ny = dy * strength
            nz = 1.0
            l = math.sqrt(nx * nx + ny * ny + nz * nz)
            px[x, y] = (int(clamp(nx / l * 0.5 + 0.5) * 255), int(clamp(ny / l * 0.5 + 0.5) * 255), int(clamp(nz / l * 0.5 + 0.5) * 255))
    return img


def _img(size, fn, mode="RGB"):
    img = Image.new(mode, (size, size))
    px = img.load()
    for y in range(size):
        v = (y + 0.5) / size
        for x in range(size):
            u = (x + 0.5) / size
            px[x, y] = fn(u, v)
    return img


# ------------------------------------------------------------- families ----
def tex_plaster(size, seed=1):
    base = (176, 190, 178)
    H = []
    col = []
    rough = []
    ao = []
    for y in range(size):
        v = (y + 0.5) / size
        hr, cr, rr, ar = [], [], [], []
        for x in range(size):
            u = (x + 0.5) / size
            n = fbm(u, v, 6, seed, 5)
            grain = fbm(u, v, 48, seed + 3, 2)
            h = 0.55 + (n - 0.5) * 0.25 + (grain - 0.5) * 0.12
            c = shade(base, 0.86 + n * 0.22 + (grain - 0.5) * 0.08)
            # damp / moss low band (bottom of texture ~ low wall when mapped)
            moss = fbm(u, v, 5, seed + 9, 3)
            if v > 0.72 and moss > 0.5:
                k = clamp((v - 0.72) / 0.28) * clamp((moss - 0.5) * 4)
                c = mix(c, (62, 86, 60), k * 0.7)
                h -= k * 0.05
            # hairline cracks
            cr_n = fbm(u * 1.0, v, 9, seed + 21, 3)
            crack = abs(cr_n - 0.5)
            if crack < 0.012:
                k = 1 - crack / 0.012
                c = shade(c, 1 - 0.35 * k)
                h -= 0.18 * k
            # rain streaks
            st = value_noise(u, 0.0, 40, seed + 5)
            if st > 0.8:
                c = shade(c, 0.93)
            hr.append(h)
            cr.append(tuple(int(q) for q in c))
            rr.append(int(clamp(0.9 + (grain - 0.5) * 0.1) * 255))
            ar.append(int(clamp(0.75 + h * 0.25) * 255))
        H.append(hr)
        col.append(cr)
        rough.append(rr)
        ao.append(ar)
    return _pack(size, H, col, rough, ao, None, 3.0)


def _courses(u, v, rows, cols, seed, jitter=0.06):
    """Running-bond masonry. Returns (block_id_rand, edge_dist 0..0.5, mortar flag)."""
    fy = v * rows
    r = int(fy)
    ly = fy - r
    off = 0.5 if r % 2 else 0.0
    fx = u * cols + off
    c = int(math.floor(fx))
    lx = fx - c
    edge = min(lx, 1 - lx, ly * cols / rows, (1 - ly) * cols / rows)
    rnd = _hash(c % cols, r % rows, seed)
    return rnd, edge, lx, ly


def tex_stone(size, seed=2, rows=6, cols=4, base=(84, 100, 96), mortar=(46, 54, 52), mossy=True):
    H, col, rough, ao = [], [], [], []
    for y in range(size):
        v = (y + 0.5) / size
        hr, cr, rr, ar = [], [], [], []
        for x in range(size):
            u = (x + 0.5) / size
            rnd, edge, lx, ly = _courses(u, v, rows, cols, seed)
            n = fbm(u, v, 16, seed + 4, 4)
            mw = 0.045
            if edge < mw:
                k = edge / mw
                h = 0.18 + 0.12 * k
                c = shade(mortar, 0.85 + n * 0.3)
                rg = 0.95
            else:
                bev = clamp((edge - mw) / 0.08)
                h = 0.55 + 0.25 * bev + (rnd - 0.5) * 0.12 + (n - 0.5) * 0.14
                c = shade(base, 0.78 + rnd * 0.4 + (n - 0.5) * 0.18)
                # cool/warm variation per block
                tint = _hash(int(rnd * 1000), 7, seed)
                c = mix(c, (96, 104, 112), tint * 0.25)
                rg = 0.82 + (n - 0.5) * 0.1
            if mossy:
                m = fbm(u, v, 4, seed + 31, 3)
                if m > 0.58 and v > 0.35:
                    k = clamp((m - 0.58) * 3) * 0.55
                    c = mix(c, (70, 92, 62), k)
            hr.append(h)
            cr.append(tuple(int(q) for q in c))
            rr.append(int(clamp(rg) * 255))
            ar.append(int(clamp(0.45 + h * 0.55) * 255))
        H.append(hr)
        col.append(cr)
        rough.append(rr)
        ao.append(ar)
    return _pack(size, H, col, rough, ao, None, 3.2)


def tex_timber(size, seed=3, base=(74, 50, 30), planks=0):
    H, col, rough, ao = [], [], [], []
    for y in range(size):
        v = (y + 0.5) / size
        hr, cr, rr, ar = [], [], [], []
        for x in range(size):
            u = (x + 0.5) / size
            # grain along U, warped by noise
            warp = fbm(u, v, 3, seed + 2, 3) * 0.08
            g = math.sin((v + warp) * TAU * 22) * 0.5 + 0.5
            g = g ** 1.6
            fine = fbm(u * 0.3, v, 40, seed + 6, 2)
            n = fbm(u, v, 5, seed, 3)
            h = 0.6 - g * 0.18 + (fine - 0.5) * 0.08
            c = shade(base, 0.72 + (1 - g) * 0.42 + (n - 0.5) * 0.16)
            # knots
            for kx, ky in ((0.23, 0.31), (0.71, 0.66), (0.48, 0.9)):
                dx = (u - kx + 0.5) % 1 - 0.5
                dy = ((v - ky + 0.5) % 1 - 0.5) * 2.2
                d = math.sqrt(dx * dx + dy * dy)
                if d < 0.06:
                    ring = math.sin(d * 260) * 0.5 + 0.5
                    c = shade(c, 0.55 + ring * 0.3)
                    h -= 0.08
            if planks:
                fy = v * planks
                ly = fy - int(fy)
                e = min(ly, 1 - ly)
                if e < 0.025:
                    k = 1 - e / 0.025
                    c = shade(c, 1 - 0.55 * k)
                    h -= 0.35 * k
                # plank tone variation
                pr = _hash(int(fy), 3, seed)
                c = shade(c, 0.88 + pr * 0.24)
            # weathering grey
            wth = fbm(u, v, 3, seed + 44, 3)
            if wth > 0.6:
                c = mix(c, (118, 112, 104), (wth - 0.6) * 0.9)
            hr.append(h)
            cr.append(tuple(int(q) for q in c))
            rr.append(int(clamp(0.78 + g * 0.1) * 255))
            ar.append(int(clamp(0.5 + h * 0.5) * 255))
        H.append(hr)
        col.append(cr)
        rough.append(rr)
        ao.append(ar)
    return _pack(size, H, col, rough, ao, None, 2.6)


def tex_bark(size, seed=4):
    H, col, rough, ao = [], [], [], []
    base = (70, 52, 38)
    for y in range(size):
        v = (y + 0.5) / size
        hr, cr, rr, ar = [], [], [], []
        for x in range(size):
            u = (x + 0.5) / size
            warp = fbm(u, v * 0.25, 4, seed, 3) * 0.12
            ridge = abs(math.sin((u + warp) * TAU * 9))
            n = fbm(u, v, 12, seed + 3, 4)
            h = 0.3 + ridge * 0.55 + (n - 0.5) * 0.15
            c = shade(base, 0.6 + ridge * 0.55 + (n - 0.5) * 0.2)
            hr.append(h)
            cr.append(tuple(int(q) for q in c))
            rr.append(int(0.92 * 255))
            ar.append(int(clamp(0.4 + h * 0.6) * 255))
        H.append(hr)
        col.append(cr)
        rough.append(rr)
        ao.append(ar)
    return _pack(size, H, col, rough, ao, None, 3.0)


def tex_roof(size, seed=5, rows=10, cols=8, base=(30, 58, 70)):
    """Overlapping scalloped slate/ceramic tiles, dark blue-teal, with moss."""
    H, col, rough, ao = [], [], [], []
    for y in range(size):
        v = (y + 0.5) / size
        hr, cr, rr, ar = [], [], [], []
        for x in range(size):
            u = (x + 0.5) / size
            fy = v * rows
            r = int(fy)
            ly = fy - r
            off = 0.5 if r % 2 else 0.0
            fx = u * cols + off
            cidx = int(math.floor(fx))
            lx = fx - cidx
            rnd = _hash(cidx % cols, r % rows, seed)
            n = fbm(u, v, 24, seed + 2, 3)
            # scallop: rounded bottom edge of each tile
            cx = lx - 0.5
            bottom = 0.78 + 0.2 * math.cos(cx * math.pi)
            side = min(lx, 1 - lx)
            if ly > bottom or side < 0.035:
                h = 0.15
                c = shade(base, 0.35)
                rg = 0.7
            else:
                dome = math.sin(lx * math.pi) ** 0.5
                h = 0.45 + 0.35 * dome + ly * 0.12 + (rnd - 0.5) * 0.06
                c = shade(base, 0.75 + rnd * 0.45 + (n - 0.5) * 0.15 + dome * 0.12)
                # frosty sheen highlight near lower edge
                if ly > bottom - 0.12:
                    c = mix(c, (150, 180, 190), 0.18)
                rg = 0.46 + (n - 0.5) * 0.12
            m = fbm(u, v, 5, seed + 13, 3)
            if m > 0.62:
                c = mix(c, (62, 84, 58), clamp((m - 0.62) * 2.5) * 0.6)
                rg = 0.85
            hr.append(h)
            cr.append(tuple(int(q) for q in c))
            rr.append(int(clamp(rg) * 255))
            ar.append(int(clamp(0.4 + h * 0.6) * 255))
        H.append(hr)
        col.append(cr)
        rough.append(rr)
        ao.append(ar)
    return _pack(size, H, col, rough, ao, None, 3.4)


def tex_snow(size, seed=6):
    H, col, rough, ao = [], [], [], []
    rnd = random.Random(seed)
    sparkle = set((rnd.randrange(size), rnd.randrange(size)) for _ in range(size * size // 900))
    for y in range(size):
        v = (y + 0.5) / size
        hr, cr, rr, ar = [], [], [], []
        for x in range(size):
            u = (x + 0.5) / size
            drift = fbm(u, v, 3, seed, 4)
            crust = fbm(u, v, 18, seed + 5, 3)
            h = 0.5 + (drift - 0.5) * 0.5 + (crust - 0.5) * 0.18
            c = mix((214, 226, 236), (246, 250, 252), clamp(drift * 0.8 + crust * 0.3))
            # blue shadow in troughs
            c = mix((176, 196, 216), c, clamp(0.35 + h * 0.7))
            if (x, y) in sparkle:
                c = (255, 255, 255)
            hr.append(h)
            cr.append(tuple(int(q) for q in c))
            rr.append(int(clamp(0.62 + (crust - 0.5) * 0.25) * 255))
            ar.append(int(clamp(0.8 + h * 0.2) * 255))
        H.append(hr)
        col.append(cr)
        rough.append(rr)
        ao.append(ar)
    return _pack(size, H, col, rough, ao, None, 1.6)


def tex_iron(size, seed=7):
    H, col, rough, met = [], [], [], []
    base = (38, 44, 50)
    for y in range(size):
        v = (y + 0.5) / size
        hr, cr, rr, mr = [], [], [], []
        for x in range(size):
            u = (x + 0.5) / size
            n = fbm(u, v, 10, seed, 4)
            pit = fbm(u, v, 36, seed + 8, 2)
            h = 0.5 + (n - 0.5) * 0.2 + (pit - 0.5) * 0.12
            c = shade(base, 0.8 + n * 0.4)
            rust = fbm(u, v, 6, seed + 15, 3)
            m = 0.85
            rg = 0.42 + (pit - 0.5) * 0.2
            if rust > 0.66:
                k = clamp((rust - 0.66) * 4)
                c = mix(c, (92, 58, 36), k * 0.7)
                m = 0.85 - k * 0.7
                rg = rg + k * 0.4
            # frost specks
            fr = fbm(u, v, 20, seed + 27, 2)
            if fr > 0.72:
                c = mix(c, (200, 214, 224), (fr - 0.72) * 2.2)
                rg = 0.6
            hr.append(h)
            cr.append(tuple(int(q) for q in c))
            rr.append(int(clamp(rg) * 255))
            mr.append(int(clamp(m) * 255))
        H.append(hr)
        col.append(cr)
        rough.append(rr)
        met.append(mr)
    return _pack(size, H, col, rough, [230] * 0 or [[230] * size for _ in range(size)], met, 2.0)


def tex_canvas(size, seed=8, base=(150, 168, 158), stripe=(92, 120, 116)):
    H, col, rough, ao = [], [], [], []
    for y in range(size):
        v = (y + 0.5) / size
        hr, cr, rr, ar = [], [], [], []
        for x in range(size):
            u = (x + 0.5) / size
            weave = (math.sin(u * TAU * size / 6) * math.sin(v * TAU * size / 6)) * 0.5 + 0.5
            n = fbm(u, v, 5, seed, 3)
            sag = math.sin(v * math.pi) * 0.05
            h = 0.5 + (weave - 0.5) * 0.15 + sag
            band = int(u * 8) % 2
            c = stripe if band else base
            c = shade(c, 0.9 + n * 0.18 + (weave - 0.5) * 0.06)
            # snow dusting toward top edge
            if v < 0.12:
                c = mix(c, (232, 240, 246), (0.12 - v) / 0.12 * 0.6)
            hr.append(h)
            cr.append(tuple(int(q) for q in c))
            rr.append(int(0.9 * 255))
            ar.append(int(clamp(0.8 + weave * 0.2) * 255))
        H.append(hr)
        col.append(cr)
        rough.append(rr)
        ao.append(ar)
    return _pack(size, H, col, rough, ao, None, 1.4)


def tex_needles(size, seed=9):
    """Snow-dusted pine needle clusters (used on foliage cards / blobs)."""
    img = Image.new("RGB", (size, size), (26, 48, 40))
    hgt = Image.new("L", (size, size), 70)
    d = ImageDraw.Draw(img)
    dh = ImageDraw.Draw(hgt)
    rnd = random.Random(seed)
    for i in range(int(size * 5.5)):
        x = rnd.uniform(0, size)
        y = rnd.uniform(0, size)
        a = rnd.uniform(-0.9, 0.9) + (math.pi / 2 if rnd.random() < 0.5 else 0)
        L = rnd.uniform(size * 0.025, size * 0.07)
        w = max(1, int(size * 0.006))
        g = rnd.randint(0, 40)
        col = (24 + g // 3, 52 + g, 40 + g // 2)
        snowy = rnd.random() < 0.28
        if snowy:
            col = (200 + rnd.randint(0, 40), 214 + rnd.randint(0, 30), 224 + rnd.randint(0, 25))
        for ox in (-size, 0, size):
            for oy in (-size, 0, size):
                x2 = x + math.cos(a) * L + ox
                y2 = y + math.sin(a) * L + oy
                d.line([(x + ox, y + oy), (x2, y2)], fill=col, width=w)
                dh.line([(x + ox, y + oy), (x2, y2)], fill=200 if snowy else 150, width=w)
    img = img.filter(ImageFilter.SMOOTH)
    H = [[hgt.getpixel((x, y)) / 255 for x in range(size)] for y in range(size)]
    col = [[img.getpixel((x, y)) for x in range(size)] for y in range(size)]
    rough = [[int(0.8 * 255)] * size for _ in range(size)]
    ao = [[int(clamp(0.55 + H[y][x] * 0.45) * 255) for x in range(size)] for y in range(size)]
    return _pack(size, H, col, rough, ao, None, 2.2)


def tex_glow(size, seed=10, warm=(255, 184, 96), frame=(52, 34, 20), panes=(2, 3)):
    """Warm window / lantern glass with wooden muntins; used as basecolor + emissive."""
    img = Image.new("RGB", (size, size))
    px = img.load()
    for y in range(size):
        v = (y + 0.5) / size
        for x in range(size):
            u = (x + 0.5) / size
            gx = (u * panes[0]) % 1
            gy = (v * panes[1]) % 1
            edge = min(u, 1 - u, v, 1 - v)
            munt = min(gx, 1 - gx, gy, 1 - gy)
            n = fbm(u, v, 6, seed, 3)
            c = shade(warm, 0.75 + 0.35 * (1 - v) + (n - 0.5) * 0.2)
            if munt < 0.045 or edge < 0.05:
                c = frame
            px[x, y] = tuple(int(q) for q in c)
    return img


def tex_rock(size, seed=11):
    return tex_stone(size, seed=seed, rows=1, cols=1, base=(78, 96, 92), mortar=(70, 86, 82), mossy=True) if False else _rock(size, seed)


def _rock(size, seed):
    H, col, rough, ao = [], [], [], []
    base = (80, 98, 94)
    for y in range(size):
        v = (y + 0.5) / size
        hr, cr, rr, ar = [], [], [], []
        for x in range(size):
            u = (x + 0.5) / size
            n = fbm(u, v, 5, seed, 5)
            rid = 1 - abs(fbm(u, v, 7, seed + 6, 4) * 2 - 1)  # ridged cracks
            grain = fbm(u, v, 40, seed + 2, 2)
            h = 0.4 + n * 0.4 + (grain - 0.5) * 0.1 - (1 - rid) * 0.0
            crack = clamp((0.08 - rid) / 0.08) if rid < 0.08 else 0
            h -= crack * 0.35
            c = shade(base, 0.72 + n * 0.45 + (grain - 0.5) * 0.12)
            c = shade(c, 1 - crack * 0.45)
            m = fbm(u, v, 4, seed + 19, 3)
            if m > 0.55:
                c = mix(c, (66, 90, 60), clamp((m - 0.55) * 2.2) * 0.5)
            hr.append(h)
            cr.append(tuple(int(q) for q in c))
            rr.append(int(clamp(0.86 + (grain - 0.5) * 0.1) * 255))
            ar.append(int(clamp(0.5 + h * 0.5) * 255))
        H.append(hr)
        col.append(cr)
        rough.append(rr)
        ao.append(ar)
    return _pack(size, H, col, rough, ao, None, 3.0)


def tex_goods(size, seed=12):
    """Market goods atlas: 4 quadrants — sacks, ceramic jars, dried herbs, cloth bolts."""
    img = Image.new("RGB", (size, size))
    px = img.load()
    hgt = [[0.5] * size for _ in range(size)]
    for y in range(size):
        v = (y + 0.5) / size
        for x in range(size):
            u = (x + 0.5) / size
            q = (1 if u >= 0.5 else 0) + (2 if v >= 0.5 else 0)
            lu = (u * 2) % 1
            lv = (v * 2) % 1
            n = fbm(u, v, 12, seed, 3)
            if q == 0:
                c = shade((150, 132, 96), 0.85 + n * 0.3)
                weave = math.sin(lu * TAU * 30) * math.sin(lv * TAU * 30)
                c = shade(c, 1 + weave * 0.05)
                hgt[y][x] = 0.5 + weave * 0.08
            elif q == 1:
                c = shade((92, 110, 118), 0.8 + n * 0.35)
                band = math.sin(lv * TAU * 4) * 0.5 + 0.5
                c = mix(c, (60, 80, 96), band * 0.3)
                hgt[y][x] = 0.5 + band * 0.1
            elif q == 2:
                c = shade((96, 104, 62), 0.8 + n * 0.4)
                st = value_noise(lu, lv, 24, seed + 3)
                if st > 0.6:
                    c = mix(c, (130, 120, 70), 0.5)
                hgt[y][x] = 0.45 + st * 0.2
            else:
                band = int(lv * 6) % 3
                c = [(120, 60, 52), (70, 90, 110), (160, 150, 120)][band]
                c = shade(c, 0.88 + n * 0.22)
                hgt[y][x] = 0.5
            px[x, y] = tuple(int(t) for t in c)
    col = [[px[x, y] for x in range(size)] for y in range(size)]
    rough = [[int(0.8 * 255)] * size for _ in range(size)]
    ao = [[220] * size for _ in range(size)]
    return _pack(size, hgt, col, rough, ao, None, 1.5)



# ------------------------------------------- round 2: landmarks & boss ----
def tex_brass(size, seed=31):
    """Aged brass / copper pipe metal: warm gold, patina streaks, fine scratches."""
    H, col, rough, met = [], [], [], []
    base = (176, 132, 62)
    for y in range(size):
        v = (y + 0.5) / size
        hr, cr, rr, mr = [], [], [], []
        for x in range(size):
            u = (x + 0.5) / size
            n = fbm(u, v, 6, seed, 4)
            streak = value_noise(u, v * 0.15, 60, seed + 3)
            scratch = abs(math.sin((v * 0.7 + u * 0.05) * TAU * 40 + fbm(u, v, 8, seed + 5, 2) * 3))
            h = 0.55 + (n - 0.5) * 0.12 - (0.06 if scratch > 0.97 else 0)
            c = shade(base, 0.82 + n * 0.3 + (streak - 0.5) * 0.12)
            rg = 0.32 + (n - 0.5) * 0.15
            m = 0.95
            pat = fbm(u, v, 4, seed + 11, 4)
            if pat > 0.6:
                k = clamp((pat - 0.6) * 3.2)
                c = mix(c, (72, 128, 112), k * 0.75)
                m = 0.95 - k * 0.55
                rg = rg + k * 0.4
                h -= k * 0.04
            hr.append(h); cr.append(tuple(int(q) for q in c)); rr.append(int(clamp(rg) * 255)); mr.append(int(clamp(m) * 255))
        H.append(hr); col.append(cr); rough.append(rr); met.append(mr)
    ao = [[int(clamp(0.7 + H[y][x] * 0.3) * 255) for x in range(size)] for y in range(size)]
    return _pack(size, H, col, rough, ao, met, 1.6)


def tex_ancient(size, seed=32):
    """Weathered megalithic stone: big blocks, eroded edges, carved fluting grooves, lichen."""
    H, col, rough, ao = [], [], [], []
    base = (112, 116, 112)
    rows, cols = 4, 2
    for y in range(size):
        v = (y + 0.5) / size
        hr, cr, rr, ar = [], [], [], []
        for x in range(size):
            u = (x + 0.5) / size
            rnd, edge, lx, ly = _courses(u, v, rows, cols, seed)
            n = fbm(u, v, 8, seed + 4, 5)
            grain = fbm(u, v, 36, seed + 2, 2)
            mw = 0.03
            if edge < mw:
                k = edge / mw
                h = 0.25 + 0.15 * k
                c = shade((58, 60, 58), 0.85 + n * 0.3)
            else:
                bev = clamp((edge - mw) / 0.06)
                h = 0.55 + 0.18 * bev + (rnd - 0.5) * 0.08 + (n - 0.5) * 0.22 + (grain - 0.5) * 0.08
                c = shade(base, 0.8 + rnd * 0.25 + (n - 0.5) * 0.25)
            fl = math.sin(u * TAU * 8)
            h += fl * 0.07
            c = shade(c, 1 + fl * 0.05)
            pit = fbm(u, v, 20, seed + 17, 3)
            if pit > 0.68:
                k = clamp((pit - 0.68) * 4)
                h -= k * 0.15
                c = shade(c, 1 - k * 0.2)
            li = fbm(u, v, 5, seed + 23, 3)
            if li > 0.57:
                k = clamp((li - 0.57) * 2.5) * 0.55
                c = mix(c, (118, 124, 78) if li < 0.66 else (70, 96, 64), k)
            hr.append(h); cr.append(tuple(int(q) for q in c)); rr.append(int(clamp(0.88 + (grain - 0.5) * 0.08) * 255))
            ar.append(int(clamp(0.45 + h * 0.55) * 255))
        H.append(hr); col.append(cr); rough.append(rr); ao.append(ar)
    return _pack(size, H, col, rough, ao, None, 3.0)


def tex_granite(size, seed=33):
    """Dark jagged granite plates for the boss: angular facets, cracks, frost in crevices."""
    H, col, rough, ao = [], [], [], []
    base = (78, 82, 88)
    cells = 5
    pts = {}
    for j in range(cells):
        for i in range(cells):
            pts[(i, j)] = ((i + 0.2 + 0.6 * _hash(i, j, seed)) / cells, (j + 0.2 + 0.6 * _hash(i, j, seed + 1)) / cells)
    for y in range(size):
        v = (y + 0.5) / size
        hr, cr, rr, ar = [], [], [], []
        for x in range(size):
            u = (x + 0.5) / size
            ci, cj = int(u * cells), int(v * cells)
            d1, d2, best = 9, 9, None
            for dj in (-1, 0, 1):
                for di in (-1, 0, 1):
                    ii, jj = (ci + di) % cells, (cj + dj) % cells
                    px_, py_ = pts[(ii, jj)]
                    px_ += (ci + di) - ii
                    py_ += (cj + dj) - jj
                    d = math.hypot(u - px_, v - py_)
                    if d < d1:
                        d2 = d1; d1 = d; best = (ii, jj)
                    elif d < d2:
                        d2 = d
            edge = d2 - d1
            plate = _hash(best[0], best[1], seed + 7)
            n = fbm(u, v, 10, seed + 3, 4)
            speck = _hash(x, y, seed + 9)
            crack = clamp((0.035 - edge) / 0.035) if edge < 0.035 else 0.0
            h = 0.45 + plate * 0.3 + (n - 0.5) * 0.15 - crack * 0.4
            c = shade(base, 0.75 + plate * 0.45 + (n - 0.5) * 0.2 + (speck - 0.5) * 0.12)
            c = shade(c, 1 - crack * 0.55)
            frost = fbm(u, v, 6, seed + 21, 3)
            if frost > 0.62 or (crack > 0.3 and frost > 0.5):
                k = clamp((frost - 0.62) * 3) * 0.6 + crack * 0.2
                c = mix(c, (196, 214, 226), clamp(k))
            hr.append(h); cr.append(tuple(int(q) for q in c)); rr.append(int(clamp(0.8 + (n - 0.5) * 0.12 - (0.25 if frost > 0.62 else 0)) * 255))
            ar.append(int(clamp(0.45 + h * 0.55) * 255))
        H.append(hr); col.append(cr); rough.append(rr); ao.append(ar)
    return _pack(size, H, col, rough, ao, None, 3.2)


def tex_crystal(size, seed=34):
    """Pale frost crystal: faceted blue-white, internal striations."""
    H, col, rough, met = [], [], [], []
    cells = 6
    for y in range(size):
        v = (y + 0.5) / size
        hr, cr, rr, mr = [], [], [], []
        for x in range(size):
            u = (x + 0.5) / size
            fu = (u * cells) % 1
            fv = (v * cells * 0.5 + (int(u * cells) % 2) * 0.5) % 1
            facet = abs(fu - 0.5) + abs(fv - 0.5)
            stri = math.sin((u * 0.3 + v) * TAU * 30) * 0.5 + 0.5
            n = fbm(u, v, 8, seed, 3)
            h = 0.5 + (0.5 - facet) * 0.3 + (stri - 0.5) * 0.05
            c = mix((120, 176, 210), (214, 238, 250), clamp(0.3 + (0.5 - facet) * 0.9 + n * 0.3))
            hr.append(h); cr.append(tuple(int(q) for q in c)); rr.append(int(clamp(0.12 + n * 0.15) * 255)); mr.append(int(0.05 * 255))
        H.append(hr); col.append(cr); rough.append(rr); met.append(mr)
    ao = [[235] * size for _ in range(size)]
    return _pack(size, H, col, rough, ao, met, 1.8)


def _crack_field(u, v, seed):
    r = 1 - abs(fbm(u, v, 4, seed, 4) * 2 - 1)
    r2 = 1 - abs(fbm(u * 1.0, v, 7, seed + 5, 3) * 2 - 1)
    return min(r, r2 * 1.3)


def tex_rune_cracks(size, seed=35):
    """Emissive map: dark stone with faint cyan glowing cracks (pillar)."""
    img = Image.new("RGB", (size, size))
    px = img.load()
    for y in range(size):
        v = (y + 0.5) / size
        for x in range(size):
            u = (x + 0.5) / size
            d = _crack_field(u, v, seed)
            g = clamp((0.07 - d) / 0.07) if d < 0.07 else 0.0
            g = g ** 1.5
            halo = clamp((0.14 - d) / 0.14) * 0.25 if d < 0.14 else 0
            k = clamp(g + halo)
            c = mix((4, 8, 12), (90, 220, 255), k)
            px[x, y] = tuple(int(q) for q in c)
    return img


def tex_eye(size, seed=36):
    """Emissive map: single glowing eye - amber iris, vertical slit pupil, radial fibres."""
    img = Image.new("RGB", (size, size))
    px = img.load()
    for y in range(size):
        v = (y + 0.5) / size - 0.5
        for x in range(size):
            u = (x + 0.5) / size - 0.5
            r = math.hypot(u, v) * 2
            a = math.atan2(v, u)
            n = fbm((u + 0.5), (v + 0.5), 6, seed, 3)
            iris = clamp(1 - r)
            c = mix((120, 40, 8), (255, 170, 50), iris ** 0.7)
            fib = math.sin(a * 28 + n * 4) * 0.5 + 0.5
            c = shade(c, 0.85 + fib * 0.3)
            if 0.82 < r < 0.95:
                c = shade(c, 0.55)
            slit = (abs(u) / 0.07) ** 2 + (abs(v) / 0.36) ** 2
            if slit < 1:
                c = (18, 6, 2)
            elif slit < 1.5:
                c = mix((255, 230, 150), c, (slit - 1) / 0.5)
            if r > 1.0:
                c = mix(c, (30, 14, 6), clamp((r - 1.0) * 4))
            px[x, y] = tuple(int(q) for q in c)
    return img


def tex_fire(size, seed=37):
    """Emissive map: brazier fire / beacon glow."""
    img = Image.new("RGB", (size, size))
    px = img.load()
    for y in range(size):
        v = (y + 0.5) / size
        for x in range(size):
            u = (x + 0.5) / size
            n = fbm(u, v, 5, seed, 4)
            flame = clamp((1 - v) * 0.6 + n * 0.7)
            c = mix((150, 40, 8), (255, 150, 40), flame)
            c = mix(c, (255, 236, 170), clamp((flame - 0.7) * 3))
            px[x, y] = tuple(int(q) for q in c)
    return img

def _pack(size, H, col, rough, ao, met, nstrength):
    bc = Image.new("RGB", (size, size))
    bc.putdata([col[y][x] for y in range(size) for x in range(size)])
    orm = Image.new("RGB", (size, size))
    orm.putdata([(ao[y][x], rough[y][x], met[y][x] if met else 0) for y in range(size) for x in range(size)])
    nm = normal_from_height(H, size, nstrength)
    return {"basecolor": bc, "normal": nm, "orm": orm}


def build_library(size=512):
    lib = {
        "plaster": tex_plaster(size),
        "stone": tex_stone(size),
        "timber": tex_timber(size),
        "planks": tex_timber(size, seed=13, base=(96, 70, 44), planks=6),
        "bark": tex_bark(size),
        "roof": tex_roof(size),
        "snow": tex_snow(size),
        "iron": tex_iron(size),
        "canvas": tex_canvas(size),
        "needles": tex_needles(size),
        "rock": tex_rock(size),
        "goods": tex_goods(size),
    }
    lib["glow"] = {"emissive": tex_glow(size)}
    lib["lantern"] = {"emissive": tex_glow(size, seed=21, panes=(3, 1))}
    lib.update({
        "brass": tex_brass(size),
        "ancient": tex_ancient(size),
        "granite": tex_granite(size),
        "crystal": tex_crystal(size),
    })
    lib["rune"] = {"emissive": tex_rune_cracks(size)}
    lib["eye"] = {"emissive": tex_eye(size)}
    lib["fire"] = {"emissive": tex_fire(size)}
    return lib


def save_library(lib, outdir):
    os.makedirs(outdir, exist_ok=True)
    paths = {}
    for fam, maps in lib.items():
        paths[fam] = {}
        for k, img in maps.items():
            p = os.path.join(outdir, f"{fam}_{k}.png")
            img.save(p, optimize=True)
            paths[fam][k] = p
    return paths


if __name__ == "__main__":
    import sys
    out = sys.argv[1] if len(sys.argv) > 1 else "/tmp/f27tex"
    size = int(sys.argv[2]) if len(sys.argv) > 2 else 512
    print(save_library(build_library(size), out))
