#!/usr/bin/env python3
"""Generate the 12 synchronized looping showcase videos.

Each output is a silent 6.0 s, 30 fps, 480x600 H.264 loop rendered from the
verified before/after WebP pairs in public/showcase and the object masks in
scripts/showcase-videos/masks.
"""
from __future__ import annotations

import math
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy.ndimage import binary_erosion, gaussian_filter

ROOT = Path(__file__).resolve().parents[2]
PUBLIC = ROOT / "public" / "showcase"
MASKS = Path(__file__).resolve().parent / "masks"
OUT_DIR = PUBLIC / "videos"

W, H = 720, 900
OUT_W, OUT_H = 480, 600
FPS = 30
DURATION = 6.0
FRAMES = int(round(FPS * DURATION))

RESET_END = 5.95

OBJECT_ITEMS = {
    "red-cup": {"prefix": "object-cup", "mask": "cup", "title": "Red cup"},
    "green-bicycle": {"prefix": "object-bike", "mask": "bike", "title": "Green bicycle"},
    "red-tricycle": {"prefix": "object-trike", "mask": "trike", "title": "Red tricycle"},
    "crosswalk": {"prefix": "object-walker", "mask": "walker", "title": "Crosswalk"},
    "park-bench": {"prefix": "object-bench", "mask": "bench", "title": "Park bench"},
}

FACE_ITEMS = {
    "bright-portrait": {"prefix": "face-woman", "center": (350, 355), "radii": (130, 170)},
    "studio-headshot": {"prefix": "face-man", "center": (340, 395), "radii": (170, 225)},
}

COLOR_ITEMS = {
    "forest-path": "color-forest",
    "city-street": "color-street",
    "golden-field": "color-sunset",
    "lake-pavilion": "color-pier",
    "coastal-lighthouse": "color-lighthouse",
}

ALL_IDS = [
    "red-cup", "bright-portrait", "forest-path", "green-bicycle",
    "studio-headshot", "city-street", "red-tricycle", "golden-field",
    "crosswalk", "lake-pavilion", "park-bench", "coastal-lighthouse",
]

XX, YY = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))


def clamp(value: float, lo: float = 0.0, hi: float = 1.0) -> float:
    return max(lo, min(hi, value))


def smoothstep(value: float) -> float:
    v = clamp(value)
    return v * v * (3.0 - 2.0 * v)


def ease_in_out_cubic(value: float) -> float:
    v = clamp(value)
    if v < 0.5:
        return 4.0 * v * v * v
    return 1.0 - ((-2.0 * v + 2.0) ** 3) / 2.0


def progress(t: float, start: float, end: float) -> float:
    return clamp((t - start) / (end - start))


def ease_progress(t: float, start: float, end: float) -> float:
    return ease_in_out_cubic(progress(t, start, end))


def load_pair(prefix: str) -> tuple[np.ndarray, np.ndarray]:
    before = Image.open(PUBLIC / f"{prefix}-before.webp").convert("RGB")
    after = Image.open(PUBLIC / f"{prefix}-after.webp").convert("RGB")
    if before.size != (W, H):
        before = before.resize((W, H), Image.LANCZOS)
    if after.size != (W, H):
        after = after.resize((W, H), Image.LANCZOS)
    return (
        np.asarray(before, dtype=np.float32) / 255.0,
        np.asarray(after, dtype=np.float32) / 255.0,
    )


def to_image(frame: np.ndarray) -> Image.Image:
    arr = np.clip(frame * 255.0 + 0.5, 0, 255).astype(np.uint8)
    return Image.fromarray(arr, "RGB")


def rgba_to_float(img: Image.Image) -> np.ndarray:
    return np.asarray(img.convert("RGBA"), dtype=np.float32) / 255.0


