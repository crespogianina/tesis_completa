# MarketFlow — núcleo (n8n + PostgreSQL)

Canal del panel en tiempo real: ver [SSE y reconexión](realtime/README.md).

Sistema de gestión automatizada de leads inmobiliarios para PyMEs: recibe consultas por formulario web y
WhatsApp, extrae los datos con IA (Google Gemini), puntúa y prioriza cada lead, programa el seguimiento,
avisa al equipo y expone una API para el panel de administración.

Trabajo Final — Tecnicatura Universitaria en Programación, UTN FRM (2026).
Frontends: [`lead-flow-pro`](../lead-flow-pro) (landing con formulario) y [`marketflow-admin-hub`](../marketflow-admin-hub) (panel).

---

## Arquitectura

| Workflow | Disparador | Qué hace |
|---|---|---|
| **WF-1 Ingesta** | `POST /webhook/leads/ingest` · llamada desde WF-WA | Valida, normaliza, detecta duplicados (hash SHA-256 de teléfono normalizado + mensaje) y guarda el lead. |
| **WF-WA Chatbot WhatsApp** | `POST /webhook/leads/whatsapp` (Twilio) | Conversa con el cliente (Gemini) hasta tener nombre, consulta y contacto; después llama a WF-1. |
| **WF-2 Procesamiento IA** | llamado por WF-1 | Extrae entidades con Gemini y calcula el score: `0,40·intención + 0,30·urgencia + 0,30·completitud`. |
| **WF-3 Scoring y Seguimiento** | llamado por WF-2 | Audita el score, asigna la cadencia según prioridad y programa el seguimiento. |
| **WF-4 Seguimiento** | llamado por WF-3 · cada 30 min · `POST /webhook/seguimientos/procesar` | Envía el email al cliente cuando vence cada seguimiento, avisa por Discord y programa los reintentos. Si el email falla, reintenta cada 1 h; al tercer fallo cancela el seguimiento y lo deja anotado en el historial del lead. |
| **WF-5 Notificación** | llamado por WF-4 · diario 9:00 · `POST /webhook/reportes/resumen-diario` | Email al equipo por cada seguimiento enviado y resumen diario (Discord + email). |
| **WF-6 Obtener leads** | `GET /webhook/obtener-leads` | Listado paginado para el panel. |
| **WF-7 API del panel** | `/webhook/auth/login`, `obtener-agentes`, `agentes/guardar`, `leads/actualizar`, `leads/detalle` | Login, agentes, estados comerciales, notas y detalle del lead. |
| **WF-8 Asignar agente** | `POST /webhook/asignar-lead` | Asigna un lead a un agente activo. |

Prioridad: **alta** con score ≥ 0,70 · **media** entre 0,40 y 0,69 · **baja** por debajo de 0,40.

**Modelos de IA:** WF-2 usa `models/gemini-3.5-flash` en los dos intentos (el segundo es el respaldo si el
primero falla); se dejó de usar `gemini-3.8-flash` porque el 22/10/2026 estaba saturado (HTTP 503) y mezclaba
modelos en el experimento. WF-WA sigue con `gemini-3.8-flash` y `gemini-3.5-flash` de respaldo. Si fallan los dos, el lead pasa a `revision_manual` y se avisa por Discord: nunca se
clasifica con valores inventados.

**Estados del lead:** los automáticos son `nuevo`, `en_seguimiento` y `revision_manual`. Los que marca el agente
desde el panel son `contactado`, `en_negociacion`, `cerrado` (operación concretada) y `perdido`. Cuando el agente
marca uno de estos, se cancelan los seguimientos automáticos pendientes.

---

## Levantar todo (un comando)

