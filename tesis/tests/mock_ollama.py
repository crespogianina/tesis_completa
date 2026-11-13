#!/usr/bin/env python3
"""Simulador de la API de Ollama SOLO PARA PRUEBAS (verifica el cableado de LLM_LOCAL sin descargar un modelo).
Responde /api/tags, /api/chat y /api/generate con las mismas reglas que tests/mock_gemini.py. Puerto: MOCK_OLLAMA_PORT (11434)."""
import json, os, sys, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mock_gemini import extraer, chatbot  # noqa: E402

PUERTO = int(os.environ.get('MOCK_OLLAMA_PORT', '11434'))
LLAMADAS = []


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _enviar(self, code, cuerpo, tipo='application/json'):
        b = cuerpo.encode()
        self.send_response(code); self.send_header('Content-Type', tipo); self.send_header('Content-Length', str(len(b)))
        self.end_headers(); self.wfile.write(b)

    def do_GET(self):
        if self.path.startswith('/_llamadas'):
            return self._enviar(200, json.dumps(LLAMADAS))
        self._enviar(200, json.dumps({'models': [{'name': 'qwen2.5:3b', 'model': 'qwen2.5:3b'}]}))

    def do_POST(self):
        req = json.loads(self.rfile.read(int(self.headers.get('Content-Length') or 0)) or b'{}')
        msgs = req.get('messages') or [{'role': 'user', 'content': req.get('prompt', '')}]
        todo = '\n'.join(str(m.get('content', '')) for m in msgs)
        usuario = next((str(m.get('content', '')) for m in reversed(msgs) if m.get('role') == 'user'), '')
        LLAMADAS.append({'ruta': self.path, 'modelo': req.get('model'), 'format': req.get('format'), 'options': req.get('options')})
        salida = json.dumps(chatbot(usuario) if 'asistente virtual de MarketFlow' in todo else extraer(usuario), ensure_ascii=False)
        base = {'model': req.get('model'), 'created_at': time.strftime('%Y-%m-%dT%H:%M:%SZ')}
        if self.path.startswith('/api/chat'):
            fin = dict(base, message={'role': 'assistant', 'content': salida}, done=True, done_reason='stop',
                       prompt_eval_count=100, eval_count=50)
        else:
            fin = dict(base, response=salida, done=True, done_reason='stop')
        if req.get('stream', True):  # NDJSON: un fragmento con el texto y el cierre
            parcial = dict(fin, done=False); parcial.pop('done_reason', None)
            if 'message' in fin: fin = dict(fin, message={'role': 'assistant', 'content': ''})
            else: fin = dict(fin, response='')
            return self._enviar(200, json.dumps(parcial, ensure_ascii=False) + '\n' + json.dumps(fin, ensure_ascii=False) + '\n', 'application/x-ndjson')
        self._enviar(200, json.dumps(fin, ensure_ascii=False))


if __name__ == '__main__':
    print(f'Simulador de Ollama (solo pruebas) en http://127.0.0.1:{PUERTO}', file=sys.stderr)
    ThreadingHTTPServer(('0.0.0.0', PUERTO), H).serve_forever()
