# The System's app icon in every skin (idea 5): the same mark (an open hexagon with a diamond in the middle, as in
# assets/icon.png) in the skin's colours, over the skin's background with a little of its motif.
# python3 make_icons.py <out_dir>   → <skin>.png, 1024×1024 RGB (no transparency).
import math, random, sys, os
import numpy as np, cv2, cairocffi as cairo

S = 1024
OUTER = [(510,136),(195,318),(195,705),(512,887),(802,718),(751,632),(510,770),(297,647),(296,377),(511,253),(751,391),(802,303)]
DIAMOND = [(511,410),(410,512),(512,613),(613,511)]

def hx(h, a=1.0):
    h = h.lstrip('#'); return (int(h[0:2],16)/255, int(h[2:4],16)/255, int(h[4:6],16)/255, a)
def mix(a, b, t):
    A, B = hx(a), hx(b); return '#%02X%02X%02X' % tuple(round((A[i]*(1-t)+B[i]*t)*255) for i in range(3))

SKINS = {
  # common: colours only
  "shadow":  dict(bg="#04050B", glow="#1A2244", hi="#EEF2FA", mid="#93A6D3", lo="#5A6CA0", core="#EEF2FA"),
  "frost":   dict(bg="#010608", glow="#0A3E4C", hi="#F0FCFD", mid="#A3DDE6", lo="#5BAFBF", core="#F0FCFD"),
  "ember":   dict(bg="#070302", glow="#4A250E", hi="#FFF4EA", mid="#F2B48A", lo="#CF7F4C", core="#FFF4EA"),
  "jade":    dict(bg="#010604", glow="#0C3D2B", hi="#EEFAF4", mid="#93D4B4", lo="#4FA57D", core="#EEFAF4"),
  "mono":    dict(bg="#050505", glow="#2A2C31", hi="#FFFFFF", mid="#D0D0D0", lo="#9A9A9A", core="#FFFFFF"),
  # rare and legendary: colours and a little of their backdrop
  "redgate": dict(bg="#070102", glow="#4A0E0E", hi="#FFF0EC", mid="#EE7A62", lo="#C2402E", core="#F2A66A", motif="embers"),
  "association": dict(bg="#02050C", glow="#1C2848", hi="#FFF7E2", mid="#E2C277", lo="#B08A38", core="#FFF7E2", motif="grid"),
  "abyss":   dict(bg="#000607", glow="#04404A", hi="#ECFFFB", mid="#6FD2BF", lo="#2E9688", core="#BDF2E8", motif="stars"),
  "sakura":  dict(bg="#090507", glow="#36101F", hi="#FFF3F6", mid="#F0AFC1", lo="#C97A93", core="#FFF3F6", motif="petals"),
  "snow":    dict(bg="#02060B", glow="#1A3A5C", hi="#FFFFFF", mid="#BFE3FF", lo="#7FAEDB", core="#FFFFFF", motif="snow"),
  "storm":   dict(bg="#03050A", glow="#1A2440", hi="#F3F7FF", mid="#A6BDF2", lo="#6A86CF", core="#FFE58A", motif="storm"),
  "monarch": dict(bg="#000000", glow="#15130C", hi="#FFF3CF", mid="#EDC152", lo="#B8892C", core="#EDC152", motif="smoke"),
  "sovereign": dict(bg="#030302", glow="#2C2410", hi="#FFFBEA", mid="#E9CD82", lo="#C29B45", core="#FFFBEA", motif="rays"),
  "sumi":    dict(bg="#0D0C0A", glow="#211E19", hi="#F6F1E7", mid="#E4DCCB", lo="#A79F90", core="#C8553A", motif="ink", seal=True),
  "aurora":  dict(bg="#010507", glow="#0A332F", hi="#F0FFF9", mid="#7FE0B5", lo="#3FA884", core="#F0FFF9", motif="aurora"),
}

