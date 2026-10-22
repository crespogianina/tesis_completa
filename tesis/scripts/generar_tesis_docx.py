#!/usr/bin/env python3
"""Arma el Word de la tesis a partir de los capítulos en Markdown de tesis/documento/.

El texto se edita en los .md (un archivo por capítulo, en orden por nombre) y este script genera el .docx con
el formato de entrega: carátula, índice automático, encabezado de la facultad, número de página, títulos con
estilos de Word (para que el índice los tome), tablas y figuras con número y título en formato APA.

Markdown admitido (lo justo para la tesis):
  # Título de capítulo (empieza en página nueva)    ## Sección    ### Subsección
  párrafos separados por una línea vacía; **negrita** y *cursiva* dentro del texto; _párrafo en cursiva_
  - viñeta    1. lista numerada
  **Tabla N** + línea siguiente con el título en cursiva, y después la tabla con | celdas |
  **Figura N** + título en cursiva + ![texto alternativo](ruta relativa a tesis/) para insertar la imagen
  _Nota._ ... debajo de una tabla o figura
  > texto: comentario para el equipo; NO va al Word (sirve para dejar pendientes en el .md)
Uso:
  python scripts/generar_tesis_docx.py [salida.docx]
Por defecto escribe ../documentos/Tesis_MarketFlow.docx (fuera del repo). Al abrirlo, Word pregunta si
actualiza los campos: aceptar, así se completa el índice con los números de página.
"""
import pathlib, re, sys
from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

RAIZ = pathlib.Path(__file__).resolve().parent.parent          # tesis/
FUENTES = RAIZ / 'documento'
SALIDA = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else RAIZ.parent / 'documentos' / 'Tesis_MarketFlow.docx'

LETRA = 'Times New Roman'
TAM = 12            # cuerpo
INTERLINEADO = 1.5
ENCABEZADO = 'UTN – Facultad Regional Mendoza'

CARATULA = {
    'institucion': ['UTN – Facultad Regional Mendoza', 'Universidad Tecnológica Nacional', 'Facultad Regional Mendoza'],
    'carrera': 'Tecnicatura Universitaria en Programación',
    'titulo': 'Sistema de gestión, validación, cualificación y seguimiento automatizado de leads inmobiliarios '
              'mediante inteligencia artificial y orquestación de flujos',
    'tipo': 'Trabajo Final de Carrera',
    'autores': ['Crespo, Gianina', 'Gómez, Juan Pablo', 'Trubiano, Constanza'],
    'director': 'Cortez, Alberto',
    'lugar': 'Mendoza, Argentina',
    'anio': '2026',
}


# ---------- utilidades de formato ----------

def fuente(run, tam=None, negrita=None, cursiva=None):
    run.font.name = LETRA
    run._element.rPr.rFonts.set(qn('w:eastAsia'), LETRA)
    if tam: run.font.size = Pt(tam)
    if negrita is not None: run.bold = negrita
    if cursiva is not None: run.italic = cursiva
    return run


def texto_con_formato(par, texto, tam=None, negrita=False, cursiva=False):
    """Agrega texto con **negrita**, *cursiva* y `código` en línea."""
    for trozo in re.split(r'(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)', texto):
        if not trozo: continue
        if trozo.startswith('`'):
            r = fuente(par.add_run(trozo[1:-1]), (tam or TAM) - 1, negrita, cursiva)
            r.font.name = 'Courier New'
            r._element.rPr.rFonts.set(qn('w:hAnsi'), 'Courier New')
        elif trozo.startswith('**'):
            fuente(par.add_run(trozo[2:-2]), tam, True, cursiva)
        elif trozo.startswith('*'):
            fuente(par.add_run(trozo[1:-1]), tam, negrita, True)
        else:
            fuente(par.add_run(trozo), tam, negrita, cursiva)


def campo(par, instruccion):
    """Inserta un campo de Word (PAGE, TOC...)."""
    r = par.add_run()
    for tipo, txt in (('begin', None), (None, instruccion), ('separate', None), (None, ''), ('end', None)):
        if tipo:
            e = OxmlElement('w:fldChar'); e.set(qn('w:fldCharType'), tipo)
            if tipo == 'begin': e.set(qn('w:dirty'), 'true')
        else:
            e = OxmlElement('w:instrText' if txt else 'w:t'); e.set(qn('xml:space'), 'preserve'); e.text = txt
        r._r.append(e)
    return r


def borde_inferior(celda_o_par, lado='bottom', tam=8):
    tcPr = celda_o_par._tc.get_or_add_tcPr()
    bordes = tcPr.find(qn('w:tcBorders'))
    if bordes is None:
        bordes = OxmlElement('w:tcBorders'); tcPr.append(bordes)
    b = OxmlElement(f'w:{lado}')
    b.set(qn('w:val'), 'single'); b.set(qn('w:sz'), str(tam)); b.set(qn('w:color'), '000000')
    bordes.append(b)


