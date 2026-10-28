"""Genera tesis/n8n/workflows/Wf9PropiedadMktF.json (WF-9 · API de propiedades).

El control de acceso se copia tal cual de WF-6 para que los tres endpoints validen la sesión igual
que el resto de la API del panel. Después de importarlo, se reexporta desde n8n.
"""
import json
import sys
import uuid
from pathlib import Path

REPO = Path(sys.argv[1])
WF_DIR = REPO / "tesis" / "n8n" / "workflows"
wf6 = json.loads((WF_DIR / "6JcmAzCZTKcvA3TC.json").read_text(encoding="utf8"))
n6 = {n["name"]: n for n in wf6["nodes"]}
CODIGO_ACCESO = n6["WF6 · Verificar acceso"]["parameters"]["jsCode"]
CODIGO_CONFIRMAR = n6["WF6 · Confirmar acceso"]["parameters"]["jsCode"]
SQL_AGENTE = n6["WF6 · Agente vigente"]["parameters"]["query"]
PG = {"postgres": {"id": "YhzN0n1yayDFJvHa", "name": "Postgres account"}}

nodes, conns = [], {}


def nodo(nombre, tipo, version, x, y, params, **extra):
    n = {"parameters": params, "id": str(uuid.uuid4()), "name": nombre, "type": tipo,
         "typeVersion": version, "position": [x, y]}
    n.update(extra)
    nodes.append(n)
    return nombre


def unir(origen, *destinos):
    """destinos: una lista de nombres por cada salida (if: [verdadero], [falso])."""
    conns[origen] = {"main": [[{"node": d, "type": "main", "index": 0} for d in salida] for salida in destinos]}


def si(nombre, x, y, expresion):
    return nodo(nombre, "n8n-nodes-base.if", 2.2, x, y, {
        "conditions": {
            "options": {"caseSensitive": True, "leftValue": "", "typeValidation": "loose", "version": 2},
            "conditions": [{"id": str(uuid.uuid4()), "leftValue": expresion, "rightValue": True,
                            "operator": {"type": "boolean", "operation": "true", "singleValue": True}}],
            "combinator": "and"},
        "options": {}})


def responder(nombre, x, y, cuerpo, codigo):
    return nodo(nombre, "n8n-nodes-base.respondToWebhook", 1.1, x, y,
                {"respondWith": "json", "responseBody": cuerpo, "options": {"responseCode": codigo}})


def codigo(nombre, x, y, js):
    return nodo(nombre, "n8n-nodes-base.code", 2, x, y, {"jsCode": js})


def sql(nombre, x, y, query, params, **extra):
    return nodo(nombre, "n8n-nodes-base.postgres", 2.6, x, y,
                {"operation": "executeQuery", "query": query, "options": {"queryReplacement": params}},
                credentials=PG, **extra)


def endpoint(clave, ruta, metodo, y, solo_admin, nota):
    """Webhook + acceso. Devuelve el nombre del nodo ¿Autorizado? (salida 0 = autorizado)."""
    nodo(f"st-{clave}", "n8n-nodes-base.stickyNote", 1, -40, y - 120,
         {"content": nota, "height": 420, "width": 1640})
    params = {"path": ruta, "responseMode": "responseNode", "options": {"allowedOrigins": "*"}}
    if metodo == "POST":
        params["httpMethod"] = "POST"
    wh = nodo(f"WF9 · {clave}", "n8n-nodes-base.webhook", 2.1, 0, y, params, webhookId=str(uuid.uuid4()))
    acc = codigo(f"WF9 · Acceso ({clave})", 220, y, CODIGO_ACCESO)
    vig = sql(f"WF9 · Agente vigente ({clave})", 440, y, SQL_AGENTE, "={{ [ $json.usuario?.id ?? -1 ] }}",
              alwaysOutputData=True)
    conf = codigo(f"WF9 · Confirmar acceso ({clave})", 660, y,
                  CODIGO_CONFIRMAR.replace("WF6 · Verificar acceso", f"WF9 · Acceso ({clave})"))
    cond = '={{ $json.acceso_ok && $json.usuario.rol === "admin" }}' if solo_admin else "={{ $json.acceso_ok }}"
    aut = si(f"WF9 · ¿Autorizado? ({clave})", 880, y, cond)
    if solo_admin:
        r401 = responder(f"WF9 · 401 ({clave})", 1100, y + 180,
                         '={{ $json.acceso_ok ? { "ok": false, "error": "Solo un administrador puede hacer esto" } '
                         ': { "ok": false, "error": $json.motivo } }}',
                         "={{ $json.acceso_ok ? 403 : 401 }}")
    else:
        r401 = responder(f"WF9 · 401 ({clave})", 1100, y + 180, '={{ { "ok": false, "error": $json.motivo } }}', 401)
    unir(wh, [acc])
    unir(acc, [vig])
    unir(vig, [conf])
    unir(conf, [aut])
    return aut, r401


COLUMNAS = ("id, titulo, descripcion_corta, descripcion_larga, tipo_operacion, tipo_propiedad, estado, zona, "
            "direccion, ciudad, provincia, ambientes, dormitorios, banos, superficie_m2, superficie_total, piso, "
            "cochera, antiguedad_anios, disposicion, orientacion, apto_credito, acepta_mascotas, amenities, "
            "latitud, longitud, precio, moneda, expensas, url_ficha, destacada, "
            "agente_nombre, agente_telefono, agente_email, updated_at")
# Ids de las fotos de una propiedad, la portada primero (tabla propiedad_fotos).
FOTOS_SQL = ("coalesce((SELECT json_agg(f.id ORDER BY f.orden, f.created_at) FROM propiedad_fotos f "
             "WHERE f.propiedad_id = {p}.id), '[]'::json)")

