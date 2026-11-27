"""
lente_redvision.py — genera en Blender «El Lente», la pieza 3D del inicio de redvision.com.ar.

El isotipo de REDVISION (rombo gris, anillo negro, lente rojo con brillo blanco) convertido en
un instrumento óptico:

  MARCO        rombo de aluminio con la esquina derecha abierta ("sin límites")
  FRAGMENTO_n  tres piezas que siguen la esquina abierta hacia afuera
  BARRIL       cuerpo de la lente, negro, moleteado, con el lema grabado en el frente
  LENTE        vidrio rojo
  HOJA_01..08  diafragma de 8 hojas; cada hoja tiene su origen en el pivote (gira en Y local)
  BRILLO       el punto blanco del isotipo, emisivo

Se corre entero (borra la escena y la vuelve a armar), así cualquiera la regenera igual:
  blender --background --python blender/lente_redvision.py -- --export public/redvision-lente.glb
o desde la consola de Python de Blender con exec(open(ruta).read()).

Contrato con la web (public/redvision-lente.glb, ~80 KB con Draco):
  REDVISION_LENTE -> MARCO, FRAGMENTO_1..3, OJO
  OJO             -> BARRIL, LEMA, MONTURA, FONDO, LENTE, BRILLO, HOJA_01..08
  Mirada:     girar OJO (rotation.x / rotation.y en three.js); el marco queda quieto.
  Diafragma:  cada HOJA_n gira en su eje Z de glTF: rotation.z = -radians(angulo), con
              angulo entre ANGULO_ABIERTO (+16, radio libre 0.365) y ANGULO_CERRADO (-27, 0.06).
              Exportado en ANGULO_ABIERTO.
  LENTE usa alphaMode BLEND (vidrio teñido); FONDO emite rojo y es lo que se ve abierto.

Ejes: el isotipo vive en el plano XZ (X derecha, Z arriba) y mira hacia -Y. glTF lo pasa a
Y arriba, mirando hacia +Z, que es como lo espera three.js.
Escala: media diagonal del rombo = 1 m (267 px del logo oficial).
"""

import math
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

ROJO = (0.672, 0.010, 0.016)  # #D61922 en lineal
NEGRO = (0.012, 0.012, 0.013)
ALUMINIO = (0.36, 0.36, 0.37)  # aluminio satinado oscuro: se lee sobre fondo blanco (gris #BBB del logo)


# ----------------------------------------------------------------- utilidades
def limpiar():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for coleccion in (bpy.data.meshes, bpy.data.materials, bpy.data.curves, bpy.data.lights, bpy.data.cameras):
        for b in list(coleccion):
            if b.users == 0:
                coleccion.remove(b)


def objeto(nombre, bm, material=None, suave=True):
    malla = bpy.data.meshes.new(nombre)
    bm.to_mesh(malla)
    bm.free()
    if suave:
        malla.shade_smooth()
    o = bpy.data.objects.new(nombre, malla)
    bpy.context.scene.collection.objects.link(o)
    if material:
        o.data.materials.append(material)
    return o


def vacio(nombre, padre=None):
    o = bpy.data.objects.new(nombre, None)
    o.empty_display_type = "PLAIN_AXES"
    o.empty_display_size = 0.2
    bpy.context.scene.collection.objects.link(o)
    o.parent = padre
    return o


def biselar(o, ancho, segmentos=3, angulo=40):
    m = o.modifiers.new("Bisel", "BEVEL")
    m.width = ancho
    m.segments = segmentos
    m.limit_method = "ANGLE"
    m.angle_limit = math.radians(angulo)
    m.harden_normals = True
    o.modifiers.new("Normales", "WEIGHTED_NORMAL").keep_sharp = True
    return m


def a3d(x, z, y=0.0):
    """Punto del plano del isotipo (x, z) a 3D; y = profundidad (negativo = hacia el frente)."""
    return Vector((x, y, z))


# ----------------------------------------------------------------- materiales
def principled(nombre, color, metal, rugosidad, **extra):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    p.inputs["Base Color"].default_value = (*color, 1)
    p.inputs["Metallic"].default_value = metal
    p.inputs["Roughness"].default_value = rugosidad
    for clave, valor in extra.items():
        p.inputs[clave].default_value = valor
    return m


