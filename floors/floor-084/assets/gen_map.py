"""Draw floors/floor-084/assets/map.svg from floors/floor-084/map.yaml.

Usage (from repo root):
  python3 floors/floor-084/assets/gen_map.py floors/floor-084/map.yaml floors/floor-084/assets/map.svg
"""
import math
import sys
from xml.sax.saxutils import escape

import yaml

src, out = sys.argv[1], sys.argv[2]
m = yaml.safe_load(open(src, encoding="utf-8"))
Z = {z["id"]: z for z in m["zones"]}
R = m["dimensions"]["radius_m"]

W, H = 1600, 1120
CX, CY, PR = 520, 560, 470          # plan centre and disc radius in px
S = PR / R                           # px per metre


def P(x, y):
    return CX + x * S, CY - y * S


def t(x, y, s, cls, anchor="start"):
    return f'<text x="{x:.1f}" y="{y:.1f}" class="{cls}" text-anchor="{anchor}">{escape(s)}</text>'


num = {
    "astral-royal-city": "01", "rivetfire-workshop": "02", "three-balance-wind-bridge": "03",
    "meridian-observatory": "04", "hull-maintenance-deck": "05", "counterweight-shaft-labyrinth": "06",
    "steel-crown-hall": "07", "east-sky-stairs": "08",
}
fill = {"safe_zone": "safe", "field": "field", "labyrinth": "lab", "boss_room": "boss"}
# label offsets (dx, dy, anchor) so names do not cover routes
lab = {
    "astral-royal-city": (0, 96, "middle"), "rivetfire-workshop": (-26, -54, "end"),
    "three-balance-wind-bridge": (-18, -52, "end"), "meridian-observatory": (0, -58, "middle"),
    "hull-maintenance-deck": (0, 42, "middle"), "counterweight-shaft-labyrinth": (24, 76, "middle"),
    "steel-crown-hall": (-6, -42, "middle"), "east-sky-stairs": (0, 44, "middle"),
}

