#!/usr/bin/env python3
"""Generate Pixelify's original, self-contained Real_Assests starter library.

The vector files are authored here as SVG; audio is synthesized locally as
PCM WAV. No third-party artwork, music, fonts, or network resources are used.
Run: python3 scripts/generate_real_assets.py
"""

from __future__ import annotations

import argparse
import json
import math
import random
import re
import struct
import wave
from pathlib import Path
from xml.sax.saxutils import escape


ROOT = Path(__file__).resolve().parents[1] / "Real_Assests"
OVERWRITE = False
PALETTE = [
    "#00A6FB", "#7B61FF", "#FF5C8A", "#FF9F43", "#FFD166", "#06D6A0",
    "#5BC0EB", "#F15BB5", "#9BDE7E", "#F4A261", "#E76F51", "#A78BFA",
    "#43AA8B", "#F28482", "#577590", "#F9C74F", "#90BE6D", "#277DA1",
]
INK = "#202238"
WHITE = "#FFFFFF"
SAMPLE_RATE = 22050


def slug(text: str) -> str:
    text = text.lower().replace("&", "and").replace("+", "plus")
    return re.sub(r"[^a-z0-9]+", "-", text).strip("-")


def svg_doc(title: str, body: str, *, animated: bool = False) -> str:
    title_xml = escape(title)
    motion = """<style>
      .motion { transform-box: fill-box; transform-origin: center; }
      @media (prefers-reduced-motion: reduce) { .motion { animation-play-state: paused !important; } }
    </style>""" if animated else ""
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" role="img" aria-labelledby="title desc">
  <title id="title">{title_xml}</title><desc id="desc">Original Pixelify vector asset. Scales cleanly at any size.</desc>
  {motion}{body}
