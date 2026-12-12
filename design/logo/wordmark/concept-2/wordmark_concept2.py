# -*- coding: utf-8 -*-
"""
Entropía · Wordmark, concept 2
Concept 1's crystal made almost invisible: only the refraction in «Entropía» shows.
Variants (change these parameters):
  1 almost invisible: this file's defaults
  2 invisible:        TEXT_INTERNAL_GLOW = 0.0
  3 just an edge:     RIM_LIGHT_POWER = 4.0, GLASS_SPECULAR = 0.2
With color (cyan/pink without white edges): DISPERSION = True and
  A: DISPERSION_SPREAD = 0.12
  B: DISPERSION_SPREAD = 0.08, RIM_LIGHT_POWER = 3.0
  C: DISPERSION_SPREAD = 0.12, RIM_LIGHT_POWER = 6.0
Blender 4.x · Cycles

HOW TO RUN IT
1. Install the Space Grotesk SemiBold font (fonts.google.com/specimen/Space+Grotesk;
   in the zip it is static/SpaceGrotesk-SemiBold.ttf). Right-click > Install,
   or copy the .ttf next to this .py, or put its path in FONT_PATH.
2. Open Blender, create a new file and save it (File > Save As...) in the
   folder where you want the PNG. If you don't save it, the script saves it in
   your user folder as entropia_logo.blend.
3. Scripting tab > Open > pick this file > ▶ (Run Script) button.
4. Blender freezes while rendering (this is normal). When done, the PNG is next
   to the .blend. Open Window > Toggle System Console to see progress and warnings.
   For a quick test set RENDER_PERCENT = 25 and SAMPLES = 64.

WARNING: the script deletes every object in the current scene.
"""

import math
import os
import random

import bpy
import bmesh
from mathutils import Vector

# =============================================================================
# ADJUSTABLE PARAMETERS
# =============================================================================

# --- Crystal: shape and proportion ----------------------------------------
CRYSTAL_HEIGHT = 1.0        # height of the silhouette seen from the front (Blender units)
CRYSTAL_ASPECT = 3.5        # silhouette length / height (3.5 : 1)
CORNER_CUT = 0.26           # size of the 45° cut at each corner, as a fraction of the height

# --- Crystal: facets --------------------------------------------------------
# Total facets = STRIPS * SEGMENTS_PER_STRIP + 2 * STRIPS (ends) + 2 (caps)
# With 16 and 8: 128 + 32 + 2 = 162 facets.
STRIPS = 16                 # strips along the axis (around the column)
SEGMENTS_PER_STRIP = 8      # segments each strip is cut into
STRIP_ANGLE_JITTER = 0.18   # irregularity of strip widths (0 = all equal)
SEGMENT_JITTER = 0.30       # irregularity of segment lengths (0 = equal)
CUT_TILT = 0.35             # cut tilt (0 = straight cuts)
FACET_BULGE = 0.030         # how much each segment "breaks" so each facet
                            # has its own angle (as a fraction of the radius)
EDGE_BEVEL = 0.003          # edge bevel so edges catch light (0 = no bevel)
RANDOM_SEED = 7             # changes the irregular cut layout

# --- Glass -----------------------------------------------------------------
GLASS_SPECULAR = 0.0         # surface reflection (0 = none: glass invisible except for refraction)
GLASS_IOR = 1.55            # index of refraction
GLASS_ROUGHNESS = 0.005     # roughness (near 0 = polished glass)
GLASS_TINT = (0.96, 0.99, 1.0)  # very slight glass tint (1,1,1 = colorless)
DISPERSION = False           # color dispersion (turquoise/violet) at the edges
DISPERSION_NORMALIZE = True # averages the 3 glasses (avoids white edges)
DISPERSION_SPREAD = 0.035   # IOR spread between colors (more = more rainbow)