o = []
o.append(f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}"
     font-family="Inter,'Noto Sans TC','Noto Sans CJK TC','PingFang TC','Microsoft JhengHei',sans-serif" role="img" aria-labelledby="title desc">
  <title id="title">084 星穹鋼鐵之城｜全層俯視圖與主路高度剖面</title>
  <desc id="desc">北朝上，等比例俯視，由 floors/floor-084/map.yaml 程序化繪製。主路從西南的星穹王城出發，經鉚火工棚、三衡風橋、子午觀星台、配重井迷宮到東側的鋼冠殿。
    外殼檢修層是工棚下方的可選支路，修好回程梯後形成通往迷宮的捷徑。右側剖面圖顯示主路高度變化。標 * 的座標為暫定。</desc>
  <defs>
    <style>
      .bg {{ fill:#0F1520 }}
      .disc {{ fill:#1A2433; stroke:#3E5068; stroke-width:2 }}
      .shell {{ fill:none; stroke:#56677F; stroke-width:{(65 * S):.1f}; opacity:.35 }}
      .grid {{ stroke:#2A374A; stroke-width:1 }}
      .gridt {{ font-size:12px; fill:#5D6E86 }}
      .safe {{ fill:#E8A255; fill-opacity:.16; stroke:#E8A255; stroke-width:2 }}
      .field {{ fill:#7FA7C9; fill-opacity:.10; stroke:#7FA7C9; stroke-width:1.6 }}
      .lab {{ fill:#9C8BD0; fill-opacity:.16; stroke:#9C8BD0; stroke-width:2 }}
      .boss {{ fill:#6FD0E0; fill-opacity:.18; stroke:#6FD0E0; stroke-width:2.4 }}
      .main {{ fill:none; stroke:#F2C46B; stroke-width:4; stroke-linecap:round; stroke-linejoin:round }}
      .bridge {{ fill:none; stroke:#F2C46B; stroke-width:7; stroke-linecap:round; opacity:.45 }}
      .opt {{ fill:none; stroke:#B9C6D6; stroke-width:2.4; stroke-dasharray:9 7 }}
      .cut {{ fill:none; stroke:#8FE3A8; stroke-width:2.6; stroke-dasharray:2 6; stroke-linecap:round }}
      .badge {{ fill:#0F1520; stroke:#F2C46B; stroke-width:2 }}
      .bn {{ font-size:13px; font-weight:700; fill:#F2C46B; font-family:'JetBrains Mono',Consolas,monospace }}
      .name {{ font-size:18px; font-weight:700; fill:#EEF2F7 }}
      .en {{ font-size:12.5px; fill:#93A3B8 }}
      .sub {{ font-size:12.5px; fill:#B5C1D0 }}
      .lm {{ fill:#EEF2F7 }}
      .star {{ fill:#FFE38A; stroke:#0F1520; stroke-width:1 }}
      .h1 {{ font-size:28px; font-weight:800; fill:#F4F7FB }}
      .h2 {{ font-size:15px; fill:#93A3B8 }}
      .h3 {{ font-size:17px; font-weight:700; fill:#EEF2F7 }}
      .key {{ font-size:14px; fill:#C9D3DF }}
      .axis {{ stroke:#4A5B73; stroke-width:1.2 }}
      .pf {{ fill:#F2C46B; fill-opacity:.12; stroke:none }}
      .pl {{ fill:none; stroke:#F2C46B; stroke-width:3; stroke-linejoin:round }}
      .pdash {{ fill:none; stroke:#B9C6D6; stroke-width:2; stroke-dasharray:6 6 }}
      .note {{ font-size:12.5px; fill:#8798AE }}
    </style>
    <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M0 0L10 5L0 10z" fill="#9FC3E6"/>
    </marker>
  </defs>
  <rect class="bg" width="{W}" height="{H}"/>''')

# header
o.append(t(40, 52, f"第 084 層｜{m['name_zh'].split('：')[-1]}", "h1"))
o.append(t(40, 78, f"{m['name_en']} · 直徑 {m['dimensions']['diameter_m']/1000:.2f} km · 北朝上 · 等比例 · map.yaml v{m['map_version']}", "h2"))

# disc, shell ring, grid
o.append(f'<circle class="disc" cx="{CX}" cy="{CY}" r="{PR}"/>')
ring_mid = sum(m["dimensions"]["outer_shell_ring_m"]) / 2
o.append(f'<circle class="shell" cx="{CX}" cy="{CY}" r="{ring_mid * S:.1f}"/>')
o.append(f'<clipPath id="disc"><circle cx="{CX}" cy="{CY}" r="{PR}"/></clipPath><g clip-path="url(#disc)">')
for v in range(-750, 751, 250):
    o.append(f'<line class="grid" x1="{P(v, 0)[0]:.1f}" y1="{CY - PR}" x2="{P(v, 0)[0]:.1f}" y2="{CY + PR}"/>')
    o.append(f'<line class="grid" x1="{CX - PR}" y1="{P(0, v)[1]:.1f}" x2="{CX + PR}" y2="{P(0, v)[1]:.1f}"/>')
o.append("</g>")
for v in (-500, 500):
    o.append(t(P(v, 0)[0], CY + PR + 18, f"{v:+d}", "gridt", "middle"))
o.append(t(CX, CY + PR + 18, "0", "gridt", "middle"))
o.append(t(CX + 200 * S, CY - PR * .93, "外殼承重環（不開放）", "gridt", "middle"))

# zones
for z in m["zones"]:
    c = z["center"]
    x, y = P(c["x"], c["y"])
    cls = fill.get(z["zone_tag"], "field")
    if "size_m" in z:
        w, h = z["size_m"]["x"] * S, z["size_m"]["y"] * S
        o.append(f'<rect class="{cls}" x="{x - w/2:.1f}" y="{y - h/2:.1f}" width="{w:.1f}" height="{h:.1f}" rx="6" stroke-dasharray="6 4"/>')
    elif "radius_m" in z and z["id"] != "three-balance-wind-bridge":
        o.append(f'<circle class="{cls}" cx="{x:.1f}" cy="{y:.1f}" r="{z["radius_m"] * S:.1f}"/>')

# boss pillars
b = Z["steel-crown-hall"]
bx, by = P(b["center"]["x"], b["center"]["y"])
for a in b["mechanics_geometry"]["load_pillar_angles_deg"]:
    r = (b["radius_m"] - 8) * S
    o.append(f'<rect class="lm" x="{bx + r*math.cos(math.radians(a)) - 2:.1f}" y="{by - r*math.sin(math.radians(a)) - 2:.1f}" width="4" height="4"/>')

# routes: main line follows the bridge span endpoints
br = Z["three-balance-wind-bridge"]["span"]
main = [Z["astral-royal-city"]["center"], Z["rivetfire-workshop"]["center"], br["from"], br["to"],
        Z["meridian-observatory"]["center"], Z["counterweight-shaft-labyrinth"]["center"],
        Z["steel-crown-hall"]["center"], Z["east-sky-stairs"]["center"]]
o.append('<polyline class="bridge" points="%s"/>' % " ".join("%.1f,%.1f" % P(p["x"], p["y"]) for p in (br["from"], br["to"])))
o.append('<polyline class="main" points="%s"/>' % " ".join("%.1f,%.1f" % P(p["x"], p["y"]) for p in main))
hull = Z["hull-maintenance-deck"]
hatch = next(l for l in Z["rivetfire-workshop"]["landmarks"] if l["id"] == "f84-maintenance-hatch")["pos"]
ladder = next(l for l in hull["landmarks"] if l["id"] == "f84-return-ladder")["pos"]
o.append('<polyline class="opt" points="%s"/>' % " ".join("%.1f,%.1f" % P(p["x"], p["y"]) for p in (Z["rivetfire-workshop"]["center"], hatch, hull["center"])))
o.append('<polyline class="cut" points="%s"/>' % " ".join("%.1f,%.1f" % P(p["x"], p["y"]) for p in (hull["center"], ladder, Z["counterweight-shaft-labyrinth"]["center"])))

# landmarks
for z in m["zones"]:
    for l in z.get("landmarks", []):
        pts = [l["pos"]] if "pos" in l else l.get("points", [])
        for p in pts:
            x, y = P(p["x"], p["y"])
            if l["id"] == "f84-wind-flags":
                o.append(f'<path d="M{x:.1f} {y + 6:.1f}V{y - 9:.1f}l11 3.5-11 3.5" fill="#9FC3E6" stroke="#9FC3E6" stroke-width="1.6"/>')
            else:
                o.append(f'<circle class="lm" cx="{x:.1f}" cy="{y:.1f}" r="3.2"/>')
for q in m["side_quest_points"]:
    x, y = P(q["pos"]["x"], q["pos"]["y"])
    pts = " ".join(f"{x + (8 if i % 2 == 0 else 3.4) * math.sin(i * math.pi / 5):.1f},{y - (8 if i % 2 == 0 else 3.4) * math.cos(i * math.pi / 5):.1f}" for i in range(10))
    o.append(f'<polygon class="star" points="{pts}"/>')

# zone badges and labels
for z in m["zones"]:
    c = z["center"]
    x, y = P(c["x"], c["y"])
    o.append(f'<circle class="badge" cx="{x:.1f}" cy="{y:.1f}" r="13"/>')
    o.append(t(x, y + 4.5, num[z["id"]], "bn", "middle"))
    dx, dy, anc = lab[z["id"]]
    star = " *" if z.get("provisional") else ""
    name = z["name_zh"].replace("（守層 Boss 房）", "").replace("（往第 085 層）", "")
    o.append(t(x + dx, y + dy, name + star, "name", anc))
    o.append(t(x + dx, y + dy + 17, f'{z["name_en"].split(" (")[0]} · z {z["floor_z"]:+.0f} m · Lv {z["recommended_level"]}', "en", anc))

# compass, wind, scale
nx, ny = CX + PR - 30, CY - PR + 20
o.append(f'<path d="M{nx} {ny - 26}l9 24h-18z" fill="#EEF2F7"/>' + t(nx, ny + 14, "N", "h3", "middle"))
wx, wy = CX - PR + 40, CY - PR + 70
o.append(f'<line x1="{wx}" y1="{wy}" x2="{wx + 48}" y2="{wy + 48}" stroke="#9FC3E6" stroke-width="3" marker-end="url(#arrow)"/>')
o.append(t(wx - 6, wy - 12, "主風向 西北 → 東南", "key"))
sx, sy = CX - PR + 20, CY + PR + 6
o.append(f'<path d="M{sx} {sy}h{250 * S:.1f}" stroke="#EEF2F7" stroke-width="3"/><path d="M{sx} {sy - 6}v12M{sx + 250 * S:.1f} {sy - 6}v12" stroke="#EEF2F7" stroke-width="2"/>')
o.append(t(sx + 125 * S, sy - 10, "250 m", "key", "middle"))

MAIN_KM = sum(r["distance_m"] for r in m["routes"] if not r.get("optional")) / 1000
# right panel: legend
LX = 1040
o.append(t(LX, 140, "圖例", "h3"))
rows = [
    ('<line x1="0" y1="0" x2="40" y2="0" class="main"/>', f"主路（約 {MAIN_KM:.2f} km）"),
    ('<line x1="0" y1="0" x2="40" y2="0" class="bridge"/><line x1="0" y1="0" x2="40" y2="0" class="main"/>', "三衡風橋（3.6 m 鋼格柵橋面）"),
    ('<line x1="0" y1="0" x2="40" y2="0" class="opt"/>', "可選支路：工棚下行到外殼檢修層"),
    ('<line x1="0" y1="0" x2="40" y2="0" class="cut"/>', "捷徑：修好回程梯後通往配重井"),
    ('<circle cx="20" cy="0" r="11" class="safe"/>', "安全區（王城、工棚、天梯）"),
    ('<circle cx="20" cy="0" r="11" class="field"/>', "野外區"),
    ('<circle cx="20" cy="0" r="11" class="lab"/>', "迷宮區"),
    ('<circle cx="20" cy="0" r="11" class="boss"/>', "守層 Boss 房（Ø78 m，四根承重柱）"),
    ('<path d="M14 6V-9l11 3.5-11 3.5" fill="#9FC3E6" stroke="#9FC3E6" stroke-width="1.6"/>', "風旗"),
    ('<polygon class="star" points="20,-8 22.5,-2.5 28,-2.5 23.5,1 25,7 20,3.5 15,7 16.5,1 12,-2.5 17.5,-2.5"/>', "支線〈星圖借據〉觀測點"),
    ('<circle cx="20" cy="0" r="3.2" class="lm"/>', "地標、NPC 位置、互動裝置"),
]
for i, (g, s) in enumerate(rows):
    y = 172 + i * 30
    o.append(f'<g transform="translate({LX},{y})">{g}</g>' + t(LX + 56, y + 5, s, "key"))

# right panel: elevation profile along main route
order = ["astral-royal-city", "rivetfire-workshop", "three-balance-wind-bridge", "meridian-observatory",
         "counterweight-shaft-labyrinth", "steel-crown-hall", "east-sky-stairs"]
dist = {(r["from"], r["to"]): r["distance_m"] for r in m["routes"]}
pts, d = [], 0.0
for i, zid in enumerate(order):
    if i:
        d += dist[(order[i - 1], zid)]
    pts.append((d, Z[zid]["floor_z"], zid))
total = pts[-1][0]
PX, PY, PW, PH = LX + 40, 650, 480, 280
zmin, zmax = -40, 130
X = lambda v: PX + 16 + v / total * (PW - 32)
Yz = lambda v: PY + PH - (v - zmin) / (zmax - zmin) * PH
o.append(t(LX, 600, "主路高度剖面", "h3"))
o.append(t(LX, 622, "橫軸為沿路距離，縱軸為 floor_z（王城廣場 = 0 m）", "note"))
for v in (-30, 0, 50, 100):
    o.append(f'<line class="grid" x1="{PX}" y1="{Yz(v):.1f}" x2="{PX + PW}" y2="{Yz(v):.1f}"/>' + t(PX - 8, Yz(v) + 4, f"{v:+d}", "gridt", "end"))
o.append(f'<line class="axis" x1="{PX}" y1="{PY + PH}" x2="{PX + PW}" y2="{PY + PH}"/>')
line = " ".join(f"{X(a):.1f},{Yz(b):.1f}" for a, b, _ in pts)
o.append(f'<polygon class="pf" points="{X(0):.1f},{Yz(zmin):.1f} {line} {X(total):.1f},{Yz(zmin):.1f}"/>')
o.append(f'<polyline class="pl" points="{line}"/>')
# labyrinth dip (L2/L3) shown dashed between shaft and hall
lab_z = [lv["floor_z"] for lv in Z["counterweight-shaft-labyrinth"]["levels"]]
a6, a7 = pts[4][0], pts[5][0]
dip = [(a6, lab_z[0]), (a6 + (a7 - a6) * .25, lab_z[1]), (a6 + (a7 - a6) * .45, lab_z[2]), (a6 + (a7 - a6) * .8, lab_z[3]), (a7, Z["steel-crown-hall"]["floor_z"])]
o.append('<polyline class="pdash" points="%s"/>' % " ".join(f"{X(a):.1f},{Yz(b):.1f}" for a, b in dip))
o.append(t(X(a6 + (a7 - a6) * .45) + 8, Yz(lab_z[2]) + 18, "迷宮 L2–L3 下探", "note"))
hz = Z["hull-maintenance-deck"]["floor_z"]
hx = X(pts[1][0] + 120)
o.append(f'<line class="pdash" x1="{X(pts[1][0]):.1f}" y1="{Yz(pts[1][1]):.1f}" x2="{hx:.1f}" y2="{Yz(hz):.1f}"/>')
o.append(t(hx + 6, Yz(hz) + 4, "05 檢修層 −30 m", "note"))
for a, b, zid in pts:
    x, y = X(a), Yz(b)
    o.append(f'<circle class="badge" cx="{x:.1f}" cy="{y:.1f}" r="11"/>' + t(x, y + 4, num[zid], "bn", "middle"))
o.append(t(X(0), PY + PH + 22, "0 m", "gridt", "middle") + t(X(total), PY + PH + 22, f"{total:,.0f} m", "gridt", "middle"))

# footer
o.append(t(LX, 1010, "主要區域座標沿用 README.md；標 * 為暫定。實機 v1 將主路壓縮為約 248 m 直線主環，", "note"))
o.append(t(LX, 1030, "對照表見 map.yaml 的 demo_mapping。AI 協作草稿，待層主 @Angus20030 審校。", "note"))
o.append("</svg>\n")

open(out, "w", encoding="utf-8").write("\n".join(o))
print("wrote", out)