# ── 1. Listar ─────────────────────────────────────────────────────────────
aut, r401 = endpoint("Propiedades", "propiedades", "GET", 200, False,
                     "## GET /webhook/propiedades[?id=]\nCatálogo completo para el panel (cualquier usuario con sesión). "
                     "Las disponibles primero. Con ?id= devuelve solo esa (página de detalle).")
lst = sql("WF9 · Listar propiedades", 1100, 120,
          f"SELECT {COLUMNAS},\n  {FOTOS_SQL.format(p='propiedades')} AS fotos\nFROM propiedades\n"
          "WHERE $1::bigint = 0 OR id = $1::bigint\n"
          "ORDER BY (estado = 'disponible') DESC, destacada DESC, updated_at DESC, id DESC;",
          "={{ [ Number.parseInt($('WF9 · Propiedades').first().json.query?.id, 10) > 0 ? "
          "Number.parseInt($('WF9 · Propiedades').first().json.query.id, 10) : 0 ] }}", alwaysOutputData=True)
fmt = codigo("WF9 · Formatear propiedades", 1320, 120,
             "// Sin filas, el nodo anterior devuelve un ítem vacío (alwaysOutputData).\n"
             "const propiedades = $input.all().map(i => i.json).filter(p => p && p.id != null);\n"
             "return [{ json: { ok: true, propiedades } }];")
r200 = responder("WF9 · Propiedades 200", 1540, 120, "={{ $json }}", 200)
unir(aut, [lst], [r401])
unir(lst, [fmt])
unir(fmt, [r200])

# ── 2. Guardar (solo admin) ───────────────────────────────────────────────
aut, r401 = endpoint("GuardarPropiedad", "propiedades/guardar", "POST", 760, True,
                     "## POST /webhook/propiedades/guardar (solo administrador)\n"
                     "Sin id crea la propiedad; con id la actualiza. Valida contra listas cerradas.")
