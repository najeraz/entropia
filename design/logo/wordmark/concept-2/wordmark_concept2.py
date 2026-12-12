# -*- coding: utf-8 -*-
"""
Entropía · Logotipo, concepto 2
El cristal del concepto 1 casi invisible: solo se ve la refracción en «Entropía».
Variantes (cambia estos parámetros):
  1 casi invisible: valores por defecto de este archivo
  2 invisible:      TEXT_INTERNAL_GLOW = 0.0
  3 solo un filo:   RIM_LIGHT_POWER = 4.0, GLASS_SPECULAR = 0.2
Con color (cian/rosa sin bordes blancos): DISPERSION = True y
  A: DISPERSION_SPREAD = 0.12
  B: DISPERSION_SPREAD = 0.08, RIM_LIGHT_POWER = 3.0
  C: DISPERSION_SPREAD = 0.12, RIM_LIGHT_POWER = 6.0
Blender 4.x · Cycles

CÓMO CORRERLO
1. Instala la fuente Space Grotesk SemiBold (fonts.google.com/specimen/Space+Grotesk,
   dentro del zip está en static/SpaceGrotesk-SemiBold.ttf). Clic derecho > Instalar,
   o copia el .ttf junto a este .py, o pon su ruta en FONT_PATH.
2. Abre Blender, crea un archivo nuevo y guárdalo (Archivo > Guardar como...) en la
   carpeta donde quieras el PNG. Si no lo guardas, el script lo guarda solo en
   tu carpeta de usuario como entropia_logo.blend.
3. Pestaña Scripting > Abrir > elige este archivo > botón ▶ (Run Script).
4. Blender se congela mientras renderiza (es normal). Al terminar, el PNG queda
   junto al .blend. Abre Window > Toggle System Console para ver el avance y avisos.
   Para una prueba rápida pon RENDER_PERCENT = 25 y SAMPLES = 64.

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

# --- Cristal: forma y proporción -------------------------------------------
CRYSTAL_HEIGHT = 1.0        # alto de la silueta vista de frente (unidades de Blender)
CRYSTAL_ASPECT = 3.5        # largo / alto de la silueta (3.5 : 1)
CORNER_CUT = 0.26           # tamaño del corte a 45° en cada esquina, en fracción del alto

# --- Cristal: facetas -------------------------------------------------------
# Facetas totales = STRIPS * SEGMENTS_PER_STRIP + 2 * STRIPS (extremos) + 2 (tapas)
# Con 16 y 8: 128 + 32 + 2 = 162 facetas.
STRIPS = 16                 # tiras a lo largo del eje (alrededor de la columna)
SEGMENTS_PER_STRIP = 8      # segmentos en que se corta cada tira
STRIP_ANGLE_JITTER = 0.18   # irregularidad del ancho de las tiras (0 = todas iguales)
SEGMENT_JITTER = 0.30       # irregularidad del largo de los segmentos (0 = iguales)
CUT_TILT = 0.35             # inclinación de los cortes (0 = cortes rectos)
FACET_BULGE = 0.030         # cuánto se "quiebra" cada segmento para que cada faceta
                            # tenga su propio ángulo (en fracción del radio)
EDGE_BEVEL = 0.003          # bisel en las aristas para que atrapen luz (0 = sin bisel)
RANDOM_SEED = 7             # cambia la distribución irregular de cortes

# --- Vidrio ----------------------------------------------------------------
GLASS_SPECULAR = 0.0         # reflejo de la superficie (0 = sin reflejos: vidrio invisible salvo la refracción)
GLASS_IOR = 1.55            # índice de refracción
GLASS_ROUGHNESS = 0.005     # rugosidad (casi 0 = vidrio pulido)
GLASS_TINT = (0.96, 0.99, 1.0)  # tinte muy leve del vidrio (1,1,1 = incoloro)
DISPERSION = False           # dispersión de color (turquesa/violeta) en los bordes
DISPERSION_NORMALIZE = True # promedia los 3 vidrios (evita bordes blancos)
DISPERSION_SPREAD = 0.035   # separación de IOR entre los colores (más = más arcoíris)

# --- Palabra -----------------------------------------------------------------
TEXT = "Entropía"
FONT_PATH = ""              # ruta a SpaceGrotesk-SemiBold.ttf; vacío = buscarla sola
TEXT_WIDTH = 0.74           # ancho del texto en fracción del largo del cristal
TEXT_MAX_HEIGHT = 0.62      # alto máximo del texto (fracción del alto del cristal)
TEXT_DEPTH = 0.02           # grosor (extrusión) de las letras
TEXT_COLOR = (0.82, 0.92, 1.0)  # blanco frío
TEXT_EMISSION = 1.5         # intensidad de la emisión del texto
TEXT_FRONT_ONLY = 0.0       # 0.9-0.99: oculta la letra vista por las aristas (cristal casi invisible)
TEXT_INTERNAL_GLOW = 0.15   # cuánto ilumina el texto el interior del cristal por reflejos
                            # internos (1 = físico, más lechoso; 0 = vidrio más oscuro)

# --- Escena y luces --------------------------------------------------------
BACKGROUND_HEX = "#0B0D11"  # fondo
ENV_REFLECTION = 0.0        # brillo extra del entorno que ve el vidrio (no se ve de fondo);
                            # subirlo (0.005-0.02) aclara y "lechea" el cristal
KEY_LIGHT_POWER = 0.0      # luz principal suave desde arriba (W)
KEY_LIGHT_SIZE = 5.0        # tamaño de la luz principal (más grande = más suave)
RIM_LIGHT_POWER = 0.0      # cada una de las luces de contorno (W)
RIM_LIGHT_SIZE = 1.2        # tamaño de las luces de contorno
RIM_LIGHT_COLOR = (0.85, 0.95, 1.0)

# --- Cámara --------------------------------------------------------------
CAMERA_ORTHO = True         # True = ortográfica; False = perspectiva con focal larga
CAMERA_FOCAL_MM = 200.0     # focal si CAMERA_ORTHO = False
FRAME_FILL = 0.80           # qué fracción del ancho del cuadro ocupa el cristal

# --- Render --------------------------------------------------------------
RES_X, RES_Y = 2400, 1520
RENDER_PERCENT = 100        # 25 = vista previa rápida
SAMPLES = 512
USE_GPU = True              # intenta usar GPU (OptiX/CUDA/HIP/oneAPI/Metal)
RENDER_AT_END = True        # False = solo arma la escena, sin renderizar
OUTPUT_SUFFIX = "_concepto2.png"

# =============================================================================
# FIN DE PARÁMETROS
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
def strip_angles(rng):
    """Ángulos de las aristas alrededor del eje X. Arista fija arriba y abajo
    para que la silueta mida exactamente CRYSTAL_HEIGHT."""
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

    # Cortes interiores con espaciado irregular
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

    # Cada anillo tiene un "quiebre" de radio propio para que las facetas
    # consecutivas de una tira no queden coplanares.
    ring_bulge = [rng.uniform(-1, 1) * FACET_BULGE for _ in ring_x]

    bm = bmesh.new()
    grid = []
    for i, x0 in enumerate(ring_x):
        row = []
        edge_ring = i in (0, len(ring_x) - 1)
        for j, a in enumerate(angles):
            # Corte inclinado: cada arista desplaza el corte un poco en X
            dx = 0.0 if edge_ring else rng.uniform(-1, 1) * CUT_TILT * seg * 0.5
            r = RADIUS * (1.0 + (0.0 if edge_ring else ring_bulge[i])
                          + rng.uniform(-0.3, 0.3) * FACET_BULGE)
            row.append(bm.verts.new((x0 + dx, r * math.cos(a), r * math.sin(a))))
        grid.append(row)

    # Extremos: anillo de punta (radio menor, corte a 45°) rotado media faceta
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
    # Facetas de los extremos
    for j in range(n):
        j2 = (j + 1) % n
        bm.faces.new((tips[0][j], grid[0][j], grid[0][j2], tips[0][j2]))
        bm.faces.new((grid[-1][j], tips[1][j], tips[1][j2], grid[-1][j2]))
        faces += 2
    # Tapas
    bm.faces.new(list(reversed(tips[0])))
    bm.faces.new(tips[1])
    faces += 2

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("Cristal")
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = False

    ob = bpy.data.objects.new("Cristal", mesh)
    bpy.context.collection.objects.link(ob)
    if EDGE_BEVEL > 0:
        bev = ob.modifiers.new("Bisel", "BEVEL")
        bev.width = EDGE_BEVEL
        bev.segments = 1
        bev.limit_method = "ANGLE"
        bev.angle_limit = math.radians(2.0)
    log("Cristal: %d facetas (%d tiras x %d segmentos + extremos)"
        % (faces, STRIPS, SEGMENTS_PER_STRIP))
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
        if "Specular IOR Level" in p.inputs:
            p.inputs["Specular IOR Level"].default_value = GLASS_SPECULAR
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
        k = 3.0 if DISPERSION_NORMALIZE else 1.0
        for idx, (c, ior) in enumerate(lobes):
            col = tuple(c[i] * t[i] * k for i in range(3))
            nodes.append(principled(col, ior, -200, 300 - idx * 450))
        if DISPERSION_NORMALIZE:
            # Promedio (no suma) de los tres vidrios: la reflexión interna total
            # no se triplica, así que los bordes no se vuelven blancos.
            m1 = nt.nodes.new("ShaderNodeMixShader")
            m1.inputs["Fac"].default_value = 0.5
            nt.links.new(nodes[0].outputs[0], m1.inputs[1])
            nt.links.new(nodes[2].outputs[0], m1.inputs[2])
            m2 = nt.nodes.new("ShaderNodeMixShader")
            m2.inputs["Fac"].default_value = 1.0 / 3.0
            nt.links.new(m1.outputs[0], m2.inputs[1])
            nt.links.new(nodes[1].outputs[0], m2.inputs[2])
            nt.links.new(m2.outputs[0], out.inputs["Surface"])
            log("Dispersión: simulada con 3 vidrios promediados")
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
    s = TEXT_WIDTH * TOTAL_LENGTH / w
    if h * s > TEXT_MAX_HEIGHT * CRYSTAL_HEIGHT:
        s = TEXT_MAX_HEIGHT * CRYSTAL_HEIGHT / h
        log("Texto limitado por TEXT_MAX_HEIGHT")
    for v in mesh.vertices:
        # Plano del texto: XY -> XZ, mirando hacia la cámara (-Y)
        x, y, z = (v.co.x - cx) * s, (v.co.y - cy) * s, v.co.z
        v.co = Vector((x, -z, y))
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
    # Solo se ve la letra por rayos casi de frente (a través de la cara frontal):
    # las imágenes de la letra en las aristas y facetas laterales, que dibujan el
    # contorno del cristal, se apagan. 0 = sin filtro.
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
    L = TOTAL_LENGTH
    # Principal: suave, desde arriba y un poco por delante
    add_area_light("Luz principal", KEY_LIGHT_POWER, KEY_LIGHT_SIZE, (0, -0.6, 3.0),
                   (0, 0, 0), size_y=KEY_LIGHT_SIZE * 0.5)
    # Contorno: detrás, arriba y abajo, y en los extremos
    add_area_light("Contorno arriba", RIM_LIGHT_POWER, RIM_LIGHT_SIZE * 3,
                   (0, 2.2, 1.4), (0, 0, 0.2), RIM_LIGHT_COLOR, size_y=RIM_LIGHT_SIZE * 0.4)
    add_area_light("Contorno abajo", RIM_LIGHT_POWER * 0.6, RIM_LIGHT_SIZE * 3,
                   (0, 2.2, -1.4), (0, 0, -0.2), RIM_LIGHT_COLOR, size_y=RIM_LIGHT_SIZE * 0.4)
    add_area_light("Contorno izquierda", RIM_LIGHT_POWER * 0.7, RIM_LIGHT_SIZE,
                   (-L * 0.75, 1.6, 0.6), (-L * 0.4, 0, 0), RIM_LIGHT_COLOR)
    add_area_light("Contorno derecha", RIM_LIGHT_POWER * 0.7, RIM_LIGHT_SIZE,
                   (L * 0.75, 1.6, 0.6), (L * 0.4, 0, 0), RIM_LIGHT_COLOR)


def setup_camera():
    cam_data = bpy.data.cameras.new("Camara")
    cam = bpy.data.objects.new("Camara", cam_data)
    bpy.context.collection.objects.link(cam)
    cam.rotation_euler = (math.pi / 2, 0, 0)    # mira hacia +Y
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
        log("Renderizando %dx%d (%d%%), %d muestras..."
            % (RES_X, RES_Y, RENDER_PERCENT, SAMPLES))
        bpy.ops.render.render(write_still=True)
        log("Listo: " + path)
    else:
        log("Escena armada (RENDER_AT_END = False).")


main()
