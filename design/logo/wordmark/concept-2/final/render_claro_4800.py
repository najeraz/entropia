# Refraction-only pass (black world, white letters), then remap to the light theme.
import os, sys, zlib, struct, bpy, numpy as np
a = sys.argv[sys.argv.index("--") + 1:]
blend, pct, samples, out = a[0], a[1], a[2], a[3]
path = r"C:\Workspace\entropia-logo-render\wordmark_concept2_A.py"
src = open(path, encoding="utf-8").read()
for old, new in (("RES_X, RES_Y = 2400, 1520", "RES_X, RES_Y = 4800, 3040"),
                 ("RENDER_PERCENT = 100 ", "RENDER_PERCENT = %s " % pct),
                 ("SAMPLES = 512", "SAMPLES = %s" % samples),
                 ('BACKGROUND_HEX = "#0B0D11"', 'BACKGROUND_HEX = "#000000"'),
                 ("TEXT_INTERNAL_GLOW = 0.15", "TEXT_INTERNAL_GLOW = 0.0")):
    assert src.count(old) == 1, old
    src = src.replace(old, new)
bpy.ops.wm.save_as_mainfile(filepath=blend)
exec(compile(src, path, "exec"), {"__name__": "__main__", "__file__": path})

im = bpy.data.images.load(os.path.splitext(blend)[0] + "_concepto2.png")
im.colorspace_settings.name = "Non-Color"
w, h = im.size
px = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(px)
m = np.clip(px.reshape(h, w, 4)[::-1, :, :3], 0, 1)
step = lambda x, lo, hi: (lambda t: t * t * (3 - 2 * t))(np.clip((x - lo) / (hi - lo), 0, 1))
mx = m.max(2, keepdims=True); mn = m.min(2, keepdims=True)
cover = np.clip((mx - 0.10) / 0.90, 0, 1)          # drops the faint crystal residue
hue = m / np.maximum(mx, 1e-4)
sat = step(1 - mn / np.maximum(mx, 1e-4), 0.10, 0.28)
dark = np.array([11, 13, 17], np.float32) / 255
ink = dark * (1 - sat) + hue ** 2.2 * 0.92 * sat
rgb = (1 - cover) + ink * cover
def save(rgb, out):
    d = (np.clip(rgb, 0, 1) * 65535 + 0.5).astype(">u2")
    raw = np.zeros((h, 1 + w * 6), np.uint8); raw[:, 1:] = np.frombuffer(d.tobytes(), np.uint8).reshape(h, w * 6)
    ch = lambda t, b: struct.pack(">I", len(b)) + t + b + struct.pack(">I", zlib.crc32(t + b))
    open(out, "wb").write(b"\x89PNG\r\n\x1a\n" + ch(b"IHDR", struct.pack(">IIBBBBB", w, h, 16, 2, 0, 0, 0))
        + ch(b"sRGB", b"\0") + ch(b"IDAT", zlib.compress(raw.tobytes(), 6)) + ch(b"IEND", b""))
    print("[Entropía] Guardado:", out, w, h)

save(rgb, out + "_claro.png")
save(dark * (1 - cover) + hue * cover, out + "_oscuro_sin_cristal.png")
