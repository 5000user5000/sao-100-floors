"""第 33 層怪物雕塑。用法：python3 bake-creatures.py <輸出資料夾>（需要 numpy、scipy、scikit-image、fast-simplification）"""
import sys, numpy as np
from sculpt import Clay, bake, rgb, noise
SHELL, PLATE, JOINT, DARK, SAND = 0x80452f, 0x9c6546, 0xb8966a, 0x2b1b15, 0xc4a87e
def chitin(seed, sand=.0, amt=.13, scale=20.):
    """甲殼：斑駁、稜線磨亮；sand 會在縫隙與朝上處積沙"""
    n = noise((96, 96, 96), 1.5, seed); fine = noise((96, 96, 96), 1.0, seed + 1)
    def f(P, N, C, occ):
        q = (P * scale).astype(int) % 96; m, g = n[q[:, 0], q[:, 1], q[:, 2]], fine[q[:, 0], q[:, 1], q[:, 2]]; C[:, :3] *= (1 + amt * m + .05 * g)[:, None]; C[:, 3] += .06 * m
        if sand: s = np.clip(((1 - occ) * 1.7 + N[:, 1] * .35 - .52 + m * .12) * 2.4, 0, 1) * np.clip(N[:, 1] + .45, 0, 1) * sand; C[:, :3] += (rgb(SAND) * (1 + .08 * g)[:, None] - C[:, :3]) * s[:, None]; C[:, 3] += (.95 - C[:, 3]) * s
        return C
    return f
def tergite(c, y, z, w, h, l, col, tilt=.12, k=.05, ribs=3, r=None):
    """背板：前緣壓在前一節下方，後緣外翻，帶稜與顆粒"""
    c.ell([0, y, z], [w, h, l], col, k, rot=(-tilt, 0, 0), rough=.42)
    n = 15
    for i in range(n):
        a = -1.25 + 2.5 * i / (n - 1); x, yy = np.sin(a) * w * .99, y + np.cos(a) * h * .97; zb = z - l * .62; c.ell([x * .985, yy * 1. - .02 + tilt * l * .1, zb], [w * .105, h * .1, l * .16], col, .05, rough=.38)
    for q in np.linspace(-.62, .62, ribs): x = q * w; yy = y + h * np.sqrt(1 - q * q); c.cap([x * .92, yy - .01, z + l * .5], [x, yy + h * .06, z - l * .55], h * .035, h * .075, col, h * .12, rough=.4)
