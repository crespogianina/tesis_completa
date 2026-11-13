#!/usr/bin/env python3
"""Planilla consolidada del experimento (Cap. 3, secciones 3.4, 3.5 y 3.7): compara la salida de cada
escenario con el ground truth y arma el CSV que lee scripts/analisis_estadistico.py.

Dos pasos:

  1. revision  Arma la planilla de evaluación ciega de los campos de texto libre (nombre, zona y
               presupuesto): filas de A y B mezcladas en orden aleatorio, sin la columna de escenario,
               con la sugerencia de la regla automática. El equipo completa la columna "correcto"
               (1/0). La clave fila → escenario queda en otro archivo, que no se abre hasta terminar.
  2. planilla  Arma la planilla consolidada. Si se pasan --revision y --clave, la decisión del equipo
               reemplaza a la regla automática en esos campos.

Archivos de entrada (CSV UTF-8 con encabezado):
  corpus           id, categoria, ... (el mismo que usa run_experiment.py)
  ground truth     id, nombre, zona, tipo_operacion, presupuesto, urgencia, intencion, completitud,
                   prioridad. Solo casos no duplicados. Zonas equivalentes separadas por "|"
                   ("Ciudad de Mendoza|Ciudad"); presupuesto como "USD 150000" o "ARS 400000";
                   campo vacío = el dato no está en el mensaje.
  escenario A      id, t_A_seg, nombre, zona, tipo_operacion, presupuesto, urgencia, intencion,
                   prioridad, duplicado (1/0). La planilla del evaluador manual (Cap. 3, 3.8).
  resultados B     salida de run_experiment.py (id, resultado, lead_id, ...).
  base B           salida de scripts/resultados_escenario_b.sql (--csv).
  corridas 2 y 3   opcionales, para la estabilidad: pares resultados_B / base_B de cada corrida.
  externo          opcional: id, prioridad del anotador externo (Cap. 3, 3.5).

Reglas (Cap. 3, 3.4): sin distinguir mayúsculas, tildes ni puntuación; la zona es correcta si contiene
alguna de las equivalentes; el presupuesto, si coinciden monto y moneda; un dato ausente es correcto
si el escenario también lo registró como ausente; urgencia e intención, si coincide el nivel. Un caso
que B no clasificó (revisión manual, error, sin terminar o marcado como duplicado sin serlo) es
incorrecto en todos los campos y en la prioridad, y su t_B es igual a t_A (Cap. 3, 3.7).

Uso:
  python scripts/consolidar_planilla.py revision --corpus corpus.csv --gt ground_truth.csv \\
      --a escenario_A.csv --runB resultados_B.csv --dbB resultados_db_B.csv \\
      --salida revision_ciega.csv --clave clave_revision.csv
  python scripts/consolidar_planilla.py planilla --corpus corpus.csv --gt ground_truth.csv \\
      --a escenario_A.csv --runB resultados_B.csv --dbB resultados_db_B.csv \\
      [--revision revision_ciega.csv --clave clave_revision.csv] \\
      [--corrida2 resultados_B_r2.csv resultados_db_B_r2.csv --corrida3 ...] [--externo externo.csv] \\
      --salida planilla.csv
"""
import argparse, csv, random, re, sys, unicodedata

CAMPOS = ['nombre', 'zona', 'tipo_operacion', 'presupuesto', 'urgencia', 'intencion']
TEXTO_LIBRE = ['nombre', 'zona', 'presupuesto']      # los que requieren juicio: van a la revisión ciega
NIVELES = ['baja', 'media', 'alta']
# Los mismos textos que WF-2 ("Calcular score") trata como dato ausente
VACIOS = {'', 'null', 'undefined', 'n/a', 'na', 'none', 'ninguno', 'ninguna', 'no especificado',
          'no especificada', 'no mencionado', 'no mencionada', 'no informado', 'no informada',
          'desconocido', 'desconocida', 'sin datos'}


def norm(s):
    s = unicodedata.normalize('NFD', str(s or '').lower())
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9$\s]', ' ', s)).strip()


def vacio(s):
    return str(s or '').strip() in ('-', '') or norm(s) in VACIOS


def decimal(s):
    """Número de una planilla: acepta coma decimal (0,7), como la escribe el evaluador."""
    return float(str(s).strip().replace(',', '.'))


def presupuesto(texto, monto='', moneda=''):
    """(moneda, monto) o None. Usa monto/moneda de la base si están; si no, lee el texto."""
    if monto not in (None, '') and moneda:
        return moneda.upper(), float(monto)
    if vacio(texto):
        return None
    t = ''.join(c for c in unicodedata.normalize('NFD', str(texto).lower()) if unicodedata.category(c) != 'Mn')
    mon = 'USD' if re.search(r'usd|us\$|u\$s|dolar|verdes', t) else 'ARS'
    # "400.000", "1.500.000", "1,5 millones", "80 lucas", "90000.00"
    m = re.search(r'(\d+(?:[.,]\d{3})*(?:,\d+)?)\s*(millones|millon|mil|lucas|k)?', t)
    if not m:
        return None
    num = re.sub(r'[.,](?=\d{3}(?:\D|$))', '', m.group(1)).replace(',', '.')
    return mon, float(num) * {'mil': 1e3, 'lucas': 1e3, 'k': 1e3, 'millon': 1e6, 'millones': 1e6}.get(m.group(2) or '', 1)