val = codigo("WF9 · Validar propiedad", 1100, 680, r"""const b = $input.first().json.body ?? {};
// Valores aceptados: los mismos que usan WF-2 (tipo de propiedad) y WF-4 (matching por operación).
// En el catálogo, 'compra' = propiedad en venta (la busca un lead que quiere comprar).
const OPERACIONES = ['compra', 'alquiler'];
const TIPOS = ['departamento', 'casa', 'local', 'terreno', 'cochera', 'otro'];
const ESTADOS = ['disponible', 'reservada', 'vendida', 'alquilada', 'pausada'];
const DISPOSICIONES = ['frente', 'contrafrente', 'interno', 'lateral'];
const ORIENTACIONES = ['norte', 'sur', 'este', 'oeste', 'noreste', 'noroeste', 'sureste', 'suroeste'];
const errores = [];
const texto = (v, max) => String(v ?? '').trim().slice(0, max);
// Números opcionales: '' = sin dato; si viene algo, tiene que ser un número >= 0.
// Acepta formato argentino: "300.000" = 300000 y "1.250,5" = 1250.5.
const numero = (v, campo, entero) => {
  if (v === undefined || v === null || String(v).trim() === '') return '';
  let s = String(v).trim().replace(/\s/g, '');
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(',', '.');
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0 || (entero && !Number.isInteger(n))) { errores.push(`${campo} inválido`); return ''; }
  return String(n);
};
const id = Number.parseInt(b.id, 10) > 0 ? Number.parseInt(b.id, 10) : 0;
const titulo = texto(b.titulo, 160);
const tipo_operacion = String(b.tipo_operacion ?? '');
const tipo_propiedad = String(b.tipo_propiedad ?? '');
const estado = String(b.estado ?? 'disponible');
const moneda = b.moneda === 'USD' ? 'USD' : 'ARS';
const url_ficha = texto(b.url_ficha, 500);
if (titulo.length < 3) errores.push('El título es obligatorio');
if (!OPERACIONES.includes(tipo_operacion)) errores.push('Operación inválida (venta o alquiler)');
if (!TIPOS.includes(tipo_propiedad)) errores.push('Tipo de propiedad inválido');
if (!ESTADOS.includes(estado)) errores.push('Estado inválido');
if (url_ficha && !/^https?:\/\/\S+$/i.test(url_ficha)) errores.push('El link de la ficha debe empezar con http:// o https://');
const precio = numero(b.precio, 'Precio', false);
// Sí / No / sin dato ('').
const sino = v => (v === true || v === 'true') ? 'true' : (v === false || v === 'false') ? 'false' : '';
const opcion = (v, lista, campo) => { const s = String(v ?? '').trim(); if (s && !lista.includes(s)) errores.push(`${campo} inválida`); return lista.includes(s) ? s : ''; };
const coord = (v, max, campo) => {
  if (v === undefined || v === null || String(v).trim() === '') return '';
  const n = Number(String(v).replace(',', '.'));
  if (!Number.isFinite(n) || Math.abs(n) > max) { errores.push(`${campo} inválida`); return ''; }
  return n.toFixed(6);
};
const latitud = coord(b.latitud, 90, 'Latitud'), longitud = coord(b.longitud, 180, 'Longitud');
if ((latitud === '') !== (longitud === '')) errores.push('La ubicación necesita latitud y longitud');
const amenities = (Array.isArray(b.amenities) ? b.amenities : String(b.amenities ?? '').split(','))
  .map(a => String(a).trim().toLowerCase().slice(0, 60)).filter(Boolean).slice(0, 30);
const datos = {
  id, titulo, tipo_operacion, tipo_propiedad, estado, moneda, url_ficha, precio,
  descripcion_corta: texto(b.descripcion_corta, 500),
  zona: texto(b.zona, 120), direccion: texto(b.direccion, 200), ciudad: texto(b.ciudad, 120),
  ambientes: numero(b.ambientes, 'Ambientes', true), dormitorios: numero(b.dormitorios, 'Dormitorios', true),
  banos: numero(b.banos, 'Baños', true), superficie_m2: numero(b.superficie_m2, 'Superficie', false),
  expensas: numero(b.expensas, 'Expensas', false),
  descripcion_larga: texto(b.descripcion_larga, 5000), provincia: texto(b.provincia, 120),
  superficie_total: numero(b.superficie_total, 'Superficie total', false), piso: numero(b.piso, 'Piso', true),
  cochera: b.cochera === true || b.cochera === 'true',
  antiguedad_anios: numero(b.antiguedad_anios, 'Antigüedad', true),
  disposicion: opcion(b.disposicion, DISPOSICIONES, 'Disposición'),
  orientacion: opcion(b.orientacion, ORIENTACIONES, 'Orientación'),
  apto_credito: sino(b.apto_credito), acepta_mascotas: sino(b.acepta_mascotas),
  amenities: JSON.stringify([...new Set(amenities)]), latitud, longitud,
  destacada: b.destacada === true || b.destacada === 'true',
};
return [{ json: { ...datos, ok: errores.length === 0, error: errores.join('. ') } }];""")
valida = si("WF9 · ¿Propiedad válida?", 1320, 680, "={{ $json.ok }}")
guardar = sql("WF9 · Guardar propiedad", 1540, 600,
              "-- Con id: actualiza (si no existe, no devuelve filas). Sin id: crea.\n"
              "WITH upd AS (\n"
              "  UPDATE propiedades SET\n"
              "    titulo = $2, descripcion_corta = NULLIF($3, ''), tipo_operacion = $4, tipo_propiedad = $5,\n"
              "    estado = $6, zona = NULLIF($7, ''), direccion = NULLIF($8, ''), ciudad = NULLIF($9, ''),\n"
              "    ambientes = NULLIF($10, '')::int, dormitorios = NULLIF($11, '')::int, banos = NULLIF($12, '')::int,\n"
              "    superficie_m2 = NULLIF($13, '')::numeric, precio = NULLIF($14, '')::numeric, moneda = $15,\n"
              "    expensas = NULLIF($16, '')::numeric, url_ficha = NULLIF($17, ''), destacada = $18::boolean,\n"
              "    descripcion_larga = NULLIF($19, ''), provincia = NULLIF($20, ''),\n"
              "    superficie_total = NULLIF($21, '')::numeric, piso = NULLIF($22, '')::int, cochera = $23::boolean,\n"
              "    antiguedad_anios = NULLIF($24, '')::int, disposicion = NULLIF($25, ''), orientacion = NULLIF($26, ''),\n"
              "    apto_credito = NULLIF($27, '')::boolean, acepta_mascotas = NULLIF($28, '')::boolean,\n"
              "    amenities = ARRAY(SELECT json_array_elements_text($29::json)),\n"
              "    latitud = NULLIF($30, '')::numeric, longitud = NULLIF($31, '')::numeric, updated_at = NOW()\n"
              "  WHERE id = $1::bigint AND $1::bigint > 0\n"
              f"  RETURNING {COLUMNAS}\n"
              "), ins AS (\n"
              "  INSERT INTO propiedades (titulo, descripcion_corta, tipo_operacion, tipo_propiedad, estado, zona,\n"
              "    direccion, ciudad, ambientes, dormitorios, banos, superficie_m2, precio, moneda, expensas,\n"
              "    url_ficha, destacada, descripcion_larga, provincia, superficie_total, piso, cochera,\n"
              "    antiguedad_anios, disposicion, orientacion, apto_credito, acepta_mascotas, amenities, latitud, longitud)\n"
              "  SELECT $2, NULLIF($3, ''), $4, $5, $6, NULLIF($7, ''), NULLIF($8, ''), NULLIF($9, ''),\n"
              "    NULLIF($10, '')::int, NULLIF($11, '')::int, NULLIF($12, '')::int, NULLIF($13, '')::numeric,\n"
              "    NULLIF($14, '')::numeric, $15, NULLIF($16, '')::numeric, NULLIF($17, ''), $18::boolean,\n"
              "    NULLIF($19, ''), coalesce(NULLIF($20, ''), 'Mendoza'), NULLIF($21, '')::numeric, NULLIF($22, '')::int,\n"
              "    $23::boolean, NULLIF($24, '')::int, NULLIF($25, ''), NULLIF($26, ''), NULLIF($27, '')::boolean,\n"
              "    NULLIF($28, '')::boolean, ARRAY(SELECT json_array_elements_text($29::json)),\n"
              "    NULLIF($30, '')::numeric, NULLIF($31, '')::numeric\n"
              "  WHERE $1::bigint = 0\n"
              f"  RETURNING {COLUMNAS}\n"
              ")\n"
              "SELECT * FROM upd UNION ALL SELECT * FROM ins;",
              "={{ [ $json.id, $json.titulo, $json.descripcion_corta, $json.tipo_operacion, $json.tipo_propiedad, "
              "$json.estado, $json.zona, $json.direccion, $json.ciudad, $json.ambientes, $json.dormitorios, "
              "$json.banos, $json.superficie_m2, $json.precio, $json.moneda, $json.expensas, $json.url_ficha, "
              "$json.destacada, $json.descripcion_larga, $json.provincia, $json.superficie_total, $json.piso, "
              "$json.cochera, $json.antiguedad_anios, $json.disposicion, $json.orientacion, $json.apto_credito, "
              "$json.acepta_mascotas, $json.amenities, $json.latitud, $json.longitud ] }}",
              alwaysOutputData=True, onError="continueRegularOutput")
guardada = si("WF9 · ¿Guardada?", 1760, 600, "={{ $json.id != null }}")
r_ok = responder("WF9 · Propiedad 200", 1980, 520, '={{ { "ok": true, "propiedad": $json } }}', 200)
r_404 = responder("WF9 · Propiedad 404", 1980, 680,
                  '={{ { "ok": false, "error": $json.error ? "No se pudo guardar la propiedad" '
                  ': "La propiedad no existe" } }}',
                  "={{ $json.error ? 500 : 404 }}")
