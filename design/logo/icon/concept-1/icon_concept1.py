# -*- coding: utf-8 -*-
"""
Entropía · Ícono «E» en talla esmeralda
Una gema con silueta de talla esmeralda (rectangular, esquinas cortadas, escalones),
vista de frente, cortada en facetas irregulares como el cristal del logotipo, con la
letra «E» emisiva dentro. Blender 4.x · Cycles.
Compañero del script entropia_logo_concepto1.py (mismo vidrio, fondo y luces).

CÓMO CORRERLO
1. Instala Space Grotesk SemiBold (fonts.google.com/specimen/Space+Grotesk, en el zip:
   static/SpaceGrotesk-SemiBold.ttf), o copia el .ttf junto a este .py, o pon su
   ruta en FONT_PATH.
2. En Blender crea un archivo nuevo y guárdalo donde quieras el PNG.
3. Pestaña Scripting > Abrir > este archivo > ▶ (Run Script).
4. Blender se congela mientras renderiza. El PNG queda junto al .blend.
   Prueba rápida: RENDER_PERCENT = 25 y SAMPLES = 64.

ADVERTENCIA: el script borra todos los objetos de la escena actual.
"""

import math
import os
import random

import bpy
import bmesh
from mathutils import Vector

# =============================================================================
# PARÁMETROS AJUSTABLES
# =============================================================================

# --- Gema: silueta vista de frente ---------------------------------------
GEM_HEIGHT = 1.0            # alto de la silueta (unidades de Blender)
GEM_ASPECT = 0.74           # ancho / alto (0.74 = vertical como una esmeralda clásica;
                            # 1.0 = cuadrada, tipo asscher)
CORNER_CUT = 0.16           # tamaño del corte a 45° de las esquinas (fracción del alto)
GIRDLE = 0.02               # grosor del filetín (el borde lateral de la gema)

# --- Gema: facetas escalonadas ----------------------------------------------
CROWN_STEPS = 3             # escalones de la corona (cara que mira a la cámara)
CROWN_DEPTH = 0.16          # altura de la corona (fracción del alto)
TABLE_INSET = 0.17          # cuánto entra la mesa (cara plana frontal) desde el borde
PAVILION_STEPS = 4          # escalones del pabellón (parte de atrás)
PAVILION_DEPTH = 0.42       # profundidad del pabellón (fracción del alto)
STEP_JITTER = 0.15          # irregularidad de los escalones (0 = talla limpia)

# --- Facetas tipo turmalina (como el cristal del logotipo) -------------------
# La gema se corta en tiras verticales y segmentos con cortes inclinados, y la
# mesa se abomba en barril, para que la E se fracture como la palabra del logo.
# Pon FRACTURE_STRIPS = 0 para una talla esmeralda limpia.
FRACTURE_STRIPS = 7         # tiras verticales sobre la gema
FRACTURE_SEGMENTS = 5       # cortes horizontales (segmentos por tira)
FRACTURE_JITTER = 0.30      # irregularidad de la posición de los cortes
CUT_TILT = 0.10             # inclinación de los cortes (0 = rectos)
TABLE_BULGE = 0.05          # abombado en barril de la mesa (fracción del alto)
FACET_BULGE = 0.012         # quiebre aleatorio de cada vértice de la mesa
EDGE_BEVEL = 0.002          # bisel en las aristas para que atrapen luz (0 = sin bisel)
RANDOM_SEED = 7

# --- Vidrio ----------------------------------------------------------------
GLASS_IOR = 1.55            # índice de refracción
GLASS_ROUGHNESS = 0.005     # rugosidad (casi 0 = vidrio pulido)
GLASS_TINT = (0.96, 0.99, 1.0)  # tinte muy leve (1,1,1 = incoloro)
DISPERSION = True           # dispersión de color (turquesa/violeta) en los bordes
DISPERSION_SPREAD = 0.035   # separación de IOR entre colores (más = más arcoíris)

