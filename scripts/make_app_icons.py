"""Make the app (PWA) icons from the original Miles4Hire logo.

The logo itself is not changed: its wordmark is placed, as it is, in the middle of a
cream square with a short gold line under it. Run:  python3 scripts/make_app_icons.py
"""
import os
from PIL import Image, ImageChops, ImageDraw

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "assets", "img")
CREAM, GOLD = (250, 249, 246), (201, 166, 70)
logo = Image.open(os.path.join(ROOT, "miles4hire-logo-original.jpg")).convert("RGB")
word = logo.crop((8, 87, 193, 113))  # the wordmark with a little of its own white margin


def icon(size, width_share, name):
    w = round(size * width_share)
    h = round(word.height * w / word.width)
    art = word.resize((w, h), Image.LANCZOS)
    canvas = Image.new("RGB", (size, size), CREAM)
    x, y = (size - w) // 2, (size - h) // 2 - round(size * 0.02)
    # multiply: the logo's white background becomes cream, its colours stay as they are
    region = canvas.crop((x, y, x + w, y + h))
    canvas.paste(ImageChops.multiply(art, region), (x, y))
    d = ImageDraw.Draw(canvas)
    lw, lh = round(size * 0.16), max(2, round(size * 0.012))
    ly = y + h + round(size * 0.045)
    d.rounded_rectangle(((size - lw) // 2, ly, (size + lw) // 2, ly + lh), radius=lh // 2, fill=GOLD)
    os.makedirs(os.path.join(ROOT, "app"), exist_ok=True)
    canvas.save(os.path.join(ROOT, "app", name), optimize=True)
    print(name, canvas.size)


icon(192, 0.84, "icon-192.png")
icon(512, 0.84, "icon-512.png")
icon(512, 0.70, "icon-maskable-512.png")  # stays inside Android's round/rounded masks
icon(180, 0.84, "apple-touch-icon.png")
