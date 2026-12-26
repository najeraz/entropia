# Flat 2D "Entropía" wordmarks, built from the icon "E" (design/logo/icon/2d/icon.svg).
# Needs: pip install fonttools uharfbuzz. Usage: python3 gen.py  -> option-N.svg
import os
import random
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen

HERE = os.path.dirname(os.path.abspath(__file__))
FONT = os.path.join(HERE, '../../icon/2d/SpaceGrotesk-SemiBold.ttf')
BG, WHITE, CYAN, PINK = '#0B0D11', '#F7F9FB', '#3FE3EE', '#F06BE0'
SIZE, BASE, X0 = 330, 375, 164.26  # same size, baseline and origin as the icon
K = SIZE / 1000

font = TTFont(FONT)
glyphs = font.getGlyphSet()
hbfont = hb.Font(hb.Face(hb.Blob.from_file_path(FONT)))


def shape(text):
    buf = hb.Buffer()
    buf.add_str(text)
    buf.guess_segment_properties()
    hb.shape(hbfont, buf)
    out, x = [], 0
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        name = font.getGlyphName(info.codepoint)
        pen, bounds = SVGPathPen(glyphs), BoundsPen(glyphs)
        glyphs[name].draw(pen)
        glyphs[name].draw(bounds)
        b = bounds.bounds
        out.append(dict(d=pen.getCommands(), x=X0 + x * K,
                        x0=X0 + (x + b[0]) * K, x1=X0 + (x + b[2]) * K))
        x += pos.x_advance
    return out


WORD = shape('Entropía')
WORD_DOTLESS = shape('Entropıa')
clips = []


def glyph(g, dx=0, fill=WHITE):
    return (f'<path transform="translate({g["x"] + dx:.2f} {BASE}) scale({K:.5f} -{K:.5f})" '
            f'fill="{fill}" d="{g["d"]}"/>')


def cut(letters, bands):
    """Draw letters in horizontal bands (y0, y1, dx)."""
    out = ''
    for y0, y1, dx in bands:
        cid = f'c{len(clips)}'
        clips.append(f'<clipPath id="{cid}"><rect x="-200" y="{y0}" width="2400" height="{y1 - y0}"/></clipPath>')
        out += f'<g clip-path="url(#{cid})">' + ''.join(glyph(g, dx) for g in letters) + '</g>'
    return out


def rect(x, y, w, h, fill=WHITE, o=1):
    return f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" fill="{fill}" opacity="{o}"/>'


def bar(x0, x1, y, fill, up, h=20):
    """Slanted bar; up=True narrows at the bottom (cyan), otherwise leans right (pink)."""
    pts = (f'{x0:.1f},{y} {x1:.1f},{y} {x1 - 30:.1f},{y + h} {x0:.1f},{y + h}' if up else
           f'{x0:.1f},{y} {x1 - 25:.1f},{y} {x1:.1f},{y + h} {x0 + 20:.1f},{y + h}')
    return f'<polygon points="{pts}" fill="{fill}" opacity="{.85 if up else .75}"/>'


ICON_BANDS = [(-50, 200, -7), (200, 262, 0), (262, 276, 9), (276, 600, 0)]
E_ECHOES = rect(196, 282, 118, 5, o=.85) + rect(204, 190, 30, 4, o=.6)
E_SLIT = rect(150, 231, 190, 3, BG, .9)
END = WORD[-1]['x1']


def icon_e():
    return (bar(150, 300, 120, CYAN, True) + bar(220, 365, 396, PINK, False)
            + cut(WORD[:1], ICON_BANDS) + E_ECHOES + E_SLIT)


def option1():
    """The icon's cut runs through the whole word in one line."""
    return (bar(150, 300, 120, CYAN, True) + bar(END - 145, END + 18, 396, PINK, False)
            + cut(WORD, [(-50, 200, -7), (200, 262, 0), (262, 276, 12), (276, 600, 0)])
            + E_ECHOES + E_SLIT)


def option2():
    """Icon E as is, the rest clean."""
    return icon_e() + ''.join(glyph(g) for g in WORD[1:])