def body(tris):
    c = Clay([-2.35, .85, -4.75], [2.35, 3.85, 4.75], .047); r = np.random.default_rng(3)
    c.ell([0, 1.78, -1.25], [1.36, .56, 2.95], JOINT, .15, rough=.85); c.ell([0, 1.75, 1.6], [1.45, .6, 1.8], JOINT, .15, rough=.85)
    for i in range(7): z = .7 - i * .72; w = 1.72 - abs(i - 2) * .14; c.ell([0, 1.55, z], [w * .72, .36, .33], JOINT, .06, rough=.8) # 腹板
    for i in range(6, -1, -1):
        z = .75 - i * .72; w = 1.72 - abs(i - 2) * .14; tergite(c, 2.28 - i * .02, z, w, .84 - i * .035, .6, SHELL if i % 2 else PLATE)
        for q in (-.72, -.38, 0, .38, .72): h = (.42 if q == 0 else .33) * r.uniform(.85, 1.15); x = q * w; y = 2.28 - i * .02 + (.84 - i * .035) * np.sqrt(1 - q * q); c.horn([[x, y - .06, z - .2], [x * 1.05, y + h * .75, z - .28], [x * 1.08, y + h, z - .62]], .12, .012, DARK, .07, n=6, rough=.3)
        for k in (-1, 1): c.horn([[k * w * .9, 2.1, z - .1], [k * w * 1.13, 2.06, z - .22], [k * w * 1.18, 1.98, z - .56]], .13, .015, PLATE, .07, n=5, rough=.4)
    # 頭胸甲：前緣凹口、中溝、放射稜與顆粒
    c.ell([0, 2.12, 2.1], [1.76, .86, 1.75], SHELL, .06, rough=.4); c.ell([0, 2.5, 2.0], [1.32, .6, 1.42], PLATE, .12, rough=.4); c.ell([0, 2.3, 3.95], [.42, .5, .4], DARK, .15, cut=True)
    c.cap([0, 3.16, 2.05], [0, 3.02, .85], .055, .07, DARK, .08, cut=True); c.cap([0, 3.15, 2.8], [0, 2.75, 3.5], .05, .07, DARK, .08, cut=True)
    for k in (-1, 1):
        for a in (.5, .95, 1.4, 1.9): d = np.array([np.sin(a) * k, 0, np.cos(a)]); p = [d * t * [1.62, 0, 1.62] + [0, 2.15 + .93 * np.sqrt(max(0, 1 - t * t * .95)), 2.05] for t in (.3, .6, .93)]; c.horn(p, .05, .085, PLATE, .1, n=5, rough=.38)
        for i in range(11): a = .25 + i * .22; c.horn([[k * np.sin(a) * 1.68, 2.12, 2.1 + np.cos(a) * 1.66], [k * np.sin(a) * 1.86, 2.1, 2.1 + np.cos(a) * 1.82], [k * np.sin(a) * 1.96, 2.04, 2.06 + np.cos(a) * 1.9]], .11, .02, DARK if i % 2 else PLATE, .06, n=4, rough=.35)
        c.ell([k * .24, 3.06, 2.52], [.22, .19, .24], DARK, .08, rough=.3); c.ell([k * .26, 3.14, 2.56], [.16, .16, .17], DARK, .02, cut=True)
        for i in range(3): p = [k * (1.0 + i * .13), 2.56 - i * .06, 3.15 - i * .24]; c.ell(p, [.15, .15, .15], DARK, .05, rough=.3)
        # 鉗狀口器
        c.ell([k * .4, 1.95, 3.5], [.36, .34, .52], PLATE, .06, rough=.38); c.horn([[k * .5, 1.95, 3.8], [k * .56, 1.72, 4.3], [k * .2, 1.42, 4.5]], .17, .02, DARK, .05, n=7, rough=.25); c.horn([[k * .3, 1.95, 3.85], [k * .2, 1.85, 4.2], [k * .12, 1.6, 4.4]], .12, .02, DARK, .05, n=6, rough=.25)
        for i in range(3): c.horn([[k * (.5 - i * .06), 1.72 - i * .05, 4.12 + i * .1], [k * (.4 - i * .06), 1.64 - i * .05, 4.16 + i * .1], [k * (.33 - i * .05), 1.58 - i * .05, 4.16 + i * .1]], .05, .01, DARK, .02, n=3)
        for i in range(4): z = 2 - i * .95; c.ell([k * 1.24, 1.9, z], [.42, .4, .42], SHELL, .1, rough=.42); c.ring([k * 1.5, 1.98, z], .3, .06, PLATE, .05, rot=(0, 0, k * 1.35), rough=.4) # 基節
        c.ell([k * 1.3, 2.05, 3.0], [.5, .48, .5], SHELL, .1, rough=.42)
    for i in range(230): # 顆粒
        a, u = r.uniform(0, 6.283), np.sqrt(r.uniform(.05, .95)); x, zz = np.cos(a) * u * 1.66, 2.1 + np.sin(a) * u * 1.62; y = max(2.12 + .86 * np.sqrt(max(0, 1 - (x / 1.76) ** 2 - ((zz - 2.1) / 1.75) ** 2)), 2.5 + .6 * np.sqrt(max(0, 1 - (x / 1.32) ** 2 - ((zz - 2) / 1.42) ** 2))); s = r.uniform(.05, .1); c.ell([x, y, zz], [s, s * .9, s], PLATE if r.random() < .6 else DARK, .045, rough=.35)
    for a, b in (([-1.0, 3.0, 2.7], [-.35, 3.2, 1.7]), ([.9, 2.95, .95], [1.25, 2.75, .3]), ([.75, 2.98, -.6], [1.1, 2.75, -1.1])): c.cap(a, b, .05, .035, 0x5a2a18, .04, cut=True) # 刀痕
    return c.warp(.006, 1.3, 3).paint(chitin(3, 1.)).mesh(tris)