</svg>\n'''


def write_svg(relative: str, title: str, body: str, *, animated: bool = False) -> None:
    path = ROOT / relative
    if path.exists() and not OVERWRITE:
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(svg_doc(title, body, animated=animated), encoding="utf-8")


def sticker_icon(motif: str, color: str, variant: int) -> str:
    """Small, hand-shaped motifs used inside individually varied die-cut art."""
    accent = PALETTE[(variant * 5 + 3) % len(PALETTE)]
    motifs = {
        "smile": f'<circle cx="64" cy="63" r="25" fill="{color}"/><circle cx="55" cy="57" r="3.5" fill="{INK}"/><circle cx="73" cy="57" r="3.5" fill="{INK}"/><path d="M52 69 Q64 82 77 68" fill="none" stroke="{INK}" stroke-width="4" stroke-linecap="round"/>',
        "heart": f'<path d="M64 91 34 63C15 43 44 24 64 47 84 24 113 43 94 63Z" fill="{color}" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>',
        "star": f'<path d="m64 24 10 25 27 2-21 17 7 27-23-15-23 15 7-27-21-17 27-2Z" fill="{color}" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>',
        "flower": f'<g fill="{color}" stroke="{INK}" stroke-width="2.5"><ellipse cx="64" cy="41" rx="12" ry="21"/><ellipse cx="64" cy="87" rx="12" ry="21"/><ellipse cx="41" cy="64" rx="21" ry="12"/><ellipse cx="87" cy="64" rx="21" ry="12"/></g><circle cx="64" cy="64" r="13" fill="{accent}" stroke="{INK}" stroke-width="3"/>',
        "sparkle": f'<path d="M64 18 73 52 108 64 73 75 64 110 54 75 20 64 54 52Z" fill="{color}" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/><path d="m101 24 4 12 12 4-12 4-4 12-4-12-12-4 12-4Z" fill="{accent}"/>',
        "leaf": f'<path d="M28 91C33 42 69 22 101 27c-1 35-21 71-73 64Z" fill="{color}" stroke="{INK}" stroke-width="3"/><path d="M35 88 87 40M53 72l-2-19m18 4 17-3m-28 35-2-17" fill="none" stroke="{WHITE}" stroke-width="3" stroke-linecap="round"/>',
        "rocket": f'<path d="M64 20c22 10 28 30 20 52L64 94 44 72C36 50 42 30 64 20Z" fill="{color}" stroke="{INK}" stroke-width="3"/><circle cx="64" cy="49" r="9" fill="{WHITE}" stroke="{INK}" stroke-width="3"/><path d="m44 66-15 10 8 16 15-10m32-16 15 10-8 16-15-10M55 91l9 19 9-19" fill="{accent}" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>',
        "cloud": f'<path d="M35 83a17 17 0 0 1-2-34 28 28 0 0 1 54-6 21 21 0 0 1 8 40Z" fill="{color}" stroke="{INK}" stroke-width="3"/><path d="M45 66h38" stroke="{WHITE}" stroke-width="4" stroke-linecap="round"/>',
        "coffee": f'<path d="M37 47h48v35a14 14 0 0 1-14 14H51a14 14 0 0 1-14-14Z" fill="{color}" stroke="{INK}" stroke-width="3"/><path d="M85 56h8a12 12 0 0 1 0 24h-8M45 40c-8-8 6-10 0-18m19 18c-8-8 6-10 0-18" fill="none" stroke="{INK}" stroke-width="4" stroke-linecap="round"/>',
        "camera": f'<rect x="28" y="40" width="72" height="52" rx="12" fill="{color}" stroke="{INK}" stroke-width="3"/><path d="m44 40 7-11h24l8 11" fill="{accent}" stroke="{INK}" stroke-width="3"/><circle cx="64" cy="66" r="17" fill="{WHITE}" stroke="{INK}" stroke-width="3"/><circle cx="64" cy="66" r="9" fill="{accent}"/>',
        "lightning": f'<path d="m72 18-39 54h25l-4 38 42-60H69Z" fill="{color}" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>',
        "mountain": f'<path d="m20 95 31-53 17 28 12-18 28 43Z" fill="{color}" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/><path d="m42 57 9-15 11 18-9-5-5 7m22 0 5-8 8 12-7-4-4 5" fill="{WHITE}"/>',
        "pizza": f'<path d="M26 37Q64 16 102 37L69 103q-5 9-11 0Z" fill="{color}" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/><circle cx="55" cy="51" r="4" fill="{INK}"/><circle cx="76" cy="48" r="4" fill="{INK}"/><circle cx="64" cy="72" r="4" fill="{INK}"/><circle cx="51" cy="83" r="4" fill="{INK}"/>',
        "gift": f'<rect x="30" y="49" width="68" height="49" rx="5" fill="{color}" stroke="{INK}" stroke-width="3"/><path d="M26 42h76v15H26zm37 0v56" fill="{accent}" stroke="{INK}" stroke-width="3"/><path d="M64 42c-23 0-27-17-15-19 9-2 15 19 15 19Zm0 0c23 0 27-17 15-19-9-2-15 19-15 19Z" fill="{color}" stroke="{INK}" stroke-width="3"/>',
        "cat": f'<path d="m38 48-4-23 23 12a33 33 0 0 1 15 0l22-12-4 24a34 34 0 1 1-52-1Z" fill="{color}" stroke="{INK}" stroke-width="3"/><circle cx="52" cy="62" r="3" fill="{INK}"/><circle cx="76" cy="62" r="3" fill="{INK}"/><path d="m61 71 4 4 4-4m-4 4c-6 7-12 6-15 2m15-2c6 7 12 6 15 2" fill="none" stroke="{INK}" stroke-width="2.5" stroke-linecap="round"/>',
        "campfire": f'<path d="M65 23c12 21-4 21 6 34 7-4 10-12 8-20 19 19 24 33 17 46-6 12-18 19-34 19-22 0-39-14-36-34 2-13 11-21 21-32-1 11 2 18 8 20 8-10-2-19 10-33Z" fill="{color}" stroke="{INK}" stroke-width="3"/><path d="M48 94 83 78m-38 0 36 17" stroke="{INK}" stroke-width="5" stroke-linecap="round"/>',
        "badge": f'<path d="M64 19 76 25l14-1 5 13 11 8-5 14 3 14-12 8-6 13-14-1-12 7-11-9-14-3-2-14-8-11 8-12 1-14 14-5Z" fill="{color}" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/><path d="m46 64 12 12 25-27" fill="none" stroke="{WHITE}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>',
        "music": f'<path d="M75 25v54a14 14 0 1 1-8-13V41l35-9v39a14 14 0 1 1-8-13V22Z" fill="{color}" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>',
        "book": f'<path d="M28 34q18-7 36 5 18-12 36-5v58q-18-7-36 5-18-12-36-5Z" fill="{color}" stroke="{INK}" stroke-width="3"/><path d="M64 39v58M38 48q11-3 19 2m-19 10q11-3 19 2m33-14q-11-3-19 2m19 10q-11-3-19 2" fill="none" stroke="{WHITE}" stroke-width="3" stroke-linecap="round"/>',
        "sun": f'<circle cx="64" cy="64" r="22" fill="{color}" stroke="{INK}" stroke-width="3"/><path d="M64 14v17m0 74v9M14 64h17m74 0h9M29 29l12 12m46 46 12 12m0-70L87 41m-46 46-12 12" stroke="{color}" stroke-width="7" stroke-linecap="round"/><circle cx="57" cy="60" r="2.5" fill="{INK}"/><circle cx="71" cy="60" r="2.5" fill="{INK}"/><path d="M56 70q8 8 16 0" fill="none" stroke="{INK}" stroke-width="2.5" stroke-linecap="round"/>',
        "speech": f'<path d="M27 35q0-10 12-10h50q12 0 12 12v33q0 12-12 12H61L42 98V82q-15-2-15-14Z" fill="{color}" stroke="{INK}" stroke-width="3"/><circle cx="49" cy="54" r="4" fill="{WHITE}"/><circle cx="64" cy="54" r="4" fill="{WHITE}"/><circle cx="79" cy="54" r="4" fill="{WHITE}"/>',
        "globe": f'<circle cx="64" cy="64" r="39" fill="{color}" stroke="{INK}" stroke-width="3"/><path d="M25 64h78M64 25c-15 13-15 65 0 78m0-78c15 13 15 65 0 78M35 43h58M35 85h58" fill="none" stroke="{WHITE}" stroke-width="3"/>',
    }
    return motifs[motif]


STICKER_SETS = {
    "Reactions": ["smile", "heart", "star", "sparkle", "cat", "badge", "speech", "music"],
    "Food_and_Drink": ["coffee", "pizza", "heart", "smile", "star", "gift", "flower", "sparkle"],
    "Nature": ["leaf", "flower", "cloud", "mountain", "globe", "sparkle", "heart", "sun"],
    "Social": ["camera", "speech", "heart", "globe", "star", "music", "smile", "sparkle"],
    "Travel_and_Camping": ["campfire", "mountain", "globe", "cloud", "star", "rocket", "leaf", "sparkle"],
    "Celebrations": ["gift", "star", "sparkle", "flower", "heart", "badge", "music", "smile"],
    "Learning": ["book", "star", "sparkle", "speech", "globe", "badge", "heart", "smile"],
    "Labels_and_Badges": ["badge", "star", "heart", "sparkle", "speech", "gift", "book", "globe"],
}


def generate_stickers(manifest: list[dict[str, str]]) -> None:
    total = 0
    for category, motifs in STICKER_SETS.items():
        for i in range(24):
            color = PALETTE[(i * 7 + total) % len(PALETTE)]
            motif = motifs[i % len(motifs)]
            shape = i % 6
            if shape == 0:
                backing = f'<circle cx="64" cy="64" r="53" fill="{color}" stroke="{WHITE}" stroke-width="8"/><circle cx="64" cy="64" r="53" fill="none" stroke="{INK}" stroke-width="3"/>'
            elif shape == 1:
                backing = f'<path d="M64 8 78 18 96 15 104 32 120 43 115 62 120 80 103 92 96 111 77 108 64 120 50 108 31 111 24 92 8 80 13 62 8 43 25 32 32 15 50 18Z" fill="{color}" stroke="{WHITE}" stroke-width="8" stroke-linejoin="round"/><path d="M64 8 78 18 96 15 104 32 120 43 115 62 120 80 103 92 96 111 77 108 64 120 50 108 31 111 24 92 8 80 13 62 8 43 25 32 32 15 50 18Z" fill="none" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
            elif shape == 2:
                backing = f'<rect x="12" y="12" width="104" height="104" rx="34" fill="{color}" stroke="{WHITE}" stroke-width="8"/><rect x="12" y="12" width="104" height="104" rx="34" fill="none" stroke="{INK}" stroke-width="3"/>'
            elif shape == 3:
                backing = f'<path d="M64 10c15 0 20 11 32 9s22 3 22 18 1 20 5 29-6 20-15 29-14 23-30 20-23 6-34 0-23-4-29-18S-1 79 8 66 4 43 16 31 34 20 45 20s6-10 19-10Z" fill="{color}" stroke="{WHITE}" stroke-width="8" stroke-linejoin="round"/><path d="M64 10c15 0 20 11 32 9s22 3 22 18 1 20 5 29-6 20-15 29-14 23-30 20-23 6-34 0-23-4-29-18S-1 79 8 66 4 43 16 31 34 20 45 20s6-10 19-10Z" fill="none" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
            elif shape == 4:
                backing = f'<path d="M64 9 79 31l28-5-6 29 22 16-23 15 4 29-29-4-11 18-15-21-29 7 1-31L0 74l26-18-6-28 30 6Z" transform="translate(4 0)" fill="{color}" stroke="{WHITE}" stroke-width="8" stroke-linejoin="round"/><circle cx="64" cy="64" r="51" fill="none" stroke="{INK}" stroke-width="3"/>'
            else:
                backing = f'<path d="M64 10C75 24 107 22 116 39s-4 34 1 48-16 20-29 28-25 4-39 4S17 108 9 94s5-28 3-43 10-24 25-31S52 8 64 10Z" fill="{color}" stroke="{WHITE}" stroke-width="8"/><path d="M64 10C75 24 107 22 116 39s-4 34 1 48-16 20-29 28-25 4-39 4S17 108 9 94s5-28 3-43 10-24 25-31S52 8 64 10Z" fill="none" stroke="{INK}" stroke-width="3"/>'
            icon = sticker_icon(motif, color if motif not in ("heart", "flower", "badge") else PALETTE[(i * 3 + 2) % len(PALETTE)], i + total)
            if i % 4 == 3:
                icon += f'<path d="M22 34 27 22l5 12 12 5-12 5-5 12-5-12-12-5Zm74 47 4-10 4 10 10 4-10 4-4 10-4-10-10-4Z" fill="{WHITE}" stroke="{INK}" stroke-width="1.5"/>'
            filename = f"{slug(category)}/{slug(motif)}-{i + 1:02d}.svg"
            title = f"{category.replace('_', ' ')} {motif} sticker {i + 1:02d}"
            write_svg(f"Stickers/{filename}", title, backing + icon)
            manifest.append({"domain": "Stickers", "category": category, "name": title, "path": f"Stickers/{filename}", "format": "svg"})
            total += 1


def character_svg(kind: str, index: int) -> str:
    color = PALETTE[(index * 5 + 1) % len(PALETTE)]
    accent = PALETTE[(index * 7 + 5) % len(PALETTE)]
    skin = ["#F6C89F", "#B97959", "#8D5A45", "#E7AE80", "#F4D0AF", "#C98E69"][index % 6]
    eyes = '<circle cx="51" cy="54" r="3" fill="#202238"/><circle cx="77" cy="54" r="3" fill="#202238"/>'
    smile = '<path d="M52 67q12 12 24 0" fill="none" stroke="#202238" stroke-width="3" stroke-linecap="round"/>'
    if kind == "People":
        head = f'<circle cx="64" cy="49" r="29" fill="{skin}" stroke="{INK}" stroke-width="3"/><path d="M35 48q0-32 31-32 31 2 29 34-9-15-20-18-15 14-40 11Z" fill="{color}" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
        body = f'<path d="M27 119q4-35 37-35t37 35Z" fill="{accent}" stroke="{INK}" stroke-width="3"/><path d="m48 91 16 16 16-16" fill="none" stroke="{WHITE}" stroke-width="4"/>'
    elif kind == "Animals":
        ear = f'<path d="m43 38-9-23 24 12m27 11 9-23-24 12" fill="{color}" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/>'
        head = f'{ear}<circle cx="64" cy="54" r="31" fill="{color}" stroke="{INK}" stroke-width="3"/><ellipse cx="64" cy="67" rx="16" ry="11" fill="{skin}"/><ellipse cx="64" cy="64" rx="4" ry="3" fill="{INK}"/>'
        eyes = '<circle cx="51" cy="53" r="3" fill="#202238"/><circle cx="77" cy="53" r="3" fill="#202238"/>'
        body = f'<path d="M32 119q5-34 32-34t32 34Z" fill="{accent}" stroke="{INK}" stroke-width="3"/><path d="M48 104q16 10 32 0" fill="none" stroke="{WHITE}" stroke-width="3"/>'
    elif kind == "Robots":
        head = f'<rect x="35" y="24" width="58" height="53" rx="16" fill="{color}" stroke="{INK}" stroke-width="4"/><path d="M64 24V13m-5 0h10" stroke="{INK}" stroke-width="4" stroke-linecap="round"/><rect x="46" y="42" width="11" height="11" rx="5" fill="{WHITE}"/><rect x="71" y="42" width="11" height="11" rx="5" fill="{WHITE}"/><path d="M51 66h26" stroke="{INK}" stroke-width="4" stroke-linecap="round"/>'
        eyes = ""
        smile = ""
        body = f'<path d="M43 80h42l14 39H29Z" fill="{accent}" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/><circle cx="64" cy="99" r="7" fill="{WHITE}"/><path d="M28 92H16m96 0H100" stroke="{INK}" stroke-width="5" stroke-linecap="round"/>'
    else:  # Fantasy
        head = f'<circle cx="64" cy="50" r="29" fill="{skin}" stroke="{INK}" stroke-width="3"/><path d="M39 35 29 9l28 14 7-18 9 18 25-15-8 29Z" fill="{color}" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
        body = f'<path d="M64 78 94 119H34Z" fill="{accent}" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/><path d="m50 101 14 11 14-11" fill="none" stroke="{WHITE}" stroke-width="3"/>'
    return f'<path d="M12 108q0-13 13-13t13 13-13 13-13-13Zm75-75 3-8 3 8 8 3-8 3-3 8-3-8-8-3Z" fill="{accent}"/><ellipse cx="64" cy="119" rx="43" ry="5" fill="#202238" opacity=".12"/>{body}{head}{eyes}{smile}'


def generate_characters(manifest: list[dict[str, str]]) -> None:
    for kind in ("People", "Animals", "Fantasy", "Robots"):
        for i in range(24):
            title = f"{kind} character {i + 1:02d}"
            body = character_svg(kind, i + [0, 24, 48, 72][("People", "Animals", "Fantasy", "Robots").index(kind)])
            rel = f"Graphic_Characters/{kind}/{slug(kind)}-{i + 1:02d}.svg"
            write_svg(rel, title, body)
            manifest.append({"domain": "Graphic_Characters", "category": kind, "name": title, "path": rel, "format": "svg"})


MOTIFS = ["star", "heart", "flower", "sparkle", "cloud", "rocket", "leaf", "smile", "music", "lightning", "camera", "globe", "gift", "campfire", "badge", "book"]
MOTIONS = [
    ("float", "float", "3.2s", "ease-in-out", "infinite alternate"),
    ("pulse", "pulse", "2.4s", "ease-in-out", "infinite"),
    ("spin", "spin", "7s", "linear", "infinite"),
    ("bounce", "bounce", "1.8s", "cubic-bezier(.34,1.56,.64,1)", "infinite"),
]


def generate_animations(manifest: list[dict[str, str]]) -> None:
    groups = ["Ambient", "Celebration", "Loading", "Emphasis"]
    for group_index, group in enumerate(groups):
        for i in range(24):
            motif = MOTIFS[(i + group_index * 3) % len(MOTIFS)]
            color = PALETTE[(i * 3 + group_index * 4) % len(PALETTE)]
            anim_name, key, duration, easing, repeat = MOTIONS[(i + group_index) % len(MOTIONS)]
            secondary = PALETTE[(i * 7 + 2) % len(PALETTE)]
            icon = sticker_icon(motif, color, i + group_index)
            if group == "Celebration":
                extra = f'<circle class="spark spark-a" cx="23" cy="29" r="5" fill="{secondary}"/><circle class="spark spark-b" cx="104" cy="32" r="4" fill="{WHITE}"/><path class="spark spark-c" d="m22 94 7-12 7 12Zm69 8 5-9 5 9Z" fill="{secondary}"/>'
            elif group == "Loading":
                extra = f'<circle cx="41" cy="111" r="3" fill="{color}"/><circle cx="64" cy="111" r="3" fill="{secondary}"/><circle cx="87" cy="111" r="3" fill="{color}"/><style>.dot {{ animation: dot 1.1s ease-in-out infinite; }} .dot:nth-of-type(2){{animation-delay:.15s}}.dot:nth-of-type(3){{animation-delay:.3s}}@keyframes dot{{50%{{opacity:.25;transform:translateY(-5px)}}}}</style><circle class="dot" cx="41" cy="111" r="3" fill="{color}"/><circle class="dot" cx="64" cy="111" r="3" fill="{secondary}"/><circle class="dot" cx="87" cy="111" r="3" fill="{color}"/>'
            elif group == "Emphasis":
                extra = f'<path d="M15 64h17m64 0h17M64 13v17m0 68v17" stroke="{secondary}" stroke-width="4" stroke-linecap="round"/><circle class="ping" cx="64" cy="64" r="47" fill="none" stroke="{secondary}" stroke-width="3" opacity=".6"/>'
            else:
                extra = f'<circle cx="25" cy="40" r="3" fill="{secondary}"/><circle cx="102" cy="85" r="4" fill="{secondary}"/><path d="m91 20 4 9 9 4-9 4-4 9-4-9-9-4 9-4Z" fill="{WHITE}"/>'
            css = f'''<style>
              .hero {{ animation: {key} {duration} {easing} {repeat}; }}
              .spark-a {{ animation: twinkle 1.4s ease-in-out infinite alternate; transform-origin:center; }}
              .spark-b {{ animation: twinkle 1.8s ease-in-out .2s infinite alternate; transform-origin:center; }}
              .spark-c {{ animation: twinkle 1.6s ease-in-out .4s infinite alternate; transform-origin:center; }}
              .ping {{ animation: ping 2s ease-out infinite; transform-origin:center; }}
              @keyframes float {{ to {{ transform: translateY(-8px) rotate(-3deg); }} }}
              @keyframes pulse {{ 50% {{ transform: scale(1.08); }} }}
              @keyframes spin {{ to {{ transform: rotate(360deg); }} }}
              @keyframes bounce {{ 50% {{ transform: translateY(-9px) scale(1.03); }} }}
              @keyframes twinkle {{ to {{ transform: scale(.65) rotate(18deg); opacity: .45; }} }}
              @keyframes ping {{ to {{ transform: scale(1.22); opacity: 0; }} }}
              @media (prefers-reduced-motion: reduce) {{ .hero,.spark-a,.spark-b,.spark-c,.ping {{ animation: none !important; }} }}
            </style>'''
            body = f'{css}{extra}<g class="hero" style="transform-origin:64px 64px">{icon}</g>'
            title = f"{group} {motif} {anim_name} animation {i + 1:02d}"
            rel = f"Animations/{group}/{slug(motif)}-{anim_name}-{i + 1:02d}.svg"
            write_svg(rel, title, body, animated=True)
            manifest.append({"domain": "Animations", "category": group, "name": title, "path": rel, "format": "animated-svg", "motion": anim_name})


def envelope(t: float, attack: float, release: float, duration: float) -> float:
    if t < 0 or t > duration:
        return 0.0
    a = min(1.0, t / max(attack, 1e-5))
    r = min(1.0, (duration - t) / max(release, 1e-5))
    return max(0.0, min(a, r))


def synth_sfx(kind: str, variant: int) -> tuple[list[float], float]:
    rng = random.Random(f"pixelify-{kind}-{variant}")
    duration = [0.20, 0.26, 0.42, 0.75, 0.95, 1.25][variant % 6]
    freq = 280 + (variant * 97) % 1120
    samples: list[float] = []
    phase = rng.random() * math.tau
    for n in range(int(SAMPLE_RATE * duration)):
        t = n / SAMPLE_RATE
        p = t / duration
        env = envelope(t, min(0.012 + variant * 0.002, duration * .2), max(.025, duration * .3), duration)
        noise = rng.random() * 2 - 1
        if kind == "Click":
            value = (math.sin(math.tau * freq * t + phase) * .65 + noise * .15) * math.exp(-t * (20 + variant * 2))
        elif kind == "Pop":
            f = freq * (1.7 - .9 * p)
            value = math.sin(math.tau * f * t + phase) * math.exp(-t * (5.5 + variant))
        elif kind == "Chime":
            value = (math.sin(math.tau * freq * t) + .5 * math.sin(math.tau * freq * 2.01 * t) + .23 * math.sin(math.tau * freq * 3.97 * t)) * math.exp(-t * (2.2 + variant * .12))
        elif kind == "Whoosh":
            filt = math.sin(math.tau * (180 + 1900 * p) * t) * .35
            value = (noise * .58 + filt) * math.sin(math.pi * p) ** 1.3
        elif kind == "Riser":
            f = 110 + (2200 + variant * 80) * p * p
            value = (math.sin(math.tau * f * t) * .48 + noise * .12) * (p ** 1.1)
        elif kind == "Impact":
            f = 62 + 45 * math.exp(-t * 18)
            value = math.sin(math.tau * f * t) * math.exp(-t * (6 + variant * .3)) + noise * math.exp(-t * 40) * .25
        elif kind == "Sparkle":
            tones = [freq * 1.0, freq * 1.26, freq * 1.5, freq * 2.02]
            value = sum(math.sin(math.tau * f * t + phase * j) * math.exp(-max(0, t - j * .045) * 6) for j, f in enumerate(tones)) * .2
        else:  # Drum roll / short snare flourish
            pulse = (0.4 + 0.6 * abs(math.sin(math.tau * (9 + variant) * t)))
            value = (noise * .75 + math.sin(math.tau * (90 + variant * 4) * t) * .25) * pulse * (0.35 + p * .55) * env
        samples.append(value * env * .72)
    return samples, duration


def write_wav(path: Path, samples: list[float]) -> None:
    if path.exists() and not OVERWRITE:
        return
    peak = max((abs(x) for x in samples), default=1.0)
    gain = min(0.92 / max(peak, 1e-6), 2.0)
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(SAMPLE_RATE)
        frames = bytearray()
        for value in samples:
            frames.extend(struct.pack("<h", int(max(-1, min(1, value * gain)) * 32767)))
        out.writeframes(frames)


def synth_loop(style: str, variant: int) -> list[float]:
    rng = random.Random(f"pixelify-loop-{style}-{variant}")
    bpm = {"Bright": 112 + variant * 2, "Calm": 82 + variant, "Playful": 118 + variant * 2, "Focus": 96 + variant}[style]
    beat = 60 / bpm
    duration = beat * 16
    roots = {"Bright": [220, 196, 174.6, 196], "Calm": [174.6, 146.8, 164.8, 130.8], "Playful": [261.6, 220, 246.9, 196], "Focus": [196, 164.8, 220, 174.6]}[style]
    scales = {"Bright": [0, 2, 4, 7, 9], "Calm": [0, 3, 5, 7, 10], "Playful": [0, 2, 5, 7, 9], "Focus": [0, 2, 3, 7, 9]}[style]
    root = roots[variant % len(roots)] * (2 ** (variant // 4))
    output = [0.0] * int(SAMPLE_RATE * duration)
    def add_tone(start: float, length: float, frequency: float, volume: float, shape: str = "sine") -> None:
        first = int(start * SAMPLE_RATE)
        count = min(int(length * SAMPLE_RATE), len(output) - first)
        for j in range(max(0, count)):
            t = j / SAMPLE_RATE
            env = envelope(t, min(.12, length * .35), min(.3, length * .45), length)
            phase = math.tau * frequency * t
            if shape == "tri":
                raw = (2 / math.pi) * math.asin(math.sin(phase))
            elif shape == "soft":
                raw = math.sin(phase) * .78 + math.sin(phase * 2) * .16 + math.sin(phase * 3) * .06
            else:
                raw = math.sin(phase)
            output[first + j] += raw * env * volume
    for bar in range(4):
        base = roots[(bar + variant) % len(roots)] * (2 ** (variant // 4))
        chord_intervals = [0, 4, 7] if style != "Calm" else [0, 3, 7]
        for interval in chord_intervals:
            add_tone(bar * beat * 4, beat * 4, base * 2 ** (interval / 12), .10, "soft")
        for b in (0, 2):
            add_tone((bar * 4 + b) * beat, beat * 1.4, base * .5, .23, "tri")
        for step in range(8):
            if rng.random() < .22:
                continue
            degree = scales[rng.randrange(len(scales))]
            octave = rng.choice([1, 2, 2, 3])
            start = (bar * 4 + step * .5) * beat
            add_tone(start, beat * rng.choice([.32, .5, .72]), base * 2 ** (degree / 12) * octave, .12 if style == "Focus" else .16, "soft")
    # Tiny noise taps provide an organic pulse without masking the loop.
    for beat_index in range(16):
        if beat_index % 2 == 1 and style in ("Calm", "Focus"):
            continue
        start = int(beat_index * beat * SAMPLE_RATE)
        for j in range(min(int(.025 * SAMPLE_RATE), len(output) - start)):
            t = j / SAMPLE_RATE
            output[start + j] += (rng.random() * 2 - 1) * math.exp(-t * 95) * (.035 if style == "Calm" else .055)
    # Identical short fade at the loop boundary prevents a click.
    fade = int(.035 * SAMPLE_RATE)
    for j in range(fade):
        factor = j / fade
        output[j] *= factor
        output[-1 - j] *= factor
    return output


def generate_audio(manifest: list[dict[str, str]]) -> None:
    groups = ["Click", "Pop", "Chime", "Whoosh", "Riser", "Impact", "Sparkle", "Drumroll"]
    for kind in groups:
        for i in range(8):
            samples, duration = synth_sfx(kind, i)
            title = f"{kind} sound effect {i + 1:02d}"
            rel = f"Audio/Sound_Effects/{slug(kind)}/{slug(kind)}-{i + 1:02d}.wav"
            write_wav(ROOT / rel, samples)
            manifest.append({"domain": "Audio", "category": f"Sound_Effects/{kind}", "name": title, "path": rel, "format": "wav", "duration_seconds": round(duration, 2), "sample_rate": SAMPLE_RATE})
    for style in ("Bright", "Calm", "Playful", "Focus"):
        for i in range(8):
            samples = synth_loop(style, i)
            title = f"{style} music loop {i + 1:02d}"
            rel = f"Audio/Music_Loops/{slug(style)}/{slug(style)}-loop-{i + 1:02d}.wav"
            write_wav(ROOT / rel, samples)
            manifest.append({"domain": "Audio", "category": f"Music_Loops/{style}", "name": title, "path": rel, "format": "wav", "sample_rate": SAMPLE_RATE, "loop": True, "bpm": {"Bright": 112 + i * 2, "Calm": 82 + i, "Playful": 118 + i * 2, "Focus": 96 + i}[style]})


def make_dirs() -> None:
    for path in (
        "Audio/Sound_Effects", "Audio/Music_Loops", "Animations/Ambient",
        "Animations/Celebration", "Animations/Loading", "Animations/Emphasis",
        "Graphic_Characters/People", "Graphic_Characters/Animals",
        "Graphic_Characters/Fantasy", "Graphic_Characters/Robots",
        *(f"Stickers/{slug(name)}" for name in STICKER_SETS),
    ):
        (ROOT / path).mkdir(parents=True, exist_ok=True)


def main() -> None:
    global OVERWRITE
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--force", action="store_true", help="replace generated files that already exist")
    OVERWRITE = parser.parse_args().force
    make_dirs()
    manifest: list[dict[str, str]] = []
    generate_audio(manifest)
    generate_animations(manifest)
    generate_characters(manifest)
    generate_stickers(manifest)
    manifest_path = ROOT / "asset-manifest.json"
    if manifest_path.exists():
        try:
            previous = json.loads(manifest_path.read_text(encoding="utf-8"))
            generated_paths = {item["path"] for item in manifest}
            # Keep separately curated additions in the shared catalog.
            manifest.extend(
                item for item in previous.get("assets", [])
                if item.get("path") not in generated_paths
            )
        except (OSError, json.JSONDecodeError):
            pass
    manifest.sort(key=lambda item: (item["domain"], item["category"], item["name"]))
    manifest_path.write_text(json.dumps({
        "title": "Pixelify Real Assets",
        "version": 1,
        "generated_by": "scripts/generate_real_assets.py",
        "description": "Original local vector art, animations, and synthesized audio for Pixelify. No external media files are embedded.",
        "total_assets": len(manifest),
        "assets": manifest,
    }, indent=2) + "\n", encoding="utf-8")
    counts: dict[str, int] = {}
    for item in manifest:
        counts[item["domain"]] = counts.get(item["domain"], 0) + 1
    print(json.dumps({"root": str(ROOT), "total_assets": len(manifest), "by_domain": counts}, indent=2))


if __name__ == "__main__":
    main()
