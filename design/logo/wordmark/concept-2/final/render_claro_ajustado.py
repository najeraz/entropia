# Light logo with a visible crystal fitted closely to the word.
# Args: -- <work dir> <out prefix> <percent> <samples> <text width> <text max height> <corner cut> <glass strength> <aspect>
import os, re, sys, zlib, struct, bpy, numpy as np
work, out, pct, samples, tw, th, cut, strength, aspect = sys.argv[sys.argv.index("--") + 1:][:9]
strength = float(strength)
path = r"C:\Workspace\entropia-logo-render\wordmark_concept2_A.py"
base = open(path, encoding="utf-8").read()
def run(name, params, glass_only=False):
    src = base
    common = {"RES_X, RES_Y": "4800, 3040", "RENDER_PERCENT": pct, "SAMPLES": samples,
              "TEXT_WIDTH": tw, "TEXT_MAX_HEIGHT": th, "CORNER_CUT": cut, "CRYSTAL_ASPECT": aspect}
    for k, v in {**common, **params}.items():
        src, n = re.subn(rf"^{k} = .*$", f"{k} = {v}", src, count=1, flags=re.M)
        assert n, k
    if glass_only:
        assert src.count("\n    build_text(rng)\n") == 1
        src = src.replace("\n    build_text(rng)\n", "\n")
    blend = os.path.join(work, os.path.basename(out) + name + ".blend")
    if not (os.environ.get("REUSE") and os.path.isfile(blend[:-6] + "_concepto2.png")):
      bpy.ops.wm.save_as_mainfile(filepath=blend)
      exec(compile(src, path, "exec"), {"__name__": "__main__", "__file__": path})
    im = bpy.data.images.load(blend[:-6] + "_concepto2.png")
    im.colorspace_settings.name = "Non-Color"
    w, h = im.size
    px = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(px)
    return np.clip(px.reshape(h, w, 4)[::-1, :, :3], 0, 1)
m = run("_letras", {"BACKGROUND_HEX": '"#000000"', "TEXT_INTERNAL_GLOW": "0.0"})
g = run("_vidrio", {"BACKGROUND_HEX": '"#FFFFFF"'}, glass_only=True)
glass = 1 - np.clip((1 - g) - 0.02, 0, 1) / 0.98 * strength   # lighter glass; background exactly white
step = lambda x, lo, hi: (lambda t: t * t * (3 - 2 * t))(np.clip((x - lo) / (hi - lo), 0, 1))
mx = m.max(2, keepdims=True); mn = m.min(2, keepdims=True)
cover = np.clip((mx - 0.10) / 0.90, 0, 1)
hue = m / np.maximum(mx, 1e-4)
sat = step(1 - mn / np.maximum(mx, 1e-4), 0.10, 0.28)
dark = np.array([11, 13, 17], np.float32) / 255
h, w = m.shape[:2]
# The end bevels show doubled letters: keep only glass there (crystal spans FRAME_FILL = 0.80 of the width)
L = float(aspect)
x = np.abs((np.arange(w) + 0.5) / w - 0.5) * L / 0.80
z = np.abs((np.arange(h) + 0.5) / h - 0.5) * L / 0.80 * h / w
inside = (x < L / 2 + 0.003)[None, :, None] & (z < 0.525)[:, None, None]
glass = np.where(inside, glass, 1.0)               # nothing outside the crystal
cover = cover * (x < L / 2 - float(cut) - 0.004)[None, :, None]
# stray refraction speck left of the "p"
cover[int(h * 0.635):int(h * 0.657), int(w * 0.604):int(w * 0.6092)] = 0
ink = dark * (1 - sat) + hue ** 2.2 * 0.92 * sat
ga = 1 - glass.min(2, keepdims=True)                # glass as a transparent layer over white
gc = np.where(ga > 1e-4, (glass - (1 - ga)) / np.maximum(ga, 1e-4), 0)
alpha = cover + ga * (1 - cover)
rgba = np.concatenate([np.where(alpha > 1e-4, (ink * cover + gc * ga * (1 - cover)) / np.maximum(alpha, 1e-4), 0), alpha], 2)
ch = lambda t, b: struct.pack(">I", len(b)) + t + b + struct.pack(">I", zlib.crc32(t + b))
def save(a, path):
    c = a.shape[2]
    d = (np.clip(a, 0, 1) * 65535 + 0.5).astype(">u2")
    raw = np.zeros((h, 1 + w * 2 * c), np.uint8); raw[:, 1:] = np.frombuffer(d.tobytes(), np.uint8).reshape(h, w * 2 * c)
    open(path, "wb").write(b"\x89PNG\r\n\x1a\n" + ch(b"IHDR", struct.pack(">IIBBBBB", w, h, 16, 2 if c == 3 else 6, 0, 0, 0))
        + ch(b"sRGB", b"\0") + ch(b"IDAT", zlib.compress(raw.tobytes(), 6)) + ch(b"IEND", b""))
    print("[Entropía] Guardado:", path, w, h)
save(glass * (1 - cover) + ink * cover, out + ".png")
save(rgba, out + "_transparente.png")
