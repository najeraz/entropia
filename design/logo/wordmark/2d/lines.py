"""The entropies held inside one line -> linea-N.svg

Same rules as entropies.py, but the light never leaves the strip set by the bars of the E:
v stays within 0..20 from start to end, and only what happens inside the strip changes.
"""
import math
import random

from entropies import DX, START, STEM, gradient, pts, rect, smooth, wave
from gen import CYAN, END, ICON_BANDS, PINK, WORD, clips, cut, icon_e, write

STOP = END + 24


def lead_in(lead, x):
    return pts([(lead[0], 0), (x, 0), (x, 20), (lead[1], 20)])


def particles(color, lead, name):
    """Boltzmann: the strip breaks into slices, then squares, further and further apart."""
    rng, solid = random.Random(11), 470
    d = lead_in(lead, solid)
    for row in range(2):
        x = solid
        first = solid + (30 if row else 85)
        d += rect(solid - 1, row * 10, first - solid + 1, 10)
        x = first
        while x < STOP:
            t = (x - solid) / (STOP - solid)
            x += rng.uniform(.6, 1.4) * (6 + 34 * t ** 1.2)
            size = 10 - 2.5 * t
            length = size + rng.uniform(.5, 1.5) * 105 * max(0, 1 - t / .42) ** 1.4
            v = row * 10 + (rng.uniform(0, 20 - size) - row * 10) * min(1, max(0, t - .4) * 2.5)
            if x + size < STOP:
                d += rect(x, v, length, size)
            x += length
    return f'<path d="{d}" fill="{color}"/>'


def thermal(color, lead, name):
    """Clausius: white hot at the E; colder and colder layers churn their way in."""
    hot, cool, cold = ('#B9FBFF', '#1C7186', '#113544') if name == 'cy' else ('#FFC4F6', '#7C3A84', '#3C1D45')
    out = f'<path d="{lead_in(lead, STOP)}" fill="{hot}"/>'
    for tint, seed, t0, t1 in ((color, 5, .04, .42), (cool, 14, .3, .78), (cold, 23, .58, 1.02)):
        crest = wave(random.Random(seed), 2)
        edge = []
        for x in range(START, int(STOP) + 1, 5):
            t = ((x - START) / (STOP - START) - t0) / (t1 - t0)
            swing = 26 * (crest(x) - .5) * max(0, 1 - abs(2 * t - 1) ** 2) if 0 < t < 1 else 0
            edge.append((x, max(0, min(20, 20 * t + swing))))
        out += f'<path d="{pts([(START, 0)] + edge + [(STOP, edge[-1][1]), (STOP, 0)])}" fill="{tint}"/>'
    return out


def information(color, lead, name):
    """Shannon: a solid signal turns into a code that gets harder and harder to read."""
    rng, solid = random.Random(17), 450
    d, x = lead_in(lead, solid), solid
    while x < STOP - 6:
        t = (x - solid) / (STOP - solid)
        spread = min(1, .25 + 1.3 * t)
        gap = (3.5 + 10 * t) * rng.uniform(1 - .7 * spread, 1 + 1.1 * spread)
        width = (26 * (1 - t) ** 1.6 + 7) * rng.uniform(1 - .65 * spread, 1 + .9 * spread)
        x += max(3.5, gap)
        width = min(max(4, width), STOP - x)
        if width >= 4:
            d += rect(x, 0, width, 20)
        x += width
    return f'<path d="{d}" fill="{color}"/>'


def quantum(color, lead, name):
    """Von Neumann: one light is really three strands, which drift out of phase and cross."""
    out, split = '', 470
    gradient(name + 'q', START, STOP, ((0, color, 1), (.2, color, 1), (.4, color, .78), (1, color, .78)))
    out += f'<path d="{lead_in(lead, split)}" fill="{color}"/>'
    for k in range(3):
        up, down = [], []
        for x in range(split - 1, int(STOP) + 1, 5):
            t = (x - split) / (STOP - split)
            half = 3.34 - .5 * min(1, max(0, t) * 3)
            grow = min(1, max(0, t) * 5)
            phase = math.pi * (1 - k / 2) + (x - split) * (.0225 - .0022 * k) * grow
            v = 10 - (10 - half) * math.cos(phase)
            up.append((x, v - half))
            down.append((x, v + half))
        out += f'<path d="{pts(up + down[::-1])}" fill="url(#{name}q)"/>'
    return out


def crystal(color, lead, name):
    """A crystal melting: a strict lattice softens, loses its places and ends up as drops."""
    rng, x0 = random.Random(6), 372
    d, x = lead_in(lead, x0 - 3), x0

    def cell(cx, cv, r, soft, wobble, wide=1.0):
        ring = []
        for i in range(12):
            a = math.pi / 6 * i + math.pi / 12
            sq = 1 / max(abs(math.cos(a)), abs(math.sin(a)))
            k = r * (sq * (1 - soft) + 1.04 * soft) * (1 + rng.uniform(-wobble, wobble))
            ring.append((cx + wide * k * math.cos(a), cv + k * math.sin(a)))
        return smooth(ring)

    while x < 900:
        t = max(0, (x - 560) / 340)
        for row in range(2):
            r = 4 + .5 * t
            cx, cv = x + 4 + rng.gauss(0, 1.6) * t, 4 + 12 * row + rng.uniform(0, 2.4) * t * (1 - 2 * row)
            d += rect(x, 12 * row, 8, 8) if not t else cell(cx, cv, r, min(1, t * 1.2), .13 * t)
        x += 12 + 2 * t
    x = 912
    while x < STOP - 8:
        t = (x - 900) / (STOP - 900)
        r = rng.choice((9.3, 7.5, 5.5, 4)) * rng.uniform(.92, 1.03)
        wide = rng.uniform(1, 1.9 - .9 * t)
        if x + 2 * r * wide > STOP:
            break
        d += cell(x + r * wide, rng.uniform(r + .2, 19.8 - r), r, 1, .06, wide)
        x += 2 * r * wide + rng.uniform(.5, 1.5) * (3 + 26 * t)
    return f'<path d="{d}" fill="{color}"/>'


def design(kind):
    # The thermal strip has its own brightness, so it is not dimmed like the flat bars.
    a, b = (1, .95) if kind is thermal else (.85, .75)

    def draw():
        clips.append(f'<clipPath id="stem"><path d="M0 380H{STEM - 14:.1f}V700H0ZM{STEM + 52:.1f} 380H2000V700H{STEM + 52:.1f}Z"/></clipPath>'
                     '<clipPath id="strip"><rect x="0" y="0" width="2000" height="20"/></clipPath>')
        cyan = kind(CYAN, (START, START - 30), 'cy')
        pink = kind(PINK, (START + 25, START), 'pk')
        return (f'<g opacity="{a}" transform="translate(0 120)"><g clip-path="url(#strip)">{cyan}</g></g>'
                f'<g clip-path="url(#stem)"><g opacity="{b}" transform="translate({DX} 416) scale(1 -1)">'
                f'<g clip-path="url(#strip)">{pink}</g></g></g>'
                + icon_e() + cut(WORD[1:], [(-50, 200, -7), (200, 262, 0), (262, 276, 12), (276, 600, 0)]))
    return draw


KINDS = [particles, thermal, information, quantum, crystal]

if __name__ == '__main__':
    for n, kind in enumerate(KINDS, 1):
        write(f'linea-{n}', design(kind))