def option3():
    """Every letter has its own cut, at its own height."""
    cuts = [None, (300, 316, 10), (238, 254, -10), (326, 342, 10), (262, 278, -10),
            (300, 316, 10), (318, 334, -10), (276, 292, 10)]
    out = icon_e()
    for g, c in zip(WORD[1:], cuts[1:]):
        y0, y1, dx = c
        out += cut([g], [(-50, y0, 0), (y0, y1, dx), (y1, 600, 0)])
    return out


def option4():
    """Icon E, clean letters, and the accent of the í is the icon's cyan bar;
    the pink bar stretches until the descender of the p."""
    i = WORD_DOTLESS[6]
    pts = f'{i["x0"] + 14:.1f},186 {i["x0"] + 40:.1f},136 {i["x0"] + 96:.1f},136 {i["x0"] + 54:.1f},186'
    e = bar(220, WORD[5]['x0'] - 22, 396, PINK, False) + cut(WORD[:1], ICON_BANDS) + E_ECHOES + E_SLIT
    return (e + ''.join(glyph(g) for g in WORD_DOTLESS[1:])
            + f'<polygon points="{pts}" fill="{CYAN}"/>')


def option1_bars(cyan):
    """Option 1 with the exact icon E and bars along the word; cyan = [(x0, x1, y)]."""
    n, t, r, o, p, i, a = WORD[1:]
    out = icon_e() + ''.join(bar(x0, x1, y, CYAN, True) for x0, x1, y in cyan)
    for x0, x1 in ((n['x0'] + 66, t['x0'] + 34), (r['x0'] - 4, r['x0'] + 66),
                   (o['x0'] + 60, o['x0'] + 158), (i['x0'] - 12, a['x0'] + 22),
                   (a['x0'] + 72, a['x1'] + 18)):
        out += bar(x0, x1, 396, PINK, False)
    return out + cut(WORD[1:], [(-50, 200, -7), (200, 262, 0), (262, 276, 12), (276, 600, 0)])


def option1b():
    """Cyan bars follow the height of each letter."""
    n, t, r, o, p, i, a = WORD[1:]
    return option1_bars([(n['x0'] - 22, n['x0'] + 58, 188), (t['x0'] + 8, t['x0'] + 108, 135),
                         (r['x0'] - 30, r['x0'] + 38, 188), (p['x0'] - 48, p['x0'] + 62, 188)])


def fade(gid, color, x0, solid, x1, opacity):
    """Horizontal gradient: flat until `solid`, then fading out at x1."""
    stops = ''.join(f'<stop offset="{(x - x0) / (x1 - x0):.3f}" stop-color="{color}" stop-opacity="{o:.2f}"/>'
                    for x, o in ((x0, opacity), (solid, opacity), ((solid + x1) / 2, opacity * .45), (x1, 0)))
    clips.append(f'<linearGradient id="{gid}" gradientUnits="userSpaceOnUse" x1="{x0:.1f}" y1="0" '
                 f'x2="{x1:.1f}" y2="0">{stops}</linearGradient>')


def option1c():
    """One effect: both bars are born at the E and run straight along the word, fading out."""
    p = WORD[5]
    stem0, stem1 = p['x0'], p['x0'] + 38  # the pink bar opens around the descender of the p
    end = END + 18
    fade('cy', CYAN, 150, 300, end, .85)
    fade('pk', PINK, 220, 365, end, .75)
    out = f'<polygon points="150,120 {end:.1f},120 {end - 30:.1f},140 150,140" fill="url(#cy)"/>'
    out += (f'<polygon points="220,396 {stem0 - 16:.1f},396 {stem0 - 16:.1f},416 240,416" fill="url(#pk)"/>'
            f'<polygon points="{stem1 + 16:.1f},396 {end - 25:.1f},396 {end:.1f},416 {stem1 + 16:.1f},416" fill="url(#pk)"/>')
    return (out + cut(WORD[:1], ICON_BANDS) + E_ECHOES + E_SLIT
            + cut(WORD[1:], [(-50, 200, -7), (200, 262, 0), (262, 276, 12), (276, 600, 0)]))


