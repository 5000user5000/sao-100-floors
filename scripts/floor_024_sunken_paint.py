"""Surfaces of the sunken old town, painted with numpy only: one 2048 atlas of colour, height, roughness, metal and alpha.

Every region is seamless because the noise is shaped in the frequency domain. REGIONS gives pixels from the lower left."""
import numpy as np

SIZE = 2048
# name: x, y, width, height, pixels per metre
REGIONS = {
    "stone": (0, 0, 1024, 768, 256),
    "cobble": (1024, 0, 768, 768, 256),
    "weed": (1792, 0, 256, 768, 256),
    "wall": (0, 768, 1024, 512, 256),
    "wood": (1024, 768, 1024, 256, 256),
    "tile": (1024, 1024, 512, 512, 512),
    "brick": (1536, 1024, 256, 256, 256),
    "bronze": (1792, 1024, 256, 256, 256),
    "spray": (1536, 1280, 512, 256, 256),
    "bare": (0, 1280, 1024, 256, 256),
    "roof": (1024, 1536, 512, 512, 256),
    "silt": (0, 1536, 512, 512, 256),
    "rope": (512, 1536, 256, 64, 1024),
    "iron": (512, 1600, 128, 128, 256),
    "dark": (640, 1600, 128, 128, 256),
}
rng = np.random.default_rng(1866)


def rgb(*v):
    return np.array(v, float) / 255


