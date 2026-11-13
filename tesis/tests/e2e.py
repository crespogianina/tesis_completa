#!/usr/bin/env python3
"""Prueba de punta a punta del sistema en funcionamiento (equivalente multiplataforma de la etapa 7 de
scripts/levantar.ps1). Usa solo la biblioteca estándar de Python y psql.

Requisitos: n8n con los workflows publicados y PostgreSQL con el esquema. Configuración por variables
de entorno (o por el .env del repo):
  N8N_URL                 http://localhost:5679
  PSQL                    comando para consultar la base. Por defecto, el contenedor de docker compose:
                          "docker exec -i tesis_postgres psql -U <POSTGRES_USER> -d <POSTGRES_DB>"
  PANEL_API_KEY, PANEL_ADMIN_EMAIL (o EMAIL_EQUIPO_COMERCIAL), PANEL_ADMIN_PASSWORD
  E2E_ESPERA_IA           segundos máximos para la clasificación (240)

Uso: python3 tests/e2e.py [--sin-whatsapp] [--conservar]
Sale con código 0 si no hubo fallas.
"""
import json, os, random, shlex, subprocess, sys, time, urllib.error, urllib.parse, urllib.request

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENV = {}
if os.path.exists(os.path.join(RAIZ, '.env')):
    for l in open(os.path.join(RAIZ, '.env'), encoding='utf-8'):
        l = l.strip()
        if l and not l.startswith('#') and '=' in l:
            k, v = l.split('=', 1); ENV[k.strip()] = v.strip().strip('"').strip("'")
cfg = lambda k, d='': os.environ.get(k) or ENV.get(k) or d
N8N = cfg('N8N_URL', 'http://localhost:5679').rstrip('/')
PSQL = shlex.split(cfg('PSQL', f"docker exec -i tesis_postgres psql -U {cfg('POSTGRES_USER', 'n8n')} -d {cfg('POSTGRES_DB', 'n8n')}"))
CLAVE = cfg('PANEL_API_KEY')
ADMIN = (cfg('PANEL_ADMIN_EMAIL') or cfg('EMAIL_EQUIPO_COMERCIAL')).lower()
ADMIN_PASS = cfg('PANEL_ADMIN_PASSWORD')
ESPERA_IA = int(cfg('E2E_ESPERA_IA', '240'))
CONSERVAR = '--conservar' in sys.argv
fallas, oks = [], 0


def ok(m):
    global oks; oks += 1; print(f'  \033[32mOK\033[0m    {m}')


def falla(m):
    fallas.append(m); print(f'  \033[31mFALLA\033[0m {m}')


def aviso(m):
    print(f'  \033[33mAVISO\033[0m {m}')


def paso(m):
    print(f'\n== {m}')


