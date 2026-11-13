#!/usr/bin/env python3
"""Escenario B: envía los casos del corpus al webhook de WF-1, uno por vez, y registra HTTP/latencia.

Cada caso se envía cuando el anterior terminó de procesarse (Cap. 3, sección 3.7), según lo que quedó
en la base:
  - lead nuevo: hasta que WF-3 programa (o descarta) el seguimiento, o WF-2 lo deriva a revisión manual;
  - duplicado: cuando WF-1 registra el evento duplicado_detectado;
  - HTTP distinto de 200: no hay nada que esperar.
Si no termina en --timeout segundos se registra como sin_terminar, y si aparece un error en
workflow_errors y no termina en 20 s, como error_workflow; en los dos casos se pasa al siguiente (el caso
cuenta como fallido en el análisis). WF-1 responde igual a un lead nuevo y a un duplicado, por eso se consulta
la base y no la respuesta.

Corrida en tandas (cuota gratuita de Gemini): si un lead va a revisión manual porque Gemini devolvió error
(cuota agotada o saturación), no es una decisión del sistema: se borra ese lead, el caso no se registra y la
tanda se corta. Después se repite el mismo comando: los casos que ya están en el CSV de salida se saltean y
se sigue desde el pendiente. Entre tandas no hay que limpiar la base (los duplicados del corpus necesitan
que su original siga cargado).

CSV de entrada (UTF-8, con encabezado):
  id,categoria,nombre,email,telefono,mensaje,canal,grupo_duplicado
  categoria: completo | parcial | ambiguo | duplicado
Uso:
  python scripts/run_experiment.py corpus.csv resultados_B.csv \
      [--url http://localhost:5679/webhook/leads/ingest] [--timeout 300] [--pausa 2] [--max N]
--pausa: segundos extra entre el fin de un caso y el envío del siguiente.
--max: casos como máximo en esta tanda.
Requiere Docker con el contenedor de PostgreSQL corriendo (lee POSTGRES_USER y POSTGRES_DB de .env).
Luego extraer lo que quedó en la DB con scripts/resultados_escenario_b.sql.
"""
import argparse, csv, json, pathlib, subprocess, time, urllib.request, urllib.error

# Eventos con los que termina el procesamiento de un lead nuevo
FIN_LEAD = ('seguimiento_programado', 'seguimiento_omitido', 'revision_manual_requerida')

ap = argparse.ArgumentParser()
ap.add_argument('corpus'); ap.add_argument('salida')
ap.add_argument('--url', default='http://localhost:5679/webhook/leads/ingest')
ap.add_argument('--timeout', type=float, default=300.0, help='espera máxima por caso, en segundos')
ap.add_argument('--pausa', type=float, default=2.0)
ap.add_argument('--max', type=int, default=0, help='casos como máximo en esta tanda (0: todos los pendientes)')
ap.add_argument('--contenedor', default='tesis_postgres')
a = ap.parse_args()

env = {}
for linea in (pathlib.Path(__file__).resolve().parent.parent / '.env').read_text(encoding='utf-8').splitlines():
    if '=' in linea and not linea.lstrip().startswith('#'):
        k, v = linea.split('=', 1); env[k.strip()] = v.strip().strip('"\'')


def sql(consulta):
    """Ejecuta una consulta en el contenedor y devuelve la primera fila como lista de textos."""
    r = subprocess.run(['docker', 'exec', a.contenedor, 'psql', '-U', env.get('POSTGRES_USER', 'n8n'),
                        '-d', env.get('POSTGRES_DB', 'n8n'), '-At', '-F', '|', '-c', consulta],
                       capture_output=True, text=True, encoding='utf-8')
    if r.returncode != 0:
        raise RuntimeError(f'psql falló: {r.stderr.strip()}')
    return r.stdout.strip().split('|') if r.stdout.strip() else []


def marcas():
    """Últimos ids de leads, eventos y errores: lo que aparezca después es de este caso."""
    return [int(x) for x in sql('SELECT (SELECT COALESCE(MAX(id), 0) FROM leads), '
                                '(SELECT COALESCE(MAX(id), 0) FROM lead_events), '
                                '(SELECT COALESCE(MAX(id), 0) FROM workflow_errors)')]