def poly(ctx, pts):
    ctx.move_to(*pts[0])
    for p in pts[1:]: ctx.line_to(*p)
    ctx.close_path()

def surface():
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, S, S); return s, cairo.Context(s)
def to_np(s):
    a = np.frombuffer(s.get_data(), np.uint8).reshape(S, S, 4).copy()  # BGRA premultiplied
    return a
def mask_of(draw):
    s = cairo.ImageSurface(cairo.FORMAT_A8, S, S); c = cairo.Context(s); c.set_source_rgba(0,0,0,1); draw(c); c.fill()
    st = s.get_stride(); m = np.frombuffer(s.get_data(), np.uint8).reshape(S, st)[:, :S].copy(); return m
def blur(m, sigma):
    q = cv2.resize(m, (S//4, S//4), interpolation=cv2.INTER_AREA)
    q = cv2.GaussianBlur(q, (0,0), sigma/4)
    return cv2.resize(q, (S, S), interpolation=cv2.INTER_LINEAR)

def motif(ctx, kind, k, rnd):
    if kind == "embers":
        g = cairo.RadialGradient(512, 1080, 0, 512, 1080, 620)
        g.add_color_stop_rgba(0, *hx("#C9381E", 0.42)); g.add_color_stop_rgba(1, *hx("#C9381E", 0))
        ctx.set_source(g); ctx.rectangle(0,0,S,S); ctx.fill()
        for i in range(34):
            x = rnd.uniform(40, 984); y = rnd.uniform(380, 1000); r = rnd.uniform(3, 8.5)
            a = rnd.uniform(0.25, 0.85) * (0.4 + 0.6 * (y - 380) / 620)
            ctx.set_source_rgba(*hx(rnd.choice(["#F2A66A", "#EE7A62", "#FFC48A"]), a)); ctx.arc(x, y, r, 0, 2*math.pi); ctx.fill()
    elif kind == "grid":
        ctx.set_line_width(2)
        for i in range(0, S + 1, 64):
            ctx.set_source_rgba(*hx(k["mid"], 0.075)); ctx.move_to(i, 0); ctx.line_to(i, S); ctx.stroke()
            ctx.move_to(0, i); ctx.line_to(S, i); ctx.stroke()
        g = cairo.LinearGradient(0, 690, 0, 740)
        g.add_color_stop_rgba(0, *hx(k["mid"], 0)); g.add_color_stop_rgba(0.5, *hx(k["mid"], 0.13)); g.add_color_stop_rgba(1, *hx(k["mid"], 0))
        ctx.set_source(g); ctx.rectangle(0, 690, S, 50); ctx.fill()
    elif kind in ("stars", "aurora"):
        if kind == "aurora":
            for j, col in enumerate(["#7FE0B5", "#5CC79C", "#BFEFD9"]):
                ctx.set_source_rgba(*hx(col, 0.10 + 0.03 * j))
                y0 = 150 + j * 70
                ctx.move_to(0, y0 + 60)
                for x in range(0, S + 1, 32): ctx.line_to(x, y0 + 50 * math.sin(x / 170 + j * 1.7))
                for x in range(S, -1, -32): ctx.line_to(x, y0 + 150 + 40 * math.sin(x / 140 + j))
                ctx.close_path(); ctx.fill()
        for i in range(46):
            x = rnd.uniform(20, 1004); y = rnd.uniform(20, 760); r = rnd.uniform(1.6, 4.2)
            ctx.set_source_rgba(*hx(k["core"] if kind == "stars" else "#EAFFF8", rnd.uniform(0.25, 0.85) * (1 - y / 1100))); ctx.arc(x, y, r, 0, 2*math.pi); ctx.fill()
        if kind == "stars":
            g = cairo.LinearGradient(860, 120, 700, 230)
            g.add_color_stop_rgba(0, *hx("#FFFFFF", 0.8)); g.add_color_stop_rgba(1, *hx("#FFFFFF", 0))
            ctx.set_source(g); ctx.set_line_width(3.5); ctx.move_to(860, 120); ctx.line_to(700, 230); ctx.stroke()
    elif kind == "petals":
        for i in range(11):
            x = rnd.uniform(40, 984); y = rnd.uniform(40, 990); rx = rnd.uniform(20, 30); ry = rx * rnd.uniform(0.5, 0.62)
            ctx.save(); ctx.translate(x, y); ctx.rotate(rnd.uniform(0, math.pi)); ctx.scale(rx, ry)
            ctx.arc(0, 0, 1, 0, 2*math.pi); ctx.restore()
            ctx.set_source_rgba(*hx(rnd.choice(["#F6CCD6", "#F0AFC1", "#FFE3EA"]), rnd.uniform(0.35, 0.75))); ctx.fill()
    elif kind == "snow":
        def ridge(base, amp, seed, a):
            ctx.move_to(0, S)
            for i in range(0, 13):
                x = i / 12 * S; peak = abs(math.sin(i * 1.7 + seed)) * amp + (amp * 0.25 if i % 2 else 0)
                ctx.line_to(x, base - peak)
            ctx.line_to(S, S); ctx.close_path(); ctx.set_source_rgba(*hx(k["mid"], a)); ctx.fill()
        ridge(905, 170, 0.4, 0.07); ridge(965, 120, 2.1, 0.11)
        for i in range(36):
            x = rnd.uniform(20, 1004); y = rnd.uniform(20, 900); r = rnd.uniform(2, 6)
            ctx.set_source_rgba(1, 1, 1, rnd.uniform(0.25, 0.8)); ctx.arc(x, y, r, 0, 2*math.pi); ctx.fill()
    elif kind == "storm":
        ctx.set_line_width(2.5)
        for i in range(34):
            x = rnd.uniform(0, 1060); y = rnd.uniform(-40, 980); L = rnd.uniform(40, 80)
            ctx.set_source_rgba(*hx("#CFE0FF", rnd.uniform(0.10, 0.24))); ctx.move_to(x, y); ctx.line_to(x - L * 0.32, y + L); ctx.stroke()
        bolt = [(905, 300), (820, 470), (872, 468), (770, 690), (900, 455), (842, 458), (930, 300)]
        ctx.set_source_rgba(*hx("#FFE58A", 0.85)); poly(ctx, bolt); ctx.fill()
    elif kind == "smoke":
        for i in range(9):
            x = rnd.uniform(60, 960); y = rnd.uniform(760, 1040); r = rnd.uniform(130, 260)
            g = cairo.RadialGradient(x, y, 0, x, y, r)
            g.add_color_stop_rgba(0, *hx("#3B3A35", 0.55)); g.add_color_stop_rgba(1, *hx("#3B3A35", 0))
            ctx.set_source(g); ctx.arc(x, y, r, 0, 2*math.pi); ctx.fill()
    elif kind == "rays":
        for i in range(13):
            a = math.pi * (0.12 + (i / 12) * 0.76)
            ctx.set_source_rgba(*hx(k["mid"], 0.10 if i % 2 else 0.06)); ctx.set_line_width(5 if i % 3 == 0 else 3)
            ctx.move_to(512, -40); ctx.line_to(512 + math.cos(a) * 1500, -40 + math.sin(a) * 1500); ctx.stroke()
        for i in range(26):
            x = rnd.uniform(30, 994); y = rnd.uniform(30, 990)
            ctx.set_source_rgba(*hx("#FFE9A8", rnd.uniform(0.2, 0.7))); ctx.arc(x, y, rnd.uniform(1.6, 3.6), 0, 2*math.pi); ctx.fill()
    elif kind == "ink":
        def ridge(base, amp, seed, a):
            rr = random.Random(seed)
            peaks = [(rr.uniform(-60, 1080), amp * rr.uniform(0.4, 1.0), rr.uniform(90, 230)) for _ in range(5)]
            ctx.move_to(0, S)
            for x in range(0, S + 1, 8):
                y = amp * 0.1
                for px, pa, ps in peaks:
                    t = 1 - abs(x - px) / ps
                    if t > 0: y = max(y, pa * t ** 1.3)
                ctx.line_to(x, base - y)
            ctx.line_to(S, S); ctx.close_path()
            g = cairo.LinearGradient(0, base - amp, 0, S)
            g.add_color_stop_rgba(0, *hx(k["mid"], a)); g.add_color_stop_rgba(1, *hx(k["mid"], a * 0.15))
            ctx.set_source(g); ctx.fill()
        ridge(820, 230, 3, 0.10); ridge(890, 170, 7, 0.14); ridge(960, 110, 11, 0.20)

def icon(name, k, out):
    rnd = random.Random(name)
    s, ctx = surface()
    # background: the skin's dark with its glow in the middle
    ctx.set_source_rgba(*hx(k["bg"])); ctx.rectangle(0, 0, S, S); ctx.fill()
    g = cairo.RadialGradient(512, 470, 0, 512, 470, 640)
    g.add_color_stop_rgba(0, *hx(k["glow"])); g.add_color_stop_rgba(0.55, *hx(mix(k["glow"], k["bg"], 0.55))); g.add_color_stop_rgba(1, *hx(k["bg"]))
    ctx.set_source(g); ctx.rectangle(0, 0, S, S); ctx.fill()
    if k.get("motif"): motif(ctx, k["motif"], k, rnd)
    s.flush()
    img = to_np(s)[:, :, :3].astype(np.float32)  # BGR, opaque so not premultiplied
    # light around the mark and the diamond
    mm = mask_of(lambda c: poly(c, OUTER)).astype(np.float32) / 255
    dm = mask_of(lambda c: poly(c, DIAMOND)).astype(np.float32) / 255
    def tint(m, col, a):
        r, g_, b, _ = hx(col); return np.dstack([m * b, m * g_, m * r]) * 255 * a
    halo = blur((mm * 255).astype(np.uint8), 46).astype(np.float32) / 255
    core = blur((dm * 255).astype(np.uint8), 34).astype(np.float32) / 255
    img = img + tint(halo, k["mid"], 0.42) + tint(core, k["core"], 0.75)
    img = np.clip(img, 0, 255)
    # the mark: a gradient from the top left (light) to the bottom right (deeper)
    s2, c2 = surface()
    lg = cairo.LinearGradient(195, 136, 802, 887)
    lg.add_color_stop_rgba(0, *hx(k["hi"])); lg.add_color_stop_rgba(0.5, *hx(k["mid"])); lg.add_color_stop_rgba(1, *hx(k["lo"]))
    c2.set_source(lg); poly(c2, OUTER); c2.fill()
    if k.get("seal"):
        # Sumi: the diamond is a small red seal with a lighter edge
        c2.set_source_rgba(*hx(k["core"])); poly(c2, DIAMOND); c2.fill()
        inner = [(511, 438), (438, 512), (512, 585), (585, 511)]
        c2.set_source_rgba(*hx("#F6EFE4", 0.9)); c2.set_line_width(7); poly(c2, inner); c2.stroke()
    else:
        dg = cairo.LinearGradient(410, 410, 613, 613)
        dg.add_color_stop_rgba(0, *hx("#FFFFFF")); dg.add_color_stop_rgba(1, *hx(k["core"]))
        c2.set_source(dg); poly(c2, DIAMOND); c2.fill()
    s2.flush()
    top = to_np(s2).astype(np.float32)  # premultiplied BGRA
    a = top[:, :, 3:4] / 255
    img = img * (1 - a) + top[:, :, :3]
    cv2.imwrite(out, np.clip(img, 0, 255).astype(np.uint8))

if __name__ == "__main__":
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    only = sys.argv[2:] or list(SKINS)
    for name in only: icon(name, SKINS[name], os.path.join(out, f"{name}.png"))
    print("made", len(only))
