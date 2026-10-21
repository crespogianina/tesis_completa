# MarketFlow

Sistema de gestión automatizada de leads inmobiliarios para PyMEs. Recibe consultas por formulario web y
por WhatsApp, extrae los datos con IA (Google Gemini), puntúa y prioriza cada lead, programa el
seguimiento, avisa al equipo comercial y ofrece un panel para gestionar los leads.

Trabajo Final — Tecnicatura Universitaria en Programación, UTN FRM (2026).

---

## Qué hay en el repositorio

| Carpeta | Qué es | Documentación |
|---|---|---|
| [`tesis/`](tesis) | Núcleo: PostgreSQL + n8n (9 workflows), migraciones, scripts de arranque y prueba, experimento y análisis estadístico. | [`tesis/README.md`](tesis/README.md) |
| [`lead-flow-pro/`](lead-flow-pro) | Landing con el formulario de contacto (React + Vite). | [`lead-flow-pro/README.md`](lead-flow-pro/README.md) |
| [`marketflow-admin-hub/`](marketflow-admin-hub) | Panel de gestión de leads, con login y roles (React + Vite). | [`marketflow-admin-hub/README.md`](marketflow-admin-hub/README.md) |
| [`documentos/`](documentos) | Guía para crear las cuentas de Twilio y ngrok (WhatsApp real). | [`Guia_Twilio_ngrok.md`](documentos/Guia_Twilio_ngrok.md) |

```
Formulario web ─┐
                ├─► WF-1 Ingesta ─► WF-2 IA (Gemini) ─► WF-3 Score ─► WF-4 Seguimiento ─► WF-5 Avisos
WhatsApp ──► WF-WA (chatbot) ┘          │
                                        ▼
                                   PostgreSQL ◄── WF-6/7/8 API ◄── Panel
```

El detalle de cada workflow, el modelo de score y la API del panel están en [`tesis/README.md`](tesis/README.md).

---

## Requisitos

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) abierto ("Engine running").
- [Node.js LTS](https://nodejs.org), para el panel y la landing.
- Una API key de [Google AI Studio](https://aistudio.google.com/apikey). La cuota gratuita de Gemini es de
  pocos pedidos por día: para el experimento o una demo larga hace falta activar la facturación de la key.

Los scripts `.cmd` están pensados para Windows. En otros sistemas, ver los comandos equivalentes en
[`tesis/README.md`](tesis/README.md).

---

## Primeros pasos

1. Copiar `tesis/.env.example` como `tesis/.env` y completar al menos `GEMINI_API_KEY`.
   El `.env` tiene claves: **nunca** se sube al repositorio (está en `.gitignore`).
2. Doble clic en **`EJECUTAR.cmd`**: levanta todo de cero, carga los workflows y corre la prueba de punta a
   punta. Al final muestra un resumen con OK / AVISO / FALLA.
3. **`PANEL.cmd`** → http://localhost:8080 (el usuario administrador queda en `tesis/.env`).
4. **`LANDING.cmd`** → http://localhost:8081.

| Script | Qué hace |
|---|---|
| `EJECUTAR.cmd` | Borra todo, levanta el sistema de cero y lo prueba. |
| `PROBAR.cmd` | Actualiza los workflows y prueba, sin borrar datos. |
| `PANEL.cmd` / `LANDING.cmd` | Abren el panel y la landing (la primera vez instalan dependencias). |
| `WHATSAPP_SIMULADO.cmd` | Chatear con el bot desde la compu, sin Twilio (requiere `WA_SIMULACION=true`). |
| `NGROK.cmd` | Abre el túnel para el WhatsApp real con Twilio. |
| `LIMPIAR_DATOS.cmd` | Vacía leads y eventos (antes de cada corrida del experimento). |

El paso a paso completo, con las cuentas de Gmail y el WhatsApp real, está en [`LEEME.txt`](LEEME.txt).

---

## Pruebas

```bash
node tesis/tests/wf_logic.test.js     # código real de los nodos, sin Docker
python tesis/tests/test_consolidar_planilla.py   # reglas de la planilla del experimento
python tesis/tests/test_generar_corpus.py        # corpus del experimento y su ground truth
```

Las figuras de la tesis (componentes, entidad-relación, secuencia y estados) están en
[`tesis/docs/diagramas/`](tesis/docs/diagramas).

`EJECUTAR.cmd` y `PROBAR.cmd` corren además la prueba de punta a punta contra n8n y PostgreSQL.

---

## Trabajo en equipo

- Los workflows se editan en n8n y se exportan con `tesis/scripts/export-workflows.sh` antes de hacer
  commit; no se editan los JSON a mano. El script quita los datos del usuario que n8n agrega al exportar.
- Después de `git pull`, correr `PROBAR.cmd`.
- No subir `.env`, logs de `tesis/experimento/` (pueden tener teléfonos reales de las pruebas de WhatsApp)
  ni datos personales.
- Para el experimento, hacer commit de todos los cambios antes de correrlo: `tesis/experimento/entorno.txt`
  registra el commit como identificador de la versión (Cap. 3, sección 3.6).
