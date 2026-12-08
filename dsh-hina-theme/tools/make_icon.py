"""Generates the plugin icon: Gehenna Violet rounded tile with a halo and an almond eye."""
from PIL import Image, ImageDraw, ImageFilter
import os

S = 512
SS = 2
W, H = S * SS, S * SS


def lerp(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def bezier(p0, p1, p2, steps=240):
    out = []
    for i in range(steps + 1):
        t = i / steps
        u = 1 - t
        out.append((u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]))
    return out


def sc(v):
    return v * SS


bg = Image.new('RGB', (W, H), (0, 0, 0))
px = bg.load()
top, bottom = (43, 29, 66), (17, 12, 27)
for y in range(H):
    row = lerp(top, bottom, y / (H - 1))
    for x in range(W):
        px[x, y] = row

# violet bloom
bloom = Image.new('L', (W, H), 0)
ImageDraw.Draw(bloom).ellipse([sc(-140), sc(-190), sc(360), sc(230)], fill=105)
bloom = bloom.filter(ImageFilter.GaussianBlur(sc(45)))
bg = Image.composite(Image.new('RGB', (W, H), (124, 77, 232)), bg, bloom.point(lambda v: int(v * 0.5)))

layer = bg.convert('RGBA')
draw = ImageDraw.Draw(layer)

# --- halo -----------------------------------------------------------------------
halo = Image.new('RGBA', (W, H), (0, 0, 0, 0))
hd = ImageDraw.Draw(halo)
ring = [sc(118), sc(104), sc(394), sc(212)]
for width, alpha in ((5, 45), (3, 110), (1.6, 240)):
    hd.ellipse(ring, outline=(216, 192, 255, alpha), width=max(1, int(sc(width))))
layer = Image.alpha_composite(layer, halo.filter(ImageFilter.GaussianBlur(sc(5))))
layer = Image.alpha_composite(layer, halo)

# --- eye almond -----------------------------------------------------------------
left, right, mid_y = sc(96), sc(416), sc(308)
upper = bezier((left, mid_y), (sc(256), sc(194)), (right, mid_y))
lower = bezier((left, mid_y), (sc(256), sc(412)), (right, mid_y))

almond = Image.new('L', (W, H), 0)
ad = ImageDraw.Draw(almond)
ad.polygon(upper + list(reversed(lower)), fill=255)
sclera = Image.new('RGBA', (W, H), (0, 0, 0, 0))
ImageDraw.Draw(sclera).polygon(upper + list(reversed(lower)), fill=(246, 241, 255, 22))
# soft vertical shade inside the sclera
shade = Image.new('RGBA', (W, H), (0, 0, 0, 0))
sp = shade.load()
for y in range(sc(186), sc(402)):
    t = min(1.0, max(0.0, (y - sc(186)) / sc(216)))
    for x in range(sc(104), sc(408)):
        sp[x, y] = (176, 156, 226, int(110 * (1 - t) ** 1.7))
sclera = Image.alpha_composite(sclera, Image.composite(shade, Image.new('RGBA', (W, H), (0, 0, 0, 0)), almond))
layer = Image.alpha_composite(layer, Image.composite(sclera, Image.new('RGBA', (W, H), (0, 0, 0, 0)), almond))

# iris: violet radial gradient, clipped to the almond
cx, cy, r = sc(256), sc(308), sc(59)
iris = Image.new('RGB', (W, H), (0, 0, 0))
ip = iris.load()
for y in range(H):
    for x in range(W):
        d = min(1.0, (((x - cx) ** 2 + (y - cy) ** 2) ** 0.5) / r)
        ip[x, y] = lerp((186, 158, 255), (79, 40, 158), d ** 1.25)
iris_mask = Image.new('L', (W, H), 0)
ImageDraw.Draw(iris_mask).ellipse([cx - r, cy - r, cx + r, cy + r], fill=255)
iris_layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
iris_layer.paste(iris, (0, 0), iris_mask)
layer = Image.alpha_composite(layer, Image.composite(iris_layer, Image.new('RGBA', (W, H), (0, 0, 0, 0)), almond))

draw = ImageDraw.Draw(layer)
# pupil, highlights
pr = sc(26)
draw.ellipse([cx - pr, cy - pr, cx + pr, cy + pr], fill=(26, 16, 42, 255))
draw.ellipse([cx - sc(40), cy - sc(44), cx - sc(12), cy - sc(16)], fill=(255, 255, 255, 240))
draw.ellipse([cx + sc(14), cy + sc(14), cx + sc(30), cy + sc(30)], fill=(255, 255, 255, 130))

# lid strokes
draw.line(upper, fill=(238, 228, 255, 255), width=max(1, int(sc(4.5))), joint='curve')
draw.line(lower, fill=(196, 45, 79, 255), width=max(1, int(sc(3.2))), joint='curve')

# --- rim ------------------------------------------------------------------------
draw.rounded_rectangle([sc(2), sc(2), W - sc(2) - 1, H - sc(2) - 1], radius=sc(120), outline=(203, 184, 255, 60), width=max(1, int(sc(1.6))))
mask = Image.new('L', (W, H), 0)
ImageDraw.Draw(mask).rounded_rectangle([0, 0, W - 1, H - 1], radius=sc(120), fill=255)
layer.putalpha(mask)

out = layer.resize((S, S), Image.LANCZOS)
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out.save(os.path.join(here, 'assets', 'icon.png'), optimize=True)
print('assets/icon.png', os.path.getsize(os.path.join(here, 'assets', 'icon.png')), 'bytes')
