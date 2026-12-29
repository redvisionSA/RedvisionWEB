"""
Genera el sello «HIK Tech Ambassador» como logo vectorial puro (todo en trazos, sin texto),
en plateado (el de REDVISION; el dorado es de Control Red), dos versiones: plata (placa plateada, letras negras) y plata-negro (placa negra, letras plateadas).

Uso: python logo_ambassador.py <carpeta_fuentes> <hikvision.svg> <carpeta_salida>
"""
import re
import sys

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

FUENTES, HIK_SVG, SALIDA = sys.argv[1], sys.argv[2], sys.argv[3]
F600 = TTFont(f'{FUENTES}/Montserrat-600.ttf')
F700 = TTFont(f'{FUENTES}/Montserrat-700.ttf')


def glifo(fuente, ch):
    return fuente.getBestCmap()[ord(ch)]


def kern(fuente, a, b):
    """Kerning por pares del GPOS (formato 1 y 2); 0 si no hay."""
    if 'GPOS' not in fuente:
        return 0
    ga, gb = glifo(fuente, a), glifo(fuente, b)
    for lookup in fuente['GPOS'].table.LookupList.Lookup:
        if lookup.LookupType not in (2, 9):
            continue
        for st in lookup.SubTable:
            if lookup.LookupType == 9:
                st = st.ExtSubTable
            if st.Format == 1:
                if ga in st.Coverage.glyphs:
                    ps = st.PairSet[st.Coverage.glyphs.index(ga)]
                    for pv in ps.PairValueRecord:
                        if pv.SecondGlyph == gb and pv.Value1 and getattr(pv.Value1, 'XAdvance', 0):
                            return pv.Value1.XAdvance
            elif st.Format == 2:
                if ga in st.Coverage.glyphs:
                    c1 = st.ClassDef1.classDefs.get(ga, 0)
                    c2 = st.ClassDef2.classDefs.get(gb, 0)
                    v = st.Class1Record[c1].Class2Record[c2].Value1
                    if v and getattr(v, 'XAdvance', 0):
                        return v.XAdvance
    return 0


def texto(fuente, cadena, x0, base, cuerpo, espaciado=0.0, saltear=()):
    """Devuelve (paths, posiciones x de origen de cada letra, ancho)."""
    upm = fuente['head'].unitsPerEm
    esc = cuerpo / upm
    gs = fuente.getGlyphSet()
    hmtx = fuente['hmtx']
    x = x0
    paths, xs = [], []
    for i, ch in enumerate(cadena):
        g = glifo(fuente, ch)
        xs.append(x)
        if i not in saltear:
            pen = SVGPathPen(gs)
            gs[g].draw(TransformPen(pen, (esc, 0, 0, -esc, x, base)))
            paths.append(pen.getCommands())
        x += hmtx[g][0] * esc + espaciado
        if i + 1 < len(cadena):
            x += kern(fuente, ch, cadena[i + 1]) * esc
    return paths, xs, x


def caja_tinta(fuente, ch, cuerpo):
    """(izq, arriba, der, abajo) de la tinta de una letra, relativo a su origen y la base."""
    from fontTools.pens.boundsPen import BoundsPen
    gs = fuente.getGlyphSet()
    bp = BoundsPen(gs)
    gs[glifo(fuente, ch)].draw(bp)
    x0, y0, x1, y1 = bp.bounds
    e = cuerpo / fuente['head'].unitsPerEm
    return x0 * e, y1 * e, x1 * e, -y0 * e


# ---------------------------------------------------------------- medidas
CUERPO_AMB, BASE_AMB = 40, 78
CUERPO_TECH, BASE_TECH = 36, 32.7

amb_paths, amb_x, amb_fin = texto(F700, 'Ambassador', 2, BASE_AMB, CUERPO_AMB, saltear=(3,))

# «a» objetivo: el anillo con el alto exacto de la tinta de la «o» (arriba y abajo, con su
# sobrepaso: en un logo vectorial no hay redondeo a píxeles), el trazo del peso visual de la «o»,
# y el palo plano del alto x a la base, como el de la «d».
oi, oa, od, ob = caja_tinta(F700, 'o', CUERPO_AMB)
xa_i, xa_a, xa_d, xa_b = caja_tinta(F700, 'x', CUERPO_AMB)
R_EXT = (oa + ob) / 2
TRAZO = CUERPO_AMB * 0.135
PALO = CUERPO_AMB * 0.15
cx = amb_x[3] + oi + R_EXT
cy = BASE_AMB + ob - R_EXT
r = R_EXT - TRAZO / 2
alto_x = xa_a  # alto x real (tinta de la «x»)
palo_x = cx + R_EXT + CUERPO_AMB * 0.0125 - PALO