def sin_bordes(tabla):
    tblPr = tabla._tbl.tblPr
    b = OxmlElement('w:tblBorders')
    for lado in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'):
        e = OxmlElement(f'w:{lado}'); e.set(qn('w:val'), 'nil'); b.append(e)
    tblPr.append(b)


def repetir_encabezado(fila):
    trPr = fila._tr.get_or_add_trPr()
    e = OxmlElement('w:tblHeader'); e.set(qn('w:val'), 'true'); trPr.append(e)
    e = OxmlElement('w:cantSplit'); e.set(qn('w:val'), 'true'); trPr.append(e)


# ---------- documento ----------

def preparar_estilos(doc):
    st = doc.styles['Normal']
    st.font.name = LETRA; st.font.size = Pt(TAM)
    st.element.rPr.rFonts.set(qn('w:eastAsia'), LETRA)
    pf = st.paragraph_format
    pf.line_spacing = INTERLINEADO; pf.space_after = Pt(6); pf.space_before = Pt(0)
    for nombre, tam, antes in (('Heading 1', 16, 0), ('Heading 2', 14, 12), ('Heading 3', 12, 10)):
        h = doc.styles[nombre]
        h.font.name = LETRA; h.font.size = Pt(tam); h.font.bold = True; h.font.italic = False
        h.font.color.rgb = RGBColor(0, 0, 0)
        h.element.rPr.rFonts.set(qn('w:eastAsia'), LETRA)
        rf = h.element.rPr.rFonts
        for a in ('w:ascii', 'w:hAnsi', 'w:cs'): rf.set(qn(a), LETRA)
        for a in ('w:asciiTheme', 'w:hAnsiTheme', 'w:eastAsiaTheme', 'w:cstheme'):   # si no, Word usa Calibri
            rf.attrib.pop(qn(a), None)
        h.paragraph_format.space_before = Pt(antes); h.paragraph_format.space_after = Pt(8)
        h.paragraph_format.keep_with_next = True
        h.paragraph_format.line_spacing = 1.15
    for nombre in ('List Bullet', 'List Number'):
        doc.styles[nombre].font.name = LETRA; doc.styles[nombre].font.size = Pt(TAM)
    # Word actualiza los campos (índice, páginas) al abrir
    s = doc.settings.element
    u = OxmlElement('w:updateFields'); u.set(qn('w:val'), 'true'); s.append(u)


def margenes_y_encabezado(seccion, con_encabezado=True):
    seccion.page_height, seccion.page_width = Cm(29.7), Cm(21.0)
    seccion.top_margin = seccion.bottom_margin = Cm(2.5)
    seccion.left_margin = Cm(3.0); seccion.right_margin = Cm(2.5)
    if not con_encabezado: return
    h = seccion.header.paragraphs[0]; h.text = ''
    h.alignment = WD_ALIGN_PARAGRAPH.CENTER
    fuente(h.add_run(ENCABEZADO), 10)
    f = seccion.footer.paragraphs[0]; f.text = ''
    f.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    fuente(campo(f, 'PAGE'), 10)


def caratula(doc):
    def linea(txt, tam, negrita=False, cursiva=False, antes=0):
        p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(antes); p.paragraph_format.line_spacing = 1.15
        fuente(p.add_run(txt), tam, negrita, cursiva)
    c = CARATULA
    linea(c['institucion'][0], 18, True, antes=24)
    for t in c['institucion'][1:]: linea(t, 16, True)
    linea(c['carrera'], 12, antes=24)
    linea(c['titulo'].upper(), 18, True, antes=48)
    linea(c['tipo'], 12, cursiva=True, antes=36)
    linea('Autores:', 13, True, antes=36)
    for a in c['autores']: linea(a, 12)
    linea(f"Director: {c['director']}", 12, antes=12)
    linea(c['lugar'], 12, antes=36); linea(c['anio'], 12)
    doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)


def indice(doc):
    p = doc.add_paragraph(); fuente(p.add_run('Índice'), 16, True)
    campo(doc.add_paragraph(), 'TOC \\o "1-3" \\h \\z \\u')
    p = doc.add_paragraph(); fuente(p.add_run('Índice de tablas'), 14, True).font
    p.paragraph_format.space_before = Pt(18)
    campo(doc.add_paragraph(), 'TOC \\h \\z \\c "Tabla"')
    p = doc.add_paragraph(); fuente(p.add_run('Índice de figuras'), 14, True)
    p.paragraph_format.space_before = Pt(18)
    campo(doc.add_paragraph(), 'TOC \\h \\z \\c "Figura"')
    doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)


