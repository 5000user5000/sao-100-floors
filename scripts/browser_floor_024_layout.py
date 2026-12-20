"""Phone layouts: the quest box never covers the minimap, and a notch pushes the corner controls inward."""

SIZES = ((844,390),(915,412),(390,844))
RECT = """s => { const e = document.querySelector(s); if (!e || e.hidden || !e.offsetWidth) return null;
  const r = e.getBoundingClientRect(); return [r.left,r.top,r.right,r.bottom]; }"""
LONG = "出北橋門 → 東北步橋 → 蘆葦淺灘 → 沉沒舊城 → 水閘石階 · 找禾恩 · 向裁判桌取得路線圖 · "*3
CORNERS = (("header","left"),("nav:not([aria-label])","right"),("#stick","left"),("#minimap","right"))


def touches(a, b):
    return a and b and a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]


def run(session):
    for width, height in SIZES:
        with session(viewport=dict(width=width,height=height),has_touch=True,is_mobile=True) as page:
            page.evaluate("document.querySelector('#board').textContent = arguments[0]".replace("arguments[0]",repr(LONG)))
            page.wait_for_timeout(300)
            box = page.evaluate(RECT,"aside")
            assert box and box[2] - box[0] > 100, f"{width}x{height}: the quest box is missing"
            assert not touches(box,page.evaluate(RECT,"#minimap")), f"{width}x{height}: the quest box covers the minimap {box}"
            assert box[0] >= 0 and box[2] <= width and box[3] <= height, f"{width}x{height}: the quest box leaves the screen {box}"
            for name, size in (("--sl",47),("--sr",47),("--st",21),("--sb",21)):
                page.evaluate("([n,v]) => document.documentElement.style.setProperty(n,v+'px')",[name,size])
            page.wait_for_timeout(100)
            for selector, side in CORNERS:
                rect = page.evaluate(RECT,selector)
                if not rect:
                    continue
                edge = rect[0] if side == "left" else width - rect[2]
                assert edge >= 46 or edge > 100, f"{width}x{height}: {selector} is {edge:.0f}px from the {side} edge, inside the notch"
            for selector in ("header","nav:not([aria-label])","#minimap"):
                rect = page.evaluate(RECT,selector)
                assert not rect or rect[1] >= 21 - 1, f"{width}x{height}: {selector} is {rect[1]:.0f}px from the top, inside the notch"
            assert page.evaluate(RECT,"aside")[3] <= height - 21 + 1, f"{width}x{height}: the quest box reaches the home bar"