# --- Word --------------------------------------------------------------------
TEXT = "Entropía"
FONT_PATH = ""              # path to SpaceGrotesk-SemiBold.ttf; empty = find it automatically
TEXT_WIDTH = 0.74           # text width as a fraction of the crystal length
TEXT_MAX_HEIGHT = 0.62      # maximum text height (fraction of the crystal height)
TEXT_DEPTH = 0.02           # letter thickness (extrusion)
TEXT_COLOR = (0.82, 0.92, 1.0)  # cool white
TEXT_EMISSION = 1.5         # text emission strength
TEXT_FRONT_ONLY = 0.0       # 0.9-0.99: hides the letter as seen through the edges (almost invisible crystal)
TEXT_INTERNAL_GLOW = 0.15   # how much the text lights the crystal interior through internal
                            # reflections (1 = physical, milkier; 0 = darker glass)

# --- Scene and lights ------------------------------------------------------
BACKGROUND_HEX = "#0B0D11"  # background
ENV_REFLECTION = 0.0        # extra environment brightness seen by the glass (not visible as background);
                            # raising it (0.005-0.02) lightens the crystal and makes it milky
KEY_LIGHT_POWER = 0.0      # soft key light from above (W)
KEY_LIGHT_SIZE = 5.0        # key light size (bigger = softer)
RIM_LIGHT_POWER = 0.0      # each of the rim lights (W)
RIM_LIGHT_SIZE = 1.2        # rim light size
RIM_LIGHT_COLOR = (0.85, 0.95, 1.0)

# --- Camera --------------------------------------------------------------
CAMERA_ORTHO = True         # True = orthographic; False = perspective with a long focal length
CAMERA_FOCAL_MM = 200.0     # focal length if CAMERA_ORTHO = False
FRAME_FILL = 0.80           # fraction of the frame width the crystal fills

# --- Render --------------------------------------------------------------
RES_X, RES_Y = 2400, 1520
RENDER_PERCENT = 100        # 25 = quick preview
SAMPLES = 512
USE_GPU = True              # try to use the GPU (OptiX/CUDA/HIP/oneAPI/Metal)
RENDER_AT_END = True        # False = only build the scene, no render
OUTPUT_SUFFIX = "_concept2.png"

# =============================================================================
# END OF PARAMETERS
# =============================================================================

TOTAL_LENGTH = CRYSTAL_HEIGHT * CRYSTAL_ASPECT
RADIUS = CRYSTAL_HEIGHT / 2.0
CUT = CORNER_CUT * CRYSTAL_HEIGHT


def log(msg):
    print("[Entropía] " + msg)


def hex_to_linear(hex_str):
    h = hex_str.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255.0
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return tuple(out)


# -----------------------------------------------------------------------------
# Cleanup
# -----------------------------------------------------------------------------
def clear_scene():
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.curves, bpy.data.lights,
                 bpy.data.cameras, bpy.data.materials):
        for block in list(coll):
            if block.users == 0:
                coll.remove(block)