def mat_pulido():
    """Chaflanes del marco: el mismo aluminio, pulido a espejo."""
    return principled("AluminioPulido", (0.62, 0.62, 0.63), 1.0, 0.22)  # pulido fino: espejo dibuja filetes negros


def mat_rojo_acento():
    """La línea roja del canal del marco y el anillo del barril: pintura satinada #D61922."""
    return principled("RojoAcento", ROJO, 0.0, 0.32, **{"Coat Weight": 0.6, "Coat Roughness": 0.15})


def mat_metal_oscuro():
    """Moleteado y tornillos: metal pavonado."""
    return principled("MetalOscuro", (0.035, 0.035, 0.038), 1.0, 0.38)


def mat_aluminio():
    m = bpy.data.materials.new("Aluminio")
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    p.inputs["Base Color"].default_value = (*ALUMINIO, 1)
    p.inputs["Metallic"].default_value = 1.0
    p.inputs["Roughness"].default_value = 0.46  # satinado: gris cepillado, no espejo
    if "Anisotropic" in p.inputs:
        p.inputs["Anisotropic"].default_value = 0.6
    return m


def mat_negro():
    m = bpy.data.materials.new("Barril")
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    p.inputs["Base Color"].default_value = (0.004, 0.004, 0.005, 1)
    p.inputs["Metallic"].default_value = 0.0
    p.inputs["Roughness"].default_value = 0.42
    p.inputs["Coat Weight"].default_value = 0.25
    p.inputs["Coat Roughness"].default_value = 0.3
    return m


def mat_hojas():
    m = bpy.data.materials.new("Diafragma")
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    # Negro mate, como un diafragma real: si fuera metálico reflejaría el vidrio rojo y no se vería.
    p.inputs["Base Color"].default_value = (0.008, 0.008, 0.009, 1)
    p.inputs["Metallic"].default_value = 0.0
    p.inputs["Roughness"].default_value = 0.55
    p.inputs["Specular IOR Level"].default_value = 0.15
    return m


def mat_lente():
    """Vidrio rojo semitransparente (alfa, no transmisión): deja ver el diafragma detrás y en
    three.js no necesita el pase de transmisión, que es caro en el celular."""
    m = bpy.data.materials.new("LenteRojo")
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    p.inputs["Base Color"].default_value = (*ROJO, 1)
    p.inputs["Metallic"].default_value = 0.0
    p.inputs["Roughness"].default_value = 0.05
    p.inputs["Alpha"].default_value = 0.22
    # Recubrimiento antirreflejo: el violeta-verde que se ve en los lentes reales (KHR_materials_iridescence)
    if "Thin Film Thickness" in p.inputs:
        p.inputs["Thin Film Thickness"].default_value = 380.0
        p.inputs["Thin Film IOR"].default_value = 1.38
    p.inputs["Coat Weight"].default_value = 1.0
    p.inputs["Coat Roughness"].default_value = 0.03
    m.surface_render_method = "BLENDED"
    m.use_backface_culling = True
    return m


def mat_fondo():
    """Lo que se ve por la apertura: el rojo del isotipo, que brilla desde adentro. Con el
    diafragma abierto el ojo es rojo; al cerrarse, las hojas negras lo tapan."""
    m = bpy.data.materials.new("Sensor")
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    p.inputs["Base Color"].default_value = (*ROJO, 1)
    p.inputs["Emission Color"].default_value = (*ROJO, 1)
    p.inputs["Emission Strength"].default_value = 0.9
    p.inputs["Roughness"].default_value = 0.5
    return m


def mat_brillo():
    m = bpy.data.materials.new("Brillo")
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    p.inputs["Base Color"].default_value = (1, 1, 1, 1)
    p.inputs["Emission Color"].default_value = (1, 1, 1, 1)
    p.inputs["Emission Strength"].default_value = 4.0
    p.inputs["Roughness"].default_value = 0.2
    return m


