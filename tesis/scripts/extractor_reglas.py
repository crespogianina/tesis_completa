#!/usr/bin/env python3
"""Extractor por reglas: línea de base sin modelo de lenguaje (análisis exploratorio, Cap. 5.8).

Aplica la rúbrica del Anexo B con palabras clave y expresiones regulares, sin modelo de lenguaje, sobre los
mensajes del corpus, y lo evalúa contra el ground truth con las mismas reglas de comparación que la planilla
consolidada (consolidar_planilla.correcto). Responde a la pregunta «¿qué agrega el modelo de lenguaje frente
a programar las reglas de la rúbrica?».

Las reglas se escribieron a partir del Anexo B y de la tabla de zonas del sistema, no a partir de los casos
del corpus, y no se ajustaron después de ver los resultados: así es una comparación justa con el modelo.

Uso:
  python scripts/extractor_reglas.py [--corpus corpus/corpus.csv] [--gt corpus/ground_truth.csv]
                                     [--planilla experimento/planilla_consolidada.csv] [--salida archivo.csv]
Con --planilla, compara además con los escenarios A y B (mismos casos, mismas reglas de corrección).
"""
import argparse, csv, pathlib, re, sys, unicodedata

AQUI = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI))
from consolidar_planilla import correcto, vacio  # noqa: E402

CAMPOS = ['nombre', 'zona', 'tipo_operacion', 'presupuesto', 'urgencia', 'intencion']
NIVELES = ['baja', 'media', 'alta']


def plano(s):
    """Minúsculas y sin tildes; conserva dígitos, signos y espacios (para leer montos)."""
    s = unicodedata.normalize('NFD', str(s or '').lower())
    return ''.join(c for c in s if unicodedata.category(c) != 'Mn')


def tiene(t, frase):
    return re.search(r'(?<![a-z])' + re.escape(frase) + r'(?![a-z])', t) is not None


# ---------------------------------------------------------------- urgencia (Tabla B2)
URGENCIA = [  # del nivel mayor al menor: si hay expresiones de varios niveles, gana el mayor
    (1.0, ['urgente', 'para esta semana', 'ya', 'lo antes posible', 'para este mes']),
    (0.7, ['en los proximos meses', 'estoy buscando activamente']),
    (0.4, ['estoy viendo opciones', 'consultando precios']),
]


def urgencia(t):
    for nivel, frases in URGENCIA:
        if any(tiene(t, f) for f in frases):
            return nivel
    return 0.1


# ---------------------------------------------------------------- tipo de propiedad, operación, zona
PROPIEDAD = [('departamento', r'departamento|depto|dpto|monoambiente'), ('casa', r'casa|duplex|chalet'),
             ('local', r'local'), ('terreno', r'terreno|lote'), ('cochera', r'cochera|garage|garaje')]
OPERACION = [('alquiler', r'alquil\w*|rentar'), ('compra', r'compra\w*|compro|adquirir'),
             ('venta', r'vender|vendo|vendemos|tasar|tasacion|poner en venta')]


def tipo_propiedad(t):
    for nombre, rx in PROPIEDAD:
        if re.search(r'(?<![a-z])(?:' + rx + r')(?:s|es)?(?![a-z])', t):   # también en plural
            return nombre
    return ''


def tipo_operacion(t):
    """La operación mencionada; «X o Y» es una duda entre dos (consulta general); varias, la primera."""
    if re.search(r'(alquil\w*|compra\w*|comprar)\s+o\s+(alquil\w*|compra\w*|comprar)', t):
        return 'consulta_general'
    hallados = []
    for nombre, rx in OPERACION:
        m = re.search(r'(?<![a-z])(?:' + rx + r')(?![a-z])', t)
        if m:
            hallados.append((m.start(), nombre))
    return min(hallados)[1] if hallados else 'consulta_general'


def cargar_zonas():
    """(alias normalizado, nombre) de la tabla zonas del sistema, del alias más largo al más corto."""
    sql = (AQUI.parent / 'db' / 'migrations' / '2026-10-23_zonas.sql').read_text(encoding='utf-8')
    zonas = []
    for nombre, alias in re.findall(r"\('([^']+)',\s*'[^']+',\s*[-\d.]+,\s*[-\d.]+,\s*'\{([^}]*)\}'\)", sql):
        for a in [nombre] + alias.split(','):
            zonas.append((plano(a).strip(), nombre))
    return sorted(set(zonas), key=lambda z: -len(z[0]))