def correcto(campo, ref, valor, monto='', moneda=''):
    """1 si el valor extraído coincide con el de referencia según las reglas de 3.4."""
    if campo in ('urgencia', 'intencion'):
        if vacio(valor):
            return 0
        try:
            return int(abs(decimal(valor) - decimal(ref)) < 1e-6)
        except ValueError:
            return 0
    if campo == 'presupuesto':
        r, v = presupuesto(ref), presupuesto(valor, monto, moneda)
        if r is None or v is None:
            return int(r is None and v is None)
        return int(r[0] == v[0] and abs(r[1] - v[1]) < 0.5)
    if vacio(ref):
        return int(vacio(valor) or (campo == 'tipo_operacion' and norm(valor) == 'consulta general'))
    if vacio(valor):
        return 0
    if campo == 'tipo_operacion':
        return int(norm(ref) == norm(valor))
    return int(any(norm(alt) and norm(alt) in norm(valor) for alt in ref.split('|')))


def filas_csv(path):
    with open(path, newline='', encoding='utf-8') as f:
        return list(csv.DictReader(f))


def leer(path, clave='id'):
    return {r[clave]: r for r in filas_csv(path)}


def salida_B(runB, dbB):
    """Por caso: (resultado de run_experiment, fila de la base o {} si no hay lead clasificable)."""
    res = {}
    for i, r in runB.items():
        fila = dbB.get(r.get('lead_id', ''), {}) if r.get('resultado') != 'duplicado' else {}
        res[i] = (r.get('resultado', ''), fila)
    return res


def valores_B(fila):
    return {'nombre': fila.get('nombre_cliente', ''), 'zona': fila.get('zona_interes', ''),
            'tipo_operacion': fila.get('tipo_operacion', ''), 'presupuesto': fila.get('presupuesto', ''),
            'urgencia': fila.get('urgencia', ''), 'intencion': fila.get('intencion', '')}


def cargar(a):
    corpus = filas_csv(a.corpus)
    gt, A = leer(a.gt), leer(a.a)
    B = salida_B(leer(a.runB), leer(a.dbB, 'lead_id'))
    faltan = [c['id'] for c in corpus if c['id'] not in B or (c['categoria'] != 'duplicado' and
                                                               (c['id'] not in gt or c['id'] not in A))]
    if faltan:
        sys.exit(f'Faltan casos en el ground truth, en A o en B: {", ".join(faltan)}')
    return corpus, gt, A, B


def revision(a):
    corpus, gt, A, B = cargar(a)
    filas = []
    for c in corpus:
        if c['categoria'] == 'duplicado':
            continue
        i, (resB, dbf) = c['id'], B[c['id']]
        for esc, vals, fila in (('A', A[i], {}), ('B', valores_B(dbf), dbf)):
            if esc == 'B' and not dbf.get('prioridad'):
                continue                       # B no clasificó el caso: es incorrecto, no hay nada que juzgar
            for campo in TEXTO_LIBRE:
                filas.append({'caso': i, 'campo': campo, 'referencia': gt[i][campo], 'valor': vals.get(campo, ''),
                              'sugerencia': correcto(campo, gt[i][campo], vals.get(campo, ''),
                                                     fila.get('presupuesto_monto', ''), fila.get('presupuesto_moneda', '')),
                              'correcto': '', '_esc': esc})
    random.Random(a.seed).shuffle(filas)
    with open(a.salida, 'w', newline='', encoding='utf-8') as f, open(a.clave, 'w', newline='', encoding='utf-8') as k:
        w = csv.DictWriter(f, fieldnames=['fila', 'caso', 'campo', 'referencia', 'valor', 'sugerencia', 'correcto'])
        wk = csv.writer(k); w.writeheader(); wk.writerow(['fila', 'escenario'])
        for n, r in enumerate(filas, 1):
            esc = r.pop('_esc'); w.writerow({'fila': n, **r}); wk.writerow([n, esc])
    print(f'{len(filas)} filas para revisar en {a.salida}. Completar "correcto" (1/0); vacío = se usa la sugerencia.')
    print(f'No abrir {a.clave} hasta terminar la revisión.')