def estado(m):
    """(lead_id, resultado, errores) del caso; resultado vacío si todavía no terminó."""
    fin = ','.join(f"'{e}'" for e in FIN_LEAD)
    lead, evento, dup, errores = sql(
        f'SELECT (SELECT MIN(id) FROM leads WHERE id > {m[0]}), '
        f'(SELECT tipo_evento FROM lead_events WHERE id > {m[1]} AND tipo_evento IN ({fin}) '
        f'   AND lead_id = (SELECT MIN(id) FROM leads WHERE id > {m[0]}) ORDER BY id LIMIT 1), '
        f"(SELECT MIN(lead_id) FROM lead_events WHERE id > {m[1]} AND tipo_evento = 'duplicado_detectado'), "
        f'(SELECT COUNT(*) FROM workflow_errors WHERE id > {m[2]})')
    if dup and not lead:
        return dup, 'duplicado', int(errores)
    # Revisión manual porque Gemini no respondió (cuota, saturación): no es una decisión del sistema.
    if lead and evento == 'revision_manual_requerida' and sql(
            f"SELECT COUNT(*) FROM lead_events WHERE lead_id = {lead} AND tipo_evento = '{evento}' "
            f"AND descripcion LIKE '%Error de Gemini%'") != ['0']:
        return lead, 'sin_gemini', int(errores)
    if lead and evento:
        return lead, ('revision_manual' if evento == 'revision_manual_requerida' else 'clasificado'), int(errores)
    return lead, '', int(errores)


# Con la clave del sistema, WF-1 no le aplica el límite de envíos por origen al script.
cabeceras = {'Content-Type': 'application/json'}
if env.get('PANEL_API_KEY'): cabeceras['X-API-Key'] = env['PANEL_API_KEY']

with open(a.corpus, newline='', encoding='utf-8') as f:
    casos = list(csv.DictReader(f))
marcas()   # falla acá, antes de enviar nada, si la base no responde

campos = ['id', 'categoria', 'enviado_utc', 'http_status', 'latencia_ms', 'respuesta',
          'lead_id', 'resultado', 'espera_seg', 'errores_workflow']
salida = pathlib.Path(a.salida)
hechos = set()
if salida.exists() and salida.stat().st_size:
    with open(salida, newline='', encoding='utf-8') as f:
        hechos = {r['id'] for r in csv.DictReader(f)}
pendientes = [c for c in casos if c['id'] not in hechos]
if a.max: pendientes = pendientes[:a.max]
print(f'{len(hechos)} casos ya registrados; esta tanda: {len(pendientes)} de {len(casos) - len(hechos)} pendientes')
with open(salida, 'a', newline='', encoding='utf-8') as out:
    w = csv.DictWriter(out, fieldnames=campos)
    if not hechos: w.writeheader()
    for i, c in enumerate(pendientes, 1):
        body = {k: (c.get(k) or '') for k in ('nombre', 'email', 'telefono', 'mensaje')}
        body['canal'] = c.get('canal') or 'web'
        req = urllib.request.Request(a.url, data=json.dumps(body).encode(),
                                     headers=cabeceras, method='POST')
        m = marcas()
        t0 = time.time(); ts = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                status, resp = r.status, r.read().decode('utf-8', 'replace')
        except urllib.error.HTTPError as e:
            status, resp = e.code, e.read().decode('utf-8', 'replace')
        except Exception as e:
            status, resp = 0, repr(e)
        latencia = int((time.time() - t0) * 1000)

        lead, resultado, errores = '', ('rechazado' if status != 200 else ''), 0
        t_error = None
        while status == 200:
            lead, resultado, errores = estado(m)
            if resultado or time.time() - t0 > a.timeout:
                break
            # Un error en WF-1/2/3 corta el flujo antes del evento final: se da 20 s de margen y se sigue.
            t_error = t_error or (time.time() if errores else None)
            if t_error and time.time() - t_error > 20:
                resultado = 'error_workflow'; break
            time.sleep(1)
        if resultado == 'sin_gemini':
            sql(f'DELETE FROM leads WHERE id = {lead} RETURNING id')
            print(f'[{i}/{len(pendientes)}] caso {c["id"]}: Gemini no respondió (cuota agotada o saturación). '
                  f'Se borró el lead {lead} y el caso queda pendiente.\n'
                  f'Fin de la tanda: {len(hechos) + i - 1} de {len(casos)} casos registrados. '
                  'Repetí el mismo comando cuando se renueve la cuota.')
            break
        resultado = resultado or 'sin_terminar'
        w.writerow({'id': c['id'], 'categoria': c.get('categoria', ''), 'enviado_utc': ts,
                    'http_status': status, 'latencia_ms': latencia, 'respuesta': resp[:300],
                    'lead_id': lead, 'resultado': resultado, 'espera_seg': round(time.time() - t0, 1),
                    'errores_workflow': errores}); out.flush()
        print(f'[{i}/{len(pendientes)}] caso {c["id"]} -> HTTP {status}, {resultado}'
              f'{f" (lead {lead})" if lead else ""}, {time.time() - t0:.1f} s'
              f'{f", {errores} error(es) en workflow_errors" if errores else ""}')
        if i < len(pendientes): time.sleep(a.pausa)