# -----------------------------------------------------------------------------
# Crystal
# -----------------------------------------------------------------------------
def strip_angles(rng):
    """Edge angles around the X axis. Fixed edges at the top and bottom so the
    silhouette is exactly CRYSTAL_HEIGHT tall."""
    step = 2.0 * math.pi / STRIPS
    angles = []
    for j in range(STRIPS):
        a = math.pi / 2.0 + j * step
        fixed = (j == 0) or (STRIPS % 2 == 0 and j == STRIPS // 2)
        if not fixed:
            a += rng.uniform(-1, 1) * STRIP_ANGLE_JITTER * step * 0.5
        angles.append(a)
    return angles


def build_crystal(rng):
    angles = strip_angles(rng)
    body_start = -TOTAL_LENGTH / 2.0 + CUT
    body_end = TOTAL_LENGTH / 2.0 - CUT
    body_len = body_end - body_start

    # Inner cuts with irregular spacing
    k = SEGMENTS_PER_STRIP
    weights = [1.0 + rng.uniform(-1, 1) * SEGMENT_JITTER for _ in range(k)]
    total = sum(weights)
    ring_x = [body_start]
    acc = 0.0
    for w in weights:
        acc += w
        ring_x.append(body_start + body_len * acc / total)
    ring_x[-1] = body_end
    seg = body_len / k

    # Each ring has its own radius "break" so consecutive facets in a strip
    # aren't coplanar.
    ring_bulge = [rng.uniform(-1, 1) * FACET_BULGE for _ in ring_x]

    bm = bmesh.new()
    grid = []
    for i, x0 in enumerate(ring_x):
        row = []
        edge_ring = i in (0, len(ring_x) - 1)
        for j, a in enumerate(angles):
            # Tilted cut: each edge shifts the cut slightly in X
            dx = 0.0 if edge_ring else rng.uniform(-1, 1) * CUT_TILT * seg * 0.5
            r = RADIUS * (1.0 + (0.0 if edge_ring else ring_bulge[i])
                          + rng.uniform(-0.3, 0.3) * FACET_BULGE)
            row.append(bm.verts.new((x0 + dx, r * math.cos(a), r * math.sin(a))))
        grid.append(row)

    # Ends: tip ring (smaller radius, 45° cut) rotated by half a facet
    tip_r = RADIUS - CUT
    tips = []
    for side, xt in ((0, -TOTAL_LENGTH / 2.0), (1, TOTAL_LENGTH / 2.0)):
        row = []
        for j, a in enumerate(angles):
            row.append(bm.verts.new((xt, tip_r * math.cos(a), tip_r * math.sin(a))))
        tips.append(row)

    n = STRIPS
    faces = 0
    for i in range(len(grid) - 1):
        for j in range(n):
            j2 = (j + 1) % n
            bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][j2], grid[i][j2]))
            faces += 1
    # End facets
    for j in range(n):
        j2 = (j + 1) % n
        bm.faces.new((tips[0][j], grid[0][j], grid[0][j2], tips[0][j2]))
        bm.faces.new((grid[-1][j], tips[1][j], tips[1][j2], grid[-1][j2]))
        faces += 2
    # Caps
    bm.faces.new(list(reversed(tips[0])))
    bm.faces.new(tips[1])
    faces += 2

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("Crystal")
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = False

    ob = bpy.data.objects.new("Crystal", mesh)
    bpy.context.collection.objects.link(ob)
    if EDGE_BEVEL > 0:
        bev = ob.modifiers.new("Bevel", "BEVEL")
        bev.width = EDGE_BEVEL
        bev.segments = 1
        bev.limit_method = "ANGLE"
        bev.angle_limit = math.radians(2.0)
    log("Crystal: %d facets (%d strips x %d segments + ends)"
        % (faces, STRIPS, SEGMENTS_PER_STRIP))
    return ob


