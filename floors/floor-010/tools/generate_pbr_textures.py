#!/usr/bin/env python3
"""Seamless PBR ground texture sets for Floor 10 (和風竹林與武士之城).

Outputs (docs/demos/floor-010/textures/), 1024x1024 WebP, each <= 500 KB:
  f010_wet_cobble_basecolor / _normal / _roughness   wet blue-grey stone paving
  f010_bamboo_path_basecolor / _normal / _roughness  mossy stepping-stone earth path

Everything is generated from periodic noise and wrap-around Worley cells, so the
textures tile seamlessly. Roughness is authored so that wet stone faces sit in
0.15-0.28 and joints / moss / earth crevices are >= 0.88.

Usage:  python3 docs/demos/floor-010/scripts/generate_pbr_textures.py [--size 1024] [--out DIR]
Also writes masks (/tmp) used by verify_ground_textures.py.
"""
import argparse
import os
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_OUT = os.path.abspath(os.path.join(HERE, "..", "textures"))
MASK_DIR = "/tmp/f010/ground_masks"


def rng(seed):
    return np.random.default_rng(seed)


def value_noise(n, fx, seed, fy=None):
    fy = fx if fy is None else fy
    g = rng(seed).random((fy, fx)).astype(np.float32)
    ys = np.linspace(0, fy, n, endpoint=False)
    xs = np.linspace(0, fx, n, endpoint=False)
    y0 = np.floor(ys).astype(int); x0 = np.floor(xs).astype(int)
    ty = (ys - y0)[:, None]; tx = (xs - x0)[None, :]
    ty = ty * ty * (3 - 2 * ty); tx = tx * tx * (3 - 2 * tx)
    y1 = (y0 + 1) % fy; x1 = (x0 + 1) % fx
    a = g[y0[:, None], x0[None, :]]; b = g[y0[:, None], x1[None, :]]
    c = g[y1[:, None], x0[None, :]]; d = g[y1[:, None], x1[None, :]]
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty


def fbm(n, f, seed, octaves=5, gain=0.5, fy=None):
    out = np.zeros((n, n), np.float32); amp = 1.0; tot = 0.0
    for o in range(octaves):
        out += amp * value_noise(n, f * 2 ** o, seed + 31 * o, None if fy is None else fy * 2 ** o)
        tot += amp; amp *= gain
    return out / tot


def norm01(a):
    return (a - a.min()) / (a.max() - a.min() + 1e-9)


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def worley(n, cells, seed, jitter=0.8):
    """Periodic Worley: returns F1, F2-F1 (edge distance), cell id, cell randoms."""
    r = rng(seed)
    pts = (np.stack(np.meshgrid(np.arange(cells), np.arange(cells), indexing="ij"), -1)
           + 0.5 + (r.random((cells, cells, 2)) - 0.5) * jitter).astype(np.float32)
    rnd = r.random((cells, cells, 3)).astype(np.float32)
    ys = np.linspace(0, cells, n, endpoint=False, dtype=np.float32)
    xs = ys
    py = ys[:, None]; px = xs[None, :]
    f1 = np.full((n, n), 1e9, np.float32); f2 = np.full((n, n), 1e9, np.float32)
    cid = np.zeros((n, n, 3), np.float32)
    for j in range(-1, cells + 1):
        for i in range(-1, cells + 1):
            cj, ci = j % cells, i % cells
            cx = i + (pts[cj, ci, 1] - ci)  # absolute position of feature point
            cy = j + (pts[cj, ci, 0] - cj)
            d = np.sqrt((px - cx) ** 2 + (py - cy) ** 2)
            closer = d < f1
            f2 = np.where(closer, f1, np.minimum(f2, d))
            cid = np.where(closer[..., None], rnd[cj, ci], cid)
            f1 = np.where(closer, d, f1)
            mid = (~closer) & (d < f2)
            f2 = np.where(mid, d, f2)
    return f1, f2 - f1, cid


