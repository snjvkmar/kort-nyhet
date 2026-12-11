# Draws the 3 demo illustrations (flat, Nordic palette) shared by the demo cards into seed/demo/images.
# Only needed if you want to change them: the JPEGs are committed. Needs Pillow.
# Run: python3 seed/demo/make_images.py
import math, random
from pathlib import Path
from PIL import Image, ImageDraw

HERE = Path(__file__).parent
W, H, S = 1200, 675, 2  # drawn at 2x, then scaled down for smooth edges
OUT = (1440, 810)  # sharp edge to edge on large phones (430 pt x 3)
C = dict(snow="#F7F5F0", sky="#CFE0EA", fjord="#2F5D7C", deep="#1C3A50", slate="#1C2430",
         night="#12171D", mist="#9FB8C8", ling="#B23A48", moss="#5E7D5A", pine="#2E4A3A",
         sand="#E3DED4", paper="#E6EDF1", nightsky="#1D3044", sun="#E8B04A", aur="#6FD3A8", white="#FFFFFF", grey="#5B6573")

def P(*xy):  # scale points
    return [v * S for v in xy]

def mountains(d, base, col, peaks, snow=True):
    for x, h, w in peaks:
        d.polygon(P(x - w, base, x, base - h, x + w, base), fill=col)
        if snow:
            t = h * 0.28
            d.polygon(P(x - w * 0.28, base - h + t, x, base - h, x + w * 0.28, base - h + t,
                        x + w * 0.1, base - h + t * 0.8, x - w * 0.08, base - h + t * 1.05), fill=C["snow"])

def sky(d, top, horizon=H):
    d.rectangle(P(0, 0, W, horizon), fill=top)

def stars(d, n, seed=1, maxy=400):
    r = random.Random(seed)
    for _ in range(n):
        x, y, s = r.uniform(0, W), r.uniform(0, maxy), r.choice([2, 2, 3])
        d.ellipse(P(x, y, x + s, y + s), fill=C["white"])

def fjord(d):
    sky(d, C["sky"]); d.ellipse(P(880, 90, 990, 200), fill=C["sun"])
    mountains(d, 440, C["mist"], [(150, 250, 260), (520, 300, 300), (950, 230, 280)])
    d.rectangle(P(0, 440, W, H), fill=C["fjord"])
    for y in (500, 560, 620): d.line(P(80, y, 300, y), fill=C["mist"], width=4 * S)

def nordlys(d):
    sky(d, C["nightsky"]); stars(d, 90)  # bluer than the dark theme --bg so the edge shows
    for i, col in enumerate([C["aur"], "#4FB0C8", C["aur"]]):
        pts = [(x, 160 + i * 50 + 60 * math.sin(x / 140 + i)) for x in range(-20, W + 40, 20)]
        for x, y in pts: d.line(P(x, y, x, y + 140 - i * 30), fill=col, width=14 * S)
    mountains(d, 560, C["slate"], [(200, 230, 300), (650, 280, 330), (1050, 210, 280)], snow=False)
    d.rectangle(P(0, 560, W, H), fill=C["slate"])
    for x in range(330, 800, 45): d.rectangle(P(x, 575, x + 14, 589), fill=C["sun"])

def diagram(d):
    sky(d, C["paper"])  # not --bg, so the picture stands apart edge to edge in light mode
    for y in range(120, 600, 80): d.line(P(120, y, 840, y), fill="#CBD6DD", width=2 * S)
    for i, (h, col) in enumerate(zip([300, 220, 380, 160, 260, 120], [C["ling"], C["fjord"], C["ling"], C["moss"], C["fjord"], C["sun"]])):
        x = 150 + i * 115; d.rectangle(P(x, 580 - h, x + 80, 580), fill=col)
    d.line(P(120, 580, 840, 580), fill=C["slate"], width=4 * S)

# Keep the bottom-right corner calm: the save and share buttons sit there.
def main():
    for name in ("fjord", "nordlys", "diagram"):
        im = Image.new("RGB", (W * S, H * S), C["snow"])
        globals()[name](ImageDraw.Draw(im, "RGBA"))
        im.resize(OUT, Image.LANCZOS).save(HERE / "images" / f"{name}.jpg", quality=82, optimize=True, progressive=True)
    print("ok")

if __name__ == "__main__":
    main()
