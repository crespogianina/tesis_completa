#!/usr/bin/env python3
"""Anexo D de la tesis: el corpus y el ground truth completos, como tablas en Markdown.

Lee corpus/corpus.csv y corpus/ground_truth.csv (los congelados, ver corpus/huellas.txt) y escribe
documento/10_anexo_corpus.md, que generar_tesis_docx.py incluye después del Anexo C. Los nombres, emails y
teléfonos se omiten de la tabla para que entre en la página; están en el CSV del material digital.
Uso:  python scripts/generar_anexo_corpus.py
"""
import csv, pathlib

RAIZ = pathlib.Path(__file__).resolve().parent.parent
CATEGORIA = {'completo': 'Completo', 'parcial': 'Parcial', 'ambiguo': 'Ambiguo', 'duplicado': 'Duplicado'}
VARIACION = {
    'reenvio_identico': 'reenvío idéntico', 'telefono_con_prefijo': 'teléfono con +54 9',
    'telefono_con_cero': 'teléfono con 0', 'mayusculas_y_puntuacion': 'mayúsculas y puntuación',
    'sin_tildes': 'sin tildes', 'agrega_email': 'agrega email', 'otro_canal': 'otro canal',
    'reformulado': 'reformulado', 'reformulado_breve': 'reformulado (breve)',
}


def celda(t):
    """Texto apto para una celda de tabla Markdown (sin barras ni asteriscos que rompan el formato)."""
    return ' '.join(str(t or '').split()).replace('|', '/').replace('*', '∗')


def num(v):
    return v.replace('.', ',') if v else ''


def leer(nombre):
    with open(RAIZ / 'corpus' / nombre, newline='', encoding='utf-8') as f:
        return list(csv.DictReader(f))


corpus, gt = leer('corpus.csv'), leer('ground_truth.csv')
lineas = [
    '## Anexo D. Corpus de casos y valores de referencia', '',
    'Este anexo reproduce los 100 casos del corpus en el orden de presentación (Capítulo 3, sección 3.7) y los '
    'valores de referencia de los 90 casos no duplicados, construidos con la rúbrica del Anexo B. Todos los '
    'datos son ficticios. Los nombres, teléfonos y correos de cada caso, que también forman parte de la entrada '
    'del sistema, se incluyen en el archivo `corpus/corpus.csv` del material digital (Anexo C).', '',
    '**Tabla D1**', '', '_Casos del corpus_', '',
    '| Caso | Categoría | Canal | Mensaje | Duplicado de |', '|---|---|---|---|---|',
]
for c in corpus:
    dup = f"{c['grupo_duplicado']} ({VARIACION.get(c['variacion_duplicado'], c['variacion_duplicado'])})" \
        if c.get('grupo_duplicado') and c.get('categoria') == 'duplicado' else ''
    lineas.append(f"| {c['id']} | {CATEGORIA.get(c['categoria'], c['categoria'])} | "
                  f"{'WhatsApp' if c['canal'] == 'whatsapp' else 'Web'} | {celda(c['mensaje'])} | {dup} |")
lineas += ['', '_Nota._ La columna «Duplicado de» indica el caso original y el tipo de variación. Elaboración propia '
           'con `generar_corpus.py`.', '',
           '**Tabla D2**', '', '_Valores de referencia de los casos no duplicados_', '',
           '| Caso | Zona | Operación | Presupuesto | Urgencia | Intención | Completitud | Prioridad |',
           '|---|---|---|---|---|---|---|---|']
for g in gt:
    lineas.append(f"| {g['id']} | {celda(g['zona'].replace('|', ' / '))} | {celda(g['tipo_operacion'])} | "
                  f"{celda(g['presupuesto'])} | {num(g['urgencia'])} | {num(g['intencion'])} | "
                  f"{num(g['completitud'])} | {g['prioridad']} |")
lineas += ['', '_Nota._ Una zona con dos valores separados por «/» admite cualquiera de ellos. Un campo vacío indica '
           'que el dato no está en el mensaje. Elaboración propia con la rúbrica del Anexo B.', '']
(RAIZ / 'documento' / '10_anexo_corpus.md').write_text('\n'.join(lineas), encoding='utf-8')
print(f'Anexo D: {len(corpus)} casos y {len(gt)} valores de referencia')