def tail(tris):
    """尾節：+Z 朝尾端，半長約 .8"""
    c = Clay([-1.05, -1.0, -1.05], [1.05, 1.5, 1.15], .029); r = np.random.default_rng(6); c.ell([0, 0, .72], [.5, .48, .36], 0x7d5c40, .06, rough=.85); c.ell([0, 0, -.68], [.52, .5, .3], 0x7d5c40, .06, rough=.85); c.ell([0, 0, 0], [.76, .72, .78], SHELL, .06, rough=.42)
    for i in range(18):
        a = i / 18 * 6.283; d = np.array([np.cos(a), np.sin(a) * .95, 0]); c.ell(d * .62 + [0, 0, .58], [.13, .13, .12], PLATE, .05, rough=.38); c.ell(d * .66 + [0, 0, -.5], [.12, .12, .1], SHELL, .05, rough=.4)
    for a in (.45, 1.05, 1.57, 2.09, 2.69, 3.6, 4.4, 5.05, 5.8): d = np.array([np.cos(a), np.sin(a) * .95, 0]); c.cap(d * .72 + [0, 0, -.5], d * .74 + [0, 0, .55], .05, .085, PLATE, .07, rough=.38)
    for a, h in ((.45, .28), (1.05, .4), (2.09, .4), (2.69, .28)):
        d = np.array([np.cos(a), np.sin(a) * .95, 0])
        for z, s in ((.38, 1), (-.02, .66), (-.36, .45)): c.horn([d * .7 + [0, 0, z], d * (.76 + h * s * .7) + [0, 0, z - .02], d * (.78 + h * s) + [0, 0, z - .22 * s]], .11 * s ** .5, .012, DARK, .05, n=5, rough=.28)
    for i in range(60): a, z = r.uniform(0, 6.283), r.uniform(-.45, .45); q = np.sqrt(1 - (z / .78) ** 2); s = r.uniform(.025, .05); c.ell([np.cos(a) * .76 * q, np.sin(a) * .72 * q, z], [s, s, s], PLATE, .03, rough=.36)
    return c.warp(.004, 1.3, 4).paint(chitin(6, .9)).mesh(tris)
def sting(tris):
    c = Clay([-.95, -1.35, -1.1], [.95, 1.0, 2.6], .03); c.ell([0, 0, -.72], [.5, .5, .4], 0x7d5c40, .06, rough=.85); c.ell([0, 0, -.42], [.62, .6, .42], SHELL, .06, rough=.42)
    for i in range(7): # 包住毒囊的骨籠
        a = i / 7 * 6.283 + .45; d = np.array([np.cos(a), np.sin(a), 0]); c.horn([d * .52 + [0, 0, -.4], d * .84 + [0, .03, -.05], d * .82 + [0, .02, .45], d * .3 + [0, 0, .82]], .095, .06, PLATE, .06, n=9, rough=.36)
    c.ell([0, 0, .82], [.36, .34, .26], SHELL, .06, rough=.4); c.horn([[0, 0, .8], [0, .1, 1.5], [0, -.35, 2.15], [0, -1.15, 2.32]], .27, .012, DARK, .06, n=14, rough=.18); c.cap([0, .2, 1.1], [0, .06, 1.7], .03, .02, PLATE, .04)
    for k in (-1, 1): c.horn([[k * .2, .15, .95], [k * .34, .3, 1.1], [k * .36, .26, 1.35]], .08, .01, DARK, .04, n=5, rough=.25)
    return c.warp(.004, 1.3, 5).paint(chitin(7, .6)).mesh(tris)
