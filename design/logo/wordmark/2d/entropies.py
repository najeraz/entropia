"""Five kinds of entropy for the two lights of the flat wordmark -> entropia-N.svg

The E (with its two bars) and the white letters come from gen.py and never change. Each
kind only draws the light that follows the E, in local coordinates: x along the word,
v across the beam, v = 0 its outer edge, v = 20 the edge next to the letters, v < 0 away
from them. Pink is the same drawing mirrored, so both lights are one effect.
"""
import math
import random

from gen import CYAN, END, ICON_BANDS, PINK, WORD, clips, cut, icon_e, write

DX = 40            # pink starts this much further right than cyan
STEM = WORD[5]['x0']
START = 309        # right after the slanted cut that ends the bar of the E


def pts(points):
    return 'M' + 'L'.join(f'{x:.1f} {v:.1f}' for x, v in points) + 'Z'


def rect(x, v, w, h):
    return f'M{x:.1f} {v:.1f}h{w:.1f}v{h:.1f}h{-w:.1f}Z'


def smooth(points):
    """Closed smooth curve through the midpoints of a polygon."""
    mids = [((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) for a, b in zip(points, points[1:] + points[:1])]
    d = f'M{mids[-1][0]:.1f} {mids[-1][1]:.1f}'
    return d + ''.join(f'Q{p[0]:.1f} {p[1]:.1f} {m[0]:.1f} {m[1]:.1f}' for p, m in zip(points, mids)) + 'Z'


def wave(rng, n=5):
    """Smooth pseudo-random function of x with values in 0..1."""
    parts = [(rng.uniform(.6, 1), rng.uniform(.5, 1.6) * .035 * (1 + k * .55), rng.uniform(0, 6.28)) for k in range(n)]
    total = sum(a for a, _, _ in parts)
    return lambda x: .5 + .5 * sum(a * math.sin(f * x + p) for a, f, p in parts) / total * 1.7


def gradient(gid, x0, x1, stops):
    clips.append(f'<linearGradient id="{gid}" gradientUnits="userSpaceOnUse" x1="{x0}" y1="0" x2="{x1:.0f}" y2="0">'
                 + ''.join(f'<stop offset="{o}" stop-color="{c}" stop-opacity="{a}"/>' for o, c, a in stops)
                 + '</linearGradient>')


def thermal(color, lead, name):
    """Clausius: leaves the E white hot, then the heat escapes and the light goes cold."""
    hot, cold = ('#B9FBFF', '#1B5A78') if name == 'cy' else ('#FFC4F6', '#6A2C78')
    end, out = END + 50, ''
    xs = list(range(START, int(end) + 1, 6))
    for layer, (reach, alpha) in enumerate(((84, .2), (58, .38), (32, 1))):
        flicker = wave(random.Random(61 + layer), 3)
        gid = f'{name}{layer}'
        gradient(gid, START, end, ((0, hot, alpha), (.13, hot, alpha), (.36, color, alpha),
                                   (.68, cold, alpha), (1, cold, 0)))
        top = [(lead[0], 0)]
        for x in xs[1:]:
            t = (x - START) / (end - START)
            top.append((x, -reach * min(1, t * 1.9) ** 1.1 * (.5 + .5 * math.tanh(2.6 * (flicker(x) - .5)))))
        out += f'<path d="{pts(top + [(end, 20), (lead[1], 20)])}" fill="url(#{gid})"/>'
    return out


def information(color, lead, name):
    """Shannon: a clean signal that fills with noise until only static is left."""
    rng, solid, end = random.Random(3), 460, END + 55
    d, x = pts([(lead[0], 0), (solid, 0), (solid, 20), (lead[1], 20)]), solid
    while x < end:
        t = (x - solid) / (end - solid)
        width = 7 - 2 * t
        noise = max(-1.7, min(1.7, rng.gauss(0, 1)))
        height = max(4, 20 + noise * (30 if noise > 0 else 9) * t ** .7)
        lift = rng.uniform(0, 46) * max(0, t - .45) if rng.random() < .7 else 0  # static floats free
        d += rect(x, 20 - height - lift, width + (.4 if t < .05 else 0), height)
        if t > .4 and rng.random() < t * .55:  # and gets crowded with stray ticks
            d += rect(x, -rng.uniform(14, 34 + 34 * t), width, rng.uniform(4, 11))
        x += width + 5 * min(1, t * 3.2)
    return f'<path d="{d}" fill="{color}"/>'


def quantum(color, lead, name):
    """Von Neumann: one light becomes several ghosts of itself, drifting out of phase."""
    end, out = END + 70, ''
    xs = list(range(START, int(end) + 1, 8))
    gradient(name + 'q', START, end, ((0, color, 1), (.86, color, 1), (1, color, 0)))
    for k in range(4):
        up, down = [], []
        for x in xs:
            t = max(0, (x - 440) / (end - 440))
            v = -(34 * t ** 1.1) * (1 - math.cos((x - 440) * (.011 + .0045 * k) + k * .55 * t)) * (.75 + .16 * k)
            up.append((x, v))
            down.append((x, v + 20 - 7 * t))
        up[0], down[0] = (lead[0], 0), (lead[1], 20)
        out += f'<path d="{pts(up + down[::-1])}" fill="url(#{name}q)" opacity="{(.72, .56, .44, .36)[k]}"/>'
    return out


HOLE = (END + 94, 268, 44)


def black_hole(color, lead, name):
    """Bekenstein-Hawking: the light is stretched into threads and falls over a horizon."""
    rng, (hx, hy, hr) = random.Random(5), HOLE
    offset = 0 if name == 'cy' else DX
    cx, cv = hx - offset, hy - 120 if name == 'cy' else 416 - hy  # the hole in local coordinates
    out = ''
    for k in range(4):
        v0, line = k * 5 + 2.5, []
        for x in range(START, int(cx), 8):
            t = max(0, (x - 480) / (cx - 480))
            ease = t * t * (3 - 2 * t)
            line.append((x, v0 - (3 - k) * 6 * ease, 2.52 - .8 * ease))
        r0 = cv - (v0 - (3 - k) * 6)
        for i in range(61):
            q = i / 60
            r = hr + 4 + (r0 - hr - 4) * (1 - q ** 1.8)
            a = -math.pi / 2 + math.radians(92 + 4 * (3 - k)) * q
            line.append((cx + r * math.cos(a) * .92, cv + r * math.sin(a), 1.72 - .4 * q))
        up, down = [], []
        for i, (x, v, h) in enumerate(line):  # constant width measured across the thread
            (xa, va, _), (xb, vb, _) = line[max(0, i - 1)], line[min(len(line) - 1, i + 1)]
            n = math.hypot(xb - xa, vb - va)
            nx, nv = (vb - va) / n * h, (xb - xa) / n * h
            up.append((x + nx, v - nv))
            down.append((x - nx, v + nv))
        shift = (lead[0] - lead[1]) / 20
        up[0] = (lead[0] - shift * (k * 5), k * 5)
        down[0] = (lead[0] - shift * (k * 5 + 5), k * 5 + 5)
        out += pts(up + down[::-1])
    for _ in range(11):  # sparks on the rim
        a, r = rng.uniform(-math.pi * .8, -.25), hr + rng.uniform(12, 50)
        s = rng.uniform(3, 6)
        out += rect(cx + r * math.cos(a), cv + r * math.sin(a), s, s)
    return f'<path d="{out}" fill="{color}"/>'


def crystal(color, lead, name):
    """A crystal melting: a strict lattice softens, runs together and falls away in drops."""
    rng, cell, x0, end = random.Random(4), 10, 346, END + 40
    d = pts([(lead[0], 0), (x0 - 2, 0), (x0 - 2, 20), (lead[1], 20)])
    pool0, pool1 = 800, 1330  # where the lattice has become one liquid
    x = x0
    while x < pool0 + 20:
        soft = max(0, min(1, (x - 520) / (pool0 - 520)))
        for row in range(2):
            cx, cv, r = x + 4, row * 10 + 5, 3.7 + 2.2 * soft
            ring = []
            for i in range(12):
                a = math.pi / 6 * i + math.pi / 12
                px, py = math.cos(a), math.sin(a)
                sq = 1 / max(abs(px), abs(py))
                k = r * (sq * (1 - soft) + 1.04 * soft)
                ring.append((cx + k * px + rng.gauss(0, .8) * soft, cv + k * py - soft * 1.5 * (1 - row)))
            d += smooth(ring) if soft else rect(cx - r, cv - r, 2 * r, 2 * r)
        x += cell
    drips, x = [], pool0 + 45
    while x < pool1 - 45:
        t = (x - pool0) / (pool1 - pool0)
        drips.append((x, rng.uniform(.35, 1) * (24 + 62 * t * (1.35 - t)), rng.uniform(9, 14)))
        x += rng.uniform(34, 70)
    edge = wave(random.Random(9), 3)
    top = [(pool0, 6)]
    for x in range(pool0 + 4, pool1, 4):
        rise = sum(h * math.exp(-((x - c) / w) ** 4) + h * .18 * math.exp(-((x - c) / (w * 2.4)) ** 2) for c, h, w in drips)
        top.append((x, -rise - 4 * edge(x)))
    top += [(pool1 + 8, 6), (pool1 + 10, 13), (pool1 + 2, 20)]
    d += smooth(top + [(pool0 + 8, 20), (pool0, 14)])

    def drop(cx, cv, r, tall=1.0):
        return smooth([(cx + 1.08 * r * math.cos(math.pi / 5 * i), cv + 1.08 * tall * r * math.sin(math.pi / 5 * i)) for i in range(10)])

    for c, h, w in drips:
        if rng.random() < .6:
            r = rng.uniform(4, 7)
            d += drop(c + rng.uniform(-3, 3), -h - rng.uniform(16, 26), r, 1.25)
    x = pool1 + 36
    while x < end:
        r = rng.uniform(4.5, 11)
        d += drop(x, 20 - r - rng.uniform(0, 34) * (rng.random() < .6), r, rng.uniform(.85, 1.2))
        x += rng.uniform(18, 34)
    return f'<path d="{d}" fill="{color}"/>'


def design(kind):
    # The thermal light glows on its own, so it is not dimmed like the flat bars.
    a, b = (1, .95) if kind is thermal else (.85, .75)

    def draw():
        clips.append(f'<clipPath id="stem"><path d="M0 380H{STEM - 14:.1f}V700H0ZM{STEM + 52:.1f} 380H2000V700H{STEM + 52:.1f}Z"/></clipPath>')
        cyan = kind(CYAN, (START, START - 30), 'cy')
        pink = kind(PINK, (START + 25, START), 'pk')
        extra = ''
        if kind is black_hole:
            hx, hy, hr = HOLE
            arc = f'M{hx - hr} {hy}A{hr} {hr} 0 0 {{}} {hx + hr} {hy}'
            extra = (f'<circle cx="{hx}" cy="{hy}" r="{hr}" fill="#000"/>'
                     f'<path d="{arc.format(1)}" fill="none" stroke="{CYAN}" stroke-width="3.5"/>'
                     f'<path d="{arc.format(0)}" fill="none" stroke="{PINK}" stroke-width="3.5"/>')
        return (f'<g opacity="{a}" transform="translate(0 120)">{cyan}</g>'
                f'<g clip-path="url(#stem)"><g opacity="{b}" transform="translate({DX} 416) scale(1 -1)">{pink}</g></g>'
                if kind is not black_hole else
                f'<g opacity="{a}" transform="translate(0 120)">{cyan}</g>'
                f'<g opacity="{b}" transform="translate({DX} 416) scale(1 -1)">{pink}</g>'
                ) + extra + icon_e() + cut(WORD[1:], [(-50, 200, -7), (200, 262, 0), (262, 276, 12), (276, 600, 0)])
    return draw


KINDS = [thermal, information, quantum, black_hole, crystal]

if __name__ == '__main__':
    for n, kind in enumerate(KINDS, 1):
        write(f'entropia-{n}', design(kind))