r_400 = responder("WF9 · Propiedad 400", 1540, 800, '={{ { "ok": false, "error": $json.error } }}', 400)
unir(aut, [val], [r401])
unir(val, [valida])
unir(valida, [guardar], [r_400])
unir(guardar, [guardada])
unir(guardada, [r_ok], [r_404])

# ── 3. Sugeridas para un lead ─────────────────────────────────────────────
aut, r401 = endpoint("Sugeridas", "propiedades/sugeridas", "GET", 1320, False,
                     "## GET /webhook/propiedades/sugeridas?lead_id=\n"
                     "Propiedades para ofrecerle a un lead, como lo haría un asesor: entiende el pedido (zona, "
                     "tipo, dormitorios, presupuesto), descarta lo que no sirve y separa en grupos: las que "
                     "cumplen todo, las parecidas (una sola cosa distinta) y las que se pasan un poco del "
                     "presupuesto. Cada propiedad lleva el detalle de qué cumple y qué no. Sin Gemini.")
vlead = codigo("WF9 · Validar lead", 1100, 1240,
               "const q = $input.first().json.query ?? {};\n"
               "const lead_id = Number.parseInt(q.lead_id, 10);\n"
               "return [{ json: { lead_id: lead_id > 0 ? lead_id : -1 } }];")