ZONAS = cargar_zonas()


def zona(t):
    for alias, nombre in ZONAS:
        if alias and tiene(t, alias):
            return nombre
    return ''


# ---------------------------------------------------------------- presupuesto (Tabla B1)
NUM = r'(\d+(?:[.,]\d{3})*(?:,\d+)?)'
UNIDAD = r'(millones|millon|mil|lucas|k|verdes|dolares|usd|pesos|ars)'


def a_numero(s):
    return float(re.sub(r'[.,](?=\d{3}(?:\D|$))', '', s).replace(',', '.'))


def montos(t):
    """Montos con señal de dinero: un símbolo o una moneda antes, o una unidad después (no «2 dormitorios»)."""
    out = []
    for m in re.finditer(r'(usd|u\$s|us\$|\$|ars)?\s*' + NUM + r'\s*' + UNIDAD + r'?(?![a-z])', t):
        pre, num, uni = m.group(1), m.group(2), m.group(3)
        if not pre and not uni:
            continue
        valor = a_numero(num) * {'mil': 1e3, 'lucas': 1e3, 'k': 1e3, 'millon': 1e6, 'millones': 1e6}.get(uni or '', 1)
        if uni in ('mil', 'millones', 'millon') and re.match(r'\s*(de\s+)?(dolares|usd|verdes)', t[m.end():]):
            uni = 'usd'
        out.append((valor, pre, uni))
    return out


def presupuesto(t, operacion):
    ms = montos(t)
    if not ms:
        return ''
    valor, pre, uni = max(ms)  # un rango se registra por su tope
    dolares = bool(re.search(r'usd|u\$s|us\$|dolar|verdes', t))
    if pre in ('usd', 'u$s', 'us$') or uni in ('usd', 'dolares', 'verdes'):
        dolares = True
    if operacion == 'alquiler' and not re.search(r'usd|u\$s|us\$|dolar|verdes', t):
        dolares = False  # en alquiler, un monto sin moneda es en pesos
    return f"{'USD' if dolares else 'ARS'} {valor:.0f}"


# ---------------------------------------------------------------- intención (Tabla B3)
PRECIO = r'cuanto (sale|cuesta|esta|piden|vale|seria)|precio|valor|tasar|tasacion|tasen'
VISITA = r'visita|visitar|ir a ver|pasar a ver|conocer(la|lo)?'


def intencion(t, presu, prop, zon, oper):
    sin_consultando = t.replace('consultando precios', ' ')  # es urgencia, no pregunta de precio (Anexo B)
    if presu or re.search(PRECIO, sin_consultando) or re.search(VISITA, t):
        return 1.0
    if prop and zon:
        return 0.7
    if prop or zon or oper != 'consulta_general':
        return 0.4
    return 0.1


# ---------------------------------------------------------------- nombre, contacto, score
def nombre(caso):
    if not vacio(caso.get('nombre')):
        return caso['nombre'].strip()
    m = re.search(r'\b(?:[Ss]oy|[Mm]e llamo|[Mm]i nombre es)\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)?)',
                  caso.get('mensaje', ''))
    return m.group(1) if m else ''


def extraer(caso):
    t = plano(caso['mensaje'])
    oper, prop, zon = tipo_operacion(t), tipo_propiedad(t), zona(t)
    presu = presupuesto(t, oper)
    v = {'nombre': nombre(caso), 'zona': zon, 'tipo_operacion': oper, 'presupuesto': presu,
         'urgencia': urgencia(t), 'intencion': intencion(t, presu, prop, zon, oper)}
    tel = not vacio(caso.get('telefono')) or re.search(r'\d{3}[\s-]?\d{3}[\s-]?\d{4}', caso['mensaje'])
    mail = not vacio(caso.get('email')) or re.search(r'[\w.+-]+@[\w-]+\.[\w.]+', caso['mensaje'])
    presentes = [bool(v['nombre']), bool(tel), bool(mail), bool(zon), oper != 'consulta_general', bool(presu)]
    v['completitud'] = round(sum(presentes) / 6, 2)
    score = round(0.40 * v['intencion'] + 0.30 * v['urgencia'] + 0.30 * v['completitud'], 2)
    v['prioridad'] = 'alta' if score >= 0.70 else ('media' if score >= 0.40 else 'baja')
    return v


def pct(x):
    return f'{100 * x:.1f} %'