Requisitos: [Docker Desktop](https://www.docker.com/products/docker-desktop/) abierto ("Engine running") y una
API key de [Google AI Studio](https://aistudio.google.com/apikey).

```powershell
Copy-Item .env.example .env      # completar al menos GEMINI_API_KEY
powershell -ExecutionPolicy Bypass -File .\scripts\levantar.ps1 -Reset
```

El script hace lo siguiente:
1. Levanta PostgreSQL y n8n.
2. Aplica las migraciones y crea el administrador del panel.
3. Carga las credenciales desde `.env`.
4. Importa y publica los 9 workflows.
5. Registra el entorno en `experimento/entorno.txt`.
6. Corre la prueba de punta a punta. La prueba cubre:
   - ingesta, IA, score, seguimiento y duplicados;
   - WF-4 con seguimientos vencidos, futuros y sin email;
   - WF-5;
   - login y permisos;
   - agentes, asignación, estados y notas;
   - una conversación completa por WhatsApp.

   Al final muestra un resumen con OK / AVISO / FALLA y borra los datos de prueba.

| Opción | Qué hace |
|---|---|
| `-Reset` | Borra la base y los datos de n8n y arranca de cero. |
| `-SoloPrueba` | Actualiza los workflows y prueba sin tocar la autorización de Gmail. |
| `-LimpiarDatos` | Vacía leads, eventos y sesiones (no toca agentes, propiedades ni n8n). Usar antes de cada corrida del experimento. |
| `-SinPrueba` | Solo levanta, sin la prueba de punta a punta. |
| `-ConservarPrueba` | No borra los datos de prueba. |

**Después del primer `-Reset`**, hay que autorizar Gmail una vez: en http://localhost:5679 ir a Credentials → *Gmail account* → *Sign in with Google*.
La app de Google en modo prueba vence cada 7 días.

**Prueba de punta a punta multiplataforma** (sobre el sistema levantado, 27 verificaciones):
```bash
python3 tests/e2e.py                     # lee .env; usa docker exec para consultar la base
python3 tests/e2e.py --sin-whatsapp      # omite la conversación de WhatsApp
```
`tests/mock_gemini.py` simula la API de Gemini **solo para pruebas** (apuntando la credencial de n8n a
`http://host:8765`): sirve para probar los flujos sin gastar cuota. Con `MOCK_GEMINI_FALLA=principal` o
`=todos` se prueban el modelo de respaldo y la derivación a revisión manual. No se usa en el experimento.

**Modelo de lenguaje local (gratis, sin límite):** con `LLM_LOCAL=true` en `.env`, `levantar.ps1` levanta el
contenedor `tesis_ollama` (perfil `llm-local`), descarga `OLLAMA_MODELO` (por defecto `qwen2.5:3b`) y, al importar,
reemplaza los nodos de Gemini de WF-2 y WF-WA por nodos *Ollama Chat Model* (formato JSON, `numCtx` 8192). Los JSON
del repo no cambian. Con un Ollama instalado en Windows: `OLLAMA_URL=http://host.docker.internal:11434`.
`tests/mock_ollama.py` simula la API de Ollama para probar el cableado sin descargar el modelo.

**Pruebas sin Docker** (ejecutan el código real de los nodos):
```bash
node tests/wf_logic.test.js              # deduplicación, completitud, WhatsApp, errores de Gemini
node tests/wf_logic.test.js corpus/corpus.csv   # hash de duplicados contra el corpus del experimento
python tests/test_consolidar_planilla.py  # reglas de comparación con el ground truth
python tests/test_generar_corpus.py       # composición, reglas y reproducibilidad del corpus
```

**Experimento** (Cap. 3): `generar_corpus.py` arma el corpus, el ground truth y las planillas del evaluador
y del anotador externo en `corpus/` (ver [`corpus/README.md`](corpus/README.md) y la rúbrica en
[`docs/rubrica_anexo_B.md`](docs/rubrica_anexo_B.md)) → `run_experiment.py` envía el corpus → `resultados_escenario_b.sql` extrae lo que
quedó en la base → `consolidar_planilla.py revision` arma la evaluación ciega de los campos de texto libre →
`consolidar_planilla.py planilla` arma la planilla consolidada → `analisis_estadistico.py` (requiere numpy y
scipy). El uso de cada script está en su encabezado.

---

## Variables de entorno (`.env`)

| Variable | Obligatoria | Para qué |
|---|---|---|
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | sí | Base de datos. |
| `GEMINI_API_KEY` | sí | WF-2 y WF-WA. Para el experimento conviene un proyecto con facturación, porque la cuota gratuita diaria se agota. |
| `N8N_VERSION` | sí | Versión fija de n8n (2.12.2) para que el experimento sea reproducible. |
| `PANEL_API_KEY` | se genera sola | Firma las sesiones del panel y protege los webhooks de administración (`X-API-Key`). |
| `PANEL_ADMIN_EMAIL`, `PANEL_ADMIN_PASSWORD` | la contraseña se genera sola | Primer administrador del panel. Si no se indica email, se usa `EMAIL_EQUIPO_COMERCIAL`. |
| `EMAIL_EQUIPO_COMERCIAL` | recomendada | Destinatario de los avisos y del resumen diario. |
| `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET` | para emails | Cliente OAuth de Google Cloud. Redirect: `http://localhost:5679/rest/oauth2-credential/callback`. |
| `DISCORD_WEBHOOK_URL` | recomendada | Avisos al equipo. |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_NUMBER` | para WhatsApp real | Ver más abajo. |
| `WA_SIMULACION` | no | `true` = el bot conversa y crea leads, pero no envía mensajes por Twilio (pruebas). Si hay `TWILIO_AUTH_TOKEN`, igual exige la firma. |
| `NGROK_URL` | para WhatsApp real | URL pública de n8n, que Twilio usa para llegar y para validar la firma. |

`.env` **nunca** se sube al repositorio.

---

## WhatsApp con Twilio

1. Crear una cuenta en [Twilio](https://www.twilio.com/try-twilio). Ir a *Messaging → Try it out → Send a WhatsApp message*
   y, desde el celular, mandar al número del sandbox (+1 415 523 8886) el código `join ...` que muestra la página.
2. Levantar un túnel público a n8n: `ngrok http 5679`. Copiar la URL (por ejemplo `https://xxxx.ngrok-free.app/`) en `NGROK_URL`.
3. En `.env` completar `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` y `WA_SIMULACION=false`.
4. En el sandbox de Twilio, poner en *When a message comes in* `<NGROK_URL>webhook/leads/whatsapp`, con método POST.
5. Correr `levantar.ps1 -SoloPrueba` y escribirle al número del sandbox.

El webhook solo acepta pedidos firmados por Twilio: valida `X-Twilio-Signature` con el Auth Token.
Twilio recibe el 200 al instante y la respuesta del bot se envía aparte por la API de Twilio.
La sesión de cada teléfono vence a las 24 h sin mensajes.

---

## API del panel

Todas las rutas, salvo el login, exigen `Authorization: Bearer <token>`, que devuelve `POST /webhook/auth/login`.
El token vence a las 12 h, pero en cada pedido se confirma que el agente siga activo y con el mismo rol: desactivarlo corta su acceso al instante. Las contraseñas se guardan con bcrypt (pgcrypto); 5 contraseñas incorrectas seguidas bloquean la cuenta 15 minutos.

| Método y ruta | Cuerpo / parámetros | Permiso |
|---|---|---|
| `POST /webhook/auth/login` | `{ email, password }` | público |
| `GET /webhook/obtener-leads` | `?limit=&offset=&estado=&prioridad=` | agente |
| `GET /webhook/leads/detalle` | `?id=` | agente |
| `POST /webhook/leads/actualizar` | `{ lead_id, estado?, nota? }` | un agente solo modifica los leads asignados a él (403 si no); el admin, cualquiera |
| `POST /webhook/asignar-lead` | `{ lead_id, agente_id }` | un agente solo puede tomar para sí leads sin asignar; el admin puede asignar o reasignar cualquiera |
| `GET /webhook/obtener-agentes` | — | agente |
| `POST /webhook/agentes/guardar` | `{ id?, nombre, email, telefono?, rol, activo, password? }` | admin |
| `POST /webhook/seguimientos/procesar` | — | `X-API-Key` |
| `POST /webhook/reportes/resumen-diario` | — | `X-API-Key` |

---

## Base de datos

`db/init/01_schema.sql` crea las 9 tablas base:
- `customers`, `leads`, `lead_interactions`, `lead_events`;
- `seguimientos`, `notificaciones`, `workflow_errors`;
- `propiedades`, `wa_sessions`.

`db/init/02_propiedades_seed.sql` carga propiedades de ejemplo.

`db/migrations/` se aplica en cada arranque y es idempotente. Hoy agrega la asignación de agentes y la tabla `agentes`.

```powershell
docker exec -it tesis_postgres psql -U n8n -d n8n    # consola SQL
docker logs tesis_n8n -f                             # logs de n8n
```

---

## Estructura

```
tesis/
├── docker-compose.yml
├── .env.example
├── db/init/                 # esquema y datos de ejemplo (primer arranque)
├── db/migrations/           # cambios idempotentes (cada arranque)
├── n8n/workflows/           # los 9 workflows exportados (JSON)
├── corpus/                  # corpus, ground truth y planillas del experimento (generados)
├── docs/
│   ├── diagramas/           # figuras de la tesis (Mermaid + PNG/SVG) y render.ps1
│   └── rubrica_anexo_B.md   # reglas de anotación del ground truth
├── scripts/
│   ├── levantar.ps1         # levanta, configura y prueba todo
│   ├── import-workflows.sh / export-workflows.sh
│   ├── generar_corpus.py    # genera el corpus sintético y su ground truth
│   ├── run_experiment.py    # envía el corpus del experimento al webhook, de a un caso
│   ├── resultados_escenario_b.sql
│   ├── consolidar_planilla.py   # compara A y B con el ground truth (revisión ciega + planilla)
│   ├── analisis_estadistico.py, tamano_muestral.py
├── tests/wf_logic.test.js   # pruebas del código de los nodos
├── tests/test_consolidar_planilla.py
└── tests/test_generar_corpus.py
```

**Trabajo en equipo:**
- Los workflows se editan en n8n y se exportan con `scripts/export-workflows.sh` antes de commitear. No se editan los JSON a mano.
- Después de `git pull`, correr `levantar.ps1 -SoloPrueba`.