def glass_material():
    mat = bpy.data.materials.new("Glass")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (600, 0)

    def principled(color, ior, x, y):
        p = nt.nodes.new("ShaderNodeBsdfPrincipled")
        p.location = (x, y)
        p.inputs["Base Color"].default_value = (*color, 1.0)
        p.inputs["Transmission Weight"].default_value = 1.0
        p.inputs["IOR"].default_value = ior
        p.inputs["Roughness"].default_value = GLASS_ROUGHNESS
        if "Specular IOR Level" in p.inputs:
            p.inputs["Specular IOR Level"].default_value = GLASS_SPECULAR
        # The reflection is tinted like the transmission so that, when the
        # three colors add up, the total reflection stays white.
        if "Specular Tint" in p.inputs:
            p.inputs["Specular Tint"].default_value = (*color, 1.0)
        return p

    native = None
    probe = nt.nodes.new("ShaderNodeBsdfPrincipled")
    native = "Dispersion" in probe.inputs
    nt.nodes.remove(probe)

    if not DISPERSION:
        p = principled(GLASS_TINT, GLASS_IOR, 300, 0)
        nt.links.new(p.outputs[0], out.inputs["Surface"])
    elif native:
        # Blender with native dispersion in Principled BSDF
        p = principled(GLASS_TINT, GLASS_IOR, 300, 0)
        p.inputs["Dispersion"].default_value = DISPERSION_SPREAD * 1.5
        nt.links.new(p.outputs[0], out.inputs["Surface"])
        log("Dispersion: native (Principled BSDF)")
    else:
        # Blender 4.x without native dispersion: three glasses with different IORs,
        # turquoise (low IOR), soft amber (middle) and violet (high IOR).
        # The three colors add up to white, so they only split at the edges.
        t = GLASS_TINT
        lobes = [
            ((0.02, 0.56, 0.52), GLASS_IOR - DISPERSION_SPREAD),   # turquoise
            ((0.46, 0.40, 0.03), GLASS_IOR),                       # center
            ((0.52, 0.04, 0.45), GLASS_IOR + DISPERSION_SPREAD),   # violet
        ]
        nodes = []
        k = 3.0 if DISPERSION_NORMALIZE else 1.0
        for idx, (c, ior) in enumerate(lobes):
            col = tuple(c[i] * t[i] * k for i in range(3))
            nodes.append(principled(col, ior, -200, 300 - idx * 450))
        if DISPERSION_NORMALIZE:
            # Average (not sum) of the three glasses: total internal reflection
            # isn't tripled, so the edges don't turn white.
            m1 = nt.nodes.new("ShaderNodeMixShader")
            m1.inputs["Fac"].default_value = 0.5
            nt.links.new(nodes[0].outputs[0], m1.inputs[1])
            nt.links.new(nodes[2].outputs[0], m1.inputs[2])
            m2 = nt.nodes.new("ShaderNodeMixShader")
            m2.inputs["Fac"].default_value = 1.0 / 3.0
            nt.links.new(m1.outputs[0], m2.inputs[1])
            nt.links.new(nodes[1].outputs[0], m2.inputs[2])
            nt.links.new(m2.outputs[0], out.inputs["Surface"])
            log("Dispersion: simulated with 3 averaged glasses")
            return mat
        add1 = nt.nodes.new("ShaderNodeAddShader")
        add1.location = (150, 150)
        add2 = nt.nodes.new("ShaderNodeAddShader")
        add2.location = (350, 0)
        nt.links.new(nodes[0].outputs[0], add1.inputs[0])
        nt.links.new(nodes[1].outputs[0], add1.inputs[1])
        nt.links.new(add1.outputs[0], add2.inputs[0])
        nt.links.new(nodes[2].outputs[0], add2.inputs[1])
        nt.links.new(add2.outputs[0], out.inputs["Surface"])
        log("Dispersion: simulated with 3 glasses (Blender without native dispersion)")
    return mat


# -----------------------------------------------------------------------------
# Text
# -----------------------------------------------------------------------------
FONT_FILES = ["SpaceGrotesk-SemiBold.ttf", "SpaceGrotesk-SemiBold.otf",
              "Space Grotesk SemiBold.ttf"]
FALLBACK_FONTS = [
    # Common geometric / clean sans-serifs on Windows, macOS and Linux
    "C:/Windows/Fonts/GOTHICB.TTF",          # Century Gothic Bold
    "C:/Windows/Fonts/GOTHIC.TTF",           # Century Gothic
    "C:/Windows/Fonts/seguisb.ttf",          # Segoe UI Semibold
    "C:/Windows/Fonts/bahnschrift.ttf",      # Bahnschrift
    "/System/Library/Fonts/Avenir Next.ttc",
    "/Library/Fonts/Futura.ttc",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
]


def find_font():
    if FONT_PATH and os.path.isfile(FONT_PATH):
        return FONT_PATH, True
    dirs = []
    try:
        dirs.append(os.path.dirname(os.path.abspath(__file__)))
    except NameError:
        pass
    for t in bpy.data.texts:
        if t.filepath:
            dirs.append(os.path.dirname(bpy.path.abspath(t.filepath)))
    if bpy.data.filepath:
        dirs.append(os.path.dirname(bpy.data.filepath))
    windir = os.environ.get("WINDIR", "C:/Windows")
    dirs.append(os.path.join(windir, "Fonts"))
    local = os.environ.get("LOCALAPPDATA")
    if local:
        dirs.append(os.path.join(local, "Microsoft", "Windows", "Fonts"))
    home = os.path.expanduser("~")
    dirs += [os.path.join(home, "Library", "Fonts"), "/Library/Fonts",
             os.path.join(home, ".fonts"), os.path.join(home, ".local", "share", "fonts"),
             "/usr/share/fonts/truetype", "/usr/local/share/fonts"]
    for d in dirs:
        for name in FONT_FILES:
            p = os.path.join(d, name)
            if os.path.isfile(p):
                return p, True
    for p in FALLBACK_FONTS:
        if os.path.isfile(p):
            return p, False
    return None, False