def main(argv=None):
    raiz = AQUI.parent
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--corpus', default=str(raiz / 'corpus' / 'corpus.csv'))
    ap.add_argument('--gt', default=str(raiz / 'corpus' / 'ground_truth.csv'))
    ap.add_argument('--planilla', help='planilla consolidada, para comparar con A y B')
    ap.add_argument('--salida', help='CSV con lo extraído y la corrección de cada campo')
    a = ap.parse_args(argv)
    with open(a.corpus, newline='', encoding='utf-8') as f:
        corpus = [c for c in csv.DictReader(f) if c['categoria'] != 'duplicado']
    with open(a.gt, newline='', encoding='utf-8') as f:
        gt = {r['id']: r for r in csv.DictReader(f)}

    filas = []
    for c in corpus:
        v, g = extraer(c), gt[c['id']]
        fila = {'id': c['id'], 'categoria': c['categoria'], **{f'R_{k}': v[k] for k in CAMPOS},
                'R_completitud': v['completitud'], 'R_prioridad': v['prioridad'], 'prio_gt': g['prioridad']}
        for k in CAMPOS:
            fila[f'ok_R_{k}'] = correcto(k, g[k], str(v[k]))
        fila['ok_R_prioridad'] = int(v['prioridad'] == g['prioridad'])
        filas.append(fila)
    n = len(filas)

    print(f'Extractor por reglas (sin modelo de lenguaje) — {n} casos no duplicados\n')
    plan = {}
    if a.planilla:
        with open(a.planilla, newline='', encoding='utf-8') as f:
            plan = {r['id']: r for r in csv.DictReader(f)}
    cab = f"{'Campo':16s}{'Reglas':>10s}" + (f"{'A':>10s}{'B':>10s}" if plan else '')
    print(cab)
    tot = {'R': [0, 0], 'A': [0, 0], 'B': [0, 0]}
    for k in CAMPOS:
        r = sum(f[f'ok_R_{k}'] for f in filas)
        linea = f'{k:16s}{pct(r / n):>10s}'
        tot['R'][0] += r; tot['R'][1] += n
        for esc in ('A', 'B') if plan else ():
            vals = [plan[f['id']].get(f'ok_{esc}_{k}', '') for f in filas]
            vals = [int(float(x)) for x in vals if x not in ('', None)]
            tot[esc][0] += sum(vals); tot[esc][1] += len(vals)
            linea += f'{pct(sum(vals) / len(vals)) if vals else "—":>10s}'
        print(linea)
    linea = f"{'Global':16s}{pct(tot['R'][0] / tot['R'][1]):>10s}"
    for esc in ('A', 'B') if plan else ():
        linea += f'{pct(tot[esc][0] / tot[esc][1]) if tot[esc][1] else "—":>10s}'
    print(linea)

    ok_p = sum(f['ok_R_prioridad'] for f in filas)
    print(f"\nPrecisión de clasificación (reglas): {ok_p}/{n} = {pct(ok_p / n)}")
    if plan:
        for esc in ('A', 'B'):
            c_ = sum(plan[f['id']].get(f'prio_{esc}') == f['prio_gt'] for f in filas)
            print(f'Precisión de clasificación ({esc}):      {c_}/{n} = {pct(c_ / n)}')
        r_ok = {f['id']: f['ok_R_prioridad'] for f in filas}
        b_ok = {f['id']: int(plan[f['id']].get('prio_B') == f['prio_gt']) for f in filas}
        solo_r = sum(r_ok[i] and not b_ok[i] for i in r_ok)
        solo_b = sum(b_ok[i] and not r_ok[i] for i in r_ok)
        print(f'Pares discordantes en la prioridad: solo reglas {solo_r}, solo B {solo_b} (descriptivo)')
    print('\nPor categoría (prioridad correcta, reglas):')
    for cat in ('completo', 'parcial', 'ambiguo'):
        sub = [f for f in filas if f['categoria'] == cat]
        if sub:
            print(f"  {cat:9s} {sum(f['ok_R_prioridad'] for f in sub)}/{len(sub)} = "
                  f"{pct(sum(f['ok_R_prioridad'] for f in sub) / len(sub))}")

    if a.salida:
        with open(a.salida, 'w', newline='', encoding='utf-8') as f:
            w = csv.DictWriter(f, fieldnames=list(filas[0].keys()))
            w.writeheader(); w.writerows(filas)
        print(f'\nDetalle por caso: {a.salida}')


if __name__ == '__main__':
    main()