def option1d():
    """One straight cut crosses the whole word and its light tints every letter alike:
    cyan on the edge above, pink on the edge below, both fading into white. The halves
    slide apart along the cut, as the slices of the icon E do."""
    y, gap, shift, reach = 276, 4, 11, 62
    for gid, color, start, end in (('cy', CYAN, y - gap, y - gap - reach), ('pk', PINK, y + gap, y + gap + reach)):
        # userSpaceOnUse is resolved in the glyph's own space, so convert to font units.
        clips.append(f'<linearGradient id="{gid}" gradientUnits="userSpaceOnUse" x1="0" x2="0" '
                     f'y1="{(BASE - start) / K:.1f}" y2="{(BASE - end) / K:.1f}">'
                     f'<stop offset="0" stop-color="{color}"/><stop offset=".12" stop-color="{color}"/>'
                     f'<stop offset="1" stop-color="{WHITE}"/></linearGradient>')
    out = ''
    for gid, y0, y1, dx in (('cy', -50, y - gap, -shift), ('pk', y + gap, 600, shift)):
        cid = f'c{len(clips)}'
        clips.append(f'<clipPath id="{cid}"><rect x="-200" y="{y0}" width="2400" height="{y1 - y0}"/></clipPath>')
        out += f'<g clip-path="url(#{cid})">' + ''.join(glyph(g, dx, f'url(#{gid})') for g in WORD) + '</g>'
    return out


def option1e():
    """Icon E and the letters of option 1, untouched; the cyan and pink bars run from
    more to less, shorter and further apart with the distance to the E."""
    start, stop = 300, WORD[-1]['x0']

    def strength(x):
        return max(0, min(1, 1 - (x - start) / (stop - start)))

    def bars(x, y, color, up, avoid=None):
        out = ''
        while True:
            x += 34 + 70 * (1 - strength(x))
            if avoid and x - 14 < avoid[1] and x + 8 + 130 * strength(x) > avoid[0] - 14:
                x = avoid[1] + 16
            k = strength(x)
            if k < .15:
                return out
            length, h = 8 + 130 * k, 4 + 16 * k
            t, d = y - h / 2, h / 20  # centred on the line of the E's own bar
            pts = (f'{x:.1f},{t:.1f} {x + length:.1f},{t:.1f} {x + length - 30 * d:.1f},{t + h:.1f} {x:.1f},{t + h:.1f}' if up else
                   f'{x:.1f},{t:.1f} {x + length - 25 * d:.1f},{t:.1f} {x + length:.1f},{t + h:.1f} {x + 20 * d:.1f},{t + h:.1f}')
            out += f'<polygon points="{pts}" fill="{color}" opacity="{.85 if up else .75}"/>'
            x += length

    p = WORD[5]
    out = icon_e() + bars(300, 130, CYAN, True) + bars(365, 406, PINK, False, (p['x0'], p['x0'] + 38))
    return out + cut(WORD[1:], [(-50, 200, -7), (200, 262, 0), (262, 276, 12), (276, 600, 0)])


def option1f(seed=6):
    """Icon E and the letters of option 1, untouched. The E's two bars run on as beams of
    light that glitch more and more to the right, until they fall apart."""
    rng = random.Random(seed)
    first, last = 385, END + 6
    rows = (0, 7, 13, 20)  # the beam is torn in three thin horizontal slices
    # One glitch pattern for both beams: tears every `step`, slices sliding or missing.
    pieces, x = [], first
    while x < last:
        t = (x - first) / (last - first)
        step = rng.uniform(70, 150) * (1 - .62 * t)
        lost = [rng.random() < .1 + .75 * t ** 1.2 for _ in range(3)]
        if t < .85 and all(lost):
            lost[rng.randrange(3)] = False
        for row in range(3):
            slide = rng.uniform(-1, 1) * (10 + 34 * t)
            cut_out = rng.uniform(4, 12 + 34 * t) if rng.random() < .35 + .6 * t else 0
            if not lost[row]:
                pieces.append((row, x + slide, min(last, x + slide + step - cut_out)))
        x += step
    accent, stem = WORD[6], WORD[5]['x0']

    def beam(solid, y, color, opacity, flip, holes):
        d = solid
        for row, x0, x1 in pieces:
            y0, y1 = (20 - rows[row + 1], 20 - rows[row]) if flip else (rows[row], rows[row + 1])
            spans = [(max(x0, first), x1)]
            for h0, h1, top, bottom in holes:
                if y0 < bottom and y1 > top:
                    spans = [p for a, b in spans for p in ((a, min(b, h0)), (max(a, h1), b))]
            for a, b in spans:
                if b - a > 7:
                    d += f'M{a:.1f} {y + y0}H{b:.1f}V{y + y1}H{a:.1f}Z'
        return f'<path d="{d}" fill="{color}" opacity="{opacity}"/>'

    return (beam(f'M150 120H{first}V140H150Z', 120, CYAN, .85, False,
                 [(accent['x0'] - 12, accent['x1'] + 24, 6, 20)])
            + beam(f'M220 396H{first}V416H240Z', 396, PINK, .75, True, [(stem - 14, stem + 52, 0, 20)])
            + cut(WORD[:1], ICON_BANDS) + E_ECHOES + E_SLIT
            + cut(WORD[1:], [(-50, 200, -7), (200, 262, 0), (262, 276, 12), (276, 600, 0)]))