def venom(tris):
    c = Clay([-.8, -.8, -.7], [.8, .8, 1.0], .035); c.ell([0, 0, .15], [.62, .62, .62], 0xd2dc4e, .02, rough=.2); r = np.random.default_rng(3)
    for i in range(26): d = r.normal(size=3); d /= np.linalg.norm(d); s = r.uniform(.08, .17); c.ell(d * .56 + [0, 0, .15], [s, s, s], 0xb8cc3a if i % 3 else 0xe6e88a, .1, rough=.2)
    return c.warp(.008, 1.6, 3).mesh(tris, ao=.4)
def palm(tris):
    """螯掌：+Z 朝指尖，指關節在 z=1.45"""
    c = Clay([-1.15, -.9, -.65], [1.15, 1.05, 2.1], .034); r = np.random.default_rng(8); c.ell([0, 0, -.2], [.42, .4, .38], JOINT, .08, rough=.85); c.ell([0, 0, .72], [.86, .62, 1.1], SHELL, .06, rough=.4); c.ell([0, .28, .66], [.62, .42, .92], PLATE, .1, rough=.38)
    for k in (-1, 1): c.ell([k * .43, 0, 1.42], [.4, .38, .36], SHELL, .1, rough=.4); c.ring([k * .43, 0, 1.6], .3, .06, PLATE, .05, rot=(1.57, 0, 0), rough=.36)
    for q in (-.62, -.3, 0, .3, .62): c.horn([[q * .5, .52, -.1], [q * .95, .72 - abs(q) * .35, .6], [q * .85, .5 - abs(q) * .2, 1.35]], .06, .115, PLATE, .05, n=7, rough=.34)
    for k in (-1, 1):
        for i in range(5): z = .05 + i * .28; c.horn([[k * .8 * np.sqrt(max(.1, 1 - ((z - .7) / 1.12) ** 2)), .06, z], [k * 1.0 * np.sqrt(max(.1, 1 - ((z - .7) / 1.12) ** 2)), .1, z + .03], [k * 1.06 * np.sqrt(max(.1, 1 - ((z - .7) / 1.12) ** 2)), .1, z + .14]], .085, .012, DARK, .05, n=4, rough=.3)
    for i in range(80): d = r.normal(size=3); d /= np.linalg.norm(d); s = r.uniform(.03, .06); c.ell([d[0] * .86, d[1] * .62, .72 + d[2] * 1.05], [s, s, s], PLATE if i % 3 else DARK, .035, rough=.35)
    return c.warp(.004, 1.3, 6).paint(chitin(9, .9)).mesh(tris)