def soft(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def field(h, w, size, slope=2.0, stretch=1.0):
    """Seamless noise from 0 to 1. `size` is the largest feature in pixels, `stretch` above 1 draws it out along x."""
    fy = np.fft.fftfreq(h)[:, None]
    fx = np.fft.fftfreq(w)[None] * stretch
    r = np.hypot(fx, fy) * size
    white = np.fft.fft2(rng.normal(size=(h, w)))
    out = np.real(np.fft.ifft2(white * np.where(r < .35, 0, 1 / (1 + r ** slope))))
    rank = np.quantile(out[::4, ::4], [.005, .995])
    return np.clip((out - rank[0]) / (rank[1] - rank[0]), 0, 1)


def cells(h, w, size, jitter=.9):
    """Distance to the nearest and second nearest scattered point in pixels, and a random value of the nearest."""
    ny, nx = max(1, round(h / size)), max(1, round(w / size))
    py, px = (.5 + jitter * (rng.random((ny, nx)) - .5)), (.5 + jitter * (rng.random((ny, nx)) - .5))
    tone = rng.random((ny, nx))
    y, x = np.mgrid[:h, :w]
    gy, gx = (y + .5) / h * ny, (x + .5) / w * nx
    iy, ix = gy.astype(int), gx.astype(int)
    best, second, kind = np.full((h, w), 1e9), np.full((h, w), 1e9), np.zeros((h, w))
    for j in (-1, 0, 1):
        for i in (-1, 0, 1):
            a, b = (iy + j) % ny, (ix + i) % nx
            d = np.hypot((iy + j + py[a, b] - gy) * h / ny, (ix + i + px[a, b] - gx) * w / nx)
            closer = d < best
            second = np.where(closer, best, np.minimum(second, d))
            kind = np.where(closer, tone[a, b], kind)
            best = np.where(closer, d, best)
    return best, second, kind


def blend(a, b, k):
    return a * (1 - k[:, :, None]) + b * k[:, :, None]


def shade(color, k):
    return color * k[:, :, None]


def lichen(h, w, size, amount):
    """Ragged round crusts in loose groups."""
    d, _, kind = cells(h, w, size)
    group = field(h, w, size * 7)
    edge = field(h, w, size * .5, 1.4)
    r = size * .62 * kind * soft(1 - amount - .15, 1 - amount + .2, group)
    return soft(0, size * .16, r - d * (.75 + .6 * edge)), kind


def stone(h, w):
    big, mid, fine, grit = field(h, w, 190), field(h, w, 60), field(h, w, 14, 1.5), field(h, w, 3, 1)
    c = blend(rgb(178, 162, 134) * np.ones((h, w, 3)), rgb(142, 134, 119), soft(.35, .7, big))
    c = blend(c, rgb(200, 182, 150), .75 * soft(.55, .85, mid))
    c = blend(c, rgb(110, 96, 76), .65 * soft(.6, .9, field(h, w, 110)))
    c = shade(c, .80 + .26 * fine + .16 * grit)
    pit = soft(.62, .8, field(h, w, 11, 2.4)) * soft(.35, .7, mid)
    c = shade(c, 1 - .4 * pit)
    crust, kind = lichen(h, w, 20, .34)
    c = blend(c, np.where((kind > .82)[:, :, None], rgb(176, 154, 88), rgb(212, 206, 188)), crust * .72)
    crust2, _ = lichen(h, w, 9, .3)
    c = blend(c, rgb(204, 200, 186), crust2 * .5)
    crack = soft(.028, .0, np.abs(field(h, w, 260, 1.9) - .5)) * soft(.5, .7, field(h, w, 120))
    c = shade(c, 1 - .4 * crack)
    return c, 5 * mid + 3.6 * fine + 1.1 * grit - 4.5 * pit - 4 * crack + 1.2 * crust, .9 - .05 * fine, 0


def rows_of(h, w, rows, across, wander, gap):
    """Courses of rounded stones: distance inside each stone in pixels, its own random numbers and local coordinates."""
    y, x = np.mgrid[:h, :w] + .5
    bend = field(h, w, 150)
    yy = (y + wander * (bend - .5)) % h
    inside, tone, tint = np.zeros((h, w)), np.zeros((h, w)), np.zeros((h, w))
    step = h / rows
    for k in range(rows):
        widths = rng.uniform(.72, 1.35, across)
        ends = np.concatenate([[0], np.cumsum(widths / widths.sum() * w)])
        shift = rng.uniform(0, w)
        row = (yy >= k * step) & (yy < (k + 1) * step)
        u, v = ((x + shift) % w)[row], yy[row] - k * step
        i = np.clip(np.searchsorted(ends, u, "right") - 1, 0, across - 1)
        half = (ends[i + 1] - ends[i]) / 2 - gap - rng.uniform(0, 2.5, across)[i]
        tall = step / 2 - gap - rng.uniform(0, 3, across)[i]
        dx, dy = np.abs(u - (ends[i] + ends[i + 1]) / 2), np.abs(v - step / 2 - rng.uniform(-2, 2, across)[i])
        r = np.minimum(half, tall) * rng.uniform(.45, .85, across)[i]
        outside = np.hypot(np.maximum(dx - half + r, 0), np.maximum(dy - tall + r, 0)) - r
        inside[row] = np.where(outside <= -r + 1e-6, np.minimum(half - dx, tall - dy), -outside)
        tone[row], tint[row] = rng.random(across)[i], rng.random(across)[i]
    return inside, tone, tint


def cobble(h, w):
    """The last value is the height of each stone, for the silt that covers the street's edge."""
    inside, tone, tint = rows_of(h, w, 12, 9, 26, 2.2)
    inside = inside + 5 * (field(h, w, 22) - .5)
    body = soft(-1, 3.5, inside)
    dome = np.sqrt(np.clip(inside / 24, 0, 1))
    grain, mid = field(h, w, 5, 1.1), field(h, w, 40)
    c = blend(rgb(158, 140, 112) * np.ones((h, w, 3)), rgb(124, 114, 98), tint)
    c = blend(c, rgb(178, 154, 116), .6 * soft(.7, 1, tint))
    c = shade(c, (.70 + .46 * tone) * (.72 + .3 * dome) * (.82 + .2 * grain + .16 * mid))
    crust, _ = lichen(h, w, 15, .22)
    c = blend(c, rgb(188, 184, 166), crust * .5)
    moss = soft(.45, .75, field(h, w, 130))
    joint = blend(shade(rgb(58, 50, 36) * np.ones((h, w, 3)), .7 + .6 * grain), shade(rgb(72, 74, 40) * np.ones((h, w, 3)), .65 + .7 * grain), moss)
    c = blend(joint, c, body)
    c = blend(c, rgb(84, 86, 50) * (.7 + .6 * grain[:, :, None]), .65 * moss * soft(16, 0, inside) * body)
    return c, 17 * dome * body + 2 * mid + 1.6 * grain, np.where(body > .5, .78, .95), 0, .15 + body * (.15 + .7 * tone) * (.6 + .4 * dome)


def bricks(h, w, rows, across):
    y, x = np.mgrid[:h, :w] + .5
    step, wide = h / rows, w / across
    k = (y / step).astype(int) % rows
    u = x + .5 * wide * (k % 2)
    i = (u / wide).astype(int) % across
    dx, dy = wide / 2 - np.abs(u % wide - wide / 2), step / 2 - np.abs(y % step - step / 2)
    d = np.minimum(dx, dy) + 1.6 * (field(h, w, 14) - .5)
    tone, tint = rng.random((rows, across))[k, i], rng.random((rows, across))[k, i]
    body = soft(1., 2.8, d)
    grain = field(h, w, 5, 1.1)
    c = blend(rgb(148, 100, 78) * np.ones((h, w, 3)), rgb(116, 76, 60), soft(.5, 1, tint))
    c = blend(c, rgb(170, 128, 100), soft(.4, 0, tint))
    c = shade(c, (.76 + .36 * tone) * (.8 + .34 * grain))
    mortar = shade(rgb(158, 144, 122) * np.ones((h, w, 3)), .7 + .4 * grain)
    return blend(mortar, c, body), 4 * body + 1.6 * grain + 1.5 * tone * body, .92, 0


def plaster_over(h, w, bare):
    """Lime plaster over brick. `bare` is the share that has come off."""
    under, low, _, _ = bricks(h, w, round(h / 256 * 13.5), round(w / 256 * 4))
    ragged = .62 * field(h, w, 170, 2.2) + .26 * field(h, w, 46, 2) + .12 * field(h, w, 10, 1.4)
    ragged = np.argsort(np.argsort(ragged[::2, ::2].ravel())).reshape(h // 2, w // 2) / (h * w / 4)
    ragged = ragged.repeat(2, 0).repeat(2, 1)
    ragged = ragged + .02 * (field(h, w, 6, 1) - .5)
    coat = soft(bare, bare + .012, ragged)
    under_coat = soft(bare - .035, bare - .025, ragged)
    grain, mid, big = field(h, w, 4, 1), field(h, w, 34), field(h, w, 150)
    streak = field(h, w, 36, 1.6, .12)
    c = blend(rgb(206, 190, 160) * np.ones((h, w, 3)), rgb(178, 158, 126), soft(.35, .8, big))
    c = blend(c, rgb(140, 120, 92), .55 * soft(.58, .92, streak))
    c = blend(c, rgb(216, 206, 184), .5 * soft(.6, .9, mid))
    c = shade(c, .86 + .14 * mid + .1 * grain)
    d, _, kind = cells(h, w, 21)
    dent = soft(5.5, 2., d / (.15 + kind) + 2.5 * field(h, w, 7, 1)) * soft(.5, .7, field(h, w, 90))
    c = shade(c, 1 - .24 * dent)
    crack = soft(.016, 0, np.abs(field(h, w, 130, 1.7) - .5)) * soft(.45, .65, field(h, w, 100))
    c = shade(c, 1 - .5 * crack)
    rim = soft(bare + .05, bare + .012, ragged)
    c = shade(c, 1 - .2 * rim)
    rough = shade(rgb(168, 146, 112) * np.ones((h, w, 3)), .72 + .4 * grain)
    out = blend(blend(under, rough, under_coat), c, coat)
    shadow = soft(bare - .06, bare - .03, ragged) * (1 - under_coat)
    out = shade(out, 1 - .35 * shadow)
    return out, low * (1 - under_coat) + under_coat * (5 + 1.5 * grain) + coat * (4.5 + 1.2 * mid + .8 * grain - 2.2 * dent - 2.5 * crack), .94, 0


def wood(h, w):
    """Four long boards of weathered timber, grain along x."""
    c, high = np.zeros((h, w, 3)), np.zeros((h, w))
    strip = h // 4
    for k, (light, dark) in enumerate([((146, 130, 106), (84, 68, 50)), ((128, 112, 90), (70, 56, 42)),
                                       ((156, 144, 124), (98, 84, 66)), ((118, 98, 74), (62, 48, 35))]):
        s = slice(k * strip, (k + 1) * strip)
        y, x = np.mgrid[:strip, :w]
        sweep = field(strip, w, 120, 2.2, 4)
        fiber, hair = field(strip, w, 9, 1.4, 28), field(strip, w, 3, 1, 20)
        ring = .5 + .5 * np.sin((y / strip * 9 + sweep * 5) * 2 * np.pi)
        knot = np.zeros((strip, w))
        for _ in range(5):
            cx, cy, r = rng.uniform(0, w), rng.uniform(10, strip - 10), rng.uniform(4, 8)
            dx = (x - cx + w / 2) % w - w / 2
            knot = np.maximum(knot, np.exp(-(dx / (r * 2.2)) ** 2 - ((y - cy) / r) ** 2))
        mix = np.clip(.10 + .34 * ring * fiber + .75 * (fiber - .42) + .9 * knot, 0, 1)
        split = soft(.74, .86, field(strip, w, 12, 1.7, 30))
        art = blend(rgb(*light) * np.ones((strip, w, 3)), rgb(*dark), mix)
        art = shade(art, (.84 + .26 * hair) * (1 - .62 * split))
        art = blend(shade(art, 1.16 * np.ones((strip, w))), rgb(172, 166, 150), .4 * soft(.5, .85, field(strip, w, 130, 2, 2.5)))
        c[s], high[s] = art, 5.5 * fiber + 2 * hair - 7 * split - 2 * knot
    return c, high, .88, 0


def clay(h, w):
    """Skin of single roof tiles: every tile takes its own window."""
    big, mid, fine = field(h, w, 200), field(h, w, 70), field(h, w, 9, 1.2)
    c = blend(rgb(146, 113, 89) * np.ones((h, w, 3)), rgb(116, 93, 79), soft(.35, .75, big))
    c = blend(c, rgb(154, 128, 104), .7 * soft(.6, .9, mid))
    c = blend(c, rgb(84, 72, 61), .75 * soft(.58, .85, field(h, w, 130)))
    c = shade(c, .80 + .34 * fine)
    crust, kind = lichen(h, w, 26, .26)
    c = blend(c, np.where((kind > .7)[:, :, None], rgb(152, 142, 98), rgb(170, 166, 148)), crust * .6)
    return c, 4 * mid + 3 * fine + 2 * crust, .88, 0


def roof(h, w):
    """Rows of round tiles for distant roofs, 2 x 2 m."""
    rows, across = 6, 8
    y, x = np.mgrid[:h, :w] + .5
    step, wide = h / rows, w / across
    k = (y / step).astype(int) % rows
    i = (x / wide).astype(int) % across
    lift = rng.uniform(-3, 3, (rows, across))[k, i]
    v = ((y + lift) % step) / step  # 0 at the lower edge
    round_ = np.abs(np.sin((x / wide) * np.pi)) ** .7
    skin, bump, _, _ = clay(h, w)
    tone = rng.random((rows, across))[k, i]
    c = shade(skin, (.74 + .42 * tone) * (.45 + .6 * round_) * np.where(v < .10, .5, 1) * (1.08 - .3 * v))
    moss = soft(.6, .8, field(h, w, 120)) * soft(1, .3, round_ * v)
    c = blend(c, rgb(82, 82, 46) * (.7 + .6 * field(h, w, 6, 1)[:, :, None]), .7 * moss)
    return c, 26 * round_ + 9 * (1 - v) * (v > .05) + .6 * bump, .9, 0


def bronze(h, w):
    big, fine = field(h, w, 70), field(h, w, 8, 1.3)
    drip = field(h, w, 60, 1.8, .3)
    green = np.clip(soft(.35, .65, big) * .8 + .4 * soft(.5, .8, drip), 0, 1)
    c = blend(rgb(112, 90, 62) * np.ones((h, w, 3)), rgb(118, 160, 138), green)
    c = blend(c, rgb(134, 92, 58), .7 * soft(.66, .86, field(h, w, 34)))
    return shade(c, .72 + .42 * fine), 3 * fine + 3 * green, .66 + .24 * green, .25 * (1 - green)


def silt(h, w):
    big, fine = field(h, w, 150), field(h, w, 8, 1.2)
    c = blend(rgb(104, 98, 74) * np.ones((h, w, 3)), rgb(70, 74, 46), soft(.35, .7, big))
    d, _, kind = cells(h, w, 20)
    pebble = soft(0, 2.5, 8.5 * kind - d) * (kind > .45)
    c = blend(shade(c, .72 + .45 * fine), rgb(124, 116, 96) * (.5 + .6 * kind[:, :, None]), pebble * .8)
    return c, 3 * fine + 5 * pebble * np.sqrt(np.clip(1 - d / 10, 0, 1)), .95, 0


def rope(h, w):
    y, x = np.mgrid[:h, :w] + .5
    twist = np.abs(np.sin((x / 32 + y / h * 2) * np.pi))
    fiber = field(h, w, 6, 1.2, 2)
    c = blend(rgb(92, 74, 48) * np.ones((h, w, 3)), rgb(178, 152, 110), soft(.1, .8, twist))
    return shade(c, .72 + .42 * fiber), 9 * twist + 2 * fiber, .95, 0


def iron(h, w):
    n, fine = field(h, w, 40), field(h, w, 6, 1.2)
    c = blend(rgb(66, 52, 44) * np.ones((h, w, 3)), rgb(124, 70, 40), soft(.4, .7, n))
    return shade(c, .7 + .5 * fine), 3 * fine + 2 * n, .85, .2


def dark(h, w):
    return np.ones((h, w, 3)) * rgb(22, 20, 17) * (.7 + .5 * field(h, w, 60)[:, :, None]), np.zeros((h, w)), .95, 0


def weed(h, w):
    """Strands that hang from the upper edge, about one metre wide and three long."""
    y, x = np.mgrid[:h, :w] + .5
    down = h - y
    alpha, c = np.zeros((h, w)), np.ones((h, w, 3)) * rgb(78, 80, 28)
    for k in range(34):
        root, long = rng.uniform(14, w - 14), h * rng.uniform(.28, .97) * (1 - .35 * abs(k / 17 - 1))
        sway, freq, phase = rng.uniform(4, 13), rng.uniform(.6, 1.6), rng.uniform(0, 6)
        center = root + sway * np.sin(down / h * freq * 6.28 + phase) * down / h
        half = rng.uniform(2.6, 5) * np.clip((long - down) / (long * .35), 0, 1) ** .6 * (1 + .35 * np.sin(down / 9 + phase))
        on = soft(.8, -.8, np.abs((x - center + w / 2) % w - w / 2) - half) * (down < long)
        tone = rng.uniform(.62, 1.25) * (1.1 - .45 * down / h)
        c = blend(c, rgb(*[(122, 118, 48), (88, 92, 38), (146, 134, 60)][k % 3]) * tone[:, :, None], on)
        alpha = np.maximum(alpha, on)
    c = blend(c, rgb(112, 112, 40), soft(40, 0, down) * .8)
    clump = soft(.45, .5, field(h, w, 26) + .9 * soft(60, 0, down) - .35) * (down < 64)
    return shade(c, .75 + .4 * field(h, w, 8, 1.2, .3)), 5 * alpha, .7, 0, np.maximum(alpha, clump)


def spray(h, w):
    """Two leafy sprigs for wall tops, rooted at the lower edge."""
    y, x = np.mgrid[:h, :w] + .5
    alpha, c = np.zeros((h, w)), np.ones((h, w, 3)) * rgb(66, 80, 30)
    for half in (0, 1):
        root = (half + .5) * w / 2
        for _ in range(13):
            lean, long = rng.uniform(-.95, .95), h * rng.uniform(.5, .95)
            for t in np.linspace(.08, 1, 15):
                px, py = root + lean * 92 * t ** 1.3, long * t * (1 - .25 * abs(lean) * t)
                near = np.hypot(x - px, y - py)
                alpha = np.maximum(alpha, soft(2.2, 1, near))
                for side in (-1, 1):
                    a = np.arctan2(1, lean) + side * rng.uniform(.5, 1.2)
                    r = rng.uniform(6, 10) * (1.15 - .5 * t)
                    cx, cy = px + r * np.cos(a), py + r * np.sin(a)
                    u, v = (x - cx) * np.cos(a) + (y - cy) * np.sin(a), (y - cy) * np.cos(a) - (x - cx) * np.sin(a)
                    leaf = soft(.4, -.4, (np.hypot(u / r, v / (r * .52)) - 1) * r / 2)
                    c = blend(c, rgb(*[(92, 104, 52), (72, 86, 42), (110, 114, 62)][rng.integers(3)]) * rng.uniform(.7, 1.15) * np.ones(3), leaf)
                    alpha = np.maximum(alpha, leaf)
    edge = np.abs(x - w / 2) < 3
    return c, 4 * alpha, .8, 0, np.where(edge, 0, alpha)


ART = {"stone": stone, "cobble": cobble, "weed": weed, "wall": lambda h, w: plaster_over(h, w, .24), "wood": wood, "tile": clay,
       "brick": lambda h, w: bricks(h, w, 14, 4), "bronze": bronze, "spray": spray, "bare": lambda h, w: plaster_over(h, w, .5),
       "roof": roof, "silt": silt, "rope": rope, "iron": iron, "dark": dark}


def atlas():
    """Colour, tangent normal, roughness, metal, alpha and stone height, each with row 0 at the bottom."""
    color = np.full((SIZE, SIZE, 3), .4)
    normal = np.tile(np.array([0, 0, 1.]), (SIZE, SIZE, 1))
    rough, metal, alpha, rise = np.full((SIZE, SIZE), .9), np.zeros((SIZE, SIZE)), np.ones((SIZE, SIZE)), np.ones((SIZE, SIZE))
    for name, (x, y, w, h, _) in REGIONS.items():
        s = (slice(y, y + h), slice(x, x + w))
        c, high, r, m, *a = ART[name](h, w)
        color[s], rough[s], metal[s] = c, r, m
        if a:
            (rise if name == "cobble" else alpha)[s] = a[0]
        gx = (np.roll(high, -1, 1) - np.roll(high, 1, 1)) / 2
        gy = (np.roll(high, -1, 0) - np.roll(high, 1, 0)) / 2
        n = np.stack([-gx, -gy, np.full_like(gx, 2.2)], 2)
        normal[s] = n / np.linalg.norm(n, axis=2)[:, :, None]
    return np.clip(color, 0, 1), normal, np.clip(rough, 0, 1), np.clip(metal, 0, 1), alpha, rise


if __name__ == "__main__":
    import sys
    from PIL import Image
    c, n, _, _, a, _ = atlas()
    Image.fromarray((np.dstack([c * a[:, :, None] + (1 - a[:, :, None]) * .8])[::-1] * 255).astype("uint8")).save(sys.argv[1] + "/atlas.png")
    Image.fromarray(((n * .5 + .5)[::-1] * 255).astype("uint8")).save(sys.argv[1] + "/atlas-n.png")