def rotulo(doc, tipo, numero, titulo):
    """'Tabla N' en negrita y el título en cursiva (APA 7). El número es un campo SEQ para el índice."""
    p = doc.add_paragraph(); p.paragraph_format.keep_with_next = True
    p.paragraph_format.space_before = Pt(12); p.paragraph_format.space_after = Pt(0)
    fuente(p.add_run(f'{tipo} '), negrita=True)
    if numero.isdigit():
        r = campo(p, f'SEQ {tipo} \\* ARABIC'); fuente(r, negrita=True)
        # el valor visible del campo es el número del .md (Word lo recalcula al actualizar)
        r._r.findall(qn('w:t'))[-1].text = numero
    else:   # tablas de anexos (B1, D2...): numeración propia, fuera del índice de tablas
        fuente(p.add_run(numero), negrita=True)
    # el título va en el mismo párrafo, tras un salto de línea: así el índice de tablas y figuras lo incluye
    p.paragraph_format.space_after = Pt(6)
    if titulo:
        p.add_run().add_break()
        texto_con_formato(p, titulo, cursiva=True)


def bloque_codigo(doc, texto):
    """Texto literal (prompts, SQL): Courier, sin sangría ni justificado, con fondo gris."""
    for linea in texto.split('\n'):
        p = doc.add_paragraph()
        pf = p.paragraph_format
        pf.line_spacing = 1.0; pf.space_after = Pt(0); pf.left_indent = Cm(0.5)
        sombra = OxmlElement('w:shd')
        sombra.set(qn('w:val'), 'clear'); sombra.set(qn('w:color'), 'auto'); sombra.set(qn('w:fill'), 'F2F2F2')
        p._p.get_or_add_pPr().append(sombra)
        r = fuente(p.add_run(linea or ' '), 8.5)
        r.font.name = 'Courier New'
        r._element.rPr.rFonts.set(qn('w:hAnsi'), 'Courier New')
    doc.paragraphs[-1].paragraph_format.space_after = Pt(10)


def tabla(doc, filas):
    n = max(len(f) for f in filas)
    tam = 8 if len(filas) > 30 else 10   # las tablas largas de los anexos, más chicas
    filas = [f + [''] * (n - len(f)) for f in filas]
    t = doc.add_table(rows=len(filas), cols=n)
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    sin_bordes(t)
    # ancho total de la página y columnas ajustadas al contenido
    tblPr = t._tbl.tblPr
    w = tblPr.find(qn('w:tblW'))
    if w is None: w = OxmlElement('w:tblW'); tblPr.append(w)
    w.set(qn('w:type'), 'pct'); w.set(qn('w:w'), '5000')
    lay = OxmlElement('w:tblLayout'); lay.set(qn('w:type'), 'autofit'); tblPr.append(lay)
    for col in t._tbl.tblGrid.findall(qn('w:gridCol')): col.attrib.pop(qn('w:w'), None)
    for fila in t.rows:
        for c in fila.cells:
            tcW = c._tc.get_or_add_tcPr().find(qn('w:tcW'))
            if tcW is not None: tcW.set(qn('w:type'), 'auto'); tcW.set(qn('w:w'), '0')
    for i, f in enumerate(filas):
        for j, txt in enumerate(f):
            c = t.cell(i, j); p = c.paragraphs[0]
            p.paragraph_format.line_spacing = 1.0; p.paragraph_format.space_after = Pt(2)
            texto_con_formato(p, txt, tam=tam, negrita=(i == 0))
            if i == 0:
                borde_inferior(c, 'top'); borde_inferior(c, 'bottom')
            if i == len(filas) - 1: borde_inferior(c, 'bottom')
    repetir_encabezado(t.rows[0])
    for fila in t.rows[1:]:   # una fila no se parte entre dos páginas
        e = OxmlElement('w:cantSplit'); e.set(qn('w:val'), 'true'); fila._tr.get_or_add_trPr().append(e)
    return t


def imagen(doc, ruta, alt):
    p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    ruta = (RAIZ / ruta).resolve()
    if ruta.exists():
        p.add_run().add_picture(str(ruta), width=Cm(15))
    else:
        fuente(p.add_run(f'[Falta la imagen: {ruta.name}]'), cursiva=True)