def build_text(rng):
    path, is_space = find_font()
    curve = bpy.data.curves.new("Word", "FONT")
    curve.body = TEXT
    if path:
        curve.font = bpy.data.fonts.load(path, check_existing=True)
    if is_space:
        log("Font: " + path)
    else:
        log("WARNING: Space Grotesk SemiBold not found. Using: " + (path or "Blender's font"))
        log("  Download it from fonts.google.com/specimen/Space+Grotesk and put")
        log("  static/SpaceGrotesk-SemiBold.ttf next to this .py, install it")
        log("  on Windows, or write its path in FONT_PATH.")
    curve.align_x = "CENTER"
    curve.align_y = "CENTER"
    curve.extrude = TEXT_DEPTH / 2.0
    curve.resolution_u = 6

    tmp = bpy.data.objects.new("WordCurve", curve)
    bpy.context.collection.objects.link(tmp)
    deps = bpy.context.evaluated_depsgraph_get()
    mesh = bpy.data.meshes.new_from_object(tmp.evaluated_get(deps))
    bpy.data.objects.remove(tmp, do_unlink=True)
    bpy.data.curves.remove(curve)

    # Scale and center using the word's real bounding box (accent included)
    xs = [v.co.x for v in mesh.vertices]
    ys = [v.co.y for v in mesh.vertices]
    w, h = max(xs) - min(xs), max(ys) - min(ys)
    cx, cy = (max(xs) + min(xs)) / 2, (max(ys) + min(ys)) / 2
    s = TEXT_WIDTH * TOTAL_LENGTH / w
    if h * s > TEXT_MAX_HEIGHT * CRYSTAL_HEIGHT:
        s = TEXT_MAX_HEIGHT * CRYSTAL_HEIGHT / h
        log("Text limited by TEXT_MAX_HEIGHT")
    for v in mesh.vertices:
        # Text plane: XY -> XZ, facing the camera (-Y)
        x, y, z = (v.co.x - cx) * s, (v.co.y - cy) * s, v.co.z
        v.co = Vector((x, -z, y))
    mesh.update()

    ob = bpy.data.objects.new("Word", mesh)
    bpy.context.collection.objects.link(ob)

    mat = bpy.data.materials.new("Emission")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*TEXT_COLOR, 1.0)
    # Strength: full for rays that were only refracted (what the eye reads),
    # reduced for rays that bounced inside the crystal, and zero from behind.
    lp = nt.nodes.new("ShaderNodeLightPath")
    lp.location = (-800, 0)
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    geo.location = (-800, -300)
    # non-refraction bounces = total depth - transmission depth
    reflections = nt.nodes.new("ShaderNodeMath")
    reflections.operation = "SUBTRACT"
    reflections.location = (-650, 100)
    nt.links.new(lp.outputs["Ray Depth"], reflections.inputs[0])
    nt.links.new(lp.outputs["Transmission Depth"], reflections.inputs[1])
    bounced = nt.nodes.new("ShaderNodeMath")
    bounced.operation = "GREATER_THAN"
    bounced.inputs[1].default_value = 0.5
    bounced.location = (-500, 0)
    nt.links.new(reflections.outputs[0], bounced.inputs[0])
    level = nt.nodes.new("ShaderNodeMapRange")
    level.location = (-400, 0)
    level.inputs["To Min"].default_value = TEXT_EMISSION
    level.inputs["To Max"].default_value = TEXT_EMISSION * TEXT_INTERNAL_GLOW
    nt.links.new(bounced.outputs[0], level.inputs["Value"])
    front = nt.nodes.new("ShaderNodeMath")
    front.operation = "SUBTRACT"
    front.inputs[0].default_value = 1.0
    front.location = (-600, -300)
    nt.links.new(geo.outputs["Backfacing"], front.inputs[1])
    mult = nt.nodes.new("ShaderNodeMath")
    mult.operation = "MULTIPLY"
    mult.location = (-200, 0)
    nt.links.new(level.outputs[0], mult.inputs[0])
    nt.links.new(front.outputs[0], mult.inputs[1])
    # The letter is only seen by near-frontal rays (through the front face):
    # images of the letter in the edges and side facets, which draw the
    # crystal's outline, are turned off. 0 = no filter.
    final = mult
    if TEXT_FRONT_ONLY > 0:
        sep = nt.nodes.new("ShaderNodeSeparateXYZ")
        nt.links.new(geo.outputs["Incoming"], sep.inputs[0])
        ab = nt.nodes.new("ShaderNodeMath"); ab.operation = "ABSOLUTE"
        nt.links.new(sep.outputs[1], ab.inputs[0])
        mr = nt.nodes.new("ShaderNodeMapRange")
        mr.inputs["From Min"].default_value = TEXT_FRONT_ONLY - 0.02
        mr.inputs["From Max"].default_value = TEXT_FRONT_ONLY
        nt.links.new(ab.outputs[0], mr.inputs["Value"])
        m2 = nt.nodes.new("ShaderNodeMath"); m2.operation = "MULTIPLY"
        nt.links.new(mult.outputs[0], m2.inputs[0]); nt.links.new(mr.outputs[0], m2.inputs[1])
        final = m2
    nt.links.new(final.outputs[0], em.inputs["Strength"])
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (300, 0)
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    ob.data.materials.append(mat)
    log("Text: %.2f x %.2f units" % (w * s, h * s))
    return ob