# --- Glitch types -----------------------------------------------------------------
# The E is the icon's, bars included. A thin slanted cut after its two bars starts the
# beams, which run along the word and break up more and more to the right.
LAST = END + 6
CUT = 9  # width of that first cut


def progress(x):
    return max(0, min(1, (x - 330) / (LAST - 330)))


def quad(u0, u1, v0, v1, s0=0, s1=0, dy=0):
    """Piece of a beam; s0 and s1 are the slants of its left and right edges."""
    return [(u0 + s0 * v0, v0 + dy), (u1 + s1 * v0, v0 + dy), (u1 + s1 * v1, v1 + dy), (u0 + s0 * v1, v1 + dy)]


def diagonal(rng, u, slant):
    """Slices cut at the angle of the icon's bars, slipping along that angle."""
    out, first = [], True
    while u < LAST - 30:
        t = progress(u)
        w = rng.uniform(.75, 1.25) * (190 * (1 - t) ** 1.5 + 16)
        slip = 0 if first else rng.choice((-1, 1)) * rng.uniform(.5, 1) * (3 + 8 * t)
        piece = quad(u, u + w, 0, 20, slant, slant)
        out.append([(x + slant * slip, v + slip) for x, v in piece])
        u += w + rng.uniform(.7, 1.3) * (5 + 62 * t ** 1.6)
        first = False
    return out


def blocks(rng, u, slant):
    """Few, large, clean blocks jumping up and down."""
    out, level = [quad(u, 500, 0, 20, slant, 0)], 0
    u = 500
    while u < LAST - 40:
        t = progress(u)
        w = rng.uniform(.55, 1.45) * (165 - 105 * t)
        level = rng.choice([v for v in (-1, 0, 1) if v != level])
        out.append(quad(u, u + w, 0, 20, dy=level * (7 + 6 * t)))
        u += w + (0 if t < .35 else rng.uniform(.4, 1.6) * 80 * (t - .2))
    return out


def scanlines(rng, u, slant):
    """The beam splits into parallel lines, each one cut on its own."""
    out = [quad(u, 470, 0, 20, slant, 0)]
    for line in range(4):
        x = 470
        while x < LAST:
            t = progress(x)
            w = rng.uniform(.5, 1.5) * (230 * (1 - t) ** 1.3 + 14)
            h = 4.2 - 1.4 * t
            mid = 2.1 + line * 5.27
            out.append(quad(x, min(LAST, x + w), mid - h / 2, mid + h / 2))
            x += w + rng.uniform(.3, 1.5) * (8 + 95 * t ** 1.5)
    return out


def pixels(rng, u, slant):
    """The beam crumbles into squares that scatter away from the letters."""
    size = 10
    out = [quad(u, 470, 0, 20, slant, 0)]
    for x in range(470, int(LAST) - size, size):
        t = progress(x)
        for row in (-1, 0, 1):  # row -1 is outside the beam
            chance = .32 * min(1, 3 * (t - .15)) * (1 - t) if row < 0 else 1.12 * (1 - t) ** 1.25
            if rng.random() < chance:
                out.append(quad(x, x + size, row * size, (row + 1) * size))
    return out