# ----------------------------------------------------------------- marco
def contorno_rombo(a, r, abertura=34, pasos=10):
    """Línea media del rombo (cuadrado de semilado a, esquinas de radio r, girado 45°),
    abierta solo en la punta de la esquina derecha (abertura en grados de esa curva).
    Devuelve puntos (x, z) en orden antihorario."""
    rot = math.radians(45)

    def girar(x, y):
        return (x * math.cos(rot) - y * math.sin(rot), x * math.sin(rot) + y * math.cos(rot))

    def arco(cx, cy, desde, hasta):
        n = max(2, round(pasos * abs(hasta - desde) / 90))
        return [(cx + r * math.cos(math.radians(desde + (hasta - desde) * i / n)),
                 cy + r * math.sin(math.radians(desde + (hasta - desde) * i / n))) for i in range(n + 1)]

    # La esquina (a, -a) del cuadrado sin girar queda a la derecha (+X) después de girar 45°;
    # su punta está a -45°. Se recorre desde ahí en sentido antihorario y se deja abierta la punta.
    media = abertura / 2
    pts = arco(a - r, -a + r, -45 + media, 0)
    for (cx, cy), inicio in [((a - r, a - r), 0), ((-a + r, a - r), 90), ((-a + r, -a + r), 180)]:
        pts += arco(cx, cy, inicio, inicio + 90)
    pts += arco(a - r, -a + r, 270, 315 - media)
    return [girar(x, y) for x, y in pts]


def barrido_perfil(pts, perfil, escala=1.0):
    """Barre un perfil cerrado por una polilínea abierta del plano del isotipo.
    perfil: [(u, v, material)] con u = desplazamiento hacia afuera de la curva y v = profundidad
    (negativo = frente). El material de cada cara es el del punto donde empieza su tramo."""
    bm = bmesh.new()
    anillos = []
    for i, (x, z) in enumerate(pts):
        a = Vector(pts[max(i - 1, 0)])
        b = Vector(pts[min(i + 1, len(pts) - 1)])
        t = (b - a).normalized()
        n = Vector((-t.y, t.x))  # normal hacia afuera (recorrido antihorario)
        o = Vector((x, z))
        anillos.append([bm.verts.new(a3d(*(o + n * (u * escala)), v * escala)) for u, v, _ in perfil])
    m = len(perfil)
    for r1, r2 in zip(anillos, anillos[1:]):
        for k in range(m):
            f = bm.faces.new((r1[k], r2[k], r2[(k + 1) % m], r1[(k + 1) % m]))
            f.material_index = perfil[k][2]
    for cara in (bm.faces.new(list(reversed(anillos[0]))), bm.faces.new(anillos[-1])):
        cara.material_index = 0
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def perfil_marco(w=0.05, d=0.06, c=0.013, g=0.009, gd=0.007):
    """Corte del marco: caras satinadas (0), chaflanes pulidos (1) y un canal en el frente
    con la línea roja (2). Recorrido en sentido horario mirando el corte."""
    return [
        (w, -d + c, 0), (w, d - c, 1), (w - c, d, 0), (-w + c, d, 1), (-w, d - c, 0), (-w, -d + c, 1),
        (-w + c, -d, 0), (-g, -d, 2), (-g, -d + gd, 2), (g, -d + gd, 2), (g, -d, 0), (w - c, -d, 1),
    ]


def con_aristas(o, angulo=32):
    """Sombreado suave con aristas vivas donde el ángulo supera el límite (glTF las respeta)."""
    o.data.shade_smooth()
    o.data.set_sharp_from_angle(angle=math.radians(angulo))
    return o


def punta(r, pierna, pasos=8):
    """Esquina redondeada del rombo con su vértice hacia +X, en el origen."""
    pts = [(0.0, r + pierna)]
    for i in range(pasos + 1):
        t = math.radians(-90 * i / pasos)
        pts.append((-r + r * math.cos(t), r + r * math.sin(t)))
    pts.append((-r - pierna, 0.0))
    rot = math.radians(45)
    pts = [(x * math.cos(rot) - y * math.sin(rot), x * math.sin(rot) + y * math.cos(rot)) for x, y in pts]
    return [(x + 0.414 * r, y) for x, y in pts]  # vértice exterior en x = 0