# -----------------------------------------------------------------------------
# World, lights, camera
# -----------------------------------------------------------------------------
def setup_world():
    world = bpy.context.scene.world or bpy.data.worlds.new("World")
    bpy.context.scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    bg_cam = nt.nodes.new("ShaderNodeBackground")
    bg_cam.inputs["Color"].default_value = (*hex_to_linear(BACKGROUND_HEX), 1.0)
    bg_env = nt.nodes.new("ShaderNodeBackground")
    bg_env.inputs["Color"].default_value = (
        *(c + ENV_REFLECTION for c in hex_to_linear(BACKGROUND_HEX)), 1.0)
    lp = nt.nodes.new("ShaderNodeLightPath")
    mix = nt.nodes.new("ShaderNodeMixShader")
    out = nt.nodes.new("ShaderNodeOutputWorld")
    # The camera sees the exact background; reflections see a faint environment
    nt.links.new(lp.outputs["Is Camera Ray"], mix.inputs["Fac"])
    nt.links.new(bg_env.outputs[0], mix.inputs[1])
    nt.links.new(bg_cam.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])


def add_area_light(name, power, size, loc, target, color=(1, 1, 1), size_y=None):
    light = bpy.data.lights.new(name, "AREA")
    light.energy = power
    light.color = color
    if size_y is None:
        light.shape = "SQUARE"
        light.size = size
    else:
        light.shape = "RECTANGLE"
        light.size = size
        light.size_y = size_y
    ob = bpy.data.objects.new(name, light)
    bpy.context.collection.objects.link(ob)
    ob.location = loc
    direction = Vector(target) - Vector(loc)
    ob.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    ob.visible_camera = False
    return ob


def setup_lights():
    L = TOTAL_LENGTH
    # Key: soft, from above and slightly in front
    add_area_light("Key light", KEY_LIGHT_POWER, KEY_LIGHT_SIZE, (0, -0.6, 3.0),
                   (0, 0, 0), size_y=KEY_LIGHT_SIZE * 0.5)
    # Rim: behind, above and below, and at the ends
    add_area_light("Rim top", RIM_LIGHT_POWER, RIM_LIGHT_SIZE * 3,
                   (0, 2.2, 1.4), (0, 0, 0.2), RIM_LIGHT_COLOR, size_y=RIM_LIGHT_SIZE * 0.4)
    add_area_light("Rim bottom", RIM_LIGHT_POWER * 0.6, RIM_LIGHT_SIZE * 3,
                   (0, 2.2, -1.4), (0, 0, -0.2), RIM_LIGHT_COLOR, size_y=RIM_LIGHT_SIZE * 0.4)
    add_area_light("Rim left", RIM_LIGHT_POWER * 0.7, RIM_LIGHT_SIZE,
                   (-L * 0.75, 1.6, 0.6), (-L * 0.4, 0, 0), RIM_LIGHT_COLOR)
    add_area_light("Rim right", RIM_LIGHT_POWER * 0.7, RIM_LIGHT_SIZE,
                   (L * 0.75, 1.6, 0.6), (L * 0.4, 0, 0), RIM_LIGHT_COLOR)