def parrafo(doc, texto, cursiva=False, nota=False, referencia=False):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT if nota or referencia else WD_ALIGN_PARAGRAPH.JUSTIFY
    if nota:
        p.paragraph_format.line_spacing = 1.0; p.paragraph_format.space_after = Pt(12)
        texto_con_formato(p, texto, tam=10, cursiva=cursiva)
    elif referencia:   # sangría francesa (APA)
        p.paragraph_format.left_indent = Cm(1.27); p.paragraph_format.first_line_indent = Cm(-1.27)
        texto_con_formato(p, texto)
    else:
        p.paragraph_format.first_line_indent = Cm(1.25)
        texto_con_formato(p, texto, cursiva=cursiva)
    return p


def capitulo(doc, md, primero, referencias=False):
    # Los bloques ``` pueden tener líneas vacías: se apartan antes de dividir en párrafos
    codigos = []
    def apartar(m):
        codigos.append(m.group(1)); return f'@@CODIGO{len(codigos) - 1}@@'
    md = re.sub(r'```[^\n]*\n(.*?)\n```', apartar, md, flags=re.S)
    bloques = re.split(r'\n\s*\n', md.strip())
    pendiente = None   # ('Tabla'|'Figura', número) esperando su título
    for b in bloques:
        b = b.strip()
        lineas = [l for l in b.split('\n') if not l.startswith('>')]
        if not lineas: continue
        b = '\n'.join(lineas)
        m = re.fullmatch(r'@@CODIGO(\d+)@@', b)
        if m: bloque_codigo(doc, codigos[int(m.group(1))]); continue
        m = re.fullmatch(r'\*\*(Tabla|Figura) ([A-Z]?\d+)\*\*', b)
        if m: pendiente = (m.group(1), m.group(2)); continue
        if pendiente and re.fullmatch(r'_[^_]+_|\*[^*]+\*', b):
            rotulo(doc, pendiente[0], pendiente[1], b[1:-1]); pendiente = None; continue
        if pendiente:   # rótulo sin título
            rotulo(doc, pendiente[0], pendiente[1], ''); pendiente = None
        if b.startswith('# '):
            if not primero: doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)
            doc.add_heading(b[2:].strip(), 1); primero = False
        elif b.startswith('## '): doc.add_heading(b[3:].strip(), 2)
        elif b.startswith('### '): doc.add_heading(b[4:].strip(), 3)
        elif b.startswith('|'):
            filas = [[c.strip() for c in l.strip().strip('|').split('|')]
                     for l in b.split('\n') if not re.fullmatch(r'\|?\s*:?-{3,}.*', l.strip())]
            tabla(doc, filas)
        elif b.startswith('!['):
            m = re.match(r'!\[([^\]]*)\]\(([^)]+)\)', b); imagen(doc, m.group(2), m.group(1))
        elif re.match(r'^(- |\d+\. )', b):
            for l in re.split(r'\n(?=- |\d+\. )', b):
                num = re.match(r'^\d+\. ', l)
                p = doc.add_paragraph(style='List Number' if num else 'List Bullet')
                p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
                texto_con_formato(p, re.sub(r'^(- |\d+\. )', '', l).replace('\n', ' '))
        elif re.match(r'^_Nota[.:]', b) or b.startswith('*Nota.*'):
            b = b.replace('\n', ' ')
            if b.startswith('_Nota._'): b = '*Nota.*' + b[len('_Nota._'):]
            elif b.startswith('_'): b = '*Nota.*' + b[len('_Nota.'):].rstrip('_')   # nota entera en cursiva
            parrafo(doc, b, cursiva=False, nota=True)
        elif re.fullmatch(r'_[^_]+_', b.replace('\n', ' ')):
            parrafo(doc, b[1:-1].replace('\n', ' '), cursiva=True)
        elif re.fullmatch(r'\*\*[^*]+\*\*', b):
            p = doc.add_paragraph(); p.paragraph_format.keep_with_next = True
            texto_con_formato(p, b)
        else:
            parrafo(doc, b.replace('\n', ' '), referencia=referencias)
    return primero


def main():
    doc = Document()
    preparar_estilos(doc)
    margenes_y_encabezado(doc.sections[0], con_encabezado=False)
    caratula(doc)
    sec = doc.add_section(WD_SECTION.CONTINUOUS)
    sec.header.is_linked_to_previous = False; sec.footer.is_linked_to_previous = False
    margenes_y_encabezado(sec)
    archivos = sorted(FUENTES.glob('[0-9][0-9]_*.md'))
    # resumen antes del índice
    primero = capitulo(doc, archivos[0].read_text(encoding='utf-8'), True)
    doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)
    indice(doc)
    primero = True
    for f in archivos[1:]:
        primero = capitulo(doc, f.read_text(encoding='utf-8'), primero, referencias='referencias' in f.name)
    SALIDA.parent.mkdir(parents=True, exist_ok=True)
    doc.save(SALIDA)
    print(f'Generado: {SALIDA}')


if __name__ == '__main__':
    main()