def glitch(kind, seed):
    stem, accent = WORD[5]['x0'], WORD[6]

    def beam(u, y, slant, color, opacity, flip):
        # Same seed for both: cyan and pink are two sides of one effect.
        d = ''
        for piece in kind(random.Random(seed), u, -slant if flip else slant):
            if flip:  # mirrored, so scattering always moves away from the letters
                piece = [(x + 20 * slant, 20 - v) for x, v in piece]
            x0, x1 = min(x for x, _ in piece), max(x for x, _ in piece)
            if flip and x0 < stem + 52 and x1 > stem - 14 and x1 - x0 < 120:
                continue  # no slivers around the descender of the p
            low = max(v for _, v in piece) - 20
            if not flip and low > 0 and x0 < accent['x1'] + 30 and x1 > accent['x0'] - 15:
                piece = [(x, v - low) for x, v in piece]  # keep clear of the accent
            d += 'M' + 'L'.join(f'{x:.1f} {y + v:.1f}' for x, v in piece) + 'Z'
        return f'<path d="{d}" fill="{color}" opacity="{opacity}"/>'

    clips.append(f'<clipPath id="stem"><path d="M0 380H{stem - 14:.1f}V640H0ZM{stem + 52:.1f} 380H2000V640H{stem + 52:.1f}Z"/></clipPath>')
    return (beam(300 + CUT, 120, -1.5, CYAN, .85, False)
            + '<g clip-path="url(#stem)">' + beam(340 + CUT, 396, 1.25, PINK, .75, True) + '</g>'
            + icon_e() + cut(WORD[1:], [(-50, 200, -7), (200, 262, 0), (262, 276, 12), (276, 600, 0)]))


SEEDS = {diagonal: 6, blocks: 1, scanlines: 1, pixels: 4}


# --- Entropy ------------------------------------------------------------------------
def entropy(rng, u, slant):
    """Order turning into disorder under one continuous law. The beam is three rows of
    light; along the word its pieces get shorter (beam, slices, pixels) and, once they are
    loose, diffuse away from the letters like a gas: smaller, sparser, further out."""
    solid, end, row_h = 430, END + 55, 20 / 3
    out, free = [quad(u, solid, 0, 20, slant, 0)], []
    for row in range(3):
        x = solid + rng.uniform(40, 130) + (90 if row == 1 else 0)  # no lone hole inside the beam
        out.append(quad(solid - 40, x, row * row_h, (row + 1) * row_h))
        while x < end:
            t = (x - solid) / (end - solid)
            whole = max(0, 1 - t / .45)      # 1 = beam, 0 = nothing but pixels
            loose = max(0, (t - .36) / .64)  # 0 = held in the beam, 1 = free
            x += rng.uniform(.4, 1.6) * (7 + 34 * t)
            size = row_h if not loose else rng.uniform(.8, 1.2) * (11 - 4 * loose)
            length = size + rng.uniform(.45, 1.55) * 135 * whole ** 1.4
            for _ in range(20):  # free squares keep apart, so they never clot
                y = row * row_h - min(2.1, abs(rng.gauss(0, 1))) * 50 * loose ** 1.2
                apart = 3 + 12 * loose
                if not loose or all(x > a + s + apart or a > x + size + apart or y > b + s + apart or b > y + size + apart
                                    for a, b, s in free):
                    break
                x += 2 * loose
            if loose:
                free.append((x, y, size))
            out.append(quad(x, x + length, y, y + size))
            x += length
    return out


SEED_G = 7


def option1g():
    return glitch(entropy, SEED_G)


W = 1760
H = W * 280 / 440
CX = (WORD[0]['x0'] + END) / 2
DESIGNS = [('option-1', option1), ('option-1b', option1b), ('option-1c', option1c), ('option-1d', option1d), ('option-1e', option1e), ('option-1f', option1f), ('option-1g', option1g), ('option-2', option2), ('option-3', option3), ('option-4', option4),
           *((f'glitch-{i}', lambda k=k: glitch(k, SEEDS[k])) for i, k in enumerate(SEEDS, 1))]


def write(name, draw):
    clips.clear()
    body = draw()
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{CX - W / 2:.1f} {280 - H / 2:.1f} {W} {H:.1f}" '
           f'width="1760" height="1120"><title>Entropía</title><defs>{"".join(clips)}</defs>'
           f'<rect x="{CX - W / 2:.1f}" y="{280 - H / 2:.1f}" width="{W}" height="{H:.1f}" fill="{BG}"/>{body}</svg>')
    with open(os.path.join(HERE, f'{name}.svg'), 'w') as out:
        out.write(svg)


if __name__ == '__main__':
    for n, f in DESIGNS:
        write(n, f)