def setup_camera():
    cam_data = bpy.data.cameras.new("Camera")
    cam = bpy.data.objects.new("Camera", cam_data)
    bpy.context.collection.objects.link(cam)
    cam.rotation_euler = (math.pi / 2, 0, 0)    # looks toward +Y
    frame_w = TOTAL_LENGTH / FRAME_FILL
    if CAMERA_ORTHO:
        cam_data.type = "ORTHO"
        cam_data.ortho_scale = frame_w
        cam.location = (0, -10, 0)
    else:
        cam_data.type = "PERSP"
        cam_data.lens = CAMERA_FOCAL_MM
        cam_data.sensor_fit = "HORIZONTAL"
        dist = frame_w * cam_data.lens / cam_data.sensor_width
        cam.location = (0, -dist, 0)
    cam_data.clip_end = 1000
    bpy.context.scene.camera = cam


def setup_render():
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.render.resolution_x = RES_X
    sc.render.resolution_y = RES_Y
    sc.render.resolution_percentage = RENDER_PERCENT
    sc.render.film_transparent = False
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    sc.render.image_settings.color_depth = "16"
    cy = sc.cycles
    cy.samples = SAMPLES
    cy.use_denoising = True
    try:
        cy.denoiser = "OPENIMAGEDENOISE"
    except TypeError:
        pass
    cy.max_bounces = 32
    cy.transmission_bounces = 32
    cy.glossy_bounces = 16
    cy.transparent_max_bounces = 16
    cy.diffuse_bounces = 2
    cy.caustics_refractive = True
    cy.caustics_reflective = True
    cy.sample_clamp_indirect = 20.0
    # "Standard" so the background comes out exactly #0B0D11
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.view_settings.exposure = 0.0
    sc.view_settings.gamma = 1.0

    cy.device = "CPU"
    if USE_GPU:
        try:
            prefs = bpy.context.preferences.addons["cycles"].preferences
            for backend in ("OPTIX", "CUDA", "HIP", "ONEAPI", "METAL"):
                try:
                    prefs.compute_device_type = backend
                except TypeError:
                    continue
                prefs.get_devices()
                gpus = [d for d in prefs.devices if d.type == backend]
                if gpus:
                    for d in prefs.devices:
                        d.use = d.type == backend
                    cy.device = "GPU"
                    log("Rendering on GPU (%s)" % backend)
                    break
        except Exception as e:  # noqa: BLE001
            log("Could not enable the GPU (%s); using CPU" % e)
    if cy.device == "CPU":
        log("Rendering on CPU")


def output_path():
    if not bpy.data.filepath:
        blend = os.path.join(os.path.expanduser("~"), "entropia_logo.blend")
        bpy.ops.wm.save_as_mainfile(filepath=blend)
        log("The .blend was not saved; saved it to " + blend)
    base = os.path.splitext(bpy.data.filepath)[0]
    return base + OUTPUT_SUFFIX


# -----------------------------------------------------------------------------
def main():
    rng = random.Random(RANDOM_SEED)
    clear_scene()
    crystal = build_crystal(rng)
    crystal.data.materials.append(glass_material())
    build_text(rng)
    setup_world()
    setup_lights()
    setup_camera()
    setup_render()
    if RENDER_AT_END:
        path = output_path()
        bpy.context.scene.render.filepath = path
        log("Rendering %dx%d (%d%%), %d samples..."
            % (RES_X, RES_Y, RENDER_PERCENT, SAMPLES))
        bpy.ops.render.render(write_still=True)
        log("Done: " + path)
    else:
        log("Scene built (RENDER_AT_END = False).")


main()
