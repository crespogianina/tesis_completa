#!/usr/bin/env python3
"""Simulador de la API de Gemini SOLO PARA PRUEBAS (no se usa en el experimento ni en producción).

Permite probar los flujos de punta a punta sin clave ni cuota: en n8n, la credencial «Gemini API»
se apunta a http://<host>:8765 en el campo Host. Responde con reglas simples:
  - extracción de WF-2: palabras clave (operación, tipo, zona, presupuesto, plazo);
  - asistente de WF-WA: pide nombre → consulta → contacto y cierra la conversación.
Variables: MOCK_GEMINI_PORT (8765), MOCK_GEMINI_FALLA=principal|todos (devuelve 503 para probar el respaldo).
"""
import json, os, re, sys, unicodedata
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PUERTO = int(os.environ.get('MOCK_GEMINI_PORT', '8765'))
FALLA = os.environ.get('MOCK_GEMINI_FALLA', '')
ZONAS = ['Godoy Cruz', 'Luján de Cuyo', 'Chacras de Coria', 'Maipú', 'Guaymallén', 'Las Heras', 'Dorrego',
         'Vistalba', 'Quinta Sección', 'Ciudad de Mendoza', 'San Rafael', 'Lavalle', 'Tunuyán']
LLAMADAS = []


def sin_tildes(s):
    return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn').lower()


def extraer(msg):
    t = sin_tildes(msg)
    op = 'compra' if re.search(r'\bcompr', t) else 'alquiler' if re.search(r'alquil', t) else \
        'venta' if re.search(r'\bvend|\bventa', t) else 'consulta_general'
    tipo = next((v for k, v in [('depto', 'departamento'), ('departamento', 'departamento'), ('monoambiente', 'departamento'),
                                ('casa', 'casa'), ('local', 'local'), ('terreno', 'terreno'), ('lote', 'terreno'),
                                ('cochera', 'cochera')] if k in t), 'otro')
    zona = next((z for z in ZONAS if sin_tildes(z) in t), None)
    m = re.search(r'(usd|u\$s|us\$|\$)\s*([\d.,]+)\s*(mil|k)?', t)
    presu = None
    if m:
        num = int(re.sub(r'[.,]', '', m.group(2)) or 0) * (1000 if m.group(3) else 1)
        presu = f"{'USD' if m.group(1) != '$' else 'ARS'} {num}"
    urg = 1.0 if re.search(r'urgente|esta semana|\bya\b|lo antes posible|este mes', t) else \
        0.7 if re.search(r'proximos meses|activamente', t) else 0.4 if re.search(r'viendo|consult|precio', t) else 0.1
    inten = 1.0 if (presu or re.search(r'visit|precio', t)) else 0.7 if (zona and tipo != 'otro') else 0.4 if (zona or tipo != 'otro') else 0.1
    nm = re.search(r'(?:soy|me llamo|mi nombre es)\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)?)', msg)
    em = re.search(r'[\w.+-]+@[\w-]+\.[\w.]+', msg)
    return {'nombre': nm.group(1) if nm else None, 'telefono': None, 'email': em.group(0) if em else None,
            'zona_interes': zona, 'tipo_operacion': op, 'tipo_propiedad': tipo, 'presupuesto': presu,
            'urgencia': urg, 'intencion': inten,
            'resumen': f"Consulta de {op.replace('_', ' ')}" + (f" de {tipo}" if tipo != 'otro' else '') + (f" en {zona}" if zona else '') + '.'}