leer_pedido = sql("WF9 · Leer pedido y candidatas", 1320, 1240, f"""-- Todo lo que necesita "Armar sugerencias": el pedido del lead (con todo lo que escribió), las zonas de
-- Mendoza, las propiedades disponibles de la misma operación y lo que ya se le envió (notas "Le envié ...").
WITH l AS (
  SELECT id, tipo_operacion, tipo_propiedad, zona_interes, presupuesto_monto, presupuesto_moneda,
         concat_ws(' ', mensaje, (SELECT string_agg(mensaje_raw, ' ') FROM lead_interactions i WHERE i.lead_id = leads.id)) AS texto
  FROM leads WHERE id = $1::bigint
)
SELECT l.*,
  (SELECT string_agg(descripcion, ' ') FROM lead_events
    WHERE lead_id = l.id AND tipo_evento = 'nota_agente' AND descripcion LIKE '%Le envié%') AS enviados,
  (SELECT coalesce(json_agg(z), '[]'::json) FROM (
     SELECT nombre, latitud::float AS lat, longitud::float AS lng, alias FROM zonas) z) AS zonas,
  (SELECT coalesce(json_agg(p), '[]'::json) FROM (
     SELECT p.id, p.titulo, p.descripcion_corta, p.tipo_operacion, p.tipo_propiedad, p.zona, p.direccion,
            p.ambientes, p.dormitorios, p.banos, p.superficie_m2, p.cochera, p.apto_credito, p.acepta_mascotas,
            p.amenities, p.antiguedad_anios, p.latitud::float AS latitud, p.longitud::float AS longitud,
            p.precio, p.moneda, p.expensas, p.url_ficha, p.destacada, p.agente_nombre, p.agente_telefono,
            {FOTOS_SQL.format(p='p')} AS fotos
     FROM propiedades p
     WHERE p.estado = 'disponible'
       AND (l.tipo_operacion = 'consulta_general' OR p.tipo_operacion = l.tipo_operacion)
       AND l.tipo_operacion IS DISTINCT FROM 'venta') p) AS candidatas
FROM l;""", "={{ [ $json.lead_id ] }}", alwaysOutputData=True)
armar = codigo("WF9 · Armar sugerencias", 1540, 1240, r"""// Sugerencias como las haría un asesor (Cap. 4): 1) entender el pedido, 2) descartar lo que no sirve,
// 3) ordenar por parecido real (cercanía, dormitorios, precio) y 4) separar en grupos sin mezclarlos.
const r = $input.first().json;
if (!r.id) return [{ json: { ok: false, codigo: 404, error: 'Lead no encontrado' } }];

// Tipo de cambio para comparar precios en otra moneda (variable TIPO_CAMBIO_USD). Sin configurar, no
// se convierte: el precio queda como "sin comparar".
const TC = Number($env.TIPO_CAMBIO_USD) || 0;
const ORDINALES = { '1ra': 'primera', '1era': 'primera', '2da': 'segunda', '3ra': 'tercera', '4ta': 'cuarta',
  '5ta': 'quinta', '6ta': 'sexta' };
const norm = (s) => ' ' + String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim()
  .split(' ').map(w => ORDINALES[w] ?? w).join(' ') + ' ';
// Alias genéricos: solo cuentan si no aparece una zona más específica ("centro de Maipú" es Maipú).
const GENERICOS = new Set(['centro', 'ciudad', 'capital', 'quinta', 'el parque', 'microcentro']);
const zonas = (r.zonas ?? []).map(z => ({ ...z, alias: [norm(z.nombre).trim(), ...(z.alias ?? [])] }));
function buscarZona(texto) {
  const t = norm(texto);
  let mejor = null;
  for (const z of zonas) for (const a of z.alias) {
    if (!t.includes(' ' + a + ' ')) continue;
    const peso = (GENERICOS.has(a) ? 0 : 1000) + a.length;
    if (!mejor || peso > mejor.peso) mejor = { zona: z, peso };
  }
  return mejor?.zona ?? null;
}
const km = (a, b) => {
  const rad = (g) => g * Math.PI / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
};

// ── 1. Entender el pedido ──
const texto = norm(r.texto);
const NUM = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5 };
const numero = (w) => NUM[w] ?? Number(w);
const mDorm = texto.match(/ (\d|un|una|uno|dos|tres|cuatro|cinco) (?:dormitorios?|dorm|habitacion(?:es)?|cuartos?|hab) /);
const mAmb = texto.match(/ (\d|un|uno|dos|tres|cuatro|cinco) (?:ambientes?|amb) /);
let dormitorios = mDorm ? numero(mDorm[1]) : null;
let ambientes = mAmb ? numero(mAmb[1]) : null;
if (/ mono ?ambientes? /.test(texto)) { dormitorios ??= 0; ambientes ??= 1; }
if (dormitorios == null && ambientes != null) dormitorios = Math.max(0, ambientes - 1);
const EXTRAS = [
  { clave: 'cochera', etiqueta: 'Cochera', re: / (cochera|garage|garaje) /, tiene: p => p.cochera === true },
  { clave: 'mascotas', etiqueta: 'Acepta mascotas', re: / (mascotas?|perros?|gatos?) /, tiene: p => p.acepta_mascotas === true },
  { clave: 'patio', etiqueta: 'Patio o jardín', re: / (patio|jardin|parque) /, tiene: p => (p.amenities ?? []).some(a => /patio|jard|parque/.test(norm(a))) },
  { clave: 'pileta', etiqueta: 'Pileta', re: / (pileta|piscina) /, tiene: p => (p.amenities ?? []).some(a => /pileta|piscina/.test(norm(a))) },
  { clave: 'amoblado', etiqueta: 'Amoblado', re: / (amoblado|amueblado) /, tiene: p => (p.amenities ?? []).some(a => /amoblad|amueblad/.test(norm(a))) },
].filter(e => e.re.test(texto));
const zonaPedida = buscarZona(r.zona_interes) ?? (r.zona_interes ? null : buscarZona(r.texto));
const tipoPedido = ['departamento', 'casa', 'local', 'terreno', 'cochera'].includes(r.tipo_propiedad) ? r.tipo_propiedad : null;
const monto = Number(r.presupuesto_monto) || null;
const moneda = r.presupuesto_moneda || null;
const pedido = {
  operacion: r.tipo_operacion, tipo: tipoPedido,
  zona: zonaPedida?.nombre ?? r.zona_interes ?? null, zona_reconocida: !!zonaPedida,
  dormitorios, ambientes, presupuesto: monto ? { monto, moneda } : null,
  extras: EXTRAS.map(e => e.etiqueta),
};
if (r.tipo_operacion === 'venta')
  return [{ json: { ok: true, lead_id: Number(r.id), tipo_operacion: 'venta', pedido, grupos: [], total_candidatas: 0, descartadas: 0 } }];

// ── 2 y 3. Evaluar cada propiedad: qué cumple, qué no ──
const precioTxt = (v, mon) => `${mon} ${Math.round(v).toLocaleString('es-AR')}`;
const evaluadas = (r.candidatas ?? []).map(p => {
  const criterios = [];
  // Tipo
  if (tipoPedido) criterios.push(p.tipo_propiedad === tipoPedido
    ? { clave: 'tipo', estado: 'ok', texto: `Es ${p.tipo_propiedad}` }
    : { clave: 'tipo', estado: 'no', texto: `Es ${p.tipo_propiedad} (pidió ${tipoPedido})` });
  // Zona: por distancia si se conoce la ubicación; si no, por nombre.
  let distancia = null;
  if (zonaPedida) {
    const zp = buscarZona(p.zona);
    const pos = p.latitud != null && p.longitud != null ? { lat: p.latitud, lng: p.longitud } : zp;
    if (pos) {
      distancia = Math.round(km(zonaPedida, pos) * 10) / 10;
      const misma = zp?.nombre === zonaPedida.nombre || distancia <= 3;
      criterios.push(misma ? { clave: 'zona', estado: 'ok', texto: `En ${zonaPedida.nombre}` }
        : distancia <= 12 ? { clave: 'zona', estado: 'cerca', texto: `A ${Math.round(distancia)} km de ${zonaPedida.nombre}${zp ? ` (${zp.nombre})` : ''}` }
        : { clave: 'zona', estado: 'no', texto: `A ${Math.round(distancia)} km de ${zonaPedida.nombre}` });
    } else criterios.push({ clave: 'zona', estado: 'sd', texto: 'Sin ubicación cargada' });
  } else if (r.zona_interes) {
    const igual = norm(p.zona).includes(norm(r.zona_interes)) || norm(r.zona_interes).includes(norm(p.zona));
    criterios.push(igual ? { clave: 'zona', estado: 'ok', texto: `En ${r.zona_interes}` }
      : { clave: 'zona', estado: 'sd', texto: `No reconozco la zona «${r.zona_interes}»` });
  }
  // Dormitorios (solo viviendas)
  if (dormitorios != null && ['departamento', 'casa'].includes(p.tipo_propiedad)) {
    const pd = p.dormitorios ?? (p.ambientes != null ? Math.max(0, p.ambientes - 1) : null);
    const txt = (n) => n === 0 ? 'monoambiente' : `${n} dorm.`;
    criterios.push(pd == null ? { clave: 'dormitorios', estado: 'sd', texto: 'Dormitorios sin cargar' }
      : pd >= dormitorios ? { clave: 'dormitorios', estado: 'ok', texto: `${txt(pd)}` }
      : pd === dormitorios - 1 ? { clave: 'dormitorios', estado: 'cerca', texto: `${txt(pd)} (pidió ${txt(dormitorios)})` }
      : { clave: 'dormitorios', estado: 'no', texto: `${txt(pd)} (pidió ${txt(dormitorios)})` });
  }
  // Precio: tope del cliente + 10 %; hasta + 30 % es "si amplía el presupuesto".
  let diferencia = null;
  if (monto && p.precio != null) {
    let precio = Number(p.precio);
    const otra = p.moneda !== moneda;
    if (otra && TC) precio = p.moneda === 'USD' ? precio * TC : precio / TC;
    if (otra && !TC) criterios.push({ clave: 'precio', estado: 'sd', texto: `Precio en ${p.moneda} (pidió en ${moneda})` });
    else {
      diferencia = Math.round((precio / monto - 1) * 100);
      const conv = otra ? ` ≈ ${precioTxt(precio, moneda)}` : '';
      criterios.push(diferencia <= 0 ? { clave: 'precio', estado: 'ok', texto: diferencia < -40 ? `${-diferencia} % más barata${conv}` : `Dentro del presupuesto${conv}` }
        : diferencia <= 10 ? { clave: 'precio', estado: 'ok', texto: `${diferencia} % arriba del presupuesto${conv}` }
        : diferencia <= 30 ? { clave: 'precio', estado: 'cerca', texto: `${diferencia} % arriba del presupuesto${conv}` }
        : { clave: 'precio', estado: 'no', texto: `${diferencia} % arriba del presupuesto${conv}` });
    }
  }
  const extras = EXTRAS.map(e => ({ etiqueta: e.etiqueta, tiene: e.tiene(p) }));
  const ya_enviada = !!r.enviados && r.enviados.includes(p.titulo);
  return { ...p, criterios, extras, distancia_km: distancia, diferencia_precio_pct: diferencia, ya_enviada };
});

// ── 4. Grupos: una propiedad con algo que "no" sirve se descarta; con una sola cosa "cerca", es parecida.
const grupos = { cumplen: [], parecidas: [], presupuesto: [], alternativas: [] };
let descartadas = 0;
const resto = [];
for (const p of evaluadas) {
  const est = (c) => p.criterios.find(x => x.clave === c)?.estado;
  const cerca = p.criterios.filter(c => c.estado === 'cerca');
  if (p.criterios.some(c => c.estado === 'no') || cerca.length > 1) {
    descartadas++;
    if (est('tipo') !== 'no') resto.push(p);
    continue;
  }
  if (cerca.length === 0) grupos.cumplen.push(p);
  else if (est('precio') === 'cerca') grupos.presupuesto.push(p);
  else grupos.parecidas.push(p);
}
// Si nada sirve, un asesor igual muestra lo menos alejado del pedido, aclarando que no cumple:
// las que tienen menos diferencias (nunca otro tipo de propiedad).
const desvio = (p) => p.criterios.filter(c => c.estado === 'no').length * 2 + p.criterios.filter(c => c.estado === 'cerca').length;
if (!grupos.cumplen.length && !grupos.parecidas.length && !grupos.presupuesto.length)
  grupos.alternativas = resto.sort((a, b) => desvio(a) - desvio(b) || (a.distancia_km ?? 99) - (b.distancia_km ?? 99));
// Dentro de cada grupo: lo que ya se le envió al final, después cercanía, extras pedidos, precio y destacada.
const orden = (a, b) => (a.ya_enviada - b.ya_enviada)
  || ((a.distancia_km ?? 99) - (b.distancia_km ?? 99))
  || (b.extras.filter(e => e.tiene).length - a.extras.filter(e => e.tiene).length)
  || (Math.abs(a.diferencia_precio_pct ?? 0) - Math.abs(b.diferencia_precio_pct ?? 0))
  || (b.destacada - a.destacada);
const LIMITE = { cumplen: 6, parecidas: 4, presupuesto: 3, alternativas: 3 };
const salida = Object.entries(grupos).map(([clave, items]) => ({ clave, total: items.length,
  // Las alternativas ya vienen ordenadas por cuánto se alejan del pedido.
  items: (clave === 'alternativas' ? items : items.sort(orden)).slice(0, LIMITE[clave]) }));
return [{ json: { ok: true, lead_id: Number(r.id), tipo_operacion: r.tipo_operacion, pedido, grupos: salida,
  total_candidatas: evaluadas.length, descartadas } }];""")