# --- Letra -------------------------------------------------------------------
TEXT = "E"
FONT_PATH = ""              # ruta a SpaceGrotesk-SemiBold.ttf; vacío = buscarla sola
TEXT_HEIGHT = 0.50          # alto de la letra en fracción del alto de la gema
TEXT_POSITION = 0.04        # profundidad de la letra (0 = en el filetín; + = más atrás)
TEXT_DEPTH = 0.02           # grosor (extrusión) de la letra
TEXT_COLOR = (0.82, 0.92, 1.0)  # blanco frío
TEXT_EMISSION = 1.2         # intensidad de la emisión
TEXT_INTERNAL_GLOW = 0.05   # cuánto ilumina la letra el interior por reflejos internos
                            # (1 = físico, más lechoso; 0 = vidrio más oscuro)

# --- Escena y luces --------------------------------------------------------
BACKGROUND_HEX = "#0B0D11"  # fondo
ENV_REFLECTION = 0.0        # brillo extra del entorno que ve el vidrio (no se ve de fondo)
KEY_LIGHT_POWER = 5.0       # luz principal suave desde arriba (W)
KEY_LIGHT_SIZE = 3.0        # tamaño de la luz principal (más grande = más suave)
RIM_LIGHT_POWER = 6.0       # cada una de las luces de contorno (W)
RIM_LIGHT_SIZE = 0.8        # tamaño de las luces de contorno
RIM_LIGHT_COLOR = (0.85, 0.95, 1.0)

# --- Cámara --------------------------------------------------------------
CAMERA_ORTHO = True         # True = ortográfica; False = perspectiva con focal larga
CAMERA_FOCAL_MM = 200.0     # focal si CAMERA_ORTHO = False
FRAME_FILL = 0.80           # qué fracción del cuadro ocupa la gema (lado mayor)

# --- Render --------------------------------------------------------------
RES_X, RES_Y = 2048, 2048   # cuadrado, pensado para ícono
RENDER_PERCENT = 100        # 25 = vista previa rápida
SAMPLES = 512
USE_GPU = True              # intenta usar GPU (OptiX/CUDA/HIP/oneAPI/Metal)
RENDER_AT_END = True        # False = solo arma la escena, sin renderizar
OUTPUT_SUFFIX = "_icono_E.png"

# =============================================================================
# FIN DE PARÁMETROS
# =============================================================================

CRYSTAL_HEIGHT = GEM_HEIGHT
TOTAL_LENGTH = GEM_HEIGHT * GEM_ASPECT    # ancho de la gema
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
# Limpieza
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
# Cristal
# -----------------------------------------------------------------------------
def octagon(d):
    """Silueta octagonal (rectángulo con esquinas a 45°) metida hacia adentro d."""
    ha, hb = TOTAL_LENGTH / 2.0 - d, CRYSTAL_HEIGHT / 2.0 - d
    k = TOTAL_LENGTH / 2.0 + CRYSTAL_HEIGHT / 2.0 - CORNER_CUT * CRYSTAL_HEIGHT - d * math.sqrt(2.0)
    ha, hb = max(ha, 0.002), max(hb, 0.002)
    ka, kb = max(k - ha, 0.0), max(k - hb, 0.0)
    ka, kb = min(ka, hb), min(kb, ha)
    # (x, z) en sentido antihorario, empezando abajo a la derecha
    return [(ha, -ka), (ha, ka), (kb, hb), (-kb, hb),
            (-ha, ka), (-ha, -ka), (-kb, -hb), (kb, -hb)]