def chatbot(prompt):
    estado = prompt.split('=== Historial')[0]
    nuevo = prompt.split('=== Nuevo mensaje del cliente ===')[-1].strip()
    nombre = (re.search(r'^nombre: (.+)$', estado, re.M) or [None, None])[1]
    consulta = (re.search(r'^consulta: (.+)$', estado, re.M) or [None, None])[1]
    r = {'respuesta': '', 'nombre': nombre, 'consulta': consulta, 'email': None, 'contacto_confirmado': False, 'listo': False}
    t = sin_tildes(nuevo)
    if not nombre:
        if re.fullmatch(r"[a-záéíóúñ' ]{2,40}", nuevo.strip().lower()) and not re.search(r'hola|buenas|info', t):
            r['nombre'] = nuevo.strip().title()
            r['respuesta'] = f"¡Hola {r['nombre']}! 🏠 ¿Qué propiedad estás buscando? (operación, zona, tipo y presupuesto)"
        else:
            r['respuesta'] = '¡Hola! 👋 Soy el asistente de MarketFlow. ¿Con qué nombre te puedo llamar?'
    elif not consulta:
        r['consulta'] = nuevo.strip()
        r['respuesta'] = 'Perfecto, tomamos nota 📝 ¿Nos dejás tu email? (o decí «por acá» si preferís que te escribamos por WhatsApp)'
    else:
        em = re.search(r'[\w.+-]+@[\w-]+\.[\w.]+', nuevo)
        if em:
            r.update(email=em.group(0), listo=True)
        elif re.search(r'por aca|whatsapp|\bno\b|sin email', t):
            r.update(contacto_confirmado=True, listo=True)
        r['respuesta'] = f"¡Listo, {nombre}! ✅ Un asesor te va a contactar pronto." if r['listo'] else \
            '¿Me pasás un email, o preferís que te contactemos por acá?'
    return r


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _json(self, code, obj):
        b = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code); self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(b)))
        self.end_headers(); self.wfile.write(b)

    def do_GET(self):
        if self.path.startswith('/_llamadas'):
            return self._json(200, LLAMADAS)
        self._json(200, {'models': [{'name': 'models/gemini-3.8-flash'}, {'name': 'models/gemini-3.5-flash'}]})

    def do_POST(self):
        cuerpo = json.loads(self.rfile.read(int(self.headers.get('Content-Length') or 0)) or b'{}')
        modelo = re.search(r'models/([^:]+):', self.path)
        modelo = modelo.group(1) if modelo else '?'
        textos = [p.get('text', '') for c in cuerpo.get('contents', []) for p in c.get('parts', [])]
        sistema = ' '.join(p.get('text', '') for p in (cuerpo.get('systemInstruction') or {}).get('parts', []))
        todo = sistema + '\n'.join(textos)
        LLAMADAS.append({'modelo': modelo, 'ruta': self.path.split('?')[0]})
        if FALLA == 'todos' or (FALLA == 'principal' and '3.8' in modelo):
            return self._json(503, {'error': {'code': 503, 'message': 'The model is overloaded (simulado)', 'status': 'UNAVAILABLE'}})
        usuario = textos[-1] if textos else ''
        salida = chatbot(usuario) if 'asistente virtual de MarketFlow' in todo else extraer(usuario)
        resp = {'candidates': [{'content': {'role': 'model', 'parts': [{'text': json.dumps(salida, ensure_ascii=False)}]},
                                'finishReason': 'STOP', 'index': 0}],
                'usageMetadata': {'promptTokenCount': 100, 'candidatesTokenCount': 50, 'totalTokenCount': 150},
                'modelVersion': modelo}
        if 'streamGenerateContent' in self.path:
            if 'alt=sse' in self.path:
                b = ('data: ' + json.dumps(resp, ensure_ascii=False) + '\r\n\r\n').encode()
                self.send_response(200); self.send_header('Content-Type', 'text/event-stream'); self.send_header('Content-Length', str(len(b)))
                self.end_headers(); self.wfile.write(b); return
            return self._json(200, [resp])
        self._json(200, resp)


if __name__ == '__main__':
    print(f'Simulador de Gemini (solo pruebas) en http://127.0.0.1:{PUERTO}', file=sys.stderr)
    ThreadingHTTPServer(('0.0.0.0', PUERTO), H).serve_forever()
