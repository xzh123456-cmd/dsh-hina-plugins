"""Turn the reference Gehenna crest (screenshot) into a clean neon PNG.

The source is a small screenshot: a dark navy crest on a bright, blurred backdrop. The
crest is recovered by colour distance to the navy ink, small specks are dropped by
connected-component area, and the coverage map is upscaled 4x so edges stay smooth.
"""

import sys
from collections import deque

from PIL import Image, ImageFilter

SOURCE = sys.argv[1] if len(sys.argv) > 1 else "tools/gehenna-reference.png"
TARGET = sys.argv[2] if len(sys.argv) > 2 else "lib/assets/gehenna-emblem.png"
SCALE = 4
INK = (26, 34, 52)  # navy of the crest
CUT = 165.0  # colour distance that still counts as ink


def build_mask(image):
    width, height = image.size
    pixels = image.load()
    raw = [[0.0] * width for _ in range(height)]
    for y in range(height):
        row = raw[y]
        for x in range(width):
            r, g, b = pixels[x, y]
            distance = ((r - INK[0]) ** 2 + (g - INK[1]) ** 2 + (b - INK[2]) ** 2) ** 0.5
            coverage = (CUT - distance) / CUT
            if coverage > 0:
                row[x] = min(1.0, coverage * 1.35)
    return raw


def drop_small_components(raw, minimum):
    height = len(raw)
    width = len(raw[0])
    seen = [[False] * width for _ in range(height)]
    keep = [[False] * width for _ in range(height)]
    for start_y in range(height):
        for start_x in range(width):
            if seen[start_y][start_x] or raw[start_y][start_x] <= 0.05:
                continue
            queue = deque([(start_x, start_y)])
            seen[start_y][start_x] = True
            component = []
            while queue:
                x, y = queue.popleft()
                component.append((x, y))
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < width and 0 <= ny < height and not seen[ny][nx] and raw[ny][nx] > 0.05:
                        seen[ny][nx] = True
                        queue.append((nx, ny))
            if len(component) >= minimum:
                for x, y in component:
                    keep[y][x] = True
    for y in range(height):
        for x in range(width):
            if not keep[y][x]:
                raw[y][x] = 0.0


def main():
    image = Image.open(SOURCE).convert("RGB")
    image = image.resize((image.size[0] * SCALE, image.size[1] * SCALE), Image.Resampling.LANCZOS)
    width, height = image.size
    raw = build_mask(image)
    raw = [[v if v > 0.32 else 0.0 for v in row] for row in raw]
    drop_small_components(raw, int(width * height * 0.004))

    mask = Image.new("L", (width, height), 0)
    mask_pixels = mask.load()
    for y in range(height):
        for x in range(width):
            mask_pixels[x, y] = int(raw[y][x] * 255)

    big = mask.filter(ImageFilter.GaussianBlur(0.9))

    out = Image.new("RGBA", big.size, (0, 0, 0, 0))
    out_pixels = out.load()
    big_pixels = big.load()
    top = (255, 186, 196)
    bottom = (206, 8, 34)
    for y in range(big.size[1]):
        t = y / max(1, big.size[1] - 1)
        colour = tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3))
        for x in range(big.size[0]):
            alpha = big_pixels[x, y]
            if alpha > 4:
                out_pixels[x, y] = (*colour, min(255, int(alpha * 1.05)))

    bbox = out.getbbox()
    out = out.crop(bbox)
    out.save(TARGET)
    print(f"wrote {TARGET} {out.size[0]}x{out.size[1]}")


main()