def build_crystal(rng):
    H = CRYSTAL_HEIGHT
    rings = []   # (inset d, profundidad y); y negativo = hacia la cámara
    crown_d = CROWN_DEPTH * H
    pav_d = PAVILION_DEPTH * H
    table = TABLE_INSET * H
    g = GIRDLE * H / 2.0
    # Pabellón (de atrás hacia el filetín): converge a una quilla
    keel = min(TOTAL_LENGTH, H) / 2.0 * 0.94
    for i in range(PAVILION_STEPS, 0, -1):
        t = i / PAVILION_STEPS
        j = rng.uniform(-1, 1) * STEP_JITTER / PAVILION_STEPS
        rings.append((keel * (t + j), g + pav_d * (t ** 1.25)))
    rings.append((0.0, g))
    rings.append((0.0, -g))
    # Corona: más empinada junto al filetín, plana al llegar a la mesa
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
    bm.faces.new(vrings[0])           # quilla (atrás)
    bm.faces.new(list(reversed(vrings[-1])))  # mesa (frente)
    faces += 2
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    # Cortes tipo turmalina: planos casi verticales (tiras) y casi horizontales
    # (segmentos), ligeramente inclinados, que atraviesan toda la gema.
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
        # Abombar la mesa en barril (como la columna del logo) y quebrar cada vértice
        half_t = W / 2.0 - table
        for v in bm.verts:
            if v.co.y <= table_y + 1e-4 and half_t > 0:
                u = max(0.0, 1.0 - (v.co.x / half_t) ** 2)
                v.co.y -= TABLE_BULGE * H * u + rng.uniform(0, 1) * FACET_BULGE * H * u
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        faces = len(bm.faces)
    mesh = bpy.data.meshes.new("Gema")
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = False
    ob = bpy.data.objects.new("Gema", mesh)
    bpy.context.collection.objects.link(ob)
    if EDGE_BEVEL > 0:
        bev = ob.modifiers.new("Bisel", "BEVEL")
        bev.width = EDGE_BEVEL
        bev.segments = 1
        bev.limit_method = "ANGLE"
        bev.angle_limit = math.radians(2.0)
    log("Gema: %d facetas (corona %d escalones, pabellón %d, %d x %d cortes)"
        % (faces, CROWN_STEPS, PAVILION_STEPS, FRACTURE_STRIPS, FRACTURE_SEGMENTS))
    return ob