# línea 1: pastilla HIK + TECH, arrancando sobre la «m»
sangria = amb_x[1] - 2
tech_paths, tech_x, tech_fin = texto(F600, 'TECH', sangria + 83, BASE_TECH, CUERPO_TECH, espaciado=0.5)

ANCHO = max(amb_fin, tech_fin) + 4

# letras HIK del wordmark oficial (path de las letras de hikvision.svg), recortadas a H-I-K
hik_svg = open(HIK_SVG, encoding='utf-8').read()
hik_d = re.findall(r'<path[^>]* d="([^"]+)"', hik_svg)[1]
vb_x, vb_y, vb_w, vb_h = 6.6, -0.6, 49.4, 21.17
caja_w, caja_h = 60, 25
s_hik = min(caja_w / vb_w, caja_h / vb_h)
hx = sangria + 9 + (caja_w - vb_w * s_hik) / 2 - vb_x * s_hik
hy = 7.5 + (caja_h - vb_h * s_hik) / 2 - vb_y * s_hik

# placa
PAD_IZQ, PAD_DER, PAD_V = 13, 15, 11
X0, Y0 = -PAD_IZQ, -PAD_V
W, H = ANCHO + PAD_IZQ + PAD_DER, 86 + 2 * PAD_V
RX = 22


def logo(version):
    claro = version == 'plata'
    defs = f'''<defs>
<linearGradient id="placa" x1="0" y1="0" x2="1" y2="1">{
    '<stop offset="0" stop-color="#a4a8b0"/><stop offset=".38" stop-color="#e3e5e9"/><stop offset=".58" stop-color="#bfc3ca"/><stop offset=".78" stop-color="#eceef1"/><stop offset="1" stop-color="#abafb7"/>'
    if claro else
    '<stop offset="0" stop-color="#1c1c20"/><stop offset="1" stop-color="#0a0a0c"/>'}</linearGradient>
<linearGradient id="metal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f5f7"/><stop offset=".45" stop-color="#cfd2d8"/><stop offset=".6" stop-color="#a9adb6"/><stop offset="1" stop-color="#e2e4e8"/></linearGradient>
<linearGradient id="plata" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#e6e6ea"/><stop offset="1" stop-color="#cbcbd1"/></linearGradient>
</defs>'''
    tinta = '#17150f'
    c_pastilla = 'url(#plata)' if claro else 'url(#metal)'
    c_tech = tinta if claro else 'url(#plata)'
    c_amb = tinta if claro else 'url(#metal)'
    borde = 'rgba(72,76,86,.6)' if claro else 'rgba(205,209,217,.65)'
    partes = [
        f'<rect x="{X0 + 1:.2f}" y="{Y0 + 1:.2f}" width="{W - 2:.2f}" height="{H - 2:.2f}" rx="{RX}" fill="url(#placa)" stroke="{borde}" stroke-width="2"/>',
        f'<rect x="{sangria:.2f}" y="4" width="78" height="32" rx="16" fill="{c_pastilla}"/>',
        f'<path transform="translate({hx:.3f} {hy:.3f}) scale({s_hik:.5f})" fill="{tinta}" d="{hik_d}"/>',
        f'<path fill="{c_tech}" d="{" ".join(tech_paths)}"/>',
        f'<path fill="{c_amb}" d="{" ".join(amb_paths)}"/>',
        f'<circle cx="{cx:.3f}" cy="{cy:.3f}" r="{r:.3f}" fill="none" stroke="{c_amb}" stroke-width="{TRAZO:.3f}"/>',
        f'<circle cx="{cx:.3f}" cy="{cy:.3f}" r="{r * 0.46:.3f}" fill="none" stroke="{c_amb}" stroke-width="{TRAZO * 0.22:.3f}"/>',
        f'<circle cx="{cx:.3f}" cy="{cy:.3f}" r="{r * 0.14:.3f}" fill="{c_amb}"/>',
        f'<rect x="{palo_x:.3f}" y="{BASE_AMB - alto_x:.3f}" width="{PALO:.3f}" height="{alto_x:.3f}" fill="{c_amb}"/>',
    ]
    titulo = 'HIK Tech Ambassador'
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{X0} {Y0} {W:.2f} {H}" role="img" aria-label="{titulo}">'
            f'<title>{titulo}</title>{defs}' + ''.join(partes) + '</svg>\n')


for v in ('plata', 'plata-negro'):
    open(f'{SALIDA}/hik-tech-ambassador-{v}.svg', 'w', encoding='utf-8').write(logo(v))
print(f'ancho {W:.1f} x alto {H}; anillo {cy - R_EXT:.3f}..{cy + R_EXT:.3f}; s/o tinta {BASE_AMB - oa:.3f}..{BASE_AMB + ob:.3f}; palo {BASE_AMB - alto_x:.3f}..{BASE_AMB}')