r_sug = responder("WF9 · Sugeridas 200", 1760, 1240,
                  '={{ $json.ok ? $json : { "ok": false, "error": $json.error } }}',
                  "={{ $json.ok ? 200 : 404 }}")
unir(aut, [vlead], [r401])
unir(vlead, [leer_pedido])
unir(leer_pedido, [armar])
unir(armar, [r_sug])

# ── 4. Conversación de un lead ────────────────────────────────────────────
aut, r401 = endpoint("Conversacion", "leads/conversacion", "GET", 1880, False,
                     "## GET /webhook/leads/conversacion?lead_id=\n"
                     "Mensajes del cliente (consulta original y cada vez que volvió a escribir) y emails de "
                     "seguimiento con su texto. Las notas y eventos los da WF-7 (leads/detalle).")
vconv = codigo("WF9 · Validar lead (Conversacion)", 1100, 1800,
               "const q = $input.first().json.query ?? {};\n"
               "const lead_id = Number.parseInt(q.lead_id, 10);\n"
               "return [{ json: { lead_id: lead_id > 0 ? lead_id : -1 } }];")
conv = sql("WF9 · Leer conversación", 1320, 1800, """SELECT l.id AS lead_id, l.canal,
  coalesce((SELECT json_agg(m ORDER BY m.created_at, m.id) FROM (
     SELECT id, mensaje_raw AS texto, created_at FROM lead_interactions WHERE lead_id = l.id) m), '[]'::json) AS mensajes,
  coalesce((SELECT json_agg(s ORDER BY coalesce(s.enviado_at, s.programado_para), s.id) FROM (
     SELECT id, asunto_email, cuerpo_email, estado, accion_agente, intento_actual, intentos_max,
            programado_para, enviado_at
     FROM seguimientos WHERE lead_id = l.id) s), '[]'::json) AS emails,
  -- Otras consultas de la misma persona (mismo cliente, teléfono o email): WF-1 crea un lead nuevo
  -- cada vez que escribe algo distinto, y el agente tiene que verlas juntas.
  coalesce((SELECT json_agg(o ORDER BY o.fecha_creacion DESC) FROM (
     SELECT o.id, o.fecha_creacion, o.estado, o.canal, o.prioridad, left(o.mensaje, 160) AS mensaje,
            coalesce(a.nombre, o.agente_nombre) AS agente_nombre
     FROM leads o LEFT JOIN agentes a ON a.id = o.agente_id
     WHERE o.id <> l.id
       AND ((l.customer_id IS NOT NULL AND o.customer_id = l.customer_id)
            OR normalizar_telefono(o.telefono_cliente) = normalizar_telefono(l.telefono_cliente)
            OR lower(o.email_cliente) = lower(l.email_cliente))) o), '[]'::json) AS otros_leads
FROM leads l WHERE l.id = $1::bigint;""", "={{ [ $json.lead_id ] }}", alwaysOutputData=True)
r_conv = responder("WF9 · Conversacion 200", 1540, 1800,
                   '={{ $json.lead_id ? { "ok": true, "lead_id": Number($json.lead_id), "canal": $json.canal, '
                   '"mensajes": $json.mensajes, "emails": $json.emails, "otros_leads": $json.otros_leads } : { "ok": false, "error": "Lead no encontrado" } }}',
                   "={{ $json.lead_id ? 200 : 404 }}")
