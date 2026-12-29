# SPDX-License-Identifier: GPL-3.0-only
"""Draws the Bulk Download icon: Entropía's icon with a download badge on top.

Usage: python3 scripts/make-icons.py <entropia-icon-128.png> public/icon
"""
import sys
from PIL import Image, ImageDraw

base = Image.open(sys.argv[1]).convert('RGBA')
out = sys.argv[2]
S = 1024  # work large, then reduce
big = base.resize((S, S), Image.LANCZOS)
d = ImageDraw.Draw(big)
r = int(S * 0.19)                      # badge radius
cx, cy = S - r - int(S * 0.03), S - r - int(S * 0.03)
d.ellipse((cx - r - 24, cy - r - 24, cx + r + 24, cy + r + 24), fill=(11, 13, 17, 255))  # dark ring
d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(34, 211, 238, 255))                    # cyan disc
w = int(r * 0.20)                      # stroke
white = (255, 255, 255, 255)
top, tip = cy - int(r * 0.52), cy + int(r * 0.22)
d.line((cx, top, cx, tip), fill=white, width=w)                                          # shaft
d.line((cx - int(r * 0.42), tip - int(r * 0.42), cx, tip), fill=white, width=w)          # head
d.line((cx + int(r * 0.42), tip - int(r * 0.42), cx, tip), fill=white, width=w)
d.line((cx - int(r * 0.55), cy + int(r * 0.58), cx + int(r * 0.55), cy + int(r * 0.58)), fill=white, width=w)  # tray
for s in (16, 32, 48, 128):
    big.resize((s, s), Image.LANCZOS).save(f'{out}/{s}.png')
big.resize((256, 256), Image.LANCZOS).save('/tmp/bulk-icon-preview.png')
