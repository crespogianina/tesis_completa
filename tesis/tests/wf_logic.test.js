// Ejecuta el código REAL de los nodos (extraído de los JSON de n8n), sin levantar n8n.
// Uso:  node tests/wf_logic.test.js            (compara v1 vs v2 con casos sintéticos)
//       node tests/wf_logic.test.js corpus.csv (evalúa contra el corpus real; ver README de tests)
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const W = path.join(__dirname, '..', 'n8n', 'workflows');
const code = (file, name) => {
  const d = JSON.parse(fs.readFileSync(path.join(W, file), 'utf8'));
  return d.nodes.find(n => n.name === name).parameters.jsCode;
};
const run = (js, json) =>
  new Function('$input', 'require', js)({ first: () => ({ json }) }, require)[0].json;

const hashJs  = code('ZZsYDeCiTlO8I4Ut.json', 'WF1 · Generar hash SHA-256');
const scoreJs = code('7zbUYYpe0woZtTr4.json', 'WF2 · Calcular score');
const hash = (d) => run(hashJs, d).lead_hash;

// v1 (referencia, tal como estaba en el repo)
const hashV1 = (data) => {
  const partes = [
    (data.telefono ?? '').trim(),
    (data.email ?? '').toLowerCase().trim(),
    (data.mensaje ?? '').toLowerCase().trim().replace(/\s+/g, ' ').substring(0, 100),
  ].filter(Boolean);
  return crypto.createHash('sha256').update(partes.join('::')).digest('hex');
};

let fails = 0;
const check = (name, cond) => { if (!cond) fails++; console.log((cond ? 'OK  ' : 'FAIL') + ' ' + name); };

