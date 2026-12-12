# Transparent versions from the refraction-only pass. Args: -- <pass.png> <output prefix>
import sys, zlib, struct, bpy, numpy as np
src, out = sys.argv[sys.argv.index("--") + 1:][:2]
im = bpy.data.images.load(src); im.colorspace_settings.name = "Non-Color"
w, h = im.size
px = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(px)
m = np.clip(px.reshape(h, w, 4)[::-1, :, :3], 0, 1)
step = lambda x, lo, hi: (lambda t: t * t * (3 - 2 * t))(np.clip((x - lo) / (hi - lo), 0, 1))
mx = m.max(2, keepdims=True); mn = m.min(2, keepdims=True)
cover = np.clip((mx - 0.10) / 0.90, 0, 1)
hue = m / np.maximum(mx, 1e-4)
sat = step(1 - mn / np.maximum(mx, 1e-4), 0.10, 0.28)
dark = np.array([11, 13, 17], np.float32) / 255
ink = dark * (1 - sat) + hue ** 2.2 * 0.92 * sat
ch = lambda t, b: struct.pack(">I", len(b)) + t + b + struct.pack(">I", zlib.crc32(t + b))
def save(rgb, path):
    d = (np.clip(np.concatenate([np.where(cover > 0, rgb, 0), cover], 2), 0, 1) * 65535 + 0.5).astype(">u2")
    raw = np.zeros((h, 1 + w * 8), np.uint8); raw[:, 1:] = np.frombuffer(d.tobytes(), np.uint8).reshape(h, w * 8)
    open(path, "wb").write(b"\x89PNG\r\n\x1a\n" + ch(b"IHDR", struct.pack(">IIBBBBB", w, h, 16, 6, 0, 0, 0))
        + ch(b"sRGB", b"\0") + ch(b"IDAT", zlib.compress(raw.tobytes(), 6)) + ch(b"IEND", b""))
save(hue, out + "_oscuro_transparente.png")
save(ink, out + "_claro_transparente.png")