unir(aut, [vconv], [r401])
unir(vconv, [conv])
unir(conv, [r_conv])

# ── 5. Subir una foto (solo admin) ────────────────────────────────────────
MAX_FOTOS = 20
LISTA_FOTOS = ("SELECT $1::bigint AS propiedad_id, " + FOTOS_SQL.format(p="x") + " AS fotos "
               "FROM (SELECT $1::bigint AS id) x;")
aut, r401 = endpoint("SubirFoto", "propiedades/fotos/subir", "POST", 2440, True,
                     "## POST /webhook/propiedades/fotos/subir (solo administrador)\n"
                     "Body: { propiedad_id, imagen: 'data:image/jpeg;base64,...' }. El panel ya la achicó "
                     f"(máx. 1600 px). Hasta {MAX_FOTOS} fotos por propiedad. Devuelve la lista de fotos.")
vfoto = codigo("WF9 · Validar foto", 1100, 2360, r"""const b = $input.first().json.body ?? {};
const propiedad_id = Number.parseInt(b.propiedad_id, 10);
const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+=*)$/.exec(String(b.imagen ?? ''));
const errores = [];
if (!(propiedad_id > 0)) errores.push('Falta la propiedad');
if (!m) errores.push('La foto tiene que ser JPG, PNG o WEBP');
const bytes = m ? Math.floor(m[2].length * 3 / 4) : 0;
if (bytes > 5 * 1024 * 1024) errores.push('La foto pesa más de 5 MB');
return [{ json: { ok: errores.length === 0, error: errores.join('. '), propiedad_id,
                  mime: m ? m[1] : '', b64: m ? m[2] : '', bytes } }];""")
fvalida = si("WF9 · ¿Foto válida?", 1320, 2360, "={{ $json.ok }}")
insertar = sql("WF9 · Guardar foto", 1540, 2280,
               "-- Va al final de la lista; si la propiedad no existe o ya tiene el máximo, no inserta.\n"
               "INSERT INTO propiedad_fotos (propiedad_id, orden, mime, datos, bytes)\n"
               "SELECT p.id, coalesce((SELECT max(orden) + 1 FROM propiedad_fotos WHERE propiedad_id = p.id), 0),\n"
               "       $2, decode($3, 'base64'), $4::int\n"
               "FROM propiedades p\n"
               f"WHERE p.id = $1::bigint AND (SELECT count(*) FROM propiedad_fotos WHERE propiedad_id = p.id) < {MAX_FOTOS}\n"
               "RETURNING id, propiedad_id;",
               "={{ [ $json.propiedad_id, $json.mime, $json.b64, $json.bytes ] }}",
               alwaysOutputData=True)
subida = si("WF9 · ¿Foto guardada?", 1760, 2280, "={{ $json.id != null }}")
lista_sub = sql("WF9 · Fotos de la propiedad (subir)", 1980, 2200, LISTA_FOTOS,
                "={{ [ $json.propiedad_id ] }}")
r_sub = responder("WF9 · Foto 200", 2200, 2200,
                  '={{ { "ok": true, "propiedad_id": Number($json.propiedad_id), "fotos": $json.fotos } }}', 200)
r_sub409 = responder("WF9 · Foto 409", 1980, 2380,
                     f'={{{{ {{ "ok": false, "error": "No existe la propiedad o ya tiene {MAX_FOTOS} fotos" }} }}}}',
                     409)
r_sub400 = responder("WF9 · Foto 400", 1540, 2480, '={{ { "ok": false, "error": $json.error } }}', 400)
unir(aut, [vfoto], [r401])
unir(vfoto, [fvalida])
unir(fvalida, [insertar], [r_sub400])
unir(insertar, [subida])
unir(subida, [lista_sub], [r_sub409])
unir(lista_sub, [r_sub])

# ── 6. Borrar una foto o hacerla portada (solo admin) ─────────────────────
aut, r401 = endpoint("EditarFoto", "propiedades/fotos/editar", "POST", 3000, True,
                     "## POST /webhook/propiedades/fotos/editar (solo administrador)\n"
                     "Body: { id, accion: 'borrar' | 'portada' }. Devuelve la lista de fotos de la propiedad.")