def glass_material():
    mat = bpy.data.materials.new("Vidrio")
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
        # El reflejo se tiñe igual que la transmisión para que, al sumar
        # los tres colores, el reflejo total siga siendo blanco.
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
        # Blender con dispersión nativa en Principled BSDF
        p = principled(GLASS_TINT, GLASS_IOR, 300, 0)
        p.inputs["Dispersion"].default_value = DISPERSION_SPREAD * 1.5
        nt.links.new(p.outputs[0], out.inputs["Surface"])
        log("Dispersión: nativa (Principled BSDF)")
    else:
        # Blender 4.x sin dispersión nativa: tres vidrios con IOR distinto,
        # turquesa (IOR bajo), ámbar suave (medio) y violeta (IOR alto).
        # Los tres colores suman blanco, así que solo se separan en los bordes.
        t = GLASS_TINT
        lobes = [
            ((0.02, 0.56, 0.52), GLASS_IOR - DISPERSION_SPREAD),   # turquesa
            ((0.46, 0.40, 0.03), GLASS_IOR),                       # centro
            ((0.52, 0.04, 0.45), GLASS_IOR + DISPERSION_SPREAD),   # violeta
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
        log("Dispersión: simulada con 3 vidrios (Blender sin dispersión nativa)")
    return mat


# -----------------------------------------------------------------------------
# Texto
# -----------------------------------------------------------------------------
FONT_FILES = ["SpaceGrotesk-SemiBold.ttf", "SpaceGrotesk-SemiBold.otf",
              "Space Grotesk SemiBold.ttf"]
FALLBACK_FONTS = [
    # Sans-serif geométricas / limpias comunes en Windows, macOS y Linux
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
    curve = bpy.data.curves.new("Palabra", "FONT")
    curve.body = TEXT
    if path:
        curve.font = bpy.data.fonts.load(path, check_existing=True)
    if is_space:
        log("Fuente: " + path)
    else:
        log("AVISO: no encontré Space Grotesk SemiBold. Uso: " + (path or "la fuente de Blender"))
        log("  Descárgala de fonts.google.com/specimen/Space+Grotesk y pon")
        log("  static/SpaceGrotesk-SemiBold.ttf junto a este .py, instálala")
        log("  en Windows, o escribe su ruta en FONT_PATH.")
    curve.align_x = "CENTER"
    curve.align_y = "CENTER"
    curve.extrude = TEXT_DEPTH / 2.0
    curve.resolution_u = 6

    tmp = bpy.data.objects.new("PalabraCurva", curve)
    bpy.context.collection.objects.link(tmp)
    deps = bpy.context.evaluated_depsgraph_get()
    mesh = bpy.data.meshes.new_from_object(tmp.evaluated_get(deps))
    bpy.data.objects.remove(tmp, do_unlink=True)
    bpy.data.curves.remove(curve)

    # Escalar y centrar según la caja real de la palabra (incluye la tilde)
    xs = [v.co.x for v in mesh.vertices]
    ys = [v.co.y for v in mesh.vertices]
    w, h = max(xs) - min(xs), max(ys) - min(ys)
    cx, cy = (max(xs) + min(xs)) / 2, (max(ys) + min(ys)) / 2
    s = TEXT_HEIGHT * CRYSTAL_HEIGHT / h
    for v in mesh.vertices:
        # Plano del texto: XY -> XZ, mirando hacia la cámara (-Y)
        x, y, z = (v.co.x - cx) * s, (v.co.y - cy) * s, v.co.z
        v.co = Vector((x, -z + TEXT_POSITION * CRYSTAL_HEIGHT, y))
    mesh.update()

    ob = bpy.data.objects.new("Palabra", mesh)
    bpy.context.collection.objects.link(ob)

    mat = bpy.data.materials.new("Emision")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*TEXT_COLOR, 1.0)
    # Intensidad: completa para rayos que solo se refractaron (lo que lee el ojo),
    # reducida para rayos que rebotaron dentro del cristal, y nula por detrás.
    lp = nt.nodes.new("ShaderNodeLightPath")
    lp.location = (-800, 0)
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    geo.location = (-800, -300)
    # rebotes que no son refracción = profundidad total - profundidad de transmisión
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
    log("Texto: %.2f x %.2f unidades" % (w * s, h * s))
    return ob


# -----------------------------------------------------------------------------
# Mundo, luces, cámara
# -----------------------------------------------------------------------------
def setup_world():
    world = bpy.context.scene.world or bpy.data.worlds.new("Mundo")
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
    # La cámara ve el fondo exacto; los reflejos ven un entorno tenue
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
    # Principal: suave, desde arriba y un poco por delante
    add_area_light("Luz principal", KEY_LIGHT_POWER, KEY_LIGHT_SIZE, (0, -0.8, 2.2),
                   (0, 0, 0), size_y=KEY_LIGHT_SIZE * 0.5)
    # Contorno: detrás, en diagonal, para que brillen las aristas de los escalones
    add_area_light("Contorno arriba izq", RIM_LIGHT_POWER, RIM_LIGHT_SIZE,
                   (-W * 1.2, 1.6, H * 1.1), (0, 0, 0), RIM_LIGHT_COLOR)
    add_area_light("Contorno arriba der", RIM_LIGHT_POWER, RIM_LIGHT_SIZE,
                   (W * 1.2, 1.6, H * 1.1), (0, 0, 0), RIM_LIGHT_COLOR)
    add_area_light("Contorno abajo", RIM_LIGHT_POWER * 0.6, RIM_LIGHT_SIZE * 2,
                   (0, 1.6, -H * 1.2), (0, 0, 0), RIM_LIGHT_COLOR,
                   size_y=RIM_LIGHT_SIZE * 0.4)


def setup_camera():
    cam_data = bpy.data.cameras.new("Camara")
    cam = bpy.data.objects.new("Camara", cam_data)
    bpy.context.collection.objects.link(cam)
    cam.rotation_euler = (math.pi / 2, 0, 0)    # mira hacia +Y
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
    # "Standard" para que el fondo salga exactamente #0B0D11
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
                    log("Render en GPU (%s)" % backend)
                    break
        except Exception as e:  # noqa: BLE001
            log("No pude activar la GPU (%s); uso CPU" % e)
    if cy.device == "CPU":
        log("Render en CPU")


def output_path():
    if not bpy.data.filepath:
        blend = os.path.join(os.path.expanduser("~"), "entropia_logo.blend")
        bpy.ops.wm.save_as_mainfile(filepath=blend)
        log("El .blend no estaba guardado; lo guardé en " + blend)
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
        log("Renderizando %dx%d (%d%%), %d muestras..."
            % (RES_X, RES_Y, RENDER_PERCENT, SAMPLES))
        bpy.ops.render.render(write_still=True)
        log("Listo: " + path)
    else:
        log("Escena armada (RENDER_AT_END = False).")


main()
