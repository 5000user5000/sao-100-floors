#!/usr/bin/env python3
"""Floor 038 heightmap & preview-map generator.

以 floors/floor-038/map.yaml 為單一真相來源，可重現地產出：
  docs/demos/floor-038/heightmap.png        16-bit 灰階高度圖（格式見 map.yaml terrain.heightmap）
  docs/demos/floor-038/map.yaml             自動複製自 floors/floor-038/map.yaml（供 Pages 獨立讀取）
  docs/demos/floor-038/preview-map.webp     俯視預覽圖（同一份亦存於 floors/floor-038/assets/）

高度圖只承載「低頻大地形」：河谷剖面、南北山壁、高台、神殿山體、河道與平台整平。
懸垂或窄於一個像素（≈ 6.2 m）的結構——科里基昂山洞、下山道折返、並橋古道 4 m 棧道、
比夫羅斯特本體——不寫進高度圖，交由 3D 幾何處理。

產出後會依 map.yaml 的 floor_z 抽樣自我校驗，誤差超過容許值即以非零狀態結束。

依賴：numpy、Pillow、PyYAML。
用法：python scripts/generate_floor_038_heightmap.py
"""

from __future__ import annotations

import math
import shutil
import sys
from pathlib import Path
from typing import Any

import numpy as np
import yaml
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
FLOOR_DIR = ROOT / "floors" / "floor-038"
MAP_YAML = FLOOR_DIR / "map.yaml"
DEMO_DIR = ROOT / "docs" / "demos" / "floor-038"

SEED = 38
PREVIEW_PX = 1200
TOLERANCE_M = 6.0
FONT_CANDIDATES = [
    "C:/Windows/Fonts/msjh.ttc",
    "C:/Windows/Fonts/NotoSansTC-VF.ttf",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
    "/System/Library/Fonts/PingFang.ttc",
]


# ---------------------------------------------------------------- helpers