def finger(tris, plate):
    """螯指：內緣在 -X，帶鋸齒"""
    col = PLATE if plate else SHELL; c = Clay([-.7, -.55, -.35], [.85, .6, 2.35], .027); pts = [[0, 0, 0], [.42, .02, .55], [.42, .02, 1.3], [-.28, -.02, 2.15]]
    c.ell([0, 0, 0], [.34, .32, .32], JOINT, .06, rough=.85); c.horn(pts, .33, .05, col, .08, n=16, flat=(1, 1.12), rough=.38); B = lambda t: sum(np.array(p) * w for p, w in zip(pts, ((1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3)))
    for i in range(9): t = .16 + i * .09; p = B(t); R = .33 - .28 * t; s = (.13 if i % 3 == 1 else .085) * (1.1 - t * .5); c.horn([p + [-R * .8, 0, 0], p + [-R - s, 0, .01], p + [-R - s * 1.5, 0, .05]], s * .75, .012, DARK, .03, n=4, rough=.22)
    c.horn([B(.82), B(.92), B(1.) + [-.05, 0, .03]], .13, .03, DARK, .06, n=5, rough=.2)
    for q in (-.5, .5): c.horn([B(.08) + [.1, q * .5, 0], B(.45) + [.12, q * .42, 0], B(.8) + [.06, q * .2, 0]], .045, .03, PLATE if not plate else SHELL, .06, n=8, rough=.36)
    return c.warp(.003, 1.3, 7).paint(chitin(11, .6)).mesh(tris)
def limb(tris, L, r0, r1, col, spines=5, h=.022, swell=1.25, seed=1, side=1, sand=.8, claw=False, joint=True):
    """節肢：+Y 為遠端，中心在原點；兩端有膨大的關節"""
    m = max(r0, r1) * 1.6 + .08; c = Clay([-m, -L / 2 - m, -m], [m, L / 2 + m, m], h); y0, y1 = -L / 2, L / 2; r = np.random.default_rng(seed)
    q = 1.22 # 前後壓扁，截面呈稜形
    if joint: c.ell([0, y0 + r0 * .15, 0], [r0 * .8, r0 * .7, r0 * .62], JOINT, r0 * .25, rough=.85)
    n = 1 if claw else 3; ys = np.linspace(y0 + r0 * .35, y1 - (0 if claw else r1 * .55), n + 1); R = lambda y: r0 + (r1 - r0) * (y - y0) / L
    for i in range(n): c.cap([0, ys[i], 0], [0, ys[i + 1], 0], R(ys[i]) * .8, R(ys[i + 1]) * (1.02 if n > 1 else .9), col, r0 * .06, flat=(2, q), rough=.4) # 層疊套筒
    for i in range(n):
        for a in (0, 1.05, 2.1, 3.14, 4.2, 5.24): d = np.array([np.cos(a), 0, np.sin(a) / q]); c.cap(d * R(ys[i]) * .82 + [0, ys[i] + L * .03, 0], d * R(ys[i + 1]) * 1.04 + [0, ys[i + 1], 0], r0 * .07, r0 * .15, PLATE if col == SHELL else SHELL, r0 * .12, rough=.34)
    if not claw:
        c.slab([0, y1 + r1 * .95, 0], [r1 * 2, r1 * .75, r1 * 2], DARK, r1 * .15, cut=True)
        for k in (-1, 1): c.ell([0, y1 - r1 * .1, k * r1 * .72], [r1 * .62, r1 * .5, r1 * .3], col, r1 * .12, rough=.36); c.horn([[0, y1 - r1 * .3, k * r1 * .9], [r1 * .3, y1 + r1 * .1, k * r1 * 1.1], [r1 * .2, y1 + r1 * .55, k * r1 * 1.1]], r1 * .24, r1 * .04, DARK, r1 * .1, n=4, rough=.3)
    for i in range(spines): t = (i + .7) / (spines + .6); W = (r0 + (r1 - r0) * t) * 1.05; a = (i % 2) * .7 - .35; d = np.array([np.cos(a), 0, np.sin(a)]) * side; y = y0 + L * t; c.horn([d * W * .7 + [0, y, 0], d * W * 1.4 + [0, y + W * .3, 0], d * W * 1.6 + [0, y + W, 0]], W * .26, W * .05, DARK, W * .15, n=4, rough=.28)
    for i in range(24): a, t = r.uniform(0, 6.283), r.uniform(.1, .9); W = R(y0 + L * t) * .93; c.ell([np.cos(a) * W, y0 + L * t, np.sin(a) * W / q], [r0 * .09] * 3, PLATE, r0 * .08, rough=.36)
    if claw: [c.horn([[0, y1 - r1, 0], [k * r1 * 1.2, y1 - r1 * .2, 0], [k * r1 * 1.3, y1 + r1 * .9, 0]], r1 * .7, r1 * .12, DARK, r1 * .3, n=5, rough=.2) for k in (-1, 1)]
    return c.warp(h * .1, 1.2, seed).paint(chitin(seed + 20, sand, scale=20 if L > 1 else 50)).mesh(tris)
W_Y, W_B, W_R = 0xcf9f48, 0x2e2119, 0x8f5233
def w_body(tris):
    """胸與頭：頭在 +Z"""
    c = Clay([-.46, -.5, -.42], [.46, .5, 1.06], .0098); r = np.random.default_rng(4); c.ell([0, .02, .12], [.33, .33, .4], W_R, .03, rough=.55); c.ell([0, .16, .1], [.26, .22, .3], W_B, .05, rough=.6); c.ell([0, -.02, -.24], [.2, .2, .16], W_B, .05, rough=.5); c.ell([0, 0, .44], [.13, .13, .12], W_B, .04, rough=.6)
    c.ell([0, .02, .66], [.255, .25, .2], W_R, .03, rough=.42); c.ell([0, -.1, .76], [.15, .13, .12], W_Y, .04, rough=.4); c.ell([0, .16, .76], [.12, .08, .1], W_Y, .04, rough=.4)
    for i in range(3): c.ell([(i - 1) * .05, .27 + (i == 1) * .02, .66], [.024, .02, .024], 0x160c08, .008, rough=.1)
    for k in (-1, 1):
        c.ell([k * .19, .05, .72], [.115, .175, .125], W_B, .02, rough=.3); c.ell([k * .27, .14, .16], [.1, .09, .14], W_Y, .04, rough=.5); c.cap([k * .12, .36, .3], [k * .13, .34, -.06], .018, .018, W_Y, .03)
        c.horn([[k * .1, -.18, .76], [k * .22, -.3, .88], [k * .14, -.42, .95], [k * .01, -.42, .96]], .058, .01, W_B, .025, n=8, rough=.22)
        for i in range(3): c.horn([[k * (.15 - i * .03), -.35 - i * .02, .92 + i * .012], [k * (.1 - i * .03), -.36 - i * .02, .93 + i * .012], [k * (.075 - i * .025), -.345 - i * .02, .93 + i * .012]], .02, .004, W_B, .01, n=3, rough=.2)
        for i in range(3): c.ell([k * .2, -.2, .32 - i * .22], [.09, .1, .09], W_B, .03, rough=.4)
    for i in range(420): # 絨毛束
        d = r.normal(size=3); d /= np.linalg.norm(d)
        if d[1] < -.35: continue
        p = d * [.32, .33, .39] + [0, .02, .12]; q = p + d * [.055, .055, .055] + [0, -.01, -.045]; c.cap(p, q, .013, .003, W_Y if p[2] > .3 or r.random() < .35 else 0x5a3a22, .01, rough=.95)
    return c.warp(.0012, 1.2, 3).paint(chitin(5, 0, .1, 40)).mesh(tris)
def w_abd(tris):
    c = Clay([-.42, -.72, -1.95], [.42, .4, .16], .0115); c.cap([0, 0, .06], [0, -.01, -.16], .075, .085, W_B, .03, rough=.4); Rr = [.2, .315, .325, .29, .235, .165, .095]
    for i in range(6, -1, -1):
        z = -.26 - i * .2; y = -.02 - i * .012 - (i / 6) ** 2 * .2; R = Rr[i]; c.ell([0, y, z], [R, R * .95, .185], W_B, .015, rough=.32); c.ell([0, y + .004, z + .015], [R * 1.03, R * .98, .13], W_Y, .012, rough=.34)
        for q in range(12): a = q / 12 * 6.283; c.ell([np.cos(a) * R * .98, y + np.sin(a) * R * .93, z - .055], [R * .2, R * .15, .035], W_B, .02, rough=.3) # 黑帶齒狀邊
        for k in (-1, 1): c.ell([k * R * .62, y + R * .72, z + .05], [.032, .02, .03], W_B, .01, rough=.3)
    c.horn([[0, -.3, -1.48], [0, -.36, -1.68], [0, -.5, -1.88]], .05, .004, 0x1a0e0a, .02, n=8, rough=.15)
    return c.warp(.0014, 1.2, 4).paint(chitin(6, 0, .1, 40)).mesh(tris)
def w_leg(tris):
    """整條蜂足，髖在原點，朝 +X 外伸再下垂"""
    c = Clay([-.08, -.95, -.32], [.56, .22, .16], .0085); c.horn([[0, 0, 0], [.16, .1, .02], [.3, -.02, 0]], .05, .042, W_B, .01, n=5, rough=.35); c.ell([.3, -.02, 0], [.048, .048, .048], W_Y, .01, rough=.4); c.horn([[.3, -.02, 0], [.42, -.2, -.02], [.4, -.45, -.06]], .042, .024, W_Y, .01, n=6, rough=.4); c.horn([[.4, -.45, -.06], [.4, -.65, -.1], [.45, -.82, -.2]], .024, .012, W_B, .01, n=6, rough=.35)
    for i in range(6): p = np.array([.41 - i * .002, -.2 - i * .05, -.03 - i * .006]); c.cap(p, p + [.05, -.035, -.02], .009, .003, W_B, .006)
    for k in (-1, 1): c.horn([[.45, -.82, -.2], [.47, -.87, -.2 + k * .03], [.46, -.92, -.2 + k * .04]], .012, .003, W_B, .005, n=3)
    return c.mesh(tris)
def c_seg(tris):
    c = Clay([-.66, -.02, -.52], [.66, .92, .5], .0125); r = np.random.default_rng(5); w = .5; c.ell([0, .28, 0], [w * .84, .2, .38], JOINT, .03, rough=.7); c.ell([0, .4, .02], [w, .22, .39], SHELL, .025, rough=.36)
    for i in range(13): a = -1.35 + 2.7 * i / 12; c.ell([np.sin(a) * w * .98, .38 + np.cos(a) * .215, -.25], [.07, .035, .09], PLATE, .03, rough=.34) # 後緣翻邊
    for k in (-1, 1):
        c.cap([k * .2, .6, .24], [k * .22, .635, -.3], .018, .03, PLATE, .03, rough=.34); c.horn([[k * .27, .56, -.08], [k * .33, .76, -.12], [k * .36, .84, -.32]], .06, .007, DARK, .03, n=5, rough=.25); c.horn([[k * .47, .38, -.1], [k * .57, .36, -.16], [k * .6, .33, -.36]], .055, .007, PLATE, .03, n=4, rough=.3); c.ell([k * .4, .28, 0], [.09, .09, .1], DARK, .03, rough=.4)
    c.cap([0, .625, .25], [0, .62, -.28], .014, .014, DARK, .02, cut=True)
    for i in range(34): x, z = r.uniform(-.42, .42), r.uniform(-.2, .3); q = 1 - (x / w) ** 2 - ((z - .02) / .39) ** 2; s = r.uniform(.012, .024); q > .1 and c.ell([x, .4 + .22 * np.sqrt(q), z], [s, s, s], PLATE, .014, rough=.35)
    return c.warp(.0014, 1.2, 4).paint(chitin(8, .55, .13, 40)).mesh(tris)
def c_head(tris):
    c = Clay([-.62, -.05, -.42], [.62, .82, 1.32], .0115); c.ell([0, .38, 0], [.44, .24, .42], PLATE, .03, rough=.34); c.ell([0, .27, .02], [.36, .2, .36], JOINT, .03, rough=.7); c.ell([0, .52, -.05], [.26, .12, .28], SHELL, .04, rough=.34); c.cap([0, .63, .2], [0, .62, -.3], .014, .02, DARK, .025, cut=True)
    for k in (-1, 1):
        c.ell([k * .22, .5, .25], [.1, .085, .1], DARK, .025, rough=.3); c.ell([k * .235, .52, .29], [.062, .062, .062], DARK, .01, cut=True); c.ell([k * .24, .26, .28], [.13, .12, .16], SHELL, .04, rough=.34)
        p = [np.array([k * (.16 + .3 * t ** 1.3), .55 + .22 * np.sin(t * 2.2), .32 + .92 * t]) for t in np.linspace(0, 1, 12)]
        for i in range(11): c.cap(p[i], p[i + 1], .026 - i * .0013, .02 - i * .0011, DARK if i % 2 else PLATE, .006, rough=.35) # 觸角
        c.horn([[k * .1, .2, .34], [k * .13, .14, .46], [k * .06, .1, .52]], .035, .006, DARK, .015, n=4)
        c.horn([[k * .36, .4, -.1], [k * .48, .42, -.2], [k * .5, .38, -.36]], .06, .008, DARK, .03, n=4, rough=.25)
    return c.warp(.0014, 1.2, 5).paint(chitin(9, .4, .13, 40)).mesh(tris)
def c_jaw(tris):
    """毒顎，關節在原點，朝 +Z 內彎（-X）"""
    c = Clay([-.34, -.14, -.12], [.26, .14, .62], .0085); c.ell([0, 0, 0], [.1, .095, .1], SHELL, .02, rough=.35); c.horn([[0, 0, 0], [.2, .01, .2], [.14, 0, .42], [-.2, -.01, .54]], .088, .008, DARK, .02, n=11, rough=.18)
    for i in range(3): c.horn([[.06 - i * .01, 0, .2 + i * .08], [-.01, 0, .22 + i * .085], [-.05, 0, .25 + i * .085]], .03, .005, DARK, .012, n=3, rough=.2)
    return c.mesh(tris)
def c_leg(tris):
    """蜈蚣足，根在原點，朝 +X"""
    c = Clay([-.08, -.45, -.12], [.72, .3, .12], .0092); c.horn([[0, 0, 0], [.2, .16, 0], [.42, .13, 0]], .06, .045, JOINT, .01, n=6, rough=.6); c.ell([.42, .13, 0], [.052, .052, .052], SHELL, .01, rough=.4); c.horn([[.42, .13, 0], [.58, 0, 0], [.6, -.36, -.03]], .045, .006, DARK, .012, n=9, rough=.25)
    for i in range(3): c.horn([[.2 + i * .09, .13, 0], [.22 + i * .09, .19, 0], [.27 + i * .09, .22, 0]], .02, .004, DARK, .01, n=3)
    return c.mesh(tris)
if __name__ == '__main__':
    bake(sys.argv[1] + '/creatures.glb', dict(
        s_body=(body, 46000), s_tail=(tail, 6500), s_sting=(sting, 7000), s_venom=(venom, 1600), s_palm=(palm, 7500), s_fix=(finger, 3600, False), s_mov=(finger, 3600, True),
        s_leg1=(limb, 2600, 2.4, .3, .26, SHELL, 5), s_leg2=(limb, 2200, 2.2, .24, .17, PLATE, 6, .022, 1.15, 2), s_leg3=(limb, 1500, 1.7, .15, .06, DARK, 3, .018, 1.05, 3, 1, .5, True), s_arm1=(limb, 2800, 1.7, .42, .36, SHELL, 4, .027, 1.2, 4), s_arm2=(limb, 2800, 1.6, .4, .4, PLATE, 5, .027, 1.3, 5),
        w_body=(w_body, 9000), w_abd=(w_abd, 6500), w_leg=(w_leg, 900), c_head=(c_head, 5200), c_seg=(c_seg, 3200), c_jaw=(c_jaw, 700), c_leg=(c_leg, 420)), 'w_body w_abd c_seg c_head'.split())
