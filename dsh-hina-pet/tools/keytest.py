"""Offline check of the runtime black-key: flood fill from the frame border, then soften edges."""
import glob
import sys
from collections import deque

import numpy as np
from PIL import Image

ROOT = r"C:\Users\xzh666\Documents\deepseek-harness\default-workspace\dsh-hina-pet"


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
        seen[y, x] = 1
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and not seen[ny, nx]:
                queue.append((ny, nx))

    alpha = np.where(seen, 0, 255).astype(np.float32)
    value = rgb.max(axis=2).astype(np.float32)
    edge = (~seen) & (value < threshold * 2.2)
    alpha[edge] = np.clip(255.0 * (value[edge] / (threshold * 2.2)) ** 0.6, 0, 255)
    return alpha.astype(np.uint8)


def backdrop(size, seed=3):
    w, h = size
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    gx, gy = xx / w, yy / h
    r = 58 * (1 - gx) + 18 * gx
    g = 40 * (1 - gx) + 12 * gx
    b = 84 * (1 - gx) + 30 * gx
    img = np.stack([r, g, b], axis=2)
    img *= (1.0 - 0.35 * (gy ** 2))[..., None]
    return Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), "RGB")


def main():
    clip = sys.argv[1] if len(sys.argv) > 1 else "idle"
    files = sorted(glob.glob(f"{ROOT}\\tools\\probe\\{clip}-*.png"))[:20]
    frames = []
    for f in files:
        rgb = np.asarray(Image.open(f).convert("RGB"))
        alpha = key_black(rgb)
        sprite = Image.fromarray(np.dstack([rgb, alpha]), "RGBA")
        frames.append(sprite.resize((int(sprite.width * 0.30), int(sprite.height * 0.30)), Image.Resampling.LANCZOS))

    cols = min(len(frames), 6)
    w = max(f.width for f in frames)
    h = max(f.height for f in frames)
    sheet = backdrop((w * cols, h * 2))
    for i, sprite in enumerate(frames):
        x = (i % cols) * w
        y = (i // cols) * h
        sheet.paste(sprite, (x, y), sprite)

    # close-up of a single frame to judge edges
    zoom = frames[min(6, len(frames) - 1)]
    big = backdrop((zoom.width * 2, zoom.height * 2))
    big.paste(zoom.resize((zoom.width * 2, zoom.height * 2), Image.Resampling.LANCZOS), (0, 0))
    big = big.resize((big.width // 2, big.height // 2), Image.Resampling.LANCZOS)
    sheet.paste(big, (0, h)) if False else None

    out = f"{ROOT}\\tools\\key-sheet-{clip}.png"
    sheet.save(out)
    zoom.resize((zoom.width * 2, zoom.height * 2), Image.Resampling.LANCZOS).save(f"{ROOT}\\tools\\key-zoom-{clip}.png")
    print("wrote", out)


if __name__ == "__main__":
    main()
