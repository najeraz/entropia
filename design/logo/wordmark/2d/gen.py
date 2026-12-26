# Flat 2D "Entropía" wordmarks, built from the icon "E" (design/logo/icon/2d/icon.svg).
# Needs: pip install fonttools uharfbuzz. Usage: python3 gen.py  -> option-N.svg
import os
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


def option1b():
    """Option 1 with the exact icon E and the cyan and pink bars spread along the word."""
    n, t, r, o, p, i, a = WORD[1:]
    out = icon_e()
    # Cyan bars sit just above each letter's top edge, pink ones just below the baseline.
    # They start left of a stem, as on the E: centred over o or a they read as accents.
    for x0, x1, y in ((n['x0'] - 22, n['x0'] + 58, 188), (t['x0'] + 8, t['x0'] + 108, 135),
                      (r['x0'] - 30, r['x0'] + 38, 188), (p['x0'] - 48, p['x0'] + 62, 188)):
        out += bar(x0, x1, y, CYAN, True)
    for x0, x1 in ((n['x0'] + 66, t['x0'] + 34), (r['x0'] - 4, r['x0'] + 66),
                   (o['x0'] + 60, o['x0'] + 158), (i['x0'] - 12, a['x0'] + 22),
                   (a['x0'] + 72, a['x1'] + 18)):
        out += bar(x0, x1, 396, PINK, False)
    return out + cut(WORD[1:], [(-50, 200, -7), (200, 262, 0), (262, 276, 12), (276, 600, 0)])


W = 1760
H = W * 280 / 440
CX = (WORD[0]['x0'] + END) / 2
for n, f in (('1', option1), ('1b', option1b), ('2', option2), ('3', option3), ('4', option4)):
    clips.clear()
    body = f()
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{CX - W / 2:.1f} {280 - H / 2:.1f} {W} {H:.1f}" '
           f'width="1760" height="1120"><title>Entropía</title><defs>{"".join(clips)}</defs>'
           f'<rect x="{CX - W / 2:.1f}" y="{280 - H / 2:.1f}" width="{W}" height="{H:.1f}" fill="{BG}"/>{body}</svg>')
    open(os.path.join(HERE, f'option-{n}.svg'), 'w').write(svg)