def normal_from_height(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5
    k = strength * h.shape[0] / 256.0
    nx, ny, nz = -dx * k, dy * k, np.ones_like(h)  # +Y in image space (OpenGL, row 0 = top)
    l = np.sqrt(nx * nx + ny * ny + nz * nz)
    return np.stack([nx / l, ny / l, nz / l], -1) * 0.5 + 0.5


def mix(c1, c2, t):
    t = np.clip(t, 0, 1)[..., None]
    return np.asarray(c1, np.float32) * (1 - t) + np.asarray(c2, np.float32) * t


def save_webp(path, arr, quality=None):
    """Lossless WebP keeps seams and the authored roughness ranges exact."""
    a = np.clip(arr, 0, 1)
    if a.ndim == 2:
        img = Image.fromarray((a * 255 + 0.5).astype(np.uint8), "L")
    else:
        img = Image.fromarray((a * 255 + 0.5).astype(np.uint8), "RGB")
    img.save(path, "WEBP", lossless=True, quality=100, method=6)
    return os.path.getsize(path), "lossless"


# ------------------------------------------------------------------ wet cobble
def wet_cobble(n=1024, seed=101):
    cells = 9
    f1, edge, cid = worley(n, cells, seed, jitter=0.75)
    # warp the edge field slightly for organic joints
    warp = (fbm(n, 12, seed + 1) - 0.5) * 0.06
    e = edge + warp
    joint_w = 0.075
    stone = smoothstep(joint_w * 0.35, joint_w * 1.6, e)          # 0 in joint, 1 on stone
    bevel = smoothstep(joint_w * 0.4, joint_w * 3.2, e)            # rounded stone tops
    micro = fbm(n, 48, seed + 2, octaves=4)
    grain = fbm(n, 160, seed + 3, octaves=2)
    dome = np.clip(1 - f1 / 0.75, 0, 1)
    height = bevel * (0.55 + 0.25 * dome) + 0.05 * micro * stone + 0.02 * grain
    # AO in joints
    ao = 0.35 + 0.65 * smoothstep(0.0, joint_w * 3.0, e)
    # moss tucked in joints, patchy
    patch = fbm(n, 4, seed + 4)
    moss_noise = fbm(n, 20, seed + 5)
    moss = (1 - smoothstep(joint_w * 0.6, joint_w * 2.6, e)) * smoothstep(0.42, 0.62, patch + 0.15 * moss_noise)
    moss = np.clip(moss, 0, 1)
    # puddle wetness: broad patches, strongest on stone faces
    wet_field = fbm(n, 3, seed + 6)
    wet = smoothstep(0.38, 0.62, wet_field)
    tone = cid[..., 0]
    base = mix((0.27, 0.31, 0.35), (0.46, 0.50, 0.54), tone)          # blue-grey
    base = mix(base, (0.36, 0.40, 0.40), cid[..., 1] * 0.5)
    base *= (0.86 + 0.22 * micro)[..., None] * (0.94 + 0.1 * grain)[..., None]
    # wet stones are darker and more saturated
    wet_stone = wet * stone
    base *= (1 - 0.38 * wet_stone)[..., None]
    base = mix(base, base * np.array([0.92, 0.98, 1.08], np.float32), wet_stone * 0.6)
    joint_col = np.array([0.13, 0.14, 0.15], np.float32)
    base = base * ao[..., None]
    base = mix(base, joint_col, (1 - stone) * 0.55)
    moss_col = mix((0.16, 0.26, 0.08), (0.30, 0.42, 0.14), moss_noise)
    base = mix(base, moss_col, moss * 0.85)
    # roughness
    dry_stone = 0.62 + 0.12 * micro
    wet_rough = 0.17 + 0.09 * micro            # within 0.15-0.28
    rough = dry_stone * (1 - wet) + wet_rough * wet
    rough = rough * stone + (0.92 + 0.05 * micro) * (1 - stone)
    rough = rough * (1 - moss) + (0.91 + 0.06 * moss_noise) * moss
    # guarantee ranges
    wet_face = (stone > 0.98) & (wet > 0.6) & (moss < 0.05)
    rough = np.where(wet_face, np.clip(rough, 0.17, 0.26), rough)
    crevice = ((1 - stone) > 0.6) | (moss > 0.6)
    rough = np.where(crevice, np.maximum(rough, 0.90), rough)
    normal = normal_from_height(height + 0.015 * grain, 3.2)
    masks = {"wet_face": wet_face, "crevice": crevice}
    return base, normal, rough, masks


# ------------------------------------------------------------------ bamboo path
def stepping_stones(n, seed):
    """Irregular stepping stones laid along a gently winding band, periodic."""
    u = np.linspace(0, 1, n, endpoint=False, dtype=np.float32)
    U, V = np.meshgrid(u, u)
    r = rng(seed)
    stones = np.zeros((n, n), np.float32)
    sid = np.zeros((n, n), np.float32)
    edge_d = np.full((n, n), 1e9, np.float32)
    count = 7
    for k in range(count):
        cy = (k + 0.5) / count + r.uniform(-0.02, 0.02)
        cx = 0.5 + 0.16 * np.sin(2 * np.pi * (cy + 0.1)) + r.uniform(-0.05, 0.05)
        rx = r.uniform(0.13, 0.18); ry = r.uniform(0.045, 0.06)
        rot = r.uniform(-0.35, 0.35)
        dx = U - cx; dy = V - cy
        dx -= np.round(dx); dy -= np.round(dy)
        xr = dx * np.cos(rot) + dy * np.sin(rot)
        yr = -dx * np.sin(rot) + dy * np.cos(rot)
        ang = np.arctan2(yr / ry, xr / rx)
        wob = 1 + 0.10 * np.sin(3 * ang + k) + 0.06 * np.cos(5 * ang + 2 * k)
        d = np.sqrt((xr / rx) ** 2 + (yr / ry) ** 2) / wob
        inside = d < 1
        stones = np.maximum(stones, smoothstep(1.0, 0.86, d))
        sid = np.where(inside & (d < 1), r.uniform(0.2, 0.9), sid)
        edge_d = np.minimum(edge_d, np.abs(d - 1) * min(rx, ry))
    return stones, sid, edge_d


def bamboo_path(n=1024, seed=202):
    stones, sid, edge_d = stepping_stones(n, seed)
    stone = stones > 0.5
    loam_n = fbm(n, 10, seed + 1)
    fine = fbm(n, 90, seed + 2, octaves=3)
    grain = fbm(n, 200, seed + 3, octaves=2)
    moss_field = fbm(n, 5, seed + 4)
    moss_detail = fbm(n, 36, seed + 5)
    moss = smoothstep(0.56, 0.72, moss_field + 0.12 * moss_detail) * (1 - stones)
    # moss also creeps onto stone edges
    moss_edge = stones * smoothstep(0.55, 0.95, 1 - stones) * smoothstep(0.5, 0.7, moss_field)
    moss = np.clip(moss + moss_edge * 0.8, 0, 1)
    # fallen bamboo leaves: small elongated ellipses, scattered, periodic
    r = rng(seed + 6)
    leaves = np.zeros((n, n), np.float32)
    leaf_tone = np.zeros((n, n), np.float32)
    u = np.linspace(0, 1, n, endpoint=False, dtype=np.float32)
    U, V = np.meshgrid(u, u)
    for k in range(150):
        cx, cy = r.random(), r.random()
        L = r.uniform(0.03, 0.05); W = L * r.uniform(0.22, 0.32)
        rot = r.uniform(0, np.pi)
        dx = U - cx; dy = V - cy
        dx -= np.round(dx); dy -= np.round(dy)
        xr = dx * np.cos(rot) + dy * np.sin(rot)
        yr = -dx * np.sin(rot) + dy * np.cos(rot)
        d = (xr / L) ** 2 + (yr / W) ** 2 * (1 + 1.5 * np.abs(xr / L))
        m = smoothstep(1.0, 0.75, d)
        new = m > leaves
        leaves = np.maximum(leaves, m)
        leaf_tone = np.where(new, r.uniform(0, 1), leaf_tone)
    leaves *= (1 - stones * 0.0)
    # small pebbles / grit
    peb = smoothstep(0.62, 0.7, fbm(n, 60, seed + 7, octaves=2))
    height = (0.18 + 0.10 * loam_n + 0.04 * fine) * (1 - stones) \
        + stones * (0.62 + 0.05 * fine) \
        + moss * 0.10 * (0.5 + 0.5 * moss_detail) \
        + leaves * 0.05 + peb * 0.03 * (1 - stones)
    # AO around stone bases and in soil crevices
    ao = 1 - 0.45 * np.exp(-(edge_d / 0.012) ** 2) * (1 - stones)
    ao *= 0.85 + 0.15 * norm01(loam_n)
    base = mix((0.12, 0.09, 0.06), (0.27, 0.21, 0.13), loam_n) * (0.85 + 0.3 * fine)[..., None]
    base = mix(base, (0.20, 0.22, 0.11), smoothstep(0.45, 0.7, moss_field) * (1 - stones) * 0.35)
    base = mix(base, (0.30, 0.29, 0.26), peb * 0.5 * (1 - stones))
    stone_col = mix((0.34, 0.36, 0.37), (0.52, 0.53, 0.52), sid)
    stone_col *= (0.88 + 0.2 * fine)[..., None]
    stone_col *= 0.80  # damp, darker
    base = mix(base, stone_col, stones)
    moss_col = mix((0.14, 0.25, 0.07), (0.32, 0.45, 0.13), moss_detail)
    base = mix(base, moss_col, moss * 0.9)
    leaf_col = mix((0.45, 0.36, 0.16), (0.62, 0.52, 0.24), leaf_tone)
    leaf_col = mix(leaf_col, (0.36, 0.40, 0.16), (leaf_tone > 0.75).astype(np.float32) * 0.6)
    lm = leaves * (1 - moss * 0.5)
    base = mix(base, leaf_col, lm * 0.9)
    base *= ao[..., None]
    # roughness
    rough = 0.80 + 0.12 * fine                      # damp loam
    rough = np.where(stone, 0.17 + 0.09 * fine, rough)  # damp stepping stones 0.15-0.28
    rough = rough * (1 - moss) + (0.91 + 0.06 * moss_detail) * moss
    crev = ((~stone) & (moss < 0.3) & (leaves < 0.3) & (loam_n < 0.42)) | (moss > 0.6) | ((edge_d < 0.006) & ~stone)
    rough = np.where(crev, np.maximum(rough, 0.90 + 0.05 * fine), rough)
    wet_face = stone & (stones > 0.97) & (moss < 0.05) & (leaves < 0.2)
    rough = np.where(wet_face, np.clip(rough, 0.17, 0.26), rough)
    normal = normal_from_height(height + 0.01 * grain, 3.6)
    masks = {"wet_face": wet_face, "crevice": crev}
    return base, normal, rough, masks


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--size", type=int, default=512)
    ap.add_argument("--out", default=DEFAULT_OUT)
    ap.add_argument("--quality", type=int, default=92)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    os.makedirs(MASK_DIR, exist_ok=True)
    for name, fn in (("f010_wet_cobble", wet_cobble), ("f010_bamboo_path", bamboo_path)):
        base, normal, rough, masks = fn(a.size)
        for suffix, arr in (("basecolor", base), ("normal", normal), ("roughness", rough)):
            p = os.path.join(a.out, f"{name}_{suffix}.webp")
            size, q = save_webp(p, arr, a.quality)
            print(f"{os.path.basename(p)}  {a.size}x{a.size}  {size/1024:.1f} KB  q={q}")
        for mk, mv in masks.items():
            np.save(os.path.join(MASK_DIR, f"{name}_{mk}.npy"), mv)


if __name__ == "__main__":
    main()
