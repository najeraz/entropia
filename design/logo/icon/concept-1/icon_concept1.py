# -*- coding: utf-8 -*-
"""
Entropía · Emerald-cut «E» icon
A gem with an emerald-cut silhouette (rectangular, cut corners, steps), seen
from the front, cut into irregular facets like the wordmark's crystal, with an
emissive «E» inside. Blender 4.x · Cycles.
Companion to wordmark_concept1.py (same glass, background and lights).

HOW TO RUN IT
1. Install Space Grotesk SemiBold (fonts.google.com/specimen/Space+Grotesk, in the zip:
   static/SpaceGrotesk-SemiBold.ttf), or copy the .ttf next to this .py, or put its
   path in FONT_PATH.
2. In Blender, create a new file and save it where you want the PNG.
3. Scripting tab > Open > this file > ▶ (Run Script).
4. Blender freezes while rendering. The PNG ends up next to the .blend.
   Quick test: RENDER_PERCENT = 25 and SAMPLES = 64.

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

# --- Gem: silhouette seen from the front -----------------------------------
GEM_HEIGHT = 1.0            # silhouette height (Blender units)
GEM_ASPECT = 0.74           # width / height (0.74 = upright like a classic emerald;
                            # 1.0 = square, asscher-like)
CORNER_CUT = 0.16           # size of the 45° corner cut (fraction of the height)
GIRDLE = 0.02               # girdle thickness (the gem's side edge)

# --- Gem: step facets -------------------------------------------------------
CROWN_STEPS = 3             # crown steps (the side facing the camera)
CROWN_DEPTH = 0.16          # crown height (fraction of the height)
TABLE_INSET = 0.17          # how far the table (flat front face) is inset from the edge
PAVILION_STEPS = 4          # pavilion steps (the back)
PAVILION_DEPTH = 0.42       # pavilion depth (fraction of the height)
STEP_JITTER = 0.15          # step irregularity (0 = clean cut)

# --- Tourmaline-style facets (like the wordmark's crystal) -------------------
# The gem is cut into vertical strips and segments with tilted cuts, and the
# table bulges like a barrel, so the E fractures like the word in the wordmark.
# Set FRACTURE_STRIPS = 0 for a clean emerald cut.
FRACTURE_STRIPS = 7         # vertical strips across the gem
FRACTURE_SEGMENTS = 5       # horizontal cuts (segments per strip)
FRACTURE_JITTER = 0.30      # irregularity of the cut positions
CUT_TILT = 0.10             # cut tilt (0 = straight)
TABLE_BULGE = 0.05          # barrel bulge of the table (fraction of the height)
FACET_BULGE = 0.012         # random break of each table vertex
EDGE_BEVEL = 0.002          # edge bevel so edges catch light (0 = no bevel)
RANDOM_SEED = 7

# --- Glass -----------------------------------------------------------------
GLASS_IOR = 1.55            # index of refraction
GLASS_ROUGHNESS = 0.005     # roughness (near 0 = polished glass)
GLASS_TINT = (0.96, 0.99, 1.0)  # very slight tint (1,1,1 = colorless)
DISPERSION = True           # color dispersion (turquoise/violet) at the edges
DISPERSION_SPREAD = 0.035   # IOR spread between colors (more = more rainbow)

# --- Letter ------------------------------------------------------------------
TEXT = "E"
FONT_PATH = ""              # path to SpaceGrotesk-SemiBold.ttf; empty = find it automatically
TEXT_HEIGHT = 0.50          # letter height as a fraction of the gem height
TEXT_POSITION = 0.04        # letter depth (0 = at the girdle; + = further back)
TEXT_DEPTH = 0.02           # letter thickness (extrusion)
TEXT_COLOR = (0.82, 0.92, 1.0)  # cool white
TEXT_EMISSION = 1.2         # emission strength
TEXT_INTERNAL_GLOW = 0.05   # how much the letter lights the interior through internal reflections
                            # (1 = physical, milkier; 0 = darker glass)

# --- Scene and lights ------------------------------------------------------
BACKGROUND_HEX = "#0B0D11"  # background
ENV_REFLECTION = 0.0        # extra environment brightness seen by the glass (not visible as background)
KEY_LIGHT_POWER = 5.0       # soft key light from above (W)
KEY_LIGHT_SIZE = 3.0        # key light size (bigger = softer)
RIM_LIGHT_POWER = 6.0       # each of the rim lights (W)
RIM_LIGHT_SIZE = 0.8        # rim light size
RIM_LIGHT_COLOR = (0.85, 0.95, 1.0)

# --- Camera --------------------------------------------------------------
CAMERA_ORTHO = True         # True = orthographic; False = perspective with a long focal length
CAMERA_FOCAL_MM = 200.0     # focal length if CAMERA_ORTHO = False
FRAME_FILL = 0.80           # fraction of the frame the gem fills (longer side)

# --- Render --------------------------------------------------------------
RES_X, RES_Y = 2048, 2048   # square, meant for an icon
RENDER_PERCENT = 100        # 25 = quick preview
SAMPLES = 512
USE_GPU = True              # try to use the GPU (OptiX/CUDA/HIP/oneAPI/Metal)
RENDER_AT_END = True        # False = only build the scene, no render
OUTPUT_SUFFIX = "_icon_E.png"

# =============================================================================
# END OF PARAMETERS
# =============================================================================

CRYSTAL_HEIGHT = GEM_HEIGHT
TOTAL_LENGTH = GEM_HEIGHT * GEM_ASPECT    # gem width
SPAN = max(TOTAL_LENGTH, CRYSTAL_HEIGHT)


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
def octagon(d):
    """Octagonal silhouette (rectangle with 45° corners) inset by d."""
    ha, hb = TOTAL_LENGTH / 2.0 - d, CRYSTAL_HEIGHT / 2.0 - d
    k = TOTAL_LENGTH / 2.0 + CRYSTAL_HEIGHT / 2.0 - CORNER_CUT * CRYSTAL_HEIGHT - d * math.sqrt(2.0)
    ha, hb = max(ha, 0.002), max(hb, 0.002)
    ka, kb = max(k - ha, 0.0), max(k - hb, 0.0)
    ka, kb = min(ka, hb), min(kb, ha)
    # (x, z) counterclockwise, starting at the bottom right
    return [(ha, -ka), (ha, ka), (kb, hb), (-kb, hb),
            (-ha, ka), (-ha, -ka), (-kb, -hb), (kb, -hb)]


def build_crystal(rng):
    H = CRYSTAL_HEIGHT
    rings = []   # (inset d, depth y); negative y = toward the camera
    crown_d = CROWN_DEPTH * H
    pav_d = PAVILION_DEPTH * H
    table = TABLE_INSET * H
    g = GIRDLE * H / 2.0
    # Pavilion (from the back to the girdle): converges to a keel
    keel = min(TOTAL_LENGTH, H) / 2.0 * 0.94
    for i in range(PAVILION_STEPS, 0, -1):
        t = i / PAVILION_STEPS
        j = rng.uniform(-1, 1) * STEP_JITTER / PAVILION_STEPS
        rings.append((keel * (t + j), g + pav_d * (t ** 1.25)))
    rings.append((0.0, g))
    rings.append((0.0, -g))
    # Crown: steeper near the girdle, flat at the table
    for i in range(1, CROWN_STEPS + 1):
        t = i / CROWN_STEPS
        j = 0.0 if i == CROWN_STEPS else rng.uniform(-1, 1) * STEP_JITTER / CROWN_STEPS
        rings.append((table * (t + j), -g - crown_d * math.sin((t + j) * math.pi / 2.0)))

    bm = bmesh.new()
    vrings = []
    for d, y in rings:
        vrings.append([bm.verts.new((x, y, z)) for x, z in octagon(d)])
    faces = 0
    for r0, r1 in zip(vrings[:-1], vrings[1:]):
        for i in range(8):
            i2 = (i + 1) % 8
            bm.faces.new((r0[i], r0[i2], r1[i2], r1[i]))
            faces += 1
    bm.faces.new(vrings[0])           # keel (back)
    bm.faces.new(list(reversed(vrings[-1])))  # table (front)
    faces += 2
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    # Tourmaline-style cuts: nearly vertical (strips) and nearly horizontal
    # (segments) planes, slightly tilted, through the whole gem.
    W = TOTAL_LENGTH
    table_y = rings[-1][1]
    if FRACTURE_STRIPS > 0:
        for i in range(1, FRACTURE_STRIPS):
            x = -W / 2 + W * (i + rng.uniform(-1, 1) * FRACTURE_JITTER * 0.5) / FRACTURE_STRIPS
            n = Vector((1.0, rng.uniform(-1, 1) * CUT_TILT, rng.uniform(-1, 1) * CUT_TILT))
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:],
                                   plane_co=(x, 0, 0), plane_no=n.normalized(), dist=1e-5)
        for j in range(1, FRACTURE_SEGMENTS):
            z = -H / 2 + H * (j + rng.uniform(-1, 1) * FRACTURE_JITTER * 0.5) / FRACTURE_SEGMENTS
            n = Vector((rng.uniform(-1, 1) * CUT_TILT * 2, rng.uniform(-1, 1) * CUT_TILT, 1.0))
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:],
                                   plane_co=(0, 0, z), plane_no=n.normalized(), dist=1e-5)
        # Bulge the table like a barrel (like the wordmark's column) and break each vertex
        half_t = W / 2.0 - table
        for v in bm.verts:
            if v.co.y <= table_y + 1e-4 and half_t > 0:
                u = max(0.0, 1.0 - (v.co.x / half_t) ** 2)
                v.co.y -= TABLE_BULGE * H * u + rng.uniform(0, 1) * FACET_BULGE * H * u
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        faces = len(bm.faces)
    mesh = bpy.data.meshes.new("Gem")
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = False
    ob = bpy.data.objects.new("Gem", mesh)
    bpy.context.collection.objects.link(ob)
    if EDGE_BEVEL > 0:
        bev = ob.modifiers.new("Bevel", "BEVEL")
        bev.width = EDGE_BEVEL
        bev.segments = 1
        bev.limit_method = "ANGLE"
        bev.angle_limit = math.radians(2.0)
    log("Gem: %d facets (crown %d steps, pavilion %d, %d x %d cuts)"
        % (faces, CROWN_STEPS, PAVILION_STEPS, FRACTURE_STRIPS, FRACTURE_SEGMENTS))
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
        for idx, (c, ior) in enumerate(lobes):
            col = tuple(c[i] * t[i] for i in range(3))
            nodes.append(principled(col, ior, -200, 300 - idx * 450))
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
    s = TEXT_HEIGHT * CRYSTAL_HEIGHT / h
    for v in mesh.vertices:
        # Text plane: XY -> XZ, facing the camera (-Y)
        x, y, z = (v.co.x - cx) * s, (v.co.y - cy) * s, v.co.z
        v.co = Vector((x, -z + TEXT_POSITION * CRYSTAL_HEIGHT, y))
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
    nt.links.new(mult.outputs[0], em.inputs["Strength"])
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
    W, H = TOTAL_LENGTH, CRYSTAL_HEIGHT
    # Key: soft, from above and slightly in front
    add_area_light("Key light", KEY_LIGHT_POWER, KEY_LIGHT_SIZE, (0, -0.8, 2.2),
                   (0, 0, 0), size_y=KEY_LIGHT_SIZE * 0.5)
    # Rim: behind, diagonal, so the step edges shine
    add_area_light("Rim top left", RIM_LIGHT_POWER, RIM_LIGHT_SIZE,
                   (-W * 1.2, 1.6, H * 1.1), (0, 0, 0), RIM_LIGHT_COLOR)
    add_area_light("Rim top right", RIM_LIGHT_POWER, RIM_LIGHT_SIZE,
                   (W * 1.2, 1.6, H * 1.1), (0, 0, 0), RIM_LIGHT_COLOR)
    add_area_light("Rim bottom", RIM_LIGHT_POWER * 0.6, RIM_LIGHT_SIZE * 2,
                   (0, 1.6, -H * 1.2), (0, 0, 0), RIM_LIGHT_COLOR,
                   size_y=RIM_LIGHT_SIZE * 0.4)


def setup_camera():
    cam_data = bpy.data.cameras.new("Camera")
    cam = bpy.data.objects.new("Camera", cam_data)
    bpy.context.collection.objects.link(cam)
    cam.rotation_euler = (math.pi / 2, 0, 0)    # looks toward +Y
    aspect = RES_X / RES_Y
    frame_w = max(TOTAL_LENGTH, CRYSTAL_HEIGHT * aspect) / FRAME_FILL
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
    gem = build_crystal(rng)
    gem.data.materials.append(glass_material())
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