def sql(q):
    r = subprocess.run(PSQL + ['-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-c', q], capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError(f'SQL: {r.stderr.strip()}')
    return r.stdout.strip()


def http(metodo, ruta, cuerpo=None, headers=None, form=False):
    h = dict(headers or {})
    data = None
    if cuerpo is not None:
        if form:
            data = urllib.parse.urlencode(cuerpo).encode(); h['Content-Type'] = 'application/x-www-form-urlencoded'
        else:
            data = json.dumps(cuerpo).encode(); h['Content-Type'] = 'application/json; charset=utf-8'
    req = urllib.request.Request(N8N + ruta, data=data, method=metodo, headers=h)
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            st, txt = r.status, r.read().decode('utf-8', 'replace')
    except urllib.error.HTTPError as e:
        st, txt = e.code, e.read().decode('utf-8', 'replace')
    except Exception as e:  # conexión rechazada, timeout
        return 0, {'error': str(e)}
    try:
        return st, json.loads(txt) if txt else {}
    except ValueError:
        return st, {'_texto': txt}


def esperar(fn, seg, paso_s=2):
    fin = time.time() + seg
    while time.time() < fin:
        v = fn()
        if v:
            return v
        time.sleep(paso_s)
    return None


def main():
    print(f'n8n: {N8N}')
    st, _ = http('GET', '/healthz')
    if st != 200:
        print('n8n no responde en', N8N); sys.exit(2)
    sql('select 1')
    sufijo = str(random.randint(1000000, 9999999))
    tel = '261' + sufijo
    clave = {'X-API-Key': CLAVE}
    inicio = sql("select to_char(now() at time zone 'UTC','YYYY-MM-DD HH24:MI:SS')")
    creados = []

    paso('Ingesta (WF-1) y validación')
    st, b = http('POST', '/webhook/leads/ingest', {'nombre': 'Sin Contacto', 'mensaje': 'Hola, quiero info'}, headers={'X-API-Key': CLAVE})
    if st == 400 and b.get('errores'):
        ok(f'Lead sin email ni teléfono rechazado (400): {b["errores"] if isinstance(b["errores"], str) else b["errores"][0]}')
    else:
        falla(f'Lead sin contacto: HTTP {st} {b}')
    lead = {'nombre': 'Prueba Automática', 'telefono': tel, 'email': f'prueba.{tel}@example.com', 'canal': 'prueba_automatica',
            'mensaje': f'Hola, busco un departamento de 2 ambientes para comprar en Godoy Cruz. Tengo USD 90.000 y lo necesito este mes. Ref {tel}'}
    st, b = http('POST', '/webhook/leads/ingest', lead, headers={'X-API-Key': CLAVE})
    ok('WF-1 recibió el lead (200)') if st == 200 else falla(f'WF-1 respondió {st}: {b}')
    lead_id = esperar(lambda: sql(f"select id from leads where telefono_cliente='{tel}' order by id limit 1"), 20)
    if not lead_id:
        falla('El lead no apareció en la tabla leads'); return
    creados.append(lead_id)
    ok(f'Lead guardado (id {lead_id})')
    ev = sql(f"select count(*) from lead_events where lead_id={lead_id} and tipo_evento='lead_recibido'")
    raw = sql(f'select count(*) from lead_interactions where lead_id={lead_id}')
    ok('Evento lead_recibido y mensaje original guardados') if (ev, raw) == ('1', '1') else falla(f'lead_recibido={ev}, lead_interactions={raw}')

    tel2 = '261' + str(random.randint(1000000, 9999999))
    st, b = http('POST', '/webhook/leads/ingest', {'nombre': 'Email Roto', 'telefono': tel2, 'email': 'marta@gmail', 'mensaje': 'Busco alquilar en Maipú'}, headers={'X-API-Key': CLAVE})
    l2 = esperar(lambda: sql(f"select id || '|' || coalesce(email_cliente,'') from leads where telefono_cliente='{tel2}'"), 15)
    if st == 200 and l2 and l2.endswith('|'):
        ok('Email mal escrito con teléfono válido: el lead entra y el email se descarta'); creados.append(l2.split('|')[0])
    else:
        falla(f'Email mal escrito: HTTP {st}, en la base: {l2}')

    paso('Clasificación con IA (WF-2) y seguimiento (WF-3)')
    fila = esperar(lambda: (lambda e: e if e and (e.startswith('revision_manual') or e.split('|')[1]) else None)(
        sql(f"select estado || '|' || coalesce(prioridad,'') from leads where id={lead_id}")), ESPERA_IA)
    if not fila:
        falla(f'WF-2 no clasificó el lead en {ESPERA_IA} s')
    elif fila.startswith('revision_manual'):
        falla('WF-2 mandó el lead a revisión manual (¿Gemini no responde?)')
    else:
        c = sql(f"select coalesce(zona_interes,'-'), coalesce(tipo_operacion,'-'), coalesce(presupuesto,'-'), score, prioridad, nombre_cliente from leads where id={lead_id}").split('|')
        ok(f'WF-2: zona={c[0]}, operación={c[1]}, presupuesto={c[2]}, score={c[3]}, prioridad={c[4]}')
        if c[5] != 'Prueba Automática':
            falla(f'El nombre del formulario fue reemplazado por «{c[5]}»')
        desc = sql(f"select descripcion from lead_events where lead_id={lead_id} and tipo_evento='ia_procesado' limit 1")
        if desc and 'Intención: 0 |' not in desc and 'undefined' not in desc:
            ok(f'Evento ia_procesado con valores reales: {desc}')
        else:
            falla(f'Evento ia_procesado: «{desc}»')
        n = esperar(lambda: (lambda x: x if x != '0' else None)(sql(f'select count(*) from seguimientos where lead_id={lead_id}')), 30)
        ok(f'WF-3 programó {n} seguimiento(s)') if n else falla('WF-3 no programó seguimientos')

    paso('Duplicados (WF-1, hash v2)')
    dup = dict(lead, telefono=f'+54 9 {tel[:3]} {tel[3:]}', mensaje=lead['mensaje'].upper())
    st, _ = http('POST', '/webhook/leads/ingest', dup, headers={'X-API-Key': CLAVE})
    time.sleep(4)
    n_leads = sql(f"select count(*) from leads where telefono_cliente='{tel}'")
    n_dup = sql(f"select count(*) from lead_events where lead_id={lead_id} and tipo_evento='duplicado_detectado'")
    if st == 200 and n_leads == '1' and n_dup == '1':
        ok('Duplicado detectado (+54 9 y mayúsculas): sin lead nuevo y con evento')
    else:
        falla(f'Duplicado: HTTP {st}, leads={n_leads}, eventos={n_dup}')

    paso('API del panel (WF-6, WF-7, WF-8)')
    st, _ = http('GET', '/webhook/obtener-leads?limit=5')
    ok('Sin sesión: 401') if st == 401 else falla(f'Sin sesión: HTTP {st}')
    st, b = http('POST', '/webhook/auth/login', {'email': ADMIN, 'password': ADMIN_PASS})
    tok_admin = b.get('token') if st == 200 else None
    if not tok_admin:
        falla(f'Login del administrador ({ADMIN}): HTTP {st} {b}'); return
    ok('Login del administrador')
    A = {'Authorization': f'Bearer {tok_admin}'}
    agentes = []
    for i in (1, 2):
        pw = f'Prueba-{random.randint(10**8, 10**9)}'
        st, b = http('POST', '/webhook/agentes/guardar', {'nombre': f'Agente Prueba {i}', 'email': f'agente{i}.{sufijo}@example.com',
                                                         'telefono': '2615550000', 'rol': 'agente', 'activo': True, 'password': pw}, A)
        if st != 200:
            falla(f'Crear agente {i}: HTTP {st} {b}'); return
        st, b2 = http('POST', '/webhook/auth/login', {'email': f'agente{i}.{sufijo}@example.com', 'password': pw})
        agentes.append((str(b['agente']['id']), {'Authorization': f"Bearer {b2.get('token')}"}))
    ok(f'Dos agentes creados e ingresados (ids {agentes[0][0]}, {agentes[1][0]})')
    (id1, G1), (id2, G2) = agentes
    st, _ = http('POST', '/webhook/agentes/guardar', {'nombre': 'No', 'email': f'x.{sufijo}@example.com', 'rol': 'admin'}, G1)
    ok('Un agente no puede crear usuarios (403)') if st == 403 else falla(f'Agente creando usuarios: HTTP {st}')
    st, b = http('GET', '/webhook/obtener-leads?limit=100', headers=G1)
    ids = [str(l.get('id')) for l in b.get('leads', [])] if st == 200 else []
    ok('WF-6 devuelve el lead con sesión') if str(lead_id) in ids else falla(f'WF-6: HTTP {st}, lead no listado')
    if any(i in ('None', '') for i in ids):
        falla('WF-6 devolvió un lead sin id')
    st, _ = http('POST', '/webhook/asignar-lead', {'lead_id': int(lead_id), 'agente_id': int(id1)}, G1)
    ok('Agente 1 tomó el lead') if st == 200 and sql(f'select agente_id from leads where id={lead_id}') == id1 else falla(f'Tomar lead: HTTP {st}')
    st, _ = http('POST', '/webhook/asignar-lead', {'lead_id': int(lead_id), 'agente_id': int(id2)}, G2)
    ok('Agente 2 no puede quitarle el lead al agente 1') if st != 200 and sql(f'select agente_id from leads where id={lead_id}') == id1 else falla(f'Agente 2 se quedó con el lead (HTTP {st})')
    st, b = http('POST', '/webhook/leads/actualizar', {'lead_id': int(lead_id), 'estado': 'perdido'}, G2)
    ok(f'Agente 2 no puede cambiar el estado de un lead ajeno ({st}: {b.get("error", "")[:60]})') if st != 200 and sql(f'select estado from leads where id={lead_id}') != 'perdido' else falla(f'Agente 2 cambió un lead ajeno (HTTP {st})')
    st, b = http('POST', '/webhook/leads/actualizar', {'lead_id': int(lead_id), 'estado': 'contactado', 'nota': 'Llamé al cliente.'}, G1)
    pend = sql(f"select count(*) from seguimientos where lead_id={lead_id} and estado='pendiente'")
    if st == 200 and sql(f'select estado from leads where id={lead_id}') == 'contactado' and pend == '0':
        ok('Agente 1: estado contactado + nota; seguimientos pendientes cancelados')
    else:
        falla(f'Actualizar lead propio: HTTP {st} {b}, pendientes={pend}')
    st, _ = http('POST', '/webhook/leads/actualizar', {'lead_id': int(lead_id), 'estado': 'inventado'}, G1)
    ok('Estado inválido rechazado (400)') if st == 400 else falla(f'Estado inválido: HTTP {st}')
    st, b = http('GET', f'/webhook/leads/detalle?id={lead_id}', headers=G2)
    ok(f"Detalle del lead: {len(b.get('eventos', []))} eventos") if st == 200 and any(e['tipo_evento'] == 'nota_agente' for e in b.get('eventos', [])) else falla(f'Detalle: HTTP {st}')
    st, _ = http('POST', '/webhook/asignar-lead', {'lead_id': int(lead_id), 'agente_id': int(id2)}, A)
    ok('El administrador reasigna el lead') if st == 200 and sql(f'select agente_id from leads where id={lead_id}') == id2 else falla(f'Reasignar como admin: HTTP {st}')

    paso('Seguimientos (WF-4) y notificaciones (WF-5)')
    tS = '261' + str(random.randint(1000000, 9999999))
    lS = sql(f"insert into leads (nombre_cliente, telefono_cliente, email_cliente, canal, mensaje, lead_hash, estado, zona_interes, tipo_operacion, tipo_propiedad, presupuesto, score, prioridad, resumen_ia) values ('Prueba Seguimiento', '{tS}', 'seg.{tS}@example.com', 'prueba_automatica', 'Seguimiento de prueba', md5(random()::text), 'en_seguimiento', 'Godoy Cruz', 'alquiler', 'departamento', 'ARS 400.000', 0.55, 'media', 'Busca alquilar en Godoy Cruz') returning id")
    lN = sql(f"insert into leads (nombre_cliente, telefono_cliente, canal, mensaje, lead_hash, estado, score, prioridad) values ('Prueba Sin Email', '549{tS}', 'whatsapp', 'x', md5(random()::text), 'en_seguimiento', 0.45, 'media') returning id")
    creados += [lS, lN]
    ins = "insert into seguimientos (lead_id, prioridad, delay_horas, accion_agente, asunto_email, cuerpo_email, intentos_max, intento_actual, estado, programado_para) values ({}, 'media', 2, 'email_seguimiento', 'Seguimiento', 'Hola', 3, {}, 'pendiente', now() {} interval '{}') returning id"
    # intento distinto para el futuro: la base no admite dos seguimientos abiertos con el mismo intento
    sV = sql(ins.format(lS, 1, '-', '1 minute')); sF = sql(ins.format(lS, 3, '+', '2 hours')); sN = sql(ins.format(lN, 1, '-', '1 minute'))
    st, _ = http('POST', '/webhook/seguimientos/procesar', {}, clave)
    if st != 202:
        falla(f'/webhook/seguimientos/procesar: HTTP {st}')
    else:
        esperar(lambda: sql(f"select count(*) from seguimientos where id in ({sV},{sN}) and estado <> 'pendiente'") == '2', 120)
        e1, e2, e3 = (sql(f'select estado from seguimientos where id={i}') for i in (sV, sF, sN))
        err = sql(f"select left(error_message,120) from workflow_errors where workflow_name like 'WF-4%' and created_at >= timestamptz '{inicio}+00' order by id desc limit 1")
        if e1 in ('enviado', 'notificado_agente', 'completado'):
            ok(f'Seguimiento vencido enviado ({e1})')
        elif e1 == 'pendiente' and err:
            aviso(f'El email no salió (sin Gmail autorizado): quedó reprogramado a 1 h. Error: {err}')
        else:
            falla(f'Seguimiento vencido: {e1} {err}')
        ok('El seguimiento futuro sigue pendiente') if e2 == 'pendiente' else falla(f'Seguimiento futuro: {e2}')
        ok('Lead sin email: seguimiento cancelado (contacto manual)') if e3 == 'cancelado' else falla(f'Lead sin email: {e3}')
    st, _ = http('POST', '/webhook/reportes/resumen-diario', {}, clave)
    res = st == 202 and esperar(lambda: sql(f"select count(*) from notificaciones where tipo='resumen_diario_enviado' and created_at >= timestamptz '{inicio}+00'") != '0', 60)
    ok('WF-5 registró el resumen diario: ' + sql("select estado from notificaciones where tipo='resumen_diario_enviado' order by id desc limit 1")) if res else falla(f'Resumen diario: HTTP {st}')

    if '--sin-whatsapp' not in sys.argv:
        paso('WhatsApp en modo simulación (WF-WA)')
        tw = '549261' + str(random.randint(1000000, 9999999))
        guion = ['Hola! Quería hacer una consulta', 'Marta Prueba',
                 'Busco una casa para comprar en Luján de Cuyo, hasta USD 150.000, en los próximos meses',
                 'Por acá por WhatsApp está bien']
        lw = None
        for i, t in enumerate(guion, 1):
            st, _ = http('POST', '/webhook/leads/whatsapp', {'From': f'whatsapp:+{tw}', 'To': 'whatsapp:+14155238886', 'Body': t,
                                                             'ProfileName': 'Marta', 'MessageSid': f'SMprueba{tw}{i}', 'NumMedia': '0'}, form=True)
            if st != 200:
                falla(f'WF-WA respondió {st} al mensaje {i}'); break
            antes = i
            lw = esperar(lambda: sql(f"select id from leads where telefono_cliente like '%{tw[3:]}' order by id limit 1") or
                         (None if int(sql(f"select coalesce(jsonb_array_length(historial),0) from wa_sessions where telefono='{tw}'") or '0') < antes * 2 else 'turno'), 120)
            if lw and lw != 'turno':
                break
            lw = None
        if not lw:  # el último turno guarda la sesión un instante antes de crear el lead
            lw = esperar(lambda: sql(f"select id from leads where telefono_cliente like '%{tw[3:]}' order by id limit 1"), 60)
        if lw:
            creados.append(lw)
            ok(f'Conversación terminada → lead {lw} (canal {sql(f"select canal from leads where id={lw}")})')
            ok('Sesión de WhatsApp cerrada') if sql(f"select count(*) from wa_sessions where telefono='{tw}'") == '0' else falla('La sesión quedó abierta')
            c = esperar(lambda: sql(f"select prioridad from leads where id={lw} and prioridad is not null"), ESPERA_IA)
            ok(f'Lead de WhatsApp clasificado (prioridad {c})') if c else falla('El lead de WhatsApp no se clasificó')
        else:
            falla('La conversación de WhatsApp no terminó en un lead')

    if not CONSERVAR:
        ids = ','.join(str(i) for i in creados)
        sql(f"delete from notificaciones where lead_id in ({ids}); delete from leads where id in ({ids}); "
            f"delete from agentes where email like 'agente_.{sufijo}@example.com'")


if __name__ == '__main__':
    try:
        main()
    except Exception as e:
        falla(f'Error inesperado: {e}')
    print(f'\nVerificaciones correctas: {oks}   Fallas: {len(fallas)}')
    sys.exit(1 if fallas else 0)
