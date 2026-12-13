"""Colour-grade the generated card backs so each tier reads at a glance.

The three generated backs (frontend-ministry/src/assets/card-backs/raw_tier*.webp)
share one green velvet field and differ only in their metal trim, which is too
thin to tell apart at board size (~75 px wide). This recolours the velvet per
tier and leaves the metal and the central gem untouched:

    tier I   copper on bottle green (kept: verdigris copper wants green)
    tier II  silver on midnight navy
    tier III gold   on oxblood

Writes hi-res sources to src/assets/images/hi-res/backside_tier{n}.png and
300 x 450 shipped copies to src/assets/images/backside_tier{n}.png.

Run from the repo root:
    backend/venv/Scripts/python.exe backend/py/utils/grade_card_backs.py
"""

from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[3] / "frontend-ministry" / "src" / "assets"
RAW = ROOT / "card-backs"
HI_RES = ROOT / "images" / "hi-res"
SHIPPED = ROOT / "images"
SIZE = (300, 450)

# target velvet: hue in degrees, saturation scale, value scale
# (None keeps the tier's velvet as generated)
GRADES = {
    1: None,
    2: (218, 0.95, 0.95),
    3: (352, 1.05, 0.92),
}

# the gem sits in an oval at the centre; keep it out of the recolour
# (centre x, centre y, radius x, radius y) as fractions of width / height
GEM = {
    1: (0.50, 0.485, 0.21, 0.18),
    2: (0.50, 0.495, 0.14, 0.115),
    3: (0.50, 0.485, 0.14, 0.12),
}


def rgb_to_hsv(rgb: np.ndarray) -> np.ndarray:
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    mx = rgb.max(-1)
    mn = rgb.min(-1)
    d = mx - mn
    h = np.zeros_like(mx)
    nz = d > 1e-6
    rm = nz & (mx == r)
    gm = nz & (mx == g) & ~rm
    bm = nz & ~rm & ~gm
    h[rm] = ((g - b)[rm] / d[rm]) % 6
    h[gm] = (b - r)[gm] / d[gm] + 2
    h[bm] = (r - g)[bm] / d[bm] + 4
    h = h * 60
    s = np.where(mx > 1e-6, d / np.maximum(mx, 1e-6), 0)
    return np.stack([h, s, mx], -1)


def hsv_to_rgb(hsv: np.ndarray) -> np.ndarray:
    h, s, v = hsv[..., 0] / 60, hsv[..., 1], hsv[..., 2]
    i = np.floor(h).astype(int) % 6
    f = h - np.floor(h)
    p = v * (1 - s)
    q = v * (1 - s * f)
    t = v * (1 - s * (1 - f))
    choices = [
        np.stack([v, t, p], -1),
        np.stack([q, v, p], -1),
        np.stack([p, v, t], -1),
        np.stack([p, q, v], -1),
        np.stack([t, p, v], -1),
        np.stack([v, p, q], -1),
    ]
    out = np.zeros(hsv.shape)
    for k in range(6):
        out[i == k] = choices[k][i == k]
    return out


def velvet_mask(hsv: np.ndarray, tier: int) -> np.ndarray:
    """Soft 0..1 weight: green, fabric-like pixels outside the gem."""
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    # The velvet is olive green (hue ~65-95), the metals orange-yellow
    # (~25-46): full weight from 58 up, fading to none at 48.
    hue_w = np.clip((h - 48) / 10, 0, 1) * np.clip((170 - h) / 20, 0, 1)
    # bright, low-saturation pixels are metal highlights: leave them
    metal = np.clip((v - 0.55) / 0.25, 0, 1) * np.clip((0.45 - s) / 0.25, 0, 1)
    # the velvet is dark; bright pixels in that hue range are lit metal
    dark = np.clip((0.65 - v) / 0.2, 0, 1)
    w = hue_w * np.clip(s / 0.12, 0, 1) * (1 - metal) * dark

    hgt, wid = hsv.shape[:2]
    cx, cy, rx, ry = GEM[tier]
    yy, xx = np.mgrid[0:hgt, 0:wid]
    dist = np.sqrt(((xx / wid - cx) / rx) ** 2 + ((yy / hgt - cy) / ry) ** 2)
    outside_gem = np.clip((dist - 1.0) / 0.12, 0, 1)
    return w * outside_gem


def grade(tier: int) -> Image.Image:
    img = Image.open(RAW / f"raw_tier{tier}.webp").convert("RGB")
    rgb = np.asarray(img, dtype=np.float64) / 255
    target = GRADES[tier]
    if target is None:
        return img
    hue, s_scale, v_scale = target
    hsv = rgb_to_hsv(rgb)
    w = velvet_mask(hsv, tier)[..., None]
    graded = hsv.copy()
    graded[..., 0] = hue
    graded[..., 1] = np.clip(hsv[..., 1] * s_scale, 0, 1)
    graded[..., 2] = np.clip(hsv[..., 2] * v_scale, 0, 1)
    out = rgb * (1 - w) + hsv_to_rgb(graded) * w
    return Image.fromarray((np.clip(out, 0, 1) * 255).round().astype(np.uint8))


def main() -> None:
    HI_RES.mkdir(parents=True, exist_ok=True)
    for tier in GRADES:
        img = grade(tier)
        img.save(HI_RES / f"backside_tier{tier}.png")
        img.resize(SIZE, Image.Resampling.LANCZOS).save(
            SHIPPED / f"backside_tier{tier}.png"
        )
        print(f"tier {tier}: {img.size} -> {SIZE}")


if __name__ == "__main__":
    main()