def crear_marco(satinado, pulido, rojo):
    pts = contorno_rombo(a=0.655, r=0.17)
    marco = objeto("MARCO", barrido_perfil(pts, perfil_marco()), None, suave=False)
    for mat in (satinado, pulido, rojo):
        marco.data.materials.append(mat)
    con_aristas(marco)
    # Fragmentos: la punta que falta del rombo escapa hacia afuera en tres puntas cada vez más chicas.
    fragmentos = []
    for i, (vertice, escala) in enumerate([(1.08, 0.62), (1.23, 0.45), (1.35, 0.31)], start=1):
        pts_p = [(x + vertice, z) for x, z in punta(0.12 * escala, 0.24 * escala)]
        f = objeto(f"FRAGMENTO_{i}", barrido_perfil(pts_p, perfil_marco(), escala=escala), None, suave=False)
        for mat in (satinado, pulido, rojo):
            f.data.materials.append(mat)
        con_aristas(f)
        # origen en el centro de la pieza (la web la mueve y la hace flotar)
        centro = sum((v.co for v in f.data.vertices), Vector()) / len(f.data.vertices)
        f.data.transform(Matrix.Translation(-centro))
        f.location = centro
        fragmentos.append(f)
    return marco, fragmentos


# ----------------------------------------------------------------- barril
def revolucion(nombre, perfil, material, lados=144, cerrado=True):
    """Sólido de revolución alrededor del eje Y (el eje óptico). perfil: [(radio, y)]."""
    bm = bmesh.new()
    anillos = []
    for k in range(lados):
        t = 2 * math.pi * k / lados
        anillos.append([bm.verts.new((r * math.cos(t), y, r * math.sin(t))) for r, y in perfil])
    n = len(perfil)
    tramos = n if cerrado else n - 1
    for k in range(lados):
        a, b = anillos[k], anillos[(k + 1) % lados]
        for j in range(tramos):
            bm.faces.new((a[j], b[j], b[(j + 1) % n], a[(j + 1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = objeto(nombre, bm, material, suave=False)
    return con_aristas(o, 30)


def crear_barril(negro, rojo, metal):
    """Cuerpo de lente escalonado: aro trasero, banda moleteada, anillo rojo de acento, hombro
    frontal (donde va el lema) y bisel interno que baja hasta el vidrio."""
    perfil = [
        (0.45, 0.07), (0.53, 0.07), (0.545, 0.055), (0.545, 0.032), (0.562, 0.028),
        (0.562, -0.092), (0.558, -0.096), (0.558, -0.124), (0.566, -0.128), (0.566, -0.184),
        (0.551, -0.20), (0.472, -0.20), (0.466, -0.194), (0.466, -0.172), (0.456, -0.164),
        (0.452, -0.12), (0.45, -0.10),
    ]
    barril = revolucion("BARRIL", perfil, negro)
    # Anillo rojo: el acento de marca, como el aro de los lentes profesionales.
    anillo = revolucion("ANILLO_ROJO", [(0.556, -0.098), (0.571, -0.101), (0.571, -0.121), (0.556, -0.123)], rojo)
    # Moleteado real: 160 estrías en la banda de agarre.
    bm = bmesh.new()
    estrias, r_base, r_cresta = 160, 0.561, 0.574
    y_a, y_b = 0.024, -0.088
    filas = []
    for k in range(estrias * 2):
        t = math.pi * k / estrias
        r = r_cresta if k % 2 else r_base
        filas.append((bm.verts.new((r * math.cos(t), y_a, r * math.sin(t))), bm.verts.new((r * math.cos(t), y_b, r * math.sin(t)))))
    for k in range(len(filas)):
        (a1, a2), (b1, b2) = filas[k], filas[(k + 1) % len(filas)]
        bm.faces.new((a1, b1, b2, a2))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    molet = objeto("MOLETEADO", bm, metal, suave=False)
    # Cuatro tornillos en la montura interna, a 45°.
    tornillos = []
    for k in range(4):
        t = math.radians(45 + 90 * k)
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=0.013, radius2=0.011, depth=0.006)
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(90), 3, "X"))
        # ranura del destornillador
        for v in bm.verts:
            if v.co.y < -0.002 and abs(v.co.x) < 0.0018:
                v.co.y += 0.002
        tor = objeto(f"TORNILLO_{k + 1}", bm, metal)
        tor.location = (0.41 * math.cos(t), Y_MONTURA - 0.008, 0.41 * math.sin(t))
        tornillos.append(tor)
    return barril, anillo, molet, tornillos


# ----------------------------------------------------------------- óptica
# Profundidades (y; más negativo = más al frente)
R_LENTE = 0.36          # el círculo rojo del logo (97 px / 267)
Y_LENTE_BASE = -0.095
SAGITA = 0.06
Y_MONTURA = -0.09
Y_HOJAS = -0.07
Y_FONDO = -0.02
# Ángulo de las hojas (grados, Y local) -> radio libre, medido en Blender:
#   +16 -> 0.365 (abierto: las hojas quedan detrás de la montura y el ojo es redondo como el logo)
#   +8 -> 0.316   0 -> 0.261   -10 -> 0.189   -20 -> 0.114   -25 -> 0.076   -30 -> 0.040
ANGULO_ABIERTO = 16
ANGULO_CERRADO = -27


def anillo_plano(nombre, r_int, r_ext, y, material, lados=128, fondo=0.01):
    bm = bmesh.new()
    perfil = [(r_int, y - fondo / 2), (r_ext, y - fondo / 2), (r_ext, y + fondo / 2), (r_int, y + fondo / 2)]
    anillos = []
    for k in range(lados):
        t = 2 * math.pi * k / lados
        anillos.append([bm.verts.new((r * math.cos(t), yy, r * math.sin(t))) for r, yy in perfil])
    for k in range(lados):
        a, b = anillos[k], anillos[(k + 1) % lados]
        for j in range(4):
            bm.faces.new((a[j], b[j], b[(j + 1) % 4], a[(j + 1) % 4]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return objeto(nombre, bm, material)


def crear_lente(material, nombre="LENTE", radio=None, base=None, sagita=None):
    """Casquete esférico: base plana de radio R_LENTE, frente abombado (sagita SAGITA)."""
    R_LENTE_, Y_BASE_, SAG_ = radio or R_LENTE, base if base is not None else Y_LENTE_BASE, sagita or SAGITA
    rs = (R_LENTE_ ** 2 + SAG_ ** 2) / (2 * SAG_)
    anillos, lados = 24, 96
    bm = bmesh.new()
    apice = bm.verts.new((0, Y_BASE_ - SAG_, 0))
    filas = []
    for i in range(1, anillos + 1):
        r = R_LENTE_ * i / anillos
        y = Y_BASE_ - SAG_ + (rs - math.sqrt(rs * rs - r * r))
        filas.append([bm.verts.new((r * math.cos(2 * math.pi * k / lados), y, r * math.sin(2 * math.pi * k / lados))) for k in range(lados)])
    for k in range(lados):
        bm.faces.new((apice, filas[0][k], filas[0][(k + 1) % lados]))
    for f1, f2 in zip(filas, filas[1:]):
        for k in range(lados):
            bm.faces.new((f1[k], f2[k], f2[(k + 1) % lados], f1[(k + 1) % lados]))
    # Una sola cara (sin base): dos capas de vidrio teñido taparían el diafragma.
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return objeto(nombre, bm, material)


def y_lente(x, z):
    rs = (R_LENTE ** 2 + SAGITA ** 2) / (2 * SAGITA)
    return Y_LENTE_BASE - SAGITA + (rs - math.sqrt(rs * rs - (x * x + z * z)))


def crear_brillo(material):
    """El punto blanco del isotipo: (45 px, 29 px) del centro, radio 22 px."""
    cx, cz, r = 0.17, 0.11, 0.075
    bm = bmesh.new()
    centro = bm.verts.new(a3d(cx, cz, y_lente(cx, cz) - 0.004))
    borde = []
    for k in range(48):
        t = 2 * math.pi * k / 48
        x, z = cx + r * math.cos(t), cz + r * math.sin(t)
        borde.append(bm.verts.new(a3d(x, z, y_lente(x, z) - 0.004)))
    for k in range(48):
        bm.faces.new((centro, borde[(k + 1) % 48], borde[k]))
    return objeto("BRILLO", bm, material)


def crear_diafragma(material, hojas=8):
    """Ocho hojas en media luna. El origen de cada hoja es su pivote (sobre el radio exterior);
    girarla en su Y local la mete hacia el centro y cierra la apertura."""
    r_ext, arco, ancho = 0.43, 140.0, 0.165
    objetos = []
    for i in range(hojas):
        theta = 360.0 * i / hojas
        pivote = Vector((r_ext * math.cos(math.radians(theta)), r_ext * math.sin(math.radians(theta))))
        bm = bmesh.new()
        n = 24
        fuera, dentro = [], []
        for j in range(n + 1):
            s = j / n
            phi = math.radians(theta + arco * s)
            r_in = r_ext - ancho * math.sin(math.pi * s) ** 0.8 - 0.004
            y = Y_HOJAS - 0.0016 * i
            fuera.append(bm.verts.new(a3d(r_ext * math.cos(phi) - pivote.x, r_ext * math.sin(phi) - pivote.y, y)))
            dentro.append(bm.verts.new(a3d(r_in * math.cos(phi) - pivote.x, r_in * math.sin(phi) - pivote.y, y)))
        for j in range(n):
            bm.faces.new((fuera[j], fuera[j + 1], dentro[j + 1], dentro[j]))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.003)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        h = objeto(f"HOJA_{i + 1:02d}", bm, material, suave=False)
        h.location = a3d(pivote.x, pivote.y)
        objetos.append(h)
    return objetos


def abrir_diafragma(hojas, angulo_grados):
    """Gira cada hoja en su Y local (la web hace lo mismo). Negativo cierra.
    Medido: ver ANGULO_ABIERTO y ANGULO_CERRADO."""
    for h in hojas:
        h.rotation_euler = (0, math.radians(angulo_grados), 0)


def crear_lema(material):
    """«TECNOLOGÍA SIN LÍMITES · REDVISION ·» en relieve sobre el frente del barril."""
    texto = "TECNOLOGÍA SIN LÍMITES  ·  REDVISION  ·  "
    cu = bpy.data.curves.new("Lema", "FONT")
    cu.body = texto
    cu.size = 0.040
    cu.extrude = 0.0025
    cu.space_character = 1.15
    cu.align_x = "LEFT"
    tmp = bpy.data.objects.new("_lema_tmp", cu)
    bpy.context.scene.collection.objects.link(tmp)
    dg = bpy.context.evaluated_depsgraph_get()
    malla = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp, do_unlink=True)
    bpy.data.curves.remove(cu)
    largo = max(v.co.x for v in malla.vertices)
    tope = max(v.co.y for v in malla.vertices)
    r_medio = 0.507
    escala = (2 * math.pi * r_medio * 0.985) / largo  # que dé una vuelta completa
    alto_letra = 0.040  # entra en la cara frontal del barril (0.465 a 0.55)
    y_frente = -0.20
    for v in malla.vertices:
        x, alto, prof = v.co.x * escala, v.co.y / tope * alto_letra, v.co.z
        ang = math.pi / 2 - x / r_medio  # arranca arriba y va en sentido horario mirando de frente
        r = r_medio - alto_letra / 2 + alto
        v.co = Vector((r * math.cos(ang), y_frente - prof - 0.0005, r * math.sin(ang)))
    malla.update()
    o = bpy.data.objects.new("LEMA", malla)
    bpy.context.scene.collection.objects.link(o)
    o.data.materials.clear()
    o.data.materials.append(material)
    return o


# ----------------------------------------------------------------- estudio (solo para revisar; no se exporta)
def estudio():
    esc = bpy.context.scene
    cam_data = bpy.data.cameras.new("Camara")
    cam_data.lens = 70
    cam = bpy.data.objects.new("_CAMARA", cam_data)
    esc.collection.objects.link(cam)
    cam.location = (0.35, -6.2, 0.25)
    cam.rotation_euler = (math.radians(88), 0, math.radians(3.2))
    esc.camera = cam
    for nombre, loc, energia, tam, color in [
        ("_LUZ_CLAVE", (-2.5, -3.0, 2.8), 900, 2.5, (1, 0.97, 0.94)),
        ("_LUZ_RELLENO", (3.0, -2.5, -0.5), 250, 3.0, (0.92, 0.95, 1)),
        ("_LUZ_CONTRA", (0.5, 3.0, 2.5), 700, 1.5, (1, 1, 1)),
    ]:
        ld = bpy.data.lights.new(nombre, "AREA")
        ld.energy, ld.size, ld.color = energia, tam, color
        lo = bpy.data.objects.new(nombre, ld)
        esc.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    # Softboxes: planos emisivos grandes, invisibles para la cámara, que el metal refleja.
    for nombre, loc, rot, tam, fuerza in [
        ("_SOFTBOX_ARRIBA", (-1.2, -3.2, 3.2), (math.radians(-55), 0, math.radians(-15)), (5.0, 1.6), 9.0),
        ("_SOFTBOX_IZQ", (-3.6, -2.0, 0.2), (math.radians(90), 0, math.radians(-62)), (1.4, 4.5), 6.0),
        ("_SOFTBOX_DER", (3.4, -1.6, -0.4), (math.radians(90), 0, math.radians(60)), (1.0, 4.0), 4.0),
        # detrás de la cámara: es lo que refleja el frente plano del marco
        ("_SOFTBOX_FRENTE", (-0.8, -11.0, 2.2), (math.radians(-80), 0, 0), (9.0, 4.0), 2.2),
    ]:
        bpy.ops.mesh.primitive_plane_add(size=1, location=loc, rotation=rot)
        sb = bpy.context.active_object
        sb.name = nombre
        sb.scale = (tam[0], tam[1], 1)
        em = bpy.data.materials.new(nombre)
        em.use_nodes = True
        nt = em.node_tree
        for n in list(nt.nodes):
            nt.nodes.remove(n)
        e = nt.nodes.new("ShaderNodeEmission")
        e.inputs["Strength"].default_value = fuerza
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        nt.links.new(e.outputs[0], out.inputs[0])
        sb.data.materials.append(em)
        sb.visible_camera = False
    mundo = esc.world or bpy.data.worlds.new("Mundo")
    esc.world = mundo
    mundo.use_nodes = True
    fondo = next(n for n in mundo.node_tree.nodes if n.type == "BACKGROUND")
    fondo.inputs["Color"].default_value = (0.04, 0.04, 0.045, 1)
    fondo.inputs["Strength"].default_value = 1.0
    esc.render.resolution_x, esc.render.resolution_y = 1280, 900
    esc.view_settings.view_transform = "Standard"  # colores de marca exactos, como en la web


def revisar(ruta, ancho=1280, alto=900):
    esc = bpy.context.scene
    esc.render.engine = "CYCLES"
    esc.cycles.samples = 48
    esc.cycles.use_denoising = True
    esc.render.resolution_x, esc.render.resolution_y = ancho, alto
    esc.render.image_settings.file_format = "PNG"
    esc.render.filepath = ruta
    bpy.ops.render.render(write_still=True)


def construir():
    limpiar()
    alu = mat_aluminio()
    negro = mat_negro()
    pulido = mat_pulido()
    rojo = mat_rojo_acento()
    metal = mat_metal_oscuro()
    lente = mat_lente()
    raiz = vacio("REDVISION_LENTE")
    ojo = vacio("OJO", raiz)  # la web lo gira para que el lente siga el cursor
    marco, fragmentos = crear_marco(alu, pulido, rojo)
    for o in (marco, *fragmentos):
        o.parent = raiz
    barril, anillo, molet, tornillos = crear_barril(negro, rojo, metal)
    partes = [
        barril, anillo, molet, *tornillos,
        crear_lema(alu),  # satinado: pulido refleja desparejo letra por letra
        anillo_plano("MONTURA", R_LENTE - 0.005, 0.455, Y_MONTURA, metal),
        anillo_plano("FONDO", 0.0, 0.455, Y_FONDO, mat_fondo()),
        crear_lente(lente),
        # segundo elemento, más chico y adentro: da profundidad al vidrio
        crear_lente(lente, "LENTE_INTERNA", radio=0.30, base=-0.03, sagita=0.025),
        crear_brillo(mat_brillo()),
    ]
    hojas = crear_diafragma(mat_hojas())
    for o in (*partes, *hojas):
        o.parent = ojo
    abrir_diafragma(hojas, ANGULO_ABIERTO)
    return {"raiz": raiz, "ojo": ojo, "hojas": hojas}


def exportar(ruta):
    """GLB con Draco, solo la pieza (lo que empieza con «_» es del estudio y no viaja)."""
    bpy.ops.object.select_all(action="DESELECT")
    for o in bpy.data.objects:
        if not o.name.startswith("_"):
            o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=ruta,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_cameras=False,
        export_lights=False,
        export_animations=False,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=7,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
    )


if __name__ == "__main__":
    construir()
    if "--export" in sys.argv:
        exportar(sys.argv[sys.argv.index("--export") + 1])
