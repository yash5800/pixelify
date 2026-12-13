#!/usr/bin/env python3
"""THROWAWAY SPIKE (Task 15): pixel spot-checks on LibreOffice-rendered PDFs.
Usage: pdftoppm rendered PNGs into OUT/png/<deck>-<page>.png first, then:
  python3 scripts/pptx-spike/check_pixels.py /tmp/opencode/pptx-spike-out/png
Expects files named investor-1.png mega-1.png stress-1.png invoice-1.png (100 dpi).
"""
import sys, os
from PIL import Image
from collections import Counter

PNG_DIR = sys.argv[1] if len(sys.argv) > 1 else "/tmp/opencode/pptx-spike-out/png"
results = []

def load(name):
    return Image.open(os.path.join(PNG_DIR, name)).convert("RGB")

def px(img, fx, fy):
    w, h = img.size
    return img.getpixel((min(w - 1, int(fx * w)), min(h - 1, int(fy * h))))

def close(c, target, tol):
    return all(abs(a - b) <= tol for a, b in zip(c, target))

def count_close(img, box, target, tol):
    w, h = img.size
    x0, y0 = int(box[0] * w), int(box[1] * h)
    x1, y1 = int((box[0] + box[2]) * w), int((box[1] + box[3]) * h)
    crop = img.crop((x0, y0, x1, y1))
    n = 0
    for p in crop.getdata():
        if close(p, target, tol):
            n += 1
    return n

def modal(img, box):
    w, h = img.size
    x0, y0 = int(box[0] * w), int(box[1] * h)
    x1, y1 = int((box[0] + box[2]) * w), int((box[1] + box[3]) * h)
    crop = img.crop((x0, y0, x1, y1)).resize((max(1, crop_w(img, box) // 4), max(1, crop_h(img, box) // 4)))
    cnt = Counter(crop.getdata())
    col, n = cnt.most_common(1)[0]
    return col, n / (crop.size[0] * crop.size[1])

def crop_w(img, box): return int(box[2] * img.size[0])
def crop_h(img, box): return int(box[3] * img.size[1])

def check(deck, name, ok, detail):
    results.append((deck, name, ok, detail))
    print(f"{'PASS' if ok else 'FAIL'}  [{deck}] {name}: {detail}")

# --- investor pitch p1 (bg #0F172A) ---
img = load("investor-1.png")
c = px(img, 0.01, 0.01)
check("investor", "bg corner #0F172A", close(c, (15, 23, 42), 12), f"pixel={c}")
c = px(img, 0.968, 0.815)
# ellipse layer carries opacity 0.14: expected = 0.14*(56,189,248)+0.86*(15,23,42) = (21,46,71)
check("investor", "ellipse #38BDF8 @opacity0.14 centre", close(c, (21, 46, 71), 8), f"pixel={c} expected~(21,46,71)")
n = count_close(img, (0.057, 0.241, 0.573, 0.139), (255, 255, 255), 40)
check("investor", "heading 'Loop' white ink", n > 300, f"white px={n}")

# --- mega sale (gradient bg #FF5C8A -> #FFB84C @225deg) ---
img = load("mega-1.png")
c = px(img, 0.98, 0.02)
check("mega-sale", "gradient starts #FF5C8A (top-right)", close(c, (255, 92, 138), 50), f"pixel={c}")
c = px(img, 0.02, 0.98)
check("mega-sale", "gradient ends #FFB84C (bottom-left)", close(c, (255, 184, 76), 50), f"pixel={c}")
col, share = modal(img, (0.269, 0.676, 0.463, 0.089))
check("mega-sale", "pill rect #1F2226 modal", close(col, (31, 34, 38), 14) and share > 0.25, f"modal={col} share={share:.2f}")
n = count_close(img, (0.083, 0.231, 0.833, 0.204), (255, 255, 255), 30)
check("mega-sale", "'MEGA' white ink", n > 800, f"white px={n}")
n = count_close(img, (0.037, 0.065, 0.120, 0.120), (255, 255, 255), 30)
check("mega-sale", "sparkle custGeom white ink", n > 30, f"white px={n}")
n = count_close(img, (0.083, 0.870, 0.833, 0.037), (92, 46, 0), 30)
check("mega-sale", "'THIS WEEKEND' #5C2E00 ink", n > 30, f"brown px={n}")

# --- stress deck (bg #111827) ---
img = load("stress-1.png")
c = px(img, 0.01, 0.01)
check("stress", "bg corner #111827", close(c, (17, 24, 39), 12), f"pixel={c}")
c = px(img, 0.25, 0.42)
check("stress", "gradient rect midpoint ~(255,138,107)", close(c, (255, 138, 107), 40), f"pixel={c}")
c = px(img, 0.71, 0.47)
check("stress", "circle fill #22C55E centre", close(c, (34, 197, 94), 25), f"pixel={c}")
n = count_close(img, (0.62, 0.32, 0.005, 0.3), (255, 255, 255), 40)
check("stress", "circle white stroke (left edge band)", n > 10, f"white px={n}")
c = px(img, 0.20, 0.80)
check("stress", "embedded PNG image #22C55E", close(c, (34, 197, 94), 25), f"pixel={c}")
c = px(img, 0.48, 0.78)
check("stress", "circle-masked image #EF4444", close(c, (239, 68, 68), 25), f"pixel={c}")
n = count_close(img, (0.05, 0.05, 0.75, 0.22), (255, 255, 255), 40)
check("stress", "rotated heading white ink", n > 200, f"white px={n}")
n = count_close(img, (0.05, 0.575, 0.5, 0.012), (245, 158, 11), 40)
check("stress", "dashed amber line ink", n > 10, f"amber px={n}")
c = px(img, 0.20, 0.982)
check("stress", "table layer absent (bg shows)", close(c, (17, 24, 39), 14), f"pixel={c} (raster-skipped in Node spike)")

# --- invoice (white bg, full-width top band rect #0EA5E9 h=0.0114 at layer 0) ---
img = load("invoice-1.png")
c = px(img, 0.5, 0.005)
check("invoice", "top band #0EA5E9", close(c, (14, 165, 233), 10), f"pixel={c}")
c = px(img, 0.97, 0.5)
check("invoice", "white bg right-mid", close(c, (255, 255, 255), 12), f"pixel={c}")
n = count_close(img, (0.0, 0.0, 1.0, 1.0), (17, 17, 17), 60)
check("invoice", "dark ink across page", n > 3000, f"dark px={n} (dense small text at 100dpi)")

fails = [r for r in results if not r[2]]
print(f"\n{len(results) - len(fails)}/{len(results)} checks passed")
sys.exit(1 if fails else 0)