def smoothstep(t: np.ndarray) -> np.ndarray:
    t = np.clip(t, 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def lerp(a, b, t):
    return a + (b - a) * t


def value_noise(n: int, rng: np.random.Generator, octaves=((9, 1.0), (17, 0.5), (33, 0.25))) -> np.ndarray:
    """Smooth fractal noise in [-1, 1] built from bicubic-upsampled random grids."""
    acc = np.zeros((n, n), dtype=np.float64)
    total = 0.0
    for size, amp in octaves:
        grid = rng.uniform(-1.0, 1.0, (size, size)).astype(np.float32)
        img = Image.fromarray(grid, mode="F").resize((n, n), Image.BICUBIC)
        acc += amp * np.asarray(img, dtype=np.float64)
        total += amp
    acc /= total
    return acc / max(1e-9, np.abs(acc).max())


def zone_map(data: dict[str, Any]) -> dict[str, dict[str, Any]]:
    return {z["id"]: z for z in data["zones"]}


def require(cond: bool, msg: str) -> None:
    if not cond:
        raise ValueError(f"[map.yaml 驗證失敗] {msg}")


def load_map() -> dict[str, Any]:
    data = yaml.safe_load(MAP_YAML.read_text(encoding="utf-8"))
    require(isinstance(data, dict) and data.get("floor") == 38, "floor 必須為 38")
    for key in ("dimensions", "terrain", "river", "zones"):
        require(key in data, f"缺少 '{key}'")
    zones = zone_map(data)
    for zid in ("hlidskjalf-plateau", "corycion", "sanctum-of-atlas", "bifrost", "atlas-summit"):
        require(zid in zones, f"缺少必要區域 '{zid}'")
    require(len(data["terrain"]["valley_profile"]) >= 2, "valley_profile 至少需要 2 個取樣點")
    return data


# ---------------------------------------------------------------- terrain

class Terrain:
    def __init__(self, data: dict[str, Any]):
        self.data = data
        dims = data["dimensions"]
        hm = data["terrain"]["heightmap"]
        self.n = int(hm["size_px"][0])
        self.radius = float(dims["radius_m"])
        self.z_min = float(hm["z_min_m"])
        self.z_max = float(hm["z_max_m"])
        self.cell = 2.0 * self.radius / self.n
        c = (np.arange(self.n) + 0.5) * self.cell
        self.X = -self.radius + c[None, :].repeat(self.n, 0)   # col 0 = west
        self.Y = self.radius - c[:, None].repeat(self.n, 1)    # row 0 = north
        self.inside = np.hypot(self.X, self.Y) <= self.radius
        self.z = np.zeros((self.n, self.n))
        self.river_dist = np.full((self.n, self.n), np.inf)

    # -- base valley ---------------------------------------------------
    def smooth_profile(self, key: str, sigma_m: float = 120.0) -> np.ndarray:
        """Interpolate a valley_profile field along x, Gaussian-smoothed so station kinks don't show as ridges."""
        prof = sorted(self.data["terrain"]["valley_profile"], key=lambda p: p["x"])
        xs = np.array([p["x"] for p in prof], dtype=np.float64)
        fine_x = np.linspace(-self.radius, self.radius, 4096)
        if key == "wall_width_m":  # 選填欄位：省略時依谷寬推估
            values = [p.get(key, float(np.clip(0.35 * p["valley_half_width_m"], 60.0, 450.0))) for p in prof]
        else:
            values = [p[key] for p in prof]
        fine = np.interp(fine_x, xs, values)
        step = fine_x[1] - fine_x[0]
        k = np.arange(-int(4 * sigma_m / step), int(4 * sigma_m / step) + 1) * step
        kernel = np.exp(-0.5 * (k / sigma_m) ** 2)
        kernel /= kernel.sum()
        pad = len(kernel) // 2
        smoothed = np.convolve(np.pad(fine, pad, mode="edge"), kernel, mode="valid")
        return np.interp(self.X, fine_x, smoothed)

    def build_valley(self) -> None:
        fz = self.smooth_profile("valley_floor_z")
        hw = self.smooth_profile("valley_half_width_m")
        hz = self.smooth_profile("highland_z")
        ww = self.smooth_profile("wall_width_m", sigma_m=80.0)
        rim = float(self.data["terrain"]["rim_ridge_z_m"])

        rng = np.random.default_rng(SEED)
        noise = value_noise(self.n, rng)
        warp = value_noise(self.n, rng, octaves=((5, 1.0), (11, 0.5)))
        # 山壁走向擾動：寬河谷擺動大、峽谷擺動小（峽谷中心需維持在比夫羅斯特正下方）
        d = np.abs(self.Y + warp * 0.18 * hw)
        wall_w = ww * (1.0 + 0.3 * noise)
        t_floor = np.minimum(d / hw, 1.0) ** 2
        t_wall = smoothstep((d - hw) / wall_w)
        t_rim = smoothstep((d - hw - wall_w) / 1000.0)
        self.z = fz + 4.0 * t_floor + (hz - fz - 4.0) * t_wall + (rim - hz) * t_rim
        self.z += noise * (1.5 + 14.0 * t_wall + 30.0 * t_rim)

    # -- landforms -----------------------------------------------------
    def build_plateau(self) -> None:
        zp = zone_map(self.data)["hlidskjalf-plateau"]
        cx, cy = zp["center"]["x"], zp["center"]["y"]
        top_r, top_z = float(zp["radius_m"]), float(zp["floor_z"])
        base_r = top_r + 100.0
        r = np.hypot(self.X - cx, self.Y - cy)
        mesa = lerp(top_z, self.z, smoothstep((r - top_r) / (base_r - top_r)))
        self.z = np.where(r < base_r, np.maximum(self.z, mesa), self.z)

    def build_atlas(self) -> None:
        zones = zone_map(self.data)
        sanctum = zones["sanctum-of-atlas"]
        summit = zones["atlas-summit"]
        face_x = float(sanctum["facade"]["plane_x"])
        gate_z = float(sanctum["facade"]["floor_z"])
        summit_z = float(summit["floor_z"])
        lower_x = 2250.0
        lower_z = float(np.interp(lower_x, *zip(*[(p["x"], p["valley_floor_z"])
                                                  for p in sorted(self.data["terrain"]["valley_profile"], key=lambda p: p["x"])])))
        band = np.abs(self.Y) < 220.0
        # 溯河天階末段：下方台地 → 正門廣場
        stairs = band & (self.X >= lower_x) & (self.X < lower_x + 50.0)
        self.z = np.where(stairs, lerp(lower_z, gate_z, (self.X - lower_x) / 50.0), self.z)
        plaza = band & (self.X >= lower_x + 50.0) & (self.X < face_x)
        self.z = np.where(plaza, gate_z, self.z)
        # 神殿山體：立面以東為垂直岩壁，頂部 ≥ 登橋點高度
        massif = smoothstep((self.X - face_x) / 12.0) * smoothstep((450.0 - np.abs(self.Y)) / 150.0)
        self.z = np.maximum(self.z, lerp(self.z, summit_z + 8.0, massif))

    # -- pads (flatten) ------------------------------------------------
    def pad_circle(self, cx: float, cy: float, r: float, z: float, blend: float = 40.0) -> None:
        dist = np.hypot(self.X - cx, self.Y - cy)
        self.z = lerp(z, self.z, smoothstep((dist - r) / blend))

    def pad_rect(self, b: dict[str, float], z: float, blend: float = 40.0) -> None:
        dx = np.maximum(np.maximum(b["x_min"] - self.X, self.X - b["x_max"]), 0.0)
        dy = np.maximum(np.maximum(b["y_min"] - self.Y, self.Y - b["y_max"]), 0.0)
        self.z = lerp(z, self.z, smoothstep(np.hypot(dx, dy) / blend))

    def build_pads(self) -> None:
        zones = zone_map(self.data)
        town = zones["corycion"]
        self.pad_rect(town["town_layout"]["riverside_district"]["bounds"], float(town["floor_z"]))
        for zone in zones.values():
            if zone["type"] in ("village", "satellite_temple"):
                self.pad_circle(zone["center"]["x"], zone["center"]["y"], float(zone["radius_m"]), float(zone["floor_z"]), 50.0)
        summit = zones["atlas-summit"]
        self.pad_circle(summit["center"]["x"], summit["center"]["y"], float(summit["radius_m"]), float(summit["floor_z"]), 20.0)

    # -- river ---------------------------------------------------------
    def carve_river(self) -> None:
        pts = self.data["river"]["polyline"]
        best_d = np.full(self.X.shape, np.inf)
        water = np.zeros(self.X.shape)
        width = np.zeros(self.X.shape)
        for a, b in zip(pts[:-1], pts[1:]):
            ax, ay, bx, by = a["x"], a["y"], b["x"], b["y"]
            dx, dy = bx - ax, by - ay
            t = np.clip(((self.X - ax) * dx + (self.Y - ay) * dy) / (dx * dx + dy * dy), 0.0, 1.0)
            d = np.hypot(self.X - (ax + t * dx), self.Y - (ay + t * dy))
            closer = d < best_d
            best_d = np.where(closer, d, best_d)
            water = np.where(closer, lerp(a["z"], b["z"], t), water)
            width = np.where(closer, lerp(a["width_m"], b["width_m"], t), width)
        half = width / 2.0
        bank = np.maximum(width, 20.0)
        bed = water - 2.0 * (1.0 - np.clip(best_d / half, 0.0, 1.0) ** 2)
        banks = lerp(water + 0.6, self.z, smoothstep((best_d - half) / bank))
        self.z = np.where(best_d < half, np.minimum(self.z, bed), banks)
        self.river_dist = best_d
        self.river_half = half

    def build(self) -> "Terrain":
        self.build_valley()
        self.build_plateau()
        self.build_atlas()
        self.build_pads()
        self.carve_river()
        self.z = np.where(self.inside, self.z, self.z_min)
        self.z = np.clip(self.z, self.z_min, self.z_max)
        return self

    # -- io ------------------------------------------------------------
    def sample(self, x: float, y: float) -> float:
        col = int((x + self.radius) / self.cell)
        row = int((self.radius - y) / self.cell)
        col, row = min(max(col, 0), self.n - 1), min(max(row, 0), self.n - 1)
        return float(self.z[row, col])

    def to_uint16(self) -> np.ndarray:
        # 量化到 0.1 m：遠低於像素尺度（≈ 6 m）的精度對地形無意義，卻會讓 PNG 低位元變成雜訊、檔案暴增
        z = np.round(self.z * 10.0) / 10.0
        v = (z - self.z_min) / (self.z_max - self.z_min) * 65535.0
        return np.round(v).clip(0, 65535).astype(np.uint16)


# ---------------------------------------------------------------- checks

def self_check(t: Terrain, data: dict[str, Any]) -> list[str]:
    zones = zone_map(data)
    targets: list[tuple[str, float, float, float]] = []
    gate = zones["hlidskjalf-plateau"]["landmarks"][0]
    targets.append(("轉移門", gate["pos"]["x"], gate["pos"]["y"], gate["pos"]["floor_z"]))
    town = zones["corycion"]
    targets.append(("科里基昂", town["center"]["x"], town["center"]["y"], town["floor_z"]))
    plaza = zones["sanctum-of-atlas"]["gate_plaza"]
    targets.append(("神殿正門廣場", plaza["center"]["x"], plaza["center"]["y"], plaza["floor_z"]))
    s = zones["atlas-summit"]
    targets.append(("阿特拉斯山頂", s["center"]["x"], s["center"]["y"], s["floor_z"]))
    for zone in zones.values():
        if zone["type"] in ("village", "satellite_temple"):
            targets.append((zone["name_zh"], zone["center"]["x"], zone["center"]["y"], zone["floor_z"]))
    for vp in data.get("hero_viewpoints", []):
        targets.append((f"視點 {vp['id']}", vp["eye"]["x"], vp["eye"]["y"], vp["eye"]["z"] - 1.58))
    for p in data["river"]["polyline"][1:-1]:
        targets.append((f"河面 ({p['x']:.0f},{p['y']:.0f})", p["x"], p["y"], p["z"] - 2.0))

    failures = []
    print(f"{'檢查點':<28}{'規格 z':>9}{'高度圖 z':>10}{'差':>8}")
    for name, x, y, want in targets:
        got = t.sample(x, y)
        diff = got - want
        flag = "" if abs(diff) <= TOLERANCE_M else "  ✗"
        print(f"{name:<28}{want:>9.1f}{got:>10.1f}{diff:>8.1f}{flag}")
        if flag:
            failures.append(f"{name}: 規格 {want:.1f} m，高度圖 {got:.1f} m")
    return failures


# ---------------------------------------------------------------- preview

HYPSO = [  # (z, rgb)
    (-40, (40, 70, 90)), (0, (96, 128, 84)), (30, (78, 112, 62)), (80, (110, 118, 72)),
    (150, (138, 124, 92)), (230, (150, 140, 126)), (300, (178, 174, 168)), (380, (225, 224, 220)),
]


def load_font(size: int) -> ImageFont.ImageFont:
    for path in FONT_CANDIDATES:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def render_preview(t: Terrain, data: dict[str, Any]) -> Image.Image:
    z = t.z
    zs = [h[0] for h in HYPSO]
    rgb = np.stack([np.interp(z, zs, [h[1][i] for h in HYPSO]) for i in range(3)], axis=-1)
    gy, gx = np.gradient(z, t.cell)
    az, alt = math.radians(315), math.radians(40)
    slope = np.arctan(np.hypot(gx, gy))
    aspect = np.arctan2(gy, -gx)
    shade = np.sin(alt) * np.cos(slope) + np.cos(alt) * np.sin(slope) * np.cos(az - aspect)
    rgb *= (0.45 + 0.65 * np.clip(shade, 0, 1))[..., None]
    water = t.river_dist < t.river_half
    rgb[water] = (70, 130, 175)
    rgb[~t.inside] = (18, 22, 32)
    img = Image.fromarray(rgb.clip(0, 255).astype(np.uint8), "RGB").resize((PREVIEW_PX, PREVIEW_PX), Image.LANCZOS)

    over = Image.new("RGBA", img.size, (0, 0, 0, 0))
    dr = ImageDraw.Draw(over)
    scale = PREVIEW_PX / (2 * t.radius)

    def px(x: float, y: float) -> tuple[float, float]:
        return ((x + t.radius) * scale, (t.radius - y) * scale)

    def dashed(points, fill, width=3, dash=10, gap=7):
        for (x0, y0), (x1, y1) in zip(points[:-1], points[1:]):
            seg = math.hypot(x1 - x0, y1 - y0)
            pos = 0.0
            while pos < seg:
                e = min(pos + dash, seg)
                dr.line([(x0 + (x1 - x0) * pos / seg, y0 + (y1 - y0) * pos / seg),
                         (x0 + (x1 - x0) * e / seg, y0 + (y1 - y0) * e / seg)], fill=fill, width=width)
                pos += dash + gap

    font = load_font(15)
    font_s = load_font(12)
    font_t = load_font(24)

    def label(x, y, text, f=font, color=(255, 255, 255, 255), anchor="lm"):
        dr.text((x, y), text, font=f, fill=color, anchor=anchor, stroke_width=3, stroke_fill=(0, 0, 0, 200))

    zones = zone_map(data)
    lay = data.get("layout", {}).get("vertices", {})
    if lay:
        order = ["west_by_south", "northwest", "northeast", "east", "southeast", "southwest", "west_by_south"]
        dashed([px(lay[k]["x"], lay[k]["y"]) for k in order if k in lay], (255, 255, 255, 70), 1, 6, 6)

    # routes
    trail = zones["plateau-descent-trail"]["waypoints"]
    dashed([px(p["x"], p["y"]) for p in trail], (255, 255, 255, 230), 2, 5, 4)
    path = zones["ancient-bridgeside-path"]["waypoints"]
    dashed([px(p["x"], p["y"]) for p in path], (255, 160, 60, 255), 3)
    stairs = zones["river-giant-stairs"]["waypoints"]
    dashed([px(p["x"], p["y"]) for p in stairs], (255, 225, 90, 255), 3)

    # bridge: solid east → west, fading over the sky threshold
    b = zones["bifrost"]
    ex, wx, by_ = b["east_end"]["pos"]["x"], b["west_end"]["pos"]["x"], b["east_end"]["pos"]["y"]
    fade = b["west_end"].get("sky_threshold", {}).get("fade_length_m", 0.0)
    bw = max(4, int(b["width_m"] * scale))
    dr.line([px(ex, by_), px(wx + fade, by_)], fill=(235, 228, 210, 255), width=bw)
    steps = 12
    for i in range(steps):
        x0 = wx + fade - fade * i / steps
        x1 = wx + fade - fade * (i + 1) / steps
        dr.line([px(x0, by_), px(x1, by_)], fill=(235, 228, 210, int(255 * (1 - (i + 1) / steps))), width=bw)
    s = zones["atlas-summit"]
    cx, cy = px(s["center"]["x"], s["center"]["y"])
    dr.ellipse([cx - 5, cy - 5, cx + 5, cy + 5], outline=(255, 120, 120, 255), width=2)

    # town blocks
    town = zones["corycion"]["town_layout"]
    for blk in town["cave_district"]["blocks"] + town["riverside_district"]["blocks"]:
        x, y = px(blk["center"]["x"], blk["center"]["y"])
        dr.rectangle([x - 2, y - 2, x + 2, y + 2], fill=(255, 230, 180, 255))
    mx, my = px(town["cave_district"]["mouth"]["x"], town["cave_district"]["mouth"]["y"])
    dr.ellipse([mx - 4, my - 4, mx + 4, my + 4], outline=(255, 230, 180, 255), width=2)

    # zone markers & labels (manual offsets keep labels readable)
    offsets = {
        "hlidskjalf-plateau": (-60, 95), "corycion": (14, -20), "poros-village": (10, -16),
        "sanctum-of-atlas": (-60, 34), "atlas-summit": (-12, -40), "counterweight-shaft": (-120, -28),
        "west-rim-falls": (8, 22), "riverside-plains": (0, 0), "mid-jungle": (0, 0), "highland-gorge": (0, 0),
    }
    marker = {"satellite_temple": (220, 120, 255, 255), "teleport_gate": (120, 220, 255, 255),
              "main_town": (255, 220, 120, 255), "village": (255, 220, 120, 255),
              "hidden_area": (200, 200, 200, 255), "landmark": (150, 200, 255, 255)}
    for zone in zones.values():
        name = zone["name_zh"]
        if "center" in zone:
            x, y = px(zone["center"]["x"], zone["center"]["y"])
            col = marker.get(zone["type"])
            if col and zone["type"] != "post_boss_area":
                r = max(5, zone.get("radius_m", 0) * scale)
                dr.ellipse([x - r, y - r, x + r, y + r], outline=col, width=2)
            ox, oy = offsets.get(zone["id"], (12, 0))
            label(x + ox, y + oy, name, font_s if zone["type"] in ("hidden_area", "post_boss_area", "landmark") else font)
        elif "bounds" in zone:
            bnd = zone["bounds"]
            x, _ = px((bnd["x_min"] + bnd["x_max"]) / 2, 0)
            _, y = px(0, 520 if zone["id"] != "highland-gorge" else -330)
            label(x, y, name, font, (230, 240, 210, 255), "mm")
    fx, fy = px(zones["sanctum-of-atlas"]["facade"]["center"]["x"], 0)
    dr.rectangle([fx - 3, fy - 12, fx + 3, fy + 12], fill=(255, 120, 120, 255))
    label(fx - 70, fy + 34, zones["sanctum-of-atlas"]["name_zh"].split("（")[0])
    bx, byy = px((ex + wx) / 2, by_)
    label(bx, byy - 18, "空橋・比夫羅斯特（西端沒入天空 →）", font, (255, 245, 220, 255), "mm")

    # viewpoints
    for vp in data.get("hero_viewpoints", []):
        x0, y0 = px(vp["eye"]["x"], vp["eye"]["y"])
        x1, y1 = px(vp["look_at"]["x"], vp["look_at"]["y"])
        ang = math.atan2(y1 - y0, x1 - x0)
        L = 34
        tip = (x0 + L * math.cos(ang), y0 + L * math.sin(ang))
        dr.line([(x0, y0), tip], fill=(120, 255, 200, 255), width=2)
        for da in (2.6, -2.6):
            dr.line([tip, (tip[0] + 8 * math.cos(ang + da), tip[1] + 8 * math.sin(ang + da))], fill=(120, 255, 200, 255), width=2)
        dr.ellipse([x0 - 3, y0 - 3, x0 + 3, y0 + 3], fill=(120, 255, 200, 255))

    # frame, title, legend, scale, north
    dr.ellipse([0, 0, PREVIEW_PX - 1, PREVIEW_PX - 1], outline=(200, 200, 210, 160), width=2)
    label(20, 26, f"{data['name_zh']}　map.yaml v{data['map_version']} 俯視預覽", font_t)
    legend = [((255, 255, 255, 230), "高台下山道"), ((255, 160, 60, 255), "並橋古道（主攻略線）"),
              ((255, 225, 90, 255), "溯河天階"), ((220, 120, 255, 255), "衛星神殿"),
              ((120, 255, 200, 255), "英雄視點"), ((255, 120, 120, 255), "神殿立面／登橋點（Boss 後）")]
    ly = PREVIEW_PX - 30 - 22 * len(legend)
    for i, (col, txt) in enumerate(legend):
        y = ly + i * 22
        dr.line([(24, y), (54, y)], fill=col, width=4)
        label(62, y, txt, font_s)
    km = 1000 * scale
    sx, sy = PREVIEW_PX - 40 - km, PREVIEW_PX - 40
    dr.line([(sx, sy), (sx + km, sy)], fill=(255, 255, 255, 255), width=3)
    label(sx + km / 2, sy - 14, "1 km", font_s, anchor="mm")
    nx, ny = PREVIEW_PX - 50, 60
    dr.polygon([(nx, ny - 22), (nx - 9, ny + 6), (nx + 9, ny + 6)], fill=(255, 255, 255, 230))
    label(nx, ny + 20, "N", font, anchor="mm")

    return Image.alpha_composite(img.convert("RGBA"), over).convert("RGB")


# ---------------------------------------------------------------- main

def main() -> int:
    data = load_map()
    terrain = Terrain(data).build()

    failures = self_check(terrain, data)

    DEMO_DIR.mkdir(parents=True, exist_ok=True)
    (FLOOR_DIR / "assets").mkdir(exist_ok=True)
    hm_path = ROOT / data["terrain"]["heightmap"]["file"]
    Image.fromarray(terrain.to_uint16()).save(hm_path, optimize=True, compress_level=9)
    shutil.copyfile(MAP_YAML, DEMO_DIR / "map.yaml")
    preview = render_preview(terrain, data)
    for dest in (FLOOR_DIR / "assets" / "preview-map.webp", DEMO_DIR / "preview-map.webp"):
        preview.save(dest, "WEBP", quality=82, method=6)

    for p in (hm_path, DEMO_DIR / "preview-map.webp"):
        print(f"wrote {p.relative_to(ROOT)}  ({p.stat().st_size / 1024:.0f} KB)")
    if failures:
        print("\n自我校驗失敗：", *failures, sep="\n  - ")
        return 1
    print("\n自我校驗通過。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