def planilla(a):
    corpus, gt, A, B = cargar(a)
    revisado = {}
    if a.revision and a.clave:
        esc = {r['fila']: r['escenario'] for r in filas_csv(a.clave)}
        for r in filas_csv(a.revision):
            if r['correcto'].strip() in ('0', '1'):
                revisado[(esc[r['fila']], r['caso'], r['campo'])] = int(r['correcto'])
    extra = [salida_B(leer(r), leer(d, 'lead_id')) for r, d in (a.corrida2, a.corrida3) if r]
    externo = leer(a.externo) if a.externo else {}

    filas, fallidos = [], []
    for c in corpus:
        i, cat = c['id'], c['categoria']
        resB, dbf = B[i]
        f = {'id': i, 'categoria': cat, 'dup_B': int(resB == 'duplicado'),
             'dup_A': int(str(A.get(i, {}).get('duplicado', '0')).strip() == '1')}
        if cat == 'duplicado':
            f['flujo_completo_B'] = int(resB == 'duplicado')     # estado final esperado (3.4)
            filas.append(f); continue
        g, va, clasificado = gt[i], A[i], bool(dbf.get('prioridad'))
        vb = valores_B(dbf)
        if not clasificado:
            fallidos.append(f'{i} ({resB})')
        # Tiempo de A perdido (la planilla no registró t1): queda vacío y el caso sale de H1 (n < 90).
        tA = decimal(va['t_A_seg']) if str(va.get('t_A_seg', '')).strip() else ''
        f.update({'t_A_seg': tA, 't_B_seg': dbf.get('seg_hasta_clasificar') if clasificado and dbf.get('seg_hasta_clasificar') else tA,
                  'prio_gt': g['prioridad'], 'prio_A': va['prioridad'].strip().lower(),
                  'prio_B': dbf.get('prioridad', '') if clasificado else '',
                  # H4 según la sección 3.4: sin ningún error en workflow_errors (variante estricta, que incluye
                  # los errores de notificación). La variante que solo mira la clasificación queda como secundaria.
                  'flujo_completo_B': int(dbf.get('flujo_completo_b_estricto', '0') in ('1', 't', 'true')) if clasificado else 0,
                  'flujo_clasif_B': int(dbf.get('flujo_completo_b', '0') in ('1', 't', 'true')) if clasificado else 0,
                  'int_gt': g['intencion'], 'urg_gt': g['urgencia'], 'comp_gt': g['completitud'],
                  'int_B': dbf.get('intencion', ''), 'urg_B': dbf.get('urgencia', ''), 'comp_B': dbf.get('completitud', ''),
                  'score_B_r1': dbf.get('score', '')})
        for campo in CAMPOS:
            f[f'ok_A_{campo}'] = revisado.get(('A', i, campo), correcto(campo, g[campo], va.get(campo, '')))
            f[f'ok_B_{campo}'] = 0 if not clasificado else revisado.get(
                ('B', i, campo), correcto(campo, g[campo], vb[campo], dbf.get('presupuesto_monto', ''), dbf.get('presupuesto_moneda', '')))
        # Estabilidad: solo casos con prioridad en las tres corridas (si no, la fila no suma 3 en kappa de Fleiss)
        if len(extra) == 2 and clasificado:
            otras = [e[i][1] for e in extra]
            if all(o.get('prioridad') for o in otras):
                for n, o in zip((2, 3), otras):
                    f[f'prio_B_r{n}'], f[f'score_B_r{n}'] = o['prioridad'], o.get('score', '')
        if i in externo:
            f['prio_ext'] = externo[i]['prioridad'].strip().lower()
        filas.append(f)

    campos = ['id', 'categoria'] + sorted({k for f in filas for k in f} - {'id', 'categoria'})
    with open(a.salida, 'w', newline='', encoding='utf-8') as out:
        w = csv.DictWriter(out, fieldnames=campos); w.writeheader(); w.writerows(filas)
    print(f'Planilla: {a.salida} ({len(filas)} casos; {len(revisado)} decisiones de la revisión ciega aplicadas).')
    if fallidos:
        print(f'Casos que B no clasificó (incorrectos en H2 y H3, t_B = t_A): {", ".join(fallidos)}')


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    sub = ap.add_subparsers(dest='paso', required=True)
    for nombre in ('revision', 'planilla'):
        p = sub.add_parser(nombre)
        for arg in ('corpus', 'gt', 'a', 'runB', 'dbB', 'salida'):
            p.add_argument(f'--{arg}', required=True)
        p.add_argument('--clave', required=(nombre == 'revision'))
    rv = sub.choices['revision']; rv.add_argument('--seed', type=int, default=20260927)
    pl = sub.choices['planilla']
    pl.add_argument('--revision'); pl.add_argument('--externo')
    pl.add_argument('--corrida2', nargs=2, default=(None, None), metavar=('RESULTADOS_B', 'DB_B'))
    pl.add_argument('--corrida3', nargs=2, default=(None, None), metavar=('RESULTADOS_B', 'DB_B'))
    a = ap.parse_args(argv)
    (revision if a.paso == 'revision' else planilla)(a)


if __name__ == '__main__':
    main()
