"""Render assets/icon.png: the CH0230 sprite keyed out of its studio background and
set on the plugin's violet gradient tile."""

import subprocess
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
FFMPEG = r"C:\Users\xzh666\Live2D Cubism 5.3\tools\ffmpeg\ffmpeg.exe"
SOURCE = r"E:\CH0230-CH0230_Cafe_Idle.webm"
SIZE = 512


def frame(path: Path) -> Image.Image:
    subprocess.run(
        [FFMPEG, "-hide_banner", "-loglevel", "error", "-y", "-ss", "1.2", "-i", SOURCE,
         "-frames:v", "1", "-vf", "crop=396:760:774:120", str(path)],
        check=True,
    )
    return Image.open(path).convert("RGB")


def key_black(rgb: np.ndarray, threshold: int = 30) -> np.ndarray:
    h, w, _ = rgb.shape
    dark = rgb.max(axis=2) < threshold
    seen = np.zeros((h, w), dtype=bool)
    queue = deque()
    for x in range(w):
        queue.append((0, x))
        queue.append((h - 1, x))
    for y in range(h):
        queue.append((y, 0))
        queue.append((y, w - 1))
    while queue:
        y, x = queue.popleft()
        if seen[y, x] or not dark[y, x]:
            continue
        seen[y, x] = True
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and not seen[ny, nx]:
                queue.append((ny, nx))
    alpha = np.where(seen, 0, 255).astype(np.float32)
    value = rgb.max(axis=2).astype(np.float32)
    edge = (~seen) & (value < threshold * 2.2)
    alpha[edge] = np.clip(255.0 * (value[edge] / (threshold * 2.2)) ** 0.6, 0, 255)
    return alpha.astype(np.uint8)


def tile() -> Image.Image:
    size = SIZE
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    fy, fx = yy / size, xx / size
    r = 62 * (1 - fx) + 26 * fx
    g = 42 * (1 - fx) + 16 * fx
    b = 96 * (1 - fx) + 44 * fx
    img = np.stack([r, g, b], axis=2) * (1.0 - 0.32 * (fy ** 2.2))[..., None]
    base = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), "RGB").convert("RGBA")

    glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(glow)
    draw.ellipse((36, 20, size - 36, size - 40), fill=(150, 92, 220, 90))
    glow = glow.filter(ImageFilter.GaussianBlur(46))
    base = Image.alpha_composite(base, glow)

    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle((6, 6, size - 6, size - 6), radius=104, fill=255)
    rounded = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    rounded.paste(base, (0, 0), mask)

    ring = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(ring).rounded_rectangle(
        (7, 7, size - 7, size - 7), radius=103, outline=(255, 255, 255, 46), width=2
    )
    return Image.alpha_composite(rounded, ring)


def main() -> None:
    out = ROOT / "assets" / "icon.png"
    out.parent.mkdir(parents=True, exist_ok=True)

    raw = frame(ROOT / "tools" / "ref" / "icon-frame.png")
    rgb = np.asarray(raw)
    sprite = Image.fromarray(np.dstack([rgb, key_black(rgb)]), "RGBA")

    height = 396
    sprite = sprite.resize((int(sprite.width * height / sprite.height), height), Image.Resampling.LANCZOS)
    sprite = sprite.crop(sprite.split()[-1].getbbox())

    canvas = tile()
    x = (SIZE - sprite.width) // 2
    y = SIZE - sprite.height - 22
    shadow = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    shadow.paste(sprite, (x + 3, y + 8), sprite)
    shadow = shadow.filter(ImageFilter.GaussianBlur(9))
    canvas = Image.alpha_composite(canvas, shadow)
    canvas.alpha_composite(sprite, (x, y))

    canvas.save(out)
    print(f"wrote {out.relative_to(ROOT)} {out.stat().st_size} bytes {canvas.size}")


if __name__ == "__main__":
    sys.exit(main())