def blend_rgba_tile(
    frame: np.ndarray,
    tile: np.ndarray,
    left: int,
    top: int,
    opacity: float = 1.0,
) -> np.ndarray:
    opacity = clamp(opacity)
    if opacity <= 0.0:
        return frame
    fh, fw = frame.shape[:2]
    th, tw = tile.shape[:2]
    x0, y0 = max(0, left), max(0, top)
    x1, y1 = min(fw, left + tw), min(fh, top + th)
    if x0 >= x1 or y0 >= y1:
        return frame
    sub = tile[y0 - top : y1 - top, x0 - left : x1 - left]
    alpha = sub[..., 3:4] * opacity
    frame[y0:y1, x0:x1] = frame[y0:y1, x0:x1] * (1.0 - alpha) + sub[..., :3] * alpha
    return frame


def load_font(size: int) -> ImageFont.ImageFont:
    candidates = [
        "/home/yash/.local/share/fonts/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    ]
    for candidate in candidates:
        if Path(candidate).exists():
            return ImageFont.truetype(candidate, size)
    return ImageFont.load_default()


def make_pill_tile(text: str, font_size: int = 46) -> np.ndarray:
    ss = 2
    font = load_font(font_size * ss)
    probe = Image.new("RGBA", (10, 10))
    draw = ImageDraw.Draw(probe)
    box = draw.textbbox((0, 0), text, font=font)
    text_w, text_h = box[2] - box[0], box[3] - box[1]
    pad_x, pad_y = 30 * ss, 16 * ss
    width, height = text_w + pad_x * 2, text_h + pad_y * 2
    layer = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    draw.rounded_rectangle(
        (ss, ss, width - ss - 1, height - ss - 1),
        radius=height // 2,
        fill=(10, 12, 16, 192),
        outline=(255, 255, 255, 56),
        width=2 * ss,
    )
    draw.text((pad_x - box[0], pad_y - box[1]), text, font=font, fill=(255, 255, 255, 248))
    out = layer.resize((max(1, width // ss), max(1, height // ss)), Image.LANCZOS)
    return rgba_to_float(out)


def make_cursor_tile(radius: int = 24, ring: int = 5) -> np.ndarray:
    ss = 2
    pad = 20
    size = (radius + pad) * 2
    big = Image.new("RGBA", (size * ss, size * ss), (0, 0, 0, 0))
    draw = ImageDraw.Draw(big)
    center = size * ss / 2.0
    r = radius * ss
    draw.ellipse(
        (center - r - 5 * ss, center - r - 5 * ss, center + r + 5 * ss, center + r + 5 * ss),
        outline=(0, 0, 0, 130),
        width=8 * ss,
    )
    draw.ellipse(
        (center - r, center - r, center + r, center + r),
        outline=(255, 255, 255, 245),
        width=ring * ss,
    )
    draw.ellipse(
        (center - r + ring * ss, center - r + ring * ss, center + r - ring * ss, center + r - ring * ss),
        fill=(255, 255, 255, 24),
    )
    draw.ellipse(
        (center - 3 * ss, center - 3 * ss, center + 3 * ss, center + 3 * ss),
        fill=(255, 255, 255, 225),
    )
    tile = big.resize((size, size), Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.35))
    return rgba_to_float(tile)


CURSOR_TILE = make_cursor_tile()


# ---------------------------------------------------------------------------
# Object Remover


def build_object_context(item_id: str) -> dict:
    item = OBJECT_ITEMS[item_id]
    before, after = load_pair(item["prefix"])
    mask_img = Image.open(MASKS / f"{item['mask']}.png").convert("L")
    if mask_img.size != (W, H):
        mask_img = mask_img.resize((W, H), Image.LANCZOS)
    mask_bool = np.asarray(mask_img) > 128
    mask_f = mask_bool.astype(np.float32)
    ys, xs = np.where(mask_bool)
    pad = 8
    x0 = max(0, int(xs.min()) - pad)
    y0 = max(0, int(ys.min()) - pad)
    x1 = min(W - 1, int(xs.max()) + pad)
    y1 = min(H - 1, int(ys.max()) + pad)

    seed = sum(ord(ch) for ch in item_id) * 7919
    rng = np.random.default_rng(seed)
    noise = gaussian_filter(rng.random((H, W)).astype(np.float32), sigma=26)
    noise = (noise - noise.min()) / max(1e-6, noise.max() - noise.min())

    base_color = np.array([47.0, 140.0, 255.0], dtype=np.float32) / 255.0
    edge_color = np.array([150.0, 216.0, 255.0], dtype=np.float32) / 255.0
    edge = mask_f - binary_erosion(mask_bool, iterations=4).astype(np.float32)
    edge = np.clip(gaussian_filter(edge, sigma=1.2) * 1.4, 0.0, 1.0)

    alpha = mask_f * (0.46 + 0.18 * noise)
    alpha = np.clip(alpha + edge * 0.40, 0.0, 0.92) * mask_f
    rgb = base_color[None, None, :] * (1.0 - edge[..., None] * 0.85) + edge_color[None, None, :] * (edge[..., None] * 0.85)

    n_rows = int(clamp(round((y1 - y0) / 110.0), 3, 5))
    row_h = (y1 - y0) / n_rows
    row_idx = np.clip(((YY - y0) / row_h).astype(np.int32), 0, n_rows - 1)
    along = np.clip((XX - x0) / max(1, x1 - x0), 0.0, 1.0)
    along = np.where(row_idx % 2 == 0, along, 1.0 - along)
    s_grid = (row_idx.astype(np.float32) + along.astype(np.float32)) / n_rows

    return {
        "before": before,
        "after": after,
        "mask_f": mask_f,
        "overlay_rgb": rgb.astype(np.float32),
        "overlay_alpha": alpha.astype(np.float32),
        "s_grid": s_grid.astype(np.float32),
        "x0": x0, "y0": y0, "x1": x1, "y1": y1,
        "n_rows": n_rows, "row_h": row_h,
        "pill": make_pill_tile(item["title"]),
    }


def reveal_field(s_grid: np.ndarray, cursor_s: float, edge: float = 0.075) -> np.ndarray:
    val = np.clip((cursor_s - s_grid) / edge + 0.5, 0.0, 1.0)
    return val * val * (3.0 - 2.0 * val)


def s_to_xy(ctx: dict, u: float) -> tuple[float, float]:
    n_rows = ctx["n_rows"]
    x0, y0, x1 = ctx["x0"], ctx["y0"], ctx["x1"]
    u = clamp(u, 0.0, 1.0)
    if u >= 1.0:
        row = n_rows - 1
        frac = 1.0
    else:
        pos = u * n_rows
        row = min(n_rows - 1, int(pos))
        frac = clamp(pos - row)
    if row % 2 == 0:
        cx = x0 + frac * (x1 - x0)
    else:
        cx = x1 - frac * (x1 - x0)
    cy = y0 + (row + 0.5) * ctx["row_h"]
    return cx, cy


def render_object_frame(ctx: dict, t: float) -> np.ndarray:
    before, after = ctx["before"], ctx["after"]
    mask_f = ctx["mask_f"]
    overlay_rgb, overlay_alpha = ctx["overlay_rgb"], ctx["overlay_alpha"]

    if t < 0.6:
        frame = before.copy()
    elif t < 3.0:
        p = ease_progress(t, 0.6, 3.0)
        cursor_s = -0.04 + 1.08 * p
        vis = reveal_field(ctx["s_grid"], cursor_s)
        base = before
        a = overlay_alpha * vis
        frame = base * (1.0 - a[..., None]) + overlay_rgb * a[..., None]
    elif t < 4.9:
        ep = ease_progress(t, 3.0, 4.9)
        cursor_s = 1.04 - 1.08 * ep
        vis = reveal_field(ctx["s_grid"], cursor_s)
        erased = mask_f * (1.0 - vis)
        base = before * (1.0 - erased[..., None]) + after * erased[..., None]
        a = overlay_alpha * vis
        frame = base * (1.0 - a[..., None]) + overlay_rgb * a[..., None]
    elif t < 5.5:
        frame = after.copy()
    else:
        reset = ease_progress(t, 5.5, RESET_END)
        frame = after * (1.0 - reset) + before * reset

    # Cursor + title pill ride above the image / mask until the erase finishes.
    cursor_alpha = ease_progress(t, 0.55, 0.8) * (1.0 - ease_progress(t, 4.9, 5.15))
    if cursor_alpha > 0.0:
        if t < 3.0:
            cs = -0.04 + 1.08 * ease_progress(t, 0.6, 3.0)
        else:
            cs = 1.04 - 1.08 * ease_progress(t, 3.0, 4.9)
        cx, cy = s_to_xy(ctx, clamp(cs, 0.0, 1.0))
        th, tw = CURSOR_TILE.shape[:2]
        blend_rgba_tile(frame, CURSOR_TILE, int(round(cx - tw / 2)), int(round(cy - th / 2)), cursor_alpha)

    pill_alpha = ease_progress(t, 0.75, 1.15) * (1.0 - ease_progress(t, 4.55, 4.95))
    if pill_alpha > 0.0:
        blend_rgba_tile(frame, ctx["pill"], 28, 26, pill_alpha)

    return frame


# ---------------------------------------------------------------------------
# Face Enhancer


def build_face_context(item_id: str) -> dict:
    item = FACE_ITEMS[item_id]
    before, after = load_pair(item["prefix"])
    cx, cy = item["center"]
    rx, ry = item["radii"]
    rng = np.random.default_rng(sum(ord(ch) for ch in item_id) * 104729)
    spacing = 32
    dots = []
    nx = int(rx // spacing) + 2
    ny = int(ry // spacing) + 2
    for iy in range(-ny, ny + 1):
        y = cy + iy * spacing
        x_shift = spacing / 2.0 if iy % 2 != 0 else 0.0
        for ix in range(-nx, nx + 1):
            x = cx + ix * spacing + x_shift
            d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
            if d > 0.88:
                continue
            radial = math.sqrt(d)
            jitter = rng.random()
            threshold = clamp(0.58 * radial + 0.34 * jitter + 0.08 * ((y - cy) / ry * 0.5 + 0.5), 0.0, 0.72)
            size = rng.uniform(4.8, 6.2)
            phase = rng.random()
            dots.append((float(x), float(y), float(threshold), float(size), float(phase)))

    dist = np.sqrt((XX - cx) ** 2 + (YY - cy) ** 2)
    max_dist = float(max(
        math.hypot(0 - cx, 0 - cy), math.hypot(W - 1 - cx, 0 - cy),
        math.hypot(0 - cx, H - 1 - cy), math.hypot(W - 1 - cx, H - 1 - cy),
    ))
    return {
        "before": before,
        "after": after,
        "cx": cx, "cy": cy,
        "rx": rx, "ry": ry,
        "dots": dots,
        "dist": dist.astype(np.float32),
        "max_dist": max_dist,
    }


def render_face_frame(ctx: dict, t: float) -> np.ndarray:
    before, after = ctx["before"], ctx["after"]
    feat = 140.0
    reveal_p = ease_progress(t, 2.8, 4.3)
    front = reveal_p * (ctx["max_dist"] + 2.0 * feat) - feat
    val = np.clip((front - ctx["dist"]) / feat, 0.0, 1.0)
    radial = val * val * (3.0 - 2.0 * val)
    frame = before * (1.0 - radial[..., None]) + after * radial[..., None]

    bloom = ease_progress(t, 0.6, 2.1)
    dissolve = ease_progress(t, 2.8, 4.0)
    if bloom > 0.0 and dissolve < 1.0:
        core = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        dc = ImageDraw.Draw(core)
        dg = ImageDraw.Draw(glow)
        pulse_wave = 0.5 + 0.5 * math.sin((t - 0.6) * math.tau / 1.1)
        breath = 1.0 + 0.05 * pulse_wave
        drew = False
        for x, y, threshold, size, phase in ctx["dots"]:
            appear = smoothstep((bloom - threshold) / 0.2)
            vanish = smoothstep((dissolve - threshold) / 0.22)
            alpha = appear * (1.0 - vanish)
            if alpha <= 0.012:
                continue
            r = size * (0.88 + 0.12 * appear) * (breath + 0.04 * math.sin(phase * math.tau))
            drew = True
            dc.ellipse(
                (x - r, y - r, x + r, y + r),
                fill=(232, 251, 255, int(245 * alpha)),
            )
            gr = r * 2.1
            dg.ellipse(
                (x - gr, y - gr, x + gr, y + gr),
                fill=(104, 205, 255, int(95 * alpha)),
            )
        if drew:
            glow = glow.filter(ImageFilter.GaussianBlur(7))
            base = to_image(frame).convert("RGBA")
            base = Image.alpha_composite(base, glow)
            base = Image.alpha_composite(base, core)
            frame = np.asarray(base.convert("RGB"), dtype=np.float32) / 255.0

    if t >= 5.5:
        reset = ease_progress(t, 5.5, RESET_END)
        frame = frame * (1.0 - reset) + before * reset
    return frame


# ---------------------------------------------------------------------------
# Photo Colorizer


def build_color_context(item_id: str) -> dict:
    before, after = load_pair(COLOR_ITEMS[item_id])
    angle = math.radians(32.0)
    proj = XX * math.cos(angle) + YY * math.sin(angle)
    u = (proj - float(proj.min())) / max(1e-6, float(proj.max() - proj.min()))
    return {
        "before": before,
        "after": after,
        "u": u.astype(np.float32),
        "highlight": np.array([0.93, 0.975, 1.0], dtype=np.float32),
    }


def render_color_frame(ctx: dict, t: float) -> np.ndarray:
    before, after = ctx["before"], ctx["after"]
    u = ctx["u"]
    feather = 0.16
    p = ease_progress(t, 0.5, 4.3)
    front = -feather + p * (1.0 + 2.0 * feather)
    val = np.clip((front - u) / feather + 0.5, 0.0, 1.0)
    m = val * val * (3.0 - 2.0 * val)
    frame = before * (1.0 - m[..., None]) + after * m[..., None]

    if 0.0 < p < 1.0:
        strength = math.sin(math.pi * p) * 0.16
        band = np.exp(-(((u - (front - feather * 0.25)) / (feather * 0.35)) ** 2))
        a = (band * strength)[..., None]
        frame = frame * (1.0 - a) + ctx["highlight"] * a

    if t >= 5.2:
        reset = ease_progress(t, 5.2, 5.9)
        frame = frame * (1.0 - reset) + before * reset
    return frame


# ---------------------------------------------------------------------------
# Encoding


def encode_video(item_id: str, render_fn) -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out_path = OUT_DIR / f"{item_id}.mp4"
    cmd = [
        "ffmpeg", "-y", "-loglevel", "error",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{OUT_W}x{OUT_H}", "-r", str(FPS),
        "-i", "-", "-an",
        "-c:v", "libx264", "-profile:v", "main", "-pix_fmt", "yuv420p",
        "-crf", "26", "-preset", "slow", "-g", "60", "-movflags", "+faststart",
        str(out_path),
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    assert proc.stdin is not None
    try:
        for index in range(FRAMES):
            frame = render_fn(index / FPS)
            img = to_image(frame)
            if img.size != (OUT_W, OUT_H):
                img = img.resize((OUT_W, OUT_H), Image.LANCZOS)
            proc.stdin.write(img.tobytes())
    finally:
        proc.stdin.close()
    stderr = proc.stderr.read().decode("utf-8", errors="replace") if proc.stderr else ""
    code = proc.wait()
    if code != 0:
        raise RuntimeError(f"ffmpeg failed for {item_id}: {stderr.strip()}")
    size_kb = out_path.stat().st_size / 1024.0
    print(f"{item_id}.mp4  {OUT_W}x{OUT_H}  {DURATION:.1f}s  {size_kb:.0f} KB")


def main() -> int:
    requested = sys.argv[1:] or ALL_IDS
    unknown = [item_id for item_id in requested if item_id not in ALL_IDS]
    if unknown:
        raise SystemExit(f"unknown id(s): {', '.join(unknown)}")

    for item_id in requested:
        if item_id in OBJECT_ITEMS:
            ctx = build_object_context(item_id)
            encode_video(item_id, lambda t, c=ctx: render_object_frame(c, t))
        elif item_id in FACE_ITEMS:
            ctx = build_face_context(item_id)
            encode_video(item_id, lambda t, c=ctx: render_face_frame(c, t))
        elif item_id in COLOR_ITEMS:
            ctx = build_color_context(item_id)
            encode_video(item_id, lambda t, c=ctx: render_color_frame(c, t))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