vedit = codigo("WF9 · Validar edición de foto", 1100, 2920, r"""const b = $input.first().json.body ?? {};
const id = String(b.id ?? '').toLowerCase();
const accion = String(b.accion ?? '');
const ok = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id) && ['borrar', 'portada'].includes(accion);
return [{ json: { ok, id, accion, error: ok ? '' : 'Foto o acción inválida' } }];""")
evalida = si("WF9 · ¿Edición válida?", 1320, 2920, "={{ $json.ok }}")
editar = sql("WF9 · Editar foto", 1540, 2840,
             "-- La portada es la de menor orden: se le pone uno menos que la primera.\n"
             "WITH b AS (\n"
             "  DELETE FROM propiedad_fotos WHERE id = $1::uuid AND $2 = 'borrar' RETURNING propiedad_id\n"
             "), p AS (\n"
             "  UPDATE propiedad_fotos f SET orden = (SELECT min(orden) - 1 FROM propiedad_fotos WHERE propiedad_id = f.propiedad_id)\n"
             "  WHERE f.id = $1::uuid AND $2 = 'portada' RETURNING f.propiedad_id\n"
             ")\n"
             "SELECT propiedad_id FROM b UNION ALL SELECT propiedad_id FROM p;",
             "={{ [ $json.id, $json.accion ] }}", alwaysOutputData=True)
editada = si("WF9 · ¿Foto editada?", 1760, 2840, "={{ $json.propiedad_id != null }}")
lista_ed = sql("WF9 · Fotos de la propiedad (editar)", 1980, 2760, LISTA_FOTOS,
               "={{ [ $json.propiedad_id ] }}")
r_ed = responder("WF9 · Edición 200", 2200, 2760,
                 '={{ { "ok": true, "propiedad_id": Number($json.propiedad_id), "fotos": $json.fotos } }}', 200)
r_ed404 = responder("WF9 · Edición 404", 1980, 2940, '={{ { "ok": false, "error": "La foto no existe" } }}', 404)
r_ed400 = responder("WF9 · Edición 400", 1540, 3040, '={{ { "ok": false, "error": $json.error } }}', 400)
unir(aut, [vedit], [r401])
unir(vedit, [evalida])
unir(evalida, [editar], [r_ed400])
unir(editar, [editada])
unir(editada, [lista_ed], [r_ed404])
unir(lista_ed, [r_ed])

# ── 7. Ver una foto (público) ─────────────────────────────────────────────
# Sin sesión: lo usan las etiquetas <img> del panel y los links que el agente le manda al cliente.
# El id es un UUID aleatorio, así que no se pueden recorrer las fotos probando números.
y = 3560
nodo("st-VerFoto", "n8n-nodes-base.stickyNote", 1, -40, y - 120,
     {"content": "## GET /webhook/propiedades/foto?id=\nDevuelve la imagen (público, sin sesión). "
                 "Se cachea un día en el navegador.", "height": 420, "width": 1640})
whf = nodo("WF9 · VerFoto", "n8n-nodes-base.webhook", 2.1, 0, y,
           {"path": "propiedades/foto", "responseMode": "responseNode", "options": {"allowedOrigins": "*"}},
           webhookId=str(uuid.uuid4()))
vver = codigo("WF9 · Validar id de foto", 220, y,
              "const id = String($input.first().json.query?.id ?? '').toLowerCase();\n"
              "const ok = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id);\n"
              "return [{ json: { id: ok ? id : '00000000-0000-0000-0000-000000000000' } }];")
leer = sql("WF9 · Leer foto", 440, y,
           "SELECT mime, encode(datos, 'base64') AS b64 FROM propiedad_fotos WHERE id = $1::uuid;",
           "={{ [ $json.id ] }}", alwaysOutputData=True)
existe = si("WF9 · ¿Existe la foto?", 660, y, "={{ !!$json.b64 }}")
abin = codigo("WF9 · Armar imagen", 880, y - 80,
              "const { mime, b64 } = $input.first().json;\n"
              "const ext = mime.split('/')[1].replace('jpeg', 'jpg');\n"
              "return [{ json: { mime }, binary: { data: { data: b64, mimeType: mime, fileName: `foto.${ext}` } } }];")
r_img = nodo("WF9 · Foto (imagen)", "n8n-nodes-base.respondToWebhook", 1.1, 1100, y - 80, {
    "respondWith": "binary", "inputDataFieldName": "data",
    "options": {"responseHeaders": {"entries": [
        {"name": "Content-Type", "value": "={{ $json.mime }}"},
        {"name": "Cache-Control", "value": "public, max-age=86400"}]}}})
r_img404 = responder("WF9 · Foto 404", 880, y + 100, '={{ { "ok": false, "error": "La foto no existe" } }}', 404)
unir(whf, [vver])
unir(vver, [leer])
unir(leer, [existe])
unir(existe, [abin], [r_img404])
unir(abin, [r_img])

# ── Errores ───────────────────────────────────────────────────────────────
nodo("st-err", "n8n-nodes-base.stickyNote", 1, -40, 4120, {"content": "### Error handler", "height": 192,
                                                            "width": 704, "color": 3})
et = nodo("WF9 · Error Trigger", "n8n-nodes-base.errorTrigger", 1, 0, 4180, {}, alwaysOutputData=True)
pe = codigo("WF9 · Preparar log error", 220, 4180,
            n6["WF6 · Preparar log error"]["parameters"]["jsCode"].replace("WF-6 Obtener Leads", "WF-9 Propiedades"))
ge = sql("WF9 · Guardar error en DB", 440, 4180, n6["WF6 · Guardar error en DB"]["parameters"]["query"],
         n6["WF6 · Guardar error en DB"]["parameters"]["options"]["queryReplacement"], alwaysOutputData=True)
unir(et, [pe])
unir(pe, [ge])

wf = {
    "id": "Wf9PropiedadMktF",
    "name": "WF-9 · API de propiedades y conversación",
    "description": None,
    "active": False,
    "isArchived": False,
    "nodes": nodes,
    "connections": conns,
    "settings": {"executionOrder": "v1", "binaryMode": "separate", "callerPolicy": "workflowsFromSameOwner"},
    "staticData": None,
    "meta": None,
    "pinData": {},
    "versionId": str(uuid.uuid4()),
    "tags": [],
}
salida = WF_DIR / "Wf9PropiedadMktF.json"
salida.write_text(json.dumps(wf, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
print("escrito", salida, len(nodes), "nodos")