if (process.argv[2]) {
  // Modo corpus: el CSV de scripts/generar_corpus.py (se leen las columnas por nombre:
  // id, grupo_duplicado, telefono, email, nombre, mensaje, canal).
  // Las filas con el mismo grupo_duplicado deben dar el mismo hash; grupos distintos, hash distinto.
  const [cab, ...lineas] = fs.readFileSync(process.argv[2], 'utf8').trim().split(/\r?\n/)
    .map(l => l.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map(c => c.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"')));
  const rows = lineas.map(l => Object.fromEntries(cab.map((k, i) => [k, l[i] ?? ''])));
  const groups = {};
  rows.forEach(({ id, grupo_duplicado: g, telefono, email, nombre, mensaje, canal }) => {
    if (!g) return;
    (groups[g] ??= []).push({ id, h1: hashV1({ telefono, email, mensaje }), h2: hash({ telefono, email, nombre, mensaje, canal }) });
  });
  let fn1 = 0, fn2 = 0, fp = 0; const hs = {};
  Object.entries(groups).forEach(([g, items]) => {
    if (new Set(items.map(i => i.h1)).size > 1) fn1++;
    if (new Set(items.map(i => i.h2)).size > 1) { fn2++; console.log('  falso negativo v2 en grupo', g, items.map(i => i.id)); }
    const h = items[0].h2; if (hs[h] && hs[h] !== g) { fp++; console.log('  falso positivo v2:', g, 'vs', hs[h]); } hs[h] = g;
  });
  console.log(`grupos: ${Object.keys(groups).length} | grupos rotos v1: ${fn1} | falsos neg v2: ${fn2} | falsos pos v2: ${fp}`);
  process.exit(fn2 + fp ? 1 : 0);
}

// ── Casos sintéticos de deduplicación ─────────────────────────
const base = { nombre: 'Ana', telefono: '2615551234', email: '', canal: 'web', mensaje: 'Busco departamento de 2 ambientes en Godoy Cruz para alquilar' };
const dup = [
  ['reenvío idéntico',                  base, { ...base }],
  ['teléfono con otro formato',         base, { ...base, telefono: '+54 9 261 555-1234' }],
  ['mensaje con mayúsculas/tildes/puntuación', base, { ...base, mensaje: 'BUSCO departamento de 2 ambientes, en Godoy Cruz, para alquilar!!' }],
  ['segundo envío agrega email',        base, { ...base, email: 'ana@mail.com' }],
  ['mismo mensaje por otro canal',      base, { ...base, canal: 'whatsapp' }],
  ['espacios de más',                   base, { ...base, mensaje: '  Busco  departamento de 2 ambientes   en Godoy Cruz para alquilar ' }],
];
const distinct = [
  ['mismo teléfono, otra consulta',     base, { ...base, mensaje: 'Quiero comprar un terreno en Luján de Cuyo' }],
  ['otro teléfono, mismo mensaje',      base, { ...base, telefono: '2614009999' }],
  ['prefijo de 100+ chars igual, final distinto',
    { ...base, mensaje: 'A'.repeat(0) + 'Busco casa de tres dormitorios con jardín y cochera en Chacras de Coria, presupuesto hasta 200000 dólares, para comprar' },
    { ...base, mensaje: 'Busco casa de tres dormitorios con jardín y cochera en Chacras de Coria, presupuesto hasta 200000 dólares, para alquilar' }],
];
console.log('\n== Deduplicación: v1 (repo) vs v2 (parche) ==');
console.log('(duplicado = debe dar mismo hash)');
dup.forEach(([n, a, b]) => {
  const v1 = hashV1(a) === hashV1(b), v2 = hash(a) === hash(b);
  console.log(`  ${n.padEnd(46)} v1:${v1 ? 'detecta ' : 'NO detecta'}  v2:${v2 ? 'detecta' : 'NO detecta'}`);
  check('v2 detecta: ' + n, v2);
});
console.log('(distinto = debe dar hash distinto)');
distinct.forEach(([n, a, b]) => {
  const v1 = hashV1(a) !== hashV1(b), v2 = hash(a) !== hash(b);
  console.log(`  ${n.padEnd(46)} v1:${v1 ? 'separa   ' : 'FALSO POS.'}  v2:${v2 ? 'separa' : 'FALSO POS.'}`);
  check('v2 separa: ' + n, v2);
});

// ── Completitud / score ───────────────────────────────────────
console.log('\n== Completitud (WF-2 · Calcular score) ==');
const sc = (o) => run(scoreJs, { ai_intencion: 0.8, ai_urgencia: 0.6, ai_tipo_operacion: 'consulta_general', ...o });
const completo = sc({ ai_nombre: 'Ana', ai_telefono: '2615551234', ai_email: 'a@b.com', ai_zona_interes: 'Godoy Cruz', ai_tipo_operacion: 'alquiler', ai_presupuesto: '300000 ARS' });
check('caso completo → completitud 1', completo.completitud === 1);
const vacioIA = sc({ nombre: 'Ana', telefono: '2615551234', ai_nombre: '', ai_telefono: '', ai_zona_interes: null });
check('IA devuelve "" → cae al dato del formulario (nombre+teléfono = 2/6)', vacioIA.completitud === 0.33);
const nulosTexto = sc({ ai_nombre: 'null', ai_zona_interes: 'No especificado', ai_presupuesto: 'N/A', ai_email: 'no mencionado' });
check('strings tipo "null"/"No especificado" NO cuentan como presentes', nulosTexto.completitud === 0);
const parcial = sc({ ai_nombre: 'Ana', ai_zona_interes: 'Godoy Cruz', ai_tipo_operacion: 'alquiler' });
check('parcial (3/6) → 0.5 y score coherente', parcial.completitud === 0.5 && parcial.score === +(0.4 * 0.8 + 0.3 * 0.6 + 0.3 * 0.5).toFixed(2));
console.log(`  score completo=${completo.score} (${completo.prioridad}) | parcial=${parcial.score} (${parcial.prioridad}) | vacío=${nulosTexto.score} (${nulosTexto.prioridad})`);

// ── WF-WA: verificación de Twilio, extracción y parser ───────
console.log('\n== WF-WA (WhatsApp) ==');
const WA = 'VmpfHSgmz4BU548S.json';
const runN8n = (js, json, env = {}, nodos = {}) =>
  new Function('$input', 'require', '$env', '$', js)(
    { first: () => ({ json }) }, require, env, (n) => ({ first: () => ({ json: nodos[n] }) }));
const verificar = code(WA, 'WA · Verificar origen');
const firmar = (token, url, params) => crypto.createHmac('sha1', token)
  .update(url + Object.keys(params).sort().map(k => k + params[k]).join('')).digest('base64');
const bodyTw = { From: 'whatsapp:+5492615550000', Body: 'Hola, quiero info', ProfileName: 'Marta', MessageSid: 'SM1', NumMedia: '0' };
const envTw = { TWILIO_AUTH_TOKEN: 'tok123', WEBHOOK_URL: 'https://abc.ngrok-free.app/' };
const firma = firmar('tok123', 'https://abc.ngrok-free.app/webhook/leads/whatsapp', bodyTw);
const v = (headers, env, body = bodyTw) => runN8n(verificar, { body, headers }, env)[0].json;
check('firma válida de Twilio → acepta', v({ 'x-twilio-signature': firma }, envTw).modo === 'twilio');
check('firma de otro token → rechaza', !v({ 'x-twilio-signature': firmar('otro', 'https://abc.ngrok-free.app/webhook/leads/whatsapp', bodyTw) }, envTw).origen_valido);
check('sin firma → rechaza', !v({}, envTw).origen_valido);
check('body alterado → rechaza', !v({ 'x-twilio-signature': firma }, envTw, { ...bodyTw, Body: 'otro texto' }).origen_valido);
check('con token, WA_SIMULACION no saltea la firma', !v({}, { ...envTw, WA_SIMULACION: 'true' }).origen_valido);
check('firma válida + WA_SIMULACION=true → modo simulación (no envía por Twilio)', v({ 'x-twilio-signature': firma }, { ...envTw, WA_SIMULACION: 'true' }).modo === 'simulacion');
check('sin token y sin simulación → rechaza', !v({}, {}).origen_valido);
check('sin token y WA_SIMULACION=true → modo simulación', v({}, { WA_SIMULACION: 'true' }).modo === 'simulacion');
// Vector de ejemplo publicado por Twilio (docs "Validating requests")
const ejTw = { CallSid: 'CA1234567890ABCDE', Caller: '+12349013030', Digits: '1234', From: '+12349013030', To: '+18005551212' };
check('algoritmo = vector publicado por Twilio (0/KCTR6DLpKmkAf8muzZqo1nDgQ=)', firmar('12345', 'https://mycompany.com/myapp.php?foo=1&bar=2', ejTw) === '0/KCTR6DLpKmkAf8muzZqo1nDgQ=');

const wf1 = JSON.parse(fs.readFileSync(path.join(W, 'ZZsYDeCiTlO8I4Ut.json'), 'utf8'));
const llamaWf2 = wf1.nodes.find(n => n.name === "Call 'WF-2 Procesamiento IA'");
check('WF-1 no espera a WF-2 (WF-WA cierra la sesión sin esperar a Gemini)', llamaWf2.parameters.options?.waitForSubWorkflow === false);

// Avisos al equipo: cada aviso de Discord tiene también su email (si uno falla, sale el otro).
const sigue = (wf, desde) => (wf.connections[desde]?.main ?? []).flat().map(c => c.node);
const wf2 = JSON.parse(fs.readFileSync(path.join(W, '7zbUYYpe0woZtTr4.json'), 'utf8'));
check('WF-2 revisión manual: Discord y después email al equipo',
  sigue(wf2, 'WF2 · Notificar revisión manual').includes('WF2 · ¿Email al equipo?') &&
  sigue(wf2, 'WF2 · ¿Email al equipo?').includes('WF2 · Email revisión manual'));
check('WF-2 "Marcar revisión manual" devuelve lead_id (una sola sentencia)',
  /RETURNING lead_id/.test(wf2.nodes.find(n => n.name === 'WF2 · Marcar revisión manual').parameters.query));
check('WF-1 duplicado: Discord y email al equipo en paralelo',
  ['Discord', 'WF1 · ¿Email al equipo?'].every(n => sigue(wf1, 'Code in JavaScript').includes(n)) &&
  sigue(wf1, 'WF1 · ¿Email al equipo?').includes('WF1 · Email duplicado al equipo'));
for (const wf of [wf1, wf2]) for (const n of wf.nodes.filter(n => /discord|gmail/.test(n.type)))
  check(`${n.name}: un fallo no corta el flujo`, n.onError === 'continueRegularOutput');

const waWf = JSON.parse(fs.readFileSync(path.join(W, WA), 'utf8'));
const nodoWa = (n) => waWf.nodes.find(x => x.name === n);
check('barrido: cada 2 min busca colas trabadas y las atiende de a una (sin esperar)',
  sigue(waWf, 'WA · Barrido cada 2 min').includes('WA · Buscar colas trabadas') &&
  sigue(waWf, 'WA · Preparar barrido').includes('WA · Atender cola trabada') &&
  nodoWa('WA · Atender cola trabada').parameters.mode === 'each' &&
  nodoWa('WA · Atender cola trabada').parameters.options.waitForSubWorkflow === false);
check('barrido: no toca colas con turno vigente', /procesando_hasta IS NULL OR s\.procesando_hasta < NOW\(\)/.test(nodoWa('WA · Buscar colas trabadas').parameters.query));
const prepBarrido = (env) => new Function('$input', '$env', nodoWa('WA · Preparar barrido').parameters.jsCode)(
  { all: () => [{ json: { telefono: 5491, nombre_perfil: '' } }] }, env)[0].json;
check('barrido: con WA_SIMULACION=true no envía por Twilio', prepBarrido({ WA_SIMULACION: 'true' }).modo === 'simulacion');
check('barrido: sin simulación responde por Twilio', prepBarrido({}).modo === 'twilio' && prepBarrido({}).telefono === '5491');

const extraer = code(WA, 'WA · Extraer mensaje');
const ex = (body) => runN8n(extraer, { body, modo: 'twilio' });
const e1 = ex(bodyTw)[0].json;
check('extrae teléfono sin "whatsapp:+"', e1.telefono === '5492615550000' && e1.nombre_perfil === 'Marta');
check('audio sin texto → mensaje descriptivo (no se pierde)', /audio/.test(ex({ ...bodyTw, Body: '', NumMedia: '1' })[0].json.mensaje));
check('sin From → se descarta', ex({ Body: 'hola' }).length === 0);

const merge = code(WA, 'WA · Merge contexto');
const mg = (hist) => runN8n(merge, { historial: hist }, {},
  { 'WA · Turno': { ...e1, token: '1' }, 'WA · Tomar mensajes pendientes': { mensaje: e1.mensaje, cantidad: 1 } })[0].json;
check('historial JSONB (array) se conserva', mg(['Cliente: a', 'Bot: b']).historial.length === 2);
check('historial como texto JSON se parsea', mg('["x"]').historial.length === 1);
check('historial inválido → []', Array.isArray(mg('{roto').historial) && mg('{roto').historial.length === 0);

const parser = code(WA, 'WA · Parsear respuesta IA');
const ctx = { telefono: '5492615550000', nombre: 'Marta', consulta: null, email: null, contacto_confirmado: false, mensaje_user: 'x', historial_array: [] };
const ps = (json) => runN8n(parser, json, {}, { 'WA · Preparar contexto IA': ctx })[0].json;
const okIA = ps({ text: '```json\n{"respuesta":"Hola Marta","nombre":null,"consulta":"Casa en Luján","email":null,"contacto_confirmado":true,"listo":true}\n```' });
check('parser: JSON con ```json``` → ok y conserva el nombre previo', okIA.ia_ok && okIA.nombre === 'Marta' && okIA.listo === true);
const caida = ps({ error: { message: 'The model is overloaded' } });
check('Gemini caído (1.ª vez) → reintentar más tarde, avisa "dame unos minutos" y no pide repetir',
  !caida.ia_ok && caida.listo === false && caida.accion === 'reintentar' && caida.ia_fallos === 1 &&
  /unos minutos/.test(caida.respuesta) && !/repet/i.test(caida.respuesta));
const caida2 = runN8n(parser, { error: 'too many requests' }, {}, { 'WA · Preparar contexto IA': { ...ctx, ia_fallos: 1 } })[0].json;
check('Gemini caído (2.ª vez) → reintentar sin mandar otro mensaje', caida2.accion === 'reintentar' && caida2.respuesta === '');
const caida3 = runN8n(parser, { error: 'too many requests' }, {}, { 'WA · Preparar contexto IA':
  { ...ctx, ia_fallos: 2, nombre: null, mensaje_user: 'por acá', historial_array: ['Cliente: Hola', 'Bot: ¿Tu nombre?', 'Cliente: Busco depto en Maipú'] } })[0].json;
check('Gemini caído (3.ª vez) → lead igual con lo que escribió el cliente, contacto por WhatsApp',
  caida3.accion === 'lead_sin_ia' && caida3.listo === true && caida3.contacto_confirmado === true &&
  caida3.consulta === 'Hola / Busco depto en Maipú / por acá' && /asesor/.test(caida3.respuesta));
check('Gemini caído (3.ª vez) con consulta ya recolectada → usa esa consulta y el nombre',
  runN8n(parser, { error: 'x' }, {}, { 'WA · Preparar contexto IA': { ...ctx, ia_fallos: 2, consulta: 'Casa en Luján' } })[0].json.consulta === 'Casa en Luján');
check('Gemini responde → ia_fallos vuelve a 0', okIA.accion === 'responder' && okIA.ia_fallos === 0);

// ── WF-2: Gemini caído no debe clasificar con valores inventados ──
console.log('\n== WF-2 (errores de Gemini) ==');
const W2 = '7zbUYYpe0woZtTr4.json';
const cjs = code(W2, 'Code in JavaScript');
const c1 = runN8n(cjs, { error: 'The service is receiving too many requests from you' })[0].json;
check('intento 1 con error 429 → marcado como inválido (va al reintento)', /Error de Gemini/.test(c1._error_parseo || ''));
const vrj = code(W2, 'WF2 · Validar reintento IA');
const ctx2 = { 'WF2 · Preparar reintento': { lead_id: 14, mensaje: 'x', nombre: 'A', email: '', telefono: '261', canal: 'web' } };
const v1 = runN8n(vrj, { error: 'quota' }, {}, ctx2)[0].json;
check('reintento con error → _reintento_fallido con lead_id (va a revisión manual)', v1._reintento_fallido === true && v1.lead_id === 14);
const v2 = runN8n(vrj, { text: '{"urgencia":0.9,"intencion":0.8,"tipo_operacion":"compra","zona_interes":"Godoy Cruz","resumen":"Busca comprar"}' }, {}, ctx2)[0].json;
check('reintento válido → lead_id y valores de la IA (0.9 → nivel 1.0, 0.8 → 0.7)', v2.lead_id === 14 && v2.ai_urgencia === 1.0 && v2.ai_intencion === 0.7 && v2.ai_tipo_operacion === 'compra' && !v2._reintento_fallido);
// Sin valores por defecto (Cap. 4, 4.4): un dato ausente o inválido en el reintento manda el lead a revisión manual.
const v3 = runN8n(vrj, { text: '{"urgencia":7,"tipo_operacion":"compra","resumen":"x"}' }, {}, ctx2)[0].json;
check('reintento con urgencia fuera de rango e intención ausente → revisión manual, sin 0.1 por defecto',
  v3._reintento_fallido === true && v3.lead_id === 14 && /urgencia/.test(v3.motivo) && /intencion/.test(v3.motivo) && v3.ai_urgencia === undefined);
const v4 = runN8n(vrj, { text: '{"urgencia":0.4,"intencion":0.4,"tipo_operacion":"permuta","resumen":"x"}' }, {}, ctx2)[0].json;
check('reintento con tipo_operacion inválida → revisión manual, no consulta_general', v4._reintento_fallido === true && /tipo_operacion/.test(v4.motivo));
const v5 = runN8n(vrj, { text: '{"urgencia":0.4,"intencion":0.4,"tipo_operacion":"compra"}' }, {}, ctx2)[0].json;
check('reintento sin resumen → revisión manual (misma validación que el primer intento)', v5._reintento_fallido === true && /resumen/.test(v5.motivo));

// ── WF-2: urgencia e intención en la escala de cuatro niveles (Cap. 3, sección 3.4) ──
console.log('\n== WF-2 (escala de cuatro niveles) ==');
const vaj = code(W2, 'WF2 · Validar respuesta IA');
const ctxA = { 'WF2 · Preparar contexto IA': { lead_id: 15, mensaje: 'x', nombre: 'A', email: '', telefono: '261', canal: 'web', intento: 1 } };
const va = (u, i) => runN8n(vaj, { urgencia: u, intencion: i, tipo_operacion: 'compra', resumen: 'r' }, {}, ctxA)[0].json;
const casos = [[0, 0.1], [0.1, 0.1], [0.2, 0.1], [0.25, 0.4], [0.4, 0.4], [0.5, 0.4], [0.55, 0.7], [0.6, 0.7],
               [0.7, 0.7], [0.8, 0.7], [0.85, 1.0], [0.9, 1.0], [1, 1.0]];
check('intento 1: cada valor va al nivel más cercano (empates hacia arriba)',
  casos.every(([v, n]) => { const r = va(v, v); return r.ai_urgencia === n && r.ai_intencion === n && r.ai_valido; }));
const raw = va(0.8, 0.9);
check('intento 1: el valor original del modelo queda en ai_raw', JSON.parse(raw.ai_raw).urgencia === 0.8 && raw.ai_urgencia === 0.7);
check('intento 1: fuera de rango sigue siendo inválido (va al reintento)', va(1.5, 0.4).ai_valido === false);
const niveles = new Set([0.1, 0.4, 0.7, 1.0]);
check('score: con valores en la escala, intención y urgencia del cálculo son niveles',
  niveles.has(sc({ ai_intencion: va(0.8, 0.8).ai_intencion }).score_detalle.intencion));

// ── Fase 1: correcciones de la revisión (C1, C2, C3, C5, C6) ──
console.log('\n== Fase 1 (revisión 21/10/2026) ==');
const wf = (file) => JSON.parse(fs.readFileSync(path.join(W, file), 'utf8'));
const W1 = 'ZZsYDeCiTlO8I4Ut.json';
const validar = code(W1, 'Validar_payload');
const vp = (json) => run(validar, json);
const emailMal = vp({ body: { nombre: 'Ana', telefono: '2615551234', email: 'ana@gmail', mensaje: 'busco depto' } });
check('C1: email inválido con teléfono válido → lead válido, email descartado y advertencia',
  emailMal.valido && emailMal.datos.email === null && emailMal.advertencias.length === 1);
check('C1: email inválido sin teléfono → inválido', !vp({ body: { email: 'ana@gmail', mensaje: 'busco depto' } }).valido);
check('C1: desde WF-WA (sin body) con email inválido → válido, canal whatsapp',
  vp({ nombre: 'Laura', telefono: '5492615551234', email: 'laura arroba gmail', mensaje: 'depto 2 amb' }).datos?.canal === 'whatsapp');

const evNuevo = wf(W1).nodes.find(n => n.name === 'WF1 · Registrar evento nuevo').parameters.query;
check('C2: Registrar evento nuevo inserta en lead_events', /^INSERT INTO lead_events/.test(evNuevo.trim()));

const todos = fs.readdirSync(W).filter(f => f.endsWith('.json')).map(wf);
const discord = todos.flatMap(w => w.nodes.filter(n => n.type === 'n8n-nodes-base.discord'));
check(`C3: los ${discord.length} nodos de Discord siguen ante error (sin credencial no cortan el flujo)`,
  discord.length > 0 && discord.every(n => n.onError === 'continueRegularOutput'));

const textoWf = todos.map(w => JSON.stringify(w.nodes.map(n => n.parameters))).join('');
check('C5: ningún workflow usa estados fuera de la lista (calificado, en_proceso, baja_prioridad, priorizado, procesado)',
  !/'(calificado|en_proceso|baja_prioridad|priorizado|procesado)'|"(procesado|priorizado)"/.test(textoWf));
const bloqueados = ['contactado', 'en_negociacion', 'cerrado', 'perdido', 'revision_manual'];
const guardia = code('J9Q7a8FzsKPi2Mj0.json', 'WF4 · Evaluar guardia pre-envío');
check('C5: la guardia de WF-4 bloquea los 5 estados (incluye en_negociacion)', bloqueados.every(e => guardia.includes(`'${e}'`)));
const sqlBloq = "('" + bloqueados.join("','") + "')";
const consultasBloqueo = [['7yCD1Swxv9whQyAq.json', 'WF3 · Actualizar estado en_seguimiento1'], ['7yCD1Swxv9whQyAq.json', 'WF3 · Programar seguimiento1'],
  ['J9Q7a8FzsKPi2Mj0.json', 'WF4 · Buscar seguimientos pendientes'], ['J9Q7a8FzsKPi2Mj0.json', 'WF4 · Actualizar lead en seguimiento']];
check('C5: WF-3 y WF-4 usan la misma lista de bloqueo en SQL',
  consultasBloqueo.every(([f, n]) => wf(f).nodes.find(x => x.name === n).parameters.query.includes(sqlBloq)));

const repro = wf('J9Q7a8FzsKPi2Mj0.json').nodes.find(n => n.name === 'WF4 · Reprogramar por fallo de email').parameters.query;
check('C6: el reintento por fallo de email tiene tope de 3 y cancela el seguimiento',
  /fallos_envio \+ 1 >= 3 THEN 'cancelado'/.test(repro) && /seguimiento_cancelado/.test(repro));

const wa = wf(WA).connections;
const destinos = (n, i = 0) => (wa[n]?.main?.[i] ?? []).map(x => x.node);
check('C1: WF-WA llama a WF-1, verifica en la base y recién ahí borra la sesión',
  destinos('WA · Preparar payload WF-1')[0] === 'WA · Call WF-1 Ingesta' &&
  destinos('WA · Call WF-1 Ingesta')[0] === 'WA · Verificar lead en DB' &&
  destinos('WA · ¿Lead registrado?', 0)[0] === 'WA · Limpiar sesión' &&
  destinos('WA · ¿Lead registrado?', 1)[0] === 'WA · Registrar lead no ingresado');

// ── Fase 2: soporte del experimento ──
console.log('\n== Fase 2 (experimento) ==');
const upd2 = wf(W2).nodes.find(n => n.name === 'WF2 · Actualizar lead con IA + score').parameters;
check('WF-2 guarda la completitud en leads ($14 = completitud de Calcular score)',
  /completitud\s+= \$14/.test(upd2.query) && upd2.options.queryReplacement.split('\n')[14]?.trim() === '$json.completitud,');
const w4 = wf('J9Q7a8FzsKPi2Mj0.json');
const d4 = (n, i = 0) => (w4.connections[n]?.main?.[i] ?? []).map(x => x.node);
check('WF-4: con EMAIL_SIMULACION el email no sale pero el flujo sigue como envío exitoso',
  d4('Preparar mensaje discord')[0] === 'WF4 · ¿Envío real de email?' &&
  d4('WF4 · ¿Envío real de email?', 0)[0] === 'WF4 · Gmail cliente' &&
  d4('WF4 · ¿Envío real de email?', 1)[0] === 'WF4 · Email simulado' &&
  d4('WF4 · Email simulado')[0] === 'WF4 · ¿Email enviado?');
const sim = new Function(w4.nodes.find(n => n.name === 'WF4 · Email simulado').parameters.jsCode)()[0];
check('WF-4: el email simulado pasa el control "¿Email enviado?" (id presente, sin error)', !!sim.json.id && !sim.json.error);
const w5 = wf('KJSZT9uJXsaMIXos.json');
check('WF-5: con EMAIL_SIMULACION no manda emails al equipo',
  w5.nodes.filter(n => /Hay email del equipo/.test(n.name)).every(n => /EMAIL_SIMULACION/.test(n.parameters.conditions.conditions[0].leftValue)));
check('WF-4: los fallos de email quedan asociados al lead (workflow_errors.lead_id)',
  /error_message, lead_id\)/.test(w4.nodes.find(n => n.name === 'WF4 · Reprogramar por fallo de email').parameters.query));

// ── Fase 3: WhatsApp para la demo ──
console.log('\n== Fase 3 (WhatsApp) ==');
const wwa = wf(WA);
const dWa = (n, i = 0) => (wwa.connections[n]?.main?.[i] ?? []).map(x => x.node);
check('I1: cada mensaje se encola, se esperan 3 s y se toma un turno por teléfono',
  dWa('WA · Extraer mensaje')[0] === 'WA · Encolar mensaje' && dWa('WA · Encolar mensaje')[0] === 'WA · Esperar 3 s' &&
  dWa('WA · Esperar 3 s')[0] === 'WA · Turno' && dWa('WA · Turno')[0] === 'WA · Tomar turno' &&
  dWa('WA · Tomar turno')[0] === 'WA · Tomar mensajes pendientes' && dWa('WA · Tomar mensajes pendientes')[0] === 'WA · Leer sesión');
check('I1: la llamada a sí mismo (mensajes que llegaron durante el turno) entra por el mismo punto',
  dWa('WA · Trigger (mensajes pendientes)')[0] === 'WA · Turno' &&
  wwa.nodes.find(n => n.name === 'WA · Atender mensajes pendientes').parameters.workflowId.value === wwa.id);
check('I1: todos los finales liberan el turno y revisan la cola',
  dWa('WA · ¿Lista?', 1)[0] === 'WA · Liberar turno' && dWa('WA · Limpiar sesión')[0] === 'WA · Liberar turno' &&
  dWa('WA · Registrar lead no ingresado')[0] === 'WA · Liberar turno' && dWa('WA · Liberar turno')[0] === 'WA · ¿Quedan mensajes?' &&
  dWa('WA · ¿Quedan mensajes?', 0)[0] === 'WA · Atender mensajes pendientes');
const q = (n) => wwa.nodes.find(x => x.name === n).parameters.query;
check('I1: MessageSid repetido no se procesa (ON CONFLICT DO NOTHING, sin alwaysOutputData)',
  /ON CONFLICT \(message_sid\) DO NOTHING/.test(q('WA · Encolar mensaje')) && !wwa.nodes.find(x => x.name === 'WA · Encolar mensaje').alwaysOutputData);
check('I1: el turno solo se toma si está libre o vencido, y solo lo libera quien lo tomó',
  /procesando_hasta IS NULL OR wa_sessions\.procesando_hasta < NOW\(\)/.test(q('WA · Tomar turno')) &&
  /procesando_por = \$2/.test(q('WA · Liberar turno')));
const turnoJs = wwa.nodes.find(n => n.name === 'WA · Turno').parameters.jsCode;
const tu = new Function('$input', '$execution', turnoJs)({ first: () => ({ json: { telefono: 5492615550000, nombre_perfil: '', modo: 'simulacion' } }) }, { id: 77 })[0].json;
check('I1: Turno normaliza las dos entradas y usa el id de la ejecución como token',
  tu.telefono === '5492615550000' && tu.nombre_perfil === null && tu.token === '77' && tu.modo === 'simulacion');
check('I1: Merge contexto usa todos los mensajes en cola como mensaje del cliente',
  runN8n(merge, { historial: [] }, {}, { 'WA · Turno': tu, 'WA · Tomar mensajes pendientes': { mensaje: 'Hola\npara alquilar' } })[0].json.mensaje_user === 'Hola\npara alquilar');
check('I1: ningún nodo depende de "Extraer mensaje" (no corre en la llamada a sí mismo)',
  !JSON.stringify(wwa.nodes.map(n => n.parameters)).includes("$('WA · Extraer mensaje')"));

const ia = (o, c = {}) => runN8n(parser, { text: JSON.stringify({ respuesta: 'Listo, un asesor te contacta', listo: true, ...o }) }, {},
  { 'WA · Preparar contexto IA': { ...ctx, nombre: null, ...c } })[0].json;
const sinNombre = ia({ consulta: 'Depto en Maipú', contacto_confirmado: true });
check('I2: el modelo dice listo pero falta el nombre → no se crea el lead y el bot lo pide',
  sinNombre.listo === false && sinNombre.listo_ia === true && /nombre/.test(sinNombre.respuesta));
const mailMal = ia({ nombre: 'Ana', consulta: 'Depto en Maipú', email: 'ana arroba gmail' });
check('I2: email mal escrito → no se guarda, no queda listo y el bot lo vuelve a pedir',
  mailMal.listo === false && mailMal.email === null && /email no quedó bien escrito/.test(mailMal.respuesta));
const okListo = ia({ nombre: 'Ana', consulta: 'Depto en Maipú', email: 'Ana@Mail.com' });
check('I2: con nombre, consulta y email válido → listo, respuesta del modelo y email normalizado',
  okListo.listo === true && okListo.email === 'ana@mail.com' && okListo.respuesta === 'Listo, un asesor te contacta');
check('I2: el modelo no dice listo → sigue la conversación aunque estén los datos',
  ia({ nombre: 'Ana', consulta: 'x', email: 'a@b.com', listo: false }).listo === false);
check('WhatsApp: respuestas de más de 1600 caracteres se recortan',
  ia({ respuesta: 'a'.repeat(3000), listo: false }).respuesta.length <= 1500);

const guardia4 = code('J9Q7a8FzsKPi2Mj0.json', 'WF4 · Evaluar guardia pre-envío');
const g4 = (db) => runN8n(guardia4, db, {}, { 'WF4 · Normalizar entrada Modo A': { lead_id: 1, seguimiento_id: 2, modo: 'wf3' } });
const futuro = new Date(Date.now() + 2 * 3600e3).toISOString();
check('WF-4: lead sin email → aviso al equipo en el momento, sin esperar la hora del seguimiento',
  g4({ estado: 'en_seguimiento', seg_estado: 'pendiente', email_final: null, programado_para: futuro })[0]?.json.requiere_contacto_manual === true);
check('WF-4: lead con email y seguimiento futuro → espera (no hace nada)',
  g4({ estado: 'en_seguimiento', seg_estado: 'pendiente', email_final: 'a@b.com', programado_para: futuro }).length === 0);
check('WF-4: después del aviso por Discord también se avisa por email al equipo',
  w4.connections['WF4 · Discord agente BLOQUEADO'].main[0][0].node === 'WF4 · ¿Email al equipo?' &&
  w4.connections['WF4 · ¿Email al equipo?'].main[0][0].node === 'WF4 · Gmail equipo (contactar a mano)');

// ── Fase 4: mejoras del producto ──
console.log('\n== Fase 4 (producto) ==');
const form = sc({ nombre: 'Ana Pérez', telefono: '2615551234', email: 'ana@mail.com',
  ai_nombre: 'Ana', ai_telefono: '2619990000', ai_email: 'otra@mail.com', ai_zona_interes: 'Godoy Cruz' });
check('I3: los datos del formulario no los pisa lo que la IA saca del texto',
  form.nombre_final === 'Ana Pérez' && form.telefono_final === '2615551234' && form.email_final === 'ana@mail.com');
const iaNull = sc({ nombre: 'Ana', ai_nombre: 'null', ai_zona_interes: 'Godoy Cruz', ai_tipo_operacion: 'alquiler' });
check('I3: un "null" de la IA no tapa el nombre del formulario (cuenta en la completitud)',
  iaNull.nombre_final === 'Ana' && iaNull.completitud === 0.5);
check('I3: sin dato del formulario se usa el de la IA', sc({ ai_nombre: 'Laura' }).nombre_final === 'Laura');

const pres = (p, op = 'compra') => { const r = sc({ ai_presupuesto: p, ai_tipo_operacion: op }); return [r.presupuesto_monto, r.presupuesto_moneda]; };
const casosPres = [
  ['USD 90.000', 'compra', 90000, 'USD'], ['hasta 400 mil', 'alquiler', 400000, 'ARS'], ['$280.000', 'alquiler', 280000, 'ARS'],
  ['150k', 'compra', 150000, 'USD'], ['1,5 millones de pesos', 'compra', 1500000, 'ARS'], ['entre 80 y 100 mil dólares', 'compra', 100000, 'USD'],
  ['U$S 120.000', 'compra', 120000, 'USD'], ['2 palos', 'compra', 2000000, 'ARS'], ['No especificado', 'compra', null, null],
  ['ARS 350.000 por mes', 'alquiler', 350000, 'ARS'], ['90,000 USD', 'compra', 90000, 'USD'],
];
const malPres = casosPres.filter(([t, op, m, mo]) => { const [a, b] = pres(t, op); return a !== m || b !== mo; });
check(`C4: presupuesto en texto → monto + moneda (${casosPres.length} formatos)`, malPres.length === 0);
if (malPres.length) console.log('    no coinciden:', malPres.map(([t, op]) => `${t} → ${pres(t, op)}`).join(' | '));
check('C4: "2 ambientes" en el texto no se toma como presupuesto', pres('depto de 2 ambientes')[0] === null);

const leer = w4b => w4b.nodes.find(n => n.name === 'WF4 · Leer datos frescos de DB').parameters.query;
const w4n = wf('J9Q7a8FzsKPi2Mj0.json');
check('C4: WF-4 lee tipo de propiedad, presupuesto, urgencia e intención',
  ['tipo_propiedad', 'presupuesto,', 'presupuesto_monto', 'presupuesto_moneda', 'urgencia', 'intencion'].every(c => leer(w4n).includes('l.' + c)));
const gC4 = g4({ estado: 'en_seguimiento', seg_estado: 'pendiente', email_final: 'a@b.com', programado_para: null,
  tipo_propiedad: 'casa', presupuesto: 'USD 90.000', presupuesto_monto: '90000.00', presupuesto_moneda: 'USD', urgencia: '0.70', intencion: '1.00' })[0].json;
check('C4: la guardia pasa los datos al email y a Discord (antes llegaban vacíos)',
  gC4.tipo_propiedad === 'casa' && gC4.presupuesto_monto === 90000 && gC4.intencion === 1 && gC4.urgencia === 0.7);
const res4 = new Function('$', w4n.nodes.find(n => n.name === 'WF4 · Resolver estrategia búsqueda').parameters.jsCode)(
  () => ({ item: { json: { ...gC4, zona_interes: '' , tipo_propiedad: 'otro' } } }))[0].json.busqueda;
check('C4: con solo presupuesto la búsqueda es específica (filtra por precio y moneda)',
  res4.estrategia === 'especifica' && res4.presupuesto_num === 90000 && res4.presupuesto_moneda === 'USD');
check('C4: la consulta de propiedades filtra por moneda y precio (+10 %)',
  /moneda = \$5 AND precio <= \$4::numeric \* 1\.10/.test(w4n.nodes.find(n => n.name === 'WF4 · Buscar propiedades específicas').parameters.query));

const d4n = (n, i = 0) => (w4n.connections[n]?.main?.[i] ?? []).map(x => x.node);
check('I4: el seguimiento se reclama (pendiente → procesando) antes de decidir si se envía',
  d4n('WF4 · Evaluar guardia pre-envío')[0] === 'WF4 · Reclamar seguimiento' && d4n('WF4 · Reclamar seguimiento')[0] === 'WF4 · ¿Puede enviar?' &&
  !w4n.nodes.find(n => n.name === 'WF4 · Reclamar seguimiento').alwaysOutputData);
check('I4: si el email falla y quedan intentos, vuelve a pendiente',
  /THEN 'cancelado' ELSE 'pendiente' END/.test(w4n.nodes.find(n => n.name === 'WF4 · Reprogramar por fallo de email').parameters.query));
check('I4: un seguimiento ya enviado no se cancela por error (antes la guardia lo mandaba a "bloqueado")',
  g4({ estado: 'en_seguimiento', seg_estado: 'enviado', email_final: 'a@b.com' })[0].json.razon_bloqueo === 'seguimiento ya en estado enviado' &&
  /estado = 'pendiente' OR \(estado = 'procesando'/.test(w4n.nodes.find(n => n.name === 'WF4 · Reclamar seguimiento').parameters.query));

const w3n = wf('7yCD1Swxv9whQyAq.json');
check('I5: WF-3 usa la completitud guardada por WF-2 y ya no tiene las cadencias duplicadas',
  /parseFloat\(db\.completitud\)/.test(w3n.nodes.find(n => n.name === 'WF3 · Auditar score1').parameters.jsCode) &&
  !w3n.nodes.some(n => /Cadencia|Switch prioridad/.test(n.name)) &&
  w3n.connections['WF3 · Preparar seguimiento'].main[0][0].node === 'WF3 · Actualizar estado en_seguimiento1');
const aud = (db) => run(w3n.nodes.find(n => n.name === 'WF3 · Auditar score1').parameters.jsCode, db);
const a1 = aud({ id: 1, score: '0.81', intencion: '1.00', urgencia: '0.70', completitud: '0.67', nombre_cliente: 'null' });
check('I5: con la completitud de WF-2 no hay discrepancia falsa (antes contaba "null" como dato)',
  a1.hay_discrepancia === false && a1.prioridad === 'alta');

const prep = w4n.nodes.find(n => n.name === 'Preparar Notificaciones').parameters.jsCode;
check('I6: el email de prioridad alta ya no promete "un agente ya fue notificado" ni "menos de 2 horas"',
  !/ya fue notificado|menos de 2 horas|próximas 24 horas/.test(prep));
const correo = w4n.nodes.find(n => n.name === 'Preparar formato correo').parameters.jsCode;
const html = new Function('$', correo)(() => ({ item: { json: {
  nombre: '<script>x</script>', zona: 'Godoy Cruz', operacion: 'Compra', tipo_operacion: 'compra', lead_id: 1, busqueda_tipo: 'filtrada',
  c: { card_accent: '#000', emoji: '', subject: 's' }, presupuesto: '<b>1</b>',
  propiedades: [{ id: 1, titulo: 'Casa "linda" <img>', zona: 'Centro', precio: 1, moneda: 'USD', url_ficha: 'https://x.com/"onmouseover=' }] } } }))[0].json.email_html;
check('I8: el HTML del email escapa nombre, presupuesto y datos de propiedades',
  !html.includes('<script>') && html.includes('&lt;script&gt;') && !html.includes('<b>1</b>') && !html.includes('<img>') && !html.includes('"onmouseover'));

const sqlW1 = wf(W1).nodes;
check('I8: WF-1 ya no arma SQL interpolando valores', !/'\{\{/.test(sqlW1.find(n => n.name === 'WF1 · Buscar lead en DB').parameters.query));
check('I7: el cliente se guarda con el teléfono normalizado y, sin teléfono, se reconoce por email',
  /normalizar_telefono\(\$1\)/.test(sqlW1.find(n => n.name === 'WF1 · Insertar lead nuevo').parameters.query) &&
  /lower\(email\) = lower\(\$2\)/.test(sqlW1.find(n => n.name === 'WF1 · Insertar lead nuevo').parameters.query));
check('I8: WF-6 usa parámetros (no interpola filtros) y lee el nombre del agente de la tabla agentes',
  (q6 => !/\{\{/.test(q6) && /LEFT JOIN agentes/.test(q6))(wf('6JcmAzCZTKcvA3TC.json').nodes.find(n => n.name === 'WF6 · Consultar leads').parameters.query));

const w7n = wf('Wf7PanelApiMktF1.json'), w8n = wf('jjrgLXE39s6pNd4w.json'), w6n = wf('6JcmAzCZTKcvA3TC.json');
const pares = [[w6n, 'WF6 · Verificar acceso', 'WF6 · ¿Autorizado?'], [w8n, 'WF8 · Verificar acceso', 'WF8 · ¿Autorizado?'],
  ...['Agentes', 'GuardarAgente', 'ActualizarLead', 'DetalleLead'].map(s => [w7n, `WF7 · Acceso (${s})`, `WF7 · ¿Autorizado? (${s})`])];
check('I8: los 6 endpoints del panel confirman en la base que el agente siga activo antes de autorizar',
  pares.every(([w, acc, aut]) => { const sig = w.connections[acc].main[0][0].node; const conf = w.connections[sig].main[0][0].node;
    return /Agente vigente/.test(sig) && w.connections[conf].main[0][0].node === aut; }));
const confJs = w6n.nodes.find(n => n.name === 'WF6 · Confirmar acceso').parameters.jsCode;
const conf = (acc, db) => new Function('$input', '$', confJs)({ first: () => ({ json: db }) }, () => ({ first: () => ({ json: acc }) }))[0].json;
const accOk = { acceso_ok: true, usuario: { id: 5, rol: 'admin', nombre: 'X' }, query: {} };
check('I8: agente desactivado → sin acceso; rol cambiado → se usa el de la base; X-API-Key → sin cambios',
  conf(accOk, { activo: false }).acceso_ok === false && conf(accOk, { activo: true, rol: 'agente', nombre: 'X' }).usuario.rol === 'agente' &&
  conf({ acceso_ok: true, usuario: { id: 0, rol: 'admin' } }, {}).acceso_ok === true);
check('I8: login con bloqueo tras 5 intentos fallidos',
  /previos \+ 1 >= 5 THEN NOW\(\) \+ INTERVAL '15 minutes'/.test(w7n.nodes.find(n => n.name === 'WF7 · Buscar agente').parameters.query));
check('I8: un agente solo modifica sus leads (403) y solo toma leads libres',
  /\$6::boolean OR agente_id = \$5::bigint/.test(w7n.nodes.find(n => n.name === 'WF7 · Actualizar lead').parameters.query) &&
  w7n.connections['WF7 · ¿Puede modificarlo?'].main[1][0].node === 'WF7 · Actualizar 403' &&
  /l\.agente_id IS NULL OR l\.agente_id = ag\.id/.test(w8n.nodes.find(n => n.name === 'WF8 · Asignar agente en DB').parameters.query));

// La regla de normalizar_telefono (SQL, migración) es la misma que la del hash (JS, WF-1)
const normTelJs = (t) => { let d = String(t ?? '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); if (d.startsWith('54')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('9')) d = d.slice(1); if (d.startsWith('0')) d = d.slice(1); return d; };
const mig = fs.readFileSync(path.join(__dirname, '..', 'db', 'migrations', '2026-10-21_modelo_datos.sql'), 'utf8');
check('I7: normalizar_telefono (SQL) aplica los mismos pasos que el hash de WF-1',
  ["LIKE '00%'", "LIKE '54%'", "length(d) = 11 AND d LIKE '9%'", "LIKE '0%'"].every(s => mig.includes(s)) &&
  code(W1, 'WF1 · Generar hash SHA-256').includes("d.length === 11 && d.startsWith('9')") &&
  ['+54 9 261 555-1234', '0261 5551234', '2615551234', '5492615551234'].every(t => normTelJs(t) === '2615551234'));

// ── WF-WA: Gemini caído y cortesía después del lead (21/10/2026, prueba con celular real) ──
console.log('\n== WF-WA (Gemini caído y cortesía) ==');
const wa2 = wf(WA);
const d2 = (n, i = 0) => (wa2.connections[n]?.main?.[i] ?? []).map(x => x.node);
const n2 = (n) => wa2.nodes.find(x => x.name === n);
check('Gemini: 2 intentos de 3 s (antes 5 de 5 s: más de un minuto de espera gastando cuota)',
  n2('WA · Gemini chatbot').maxTries === 2 && n2('WA · Gemini chatbot').waitBetweenTries === 3000);
check('respuesta fija: Preparar contexto IA → ¿Responder con IA? → Gemini o Respuesta sin IA → Parsear',
  d2('WA · Preparar contexto IA')[0] === 'WA · ¿Responder con IA?' && d2('WA · ¿Responder con IA?', 0)[0] === 'WA · Gemini chatbot' &&
  d2('WA · ¿Responder con IA?', 1)[0] === 'WA · Respuesta sin IA' && d2('WA · Respuesta sin IA')[0] === 'WA · Parsear respuesta IA');
const prepIA = code(WA, 'WA · Preparar contexto IA');
const hace = (min) => new Date(Date.now() - min * 60000).toISOString();
const pr = (o) => runN8n(prepIA, { historial: [], nombre: null, consulta: null, ultimo_lead_at: hace(5), mensaje_user: 'Dale gracias, quedo atenta', ...o })[0].json;
check('cortesía: "Dale gracias, quedo atenta" 5 min después del lead → respuesta fija', !!pr({}).respuesta_fija);
check('cortesía: "👍" y "Muchas gracias!!" también', !!pr({ mensaje_user: '👍' }).respuesta_fija && !!pr({ mensaje_user: 'Muchas gracias!!' }).respuesta_fija);
check('cortesía: un mensaje con contenido va a Gemini ("gracias, también busco una casa")', !pr({ mensaje_user: 'gracias, también busco una casa' }).respuesta_fija);
check('cortesía: sin lead reciente (o de hace más de 12 h) va a Gemini',
  !pr({ ultimo_lead_at: null }).respuesta_fija && !pr({ ultimo_lead_at: hace(13 * 60) }).respuesta_fija);
check('cortesía: con la conversación ya empezada va a Gemini', !pr({ historial: ['Cliente: hola', 'Bot: hola'] }).respuesta_fija);
const fija = runN8n(code(WA, 'WA · Respuesta sin IA'), pr({}))[0].json;
const psFija = runN8n(parser, fija, {}, { 'WA · Preparar contexto IA': { ...ctx, nombre: null } })[0].json;
check('respuesta fija → Parsear la acepta como respuesta normal (no crea lead)', psFija.ia_ok && psFija.listo === false && /asesor/.test(psFija.respuesta));
const act = code(WA, 'WA · Actualizar sesión');
check('reintento → el historial no cambia (el mensaje vuelve a la cola)',
  JSON.parse(runN8n(act, { ...caida, historial_array: ['Cliente: a', 'Bot: b'] })[0].json.historial_json).length === 2 &&
  JSON.parse(runN8n(act, { ...okIA, historial_array: ['Cliente: a', 'Bot: b'] })[0].json.historial_json).length === 4);
const qGs = n2('WA · Guardar sesión DB').parameters;
check('reintento → Guardar sesión devuelve los mensajes a la cola y espera 1 min',
  /UPDATE wa_mensajes SET procesado_at = NULL\s+WHERE \$7 = 'reintentar'/.test(qGs.query) && /ia_reintentar_desde\s+= CASE WHEN \$7 = 'reintentar' THEN NOW\(\) \+ INTERVAL '1 minute'/.test(qGs.query) &&
  qGs.options.queryReplacement.includes("$('WA · Merge contexto').first().json.mensaje_ids"));
check('Guardar sesión devuelve la fila (con WITH y sin RETURNING n8n no sigue: no se respondía ni se liberaba el turno)',
  /RETURNING telefono;/.test(qGs.query) && d2('WA · Guardar sesión DB')[0] === 'WA · ¿Enviar por Twilio?');
check('Tomar mensajes pendientes devuelve los ids; Merge contexto los pasa',
  /AS ids FROM tomados/.test(n2('WA · Tomar mensajes pendientes').parameters.query) &&
  runN8n(merge, { historial: [], ia_fallos: 2 }, {}, { 'WA · Turno': tu, 'WA · Tomar mensajes pendientes': { mensaje: 'x', ids: '7,8' } })[0].json.mensaje_ids === '7,8');
check('Liberar turno y el barrido respetan la espera (no reintentan en el acto)',
  /ia_reintentar_desde > NOW\(\)/.test(n2('WA · Liberar turno').parameters.query) &&
  /s\.ia_reintentar_desde IS NULL OR s\.ia_reintentar_desde < NOW\(\)/.test(n2('WA · Buscar colas trabadas').parameters.query));
check('sin texto que mandar (reintentos 2 y 3) no se llama a Twilio',
  n2('WA · ¿Enviar por Twilio?').parameters.conditions.conditions.some(c => /!!\$\('WA · Parsear respuesta IA'\)\.first\(\)\.json\.respuesta/.test(c.leftValue)));
check('ejecución cortada: Tomar marca tomado_por con el token, Liberar lo confirma y el barrido rescata lo no confirmado',
  /SET procesado_at = NOW\(\), tomado_por = \$2/.test(n2('WA · Tomar mensajes pendientes').parameters.query) &&
  n2('WA · Tomar mensajes pendientes').parameters.options.queryReplacement.includes("$('WA · Turno').first().json.token") &&
  /UPDATE wa_mensajes SET tomado_por = NULL\s+WHERE telefono = \$1 AND tomado_por = \$2/.test(n2('WA · Liberar turno').parameters.query) &&
  /SET procesado_at = NULL, tomado_por = NULL[\s\S]*procesado_at < NOW\(\) - INTERVAL '4 minutes'[\s\S]*UNION\s+SELECT telefono FROM rescatados/
    .test(n2('WA · Buscar colas trabadas').parameters.query));
const migR = fs.readFileSync(path.join(__dirname, '..', 'db', 'migrations', '2026-10-21_whatsapp_reintentos.sql'), 'utf8');
check('migración: ia_fallos e ia_reintentar_desde en wa_sessions; Leer sesión los devuelve con el último lead',
  /ia_fallos\s+INT NOT NULL DEFAULT 0/.test(migR) && /ia_reintentar_desde TIMESTAMPTZ/.test(migR) &&
  /ADD COLUMN IF NOT EXISTS tomado_por TEXT/.test(migR) &&
  /ia_fallos,\s/.test(n2('WA · Leer sesión').parameters.query) && /AS ultimo_lead_at/.test(n2('WA · Leer sesión').parameters.query));

// ── WF-1: límite de envíos al webhook público ────────────────
console.log('\n== WF-1 límite de envíos ==');
const w1 = wf('ZZsYDeCiTlO8I4Ut.json');
const n1 = (n) => w1.nodes.find(x => x.name === n);
const origenJs = code('ZZsYDeCiTlO8I4Ut.json', 'WF1 · Origen del pedido');
const org = (headers, env = {}) => runN8n(origenJs, { headers }, env)[0].json;
check('origen: la última IP de X-Forwarded-For (la que agrega el proxy), no la primera',
  org({ 'x-forwarded-for': '1.1.1.1, 200.5.5.5' }).clave === 'ip:200.5.5.5');
check('origen: sin proxy no hay IP → clave común sin-origen con el máximo mayor',
  org({}).clave === 'sin-origen' && org({}).maximo === 100 && org({ 'x-forwarded-for': '9.9.9.9' }).maximo === 20);
check('máximos y ventana configurables por entorno; valores inválidos usan el valor por defecto',
  org({ 'x-real-ip': '8.8.8.8' }, { INGESTA_MAX_POR_ORIGEN: '5', INGESTA_VENTANA_MIN: '30' }).maximo === 5 &&
  org({}, { INGESTA_VENTANA_MIN: 'x' }).ventana_min === 10);
check('exento con X-API-Key = PANEL_API_KEY o INGESTA_LIMITE=off; clave incorrecta o vacía no exime',
  org({ 'x-api-key': 'k1' }, { PANEL_API_KEY: 'k1' }).exento && org({}, { INGESTA_LIMITE: 'off' }).exento &&
  !org({ 'x-api-key': 'k2' }, { PANEL_API_KEY: 'k1' }).exento && !org({ 'x-api-key': '' }, { PANEL_API_KEY: '' }).exento);
check('cableado: webhook → origen → contar → ¿límite? → (sí) restaurar pedido → Validar_payload / (no) 429',
  sigue(w1, 'Webhook trigger').join() === 'WF1 · Origen del pedido' &&
  sigue(w1, 'WF1 · Contar envíos').join() === 'WF1 · ¿Dentro del límite?' &&
  (w1.connections['WF1 · ¿Dentro del límite?'].main[0][0].node === 'WF1 · Restaurar pedido') &&
  (w1.connections['WF1 · ¿Dentro del límite?'].main[1][0].node === 'WF1 · Responder 429') &&
  sigue(w1, 'WF1 · Restaurar pedido').join() === 'Validar_payload' &&
  n1('WF1 · Responder 429').parameters.options.responseCode === 429);
check('WhatsApp no pasa por el límite: el trigger de WF-WA sigue entrando a Validar_payload',
  sigue(w1, 'WF1 · Normalizar entrada WA').join() === 'Validar_payload');
check('conteo atómico por ventana (UPSERT con date_bin) y limpieza de ventanas viejas; tabla en la migración',
  /ON CONFLICT \(clave, ventana\) DO UPDATE SET cuenta = ingesta_limites\.cuenta \+ 1/.test(n1('WF1 · Contar envíos').parameters.query) &&
  /date_bin\(/.test(n1('WF1 · Contar envíos').parameters.query) &&
  /DELETE FROM ingesta_limites/.test(n1('WF1 · Contar envíos').parameters.query) &&
  /CREATE TABLE IF NOT EXISTS ingesta_limites/.test(fs.readFileSync(path.join(__dirname, '..', 'db', 'migrations', '2026-10-22_ingesta_limites.sql'), 'utf8')));
check('restaurar pedido devuelve el JSON original del webhook (Validar_payload lee body)',
  /\$\('Webhook trigger'\)\.first\(\)\.json/.test(code('ZZsYDeCiTlO8I4Ut.json', 'WF1 · Restaurar pedido')));

console.log(fails ? `\n${fails} FALLOS` : '\nTodo OK');
process.exit(fails ? 1 : 0);
